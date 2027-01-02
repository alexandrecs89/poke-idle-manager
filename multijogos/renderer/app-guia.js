// Guia de primeiro acesso: apresenta cada funcao do painel em passos.
// Abre sozinho no primeiro acesso, pode ser pulado e reaberto pelo botao ?
// no topo do painel. O fundo escurece o app, o bloco atual fica destacado e
// o cartao fica ao lado dele.
const GUIA_CHAVE = 'idle:guia-visto'

const GUIA_PASSOS = [
  {
    titulo: 'Bem-vindo ao Poke Idle Manager',
    texto:
      'Este guia mostra o que cada parte do painel faz. Use Próximo para seguir, Pular para fechar agora e o botão ? no topo para abrir o guia de novo.',
  },
  {
    alvo: '#bloco-jogos',
    titulo: 'Jogos',
    texto:
      'Escolha o jogo que quer ver. O painel e os cartões mostram só as contas do jogo escolhido.',
  },
  {
    alvo: '.bloco-contas',
    titulo: 'Contas',
    texto:
      'Clique em + Conta para adicionar uma conta e faça o login no jogo. Cada jogo aceita até 4 contas. Nos cartões você abre, recarrega, silencia, ajusta o zoom e renomeia cada conta.',
  },
  {
    alvo: '#bloco-layout',
    titulo: 'Layout',
    texto:
      'Escolha como mostrar as contas: Grade, Destaque ou Única. Recarregar abre todas de novo. Mude a posição do painel e deixe os cartões menores com Compacto. Ctrl+Shift+L alterna o layout.',
  },
  {
    alvo: '.auto-lives-bloco',
    titulo: 'Lives automáticas',
    texto:
      'Ligue Abrir lives automaticamente para a conta principal abrir as lives oficiais escondidas e no mudo. Escolha o limite de lives e use Ver lives para trocar para as lives. As horas e os pontos viram bônus no jogo.',
  },
  {
    alvo: '#bloco-desempenho',
    titulo: 'Desempenho',
    texto:
      'Aqui você vê o uso de CPU, memória e GPU do app. A recarga automática recarrega as páginas quando a memória passa do limite que você definir (0 desliga).',
  },
  {
    alvo: '.alertas-bloco',
    titulo: 'Alertas',
    texto:
      'Ligue o aviso de poções, bolas ou revives e escolha o número mínimo. Escolha onde o aviso aparece: Painel, Avisos ou Som. Com o webhook do Discord, os avisos também vão para o seu servidor.',
  },
  {
    alvo: '.avisos-bloco',
    titulo: 'Avisos e resumos',
    texto:
      'A lista Avisos mostra o que aconteceu, com a hora de cada aviso. Quando você volta, o painel mostra o resumo do tempo fora; uma vez por dia aparecem o resumo diário e o histórico dos últimos 7 dias.',
  },
  {
    alvo: '#bloco-aparencia',
    titulo: 'Aparência',
    texto:
      'O Modo transmissão esconde os nomes das contas na tela, nos avisos e no Discord. Escolha o Tema aqui e o idioma no botão EN, ES ou PT no topo.',
  },
  {
    alvo: '#bloco-dados',
    titulo: 'Dados',
    texto:
      'Exportar histórico salva as últimas 24 h em CSV. Exportar backup guarda contas e ajustes, e Importar backup traz tudo de volta. Verificar atualização busca uma versão nova.',
  },
  {
    alvo: '#bloco-apoio',
    titulo: 'Apoio',
    texto:
      'O apoio é opcional: usa um pouco da sua internet sem uso com o Mellowtel e gera uma receita pequena para o projeto. Você liga e desliga quando quiser.',
  },
  {
    alvo: '#bloco-opcoes',
    titulo: 'Opções',
    texto:
      'Manter ativo impede o Windows de suspender o app. Abrir com o Windows inicia o app junto com o sistema. Sair fecha o app por completo.',
  },
  {
    titulo: 'Tudo pronto',
    texto:
      'Agora é só usar o painel. Para ver o guia de novo, clique no botão ? no topo do painel.',
  },
]

let guiaAberto = false
let guiaPassos = []
let guiaIndice = 0
let guiaAlvo = null
let guiaFundo = null
let guiaCartao = null

function guiaJaVisto() {
  try {
    return localStorage.getItem(GUIA_CHAVE) === '1'
  } catch {
    // Sem armazenamento: nao abre sozinho para nao repetir sempre.
    return true
  }
}

function marcarGuiaVisto() {
  try {
    localStorage.setItem(GUIA_CHAVE, '1')
  } catch {
    // Sem armazenamento: o guia abre de novo na proxima vez.
  }
}

function guiaMontar() {
  if (guiaFundo && guiaCartao) return
  guiaFundo = document.createElement('div')
  guiaFundo.className = 'guia-fundo'
  guiaFundo.id = 'guia-fundo'
  guiaFundo.hidden = true
  guiaCartao = document.createElement('div')
  guiaCartao.className = 'guia-cartao'
  guiaCartao.id = 'guia-cartao'
  guiaCartao.hidden = true
  guiaCartao.tabIndex = -1
  guiaCartao.setAttribute('role', 'dialog')
  guiaCartao.setAttribute('aria-modal', 'true')
  guiaCartao.setAttribute('aria-labelledby', 'guia-titulo')
  document.body.append(guiaFundo, guiaCartao)
}

function guiaAlvoVisivel(seletor) {
  const alvo = document.querySelector(seletor)
  if (!alvo || alvo.hidden) return null
  const r = alvo.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? alvo : null
}

