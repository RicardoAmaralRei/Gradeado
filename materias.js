// ---------- Aba Matérias (v4.5) ----------
// Pesquisa nas disciplinas coletadas do SIGA (tools/coleta_siga.py), com filtro por instituição,
// unidade e curso, e uma ficha com créditos, carga horária, ementa e cursos que usam a disciplina.
//
// Dados, todos estáticos no próprio site (nada vai para o Firebase):
//   materias/index.json               lista de instituições. Hoje só a UFRJ, mas o filtro já existe
//                                     para quando outras entrarem.
//   materias/<inst>.json              unidades, cursos e disciplinas sem ementa (busca e filtros)
//   materias/<inst>-siglario.json     v4.5: departamento de cada prefixo do código, com status de prova
//                                     e fontes (pesquisa manual em documentos da UFRJ). Opcional.
//   materias/<inst>-ementas/<P>.json  { código: ementa } das disciplinas cujo código começa com P
//                                     (3 letras, ex.: MAC). Cada ficha baixa só o grupo dela: com a
//                                     UFRJ inteira, as ementas num arquivo só passavam de 3 MB.
//
// Suposição: o código da disciplina é único dentro de uma instituição, nunca entre instituições.
// Por isso tudo aqui é guardado por instituição.

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Busca sem acento e sem diferença de maiúscula: "calculo" acha "Cálculo".
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MAX_LISTA = 400; // cabe um curso inteiro (o maior tem ~220), sem deixar a lista lenta no celular

