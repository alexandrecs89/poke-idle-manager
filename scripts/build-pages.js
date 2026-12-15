// Gera as páginas novas do site e o sitemap.xml com a data real de cada arquivo.
//
// Uso: node scripts/build-pages.js
//
// Páginas geradas (arquivo -> atalho em inglês no .htaccess):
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
// Depois de rodar: node scripts/deploy-web.js
const fs = require('node:fs');
const path = require('node:path');

const webDir = path.resolve(__dirname, '..', 'web');
const SITE = 'https://pokeidlemanager.com';
const HOJE = '2026-12-15';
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
  ['/about', 'Sobre'],
  ['/contact', 'Contato'],
  ['/terms', 'Termos'],
  ['/privacy', 'Privacidade'],
  ['/en/', 'English'],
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
};

function layout(p) {
  const canonical = `${SITE}/${p.arquivo}`;
  const idioma = p.idioma || 'pt-BR';
  const parEn = PARES_EN[p.arquivo];
  const alternativas = parEn
    ? `\n    <link rel="alternate" hreflang="pt-BR" href="${canonical}" />\n    <link rel="alternate" hreflang="en" href="${SITE}${parEn}" />\n    <link rel="alternate" hreflang="x-default" href="${canonical}" />`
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
    <link rel="stylesheet" href="/estilo.css?v=6" />
    <script src="/tema.js?v=2" defer></script>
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
      <p class="date">Última atualização: 15 de dezembro de 2026</p>
${p.corpo}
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
        <a class="card" href="/guide/install"><b>Instalação e conferência</b><span>Instalador, versão portátil, aviso do Windows e SHA-256.</span></a>
        <a class="card" href="/guide/read-only"><b>O que o app lê</b><span>Leitura só, sem clique, sem senha guardada e sem aposta.</span></a>
      </div>

      <h2>Antes de começar</h2>
      <p>
        Você precisa de uma conta no Poke Idle World e de um Windows 10 ou 11 de 64 bits.
        Veja a <a href="/requirements">página de requisitos</a>.
      </p>
      <p>
        <a class="cta" href="/downloads/PokeIdleManager-Setup-0.1.8.exe" download>Baixar instalador</a>
        <a class="cta ghost" href="/downloads/PokeIdleManager-Portable-0.1.8.exe" download>Baixar portátil</a>
      </p>
`,
});

// ------------------------------------------------------------- requisitos
PAGINAS.push({
  arquivo: 'requisitos.html',
  titulo: 'Requisitos — Poke Idle Manager',
  descricao:
    'O que o Poke Idle Manager precisa para rodar: Windows 10 ou 11 de 64 bits, conexão com a internet, uma conta no jogo e 84 MB de arquivo.',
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
          <tr><td><b>Conta no Poke Idle World</b></td><td class="sim">Sim</td><td>O app não cria conta. A conta é criada no site do jogo.</td></tr>
          <tr><td><b>84 MB livres</b></td><td class="sim">Sim</td><td>É o tamanho do instalador e também o da versão portátil.</td></tr>
          <tr><td><b>Cadastro no site do app</b></td><td class="nao">Não</td><td>O site não tem cadastro, login nem banco de dados.</td></tr>
          <tr><td><b>Pagamento ou cartão</b></td><td class="nao">Não</td><td>O app é grátis.</td></tr>
          <tr><td><b>macOS, Linux, Android ou iPhone</b></td><td class="nao">Não</td><td>Esta versão é só para Windows.</td></tr>
          <tr><td><b>Programa extra ou biblioteca</b></td><td class="nao">Não</td><td>O instalador já traz tudo o que o app usa.</td></tr>
        </tbody>
      </table>

      <h2>Contas</h2>
      <p>
        O app mostra até 4 contas. Esse é o limite das regras do Poke Idle World. Cada conta
        tem a sua sessão do jogo separada.
      </p>

      <h2>Espaço em disco</h2>
      <p>
        O instalador tem 84 MB. A versão portátil tem o mesmo tamanho e roda de uma pasta ou
        de um pendrive, sem instalar.
      </p>

      <h2>Primeira vez</h2>
      <p>
        O Windows SmartScreen pode avisar na primeira execução, porque o app ainda não tem
        assinatura digital paga. O passo a passo está no
        <a href="/guide/install">guia de instalação</a>.
      </p>

      <p>
        <a class="cta" href="/downloads/PokeIdleManager-Setup-0.1.8.exe" download>Baixar instalador</a>
        <a class="cta ghost" href="/downloads/PokeIdleManager-Portable-0.1.8.exe" download>Baixar portátil</a>
      </p>
`,
});

