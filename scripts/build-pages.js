// Gera as páginas novas do site e o sitemap.xml com a data real de cada arquivo.
//
// Uso: node scripts/build-pages.js
//
// Páginas geradas (arquivo -> atalho em inglês):
//   guias.html        /guides              índice dos guias
//   requisitos.html   /requirements        o que o Windows precisa
//   comparacao.html   /comparison          app x quatro abas; instalador x portátil
//   changelog.html    /changelog           versões publicadas
//   autor.html        /author              quem faz o projeto
//   guia-4-contas.html       /guide/four-accounts
//   guia-xp.html             /guide/xp-per-hour
//   guia-bonus-live.html     /guide/live-bonus
//   guia-instalacao.html     /guide/install
//   guia-seguranca.html      /guide/read-only
//
// Depois de rodar: node scripts/serve-web.js
const fs = require('node:fs');
const path = require('node:path');

const webDir = path.resolve(__dirname, '..', 'web');
const SITE = 'https://pokeidlemanager.com';
const { blocoNovidades } = require('./novidades');

// Tamanho e SHA-256 dos instaladores vem do downloads.json, para o site nunca
// mostrar os dados de outra versao.
const downloads = JSON.parse(fs.readFileSync(path.join(webDir, 'downloads.json'), 'utf8'));
// A data das paginas e a data do downloads.json (a ultima atualizacao real).
const HOJE = /^\d{4}-\d{2}-\d{2}$/.test(String(downloads.atualizadoEm || ''))
  ? String(downloads.atualizadoEm)
  : '2027-01-01';
const VERSAO = String(downloads.versao || '');
function instalador(edicao) {
  const item = (downloads.arquivos || []).find((a) => a.tipo === 'instalador' && a.edicao === edicao);
  if (!item) throw new Error('falta o instalador de ' + edicao + ' em web/downloads.json');
  const bytes = String(item.bytes);
  const mb = (item.bytes / 1048576).toFixed(1);
  return {
    nome: item.nome,
    rel: '/downloads/' + item.nome,
    url: item.url,
    sha256: item.sha256,
    mb,
    mbPt: mb.replace('.', ','),
    bytes: bytes.replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
    bytesEn: bytes.replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  };
}
function portatil(edicao) {
  const item = (downloads.arquivos || []).find((a) => a.tipo === 'portatil' && a.edicao === edicao);
  if (!item) throw new Error('falta o portatil de ' + edicao + ' em web/downloads.json');
  return { nome: item.nome, rel: '/downloads/' + item.nome, url: item.url };
}
const SETUP_MULTI = instalador('Multi');
const SETUP_PIW = instalador('PIW');
const SETUP_PIO = instalador('PI.IO');
const PORT_MULTI = portatil('Multi');
const PORT_PIW = portatil('PIW');
const PORT_PIO = portatil('PI.IO');

// Data longa a partir de HOJE, para o aviso "Última atualização" de cada idioma.
const MESES = {
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
};
function dataLonga(idioma) {
  const [ano, mes, dia] = HOJE.split('-').map(Number);
  if (idioma === 'en') return `${dia} ${MESES.en[mes - 1]} ${ano}`;
  return `${dia} de ${MESES[idioma][mes - 1]} de ${ano}`;
}
const TWITCH = 'https://www.twitch.tv/charles_zarde';
const REPO = 'https://github.com/alexandrecs89/poke-idle-manager';
const EMAIL = 'contato@pokeidlemanager.com';

const MENU = [
  ['/', 'Início'],
  ['/guides', 'Guias'],
  ['/requirements', 'Requisitos'],
  ['/comparison', 'Comparação'],
  ['/changelog', 'Changelog'],
  ['/about', 'Sobre'],
  ['/contact', 'Contato'],
];

const RODAPE = [
  ['/guides', 'Guias'],
  ['/requirements', 'Requisitos'],
  ['/comparison', 'Comparação'],
  ['/changelog', 'Changelog'],
  ['/author', 'Autor'],
  ['/what-it-reads', 'O que o app lê'],
  ['/first-access', 'Primeiro acesso'],
  ['/faq', 'Perguntas'],
  ['/verify', 'Conferir arquivo'],
  ['/about', 'Sobre'],
  ['/contact', 'Contato'],
  ['/terms', 'Termos'],
  ['/privacy', 'Privacidade'],
  ['/en/', 'English'],
  ['/es/', 'Español'],
];

const CSS = `
      :root { --bg:#0f141a; --panel:#161d26; --line:#26313d; --text:#e6edf3; --muted:#8b9bab; --accent:#f2c94c; --red:#e04b4b; --green:#3fb950; }
      * { box-sizing: border-box; }
      body { margin:0; background:var(--bg); color:var(--text); font:15px/1.65 "Segoe UI", system-ui, sans-serif; }
      .wrap { width: min(760px, 92vw); margin: 0 auto; }
      header { border-bottom: 1px solid var(--line); }
      .bar { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:14px 0; }
      .brand { display:flex; align-items:center; gap:10px; text-decoration:none; color:inherit; }
      .ball { width:24px; height:24px; border-radius:50%; background:linear-gradient(180deg,var(--red) 0 50%,#f4f6f8 50% 100%); border:2px solid #0c1015; box-shadow: inset 0 0 0 3px #f4f6f8; flex:none; }
      .brand strong { font-size:15px; }
      a { color: var(--accent); }
      nav { display:flex; gap:12px; flex-wrap:wrap; }
      nav a { font-size:13px; text-decoration:none; }
      main { padding: 34px 0 48px; }
      h1 { font-size: 27px; margin: 0 0 6px; }
      h2 { font-size: 17px; margin: 28px 0 6px; }
      h3 { font-size: 15px; margin: 18px 0 4px; }
      p, li { color: var(--muted); font-size: 14px; }
      ul, ol { padding-left: 20px; }
      li { margin-bottom: 6px; }
      code { font: 12px/1.4 ui-monospace, Consolas, monospace; background:#0b1015; border:1px solid var(--line); border-radius:5px; padding:1px 5px; overflow-wrap:anywhere; }
      .date { font-size: 12px; color: var(--muted); margin: 0 0 18px; }
      .kicker { font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:var(--accent); margin:0 0 8px; }
      .box { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; margin: 14px 0 0; }
      .box p { margin: 0; }
      .cta { display:inline-block; margin: 10px 8px 0 0; padding: 10px 16px; border:1px solid var(--accent); border-radius:8px; background:var(--accent); color:#1a1204; font-weight:600; font-size:14px; text-decoration:none; }
      .cta.ghost { background:transparent; color:var(--text); border-color:var(--line); }
      table { width:100%; border-collapse: collapse; margin: 12px 0 0; font-size: 13px; }
      th, td { border:1px solid var(--line); padding: 8px 10px; text-align: left; vertical-align: top; color: var(--muted); }
      th { color: var(--text); background:#121820; font-weight:600; }
      td b, th b { color: var(--text); }
      .sim { color: var(--green); font-weight:600; }
      .nao { color: var(--red); font-weight:600; }
      .cards { display:grid; gap:12px; grid-template-columns: repeat(auto-fit, minmax(220px,1fr)); margin-top:14px; }
      .card { display:flex; flex-direction:column; gap:6px; padding:16px; border:1px solid var(--line); border-radius:10px; background:var(--panel); text-decoration:none; }
      .card:hover { border-color: var(--accent); }
      .card b { color: var(--text); font-size:14px; }
      .card span { color: var(--muted); font-size:13px; }
      footer { border-top:1px solid var(--line); padding: 20px 0 40px; font-size: 12px; color: var(--muted); }
      footer nav a { margin: 0 12px 0 0; }
      @media (max-width: 520px) { h1 { font-size: 22px; } .bar { flex-wrap: wrap; } }
`;

// Páginas que também existem em inglês, e o endereço de cada uma.
const PARES_EN = {
  'index.html': '/en/',
  'guias.html': '/en/guides',
  'requisitos.html': '/en/requirements',
  'comparacao.html': '/en/comparison',
  'changelog.html': '/en/changelog',
  'guia-instalacao.html': '/en/guide/install',
  'guia-seguranca.html': '/en/guide/read-only',
  'guia-4-contas.html': '/en/guide/four-accounts',
  'guia-xp.html': '/en/guide/xp-per-hour',
  'guia-bonus-live.html': '/en/guide/live-bonus',
  'primeiro-acesso.html': '/en/first-access',
  'perguntas.html': '/en/faq',
  'conferir.html': '/en/verify',
};

const PARES_ES = {
  'index.html': '/es/',
  'guias.html': '/es/guias',
  'requisitos.html': '/es/requisitos',
  'comparacao.html': '/es/comparacion',
  'changelog.html': '/es/changelog',
  'guia-instalacao.html': '/es/guia/instalacion',
  'guia-seguranca.html': '/es/guia/solo-lectura',
  'guia-4-contas.html': '/es/guia/cuatro-cuentas',
  'guia-xp.html': '/es/guia/xp-por-hora',
  'guia-bonus-live.html': '/es/guia/bono-directo',
  'primeiro-acesso.html': '/es/primer-acceso',
  'perguntas.html': '/es/preguntas',
  'conferir.html': '/es/verificar',
};

function layout(p) {
  const canonical = `${SITE}/${p.arquivo}`;
  const idioma = p.idioma || 'pt-BR';
  const parEn = PARES_EN[p.arquivo];
  const parEs = PARES_ES[p.arquivo];
  const alternativas = parEn
    ? `\n    <link rel="alternate" hreflang="pt-BR" href="${canonical}" />\n    <link rel="alternate" hreflang="en" href="${SITE}${parEn}" />\n    <link rel="alternate" hreflang="es" href="${SITE}${parEs}" />\n    <link rel="alternate" hreflang="x-default" href="${canonical}" />`
    : '';
  return `<!doctype html>
<html lang="${idioma}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${p.titulo}</title>
    <meta name="description" content="${p.descricao}" />
    <link rel="canonical" href="${canonical}" />${alternativas}
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" href="/favicon.png" type="image/png" sizes="512x512" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="theme-color" content="#0f141a" />
    <meta name="robots" content="index, follow" />
    <meta property="og:type" content="${p.tipo || 'article'}" />
    <meta property="og:site_name" content="Poke Idle Manager" />
    <meta property="og:title" content="${p.ogTitulo || p.titulo}" />
    <meta property="og:description" content="${p.descricao}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SITE}/og-image.png" />
    <script type="application/ld+json">
${JSON.stringify(p.jsonld, null, 2)}
    </script>
    <style>${CSS}    </style>
    <link rel="stylesheet" href="/estilo.css?v=7" />
    <script src="/tema.js?v=3" defer></script>
    <script src="/cliques.js" defer></script>
  </head>
  <body>
    <header>
      <div class="wrap bar">
        <a class="brand" href="/"><span class="ball"></span><strong>Poke Idle Manager</strong></a>
        <nav>
${MENU.map(([url, nome]) => `          <a href="${url}">${nome}</a>`).join('\n')}
        </nav>
      </div>
    </header>

    <main class="wrap">
      <p class="kicker">${p.kicker}</p>
      <h1>${p.h1}</h1>
      <p class="date">Última atualização: ${dataLonga('pt')}</p>
${p.corpo}
${p.arquivo === 'en/index.html' ? blocoNovidades('en', webDir) : p.arquivo === 'es/index.html' ? blocoNovidades('es', webDir) : ''}
    </main>

    <footer>
      <div class="wrap">
        Poke Idle Manager é um painel independente. Não é afiliado aos criadores do Poke Idle World.
        <nav style="margin-top:8px">
${RODAPE.map(([url, nome]) => `          <a href="${url}">${nome}</a>`).join('\n')}
        </nav>
      </div>
    </footer>
  </body>
</html>
`;
}

// Dados estruturados comuns às páginas de conteúdo.
function organizacao() {
  return {
    '@type': 'Organization',
    '@id': `${SITE}/#organizacao`,
    name: 'Poke Idle Manager',
    url: `${SITE}/`,
  };
}

function artigo(p) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${SITE}/${p.arquivo}#artigo`,
    headline: p.h1,
    description: p.descricao,
    inLanguage: 'pt-BR',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntityOfPage: `${SITE}/${p.arquivo}`,
    author: { '@type': 'Person', name: 'charles_zarde', url: TWITCH },
    publisher: organizacao(),
    image: `${SITE}/og-image.png`,
  };
}

function comoFazer(p) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${SITE}/${p.arquivo}#passos`,
    name: p.h1,
    description: p.descricao,
    inLanguage: 'pt-BR',
    totalTime: p.tempo || 'PT5M',
    step: p.passos.map((passo, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: passo.titulo,
      text: passo.texto,
    })),
  };
}

function listaPassos(passos) {
  return `
        <ol class="steps">
${passos.map((p) => `          <li><b>${p.titulo}</b>${p.texto}</li>`).join('\n')}
        </ol>`;
}

const PAGINAS = [];

// ---------------------------------------------------------------- guias
PAGINAS.push({
  arquivo: 'guias.html',
  titulo: 'Guias do Poke Idle Manager — Poke Idle World em uma janela',
  descricao:
    'Cinco guias curtos do Poke Idle Manager: até 4 contas, XP por hora, bônus de live, instalação e o que o app lê do jogo.',
  kicker: 'Guias',
  h1: 'Guias do app',
  tipo: 'website',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${SITE}/guias.html#pagina`,
    name: 'Guias do Poke Idle Manager',
    inLanguage: 'pt-BR',
    datePublished: HOJE,
    dateModified: HOJE,
    publisher: organizacao(),
  },
  corpo: `
      <p>
        Cinco textos curtos. Cada um trata de uma parte do app. Não há dado inventado:
        tudo o que está aqui também aparece na página inicial.
      </p>

      <div class="cards">
        <a class="card" href="/guide/four-accounts"><b>Até 4 contas em uma janela</b><span>Como abrir, nomear e alternar entre as contas.</span></a>
        <a class="card" href="/guide/xp-per-hour"><b>XP por hora e ouro</b><span>O que cada número do cartão mostra e o que é o histórico de 24 h.</span></a>
        <a class="card" href="/guide/live-bonus"><b>Bônus de live</b><span>As 5 lives, os 2 destaques e os 35% ou 25%.</span></a>
        <a class="card" href="/guide/install"><b>Instalação e conferência</b><span>Instalador ${VERSAO}, aviso do Windows e SHA-256.</span></a>
        <a class="card" href="/guide/read-only"><b>O que o app lê</b><span>Leitura só, sem clique, sem senha guardada e sem aposta.</span></a>
      </div>

      <h2>Antes de começar</h2>
      <p>
        Você precisa de uma conta em PokeIdle.io ou no Poke Idle World e de um Windows 10 ou 11 de 64 bits.
        Veja a <a href="/requirements">página de requisitos</a>.
      </p>
      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
      </p>
`,
});

// ------------------------------------------------------------- requisitos
PAGINAS.push({
  arquivo: 'requisitos.html',
  titulo: 'Requisitos — Poke Idle Manager',
  descricao:
    `O que o Poke Idle Manager precisa para rodar: Windows 10 ou 11 de 64 bits, conexão com a internet, uma conta no jogo e ${SETUP_MULTI.mbPt} MB de arquivo.`,
  kicker: 'Requisitos',
  h1: 'Requisitos para rodar o app',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${SITE}/requisitos.html#artigo`,
    headline: 'Requisitos para rodar o Poke Idle Manager',
    description: 'Sistema, espaço, conexão e conta necessários para usar o app.',
    inLanguage: 'pt-BR',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntityOfPage: `${SITE}/requisitos.html`,
    author: { '@type': 'Person', name: 'charles_zarde', url: TWITCH },
    publisher: organizacao(),
  },
  corpo: `
      <p>O app é grátis e só roda no Windows. A lista abaixo mostra o que ele precisa.</p>

      <table>
        <thead>
          <tr><th>Item</th><th>Precisa?</th><th>Detalhe</th></tr>
        </thead>
        <tbody>
          <tr><td><b>Windows 10 ou 11</b></td><td class="sim">Sim</td><td>Versão de 64 bits.</td></tr>
          <tr><td><b>Conexão com a internet</b></td><td class="sim">Sim</td><td>O jogo roda no navegador. Sem internet, a conta não carrega.</td></tr>
          <tr><td><b>Conta em PokeIdle.io ou Poke Idle World</b></td><td class="sim">Sim</td><td>O app não cria conta. A conta é criada no site do jogo.</td></tr>
          <tr><td><b>${SETUP_MULTI.mbPt} MB livres</b></td><td class="sim">Sim</td><td>É o tamanho do instalador.</td></tr>
          <tr><td><b>Cadastro no site do app</b></td><td class="sim">Opcional</td><td>O cadastro é opcional, no app. Pede e-mail e senha; o site guarda o hash da senha.</td></tr>
          <tr><td><b>Pagamento ou cartão</b></td><td class="nao">Não</td><td>O app é grátis.</td></tr>
          <tr><td><b>macOS, Linux, Android ou iPhone</b></td><td class="nao">Não</td><td>Esta versão é só para Windows.</td></tr>
          <tr><td><b>Programa extra ou biblioteca</b></td><td class="nao">Não</td><td>O instalador já traz tudo o que o app usa.</td></tr>
        </tbody>
      </table>

      <h2>Contas</h2>
      <p>
        O app mostra até 4 contas por jogo. Cada conta tem a sua sessão do jogo separada.
      </p>

      <h2>Espaço em disco</h2>
      <p>
        O instalador tem ${SETUP_MULTI.mbPt} MB. As três edições (Multi, PIW e PI.IO) têm o mesmo tamanho.
      </p>

      <h2>Primeira vez</h2>
      <p>
        O Windows SmartScreen pode avisar na primeira execução, porque o app ainda não tem
        assinatura digital paga. O passo a passo está no
        <a href="/guide/install">guia de instalação</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
      </p>
`,
});

// ------------------------------------------------------------- comparação
PAGINAS.push({
  arquivo: 'comparacao.html',
  titulo: 'Comparação — app contra quatro abas do navegador',
    descricao: 'Diferenças entre abrir quatro abas do jogo e usar o Poke Idle Manager. Também as diferenças entre as três edições: Multi, PIW e PI.IO.',
  kicker: 'Comparação',
  h1: 'Quatro abas ou o app',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${SITE}/comparacao.html#artigo`,
    headline: 'Quatro abas do navegador ou o Poke Idle Manager',
    description: 'Comparação entre abrir quatro abas do jogo e usar o app. E entre as três edições: Multi, PIW e PI.IO.',
    inLanguage: 'pt-BR',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntityOfPage: `${SITE}/comparacao.html`,
    author: { '@type': 'Person', name: 'charles_zarde', url: TWITCH },
    publisher: organizacao(),
  },
  corpo: `
      <p>
        Esta página compara dois jeitos de ver as suas contas. Os dois usam a sua conta do
        jogo. Nenhum dos dois clica no jogo por você.
      </p>

      <table>
        <thead>
          <tr><th>Item</th><th>Quatro abas</th><th>Poke Idle Manager</th></tr>
        </thead>
        <tbody>
          <tr><td><b>Janelas na tela</b></td><td>Quatro abas ou quatro janelas</td><td>Uma janela com as contas lado a lado</td></tr>
          <tr><td><b>XP por hora</b></td><td>Uma aba por vez</td><td>Nas quatro contas ao mesmo tempo</td></tr>
          <tr><td><b>Histórico de 24 h</b></td><td>Não tem</td><td>Gráfico por conta</td></tr>
          <tr><td><b>Aviso de item acabando</b></td><td>Não tem</td><td>Avisa antes de o farm parar</td></tr>
          <tr><td><b>Aviso de queda</b></td><td>Você percebe ao olhar</td><td>Avisa e tenta voltar</td></tr>
          <tr><td><b>Bônus de live</b></td><td>Você confere conta por conta</td><td>Mostra o bônus de cada conta</td></tr>
          <tr><td><b>Clique no jogo</b></td><td class="nao">Não</td><td class="nao">Não</td></tr>
          <tr><td><b>Senha guardada</b></td><td class="nao">Não</td><td class="nao">Não</td></tr>
          <tr><td><b>Limite de contas</b></td><td>4 por jogo, pelas regras do jogo</td><td>4 por jogo, pelas regras do jogo</td></tr>
        </tbody>
      </table>

      <h2>As três edições</h2>
      <table>
        <thead>
          <tr><th>Item</th><th>Multi (principal)</th><th>PIW</th><th>PI.IO</th></tr>
        </thead>
        <tbody>
          <tr><td><b>Jogos</b></td><td>PokeIdle.io e Poke Idle World</td><td>Só Poke Idle World</td><td>Só PokeIdle.io</td></tr>
          <tr><td><b>Dados da versão antiga</b></td><td class="nao">Não</td><td class="sim">Sim</td><td class="nao">Não</td></tr>
          <tr><td><b>Tamanho</b></td><td>${SETUP_MULTI.mbPt} MB</td><td>${SETUP_MULTI.mbPt} MB</td><td>${SETUP_MULTI.mbPt} MB</td></tr>
          <tr><td><b>Preço</b></td><td>Zero</td><td>Zero</td><td>Zero</td></tr>
        </tbody>
      </table>

      <p>
        Os três instaladores têm SHA-256 publicado. Veja como conferir no
        <a href="/guide/install">guia de instalação</a>.
      </p>
`,
});

