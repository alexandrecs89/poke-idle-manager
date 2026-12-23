// Testa o backup automatico diario das configuracoes e a restauracao.
// Usa uma pasta temporaria; nao toca nos dados reais.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {
  DIAS_BACKUP,
  fazerBackupDiario,
  listarBackups,
  restaurarBackupDiario,
} = require('../dist/backupAutomatico.js')

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-backup-'))
try {
  // Sem estado.json nao cria backup.
  const vazio = fazerBackupDiario(pasta, Date.UTC(2026, 11, 20, 12))
  assert.equal(vazio.feito, false)
  assert.equal(vazio.motivo, 'sem-dados')
  assert.equal(listarBackups(pasta).length, 0)

  const estado = {
    contas: [{ id: 'a1', jogoId: 'pokeidle-world', rotulo: 'Dona', sessao: 'persist:x' }],
    layout: 'grade',
  }
  const historico = [{ t: 1, id: 'a1', xpPerHour: 10, goldPerHour: 5 }]
  fs.writeFileSync(path.join(pasta, 'estado.json'), JSON.stringify(estado, null, 2))
  fs.writeFileSync(path.join(pasta, 'historico.json'), JSON.stringify(historico))

  // Primeiro backup do dia.
  const dia1 = Date.UTC(2026, 11, 20, 12)
  const r1 = fazerBackupDiario(pasta, dia1)
  assert.equal(r1.feito, true)
  assert.equal(r1.motivo, undefined)
  assert.ok(fs.existsSync(r1.arquivo))
  const salvo = JSON.parse(fs.readFileSync(r1.arquivo, 'utf8'))
  assert.equal(salvo.app, 'idle-multi')
  assert.equal(salvo.estado.contas.length, 1)
  assert.equal(salvo.estado.contas[0].rotulo, 'Dona')
  assert.equal(salvo.historico.length, 1)
  // Nao copia tokens nem sessoes.
  assert.equal(JSON.stringify(salvo).includes('accessToken'), false)
  assert.equal(fs.existsSync(path.join(pasta, 'sessions')), false)

  // Rodar de novo no mesmo dia nao cria outro arquivo.
  const r2 = fazerBackupDiario(pasta, dia1 + 60 * 60_000)
  assert.equal(r2.feito, false)
  assert.equal(r2.motivo, 'ja-existe')
  assert.equal(listarBackups(pasta).length, 1)

  // Mais de DIAS_BACKUP dias: guarda so os ultimos DIAS_BACKUP.
  for (let dia = 2; dia <= DIAS_BACKUP + 2; dia += 1) {
    const r = fazerBackupDiario(pasta, dia1 + (dia - 1) * 24 * 60 * 60_000)
    assert.equal(r.feito, true, 'dia ' + dia)
  }
  const backups = listarBackups(pasta)
  assert.equal(backups.length, DIAS_BACKUP)
  // O mais antigo ficou de fora e o mais novo esta presente.
  assert.equal(backups.includes('backup-2026-12-20.json'), false)
  assert.equal(backups[backups.length - 1].startsWith('backup-'), true)
  assert.equal(backups.some((b) => b === 'backup-2026-12-28.json'), true)

  // Restauracao: altera o estado atual e volta ao do backup.
  const escolhido = listarBackups(pasta)[0]
  const original = JSON.parse(fs.readFileSync(path.join(pasta, 'backups', escolhido), 'utf8'))
  fs.writeFileSync(
    path.join(pasta, 'estado.json'),
    JSON.stringify({ contas: [], layout: 'unica' }),
  )
  fs.writeFileSync(path.join(pasta, 'historico.json'), '[]')
  const restaurado = restaurarBackupDiario(pasta, escolhido)
  assert.equal(restaurado.ok, true)
  const estadoAtual = JSON.parse(fs.readFileSync(path.join(pasta, 'estado.json'), 'utf8'))
  assert.deepEqual(estadoAtual, original.estado)
  const histAtual = JSON.parse(fs.readFileSync(path.join(pasta, 'historico.json'), 'utf8'))
  assert.deepEqual(histAtual, original.historico)
  // O estado anterior fica guardado em estado.json.antes.
  assert.equal(fs.existsSync(path.join(pasta, 'estado.json.antes')), true)

  // Restauracao recusa nome estranho, backup invalido e backup sem contas.
  assert.equal(restaurarBackupDiario(pasta, '../estado.json').ok, false)
  assert.equal(restaurarBackupDiario(pasta, 'backup-2099-01-01.json').ok, false)
  fs.mkdirSync(path.join(pasta, 'backups'), { recursive: true })
  fs.writeFileSync(path.join(pasta, 'backups', 'backup-2000-01-01.json'), '{')
  assert.equal(restaurarBackupDiario(pasta, 'backup-2000-01-01.json').ok, false)
  fs.writeFileSync(
    path.join(pasta, 'backups', 'backup-2000-01-02.json'),
    JSON.stringify({ estado: { layout: 'grade' } }),
  )
  assert.equal(restaurarBackupDiario(pasta, 'backup-2000-01-02.json').ok, false)

  console.log('BACKUP AUTOMATICO OK')
} finally {
  fs.rmSync(pasta, { recursive: true, force: true })
}
