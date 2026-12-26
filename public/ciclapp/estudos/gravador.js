// Gravação de voz no navegador, para transcrever com a ação `transcribe` da generate-review.

// O servidor manda o áudio ao Whisper com o nome "audio.m4a": preferimos MP4 de verdade.
// WebM é o que resta em navegadores que não gravam MP4.
const FORMATOS = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
const BITS_POR_SEGUNDO = 48_000; // sobra para voz: 30 min ficam em ~11 MB

export const LIMITE_MINUTOS = 30;

export function podeGravar() {
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

/**
 * O endereço pode proibir o microfone pelo cabeçalho Permissions-Policy (era o caso de
 * kielima.com em 26/12/2026); aí o navegador recusa sem nem perguntar. Só o Chrome e o
 * Edge contam isso à página; nos outros, a recusa aparece em `gravar`.
 */
export function microfoneBloqueadoNoSite() {
  return document.featurePolicy?.allowsFeature("microphone") === false;
}

/**
 * Começa a gravar. Devolve { parar(), cancelar() }; `parar` resolve com o Blob do áudio.
 * `aoPassar(segundos)` roda a cada segundo e `aoLimite()` quando chega em LIMITE_MINUTOS.
 */
export async function gravar({ aoPassar, aoLimite }) {
  let fluxo;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    if (e.name === "NotAllowedError") {
      throw new Error("O navegador não liberou o microfone. Clique no cadeado ao lado do endereço, permita o microfone e tente de novo.");
    }
    if (e.name === "NotFoundError") throw new Error("Não encontrei um microfone neste computador.");
    throw new Error("Não consegui abrir o microfone: " + e.message);
  }

  const soltarMicrofone = () => fluxo.getTracks().forEach((t) => t.stop());
  let gravador;
  try {
    const mimeType = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
    gravador = new MediaRecorder(fluxo, { ...(mimeType && { mimeType }), audioBitsPerSecond: BITS_POR_SEGUNDO });
  } catch (e) {
    soltarMicrofone();
    throw new Error("Este navegador não consegue gravar áudio: " + e.message);
  }

  const partes = [];
  gravador.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
  const inicio = Date.now();
  let avisouLimite = false;
  const relogio = setInterval(() => {
    const segundos = Math.floor((Date.now() - inicio) / 1000);
    aoPassar?.(segundos);
    if (segundos >= LIMITE_MINUTOS * 60 && !avisouLimite) { avisouLimite = true; aoLimite?.(); }
  }, 1000);
  const fim = new Promise((ok) => { gravador.onstop = ok; });
  const encerrar = async () => {
    clearInterval(relogio);
    if (gravador.state !== "inactive") gravador.stop();
    await fim;
    soltarMicrofone();
  };
  gravador.start();

  return {
    async parar() {
      await encerrar();
      // Só "audio/mp4", sem os codecs: é o que vai no mimeType do pedido.
      return new Blob(partes, { type: (gravador.mimeType || "audio/mp4").split(";")[0] });
    },
    cancelar: encerrar,
  };
}
