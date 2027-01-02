#!/usr/bin/env node
// Confere os links dos parceiros e dos streamers que o app usa, e os links internos do site.
//
// Uso:
//   node scripts/checar-links.js            -> le web/dados.json (o arquivo local)
//   node scripts/checar-links.js --site     -> le https://pokeidlemanager.com/dados.json
//
// Links internos: todo href que comeca com "/" precisa existir em web/ (ou ser um
// atalho de scripts/site-dados.js) e usar o endereco canonico. Exemplo: em EN/ES
// o link e /en/faq, nunca /en/perguntas.html.
//
// Ele pede cada link e mostra o status. Um link com erro 400 ou mais alto precisa
// de conserto no painel. Saida 1 se algum link falhar, para dar para usar num agendador.

const fs = require('node:fs')
const path = require('node:path')
const { ATALHOS } = require('./site-dados')

const raiz = path.join(__dirname, '..')
const webDir = path.join(raiz, 'web')
const usarSite = process.argv.includes('--site')

function arquivosHtml(dir) {
  const saida = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) saida.push(...arquivosHtml(full))
    else if (entry.name.endsWith('.html')) saida.push(full)
  }
  return saida
}

// Confere links internos e se o href usa a forma canonica da pagina.
function conferirLinksInternos() {
  const falhas = []
  const paginas = arquivosHtml(webDir)
  const canonico = new Map()
  for (const arquivo of paginas) {
    const rel = '/' + path.relative(webDir, arquivo).split(path.sep).join('/')
    const texto = fs.readFileSync(arquivo, 'utf8')
    const achou = texto.match(/<link rel="canonical" href="https:\/\/pokeidlemanager\.com([^"]*)"/)
    if (achou) canonico.set(rel.replace(/\\/g, '/'), achou[1])
  }
  const assets = /\.(css|js|mjs|png|jpe?g|gif|ico|svg|webp|xml|json|txt|md|php|exe|pdf|zip)$/i
  // Rotas atendidas por PHP/.htaccess (nao sao arquivo em web/).
  const rotasPhp = new Set(['/mcp', '/mcp/', '/mcp/server-card', '/mcp/server-card/'])
  let totalLinks = 0
  for (const arquivo of paginas) {
    const rel = '/' + path.relative(webDir, arquivo).split(path.sep).join('/')
    const texto = fs.readFileSync(arquivo, 'utf8')
    for (const match of texto.matchAll(/href="(\/[^"#]*)/g)) {
      const alvo = match[1].split('?')[0].split('#')[0]
      if (!alvo || alvo.startsWith('//') || assets.test(alvo) || rotasPhp.has(alvo)) continue
      totalLinks += 1
      const semBarra = alvo.length > 1 ? alvo.replace(/\/$/, '') : alvo
      const arq = ATALHOS[alvo] || ATALHOS[semBarra] || (alvo === '/' ? '/index.html' : alvo)
      const disco = path.join(webDir, arq)
      if (!fs.existsSync(disco)) {
        falhas.push(`${rel}: link sem arquivo -> ${alvo}`)
        continue
      }
      const forma = canonico.get(arq)
      if (forma && alvo === arq && alvo !== forma) {
        falhas.push(`${rel}: link usa arquivo em vez do endereco canonico -> ${alvo} (use ${forma})`)
      }
    }
  }
  return { falhas, totalLinks, totalPaginas: paginas.length }
}

// Sem --site, le o arquivo do projeto. Com --site, le a versao publicada.
async function lerDados() {
  if (usarSite) {
    const res = await fetch('https://pokeidlemanager.com/dados.json', { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('nao consegui ler dados.json: HTTP ' + res.status)
    return JSON.parse(await res.text())
  }
  const arquivo = path.join(raiz, 'web', 'dados.json')
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'))
}

async function pegar(url) {
  const inicio = Date.now()
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'PokeIdleManager/0.1.5 (+https://pokeidlemanager.com/)' },
    signal: AbortSignal.timeout(15000),
  })
  // O corpo nao interessa: basta ler e descartar para liberar a conexao.
  await res.text()
  return { status: res.status, ms: Date.now() - inicio, final: res.url }
}

async function main() {
  const internos = conferirLinksInternos()
  if (internos.falhas.length) {
    console.log('Links internos com problema:')
    for (const falha of internos.falhas) console.log('FALHA ' + falha)
    process.exitCode = 1
  } else {
    console.log(`Links internos: ${internos.totalLinks} em ${internos.totalPaginas} paginas, todos na forma canonica.`)
  }

  const dados = await lerDados()

  const alvos = []
  for (const parceiro of dados.parceiros || []) {
    if (parceiro.visivel === false) continue
    if (parceiro.link) alvos.push({ tipo: 'parceiro', nome: parceiro.nome || parceiro.id, url: parceiro.link })
  }
  for (const streamer of dados.streamers || []) {
    if (streamer.visivel === false) continue
    const canal = String(streamer.canal || '')
    if (!canal) continue
    const base = streamer.plataforma === 'kick' ? 'https://kick.com/' : 'https://www.twitch.tv/'
    alvos.push({ tipo: 'streamer', nome: streamer.nome || canal, url: base + canal })
  }

  if (!alvos.length) {
    console.log('Nenhum link visivel para conferir.')
    return
  }

  let falhas = 0
  let bloqueados = 0
  for (const alvo of alvos) {
    try {
      const r = await pegar(alvo.url)
      const ok = r.status < 400
      // 401/403/429 costumam ser protecao contra robo: avisa, mas nao conta como falha.
      const bloqueado = !ok && [401, 403, 429].includes(r.status)
      if (!ok && !bloqueado) falhas += 1
      if (bloqueado) bloqueados += 1
      console.log((ok ? 'OK    ' : bloqueado ? 'AVISO ' : 'FALHA ') + alvo.tipo + ' ' + alvo.nome + ' -> ' + r.status + ' (' + r.ms + ' ms) ' + alvo.url)
    } catch (erro) {
      falhas += 1
      console.log('FALHA ' + alvo.tipo + ' ' + alvo.nome + ' -> ' + erro.message + ' ' + alvo.url)
    }
  }

  console.log(falhas ? '\n' + falhas + ' link(s) com problema.' : '\nTodos os links responderam.')
  if (bloqueados) console.log(bloqueados + ' link(s) responderao 401/403/429 (bloqueio a robo) e nao contam como falha.')
  if (falhas) process.exitCode = 1
}

main().catch((erro) => {
  console.error('FALHA ' + erro.message)
  process.exit(1)
})
