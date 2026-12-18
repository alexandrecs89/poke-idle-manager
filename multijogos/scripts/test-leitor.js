// Roda o leitor do Pokeidle.io em paginas de teste e confere os campos.
const { spawnSync } = require('node:child_process')
const path = require('node:path')

const raiz = path.resolve(__dirname, '..')
const electron = require('electron')

function lerFixture(nome, jogo = 'pokeidle-io') {
  const arquivo = path.join(raiz, 'test-fixtures', nome)
  const r = spawnSync(electron, ['.', '--smoke-leitor', arquivo], {
    cwd: raiz,
    encoding: 'utf8',
    timeout: 60000,
    env: { ...process.env, PIM_TESTE_JOGO: jogo },
  })
  const saida = String(r.stdout || '')
  const linha = saida.split(/\r?\n/).find((item) => item.startsWith('LEITOR '))
  if (!linha) {
    throw new Error('sem saida LEITOR para ' + nome + '\n' + saida + '\n' + String(r.stderr || ''))
  }
  return JSON.parse(linha.slice('LEITOR '.length))
}

const conferencias = []
function conferir(nome, atual, esperado) {
  const ok = JSON.stringify(atual) === JSON.stringify(esperado)
  conferencias.push({ nome, ok, atual, esperado })
  if (!ok) {
    console.error('FALHA ' + nome + ': veio ' + JSON.stringify(atual) + ', esperado ' + JSON.stringify(esperado))
  }
}

const hud = lerFixture('pokeidle-io-hud.html')
conferir('ok', hud.ok, true)
conferir('jogo', hud.jogo, 'pokeidle-io')
conferir('tela', hud.tela, 'jogo')
conferir('jogador', hud.jogador, 'TreinadorTeste')
conferir('nivel', hud.nivel, 42)
conferir('xpPct', hud.xpPct, 37.5)
conferir('ouro', hud.ouro, 1234567)
conferir('diamantes', hud.extras.diamantes, 12)
conferir('gemas', hud.extras.gemas, 3)
conferir('online', hud.extras.online, 456)
conferir('pokemon', hud.pokemon, { nome: 'Charizard', nivel: 50, hpPct: 82, xpPct: 45 })
conferir('equipe', hud.equipe, [
  { nome: 'Charizard', nivel: 50, hpPct: 82, ativo: true, shiny: true },
  { nome: 'Pikachu', nivel: 42, hpPct: 100, ativo: false, shiny: false },
])
conferir('mapa', hud.mapa, 'Rota 3 — Nv 12')
conferir('mapaPokeId', hud.extras.mapaPokeId, 6)
conferir('bolas', hud.bolas, 35)
conferir('pocoes', hud.pocoes, 12)
conferir('revives', hud.revives, 2)
conferir('porHora', hud.porHora, { ouro: 12345, xp: 98765 })
conferir('ultimoLog', hud.extras.ultimoLog, 'Selvagem derrotado')
conferir('sessaoOuro', hud.extras.sessaoOuro, 12345)
conferir('sessaoCapturas', hud.extras.sessaoCapturas, 4)

const login = lerFixture('pokeidle-io-login.html')
conferir('login.ok', login.ok, true)
conferir('login.tela', login.tela, 'login')
conferir('login.jogador', login.jogador, null)
conferir('login.ouro', login.ouro, null)
conferir('login.equipe', login.equipe, [])

conferir('twitch.vazio', hud.twitch, {
  situacao: 'desconhecido',
  vinculado: null,
  login: null,
  pct: null,
  bonus: { xp: null, captura: null, shiny: null },
  bonusFim: null,
  canais: [],
})

const twitch = lerFixture('pokeidle-io-twitch.html')
conferir('twitch.tela', twitch.tela, 'jogo')
conferir('twitch.situacao', twitch.twitch.situacao, 'ativo')
conferir('twitch.vinculado', twitch.twitch.vinculado, true)
conferir('twitch.login', twitch.twitch.login, 'bossinha')
conferir('twitch.pct', twitch.twitch.pct, 15)
conferir('twitch.bonus', twitch.twitch.bonus, {
  xp: 1893456000000,
  captura: 1893459600000,
  shiny: null,
})
conferir('twitch.bonusFim', twitch.twitch.bonusFim, 1893456000000)
conferir('twitch.canais', twitch.twitch.canais, [
  { login: 'canaloficial1', nome: 'Canal Oficial 1', aoVivo: true, pontosAtivos: true },
  { login: 'canal_oficial_2', nome: 'Canal Oficial 2', aoVivo: false, pontosAtivos: false },
])