// -------------------------------------------------------------- changelog
PAGINAS.push({
  arquivo: 'changelog.html',
  titulo: 'Changelog — versões do Poke Idle Manager',
  descricao: 'Versões publicadas do Poke Idle Manager, com data e o que mudou em cada uma.',
  kicker: 'Changelog',
  h1: 'Versões publicadas',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${SITE}/changelog.html#artigo`,
    headline: 'Versões publicadas do Poke Idle Manager',
    description: 'Histórico de versões do app, com data e mudanças.',
    inLanguage: 'pt-BR',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntityOfPage: `${SITE}/changelog.html`,
    author: { '@type': 'Person', name: 'charles_zarde', url: TWITCH },
    publisher: organizacao(),
  },
  corpo: `
      <p>Esta lista começa na primeira versão pública. Nada é anunciado antes de estar no ar.</p>

      <h2>0.3.1 — 1 de janeiro de 2027</h2>
      <ul>
        <li>Resumo diário: o nome da conta fica em uma linha e o detalhe (quedas, voltas, recargas, logins e médias) vai para a linha de baixo quando não cabe ao lado. Antes o nome era espremido letra por letra e o texto passava da largura do painel. O mesmo ajuste vale para o histórico de resumos e para o resumo "Enquanto você estava fora".</li>
      </ul>

      <h2>0.3.0 — 26 de dezembro de 2026</h2>
      <ul>
        <li>Produção parada: com a conta rodando, se o ouro/h e o XP/h ficarem zerados ou muito abaixo da média recente por 5 minutos, o cartão mostra o selo "Produção parada" e o painel e o Discord avisam uma vez, com os valores e a média. O aviso some quando a produção volta ao normal.</li>
        <li>Resumo diário: uma vez por dia, o painel mostra um resumo das últimas 24 h (quedas, voltas, recargas, logins, contas sem login e médias de ouro/h e XP/h) e, com webhook configurado, envia o mesmo texto ao Discord.</li>
        <li>Histórico de resumos: o painel guarda os últimos 7 resumos diários só com contadores e médias, sem nomes de contas, e compara o dia mais novo com o dia anterior e com a média dos dias anteriores.</li>
      </ul>

      <h2>0.2.9 — 25 de dezembro de 2026</h2>
      <ul>
        <li>Poke Idle World: ajuste interno no login com Google. O app só acompanha a janela do login Google nas contas do World, e ela continua presa ao domínio de login do Google e ao jogo. O uso do app não muda.</li>
      </ul>

      <h2>0.2.8 — 25 de dezembro de 2026</h2>
      <ul>
        <li>Poke Idle World: o botão "Entrar com Google" volta a funcionar. O app agora permite o popup do Google Identity Services, preso só ao domínio de login do Google, e abre a janela do jogo sem o Electron no user agent.</li>
      </ul>

      <h2>0.2.7 — 25 de dezembro de 2026</h2>
      <ul>
        <li>Poke Idle World: contas com a sessão salva vencida não ficam mais presas na mensagem "Sessão inválida ou expirada." O app descarta a cópia vencida e abre o login do jogo.</li>
        <li>Poke Idle World: quando o jogo recusa a sessão salva, o app limpa os tokens da página e recarrega o jogo para mostrar o login.</li>
      </ul>

      <h2>0.2.6 — 23 de dezembro de 2026</h2>
      <ul>
        <li>Consentimento do Mellowtel: o pedido de consentimento e o identificador agora ficam na pasta de dados de cada edição. Antes ficavam na pasta antiga compartilhada por Multi, PIW e PI.IO.</li>
        <li>Ícone próprio de volta na janela, na barra de tarefas e na bandeja do app instalado. Antes o programa instalado aparecia com o ícone padrão do Electron.</li>
        <li>Cada instalação recebe um ID aleatório anônimo, guardado só no computador do usuário. Ele junta as contagens diárias da mesma instalação para o painel do site mostrar usuários únicos e dias de uso, sem nome, e-mail, IP ou conta do jogo.</li>
        <li>Cartões do Pokeidle.io: cada conta tem o seu próprio vínculo e login na Twitch, porque o bônus do jogo é por conta. Contas sem vínculo mostram só uma linha compacta com o botão "Entrar na Twitch".</li>
        <li>Painel de avisos: os avisos mais recentes ficam no topo e os antigos descem quando chega um novo.</li>
        <li>Barra superior: um banner "Entre no nosso Discord" fica à esquerda, com o mesmo tamanho da área do apoio, e abre o Discord do projeto.</li>
      </ul>

      <h2>0.2.5 — 23 de dezembro de 2026</h2>
      <ul>
        <li>Diálogos nativos do Mellowtel: o título agora mostra o nome do app, não o nome interno.</li>
        <li>A versão atual aparece na barra de título da janela, ao lado do nome do app.</li>
      </ul>

      <h2>0.2.4 — 23 de dezembro de 2026</h2>
      <ul>
        <li>Barra lateral reorganizada: o seletor de jogos vem primeiro, logo abaixo ficam as contas e depois as demais opções.</li>
      </ul>

      <h2>0.2.3 — 22 de dezembro de 2026</h2>
      <ul>
        <li>Primeira abertura: o app mostra o pedido de consentimento do Mellowtel antes de ligar o apoio. Nada é compartilhado sem aceitar, e o SDK só inicia depois do aceite.</li>
        <li>Seção "Apoio" no painel: switch do apoio, explicação do Mellowtel, links para Termos e Privacidade e o botão "Gerenciar consentimento" para ligar ou desligar o compartilhamento quando quiser.</li>
      </ul>

      <h2>0.2.2 — 20 de dezembro de 2026</h2>
      <ul>
        <li>Contas do Poke Idle World abrem direto no jogo: o endereço do World voltou para /play?ref=QS84C9H.</li>
      </ul>

      <h2>0.2.1 — 20 de dezembro de 2026</h2>
      <ul>
        <li>Menos uso de CPU: leitura do HUD a cada 4 s, leitores mais leves e cartões que só redesenham quando os dados mudam.</li>
        <li>Verificação de saúde: tela travada ou parada recarrega sozinha, com espera crescente e limite de recargas por conta.</li>
        <li>Versões portáteis 0.2.1 das três edições publicadas junto com os instaladores.</li>
      </ul>

      <h2>0.2.0 — 19 de dezembro de 2026</h2>
      <ul>
        <li>Três edições: Poke Idle Manager (Multi), para PokeIdle.io e Poke Idle World; PIW, só para Poke Idle World; e PI.IO, só para PokeIdle.io.</li>
        <li>Atualização automática em segundo plano, com download e botão "Reiniciar e atualizar".</li>
        <li>PIW mantém as contas e sessões da versão antiga.</li>
        <li>Até 4 contas por jogo, seis temas, histórico de 24 h com exportação CSV e backup das configurações.</li>
      </ul>

      <h2>0.1.13 — 17 de dezembro de 2026</h2>
      <ul>
        <li>Popup do "Saiba mais" corrigido: o texto aparece inteiro em todos os temas.</li>
        <li>O botão do apoio volta ao estado normal ao fechar o popup por link, redimensionar, minimizar ou perder o foco.</li>
        <li>Esc dentro do popup também fecha a caixa.</li>
      </ul>

      <h2>0.1.12 — 17 de dezembro de 2026</h2>
      <ul>
        <li>Topo em duas linhas, com o painel "Mais opções" para alertas, aparência, dados e ajuda.</li>
        <li>Sem a barra de menu do sistema. As ações ficam na própria interface e no botão Sair.</li>
        <li>O aviso do "Saiba mais" aparece sobre as contas, sem escondê-las.</li>
        <li>Topo corrigido nos temas Pokémon e Windows XP.</li>
        <li>Contador de lives correto e lives abrindo mais rápido.</li>
        <li>O app abre uma vez só, volta da bandeja e mostra o ícone da bandeja.</li>
        <li>Mapas com sufixo, como ancient_pupitar, mostram o Pokémon certo.</li>
      </ul>

      <h2>0.1.11 — 16 de dezembro de 2026</h2>
      <ul>
        <li>Electron atualizado para a versão 45.7.0, com correções de segurança e estabilidade.</li>
        <li>Envio de e-mails do site mais confiável, como recuperação de senha e relatos.</li>
        <li>O instalador não leva mais configurações internas do site.</li>
      </ul>

      <h2>0.1.10 — 15 de dezembro de 2026</h2>
      <ul>
        <li>Conta da plataforma opcional: cadastro, login, sair e apagar a conta no app.</li>
        <li>Quatro skins liberadas com a conta logada: Windows 95/98, Windows XP, Pokémon e Game Boy Color.</li>
        <li>Relatos de problemas enviados pelo próprio app.</li>
        <li>Limite de envios por tempo e aviso mais claro sobre o e-mail da conta da plataforma.</li>
      </ul>

      <h2>0.1.9 — 15 de dezembro de 2026</h2>
      <ul>
        <li>O app baixa o instalador da versão nova e abre a instalação com um clique.</li>
        <li>Histórico de 30 dias por conta, com botão para exportar em CSV.</li>
        <li>O cartão mostra o nível do personagem e o nível do Pokémon ativo, com a imagem da espécie base.</li>
        <li>Sessão, auto bônus, reconexão e mosaico de lives mais estáveis.</li>
        <li>Registro de erro no computador e importação de backup mais segura.</li>
      </ul>

      <h2>0.1.8 — 15 de dezembro de 2026</h2>
      <ul>
        <li>O app mostra cada anúncio só nos países marcados no painel do site. Quem está fora não vê o anúncio.</li>
        <li>Os textos de parceria do app seguem o padrão do site.</li>
      </ul>

      <h2>0.1.7 — 15 de dezembro de 2026</h2>
      <ul>
        <li>Botão de apoio no topo do app: liga e desliga o apoio via Mellowtel. O "Saiba mais" explica como funciona.</li>
        <li>O painel do site grava os parceiros e streamers de novo.</li>
        <li>GIF e imagem do painel no site com nomes genéricos de conta.</li>
      </ul>

      <h2>0.1.6 — 15 de dezembro de 2026</h2>
      <ul>
        <li>O app fala inglês: há um botão de idioma no cabeçalho. A escolha fica salva.</li>
        <li>Botão para relatar um problema por e-mail, com a versão e o sistema já escritos.</li>
        <li>Atalhos de teclado: 1 a 4 abrem a conta; G, D e U trocam o layout.</li>
      </ul>

      <h2>0.1.5 — 15 de dezembro de 2026</h2>
      <ul>
        <li>O app avisa quando existe versão nova, com um botão que abre o download.</li>
        <li>O aviso é conferido uma vez por dia e pode ser dispensado até a próxima versão.</li>
        <li>Gráfico de 24 h de XP em cada cartão de conta.</li>
        <li>O parceiro do topo troca a cada 1 minuto, não a cada leitura do estado.</li>
      </ul>

      <h2>0.1.4 — 14 de dezembro de 2026</h2>
      <ul>
        <li>O app lê parceiros e streamers parceiros do site. A lista muda pelo painel, sem atualizar o app.</li>
        <li>Campo de poções e bolas legível no tema claro.</li>
        <li>Caixas de marcar e passe de mouse seguem o tema.</li>
      </ul>

      <h2>0.1.3 — 14 de dezembro de 2026</h2>
      <ul>
        <li>O app ganhou o mesmo desenho do site: papel, tinta e duas cores de destaque.</li>
        <li>Tema claro e tema escuro no app e no site. A escolha fica salva.</li>
        <li>Capturas novas do painel, no tema claro.</li>
      </ul>

      <h2>0.1.2 — 14 de dezembro de 2026</h2>
      <ul>
        <li>Ícone novo do projeto, no app, no instalador e no site.</li>
        <li>Site com visual novo: papel, tinta e duas cores de destaque.</li>
        <li>Capturas reais do painel e um GIF curto mostrando as contas.</li>
      </ul>

      <h2>0.1.1 — 14 de dezembro de 2026</h2>
      <ul>
        <li>O app avisa quando existe versão nova. O aviso aparece no próprio app e leva para a página de download.</li>
        <li>O aviso lê o arquivo <a href="/latest.json">latest.json</a> do site.</li>
      </ul>

      <h2>0.1.0 — 14 de dezembro de 2026</h2>
      <p>Primeira versão pública, para Windows 10 e 11 de 64 bits.</p>
      <ul>
        <li>Até 4 contas do Poke Idle World em uma janela.</li>
        <li>XP por hora, ouro por hora, saldo e histórico de 24 h por conta.</li>
        <li>Visualização em grade, destaque ou conta única.</li>
        <li>Bônus de live e de cast por conta.</li>
        <li>Aviso de item acabando e aviso de queda de conta.</li>
        <li>Leitura só: o app não clica e não envia ação para o jogo.</li>
        <li>Instalador e versão portátil, com SHA-256 publicado.</li>
      </ul>

      <h2>Como conferir a versão</h2>
      <p>
        A versão está no nome do arquivo baixado e no cabeçalho do app. Os dados de cada
        arquivo estão em <a href="/downloads.json">/downloads.json</a>, em JSON.
      </p>

      <h2>Próximas versões</h2>
      <p>
        Não há data marcada. Quando uma versão nova sai, o item entra aqui no mesmo dia e o
        <a href="/sitemap.xml">sitemap</a> é atualizado.
      </p>
`,
});

// ------------------------------------------------------------------ autor
PAGINAS.push({
  arquivo: 'autor.html',
  titulo: 'Autor — quem faz o Poke Idle Manager',
  descricao:
    'O Poke Idle Manager é feito por charles_zarde, jogador de Poke Idle World que transmite na Twitch. Projeto independente, sem empresa por trás.',
  kicker: 'Autor',
  h1: 'Quem faz o projeto',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': `${SITE}/autor.html#pagina`,
    name: 'Autor do Poke Idle Manager',
    inLanguage: 'pt-BR',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntity: {
      '@type': 'Person',
      '@id': `${SITE}/#autor`,
      name: 'charles_zarde',
      url: TWITCH,
      sameAs: [TWITCH],
      description:
        'Jogador de Poke Idle World que faz e mantém o Poke Idle Manager, um painel grátis para Windows.',
      knowsLanguage: ['pt-BR', 'en'],
    },
    publisher: organizacao(),
  },
  corpo: `
      <p>
        O Poke Idle Manager é feito por uma pessoa: o jogador que transmite na Twitch como
        <a href="${TWITCH}" target="_blank" rel="noopener">charles_zarde</a>.
      </p>

      <h2>O que isso significa</h2>
      <ul>
        <li>Não há empresa, equipe nem suporte 24 h.</li>
        <li>Não há vínculo com os criadores do Poke Idle World.</li>
        <li>O app é grátis e o projeto se mantém com links de afiliado e apoio opcional.</li>
        <li>O contato é por e-mail: <a href="mailto:${EMAIL}">${EMAIL}</a>.</li>
      </ul>

      <h2>Por que o app só lê o jogo</h2>
      <p>
        O autor também joga. Por isso o app não clica, não captura e não faz nada no lugar do
        jogador: ele só organiza os números que o jogo já mostra. Toda ação no jogo é do
        jogador.
      </p>

      <h2>Código aberto</h2>
      <p>
        O código do app está público em
        <a href="${REPO}" target="_blank" rel="noopener">github.com/alexandrecs89/poke-idle-manager</a>,
        sob a licença GPL-3.0. Qualquer pessoa pode ler o código e conferir que o app só lê o jogo.
      </p>
      <p>
        O nome e o ícone do projeto não entram na licença. Quem alterar o código e distribuir
        precisa usar outro nome.
      </p>

      <h2>Onde acompanhar</h2>
      <p>
        Lives na Twitch: <a href="${TWITCH}" target="_blank" rel="noopener">twitch.tv/charles_zarde</a>.
        O projeto aparece no site <a href="/">pokeidlemanager.com</a>.
      </p>

      <h2>Aviso</h2>
      <p>
        O perfil da Twitch é o único perfil público do projeto. Não há telefone nem endereço
        comercial. Veja também a <a href="/about">página sobre o projeto</a>.
      </p>
`,
});

// ------------------------------------------------------ o que o app lê
const paginaLeitura = {
  arquivo: 'o-que-o-app-le.html',
  titulo: 'O que o app lê do jogo — Poke Idle Manager',
  descricao:
    'Lista exata do que o Poke Idle Manager lê do Poke Idle World: campos do HUD, quadros do WebSocket e o nome do personagem. O app não clica e não envia ação.',
  kicker: 'Leitura',
  h1: 'O que o app lê do jogo',
};
PAGINAS.push({
  ...paginaLeitura,
  jsonld: artigo(paginaLeitura),
  corpo: `
      <p>
        Esta página lista o que o app lê e de onde vem cada dado. A lista foi tirada do
        código do app: <code>src/reader.ts</code> e <code>src/main.ts</code>.
      </p>

      <h2>A regra</h2>
      <p>
        O app só lê. Ele não clica no jogo, não aperta tecla, não envia ação e não joga por
        ninguém. Toda ação no jogo é do jogador.
      </p>

      <h2>O que ele lê na tela do jogo</h2>
      <table>
        <thead><tr><th>Dado</th><th>De onde vem</th><th>Para que serve</th></tr></thead>
        <tbody>
          <tr><td><b>Ouro total</b></td><td>Texto visível do jogo: o elemento <code>.nsh-gold</code> ou um rótulo com "ouro", "gold", "moedas" ou "coins".</td><td>Cartão da conta.</td></tr>
          <tr><td><b>XP total</b></td><td>Só quando o jogo mostra o XP do treinador. O HUD normal não mostra.</td><td>Cartão da conta.</td></tr>
          <tr><td><b>Ouro por hora e XP por hora</b></td><td>Painel Hunt Analyzer do próprio jogo, ou o texto "X XP/h" e "$ X/h" que o jogo mostra.</td><td>Cartão e histórico de 24 h.</td></tr>
          <tr><td><b>Saldo e XP da sessão</b></td><td>Painel Hunt Analyzer.</td><td>Cartão da conta.</td></tr>
          <tr><td><b>Poções e bolas</b></td><td>Inventário aberto e painel Captura. Bola infinita não entra na conta.</td><td>Aviso de item acabando.</td></tr>
          <tr><td><b>Rótulos e valores</b></td><td>Atributos <code>aria-label</code>, <code>title</code> e <code>alt</code> dos elementos visíveis.</td><td>Achar o número certo quando o jogo muda o layout.</td></tr>
        </tbody>
      </table>

      <h2>O que ele lê da conexão do jogo</h2>
      <p>
        O jogo recebe o progresso pelo WebSocket. O app escuta os quadros que o jogo já
        recebe, pelo depurador do próprio Electron. Nada é enviado ao servidor do jogo.
      </p>
      <ul>
        <li>Ouro, XP, bolas e poções de cada conta.</li>
        <li>O que rendeu e o que custou nos últimos 15 minutos.</li>
        <li>Pokémon e mapa ativos, com o número da Pokédex.</li>
        <li>Bônus de live e de cast que o jogo mostra.</li>
      </ul>

      <h2>Duas leituras fora do jogo</h2>
      <ul>
        <li>
          <b>Nome do personagem:</b> o app lê o token que o próprio jogo guardou no navegador
          e pede o nome à API do jogo. É uma leitura. O app não guarda e-mail nem senha.
        </li>
        <li>
          <b>Catálogo de criaturas:</b> o app baixa o arquivo público
          <code>creatures.json</code> do site do jogo, para saber o preço de captura e o
          número da Pokédex.
        </li>
      </ul>

      <h2>O que o app não faz</h2>
      <ul>
        <li>Não clica, não aperta tecla e não envia ação para o jogo.</li>
        <li>Não guarda e-mail, senha ou dado de pagamento.</li>
        <li>Não cria conta, não vende item e não passa do limite de 4 contas.</li>
        <li>Não tem aposta, jogo de azar ou anúncio de aposta.</li>
      </ul>

      <h2>Como conferir</h2>
      <p>
        O código está público em
        <a href="${REPO}" target="_blank" rel="noopener">github.com/alexandrecs89/poke-idle-manager</a>,
        sob a licença GPL-3.0. A leitura da tela fica em <code>src/reader.ts</code> e a
        leitura do WebSocket fica em <code>src/main.ts</code>.
      </p>
      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
        <a class="cta ghost" href="/guide/read-only">Ver o guia de segurança</a>
      </p>
`,
});

// ------------------------------------------------------------------ guias
const fourAccounts = {
  arquivo: 'guia-4-contas.html',
  titulo: 'Guia: até 4 contas por jogo em uma janela',
  descricao:
    'Passo a passo para abrir até 4 contas por jogo no Poke Idle Manager, escolher a visualização e alternar entre as contas.',
  kicker: 'Guia',
  h1: 'Quatro contas em uma janela',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Baixe e abra o app', texto: 'Baixe a versão principal (Multi) e instale no Windows.' },
    { titulo: 'Clique em + Conta', texto: 'O app abre o jogo em um painel próprio. Cada conta tem um painel.' },
    { titulo: 'Faça o login uma vez', texto: 'Entre no jogo dentro do painel. O app não vê nem guarda a sua senha.' },
    { titulo: 'Repita até 4 contas', texto: 'O limite é 4 contas por jogo.' },
    { titulo: 'Escolha a visualização', texto: 'Grade mostra quatro quadros. Destaque mostra uma conta grande. Única mostra só a conta escolhida.' },
  ],
};
PAGINAS.push({
  ...fourAccounts,
  jsonld: comoFazer(fourAccounts),
  corpo: `
      <p>
        O app foi feito para quem roda mais de uma conta. Esta é a ordem que funciona melhor
        na primeira vez.
      </p>
${listaPassos(fourAccounts.passos)}

      <h2>Visualizações</h2>
      <ul>
        <li><b>Grade:</b> quatro quadros do jogo lado a lado.</li>
        <li><b>Destaque:</b> uma conta grande e as outras pequenas.</li>
        <li><b>Única:</b> só a conta escolhida na tela.</li>
      </ul>

      <h2>O que cada conta mostra</h2>
      <p>
        Nome, XP por hora, ouro por hora, saldo, poções e bolas. O app também mostra o bônus
        de live de cada conta. Veja o <a href="/guide/xp-per-hour">guia de XP por hora e ouro</a>
        e o <a href="/guide/live-bonus">guia do bônus de live</a>.
      </p>

      <h2>Limite</h2>
      <p>
        Até 4 contas por jogo. O app não ajuda a passar desse limite.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
        <a class="cta ghost" href="/guides">Ver os outros guias</a>
      </p>
`,
});

