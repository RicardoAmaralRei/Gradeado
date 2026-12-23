<p align="center">
  <img src="docs/banner.svg" alt="Gradeado: compare horários com a turma e acompanhe o curso no fluxograma" width="100%">
</p>

<p align="center">
  <a href="https://ricardoamaralrei.github.io/Gradeado/"><img src="https://img.shields.io/badge/site-no%20ar-2bb3a3?style=for-the-badge" alt="Site no ar"></a>
  <img src="https://img.shields.io/badge/status-alpha%2C%20em%20desenvolvimento-f3c74d?style=for-the-badge" alt="Status: alpha, em desenvolvimento">
  <img src="https://img.shields.io/badge/vers%C3%A3o-6.1%20alpha-11806f?style=for-the-badge" alt="Versão 6.1 alpha">
  <img src="https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-sem%20build-121418?style=for-the-badge" alt="HTML, CSS e JavaScript sem build">
  <img src="https://img.shields.io/badge/Firebase-Firestore-e8b04a?style=for-the-badge" alt="Firebase Firestore">
</p>

<p align="center">
  <b><a href="https://ricardoamaralrei.github.io/Gradeado/">ricardoamaralrei.github.io/Gradeado</a></b>
</p>

---

## Toda inscrição começa igual

Abre o SIGA, monta a grade, tira print, manda no grupo. Alguém responde com outro print. Começa a caça: *quem mais vai fazer Computação II na terça?* *Sobra algum horário livre para estudar junto?* Dez prints depois, ninguém sabe mais de nada.

O **Gradeado** acaba com a caça aos prints. Cada um monta a própria grade uma vez, e o site cruza todas sozinho: mostra as aulas que vocês fazem juntos e pinta de verde os horários em que todo mundo está livre.

E tem a outra pergunta de todo começo de período: *o que ainda falta para eu me formar?* A aba **Fluxograma** responde. Ela desenha o fluxograma do seu curso, lê o seu histórico em PDF e mostra, numa barra de progresso, quanto você já concluiu e o que cada disciplina libera.

<p align="center">
  <img src="docs/demo.gif" alt="Demonstração: buscar matéria pelo código, arrastar um bloco para outro horário e abrir a comparação" width="90%">
</p>

<p align="center"><sub>Buscar a matéria pelo código, arrastar um bloco para outro horário e abrir a comparação. Dados de exemplo.</sub></p>

## O que dá para fazer

<table>
<tr>
<td width="50%" valign="top">

### Montar a sua grade

- Grade semanal de domingo a sábado, das 06h às 23h, no mesmo formato da tela de inscrição do SIGA
- Busca pelo **nome ou código** da matéria (EEL170, Cálculo III) em quase 1.900 disciplinas de todas as engenharias da UFRJ, com turmas, professores e horários do SIGA
- As disciplinas do seu curso aparecem primeiro
- **Arraste** um bloco para mudar o dia ou o horário e puxe as bordas para mudar a duração
- **X** no canto do bloco para apagar um horário
- **Ctrl+Z** e **Ctrl+Y** para desfazer e refazer
- Contorno vermelho quando duas aulas suas caem no mesmo horário
- **Exportar para agenda**: baixa a grade como arquivo `.ics`, com as aulas se repetindo toda semana, para importar no Google Agenda, Outlook ou calendário do celular
- **Renomear** o perfil levando a grade de todos os períodos e o progresso, ou **apagar** todos os seus dados

</td>
<td width="50%" valign="top">

### Comparar com a turma

- Todas as grades sobrepostas na mesma semana
- A mesma matéria no mesmo horário vira **um bloco só**, com o nome de todos que fazem
- **Listras verdes** nos horários em que todos os marcados estão livres
- Listas de *Livres em comum* e *Aulas juntas*
- Filtro por curso e escolha de quem entra na comparação
- Grades separadas por **período**, de 2026.1 a 2035.2

</td>
</tr>
<tr>
<td colspan="2" valign="top">

### Acompanhar o curso

