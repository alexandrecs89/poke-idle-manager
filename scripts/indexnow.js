#!/usr/bin/env node
// Avisa o IndexNow (Bing, Yandex e outros) que as páginas mudaram.
//
//   node scripts/indexnow.js                         -> envia as páginas do sitemap
//   node scripts/indexnow.js --dry                   -> só mostra a lista
//   node scripts/indexnow.js --arquivos <rel...>     -> envia só as páginas dos arquivos alterados
//   node scripts/indexnow.js --arquivos <rel...> --dry
//
// O arquivo web/<chave>.txt precisa estar publicado: ele prova que você é o dono.
// O deploy-web.js chama enviarUrls() no fim da publicação, só com as páginas
// dos arquivos que mudaram.

const fs = require('fs')
const path = require('path')
const { ATALHOS } = require('./site-dados')

const raiz = path.join(__dirname, '..')
const webDir = path.join(raiz, 'web')
const site = 'https://pokeidlemanager.com'
const EXTRAS = ['downloads.json', 'llms.txt', 'index.md', 'sobre.md', 'contato.md']

function lerChave() {
  const nome = fs.readdirSync(webDir).find((arquivo) => /^[a-f0-9]{32}\.txt$/.test(arquivo))
  if (!nome) throw new Error('nenhum arquivo de chave (32 caracteres hex + .txt) em web/')
  return { arquivo: nome, chave: fs.readFileSync(path.join(webDir, nome), 'utf8').trim() }
}

function lerUrlsDoSite() {
  const sitemap = fs.readFileSync(path.join(webDir, 'sitemap.xml'), 'utf8')
  return [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
}

function lerUrls() {
  const urls = lerUrlsDoSite()
  for (const extra of EXTRAS) urls.push(site + '/' + extra)
  return [...new Set(urls)]
}

// Converte os caminhos relativos do site (como "en/perguntas.html") nas URLs
// canônicas que estão no sitemap (como "https://pokeidlemanager.com/en/faq").
function urlsDosArquivos(relativos) {
  const doSitemap = new Set(lerUrlsDoSite())
  const saida = []
  for (const original of relativos || []) {
    const rel = String(original).replace(/^\/+/, '')
    if (!rel) continue
    if (EXTRAS.includes(rel)) {
      saida.push(site + '/' + rel)
      continue
    }
    const candidatos = []
    if (rel === 'index.html') candidatos.push('/')
    else if (!rel.includes('/')) candidatos.push('/' + rel)
    for (const [url, arquivo] of Object.entries(ATALHOS)) {
      if (arquivo === '/' + rel) candidatos.push(url)
    }
    for (const url of candidatos) {
      const completa = site + url
      if (doSitemap.has(completa) && !saida.includes(completa)) saida.push(completa)
    }
  }
  return saida
}

async function enviarUrls(urlLista, { dry = false } = {}) {
  const urls = [...new Set(urlLista || [])]
  if (!urls.length) {
    console.log('IndexNow: nenhuma página alterada para avisar.')
    return { status: 0, urls, dry, vazio: true }
  }
  const { arquivo, chave } = lerChave()
  console.log('IndexNow chave: ' + arquivo)
  console.log('IndexNow URLs: ' + urls.length)
  if (dry) {
    for (const url of urls) console.log('     ' + url)
    return { status: 0, urls, dry }
  }
  const corpo = {
    host: 'pokeidlemanager.com',
    key: chave,
    keyLocation: `${site}/${arquivo}`,
    urlList: urls,
  }
  const resposta = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(corpo),
  })
  console.log('IndexNow: HTTP ' + resposta.status + ' (200 ou 202 = aceito)')
  if (resposta.status >= 400) console.log(await resposta.text())
  return { status: resposta.status, urls, dry }
}

function argumentos(argv) {
  const opcoes = { dry: false, arquivos: null }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dry') opcoes.dry = true
    else if (argv[i] === '--arquivos') {
      opcoes.arquivos = []
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        i += 1
        opcoes.arquivos.push(argv[i])
      }
    }
  }
  return opcoes
}

async function main() {
  const opcoes = argumentos(process.argv.slice(2))
  const urlLista = opcoes.arquivos ? urlsDosArquivos(opcoes.arquivos) : lerUrls()
  const resultado = await enviarUrls(urlLista, { dry: opcoes.dry })
  if (resultado.status >= 400) process.exitCode = 1
}

module.exports = { lerUrls, urlsDosArquivos, enviarUrls }

if (require.main === module) {
  main().catch((erro) => {
    console.error('FALHA', erro.message)
    process.exit(1)
  })
}
