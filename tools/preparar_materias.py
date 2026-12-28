# Separa o JSON gerado pelo coleta_siga.py em dois arquivos para a aba Matérias do site:
#   materias/<inst>.json          busca e filtros (sem ementa), carregado ao abrir a aba
#   materias/<inst>-ementas.json  só as ementas, carregado na primeira ficha aberta
# A ementa é mais da metade do tamanho, e quem só pesquisa não precisa baixá-la.
#
# Uso: python tools/preparar_materias.py disciplinas.json ufrj

import json
import sys
from pathlib import Path

entrada, inst = sys.argv[1], sys.argv[2]
dados = json.loads(Path(entrada).read_text(encoding="utf-8"))

ementas = {}
for d in dados["disciplinas"]:
    # pop tira a ementa do arquivo principal e a guarda no arquivo das ementas.
    if "ementa" in d:
        ementas[d["cod"]] = d.pop("ementa")

pasta = Path(__file__).resolve().parent.parent / "materias"
pasta.mkdir(exist_ok=True)
# separators sem espaço: o site baixa esses arquivos, então cada byte conta.
compacto = dict(ensure_ascii=False, separators=(",", ":"))
(pasta / f"{inst}.json").write_text(json.dumps(dados, **compacto), encoding="utf-8")
(pasta / f"{inst}-ementas.json").write_text(json.dumps(ementas, **compacto), encoding="utf-8")
print(f"{len(dados['disciplinas'])} disciplinas, {len(ementas)} ementas")
