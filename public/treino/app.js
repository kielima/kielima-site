// treino — PWA de registro dos treinos (kielima.com/treino).
// Os dados moram no Supabase (schema "treino"); uma cópia fica no
// localStorage para o app abrir e o treino rodar sem rede. Um treino
// terminado offline entra numa fila e sobe na próxima vez que houver rede.
import { SUPABASE_URL, SUPABASE_ANON_KEY, SCHEMA } from "./config.js";

const CHAVE_DADOS = "treino_dados";
const CHAVE_FILA = "treino_fila";
const CHAVE_ATIVO = "treino_ativo";
const LOCAIS = ["casa", "motel", "academia", "rancho"];

const app = document.getElementById("app");
const estadoSync = document.getElementById("estado-sync");

let sb = null;
let usuario = null;
let D = carregarJSON(CHAVE_DADOS, null);
let fila = carregarJSON(CHAVE_FILA, []);
let W = carregarJSON(CHAVE_ATIVO, null);
let ultimoErro = "";
let relogioIntervalo = null;
let wakeLock = null;
let audio = null;

/* ---------------------------------------------------------------- utilidades */

function carregarJSON(chave, padrao) {
  try {
    const cru = localStorage.getItem(chave);
    return cru ? JSON.parse(cru) : padrao;
  } catch {
    return padrao;
  }
}
function salvarJSON(chave, valor) {
  if (valor === null) localStorage.removeItem(chave);
  else localStorage.setItem(chave, JSON.stringify(valor));
}

// "Hoje" é sempre o dia em America/Sao_Paulo, não em UTC.
function hojeStr(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}
function dataCurta(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}${a !== hojeStr().slice(0, 4) ? "/" + a.slice(2) : ""}`;
}
function diaSemana(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][new Date(a, m - 1, d).getDay()];
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
  );
}
function mmss(s) {
  s = Math.max(0, Math.round(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function num(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// Monta elementos sem innerHTML: todo texto que vem dos dados entra como
// textContent, nunca como marcação.
function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = !!v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos.flat()) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}
// replaceChildren sem os null/undefined/false dos ramos condicionais.
function trocar(el, ...filhos) {
  el.replaceChildren(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
}
function toast(msg) {
  const el = h("div", { class: "toast", role: "status" }, msg);
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}
function tela(...filhos) {
  app.replaceChildren(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
  window.scrollTo(0, 0);
}

/* ------------------------------------------------------------------- dados */

const dados = () => D || { exercicios: [], fichas: [], itens: [], agenda: [], etapas: [], metas: [], sessoes: [] };
const exercicio = (id) => dados().exercicios.find((e) => e.id === id);
const fichaPorCodigo = (c) => dados().fichas.find((f) => f.codigo === c);
const itensDaFicha = (fichaId) =>
  dados().itens.filter((i) => i.ficha_id === fichaId).sort((a, b) => a.ordem - b.ordem);

// Sessões já gravadas + as que ainda estão na fila, mais recentes primeiro.
function todasSessoes() {
  const ids = new Set(fila.map((f) => f.sessao.id));
  const gravadas = dados().sessoes.filter((s) => !ids.has(s.id));
  const pendentes = fila.map((f) => ({ ...f.sessao, series: f.series, pendente: true }));
  return [...pendentes, ...gravadas].sort((a, b) =>
    (b.data + (b.inicio || "")).localeCompare(a.data + (a.inicio || ""))
  );
}
const sessoesDeTreino = () => todasSessoes().filter((s) => s.ficha_codigo === "A" || s.ficha_codigo === "B");

function alvoTexto(it) {
  const lado = it.por_lado ? " por lado" : "";
  if (it.medida === "tempo") {
    if (it.tempo_min_s == null) return "tempo máximo";
    const t = it.tempo_min_s === it.tempo_max_s ? `${it.tempo_min_s} s` : `${it.tempo_min_s} a ${it.tempo_max_s} s`;
    return `${it.series} × ${t}${lado}`;
  }
  if (it.reps_min == null) return "máximo de repetições";
  const r = it.reps_min === it.reps_max ? `${it.reps_min}` : `${it.reps_min} a ${it.reps_max}`;
  return `${it.series} × ${r}${lado}`;
}

function itemCompleto(it) {
  const e = exercicio(it.exercicio_id) || {};
  return {
    exercicio_id: it.exercicio_id,
    nome: e.nome || "exercício",
    medida: e.medida || "reps",
    por_lado: !!e.por_lado,
    como_fazer: e.como_fazer || "",
    cuidados: e.cuidados || "",
    equipamento: e.equipamento || "",
    series: it.series,
    reps_min: it.reps_min,
    reps_max: it.reps_max,
    tempo_min_s: it.tempo_min_s,
    tempo_max_s: it.tempo_max_s,
    descanso_s: it.descanso_s,
    observacao: it.observacao || "",
  };
}

// Últimos valores registrados de um exercício, para pré-preencher.
function ultimoRegistro(exercicioId) {
  for (const s of todasSessoes()) {
    const linhas = (s.series || []).filter((r) => r.exercicio_id === exercicioId && r.feito);
    if (linhas.length) return linhas;
  }
  return [];
}

/* ------------------------------------------------------------ sincronização */

function mostrarEstado() {
  estadoSync.classList.remove("alerta");
  if (!navigator.onLine) {
    estadoSync.textContent = fila.length ? `offline · ${fila.length} na fila` : "offline";
  } else if (!usuario) {
    estadoSync.textContent = D ? "sem login" : "";
  } else if (ultimoErro) {
    estadoSync.textContent = "erro ao sincronizar";
    estadoSync.classList.add("alerta");
  } else if (fila.length) {
    estadoSync.textContent = `${fila.length} na fila`;
  } else if (D?.atualizado) {
    const t = new Date(D.atualizado);
    estadoSync.textContent = `sincronizado ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
  } else {
    estadoSync.textContent = "";
  }
}

async function enviarFila() {
  while (fila.length) {
    const { sessao, series } = fila[0];
    let r = await sb.from("sessoes").upsert(sessao, { onConflict: "id" });
    if (r.error) throw r.error;
    if (series.length) {
      r = await sb.from("series").upsert(series, { onConflict: "id" });
      if (r.error) throw r.error;
    }
    fila.shift();
    salvarJSON(CHAVE_FILA, fila);
  }
}

async function baixarTudo() {
  const pedir = (tabela, ordem) => {
    let q = sb.from(tabela).select("*").limit(5000);
    if (ordem) q = q.order(ordem, { ascending: false });
    return q;
  };
  const [ex, fi, it, ag, et, me, se, sr] = await Promise.all([
    pedir("exercicios"), pedir("fichas"), pedir("ficha_itens"), pedir("agenda"),
    pedir("etapas"), pedir("metas"), pedir("sessoes", "data"), pedir("series"),
  ]);
  for (const r of [ex, fi, it, ag, et, me, se, sr]) if (r.error) throw r.error;
  const porSessao = {};
  for (const linha of sr.data) (porSessao[linha.sessao_id] ||= []).push(linha);
  for (const lista of Object.values(porSessao)) lista.sort((a, b) => a.volta - b.volta || (a.criado_em || "").localeCompare(b.criado_em || ""));
  D = {
    exercicios: ex.data.sort((a, b) => a.nome.localeCompare(b.nome, "pt")),
    fichas: fi.data.sort((a, b) => a.ordem - b.ordem),
    itens: it.data,
    agenda: ag.data.sort((a, b) => a.data.localeCompare(b.data)),
    etapas: et.data.sort((a, b) => a.ordem - b.ordem),
    metas: me.data,
    sessoes: se.data.map((s) => ({ ...s, series: porSessao[s.id] || [] })),
    atualizado: Date.now(),
  };
  salvarJSON(CHAVE_DADOS, D);
}

