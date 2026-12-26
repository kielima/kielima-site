// Timers de foco no navegador. Não pedem login: tudo fica neste navegador (localStorage)
// e nada entra nas estatísticas do celular.
import { $, criar } from "../comum.js";
import { FERRAMENTAS, avisos, minutosTrabalhados, mostrador, pausar, relogio, retomar } from "./cronometro.js";
import { CHAVE_DIARIO, desenharDiario, iniciarDiario, recompensa } from "./diario.js";

const CHAVE_SESSAO = "ciclapp.foco.sessao";
const CHAVE_HISTORICO = "ciclapp.foco.historico";
const MAX_HISTORICO = 200;
const TITULO = document.title;
const FORMATOS = { leitura: "Leitura", audio: "Áudio", mapa: "Mapa", explicacao: "Explicação" };

const ler = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; } };
const gravarLocal = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* segue só na memória */ } };

let sessao = ler(CHAVE_SESSAO, null);
if (sessao && !FERRAMENTAS[sessao.tipo]) sessao = null;
let audio = null;

function mudarSessao(nova) {
  sessao = nova;
  gravarLocal(CHAVE_SESSAO, nova);
  desenhar();
}

// O navegador só deixa tocar som depois de um clique: prepara ao começar, pausar ou retomar.
function prepararSom() {
  try {
    audio ??= new AudioContext();
    audio.resume();
  } catch { /* sem som; o aviso na tela continua */ }
}

function tocar() {
  if (!audio || audio.state !== "running") return;
  [0, 0.35, 0.7].forEach((atraso) => {
    const inicio = audio.currentTime + atraso;
    const som = audio.createOscillator();
    const volume = audio.createGain();
    som.frequency.value = 660;
    volume.gain.setValueAtTime(0.0001, inicio);
    volume.gain.exponentialRampToValueAtTime(0.25, inicio + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.3);
    som.connect(volume).connect(audio.destination);
    som.start(inicio);
    som.stop(inicio + 0.32);
  });
}

function notificar(texto) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try { new Notification("CiclApp", { body: texto, tag: "ciclapp-foco" }); } catch { /* celular: só com service worker */ }
}

function comecar(tipo) {
  prepararSom();
  const minutos = (id, min, max, padrao) => Math.min(max, Math.max(min, Math.round(Number($(id).value)) || padrao));
  mudarSessao({
    tipo, inicio: Date.now(), pausado: 0, pausadoDesde: null, avisados: 0,
    trabalho: minutos("foco-min", 5, 90, 25), descanso: minutos("pausa-min", 1, 30, 5),
    oQue: $("foco-oque").value.trim(),
    formato: document.querySelector("#foco-formatos :checked")?.value ?? null,
    prazer: tipo === "agrupar_prazer" ? $("foco-prazer").value.trim() : "",
  });
  $("foco-recompensa").textContent = "";
}

function encerrar() {
  const agora = Date.now();
  const historico = ler(CHAVE_HISTORICO, []);
  historico.unshift({ tipo: sessao.tipo, oQue: sessao.oQue, formato: sessao.formato, prazer: sessao.prazer, inicio: sessao.inicio, minutos: minutosTrabalhados(sessao, agora) });
  gravarLocal(CHAVE_HISTORICO, historico.slice(0, MAX_HISTORICO));
  mudarSessao(null);
  $("foco-recompensa").textContent = recompensa();
}

function desenhar() {
  $("foco-escolha").classList.toggle("hidden", !!sessao);
  $("foco-correndo").classList.toggle("hidden", !sessao);
  if (sessao) {
    $("foco-titulo").textContent = FERRAMENTAS[sessao.tipo].nome + (sessao.oQue ? ` · ${sessao.oQue}` : "")
      + (sessao.prazer ? ` · com ${sessao.prazer}` : "");
    $("foco-pausar").textContent = sessao.pausadoDesde == null ? "Pausar" : "Retomar";
    $("foco-aviso").textContent = sessao.avisados ? avisos(sessao, Date.now()).ultimo : "";
  } else {
    document.title = TITULO;
  }
  desenharHistorico();
  sugerirFormato();
  passar();
}

