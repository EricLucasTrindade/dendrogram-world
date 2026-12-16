import { useMemo, useState } from "react";
import { BRASIL_MAPA } from "@/lib/brasilEstadosPaths";
import { useIdioma } from "@/lib/i18n";

type Props = {
  /** Siglas separadas por "|", como no seed (ex.: "AM|PA|MT"). */
  estados: string;
};

function ufsAtivas(estados: string): Set<string> {
  const set = new Set<string>();
  for (const parte of estados.split("|")) {
    const uf = parte.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(uf)) {
      set.add(uf);
    }
  }
  return set;
}

/**
 * Mapa do Brasil com UFs destacadas (coluna estados de aves/abelhas).
 * Contorno pré-projetado a partir da malha IBGE mínima.
 */
export function MapaEstadosBrasil({ estados }: Props) {
  const { t } = useIdioma();
  const [hover, setHover] = useState<string | null>(null);
  const ativas = useMemo(() => ufsAtivas(estados), [estados]);
  const { largura, altura, estados: caminhos } = BRASIL_MAPA;

  const rotuloHover = hover
    ? caminhos.find((c) => c.sigla === hover)?.nome ?? hover
    : null;

  return (
    <section>
      <h3 className="mb-2 text-[11px] tracking-[0.18em] text-stone-500 uppercase">
        {t("estados")}
      </h3>
      <div>
        <svg
          viewBox={`0 0 ${largura} ${altura}`}
          className="mx-auto block h-auto w-full max-w-[280px] rounded-md"
          role="img"
          aria-label={t("mapaBrasilAria", { ufs: [...ativas].join(", ") })}
        >
          {/* Fundo claro para o contorno do país aparecer na ficha escura. */}
          <rect width={largura} height={altura} rx={6} fill="#1c1917" />
          {caminhos.map((c) => {
            const ativo = ativas.has(c.sigla);
            const sob = hover === c.sigla;
            let fill = "#57534e";
            if (ativo) {
              fill = sob ? "#fbbf24" : "#d97706";
            } else if (sob) {
              fill = "#78716c";
            }
            return (
              <path
                key={c.sigla}
                d={c.d}
                fill={fill}
                stroke={ativo ? "#fef3c7" : "#a8a29e"}
                strokeWidth={ativo ? 0.9 : 0.55}
                strokeLinejoin="round"
                className="cursor-default transition-colors duration-150"
                onMouseEnter={() => setHover(c.sigla)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(c.sigla)}
                onBlur={() => setHover(null)}
                tabIndex={0}
              >
                <title>
                  {c.nome}
                  {ativo ? ` — ${t("estadoComRegistro")}` : ""}
                </title>
              </path>
            );
          })}
        </svg>
        <p className="mt-2 min-h-[1.25rem] text-center text-xs text-stone-400">
          {rotuloHover
            ? `${rotuloHover}${ativas.has(hover!) ? ` · ${t("estadoComRegistro")}` : ""}`
            : t("estadosDica")}
        </p>
        <p className="mt-1 text-center text-[11px] leading-relaxed text-stone-500">
          {[...ativas].sort().join(" · ")}
        </p>
      </div>
    </section>
  );
}