const xpGuide = {
  arquivo: 'guia-xp.html',
  titulo: 'Guia: XP por hora, ouro e histórico de 24 h',
  descricao:
    'O que cada número do cartão de conta mostra no Poke Idle Manager: XP por hora, ouro por hora, saldo, itens e histórico de 24 horas.',
  kicker: 'Guia',
  h1: 'XP por hora e ouro',
  tempo: 'PT3M',
  passos: [
    { titulo: 'Abra o app e entre na conta', texto: 'O jogo começa a enviar os números da conta.' },
    { titulo: 'Leia o cartão da conta', texto: 'O cartão mostra XP por hora, ouro por hora, saldo, poções e bolas.' },
    { titulo: 'Veja o histórico', texto: 'O gráfico mostra as últimas 24 horas da conta.' },
  ],
};
PAGINAS.push({
  ...xpGuide,
  jsonld: comoFazer(xpGuide),
  corpo: `
      <p>
        O app não calcula o jogo. Ele mostra os números que o jogo já envia para o seu
        computador e separa esses números por conta.
      </p>
${listaPassos(xpGuide.passos)}

      <h2>O que cada número quer dizer</h2>
      <table>
        <thead><tr><th>Número</th><th>Significado</th></tr></thead>
        <tbody>
          <tr><td><b>XP/h</b></td><td>Quanto XP a conta ganha por hora.</td></tr>
          <tr><td><b>Ouro/h</b></td><td>Quanto ouro a conta ganha por hora.</td></tr>
          <tr><td><b>Saldo</b></td><td>O total de XP e de ouro da conta naquele momento.</td></tr>
          <tr><td><b>Itens</b></td><td>Poções e bolas que a conta ainda tem.</td></tr>
          <tr><td><b>Histórico de 24 h</b></td><td>Como o ganho da conta mudou nas últimas 24 horas.</td></tr>
        </tbody>
      </table>

      <h2>Quando aparece um traço</h2>
      <p>
        Um traço quer dizer que a conta ainda não mandou dados. Isso acontece antes do login
        ou quando a conta cai. O app avisa quando a conta cai e tenta voltar.
      </p>

      <h2>Para que serve</h2>
      <p>
        Serve para comparar as contas e ver qual está rendendo menos. A decisão de mudar de
        mapa, item ou live continua sendo sua, dentro do jogo. Veja também o
        <a href="/guide/four-accounts">guia de até 4 contas</a> e o
        <a href="/guide/live-bonus">guia do bônus de live</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
        <a class="cta ghost" href="/guides">Ver os outros guias</a>
      </p>
`,
});

const bonusGuide = {
  arquivo: 'guia-bonus-live.html',
  titulo: 'Guia: bônus de live — 35% e 25%',
  descricao:
    'Como o bônus de live do Poke Idle World funciona e como o app mostra o bônus de cada conta: 5 lives, 2 destaques, 35% ou 25%.',
  kicker: 'Guia',
  h1: 'Bônus de live',
  tempo: 'PT3M',
  passos: [
    { titulo: 'Veja o bônus no cartão', texto: 'Cada conta mostra o bônus de live e o de cast que o jogo está pagando.' },
    { titulo: 'Confira as lives contadas', texto: 'O app mostra quais lives o jogo está contando naquele momento.' },
    { titulo: 'Ligue a escolha automática', texto: 'Com a opção ligada, o app escolhe e abre as lives sozinho.' },
  ],
};
PAGINAS.push({
  ...bonusGuide,
  jsonld: comoFazer(bonusGuide),
  corpo: `
      <p>
        O bônus de live é do jogo, não do app. O app só mostra o bônus e a lista de lives que
        o jogo está contando.
      </p>
${listaPassos(bonusGuide.passos)}

      <h2>Como o jogo soma</h2>
      <p>
        O jogo soma as lives abertas de uma plataforma por vez, até 5 canais. Lives em
        destaque pagam mais.
      </p>

      <h2>Os dois valores</h2>
      <table>
        <thead><tr><th>Lives na Twitch</th><th>Bônus de XP</th></tr></thead>
        <tbody>
          <tr><td>5 lives com 2 destaques</td><td><b>35%</b></td></tr>
          <tr><td>5 lives sem destaque</td><td><b>25%</b></td></tr>
        </tbody>
      </table>

      <h2>O que o app não faz</h2>
      <p>
        O app não abre live no lugar do jogador dentro do jogo e não clica no jogo. Ele só
        escolhe a ordem dos canais na lista de lives. Veja também o
        <a href="/guide/four-accounts">guia de até 4 contas</a> e o
        <a href="/guide/xp-per-hour">guia de XP por hora e ouro</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
        <a class="cta ghost" href="/guides">Ver os outros guias</a>
      </p>
`,
});

const installGuide = {
  arquivo: 'guia-instalacao.html',
  titulo: 'Guia: instalar o Poke Idle Manager e conferir o arquivo',
  descricao:
    'Como instalar o Poke Idle Manager no Windows 10 ou 11, passar pelo aviso do SmartScreen e conferir o SHA-256.',
  kicker: 'Guia',
  h1: 'Instalação e conferência',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Escolha o arquivo', texto: 'Multi é a edição principal e atende PokeIdle.io e Poke Idle World. PIW e PI.IO atendem um jogo só.' },
    { titulo: 'Baixe pelo site', texto: `Baixe em pokeidlemanager.com. O instalador tem ${SETUP_MULTI.mbPt} MB.` },
    { titulo: 'Passe pelo aviso do Windows', texto: 'Se o SmartScreen aparecer, clique em Mais informações e depois em Executar assim mesmo.' },
    { titulo: 'Instale', texto: 'O instalador cria o atalho na área de trabalho.' },
    { titulo: 'Confira o SHA-256', texto: `No PowerShell, rode Get-FileHash .\\${SETUP_MULTI.nome} -Algorithm SHA256 e compare com o valor do site.` },
  ],
};
PAGINAS.push({
  ...installGuide,
  jsonld: comoFazer(installGuide),
  corpo: `
      <p>
        O app instala a partir de um arquivo .exe de ${SETUP_MULTI.mbPt} MB. Não há instalador de terceiro, não há anúncio e não há cadastro.
      </p>
${listaPassos(installGuide.passos)}

      <h2>O aviso azul do Windows</h2>
      <p>
        O app ainda não tem assinatura digital paga. Por isso o Windows SmartScreen avisa na
        primeira execução. Clique em <b>Mais informações</b> e depois em
        <b>Executar assim mesmo</b>. O arquivo é o mesmo que está no site.
      </p>

      <h2>SHA-256 dos arquivos</h2>
      <div class="box">
        <p>
          Multi (principal):<br /><code>${SETUP_MULTI.sha256}</code>
        </p>
        <p style="margin-top:8px">
          PIW:<br /><code>${SETUP_PIW.sha256}</code>
        </p>
        <p style="margin-top:8px">
          PI.IO:<br /><code>${SETUP_PIO.sha256}</code>
        </p>
      </div>
      <p>
        Se o valor não bater, apague o arquivo e baixe de novo pelo site. Os mesmos dados
        estão em <a href="/downloads.json">/downloads.json</a>.
      </p>

      <h2>Versão portátil</h2>
      <p>
        As três edições também têm versão portátil (.exe sem instalação):
        <a href="${PORT_MULTI.rel}" download>Multi</a>,
        <a href="${PORT_PIW.rel}" download>PIW</a> e
        <a href="${PORT_PIO.rel}" download>PI.IO</a>.
      </p>

      <h2>Como remover</h2>
      <p>
        O instalador pode ser removido pelo painel do Windows, em Aplicativos.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
      </p>
`,
});

const readOnlyGuide = {
  arquivo: 'guia-seguranca.html',
  titulo: 'Guia: o que o app lê do jogo e o que ele não faz',
  descricao:
    'O Poke Idle Manager só lê o jogo. Veja o que ele lê, o que ele não faz, como a sessão fica no computador e por que o site não pede senha.',
  kicker: 'Guia',
  h1: 'O que o app lê',
  tempo: 'PT3M',
  passos: [
    { titulo: 'O app abre o jogo', texto: 'O jogo roda dentro de um painel do app, no seu computador.' },
    { titulo: 'Você faz o login', texto: 'O login acontece na página oficial do jogo. O app não vê a sua senha.' },
    { titulo: 'O app lê os números', texto: 'XP, ouro, itens, bônus de live e o Pokémon ativo chegam pela conexão do jogo.' },
    { titulo: 'O app monta o painel', texto: 'Os números viram cartões e gráficos. Nada é enviado para o jogo.' },
  ],
};
PAGINAS.push({
  ...readOnlyGuide,
  jsonld: comoFazer(readOnlyGuide),
  corpo: `
      <p>
        Todo o app parte de uma regra: ele não age no jogo. Ele só lê o que o jogo mostra e
        organiza na tela.
      </p>
${listaPassos(readOnlyGuide.passos)}

      <h2>O que ele lê</h2>
      <ul>
        <li>XP por hora, ouro, poções e bolas de cada conta.</li>
        <li>Bônus de live e de cast que o jogo mostra no topo.</li>
        <li>Quais lives o jogo está contando naquele momento.</li>
        <li>Pokémon e mapa ativos, com a imagem da Pokédex.</li>
      </ul>

      <h2>O que ele não faz</h2>
      <ul>
        <li>Não clica, não captura e não joga por você.</li>
        <li>Não guarda e-mail, senha ou dados de pagamento.</li>
        <li>Não cria conta automática e não vende item.</li>
        <li>Não usa bot de aposta nem jogo de azar.</li>
      </ul>

      <h2>Onde fica a sessão</h2>
      <p>
        O app guarda só a sessão que o jogo cria, no seu computador. Assim você não precisa
        entrar de novo toda vez. A conta da plataforma é opcional e guarda e-mail e hash da senha no servidor.
      </p>

      <h2>Limite de contas</h2>
      <p>
        O app mostra até 4 contas, o mesmo limite das regras do Poke Idle World. O app não
        ajuda a passar desse limite.
      </p>

      <p>
        Veja também a <a href="/privacy">página de privacidade</a> e a
        <a href="/terms">página de termos</a>.
      </p>
`,
});

// ---------------------------------------------------- programa de streamers
const streamers = {
  arquivo: 'programa-streamers.html',
  titulo: 'Programa de streamers — Poke Idle Manager',
  descricao:
    'Como o seu canal entra na lista de lives do Poke Idle Manager: o que o app mostra, o que ele não faz e como pedir para entrar.',
  kicker: 'Streamers',
  h1: 'Seu canal no app',
};
PAGINAS.push({
  ...streamers,
  jsonld: artigo(streamers),
  corpo: `
      <p>
        O app mostra as lives parceiras do Poke Idle World. Quem transmite o jogo pode pedir
        para entrar nessa lista.
      </p>

      <h2>O que o app mostra</h2>
      <ul>
        <li>O canal na lista de lives, com o nome que você escolher.</li>
        <li>O selo de destaque, quando o canal está ao vivo com o jogo.</li>
        <li>Nada além disso: o app não abre a sua live sozinho e não clica no jogo.</li>
      </ul>

      <h2>O que o programa não é</h2>
      <ul>
        <li>Não há cachê, contrato nem pagamento por hora.</li>
        <li>Não há exclusividade: você transmite o que quiser, quando quiser.</li>
        <li>O app não pede a sua senha e não entra na sua conta.</li>
      </ul>

      <h2>Como pedir para entrar</h2>
      <ol>
        <li>Transmita o Poke Idle World na Twitch ou na Kick.</li>
        <li>Mande um e-mail para <a href="mailto:${EMAIL}">${EMAIL}</a> com o endereço do canal.</li>
        <li>O canal entra na lista pelo painel do site. Não é preciso atualizar o app.</li>
      </ol>

      <h2>Regras</h2>
      <ul>
        <li>Sem aposta, jogo de azar ou sorteio com dinheiro.</li>
        <li>Sem conteúdo ofensivo no nome ou na descrição do canal.</li>
        <li>O canal pode sair da lista quando quiser: basta pedir por e-mail.</li>
      </ul>

      <p>
        Veja também o <a href="/guide/live-bonus">guia do bônus de live</a> e a
        <a href="/author">página do autor</a>.
      </p>
`,
});

// ---------------------------------------------- primeiro acesso e FAQ e conferir
const primeiroAcesso = {
  arquivo: 'primeiro-acesso.html',
  titulo: 'Primeiro acesso — o guia do Poke Idle Manager',
  descricao:
    'O guia de primeiro acesso do Poke Idle Manager mostra cada função do painel em passos: contas, layout, lives, alertas, aparência, dados e opções. Ele abre no primeiro uso, pode ser pulado e reaberto pelo botão ?.',
  kicker: 'Primeiro acesso',
  h1: 'O guia de primeiro acesso',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Boas-vindas', texto: 'No primeiro uso, o app abre um guia que mostra o que cada parte do painel faz. Use Próximo para seguir e Pular para fechar agora.' },
    { titulo: 'Jogos', texto: 'Escolha o jogo que quer ver. O painel e os cartões mostram só as contas do jogo escolhido.' },
    { titulo: 'Contas', texto: 'Clique em + Conta e faça o login no jogo. Cada jogo aceita até 4 contas. Nos cartões você abre, recarrega, silencia, ajusta o zoom e renomeia cada conta.' },
    { titulo: 'Layout', texto: 'Escolha Grade, Destaque ou Única. Recarregar abre todas de novo. Mude a posição do painel e use Compacto para cartões menores. Ctrl+Shift+L troca o layout.' },
    { titulo: 'Lives automáticas', texto: 'Ligue Abrir lives automaticamente para a conta principal abrir as lives oficiais escondidas e no mudo. Escolha o limite de lives e use Ver lives para trocar para as lives.' },
    { titulo: 'Desempenho', texto: 'Aqui você vê o uso de CPU, memória e GPU do app. A recarga automática recarrega as páginas quando a memória passa do limite que você definir (0 desliga).' },
    { titulo: 'Alertas', texto: 'Ligue o aviso de poções, bolas ou revives e escolha o número mínimo. Escolha onde o aviso aparece: Painel, Avisos ou Som. Com o webhook do Discord, os avisos também vão para o seu servidor.' },
    { titulo: 'Avisos e resumos', texto: 'A lista Avisos mostra o que aconteceu, com a hora de cada aviso. Quando você volta, o painel mostra o resumo do tempo fora; uma vez por dia aparecem o resumo diário e o histórico dos últimos 7 dias.' },
    { titulo: 'Aparência', texto: 'O Modo transmissão esconde os nomes das contas na tela, nos avisos e no Discord. Escolha o Tema e o idioma no botão EN, ES ou PT no topo.' },
    { titulo: 'Dados', texto: 'Exportar histórico salva as últimas 24 h em CSV. Exportar backup guarda contas e ajustes, e Importar backup traz tudo de volta. Verificar atualização busca uma versão nova.' },
    { titulo: 'Apoio', texto: 'O apoio é opcional: usa um pouco da sua internet sem uso com o Mellowtel e gera uma receita pequena para o projeto. Você liga e desliga quando quiser.' },
    { titulo: 'Opções', texto: 'Manter ativo impede o Windows de suspender o app. Abrir com o Windows inicia o app junto com o sistema. Sair fecha o app por completo.' },
    { titulo: 'Tudo pronto', texto: 'Agora é só usar o painel. Para ver o guia de novo, clique no botão ? no topo do painel.' },
  ],
};
PAGINAS.push({
  ...primeiroAcesso,
  jsonld: comoFazer(primeiroAcesso),
  corpo: `
      <p>
        Na primeira vez que o app abre, um guia mostra cada função do painel em passos.
        O bloco atual fica destacado e o cartão do guia aparece ao lado dele. O guia pode ser
        pulado a qualquer momento e reaberto depois pelo botão <b>?</b> no topo do painel.
      </p>
${listaPassos(primeiroAcesso.passos)}

      <h2>O que o guia cobre</h2>
      <p>
        Jogos, contas, layout, lives automáticas, desempenho, alertas, avisos e resumos,
        aparência, dados, apoio e opções. São as mesmas seções do painel do app.
      </p>

      <h2>Depois de instalar</h2>
      <p>
        Veja o <a href="/guide/install">guia de instalação e conferência</a>, o
        <a href="/guide/four-accounts">guia de até 4 contas</a> e as
        <a href="/faq">perguntas frequentes</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
        <a class="cta ghost" href="/guides">Ver os outros guias</a>
      </p>
`,
});

const PERGUNTAS_FAQ = [
  {
    pergunta: 'O app joga por mim?',
    resposta: 'Não. Ele não envia clique nem ação para o jogo. Só lê os números que já aparecem na tela e organiza as lives que você escolher.',
  },
  {
    pergunta: 'É seguro colocar minha conta?',
    resposta: 'O login acontece dentro do app, na página oficial do jogo. O app não vê nem guarda sua senha; guarda só a sessão que o jogo cria, no seu computador.',
  },
  {
    pergunta: 'Preciso pagar alguma coisa?',
    resposta: 'Não. O app é grátis. O projeto se mantém com links de parceiros e com o apoio opcional de quem quiser ajudar.',
  },
  {
    pergunta: 'Qual é a diferença entre Multi, PIW e PI.IO?',
    resposta: 'Multi é o programa principal e atende PokeIdle.io e Poke Idle World. PIW atende só o Poke Idle World, com os dados da versão antiga. PI.IO atende só o PokeIdle.io.',
  },
  {
    pergunta: 'Quantas contas posso usar?',
    resposta: 'Até 4 contas por jogo. O app não ajuda a passar desse limite.',
  },
  {
    pergunta: 'Funciona no Mac ou no celular?',
    resposta: 'Não. Esta versão é só para Windows 10 e 11. A página que você está vendo é apenas o guia e o download.',
  },
  {
    pergunta: 'O app é oficial do jogo?',
    resposta: 'Não. É um painel independente, feito por um jogador. Não tem vínculo com os criadores do PokeIdle.io nem do Poke Idle World.',
  },
];
PAGINAS.push({
  arquivo: 'perguntas.html',
  titulo: 'Perguntas frequentes — Poke Idle Manager',
  descricao: 'Respostas curtas sobre o Poke Idle Manager: leitura só, segurança da conta, preço, diferença entre as edições, limite de contas e sistema.',
  kicker: 'Perguntas frequentes',
  h1: 'Perguntas frequentes',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${SITE}/perguntas.html#faq`,
    inLanguage: 'pt-BR',
    publisher: organizacao(),
    mainEntity: PERGUNTAS_FAQ.map((item) => ({
      '@type': 'Question',
      name: item.pergunta,
      acceptedAnswer: { '@type': 'Answer', text: item.resposta },
    })),
  },
  corpo: `
      <p>Respostas curtas para as dúvidas mais comuns. Cada resposta também aparece na página inicial e no servidor MCP.</p>
      <div class="box">
${PERGUNTAS_FAQ.map((item) => `        <h3 style="margin-top:0">${item.pergunta}</h3>\n        <p>${item.resposta}</p>`).join('\n')}
      </div>

      <h2>Onde ler mais</h2>
      <p>
        <a href="/guide/install">Guia de instalação</a>,
        <a href="/guide/read-only">o que o app lê do jogo</a>,
        <a href="/first-access">primeiro acesso</a> e
        <a href="/guides">todos os guias</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Baixar instalador</a>
      </p>
`,
});

const conferirPagina = {
  arquivo: 'conferir.html',
  titulo: 'Conferir o arquivo baixado (SHA-256) — Poke Idle Manager',
  descricao:
    'Confira no próprio navegador se o instalador ou o portátil do Poke Idle Manager baixado é igual ao publicado: o site calcula o SHA-256 do seu arquivo e compara com o valor oficial.',
  kicker: 'Conferência',
  h1: 'Conferir o arquivo baixado',
};
PAGINAS.push({
  ...conferirPagina,
  jsonld: artigo(conferirPagina),
  corpo: `
      <p>
        Escolha o arquivo .exe que você baixou. O seu navegador calcula o SHA-256 do arquivo
        e compara com o valor publicado em <a href="/downloads.json">downloads.json</a>.
        O arquivo não é enviado para lugar nenhum: o cálculo acontece no seu computador.
      </p>

      <div class="box">
        <p><label for="arquivo"><b>Arquivo baixado</b></label></p>
        <p style="margin-top:8px"><input id="arquivo" type="file" accept=".exe" /></p>
        <p id="resultado" style="margin-top:10px">Nenhum arquivo escolhido.</p>
      </div>

      <h2>Hashes publicados</h2>
      <div class="box">
        <p id="lista-hashes">Carregando downloads.json...</p>
      </div>

      <p>
        A conferência também funciona no PowerShell:
        <code>Get-FileHash .\\NOME-DO-ARQUIVO.exe -Algorithm SHA256</code>.
        Se o valor não bater, apague o arquivo e baixe de novo pelo site.
      </p>

      <script>
        (function () {
          var lista = document.getElementById('lista-hashes');
          var resultado = document.getElementById('resultado');
          var campo = document.getElementById('arquivo');
          var arquivos = [];

          function hex(buffer) {
            return Array.from(new Uint8Array(buffer))
              .map(function (b) { return b.toString(16).padStart(2, '0') })
              .join('');
          }

          fetch('/downloads.json')
            .then(function (r) { return r.json() })
            .then(function (dados) {
              arquivos = dados.arquivos || [];
              lista.innerHTML = '';
              arquivos.forEach(function (item) {
                var p = document.createElement('p');
                p.style.margin = '0 0 8px';
                p.style.overflowWrap = 'anywhere';
                p.textContent = item.nome + ': ' + item.sha256;
                lista.appendChild(p);
              });
            })
            .catch(function () {
              lista.textContent = 'Não consegui ler downloads.json. Recarregue a página.';
            });

          campo.addEventListener('change', function () {
            var arquivo = campo.files && campo.files[0];
            if (!arquivo) { resultado.textContent = 'Nenhum arquivo escolhido.'; return; }
            if (!window.crypto || !window.crypto.subtle) {
              resultado.textContent = 'Este navegador não calcula SHA-256. Use o PowerShell.';
              return;
            }
            resultado.textContent = 'Calculando SHA-256 de ' + arquivo.name + '...';
            arquivo.arrayBuffer()
              .then(function (buffer) { return window.crypto.subtle.digest('SHA-256', buffer) })
              .then(function (hash) {
                var valor = hex(hash);
                var nome = arquivo.name.toLowerCase();
                var item = arquivos.find(function (a) { return a.nome.toLowerCase() === nome });
                if (item && item.sha256 === valor) {
                  resultado.textContent = 'OK: o arquivo ' + arquivo.name + ' é igual ao publicado (SHA-256 ' + valor + ').';
                } else if (item) {
                  resultado.textContent = 'DIFERENTE: o SHA-256 de ' + arquivo.name + ' é ' + valor + ', mas o publicado é ' + item.sha256 + '. Apague o arquivo e baixe de novo.';
                } else if (arquivos.some(function (a) { return a.sha256 === valor })) {
                  resultado.textContent = 'OK: o SHA-256 de ' + arquivo.name + ' é igual ao de um arquivo publicado (' + valor + ').';
                } else {
                  resultado.textContent = 'NÃO CONFERE: o SHA-256 de ' + arquivo.name + ' é ' + valor + ' e não está em downloads.json.';
                }
              })
              .catch(function (erro) {
                resultado.textContent = 'Não consegui ler o arquivo: ' + erro.message;
              });
          });
        })();
      </script>
`,
});

