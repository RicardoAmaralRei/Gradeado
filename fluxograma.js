// Gradeado: aba Fluxograma.
// Desenha o fluxograma de obrigatórias do currículo escolhido, marca o que a pessoa já concluiu,
// calcula o progresso em créditos e importa as aprovações direto do PDF do histórico do SIGA.
// Os dados vêm de fluxogramas.json, gerado por tools/gerar_fluxogramas.py a partir do scraping.
//
// Este arquivo não conhece o Firebase direto: scripts.js passa, em criarFluxograma(ctx), funções
// para ler e gravar o documento da pessoa. Assim a lógica da grade e a do fluxograma ficam separadas.

// ---------- Utilitários ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

// Medidas do desenho, em px. GX é o vão entre colunas, por onde descem as setas.
// GY é o vão entre linhas, por onde as setas atravessam colunas sem passar por cima de cartões.
const CW = 156, CH = 70, GX = 64, GY = 30, TOPO = 72, MARG = 16;
// Uma cor por disciplina de origem, para seguir as setas de cada uma, como no fluxograma do DEL.
const CORES = ['#e5645a', '#2aa7c9', '#3fbf86', '#c77dd8', '#e8b04a', '#7d8cf0', '#ef8a3c', '#4fc1b8', '#d65c9c', '#9bc53d', '#5b8def', '#b07d4f'];

// Curso escolhido na aba Minha grade -> currículo padrão no fluxograma.
// Onde o SIGA tem mais de um currículo (ênfases, Macaé antigo e novo), a pessoa troca na lista.
const PADRAO = {
  'Engenharia Ambiental': '3601011000', 'Engenharia Civil': '3601010100',
  'Engenharia de Computação e Informação': '3601012000', 'Engenharia de Controle e Automação': '3601013000',
  'Engenharia Elétrica': '3601011500', 'Engenharia Eletrônica e de Computação': '3601010900',
  'Engenharia de Materiais': '3601010800', 'Engenharia Mecânica': '3601010400',
  'Engenharia Metalúrgica': '3601010500', 'Engenharia Naval e Oceânica': '3601011600',
  'Engenharia Nuclear': '3601011700', 'Engenharia de Petróleo': '3601014000',
  'Engenharia de Produção': '3601010700', 'Engenharia Química': '3602010100',
  'Engenharia de Alimentos': '3602010300', 'Engenharia de Bioprocessos': '3602010400',
  'Engenharia Matemática': '3101080000', 'Engenharia Civil (Macaé)': '3803070400',
  'Engenharia Mecânica (Macaé)': '3803070500', 'Engenharia de Produção (Macaé)': '3803070600',
};

