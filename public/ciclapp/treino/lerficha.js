// Interpreta o texto de um treino pronto (PDF, print, .txt) e procura cada exercício no
// catálogo. Só regras, sem IA e sem rede: a tela de revisão (importar.js) mostra o
// resultado para a pessoa corrigir antes de salvar.
// O app tem as mesmas regras em fitness/importer/: mudou aqui, mude lá, e vice-versa.

const limpar = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// ─── Leitura das linhas ──────────────────────────────────────────────────────

const DIA = "segunda|terca|quarta|quinta|sexta|sabado|domingo";
const TITULO = new RegExp(`^(treino|ficha|workout|dia\\s+\\w+\\b|(${DIA})(-?\\s?feira)?\\b)`);
const TITULO_LETRA = /^[a-f]\s*[-–—:)]\s*\S/; // "A - Peito e tríceps"
const MUSCULOS = new Set(("peito peitoral peitorais costas dorsal dorsais ombro ombros deltoide deltoides biceps triceps " +
  "antebraco antebracos perna pernas coxa coxas quadriceps posterior posteriores gluteo gluteos panturrilha panturrilhas " +
  "abdomen abdominais core trapezio lombar adutores inferior inferiores superior superiores membros cardio e de + / , & -").split(" "));

const FAIXA = "\\d{1,3}(?:\\s*(?:-|–|—|/|a|ate)\\s*\\d{1,3})*";
const SEM_CARGA = "(?!\\d|[.,]\\d|\\s*(?:kg|quilo|lb))"; // o "20" de "3x 20kg" é carga, não repetição
const FALHA = "(?:ate\\s+)?(?:a\\s+)?(?:falha|max(?:imo|ima|\\.)?)(?![a-z])";
const UNIDADE = "(?:\\s*(?:repeticoes|repeticao|reps?|segundos|segs?|minutos|min|s|\"|''|')(?![a-z]))?";
const SERIES_REPS = new RegExp(
  `(?<![\\d.,])(\\d{1,2})\\s*(?:series?\\s*(?:de|x|com)?|sets?\\s*(?:de|x|of)?|x|×)\\s*(?:de\\s+)?((?:${FAIXA}${SEM_CARGA}${UNIDADE})|${FALHA})`);
