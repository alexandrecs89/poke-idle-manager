// Confere o site: status de cada URL, links internos e tamanho dos anexos.
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', 'web')
const base = 'http://127.0.0.1:4791'
const urls = ['/', '/privacidade.html', '/robots.txt', '/sitemap.xml', '/favicon.png', '/nao-existe']
const fails = []

// Links internos citados no HTML precisam existir no disco.
for (const page of ['index.html', 'privacidade.html', '404.html']) {
  const text = fs.readFileSync(path.join(root, page), 'utf8')
  for (const match of text.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const target = match[1]
    const disk = path.join(root, target === '/' ? 'index.html' : target)
    if (!fs.existsSync(disk)) fails.push(`${page}: link sem arquivo -> ${target}`)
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
  for (const file of ['/downloads/PokeIdleManager-Setup-0.1.0.exe', '/downloads/PokeIdleManager-Portable-0.1.0.exe']) {
    const res = await fetch(base + file, { method: 'HEAD' })
    const size = Number(res.headers.get('content-length'))
    const ok = res.status === 200 && size > 50_000_000
    if (!ok) fails.push(`${file}: status ${res.status}, ${size} bytes`)
    console.log(`${ok ? 'OK  ' : 'FALHA'} ${file} -> ${res.status}, ${(size / 1048576).toFixed(0)} MB`)
  }
  console.log(fails.length ? '\nPROBLEMAS:\n' + fails.join('\n') : '\nTudo certo.')
  process.exitCode = fails.length ? 1 : 0
})()
