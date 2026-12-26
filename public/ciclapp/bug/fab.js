// Botão flutuante "Reportar bug" em todas as páginas do site, como no app.
// Ao tocar: o botão some do print, a página visível é capturada (html2canvas-pro,
// carregado só nessa hora), e abre o relato com a prévia do print e a opção de não
// anexar. O print fica só na memória da página e, se anexado, vai para o bucket
// privado do Supabase pela Edge Function `report-bug`.
// O botão pode ser arrastado para não cobrir nada; a posição fica salva no navegador.
import { auth } from "../comum.js";
import {
  GoogleAuthProvider, signInWithPopup, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import { enviarRelato, contexto } from "./envio.js";

const FAB_ID = "ciclapp-bug-fab";
const DLG_ID = "ciclapp-bug-dialogo";
const POS_KEY = "ciclapp.bugFab.pos";
const TAM = 44;          // lado do botão, em px
const MARGEM = 12;       // distância mínima das bordas
const MAX_LADO = 1600;   // lado maior do print enviado
const LIMIAR_ARRASTE = 6;
const URL_H2C = new URL("../vendor/html2canvas-pro.min.js", import.meta.url).href;

let carregandoH2c = null;
let printAtual = null; // { base64, dataUrl } ou null

function carregarHtml2canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  carregandoH2c ??= new Promise((ok, falha) => {
    const s = document.createElement("script");
    s.src = URL_H2C;
    s.onload = () => (window.html2canvas ? ok(window.html2canvas) : falha(new Error("html2canvas indisponível")));
    s.onerror = () => { carregandoH2c = null; falha(new Error("não carregou o capturador de tela")); };
    document.head.appendChild(s);
  });
  return carregandoH2c;
}

/** Captura só o que está visível na janela, sem o botão nem o diálogo. */
async function capturarTela() {
  const html2canvas = await carregarHtml2canvas();
  const fundo = getComputedStyle(document.body).backgroundColor;
  const canvas = await html2canvas(document.body, {
    x: scrollX, y: scrollY, width: innerWidth, height: innerHeight,
    windowWidth: document.documentElement.clientWidth,
    windowHeight: innerHeight,
    scale: Math.min(devicePixelRatio || 1, 2),
    backgroundColor: fundo && fundo !== "rgba(0, 0, 0, 0)" ? fundo : null,
    logging: false,
    ignoreElements: (el) => el.id === FAB_ID || el.id === DLG_ID,
  });
  const fator = Math.min(1, MAX_LADO / Math.max(canvas.width, canvas.height));
  let saida = canvas;
  if (fator < 1) {
    saida = document.createElement("canvas");
    saida.width = Math.round(canvas.width * fator);
    saida.height = Math.round(canvas.height * fator);
    saida.getContext("2d").drawImage(canvas, 0, 0, saida.width, saida.height);
  }
  const dataUrl = saida.toDataURL("image/jpeg", 0.8);
  return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1) };
}

// ── Botão ────────────────────────────────────────────────────────────────────

function criarBotao() {
  const b = document.createElement("button");
  b.id = FAB_ID;
  b.type = "button";
  b.title = "Reportar bug (tira um print desta tela)";
  b.setAttribute("aria-label", "Reportar bug");
  b.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M20 8h-2.81a5.985 5.985 0 0 0-1.82-1.96L17 4.41 15.59 3l-2.17 2.17a6.002 6.002 0 0 0-2.83 0L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81A5.99 5.99 0 0 0 12 21a5.99 5.99 0 0 0 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z"/></svg>';
  document.body.appendChild(b);
  document.body.classList.add("com-bug-fab");
  return b;
}

function posicionar(b, pos) {
  const maxX = innerWidth - TAM - MARGEM;
  const maxY = innerHeight - TAM - MARGEM;
  const x = Math.min(Math.max(MARGEM, MARGEM + pos.fx * (maxX - MARGEM)), maxX);
  const y = Math.min(Math.max(MARGEM, MARGEM + pos.fy * (maxY - MARGEM)), maxY);
  b.style.left = x + "px";
  b.style.top = y + "px";
}

function lerPosicao() {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) || "null");
    if (p && Number.isFinite(p.fx) && Number.isFinite(p.fy)) return p;
  } catch { /* ignora */ }
  return { fx: 1, fy: 1 }; // canto de baixo, à direita
}

function ligarArraste(b, aoTocar) {
  let pos = lerPosicao();
  posicionar(b, pos);
  addEventListener("resize", () => posicionar(b, pos));

  let inicio = null;
  let arrastou = false;
  b.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    inicio = { px: e.clientX, py: e.clientY, x: b.offsetLeft, y: b.offsetTop };
    arrastou = false;
    b.setPointerCapture(e.pointerId);
  });
  b.addEventListener("pointermove", (e) => {
    if (!inicio) return;
    const dx = e.clientX - inicio.px;
    const dy = e.clientY - inicio.py;
    if (!arrastou && Math.hypot(dx, dy) < LIMIAR_ARRASTE) return;
    arrastou = true;
    const maxX = innerWidth - TAM - MARGEM;
    const maxY = innerHeight - TAM - MARGEM;
    const x = Math.min(Math.max(MARGEM, inicio.x + dx), maxX);
    const y = Math.min(Math.max(MARGEM, inicio.y + dy), maxY);
    b.style.left = x + "px";
    b.style.top = y + "px";
    pos = { fx: (x - MARGEM) / Math.max(1, maxX - MARGEM), fy: (y - MARGEM) / Math.max(1, maxY - MARGEM) };
  });
  const soltar = () => {
    if (!inicio) return;
    inicio = null;
    if (arrastou) {
      try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* ignora */ }
    }
  };
  b.addEventListener("pointerup", soltar);
  b.addEventListener("pointercancel", soltar);
  b.addEventListener("click", (e) => {
    if (arrastou) { e.preventDefault(); arrastou = false; return; }
    aoTocar();
  });
}