function explicarErro(e) {
  const msg = e?.message || String(e);
  if (e?.code === "PGRST106" || /Invalid schema/i.test(msg)) {
    return "O schema treino ainda não está em Exposed schemas no painel do Supabase.";
  }
  if (/JWT|401|not authorized|permission/i.test(msg)) return "Login expirado. Entre de novo.";
  return msg;
}

async function sincronizar({ silencioso = false } = {}) {
  if (!sb || !usuario || !navigator.onLine) return mostrarEstado();
  estadoSync.textContent = "sincronizando…";
  try {
    await enviarFila();
    await baixarTudo();
    ultimoErro = "";
  } catch (e) {
    ultimoErro = explicarErro(e);
    if (!silencioso) toast(ultimoErro);
  }
  mostrarEstado();
  if (!W) rotear();
}

/* ------------------------------------------------------------------ início */

async function iniciar() {
  if (window.supabase?.createClient) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      db: { schema: SCHEMA },
      auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
    });
    try {
      const { data } = await sb.auth.getSession();
      usuario = data.session?.user || null;
    } catch {
      usuario = null;
    }
    sb.auth.onAuthStateChange((_ev, sessao) => {
      const antes = usuario?.id;
      usuario = sessao?.user || null;
      if (usuario && usuario.id !== antes) sincronizar({ silencioso: true });
      mostrarEstado();
    });
    // Tira o ?code= do endereço depois do retorno do Google.
    if (location.search.includes("code=")) history.replaceState(null, "", location.pathname + (location.hash || "#hoje"));
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  window.addEventListener("hashchange", () => rotear());
  window.addEventListener("online", () => sincronizar({ silencioso: true }));
  window.addEventListener("offline", mostrarEstado);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && W) pedirTelaAcesa();
  });

  mostrarEstado();
  rotear();
  if (usuario) sincronizar({ silencioso: !!D });
}

function entrar() {
  if (!sb) return toast("Sem conexão com o Supabase. Tente de novo com internet.");
  sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: new URL("./", location.href).href },
  });
}

/* ------------------------------------------------------------------ rotas */

