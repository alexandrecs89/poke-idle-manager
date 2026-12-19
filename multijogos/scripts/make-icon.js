/* Gera os icones do Idle Multi: instalador, portatil, janela e bandeja.
   Uso: node scripts/make-icon.js */
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')

// Quatro telas de jogos em uma janela escura, com o relogio do modo idle.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="fundo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#222d48"/>
      <stop offset="1" stop-color="#0b101b"/>
    </linearGradient>
    <linearGradient id="ouro" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffd766"/>
      <stop offset="1" stop-color="#d99b21"/>
    </linearGradient>
    <linearGradient id="azul" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#72b4ff"/>
      <stop offset="1" stop-color="#356fdb"/>
    </linearGradient>
    <linearGradient id="verde" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#66efb8"/>
      <stop offset="1" stop-color="#1d9c6b"/>
    </linearGradient>
    <linearGradient id="vermelho" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff8078"/>
      <stop offset="1" stop-color="#d64045"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="472" height="472" rx="108" fill="url(#fundo)"/>
  <rect x="25" y="25" width="462" height="462" rx="103" fill="none" stroke="#4d659f" stroke-width="10"/>
  <rect x="40" y="40" width="432" height="150" rx="82" fill="#ffffff" opacity="0.05"/>

  <rect x="76" y="76" width="160" height="160" rx="40" fill="url(#ouro)"/>
  <polygon points="136,112 136,200 208,156" fill="#1b2235"/>
  <rect x="92" y="88" width="128" height="34" rx="17" fill="#ffffff" opacity="0.22"/>

  <rect x="276" y="76" width="160" height="160" rx="40" fill="url(#azul)"/>
  <polygon points="356,108 370,142 406,156 370,170 356,204 342,170 306,156 342,142" fill="#10224a"/>
  <rect x="292" y="88" width="128" height="34" rx="17" fill="#ffffff" opacity="0.22"/>

  <rect x="76" y="276" width="160" height="160" rx="40" fill="url(#verde)"/>
  <rect x="128" y="320" width="26" height="72" rx="13" fill="#0d3324"/>
  <rect x="174" y="320" width="26" height="72" rx="13" fill="#0d3324"/>
  <rect x="92" y="288" width="128" height="34" rx="17" fill="#ffffff" opacity="0.22"/>

  <rect x="276" y="276" width="160" height="160" rx="40" fill="url(#vermelho)"/>
  <circle cx="356" cy="356" r="40" fill="none" stroke="#3d1013" stroke-width="14"/>
  <line x1="356" y1="356" x2="356" y2="328" stroke="#3d1013" stroke-width="14" stroke-linecap="round"/>
  <line x1="356" y1="356" x2="380" y2="370" stroke="#3d1013" stroke-width="14" stroke-linecap="round"/>
  <rect x="292" y="288" width="128" height="34" rx="17" fill="#ffffff" opacity="0.22"/>
</svg>`

// Monta um .ico com varios PNGs (16, 24, 32, 48, 64, 128 e 256 px).
function icoFromPngs(itens) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(itens.length, 4)
  const entries = []
  let offset = 6 + itens.length * 16
  for (const { png, size } of itens) {
    const entry = Buffer.alloc(16)
    entry[0] = size >= 256 ? 0 : size
    entry[1] = size >= 256 ? 0 : size
    entry[2] = 0
    entry[3] = 0
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += png.length
  }
  return Buffer.concat([header, ...entries, ...itens.map((item) => item.png)])
}

async function main() {
  const root = path.join(__dirname, '..')
  fs.mkdirSync(path.join(root, 'build'), { recursive: true })
  fs.mkdirSync(path.join(root, 'src', 'assets'), { recursive: true })
  const fonte = sharp(Buffer.from(svg))
  await fonte.clone().resize(512, 512).png().toFile(path.join(root, 'build', 'icon.png'))
  // Logo em alta resolucao para o canal do Discord e divulgacao.
  await fonte.clone().resize(1024, 1024).png().toFile(path.join(root, 'build', 'logo-multi-idle.png'))
  await fonte.clone().resize(256, 256).png().toFile(path.join(root, 'src', 'assets', 'icon.png'))
  await fonte.clone().resize(32, 32).png().toFile(path.join(root, 'src', 'assets', 'tray.png'))
  const tamanhos = [16, 24, 32, 48, 64, 128, 256]
  const itens = []
  for (const size of tamanhos) {
    itens.push({ size, png: await fonte.clone().resize(size, size).png().toBuffer() })
  }
  fs.writeFileSync(path.join(root, 'build', 'icon.ico'), icoFromPngs(itens))
  console.log('icones gerados em build/icon.png, build/icon.ico, build/logo-multi-idle.png, src/assets/icon.png e src/assets/tray.png')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
