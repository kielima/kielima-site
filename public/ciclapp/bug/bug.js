// Formulário "Reportar bug" do site. Envia para a Edge Function `report-bug`, que
// confere o login do Firebase e a lista BUG_REPORT_EMAILS e grava o relato na tabela
// bug_reports do Supabase do CiclApp. Nenhuma chave de escrita mora aqui: só o anon
// key (público) e o token do próprio login.
import { $, iniciarLogin } from "../comum.js";
import { enviarRelato, contexto } from "./envio.js";
let usuario = null;

iniciarLogin({
  aoEntrar(user) { usuario = user; },
  aoSair() { usuario = null; },
});

function status(texto, tipo = "") {
  const el = $("bug-status");
  el.textContent = texto;
  el.className = tipo || "muted";
}

$("bug-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const descricao = $("bug-descricao").value.trim();
  if (!descricao) {
    status("Conte o que aconteceu.", "erro");
    return;
  }
  if (!usuario) {
    status("Faça login novamente.", "erro");
    return;
  }

  const botao = $("bug-enviar");
  botao.disabled = true;
  status("Enviando…");
  const r = await enviarRelato(usuario, {
    descricao: descricao + contexto(document.referrer || location.href),
  });
  if (r.ok) {
    status(`Recebido! Virou o relato #${r.reportId}. Valeu!`, "ok");
    $("bug-form").reset();
  } else {
    status(r.erro, "erro");
  }
  botao.disabled = false;
});
