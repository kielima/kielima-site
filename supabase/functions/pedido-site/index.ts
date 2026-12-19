// pedido-site — o botão «pedido / bug» da página kielima.com/metanalise.
//
// O que faz, por ordem:
//   1. Confere a chave de envio (header `x-pedido-chave` = secret PEDIDO_SITE_KEY).
//      A página é pública; sem a chave, qualquer visitante criaria pedidos.
//   2. Trava de volume: no máximo 15 pedidos em 10 minutos.
//   3. Grava o pedido em public.pedidos (origem 'metanalise', tipo 'pedido',
//      status 'aberto'): texto, página e contexto em colunas próprias.
//   4. Guarda as imagens (até 3, PNG/JPEG/WebP, 3 MB cada) no bucket privado
//      `pedidos`, no caminho `metanalise/<id do pedido>/<uuid>.<ext>`, e
//      lista-as na coluna `imagens` do pedido, cada uma com um link assinado
//      válido 14 dias (`link`, `link_ate`), para a sessão do Claude as abrir
//      sem chave nenhuma.
//   5. Acorda a tarefa agendada do Claude (ROTINA_URL + ROTINA_TOKEN), com corpo
//      vazio (a tarefa lê os pedidos em aberto em public.pedidos). Se falhar,
//      o pedido fica gravado e a resposta diz que o disparo falhou.
//
// Até 19/12/2026 o passo 3 criava uma tarefa no projeto «Site kielima.com»
// (produtividade.tasks, tags pedido-site e claude) e as imagens iam para o
// bucket task-anexos + produtividade.task_anexos. Mudou porque as tabelas de
// tarefas e projetos vão ser desligadas. A tabela public.pedidos e a cópia dos
// pedidos antigos estão nas migrations 20261219200000 e 20261219200100 do
// repositório kielima/app-produtividade (é lá que mora o schema do projeto).
//
// Código-fonte versionado em kielima-site/supabase/functions/pedido-site/;
// publicado no projeto Supabase app-produtividade com verify_jwt = false
// (a autenticação é a chave do passo 1).
//
// Para recriar fora da plataforma Claude: troque o passo 5 por qualquer outro
// gatilho (por exemplo, um repository_dispatch do GitHub que roda uma Action).
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGEM = 'metanalise';
const BUCKET = 'pedidos';
const MAX_IMAGENS = 3;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_TEXTO = 5000;
const VALIDADE_LINK = 14 * 24 * 3600;

const ORIGENS = [
  /^https:\/\/(www\.)?kielima\.com$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

function cors(origem: string | null): Record<string, string> {
  const ok = origem && ORIGENS.some((r) => r.test(origem));
  return {
    'Access-Control-Allow-Origin': ok ? origem! : 'https://kielima.com',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, x-pedido-chave',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function responder(status: number, corpo: unknown, origem: string | null): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(origem) },
  });
}

async function chaveConfere(recebida: string, esperada: string): Promise<boolean> {
  if (!esperada || !recebida) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(recebida)),
    crypto.subtle.digest('SHA-256', enc.encode(esperada)),
  ]);
  const ua = new Uint8Array(a), ub = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0;
}

// O formato sai dos bytes, nunca do tipo que o navegador declarou.
function farejar(b: Uint8Array): { tipo: string; ext: string } | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { tipo: 'image/png', ext: 'png' };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipo: 'image/jpeg', ext: 'jpg' };
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { tipo: 'image/webp', ext: 'webp' };
  return null;
}