function desenharHistorico() {
  const historico = ler(CHAVE_HISTORICO, []);
  $("foco-historico").classList.toggle("hidden", !historico.length);
  $("foco-lista").replaceChildren(...historico.slice(0, 20).map((h) => criar("tr", {},
    criar("td", {}, new Date(h.inicio).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })),
    criar("td", {}, FERRAMENTAS[h.tipo]?.nome ?? h.tipo),
    criar("td", {}, [h.oQue, h.prazer && `com ${h.prazer}`].filter(Boolean).join(", ")),
    criar("td", {}, FORMATOS[h.formato] ?? ""),
    criar("td", {}, `${h.minutos} min`))));
}

/** Variedade: lembra o formato da última vez e sugere o que está há mais tempo sem uso. */
function sugerirFormato() {
  const usados = ler(CHAVE_HISTORICO, []).map((h) => h.formato).filter((f) => FORMATOS[f]);
  const espera = (f) => { const i = usados.indexOf(f); return i < 0 ? Infinity : i; };
  const sugestao = Object.keys(FORMATOS).reduce((a, b) => (espera(b) > espera(a) ? b : a));
  $("foco-variedade").textContent = usados.length
    ? `Da última vez foi ${FORMATOS[usados[0]].toLowerCase()}. Para variar, que tal ${FORMATOS[sugestao].toLowerCase()}?` : "";
}

/** A cada segundo: atualiza o relógio e toca uma vez quando um aviso novo vence. */
function passar() {
  if (!sessao) return;
  const agora = Date.now();
  const { fase, segundos } = mostrador(sessao, agora);
  $("foco-fase").textContent = sessao.pausadoDesde == null ? fase : "Pausado";
  $("foco-relogio").textContent = relogio(segundos);
  document.title = `${relogio(segundos)} · ${fase}`;
  const { quantos, ultimo } = avisos(sessao, agora);
  if (quantos > sessao.avisados) {
    sessao = { ...sessao, avisados: quantos };
    gravarLocal(CHAVE_SESSAO, sessao);
    $("foco-aviso").textContent = ultimo;
    tocar();
    notificar(ultimo);
  }
}

$("foco-formatos").querySelector("div").append(...Object.entries(FORMATOS).map(([valor, nome]) => {
  // Caixas em que só uma fica marcada: diferente de radio, dá para desmarcar (é opcional).
  const caixa = criar("input", { type: "checkbox", value: valor });
  caixa.onchange = () => {
    if (caixa.checked) document.querySelectorAll("#foco-formatos input").forEach((o) => { o.checked = o === caixa; });
  };
  return criar("label", {}, caixa, ` ${nome}`);
}));

$("foco-ferramentas").append(...Object.entries(FERRAMENTAS).map(([tipo, f]) => {
  const botao = criar("button", { type: "button", className: "primary", onclick: () => comecar(tipo) }, "Começar");
  botao.setAttribute("aria-label", `Começar ${f.nome}`);
  return criar("div", { className: "card" },
    criar("h3", {}, f.nome), criar("p", { className: "muted" }, f.texto),
    tipo === "pomodoro" ? $("foco-pomodoro") : null, tipo === "agrupar_prazer" ? $("foco-com") : null, botao);
}));

$("foco-pausar").onclick = () => {
  prepararSom();
  mudarSessao((sessao.pausadoDesde == null ? pausar : retomar)(sessao, Date.now()));
};
$("foco-encerrar").onclick = encerrar;
$("foco-descartar").onclick = () => mudarSessao(null);

if ("Notification" in window && Notification.permission === "default") {
  $("foco-notificar").classList.remove("hidden");
  $("foco-notificar").onclick = async () => {
    await Notification.requestPermission();
    $("foco-notificar").classList.add("hidden");
  };
}

// Depois de recarregar, qualquer clique na página libera o som de novo.
if (sessao) addEventListener("pointerdown", prepararSom, { once: true });

// Duas abas abertas mostram a mesma sessão.
addEventListener("storage", (e) => {
  if (e.key === CHAVE_SESSAO || e.key === CHAVE_HISTORICO) { sessao = ler(CHAVE_SESSAO, null); desenhar(); }
  if (e.key === CHAVE_DIARIO) desenharDiario();
});

iniciarDiario();
desenhar();
// Aba em segundo plano: o navegador atrasa o setInterval da página para até 1 minuto, mas
// não o de um worker. Sem worker, o relógio continua certo e só o som pode atrasar.
try {
  const codigo = new Blob(["setInterval(() => postMessage(0), 1000)"], { type: "text/javascript" });
  new Worker(URL.createObjectURL(codigo)).onmessage = passar;
} catch {
  setInterval(passar, 1000);
}
