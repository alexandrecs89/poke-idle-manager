// Prova das funcoes novas: resumo da ausencia, webhook do Discord e leitura
// das metricas de processo.
const path = require('node:path')
const { criarResumo, iniciarAusencia, registrarEvento, finalizarAusencia, limparUltimo } = require(
  path.resolve(__dirname, '..', 'dist', 'resumo.js'),
)
const { normalizarWebhook, montarMensagemDiscord } = require(
  path.resolve(__dirname, '..', 'dist', 'discord.js'),
)
const {
  memoriaMbDe,
  cpuPercentualDe,
  cpuMaquinaDe,
  estadoLimiteMemoria,
  deveRecarregarPorMemoria,
  esperaRecuperacaoMs,
} = require(path.resolve(__dirname, '..', 'dist', 'recursos.js'))
const { leituraParada } = require(path.resolve(__dirname, '..', 'dist', 'saudeLeitura.js'))
const {
  classificarEvento,
  detectarEventosRaros,
  estadoEventosInicial,
} = require(path.resolve(__dirname, '..', 'dist', 'eventosRaros.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

// ---------- resumo ----------
const r = criarResumo()
registrarEvento(r, 'a', 'queda')
conferir('evento fora da ausencia e ignorado', r.contas.size === 0)

iniciarAusencia(r, 1000)
iniciarAusencia(r, 2000)
conferir('iniciar duas vezes mantem o primeiro horario', r.ausenteDesde === 1000)
registrarEvento(r, 'a', 'queda')
registrarEvento(r, 'a', 'volta')
registrarEvento(r, 'a', 'recarga')
registrarEvento(r, 'b', 'login')
const curto = finalizarAusencia(r, 30_000, 60_000)
conferir('ausencia menor que o minimo nao gera resumo', curto === null && r.ausenteDesde === null)
conferir('eventos sao limpos depois de fechar', r.contas.size === 0)
conferir('sem ausencia, finalizar devolve null', finalizarAusencia(r, 40_000, 60_000) === null)

iniciarAusencia(r, 1000)
registrarEvento(r, 'a', 'queda')
registrarEvento(r, 'a', 'queda')
registrarEvento(r, 'a', 'volta')
registrarEvento(r, 'b', 'recarga')
const resumo = finalizarAusencia(r, 61_000, 60_000)
conferir('ausencia gera resumo com o tempo', resumo && resumo.ms === 60_000 && resumo.desde === 1000)
const a = resumo && resumo.contas.find((c) => c.id === 'a')
const b = resumo && resumo.contas.find((c) => c.id === 'b')
conferir('conta a conta duas quedas e uma volta', a && a.queda === 2 && a.volta === 1 && a.recarga === 0)
conferir('conta b conta uma recarga', b && b.recarga === 1 && b.queda === 0)
conferir('ultimo resumo fica guardado', r.ultimo === resumo)
iniciarAusencia(r, 5000)
const vazio = finalizarAusencia(r, 66_000, 60_000)
conferir(
  'ausencia sem eventos gera resumo vazio',
  vazio && vazio.contas.length === 0 && vazio.ms === 61_000,
)
limparUltimo(r)
conferir('limparUltimo apaga o resumo', r.ultimo === null)

// ---------- Discord ----------
const bom = 'https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGH'
conferir('webhook do Discord valido', normalizarWebhook(bom) === bom)
conferir(
  'webhook discordapp valido',
  normalizarWebhook('https://discordapp.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz') !==
    '',
)
conferir('webhook com outro site e recusado', normalizarWebhook('https://example.com/api/webhooks/1/abc') === '')
conferir('webhook http e recusado', normalizarWebhook(bom.replace('https:', 'http:')) === '')
conferir('webhook vazio e recusado', normalizarWebhook('') === '' && normalizarWebhook(null) === '')
conferir('webhook com token curto e recusado', normalizarWebhook('https://discord.com/api/webhooks/123/curto') === '')
const msg = montarMensagemDiscord('  Conta 1\nperdeu a conexao  ')
conferir('mensagem vira uma linha so', msg === 'Conta 1 perdeu a conexao')
conferir('mensagem longa e cortada', montarMensagemDiscord('x'.repeat(3000)).length === 1900)

// ---------- recursos ----------
conferir('memoria usa privateBytes em KB', memoriaMbDe({ privateBytes: 2048 * 1024 }) === 2048)
conferir('memoria cai para workingSetSize', memoriaMbDe({ workingSetSize: 512 * 1024 }) === 512)
conferir('memoria ausente da zero', memoriaMbDe(null) === 0 && memoriaMbDe({}) === 0)
conferir('cpu arredonda e ignora negativo', cpuPercentualDe(12.345) === 12.3 && cpuPercentualDe(-3) === 0)
conferir('cpu da maquina divide pelos nucleos', cpuMaquinaDe(420, 12) === 35 && cpuMaquinaDe(120, 12) === 10)
conferir(
  'cpu da maquina: nucleos ou cpu invalidos dao zero',
  cpuMaquinaDe(420, 0) === 0 && cpuMaquinaDe(-5, 12) === 0 && cpuMaquinaDe(420, NaN) === 0,
)
conferir('limite: 0 ou negativo desliga', estadoLimiteMemoria(3000, 0) === 'desligado' && estadoLimiteMemoria(3000, -1) === 'desligado')
conferir('limite: abaixo de 85% fica ok', estadoLimiteMemoria(2000, 3072) === 'ok')
conferir('limite: a partir de 85% fica perto', estadoLimiteMemoria(2700, 3072) === 'perto')
conferir('limite: no limite ou acima fica acima', estadoLimiteMemoria(3072, 3072) === 'acima' && estadoLimiteMemoria(4000, 3072) === 'acima')
conferir('recarga: limite 0 desliga', deveRecarregarPorMemoria(9999, 0, 100_000, 0, 600_000) === false)
conferir('recarga: abaixo do limite nao recarrega', deveRecarregarPorMemoria(999, 1024, 100_000, 0, 600_000) === false)
conferir('recarga: no limite recarrega', deveRecarregarPorMemoria(1024, 1024, 100_000, 0, 600_000) === true)
conferir(
  'recarga: respeita a espera minima',
  deveRecarregarPorMemoria(2048, 1024, 100_000, 50_000, 600_000) === false &&
    deveRecarregarPorMemoria(2048, 1024, 650_000, 50_000, 600_000) === true,
)
conferir('recarga: valor invalido nao recarrega', deveRecarregarPorMemoria(NaN, 1024, 100_000, 0, 600_000) === false)
conferir('recuperacao: primeira espera usa a base', esperaRecuperacaoMs(1, 6000, 60_000) === 6000)
conferir('recuperacao: dobra a cada tentativa', esperaRecuperacaoMs(2, 6000, 60_000) === 12_000 && esperaRecuperacaoMs(3, 6000, 60_000) === 24_000)
conferir('recuperacao: respeita o teto', esperaRecuperacaoMs(10, 6000, 60_000) === 60_000)
conferir('recuperacao: valor invalido vira base zero', esperaRecuperacaoMs(0, NaN, 60_000) === 0)
conferir('leitura parada: abaixo do limite nao avisa', leituraParada(300_999, 1000, 300_000) === false)
conferir('leitura parada: no limite avisa', leituraParada(301_000, 1000, 300_000) === true)
conferir(
  'leitura parada: valor invalido ou limite zero nao avisa',
  leituraParada(NaN, 1000, 300_000) === false &&
    leituraParada(1000, 0, 300_000) === false &&
    leituraParada(1000, 1000, 0) === false,
)

// ---------- eventos raros ----------
conferir('evento: shiny pelo nome', classificarEvento('✨ Shiny Pikachu capturado') === 'shiny')
conferir('evento: item raro', classificarEvento('Achou uma Master Ball') === 'item')
conferir('evento: pedra de evolucao', classificarEvento('Ganhou uma pedra de evolução') === 'item')
conferir('evento: chefe', classificarEvento('Chefe apareceu na Rota 3') === 'chefe')
conferir('evento: boss', classificarEvento('World boss spawned') === 'chefe')
conferir('evento: linha comum nao classifica', classificarEvento('Selvagem derrotado') === null)
conferir('evento: texto vazio nao classifica', classificarEvento('') === null && classificarEvento(null) === null)

const ev0 = detectarEventosRaros(estadoEventosInicial(), {
  linhas: ['Shiny Pikachu capturado', 'Selvagem derrotado'],
  shinies: ['Charizard'],
})
conferir('evento: primeira leitura so guarda a base', ev0.novos.length === 0 && ev0.estado.pronto)
const ev1 = detectarEventosRaros(ev0.estado, {
  linhas: ['Shiny Pikachu capturado', 'Selvagem derrotado'],
  shinies: ['Charizard'],
})
conferir('evento: leitura igual nao repete o aviso', ev1.novos.length === 0)
const ev2 = detectarEventosRaros(ev1.estado, {
  linhas: ['Selvagem derrotado', 'Achou uma Master Ball', 'Chefe apareceu'],
  shinies: ['Charizard'],
})
conferir(
  'evento: linhas novas raras avisam',
  ev2.novos.length === 2 &&
    ev2.novos[0].tipo === 'item' &&
    ev2.novos[1].tipo === 'chefe',
)
const ev3 = detectarEventosRaros(ev2.estado, {
  linhas: ['Selvagem derrotado', 'Achou uma Master Ball', 'Chefe apareceu', 'Selvagem derrotado 2'],
  shinies: ['Charizard', 'Pikachu'],
})
conferir(
  'evento: linha comum nova nao avisa; shiny novo na equipe avisa',
  ev3.novos.length === 1 && ev3.novos[0].tipo === 'shiny' && /Pikachu/.test(ev3.novos[0].texto),
)
const ev4 = detectarEventosRaros(ev3.estado, {
  linhas: ['Selvagem derrotado', 'Achou uma Master Ball', 'Chefe apareceu', 'Selvagem derrotado 2'],
  shinies: ['Charizard', 'Pikachu'],
})
conferir('evento: shiny repetido nao avisa de novo', ev4.novos.length === 0)

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0