// ------------------------------------------------------------- comparação
PAGINAS.push({
  arquivo: 'comparacao.html',
  titulo: 'Comparação — app contra quatro abas do navegador',
  descricao:
    'Diferenças entre abrir quatro abas do jogo e usar o Poke Idle Manager. Também a diferença entre o instalador e a versão portátil.',
  kicker: 'Comparação',
  h1: 'Quatro abas ou o app',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${SITE}/comparacao.html#artigo`,
    headline: 'Quatro abas do navegador ou o Poke Idle Manager',
    description: 'Comparação entre abrir quatro abas do jogo e usar o app. E entre instalador e versão portátil.',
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
          <tr><td><b>Limite de contas</b></td><td>4, pelas regras do jogo</td><td>4, pelas regras do jogo</td></tr>
        </tbody>
      </table>

      <h2>Instalador ou versão portátil</h2>
      <table>
        <thead>
          <tr><th>Item</th><th>Instalador</th><th>Portátil</th></tr>
        </thead>
        <tbody>
          <tr><td><b>Instala no computador</b></td><td class="sim">Sim</td><td class="nao">Não</td></tr>
          <tr><td><b>Atalho na área de trabalho</b></td><td class="sim">Sim</td><td class="nao">Não</td></tr>
          <tr><td><b>Roda de pendrive</b></td><td class="nao">Não</td><td class="sim">Sim</td></tr>
          <tr><td><b>Remover</b></td><td>Pelo painel do Windows</td><td>Basta apagar o arquivo</td></tr>
          <tr><td><b>Tamanho</b></td><td>84 MB</td><td>84 MB</td></tr>
          <tr><td><b>Preço</b></td><td>Zero</td><td>Zero</td></tr>
        </tbody>
      </table>

      <p>
        Os dois arquivos têm SHA-256 publicado. Veja como conferir no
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
        <a class="cta" href="/downloads/PokeIdleManager-Setup-0.1.8.exe" download>Baixar instalador</a>
        <a class="cta ghost" href="/guide/read-only">Ver o guia de segurança</a>
      </p>
`,
});

// ------------------------------------------------------------------ guias
const fourAccounts = {
  arquivo: 'guia-4-contas.html',
  titulo: 'Guia: até 4 contas do Poke Idle World em uma janela',
  descricao:
    'Passo a passo para abrir até 4 contas no Poke Idle Manager, escolher a visualização e alternar entre as contas.',
  kicker: 'Guia',
  h1: 'Quatro contas em uma janela',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Baixe e abra o app', texto: 'Use o instalador ou a versão portátil. Abra o Poke Idle Manager no Windows.' },
    { titulo: 'Clique em + Conta', texto: 'O app abre o jogo em um painel próprio. Cada conta tem um painel.' },
    { titulo: 'Faça o login uma vez', texto: 'Entre no jogo dentro do painel. O app não vê nem guarda a sua senha.' },
    { titulo: 'Repita até 4 contas', texto: 'O limite é 4 contas, o mesmo das regras do Poke Idle World.' },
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
        de live de cada conta. Veja o <a href="/guide/live-bonus">guia do bônus de live</a>.
      </p>

      <h2>Limite</h2>
      <p>
        Até 4 contas. O app não ajuda a passar desse limite, porque o limite é do jogo.
      </p>

      <p>
        <a class="cta" href="/downloads/PokeIdleManager-Setup-0.1.8.exe" download>Baixar instalador</a>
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
        mapa, item ou live continua sendo sua, dentro do jogo.
      </p>

      <p><a class="cta ghost" href="/guides">Ver os outros guias</a></p>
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
        escolhe a ordem dos canais na lista de lives.
      </p>

      <p><a class="cta ghost" href="/guides">Ver os outros guias</a></p>
`,
});

