function renderCard(conta, indice, total) {
  const minimizado = cardsMinimizados.has(conta.id)
  const card = document.createElement('div')
  card.className = 'card' + (conta.id === appState.ativoId ? ' ativo' : '') + (minimizado ? ' minimizado' : '')
  const corpo = document.createElement('div')
  corpo.className = 'card-corpo'
  corpo.hidden = minimizado

  const topo = document.createElement('div')
  topo.className = 'card-topo'
  const dot = document.createElement('span')
  dot.className = 'dot ' + conta.status
  const nome = document.createElement('span')
  nome.className = 'card-nome'
  nome.textContent = conta.rotulo
  nome.title = conta.rotulo
  const minimizar = botao(minimizado ? '▸' : '▾', T(minimizado ? 'Expandir conta' : 'Minimizar conta'), () => {
    const fechar = !cardsMinimizados.has(conta.id)
    alternarCardMinimizado(conta.id)
    corpo.hidden = fechar
    card.classList.toggle('minimizado', fechar)
    minimizar.textContent = fechar ? '▸' : '▾'
    const rotulo = T(fechar ? 'Expandir conta' : 'Minimizar conta')
    minimizar.title = rotulo
    minimizar.setAttribute('aria-label', rotulo)
    minimizar.setAttribute('aria-expanded', fechar ? 'false' : 'true')
    informarPerfilUso()
  })
  minimizar.className = 'card-minimizar'
  minimizar.setAttribute('aria-expanded', minimizado ? 'false' : 'true')
  topo.append(dot, nome, minimizar)
  // No modo transmissao o cartao mostra um nome trocado: nao oferece renomear.
  if (!appState.modoTransmissao) {
    topo.append(
      botao('✎', T('Renomear conta'), () => {
        const novo = window.prompt(T('Nome da conta'), conta.rotulo)
        if (novo && novo.trim()) api.updateConta(conta.id, { rotulo: novo.trim() })
      }),
    )
  }
  card.append(topo)

  const serie = serieDaConta(conta.id)
  const statusLinha = document.createElement('div')
  statusLinha.className = 'status-linha'
  const statusTexto = document.createElement('span')
  statusTexto.className = 'status-texto ' + conta.status
  statusTexto.textContent = T(STATUS_TEXTO[conta.status] || conta.status)
  statusLinha.append(statusTexto)
  if (conta.leituraSuspeita) {
    const suspeita = document.createElement('span')
    suspeita.className = 'status-suspeita'
    suspeita.textContent = '⚠ ' + T('Leitura parada')
    suspeita.title = T('O HUD não muda há alguns minutos. O jogo pode ter atualizado e quebrado o leitor.')
    statusLinha.append(suspeita)
  }
  if (conta.producaoParada) {
    const producao = document.createElement('span')
    producao.className = 'status-producao'
    producao.textContent = '⚠ ' + T('Produção parada')
    producao.title = T('O ouro/h e o XP/h ficaram zerados ou muito abaixo da média recente.')
    statusLinha.append(producao)
  }
  const media = mediaXp(serie)
  if (media !== null) {
    const histTexto = document.createElement('span')
    histTexto.className = 'dim'
    histTexto.textContent = T('24h {0} XP/h', compacto(media))
    statusLinha.append(histTexto)
  }
  const sessaoInfo = conta.sessaoInfo || { estado: 'desconhecida' }
  const sessaoEl = document.createElement('span')
  sessaoEl.className = 'sessao-estado ' + sessaoInfo.estado
  sessaoEl.textContent = T('Sessão: {0}', T(SESSAO_TEXTO[sessaoInfo.estado] || sessaoInfo.estado))
  statusLinha.append(sessaoEl)
  const uso = appState.desempenho && appState.desempenho.contas && appState.desempenho.contas[conta.id]
  if (uso) {
    const usoEl = document.createElement('span')
    usoEl.className = 'dim'
    usoEl.textContent = T(
      'CPU {0}% · RAM {1} MB',
      String(Math.round(uso.cpu || 0)),
      String(Math.round(uso.memoriaMb || 0)),
    )
    statusLinha.append(usoEl)
  }
  const atalho = document.createElement('span')
  atalho.textContent = indice < 9 ? 'Ctrl+' + (indice + 1) : ''
  statusLinha.append(atalho)
  const spark = sparkline(serie)
  if (spark) statusLinha.append(spark)
  corpo.append(statusLinha)

  const hud = conta.hud || null
  if (hud && hud.tela === 'jogo') {
    const dl = document.createElement('dl')
    dl.className = 'hud'
    const nivel = hud.nivel == null ? '' : ' (' + T('Nv {0}', hud.nivel) + ')'
    linhaHud(dl, T('Ouro'), num(hud.ouro))
    linhaHud(dl, T('Ouro/h'), num(hud.porHora && hud.porHora.ouro))
    linhaHud(dl, 'XP', hud.xpPct != null ? num(hud.xpPct) + '%' + nivel : hud.nivel == null ? '—' : T('Nv {0}', hud.nivel))
    linhaHud(dl, T('XP/h'), num(hud.porHora && hud.porHora.xp))
    if (hud.pokemon) {
      const partes = [hud.pokemon.nome || '—']
      if (hud.pokemon.nivel != null) partes.push(T('Nv {0}', hud.pokemon.nivel))
      if (hud.pokemon.hpPct != null) partes.push(T('HP {0}%', num(hud.pokemon.hpPct)))
      linhaHud(dl, 'Pokémon', partes.join(' · '))
    }
    linhaHud(dl, T('Mapa'), texto(hud.mapa))
    const itens = []
    if (hud.bolas != null) itens.push(T('{0} bolas', num(hud.bolas)))
    if (hud.pocoes != null) itens.push(T('{0} poções', num(hud.pocoes)))
    if (hud.revives != null) itens.push(T('{0} revives', num(hud.revives)))
    linhaHud(dl, T('Itens'), itens.length ? itens.join(' · ') : '—')
    const extras = hud.extras || {}
    if (extras.diamantes != null || extras.gemas != null) {
      const moedas = []
      if (extras.diamantes != null) moedas.push(T('{0} diamantes', num(extras.diamantes)))
      if (extras.gemas != null) moedas.push(T('{0} gemas', num(extras.gemas)))
      linhaHud(dl, T('Extras'), moedas.join(' · '))
    }
    corpo.append(dl)

    const huntPartes = []
    if (extras.huntAbatesPorHora != null) huntPartes.push(T('{0} abates/h', compacto(extras.huntAbatesPorHora)))
    if (extras.huntSaldo != null) huntPartes.push(T('{0} de saldo', num(extras.huntSaldo)))
    if (extras.huntXpSessao != null) huntPartes.push(T('{0} XP na sessão', compacto(extras.huntXpSessao)))
    if (huntPartes.length) {
      const hunt = document.createElement('p')
      hunt.className = 'card-sessao'
      hunt.textContent = T('Hunt: {0}', huntPartes.join(' · '))
      hunt.title = T('Lido do Hunt Analyzer do jogo')
      corpo.append(hunt)
    }

    if (extras.sessaoFonte) {
      const sessao = document.createElement('p')
      sessao.className = 'card-sessao'
      const partes = []
      if (extras.sessaoOuro != null) partes.push(T('{0} ouro', num(extras.sessaoOuro)))
      if (extras.sessaoXpTreinador != null) partes.push(T('{0} XP', num(extras.sessaoXpTreinador)))
      if (extras.sessaoAbates != null) partes.push(T('{0} abates', num(extras.sessaoAbates)))
      const t = tempo(extras.sessaoTempoMs)
      if (t) partes.push(t)
      sessao.textContent = T('Sessão: {0}', partes.length ? partes.join(' · ') : T('sem dados'))
      sessao.title =
        extras.sessaoFonte === 'sessao-salva' ? T('Lida da sessão salva do jogo') : T('Lida do WebSocket')
      corpo.append(sessao)
    }

    if (conta.jogoId === 'pokeidle-io') corpo.append(blocoTwitch(conta, hud, extras))

    const limites = appState.alertas || {}
    const temRevives = conta.jogoId !== 'pokeidle-world'
    const baixos = []
    const abaixoDoLimite = (chave, valor) =>
      Boolean(limites[chave + 'Ativo']) &&
      limites[chave] > 0 &&
      typeof valor === 'number' &&
      valor <= limites[chave]
    if (abaixoDoLimite('pocoes', hud.pocoes)) {
      baixos.push(T('{0} poções', num(hud.pocoes)))
    }
    if (abaixoDoLimite('bolas', hud.bolas)) {
      baixos.push(T('{0} bolas', num(hud.bolas)))
    }
    if (temRevives && abaixoDoLimite('revives', hud.revives)) {
      baixos.push(T('{0} revives', num(hud.revives)))
    }
    if (limites.painel !== false && baixos.length) {
      const aviso = document.createElement('div')
      aviso.className = 'card-aviso'
      aviso.textContent = '⚠ ' + T('Acabando: {0}', baixos.join(' · '))
      corpo.append(aviso)
    }
  } else if (hud && hud.tela === 'login') {
    const p = document.createElement('p')
    p.className = 'card-sessao'
    p.textContent = T('Faça login no jogo desta conta.')
    corpo.append(p)
  } else if (hud && hud.tela === 'carregando') {
    const p = document.createElement('p')
    p.className = 'card-sessao'
    p.textContent = T('Carregando o jogo...')
    corpo.append(p)
  }

  const boostsBox = blocoBoosts(conta)
  if (boostsBox) corpo.append(boostsBox)
  if (conta.jogoId === 'pokeidle-world') {
    const livesBox = blocoLivesWorld(conta)
    if (livesBox) corpo.append(livesBox)
  }

  const acoes = document.createElement('div')
  acoes.className = 'acoes'
  acoes.append(
    botao(T('Abrir'), T('Trazer esta conta para a frente (Ctrl+{0})', indice + 1), () => api.focarConta(conta.id)),
    botao('↻', T('Recarregar'), () => api.recarregarConta(conta.id)),
    botao(conta.mudo ? '🔇' : '🔊', conta.mudo ? T('Ativar som') : T('Silenciar'), () =>
      api.updateConta(conta.id, { mudo: !conta.mudo }),
    ),
    botao('A−', T('Diminuir zoom'), () => api.updateConta(conta.id, { zoom: conta.zoom - 0.1 })),
    botao('A+', T('Aumentar zoom'), () => api.updateConta(conta.id, { zoom: conta.zoom + 0.1 })),
    botao(conta.rodando ? T('Parar') : T('Iniciar'), conta.rodando ? T('Parar esta conta') : T('Voltar a rodar'), () =>
      api.updateConta(conta.id, { rodando: !conta.rodando }),
    ),
    botao('▲', T('Mover para cima'), () => api.moverConta(conta.id, -1)),
    botao('▼', T('Mover para baixo'), () => api.moverConta(conta.id, 1)),
    botao(T('Relogar'), T('Apagar a sessão e abrir o login do jogo nesta conta'), async () => {
      if (!window.confirm(T('Relogar {0}? A sessão salva será apagada e o jogo vai pedir login.', conta.rotulo))) return
      await api.relogarConta(conta.id)
    }),
    botao(T('Limpar sessão'), T('Apagar a sessão salva desta conta (faz logout)'), async () => {
      if (!window.confirm(T('Apagar a sessão salva de {0}? Você terá que entrar de novo no jogo.', conta.rotulo))) return
      await api.limparSessao(conta.id)
    }),
    botao(T('Remover'), T('Remover esta conta do painel'), async () => {
      if (!window.confirm(T('Remover {0} do painel? A sessão salva continua no computador.', conta.rotulo))) return
      await api.removeConta(conta.id)
    }),
  )
  corpo.append(acoes)
  card.append(corpo)
  card.title = T('Clique para ver esta conta')
  card.tabIndex = 0
  card.setAttribute('aria-label', T('Clique para ver esta conta') + ': ' + conta.rotulo)
  card.addEventListener('click', (event) => {
    if (!event.target.closest('button') && conta.id !== appState.ativoId) api.focarConta(conta.id)
  })
  card.addEventListener('keydown', (event) => {
    if (event.target !== card) return
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (conta.id !== appState.ativoId) api.focarConta(conta.id)
  })
  return card
}

