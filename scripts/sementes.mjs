// Gera os dados e os PDFs da página kielima.com/sementes.
//
// Fonte de verdade: tabela produtividade.sementes da base pessoal do Supabase
// (só service_role). A página pública NUNCA lê a base: lê o dados.json que este
// script escreve, e baixa os PDFs que ele gera.
//
// Uso:
//   node scripts/sementes.mjs gerar <entrada.json>
//     <entrada.json> = resultado de
//       select coalesce(json_agg(s order by registro), '[]') from produtividade.sementes s;
//     Só entram as linhas com publica = true.
//   node scripts/sementes.mjs branco
//     Regenera só a ficha em branco.

import { readFile, writeFile, readdir, unlink, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { fichaHTML } from './sementes-ficha.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sementes');
const FICHAS = join(RAIZ, 'fichas');
const REGISTRO = /^SEM-\d{4}-\d{3}$/;
// Mesmo padrão do exportar-figuras.mjs: CHROMIUM_PATH aponta um Chromium local quando o do Playwright não está instalado.
const abrir = () => chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

// Campos que vão para a página. Tudo o que está na ficha; nada de colunas internas.
const CAMPOS = [
  'registro', 'nome_popular', 'outros_nomes', 'nome_cientifico', 'familia', 'tipo',
  'como_chegou', 'como_chegou_outro', 'procedencia', 'data_entrada', 'local_coleta', 'data_colheita',
  'quantidade', 'aparencia', 'onde_guardada', 'condicoes', 'validade_estimada',
  'epoca_plantio', 'luz_solo', 'testes_germinacao',
  'elemento', 'planeta', 'dia', 'divindade', 'usos_pratica', 'fonte',
  'uso_culinario_medicinal', 'toxicidade', 'toxicidade_obs',
  'historia', 'foto_url', 'ficha_preenchida_em', 'ultima_revisao', 'observacoes',
];

async function pdf(navegador, html, destino) {
  const pagina = await navegador.newPage();
  await pagina.setContent(html, { waitUntil: 'networkidle' });
  await pagina.pdf({ path: destino, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await pagina.close();
}

async function gerar(entrada) {
  const linhas = JSON.parse(await readFile(entrada, 'utf8'));
  if (!Array.isArray(linhas)) throw new Error('a entrada tem de ser uma lista JSON');
  const publicas = linhas.filter((l) => l.publica !== false);
  for (const l of publicas) {
    if (!REGISTRO.test(l.registro || '')) throw new Error(`registro inválido: ${l.registro}`);
    for (const c of ['nome_popular', 'como_chegou', 'procedencia', 'data_entrada', 'onde_guardada']) {
      if (!l[c]) throw new Error(`${l.registro}: falta o campo obrigatório ${c}`);
    }
  }
  const sementes = publicas
    .map((l) => Object.fromEntries(CAMPOS.map((c) => [c, l[c] ?? null])))
    .sort((a, b) => a.registro.localeCompare(b.registro));

  await mkdir(FICHAS, { recursive: true });
  // Some o PDF de semente que saiu da lista (ou deixou de ser pública).
  for (const f of await readdir(FICHAS)) {
    if (REGISTRO.test(f.replace(/\.pdf$/, '')) && !sementes.some((s) => `${s.registro}.pdf` === f)) {
      await unlink(join(FICHAS, f));
    }
  }
  const navegador = await abrir();
  try {
    await pdf(navegador, fichaHTML({}), join(FICHAS, 'ficha-em-branco.pdf'));
    for (const s of sementes) await pdf(navegador, fichaHTML(s), join(FICHAS, `${s.registro}.pdf`));
  } finally {
    await navegador.close();
  }
  const dados = { gerado_em: new Date().toISOString().slice(0, 10), sementes };
  await writeFile(join(RAIZ, 'dados.json'), JSON.stringify(dados, null, 2) + '\n');
  console.log(`${sementes.length} semente(s) publicada(s); ${linhas.length - publicas.length} fora da página.`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'gerar' && arg) await gerar(arg);
else if (cmd === 'branco') {
  await mkdir(FICHAS, { recursive: true });
  const n = await abrir();
  try { await pdf(n, fichaHTML({}), join(FICHAS, 'ficha-em-branco.pdf')); } finally { await n.close(); }
} else {
  console.error('uso: node scripts/sementes.mjs gerar <entrada.json> | branco');
  process.exit(1);
}
