// Tema claro e escuro do site.
//
// O site abre no claro. Se o Windows estiver no escuro e ninguém escolheu nada,
// abre no escuro. A escolha fica salva no navegador.
(function () {
  var CHAVE = 'pim:tema';
  var raiz = document.documentElement;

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
    botao.textContent = tema === 'escuro' ? 'Claro' : 'Escuro';
    botao.setAttribute('aria-label', tema === 'escuro' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro');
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

  var prefereEscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  aplicar(ler() || (prefereEscuro ? 'escuro' : 'claro'));
  criarBotao();
  aplicar(raiz.getAttribute('data-tema'));
})();
