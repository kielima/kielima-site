// Peças comuns às ferramentas de cada síntese.
import { criar } from "../comum.js";
import { chamar, lerJson } from "./ia.js";

export const lista = (v) => (Array.isArray(v) ? v : []);
export const textos = (v) => lista(v).map((t) => String(t ?? "").trim()).filter(Boolean);

/** Linha de andamento ou erro: [elemento, mostrar(texto, erro)]. */
export function linhaDeSituacao() {
  const el = criar("p", { className: "situacao muted" });
  el.setAttribute("role", "status");
  return [el, (texto, erro = false) => {
    el.textContent = texto;
    el.className = "situacao " + (erro ? "erro" : "muted");
  }];
}

export const listaHtml = (itens) => criar("ul", {}, ...itens.map((t) => criar("li", {}, t)));

/** Pede à IA e devolve o JSON lido; `validar` devolve null quando a resposta não serve. */
export async function pedir(corpo, validar) {
  const { data } = await chamar("POST", corpo);
  const lido = lerJson(data);
  const valido = lido && validar(lido);
  if (!valido) throw new Error("A IA respondeu em um formato inesperado. Tente de novo.");
  return valido;
}

export function lerCobertura(json) {
  const percentual = Number(json.percentual);
  if (json.percentual == null || !Number.isFinite(percentual)) return null;
  return {
    percentual: Math.round(Math.min(100, Math.max(0, percentual))),
    cobertos: textos(json.cobertos),
    faltando: textos(json.faltando),
  };
}

/** Miniaturas de [{ blob, legenda }], que abrem inteiras em outra aba. */
export function galeria(imagens) {
  return criar("div", { className: "galeria" }, ...imagens.map(({ blob, legenda }) => {
    const url = URL.createObjectURL(blob);
    return criar("figure", {},
      criar("a", { href: url, target: "_blank" }, criar("img", { src: url, alt: legenda })),
      criar("figcaption", { className: "muted" }, legenda));
  }));
}
