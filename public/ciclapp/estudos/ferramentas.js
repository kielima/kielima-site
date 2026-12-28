// Ferramentas de cada síntese: segundo teste (metade nos pontos fracos), treinar perguntas, pré-teste, mapa visual,
// explicar em voz alta, ouvir e relatório. A IA é a da generate-review; o servidor não guarda
// esses resultados, então o mapa e as últimas coberturas ficam só neste navegador (localStorage,
// por conta), e as fotos no IndexedDB (imagens.js).
import { criar } from "../comum.js";
import { criarDitado } from "./ditado.js";
import { guardarImagens, lerImagens } from "./imagens.js";
import { emCanvas, emJpeg } from "./material.js";
import { guardar, lembrar, mudarPontos, pontosFracos } from "./memoria.js";
import { galeria, lerCobertura, linhaDeSituacao, lista, listaHtml, pedir, textos } from "./pecas.js";
import { assuntoDe, campoDeQuantidade, pedirTeste, pedirTesteMisto, quantidadeSugerida, responderTeste } from "./questionario.js";
import { montarRelatorio } from "./relatorio.js";
import { montarTreinar } from "./treinar.js";

const MAX_REFERENCIA = 12_000; // mesmo corte do app para o mapa
const MAX_TRECHO = 220;        // trechos curtos: o Chrome corta falas longas no meio

const blocos = new WeakMap(); // o bloco sobrevive quando a lista é redesenhada (troca de tag)

/** `aberta`: nome da ferramenta que já deve aparecer aberta quando o bloco nasce. */
export function blocoDeFerramentas(registro, sintese, aberta) {
  if (!blocos.has(registro)) blocos.set(registro, montarBloco(registro, sintese, aberta));
  return blocos.get(registro);
}

function montarBloco(registro, sintese, aberta) {
  const ferramentas = [
    ["Segundo teste", montarSegundoTeste],
    ["Treinar perguntas", montarTreinar],
    ["Pré-teste", montarPreTeste],
    ["Mapa visual", montarMapa],
    ["Explicar em voz alta", montarExplicar],
    ["Ouvir", montarOuvir],
    ["Relatório", montarRelatorio],
  ];
  const barra = criar("div", { className: "linha-acoes" });
  const bloco = criar("div", { className: "ferramentas" }, barra);
  const abas = ferramentas.map(([nome, montar]) => {
    const botao = criar("button", { type: "button", className: "mini" }, nome);
    botao.setAttribute("aria-expanded", "false");
    let painel = null;
    const abrir = () => {
      abas.forEach((a) => a.fechar());
      if (!painel) {
        painel = montar(registro, sintese);
        painel.classList.add("ferramenta");
        bloco.append(painel);
      }
      painel.classList.remove("hidden");
      botao.setAttribute("aria-expanded", "true");
    };
    botao.onclick = () => (botao.getAttribute("aria-expanded") === "true" ? abas.forEach((a) => a.fechar()) : abrir());
    barra.append(botao);
    return { nome, abrir, fechar() { painel?.classList.add("hidden"); botao.setAttribute("aria-expanded", "false"); } };
  });
  abas.find((a) => a.nome === aberta)?.abrir();
  return bloco;
}

// ── Conteúdo e memória do navegador ─────────────────────────────────────────

function textoDaSintese(registro, s) {
  const conceitos = lista(s.conceitos).map((c) => `- ${c.nome}: ${c.explicacao}`);
  return [`Tema: ${registro.tema}`, `Resumo: ${s.resumo}`, conceitos.length ? "Conceitos:\n" + conceitos.join("\n") : ""]
    .filter(Boolean).join("\n");
}

/** O material guardado ou, na falta dele, resumo + conceitos. */
const referencia = (registro, s) => registro.material_markdown?.trim() || textoDaSintese(registro, s);

// ── Testes ──────────────────────────────────────────────────────────────────

