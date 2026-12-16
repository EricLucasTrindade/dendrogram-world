// Grava dieta e estados no seed das aves a partir de dieta-avonet.csv e estados-gbif.csv.
// Uso: node aplicar_no_seed.mjs   (rodar de novo depois de gerar_seed_aves.py,
// que recria o seed sem essas colunas).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SEED = join(AQUI, "..", "..", "..", "backend", "src", "main", "resources", "seed", "aves-brasil.csv");
const CABECALHO =
  "catalogo;nome;tipo;pai;dieta;pais_codigo;pais_nome;inicio_ma;fim_ma;status;idade;localidade;fonte;estados";

// Registro isolado costuma ser ave de gaiola fugida ou erro de identificação.
const MIN_REGISTROS = 2;
// A UF entra se a frequência relativa da espécie ali (registros da espécie /
// registros de aves na UF) for ao menos esta fração da UF de maior frequência.
// Compensa o esforço desigual: SP tem centenas de vezes mais registros que SE.
const FRACAO_DO_PICO = 0.01;

function lerLinhas(arquivo) {
  return readFileSync(join(AQUI, arquivo), "utf8").split("\n").filter((l) => l.trim());
}

function carregarDietas() {
  const mapa = new Map();
  for (const linha of lerLinhas("dieta-avonet.csv").slice(1)) {
    const [nome, , origem, , dieta] = linha.split(";");
    if (dieta) {
      mapa.set(nome, { dieta, origem });
    }
  }
  return mapa;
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
  const totais = pares(linhas.find((l) => l.startsWith("# totais;")).split(";")[1]);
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
      pico = Math.max(pico, n / totais.get(uf));
    }
    const escolhidas = ordemUf.filter((uf) => {
      const n = porUf.get(uf);
      if (!n) {
        return false;
      }
      const freq = n / totais.get(uf);
      return freq === pico || (n >= MIN_REGISTROS && freq >= FRACAO_DO_PICO * pico);
    });
    mapa.set(nome, escolhidas.join("|"));
  }
  return { mapa, data: cabecalhoData ? cabecalhoData[1] : "" };
}

function main() {
  const dietas = carregarDietas();
  const { mapa: estados, data } = carregarEstados();
  const linhas = readFileSync(SEED, "utf8").split("\n").filter((l) => l.trim());
  const corpo = linhas.slice(1).map((l) => {
    const p = l.split(";");
    // gerar_seed_aves.py escreve 12 campos (sem localidade): a fonte cai na
    // posição 11. Abre a coluna localidade para a fonte voltar à posição 12.
    if (p.length === 12) {
      p.splice(11, 0, "");
    }
    while (p.length < 14) {
      p.push("");
    }
    return p.slice(0, 14);
  });

  // Gênero recebe dieta só quando todas as espécies do CBRO nele concordam.
  const dietasPorGenero = new Map();
  for (const p of corpo) {
    if (p[2] === "SPECIES") {
      const lista = dietasPorGenero.get(p[3]) ?? [];
      lista.push(dietas.get(p[1])?.dieta ?? "");
      dietasPorGenero.set(p[3], lista);
    }
  }

  let comDieta = 0;
  let comEstados = 0;
  let especies = 0;
  for (const p of corpo) {
    const fontes = ["cbro-2021"];
    p[4] = "";
    p[13] = "";
    if (p[2] === "SPECIES") {
      especies++;
      const d = dietas.get(p[1]);
      if (d) {
        p[4] = d.dieta;
        fontes.push("avonet-2022");
        comDieta++;
      }
      const e = estados.get(p[1]);
      if (e) {
        p[13] = e;
        fontes.push(`gbif-${data}`);
        comEstados++;
      }
    } else if (p[2] === "GENUS") {
      const lista = dietasPorGenero.get(p[1]) ?? [];
      if (lista.length > 0 && lista[0] && lista.every((d) => d === lista[0])) {
        p[4] = lista[0];
        fontes.push("avonet-2022");
      }
    }
    p[12] = fontes.join("+");
  }

  writeFileSync(SEED, [CABECALHO, ...corpo.map((p) => p.join(";"))].join("\n") + "\n", "utf8");
  console.log(`espécies=${especies} com_dieta=${comDieta} com_estados=${comEstados}`);
}

main();
