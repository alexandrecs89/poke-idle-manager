// ---------- tema ----------

function temaSalvo() {
  try {
    const salvo = localStorage.getItem(TEMA_CHAVE)
    // O antigo Game Boy Color virou Prompt; o novo Game Boy Color usa outra chave.
    if (salvo === 'gbc' && localStorage.getItem(TEMA_VERSAO_CHAVE) !== '2') {
      localStorage.setItem(TEMA_CHAVE, 'prompt')
      localStorage.setItem(TEMA_VERSAO_CHAVE, '2')
      return 'prompt'
    }
    return TEMAS.includes(salvo) ? salvo : 'escuro'
  } catch {
    return 'escuro'
  }
}

function aplicarTema(tema) {
  const escolhido = TEMAS.includes(tema) ? tema : 'escuro'
  document.documentElement.dataset.tema = escolhido
  if (seletorTema) seletorTema.value = escolhido
}

function trocarTema(tema) {
  aplicarTema(tema)
  try {
    localStorage.setItem(TEMA_CHAVE, document.documentElement.dataset.tema)
    localStorage.setItem(TEMA_VERSAO_CHAVE, '2')
  } catch {
    // sem armazenamento: vale so nesta sessao
  }
  informarPerfilUso()
}

// ---------- atualizacao automatica ----------

function renderAtualizacao() {
  if (!atualizacaoBox) return
  const st = atualizacaoEstado || { fase: 'ociosa' }
  atualizacaoBox.hidden = st.fase === 'ociosa'
  atualizacaoBox.classList.toggle('pronto', st.fase === 'pronto')
  atualizacaoBox.classList.toggle('erro', st.fase === 'erro')
  if (atualizacaoBox.hidden) return
  const versao = st.versao || ''
  if (st.fase === 'disponivel') {
    atualizacaoTexto.textContent = T('Versão {0} disponível.', versao)
    atualizacaoAcao.textContent = T('Atualizar agora')
    atualizacaoAcao.disabled = false
  } else if (st.fase === 'baixando') {
    const pct = Math.max(0, Math.min(100, Number(st.percentual) || 0))
    atualizacaoTexto.textContent = pct > 0
      ? T('Baixando atualização... {0}%', pct)
      : T('Baixando atualização...')
    atualizacaoAcao.textContent = T('Baixando...')
    atualizacaoAcao.disabled = true
  } else if (st.fase === 'pronto') {
    atualizacaoTexto.textContent = T(
      'Versão {0} pronta. Reinicie para carregar a nova versão.',
      versao,
    )
    atualizacaoAcao.textContent = T('Reiniciar e atualizar')
    atualizacaoAcao.disabled = false
  } else if (st.fase === 'instalando') {
    atualizacaoTexto.textContent = T('Reiniciando para atualizar...')
    atualizacaoAcao.textContent = T('Reiniciando...')
    atualizacaoAcao.disabled = true
  } else if (st.fase === 'erro') {
    atualizacaoTexto.textContent = T('Falha na atualização: {0}', st.erro || '')
    atualizacaoAcao.textContent = T('Tentar novamente')
    atualizacaoAcao.disabled = false
  }
}

function aplicarEstadoAtualizacao(novo) {
  if (!novo || typeof novo !== 'object') return
  atualizacaoEstado = novo
  renderAtualizacao()
}

async function verificarAtualizacaoApp(manual) {
  let ultima = 0
  try {
    ultima = Number(localStorage.getItem(ATUALIZACAO_CHECK_KEY) || 0)
  } catch {
    // Sem armazenamento: verifica sempre.
  }
  if (!manual && Date.now() - ultima < 24 * 60 * 60_000) return
  const r = await api.verificarAtualizacao()
  try {
    if (r && r.ok) localStorage.setItem(ATUALIZACAO_CHECK_KEY, String(Date.now()))
  } catch {
    // Sem armazenamento: segue sem salvar o horario.
  }
  if (!r || !r.ok) {
    if (manual) {
      adicionarAviso(
        T('Não foi possível verificar a atualização: {0}', r && r.erro ? r.erro : ''),
      )
    }
    return
  }
  if (manual) {
    if (r.disponivel) adicionarAviso(T('Versão {0} disponível.', r.versao))
    else adicionarAviso(T('Você está na versão mais recente.'))
  }
}

