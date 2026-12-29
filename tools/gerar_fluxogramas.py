"""Gera os dados da aba Fluxograma a partir da coleta do SIGA (tools/coleta_siga.py --fluxogramas).

Uso:
    python tools/gerar_fluxogramas.py PASTA_DOS_JSONS [materias/ufrj.json] [pasta_de_saida]

Entrada: a pasta com _indice.json e um JSON por distribuição curricular (turno ou polo), e o
catálogo da aba Matérias (materias/ufrj.json), de onde saem os créditos de qualquer disciplina da
UFRJ, a unidade de cada curso e o nome do curso na Minha grade.

Saída (padrão: fluxogramas/ na raiz do repositório):
  - index.json: lista de currículos (id, código, nome, versão, unidade, curso) e um mapa
    código -> créditos de todas as disciplinas do catálogo, usado na livre escolha;
  - um arquivo por currículo (<id>.json), carregado só quando a pessoa escolhe aquele currículo.

Cada currículo guarda:
  - obrigatórias com período, créditos, requisitos (P = pré, C = co-requisito), equivalências
    e a marca "rcs" nas que são Requisitos Curriculares Suplementares (projeto, estágio...);
  - optativas com categoria (r = escolha restrita, c = condicionada), grupo, créditos, carga
    horária e requisitos;
  - o exigido por categoria, em créditos e em horas;
  - v4.5: as equivalências do currículo (quadros "Equações de Equivalência" e "Equivalências por
    Código Anterior"), a referência de créditos por grupo de escolha restrita e avisos.
"""

# ---------- Imports ----------
import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cursos_ufrj import curso_de  # noqa: E402  (precisa do sys.path acima)

# ---------- Constantes ----------
TIPO = {"optativa_escolha_restrita": "r", "optativa_escolha_condicionada": "c", "eletiva_livre_escolha": "l"}
# Requisitos Curriculares Suplementares têm código com letra na 4ª posição (EEWX00, EEWU00, EELX00).
# A coleta conferiu nos 322 arquivos: a soma dessas obrigatórias bate com o exigido pelo SIGA.
RCS = re.compile(r"^[A-Z]{3}[A-Z]\d\d$")
CODIGO = re.compile(r"[A-Z]{3}[A-Z0-9]\d{2}")

# Páginas em que o SIGA troca "Para fazer jus ao grau" por "Relação de créditos do núcleo comum":
# o total é o do ciclo básico, não o do diploma. A coleta não marca isso no arquivo, então a lista
# vem do relatório dela (relatorio_fluxogramas.md, seção 4).
NUCLEO_COMUM = {"3202050000", "3519010000", "3303010000", "3204020000", "3203010000"}
AVISO_NUCLEO = ("Este é o currículo do ciclo básico: o total exigido é o do ciclo, não o do diploma. "
                "Depois dele, a pessoa segue para a habilitação ou ênfase.")
# Medicina no Rio e em Macaé: o internato aparece como obrigatórias de período, mas são rodízios.
MEDICINA = {"3501010000", "3803050000"}
AVISO_MEDICINA = ("O internato aparece nos últimos períodos como obrigatórias comuns, mas na prática é "
                  "feito em rodízio, então a ordem das colunas não é a ordem real.")


# ---------- Funções auxiliares ----------
def exigido(curso):
    """Requisitos de integralização -> {categoria: {"cr": créditos, "h": horas mínimas}}."""
    out = {}
    for r in curso.get("requisitos_integralizacao", []):
        item = r.get("item", "")
        k = ("o" if "Obrigat" in item else "s" if "Suplementar" in item else "r" if "Restrita" in item
             else "c" if "Condicionada" in item else "l" if "Livre" in item else "t" if item == "Total" else None)
        if k:
            out[k] = {"cr": r.get("creditos") or 0, "h": r.get("minimo_horas") or 0}
    return out


