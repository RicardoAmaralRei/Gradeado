# Coleta as disciplinas de graduação da UFRJ nas páginas públicas do SIGA (sem login)
# e gera o JSON da aba "Matérias" do Gradeado, mais um relatório de cobertura.
#
# Instalação:  pip install requests beautifulsoup4
# Politécnica: python coleta_siga.py --prefixo 3601
# UFRJ toda:   python coleta_siga.py --prefixo ""
#
# Caminho percorrido no SIGA:
#   lista de cursos -> versão curricular -> combo -> distribuição -> página da disciplina
#   créditos, carga horária e cursos saem da distribuição. A ementa sai da página da disciplina.

import argparse
import json
import re
import time
import unicodedata
from datetime import date
from pathlib import Path

import requests
from bs4 import BeautifulSoup

# ---------------------------------------------------------------------------
# Configuração
# ---------------------------------------------------------------------------
BASE = "https://www.siga.ufrj.br/sira/repositorio-curriculo/"

# Página com todos os cursos do nível "Graduação" (opção padrão do combo de ListaCursos.html).
# Se este endereço mudar, abra comboListaCursos.html e copie o value da opção "Graduação".
LISTA_GRADUACAO = "80167CF7-3880-478C-8293-8E7D80CEDEBE.html"

PAUSA = 1.2             # segundos entre requisições (o mínimo combinado é 1)
VALIDADE_CACHE = 7      # dias. Permite retomar uma coleta interrompida sem reusar o período anterior
BLOQUEIO = {401, 403, 429, 503}  # nesses códigos o servidor está recusando: parar, nunca insistir

# O SIGA publica só o nome da unidade, sem sigla. Aqui ficam as siglas escolhidas para o site.
# Unidade fora desta tabela recebe um id gerado a partir do próprio nome.
SIGLAS = {"Escola Politécnica": "POLI"}


# ---------------------------------------------------------------------------
# Acesso ao servidor: sequencial, com pausa, cache em disco e parada em bloqueio
# ---------------------------------------------------------------------------
class Bloqueado(Exception):
    pass


def baixar(caminho, cache, erros):
    """Devolve o HTML da página, ou None se ela falhou (a falha vai para o relatório)."""
    arquivo = cache / caminho.replace("/", "_")
    if arquivo.exists() and time.time() - arquivo.stat().st_mtime < VALIDADE_CACHE * 86400:
        return arquivo.read_text(encoding="utf-8")

    time.sleep(PAUSA)
    try:
        resposta = requests.get(BASE + caminho, timeout=30)
    except requests.RequestException as erro:
        erros.append((caminho, type(erro).__name__))
        # Falhas de conexão em série costumam ser bloqueio sem código HTTP.
        if len(erros) >= 10:
            raise Bloqueado("10 páginas com erro, coleta interrompida")
        return None

    if resposta.status_code in BLOQUEIO:
        raise Bloqueado(f"HTTP {resposta.status_code} em {caminho}")
    if resposta.status_code != 200:
        erros.append((caminho, f"HTTP {resposta.status_code}"))
        return None

    # O servidor não declara a codificação. As páginas estão em windows-1252,
    # e deixar o requests adivinhar pode corromper acentos.
    html = resposta.content.decode("cp1252", errors="replace")
    arquivo.write_text(html, encoding="utf-8")
    return html


# ---------------------------------------------------------------------------
# Limpeza de texto e números
# ---------------------------------------------------------------------------
def limpar(texto):
    """Junta espaços e quebras de linha. Não altera nenhuma palavra."""
    return re.sub(r"\s+", " ", texto).strip()


def numero(texto):
    """'5.0' vira 5 e '2.5' continua 2.5. Texto vazio ou inválido vira None, nunca zero."""
    try:
        valor = float(texto.replace(",", "."))
    except ValueError:
        return None
    return int(valor) if valor.is_integer() else valor


def id_unidade(nome):
    if nome in SIGLAS:
        return SIGLAS[nome]
    sem_acento = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Z0-9]+", "_", sem_acento.upper()).strip("_")


# ---------------------------------------------------------------------------
# Leitura de cada tipo de página
# ---------------------------------------------------------------------------
def ler_cursos(html, prefixo):
    """Lista (código, nome, início, página) das versões curriculares vigentes."""
    cursos = []
    for rotulo in BeautifulSoup(html, "html.parser").select("td b[title]"):
        codigo = rotulo["title"]
        if not re.fullmatch(r"\d{10}", codigo) or not codigo.startswith(prefixo):
            continue
        for link in rotulo.find_parent("tr").select("a[href*='repositorio-curriculo/']"):
            versao = re.fullmatch(r"(\d{4}/\d) a 9999/9", limpar(link.get_text()))
            # "9999/9" é como o SIGA marca currículo sem data de término, ou seja, vigente.
            if versao:
                pagina = re.search(r"repositorio-curriculo/([^']+\.html)", link["href"]).group(1)
                cursos.append((codigo, limpar(rotulo.get_text()), versao.group(1), pagina))
    return cursos