// ------------------------------------------------------------- inglês (/en/)
// As páginas em inglês repetem o conteúdo das principais páginas em português.
// O layout é o mesmo; mudam o menu, o rodapé e o idioma.
const MENU_EN = [
  ['/en/', 'Home'],
  ['/en/guides', 'Guides'],
  ['/en/requirements', 'Requirements'],
  ['/en/comparison', 'Comparison'],
  ['/en/changelog', 'Changelog'],
  ['/', 'Português'],
  ['/es/', 'Español'],
];

const RODAPE_EN = [
  ['/en/guides', 'Guides'],
  ['/en/requirements', 'Requirements'],
  ['/en/comparison', 'Comparison'],
  ['/en/changelog', 'Changelog'],
  ['/en/guide/install', 'Install'],
  ['/en/guide/read-only', 'What the app reads'],
  ['/en/guide/four-accounts', 'Four accounts'],
  ['/en/first-access', 'First access'],
  ['/en/faq', 'FAQ'],
  ['/en/verify', 'Check file'],
  ['/', 'Português'],
];

function layoutEn(p) {
  const canonical = `${SITE}${p.url}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${p.titulo}</title>
    <meta name="description" content="${p.descricao}" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="pt-BR" href="${SITE}${p.pt}" />
    <link rel="alternate" hreflang="en" href="${canonical}" />
    <link rel="alternate" hreflang="es" href="${SITE}${PARES_ES[Object.keys(PARES_EN).find((k) => PARES_EN[k] === p.url)] || '/es/'}" />
    <link rel="alternate" hreflang="x-default" href="${SITE}${p.pt}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" href="/favicon.png" type="image/png" sizes="512x512" />
    <meta name="theme-color" content="#0f141a" />
    <meta name="robots" content="index, follow" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Poke Idle Manager" />
    <meta property="og:title" content="${p.titulo}" />
    <meta property="og:description" content="${p.descricao}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}/og-image.png" />
    <script type="application/ld+json">
${JSON.stringify(p.jsonld, null, 2)}
    </script>
    <style>${CSS}    </style>
    <link rel="stylesheet" href="/estilo.css?v=7" />
    <script src="/tema.js?v=3" defer></script>
    <script src="/cliques.js" defer></script>
  </head>
  <body>
    <header>
      <div class="wrap bar">
        <a class="brand" href="/en/"><span class="ball"></span><strong>Poke Idle Manager</strong></a>
        <nav>
${MENU_EN.map(([url, nome]) => `          <a href="${url}">${nome}</a>`).join('\n')}
        </nav>
      </div>
    </header>

    <main class="wrap">
      <p class="kicker">${p.kicker}</p>
      <h1>${p.h1}</h1>
      <p class="date">Last update: ${dataLonga('en')}</p>
${p.corpo}
${p.arquivo === 'en/index.html' ? blocoNovidades('en', webDir) : p.arquivo === 'es/index.html' ? blocoNovidades('es', webDir) : ''}
    </main>

    <footer>
      <div class="wrap">
        Poke Idle Manager is an independent panel. It is not affiliated with the PokeIdle.io or Poke Idle World creators.
        <nav style="margin-top:8px">
${RODAPE_EN.map(([url, nome]) => `          <a href="${url}">${nome}</a>`).join('\n')}
        </nav>
      </div>
    </footer>
  </body>
</html>
`;
}

function artigoEn(p, tipo = 'Article') {
  return {
    '@context': 'https://schema.org',
    '@type': tipo,
    '@id': `${SITE}${p.url}#article`,
    headline: p.h1,
    description: p.descricao,
    inLanguage: 'en',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntityOfPage: `${SITE}${p.url}`,
    author: { '@type': 'Person', name: 'charles_zarde', url: TWITCH },
    publisher: organizacao(),
    image: `${SITE}/og-image.png`,
  };
}

function comoFazerEn(p) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${SITE}${p.url}#steps`,
    name: p.h1,
    description: p.descricao,
    inLanguage: 'en',
    totalTime: p.tempo || 'PT5M',
    step: p.passos.map((passo, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: passo.titulo,
      text: passo.texto,
    })),
  };
}

const DOWNLOADS_EN = `
      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Download installer</a>
      </p>`;

const PAGINAS_EN = [];

PAGINAS_EN.push({
  arquivo: 'en/index.html',
  url: '/en/',
  pt: '/',
  titulo: 'Poke Idle Manager — 4 accounts for Poke Idle World and PokeIdle.io',
  descricao:
    'Free Windows app that shows up to 4 accounts per game of Poke Idle World and PokeIdle.io in one window: XP per hour, gold, items and live bonus. The app only reads the game.',
  kicker: 'English',
  h1: 'PokeIdle.io and Poke Idle World in one window',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE}/en/#pagina`,
    name: 'Poke Idle Manager (English)',
    url: `${SITE}/en/`,
    inLanguage: 'en',
    datePublished: '2026-12-17',
    dateModified: HOJE,
    publisher: organizacao(),
  },
  corpo: `
      <p>
        Poke Idle Manager is a free app for Windows 10 and 11. It shows up to 4 accounts per
        game from PokeIdle.io and Poke Idle World in one window: XP per hour, gold, items and live bonus.
      </p>

      <div class="box">
        <p>
          The app reads the game. It does not click, does not automate and does not play for
          you. Every action in the game is yours.
        </p>
      </div>

      <h2>Main facts</h2>
      <ul>
        <li>Free desktop app for Windows 10 and 11, 64 bits.</li>
        <li>PokeIdle.io and Poke Idle World in the same app (Multi edition).</li>
        <li>Up to 4 accounts per game.</li>
        <li>No game e-mail or password is stored. Only the game session stays on your computer.</li>
        <li>Grid, spotlight or single account view.</li>
        <li>History of the last 24 hours per account.</li>
        <li>No betting and no gambling ads.</li>
      </ul>

      <h2>Download</h2>

      <p>Version ${VERSAO} for Windows 10 and 11, 64 bits. Poke Idle Manager is the main edition and serves PokeIdle.io and Poke Idle World. PIW and PI.IO are separate editions for one game only. Each edition also has a portable version, published on this page.</p>

      <div class="box">
        <p class="kicker" style="margin:0 0 4px">Main edition · recommended</p>
        <h3 style="margin-top:0">Poke Idle Manager (Multi) — PokeIdle.io and Poke Idle World</h3>
        <p>The main app serves both games, with up to 4 accounts per game. Use this edition if you play PokeIdle.io, Poke Idle World or both.</p>
        <p style="margin-top:10px"><a class="cta" style="margin-top:0" href="${SETUP_MULTI.rel}" download>Download Poke Idle Manager (.exe)</a></p>
        <p style="margin-top:10px">Size: ${SETUP_MULTI.mb} MB (${SETUP_MULTI.bytesEn} bytes).</p>
        <p>SHA-256: <code>${SETUP_MULTI.sha256}</code></p>
      </div>

      <div class="box">
        <h3 style="margin-top:0">PIW — Poke Idle World only</h3>
        <p>Separate edition for Poke Idle World only. Uses the same data folder as the old version and keeps your accounts.</p>
        <p style="margin-top:10px"><a class="cta" style="margin-top:0" href="${SETUP_PIW.rel}" download>Download PIW (.exe)</a></p>
        <p style="margin-top:10px">Size: ${SETUP_PIW.mb} MB (${SETUP_PIW.bytesEn} bytes).</p>
        <p>SHA-256: <code>${SETUP_PIW.sha256}</code></p>
      </div>

      <div class="box">
        <h3 style="margin-top:0">PI.IO — PokeIdle.io only</h3>
        <p>Separate edition for PokeIdle.io only.</p>
        <p style="margin-top:10px"><a class="cta" style="margin-top:0" href="${SETUP_PIO.rel}" download>Download PI.IO (.exe)</a></p>
        <p style="margin-top:10px">Size: ${SETUP_PIO.mb} MB (${SETUP_PIO.bytesEn} bytes).</p>
        <p>SHA-256: <code>${SETUP_PIO.sha256}</code></p>
      </div>

      <div class="box">
        <h3 style="margin-top:0">Portable version (.exe without installation)</h3>
        <p>No install and no shortcut: just open the file. Same functions as the installer.</p>
        <p style="margin-top:10px">
          <a class="cta" style="margin-top:0" href="${PORT_MULTI.rel}" download>Multi portable (.exe)</a>
          <a class="cta ghost" href="${PORT_PIW.rel}" download>PIW portable (.exe)</a>
          <a class="cta ghost" href="${PORT_PIO.rel}" download>PI.IO portable (.exe)</a>
        </p>
      </div>

      <p style="margin-top:14px">
        To check a file, run <code>Get-FileHash .\\${SETUP_MULTI.nome} -Algorithm SHA256</code> in PowerShell.
        The Windows SmartScreen may warn on first run, because the app has no paid code signature yet.
        Click "More info" and then "Run anyway". The same data is in
        <a href="/downloads.json">downloads.json</a>.
      </p>

      <h2>Where to read more</h2>
      <p>
        <a href="/en/guides">Guides</a>, <a href="/en/requirements">requirements</a>,
        <a href="/en/comparison">comparison</a> and <a href="/en/changelog">changelog</a>.
        Individual guides: <a href="/en/guide/four-accounts">four accounts</a>,
        <a href="/en/guide/xp-per-hour">XP per hour</a>,
        <a href="/en/guide/live-bonus">live bonus</a>,
        <a href="/en/guide/install">install</a> and
        <a href="/en/guide/read-only">what the app reads</a>.
        For artificial agents there is a read-only MCP server at <a href="/mcp">/mcp</a> and a
        guide at <a href="/llms.txt">llms.txt</a>.
      </p>

      <h2>Contact</h2>
      <p>
        E-mail: <a href="mailto:${EMAIL}">${EMAIL}</a>. The project is online only: no phone
        and no business address. Creator profile:
        <a href="${TWITCH}" target="_blank" rel="noopener">twitch.tv/charles_zarde</a>.
      </p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guias.html',
  url: '/en/guides',
  pt: '/guides',
  titulo: 'Guides — Poke Idle Manager',
  descricao: 'Five short guides for the Poke Idle Manager: four accounts, XP per hour, live bonus, install and what the app reads.',
  kicker: 'Guides',
  h1: 'App guides',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${SITE}/en/guides#page`,
    name: 'Poke Idle Manager guides',
    inLanguage: 'en',
    datePublished: HOJE,
    dateModified: HOJE,
    publisher: organizacao(),
  },
  corpo: `
      <p>Five short texts. Each one covers one part of the app. No invented data.</p>

      <div class="cards">
        <a class="card" href="/en/guide/four-accounts"><b>Up to 4 accounts in one window</b><span>How to add, name and switch accounts.</span></a>
        <a class="card" href="/en/guide/xp-per-hour"><b>XP per hour and gold</b><span>What each number on the card means.</span></a>
        <a class="card" href="/en/guide/live-bonus"><b>Live bonus</b><span>The 5 lives, the 2 highlights and the 35% or 25%.</span></a>
        <a class="card" href="/en/guide/install"><b>Install and check</b><span>Installer ${VERSAO}, Windows warning and SHA-256.</span></a>
        <a class="card" href="/en/guide/read-only"><b>What the app reads</b><span>Read only, no clicks, no stored password, no betting.</span></a>
      </div>

      <h2>Before you start</h2>
      <p>You need a Poke Idle World account and Windows 10 or 11, 64 bits. See the <a href="/en/requirements">requirements</a>.</p>
${DOWNLOADS_EN}
`,
});

PAGINAS_EN.push({
  arquivo: 'en/requisitos.html',
  url: '/en/requirements',
  pt: '/requirements',
  titulo: 'Requirements — Poke Idle Manager',
  descricao: `What the app needs to run: Windows 10 or 11 64 bits, internet, a game account and ${SETUP_MULTI.mb} MB of disk space.`,
  kicker: 'Requirements',
  h1: 'What the app needs',
  jsonld: artigoEn({ url: '/en/requirements', h1: 'What the app needs', descricao: 'System, space, connection and account needed to use the app.' }, 'TechArticle'),
  corpo: `
      <p>The app is free and runs only on Windows. The table shows what it needs.</p>

      <table>
        <thead><tr><th>Item</th><th>Needed?</th><th>Detail</th></tr></thead>
        <tbody>
          <tr><td><b>Windows 10 or 11</b></td><td class="sim">Yes</td><td>64 bits version.</td></tr>
          <tr><td><b>Internet</b></td><td class="sim">Yes</td><td>The game runs in the browser. Without internet the account does not load.</td></tr>
          <tr><td><b>PokeIdle.io or Poke Idle World account</b></td><td class="sim">Yes</td><td>The app does not create accounts.</td></tr>
          <tr><td><b>${SETUP_MULTI.mb} MB free</b></td><td class="sim">Yes</td><td>Size of the installer.</td></tr>
          <tr><td><b>Sign-up on the site</b></td><td class="sim">Optional</td><td>Sign-up is optional, inside the app. It asks for e-mail and password; the site stores the password hash.</td></tr>
          <tr><td><b>Payment or card</b></td><td class="nao">No</td><td>The app is free.</td></tr>
          <tr><td><b>macOS, Linux, Android or iPhone</b></td><td class="nao">No</td><td>This version is Windows only.</td></tr>
        </tbody>
      </table>

      <h2>Accounts</h2>
      <p>The app shows up to 4 accounts per game. Each account has its own game session.</p>

      <h2>First run</h2>
      <p>
        Windows SmartScreen may warn on first run, because the app has no paid code signature.
        The steps are in the <a href="/en/guide/install">install guide</a>.
      </p>
${DOWNLOADS_EN}
`,
});