function ligarAtualizacao() {
  api.onAtualizacao((novo) => aplicarEstadoAtualizacao(novo))
  if (atualizacaoAcao) {
    atualizacaoAcao.addEventListener('click', async () => {
      const st = atualizacaoEstado || {}
      if (st.fase === 'disponivel' || st.fase === 'erro') {
        const r = await api.baixarAtualizacao()
        if (!r || !r.ok) {
          adicionarAviso(T('Falha na atualização: {0}', (r && r.erro) || ''))
        }
      } else if (st.fase === 'pronto') {
        atualizacaoAcao.disabled = true
        const r = await api.instalarAtualizacao()
        if (!r || !r.ok) {
          atualizacaoAcao.disabled = false
          renderAtualizacao()
          adicionarAviso(T('Não foi possível iniciar a atualização.'))
        }
      }
    })
  }
  if (verificarAtualizacaoBtn) {
    verificarAtualizacaoBtn.addEventListener('click', () => void verificarAtualizacaoApp(true))
  }
}

// ---------- dados: CSV e backup ----------

function ligarDados() {
  const botaoHistorico = el('export-history')
  if (botaoHistorico) {
    botaoHistorico.addEventListener('click', async () => {
      const r = await api.exportarHistorico()
      if (r && r.ok) adicionarAviso('Histórico salvo: {0} linha(s).', r.linhas)
      else if (r && r.erro) adicionarAviso('Falha ao salvar: {0}', r.erro)
    })
  }
  const botaoExportar = el('backup-export')
  if (botaoExportar) {
    botaoExportar.addEventListener('click', async () => {
      const r = await api.exportarBackup()
      if (r && r.ok) adicionarAviso('Backup salvo: {0}', r.file)
      else if (r && r.erro) adicionarAviso('Falha no backup: {0}', r.erro)
    })
  }
  const botaoImportar = el('backup-import')
  if (botaoImportar) {
    botaoImportar.addEventListener('click', async () => {
      if (!window.confirm(T('Importar backup substitui as contas e ajustes atuais. Continuar?'))) return
      const r = await api.importarBackup()
      if (r && r.ok) {
        adicionarAviso('Backup importado.')
        appState = await api.getEstado()
        render()
      } else if (r && r.erro) {
        adicionarAviso('Falha na importação: {0}', BACKUP_ERROS[r.erro] ? T(BACKUP_ERROS[r.erro]) : r.erro)
      }
    })
  }
}

