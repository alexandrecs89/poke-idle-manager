// Testa a troca de pasta de dados das edicoes: a pasta antiga das versoes
// 0.1.x/0.2.x e renomeada para a pasta nova no primeiro uso, sem perder dados.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { prepararPastaDados } = require('../dist/pastaDados.js')

const appData = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-pasta-'))
try {
  // Pasta antiga com estado, sessao e uma particao.
  const antiga = path.join(appData, 'poke-idle-multijogos')
  fs.mkdirSync(path.join(antiga, 'sessions'), { recursive: true })
  fs.mkdirSync(path.join(antiga, 'Partitions', 'idle-multi-a1'), { recursive: true })
  fs.writeFileSync(path.join(antiga, 'estado.json'), '{"contas":[]}')
  fs.writeFileSync(path.join(antiga, 'sessions', 'a1.json'), '{"accessToken":"a"}')
  fs.writeFileSync(path.join(antiga, 'Partitions', 'idle-multi-a1', 'Cookies'), 'login')

  const nova = 'poke-idle-manager-multi'
  const r1 = prepararPastaDados(appData, nova, ['poke-idle-multijogos'])
  assert.equal(r1.erro, undefined)
  assert.equal(r1.pasta, path.join(appData, nova))
  assert.equal(r1.moveuDe, antiga)
  assert.equal(fs.existsSync(antiga), false)
  assert.equal(fs.readFileSync(path.join(r1.pasta, 'estado.json'), 'utf8'), '{"contas":[]}')
  assert.equal(
    fs.readFileSync(path.join(r1.pasta, 'sessions', 'a1.json'), 'utf8'),
    '{"accessToken":"a"}',
  )
  assert.equal(
    fs.readFileSync(path.join(r1.pasta, 'Partitions', 'idle-multi-a1', 'Cookies'), 'utf8'),
    'login',
  )

  // Rodar de novo usa a pasta nova e nao move nada.
  fs.writeFileSync(path.join(r1.pasta, 'historico.json'), '[]')
  const r2 = prepararPastaDados(appData, nova, ['poke-idle-multijogos'])
  assert.equal(r2.erro, undefined)
  assert.equal(r2.moveuDe, '')
  assert.equal(fs.readFileSync(path.join(r1.pasta, 'historico.json'), 'utf8'), '[]')

  // Sem pasta antiga: cria a pasta nova vazia.
  const r3 = prepararPastaDados(appData, 'poke-idle-manager-pio', [])
  assert.equal(r3.erro, undefined)
  assert.equal(r3.moveuDe, '')
  assert.equal(fs.existsSync(r3.pasta), true)

  // Pasta antiga e nova juntas: a nova vence e a antiga fica como esta.
  const outraAntiga = path.join(appData, 'poke-idle-manager')
  fs.mkdirSync(outraAntiga, { recursive: true })
  fs.writeFileSync(path.join(outraAntiga, 'marca.txt'), 'antiga')
  const destinoPiw = 'poke-idle-manager-piw'
  fs.mkdirSync(path.join(appData, destinoPiw), { recursive: true })
  fs.writeFileSync(path.join(appData, destinoPiw, 'marca.txt'), 'nova')
  const r4 = prepararPastaDados(appData, destinoPiw, ['poke-idle-manager'])
  assert.equal(r4.erro, undefined)
  assert.equal(r4.moveuDe, '')
  assert.equal(fs.readFileSync(path.join(appData, destinoPiw, 'marca.txt'), 'utf8'), 'nova')
  assert.equal(fs.readFileSync(path.join(outraAntiga, 'marca.txt'), 'utf8'), 'antiga')

  // Erro: pastaAppData aponta para um arquivo. Devolve erro em vez de estourar.
  const arquivo = path.join(appData, 'nao-e-pasta')
  fs.writeFileSync(arquivo, 'x')
  const r5 = prepararPastaDados(arquivo, 'destino', ['antiga'])
  assert.ok(r5.erro)
  assert.equal(r5.moveuDe, '')

  // A edicao PIW move a pasta antiga e depois a migracao le os dados nela.
  const piwAntiga = path.join(appData, 'piw', 'poke-idle-manager')
  fs.mkdirSync(path.join(piwAntiga, 'sessions'), { recursive: true })
  fs.writeFileSync(path.join(piwAntiga, 'accounts.json'), '{"accounts":[{"id":"a1","label":"Dona"}]}')
  const r6 = prepararPastaDados(path.join(appData, 'piw'), 'poke-idle-manager-piw', [
    'poke-idle-manager',
  ])
  assert.equal(r6.erro, undefined)
  assert.ok(fs.existsSync(path.join(r6.pasta, 'accounts.json')))
  assert.ok(fs.existsSync(path.join(r6.pasta, 'sessions')))

  console.log('PASTA DE DADOS OK')
} finally {
  fs.rmSync(appData, { recursive: true, force: true })
}