PAGINAS_EN.push({
  arquivo: 'en/comparacao.html',
  url: '/en/comparison',
  pt: '/comparison',
  titulo: 'Comparison — app against four browser tabs',
  descricao: 'Differences between four tabs of the game and the Poke Idle Manager. Also the differences between the three editions: Multi, PIW and PI.IO.',
  kicker: 'Comparison',
  h1: 'Four tabs or the app',
  jsonld: artigoEn({ url: '/en/comparison', h1: 'Four tabs or the app', descricao: 'Comparison between four game tabs and the app. And between the three editions: Multi, PIW and PI.IO.' }),
  corpo: `
      <p>This page compares two ways to watch your accounts. Both use your game account. Neither one clicks in the game for you.</p>

      <table>
        <thead><tr><th>Item</th><th>Four tabs</th><th>Poke Idle Manager</th></tr></thead>
        <tbody>
          <tr><td><b>Windows on screen</b></td><td>Four tabs or four windows</td><td>One window with the accounts side by side</td></tr>
          <tr><td><b>XP per hour</b></td><td>One tab at a time</td><td>All four accounts at once</td></tr>
          <tr><td><b>24 h history</b></td><td>None</td><td>Chart per account</td></tr>
          <tr><td><b>Low item alert</b></td><td>None</td><td>Warns before the farm stops</td></tr>
          <tr><td><b>Disconnect alert</b></td><td>You see it when you look</td><td>Warns and tries to reconnect</td></tr>
          <tr><td><b>Live bonus</b></td><td>You check account by account</td><td>Shows the bonus of each account</td></tr>
          <tr><td><b>Clicks in the game</b></td><td class="nao">No</td><td class="nao">No</td></tr>
          <tr><td><b>Stored password</b></td><td class="nao">No</td><td class="nao">No</td></tr>
          <tr><td><b>Account limit</b></td><td>4 per game, by the game rules</td><td>4 per game, by the game rules</td></tr>
        </tbody>
      </table>

      <h2>The three editions</h2>
      <table>
        <thead><tr><th>Item</th><th>Multi (main)</th><th>PIW</th><th>PI.IO</th></tr></thead>
        <tbody>
          <tr><td><b>Games</b></td><td>PokeIdle.io and Poke Idle World</td><td>Poke Idle World only</td><td>PokeIdle.io only</td></tr>
          <tr><td><b>Old version data</b></td><td class="nao">No</td><td class="sim">Yes</td><td class="nao">No</td></tr>
          <tr><td><b>Size</b></td><td>${SETUP_MULTI.mb} MB</td><td>${SETUP_MULTI.mb} MB</td><td>${SETUP_MULTI.mb} MB</td></tr>
          <tr><td><b>Price</b></td><td>Zero</td><td>Zero</td><td>Zero</td></tr>
        </tbody>
      </table>

      <p>The three installers have a published SHA-256. See the <a href="/en/guide/install">install guide</a>.</p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guia-instalacao.html',
  url: '/en/guide/install',
  pt: '/guide/install',
  titulo: 'Guide: install the Poke Idle Manager and check the file',
  descricao: 'How to install the Poke Idle Manager on Windows 10 or 11, pass the SmartScreen warning and check the SHA-256.',
  kicker: 'Guide',
  h1: 'Install and check',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${SITE}/en/guide/install#steps`,
    name: 'Install the Poke Idle Manager',
    description: 'Install the app and check the SHA-256.',
    inLanguage: 'en',
    totalTime: 'PT5M',
    step: [
      { '@type': 'HowToStep', position: 1, name: 'Choose the edition', text: 'Multi is the main edition and serves PokeIdle.io and Poke Idle World. PIW and PI.IO serve one game only.' },
      { '@type': 'HowToStep', position: 2, name: 'Download from the site', text: `Download at pokeidlemanager.com. The installer has ${SETUP_MULTI.mb} MB.` },
      { '@type': 'HowToStep', position: 3, name: 'Pass the Windows warning', text: 'If SmartScreen appears, click More info and then Run anyway.' },
      { '@type': 'HowToStep', position: 4, name: 'Check the SHA-256', text: 'In PowerShell, run Get-FileHash and compare with the value on the site.' },
    ],
  },
  corpo: `
      <p>The app installs from one .exe file of ${SETUP_MULTI.mb} MB. No third-party installer, no ad and no mandatory sign-up.</p>

      <h2>Steps</h2>
      <ol>
        <li><b>Choose the edition.</b> Multi is the main edition and serves PokeIdle.io and Poke Idle World. PIW and PI.IO serve one game only.</li>
        <li><b>Download from the site.</b> Download at pokeidlemanager.com. The installer has ${SETUP_MULTI.mb} MB.</li>
        <li><b>Pass the Windows warning.</b> Click More info and then Run anyway.</li>
        <li><b>Install.</b> The installer creates the desktop shortcut.</li>
        <li><b>Check the SHA-256.</b> In PowerShell, run <code>Get-FileHash .\\${SETUP_MULTI.nome} -Algorithm SHA256</code> and compare with the value below.</li>
      </ol>

      <h2>SHA-256 of the files</h2>
      <div class="box">
        <p>Multi (main):<br /><code>${SETUP_MULTI.sha256}</code></p>
        <p style="margin-top:8px">PIW:<br /><code>${SETUP_PIW.sha256}</code></p>
        <p style="margin-top:8px">PI.IO:<br /><code>${SETUP_PIO.sha256}</code></p>
      </div>
      <p>If the value does not match, delete the file and download again. The same data is in <a href="/downloads.json">downloads.json</a>.</p>

      <h2>How to remove</h2>
      <p>The installer can be removed from the Windows panel, in Apps.</p>
${DOWNLOADS_EN}
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guia-seguranca.html',
  url: '/en/guide/read-only',
  pt: '/guide/read-only',
  titulo: 'Guide: what the app reads and what it does not do',
  descricao: 'The Poke Idle Manager only reads the game. See what it reads, what it does not do and why the site never asks for your password.',
  kicker: 'Guide',
  h1: 'What the app reads',
  jsonld: artigoEn({ url: '/en/guide/read-only', h1: 'What the app reads', descricao: 'What the app reads from the game and what it never does.' }),
  corpo: `
      <p>One rule holds the whole app: it never acts in the game. It only reads what the game shows.</p>

      <h2>What it reads</h2>
      <ul>
        <li>XP per hour, gold, potions and balls of each account.</li>
        <li>Live and cast bonus shown at the top of the game.</li>
        <li>Which live channels the game is counting at that moment.</li>
        <li>Active Pokémon and map, with the Pokédex image.</li>
      </ul>

      <h2>What it never does</h2>
      <ul>
        <li>It does not click, does not capture and does not play for you.</li>
        <li>It does not store e-mail, password or payment data.</li>
        <li>It does not create accounts and does not sell items.</li>
        <li>It has no betting bot and no gambling.</li>
      </ul>

      <h2>Where the session stays</h2>
      <p>
        The app keeps only the session the game creates, on your computer. The platform account
        is optional and stores e-mail and password hash on the server.
      </p>

      <h2>Account limit</h2>
      <p>The app shows up to 4 accounts per game. The app does not help to go past this limit.</p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guia-4-contas.html',
  url: '/en/guide/four-accounts',
  pt: '/guia-4-contas.html',
  titulo: 'Guide: up to 4 accounts per game in one window',
  descricao: 'Step by step to open up to 4 accounts per game in the Poke Idle Manager, choose the view and switch between accounts.',
  kicker: 'Guide',
  h1: 'Four accounts in one window',
  jsonld: artigoEn({ url: '/en/guide/four-accounts', h1: 'Four accounts in one window', descricao: 'How to add, name and switch up to 4 accounts in the app.' }),
  corpo: `
      <p>The app is made for players who run more than one account. This is the order that works best the first time.</p>

      <h2>Steps</h2>
      <ol>
        <li><b>Download and open the app.</b> Download the main edition (Multi) and install it on Windows.</li>
        <li><b>Click + Account.</b> The app opens the game in its own panel. Each account has one panel.</li>
        <li><b>Log in once.</b> Log in to the game inside the panel. The app does not see or store your password.</li>
        <li><b>Repeat up to 4 accounts.</b> The limit is 4 accounts per game.</li>
        <li><b>Choose the view.</b> Grid shows four frames. Spotlight shows one large account. Single shows only the chosen account.</li>
      </ol>

      <h2>Views</h2>
      <ul>
        <li><b>Grid:</b> four game frames side by side.</li>
        <li><b>Spotlight:</b> one large account and the others small.</li>
        <li><b>Single:</b> only the account chosen on the screen.</li>
      </ul>

      <h2>What each account shows</h2>
      <p>
        Name, XP per hour, gold per hour, balance, potions and balls. The app also shows the
        live bonus of each account. See the <a href="/en/guide/xp-per-hour">XP per hour guide</a>
        and the <a href="/en/guide/live-bonus">live bonus guide</a>.
      </p>

      <h2>Limit</h2>
      <p>Up to 4 accounts. The app does not help to go past this limit, because the limit comes from the game.</p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Download installer</a>
        <a class="cta ghost" href="/en/guides">See the other guides</a>
      </p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guia-xp.html',
  url: '/en/guide/xp-per-hour',
  pt: '/guia-xp.html',
  titulo: 'Guide: XP per hour, gold and 24 h history',
  descricao: 'What each number on the account card shows in the Poke Idle Manager: XP per hour, gold per hour, balance, items and 24 hour history.',
  kicker: 'Guide',
  h1: 'XP per hour and gold',
  jsonld: artigoEn({ url: '/en/guide/xp-per-hour', h1: 'XP per hour and gold', descricao: 'What each number on the account card means.' }),
  corpo: `
      <p>The app does not calculate the game. It shows the numbers the game already sends to your computer and splits these numbers by account.</p>

      <h2>Steps</h2>
      <ol>
        <li><b>Open the app and log in to the account.</b> The game starts to send the numbers of the account.</li>
        <li><b>Read the account card.</b> The card shows XP per hour, gold per hour, balance, potions and balls.</li>
        <li><b>See the history.</b> The chart shows the last 24 hours of the account.</li>
      </ol>

      <h2>What each number means</h2>
      <table>
        <thead><tr><th>Number</th><th>Meaning</th></tr></thead>
        <tbody>
          <tr><td><b>XP/h</b></td><td>How much XP the account gets per hour.</td></tr>
          <tr><td><b>Gold/h</b></td><td>How much gold the account gets per hour.</td></tr>
          <tr><td><b>Balance</b></td><td>The total XP and gold of the account at that moment.</td></tr>
          <tr><td><b>Items</b></td><td>Potions and balls the account still has.</td></tr>
          <tr><td><b>24 h history</b></td><td>How the gain of the account changed in the last 24 hours.</td></tr>
        </tbody>
      </table>

      <h2>When a dash appears</h2>
      <p>
        A dash means the account has not sent data yet. This happens before the login or
        when the account disconnects. The app warns when the account disconnects and tries to reconnect.
      </p>

      <h2>What it is for</h2>
      <p>
        Use it to compare the accounts and see which one gains less. The decision to change
        map, item or live stream is still yours, inside the game. See also the
        <a href="/en/guide/four-accounts">four accounts guide</a> and the
        <a href="/en/guide/live-bonus">live bonus guide</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Download installer</a>
        <a class="cta ghost" href="/en/guides">See the other guides</a>
      </p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guia-bonus-live.html',
  url: '/en/guide/live-bonus',
  pt: '/guia-bonus-live.html',
  titulo: 'Guide: live bonus — 35% and 25%',
  descricao: 'How the Poke Idle World live bonus works and how the app shows the bonus of each account: 5 live streams, 2 highlights, 35% or 25%.',
  kicker: 'Guide',
  h1: 'Live bonus',
  jsonld: artigoEn({ url: '/en/guide/live-bonus', h1: 'Live bonus', descricao: 'How the live bonus works and how the app shows it.' }),
  corpo: `
      <p>The live bonus belongs to the game, not to the app. The app only shows the bonus and the list of live streams the game is counting.</p>

      <h2>Steps</h2>
      <ol>
        <li><b>See the bonus on the card.</b> Each account shows the live bonus and the cast bonus the game is paying.</li>
        <li><b>Check the counted channels.</b> The app shows which live streams the game is counting at that moment.</li>
        <li><b>Turn on the automatic choice.</b> With the option on, the app chooses and opens the live streams by itself.</li>
      </ol>

      <h2>How the game adds up</h2>
      <p>The game adds up the open live streams of one platform at a time, up to 5 channels. Highlighted live streams pay more.</p>

      <h2>The two values</h2>
      <table>
        <thead><tr><th>Live streams on Twitch</th><th>XP bonus</th></tr></thead>
        <tbody>
          <tr><td>5 live streams with 2 highlights</td><td><b>35%</b></td></tr>
          <tr><td>5 live streams with no highlight</td><td><b>25%</b></td></tr>
        </tbody>
      </table>

      <h2>What the app does not do</h2>
      <p>
        The app does not open live streams in your place inside the game and does not click in
        the game. It only chooses the order of the channels in the live stream list. See also the
        <a href="/en/guide/four-accounts">four accounts guide</a> and the
        <a href="/en/guide/xp-per-hour">XP per hour guide</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Download installer</a>
        <a class="cta ghost" href="/en/guides">See the other guides</a>
      </p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/changelog.html',
  url: '/en/changelog',
  pt: '/changelog',
  titulo: 'Changelog — Poke Idle Manager versions',
  descricao: 'Published versions of the Poke Idle Manager, with date and what changed in each one.',
  kicker: 'Changelog',
  h1: 'Published versions',
  jsonld: artigoEn({ url: '/en/changelog', h1: 'Published versions', descricao: 'Version history of the app, with date and changes.' }),
  corpo: `
      <p>The list starts at the first public version. Nothing is announced before it is online.</p>

      <h2>0.3.1 — 1 January 2027</h2>
      <ul>
        <li>Daily summary: the account name stays on one line, and the details (drops, returns, reloads, logins and averages) move to the next line when they do not fit beside it. Before, the name was squeezed letter by letter and the text went past the panel width. The same fix applies to the summary history and to the "While you were away" summary.</li>
      </ul>

      <h2>0.3.0 — 26 December 2026</h2>
      <ul>
        <li>Stopped production: while an account is running, if gold/h and XP/h stay at zero or far below the recent average for 5 minutes, the card shows a "Production stopped" badge and the panel and Discord warn once, with the values and the average. The warning clears when production returns to normal.</li>
        <li>Daily summary: once a day, the panel shows a summary of the last 24 h (drops, returns, reloads, logins, accounts without login and average gold/h and XP/h) and, with a webhook set, sends the same text to Discord.</li>
        <li>Summary history: the panel keeps the last 7 daily summaries with counts and averages only, with no account names, and compares the newest day with the previous day and with the average of the previous days.</li>
      </ul>

      <h2>0.2.9 — 25 December 2026</h2>
      <ul>
        <li>Poke Idle World: internal change to the Google login. The app now watches the Google login window only on World accounts, and the window stays limited to the Google login domain and the game. How you use the app does not change.</li>
      </ul>

      <h2>0.2.8 — 25 December 2026</h2>
      <ul>
        <li>Poke Idle World: the "Sign in with Google" button works again. The app now allows the Google Identity Services popup, limited to the Google login domain, and opens the game window without Electron in the user agent.</li>
      </ul>

      <h2>0.2.7 — 25 December 2026</h2>
      <ul>
        <li>Poke Idle World: accounts with an expired saved session no longer get stuck on the "Invalid or expired session" message. The app drops the expired copy and opens the game login.</li>
        <li>Poke Idle World: when the game rejects the saved session, the app clears the page tokens and reloads the game to show the login.</li>
      </ul>

      <h2>0.2.6 — 23 December 2026</h2>
      <ul>
        <li>Mellowtel consent: the consent prompt and the identifier now stay in each edition's data folder. Before, they stayed in the old folder shared by Multi, PIW and PI.IO.</li>
        <li>Own icon is back in the window, taskbar and tray of the installed app. Before, the installed program showed the default Electron icon.</li>
        <li>Each installation gets a random anonymous ID, stored only on the user's computer. It joins the daily counts of the same installation so the site panel can show unique users and days of use, with no name, email, IP or game account.</li>
        <li>Pokeidle.io cards: each account has its own Twitch link and login, because the game bonus is per account. Accounts with no link show only a compact line with the "Log in to Twitch" button.</li>
        <li>Notices panel: the newest notices stay at the top and older ones move down when a new notice arrives.</li>
        <li>Top bar: a "Join our Discord" banner sits on the left, with the same size as the support area, and opens the project Discord.</li>
      </ul>

      <h2>0.2.5 — 23 December 2026</h2>
      <ul>
        <li>Mellowtel native dialogs: the title now shows the app name, not the internal name.</li>
        <li>The current version is shown in the window title bar, next to the app name.</li>
      </ul>

      <h2>0.2.4 — 23 December 2026</h2>
      <ul>
        <li>Sidebar reorganized: the game selector comes first, then the accounts, then the other options.</li>
      </ul>

      <h2>0.2.3 — 22 December 2026</h2>
      <ul>
        <li>First launch: the app shows the Mellowtel consent prompt before turning support on. Nothing is shared unless the user accepts, and the SDK starts only after the choice.</li>
        <li>Support section in the panel: support switch, explanation of Mellowtel, links to Terms and Privacy, and the Manage consent button to turn sharing on or off at any time.</li>
      </ul>

      <h2>0.2.2 — 20 December 2026</h2>
      <ul>
        <li>Poke Idle World accounts open straight in the game: the World address is back to /play?ref=QS84C9H.</li>
      </ul>

      <h2>0.2.1 — 20 December 2026</h2>
      <ul>
        <li>Lower CPU use: HUD read every 4 s, lighter readers and cards that redraw only when data changes.</li>
        <li>Health check: a frozen or stalled screen reloads by itself, with a growing wait and a reload limit per account.</li>
        <li>Portable 0.2.1 builds of the three editions published along with the installers.</li>
      </ul>

      <h2>0.2.0 — 19 December 2026</h2>
      <ul>
        <li>Three editions: Poke Idle Manager (Multi), for PokeIdle.io and Poke Idle World; PIW, for Poke Idle World only; and PI.IO, for PokeIdle.io only.</li>
        <li>Background automatic update, with download and a "Restart and update" button.</li>
        <li>PIW keeps the accounts and sessions of the old version.</li>
        <li>Up to 4 accounts per game, six themes, 24 h history with CSV export and settings backup.</li>
      </ul>

      <h2>0.1.13 — 17 December 2026</h2>
      <ul>
        <li>Support popup fixed: the text shows in full in all themes.</li>
        <li>The support button resets when the popup closes by link, resize, minimize or focus loss.</li>
        <li>Esc inside the popup also closes it.</li>
      </ul>

      <h2>0.1.12 — 17 December 2026</h2>
      <ul>
        <li>Two-row top bar, with the "More options" panel for alerts, look, data and help.</li>
        <li>No system menu bar. The actions are in the app and in the Quit button.</li>
        <li>The "Learn more" notice shows over the accounts without hiding them.</li>
        <li>Top bar fixed in the Pokémon and Windows XP themes.</li>
        <li>Correct live counter and faster live loading.</li>
        <li>The app opens only once, comes back from the tray and shows the tray icon.</li>
        <li>Maps with a suffix, such as ancient_pupitar, show the right Pokémon.</li>
      </ul>

      <h2>0.1.11 — 16 December 2026</h2>
      <ul>
        <li>Electron updated to version 45.7.0, with security and stability fixes.</li>
        <li>More reliable site e-mail delivery, such as password recovery and problem reports.</li>
        <li>The installer no longer carries internal site settings.</li>
      </ul>

      <h2>0.1.10 — 15 December 2026</h2>
      <ul>
        <li>Optional platform account: sign up, log in, log out and delete the account in the app.</li>
        <li>Four skins unlocked with a logged-in account: Windows 95/98, Windows XP, Pokémon and Game Boy Color.</li>
        <li>Problem reports sent from the app itself.</li>
        <li>Time limits on sends and a clearer notice about the platform account e-mail.</li>
      </ul>

      <h2>0.1.9 — 15 December 2026</h2>
      <ul>
        <li>The app downloads the new installer and opens it with one click.</li>
        <li>30-day history per account, with a button to export it as CSV.</li>
        <li>The card shows the character level and the active Pokémon level, with the base species image.</li>
        <li>Session, auto bonus, reconnect and live mosaic are more stable.</li>
        <li>Error log on the computer and safer backup import.</li>
      </ul>

      <h2>0.1.8 — 15 December 2026</h2>
      <ul>
        <li>The app shows each ad only in the countries marked in the site panel. Users outside those countries do not see the ad.</li>
        <li>Partner texts in the app follow the site pattern.</li>
      </ul>

      <h2>0.1.7 — 15 December 2026</h2>
      <ul>
        <li>Support button at the top of the app: turns the Mellowtel support on and off. "Learn more" explains how it works.</li>
        <li>The site panel saves partners and streamers again.</li>
        <li>GIF and panel picture on the site with generic account names.</li>
      </ul>

      <h2>0.1.6 — 15 December 2026</h2>
      <ul>
        <li>The app speaks English: there is a language button in the header. The choice is saved.</li>
        <li>Button to report a problem by e-mail, with the version and the system already written.</li>
        <li>Keyboard shortcuts: 1 to 4 open the account; G, D and U change the layout.</li>
      </ul>

      <h2>0.1.5 — 15 December 2026</h2>
      <ul>
        <li>The app warns when a new version is out, with a button that opens the download.</li>
        <li>The warning is checked once a day and can be dismissed until the next version.</li>
        <li>24 h XP chart on each account card.</li>
        <li>The partner at the top of the app changes every 1 minute, not on every state read.</li>
      </ul>

      <h2>0.1.4 — 14 December 2026</h2>
      <ul>
        <li>The app reads partners and partner streamers from the site. The list changes in the panel, with no app update.</li>
        <li>Potions and balls field readable in the light theme.</li>
        <li>Check boxes and mouse hover follow the theme.</li>
      </ul>

      <h2>0.1.3 — 14 December 2026</h2>
      <ul>
        <li>The app got the same look as the site: paper, ink and two highlight colours.</li>
        <li>Light and dark theme in the app and on the site. The choice is saved.</li>
        <li>New screenshots of the panel, in the light theme.</li>
      </ul>

      <h2>0.1.2 — 14 December 2026</h2>
      <ul>
        <li>New project icon, in the app, the installer and the site.</li>
        <li>Site with a new look: paper, ink and two highlight colours.</li>
        <li>Real screenshots of the panel and a short GIF showing the accounts.</li>
      </ul>

      <h2>0.1.1 — 14 December 2026</h2>
      <ul>
        <li>The app warns when a new version is out. The warning shows in the app and opens the download page.</li>
        <li>The warning reads the <a href="/latest.json">latest.json</a> file on the site.</li>
      </ul>

      <h2>0.1.0 — 14 December 2026</h2>
      <p>First public version, for Windows 10 and 11, 64 bits.</p>
      <ul>
        <li>Up to 4 Poke Idle World accounts in one window.</li>
        <li>XP per hour, gold per hour, balance and 24 h history per account.</li>
        <li>Grid, spotlight or single account view.</li>
        <li>Live and cast bonus per account.</li>
        <li>Low item warning and account disconnect warning.</li>
        <li>Read only: the app does not click and does not send action to the game.</li>
        <li>Installer and portable version, with published SHA-256.</li>
      </ul>

      <h2>How to check the version</h2>
      <p>
        The version is in the file name and in the app header. The data of each file is in
        <a href="/downloads.json">downloads.json</a>.
      </p>

      <h2>Next versions</h2>
      <p>
        No date is set. When a new version is out, the item goes in here on the same day and the
        <a href="/sitemap.xml">sitemap</a> is updated.
      </p>
`,
});

// ---------------------------------------- first access, FAQ and check (EN)
const firstAccessEn = {
  arquivo: 'en/primeiro-acesso.html',
  url: '/en/first-access',
  pt: '/first-access',
  titulo: 'First access — the Poke Idle Manager guide',
  descricao:
    'The first access guide of the Poke Idle Manager shows each panel function in steps: accounts, layout, lives, alerts, appearance, data and options. It opens on first use, can be skipped and opened again with the ? button.',
  kicker: 'First access',
  h1: 'The first access guide',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Welcome', texto: 'On first use, the app opens a guide that shows what each part of the panel does. Use Next to continue and Skip to close it now.' },
    { titulo: 'Games', texto: 'Choose the game you want to see. The panel and the cards show only the accounts of the chosen game.' },
    { titulo: 'Accounts', texto: 'Click + Account and log in to the game. Each game accepts up to 4 accounts. On the cards you open, reload, mute, adjust the zoom and rename each account.' },
    { titulo: 'Layout', texto: 'Choose Grid, Spotlight or Single. Reload opens all of them again. Change the panel position and use Compact for smaller cards. Ctrl+Shift+L switches the layout.' },
    { titulo: 'Automatic lives', texto: 'Turn on Open lives automatically so the main account opens the official lives hidden and muted. Choose the lives limit and use Show lives to switch to the lives.' },
    { titulo: 'Performance', texto: 'Here you see the app CPU, memory and GPU use. Automatic reload reloads the pages when the memory goes above the limit you set (0 turns it off).' },
    { titulo: 'Alerts', texto: 'Turn on the warning for potions, balls or revives and choose the minimum number. Choose where the warning appears: Panel, Notices or Sound. With the Discord webhook, notices also go to your server.' },
    { titulo: 'Notices and summaries', texto: 'The Notices list shows what happened, with the time of each notice. When you come back, the panel shows the summary of the time away; once a day the daily summary and the last 7 days history appear.' },
    { titulo: 'Appearance', texto: 'Streamer mode hides the account names on screen, in notices and on Discord. Choose the Theme and the language in the EN, ES or PT button at the top.' },
    { titulo: 'Data', texto: 'Export history saves the last 24 h as CSV. Export backup keeps accounts and options, and Import backup brings everything back. Check for updates looks for a new version.' },
    { titulo: 'Support', texto: 'Support is optional: it uses a little of your unused internet through Mellowtel and generates a small revenue for the project. You turn it on and off whenever you want.' },
    { titulo: 'Options', texto: 'Keep awake stops Windows from suspending the app. Open with Windows starts the app with the system. Quit closes the app completely.' },
    { titulo: 'All set', texto: 'Now just use the panel. To see the guide again, click the ? button at the top of the panel.' },
  ],
};
PAGINAS_EN.push({
  ...firstAccessEn,
  jsonld: comoFazerEn(firstAccessEn),
  corpo: `
      <p>
        On first use, the app opens a guide that shows each panel function in steps.
        The current block is highlighted and the guide card appears beside it. The guide can be
        skipped at any time and opened again with the <b>?</b> button at the top of the panel.
      </p>
${listaPassos(firstAccessEn.passos)}

      <h2>What the guide covers</h2>
      <p>
        Games, accounts, layout, automatic lives, performance, alerts, notices and summaries,
        appearance, data, support and options. These are the same sections of the app panel.
      </p>

      <h2>After the install</h2>
      <p>
        See the <a href="/en/guide/install">install and check guide</a>, the
        <a href="/en/guide/four-accounts">four accounts guide</a> and the
        <a href="/en/faq">frequently asked questions</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Download installer</a>
        <a class="cta ghost" href="/en/guides">See the other guides</a>
      </p>
`,
});

const FAQ_EN = [
  {
    pergunta: 'Does the app play for me?',
    resposta: 'No. It sends no click and no action to the game. It only reads the numbers already on screen and organizes the lives you choose.',
  },
  {
    pergunta: 'Is it safe to add my account?',
    resposta: 'The login happens inside the app, on the official game page. The app does not see or store your password; it stores only the session that the game creates, on your computer.',
  },
  {
    pergunta: 'Do I have to pay anything?',
    resposta: 'No. The app is free. The project is kept by partner links and by optional support from people who want to help.',
  },
  {
    pergunta: 'What is the difference between Multi, PIW and PI.IO?',
    resposta: 'Multi is the main program and serves PokeIdle.io and Poke Idle World. PIW serves only Poke Idle World, with the data from the old version. PI.IO serves only PokeIdle.io.',
  },
  {
    pergunta: 'How many accounts can I use?',
    resposta: 'Up to 4 accounts per game. The app does not help to go past that limit.',
  },
  {
    pergunta: 'Does it work on Mac or mobile?',
    resposta: 'No. This version is only for Windows 10 and 11. The page you are seeing is only the guide and the download.',
  },
  {
    pergunta: 'Is the app official to the game?',
    resposta: 'No. It is an independent panel made by a player. It has no link to the PokeIdle.io or Poke Idle World creators.',
  },
];
PAGINAS_EN.push({
  arquivo: 'en/perguntas.html',
  url: '/en/faq',
  pt: '/faq',
  titulo: 'Frequently asked questions — Poke Idle Manager',
  descricao: 'Short answers about Poke Idle Manager: read only, account safety, price, difference between the editions, account limit and system.',
  kicker: 'Frequently asked questions',
  h1: 'Frequently asked questions',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${SITE}/en/faq#faq`,
    inLanguage: 'en',
    publisher: organizacao(),
    mainEntity: FAQ_EN.map((item) => ({
      '@type': 'Question',
      name: item.pergunta,
      acceptedAnswer: { '@type': 'Answer', text: item.resposta },
    })),
  },
  corpo: `
      <p>Short answers for the most common questions. Each answer also appears on the home page and in the MCP server.</p>
      <div class="box">
${FAQ_EN.map((item) => `        <h3 style="margin-top:0">${item.pergunta}</h3>\n        <p>${item.resposta}</p>`).join('\n')}
      </div>

      <h2>Where to read more</h2>
      <p>
        <a href="/en/guide/install">Install guide</a>,
        <a href="/en/guide/read-only">what the app reads from the game</a>,
        <a href="/en/first-access">first access</a> and
        <a href="/en/guides">all guides</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Download installer</a>
      </p>
`,
});

