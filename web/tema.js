// Tema claro e escuro do site, botão de tema, nome dos menus e link para pular
// ao conteúdo. Os textos seguem o idioma da página (pt, en ou es).
//
// O site abre no claro. Se o Windows estiver no escuro e ninguém escolheu nada,
// abre no escuro. A escolha fica salva no navegador.
(function () {
  var CHAVE = 'pim:tema';
  var raiz = document.documentElement;
  var TEXTOS = {
    pt: {
      claro: 'Claro',
      escuro: 'Escuro',
      mudarClaro: 'Mudar para o tema claro',
      mudarEscuro: 'Mudar para o tema escuro',
      menu: 'Menu principal',
      rodape: 'Links do rodapé',
      pular: 'Pular para o conteúdo',
    },
    en: {
      claro: 'Light',
      escuro: 'Dark',
      mudarClaro: 'Switch to light theme',
      mudarEscuro: 'Switch to dark theme',
      menu: 'Main menu',
      rodape: 'Footer links',
      pular: 'Skip to content',
    },
    es: {
      claro: 'Claro',
      escuro: 'Oscuro',
      mudarClaro: 'Cambiar al tema claro',
      mudarEscuro: 'Cambiar al tema oscuro',
      menu: 'Menú principal',
      rodape: 'Enlaces del pie',
      pular: 'Saltar al contenido',
    },
  };

  function idioma() {
    var l = (raiz.lang || 'pt').toLowerCase();
    if (l.indexOf('en') === 0) return 'en';
    if (l.indexOf('es') === 0) return 'es';
    return 'pt';
  }

  function textos() {
    return TEXTOS[idioma()] || TEXTOS.pt;
  }

  function ler() {
    try {
      return localStorage.getItem(CHAVE);
    } catch (erro) {
      return null;
    }
  }

  function salvar(tema) {
    try {
      localStorage.setItem(CHAVE, tema);
    } catch (erro) {
      // Sem armazenamento, a escolha vale só nesta página.
    }
  }

  function aplicar(tema) {
    raiz.setAttribute('data-tema', tema);
    var botao = document.querySelector('.tema-btn');
    if (!botao) return;
    var t = textos();
    botao.textContent = tema === 'escuro' ? t.claro : t.escuro;
    botao.setAttribute('aria-label', tema === 'escuro' ? t.mudarClaro : t.mudarEscuro);
    botao.title = botao.getAttribute('aria-label');
  }

  function criarBotao() {
    var nav = document.querySelector('header nav');
    if (!nav) return null;
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'tema-btn';
    botao.addEventListener('click', function () {
      var novo = raiz.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro';
      aplicar(novo);
      salvar(novo);
    });
    nav.insertBefore(botao, nav.lastElementChild);
    return botao;
  }

  function nomearMenus() {
    var t = textos();
    var menu = document.querySelector('header nav');
    if (menu && !menu.getAttribute('aria-label')) menu.setAttribute('aria-label', t.menu);
    var rodape = document.querySelector('footer nav');
    if (rodape && !rodape.getAttribute('aria-label')) rodape.setAttribute('aria-label', t.rodape);
  }

  function criarPular() {
    var main = document.querySelector('main');
    if (!main || document.querySelector('.pular')) return;
    if (!main.id) main.id = 'conteudo';
    main.setAttribute('tabindex', '-1');
    var link = document.createElement('a');
    link.className = 'pular';
    link.href = '#' + main.id;
    link.textContent = textos().pular;
    document.body.insertBefore(link, document.body.firstChild);
  }

  var prefereEscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  aplicar(ler() || (prefereEscuro ? 'escuro' : 'claro'));
  criarBotao();
  nomearMenus();
  criarPular();
  aplicar(raiz.getAttribute('data-tema'));
})();