export function criarFluxograma(ctx) {
  // ---------- Estado ----------
  let dados = null, erro = '';
  let cur = null;          // currículo em uso
  let feitas = new Set();  // códigos aprovados
  // Créditos de disciplinas que não existem em nenhum currículo de engenharia (ex.: NCG011,
  // de outra unidade da UFRJ). O mapa global de créditos não as conhece, então o número vem
  // do próprio histórico na importação. Sem isso, elas contavam 0 na livre escolha.
  let extras = {};
  let sel = null;          // código do cartão selecionado (destaca as setas dele)
  let importado = null;    // resultado da leitura do PDF, aguardando confirmação

  // ---------- Carregamento ----------
  const pronto = fetch('fluxogramas.json?v=' + ctx.versao)
    .then(r => { if (!r.ok) throw new Error('arquivo não encontrado (' + r.status + ')'); return r.json(); })
    .then(j => { dados = j; })
    .catch(e => { erro = String(e && e.message || e); });

  const curriculoPorId = id => dados && dados.curriculos.find(c => c.id === id);
  const rotulo = c => c.nome.replace(/ - M$/, ' (Macaé)') + ' · currículo ' + String(c.versao).split(' ')[0];

  function escolherPadrao(salvo) {
    if (salvo && curriculoPorId(salvo)) return curriculoPorId(salvo);
    const cod = PADRAO[ctx.curso()];
    return dados.curriculos.find(c => c.codigo === cod && !/noite|tarde/i.test(c.nome)) || null;
  }

  // ---------- Requisitos e estados ----------
  // Um requisito R está cumprido se R foi aprovado ou se alguma equivalência aceita pelo SIGA
  // (lista de códigos que juntos valem por R) foi aprovada inteira.
  const noCur = cod => cur.obrig.some(o => o.cod === cod);
  function cumprido(o, r) {
    if (feitas.has(r)) return true;
    const alts = (o.eq && o.eq[r]) || [];
    return alts.some(a => a.every(c => feitas.has(c)));
  }
  // Requisito fora do currículo e sem equivalência dentro dele: não dá para verificar
  // (ex.: código antigo). Não bloqueia, mas aparece no detalhe da disciplina.
  const verificavel = (o, r) => noCur(r) || ((o.eq && o.eq[r]) || []).some(a => a.every(noCur));
  function estado(o) {
    if (feitas.has(o.cod)) return 'feita';
    // Co-requisito (C) pode ser cursado junto, então não bloqueia.
    const falta = o.req.filter(([r, t]) => t === 'P' && verificavel(o, r) && !cumprido(o, r));
    return falta.length ? 'bloq' : 'livre';
  }
  // Origens das setas de um requisito: o próprio código se está no currículo, senão a primeira
  // equivalência formada só por disciplinas do currículo (ex.: EEL330 -> FIM230 + FIN231).
  function origens(o, r) {
    if (noCur(r)) return [r];
    const alt = ((o.eq && o.eq[r]) || []).find(a => a.every(noCur));
    return alt || [];
  }

  // ---------- Progresso em créditos ----------
  // Obrigatórias: soma da lista (inclui projeto, estágio e outros requisitos suplementares).
  // Restrita, condicionada e livre: o exigido pelo SIGA, com teto, porque crédito a mais numa
  // categoria não completa outra. Aprovada fora do currículo conta como livre escolha.
  function progresso() {
    const ex = cur.exige || {};
    const cat = { o: { feito: 0, exige: cur.obrig.reduce((s, o) => s + o.cr, 0) }, r: { feito: 0, exige: ex.r || 0 }, c: { feito: 0, exige: ex.c || 0 }, l: { feito: 0, exige: ex.l || 0 } };
    for (const cod of feitas) {
      const ob = cur.obrig.find(o => o.cod === cod);
      if (ob) { cat.o.feito += ob.cr; continue; }
      const k = cur.opt[cod] || 'l';
      cat[k].feito += Number(dados.creditos[cod] ?? extras[cod]) || 0;
    }
    let feito = 0, exige = 0;
    for (const k in cat) { cat[k].conta = Math.min(cat[k].feito, cat[k].exige); feito += cat[k].conta; exige += cat[k].exige; }
    // O total oficial pode incluir requisitos que o fluxograma não acompanha (atividades complementares).
    const total = Math.max(ex.t || 0, exige);
    return { cat, feito, total, fora: total - exige };
  }

  // ---------- Layout ----------
  // Ordena os cartões de cada período pela posição média dos requisitos (para trás) e dos
  // dependentes (para frente), em algumas passadas. Isso aproxima cada disciplina das que se
  // ligam a ela e diminui cruzamentos, como num fluxograma desenhado à mão.
  function layout() {
    const per = [...new Set(cur.obrig.map(o => o.per))].sort((a, b) => a - b);
    const cols = per.map(p => cur.obrig.filter(o => o.per === p));
    const pos = {};
    const atualiza = () => cols.forEach((l, ci) => l.forEach((o, ri) => { pos[o.cod] = { c: ci, r: ri }; }));
    atualiza();
    const pais = o => o.req.flatMap(([r]) => origens(o, r)).filter(c => pos[c]);
    const filhos = cod => cur.obrig.filter(o => pais(o).includes(cod)).map(o => o.cod);
    const media = (l, d) => l.length ? l.reduce((s, c) => s + pos[c].r, 0) / l.length : d;
    for (let k = 0; k < 6; k++) {
      for (let ci = 1; ci < cols.length; ci++) { cols[ci].sort((a, b) => media(pais(a), pos[a.cod].r) - media(pais(b), pos[b.cod].r)); atualiza(); }
      for (let ci = cols.length - 2; ci >= 0; ci--) { cols[ci].sort((a, b) => media(filhos(a.cod), pos[a.cod].r) - media(filhos(b.cod), pos[b.cod].r)); atualiza(); }
    }
    const linhas = Math.max(...cols.map(l => l.length));
    return { per, cols, pos, W: MARG * 2 + per.length * CW + (per.length - 1) * GX, H: TOPO + linhas * (CH + GY) + MARG };
  }
  const xCol = c => MARG + c * (CW + GX);
  const yLin = r => TOPO + r * (CH + GY);

  // Linha poligonal com cantos arredondados, para as setas parecerem traçadas, não serrilhadas.
  function caminho(pts, raio = 6) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const r = Math.min(raio, Math.hypot(x1 - x0, y1 - y0) / 2, Math.hypot(x2 - x1, y2 - y1) / 2);
      const a = [x1 - Math.sign(x1 - x0) * r, y1 - Math.sign(y1 - y0) * r], b = [x1 + Math.sign(x2 - x1) * r, y1 + Math.sign(y2 - y1) * r];
      d += ` L${a[0]},${a[1]} Q${x1},${y1} ${b[0]},${b[1]}`;
    }
    const f = pts[pts.length - 1];
    return d + ` L${f[0]},${f[1]}`;
  }

  // Roteamento: sai pela direita da origem, desce no vão logo depois dela, atravessa as colunas
  // pelo vão entre linhas (onde não há cartões), desce no vão antes do destino e entra pela esquerda.
  // Cada origem ganha uma "faixa" própria em cada vão, para as setas não se sobreporem.
  function setas(L) {
    const ars = [], faixaV = {}, faixaH = {}, corDe = {};
    let nCor = 0;
    const faixa = (mapa, chave, id) => { const m = (mapa[chave] = mapa[chave] || {}); if (!(id in m)) m[id] = Object.keys(m).length; return m[id]; };
    for (const o of cur.obrig) {
      for (const [r, t] of o.req) for (const s of origens(o, r)) {
        const a = L.pos[s], b = L.pos[o.cod];
        if (!a || !b) continue;
        if (!(s in corDe)) corDe[s] = CORES[nCor++ % CORES.length];
        ars.push({ s, d: o.cod, t, a, b, cor: corDe[s] });
      }
    }
    // Portas de entrada espalhadas na lateral esquerda do destino, uma por seta.
    const entradas = {};
    ars.forEach(e => (entradas[e.d] = entradas[e.d] || []).push(e));
    for (const l of Object.values(entradas)) { l.sort((p, q) => p.a.r - q.a.r); l.forEach((e, i) => { e.yIn = yLin(e.b.r) + CH * (i + 1) / (l.length + 1); }); }
    return ars.map(e => {
      const x1 = xCol(e.a.c) + CW, y1 = yLin(e.a.r) + CH / 2;
      const x2 = xCol(e.b.c) - 2, y2 = e.yIn;
      const vaoS = x1 + 8 + faixa(faixaV, 'c' + e.a.c, e.s) * 6 % (GX - 22);
      let pts;
      if (e.b.c === e.a.c + 1) {
        pts = [[x1, y1], [vaoS, y1], [vaoS, y2], [x2, y2]];
      } else {
        // Vão entre linhas logo acima do destino (ou abaixo, se o destino está na primeira linha
        // e a origem embaixo), com uma faixa por origem.
        const lin = e.b.r;
        const yh = yLin(lin) - GY + 6 + faixa(faixaH, 'r' + lin + 'c' + e.b.c, e.s) * 5 % (GY - 10);
        const vaoD = x2 - 10 - faixa(faixaV, 'd' + e.b.c, e.d) * 6 % (GX - 22);
        pts = [[x1, y1], [vaoS, y1], [vaoS, yh], [vaoD, yh], [vaoD, y2], [x2, y2]];
      }
      return { ...e, d: caminho(pts), x2, y2, alvo: e.d };
    });
  }

  // ---------- Desenho ----------
  function render() {
    const el = $('#flx');
    if (!dados) { el.innerHTML = `<p class="mut">${erro ? 'Fluxogramas não carregaram: ' + esc(erro) : 'Carregando fluxogramas...'}</p>`; return; }
    if (!cur) cur = escolherPadrao(ctx.salvo().curriculo);
    $('#fcur').innerHTML = '<option value="">Escolha o seu currículo</option>' + dados.curriculos.map(c => `<option value="${esc(c.id)}"${cur && c.id === cur.id ? ' selected' : ''}>${esc(rotulo(c))}</option>`).join('');
    if (!cur) { el.innerHTML = '<p class="mut">Escolha o seu currículo na lista acima, ou importe o histórico em PDF para o site descobrir sozinho.</p>'; $('#fprog').innerHTML = ''; return; }

    // Barra de progresso: porcentagem e, entre parênteses, créditos feitos / créditos totais.
    const p = progresso(), pct = p.total ? Math.round(100 * p.feito / p.total) : 0;
    const nomes = { o: 'Obrigatórias', r: 'Escolha restrita', c: 'Escolha condicionada', l: 'Livre escolha' };
    $('#fprog').innerHTML = `<div class="pbar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" title="Créditos concluídos que contam para a formatura"><div style="width:${pct}%"></div><span>${pct}% (${p.feito}/${p.total} créditos)</span></div>
      <div class="pcats">${Object.entries(p.cat).filter(([, v]) => v.exige).map(([k, v]) => `<div class="pcat" title="${esc(nomes[k])}: ${v.feito} créditos aprovados${v.feito > v.exige ? ', dos quais ' + v.exige + ' contam' : ''}"><b>${nomes[k]}</b><div class="mini"><div style="width:${Math.round(100 * v.conta / v.exige)}%"></div></div><small>${v.conta}/${v.exige}</small></div>`).join('')}</div>
      ${p.fora ? `<p class="mut pnota">${p.fora} créditos do total são de outros requisitos (atividades complementares), que o fluxograma não acompanha.</p>` : ''}`;

    const L = layout(), A = setas(L);
    const rel = new Set();
    if (sel) A.forEach(e => { if (e.s === sel) rel.add(e.alvo); if (e.alvo === sel) rel.add(e.s); });
    let h = `<div class="fwrap" style="width:${L.W}px;height:${L.H}px">`;
    // Títulos dos períodos.
    h += L.per.map((p, ci) => `<div class="fper" style="left:${xCol(ci)}px;width:${CW}px">${p ? p + 'º período' : 'Sem período'}</div>`).join('');
    // Setas atrás dos cartões. A selecionada e as dela ficam por cima e mais grossas.
    h += `<svg class="fsvg" width="${L.W}" height="${L.H}" aria-hidden="true">`;
    const ordem = A.slice().sort((a, b) => (sel && (a.s === sel || a.alvo === sel)) - (sel && (b.s === sel || b.alvo === sel)));
    for (const e of ordem) {
      const on = sel && (e.s === sel || e.alvo === sel), off = sel && !on;
      h += `<g class="ar${on ? ' on' : ''}${off ? ' off' : ''}"><path d="${e.d}" stroke="${e.cor}"${e.t === 'C' ? ' stroke-dasharray="5 4"' : ''}/><path class="pt" d="M${e.x2},${e.y2} l-7,-4 v8 z" fill="${e.cor}"/></g>`;
    }
    h += '</svg>';
    // Cartões.
    for (const o of cur.obrig) {
      const q = L.pos[o.cod], st = estado(o);
      const cls = ['fc', st, sel === o.cod ? 'sel' : '', sel && sel !== o.cod && !rel.has(o.cod) ? 'off' : '', rel.has(o.cod) ? 'rel' : ''].join(' ');
      const dica = { feita: 'Concluída', livre: 'Liberada: você já tem os pré-requisitos', bloq: 'Bloqueada: falta pré-requisito' }[st];
      h += `<div class="${cls}" data-c="${esc(o.cod)}" style="left:${xCol(q.c)}px;top:${yLin(q.r)}px;width:${CW}px;height:${CH}px" title="${esc(o.cod + ' ' + o.nome + '\n' + dica + '\nClique para ver as ligações')}">
        <button type="button" class="ck" aria-label="${st === 'feita' ? 'Desmarcar' : 'Marcar'} ${esc(o.cod)} como concluída" title="${st === 'feita' ? 'Desmarcar como concluída' : 'Marcar como concluída'}">${st === 'feita' ? '✓' : ''}</button>
        <b>${esc(o.cod)} <small>${o.cr} cr</small></b><span>${esc(o.nome)}</span></div>`;
    }
    el.innerHTML = h + '</div>';
    detalhe();
  }

  // Painel com requisitos e o que a disciplina libera, para quem prefere ler a seguir setas.
  function detalhe() {
    const box = $('#fdet');
    const o = sel && cur.obrig.find(x => x.cod === sel);
    if (!o) { box.hidden = true; return; }
    const libera = cur.obrig.filter(x => x.req.some(([r]) => origens(x, r).includes(o.cod)));
    const linha = ([r, t]) => {
      const ok = cumprido(o, r), v = verificavel(o, r);
      const alts = (o.eq && o.eq[r]) || [];
      return `<li class="${ok ? 'ok' : v ? 'no' : 'mut'}">${ok ? '✓' : v ? '✗' : '?'} ${esc(r)} ${t === 'C' ? '(co-requisito)' : ''}${alts.length ? `<small> ou ${alts.map(a => esc(a.join(' + '))).join(' ou ')}</small>` : ''}${v ? '' : '<small> fora deste currículo, não verificado</small>'}</li>`;
    };
    box.innerHTML = `<b>${esc(o.cod)} · ${esc(o.nome)}</b><small>${o.per}º período · ${o.cr} créditos</small>
      <p>Exige</p><ul>${o.req.length ? o.req.map(linha).join('') : '<li class="mut">Nenhum requisito</li>'}</ul>
      <p>Libera</p><ul>${libera.length ? libera.map(x => `<li>${esc(x.cod)} ${esc(x.nome)}</li>`).join('') : '<li class="mut">Nenhuma obrigatória</li>'}</ul>`;
    box.hidden = false;
  }

  // ---------- Interação ----------
  $('#flx').addEventListener('click', e => {
    const card = e.target.closest('.fc');
    if (!card) { if (sel) { sel = null; render(); } return; }
    const cod = card.dataset.c;
    if (e.target.closest('.ck')) {
      feitas.has(cod) ? feitas.delete(cod) : feitas.add(cod);
      gravar();
    } else sel = sel === cod ? null : cod;
    render();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel && !$('#v3').hidden) { sel = null; render(); } });
  $('#fcur').addEventListener('change', () => { cur = curriculoPorId($('#fcur').value) || null; sel = null; gravar(); render(); });

  function gravar() {
    ctx.gravar({ curriculo: cur ? cur.id : '', feitas: [...feitas].sort(), extras });
  }

  // ---------- Importar histórico em PDF ----------
  // O PDF é lido no próprio navegador com o pdf.js. Nada do arquivo é enviado: só os códigos
  // das disciplinas aprovadas entram no banco. O histórico tem CPF e outros dados pessoais.
  let pdfjs = null;
  function carregarPdfJs() {
    if (pdfjs) return pdfjs;
    pdfjs = new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(window.pdfjsLib); };
      s.onerror = () => { pdfjs = null; falha(new Error('não foi possível carregar o leitor de PDF')); };
      document.head.append(s);
    });
    return pdfjs;
  }
  // Remonta as linhas da página juntando os pedaços de texto que estão na mesma altura.
  async function textoDoPdf(arquivo) {
    const lib = await carregarPdfJs();
    const pdf = await lib.getDocument({ data: await arquivo.arrayBuffer() }).promise;
    const linhas = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const itens = (await (await pdf.getPage(i)).getTextContent()).items;
      const porY = new Map();
      for (const it of itens) {
        const y = Math.round(it.transform[5] / 2);
        if (!porY.has(y)) porY.set(y, []);
        porY.get(y).push(it);
      }
      [...porY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, l]) => linhas.push(l.sort((a, b) => a.transform[4] - b.transform[4]).map(t => t.str).join(' ')));
    }
    return linhas.join('\n');
  }
  // Cada disciplina vem numa linha: código, nome, créditos, carga, grau... e a situação final.
  // Só AP (aprovado) conta. O código tem que ter dígito, para não confundir com nomes em maiúsculas.
  function lerHistorico(txt) {
    const aprov = new Set(), outras = new Set(), cred = {};
    for (const l of txt.split('\n')) {
      const m = l.match(/\b([A-Z]{3}[A-Z0-9]{3})\b\s+\S.*?\s(AP|RM|RF|RFM)\b/);
      if (!m || !/\d/.test(m[1])) continue;
      (m[2] === 'AP' ? aprov : outras).add(m[1]);
      // CrR (créditos requisitados) é o primeiro número decimal depois do nome da disciplina.
      const c = l.slice(l.indexOf(m[1]) + 6).match(/\s(\d{1,2}\.\d)\s/);
      if (c) cred[m[1]] = Number(c[1]);
    }
    // Curso: o histórico traz "NNNNN - Nome do Curso". Procura um currículo com o mesmo nome.
    const tn = norm(txt);
    const curso = dados.curriculos.filter(c => !/noite|tarde/i.test(c.nome)).find(c => tn.includes(' - ' + norm(c.nome) + '\n') || tn.includes(' - ' + norm(c.nome) + ' '));
    return { aprov, outras, curso, cred };
  }
  $('#fpdf').addEventListener('change', async e => {
    const arq = e.target.files[0]; e.target.value = '';
    if (!arq) return;
    await pronto;
    const box = $('#fimp');
    box.hidden = false; box.innerHTML = '<p>Lendo o histórico no seu navegador...</p>';
    try {
      importado = lerHistorico(await textoDoPdf(arq));
      if (!importado.aprov.size) { box.innerHTML = '<p>Não encontrei disciplinas aprovadas nesse PDF. Confira se é o histórico do SIGA.</p><button type="button" class="btn" data-x="fechar">Fechar</button>'; return; }
      const alvo = importado.curso || cur;
      const nOb = alvo ? alvo.obrig.filter(o => importado.aprov.has(o.cod)).length : 0;
      box.innerHTML = `<p><b>${importado.aprov.size} disciplinas aprovadas</b> encontradas${alvo ? `, ${nOb} delas obrigatórias de ${esc(rotulo(alvo))}` : ''}.${importado.curso && cur && importado.curso.id !== cur.id ? ' O currículo vai ser trocado para o do histórico.' : ''}</p>
        <p class="mut">Elas serão somadas às que já estão marcadas. Do PDF, só os códigos das disciplinas são guardados.</p>
        <div class="row"><button type="button" class="btn pri" data-x="ok">Confirmar importação</button><button type="button" class="btn ghost" data-x="fechar">Cancelar</button></div>`;
    } catch (err) {
      box.innerHTML = `<p>Não consegui ler o PDF: ${esc(err && err.message || err)}.</p><button type="button" class="btn" data-x="fechar">Fechar</button>`;
    }
  });
  $('#fimp').addEventListener('click', e => {
    const x = e.target.dataset.x;
    if (!x) return;
    if (x === 'ok' && importado) {
      if (importado.curso) cur = importado.curso;
      importado.aprov.forEach(c => {
        feitas.add(c);
        if (dados.creditos[c] == null && importado.cred[c]) extras[c] = importado.cred[c];
      });
      gravar(); sel = null; render();
      ctx.status('Histórico importado: ' + importado.aprov.size + ' disciplinas aprovadas.');
    }
    importado = null; $('#fimp').hidden = true;
  });

  // ---------- Interface pública ----------
  return {
    // Chamado quando o documento da pessoa chega do banco (ou muda em outro aparelho).
    receber(doc) {
      feitas = new Set(Array.isArray(doc && doc.feitas) ? doc.feitas.map(String) : []);
      extras = {};
      for (const [k, v] of Object.entries((doc && doc.extras) || {})) if (Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 30) extras[String(k)] = Number(v);
      if (dados && doc && doc.curriculo && curriculoPorId(doc.curriculo)) cur = curriculoPorId(doc.curriculo);
      if (!$('#v3').hidden) render();
    },
    // Troca de pessoa (outro nome): começa do zero até o documento dela chegar.
    reiniciar() { feitas = new Set(); extras = {}; cur = null; sel = null; },
    async mostrar() { await pronto; render(); },
  };
}
