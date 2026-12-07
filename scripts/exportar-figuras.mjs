#!/usr/bin/env node
/* Exporta as figuras da página /metanalise para uso na dissertação (Word) e na
   apresentação. A página é a única origem dos gráficos: este script abre-a num
   Chromium sem janela, com tema claro, português e os filtros por omissão, e
   grava cada gráfico em PNG (alta resolução, fundo branco) e, quando o gráfico
   é desenhado em SVG na página, também em SVG.

   Uso:
     node scripts/exportar-figuras.mjs <pasta-de-saida> [--url http://...]

   Sem --url, serve a pasta public/ numa porta local. Os nomes dos ficheiros são
   estáveis: não os mudar sem avisar os documentos que os usam. */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const outDir = path.resolve(args.find((a, i) => !a.startsWith('--') && !['--url', '--so'].includes(args[i - 1])) || 'figuras');
const urlIdx = args.indexOf('--url');
let baseUrl = urlIdx >= 0 ? args[urlIdx + 1] : null;
const soIdx = args.indexOf('--so');   // --so nome1,nome2: só essas figuras (o INDICE.md dessa corrida lista só elas)
const so = soIdx >= 0 ? args[soIdx + 1].split(',') : null;

const LARGURA_CSS = 1000;   // largura da página em px CSS
const ESCALA = 2.5;         // 1000 × 2,5 = 2500 px; cobre 16 cm a 300 dpi e slides 1920 px

/* nome estável → como chegar ao gráfico na página.
   alvo: seletor do elemento a fotografar; svg: seletor do <svg> a gravar (se houver);
   antes: função corrida na página antes da foto (filtros, cliques). */