def lados(texto):
    """'IQA470 + IQA471 = IQA115' -> (['IQA470', 'IQA471'], ['IQA115']). Linha fora do padrão -> None."""
    if texto.count("=") != 1:
        return None
    esq, dir_ = (CODIGO.findall(t) for t in texto.split("="))
    return (esq, dir_) if esq and dir_ else None


def equivalencias(lista):
    """Equivalências de um requisito -> {código exigido: [alternativas]}.
    O lado com um código só é o requisito, e o outro lado é a alternativa. Assim entram também
    as 6 linhas com soma à esquerda (ex.: "IQA470 + IQA471 = IQA115", requisito IQA115), que a
    versão anterior ignorava porque esperava um código só antes do "="."""
    out = {}
    for e in lista or []:
        l = lados(e)
        if not l:
            continue
        esq, dir_ = l
        for chave, alt in ((esq, dir_), (dir_, esq)):
            if len(chave) == 1 and alt not in out.setdefault(chave[0], []):
                out[chave[0]].append(alt)
                break
    return out


def grupo_limpo(g):
    """Em 17 currículos o SIGA escreve "Grupo : HUMANAS" e "Grupo :1". Sem os dois-pontos, o nome
    fica igual ao dos currículos que o site já tinha ("Grupo 1"), e os ids salvos continuam valendo."""
    return re.sub(r"^Grupo\s*:\s*", "Grupo ", g or "").strip()


def slug(texto):
    """Mesmo formato dos nomes de arquivo da coleta, para ids novos ficarem no mesmo padrão."""
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def disciplina(x):
    """Campos comuns a obrigatórias e optativas, sem chaves vazias para o arquivo ficar menor."""
    ch = x.get("carga_horaria") or {}
    o = {"cod": x["codigo"], "nome": x["nome"], "cr": x.get("creditos") or 0, "ch": ch.get("total") or 0}
    # Carga horária por tipo (teórica, prática, extensão), só quando não é zero.
    for k, curto in (("teorica", "ht"), ("pratica", "hp"), ("extensao", "he")):
        if ch.get(k):
            o[curto] = ch[k]
    req = [[r["codigo"], r["tipo"]] for r in x.get("requisitos", [])]
    if req:
        o["req"] = req
    eq = equivalencias(x.get("equivalencias_requisitos"))
    if eq:
        o["eq"] = eq
    return o


