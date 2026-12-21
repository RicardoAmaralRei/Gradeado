"""Gera o fluxogramas.json do Gradeado a partir do scraping do SIRA/SIGA (um JSON por currículo).

Uso:
    python tools/gerar_fluxogramas.py PASTA_DOS_JSONS [saida]

Para cada currículo guarda só o que a aba Fluxograma precisa:
  - obrigatórias com período recomendado, créditos e requisitos (P = pré, C = co-requisito);
  - equivalências de requisitos, que o SIGA aceita no lugar do código pedido
    (ex.: "EEL330 = FIM230 + FIN231" quer dizer que FIM230 e FIN231 juntas valem por EEL330);
  - a categoria de cada optativa (restrita, condicionada, livre), para somar créditos;
  - os créditos exigidos por categoria (requisitos de integralização).
E, fora dos currículos, um mapa código -> créditos de todas as disciplinas, para contar
como livre escolha uma disciplina aprovada que não pertence ao currículo.
"""

# ---------- Imports ----------
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
# Categoria de optativa no scraping -> letra curta usada no JSON do site.
TIPO = {"optativa_escolha_restrita": "r", "optativa_escolha_condicionada": "c", "eletiva_livre_escolha": "l"}


# ---------- Leitura de um currículo ----------
def creditos_exigidos(curso):
    """Lê os requisitos de integralização e devolve {categoria: créditos}."""
    out = {}
    for r in curso.get("requisitos_integralizacao", []):
        item, cr = r.get("item", ""), r.get("creditos") or 0
        if "Obrigat" in item:
            out["o"] = cr
        elif "Restrita" in item:
            out["r"] = cr
        elif "Condicionada" in item:
            out["c"] = cr
        elif "Livre" in item:
            out["l"] = cr
        elif "Suplementar" in item:
            out["s"] = cr
        elif item == "Total":
            out["t"] = cr
    return out


def equivalencias(lista):
    """["EEL330 = FIM230 + FIN231", "EEL330 = FIN231"] -> {"EEL330": [["FIM230","FIN231"], ["FIN231"]]}"""
    out = {}
    for e in lista or []:
        m = re.match(r"\s*(\S+)\s*=\s*(.+)", e)
        if m:
            out.setdefault(m.group(1), []).append([c.strip() for c in m.group(2).split("+") if c.strip()])
    return out


def ler_curriculo(arq, item):
    d = json.loads(arq.read_text(encoding="utf-8"))
    obrig, opt = [], {}
    for x in d["disciplinas"]:
        tipo = x["classificacao"]["tipo"]
        if tipo == "obrigatoria":
            reqs = [[r["codigo"], r["tipo"]] for r in x.get("requisitos", [])]
            o = {"cod": x["codigo"], "nome": x["nome"], "cr": x.get("creditos") or 0,
                 "per": x["classificacao"].get("periodo_recomendado") or 0, "req": reqs}
            eq = equivalencias(x.get("equivalencias_requisitos"))
            if eq:
                o["eq"] = eq
            obrig.append(o)
        elif tipo in TIPO:
            opt[x["codigo"]] = TIPO[tipo]
    turno = item.get("turno", "")
    rotulo = item["nome"] + (f" ({turno})" if turno and turno != "Integral" else "")
    return {
        "id": item["arquivo"].removesuffix(".json"),
        "codigo": item["codigo_curso"],
        "nome": rotulo,
        "versao": item.get("versao_curriculo", ""),
        "campus": item.get("campus", ""),
        "exige": creditos_exigidos(d["curso"]),
        "obrig": sorted(obrig, key=lambda o: (o["per"], o["cod"])),
        "opt": opt,
    }


# ---------- Montagem ----------
def gerar(pasta, saida):
    pasta = Path(pasta)
    indice = json.loads((pasta / "_indice.json").read_text(encoding="utf-8"))
    curriculos, creditos = [], {}
    for item in indice["cursos"]:
        arq = pasta / item["arquivo"]
        curriculos.append(ler_curriculo(arq, item))
        for x in json.loads(arq.read_text(encoding="utf-8"))["disciplinas"]:
            if x.get("creditos") is not None:
                creditos[x["codigo"]] = x["creditos"]
    curriculos.sort(key=lambda c: c["nome"])
    out = {"meta": {"extraido_em": indice.get("extraido_em"), "fonte": "SIRA/SIGA UFRJ (repositório público)"},
           "curriculos": curriculos, "creditos": creditos}
    Path(saida).write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(curriculos)} currículos, {len(creditos)} disciplinas com créditos, "
          f"{Path(saida).stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    gerar(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else RAIZ / "fluxogramas.json")