def ler_distribuicao(html):
    """Devolve a unidade do curso e as linhas (cod, página, nome, cr, teórica, prática, extensão)."""
    sopa = BeautifulSoup(html, "html.parser")

    # A unidade vem no cabeçalho, no par de células "Localização:" / "Escola Politécnica".
    unidade = None
    rotulo = sopa.find(string=re.compile(r"^\s*Localização:"))
    if rotulo:
        unidade = limpar(rotulo.find_next("td").get_text())

    linhas = []
    for link in sopa.select("a[href*='disciplinas/']"):
        celulas = [limpar(td.get_text()) for td in link.find_parent("tr").find_all("td", recursive=False)]
        # Colunas: código, nome, créditos, teórica, prática, extensão, requisitos.
        # Os requisitos são ignorados porque já existem nos fluxogramas do site.
        if len(celulas) != 7:
            raise ValueError(f"Linha fora do padrão, o SIGA mudou o layout: {celulas}")
        pagina = re.search(r"(disciplinas/[^']+\.html)", link["href"]).group(1)
        linhas.append((celulas[0], pagina, celulas[1], *map(numero, celulas[2:6])))
    return unidade, linhas


def ler_ementa(html):
    """Texto da linha logo abaixo do título 'CÓDIGO-Nome', ou None se não houver ementa."""
    titulo = BeautifulSoup(html, "html.parser").select_one("tr.tableTitleBlue")
    linha = titulo.find_next_sibling("tr") if titulo else None
    if linha is None:
        return None
    # O separador evita colar palavras quando há <br> ou outra marcação no meio do texto.
    texto = limpar(linha.get_text(" "))

    # Muitas páginas trazem a bibliografia no mesmo campo, sempre depois da ementa e com título
    # próprio. O corte exige inicial maiúscula e um complemento (básica, recomendada, dois-pontos
    # ou o sobrenome em maiúsculas do primeiro autor), porque a palavra também aparece como
    # conteúdo legítimo da ementa, por exemplo na EEL212 e na ISC059.
    # O padrão aceita os erros de digitação que existem no SIGA: "BIBILIOGRAFIA" e "BIBLIOGRAFICA".
    texto = re.sub(
        r"[\s_-]*B(?i:ibi?liografic?a)\s*((?i:b[áa]sica|recomendada|complementar|:)|[A-Z]{3,}).*",
        "", texto)

    # "Não cadastrada." é o aviso do SIGA para ementa inexistente, não uma ementa.
    if not texto or texto.lower().rstrip(".") == "não cadastrada":
        return None
    return texto


