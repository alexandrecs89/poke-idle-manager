// Captura quadros do painel e monta o GIF curto e o recorte das contas.
//
// Uso: node scripts/make-gif.js [pasta-dos-quadros]
//
// Os quadros são PNG de tela cheia da janela do app. O script acha a largura da
// barra lateral, corta todos os quadros no mesmo ponto e gera:
//   web/img/painel.gif      (8 quadros, metade do tamanho)
//   web/img/app-contas.png  (recorte com as 4 contas)
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const sharp = require('sharp')
const { GIFEncoder, quantize, applyPalette } = require('gifenc')

const raiz = path.resolve(__dirname, '..')
const entrada = process.argv[2] || path.join(os.tmpdir(), 'frames')
const webImg = path.join(raiz, 'web', 'img')

// Acha onde a barra lateral termina: o palco do jogo é bem mais escuro.
async function larguraDaBarra(arquivo) {
  const { data, info } = await sharp(arquivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const canais = info.channels
  const linhas = [80, 200, 400, 600]
  let ultima = 0
  for (let x = 0; x < info.width; x++) {
    let claro = 0
    for (const y of linhas) {
      if (y >= info.height) continue
      const i = (y * info.width + x) * canais
      const brilho = (data[i] + data[i + 1] + data[i + 2]) / 3
      if (brilho > 25) claro += 1
    }
    if (claro >= 3) ultima = x
  }
  // Volta um pouco para não pegar a borda do palco.
  return Math.max(200, ultima - 2)
}

async function main() {
  const arquivos = fs
    .readdirSync(entrada)
    .filter((nome) => nome.toLowerCase().endsWith('.png'))
    .sort()
  if (!arquivos.length) {
    console.error('Nenhum PNG em ' + entrada)
    process.exit(1)
  }

  const primeiro = path.join(entrada, arquivos[0])
  const meta = await sharp(primeiro).metadata()
  const largura = await larguraDaBarra(primeiro)
  const altura = meta.height
  console.log('barra lateral: ' + largura + 'px de ' + meta.width + 'px')

  const codificador = GIFEncoder()
  for (const nome of arquivos) {
    const { data, info } = await sharp(path.join(entrada, nome))
      .extract({ left: 0, top: 0, width: largura, height: altura })
      .resize({ width: Math.round(largura / 2) })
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

  // Recorte com as 4 contas, na largura natural da barra.
  const alturaContas = Math.min(altura, 1400)
  await sharp(primeiro)
    .extract({ left: 0, top: 0, width: largura, height: alturaContas })
    .png()
    .toFile(path.join(webImg, 'app-contas.png'))
  console.log('OK   web/img/app-contas.png (' + largura + 'x' + alturaContas + ')')
}

main().catch((erro) => {
  console.error('FALHA', erro.message)
  process.exit(1)
})