// Poke Idle World: HUD, login e painel de captura.
const worldHud = lerFixture('pokeidle-world-hud.html', 'pokeidle-world')
conferir('world.ok', worldHud.ok, true)
conferir('world.jogo', worldHud.jogo, 'pokeidle-world')
conferir('world.tela', worldHud.tela, 'jogo')
conferir('world.jogador', worldHud.jogador, 'TreinadorWorld')
conferir('world.nivel', worldHud.nivel, 120)
conferir('world.mapa', worldHud.mapa, 'Cerulean')
conferir('world.ouro', worldHud.ouro, 2500000)
conferir('world.porHora', worldHud.porHora, { ouro: 66058.25, xp: 6716426 })
conferir('world.bolas', worldHud.bolas, 50)
conferir('world.pocoes', worldHud.pocoes, 121)
conferir('world.revives', worldHud.revives, 3)
conferir('world.pokemon', worldHud.pokemon, { nome: 'Charizard', nivel: 150, hpPct: 82, xpPct: 45 })
conferir('world.equipe', worldHud.equipe, [
  { nome: 'Charizard', nivel: 150, hpPct: 82, ativo: true, shiny: false },
  { nome: 'Pikachu', nivel: 42, hpPct: 100, ativo: false, shiny: false },
])
conferir('world.extras', worldHud.extras, {
  analisador: 1,
  huntAbatesPorHora: 1234,
  huntSaldo: -12345,
  huntXpSessao: 9876543,
})

const worldLogin = lerFixture('pokeidle-world-login.html', 'pokeidle-world')
conferir('world.login.tela', worldLogin.tela, 'login')
conferir('world.login.jogador', worldLogin.jogador, null)
conferir('world.login.equipe', worldLogin.equipe, [])

const worldCaptura = lerFixture('pokeidle-world-capture.html', 'pokeidle-world')
conferir('world.captura.bolas', worldCaptura.bolas, 367)
conferir('world.captura.pocoes', worldCaptura.pocoes, null)

// Sem ouro visivel no HUD, "Live Coins" nao pode virar ouro.
const worldLiveCoins = lerFixture('pokeidle-world-livecoins.html', 'pokeidle-world')
conferir('world.livecoins.tela', worldLiveCoins.tela, 'jogo')
conferir('world.livecoins.jogador', worldLiveCoins.jogador, 'DonaMaxima')
conferir('world.livecoins.mapa', worldLiveCoins.mapa, 'Taekwondo Hitmontop')
conferir('world.livecoins.ouro', worldLiveCoins.ouro, null)

// Jogos registrados e reconhecimento de endereco.
const jogos = require('../dist/jogos/index.js')
conferir('jogos.lista', jogos.listarJogos().map((j) => j.id), ['pokeidle-io', 'pokeidle-world'])
conferir('jogos.url.io', jogos.jogoPorUrl('https://pokeidle.io/app').id, 'pokeidle-io')
conferir('jogos.url.world', jogos.jogoPorUrl('https://poke.idleworld.online/play').id, 'pokeidle-world')
conferir('jogos.url.world.curto', jogos.jogoPorUrl('https://pokeidle.world/').id, 'pokeidle-world')
conferir('jogos.url.fora', jogos.jogoPorUrl('https://exemplo.com/'), null)

