// Posicoes das lives abertas dentro do palco. Sem Electron e sem rede para
// os testes conferirem mosaico, destaque e tela unica.

export type LayoutLives = 'mosaico' | 'destaque' | 'unica'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface PosicaoLive {
  rect: Rect
  visivel: boolean
}

export interface ResultadoLives {
  ativa: string
  posicoes: Map<string, PosicaoLive>
}

// Devolve o retangulo de cada live e quem fica visivel em cada layout.
// Em "unica", so a live ativa aparece; em "destaque", a ativa fica grande a
// esquerda e as outras em uma coluna a direita; "mosaico" divide em grade.
export function calcularLives(
  chavesEntrada: string[],
  ativaEntrada: string,
  layout: LayoutLives,
  palco: Rect,
  gap: number = 4,
): ResultadoLives {
  const chaves: string[] = []
  for (const item of Array.isArray(chavesEntrada) ? chavesEntrada : []) {
    const chave = String(item || '')
    if (chave && !chaves.includes(chave)) chaves.push(chave)
  }
  const posicoes = new Map<string, PosicaoLive>()
  if (!chaves.length) return { ativa: '', posicoes }
  const ativa = chaves.includes(ativaEntrada) ? ativaEntrada : chaves[0]
  if (palco.width < 10 || palco.height < 10) return { ativa, posicoes }
  const { x, y, width, height } = palco
  const n = chaves.length
  const larguraTotal = Math.max(0, width - gap * 2)
  const alturaTotal = Math.max(0, height - gap * 2)
  const inteira = (): Rect => ({
    x: Math.round(x + gap),
    y: Math.round(y + gap),
    width: Math.round(larguraTotal),
    height: Math.round(alturaTotal),
  })
  if (layout === 'unica') {
    for (const chave of chaves) {
      posicoes.set(chave, { rect: inteira(), visivel: chave === ativa })
    }
    return { ativa, posicoes }
  }
  if (layout === 'destaque' && n > 1) {
    const larguraLado = Math.round((width - gap * 3) * 0.32)
    posicoes.set(ativa, {
      rect: {
        x: Math.round(x + gap),
        y: Math.round(y + gap),
        width: Math.round(width - larguraLado - gap * 3),
        height: Math.round(height - gap * 2),
      },
      visivel: true,
    })
    const laterais = chaves.filter((chave) => chave !== ativa)
    const alturaLado = (height - gap * (laterais.length + 1)) / laterais.length
    laterais.forEach((chave, index) => {
      posicoes.set(chave, {
        rect: {
          x: Math.round(x + width - larguraLado - gap),
          y: Math.round(y + gap + index * (alturaLado + gap)),
          width: Math.round(larguraLado),
          height: Math.round(alturaLado),
        },
        visivel: true,
      })
    })
    return { ativa, posicoes }
  }
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3
  const rows = Math.ceil(n / cols)
  const cellW = Math.max(0, (width - gap * (cols + 1)) / cols)
  const cellH = Math.max(0, (height - gap * (rows + 1)) / rows)
  chaves.forEach((chave, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    posicoes.set(chave, {
      rect: {
        x: Math.round(x + gap + col * (cellW + gap)),
        y: Math.round(y + gap + row * (cellH + gap)),
        width: Math.round(cellW),
        height: Math.round(cellH),
      },
      visivel: true,
    })
  })
  return { ativa, posicoes }
}
