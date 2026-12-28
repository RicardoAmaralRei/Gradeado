// Testes das regras do Firestore (firestore.rules), rodados pela Action antes de publicar.
// Usa o emulador do Firestore: nada aqui toca nos projetos reais. Se algum teste falhar,
// a Action para e as regras não são publicadas.
//
// Rodar à mão (precisa de Java):
//   npx firebase emulators:exec --only firestore --project demo-gradeado "node tools/testar-regras.mjs"

import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// ---------- Ambiente ----------
// O projeto "demo-..." faz o emulador funcionar sem nenhuma credencial.
const env = await initializeTestEnvironment({
  projectId: 'demo-gradeado',
  firestore: { rules: readFileSync('firestore.rules', 'utf8') },
});
const ana = env.authenticatedContext('ana').firestore();
const bia = env.authenticatedContext('bia').firestore();
const anon = env.unauthenticatedContext().firestore();

let falhas = 0;
async function teste(nome, fn) {
  try { await fn(); console.log('ok   ' + nome); }
  catch (e) { falhas++; console.log('FALHA ' + nome + '\n      ' + (e && e.message || e)); }
}

// ---------- Conta ----------
await teste('dono grava e lê o próprio perfil', async () => {
  await assertSucceeds(setDoc(doc(ana, 'usuarios/ana'), { nome: 'Ana', curso: '' }));
  await assertSucceeds(getDoc(doc(ana, 'usuarios/ana')));
});
await teste('novidades: só o dono grava a versão vista, só com o campo visto', async () => {
  await assertSucceeds(setDoc(doc(ana, 'usuarios/ana/config/novidades'), { visto: 'v4.4 alpha' }));
  await assertSucceeds(getDoc(doc(ana, 'usuarios/ana/config/novidades')));
  await assertFails(getDoc(doc(bia, 'usuarios/ana/config/novidades')));
  await assertFails(setDoc(doc(bia, 'usuarios/ana/config/novidades'), { visto: 'v4.4 alpha' }));
  await assertFails(setDoc(doc(ana, 'usuarios/ana/config/novidades'), { visto: 'v4.4 alpha', x: 1 }));
  await assertFails(setDoc(doc(ana, 'usuarios/ana/config/outro'), { visto: 'v4.4 alpha' }));
});
await teste('outra conta não lê o perfil', () => assertFails(getDoc(doc(bia, 'usuarios/ana'))));
await teste('sem login não lê o perfil', () => assertFails(getDoc(doc(anon, 'usuarios/ana'))));
await teste('perfil não aceita campo estranho', () => assertFails(setDoc(doc(ana, 'usuarios/ana'), { nome: 'Ana', curso: '', x: 1 })));
await teste('grade do período: só matérias', async () => {
  await assertSucceeds(setDoc(doc(ana, 'usuarios/ana/periodos/2027.1'), { materias: [] }));
  await assertFails(setDoc(doc(ana, 'usuarios/ana/periodos/2027.1'), { materias: [], nome: 'x' }));
  await assertFails(setDoc(doc(bia, 'usuarios/ana/periodos/2027.1'), { materias: [] }));
});

// ---------- Criar grupo ----------
// Igual ao site: grupo, convite, membro (o dono), a lista de grupos do dono e a cópia da grade.
function criarGrupo(db, gid, codigo, uidDono) {
  const b = writeBatch(db);
  b.set(doc(db, 'grupos', gid), { nome: 'Turma', dono: uidDono, codigo, criado: serverTimestamp() });
  b.set(doc(db, 'convites', codigo), { grupo: gid, nome: 'Turma' });
  b.set(doc(db, 'grupos', gid, 'membros', uidDono), { nome: 'Ana', curso: '', codigo, entrou: serverTimestamp() });
  b.set(doc(db, 'usuarios', uidDono, 'grupos', gid), { nome: 'Turma' });
  b.set(doc(db, 'grupos', gid, 'periodos', '2027.1', 'grades', uidDono), { materias: [{ nome: 'Calc' }] });
  return b.commit();
}
await teste('criar grupo num lote só', () => assertSucceeds(criarGrupo(ana, 'g1', 'ABC234', 'ana')));
await teste('não cria grupo em nome de outra pessoa', () => assertFails(criarGrupo(ana, 'g2', 'DEF567', 'bia')));
await teste('código de convite tem 6 caracteres', async () => {
  const b = writeBatch(ana);
  b.set(doc(ana, 'grupos', 'g3'), { nome: 'X', dono: 'ana', codigo: 'AB', criado: serverTimestamp() });
  await assertFails(b.commit());
});
await teste('ninguém lista os convites', () => assertFails(getDocs(collection(bia, 'convites'))));
await teste('quem tem conta lê um convite pelo código', () => assertSucceeds(getDoc(doc(bia, 'convites/ABC234'))));
await teste('sem login não lê convite', () => assertFails(getDoc(doc(anon, 'convites/ABC234'))));