const conferirEn = {
  arquivo: 'en/conferir.html',
  url: '/en/verify',
  pt: '/verify',
  titulo: 'Check the downloaded file (SHA-256) — Poke Idle Manager',
  descricao:
    'Check in your own browser that the downloaded Poke Idle Manager installer or portable file matches the published one: the site computes the SHA-256 of your file and compares it with the official value.',
  kicker: 'File check',
  h1: 'Check the downloaded file',
};
PAGINAS_EN.push({
  ...conferirEn,
  jsonld: artigoEn(conferirEn),
  corpo: `
      <p>
        Choose the .exe file you downloaded. Your browser computes the SHA-256 of the file
        and compares it with the value published in <a href="/downloads.json">downloads.json</a>.
        The file is not sent anywhere: the calculation happens on your computer.
      </p>

      <div class="box">
        <p><label for="arquivo"><b>Downloaded file</b></label></p>
        <p style="margin-top:8px"><input id="arquivo" type="file" accept=".exe" /></p>
        <p id="resultado" style="margin-top:10px">No file chosen.</p>
      </div>

      <h2>Published hashes</h2>
      <div class="box">
        <p id="lista-hashes">Loading downloads.json...</p>
      </div>

      <p>
        The check also works in PowerShell:
        <code>Get-FileHash .\\NOME-DO-ARQUIVO.exe -Algorithm SHA256</code>.
        If the value does not match, delete the file and download it again from the site.
      </p>

      <script>
        (function () {
          var lista = document.getElementById('lista-hashes');
          var resultado = document.getElementById('resultado');
          var campo = document.getElementById('arquivo');
          var arquivos = [];

          function hex(buffer) {
            return Array.from(new Uint8Array(buffer))
              .map(function (b) { return b.toString(16).padStart(2, '0') })
              .join('');
          }

          fetch('/downloads.json')
            .then(function (r) { return r.json() })
            .then(function (dados) {
              arquivos = dados.arquivos || [];
              lista.innerHTML = '';
              arquivos.forEach(function (item) {
                var p = document.createElement('p');
                p.style.margin = '0 0 8px';
                p.style.overflowWrap = 'anywhere';
                p.textContent = item.nome + ': ' + item.sha256;
                lista.appendChild(p);
              });
            })
            .catch(function () {
              lista.textContent = 'Could not read downloads.json. Reload the page.';
            });

          campo.addEventListener('change', function () {
            var arquivo = campo.files && campo.files[0];
            if (!arquivo) { resultado.textContent = 'No file chosen.'; return; }
            if (!window.crypto || !window.crypto.subtle) {
              resultado.textContent = 'This browser cannot compute SHA-256. Use PowerShell.';
              return;
            }
            resultado.textContent = 'Computing SHA-256 of ' + arquivo.name + '...';
            arquivo.arrayBuffer()
              .then(function (buffer) { return window.crypto.subtle.digest('SHA-256', buffer) })
              .then(function (hash) {
                var valor = hex(hash);
                var nome = arquivo.name.toLowerCase();
                var item = arquivos.find(function (a) { return a.nome.toLowerCase() === nome });
                if (item && item.sha256 === valor) {
                  resultado.textContent = 'OK: the file ' + arquivo.name + ' matches the published one (SHA-256 ' + valor + ').';
                } else if (item) {
                  resultado.textContent = 'DIFFERENT: the SHA-256 of ' + arquivo.name + ' is ' + valor + ', but the published one is ' + item.sha256 + '. Delete the file and download it again.';
                } else if (arquivos.some(function (a) { return a.sha256 === valor })) {
                  resultado.textContent = 'OK: the SHA-256 of ' + arquivo.name + ' matches a published file (' + valor + ').';
                } else {
                  resultado.textContent = 'NO MATCH: the SHA-256 of ' + arquivo.name + ' is ' + valor + ' and it is not in downloads.json.';
                }
              })
              .catch(function (erro) {
                resultado.textContent = 'Could not read the file: ' + erro.message;
              });
          });
        })();
      </script>
`,
});

// ------------------------------------------------------------- español (/es/)
// Las páginas en español repiten el contenido de las principales páginas en
// portugués. El diseño es el mismo; cambian el menú, el pie y el idioma.
const MENU_ES = [
  ['/es/', 'Inicio'],
  ['/es/guias', 'Guías'],
  ['/es/requisitos', 'Requisitos'],
  ['/es/comparacion', 'Comparación'],
  ['/es/changelog', 'Cambios'],
  ['/', 'Português'],
  ['/en/', 'English'],
];

const RODAPE_ES = [
  ['/es/guias', 'Guías'],
  ['/es/requisitos', 'Requisitos'],
  ['/es/comparacion', 'Comparación'],
  ['/es/changelog', 'Cambios'],
  ['/es/guia/instalacion', 'Instalación'],
  ['/es/guia/solo-lectura', 'Lo que lee la app'],
  ['/es/guia/cuatro-cuentas', 'Cuatro cuentas'],
  ['/es/primer-acceso', 'Primer acceso'],
  ['/es/preguntas', 'Preguntas'],
  ['/es/verificar', 'Comprobar archivo'],
  ['/', 'Português'],
  ['/en/', 'English'],
];

function layoutEs(p) {
  const canonical = `${SITE}${p.url}`;
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${p.titulo}</title>
    <meta name="description" content="${p.descricao}" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="pt-BR" href="${SITE}${p.pt}" />
    <link rel="alternate" hreflang="en" href="${SITE}${p.en}" />
    <link rel="alternate" hreflang="es" href="${canonical}" />
    <link rel="alternate" hreflang="x-default" href="${SITE}${p.pt}" />
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="icon" href="/favicon.png" type="image/png" sizes="512x512" />
    <meta name="theme-color" content="#0f141a" />
    <meta name="robots" content="index, follow" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Poke Idle Manager" />
    <meta property="og:title" content="${p.titulo}" />
    <meta property="og:description" content="${p.descricao}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}/og-image.png" />
    <script type="application/ld+json">
${JSON.stringify(p.jsonld, null, 2)}
    </script>
    <style>${CSS}    </style>
    <link rel="stylesheet" href="/estilo.css?v=7" />
    <script src="/tema.js?v=3" defer></script>
    <script src="/cliques.js" defer></script>
  </head>
  <body>
    <header>
      <div class="wrap bar">
        <a class="brand" href="/es/"><span class="ball"></span><strong>Poke Idle Manager</strong></a>
        <nav>
${MENU_ES.map(([url, nome]) => `          <a href="${url}">${nome}</a>`).join('\n')}
        </nav>
      </div>
    </header>

    <main class="wrap">
      <p class="kicker">${p.kicker}</p>
      <h1>${p.h1}</h1>
      <p class="date">Última actualización: ${dataLonga('es')}</p>
${p.corpo}
${p.arquivo === 'en/index.html' ? blocoNovidades('en', webDir) : p.arquivo === 'es/index.html' ? blocoNovidades('es', webDir) : ''}
    </main>

    <footer>
      <div class="wrap">
        Poke Idle Manager es un panel independiente. No está afiliado a los creadores de PokeIdle.io ni de Poke Idle World.
        <nav style="margin-top:8px">
${RODAPE_ES.map(([url, nome]) => `          <a href="${url}">${nome}</a>`).join('\n')}
        </nav>
      </div>
    </footer>
  </body>
</html>
`;
}

function artigoEs(p, tipo = 'Article') {
  return {
    '@context': 'https://schema.org',
    '@type': tipo,
    '@id': `${SITE}${p.url}#article`,
    headline: p.h1,
    description: p.descricao,
    inLanguage: 'es',
    datePublished: HOJE,
    dateModified: HOJE,
    mainEntityOfPage: `${SITE}${p.url}`,
    author: { '@type': 'Person', name: 'charles_zarde', url: TWITCH },
    publisher: organizacao(),
    image: `${SITE}/og-image.png`,
  };
}

function comoFazerEs(p) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${SITE}${p.url}#steps`,
    name: p.h1,
    description: p.descricao,
    inLanguage: 'es',
    totalTime: p.tempo || 'PT5M',
    step: p.passos.map((passo, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: passo.titulo,
      text: passo.texto,
    })),
  };
}

const DOWNLOADS_ES = `
      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Descargar instalador</a>
      </p>`;

const PAGINAS_ES = [];

PAGINAS_ES.push({
  arquivo: 'es/index.html',
  url: '/es/',
  pt: '/',
  en: '/en/',
  titulo: 'Poke Idle Manager — 4 cuentas de Poke Idle World y PokeIdle.io',
  descricao:
    'App gratis para Windows 10 y 11 que muestra hasta 4 cuentas por juego de Poke Idle World y PokeIdle.io en una ventana: XP por hora, oro, ítems y bono de directo. Solo lee el juego.',
  kicker: 'Español',
  h1: 'PokeIdle.io y Poke Idle World en una ventana',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE}/es/#pagina`,
    name: 'Poke Idle Manager (Español)',
    url: `${SITE}/es/`,
    inLanguage: 'es',
    datePublished: '2026-12-17',
    dateModified: HOJE,
    publisher: organizacao(),
  },
  corpo: `
      <p>
        Poke Idle Manager es una app gratis para Windows 10 y 11. Muestra hasta 4 cuentas por
        juego de PokeIdle.io y Poke Idle World en una ventana: XP por hora, oro, ítems y bono de directo.
      </p>

      <div class="box">
        <p>
          La app lee el juego. No hace clic, no automatiza y no juega por ti. Toda acción
          dentro del juego es tuya.
        </p>
      </div>

      <h2>Datos principales</h2>
      <ul>
        <li>App de escritorio gratis para Windows 10 y 11, 64 bits.</li>
        <li>PokeIdle.io y Poke Idle World en la misma app (edición Multi).</li>
        <li>Hasta 4 cuentas por juego.</li>
        <li>No guarda correo ni contraseña del juego. Solo la sesión del juego queda en tu computadora.</li>
        <li>Vista en cuadrícula, destacada o de una sola cuenta.</li>
        <li>Historial de las últimas 24 horas por cuenta.</li>
        <li>Sin apuestas y sin anuncios de juegos de azar.</li>
      </ul>

      <h2>Descarga</h2>

      <p>Versión ${VERSAO} para Windows 10 y 11, 64 bits. Poke Idle Manager es la edición principal y atiende PokeIdle.io y Poke Idle World. PIW y PI.IO son ediciones separadas para un solo juego. Cada edición también tiene versión portátil, publicada en esta página.</p>

      <div class="box">
        <p class="kicker" style="margin:0 0 4px">Edición principal · recomendada</p>
        <h3 style="margin-top:0">Poke Idle Manager (Multi) — PokeIdle.io y Poke Idle World</h3>
        <p>La app principal atiende los dos juegos, con hasta 4 cuentas por juego. Usa esta edición si juegas PokeIdle.io, Poke Idle World o los dos.</p>
        <p style="margin-top:10px"><a class="cta" style="margin-top:0" href="${SETUP_MULTI.rel}" download>Descargar Poke Idle Manager (.exe)</a></p>
        <p style="margin-top:10px">Tamaño: ${SETUP_MULTI.mb.replace('.', ',')} MB (${SETUP_MULTI.bytes} bytes).</p>
        <p>SHA-256: <code>${SETUP_MULTI.sha256}</code></p>
      </div>

      <div class="box">
        <h3 style="margin-top:0">PIW — solo Poke Idle World</h3>
        <p>Edición separada para Poke Idle World. Usa la misma carpeta de datos de la versión anterior y conserva tus cuentas.</p>
        <p style="margin-top:10px"><a class="cta" style="margin-top:0" href="${SETUP_PIW.rel}" download>Descargar PIW (.exe)</a></p>
        <p style="margin-top:10px">Tamaño: ${SETUP_PIW.mb.replace('.', ',')} MB (${SETUP_PIW.bytes} bytes).</p>
        <p>SHA-256: <code>${SETUP_PIW.sha256}</code></p>
      </div>

      <div class="box">
        <h3 style="margin-top:0">PI.IO — solo PokeIdle.io</h3>
        <p>Edición separada solo para PokeIdle.io.</p>
        <p style="margin-top:10px"><a class="cta" style="margin-top:0" href="${SETUP_PIO.rel}" download>Descargar PI.IO (.exe)</a></p>
        <p style="margin-top:10px">Tamaño: ${SETUP_PIO.mb.replace('.', ',')} MB (${SETUP_PIO.bytes} bytes).</p>
        <p>SHA-256: <code>${SETUP_PIO.sha256}</code></p>
      </div>

      <div class="box">
        <h3 style="margin-top:0">Versión portátil (.exe sin instalación)</h3>
        <p>No instala ni crea atajo: solo abre el archivo. Mismas funciones que el instalador.</p>
        <p style="margin-top:10px">
          <a class="cta" style="margin-top:0" href="${PORT_MULTI.rel}" download>Multi portátil (.exe)</a>
          <a class="cta ghost" href="${PORT_PIW.rel}" download>PIW portátil (.exe)</a>
          <a class="cta ghost" href="${PORT_PIO.rel}" download>PI.IO portátil (.exe)</a>
        </p>
      </div>

      <p style="margin-top:14px">
        Para comprobar un archivo, ejecuta <code>Get-FileHash .\\${SETUP_MULTI.nome} -Algorithm SHA256</code> en PowerShell.
        Windows SmartScreen puede avisar en el primer uso, porque la app todavía no tiene firma de código paga.
        Haz clic en "Más información" y luego en "Ejecutar de todas formas". Los mismos datos están en
        <a href="/downloads.json">downloads.json</a>.
      </p>

      <h2>Dónde leer más</h2>
      <p>
        <a href="/es/guias">Guías</a>, <a href="/es/requisitos">requisitos</a>,
        <a href="/es/comparacion">comparación</a> y <a href="/es/changelog">cambios</a>.
        Guías individuales: <a href="/es/guia/cuatro-cuentas">cuatro cuentas</a>,
        <a href="/es/guia/xp-por-hora">XP por hora</a>,
        <a href="/es/guia/bono-directo">bono de directo</a>,
        <a href="/es/guia/instalacion">instalación</a> y
        <a href="/es/guia/solo-lectura">lo que lee la app</a>.
        Para agentes de IA hay un servidor MCP de solo lectura en <a href="/mcp">/mcp</a> y
        una guía en <a href="/llms.txt">llms.txt</a>.
      </p>

      <h2>Contacto</h2>
      <p>
        Correo: <a href="mailto:${EMAIL}">${EMAIL}</a>. El proyecto existe solo en internet:
        sin teléfono y sin dirección comercial. Perfil del creador:
        <a href="${TWITCH}" target="_blank" rel="noopener">twitch.tv/charles_zarde</a>.
      </p>
`,
});

PAGINAS_ES.push({
  arquivo: 'es/guias.html',
  url: '/es/guias',
  pt: '/guides',
  en: '/en/guides',
  titulo: 'Guías — Poke Idle Manager',
  descricao: 'Cinco guías cortas del Poke Idle Manager: cuatro cuentas, XP por hora, bono de directo, instalación y lo que lee la app.',
  kicker: 'Guías',
  h1: 'Guías de la app',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${SITE}/es/guias#page`,
    name: 'Guías del Poke Idle Manager',
    inLanguage: 'es',
    datePublished: HOJE,
    dateModified: HOJE,
    publisher: organizacao(),
  },
  corpo: `
      <p>Cinco textos cortos. Cada uno cubre una parte de la app. Sin datos inventados.</p>

      <div class="cards">
        <a class="card" href="/es/guia/cuatro-cuentas"><b>Hasta 4 cuentas en una ventana</b><span>Cómo añadir, nombrar y cambiar de cuenta.</span></a>
        <a class="card" href="/es/guia/xp-por-hora"><b>XP por hora y oro</b><span>Qué significa cada número de la tarjeta.</span></a>
        <a class="card" href="/es/guia/bono-directo"><b>Bono de directo</b><span>Los 5 directos, los 2 destacados y el 35% o 25%.</span></a>
        <a class="card" href="/es/guia/instalacion"><b>Instalar y comprobar</b><span>Instalador ${VERSAO}, aviso de Windows y SHA-256.</span></a>
        <a class="card" href="/es/guia/solo-lectura"><b>Lo que lee la app</b><span>Solo lectura, sin clics, sin contraseña guardada y sin apuestas.</span></a>
      </div>

      <h2>Antes de empezar</h2>
      <p>Necesitas una cuenta de Poke Idle World y Windows 10 u 11, 64 bits. Mira los <a href="/es/requisitos">requisitos</a>.</p>
${DOWNLOADS_ES}
`,
});

PAGINAS_ES.push({
  arquivo: 'es/requisitos.html',
  url: '/es/requisitos',
  pt: '/requirements',
  en: '/en/requirements',
  titulo: 'Requisitos — Poke Idle Manager',
  descricao: `Lo que la app necesita para funcionar: Windows 10 u 11 de 64 bits, internet, una cuenta del juego y ${SETUP_MULTI.mbPt} MB de disco.`,
  kicker: 'Requisitos',
  h1: 'Lo que la app necesita',
  jsonld: artigoEs({ url: '/es/requisitos', h1: 'Lo que la app necesita', descricao: 'Sistema, espacio, conexión y cuenta necesarios para usar la app.' }, 'TechArticle'),
  corpo: `
      <p>La app es gratis y solo funciona en Windows. La tabla muestra lo que necesita.</p>

      <table>
        <thead><tr><th>Ítem</th><th>¿Necesario?</th><th>Detalle</th></tr></thead>
        <tbody>
          <tr><td><b>Windows 10 u 11</b></td><td class="sim">Sí</td><td>Versión de 64 bits.</td></tr>
          <tr><td><b>Internet</b></td><td class="sim">Sí</td><td>El juego corre en el navegador. Sin internet la cuenta no carga.</td></tr>
          <tr><td><b>Cuenta de PokeIdle.io o Poke Idle World</b></td><td class="sim">Sí</td><td>La app no crea cuentas.</td></tr>
          <tr><td><b>${SETUP_MULTI.mbPt} MB libres</b></td><td class="sim">Sí</td><td>Tamaño del instalador.</td></tr>
          <tr><td><b>Registro en el sitio</b></td><td class="sim">Opcional</td><td>El registro es opcional, en la app. Pide correo y contraseña; el sitio guarda el hash de la contraseña.</td></tr>
          <tr><td><b>Pago o tarjeta</b></td><td class="nao">No</td><td>La app es gratis.</td></tr>
          <tr><td><b>macOS, Linux, Android o iPhone</b></td><td class="nao">No</td><td>Esta versión es solo para Windows.</td></tr>
        </tbody>
      </table>

      <h2>Cuentas</h2>
      <p>La app muestra hasta 4 cuentas por juego. Cada cuenta tiene su propia sesión del juego.</p>

      <h2>Primer uso</h2>
      <p>
        Windows SmartScreen puede avisar en el primer uso, porque la app no tiene firma de
        código paga. Los pasos están en la <a href="/es/guia/instalacion">guía de instalación</a>.
      </p>
${DOWNLOADS_ES}
`,
});

PAGINAS_ES.push({
  arquivo: 'es/comparacion.html',
  url: '/es/comparacion',
  pt: '/comparison',
  en: '/en/comparison',
  titulo: 'Comparación — la app frente a cuatro pestañas',
  descricao: 'Diferencias entre cuatro pestañas del juego y el Poke Idle Manager. También las diferencias entre las tres ediciones: Multi, PIW y PI.IO.',
  kicker: 'Comparación',
  h1: 'Cuatro pestañas o la app',
  jsonld: artigoEs({ url: '/es/comparacion', h1: 'Cuatro pestañas o la app', descricao: 'Comparación entre cuatro pestañas del juego y la app. Y entre las tres ediciones: Multi, PIW y PI.IO.' }),
  corpo: `
      <p>Esta página compara dos formas de ver tus cuentas. Las dos usan tu cuenta del juego. Ninguna hace clic en el juego por ti.</p>

      <table>
        <thead><tr><th>Ítem</th><th>Cuatro pestañas</th><th>Poke Idle Manager</th></tr></thead>
        <tbody>
          <tr><td><b>Ventanas en pantalla</b></td><td>Cuatro pestañas o ventanas</td><td>Una ventana con las cuentas juntas</td></tr>
          <tr><td><b>XP por hora</b></td><td>Una pestaña a la vez</td><td>Las cuatro cuentas a la vez</td></tr>
          <tr><td><b>Historial de 24 h</b></td><td>Ninguno</td><td>Gráfico por cuenta</td></tr>
          <tr><td><b>Aviso de ítems bajos</b></td><td>Ninguno</td><td>Avisa antes de que el farm se detenga</td></tr>
          <tr><td><b>Aviso de desconexión</b></td><td>Lo ves cuando miras</td><td>Avisa e intenta reconectar</td></tr>
          <tr><td><b>Bono de directo</b></td><td>Lo revisas cuenta por cuenta</td><td>Muestra el bono de cada cuenta</td></tr>
          <tr><td><b>Clics en el juego</b></td><td class="nao">No</td><td class="nao">No</td></tr>
          <tr><td><b>Contraseña guardada</b></td><td class="nao">No</td><td class="nao">No</td></tr>
          <tr><td><b>Límite de cuentas</b></td><td>4 por juego, por las reglas del juego</td><td>4 por juego, por las reglas del juego</td></tr>
        </tbody>
      </table>

      <h2>Las tres ediciones</h2>
      <table>
        <thead><tr><th>Ítem</th><th>Multi (principal)</th><th>PIW</th><th>PI.IO</th></tr></thead>
        <tbody>
          <tr><td><b>Juegos</b></td><td>PokeIdle.io y Poke Idle World</td><td>Solo Poke Idle World</td><td>Solo PokeIdle.io</td></tr>
          <tr><td><b>Datos de la versión anterior</b></td><td class="nao">No</td><td class="sim">Sí</td><td class="nao">No</td></tr>
          <tr><td><b>Tamaño</b></td><td>${SETUP_MULTI.mbPt} MB</td><td>${SETUP_MULTI.mbPt} MB</td><td>${SETUP_MULTI.mbPt} MB</td></tr>
          <tr><td><b>Precio</b></td><td>Cero</td><td>Cero</td><td>Cero</td></tr>
        </tbody>
      </table>

      <p>Los tres instaladores tienen un SHA-256 publicado. Mira la <a href="/es/guia/instalacion">guía de instalación</a>.</p>
`,
});