function rotear() {
  document.body.classList.toggle("em-treino", !!W && location.hash === "#treino");
  if (!D) return telaLogin();
  const aba = (location.hash || "#hoje").slice(1);
  document.querySelectorAll("#abas a").forEach((a) => {
    if (a.dataset.aba === aba) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  pararRelogio();
  if (aba === "treino" && W) return telaPasso();
  if (aba === "historico") return telaHistorico();
  if (aba === "evolucao") return telaEvolucao();
  if (aba === "fichas") return telaFichas();
  if (aba === "biblioteca") return telaBiblioteca();
  return telaHoje();
}

function telaLogin() {
  tela(
    h("h1", {}, "treino"),
    h("p", { class: "mudo" }, "Fichas, registro das séries e evolução, rumo à calistenia."),
    h("div", { class: "cartao" },
      h("p", {}, "Entre com a mesma conta Google do app de produtividade."),
      h("div", { class: "linha-botoes" }, h("button", { class: "primario", onclick: entrar }, "Entrar com Google")),
      ultimoErro ? h("p", { class: "mudo" }, ultimoErro) : null
    )
  );
}

function avisoConta() {
  if (usuario || !sb) return null;
  return h("div", { class: "aviso-topo" },
    "Você está usando a cópia guardada no aparelho. ",
    h("a", { href: "#", onclick: (e) => { e.preventDefault(); entrar(); } }, "Entre"),
    " para sincronizar."
  );
}

/* ------------------------------------------------------------------- hoje */

function metaAtual() {
  const hoje = hojeStr();
  const metas = dados().metas.slice().sort((a, b) => a.fim.localeCompare(b.fim));
  return metas.find((m) => m.fim >= hoje) || metas[metas.length - 1] || null;
}
function etapaAtual() {
  const hoje = hojeStr();
  const etapas = dados().etapas;
  return etapas.find((e) => (!e.inicio || e.inicio <= hoje) && (!e.fim || e.fim >= hoje)) || etapas[0] || null;
}
function semanaAtual() {
  const hoje = hojeStr();
  const ag = dados().agenda;
  const proxima = ag.find((a) => a.data >= hoje);
  return proxima ? proxima.semana : ag.length ? ag[ag.length - 1].semana + 1 : 1;
}
function sugestaoFicha() {
  const ultima = sessoesDeTreino()[0];
  if (ultima) return ultima.ficha_codigo === "A" ? "B" : "A";
  const hoje = hojeStr();
  return dados().agenda.find((a) => a.data >= hoje)?.ficha_codigo || "A";
}

// Regra do plano: bateu o topo da faixa em todas as séries em 2 treinos
// seguidos → passe para a variação mais difícil.
function sugestoesDeProgresso() {
  const saida = [];
  for (const codigo of ["A", "B"]) {
    const ficha = fichaPorCodigo(codigo);
    if (!ficha) continue;
    for (const it of itensDaFicha(ficha.id)) {
      const e = exercicio(it.exercicio_id);
      if (!e) continue;
      const topo = e.medida === "tempo" ? it.tempo_max_s : it.reps_max;
      if (!topo) continue;
      const ultimas = todasSessoes()
        .map((s) => (s.series || []).filter((r) => r.exercicio_id === e.id && r.feito))
        .filter((l) => l.length)
        .slice(0, 2);
      if (ultimas.length < 2) continue;
      const bateu = ultimas.every((linhas) =>
        linhas.every((r) => (e.medida === "tempo" ? r.tempo_s : r.reps) >= topo)
      );
      if (bateu) saida.push({ e, proximo: e.progride_para ? exercicio(e.progride_para) : null });
    }
  }
  return saida;
}

function telaHoje() {
  const hoje = hojeStr();
  const meta = metaAtual();
  const etapa = etapaAtual();
  const treinos = sessoesDeTreino();
  const feitos = meta ? treinos.filter((s) => s.data >= meta.inicio && s.data <= meta.fim).length : 0;
  const proximo = dados().agenda.find((a) => a.data >= hoje);
  const semana = semanaAtual();
  const fezTeste = todasSessoes().some((s) => s.ficha_codigo === "TB");
  const sugestao = sugestaoFicha();
  const progresso = sugestoesDeProgresso();
  const fichasTreino = dados().fichas.filter((f) => f.tipo === "treino" && f.ativa);

  let escolha = { ficha: sugestao, local: "casa", reduzir: semana <= 2, teste: !fezTeste };
  if (proximo?.local && LOCAIS.includes(proximo.local)) escolha.local = proximo.local;

  const seletor = (opcoes, atual, aoEscolher) => {
    const caixa = h("div", { class: "seletor" });
    for (const [valor, rotulo] of opcoes) {
      caixa.append(h("button", {
        type: "button", "aria-pressed": String(valor === atual),
        onclick: () => {
          caixa.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
          caixa.querySelector(`[data-v="${valor}"]`).setAttribute("aria-pressed", "true");
          aoEscolher(valor);
        },
        "data-v": valor,
      }, rotulo));
    }
    return caixa;
  };

  const blocoAtivo = W
    ? h("div", { class: "cartao destaque" },
        h("p", { class: "rotulo" }, "treino em andamento"),
        h("h3", {}, fichaPorCodigo(W.fichaCodigo)?.nome || `Treino ${W.fichaCodigo}`),
        h("p", { class: "mudo" }, `Passo ${W.passo + 1} de ${W.passos.length}`),
        h("div", { class: "linha-botoes" },
          h("button", { class: "primario", onclick: () => (location.hash = "#treino") }, "Continuar"),
          h("button", { class: "perigo", onclick: descartarTreino }, "Descartar")
        )
      )
    : h("div", { class: "cartao destaque" },
        h("p", { class: "rotulo" }, "começar treino"),
        h("label", {}, "Ficha"),
        seletor(fichasTreino.map((f) => [f.codigo, f.nome.replace(/^Treino /, "")]), escolha.ficha, (v) => (escolha.ficha = v)),
        h("label", {}, "Onde"),
        seletor(LOCAIS.map((l) => [l, l]), escolha.local, (v) => (escolha.local = v)),
        h("label", {}, "Séries"),
        seletor([["cheias", "as da ficha"], ["duas", "2 de cada"]], escolha.reduzir ? "duas" : "cheias", (v) => (escolha.reduzir = v === "duas")),
        semana <= 2 ? h("p", { class: "mudo" }, "Semanas 1 e 2: 2 séries de cada exercício, no número mais baixo da faixa.") : h("p", { class: "mudo" }, "Da semana 3: exercícios 1 a 3 com 3 séries se nada doeu no dia seguinte. Para ficar com 2 nos 4 a 6, edite a ficha."),
        h("div", { class: "check-item" },
          h("input", { type: "checkbox", id: "com-teste", checked: escolha.teste, onchange: (e) => (escolha.teste = e.target.checked) }),
          h("label", { for: "com-teste" }, fezTeste ? "Incluir o teste de base (refazer no fim de janeiro)" : "Incluir o teste de base (1º treino)")
        ),
        h("div", { class: "linha-botoes" },
          h("button", { class: "primario cheio", onclick: () => comecarTreino(escolha) }, "Iniciar treino")
        )
      );

  tela(
    avisoConta(),
    h("p", { class: "rotulo" }, `${diaSemana(hoje)} · ${dataCurta(hoje)}${etapa ? ` · etapa ${etapa.ordem}: ${etapa.nome}` : ""}`),
    h("h1", {}, proximo ? (proximo.data === hoje ? `Hoje: Treino ${proximo.ficha_codigo}` : `Próximo: ${diaSemana(proximo.data)} ${dataCurta(proximo.data)}`) : "Bom treino"),
    proximo ? h("p", { class: "mudo" }, [proximo.alternativa, proximo.local, proximo.observacao].filter(Boolean).join(" · ")) : null,
    meta
      ? h("div", { class: "cartao" },
          h("div", { class: "topo-item", style: "display:flex;justify-content:space-between" },
            h("span", { class: "rotulo" }, meta.nome),
            h("strong", {}, `${feitos}/${meta.treinos_alvo}`)
          ),
          h("div", { class: "barra" }, h("span", { style: `width:${Math.min(100, (feitos / meta.treinos_alvo) * 100)}%` })),
          h("p", { class: "mudo" }, `De ${dataCurta(meta.inicio)} a ${dataCurta(meta.fim)}, ${meta.por_semana || 2} por semana.`)
        )
      : null,
    blocoAtivo,
    progresso.length
      ? h("div", { class: "cartao" },
          h("p", { class: "rotulo" }, "hora de progredir"),
          h("ul", { class: "lista" }, progresso.map(({ e, proximo: p }) =>
            h("li", {}, `${e.nome}: bateu o topo da faixa em 2 treinos seguidos.`, p ? ` Próxima variação: ${p.nome}.` : " Dificulte a variação.")
          ))
        )
      : null,
    h("details", {},
      h("summary", {}, "Agenda das semanas"),
      h("div", { class: "rolar" }, h("table", {},
        h("tr", {}, h("th", {}, "Sem."), h("th", {}, "Dia"), h("th", {}, "Ficha"), h("th", {}, "Onde")),
        dados().agenda.map((a) => h("tr", {},
          h("td", {}, a.semana),
          h("td", {}, `${diaSemana(a.data)} ${dataCurta(a.data)}`, a.alternativa ? h("div", { class: "mudo" }, a.alternativa) : null),
          h("td", {}, a.ficha_codigo || ""),
          h("td", {}, a.local || "", a.observacao ? h("div", { class: "mudo" }, a.observacao) : null)
        ))
      ))
    ),
    h("details", {},
      h("summary", {}, "Etapas até a calistenia"),
      h("ul", { class: "lista" }, dados().etapas.map((e) =>
        h("li", {},
          h("strong", {}, `${e.ordem}. ${e.nome}`), " ",
          h("span", { class: "mudo" }, [e.inicio && dataCurta(e.inicio), e.fim && dataCurta(e.fim)].filter(Boolean).join(" a ")),
          h("p", {}, e.foco || ""),
          h("p", { class: "mudo" }, `Marco: ${e.marco || ""}`)
        )
      ))
    )
  );
}

/* ----------------------------------------------------------- treino ativo */

// Séries tradicionais (Kiê, 21/12/2026): todas as séries de um exercício,
// com descanso entre elas, antes de passar ao próximo.
function montarPassos(fichaCodigo, reduzir, comTeste) {
  const passos = [];
  const aq = fichaPorCodigo("AQ");
  if (aq) {
    const itens = itensDaFicha(aq.id).map(itemCompleto);
    if (itens.length) passos.push({ tipo: "aquecimento", titulo: aq.nome, itens });
  }
  const tb = fichaPorCodigo("TB");
  if (comTeste && tb) {
    for (const it of itensDaFicha(tb.id)) passos.push({ tipo: "teste", titulo: tb.nome, item: itemCompleto(it) });
  }
  const ficha = fichaPorCodigo(fichaCodigo);
  const itens = ficha ? itensDaFicha(ficha.id).map(itemCompleto) : [];
  itens.forEach((it, i) => {
    const total = Math.max(1, reduzir ? Math.min(2, it.series || 1) : it.series || 1);
    const descanso = it.descanso_s ?? ficha?.descanso_voltas_s ?? 60;
    for (let s = 1; s <= total; s++) {
      passos.push({ tipo: "exercicio", titulo: ficha.nome, volta: s, voltas: total, item: it });
      const ultimo = s === total && i === itens.length - 1;
      if (!ultimo && descanso > 0) {
        passos.push({ tipo: "descanso", segundos: descanso, volta: s, voltas: total, nome: it.nome, proximo: s < total ? it.nome : itens[i + 1].nome });
      }
    }
  });
  const al = fichaPorCodigo("AL");
  if (al) for (const it of itensDaFicha(al.id)) passos.push({ tipo: "alongamento", titulo: al.nome, item: itemCompleto(it) });
  passos.push({ tipo: "fim" });
  return passos;
}

function comecarTreino(escolha) {
  if (!fichaPorCodigo(escolha.ficha)) return toast("Ficha não encontrada.");
  prepararSom();
  W = {
    id: uuid(),
    fichaCodigo: escolha.ficha,
    local: escolha.local,
    reduzir: escolha.reduzir,
    comTeste: escolha.teste,
    inicio: new Date().toISOString(),
    passo: 0,
    passos: montarPassos(escolha.ficha, escolha.reduzir, escolha.teste),
    reg: {},
    dor: "",
    notas: "",
  };
  salvarW();
  pedirTelaAcesa();
  location.hash = "#treino";
}

function salvarW() {
  salvarJSON(CHAVE_ATIVO, W);
}

function descartarTreino() {
  if (!confirm("Descartar o treino em andamento? O que foi anotado nele se perde.")) return;
  W = null;
  salvarW();
  soltarTelaAcesa();
  rotear();
}

function irPara(i) {
  W.passo = Math.max(0, Math.min(W.passos.length - 1, i));
  delete W.fimDescanso;
  salvarW();
  telaPasso();
}

async function pedirTelaAcesa() {
  try {
    if ("wakeLock" in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => (wakeLock = null));
    }
  } catch { /* sem permissão: segue sem */ }
}
function soltarTelaAcesa() {
  wakeLock?.release?.();
  wakeLock = null;
}

function prepararSom() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
  } catch { audio = null; }
}
function apitar(vezes = 2) {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (let i = 0; i < vezes; i++) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.15;
    o.connect(g).connect(audio.destination);
    const t = audio.currentTime + i * 0.3;
    o.start(t);
    o.stop(t + 0.18);
  }
}

function pararRelogio() {
  if (relogioIntervalo) clearInterval(relogioIntervalo);
  relogioIntervalo = null;
}

