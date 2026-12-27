// Material de apoio: transforma foto, PDF ou arquivo de texto em texto (e figuras recortadas).
// PDF com texto é lido no próprio navegador, sem IA; página escaneada e foto vão para o OCR
// da generate-review, uma por vez.
import { chamar, lerOcr } from "./ia.js";

const MAX_LADO = 2000;        // px da foto enviada; mantém a letra legível sem estourar o envio
const LADO_PAGINA = 1650;     // px do lado maior da página escaneada (uma A4 a ~140 dpi)
const MIN_TEXTO = 20;         // mesmo corte do app: abaixo disso o PDF é tratado como escaneado
const PAGINAS_SEM_PERGUNTAR = 5;
const URL_PDFJS = new URL("../vendor/pdf.min.js", import.meta.url).href;
const URL_PDFJS_WORKER = new URL("../vendor/pdf.worker.min.js", import.meta.url).href;

/** Imagem (Blob) → canvas reduzido, com a rotação da câmera aplicada e fundo branco. */
export async function emCanvas(arquivo, maxLado = MAX_LADO) {
  let imagem;
  try {
    imagem = await createImageBitmap(arquivo);
  } catch {
    throw new Error("este navegador não abre esse tipo de imagem; use JPG ou PNG.");
  }
  const fator = Math.min(1, maxLado / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * fator);
  tela.height = Math.round(imagem.height * fator);
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#fff"; // PNG transparente viraria fundo preto no JPEG
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  return tela;
}

export const emJpeg = (tela, qualidade = 0.85) =>
  new Promise((ok, falha) => tela.toBlob((b) => (b ? ok(b) : falha(new Error("não consegui preparar a imagem."))), "image/jpeg", qualidade));

/** Recorta uma figura apontada pelo OCR; null se a caixa não servir (mesmas regras do app). */
async function recortar(tela, { x, y, w, h }) {
  if (![x, y, w, h].every(Number.isFinite) || w < 0.05 || h < 0.05) return null;
  const entre = (v, min, max) => Math.min(max, Math.max(min, v));
  const esquerda = Math.floor(entre(x, 0, 1) * tela.width);
  const topo = Math.floor(entre(y, 0, 1) * tela.height);
  const largura = Math.min(Math.floor(w * tela.width), tela.width - esquerda);
  const altura = Math.min(Math.floor(h * tela.height), tela.height - topo);
  if (largura < 40 || altura < 40) return null;
  const corte = document.createElement("canvas");
  corte.width = largura;
  corte.height = altura;
  corte.getContext("2d").drawImage(tela, esquerda, topo, largura, altura, 0, 0, largura, altura);
  return emJpeg(corte, 0.8);
}

/** OCR de uma imagem: { texto, figuras: [{ blob, legenda }] }. */
async function lerTela(tela, onde = "") {
  const dataUrl = tela.toDataURL("image/jpeg", 0.85);
  const { data } = await chamar("POST", {
    action: "ocr", imageBase64: dataUrl.slice(dataUrl.indexOf(",") + 1), mimeType: "image/jpeg",
  });
  const { texto, caixas } = lerOcr(data);
  const figuras = [];
  const partes = [texto];
  for (const caixa of caixas) {
    const blob = await recortar(tela, caixa);
    // Colchetes na descrição quebrariam a linha "[Figura n: …]" do material.
    const descricao = caixa.descricao.replace(/[[\]\s]+/g, " ").trim();
    if (blob) figuras.push({ blob, legenda: (descricao || "sem descrição") + onde });
    else if (descricao) partes.push(`[Figura: ${descricao}${onde}]`);
  }
  return { texto: partes.filter(Boolean).join("\n\n"), figuras };
}

/** "10-25, 30" → páginas pedidas dentro do PDF; vazio = todas. Lança se não der para entender. */
export function lerIntervalo(texto, total) {
  if (!texto.trim()) return Array.from({ length: total }, (_, i) => i + 1);
  const paginas = new Set();
  for (const parte of texto.split(/[,;]/).map((p) => p.trim()).filter(Boolean)) {
    const m = parte.match(/^(\d+)(?:\s*(?:-|–|a)\s*(\d+))?$/);
    if (!m) throw new Error(`não entendi as páginas "${parte}"; escreva como 10-25 ou 3, 7.`);
    const de = Number(m[1]);
    const ate = Math.min(Number(m[2] ?? m[1]), total);
    for (let p = Math.max(1, de); p <= ate; p++) paginas.add(p);
  }
  if (!paginas.size) throw new Error(`o PDF tem ${total} página(s); as páginas pedidas não existem.`);
  return [...paginas].sort((a, b) => a - b);
}

