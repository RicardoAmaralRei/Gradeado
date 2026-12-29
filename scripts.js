// Gradeado: lógica do site (Firebase, grade, formulário, comparação).
// Carregado como módulo pelo index.html, por isso pode importar o Firebase direto da CDN.

import{initializeApp}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import{getFirestore,collection,doc,setDoc,getDoc,getDocs,addDoc,serverTimestamp,writeBatch,onSnapshot}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import{getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,signOut}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

import{criarFluxograma}from'./fluxograma.js?v=4.9';
import{criarMaterias}from'./materias.js?v=4.9';
import{ligarBuscaEmListas}from'./listas.js?v=4.9';
import{CURSOS as CURSOS_UFRJ}from'./materias/ufrj-cursos.js?v=4.9';

// ---------- Configuração do Firebase ----------
// Dois projetos: o oficial (grade-comum, exibido como "Gradeado") e o de teste (gradeado-teste).
// O endereço decide qual usar: só o site oficial no GitHub Pages fala com o banco oficial.
// O link de teste (raw.githack.com) e o servidor local usam o projeto de teste, então nada que
// se faz testando chega nas grades reais. Essas chaves não são segredo: quem protege os dados
// são as regras do Firestore e a lista de domínios autorizados do login.
const OFICIAL=location.hostname==='ricardoamaralrei.github.io';
const CFG_OFICIAL={
 apiKey:"AIzaSyDoatKfJY9QGE0A_yWAjmLOb7ICdiTVrK4",
 authDomain:"grade-comum.firebaseapp.com",
 projectId:"grade-comum",
 storageBucket:"grade-comum.firebasestorage.app",
 messagingSenderId:"126405990596",
 appId:"1:126405990596:web:d3c346fd400225d75a9191"
},CFG_TESTE={
 apiKey:"AIzaSyA1Fv1CwaldNnrmZkDB5EF6Ibzn5Al4gHY",
 authDomain:"gradeado-teste-4401b.firebaseapp.com",
 projectId:"gradeado-teste-4401b",
 storageBucket:"gradeado-teste-4401b.firebasestorage.app",
 messagingSenderId:"898323191245",
 appId:"1:898323191245:web:e2033c15998053d7de6084"
};
const firebaseConfig=OFICIAL?CFG_OFICIAL:CFG_TESTE;
// Código da turma vem do link (?t=...). Sem ele ninguém sabe em que coleção estão as grades,
// e as regras do Firestore impedem listar as turmas existentes.
const TURMA=new URLSearchParams(location.search).get('t');
// v4.2: sem ?t= o site funciona com conta (login Google ou e-mail e senha) e guarda tudo em
// usuarios/{uid}, que só o dono lê e escreve. Com ?t= continua o modo antigo, por nome, até o
// login estar funcionando bem para todos (decisão do Ricardo). A comparação com amigos no modo
// conta chega com os grupos, na etapa 2.
const CONTA=!TURMA;
// v4.2: link de convite (?convite=K7Q2MX). Depois do login, o site já coloca a pessoa no grupo.
const CONVITE=(new URLSearchParams(location.search).get('convite')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);

{
// ---------- Constantes e utilitários ----------
// Faixa da grade igual à do app da UFRJ (06h às 23h). PX é a altura de 1 hora;
// As linhas das horas são desenhadas em grade() com esse mesmo PX.
const DIAS=['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];
const H0=6,H1=23,PX=44;
const CORES=['#c77dd8','#b89ae8','#e273d8','#2aa7c9','#3fbf86','#e8b04a','#ec6f63','#7d8cf0'];
const $=s=>document.querySelector(s);
// Tudo que vem do banco é texto de outras pessoas: sempre escapar antes de virar HTML.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Cor só é aceita no formato #rrggbb, senão um valor malicioso entraria no style.
const cor=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:CORES[0];
const toMin=t=>{const[h,m]=String(t).split(':').map(Number);return h*60+(m||0)};
const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const y=m=>(Math.min(Math.max(m,H0*60),H1*60)-H0*60)/60*PX;
const uid=()=>Math.random().toString(36).slice(2,10);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');

// ---------- Cursos ----------
// v4.5: organizado em instituição > unidade > curso, como na aba Matérias, para quando
// entrarem outras instituições e cursos. O valor salvo continua sendo só o nome do curso,
// então os perfis e os grupos antigos não mudam. Suposição: dentro de uma instituição, o nome
// do curso é único (por isso os de Macaé levam "(Macaé)"). Quando entrar a segunda instituição,
// o perfil vai precisar guardar também a instituição, porque aí "Engenharia Civil" se repete.
// v4.5: todos os cursos de graduação da UFRJ, sem ênfases, gerados do SIGA por preparar_materias.py.
const INSTITUICOES=[{id:'ufrj',nome:'UFRJ',unidades:{...CURSOS_UFRJ,'Outros':['Outro curso']}}];
const instAtual=()=>INSTITUICOES.find(i=>i.id===$('#cinst').value)||INSTITUICOES[0];
// v4.7: "Sem instituição", para quem não é da UFRJ e usa o site só para montar a grade e comparar.
// Fica guardado no próprio campo curso, com este texto. Assim as regras do banco, que só aceitam
// nome e curso no perfil, não mudam, e quem está num grupo aparece como "Sem instituição" no
// filtro do Comparar. Quando o perfil passar a guardar a instituição (segunda instituição no site),
// este valor vira inst vazia.
// Com ela, tudo o que depende dos dados da UFRJ some: a busca no catálogo do SIGA, os créditos
// achados pelo nome, o painel de sugestões e as abas Fluxograma e Matérias.
const SEM_INST='Sem instituição';
const semInst=()=>mine.curso===SEM_INST;
function aplicarInst(){
 const s=semInst();
 $('#cinst').value=s?'nenhuma':'ufrj';
 document.querySelector('.cursosel').classList.toggle('sem',s);   // instituição na largura toda
 document.querySelector('.cursosel .cuni').hidden=s;document.querySelector('.cursosel .ccur').hidden=s;$('#csem').hidden=!s;
 $('#t3').hidden=s;$('#t4').hidden=s;document.querySelector('.sugp').hidden=s;
 if(s&&(!$('#v3').hidden||!$('#v4').hidden))aba(1);
}
const unidadeDe=c=>Object.keys(instAtual().unidades).find(u=>instAtual().unidades[u].includes(c))||'';
// Lista de cursos: só os da unidade escolhida, ou todos agrupados por unidade quando nenhuma está.
// Um curso salvo que não está mais na lista entra como opção, para não sumir do perfil.
function montarCursos(valor){
 const u=$('#cuni').value,un=instAtual().unidades;
 const ops=l=>l.map(c=>`<option>${esc(c)}</option>`).join('');
 const lista=u?ops(un[u]||[]):Object.entries(un).map(([g,l])=>`<optgroup label="${esc(g)}">${ops(l)}</optgroup>`).join('');
 const todos=Object.values(un).flat();
 $('#curso').innerHTML='<option value="">Não informar</option>'+lista+(valor&&!todos.includes(valor)?`<option>${esc(valor)}</option>`:'');
 const visivel=!valor||!u||(un[u]||[]).includes(valor)||!todos.includes(valor);
 // Curso salvo fora da unidade escolhida: mostra "Escolha o curso" em vez de "Não informar",
 // porque o perfil ainda tem o curso antigo até a pessoa escolher outro.
 if(!visivel)$('#curso').insertAdjacentHTML('afterbegin','<option value="?" disabled hidden>Escolha o curso</option>');
 $('#curso').value=visivel?valor:'?';
}
// Mostra um curso salvo: escolhe a unidade dele e monta a lista. Usada em vez de $('#curso').value=.
function mostrarCurso(c){$('#cuni').value=unidadeDe(c);montarCursos(c);aplicarInst()}
$('#cinst').innerHTML=INSTITUICOES.map(i=>`<option value="${esc(i.id)}">${esc(i.nome)}</option>`).join('')+`<option value="nenhuma">${SEM_INST}</option>`;
$('#cuni').innerHTML='<option value="">Todas as unidades</option>'+Object.keys(INSTITUICOES[0].unidades).map(u=>`<option>${esc(u)}</option>`).join('');
// Trocar a unidade só filtra a lista. O curso salvo só muda quando a pessoa escolhe outro curso.
$('#cuni').onchange=()=>montarCursos(mine.curso);
$('#cinst').onchange=()=>{
 // Escolher "Sem instituição" grava na hora. Voltar para a UFRJ começa sem curso ("Não informar").
 if($('#cinst').value==='nenhuma'){mine.curso=SEM_INST;salvar();aplicarInst();return}
 if(semInst()){mine.curso='';salvar()}
 $('#cuni').innerHTML='<option value="">Todas as unidades</option>'+Object.keys(instAtual().unidades).map(u=>`<option>${esc(u)}</option>`).join('');montarCursos(mine.curso);aplicarInst()};
montarCursos('');
let filtroCurso='';  // '' = todos, '-' = sem curso informado, ou o nome do curso

// ---------- Períodos ----------
// Cada período tem suas próprias grades no banco. As grades criadas antes da v2.4 ficaram em
// turmas/{t}/grades e são tratadas como o período LEGADO, sem precisar migrar nada.
// Os demais ficam em turmas/{t}/periodos/{p}/grades.
// Suposição: as grades atuais são do período de inscrição 2027.1. Se forem de outro, troque aqui.
const LEGADO='2027.1';
// Lista fixa de 2026.1 a 2035.2 (20 períodos). Para ir além, aumente o 2035.
const PERIODOS=(()=>{const l=[];for(let a=2026;a<=2035;a++)l.push(a+'.1',a+'.2');return l})();
let periodo=LEGADO;
try{const p=localStorage.getItem('grade-periodo');if(PERIODOS.includes(p))periodo=p}catch{}
const caminhoDe=p=>p===LEGADO?['turmas',TURMA,'grades']:['turmas',TURMA,'periodos',p,'grades'];
const caminho=()=>caminhoDe(periodo);
$('#per').innerHTML=PERIODOS.map(p=>`<option${p===periodo?' selected':''}>${p}</option>`).join('');

// ---------- Estado ----------
let db=null,me=null,carregou=false,carregouGrade=false;   // me = id da pessoa, derivado do nome digitado
let mine={nome:'',curso:'',materias:[]};
let todos={};          // id da pessoa -> {nome, materias}
let fora=new Set();    // ids desmarcados na comparação (padrão: todos marcados)
let editando=null,corSel=CORES[0];
// ---------- Estampas (v4.9) ----------
// Matérias, estágio e atividades pessoais podem ter uma estampa por cima da cor. Sem escolha, vale a
// de antes para cada tipo (matéria lisa, estágio listrado, atividade pontilhada), e o campo estampa
// nem é gravado: só vai para o banco quando difere do padrão, então as grades antigas não mudam.
const ESTAMPAS=[['lisa','Lisa'],['listras','Listras'],['pontos','Pontos'],['linhas','Linhas'],['quadriculado','Quadriculado'],['xadrez','Xadrez'],['ondas','Ondas']];
const padraoEstampa=m=>m&&m.est?'listras':m&&m.atv?'pontos':'lisa';
const estampaDe=m=>m&&ESTAMPAS.some(([k])=>k===m.estampa)?m.estampa:padraoEstampa(m);
// Grava a estampa no objeto só quando não é a padrão do tipo.
function comEstampa(m,st){if(st&&st!==padraoEstampa(m))m.estampa=st;else delete m.estampa;return m}
function seletorEstampa(el,valor,c){
 el.innerHTML=ESTAMPAS.map(([k,n])=>`<button type="button" data-st="${k}" aria-pressed="${k===valor}" title="Estampa ${n.toLowerCase()}"><i class="st-${k}" style="background-color:${c}"></i>${n}</button>`).join('');
}
// Mesmo desenho do seletor de cor das matérias, para outras listas de cores e outro campo.
function seletorCor(el,lista,valor,idOutra){
 el.innerHTML=lista.map(c=>`<button type="button" style="background:${c}" data-c="${c}" aria-label="Cor ${c}" title="Usar esta cor" aria-pressed="${c===valor}"></button>`).join('')+`<input type="color" id="${idOutra}" value="${valor}" aria-label="Outra cor" title="Escolher outra cor">`;
}
let estampaSel='lisa';
// Estágio: cinza e listras de sempre. estEscolha guarda o que foi escolhido no bloco.
const COR_EST='#9aa3af';
let estEscolha={cor:COR_EST,st:'listras'};
// v4.0: matéria selecionada na grade (selM), horário clicado (selAi), clique aguardando o formulário
// (selPend), aula copiada com Ctrl+C (clip) e posição do mouse na grade para o Ctrl+V (mouse).
let selM=null,selAi=null,selPend={},clip=null,mouse=null;

// ---------- Desfazer / refazer ----------
// Guarda cópias das matérias antes de cada mudança (salvar, remover, arrastar, X do bloco).
// Ctrl+Z desfaz e Ctrl+Y (ou Ctrl+Shift+Z) refaz. Dentro de campos de texto o Ctrl+Z continua
// sendo o do próprio campo. O histórico é só desta aba do navegador e zera ao trocar de
// período ou de nome, para não desfazer mudanças de outra grade.
let hist=[],refeito=[];
const copia=()=>JSON.parse(JSON.stringify(mine.materias));
function guardar(){hist.push(copia());if(hist.length>50)hist.shift();refeito=[];botoesHist()}
function zerarHist(){hist=[];refeito=[];botoesHist()}
function voltar(de,para,msg){
 if(!de.length){st(msg==='Desfeito'?'Nada para desfazer.':'Nada para refazer.');return}
 para.push(copia());mine.materias=de.pop();
 if(editando&&!mine.materias.some(m=>m.id===editando))abrirForm();
 salvar();st(msg+'.');botoesHist();
}
const desfazer=()=>voltar(hist,refeito,'Desfeito'),refazer=()=>voltar(refeito,hist,'Refeito');
function botoesHist(){const d=document.getElementById('undo'),r=document.getElementById('redo');if(d)d.disabled=!hist.length;if(r)r.disabled=!refeito.length}
document.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey))return;
 if(e.target.matches('input[type=text]'))return;
 const k=e.key.toLowerCase();
 // Ctrl+C / Ctrl+V de aulas: só na aba Minha grade e fora de campos, para não roubar o copiar e
 // colar de texto. Com texto selecionado na página, o Ctrl+C também fica com o navegador.
 if((k==='c'||k==='v')&&!$('#v1').hidden&&!e.target.matches('input,textarea,select')&&!String(getSelection()||'')){
  e.preventDefault();k==='c'?copiar():colar();return;
 }
 if(k==='z'&&!e.shiftKey){e.preventDefault();desfazer()}
 else if(k==='y'||(k==='z'&&e.shiftKey)){e.preventDefault();refazer()}
});

const st=(t,err)=>{$('#st').textContent=t;$('#st').className=err?'err':''};

// ---------- Grade (usada nas duas abas) ----------
// pessoas: lista de {nome, materias}. livres: por dia, intervalos [ini,fim] em minutos.
// Em vez de uma faixa fixa por pessoa, cada aula ocupa a largura toda do dia e só divide
// espaço com as aulas que realmente se sobrepõem a ela (como no Google Agenda).
// propria: true só na aba Minha grade. Liga o X, as alças de arraste e a dica de arrastar.
function grade(el,pessoas,livres,propria=false){
 const H=(H1-H0)*PX,uma=pessoas.length<=1;
 let h='<div class="g"><div></div>'+DIAS.map(d=>`<div class="dh">${d}</div>`).join('');
 h+=`<div class="hrs" style="height:${H}px">`+Array.from({length:H1-H0},(_,i)=>`<span style="top:${i*PX}px">${hhmm((H0+i)*60)}</span>`).join('')+'</div>';
 for(let d=0;d<7;d++){
  // v4.1: linhas das horas como elementos com borda. Antes eram um degradê repetido no CSS, e com
  // zoom do navegador diferente de 100% algumas linhas caíam entre pixels e sumiam.
  let c=Array.from({length:H1-H0},(_,i)=>`<i class="hl" style="top:${i*PX}px"></i>`).join('');
  if(livres)for(const[a,b]of livres[d])c+=`<div class="free" style="top:${y(a)}px;height:${y(b)-y(a)}px"></div>`;
  for(const e of dispor(eventos(pessoas,d))){
   const sub=uma?hhmm(e.ini)+'–<wbr>'+hhmm(e.fim):e.quem.map(q=>`<span class="q">${esc(q)}</span>`).join('');
   // Na própria grade, os créditos da matéria vão junto do horário (estágio não tem créditos).
   const mm=propria&&!e.est&&!e.atv?(pessoas[0].materias||[]).find(x=>x.id===e.mid):null,crb=mm?fmtCr(crInfo(mm)):'';
   c+=`<div class="bl${propria&&e.x?' x':''}${e.cols>1?' n':''}${e.est?' est':''}${e.atv?' atv':''}${e.st&&e.st!=='lisa'?' st-'+e.st:''}${propria&&selM&&e.mid===selM?' sel':''}" data-m="${esc(e.mid)}" data-a="${e.ai}" title="${esc(e.nome+(e.atv?' (atividade pessoal, só você vê)':e.est?' (estágio, só você vê)':'')+(e.profs.length?' (Prof. '+e.profs.join(' / ')+')':'')+' '+hhmm(e.ini)+'–'+hhmm(e.fim)+(propria?'\nArraste para mover. Arraste a borda de cima ou de baixo para mudar o horário. Clique para editar.':uma?'':': '+e.quem.join(', ')))}" style="top:${y(e.ini)}px;height:${Math.max(y(e.fim)-y(e.ini),14)}px;left:calc(${e.col*100/e.cols}% + 2px);width:calc(${100/e.cols}% - 4px);background-color:${cor(e.cor)}"><b>${esc(e.nome)}</b>${e.profs.length?`<em class="pf">Prof. ${e.profs.map(esc).join(' / ')}</em>`:''}<small>${sub}${crb?' · '+crb:''}</small>${propria?'<i class="h t"></i><i class="h b"></i><button type="button" class="del" aria-label="Apagar" title="Apaga este horário da grade (Ctrl+Z desfaz)">✕</button>':''}</div>`;
  }
  h+=`<div class="col" style="height:${H}px">${c}</div>`;
 }
 el.innerHTML=h+'</div>';
}

// Junta num bloco só as aulas de pessoas diferentes com o mesmo nome de matéria
// (ignorando maiúsculas, acentos e espaços extras) no mesmo dia e mesmo horário.
// Mesmo nome em horário diferente é outra turma, então fica em bloco separado.
// A cor do bloco é a da primeira pessoa que cadastrou.
function eventos(pessoas,d){
 const g=new Map();
 for(const p of pessoas){
  const choques=conflitos(p,d);
  for(const m of p.materias||[])(m.aulas||[]).forEach((a,ai)=>{
   if(+a.dia!==d)return;
   const k=(m.est?'#est|':m.atv?'#atv|'+m.id+'|':'')+norm(m.nome)+'|'+a.ini+'|'+a.fim;
   if(!g.has(k))g.set(k,{nome:m.nome,cor:m.cor,mid:m.id,ai,est:!!m.est,atv:!!m.atv,st:estampaDe(m),ini:toMin(a.ini),fim:toMin(a.fim),quem:[],profs:[],x:false});
   const e=g.get(k);
   if(!e.quem.includes(p.nome||'?'))e.quem.push(p.nome||'?');
   // Professor: junta os nomes distintos. Se duas pessoas escreverem professores diferentes
   // para a mesma matéria e horário, os dois aparecem e o erro fica visível.
   const pf=String(m.prof||'').trim();
   if(pf&&!e.profs.some(x=>norm(x)===norm(pf)))e.profs.push(pf);
   if(choques.has(a))e.x=true;
  });
 }
 return[...g.values()];
}

// Distribui os blocos em colunas: agrupa os que se encadeiam por sobreposição e, dentro
// de cada grupo, põe cada bloco na primeira coluna livre. Bloco sem vizinho fica com 1 coluna,
// ou seja, largura total.
function dispor(ev){
 ev.sort((a,b)=>a.ini-b.ini||b.fim-a.fim);
 let grupo=[],fimGrupo=-1;
 const fechar=()=>{const n=Math.max(0,...grupo.map(e=>e.col+1));grupo.forEach(e=>e.cols=n);grupo=[]};
 for(const e of ev){
  if(e.ini>=fimGrupo)fechar();
  const fins=[];for(const o of grupo)fins[o.col]=Math.max(fins[o.col]??0,o.fim);
  let c=0;while(fins[c]!==undefined&&fins[c]>e.ini)c++;
  e.col=c;grupo.push(e);fimGrupo=Math.max(fimGrupo,e.fim);
 }
 fechar();
 return ev;
}

