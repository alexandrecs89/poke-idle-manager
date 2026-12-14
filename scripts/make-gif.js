// Monta o GIF curto do painel e a captura fixa das contas.
//
// Uso: node scripts/make-gif.js [pasta-dos-quadros]
//
// Os quadros já vêm recortados na barra lateral, na mesma medida (576x1280).
// Saída: web/img/painel.gif e web/img/app-contas.png.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const sharp = require('sharp')
const { GIFEncoder, quantize, applyPalette } = require('gifenc')

const raiz = path.resolve(__dirname, '..')
const entrada = process.argv[2] || path.join(os.tmpdir(), 'frames')
const webImg = path.join(raiz, 'web', 'img')

async function main() {
  const arquivos = fs
    .readdirSync(entrada)
    .filter((nome) => nome.toLowerCase().endsWith('.png'))
    .sort()
  if (!arquivos.length) {
    console.error('Nenhum PNG em ' + entrada)
    process.exit(1)
  }

  const meta = await sharp(path.join(entrada, arquivos[0])).metadata()
  console.log('quadro: ' + meta.width + 'x' + meta.height)

  const codificador = GIFEncoder()
  for (const nome of arquivos) {
    const { data, info } = await sharp(path.join(entrada, nome))
      .resize({ width: meta.width, height: meta.height, fit: 'cover' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const paleta = quantize(data, 128)
    codificador.writeFrame(applyPalette(data, paleta), info.width, info.height, {
      palette: paleta,
      delay: 700,
    })
  }
  codificador.finish()
  const gif = Buffer.from(codificador.bytes())
  fs.writeFileSync(path.join(webImg, 'painel.gif'), gif)
  console.log('OK   web/img/painel.gif (' + Math.round(gif.length / 1024) + ' KB, ' + arquivos.length + ' quadros)')

  await sharp(path.join(entrada, arquivos[0])).png().toFile(path.join(webImg, 'app-contas.png'))
  console.log('OK   web/img/app-contas.png (' + meta.width + 'x' + meta.height + ')')
}

main().catch((erro) => {
  console.error('FALHA', erro.message)
  process.exit(1)
})