const installGuide = {
  arquivo: 'guia-instalacao.html',
  titulo: 'Guia: instalar o Poke Idle Manager e conferir o arquivo',
  descricao:
    'Como instalar o Poke Idle Manager no Windows 10 ou 11, usar a versão portátil, passar pelo aviso do SmartScreen e conferir o SHA-256.',
  kicker: 'Guia',
  h1: 'Instalação e conferência',
  tempo: 'PT5M',
  passos: [
    { titulo: 'Escolha o arquivo', texto: 'Instalador para uso fixo no computador. Portátil para rodar de uma pasta ou de um pendrive.' },
    { titulo: 'Baixe pelo site', texto: 'Baixe em pokeidlemanager.com. O arquivo tem 84 MB.' },
    { titulo: 'Passe pelo aviso do Windows', texto: 'Se o SmartScreen aparecer, clique em Mais informações e depois em Executar assim mesmo.' },
    { titulo: 'Instale ou abra', texto: 'O instalador cria o atalho na área de trabalho. A versão portátil só abre.' },
    { titulo: 'Confira o SHA-256', texto: 'No PowerShell, rode Get-FileHash .\\PokeIdleManager-Setup-0.1.8.exe -Algorithm SHA256 e compare com o valor do site.' },
  ],
};
PAGINAS.push({
  ...installGuide,
  jsonld: comoFazer(installGuide),
  corpo: `
      <p>
        O app é um arquivo .exe de 84 MB. Não há instalador de terceiro, não há anúncio e não
        há cadastro.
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
          Instalador:<br /><code>bb1acc5e909d9fd5e1dc3ddd78cf5f665d9cb03b9645abde9f03b4d21287bfc8</code>
        </p>
        <p style="margin-top:8px">
          Portátil:<br /><code>c75135fc3e056442b5f3239130ea8455207a04d546ce226224261988954e8fdc</code>
        </p>
      </div>
      <p>
        Se o valor não bater, apague o arquivo e baixe de novo pelo site. Os mesmos dados
        estão em <a href="/downloads.json">/downloads.json</a>.
      </p>

      <h2>Como remover</h2>
      <p>
        O instalador pode ser removido pelo painel do Windows, em Aplicativos. A versão
        portátil não instala nada: basta apagar o arquivo.
      </p>

      <p>
        <a class="cta" href="/downloads/PokeIdleManager-Setup-0.1.8.exe" download>Baixar instalador</a>
        <a class="cta ghost" href="/downloads/PokeIdleManager-Portable-0.1.8.exe" download>Baixar portátil</a>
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
        entrar de novo toda vez. O site do app não tem cadastro, login nem banco de dados.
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
];

const RODAPE_EN = [
  ['/en/guides', 'Guides'],
  ['/en/requirements', 'Requirements'],
  ['/en/comparison', 'Comparison'],
  ['/en/changelog', 'Changelog'],
  ['/en/guide/install', 'Install'],
  ['/en/guide/read-only', 'What the app reads'],
  ['/en/guide/four-accounts', 'Four accounts'],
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
    <link rel="stylesheet" href="/estilo.css?v=6" />
    <script src="/tema.js?v=2" defer></script>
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
      <p class="date">Last update: 15 December 2026</p>
${p.corpo}
    </main>

    <footer>
      <div class="wrap">
        Poke Idle Manager is an independent panel. It is not affiliated with the Poke Idle World creators.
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

const DOWNLOADS_EN = `
      <p>
        <a class="cta" href="/downloads/PokeIdleManager-Setup-0.1.8.exe" download>Download installer</a>
        <a class="cta ghost" href="/downloads/PokeIdleManager-Portable-0.1.8.exe" download>Download portable</a>
      </p>`;

const PAGINAS_EN = [];

PAGINAS_EN.push({
  arquivo: 'en/index.html',
  url: '/en/',
  pt: '/',
  titulo: 'Poke Idle Manager — up to 4 Poke Idle World accounts in one window',
  descricao:
    'Free Windows app that shows up to 4 Poke Idle World accounts in one window: XP per hour, gold, items and live bonus. The app only reads the game.',
  kicker: 'English',
  h1: 'Up to 4 Poke Idle World accounts in one window',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE}/en/#pagina`,
    name: 'Poke Idle Manager (English)',
    url: `${SITE}/en/`,
    inLanguage: 'en',
    datePublished: HOJE,
    dateModified: HOJE,
    publisher: organizacao(),
  },
  corpo: `
      <p>
        Poke Idle Manager is a free app for Windows 10 and 11. It shows up to 4 Poke Idle
        World accounts in one window: XP per hour, gold, items and live bonus.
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
        <li>Up to 4 accounts, the same limit as the game rules.</li>
        <li>No game e-mail or password is stored. Only the game session stays on your computer.</li>
        <li>Grid, spotlight or single account view.</li>
        <li>History of the last 24 hours per account.</li>
        <li>No betting and no gambling ads.</li>
      </ul>

      <h2>Download</h2>
${DOWNLOADS_EN}
      <p>
        Version 0.1.8, 84 MB. The Windows SmartScreen may warn on first run, because the app
        has no paid code signature yet. Click "More info" and then "Run anyway". The SHA-256
        values are on <a href="/downloads.json">downloads.json</a>.
      </p>

      <h2>Where to read more</h2>
      <p>
        <a href="/en/guides">Guides</a>, <a href="/en/requirements">requirements</a>,
        <a href="/en/comparison">comparison</a> and <a href="/en/changelog">changelog</a>.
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
        <a class="card" href="/en/guide/install"><b>Install and check</b><span>Installer, portable version, Windows warning and SHA-256.</span></a>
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
  descricao: 'What the app needs to run: Windows 10 or 11 64 bits, internet, a game account and 84 MB of disk space.',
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
          <tr><td><b>Poke Idle World account</b></td><td class="sim">Yes</td><td>The app does not create accounts.</td></tr>
          <tr><td><b>84 MB free</b></td><td class="sim">Yes</td><td>Size of the installer and of the portable version.</td></tr>
          <tr><td><b>Sign-up on the site</b></td><td class="nao">No</td><td>The site has no sign-up, no login and no database.</td></tr>
          <tr><td><b>Payment or card</b></td><td class="nao">No</td><td>The app is free.</td></tr>
          <tr><td><b>macOS, Linux, Android or iPhone</b></td><td class="nao">No</td><td>This version is Windows only.</td></tr>
        </tbody>
      </table>

      <h2>Accounts</h2>
      <p>The app shows up to 4 accounts. That is the Poke Idle World rule. Each account has its own game session.</p>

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
  descricao: 'Differences between four tabs of the game and the Poke Idle Manager. Also installer against portable.',
  kicker: 'Comparison',
  h1: 'Four tabs or the app',
  jsonld: artigoEn({ url: '/en/comparison', h1: 'Four tabs or the app', descricao: 'Comparison between four game tabs and the app. And between installer and portable.' }),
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
          <tr><td><b>Account limit</b></td><td>4, by the game rules</td><td>4, by the game rules</td></tr>
        </tbody>
      </table>

      <h2>Installer or portable</h2>
      <table>
        <thead><tr><th>Item</th><th>Installer</th><th>Portable</th></tr></thead>
        <tbody>
          <tr><td><b>Installs on the computer</b></td><td class="sim">Yes</td><td class="nao">No</td></tr>
          <tr><td><b>Desktop shortcut</b></td><td class="sim">Yes</td><td class="nao">No</td></tr>
          <tr><td><b>Runs from a USB drive</b></td><td class="nao">No</td><td class="sim">Yes</td></tr>
          <tr><td><b>Remove</b></td><td>From the Windows panel</td><td>Delete the file</td></tr>
          <tr><td><b>Size</b></td><td>84 MB</td><td>84 MB</td></tr>
          <tr><td><b>Price</b></td><td>Zero</td><td>Zero</td></tr>
        </tbody>
      </table>

      <p>Both files have a published SHA-256. See the <a href="/en/guide/install">install guide</a>.</p>
`,
});