const FIGURAS = [
  { nome: 'funil_prisma', secao: 'Funil (trapézio)', alvo: '#funnel-trap', svg: '#funnel-trap' },
  { nome: 'indicadores', secao: 'Indicadores (KPI)', alvo: '.kpi-grid' },
  // funil_etapas saiu: o funil em lista foi retirado da página (pedido #2016, 2026-12-07).
  // dispersão: cor pelo agrupamento
  { nome: 'dispersao_fck_co2', secao: 'Dispersão fck × CO₂', filtros: 'classe de resistência; principal + sensibilidade', alvo: '#scatter-wrap', agrup: 'classe', svg: '#scatter-svg' },
  { nome: 'dispersao_fck_co2_principal', secao: 'Dispersão fck × CO₂', filtros: 'classe de resistência; só estrato principal', alvo: '#scatter-wrap', agrup: 'classe', svg: '#scatter-svg',
    antes: () => { document.getElementById('tier-check-s').click(); } },
  { nome: 'dispersao_fck_co2_ligante_principal', secao: 'Dispersão fck × CO₂', filtros: 'ligante; só estrato principal', alvo: '#scatter-wrap', agrup: 'ligante', svg: '#scatter-svg',
    antes: () => { document.getElementById('tier-check-s').click(); } },
  { nome: 'dispersao_fck_co2_reciclado_principal', secao: 'Dispersão fck × CO₂', filtros: 'reciclado; só estrato principal', alvo: '#scatter-wrap', agrup: 'reciclado', svg: '#scatter-svg',
    antes: () => { document.getElementById('tier-check-s').click(); } },
  { nome: 'dispersao_fck_co2_familias_principal', secao: 'Dispersão fck × CO₂', filtros: 'família (7 grupos); só estrato principal', alvo: '#scatter-wrap', agrup: 'familia', svg: '#scatter-svg',
    antes: () => { document.getElementById('tier-check-s').click(); } },
  // forest: modelo em R por grupo
  { nome: 'forest_classes_ci', secao: 'Forest — ci', filtros: 'classe de resistência; principal + sensibilidade', alvo: '#forest-list', agrup: 'classe',
    antes: () => { document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_classes_ci_principal', secao: 'Forest — ci', filtros: 'classe de resistência; só estrato principal', alvo: '#forest-list', agrup: 'classe',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_classes_cit', secao: 'Forest — ci_t', filtros: 'classe de resistência; principal + sensibilidade', alvo: '#forest-list', agrup: 'classe',
    antes: () => { document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_classes_cit_principal', secao: 'Forest — ci_t', filtros: 'classe de resistência; só estrato principal', alvo: '#forest-list', agrup: 'classe',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_ligantes_ci', secao: 'Forest — ci', filtros: 'ligante; principal + sensibilidade', alvo: '#forest-list', agrup: 'ligante',
    antes: () => { document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_ligantes_ci_principal', secao: 'Forest — ci', filtros: 'ligante; só estrato principal', alvo: '#forest-list', agrup: 'ligante',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_ligantes_cit', secao: 'Forest — ci_t', filtros: 'ligante; principal + sensibilidade', alvo: '#forest-list', agrup: 'ligante',
    antes: () => { document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_ligantes_cit_principal', secao: 'Forest — ci_t', filtros: 'ligante; só estrato principal', alvo: '#forest-list', agrup: 'ligante',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_reciclado_ci', secao: 'Forest — ci', filtros: 'reciclado; principal + sensibilidade', alvo: '#forest-list', agrup: 'reciclado',
    antes: () => { document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_reciclado_ci_principal', secao: 'Forest — ci', filtros: 'reciclado; só estrato principal', alvo: '#forest-list', agrup: 'reciclado',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_reciclado_cit', secao: 'Forest — ci_t', filtros: 'reciclado; principal + sensibilidade', alvo: '#forest-list', agrup: 'reciclado',
    antes: () => { document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_reciclado_cit_principal', secao: 'Forest — ci_t', filtros: 'reciclado; só estrato principal', alvo: '#forest-list', agrup: 'reciclado',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_familias_ci', secao: 'Forest — ci', filtros: 'família (7 grupos); principal + sensibilidade', alvo: '#forest-list', agrup: 'familia',
    antes: () => { document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_familias_ci_principal', secao: 'Forest — ci', filtros: 'família (7 grupos); só estrato principal', alvo: '#forest-list', agrup: 'familia',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-ci').click(); } },
  { nome: 'forest_familias_cit', secao: 'Forest — ci_t', filtros: 'família (7 grupos); principal + sensibilidade', alvo: '#forest-list', agrup: 'familia',
    antes: () => { document.getElementById('forest-radio-cit').click(); } },
  { nome: 'forest_familias_cit_principal', secao: 'Forest — ci_t', filtros: 'família (7 grupos); só estrato principal', alvo: '#forest-list', agrup: 'familia',
    antes: () => { document.getElementById('tier-check-s').click(); document.getElementById('forest-radio-cit').click(); } },
  { nome: 'unidades_co2', secao: 'Unidades de CO₂ publicadas', alvo: '#unit-chart-list' },
  { nome: 'mapa_paises', secao: 'Mapa de países (todos os Elegíveis)', alvo: '#mapa-wrap', svg: '#mapa-svg' },
  { nome: 'rede_citacoes', secao: 'Linha temporal de citações', alvo: '#rede-wrap', svg: '#rede-svg' },
  { nome: 'a4_superficie', secao: 'Transporte A4 — superfície', alvo: '#a4-plot3d' },
  // versões para projetar (pedido da apresentação, 2026-12-07): letra ≥ 2 % da largura da imagem,
  // isto é, ≥ 24 px quando a figura ocupa ~1700 px no slide. Nomes próprios: as do Word não mudam.
  { nome: 'dispersao_fck_co2_principal_slide', secao: 'Dispersão fck × CO₂ — versão para slide (letra grande)', filtros: 'classe de resistência; só estrato principal', alvo: '#scatter-wrap', agrup: 'classe',
    antes: () => { document.getElementById('tier-check-s').click(); }, slide: 'dispersao' },
  { nome: 'a4_superficie_slide', secao: 'Transporte A4 — superfície, versão para slide (letra grande)', alvo: '#a4-plot3d', slide: 'a4' },
];

/* Aumenta a letra de um gráfico já desenhado, só na cópia aberta pelo script.
   dispersao: o SVG tem viewBox 760×460 e encolhe com a página; a letra passa a
   18 unidades (~2,2 % da largura) e o viewBox ganha margem para os rótulos; a
   legenda vai para baixo, em linha, com 22 px CSS (~2,4 % de 920 px).
   a4: a superfície é Plotly; muda as fontes por relayout/restyle. */
function aplicarSlide(tipo) {
  if (tipo === 'dispersao') {
    const st = document.createElement('style');
    st.textContent = '#scatter-wrap .scatter-layout{grid-template-columns:1fr !important;gap:12px !important}'
      + '#scatter-wrap .cat-legend{flex-direction:row !important;flex-wrap:wrap;justify-content:center;gap:4px 18px}'
      + '#scatter-wrap .cat-chip{font-size:22px !important;padding:4px 6px !important;gap:10px !important}'
      + '#scatter-wrap .cat-chip *{font-size:inherit !important}';
    document.head.appendChild(st);
    const svg = document.getElementById('scatter-svg');
    const H = 460;
    svg.querySelectorAll('text.scatter-axis-label').forEach((t) => {
      t.style.fontSize = '18px';
      t.style.fill = '#333333';
      const y = parseFloat(t.getAttribute('y'));
      if (t.getAttribute('transform')) {                      // título do eixo vertical
        t.setAttribute('x', '-34');
        t.setAttribute('transform', `rotate(-90 -34 ${y})`);
      } else if (y === H - 1) {                               // título do eixo horizontal
        t.setAttribute('y', String(H + 40));
      } else if (y === H - 14) {                              // números do eixo horizontal
        t.setAttribute('y', String(H + 8));
      }
    });
    svg.querySelectorAll('circle.scatter-pt').forEach((c) => c.setAttribute('r', '4.2'));
    svg.setAttribute('viewBox', '-62 0 836 512');
  } else if (tipo === 'a4') {
    /* No 3D o Plotly desenha os números dos eixos maiores do que o tamanho pedido
       (perspectiva), por isso os números ficam a 15 e os títulos a 18; a barra de
       cor (2D) leva 22. Eixo do volume só com as potências de 10 (10, 100, 1000):
       os 2, 3, 5 intermédios encavalitavam-se com letra grande. */
    const el = document.getElementById('a4-plot3d');
    const cor = '#333333';
    const dados = el.data.map((t) => JSON.parse(JSON.stringify(t)));
    dados[0].colorbar = Object.assign({}, dados[0].colorbar, { thickness: 20, tickfont: { size: 22, color: cor } });
    const lay = JSON.parse(JSON.stringify(el.layout));
    ['xaxis', 'yaxis', 'zaxis'].forEach((k) => {
      const a = lay.scene[k];
      a.tickfont = { size: 15, color: cor };
      a.title = Object.assign({}, a.title, { font: { size: 18, color: cor } });
    });
    lay.scene.xaxis.dtick = 1;
    const eye = (lay.scene.camera && lay.scene.camera.eye) || { x: -1.55, y: -1.6, z: 0.85 };
    lay.scene.camera = Object.assign({}, lay.scene.camera, { eye: { x: eye.x * 0.92, y: eye.y * 0.92, z: eye.z * 0.92 }, center: { x: 0, y: 0, z: -0.12 } });
    lay.scene.domain = { x: [0, 0.86], y: [0, 1] };
    dados[0].colorbar.x = 0.88;
    el.style.height = Math.round(el.offsetHeight * 1.15) + 'px';
    window.Plotly.react(el, dados, lay, { displayModeBar: false, responsive: true });
  }
}

function servir(raiz) {
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(raiz, p);
    if (!f.startsWith(raiz) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, () => ok(srv)));
}

/* Copia para dentro do SVG os estilos calculados, para o ficheiro ficar igual
   à página quando aberto fora dela (Word, Inkscape, PowerPoint). */
function svgAutonomo(sel) {
  const orig = document.querySelector(sel);
  const r = orig.getBoundingClientRect();
  const copia = orig.cloneNode(true);
  const props = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray',
    'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor',
    'dominant-baseline', 'letter-spacing', 'visibility', 'display'];
  const a = orig.querySelectorAll('*'), b = copia.querySelectorAll('*');
  for (let i = 0; i < a.length; i++) {
    const cs = getComputedStyle(a[i]);
    const s = props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';');
    b[i].setAttribute('style', s);
    b[i].removeAttribute('class');
  }
  copia.removeAttribute('class');
  copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (!copia.getAttribute('viewBox')) copia.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
  copia.setAttribute('width', r.width);
  copia.setAttribute('height', r.height);
  const fundo = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  fundo.setAttribute('width', '100%'); fundo.setAttribute('height', '100%'); fundo.setAttribute('fill', '#ffffff');
  copia.insertBefore(fundo, copia.firstChild);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + copia.outerHTML;
}

const raiz = path.resolve('public');
let srv = null;
if (!baseUrl) { srv = await servir(raiz); baseUrl = `http://127.0.0.1:${srv.address().port}`; }
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: LARGURA_CSS, height: 1200 }, deviceScaleFactor: ESCALA,
  colorScheme: 'light', reducedMotion: 'reduce' });   // a superfície do A4 não gira na exportação
await ctx.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('kl-theme', 'light');
  localStorage.setItem('kl-lang', 'PT');
});
const indice = [];
for (const fig of FIGURAS) {
  if (so && !so.includes(fig.nome)) continue;
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}/metanalise/?agrup=${fig.agrup || 'classe'}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    const bar = document.querySelector('.meta-topbar');
    if (bar) bar.style.position = 'static';     // a barra presa ao topo não pode tapar o gráfico
  });
  if (fig.antes) { await page.evaluate(fig.antes); await page.waitForTimeout(400); }
  const el = await page.$(fig.alvo);
  if (!el) { console.warn(`! ${fig.nome}: ${fig.alvo} não encontrado`); await page.close(); continue; }
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(fig.nome.startsWith('a4') ? 2500 : 600);
  if (fig.slide) {   // a superfície (Plotly) só é carregada quando a secção entra no ecrã
    if (fig.slide === 'a4') await page.waitForFunction(() => window.Plotly && document.querySelector('#a4-plot3d .main-svg'), null, { timeout: 30000 });
    await page.evaluate(aplicarSlide, fig.slide); await page.waitForTimeout(1500);
  }
  await page.evaluate((sel) => { const e = document.querySelector(sel); e.style.background = '#ffffff'; }, fig.alvo);
  await el.screenshot({ path: path.join(outDir, `${fig.nome}.png`) });
  const ficheiros = [`${fig.nome}.png`];
  if (fig.svg) {
    const svg = await page.evaluate(svgAutonomo, fig.svg);
    fs.writeFileSync(path.join(outDir, `${fig.nome}.svg`), svg);
    ficheiros.push(`${fig.nome}.svg`);
  }
  const box = await el.boundingBox();
  indice.push({ ...fig, ficheiros, px: [Math.round(box.width * ESCALA), Math.round(box.height * ESCALA)] });
  console.log(`✓ ${fig.nome} (${ficheiros.join(', ')})`);
  await page.close();
}
await browser.close();
if (srv) srv.close();

