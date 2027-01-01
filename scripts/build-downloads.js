#!/usr/bin/env node
// Gera web/downloads.json com versao, tamanho e SHA-256 dos instaladores publicados.
//
//   node scripts/build-downloads.js
//
// A fonte agora e a pasta publicacao-site/: os tres JSONs de versao
// (latest-principal.json, latest.json e latest-pio.json) dizem qual instalador
// pertence a cada edicao e a versao. Os .exe ficam em publicacao-site/downloads/.
// Um agente nao abre um .exe: ele le web/downloads.json.

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const raiz = path.join(__dirname, '..')
const webDir = path.join(raiz, 'web')
const publicacaoDir = path.join(raiz, 'publicacao-site')
const pastaExe = path.join(publicacaoDir, 'downloads')
const site = 'https://pokeidlemanager.com'

// Ordem e dados de cada edicao no downloads.json. O Multi e o principal.
const EDICOES = [
  { json: 'latest-principal.json', edicao: 'Multi', jogos: ['PokeIdle.io', 'Poke Idle World'] },
  { json: 'latest.json', edicao: 'PIW', jogos: ['Poke Idle World'] },
  { json: 'latest-pio.json', edicao: 'PI.IO', jogos: ['PokeIdle.io'] },
]

function sha256(arquivo) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    fs.createReadStream(arquivo)
      .on('data', (pedaco) => hash.update(pedaco))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject)
  })
}

function tipoDoNome(nome) {
  if (/Setup/i.test(nome)) return 'instalador'
  if (/Portable|Port[aá]til/i.test(nome)) return 'portatil'
  return 'outro'
}

function lerVersaoEdicao(edicao) {
  const jsonPath = path.join(publicacaoDir, edicao.json)
  if (!fs.existsSync(jsonPath)) {
    throw new Error('falta publicacao-site/' + edicao.json)
  }
  let dados
  try {
    dados = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
  } catch {
    throw new Error('JSON invalido em publicacao-site/' + edicao.json)
  }
  const versao = typeof dados.version === 'string' ? dados.version.trim() : ''
  if (!versao) throw new Error('versao ausente em publicacao-site/' + edicao.json)
  let url
  try {
    url = new URL(String(dados.url || '').trim())
  } catch {
    throw new Error('URL invalida em publicacao-site/' + edicao.json)
  }
  if (url.protocol !== 'https:' || url.hostname !== 'pokeidlemanager.com') {
    throw new Error('URL fora de https://pokeidlemanager.com em publicacao-site/' + edicao.json)
  }
  const nome = path.basename(url.pathname)
  if (!url.pathname.startsWith('/downloads/') || !nome.toLowerCase().endsWith('.exe')) {
    throw new Error('URL precisa apontar para /downloads/*.exe em publicacao-site/' + edicao.json)
  }
  const arquivo = path.join(pastaExe, nome)
  if (!fs.existsSync(arquivo)) {
    throw new Error('falta o instalador publicacao-site/downloads/' + nome + ' citado em ' + edicao.json)
  }
  return { versao, nome, arquivo, jsonPath }
}

async function main() {
  const itens = []
  const versoes = new Set()

  const versoesJson = []
  for (const edicao of EDICOES) {
    const { versao, nome, arquivo, jsonPath } = lerVersaoEdicao(edicao)
    versoes.add(versao)
    const nomes = [nome]
    // A versao portatil da mesma edicao entra junto, quando existe na pasta.
    const portatil = nome.replace('-Setup-', '-Portable-')
    if (portatil !== nome && fs.existsSync(path.join(pastaExe, portatil))) nomes.push(portatil)
    let setupItem = null
    for (const arquivoNome of nomes) {
      const caminho = path.join(pastaExe, arquivoNome)
      const stat = fs.statSync(caminho)
      const item = {
        nome: arquivoNome,
        tipo: tipoDoNome(arquivoNome),
        edicao: edicao.edicao,
        jogos: edicao.jogos,
        url: `${site}/downloads/${encodeURIComponent(arquivoNome)}`,
        bytes: stat.size,
        megabytes: Math.round((stat.size / 1024 / 1024) * 10) / 10,
        sha256: await sha256(caminho),
        modificado: stat.mtime.toISOString().slice(0, 10),
      }
      itens.push(item)
      if (arquivoNome === nome) setupItem = item
    }
    // O JSON de atualizacao da edicao leva o SHA-256 do instalador. O app
    // confere o arquivo baixado antes de instalar.
    const latest = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
    latest.version = versao
    latest.url = setupItem.url
    latest.sha256 = setupItem.sha256
    latest.bytes = setupItem.bytes
    versoesJson.push({ json: edicao.json, jsonPath, latest })
  }

  if (versoes.size !== 1) {
    throw new Error('os tres JSONs de publicacao-site/ precisam ter a mesma versao')
  }
  const versao = [...versoes][0]

  const dados = {
    projeto: 'Poke Idle Manager',
    site: site + '/',
    versao,
    sistema: 'Windows 10, Windows 11',
    preco: 'grátis',
    atualizadoEm: new Date().toISOString().slice(0, 10),
    arquivos: itens,
  }

  fs.writeFileSync(path.join(webDir, 'downloads.json'), JSON.stringify(dados, null, 2) + '\n')
  // Grava os JSONs de atualizacao com sha256 em publicacao-site/ (para o
  // deploy) e em web/ (conferencia local e ZIPs do site).
  for (const { json, jsonPath, latest } of versoesJson) {
    const texto = JSON.stringify(latest, null, 2) + '\n'
    fs.writeFileSync(jsonPath, texto)
    fs.writeFileSync(path.join(webDir, json), texto)
  }
  console.log('OK   downloads.json (' + itens.length + ' arquivo(s), versão ' + versao + ')')
  console.log('OK   latest-principal.json, latest.json e latest-pio.json com sha256')
  for (const item of itens) console.log('     ' + item.edicao + ': ' + item.nome + ' — ' + item.megabytes + ' MB')

  // O trecho de download do site (index.html, index.md, llms.txt e mcp-dados.json)
  // sai do downloads.json que acabou de ser gravado.
  const { atualizar } = require('./atualizar-downloads.js')
  for (const linha of atualizar({ webDir })) console.log(linha)
}

main().catch((erro) => {
  console.error('FALHA', erro.message)
  process.exit(1)
})
