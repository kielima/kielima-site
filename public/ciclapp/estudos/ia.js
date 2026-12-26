// Chamadas à Edge Function `generate-review` (a mesma do app) e leitura das respostas da IA.
import { auth, SUPABASE_URL, SUPABASE_ANON_KEY } from "../comum.js";

const FUNCTION_URL = SUPABASE_URL + "/functions/v1/generate-review";

/** Caiu a conexão ou o servidor demorou demais: não dá para saber se o pedido foi concluído. */
export class ErroDeConexao extends Error {}

export async function chamar(method, body) {
  if (!auth.currentUser) throw new Error("Entre de novo com a sua conta Google.");
  const token = await auth.currentUser.getIdToken();
  let res, resposta;
  try {
    res = await fetch(FUNCTION_URL, {
      method,
      headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    resposta = await res.json();
  } catch {
    throw new ErroDeConexao(
      res ? `O servidor não respondeu direito (erro ${res.status}).` : "A conexão caiu antes da resposta.",
    );
  }
  if (!res.ok || !resposta.success) throw new Error(resposta.error || "Erro " + res.status);
  return resposta;
}

/** Extrai o primeiro bloco {...} balanceado (a resposta da IA pode vir com texto em volta). */
export function extractJsonBlock(raw) {
  if (!raw) return null;
  const start = raw.indexOf("{");
  if (start === -1) return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < raw.length; i++) {
    const c = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) return raw.slice(start, i + 1); }
  }
  return null;
}

/** Objeto JSON da resposta da IA, ou null se vier em formato inesperado. */
export function lerJson(raw) {
  try {
    return JSON.parse(extractJsonBlock(raw) || raw);
  } catch {
    return null;
  }
}

/** Mesma regra do OcrResult do app: texto da página + uma linha por figura; sem JSON, usa o texto puro. */
export function lerOcr(raw) {
  const o = lerJson(raw);
  if (!o || typeof o.texto !== "string") return /^\s*vazio\s*$/i.test(raw || "") ? "" : (raw || "").trim();
  const texto = /^\s*vazio\s*$/i.test(o.texto) ? "" : o.texto.trim();
  const figuras = (Array.isArray(o.figuras) ? o.figuras : [])
    .map((f) => String(f?.descricao ?? "").trim())
    .filter(Boolean)
    .map((d) => `[Figura: ${d}]`);
  return [texto, ...figuras].filter(Boolean).join("\n\n");
}

/** Conteúdo de um Blob em base64, sem o prefixo "data:". */
export function paraBase64(blob) {
  return new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(leitor.result.slice(leitor.result.indexOf(",") + 1));
    leitor.onerror = () => falha(new Error("Não consegui ler o arquivo."));
    leitor.readAsDataURL(blob);
  });
}
