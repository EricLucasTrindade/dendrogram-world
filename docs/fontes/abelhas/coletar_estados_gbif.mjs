// Conta, por UF, os registros de cada espécie do seed de abelhas no GBIF.
// Uso: node coletar_estados_gbif.mjs   (Node 18+, sem dependências)
// Saída: estados-gbif.csv neste diretório. O corte mínimo fica em aplicar_no_seed.mjs.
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
const DESTINO = join(AQUI, "estados-gbif.csv");
const API = "https://api.gbif.org/v1";

const UFS = [
  ["AC", "Acre"],
  ["AL", "Alagoas"],
  ["AP", "Amapá"],
  ["AM", "Amazonas"],
  ["BA", "Bahia"],
  ["CE", "Ceará"],
  ["DF", "Distrito Federal"],
  ["ES", "Espírito Santo"],
  ["GO", "Goiás"],
  ["MA", "Maranhão"],
  ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"],
  ["MG", "Minas Gerais"],
  ["PA", "Pará"],
  ["PB", "Paraíba"],
  ["PR", "Paraná"],
  ["PE", "Pernambuco"],
  ["PI", "Piauí"],
  ["RJ", "Rio de Janeiro"],
  ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"],
  ["RO", "Rondônia"],
  ["RR", "Roraima"],
  ["SC", "Santa Catarina"],
  ["SP", "São Paulo"],
  ["SE", "Sergipe"],
  ["TO", "Tocantins"],
];

const BASES = [
  "HUMAN_OBSERVATION",
  "MACHINE_OBSERVATION",
  "PRESERVED_SPECIMEN",
  "MATERIAL_SAMPLE",
  "OCCURRENCE",
  "OBSERVATION",
];

async function json(url, tentativas = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "dendrogram-world/abelhas-estados" },
      });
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
    return { sigla, gid };
  });
}

async function casar(nome) {
  const m = await json(
    `${API}/species/match?family=Apidae&strict=true&name=${encodeURIComponent(nome)}`
  );
  if (m.matchType !== "EXACT" || m.rank !== "SPECIES" || !m.speciesKey) {
    return { nome, chave: null, situacao: `sem-casamento:${m.matchType ?? "?"}` };
  }
  return {
    nome,
    chave: m.speciesKey,
    situacao: m.status === "ACCEPTED" ? "aceito" : "sinonimo",
  };
}

/** Contagens por GADM da espécie no Brasil (facet). */
async function contagensEspecie(chave) {
  const params = new URLSearchParams({
    taxonKey: String(chave),
    country: "BR",
    occurrenceStatus: "PRESENT",
    hasGeospatialIssue: "false",
    facet: "gadmGid",
    facetLimit: "40",
    limit: "0",
  });
  for (const base of BASES) {
    params.append("basisOfRecord", base);
  }
  const r = await json(`${API}/occurrence/search?${params}`);
  const mapa = new Map();
  for (const c of r.facets?.[0]?.counts ?? []) {
    mapa.set(c.name, c.count);
  }
  return mapa;
}

/** Totais de Apidae por UF — normaliza esforço de coleta (como aves). */
async function totaisApidaePorUf(ufs) {
  return emLotes(ufs, 3, async ({ gid }) => {
    const params = new URLSearchParams({
      taxonKey: "4334",
      gadmGid: gid,
      occurrenceStatus: "PRESENT",
      hasGeospatialIssue: "false",
      limit: "0",
    });
    for (const base of BASES) {
      params.append("basisOfRecord", base);
    }
    const r = await json(`${API}/occurrence/search?${params}`);
    return r.count ?? 0;
  });
}

async function main() {
  const ufs = await resolverGids();
  const nomes = especiesDoSeed();
  console.log(`espécies no seed: ${nomes.length}`);

  const casados = await emLotes(nomes, 6, casar);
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

  const totais = await totaisApidaePorUf(ufs);
  const comChave = casados.filter((c) => c.chave);
  const facetadas = await emLotes(comChave, 4, async (c) => {
    const porGid = await contagensEspecie(c.chave);
    return { nome: c.nome, chave: c.chave, situacao: c.situacao, porGid };
  });
  const porNome = new Map(facetadas.map((f) => [f.nome, f]));

  const hoje = new Date().toISOString().slice(0, 10);
  const linhas = [
    `# GBIF.org (${hoje}) GBIF Occurrence Search, via API: family=Apidae, country=BR,`,
    "# occurrenceStatus=PRESENT, hasGeospatialIssue=false, sem LIVING_SPECIMEN nem FOSSIL_SPECIMEN.",
    "# UF calculada pelo GBIF a partir da coordenada (GADM 3.6). contagens = UF:registros.",
    `# totais;${ufs.map(({ sigla }, i) => `${sigla}:${totais[i]}`).join("|")}`,
    "nome;gbif_species_key;situacao;contagens",
  ];
  let semCasamento = 0;
  for (const c of casados) {
    const f = porNome.get(c.nome);
    const partes = [];
    if (f) {
      ufs.forEach(({ sigla, gid }) => {
        const n = f.porGid.get(gid);
        if (n) {
          partes.push(`${sigla}:${n}`);
        }
      });
    } else {
      semCasamento++;
    }
    linhas.push(
      `${c.nome};${c.chave ?? ""};${c.situacao};${partes.join("|")}`
    );
  }
  writeFileSync(DESTINO, linhas.join("\n") + "\n", "utf8");
  console.log(`gravado ${DESTINO}`);
  console.log(`sem chave GBIF utilizável: ${semCasamento}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
