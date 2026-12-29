// Busca dentro das listas de opções (v4.8).
// O <select> do navegador não deixa filtrar: com 272 currículos ou 147 cursos, a pessoa rola até
// achar. Este módulo põe, por cima de qualquer <select> com muitas opções, uma caixa com um campo
// de busca e a lista filtrada. O <select> continua sendo a fonte da verdade: as opções são lidas
// dele na hora de abrir (as listas do site são remontadas o tempo todo) e a escolha volta para ele
// com um evento "change", então nenhum código que já usa esses selects precisa mudar.
//
// Fica de fora:
//  - lista curta (menos de MIN opções), onde rolar é mais rápido que digitar;
//  - os seletores de dia e hora das linhas de horário (.slot), que já pulam para o horário quando
//    se digita o número e aparecem várias vezes por formulário;
//  - select desativado, e quem marca data-nativo para ficar com o do navegador.

// ---------- Configuração ----------
const MIN = 8;                 // a partir de quantas opções a busca aparece
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usaBusca = s => s && s.tagName === 'SELECT' && !s.disabled && !s.multiple && !s.closest('.slot')
  && !s.hasAttribute('data-nativo') && s.options.length >= MIN;

// ---------- Caixa (uma só, reaproveitada) ----------
let caixa = null, alvo = null, itens = [], ativo = -1;
function criar() {
  caixa = document.createElement('div');
  caixa.className = 'lbx';
  caixa.hidden = true;
  caixa.innerHTML = '<input type="search" class="lbq" placeholder="Digite para filtrar" aria-label="Filtrar a lista" autocomplete="off"><ul class="lbl" role="listbox"></ul><p class="lbv" hidden>Nada encontrado.</p>';
  document.body.append(caixa);
  const q = caixa.querySelector('.lbq');
  q.addEventListener('input', () => { ativo = -1; desenhar(); });
  q.addEventListener('keydown', teclas);
  // mousedown, e não click: o clique tiraria o foco do campo antes de escolher.
  caixa.querySelector('.lbl').addEventListener('mousedown', e => {
    const li = e.target.closest('li[data-i]');
    if (li) { e.preventDefault(); escolher(+li.dataset.i); }
  });
  // Clique fora fecha. Captura para pegar antes de outros cliques.
  document.addEventListener('mousedown', e => { if (!caixa.hidden && !caixa.contains(e.target) && e.target !== alvo) fechar(); }, true);
  // Rolar a página ou mudar o tamanho da tela (no celular, o teclado abre ao focar o campo de busca)
  // não fecha a caixa: ela acompanha o select. Fechar aqui fazia a caixa sumir no celular assim que
  // abria. A rolagem dentro da própria lista é ignorada.
  const seguir = e => { if (!caixa.hidden && !(e && e.target && caixa.contains(e.target))) requestAnimationFrame(posicionar); };
  window.addEventListener('resize', seguir);
  window.addEventListener('scroll', seguir, true);
  if (window.visualViewport) visualViewport.addEventListener('resize', seguir);
}

// Lê as opções do select, com o grupo de cada uma (optgroup). Opções escondidas ("Escolha o curso",
// que só marca um curso salvo fora da unidade) e desativadas não entram.
function ler(sel) {
  const l = [];
  for (const o of sel.options) {
    if (o.hidden || o.disabled) continue;
    const g = o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '';
    l.push({ v: o.value, t: o.textContent, g, n: norm(o.textContent + ' ' + g), atual: o.value === sel.value });
  }
  return l;
}

