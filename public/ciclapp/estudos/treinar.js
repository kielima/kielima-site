// "Treinar perguntas": as perguntas de revisão da síntese, uma a uma, escrevendo ou falando.
// É treino livre: as datas da revisão espaçada só existem no celular e não mudam daqui.
import { criar } from "../comum.js";
import { criarDitado } from "./ditado.js";
import { lerCobertura, linhaDeSituacao, lista, listaHtml, pedir } from "./pecas.js";

export function montarTreinar(registro, sintese) {
  const perguntas = lista(sintese.perguntas)
    .map((p) => ({ pergunta: String(p?.pergunta ?? "").trim(), resposta: String(p?.resposta_esperada ?? "").trim() }))
    .filter((p) => p.pergunta && p.resposta);
  const painel = criar("div");
  if (!perguntas.length) {
    painel.append(criar("p", { className: "muted" }, "Esta síntese não tem perguntas."));
    return painel;
  }

  function comecar(fila) {
    const rever = [];
    let indice = 0;

    function mostrar() {
      const atual = fila[indice];
      const [aviso, situacao] = linhaDeSituacao();
      const texto = criar("textarea");
      texto.setAttribute("aria-label", "Sua resposta");
      const retorno = criar("div");
      const corrigir = criar("button", { type: "button", className: "primary" }, "Corrigir com a IA");
      const ver = criar("button", { type: "button" }, "Ver resposta");
      let corrigindo = false;
      let revelada = false;

      const atualizar = () => {
        const ocupado = corrigindo || ditado.gravando || ditado.transcrevendo;
        corrigir.disabled = ocupado || !texto.value.trim();
        ver.disabled = ocupado;
        texto.readOnly = corrigindo || revelada;
      };
      const ditado = criarDitado({
        rotulo: "Responder falando",
        dica: "Responda de memória, falando ou escrevendo.",
        aoTexto: (t) => { texto.value = [texto.value.trimEnd(), t].filter(Boolean).join("\n\n"); },
        situacao,
        aoMudar: () => atualizar(),
      });
      texto.oninput = atualizar;

      function revelar(cobertura) {
        revelada = true;
        ditado.cancelar();
        ditado.elemento.classList.add("hidden");
        acoes.classList.add("hidden");
        situacao("");
        const passar = (errei) => () => {
          if (errei) rever.push(atual);
          indice++;
          if (indice < fila.length) mostrar(); else placar();
        };
        retorno.append(
          ...(cobertura ? [
            criar("p", {}, criar("strong", {}, `Você cobriu cerca de ${cobertura.percentual}% da resposta esperada.`)),
            ...(cobertura.faltando.length ? [criar("span", { className: "muted" }, "Faltou:"), listaHtml(cobertura.faltando)] : []),
          ] : []),
          criar("p", {}, criar("strong", {}, "Resposta esperada: "), atual.resposta),
          criar("div", { className: "linha-acoes" },
            criar("span", { className: "muted" }, "Como foi?"),
            criar("button", { type: "button", onclick: passar(true) }, "Quero rever"),
            criar("button", { type: "button", className: "primary", onclick: passar(false) }, "Lembrei")),
        );
        atualizar();
      }

      ver.onclick = () => revelar(null);
      corrigir.onclick = async () => {
        corrigindo = true;
        ditado.travar(true);
        atualizar();
        situacao("Corrigindo…");
        try {
          const cobertura = await pedir(
            { action: "coverage", referencia: atual.resposta, explicacao: texto.value.trim() }, lerCobertura,
          );
          corrigindo = false;
          revelar(cobertura);
        } catch (e) {
          corrigindo = false;
          ditado.travar(false);
          situacao(e.message, true);
          atualizar();
        }
      };

      const acoes = criar("div", { className: "linha-acoes", style: "margin-top:8px" }, corrigir, ver);
      painel.replaceChildren(
        criar("p", { className: "muted" }, `Pergunta ${indice + 1} de ${fila.length}`),
        criar("strong", {}, atual.pergunta), texto, ditado.elemento, acoes, aviso, retorno,
      );
      atualizar();
    }

    function placar() {
      painel.replaceChildren(
        criar("p", {}, criar("strong", {}, `Você lembrou ${fila.length - rever.length} de ${fila.length}.`)),
        criar("div", { className: "linha-acoes" },
          rever.length ? criar("button", { type: "button", className: "primary", onclick: () => comecar(rever) },
            rever.length === 1 ? "Rever a que faltou" : `Rever as ${rever.length} que faltaram`) : null,
          criar("button", { type: "button", onclick: () => comecar(perguntas) }, "Treinar tudo de novo")),
      );
    }
    mostrar();
  }

  painel.append(
    criar("p", { className: "muted" }, "Treino livre com as perguntas desta síntese. As datas da revisão espaçada no celular não mudam."),
    criar("button", { type: "button", className: "primary", onclick: () => comecar(perguntas) },
      perguntas.length === 1 ? "Treinar 1 pergunta" : `Treinar ${perguntas.length} perguntas`),
  );
  return painel;
}