async function iniciar() {
  aplicarTema(temaSalvo())
  if (seletorTema) seletorTema.addEventListener('change', () => trocarTema(seletorTema.value))

  for (const b of document.querySelectorAll('.layouts button[data-layout]')) {
    b.addEventListener('click', () => api.setLayout(b.dataset.layout))
  }
  for (const b of document.querySelectorAll('button[data-layout-live]')) {
    b.addEventListener('click', () => api.setLayoutLives(b.dataset.layoutLive))
  }
  if (minimizarMenu) minimizarMenu.addEventListener('click', () => api.setMenuMinimizado(true))
  if (restaurarMenu) restaurarMenu.addEventListener('click', () => api.setMenuMinimizado(false))
  if (liveAnterior) liveAnterior.addEventListener('click', () => focarLivePorIndice(-1))
  if (liveProxima) liveProxima.addEventListener('click', () => focarLivePorIndice(1))
  if (seletorPainel) seletorPainel.addEventListener('change', () => api.setPainelPos(seletorPainel.value))
  if (compactoCb) compactoCb.addEventListener('change', () => api.setCompacto(compactoCb.checked))
  addConta.addEventListener('click', aoMudar)
  el('reload-all').addEventListener('click', () => api.recarregarTudo())
  const ligarAlerta = (chave, input, checkbox, padrao) => {
    if (input) {
      input.addEventListener('change', () => api.setAlertas({ [chave]: converterLimite(input) }))
    }
    if (checkbox && input) {
      checkbox.addEventListener('change', () => {
        const patch = { [chave + 'Ativo']: checkbox.checked }
        if (checkbox.checked && converterLimite(input) <= 0) {
          input.value = String(padrao)
          patch[chave] = padrao
        }
        api.setAlertas(patch)
      })
    }
  }
  ligarAlerta('pocoes', alertaPocoes, alertaPocoesAtivo, 20)
  ligarAlerta('bolas', alertaBolas, alertaBolasAtivo, 10)
  ligarAlerta('revives', alertaRevives, alertaRevivesAtivo, 5)
  for (const [controle, chave] of [
    [alertaTipoPainel, 'painel'],
    [alertaTipoAvisos, 'avisos'],
    [alertaTipoSom, 'som'],
  ]) {
    if (controle) {
      controle.addEventListener('change', () => api.setAlertas({ [chave]: controle.checked }))
    }
  }
  if (autoLivesToggle) {
    autoLivesToggle.addEventListener('click', () => {
      autoLivesAberto = !autoLivesAberto
      try {
        localStorage.setItem(AUTO_LIVES_ABERTO_CHAVE, autoLivesAberto ? '1' : '0')
      } catch {
        // sem armazenamento: vale so nesta sessao
      }
      aplicarAutoLivesAberto()
    })
  }
  if (alertasToggle) {
    alertasToggle.addEventListener('click', () => {
      alertasAberto = !alertasAberto
      try {
        localStorage.setItem(ALERTAS_ABERTO_CHAVE, alertasAberto ? '1' : '0')
      } catch {
        // sem armazenamento: vale so nesta sessao
      }
      aplicarAlertasAberto()
    })
  }
  if (alertaTiposBtn && alertaTiposMenu) {
    alertaTiposBtn.addEventListener('click', (evento) => {
      evento.stopPropagation()
      const abrir = alertaTiposMenu.hidden
      alertaTiposMenu.hidden = !abrir
      alertaTiposBtn.setAttribute('aria-expanded', abrir ? 'true' : 'false')
      if (abrir) {
        // Se nao couber abaixo do botao, abre para cima para mostrar as 3 opcoes.
        alertaTiposMenu.classList.remove('para-cima')
        const botaoRect = alertaTiposBtn.getBoundingClientRect()
        const menuAltura = alertaTiposMenu.offsetHeight
        if (window.innerHeight - botaoRect.bottom < menuAltura + 12) {
          alertaTiposMenu.classList.add('para-cima')
        }
        const primeiro = alertaTiposMenu.querySelector('input')
        if (primeiro) primeiro.focus()
      } else {
        alertaTiposMenu.classList.remove('para-cima')
      }
    })
    document.addEventListener('click', (evento) => {
      if (alertaTiposMenu.hidden) return
      if (alertaTiposBtn.contains(evento.target) || alertaTiposMenu.contains(evento.target)) return
      alertaTiposMenu.hidden = true
      alertaTiposBtn.setAttribute('aria-expanded', 'false')
    })
    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || alertaTiposMenu.hidden) return
      alertaTiposMenu.hidden = true
      alertaTiposBtn.setAttribute('aria-expanded', 'false')
      alertaTiposBtn.focus()
    })
  }
  if (limparAvisosBtn) {
    limparAvisosBtn.addEventListener('click', () => {
      avisoLista.length = 0
      renderAvisos()
    })
  }
  ligarApoio()
  el('manter-ativo').addEventListener('change', (event) => api.setManterAtivo(event.target.checked))
  if (autoLivesCb) autoLivesCb.addEventListener('change', () => api.setAutoLives(autoLivesCb.checked))
  if (autoLivesMain)
    autoLivesMain.addEventListener('change', () => api.setMainAccount(autoLivesMain.value))
  if (livesMaximoEl)
    livesMaximoEl.addEventListener('change', () => api.setLivesMaximo(Number(livesMaximoEl.value)))
  if (memoriaGpuLimiteEl)
    memoriaGpuLimiteEl.addEventListener('change', () =>
      api.setMemoriaGpuLimite(Number(memoriaGpuLimiteEl.value)),
    )
  if (memoriaContaLimiteEl)
    memoriaContaLimiteEl.addEventListener('change', () =>
      api.setMemoriaContaLimite(Number(memoriaContaLimiteEl.value)),
    )
  if (discordWebhookEl)
    discordWebhookEl.addEventListener('change', () =>
      api.setDiscordWebhook(discordWebhookEl.value.trim()),
    )
  if (modoTransmissaoCb)
    modoTransmissaoCb.addEventListener('change', () =>
      api.setModoTransmissao(modoTransmissaoCb.checked),
    )
  if (abrirComWindowsCb)
    abrirComWindowsCb.addEventListener('change', () =>
      api.setAbrirComWindows(abrirComWindowsCb.checked),
    )
  if (resumoFechar) resumoFechar.addEventListener('click', () => api.limparResumo())
  if (resumoDiarioFechar)
    resumoDiarioFechar.addEventListener('click', () => api.limparResumoDiario())
  if (verLivesBtn)
    verLivesBtn.addEventListener('click', () => api.setVerLives(!(appState && appState.vendoLives)))
  el('sair').addEventListener('click', () => api.sair())
  if (discordBanner) {
    discordBanner.addEventListener('click', () => api.abrirLink('https://discord.gg/wRPk4fh2h'))
  }
  // O banner do Discord tem a mesma largura e altura da area do apoio.
  if (discordBanner && apoioBox) {
    const ajustarDiscord = () => {
      const r = apoioBox.getBoundingClientRect()
      if (r.width > 0) discordBanner.style.width = Math.round(r.width) + 'px'
      if (r.height > 0) discordBanner.style.height = Math.round(r.height) + 'px'
    }
    new ResizeObserver(ajustarDiscord).observe(apoioBox)
    window.addEventListener('resize', ajustarDiscord)
    ajustarDiscord()
  }
  if (parceiroVisitar) {
    parceiroVisitar.addEventListener('click', () => {
      const link = parceiroVisitar.dataset.link
      if (link) api.abrirLink(link)
    })
  }
  if (parceiroTexto) {
    const abrirAnuncio = () => {
      const link = parceiroTexto.dataset.link
      if (link) api.abrirLink(link)
    }
    parceiroTexto.addEventListener('click', abrirAnuncio)
    parceiroTexto.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Enter' && evento.key !== ' ') return
      evento.preventDefault()
      abrirAnuncio()
    })
  }
  ligarDados()
  ligarAtualizacao()

  if (window.IDLE_I18N) {
    window.IDLE_I18N.onChange(() => {
      render()
      informarPerfilUso()
      if (typeof guiaAtualizar === 'function') guiaAtualizar()
    })
  }

  api.onEstado((novo) => {
    appState = novo
    render()
  })
  api.onAviso((mensagem) => adicionarAviso(mensagem))
  api.onAlertaSom(() => tocarAlertaSom())
  api.onHistorico((pontos) => {
    historico = Array.isArray(pontos) ? pontos : []
    historicoRev += 1
    render()
  })

  const palco = el('palco')
  new ResizeObserver(medirPalco).observe(palco)
  window.addEventListener('resize', medirPalco)
  medirPalco()

  try {
    const pontos = await api.getHistorico()
    if (Array.isArray(pontos)) historico = pontos
  } catch {
    // sem historico: o grafico fica vazio ate a proxima amostra
  }
  appState = await api.getEstado()
  render()
  informarPerfilUso()
  if (typeof guiaInicial === 'function') guiaInicial()
  try {
    const st = await api.estadoAtualizacao()
    if (st) aplicarEstadoAtualizacao(st)
  } catch {
    // Sem estado de atualizacao salvo: segue para a verificacao normal.
  }
  void verificarAtualizacaoApp(false)
  setInterval(() => void verificarAtualizacaoApp(false), 60 * 60_000)
}

void iniciar()