- Aba **Fluxograma** com as obrigatórias de qualquer uma das 37 grades de engenharia da UFRJ, organizadas por período, com todas as setas de pré-requisito
- Cores para o que está **concluído**, **liberado** (pré-requisitos cumpridos) e **bloqueado**
- Clique numa disciplina para destacar o que ela exige e o que ela libera
- **Importar o histórico em PDF**: o site lê o arquivo no próprio navegador e marca as aprovações. Do PDF, só os códigos das disciplinas são guardados
- Abaixo das obrigatórias, as **optativas** de escolha condicionada e de escolha restrita (por grupo) e as **atividades complementares** em horas, com as disciplinas exigidas por elas à esquerda
- **Barra de progresso** com a porcentagem e os créditos concluídos, separados por categoria
- **Tabela de critérios de conclusão** no fim, com o exigido, o concluído e o que falta em cada item do currículo

</td>
</tr>
</table>

<p align="center">
  <img src="docs/comparar.png" alt="Aba Comparar com as grades de três pessoas sobrepostas" width="90%">
</p>

<p align="center">
  <img src="docs/fluxograma.png" alt="Aba Fluxograma com a barra de progresso e as obrigatórias por período" width="90%">
</p>

<p align="center"><sub>Aba Fluxograma de uma aluna fictícia de Engenharia Eletrônica e de Computação.</sub></p>

## Como usar

| Passo | O que fazer |
|:---:|---|
| **1** | Abra o link da turma que foi enviado no grupo. Ele termina em `?t=` seguido do código da turma |
| **2** | Digite seu nome. Use sempre o mesmo, no PC ou no celular, para abrir a mesma grade |
| **3** | Escolha o período no topo da página |
| **4** | Comece a digitar o nome ou o código da matéria e escolha uma sugestão, ou preencha à mão |
| **5** | Abra a aba **Comparar** e veja onde os horários batem |

### Acompanhar o curso na aba Fluxograma

| Passo | O que fazer |
|:---:|---|
| **1** | Abra a aba **Fluxograma**. Se você escolheu o curso na aba Minha grade, o currículo já vem selecionado |
| **2** | Clique em **Importar histórico (PDF)** e escolha o histórico baixado do SIGA. O site marca as disciplinas aprovadas e acerta o currículo sozinho |
| **3** | Ou marque à mão: o círculo no canto de cada disciplina marca e desmarca como concluída |
| **4** | Clique numa disciplina para destacar as setas dela e ver o que ela exige, o que ela libera e a divisão entre créditos teóricos e práticos. Os requisitos dos requisitos aparecem tracejados, e o que ela libera mais adiante aparece pontilhado e mais apagado |
| **5** | No fim da página, a tabela de critérios mostra o que falta em cada categoria para se formar |

> **Sobre o histórico.** O PDF do SIGA tem dados pessoais, como CPF e identidade. O Gradeado lê o arquivo só no seu navegador e guarda apenas os códigos das disciplinas aprovadas. O PDF não é enviado para lugar nenhum. Mesmo assim, não mande o seu histórico no grupo da turma.

> **Sobre o código da turma.** Ele funciona como uma senha simples: só quem tem o link completo vê as grades. Não publique o link com o código em lugares abertos.

## Por dentro

O Gradeado é HTML, CSS e JavaScript puros, sem etapa de build. O GitHub Pages serve os arquivos e o Cloud Firestore guarda as grades e avisa todo mundo em tempo real quando alguém muda a sua.

```mermaid
flowchart LR
    A["Você e seus amigos<br/>(navegador)"] -->|abrem o link da turma| B["GitHub Pages<br/>index.html, styles.css, scripts.js"]
    B -->|lê o catálogo| C["catalogo.json<br/>disciplinas e turmas do SIGA"]
    B -->|lê o currículo escolhido| E["fluxogramas/<br/>um arquivo por currículo"]
    B <-->|salva e escuta em tempo real| D[("Cloud Firestore<br/>grades por período e progresso")]
```