function guiaPassosVisiveis() {
  const lista = []
  for (const passo of GUIA_PASSOS) {
    if (!passo.alvo) {
      lista.push({ passo, alvo: null })
      continue
    }
    const alvo = guiaAlvoVisivel(passo.alvo)
    if (alvo) lista.push({ passo, alvo })
  }
  return lista
}

function guiaBotao(rotulo, classe, acao) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = rotulo
  if (classe) b.className = classe
  b.addEventListener('click', acao)
  return b
}

function guiaPosicionar(alvo) {
  guiaCartao.classList.remove('guia-centralizado')
  const r = alvo.getBoundingClientRect()
  const margem = 12
  const largura = guiaCartao.offsetWidth || 340
  const altura = guiaCartao.offsetHeight || 180
  let left = r.right + margem
  let top = r.top
  if (left + largura > window.innerWidth - margem) left = r.left - largura - margem
  if (left < margem) {
    // Sem espaco nas laterais: coloca abaixo ou acima do destaque.
    left = Math.max(margem, Math.min(window.innerWidth - largura - margem, r.left))
    top = r.bottom + margem
    if (top + altura > window.innerHeight - margem) top = r.top - altura - margem
  }
  top = Math.max(margem, Math.min(window.innerHeight - altura - margem, top))
  guiaCartao.style.left = Math.round(left) + 'px'
  guiaCartao.style.top = Math.round(top) + 'px'
}

function guiaRenderizar() {
  if (!guiaAberto || !guiaCartao) return
  const item = guiaPassos[guiaIndice]
  if (!item) {
    guiaFechar()
    return
  }
  if (guiaAlvo) {
    guiaAlvo.classList.remove('guia-alvo')
    guiaAlvo = null
  }
  const { passo, alvo } = item
  const ultimo = guiaIndice === guiaPassos.length - 1
  guiaCartao.textContent = ''

  const topo = document.createElement('div')
  topo.className = 'guia-topo'
  const contador = document.createElement('span')
  contador.className = 'guia-contador'
  contador.textContent = T('Passo {0} de {1}', String(guiaIndice + 1), String(guiaPassos.length))
  topo.append(contador)
  if (!ultimo) topo.append(guiaBotao(T('Pular'), 'guia-pular', () => guiaFechar()))

  const titulo = document.createElement('h2')
  titulo.className = 'guia-titulo'
  titulo.id = 'guia-titulo'
  titulo.textContent = T(passo.titulo)

  const texto = document.createElement('p')
  texto.className = 'guia-texto'
  texto.textContent = T(passo.texto)

  const acoes = document.createElement('div')
  acoes.className = 'guia-acoes'
  if (guiaIndice > 0) {
    acoes.append(
      guiaBotao(T('Anterior'), '', () => {
        guiaIndice -= 1
        guiaRenderizar()
      }),
    )
  }
  acoes.append(
    guiaBotao(ultimo ? T('Concluir') : T('Próximo'), 'primary', () => {
      if (ultimo) {
        guiaFechar()
        return
      }
      guiaIndice += 1
      guiaRenderizar()
    }),
  )

  guiaCartao.append(topo, titulo, texto, acoes)

  if (alvo && alvo.isConnected) {
    guiaAlvo = alvo
    alvo.classList.add('guia-alvo')
    alvo.scrollIntoView({ block: 'center', inline: 'nearest' })
    guiaPosicionar(alvo)
  } else {
    guiaCartao.classList.add('guia-centralizado')
    guiaCartao.style.left = ''
    guiaCartao.style.top = ''
  }
  guiaCartao.focus()
}

async function guiaAbrir() {
  guiaMontar()
  const painel = el('painel')
  if (painel && painel.classList.contains('minimizado')) {
    // O guia destaca blocos do painel: mostra o painel de novo.
    try {
      await api.setMenuMinimizado(false)
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
    } catch {
      // Sem o painel aberto: mostra so os passos sem destaque.
    }
  }
  guiaPassos = guiaPassosVisiveis()
  if (!guiaPassos.length) return
  guiaIndice = 0
  guiaAberto = true
  marcarGuiaVisto()
  guiaFundo.hidden = false
  guiaCartao.hidden = false
  if (typeof api.setOverlay === 'function') api.setOverlay(true)
  document.addEventListener('keydown', guiaTeclado)
  window.addEventListener('resize', guiaAoRedimensionar)
  guiaRenderizar()
}

function guiaTeclado(evento) {
  if (evento.key !== 'Escape') return
  evento.preventDefault()
  guiaFechar()
}

function guiaAoRedimensionar() {
  if (!guiaAberto) return
  if (guiaAlvo && guiaAlvo.isConnected) guiaPosicionar(guiaAlvo)
}

function guiaFechar() {
  if (!guiaAberto) return
  guiaAberto = false
  if (guiaAlvo) {
    guiaAlvo.classList.remove('guia-alvo')
    guiaAlvo = null
  }
  if (guiaFundo) guiaFundo.hidden = true
  if (guiaCartao) {
    guiaCartao.hidden = true
    guiaCartao.classList.remove('guia-centralizado')
  }
  if (typeof api.setOverlay === 'function') api.setOverlay(false)
  document.removeEventListener('keydown', guiaTeclado)
  window.removeEventListener('resize', guiaAoRedimensionar)
  const botao = el('guia-abrir')
  if (botao) botao.focus()
}

function guiaAtualizar() {
  if (guiaAberto) guiaRenderizar()
}

function guiaInicial() {
  if (!guiaJaVisto()) void guiaAbrir()
}

const guiaBotaoAbrir = el('guia-abrir')
if (guiaBotaoAbrir) guiaBotaoAbrir.addEventListener('click', () => void guiaAbrir())