// Aulas da mesma pessoa que se sobrepõem no mesmo dia (choque na própria grade).
// Ganham contorno vermelho para o erro de digitação ou de inscrição aparecer.
function conflitos(p,d){
 const l=[];for(const m of p.materias||[])for(const a of m.aulas||[])if(+a.dia===d)l.push(a);
 const s=new Set();
 for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)
  if(toMin(l[i].ini)<toMin(l[j].fim)&&toMin(l[j].ini)<toMin(l[i].fim)){s.add(l[i]);s.add(l[j])}
 return s;
}

// ---------- Aba "Minha grade" ----------
function renderMinha(){
 grade($('#g1'),[mine],null,true);
 desenharPreview();
 renderCarga();
 const ms=mine.materias.filter(m=>!ehPriv(m));
 $('#limpar').hidden=!ms.length;
 renderAtv();
 $('#lista').innerHTML=ms.length?ms.map(m=>`<li><i class="st-${estampaDe(m)}" style="background-color:${cor(m.cor)}"></i><span>${m.cod?esc(m.cod)+' · ':''}${esc(m.nome)}${crInfo(m)?` <b class="crm" title="${crInfo(m).est?'Estimado pelas horas semanais (matéria fora do SIGA)':'Créditos da disciplina no SIGA'}">${fmtCr(crInfo(m))}</b>`:''}${m.prof?` <em class="pf">Prof. ${esc(m.prof)}</em>`:''}<small>${(m.aulas||[]).map(a=>DIAS[a.dia]+' '+esc(a.ini)+'–'+esc(a.fim)).join(', ')}</small></span><button class="btn" data-ed="${esc(m.id)}" title="Abre esta matéria no formulário para alterar">Editar</button><button class="btn ghost" data-rm="${esc(m.id)}" aria-label="Remover" title="Remove esta matéria da sua grade">✕</button></li>`).join(''):'<li class="mut">Nenhuma matéria ainda. Adicione a primeira acima.</li>';
}

// Horários como lista (select) em vez de <input type="time">: o input nativo segue o
// idioma do sistema (12h com AM/PM em muitos PCs) e corta o texto em colunas estreitas.
// A lista sempre mostra 24h, de 15 em 15 min, dentro da faixa da grade.
function opcoesHora(sel){
 const l=[];for(let m=H0*60;m<=H1*60;m+=15)l.push(hhmm(m));
 // Valor salvo fora da grade de 15 min (ex.: 08:10) continua aparecendo e selecionado.
 if(sel&&!l.includes(sel)){l.push(sel);l.sort()}
 return l.map(t=>`<option${t===sel?' selected':''}>${esc(t)}</option>`).join('');
}

function linhaHorario(a={dia:1,ini:'08:00',fim:'10:00'},alvo='#fa'){
 const r=document.createElement('div');r.className='slot';
 r.innerHTML=`<select aria-label="Dia" title="Dia da semana">${DIAS.map((d,i)=>`<option value="${i}"${+a.dia===i?' selected':''}>${d}</option>`).join('')}</select><select aria-label="Início" title="Horário de início. O fim vai junto para 2 horas depois">${opcoesHora(a.ini)}</select><select aria-label="Fim" title="Horário de término">${opcoesHora(a.fim)}</select><button type="button" class="btn ghost" aria-label="Remover horário" title="Remove este dia e horário">✕</button>`;
 const[,ini,fim]=r.querySelectorAll('select');
 // Ao mudar o início, o fim vai para início + 2h (duração padrão das aulas), limitado a 23:00.
 // O fim continua editável depois, para aulas de duração diferente.
 ini.onchange=()=>{const f=hhmm(Math.min(toMin(ini.value)+120,H1*60));fim.innerHTML=opcoesHora(f)};
 r.querySelector('button').onclick=()=>r.remove();
 $(alvo).append(r);
}

function renderCores(){
 setTimeout(desenharPreview);   // a prévia usa a cor escolhida
 seletorCor($('#fc'),CORES,corSel,'fcc');
 seletorEstampa($('#fst'),estampaSel,corSel);   // a amostra da estampa usa a cor escolhida
}

function abrirForm(m){
 editando=m?m.id:null;selM=editando;selAi=m&&m.id===selPend.id?selPend.ai:m?0:null;selPend={};marcarSel();
 // Modo edição bem visível: título com o nome, borda destacada e botão "Cancelar edição".
 // Antes o formulário só trocava o título, e não ficava claro como desistir de editar.
 $('#ft').textContent=m?'Editando: '+m.nome:'Nova matéria';
 $('#f').classList.toggle('editando',!!m);
 $('#cancel').textContent=m?'Cancelar edição':'Limpar';
 $('#cancel').title=m?'Desiste de editar esta matéria e volta para uma matéria nova (Esc)':'Limpa o formulário';
 $('#fn').value=m?m.nome:'';codSel=m&&m.cod||'';$('#fp').value=m&&m.prof||'';
 corSel=m?cor(m.cor):CORES[mine.materias.length%CORES.length];
 estampaSel=estampaDe(m);
 renderCores();$('#fa').innerHTML='';
 (m?m.aulas:[undefined]).forEach(a=>linhaHorario(a));
 avisoSemHorario(false);
}

// ---------- Catálogo do SIGA ----------
// catalogo.json é gerado por tools/gerar_catalogo.py a partir do scraping do SIRA/SIGA
// (todas as engenharias da UFRJ). Formato enxuto: código, nome, cursos e turmas por período,
// com dia (0 = domingo) e horários já convertidos. Se o arquivo faltar, o site funciona igual,
// só sem as sugestões do catálogo.
let catalogo=[],catErro='';
const okHora=t=>/^\d\d:\d\d$/.test(t);
fetch('catalogo.json?v=4.9').then(r=>{if(!r.ok)throw new Error('arquivo não encontrado ('+r.status+')');return r.json()}).then(j=>{
 if(!j||!Array.isArray(j.disciplinas))throw new Error('arquivo sem a lista "disciplinas"');
 catalogo=j.disciplinas.map(d=>({
  cod:String(d.cod||''),nome:String(d.nome||''),
  cursos:Array.isArray(d.cursos)?d.cursos.map(String):[],
  // turmas: {"2026.2":[{nome,prof,aulas:[{dia,ini,fim}]}]}. Valida tudo, porque vem de fora.
  turmas:Object.fromEntries(Object.entries(d.turmas||{}).map(([p,l])=>[String(p),(Array.isArray(l)?l:[]).map(t=>({
   nome:String(t.nome||''),prof:String(t.prof||''),
   aulas:(t.aulas||[]).filter(a=>Number.isInteger(a.dia)&&a.dia>=0&&a.dia<=6&&okHora(a.ini)&&okHora(a.fim)).map(a=>({dia:a.dia,ini:a.ini,fim:a.fim}))
  }))]))
 })).filter(d=>d.cod&&d.nome);
 if(typeof renderMinha==='function')renderMinha();
}).catch(e=>{catErro=String(e&&e.message||e);console.warn('Catálogo do SIGA:',catErro)});

// Qual período de turmas mostrar para uma disciplina: o escolhido no topo, se existir no catálogo.
// Senão, o período regular (.1 ou .2) mais recente, porque o de verão (.3) tem poucas turmas
// e não representa o semestre. Sem nenhum desses, usa o de verão.
function periodoDoCatalogo(d){
 const ps=Object.keys(d.turmas).filter(p=>d.turmas[p].length);
 if(ps.includes(periodo))return periodo;
 const reg=ps.filter(p=>!p.endsWith('.3')).sort();
 return reg.length?reg[reg.length-1]:ps.sort().pop()||'';
}

// ---------- Sugestões de matéria ----------
// Ao digitar o nome ou o código, aparecem primeiro as matérias que os amigos já cadastraram
// neste período e depois as do catálogo do SIGA, uma linha por turma.
// Escolher uma preenche o formulário inteiro, o que faz os blocos se juntarem na comparação.
let sugs=[],sugI=-1,codSel='';
// v4.2: sugestão que está sob o mouse ou o teclado, mostrada como prévia na grade.
let prevSug=null;
let prevPainel=null;   // v4.5: turma sob o mouse no painel de sugestões
const ordenar=l=>l.slice().sort((a,b)=>a.dia-b.dia||toMin(a.ini)-toMin(b.ini));
// ---------- Busca em toda a UFRJ (v4.6) ----------
// O catalogo.json tem só as disciplinas das engenharias (com as turmas). As outras 9 mil da UFRJ
// vêm de materias/ufrj-busca.json, que tem só código e nome e é baixado na primeira vez que a pessoa
// foca o campo de nome. Elas entram na lista depois das do catálogo e sem horário, então caem no
// aviso de matéria sem turma. O texto de busca de cada uma é montado uma vez, ao carregar.
let buscaUfrj=null,pedidoBusca=null;
function carregarBusca(){
 if(semInst())return null;
 if(!pedidoBusca)pedidoBusca=fetch('materias/ufrj-busca.json?v=4.9').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
  .then(l=>{buscaUfrj=l.map(([cod,nome,outro])=>({cod,nome,txt:norm(nome+' '+(outro||'')),c:norm(cod)}));
   // Se a pessoa já está digitando, a lista é refeita com as disciplinas novas.
   if(document.activeElement===$('#fn')&&norm($('#fn').value).length>=2)mostrarSugs(true)})
  .catch(()=>{pedidoBusca=null});   // falhou: tenta de novo no próximo foco
 return pedidoBusca;
}
function montarSugs(q){
 q=norm(q);const qc=q.replace(/\s/g,'');
 const bate=(nome,cod)=>!q||norm(nome).includes(q)||(cod&&norm(cod).includes(qc));
 const g=new Map();
 for(const[id,p]of Object.entries(todos)){
  if(id===me)continue;
  for(const m of p.materias||[]){
   if(ehPriv(m)||!m.nome||!bate(m.nome,m.cod))continue;
   const aulas=ordenar(m.aulas||[]);
   // Mesma matéria, professor e horários = mesma turma, mesmo que várias pessoas tenham.
   const k=norm(m.nome)+'|'+norm(m.prof)+'|'+aulas.map(a=>a.dia+a.ini+a.fim).join(',');
   if(!g.has(k))g.set(k,{tipo:'amigo',nome:m.nome,cod:m.cod||'',prof:m.prof||'',cor:m.cor,aulas,quem:[]});
   g.get(k).quem.push(p.nome||'?');
  }
 }
 const amigos=[...g.values()].sort((a,b)=>b.quem.length-a.quem.length||a.nome.localeCompare(b.nome)).slice(0,5);
 // Catálogo só a partir de 2 letras, senão a lista vira as quase 1.900 disciplinas.
 const cat=[];
 if(q.length>=2&&!semInst())for(const d of catalogo){
  if(!bate(d.nome,d.cod))continue;
  const per=periodoDoCatalogo(d),doCurso=!!mine.curso&&d.cursos.includes(mine.curso);
  const base={tipo:'siga',nome:d.nome,cod:d.cod,per,doCurso};
  if(per)for(const t of d.turmas[per])cat.push({...base,turma:t.nome,prof:t.prof,aulas:ordenar(t.aulas)});
  else cat.push({...base,turma:'',prof:'',aulas:[]});
 }
 // v4.6: o resto da UFRJ, sem repetir o que o catálogo já trouxe.
 if(q.length>=2&&buscaUfrj&&!semInst()){
  const ja=new Set(catalogo.map(d=>d.cod));
  for(const d of buscaUfrj)if(!ja.has(d.cod)&&(d.txt.includes(q)||d.c.includes(qc)))
   cat.push({tipo:'siga',nome:d.nome,cod:d.cod,per:'',doCurso:false,fora:true,turma:'',prof:'',aulas:[]});
 }
 // Ordem: código que começa com o que foi digitado (EEL1 mostra EEL170 primeiro), depois as
 // disciplinas do curso escolhido no formulário, depois as que têm turma com horário, depois as do
 // catálogo das engenharias e por fim as do resto da UFRJ.
 cat.sort((a,b)=>(norm(b.cod).startsWith(qc)-norm(a.cod).startsWith(qc))||(b.doCurso-a.doCurso)||(b.aulas.length>0)-(a.aulas.length>0)||(!!a.fora-!!b.fora)||a.cod.localeCompare(b.cod));
 return amigos.concat(cat.slice(0,12-amigos.length));
}
// digitou: true quando veio de digitação. Ao editar uma matéria que já existe, a lista não abre
// só por clicar no campo (atrapalharia quem só quer mudar o horário), mas abre assim que a pessoa
// digita, porque aí ela está procurando outro nome. Antes ela nunca abria na edição.
function mostrarSugs(digitou){
 const el=$('#sug');const ativo=!editando||digitou===true;sugs=ativo?montarSugs($('#fn').value):[];sugI=-1;
 const aviso=ativo&&norm($('#fn').value).length>=2&&!catalogo.length?`<li class="av">Catálogo do SIGA não carregou: ${esc(catErro||'carregando...')}. Confira se o arquivo catalogo.json está no GitHub, na mesma pasta do index.html.</li>`:'';
 if(!sugs.length&&!aviso){el.hidden=true;$('#fn').setAttribute('aria-expanded','false');return}
 const hor=x=>x.aulas.length?x.aulas.map(a=>DIAS[a.dia]+' '+esc(a.ini)+'–'+esc(a.fim)).join(', '):'Sem turma publicada';
 el.innerHTML=aviso+sugs.map((x,i)=>`<li role="option" data-i="${i}" aria-selected="false"><i style="background:${x.tipo==='amigo'?cor(x.cor):'transparent;border:1px solid var(--mut)'}"></i><span><b>${x.cod?esc(x.cod)+' · ':''}${esc(x.nome)}${fmtCr(crInfo(x))?` <span class="crs">${fmtCr(crInfo(x))}</span>`:''}</b>${x.turma?`<small>${esc(x.turma)}</small>`:''}${x.prof?`<small><em>Prof. ${esc(x.prof)}</em></small>`:''}${x.aulas.length||x.tipo==='amigo'?`<small>${hor(x)}</small>`:''}<small>${x.tipo==='amigo'?x.quem.map(esc).join(', '):(x.per?'SIGA '+esc(x.per):'SIGA, sem turma publicada')}</small></span></li>`).join('');
 el.hidden=false;$('#fn').setAttribute('aria-expanded','true');
}
// v4.6: matéria sem turma no catálogo. Antes o formulário vinha com o horário padrão de segunda,
// das 8h às 10h, e quem não prestasse atenção salvava a matéria como se tivesse aula nesse horário.
// Agora o marcador é domingo, das 7h às 9h, um horário que quase nenhuma aula tem e que salta aos
// olhos na grade, e o aviso em vermelho fica no formulário até a pessoa mexer em algum horário.
const SEM_HORARIO={dia:0,ini:'07:00',fim:'09:00'};
function avisoSemHorario(on){$('#fsemh').hidden=!on}
$('#fa').addEventListener('change',()=>avisoSemHorario(false));
function escolherSug(i){
 const x=sugs[i];if(!x)return;
 // Escolher uma sugestão durante a edição quer dizer procurar outra matéria, não trocar a que
 // estava sendo editada: sai da edição e a sugestão vira uma matéria nova. A antiga fica intacta.
 const saiuDe=editando&&(mine.materias.find(m=>m.id===editando)||{}).nome;
 if(editando)abrirForm();
 $('#fn').value=x.nome;$('#fp').value=x.prof;codSel=x.cod;
 if(x.tipo==='amigo'){corSel=cor(x.cor);renderCores()}
 $('#fa').innerHTML='';(x.aulas.length?x.aulas:[SEM_HORARIO]).forEach(a=>linhaHorario(a));
 crForm();$('#sug').hidden=true;$('#fn').setAttribute('aria-expanded','false');
 avisoSemHorario(!x.aulas.length);
 // Horários do catálogo são do período em que o scraping foi feito, não necessariamente do escolhido.
 st(x.tipo==='amigo'?'Preenchido igual à matéria de '+x.quem.join(', ')+'. Confira e clique em Salvar matéria.'
  :x.aulas.length?'Preenchido com os horários do SIGA '+x.per+(x.per!==periodo?' (você está no período '+periodo+', os horários podem ter mudado)':'')+'. Confira e clique em Salvar matéria.'
  :'Esta matéria não tem turma publicada no catálogo. Troque o horário de domingo pelo horário real.',(x.tipo==='siga'&&!!x.aulas.length&&x.per!==periodo)||!x.aulas.length);
 if(saiuDe)st('Saiu da edição de '+saiuDe+' (ela continua na grade). '+$('#st').textContent);
}
// Digitar à mão desfaz o vínculo com o código escolhido antes.
$('#fn').oninput=()=>{codSel='';mostrarSugs(true)};
// Créditos da matéria do formulário, atualizados enquanto a pessoa digita ou muda horários,
// para ela saber quanto vai puxar antes de salvar.
function crForm(){
 const aulas=[...$('#fa').children].map(r=>{const[s,i,f]=r.querySelectorAll('select');return{dia:+s.value,ini:i.value,fim:f.value}});
 const i=$('#fn').value.trim()?crInfo({cod:codSel,nome:$('#fn').value,aulas}):null;
 desenharPreview();
 $('#fcr').textContent=!i?'':i.est?`Créditos: ~${numBr(i.v)} (matéria fora do SIGA, contada pelas ${numBr(i.v)}h semanais)`:`Créditos: ${numBr(i.v)} (SIGA)`;
}
$('#f').addEventListener('input',crForm);$('#f').addEventListener('change',crForm);
new MutationObserver(crForm).observe($('#fa'),{childList:true});
$('#fn').onfocus=()=>{carregarBusca();mostrarSugs(false)};
// Pequeno atraso no blur para o clique na sugestão chegar antes de a lista sumir.
$('#fn').onblur=()=>setTimeout(()=>{$('#sug').hidden=true},150);
// mousedown com preventDefault: o campo não perde o foco antes de escolher.
$('#sug').onmousedown=e=>{const li=e.target.closest('li');if(li){e.preventDefault();escolherSug(+li.dataset.i)}};
// Passar o mouse numa sugestão mostra como ela ficaria na grade, antes de escolher.
$('#sug').addEventListener('mouseover',e=>{const li=e.target.closest('li[data-i]');const x=li?sugs[+li.dataset.i]:null;if(x!==prevSug){prevSug=x;desenharPreview()}});
$('#sug').addEventListener('mouseleave',()=>{prevSug=null;desenharPreview()});
$('#fn').addEventListener('blur',()=>{prevSug=null;setTimeout(desenharPreview,150)});

// ---------- Prévia na grade (v4.2) ----------
// Blocos transparentes, de borda tracejada, mostram onde a matéria ficaria antes de salvar:
// a sugestão sob o mouse, ou o que está preenchido no formulário de matéria nova. Uma aula
// que bateria com outra fica com a borda vermelha. A prévia não é clicável (não atrapalha
// arrastar as aulas de verdade) e some ao salvar ou limpar o formulário.
const aulasForm=()=>[...$('#fa').children].map(r=>{const[s,i,f]=r.querySelectorAll('select');return{dia:+s.value,ini:i.value,fim:f.value}});
function desenharPreview(){
 const g=$('#g1');if(!g)return;
 g.querySelectorAll('.prev').forEach(x=>x.remove());
 let p=null;
 if(prevPainel)p=prevPainel;
 else if(prevSug&&!$('#sug').hidden)p={nome:prevSug.nome,cor:prevSug.tipo==='amigo'?cor(prevSug.cor):corSel,aulas:prevSug.aulas||[]};
 else if(!editando&&$('#fn').value.trim())p={nome:$('#fn').value.trim(),cor:corSel,aulas:aulasForm(),doForm:true,estampa:estampaSel};
 if(!p||!p.aulas.length)return;
 const cols=g.querySelectorAll('.col');
 for(const a of p.aulas){
  const i=toMin(a.ini),f=toMin(a.fim);if(!(f>i)||!cols[a.dia])continue;
  const choque=mine.materias.some(m=>(m.aulas||[]).some(b=>+b.dia===+a.dia&&toMin(b.ini)<f&&toMin(b.fim)>i));
  const d=document.createElement('div');
  d.className='bl prev'+(choque?' pchoque':'')+(p.estampa&&p.estampa!=='lisa'?' st-'+p.estampa:'');
  // Com choque, a prévia fica na metade direita da coluna, para a aula que já existe continuar legível.
  d.style.cssText=`top:${y(i)}px;height:${y(f)-y(i)-2}px;left:${choque?'50%':'2px'};width:calc(${choque?50:100}% - 4px);background-color:${cor(p.cor)}`;
  // v4.6: na prévia do formulário (matéria ainda não salva), a dica das teclas. Só com mouse:
  // no celular não há Enter nem Esc à mão.
  const dica=p.doForm&&matchMedia('(pointer: fine)').matches?'<small>Enter salva · Esc descarta</small>':'';
  d.innerHTML=`<b>${esc(p.nome)}</b><small>Prévia ${hhmm(i)}–${hhmm(f)}${choque?' · bate com outra aula':''}</small>${dica}`;
  cols[a.dia].append(d);
 }
}