const BONUS_TWITCH = [
  ['xp', 'XP'],
  ['captura', 'Captura'],
  ['shiny', 'Shiny'],
]

function restanteTwitch(ate) {
  if (typeof ate !== 'number' || !Number.isFinite(ate)) return ''
  if (ate <= Date.now()) return ''
  return tempo(ate - Date.now()) || ''
}

// Bloco da Twitch no cartao: vinculo, bonus ativo, canais oficiais e conflito.
// O bonus do Pokeidle.io vem dos pontos do canal: o app so assiste escondido
// e no mudo; o resgate e sempre do usuario, na Twitch.
function blocoTwitch(conta, hud, extras) {
  const box = document.createElement('div')
  box.className = 'tw-box'

  const titulo = document.createElement('div')
  titulo.className = 'tw-titulo'
  titulo.textContent = 'Twitch'
  box.appendChild(titulo)

  const tw = hud.twitch || null
  const login = (tw && tw.login) || conta.twitchLogin || ''
  const pct = (tw && tw.pct) || 15
  const situacao = tw ? tw.situacao : 'desconhecido'
  const autoPrincipal = Boolean(appState.autoLives && appState.mainId === conta.id)
  // No Pokeidle.io o bonus de live e de cada conta: cada conta tem o proprio
  // vinculo com a Twitch e a propria sessao. Sem vinculo e sem login, o cartao
  // mostra so uma linha compacta com o botao de entrar.
  const vinculada = Boolean((tw && tw.vinculado) || login)
  const compacto = !conta.twitchLogin && !vinculada && !autoPrincipal

  if (compacto) {
    box.classList.add('tw-compacto')
    const estado = document.createElement('p')
    estado.className = 'tw-linha ' + (situacao === 'sem-vinculo' || (tw && tw.vinculado === false) ? '' : 'tw-dim')
    estado.textContent =
      situacao === 'sem-vinculo' || (tw && tw.vinculado === false)
        ? T('Não vinculada. Use "Vincular Twitch" no jogo. O vínculo é para sempre.')
        : T('Sem dados da Twitch no jogo.')
    box.appendChild(estado)
    const nota = document.createElement('p')
    nota.className = 'tw-linha tw-dim'
    nota.textContent = T('O bônus é por conta: cada conta precisa do seu próprio vínculo e login na Twitch.')
    box.appendChild(nota)
    const acoes = document.createElement('div')
    acoes.className = 'tw-acoes'
    acoes.appendChild(
      botao(T('Entrar na Twitch'), T('Abrir a Twitch nesta conta para fazer login'), () =>
        api.loginTwitch(conta.id),
      ),
    )
    box.appendChild(acoes)
    return box
  }

  const estado = document.createElement('p')
  estado.className = 'tw-linha'
  if (situacao === 'sem-vinculo' || (tw && tw.vinculado === false)) {
    estado.textContent = T('Não vinculada. Use "Vincular Twitch" no jogo. O vínculo é para sempre.')
  } else if (login) {
    estado.textContent = T('Vinculada: {0} · para sempre', login)
  } else if (tw && tw.vinculado) {
    estado.textContent = T('Vinculada · para sempre')
  } else if (conta.twitchLogin) {
    estado.textContent = T('Twitch conectada: {0}', conta.twitchLogin)
  } else {
    estado.textContent = T('Sem dados da Twitch no jogo.')
  }
  box.appendChild(estado)

  const ativos = []
  if (tw && tw.bonus) {
    for (const [chave, nome] of BONUS_TWITCH) {
      const resta = restanteTwitch(tw.bonus[chave])
      if (resta) ativos.push('+' + pct + '% ' + T(nome) + ' (' + resta + ')')
    }
  }
  if (!ativos.length && tw) {
    const resta = restanteTwitch(tw.bonusFim)
    if (resta) ativos.push('+' + pct + '% (' + resta + ')')
  }
  const bonus = document.createElement('p')
  bonus.className = 'tw-linha ' + (ativos.length ? 'tw-bonus' : 'tw-dim')
  if (ativos.length) {
    bonus.textContent = T('Bônus ativo: {0}', ativos.join(' · '))
  } else if (situacao === 'ao-vivo' || situacao === 'ativo') {
    bonus.textContent = T('Sem bônus ativo. Resgate pontos do canal na live oficial.')
  } else if (situacao === 'vinculado') {
    bonus.textContent = T('Sem bônus ativo. Assista à live oficial e resgate os pontos do canal.')
  } else {
    bonus.textContent = T('Resgates valem +{0}% por 1 hora e as horas se somam.', pct)
  }
  box.appendChild(bonus)

  const canais = (appState.twitchCanais && appState.twitchCanais[conta.id]) || (tw && tw.canais) || []
  if (autoPrincipal) {
    const abertas = Array.isArray(conta.twitchLives) ? conta.twitchLives : []
    const linhaAuto = document.createElement('p')
    linhaAuto.className = 'tw-linha ' + (abertas.length ? 'tw-bonus' : 'tw-dim')
    linhaAuto.textContent = abertas.length
      ? T('Lives automáticas abertas: {0}', abertas.join(', '))
      : T(
          'Lives automáticas ligadas. Abra o painel "Bônus Twitch" no jogo para o app ler os canais oficiais.',
        )
    box.appendChild(linhaAuto)
  } else if (canais.length) {
    const select = document.createElement('select')
    select.className = 'tw-canal'
    select.title = T('Canal oficial que o app assiste escondido e no mudo')
    const auto = document.createElement('option')
    auto.value = ''
    auto.textContent = T('Automático (ao vivo com pontos)')
    select.appendChild(auto)
    for (const canal of canais) {
      const opt = document.createElement('option')
      opt.value = canal.login
      const marcas = []
      if (canal.aoVivo) marcas.push(T('ao vivo'))
      if (canal.pontosAtivos) marcas.push(T('pontos ativos'))
      opt.textContent = (canal.nome || canal.login) + (marcas.length ? ' · ' + marcas.join(' · ') : '')
      select.appendChild(opt)
    }
    select.value = conta.twitchCanal || ''
    select.addEventListener('click', (event) => event.stopPropagation())
    select.addEventListener('change', () => api.setTwitch(conta.id, { canal: select.value }))
    box.appendChild(select)
  } else {
    const nota = document.createElement('p')
    nota.className = 'tw-linha tw-dim'
    nota.textContent = T('Abra o painel "Bônus Twitch" no jogo para o app ler os canais oficiais.')
    box.appendChild(nota)
  }

  const acoes = document.createElement('div')
  acoes.className = 'tw-acoes'
  const entrar = botao(T('Entrar na Twitch'), T('Abrir a Twitch nesta conta para fazer login'), () =>
    api.loginTwitch(conta.id),
  )
  if (autoPrincipal) {
    // As lives abertas e fechadas ficam com o modo automatico.
  } else if (conta.twitchOn) {
    acoes.appendChild(
      botao(T('Parar de assistir'), T('Fecha o canal oficial escondido desta conta.'), () =>
        api.setTwitch(conta.id, { on: false }),
      ),
    )
  } else {
    const assistir = botao(
      T('Assistir escondido'),
      conta.twitchLogin
        ? T('Abre o canal oficial atrás do jogo, no mudo, para ganhar pontos do canal. Mantenha a janela do app aberta.')
        : T('Entre na Twitch nesta conta antes de assistir escondido.'),
      () => api.setTwitch(conta.id, { on: true }),
    )
    if (!conta.twitchLogin) assistir.disabled = true
    acoes.appendChild(assistir)
  }
  if (!conta.twitchLogin) acoes.appendChild(entrar)
  if (!conta.twitchLogin) {
    const notaLogin = document.createElement('p')
    notaLogin.className = 'tw-linha tw-dim'
    notaLogin.textContent = T('Cada conta tem sua própria sessão da Twitch. Entre na Twitch para liberar o canal escondido.')
    box.appendChild(notaLogin)
  }
  box.appendChild(acoes)

  const conflito = (appState.twitchConflitos || []).find((c) => c.ids.includes(conta.id))
  if (conflito) {
    const aviso = document.createElement('div')
    aviso.className = 'tw-aviso'
    aviso.textContent =
      '⚠ ' +
      T(
        'A Twitch "{0}" também está em: {1}.',
        conflito.login,
        conflito.rotulos.filter((r) => r !== conta.rotulo).join(', '),
      )
    box.appendChild(aviso)
  }
  if (tw && tw.login && conta.twitchLogin && tw.login !== conta.twitchLogin) {
    const aviso = document.createElement('div')
    aviso.className = 'tw-aviso'
    aviso.textContent =
      '⚠ ' + T('A Twitch conectada ({0}) é diferente da vinculada no jogo ({1}).', conta.twitchLogin, tw.login)
    box.appendChild(aviso)
  }

  return box
}

