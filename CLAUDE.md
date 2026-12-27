# Regras do projeto — kielima.com

## Preferências de interação da Kiê

- **⭐ Perguntas: sempre no texto do chat, nunca na ferramenta de pergunta com
  opções/escolha múltipla** (pedido explícito, 2026-09-14). Quando precisar de
  uma decisão da Kiê — sobre este repositório ou qualquer outro repositório
  ligado à sessão — escrever a pergunta diretamente na resposta, em texto
  corrido, e aguardar. Nunca usar a ferramenta de perguntas com opções.

## Tipografia das apresentações (`public/ppt/*/`)

- **Tamanho mínimo de texto: 24px.** Nunca criar nem alterar texto de uma
  apresentação para um tamanho de fonte inferior a 24px. Vale para `font-size` em
  CSS, atributos inline e valores em `rem`/`em` que resultem em menos de 24px.
  Uma apresentação é lida de longe, projetada; o que serve numa página lida a
  50 cm não serve numa sala.

  Regra herdada do repositório `kielima/apresentacoes`, aposentado em agosto de
  2026, quando as apresentações passaram para `public/ppt/`.

- **Não vale para o resto do site.** A home, o cartão, o papel semente e o índice
  em `/ppt` usam os rótulos monoespaçados de 11px definidos em
  `public/assets/base.css`. São páginas lidas na mão, não projetadas.

## O que é código nosso e o que é documento fechado

`public/index.html`, `public/cartao/`, `public/ppt/index.html` e `public/assets/`
são o site: sistema de design compartilhado (`base.css`), texto separado da
estrutura em objetos `COPY` com uma chave por idioma, PT/EN/ZH sempre em paridade,
tema claro e escuro.

`public/ppt/<apresentacao>/` são documentos fechados, com data. Têm CSS e fontes
próprios, são só em português e carregam bibliotecas de CDNs externos. Não
uniformizar com o resto do site, não traduzir, não refatorar sem motivo: uma
apresentação já apresentada não se reescreve.

`public/foguinho/` é a mesma categoria de exceção, por outro motivo: não é
documento, é um app (PWA "pensei em você" com amigos, back-end em Supabase,
repositório-fonte `kielima/foguinho`). Reusa a paleta/tipografia do site
(Newsreader/Geist/JetBrains Mono, tokens duplicados do `base.css` — não
importados, porque o app também é publicável sozinho fora daqui), mas não
segue o i18n (só português), tem manifest/service worker e config.js
próprios, e não entra em `npm run navegador` — mesma lógica do
`/ppt/<apresentacao>/`: código externo ao site não deve reprovar o CI do
site por um problema que não é dele. Fica fora da navegação (home/tree) de
propósito: é uso pessoal, não conteúdo do portfólio.

`public/dec/` é a mesma categoria de exceção, mas por sincronização automática:
é o CED Map, mapa interativo de declarações de emergência climática (CEDAMIA +
World Weather Attribution), publicado em `kielima.com/dec`. **A fonte de
verdade é o repositório `kielima/ced-map`** — pipeline Python de dados
(`build/`), `index.html`, `style.css`, `js/app.js` e os `data/*.json`/
`*.geojson` gerados. Um workflow em `kielima/ced-map`
(`.github/workflows/sync-to-site.yml`) copia esses arquivos para cá a cada
push validado em `main`, abrindo um PR neste repositório — que passa pelo
`npm run testar` normal e espera o merge da Kiê como qualquer outro. **Nunca editar
`public/dec/` diretamente aqui**: a próxima sincronização sobrescreve sem
aviso. Qualquer alteração de conteúdo, filtro, cor ou dado do mapa entra pelo
`kielima/ced-map`.

Duas diferenças em relação à cópia publicada em `kielima.github.io/ced-map/`
(GitHub Pages do repositório original, que **continua no ar deliberadamente**
como espelho paralelo por decisão do usuário — não desativar nem redirecionar
sem pedido explícito): a versão aqui **não tem a camada PWA** (sem
`manifest.json`, sem `sw.js` — é só a página web) e os metadados
Open Graph/`<title>`/URL apontam para `kielima.com/dec`. Fora isso, HTML/CSS/JS
e dados são idênticos aos publicados no GitHub Pages. Segue a mesma lógica do
`/ppt/<apresentacao>/` e do `/foguinho/`: código externo ao site não deve
reprovar o CI do site por um problema que não é dele, e por isso `/dec` também
fica fora do `npm run navegador` (só `npm run verificar` cobre — referências
de arquivo, sintaxe JS, `<title>`/`lang` — o que já é suficiente porque o
conteúdo real é validado no CI do `ced-map` antes de chegar aqui).