// ---------- Sugestões de matérias (v4.5) ----------
// Cruza o fluxograma (o que a pessoa já pode cursar), o catálogo do SIGA (turmas e horários do
// período) e a grade atual. Fica só o que tem turma sem choque e cabe no limite de créditos.
// Ordem: obrigatórias do período mais antigo primeiro (as atrasadas sobem sozinhas), e entre elas
// as que liberam mais disciplinas depois. Em seguida as optativas que ainda faltam.
// Calculado só ao clicar, porque carrega o currículo e percorre o catálogo.
let sgLista=null,sgMais=false,sgAbertas=new Set();   // sgAbertas: disciplinas com todas as turmas à mostra
const MAX_SG=8;
const nomeTipo={o:'Obrigatória',r:'Escolha restrita',c:'Escolha condicionada'};
// Texto dos horários de uma turma, sem repetir a mesma aula (o SIGA às vezes lista duas vezes).
const textoAulas=a=>[...new Set(a.map(x=>`${DIAS[x.dia]} ${x.ini}–${x.fim}`))].join(', ');
const MAX_TS=4;   // turmas por disciplina antes do "mais horários": Física Experimental tem 30
const bateGrade=aulas=>aulas.some(a=>mine.materias.some(m=>(m.aulas||[]).some(b=>+b.dia===+a.dia&&toMin(b.ini)<toMin(a.fim)&&toMin(b.fim)>toMin(a.ini))));
const naGrade=(cod,nome)=>mine.materias.some(m=>!ehPriv(m)&&((m.cod&&m.cod===cod)||norm(m.nome)===norm(nome)));
// Período das turmas: o escolhido no topo, se o catálogo já tem turmas dele. Senão, o regular mais
// recente, com aviso, porque o SIGA publica as turmas do próximo período pouco antes da inscrição.
function periodoSugestoes(){
 const ps=new Set();catalogo.forEach(d=>Object.keys(d.turmas).forEach(p=>{if(d.turmas[p].length)ps.add(p)}));
 if(ps.has(periodo))return periodo;
 const reg=[...ps].filter(p=>!p.endsWith('.3')).sort();
 return reg.pop()||[...ps].sort().pop()||'';
}
async function calcularSugestoes(){
 $('#sgres').innerHTML='<p class="dica">Procurando...</p>';
 const r=await flux.sugestoes();
 if(r.erro){$('#sgres').innerHTML=`<p class="dica erro">Não consegui ler o fluxograma: ${esc(r.erro)}</p>`;return}
 if(r.semCurriculo||!r.feitas){$('#sgres').innerHTML='<p class="dica">Para sugerir, o site precisa saber o que você já cursou. Abra a aba Fluxograma, escolha o seu currículo e importe o histórico do SIGA (ou marque as disciplinas feitas).</p>';return}
 if(!catalogo.length){$('#sgres').innerHTML='<p class="dica">O catálogo de turmas do SIGA ainda não carregou'+(catErro?' ('+esc(catErro)+')':'')+'. Tente de novo em instantes.</p>';return}
 const per=periodoSugestoes(),sobra=ultimaCarga.lim-ultimaCarga.tot;
 let semTurma=0,choque=0,limite=0;
 const lista=[];
 for(const x of r.lista){
  if(naGrade(x.cod,x.nome))continue;
  const d=catalogo.find(d=>d.cod===x.cod),ts=d?(d.turmas[per]||[]).filter(t=>t.aulas.length):[];
  if(!ts.length){semTurma++;continue}
  const cabem=ts.filter(t=>!bateGrade(t.aulas));
  if(!cabem.length){choque++;continue}
  if(x.cr!=null&&x.cr>sobra){limite++;continue}
  lista.push({...x,turmas:cabem});
 }
 lista.sort((a,b)=>(a.tipo==='o'?0:1)-(b.tipo==='o'?0:1)||(a.tipo==='o'?(a.per||99)-(b.per||99):0)||b.libera-a.libera||a.nome.localeCompare(b.nome,'pt'));
 // Turmas com o mesmo horário (ex.: 5 e 7 de Cálculo II) viram um botão só: para a grade são iguais.
 for(const x of lista){const vistos=new Set();x.turmas=x.turmas.filter(t=>{const k=textoAulas(t.aulas);if(vistos.has(k))return false;vistos.add(k);return true})}
 sgLista={lista,per,curriculo:r.curriculo,semTurma,choque,limite,sobra};sgMais=false;sgAbertas=new Set();
 renderSugestoes();
}
function renderSugestoes(){
 if(!sgLista)return;
 const{lista,per,curriculo,semTurma,choque,limite,sobra}=sgLista;
 const aviso=per!==periodo?`<p class="dica aviso">O SIGA ainda não publicou as turmas de ${esc(periodo)}. Os horários abaixo são de ${esc(per)} e podem mudar.</p>`:'';
 const fora=[choque&&`${choque} batem com a sua grade`,limite&&`${limite} passam do limite de créditos`,semTurma&&`${semTurma} sem turma em ${esc(per)}`].filter(Boolean).join(', ');
 const itens=(sgMais?lista:lista.slice(0,MAX_SG)).map((x,i)=>{
  const mot=[x.tipo==='o'&&x.per?`${nomeTipo.o} do ${x.per}º período`:nomeTipo[x.tipo]||'',x.liberaDir?`libera ${x.liberaDir} disciplina${x.liberaDir>1?'s':''}${x.libera>x.liberaDir?`, ${x.libera} no caminho até a formatura`:''}`:''].filter(Boolean).join(' · ');
  const co=x.coreq.length?`<small class="sgco">Cursar junto com ${x.coreq.map(esc).join(', ')} (co-requisito)${x.coreq.every(c=>naGrade(c,''))?', que já está na grade':''}.</small>`:'';
  return`<li><div class="sgcab"><b>${esc(x.cod)}</b> ${esc(x.nome)}${x.cr!=null?` <span class="crm">${numBr(x.cr)} cr</span>`:''}</div><small>${esc(mot)}</small>${co}
   <div class="sgts">${(sgAbertas.has(x.cod)?x.turmas:x.turmas.slice(0,MAX_TS)).map((t,j)=>`<button type="button" class="btn sgt" data-sg="${lista.indexOf(x)}" data-t="${j}" title="${esc(t.nome||'Turma')}. Clique para adicionar à sua grade. Passe o mouse para ver na grade">${esc(textoAulas(t.aulas))}</button>`).join('')}${x.turmas.length>MAX_TS&&!sgAbertas.has(x.cod)?`<button type="button" class="btn ghost sgtm" data-cod="${esc(x.cod)}">+${x.turmas.length-MAX_TS} horários</button>`:''}</div></li>`;
 }).join('');
 $('#sgres').innerHTML=aviso+
  (lista.length?`<p class="dica">${lista.length} disciplina${lista.length>1?'s cabem':' cabe'} na sua grade (${esc(curriculo)}, sobram ${numBr(sobra)} créditos).</p><ul class="sgl">${itens}</ul>${lista.length>MAX_SG&&!sgMais?`<button type="button" class="btn" id="sgmais">Mostrar mais ${lista.length-MAX_SG}</button>`:''}`
   :'<p class="dica">Nenhuma disciplina liberada cabe na sua grade agora.</p>')+
  (fora?`<p class="dica">Ficaram de fora: ${fora}.</p>`:'')+
  '<p class="dica">O catálogo não informa vagas nem turmas reservadas para outros cursos: confira no SIGA antes de se inscrever.</p>';
}
$('#sgbt').onclick=calcularSugestoes;
$('#sgres').addEventListener('click',e=>{
 if(e.target.id==='sgmais'){sgMais=true;renderSugestoes();return}
 const m=e.target.closest('.sgtm');if(m){sgAbertas.add(m.dataset.cod);renderSugestoes();return}
 const b=e.target.closest('.sgt');if(!b||!sgLista)return;
 const x=sgLista.lista[+b.dataset.sg],t=x&&x.turmas[+b.dataset.t];if(!t)return;
 guardar();
 // Cor: a primeira da paleta que ainda não está na grade, para a nova matéria se destacar.
 const usadas=new Set(mine.materias.map(m=>m.cor));
 mine.materias.push({id:uid(),nome:x.nome,cod:x.cod,prof:t.prof||'',cor:CORES.find(c=>!usadas.has(c))||CORES[0],aulas:JSON.parse(JSON.stringify(t.aulas))});
 prevPainel=null;salvar();renderMinha();
 st(x.nome+' adicionada à sua grade. Ctrl+Z desfaz.');
 // Recalcula: a matéria nova pode ter criado choques ou esgotado o limite para as outras.
 calcularSugestoes();
});
$('#sgres').addEventListener('mouseover',e=>{
 const b=e.target.closest('.sgt'),x=b&&sgLista?sgLista.lista[+b.dataset.sg]:null,t=x&&x.turmas[+b.dataset.t];
 const p=t?{nome:x.nome,cor:CORES[4],aulas:t.aulas}:null;
 if(p?.aulas!==prevPainel?.aulas){prevPainel=p;desenharPreview()}
});
$('#sgres').addEventListener('mouseleave',()=>{if(prevPainel){prevPainel=null;desenharPreview()}});

// ---------- Adicionar da comparação (v4.2) ----------
// Com a grade só deste grupo aberta, "sua grade" é a do grupo: a adição vai para ela.
// Clicar numa matéria na aba Comparar abre uma caixa com os horários e a opção de colocar na sua
// grade. Se você já tem a matéria (mesmo código ou mesmo nome), a opção vira trocar para os
// horários dessa turma, sem duplicar créditos.
let addSrc=null;
$('#g2').addEventListener('click',e=>{
 const b=e.target.closest('.bl');if(!b)return;
 let src=null,dono=null;
 for(const[id,p]of Object.entries(todos))for(const m of p.materias||[])if(m.id===b.dataset.m){src=m;dono=id}
 if(!src)return;
 const chave=m=>norm(m.nome)+'|'+(m.aulas||[]).map(a=>a.dia+a.ini+a.fim).sort().join(',');
 const quem=Object.entries(todos).filter(([,p])=>(p.materias||[]).some(m=>chave(m)===chave(src))).map(([id,p])=>id===me?'você':p.nome);
 const minha=mine.materias.find(m=>!ehPriv(m)&&((src.cod&&m.cod===src.cod)||norm(m.nome)===norm(src.nome)));
 const mesma=minha&&chave(minha)===chave(src);
 const choques=[...new Set(mine.materias.filter(m=>m!==minha&&(m.aulas||[]).some(a=>(src.aulas||[]).some(b=>+a.dia===+b.dia&&toMin(a.ini)<toMin(b.fim)&&toMin(a.fim)>toMin(b.ini)))).map(m=>m.nome))];
 const cr=crInfo(src);
 addSrc={src,minha};
 caixa(`<h2>${src.cod?esc(src.cod)+' · ':''}${esc(src.nome)}</h2>
  <dl class="dados">${src.prof?`<dt>Professor</dt><dd>${esc(src.prof)}</dd>`:''}
  <dt>Horários</dt><dd>${(src.aulas||[]).map(a=>DIAS[a.dia]+' '+esc(a.ini)+'–'+esc(a.fim)).join(', ')||'Sem horário'}</dd>
  ${cr?`<dt>Créditos</dt><dd>${fmtCr(cr)}</dd>`:''}<dt>Quem tem</dt><dd>${esc(quem.join(', '))}</dd></dl>
  ${choques.length?`<p class="dica erro">Bate com ${esc(choques.join(', '))} na sua grade.</p>`:''}
  ${dono===me||mesma?'<p class="dica">Essa turma já está na sua grade.</p>':minha?`<p class="dica">Você já tem ${esc(minha.nome)} em outro horário. Trocar mantém a sua cor e muda o professor e os horários.</p>`:''}
  <div class="row">${dono===me||mesma?'':`<button type="button" class="btn pri" id="addok">${minha?'Trocar para estes horários':'Adicionar à minha grade'}</button>`}<button type="button" class="btn" data-fechar>Fechar</button></div>`);
});
document.addEventListener('click',e=>{
 if(e.target.id!=='addok'||!addSrc)return;
 const{src,minha}=addSrc;addSrc=null;
 guardar();
 const aulas=JSON.parse(JSON.stringify(src.aulas||[]));
 if(minha){minha.aulas=aulas;minha.prof=src.prof||'';if(src.cod&&!minha.cod)minha.cod=src.cod}
 else mine.materias.push({id:uid(),nome:src.nome,cod:src.cod||'',prof:src.prof||'',cor:src.cor||CORES[0],aulas});
 fecharCaixa();salvar();renderComparar();
 st((minha?'Horários de '+src.nome+' trocados':src.nome+' adicionada à sua grade')+'. Ctrl+Z desfaz na aba Minha grade.');
});
$('#fn').onkeydown=e=>{
 if($('#sug').hidden||!sugs.length)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();sugI=(sugI+(e.key==='ArrowDown'?1:-1)+sugs.length)%sugs.length;
  const lis=[...$('#sug').querySelectorAll('li[data-i]')];  // ignora a linha de aviso
  lis.forEach((li,i)=>li.setAttribute('aria-selected',i===sugI));
  prevSug=sugs[sugI]||null;desenharPreview();
  lis[sugI].scrollIntoView({block:'nearest'});
 }else if(e.key==='Enter'&&sugI>=0){e.preventDefault();escolherSug(sugI)}
 else if(e.key==='Escape'){$('#sug').hidden=true;prevSug=null;desenharPreview();e.stopPropagation()}
};

$('#undo').onclick=desfazer;$('#redo').onclick=refazer;

// ---------- Exportar para agenda (.ics) ----------
// Gera um arquivo iCalendar (RFC 5545) com uma série semanal para cada aula da grade do período.
// O Google Agenda, o Outlook e o calendário do celular importam esse formato.
// Datas de início e fim das aulas são da pessoa: o site não sabe o calendário acadêmico.
const pad=n=>String(n).padStart(2,'0');
const dataLocal=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// Texto do iCalendar: barra invertida, vírgula, ponto e vírgula e quebra de linha precisam de escape.
const icsTxt=t=>String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
// Linhas de no máximo 75 bytes; a continuação começa com um espaço (regra de "folding" do formato).
function dobrar(l){
 const b=new TextEncoder();let out='',atual='';
 for(const ch of l){if(b.encode(atual+ch).length>(out?74:75)){out+=(out?'\r\n ':'')+atual;atual=ch}else atual+=ch}
 return out+(out?'\r\n ':'')+atual;
}
function gerarIcs(ini,fim){
 const agora=new Date(),carimbo=agora.toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
 // Fuso de Brasília sem horário de verão (abolido em 2019): deslocamento fixo de -03:00.
 const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Gradeado//PT-BR','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+icsTxt('Gradeado '+periodo),
  'BEGIN:VTIMEZONE','TZID:America/Sao_Paulo','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:-0300','TZOFFSETTO:-0300','TZNAME:-03','END:STANDARD','END:VTIMEZONE'];
 const fimDia=fim.replace(/-/g,'')+'T235959';
 // Com DTSTART em fuso nomeado, a norma exige UNTIL em UTC: 23:59:59 de Brasília = 02:59:59Z do dia seguinte.
 const ate=new Date(fim+'T23:59:59-03:00').toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
 let n=0;
 for(const m of mine.materias)(m.aulas||[]).forEach((a,ai)=>{
  // Primeira aula: o primeiro dia da semana certo a partir da data de início.
  const d=new Date(ini+'T12:00:00');d.setDate(d.getDate()+((+a.dia-d.getDay()+7)%7));
  const dia=dataLocal(d).replace(/-/g,'');
  if(dia>fimDia.slice(0,8))return;
  const desc=[m.cod?'Código: '+m.cod:'',m.prof?'Professor: '+m.prof:'','Exportado do Gradeado'].filter(Boolean).join('\n');
  L.push('BEGIN:VEVENT','UID:'+icsTxt(m.id+'-'+ai+'-'+periodo)+'@gradeado','DTSTAMP:'+carimbo,
   'DTSTART;TZID=America/Sao_Paulo:'+dia+'T'+a.ini.replace(':','')+'00','DTEND;TZID=America/Sao_Paulo:'+dia+'T'+a.fim.replace(':','')+'00',
   'RRULE:FREQ=WEEKLY;UNTIL='+ate,'SUMMARY:'+icsTxt(m.nome),'DESCRIPTION:'+icsTxt(desc),'END:VEVENT');
  n++;
 });
 L.push('END:VCALENDAR');
 return{texto:L.map(dobrar).join('\r\n')+'\r\n',n};
}
// Datas padrão: as últimas usadas neste período, senão de hoje até daqui a 4 meses.
function datasIcs(){
 let s={};try{s=JSON.parse(localStorage.getItem('grade-ics-'+periodo))||{}}catch{}
 const hoje=new Date(),fim=new Date();fim.setMonth(fim.getMonth()+4);
 $('#icsini').value=s.ini||dataLocal(hoje);$('#icsfim').value=s.fim||dataLocal(fim);
}
$('#ics').onclick=()=>{
 if(!mine.materias.length)return st('Adicione matérias à grade antes de exportar.',1);
 datasIcs();$('#icsbox').hidden=false;
};
$('#icsx').onclick=()=>{$('#icsbox').hidden=true};
$('#icsok').onclick=()=>{
 const ini=$('#icsini').value,fim=$('#icsfim').value;
 if(!ini||!fim||fim<ini)return st('Confira as datas: o fim precisa ser depois do início.',1);
 try{localStorage.setItem('grade-ics-'+periodo,JSON.stringify({ini,fim}))}catch{}
 const{texto,n}=gerarIcs(ini,fim);
 if(!n)return st('Nenhuma aula cai entre essas datas.',1);
 // Download pelo navegador: cria um link temporário para o arquivo e clica nele.
 const url=URL.createObjectURL(new Blob([texto],{type:'text/calendar;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='gradeado-'+periodo+'-'+slug(mine.nome||'grade')+'.ics';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('#icsbox').hidden=true;
 st('Arquivo baixado com '+n+' aulas semanais. Importe no Google Agenda em Configurações, Importar e exportar.');
};

$('#fc').onclick=e=>{const c=e.target.dataset.c;if(c){corSel=c;renderCores()}};
$('#fc').oninput=e=>{if(e.target.id==='fcc'){corSel=e.target.value;seletorEstampa($('#fst'),estampaSel,corSel);desenharPreview()}};
$('#fst').onclick=e=>{const b=e.target.closest('[data-st]');if(b){estampaSel=b.dataset.st;renderCores()}};
$('#addA').onclick=()=>linhaHorario();
$('#cancel').onclick=()=>abrirForm();
// Esc dentro do formulário também desiste da edição (se a lista de sugestões estiver aberta,
// o primeiro Esc só fecha a lista).
// Esc cancela a edição em qualquer lugar da aba Minha grade, não só com o foco no formulário.
// Se a lista de sugestões estiver aberta, o primeiro Esc fecha só a lista (tratado no campo de nome).
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!editando&&selM&&!$('#v1').hidden){selM=null;selAi=null;marcarSel();return}
 if(e.key!=='Escape'||!editando||$('#v1').hidden||!$('#sug').hidden)return;
 e.preventDefault();abrirForm();st('Edição cancelada.');
});

// v4.6: matéria em prévia (preenchida no formulário, ainda não salva). Enter salva e Esc descarta,
// de qualquer lugar da aba Minha grade, sem precisar voltar ao formulário.
// Não vale durante a edição de uma matéria (lá o Esc já cancela a edição), com a lista de sugestões
// aberta (o Esc fecha a lista primeiro), com uma aula selecionada (o Esc tira a seleção) ou com
// janela ou menu abertos. Dentro do formulário o Enter já envia sozinho, e em botões, links e campos
// de fora ele tem outra função, então nesses casos a tecla fica com o navegador.
function emPrevia(){return!editando&&!!$('#fn').value.trim()&&!$('#v1').hidden&&$('#sug').hidden&&!selM&&!$('#dlg').open&&$('#menu').hidden}
document.addEventListener('keydown',e=>{
 if((e.key!=='Escape'&&e.key!=='Enter')||e.ctrlKey||e.metaKey||e.altKey||e.repeat||!emPrevia())return;
 if(e.key==='Escape'){e.preventDefault();const n=$('#fn').value.trim();abrirForm();desenharPreview();st(n+' descartada.');return}
 // Exceção: num seletor de dia ou horário do formulário o Enter não envia sozinho, e é ali que a
 // pessoa costuma terminar, então ele também salva.
 const selForm=e.target.matches('#f select');
 if(!selForm&&(e.target.closest('#f')||e.target.matches('button,a,input,select,textarea,[contenteditable]')))return;
 e.preventDefault();$('#f').requestSubmit();
});
$('#f').onsubmit=e=>{
 e.preventDefault();
 const aulas=[...$('#fa').children].map(r=>{const[s,i,f]=r.querySelectorAll('select');return{dia:+s.value,ini:i.value,fim:f.value}});
 if(!aulas.length)return st('Adicione pelo menos um horário.',1);
 // Fim antes do início quase sempre é erro de digitação; melhor barrar do que desenhar bloco invertido.
 if(aulas.some(a=>toMin(a.fim)<=toMin(a.ini)))return st('Há horário com fim antes do início.',1);
 // Matéria digitada à mão com o nome exato de uma do catálogo já sai com o código, para a conta de
 // créditos não depender do catálogo ter carregado quando a grade for aberta de novo.
 const nomeF=$('#fn').value.trim(),porNome=!codSel&&!semInst()&&catalogo.find(d=>norm(d.nome)===norm(nomeF));
 const m=comEstampa({id:editando||uid(),nome:nomeF,cod:codSel||(porNome?porNome.cod:''),prof:$('#fp').value.trim(),cor:corSel,aulas},estampaSel);
 const i=mine.materias.findIndex(x=>x.id===m.id);
 guardar();
 i>=0?mine.materias[i]=m:mine.materias.push(m);
 abrirForm();salvar();
};