// ---------- Antes de entrar ----------
await teste('quem não é membro não lê o grupo', () => assertFails(getDoc(doc(bia, 'grupos/g1'))));
await teste('quem não é membro não lê as grades', () => assertFails(getDocs(collection(bia, 'grupos/g1/periodos/2027.1/grades'))));
await teste('não entra com código errado', () =>
  assertFails(setDoc(doc(bia, 'grupos/g1/membros/bia'), { nome: 'Bia', curso: '', codigo: 'ZZZ999', entrou: serverTimestamp() })));
await teste('não grava grade no grupo sem ser membro', () =>
  assertFails(setDoc(doc(bia, 'grupos/g1/periodos/2027.1/grades/bia'), { materias: [] })));

// ---------- Entrar com o código ----------
await teste('entra com o código certo, junto com a cópia da grade', async () => {
  const b = writeBatch(bia);
  b.set(doc(bia, 'grupos/g1/membros/bia'), { nome: 'Bia', curso: '', codigo: 'ABC234', entrou: serverTimestamp() });
  b.set(doc(bia, 'usuarios/bia/grupos/g1'), { nome: 'Turma' });
  b.set(doc(bia, 'grupos/g1/periodos/2027.1/grades/bia'), { materias: [] });
  await assertSucceeds(b.commit());
});
await teste('marca grade só deste grupo na própria lista', async () => {
  await assertSucceeds(setDoc(doc(bia, 'usuarios/bia/grupos/g1'), { nome: 'Turma', propria: true }));
  await assertFails(setDoc(doc(bia, 'usuarios/bia/grupos/g1'), { nome: 'Turma', propria: 'sim' }));
  await assertFails(setDoc(doc(ana, 'usuarios/bia/grupos/g1'), { nome: 'Turma', propria: true }));
});
await teste('grade só do grupo, com estágio, fica na conta e só o dono lê', async () => {
  await assertSucceeds(setDoc(doc(bia, 'usuarios/bia/grupos/g1/periodos/2027.1'), { materias: [{ nome: 'Estágio', est: true }] }));
  await assertFails(getDoc(doc(ana, 'usuarios/bia/grupos/g1/periodos/2027.1')));
  await assertFails(setDoc(doc(bia, 'usuarios/bia/grupos/g1/periodos/2027.1'), { materias: [], x: 1 }));
});
await teste('membro lê o grupo, os membros e as grades', async () => {
  await assertSucceeds(getDoc(doc(bia, 'grupos/g1')));
  await assertSucceeds(getDocs(collection(bia, 'grupos/g1/membros')));
  await assertSucceeds(getDocs(collection(bia, 'grupos/g1/periodos/2027.1/grades')));
});
await teste('membro não grava a grade de outro membro', () =>
  assertFails(setDoc(doc(bia, 'grupos/g1/periodos/2027.1/grades/ana'), { materias: [] })));
await teste('membro não muda o grupo', () =>
  assertFails(setDoc(doc(bia, 'grupos/g1'), { nome: 'Outro', dono: 'bia', codigo: 'ABC234', criado: serverTimestamp() })));
await teste('membro atualiza o próprio nome no grupo', async () => {
  const s = await getDoc(doc(bia, 'grupos/g1/membros/bia'));
  await assertSucceeds(setDoc(doc(bia, 'grupos/g1/membros/bia'), { ...s.data(), nome: 'Beatriz' }));
});
await teste('o dono não sai sem passar o grupo', () => assertFails(deleteDoc(doc(ana, 'grupos/g1/membros/ana'))));
await teste('membro sai do grupo e leva a própria cópia', async () => {
  const b = writeBatch(bia);
  b.delete(doc(bia, 'grupos/g1/membros/bia'));
  b.delete(doc(bia, 'usuarios/bia/grupos/g1'));
  b.delete(doc(bia, 'grupos/g1/periodos/2027.1/grades/bia'));
  await assertSucceeds(b.commit());
});
await teste('quem saiu não lê mais o grupo', () => assertFails(getDoc(doc(bia, 'grupos/g1'))));

// ---------- Modo antigo e sugestões ----------
await teste('links antigos continuam lendo e gravando', async () => {
  await assertSucceeds(setDoc(doc(anon, 'turmas/t1/grades/ricardo'), { nome: 'Ricardo', curso: '', materias: [] }));
  await assertSucceeds(getDoc(doc(anon, 'turmas/t1/grades/ricardo')));
});
await teste('sugestão: quem tem conta envia, ninguém lê', async () => {
  await assertSucceeds(addDoc(collection(ana, 'sugestoes'), { tipo: 'erro', texto: 'Teste', uid: 'ana', nome: 'Ana', versao: 'v4.2 alpha', quando: serverTimestamp(), navegador: 'x' }));
  await assertFails(getDocs(collection(ana, 'sugestoes')));
  await assertFails(addDoc(collection(anon, 'sugestoes'), { tipo: 'erro', texto: 'Teste', uid: 'x', nome: 'X', versao: 'v4.2', quando: serverTimestamp(), navegador: 'x' }));
});

