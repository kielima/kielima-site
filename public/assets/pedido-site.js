/* Botão «pedido / bug» da página da metanálise.
   Abre um formulário (texto + até 3 imagens coladas, arrastadas ou escolhidas)
   e envia para a função `pedido-site` do Supabase, que cria a tarefa no projeto
   «Site kielima.com» e acorda a sessão do Claude que a implementa.

   A página é pública, por isso o botão só aparece para quem tem a chave de
   envio guardada neste navegador, ou quando o endereço traz ?pedido.
   Na metanálise o botão fica sempre no topo (#pedido-botao, ícone de bug).
   A chave pede-se uma vez e fica em localStorage (kl-pedido-chave).

   Fora da plataforma Claude, o mesmo formulário serve: basta trocar FUNCAO
   por outro endpoint que crie a tarefa (por exemplo, um issue no GitHub). */
(function () {
  'use strict';

  var FUNCAO = 'https://robwqxgllzxbxwnjkyic.supabase.co/functions/v1/pedido-site';
  var CHAVE = 'kl-pedido-chave';
  var MAX_IMAGENS = 3;
  var LADO_MAX = 1800;
  var BYTES_SEM_REDUZIR = 1200 * 1024;

  var COPY = {
    PT: {
      botao: 'pedido',
      botaoTitulo: 'Relatar um problema ou pedir uma melhoria nesta página',
      titulo: 'Pedido ou problema nesta página',
      ajuda: 'Descreva o que está errado ou o que quer mudar. Pode colar imagens (Ctrl+V), arrastá-las para aqui ou escolhê-las.',
      texto: 'O que está errado ou o que quer melhorar?',
      imagens: 'Imagens (até 3)',
      escolher: 'escolher imagem',
      remover: 'remover',
      chave: 'Chave de envio',
      chaveAjuda: 'Só na primeira vez. Fica guardada neste navegador.',
      enviar: 'enviar',
      cancelar: 'cancelar',
      enviando: 'a enviar…',
      vazio: 'Escreva o pedido ou cole uma imagem.',
      semChave: 'Falta a chave de envio.',
      chaveErrada: 'A chave de envio não confere. Escreva-a de novo.',
      demais: 'No máximo 3 imagens.',
      naoImagem: 'Só imagens PNG, JPEG ou WebP.',
      ok: 'Tarefa #{n} criada no projeto «Site kielima.com».',
      okDisparo: ' O Claude já foi chamado para a implementar.',
      okSemDisparo: ' O Claude ainda não foi chamado (o disparo automático {d}).',
      erro: 'Não foi possível enviar: {e} O texto continua aqui.',
      fechar: 'fechar'
    },
    EN: {
      botao: 'request',
      botaoTitulo: 'Report a problem or request an improvement on this page',
      titulo: 'Request or problem on this page',
      ajuda: 'Describe what is wrong or what you want to change. You can paste images (Ctrl+V), drop them here or choose them.',
      texto: 'What is wrong or what would you improve?',
      imagens: 'Images (up to 3)',
      escolher: 'choose image',
      remover: 'remove',
      chave: 'Sending key',
      chaveAjuda: 'Only the first time. It is kept in this browser.',
      enviar: 'send',
      cancelar: 'cancel',
      enviando: 'sending…',
      vazio: 'Write the request or paste an image.',
      semChave: 'The sending key is missing.',
      chaveErrada: 'The sending key does not match. Type it again.',
      demais: 'At most 3 images.',
      naoImagem: 'Only PNG, JPEG or WebP images.',
      ok: 'Task #{n} created in the «Site kielima.com» project.',
      okDisparo: ' Claude has been called to implement it.',
      okSemDisparo: ' Claude has not been called yet (automatic trigger {d}).',
      erro: 'Could not send: {e} Your text is still here.',
      fechar: 'close'
    },
    ZH: {
      botao: '反馈',
      botaoTitulo: '报告本页的问题或提出改进请求',
      titulo: '本页的请求或问题',
      ajuda: '请描述问题或想修改的地方。可以粘贴图片（Ctrl+V）、拖到这里或选择图片。',
      texto: '哪里有问题，或者想改进什么？',
      imagens: '图片（最多 3 张）',
      escolher: '选择图片',
      remover: '移除',
      chave: '发送密钥',
      chaveAjuda: '只需第一次输入，会保存在此浏览器中。',
      enviar: '发送',
      cancelar: '取消',
      enviando: '发送中…',
      vazio: '请填写请求或粘贴图片。',
      semChave: '缺少发送密钥。',
      chaveErrada: '发送密钥不正确，请重新输入。',
      demais: '最多 3 张图片。',
      naoImagem: '只接受 PNG、JPEG 或 WebP 图片。',
      ok: '已在「Site kielima.com」项目中创建任务 #{n}。',
      okDisparo: ' 已通知 Claude 开始实现。',
      okSemDisparo: ' 尚未通知 Claude（自动触发：{d}）。',
      erro: '发送失败：{e} 文字仍保留在这里。',
      fechar: '关闭'
    }
  };

  function lang() {
    var l = (document.documentElement.getAttribute('lang') || 'pt').toLowerCase();
    if (l.indexOf('zh') === 0) return 'ZH';
    if (l.indexOf('en') === 0) return 'EN';
    return 'PT';
  }
  function t(k, vars) {
    var s = (COPY[lang()] || COPY.PT)[k] || COPY.PT[k] || k;
    if (vars) Object.keys(vars).forEach(function (v) { s = s.replace('{' + v + '}', vars[v]); });
    return s;
  }
  function lerChave() { try { return localStorage.getItem(CHAVE) || ''; } catch (e) { return ''; } }
  function gravarChave(v) { try { if (v) localStorage.setItem(CHAVE, v); else localStorage.removeItem(CHAVE); } catch (e) {} }

  function visivel() {
    return !!lerChave() || /[?&]pedido(=|&|$)/.test(location.search);
  }

  function el(tag, attrs, filhos) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f) n.appendChild(f); });
    return n;
  }

  // ---- imagens: lidas, reduzidas quando grandes, guardadas como base64 ----
  var imagens = []; // { nome, tipo, base64, url }

  function lerArquivo(f) {
    return new Promise(function (ok, erro) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = erro;
      r.readAsDataURL(f);
    });
  }
  function carregarImg(src) {
    return new Promise(function (ok, erro) {
      var i = new Image();
      i.onload = function () { ok(i); };
      i.onerror = erro;
      i.src = src;
    });
  }
  // Reduz só o que precisa: lado maior até 1800 px, JPEG 0,85 com fundo branco.
  function preparar(f) {
    return lerArquivo(f).then(function (dataUrl) {
      return carregarImg(dataUrl).then(function (img) {
        var maior = Math.max(img.naturalWidth, img.naturalHeight);
        if (f.size <= BYTES_SEM_REDUZIR && maior <= LADO_MAX) {
          return { nome: f.name || 'imagem', tipo: f.type, dataUrl: dataUrl };
        }
        var k = Math.min(1, LADO_MAX / maior);
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        var g = c.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        var nome = (f.name || 'imagem').replace(/\.[a-z0-9]+$/i, '') + '.jpg';
        return { nome: nome, tipo: 'image/jpeg', dataUrl: c.toDataURL('image/jpeg', 0.85) };
      });
    });
  }

  var dlg, campoTexto, campoChave, linhaChave, listaImg, aviso, btEnviar, inputArq;

  function mostrarAviso(msg, tipo) {
    aviso.textContent = msg || '';
    aviso.className = 'pedido-aviso' + (tipo ? ' pedido-aviso-' + tipo : '');
  }

  function desenharImagens() {
    listaImg.innerHTML = '';
    imagens.forEach(function (im, i) {
      var rm = el('button', { type: 'button', class: 'pedido-img-rm', 'aria-label': t('remover') + ' ' + im.nome, text: '×' });
      rm.addEventListener('click', function () { imagens.splice(i, 1); desenharImagens(); });
      listaImg.appendChild(el('li', { class: 'pedido-img' }, [el('img', { src: im.dataUrl, alt: im.nome }), rm]));
    });
  }

  function acrescentar(arquivos) {
    var lista = Array.prototype.filter.call(arquivos || [], function (f) { return f && /^image\//.test(f.type); });
    if (!lista.length) return;
    var aceites = lista.filter(function (f) { return /^image\/(png|jpeg|webp)$/.test(f.type); });
    if (aceites.length < lista.length) mostrarAviso(t('naoImagem'), 'erro');
    var livres = MAX_IMAGENS - imagens.length;
    if (aceites.length > livres) mostrarAviso(t('demais'), 'erro');
    aceites.slice(0, Math.max(0, livres)).forEach(function (f) {
      preparar(f).then(function (im) {
        if (imagens.length >= MAX_IMAGENS) return;
        imagens.push(im);
        desenharImagens();
      }).catch(function () { mostrarAviso(t('naoImagem'), 'erro'); });
    });
  }

  function construir() {
    campoTexto = el('textarea', { id: 'pedido-texto', rows: '6', maxlength: '5000' });
    campoChave = el('input', { id: 'pedido-chave', type: 'password', autocomplete: 'off' });
    inputArq = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', multiple: 'multiple', hidden: 'hidden' });
    listaImg = el('ul', { class: 'pedido-imgs' });
    aviso = el('p', { class: 'pedido-aviso', role: 'status', 'aria-live': 'polite' });
    btEnviar = el('button', { type: 'submit', class: 'pedido-enviar', text: t('enviar') });
    var btCancelar = el('button', { type: 'button', class: 'pedido-cancelar', text: t('cancelar') });
    var btEscolher = el('button', { type: 'button', class: 'pedido-escolher', text: t('escolher') });
    var btFechar = el('button', { type: 'button', class: 'pedido-fechar', 'aria-label': t('fechar'), text: '×' });

    linhaChave = el('div', { class: 'pedido-linha' }, [
      el('label', { for: 'pedido-chave', text: t('chave') }), campoChave,
      el('p', { class: 'pedido-dica', text: t('chaveAjuda') })
    ]);

    var form = el('form', { class: 'pedido-form', novalidate: 'novalidate' }, [
      el('div', { class: 'pedido-topo' }, [el('h2', { id: 'pedido-titulo', text: t('titulo') }), btFechar]),
      el('p', { class: 'pedido-dica', text: t('ajuda') }),
      el('div', { class: 'pedido-linha' }, [el('label', { for: 'pedido-texto', text: t('texto') }), campoTexto]),
      el('div', { class: 'pedido-linha pedido-zona' }, [
        el('span', { class: 'pedido-rotulo', text: t('imagens') }), listaImg, btEscolher, inputArq
      ]),
      linhaChave,
      aviso,
      el('div', { class: 'pedido-acoes' }, [btCancelar, btEnviar])
    ]);

    dlg = el('dialog', { id: 'pedido-dialogo', class: 'pedido-dialogo', 'aria-labelledby': 'pedido-titulo', 'data-lang': lang() }, [form]);
    document.body.appendChild(dlg);

    btFechar.addEventListener('click', fechar);
    btCancelar.addEventListener('click', fechar);
    btEscolher.addEventListener('click', function () { inputArq.click(); });
    inputArq.addEventListener('change', function () { acrescentar(inputArq.files); inputArq.value = ''; });
    dlg.addEventListener('paste', function (e) {
      var itens = (e.clipboardData && e.clipboardData.items) || [];
      var arqs = [];
      Array.prototype.forEach.call(itens, function (it) {
        if (it.kind === 'file') { var f = it.getAsFile(); if (f) arqs.push(f); }
      });
      if (arqs.length) { e.preventDefault(); acrescentar(arqs); }
    });
    dlg.addEventListener('dragover', function (e) { e.preventDefault(); dlg.classList.add('pedido-arrastando'); });
    dlg.addEventListener('dragleave', function () { dlg.classList.remove('pedido-arrastando'); });
    dlg.addEventListener('drop', function (e) {
      e.preventDefault();
      dlg.classList.remove('pedido-arrastando');
      acrescentar(e.dataTransfer && e.dataTransfer.files);
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); enviar(); });
  }

  function abrir() {
    // Idioma trocado desde a última abertura: refaz o formulário (o texto vai junto).
    if (dlg && dlg.getAttribute('data-lang') !== lang()) {
      var guardado = campoTexto.value;
      dlg.remove();
      dlg = null;
      construir();
      campoTexto.value = guardado;
      desenharImagens();
    }
    if (!dlg) construir();
    linhaChave.hidden = !!lerChave();
    mostrarAviso('');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    campoTexto.focus();
  }
  function fechar() {
    if (!dlg) return;
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }

  function enviar() {
    var texto = campoTexto.value.trim();
    if (!texto && !imagens.length) { mostrarAviso(t('vazio'), 'erro'); return; }
    var chave = lerChave() || campoChave.value.trim();
    if (!chave) { linhaChave.hidden = false; mostrarAviso(t('semChave'), 'erro'); campoChave.focus(); return; }

    btEnviar.disabled = true;
    btEnviar.textContent = t('enviando');
    mostrarAviso('');
    var corpo = {
      texto: texto,
      pagina: location.href,
      contexto: 'idioma ' + lang() + ', tema ' + (document.documentElement.getAttribute('data-theme') || 'automático') +
        ', janela ' + window.innerWidth + '×' + window.innerHeight + ', ' + navigator.userAgent,
      imagens: imagens.map(function (im) {
        return { nome: im.nome, tipo: im.tipo, base64: im.dataUrl.replace(/^data:[^,]*,/, '') };
      })
    };
    fetch(FUNCAO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-pedido-chave': chave },
      body: JSON.stringify(corpo)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; });
    }).then(function (res) {
      if (res.status === 401) {
        gravarChave('');
        linhaChave.hidden = false;
        campoChave.value = '';
        mostrarAviso(t('chaveErrada'), 'erro');
        campoChave.focus();
        return;
      }
      if (res.status !== 201) {
        mostrarAviso(t('erro', { e: (res.j && res.j.erro) || ('HTTP ' + res.status + '.') }), 'erro');
        return;
      }
      gravarChave(chave);
      campoTexto.value = '';
      campoChave.value = '';
      imagens = [];
      desenharImagens();
      linhaChave.hidden = true;
      var d = res.j.disparo;
      mostrarAviso(t('ok', { n: res.j.tarefa }) + (d === 'ok' ? t('okDisparo') : t('okSemDisparo', { d: d })), 'ok');
      garantirBotao();
    }).catch(function (e) {
      mostrarAviso(t('erro', { e: String(e && e.message || e) + '.' }), 'erro');
    }).then(function () {
      btEnviar.disabled = false;
      btEnviar.textContent = t('enviar');
    });
  }

  var botao;
  function garantirBotao() {
    if (botao) return;
    /* Botão fixo no topo da página (ícone de bug), sempre visível
       (Kiê, 07/12/2026). Sem ele, cai no botão flutuante antigo. */
    var noTopo = document.getElementById('pedido-botao');
    if (noTopo) {
      botao = noTopo;
      botao.addEventListener('click', abrir);
      atualizarTitulo();
      return;
    }
    if (!visivel()) return;
    botao = el('button', { type: 'button', id: 'pedido-botao', class: 'pedido-botao', title: t('botaoTitulo'), 'aria-label': t('botaoTitulo') }, [
      el('span', { class: 'pedido-botao-icone', 'aria-hidden': 'true', text: '!' }),
      el('span', { class: 'pedido-botao-texto', text: t('botao') })
    ]);
    botao.addEventListener('click', abrir);
    document.body.appendChild(botao);
  }

  function atualizarTitulo() {
    if (!botao) return;
    botao.title = t('botaoTitulo');
    botao.setAttribute('aria-label', t('botaoTitulo'));
  }
  var seletor = document.getElementById('lang-select');
  if (seletor) seletor.addEventListener('change', function () { setTimeout(atualizarTitulo, 0); });

  window.PedidoSite = { abrir: abrir, _imagens: function () { return imagens; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', garantirBotao);
  else garantirBotao();
})();
