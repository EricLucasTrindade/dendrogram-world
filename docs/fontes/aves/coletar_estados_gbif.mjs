// Conta, por UF, os registros de cada espécie da lista CBRO no GBIF.
// Uso: node coletar_estados_gbif.mjs   (Node 18+, sem dependências)
// Saída: estados-gbif.csv neste diretório. O corte mínimo de registros
// fica em aplicar_no_seed.mjs, para poder mudar sem consultar o GBIF de novo.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SEED = join(AQUI, "..", "..", "..", "backend", "src", "main", "resources", "seed", "aves-brasil.csv");
const DESTINO = join(AQUI, "estados-gbif.csv");
const API = "https://api.gbif.org/v1";

// O índice GADM (BRA.N_1) não segue a ordem alfabética; o gid de cada UF
// é resolvido pelo nome devolvido em /geocode/gadm.
const UFS = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"],
  ["CE", "Ceará"], ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"],
  ["MA", "Maranhão"], ["MT", "Mato Grosso"], ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"],
  ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"], ["PE", "Pernambuco"], ["PI", "Piauí"],
  ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"], ["RS", "Rio Grande do Sul"],
  ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"],
  ["SE", "Sergipe"], ["TO", "Tocantins"],
];

// Cativeiro (LIVING_SPECIMEN) e fóssil ficam de fora.
const BASES = ["HUMAN_OBSERVATION", "MACHINE_OBSERVATION", "PRESERVED_SPECIMEN", "MATERIAL_SAMPLE", "OCCURRENCE", "OBSERVATION"];

async function json(url, tentativas = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "dendrogram-world/aves-estados" } });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } catch (e) {
      if (i >= tentativas) {
        throw new Error(`${url}: ${e.message}`);
      }
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function emLotes(itens, paralelo, tarefa) {
  const saida = new Array(itens.length);
  let proximo = 0;
  async function trabalhador() {
    while (proximo < itens.length) {
      const i = proximo++;
      saida[i] = await tarefa(itens[i], i);
    }
  }
  await Promise.all(Array.from({ length: paralelo }, trabalhador));
  return saida;
}

function especiesDoSeed() {
  const nomes = [];
  for (const linha of readFileSync(SEED, "utf8").split("\n").slice(1)) {
    const partes = linha.split(";");
    if (partes[2] === "SPECIES") {
      nomes.push(partes[1]);
    }
  }
  return nomes;
}

/** Devolve o gid GADM de cada UF, na ordem de UFS. */
async function resolverGids() {
  const gidPorNome = new Map();
  for (let i = 1; i <= UFS.length; i++) {
    const gid = `BRA.${i}_1`;
    const g = await json(`${API}/geocode/gadm/${gid}`);
    gidPorNome.set(g.name, gid);
  }
  return UFS.map(([sigla, nome]) => {
    const gid = gidPorNome.get(nome);
    if (!gid) {
      throw new Error(`UF ${sigla} (${nome}) sem gid GADM`);
    }
    return gid;
  });
}

async function casar(nome) {
  const m = await json(`${API}/species/match?class=Aves&strict=true&name=${encodeURIComponent(nome)}`);
  if (m.matchType !== "EXACT" || m.rank !== "SPECIES" || !m.speciesKey) {
    return { nome, chave: null, situacao: `sem-casamento:${m.matchType ?? "?"}` };
  }
  return { nome, chave: m.speciesKey, situacao: m.status === "ACCEPTED" ? "aceito" : "sinonimo" };
}

async function contagensDaUf(gid) {
  const params = new URLSearchParams({
    taxonKey: "212",
    gadmGid: gid,
    occurrenceStatus: "PRESENT",
    hasGeospatialIssue: "false",
    facet: "speciesKey",
    facetLimit: "5000",
    limit: "0",
  });
  for (const base of BASES) {
    params.append("basisOfRecord", base);
  }
  const r = await json(`${API}/occurrence/search?${params}`);
  const mapa = new Map();
  for (const c of r.facets?.[0]?.counts ?? []) {
    mapa.set(Number(c.name), c.count);
  }
  return { mapa, total: r.count };
}

async function main() {
  const gids = await resolverGids();
  const nomes = especiesDoSeed();
  console.log(`espécies no seed: ${nomes.length}`);

  const casados = await emLotes(nomes, 6, casar);

  // Dois nomes CBRO na mesma chave GBIF: o GBIF junta o que o CBRO separa,
  // e os registros não dizem a qual das duas espécies pertencem. Ambos saem vazios.
  const porChave = new Map();
  for (const c of casados) {
    if (c.chave) {
      porChave.set(c.chave, (porChave.get(c.chave) ?? 0) + 1);
    }
  }
  for (const c of casados) {
    if (c.chave && porChave.get(c.chave) > 1) {
      c.situacao = "chave-compartilhada";
      c.chave = null;
    }
  }

  const porUf = await emLotes(gids, 3, contagensDaUf);

  const hoje = new Date().toISOString().slice(0, 10);
  const linhas = [
    `# GBIF.org (${hoje}) GBIF Occurrence Search, via API: taxonKey=212 (Aves), gadmGid=BRA.N_1,`,
    "# occurrenceStatus=PRESENT, hasGeospatialIssue=false, sem LIVING_SPECIMEN nem FOSSIL_SPECIMEN.",
    "# UF calculada pelo GBIF a partir da coordenada (GADM 3.6). contagens = UF:registros.",
    `# totais;${UFS.map(([sigla], i) => `${sigla}:${porUf[i].total}`).join("|")}`,
    "nome;gbif_species_key;situacao;contagens",
  ];
  let semCasamento = 0;
  for (const c of casados) {
    const partes = [];
    if (c.chave) {
      UFS.forEach(([sigla], i) => {
        const n = porUf[i].mapa.get(c.chave);
        if (n) {
          partes.push(`${sigla}:${n}`);
        }
      });
    } else {
      semCasamento++;
    }
    linhas.push(`${c.nome};${c.chave ?? ""};${c.situacao};${partes.join("|")}`);
  }
  writeFileSync(DESTINO, linhas.join("\n") + "\n", "utf8");
  console.log(`gravado ${DESTINO}`);
  console.log(`sem chave GBIF utilizável: ${semCasamento}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
