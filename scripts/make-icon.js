/* Gera o ícone do app e da bandeja. Uso: node scripts/make-icon.js */
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="104" fill="#0f141a"/>
  <circle cx="256" cy="256" r="150" fill="#f4f6f8"/>
  <path d="M106 256a150 150 0 0 1 300 0z" fill="#e04b4b"/>
  <rect x="106" y="240" width="300" height="32" fill="#0c1015"/>
  <circle cx="256" cy="256" r="54" fill="#0c1015"/>
  <circle cx="256" cy="256" r="38" fill="#f4f6f8"/>
  <circle cx="256" cy="256" r="18" fill="#f2c94c"/>
</svg>`

// Monta um .ico com um PNG dentro (formato aceito pelo Windows).
function icoFromPng(png, size) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)
  const entry = Buffer.alloc(16)
  entry[0] = size >= 256 ? 0 : size
  entry[1] = size >= 256 ? 0 : size
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(png.length, 8)
  entry.writeUInt32LE(22, 12)
  return Buffer.concat([header, entry, png])
}

async function main() {
  const root = path.join(__dirname, '..')
  fs.mkdirSync(path.join(root, 'build'), { recursive: true })
  fs.mkdirSync(path.join(root, 'src', 'assets'), { recursive: true })
  const img = sharp(Buffer.from(svg))
  await img.clone().resize(512, 512).png().toFile(path.join(root, 'build', 'icon.png'))
  await img.clone().resize(32, 32).png().toFile(path.join(root, 'src', 'assets', 'tray.png'))
  const png256 = await img.clone().resize(256, 256).png().toBuffer()
  fs.writeFileSync(path.join(root, 'build', 'icon.ico'), icoFromPng(png256, 256))
  console.log('icone gerado em build/icon.png, build/icon.ico e src/assets/tray.png')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