PAGINAS_ES.push({
  arquivo: 'es/guia-instalacion.html',
  url: '/es/guia/instalacion',
  pt: '/guide/install',
  en: '/en/guide/install',
  titulo: 'Guía: instalar el Poke Idle Manager y comprobar el archivo',
  descricao: 'Cómo instalar el Poke Idle Manager en Windows 10 u 11, pasar el aviso de SmartScreen y comprobar el SHA-256.',
  kicker: 'Guía',
  h1: 'Instalar y comprobar',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${SITE}/es/guia/instalacion#steps`,
    name: 'Instalar el Poke Idle Manager',
    description: 'Instalar la app y comprobar el SHA-256.',
    inLanguage: 'es',
    totalTime: 'PT5M',
    step: [
      { '@type': 'HowToStep', position: 1, name: 'Elige la edición', text: 'Multi es la edición principal y atiende PokeIdle.io y Poke Idle World. PIW y PI.IO atienden un solo juego.' },
      { '@type': 'HowToStep', position: 2, name: 'Descarga del sitio', text: `Descarga en pokeidlemanager.com. El instalador tiene ${SETUP_MULTI.mbPt} MB.` },
      { '@type': 'HowToStep', position: 3, name: 'Pasa el aviso de Windows', text: 'Si aparece SmartScreen, haz clic en Más información y luego en Ejecutar de todas formas.' },
      { '@type': 'HowToStep', position: 4, name: 'Comprueba el SHA-256', text: 'En PowerShell, ejecuta Get-FileHash y compara con el valor del sitio.' },
    ],
  },
  corpo: `
      <p>La app se instala desde un archivo .exe de ${SETUP_MULTI.mbPt} MB. Sin instalador de terceros, sin anuncio y sin registro obligatorio.</p>

      <h2>Pasos</h2>
      <ol>
        <li><b>Elige la edición.</b> Multi es la edición principal y atiende PokeIdle.io y Poke Idle World. PIW y PI.IO atienden un solo juego.</li>
        <li><b>Descarga del sitio.</b> Descarga en pokeidlemanager.com. El instalador tiene ${SETUP_MULTI.mbPt} MB.</li>
        <li><b>Pasa el aviso de Windows.</b> Haz clic en Más información y luego en Ejecutar de todas formas.</li>
        <li><b>Instala.</b> El instalador crea el acceso directo.</li>
        <li><b>Comprueba el SHA-256.</b> En PowerShell, ejecuta <code>Get-FileHash .\\${SETUP_MULTI.nome} -Algorithm SHA256</code> y compara con el valor de abajo.</li>
      </ol>

      <h2>SHA-256 de los archivos</h2>
      <div class="box">
        <p>Multi (principal):<br /><code>${SETUP_MULTI.sha256}</code></p>
        <p style="margin-top:8px">PIW:<br /><code>${SETUP_PIW.sha256}</code></p>
        <p style="margin-top:8px">PI.IO:<br /><code>${SETUP_PIO.sha256}</code></p>
      </div>
      <p>Si el valor no coincide, borra el archivo y descarga de nuevo. Los mismos datos están en <a href="/downloads.json">downloads.json</a>.</p>

      <h2>Cómo quitar</h2>
      <p>El instalador se quita desde el panel de Windows, en Aplicaciones.</p>
${DOWNLOADS_ES}
`,
});

PAGINAS_ES.push({
  arquivo: 'es/guia-seguridad.html',
  url: '/es/guia/solo-lectura',
  pt: '/guide/read-only',
  en: '/en/guide/read-only',
  titulo: 'Guía: lo que lee la app y lo que no hace',
  descricao: 'El Poke Idle Manager solo lee el juego. Mira lo que lee, lo que no hace y por qué el sitio nunca pide tu contraseña.',
  kicker: 'Guía',
  h1: 'Lo que lee la app',
  jsonld: artigoEs({ url: '/es/guia/solo-lectura', h1: 'Lo que lee la app', descricao: 'Lo que la app lee del juego y lo que nunca hace.' }),
  corpo: `
      <p>Una regla sostiene toda la app: nunca actúa en el juego. Solo lee lo que el juego muestra.</p>

      <h2>Lo que lee</h2>
      <ul>
        <li>XP por hora, oro, pociones y bolas de cada cuenta.</li>
        <li>Bono de directo y de cast que el juego muestra arriba.</li>
        <li>Qué canales de directo el juego está contando en ese momento.</li>
        <li>Pokémon y mapa activos, con la imagen de la Pokédex.</li>
      </ul>

      <h2>Lo que nunca hace</h2>
      <ul>
        <li>No hace clic, no captura y no juega por ti.</li>
        <li>No guarda correo, contraseña ni datos de pago.</li>
        <li>No crea cuentas y no vende ítems.</li>
        <li>No tiene bot de apuestas y no tiene juegos de azar.</li>
      </ul>

      <h2>Dónde queda la sesión</h2>
      <p>
        La app guarda solo la sesión que el juego crea, en tu computadora. La cuenta de la
        plataforma es opcional y guarda correo y hash de la contraseña en el servidor.
      </p>

      <h2>Límite de cuentas</h2>
      <p>La app muestra hasta 4 cuentas por juego. La app no ayuda a pasar ese límite.</p>
`,
});

PAGINAS_ES.push({
  arquivo: 'es/guia-cuatro-cuentas.html',
  url: '/es/guia/cuatro-cuentas',
  pt: '/guia-4-contas.html',
  en: '/en/guide/four-accounts',
  titulo: 'Guía: hasta 4 cuentas por juego en una ventana',
  descricao: 'Paso a paso para abrir hasta 4 cuentas por juego en el Poke Idle Manager, elegir la vista y cambiar entre las cuentas.',
  kicker: 'Guía',
  h1: 'Cuatro cuentas en una ventana',
  jsonld: artigoEs({ url: '/es/guia/cuatro-cuentas', h1: 'Cuatro cuentas en una ventana', descricao: 'Cómo añadir, nombrar y cambiar hasta 4 cuentas en la app.' }),
  corpo: `
      <p>La app está hecha para quien usa más de una cuenta. Este es el orden que funciona mejor la primera vez.</p>

      <h2>Pasos</h2>
      <ol>
        <li><b>Descarga y abre la app.</b> Descarga la edición principal (Multi) e instálala en Windows.</li>
        <li><b>Haz clic en + Cuenta.</b> La app abre el juego en un panel propio. Cada cuenta tiene un panel.</li>
        <li><b>Inicia sesión una vez.</b> Entra en el juego dentro del panel. La app no ve ni guarda tu contraseña.</li>
        <li><b>Repite hasta 4 cuentas.</b> El límite es 4 cuentas por juego.</li>
        <li><b>Elige la vista.</b> Cuadrícula muestra cuatro marcos. Destacada muestra una cuenta grande. Única muestra solo la cuenta elegida.</li>
      </ol>

      <h2>Vistas</h2>
      <ul>
        <li><b>Cuadrícula:</b> cuatro marcos del juego uno al lado del otro.</li>
        <li><b>Destacada:</b> una cuenta grande y las otras pequeñas.</li>
        <li><b>Única:</b> solo la cuenta elegida en la pantalla.</li>
      </ul>

      <h2>Qué muestra cada cuenta</h2>
      <p>
        Nombre, XP por hora, oro por hora, saldo, pociones y bolas. La app también muestra el bono
        de directo de cada cuenta. Mira la <a href="/es/guia/xp-por-hora">guía de XP por hora y oro</a>
        y la <a href="/es/guia/bono-directo">guía del bono de directo</a>.
      </p>

      <h2>Límite</h2>
      <p>Hasta 4 cuentas por juego. La app no ayuda a pasar ese límite.</p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Descargar instalador</a>
        <a class="cta ghost" href="/es/guias">Ver las otras guías</a>
      </p>
`,
});

PAGINAS_ES.push({
  arquivo: 'es/guia-xp.html',
  url: '/es/guia/xp-por-hora',
  pt: '/guia-xp.html',
  en: '/en/guide/xp-per-hour',
  titulo: 'Guía: XP por hora, oro e historial de 24 h',
  descricao: 'Qué muestra cada número de la tarjeta de cuenta en el Poke Idle Manager: XP por hora, oro por hora, saldo, ítems e historial de 24 horas.',
  kicker: 'Guía',
  h1: 'XP por hora y oro',
  jsonld: artigoEs({ url: '/es/guia/xp-por-hora', h1: 'XP por hora y oro', descricao: 'Qué significa cada número de la tarjeta de cuenta.' }),
  corpo: `
      <p>La app no calcula el juego. Muestra los números que el juego ya envía a tu computadora y los separa por cuenta.</p>

      <h2>Pasos</h2>
      <ol>
        <li><b>Abre la app e inicia sesión en la cuenta.</b> El juego empieza a enviar los números de la cuenta.</li>
        <li><b>Lee la tarjeta de la cuenta.</b> La tarjeta muestra XP por hora, oro por hora, saldo, pociones y bolas.</li>
        <li><b>Mira el historial.</b> El gráfico muestra las últimas 24 horas de la cuenta.</li>
      </ol>

      <h2>Qué significa cada número</h2>
      <table>
        <thead><tr><th>Número</th><th>Significado</th></tr></thead>
        <tbody>
          <tr><td><b>XP/h</b></td><td>Cuánto XP gana la cuenta por hora.</td></tr>
          <tr><td><b>Oro/h</b></td><td>Cuánto oro gana la cuenta por hora.</td></tr>
          <tr><td><b>Saldo</b></td><td>El total de XP y de oro de la cuenta en ese momento.</td></tr>
          <tr><td><b>Ítems</b></td><td>Pociones y bolas que la cuenta todavía tiene.</td></tr>
          <tr><td><b>Historial de 24 h</b></td><td>Cómo cambió la ganancia de la cuenta en las últimas 24 horas.</td></tr>
        </tbody>
      </table>

      <h2>Cuándo aparece un guion</h2>
      <p>
        Un guion quiere decir que la cuenta todavía no envió datos. Pasa antes del inicio de sesión
        o cuando la cuenta se desconecta. La app avisa cuando la cuenta se desconecta e intenta reconectar.
      </p>

      <h2>Para qué sirve</h2>
      <p>
        Sirve para comparar las cuentas y ver cuál gana menos. La decisión de cambiar de mapa,
        ítem o directo sigue siendo tuya, dentro del juego. Mira también la
        <a href="/es/guia/cuatro-cuentas">guía de hasta 4 cuentas</a> y la
        <a href="/es/guia/bono-directo">guía del bono de directo</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Descargar instalador</a>
        <a class="cta ghost" href="/es/guias">Ver las otras guías</a>
      </p>
`,
});

PAGINAS_ES.push({
  arquivo: 'es/guia-bono-directo.html',
  url: '/es/guia/bono-directo',
  pt: '/guia-bonus-live.html',
  en: '/en/guide/live-bonus',
  titulo: 'Guía: bono de directo — 35% y 25%',
  descricao: 'Cómo funciona el bono de directo de Poke Idle World y cómo la app muestra el bono de cada cuenta: 5 directos, 2 destacados, 35% o 25%.',
  kicker: 'Guía',
  h1: 'Bono de directo',
  jsonld: artigoEs({ url: '/es/guia/bono-directo', h1: 'Bono de directo', descricao: 'Cómo funciona el bono de directo y cómo la app lo muestra.' }),
  corpo: `
      <p>El bono de directo es del juego, no de la app. La app solo muestra el bono y la lista de directos que el juego está contando.</p>

      <h2>Pasos</h2>
      <ol>
        <li><b>Mira el bono en la tarjeta.</b> Cada cuenta muestra el bono de directo y el de cast que el juego está pagando.</li>
        <li><b>Revisa los directos contados.</b> La app muestra qué directos el juego está contando en ese momento.</li>
        <li><b>Activa la elección automática.</b> Con la opción activa, la app elige y abre los directos por sí sola.</li>
      </ol>

      <h2>Cómo suma el juego</h2>
      <p>El juego suma los directos abiertos de una plataforma a la vez, hasta 5 canales. Los directos destacados pagan más.</p>

      <h2>Los dos valores</h2>
      <table>
        <thead><tr><th>Directos en Twitch</th><th>Bono de XP</th></tr></thead>
        <tbody>
          <tr><td>5 directos con 2 destacados</td><td><b>35%</b></td></tr>
          <tr><td>5 directos sin destacado</td><td><b>25%</b></td></tr>
        </tbody>
      </table>

      <h2>Lo que la app no hace</h2>
      <p>
        La app no abre directos en tu lugar dentro del juego y no hace clic en el juego.
        Solo elige el orden de los canales en la lista de directos. Mira también la
        <a href="/es/guia/cuatro-cuentas">guía de hasta 4 cuentas</a> y la
        <a href="/es/guia/xp-por-hora">guía de XP por hora y oro</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Descargar instalador</a>
        <a class="cta ghost" href="/es/guias">Ver las otras guías</a>
      </p>
`,
});

PAGINAS_ES.push({
  arquivo: 'es/changelog.html',
  url: '/es/changelog',
  pt: '/changelog',
  en: '/en/changelog',
  titulo: 'Cambios — versiones de Poke Idle Manager',
  descricao: 'Versiones publicadas del Poke Idle Manager, con la fecha y lo que cambió en cada una.',
  kicker: 'Cambios',
  h1: 'Versiones publicadas',
  jsonld: artigoEs({ url: '/es/changelog', h1: 'Versiones publicadas', descricao: 'Historial de versiones de la app, con la fecha y los cambios.' }),
  corpo: `
      <p>La lista empieza en la primera versión pública. Nada se anuncia antes de estar en línea.</p>

      <h2>0.3.1 — 1 de enero de 2027</h2>
      <ul>
        <li>Resumen diario: el nombre de la cuenta queda en una línea y el detalle (caídas, vueltas, recargas, inicios de sesión y promedios) pasa a la línea de abajo cuando no cabe al lado. Antes el nombre quedaba apretado letra por letra y el texto se salía del ancho del panel. El mismo arreglo vale para el historial de resúmenes y para el resumen "Mientras estabas fuera".</li>
      </ul>

      <h2>0.3.0 — 26 de diciembre de 2026</h2>
      <ul>
        <li>Producción detenida: con la cuenta en ejecución, si el oro/h y el XP/h quedan en cero o muy por debajo del promedio reciente durante 5 minutos, la tarjeta muestra la etiqueta "Producción detenida" y el panel y Discord avisan una vez, con los valores y el promedio. El aviso desaparece cuando la producción vuelve a la normalidad.</li>
        <li>Resumen diario: una vez al día, el panel muestra un resumen de las últimas 24 h (caídas, vueltas, recargas, inicios de sesión, cuentas sin inicio de sesión y promedios de oro/h y XP/h) y, con webhook configurado, envía el mismo texto a Discord.</li>
        <li>Historial de resúmenes: el panel guarda los últimos 7 resúmenes diarios solo con contadores y promedios, sin nombres de cuentas, y compara el día más nuevo con el día anterior y con el promedio de los días anteriores.</li>
      </ul>

      <h2>0.2.9 — 25 de diciembre de 2026</h2>
      <ul>
        <li>Poke Idle World: ajuste interno en el inicio de sesión con Google. La app ahora solo vigila la ventana de inicio de sesión de Google en las cuentas del World, y la ventana sigue limitada al dominio de inicio de sesión de Google y al juego. El uso de la app no cambia.</li>
      </ul>

      <h2>0.2.8 — 25 de diciembre de 2026</h2>
      <ul>
        <li>Poke Idle World: el botón "Entrar con Google" vuelve a funcionar. La app ahora permite el popup de Google Identity Services, limitado al dominio de inicio de sesión de Google, y abre la ventana del juego sin Electron en el user agent.</li>
      </ul>

      <h2>0.2.7 — 25 de diciembre de 2026</h2>
      <ul>
        <li>Poke Idle World: las cuentas con la sesión guardada vencida ya no quedan presas en el mensaje "Sesión inválida o expirada". La app descarta la copia vencida y abre el inicio de sesión del juego.</li>
        <li>Poke Idle World: cuando el juego rechaza la sesión guardada, la app limpia los tokens de la página y recarga el juego para mostrar el inicio de sesión.</li>
      </ul>

      <h2>0.2.6 — 23 de diciembre de 2026</h2>
      <ul>
        <li>Consentimiento de Mellowtel: el pedido de consentimiento y el identificador ahora quedan en la carpeta de datos de cada edición. Antes quedaban en la carpeta antigua compartida por Multi, PIW y PI.IO.</li>
        <li>El icono propio vuelve a la ventana, la barra de tareas y la bandeja de la app instalada. Antes, el programa instalado mostraba el icono predeterminado de Electron.</li>
        <li>Cada instalación recibe un ID aleatorio anónimo, guardado solo en el computador del usuario. Junta las contagens diarias de la misma instalación para que el panel del sitio muestre usuarios únicos y días de uso, sin nombre, correo, IP ni cuenta del juego.</li>
        <li>Tarjetas de Pokeidle.io: cada cuenta tiene su propio vínculo e inicio de sesión en Twitch, porque el bono del juego es por cuenta. Las cuentas sin vínculo muestran solo una línea compacta con el botón "Entrar en Twitch".</li>
        <li>Panel de avisos: los avisos más recientes quedan arriba y los antiguos bajan cuando llega uno nuevo.</li>
        <li>Barra superior: un banner "Entra en nuestro Discord" queda a la izquierda, con el mismo tamaño que el área de apoyo, y abre el Discord del proyecto.</li>
      </ul>

      <h2>0.2.5 — 23 de diciembre de 2026</h2>
      <ul>
        <li>Diálogos nativos de Mellowtel: el título ahora muestra el nombre de la app, no el nombre interno.</li>
        <li>La versión actual aparece en la barra de título de la ventana, junto al nombre de la app.</li>
      </ul>

      <h2>0.2.4 — 23 de diciembre de 2026</h2>
      <ul>
        <li>Barra lateral reorganizada: el selector de juegos va primero, luego las cuentas y después de las demás opciones.</li>
      </ul>

      <h2>0.2.3 — 22 de diciembre de 2026</h2>
      <ul>
        <li>Primer inicio: la app muestra el pedido de consentimiento de Mellowtel antes de activar el apoyo. No se comparte nada sin aceptar, y el SDK solo inicia después del aceptar.</li>
        <li>Sección "Apoyo" en el panel: interruptor del apoyo, explicación de Mellowtel, enlaces a Términos y Privacidad y el botón "Gestionar consentimiento" para activar o desactivar la compartición cuando quieras.</li>
      </ul>

      <h2>0.2.2 — 20 de diciembre de 2026</h2>
      <ul>
        <li>Las cuentas de Poke Idle World abren directo en el juego: la dirección de World volvió a /play?ref=QS84C9H.</li>
      </ul>

      <h2>0.2.1 — 20 de diciembre de 2026</h2>
      <ul>
        <li>Menos uso de CPU: lectura del HUD cada 4 s, lectores más ligeros y tarjetas que solo se redibujan cuando cambian los datos.</li>
        <li>Verificación de salud: una pantalla trabada o parada se recarga sola, con espera creciente y límite de recargas por cuenta.</li>
        <li>Versiones portátiles 0.2.1 de las tres ediciones publicadas junto con los instaladores.</li>
      </ul>

      <h2>0.2.0 — 19 de diciembre de 2026</h2>
      <ul>
        <li>Tres ediciones: Poke Idle Manager (Multi), para PokeIdle.io y Poke Idle World; PIW, solo para Poke Idle World; y PI.IO, solo para PokeIdle.io.</li>
        <li>Actualización automática en segundo plano, con descarga y botón "Reiniciar y actualizar".</li>
        <li>PIW conserva las cuentas y sesiones de la versión anterior.</li>
        <li>Hasta 4 cuentas por juego, seis temas, historial de 24 h con exportación CSV y copia de la configuración.</li>
      </ul>

      <h2>0.1.13 — 17 de diciembre de 2026</h2>
      <ul>
        <li>Ventana de "Saber más" corregida: el texto se ve completo en todos los temas.</li>
        <li>El botón del apoyo vuelve al estado normal al cerrar la ventana por enlace, redimensionar, minimizar o perder el foco.</li>
        <li>Esc dentro de la ventana también la cierra.</li>
      </ul>

      <h2>0.1.12 — 17 de diciembre de 2026</h2>
      <ul>
        <li>Barra superior en dos filas, con el panel "Más opciones" para alertas, apariencia, datos y ayuda.</li>
        <li>Sin la barra de menú del sistema. Las acciones están en la app y en el botón Salir.</li>
        <li>El aviso de "Saber más" aparece sobre las cuentas, sin ocultarlas.</li>
        <li>Barra superior corregida en los temas Pokémon y Windows XP.</li>
        <li>Contador de directos correcto y directos que abren más rápido.</li>
        <li>La app abre una sola vez, vuelve de la bandeja y muestra el icono de la bandeja.</li>
        <li>Mapas con sufijo, como ancient_pupitar, muestran el Pokémon correcto.</li>
      </ul>

      <h2>0.1.11 — 16 de diciembre de 2026</h2>
      <ul>
        <li>Electron actualizado a la versión 45.7.0, con correcciones de seguridad y estabilidad.</li>
        <li>Envío de correos del sitio más fiable, como recuperar la contraseña y enviar reportes.</li>
        <li>El instalador ya no lleva configuraciones internas del sitio.</li>
      </ul>

      <h2>0.1.10 — 15 de diciembre de 2026</h2>
      <ul>
        <li>Cuenta de la plataforma opcional: registro, inicio de sesión, salir y borrar la cuenta en la app.</li>
        <li>Cuatro skins liberadas con la cuenta iniciada: Windows 95/98, Windows XP, Pokémon y Game Boy Color.</li>
        <li>Reportes de problemas enviados desde la propia app.</li>
        <li>Límite de envíos por tiempo y aviso más claro sobre el correo de la cuenta de la plataforma.</li>
      </ul>

      <h2>0.1.9 — 15 de diciembre de 2026</h2>
      <ul>
        <li>La app descarga el instalador de la versión nueva y abre la instalación con un clic.</li>
        <li>Historial de 30 días por cuenta, con botón para exportarlo en CSV.</li>
        <li>La tarjeta muestra el nivel del personaje y el nivel del Pokémon activo, con la imagen de la especie base.</li>
        <li>Sesión, bono automático, reconexión y mosaico de directos más estables.</li>
        <li>Registro de errores en la computadora e importación de copia más segura.</li>
      </ul>

      <h2>0.1.8 — 15 de diciembre de 2026</h2>
      <ul>
        <li>La app muestra cada anuncio solo en los países marcados en el panel del sitio. Quien está fuera de esos países no ve el anuncio.</li>
        <li>Los textos de los socios en la app siguen el patrón del sitio.</li>
      </ul>

      <h2>0.1.7 — 15 de diciembre de 2026</h2>
      <ul>
        <li>Botón de apoyo en la parte superior: activa y desactiva el apoyo de Mellowtel. "Saber más" explica cómo funciona.</li>
        <li>El panel del sitio vuelve a guardar socios y streamers.</li>
        <li>GIF y foto del panel en el sitio con nombres genéricos de cuenta.</li>
      </ul>

      <h2>0.1.6 — 15 de diciembre de 2026</h2>
      <ul>
        <li>La app habla inglés: hay un botón de idioma en el encabezado. La elección queda guardada.</li>
        <li>Botón para avisar de un problema por correo, con la versión y el sistema ya escritos.</li>
        <li>Atajos de teclado: 1 a 4 abren la cuenta; G, D y U cambian el diseño.</li>
      </ul>

      <h2>0.1.5 — 15 de diciembre de 2026</h2>
      <ul>
        <li>La app avisa cuando hay una versión nueva, con un botón que abre la descarga.</li>
        <li>El aviso se revisa una vez al día y se puede ocultar hasta la próxima versión.</li>
        <li>Gráfico de XP de 24 h en cada tarjeta de cuenta.</li>
        <li>El socio de arriba cambia cada 1 minuto, no en cada lectura del estado.</li>
      </ul>

      <h2>0.1.4 — 14 de diciembre de 2026</h2>
      <ul>
        <li>La app lee socios y streamers socios del sitio. La lista cambia en el panel, sin actualizar la app.</li>
        <li>Campo de pociones y bolas legible en el tema claro.</li>
        <li>Las casillas de marcar y el paso del ratón siguen el tema.</li>
      </ul>

      <h2>0.1.3 — 14 de diciembre de 2026</h2>
      <ul>
        <li>La app recibió el mismo diseño del sitio: papel, tinta y dos colores de destaque.</li>
        <li>Tema claro y oscuro en la app y en el sitio. La elección queda guardada.</li>
        <li>Capturas nuevas del panel, en el tema claro.</li>
      </ul>

      <h2>0.1.2 — 14 de diciembre de 2026</h2>
      <ul>
        <li>Icono nuevo del proyecto, en la app, el instalador y el sitio.</li>
        <li>Sitio con diseño nuevo: papel, tinta y dos colores de destaque.</li>
        <li>Capturas reales del panel y un GIF corto que muestra las cuentas.</li>
      </ul>

      <h2>0.1.1 — 14 de diciembre de 2026</h2>
      <ul>
        <li>La app avisa cuando hay una versión nueva. El aviso aparece en la app y lleva a la página de descarga.</li>
        <li>El aviso lee el archivo <a href="/latest.json">latest.json</a> del sitio.</li>
      </ul>

      <h2>0.1.0 — 14 de diciembre de 2026</h2>
      <p>Primera versión pública, para Windows 10 y 11, 64 bits.</p>
      <ul>
        <li>Hasta 4 cuentas de Poke Idle World en una ventana.</li>
        <li>XP por hora, oro por hora, saldo e historial de 24 h por cuenta.</li>
        <li>Vista en cuadrícula, destacada o de una sola cuenta.</li>
        <li>Bono de directo y de cast por cuenta.</li>
        <li>Aviso de ítem por acabarse y aviso de desconexión de la cuenta.</li>
        <li>Solo lectura: la app no hace clic y no envía acción al juego.</li>
        <li>Instalador y versión portátil, con SHA-256 publicado.</li>
      </ul>

      <h2>Cómo ver la versión</h2>
      <p>
        La versión está en el nombre del archivo y en el encabezado de la app. Los datos de
        cada archivo están en <a href="/downloads.json">downloads.json</a>.
      </p>

      <h2>Próximas versiones</h2>
      <p>
        No hay fecha marcada. Cuando sale una versión nueva, el ítem entra aquí el mismo día y el
        <a href="/sitemap.xml">sitemap</a> se actualiza.
      </p>
`,
});