// Relógio que sobrevive à tela apagada: guarda o instante final, não a contagem.
function relogio({ segundos, regressivo = true, aoAcabar, aoParar }) {
  const visor = h("div", { class: "relogio" }, regressivo ? mmss(segundos) : "0:00");
  let fim = null, inicio = null, rodando = false, acabou = false;
  const botao = h("button", { class: "cheio", type: "button" }, regressivo ? `▶ Iniciar ${segundos} s` : "▶ Cronometrar");
  const tick = () => {
    if (!rodando) return;
    if (regressivo) {
      const resta = (fim - Date.now()) / 1000;
      visor.textContent = mmss(Math.ceil(resta));
      if (resta <= 0 && !acabou) {
        acabou = true;
        rodando = false;
        visor.classList.add("fim");
        visor.textContent = "0:00";
        botao.textContent = "↻ De novo";
        apitar();
        aoAcabar?.();
      }
    } else {
      visor.textContent = mmss((Date.now() - inicio) / 1000);
    }
  };
  botao.addEventListener("click", () => {
    prepararSom();
    if (!rodando) {
      rodando = true;
      acabou = false;
      visor.classList.remove("fim");
      inicio = Date.now();
      fim = Date.now() + segundos * 1000;
      botao.textContent = regressivo ? "■ Parar" : "■ Parar e anotar";
      pararRelogio();
      relogioIntervalo = setInterval(tick, 250);
    } else {
      rodando = false;
      pararRelogio();
      const decorrido = Math.round((Date.now() - inicio) / 1000);
      botao.textContent = regressivo ? "↻ De novo" : "▶ Cronometrar";
      aoParar?.(decorrido);
    }
  });
  return h("div", {}, visor, botao);
}

function cabecalhoPasso(p) {
  const total = W.passos.length;
  return [
    h("div", { class: "passo-topo" },
      h("span", { class: "rotulo" }, `${W.passo + 1}/${total} · ${p.titulo || ""}${p.volta && p.tipo === "exercicio" ? ` · série ${p.volta}/${p.voltas}` : ""}`),
      h("button", { class: "pequeno", onclick: () => (location.hash = "#hoje") }, "Pausar")
    ),
    h("div", { class: "progresso" }, h("span", { style: `width:${(W.passo / (total - 1)) * 100}%` })),
  ];
}

function acoesPasso({ proximo = "Feito →", aoAvancar } = {}) {
  return h("div", { class: "passo-acoes" },
    h("div", { class: "linha-botoes" },
      W.passo > 0 ? h("button", { onclick: () => irPara(W.passo - 1), style: "flex:0 0 auto" }, "←") : null,
      h("button", { class: "primario", onclick: () => { aoAvancar?.(); irPara(W.passo + 1); } }, proximo)
    )
  );
}

function detalhesExercicio(it) {
  if (!it.como_fazer && !it.cuidados && !it.observacao) return null;
  return h("details", {},
    h("summary", {}, "Como fazer e cuidados"),
    it.observacao ? h("p", {}, it.observacao) : null,
    it.como_fazer ? h("p", {}, it.como_fazer) : null,
    it.cuidados ? h("p", { class: "mudo" }, "Cuidado: ", it.cuidados) : null
  );
}

// Campos de reps ou tempo, por lado quando o exercício pede.
function camposRegistro(p, chave, { maximo = false } = {}) {
  const it = p.item;
  const reg = (W.reg[chave] ||= { feito: true });
  const anteriores = ultimoRegistro(it.exercicio_id);
  const sugerido = (lado) => {
    const linha = anteriores.find((r) => (r.lado || null) === lado) || anteriores[0];
    if (maximo) return "";
    if (it.medida === "tempo") return linha?.tempo_s ?? it.tempo_min_s ?? "";
    return linha?.reps ?? it.reps_min ?? "";
  };
  const lados = it.por_lado ? [["dir", "Direito"], ["esq", "Esquerdo"]] : [[null, it.medida === "tempo" ? "Segundos" : "Repetições"]];
  const campo = it.medida === "tempo" ? "tempo_s" : "reps";

  const caixa = h("div", {});
  const grade = h("div", { class: lados.length > 1 ? "grade-2" : "" });
  const entradas = {};
  for (const [lado, rotulo] of lados) {
    const k = lado || "unico";
    reg[k] ||= {};
    if (reg[k][campo] === undefined) reg[k][campo] = sugerido(lado);
    const entrada = h("input", {
      class: "campo-num", inputmode: "numeric", type: "number", min: "0",
      value: reg[k][campo], "aria-label": rotulo,
      oninput: (e) => { reg[k][campo] = e.target.value; salvarW(); },
    });
    entradas[k] = entrada;
    grade.append(h("div", {}, h("label", {}, rotulo + (it.medida === "tempo" && lados.length > 1 ? " (s)" : "")), entrada));
  }
  caixa.append(grade);

  if (it.medida === "tempo") {
    const alvoLado = { k: lados[0][0] || "unico" };
    const qual = lados.length > 1
      ? h("div", { class: "seletor", style: "margin-top:10px" }, lados.map(([lado, rotulo]) =>
          h("button", {
            type: "button", "aria-pressed": String((lado || "unico") === alvoLado.k),
            onclick: (e) => {
              alvoLado.k = lado || "unico";
              e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
              e.currentTarget.setAttribute("aria-pressed", "true");
            },
          }, `Cronometrar ${rotulo.toLowerCase()}`)
        ))
      : null;
    if (qual) caixa.append(qual);
    caixa.append(relogio({
      segundos: 0, regressivo: false,
      aoParar: (s) => {
        reg[alvoLado.k][campo] = s;
        entradas[alvoLado.k].value = s;
        salvarW();
      },
    }));
  }

  const extras = h("details", {},
    h("summary", {}, "Carga, variação ou observação"),
    h("div", { class: "grade-2" },
      h("div", {}, h("label", {}, "Carga (kg)"), h("input", {
        type: "number", inputmode: "decimal", step: "0.5", value: reg.carga ?? "",
        oninput: (e) => { reg.carga = e.target.value; salvarW(); },
      })),
      h("div", {}, h("label", {}, "Variação"), h("input", {
        type: "text", value: reg.variacao ?? anteriores[0]?.variacao ?? "", placeholder: "ex.: mãos na mesa",
        oninput: (e) => { reg.variacao = e.target.value; salvarW(); },
      }))
    ),
    h("label", {}, "Observação"),
    h("input", { type: "text", value: reg.obs ?? "", oninput: (e) => { reg.obs = e.target.value; salvarW(); } })
  );
  if (reg.variacao === undefined && anteriores[0]?.variacao) reg.variacao = anteriores[0].variacao;
  caixa.append(extras);

  if (anteriores.length) {
    const txt = anteriores.map((r) => `${r.lado ? r.lado + " " : ""}${it.medida === "tempo" ? (r.tempo_s ?? "–") + " s" : r.reps ?? "–"}`).join(", ");
    caixa.append(h("p", { class: "mudo" }, `Última vez: ${txt}`));
  }
  return caixa;
}