// Bloco de lives do Poke Idle World no cartao: entradas na Twitch e na Kick
// (uma vez por conta) e o estado das lives abertas pelo modo automatico.
// Os botoes de login ficam so na conta principal e somem quando a sessao ja
// existe; nesse caso o cartao mostra que a rede esta conectada.
function blocoLivesWorld(conta) {
  // O aviso de lives so aparece nas contas principais, e sem texto de aviso:
  // ficam apenas os botoes de login e os selos de sessao conectada.
  const contasMundo = (appState.contas || []).filter((c) => c.jogoId === 'pokeidle-world')
  const principalId =
    appState.mainWorldId || (contasMundo[0] && contasMundo[0].id) || ''
  if (conta.id !== principalId) return null

  const box = document.createElement('div')
  box.className = 'tw-box'
  const logins = conta.loginsWorld || { twitch: false, kick: false }

  const redes = document.createElement('div')
  redes.className = 'tw-redes'
  const acoes = document.createElement('div')
  acoes.className = 'tw-acoes'
  const chipConectado = (rotulo, titulo) => {
    const chip = document.createElement('span')
    chip.className = 'tw-conectado-chip'
    chip.textContent = '✓ ' + T(rotulo)
    chip.title = T(titulo)
    redes.appendChild(chip)
  }
  if (logins.twitch) {
    chipConectado('Twitch conectada', 'Sessão da Twitch salva neste computador.')
  } else {
    acoes.append(
      botao(T('Entrar na Twitch'), T('Abrir a Twitch nesta conta para fazer login'), () =>
        api.loginLiveWorld(conta.id, 'twitch'),
      ),
    )
  }
  if (logins.kick) {
    chipConectado('Kick conectada', 'Sessão da Kick salva neste computador.')
  } else {
    acoes.append(
      botao(T('Entrar na Kick'), T('Abrir a Kick nesta conta para fazer login'), () =>
        api.loginLiveWorld(conta.id, 'kick'),
      ),
    )
  }
  if (redes.childElementCount) box.appendChild(redes)
  if (acoes.childElementCount) box.appendChild(acoes)
  if (!box.childElementCount) return null
  return box
}

