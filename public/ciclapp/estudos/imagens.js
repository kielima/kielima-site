// Imagens dos estudos (figuras do material e foto do mapa), só neste navegador: IndexedDB,
// porque o servidor não tem onde guardá-las. A chave começa pela conta.
import { auth } from "../comum.js";

const BANCO = "ciclapp-estudos";
const TABELA = "imagens";
let aberto = null;

function abrir() {
  aberto ??= new Promise((ok, falha) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABELA);
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => { aberto = null; falha(pedido.error); };
  });
  return aberto;
}

async function usar(modo, acao) {
  const banco = await abrir();
  return new Promise((ok, falha) => {
    const transacao = banco.transaction(TABELA, modo);
    const pedido = acao(transacao.objectStore(TABELA));
    transacao.oncomplete = () => ok(pedido.result);
    transacao.onerror = transacao.onabort = () => falha(transacao.error || new Error("sem espaço no navegador"));
  });
}

const chave = (tipo, id) => `${auth.currentUser.uid}/${id}/${tipo}`;

/** `tipo` é "figuras" ou "mapa"; `imagens` é uma lista de { blob, legenda }. Lista vazia apaga. */
export const guardarImagens = (tipo, id, imagens) =>
  usar("readwrite", (t) => (imagens.length ? t.put(imagens, chave(tipo, id)) : t.delete(chave(tipo, id))));

/** Lista de { blob, legenda }; vazia se não houver ou se o navegador não deixar ler. */
export async function lerImagens(tipo, id) {
  if (!id || !auth.currentUser) return [];
  try { return (await usar("readonly", (t) => t.get(chave(tipo, id)))) || []; } catch { return []; }
}