let commit = '';
try { commit = execSync('git rev-parse --short HEAD').toString().trim(); } catch (e) {}
const hoje = new Date().toISOString().slice(0, 10);
const linhas = [
  '# Figuras exportadas da página kielima.com/metanalise', '',
  `Geradas a ${hoje} a partir de kielima-site@${commit} por \`scripts/exportar-figuras.mjs\`.`,
  'Tema claro, português. Base de ligante: todas; CO₂ sem desconto; estrato e agrupamento na tabela.',
  '«principal» = só o estrato principal (pontuação ≥ 4,0), o que a dissertação reporta. PNG com fundo branco a 2,5× (largura de página 1000 px CSS).',
  'Não editar à mão: correr o script outra vez. Os nomes são estáveis.', '',
  '| Ficheiro | Secção da página | Agrupamento e filtros | PNG (px) |', '|---|---|---|---|',
  ...indice.map((f) => `| ${f.ficheiros.map((x) => '`' + x + '`').join(' ')} | ${f.secao} | ${f.filtros || '—'} | ${f.px[0]}×${f.px[1]} |`),
  '',
];
fs.writeFileSync(path.join(outDir, 'INDICE.md'), linhas.join('\n'));
console.log(`Índice: ${path.join(outDir, 'INDICE.md')}`);