PAGINAS_EN.push({
  arquivo: 'en/guia-instalacao.html',
  url: '/en/guide/install',
  pt: '/guide/install',
  titulo: 'Guide: install the Poke Idle Manager and check the file',
  descricao: 'How to install the Poke Idle Manager on Windows 10 or 11, use the portable version, pass the SmartScreen warning and check the SHA-256.',
  kicker: 'Guide',
  h1: 'Install and check',
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${SITE}/en/guide/install#steps`,
    name: 'Install the Poke Idle Manager',
    description: 'Install the app, use the portable version and check the SHA-256.',
    inLanguage: 'en',
    totalTime: 'PT5M',
    step: [
      { '@type': 'HowToStep', position: 1, name: 'Choose the file', text: 'Installer for a fixed install. Portable to run from a folder or a USB drive.' },
      { '@type': 'HowToStep', position: 2, name: 'Download from the site', text: 'Download at pokeidlemanager.com. The file has 84 MB.' },
      { '@type': 'HowToStep', position: 3, name: 'Pass the Windows warning', text: 'If SmartScreen appears, click More info and then Run anyway.' },
      { '@type': 'HowToStep', position: 4, name: 'Check the SHA-256', text: 'In PowerShell, run Get-FileHash and compare with the value on the site.' },
    ],
  },
  corpo: `
      <p>The app is one .exe file of 84 MB. No third-party installer, no ad and no sign-up.</p>

      <h2>Steps</h2>
      <ol>
        <li><b>Choose the file.</b> Installer for a fixed install. Portable to run from a folder or a USB drive.</li>
        <li><b>Download from the site.</b> Download at pokeidlemanager.com. The file has 84 MB.</li>
        <li><b>Pass the Windows warning.</b> Click More info and then Run anyway.</li>
        <li><b>Install or open.</b> The installer creates the desktop shortcut. The portable version just opens.</li>
        <li><b>Check the SHA-256.</b> In PowerShell, run <code>Get-FileHash .\\PokeIdleManager-Setup-0.1.8.exe -Algorithm SHA256</code> and compare with the value below.</li>
      </ol>

      <h2>SHA-256 of the files</h2>
      <div class="box">
        <p>Installer:<br /><code>bb1acc5e909d9fd5e1dc3ddd78cf5f665d9cb03b9645abde9f03b4d21287bfc8</code></p>
        <p style="margin-top:8px">Portable:<br /><code>c75135fc3e056442b5f3239130ea8455207a04d546ce226224261988954e8fdc</code></p>
      </div>
      <p>If the value does not match, delete the file and download again. The same data is in <a href="/downloads.json">downloads.json</a>.</p>

      <h2>How to remove</h2>
      <p>The installer can be removed from the Windows panel, in Apps. The portable version installs nothing: delete the file.</p>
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
        The app keeps only the session the game creates, on your computer. The app site has no
        sign-up, no login and no database.
      </p>

      <h2>Account limit</h2>
      <p>The app shows up to 4 accounts, the same limit as the Poke Idle World rules.</p>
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
        <li>The partner at the top of the app changes every 1 minute.</li>
        <li>English version of the app, with a language button in the header.</li>
      </ul>

      <h2>0.1.4 — 14 December 2026</h2>
      <ul>
        <li>The app reads partners and partner streamers from the site. The list changes in the panel, with no app update.</li>
        <li>Potions and balls field readable in the light theme.</li>
      </ul>

      <h2>0.1.3 — 14 December 2026</h2>
      <ul>
        <li>The app got the same look as the site: paper, ink and two highlight colours.</li>
        <li>Light and dark theme in the app and on the site. The choice is saved.</li>
      </ul>

      <h2>0.1.0 — 14 December 2026</h2>
      <p>First public version, for Windows 10 and 11, 64 bits.</p>

      <h2>How to check the version</h2>
      <p>
        The version is in the file name and in the app header. The data of each file is in
        <a href="/downloads.json">downloads.json</a>.
      </p>
`,
});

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