$('#lista').onclick=e=>{
 const ed=e.target.dataset.ed,rm=e.target.dataset.rm;
 if(ed)abrirForm(mine.materias.find(m=>m.id===ed));
 if(rm){guardar();mine.materias=mine.materias.filter(m=>m.id!==rm);if(editando===rm)abrirForm();salvar()}
};
// v4.0: remover todas as matérias do período atual. Confirmação em dois cliques no próprio botão
// (sem janela do navegador): o primeiro clique troca o texto por 4 s, o segundo apaga. O estágio
// fica, porque não é matéria. Ctrl+Z desfaz enquanto a aba estiver aberta.
let limparT=null;
$('#limpar').onclick=()=>{
 const n=mine.materias.filter(m=>!ehPriv(m)).length,bt=$('#limpar');
 if(!n)return;
 if(!limparT){
  bt.textContent=`Confirmar: apagar ${n} matéria${n>1?'s':''} de ${periodo}`;bt.classList.add('del');
  limparT=setTimeout(()=>{limparT=null;bt.textContent='Remover todas as matérias';bt.classList.remove('del')},4000);
  return;
 }
 clearTimeout(limparT);limparT=null;bt.textContent='Remover todas as matérias';bt.classList.remove('del');
 guardar();mine.materias=mine.materias.filter(ehPriv);selM=null;selAi=null;   // estágio e atividades pessoais ficam
 if(editando)abrirForm();
 salvar();st(`${n} matéria${n>1?'s':''} removida${n>1?'s':''} de ${periodo}. Ctrl+Z desfaz.`);
};
// Clicar num bloco da própria grade abre a matéria para edição.
// ---------- Arrastar blocos na própria grade ----------
// Meio do bloco: move (horário e dia). Alça de cima: muda o início. Alça de baixo: muda o fim.
// Passo de 15 min, igual à lista de horários. O ponteiro é capturado pela grade (#g1), que não
// é recriada durante o arraste, então o bloco pode mudar de coluna sem perder o evento.
// Movimento menor que 5 px conta como clique e abre a matéria para edição.
let arr=null;
const passo=v=>Math.round(v/15)*15;
$('#g1').onpointerdown=e=>{
 const b=e.target.closest('.bl');if(!b||e.button>0)return;
 const m=mine.materias.find(x=>x.id===b.dataset.m),a=m&&m.aulas[+b.dataset.a];if(!a)return;
 // X do bloco: apaga só este horário. Se era o único horário da matéria, a matéria sai da grade.
 if(e.target.closest('.del')){
  e.preventDefault();guardar();
  m.aulas.splice(+b.dataset.a,1);
  if(!m.aulas.length){mine.materias=mine.materias.filter(x=>x!==m);if(editando===m.id)abrirForm()}
  else if(editando===m.id)abrirForm(m);
  salvar();st('Horário de '+m.nome+' apagado. Ctrl+Z desfaz.');return;
 }
 e.preventDefault();$('#g1').setPointerCapture(e.pointerId);
 const modo=e.target.classList.contains('t')?'ini':e.target.classList.contains('b')?'fim':'mover';
 arr={b,m,a,modo,x0:e.clientX,y0:e.clientY,ini:toMin(a.ini),fim:toMin(a.fim),dia:+a.dia,mexeu:false};
};
$('#g1').onpointermove=e=>{
 if(!arr)return;
 const dx=e.clientX-arr.x0,dy=e.clientY-arr.y0;
 if(!arr.mexeu&&Math.hypot(dx,dy)<5)return;
 if(!arr.mexeu){arr.mexeu=true;arr.b.classList.add('arr');arr.b.style.left='2px';arr.b.style.width='calc(100% - 4px)'}
 const d=passo(dy/PX*60),dur=arr.fim-arr.ini;
 let ini=arr.ini,fim=arr.fim,dia=arr.dia;
 if(arr.modo==='mover'){
  // Mantém a duração e não deixa sair da faixa 06h–23h.
  ini=Math.min(Math.max(arr.ini+d,H0*60),H1*60-dur);fim=ini+dur;
  // Dia: a coluna que está debaixo do ponteiro.
  const cols=[...$('#g1').querySelectorAll('.col')];
  const i=cols.findIndex(c=>{const r=c.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<r.right});
  if(i>=0)dia=i;
  if(arr.b.parentNode!==cols[dia])cols[dia].append(arr.b);
 }else if(arr.modo==='ini')ini=Math.min(Math.max(arr.ini+d,H0*60),arr.fim-15);
 else fim=Math.max(Math.min(arr.fim+d,H1*60),arr.ini+15);
 arr.novo={ini,fim,dia};
 arr.b.style.top=y(ini)+'px';arr.b.style.height=Math.max(y(fim)-y(ini),14)+'px';
 const sm=arr.b.querySelector('small');if(sm)sm.textContent=hhmm(ini)+'–'+hhmm(fim);
};
const soltar=()=>{
 if(!arr)return;const{m,a,mexeu,novo,b}=arr;arr=null;
 if(!mexeu){selPend={id:m.id,ai:+b.dataset.a};if(m.est){
  // v4.2: clicar no estágio só seleciona (para copiar com Ctrl+C). Antes também focava a caixa
  // do estágio e rolava a tela até ela, o que tirava a grade de vista.
  selM=m.id;selAi=selPend.ai;selPend={};marcarSel();
 }else if(m.atv){
  // v4.8: atividade pessoal: seleciona (Ctrl+C, Delete) e abre no bloco das atividades, sem rolar.
  selM=m.id;selAi=selPend.ai;selPend={};marcarSel();abrirAtv(m);
 }else abrirForm(m);return}
 if(novo){guardar();a.ini=hhmm(novo.ini);a.fim=hhmm(novo.fim);a.dia=novo.dia}
 // Se a matéria arrastada está aberta no formulário, recarrega para não salvar o horário antigo por cima.
 if(editando===m.id)abrirForm(m);
 salvar();
};
$('#g1').onpointerup=soltar;
// Cancelado pelo sistema (ex.: gesto do celular): desfaz a prévia sem salvar.
$('#g1').onpointercancel=()=>{if(arr){arr=null;renderMinha()}};
$('#nome').onchange=()=>{
 // Conta: o nome é só como você aparece. A identidade é a conta, então trocar o nome não muda nada além disso.
 if(CONTA){const n=$('#nome').value.trim().slice(0,30);if(!n){$('#nome').value=mine.nome;return st('O nome não pode ficar vazio.',1)}mine.nome=n;salvar();return}
 entrar($('#nome').value);
};
$('#curso').onchange=()=>{mine.curso=$('#curso').value;salvar()};

// ---------- Explicações da legenda do fluxograma (v4.0) ----------
// O "?" ao lado de cada item abre a explicação com um toque, porque no celular não existe passar o
// mouse por cima (o title só funciona no computador). Tocar de novo, em outro "?" ou fora fecha.
document.addEventListener('click',e=>{
 const b=e.target.closest('.qq'),box=$('#qajuda');if(!box)return;
 const aberto=document.querySelector('.qq[aria-expanded="true"]');
 if(aberto)aberto.setAttribute('aria-expanded','false');
 if(!b||b===aberto){box.hidden=true;return}
 b.setAttribute('aria-expanded','true');box.textContent=b.dataset.q;box.hidden=false;
});

// ---------- Seleção, copiar e colar (v4.0) ----------
// Clicar numa aula seleciona a matéria (contorno branco de 3px em todos os blocos dela) e lembra
// qual horário foi clicado. Ctrl+C copia esse horário. Ctrl+V cola uma cópia no dia e horário que
// estão debaixo do mouse, com a mesma duração. Se a matéria existe nesta grade, a cópia vira mais
// um horário dela (não duplica créditos). Se não existe (ex.: copiou em outro período), cria a
// matéria. Com o mouse fora da grade, cola a matéria inteira, só se ela ainda não estiver aqui.
function marcarSel(){$('#g1').querySelectorAll('.bl').forEach(b=>b.classList.toggle('sel',!!selM&&b.dataset.m===selM))}
function copiar(){
 const m=mine.materias.find(x=>x.id===selM),a=m&&m.aulas[selAi];
 if(!a)return st('Clique numa aula da grade antes de copiar.');
 clip={m:JSON.parse(JSON.stringify(m)),ai:selAi};
 st(`Copiado: ${m.nome}, ${DIAS[a.dia]} ${a.ini}–${a.fim}. Aponte o mouse para o dia e o horário e use Ctrl+V.`);
}
function colar(){
 if(!clip)return st('Nada copiado ainda. Clique numa aula e use Ctrl+C.');
 const a0=clip.m.aulas[clip.ai],dur=toMin(a0.fim)-toMin(a0.ini);
 const achar=()=>clip.m.est?estDe():mine.materias.find(x=>x.id===clip.m.id);
 let alvo=achar();
 if(!mouse&&alvo)return st('Aponte o mouse para o dia e o horário onde quer colar e use Ctrl+V.');
 guardar();
 if(mouse){
  const ini=Math.min(Math.max(mouse.min,H0*60),H1*60-dur),nova={dia:mouse.dia,ini:hhmm(ini),fim:hhmm(ini+dur)};
  if(alvo)alvo.aulas.push(nova);
  else{alvo={...JSON.parse(JSON.stringify(clip.m)),id:clip.m.est?'estagio':uid(),aulas:[nova]};mine.materias.push(alvo)}
  selM=alvo.id;selAi=alvo.aulas.length-1;
  if(editando===alvo.id)abrirForm(alvo);
  st(`Colado: ${alvo.nome}, ${DIAS[nova.dia]} ${nova.ini}–${nova.fim}. Ctrl+Z desfaz.`);
 }else{
  alvo={...JSON.parse(JSON.stringify(clip.m)),id:clip.m.est?'estagio':uid()};mine.materias.push(alvo);
  selM=alvo.id;selAi=0;st(`Colado: ${alvo.nome} com todos os horários. Ctrl+Z desfaz.`);
 }
 salvar();
}
// v4.5: Delete ou Backspace apaga a aula selecionada (o bloco clicado). Se era a última aula da
// matéria, a matéria inteira sai da grade. O estágio é a exceção: perde só o horário e continua
// valendo para o limite de créditos, que se ajusta no painel dele. Ctrl+Z desfaz, como o resto.
function apagarSel(){
 const m=mine.materias.find(x=>x.id===selM),a=m&&m.aulas[selAi];
 if(!a)return;
 guardar();
 m.aulas.splice(selAi,1);
 const tudo=!m.est&&!m.aulas.length;
 if(tudo)mine.materias=mine.materias.filter(x=>x!==m);
 // Formulário aberto nesta matéria: reabre com os horários que sobraram, ou fecha se ela saiu.
 if(editando===m.id)abrirForm(tudo?undefined:m);
 // Depois do abrirForm, que reseleciona a matéria: sem seleção, um segundo Delete não apaga outra aula.
 selM=null;selAi=null;marcarSel();
 salvar();
 st((tudo?`${m.nome} removida da grade`:`Horário ${DIAS[a.dia]} ${a.ini}–${a.fim} de ${m.nome} removido`)+'. Ctrl+Z desfaz.');
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Delete'&&e.key!=='Backspace')return;
 // Só na Minha grade, com uma aula selecionada e fora de campos de texto (lá a tecla apaga letras).
 if($('#v1').hidden||!selM||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea,select,[contenteditable]')||$('#dlg').open)return;
 e.preventDefault();apagarSel();
});
// Posição do mouse na grade, em dia e minuto (passo de 15 min), para o Ctrl+V.
$('#g1').addEventListener('pointermove',e=>{
 const cols=[...$('#g1').querySelectorAll('.col')];
 const dia=cols.findIndex(c=>{const r=c.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom});
 mouse=dia<0?null:{dia,min:H0*60+Math.floor((e.clientY-cols[dia].getBoundingClientRect().top)/PX*4)*15};
});
$('#g1').addEventListener('pointerleave',()=>{mouse=null});

// ---------- Créditos do período e estágio (v3.9) ----------
// Limite de créditos por período na UFRJ: 32. Com estágio, o Ricardo usa a regra de 52h semanais
// de atividade (aulas + estágio), contando 1 crédito como 1h por semana. Fica limite = min(32, 52 − h):
// 20h não muda nada, 30h derruba para 22. Suposição: a fonte da regra de 52h não foi confirmada
// e crédito prático pesa mais horas que o teórico, então isso é uma estimativa. Ajuste aqui se mudar.
const LIM_CR=32,LIM_H=52,MAX_EST=30;   // 30h: teto da Lei 11.788/2008 para ensino superior
// Créditos por código vêm de fluxogramas/index.json (o mesmo arquivo da aba Fluxograma).
let creditos={};
fetch('fluxogramas/index.json?v=4.9').then(r=>r.ok?r.json():null).then(j=>{if(j&&j.creditos)creditos=j.creditos;renderMinha()}).catch(()=>{});
const estDe=()=>mine.materias.find(m=>m.est);
// v4.8: estágio e atividades pessoais são "privados": ficam na grade pessoal, não contam créditos,
// não aparecem na lista de matérias e não vão para a comparação nem para os grupos.
const ehPriv=m=>!!(m&&(m.est||m.atv));
const limiteCr=h=>Math.max(0,Math.min(LIM_CR,LIM_H-h));
// Créditos de uma matéria: pelo código; sem código (digitada à mão), tenta o nome exato no catálogo.
function crDe(m){
 if(m.cod&&creditos[m.cod]!=null)return+creditos[m.cod];
 // Sem instituição, o nome não é procurado no catálogo da UFRJ: uma "Cálculo I" de outra faculdade
 // não tem os créditos da MAC118. Os créditos são estimados pelas horas, como numa matéria à mão.
 const d=!semInst()&&catalogo.find(d=>norm(d.nome)===norm(m.nome));
 return d&&creditos[d.cod]!=null?+creditos[d.cod]:null;
}
// v4.0: matéria criada pelo aluno (fora do SIGA) vale as horas semanais dela, a regra pedida pelo
// Ricardo. É estimativa: no SIGA o crédito prático vale mais horas que o teórico, então para
// disciplinas do catálogo continua valendo o número oficial. Estimativas aparecem com "~".
const horasDe=aulas=>(aulas||[]).reduce((s,a)=>s+Math.max(0,toMin(a.fim)-toMin(a.ini)),0)/60;
let ultimaCarga={tot:0,lim:32};   // v4.5: guardado por renderCarga para as sugestões
function crInfo(m){
 const c=crDe(m);if(c!=null)return{v:c,est:false};
 const h=horasDe(m.aulas);return h?{v:Math.round(h*4)/4,est:true}:null;   // passo de 15 min = 0,25
}
const numBr=v=>String(Math.round(v*100)/100).replace('.',',');
const fmtCr=i=>i?(i.est?'~':'')+numBr(i.v)+' cr':'';
function renderCarga(){
 const est=estDe(),h=est?Math.min(+est.horas||0,MAX_EST):0,lim=limiteCr(h);
 let tot=0;const sem=[];
 // A mesma disciplina cadastrada duas vezes (ex.: teoria e laboratório em entradas separadas) conta uma vez só.
 const vistos=new Set();
 for(const m of mine.materias){
  if(ehPriv(m))continue;const i=crInfo(m);if(!i)continue;
  // Estimada pelas horas: cada entrada soma as próprias horas (duas entradas = horários diferentes).
  if(i.est){sem.push(m.nome);tot+=i.v;continue}
  const c=i.v,d=!m.cod&&catalogo.find(d=>norm(d.nome)===norm(m.nome)),k=m.cod||(d?d.cod:norm(m.nome));if(vistos.has(k))continue;vistos.add(k);tot+=c;
 }
 ultimaCarga={tot,lim};
 $('#crn').textContent=numBr(tot)+' / '+lim;
 $('#crn').classList.toggle('alto',tot>lim);
 $('#crb').style.width=Math.min(100,lim?tot/lim*100:100)+'%';
 $('#crb').classList.toggle('alto',tot>lim);
 $('#crd').textContent=(tot>lim?'Acima do limite em '+numBr(tot-lim)+' crédito'+(tot-lim>1?'s':'')+'. ':'')+
  (sem.length?'Estimado pelas horas semanais (fora do SIGA): '+[...new Set(sem)].join(', ')+'.'+(catalogo.length?'':' O catálogo do SIGA ainda não carregou'+(catErro?' ('+catErro+')':'')+', então matérias digitadas à mão também estão estimadas por enquanto.'):'');
 // Painel do estágio: o seletor reflete o que está salvo, exceto enquanto a pessoa mexe nele.
 const sel=!est?'0':est.modo==='c'||!['20','30'].includes(String(est.horas))?'c':String(est.horas);
 const ativo=document.activeElement;
 if(ativo!==$('#esth')&&ativo!==$('#estc')){$('#esth').value=sel;if(sel==='c')$('#estc').value=est.horas}
 $('#estcl').hidden=$('#esth').value!=='c';
 mostrarEst(est);
}
// Texto explicativo e horários do estágio. As linhas de horário só são recriadas quando o estágio
// salvo muda: o banco re-renderiza a tela a cada gravação de qualquer amigo, e recriar sempre
// apagaria horários que a pessoa está digitando e ainda não salvou.
let estVisto=null;
function mostrarEst(est){
 const h=horasEst();
 $('#estbox').hidden=!h;
 const naGrade=est?(est.aulas||[]).reduce((s,a)=>s+toMin(a.fim)-toMin(a.ini),0)/60:0;
 $('#estd').textContent=!h?'':(h>20?`Limite de créditos: ${LIM_H}h − ${h}h de estágio = ${limiteCr(h)}.`:`Até 20h o limite continua ${LIM_CR} créditos.`)+
  (naGrade?` Na grade: ${String(Math.round(naGrade*100)/100).replace('.',',')}h de ${h}h.`:'');
 // Cor e estampa são redesenhadas sempre (mudam sem mexer nos horários). A exceção é o seletor de
 // "outra cor" do navegador aberto: recriá-lo fecharia a janela de cor no meio da escolha.
 // (Na primeira versão a exceção valia para todo o bloco de cores, e o botão de cor clicado ficava
 // com o foco: a grade mudava, mas o bloco continuava marcando a cor antiga.)
 if(document.activeElement!==$('#estcc'))desenharEscolhasEst();
 const chave=JSON.stringify(est?est.aulas||[]:null);
 if(chave===estVisto&&$('#esta').children.length)return;
 estVisto=chave;$('#esta').innerHTML='';
 (est&&est.aulas&&est.aulas.length?est.aulas:[{dia:1,ini:'08:00',fim:'12:00'}]).forEach(a=>linhaHorario(a,'#esta'));
}
// Carga escolhida agora no painel (ainda não salva).
function horasEst(){
 const v=$('#esth').value;
 if(v==='c'){const n=Math.round(+$('#estc').value);return Number.isFinite(n)?Math.min(Math.max(n,0),MAX_EST):0}
 return +v||0;
}
// Grava o estágio como uma "matéria" marcada com est:true dentro de materias. Assim as regras
// do Firestore não mudam (materias já é uma lista livre) e o desfazer funciona igual.
// Ponto de atenção: o documento é o mesmo da grade, então quem tem o código da turma consegue
// ler esses horários pelo banco. O site só não mostra o estágio na comparação.
function gravarEst(comHorarios){
 const h=horasEst(),i=mine.materias.findIndex(m=>m.est);
 guardar();
 if(!h){if(i>=0)mine.materias.splice(i,1);salvar();return}
 let aulas=i>=0?mine.materias[i].aulas||[]:[];
 if(comHorarios){
  aulas=[...$('#esta').children].map(r=>{const[s,a,b]=r.querySelectorAll('select');return{dia:+s.value,ini:a.value,fim:b.value}});
  if(aulas.some(a=>toMin(a.fim)<=toMin(a.ini))){hist.pop();botoesHist();return st('Há horário de estágio com fim antes do início.',1)}
 }
 // v4.9: cor e estampa escolhidas no bloco; sem escolha, o cinza e as listras de sempre.
 const ant=i>=0?mine.materias[i]:null;
 const m=comEstampa({id:ant?ant.id:'estagio',est:true,nome:'Estágio',cor:ant?ant.cor:estEscolha.cor,horas:h,aulas},ant?estampaDe(ant):estEscolha.st);
 if($('#esth').value==='c')m.modo='c';
 i>=0?mine.materias[i]=m:mine.materias.push(m);
 salvar();
}
$('#esth').onchange=()=>{const c=$('#esth').value==='c';$('#estcl').hidden=!c;$('#esth').blur();gravarEst(false);if(c)$('#estc').focus()};
$('#estc').onchange=()=>{const v=+$('#estc').value;if(v>MAX_EST)$('#estc').value=MAX_EST;$('#estc').blur();gravarEst(false);if(v>MAX_EST)st('A Lei do Estágio limita a 30h semanais. Usei 30h.',1)};
$('#estadd').onclick=()=>linhaHorario({dia:1,ini:'08:00',fim:'12:00'},'#esta');
$('#estok').onclick=()=>{gravarEst(true);$('#estok').blur()};
// v4.9: cor e estampa do estágio. Mudam na hora, sem precisar clicar em Salvar estágio, porque não
// mexem nos horários. Sem estágio salvo ainda, a escolha só é desenhada e vale quando ele for criado.
function desenharEscolhasEst(){
 const e=estDe();if(e)estEscolha={cor:cor(e.cor),st:estampaDe(e)};
 seletorCor($('#estcor'),[COR_EST,...CORES],estEscolha.cor,'estcc');seletorEstampa($('#estst'),estEscolha.st,estEscolha.cor);
}
function mudarEst(cor,st){
 estEscolha={cor:cor||estEscolha.cor,st:st||estEscolha.st};
 const i=mine.materias.findIndex(m=>m.est);
 if(i<0)return desenharEscolhasEst();
 guardar();
 mine.materias[i]=comEstampa({...mine.materias[i],cor:estEscolha.cor},estEscolha.st);
 salvar();
}
$('#estcor').onclick=e=>{const c=e.target.dataset.c;if(c)mudarEst(c)};
$('#estcor').onchange=e=>{if(e.target.id==='estcc')mudarEst(e.target.value)};
$('#estst').onclick=e=>{const b=e.target.closest('[data-st]');if(b)mudarEst(null,b.dataset.st)};

