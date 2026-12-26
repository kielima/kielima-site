// "Nova síntese": a Síntese falada do app, no site. A explicação pode ser escrita ou
// gravada, com material de apoio opcional (texto colado, .txt/.md ou foto de página).
// A generate-review devolve resumo, perguntas e tags e já guarda em study_generations,
// que é de onde a página Estudos lê.
import { $ } from "../comum.js";
import { chamar, ErroDeConexao, lerOcr, paraBase64 } from "./ia.js";
import { gravar, podeGravar, microfoneBloqueadoNoSite, LIMITE_MINUTOS } from "./gravador.js";

const MAX_LADO_FOTO = 2000; // px; mantém a letra legível sem estourar o envio
// Cópia do site no Firebase Hosting, que não bloqueia o microfone (mesma conta, mesmos dados).
const ENDERECO_COM_VOZ = "https://ciclapp-1180a.web.app/estudos/";
const CAMPOS = ["nova-tema", "nova-explicacao", "nova-material"];

let chaveRascunho = null;
let gravacao = null;       // gravação em andamento
let audioPendente = null;  // áudio já gravado cuja transcrição falhou
let ocupado = false;
let aoCriar = () => {};

/** Liga o formulário. `criada({ id, tema, response_json, tags, created_at })` roda quando a IA responde. */
export function iniciarNova(criada) {
  aoCriar = criada;
  $("nova-abrir").addEventListener("click", () => { mostrarFormulario(true); $("nova-tema").focus(); });
  $("nova-fechar").addEventListener("click", () => mostrarFormulario(false));
  $("nova-gravar").addEventListener("click", () => (gravacao ? pararETranscrever() : comecarAGravar()));
  $("nova-retranscrever").addEventListener("click", () => transcrever());
  $("nova-arquivos").addEventListener("change", (e) => {
    const arquivos = [...e.target.files];
    e.target.value = "";
    lerArquivos(arquivos);
  });
  $("nova-form").addEventListener("submit", (e) => { e.preventDefault(); gerar(); });
  CAMPOS.forEach((id) => $(id).addEventListener("input", () => { salvarRascunho(); atualizar(); }));
  addEventListener("beforeunload", (e) => { if (gravacao || audioPendente || ocupado) e.preventDefault(); });
  if (!podeGravar()) {
    $("nova-gravar").classList.add("hidden");
    $("nova-dica-voz").textContent = "Este navegador não grava áudio; escreva a explicação.";
  } else if (microfoneBloqueadoNoSite()) {
    $("nova-gravar").classList.add("hidden");
    const link = document.createElement("a");
    link.href = ENDERECO_COM_VOZ;
    link.textContent = "abra esta página no outro endereço";
    $("nova-dica-voz").replaceChildren("Aqui o microfone está bloqueado pelo site. Para falar em vez de escrever, ", link, ".");
  }
  atualizar();
}

/** Ao entrar: recupera o rascunho desta conta, guardado só neste navegador. */
export function abrirRascunho(uid) {
  chaveRascunho = "ciclapp.novaSintese." + uid;
  let rascunho = {};
  try { rascunho = JSON.parse(localStorage.getItem(chaveRascunho)) || {}; } catch { /* sem rascunho */ }
  CAMPOS.forEach((id) => { $(id).value = rascunho[id] || ""; });
  if ($("nova-material").value) $("nova-material-bloco").open = true;
  mostrarFormulario(CAMPOS.some((id) => $(id).value));
  atualizar();
}

/** Ao sair da conta: solta o microfone e tira o texto da tela (o rascunho continua guardado). */
export function fecharNova() {
  gravacao?.cancelar();
  gravacao = null;
  audioPendente = null;
  chaveRascunho = null;
  CAMPOS.forEach((id) => { $(id).value = ""; });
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
  const gravando = !!gravacao;
  $("nova-gravar").textContent = gravando ? "Parar e transcrever" : "Gravar explicação";
  $("nova-gravar").classList.toggle("perigo", gravando);
  $("nova-gravar").disabled = ocupado;
  $("nova-retranscrever").classList.toggle("hidden", !audioPendente || gravando);
  $("nova-retranscrever").disabled = ocupado;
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
  atualizar();
  try { await tarefa(); } finally { ocupado = false; atualizar(); }
}

function acrescentar(id, texto) {
  const campo = $(id);
  campo.value = [campo.value.trimEnd(), texto].filter(Boolean).join("\n\n");
  salvarRascunho();
}

const tempo = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

