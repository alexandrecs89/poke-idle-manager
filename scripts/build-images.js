#!/usr/bin/env node
// Gera os ícones e a imagem de compartilhamento a partir de web/favicon.png.
//
//   node scripts/build-images.js
//
// Saída: web/favicon.ico (16, 32 e 48), web/apple-touch-icon.png (180)
//        e web/og-image.png (1200x630).

const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const webDir = path.join(__dirname, '..', 'web')
const fonte = path.join(webDir, 'favicon.png')

// ICO com PNG dentro: formato aceito por todos os navegadores atuais.
function ico(pngs) {
  const cabecalho = Buffer.alloc(6)
  cabecalho.writeUInt16LE(0, 0)
  cabecalho.writeUInt16LE(1, 2)
  cabecalho.writeUInt16LE(pngs.length, 4)

  let deslocamento = 6 + 16 * pngs.length
  const entradas = pngs.map(({ tamanho, dados }) => {
    const entrada = Buffer.alloc(16)
    entrada.writeUInt8(tamanho >= 256 ? 0 : tamanho, 0)
    entrada.writeUInt8(tamanho >= 256 ? 0 : tamanho, 1)
    entrada.writeUInt8(0, 2)
    entrada.writeUInt8(0, 3)
    entrada.writeUInt16LE(1, 4)
    entrada.writeUInt16LE(32, 6)
    entrada.writeUInt32LE(dados.length, 8)
    entrada.writeUInt32LE(deslocamento, 12)
    deslocamento += dados.length
    return entrada
  })

  return Buffer.concat([cabecalho, ...entradas, ...pngs.map((p) => p.dados)])
}

// Imagem 1200x630 para cartões de link. Só usa texto que já está no site.
function svgOg(iconeBase64) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f3ecdf"/>
  <rect x="0" y="0" width="1200" height="10" fill="#b2352a"/>
  <rect x="72" y="118" width="212" height="212" fill="none" stroke="#17140f" stroke-width="3"/>
  <image x="72" y="118" width="212" height="212" href="data:image/png;base64,${iconeBase64}"/>
  <text x="72" y="420" font-family="Arial Narrow, Segoe UI, Arial, sans-serif" font-size="72" font-weight="700" fill="#17140f" letter-spacing="-1">Poke Idle Manager</text>
  <line x1="72" y1="448" x2="1128" y2="448" stroke="#17140f" stroke-width="3"/>
  <text x="72" y="498" font-family="Georgia, serif" font-size="32" fill="#574f3f">Até 4 contas do Poke Idle World em uma janela.</text>
  <text x="72" y="552" font-family="Arial Narrow, Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#b2352a" letter-spacing="2">GRÁTIS PARA WINDOWS · O APP SÓ LÊ O JOGO</text>
</svg>`
}

async function main() {
  const tamanhos = [16, 32, 48]
  const pngs = []
  for (const tamanho of tamanhos) {
    const dados = await sharp(fonte).resize(tamanho, tamanho, { fit: 'cover' }).png().toBuffer()
    pngs.push({ tamanho, dados })
  }
  fs.writeFileSync(path.join(webDir, 'favicon.ico'), ico(pngs))

  await sharp(fonte).resize(180, 180, { fit: 'cover' }).png().toFile(path.join(webDir, 'apple-touch-icon.png'))

  const iconeBase64 = await sharp(fonte).resize(200, 200, { fit: 'cover' }).png().toBuffer().then((b) => b.toString('base64'))
  await sharp(Buffer.from(svgOg(iconeBase64))).png({ compressionLevel: 9 }).toFile(path.join(webDir, 'og-image.png'))

  for (const nome of ['favicon.ico', 'apple-touch-icon.png', 'og-image.png']) {
    const stat = fs.statSync(path.join(webDir, nome))
    console.log('OK   ' + nome + ' (' + stat.size + ' bytes)')
  }
}

main().catch((erro) => {
  console.error('FALHA', erro.message)
  process.exit(1)
})