// ── Diálogo ──────────────────────────────────────────────────────────────────

function criarDialogo() {
  const d = document.createElement("dialog");
  d.id = DLG_ID;
  d.innerHTML = `
    <form method="dialog" class="bug-dlg" novalidate>
      <h2>Reportar bug</h2>
      <div class="bug-dlg-print">
        <img alt="Prévia do print desta tela" />
        <label class="bug-dlg-check"><input type="checkbox" name="anexar" checked /> Anexar este print</label>
        <p class="muted">Confira se o print não mostra nada que você não queira enviar. Ele vai só para o
          armazenamento privado do CiclApp e não fica salvo neste aparelho.</p>
      </div>
      <p class="bug-dlg-semprint muted" hidden></p>
      <label for="bug-dlg-titulo">Título curto</label>
      <input id="bug-dlg-titulo" name="titulo" type="text" maxlength="160" placeholder="Ex.: Treino não salva a carga" />
      <label for="bug-dlg-descricao">O que aconteceu</label>
      <textarea id="bug-dlg-descricao" name="descricao" maxlength="8000"
        placeholder="O que você fez, o que apareceu e o que esperava."></textarea>
      <div class="bug-dlg-login" hidden>
        <p class="muted">Para enviar, entre com a mesma conta Google do app.</p>
        <button type="button" class="bug-dlg-entrar">Entrar com Google</button>
      </div>
      <p class="bug-dlg-status muted" role="status" aria-live="polite"></p>
      <div class="linha-acoes bug-dlg-acoes">
        <button type="button" class="bug-dlg-cancelar">Cancelar</button>
        <button type="submit" class="primary bug-dlg-enviar">Enviar</button>
      </div>
    </form>`;
  document.body.appendChild(d);

  const q = (s) => d.querySelector(s);
  const status = (texto, tipo = "muted") => {
    const el = q(".bug-dlg-status");
    el.textContent = texto;
    el.className = "bug-dlg-status " + tipo;
  };
  const atualizarLogin = () => {
    const logado = !!auth.currentUser;
    q(".bug-dlg-login").hidden = logado;
    q(".bug-dlg-enviar").disabled = !logado;
  };
  onAuthStateChanged(auth, atualizarLogin);

  q(".bug-dlg-cancelar").addEventListener("click", () => d.close());
  d.addEventListener("close", () => { printAtual = null; q(".bug-dlg-print img").removeAttribute("src"); });
  q(".bug-dlg-entrar").addEventListener("click", () => {
    signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => {
      status(e.code === "auth/unauthorized-domain"
        ? `O domínio ${location.hostname} ainda não está autorizado no Firebase.`
        : "Erro no login: " + e.message, "erro");
    });
  });

  q("form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const titulo = q("#bug-dlg-titulo").value.trim();
    const descricao = q("#bug-dlg-descricao").value.trim();
    if (!titulo || !descricao) { status("Preencha o título e o que aconteceu.", "erro"); return; }
    const usuario = auth.currentUser;
    if (!usuario) { atualizarLogin(); status("Entre com a conta Google primeiro.", "erro"); return; }

    const anexar = q('input[name="anexar"]').checked && printAtual;
    const botao = q(".bug-dlg-enviar");
    botao.disabled = true;
    status(anexar ? "Enviando com o print…" : "Enviando…");
    const r = await enviarRelato(usuario, {
      titulo,
      descricao: descricao + contexto(location.href),
      printBase64: anexar ? printAtual.base64 : null,
    });
    botao.disabled = false;
    if (r.ok) {
      q("form").reset();
      status("");
      d.close();
      avisar(`Recebido! Virou o relato #${r.reportId}.`);
    } else {
      status(r.erro + " O texto continua aqui: tente de novo ou copie antes de fechar.", "erro");
    }
  });

  return {
    abrir(print, motivoSemPrint) {
      printAtual = print;
      q(".bug-dlg-print").hidden = !print;
      if (print) q(".bug-dlg-print img").src = print.dataUrl;
      q('input[name="anexar"]').checked = !!print;
      const sem = q(".bug-dlg-semprint");
      sem.hidden = !!print;
      sem.textContent = print ? "" : `Não deu para tirar o print (${motivoSemPrint}). O relato vai sem imagem.`;
      status("");
      atualizarLogin();
      d.showModal();
      q("#bug-dlg-titulo").focus();
    },
  };
}

function avisar(texto) {
  const t = document.createElement("div");
  t.className = "bug-aviso";
  t.setAttribute("role", "status");
  t.textContent = texto;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

// ── Início ───────────────────────────────────────────────────────────────────

function iniciar() {
  if (document.getElementById(FAB_ID)) return;
  const botao = criarBotao();
  const dialogo = criarDialogo();
  let ocupado = false;
  ligarArraste(botao, async () => {
    if (ocupado) return;
    ocupado = true;
    botao.style.visibility = "hidden";
    document.documentElement.classList.add("bug-capturando");
    let print = null;
    let motivo = "";
    try {
      print = await capturarTela();
    } catch (e) {
      motivo = e.message || "erro desconhecido";
    } finally {
      botao.style.visibility = "";
      document.documentElement.classList.remove("bug-capturando");
      ocupado = false;
    }
    dialogo.abrir(print, motivo);
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
else iniciar();
