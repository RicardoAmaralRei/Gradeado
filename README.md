<p align="center">
  <img src="icon.svg" alt="Ícone do Gradeado" width="96">
</p>

<h1 align="center">Gradeado</h1>

<p align="center">
  Monte sua grade de horários da faculdade e descubra, junto com os amigos, onde os horários batem.
</p>

<p align="center">
  <a href="https://ricardoamaralrei.github.io/Gradeado/">ricardoamaralrei.github.io/Gradeado</a>
</p>

![Aba Minha grade](docs/minha-grade.png)

## O que é

O Gradeado é um site simples para uma turma de amigos colocar as matérias do período e comparar as grades lado a lado. Ele mostra quais aulas vocês fazem juntos e em quais horários todos estão livres. Não precisa criar conta: cada pessoa entra com o próprio nome e as grades ficam salvas na nuvem, visíveis na hora para todo mundo da turma.

## Funcionalidades

**Minha grade**

- Grade semanal de domingo a sábado, das 06h às 23h, no mesmo formato da tela de inscrição do SIGA.
- Cada matéria tem nome, código, professor (opcional), cor e quantos horários forem necessários.
- Sugestões ao digitar o nome ou o código da matéria, a partir das matérias dos amigos e do catálogo do SIGA (turmas, professores e horários).
- Arrastar um bloco muda o dia e o horário da aula. Arrastar a borda de cima ou de baixo muda o início ou o fim.
- X no canto do bloco para apagar um horário.
- Desfazer e refazer com Ctrl+Z e Ctrl+Y, ou pelos botões ao lado da lista de matérias.
- Aviso em vermelho quando duas aulas da mesma pessoa caem no mesmo horário.

**Comparar**

![Aba Comparar](docs/comparar.png)

- As grades de todos ficam sobrepostas na mesma semana.
- A mesma matéria no mesmo horário vira um bloco só, com o nome de todos que fazem.
- Listras verdes mostram os horários em que todos os marcados estão livres.
- Listas de "Livres em comum" e "Aulas juntas" embaixo da grade.
- Filtro por curso e escolha de quem entra na comparação.

**Geral**

- Grades separadas por período letivo (2026.1 a 2035.2).
- Curso opcional, com a lista das engenharias da UFRJ.
- Descrição de cada botão ao deixar o mouse parado em cima.

## Como usar

1. Abra o link da turma que foi enviado no grupo. Ele termina em `?t=` seguido do código da turma.
2. Digite seu nome. Use sempre o mesmo nome, no PC ou no celular, para abrir a mesma grade.
3. Escolha o período no topo da página.
4. Adicione suas matérias. Comece a digitar o nome ou o código e escolha uma das sugestões, ou preencha à mão.
5. Vá na aba **Comparar** para ver as grades dos amigos.

O código da turma funciona como uma senha simples: só quem tem o link completo vê as grades. Por isso, não publique o link com o código em lugares abertos.

## Estrutura do projeto

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página |
| `styles.css` | Visual do site |
| `scripts.js` | Lógica: Firebase, grade, formulário, sugestões e comparação |
| `grade-eec-ufrj.json` | Catálogo de disciplinas e turmas extraído do SIGA |
| `icon.svg` e `icon.png` | Ícone do site |
| `docs/` | Imagens deste README |

O site é HTML, CSS e JavaScript puros, sem etapa de build. Ele é publicado pelo GitHub Pages a partir da branch `main`, e as grades ficam no Cloud Firestore, do Firebase.

## Como contribuir

1. Faça as mudanças nos arquivos e teste abrindo o site.
2. Some 0.1 na versão que aparece no topo da página (`<span class="ver">` no `index.html`). Troque também o `?v=` dos links de `styles.css`, `scripts.js` e dos ícones, para o navegador não usar arquivos antigos do cache.
3. Envie para a branch `main`. O GitHub Pages publica sozinho em cerca de 1 minuto.

Se a mudança envolver um campo novo nas grades, as regras de segurança do Firestore também precisam ser atualizadas no console do Firebase. Sem isso, o banco recusa o salvamento.

## Atualizar o catálogo do SIGA

O arquivo `grade-eec-ufrj.json` foi gerado por scraping do repositório de currículos e da grade horária pública do SIRA, da UFRJ. A versão atual tem as disciplinas de Engenharia Eletrônica e de Computação (EEC) e de Engenharia de Computação e Informação (ECI), com as turmas de 2026.2.

Para atualizar, basta substituir o arquivo por um novo no mesmo formato, mantendo o nome `grade-eec-ufrj.json`. O site lê o arquivo do jeito que ele vem, sem precisar mudar o código.

## Referências

FIREBASE. **Cloud Firestore**. Mountain View: Google, [s.d.]. Disponível em: https://firebase.google.com/docs/firestore. Acesso em: 21 dez. 2026.

GITHUB. **GitHub Pages documentation**. San Francisco: GitHub, [s.d.]. Disponível em: https://docs.github.com/pages. Acesso em: 21 dez. 2026.

UNIVERSIDADE FEDERAL DO RIO DE JANEIRO. **Sistema Integrado de Gestão Acadêmica: grade horária e repositório de currículos**. Rio de Janeiro: UFRJ, 2026. Disponível em: https://siga.ufrj.br/sira/. Acesso em: 8 dez. 2026.