// Funcoes puras de conflito e escolha de canal.
const tw = require('../dist/twitch.js')
const canais = [
  { login: 'offline', nome: 'Offline', aoVivo: false, pontosAtivos: true },
  { login: 'sem_pontos', nome: 'Sem pontos', aoVivo: true, pontosAtivos: false },
  { login: 'vale', nome: 'Vale', aoVivo: true, pontosAtivos: true },
]
conferir('canalAutomatico', tw.canalAutomatico(canais), 'vale')
conferir('canalAutomatico.sem', tw.canalAutomatico([]), null)
conferir('escolherCanal.manual', tw.escolherCanalTwitch(canais, 'offline'), 'offline')
conferir('escolherCanal.fora', tw.escolherCanalTwitch(canais, 'nao_existe'), 'vale')
conferir('particaoTwitch', tw.particaoTwitch('759e12f0'), 'persist:idle-multi-twitch-759e12f0')
conferir('particaoTwitch.limpa', tw.particaoTwitch('../x y'), 'persist:idle-multi-twitch-xy')
conferir('particaoTwitch.vazia', tw.particaoTwitch(''), 'persist:idle-multi-twitch-conta')
conferir('particaoTwitch.diferenteDoJogo', tw.particaoTwitch('a') === 'persist:idle-multi-a', false)
conferir('assistir.semLogin', tw.podeAssistirTwitch({ rodando: true, twitchOn: true, twitchLogin: null }), false)
conferir('assistir.loginInvalido', tw.podeAssistirTwitch({ rodando: true, twitchOn: true, twitchLogin: '' }), false)
conferir('assistir.semPermissao', tw.podeAssistirTwitch({ rodando: true, twitchOn: false, twitchLogin: 'bossinha' }), false)
conferir('assistir.parada', tw.podeAssistirTwitch({ rodando: false, twitchOn: true, twitchLogin: 'bossinha' }), false)
conferir('assistir.ok', tw.podeAssistirTwitch({ rodando: true, twitchOn: true, twitchLogin: 'Bossinha' }), true)

// Lives automaticas: escolha e conta principal.
const canaisAuto = [
  { login: 'canal_a', nome: 'A', aoVivo: true, pontosAtivos: true },
  { login: 'canal_b', nome: 'B', aoVivo: true, pontosAtivos: true },
  { login: 'canal_c', nome: 'C', aoVivo: false, pontosAtivos: true },
  { login: 'canal_d', nome: 'D', aoVivo: true, pontosAtivos: false },
  { login: 'canal_e', nome: 'E', aoVivo: true, pontosAtivos: true },
]
conferir('auto.todos', tw.escolherCanaisAuto([], canaisAuto, 5), ['canal_a', 'canal_b', 'canal_e'])
conferir('auto.max', tw.escolherCanaisAuto([], canaisAuto, 2), ['canal_a', 'canal_b'])
conferir('auto.mantem', tw.escolherCanaisAuto(['canal_e', 'canal_c', 'xx'], canaisAuto, 2), ['canal_e', 'canal_a'])
conferir('auto.semLive', tw.escolherCanaisAuto(['canal_a'], canaisAuto.filter((c) => !c.aoVivo), 5), [])
conferir('auto.ordem', tw.escolherCanaisAuto(['canal_b', 'canal_a'], canaisAuto, 5), ['canal_b', 'canal_a', 'canal_e'])
conferir('auto.conta.escolhida', tw.contaPrincipalAuto([
  { id: 'w1', jogoId: 'pokeidle-world', twitchLogin: 'x' },
  { id: 'i1', jogoId: 'pokeidle-io', twitchLogin: null },
  { id: 'i2', jogoId: 'pokeidle-io', twitchLogin: 'bossinha' },
], 'i1'), 'i1')
conferir('auto.conta.vinculada', tw.contaPrincipalAuto([
  { id: 'w1', jogoId: 'pokeidle-world', twitchLogin: 'x' },
  { id: 'i1', jogoId: 'pokeidle-io', twitchLogin: null },
  { id: 'i2', jogoId: 'pokeidle-io', twitchLogin: 'bossinha' },
], null), 'i2')
conferir('auto.conta.primeira', tw.contaPrincipalAuto([
  { id: 'w1', jogoId: 'pokeidle-world' },
  { id: 'i1', jogoId: 'pokeidle-io' },
], 'w1'), 'i1')
conferir('auto.conta.nada', tw.contaPrincipalAuto([{ id: 'w1', jogoId: 'pokeidle-world' }], null), null)
conferir('auto.conta.world', tw.contaPrincipalAuto([
  { id: 'io1', jogoId: 'pokeidle-io', twitchLogin: 'bossinha' },
  { id: 'w1', jogoId: 'pokeidle-world' },
  { id: 'w2', jogoId: 'pokeidle-world' },
], null, 'pokeidle-world'), 'w1')
conferir('auto.conta.worldEscolhida', tw.contaPrincipalAuto([
  { id: 'io1', jogoId: 'pokeidle-io' },
  { id: 'w1', jogoId: 'pokeidle-world' },
  { id: 'w2', jogoId: 'pokeidle-world' },
], 'w2', 'pokeidle-world'), 'w2')
conferir('auto.conta.worldIgnoraIo', tw.contaPrincipalAuto([
  { id: 'io1', jogoId: 'pokeidle-io' },
  { id: 'w1', jogoId: 'pokeidle-world' },
], 'io1', 'pokeidle-world'), 'w1')