function telaPasso() {
  pararRelogio();
  document.body.classList.add("em-treino");
  const p = W.passos[W.passo];
  const chave = String(W.passo);

  if (p.tipo === "aquecimento") {
    const reg = (W.reg[chave] ||= { feitos: [] });
    return tela(
      ...cabecalhoPasso(p),
      h("h1", {}, "Aquecimento"),
      h("p", { class: "mudo" }, "5 min, sem pressa."),
      h("div", {}, p.itens.map((it, i) => {
        const id = `aq-${i}`;
        return h("div", { class: "check-item" },
          h("input", {
            type: "checkbox", id, checked: reg.feitos.includes(i),
            onchange: (e) => {
              reg.feitos = e.target.checked ? [...new Set([...reg.feitos, i])] : reg.feitos.filter((x) => x !== i);
              salvarW();
            },
          }),
          h("label", { for: id }, h("strong", {}, it.nome), h("div", { class: "mudo" }, [it.reps_min ? `${it.reps_min}×` : "", it.observacao].filter(Boolean).join(" · ")))
        );
      })),
      acoesPasso({ proximo: "Começar →" })
    );
  }

  if (p.tipo === "teste") {
    const it = p.item;
    return tela(
      ...cabecalhoPasso(p),
      h("p", { class: "rotulo" }, "teste de base"),
      h("h1", {}, it.nome),
      h("p", { class: "alvo" }, it.medida === "tempo" ? "Tempo máximo" : "Máximo de repetições"),
      it.observacao ? h("p", {}, it.observacao) : null,
      camposRegistro(p, chave, { maximo: true }),
      h("div", { class: "linha-botoes" }, h("button", {
        class: "pequeno",
        onclick: () => { W.reg[chave] = { feito: false }; salvarW(); irPara(W.passo + 1); },
      }, "Pular este teste")),
      acoesPasso()
    );
  }

  if (p.tipo === "exercicio") {
    const it = p.item;
    return tela(
      ...cabecalhoPasso(p),
      h("h1", {}, it.nome),
      h("p", { class: "alvo" }, alvoTexto({ ...it, series: 1 }).replace(/^1 × /, "")),
      h("div", { class: "chips" },
        it.equipamento && it.equipamento !== "nenhum" ? h("span", { class: "chip" }, it.equipamento) : null,
        it.por_lado ? h("span", { class: "chip" }, "por lado") : null
      ),
      detalhesExercicio(it),
      camposRegistro(p, chave),
      it.medida === "reps" ? h("p", { class: "mudo" }, "2 a 3 s para descer. Pare 1 ou 2 repetições antes da falha.") : null,
      it.por_lado ? h("p", { class: "mudo" }, "Um lado e logo o outro, depois o descanso.") : null,
      h("div", { class: "linha-botoes" }, h("button", {
        class: "pequeno",
        onclick: () => { W.reg[chave] = { feito: false }; salvarW(); irPara(W.passo + 1); },
      }, "Pular")),
      acoesPasso({ aoAvancar: () => { W.reg[chave].feito = true; salvarW(); } })
    );
  }

  if (p.tipo === "descanso") {
    W.fimDescanso ||= Date.now() + p.segundos * 1000;
    salvarW();
    const visor = h("div", { class: "relogio" }, mmss(p.segundos));
    const tick = () => {
      const resta = (W.fimDescanso - Date.now()) / 1000;
      visor.textContent = mmss(Math.ceil(resta));
      if (resta <= 0) {
        pararRelogio();
        apitar(3);
        irPara(W.passo + 1);
      }
    };
    relogioIntervalo = setInterval(tick, 250);
    tela(
      ...cabecalhoPasso({ titulo: "descanso" }),
      h("h1", {}, "Descanso"),
      h("p", { class: "mudo" }, p.volta < p.voltas ? `Próxima: ${p.proximo}, série ${p.volta + 1} de ${p.voltas}.` : `Próximo exercício: ${p.proximo}.`),
      visor,
      h("div", { class: "linha-botoes" },
        h("button", { onclick: () => { W.fimDescanso += 30000; salvarW(); tick(); } }, "+30 s"),
        h("button", { class: "primario", onclick: () => irPara(W.passo + 1) }, "Pular")
      )
    );
    return tick();
  }

  if (p.tipo === "alongamento") {
    const it = p.item;
    const reg = (W.reg[chave] ||= { feito: false, segs: it.tempo_max_s || 30 });
    const vezes = it.series * (it.por_lado ? 2 : 1);
    reg.feitas ||= 0;
    const contador = h("p", { class: "alvo" }, `${reg.feitas}/${vezes} feitas`);
    return tela(
      ...cabecalhoPasso(p),
      h("p", { class: "rotulo" }, "alongamento"),
      h("h1", {}, it.nome),
      h("p", { class: "alvo" }, alvoTexto(it)),
      detalhesExercicio(it),
      relogio({
        segundos: it.tempo_max_s || 30,
        aoAcabar: () => {
          reg.feitas = Math.min(vezes, reg.feitas + 1);
          reg.feito = true;
          salvarW();
          contador.textContent = `${reg.feitas}/${vezes} feitas`;
        },
      }),
      contador,
      it.por_lado ? h("p", { class: "mudo" }, "Alterne os lados a cada série.") : null,
      acoesPasso({ aoAvancar: () => { reg.feito = true; salvarW(); } })
    );
  }

  // fim
  const minutos = Math.round((Date.now() - new Date(W.inicio).getTime()) / 60000);
  return tela(
    ...cabecalhoPasso({ titulo: "fim" }),
    h("h1", {}, "Treino feito"),
    h("p", { class: "mudo" }, `${minutos} min · ${W.local}${W.reduzir ? " · 2 séries de cada" : ""}`),
    h("label", {}, "Alguma dor? (deixe vazio se não)"),
    h("input", { type: "text", value: W.dor, placeholder: "ex.: lombar leve depois da ponte", oninput: (e) => { W.dor = e.target.value; salvarW(); } }),
    h("p", { class: "mudo" }, "Regra: nenhum treino pode deixar dor lombar ou dorsal por mais de 24 h. Se a dor descer para o braço ou formigar, pare."),
    h("label", {}, "Notas"),
    h("textarea", { oninput: (e) => { W.notas = e.target.value; salvarW(); } }, W.notas),
    h("div", { class: "passo-acoes" }, h("div", { class: "linha-botoes" },
      h("button", { onclick: () => irPara(W.passo - 1), style: "flex:0 0 auto" }, "←"),
      h("button", { class: "primario", onclick: concluirTreino }, "Salvar treino")
    ))
  );
}

function linhasDoPasso(p, reg, sessaoId) {
  if (!reg || !p.item) return [];
  const it = p.item;
  const base = {
    sessao_id: sessaoId,
    exercicio_id: it.exercicio_id,
    exercicio_nome: it.nome,
    volta: p.volta || 1,
    carga_kg: num(reg.carga),
    variacao: reg.variacao || null,
    obs: reg.obs || null,
    feito: reg.feito !== false,
  };
  if (p.tipo === "alongamento") {
    return [{ ...base, id: uuid(), tempo_s: reg.feito ? (it.tempo_max_s || 30) : null, reps: reg.feitas || null, feito: !!reg.feito }];
  }
  const lados = it.por_lado ? ["dir", "esq"] : [null];
  return lados.map((lado) => {
    const v = reg[lado || "unico"] || {};
    return { ...base, id: uuid(), lado, reps: it.medida === "tempo" ? null : num(v.reps), tempo_s: it.medida === "tempo" ? num(v.tempo_s) : null };
  });
}

function concluirTreino() {
  const fim = new Date();
  const ficha = fichaPorCodigo(W.fichaCodigo);
  const sessao = {
    id: W.id,
    ficha_id: ficha?.id || null,
    ficha_codigo: W.fichaCodigo,
    data: hojeStr(new Date(W.inicio)),
    inicio: W.inicio,
    fim: fim.toISOString(),
    duracao_min: Math.round((fim - new Date(W.inicio)) / 60000),
    local: W.local,
    voltas: null,
    alongamento_feito: W.passos.some((p, i) => p.tipo === "alongamento" && W.reg[i]?.feito),
    dor: W.dor || null,
    notas: W.notas || null,
  };
  const series = [];
  const teste = [];
  const tb = fichaPorCodigo("TB");
  const sessaoTesteId = uuid();
  W.passos.forEach((p, i) => {
    if (p.tipo === "exercicio" || p.tipo === "alongamento") series.push(...linhasDoPasso(p, W.reg[i], sessao.id));
    if (p.tipo === "teste" && W.reg[i]?.feito !== false) teste.push(...linhasDoPasso(p, W.reg[i], sessaoTesteId));
  });
  fila.push({ sessao, series: series.filter((s) => s.feito || p_naoVazio(s)) });
  // O teste de base vira uma sessão própria (TB), no mesmo dia, para a
  // evolução comparar só teste com teste e a meta contar só A e B.
  const testeValido = teste.filter((s) => s.reps != null || s.tempo_s != null);
  if (testeValido.length) {
    fila.push({
      sessao: { id: sessaoTesteId, ficha_id: tb?.id || null, ficha_codigo: "TB", data: sessao.data, inicio: W.inicio, fim: sessao.fim, local: W.local, voltas: 1 },
      series: testeValido,
    });
  }
  salvarJSON(CHAVE_FILA, fila);
  W = null;
  salvarW();
  soltarTelaAcesa();
  document.body.classList.remove("em-treino");
  toast(navigator.onLine && usuario ? "Treino salvo. Enviando…" : "Treino salvo no aparelho. Sobe quando houver rede.");
  location.hash = "#historico";
  sincronizar({ silencioso: false });
}
function p_naoVazio(s) {
  return s.reps != null || s.tempo_s != null;
}

