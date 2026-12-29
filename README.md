<p align="center">
  <img src="docs/banner.svg" alt="Gradeado: compare horários com a turma e acompanhe o curso no fluxograma" width="100%">
</p>

<p align="center">
  <a href="https://ricardoamaralrei.github.io/Gradeado/"><img src="https://img.shields.io/badge/site-no%20ar-1e56b8?style=for-the-badge" alt="Site no ar"></a>
  <img src="https://img.shields.io/badge/status-alpha%2C%20em%20desenvolvimento-f3c74d?style=for-the-badge" alt="Status: alpha, em desenvolvimento">
  <img src="https://img.shields.io/badge/vers%C3%A3o-4.9%20alpha-0f2f6b?style=for-the-badge" alt="Versão 4.9 alpha">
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
5. Escreva a descrição do commit como nota de versão: a versão no título e uma lista com o que mudou, a mesma lista que entra em **Notas de versão** abaixo. Nas notas, separe um bloco **Para o usuário**, em linguagem simples, que é o que aparece no popup "O que há de novo" do site.

Se a mudança criar um campo novo nas grades, atualize também o `firestore.rules`. A Action **Publicar regras do Firestore** publica as regras no Firebase sozinha a cada envio que mude esse arquivo. Ela usa o segredo `FIREBASE_SERVICE_ACCOUNT` do repositório.

## Notas de versão

Da mais nova para a mais antiga.

### v4.9 alpha (em teste)

#### Para o usuário

- Escolha uma estampa para cada matéria: lisa, listras, pontos, linhas, quadriculado, xadrez ou ondas.
- O estágio e as atividades pessoais agora também deixam escolher a cor e a estampa, e a mudança aparece na hora, sem precisar salvar. Sem escolha, continuam como antes: estágio cinza listrado e atividade pontilhada.

#### Mudanças

- Campo `estampa` nas matérias, no estágio e nas atividades, gravado só quando difere do padrão do tipo (matéria lisa, estágio com listras, atividade com pontos). As grades antigas não mudam, e as regras do banco também não
- Estampas como classes `st-*` no CSS, usadas na grade, na prévia, na lista de matérias e na lista de atividades. A borda branca à esquerda vai junto com a estampa de pontos
- Seletor de estampa com amostra na cor escolhida, no formulário de matéria, no bloco do estágio e no das atividades. Seletor de cor no estágio (cinza e as cores das matérias) e nas atividades (paleta própria e as cores das matérias), com a opção de outra cor
- Cor e estampa do estágio e de uma atividade já salva mudam na hora, sem clicar em Salvar, e entram no Ctrl+Z. Numa atividade nova, a escolha vale quando ela for adicionada

### v4.8 alpha

#### Para o usuário

- Novo bloco Atividades pessoais, abaixo do estágio: coloque academia, curso de idioma, trabalho ou o que ocupar o seu horário. Elas aparecem pontilhadas na grade, não contam créditos e não entram na comparação com os amigos.
- O bloco de sugestões de matérias agora fica logo abaixo dos créditos, antes do estágio.
- Os blocos de sugestões, estágio e atividades pessoais têm um botão Recolher, que deixa só o título. O site lembra a sua escolha.
- As listas de opções longas (unidade, curso, currículo) agora têm um campo de busca: clique e digite parte do nome, como "eng civil macae".

#### Mudanças

- Atividades pessoais guardadas como matérias com `atv: true` dentro de `materias`, como o estágio (`est: true`). As regras do banco não mudam, e desfazer, arrastar, copiar e Delete funcionam igual. Podem ser várias, cada uma com cor automática
- Estampa própria na grade: pontilhado com borda esquerda grossa e paleta de cores própria, diferente da cor lisa das aulas e das listras do estágio
- Estágio e atividades pessoais saem juntos da lista de matérias, da contagem de créditos, das sugestões, da comparação e das cópias enviadas aos grupos (`ehPriv`). "Remover todas as matérias" mantém os dois
- Coluna da esquerda reorganizada: créditos, sugestões, estágio e atividades pessoais, cada um no seu bloco
- Botão Recolher nos blocos de sugestões, estágio e atividades pessoais, com o estado guardado no navegador (`gradeado-recolhidos`). Pedir sugestões com o bloco recolhido abre o bloco
- Resultado das sugestões com 14 px de espaço abaixo do cabeçalho: o aviso de período ficava colado no botão Sugerir matérias
- Busca dentro das listas (`listas.js`): todo `<select>` com 8 opções ou mais abre uma caixa com filtro por palavras, sem acento e em qualquer ordem, que também procura no nome do grupo. O `<select>` continua sendo a fonte da verdade e recebe o evento `change`, então o resto do código não mudou. Ficam de fora os seletores de dia e hora das linhas de horário. Teclado: Enter, Espaço ou uma letra abrem, setas navegam e Esc fecha. No celular, a caixa acompanha a tela quando o teclado abre
- Ao salvar ou remover uma atividade, a mensagem da ação aparece quando a gravação termina, em vez do "Salvo. Seus amigos já veem a atualização." padrão (`proxAviso` em `salvar`)