`public/ibovespa/` é a mesma categoria de exceção que `/foguinho/`: um dashboard
estático (tabelas ordenáveis/filtráveis + gráfico de barras, sem biblioteca
externa) com o recorte de acionistas e pulverização das empresas do Ibovespa,
publicado em `kielima.com/ibovespa`. Fonte dos dados: `data.json` gerado a
partir do banco de dados em `vault-carreira/04_FINANCEIRO/INVESTIMENTOS/`
(vault separado deste repositório) — atualizar o dashboard é regenerar esse
arquivo e commitar de novo, não há sincronização automática. Só em português,
sem i18n, fora do `npm run navegador` (não porque carregue algo externo — não
carrega — mas por ser uso pessoal, não conteúdo de portfólio, mesma lógica do
`/foguinho/`) e fora da navegação (home/tree) de propósito.

`public/ciclapp/` é a mesma categoria de exceção que `/dec/`: cópia automática
das páginas web do CiclApp (app Android pessoal de rotina). **A fonte de verdade
é a pasta `web/` do repositório `KittyMouth/ciclapp`**; o workflow
`.github/workflows/sync-to-site.yml` de lá copia `web/` para cá a cada mudança e
abre um PR neste repositório, que passa pelo `npm run testar` normal e espera o
merge da Kiê. **Nunca editar `public/ciclapp/` diretamente aqui**: a próxima
sincronização sobrescreve. São três páginas: entrada (`/ciclapp/`), estudos
(`/ciclapp/estudos/`, revisões geradas pela IA via Edge Function do Supabase) e
treino (`/ciclapp/treino/`, fichas editáveis, histórico e evolução das cargas,
lidos e gravados no Firestore do projeto `ciclapp-1180a`). Login com Google pelo
Firebase Auth: `kielima.com` precisa estar nos "Authorized domains" do projeto
Firebase. Carregam o SDK do Firebase de `gstatic.com`, só português, sem i18n,
fora do `npm run navegador` (código externo, mesma lógica do `/dec/`) e fora da
navegação (home/tree) de propósito: é uso pessoal. Em paralelo continuam no
Firebase Hosting (`ciclapp-1180a.web.app`) até a Kiê confirmar a migração.

`public/sementes/` é a mesma categoria de exceção que `/ibovespa/`: a Coleção
de Sementes de Kiê Lehm (projeto Self), em `kielima.com/sementes`, pública para
ver, editada só pela Kiê (pedindo ao Claude). **A fonte de verdade é a tabela
`produtividade.sementes` da base pessoal do Supabase** (só `service_role`); a
página nunca lê a base. Para atualizar: exportar
`select coalesce(json_agg(s order by registro), '[]') from produtividade.sementes s;`
para um arquivo, rodar `npm run sementes -- gerar <arquivo>` (escreve
`dados.json` e um PDF por semente em `fichas/<registro>.pdf`, mais
`fichas/ficha-em-branco.pdf`; só entram linhas com `publica = true`) e
commitar. Sem Chromium do Playwright instalado, passar `CHROMIUM_PATH`. O
modelo da ficha é `scripts/sementes-ficha.mjs` (A4, uma página). Só
português, fora do `npm run navegador` e fora da navegação (home/tree).

`public/treino/` é a mesma categoria de exceção que `/foguinho/` (21/12/2026):
PWA pessoal de treino (volta à calistenia), publicado em `kielima.com/treino`.
Fonte de verdade é **este** repositório (não há sincronização de outro).
Dados no Supabase do projeto app-produtividade, **schema `treino`**
(exercicios, fichas, ficha_itens, sessoes, series, agenda, etapas, metas), com
RLS por `user_id = auth.uid()` em todas as tabelas; login com Google pelo
Supabase Auth (fluxo PKCE). O schema precisa estar em "Exposed schemas" da
Data API e `https://kielima.com/treino/**` nas Redirect URLs do Auth. O
supabase-js vai vendorizado em `public/treino/vendor/` (não de CDN) para o
service worker guardar tudo e o treino rodar sem rede; um treino terminado
offline fica numa fila no `localStorage` e sobe depois. **Mudou index.html,
app.js, style.css ou config.js? Suba `CACHE` em `public/treino/sw.js`.** Só
português, sem i18n, fora do `npm run navegador` e fora da navegação
(home/tree): uso pessoal. Restrição que vale no app inteiro: escoliose, então
exercícios com `carga_axial` só entram numa ficha com confirmação.

