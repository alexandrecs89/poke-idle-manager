// Idioma do app. O app nasce em portugues; este arquivo troca os textos da tela
// para ingles sem mexer no app.js.
//
// Como funciona: cada texto visivel (texto de elemento, title, aria-label,
// placeholder e alt) e procurado no dicionario. Se achar, troca. O texto
// original fica guardado, para voltar ao portugues a qualquer momento.
//
// Uso: <script src="i18n.js"></script> antes de app.js. O botao de idioma
// no cabecalho chama PIM_I18N.alternar().

;(function () {
  const CHAVE = 'pim:idioma'

  // Ingles. A chave e o texto em portugues que aparece na tela.
  const EN = {
    // cabecalho
    'varias contas, uma janela': 'many accounts, one window',
    Layout: 'Layout',
    Grade: 'Grid',
    'Grade (Ctrl+Shift+L alterna)': 'Grid (Ctrl+Shift+L switches)',
    Destaque: 'Spotlight',
    'Uma conta em destaque': 'One account in the spotlight',
    Unica: 'Single',
    'Uma conta por vez': 'One account at a time',
    'Aviso de itens acabando': 'Low item alert',
    'Avisar quando as poções chegarem a este número': 'Warn when potions reach this number',
    Poções: 'Potions',
    'Limite de poções': 'Potion limit',
    Bolas: 'Balls',
    'Limite de bolas': 'Ball limit',
    'Como o aviso aparece': 'How the alert shows',
    'Painel + aviso': 'Panel + alert',
    'Só painel': 'Panel only',
    'Só aviso': 'Alert only',
    'Programa de afiliado que apoia o app. Clique para ver todos.': 'Affiliate program that supports the app. Click to see all.',
    Parceiro: 'Partner',
    'Alternar entre o jogo e as lives': 'Switch between the game and the lives',
    Lives: 'Lives',
    'Abrir as opções de lives e o auto bônus': 'Open the live options and the auto bonus',
    'Recarregar todas as contas': 'Reload all accounts',
    Recarregar: 'Reload',
    'Impede o Windows de suspender o app': 'Stops Windows from suspending the app',
    'Manter ativo': 'Keep awake',
    'Ativar apoio': 'Enable support',
    'Saiba mais': 'Learn more',
    'Ativar ou desativar o apoio via compartilhamento de banda': 'Turn the bandwidth-sharing support on or off',
    'Apoio indisponível neste momento': 'Support unavailable right now',
    'Apoio opcional': 'Optional support',
    'Personagem:': 'Character:',
    'Pokémon:': 'Pokémon:',
    'Mapa:': 'Map:',
    'Nível': 'Level',
    'O app usa um pouco da sua internet que está sem uso, com o serviço Mellowtel. Isso gera uma receita pequena para o projeto. Nada é compartilhado sem você ligar. Você desliga quando quiser neste mesmo botão.':
      'The app uses a little of your unused internet, through the Mellowtel service. This gives the project a small income. Nothing is shared unless you turn it on. You can turn it off in this same button at any time.',
    'Termos e privacidade do apoio:': 'Support terms and privacy:',
    Termos: 'Terms',
    Privacidade: 'Privacy',
    'Apoio ativado.': 'Support enabled.',
    'Apoio desativado.': 'Support disabled.',
    'Abrir a pasta com as sessões salvas': 'Open the folder with the saved sessions',
    'Exportar configuração (contas e lives)': 'Export settings (accounts and lives)',
    'Importar configuração (contas e lives)': 'Import settings (accounts and lives)',
    'Criar sua conta no Poke Idle World e começar a jogar': 'Create your Poke Idle World account and start playing',
    'Cadastre-se': 'Sign up',
    'Relatar um problema por e-mail': 'Report a problem by e-mail',
    'Mudar para o tema escuro': 'Switch to the dark theme',
    'Mudar para o tema claro': 'Switch to the light theme',
    'Mudar o tema': 'Switch the theme',
    'Recomendações, parceiros e apoio ao app': 'Recommendations, partners and support for the app',
    'Recomendações': 'Recommendations',
    'Recomendacoes': 'Recommendations',
    '+ Conta': '+ Account',
    // barra de versao nova
    'Versão nova disponível.': 'New version available.',
    Baixar: 'Download',
    'Instalar e fechar': 'Install and close',
    'Instalando...': 'Installing...',
    'Exportar histórico (CSV)': 'Export history (CSV)',
    'Exportar histórico': 'Export history',
    'Esconder este aviso': 'Hide this alert',
    // lista de contas
    Contas: 'Accounts',
    'Posição da lista de contas': 'Position of the account list',
    Esquerda: 'Left',
    Direita: 'Right',
    Superior: 'Top',
    Inferior: 'Bottom',
    'Cards menores': 'Smaller cards',
    Compacto: 'Compact',
    'Uso de recursos': 'Resource use',
    'Recursos: —': 'Resources: —',
    'Verificar atualizacao': 'Check for updates',
    'Verificar atualização': 'Check for updates',
    'Cada conta usa uma sessao propria do jogo. Faca o login uma vez dentro do painel e a conta continua logada nas proximas vezes. O app nao guarda e-mail nem senha.':
      'Each account uses its own game session. Log in once inside the panel and the account stays logged in next time. The app does not store e-mail or password.',
    // tela vazia
    'Nenhuma conta aberta': 'No account open',
    'Clique em ': 'Click ',
    ', faca o login do jogo no painel e deixe o farm rodando.': ', log in to the game in the panel and let the farm run.',
    'Limite de 4 contas, o mesmo das regras do Poke Idle World.': 'Limit of 4 accounts, the same as the Poke Idle World rules.',
    // mosaico e modais
    'Mosaico das lives': 'Live mosaic',
    'Opções de lives': 'Live options',
    'Fechar mosaico': 'Close mosaic',
    Fechar: 'Close',
    // avisos curtos
    'Nome de canal inválido.': 'Invalid channel name.',
    'Escolha pelo menos um canal.': 'Choose at least one channel.',
    'Seletores salvos. A leitura reinicia.': 'Selectors saved. The reading restarts.',
    'Sessao apagada.': 'Session erased.',
    'Configuracao importada. Reinicie o app.': 'Settings imported. Restart the app.',
    'Adicione uma conta primeiro.': 'Add an account first.',
    'E-mail aberto com os dados do app.': 'E-mail opened with the app data.',
    'Você está na versão mais recente.': 'You are on the latest version.',
    'Versão ': 'Version ',
    ' disponível.': ' available.',
    'E-mail': 'E-mail',
  }

  let idioma = 'pt'
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo === 'en' || salvo === 'pt') idioma = salvo
  } catch {
    // sem armazenamento: fica em portugues
  }

  const originais = new Map() // no ou atributo -> texto em portugues
  const ATRIBUTOS = ['title', 'aria-label', 'placeholder', 'alt']
  let observando = false

  function guardar(chave, valor) {
    if (!originais.has(chave)) originais.set(chave, valor)
  }

  function trocarTexto(no) {
    const atual = no.nodeValue
    if (!atual) return
    const limpo = atual.trim()
    if (!limpo) return
    if (!EN[limpo]) return
    guardar(no, atual)
    const antes = atual.slice(0, atual.indexOf(limpo))
    no.nodeValue = antes + EN[limpo]
  }

  function trocarAtributos(elemento) {
    for (const nome of ATRIBUTOS) {
      if (!elemento.hasAttribute || !elemento.hasAttribute(nome)) continue
      const atual = elemento.getAttribute(nome)
      const limpo = (atual || '').trim()
      if (!limpo || !EN[limpo]) continue
      const chave = elemento.tagName + ':' + nome + ':' + limpo
      if (!originais.has(chave)) originais.set(chave, atual)
      elemento.setAttribute(nome, EN[limpo])
    }
  }

  function percorrer(raiz) {
    if (!raiz) return
    if (raiz.nodeType === 3) {
      trocarTexto(raiz)
      return
    }
    if (raiz.nodeType !== 1 && raiz.nodeType !== 9 && raiz.nodeType !== 11) return
    if (raiz.nodeType === 1) trocarAtributos(raiz)
    const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    let no = andador.nextNode()
    while (no) {
      if (no.nodeType === 3) trocarTexto(no)
      else trocarAtributos(no)
      no = andador.nextNode()
    }
  }

  function voltarAoPortugues() {
    for (const [chave, valor] of originais) {
      if (typeof chave === 'string') {
        const [tag, atributo] = chave.split(':')
        for (const elemento of document.getElementsByTagName(tag)) {
          if (elemento.hasAttribute(atributo)) elemento.setAttribute(atributo, valor)
        }
      } else {
        chave.nodeValue = valor
      }
    }
    originais.clear()
  }

  // Observa a tela: texto novo (cartoes, avisos) tambem recebe traducao.
  function observar() {
    if (observando) return
    observando = true
    const observador = new MutationObserver((lista) => {
      if (idioma !== 'en') return
      for (const mudanca of lista) {
        if (mudanca.type === 'characterData') trocarTexto(mudanca.target)
        for (const no of mudanca.addedNodes) percorrer(no)
      }
    })
    observador.observe(document.body, { childList: true, subtree: true, characterData: true })
  }

  function aplicar() {
    if (idioma === 'en') {
      percorrer(document.body)
      observar()
    } else {
      voltarAoPortugues()
    }
    document.documentElement.lang = idioma === 'en' ? 'en' : 'pt-BR'
    const botao = document.getElementById('idioma')
    if (botao) {
      botao.textContent = idioma === 'en' ? 'PT' : 'EN'
      botao.title = idioma === 'en' ? 'Mudar para portugues' : 'Switch to English'
      botao.setAttribute('aria-label', botao.title)
    }
  }

  function alternar() {
    idioma = idioma === 'en' ? 'pt' : 'en'
    try {
      localStorage.setItem(CHAVE, idioma)
    } catch {
      // segue sem salvar
    }
    aplicar()
  }

  // Texto para usar dentro do app.js quando o idioma for ingles.
  function tr(texto) {
    if (idioma !== 'en') return texto
    return EN[texto] || texto
  }

  window.PIM_I18N = { alternar, aplicar, tr, idioma: () => idioma }

  document.addEventListener('DOMContentLoaded', () => {
    const botao = document.getElementById('idioma')
    if (botao) botao.addEventListener('click', alternar)
    aplicar()
  })
})()
