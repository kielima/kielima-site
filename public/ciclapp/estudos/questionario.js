// Testes de múltipla escolha: pedir à IA, responder uma a uma e ver em que prestar atenção.
import { criar } from "../comum.js";
import { lista, listaHtml, pedir } from "./pecas.js";

const LETRAS = "ABCDEFGHIJ";
const MAX_PERGUNTAS = 20;       // teto da generate-review por pedido
const MAX_REFERENCIA = 200_000; // letras: o teste é sobre o texto todo, então só corta o exagero
const LETRAS_POR_PERGUNTA = 1500;

const PEDIR_ASSUNTO = 'Distribua as perguntas pelo conteúdo inteiro, do começo ao fim. Para cada pergunta inclua o campo "fonte": '
  + "o aspecto do conteúdo que ela cobra, em até 12 palavras, sem revelar a resposta.";

export function lerPerguntas(json) {
  const perguntas = lista(json.perguntas).map((p) => ({
    enunciado: String(p?.enunciado ?? "").trim(),
    alternativas: lista(p?.alternativas).map((a) => String(a ?? "").trim()),
    correta: p?.correta,
    explicacao: String(p?.explicacao ?? "").trim(),
    fonte: String(p?.fonte ?? "").trim(),
    grupo: String(p?.grupo ?? "").trim().toLowerCase(),
  })).filter((p) => p.enunciado && p.alternativas.length >= 2 && p.alternativas.every(Boolean)
    && Number.isInteger(p.correta) && p.correta >= 0 && p.correta < p.alternativas.length);
  return perguntas.length ? perguntas : null;
}

const entre = (v, min, max) => Math.min(max, Math.max(min, v));

/** Quantidade automática: cresce com o tamanho do texto e com os pontos fracos. */
export const quantidadeSugerida = (texto, pontos = 0) =>
  entre(Math.max(Math.ceil(texto.length / LETRAS_POR_PERGUNTA), pontos * 2), 5, MAX_PERGUNTAS);

/** Campo "Quantas perguntas?": vazio usa a sugestão, que `sugerir()` calcula na hora. */
export function campoDeQuantidade(sugerir) {
  const campo = criar("input", { type: "number", min: 1, max: MAX_PERGUNTAS, style: "width:155px" });
  const atualizar = () => { campo.placeholder = `automático: ${sugerir()}`; };
  atualizar();
  return {
    elemento: criar("label", {}, "Quantas perguntas? ", campo),
    campo,
    atualizar,
    valor: () => (campo.value ? entre(Math.round(Number(campo.value)) || 1, 1, MAX_PERGUNTAS) : sugerir()),
  };
}

export const pedirTeste = (referencia, quantidade) =>
  pedir({ action: "quiz", referencia: referencia.slice(0, MAX_REFERENCIA), quantidade, instrucoes: PEDIR_ASSUNTO }, lerPerguntas);

/**
 * Teste 50/50: metade só sobre `pontos` (errados ou fora da explicação) e metade sobre o texto
 * todo. Cada pergunta da primeira metade volta com `ponto`, o texto do ponto que ela cobra.
 */
export async function pedirTesteMisto(referencia, pontos, quantidade) {
  const foco = Math.ceil(quantidade / 2);
  const geral = quantidade - foco;
  const perguntas = await pedir({
    action: "quiz",
    referencia: `${referencia.slice(0, MAX_REFERENCIA)}\n\nPONTOS FRACOS DO ESTUDANTE:\n${pontos.map((p, i) => `[P${i + 1}] ${p}`).join("\n")}`,
    quantidade,
    instrucoes: `Exatamente ${foco} pergunta(s) apenas sobre os PONTOS FRACOS, passando pelo maior número possível de pontos, com "grupo": "foco" `
      + `e "fonte": o rótulo do ponto (ex.: "P1"). Exatamente ${geral} pergunta(s) sobre o conteúdo inteiro, do começo ao fim, com "grupo": "geral" `
      + 'e "fonte": o aspecto do conteúdo que ela cobra, em até 12 palavras, sem revelar a resposta. Não repita perguntas e misture a ordem dos dois grupos.',
  }, lerPerguntas);
  const rotuladas = perguntas.map((p) => {
    const ponto = pontos[Number(p.fonte.match(/^\[?P(\d+)\]?$/i)?.[1]) - 1];
    return { ...p, ponto, grupo: ponto || p.grupo === "foco" ? "foco" : "geral" };
  });
  // A IA às vezes erra a conta: sobra de um lado sai, para as metades continuarem iguais.
  const grupo = (nome) => rotuladas.filter((p) => p.grupo === nome);
  const metade = Math.min(grupo("foco").length, grupo("geral").length);
  if (!metade) return rotuladas;
  const ficam = new Set([...grupo("foco").slice(0, metade + 1), ...grupo("geral").slice(0, metade + 1)]);
  return rotuladas.filter((p) => ficam.has(p));
}

