// Testa o fluxo de atualizacao de ponta a ponta: o app de verdade (Electron)
// consulta um servidor local, baixa um instalador falso de 20 MB, confere o
// SHA-256 e aceita ou recusa o arquivo. Nao executa o instalador.
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')

const raiz = path.resolve(__dirname, '..')
const electron = require('electron')
const versaoAtual = require('../package.json').version

// Acima do minimo de 20 MB que o app aceita.
const TAMANHO = 20_000_000 + 128
const conteudo = Buffer.alloc(TAMANHO, 7)
const hashBom = crypto.createHash('sha256').update(conteudo).digest('hex')
const hashErrado = 'f'.repeat(64)

function rodarCaso(caso) {
  return new Promise((resolve, reject) => {
    let config = { version: '9.9.9', url: '', sha256: hashBom }
    if (caso === 'hash-errado') config.sha256 = hashErrado
    if (caso === 'sem-sha') delete config.sha256
    if (caso === 'versao-atual') config.version = versaoAtual

    const servidor = http.createServer((req, res) => {
      if (req.url === '/latest.json') {
        config.url = 'http://127.0.0.1:' + servidor.address().port + '/fake.exe'
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(config))
        return
      }
      if (req.url === '/fake.exe') {
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Length': conteudo.length,
        })
        res.end(conteudo)
        return
      }
      res.writeHead(404)
      res.end()
    })

    servidor.on('error', reject)
    servidor.listen(0, '127.0.0.1', () => {
      const porta = servidor.address().port
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-fluxo-'))
      const filho = spawn(electron, ['.', '--smoke-atualizacao'], {
        cwd: raiz,
        env: {
          ...process.env,
          PIM_UPDATE_URL: 'http://127.0.0.1:' + porta + '/latest.json',
          PIM_TESTE_DIR: dir,
          PIM_TELEMETRIA: '0',
        },
      })
      let saida = ''
      filho.stdout.on('data', (pedaco) => (saida += pedaco))
      filho.stderr.on('data', (pedaco) => (saida += pedaco))
      const prazo = setTimeout(() => {
        filho.kill()
        servidor.close()
        reject(new Error('tempo esgotado no caso ' + caso + '\n' + saida))
      }, 90_000)
      filho.on('error', (erro) => {
        clearTimeout(prazo)
        servidor.close()
        reject(erro)
      })
      filho.on('close', (code) => {
        clearTimeout(prazo)
        servidor.close()
        fs.rmSync(dir, { recursive: true, force: true })
        resolve({ code, saida })
      })
    })
  })
}

function extrair(saida, etapa) {
  const linha = saida.split(/\r?\n/).find((l) => l.startsWith('ATUALIZACAO ' + etapa + ' '))
  assert.ok(linha, 'faltou a etapa "' + etapa + '" na saida:\n' + saida)
  return JSON.parse(linha.slice(('ATUALIZACAO ' + etapa + ' ').length))
}

async function main() {
  // Atualizacao normal: verifica, baixa, confere hash e fica pronta.
  const ok = await rodarCaso('ok')
  assert.equal(ok.code, 0, ok.saida)
  assert.equal(extrair(ok.saida, 'antes').ok, false, 'nao instala antes de baixar')
  const vOk = extrair(ok.saida, 'verificar')
  assert.equal(vOk.ok, true)
  assert.equal(vOk.disponivel, true)
  assert.equal(vOk.versao, '9.9.9')
  assert.equal(extrair(ok.saida, 'baixar').ok, true)
  const eOk = extrair(ok.saida, 'estado')
  assert.equal(eOk.fase, 'pronto')
  assert.equal(eOk.percentual, 100)
  assert.equal(extrair(ok.saida, 'arquivo').bytes, TAMANHO)

  // Hash diferente do arquivo baixado: recusa e nao apaga o erro.
  const ruim = await rodarCaso('hash-errado')
  assert.equal(ruim.code, 0, ruim.saida)
  const vRuim = extrair(ruim.saida, 'verificar')
  assert.equal(vRuim.disponivel, true)
  const bRuim = extrair(ruim.saida, 'baixar')
  assert.equal(bRuim.ok, false)
  assert.match(String(bRuim.erro), /codigo de verificacao diferente/)
  const eRuim = extrair(ruim.saida, 'estado')
  assert.equal(eRuim.fase, 'erro')
  assert.match(String(eRuim.erro), /codigo de verificacao diferente/)

  // JSON de atualizacao sem sha256: nem oferece a atualizacao.
  const semSha = await rodarCaso('sem-sha')
  assert.equal(semSha.code, 0, semSha.saida)
  const vSemSha = extrair(semSha.saida, 'verificar')
  assert.equal(vSemSha.ok, false)
  assert.match(String(vSemSha.erro), /codigo de verificacao/)

  // Versao atual do app: nao ha atualizacao disponivel.
  const atual = await rodarCaso('versao-atual')
  assert.equal(atual.code, 0, atual.saida)
  const vAtual = extrair(atual.saida, 'verificar')
  assert.equal(vAtual.ok, true)
  assert.equal(vAtual.disponivel, false)
  assert.equal(extrair(atual.saida, 'estado').fase, 'ociosa')

  console.log('FLUXO DE ATUALIZACAO OK (4 casos)')
}

main().catch((erro) => {
  console.error('FLUXO DE ATUALIZACAO FALHOU:', erro.message || erro)
  process.exit(1)
})
