// Grava estados no seed das abelhas a partir de estados-gbif.csv.
// Uso: node aplicar_no_seed.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SEED = join(
  AQUI,
  "..",
  "..",
  "..",
  "backend",
  "src",
  "main",
  "resources",
  "seed",
  "abelhas-brasil.csv"
);
const CABECALHO =
  "catalogo;nome;tipo;pai;dieta;pais_codigo;pais_nome;inicio_ma;fim_ma;status;idade;localidade;fonte;estados";

const MIN_REGISTROS = 2;
const FRACAO_DO_PICO = 0.01;

function lerLinhas(arquivo) {
  return readFileSync(join(AQUI, arquivo), "utf8")
    .split("\n")
    .filter((l) => l.trim());
}

function pares(texto) {
  const mapa = new Map();
  for (const par of (texto ?? "").split("|")) {
    const [uf, n] = par.split(":");
    if (uf && n) {
      mapa.set(uf, Number(n));
    }
  }
  return mapa;
}

function carregarEstados() {
  const linhas = lerLinhas("estados-gbif.csv");
  const cabecalhoData = linhas[0].match(/GBIF\.org \((\d{4}-\d{2}-\d{2})\)/);
  const totais = pares(
    linhas.find((l) => l.startsWith("# totais;")).split(";")[1]
  );
  const ordemUf = [...totais.keys()].sort();
  const mapa = new Map();
  for (const linha of linhas.filter((l) => !l.startsWith("#")).slice(1)) {
    const [nome, , , contagens] = linha.split(";");
    const porUf = pares(contagens);
    if (porUf.size === 0) {
      continue;
    }
    let pico = 0;
    for (const [uf, n] of porUf) {
      const den = totais.get(uf) || 1;
      pico = Math.max(pico, n / den);
    }
    const escolhidas = ordemUf.filter((uf) => {
      const n = porUf.get(uf);
      if (!n) {
        return false;
      }
      const freq = n / (totais.get(uf) || 1);
      return (
        freq === pico || (n >= MIN_REGISTROS && freq >= FRACAO_DO_PICO * pico)
      );
    });
    mapa.set(nome, escolhidas.join("|"));
  }
  return { mapa, data: cabecalhoData ? cabecalhoData[1] : "" };
}

function normalizar(partes) {
  const p = [...partes];
  // Seed gerado sem coluna localidade vazia (12 campos): fonte cai na 11.
  if (p.length === 12) {
    p.splice(11, 0, "");
  }
  // Rodada anterior gravou fonte duplicada em 11 e 12.
  if (p.length >= 14 && p[11] === "abelhassf" && String(p[12]).startsWith("abelhassf")) {
    p[11] = "";
  }
  while (p.length < 14) {
    p.push("");
  }
  return p.slice(0, 14);
}

function main() {
  const { mapa: estados, data } = carregarEstados();
  const linhas = readFileSync(SEED, "utf8")
    .split("\n")
    .filter((l) => l.trim());
  // Pula cabeçalho atual (pode já ter 14 colunas).
  const corpo = linhas.slice(1).map((l) => normalizar(l.split(";")));

  let comEstados = 0;
  let especies = 0;
  for (const p of corpo) {
    const fontes = ["abelhassf"];
    p[4] = p[4] || "";
    p[11] = "";
    p[13] = "";
    if (p[2] === "SPECIES") {
      especies++;
      const e = estados.get(p[1]);
      if (e) {
        p[13] = e;
        fontes.push(`gbif-${data}`);
        comEstados++;
      }
    }
    p[12] = fontes.join("+");
  }

  writeFileSync(
    SEED,
    [CABECALHO, ...corpo.map((p) => p.join(";"))].join("\n") + "\n",
    "utf8"
  );
  console.log(`espécies=${especies} com_estados=${comEstados}`);
}

main();