/** O que a pessoa precisa olhar de novo quando erra esta pergunta. */
export const assuntoDe = (p) => p.ponto || (/^\[?P\d+\]?$/i.test(p.fonte) ? "" : p.fonte) || p.enunciado;

/**
 * Mostra as perguntas uma a uma dentro de `corpo`, continuando de `respostas` (índices já
 * escolhidos). `aoResponder(respostas)` roda a cada resposta; `aoFim(resultado)`, no placar, com
 * [{ pergunta, acertou }], e devolve elementos para mostrar abaixo dele.
 */
export function responderTeste(corpo, perguntas, { respostas = [], aoResponder = () => {}, aoFim = () => [] } = {}) {
  const dadas = [...respostas];
  const nome = "alt-" + crypto.randomUUID();

  function mostrar(indice) {
    const p = perguntas[indice];
    const opcoes = p.alternativas.map((texto, i) => {
      const radio = criar("input", { type: "radio", name: nome, value: i });
      radio.onchange = () => { botao.disabled = false; };
      return criar("label", { className: "alternativa" }, radio, criar("span", {}, `${LETRAS[i] ?? "-"}) ${texto}`));
    });
    const retorno = criar("div");
    retorno.setAttribute("role", "status");
    const botao = criar("button", { type: "button", className: "primary", disabled: true }, "Responder");
    botao.onclick = () => {
      const escolhida = opcoes.findIndex((o) => o.firstChild.checked);
      const acertou = escolhida === p.correta;
      dadas[indice] = escolhida;
      aoResponder(dadas);
      opcoes.forEach((o) => { o.firstChild.disabled = true; });
      opcoes[p.correta].classList.add("certa");
      if (!acertou) opcoes[escolhida].classList.add("errada");
      retorno.append(
        criar("p", {}, criar("strong", {}, acertou ? "Certo!" : `A alternativa correta é a ${LETRAS[p.correta] ?? "marcada"}.`)),
        p.explicacao ? criar("p", { className: "muted" }, p.explicacao) : "",
      );
      const ultima = indice === perguntas.length - 1;
      botao.textContent = ultima ? "Ver placar" : "Próxima";
      botao.onclick = () => (ultima ? placar(true) : mostrar(indice + 1));
    };
    corpo.replaceChildren(
      criar("p", { className: "muted" }, `Pergunta ${indice + 1} de ${perguntas.length}`),
      criar("strong", {}, p.enunciado), ...opcoes, retorno, botao,
    );
  }

  function placar(agora) {
    const resultado = perguntas.map((pergunta, i) => ({ pergunta, acertou: dadas[i] === pergunta.correta }));
    const erradas = resultado.filter((r) => !r.acertou).map((r) => r.pergunta);
    const conta = (grupo) => {
      const deles = resultado.filter((r) => r.pergunta.grupo === grupo);
      return `${deles.filter((r) => r.acertou).length} de ${deles.length}`;
    };
    corpo.replaceChildren(
      criar("p", {}, criar("strong", {}, `Você acertou ${perguntas.length - erradas.length} de ${perguntas.length}.`)),
      perguntas.some((p) => p.grupo === "foco")
        ? criar("p", { className: "muted" }, `No que você tinha errado ou deixado de fora: ${conta("foco")}. No texto todo: ${conta("geral")}.`) : "",
      ...(erradas.length ? [
        criar("strong", {}, "Preste mais atenção em:"),
        listaHtml([...new Set(erradas.map(assuntoDe))]),
        criar("details", {}, criar("summary", {}, "Ver as perguntas erradas e as respostas"),
          listaHtml(erradas.map((p) => `${p.enunciado} Resposta: ${p.alternativas[p.correta]}`))),
      ] : []),
      ...aoFim(resultado, agora),
    );
  }

  if (dadas.length >= perguntas.length) placar(false); else mostrar(dadas.length);
}
