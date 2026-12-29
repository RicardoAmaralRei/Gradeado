# Prepara o JSON gerado pelo coleta_siga.py para a aba Matérias do site:
#   materias/<inst>.json                   busca e filtros (sem ementa), carregado ao abrir a aba
#   materias/<inst>-ementas/<PREFIXO>.json ementas agrupadas pelas 3 letras do código (MAC, EEL...),
#                                          e cada ficha baixa só o grupo dela
# Com a UFRJ inteira as ementas passam de 3 MB. Num arquivo só, a primeira ficha no celular
# demorava. Por prefixo, cada arquivo fica com poucas dezenas de KB.
#
# Também corrige os nomes de unidade que o SIGA publica sem acento, com sufixo de centro
# ("/CCJE") ou como lista de siglas quando o curso é de várias unidades ("If / poli / ima").
# A correção fica aqui, e não na coleta, para não precisar raspar o SIGA de novo para mudar um nome.
#
# Uso: python tools/preparar_materias.py disciplinas.json ufrj

import json
import shutil
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# Nomes de unidade exibidos no site, pelo id que a coleta gera. Id fora daqui mantém o nome do SIGA.
# Cursos de várias unidades levam o nome do curso com "(multiunidade)", porque a lista de siglas
# não diz nada para quem não conhece a UFRJ.
# ---------------------------------------------------------------------------
NOMES = {
    "COLEGIADO_DE_ENSINO_DE_GRADUACAO_MACAE": "Campus Macaé",
    "COLEGIADO_DE_ENSINO_DE_GRADUACAO_XEREM": "Campus Duque de Caxias (Xerém)",
    "ESCOLA_DE_QUIMICA": "Escola de Química",
    "FACULDADE_DE_ADMINISTRACAO_E_CIENCIAS_CONTABEIS_CCJE": "Faculdade de Administração e Ciências Contábeis",
    "FACULDADE_DE_FARMACIA": "Faculdade de Farmácia",
    "IF_POLI_IMA_IBCCF": "Nanotecnologia (multiunidade)",
    "INSTITUTO_DE_ECONOMIA_IE_CCJE": "Instituto de Economia",
    "INSTITUTO_DE_FILOSOFIA_E_CIENCIAS_SOCIAIS": "Instituto de Filosofia e Ciências Sociais",
    "INSTITUTO_DE_FISICA": "Instituto de Física",
    "INSTITUTO_DE_GEOCIENCIAS": "Instituto de Geociências",
    "INSTITUTO_DE_MATEMATICA": "Instituto de Matemática",
    "INSTITUTO_DE_QUIMICA": "Instituto de Química",
    "INSTITUTO_DE_RELACOES_INTERNACIONAIS_E_DEFESA_CCJE": "Instituto de Relações Internacionais e Defesa",
    "IPUB_FAC_MEDICINA_MATERNIDADE_ESCOLA_EEFD_ESC_MUSICA": "Musicoterapia (multiunidade)",
    "MULTIDISCIPLINAR": "Disciplinas transversais (multidisciplinar)",
    "OBSERVATORIO_DO_VALONGO": "Observatório do Valongo",
    "OBSERV_VALONGO_INST_FISICA_INST_MATEMATICA_INST_GEOCIENCIAS": "Ciências Matemáticas e da Terra (multiunidade)",
}

entrada, inst = sys.argv[1], sys.argv[2]
dados = json.loads(Path(entrada).read_text(encoding="utf-8"))

# ---------------------------------------------------------------------------
# Unidades: nome corrigido e ordem alfabética, que é a ordem do filtro no site
# ---------------------------------------------------------------------------
for u in dados["unidades"]:
    u["nome"] = NOMES.get(u["id"], u["nome"])
# casefold: sem ele "Escola Politécnica" vinha antes de "Escola de ..." (maiúscula antes de minúscula).
dados["unidades"].sort(key=lambda u: u["nome"].casefold())

# ---------------------------------------------------------------------------
# Nomes de disciplina: o SIGA guarda alguns com a primeira letra minúscula quando o título começa
# com artigo ou abreviação ("a Fábula de Esopo", "at Av Proj Urbano e Infra"). Só a primeira letra
# vira maiúscula. Abreviações não são expandidas, porque não há fonte para o nome completo.
# ---------------------------------------------------------------------------
for d in dados["disciplinas"]:
    for campo in ("nome", "nome_completo"):
        if d.get(campo, "")[:1].islower():
            d[campo] = d[campo][0].upper() + d[campo][1:]
# nome_completo, nome_origem ("oficial" ou "deduzido"), nome_fonte e a lista fontes_nomes vêm da
# pesquisa de nomes por extenso e passam para o site como estão (materias.js decide como mostrar).

