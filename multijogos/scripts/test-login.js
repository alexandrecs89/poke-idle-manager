// Teste de login: abre as paginas reais dos dois jogos (sem login salvo) numa
// janela com os mesmos bloqueios das views das contas e confere que a tela de
// login aparece e que o leitor do HUD funciona. Precisa de internet.
//
// Uso: npm --prefix multijogos run test:login
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const raiz = path.resolve(__dirname, '..')
const electron = require('electron')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-login-'))
const saidaJson = path.join(dir, 'saida.json')

let r
try {
  r = spawnSync(electron, ['.', '--smoke-login'], {
    cwd: raiz,
    encoding: 'utf8',
    timeout: 120_000,
    env: {
      ...process.env,
      PIM_TELEMETRIA: '0',
      PIM_TESTE_DIR: dir,
      PIM_TESTE_SAIDA: saidaJson,
    },
  })

  let dados = null
  if (fs.existsSync(saidaJson)) {
    try {
      dados = JSON.parse(fs.readFileSync(saidaJson, 'utf8'))
    } catch {
      dados = null
    }
  }
  if (!dados) {
    const linha = (r.stdout || '').split(/\r?\n/).find((l) => l.startsWith('LOGIN '))
    if (linha) {
      try {
        dados = JSON.parse(linha.slice('LOGIN '.length))
      } catch {
        dados = null
      }
    }
  }
  if (!dados) {
    console.error((r.stdout || '') + (r.stderr || ''))
    if (r.error) console.error(String(r.error))
    console.error('LOGIN FALHOU (codigo ' + r.status + ')')
    process.exit(1)
  }

  let falhas = 0
  for (const item of dados) {
    const bom = item.ok === true
    if (!bom) falhas += 1
    console.log(
      (bom ? 'ok   ' : 'FALHA ') +
        item.jogo +
        ' tela=' +
        (item.tela || '?') +
        (item.tela ? ' popup=' + (item.popupNegado ? 'negado' : 'ABERTO') : '') +
        (item.tela ? ' navExterna=' + (item.navegacaoExternaBloqueada ? 'bloqueada' : 'PASSOU') : '') +
        (item.erro ? ' erro=' + item.erro : '') +
        (item.url ? ' url=' + item.url : ''),
    )
  }
  if (falhas) {
    console.error('LOGIN: ' + falhas + ' jogo(s) com falha')
    process.exit(1)
  }
  console.log('LOGIN OK (' + dados.length + ' jogos)')
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