| Arquivo | Para que serve |
|---|---|
| `index.html` | Estrutura da página |
| `styles.css` | Visual do site |
| `scripts.js` | Lógica: Firebase, grade, formulário, sugestões e comparação |
| `fluxograma.js` | Aba Fluxograma: desenho, setas, progresso e leitura do histórico em PDF |
| `fluxogramas/` | Um arquivo por currículo (obrigatórias, optativas, requisitos e créditos exigidos) e o `index.json` com a lista |
| `firestore.rules` | Regras de segurança do Firestore. Publicadas sozinhas pela Action ao mudar |
| `.github/workflows/firestore-rules.yml` | Action que publica as regras no Firebase a cada mudança |
| `catalogo.json` | Catálogo enxuto de disciplinas e turmas de todas as engenharias, extraído do SIGA |
| `tools/gerar_catalogo.py` | Script que gera o `catalogo.json` a partir do scraping |
| `tools/gerar_fluxogramas.py` | Script que gera a pasta `fluxogramas/` a partir do scraping |
| `icon.svg` e `icon.png` | Ícone do site |
| `docs/` | Imagens deste README |

### Atualizar o catálogo do SIGA

O catálogo vem de um scraping do repositório de currículos e da grade horária pública do SIRA, da UFRJ. São 37 currículos: as 13 engenharias da Escola Politécnica com suas ênfases, as 3 da Escola de Química, Engenharia Matemática e as 3 do campus Macaé.

O scraping completo tem cerca de 9 MB, com ementas e requisitos. O site só precisa de código, nome, cursos e turmas, então um script gera uma versão enxuta, com cerca de 280 KB:

```bash
python tools/gerar_catalogo.py PASTA_DO_SCRAPING
python tools/gerar_fluxogramas.py PASTA_DO_SCRAPING
```

A pasta precisa ter os arquivos de cada curso e o `_indice.json`. O script grava o `catalogo.json` na raiz do repositório e avisa se aparecer algum curso que o site ainda não conhece.

> **Horários disponíveis hoje.** Só Engenharia Eletrônica e de Computação (EEC) e Engenharia de Computação e Informação (ECI) têm turmas de 2026.2. Os outros cursos têm o nome e o código das disciplinas, mas quase nenhum horário, porque a grade de 2027.1 ainda não foi publicada. Quando ela sair, basta refazer o scraping e rodar o script de novo.

## Como contribuir

1. Faça as mudanças e teste abrindo o site.
2. Some 0.1 na versão do topo da página (`<span class="ver">` no `index.html`) e troque também o `?v=` dos links de `styles.css`, `scripts.js` e dos ícones. Assim o navegador não usa arquivos antigos do cache.
3. Envie primeiro para a branch `teste` e confira em `https://raw.githack.com/RicardoAmaralRei/Gradeado/teste/index.html?t=teste`. O `?t=teste` usa uma turma separada, sem mexer nas grades reais. O raw.githack pode levar alguns minutos para mostrar a versão nova.
4. Depois de aprovada, leve a mesma versão para a branch `main`. O GitHub Pages publica sozinho em cerca de 1 minuto.
5. Escreva a descrição do commit como nota de versão: a versão no título e uma lista com o que mudou, a mesma lista que entra em **Notas de versão** abaixo.

Se a mudança criar um campo novo nas grades, atualize também o `firestore.rules`. A Action **Publicar regras do Firestore** publica as regras no Firebase sozinha a cada envio que mude esse arquivo. Ela usa o segredo `FIREBASE_SERVICE_ACCOUNT` do repositório.

## Notas de versão

Da mais nova para a mais antiga.

### v6.1 alpha (em teste)

- Enter confirma o novo nome do grupo em Gerenciar grupo

### v6.0 alpha (em teste)

- Criar grupo e entrar em grupo voltaram a funcionar: o grupo novo não some mais da lista logo depois de criado

### v5.9 alpha (em teste)

