// Idioma do Idle Multi: portugues, ingles e espanhol.
// Cada chave e o texto em portugues. O app.js usa IDLE_I18N.tr para os textos
// das partes que ele monta, e este arquivo traduz o HTML fixo da tela.
;(function () {
  const CHAVE = 'idle:idioma'
  const IDIOMAS = ['pt', 'en', 'es']

  // chave em portugues: [ingles, espanhol]
  const DIC = {
    // topo e blocos fixos
    'Um programa para varios jogos idle.': [
      'One app for several idle games.',
      'Una app para varios juegos idle.',
    ],
    Jogos: ['Games', 'Juegos'],
    Desempenho: ['Performance', 'Rendimiento'],
    'Reload por memória GPU (MB)': ['Reload on GPU memory (MB)', 'Recarga por memoria GPU (MB)'],
    'Recarrega as páginas dos jogos quando a memória do processo GPU passar deste limite (0 desliga)': [
      'Reloads the game pages when the GPU process memory goes above this limit (0 turns it off)',
      'Recarga las páginas de los juegos cuando la memoria del proceso GPU supere este límite (0 lo desactiva)',
    ],
    'Limite de memória GPU': ['GPU memory limit', 'Límite de memoria GPU'],
    Layout: ['Layout', 'Diseño'],
    Grade: ['Grid', 'Cuadrícula'],
    'Grade (Ctrl+Shift+L alterna)': ['Grid (Ctrl+Shift+L switches)', 'Cuadrícula (Ctrl+Shift+L cambia)'],
    Destaque: ['Spotlight', 'Destacado'],
    'Uma conta em destaque': ['One account in the spotlight', 'Una cuenta en destaque'],
    Unica: ['Single', 'Única'],
    'Uma conta por vez': ['One account at a time', 'Una cuenta a la vez'],
    Recarregar: ['Reload', 'Recargar'],
    'Recarregar todas as contas': ['Reload all accounts', 'Recargar todas las cuentas'],
    Painel: ['Panel', 'Panel'],
    'Posição da lista de contas': [
      'Account list position',
      'Posición de la lista de cuentas',
    ],
    Esquerda: ['Left', 'Izquierda'],
    Direita: ['Right', 'Derecha'],
    Superior: ['Top', 'Superior'],
    Inferior: ['Bottom', 'Inferior'],
    Compacto: ['Compact', 'Compacto'],
    'Cards menores': ['Smaller cards', 'Tarjetas más pequeñas'],
    'Aparência': ['Appearance', 'Apariencia'],
    Tema: ['Theme', 'Tema'],
    'Escolher o tema visual': ['Choose the visual theme', 'Elegir el tema visual'],
    Escuro: ['Dark', 'Oscuro'],
    Claro: ['Light', 'Claro'],
    'Papel claro': ['Paper light', 'Papel claro'],
    'Papel escuro': ['Paper dark', 'Papel oscuro'],
    Prompt: ['Prompt', 'Prompt'],
    'Game Boy Color': ['Game Boy Color', 'Game Boy Color'],
    'Game Boy Classic': ['Game Boy Classic', 'Game Boy Classic'],
    Alertas: ['Alerts', 'Alertas'],
    'Poções': ['Potions', 'Pociones'],
    'Avisar quando as poções chegarem a este número': [
      'Warn when potions reach this number',
      'Avisar cuando las pociones lleguen a este número',
    ],
    Bolas: ['Balls', 'Bolas'],
    'Avisar quando as bolas chegarem a este número': [
      'Warn when balls reach this number',
      'Avisar cuando las bolas lleguen a este número',
    ],
    'Painel + aviso': ['Panel + alert', 'Panel + aviso'],
    'Só painel': ['Panel only', 'Solo panel'],
    'Só aviso': ['Alert only', 'Solo aviso'],
    'Como o aviso aparece': ['How the alert shows', 'Cómo aparece el aviso'],
    Contas: ['Accounts', 'Cuentas'],
    '+ Conta': ['+ Account', '+ Cuenta'],
    'Adicionar conta para o jogo escolhido': [
      'Add an account for the chosen game',
      'Añadir una cuenta para el juego elegido',
    ],
    Dados: ['Data', 'Datos'],
    'Exportar histórico': ['Export history', 'Exportar historial'],
    'Exportar histórico (CSV)': ['Export history (CSV)', 'Exportar historial (CSV)'],
    'Exportar backup': ['Export backup', 'Exportar copia de seguridad'],
    'Exportar configuração (contas e ajustes)': [
      'Export settings (accounts and options)',
      'Exportar configuración (cuentas y ajustes)',
    ],
    'Importar backup': ['Import backup', 'Importar copia de seguridad'],
    'Importar configuração (contas e ajustes)': [
      'Import settings (accounts and options)',
      'Importar configuración (cuentas y ajustes)',
    ],
    Avisos: ['Notices', 'Avisos'],
    'Sem avisos.': ['No notices.', 'Sin avisos.'],
    'Manter ativo': ['Keep awake', 'Mantener activo'],
    'Impede o Windows de suspender o app': [
      'Stops Windows from suspending the app',
      'Impide que Windows suspenda la app',
    ],
    Sair: ['Quit', 'Salir'],
    'Fechar o app por completo': ['Close the app completely', 'Cerrar la app por completo'],
    'Área do jogo': ['Game area', 'Área del juego'],
    // idioma
    'Mudar para inglês': ['Switch to English', 'Cambiar a inglés'],
    'Cambiar a español': ['Switch to Spanish', 'Cambiar a español'],
    'Mudar para português': ['Switch to Portuguese', 'Cambiar a portugués'],
    // status
    Carregando: ['Loading', 'Cargando'],
    Rodando: ['Running', 'Funcionando'],
    'Precisa de login': ['Needs login', 'Necesita inicio de sesión'],
    'Sem conexão': ['No connection', 'Sin conexión'],
    Travada: ['Frozen', 'Bloqueada'],
    Parada: ['Stopped', 'Detenida'],
    'Leitura parada': ['Reading stopped', 'Lectura detenida'],
    'O HUD não muda há alguns minutos. O jogo pode ter atualizado e quebrado o leitor.': [
      'The HUD has not changed for a few minutes. A game update may have broken the reader.',
      'El HUD no cambia desde hace unos minutos. Una actualización del juego puede haber roto el lector.',
    ],
    'Produção parada': ['Production stopped', 'Producción detenida'],
    'O ouro/h e o XP/h ficaram zerados ou muito abaixo da média recente.': [
      'Gold/h and XP/h are zero or well below the recent average.',
      'El oro/h y la XP/h están en cero o muy por debajo del promedio reciente.',
    ],
    // cartao
    'Renomear conta': ['Rename account', 'Renombrar cuenta'],
    'Nome da conta': ['Account name', 'Nombre de la cuenta'],
    Ouro: ['Gold', 'Oro'],
    'Ouro/h': ['Gold/h', 'Oro/h'],
    Mapa: ['Map', 'Mapa'],
    Itens: ['Items', 'Objetos'],
    Extras: ['Extras', 'Extras'],
    '{0} bolas': ['{0} balls', '{0} bolas'],
    'XP/h': ['XP/h', 'XP/h'],
    '24h {0} XP/h': ['24h {0} XP/h', '24h {0} XP/h'],
    'HP {0}%': ['HP {0}%', 'HP {0}%'],
    '{0} revives': ['{0} revives', '{0} revives'],
    '{0} XP': ['{0} XP', '{0} XP'],
    '{0} poções': ['{0} potions', '{0} pociones'],
    '{0} diamantes': ['{0} diamonds', '{0} diamantes'],
    '{0} gemas': ['{0} gems', '{0} gemas'],
    'Nv {0}': ['Lv {0}', 'Nv {0}'],
    'Sessão: {0}': ['Session: {0}', 'Sesión: {0}'],
    'sem dados': ['no data', 'sin datos'],
    '{0} ouro': ['{0} gold', '{0} oro'],
    '{0} abates': ['{0} kills', '{0} derrotas'],
    'Lida da sessão salva do jogo': ['Read from the game saved session', 'Leída de la sesión guardada del juego'],
    'Lida do WebSocket': ['Read from the WebSocket', 'Leída del WebSocket'],
    'Acabando: {0}': ['Running low: {0}', 'Acabándose: {0}'],
    'Faça login no jogo desta conta.': ['Log in to the game in this account.', 'Inicia sesión en el juego de esta cuenta.'],
    'Carregando o jogo...': ['Loading the game...', 'Cargando el juego...'],
    'Abrir': ['Open', 'Abrir'],
    'Trazer esta conta para a frente (Ctrl+{0})': [
      'Bring this account to the front (Ctrl+{0})',
      'Traer esta cuenta al frente (Ctrl+{0})',
    ],
    'Ativar som': ['Unmute', 'Activar sonido'],
    'Silenciar': ['Mute', 'Silenciar'],
    'Diminuir zoom': ['Zoom out', 'Reducir zoom'],
    'Aumentar zoom': ['Zoom in', 'Aumentar zoom'],
    'Parar': ['Stop', 'Parar'],
    'Parar esta conta': ['Stop this account', 'Parar esta cuenta'],
    'Iniciar': ['Start', 'Iniciar'],
    'Voltar a rodar': ['Run again', 'Volver a funcionar'],
    'Mover para cima': ['Move up', 'Mover arriba'],
    'Mover para baixo': ['Move down', 'Mover abajo'],
    'Sessão': ['Session', 'Sesión'],
    'Apagar a sessão salva desta conta (faz logout)': [
      'Erase this account saved session (logs out)',
      'Borrar la sesión guardada de esta cuenta (cierra sesión)',
    ],
    'Apagar a sessão salva de {0}? Você terá que entrar de novo no jogo.': [
      'Erase the saved session of {0}? You will need to log in to the game again.',
      '¿Borrar la sesión guardada de {0}? Tendrás que iniciar sesión de nuevo en el juego.',
    ],
    'Remover': ['Remove', 'Quitar'],
    'Remover esta conta do painel': ['Remove this account from the panel', 'Quitar esta cuenta del panel'],
    'Remover {0} do painel? A sessão salva continua no computador.': [
      'Remove {0} from the panel? The saved session stays on the computer.',
      '¿Quitar {0} del panel? La sesión guardada sigue en el ordenador.',
    ],
    'Nenhuma conta neste jogo. Clique em + Conta e faça o login no jogo.': [
      'No account in this game. Click + Account and log in to the game.',
      'Ninguna cuenta en este juego. Haz clic en + Cuenta e inicia sesión en el juego.',
    ],
    'Limite de {0} contas neste jogo atingido.': [
      'Limit of {0} accounts in this game reached.',
      'Límite de {0} cuentas en este juego alcanzado.',
    ],
    'Clique para ver esta conta': ['Click to view this account', 'Haz clic para ver esta cuenta'],
    'XP por hora nas últimas 24 h: mínimo {0}, máximo {1}': [
      'XP per hour in the last 24 h: min {0}, max {1}',
      'XP por hora en las últimas 24 h: mínimo {0}, máximo {1}',
    ],
    // dados
    'Importar backup substitui as contas e ajustes atuais. Continuar?': [
      'Importing a backup replaces the current accounts and options. Continue?',
      'Importar una copia reemplaza las cuentas y ajustes actuales. ¿Continuar?',
    ],
    'Backup salvo: {0}': ['Backup saved: {0}', 'Copia guardada: {0}'],
    'Falha no backup: {0}': ['Backup failed: {0}', 'Fallo en la copia: {0}'],
    'Backup importado.': ['Backup imported.', 'Copia importada.'],
    'Falha na importação: {0}': ['Import failed: {0}', 'Fallo al importar: {0}'],
    'Histórico salvo: {0} linha(s).': ['History saved: {0} row(s).', 'Historial guardado: {0} línea(s).'],
    'Falha ao salvar: {0}': ['Save failed: {0}', 'Fallo al guardar: {0}'],
    'Arquivo JSON inválido.': ['Invalid JSON file.', 'Archivo JSON no válido.'],
    'Formato de backup inválido.': ['Invalid backup format.', 'Formato de copia no válido.'],
    'Backup sem lista de contas.': ['Backup with no account list.', 'Copia sin lista de cuentas.'],
    'O backup tem mais contas do que o permitido.': [
      'The backup has more accounts than allowed.',
      'La copia tiene más cuentas de las permitidas.',
    ],
    'Conta sem id válido no backup.': ['Account with no valid id in the backup.', 'Cuenta sin id válido en la copia.'],
    'Conta repetida no backup.': ['Repeated account in the backup.', 'Cuenta repetida en la copia.'],
    'O backup tem um jogo desconhecido.': ['The backup has an unknown game.', 'La copia tiene un juego desconocido.'],
    // Lives automáticas
    'Lives automáticas': ['Automatic lives', 'Lives automáticas'],
    'Abrir lives automaticamente': ['Open lives automatically', 'Abrir lives automáticamente'],
    'Abre sozinho as lives oficiais ao vivo com pontos na conta principal': [
      'Opens the official live channels with points on the main account by itself',
      'Abre solo los directos oficiales con puntos en la cuenta principal',
    ],
    'Conta principal': ['Main account', 'Cuenta principal'],
    'Limite de lives': ['Lives limit', 'Límite de lives'],
    'Limita quantas lives oficiais ficam abertas escondidas (3 gasta menos CPU)': [
      'Limits how many official lives stay open hidden (3 uses less CPU)',
      'Limita cuántos directos oficiales quedan abiertos ocultos (3 gasta menos CPU)',
    ],
    '3 (econômico)': ['3 (economy)', '3 (económico)'],
    '5 (máximo)': ['5 (maximum)', '5 (máximo)'],
    'Ligado. A conta principal do Poke Idle World abre até {0} lives oficiais ao vivo com bônus e troca quando a live cair. O cast é iniciado em todas as contas do Poke Idle World.': [
      'On. The main Poke Idle World account opens up to {0} official live streams with bonus and switches when a live ends. Cast is started on all Poke Idle World accounts.',
      'Activado. La cuenta principal de Poke Idle World abre hasta {0} directos oficiales en vivo con bono y cambia cuando el directo cae. El cast se inicia en todas las cuentas de Poke Idle World.',
    ],
    'Ver lives': ['Show lives', 'Ver directos'],
    'Ver jogos': ['Show games', 'Ver juegos'],
    'Mostra as lives abertas no lugar dos jogos': [
      'Shows the open lives in place of the games',
      'Muestra los directos abiertos en lugar de los juegos',
    ],
    'Volta a mostrar as telas dos jogos': [
      'Shows the game screens again',
      'Vuelve a mostrar las pantallas de los juegos',
    ],
    'A conta principal abre as lives oficiais automaticamente': [
      'The main account opens the official lives automatically',
      'La cuenta principal abre los directos oficiales automáticamente',
    ],
    'Desligado. Ligue para abrir as lives oficiais sozinho.': [
      'Off. Turn it on to open the official lives by itself.',
      'Apagado. Actívalo para abrir los directos oficiales solo.',
    ],
    'Adicione uma conta para abrir as lives automaticamente.': [
      'Add an account to open lives automatically.',
      'Añade una cuenta para abrir los directos automáticamente.',
    ],
    'Ligado. A conta principal do Poke Idle World abre até 5 lives oficiais ao vivo com bônus e troca quando a live cair.': [
      'On. The main Poke Idle World account opens up to 5 official live channels with bonus and switches when a live ends.',
      'Activado. La cuenta principal de Poke Idle World abre hasta 5 directos oficiales con bono y cambia cuando el directo termina.',
    ],
    'Lives (Poke Idle World)': ['Lives (Poke Idle World)', 'Directos (Poke Idle World)'],
    'Lives automáticas ligadas. Entre no jogo desta conta e faça login na Twitch ou na Kick para o app abrir as lives oficiais.': [
      'Automatic lives on. Log in to the game and to Twitch or Kick on this account so the app can open the official lives.',
      'Directos automáticos activados. Inicia sesión en el juego y en Twitch o Kick en esta cuenta para que la app abra los directos oficiales.',
    ],
    'Ligue "Abrir lives automaticamente" e escolha esta conta como principal para assistir às lives oficiais.': [
      'Turn on "Open lives automatically" and choose this account as main to watch the official lives.',
      'Activa "Abrir directos automáticamente" y elige esta cuenta como principal para ver los directos oficiales.',
    ],
    'Abrir a Kick nesta conta para fazer login': [
      'Open Kick in this account to log in',
      'Abrir Kick en esta cuenta para iniciar sesión',
    ],
    'Entrar na Kick': ['Log in to Kick', 'Entrar en Kick'],
    'Entre na Twitch e na Kick uma vez nesta conta. A sessão fica no seu computador.': [
      'Log in to Twitch and Kick once on this account. The session stays on your computer.',
      'Inicia sesión en Twitch y Kick una vez en esta cuenta. La sesión se queda en tu ordenador.',
    ],
    'Ligado. Escolha a conta principal.': ['On. Choose the main account.', 'Activado. Elige la cuenta principal.'],
    'Ligado. A conta principal abre até 5 lives oficiais ao vivo com pontos e troca quando a live cair. Abra o painel "Bônus Twitch" no jogo para o app ler os canais.': [
      'On. The main account opens up to 5 official live channels with points and switches when a live ends. Open the "Twitch Bonus" panel in the game so the app can read the channels.',
      'Activado. La cuenta principal abre hasta 5 directos oficiales con puntos y cambia cuando el directo termina. Abre el panel "Bono Twitch" en el juego para que la app lea los canales.',
    ],
    'Lives automáticas abertas: {0}': ['Automatic lives open: {0}', 'Directos automáticos abiertos: {0}'],
    'Lives automáticas ligadas. Abra o painel "Bônus Twitch" no jogo para o app ler os canais oficiais.': [
      'Automatic lives on. Open the "Twitch Bonus" panel in the game so the app can read the official channels.',
      'Directos automáticos activados. Abre el panel "Bono Twitch" en el juego para que la app lea los canales oficiales.',
    ],
    // Twitch
    'Não vinculada. Use "Vincular Twitch" no jogo. O vínculo é para sempre.': [
      'Not linked. Use "Link Twitch" in the game. The link is permanent.',
      'No vinculada. Usa "Vincular Twitch" en el juego. El vínculo es para siempre.',
    ],
    'Vinculada: {0} · para sempre': ['Linked: {0} · permanent', 'Vinculada: {0} · para siempre'],
    'Vinculada · para sempre': ['Linked · permanent', 'Vinculada · para siempre'],
    'Twitch conectada: {0}': ['Twitch connected: {0}', 'Twitch conectada: {0}'],
    'Sem dados da Twitch no jogo.': ['No Twitch data in the game.', 'Sin datos de Twitch en el juego.'],
    'Captura': ['Capture', 'Captura'],
    'Bônus ativo: {0}': ['Active bonus: {0}', 'Bono activo: {0}'],
    'Sem bônus ativo. Resgate pontos do canal na live oficial.': [
      'No active bonus. Redeem channel points on the official live.',
      'Sin bono activo. Canjea puntos del canal en el directo oficial.',
    ],
    'Sem bônus ativo. Assista à live oficial e resgate os pontos do canal.': [
      'No active bonus. Watch the official live and redeem the channel points.',
      'Sin bono activo. Mira el directo oficial y canjea los puntos del canal.',
    ],
    'Resgates valem +{0}% por 1 hora e as horas se somam.': [
      'Redemptions give +{0}% for 1 hour and the hours add up.',
      'Los canjes dan +{0}% por 1 hora y las horas se suman.',
    ],
    'Canal oficial que o app assiste escondido e no mudo': [
      'Official channel the app watches hidden and muted',
      'Canal oficial que la app mira oculto y silenciado',
    ],
    'Automático (ao vivo com pontos)': ['Automatic (live with points)', 'Automático (en directo con puntos)'],
    'ao vivo': ['live', 'en directo'],
    'pontos ativos': ['points active', 'puntos activos'],
    'Abra o painel "Bônus Twitch" no jogo para o app ler os canais oficiais.': [
      'Open the "Twitch Bonus" panel in the game so the app can read the official channels.',
      'Abre el panel "Bono Twitch" en el juego para que la app lea los canales oficiales.',
    ],
    'Entrar na Twitch': ['Log in to Twitch', 'Entrar en Twitch'],
    'Abrir a Twitch nesta conta para fazer login': [
      'Open Twitch in this account to log in',
      'Abrir Twitch en esta cuenta para iniciar sesión',
    ],
    'Parar de assistir': ['Stop watching', 'Dejar de mirar'],
    'Fecha o canal oficial escondido desta conta.': [
      'Closes this account hidden official channel.',
      'Cierra el canal oficial oculto de esta cuenta.',
    ],
    'Assistir escondido': ['Watch hidden', 'Mirar oculto'],
    'Abre o canal oficial atrás do jogo, no mudo, para ganhar pontos do canal. Mantenha a janela do app aberta.': [
      'Opens the official channel behind the game, muted, to earn channel points. Keep the app window open.',
      'Abre el canal oficial detrás del juego, silenciado, para ganar puntos del canal. Mantén la ventana de la app abierta.',
    ],
    'Entre na Twitch nesta conta antes de assistir escondido.': [
      'Log in to Twitch in this account before watching hidden.',
      'Inicia sesión en Twitch en esta cuenta antes de mirar oculto.',
    ],
    'Cada conta tem sua própria sessão da Twitch. Entre na Twitch para liberar o canal escondido.': [
      'Each account has its own Twitch session. Log in to Twitch to unlock the hidden channel.',
      'Cada cuenta tiene su propia sesión de Twitch. Inicia sesión en Twitch para desbloquear el canal oculto.',
    ],
    'O bônus é por conta: cada conta precisa do seu próprio vínculo e login na Twitch.': [
      'The bonus is per account: each account needs its own Twitch link and login.',
      'El bono es por cuenta: cada cuenta necesita su propio vínculo e inicio de sesión en Twitch.',
    ],
    'A Twitch "{0}" também está em: {1}.': [
      '⚠ The Twitch "{0}" is also in: {1}.',
      '⚠ La Twitch "{0}" también está en: {1}.',
    ],
    'A Twitch conectada ({0}) é diferente da vinculada no jogo ({1}).': [
      '⚠ The connected Twitch ({0}) is different from the one linked in the game ({1}).',
      '⚠ La Twitch conectada ({0}) es diferente de la vinculada en el juego ({1}).',
    ],
    // Sessao, bonus, hunt e parceiros
    Parceiros: ['Partners', 'Socios'],
    Parceiro: ['Partner', 'Socio'],
    'Entre no nosso Discord': ['Join our Discord', 'Entra en nuestro Discord'],
    'Abrir o Discord do Poke Idle Manager em uma nova janela do navegador': [
      'Open the Poke Idle Manager Discord in a new browser window',
      'Abrir el Discord de Poke Idle Manager en una nueva ventana del navegador',
    ],
    'Conhecer oferta': ['See offer', 'Ver oferta'],
    Visitar: ['Visit', 'Visitar'],
    'Abrir {0} em uma nova janela do navegador': [
      'Open {0} in a new browser window',
      'Abrir {0} en una nueva ventana del navegador',
    ],
    'Ativa': ['Active', 'Activa'],
    Expirada: ['Expired', 'Expirada'],
    'Sem login': ['Not logged in', 'Sin inicio de sesión'],
    Desconhecida: ['Unknown', 'Desconocida'],
    Relogar: ['Log in again', 'Iniciar sesión de nuevo'],
    'Limpar sessão': ['Clear session', 'Borrar sesión'],
    'Apagar a sessão e abrir o login do jogo nesta conta': [
      'Erase the session and open the game login on this account',
      'Borrar la sesión y abrir el inicio de sesión del juego en esta cuenta',
    ],
    'Relogar {0}? A sessão salva será apagada e o jogo vai pedir login.': [
      'Log in again on {0}? The saved session will be erased and the game will ask for login.',
      '¿Iniciar sesión de nuevo en {0}? La sesión guardada se borrará y el juego pedirá inicio de sesión.',
    ],
    'Cast ativo: +{0}%': ['Cast on: +{0}%', 'Cast activo: +{0}%'],
    'Cast desligado': ['Cast off', 'Cast apagado'],
    'XP Pokémon': ['Pokémon XP', 'XP Pokémon'],
    Loot: ['Loot', 'Botín'],
    Evento: ['Event', 'Evento'],
    Mentoria: ['Mentoring', 'Mentoría'],
    'Hunt: {0}': ['Hunt: {0}', 'Hunt: {0}'],
    '{0} abates/h': ['{0} kills/h', '{0} derrotas/h'],
    '{0} de saldo': ['{0} balance', '{0} de saldo'],
    '{0} XP na sessão': ['{0} XP in the session', '{0} XP en la sesión'],
    'Lido do Hunt Analyzer do jogo': [
      'Read from the game Hunt Analyzer',
      'Leído del Hunt Analyzer del juego',
    ],
    // Layout das lives, menu lateral e alertas sonoros
    'Layout das lives': ['Lives layout', 'Diseño de directos'],
    Mosaico: ['Mosaic', 'Mosaico'],
    'Mostra todas as lives juntas': [
      'Shows all lives together',
      'Muestra todos los directos juntos',
    ],
    'Uma live em destaque': ['One live in the spotlight', 'Un directo en destaque'],
    'Tela única': ['Single screen', 'Pantalla única'],
    'Uma live por vez': ['One live at a time', 'Un directo a la vez'],
    Revives: ['Revives', 'Revives'],
    'Avisar quando os revives chegarem a este número': [
      'Warn when revives reach this number',
      'Avisar cuando los revives lleguen a este número',
    ],
    'Limite de revives': ['Revives limit', 'Límite de revives'],
    'Limite de poções': ['Potion limit', 'Límite de pociones'],
    'Limite de bolas': ['Ball limit', 'Límite de bolas'],
    'Alerta sonoro': ['Sound alert', 'Alerta sonora'],
    'Toca um som quando um alerta disparar': [
      'Plays a sound when an alert triggers',
      'Reproduce un sonido cuando salta una alerta',
    ],
    'Minimizar menu': ['Minimize menu', 'Minimizar menú'],
    'Mostrar menu': ['Show menu', 'Mostrar menú'],
    'Lives abertas': ['Open lives', 'Directos abiertos'],
    'Live anterior': ['Previous live', 'Directo anterior'],
    'Próxima live': ['Next live', 'Siguiente directo'],
    'Ir para esta live': ['Go to this live', 'Ir a este directo'],
    'Nenhuma live aberta.': ['No open lives.', 'Ningún directo abierto.'],
    'Twitch conectada': ['Twitch connected', 'Twitch conectada'],
    'Kick conectada': ['Kick connected', 'Kick conectada'],
    'Sessão da Twitch salva neste computador.': [
      'Twitch session saved on this computer.',
      'Sesión de Twitch guardada en este ordenador.',
    ],
    'Sessão da Kick salva neste computador.': [
      'Kick session saved on this computer.',
      'Sesión de Kick guardada en este ordenador.',
    ],
    'Conectado à Twitch e à Kick.': [
      'Connected to Twitch and Kick.',
      'Conectado a Twitch y Kick.',
    ],
    'Ligue "Abrir lives automaticamente" para assistir às lives oficiais.': [
      'Turn on "Open lives automatically" to watch the official lives.',
      'Activa "Abrir directos automáticamente" para ver los directos oficiales.',
    ],
    'Lives automáticas ligadas. Abra o jogo desta conta para o app abrir as lives oficiais.': [
      'Automatic lives on. Open the game on this account so the app opens the official lives.',
      'Directos automáticos activados. Abre el juego en esta cuenta para que la app abra los directos oficiales.',
    ],
    'Ligado. A conta principal do Poke Idle World abre até 5 lives oficiais ao vivo com bônus e troca quando a live cair. O cast é iniciado em todas as contas do Poke Idle World.': [
      'On. The main Poke Idle World account opens up to 5 official live streams with bonus and switches when a live ends. Cast is started on all Poke Idle World accounts.',
      'Activado. La cuenta principal de Poke Idle World abre hasta 5 directos oficiales en vivo con bono y cambia cuando el directo cae. El cast se inicia en todas las cuentas de Poke Idle World.',
    ],
    'Ligado. A conta principal abre até 2 lives oficiais ao vivo com pontos e troca quando a live cair. Abra o painel "Bônus Twitch" no jogo para o app ler os canais.': [
      'On. The main account opens up to 2 official live streams with points and switches when a live ends. Open the "Twitch Bonus" panel in the game so the app can read the channels.',
      'Activado. La cuenta principal abre hasta 2 directos oficiales en vivo con puntos y cambia cuando el directo cae. Abre el panel "Bono Twitch" en el juego para que la app lea los canales.',
    ],
    // Alertas: tipos, colapsavel, avisos e apoio
    'Painel, Avisos, Som': ['Panel, Notices, Sound', 'Panel, Avisos, Sonido'],
    'Escolher os tipos de alerta': ['Choose alert types', 'Elegir los tipos de alerta'],
    'Tipos de alerta': ['Alert types', 'Tipos de alerta'],
    Som: ['Sound', 'Sonido'],
    Nenhum: ['None', 'Ninguno'],
    'Recolher alertas': ['Collapse alerts', 'Contraer alertas'],
    'Expandir alertas': ['Expand alerts', 'Expandir alertas'],
    'Recolher lives automáticas': ['Collapse automatic lives', 'Contraer lives automáticas'],
    'Expandir lives automáticas': ['Expand automatic lives', 'Expandir lives automáticas'],
    'Minimizar conta': ['Minimize account', 'Minimizar cuenta'],
    'Expandir conta': ['Expand account', 'Expandir cuenta'],
    Limpar: ['Clear', 'Limpiar'],
    'Limpar avisos': ['Clear notices', 'Limpiar avisos'],
    Apoio: ['Support', 'Apoyo'],
    'Ativar apoio': ['Enable support', 'Activar apoyo'],
    'Ativar apoio (Mellowtel)': ['Enable support (Mellowtel)', 'Activar apoyo (Mellowtel)'],
    'Gerenciar consentimento': ['Manage consent', 'Gestionar consentimiento'],
    'Abrir os ajustes de consentimento do apoio': [
      'Open the support consent settings',
      'Abrir los ajustes de consentimiento del apoyo',
    ],
    'Não consegui abrir os ajustes do apoio.': [
      'Could not open the support settings.',
      'No pude abrir los ajustes del apoyo.',
    ],
    'Saiba mais': ['Learn more', 'Saber más'],
    'Apoio opcional': ['Optional support', 'Apoyo opcional'],
    'Ativar ou desativar o apoio via compartilhamento de banda': [
      'Turn bandwidth sharing support on or off',
      'Activar o desactivar el apoyo mediante compartición de banda',
    ],
    'Apoio indisponível neste momento': [
      'Support unavailable right now',
      'Apoyo no disponible en este momento',
    ],
    'O app usa um pouco da sua internet que está sem uso, com o serviço Mellowtel. Isso gera uma receita pequena para o projeto. Nada é compartilhado sem você ligar. Você desliga quando quiser neste mesmo botão.': [
      'The app uses a little of your unused internet through the Mellowtel service. This generates a small revenue for the project. Nothing is shared unless you turn it on. You can turn it off anytime with this same switch.',
      'La app usa un poco de tu internet sin usar mediante el servicio Mellowtel. Esto genera un pequeño ingreso para el proyecto. No se comparte nada si no lo activas. Puedes desactivarlo cuando quieras con este mismo botón.',
    ],
    'Termos e privacidade do apoio:': [
      'Support terms and privacy:',
      'Términos y privacidad del apoyo:',
    ],
    Termos: ['Terms', 'Términos'],
    Privacidade: ['Privacy', 'Privacidad'],
    'Apoio ativado.': ['Support enabled.', 'Apoyo activado.'],
    'Apoio desativado.': ['Support disabled.', 'Apoyo desactivado.'],
    'Não consegui mudar o apoio.': ['Could not change support.', 'No pude cambiar el apoyo.'],
    'Atualizar agora': ['Update now', 'Actualizar ahora'],
    'Verificar atualização': ['Check for updates', 'Buscar actualización'],
    'Versão {0} disponível.': ['Version {0} available.', 'Versión {0} disponible.'],
    'Baixando atualização...': ['Downloading update...', 'Descargando actualización...'],
    'Baixando atualização... {0}%': ['Downloading update... {0}%', 'Descargando actualización... {0}%'],
    'Baixando...': ['Downloading...', 'Descargando...'],
    'Versão {0} pronta. Reinicie para carregar a nova versão.': [
      'Version {0} is ready. Restart to load the new version.',
      'Versión {0} lista. Reinicia para cargar la nueva versión.',
    ],
    'Reiniciar e atualizar': ['Restart and update', 'Reiniciar y actualizar'],
    'Reiniciando para atualizar...': ['Restarting to update...', 'Reiniciando para actualizar...'],
    'Reiniciando...': ['Restarting...', 'Reiniciando...'],
    'Falha na atualização: {0}': ['Update failed: {0}', 'Error al actualizar: {0}'],
    'Tentar novamente': ['Try again', 'Intentar de nuevo'],
    'Não foi possível verificar a atualização: {0}': [
      'Could not check for updates: {0}',
      'No se pudo buscar la actualización: {0}',
    ],
    'Você está na versão mais recente.': [
      'You are on the latest version.',
      'Estás en la última versión.',
    ],
    'Não foi possível iniciar a atualização.': [
      'Could not start the update.',
      'No se pudo iniciar la actualización.',
    ],
    // Desempenho, resumo, Discord, transmissao e inicio com o Windows
    'Recarrega a conta quando a memória dela passar deste limite (0 desliga)': [
      'Reloads the account when its memory goes above this limit (0 turns it off)',
      'Recarga la cuenta cuando su memoria supere este límite (0 lo desactiva)',
    ],
    'Reload por conta (MB)': ['Reload per account (MB)', 'Recarga por cuenta (MB)'],
    'Limite de memória por conta': ['Memory limit per account', 'Límite de memoria por cuenta'],
    'CPU da máquina': ['Machine CPU', 'CPU de la máquina'],
    'Memória do app': ['App memory', 'Memoria de la app'],
    'Processo GPU': ['GPU process', 'Proceso GPU'],
    'Recarga automática': ['Automatic reload', 'Recarga automática'],
    '{0} núcleos': ['{0} cores', '{0} núcleos'],
    '{0}% de um núcleo': ['{0}% of one core', '{0}% de un núcleo'],
    'soma dos processos': ['sum of processes', 'suma de los procesos'],
    'limite {0}': ['limit {0}', 'límite {0}'],
    'Recarga automática desligada': ['Automatic reload off', 'Recarga automática desactivada'],
    'Acima do limite da recarga automática': [
      'Above the automatic reload limit',
      'Por encima del límite de recarga automática',
    ],
    'Perto do limite da recarga automática': [
      'Near the automatic reload limit',
      'Cerca del límite de recarga automática',
    ],
    'Jogos ({0})': ['Games ({0})', 'Juegos ({0})'],
    'Lives abertas ({0})': ['Open lives ({0})', 'Directos abiertos ({0})'],
    'App e GPU': ['App and GPU', 'App y GPU'],
    '{0}% CPU · {1}': ['{0}% CPU · {1}', '{0}% CPU · {1}'],
    'CPU {0}% · RAM {1} MB': ['CPU {0}% · RAM {1} MB', 'CPU {0}% · RAM {1} MB'],
    'Esconde os nomes das contas na tela, nos avisos e no Discord': [
      'Hides the account names on screen, in notices and on Discord',
      'Oculta los nombres de las cuentas en pantalla, en los avisos y en Discord',
    ],
    'Modo transmissão': ['Streamer mode', 'Modo transmisión'],
    'Receba avisos também no Discord (webhook opcional)': [
      'Also get notices on Discord (optional webhook)',
      'Recibe avisos también en Discord (webhook opcional)',
    ],
    'Webhook do Discord': ['Discord webhook', 'Webhook de Discord'],
    'Enquanto você estava fora': ['While you were away', 'Mientras estabas fuera'],
    'Fechar resumo': ['Close summary', 'Cerrar resumen'],
    'Você ficou fora por {0}.': ['You were away for {0}.', 'Estuviste fuera durante {0}.'],
    'Quedas: {0} · Recargas: {1}': ['Crashes: {0} · Reloads: {1}', 'Caídas: {0} · Recargas: {1}'],
    'Nenhuma conta caiu ou recarregou enquanto você estava fora.': [
      'No account crashed or reloaded while you were away.',
      'Ninguna cuenta se cayó o recargó mientras estabas fuera.',
    ],
    '{0} queda(s)': ['{0} crash(es)', '{0} caída(s)'],
    '{0} volta(s)': ['{0} return(s)', '{0} vuelta(s)'],
    '{0} recarga(s)': ['{0} reload(s)', '{0} recarga(s)'],
    '{0} login': ['{0} login', '{0} inicio de sesión'],
    'Abre o app quando o Windows iniciar': [
      'Opens the app when Windows starts',
      'Abre la app cuando Windows se inicia',
    ],
    'Abrir com o Windows': ['Open with Windows', 'Abrir con Windows'],
    // Resumo diario
    'Resumo diário': ['Daily summary', 'Resumen diario'],
    'Fechar resumo diário': ['Close daily summary', 'Cerrar resumen diario'],
    'Resumo de {0}.': ['Summary for {0}.', 'Resumen de {0}.'],
    'Quedas: {0} · Voltas: {1} · Recargas: {2} · Logins: {3}': [
      'Crashes: {0} · Returns: {1} · Reloads: {2} · Logins: {3}',
      'Caídas: {0} · Vueltas: {1} · Recargas: {2} · Inicios de sesión: {3}',
    ],
    'Sem login agora: {0}': ['No login now: {0}', 'Sin inicio de sesión ahora: {0}'],
    'Nenhuma conta caiu, recarregou ou ficou sem login nas últimas 24 h.': [
      'No account crashed, reloaded or lost its login in the last 24 h.',
      'Ninguna cuenta se cayó, recargó o quedó sin inicio de sesión en las últimas 24 h.',
    ],
    'sem login': ['no login', 'sin inicio de sesión'],
    '{0} ouro/h': ['{0} gold/h', '{0} oro/h'],
    '{0} XP/h': ['{0} XP/h', '{0} XP/h'],
    // Histórico de resumos
    'Histórico de resumos (7 dias)': ['Summary history (7 days)', 'Historial de resúmenes (7 días)'],
    'Comparado ao dia anterior ({0}): {1}.': [
      'Compared to the previous day ({0}): {1}.',
      'Comparado con el día anterior ({0}): {1}.',
    ],
    'Comparado à média dos dias anteriores: {0}.': [
      'Compared to the average of previous days: {0}.',
      'Comparado con el promedio de los días anteriores: {0}.',
    ],
    'sem mudança': ['no change', 'sin cambios'],
    'Quedas {0}': ['Crashes {0}', 'Caídas {0}'],
    'Voltas {0}': ['Returns {0}', 'Vueltas {0}'],
    'Recargas {0}': ['Reloads {0}', 'Recargas {0}'],
    'Logins {0}': ['Logins {0}', 'Inicios de sesión {0}'],
    'Sem login {0}': ['No login {0}', 'Sin inicio de sesión {0}'],
    'quedas {0}': ['crashes {0}', 'caídas {0}'],
    'voltas {0}': ['returns {0}', 'vueltas {0}'],
    'recargas {0}': ['reloads {0}', 'recargas {0}'],
    'logins {0}': ['logins {0}', 'inicios de sesión {0}'],
    'sem login {0}': ['no login {0}', 'sin inicio de sesión {0}'],
    'ouro/h {0}': ['gold/h {0}', 'oro/h {0}'],
    'XP/h {0}': ['XP/h {0}', 'XP/h {0}'],
    // Guia de primeiro acesso
    'Abrir o guia': ['Open the guide', 'Abrir la guía'],
    Pular: ['Skip', 'Saltar'],
    Anterior: ['Previous', 'Anterior'],
    'Próximo': ['Next', 'Siguiente'],
    Concluir: ['Finish', 'Finalizar'],
    'Passo {0} de {1}': ['Step {0} of {1}', 'Paso {0} de {1}'],
    Contas: ['Accounts', 'Cuentas'],
    Dados: ['Data', 'Datos'],
    'Opções': ['Options', 'Opciones'],
    'Bem-vindo ao Poke Idle Manager': [
      'Welcome to Poke Idle Manager',
      'Bienvenido a Poke Idle Manager',
    ],
    'Este guia mostra o que cada parte do painel faz. Use Próximo para seguir, Pular para fechar agora e o botão ? no topo para abrir o guia de novo.': [
      'This guide shows what each part of the panel does. Use Next to continue, Skip to close it now and the ? button at the top to open the guide again.',
      'Esta guía muestra qué hace cada parte del panel. Usa Siguiente para continuar, Saltar para cerrarla ahora y el botón ? de arriba para abrir la guía de nuevo.',
    ],
    'Escolha o jogo que quer ver. O painel e os cartões mostram só as contas do jogo escolhido.': [
      'Choose the game you want to see. The panel and the cards show only the accounts of the chosen game.',
      'Elige el juego que quieres ver. El panel y las tarjetas muestran solo las cuentas del juego elegido.',
    ],
    'Clique em + Conta para adicionar uma conta e faça o login no jogo. Cada jogo aceita até 4 contas. Nos cartões você abre, recarrega, silencia, ajusta o zoom e renomeia cada conta.': [
      'Click + Account to add an account and log in to the game. Each game accepts up to 4 accounts. On the cards you open, reload, mute, adjust the zoom and rename each account.',
      'Haz clic en + Cuenta para añadir una cuenta e inicia sesión en el juego. Cada juego acepta hasta 4 cuentas. En las tarjetas abres, recargas, silencias, ajustas el zoom y renombras cada cuenta.',
    ],
    'Escolha como mostrar as contas: Grade, Destaque ou Única. Recarregar abre todas de novo. Mude a posição do painel e deixe os cartões menores com Compacto. Ctrl+Shift+L alterna o layout.': [
      'Choose how to show the accounts: Grid, Spotlight or Single. Reload opens all of them again. Change the panel position and make the cards smaller with Compact. Ctrl+Shift+L switches the layout.',
      'Elige cómo mostrar las cuentas: Cuadrícula, Destacado o Única. Recargar las abre todas de nuevo. Cambia la posición del panel y haz las tarjetas más pequeñas con Compacto. Ctrl+Shift+L cambia el diseño.',
    ],
    'Ligue Abrir lives automaticamente para a conta principal abrir as lives oficiais escondidas e no mudo. Escolha o limite de lives e use Ver lives para trocar para as lives. As horas e os pontos viram bônus no jogo.': [
      'Turn on Open lives automatically so the main account opens the official lives hidden and muted. Choose the lives limit and use Show lives to switch to the lives. Hours and points become bonuses in the game.',
      'Activa Abrir directos automáticamente para que la cuenta principal abra los directos oficiales ocultos y silenciados. Elige el límite de directos y usa Ver directos para cambiar a los directos. Las horas y los puntos se convierten en bonos en el juego.',
    ],
    'Aqui você vê o uso de CPU, memória e GPU do app. A recarga automática recarrega as páginas quando a memória passa do limite que você definir (0 desliga).': [
      'Here you see the app CPU, memory and GPU use. Automatic reload reloads the pages when the memory goes above the limit you set (0 turns it off).',
      'Aquí ves el uso de CPU, memoria y GPU de la app. La recarga automática recarga las páginas cuando la memoria supera el límite que definas (0 lo desactiva).',
    ],
    'Ligue o aviso de poções, bolas ou revives e escolha o número mínimo. Escolha onde o aviso aparece: Painel, Avisos ou Som. Com o webhook do Discord, os avisos também vão para o seu servidor.': [
      'Turn on the warning for potions, balls or revives and choose the minimum number. Choose where the warning appears: Panel, Notices or Sound. With the Discord webhook, notices also go to your server.',
      'Activa el aviso de pociones, bolas o revives y elige el número mínimo. Elige dónde aparece el aviso: Panel, Avisos o Sonido. Con el webhook de Discord, los avisos también van a tu servidor.',
    ],
    'Avisos e resumos': ['Notices and summaries', 'Avisos y resúmenes'],
    'A lista Avisos mostra o que aconteceu, com a hora de cada aviso. Quando você volta, o painel mostra o resumo do tempo fora; uma vez por dia aparecem o resumo diário e o histórico dos últimos 7 dias.': [
      'The Notices list shows what happened, with the time of each notice. When you come back, the panel shows the summary of the time away; once a day the daily summary and the last 7 days history appear.',
      'La lista Avisos muestra lo que pasó, con la hora de cada aviso. Cuando vuelves, el panel muestra el resumen del tiempo fuera; una vez al día aparecen el resumen diario y el historial de los últimos 7 días.',
    ],
    'O Modo transmissão esconde os nomes das contas na tela, nos avisos e no Discord. Escolha o Tema aqui e o idioma no botão EN, ES ou PT no topo.': [
      'Streamer mode hides the account names on screen, in notices and on Discord. Choose the Theme here and the language in the EN, ES or PT button at the top.',
      'El Modo transmisión oculta los nombres de las cuentas en pantalla, en los avisos y en Discord. Elige el Tema aquí y el idioma en el botón EN, ES o PT de arriba.',
    ],
    'Exportar histórico salva as últimas 24 h em CSV. Exportar backup guarda contas e ajustes, e Importar backup traz tudo de volta. Verificar atualização busca uma versão nova.': [
      'Export history saves the last 24 h as CSV. Export backup keeps accounts and options, and Import backup brings everything back. Check for updates looks for a new version.',
      'Exportar historial guarda las últimas 24 h en CSV. Exportar copia guarda cuentas y ajustes, e Importar copia lo recupera todo. Buscar actualización busca una versión nueva.',
    ],
    'O apoio é opcional: usa um pouco da sua internet sem uso com o Mellowtel e gera uma receita pequena para o projeto. Você liga e desliga quando quiser.': [
      'Support is optional: it uses a little of your unused internet through Mellowtel and generates a small revenue for the project. You turn it on and off whenever you want.',
      'El apoyo es opcional: usa un poco de tu internet sin usar mediante Mellowtel y genera un pequeño ingreso para el proyecto. Lo activas y desactivas cuando quieras.',
    ],
    'Manter ativo impede o Windows de suspender o app. Abrir com o Windows inicia o app junto com o sistema. Sair fecha o app por completo.': [
      'Keep awake stops Windows from suspending the app. Open with Windows starts the app with the system. Quit closes the app completely.',
      'Mantener activo impide que Windows suspenda la app. Abrir con Windows inicia la app junto con el sistema. Salir cierra la app por completo.',
    ],
    'Tudo pronto': ['All set', 'Todo listo'],
    'Agora é só usar o painel. Para ver o guia de novo, clique no botão ? no topo do painel.': [
      'Now just use the panel. To see the guide again, click the ? button at the top of the panel.',
      'Ahora solo usa el panel. Para ver la guía de nuevo, haz clic en el botón ? de arriba del panel.',
    ],
  }

  let idioma = 'pt'
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo === 'en' || salvo === 'es' || salvo === 'pt') idioma = salvo
  } catch {
    // sem armazenamento: fica em portugues
  }

  const originais = new Map()
  const atributos = ['title', 'aria-label', 'placeholder', 'alt']
  const ouvintes = []

  function preencher(texto, args) {
    return String(texto).replace(/\{(\d+)\}/g, (tudo, i) => {
      const valor = args[Number(i)]
      return valor === undefined || valor === null ? tudo : String(valor)
    })
  }

  function traduzido(chave) {
    if (idioma === 'pt') return null
    const par = DIC[chave]
    if (!par) return null
    return idioma === 'en' ? par[0] : par[1]
  }

  function tr(texto, ...args) {
    const base = String(texto == null ? '' : texto)
    const alvo = traduzido(base)
    return preencher(alvo || base, args)
  }

  function proximoIdioma() {
    return IDIOMAS[(IDIOMAS.indexOf(idioma) + 1) % IDIOMAS.length]
  }

  function tituloIdioma() {
    if (idioma === 'pt') return 'Mudar para inglês'
    if (idioma === 'en') return 'Cambiar a español'
    return 'Mudar para português'
  }

  function pintarBotao() {
    const botao = document.getElementById('idioma')
    if (!botao) return
    botao.textContent = proximoIdioma().toUpperCase()
    const titulo = tr(tituloIdioma())
    botao.title = titulo
    botao.setAttribute('aria-label', titulo)
  }

  function guardarOriginal(no, valor) {
    if (!originais.has(no)) originais.set(no, valor)
  }

  function traduzirTexto(no) {
    const atual = no.nodeValue
    if (!atual) return
    const limpo = atual.trim()
    if (!limpo) return
    const alvo = traduzido(limpo)
    if (!alvo || alvo === limpo) return
    guardarOriginal(no, atual)
    no.nodeValue = atual.replace(limpo, alvo)
  }

  function traduzirAtributos(elemento) {
    if (!elemento.hasAttribute) return
    for (const nome of atributos) {
      if (!elemento.hasAttribute(nome)) continue
      const atual = elemento.getAttribute(nome) || ''
      const limpo = atual.trim()
      if (!limpo) continue
      const alvo = traduzido(limpo)
      if (!alvo || alvo === limpo) continue
      let registro = originais.get(elemento)
      if (!registro) {
        registro = {}
        originais.set(elemento, registro)
      }
      if (!(nome in registro)) registro[nome] = atual
      elemento.setAttribute(nome, alvo)
    }
  }

  function percorrer(raiz) {
    if (!raiz) return
    if (raiz.nodeType === 3) {
      traduzirTexto(raiz)
      return
    }
    if (raiz.nodeType !== 1 && raiz.nodeType !== 9) return
    if (raiz.nodeType === 1) traduzirAtributos(raiz)
    const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    let no = andador.nextNode()
    while (no) {
      if (no.nodeType === 3) traduzirTexto(no)
      else traduzirAtributos(no)
      no = andador.nextNode()
    }
  }

  function voltarAoPortugues() {
    for (const [no, valor] of originais) {
      if (no.nodeType === 3) {
        no.nodeValue = valor
      } else if (valor && typeof valor === 'object') {
        for (const [nome, original] of Object.entries(valor)) no.setAttribute(nome, original)
      }
    }
    originais.clear()
  }

  function aplicar() {
    voltarAoPortugues()
    document.documentElement.lang = idioma === 'en' ? 'en' : idioma === 'es' ? 'es' : 'pt-BR'
    // Primeiro o app redesenha o que ele monta; depois o HTML fixo e traduzido.
    for (const ouvinte of ouvintes) {
      try {
        ouvinte(idioma)
      } catch {
        // Um ouvinte com erro nao impede a troca de idioma.
      }
    }
    if (idioma !== 'pt') percorrer(document.body)
    pintarBotao()
  }

  function definir(novo) {
    if (!IDIOMAS.includes(novo)) return
    idioma = novo
    try {
      localStorage.setItem(CHAVE, idioma)
    } catch {
      // segue sem salvar
    }
    aplicar()
  }

  function alternar() {
    definir(proximoIdioma())
  }

  function onChange(callback) {
    if (typeof callback === 'function') ouvintes.push(callback)
  }

  window.IDLE_I18N = {
    tr,
    alternar,
    definir,
    aplicar,
    onChange,
    idioma: () => idioma,
  }

  document.addEventListener('DOMContentLoaded', () => {
    const botao = document.getElementById('idioma')
    if (botao) botao.addEventListener('click', alternar)
    aplicar()
  })
})()