// ---------- Atividades pessoais (v4.8) ----------
// Cada atividade é uma "matéria" marcada com atv:true dentro de materias, como o estágio. Assim as
// regras do Firestore não mudam e o desfazer, o arrastar e o copiar funcionam igual. Diferente do
// estágio, podem ser várias. O formulário do bloco serve para criar e para editar (atvEd).
// Ponto de atenção, o mesmo do estágio: no modo antigo com código de turma, o documento da grade é
// lido por quem tem o código. O site só não mostra a atividade na comparação.
let atvEd=null,proxAviso=null,atvCor=null,atvSt='pontos';   // atvCor null: cor automática
const ATV_PADRAO={dia:6,ini:'09:00',fim:'10:00'};   // sábado de manhã: incomum para aula
// Paleta das atividades, em tons mais apagados que a das matérias, para não ter, por exemplo,
// a Academia com o mesmo roxo do Cálculo.
const CORES_ATV=['#5f8f8a','#7a6fa8','#a8735f','#5f7fa8','#8a8f5f','#a85f86'];
function renderAtv(){
 const l=mine.materias.filter(m=>m.atv);
 $('#atvl').innerHTML=l.map(m=>`<li><i class="st-${estampaDe(m)}" style="background-color:${cor(m.cor)}"></i><span>${esc(m.nome)}<small>${(m.aulas||[]).map(a=>DIAS[a.dia]+' '+esc(a.ini)+'–'+esc(a.fim)).join(', ')||'Sem horário'}</small></span><button type="button" class="btn" data-atved="${esc(m.id)}" title="Abre esta atividade aqui para alterar">Editar</button><button type="button" class="btn ghost" data-atvrm="${esc(m.id)}" aria-label="Remover" title="Remove esta atividade da sua grade (Ctrl+Z desfaz)">✕</button></li>`).join('');
 // Atividade aberta que sumiu (desfeita, apagada na grade): o formulário volta para "nova".
 if(atvEd&&!l.some(m=>m.id===atvEd))return abrirAtv(null);
 // Atividade aberta que mudou por fora (Ctrl+Z, outro aparelho): cor e estampa do bloco acompanham.
 const a=atvEd&&l.find(m=>m.id===atvEd);
 if(a&&document.activeElement!==$('#atvcc')&&(a.cor!==atvCor||estampaDe(a)!==atvSt)){atvCor=a.cor;atvSt=estampaDe(a);desenharEscolhasAtv()}
}
// Cor automática: a próxima da paleta que nenhuma outra atividade usa.
function corAutoAtv(){
 const usadas=new Set(mine.materias.filter(m=>m.atv&&m.id!==atvEd).map(m=>m.cor));
 return CORES_ATV.find(c=>!usadas.has(c))||CORES_ATV[usadas.size%CORES_ATV.length];
}
function desenharEscolhasAtv(){
 const c=atvCor||corAutoAtv();
 seletorCor($('#atvcor'),[...CORES_ATV,...CORES],c,'atvcc');seletorEstampa($('#atvst'),atvSt,c);
}
function abrirAtv(m){
 atvEd=m?m.id:null;atvCor=m?m.cor:null;atvSt=m?estampaDe(m):'pontos';
 desenharEscolhasAtv();
 $('#atvn').value=m?m.nome:'';
 $('#atva').innerHTML='';(m&&m.aulas&&m.aulas.length?m.aulas:[ATV_PADRAO]).forEach(a=>linhaHorario(a,'#atva'));
 $('#atvok').textContent=m?'Salvar atividade':'Adicionar atividade';
 $('#atvcan').hidden=!m;
}
function gravarAtv(){
 const nome=$('#atvn').value.trim().slice(0,40);
 if(!nome){$('#atvn').focus();return st('Dê um nome à atividade.',1)}
 const aulas=[...$('#atva').children].map(r=>{const[s,a,b]=r.querySelectorAll('select');return{dia:+s.value,ini:a.value,fim:b.value}});
 if(!aulas.length)return st('Coloque pelo menos um horário.',1);
 if(aulas.some(a=>toMin(a.fim)<=toMin(a.ini)))return st('Há horário com fim antes do início.',1);
 const i=atvEd?mine.materias.findIndex(m=>m.id===atvEd):-1;
 // Cor: a escolhida no bloco ou, sem escolha, a automática (ver corAutoAtv).
 const corN=atvCor||corAutoAtv();
 guardar();
 const m=comEstampa({id:i>=0?mine.materias[i].id:uid(),atv:true,nome,cor:corN,aulas},atvSt);
 i>=0?mine.materias[i]=m:mine.materias.push(m);
 proxAviso=`${nome} ${i>=0?'atualizada':'adicionada'} na sua grade. Não conta créditos e só você vê.`;
 salvar();abrirAtv(null);
}
$('#atvadd').onclick=()=>linhaHorario(ATV_PADRAO,'#atva');
$('#atvok').onclick=()=>{gravarAtv();$('#atvok').blur()};
$('#atvcan').onclick=()=>abrirAtv(null);
// v4.9: numa atividade já salva (aberta para editar), cor e estampa valem na hora, sem clicar em
// Salvar atividade, como no estágio. Numa atividade nova, a escolha fica no bloco até ela ser criada.
function aplicarAtv(){
 desenharEscolhasAtv();
 const i=atvEd?mine.materias.findIndex(m=>m.id===atvEd):-1;
 if(i<0)return;
 const m=mine.materias[i],c=atvCor||m.cor;
 if(c===m.cor&&atvSt===estampaDe(m))return;
 guardar();mine.materias[i]=comEstampa({...m,cor:c},atvSt);
 proxAviso=m.nome+' atualizada na sua grade.';salvar();
}
$('#atvcor').onclick=e=>{const c=e.target.dataset.c;if(c){atvCor=c;aplicarAtv()}};
// Outra cor: enquanto a pessoa arrasta na janela de cor, só a amostra muda; ao fechar, grava.
$('#atvcor').oninput=e=>{if(e.target.id==='atvcc'){atvCor=e.target.value;seletorEstampa($('#atvst'),atvSt,atvCor)}};
$('#atvcor').onchange=e=>{if(e.target.id==='atvcc'){atvCor=e.target.value;aplicarAtv()}};
$('#atvst').onclick=e=>{const b=e.target.closest('[data-st]');if(b){atvSt=b.dataset.st;aplicarAtv()}};

