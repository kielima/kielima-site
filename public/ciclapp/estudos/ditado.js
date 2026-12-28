// Botão "Gravar" com transcrição: grava, manda ao servidor e devolve o texto falado.
// Usado em "Estudar um assunto" e em "Explicar em voz alta".
import { criar } from "../comum.js";
import { chamar, paraBase64 } from "./ia.js";
import { gravar, podeGravar, microfoneBloqueadoNoSite, LIMITE_MINUTOS } from "./gravador.js";

// Cópia do site no Firebase Hosting, que não bloqueia o microfone (mesma conta, mesmos dados).
const ENDERECO_COM_VOZ = "https://ciclapp-1180a.web.app/estudos/";

const ativos = new Set(); // ditados gravando, transcrevendo ou com áudio ainda não transcrito
let donoDoMicrofone = null;

addEventListener("beforeunload", (e) => { if (ativos.size) e.preventDefault(); });

/** Ao sair da conta: solta o microfone e esquece os áudios. */
export function cancelarDitados() {
  [...ativos].forEach((d) => d.cancelar());
}

const tempo = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Devolve { elemento, gravando, transcrevendo, travar(sim), cancelar() }.
 * `aoTexto(texto)` recebe a transcrição, `situacao(texto, erro)` mostra o andamento e
 * `aoMudar()` avisa que `gravando` ou `transcrevendo` mudou.
 */
export function criarDitado({ rotulo, dica, aoTexto, situacao, aoMudar }) {
  let gravacao = null;
  let audio = null;       // gravado e ainda não transcrito
  let abrindo = false;
  let transcrevendo = false;
  let travado = false;
  let rodada = 0;         // muda ao cancelar: respostas atrasadas são ignoradas

  const botao = criar("button", { type: "button", className: "ditado-gravar" });
  const deNovo = criar("button", { type: "button", className: "ditado-de-novo" }, "Transcrever de novo");
  const aviso = criar("span", { className: "muted" }, dica);
  const elemento = criar("div", { className: "linha-acoes" }, botao, deNovo, aviso);

  const ditado = {
    elemento,
    get gravando() { return !!gravacao || abrindo; },
    get transcrevendo() { return transcrevendo; },
    travar(sim) { travado = sim; atualizar(); },
    cancelar() {
      rodada++;
      gravacao?.cancelar();
      gravacao = null;
      audio = null;
      abrindo = transcrevendo = false;
      if (donoDoMicrofone === ditado) donoDoMicrofone = null;
      mudou();
    },
  };

  function atualizar() {
    botao.textContent = gravacao ? "Parar e transcrever" : rotulo;
    botao.classList.toggle("perigo", !!gravacao);
    botao.disabled = abrindo || transcrevendo || travado;
    deNovo.classList.toggle("hidden", !audio || !!gravacao);
    deNovo.disabled = abrindo || transcrevendo || travado;
  }

  function mudou() {
    if (gravacao || abrindo || transcrevendo || audio) ativos.add(ditado);
    else ativos.delete(ditado);
    atualizar();
    aoMudar?.();
  }

  async function comecar() {
    if (donoDoMicrofone) { situacao("Já há uma gravação em andamento nesta página. Termine essa primeiro.", true); return; }
    const minha = rodada;
    donoDoMicrofone = ditado;
    abrindo = true;
    situacao("Abrindo o microfone…");
    mudou();
    try {
      const nova = await gravar({
        aoPassar: (s) => { if (gravacao === nova) situacao(`Gravando… ${tempo(s)} (até ${LIMITE_MINUTOS} minutos por vez)`); },
        aoLimite: () => { if (gravacao === nova) parar(); },
      });
      if (minha !== rodada) { nova.cancelar(); return; }
      gravacao = nova;
      audio = null;
      situacao("Gravando… 0:00");
    } catch (e) {
      if (minha !== rodada) return;
      donoDoMicrofone = null;
      situacao(e.message, true);
    }
    abrindo = false;
    mudou();
  }

  async function parar() {
    const atual = gravacao;
    const minha = rodada;
    gravacao = null;
    transcrevendo = true;
    mudou();
    const gravado = await atual.parar();
    if (minha !== rodada) return;
    donoDoMicrofone = null;
    audio = gravado;
    await transcrever();
  }

  async function transcrever() {
    const minha = rodada;
    transcrevendo = true;
    situacao("Transcrevendo…");
    mudou();
    let texto = null;
    try {
      const { data } = await chamar("POST", {
        action: "transcribe", audioBase64: await paraBase64(audio), mimeType: audio.type,
      });
      if (minha !== rodada) return;
      audio = null;
      texto = (data || "").trim();
      if (!texto) situacao("Não ouvi nenhuma fala na gravação. Confira o microfone e grave de novo.", true);
    } catch (e) {
      if (minha !== rodada) return;
      situacao(`Não consegui transcrever: ${e.message} A gravação continua aqui; toque em "Transcrever de novo".`, true);
    }
    transcrevendo = false;
    if (texto) {
      situacao("Transcrição pronta. Confira e corrija o texto antes de continuar.");
      aoTexto(texto);
    }
    mudou();
  }

  botao.addEventListener("click", () => (gravacao ? parar() : comecar()));
  deNovo.addEventListener("click", transcrever);

  if (!podeGravar()) {
    botao.classList.add("hidden");
    aviso.textContent = "Este navegador não grava áudio; escreva a explicação.";
  } else if (microfoneBloqueadoNoSite()) {
    botao.classList.add("hidden");
    aviso.replaceChildren(
      "Aqui o microfone está bloqueado pelo site. Para falar em vez de escrever, ",
      criar("a", { href: ENDERECO_COM_VOZ }, "abra esta página no outro endereço"), ".",
    );
  }
  atualizar();
  return ditado;
}
