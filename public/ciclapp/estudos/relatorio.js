// Relatório da síntese em texto, no mesmo formato do app (produtividade/StudyReport.kt).
import { criar } from "../comum.js";
import { linhaDeSituacao, lista } from "./pecas.js";

export function textoDoRelatorio(registro, s) {
  const secao = (titulo, linhas) => (linhas.length ? ["", titulo, ...linhas] : []);
  const percentual = s.cobertura?.percentual;
  return [
    `Tema: ${registro.tema || "(sem tema)"}`,
    `Data: ${new Date(registro.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`,
    ...(registro.tags?.length ? [`Tags: ${registro.tags.join(", ")}`] : []),
    ...(Number.isFinite(percentual) ? [`Cobertura do material: ${percentual}%`] : []),
    ...secao("Resumo", s.resumo ? [s.resumo.trim()] : []),
    ...secao("Conceitos", lista(s.conceitos).map((c) => `- ${c.nome}: ${c.explicacao}`)),
    ...secao("Lacunas", [
      ...lista(s.lacunas).map((l) => `- ${[l.ponto, l.sugestao].filter(Boolean).join(" — ")}`),
      ...lista(s.cobertura?.faltando).map((f) => `- ${f}`),
    ]),
    ...secao("Perguntas de revisão", lista(s.perguntas).flatMap((p, i) => [`${i + 1}. ${p.pergunta}`, `   Resposta: ${p.resposta_esperada}`])),
  ].join("\n");
}

export function montarRelatorio(registro, sintese) {
  const [aviso, situacao] = linhaDeSituacao();
  const copiar = criar("button", { type: "button", className: "primary" }, "Copiar");
  copiar.onclick = async () => {
    try {
      await navigator.clipboard.writeText(textoDoRelatorio(registro, sintese));
      situacao("Copiado. É só colar no e-mail ou onde quiser.");
    } catch {
      situacao("O navegador não deixou copiar; use Baixar.", true);
    }
  };
  const baixar = criar("button", { type: "button" }, "Baixar .txt");
  baixar.onclick = () => {
    // O BOM faz o Bloco de Notas e o Word abrirem os acentos certos.
    const url = URL.createObjectURL(new Blob(["\ufeff" + textoDoRelatorio(registro, sintese)], { type: "text/plain;charset=utf-8" }));
    const nome = (registro.tema || "sintese").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60);
    criar("a", { href: url, download: `estudo-${nome || "sintese"}.txt` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return criar("div", {},
    criar("p", { className: "muted" }, "Resumo, conceitos, lacunas e perguntas em texto simples."),
    criar("div", { className: "linha-acoes" }, copiar, baixar), aviso);
}