### v4.7 alpha

#### Para o usuário

- Quem entra pela primeira vez vê um tutorial rápido, em cinco passos. Para rever, abra o menu e clique em Tutorial.
- Não é da UFRJ? Escolha "Sem instituição" no campo Instituição da Minha grade. O site fica só com a grade e a comparação com os amigos, sem sugerir disciplinas da UFRJ.

#### Mudanças

- Opção "Sem instituição" no seletor de curso, guardada no campo `curso` do perfil com esse texto, para as regras do banco não mudarem. Ela esconde unidade e curso, a busca no catálogo do SIGA, o painel de sugestões e as abas Fluxograma e Matérias. A busca de matérias mostra só as dos amigos, e os créditos passam a ser estimados pelas horas, sem procurar o nome no catálogo da UFRJ
- Voltar para a UFRJ deixa o curso em "Não informar"
- Tutorial de boas-vindas no primeiro login de uma conta nova (perfil sem nome salvo), com cinco passos, setas do teclado, Pular e Voltar. Também no menu, em Tutorial. Não guarda nada no banco

### v4.6 alpha

#### Para o usuário

- No login, o olho no campo de senha mostra o que você digitou.
- Matéria em prévia na grade, ainda não salva: Enter salva e Esc descarta, de qualquer lugar da Minha grade.
- Ao escolher uma matéria sem turma no SIGA, aparece um aviso em vermelho, e o horário vem como domingo, das 7h às 9h, para ninguém achar que a matéria tem aula nesse horário. Troque pelo horário real antes de salvar.
- Janelas de novidades mais largas, mais fáceis de ler no computador.
- No fluxograma, os currículos em desativação no SIGA aparecem marcados e no fim da lista, e o site prefere o currículo ativo do seu curso.
- A busca de matérias da Minha grade agora acha qualquer disciplina da UFRJ, e não só as das engenharias. Isso ajuda a montar a livre escolha. As de fora das engenharias não têm horário no site: preencha o horário real.

#### Mudanças

- Janelas "O que há de novo" e Novidades mais largas (720 px no computador)
- Matéria sem turma no catálogo: marcador de domingo, das 7h às 9h, no lugar do horário padrão de segunda, das 8h às 10h, e aviso em vermelho no formulário até a pessoa mudar algum horário
- Atalhos da prévia do formulário: Enter salva a matéria e Esc limpa o formulário e tira a prévia da grade. Não valem durante a edição, com a lista de sugestões aberta, com aula selecionada ou com janela aberta. A prévia mostra a dica das teclas no computador
- Botão de olho no campo de senha do login: troca o campo entre oculto e visível sem tirar o foco, e a senha volta a ficar oculta ao clicar em Entrar ou Criar conta
- Seletores da aba Fluxograma alinhados com o botão Importar histórico e afastados do aviso acima. Na ficha da aba Matérias, a linha da fonte ficou separada da lista de cursos
- Todas as versões das notas marcadas como alpha, da v1.0 em diante
- Busca da Minha grade com as 10.870 disciplinas da UFRJ: além do `catalogo.json` das engenharias, usa `materias/ufrj-busca.json` (código e nome, 125 KB compactado), gerado por `tools/preparar_materias.py` e baixado no primeiro foco do campo. As do catálogo vêm primeiro, e as de fora entram sem horário. Os créditos saem do índice dos fluxogramas
- Situação de cada currículo no SIGA (`situacao` do `_indice.json`): 20 dos 254 estão em desativação. No seletor eles ficam no fim de cada unidade, num grupo "Em desativação no SIGA", e o currículo aberto mostra um aviso. Os ativos não recebem marca, porque "Ativo" no SIGA não garante que o curso recebe ingressantes
- Currículo padrão prefere o ativo. Quando o curso não tem currículo próprio ativo e tem mais de uma habilitação (Comunicação Social), o site não escolhe sozinho: abre na unidade do curso para a pessoa escolher
- Lista de cursos da Minha grade sem os cursos que não têm nenhuma disciplina no SIGA ("Bacharelado em Letras" e "Letras"): 147 cursos
- Na lista da busca, as matérias sem turma não repetem mais "Sem turma publicada" em duas linhas