// ---------- Recolher blocos (v4.8) ----------
// Sugestões, estágio e atividades ocupam bastante espaço abaixo da grade. O botão no cabeçalho
// esconde o conteúdo e deixa só o título; o estado de cada bloco fica guardado neste navegador.
// Pedir sugestões com o bloco recolhido abre o bloco, porque o resultado aparece nele.
const RECOLHIDOS='gradeado-recolhidos';
let recolhidos={};try{recolhidos=JSON.parse(localStorage.getItem(RECOLHIDOS)||'{}')}catch(e){}
function recolher(pn,sim){
 pn.classList.toggle('recolhido',sim);
 const b=pn.querySelector('.rbt'),t=pn.querySelector('.rtopo h2').textContent;
 b.textContent=sim?'Mostrar':'Recolher';b.setAttribute('aria-expanded',!sim);
 b.title=(sim?'Mostra o bloco ':'Esconde o bloco ')+t+(sim?'':' e deixa só o título');
 recolhidos[pn.dataset.recolher]=sim;
 try{localStorage.setItem(RECOLHIDOS,JSON.stringify(recolhidos))}catch(e){}
}
document.querySelectorAll('[data-recolher]').forEach(pn=>{
 const b=document.createElement('button');b.type='button';b.className='btn ghost rbt';
 pn.querySelector('.rtopo').append(b);
 b.onclick=()=>recolher(pn,!pn.classList.contains('recolhido'));
 recolher(pn,!!recolhidos[pn.dataset.recolher]);
});
$('#sgbt').addEventListener('click',()=>{const pn=$('#sgbt').closest('[data-recolher]');if(pn.classList.contains('recolhido'))recolher(pn,false)});
ligarBuscaEmListas();
$('#atvn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();gravarAtv()}});
$('#atvl').onclick=e=>{
 const ed=e.target.closest('[data-atved]'),rm=e.target.closest('[data-atvrm]');
 if(ed)abrirAtv(mine.materias.find(m=>m.id===ed.dataset.atved));
 if(rm){const m=mine.materias.find(x=>x.id===rm.dataset.atvrm);if(!m)return;guardar();mine.materias=mine.materias.filter(x=>x!==m);proxAviso=m.nome+' removida da grade. Ctrl+Z desfaz.';salvar()}
};
abrirAtv(null);

// ---------- Aba "Comparar" ----------
function renderComparar(){
 // O filtro só mostra cursos que alguém já escolheu, para não listar 19 opções vazias.
 const usados=[...new Set(Object.values(todos).map(p=>p.curso).filter(Boolean))].sort();
 if(filtroCurso&&filtroCurso!=='-'&&!usados.includes(filtroCurso))filtroCurso='';
 $('#fcurso').innerHTML='<option value="">Todos os cursos</option>'+usados.map(c=>`<option${c===filtroCurso?' selected':''}>${esc(c)}</option>`).join('')+`<option value="-"${filtroCurso==='-'?' selected':''}>Sem curso informado</option>`;
 const passa=p=>!filtroCurso||(filtroCurso==='-'?!p.curso:p.curso===filtroCurso);
 const ids=Object.keys(todos).filter(id=>((todos[id].materias||[]).length||id===me)&&passa(todos[id]));
 $('#pes').innerHTML=ids.length?ids.map(id=>`<label title="Marque para incluir esta pessoa na comparação"><input type="checkbox" data-p="${esc(id)}"${fora.has(id)?'':' checked'}>${esc(todos[id].nome||'Sem nome')}${id===me?' (você)':''}${todos[id].curso?` <small>${esc(todos[id].curso)}</small>`:''}</label>`).join(''):'<span class="mut">Ninguém com esse filtro.</span>';
 // Estágio e atividades pessoais são só da visualização pessoal: saem da comparação, dos livres em
 // comum e das aulas juntas.
 const ps=ids.filter(id=>!fora.has(id)).map(id=>({...todos[id],materias:(todos[id].materias||[]).filter(m=>!ehPriv(m))}));
 const livres=calcLivres(ps);
 grade($('#g2'),ps,ps.length?livres:null);
 // Só lista janelas de 30 min ou mais; janelas menores não servem para encontro.
 const L=[];livres.forEach((iv,d)=>{const t=iv.filter(([a,b])=>b-a>=30);if(t.length)L.push(`<li><b>${DIAS[d]}</b> ${t.map(([a,b])=>hhmm(a)+'–'+hhmm(b)).join(', ')}</li>`)});
 $('#livres').innerHTML=ps.length<2?'<li>Marque pelo menos duas pessoas.</li>':L.join('')||'<li>Nenhum horário livre em comum.</li>';
 const J=juntas(ps);
 $('#juntas').innerHTML=J.length?J.map(j=>`<li><b>${esc(j.nome)}</b>${j.prof?` <em>(Prof. ${esc(j.prof)})</em>`:''}, ${DIAS[j.dia]} ${hhmm(j.ini)}–${hhmm(j.fim)}: ${j.quem.map(esc).join(', ')}</li>`).join(''):'<li>Nenhuma matéria com mesmo nome no mesmo horário.</li>';
}
$('#fcurso').onchange=()=>{filtroCurso=$('#fcurso').value;renderComparar()};
$('#pes').onchange=e=>{const id=e.target.dataset.p;if(id){e.target.checked?fora.delete(id):fora.add(id);renderComparar()}};

// Por dia: une os intervalos ocupados de todos e devolve o complemento dentro de 06h–23h.
function calcLivres(ps){
 return DIAS.map((_,d)=>{
  const oc=[];for(const p of ps)for(const m of p.materias||[])for(const a of m.aulas||[])if(+a.dia===d)oc.push([toMin(a.ini),toMin(a.fim)]);
  oc.sort((a,b)=>a[0]-b[0]);
  const r=[];let t=H0*60;
  for(const[a,b]of oc){if(a>t)r.push([t,Math.min(a,H1*60)]);t=Math.max(t,b)}
  if(t<H1*60)r.push([t,H1*60]);
  return r.filter(([a,b])=>b>a);
 });
}

// Aulas "juntas": mesmo nome de matéria (ignorando maiúsculas) com sobreposição no mesmo dia.
// Comparar só pelo nome é uma suposição: se cada um escrever a matéria de um jeito, não casa.
function juntas(ps){
 const g={};
 for(const p of ps)for(const m of p.materias||[])for(const a of m.aulas||[]){
  const k=norm(m.nome)+'|'+a.dia+'|'+a.ini+'|'+a.fim;
  (g[k]=g[k]||{nome:m.nome,prof:'',dia:+a.dia,ini:toMin(a.ini),fim:toMin(a.fim),quem:[]}).quem.push(p.nome||'Sem nome');
  if(m.prof&&!g[k].prof)g[k].prof=String(m.prof);
 }
 return Object.values(g).filter(x=>x.quem.length>1).sort((a,b)=>a.dia-b.dia||a.ini-b.ini);
}

// ---------- Abas ----------
// v4.5: aba 4, Matérias. Carrega os dados só na primeira vez que abre.
// v4.5: a ficha marca disciplinas como feitas no fluxograma. As funções chamam flux só no clique,
// depois de ele existir (é criado mais abaixo), por isso ficam embrulhadas em funções.
const materias=criarMaterias({caixa,status:st,fluxo:{feita:c=>flux.feita(c),alternar:(c,cr)=>flux.alternar(c,cr)}});
function aba(n){
 [1,2,3,4].forEach(i=>{$('#t'+i).setAttribute('aria-selected',n===i);$('#v'+i).hidden=n!==i});
 if(n===2)renderComparar();
 if(n===3)flux.mostrar();
 if(n===4)materias.mostrar();
}
$('#t1').onclick=()=>aba(1);$('#t2').onclick=()=>aba(2);$('#t3').onclick=()=>aba(3);$('#t4').onclick=()=>aba(4);

// ---------- Identidade pelo nome ----------
// Sem login, a pessoa é identificada pelo nome normalizado (sem acento, minúsculo).
// Suposição: ninguém na turma tem o mesmo nome. Se tiver, um deve usar sobrenome.
const slug=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

function entrar(nome){
 nome=String(nome||'').trim();const id=slug(nome);
 if(!id){st('Digite seu nome para salvar a grade.',1);return}
 const antes=me;me=id;
 try{localStorage.setItem('grade-nome',nome)}catch{}
 if(id!==antes){zerarHist();flux.reiniciar();escutarAluno()}
 if(todos[id]&&(id!==antes||!carregouGrade)){carregouGrade=true;
  // Nome já existe no banco: carrega a grade salva (por exemplo, abrindo no celular).
  mine={nome,curso:todos[id].curso||'',materias:todos[id].materias||[]};mostrarCurso(mine.curso);renderTudo();st('Grade de '+nome+' carregada.');
 }else{
  // Nome novo: o que já foi preenchido na tela passa a pertencer a ele.
  // Sem matérias, não grava nada, para não criar grade vazia só por abrir um período.
  mine.nome=nome;if(mine.materias.length)salvar();else renderTudo();
 }
}

function renderTudo(){
 if(me)todos[me]=mine;
 renderMinha();if(!$('#v2').hidden)renderComparar();
}

// ---------- Persistência ----------
// Uma escrita por vez: encadeia as promessas para as gravações chegarem em ordem.
let fila=Promise.resolve();
function salvar(){
 // v4.8: mensagem da ação que pediu a gravação (ex.: atividade adicionada). Aparece quando a gravação
 // termina, no lugar do "Salvo..." padrão, que sobrescrevia a mensagem da ação e, no caso das
 // atividades pessoais, dizia que os amigos viam algo que eles não veem.
 const aviso=proxAviso;proxAviso=null;
 renderTudo();
 if(!me){st('Digite seu nome no campo "Seu nome" para salvar.',1);return}
 if(!db){st('Sem conexão com o banco: nada foi salvo.',1);return}
 st('Salvando...');
 if(CONTA){
  // Conta: a grade do período é um documento só com as matérias. Nome e curso ficam no perfil,
  // gravado só quando mudam, para não escrever o mesmo perfil a cada aula arrastada.
  // v4.2: um lote só grava a grade da conta e a cópia dela em cada grupo (sem o estágio, que é
  // só seu). Lote: ou tudo é gravado, ou nada, então a cópia dos grupos nunca fica diferente.
  const materias=JSON.parse(JSON.stringify(mine.materias)),perfil={nome:mine.nome,curso:mine.curso||''};
  // v4.2: com a grade só deste grupo aberta, a gravação vai só para o grupo. Com a principal,
  // vai para a conta e para os grupos que usam a principal (os de grade própria ficam como estão).
  const mudouPerfil=JSON.stringify(perfil)!==perfilSalvo,fg=fonteGrupo();
  const gids=fg?[fg]:Object.keys(meusGrupos).filter(g=>!meusGrupos[g].propria);
  fila=fila.then(()=>{
   const b=writeBatch(db);
   b.set(fg?doc(db,'usuarios',me,'grupos',fg,'periodos',periodo):doc(db,'usuarios',me,'periodos',periodo),{materias});
   gids.forEach(g=>b.set(doc(db,'grupos',g,'periodos',periodo,'grades',me),{materias:semEst(materias)}));
   if(mudouPerfil){b.set(doc(db,'usuarios',me),perfil);Object.keys(meusGrupos).forEach(g=>b.update(doc(db,'grupos',g,'membros',me),perfil))}
   return b.commit();
  }).then(()=>{if(mudouPerfil)perfilSalvo=JSON.stringify(perfil);st(aviso||(fg?'Salvo só neste grupo.':gids.length?'Salvo na sua conta e nos grupos que usam a grade principal.':'Salvo na sua conta.'))},
   async e=>{
    // v4.2: se o dono removeu você de um grupo, a cópia para aquele grupo é recusada e o lote
    // inteiro falha. Confere os grupos, tira os que não valem mais e grava de novo.
    if(e&&e.code==='permission-denied'&&await verificarGrupos())return salvar();
    st('Erro ao salvar: '+(e&&e.message||e),1);
   });
  return;
 }
 const dado={nome:mine.nome,curso:mine.curso||'',materias:JSON.parse(JSON.stringify(mine.materias))};
 const alvo=doc(db,...caminho(),me);
 fila=fila.then(()=>setDoc(alvo,dado)).then(()=>st(aviso||'Salvo. Seus amigos já veem a atualização.'),e=>st('Erro ao salvar: '+(e&&e.message||e),1));
}

let pararEscuta=null;   // função que cancela a escuta do período anterior

function escutar(){
 if(pararEscuta)pararEscuta();
 carregou=false;todos={};
 if(CONTA){
  // Conta: escuta só o próprio documento do período. Carrega uma vez ao abrir o período,
  // igual ao modo antigo: depois disso a tela é a fonte, e cada mudança é gravada.
  // v4.2: a fonte é a grade só do grupo aberto, se ele usa uma; senão, a grade principal da conta.
  // v4.2: a grade só do grupo, completa e com estágio, fica em usuarios/{uid}/grupos/{g}/periodos.
  // Grade própria feita antes da v4.2 só existe na cópia do grupo: nesse caso ela é lida de lá.
  const fg=fonteGrupo();
  pararEscuta=onSnapshot(fg?doc(db,'usuarios',me,'grupos',fg,'periodos',periodo):doc(db,'usuarios',me,'periodos',periodo),async s=>{
   let x=(s.exists&&s.exists()?s.data():null)||{};
   if(fg&&!(s.exists&&s.exists())&&!carregou){try{const c=await getDoc(doc(db,'grupos',fg,'periodos',periodo,'grades',me));if(c.exists())x=c.data()||{}}catch{}}
   if(!carregou){
    carregou=true;carregouGrade=true;
    mine.materias=Array.isArray(x.materias)?x.materias:[];
    // v4.2: escutar() zera a lista de pessoas da comparação. Dentro de um grupo, ela é remontada
    // com os membros e as grades que já estão carregados. Antes, trocar entre a grade principal e
    // a do grupo com a aba Comparar aberta fazia todo mundo sumir até a próxima mudança no grupo.
    if(grupoAtual)montarTodos();
    zerarHist();renderTudo();
    st(avisoPendente||(mine.materias.length?'Grade de '+periodo+' carregada.':'Período '+periodo+': você ainda não tem matérias aqui.'));avisoPendente='';
   }
  },e=>st('Erro ao ler a sua grade: '+(e&&e.message||e),1));
  return;
 }
 let nomeSalvo='';try{nomeSalvo=localStorage.getItem('grade-nome')||''}catch{}
 // Escuta a coleção inteira do período: qualquer amigo que salvar aparece na hora para todos.
 pararEscuta=onSnapshot(collection(db,...caminho()),s=>{
  const novos={};
  s.forEach(d=>{const x=d.data();novos[d.id]={nome:String(x.nome||''),curso:String(x.curso||''),materias:Array.isArray(x.materias)?x.materias:[]}});
  todos=novos;
  if(!carregou){
   carregou=true;
   const n=$('#nome').value||nomeSalvo;
   if(n){const tem=!!todos[slug(n)];me=null;entrar(n);if(!tem)st('Período '+periodo+': você ainda não tem matérias aqui.')}else st('Conectado ao período '+periodo+'. Digite seu nome para começar.');
  }
  renderTudo();
 },e=>st('Erro ao ler o banco: '+(e&&e.message||e),1));
}

// Trocar de período começa com a grade vazia daquele período; nome e curso continuam.
$('#per').onchange=()=>{
 periodo=$('#per').value;carregouGrade=false;
 try{localStorage.setItem('grade-periodo',periodo)}catch{}
 mine={nome:mine.nome,curso:mine.curso,materias:[]};zerarHist();abrirForm();renderTudo();
 st('Carregando o período '+periodo+'...');
 if(db&&(!CONTA||me))escutar();
 if(CONTA&&grupoAtual)escutarGradesGrupo();
};

// ---------- Progresso do curso (aba Fluxograma) ----------
// Fica em turmas/{t}/alunos/{pessoa}, fora dos períodos, porque o que foi concluído vale
// para o curso inteiro, não para um semestre. Guarda só o currículo e os códigos aprovados.
let alunoDoc={},pararAluno=null;
// Conta: usuarios/{uid}/fluxo/progresso. Modo antigo: turmas/{t}/alunos/{nome}.
const alunoRef=()=>CONTA?doc(db,'usuarios',me,'fluxo','progresso'):doc(db,'turmas',TURMA,'alunos',me);
function escutarAluno(){
 if(pararAluno){pararAluno();pararAluno=null}
 alunoDoc={};
 if(!db||!me)return;
 pararAluno=onSnapshot(alunoRef(),s=>{alunoDoc=(s.exists&&s.exists()?s.data():{})||{};flux.receber(alunoDoc)},
  e=>st('Erro ao ler o progresso: '+(e&&e.message||e),1));
}
const flux=criarFluxograma({
 versao:'4.9',
 // v4.3: nome das disciplinas de fora do currículo (quadro de livre escolha), pelo catálogo do SIGA.
 // v4.5: se não estiver no catálogo do período, tenta o da aba Matérias (quando já foi aberta).
 nomeDe:c=>{const d=catalogo.find(d=>d.cod===c);return d?d.nome:materias.nome(c)},
 // Botão "Procurar disciplinas" do quadro de livre escolha: abre a aba Matérias.
 procurar:()=>aba(4),
 curso:()=>mine.curso||$('#curso').value,
 salvo:()=>alunoDoc,
 status:st,
 gravar:d=>{
  alunoDoc=d;
  if(!me){st('Digite seu nome na aba Minha grade para salvar o seu progresso.',1);return}
  if(!db){st('Sem conexão com o banco: o progresso não foi salvo.',1);return}
  setDoc(alunoRef(),d).then(()=>st('Progresso salvo.'),e=>st('Erro ao salvar o progresso: '+(e&&e.message||e),1));
 }
});

// ---------- Renomear e apagar o próprio perfil ----------
// Um "perfil" é o nome: uma grade em cada período em que foi usado, mais o progresso do curso.
// Renomear copia tudo para o nome novo e apaga o antigo numa única operação (writeBatch):
// ou tudo acontece, ou nada, então não sobra metade dos dados em cada nome.
async function docsDoPerfil(id){
 const refs=[...PERIODOS.map(p=>doc(db,...caminhoDe(p),id)),doc(db,'turmas',TURMA,'alunos',id)];
 const snaps=await Promise.all(refs.map(r=>getDoc(r)));
 return refs.map((r,i)=>({ref:r,existe:snaps[i].exists(),dados:snaps[i].exists()?snaps[i].data():null}));
}
function painelPerfil(html){const b=$('#perfil');b.innerHTML=html;b.hidden=!html}
$('#pren').onclick=()=>{
 if(!me)return st('Digite seu nome primeiro.',1);
 painelPerfil(`<label>Novo nome<input type="text" id="pnovo" maxlength="30" value="${esc(mine.nome)}"></label>
  <p class="dica">A grade de todos os períodos e o progresso do fluxograma passam para o nome novo. O nome antigo deixa de existir.</p>
  <div class="row"><button type="button" class="btn pri" data-p="ren">Renomear</button><button type="button" class="btn" data-p="x">Cancelar</button></div>`);
 $('#pnovo').focus();$('#pnovo').select();
};
$('#pdel').onclick=()=>{
 if(!me)return st('Digite seu nome primeiro.',1);
 painelPerfil(`<p><b>Apagar tudo de ${esc(mine.nome)}?</b></p>
  <p class="dica">Apaga a grade em todos os períodos e o progresso do fluxograma. Não dá para desfazer.</p>
  <div class="row"><button type="button" class="btn del" data-p="del">Apagar</button><button type="button" class="btn" data-p="x">Cancelar</button></div>`);
};
$('#perfil').onclick=async e=>{
 const a=e.target.dataset.p;if(!a)return;
 if(a==='x')return painelPerfil('');
 if(!db)return st('Sem conexão com o banco.',1);
 e.target.disabled=true;
 if(CONTA)return apagarConta(e.target);
 try{
  const velhos=await docsDoPerfil(me);
  if(a==='ren'){
   const nome=$('#pnovo').value.trim(),id=slug(nome);
   if(!id){e.target.disabled=false;return st('Digite o nome novo.',1)}
   if(id===me){
    // Só mudou maiúscula, acento ou espaço: o identificador é o mesmo, basta trocar o texto do nome.
    mine.nome=nome;$('#nome').value=nome;try{localStorage.setItem('grade-nome',nome)}catch{}
    const b=writeBatch(db);velhos.filter(d=>d.existe&&'nome' in d.dados).forEach(d=>b.set(d.ref,{...d.dados,nome}));await b.commit();
    renderTudo();painelPerfil('');return st('Nome atualizado para '+nome+'.');
   }
   // Não junta com um nome que já tem dados: isso misturaria duas grades sem perguntar.
   const novos=await docsDoPerfil(id);
   if(novos.some(d=>d.existe)){e.target.disabled=false;return st('Já existe um perfil com o nome '+nome+'. Abra esse nome e use "Apagar meus dados" nele, ou escolha outro nome.',1)}
   const b=writeBatch(db);
   velhos.forEach((d,i)=>{if(!d.existe)return;b.set(novos[i].ref,'nome' in d.dados?{...d.dados,nome}:d.dados);b.delete(d.ref)});
   await b.commit();
   // A escuta do banco pode ter rodado durante o commit e recolocado o id antigo na lista.
   delete todos[me];
   me=id;mine.nome=nome;$('#nome').value=nome;carregouGrade=true;
   try{localStorage.setItem('grade-nome',nome)}catch{}
   zerarHist();flux.reiniciar();escutarAluno();renderTudo();painelPerfil('');
   st('Perfil renomeado para '+nome+'.');
  }else if(a==='del'){
   const nome=mine.nome,b=writeBatch(db);
   velhos.filter(d=>d.existe).forEach(d=>b.delete(d.ref));
   await b.commit();
   delete todos[me];
   me=null;mine={nome:'',curso:'',materias:[]};$('#nome').value='';mostrarCurso('');carregouGrade=false;
   try{localStorage.removeItem('grade-nome')}catch{}
   zerarHist();flux.reiniciar();escutarAluno();abrirForm();renderTudo();painelPerfil('');
   st('Os dados de '+nome+' foram apagados.');
  }
 }catch(err){e.target.disabled=false;st('Não foi possível concluir: '+(err&&err.message||err),1)}
};

// ---------- Conta e login (v4.2) ----------
// Login com Google ou com e-mail e senha (Firebase Authentication). O uid da conta vira o "me":
// as regras do Firestore só deixam cada uid ler e escrever usuarios/{uid}.
let auth=null,perfilSalvo='',avisoPendente='';   // aviso para mostrar depois que a grade recarregar
// Navegadores embutidos em apps (Instagram, Facebook, alguns WebViews do Android) não deixam o
// Google fazer login. Nesses, a tela sugere abrir no navegador ou usar e-mail e senha.
const embutido=/FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(navigator.userAgent);
const msgErro=e=>{
 const c=(e&&e.code)||'';
 return({'auth/invalid-email':'E-mail inválido.','auth/missing-password':'Digite a senha.','auth/weak-password':'A senha precisa ter pelo menos 6 caracteres.',
  'auth/email-already-in-use':'Já existe conta com esse e-mail. Use "Entrar".','auth/invalid-credential':'E-mail ou senha incorretos.',
  'auth/user-not-found':'Não existe conta com esse e-mail.','auth/wrong-password':'E-mail ou senha incorretos.','auth/too-many-requests':'Muitas tentativas. Espere alguns minutos.',
  'auth/popup-closed-by-user':'A janela do Google foi fechada antes de terminar.','auth/popup-blocked':'O navegador bloqueou a janela do Google. Permita pop-ups para este site.',
  'auth/unauthorized-domain':'Este endereço não está autorizado no login do Firebase.','auth/network-request-failed':'Sem internet ou conexão bloqueada.'}[c])||('Não deu certo: '+((e&&e.message)||e));
};
function telaLogin(mostrar){
 $('#v0').hidden=!mostrar;
 document.body.classList.toggle('sem-conta',mostrar);
 if(mostrar){[1,2,3,4].forEach(i=>$('#v'+i).hidden=true);$('#lemb').hidden=!embutido}
}
function iniciarConta(app){
 auth=getAuth(app);auth.languageCode='pt';
 // Modo conta: sem comparação até os grupos (etapa 2); o nome vira só o nome de exibição.
 $('#t2').hidden=true;$('.perfil-bt').hidden=true;   // Comparar volta a aparecer dentro de um grupo
$('#ics').hidden=true;   // exportar fica no menu   // renomear e apagar ficam no menu, em Minha conta
 $('#nome').title='Como o seu nome aparece. Sua grade fica guardada na sua conta, não no nome';
 $('#ndica').textContent='Sua grade fica guardada na sua conta. Entre com a mesma conta no celular ou no PC para abrir a mesma grade.';
 st('Verificando o login...');
 onAuthStateChanged(auth,async u=>{
  if(!u){me=null;usuarioAtual=null;pararGrupos();telaHub(false);$('#gbar').hidden=true;$('#lconv').hidden=!CONVITE;$('#mbt').hidden=true;document.body.classList.remove('com-menu');fecharMenu();telaLogin(true);st('Entre para usar o Gradeado.');return}
  telaLogin(false);aba(1);
  me=u.uid;usuarioAtual=u;$('#mmail').textContent=u.email||'';$('#mbt').hidden=false;document.body.classList.add('com-menu');
  // Perfil: nome e curso. Na primeira vez, o nome vem da conta do Google ou do começo do e-mail.
  let p={};
  try{const s=await getDoc(doc(db,'usuarios',me));if(s.exists())p=s.data()||{}}catch(e){st('Erro ao ler o perfil: '+(e&&e.message||e),1)}
  mine={nome:String(p.nome||u.displayName||(u.email||'').split('@')[0]||'Aluno').slice(0,30),curso:String(p.curso||''),materias:[]};
  perfilSalvo=p.nome?JSON.stringify({nome:String(p.nome),curso:String(p.curso||'')}):'';
  $('#nome').value=mine.nome;mostrarCurso(mine.curso);$('#mnome').textContent=mine.nome;
  zerarHist();flux.reiniciar();escutarAluno();escutar();
  escutarMeusGrupos();
  novidadesNoLogin(!!p.nome);
  // Com link de convite, entra direto no grupo. Sem convite, abre o hub.
  if(CONVITE){history.replaceState(null,'',location.pathname);entrarComCodigo(CONVITE)}else telaHub(true);
  // v4.7: primeira vez da conta (perfil ainda sem nome), sem outra janela aberta: tutorial.
  if(!p.nome&&!$('#dlg').open)tutorial(0);
 });
}
// v4.4: "O que há de novo" uma vez por versão, logo depois do login. A última versão vista fica
// na conta (usuarios/{uid}/config/novidades), então vale no celular e no PC. Conta nova (sem
// perfil salvo) não vê: ainda não conhece o site, então só guarda a versão atual. Mostra as
// versões com bloco "Para o usuário" mais novas que a vista; se a vista não está no README,
// mostra todas as que têm esse bloco (no máximo 3).
async function novidadesNoLogin(antigo){
 const ref=doc(db,'usuarios',me,'config','novidades'),atual=VERSAO.trim(),quem=me;
 try{
  const s=await getDoc(ref),visto=s.exists()?String((s.data()||{}).visto||''):'';
  if(visto===atual)return;
  if(antigo){
   const notas=await lerNotas(),i=notas.findIndex(b=>b.versao===visto);
   const novas=(i<0?notas:notas.slice(0,i)).filter(b=>b.usuario.length).slice(0,3);
   // A conta pode ter mudado enquanto o README carregava; e não cobre outra janela já aberta.
   if(me!==quem)return;
   if(novas.length&&!$('#dlg').open)caixa(`<h2>O que há de novo</h2><div class="novs">${novas.map(listaNota).join('')}</div><p class="dica">Achou algum erro? Use Sugestões no menu.</p><div class="row"><button type="button" class="btn pri" data-fechar>Entendi</button></div>`);
  }
  await setDoc(ref,{visto:atual});
 }catch(e){/* Sem README ou sem banco: tenta de novo no próximo login, sem atrapalhar. */}
}
// Botões da tela de login.
const lEmail=()=>$('#lmail').value.trim(),lSenha=()=>$('#lsenha').value;
// ---------- Mostrar senha (v4.6) ----------
// O olho troca o campo entre password e text. O ícone mostra o que o clique vai fazer: olho aberto
// para mostrar, olho riscado para esconder. A senha volta a ficar oculta ao enviar o formulário,
// para não ficar visível na tela depois do login.
const OLHO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const OLHO_RISCADO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
function verSenha(ver){
 $('#lsenha').type=ver?'text':'password';
 const b=$('#lolho');b.innerHTML=ver?OLHO_RISCADO:OLHO;b.setAttribute('aria-pressed',ver);
 b.setAttribute('aria-label',ver?'Esconder senha':'Mostrar senha');b.title=b.getAttribute('aria-label');
}
verSenha(false);
// mousedown com preventDefault: o clique no olho não tira o foco do campo, então o teclado do celular
// continua aberto e o cursor fica onde estava.
$('#lolho').addEventListener('mousedown',e=>e.preventDefault());
$('#lolho').onclick=()=>verSenha($('#lsenha').type==='password');
$('#lform').addEventListener('submit',()=>verSenha(false),true);
$('#lcriar').addEventListener('click',()=>verSenha(false));
const lMsg=(t,erro)=>{$('#lmsg').textContent=t;$('#lmsg').classList.toggle('erro',!!erro)};
$('#lgoogle').onclick=()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(e=>lMsg(msgErro(e),1));
$('#lentrar').onclick=()=>signInWithEmailAndPassword(auth,lEmail(),lSenha()).catch(e=>lMsg(msgErro(e),1));
$('#lcriar').onclick=()=>createUserWithEmailAndPassword(auth,lEmail(),lSenha()).catch(e=>lMsg(msgErro(e),1));
$('#lesqueci').onclick=()=>{
 if(!lEmail())return lMsg('Digite o seu e-mail acima e clique de novo.',1);
 sendPasswordResetEmail(auth,lEmail()).then(()=>lMsg('Se existir conta com esse e-mail, chegou um link para criar uma senha nova. Confira o spam.'),e=>lMsg(msgErro(e),1));
};
$('#lform').onsubmit=e=>{e.preventDefault();$('#lentrar').click()};
function sair(){if(pararEscuta)pararEscuta();if(pararAluno)pararAluno();pararEscuta=pararAluno=null;signOut(auth)}

// ---------- Menu de três tracinhos (v4.2, no canto direito desde a v4.2) ----------
// Só no modo com conta. Guarda o que é da conta (ver a conta, importar, sair). As abas
// principais continuam no topo, fora do menu, como o Ricardo pediu.
let usuarioAtual=null;
function abrirMenu(){$('#menu').hidden=false;$('#mfundo').hidden=false;$('#mbt').setAttribute('aria-expanded','true');$('#mnome').textContent=mine.nome;$('#menu button').focus()}
function fecharMenu(){$('#menu').hidden=true;$('#mfundo').hidden=true;$('#mbt').setAttribute('aria-expanded','false')}
$('#mbt').onclick=()=>$('#menu').hidden?abrirMenu():fecharMenu();
$('#mfundo').onclick=fecharMenu;
// Esc fecha o menu antes de qualquer outra coisa (o Esc da edição de matéria vem depois).
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#menu').hidden){e.stopImmediatePropagation();fecharMenu();$('#mbt').focus()}},true);
// Caixa de diálogo do menu: <dialog> nativo, que já fecha com Esc e prende o foco dentro dela.
function caixa(html){$('#dlgc').innerHTML=html;$('#dlg').showModal()}
const fecharCaixa=()=>$('#dlg').close();
$('#dlg').addEventListener('click',e=>{if(e.target===$('#dlg')||e.target.closest('[data-fechar]'))fecharCaixa()});
const dataBr=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'})};
function verConta(){
 const u=usuarioAtual||{},prov=((u.providerData||[])[0]||{}).providerId;
 caixa(`<h2>Minha conta</h2>
  <dl class="dados"><dt>Nome</dt><dd>${esc(mine.nome)}</dd><dt>E-mail</dt><dd>${esc(u.email||'')}</dd>
  <dt>Entrou com</dt><dd>${prov==='google.com'?'Google':prov==='password'?'E-mail e senha':'Outro'}</dd>
  ${u.metadata&&u.metadata.creationTime?`<dt>Conta criada em</dt><dd>${esc(dataBr(u.metadata.creationTime))}</dd>`:''}
  <dt>Curso</dt><dd>${esc(mine.curso||'Não informado')}</dd></dl>
  <p class="dica">O nome e o curso se mudam na aba Minha grade.</p>
  <div class="row"><button type="button" class="btn" data-fechar>Fechar</button><button type="button" class="btn ghost del-t" id="capagar">Apagar meus dados</button></div>`);
}
// Apagar pede um segundo clique no mesmo botão, como o "Remover todas as matérias".
document.addEventListener('click',e=>{
 const b=e.target.closest('#capagar');if(!b)return;
 if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Confirmar: apagar grade de todos os períodos e o fluxograma';b.classList.add('del');return}
 b.disabled=true;apagarConta(b).then(fecharCaixa);
});
$('#menu').onclick=e=>{
 const m=e.target.dataset.m;if(!m)return;
 fecharMenu();
 if(m==='conta')verConta();
 else if(m==='atual')abrirGradeAtual();
 else if(m==='ics'){aba(1);$('#ics').onclick();$('#icsbox').scrollIntoView({behavior:'smooth',block:'center'})}
 else if(m==='grupos')telaHub(true);
 else if(m==='novidades')abrirNovidades();
 else if(m==='ajuda')abrirAjuda();
 else if(m==='tutorial')tutorial(0);
 else if(m==='sug')abrirSugestao();
 else if(m==='sair')sair();
};

// Apagar os dados da conta: perfil, grade de todos os períodos e progresso. A conta em si
// continua existindo (apagar a conta pede login recente; fica para depois, se fizer falta).
async function apagarConta(bt){
 try{
  const b=writeBatch(db);
  PERIODOS.forEach(p=>b.delete(doc(db,'usuarios',me,'periodos',p)));
  // Grupos: apaga as cópias da grade. Dos grupos que não criou, sai também.
  Object.keys(meusGrupos).forEach(g=>{
   PERIODOS.forEach(p=>{b.delete(doc(db,'grupos',g,'periodos',p,'grades',me));b.delete(doc(db,'usuarios',me,'grupos',g,'periodos',p))});
   if((infoGrupo[g]||{}).dono!==me){b.delete(doc(db,'grupos',g,'membros',me));b.delete(doc(db,'usuarios',me,'grupos',g))}
  });
  b.delete(doc(db,'usuarios',me,'fluxo','progresso'));b.delete(doc(db,'usuarios',me,'config','novidades'));b.delete(doc(db,'usuarios',me));
  await b.commit();
  mine={nome:mine.nome,curso:'',materias:[]};perfilSalvo='';mostrarCurso('');
  zerarHist();flux.reiniciar();escutarAluno();abrirForm();renderTudo();
  st('Seus dados foram apagados. A conta continua, vazia.');
 }catch(err){bt.disabled=false;st('Não foi possível apagar: '+(err&&err.message||err),1)}
}

// ---------- Grupos e hub (v4.2, etapa 2) ----------
// meusGrupos: os grupos da conta (usuarios/{uid}/grupos), atualizados ao vivo.
// infoGrupo: nome, dono, código e número de membros de cada grupo, para os cartões do hub.
// grupoAtual: o grupo aberto (null = só a sua grade, sem comparação).
let meusGrupos={},infoGrupo={},grupoAtual=null,pararMeusGrupos=null,pararMembros=null,pararGradesG=null;
let membrosG={},gradesG={},pararInfoG=null;
// v4.2: grupos sendo criados ou com entrada em andamento. O Firestore avisa a lista de grupos
// antes de o servidor confirmar a gravação, e nesse intervalo a leitura do grupo é recusada.
// Sem esta guarda, a v4.2 tomava a recusa por "você foi removido" e apagava o grupo recém-criado
// da sua lista: era o erro de não conseguir criar grupos.
const emAndamento=new Set();
// Data do Firestore (Timestamp) em milissegundos. Sem data (ainda gravando), vai para o fim.
const tempo=t=>t&&typeof t.toMillis==='function'?t.toMillis():t&&t.seconds?t.seconds*1000:Number.MAX_SAFE_INTEGER;
const semEst=ms=>(ms||[]).filter(m=>!ehPriv(m));   // v4.8: sem estágio e sem atividades pessoais
// Código sem letras e números que se confundem (O e 0, I e 1), fácil de ditar.
const ALFA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const novoCodigo=()=>Array.from({length:6},()=>ALFA[Math.floor(Math.random()*ALFA.length)]).join('');
const linkConvite=c=>location.origin+location.pathname+'?convite='+c;
// Aviso que espera a grade carregar, se ela ainda não carregou (senão o aviso de período o cobriria).
const avisar=t=>{if(carregou)st(t);else avisoPendente=t};
const hMsg=(t,erro)=>{$('#hmsg').textContent=t;$('#hmsg').classList.toggle('erro',!!erro);if(t)st(t,erro)};

function pararGrupos(){
 [pararMeusGrupos,pararMembros,pararGradesG,pararInfoG].forEach(f=>f&&f());
 pararMeusGrupos=pararMembros=pararGradesG=pararInfoG=null;meusGrupos={};infoGrupo={};grupoAtual=null;membrosG={};gradesG={};
}
function escutarMeusGrupos(){
 if(pararMeusGrupos)pararMeusGrupos();
 pararMeusGrupos=onSnapshot(collection(db,'usuarios',me,'grupos'),s=>{
  const n={};s.forEach(d=>{const x=d.data()||{};n[d.id]={nome:String(x.nome||'Grupo'),propria:x.propria===true}});
  meusGrupos=n;renderHub();
  // Detalhes de cada grupo (dono, código, membros): uma leitura por grupo, só quando aparece.
  Object.keys(n).filter(g=>!infoGrupo[g]&&!emAndamento.has(g)).forEach(carregarInfo);
 },e=>hMsg('Erro ao ler os seus grupos: '+(e&&e.message||e),1));
}
async function carregarInfo(g){
 try{
  const[gs,ms]=await Promise.all([getDoc(doc(db,'grupos',g)),getDocs(collection(db,'grupos',g,'membros'))]);
  if(!gs.exists())return foiRemovido(g,true);
  // Sem você na lista de membros, o dono te removeu (o banco real já recusaria a leitura).
  let estou=false;ms.forEach(d=>{if(d.id===me)estou=true});if(!estou)return foiRemovido(g);
  const x=gs.data()||{},nomes=[];ms.forEach(d=>nomes.push(String((d.data()||{}).nome||'')));
  infoGrupo[g]={nome:String(x.nome||(meusGrupos[g]||{}).nome||'Grupo'),dono:x.dono,codigo:String(x.codigo||''),membros:nomes};
  renderHub();if(g===grupoAtual)renderBarra();
 }catch(e){
  if(e&&e.code==='permission-denied')return foiRemovido(g);
  infoGrupo[g]={nome:(meusGrupos[g]||{}).nome,membros:[],erro:true};renderHub();
 }
}
function renderHub(){
 if($('#vh').hidden)return;
 const gids=Object.keys(meusGrupos).sort((a,b)=>(meusGrupos[a].nome).localeCompare(meusGrupos[b].nome,'pt'));
 const card=(g)=>{const i=infoGrupo[g]||{},ms=i.membros||[];
  return`<button type="button" class="hcard" data-g="${esc(g)}"><b>${esc(i.nome||meusGrupos[g].nome)}</b>
   <span>${ms.length?ms.length+' membro'+(ms.length>1?'s':'')+(i.dono===me?' · você criou':''):'Carregando...'}${meusGrupos[g].propria?' · grade própria':''}</span>
   ${ms.length?`<small>${esc(ms.slice(0,6).join(', '))}${ms.length>6?' e mais '+(ms.length-6):''}</small>`:''}</button>`};
 $('#hcards').innerHTML=`<button type="button" class="hcard eu" data-g=""><b>Minha grade</b><span>Só você, sem comparação</span><small>Grade e fluxograma da sua conta</small></button>`+
  gids.map(card).join('')+(gids.length?'':'<p class="mut hvazio">Você ainda não está em nenhum grupo. Crie um ou entre com o código que um amigo mandou.</p>');
}
// Hub aparece no lugar das abas. O período e as abas somem, porque não valem para a lista de grupos.
function telaHub(mostrar){
 $('#vh').hidden=!mostrar;document.body.classList.toggle('em-hub',mostrar);
 if(mostrar){[1,2,3,4].forEach(i=>$('#v'+i).hidden=true);$('#gbar').hidden=true;$('#hmsg').textContent='';st('');renderHub()}
}
$('#hcards').onclick=e=>{const c=e.target.closest('.hcard');if(c)abrirGrupo(c.dataset.g||null)};
function abrirGrupo(g){
 const antes=fonteGrupo();
 grupoAtual=g;fora=new Set();filtroCurso='';
 telaHub(false);$('#t2').hidden=!g;aba(1);renderBarra();escutarGrupo();
 if(fonteGrupo()!==antes)escutar();   // troca entre a grade principal e a de um grupo
 if(g)st('Grupo '+((infoGrupo[g]||meusGrupos[g]||{}).nome||'')+': sua grade aparece para os membros na aba Comparar.');
}
function renderBarra(){
 const g=grupoAtual,i=infoGrupo[g]||{};
 $('#gbar').hidden=false;
 $('#gnome').textContent=g?(i.nome||(meusGrupos[g]||{}).nome||'Grupo'):'Minha grade, sem grupo';
 $('#gcodw').hidden=$('#gcopiar').hidden=$('#gsair').hidden=!g;
 $('#gcod').textContent=i.codigo||'...';
 $('#gfontew').hidden=!g;$('#gfonte').value=g&&(meusGrupos[g]||{}).propria?'g':'p';
 const fg=!!fonteGrupo();
 document.body.classList.toggle('grade-grupo',fg);
 $('#ggerir').hidden=!g||i.dono!==me;
 $('#gsair').title=i.dono===me?'Você é o dono: ao sair, o grupo passa para o membro mais antigo':'Sai deste grupo. Sua grade continua na sua conta';
}
$('#gvoltar').onclick=()=>telaHub(true);
// ---------- Grade principal ou grade só deste grupo (v4.2, etapa 3) ----------
// "Minha grade principal": o grupo recebe uma cópia da grade da conta a cada gravação.
// "Grade só deste grupo": uma grade independente, com estágio, guardada na sua conta. Começa igual
// à principal e passa a ser editada só aqui. O grupo recebe a cópia dela sem o estágio (v4.2).
function fonteGrupo(){return grupoAtual&&(meusGrupos[grupoAtual]||{}).propria?grupoAtual:null}
$('#gfonte').onchange=async()=>{
 const g=grupoAtual,quer=$('#gfonte').value==='g';if(!g)return;
 $('#gfonte').value=quer?'p':'g';   // só muda de verdade depois de gravar
 if(quer){
  try{
   // v4.2: a grade própria começa igual à principal, estágio incluído, em todos os períodos.
   const b=writeBatch(db),snaps=await Promise.all(PERIODOS.map(p=>getDoc(doc(db,'usuarios',me,'periodos',p))));
   b.set(doc(db,'usuarios',me,'grupos',g),{nome:meusGrupos[g].nome,propria:true});
   PERIODOS.forEach((p,i)=>{const ms=snaps[i].exists()?(snaps[i].data()||{}).materias||[]:[];if(ms.length)b.set(doc(db,'usuarios',me,'grupos',g,'periodos',p),{materias:ms})});
   await b.commit();
   meusGrupos[g].propria=true;renderBarra();zerarHist();escutar();
   avisar('Agora este grupo tem uma grade só dele. Ela começou igual à principal, e o que você mudar aqui não muda a principal.');
  }catch(e){st('Não foi possível trocar: '+(e&&e.message||e),1)}
  return;
 }
 caixa(`<h2>Voltar a usar a grade principal?</h2>
  <p>O grupo volta a ver a sua grade principal, em todos os períodos. O que você mudou só neste grupo será substituído.</p>
  <div class="row"><button type="button" class="btn pri" id="fpok">Usar a grade principal</button><button type="button" class="btn" data-fechar>Cancelar</button></div>`);
};
document.addEventListener('click',async e=>{
 if(e.target.id!=='fpok')return;
 const g=grupoAtual;e.target.disabled=true;
 try{
  // Um lote: tira a marca de grade própria e regrava as cópias com a principal. Período vazio
  // na principal apaga a cópia do grupo, para não sobrar matéria que só existia aqui.
  const b=writeBatch(db),snaps=await Promise.all(PERIODOS.map(p=>getDoc(doc(db,'usuarios',me,'periodos',p))));
  b.set(doc(db,'usuarios',me,'grupos',g),{nome:meusGrupos[g].nome,propria:false});
  PERIODOS.forEach((p,i)=>{
   const ms=snaps[i].exists()?(snaps[i].data()||{}).materias||[]:[];
   const ref=doc(db,'grupos',g,'periodos',p,'grades',me);
   ms.length?b.set(ref,{materias:semEst(ms)}):b.delete(ref);
   b.delete(doc(db,'usuarios',me,'grupos',g,'periodos',p));   // a grade própria deixa de existir
  });
  await b.commit();
  meusGrupos[g].propria=false;fecharCaixa();renderBarra();zerarHist();escutar();
  avisar('Este grupo voltou a ver a sua grade principal.');
 }catch(err){e.target.disabled=false;st('Não foi possível trocar: '+(err&&err.message||err),1)}
});
// Comparação dentro do grupo: membros (nome e curso) + cópias das grades no período aberto.
function escutarGrupo(){
 if(pararMembros)pararMembros();pararMembros=null;membrosG={};
 escutarGradesGrupo();
 if(!grupoAtual){todos={};if(me)todos[me]=mine;return}
 pararMembros=onSnapshot(collection(db,'grupos',grupoAtual,'membros'),s=>{
  const n={};s.forEach(d=>{const x=d.data()||{};n[d.id]={nome:String(x.nome||''),curso:String(x.curso||''),entrou:tempo(x.entrou)}});
  // Se você sumiu da lista, o dono te removeu.
  if(me&&Object.keys(n).length&&!n[me])return foiRemovido(grupoAtual);
  membrosG=n;montarTodos();
  if(!$('#dlg').open||!$('#gerir'))return;renderGerir();
 },e=>{if(e&&e.code==='permission-denied')return foiRemovido(grupoAtual);st('Erro ao ler os membros do grupo: '+(e&&e.message||e),1)});
 // v4.2: nome, código e dono ao vivo, para todo mundo ver na hora quando o dono muda algo.
 if(pararInfoG)pararInfoG();
 const g=grupoAtual;
 pararInfoG=onSnapshot(doc(db,'grupos',g),s=>{
  if(!(s.exists&&s.exists()))return foiRemovido(g,true);
  const x=s.data()||{},i=infoGrupo[g]=infoGrupo[g]||{membros:[]};
  i.nome=String(x.nome||'Grupo');i.dono=x.dono;i.codigo=String(x.codigo||'');
  if(g===grupoAtual)renderBarra();
 },e=>{if(e&&e.code==='permission-denied')foiRemovido(g)});
}
function escutarGradesGrupo(){
 if(pararGradesG)pararGradesG();pararGradesG=null;gradesG={};
 if(!grupoAtual)return;
 pararGradesG=onSnapshot(collection(db,'grupos',grupoAtual,'periodos',periodo,'grades'),s=>{
  const n={};s.forEach(d=>{const x=d.data()||{};n[d.id]=Array.isArray(x.materias)?x.materias:[]});
  gradesG=n;montarTodos();
 },e=>st('Erro ao ler as grades do grupo: '+(e&&e.message||e),1));
}
// Junta membros e grades no formato que a comparação já usa (todos[id] = {nome, curso, materias}).
// A sua entra pela tela (mine), que é sempre a versão mais nova.
function montarTodos(){
 const t={};
 Object.entries(membrosG).forEach(([id,m])=>{t[id]={nome:m.nome,curso:m.curso,materias:id===me?mine.materias:(gradesG[id]||[])}});
 if(me&&grupoAtual)t[me]=mine;
 todos=t;if(!$('#v2').hidden)renderComparar();
}
// Cópia da grade de todos os períodos para um grupo (ao criar ou entrar). Lê os 20 períodos da conta.
async function copiasDaGrade(b,g){
 const snaps=await Promise.all(PERIODOS.map(p=>getDoc(doc(db,'usuarios',me,'periodos',p))));
 PERIODOS.forEach((p,i)=>{
  const ms=p===periodo?mine.materias:(snaps[i].exists()?(snaps[i].data()||{}).materias||[]:[]);
  if(ms.length)b.set(doc(db,'grupos',g,'periodos',p,'grades',me),{materias:semEst(ms)});
 });
}
$('#hcriar').onclick=async()=>{
 const nome=$('#hnome').value.trim().slice(0,40);
 if(!nome)return hMsg('Dê um nome ao grupo.',1);
 $('#hcriar').disabled=true;hMsg('Criando o grupo...');
 try{
  // Código livre: tenta de novo se, por azar, já existir um grupo com o mesmo código.
  let codigo='';for(let k=0;k<5&&!codigo;k++){const c=novoCodigo();if(!(await getDoc(doc(db,'convites',c))).exists())codigo=c}
  if(!codigo)throw new Error('não achei um código livre, tente de novo');
  const g=uid()+uid(),b=writeBatch(db),perfil={nome:mine.nome,curso:mine.curso||''};
  b.set(doc(db,'grupos',g),{nome,dono:me,codigo,criado:serverTimestamp()});
  b.set(doc(db,'convites',codigo),{grupo:g,nome});
  b.set(doc(db,'grupos',g,'membros',me),{...perfil,codigo,entrou:serverTimestamp()});
  b.set(doc(db,'usuarios',me,'grupos',g),{nome});
  await copiasDaGrade(b,g);
  emAndamento.add(g);
  try{await b.commit()}finally{emAndamento.delete(g)}
  $('#hnome').value='';meusGrupos[g]={nome};infoGrupo[g]={nome,dono:me,codigo,membros:[mine.nome]};
  abrirGrupo(g);avisar(`Grupo ${nome} criado. Mande o convite: código ${codigo}, ou o botão "Copiar convite".`);
 }catch(e){hMsg('Não foi possível criar o grupo: '+(e&&e.message||e),1)}
 $('#hcriar').disabled=false;
};
async function entrarComCodigo(cod){
 cod=String(cod||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(cod.length!==6){telaHub(true);return hMsg('O código tem 6 letras e números.',1)}
 telaHub(true);hMsg('Procurando o grupo...');
 try{
  const c=await getDoc(doc(db,'convites',cod));
  if(!c.exists())return hMsg('Não achei grupo com o código '+cod+'. Confira com quem mandou.',1);
  const{grupo:g,nome}=c.data();
  if(meusGrupos[g]){abrirGrupo(g);return avisar('Você já está no grupo '+nome+'.')}
  const b=writeBatch(db);
  b.set(doc(db,'grupos',g,'membros',me),{nome:mine.nome,curso:mine.curso||'',codigo:cod,entrou:serverTimestamp()});
  b.set(doc(db,'usuarios',me,'grupos',g),{nome:String(nome||'Grupo').slice(0,40)});
  await copiasDaGrade(b,g);
  emAndamento.add(g);
  try{await b.commit()}finally{emAndamento.delete(g)}
  meusGrupos[g]={nome};carregarInfo(g);abrirGrupo(g);
  avisar('Você entrou no grupo '+nome+'. Veja os horários na aba Comparar.');
 }catch(e){hMsg('Não foi possível entrar: '+(e&&e.message||e),1)}
}
$('#hentrar').onclick=()=>{entrarComCodigo($('#hcod').value).then(()=>{$('#hcod').value=''})};
$('#hcod').onkeydown=e=>{if(e.key==='Enter')$('#hentrar').click()};
$('#hnome').onkeydown=e=>{if(e.key==='Enter')$('#hcriar').click()};
$('#gcopiar').onclick=()=>{
 const i=infoGrupo[grupoAtual]||{};if(!i.codigo)return st('Ainda carregando o código do grupo.',1);
 const texto=`Entra no meu grupo "${i.nome}" no Gradeado: ${linkConvite(i.codigo)} (ou use o código ${i.codigo})`;
 (navigator.clipboard?navigator.clipboard.writeText(texto):Promise.reject()).then(()=>st('Convite copiado. Cole no WhatsApp do grupo.'),()=>st('Mande este convite: '+texto));
};
// Sair do grupo: segundo clique confirma. Apaga o membro, a entrada na sua lista e as cópias.
let sairT=null;
$('#gsair').onclick=async()=>{
 const g=grupoAtual,i=infoGrupo[g]||{};if(!g)return;
 // Dono: se tem mais gente, o grupo passa para o membro mais antigo. Sozinho, sair apaga o grupo.
 if(i.dono===me){
  const prox=maisAntigo();
  if(!prox)return caixa(`<h2>Sair e apagar o grupo?</h2><p>Você é o único membro de ${esc(i.nome||'')}. Sair apaga o grupo, e o código de convite para de funcionar.</p>
   <div class="row"><button type="button" class="btn del" id="gapok">Sair e apagar o grupo</button><button type="button" class="btn" data-fechar>Cancelar</button></div>`);
  return caixa(`<h2>Sair do grupo?</h2><p>Você é o dono. Ao sair, <b>${esc(membrosG[prox].nome||'')}</b>, o membro mais antigo, vira dono de ${esc(i.nome||'')}.</p>
   <p class="dica">Para escolher outra pessoa, use "Gerenciar grupo" e "Tornar dono" antes de sair.</p>
   <div class="row"><button type="button" class="btn del" id="gsdok">Sair e passar o grupo</button><button type="button" class="btn" data-fechar>Cancelar</button></div>`);
 }
 const bt=$('#gsair');
 if(!sairT){bt.textContent='Confirmar: sair do grupo';bt.classList.add('del');sairT=setTimeout(()=>{sairT=null;bt.textContent='Sair do grupo';bt.classList.remove('del')},4000);return}
 clearTimeout(sairT);sairT=null;bt.textContent='Sair do grupo';bt.classList.remove('del');
 try{
  const b=writeBatch(db);
  b.delete(doc(db,'grupos',g,'membros',me));b.delete(doc(db,'usuarios',me,'grupos',g));
  PERIODOS.forEach(p=>{b.delete(doc(db,'grupos',g,'periodos',p,'grades',me));b.delete(doc(db,'usuarios',me,'grupos',g,'periodos',p))});
  await b.commit();
  const eraPropria=!!(meusGrupos[g]||{}).propria;
  delete meusGrupos[g];delete infoGrupo[g];grupoAtual=null;escutarGrupo();if(eraPropria)escutar();telaHub(true);
  st('Você saiu do grupo '+(i.nome||'')+'. Sua grade continua na sua conta.');
 }catch(e){st('Não foi possível sair: '+(e&&e.message||e),1)}
};

// ---------- Dono do grupo (v4.2, etapa 4) ----------
// Renomear, trocar o código, tornar outra pessoa dono, remover membros e apagar o grupo.
// Regra decidida pelo Ricardo: o dono pode passar o grupo antes de sair; se sair sem passar,
// o membro mais antigo (pela data de entrada) vira dono. Sozinho, sair apaga o grupo.
const maisAntigo=()=>Object.entries(membrosG).filter(([id])=>id!==me).sort((a,b)=>a[1].entrou-b[1].entrou).map(([id])=>id)[0]||null;
// Removido pelo dono (ou grupo apagado): tira o grupo da sua lista e volta ao hub.
async function foiRemovido(g,apagado){
 if(!meusGrupos[g]||emAndamento.has(g))return;
 const nome=(infoGrupo[g]||meusGrupos[g]||{}).nome||'';
 const b=writeBatch(db);b.delete(doc(db,'usuarios',me,'grupos',g));PERIODOS.forEach(p=>b.delete(doc(db,'usuarios',me,'grupos',g,'periodos',p)));
 try{await b.commit()}catch{}
 const eraPropria=g===grupoAtual&&!!(meusGrupos[g]||{}).propria;
 delete meusGrupos[g];delete infoGrupo[g];
 if(g===grupoAtual){grupoAtual=null;if(pararInfoG)pararInfoG();pararInfoG=null;escutarGrupo();if(eraPropria)escutar();telaHub(true)}else renderHub();
 st(apagado?`O grupo ${nome} foi apagado pelo dono.`:`Você não faz mais parte do grupo ${nome}.`,1);
}
// Confere, ao falhar uma gravação, se algum grupo deixou de aceitar você. Devolve true se limpou algum.
async function verificarGrupos(){
 let limpou=false;
 for(const g of Object.keys(meusGrupos)){
  try{const s=await getDoc(doc(db,'grupos',g));if(!s.exists()){await foiRemovido(g,true);limpou=true}}
  catch(e){if(e&&e.code==='permission-denied'){await foiRemovido(g);limpou=true}}
 }
 return limpou;
}
$('#ggerir').onclick=()=>{caixa('<div id="gerir"></div>');renderGerir()};
function renderGerir(){
 const g=grupoAtual,i=infoGrupo[g]||{},box=$('#gerir');if(!box||!g)return;
 const lista=Object.entries(membrosG).sort((a,b)=>a[1].entrou-b[1].entrou);
 box.innerHTML=`<h2>Gerenciar grupo</h2>
  <label>Nome do grupo<input type="text" id="gnnome" maxlength="40" value="${esc(i.nome||'')}"></label>
  <div class="row"><button type="button" class="btn" id="gnok">Salvar nome</button></div>
  <h3>Código de convite</h3>
  <p class="dica">Código atual: <code>${esc(i.codigo||'')}</code>. Gerar um novo faz o link e o código antigos pararem de funcionar. Quem já está no grupo continua.</p>
  <div class="row"><button type="button" class="btn" id="gcnovo">Gerar código novo</button></div>
  <h3>Membros (${lista.length})</h3>
  <ul class="gmem">${lista.map(([id,m])=>`<li><span>${esc(m.nome||'Sem nome')}${id===me?' (você)':''}${id===i.dono?' <b class="tag">dono</b>':''}</span>
   ${id===me?'':`<span class="row"><button type="button" class="btn" data-dono="${esc(id)}">Tornar dono</button><button type="button" class="btn gsair" data-rem="${esc(id)}">Remover</button></span>`}</li>`).join('')}</ul>
  <p class="dica imsg" id="gmsg" aria-live="polite"></p>
  <div class="row"><button type="button" class="btn gsair" id="gapagar">Apagar grupo</button><button type="button" class="btn" data-fechar>Fechar</button></div>`;
}
// v4.2: Enter no campo do nome do grupo salva, como o botão "Salvar nome".
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='gnnome'){e.preventDefault();$('#gnok').click()}});
const gMsg=(t,erro)=>{const m=$('#gmsg');if(m){m.textContent=t;m.classList.toggle('erro',!!erro)}st(t,erro)};
// Segundo clique confirma, no próprio botão (o texto muda por 4 s).
function confirma(bt,texto){
 if(bt.dataset.ok)return true;
 const orig=bt.textContent;bt.dataset.ok='1';bt.textContent=texto;bt.classList.add('del');
 setTimeout(()=>{if(bt.isConnected){delete bt.dataset.ok;bt.textContent=orig;bt.classList.remove('del')}},4000);
 return false;
}
document.addEventListener('click',async e=>{
 const t=e.target,g=grupoAtual,i=infoGrupo[g]||{};
 if(!t.closest||!t.closest('#dlg')||!g)return;
 try{
  if(t.id==='gnok'){
   const nome=$('#gnnome').value.trim().slice(0,40);if(!nome)return gMsg('O nome não pode ficar vazio.',1);
   const b=writeBatch(db);
   b.update(doc(db,'grupos',g),{nome});b.update(doc(db,'convites',i.codigo),{nome});
   b.set(doc(db,'usuarios',me,'grupos',g),{nome,...(meusGrupos[g].propria?{propria:true}:{})});
   await b.commit();meusGrupos[g].nome=nome;i.nome=nome;renderBarra();gMsg('Nome do grupo salvo.');
  }else if(t.id==='gcnovo'){
   if(!confirma(t,'Confirmar: o código antigo para de funcionar'))return;
   let c='';for(let k=0;k<5&&!c;k++){const x=novoCodigo();if(!(await getDoc(doc(db,'convites',x))).exists())c=x}
   if(!c)return gMsg('Não achei um código livre, tente de novo.',1);
   const b=writeBatch(db);
   b.update(doc(db,'grupos',g),{codigo:c});b.set(doc(db,'convites',c),{grupo:g,nome:i.nome||''});b.delete(doc(db,'convites',i.codigo));
   await b.commit();i.codigo=c;renderGerir();renderBarra();gMsg('Código novo: '+c+'. Mande o convite de novo para quem ainda vai entrar.');
  }else if(t.dataset.dono){
   const u=t.dataset.dono,nomeU=(membrosG[u]||{}).nome||'';if(!confirma(t,'Confirmar: passar o grupo'))return;
   await setDoc(doc(db,'grupos',g),{nome:i.nome,dono:u,codigo:i.codigo,criado:(await getDoc(doc(db,'grupos',g))).data().criado});
   fecharCaixa();st(nomeU+' agora é dono do grupo. Você continua como membro.');
  }else if(t.dataset.rem){
   const u=t.dataset.rem,nomeU=(membrosG[u]||{}).nome||'';if(!confirma(t,'Confirmar: remover'))return;
   const b=writeBatch(db);b.delete(doc(db,'grupos',g,'membros',u));PERIODOS.forEach(p=>b.delete(doc(db,'grupos',g,'periodos',p,'grades',u)));
   await b.commit();gMsg(nomeU+' foi removido do grupo.');
  }else if(t.id==='gapagar'||t.id==='gapok'){
   if(t.id==='gapagar'&&!confirma(t,'Confirmar: apagar o grupo para todos'))return;
   await apagarGrupo(g);
  }else if(t.id==='gsdok'){
   const prox=maisAntigo();if(!prox)return;
   const nomeNovo=(membrosG[prox]||{}).nome||'',nomeG=i.nome||'';   // antes do lote: depois a lista muda
   const s=await getDoc(doc(db,'grupos',g)),b=writeBatch(db);
   b.set(doc(db,'grupos',g),{...s.data(),dono:prox});
   b.delete(doc(db,'grupos',g,'membros',me));b.delete(doc(db,'usuarios',me,'grupos',g));
   PERIODOS.forEach(p=>{b.delete(doc(db,'grupos',g,'periodos',p,'grades',me));b.delete(doc(db,'usuarios',me,'grupos',g,'periodos',p))});
   await b.commit();
   sairLocal(g);st(`Você saiu de ${nomeG}. ${nomeNovo} agora é dono do grupo.`);
  }
 }catch(err){gMsg('Não deu certo: '+(err&&err.message||err),1)}
});
// Apagar o grupo: apaga a grade de cada membro em cada período, os membros, o convite e o grupo,
// num lote (até 500 gravações, que dá para grupos de cerca de 20 pessoas com todos os períodos).
async function apagarGrupo(g){
 const i=infoGrupo[g]||{},b=writeBatch(db);
 const grades=await Promise.all(PERIODOS.map(p=>getDocs(collection(db,'grupos',g,'periodos',p,'grades'))));
 grades.forEach((s,k)=>s.forEach(d=>b.delete(doc(db,'grupos',g,'periodos',PERIODOS[k],'grades',d.id))));
 Object.keys(membrosG).forEach(u=>b.delete(doc(db,'grupos',g,'membros',u)));b.delete(doc(db,'grupos',g,'membros',me));
 if(i.codigo)b.delete(doc(db,'convites',i.codigo));
 b.delete(doc(db,'grupos',g));
 b.delete(doc(db,'usuarios',me,'grupos',g));PERIODOS.forEach(p=>b.delete(doc(db,'usuarios',me,'grupos',g,'periodos',p)));
 await b.commit();
 sairLocal(g);st('O grupo '+(i.nome||'')+' foi apagado.');
}
// Depois de sair ou apagar: tira o grupo da tela e volta ao hub.
function sairLocal(g){
 const eraPropria=!!(meusGrupos[g]||{}).propria;
 delete meusGrupos[g];delete infoGrupo[g];
 if(pararInfoG)pararInfoG();pararInfoG=null;
 grupoAtual=null;escutarGrupo();if(eraPropria)escutar();fecharCaixa();telaHub(true);
}