async function comecarAGravar() {
  await ocupar(async () => {
    try {
      situacao("Abrindo o microfone…");
      gravacao = await gravar({
        aoPassar: (s) => situacao(`Gravando… ${tempo(s)} (até ${LIMITE_MINUTOS} minutos por vez)`),
        aoLimite: () => pararETranscrever(),
      });
      audioPendente = null;
      situacao("Gravando… 0:00");
    } catch (e) {
      situacao(e.message, true);
    }
  });
}

async function pararETranscrever() {
  const atual = gravacao;
  if (!atual) return;
  gravacao = null;
  audioPendente = await atual.parar();
  await transcrever();
}

async function transcrever() {
  if (!audioPendente) return;
  await ocupar(async () => {
    situacao("Transcrevendo…");
    try {
      const { data } = await chamar("POST", {
        action: "transcribe",
        audioBase64: await paraBase64(audioPendente),
        mimeType: audioPendente.type,
      });
      audioPendente = null;
      if (!data?.trim()) { situacao("Não ouvi nenhuma fala na gravação. Confira o microfone e grave de novo.", true); return; }
      acrescentar("nova-explicacao", data.trim());
      situacao("Transcrição pronta. Confira e corrija o texto antes de gerar.");
    } catch (e) {
      situacao(`Não consegui transcrever: ${e.message} A gravação continua aqui; toque em "Transcrever de novo".`, true);
    }
  });
}

/** Reduz a foto e devolve JPEG em base64 (a rotação da câmera já vem aplicada). */
async function prepararFoto(arquivo) {
  let imagem;
  try {
    imagem = await createImageBitmap(arquivo);
  } catch {
    throw new Error("este navegador não abre esse tipo de imagem; use JPG ou PNG.");
  }
  const fator = Math.min(1, MAX_LADO_FOTO / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * fator);
  tela.height = Math.round(imagem.height * fator);
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#fff"; // PNG transparente viraria fundo preto no JPEG
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  const dataUrl = tela.toDataURL("image/jpeg", 0.85);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}

async function lerArquivos(arquivos) {
  if (!arquivos.length) return;
  await ocupar(async () => {
    const falhas = [];
    for (const [i, arquivo] of arquivos.entries()) {
      situacao(`Lendo ${arquivo.name} (${i + 1} de ${arquivos.length})…`);
      try {
        let texto;
        if (arquivo.type.startsWith("image/")) {
          const { data } = await chamar("POST", {
            action: "ocr", imageBase64: await prepararFoto(arquivo), mimeType: "image/jpeg",
          });
          texto = lerOcr(data);
        } else if (arquivo.type.startsWith("text/") || /\.(txt|md)$/i.test(arquivo.name)) {
          texto = (await arquivo.text()).trim();
        } else {
          throw new Error("só leio fotos e arquivos de texto (.txt ou .md).");
        }
        if (!texto) throw new Error("não encontrei texto legível.");
        acrescentar("nova-material", texto);
      } catch (e) {
        falhas.push(`${arquivo.name}: ${e.message}`);
      }
    }
    if (falhas.length) situacao("Não consegui ler tudo. " + falhas.join(" "), true);
    else situacao("Material pronto. Confira o texto antes de gerar.");
  });
}

async function gerar() {
  const tema = $("nova-tema").value.trim();
  const transcricao = $("nova-explicacao").value.trim();
  const materialMarkdown = $("nova-material").value.trim();
  if (gravacao || !tema || !transcricao) return;
  await ocupar(async () => {
    situacao("Gerando resumo e perguntas… pode levar um ou dois minutos.");
    try {
      const { data, id, tags } = await chamar("POST", {
        tema, transcricao, ...(materialMarkdown && { materialMarkdown }),
      });
      if (id) {
        CAMPOS.forEach((c) => { $(c).value = ""; });
        audioPendente = null;
        salvarRascunho();
        $("nova-material-bloco").open = false;
        mostrarFormulario(false);
        situacao("Síntese criada e salva.");
      } else {
        // A IA respondeu, mas o banco não gravou: mantém o rascunho para não perder nada.
        situacao("A síntese foi gerada, mas não ficou salva na nuvem. Copie o que precisar antes de sair desta página.", true);
      }
      aoCriar({ id, tema, response_json: data, tags: tags || [], created_at: new Date().toISOString() });
    } catch (e) {
      situacao(e instanceof ErroDeConexao
        ? `${e.message} A síntese pode ter sido salva mesmo assim: recarregue a página e veja a lista antes de gerar de novo. Seu texto continua guardado.`
        : `Não consegui gerar: ${e.message} Seu texto continua guardado.`, true);
    }
  });
}
