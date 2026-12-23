// Gera o instalador NSIS e o portatil de uma edicao.
//
// Uso: node scripts/dist-edicao.js <principal|piw|pio> [argumentos do electron-builder]
// Exemplos:
//   node scripts/dist-edicao.js piw
//   node scripts/dist-edicao.js piw --dir
//
// Os arquivos saem em release/<edicao>/.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const raiz = path.resolve(__dirname, '..')
const edicoes = JSON.parse(fs.readFileSync(path.join(raiz, 'src', 'edicoes.json'), 'utf8'))
const pacote = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'))

const pedido = String(process.argv[2] || '').trim().toLowerCase()
if (!Object.prototype.hasOwnProperty.call(edicoes, pedido)) {
  console.error(
    'FALHA edicao invalida: "' + (process.argv[2] || '') + '". Use: ' + Object.keys(edicoes).join(', ') + '.',
  )
  process.exit(1)
}

const edicao = edicoes[pedido]
const base = pacote.build || {}
const config = {
  ...base,
  appId: edicao.appId,
  productName: edicao.nome,
  win: {
    ...(base.win || {}),
    // Sem parenteses no executavel/pasta padrao: cada edicao tem a sua pasta.
    executableName: edicao.executavel,
  },
  directories: { ...(base.directories || {}), output: 'release/' + pedido },
  nsis: {
    ...(base.nsis || {}),
    // GUID das versoes 0.2.x: o appId novo nao muda a identidade do instalador.
    ...(edicao.nsisGuid ? { guid: edicao.nsisGuid } : {}),
    shortcutName: edicao.nome,
    artifactName: edicao.artefato + '-Setup-${version}.${ext}',
  },
  portable: {
    ...(base.portable || {}),
    artifactName: edicao.artefato + '-Portable-${version}.${ext}',
  },
  extraMetadata: { ...(base.extraMetadata || {}), idleEdicao: pedido },
}

function rodar(comando, args, cwd) {
  const r = spawnSync(comando, args, { cwd, stdio: 'inherit', shell: comando.endsWith('.cmd') })
  if (r.status !== 0) process.exit(r.status || 1)
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
rodar(npm, ['run', 'build'], raiz)
rodar(npm, ['run', 'icon'], raiz)

const pastaConfig = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-build-'))
const arquivoConfig = path.join(pastaConfig, 'electron-builder.json')
fs.writeFileSync(arquivoConfig, JSON.stringify(config, null, 2), 'utf8')

const cli = path.join(raiz, 'node_modules', 'electron-builder', 'out', 'cli', 'cli.js')
const extras = process.argv.slice(3)
const args = [cli, '--config', arquivoConfig, '--publish', 'never', ...(extras.length ? extras : ['--win'])]
try {
  rodar(process.execPath, args, raiz)
} finally {
  fs.rmSync(pastaConfig, { recursive: true, force: true })
}
console.log('OK edicao ' + pedido + ' em release/' + pedido + '/')
