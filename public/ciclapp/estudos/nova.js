// "Nova síntese": a Síntese falada do app, no site. A explicação pode ser escrita ou
// gravada, com material de apoio opcional (texto colado, PDF, .txt/.md ou foto de página).
// A generate-review devolve resumo, perguntas e tags e já guarda em study_generations,
// que é de onde a página Estudos lê.
import { $ } from "../comum.js";
import { chamar, ErroDeConexao } from "./ia.js";
import { lerMaterial } from "./material.js";
import { guardarImagens, lerImagens } from "./imagens.js";
import { criarDitado } from "./ditado.js";

const MATERIAL_LONGO = 200_000; // letras (~50 mil tokens): acima disso, avisa
const CAMPOS = ["nova-tema", "nova-explicacao", "nova-material"];

let chaveRascunho = null;
let ditado = null;
let figuras = [];  // recortadas do material; ficam como "rascunho" até a síntese ter id
let ocupado = false;
let aoCriar = () => {};

/** Liga o formulário. `criada(registro)` roda quando a IA responde. */
export function iniciarNova(criada) {
  aoCriar = criada;
  $("nova-abrir").addEventListener("click", () => { mostrarFormulario(true); $("nova-tema").focus(); });
  $("nova-fechar").addEventListener("click", () => mostrarFormulario(false));
  ditado = criarDitado({
    rotulo: "Gravar explicação",
    dica: "Escreva ou fale; a fala vira texto aqui para você conferir.",
    aoTexto: (texto) => acrescentar("nova-explicacao", texto),
    situacao,
    aoMudar: atualizar,
  });
  $("nova-ditado").replaceWith(ditado.elemento);
  $("nova-arquivos").addEventListener("change", (e) => {
    const arquivos = [...e.target.files];
    e.target.value = "";
    lerArquivos(arquivos);
  });
  $("nova-form").addEventListener("submit", (e) => { e.preventDefault(); gerar(); });
  CAMPOS.forEach((id) => $(id).addEventListener("input", () => { salvarRascunho(); atualizar(); }));
  addEventListener("beforeunload", (e) => { if (ocupado) e.preventDefault(); });
  atualizar();
}

/** Ao entrar: recupera o rascunho desta conta, guardado só neste navegador. */
export function abrirRascunho(uid) {
  chaveRascunho = "ciclapp.novaSintese." + uid;
  let rascunho = {};
  try { rascunho = JSON.parse(localStorage.getItem(chaveRascunho)) || {}; } catch { /* sem rascunho */ }
  CAMPOS.forEach((id) => { $(id).value = rascunho[id] || ""; });
  figuras = [];
  lerImagens("figuras", "rascunho").then((guardadas) => {
    // Só se ainda for a mesma conta e nenhuma figura nova tiver chegado antes.
    if (chaveRascunho === "ciclapp.novaSintese." + uid && !figuras.length) figuras = guardadas;
  });
  if ($("nova-material").value) $("nova-material-bloco").open = true;
  mostrarFormulario(CAMPOS.some((id) => $(id).value));
  atualizar();
}

/** Ao sair da conta: tira o texto da tela (o rascunho continua guardado). */
export function fecharNova() {
  chaveRascunho = null;
  CAMPOS.forEach((id) => { $(id).value = ""; });
  figuras = [];
  situacao("");
  atualizar();
}

function salvarRascunho() {
  if (!chaveRascunho) return;
  try {
    const valores = Object.fromEntries(CAMPOS.map((id) => [id, $(id).value]));
    if (Object.values(valores).some(Boolean)) localStorage.setItem(chaveRascunho, JSON.stringify(valores));
    else localStorage.removeItem(chaveRascunho);
  } catch { /* sem espaço ou bloqueado: segue sem rascunho */ }
}

function mostrarFormulario(sim) {
  $("nova-form").classList.toggle("hidden", !sim);
  $("nova-abrir").classList.toggle("hidden", sim);
}

function situacao(texto, erro = false) {
  $("nova-situacao").textContent = texto;
  $("nova-situacao").className = erro ? "erro" : "muted";
}

function atualizar() {
  const gravando = ditado.gravando || ditado.transcrevendo;
  $("nova-arquivos").disabled = ocupado || gravando;
  $("nova-fechar").disabled = ocupado || gravando;
  // Durante um pedido os textos ficam travados, para nada digitado se perder quando ele termina.
  CAMPOS.forEach((id) => { $(id).readOnly = ocupado; });
  $("nova-gerar").disabled = ocupado || gravando || !$("nova-tema").value.trim() || !$("nova-explicacao").value.trim();
}