// ---------- Etapa 4: dono gerencia o grupo ----------
const cris = env.authenticatedContext('cris').firestore();
async function entrar(db, u, gid, codigo) {
  const b = writeBatch(db);
  b.set(doc(db, `grupos/${gid}/membros/${u}`), { nome: u, curso: '', codigo, entrou: serverTimestamp() });
  b.set(doc(db, `grupos/${gid}/periodos/2027.1/grades/${u}`), { materias: [] });
  return b.commit();
}
await teste('prepara grupo g5 com três pessoas', async () => {
  await assertSucceeds(criarGrupo(ana, 'g5', 'GGG555', 'ana'));
  await assertSucceeds(entrar(bia, 'bia', 'g5', 'GGG555'));
  await assertSucceeds(entrar(cris, 'cris', 'g5', 'GGG555'));
});
async function trocarCodigo(db, novo, antigo) {
  const s = await getDoc(doc(db, 'grupos/g5'));
  const b = writeBatch(db);
  b.set(doc(db, 'grupos/g5'), { ...s.data(), nome: 'Turma nova', codigo: novo });
  b.set(doc(db, 'convites', novo), { grupo: 'g5', nome: 'Turma nova' });
  b.delete(doc(db, 'convites', antigo));
  return b.commit();
}
await teste('membro não renomeia nem troca o código', () => assertFails(trocarCodigo(bia, 'BBB222', 'GGG555')));
await teste('dono renomeia e troca o código', () => assertSucceeds(trocarCodigo(ana, 'HHH666', 'GGG555')));
await teste('código antigo não serve mais', async () => {
  // O convite antigo foi apagado na troca: quem tenta o código antigo não acha grupo.
  const s = await getDoc(doc(cris, 'convites/GGG555'));
  if (s.exists()) throw new Error('o convite antigo ainda existe');
  const davi = env.authenticatedContext('davi').firestore();
  await assertFails(setDoc(doc(davi, 'grupos/g5/membros/davi'), { nome: 'Davi', curso: '', codigo: 'GGG555', entrou: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(davi, 'grupos/g5/membros/davi'), { nome: 'Davi', curso: '', codigo: 'HHH666', entrou: serverTimestamp() }));
});
await teste('trocar o código exige criar o convite novo junto', async () => {
  const s = await getDoc(doc(ana, 'grupos/g5'));
  await assertFails(setDoc(doc(ana, 'grupos/g5'), { ...s.data(), codigo: 'JJJ777' }));
});
await teste('membro antigo atualiza o nome depois da troca de código', async () => {
  const s = await getDoc(doc(bia, 'grupos/g5/membros/bia'));
  await assertSucceeds(setDoc(doc(bia, 'grupos/g5/membros/bia'), { ...s.data(), nome: 'Bia B' }));
});
await teste('membro não remove outro membro', () => assertFails(deleteDoc(doc(bia, 'grupos/g5/membros/cris'))));
await teste('dono remove membro e a cópia da grade dele', async () => {
  const b = writeBatch(ana);
  b.delete(doc(ana, 'grupos/g5/membros/cris'));
  b.delete(doc(ana, 'grupos/g5/periodos/2027.1/grades/cris'));
  await assertSucceeds(b.commit());
  await assertFails(getDoc(doc(cris, 'grupos/g5')));
});
await teste('não passa o grupo para quem não é membro', async () => {
  const s = await getDoc(doc(ana, 'grupos/g5'));
  await assertFails(setDoc(doc(ana, 'grupos/g5'), { ...s.data(), dono: 'cris' }));
});
await teste('dono sai passando o grupo no mesmo lote', async () => {
  const s = await getDoc(doc(ana, 'grupos/g5'));
  const b = writeBatch(ana);
  b.set(doc(ana, 'grupos/g5'), { ...s.data(), dono: 'bia' });
  b.delete(doc(ana, 'grupos/g5/membros/ana'));
  b.delete(doc(ana, 'grupos/g5/periodos/2027.1/grades/ana'));
  await assertSucceeds(b.commit());
  const d = await getDoc(doc(bia, 'grupos/g5'));
  if (d.data().dono !== 'bia') throw new Error('dono não mudou');
});
await teste('dono apaga o grupo inteiro', async () => {
  const b = writeBatch(bia);
  b.delete(doc(bia, 'grupos/g5/periodos/2027.1/grades/bia'));
  b.delete(doc(bia, 'grupos/g5/membros/bia'));
  b.delete(doc(bia, 'convites/HHH666'));
  b.delete(doc(bia, 'grupos/g5'));
  await assertSucceeds(b.commit());
});
await teste('quem não é dono não apaga o grupo', () => assertFails(deleteDoc(doc(bia, 'grupos/g1'))));

await env.cleanup();
console.log(falhas ? `\n${falhas} teste(s) falharam` : '\nTodas as regras passaram nos testes');
process.exit(falhas ? 1 : 0);