/** Painel de teste: quantidade, gerar, responder. `gerar(n)` devolve as perguntas. */
function montarTeste(registro, s, { explicacao, sugerir, gerar }) {
  const [aviso, situacao] = linhaDeSituacao();
  const corpo = criar("div");

  function inicio() {
    const quantidade = campoDeQuantidade(sugerir);
    const botao = criar("button", { type: "button", className: "primary" }, "Gerar perguntas");
    botao.onclick = async () => {
      botao.disabled = quantidade.campo.disabled = true;
      situacao("Gerando perguntas…");
      try {
        const perguntas = await gerar(quantidade.valor());
        situacao("");
        responderTeste(corpo, perguntas, {
          aoFim(resultado) {
            const errou = new Set(resultado.filter((r) => !r.acertou).map((r) => assuntoDe(r.pergunta)));
            const acertou = resultado.filter((r) => r.acertou && r.pergunta.ponto).map((r) => r.pergunta.ponto);
            mudarPontos(registro, s, { novos: [...errou], resolvidos: acertou.filter((p) => !errou.has(p)) });
            return [criar("button", { type: "button", onclick: inicio }, "Fazer outro")];
          },
        });
      } catch (e) {
        situacao(e.message, true);
        botao.disabled = quantidade.campo.disabled = false;
      }
    };
    corpo.replaceChildren(
      criar("p", { className: "muted" }, explicacao()),
      criar("div", { className: "linha-acoes" }, quantidade.elemento, botao),
    );
  }

  inicio();
  return criar("div", {}, corpo, aviso);
}

const montarPreTeste = (registro, s) => montarTeste(registro, s, {
  explicacao: () => "Perguntas de múltipla escolha sobre esta síntese. O que você errar entra no segundo teste. O placar não vai para as estatísticas do celular.",
  sugerir: () => quantidadeSugerida(referencia(registro, s)),
  gerar: (n) => pedirTeste(referencia(registro, s), n),
});

const montarSegundoTeste = (registro, s) => montarTeste(registro, s, {
  explicacao() {
    const n = pontosFracos(registro, s).length;
    return n
      ? `Metade das perguntas é só sobre o que você errou ou deixou de fora da explicação (${n === 1 ? "1 ponto" : `${n} pontos`}). A outra metade é sobre o texto todo.`
      : "Você não tem pontos em aberto neste assunto, então as perguntas são sobre o texto todo.";
  },
  sugerir: () => quantidadeSugerida(referencia(registro, s), pontosFracos(registro, s).length),
  gerar(n) {
    const pontos = pontosFracos(registro, s);
    return pontos.length ? pedirTesteMisto(referencia(registro, s), pontos, n) : pedirTeste(referencia(registro, s), n);
  },
});

// ── Mapa visual ─────────────────────────────────────────────────────────────

export function lerMapa(json) {
  const subtemas = lista(json.subtemas)
    .map((t) => ({ nome: String(t?.nome ?? "").trim(), pontos: textos(t?.pontos) }))
    .filter((t) => t.nome);
  return subtemas.length ? { tema: String(json.tema ?? "").trim(), subtemas } : null;
}

function montarMapa(registro, s) {
  const [aviso, situacao] = linhaDeSituacao();
  const area = criar("div");
  const gerar = criar("button", { type: "button" });

  function desenhar(mapa) {
    area.replaceChildren();
    if (mapa) {
      area.append(criar("div", { className: "mapa" },
        criar("span", {}, mapa.tema || registro.tema),
        criar("ul", {}, ...mapa.subtemas.map((t) => criar("li", {},
          criar("span", {}, t.nome),
          t.pontos.length ? criar("ul", {}, ...t.pontos.map((p) => criar("li", {}, criar("span", {}, p)))) : null))),
      ));
    }
    gerar.textContent = mapa ? "Gerar de novo" : "Gerar mapa";
    gerar.className = mapa ? "mini" : "primary";
  }

  gerar.onclick = async () => {
    gerar.disabled = true;
    situacao("Montando o mapa…");
    try {
      const mapa = await pedir(
        { action: "mindmap", tema: registro.tema, referencia: referencia(registro, s).slice(0, MAX_REFERENCIA) }, lerMapa,
      );
      guardar(registro, { mapa });
      desenhar(mapa);
      situacao("O mapa fica guardado só neste navegador.");
    } catch (e) {
      situacao(e.message, true);
    }
    gerar.disabled = false;
  };

  // Foto do mapa feito à mão, guardada só neste navegador.
  const foto = criar("div");
  const escolher = criar("input", { type: "file", accept: "image/*" });
  const remover = criar("button", { type: "button", className: "mini" }, "Remover foto");
  const mostrarFoto = (imagens) => {
    foto.replaceChildren(...(imagens.length ? [galeria(imagens)] : []));
    remover.classList.toggle("hidden", !imagens.length);
  };
  escolher.onchange = async () => {
    const arquivo = escolher.files[0];
    escolher.value = "";
    if (!arquivo) return;
    try {
      const imagens = [{ blob: await emJpeg(await emCanvas(arquivo)), legenda: "Meu mapa" }];
      await guardarImagens("mapa", registro.id, imagens);
      mostrarFoto(imagens);
      situacao("A foto fica guardada só neste navegador.");
    } catch (e) {
      situacao("Não consegui guardar a foto: " + e.message, true);
    }
  };
  remover.onclick = async () => {
    try {
      await guardarImagens("mapa", registro.id, []);
      mostrarFoto([]);
      situacao("Foto removida.");
    } catch (e) {
      situacao("Não consegui remover a foto: " + e.message, true);
    }
  };
  mostrarFoto([]);
  lerImagens("mapa", registro.id).then(mostrarFoto);
  const blocoDaFoto = registro.id
    ? criar("div", {}, criar("label", {}, "Foto do seu mapa feito à mão ", escolher), foto, remover) : null;

  desenhar(lerMapa(lembrar(registro).mapa || {}));
  return criar("div", { style: "display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding-top:8px" }, area, gerar, blocoDaFoto, aviso);
}