// ---------- Novidades, Como usar e Sugestões (v4.2) ----------
// Novidades: lê as notas de versão direto do README do repositório, a mesma lista que já é
// mantida a cada versão, para não ter dois lugares para atualizar. O oficial lê da branch main,
// o teste da branch teste. O raw.githubusercontent.com permite essa leitura de outros sites.
const VERSAO=($('.ver')||{}).textContent||'';
// v4.4: cada versão do README pode ter um bloco "#### Para o usuário", em linguagem simples, e um
// "#### Mudanças", técnico. O popup e o menu mostram o bloco do usuário quando ele existe; as
// versões antigas, sem esse bloco, aparecem no menu com a lista técnica, como antes.
async function lerNotas(){
 const r=await fetch(`https://raw.githubusercontent.com/RicardoAmaralRei/Gradeado/${OFICIAL?'main':'teste'}/README.md`,{cache:'no-cache'});
 if(!r.ok)throw new Error('README não encontrado ('+r.status+')');
 const t=await r.text(),i=t.indexOf('## Notas de versão');
 if(i<0)throw new Error('seção de notas não encontrada');
 const fim=t.indexOf('\n## ',i+5),sec=t.slice(i,fim<0?undefined:fim);
 // Da mais nova para a mais antiga, como no README. Itens são as linhas que começam com "- ".
 return sec.split('\n### ').slice(1).map(b=>{
  const[cab,...l]=b.split('\n'),itens=x=>x.filter(y=>y.startsWith('- ')).map(y=>y.slice(2));
  const iu=l.findIndex(x=>/^#### Para o usu/i.test(x));
  const usuario=iu<0?[]:itens(l.slice(iu+1,(k=>k<0?undefined:iu+1+k)(l.slice(iu+1).findIndex(x=>x.startsWith('#### ')))));
  return{versao:cab.replace(/\(.*\)/,'').trim(),usuario,tudo:itens(l)};
 });
}
const mdNota=x=>esc(x).replace(/`([^`]+)`/g,'<code>$1</code>');
const listaNota=b=>`<h3>${mdNota(b.versao)}</h3><ul>${(b.usuario.length?b.usuario:b.tudo).map(x=>'<li>'+mdNota(x)+'</li>').join('')}</ul>`;
async function abrirNovidades(){
 caixa('<h2>Novidades</h2><p class="dica">Carregando...</p>');
 try{
  const html=(await lerNotas()).slice(0,6).map(listaNota).join('');
  caixa(`<h2>Novidades</h2><div class="novs">${html}</div><p class="dica">Você está na ${esc(VERSAO)}. <a href="https://github.com/RicardoAmaralRei/Gradeado#notas-de-versão" target="_blank" rel="noopener">Ver todas as versões</a></p><div class="row"><button type="button" class="btn" data-fechar>Fechar</button></div>`);
 }catch(e){caixa(`<h2>Novidades</h2><p class="dica erro">Não consegui carregar as notas: ${esc(e.message||e)}</p><div class="row"><button type="button" class="btn" data-fechar>Fechar</button></div>`)}
}
// ---------- Tutorial de boas-vindas (v4.7) ----------
// Cinco passos curtos, um por tela, para quem entra pela primeira vez. Abre sozinho no primeiro login
// de uma conta nova (perfil ainda sem nome salvo), por cima do hub, e de novo pelo menu, em Tutorial.
// Não guarda nada no banco: quem fecha antes de salvar o perfil vê de novo no próximo login, o que
// é aceitável para um tutorial. O último passo lembra onde rever.
const PASSOS=[
 ['Boas-vindas ao Gradeado','O Gradeado é para você e seus amigos montarem a grade do período e verem onde os horários batem. São quatro passos rápidos.'],
 ['Monte a sua grade','Na aba <b>Minha grade</b>, digite o nome ou o código da matéria (ex.: EEL170) e escolha uma sugestão. Os horários do SIGA vêm junto. Antes de salvar, a matéria aparece tracejada na grade: Enter salva e Esc descarta.'],
 ['Compare com os amigos','Em <b>Meus grupos</b>, crie um grupo e mande o convite, ou entre com o código que recebeu. Dentro do grupo, a aba <b>Comparar</b> mostra os horários em comum.'],
 ['Acompanhe o seu curso','Na aba <b>Fluxograma</b>, escolha o seu curso e importe o histórico do SIGA em PDF para ver o que já fez, o que está liberado e o que falta. O fluxograma e o estágio só você vê.'],
 ['Não é da UFRJ?','Escolha <b>Sem instituição</b> no campo Instituição da Minha grade. O site fica só com a grade e os grupos, sem sugerir disciplinas da UFRJ.<br><br>Para rever este tutorial, abra o menu e clique em <b>Tutorial</b>.'],
];
function tutorial(i){
 const [tit,txt]=PASSOS[i],ult=i===PASSOS.length-1;
 const pontos=PASSOS.map((_,k)=>`<span class="tdot${k===i?' on':''}"></span>`).join('');
 const html=`<div class="tut" data-passo="${i}"><p class="tnum">Passo ${i+1} de ${PASSOS.length}</p><h2>${tit}</h2><p>${txt}</p>
  <div class="tpontos" aria-hidden="true">${pontos}</div>
  <div class="row"><button type="button" class="btn pri" data-tut="${ult?'fim':i+1}">${ult?'Começar':'Próximo'}</button>${i?`<button type="button" class="btn" data-tut="${i-1}">Voltar</button>`:''}${ult?'':'<button type="button" class="btn ghost" data-tut="fim">Pular</button>'}</div></div>`;
 // Entre passos só troca o conteúdo: a janela já está aberta, e reabrir faria a tela piscar.
 if($('#dlg').open&&$('#dlgc .tut'))$('#dlgc').innerHTML=html;else caixa(html);
 $('#dlgc [data-tut]').focus();
}
$('#dlgc').addEventListener('click',e=>{
 const b=e.target.closest('[data-tut]');if(!b)return;
 b.dataset.tut==='fim'?fecharCaixa():tutorial(+b.dataset.tut);
});
// Setas do teclado também passam os passos.
$('#dlg').addEventListener('keydown',e=>{
 const t=$('#dlgc .tut');if(!t||(e.key!=='ArrowRight'&&e.key!=='ArrowLeft'))return;
 const i=+t.dataset.passo+(e.key==='ArrowRight'?1:-1);
 if(i>=0&&i<PASSOS.length){e.preventDefault();tutorial(i)}
});
function abrirAjuda(){
 caixa(`<h2>Como usar</h2><ol class="ajuda">
  <li><b>Escolha o período</b> no topo. Cada período tem a sua grade.</li>
  <li><b>Adicione matérias</b> digitando o nome ou o código (ex.: EEL170) e escolhendo uma sugestão do SIGA. Os horários vêm junto.</li>
  <li><b>Ajuste na grade:</b> arraste uma aula para mudar o horário, puxe a borda para mudar a duração e clique para editar. Ctrl+C e Ctrl+V copiam uma aula, Ctrl+Z desfaz.</li>
  <li><b>Créditos e estágio:</b> abaixo da grade aparece quanto você está puxando. Se estagia, escolha a carga: acima de 20h ela reduz o limite.</li>
  <li><b>Fluxograma:</b> escolha o seu currículo ou importe o histórico em PDF do SIGA. Clique numa disciplina para ver o que ela exige e o que libera.</li>
  <li><b>Agenda:</b> no menu, "Exportar para agenda" gera um arquivo para o Google Agenda ou o calendário do celular.</li>
  <li><b>Grupos:</b> em "Meus grupos", crie um grupo e mande o convite, ou entre com o código que recebeu. Dentro do grupo, a aba Comparar mostra onde os horários batem.</li>
  <li><b>Chegou no meio do período?</b> Em breve, "Importar grade atual" no menu vai montar a sua grade a partir de um PDF do SIGA.</li>
 </ol><p class="dica">O estágio e o fluxograma nunca aparecem para o grupo.</p><div class="row"><button type="button" class="btn" data-fechar>Fechar</button></div>`);
}
// Sugestões e erros vão para a coleção "sugestoes" do Firestore, que só aceita criar (ninguém
// lê nem apaga pelo site). O Ricardo lê no console do Firebase, sem expor o e-mail dele no site.
function abrirSugestao(){
 caixa(`<h2>Enviar sugestão ou erro</h2>
  <div class="row tipos"><label><input type="radio" name="stipo" value="sugestao" checked> Sugestão</label><label><input type="radio" name="stipo" value="erro"> Erro</label></div>
  <label>O que você quer contar?<textarea id="stexto" maxlength="2000" rows="6" placeholder="Se for um erro, diga o que você fez e o que apareceu"></textarea></label>
  <p class="dica imsg" id="smsg" aria-live="polite"></p>
  <div class="row"><button type="button" class="btn pri" id="sok">Enviar</button><button type="button" class="btn" data-fechar>Cancelar</button></div>`);
 $('#stexto').focus();
}
document.addEventListener('click',async e=>{
 if(e.target.id!=='sok')return;
 const texto=$('#stexto').value.trim(),tipo=(document.querySelector('input[name=stipo]:checked')||{}).value||'sugestao';
 const msg=(t,erro)=>{$('#smsg').textContent=t;$('#smsg').classList.toggle('erro',!!erro)};
 if(texto.length<5)return msg('Escreva um pouco mais.',1);
 e.target.disabled=true;
 try{
  await addDoc(collection(db,'sugestoes'),{tipo,texto,uid:me,nome:mine.nome,versao:VERSAO,quando:serverTimestamp(),navegador:navigator.userAgent.slice(0,200)});
  fecharCaixa();st('Obrigado! Sua mensagem foi enviada.');
 }catch(err){e.target.disabled=false;msg('Não foi possível enviar: '+(err&&err.message||err),1)}
});

// ---------- Importar grade atual (v4.2) ----------
// Para quem chega no meio do período: um PDF do SIGA monta a grade do período atual na aba
// Minha grade. Por enquanto só o botão existe; a leitura do PDF entra quando o Ricardo mandar
// um exemplo do documento.
function abrirGradeAtual(){
 caixa(`<h2>Importar grade atual</h2>
  <p>Envie o PDF do SIGA com as disciplinas em que você está inscrito, e o site monta a sua grade deste período.</p>
  <p class="dica">Em breve. Essa opção ainda está sendo preparada.</p>
  <div class="row"><button type="button" class="btn pri" disabled title="Ainda não disponível">Escolher PDF</button><button type="button" class="btn" data-fechar>Fechar</button></div>`);
}

function iniciar(){
 abrirForm();renderMinha();
 const app=initializeApp(firebaseConfig);
 db=getFirestore(app);
 if(CONTA)return iniciarConta(app);
 let nomeSalvo='';try{nomeSalvo=localStorage.getItem('grade-nome')||''}catch{}
 $('#nome').value=nomeSalvo;
 escutar();
}
iniciar();
}
