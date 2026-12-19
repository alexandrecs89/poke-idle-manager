// Testa a migracao dos dados antigos do Poke Idle Manager para o PIW
// numa pasta temporaria, sem tocar nos dados reais.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { migrarDadosPiw } = require('../dist/migracao.js')

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-migracao-'))
try {
  const antigo = {
    accounts: [
      {
        id: 'a1',
        label: 'Dona',
        autoName: true,
        muted: false,
        zoom: 1,
        running: true,
        selectors: { gold: '', xp: '' },
        lives: [
          { platform: 'twitch', login: 'LokiIVLR' },
          { platform: 'kick', login: 'canal_kick' },
        ],
        livesOn: true,
        proxy: '',
      },
      {
        id: 'b2',
        label: 'Rafa',
        autoName: false,
        muted: true,
        zoom: 1.5,
        running: false,
        selectors: { gold: '', xp: '' },
        lives: [],
        livesOn: false,
        proxy: '',
      },
    ],
    layout: 'single',
    alerts: { potions: 1000, balls: 1000, mode: 'ambos' },
    sidebarPosition: 'right',
    compact: true,
    autoBonus: true,
    mainId: 'a1',
  }
  fs.writeFileSync(path.join(pasta, 'accounts.json'), JSON.stringify(antigo, null, 2))
  fs.mkdirSync(path.join(pasta, 'sessions'))
  fs.writeFileSync(path.join(pasta, 'sessions', 'a1.json'), '{"accessToken":"a","refreshToken":"b"}')
  fs.writeFileSync(path.join(pasta, 'sessions', 'b2.json'), '{"accessToken":"c","refreshToken":"d"}')

  const particoes = path.join(pasta, 'Partitions')
  const criarParticao = (nome) => {
    fs.mkdirSync(path.join(particoes, nome, 'Network'), { recursive: true })
    fs.writeFileSync(path.join(particoes, nome, 'Network', 'Cookies'), 'login-' + nome)
  }
  criarParticao('poke-account-a1')
  criarParticao('poke-account-b2')
  criarParticao('poke-live-a1-twitch')
  criarParticao('poke-live-a1-kick')
  criarParticao('poke-account-orfao')

  const original = JSON.stringify(antigo)
  const r1 = migrarDadosPiw(pasta)
  assert.equal(r1.erro, undefined)
  assert.equal(r1.migrado, true)
  assert.equal(r1.contas, 2)
  assert.equal(r1.particoes, 4)
  assert.deepEqual(r1.falhas, [])
  assert.ok(fs.existsSync(r1.backup))
  assert.equal(JSON.stringify(JSON.parse(fs.readFileSync(r1.backup, 'utf8'))), original)
  assert.ok(fs.existsSync(path.join(pasta, 'migracao-piw.json')))

  const estado = JSON.parse(fs.readFileSync(path.join(pasta, 'estado.json'), 'utf8'))
  assert.equal(estado.contas.length, 2)
  const a1 = estado.contas[0]
  assert.equal(a1.id, 'a1')
  assert.equal(a1.jogoId, 'pokeidle-world')
  assert.equal(a1.rotulo, 'Dona')
  assert.equal(a1.nomeAuto, true)
  assert.equal(a1.rodando, true)
  assert.equal(a1.mudo, false)
  assert.equal(a1.zoom, 1)
  assert.equal(a1.sessao, 'persist:idle-multi-a1')
  assert.equal(a1.worldLives.length, 2)
  assert.deepEqual(a1.worldLives[0], { platform: 'twitch', login: 'lokiivlr' })
  assert.deepEqual(a1.worldLives[1], { platform: 'kick', login: 'canal_kick' })
  assert.equal(a1.worldLivesOn, true)
  const b2 = estado.contas[1]
  assert.equal(b2.id, 'b2')
  assert.equal(b2.rotulo, 'Rafa')
  assert.equal(b2.nomeAuto, false)
  assert.equal(b2.rodando, false)
  assert.equal(b2.mudo, true)
  assert.equal(b2.zoom, 1.5)
  assert.equal(b2.sessao, 'persist:idle-multi-b2')
  assert.equal(b2.worldLivesOn, false)

  assert.equal(estado.layout, 'unica')
  assert.equal(estado.painelPos, 'direita')
  assert.equal(estado.compacto, true)
  assert.equal(estado.autoLives, true)
  assert.equal(estado.mainId, null)
  assert.equal(estado.mainWorldId, 'a1')
  assert.equal(estado.jogoSelecionado, 'pokeidle-world')
  assert.equal(estado.alertas.pocoes, 1000)
  assert.equal(estado.alertas.bolas, 1000)
  assert.equal(estado.alertas.painel, true)
  assert.equal(estado.alertas.avisos, true)
  assert.equal(estado.alertas.som, false)

  // Particoes renomeadas mantendo os cookies; orfa fica como estava.
  for (const [de, para] of [
    ['poke-account-a1', 'idle-multi-a1'],
    ['poke-account-b2', 'idle-multi-b2'],
    ['poke-live-a1-twitch', 'idle-multi-live-a1-twitch'],
    ['poke-live-a1-kick', 'idle-multi-live-a1-kick'],
  ]) {
    assert.equal(fs.existsSync(path.join(particoes, de)), false, de)
    assert.ok(fs.existsSync(path.join(particoes, para)), para)
  }
  assert.equal(
    fs.readFileSync(path.join(particoes, 'idle-multi-a1', 'Network', 'Cookies'), 'utf8'),
    'login-poke-account-a1',
  )
  assert.ok(fs.existsSync(path.join(particoes, 'poke-account-orfao')))

  // As sessoes continuam no mesmo lugar e com o mesmo conteudo.
  assert.equal(
    fs.readFileSync(path.join(pasta, 'sessions', 'a1.json'), 'utf8'),
    '{"accessToken":"a","refreshToken":"b"}',
  )
  assert.ok(fs.existsSync(path.join(pasta, 'sessions', 'b2.json')))

  // Rodar de novo nao altera nada.
  const estadoAntes = fs.readFileSync(path.join(pasta, 'estado.json'), 'utf8')
  const r2 = migrarDadosPiw(pasta)
  assert.equal(r2.migrado, false)
  assert.equal(r2.motivo, 'ja-migrado')
  assert.equal(fs.readFileSync(path.join(pasta, 'estado.json'), 'utf8'), estadoAntes)

  // Pasta sem accounts.json nao cria estado.
  const vazia = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-migracao-vazia-'))
  try {
    const r3 = migrarDadosPiw(vazia)
    assert.equal(r3.migrado, false)
    assert.equal(r3.motivo, 'sem-contas-antigas')
    assert.equal(fs.existsSync(path.join(vazia, 'estado.json')), false)
  } finally {
    fs.rmSync(vazia, { recursive: true, force: true })
  }
  console.log('MIGRACAO OK')
} finally {
  fs.rmSync(pasta, { recursive: true, force: true })
}
