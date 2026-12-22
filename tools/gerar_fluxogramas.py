"""Gera os dados da aba Fluxograma a partir do scraping do SIRA/SIGA (um JSON por currículo).

Uso:
    python tools/gerar_fluxogramas.py PASTA_DOS_JSONS [pasta_de_saida]

Saída (padrão: fluxogramas/ na raiz do repositório):
  - index.json: lista de currículos (id, nome, versão) e um mapa código -> créditos de todas as
    disciplinas, usado para contar como livre escolha o que não pertence ao currículo;
  - um arquivo por currículo (<id>.json), carregado só quando a pessoa escolhe aquele currículo.
    Assim o site baixa uns 30 a 80 KB em vez de tudo de uma vez.

Cada currículo guarda:
  - obrigatórias com período, créditos, requisitos (P = pré, C = co-requisito), equivalências
    e a marca "rcs" nas que são Requisitos Curriculares Suplementares (projeto, estágio...);
  - optativas com categoria (r = escolha restrita, c = condicionada, l = livre), grupo,
    créditos, carga horária e requisitos;
  - o exigido por categoria, em créditos e em horas.
"""

# ---------- Imports ----------
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TIPO = {"optativa_escolha_restrita": "r", "optativa_escolha_condicionada": "c", "eletiva_livre_escolha": "l"}
# Requisitos Curriculares Suplementares têm código com letra na 4ª posição (EEWX00, EEWU00, EELX00).
# Conferido nos 37 currículos: a soma dos créditos dessas obrigatórias bate com o exigido pelo SIGA.
RCS = re.compile(r"^[A-Z]{3}[A-Z]\d\d$")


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


def equivalencias(lista):
    """["EEL330 = FIM230 + FIN231"] -> {"EEL330": [["FIM230", "FIN231"]]}"""
    out = {}
    for e in lista or []:
        m = re.match(r"\s*(\S+)\s*=\s*(.+)", e)
        if m:
            out.setdefault(m.group(1), []).append([c.strip() for c in m.group(2).split("+") if c.strip()])
    return out


def disciplina(x):
    """Campos comuns a obrigatórias e optativas, sem chaves vazias para o arquivo ficar menor."""
    ch = x.get("carga_horaria") or {}
    o = {"cod": x["codigo"], "nome": x["nome"], "cr": x.get("creditos") or 0, "ch": ch.get("total") or 0}
    # Carga horária por tipo (teórica, prática, extensão), só quando não é zero.
    # O site usa para mostrar a divisão entre créditos teóricos e práticos.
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
def ler_curriculo(arq, item):
    d = json.loads(arq.read_text(encoding="utf-8"))
    obrig, opt = [], []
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
            if cl.get("grupo"):
                o["grupo"] = cl["grupo"]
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

    turno = item.get("turno", "")
    return {
        "id": item["arquivo"].removesuffix(".json"),
        "codigo": item["codigo_curso"],
        "nome": item["nome"] + (f" ({turno})" if turno and turno != "Integral" else ""),
        "versao": item.get("versao_curriculo", ""),
        "exige": ex,
        "horas_grupos": horas_grupos,
        "obrig": sorted(obrig, key=lambda o: (o["per"], o["cod"])),
        "opt": sorted(opt, key=lambda o: o["cod"]),
    }


# ---------- Montagem ----------
def gerar(pasta, saida):
    pasta, saida = Path(pasta), Path(saida)
    saida.mkdir(parents=True, exist_ok=True)
    indice = json.loads((pasta / "_indice.json").read_text(encoding="utf-8"))
    lista, creditos = [], {}
    for item in indice["cursos"]:
        arq = pasta / item["arquivo"]
        cur = ler_curriculo(arq, item)
        (saida / f'{cur["id"]}.json').write_text(json.dumps(cur, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        lista.append({k: cur[k] for k in ("id", "codigo", "nome", "versao")})
        for x in json.loads(arq.read_text(encoding="utf-8"))["disciplinas"]:
            if x.get("creditos") is not None:
                creditos[x["codigo"]] = x["creditos"]
    lista.sort(key=lambda c: c["nome"])
    idx = {"meta": {"extraido_em": indice.get("extraido_em"), "fonte": "SIRA/SIGA UFRJ (repositório público)"},
           "curriculos": lista, "creditos": creditos}
    (saida / "index.json").write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tam = sum(f.stat().st_size for f in saida.glob("*.json")) / 1024
    print(f"{len(lista)} currículos em {saida}, {tam:.0f} KB no total")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    gerar(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else RAIZ / "fluxogramas")
