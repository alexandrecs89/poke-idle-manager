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
    'Confirme o seu e-mail para usar esta skin.': 'Confirm your e-mail to use this skin.',
    'Esqueci minha senha': 'Forgot password',
    'Cor de destaque': 'Accent color',
    'Tijolo': 'Brick',
    'Azul': 'Blue',
    'Verde': 'Green',
    'Roxo': 'Purple',
    'Laranja': 'Orange',
    'Confirme o seu e-mail para usar a cor de destaque.': 'Confirm your e-mail to use the accent color.',
    'Reenviar e-mail de confirmação': 'Resend confirmation e-mail',
    'Se o e-mail estiver pendente, enviamos outro link. Confira a caixa de entrada e o spam.': 'If the e-mail is pending, we sent another link. Check your inbox and spam folder.',
    'Nao foi possivel enviar. Tente de novo.': 'Could not send. Try again.',
    'Conta criada. Confirme o seu e-mail para liberar as skins extras.': 'Account created. Confirm your e-mail to unlock the extra skins.',
    'Conta criada. Nao foi possivel enviar o e-mail de confirmacao agora. Use o botao de reenviar na conta.': 'Account created. Could not send the confirmation e-mail now. Use the resend button in the account.',
    'Confirme o seu e-mail para liberar as skins extras e a cor de destaque. Enviamos um link para o seu e-mail. Enquanto isso, seu tema e seus ajustes ja ficam salvos na conta.': 'Confirm your e-mail to unlock the extra skins and the accent color. We sent a link to your e-mail. Meanwhile, your theme and settings are already saved in the account.',
    'Voce esta logado na conta da plataforma. As skins extras estao liberadas. Seus ajustes ficam salvos na conta. Enquanto voce usa o app, ele envia versao, Windows, idioma, skin e o numero de contas abertas. Nada do jogo e enviado.': 'You are logged in to the platform account. Extra skins are unlocked. Your settings are saved in the account. While you use the app, it sends the version, Windows, language, skin and the number of open accounts. No game data is sent.',
    'Claro e escuro são livres para todos. As outras skins e a cor de destaque ficam liberadas quando você confirma o e-mail da sua conta da plataforma.': 'Light and dark are free for everyone. The other skins and the accent color unlock when you confirm the e-mail of your platform account.',
    'Confirme o seu e-mail para liberar as skins extras e a cor de destaque.': 'Confirm your e-mail to unlock the extra skins and the accent color.',
    'Reenviar e-mail': 'Resend e-mail',
    'Ver conta': 'Open account',
    'Escreva o e-mail da sua conta. Enviamos um link e um codigo de 8 digitos. O codigo vale por 60 minutos.': 'Write your account e-mail. We send a link and an 8-digit code. The code is valid for 60 minutes.',
    'Enviar codigo': 'Send code',
    'Se existir uma conta com este e-mail, enviamos um codigo e um link. Confira a caixa de entrada e o spam.': 'If an account exists with this e-mail, we sent a code and a link. Check your inbox and spam folder.',
    'Escreva o codigo de 8 digitos do e-mail e escolha uma senha nova. Ao trocar, todas as sessoes abertas sao fechadas.': 'Write the 8-digit code from the e-mail and choose a new password. When you change it, all open sessions are closed.',
    'Codigo do e-mail': 'E-mail code',
    'Senha nova': 'New password',
    'Repita a senha nova': 'Repeat the new password',
    'Trocar senha': 'Change password',
    'As duas senhas precisam ser iguais.': 'The two passwords must match.',
    'Escreva o codigo de 8 digitos.': 'Write the 8-digit code.',
    'Escreva o e-mail da sua conta.': 'Write your account e-mail.',
    'Senha trocada. Entre de novo com a senha nova.': 'Password changed. Log in again with the new password.',
    'Codigo ou link invalido ou vencido. Confira o e-mail e tente de novo.': 'Invalid or expired code or link. Check the e-mail and try again.',
    'Voltar para entrar': 'Back to log in',
    'Sair dos outros computadores': 'Log out of other computers',
    'Fechar as sessoes da sua conta abertas em outros computadores?': 'Close the sessions of your account open on other computers?',
    'Outras sessoes fechadas.': 'Other sessions closed.',
    'Nenhuma outra sessao aberta.': 'No other session open.',
    'Nao foi possivel fechar as sessoes. Tente de novo.': 'Could not close the sessions. Try again.',
    'Buscar empresa pelo domínio': 'Find a company by domain',
    'Buscar empresa': 'Find company',
    'Escreva o domínio da empresa. A busca gasta 1 crédito quando encontra resultado.': 'Enter the company domain. The search costs 1 credit when it finds a result.',
    'Domínio': 'Domain',
    Buscar: 'Search',
    'Escreva o domínio da empresa.': 'Enter the company domain.',
    'A busca de empresa não está disponível neste app.': 'Company search is not available in this app.',
    'Buscando…': 'Searching…',
    'A busca de empresa não está configurada neste app.': 'Company search is not set up in this app.',
    'Escreva um domínio válido, como exemplo.com.': 'Enter a valid domain, like exemplo.com.',
    'A busca demorou demais. Tente de novo.': 'The search took too long. Try again.',
    'Sem conexão com o serviço de busca. Tente de novo.': 'No connection to the search service. Try again.',
    'A chave da busca não foi aceita.': 'The search key was not accepted.',
    'Os créditos da busca acabaram.': 'The search credits are gone.',
    'A conta da busca não tem acesso a esta pesquisa.': 'The search account has no access to this search.',
    'Muitas buscas agora. Espere um pouco e tente de novo.': 'Too many searches now. Wait a bit and try again.',
    'Não foi possível buscar a empresa. Tente de novo.': 'Could not search the company. Try again.',
    'Nenhuma empresa encontrada para este domínio.': 'No company found for this domain.',
    Nome: 'Name',
    Site: 'Website',
    'Descrição': 'Description',
    'Funcionários': 'Employees',
    Cidade: 'City',
  }

  // Espanhol. Mesmas chaves do ingles (o texto em portugues da tela).
  const ES = {
    'varias contas, uma janela': 'varias cuentas, una ventana',
    Layout: 'Diseño',
    Grade: 'Cuadrícula',
    'Grade (Ctrl+Shift+L alterna)': 'Cuadrícula (Ctrl+Shift+L cambia)',
    Destaque: 'Destacado',
    'Uma conta em destaque': 'Una cuenta en destaque',
    Unica: 'Única',
    'Uma conta por vez': 'Una cuenta a la vez',
    'Aviso de itens acabando': 'Aviso de objetos por agotarse',
    'Avisar quando as poções chegarem a este número': 'Avisar cuando las pociones lleguen a este número',
    Poções: 'Pociones',
    'Limite de poções': 'Límite de pociones',
    Bolas: 'Bolas',
    'Limite de bolas': 'Límite de bolas',
    'Como o aviso aparece': 'Cómo aparece el aviso',
    'Painel + aviso': 'Panel + aviso',
    'Só painel': 'Solo panel',
    'Só aviso': 'Solo aviso',
    'Programa de afiliado que apoia o app. Clique para ver todos.': 'Programa de afiliados que apoya la app. Haz clic para ver todos.',
    Parceiro: 'Socio',
    'Alternar entre o jogo e as lives': 'Cambiar entre el juego y los directos',
    Lives: 'Directos',
    'Abrir as opções de lives e o auto bônus': 'Abrir las opciones de directos y el auto bono',
    'Recarregar todas as contas': 'Recargar todas las cuentas',
    Recarregar: 'Recargar',
    'Impede o Windows de suspender o app': 'Impide que Windows suspenda la app',
    'Manter ativo': 'Mantener activo',
    'Ativar apoio': 'Activar apoyo',
    'Saiba mais': 'Más información',
    'Ativar ou desativar o apoio via compartilhamento de banda': 'Activar o desactivar el apoyo mediante compartir ancho de banda',
    'Apoio indisponível neste momento': 'Apoyo no disponible en este momento',
    'Apoio opcional': 'Apoyo opcional',
    'Personagem:': 'Personaje:',
    'Pokémon:': 'Pokémon:',
    'Mapa:': 'Mapa:',
    'Nível': 'Nivel',
    'O app usa um pouco da sua internet que está sem uso, com o serviço Mellowtel. Isso gera uma receita pequena para o projeto. Nada é compartilhado sem você ligar. Você desliga quando quiser neste mesmo botão.':
      'La app usa un poco de tu internet que no estás usando, con el servicio Mellowtel. Esto genera un ingreso pequeño para el proyecto. Nada se comparte sin que tú lo actives. Puedes desactivarlo cuando quieras en este mismo botón.',
    'Termos e privacidade do apoio:': 'Términos y privacidad del apoyo:',
    Termos: 'Términos',
    Privacidade: 'Privacidad',
    'Apoio ativado.': 'Apoyo activado.',
    'Apoio desativado.': 'Apoyo desactivado.',
    'Abrir a pasta com as sessões salvas': 'Abrir la carpeta con las sesiones guardadas',
    'Exportar configuração (contas e lives)': 'Exportar configuración (cuentas y directos)',
    'Importar configuração (contas e lives)': 'Importar configuración (cuentas y directos)',
    'Criar sua conta no Poke Idle World e começar a jogar': 'Crear tu cuenta en Poke Idle World y empezar a jugar',
    'Cadastre-se': 'Regístrate',
    'Relatar um problema por e-mail': 'Informar de un problema por correo',
    'Relatar um problema': 'Informar de un problema',
    'Escreva o problema. O envio inclui a versão do app, o Windows e as últimas linhas do registro. Não envie e-mail, senha ou dados pessoais.':
      'Escribe el problema. El envío incluye la versión de la app, Windows y las últimas líneas del registro. No envíes correo, contraseña ni datos personales.',
    'Descreva o problema': 'Describe el problema',
    'Enviar relato': 'Enviar informe',
    'Enviar por e-mail': 'Enviar por correo',
    'Escreva o problema antes de enviar.': 'Escribe el problema antes de enviar.',
    'Relato enviado. Obrigado.': 'Informe enviado. Gracias.',
    'Não foi possível enviar. Use o e-mail.': 'No se pudo enviar. Usa el correo.',
    'Mudar para o tema escuro': 'Cambiar al tema oscuro',
    'Mudar para o tema claro': 'Cambiar al tema claro',
    'Mudar o tema': 'Cambiar el tema',
    'Recomendações, parceiros e apoio ao app': 'Recomendaciones, socios y apoyo a la app',
    'Recomendações': 'Recomendaciones',
    Recomendacoes: 'Recomendaciones',
    '+ Conta': '+ Cuenta',
    'Versão nova disponível.': 'Nueva versión disponible.',
    Baixar: 'Descargar',
    'Instalar e fechar': 'Instalar y cerrar',
    'Instalando...': 'Instalando...',
    'Exportar histórico (CSV)': 'Exportar historial (CSV)',
    'Exportar histórico': 'Exportar historial',
    'Esconder este aviso': 'Ocultar este aviso',
    Contas: 'Cuentas',
    'Posição da lista de contas': 'Posición de la lista de cuentas',
    Esquerda: 'Izquierda',
    Direita: 'Derecha',
    Superior: 'Superior',
    Inferior: 'Inferior',
    'Cards menores': 'Tarjetas más pequeñas',
    Compacto: 'Compacto',
    'Uso de recursos': 'Uso de recursos',
    'Recursos: —': 'Recursos: —',
    'Verificar atualizacao': 'Buscar actualizaciones',
    'Verificar atualização': 'Buscar actualizaciones',
    'Cada conta usa uma sessao propria do jogo. Faca o login uma vez dentro do painel e a conta continua logada nas proximas vezes. O app nao guarda e-mail nem senha do jogo. Se voce criar a conta da plataforma, o e-mail fica guardado no servidor e em conta.json no seu computador.':
      'Cada cuenta usa una sesión propia del juego. Inicia sesión una vez dentro del panel y la cuenta sigue conectada las próximas veces. La app no guarda el correo ni la contraseña del juego. Si creas la cuenta de la plataforma, el correo se guarda en el servidor y en conta.json en tu ordenador.',
    'Nenhuma conta aberta': 'Ninguna cuenta abierta',
    'Clique em ': 'Haz clic en ',
    ', faca o login do jogo no painel e deixe o farm rodando.': ', inicia sesión en el juego dentro del panel y deja el farm funcionando.',
    'Limite de 4 contas, o mesmo das regras do Poke Idle World.': 'Límite de 4 cuentas, el mismo de las reglas de Poke Idle World.',
    'Mosaico das lives': 'Mosaico de directos',
    'Opções de lives': 'Opciones de directos',
    'Fechar mosaico': 'Cerrar mosaico',
    Fechar: 'Cerrar',
    'Nome de canal inválido.': 'Nombre de canal no válido.',
    'Escolha pelo menos um canal.': 'Elige al menos un canal.',
    'Seletores salvos. A leitura reinicia.': 'Selectores guardados. La lectura se reinicia.',
    'Sessao apagada.': 'Sesión borrada.',
    'Configuracao importada. Reinicie o app.': 'Configuración importada. Reinicia la app.',
    'Adicione uma conta primeiro.': 'Añade una cuenta primero.',
    'E-mail aberto com os dados do app.': 'Correo abierto con los datos de la app.',
    'Você está na versão mais recente.': 'Estás en la versión más reciente.',
    'Versão ': 'Versión ',
    ' disponível.': ' disponible.',
    'E-mail': 'Correo',
    'Conta Poke Idle Manager': 'Cuenta Poke Idle Manager',
    'Entrar ou criar conta da plataforma': 'Iniciar sesión o crear cuenta de la plataforma',
    Entrar: 'Entrar',
    'Ja tenho conta': 'Ya tengo cuenta',
    'Criar conta': 'Crear cuenta',
    Senha: 'Contraseña',
    'Seu nome (opcional)': 'Tu nombre (opcional)',
    'Nome (opcional)': 'Nombre (opcional)',
    'Minimo de 8 caracteres': 'Mínimo de 8 caracteres',
    'Preencha e-mail e senha.': 'Completa correo y contraseña.',
    'Voce entrou na conta.': 'Has entrado en tu cuenta.',
    'Conta criada. Voce ja esta logado.': 'Cuenta creada. Ya has entrado.',
    'Voce saiu da conta.': 'Has cerrado la sesión.',
    'Conta apagada.': 'Cuenta borrada.',
    'Nao foi possivel apagar a conta. Tente de novo.': 'No se pudo borrar la cuenta. Inténtalo de nuevo.',
    'Apagar minha conta': 'Borrar mi cuenta',
    'Sair da conta': 'Cerrar sesión',
    'Escolher skin': 'Elegir skin',
    'Sem conexao com o servidor. Tente de novo.': 'Sin conexión con el servidor. Inténtalo de nuevo.',
    'E-mail ou senha incorretos.': 'Correo o contraseña incorrectos.',
    'Ja existe uma conta com este e-mail.': 'Ya existe una cuenta con este correo.',
    'E-mail invalido.': 'Correo no válido.',
    'A senha precisa ter de 8 a 72 caracteres.': 'La contraseña debe tener de 8 a 72 caracteres.',
    'Muitas tentativas agora. Espere um pouco e tente de novo.': 'Demasiados intentos ahora. Espera un poco e inténtalo de nuevo.',
    'Nao foi possivel concluir. Tente de novo.': 'No se pudo completar. Inténtalo de nuevo.',
    'Apagar a sua conta da plataforma? O e-mail, o nome e os dados de uso ligados a ela serao removidos. Nao da para desfazer.':
      '¿Borrar tu cuenta de la plataforma? El correo, el nombre y los datos de uso ligados a ella se eliminarán. No se puede deshacer.',
    'A conta e opcional e nao e a conta do jogo. O app nao guarda o login do jogo. Com a conta, voce libera skins extras e ajuda a melhorar o app.':
      'La cuenta es opcional y no es la cuenta del juego. La app no guarda el inicio de sesión del juego. Con la cuenta, desbloqueas skins extra y ayudas a mejorar la app.',
    'Voce esta logado na conta da plataforma. As skins extras estao liberadas. Enquanto voce usa o app, ele envia versao, Windows, idioma, skin e o numero de contas abertas. Nada do jogo e enviado.':
      'Has entrado en la cuenta de la plataforma. Las skins extra están desbloqueadas. Mientras usas la app, envía la versión, Windows, idioma, skin y el número de cuentas abiertas. No se envía nada del juego.',
    'Ao criar a conta, voce aceita os Termos e a Privacidade do projeto. Nao use a mesma senha do jogo ou do e-mail.':
      'Al crear la cuenta, aceptas los Términos y la Privacidad del proyecto. No uses la misma contraseña del juego o del correo.',
    'Temas e skins': 'Temas y skins',
    'Claro e escuro são livres para todos. As outras skins ficam liberadas quando você entra na sua conta da plataforma.':
      'Claro y oscuro son gratis para todos. Las otras skins se desbloquean al entrar en tu cuenta de la plataforma.',
    'Manual de campo no papel claro.': 'Manual de campo en papel claro.',
    'Manual de campo com a tinta invertida.': 'Manual de campo con la tinta invertida.',
    'Janelas cinza com relevo e area de trabalho verde-azulada.': 'Ventanas grises con relieve y escritorio verde azulado.',
    'Barra azul, janelas claras e botoes arredondados.': 'Barra azul, ventanas claras y botones redondeados.',
    'Cores oficiais: vermelho, branco, amarelo e azul.': 'Colores oficiales: rojo, blanco, amarillo y azul.',
    'Tela verde de bolso e fonte de pixels.': 'Pantalla verde de bolsillo y fuente de píxeles.',
    'Em uso': 'En uso',
    Usar: 'Usar',
    'Só com conta': 'Solo con cuenta',
    'Entre na sua conta para usar esta skin.': 'Entra en tu cuenta para usar esta skin.',
    'Confirme o seu e-mail para usar esta skin.': 'Confirma tu correo para usar esta skin.',
    'Esqueci minha senha': 'Olvidé mi contraseña',
    'Cor de destaque': 'Color de acento',
    Tijolo: 'Ladrillo',
    Azul: 'Azul',
    Verde: 'Verde',
    Roxo: 'Morado',
    Laranja: 'Naranja',
    'Confirme o seu e-mail para usar a cor de destaque.': 'Confirma tu correo para usar el color de acento.',
    'Reenviar e-mail de confirmação': 'Reenviar correo de confirmación',
    'Se o e-mail estiver pendente, enviamos outro link. Confira a caixa de entrada e o spam.': 'Si el correo está pendiente, enviamos otro enlace. Revisa la bandeja de entrada y el spam.',
    'Nao foi possivel enviar. Tente de novo.': 'No se pudo enviar. Inténtalo de nuevo.',
    'Conta criada. Confirme o seu e-mail para liberar as skins extras.': 'Cuenta creada. Confirma tu correo para desbloquear las skins extra.',
    'Conta criada. Nao foi possivel enviar o e-mail de confirmacao agora. Use o botao de reenviar na conta.': 'Cuenta creada. No se pudo enviar el correo de confirmación ahora. Usa el botón de reenviar en la cuenta.',
    'Confirme o seu e-mail para liberar as skins extras e a cor de destaque. Enviamos um link para o seu e-mail. Enquanto isso, seu tema e seus ajustes ja ficam salvos na conta.': 'Confirma tu correo para desbloquear las skins extra y el color de acento. Enviamos un enlace a tu correo. Mientras tanto, tu tema y tus ajustes ya quedan guardados en la cuenta.',
    'Voce esta logado na conta da plataforma. As skins extras estao liberadas. Seus ajustes ficam salvos na conta. Enquanto voce usa o app, ele envia versao, Windows, idioma, skin e o numero de contas abertas. Nada do jogo e enviado.': 'Has entrado en la cuenta de la plataforma. Las skins extra están desbloqueadas. Tus ajustes quedan guardados en la cuenta. Mientras usas la app, envía la versión, Windows, idioma, skin y el número de cuentas abiertas. No se envía nada del juego.',
    'Claro e escuro são livres para todos. As outras skins e a cor de destaque ficam liberadas quando você confirma o e-mail da sua conta da plataforma.': 'Claro y oscuro son gratis para todos. Las otras skins y el color de acento se desbloquean cuando confirmas el correo de tu cuenta de la plataforma.',
    'Confirme o seu e-mail para liberar as skins extras e a cor de destaque.': 'Confirma tu correo para desbloquear las skins extra y el color de acento.',
    'Reenviar e-mail': 'Reenviar correo',
    'Ver conta': 'Ver cuenta',
    'Escreva o e-mail da sua conta. Enviamos um link e um codigo de 8 digitos. O codigo vale por 60 minutos.': 'Escribe el correo de tu cuenta. Enviamos un enlace y un código de 8 dígitos. El código vale por 60 minutos.',
    'Enviar codigo': 'Enviar código',
    'Se existir uma conta com este e-mail, enviamos um codigo e um link. Confira a caixa de entrada e o spam.': 'Si existe una cuenta con este correo, enviamos un código y un enlace. Revisa la bandeja de entrada y el spam.',
    'Escreva o codigo de 8 digitos do e-mail e escolha uma senha nova. Ao trocar, todas as sessoes abertas sao fechadas.': 'Escribe el código de 8 dígitos del correo y elige una contraseña nueva. Al cambiarla, se cierran todas las sesiones abiertas.',
    'Codigo do e-mail': 'Código del correo',
    'Senha nova': 'Contraseña nueva',
    'Repita a senha nova': 'Repite la contraseña nueva',
    'Trocar senha': 'Cambiar contraseña',
    'As duas senhas precisam ser iguais.': 'Las dos contraseñas deben ser iguales.',
    'Escreva o codigo de 8 digitos.': 'Escribe el código de 8 dígitos.',
    'Escreva o e-mail da sua conta.': 'Escribe el correo de tu cuenta.',
    'Senha trocada. Entre de novo com a senha nova.': 'Contraseña cambiada. Entra de nuevo con la contraseña nueva.',
    'Codigo ou link invalido ou vencido. Confira o e-mail e tente de novo.': 'Código o enlace inválido o vencido. Revisa el correo e inténtalo de nuevo.',
    'Voltar para entrar': 'Volver a entrar',
    'Sair dos outros computadores': 'Cerrar sesión en otros equipos',
    'Fechar as sessoes da sua conta abertas em outros computadores?': '¿Cerrar las sesiones de tu cuenta abiertas en otros equipos?',
    'Outras sessoes fechadas.': 'Otras sesiones cerradas.',
    'Nenhuma outra sessao aberta.': 'Ninguna otra sesión abierta.',
    'Nao foi possivel fechar as sessoes. Tente de novo.': 'No se pudieron cerrar las sesiones. Inténtalo de nuevo.',
    'Buscar empresa pelo domínio': 'Buscar empresa por el dominio',
    'Buscar empresa': 'Buscar empresa',
    'Escreva o domínio da empresa. A busca gasta 1 crédito quando encontra resultado.': 'Escribe el dominio de la empresa. La búsqueda cuesta 1 crédito cuando encuentra un resultado.',
    'Domínio': 'Dominio',
    Buscar: 'Buscar',
    'Escreva o domínio da empresa.': 'Escribe el dominio de la empresa.',
    'A busca de empresa não está disponível neste app.': 'La búsqueda de empresa no está disponible en esta app.',
    'Buscando…': 'Buscando…',
    'A busca de empresa não está configurada neste app.': 'La búsqueda de empresa no está configurada en esta app.',
    'Escreva um domínio válido, como exemplo.com.': 'Escribe un dominio válido, como exemplo.com.',
    'A busca demorou demais. Tente de novo.': 'La búsqueda tardó demasiado. Inténtalo de nuevo.',
    'Sem conexão com o serviço de busca. Tente de novo.': 'Sin conexión con el servicio de búsqueda. Inténtalo de nuevo.',
    'A chave da busca não foi aceita.': 'La clave de búsqueda no fue aceptada.',
    'Os créditos da busca acabaram.': 'Se acabaron los créditos de búsqueda.',
    'A conta da busca não tem acesso a esta pesquisa.': 'La cuenta de búsqueda no tiene acceso a esta búsqueda.',
    'Muitas buscas agora. Espere um pouco e tente de novo.': 'Demasiadas búsquedas ahora. Espera un poco e inténtalo de nuevo.',
    'Não foi possível buscar a empresa. Tente de novo.': 'No se pudo buscar la empresa. Inténtalo de nuevo.',
    'Nenhuma empresa encontrada para este domínio.': 'Ninguna empresa encontrada para este dominio.',
    Nome: 'Nombre',
    Site: 'Sitio web',
    'Descrição': 'Descripción',
    'Funcionários': 'Empleados',
    Cidade: 'Ciudad',
  }

  let idioma = 'pt'
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo === 'en' || salvo === 'pt' || salvo === 'es') idioma = salvo
  } catch {
    // sem armazenamento: fica em portugues
  }
  function dicionario() {
    if (idioma === 'en') return EN
    if (idioma === 'es') return ES
    return null
  }

  const originais = new Map() // no ou atributo -> texto em portugues
  // Guarda o ultimo texto que o proprio i18n escreveu no no. Sem isso, um
  // texto traduzido igual ao original (ex.: "Entrar" em espanhol) faz o
  // MutationObserver reaplicar a traducao para sempre.
  const traduzidos = new WeakMap()
  const ATRIBUTOS = ['title', 'aria-label', 'placeholder', 'alt']
  let observando = false

  function guardar(chave, valor) {
    if (!originais.has(chave)) originais.set(chave, valor)
  }

  function trocarTexto(no) {
    const dic = dicionario()
    if (!dic) return
    const atual = no.nodeValue
    if (!atual) return
    if (traduzidos.get(no) === atual) return
    const limpo = atual.trim()
    if (!limpo) return
    const traducao = dic[limpo]
    if (!traducao) return
    const novo = atual.slice(0, atual.indexOf(limpo)) + traducao
    if (novo === atual) return
    guardar(no, atual)
    no.nodeValue = novo
    traduzidos.set(no, novo)
  }

  function trocarAtributos(elemento) {
    const dic = dicionario()
    if (!dic) return
    for (const nome of ATRIBUTOS) {
      if (!elemento.hasAttribute || !elemento.hasAttribute(nome)) continue
      const atual = elemento.getAttribute(nome)
      const limpo = (atual || '').trim()
      if (!limpo || !dic[limpo] || dic[limpo] === limpo) continue
      // Guarda o original por elemento e por atributo. Antes a chave era so o
      // nome da tag, e a volta ao portugues trocava o titulo de todos os botoes.
      let registro = originais.get(elemento)
      if (!registro) {
        registro = {}
        originais.set(elemento, registro)
      }
      if (!(nome in registro)) registro[nome] = atual
      elemento.setAttribute(nome, dic[limpo])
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
      if (chave.nodeType === 1) {
        for (const [atributo, original] of Object.entries(valor)) chave.setAttribute(atributo, original)
      } else {
        chave.nodeValue = valor
        traduzidos.delete(chave)
      }
    }
    originais.clear()
  }

  // Observa a tela: texto novo (cartoes, avisos) tambem recebe traducao.
  function observar() {
    if (observando) return
    observando = true
    const observador = new MutationObserver((lista) => {
      if (idioma === 'pt') return
      for (const mudanca of lista) {
        if (mudanca.type === 'characterData') trocarTexto(mudanca.target)
        for (const no of mudanca.addedNodes) percorrer(no)
      }
    })
    observador.observe(document.body, { childList: true, subtree: true, characterData: true })
  }

  function aplicar() {
    if (idioma === 'pt') {
      voltarAoPortugues()
    } else {
      // Volta ao portugues antes de aplicar o novo idioma (EN <-> ES).
      voltarAoPortugues()
      percorrer(document.body)
      observar()
    }
    document.documentElement.lang = idioma === 'en' ? 'en' : idioma === 'es' ? 'es' : 'pt-BR'
    const botao = document.getElementById('idioma')
    if (botao) {
      botao.textContent = idioma === 'pt' ? 'EN' : idioma === 'en' ? 'ES' : 'PT'
      botao.title =
        idioma === 'pt' ? 'Switch to English' : idioma === 'en' ? 'Cambiar a español' : 'Mudar para português'
      botao.setAttribute('aria-label', botao.title)
    }
  }

  function definir(novo) {
    if (novo !== 'pt' && novo !== 'en' && novo !== 'es') return
    idioma = novo
    try {
      localStorage.setItem(CHAVE, idioma)
    } catch {
      // segue sem salvar
    }
    aplicar()
  }

  function alternar() {
    definir(idioma === 'pt' ? 'en' : idioma === 'en' ? 'es' : 'pt')
  }

  // Texto para usar dentro do app.js quando o idioma nao for portugues.
  function tr(texto) {
    const dic = dicionario()
    return dic && dic[texto] ? dic[texto] : texto
  }

  window.PIM_I18N = { alternar, aplicar, definir, tr, idioma: () => idioma }

  document.addEventListener('DOMContentLoaded', () => {
    const botao = document.getElementById('idioma')
    if (botao) botao.addEventListener('click', alternar)
    aplicar()
  })
})()