/** Roda uma tarefa por vez, com os botões travados. */
async function ocupar(tarefa) {
  if (ocupado) return;
  ocupado = true;
  ditado.travar(true);
  atualizar();
  try { await tarefa(); } finally { ocupado = false; ditado.travar(false); atualizar(); }
}

function acrescentar(id, texto) {
  const campo = $(id);
  campo.value = [campo.value.trimEnd(), texto].filter(Boolean).join("\n\n");
  salvarRascunho();
}

/** Acrescenta as figuras à lista e devolve as linhas "[Figura n: legenda]" para o texto. */
function numerarFiguras(novas) {
  // Continua de onde o texto parou, mesmo que o rascunho venha de antes de recarregar.
  const usadas = [...$("nova-material").value.matchAll(/\[Figura (\d+):/g)].map((m) => Number(m[1]));
  let n = Math.max(0, ...usadas);
  return novas.map(({ blob, legenda }) => {
    n++;
    figuras.push({ blob, legenda: `Figura ${n}: ${legenda}` });
    return `[Figura ${n}: ${legenda}]`;
  });
}

async function lerArquivos(arquivos) {
  if (!arquivos.length) return;
  const paginas = $("nova-paginas").value;
  await ocupar(async () => {
    const falhas = [];
    for (const [i, arquivo] of arquivos.entries()) {
      const rotulo = `Lendo ${arquivo.name} (${i + 1} de ${arquivos.length})`;
      situacao(rotulo + "…");
      try {
        const lido = await lerMaterial(arquivo, { paginas, avisar: (t) => situacao(`${rotulo}: ${t}…`) });
        acrescentar("nova-material", [lido.texto, ...numerarFiguras(lido.figuras)].filter(Boolean).join("\n\n"));
        if (lido.figuras.length) guardarImagens("figuras", "rascunho", figuras).catch(() => {});
        if (lido.falha) falhas.push(`${arquivo.name}: ${lido.falha}`);
      } catch (e) {
        falhas.push(`${arquivo.name}: ${e.message}`);
      }
    }
    const tamanho = $("nova-material").value.length;
    if (falhas.length) situacao("Não consegui ler tudo. " + falhas.join(" "), true);
    else if (tamanho > MATERIAL_LONGO) {
      situacao(`Material pronto, mas é longo (${Math.round(tamanho / 1000)} mil letras): gerar vai demorar e custar mais. Se der, deixe só as páginas do tema.`);
    } else situacao("Material pronto. Confira o texto antes de gerar.");
  });
}

async function gerar() {
  const tema = $("nova-tema").value.trim();
  const transcricao = $("nova-explicacao").value.trim();
  const materialMarkdown = $("nova-material").value.trim();
  if (ditado.gravando || ditado.transcrevendo || !tema || !transcricao) return;
  await ocupar(async () => {
    situacao("Gerando resumo e perguntas… pode levar um ou dois minutos.");
    try {
      const { data, id, tags } = await chamar("POST", {
        tema, transcricao, ...(materialMarkdown && { materialMarkdown }),
      });
      if (id) {
        CAMPOS.forEach((c) => { $(c).value = ""; });
        salvarRascunho();
        // Se a pessoa apagou a linha da figura, ela não interessa mais.
        const usadas = figuras.filter((f) => materialMarkdown.includes(`[${f.legenda}]`));
        figuras = [];
        if (usadas.length) await guardarImagens("figuras", id, usadas).catch(() => {});
        guardarImagens("figuras", "rascunho", []).catch(() => {});
        $("nova-material-bloco").open = false;
        mostrarFormulario(false);
        situacao("Síntese criada e salva.");
      } else {
        // A IA respondeu, mas o banco não gravou: mantém o rascunho para não perder nada.
        situacao("A síntese foi gerada, mas não ficou salva na nuvem. Copie o que precisar antes de sair desta página.", true);
      }
      aoCriar({
        id, tema, response_json: data, tags: tags || [], material_markdown: materialMarkdown || null,
        created_at: new Date().toISOString(),
      });
    } catch (e) {
      situacao(e instanceof ErroDeConexao
        ? `${e.message} A síntese pode ter sido salva mesmo assim: recarregue a página e veja a lista antes de gerar de novo. Seu texto continua guardado.`
        : `Não consegui gerar: ${e.message} Seu texto continua guardado.`, true);
    }
  });
}