# ---------- Um currículo ----------
def ler_curriculo(d, item, meta):
    """d: JSON da coleta. item: linha do _indice.json. meta: unidade e curso do catálogo."""
    obrig, opt, vistos = [], [], set()
    for x in d["disciplinas"]:
        cl = x["classificacao"]
        if cl["tipo"] == "obrigatoria":
            o = disciplina(x)
            o["per"] = cl.get("periodo_recomendado") or 0
            if RCS.match(o["cod"]):
                o["rcs"] = 1
            obrig.append(o)
        elif cl["tipo"] in TIPO:
            o = disciplina(x)
            o["tipo"] = TIPO[cl["tipo"]]
            g = grupo_limpo(cl.get("grupo"))
            if g:
                o["grupo"] = g
            # EEWX31 e EEWY32 aparecem em dois grupos na mesma página. O site guarda uma disciplina
            # por código, então vale o primeiro grupo, como na versão anterior dos arquivos.
            if o["cod"] in vistos:
                continue
            vistos.add(o["cod"])
            opt.append(o)

    ex = exigido(d["curso"])
    # Grupos de escolha restrita em que nenhuma disciplina vale crédito são de atividades
    # medidas em horas (ACE, atividades complementares, extensão). As horas exigidas delas são
    # o mínimo de horas da escolha restrita menos as horas das disciplinas com crédito
    # (15 h por crédito). Na EEC: 525 h - 8 créditos x 15 h = 405 h, como no fluxograma do DEL.
    grupos = {}
    for o in opt:
        if o["tipo"] == "r":
            grupos.setdefault(o.get("grupo", ""), []).append(o)
    horas_grupos = sorted(g for g, l in grupos.items() if l and all(o["cr"] == 0 for o in l))
    r = ex.get("r", {"cr": 0, "h": 0})
    ex["a"] = {"cr": 0, "h": max(0, r["h"] - r["cr"] * 15) if horas_grupos else 0}

    # Referência de créditos por grupo: soma das linhas "Atividades Academicas Optativas (Grupo...)"
    # dos períodos. O SIGA não publica isso como exigência, só como sugestão de quanto cursar de cada
    # grupo em cada período, então o site mostra o número e não bloqueia nada com ele.
    # Só faz sentido com dois ou mais grupos com crédito: com um só, é o próprio total da categoria.
    ref = {}
    for a in d["curso"].get("atividades_optativas", []):
        g = grupo_limpo(a.get("grupo"))
        if a.get("creditos") and g in grupos and g not in horas_grupos:
            ref[g] = ref.get(g, 0) + a["creditos"]
    if len(ref) < 2:
        ref = {}

    # Equivalências do currículo: [[lado esquerdo], [lado direito]], na ordem do SIGA. Cada lado
    # pode ter soma. Linhas repetidas (117 na coleta toda) entram uma vez só.
    eqc = []
    for e in d["curso"].get("equivalencias_curriculo", []):
        l = lados(e["texto"])
        if l and list(l) not in eqc:
            eqc.append(list(l))

    turno = item.get("turno", "")
    cur = {
        "id": item["arquivo"].removesuffix(".json"),
        "codigo": item["codigo_curso"],
        "nome": item["nome"] + (f" ({turno})" if turno and turno != "Integral" else ""),
        "versao": item.get("versao_curriculo", ""),
        "exige": ex,
        "horas_grupos": horas_grupos,
        "obrig": sorted(obrig, key=lambda o: (o["per"], o["cod"])),
        "opt": sorted(opt, key=lambda o: o["cod"]),
    }
    if ref:
        cur["ref_grupos"] = ref
    if eqc:
        cur["eqc"] = eqc
    # Situação no SIGA ("Ativo" ou "Em desativação"), como está na página. "Ativo" não garante que o
    # curso recebe ingressantes (a Licenciatura em Psicologia consta como ativa, mas foi extinta),
    # então o site só destaca "Em desativação" e nunca promete vaga.
    if item.get("situacao"):
        cur["situacao"] = item["situacao"]
    aviso = AVISO_NUCLEO if cur["codigo"] in NUCLEO_COMUM else AVISO_MEDICINA if cur["codigo"] in MEDICINA else ""
    if aviso:
        cur["aviso"] = aviso
    cur.update({k: v for k, v in meta.items() if v})
    return cur


# ---------- Cursos a distância ----------
def agrupar_polos(curriculos):
    """Nos cursos a distância o SIGA repete a distribuição para cada polo: 56 arquivos com só 10
    conteúdos diferentes. Fica um currículo por conteúdo. O maior grupo leva o nome sem polo e um id
    sem polo; os que diferem levam o nome dos polos, porque para eles a escolha importa."""
    por_cod = {}
    for c in curriculos:
        por_cod.setdefault(c["codigo"], []).append(c)
    saida = []
    for cod, lista in por_cod.items():
        if len(lista) == 1 or not all(re.search(r" - EAD \(.+\)$", c["nome"]) for c in lista):
            saida += lista
            continue
        conteudo = {}
        for c in lista:
            chave = json.dumps({k: c[k] for k in ("exige", "obrig", "opt")} | {"eqc": c.get("eqc")}, sort_keys=True)
            conteudo.setdefault(chave, []).append(c)
        grupos = sorted(conteudo.values(), key=len, reverse=True)
        for i, g in enumerate(grupos):
            polos = [re.search(r" - EAD \((.+)\)$", c["nome"]).group(1) for c in g]
            base = re.sub(r" \(.+\)$", "", g[0]["nome"])          # "Licenciatura em Física - EAD"
            novo = dict(g[0])
            if i == 0:
                novo["nome"] = base if len(grupos) == 1 else base + " (demais polos)"
                novo["id"] = f'{cod}-{slug(base)}'
            else:
                novo["nome"] = f'{base} ({", ".join(sorted(polos))})'
            novo["polos"] = sorted(polos)
            saida.append(novo)
    return saida