// Lives do Poke Idle World: escolha por plataforma, destaque e parceiros.
conferir('world.ref', tw.normalizarLiveRef({ platform: 'kick', login: 'KK_User' }), {
  platform: 'kick',
  login: 'kk_user',
})
conferir('world.refInvalida', tw.normalizarLiveRef({ platform: 'outro', login: 'valido' }), null)
const parceirosWorld = [
  { platform: 'twitch', login: 'tw_comum', name: 'C', live: true, viewers: 500, bonus: true, featured: false },
  { platform: 'twitch', login: 'tw_destaque', name: 'D', live: true, viewers: 2000, bonus: true, featured: true },
  { platform: 'twitch', login: 'tw_offline', name: 'O', live: false, viewers: 1, bonus: true, featured: false },
  { platform: 'twitch', login: 'tw_sem_bonus', name: 'S', live: true, viewers: 50, bonus: false, featured: false },
  { platform: 'twitch', login: 'tw_parceiro', name: 'P', live: true, viewers: 900, bonus: true, featured: false },
  { platform: 'kick', login: 'kk_um', name: 'K1', live: true, viewers: 10, bonus: true, featured: true },
]
const poolTwitch = tw.rankedPlatform(parceirosWorld, ['twitch:tw_parceiro'])
conferir('world.ranked', poolTwitch.map((p) => p.login), ['tw_destaque', 'tw_parceiro', 'tw_comum'])
const soKick = [
  { platform: 'twitch', login: 'tw_offline', name: 'O', live: false, viewers: 1, bonus: true, featured: false },
  { platform: 'kick', login: 'kk_um', name: 'K1', live: true, viewers: 10, bonus: true, featured: true },
  { platform: 'kick', login: 'kk_dois', name: 'K2', live: true, viewers: 20, bonus: true, featured: false },
]
conferir('world.kick', tw.rankedPlatform(soKick, []).map((p) => p.login), ['kk_um', 'kk_dois'])
conferir('world.semValidas', tw.rankedPlatform([parceirosWorld[2], parceirosWorld[3]], []), [])
conferir('world.escolhe', tw.escolherLives([], poolTwitch, ['twitch:tw_parceiro'], 2).map((r) => r.login), ['tw_destaque', 'tw_parceiro'])
conferir('world.prioridade', tw.escolherLives([{ platform: 'twitch', login: 'tw_comum' }], poolTwitch, ['twitch:tw_parceiro'], 2).map((r) => r.login), ['tw_parceiro', 'tw_destaque'])
conferir('world.vazio', tw.escolherLives([{ platform: 'twitch', login: 'tw_comum' }], [], [], 5), [])
conferir('conflito.um', tw.conflitosTwitch([{ id: 'a', rotulo: 'A', login: 'Bossinha' }]), [])
conferir('conflito.dois', tw.conflitosTwitch([
  { id: 'a', rotulo: 'A', login: 'bossinha' },
  { id: 'b', rotulo: 'B', login: 'BOSSINHA' },
  { id: 'c', rotulo: 'C', login: null },
]), [{ login: 'bossinha', ids: ['a', 'b'], rotulos: ['A', 'B'] }])