// ── Explicar em voz alta ────────────────────────────────────────────────────

function montarExplicar(registro, s) {
  const [aviso, situacao] = linhaDeSituacao();
  const historico = criar("p", { className: "muted" });
  const texto = criar("textarea");
  texto.setAttribute("aria-label", "Sua explicação");
  const resultado = criar("div");
  const avaliar = criar("button", { type: "button", className: "primary" }, "Avaliar explicação");
  let avaliando = false;

  const atualizar = () => {
    avaliar.disabled = avaliando || ditado.gravando || ditado.transcrevendo || !texto.value.trim();
    texto.readOnly = avaliando;
  };
  const ditado = criarDitado({
    rotulo: "Gravar explicação",
    dica: "Fale ou escreva sem consultar o material.",
    aoTexto: (t) => { texto.value = [texto.value.trimEnd(), t].filter(Boolean).join("\n\n"); },
    situacao,
    aoMudar: () => atualizar(),
  });
  texto.oninput = atualizar;

  const coberturas = () => lista(lembrar(registro).coberturas);
  const mostrarHistorico = () => {
    const ultimas = coberturas().slice(-5).map((c) =>
      `${c.p}% (${new Date(c.d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })})`);
    historico.textContent = ultimas.length ? "Suas últimas coberturas neste navegador: " + ultimas.join(" → ") : "";
  };

  avaliar.onclick = async () => {
    avaliando = true;
    ditado.travar(true);
    atualizar();
    situacao("Comparando com o conteúdo…");
    resultado.replaceChildren();
    try {
      const c = await pedir(
        { action: "coverage", referencia: referencia(registro, s), explicacao: texto.value.trim() }, lerCobertura,
      );
      const anteriores = coberturas();
      const antes = anteriores.at(-1)?.p;
      guardar(registro, { coberturas: [...anteriores, { p: c.percentual, d: Date.now() }].slice(-20) });
      mudarPontos(registro, s, { novos: c.faltando });
      const comparacao = antes == null ? "" : ` Da última vez foram ${antes}%.`;
      resultado.append(
        criar("p", {}, criar("strong", {}, `Você cobriu cerca de ${c.percentual}% do conteúdo essencial.`), comparacao),
        ...(c.cobertos.length ? [criar("strong", {}, "Cobriu"), listaHtml(c.cobertos)] : []),
        ...(c.faltando.length ? [criar("strong", {}, "Faltou"), listaHtml(c.faltando)] : []),
      );
      mostrarHistorico();
      situacao("");
    } catch (e) {
      situacao(e.message, true);
    }
    avaliando = false;
    ditado.travar(false);
    atualizar();
  };

  mostrarHistorico();
  atualizar();
  return criar("div", {},
    criar("p", { className: "muted" }, "Explique o tema com as suas palavras; a IA mostra quanto do conteúdo você cobriu e o que faltou."),
    historico, texto, ditado.elemento, criar("div", { className: "linha-acoes", style: "margin-top:8px" }, avaliar), aviso, resultado);
}

// ── Ouvir ───────────────────────────────────────────────────────────────────

let leituraAtual = null; // só uma leitura por vez na página

export function pararLeitura() {
  leituraAtual?.();
  leituraAtual = null;
}