- Versão com a marca "alpha" no site, porque o projeto ainda não foi divulgado
- Status do projeto no banner e num selo no topo do README

### v5.8 (em teste)

- Gerenciar grupo, para o dono: renomear, gerar código novo, tornar outra pessoa dono e remover membros
- Dono pode sair: o grupo passa para o membro mais antigo, ou para quem ele escolher antes
- Sozinho no grupo, sair apaga o grupo, com confirmação
- Apagar grupo apaga as grades, os membros e o convite
- Quem foi removido ou teve o grupo apagado vê um aviso e o grupo some da lista

### v5.7 (em teste)

- Grade só deste grupo também tem estágio, com horários próprios
- O estágio da grade do grupo fica guardado na sua conta: o grupo continua sem ver
- A grade do grupo começa igual à principal, estágio incluído

### v5.6 (em teste)

- Trocar a grade usada no grupo com a aba Comparar aberta não some mais com as pessoas

### v5.5 (em teste)

- "Neste grupo" e o seletor alinhados com o resto da barra do grupo
- Sair do grupo virou botão com contorno vermelho

### v5.4 (em teste)

- "Neste grupo" numa linha só, ao lado do seletor
- Botão Importar grade atual no menu, ainda sem a leitura do PDF
- Saiu a opção Importar grade antiga

### v5.3 (em teste)

- Em cada grupo, escolher entre a grade principal ou uma grade só deste grupo
- A grade só do grupo começa igual à principal e muda sem mexer na conta nem nos outros grupos
- Voltar para a grade principal pede confirmação e regrava o grupo com ela
- Hub mostra quais grupos têm grade própria

### v5.2 (em teste)

- Botões Fechar e Cancelar das caixas com fundo de botão

### v5.1 (em teste)

- Prévia na grade: a matéria aparece tracejada antes de salvar, e em vermelho onde bate com outra aula
- Passar o mouse numa sugestão mostra onde ela ficaria na grade
- Na comparação, clicar numa matéria permite colocá-la na sua grade ou trocar para aqueles horários

### v5.0 (em teste)

- Botão Remover todas as matérias com fundo de botão, igual ao Editar

### v4.9 (em teste)

- Botão Meus grupos com contorno e seta, para não parecer texto

### v4.8 (em teste)

- Grupos: criar um grupo, convidar por link ou código de 6 caracteres e entrar com o código
- Hub depois do login, com a sua grade e os seus grupos
- Comparar dentro de cada grupo, só com os membros dele
- Sua grade é copiada sozinha para todos os seus grupos, sem o estágio
- Sair do grupo, que leva junto a cópia da sua grade
- Testes das regras do banco antes de cada publicação

### v4.7 (em teste)

- Clicar no bloco do estágio só seleciona, sem rolar a tela até a caixa do estágio

### v4.6 (em teste)

- Novidades no menu, com as notas de versão lidas deste README
- Como usar no menu, com um passo a passo curto
- Enviar sugestão ou erro pelo menu, guardado no Firebase para o Ricardo ler
- Exportar para agenda dentro do menu, no modo com conta
- Meus grupos no menu, marcado como em breve

### v4.5 (em teste)

- Menu de três tracinhos no canto direito do topo, com a gaveta abrindo pela direita

### v4.4 (em teste)

- Menu de três tracinhos no topo, no modo com conta
- Minha conta, com os dados da conta e o botão de apagar os dados
- Importar grade antiga e Sair da conta dentro do menu

### v4.3 (em teste)

- Importação no teste lê a grade antiga do projeto oficial, só para leitura
- Mensagens de erro do login com espaço e destaque próprios

### v4.2 (em teste)

- Login com Google ou com e-mail e senha, no link sem `?t=`
- Grade e fluxograma guardados na conta, que só o dono lê e altera
- Importar a grade antiga com o código da turma e o nome
- Link de teste usa um projeto Firebase separado, sem tocar nos dados reais
- Links antigos com `?t=` continuam funcionando como antes

### v4.1