### v4.5 alpha

#### Para o usuário

- Nova aba Matérias: pesquise qualquer disciplina de graduação da UFRJ (mais de 10 mil, de 42 unidades) e veja créditos, carga horária, ementa e os cursos que a usam.
- Siglário na aba Matérias: o que significam as três letras do código (EEL, MAC, IQG...), e o departamento de cada disciplina na ficha, quando houver fonte.
- Nomes por extenso: quando há documento oficial, a ficha mostra o nome completo da disciplina. Nos demais casos aparece um "nome provável", que pode conter erro, e a busca acha os dois.
- No fluxograma, a barra de obrigatórias agora mostra também quantas matérias você já fez.
- Na Minha grade, o curso agora é escolhido por instituição, unidade e curso, com todos os cursos de graduação da UFRJ.
- Novo painel de sugestões na Minha grade: mostra as disciplinas que você já pode cursar, que têm turma no período e que cabem na sua grade. Passe o mouse num horário para ver na grade e clique para adicionar.
- Clique numa aula da grade e aperte Delete ou Backspace para apagar aquele horário. Se for o único horário da matéria, ela sai da grade.
- O fluxograma agora tem todos os cursos de graduação da UFRJ, e não só as engenharias. O curso é escolhido por instituição, unidade e curso, como na aba Matérias, e o site já abre o currículo do curso que você escolheu na Minha grade.
- Disciplinas feitas com código antigo ou equivalente agora contam no fluxograma, pelos quadros de equivalência de cada currículo.
- Na ficha da aba Matérias, o botão "Marcar como feita no fluxograma" conta a disciplina no seu progresso, por exemplo como livre escolha. No fluxograma, o botão "Procurar disciplinas" leva à aba Matérias.
- Em cursos com vários grupos de escolha restrita (Música, Filosofia, ênfases da Civil), cada grupo mostra uma referência de quantos créditos cursar dele.

#### Mudanças

- Aba Matérias com busca por nome ou código e filtros por instituição, unidade e curso
- Dados de toda a graduação da UFRJ (42 unidades, 254 cursos, 10.870 disciplinas) coletados das páginas públicas do SIGA por `tools/coleta_siga.py` e preparados por `tools/preparar_materias.py` em `materias/`
- Ementas divididas por prefixo do código (`materias/ufrj-ementas/MAC.json` etc.): cada ficha baixa só o grupo dela
- Nomes de unidade corrigidos (acentos, sufixos de centro e cursos de várias unidades)
- Siglário (`materias/ufrj-siglario.json`), levantado em documentos públicos da UFRJ: departamento por prefixo, com status de prova e fontes. Prefixos não confirmados não aparecem, e as disciplinas citadas numa fonte ficam com o departamento dela
- Nomes por extenso (`nome_completo`): os 193 oficiais (de documentos da UFRJ) e os 305 revisados à mão (Politécnica) viram o nome principal. Os 2.396 deduzidos aparecem só na ficha, como "nome provável". A busca usa o nome do SIGA e o completo
- Barra de obrigatórias com a contagem de matérias ao lado dos créditos
- No celular, as abas rolam de lado em vez de cortar a última
- Corrigido: a aba Matérias continuava aberta embaixo da lista de grupos ao voltar para Meus grupos
- Seleção de curso da Minha grade em três níveis (instituição, unidade, curso), com o nome do curso ainda como valor salvo
- Lista de cursos da Minha grade unificada com a do SIGA: 149 cursos de 42 unidades, sem ênfases, habilitações e núcleos comuns, gerada em `materias/ufrj-cursos.js` por `tools/preparar_materias.py`
- Painel de sugestões: cruza o fluxograma (disciplinas liberadas), o catálogo de turmas e a grade, descarta choques e o que passa do limite de créditos, e ordena por período e pelo que cada disciplina libera
- Delete ou Backspace apaga a aula selecionada na grade (a matéria sai junto quando era a última aula, exceto o estágio), com Ctrl+Z
- Fluxogramas de toda a graduação: 272 currículos, coletados por `tools/coleta_siga.py --fluxogramas` em 28/12/2026 e gerados por `tools/gerar_fluxogramas.py`. Os 37 ids antigos continuam iguais, então o progresso salvo não se perde
- Fora da lista: os 4 currículos sem nenhuma disciplina no SIGA. Os cursos a distância, que o SIGA repete por polo (56 arquivos), viraram um currículo por conteúdo
- Livre escolha: saíram as 115 entradas que os arquivos antigos traziam em 11 currículos, porque não estão nas páginas públicas do SIGA e não tinham origem conhecida. Os créditos de livre escolha agora vêm do catálogo da aba Matérias, que usa a versão mais recente de cada disciplina
- Equivalências dos quadros do currículo ("Equações de Equivalência" e "Equivalências por Código Anterior") entram na conta de feitas. Também passam a valer as equivalências com soma do lado esquerdo (ex.: `IQA470 + IQA471 = IQA115`)
- Seletor de currículo em três níveis (instituição, unidade, curso), começando na unidade do currículo aberto. Com "Todas as unidades", a lista completa vem agrupada por unidade. O currículo padrão sai do curso da Minha grade (`tools/cursos_ufrj.py`, as mesmas regras da lista de cursos), no lugar da tabela fixa das engenharias
- Períodos sem obrigatória aparecem como coluna vazia, para a numeração não pular
- Aviso nos currículos de ciclo básico (o total é o do ciclo) e na Medicina (o internato é feito em rodízio)
- Referência de créditos por grupo de escolha restrita, somada das linhas de atividades optativas da grade do SIGA. Só informa e não bloqueia nada, porque o SIGA exige apenas o total
- Nomes de grupo sem os dois-pontos que o SIGA usa em 17 currículos ("Grupo : HUMANAS" virou "Grupo HUMANAS")

