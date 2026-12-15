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
    'Relatar um problema': 'Report a problem',
    'Escreva o problema. O envio inclui a versão do app, o Windows e as últimas linhas do registro. Não envie e-mail, senha ou dados pessoais.':
      'Describe the problem. Sending includes the app version, Windows and the last log lines. Do not send e-mail, password or personal data.',
    'Descreva o problema': 'Describe the problem',
    'Enviar relato': 'Send report',
    'Enviar por e-mail': 'Send by e-mail',
    'Escreva o problema antes de enviar.': 'Write the problem before sending.',
    'Relato enviado. Obrigado.': 'Report sent. Thank you.',
    'Não foi possível enviar. Use o e-mail.': 'Could not send. Use e-mail.',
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
    'Cada conta usa uma sessao propria do jogo. Faca o login uma vez dentro do painel e a conta continua logada nas proximas vezes. O app nao guarda e-mail nem senha do jogo. Se voce criar a conta da plataforma, o e-mail fica guardado no servidor e em conta.json no seu computador.':
      'Each account uses its own game session. Log in once inside the panel and the account stays logged in next time. The app does not store the game e-mail or password. If you create the platform account, the e-mail is stored on the server and in conta.json on your computer.',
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
    // conta da plataforma e skins
    'Conta Poke Idle Manager': 'Poke Idle Manager account',
    'Entrar ou criar conta da plataforma': 'Log in or create a platform account',
    'Entrar': 'Log in',
    'Ja tenho conta': 'I already have an account',
    'Criar conta': 'Create account',
    'Senha': 'Password',
    'Seu nome (opcional)': 'Your name (optional)',
    'Nome (opcional)': 'Name (optional)',
    'Minimo de 8 caracteres': 'At least 8 characters',
    'Preencha e-mail e senha.': 'Fill in e-mail and password.',
    'Voce entrou na conta.': 'You are logged in.',
    'Conta criada. Voce ja esta logado.': 'Account created. You are logged in.',
    'Voce saiu da conta.': 'You are logged out.',
    'Conta apagada.': 'Account deleted.',
    'Nao foi possivel apagar a conta. Tente de novo.': 'Could not delete the account. Try again.',
    'Apagar minha conta': 'Delete my account',
    'Sair da conta': 'Log out',
    'Escolher skin': 'Choose skin',
    'Termos': 'Terms',
    'Privacidade': 'Privacy',
    'Sem conexao com o servidor. Tente de novo.': 'No connection to the server. Try again.',
    'E-mail ou senha incorretos.': 'Wrong e-mail or password.',
    'Ja existe uma conta com este e-mail.': 'An account with this e-mail already exists.',
    'E-mail invalido.': 'Invalid e-mail.',
    'A senha precisa ter de 8 a 72 caracteres.': 'The password must have 8 to 72 characters.',
    'Muitas tentativas agora. Espere um pouco e tente de novo.': 'Too many attempts now. Wait a little and try again.',
    'Nao foi possivel concluir. Tente de novo.': 'Could not finish. Try again.',
    'Apagar a sua conta da plataforma? O e-mail, o nome e os dados de uso ligados a ela serao removidos. Nao da para desfazer.':
      'Delete your platform account? The e-mail, name and usage data linked to it will be removed. This cannot be undone.',
    'A conta e opcional e nao e a conta do jogo. O app nao guarda o login do jogo. Com a conta, voce libera skins extras e ajuda a melhorar o app.':
      'The account is optional and is not the game account. The app does not store the game login. With an account, you unlock extra skins and help improve the app.',
    'Voce esta logado na conta da plataforma. As skins extras estao liberadas. Enquanto voce usa o app, ele envia versao, Windows, idioma, skin e o numero de contas abertas. Nada do jogo e enviado.':
      'You are logged in to the platform account. Extra skins are unlocked. While you use the app, it sends the version, Windows, language, skin and the number of open accounts. No game data is sent.',
    'Ao criar a conta, voce aceita os Termos e a Privacidade do projeto. Nao use a mesma senha do jogo ou do e-mail.':
      'By creating the account, you accept the Terms and Privacy of the project. Do not use the same password as the game or e-mail.',
    'Temas e skins': 'Themes and skins',
    'Claro e escuro são livres para todos. As outras skins ficam liberadas quando você entra na sua conta da plataforma.':
      'Light and dark are free for everyone. The other skins unlock when you log in to your platform account.',
    'Manual de campo no papel claro.': 'Field manual on light paper.',
    'Manual de campo com a tinta invertida.': 'Field manual with inverted ink.',
    'Janelas cinza com relevo e area de trabalho verde-azulada.': 'Gray beveled windows and teal desktop.',
    'Barra azul, janelas claras e botoes arredondados.': 'Blue bar, light windows and rounded buttons.',
    'Cores oficiais: vermelho, branco, amarelo e azul.': 'Official colors: red, white, yellow and blue.',
    'Tela verde de bolso e fonte de pixels.': 'Green pocket screen and pixel font.',
    'Em uso': 'In use',
    'Usar': 'Use',
    'Só com conta': 'Account only',
    'Entre na sua conta para usar esta skin.': 'Log in to use this skin.',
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