- Estágio de carga personalizada não trava mais em 30h depois de digitar um valor acima do limite
- Fluxograma mantém a posição da rolagem ao marcar uma disciplina como concluída
- Linhas das horas da grade não somem mais com zoom do navegador diferente de 100%
- Campo de horas do estágio com o mesmo visual dos outros campos

### v4.0

- Créditos de cada matéria, estimados pelas horas nas matérias criadas pelo aluno
- Créditos na busca e no formulário, antes de salvar
- Contorno branco de seleção, com o vermelho de choque de horário mais grosso
- Ctrl+C e Ctrl+V de aulas
- Botão de remover todas as matérias
- No fluxograma, a cadeia do que cada disciplina libera e o "?" na legenda

### v3.9

- Créditos do período com o limite de 32 e barra de progresso
- Caixa de estágio (20h, 30h ou personalizada) que reduz o limite de créditos
- Horários de estágio hachurados, só na grade pessoal, fora da comparação
- Disciplina clicada no fluxograma com contorno vermelho

### v3.8

- Ao selecionar uma disciplina, o fluxograma destaca também os requisitos dos requisitos

### v3.7

- Setas do fluxograma não passam mais por cima dos títulos dos períodos

### v3.6

- Modo de edição visível
- Sugestões também ao editar uma matéria
- Esc para cancelar a edição

### v3.5

- Créditos teóricos e práticos no detalhe de cada disciplina

### v3.4

- Exportar a grade para agenda (.ics)

### v3.3

- Fluxograma com optativas e atividades complementares
- Tabela de critérios para conclusão do curso

### v3.2

- Disciplinas de fora da engenharia contam na livre escolha com os créditos do histórico

### v3.1

- Renomear e apagar o próprio perfil

### v3.0

- Aba Fluxograma com o progresso do curso
- Importação do histórico em PDF, lido só no navegador

### v2.9

- Correção do X e das alças de arraste aparecendo na aba Comparar

### v2.8

- Catálogo com todas as engenharias da UFRJ
- Engenharia Matemática na lista de cursos

### v2.7

- README novo, com banner e demonstração

### v2.6

- README
- Correção da aba Comparar

### v2.5

- Código separado em HTML, CSS e JavaScript

### v2.4

- Ctrl+Z e Ctrl+Y para desfazer e refazer
- X no bloco para apagar a aula

### v2.3

- Descrição dos botões ao passar o mouse

### v2.2

- Catálogo do SIGA com busca por código ou nome

### v2.1

- Períodos até 2035.2

### v2.0

- Sugestões de matérias dos amigos
- Grades separadas por período

### v1.9

- Ícone ao lado do nome

### v1.8

- Curso opcional e filtro por curso

### v1.7

- Nome Gradeado e ícone novo

### v1.6

- Número da versão no topo

### v1.5

- Arrastar e redimensionar as aulas

### v1.4

- Professor da matéria, em itálico

### v1.3

- Horário e nomes cabendo dentro do bloco

### v1.2

- Mesma matéria vira um bloco só
- Blocos sozinhos ocupam a coluna inteira

### v1.1

- Horários em 24h
- Fim automático duas horas depois do início

### v1.0

- Primeira versão no GitHub Pages com Firebase

## Referências

FIREBASE. **Cloud Firestore**. Mountain View: Google, [s.d.]. Disponível em: https://firebase.google.com/docs/firestore. Acesso em: 21 dez. 2026.

GITHUB. **GitHub Pages documentation**. San Francisco: GitHub, [s.d.]. Disponível em: https://docs.github.com/pages. Acesso em: 21 dez. 2026.

UNIVERSIDADE FEDERAL DO RIO DE JANEIRO. **Sistema Integrado de Gestão Acadêmica: grade horária e repositório de currículos**. Rio de Janeiro: UFRJ, 2026. Disponível em: https://siga.ufrj.br/sira/. Acesso em: 8 dez. 2026.

<p align="center"><sub>Feito na UFRJ, por quem já cansou de comparar grade por print.</sub></p>