export function limparMarkdown(md) {
  return md
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*#{1,6}\s*/gm, "")
    .replace(/[*_`>|~]+/g, "")
    .trim();
}

/** Divide em trechos de até `max` letras, de preferência no fim das frases. */
export function emTrechos(texto, max = MAX_TRECHO) {
  const trechos = [];
  let atual = "";
  const fechar = () => { if (atual.trim()) trechos.push(atual.trim()); atual = ""; };
  for (const frase of texto.split(/(?<=[.!?:;])\s+|\n+/)) {
    if (atual.length + frase.length + 1 > max) fechar();
    if (frase.length <= max) { atual += (atual ? " " : "") + frase; continue; }
    for (const palavra of frase.split(/\s+/)) {
      if (atual.length + palavra.length + 1 > max) fechar();
      atual += (atual ? " " : "") + palavra;
    }
  }
  fechar();
  return trechos;
}

function textoParaOuvir(registro, s) {
  const ponto = (t) => String(t ?? "").trim().replace(/\.$/, "") + ".";
  return [
    `Tema: ${ponto(registro.tema)}`,
    `Resumo. ${s.resumo}`,
    ...(lista(s.conceitos).length ? ["Conceitos principais.", ...s.conceitos.map((c) => `${ponto(c.nome)} ${c.explicacao}`)] : []),
    ...(lista(s.lacunas).length ? ["Pontos para reforçar.", ...s.lacunas.map((l) => `${ponto(l.ponto)} ${l.sugestao || ""}`)] : []),
  ].join("\n");
}

function montarOuvir(registro, s) {
  if (!window.speechSynthesis) return criar("div", {}, criar("p", { className: "muted" }, "Este navegador não lê em voz alta."));
  const [aviso, situacao] = linhaDeSituacao();
  const material = registro.material_markdown?.trim();
  const conteudo = criar("select", {}, criar("option", { value: "resumo" }, "Resumo e conceitos"),
    material ? criar("option", { value: "material" }, "Material completo") : null);
  const velocidade = criar("select", {}, ...[0.75, 1, 1.25, 1.5, 2].map((v) =>
    criar("option", { value: v, selected: v === 1 }, String(v).replace(".", ",") + "×")));
  const tocar = criar("button", { type: "button", className: "primary" }, "Ouvir");
  const doInicio = criar("button", { type: "button" }, "Do início");

  let trechos = [];
  let indice = 0;
  let rodada = 0; // muda a cada pausa ou troca: eventos de falas canceladas são ignorados
  let tocando = false;

  const preparar = () => {
    trechos = emTrechos(conteudo.value === "material" ? limparMarkdown(material) : textoParaOuvir(registro, s));
    indice = 0;
  };
  function pausar() {
    rodada++;
    tocando = false;
    speechSynthesis.cancel();
    tocar.textContent = indice > 0 ? "Continuar" : "Ouvir";
    situacao(indice > 0 ? `Pausado no trecho ${indice + 1} de ${trechos.length}.` : "");
  }
  function falar() {
    const minha = ++rodada;
    if (indice >= trechos.length) {
      leituraAtual = null;
      tocando = false;
      indice = 0;
      tocar.textContent = "Ouvir";
      situacao("Fim da leitura.");
      return;
    }
    const fala = new SpeechSynthesisUtterance(trechos[indice]);
    fala.lang = "pt-BR";
    const vozes = speechSynthesis.getVoices();
    fala.voice = vozes.find((v) => /^pt[-_]BR/i.test(v.lang)) || vozes.find((v) => /^pt/i.test(v.lang)) || null;
    fala.rate = Number(velocidade.value);
    fala.onend = () => { if (minha === rodada) { indice++; falar(); } };
    fala.onerror = (e) => {
      if (minha !== rodada) return;
      leituraAtual = null;
      pausar();
      situacao(`O navegador não conseguiu ler em voz alta (${e.error}).`, true);
    };
    situacao(`Lendo o trecho ${indice + 1} de ${trechos.length}.`);
    speechSynthesis.speak(fala);
  }
  function comecar() {
    if (leituraAtual !== pausar) pararLeitura();
    leituraAtual = pausar;
    tocando = true;
    tocar.textContent = "Pausar";
    speechSynthesis.cancel();
    falar();
  }

  tocar.onclick = () => { if (tocando) { leituraAtual = null; pausar(); } else comecar(); };
  doInicio.onclick = () => { rodada++; indice = 0; comecar(); };
  conteudo.onchange = () => { const seguia = tocando; if (seguia) pararLeitura(); preparar(); tocar.textContent = "Ouvir"; situacao(""); if (seguia) comecar(); };
  velocidade.onchange = () => { if (tocando) comecar(); };
  addEventListener("pagehide", () => speechSynthesis.cancel());

  preparar();
  return criar("div", {},
    criar("div", { className: "linha-acoes", style: "margin-top:8px" },
      tocar, doInicio, criar("label", {}, "Conteúdo ", conteudo), criar("label", {}, "Velocidade ", velocidade)),
    aviso);
}