/* -------------------------------------------------------------- histórico */

function resumoSeries(series) {
  const grupos = new Map();
  for (const r of series || []) {
    if (!grupos.has(r.exercicio_nome)) grupos.set(r.exercicio_nome, []);
    grupos.get(r.exercicio_nome).push(r);
  }
  return [...grupos.entries()].map(([nome, linhas]) => {
    const valores = linhas.filter((r) => r.feito).map((r) => {
      const v = r.tempo_s != null && r.reps == null ? `${r.tempo_s}s` : r.reps != null ? `${r.reps}` : "✓";
      return `${r.lado ? r.lado + " " : ""}${v}${r.carga_kg ? ` @${r.carga_kg}kg` : ""}`;
    });
    const variacao = linhas.find((r) => r.variacao)?.variacao;
    return h("li", {}, h("strong", {}, nome), variacao ? h("span", { class: "mudo" }, ` (${variacao})`) : null, h("div", { class: "mudo" }, valores.join(" · ") || "pulado"));
  });
}

async function apagarSessao(s) {
  if (s.pendente) {
    if (!confirm("Apagar este treino que ainda não subiu?")) return;
    fila = fila.filter((f) => f.sessao.id !== s.id);
    salvarJSON(CHAVE_FILA, fila);
    return rotear();
  }
  if (!sb || !usuario || !navigator.onLine) return toast("Para apagar um treino já salvo, precisa de rede e login.");
  if (!confirm(`Apagar o treino de ${dataCurta(s.data)}?`)) return;
  const { error } = await sb.from("sessoes").delete().eq("id", s.id);
  if (error) return toast(explicarErro(error));
  D.sessoes = D.sessoes.filter((x) => x.id !== s.id);
  salvarJSON(CHAVE_DADOS, D);
  rotear();
}

function telaHistorico() {
  const sessoes = todasSessoes();
  tela(
    avisoConta(),
    h("h1", {}, "Histórico"),
    h("p", { class: "mudo" }, `${sessoesDeTreino().length} treinos registrados.`),
    sessoes.length
      ? sessoes.map((s) => {
          const ficha = fichaPorCodigo(s.ficha_codigo);
          return h("div", { class: "cartao" },
            h("div", { style: "display:flex;justify-content:space-between;gap:8px" },
              h("div", {},
                h("p", { class: "rotulo" }, `${diaSemana(s.data)} ${dataCurta(s.data)}${s.local ? " · " + s.local : ""}${s.duracao_min ? ` · ${s.duracao_min} min` : ""}`),
                h("h3", {}, ficha?.nome || s.ficha_codigo || "Treino")
              ),
              s.pendente ? h("span", { class: "chip" }, "na fila") : null
            ),
            s.ficha_codigo !== "TB" ? h("p", { class: "mudo" }, s.alongamento_feito ? "Alongamento feito" : "Sem alongamento") : null,
            s.dor ? h("p", {}, "Dor: ", s.dor) : null,
            s.notas ? h("p", {}, s.notas) : null,
            h("details", {}, h("summary", {}, "Séries"), h("ul", { class: "lista" }, resumoSeries(s.series))),
            h("div", { class: "linha-botoes" }, h("button", { class: "pequeno perigo", style: "flex:0 0 auto", onclick: () => apagarSessao(s) }, "Apagar"))
          );
        })
      : h("p", { class: "vazio" }, "Nenhum treino ainda. O primeiro está marcado para terça, 22/12.")
  );
}

/* --------------------------------------------------------------- evolução */

function melhorDaSessao(s, ex) {
  const linhas = (s.series || []).filter((r) => r.exercicio_id === ex.id && r.feito);
  if (!linhas.length) return null;
  const vals = linhas.map((r) => (ex.medida === "tempo" ? r.tempo_s : r.reps)).filter((v) => v != null);
  return vals.length ? Math.max(...vals) : null;
}

function grafico(pontos, unidade) {
  const L = 600, A = 220, m = { e: 36, d: 12, t: 12, b: 28 };
  const svgNS = "http://www.w3.org/2000/svg";
  const el = (tag, at, txt) => {
    const n = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(at)) n.setAttribute(k, v);
    if (txt !== undefined) n.textContent = txt;
    return n;
  };
  const svg = el("svg", { viewBox: `0 0 ${L} ${A}`, class: "grafico", role: "img", "aria-label": "Evolução" });
  const max = Math.max(...pontos.map((p) => p.v), 1);
  const x = (i) => m.e + (pontos.length === 1 ? (L - m.e - m.d) / 2 : (i * (L - m.e - m.d)) / (pontos.length - 1));
  const y = (v) => A - m.b - (v / max) * (A - m.t - m.b);
  for (const f of [0, 0.5, 1]) {
    const v = Math.round(max * f);
    svg.append(el("line", { x1: m.e, x2: L - m.d, y1: y(v), y2: y(v), class: "eixo" }));
    svg.append(el("text", { x: 4, y: y(v) + 4 }, `${v}${unidade}`));
  }
  svg.append(el("polyline", { class: "linha", points: pontos.map((p, i) => `${x(i)},${y(p.v)}`).join(" ") }));
  pontos.forEach((p, i) => {
    svg.append(el("circle", { cx: x(i), cy: y(p.v), r: 4, class: "ponto" }));
    if (pontos.length <= 12 || i % Math.ceil(pontos.length / 8) === 0) svg.append(el("text", { x: x(i) - 14, y: A - 8 }, dataCurta(p.d)));
  });
  return svg;
}

function telaEvolucao() {
  const sessoes = todasSessoes().slice().reverse();
  const testes = sessoes.filter((s) => s.ficha_codigo === "TB");
  const tb = fichaPorCodigo("TB");
  const exTeste = tb ? itensDaFicha(tb.id).map((i) => exercicio(i.exercicio_id)).filter(Boolean) : [];
  const usados = dados().exercicios.filter((e) => sessoes.some((s) => (s.series || []).some((r) => r.exercicio_id === e.id && r.feito)) && e.grupo !== "alongamento");

  const area = h("div", {});
  const mostrar = (id) => {
    const ex = exercicio(id);
    if (!ex) return trocar(area);
    const pontos = sessoes.map((s) => ({ d: s.data, v: melhorDaSessao(s, ex), s })).filter((p) => p.v != null);
    const unidade = ex.medida === "tempo" ? "s" : "";
    const recorde = Math.max(...pontos.map((p) => p.v));
    trocar(area, 
      h("p", { class: "mudo" }, `Melhor série de cada treino. Recorde: ${recorde}${unidade}.`),
      pontos.length ? grafico(pontos, unidade) : null,
      h("ul", { class: "lista" }, pontos.slice().reverse().map((p) =>
        h("li", {}, h("strong", {}, `${dataCurta(p.d)} · ${p.s.ficha_codigo}`), h("div", { class: "mudo" },
          (p.s.series || []).filter((r) => r.exercicio_id === ex.id && r.feito)
            .map((r) => `${r.lado ? r.lado + " " : ""}${ex.medida === "tempo" ? r.tempo_s + "s" : r.reps}${r.variacao ? ` (${r.variacao})` : ""}`).join(" · ")
        ))
      ))
    );
  };

  const seletor = h("select", { onchange: (e) => mostrar(e.target.value) },
    h("option", { value: "" }, "Escolha um exercício"),
    usados.map((e) => h("option", { value: e.id }, e.nome))
  );

  tela(
    avisoConta(),
    h("h1", {}, "Evolução"),
    h("h2", {}, "Teste de base"),
    testes.length
      ? h("div", { class: "rolar" }, h("table", {},
          h("tr", {}, h("th", {}, "Teste"), testes.slice(-4).map((s) => h("th", {}, dataCurta(s.data)))),
          exTeste.map((ex) => h("tr", {},
            h("td", {}, ex.nome),
            testes.slice(-4).map((s) => {
              const linha = (s.series || []).find((r) => r.exercicio_id === ex.id);
              const v = linha ? (ex.medida === "tempo" ? linha.tempo_s : linha.reps) : null;
              return h("td", {}, v != null ? `${v}${ex.medida === "tempo" ? " s" : ""}` : "–", linha?.variacao ? h("div", { class: "mudo" }, linha.variacao) : null);
            })
          ))
        ))
      : h("p", { class: "vazio" }, "O teste de base entra no 1º treino. Os números aparecem aqui para comparar no fim de janeiro."),
    h("h2", {}, "Por exercício"),
    usados.length ? seletor : h("p", { class: "vazio" }, "Os gráficos aparecem depois do primeiro treino."),
    area
  );
}

