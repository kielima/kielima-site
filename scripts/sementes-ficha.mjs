// Ficha catalográfica da Coleção de Sementes (kielima.com/sementes).
// fichaHTML(s) devolve a página A4 da ficha; com s = {} sai a ficha em branco.
// Os campos seguem a tabela produtividade.sementes (base pessoal do Supabase).

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// AAAA-MM-DD -> DD/MM/AAAA; vazio -> marcador para escrever à mão.
const data = (v) => {
  if (!v) return '<i>__/__/____</i>';
  const [a, m, d] = String(v).slice(0, 10).split('-');
  return `<em>${d}/${m}/${a}</em>`;
};

const val = (v, dica = '') => (v ? `<em>${esc(v)}</em>` : dica ? `<i>${esc(dica)}</i>` : '');

const caixas = (opcoes, marcadas) =>
  opcoes
    .map(([valor, rotulo]) => {
      const on = marcadas.includes(valor);
      return `<span class="box${on ? ' on' : ''}">${on ? '✕' : ''}</span>${esc(rotulo ?? valor)}`;
    })
    .join('');

export function fichaHTML(s = {}) {
  const testes = Array.isArray(s.testes_germinacao) ? s.testes_germinacao : [];
  const linhasTeste = [0, 1].map((i) => {
    const t = testes[i] || {};
    return `<tr><td>${t.data ? data(t.data) : ''}</td><td>${val(t.plantei)}</td><td>${val(t.brotaram)}</td><td>${val(t.obs)}</td></tr>`;
  });
  const condicoes = Array.isArray(s.condicoes) ? s.condicoes : [];
  const condOutras = condicoes.filter((c) => !['seco', 'escuro', 'fresco', 'geladeira'].includes(c));
  const tox = s.toxicidade || '';
  const toxMarc = tox === 'tóxica para pessoas e bichos' ? ['tóxica para pessoas', 'tóxica para bichos'] : [tox];
  const registro = s.registro
    ? `<span class="preenchido">${esc(s.registro)}</span>`
    : '<span>SEM-____-____</span>';
  const foto = s.foto_url
    ? `<img src="${esc(s.foto_url)}" alt="">`
    : 'foto ou desenho<br>da semente';
  const historia = s.historia
    ? `<div class="texto">${esc(s.historia)}</div>`
    : '<div class="lines"><div></div><div></div><div></div><div></div></div>';

  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<title>${s.registro ? esc(s.registro) + ' · ' + esc(s.nome_popular) : 'Ficha em branco'} · Coleção de Sementes</title>
<style>
@page { size: A4; margin: 11mm 12mm; }
* { box-sizing: border-box; }
body { font-family: "Liberation Sans", "DejaVu Sans", Arial, sans-serif; font-size: 8.6pt; color: #222; margin: 0; }
.top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.6pt solid #2f6b3a; padding-bottom: 2.5mm; }
h1 { font-family: "DejaVu Serif", Georgia, serif; font-size: 15pt; margin: 0; color: #2f6b3a; letter-spacing: .3pt; }
.sub { font-size: 7.5pt; color: #666; margin-top: 1mm; }
.reg { border: 1pt solid #2f6b3a; padding: 1.5mm 3mm; min-width: 52mm; }
.reg small { display: block; font-size: 6.8pt; color: #2f6b3a; text-transform: uppercase; letter-spacing: .5pt; }
.reg span { font-family: "DejaVu Sans Mono", monospace; font-size: 11pt; color: #999; }
.reg span.preenchido { color: #1b3f22; font-weight: 600; }
section { margin-top: 2.6mm; }
h2 { font-size: 8pt; text-transform: uppercase; letter-spacing: .8pt; color: #fff; background: #2f6b3a; margin: 0 0 1.2mm; padding: .8mm 2mm; }
.row { display: flex; gap: 4mm; }
.f { flex: 1; display: flex; align-items: flex-end; gap: 1.5mm; min-height: 6.8mm; border-bottom: .5pt solid #888; padding-bottom: .6mm; overflow: hidden; }
.f b { font-weight: 600; white-space: nowrap; font-size: 8pt; }
i { color: #999; font-size: 6.8pt; white-space: nowrap; font-style: italic; }
em { font-style: normal; color: #1b3f22; font-size: 8.6pt; }
.req::after { content: " ★"; color: #2f6b3a; }
.box { display: inline-flex; align-items: center; justify-content: center; width: 2.8mm; height: 2.8mm; border: .6pt solid #444; margin: 0 .8mm 0 2.4mm; vertical-align: -.4mm; font-size: 6.5pt; line-height: 1; color: #1b3f22; font-weight: 700; }
.checks { min-height: 6.8mm; display: flex; align-items: flex-end; padding-bottom: .8mm; border-bottom: .5pt solid #888; flex-wrap: nowrap; white-space: nowrap; }
.lines div { border-bottom: .5pt solid #888; height: 6.4mm; }
.texto { min-height: 25.6mm; border-bottom: .5pt solid #888; color: #1b3f22; font-size: 8.6pt; line-height: 1.45; white-space: pre-wrap; padding: 1mm 0; }
table { width: 100%; border-collapse: collapse; font-size: 7.8pt; }
td, th { border: .5pt solid #888; height: 6.2mm; padding: 0 1.5mm; }
th { background: #e9f1ea; font-weight: 600; text-align: left; font-size: 7.4pt; }
.photo { border: .6pt dashed #888; height: 34mm; width: 46mm; display: flex; align-items: center; justify-content: center; color: #aaa; font-size: 7.5pt; text-align: center; flex: none; overflow: hidden; }
.photo img { width: 100%; height: 100%; object-fit: cover; }
.foot { margin-top: 2.5mm; font-size: 6.8pt; color: #777; display: flex; justify-content: space-between; border-top: .5pt solid #bbb; padding-top: 1mm; }
</style></head><body>

<div class="top">
  <div>
    <h1>Ficha catalográfica · Coleção de Sementes</h1>
    <div class="sub">Uma ficha por semente. Os campos com ★ são o mínimo; o resto pode ficar em branco.</div>
  </div>
  <div class="reg"><small>Nº de registro ★</small>${registro}</div>
</div>

<section>
  <h2>1 · Identificação</h2>
  <div class="row">
    <div style="flex:1; display:flex; flex-direction:column">
      <div class="f"><b class="req">Nome popular</b>${val(s.nome_popular)}</div>
      <div class="f"><b>Outros nomes</b>${val(s.outros_nomes)}</div>
      <div class="row"><div class="f"><b>Nome científico</b>${s.nome_cientifico ? `<em><i style="color:#1b3f22;font-size:8.6pt">${esc(s.nome_cientifico)}</i></em>` : ''}</div><div class="f" style="flex:.7"><b>Família</b>${val(s.familia)}</div></div>
      <div class="checks"><b>Tipo</b>${caixas([['crioula'], ['comercial'], ['híbrida'], ['não sei']], [s.tipo])}</div>
    </div>
    <div class="photo">${foto}</div>
  </div>
</section>

<section>
  <h2>2 · Procedência</h2>
  <div class="checks"><b class="req">Como chegou</b>${caixas([['colhi'], ['ganhei'], ['troquei'], ['comprei'], ['encontrei'], ['outro', 'outro:']], [s.como_chegou])}&nbsp;${s.como_chegou_outro ? `<em>${esc(s.como_chegou_outro)}</em>` : '____________'}</div>
  <div class="row"><div class="f"><b class="req">De quem ou de onde</b>${val(s.procedencia)}</div><div class="f" style="flex:.55"><b class="req">Data de entrada</b>${data(s.data_entrada)}</div></div>
  <div class="row"><div class="f"><b>Local de coleta</b>${val(s.local_coleta)}</div><div class="f" style="flex:.55"><b>Data da colheita</b>${data(s.data_colheita)}</div></div>
</section>

<section>
  <h2>3 · Amostra e guarda</h2>
  <div class="row"><div class="f"><b>Quantidade</b>${val(s.quantidade, 'nº ou peso')}</div><div class="f" style="flex:2"><b>Aparência</b>${val(s.aparencia, 'cor, tamanho, forma')}</div></div>
  <div class="row"><div class="f" style="flex:2"><b class="req">Onde está guardada</b>${val(s.onde_guardada, 'envelope, pote, posição na pasta')}</div><div class="f"><b>Validade estimada</b>${val(s.validade_estimada)}</div></div>
  <div class="checks"><b>Condições</b>${caixas([['seco'], ['escuro'], ['fresco'], ['geladeira'], ['outro', 'outro:']], condOutras.length ? [...condicoes, 'outro'] : condicoes)}&nbsp;${condOutras.length ? `<em>${esc(condOutras.join(', '))}</em>` : '____________'}</div>
</section>

<section>
  <h2>4 · Plantio e germinação</h2>
  <div class="row"><div class="f"><b>Época de plantio</b>${val(s.epoca_plantio)}</div><div class="f"><b>Luz e solo</b>${val(s.luz_solo)}</div></div>
  <table style="margin-top:1.6mm">
    <tr><th style="width:22%">Data do teste</th><th style="width:18%">Plantei (nº)</th><th style="width:18%">Brotaram (nº)</th><th>Observações</th></tr>
    ${linhasTeste.join('\n    ')}
  </table>
</section>

<section>
  <h2>5 · Uso mágico e simbólico</h2>
  <div class="row"><div class="f"><b>Elemento</b>${val(s.elemento)}</div><div class="f"><b>Planeta</b>${val(s.planeta)}</div><div class="f"><b>Dia</b>${val(s.dia)}</div></div>
  <div class="f"><b>Divindade ou ser</b>${val(s.divindade)}</div>
  <div class="f"><b>Usos na prática</b>${val(s.usos_pratica, 'feitiço, banho, amuleto, oferenda, altar…')}</div>
  <div class="f"><b>Fonte</b>${val(s.fonte, 'livro, sacerdotisa, tradição, intuição')}</div>
</section>

<section>
  <h2>6 · Outros usos e cuidados</h2>
  <div class="f"><b>Uso culinário ou medicinal</b>${val(s.uso_culinario_medicinal)}</div>
  <div class="checks"><b>⚠ Toxicidade</b>${caixas([['não é tóxica'], ['tóxica para pessoas'], ['tóxica para bichos'], ['não sei']], toxMarc)}&nbsp; Obs.: ${s.toxicidade_obs ? `<em>${esc(s.toxicidade_obs)}</em>` : '______________________'}</div>
</section>

<section>
  <h2>7 · História e significado</h2>
  <div class="sub" style="margin:0 0 .5mm">Por que esta semente está na coleção, o que ela lembra, a quem ela liga.</div>
  ${historia}
</section>

<section>
  <h2>8 · Registro</h2>
  <div class="row"><div class="f"><b>Ficha preenchida em</b>${data(s.ficha_preenchida_em)}</div><div class="f"><b>Última revisão</b>${data(s.ultima_revisao)}</div></div>
  <div class="f"><b>Observações</b>${val(s.observacoes)}</div>
</section>

<div class="foot"><span>Coleção de Sementes · BOS · pasta verde · kielima.com/sementes</span><span>Modelo v0.1 · dez. 2026</span></div>
</body></html>`;
}
