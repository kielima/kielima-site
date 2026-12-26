// Envio de um relato para a Edge Function `report-bug` (Supabase do CiclApp).
// Usado pelo formulário /bug/ e pelo botão flutuante (fab.js). A função confere o
// login do Firebase e a lista BUG_REPORT_EMAILS; o print vai para um bucket privado.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../comum.js";

const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/report-bug`;

/**
 * Manda o relato. `printBase64` é opcional (JPEG em base64, sem o prefixo data:).
 * Devolve { ok: true, reportId } ou { ok: false, erro }.
 */
export async function enviarRelato(usuario, { titulo, descricao, printBase64 = null }) {
  try {
    const token = await usuario.getIdToken();
    const corpo = { titulo, descricao, origem: "site", email: usuario.email || "" };
    if (printBase64) {
      corpo.print_base64 = printBase64;
      corpo.print_tipo = "image/jpeg";
    }
    const resp = await fetch(FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token },
      body: JSON.stringify(corpo),
    });
    const dados = await resp.json().catch(() => ({}));
    if (resp.ok && dados.success) return { ok: true, reportId: dados.data?.report_id ?? "?" };
    if (resp.status === 404 && !dados.error) return { ok: false, erro: "O envio de relatos ainda não está ligado no servidor." };
    return { ok: false, erro: dados.error || `Erro ${resp.status}.` };
  } catch (e) {
    return { ok: false, erro: "Falha ao enviar: " + e.message };
  }
}

/** Linhas de contexto que vão no fim da descrição. */
export function contexto(pagina) {
  return `\n\nPágina: ${pagina}\nNavegador: ${navigator.userAgent}\nJanela: ${innerWidth}×${innerHeight}`;
}