// Bonus que o jogo manda pelo WebSocket: o cast e os outros bonus ativos.
function blocoBoosts(conta) {
  if (!conta.boostsVistos) return null
  const lista = (Array.isArray(conta.boosts) ? conta.boosts : []).filter(
    (b) => b && typeof b.key === 'string' && Number(b.pct) > 0,
  )
  const box = document.createElement('div')
  box.className = 'card-boosts'
  const cast = lista.find((b) => b.key === 'cast')
  const castEl = document.createElement('span')
  castEl.className = cast ? 'boost-chip' : 'boost-off'
  castEl.textContent = cast ? '📡 ' + T('Cast ativo: +{0}%', num(cast.pct)) : '📡 ' + T('Cast desligado')
  box.append(castEl)
  for (const b of lista) {
    if (b.key === 'cast') continue
    const chip = document.createElement('span')
    chip.className = 'boost-chip boost-' + b.key
    const nome = T(BOOST_NOMES[b.key] || b.key)
    chip.textContent = (BOOST_ICONES[b.key] || '✨') + ' ' + nome + ' ' + num(b.pct) + '%'
    box.append(chip)
  }
  return box
}

const INTERVALO_PARCEIRO_MS = 60_000
let parceirosChave = ''
let parceirosAtuais = []
let parceiroIndice = 0
let parceiroTimer = null