# ---------- Montagem ----------
def gerar(pasta, catalogo, saida):
    pasta, saida = Path(pasta), Path(saida)
    indice = json.loads((pasta / "_indice.json").read_text(encoding="utf-8"))
    cat = json.loads(Path(catalogo).read_text(encoding="utf-8"))

    # Do catálogo: unidade e curso da Minha grade de cada código de currículo, e créditos de tudo.
    nome_unidade = {u["id"]: u["nome"] for u in cat["unidades"]}
    nomes_siga = {c["id"]: c["nome"] for c in cat["cursos"]}
    unidade_de = {c["id"]: nome_unidade.get(c.get("unidade"), "") for c in cat["cursos"]}

    curriculos, vazios = [], []
    for item in indice["cursos"]:
        d = json.loads((pasta / item["arquivo"]).read_text(encoding="utf-8"))
        # Quatro páginas do SIGA não têm nenhuma disciplina (todas as exigências são zero).
        # O fluxograma ficaria vazio, então elas não entram na lista.
        if not d["disciplinas"]:
            vazios.append(item["arquivo"])
            continue
        cod = item["codigo_curso"]
        curso, proprio = curso_de(cod, nomes_siga)
        # "base": o código é o do próprio curso, e não de uma ênfase. O site prefere esse currículo
        # quando abre o fluxograma pela primeira vez para quem escolheu o curso na Minha grade.
        meta = {"unidade": unidade_de.get(cod, ""), "curso": curso, "base": 1 if proprio else 0}
        curriculos.append(ler_curriculo(d, item, meta))
    curriculos = agrupar_polos(curriculos)

    ids = [c["id"] for c in curriculos]
    assert len(ids) == len(set(ids)), "dois currículos com o mesmo id"

    # A pasta é limpa antes, para não sobrar currículo que saiu (polos agrupados, vazios).
    saida.mkdir(parents=True, exist_ok=True)
    for f in saida.glob("*.json"):
        f.unlink()
    for cur in curriculos:
        (saida / f'{cur["id"]}.json').write_text(json.dumps(cur, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Créditos: os do catálogo, que já usa a versão do currículo mais recente quando o mesmo código
    # tem valores diferentes (MCW120, EEA601...). Antes valia o último currículo lido, o que
    # dependia da ordem dos arquivos. Os códigos que só aparecem nos currículos completam o mapa.
    creditos = {}
    for item in indice["cursos"]:
        for x in json.loads((pasta / item["arquivo"]).read_text(encoding="utf-8"))["disciplinas"]:
            if x.get("creditos") is not None:
                creditos[x["codigo"]] = x["creditos"]
    for x in cat["disciplinas"]:
        if x.get("cr") is not None:
            creditos[x["cod"]] = x["cr"]

    campos = ("id", "codigo", "nome", "versao", "unidade", "curso", "base", "situacao")
    lista = sorted(({k: c[k] for k in campos if c.get(k)} for c in curriculos), key=lambda c: c["nome"])
    idx = {"meta": {"extraido_em": indice.get("extraido_em"), "fonte": "SIGA UFRJ (repositório público)"},
           "curriculos": lista, "creditos": dict(sorted(creditos.items()))}
    (saida / "index.json").write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    tam = sum(f.stat().st_size for f in saida.glob("*.json")) / 1024
    print(f"{len(lista)} currículos em {saida}, {tam:.0f} KB no total")
    print(f"Sem disciplina, fora da lista: {', '.join(vazios) or 'nenhum'}")
    sem = [c["id"] for c in curriculos if not c.get("curso")]
    print(f"Sem curso da Minha grade ({len(sem)}): {', '.join(sem)}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    gerar(sys.argv[1],
          sys.argv[2] if len(sys.argv) > 2 else RAIZ / "materias" / "ufrj.json",
          sys.argv[3] if len(sys.argv) > 3 else RAIZ / "fluxogramas")
