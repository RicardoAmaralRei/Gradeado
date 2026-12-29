// Gradeado: aba Fluxograma.
// Desenha o fluxograma do currículo escolhido em seções, como o fluxograma impresso do DEL:
//   1. obrigatórias por período, com todas as setas de requisito;
//   2. optativas de escolha condicionada, com as disciplinas que elas exigem numa coluna à esquerda;
//   3. optativas de escolha restrita, uma seção por grupo (Humanas, Grupo 1...);
//   4. livre escolha: as disciplinas de outros cursos já aprovadas (v4.3), com atalho para a aba Matérias (v4.5);
//   5. atividades medidas em horas (Grupo ACE, atividades complementares);
//   6. tabela com os critérios de conclusão do curso: exigido, concluído e o que falta.
// A pessoa marca o que concluiu (ou importa o histórico em PDF) e vê o que está liberado.
//
// Dados: fluxogramas/index.json (lista de currículos e créditos de todas as disciplinas) e
// fluxogramas/<id>.json (um por currículo, baixado só quando escolhido). São gerados por
// tools/gerar_fluxogramas.py a partir da coleta do SIGA. Desde a v4.5 são os 272 currículos
// vigentes da UFRJ, e não só as engenharias.
// O Firebase fica em scripts.js: aqui só chamamos ctx.gravar() e recebemos receber(doc).

// ---------- Utilitários ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

// Medidas do desenho, em px. GX é o vão entre colunas, por onde descem as setas.
// GY é o vão entre linhas, por onde as setas atravessam sem passar por cima de cartões.
const CW = 156, CH = 70, GX = 64, GY = 30, MARG = 16;
// Colunas da grade das seções de optativas (fora a coluna de requisitos à esquerda).
const COLS_OPT = 8;
// Uma cor por disciplina de origem, para seguir as setas de cada uma.
const CORES = ['#e5645a', '#2aa7c9', '#3fbf86', '#c77dd8', '#e8b04a', '#7d8cf0', '#ef8a3c', '#4fc1b8', '#d65c9c', '#9bc53d', '#5b8def', '#b07d4f'];