### v4.4 alpha

#### Para o usuário

- Agora o site avisa o que mudou a cada versão, logo depois de entrar. Para rever, abra Novidades no menu.

#### Mudanças

- Popup "O que há de novo" após o login, uma vez por versão, com a última versão vista salva na conta
- Contas novas não veem o popup na primeira entrada
- Notas de versão ganham um bloco "Para o usuário", que o popup e o menu Novidades mostram

### v4.3 alpha

#### Para o usuário

- Visual novo em azul-marinho.
- O fluxograma agora reconhece disciplinas feitas com outro código equivalente, como Probabilidade e Estatística cursada por outro departamento. Não precisa importar o histórico de novo.
- Novo quadro de livre escolha no fluxograma, com as disciplinas de outros cursos que você já fez.

#### Mudanças

- Fluxograma dá como concluída a disciplina feita com outro código equivalente (ex.: EEI201 no lugar de MAD201)
- Os créditos do código equivalente não contam duas vezes na livre escolha
- Novo quadro de livre escolha no fluxograma, abaixo das optativas de escolha restrita, com as disciplinas de outros cursos já aprovadas
- Nova identidade visual: topo, ícone e banner em azul-marinho com gradiente, no lugar do verde

### v4.2 alpha

- Login com Google ou com e-mail e senha, no link sem `?t=`
- Grade e fluxograma guardados na conta, que só o dono lê e altera
- Hub depois do login, com a sua grade e os seus grupos
- Grupos: criar, convidar por link ou código de 6 caracteres e entrar com o código
- Comparar dentro de cada grupo, só com os membros dele
- Em cada grupo, usar a grade principal ou uma grade só deste grupo, com estágio próprio
- O estágio nunca vai para os grupos: nem na tela, nem no banco
- Gerenciar grupo, para o dono: renomear, gerar código novo, tornar outra pessoa dono, remover membros e apagar o grupo
- Dono que sai passa o grupo para o membro mais antigo, ou para quem escolheu antes; sozinho, sair apaga o grupo
- Prévia na grade antes de salvar, também ao passar o mouse nas sugestões
- Na comparação, clicar numa matéria coloca ela na sua grade ou troca para aqueles horários
- Menu com Minha conta, Meus grupos, Exportar para agenda, Novidades, Como usar e Enviar sugestão ou erro
- Importar grade atual no menu, ainda sem a leitura do PDF
- Botões com cara de botão e barra do grupo alinhada
- Marca "alpha" na versão e status do projeto no banner, porque o projeto ainda não foi divulgado
- Testes das regras do banco antes de cada publicação, e um projeto Firebase separado para o teste
- Links antigos com `?t=` continuam funcionando como antes

