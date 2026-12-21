// Coleção de Sementes — lê dados.json (gerado por scripts/sementes.mjs a partir
// da base pessoal) e monta a lista. Os PDFs ficam em fichas/<registro>.pdf.
(function () {
  'use strict';

  var SECOES = [
    ['Identificação', [['Outros nomes', 'outros_nomes'], ['Família', 'familia'], ['Tipo', 'tipo']]],
    ['Procedência', [['Como chegou', 'como_chegou'], ['De quem ou de onde', 'procedencia'], ['Data de entrada', 'data_entrada'], ['Local de coleta', 'local_coleta'], ['Data da colheita', 'data_colheita']]],
    ['Amostra e guarda', [['Quantidade', 'quantidade'], ['Aparência', 'aparencia'], ['Onde está guardada', 'onde_guardada'], ['Condições', 'condicoes'], ['Validade estimada', 'validade_estimada']]],
    ['Plantio e germinação', [['Época de plantio', 'epoca_plantio'], ['Luz e solo', 'luz_solo'], ['Testes de germinação', 'testes_germinacao']]],
    ['Uso mágico e simbólico', [['Elemento', 'elemento'], ['Planeta', 'planeta'], ['Dia', 'dia'], ['Divindade ou ser', 'divindade'], ['Usos na prática', 'usos_pratica'], ['Fonte', 'fonte']]],
    ['Outros usos e cuidados', [['Uso culinário ou medicinal', 'uso_culinario_medicinal'], ['Toxicidade', 'toxicidade'], ['Obs. de toxicidade', 'toxicidade_obs']]],
    ['Registro', [['Ficha preenchida em', 'ficha_preenchida_em'], ['Última revisão', 'ultima_revisao'], ['Observações', 'observacoes']]]
  ];
  var DATAS = ['data_entrada', 'data_colheita', 'ficha_preenchida_em', 'ultima_revisao'];

  function el(tag, cls, texto) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = texto;
    return e;
  }
  function data(v) { var p = String(v).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function texto(s, campo) {
    var v = s[campo];
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return null;
    if (DATAS.indexOf(campo) >= 0) return data(v);
    if (campo === 'como_chegou' && v === 'outro' && s.como_chegou_outro) return s.como_chegou_outro;
    if (campo === 'testes_germinacao') {
      return v.map(function (t) {
        return (t.data ? data(t.data) + ': ' : '') + (t.brotaram != null ? t.brotaram : '?') + ' de ' + (t.plantei != null ? t.plantei : '?') + ' brotaram' + (t.obs ? ' (' + t.obs + ')' : '');
      }).join('; ');
    }
    if (Array.isArray(v)) return v.join(', ');
    return String(v);
  }

  function cartao(s) {
    var d = el('details', 'semente');
    d.id = s.registro;
    var sum = el('summary');
    sum.appendChild(el('span', 'reg', s.registro));
    sum.appendChild(el('span', 'nome', s.nome_popular));
    sum.appendChild(el('span', 'seta', '›'));
    if (s.nome_cientifico) sum.appendChild(el('span', 'cient', s.nome_cientifico));
    d.appendChild(sum);

    var corpo = el('div', 'corpo');
    if (s.foto_url) { var img = el('img'); img.src = s.foto_url; img.alt = 'Foto: ' + s.nome_popular; img.loading = 'lazy'; corpo.appendChild(img); }
    SECOES.forEach(function (sec) {
      if (sec[0] === 'Registro' && s.historia) {
        corpo.appendChild(el('h3', null, 'História e significado'));
        corpo.appendChild(el('p', 'historia', s.historia));
      }
      var dl = el('dl');
      sec[1].forEach(function (par) {
        var t = texto(s, par[1]);
        if (t == null) return;
        dl.appendChild(el('dt', null, par[0]));
        var dd = el('dd', par[1] === 'toxicidade' && /tóxica para/.test(t) ? 'aviso' : null, t);
        dl.appendChild(dd);
      });
      if (!dl.children.length) return;
      corpo.appendChild(el('h3', null, sec[0]));
      corpo.appendChild(dl);
    });
    var a = el('a', 'botao', 'Baixar ficha preenchida (PDF)');
    a.href = 'fichas/' + encodeURIComponent(s.registro) + '.pdf';
    a.setAttribute('download', s.registro + ' - ' + s.nome_popular + '.pdf');
    corpo.appendChild(a);
    d.appendChild(corpo);
    return d;
  }

  function normal(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  fetch('dados.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (dados) {
      var lista = document.getElementById('lista');
      var sementes = dados.sementes || [];
      document.getElementById('gerado').textContent = dados.gerado_em ? data(dados.gerado_em) : '—';
      var cartoes = sementes.map(function (s) {
        var c = cartao(s);
        c.dataset.busca = normal(Object.keys(s).map(function (k) { return texto(s, k) || ''; }).join(' '));
        lista.appendChild(c);
        return c;
      });
      function contar(n) { document.getElementById('contagem').textContent = n + (n === 1 ? ' semente' : ' sementes'); }
      contar(sementes.length);
      document.getElementById('vazio').hidden = sementes.length > 0;
      document.getElementById('busca').addEventListener('input', function (e) {
        var q = normal(e.target.value.trim()), n = 0;
        cartoes.forEach(function (c) { var ok = !q || c.dataset.busca.indexOf(q) >= 0; c.hidden = !ok; if (ok) n++; });
        contar(n);
      });
      if (location.hash) { var alvo = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (alvo) alvo.open = true; }
    })
    .catch(function () {
      document.getElementById('vazio').textContent = 'Não consegui carregar a coleção agora. Tente de novo em instantes.';
      document.getElementById('vazio').hidden = false;
    });
})();