const SO_SERIES = /(?<![\d.,])(\d{1,2})\s*(?:series?(?![a-z])|[x×](?=\s*\d))/;
const SO_REPS = new RegExp(`(?<![\\d.,])(${FAIXA})\\s*(?:repeticoes|reps?)(?![a-z])`);
const PIRAMIDE = /(?<![\d.,])(\d{1,2}(?:\s*[-/]\s*\d{1,2}){2,})(?!\d)/; // "15/12/10/8"
const CARGA = /(?<![\d.,/])(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kgs?|quilos?)(?![a-z])/;
const TEMPO = /(?<![\d.,])(\d{1,3})\s*(?:minutos|min|')(?![a-z])/;
const CARDIO = /^(esteira|bicicleta|bike|eliptico|transport|corrida|caminhada|escada|aquecimento|cardio|aerobic|remo ergometro|pular corda|spinning)/;

const COLUNAS = [
  ["seriesReps", /^(series?|sets?)\s*(x|e|\/|×)\s*(reps?|repeticoes)/],
  ["nome", /^(exercicios?|nome|movimentos?|aparelhos?|exercise)\b/],
  ["series", /^(n[o°º.]*\s*(de\s*)?)?(series?|sets?)\b/],
  ["reps", /^(n[o°º.]*\s*(de\s*)?)?(reps?|repet\w*)\b/],
  ["carga", /^(cargas?|peso|kg)\b/],
  ["descanso", /^(descanso|intervalo|pausa|rest)\b/],
  ["obs", /^(obs\w*|notas?|tecnica|metodo|cadencia|dicas?)\b/],
  ["ignorar", /^(#|n[o°º]?|ordem|grupo.*|musculos?.*|video|link|imagem|foto)$/],
];

/** Colunas de um cabeçalho de tabela, ou null se a linha não for cabeçalho. */
export function lerCabecalho(celulas) {
  const papeis = celulas.map((c) => {
    const t = limpar(c).replace(/[*_:]/g, "").trim();
    return t && t.length <= 30 ? COLUNAS.find(([, re]) => re.test(t))?.[0] ?? null : null;
  });
  const uteis = new Set(papeis.filter((p) => p && p !== "ignorar"));
  if (uteis.size < 2) return null;
  // "| TREINO A | Séries | Reps |": o título do treino ocupa o lugar de "Exercício".
  if (!uteis.has("nome")) {
    const i = papeis.indexOf(null);
    if (i === -1) return null;
    papeis[i] = "nome";
  }
  return papeis;
}

const semMarcas = (s) => String(s).replace(/<br\s*\/?>/gi, " ").replace(/\*\*|__|`|\\/g, "").replace(/\s+/g, " ").trim();
const semNumeracao = (s) => s
  .replace(/^\s*(?:[-•●▪◦*·✓✔➢>]+|\[[ x]?\]|\(?\d{1,2}(?:[.)ºª°]|\s*[-–]\s)|[A-F]\d{0,2}[.)]|\d{1,2}\s+(?=[A-Za-zÀ-ú]{4})(?!s[eé]rie|reps|repet|minuto|segundo|quilo))\s*/, "")
  .trim();
const aparar = (s) => s.replace(/^[\s\-–—:;,.|()/+]+|[\s\-–—:;,|(/+]+$/g, "").trim();
const temLetras = (s) => /[a-zà-ú]{3}/i.test(s);
const paraNumero = (s) => Number(String(s).replace(",", "."));

/** Tira `re` de `estado.texto` (casando sem acento) e devolve o casamento original. */
function extrair(estado, re) {
  const m = limpar(estado.texto).match(re);
  if (!m) return null;
  estado.inicio = Math.min(estado.inicio, m.index);
  // Espaços no lugar do trecho mantêm as posições para separar o nome da observação.
  estado.texto = estado.texto.slice(0, m.index) + " ".repeat(m[0].length) + estado.texto.slice(m.index + m[0].length);
  return m;
}

const arrumarReps = (r) => r.replace(/\s*(?:repeticoes|repeticao|reps?)$/, "").replace(/\s*(?:segundos|segs?|s|"|'')$/, "s")
  .replace(/\s*(?:minutos|min|')$/, " min").replace(/\s*[-–—]\s*/g, "-").replace(/\s*\/\s*/g, "/")
  .replace(/^(?:ate )?(?:a )?falha$/, "até a falha").replace(/^(?:ate )?(?:o )?max.*$/, "máximo").replace(/\bate\b/, "a").trim();

/** Séries, repetições e carga de uma linha solta: "1) Supino reto 4x10-12 20kg descanso 60s". */
function lerLinha(texto) {
  // NFC: assim cada letra acentuada ocupa uma posição só, igual ao texto sem acento.
  const estado = { texto: semNumeracao(texto.normalize("NFC")), inicio: Infinity };
  const ex = { nome: "", sets: null, reps: null, weightKg: null, notes: "" };
  let m = extrair(estado, SERIES_REPS);
  if (m) {
    ex.sets = Number(m[1]);
    ex.reps = arrumarReps(m[2]);
  } else {
    if ((m = extrair(estado, PIRAMIDE))) {
      ex.reps = arrumarReps(m[1]);
      ex.sets = ex.reps.split(/[-/]/).length;
    }
    if ((m = extrair(estado, SO_SERIES))) ex.sets = Number(m[1]);
    if (!ex.reps && (m = extrair(estado, SO_REPS))) ex.reps = arrumarReps(m[1]);
  }
  if ((m = extrair(estado, CARGA))) ex.weightKg = paraNumero(m[1]);
  if (ex.sets == null && ex.reps == null && CARDIO.test(limpar(estado.texto)) && (m = extrair(estado, TEMPO))) {
    ex.sets = 1;
    ex.reps = `${m[1]} min`;
  }
  const corte = Math.min(estado.inicio, estado.texto.length);
  let nome = aparar(estado.texto.slice(0, corte));
  let resto = estado.texto.slice(corte);
  if (!temLetras(nome)) { nome = aparar(resto); resto = ""; } // "4x10 Supino reto"
  const separado = nome.match(/^(.{4,}?)\s*(?:[-–—:|,;(]\s*)?((?:descanso|intervalo|obs|carga|peso)\b.*)$/i);
  if (separado) { nome = separado[1]; resto = `${separado[2]} ${resto}`; }
  ex.nome = aparar(nome).replace(/\s+/g, " ");
  ex.notes = aparar(resto.replace(/[()]/g, " ").replace(/\s+/g, " ")
    .replace(/\b(?:carga|peso|s[eé]ries?|reps?)\s*:?\s*(?=$|[-–|;,]|descanso|intervalo|obs)/gi, "")).replace(/(?:\s*[-–|;,]\s*){2,}/g, "; ");
  if (!/[a-zà-ú0-9]/i.test(ex.notes)) ex.notes = "";
  return ex;
}

const temNumeros = (ex) => ex.sets != null || ex.reps != null;
const juntarNota = (ex, nota) => { ex.notes = [ex.notes, nota].filter(Boolean).join("; "); };

/** Exercício a partir de uma linha de tabela com colunas conhecidas. */
function lerCelulas(celulas, papeis) {
  const c = { nome: "", series: "", reps: "", seriesReps: "", carga: "", descanso: "", obs: "" };
  celulas.forEach((t, i) => {
    const p = papeis[i];
    if (p && p !== "ignorar") c[p] = [c[p], t].filter(Boolean).join(" ");
  });
  const vazio = (t) => !t || /^[-–—xX\s.]*$/.test(t);
  const ex = lerLinha(c.nome);
  for (const t of [c.seriesReps, c.series]) {
    if (vazio(t)) continue;
    const lido = lerLinha(t);
    if (temNumeros(lido)) {
      ex.sets = lido.sets ?? ex.sets;
      ex.reps = lido.reps ?? ex.reps;
      if (lido.weightKg != null) ex.weightKg = lido.weightKg;
    } else {
      const n = t.match(/\d{1,2}/);
      if (n) ex.sets = Number(n[0]);
    }
  }
  if (!vazio(c.reps)) {
    const lido = lerLinha(c.reps);
    if (lido.sets != null && lido.reps != null && /[x×]/i.test(c.reps)) Object.assign(ex, { sets: lido.sets, reps: lido.reps });
    else ex.reps = arrumarReps(limpar(c.reps));
  }
  if (!vazio(c.carga)) {
    const so = limpar(c.carga).match(/^(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kgs?|quilos?)?$/);
    if (so) ex.weightKg = paraNumero(so[1]);
    else juntarNota(ex, `carga: ${c.carga}`);
  }
  if (!vazio(c.descanso)) juntarNota(ex, `descanso: ${c.descanso}`);
  if (!vazio(c.obs)) juntarNota(ex, c.obs);
  return ex;
}

/** Tabela sem cabeçalho ("Supino reto | 4 | 12 | 20"): nome, séries, reps e, se houver, carga. */
function adivinharColunas(celulas) {
  const i = celulas.findIndex(temLetras);
  if (i === -1 || !/^\d{1,2}$/.test(celulas[i + 1] || "") || !/^\d{1,3}(\s*[-–/a]\s*\d{1,3})*$/.test(celulas[i + 2] || "")) return null;
  return celulas.map((c, j) => {
    if (j < i) return "ignorar";
    if (j <= i + 2) return ["nome", "series", "reps"][j - i];
    return j === i + 3 && /^\d{1,3}([.,]\d+)?\s*(kg)?$/i.test(c) ? "carga" : "obs";
  });
}

const ehSoMusculos = (t) => {
  const palavras = limpar(t).replace(/([+/,&-])/g, " $1 ").split(/\s+/).filter(Boolean);
  return palavras.length > 0 && palavras.length <= 8 && palavras.every((p) => MUSCULOS.has(p)) && palavras.some((p) => p.length > 2);
};
const arrumarTitulo = (t) => {
  const s = aparar(semMarcas(t).replace(/^#+/, ""));
  return s === s.toUpperCase() && s.length > 3 ? s[0] + s.slice(1).toLowerCase().replace(/^(reino|icha|ia) ([a-f])\b/, (_, p, l) => `${p} ${l.toUpperCase()}`) : s;
};

/**
 * Texto → { fichas: [{ nome, exercicios: [{ nome, sets, reps, weightKg, notes }] }], ignoradas }.
 * `conhece(nome)` diz se um nome solto, sem séries, é de um exercício do catálogo.
 */
export function interpretarTreino(texto, conhece = () => false) {
  const fichas = [];
  const ignoradas = [];
  let ficha = null;
  let papeis = null;

  const novaFicha = (nome, comTitulo) => {
    if (ficha && !ficha.exercicios.length) fichas.pop();
    fichas.push((ficha = { nome, comTitulo, exercicios: [] }));
  };
  const juntar = (ex) => {
    if (!ficha) novaFicha("", false);
    ficha.exercicios.push(ex);
  };
  const ultimo = () => ficha?.exercicios.at(-1);

  /** Título de treino, grupo muscular ou nada disso (false). */
  const lerTitulo = (bruto) => {
    const t = limpar(semMarcas(bruto)).replace(/^[#\s•-]+/, "").trim();
    if (!t || t.length > 80 || temNumeros(lerLinha(t))) return false;
    if (TITULO.test(t) || (TITULO_LETRA.test(t) && !conhece(aparar(t.slice(1))))) {
      novaFicha(arrumarTitulo(bruto), true);
      return true;
    }
    if (!ehSoMusculos(t)) return false;
    if (ficha && !ficha.exercicios.length) ficha.nome = [ficha.nome, arrumarTitulo(bruto)].filter(Boolean).join(" - ");
    else if (!ficha?.comTitulo) novaFicha(arrumarTitulo(bruto), false);
    return true; // subtítulo dentro de um treino ("Peito" no Treino A): não muda nada
  };

  for (const crua of String(texto).replace(/[\ufb00-\ufb06]/g, (c) => c.normalize("NFKC")).split(/\r?\n/)) {
    const linha = crua.trim();
    if (!linha || /^\[Figura/i.test(linha) || /^[|\s:\-–—_=*]+$/.test(linha)) continue;
    const celulas = linha.includes("|")
      ? linha.replace(/^\|/, "").replace(/\|$/, "").split("|").map(semMarcas)
      : linha.split(/\t|\s{3,}/).map(semMarcas).filter(Boolean);

    const cabecalho = celulas.length > 1 ? lerCabecalho(celulas) : null;
    if (cabecalho) {
      papeis = cabecalho;
      lerTitulo(celulas[papeis.indexOf("nome")]);
      continue;
    }

    const cheias = celulas.filter(Boolean);
    const colunas = papeis?.length === celulas.length ? papeis : adivinharColunas(celulas);
    if (colunas && celulas.length > 1) {
      if (cheias.length === 1 && lerTitulo(cheias[0])) continue;
      const ex = lerCelulas(celulas, colunas);
      if (temLetras(ex.nome)) {
        juntar(ex);
      } else if (ultimo() && (temNumeros(ex) || ex.notes)) {
        const u = ultimo();
        u.sets ??= ex.sets;
        u.reps ??= ex.reps;
        u.weightKg ??= ex.weightKg;
        if (ex.notes) juntarNota(u, ex.notes);
      } else ignoradas.push(linha);
      continue;
    }
    if (cheias.length === 1 && lerTitulo(cheias[0])) continue;
    const ex = lerLinha(cheias.join(" "));
    if (temLetras(ex.nome) && !/^(obs|descanso|intervalo|carga)/.test(limpar(ex.nome))) {
      if (temNumeros(ex) || conhece(ex.nome)) juntar(ex);
      else ignoradas.push(linha);
    } else if (ultimo() && (temNumeros(ex) || ex.weightKg != null || temLetras(ex.nome + ex.notes))) {
      // Linha de baixo com o que faltou: "Supino reto" / "4x10 20kg" / "descanso 60s".
      const u = ultimo();
      if (u.sets == null) u.sets = ex.sets;
      if (u.reps == null) u.reps = ex.reps;
      u.weightKg ??= ex.weightKg;
      const nota = [ex.nome, ex.notes].filter(temLetras).join(" ");
      if (nota) juntarNota(u, nota);
    } else ignoradas.push(linha);
  }
  return { fichas: fichas.filter((f) => f.exercicios.length).map(({ nome, exercicios }) => ({ nome, exercicios })), ignoradas };
}

// ─── Busca no catálogo ───────────────────────────────────────────────────────

const VAZIAS = new Set("c p de da do das dos com na no nas nos em a o e ou para por ao pegada foco enfase tipo aparelho exercicio cada lado ambos sentado sentada".split(" "));
// Jeitos comuns de escrever → palavras do catálogo.
const TROCAS = [
  [/\bpec\s*dec?k?\b|\bpeck\s*dec?k?\b|\bvoador\b|\bcrucifixo (?:na )?maquina\b/g, "peck deck voador"],
  [/\b(?:peck deck voador|voador) invertido\b|\bcrucifixo inverso\b|\bcrucifixo invertido (?:na )?maquina\b/g, "crucifixo invertido maquina"],
  [/\bcross\s*-?\s*over\b/g, "crucifixo polia cross over"],
  [/\b(?:puxador|puxada|pulley|pulldown|lat pulldown)\s+(?:alta |alto )?(?:pela |na |no )?frent\w*\b|\bpuxada (?:alta|frontal)\b|\bpuxador(?: frontal| alto)?\b|\blat pulldown\b/g, "puxada frontal"],
  [/\btriceps (?:na )?corda\b/g, "triceps pulley corda"],
  [/\btriceps (?:na )?(?:polia|pulley|barra)(?! v)\b/g, "triceps pulley"],
  [/\btriceps coice\b|\bcoice (?:de )?triceps\b/g, "kickback triceps"],
  [/\bhip thrust\b/g, "elevacao pelvica"],
  [/\bterra romeno\b|\brdl\b/g, "levantamento terra romeno"],
  [/^(?:levantamento )?terra$/g, "levantamento terra convencional"],
  [/\bflexora deitad\w*\b/g, "mesa flexora"],
  [/\bcadeira flexora\b/g, "cadeira flexora"],
  [/^(?:cadeira )?abdutora$/g, "cadeira abdutora"],
  [/^extensora$/g, "cadeira extensora"],
  [/\bbulgaro\b/g, "agachamento bulgaro"],
  [/\bafundo\b|\bpassada\b|\bavanco\b/g, "afundo"],
  [/\bgemeos\b/g, "panturrilha"],
  [/\bserrote\b/g, "remada unilateral halter serrote"],
  [/\b(?:hbl|hbc|hbm|hb|halter(?:es)?|dumbbells?)\b/g, "halter"],
  [/\bmaq\b\.?/g, "maquina"],
  [/\b45\s*(?:º|°|o|graus)?(?![\w])/g, "45"],
  [/\bleg\s*press\b|\bleg\b(?! curl)/g, "leg press"],
  [/^leg press$/g, "leg press 45"],
  [/^(?:apoio|flexao)(?: (?:de |no |ao )?(?:solo|bracos?))?$|\bpush\s*-?\s*ups?\b/g, "flexao braco tradicional"],
  [/\bab wheel\b|\brodinha\b/g, "roda abdominal"],
  [/\babdominal supra$|^abdominal$|\babdominal reto$|\bcrunch\b/g, "abdominal reto crunch"],
  [/^paralelas?$/g, "paralelas tronco ereto triceps dips"],
  [/\bdeltoides?\b/g, "ombro"],
  [/\bdesenvolvimento (?:de )?ombros?\b/g, "desenvolvimento"],
];

/** Texto → palavras comparáveis: sem acento, sem plural, com os apelidos trocados. */
function palavras(texto, trocar = true) {
  let t = limpar(texto);
  if (trocar) for (const [re, por] of TROCAS) t = t.replace(re, por);
  return [...new Set(t.split(/[^a-z0-9]+/).map((p) => (p === "halteres" ? "halter" : p.length > 4 ? p.replace(/s$/, "") : p))
    .filter((p) => p && !VAZIAS.has(p)))];
}

/** Diferença de uma letra só (erro de digitação ou de leitura), em palavras de 6 letras ou mais. */
function quaseIgual(a, b) {
  if (a.length === b.length && a.length >= 6 && [...a].sort().join("") === [...b].sort().join("")) return true; // letras trocadas
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}

// Quando o arquivo não diz o equipamento ("Supino reto"), vale o mais comum.
const COMUNS = [["barra", 0.03], ["halter", 0.02], ["tradicional", 0.03], ["livre", 0.04], ["polia", 0.015], ["aberta", 0.02], ["maquina", 0.01], ["pronada", 0.01]];

/**
 * Prepara o catálogo ([{ name, category, … }]) e devolve `procurar(nome)`:
 * { item, certeza: "alta" | "media" | null, sugestoes: [até 4 itens] }.
 */
export function criarBusca(catalogo) {
  const itens = catalogo.map((item) => ({
    item,
    fora: palavras(item.name.replace(/\([^)]*\)/g, " "), false),
    dentro: palavras((item.name.match(/\(([^)]*)\)/g) || []).join(" "), false),
    alongar: /^(alongamento|mobilidade)/.test(limpar(item.category)),
  }));
  const frequencia = new Map();
  for (const { fora, dentro } of itens) for (const p of new Set([...fora, ...dentro])) frequencia.set(p, (frequencia.get(p) || 0) + 1);
  const peso = (p) => 1 + Math.log((itens.length + 1) / ((frequencia.get(p) || 0) + 1)) / 3;

  function nota(busca, querAlongar, { item, fora, dentro, alongar }) {
    let achado = 0, total = 0;
    const usadas = new Set();
    for (const p of busca) {
      const v = peso(p);
      total += v;
      const exata = fora.includes(p) || dentro.includes(p);
      const parecida = exata ? p : [...fora, ...dentro].find((q) => quaseIgual(p, q));
      if (parecida) { achado += exata ? v : v * 0.8; usadas.add(parecida); }
    }
    if (!total || !achado) return { n: 0 };
    const pesoFora = fora.reduce((s, p) => s + peso(p), 0) || 1;
    const cobertos = fora.filter((p) => usadas.has(p)).reduce((s, p) => s + peso(p), 0);
    let n = 0.7 * (achado / total) + 0.3 * Math.min(1, cobertos / pesoFora);
    for (const [p, bonus] of COMUNS) if (!busca.includes(p) && (fora.includes(p) || dentro.includes(p))) n += bonus;
    if (alongar && !querAlongar) n -= 0.2;
    // O nome inteiro do catálogo está no do arquivo ("Supino reto com barra livre no banco").
    return { n, contido: fora.length > 1 && fora.every((p) => usadas.has(p)) };
  }

  return function procurar(nome) {
    const exato = itens.find(({ item }) => limpar(item.name).trim() === limpar(nome).trim());
    if (exato) return { item: exato.item, certeza: "alta", sugestoes: [] };
    const busca = palavras(nome);
    // "Bicicleta" é aparelho de cardio, não o abdominal bicicleta; o catálogo não tem cardio.
    if (CARDIO.test(limpar(nome).trim())) return { item: null, certeza: null, sugestoes: [] };
    const querAlongar = /along|mobilid|stretch/.test(limpar(nome));
    const ordem = itens.map((i) => ({ item: i.item, ...nota(busca, querAlongar, i) }))
      .filter((r) => r.n >= 0.45).sort((a, b) => b.n - a.n || a.item.name.length - b.item.name.length);
    const [um, dois] = ordem;
    const sugestoes = ordem.slice(0, 4).map((r) => r.item);
    if (!um || (um.n < 0.68 && !(um.contido && um.n >= 0.6))) return { item: null, certeza: null, sugestoes };
    const folga = um.n - (dois?.n ?? 0);
    return { item: um.item, certeza: um.n >= 0.85 && folga >= 0.05 ? "alta" : "media", sugestoes: sugestoes.slice(1) };
  };
}

// ─── Linhas do PDF ───────────────────────────────────────────────────────────

/**
 * Devolve uma função que transforma cada página do PDF.js (getTextContent) em texto com uma
 * linha por linha visual. Tabela com cabeçalho sai como "| a | b |", com as células vazias no
 * lugar; as colunas valem também para a página seguinte, que costuma vir sem cabeçalho.
 */
export function criarLeitorDePagina() {
  let colunas = null; // [{ de, ate, papel }]

  return ({ items }) => {
    const linhas = [];
    for (const it of items) {
      if (!it.str?.trim()) continue;
      const [x, y] = [it.transform[4], it.transform[5]];
      const alto = it.height || Math.abs(it.transform[3]) || 10;
      let l = linhas.find((k) => Math.abs(k.y - y) < Math.min(k.alto, alto) * 0.45);
      if (!l) linhas.push((l = { y, alto, itens: [] }));
      l.itens.push({ de: x, ate: x + it.width, t: it.str });
    }
    linhas.sort((a, b) => b.y - a.y);

    const saida = [];
    for (const l of linhas) {
      const celulas = [];
      for (const it of l.itens.sort((a, b) => a.de - b.de)) {
        const c = celulas.at(-1);
        const vao = c ? it.de - c.ate : Infinity;
        if (vao < l.alto * 0.9) {
          c.t += (vao > l.alto * 0.12 ? " " : "") + it.t;
          c.ate = Math.max(c.ate, it.ate);
        } else celulas.push({ ...it });
      }
      const papeis = celulas.length > 1 ? lerCabecalho(celulas.map((c) => c.t)) : null;
      if (papeis) colunas = celulas.map((c, i) => ({ de: c.de, ate: c.ate, papel: papeis[i] }));
      if (!colunas) {
        saida.push({ texto: celulas.map((c) => c.t.trim()).join("   ") });
        continue;
      }
      const cols = colunas.map(() => "");
      for (const c of celulas) {
        const longe = (k) => Math.max(0, k.de - c.ate, c.de - k.ate) + Math.abs(k.de + k.ate - c.de - c.ate) / 1000;
        const i = colunas.reduce((m, k, j) => (longe(k) < longe(colunas[m]) ? j : m), 0);
        cols[i] = [cols[i], c.t.trim()].filter(Boolean).join(" ");
      }
      const nome = colunas.findIndex((k) => k.papel === "nome");
      const temValor = cols.some((t, i) => t && !["nome", "obs"].includes(colunas[i].papel));
      saida.push({ cols, nome, temValor, y: l.y, alto: l.alto, cabecalho: !!papeis });
    }

    // Célula com mais de uma linha: junta as linhas sem números à linha da tabela mais próxima.
    const perto = (a, b) => a && b && a.cols && b.cols && a.fim - b.y < b.alto * 1.45;
    const juntas = [];
    let antes = []; // linhas de texto à espera da linha com os números
    const soltar = () => { juntas.push(...antes.map((l) => ({ texto: l.cols.filter(Boolean).join(" ") }))); antes = []; };
    const somar = (alvo, l, frente) => l.cols.forEach((t, i) => {
      if (t) alvo.cols[i] = (frente ? [t, alvo.cols[i]] : [alvo.cols[i], t]).filter(Boolean).join(" ");
    });
    for (const l of saida) {
      l.fim = l.y;
      if (!l.cols) { soltar(); juntas.push(l); continue; }
      const titulo = TITULO.test(limpar(l.cols[l.nome] || ""));
      if (l.temValor || l.cabecalho) {
        if (!l.cabecalho && !l.cols[l.nome] && perto(antes.at(-1), l)) {
          for (const a of antes.splice(0).reverse()) somar(l, a, true);
        }
        soltar();
        juntas.push(l);
      } else if (titulo) {
        soltar();
        juntas.push({ texto: l.cols.filter(Boolean).join(" ") });
      } else if (!antes.length && !juntas.at(-1)?.cabecalho && perto(juntas.at(-1), l)) {
        somar(juntas.at(-1), l, false);
        juntas.at(-1).fim = l.y;
      } else {
        if (antes.length && !perto(antes.at(-1), l)) soltar();
        antes.push(l);
      }
    }
    soltar();
    return juntas.map((l) => l.texto ?? `| ${l.cols.join(" | ")} |`).join("\n");
  };
}