function agendarTrocaParceiro() {
  if (parceiroTimer) clearTimeout(parceiroTimer)
  parceiroTimer = null
  if (parceirosAtuais.length < 2) return
  parceiroTimer = setTimeout(() => {
    parceiroTimer = null
    parceiroIndice = (parceiroIndice + 1) % parceirosAtuais.length
    mostrarParceiro(true)
    agendarTrocaParceiro()
  }, INTERVALO_PARCEIRO_MS)
}

function mostrarParceiro(animar) {
  if (!barraParceiro) return
  const p = parceirosAtuais[parceiroIndice]
  if (!p) {
    if (parceiroArea) parceiroArea.hidden = true
    return
  }
  if (parceiroArea) parceiroArea.hidden = false
  barraParceiro.setAttribute('aria-label', T('Parceiro') + ': ' + p.nome)
  if (parceiroSelo) parceiroSelo.textContent = T('Parceiro')
  if (parceiroGrupo) {
    parceiroGrupo.textContent = p.grupo || ''
    parceiroGrupo.hidden = !p.grupo
  }
  if (parceiroNome) parceiroNome.textContent = p.nome
  if (parceiroTexto) {
    parceiroTexto.textContent = p.texto || ''
    parceiroTexto.hidden = !p.texto
    parceiroTexto.title = T('Abrir {0} em uma nova janela do navegador', p.nome)
    parceiroTexto.dataset.link = p.link
  }
  if (parceiroVisitar) {
    parceiroVisitar.textContent = T('Conhecer oferta')
    parceiroVisitar.title = T('Abrir {0} em uma nova janela do navegador', p.nome)
    parceiroVisitar.dataset.link = p.link
  }
  if (animar) {
    barraParceiro.classList.remove('trocando')
    void barraParceiro.offsetWidth
    barraParceiro.classList.add('trocando')
  }
}