# ---------------------------------------------------------------------------
# Ementas: saem do arquivo principal e vão para um arquivo por prefixo do código
# ---------------------------------------------------------------------------
grupos = {}
for d in dados["disciplinas"]:
    if "ementa" in d:
        grupos.setdefault(d["cod"][:3], {})[d["cod"]] = d.pop("ementa")

pasta = Path(__file__).resolve().parent.parent / "materias"
pasta.mkdir(exist_ok=True)
# separators sem espaço: o site baixa esses arquivos, então cada byte conta.
compacto = dict(ensure_ascii=False, separators=(",", ":"))
(pasta / f"{inst}.json").write_text(json.dumps(dados, **compacto), encoding="utf-8")

# ---------------------------------------------------------------------------
# Índice de busca da Minha grade: materias/<inst>-busca.json (v4.6)
# A busca do formulário usava só o catalogo.json das engenharias (1.864 disciplinas), e a livre
# escolha de outros cursos não aparecia. Aqui vão todas, só com código e nome, para o arquivo ficar
# leve: os créditos o site já tem no índice dos fluxogramas, e as turmas, no catalogo.json.
# Cada linha: [código, nome mostrado, outro nome para a busca]. O nome mostrado segue a regra da aba
# Matérias (por extenso só quando oficial ou revisado). O terceiro campo é o nome do SIGA ou o
# provável, quando diferente, para a busca achar pelos dois; sem ele a linha tem só dois campos.
# ---------------------------------------------------------------------------
busca = []
for d in dados["disciplinas"]:
    completo = d.get("nome_completo")
    exib = completo if completo and d.get("nome_origem") in ("oficial", "revisado") else d["nome"]
    outro = d["nome"] if exib != d["nome"] else (completo or "")
    busca.append([d["cod"], exib] + ([outro] if outro and outro != exib else []))
(pasta / f"{inst}-busca.json").write_text(json.dumps(busca, **compacto), encoding="utf-8")

# A pasta é recriada inteira, para não sobrar prefixo que deixou de existir.
pasta_em = pasta / f"{inst}-ementas"
shutil.rmtree(pasta_em, ignore_errors=True)
pasta_em.mkdir()
for prefixo, ementas in grupos.items():
    (pasta_em / f"{prefixo}.json").write_text(json.dumps(ementas, **compacto), encoding="utf-8")
# O arquivo único das versões antigas, se ainda existir, sai para o site não servir dado velho.
(pasta / f"{inst}-ementas.json").unlink(missing_ok=True)

# ---------------------------------------------------------------------------
# Lista de cursos da Minha grade: materias/<inst>-cursos.js
# A Minha grade e o filtro do Comparar agrupam as pessoas pelo nome do curso. Ênfases, habilitações
# e núcleos comuns ficam de fora, senão colegas do mesmo curso (Civil Estruturas e Civil Geotecnia)
# apareceriam separados. Bacharelado, licenciatura, EAD e outro campus continuam separados, porque
# são cursos diferentes. Lista aprovada pelo Ricardo em dez/2026 (lista_cursos_proposta.txt).
# Os sufixos "- M" e "- X" viram "(Macaé)" e "(Xerém)": é o nome que os perfis antigos já usam.
# Sai como módulo JS, e não JSON, para o site ter a lista já ao carregar, antes de ler o perfil.
# ---------------------------------------------------------------------------
# As regras de nome ficam em tools/cursos_ufrj.py, junto com o gerador dos fluxogramas.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cursos_ufrj import e_enfase, nome_base
nome_unidade = {u["id"]: u["nome"] for u in dados["unidades"]}
# v4.6: curso sem nenhuma disciplina no SIGA também sai. São páginas de ciclo básico vazias
# ("Bacharelado em Letras" e "Letras"): quem faz Letras está numa habilitação, como Português-Inglês.
com_disciplina = {c for d in dados["disciplinas"] for c in d.get("cursos", [])}
base = {}
for c in dados["cursos"]:
    if e_enfase(c["nome"]) or c["id"] not in com_disciplina:
        continue
    n = nome_base(c["nome"])
    lista = base.setdefault(nome_unidade[c["unidade"]], [])
    if n not in lista:
        lista.append(n)
base = {u: sorted(l, key=str.casefold) for u, l in sorted(base.items(), key=lambda x: x[0].casefold())}
(pasta / f"{inst}-cursos.js").write_text(
    "// Gerado por tools/preparar_materias.py. Não edite à mão: rode o script de novo.\n"
    f"export const CURSOS = {json.dumps(base, ensure_ascii=False, indent=1)};\n", encoding="utf-8")

total = sum(len(e) for e in grupos.values())
print(f"{len(dados['disciplinas'])} disciplinas, {total} ementas em {len(grupos)} arquivos, {sum(map(len, base.values()))} cursos na Minha grade")