// Filtro: todas as palavras digitadas precisam aparecer, em qualquer ordem, no texto da opção ou no
// nome do grupo. "eng civil macae" acha "Engenharia Civil (Macaé)".
function desenhar() {
  const p = norm(caixa.querySelector('.lbq').value).split(/\s+/).filter(Boolean);
  const vis = itens.map((x, i) => ({ ...x, i })).filter(x => p.every(w => x.n.includes(w)));
  if (ativo < 0 || !vis.some(x => x.i === ativo)) ativo = (vis.find(x => x.atual) || vis[0] || { i: -1 }).i;
  let h = '', g = null;
  for (const x of vis) {
    if (x.g !== g) { g = x.g; if (g) h += `<li class="lbg" role="presentation">${esc(g)}</li>`; }
    h += `<li data-i="${x.i}" role="option" aria-selected="${x.i === ativo}" class="${x.i === ativo ? 'on' : ''}${x.atual ? ' atual' : ''}">${esc(x.t)}</li>`;
  }
  caixa.querySelector('.lbl').innerHTML = h;
  caixa.querySelector('.lbv').hidden = vis.length > 0;
  // Rola só a lista até a opção marcada. scrollIntoView rolaria também a página quando a caixa
  // encosta na borda da tela (comum no celular), e a rolagem da página fecha a caixa.
  const on = caixa.querySelector('li.on'), ul = caixa.querySelector('.lbl');
  if (on) {
    if (on.offsetTop < ul.scrollTop) ul.scrollTop = on.offsetTop;
    else if (on.offsetTop + on.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = on.offsetTop + on.offsetHeight - ul.clientHeight;
  }
}

function teclas(e) {
  const vis = [...caixa.querySelectorAll('li[data-i]')].map(li => +li.dataset.i);
  const k = vis.indexOf(ativo);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    ativo = vis[Math.max(0, Math.min(vis.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1)))] ?? -1;
    desenhar();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (ativo >= 0) escolher(ativo);
  } else if (e.key === 'Escape') {
    // Para aqui: sem isso, o Esc também descartaria a matéria em prévia ou fecharia a janela aberta.
    e.preventDefault(); e.stopPropagation(); fechar(true);
  } else if (e.key === 'Tab') fechar();
}

function abrir(sel, inicial = '') {
  if (!caixa) criar();
  alvo = sel; itens = ler(sel); ativo = -1;
  // Dentro de uma janela (<dialog> aberto), a caixa precisa estar nela: o resto da página fica por
  // baixo da janela e não recebe clique.
  const casa = sel.closest('dialog') || document.body;
  if (caixa.parentElement !== casa) casa.append(caixa);
  const q = caixa.querySelector('.lbq');
  q.value = inicial;
  caixa.hidden = false;
  posicionar();
  desenhar();
  q.focus({ preventScroll: true });
}

// Posição: logo abaixo do select, ou acima se não couber. Fixa na tela, porque o select pode estar
// dentro de um painel com rolagem própria. A altura usa a área visível (visualViewport), que no
// celular encolhe quando o teclado abre. Na tela estreita, a caixa ocupa a largura toda.
function posicionar() {
  if (!caixa || caixa.hidden || !alvo) return;
  const vh = window.visualViewport ? visualViewport.height : window.innerHeight, vw = window.innerWidth;
  const r = alvo.getBoundingClientRect(), alt = Math.min(360, vh - 24);
  const larg = vw < 520 ? vw - 16 : Math.min(Math.max(r.width, 280), vw - 16);
  const embaixo = vh - r.bottom - 8, emcima = r.top - 8;
  const desce = embaixo >= 220 || embaixo >= emcima;
  const h = Math.max(160, Math.min(alt, desce ? embaixo : emcima));
  caixa.style.left = Math.max(8, Math.min(r.left, vw - larg - 8)) + 'px';
  caixa.style.width = larg + 'px';
  caixa.style.maxHeight = h + 'px';
  caixa.style.top = (desce ? Math.min(r.bottom + 4, vh - h - 8) : Math.max(8, r.top - 4 - h)) + 'px';
}

function escolher(i) {
  const x = itens[i], sel = alvo;
  fechar();
  if (!x || !sel) return;
  if (sel.value !== x.v) {
    sel.value = x.v;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  sel.focus();
}

function fechar(volta) {
  if (!caixa || caixa.hidden) return;
  caixa.hidden = true;
  if (volta && alvo) alvo.focus();
  alvo = null;
}

// ---------- Ligação com os selects ----------
// Delegado no documento, para valer também para os selects criados depois (as listas do fluxograma
// e da aba Matérias são remontadas).
export function ligarBuscaEmListas() {
  // Mouse e toque: no lugar da lista do navegador, abre a caixa com busca.
  document.addEventListener('mousedown', e => {
    const s = e.target.closest('select');
    if (!usaBusca(s) || e.button !== 0) return;
    e.preventDefault();
    if (alvo === s && caixa && !caixa.hidden) return fechar();
    s.focus(); abrir(s);
  });
  // Teclado: Enter, Espaço ou Alt+seta abrem a caixa. Uma letra ou número abre já filtrando por ela.
  // As setas sozinhas continuam trocando a opção direto, como no select normal.
  document.addEventListener('keydown', e => {
    const s = e.target;
    if (!usaBusca(s) || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' || e.key === ' ' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) { e.preventDefault(); abrir(s); }
    else if (e.key.length === 1 && !e.altKey) { e.preventDefault(); abrir(s, e.key); }
  });
}