// ---------------------------------------- primer acceso, preguntas y comprobar (ES)
const firstAccessEs = {
  arquivo: 'es/primer-acceso.html',
  url: '/es/primer-acceso',
  pt: '/first-access',
  en: '/en/first-access',
  titulo: 'Primer acceso — la guía del Poke Idle Manager',
  descricao:
    'La guía de primer acceso del Poke Idle Manager muestra cada función del panel en pasos: cuentas, diseño, directos, avisos, apariencia, datos y opciones. Se abre en el primer uso, se puede saltar y volver a abrir con el botón ?.',
  kicker: 'Primer acceso',
  h1: 'La guía de primer acceso',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Bienvenida', texto: 'En el primer uso, la app abre una guía que muestra qué hace cada parte del panel. Usa Siguiente para continuar y Saltar para cerrarla ahora.' },
    { titulo: 'Juegos', texto: 'Elige el juego que quieres ver. El panel y las tarjetas muestran solo las cuentas del juego elegido.' },
    { titulo: 'Cuentas', texto: 'Haz clic en + Cuenta e inicia sesión en el juego. Cada juego acepta hasta 4 cuentas. En las tarjetas abres, recargas, silencias, ajustas el zoom y renombras cada cuenta.' },
    { titulo: 'Diseño', texto: 'Elige Cuadrícula, Destacado o Única. Recargar las abre todas de nuevo. Cambia la posición del panel y haz las tarjetas más pequeñas con Compacto. Ctrl+Shift+L cambia el diseño.' },
    { titulo: 'Directos automáticos', texto: 'Activa Abrir directos automáticamente para que la cuenta principal abra los directos oficiales ocultos y silenciados. Elige el límite de directos y usa Ver directos para cambiar a los directos.' },
    { titulo: 'Rendimiento', texto: 'Aquí ves el uso de CPU, memoria y GPU de la app. La recarga automática recarga las páginas cuando la memoria supera el límite que definas (0 lo desactiva).' },
    { titulo: 'Avisos', texto: 'Activa el aviso de pociones, bolas o revives y elige el número mínimo. Elige dónde aparece el aviso: Panel, Avisos o Sonido. Con el webhook de Discord, los avisos también van a tu servidor.' },
    { titulo: 'Avisos y resúmenes', texto: 'La lista Avisos muestra lo que pasó, con la hora de cada aviso. Cuando vuelves, el panel muestra el resumen del tiempo fuera; una vez al día aparecen el resumen diario y el historial de los últimos 7 días.' },
    { titulo: 'Apariencia', texto: 'El Modo transmisión oculta los nombres de las cuentas en pantalla, en los avisos y en Discord. Elige el Tema y el idioma en el botón EN, ES o PT de arriba.' },
    { titulo: 'Datos', texto: 'Exportar historial guarda las últimas 24 h en CSV. Exportar copia guarda cuentas y ajustes, e Importar copia lo recupera todo. Buscar actualización busca una versión nueva.' },
    { titulo: 'Apoyo', texto: 'El apoyo es opcional: usa un poco de tu internet sin usar mediante Mellowtel y genera un pequeño ingreso para el proyecto. Lo activas y desactivas cuando quieras.' },
    { titulo: 'Opciones', texto: 'Mantener activo impide que Windows suspenda la app. Abrir con Windows inicia la app junto con el sistema. Salir cierra la app por completo.' },
    { titulo: 'Todo listo', texto: 'Ahora solo usa el panel. Para ver la guía de nuevo, haz clic en el botón ? de arriba del panel.' },
  ],
};
PAGINAS_ES.push({
  ...firstAccessEs,
  jsonld: comoFazerEs(firstAccessEs),
  corpo: `
      <p>
        La primera vez que la app se abre, una guía muestra cada función del panel en pasos.
        El bloque actual queda destacado y la tarjeta de la guía aparece a su lado. La guía se
        puede saltar en cualquier momento y abrir de nuevo con el botón <b>?</b> de la parte superior del panel.
      </p>
${listaPassos(firstAccessEs.passos)}

      <h2>Qué cubre la guía</h2>
      <p>
        Juegos, cuentas, diseño, directos automáticos, rendimiento, avisos, notificaciones y resúmenes,
        apariencia, datos, apoyo y opciones. Son las mismas secciones del panel de la app.
      </p>

      <h2>Después de instalar</h2>
      <p>
        Mira la <a href="/es/guia/instalacion">guía de instalación y comprobación</a>, la
        <a href="/es/guia/cuatro-cuentas">guía de hasta 4 cuentas</a> y las
        <a href="/es/preguntas">preguntas frecuentes</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Descargar instalador</a>
        <a class="cta ghost" href="/es/guias">Ver las otras guías</a>
      </p>
`,
});

const FAQ_ES = [
  {
    pergunta: '¿La app juega por mí?',
    resposta: 'No. No envía clics ni acciones al juego. Solo lee los números que ya aparecen en la pantalla y organiza los directos que tú elijas.',
  },
  {
    pergunta: '¿Es seguro poner mi cuenta?',
    resposta: 'El inicio de sesión ocurre dentro de la app, en la página oficial del juego. La app no ve ni guarda tu contraseña; guarda solo la sesión que crea el juego, en tu computadora.',
  },
  {
    pergunta: '¿Tengo que pagar algo?',
    resposta: 'No. La app es gratis. El proyecto se mantiene con enlaces de socios y con el apoyo opcional de quien quiera ayudar.',
  },
  {
    pergunta: '¿Cuál es la diferencia entre Multi, PIW y PI.IO?',
    resposta: 'Multi es el programa principal y atiende PokeIdle.io y Poke Idle World. PIW atiende solo Poke Idle World, con los datos de la versión anterior. PI.IO atiende solo PokeIdle.io.',
  },
  {
    pergunta: '¿Cuántas cuentas puedo usar?',
    resposta: 'Hasta 4 cuentas por juego. La app no ayuda a pasar ese límite.',
  },
  {
    pergunta: '¿Funciona en Mac o en el celular?',
    resposta: 'No. Esta versión es solo para Windows 10 y 11. La página que ves es solo la guía y la descarga.',
  },
  {
    pergunta: '¿La app es oficial del juego?',
    resposta: 'No. Es un panel independiente, hecho por un jugador. No tiene vínculo con los creadores de PokeIdle.io ni de Poke Idle World.',
  },
];
PAGINAS_ES.push({
  arquivo: 'es/preguntas.html',
  url: '/es/preguntas',
  pt: '/faq',
  en: '/en/faq',
  titulo: 'Preguntas frecuentes — Poke Idle Manager',
  descricao: 'Respuestas cortas sobre Poke Idle Manager: solo lectura, seguridad de la cuenta, precio, diferencia entre las ediciones, límite de cuentas y sistema.',
  kicker: 'Preguntas frecuentes',
  h1: 'Preguntas frecuentes',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${SITE}/es/preguntas#faq`,
    inLanguage: 'es',
    publisher: organizacao(),
    mainEntity: FAQ_ES.map((item) => ({
      '@type': 'Question',
      name: item.pergunta,
      acceptedAnswer: { '@type': 'Answer', text: item.resposta },
    })),
  },
  corpo: `
      <p>Respuestas cortas para las dudas más comunes. Cada respuesta también aparece en la página inicial y en el servidor MCP.</p>
      <div class="box">
${FAQ_ES.map((item) => `        <h3 style="margin-top:0">${item.pergunta}</h3>\n        <p>${item.resposta}</p>`).join('\n')}
      </div>

      <h2>Dónde leer más</h2>
      <p>
        <a href="/es/guia/instalacion">Guía de instalación</a>,
        <a href="/es/guia/solo-lectura">lo que lee la app del juego</a>,
        <a href="/es/primer-acceso">primer acceso</a> y
        <a href="/es/guias">todas las guías</a>.
      </p>

      <p>
        <a class="cta" href="${SETUP_MULTI.rel}" download>Descargar instalador</a>
      </p>
`,
});

const conferirEs = {
  arquivo: 'es/verificar.html',
  url: '/es/verificar',
  pt: '/verify',
  en: '/en/verify',
  titulo: 'Comprobar el archivo descargado (SHA-256) — Poke Idle Manager',
  descricao:
    'Comprueba en tu propio navegador que el instalador o el portátil del Poke Idle Manager descargado es igual al publicado: el sitio calcula el SHA-256 de tu archivo y lo compara con el valor oficial.',
  kicker: 'Comprobación',
  h1: 'Comprobar el archivo descargado',
};
PAGINAS_ES.push({
  ...conferirEs,
  jsonld: artigoEs(conferirEs),
  corpo: `
      <p>
        Elige el archivo .exe que descargaste. Tu navegador calcula el SHA-256 del archivo
        y lo compara con el valor publicado en <a href="/downloads.json">downloads.json</a>.
        El archivo no se envía a ningún lugar: el cálculo ocurre en tu computadora.
      </p>

      <div class="box">
        <p><label for="arquivo"><b>Archivo descargado</b></label></p>
        <p style="margin-top:8px"><input id="arquivo" type="file" accept=".exe" /></p>
        <p id="resultado" style="margin-top:10px">No hay archivo elegido.</p>
      </div>

      <h2>Hashes publicados</h2>
      <div class="box">
        <p id="lista-hashes">Cargando downloads.json...</p>
      </div>

      <p>
        La comprobación también funciona en PowerShell:
        <code>Get-FileHash .\\NOME-DO-ARQUIVO.exe -Algorithm SHA256</code>.
        Si el valor no coincide, borra el archivo y descárgalo de nuevo desde el sitio.
      </p>

      <script>
        (function () {
          var lista = document.getElementById('lista-hashes');
          var resultado = document.getElementById('resultado');
          var campo = document.getElementById('arquivo');
          var arquivos = [];

          function hex(buffer) {
            return Array.from(new Uint8Array(buffer))
              .map(function (b) { return b.toString(16).padStart(2, '0') })
              .join('');
          }

          fetch('/downloads.json')
            .then(function (r) { return r.json() })
            .then(function (dados) {
              arquivos = dados.arquivos || [];
              lista.innerHTML = '';
              arquivos.forEach(function (item) {
                var p = document.createElement('p');
                p.style.margin = '0 0 8px';
                p.style.overflowWrap = 'anywhere';
                p.textContent = item.nome + ': ' + item.sha256;
                lista.appendChild(p);
              });
            })
            .catch(function () {
              lista.textContent = 'No pude leer downloads.json. Recarga la página.';
            });

          campo.addEventListener('change', function () {
            var arquivo = campo.files && campo.files[0];
            if (!arquivo) { resultado.textContent = 'No hay archivo elegido.'; return; }
            if (!window.crypto || !window.crypto.subtle) {
              resultado.textContent = 'Este navegador no calcula SHA-256. Usa PowerShell.';
              return;
            }
            resultado.textContent = 'Calculando SHA-256 de ' + arquivo.name + '...';
            arquivo.arrayBuffer()
              .then(function (buffer) { return window.crypto.subtle.digest('SHA-256', buffer) })
              .then(function (hash) {
                var valor = hex(hash);
                var nome = arquivo.name.toLowerCase();
                var item = arquivos.find(function (a) { return a.nome.toLowerCase() === nome });
                if (item && item.sha256 === valor) {
                  resultado.textContent = 'OK: el archivo ' + arquivo.name + ' es igual al publicado (SHA-256 ' + valor + ').';
                } else if (item) {
                  resultado.textContent = 'DIFERENTE: el SHA-256 de ' + arquivo.name + ' es ' + valor + ', pero el publicado es ' + item.sha256 + '. Borra el archivo y descárgalo de nuevo.';
                } else if (arquivos.some(function (a) { return a.sha256 === valor })) {
                  resultado.textContent = 'OK: el SHA-256 de ' + arquivo.name + ' es igual al de un archivo publicado (' + valor + ').';
                } else {
                  resultado.textContent = 'NO COINCIDE: el SHA-256 de ' + arquivo.name + ' es ' + valor + ' y no está en downloads.json.';
                }
              })
              .catch(function (erro) {
                resultado.textContent = 'No pude leer el archivo: ' + erro.message;
              });
          });
        })();
      </script>
`,
});

for (const pagina of PAGINAS_ES) {
  const destino = path.join(webDir, pagina.arquivo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, layoutEs(pagina));
  console.log('OK   ' + pagina.arquivo);
}

for (const pagina of PAGINAS_EN) {
  const destino = path.join(webDir, pagina.arquivo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, layoutEn(pagina));
  console.log('OK   ' + pagina.arquivo);
}

// ------------------------------------------------------------------ escrita
for (const pagina of PAGINAS) {
  const destino = path.join(webDir, pagina.arquivo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, layout(pagina));
  console.log('OK   ' + pagina.arquivo);
}

// Páginas PT escritas à mão: o build atualiza a linha "Última atualização" com HOJE.
const PAGINAS_A_MAO = ['index.html', 'contato.html', 'privacidade.html', 'sobre.html', 'termos.html'];
for (const arquivo of PAGINAS_A_MAO) {
  const caminho = path.join(webDir, arquivo);
  const texto = fs.readFileSync(caminho, 'utf8');
  const regex = /(<p class="date">Última atualização: )\d{1,2} de [^<\d]+ de \d{4}/;
  if (!regex.test(texto)) {
    console.log('AVISO ' + arquivo + ' nao tem a linha Última atualização para trocar');
    continue;
  }
  const novo = texto.replace(regex, `$1${dataLonga('pt')}`);
  if (novo !== texto) fs.writeFileSync(caminho, novo);
  console.log('OK   ' + arquivo + ' (data)');
}

// Sitemap com lastmod real: a data de modificação de cada arquivo.
const SITEMAP = [
  { url: '/', prioridade: '1.0', frequencia: 'weekly', arquivo: 'index.html' },
  { url: '/guias.html', prioridade: '0.8', frequencia: 'monthly', arquivo: 'guias.html' },
  { url: '/requisitos.html', prioridade: '0.7', frequencia: 'monthly', arquivo: 'requisitos.html' },
  { url: '/comparacao.html', prioridade: '0.7', frequencia: 'monthly', arquivo: 'comparacao.html' },
  { url: '/changelog.html', prioridade: '0.6', frequencia: 'weekly', arquivo: 'changelog.html' },
  { url: '/autor.html', prioridade: '0.6', frequencia: 'yearly', arquivo: 'autor.html' },
  { url: '/o-que-o-app-le.html', prioridade: '0.7', frequencia: 'monthly', arquivo: 'o-que-o-app-le.html' },
  { url: '/guia-4-contas.html', prioridade: '0.7', frequencia: 'monthly', arquivo: 'guia-4-contas.html' },
  { url: '/guia-xp.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'guia-xp.html' },
  { url: '/guia-bonus-live.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'guia-bonus-live.html' },
  { url: '/guia-instalacao.html', prioridade: '0.7', frequencia: 'monthly', arquivo: 'guia-instalacao.html' },
  { url: '/guia-seguranca.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'guia-seguranca.html' },
  { url: '/primeiro-acesso.html', prioridade: '0.7', frequencia: 'monthly', arquivo: 'primeiro-acesso.html' },
  { url: '/perguntas.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'perguntas.html' },
  { url: '/conferir.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'conferir.html' },
  { url: '/sobre.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'sobre.html' },
  { url: '/contato.html', prioridade: '0.5', frequencia: 'yearly', arquivo: 'contato.html' },
  { url: '/termos.html', prioridade: '0.4', frequencia: 'yearly', arquivo: 'termos.html' },
  { url: '/privacidade.html', prioridade: '0.3', frequencia: 'yearly', arquivo: 'privacidade.html' },
  { url: '/en/', prioridade: '0.7', frequencia: 'monthly', arquivo: 'en/index.html' },
  { url: '/en/guides', prioridade: '0.6', frequencia: 'monthly', arquivo: 'en/guias.html' },
  { url: '/en/requirements', prioridade: '0.6', frequencia: 'monthly', arquivo: 'en/requisitos.html' },
  { url: '/en/comparison', prioridade: '0.6', frequencia: 'monthly', arquivo: 'en/comparacao.html' },
  { url: '/en/changelog', prioridade: '0.5', frequencia: 'weekly', arquivo: 'en/changelog.html' },
  { url: '/en/guide/install', prioridade: '0.6', frequencia: 'monthly', arquivo: 'en/guia-instalacao.html' },
  { url: '/en/guide/read-only', prioridade: '0.5', frequencia: 'monthly', arquivo: 'en/guia-seguranca.html' },
  { url: '/en/guide/four-accounts', prioridade: '0.6', frequencia: 'monthly', arquivo: 'en/guia-4-contas.html' },
  { url: '/en/guide/xp-per-hour', prioridade: '0.5', frequencia: 'monthly', arquivo: 'en/guia-xp.html' },
  { url: '/en/guide/live-bonus', prioridade: '0.5', frequencia: 'monthly', arquivo: 'en/guia-bonus-live.html' },
  { url: '/en/first-access', prioridade: '0.6', frequencia: 'monthly', arquivo: 'en/primeiro-acesso.html' },
  { url: '/en/faq', prioridade: '0.5', frequencia: 'monthly', arquivo: 'en/perguntas.html' },
  { url: '/en/verify', prioridade: '0.5', frequencia: 'monthly', arquivo: 'en/conferir.html' },
  { url: '/es/', prioridade: '0.7', frequencia: 'monthly', arquivo: 'es/index.html' },
  { url: '/es/guias', prioridade: '0.6', frequencia: 'monthly', arquivo: 'es/guias.html' },
  { url: '/es/requisitos', prioridade: '0.6', frequencia: 'monthly', arquivo: 'es/requisitos.html' },
  { url: '/es/comparacion', prioridade: '0.6', frequencia: 'monthly', arquivo: 'es/comparacion.html' },
  { url: '/es/changelog', prioridade: '0.5', frequencia: 'weekly', arquivo: 'es/changelog.html' },
  { url: '/es/guia/instalacion', prioridade: '0.6', frequencia: 'monthly', arquivo: 'es/guia-instalacion.html' },
  { url: '/es/guia/solo-lectura', prioridade: '0.5', frequencia: 'monthly', arquivo: 'es/guia-seguridad.html' },
  { url: '/es/guia/cuatro-cuentas', prioridade: '0.6', frequencia: 'monthly', arquivo: 'es/guia-cuatro-cuentas.html' },
  { url: '/es/guia/xp-por-hora', prioridade: '0.5', frequencia: 'monthly', arquivo: 'es/guia-xp.html' },
  { url: '/es/guia/bono-directo', prioridade: '0.5', frequencia: 'monthly', arquivo: 'es/guia-bono-directo.html' },
  { url: '/es/primer-acceso', prioridade: '0.6', frequencia: 'monthly', arquivo: 'es/primer-acceso.html' },
  { url: '/es/preguntas', prioridade: '0.5', frequencia: 'monthly', arquivo: 'es/preguntas.html' },
  { url: '/es/verificar', prioridade: '0.5', frequencia: 'monthly', arquivo: 'es/verificar.html' },
  { url: '/programa-streamers.html', prioridade: '0.6', frequencia: 'monthly', arquivo: 'programa-streamers.html' },
];

function dataDoArquivo(rel) {
  const stat = fs.statSync(path.join(webDir, rel));
  return new Date(stat.mtimeMs).toISOString().slice(0, 10);
}

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...SITEMAP.map(
    (item) => `  <url>
    <loc>${SITE}${item.url}</loc>
    <lastmod>${dataDoArquivo(item.arquivo)}</lastmod>
    <changefreq>${item.frequencia}</changefreq>
    <priority>${item.prioridade}</priority>
  </url>`,
  ),
  '</urlset>',
  '',
].join('\n');

fs.writeFileSync(path.join(webDir, 'sitemap.xml'), xml);
console.log('OK   sitemap.xml (' + SITEMAP.length + ' endereços)');