### v4.1 alpha

- Estágio de carga personalizada não trava mais em 30h depois de digitar um valor acima do limite
- Fluxograma mantém a posição da rolagem ao marcar uma disciplina como concluída
- Linhas das horas da grade não somem mais com zoom do navegador diferente de 100%
- Campo de horas do estágio com o mesmo visual dos outros campos

### v4.0 alpha

- Créditos de cada matéria, estimados pelas horas nas matérias criadas pelo aluno
- Créditos na busca e no formulário, antes de salvar
- Contorno branco de seleção, com o vermelho de choque de horário mais grosso
- Ctrl+C e Ctrl+V de aulas
- Botão de remover todas as matérias
- No fluxograma, a cadeia do que cada disciplina libera e o "?" na legenda

### v3.9 alpha

- Créditos do período com o limite de 32 e barra de progresso
- Caixa de estágio (20h, 30h ou personalizada) que reduz o limite de créditos
- Horários de estágio hachurados, só na grade pessoal, fora da comparação
- Disciplina clicada no fluxograma com contorno vermelho

### v3.8 alpha

- Ao selecionar uma disciplina, o fluxograma destaca também os requisitos dos requisitos

### v3.7 alpha

- Setas do fluxograma não passam mais por cima dos títulos dos períodos

### v3.6 alpha

- Modo de edição visível
- Sugestões também ao editar uma matéria
- Esc para cancelar a edição

### v3.5 alpha

- Créditos teóricos e práticos no detalhe de cada disciplina

### v3.4 alpha

- Exportar a grade para agenda (.ics)

### v3.3 alpha

- Fluxograma com optativas e atividades complementares
- Tabela de critérios para conclusão do curso

### v3.2 alpha

- Disciplinas de fora da engenharia contam na livre escolha com os créditos do histórico

### v3.1 alpha

- Renomear e apagar o próprio perfil

### v3.0 alpha

- Aba Fluxograma com o progresso do curso
- Importação do histórico em PDF, lido só no navegador

### v2.9 alpha

- Correção do X e das alças de arraste aparecendo na aba Comparar

### v2.8 alpha

- Catálogo com todas as engenharias da UFRJ
- Engenharia Matemática na lista de cursos

### v2.7 alpha

- README novo, com banner e demonstração

### v2.6 alpha

- README
- Correção da aba Comparar

### v2.5 alpha

- Código separado em HTML, CSS e JavaScript

### v2.4 alpha

- Ctrl+Z e Ctrl+Y para desfazer e refazer
- X no bloco para apagar a aula

### v2.3 alpha

- Descrição dos botões ao passar o mouse

### v2.2 alpha

- Catálogo do SIGA com busca por código ou nome

### v2.1 alpha

- Períodos até 2035.2

### v2.0 alpha

- Sugestões de matérias dos amigos
- Grades separadas por período

### v1.9 alpha

- Ícone ao lado do nome

### v1.8 alpha

- Curso opcional e filtro por curso

### v1.7 alpha

- Nome Gradeado e ícone novo

### v1.6 alpha

- Número da versão no topo

### v1.5 alpha

- Arrastar e redimensionar as aulas

### v1.4 alpha

- Professor da matéria, em itálico

### v1.3 alpha

- Horário e nomes cabendo dentro do bloco

### v1.2 alpha

- Mesma matéria vira um bloco só
- Blocos sozinhos ocupam a coluna inteira

### v1.1 alpha

- Horários em 24h
- Fim automático duas horas depois do início

### v1.0 alpha

- Primeira versão no GitHub Pages com Firebase

## Referências

FIREBASE. **Cloud Firestore**. Mountain View: Google, [s.d.]. Disponível em: https://firebase.google.com/docs/firestore. Acesso em: 21 dez. 2026.

GITHUB. **GitHub Pages documentation**. San Francisco: GitHub, [s.d.]. Disponível em: https://docs.github.com/pages. Acesso em: 21 dez. 2026.

UNIVERSIDADE FEDERAL DO RIO DE JANEIRO. **Sistema Integrado de Gestão Acadêmica: grade horária e repositório de currículos**. Rio de Janeiro: UFRJ, 2026. Disponível em: https://siga.ufrj.br/sira/. Acesso em: 8 dez. 2026.

<p align="center"><sub>Feito na UFRJ, por quem já cansou de comparar grade por print.</sub></p>
