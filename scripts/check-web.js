// Confere o site: status de cada URL, links internos e tamanho dos anexos.
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', 'web')
const base = 'http://127.0.0.1:4791'
const urls = ['/', '/privacidade.html', '/robots.txt', '/sitemap.xml', '/favicon.png', '/nao-existe']
const fails = []

// Atalhos: o endereço curto aponta para um arquivo do disco.
const atalhos = {
  '/about': '/sobre.html',
  '/contact': '/contato.html',
  '/terms': '/termos.html',
  '/privacy': '/privacidade.html',
  '/guides': '/guias.html',
  '/requirements': '/requisitos.html',
  '/comparison': '/comparacao.html',
  '/changelog': '/changelog.html',
  '/author': '/autor.html',
  '/what-it-reads': '/o-que-o-app-le.html',
  '/guide/four-accounts': '/guia-4-contas.html',
  '/guide/xp-per-hour': '/guia-xp.html',
  '/guide/live-bonus': '/guia-bonus-live.html',
  '/guide/install': '/guia-instalacao.html',
  '/guide/read-only': '/guia-seguranca.html',
  '/en': '/en/index.html',
  '/en/': '/en/index.html',
  '/en/guides': '/en/guias.html',
  '/en/requirements': '/en/requisitos.html',
  '/en/comparison': '/en/comparacao.html',
  '/en/changelog': '/en/changelog.html',
  '/en/guide/install': '/en/guia-instalacao.html',
  '/en/guide/read-only': '/en/guia-seguranca.html',
  '/en/guide/four-accounts': '/en/guia-4-contas.html',
  '/en/guide/xp-per-hour': '/en/guia-xp.html',
  '/en/guide/live-bonus': '/en/guia-bonus-live.html',
  '/es': '/es/index.html',
  '/es/': '/es/index.html',
  '/es/guias': '/es/guias.html',
  '/es/requisitos': '/es/requisitos.html',
  '/es/comparacion': '/es/comparacion.html',
  '/es/changelog': '/es/changelog.html',
  '/es/guia/instalacion': '/es/guia-instalacion.html',
  '/es/guia/solo-lectura': '/es/guia-seguridad.html',
  '/es/guia/cuatro-cuentas': '/es/guia-cuatro-cuentas.html',
  '/es/guia/xp-por-hora': '/es/guia-xp.html',
  '/es/guia/bono-directo': '/es/guia-bono-directo.html',
};

// Links internos citados no HTML precisam existir no disco.
for (const page of ['index.html', 'privacidade.html', '404.html']) {
  const text = fs.readFileSync(path.join(root, page), 'utf8')
  for (const match of text.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const target = match[1]
    const destino = atalhos[target] || (target === '/' ? '/index.html' : target)
    const disk = destino.startsWith('/downloads/')
      ? path.join(root, '..', 'publicacao-site', destino)
      : path.join(root, destino)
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
  for (const file of ['/downloads/PokeIdleManager-Multi-Setup-0.2.5.exe', '/downloads/PokeIdleManager-PIW-Setup-0.2.5.exe', '/downloads/PokeIdleManager-PIO-Setup-0.2.5.exe', '/downloads/PokeIdleManager-Multi-Portable-0.2.5.exe', '/downloads/PokeIdleManager-PIW-Portable-0.2.5.exe', '/downloads/PokeIdleManager-PIO-Portable-0.2.5.exe']) {
    const res = await fetch(base + file, { method: 'HEAD' })
    const size = Number(res.headers.get('content-length'))
    const ok = res.status === 200 && size > 50_000_000
    if (!ok) fails.push(`${file}: status ${res.status}, ${size} bytes`)
    console.log(`${ok ? 'OK  ' : 'FALHA'} ${file} -> ${res.status}, ${(size / 1048576).toFixed(0)} MB`)
  }
  console.log(fails.length ? '\nPROBLEMAS:\n' + fails.join('\n') : '\nTudo certo.')
  process.exitCode = fails.length ? 1 : 0
})()