/* ----------------------------------------------------------------- fichas */

function precisaRede() {
  if (!sb || !usuario || !navigator.onLine) {
    toast("Editar precisa de rede e login.");
    return true;
  }
  return false;
}

async function salvarLinha(tabela, linha) {
  const { data, error } = await sb.from(tabela).upsert(linha, { onConflict: "id" }).select().single();
  if (error) {
    toast(explicarErro(error));
    return null;
  }
  return data;
}

function formItem(it, aoFechar) {
  const ex = exercicio(it.exercicio_id) || {};
  const v = { ...it };
  const campoNum = (rotulo, chave) => h("div", {}, h("label", {}, rotulo), h("input", {
    type: "number", inputmode: "numeric", min: "0", value: v[chave] ?? "",
    oninput: (e) => (v[chave] = num(e.target.value)),
  }));
  const opcoes = dados().exercicios.filter((e) => e.ativo);
  return h("div", { class: "cartao" },
    h("label", {}, "Exercício"),
    h("select", {
      onchange: (e) => {
        const novo = exercicio(e.target.value);
        if (novo?.carga_axial && !confirm(`${novo.nome} tem carga axial, que o plano evita por causa da escoliose. Usar mesmo assim?`)) {
          e.target.value = v.exercicio_id;
          return;
        }
        v.exercicio_id = e.target.value;
      },
    }, opcoes.map((e) => h("option", { value: e.id, selected: e.id === it.exercicio_id ? "selected" : null }, `${e.nome}${e.carga_axial ? " ⚠ carga axial" : ""}`))),
    h("div", { class: "grade-3" }, campoNum("Séries", "series"), campoNum("Reps mín.", "reps_min"), campoNum("Reps máx.", "reps_max")),
    h("div", { class: "grade-3" }, campoNum("Tempo mín. (s)", "tempo_min_s"), campoNum("Tempo máx. (s)", "tempo_max_s"), campoNum("Descanso (s)", "descanso_s")),
    h("label", {}, "Observação"),
    h("input", { type: "text", value: v.observacao ?? "", oninput: (e) => (v.observacao = e.target.value || null) }),
    h("p", { class: "mudo" }, ex.medida === "tempo" ? "Este exercício é medido em tempo." : "Este exercício é medido em repetições."),
    h("div", { class: "linha-botoes" },
      h("button", { onclick: aoFechar }, "Cancelar"),
      h("button", {
        class: "primario",
        onclick: async () => {
          if (precisaRede()) return;
          const linha = { ...v };
          delete linha.criado_em; delete linha.atualizado_em;
          const salvo = await salvarLinha("ficha_itens", linha);
          if (!salvo) return;
          D.itens = D.itens.filter((x) => x.id !== salvo.id).concat(salvo);
          salvarJSON(CHAVE_DADOS, D);
          toast("Ficha atualizada.");
          aoFechar();
        },
      }, "Salvar")
    )
  );
}

async function moverItem(ficha, it, delta) {
  if (precisaRede()) return;
  const itens = itensDaFicha(ficha.id);
  const i = itens.findIndex((x) => x.id === it.id);
  const outro = itens[i + delta];
  if (!outro) return;
  const [a, b] = [it.ordem, outro.ordem === it.ordem ? it.ordem + delta : outro.ordem];
  const r1 = await sb.from("ficha_itens").update({ ordem: b }).eq("id", it.id);
  const r2 = await sb.from("ficha_itens").update({ ordem: a }).eq("id", outro.id);
  if (r1.error || r2.error) return toast(explicarErro(r1.error || r2.error));
  it.ordem = b;
  outro.ordem = a;
  salvarJSON(CHAVE_DADOS, D);
  telaFichas();
}

async function removerItem(it) {
  if (precisaRede()) return;
  if (!confirm(`Tirar ${exercicio(it.exercicio_id)?.nome || "o exercício"} desta ficha?`)) return;
  const { error } = await sb.from("ficha_itens").delete().eq("id", it.id);
  if (error) return toast(explicarErro(error));
  D.itens = D.itens.filter((x) => x.id !== it.id);
  salvarJSON(CHAVE_DADOS, D);
  telaFichas();
}

function telaFichas() {
  const corpo = h("div", {});
  const desenhar = () => {
    trocar(corpo, ...dados().fichas.map((f) => {
      const itens = itensDaFicha(f.id);
      const cartao = h("div", { class: "cartao" });
      const lista = h("ul", { class: "lista" });
      itens.forEach((it, i) => {
        const ex = exercicio(it.exercicio_id) || {};
        const li = h("li", {},
          h("div", { class: "topo-item" },
            h("div", {}, h("strong", {}, ex.nome || "?"), ex.carga_axial ? h("span", { class: "chip axial", style: "margin-left:6px" }, "carga axial") : null,
              h("div", { class: "mudo" }, alvoTexto({ ...it, medida: ex.medida, por_lado: ex.por_lado }), it.descanso_s ? ` · descanso ${it.descanso_s} s` : "", it.observacao ? ` · ${it.observacao}` : "")),
          ),
          h("div", { class: "linha-botoes", style: "margin-top:6px" },
            h("button", { class: "pequeno", disabled: i === 0, onclick: () => moverItem(f, it, -1), "aria-label": "Subir" }, "↑"),
            h("button", { class: "pequeno", disabled: i === itens.length - 1, onclick: () => moverItem(f, it, 1), "aria-label": "Descer" }, "↓"),
            h("button", { class: "pequeno", onclick: () => trocar(li, formItem(it, desenhar)) }, "Editar"),
            h("button", { class: "pequeno perigo", onclick: () => removerItem(it) }, "Tirar")
          )
        );
        lista.append(li);
      });
      const novo = () => ({
        id: uuid(), ficha_id: f.id, exercicio_id: dados().exercicios.find((e) => !e.carga_axial)?.id,
        ordem: (itens[itens.length - 1]?.ordem || 0) + 1, series: f.tipo === "treino" ? 3 : 1,
        reps_min: null, reps_max: null, tempo_min_s: null, tempo_max_s: null, descanso_s: null, observacao: null,
      });
      const params = h("details", {},
        h("summary", {}, "Descanso padrão e descrição"),
        (() => {
          const v = { descanso_voltas_s: f.descanso_voltas_s, descricao: f.descricao };
          return h("div", {},
            h("label", {}, "Descanso padrão entre séries (s), quando o exercício não tem o seu"),
            h("input", { type: "number", min: "0", value: v.descanso_voltas_s, oninput: (e) => (v.descanso_voltas_s = num(e.target.value) || 0) }),
            h("label", {}, "Descrição"),
            h("textarea", { oninput: (e) => (v.descricao = e.target.value) }, v.descricao || ""),
            h("div", { class: "linha-botoes" }, h("button", {
              class: "primario",
              onclick: async () => {
                if (precisaRede()) return;
                const { data, error } = await sb.from("fichas").update(v).eq("id", f.id).select().single();
                if (error) return toast(explicarErro(error));
                Object.assign(f, data);
                salvarJSON(CHAVE_DADOS, D);
                toast("Ficha atualizada.");
                desenhar();
              },
            }, "Salvar"))
          );
        })()
      );
      trocar(cartao,
        h("p", { class: "rotulo" }, `${f.codigo} · ${f.tipo}`),
        h("h3", {}, f.nome),
        f.descricao ? h("p", { class: "mudo" }, f.descricao) : null,
        lista,
        h("div", { class: "linha-botoes" }, h("button", {
          class: "pequeno",
          onclick: (e) => {
            if (precisaRede()) return;
            const it = novo();
            const holder = h("div", {});
            e.currentTarget.parentElement.before(holder);
            holder.append(formItem(it, desenhar));
          },
        }, "+ Exercício")),
        params
      );
      return cartao;
    }));
  };
  tela(
    avisoConta(),
    h("h1", {}, "Fichas"),
    h("p", { class: "mudo" }, "Mudanças aqui valem a partir do próximo treino. O treino em andamento continua com a ficha de quando começou."),
    corpo
  );
  desenhar();
}

