"""Converte a lista bruta (Abelhas SF) no CSV de seed, sem duplicar espécie."""
import csv
from pathlib import Path

ORIGEM = Path(__file__).with_name("lista-primaria.csv")
DESTINO = (
    Path(__file__).resolve().parents[3]
    / "backend"
    / "src"
    / "main"
    / "resources"
    / "seed"
    / "abelhas-brasil.csv"
)
NOMES = Path(__file__).with_name("nomes-populares.csv")

RAIZ = "Meliponini"
FONTE = "abelhassf"


def limpar(texto: str) -> str:
    return " ".join((texto or "").replace(";", ",").split())


def binomial_ok(nome: str, genero: str) -> bool:
    partes = nome.split()
    if len(partes) < 2 or len(partes) > 3:
        return False
    if genero and partes[0].lower() != genero.lower():
        return False
    return partes[0][:1].isupper() and partes[1][:1].islower()


def main() -> None:
    especies: dict[str, dict[str, object]] = {}
    ordem_genero: list[str] = []
    vistos_genero: set[str] = set()

    with ORIGEM.open(encoding="utf-8", newline="") as handle:
        leitor = csv.DictReader(handle)
        for row in leitor:
            genero = limpar(row.get("genero", ""))
            cientifico = limpar(row.get("nome_cientifico", ""))
            popular = limpar(row.get("nome_popular", ""))
            regiao = limpar(row.get("regiao", ""))
            if not binomial_ok(cientifico, genero):
                continue
            if genero not in vistos_genero:
                vistos_genero.add(genero)
                ordem_genero.append(genero)
            chave = cientifico.lower()
            atual = especies.get(chave)
            if atual is None:
                especies[chave] = {
                    "nome": cientifico,
                    "genero": genero,
                    "populares": [popular] if popular else [],
                    "regioes": [regiao] if regiao else [],
                }
            else:
                populares = atual["populares"]
                regioes = atual["regioes"]
                if popular and popular not in populares:
                    populares.append(popular)
                if regiao and regiao not in regioes:
                    regioes.append(regiao)

    linhas: list[tuple[str, str, str]] = []
    for genero in ordem_genero:
        linhas.append((genero, "GENUS", RAIZ))
        for dados in especies.values():
            if dados["genero"] != genero:
                continue
            linhas.append((str(dados["nome"]), "SPECIES", genero))

    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    with DESTINO.open("w", encoding="utf-8", newline="\n") as saida:
        saida.write(
            "catalogo;nome;tipo;pai;dieta;pais_codigo;pais_nome;inicio_ma;fim_ma;status;idade;localidade;fonte\n"
        )
        for nome, tipo, pai in linhas:
            pais_codigo = "BR" if tipo == "SPECIES" else ""
            pais_nome = "Brasil" if tipo == "SPECIES" else ""
            # Inclui localidade vazia (posição 11) para a fonte ficar na 12,
            # igual ao cabeçalho dos outros seeds (aves/répteis).
            saida.write(
                f"ABELHAS_BRASIL;{nome};{tipo};{pai};;{pais_codigo};{pais_nome};;;;;;{FONTE}\n"
            )

    with NOMES.open("w", encoding="utf-8", newline="\n") as saida:
        saida.write("nome_cientifico;genero;nomes_populares;regioes;fonte\n")
        for dados in especies.values():
            populares = ", ".join(dados["populares"])  # type: ignore[arg-type]
            regioes = ", ".join(dados["regioes"])  # type: ignore[arg-type]
            saida.write(
                f"{dados['nome']};{dados['genero']};{populares};{regioes};{FONTE}\n"
            )

    print(f"generos={len(ordem_genero)} especies={len(especies)} nos={len(linhas)}")
    print(f"seed={DESTINO}")
    print(f"nomes={NOMES}")


if __name__ == "__main__":
    main()