function deBase64(s: string): Uint8Array | null {
  try {
    const limpo = s.replace(/^data:[^,]*,/, '');
    if (!/^[A-Za-z0-9+/=\s]+$/.test(limpo)) return null;
    const bin = atob(limpo.replace(/\s/g, ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function limpar(s: unknown, max: number): string {
  return String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max).trim();
}

Deno.serve(async (req) => {
  const origem = req.headers.get('origin');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origem) });
  if (req.method !== 'POST') return responder(405, { erro: 'Use POST.' }, origem);

  const esperada = Deno.env.get('PEDIDO_SITE_KEY') ?? '';
  if (!esperada) return responder(503, { erro: 'Função sem chave configurada.' }, origem);
  if (!(await chaveConfere(req.headers.get('x-pedido-chave') ?? '', esperada))) {
    return responder(401, { erro: 'Chave de envio errada.' }, origem);
  }

  const tamanho = Number(req.headers.get('content-length') ?? '0');
  if (tamanho > 14 * 1024 * 1024) return responder(413, { erro: 'Pedido grande demais.' }, origem);

  let corpo: any;
  try {
    corpo = await req.json();
  } catch {
    return responder(400, { erro: 'Corpo inválido.' }, origem);
  }
  const texto = limpar(corpo?.texto, MAX_TEXTO);
  const pagina = limpar(corpo?.pagina, 500);
  const contexto = limpar(corpo?.contexto, 1000);
  const brutas = Array.isArray(corpo?.imagens) ? corpo.imagens : [];
  if (!texto && brutas.length === 0) return responder(400, { erro: 'Escreva o pedido ou cole uma imagem.' }, origem);
  if (brutas.length > MAX_IMAGENS) return responder(400, { erro: `No máximo ${MAX_IMAGENS} imagens.` }, origem);

  const imagens: { bytes: Uint8Array; tipo: string; ext: string; nome: string }[] = [];
  for (const [i, im] of brutas.entries()) {
    const bytes = deBase64(String(im?.base64 ?? ''));
    if (!bytes) return responder(400, { erro: `Imagem ${i + 1} ilegível.` }, origem);
    if (bytes.length > MAX_BYTES) return responder(413, { erro: `Imagem ${i + 1} passa de 3 MB.` }, origem);
    const f = farejar(bytes);
    if (!f) return responder(415, { erro: `Imagem ${i + 1}: só PNG, JPEG ou WebP.` }, origem);
    const nome = limpar(im?.nome, 120).replace(/[\/\\]/g, '_') || `imagem-${i + 1}.${f.ext}`;
    imagens.push({ bytes, nome, ...f });
  }

  // public.pedidos fica no schema padrão (public).
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const dezMin = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count, error: eCount } = await admin.from('pedidos').select('id', { count: 'exact', head: true })
    .eq('origem', ORIGEM).gte('criado_em', dezMin);
  if (eCount) {
    console.error('pedido-site: erro ao contar pedidos recentes', eCount.message);
    return responder(500, { erro: 'Não foi possível registrar o pedido.' }, origem);
  }
  if ((count ?? 0) >= 15) return responder(429, { erro: 'Muitos pedidos seguidos. Espere uns minutos.' }, origem);

  const navegador = limpar(req.headers.get('user-agent'), 300);
  const { data: criado, error: eIns } = await admin.from('pedidos').insert({
    origem: ORIGEM,
    tipo: 'pedido',
    texto,
    pagina: pagina || null,
    contexto: contexto || null,
    navegador: navegador || null,
  }).select('id').single();
  if (eIns || !criado) {
    console.error('pedido-site: erro ao gravar o pedido', eIns?.message);
    return responder(500, { erro: 'Não foi possível registrar o pedido.' }, origem);
  }
  const pedidoId = criado.id as number;

  const guardadas: Record<string, unknown>[] = [];
  const falhas: string[] = [];
  const linkAte = new Date(Date.now() + VALIDADE_LINK * 1000).toISOString().slice(0, 10);
  for (const im of imagens) {
    const path = `${ORIGEM}/${pedidoId}/${crypto.randomUUID()}.${im.ext}`;
    const { error: eUp } = await admin.storage.from(BUCKET).upload(path, im.bytes, { contentType: im.tipo, upsert: false });
    if (eUp) { falhas.push(im.nome); console.error('pedido-site: upload', eUp.message); continue; }
    const { data: ass } = await admin.storage.from(BUCKET).createSignedUrl(path, VALIDADE_LINK);
    guardadas.push({
      bucket: BUCKET, path, nome: im.nome, tipo: im.tipo, bytes: im.bytes.length,
      ...(ass?.signedUrl ? { link: ass.signedUrl, link_ate: linkAte } : {}),
    });
  }
  if (guardadas.length || falhas.length) {
    const resposta = falhas.length ? `Imagens não guardadas: ${falhas.join(', ')}` : '';
    const { error: eUpd } = await admin.from('pedidos')
      .update({ imagens: guardadas, ...(resposta ? { respostas: resposta } : {}) })
      .eq('id', pedidoId);
    if (eUpd) console.error('pedido-site: erro ao listar as imagens no pedido', eUpd.message);
  }

  let disparo = 'sem-config';
  const url = Deno.env.get('ROTINA_URL') ?? '';
  const token = Deno.env.get('ROTINA_TOKEN') ?? '';
  if (url && token) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'anthropic-version': '2023-06-01',
          'anthropic-beta': 'experimental-cc-routine-2026-04-01',
          'Content-Type': 'application/json',
        },
        // Corpo vazio de propósito (07/12/2026): com "text" não vazio, a API responde 403
        // «this project is paused» às tarefas que estão dentro de um Projeto — bug aberto da
        // Anthropic (anthropics/claude-code#102874, #112401). A tarefa lê os pedidos em public.pedidos,
        // por isso não precisa do número. Quando o bug for corrigido, pode voltar o text.
        body: '{}',
      });
      disparo = r.ok ? 'ok' : `falhou-${r.status}`;
      if (!r.ok) console.error('pedido-site: disparo', r.status, (await r.text()).slice(0, 300));
    } catch (e) {
      disparo = 'falhou-rede';
      console.error('pedido-site: disparo', String(e));
    }
  }

  console.log(`pedido-site: pedido ${pedidoId}, ${guardadas.length} imagem(ns), disparo ${disparo}`);
  // `tarefa` repete o número para a versão antiga do pedido-site.js que ainda
  // estiver no cache de algum navegador.
  return responder(201, { pedido: pedidoId, tarefa: pedidoId, imagens: guardadas.length, falhas, disparo }, origem);
});
