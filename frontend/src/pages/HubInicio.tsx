import { useIdioma } from "@/lib/i18n";
import type { MundoCatalogo } from "@/pages/ArvorePage";

type Props = {
  onEscolher: (mundo: MundoCatalogo) => void;
};

export function HubInicio({ onEscolher }: Props) {
  const { t } = useIdioma();
  return (
    <div className="flex h-full items-center justify-center bg-stone-100 p-6">
      <div className="w-full max-w-3xl">
        <p className="text-xs tracking-[0.2em] text-stone-500 uppercase">Dendrogram World</p>
        <h1 className="mt-2 font-serif text-3xl text-stone-800 italic">{t("hubTitulo")}</h1>
        <p className="mt-2 max-w-xl text-sm text-stone-600">{t("hubSubtitulo")}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => onEscolher("sauropsida")}
            className="rounded-xl border border-stone-300 bg-white p-6 text-left shadow-sm hover:border-stone-800"
          >
            <span className="font-serif text-xl text-stone-800 italic">{t("hubDinos")}</span>
            <p className="mt-2 text-sm text-stone-600">{t("hubDinosTexto")}</p>
          </button>
          <button
            type="button"
            onClick={() => onEscolher("aves")}
            className="rounded-xl border border-stone-300 bg-white p-6 text-left shadow-sm hover:border-stone-800"
          >
            <span className="font-serif text-xl text-stone-800 italic">{t("catalogoAves")}</span>
            <p className="mt-2 text-sm text-stone-600">{t("hubAvesTexto")}</p>
          </button>
          <button
            type="button"
            onClick={() => onEscolher("abelhas")}
            className="rounded-xl border border-stone-300 bg-white p-6 text-left shadow-sm hover:border-stone-800"
          >
            <span className="font-serif text-xl text-stone-800 italic">{t("catalogoAbelhas")}</span>
            <p className="mt-2 text-sm text-stone-600">{t("hubAbelhasTexto")}</p>
          </button>
        </div>
      </div>
    </div>
  );
}