function renderParceiros() {
  if (!barraParceiro) return
  const lista = (Array.isArray(appState.parceiros) ? appState.parceiros : []).filter(
    (p) => p && p.nome && p.link,
  )
  const idioma = window.IDLE_I18N && window.IDLE_I18N.idioma ? window.IDLE_I18N.idioma() : 'pt'
  const chave = JSON.stringify(lista) + '|' + idioma
  if (chave === parceirosChave) return
  parceirosChave = chave
  const linkAtual = parceirosAtuais[parceiroIndice] && parceirosAtuais[parceiroIndice].link
  parceirosAtuais = lista
  if (!lista.length) {
    if (parceiroTimer) clearTimeout(parceiroTimer)
    parceiroTimer = null
    if (parceiroArea) parceiroArea.hidden = true
    return
  }
  const atual = linkAtual ? lista.findIndex((p) => p.link === linkAtual) : 0
  parceiroIndice = atual >= 0 ? atual : 0
  mostrarParceiro(false)
  agendarTrocaParceiro()
}

// Apoio via compartilhamento de banda (Mellowtel): switch na barra superior.
function pintarApoio(info) {
  const disponivel = Boolean(info && info.available)
  const ligado = Boolean(info && info.optIn)
  for (const caixa of [apoioToggle, apoioConfigToggle]) {
    if (!caixa) continue
    caixa.disabled = !disponivel
    caixa.checked = ligado
  }
  if (apoioSwitch) {
    apoioSwitch.title = T(
      disponivel
        ? 'Ativar ou desativar o apoio via compartilhamento de banda'
        : 'Apoio indisponível neste momento',
    )
  }
  if (apoioConfigSwitch) {
    apoioConfigSwitch.title = T(
      disponivel
        ? 'Ativar ou desativar o apoio via compartilhamento de banda'
        : 'Apoio indisponível neste momento',
    )
  }
  if (apoioGerenciar) apoioGerenciar.disabled = !disponivel
}