export function criarMaterias(ctx = {}) {
  let insts = [];           // [{ id, nome }]
  let base = null;          // dados da instituição escolhida
  let ementas = {};         // prefixo -> { cod: texto }, só dos grupos já baixados
  let pedidos = {};         // prefixo -> Promise do download, para não baixar o mesmo grupo duas vezes
  let sel = '';             // código da disciplina aberta na ficha
  let sig = null;           // siglário da instituição: { prefixo: item }, ou null se não houver
  let carregando = null;

  // ---------- Carregamento ----------
  async function json(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ' (' + r.status + ')');
    return r.json();
  }
  function carregar() {
    // Só na primeira vez que a aba abre: quem nunca usa a aba não baixa nada.
    if (!carregando) carregando = (async () => {
      insts = (await json('materias/index.json')).instituicoes || [];
      $('#minst').innerHTML = insts.map(i => `<option value="${esc(i.id)}">${esc(i.nome)}</option>`).join('');
      await trocarInst(insts[0] && insts[0].id);
    })().catch(e => { carregando = null; $('#mcont').textContent = 'Não consegui carregar as matérias: ' + (e.message || e); });
    return carregando;
  }
  async function trocarInst(id) {
    base = null; ementas = {}; pedidos = {}; sel = ''; sig = null;
    $('#mficha').hidden = true;
    if (!id) return;
    $('#mcont').textContent = 'Carregando...';
    const d = await json(`materias/${encodeURIComponent(id)}.json`);
    // Siglário é opcional: instituição sem ele (ou falha ao baixar) só fica sem departamento na ficha.
    try {
      const r = await fetch(`materias/${encodeURIComponent(id)}-siglario.json`, { cache: 'no-cache' });
      if (r.ok) { const s = await r.json(); sig = { ...s, por: Object.fromEntries(s.prefixos.map(p => [p.prefixo, p])) }; }
    } catch (e) { sig = null; }
    $('#msig').hidden = !sig;
    // Índices montados uma vez: curso por id, e o texto de busca de cada disciplina já normalizado.
    d.cursoPor = Object.fromEntries(d.cursos.map(c => [c.id, c]));
    d.unidadePor = Object.fromEntries(d.unidades.map(u => [u.id, u]));
    // v4.5: nome por extenso. "oficial" (de documento da UFRJ) e "revisado" (expansão conferida
    // à mão, hoje só na Politécnica) viram o nome principal. "deduzido" é a expansão automática
    // das abreviações, com erro estimado de alguns por cento: fica só como "nome provável" na
    // ficha, e a lista continua com o nome do SIGA. Sem nome_completo, vale só o nome do SIGA.
    // A busca procura nos dois, para "Calculo Diferencial" achar "Cálculo Difer e Integral I".
    for (const x of d.disciplinas) {
      x.exib = (x.nome_origem === 'oficial' || x.nome_origem === 'revisado') && x.nome_completo ? x.nome_completo : x.nome;
      x.busca = norm(x.cod + ' ' + x.nome + ' ' + (x.nome_completo || ''));
      x.cursoSet = new Set(x.cursos || []);
    }
    d.fontePor = Object.fromEntries((d.fontes_nomes || []).map(f => [f.id, f]));
    base = { ...d, inst: id };
    $('#muni').innerHTML = '<option value="">Todas as unidades</option>' + d.unidades.map(u => `<option value="${esc(u.id)}">${esc(u.nome)}</option>`).join('');
    montarCursos();
    filtrar();
  }
  // Prefixo sem ementa nenhuma não tem arquivo: o 404 vale como grupo vazio, não como erro.
  function baixarEmentas(cod) {
    const p = cod.slice(0, 3), inst = base.inst;
    if (!pedidos[p]) pedidos[p] = fetch(`materias/${encodeURIComponent(inst)}-ementas/${encodeURIComponent(p)}.json`, { cache: 'no-cache' })
      .then(r => r.status === 404 ? {} : r.ok ? r.json() : Promise.reject(new Error('ementas ' + p + ' (' + r.status + ')')))
      .then(e => { if (base && base.inst === inst) ementas[p] = e; })
      .catch(e => { delete pedidos[p]; throw e; });
    return pedidos[p];
  }

  // ---------- Filtros e busca ----------
  // A lista de cursos acompanha a unidade escolhida, para não mostrar curso de outra unidade.
  function montarCursos() {
    const u = $('#muni').value;
    const cs = base.cursos.filter(c => !u || c.unidade === u);
    $('#mcur').innerHTML = '<option value="">Todos os cursos</option>' + cs.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('');
  }
  // O SIGA não informa qual unidade oferece cada disciplina, só a unidade de cada curso.
  // Então "Unidade" filtra as disciplinas que aparecem em algum curso daquela unidade
  // (por isso Cálculo, do Instituto de Matemática, aparece na Escola Politécnica).
  function resultado() {
    const u = $('#muni').value, c = $('#mcur').value;
    const termos = norm($('#mq').value).split(/\s+/).filter(Boolean);
    let l = base.disciplinas;
    if (c) l = l.filter(x => x.cursoSet.has(c));
    else if (u) { const ids = base.cursos.filter(k => k.unidade === u).map(k => k.id); l = l.filter(x => ids.some(i => x.cursoSet.has(i))); }
    if (termos.length) l = l.filter(x => termos.every(t => x.busca.includes(t)));
    // Ordem: código exato primeiro, depois código ou nome que começam com o termo, depois o resto.
    const t0 = termos.join(' ');
    const peso = x => !t0 ? 2 : norm(x.cod) === t0 ? 0 : (norm(x.cod).startsWith(t0) || norm(x.exib).startsWith(t0) || norm(x.nome_completo).startsWith(t0)) ? 1 : 2;
    return l.map(x => [peso(x), x]).sort((a, b) => a[0] - b[0] || a[1].exib.localeCompare(b[1].exib, 'pt')).map(p => p[1]);
  }
  function filtrar() {
    if (!base) return;
    const l = resultado();
    $('#mcont').textContent = l.length === 0 ? 'Nenhuma disciplina encontrada.'
      : l.length > MAX_LISTA ? `${l.length} disciplinas. Mostrando as primeiras ${MAX_LISTA}: refine a busca para ver as outras.`
      : `${l.length} disciplina${l.length > 1 ? 's' : ''}.`;
    $('#mlista').innerHTML = l.slice(0, MAX_LISTA).map(x =>
      `<li><button type="button" data-m="${esc(x.cod)}" aria-pressed="${x.cod === sel}"><b>${esc(x.cod)}</b><span>${esc(x.exib)}</span>${x.cr != null ? `<small>${esc(x.cr)} cr</small>` : ''}</button></li>`).join('');
  }

  // ---------- Departamento (siglário) ----------
  // Status "nao_confirmado" nunca aparece: o próprio siglário diz que não deve ser mostrado como fato.
  // Disciplina citada numa fonte fica com o departamento dela, o que resolve as exceções
  // (ex.: EET100). Fora isso, vale o departamento único do prefixo ou o marcado como principal.
  // Em "varios" sem a disciplina citada, a ficha diz que o prefixo é dividido, sem escolher um.
  const mostravel = p => p && p.status !== 'nao_confirmado' && p.departamentos.length;
  function deptoDe(cod) {
    const p = sig && sig.por[cod.slice(0, 3)];
    if (!mostravel(p)) return null;
    const ind = d => d.prova === 'indireta' || p.status === 'indireto';
    const citados = p.departamentos.filter(d => d.disciplinas_comprovadas.includes(cod));
    // Mesma disciplina citada por dois departamentos (ex.: IUF002 na lista de eletivas do Direito).
    if (citados.length > 1) return { varios: citados, citada: true };
    if (citados.length) return { d: citados[0], ind: ind(citados[0]) };
    if (p.status === 'varios') return { varios: p.departamentos };
    const d = p.departamentos.find(x => x.principal) || p.departamentos[0];
    return { d, ind: ind(d) };
  }
  const nomeDepto = d => esc(d.nome) + (d.sigla ? ` (${esc(d.sigla)})` : '');
  function htmlDepto(cod) {
    const r = deptoDe(cod);
    if (!r) return '';
    if (r.varios) return r.citada
      ? `<dt>Departamento</dt><dd>Aparece em ${r.varios.map(nomeDepto).join(' e ')}.</dd>`
      : `<dt>Departamento</dt><dd>Prefixo dividido entre ${r.varios.map(nomeDepto).join(' e ')}. <span class="mut">Nenhuma fonte diz qual deles oferece esta disciplina.</span></dd>`;
    return `<dt>Departamento</dt><dd>${nomeDepto(r.d)}${r.ind ? ' <span class="tagind" title="Nenhuma fonte declara o departamento: ele aparece como responsável de forma indireta (lista de disciplinas, monitoria ou docentes)">fonte indireta</span>' : ''}</dd>`;
  }
  // Janela do siglário: tabela de prefixos com busca, e as fontes no fim para quem quiser conferir.
  function linhasSig(q) {
    const t = norm(q).trim();
    return sig.prefixos.filter(mostravel)
      .map(p => ({ p, txt: norm(p.prefixo + ' ' + p.departamentos.map(d => d.nome + ' ' + (d.sigla || '')).join(' ') + ' ' + (p.unidade || '')) }))
      .filter(x => !t || x.txt.includes(t))
      .map(({ p }) => `<tr><td><b>${esc(p.prefixo)}</b></td><td>${p.status === 'varios' ? 'Vários: ' : ''}${(p.status === 'principal' ? p.departamentos.filter(d => d.principal) : p.departamentos).map(nomeDepto).join(', ')}${p.status === 'indireto' ? ' <span class="tagind">fonte indireta</span>' : ''}</td><td>${esc(p.unidade || '')}</td><td>${p.total_disciplinas}</td></tr>`).join('')
      || '<tr><td colspan="4" class="mut">Nenhum prefixo encontrado.</td></tr>';
  }
  function abrirSiglario() {
    if (!sig || !ctx.caixa) return;
    const faltam = sig.prefixos.filter(p => !mostravel(p)).length;
    ctx.caixa(`<h2>Siglário</h2>
      <p class="dica">As três primeiras letras do código dizem quem oferece a disciplina: EEL é do Departamento de Engenharia Eletrônica e de Computação, EEE do Departamento de Engenharia Elétrica.</p>
      <input type="search" id="sigq" placeholder="Prefixo ou departamento, ex.: MAC ou Química" autocomplete="off">
      <div class="sigw"><table class="sigt"><thead><tr><th>Prefixo</th><th>Departamento</th><th>Unidade</th><th>Disciplinas</th></tr></thead><tbody id="sigb">${linhasSig('')}</tbody></table></div>
      <p class="dica">Levantamento feito em documentos públicos da UFRJ${sig.meta && sig.meta.gerado ? ' (' + new Date(sig.meta.gerado + 'T12:00').toLocaleDateString('pt-BR') + ')' : ''}, porque o SIGA não publica o departamento. ${faltam} prefixo${faltam > 1 ? 's ainda não têm' : ' ainda não tem'} departamento confirmado e não aparece${faltam > 1 ? 'm' : ''} aqui.</p>
      <details><summary>Fontes</summary><ul class="sigf">${sig.fontes.map(f => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a>${f.ano ? ' (' + f.ano + ')' : ''}</li>`).join('')}</ul></details>
      <div class="row"><button type="button" class="btn" data-fechar>Fechar</button></div>`);
  }
  document.addEventListener('input', e => { if (e.target.id === 'sigq' && sig) $('#sigb').innerHTML = linhasSig(e.target.value); });
  $('#msig').onclick = abrirSiglario;

  // ---------- Nome por extenso ----------
  // Oficial e revisado: o título já é o nome completo, e a ficha mostra o do SIGA (e a fonte, no oficial).
  // Deduzido: o título fica com o nome do SIGA, e o provável aparece abaixo com a etiqueta.
  function htmlNomes(x) {
    if (!x.nome_completo || x.nome_completo === x.nome) return '';
    if (x.nome_origem === 'revisado') return `<p class="mnome">No SIGA: ${esc(x.nome)}</p>`;
    if (x.nome_origem === 'oficial') {
      const f = base.fontePor[x.nome_fonte];
      return `<p class="mnome">No SIGA: ${esc(x.nome)}${f ? ` · nome por extenso de <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a>` : ''}</p>`;
    }
    return `<p class="mnome">Nome provável: ${esc(x.nome_completo)} <span class="tagind" title="As abreviações do SIGA foram expandidas pela ementa e pelos nomes parecidos, sem documento oficial. Pode conter erro.">nome provável</span></p>`;
  }

  // ---------- Ficha ----------
  // Carga horária só com as partes que existem: "60 h teóricas, 30 h práticas".
  function carga(ch) {
    if (!ch) return '';
    const p = [['teorica', 'teóricas'], ['pratica', 'práticas'], ['extensao', 'de extensão']].filter(([k]) => ch[k]).map(([k, n]) => `${ch[k]} h ${n}`);
    const total = (ch.teorica || 0) + (ch.pratica || 0) + (ch.extensao || 0);
    return p.length > 1 ? `${total} h (${p.join(', ')})` : p[0] || '0 h';
  }
  // v4.5: liga a ficha ao fluxograma. Serve sobretudo para a livre escolha, em que vale qualquer
  // disciplina da UFRJ e o fluxograma não tem lista. Também cobre quem não importou o histórico.
  // Sem ctx.fluxo (outro uso do módulo), a ficha fica sem o botão.
  function botaoFeita(cod) {
    if (!ctx.fluxo) return '';
    const f = ctx.fluxo.feita(cod);
    return `<p><button type="button" class="btn${f ? ' ok' : ''}" data-mfeita aria-pressed="${f}">${f ? '✓ Feita no fluxograma' : 'Marcar como feita no fluxograma'}</button></p>`;
  }
  async function abrir(cod) {
    const x = base.disciplinas.find(d => d.cod === cod);
    if (!x) return;
    sel = cod;
    document.querySelectorAll('#mlista button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === cod));
    const cursos = (x.cursos || []).map(i => base.cursoPor[i]).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const gerado = (base.meta && base.meta.gerado) ? new Date(base.meta.gerado + 'T12:00').toLocaleDateString('pt-BR') : '';
    const f = $('#mficha');
    f.innerHTML = `<button type="button" class="btn mfechar" data-mfechar aria-label="Fechar a ficha">Fechar</button>
      <h2><span>${esc(x.cod)}</span> ${esc(x.exib)}</h2>
      ${htmlNomes(x)}
      <dl>
        ${x.cr != null ? `<dt>Créditos</dt><dd>${esc(x.cr)}</dd>` : ''}
        ${x.ch ? `<dt>Carga horária</dt><dd>${esc(carga(x.ch))}</dd>` : ''}
        ${htmlDepto(x.cod)}
      </dl>
      ${botaoFeita(x.cod)}
      <h3>Ementa</h3><p id="mementa" class="mut">Carregando...</p>
      <h3>Cursos que usam esta disciplina</h3>
      ${cursos.length ? `<ul class="mcursos">${cursos.map(c => `<li>${esc(c.nome)}</li>`).join('')}</ul>` : '<p class="mut">Nenhum curso cadastrado.</p>'}
      <p class="dica">Fonte: SIGA${base.meta && base.meta.instituicao ? ', ' + esc(base.meta.instituicao) : ''}${gerado ? ', coletado em ' + gerado : ''}.</p>`;
    f.hidden = false;
    // No celular a ficha fica abaixo da lista: rola até ela para a pessoa ver que abriu.
    if (matchMedia('(max-width: 800px)').matches) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      await baixarEmentas(cod);
      if (sel !== cod) return; // outra ficha foi aberta enquanto as ementas baixavam
      const e = (ementas[cod.slice(0, 3)] || {})[cod];
      $('#mementa').textContent = e || 'O SIGA não tem ementa cadastrada para esta disciplina.';
      $('#mementa').classList.toggle('mut', !e);
    } catch (err) {
      if (sel === cod) $('#mementa').textContent = 'Não consegui carregar a ementa: ' + (err.message || err);
    }
  }

  // ---------- Eventos ----------
  $('#minst').onchange = e => trocarInst(e.target.value);
  $('#muni').onchange = () => { montarCursos(); filtrar(); };
  $('#mcur').onchange = filtrar;
  $('#mq').oninput = filtrar;
  $('#mlista').onclick = e => { const b = e.target.closest('[data-m]'); if (b) abrir(b.dataset.m); };
  $('#mficha').onclick = async e => {
    if (e.target.closest('[data-mfechar]')) { sel = ''; $('#mficha').hidden = true; filtrar(); return; }
    const b = e.target.closest('[data-mfeita]');
    if (!b || !sel) return;
    const cod = sel, x = base.disciplinas.find(d => d.cod === cod);
    const f = await ctx.fluxo.alternar(cod, x && x.cr);
    if (sel === cod) b.outerHTML = botaoFeita(cod);
    if (ctx.status) ctx.status(cod + (f ? ' marcada como feita no fluxograma.' : ' desmarcada no fluxograma.'));
  };

  // Foco na busca só com mouse: no celular, focar abriria o teclado por cima da lista.
  return {
    // Nome por extenso para outros módulos (quadro de livre escolha), se a aba já foi aberta.
    nome: cod => { const x = base && base.disciplinas.find(d => d.cod === cod); return x ? x.exib : ''; },
    mostrar: () => carregar().then(() => { if (matchMedia('(pointer: fine)').matches) $('#mq').focus({ preventScroll: true }); }) };
}
