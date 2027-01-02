// Confere os itens de "site pronto para agentes de IA".
// Uso: node scripts/check-agent-ready.js [http://127.0.0.1:4791]
const fs = require('node:fs');
const path = require('node:path');

const base = (process.argv[2] || 'http://127.0.0.1:4791').replace(/\/$/, '');
const webDir = path.resolve(__dirname, '..', 'web');
let falhas = 0;

function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto);
  if (!cond) falhas += 1;
}

async function get(url, headers = {}) {
  const res = await fetch(url, { headers });
  const body = await res.text();
  return { status: res.status, type: res.headers.get('content-type') || '', link: res.headers.get('link') || '', body };
}

async function main() {
  const robots = fs.readFileSync(path.join(webDir, 'robots.txt'), 'utf8');
  ok(/Content-Signal:\s*search=yes,\s*ai-train=no/.test(robots), 'robots.txt tem Content-Signal');

  const home = await get(base + '/');
  ok(home.status === 200, 'página inicial responde 200');

  const blocos = [...home.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  ok(blocos.length > 0, 'página inicial tem JSON-LD');
  let dados = null;
  try {
    dados = JSON.parse(blocos[0]);
    ok(true, 'JSON-LD é JSON válido');
  } catch (erro) {
    ok(false, 'JSON-LD é JSON válido (' + erro.message + ')');
  }
  if (dados) {
    const nos = dados['@graph'] || [dados];
    const tipos = nos.map((n) => n['@type']);
    ok(tipos.includes('Organization'), 'tem nó Organization');
    ok(tipos.includes('WebSite'), 'tem nó WebSite');
    ok(tipos.includes('SoftwareApplication'), 'tem nó SoftwareApplication');
    ok(tipos.includes('FAQPage'), 'tem nó FAQPage');
    const org = nos.find((n) => n['@type'] === 'Organization');
    ok(Boolean(org && org.url && org.email && org.name), 'Organization tem nome, url e e-mail');
    // sameAs é opcional: só vale com perfil público real.
    if (org && Array.isArray(org.sameAs) && org.sameAs.length) {
      ok(org.sameAs.includes('https://www.twitch.tv/charles_zarde'), 'Organization tem sameAs com o perfil do criador');
    } else {
      console.log('NOTA Organization sem sameAs (o projeto ainda não tem perfil público).');
    }
  }

  // Arquivos que agentes e buscadores procuram por nome fixo.
  for (const arquivo of ['/favicon.ico', '/apple-touch-icon.png', '/og-image.png']) {
    const res = await get(base + arquivo);
    ok(res.status === 200, arquivo + ' responde 200');
  }
  ok(home.body.includes('property="og:image" content="' + base + '/og-image.png"') || home.body.includes('content="https://pokeidlemanager.com/og-image.png"'), 'og:image aponta para /og-image.png');
  ok(home.body.includes('rel="apple-touch-icon"'), 'página declara apple-touch-icon');

  const respostaArquivos = await get(base + '/downloads.json');
  ok(respostaArquivos.status === 200, '/downloads.json responde 200');
  let listaArquivos = null;
  try { listaArquivos = JSON.parse(respostaArquivos.body) } catch (erro) { ok(false, '/downloads.json é JSON válido') }
  if (listaArquivos) {
    ok(Array.isArray(listaArquivos.arquivos) && listaArquivos.arquivos.length >= 2, '/downloads.json lista os 2 arquivos');
    ok(listaArquivos.arquivos.every((item) => item.url && item.bytes > 0 && /^[a-f0-9]{64}$/.test(item.sha256)), 'cada arquivo tem url, tamanho e SHA-256');
  }

  for (const [atalho, pagina] of Object.entries({ about: 'sobre.html', contact: 'contato.html', terms: 'termos.html', privacy: 'privacidade.html' })) {
    const res = await get(`${base}/${atalho}`);
    ok(res.status === 200, `/${atalho} responde 200 (mesma página de ${pagina})`);
    ok(home.body.includes(`href="/${atalho}"`), 'página inicial aponta para /' + atalho);
  }

  for (const pagina of ['sobre.html', 'contato.html', 'termos.html', 'privacidade.html']) {
    const res = await get(`${base}/${pagina}`);
    ok(res.status === 200, pagina + ' responde 200');
  }

  // Páginas de requisitos, comparação, changelog, autor, guias e versão em inglês.
  const PAGINAS_NOVAS = {
    '/guides': 'Guias do app',
    '/requirements': 'Requisitos para rodar o app',
    '/comparison': 'Quatro abas ou o app',
    '/changelog': 'Versões publicadas',
    '/author': 'Quem faz o projeto',
    '/guide/four-accounts': 'Quatro contas em uma janela',
    '/guide/xp-per-hour': 'XP por hora e ouro',
    '/guide/live-bonus': 'Bônus de live',
    '/guide/install': 'Instalação e conferência',
    '/guide/read-only': 'O que o app lê',
    '/en/': 'PokeIdle.io and Poke Idle World in one window',
    '/first-access': 'O guia de primeiro acesso',
    '/faq': 'Perguntas frequentes',
    '/verify': 'Conferir o arquivo baixado',
    '/en/first-access': 'The first access guide',
    '/en/faq': 'Frequently asked questions',
    '/en/verify': 'Check the downloaded file',
    '/es/primer-acceso': 'La guía de primer acceso',
    '/es/preguntas': 'Preguntas frecuentes',
    '/es/verificar': 'Comprobar el archivo descargado',
  };
  for (const [atalho, texto] of Object.entries(PAGINAS_NOVAS)) {
    const res = await get(base + atalho);
    ok(res.status === 200 && res.body.includes(texto), atalho + ' responde 200 com o texto da página');
  }

  // Página de guia precisa ter dados estruturados HowTo com passos.
  const guia = await get(base + '/guide/install');
  const blocoGuia = (guia.body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || '{}';
  let dadosGuia = null;
  try { dadosGuia = JSON.parse(blocoGuia) } catch (erro) { ok(false, 'o guia tem JSON-LD válido') }
  ok(Boolean(dadosGuia && dadosGuia['@type'] === 'HowTo' && (dadosGuia.step || []).length >= 3), 'o guia de instalação tem HowTo com passos');

  // Páginas de Sobre e Contato em Markdown, e a negociação por Accept.
  for (const md of ['/sobre.md', '/contato.md']) {
    const res = await get(base + md);
    ok(res.status === 200 && res.type.includes('text/markdown'), md + ' responde como Markdown');
  }
  const sobreMd = await get(base + '/about', { Accept: 'text/markdown' });
  ok(sobreMd.type.includes('text/markdown') && /^# Sobre o projeto/.test(sobreMd.body.trim()), '/about com só text/markdown recebe /sobre.md');
  const contatoHtml = await get(base + '/contact', { Accept: 'text/html' });
  ok(contatoHtml.type.includes('text/html'), '/contact com text/html continua HTML');

  // Formulário de download com os atributos de ferramenta para agentes.
  ok(/toolname="baixar_poke_idle_manager"/.test(home.body) && /tooldescription=/.test(home.body), 'a página inicial tem formulário com toolname e tooldescription');

  // Sitemap com lastmod real em todas as entradas.
  const mapa = await get(base + '/sitemap.xml');
  ok(mapa.status === 200, '/sitemap.xml responde 200');
  const lastmods = [...mapa.body.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  ok(lastmods.length >= 10 && lastmods.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)), 'sitemap.xml tem lastmod em todas as ' + lastmods.length + ' entradas');
  ok(/\/guia-instalacao\.html/.test(mapa.body) && /\/en\//.test(mapa.body), 'sitemap.xml lista os guias e a versão em inglês');

  // Os atalhos em inglês precisam chegar na mesma página.
  ok((await get(base + '/about')).body.includes('Sobre o projeto'), '/about entrega a página Sobre');
  ok((await get(base + '/contact')).body.includes('Contato'), '/contact entrega a página Contato');

  const llms = await get(base + '/llms.txt');
  ok(llms.status === 200, '/llms.txt responde 200');
  ok(llms.type.includes('text/plain'), '/llms.txt é text/plain');

  const md = await get(base + '/index.md');
  ok(md.status === 200 && md.type.includes('text/markdown'), '/index.md responde como Markdown');

  const homeHtml = await get(base + '/', { Accept: 'text/markdown, text/html;q=0.9' });
  ok(homeHtml.type.includes('text/html'), 'navegador recebe HTML mesmo aceitando Markdown');
  ok(/index\.md/.test(homeHtml.body), 'a página inicial aponta para /index.md');

  const homeMd = await get(base + '/', { Accept: 'text/markdown' });
  ok(homeMd.type.includes('text/markdown'), 'pedido só com text/markdown recebe Markdown');
  ok(/^# Poke Idle Manager/.test(homeMd.body.trim()), 'o Markdown da página inicial começa com o título');

  const raiz = await get(base + '/');
  ok(/<\/llms\.txt>/.test(raiz.link), 'página inicial tem cabeçalho Link para /llms.txt');

  ok(/document\.modelContext/.test(home.body) && /registerTool\(/.test(home.body), 'página inicial registra ferramentas WebMCP em document.modelContext');

  const card = await get(base + '/.well-known/mcp/server-card.json');
  ok(card.status === 200, '/.well-known/mcp/server-card.json responde 200');

  // Servidor MCP de verdade: cartão, catálogo do domínio e JSON-RPC ao vivo.
  const cartao = await get(base + '/mcp/server-card');
  ok(cartao.status === 200, '/mcp/server-card responde 200');
  let ficha = null;
  try {
    ficha = JSON.parse(cartao.body);
    ok(true, 'cartão do servidor é JSON válido');
  } catch (erro) {
    ok(false, 'cartão do servidor é JSON válido (' + erro.message + ')');
  }
  if (ficha) {
    ok(ficha.name === 'com.pokeidlemanager/manager', 'cartão tem nome no formato namespace/servidor');
    ok(Boolean(ficha.$schema && ficha.version && ficha.description), 'cartão tem $schema, version e description');
    const remoto = (ficha.remotes || [])[0] || {};
    ok(remoto.type === 'streamable-http' && /\/mcp$/.test(remoto.url || ''), 'cartão aponta para o endpoint /mcp');
    ok(Boolean(ficha.capabilities && ficha.capabilities.tools), 'cartão declara as capacidades do servidor');
    ok(Boolean(ficha.transport && /\/mcp$/.test(ficha.transport.endpoint || '')), 'cartão declara o transporte e o endereço');
  }

  const catalogo = await get(base + '/.well-known/ai-catalog.json');
  ok(catalogo.status === 200 && /mcp-server-card/.test(catalogo.body), '/.well-known/ai-catalog.json aponta para o cartão');

  const rpc = async (corpo, extra = {}) => {
    const res = await fetch(base + '/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...extra },
      body: JSON.stringify(corpo),
    });
    return { status: res.status, body: await res.text() };
  };

  const descoberta = await rpc({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } });
  let achados = null;
  try {
    achados = JSON.parse(descoberta.body).result;
  } catch (erro) {
    ok(false, 'server/discover devolve JSON (' + descoberta.body.slice(0, 120) + ')');
  }
  ok(Boolean(achados && (achados.supportedVersions || []).includes('2026-07-28')), 'server/discover lista a versão 2026-07-28');

  const inicio = await rpc({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1.0.0' } } });
  ok(inicio.status === 200 && /protocolVersion/.test(inicio.body), 'initialize responde com a versão do protocolo');

  const lista = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
  let ferramentas = [];
  try {
    ferramentas = JSON.parse(lista.body).result.tools || [];
  } catch (erro) {
    ok(false, 'tools/list devolve JSON (' + lista.body.slice(0, 120) + ')');
  }
  ok(ferramentas.length >= 4, 'tools/list devolve as ferramentas (' + ferramentas.length + ')');
  ok(ferramentas.every((f) => f.annotations && f.annotations.readOnlyHint === true), 'todas as ferramentas são de leitura');

  const chamada = await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'pim_paginas_do_site', arguments: {} } });
  ok(/pokeidlemanager\.com/.test(chamada.body) && /twitch\.tv\/charles_zarde/.test(chamada.body), 'tools/call devolve as páginas e o perfil do criador');

  console.log(falhas ? `\n${falhas} item(ns) faltando.` : '\nTodos os itens passaram.');
  process.exit(falhas ? 1 : 0);
}

main().catch((erro) => {
  console.error(erro.message);
  process.exit(1);
});
