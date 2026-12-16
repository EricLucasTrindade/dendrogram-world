"""Converte a lista primária CBRO no CSV de seed (sem subespécie)."""
import csv
from pathlib import Path

ORIGEM = Path(__file__).with_name("lista primária.csv")
DESTINO = Path(__file__).resolve().parents[3] / "backend" / "src" / "main" / "resources" / "seed" / "aves-brasil.csv"

RANKS = [
    ("Ordem", "CLADE"),
    ("Subordem", "CLADE"),
    ("Infraordem", "CLADE"),
    ("Parvordem", "CLADE"),
    ("Superfamília", "CLADE"),
    ("Família", "FAMILY"),
    ("Subfamília", "FAMILY"),
    ("Gênero", "GENUS"),
]

RAIZ = "Aves"
PULAR = {"Subespécie"}


def limpar(texto: str) -> str:
    return " ".join((texto or "").replace(";", ",").split())


def main() -> None:
    vistos: set[tuple[str, str]] = set()
    linhas: list[tuple[str, str, str]] = []
    especies = 0
    with ORIGEM.open(encoding="cp1252", newline="") as handle:
        leitor = csv.DictReader(handle, delimiter=";")
        for row in leitor:
            categoria = limpar(row.get("Categoria", ""))
            if categoria in PULAR or not categoria:
                continue
            cadeia: list[tuple[str, str]] = []
            for coluna, tipo in RANKS:
                nome = limpar(row.get(coluna, ""))
                if nome:
                    cadeia.append((nome, tipo))
            if categoria == "Espécie":
                binomial = limpar(row.get("Nome do táxon (sem autoria)", ""))
                if binomial:
                    cadeia.append((binomial, "SPECIES"))
                    especies += 1
            pai = RAIZ
            for nome, tipo in cadeia:
                chave = (pai, nome)
                if chave not in vistos:
                    vistos.add(chave)
                    linhas.append((nome, tipo, pai))
                pai = nome

    nomes: dict[str, int] = {}
    for nome, _, _ in linhas:
        nomes[nome.lower()] = nomes.get(nome.lower(), 0) + 1
    repetidos = [n for n, c in nomes.items() if c > 1]
    longos = [n for n, _, _ in linhas if len(n) > 120]

    with DESTINO.open("w", encoding="utf-8", newline="\n") as saida:
        saida.write(
            "catalogo;nome;tipo;pai;dieta;pais_codigo;pais_nome;inicio_ma;fim_ma;status;idade;localidade;fonte\n"
        )
        for nome, tipo, pai in linhas:
            pais_codigo = "BR" if tipo == "SPECIES" else ""
            pais_nome = "Brasil" if tipo == "SPECIES" else ""
            saida.write(
                f"AVES_BRASIL;{nome};{tipo};{pai};;{pais_codigo};{pais_nome};;;;;cbro-2021\n"
            )

    print(f"nos={len(linhas)} especies_linhas={especies} destino={DESTINO}")
    print(f"nomes_repetidos={len(repetidos)} exemplos={repetidos[:12]}")
    print(f"nomes_longos={longos[:5]}")


if __name__ == "__main__":
    main()