function atualizarApoio() {
  if (!apoioToggle || typeof api.mellowtelStatus !== 'function') return
  api.mellowtelStatus().then(pintarApoio).catch(() => pintarApoio(null))
}

let apoioPopFixado = false
function fecharPopApoio() {
  apoioPopFixado = false
  if (apoioPop) apoioPop.hidden = true
  if (apoioMais) apoioMais.setAttribute('aria-expanded', 'false')
  if (typeof api.setOverlay === 'function') api.setOverlay(false)
}

function ligarApoio() {
  const alternar = async (caixa) => {
    if (!caixa) return
    for (const item of [apoioToggle, apoioConfigToggle]) {
      if (item) item.disabled = true
    }
    const result = await api.toggleSupport().catch(() => null)
    if (!result || result.ok === false) {
      adicionarAviso((result && result.error) || 'Não consegui mudar o apoio.')
      atualizarApoio()
      return
    }
    const optIn = Boolean(result.optIn)
    caixa.checked = optIn
    adicionarAviso(optIn ? 'Apoio ativado.' : 'Apoio desativado.')
    atualizarApoio()
  }
  for (const caixa of [apoioToggle, apoioConfigToggle]) {
    if (!caixa) continue
    caixa.addEventListener('change', () => void alternar(caixa))
  }
  if (typeof api.mellowtelStatus === 'function') {
    if (api.gerenciarApoio && apoioGerenciar) {
      apoioGerenciar.addEventListener('click', async () => {
        apoioGerenciar.disabled = true
        const antes = Boolean(apoioToggle && apoioToggle.checked)
        const result = await api.gerenciarApoio().catch(() => null)
        if (!result || result.ok === false) {
          adicionarAviso((result && result.error) || 'Não consegui abrir os ajustes do apoio.')
        } else {
          const agora = Boolean(result.optIn)
          if (agora !== antes) adicionarAviso(agora ? 'Apoio ativado.' : 'Apoio desativado.')
        }
        atualizarApoio()
      })
    }
    atualizarApoio()
  }
  for (const link of document.querySelectorAll('.apoio-link')) {
    link.addEventListener('click', (evento) => {
      evento.preventDefault()
      const url = link.dataset.url
      if (url && typeof api.abrirExterno === 'function') api.abrirExterno(url)
    })
  }
  if (!apoioMaisWrap || !apoioMais || !apoioPop) return
  const mostrar = () => {
    apoioPop.hidden = false
    apoioMais.setAttribute('aria-expanded', 'true')
    if (typeof api.setOverlay === 'function') api.setOverlay(true)
  }
  const esconder = () => {
    if (apoioPopFixado) return
    apoioPop.hidden = true
    apoioMais.setAttribute('aria-expanded', 'false')
    if (typeof api.setOverlay === 'function') api.setOverlay(false)
  }
  apoioMaisWrap.addEventListener('mouseenter', mostrar)
  apoioMaisWrap.addEventListener('mouseleave', esconder)
  apoioMaisWrap.addEventListener('focusin', mostrar)
  apoioMaisWrap.addEventListener('focusout', esconder)
  apoioMais.addEventListener('click', (evento) => {
    evento.stopPropagation()
    if (!apoioPop.hidden && apoioPopFixado) {
      fecharPopApoio()
      return
    }
    apoioPopFixado = true
    mostrar()
  })
  document.addEventListener('click', (evento) => {
    if (apoioPopFixado && !apoioMaisWrap.contains(evento.target)) fecharPopApoio()
  })
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !apoioPop.hidden) fecharPopApoio()
  })
}

