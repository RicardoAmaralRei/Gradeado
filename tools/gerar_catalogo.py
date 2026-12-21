"""Gera o catalogo.json do Gradeado a partir do scraping do SIRA/SIGA (um JSON por curso).

Uso:
    python tools/gerar_catalogo.py PASTA_DOS_JSONS [saida]

PASTA_DOS_JSONS é a pasta com os arquivos 3601010900-engenharia-....json e o _indice.json.
A saída padrão é catalogo.json na raiz do repositório.

Por que existe: os arquivos do scraping somam cerca de 9 MB, com ementas e requisitos que o
site não usa. O catálogo guarda só o que a busca de matérias precisa (código, nome, cursos e
turmas com horário e professor), o que deixa o site leve no celular.
"""

# ---------- Imports e configuração ----------
import json
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# Dia da semana no formato do site: 0 = domingo ... 6 = sábado.
DIAS = {"dom": 0, "seg": 1, "ter": 2, "qua": 3, "qui": 4, "sex": 5, "sab": 6}

# Código do curso no SIGA -> nome do curso na lista do site (CURSOS em scripts.js).
# Ênfases, áreas e versões de currículo caem no curso "pai", porque o site só conhece estes nomes.
# Os de núcleo comum entram em vários cursos ao mesmo tempo.
CURSO_DO_SITE = {
    "3601010100": ["Engenharia Civil"], "3601010101": ["Engenharia Civil"],
    "3601010103": ["Engenharia Civil"], "3601010104": ["Engenharia Civil"],
    "3601010108": ["Engenharia Civil"], "3601010109": ["Engenharia Civil"],
    "3601010110": ["Engenharia Civil"],
    # Elétrica com ênfase em Eletrônica: habilitação de Elétrica (currículo próprio no SIGA).
    "3601010300": ["Engenharia Elétrica"],
    "3601010400": ["Engenharia Mecânica"],
    "3601010500": ["Engenharia Metalúrgica"],
    "3601010700": ["Engenharia de Produção"], "3601010701": ["Engenharia de Produção"],
    "3601010702": ["Engenharia de Produção"],
    "3601010800": ["Engenharia de Materiais"],
    "3601010900": ["Engenharia Eletrônica e de Computação"],
    "3601011000": ["Engenharia Ambiental"],
    "3601011500": ["Engenharia Elétrica"],
    "3601011600": ["Engenharia Naval e Oceânica"],
    "3601011700": ["Engenharia Nuclear"],
    "3601012000": ["Engenharia de Computação e Informação"],
    "3601013000": ["Engenharia de Controle e Automação"],
    "3601014000": ["Engenharia de Petróleo"],
    "3602010100": ["Engenharia Química"],
    "3602010300": ["Engenharia de Alimentos"],
    "3602010400": ["Engenharia de Bioprocessos"],
    "3101080000": ["Engenharia Matemática"],
    "3803070100": ["Engenharia Civil (Macaé)"], "3803070400": ["Engenharia Civil (Macaé)"],
    "3803070200": ["Engenharia Mecânica (Macaé)"], "3803070500": ["Engenharia Mecânica (Macaé)"],
    "3803070300": ["Engenharia de Produção (Macaé)"], "3803070600": ["Engenharia de Produção (Macaé)"],
}
POLI = [c for c in {n for l in CURSO_DO_SITE.values() for n in l}
        if "Macaé" not in c and c not in ("Engenharia Química", "Engenharia de Alimentos",
                                           "Engenharia de Bioprocessos", "Engenharia Matemática")]
MACAE = ["Engenharia Civil (Macaé)", "Engenharia Mecânica (Macaé)", "Engenharia de Produção (Macaé)"]
CURSO_DO_SITE["3601010000"] = sorted(POLI)   # Engenharia (Básico): ciclo básico da Poli
CURSO_DO_SITE["3803070000"] = MACAE          # núcleo comum de Macaé
CURSO_DO_SITE["3803070001"] = MACAE


