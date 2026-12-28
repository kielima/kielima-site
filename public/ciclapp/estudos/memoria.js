// O que o navegador lembra de cada síntese (localStorage, por conta): mapa, coberturas e
// pontos fracos. O servidor não tem onde guardar isso.
import { auth } from "../comum.js";
import { lista, textos } from "./pecas.js";

const MAX_PONTOS = 30;

const chave = (registro) =>
  registro.id && auth.currentUser ? `ciclapp.estudo.${auth.currentUser.uid}.${registro.id}` : null;

export function lembrar(registro) {
  try { return JSON.parse(localStorage.getItem(chave(registro))) || {}; } catch { return {}; }
}

export function guardar(registro, novo) {
  const k = chave(registro);
  if (!k) return;
  try { localStorage.setItem(k, JSON.stringify({ ...lembrar(registro), ...novo })); } catch { /* segue sem guardar */ }
}

/**
 * Pontos fracos do assunto, para o segundo teste: o que faltou na explicação (vem com a síntese,
 * então vale também para as feitas no celular) mais o que foi errado nos testes deste navegador.
 */
export function pontosFracos(registro, s) {
  const { pontos } = lembrar(registro);
  return pontos ? textos(pontos) : textos([...lista(s.cobertura?.faltando), ...lista(s.lacunas).map((l) => l?.ponto)]);
}

export function mudarPontos(registro, s, { novos = [], resolvidos = [] }) {
  const pontos = pontosFracos(registro, s).filter((p) => !resolvidos.includes(p));
  guardar(registro, { pontos: [...new Set([...textos(novos), ...pontos])].slice(0, MAX_PONTOS) });
}
