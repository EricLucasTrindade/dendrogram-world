// Dieta das espécies CBRO a partir do nicho trófico do AVONET (Tobias et al. 2022).
// Uso: node extrair_dieta_avonet.mjs <AVONET2_eBird.(csv|tsv)> <AVONET1_BirdLife.csv>
//   As duas tabelas vêm do ELEData.zip do AVONET no Figshare (ver LEIA-ME.txt).
//   A planilha eBird só existe em .xlsx: exportar a aba como CSV/TSV antes.
// Ordem de busca: nome exato no eBird, no BirdLife, sinônimo no GBIF e,
// por último, gênero em que todas as espécies do AVONET têm a mesma dieta.
// Saída: dieta-avonet.csv neste diretório.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SEED = join(AQUI, "..", "..", "..", "backend", "src", "main", "resources", "seed", "aves-brasil.csv");
const DESTINO = join(AQUI, "dieta-avonet.csv");

// Nicho trófico do AVONET -> enum Dieta do projeto (que não tem frugívoro/granívoro/nectarívoro).
const DIETA_POR_NICHO = {
  Frugivore: "HERBIVORO",
  Granivore: "HERBIVORO",
  Nectarivore: "HERBIVORO",
  "Herbivore terrestrial": "HERBIVORO",
  "Herbivore aquatic": "HERBIVORO",
  Invertivore: "INSETIVORO",
  Vertivore: "CARNIVORO",
  Scavenger: "CARNIVORO",
  "Aquatic predator": "PISCIVORO",
  Omnivore: "ONIVORO",
};

function lerTabela(caminho) {
  const texto = readFileSync(caminho, "utf8").replace(/^\uFEFF/, "");
  const sep = texto.slice(0, texto.indexOf("\n")).includes("\t") ? "\t" : ",";
  const linhas = [];
  let campo = "";
  let linha = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        aspas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      aspas = true;
    } else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") {
        i++;
      }
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else {
      campo += c;
    }
  }
  if (campo || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  const cabecalho = linhas.shift();
  return linhas
    .filter((l) => l.length > 1)
    .map((l) => Object.fromEntries(cabecalho.map((h, i) => [h.trim(), (l[i] ?? "").trim()])));
}

function indexar(registros, colunaNome) {
  const mapa = new Map();
  for (const r of registros) {
    const nicho = r["Trophic.Niche"];
    if (r[colunaNome] && DIETA_POR_NICHO[nicho]) {
      mapa.set(r[colunaNome].toLowerCase(), nicho);
    }
  }
  return mapa;
}

/**
 * Nome aceito e sinônimos no GBIF, para espécie que o CBRO trocou de gênero
 * (ex.: Urubitinga urubitinga, no AVONET como Buteogallus urubitinga).
 */
async function nomesAlternativos(nome) {
  const api = "https://api.gbif.org/v1";
  try {
    const m = await (await fetch(`${api}/species/match?class=Aves&strict=true&name=${encodeURIComponent(nome)}`)).json();
    if (m.matchType !== "EXACT" || !m.speciesKey) {
      return [];
    }
    const nomes = new Set();
    if (m.species) {
      nomes.add(m.species);
    }
    const sin = await (await fetch(`${api}/species/${m.speciesKey}/synonyms?limit=200`)).json();
    for (const s of sin.results ?? []) {
      if (s.rank === "SPECIES" && s.canonicalName) {
        nomes.add(s.canonicalName);
      }
    }
    nomes.delete(nome);
    return [...nomes];
  } catch {
    return [];
  }
}

async function main() {
  const [arqEbird, arqBirdlife] = process.argv.slice(2);
  if (!arqEbird || !arqBirdlife) {
    console.error("uso: node extrair_dieta_avonet.mjs <AVONET2_eBird> <AVONET1_BirdLife.csv>");
    process.exit(1);
  }
  const ebird = indexar(lerTabela(arqEbird), "Species2");
  const birdlife = indexar(lerTabela(arqBirdlife), "Species1");
  if (ebird.size < 9000 || birdlife.size < 9000) {
    throw new Error(`tabelas AVONET incompletas: eBird=${ebird.size} BirdLife=${birdlife.size}`);
  }

  // Dieta por gênero só quando todas as espécies do gênero no AVONET concordam.
  const porGenero = new Map();
  for (const [nome, nicho] of ebird) {
    const genero = nome.split(" ")[0];
    const dietas = porGenero.get(genero) ?? new Set();
    dietas.add(DIETA_POR_NICHO[nicho]);
    porGenero.set(genero, dietas);
  }

  const especies = [];
  for (const linha of readFileSync(SEED, "utf8").split("\n").slice(1)) {
    const partes = linha.split(";");
    if (partes[2] === "SPECIES") {
      especies.push(partes[1]);
    }
  }

  const contagem = { "avonet-ebird": 0, "avonet-birdlife": 0, "avonet-sinonimo-gbif": 0, "avonet-genero": 0, vazio: 0 };
  const saida = ["nome;nicho_trofico;origem;nome_avonet;dieta"];
  for (const nome of especies) {
    const chave = nome.toLowerCase();
    let nomeAvonet = nome;
    let nicho = ebird.get(chave);
    let origem = "avonet-ebird";
    let dieta = nicho ? DIETA_POR_NICHO[nicho] : "";
    if (!nicho) {
      nicho = birdlife.get(chave);
      origem = "avonet-birdlife";
      dieta = nicho ? DIETA_POR_NICHO[nicho] : "";
    }
    if (!nicho) {
      for (const alternativo of await nomesAlternativos(nome)) {
        const alt = alternativo.toLowerCase();
        nicho = ebird.get(alt) ?? birdlife.get(alt);
        if (nicho) {
          nomeAvonet = alternativo;
          origem = "avonet-sinonimo-gbif";
          dieta = DIETA_POR_NICHO[nicho];
          break;
        }
      }
    }
    if (!nicho) {
      nomeAvonet = "";
      const dietas = porGenero.get(chave.split(" ")[0]);
      nicho = "";
      if (dietas && dietas.size === 1) {
        origem = "avonet-genero";
        dieta = [...dietas][0];
      } else {
        origem = "vazio";
        dieta = "";
      }
    }
    contagem[origem]++;
    saida.push(`${nome};${nicho};${origem === "vazio" ? "" : origem};${nomeAvonet};${dieta}`);
  }
  writeFileSync(DESTINO, saida.join("\n") + "\n", "utf8");
  console.log(`gravado ${DESTINO}`);
  console.log(JSON.stringify(contagem));
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