/* ------------------------------------------------------------- biblioteca */

function formExercicio(ex, aoFechar) {
  const v = { ...ex };
  const texto = (rotulo, chave, area = false) => h("div", {}, h("label", {}, rotulo),
    area
      ? h("textarea", { oninput: (e) => (v[chave] = e.target.value || null) }, v[chave] || "")
      : h("input", { type: "text", value: v[chave] ?? "", oninput: (e) => (v[chave] = e.target.value || null) }));
  const marca = (rotulo, chave) => {
    const id = `m-${chave}-${v.id}`;
    return h("div", { class: "check-item" },
      h("input", { type: "checkbox", id, checked: !!v[chave], onchange: (e) => (v[chave] = e.target.checked) }),
      h("label", { for: id }, rotulo));
  };
  return h("div", { class: "cartao" },
    texto("Nome", "nome"),
    h("div", { class: "grade-2" },
      h("div", {}, h("label", {}, "Grupo"), h("select", { onchange: (e) => (v.grupo = e.target.value) },
        ["empurrar", "puxar", "pernas", "core", "mobilidade", "alongamento"].map((g) => h("option", { value: g, selected: v.grupo === g ? "selected" : null }, g)))),
      h("div", {}, h("label", {}, "Medida"), h("select", { onchange: (e) => (v.medida = e.target.value) },
        h("option", { value: "reps", selected: v.medida !== "tempo" ? "selected" : null }, "repetições"),
        h("option", { value: "tempo", selected: v.medida === "tempo" ? "selected" : null }, "tempo")))
    ),
    texto("Equipamento", "equipamento"),
    marca("Por lado (direito e esquerdo)", "por_lado"),
    marca("Carga axial (fica fora das fichas sem confirmação)", "carga_axial"),
    texto("Como fazer", "como_fazer", true),
    texto("Cuidados", "cuidados", true),
    texto("Vídeo (link)", "video_url"),
    h("label", {}, "Progride para"),
    h("select", { onchange: (e) => (v.progride_para = e.target.value || null) },
      h("option", { value: "" }, "—"),
      dados().exercicios.filter((e) => e.id !== v.id).map((e) => h("option", { value: e.id, selected: e.id === v.progride_para ? "selected" : null }, e.nome))
    ),
    h("div", { class: "linha-botoes" },
      h("button", { onclick: aoFechar }, "Cancelar"),
      h("button", {
        class: "primario",
        onclick: async () => {
          if (!v.nome) return toast("Dê um nome ao exercício.");
          if (precisaRede()) return;
          const linha = { ...v };
          delete linha.criado_em; delete linha.atualizado_em; delete linha.user_id;
          const salvo = await salvarLinha("exercicios", linha);
          if (!salvo) return;
          D.exercicios = D.exercicios.filter((x) => x.id !== salvo.id).concat(salvo).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
          salvarJSON(CHAVE_DADOS, D);
          toast("Exercício salvo.");
          aoFechar();
        },
      }, "Salvar")
    )
  );
}

function telaBiblioteca() {
  let busca = "";
  let grupo = "";
  const lista = h("div", {});
  const desenhar = () => {
    const termo = busca.toLowerCase();
    const itens = dados().exercicios.filter((e) =>
      (!grupo || e.grupo === grupo) && (!termo || e.nome.toLowerCase().includes(termo) || (e.equipamento || "").toLowerCase().includes(termo))
    );
    trocar(lista, 
      ...(itens.length ? itens.map((e) => {
        const caixa = h("div", { class: "cartao" + (e.carga_axial ? " aviso" : "") });
        const mostrar = () => trocar(caixa, 
          h("h3", {}, e.nome),
          h("div", { class: "chips" },
            h("span", { class: "chip" }, e.grupo || "—"),
            e.equipamento ? h("span", { class: "chip" }, e.equipamento) : null,
            h("span", { class: "chip" }, e.medida === "tempo" ? "tempo" : "reps"),
            e.por_lado ? h("span", { class: "chip" }, "por lado") : null,
            e.carga_axial ? h("span", { class: "chip axial" }, "carga axial") : h("span", { class: "chip ok" }, "sem carga axial")
          ),
          e.como_fazer ? h("p", {}, e.como_fazer) : null,
          e.cuidados ? h("p", { class: "mudo" }, "Cuidado: ", e.cuidados) : null,
          e.progride_para ? h("p", { class: "mudo" }, `Progride para: ${exercicio(e.progride_para)?.nome || ""}`) : null,
          e.video_url && /^https:\/\//.test(e.video_url) ? h("p", {}, h("a", { href: e.video_url, target: "_blank", rel: "noopener" }, "Ver vídeo")) : null,
          h("div", { class: "linha-botoes" }, h("button", { class: "pequeno", style: "flex:0 0 auto", onclick: () => trocar(caixa, formExercicio(e, desenhar)) }, "Editar"))
        );
        mostrar();
        return caixa;
      }) : [h("p", { class: "vazio" }, "Nenhum exercício com esse filtro.")])
    );
  };
  const grupos = [...new Set(dados().exercicios.map((e) => e.grupo).filter(Boolean))].sort();
  const areaNovo = h("div", {});
  tela(
    avisoConta(),
    h("h1", {}, "Exercícios"),
    h("p", { class: "mudo" }, "Os marcados com carga axial ficam de fora por causa da escoliose e só entram numa ficha com confirmação."),
    h("input", { type: "search", placeholder: "Buscar por nome ou equipamento", oninput: (e) => { busca = e.target.value; desenhar(); } }),
    h("div", { class: "seletor", style: "margin:10px 0" },
      [["", "todos"], ...grupos.map((g) => [g, g])].map(([valor, rotulo]) => h("button", {
        type: "button", "aria-pressed": String(valor === grupo),
        onclick: (e) => {
          grupo = valor;
          e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
          e.currentTarget.setAttribute("aria-pressed", "true");
          desenhar();
        },
      }, rotulo))
    ),
    h("div", { class: "linha-botoes" }, h("button", {
      class: "pequeno", style: "flex:0 0 auto",
      onclick: () => {
        if (precisaRede()) return;
        trocar(areaNovo, formExercicio({ id: uuid(), nome: "", grupo: "core", medida: "reps", por_lado: false, carga_axial: false, ativo: true }, () => { trocar(areaNovo); desenhar(); }));
      },
    }, "+ Novo exercício")),
    areaNovo,
    lista
  );
  desenhar();
}

iniciar();