export function criarFluxograma(ctx) {
  // ---------- Estado ----------
  let indice = null, erro = '';
  const cache = {};        // id do currículo -> dados já baixados
  let cur = null;          // currículo em uso (dados completos)
  let feitas = new Set();  // códigos aprovados
  // Créditos de disciplinas que o índice não conhece (de fora das engenharias, ex.: NCG011),
  // lidos do histórico na importação. Sem isso elas contavam 0 na livre escolha.
  let extras = {};
  let sel = null;          // código selecionado (destaca as setas dele em todas as seções)
  let importado = null;    // leitura do PDF aguardando confirmação
  let idDesejado = null;   // currículo salvo no banco, aplicado quando a aba abrir
  let uniSel = null;       // unidade escolhida no seletor (null: a do currículo em uso; '': todas)

  // ---------- Carregamento ----------
  const v = '?v=' + ctx.versao;
  const pronto = fetch('fluxogramas/index.json' + v)
    .then(r => { if (!r.ok) throw new Error('arquivo não encontrado (' + r.status + ')'); return r.json(); })
    .then(j => { indice = j; })
    .catch(e => { erro = String(e && e.message || e); });

  async function carregar(id) {
    if (!id) return null;
    if (!cache[id]) {
      const r = await fetch('fluxogramas/' + encodeURIComponent(id) + '.json' + v);
      if (!r.ok) throw new Error('currículo não encontrado (' + r.status + ')');
      const c = await r.json();
      // Índice por código, para as buscas não percorrerem listas a cada cartão.
      c.porCod = {};
      for (const o of c.obrig) { o.req = o.req || []; c.porCod[o.cod] = o; }
      for (const o of c.opt) { o.req = o.req || []; o.opt = true; c.porCod[o.cod] = o; }
      c.horasGrupo = new Set(c.horas_grupos || []);
      // Equivalências por código, de duas fontes, juntadas aqui: as que aparecem dentro dos
      // requisitos de cada disciplina (ex.: "MAD201 = EEI201" no requisito de EEI541, desde a v4.3)
      // e, desde a v4.5, os quadros de equivalência do próprio currículo (c.eqc), que trazem os
      // códigos antigos (EEL355 -> EEL280) e as equações (EEE387 = EEE391). Servem para dar a
      // disciplina como feita quando o histórico traz o código equivalente.
      c.eqDe = {};
      const junta = (r, a) => { const l = c.eqDe[r] = c.eqDe[r] || []; if (!l.some(b => b.join() === a.join())) l.push(a); };
      for (const o of [...c.obrig, ...c.opt]) for (const [r, alts] of Object.entries(o.eq || {})) alts.forEach(a => junta(r, a));
      // Nos quadros do currículo a equivalência vale para os dois lados. O lado com um código só é a
      // disciplina que fica feita, e o outro é o que precisa constar no histórico.
      for (const [esq, dir] of c.eqc || []) {
        if (esq.length === 1) junta(esq[0], dir);
        if (dir.length === 1) junta(dir[0], esq);
      }
      cache[id] = c;
    }
    return cache[id];
  }
  async function usar(id) {
    try { cur = await carregar(id); } catch (e) { cur = null; erro = String(e.message || e); }
    // Currículo novo (escolhido, salvo ou o padrão do curso): a unidade do seletor passa a ser a dele.
    if (cur) uniSel = null;
    sel = null;
    render();
  }
  // Nome na lista: os sufixos do SIGA viram texto por extenso.
  const nomeExib = n => n.replace(/ - EAD \(demais polos\)$/, ' (a distância, demais polos)').replace(/ - EAD \((.+)\)$/, ' (a distância: $1)').replace(/ - EAD\b/, ' (a distância)')
    .replace(/ - M\b/, ' (Macaé)').replace(/ - X\b/, ' (Xerém)');
  // v4.6: currículo em desativação no SIGA leva a marca no nome. Só esse estado é destacado:
  // "Ativo" não garante que o curso recebe ingressantes, então o site não diz nada sobre os ativos.
  const desativ = c => /desativa/i.test(c.situacao || '');
  const rotulo = c => nomeExib(c.nome) + ' · currículo ' + String(c.versao).split(' ')[0] + (desativ(c) ? ' · em desativação' : '');
  // v4.5: currículo que abre para quem ainda não escolheu um, pelo curso da Minha grade. Substitui a
  // tabela fixa das engenharias. Entre os currículos do curso, vale nesta ordem: o do próprio curso
  // (e não de uma ênfase), o turno integral e a versão mais recente (Macaé tem a de 2011 e a de 2024).
  // v4.6: antes de tudo, o que não está em desativação no SIGA (Comunicação Social tem o ciclo básico
  // em desativação e as habilitações ativas).
  function candidatos() {
    const nome = ctx.curso();
    const turno = c => /\((Manhã|Tarde|Noite)/.test(c.nome);
    return indice.curriculos.filter(x => nome && x.curso === nome)
      .sort((a, b) => desativ(a) - desativ(b) || (b.base || 0) - (a.base || 0) || turno(a) - turno(b) || String(b.versao).localeCompare(String(a.versao)));
  }
  function idPadrao() {
    const l = candidatos(), c = l[0];
    // Sem o currículo do próprio curso ativo e com mais de uma habilitação ativa (Comunicação Social:
    // Produção Editorial, Publicidade, Radialismo), qualquer escolha seria um chute. Nesse caso o site
    // não abre nenhum e deixa a lista na unidade do curso, para a pessoa escolher a habilitação.
    if (!c || (!c.base && l.filter(x => !x.base && !desativ(x)).length > 1)) return null;
    return c.id;
  }


  // ---------- Requisitos e estados ----------
  const noCur = cod => !!(cur && cur.porCod[cod]);
  // Requisito cumprido: o próprio código aprovado, ou uma equivalência aceita pelo SIGA aprovada inteira.
  function cumprido(o, r) {
    if (feitas.has(r)) return true;
    return ((o.eq && o.eq[r]) || []).some(a => a.every(c => feitas.has(c))) || !!porEquivalencia(r);
  }
  // v4.3: disciplina feita por equivalência: o histórico tem o código antigo ou de outro curso
  // (ex.: EEI201 no lugar de MAD201). Só vale quando a alternativa inteira é de fora do currículo,
  // para não dar como feita uma disciplina só porque outras do próprio currículo foram feitas.
  function porEquivalencia(cod) {
    if (feitas.has(cod) || !cur || !cur.eqDe) return null;
    return (cur.eqDe[cod] || []).find(a => a.every(c => feitas.has(c) && !noCur(c))) || null;
  }
  // Nas obrigatórias, um requisito fora do currículo e sem equivalência costuma ser código antigo
  // (ex.: FIT111): não bloqueia, mas aparece com "?" no detalhe. Nas optativas, requisito de fora
  // é disciplina de outro curso de verdade (ex.: FCB105 Sociologia I) e bloqueia até ser aprovado.
  const verificavel = (o, r) => noCur(r) || ((o.eq && o.eq[r]) || []).some(a => a.every(noCur));
  function estado(o) {
    if (feitas.has(o.cod) || porEquivalencia(o.cod)) return 'feita';
    const falta = o.req.filter(([r, t]) => t === 'P' && (o.opt || verificavel(o, r)) && !cumprido(o, r));
    return falta.length ? 'bloq' : 'livre';
  }
  // De onde saem as setas de um requisito: o próprio código, ou a primeira equivalência formada
  // só por disciplinas do currículo (ex.: EEL330 -> FIM230 + FIN231). Nas optativas, um requisito
  // de fora do curso também vira cartão (na coluna da esquerda), então ele mesmo é a origem.
  function origens(o, r) {
    if (noCur(r)) return [r];
    const alt = ((o.eq && o.eq[r]) || []).find(a => a.every(noCur));
    if (alt) return alt;
    return o.opt ? [r] : [];
  }

  // ---------- Créditos e horas ----------
  // Categorias como no SIGA: o (obrigatórias), s (requisitos suplementares: projeto, estágio...),
  // r (escolha restrita com crédito), c (condicionada), l (livre) e a (atividades em horas).
  // Cada categoria tem teto: crédito a mais numa não completa outra.
  function progresso() {
    const ex = cur.exige;
    const cat = {};
    for (const k of ['o', 's', 'r', 'c', 'l', 'a']) cat[k] = { feito: 0, exige: (ex[k] || {})[k === 'a' ? 'h' : 'cr'] || 0, lista: [] };
    // Disciplinas feitas por equivalência contam com os créditos do currículo, e os códigos
    // equivalentes saem da livre escolha, para os mesmos créditos não contarem duas vezes.
    const efetivas = new Set(feitas), usados = new Set();
    for (const o of [...cur.obrig, ...cur.opt]) { const a = porEquivalencia(o.cod); if (a) { efetivas.add(o.cod); a.forEach(c => usados.add(c)); } }
    for (const cod of efetivas) {
      if (usados.has(cod)) continue;
      const o = cur.porCod[cod];
      let k, val;
      if (!o) { k = 'l'; val = Number(indice.creditos[cod] ?? extras[cod]) || 0; }
      else if (!o.opt) { k = o.rcs ? 's' : 'o'; val = o.cr; }
      else if (o.tipo === 'r' && cur.horasGrupo.has(o.grupo || '')) { k = 'a'; val = o.ch; }
      else { k = o.tipo; val = o.cr; }
      cat[k].feito += val;
      if (k !== 'o' && k !== 's') cat[k].lista.push(cod);
    }
    let feito = 0, soma = 0;
    for (const k of ['o', 's', 'r', 'c', 'l']) { cat[k].conta = Math.min(cat[k].feito, cat[k].exige); feito += cat[k].conta; soma += cat[k].exige; }
    cat.a.conta = Math.min(cat.a.feito, cat.a.exige);
    return { cat, feito, total: Math.max((ex.t || {}).cr || 0, soma) };
  }

  // ---------- Geometria compartilhada ----------
  const xCol = c => MARG + c * (CW + GX);
  const yLin = (r, topo) => topo + r * (CH + GY);

  // Linha poligonal com cantos arredondados.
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

  // Roteamento: sai pela direita da origem, desce no vão logo depois dela, atravessa pelo vão
  // entre linhas acima do destino (onde não há cartões), desce no vão antes do destino e entra
  // pela esquerda. Cada origem ganha uma faixa própria em cada vão, para não sobrepor setas.
  // arestas: [{s, d, t, a: {c, r}, b: {c, r}}]; devolve as mesmas com o desenho (path) pronto.
  function rotear(arestas, topo) {
    const faixaV = {}, faixaH = {}, corDe = {};
    let nCor = 0;
    const faixa = (mapa, chave, id) => { const m = (mapa[chave] = mapa[chave] || {}); if (!(id in m)) m[id] = Object.keys(m).length; return m[id]; };
    const entradas = {};
    for (const e of arestas) {
      if (!(e.s in corDe)) corDe[e.s] = CORES[nCor++ % CORES.length];
      e.cor = corDe[e.s];
      (entradas[e.d] = entradas[e.d] || []).push(e);
    }
    // Portas de entrada espalhadas na lateral esquerda do destino, uma por seta.
    for (const l of Object.values(entradas)) { l.sort((p, q) => p.a.r - q.a.r); l.forEach((e, i) => { e.yIn = yLin(e.b.r, topo) + CH * (i + 1) / (l.length + 1); }); }
    for (const e of arestas) {
      const x1 = xCol(e.a.c) + CW, y1 = yLin(e.a.r, topo) + CH / 2;
      const x2 = xCol(e.b.c) - 2, y2 = e.yIn;
      const vaoS = x1 + 8 + faixa(faixaV, 's' + e.a.c, e.s) * 6 % (GX - 22);
      let pts;
      if (e.b.c === e.a.c + 1) pts = [[x1, y1], [vaoS, y1], [vaoS, y2], [x2, y2]];
      else {
        const yh = yLin(e.b.r, topo) - GY + 6 + faixa(faixaH, 'r' + e.b.r + 'c' + e.b.c, e.s) * 5 % (GY - 10);
        const vaoD = x2 - 10 - faixa(faixaV, 'd' + e.b.c, e.d) * 6 % (GX - 22);
        pts = [[x1, y1], [vaoS, y1], [vaoS, yh], [vaoD, yh], [vaoD, y2], [x2, y2]];
      }
      e.path = caminho(pts); e.x2 = x2; e.y2 = y2;
    }
    return arestas;
  }

  // ---------- Layouts ----------
  // Obrigatórias: uma coluna por período. Os cartões de cada período são ordenados pela posição
  // média dos requisitos e dos dependentes, em algumas passadas, para encurtar e descruzar setas.
  function layoutObrig() {
    // v4.5: todas as colunas de 1 até o último período, mesmo as sem obrigatória (Filosofia só tem
    // obrigatórias no 1º, 5º e 7º). Antes a numeração pulava e parecia que faltava período.
    const tem = new Set(cur.obrig.map(o => o.per)), ult = Math.max(0, ...tem);
    const per = [...(tem.has(0) ? [0] : []), ...Array.from({ length: ult }, (_, i) => i + 1)];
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
    const cards = cur.obrig.map(o => ({ o, ...pos[o.cod] }));
    const arestas = [];
    for (const o of cur.obrig) for (const [r, t] of o.req) for (const s of origens(o, r)) if (pos[s]) arestas.push({ s, d: o.cod, t, a: pos[s], b: pos[o.cod] });
    const titulos = per.map((p, ci) => ({ c: ci, txt: p ? p + 'º período' : 'Sem período' }));
    return { cards, arestas, titulos, ncols: per.length, nlin: Math.max(...cols.map(l => l.length)) };
  }

  // Optativas: coluna 0 com as disciplinas exigidas por elas (obrigatórias do curso ou disciplinas
  // de fora), e uma grade com as optativas. As que têm requisito vêm primeiro, perto da linha do
  // requisito, como no fluxograma impresso; as sem requisito preenchem o resto em ordem de código.
  function layoutOpt(itens) {
    const naSecao = new Set(itens.map(o => o.cod));
    const fontes = [];
    for (const o of itens) for (const [r] of o.req) for (const s of origens(o, r)) {
      if (!naSecao.has(s) && !fontes.includes(s)) fontes.push(s);
    }
    // Requisitos por período (obrigatórias primeiro) e código, para a coluna ler de cima para baixo.
    fontes.sort((a, b) => ((cur.porCod[a] || {}).per || 99) - ((cur.porCod[b] || {}).per || 99) || a.localeCompare(b));
    const pos = {};
    fontes.forEach((s, i) => { pos[s] = { c: 0, r: i }; });
    const c0 = fontes.length ? 1 : 0;
    const linhaReq = o => { const rs = o.req.flatMap(([r]) => origens(o, r)).filter(s => pos[s] && pos[s].c === 0 && c0).map(s => pos[s].r); return rs.length ? Math.min(...rs) : Infinity; };
    const ordem = itens.slice().sort((a, b) => linhaReq(a) - linhaReq(b) || a.cod.localeCompare(b.cod));
    ordem.forEach((o, i) => { pos[o.cod] = { c: c0 + i % COLS_OPT, r: Math.floor(i / COLS_OPT) }; });
    const cards = [
      ...fontes.map(s => ({ o: cur.porCod[s] || { cod: s, nome: 'Disciplina de outro curso', cr: '', fora: true, req: [] }, ...pos[s], fonte: true })),
      ...ordem.map(o => ({ o, ...pos[o.cod] })),
    ];
    const arestas = [];
    for (const o of itens) for (const [r, t] of o.req) for (const s of origens(o, r)) if (pos[s]) arestas.push({ s, d: o.cod, t, a: pos[s], b: pos[o.cod] });
    return { cards, arestas, titulos: [], ncols: c0 + Math.min(COLS_OPT, ordem.length), nlin: Math.max(fontes.length, Math.ceil(ordem.length / COLS_OPT)) };
  }

  // ---------- Cadeia de requisitos ----------
  // Todos os requisitos indiretos de uma disciplina: os requisitos dos requisitos, e assim por
  // diante, sem os diretos (que já têm destaque próprio). Segue as mesmas origens das setas,
  // então equivalências (ex.: EEL330 -> FIM230 + FIN231) entram do mesmo jeito.
  // v4.0: o caminho para frente. Tudo o que a disciplina libera direta ou indiretamente
  // (o que ela libera, o que isso libera, e assim por diante). O mapa reverso é montado uma vez
  // por currículo, porque percorrer todas as disciplinas a cada clique seria repetitivo.
  function descendentes(cod) {
    if (!cur._lib) {
      cur._lib = {};
      for (const x of [...cur.obrig, ...cur.opt]) for (const [r] of x.req) for (const s of origens(x, r)) (cur._lib[s] = cur._lib[s] || new Set()).add(x.cod);
    }
    const diretos = new Set(cur._lib[cod] || []), todos = new Set(diretos), fila = [...diretos];
    while (fila.length) for (const d of cur._lib[fila.shift()] || []) if (!todos.has(d) && d !== cod) { todos.add(d); fila.push(d); }
    todos.diretos = diretos;
    return todos;
  }

  function ancestrais(cod) {
    const diretos = new Set(), todos = new Set();
    const o0 = cur.porCod[cod];
    if (!o0) return todos;
    o0.req.forEach(([r]) => origens(o0, r).forEach(s => diretos.add(s)));
    const fila = [...diretos];
    while (fila.length) {
      const c = fila.shift(), o = cur.porCod[c];
      if (!o) continue;
      for (const [r] of o.req) for (const s of origens(o, r)) if (!todos.has(s) && s !== cod) { todos.add(s); fila.push(s); }
    }
    diretos.forEach(s => todos.delete(s));
    // Para desenhar a cadeia: os diretos também entram como ponta das setas indiretas.
    diretos.forEach(s => todos.add(s));
    todos.diretos = diretos;
    return todos;
  }

  // ---------- Desenho de uma seção ----------
  function desenharSecao(L, emHoras) {
    // Com títulos de período, o vão por onde passam as setas que chegam à primeira linha
    // (de GY px logo acima dela) precisa ficar abaixo dos títulos, que vão de 12 a ~38 px.
    const topo = L.titulos.length ? 40 + GY + 2 : 24;
    const W = MARG * 2 + L.ncols * CW + (L.ncols - 1) * GX, H = topo + L.nlin * (CH + GY) - GY + MARG;
    const A = rotear(L.arestas, topo);
    const rel = new Set();
    if (sel) A.forEach(e => { if (e.s === sel) rel.add(e.d); if (e.d === sel) rel.add(e.s); });
    // Também os requisitos dos requisitos (cadeia indireta), em tom mais fraco.
    const anc = sel ? ancestrais(sel) : new Set();
    // Seta da cadeia: liga dois requisitos (diretos ou indiretos) da disciplina selecionada.
    const cadeia = e => anc.has(e.s) && anc.has(e.d);
    // Cadeia para frente: setas entre disciplinas liberadas direta ou indiretamente, mais apagadas.
    const des = sel ? descendentes(sel) : new Set();
    const futura = e => des.has(e.s) && des.has(e.d);
    let h = `<div class="fwrap" style="width:${W}px;height:${H}px">`;
    h += L.titulos.map(t => `<div class="fper" style="left:${xCol(t.c)}px;width:${CW}px">${esc(t.txt)}</div>`).join('');
    h += `<svg class="fsvg" width="${W}" height="${H}" aria-hidden="true">`;
    const ligada = e => sel && (e.s === sel || e.d === sel);
    const indireta = e => !ligada(e) && cadeia(e);
    const fut = e => !ligada(e) && !indireta(e) && futura(e);
    for (const e of A.slice().sort((a, b) => ligada(a) - ligada(b))) {
      h += `<g class="ar${ligada(e) ? ' on' : indireta(e) ? ' ind' : fut(e) ? ' fut' : sel ? ' off' : ''}"><path d="${e.path}" stroke="${e.cor}"${e.t === 'C' ? ' stroke-dasharray="5 4"' : ''}/><path class="pt" d="M${e.x2},${e.y2} l-7,-4 v8 z" fill="${e.cor}"/></g>`;
    }
    h += '</svg>';
    for (const k of L.cards) {
      const o = k.o, st = estado(o);
      const ind = anc.has(o.cod) && !rel.has(o.cod);
      const fu = !ind && des.has(o.cod) && !rel.has(o.cod);
      const cls = ['fc', st, k.fonte ? 'fonte' : '', o.fora ? 'fora' : '', sel === o.cod ? 'sel' : '', sel && sel !== o.cod && !rel.has(o.cod) && !ind && !fu ? 'off' : '', rel.has(o.cod) ? 'rel' : '', ind ? 'ind' : '', fu ? 'fut' : ''].join(' ');
      const dica = { feita: 'Concluída', livre: 'Liberada: você já tem os pré-requisitos', bloq: 'Bloqueada: falta pré-requisito' }[st];
      const valor = emHoras && o.opt ? o.ch + ' h' : (o.cr !== '' ? o.cr + ' cr' : '');
      const sub = k.fonte && o.per ? o.per + 'º' : '';   // período da obrigatória, curto para caber na linha
      h += `<div class="${cls}" data-c="${esc(o.cod)}" style="left:${xCol(k.c)}px;top:${yLin(k.r, topo)}px;width:${CW}px;height:${CH}px" title="${esc(o.cod + ' ' + o.nome + (o.fora ? '\nRequisito de fora do curso' : '') + '\n' + dica + '\nClique para ver as ligações')}">
        <button type="button" class="ck" aria-label="${st === 'feita' ? 'Desmarcar' : 'Marcar'} ${esc(o.cod)} como concluída" title="${st === 'feita' ? 'Desmarcar como concluída' : 'Marcar como concluída'}">${st === 'feita' ? '✓' : ''}</button>
        <b>${esc(o.cod)} <small>${esc(valor)}${sub ? ' · ' + sub : ''}</small></b><span>${esc(o.nome)}</span></div>`;
    }
    return h + '</div>';
  }

  // ---------- Livre escolha (v4.3) ----------
  // Códigos aprovados fora do currículo, que contam como livre escolha. Ficam de fora os que já
  // concluem uma disciplina do currículo por equivalência, como no cálculo dos créditos.
  function livresFora() {
    const usados = new Set();
    for (const o of [...cur.obrig, ...cur.opt]) (porEquivalencia(o.cod) || []).forEach(c => usados.add(c));
    return [...feitas].filter(c => !cur.porCod[c] && !usados.has(c)).sort().map(c => ({
      cod: c, nome: (ctx.nomeDe && ctx.nomeDe(c)) || 'Disciplina de outro curso',
      cr: Number(indice.creditos[c] ?? extras[c]) || '', req: [], fora: true, livreFora: true,
    }));
  }
  // Quadro abaixo das restritas: as disciplinas de outros cursos já aprovadas (do histórico ou
  // marcadas na aba Matérias). O SIGA não publica lista de livre escolha, porque vale qualquer
  // disciplina de fora do currículo: para escolher uma, o botão leva à aba Matérias (v4.5).
  function secaoLivre(p) {
    const itens = [...cur.opt.filter(o => o.tipo === 'l'), ...livresFora()];
    if (!itens.length && !p.cat.l.exige) return '';
    const bt = ctx.procurar ? ' <button type="button" class="btn ghost fproc" data-fproc>Procurar disciplinas</button>' : '';
    const tit = `<h3 class="fsec">Livre escolha <small>${p.cat.l.conta}/${p.cat.l.exige} créditos</small>${bt}</h3>`;
    const como = 'Vale qualquer disciplina de outro curso. Elas aparecem aqui quando você importa o histórico ou marca uma como feita na aba Matérias.';
    if (!itens.length) return tit + `<p class="mut fdesc">Nenhuma disciplina de livre escolha ainda. ${como}</p>`;
    return tit + `<p class="mut fdesc">${como} Desmarcar uma tira a disciplina da contagem.</p><div class="fscroll">` + desenharSecao(layoutOpt(itens), false) + '</div>';
  }

  // ---------- Seletores: instituição, unidade e curso ----------
  // v4.5: como na aba Matérias. Uma lista única com os 272 currículos ficava comprida demais.
  // A unidade começa na do currículo em uso. Com "Todas as unidades", a lista de cursos volta a ser
  // a completa, agrupada por unidade. Trocar a unidade só filtra a lista: o currículo aberto continua
  // o mesmo até a pessoa escolher outro.
  const uniDe = c => c.unidade || 'Outros';
  function seletores() {
    // Sem currículo aberto, a unidade do curso da Minha grade (quando o site não escolheu por ela).
    if (uniSel === null) { const c = cur ? indice.curriculos.find(x => x.id === cur.id) || cur : candidatos()[0]; uniSel = c ? uniDe(c) : ''; }
    const porUni = {};
    for (const c of indice.curriculos) (porUni[uniDe(c)] = porUni[uniDe(c)] || []).push(c);
    const unis = Object.keys(porUni).sort((a, b) => a.localeCompare(b, 'pt'));
    if (uniSel && !porUni[uniSel]) uniSel = '';
    $('#funi').innerHTML = '<option value="">Todas as unidades</option>' + unis.map(u => `<option value="${esc(u)}"${u === uniSel ? ' selected' : ''}>${esc(u)}</option>`).join('');
    // Em cada unidade, os em desativação vão para o fim. Com uma unidade escolhida eles ficam num grupo
    // próprio; com todas, os grupos já são as unidades, e a marca no nome basta.
    const ordem = l => l.slice().sort((a, b) => desativ(a) - desativ(b) || rotulo(a).localeCompare(rotulo(b), 'pt'));
    const opc = (c, semMarca) => `<option value="${esc(c.id)}"${cur && c.id === cur.id ? ' selected' : ''}>${esc(semMarca ? rotulo(c).replace(/ · em desativação$/, '') : rotulo(c))}</option>`;
    const daUni = l => { const o = ordem(l), at = o.filter(c => !desativ(c)), de = o.filter(desativ);
      return at.map(c => opc(c)).join('') + (de.length ? `<optgroup label="Em desativação no SIGA">${de.map(c => opc(c, true)).join('')}</optgroup>` : ''); };
    const lista = uniSel ? daUni(porUni[uniSel])
      : unis.map(u => `<optgroup label="${esc(u)}">${ordem(porUni[u]).map(c => opc(c)).join('')}</optgroup>`).join('');
    $('#fcur').innerHTML = '<option value="">Escolha o curso</option>' + lista;
  }

  // ---------- Página ----------
  function render() {
    const el = $('#flx');
    if (!indice) { el.innerHTML = `<p class="mut">${erro ? 'Fluxogramas não carregaram: ' + esc(erro) : 'Carregando fluxogramas...'}</p>`; return; }
    seletores();
    if (!cur) {
      el.innerHTML = `<p class="mut">${erro ? esc(erro) + '. ' : ''}Escolha o seu currículo na lista acima, ou importe o histórico em PDF para o site descobrir sozinho.</p>`;
      $('#fprog').innerHTML = ''; $('#ftab').innerHTML = ''; $('#fdet').hidden = true; return;
    }

    // Barra de progresso: porcentagem e, entre parênteses, créditos feitos / créditos totais.
    const p = progresso(), pct = p.total ? Math.round(100 * p.feito / p.total) : 0;
    const nomes = { o: 'Obrigatórias', r: 'Escolha restrita', c: 'Escolha condicionada', l: 'Livre escolha', a: 'Atividades' };
    const mini = ['o', 'r', 'c', 'l', 'a'].filter(k => p.cat[k].exige).map(k => {
      // Na barrinha, obrigatórias e suplementares (projeto, estágio) aparecem juntas.
      const c = k === 'o' ? { conta: p.cat.o.conta + p.cat.s.conta, exige: p.cat.o.exige + p.cat.s.exige, feito: p.cat.o.feito + p.cat.s.feito } : p.cat[k];
      const un = k === 'a' ? ' h' : '';
      // v4.5: em obrigatórias, a contagem de matérias vem junto dos créditos. Só aqui ela é exata,
      // porque as optativas são exigidas em créditos e não em número de disciplinas.
      const nm = k === 'o' ? ` · ${cur.obrig.filter(o => estado(o) === 'feita').length}/${cur.obrig.length} matérias` : '';
      return `<div class="pcat" title="${esc(nomes[k])}: ${c.feito}${un} concluídos${c.feito > c.exige ? ', dos quais ' + c.exige + un + ' contam' : ''}"><b>${nomes[k]}</b><div class="mini"><div style="width:${Math.round(100 * c.conta / c.exige)}%"></div></div><small>${c.conta}/${c.exige}${un}${nm}</small></div>`;
    }).join('');
    $('#fprog').innerHTML = `<div class="pbar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" title="Créditos concluídos que contam para a formatura"><div style="width:${pct}%"></div><span>${pct}% (${p.feito}/${p.total} créditos)</span></div><div class="pcats">${mini}</div>`;

    // Seções na ordem do fluxograma impresso.
    const secao = (titulo, extra, L, horas, desc) => `<h3 class="fsec">${titulo}${extra ? ' <small>' + extra + '</small>' : ''}</h3>${desc ? '<p class="mut fdesc">' + desc + '</p>' : ''}<div class="fscroll">${desenharSecao(L, horas)}</div>`;
    // Aviso do currículo (ciclo básico, internato da Medicina), vindo do gerador.
    let h = cur.aviso ? `<p class="faviso">${esc(cur.aviso)}</p>` : '';
    if (desativ(cur)) h += '<p class="faviso">Este currículo está em desativação no SIGA. Ele continua valendo para quem já está nele.</p>';
    h += secao('Disciplinas obrigatórias', '', layoutObrig(), false);
    const cond = cur.opt.filter(o => o.tipo === 'c');
    if (cond.length) h += secao('Optativas de escolha condicionada', `${p.cat.c.conta}/${p.cat.c.exige} créditos`, layoutOpt(cond), false, 'À esquerda, as disciplinas exigidas por elas.');
    const grupos = [...new Set(cur.opt.filter(o => o.tipo === 'r').map(o => o.grupo || ''))];
    // v4.5: em currículos com vários grupos de crédito (Música, Filosofia, ênfases da Civil), cada
    // grupo mostra a referência que vem da grade do SIGA. Ela não bloqueia nada: o SIGA só exige o
    // total da escolha restrita, e a referência é a soma do que a grade sugere cursar de cada grupo.
    const ref = cur.ref_grupos || {};
    for (const g of grupos.filter(g => !cur.horasGrupo.has(g))) {
      const itens = cur.opt.filter(o => o.tipo === 'r' && (o.grupo || '') === g);
      const noGrupo = itens.filter(o => estado(o) === 'feita').reduce((s, o) => s + o.cr, 0);
      const extra = ref[g] ? `${noGrupo}/${ref[g]} créditos neste grupo (referência) · ${p.cat.r.conta}/${p.cat.r.exige} no total` : `${p.cat.r.conta}/${p.cat.r.exige} créditos`;
      const desc = (ref[g] ? 'O SIGA exige só o total da escolha restrita. A referência do grupo é o que a grade sugere cursar dele. ' : '') + 'Requisitos de outros cursos aparecem à esquerda, com contorno azul.';
      h += secao('Optativas de escolha restrita' + (g ? ' (' + esc(g) + ')' : ''), extra, layoutOpt(itens), false, desc);
    }
    h += secaoLivre(p);
    for (const g of grupos.filter(g => cur.horasGrupo.has(g)))
      h += secao('Atividades complementares' + (g ? ' (' + esc(g) + ')' : ''), `${p.cat.a.conta}/${p.cat.a.exige} horas`, layoutOpt(cur.opt.filter(o => o.tipo === 'r' && (o.grupo || '') === g)), true, 'Não valem créditos: contam horas. Marque as que você já fez.');
    // v4.1: o redesenho troca todo o HTML, e as caixas com rolagem voltavam para o começo a cada
    // clique (marcar como concluída jogava a tela para a esquerda). Guarda a posição de cada caixa
    // e devolve depois, desde que seja o mesmo currículo.
    const pos = el.dataset.cur === cur.id ? [...el.querySelectorAll('.fscroll')].map(b => [b.scrollLeft, b.scrollTop]) : [];
    el.innerHTML = h;
    el.dataset.cur = cur.id;
    el.querySelectorAll('.fscroll').forEach((b, i) => { if (pos[i]) [b.scrollLeft, b.scrollTop] = pos[i]; });
    tabela(p);
    detalhe();
  }

  // Tabela final, como os "Critérios para conclusão do curso" do fluxograma do DEL.
  function tabela(p) {
    const ex = cur.exige;
    const linhas = [
      ['o', 'Disciplinas obrigatórias'], ['s', 'Requisitos curriculares suplementares'],
      ['c', 'Optativas de escolha condicionada'], ['r', 'Optativas de escolha restrita'],
      ['a', 'Atividades complementares (horas)'], ['l', 'Optativas de livre escolha'],
    ].filter(([k]) => (ex[k] || {}).cr || (ex[k] || {}).h);
    const nome = c => (cur.porCod[c] || {}).nome || '';
    // O SIGA soma as horas das atividades (ACE) às da escolha restrita. Na tabela elas aparecem
    // separadas, como no fluxograma do DEL (EEC: 525 h = 120 h de disciplinas + 405 h de ACE).
    const horas = k => k === 'r' ? ((ex.r || {}).h || 0) - ((ex.a || {}).h || 0) : (ex[k] || {}).h;
    const row = ([k, n]) => {
      const c = p.cat[k], un = k === 'a' ? ' h' : '';
      const falta = Math.max(0, c.exige - c.conta);
      const lista = c.lista.length ? `<small>${c.lista.sort().map(x => esc(x) + (nome(x) ? ' ' + esc(nome(x)) : '')).join(', ')}</small>` : '';
      return `<tr><td data-l="Item">${n}${lista}</td><td data-l="Exigido" class="num">${c.exige}${un}</td><td data-l="Concluído" class="num">${c.conta}${un}${c.feito > c.exige ? ` <small>(${c.feito}${un} feitos)</small>` : ''}</td><td data-l="Falta" class="num ${falta ? 'falta' : 'ok'}">${falta ? falta + un : '✓'}</td><td data-l="Horas mínimas" class="num">${horas(k) || ''}</td></tr>`;
    };
    const falta = p.total - p.feito;
    $('#ftab').innerHTML = `<h3 class="fsec">Critérios para conclusão do curso</h3>
      <div class="scroll"><table class="tcrit stack"><thead><tr><th>Item do currículo</th><th class="num">Exigido</th><th class="num">Concluído</th><th class="num">Falta</th><th class="num">Horas mínimas</th></tr></thead>
      <tbody>${linhas.map(row).join('')}</tbody>
      <tfoot><tr><td data-l="Item">Total em créditos</td><td data-l="Exigido" class="num">${p.total}</td><td data-l="Concluído" class="num">${p.feito}</td><td data-l="Falta" class="num ${falta ? 'falta' : 'ok'}">${falta || '✓'}</td><td data-l="Horas mínimas" class="num">${(ex.t || {}).h || ''}</td></tr></tfoot></table></div>`;
  }

  // Créditos e carga horária da disciplina, separando teoria e prática, como no fluxograma do DEL
  // (ex.: EEL170 5-4-1 = 5 créditos, 4 teóricos e 1 prático).
  // O SIGA publica a carga horária por tipo, não os créditos por tipo. Os créditos teóricos saem das
  // horas teóricas (15 h por crédito) e os práticos são o que sobra do total. Isso confere com o
  // fluxograma do DEL e com cerca de 92% das disciplinas do scraping. Quando a conta não fecha
  // (horas teóricas que não dão crédito inteiro, ou crédito prático sem hora prática), o painel
  // mostra só as horas, para não inventar uma divisão.
  function cargas(o) {
    const ht = o.ht || 0, hp = o.hp || 0, he = o.he || 0;
    const t = ht / 15, p = o.cr - t;
    const fecha = Number.isInteger(t) && p >= 0 && (p > 0) === (hp > 0);
    const n = (q, um, varios) => q + ' ' + (q === 1 ? um : varios);
    const cr = fecha && (hp || ht)
      ? `${n(o.cr, 'crédito', 'créditos')} (${n(t, 'teórico', 'teóricos')} e ${n(p, 'prático', 'práticos')})`
      : n(o.cr, 'crédito', 'créditos');
    const horas = [ht && ht + ' h teórica', hp && hp + ' h prática', he && he + ' h extensão'].filter(Boolean);
    // Um tipo só: "60 h teórica". Mais de um: "90 h (60 h teórica, 30 h prática)".
    const txtH = horas.length === 1 ? horas[0] : horas.length ? `${o.ch} h (${horas.join(', ')})` : `${o.ch} h`;
    return `<div class="fcarga"><span>${cr}</span><span>${txtH}</span></div>`;
  }

  // Lista "Antes, também precisa de" no painel: a cadeia indireta, com o que já foi concluído.
  function indiretosHtml(o) {
    const a = ancestrais(o.cod), l = [...a].filter(c => !a.diretos.has(c)).sort();
    if (!l.length) return '';
    return `<p>Antes, também precisa de</p><ul>${l.map(c => `<li class="${feitas.has(c) ? 'ok' : 'no'} ind">${feitas.has(c) ? '✓' : '✗'} ${esc(c)} ${esc((cur.porCod[c] || {}).nome || '')}</li>`).join('')}</ul>`;
  }

  // Lista "Depois, também libera": o que fica liberado mais adiante na cadeia (sem os diretos).
  function futurosHtml(o) {
    const d = descendentes(o.cod), l = [...d].filter(c => !d.diretos.has(c)).sort();
    if (!l.length) return '';
    return `<p>Depois, também libera</p><ul>${l.map(c => `<li class="fut">${esc(c)} ${esc((cur.porCod[c] || {}).nome || '')}</li>`).join('')}</ul>`;
  }

  // Painel com requisitos e o que a disciplina libera, para quem prefere ler a seguir setas.
  function detalhe() {
    const box = $('#fdet');
    if (!sel || !cur) { box.hidden = true; return; }
    const o = cur.porCod[sel];
    const lf = !o && livresFora().find(x => x.cod === sel);
    if (lf) { box.innerHTML = `<b>${esc(lf.cod)} · ${esc(lf.nome)}</b><small>Livre escolha: disciplina de fora do currículo${lf.cr !== '' ? ', ' + lf.cr + ' créditos' : ''}.</small>`; box.hidden = false; return; }
    if (!o) { box.innerHTML = `<b>${esc(sel)}</b><small>Disciplina de outro curso, exigida por optativas deste currículo. Marque como concluída se você já foi aprovado nela.</small>`; box.hidden = false; return; }
    const libera = [...cur.obrig, ...cur.opt].filter(x => x.req.some(([r]) => origens(x, r).includes(o.cod)));
    const linha = ([r, t]) => {
      const ok = cumprido(o, r), ver = o.opt || verificavel(o, r);
      const alts = (o.eq && o.eq[r]) || [];
      return `<li class="${ok ? 'ok' : ver ? 'no' : 'mut'}">${ok ? '✓' : ver ? '✗' : '?'} ${esc(r)}${cur.porCod[r] ? ' ' + esc(cur.porCod[r].nome) : ''} ${t === 'C' ? '(co-requisito)' : ''}${alts.length ? `<small> ou ${alts.map(a => esc(a.join(' + '))).join(' ou ')}</small>` : ''}${ver ? '' : '<small> fora deste currículo, não verificado</small>'}</li>`;
    };
    const tipo = o.opt ? { r: 'Optativa de escolha restrita', c: 'Optativa de escolha condicionada', l: 'Livre escolha' }[o.tipo] + (o.grupo ? ' (' + o.grupo + ')' : '') : (o.rcs ? 'Requisito curricular suplementar' : 'Obrigatória') + ' · ' + o.per + 'º período';
    const peq = porEquivalencia(o.cod);
    box.innerHTML = `<b>${esc(o.cod)} · ${esc(o.nome)}</b><small>${esc(tipo)}</small>${peq ? `<p class="ok">✓ Concluída por equivalência: ${esc(peq.join(' + '))}</p>` : ''}${cargas(o)}
      <p>Exige</p><ul>${o.req.length ? o.req.map(linha).join('') : '<li class="mut">Nenhum requisito</li>'}</ul>
      ${indiretosHtml(o)}
      <p>Libera</p><ul>${libera.length ? libera.map(x => `<li>${esc(x.cod)} ${esc(x.nome)}</li>`).join('') : '<li class="mut">Nada neste currículo</li>'}</ul>
      ${futurosHtml(o)}`;
    box.hidden = false;
  }

  // ---------- Interação ----------
  // Clique no círculo marca ou desmarca; no resto do cartão seleciona. Vale para todas as seções.
  $('#flx').addEventListener('click', e => {
    if (e.target.closest('[data-fproc]')) { ctx.procurar(); return; }
    const card = e.target.closest('.fc');
    if (!card) { if (sel) { sel = null; render(); } return; }
    const cod = card.dataset.c;
    if (e.target.closest('.ck')) {
      const eq = porEquivalencia(cod);
      if (eq) { ctx.status(cod + ' está concluída por equivalência com ' + eq.join(' + ') + ', que veio do histórico.'); return; }
      feitas.has(cod) ? feitas.delete(cod) : feitas.add(cod); gravar();
    }
    else sel = sel === cod ? null : cod;
    render();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel && !$('#v3').hidden) { sel = null; render(); } });
  $('#funi').addEventListener('change', () => { uniSel = $('#funi').value; seletores(); });
  $('#fcur').addEventListener('change', async () => { await usar($('#fcur').value); idDesejado = cur ? cur.id : null; gravar(); });

  function gravar() {
    ctx.gravar({ curriculo: cur ? cur.id : '', feitas: [...feitas].sort(), extras });
  }

  // ---------- Importar histórico em PDF ----------
  // O PDF é lido no próprio navegador com o pdf.js. Do arquivo, só entram no banco os códigos das
  // disciplinas aprovadas e, para as que o site não conhece, os créditos delas.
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
  // Remonta as linhas de cada página juntando os pedaços de texto que estão na mesma altura.
  async function textoDoPdf(arquivo) {
    const lib = await carregarPdfJs();
    const pdf = await lib.getDocument({ data: await arquivo.arrayBuffer() }).promise;
    const linhas = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const porY = new Map();
      for (const it of (await (await pdf.getPage(i)).getTextContent()).items) {
        const y = Math.round(it.transform[5] / 2);
        if (!porY.has(y)) porY.set(y, []);
        porY.get(y).push(it);
      }
      [...porY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, l]) => linhas.push(l.sort((a, b) => a.transform[4] - b.transform[4]).map(t => t.str).join(' ')));
    }
    return linhas.join('\n');
  }
  // Cada disciplina vem numa linha: código, nome, créditos, carga, grau... e a situação final.
  // Só AP (aprovado) conta. O código precisa ter dígito, para não confundir com nomes em maiúsculas.
  function lerHistorico(txt) {
    const aprov = new Set(), cred = {};
    for (const l of txt.split('\n')) {
      const m = l.match(/\b([A-Z]{3}[A-Z0-9]{3})\b\s+\S.*?\s(AP|RM|RF|RFM)\b/);
      if (!m || !/\d/.test(m[1]) || m[2] !== 'AP') continue;
      aprov.add(m[1]);
      // CrR (créditos requisitados): primeiro número decimal depois do nome da disciplina.
      const c = l.slice(l.indexOf(m[1]) + 6).match(/\s(\d{1,2}\.\d)\s/);
      if (c) cred[m[1]] = Number(c[1]);
    }
    // Curso: o histórico traz "NNNNN - Nome do Curso". Procura um currículo com esse nome.
    const tn = norm(txt);
    const curso = indice.curriculos.filter(c => !/noite|tarde/i.test(c.nome)).find(c => tn.includes(' - ' + norm(c.nome) + '\n') || tn.includes(' - ' + norm(c.nome) + ' '));
    return { aprov, curso, cred };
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
      const alvo = importado.curso ? await carregar(importado.curso.id) : cur;
      const nOb = alvo ? alvo.obrig.filter(o => importado.aprov.has(o.cod)).length : 0;
      box.innerHTML = `<p><b>${importado.aprov.size} disciplinas aprovadas</b> encontradas${alvo ? `, ${nOb} delas obrigatórias de ${esc(rotulo(alvo))}` : ''}.${importado.curso && cur && importado.curso.id !== cur.id ? ' O currículo vai ser trocado para o do histórico.' : ''}</p>
        <p class="mut">Elas serão somadas às que já estão marcadas. Do PDF, só os códigos das disciplinas são guardados.</p>
        <div class="row"><button type="button" class="btn pri" data-x="ok">Confirmar importação</button><button type="button" class="btn ghost" data-x="fechar">Cancelar</button></div>`;
    } catch (err) {
      box.innerHTML = `<p>Não consegui ler o PDF: ${esc(err && err.message || err)}.</p><button type="button" class="btn" data-x="fechar">Fechar</button>`;
    }
  });
  $('#fimp').addEventListener('click', async e => {
    const x = e.target.dataset.x;
    if (!x) return;
    if (x === 'ok' && importado) {
      const imp = importado;
      if (imp.curso) { cur = await carregar(imp.curso.id); idDesejado = cur.id; uniSel = null; }
      imp.aprov.forEach(c => { feitas.add(c); if (indice.creditos[c] == null && imp.cred[c]) extras[c] = imp.cred[c]; });
      gravar(); sel = null; render();
      ctx.status('Histórico importado: ' + imp.aprov.size + ' disciplinas aprovadas.');
    }
    importado = null; $('#fimp').hidden = true;
  });

  // ---------- Interface pública ----------
  const api = {
    // Documento da pessoa chegou do banco (ou mudou em outro aparelho).
    receber(doc) {
      feitas = new Set(Array.isArray(doc && doc.feitas) ? doc.feitas.map(String) : []);
      extras = {};
      for (const [k, val] of Object.entries((doc && doc.extras) || {})) if (Number(val) > 0 && Number(val) <= 30) extras[String(k)] = Number(val);
      idDesejado = (doc && doc.curriculo) || null;
      if (!$('#v3').hidden) api.mostrar();
    },
    // v4.5: disciplinas que a pessoa já pode cursar, para as sugestões da Minha grade.
    // Carrega o currículo sem desenhar o fluxograma. Obrigatórias liberadas sempre entram.
    // Optativas de escolha restrita e condicionada só entram se ainda faltam créditos naquela
    // categoria. Livre escolha fica de fora: qualquer disciplina serve, então sugerir não ajuda.
    async sugestoes() {
      await pronto;
      if (!indice) return { erro: erro || 'índice dos currículos não carregou' };
      const id = idDesejado || (cur && cur.id) || idPadrao();
      if (!id) return { semCurriculo: true };
      if (!cur || cur.id !== id) {
        try { cur = await carregar(id); } catch (e) { return { erro: String(e.message || e) }; }
      }
      const p = progresso(), falta = k => p.cat[k].exige > p.cat[k].conta;
      const item = o => ({
        cod: o.cod, nome: o.nome, cr: o.cr, per: o.per, tipo: o.opt ? o.tipo : 'o',
        libera: descendentes(o.cod).size, liberaDir: descendentes(o.cod).diretos.size,
        // Co-requisito ainda não feito: dá para cursar, mas junto com ele no mesmo período.
        coreq: o.req.filter(([r, t]) => t === 'C' && !cumprido(o, r)).map(([r]) => r),
      });
      const obrig = cur.obrig.filter(o => estado(o) === 'livre').map(item);
      const opt = cur.opt.filter(o => ((o.tipo === 'r' && !cur.horasGrupo.has(o.grupo || '') && falta('r')) || (o.tipo === 'c' && falta('c'))) && estado(o) === 'livre').map(item);
      return { curriculo: rotulo(cur), feitas: feitas.size, lista: [...obrig, ...opt] };
    },
    // v4.5: usados pela ficha da aba Matérias ("Marcar como feita no fluxograma").
    // feita() diz se o código está marcado. alternar() marca ou desmarca e grava; cr é o crédito
    // da ficha, guardado só se o índice não conhece o código (o mesmo papel dos créditos do histórico).
    feita: cod => feitas.has(cod),
    async alternar(cod, cr) {
      await pronto;
      if (feitas.has(cod)) feitas.delete(cod);
      else { feitas.add(cod); if (indice && indice.creditos[cod] == null && Number(cr) > 0 && Number(cr) <= 30) extras[cod] = Number(cr); }
      gravar();
      return feitas.has(cod);
    },
    // Troca de pessoa: começa do zero até o documento dela chegar.
    reiniciar() { feitas = new Set(); extras = {}; cur = null; sel = null; idDesejado = null; uniSel = null; },
    async mostrar() {
      await pronto;
      if (indice) {
        const id = idDesejado || (cur && cur.id) || idPadrao();
        if (id && (!cur || cur.id !== id)) { await usar(id); return; }
      }
      render();
    },
  };
  return api;
}
