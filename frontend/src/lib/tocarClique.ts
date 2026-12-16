import { publicoUrl } from "@/lib/api";

const VOLUME = 0.48;

type SomUi = "clique" | "abrir" | "fechar" | "abrirFicha" | "fecharFicha";

const SRC: Record<SomUi, string> = {
  clique: publicoUrl("/audio/clique.mp3"),
  abrir: publicoUrl("/audio/abrir.mp3"),
  fechar: publicoUrl("/audio/fechar.mp3"),
  abrirFicha: publicoUrl("/audio/abrir-ficha.mp3"),
  fecharFicha: publicoUrl("/audio/fechar-ficha.mp3"),
};

const cache: Partial<Record<SomUi, HTMLAudioElement>> = {};

function tocar(tipo: SomUi) {
  let el = cache[tipo];
  if (!el) {
    el = new Audio(SRC[tipo]);
    el.volume = VOLUME;
    el.preload = "auto";
    cache[tipo] = el;
  }
  el.currentTime = 0;
  void el.play().catch(() => undefined);
}

/** Tick curto — folha, hexágono e seleção no dossiê. */
export function tocarClique() {
  tocar("clique");
}

/** Dois ticks subindo — clado que abre o leque. */
export function tocarAbrir() {
  tocar("abrir");
}

/** Dois ticks descendo — clado que recolhe o leque. */
export function tocarFechar() {
  tocar("fechar");
}

/** Whoosh — painel da ficha entra (não na troca de irmão). */
export function tocarAbrirFicha() {
  tocar("abrirFicha");
}

/** Whoosh inverso — painel da ficha sai. */
export function tocarFecharFicha() {
  tocar("fecharFicha");
}