**Ícone do app (`public/foguinho/icons/`): monograma "KL".** Especificação
completa em `vault-carreira/02_BRANDING PESSOAL/logotipo.md` (repositório
separado, fora deste). Resumo: Newsreader peso 300, K reto + L itálico
(variante do monograma original, que tem as duas letras em itálico),
`letter-spacing: -0.03em`. ⚠️ **Se algum dia precisar re-renderizar esse
ícone (ou qualquer texto com webfont) via Chromium headless neste ambiente:**
`<link>` para `fonts.googleapis.com` dentro da página falha silenciosamente
atrás do proxy deste sandbox (a fonte cai num fallback do sistema sem erro
visível — foi exatamente o que gerou a primeira versão errada do ícone,
peso 400 em vez de 300). Baixe o `.woff2` via `curl` (que não passa pelo
mesmo bloqueio) e referencie o arquivo local num `@font-face` — nunca
confie num screenshot de webfont carregada por `<link>` neste ambiente sem
essa checagem.

## Antes de abrir um PR

`npm run testar` (verificações estáticas + navegador). Nenhum PR é mesclado
sozinho: depois que o CI passa, quem mescla é a Kiê, inclusive os PRs das
sincronizações automáticas (`/dec` e `/ciclapp`). O merge na `main` publica o
site (Cloudflare Workers Builds). O merge automático (`auto-merge.yml`) foi
removido em 26/12/2026, a pedido dela.

## Botão «pedido» da metanálise (05/12/2026)

Pedido da Kiê: um botão na página `/metanalise` para colar imagens e descrever
um problema ou melhoria, que cria uma tarefa e acorda uma sessão do Claude
para a implementar — como o botão de bug do SDT.

- **Página**: `public/assets/pedido-site.js` + `.css`. Desde 07/12/2026 (Kiê:
  «não quero ele escondido») o botão é um ícone de bug no topo, entre «banco de
  dados» e o tema (`#pedido-botao` no `index.html`), sempre visível; quem não
  tem a chave (`kl-pedido-chave`) escreve-a no primeiro envio. Sem esse botão
  no HTML, o script cai no botão flutuante antigo (só com a chave ou `?pedido`). Até 3 imagens (colar, arrastar ou escolher),
  reduzidas a 1800 px em JPEG quando grandes. PT/EN/ZH no próprio arquivo.
- **Back-end**: função `pedido-site` do Supabase (projeto app-produtividade,
  `verify_jwt = false`, fonte em `supabase/functions/pedido-site/`). Confere a
  chave (secret `PEDIDO_SITE_KEY`), grava o pedido em **`public.pedidos`**
  (`origem = 'metanalise'`, `tipo = 'pedido'`, `status = 'aberto'`), guarda as
  imagens no bucket privado `pedidos` e lista-as na coluna `imagens`, cada uma
  com um link assinado de 14 dias. Depois chama a tarefa agendada «Pedidos do
  botão da metanálise» (secrets `ROTINA_URL` e `ROTINA_TOKEN`), com corpo vazio.
  A tabela e a cópia dos pedidos antigos estão nas migrations
  `20261219200000_pedidos_tabela_propria.sql` e
  `20261219200100_pedidos_copiar_tarefas_antigas.sql` do `kielima/app-produtividade`.
  Até 19/12/2026 o pedido virava tarefa no projeto «Site kielima.com»
  (`produtividade.tasks`, tags `pedido-site` e `claude`); mudou porque as
  tabelas de tarefas e projetos vão ser desligadas.
- **Mudou a função?** Publique de novo pelo conector do Supabase
  (`deploy_edge_function`, `verify_jwt: false`) — o CI deste repositório não a
  publica.
- **Dependência da plataforma**: só o disparo (tarefa agendada do Claude Code).
  Fora daqui, troque o passo 5 da função por outro gatilho, por exemplo um
  `repository_dispatch` do GitHub que rode uma Action com qualquer IA.