/** Junta os pedaços de texto do PDF.js, com quebra de linha onde a página quebra. */
function textoDaPagina({ items }) {
  return items.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join("").replace(/[ \t]+\n/g, "\n").trim();
}

async function lerPdf(arquivo, { paginas: pedido, avisar, lerPagina }) {
  const pdfjs = await import(URL_PDFJS);
  pdfjs.GlobalWorkerOptions.workerSrc = URL_PDFJS_WORKER;
  const carga = pdfjs.getDocument({ data: await arquivo.arrayBuffer(), isEvalSupported: false });
  try {
    let pdf;
    try {
      pdf = await carga.promise;
    } catch (e) {
      throw new Error(e?.name === "PasswordException" ? "o PDF tem senha; salve uma cópia sem senha." : "não consegui abrir o PDF.");
    }
    const paginas = lerIntervalo(pedido, pdf.numPages);
    const textos = [];
    for (const [i, n] of paginas.entries()) {
      avisar(`página ${i + 1} de ${paginas.length}`);
      const pagina = await pdf.getPage(n);
      textos.push(lerPagina(await pagina.getTextContent()));
      pagina.cleanup();
    }
    const junto = textos.filter(Boolean).join("\n\n");
    if (junto.length >= MIN_TEXTO) return { texto: junto, figuras: [] };

    if (paginas.length > PAGINAS_SEM_PERGUNTAR
      && !confirm(`${arquivo.name} é escaneado. Para ler, a IA precisa olhar ${paginas.length} páginas, uma por uma, e isso tem custo. Continuar?`)) {
      throw new Error("leitura cancelada; você pode escolher menos páginas.");
    }
    const partes = [];
    const figuras = [];
    for (const [i, n] of paginas.entries()) {
      avisar(`página escaneada ${i + 1} de ${paginas.length}`);
      const pagina = await pdf.getPage(n);
      const base = pagina.getViewport({ scale: 1 });
      const viewport = pagina.getViewport({ scale: LADO_PAGINA / Math.max(base.width, base.height) });
      const tela = document.createElement("canvas");
      tela.width = Math.round(viewport.width);
      tela.height = Math.round(viewport.height);
      await pagina.render({ canvasContext: tela.getContext("2d"), viewport, background: "#fff" }).promise;
      pagina.cleanup();
      try {
        const lida = await lerTela(tela, ` (pág. ${n})`);
        if (lida.texto) partes.push(lida.texto);
        figuras.push(...lida.figuras);
      } catch (e) {
        // O que já foi lido (e pago) não se perde.
        if (!partes.length) throw e;
        return { texto: partes.join("\n\n"), figuras, falha: `parei na página ${n}: ${e.message}` };
      }
    }
    return { texto: partes.join("\n\n"), figuras };
  } finally {
    carga.destroy();
  }
}

/**
 * Lê um arquivo de material: { texto, figuras, falha? }. `avisar(texto)` mostra o andamento;
 * `lerPagina` troca o jeito de juntar o texto de cada página do PDF (o Treino precisa das linhas).
 */
export async function lerMaterial(arquivo, { paginas = "", avisar = () => {}, lerPagina = textoDaPagina } = {}) {
  let lido;
  if (arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name)) {
    lido = await lerPdf(arquivo, { paginas, avisar, lerPagina });
  } else if (arquivo.type.startsWith("image/")) {
    lido = await lerTela(await emCanvas(arquivo));
  } else if (arquivo.type.startsWith("text/") || /\.(txt|md)$/i.test(arquivo.name)) {
    lido = { texto: (await arquivo.text()).trim(), figuras: [] };
  } else {
    throw new Error("só leio PDF, fotos e arquivos de texto (.txt ou .md).");
  }
  if (!lido.texto && !lido.figuras.length) throw new Error("não encontrei texto legível.");
  return lido;
}