# ---------- Funções auxiliares ----------
def sem_acento(s):
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def prof_curto(nome):
    """'FERNANDA DUARTE VILELA REIS DE OLIVEIRA' -> 'Fernanda Oliveira' (cabe no bloco da grade)."""
    p = [w.capitalize() for w in str(nome).split()]
    return f"{p[0]} {p[-1]}" if len(p) > 1 else "".join(p)


def periodo_site(p):
    """'2026-2' (formato do scraping) -> '2026.2' (formato do site)."""
    return str(p).replace("-", ".")


# ---------- Leitura e junção dos cursos ----------
def gerar(pasta, saida):
    pasta = Path(pasta)
    indice = json.loads((pasta / "_indice.json").read_text(encoding="utf-8"))
    disciplinas = {}          # código -> registro do catálogo
    sem_mapa = []             # cursos do scraping que não estão em CURSO_DO_SITE
    avisos = []

    for item in indice["cursos"]:
        dados = json.loads((pasta / item["arquivo"]).read_text(encoding="utf-8"))
        avisos += [a for a in dados.get("meta", {}).get("avisos", []) if a not in avisos]
        cursos = CURSO_DO_SITE.get(item["codigo_curso"])
        if cursos is None:
            sem_mapa.append(f'{item["codigo_curso"]} {item["nome"]}')
            cursos = []

        for d in dados["disciplinas"]:
            cod = str(d.get("codigo", "")).strip()
            if not cod:
                continue
            reg = disciplinas.setdefault(cod, {"cod": cod, "nome": d.get("nome", ""), "cursos": set(), "turmas": {}})
            reg["cursos"].update(cursos)
            # A mesma disciplina aparece em vários cursos, cada um com as turmas reservadas para ele.
            # Junta todas, sem repetir a mesma turma (mesmo período e mesmo número).
            for per, lista in (d.get("turmas") or {}).items():
                destino = reg["turmas"].setdefault(periodo_site(per), {})
                for t in lista:
                    chave = str(t.get("turma") or t.get("nome_turma"))
                    if chave in destino:
                        continue
                    aulas = []
                    for h in t.get("horarios", []):
                        dia = DIAS.get(sem_acento(str(h.get("dia", "")))[:3])
                        if dia is not None and h.get("inicio") and h.get("fim"):
                            aulas.append({"dia": dia, "ini": h["inicio"], "fim": h["fim"]})
                    destino[chave] = {
                        "nome": t.get("nome_turma", ""),
                        "prof": " / ".join(prof_curto(p) for p in t.get("professores", [])),
                        "aulas": sorted(aulas, key=lambda a: (a["dia"], a["ini"])),
                    }

    # ---------- Saída enxuta ----------
    lista = []
    for reg in sorted(disciplinas.values(), key=lambda r: r["cod"]):
        item = {"cod": reg["cod"], "nome": reg["nome"], "cursos": sorted(reg["cursos"])}
        turmas = {p: list(t.values()) for p, t in sorted(reg["turmas"].items()) if t}
        if turmas:
            item["turmas"] = turmas
        lista.append(item)

    periodos = sorted({p for r in lista for p in r.get("turmas", {})})
    saida_json = {
        "meta": {
            "gerado_em": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "extraido_em": indice.get("extraido_em"),
            "fonte": "SIRA/SIGA UFRJ (repositório público), via scraping",
            "periodos_com_turmas": periodos,
            "avisos": avisos,
        },
        "disciplinas": lista,
    }
    Path(saida).write_text(json.dumps(saida_json, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Resumo para conferir no terminal.
    n_turmas = {p: sum(len(r.get("turmas", {}).get(p, [])) for r in lista) for p in periodos}
    print(f"{len(lista)} disciplinas, turmas por período: {n_turmas}")
    print(f"tamanho: {Path(saida).stat().st_size / 1024:.0f} KB")
    if sem_mapa:
        print("ATENÇÃO, cursos sem correspondência no site (entram sem curso):", *sem_mapa, sep="\n  ")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    gerar(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else RAIZ / "catalogo.json")
