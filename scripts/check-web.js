// Confere o site: status de cada URL, links internos e tamanho dos anexos.
// Os atalhos e os nomes dos .exe vem de scripts/site-dados.js e web/downloads.json.
const fs = require('fs')
const path = require('path')
const { ATALHOS, executaveis } = require('./site-dados')

const root = path.join(__dirname, '..', 'web')
const base = process.env.CHECK_WEB_URL || 'http://127.0.0.1:4791'
const urls = [
  '/',
  '/privacidade.html',
  '/robots.txt',
  '/sitemap.xml',
  '/favicon.png',
  '/nao-existe',
  '/verify',
  '/faq',
  '/first-access',
  '/conferir.html',
  '/primeiro-acesso.html',
  '/perguntas.html',
  '/en/first-access',
  '/en/faq',
  '/en/verify',
  '/es/primer-acceso',
  '/es/preguntas',
  '/es/verificar',
]
const fails = []

// Links internos citados no HTML precisam existir no disco.
for (const page of ['index.html', 'privacidade.html', '404.html', 'conferir.html', 'primeiro-acesso.html', 'perguntas.html', 'en/primeiro-acesso.html', 'en/perguntas.html', 'en/conferir.html', 'es/primer-acceso.html', 'es/preguntas.html', 'es/verificar.html']) {
  const arquivo = path.join(root, page)
  if (!fs.existsSync(arquivo)) continue
  const text = fs.readFileSync(arquivo, 'utf8')
  for (const match of text.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const target = match[1]
    const destino = ATALHOS[target] || (target === '/' ? '/index.html' : target)
    const disk = destino.startsWith('/downloads/')
      ? path.join(root, '..', 'publicacao-site', destino)
      : path.join(root, destino)
    if (!fs.existsSync(disk) && !destino.startsWith('/downloads/')) fails.push(`${page}: link sem arquivo -> ${target}`)
  }
}

;(async () => {
  for (const url of urls) {
    const res = await fetch(base + url, { method: 'GET' })
    const body = await res.text()
    const expect = url === '/nao-existe' ? 404 : 200
    const ok = res.status === expect
    if (!ok) fails.push(`${url}: status ${res.status}, esperado ${expect}`)
    console.log(`${ok ? 'OK  ' : 'FALHA'} ${url} -> ${res.status}, ${body.length} caracteres`)
  }
  for (const item of executaveis()) {
    const file = '/downloads/' + item.nome
    const res = await fetch(base + file, { method: 'HEAD' })
    const size = Number(res.headers.get('content-length'))
    const ok = res.status === 200 && size === item.bytes
    if (!ok) fails.push(`${file}: status ${res.status}, ${size} bytes`)
    console.log(`${ok ? 'OK  ' : 'FALHA'} ${file} -> ${res.status}, ${(size / 1048576).toFixed(1)} MB`)
  }
  console.log(fails.length ? '\nPROBLEMAS:\n' + fails.join('\n') : '\nTudo certo.')
  process.exitCode = fails.length ? 1 : 0
})()
