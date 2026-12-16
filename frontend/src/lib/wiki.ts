import { WIKI_HOST, WIKI_SUFIXOS, type Idioma } from "@/lib/i18n";
import type { WikiResumo } from "@/lib/types";

type WikiJson = {
  title?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
};

type CommonsMeta = { value?: string };

type CommonsInfo = {
  thumburl?: string;
  url?: string;
  mime?: string;
  descriptionurl?: string;
  extmetadata?: {
    Artist?: CommonsMeta;
    LicenseShortName?: CommonsMeta;
    Categories?: CommonsMeta;
  };
};

type CommonsPage = {
  title?: string;
  index?: number;
  imageinfo?: CommonsInfo[];
};

type CommonsJson = {
  query?: { pages?: Record<string, CommonsPage> };
};

function textoLimpo(html: string | undefined): string {
  return (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Enriquecimento visual do dossiê (como o roster do vídeo).
 * Wikipedia primeiro; se faltar foto, tenta Wikimedia Commons.
 * Falha silenciosa: o painel continua só com os dados do banco.
 */
export async function buscarWiki(nome: string, idioma: Idioma = "en"): Promise<WikiResumo | null> {
  const wiki = await buscarWikipedia(nome, idioma);
  if (wiki?.imagem) {
    return wiki;
  }
  const commons = await buscarCommons(nome);
  if (wiki && commons) {
    return {
      ...wiki,
      imagem: commons.imagem,
      credito: commons.credito,
      licenca: commons.licenca,
      url: wiki.url ?? commons.url,
    };
  }
  return wiki ?? commons;
}

async function buscarWikipedia(nome: string, idioma: Idioma): Promise<WikiResumo | null> {
  const host = WIKI_HOST[idioma];
  const tentativas = [nome, ...WIKI_SUFIXOS[idioma].map((s) => `${nome}${s}`)];
  for (const titulo of tentativas) {
    const url =
      `https://${host}/api/rest_v1/page/summary/` + encodeURIComponent(titulo);
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) {
        continue;
      }
      const json = (await res.json()) as WikiJson;
      if (!json.title) {
        continue;
      }
      return {
        titulo: json.title,
        extrato: json.extract ?? "",
        imagem: json.originalimage?.source ?? json.thumbnail?.source ?? null,
        url: json.content_urls?.desktop?.page ?? null,
        credito: "Wikipedia",
        licenca: "CC BY-SA",
      };
    } catch {
      // rede/CORS: segue sem ficha ilustrada
    }
  }
  return null;
}

async function buscarCommons(nome: string): Promise<WikiResumo | null> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrsearch: nome,
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "1200",
  });
  try {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (!res.ok) {
      return null;
    }
    const json = (await res.json()) as CommonsJson;
    const escolhida = escolherFotoCommons(nome, Object.values(json.query?.pages ?? {}));
    if (!escolhida) {
      return null;
    }
    const info = escolhida.imageinfo?.[0];
    const imagem = info?.thumburl ?? info?.url ?? null;
    if (!imagem) {
      return null;
    }
    const artista = textoLimpo(info?.extmetadata?.Artist?.value) || "Wikimedia Commons";
    const licenca = textoLimpo(info?.extmetadata?.LicenseShortName?.value) || "CC BY-SA";
    return {
      titulo: escolhida.title ?? nome,
      extrato: "",
      imagem,
      url: info?.descriptionurl ?? null,
      credito: `${artista} / Wikimedia Commons`,
      licenca,
    };
  } catch {
    return null;
  }
}

function escolherFotoCommons(nome: string, paginas: CommonsPage[]): CommonsPage | null {
  const chave = nome.toLowerCase();
  const aceitas = paginas
    .filter((pagina) => {
      const info = pagina.imageinfo?.[0];
      const mime = (info?.mime ?? "").toLowerCase();
      if (!mime.startsWith("image/") || mime.includes("svg")) {
        return false;
      }
      const cats = (info?.extmetadata?.Categories?.value ?? "").toLowerCase();
      if (cats.includes("watermark")) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  const comNome = aceitas.find((p) => (p.title ?? "").toLowerCase().includes(chave));
  return comNome ?? aceitas[0] ?? null;
}
