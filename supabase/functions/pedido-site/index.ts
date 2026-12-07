// pedido-site — o botão «pedido / bug» da página kielima.com/metanalise.
//
// O que faz, por ordem:
//   1. Confere a chave de envio (header `x-pedido-chave` = secret PEDIDO_SITE_KEY).
//      A página é pública; sem a chave, qualquer visitante criaria tarefas.
//   2. Trava de volume: no máximo 15 pedidos em 10 minutos.
//   3. Cria a tarefa no projeto «Site kielima.com» (produtividade.tasks,
//      project_id = 'kielima-site'), com as tags `pedido-site` e `claude`.
//   4. Guarda as imagens (até 3, PNG/JPEG/WebP, 3 MB cada) no bucket privado
//      `task-anexos`, no caminho `<user_id>/<task_id>/<uuid>.<ext>`, e uma linha
//      por imagem em produtividade.task_anexos — o mesmo formato dos anexos que
//      o app de tarefas já mostra e que a função `anexo-ler` já serve.
//   5. Escreve na nota da tarefa um link assinado de cada imagem (válido 14 dias),
//      para a sessão do Claude as abrir sem chave nenhuma.
//   6. Acorda a tarefa agendada do Claude (ROTINA_URL + ROTINA_TOKEN), com corpo
//      vazio (a tarefa lê os pedidos em aberto no Supabase). Se falhar, a tarefa
//      fica criada e a resposta diz que o disparo falhou.
//
// Código-fonte versionado em kielima-site/supabase/functions/pedido-site/;
// publicado no projeto Supabase app-produtividade com verify_jwt = false
// (a autenticação é a chave do passo 1).
//
// Para recriar fora da plataforma Claude: troque o passo 6 por qualquer outro
// gatilho (por exemplo, um repository_dispatch do GitHub que roda uma Action).
import { createClient } from 'npm:@supabase/supabase-js@2';

const PROJETO = 'kielima-site';
const BUCKET = 'task-anexos';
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

function hojeSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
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

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    db: { schema: 'produtividade' },
  });

  const { data: proj, error: eProj } = await admin.from('projects').select('user_id').eq('id', PROJETO).maybeSingle();
  if (eProj || !proj?.user_id) {
    console.error('pedido-site: projeto não encontrado', eProj?.message);
    return responder(500, { erro: 'Projeto de tarefas não encontrado.' }, origem);
  }
  const userId = proj.user_id as string;

  const dezMin = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await admin.from('tasks').select('id', { count: 'exact', head: true })
    .eq('project_id', PROJETO).contains('tags', ['pedido-site']).gte('created_at', dezMin);
  if ((count ?? 0) >= 15) return responder(429, { erro: 'Muitos pedidos seguidos. Espere uns minutos.' }, origem);

  // task_id = maior + 1, com duas tentativas se outro pedido ganhar o número.
  const hoje = hojeSP();
  const resumo = (texto.split('\n')[0] || 'pedido com imagem').slice(0, 90);
  let taskId = 0;
  for (let tentativa = 0; tentativa < 3 && !taskId; tentativa++) {
    const { data: max } = await admin.from('tasks').select('task_id').order('task_id', { ascending: false }).limit(1);
    const n = ((max?.[0]?.task_id as number) ?? 0) + 1;
    const { error } = await admin.from('tasks').insert({
      id: String(n),
      task_id: n,
      user_id: userId,
      project_id: PROJETO,
      title: `Pedido da metanálise: ${resumo} [#${n}] [Chat] [Should] (adicionado: ${hoje})`,
      note: [texto, '', `Página: ${pagina || '—'}`, contexto ? `Contexto: ${contexto}` : '', 'Origem: botão «pedido» da página da metanálise.']
        .filter((l, i) => l !== '' || i === 1).join('\n'),
      tags: ['pedido-site', 'claude'],
      moscow: 'should',
      modo: 'chat',
      added_date: hoje,
    });
    if (!error) taskId = n;
    else if (!/duplicate|unique/i.test(error.message)) {
      console.error('pedido-site: erro ao criar tarefa', error.message);
      return responder(500, { erro: 'Não foi possível criar a tarefa.' }, origem);
    }
  }
  if (!taskId) return responder(500, { erro: 'Não foi possível numerar a tarefa.' }, origem);

  const links: string[] = [];
  const falhas: string[] = [];
  for (const im of imagens) {
    const path = `${userId}/${taskId}/${crypto.randomUUID()}.${im.ext}`;
    const { error: eUp } = await admin.storage.from(BUCKET).upload(path, im.bytes, { contentType: im.tipo, upsert: false });
    if (eUp) { falhas.push(im.nome); console.error('pedido-site: upload', eUp.message); continue; }
    await admin.from('task_anexos').insert({ user_id: userId, task_id: String(taskId), path, nome: im.nome, tipo: im.tipo, bytes: im.bytes.length });
    const { data: ass } = await admin.storage.from(BUCKET).createSignedUrl(path, VALIDADE_LINK);
    if (ass?.signedUrl) links.push(`- ${im.nome}: ${ass.signedUrl}`);
  }
  if (links.length || falhas.length) {
    const extra = ['', `Imagens (links válidos até ${new Date(Date.now() + VALIDADE_LINK * 1000).toISOString().slice(0, 10)}):`, ...links,
      ...(falhas.length ? [`Não guardadas: ${falhas.join(', ')}`] : [])].join('\n');
    const { data: t } = await admin.from('tasks').select('note').eq('id', String(taskId)).maybeSingle();
    await admin.from('tasks').update({ note: (t?.note ?? '') + '\n' + extra }).eq('id', String(taskId));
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
        // Anthropic (anthropics/claude-code#102874, #112401). A tarefa lê os pedidos no Supabase,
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

  console.log(`pedido-site: tarefa ${taskId}, ${imagens.length - falhas.length} imagem(ns), disparo ${disparo}`);
  return responder(201, { tarefa: taskId, imagens: imagens.length - falhas.length, falhas, disparo }, origem);
});
