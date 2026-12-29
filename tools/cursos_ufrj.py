# Regras de nome de curso da UFRJ, usadas por preparar_materias.py (lista de cursos da Minha grade)
# e por gerar_fluxogramas.py (qual currículo abrir para cada curso). Ficam num módulo só para as
# duas listas nunca discordarem: o fluxograma acha o currículo pelo mesmo nome que a pessoa escolheu.

import re

# Nomes que o SIGA abrevia ou marca como ciclo básico, trocados pelo nome por extenso.
NOMES_CURSO = {
    "Biblioteconomia e Gestão de Unid Informação": "Biblioteconomia e Gestão de Unidades de Informação",
    "Biblioteconomia Gestão Unid Inform - Cid Univ": "Biblioteconomia e Gestão de Unidades de Informação (Cidade Universitária)",
    "Ciências Contábeis - Cid Univ": "Ciências Contábeis (Cidade Universitária)",
    "Gestão Pública Desenv Econômico e Social": "Gestão Pública para o Desenvolvimento Econômico e Social",
    "Ciências Biológicas: Microbiol e Imunologia": "Ciências Biológicas: Microbiologia e Imunologia",
    "Ciências Biológicas (Básico)": "Ciências Biológicas",
    "Comunicação Social (Básico)": "Comunicação Social",
}


def e_enfase(n):
    """Verdadeiro para ênfase, habilitação ou núcleo comum, pelo padrão do nome no SIGA."""
    if re.search(r"Ênf|Área:|\(NC\)|Núcleo Comum|Disciplinas Transversais|^Engenharia \(Básico\)$", n):
        return True
    # Nomes abreviados no SIGA são sempre de ênfase: "Eng Civil - ...", "CMT - ...", "Ciênc Biol: ...".
    if re.match(r"(CMT|GPDES|CB)[- :]|Eng |Mat Aplicada|Ciênc Biol|Ciênc Contábeis|Bac em Letras", n):
        return True
    # "Música - Piano", "Astronomia - Astrofísica": habilitação. Exceções: campus, EAD e cursos próprios.
    return bool(re.match(r"(Música|Astronomia|Nanotecnologia|Artes Cênicas|Comunicação Social|Ciências Biológicas) - ", n)
                and not re.search(r" - (M|X|EAD)$|Direção Teatral|Modalidade Médica$", n))


def nome_base(n):
    """Nome do SIGA -> nome mostrado na Minha grade. Os sufixos "- M" e "- X" viram "(Macaé)"
    e "(Xerém)", que é o nome que os perfis antigos já usam."""
    n = NOMES_CURSO.get(n, n)
    return re.sub(r" - M$", " (Macaé)", re.sub(r" - X$", " (Xerém)", n))


def curso_de(codigo, cursos):
    """Curso da Minha grade a que pertence um código de currículo, e se o código é o do próprio
    curso (True) ou de uma ênfase dele (False). Devolve (None, False) quando não há curso.
    cursos: {código de 10 dígitos: nome no SIGA}, da coleta da aba Matérias.
    Uma ênfase pertence ao primeiro código acima dela que não é ênfase, zerando os dígitos de dois
    em dois a partir do fim: 3601010101 (Civil ênfase Estruturas) -> 3601010100 (Engenharia Civil),
    3203010100 (Música Piano) -> 3203010000 (Música)."""
    n = cursos.get(codigo)
    if n and not e_enfase(n):
        return nome_base(n), True
    for k in (8, 6, 4):
        pai = cursos.get(codigo[:k] + "0" * (10 - k))
        if pai and not e_enfase(pai):
            return nome_base(pai), False
    return None, False