# ---------------------------------------------------------------------------
# Coleta
# ---------------------------------------------------------------------------
def coletar(prefixo, cache):
    erros, unidades, cursos, versoes = [], {}, {}, {}
    interrompida = None

    try:
        lista = baixar(LISTA_GRADUACAO, cache, erros)
        if lista is None:
            raise Bloqueado("a lista de cursos não abriu")

        # Etapa 1: currículos vigentes. Guarda todas as versões encontradas de cada código.
        for codigo, nome, inicio, pagina in ler_cursos(lista, prefixo):
            moldura = baixar(pagina, cache, erros)
            combo = re.search(r'src="(combo[^"]+)"', moldura or "")
            opcoes = baixar(combo.group(1), cache, erros) if combo else None
            distribuicoes = re.findall(r'value="(distribuicoes/[^"]+)"', opcoes or "")
            if not distribuicoes:
                erros.append((pagina, f"curso {codigo} sem distribuição curricular"))

            # Um curso pode ter várias distribuições (turno, campus). Todas têm o mesmo código.
            for distribuicao in distribuicoes:
                html = baixar(distribuicao, cache, erros)
                if html is None:
                    continue
                unidade, linhas = ler_distribuicao(html)
                curso = {"id": codigo, "nome": nome}
                if unidade:
                    unidades[id_unidade(unidade)] = unidade
                    curso["unidade"] = id_unidade(unidade)
                cursos[codigo] = curso
                for linha in linhas:
                    versoes.setdefault(linha[0], []).append((inicio, codigo, linha[1:]))

        # Etapa 2: uma entrada por código, com a ementa da versão escolhida.
        # O SIGA mantém versões antigas da mesma disciplina, e currículos velhos ainda
        # apontam para elas. Vale a versão citada pelo currículo que começou mais tarde.
        disciplinas, divergencias, extensao = [], [], 0
        for cod in sorted(versoes):
            usos = versoes[cod]
            pagina, nome, cr, teorica, pratica, ext = max(usos, key=lambda uso: uso[0])[2]

            # Sem o campo "unidade": o SIGA não publica quem oferece a disciplina, só a unidade
            # de cada curso. O site filtra por ela, através da lista "cursos".
            disciplina = {"cod": cod, "nome": nome}
            if cr is not None:
                disciplina["cr"] = cr
            # A extensão entra porque há disciplinas só de extensão, que sem ela pareceriam ter 0 h.
            horas = (("teorica", teorica), ("pratica", pratica), ("extensao", ext))
            ch = {k: v for k, v in horas if v is not None}
            if ch:
                disciplina["ch"] = ch
            extensao += bool(ext)

            html = baixar(pagina, cache, erros)
            ementa = ler_ementa(html) if html else None
            if ementa:
                disciplina["ementa"] = ementa
            disciplina["cursos"] = sorted({uso[1] for uso in usos})
            disciplinas.append(disciplina)

            # Só interessa ao relatório quando os números mudam entre versões.
            numeros = {uso[2][2:6] for uso in usos}
            if len(numeros) > 1:
                usado = (cr, teorica, pratica, ext)
                divergencias.append((cod, usado, numeros - {usado}))
    except Bloqueado as motivo:
        # Para tudo. O que já foi baixado está no cache e a próxima execução continua dali.
        interrompida = str(motivo)
        return None, erros, [], 0, interrompida

    dados = {
        "meta": {"instituicao": "UFRJ", "fonte": "SIGA", "gerado": date.today().isoformat()},
        "unidades": [{"id": i, "nome": n} for i, n in sorted(unidades.items())],
        "cursos": [cursos[c] for c in sorted(cursos)],
        "disciplinas": disciplinas,
    }
    return dados, erros, divergencias, extensao, None


# ---------------------------------------------------------------------------
# Relatório de cobertura
# ---------------------------------------------------------------------------
def relatorio(dados, erros, divergencias, extensao):
    d = dados["disciplinas"]
    sem_ementa = [x["cod"] for x in d if "ementa" not in x]
    linhas = [
        f"# Cobertura da coleta do SIGA ({dados['meta']['gerado']})",
        "",
        f"- Unidades: {len(dados['unidades'])}",
        f"- Cursos: {len(dados['cursos'])}",
        f"- Disciplinas: {len(d)}",
        f"- Com créditos: {sum('cr' in x for x in d)}",
        f"- Com carga horária: {sum('ch' in x for x in d)}",
        f"- Com ementa: {len(d) - len(sem_ementa)}",
        f"- Com horas de extensão: {extensao}",
        f"- Páginas com erro: {len(erros)}",
        "",
        "## Páginas com erro",
        *([f"- {BASE}{p}: {m}" for p, m in erros] or ["Nenhuma."]),
        "",
        "## Disciplinas sem ementa no SIGA",
        ", ".join(sem_ementa) or "Nenhuma.",
        "",
        "## Códigos com créditos ou horas diferentes entre currículos",
        "Formato: (créditos, teórica, prática, extensão). Foi usada a versão do currículo mais recente.",
        *([f"- {c}: usado {u}, descartado {sorted(o, key=str)}" for c, u, o in divergencias] or ["Nenhum."]),
    ]
    return "\n".join(linhas) + "\n"


# ---------------------------------------------------------------------------
# Execução
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    opcoes = argparse.ArgumentParser()
    opcoes.add_argument("--prefixo", default="3601", help="início do código do curso (3601 = Politécnica)")
    opcoes.add_argument("--saida", default="disciplinas.json")
    opcoes.add_argument("--cache", default="cache_siga")
    args = opcoes.parse_args()

    pasta = Path(args.cache)
    pasta.mkdir(exist_ok=True)
    dados, erros, divergencias, extensao, interrompida = coletar(args.prefixo, pasta)

    # Sem JSON parcial: um arquivo incompleto poderia ir para o site sem ninguém notar.
    if interrompida:
        raise SystemExit(f"Coleta interrompida: {interrompida}. Rode de novo mais tarde para continuar.")

    # A chave única é garantida pela construção. A conferência protege contra mudanças futuras no script.
    codigos = [x["cod"] for x in dados["disciplinas"]]
    assert len(codigos) == len(set(codigos)), "código de disciplina repetido"

    Path(args.saida).write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")
    texto = relatorio(dados, erros, divergencias, extensao)
    Path(args.saida).with_name("relatorio_cobertura.md").write_text(texto, encoding="utf-8")
    print(texto)