// Historico de 24 h e backup.
const hist = require('../dist/historico.js')
const agora = Date.UTC(2026, 11, 18, 12, 0, 0)
const umDia = 24 * 60 * 60 * 1000
const pontos = [
  { t: agora - umDia - 1000, id: 'a', xpPerHour: 999, goldPerHour: 1 },
  { t: agora - 3600_000, id: 'a', xpPerHour: 100, goldPerHour: 50 },
  { t: agora - 1800_000, id: 'b', xpPerHour: 200, goldPerHour: 80 },
]
conferir('historico.podar', hist.podarHistorico(pontos, agora).length, 2)
conferir('historico.podar.antigo', hist.podarHistorico(pontos, agora).some((p) => p.xpPerHour === 999), false)
const novos = hist.adicionarAmostra(pontos, [{ id: 'a', xpPerHour: 150, goldPerHour: 70 }], agora)
conferir('historico.amostra.total', novos.length, 3)
conferir('historico.amostra.novo', novos[novos.length - 1], { t: agora, id: 'a', xpPerHour: 150, goldPerHour: 70 })
conferir('historico.ler.invalido', hist.lerHistorico('x'), [])
conferir('historico.ler.filtra', hist.lerHistorico([{ t: 10, id: 'a', xpPerHour: 5 }, { t: 'x', id: 'b' }, null]).length, 1)
const gerado = hist.csvHistorico(novos, { a: 'Bossa; 1', b: 'Conta B' }, agora)
const linhasCsv = gerado.csv.split('\r\n')
conferir('csv.bom', gerado.csv.charCodeAt(0), 0xfeff)
conferir('csv.cabecalho', linhasCsv[0].replace(/^\ufeff/, ''), 'data_hora;conta;xp_por_hora;ouro_por_hora')
conferir('csv.linha', linhasCsv[1], '2026-12-18 11:00;Bossa, 1;100;50')
conferir('csv.linhas', gerado.linhas, 3)
const backupOk = {
  app: 'idle-multi',
  versao: 1,
  contas: [{ id: 'a1', jogoId: 'pokeidle-io', rotulo: 'Conta 1' }],
  layout: 'grade',
}
conferir('backup.ok', hist.validarBackup(JSON.stringify(backupOk), ['pokeidle-io'], 4).ok, true)
conferir('backup.json', hist.validarBackup('{', ['pokeidle-io'], 4), { ok: false, erro: 'json' })
conferir('backup.formato', hist.validarBackup('[]', ['pokeidle-io'], 4), { ok: false, erro: 'formato' })
conferir('backup.semContas', hist.validarBackup('{}', ['pokeidle-io'], 4), { ok: false, erro: 'sem-contas' })
conferir('backup.jogo', hist.validarBackup(JSON.stringify({ contas: [{ id: 'a', jogoId: 'outro' }] }), ['pokeidle-io'], 4), { ok: false, erro: 'jogo' })
conferir('backup.id', hist.validarBackup(JSON.stringify({ contas: [{ id: '', jogoId: 'pokeidle-io' }] }), ['pokeidle-io'], 4), { ok: false, erro: 'id' })
conferir('backup.idCaminho', hist.validarBackup(JSON.stringify({ contas: [{ id: '../x', jogoId: 'pokeidle-io' }] }), ['pokeidle-io'], 4), { ok: false, erro: 'id' })
conferir('backup.idBarras', hist.validarBackup(JSON.stringify({ contas: [{ id: 'a/b', jogoId: 'pokeidle-io' }] }), ['pokeidle-io'], 4), { ok: false, erro: 'id' })
conferir('backup.repetida', hist.validarBackup(JSON.stringify({ contas: [{ id: 'a', jogoId: 'pokeidle-io' }, { id: 'a', jogoId: 'pokeidle-io' }] }), ['pokeidle-io'], 4), { ok: false, erro: 'repetida' })
const cinco = Array.from({ length: 5 }, (_, i) => ({ id: 'c' + i, jogoId: 'pokeidle-io' }))
conferir('backup.limite', hist.validarBackup(JSON.stringify({ contas: cinco }), ['pokeidle-io'], 4), { ok: false, erro: 'limite' })

const falhas = conferencias.filter((item) => !item.ok).length
console.log('TESTE LEITOR: ' + (conferencias.length - falhas) + '/' + conferencias.length + ' conferencias ok')
process.exit(falhas ? 1 : 0)
