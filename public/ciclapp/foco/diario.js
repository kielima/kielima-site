// Diário de curiosidade e recompensas, como no app: a pergunta que aparece no meio do foco é
// anotada para depois, e às vezes volta como recompensa ao terminar uma sessão.
import { $, criar } from "../comum.js";

export const CHAVE_DIARIO = "ciclapp.foco.curiosidades";
const CHANCE_DE_RECOMPENSA = 0.2; // mesma do app

function ler() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CHAVE_DIARIO));
    return Array.isArray(guardadas) ? guardadas : [];
  } catch { return []; }
}

function gravar(curiosidades) {
  try { localStorage.setItem(CHAVE_DIARIO, JSON.stringify(curiosidades)); } catch { /* sem espaço ou bloqueado */ }
  desenharDiario();
}

export function desenharDiario() {
  $("diario-lista").replaceChildren(...ler().map((c) => {
    const caixa = criar("input", { type: "checkbox", checked: c.respondida });
    caixa.onchange = () => gravar(ler().map((o) => (o.id === c.id ? { ...o, respondida: caixa.checked } : o)));
    const apagar = criar("button", { type: "button", className: "mini", onclick: () => gravar(ler().filter((o) => o.id !== c.id)) }, "Apagar");
    apagar.setAttribute("aria-label", `Apagar: ${c.pergunta}`);
    return criar("li", {}, criar("label", {}, caixa, criar("span", {}, c.pergunta)), apagar);
  }));
}

export function iniciarDiario() {
  $("diario-form").onsubmit = (e) => {
    e.preventDefault();
    const pergunta = $("diario-pergunta").value.trim();
    if (!pergunta) return;
    $("diario-pergunta").value = "";
    gravar([{ id: crypto.randomUUID(), pergunta, respondida: false }, ...ler()]);
  };
  desenharDiario();
}

/** Texto da recompensa, ou "" na maioria das vezes. */
export function recompensa(sorteio = Math.random()) {
  if (sorteio >= CHANCE_DE_RECOMPENSA) return "";
  const pendente = ler().find((c) => !c.respondida);
  return pendente
    ? `Já que você concluiu uma sessão, que tal responder: "${pendente.pergunta}"`
    : "Sessão concluída! 🎉 Mais uma vitória para o seu progresso.";
}
