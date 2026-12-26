// Prova das funcoes puras do resumo diario: contadores por conta, gatilho
// uma vez por dia depois da hora, ganhos medios das ultimas 24 h, leitura e
// gravacao do arquivo, historico de 7 dias sem nomes, comparacao e texto do
// Discord.
const path = require('node:path')
const {
  criarDiario,
  diaLocal,
  registrarEventoDiario,
  deveGerarDiario,
  ganhosMedios,
  concluirDiario,
  limparUltimoDiario,
  lerDiario,
  diarioParaSalvar,
  periodoResumo,
  numeroPt,
  textoResumoDiario,
  DIAS_HISTORICO_RESUMO,
  adicionarResumoHistorico,
  resumosParaPainel,
  mediasDoResumo,
  mediaDosAnteriores,
  compararHistorico,
} = require(path.resolve(__dirname, '..', 'dist', 'resumoDiario.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

// Horarios locais fixos para o teste nao depender do relogio da maquina.
const dia = (d, h, m = 0) => new Date(2026, 11, d, h, m, 0, 0).getTime()
const t26 = dia(26, 9)
const t27 = dia(27, 8)
const t27nove = dia(27, 9)
const t27dez = dia(27, 10)
const t28 = dia(28, 12)

// ---------- dia local ----------
conferir('dia local usa o dia do calendario', diaLocal(t26) === '2026-12-26' && diaLocal(t27) === '2026-12-27')
conferir('dia local completa mes e dia com zero', diaLocal(new Date(2026, 0, 5, 12).getTime()) === '2026-01-05')

// ---------- estado inicial ----------
const d = criarDiario(t26)
conferir('diario novo comeca com a janela aberta', d.desde === t26 && d.ultimoDia === '2026-12-26')
conferir('diario novo nao tem contadores nem resumo', d.contas.size === 0 && d.ultimo === null)

// ---------- contadores ----------
registrarEventoDiario(d, '', 'queda', t26)
conferir('evento sem id e ignorado', d.contas.size === 0)
registrarEventoDiario(d, 'a', 'queda', t26)
registrarEventoDiario(d, 'a', 'queda', t26)
registrarEventoDiario(d, 'a', 'volta', t26)
registrarEventoDiario(d, 'a', 'recarga', t26)
registrarEventoDiario(d, 'b', 'login', t26)
const a = d.contas.get('a')
const b = d.contas.get('b')
conferir('conta a soma dois eventos do mesmo tipo', a && a.queda === 2 && a.volta === 1 && a.recarga === 1)
conferir('conta b conta um login', b && b.login === 1 && b.queda === 0)
conferir('eventos contam mesmo fora de ausencia', d.contas.size === 2)
conferir('contar evento nao muda a janela', d.desde === t26 && d.ultimoDia === '2026-12-26')

// ---------- gatilho diario ----------
const g = criarDiario(t26)
conferir('nao gera no mesmo dia', deveGerarDiario(g, dia(26, 23), 9) === false)
conferir('nao gera antes da hora no dia seguinte', deveGerarDiario(g, t27, 9) === false)
conferir('gera no dia seguinte na hora marcada', deveGerarDiario(g, t27nove, 9) === true)
conferir('gera depois da hora se o app abriu tarde', deveGerarDiario(g, t27dez, 9) === true)
conferir('hora 0 gera logo depois da meia-noite', deveGerarDiario(g, dia(27, 0), 0) === true)
conferir('hora invalida usa o padrao', deveGerarDiario(g, t27, NaN) === false && deveGerarDiario(g, t27nove, NaN) === true)

// ---------- ganhos medios ----------
const historico = [
  { t: t26 - 2 * 24 * 60 * 60 * 1000, id: 'a', xpPerHour: 999, goldPerHour: 999 },
  { t: t26, id: 'a', xpPerHour: 100, goldPerHour: 1000 },
  { t: t26 + 1000, id: 'a', xpPerHour: 300, goldPerHour: 3000 },
  { t: t26 + 2000, id: 'a', xpPerHour: null, goldPerHour: 2000 },
  { t: t26, id: 'b', xpPerHour: 50, goldPerHour: null },
  { t: t26, id: 'c', xpPerHour: 10, goldPerHour: 10 },
]
const ganhos = ganhosMedios(historico, ['a', 'b'], t26 + 3000)
conferir('ganho ignora amostra com mais de 24 h', ganhos.a.xpHora === 200 && ganhos.a.ouroHora === 2000)
conferir('ganho ignora valor nulo', ganhos.b.xpHora === 50 && ganhos.b.ouroHora === null)
conferir('ganho so traz as contas pedidas', !('c' in ganhos))
conferir('conta sem amostra fica nula', ganhosMedios([], ['z'], t26).z.xpHora === null)

// ---------- concluir resumo ----------
const historicoRecente = [
  { t: t27dez - 2 * 24 * 60 * 60 * 1000, id: 'a', xpPerHour: 999, goldPerHour: 999 },
  { t: t27dez - 1000, id: 'a', xpPerHour: 100, goldPerHour: 1000 },
  { t: t27dez - 500, id: 'a', xpPerHour: 300, goldPerHour: 3000 },
  { t: t27dez, id: 'a', xpPerHour: null, goldPerHour: 2000 },
]
const c = criarDiario(t26)
registrarEventoDiario(c, 'a', 'queda', t26)
registrarEventoDiario(c, 'a', 'volta', t26)
registrarEventoDiario(c, 'b', 'recarga', t26)
registrarEventoDiario(c, 'removida', 'queda', t26)
const resumo = concluirDiario(
  c,
  t27dez,
  [
    { id: 'a', nome: 'Alpha', semLogin: false },
    { id: 'b', nome: 'Beta', semLogin: true },
    { id: 'c', nome: 'Gama', semLogin: false },
  ],
  historicoRecente,
)
const la = resumo.contas.find((x) => x.id === 'a')
const lb = resumo.contas.find((x) => x.id === 'b')
conferir('resumo guarda o periodo', resumo.desde === t26 && resumo.ate === t27dez && resumo.ms === t27dez - t26)
conferir('resumo traz so contas com evento ou sem login', resumo.contas.length === 2 && !resumo.contas.some((x) => x.id === 'c'))
conferir('resumo ignora conta removida', !resumo.contas.some((x) => x.id === 'removida'))
conferir('linha da conta a tem os eventos e ganhos', la && la.nome === 'Alpha' && la.queda === 1 && la.volta === 1 && la.xpHora === 200 && la.ouroHora === 2000 && la.semLogin === false)
conferir('linha da conta b marca sem login', lb && lb.nome === 'Beta' && lb.recarga === 1 && lb.semLogin === true)
conferir('totais somam as linhas', resumo.totais.queda === 1 && resumo.totais.volta === 1 && resumo.totais.recarga === 1 && resumo.totais.login === 0 && resumo.totais.semLogin === 1)
conferir('concluir limpa contadores e abre janela nova', c.contas.size === 0 && c.desde === t27dez && c.ultimoDia === '2026-12-27')
conferir('ultimo resumo fica guardado', c.ultimo === resumo)
conferir('depois de concluir nao gera de novo no mesmo dia', deveGerarDiario(c, t27dez + 60_000, 9) === false)
conferir('relogio atrasado nao gera de novo', deveGerarDiario(c, dia(26, 15), 9) === false)
const vazio = concluirDiario(criarDiario(t26), t27dez, [{ id: 'a', nome: 'Alpha', semLogin: false }], [])
conferir('resumo sem eventos fica vazio', vazio.contas.length === 0 && vazio.totais.queda === 0 && vazio.totais.semLogin === 0)
limparUltimoDiario(c)
conferir('limpar apaga o ultimo resumo', c.ultimo === null)

// ---------- arquivo salvo ----------
const salvo = diarioParaSalvar(d)
const lido = lerDiario(JSON.parse(JSON.stringify(salvo)), t26)
conferir('ler devolve os contadores salvos', lido.desde === t26 && lido.ultimoDia === '2026-12-26' && lido.contas.get('a').queda === 2 && lido.contas.get('b').login === 1)
conferir('ler nao traz o resumo da memoria', lido.ultimo === null)
const lixo = lerDiario({ desde: 'x', ultimoDia: 'ontem', contas: [{ id: '', queda: 5 }, { id: 'ok', queda: -3, volta: '4', recarga: null }] }, t26)
conferir('ler descarta campos invalidos', lixo.desde === t26 && lixo.ultimoDia === '2026-12-26' && lixo.contas.size === 1 && lixo.contas.get('ok').queda === 0 && lixo.contas.get('ok').volta === 4 && lixo.contas.get('ok').recarga === 0)
conferir('ler arquivo ausente ou estranho cria diario novo', lerDiario(null, t26).desde === t26 && lerDiario([], t26).contas.size === 0)

// ---------- texto do Discord ----------
conferir('periodo: 24 h, horas e minutos', periodoResumo(24 * 60 * 60_000) === '24 h' && periodoResumo(3 * 60 * 60_000) === '3 h' && periodoResumo(5 * 60_000) === '5 min')
conferir('periodo invalido vira zero', periodoResumo(0) === '0 min' && periodoResumo(NaN) === '0 min')
conferir('numero com milhar', numeroPt(1234567) === '1.234.567' && numeroPt(-1500) === '-1.500' && numeroPt(42) === '42')
const texto = textoResumoDiario(resumo)
conferir('texto traz a data e o periodo', /Resumo diário — 27\/12\/2026 \(24 h\)/.test(texto))
conferir('texto traz os totais', /1 queda, 1 volta, 1 recarga, 1 conta sem login/.test(texto))
conferir('texto traz as contas e os ganhos', /Alpha: 1 queda, 1 volta, 2\.000 ouro\/h, 200 XP\/h/.test(texto) && /Beta: 1 recarga, sem login/.test(texto))
conferir('texto de resumo vazio avisa que nada aconteceu', /nada a registrar\. Nenhuma conta caiu, recarregou ou ficou sem login\.$/.test(textoResumoDiario(vazio)))
conferir('texto vira uma linha so', !/[\r\n]/.test(texto))

// ---------- historico de 7 dias ----------
conferir('historico novo comeca vazio', criarDiario(t26).historico.length === 0)
const semNome = JSON.stringify(c.historico)
conferir(
  'resumo guardado no historico nao tem nomes',
  c.historico.length === 1 &&
    !semNome.includes('Alpha') &&
    !semNome.includes('Beta') &&
    c.historico[0].contas.some((x) => x.id === 'a') &&
    c.historico[0].contas.find((x) => x.id === 'a').ouroHora === 2000,
)
conferir(
  'historico guarda totais e o dia do resumo',
  c.historico[0].dia === '2026-12-27' &&
    c.historico[0].totais.queda === 1 &&
    c.historico[0].totais.semLogin === 1 &&
    c.historico[0].ate === t27dez,
)
const salvoHist = diarioParaSalvar(c)
const lidoHist = lerDiario(JSON.parse(JSON.stringify(salvoHist)), t26)
conferir(
  'arquivo guarda e le o historico',
  salvoHist.historico.length === 1 &&
    lidoHist.historico.length === 1 &&
    lidoHist.historico[0].contas[0].ouroHora === 2000,
)
conferir(
  'arquivo antigo sem historico comeca vazio',
  lerDiario({ desde: t26, ultimoDia: '2026-12-26', contas: [] }, t26).historico.length === 0,
)

// Nove dias seguidos: guarda so os 7 mais recentes.
const h = criarDiario(t26)
const base9 = new Date(2026, 11, 10, 10).getTime()
for (let i = 0; i < 9; i += 1) {
  const diaMs = base9 + i * 24 * 60 * 60 * 1000
  registrarEventoDiario(h, 'a', 'queda', diaMs)
  concluirDiario(h, diaMs, [{ id: 'a', nome: 'Alpha', semLogin: false }], [
    { t: diaMs - 1000, id: 'a', xpPerHour: 100 + i, goldPerHour: 1000 + i },
  ])
}
conferir('historico guarda no maximo 7 dias', DIAS_HISTORICO_RESUMO === 7 && h.historico.length === 7)
conferir(
  'historico descarta os dias mais antigos',
  h.historico[0].dia === '2026-12-12' && h.historico[6].dia === '2026-12-18',
)
conferir('historico nao guarda nome de conta', !JSON.stringify(h.historico).includes('Alpha'))
const sub = adicionarResumoHistorico(h.historico, {
  ...h.historico[6],
  ate: h.historico[6].ate + 1,
  totais: { ...h.historico[6].totais, queda: 9 },
})
conferir(
  'mesmo dia substitui o registro anterior',
  sub.length === 7 &&
    sub.filter((r) => r.dia === '2026-12-18').length === 1 &&
    sub.find((r) => r.dia === '2026-12-18').totais.queda === 9,
)

// Painel: mais novo primeiro, sem contas nem IDs, com medias do dia.
const painel = resumosParaPainel(h.historico)
conferir(
  'painel mostra 7 dias do mais novo para o mais antigo',
  painel.length === 7 && painel[0].dia === '2026-12-18' && painel[6].dia === '2026-12-12',
)
conferir(
  'painel nao leva contas nem nomes',
  !('contas' in painel[0]) &&
    !JSON.stringify(painel).includes('Alpha') &&
    !JSON.stringify(painel).includes('"a"'),
)
conferir(
  'painel leva as medias do dia',
  painel[0].xpHora === 108 && painel[0].ouroHora === 1008 && painel[6].xpHora === 102 && painel[6].ouroHora === 1002,
)
conferir(
  'media do resumo ignora contas sem valor',
  mediasDoResumo({ contas: [{ ouroHora: 1000, xpHora: 500 }, { ouroHora: 600, xpHora: null }] }).ouroHora === 800 &&
    mediasDoResumo({ contas: [{ ouroHora: 1000, xpHora: 500 }, { ouroHora: 600, xpHora: null }] }).xpHora === 500 &&
    mediasDoResumo({ contas: [{ ouroHora: null, xpHora: null }] }).ouroHora === null,
)

// Leitura descarta nomes, registros invalidos e campos ruins do historico.
const lidoNome = lerDiario(
  {
    desde: t26,
    ultimoDia: '2026-12-26',
    contas: [],
    historico: [
      {
        dia: '2026-12-25',
        ate: t26,
        ms: 1000,
        totais: { queda: 2 },
        contas: [{ id: 'a', nome: 'Alpha', queda: 1, ouroHora: 500.4, xpHora: 'x' }],
      },
      { dia: 'invalido', ate: t26 },
      null,
    ],
  },
  t26,
)
conferir(
  'leitura ignora nomes e registros invalidos do historico',
  lidoNome.historico.length === 1 &&
    !JSON.stringify(lidoNome.historico).includes('Alpha') &&
    lidoNome.historico[0].contas[0].ouroHora === 500 &&
    lidoNome.historico[0].contas[0].xpHora === null &&
    lidoNome.historico[0].totais.queda === 2,
)

// ---------- comparacao ----------
const diaBase = new Date(2026, 11, 20, 10).getTime()
const umDia = 24 * 60 * 60 * 1000
const entrada = (n, queda, ouro, xp) => ({
  dia: diaLocal(diaBase + n * umDia),
  ate: diaBase + n * umDia,
  ms: umDia,
  totais: { queda, volta: 0, recarga: 0, login: 0, semLogin: 0 },
  contas: [{ id: 'a', queda, volta: 0, recarga: 0, login: 0, ouroHora: ouro, xpHora: xp, semLogin: false }],
})
const vazioComp = compararHistorico([])
conferir(
  'comparacao sem historico fica vazia',
  vazioComp.anteriorAte === null && vazioComp.vsDia === null && vazioComp.vsSemana === null,
)
const umComp = compararHistorico([entrada(0, 1, 1000, 500)])
conferir(
  'comparacao com um dia nao tem referencia',
  umComp.anteriorAte === null &&
    umComp.vsDia === null &&
    umComp.vsSemana === null &&
    mediaDosAnteriores([entrada(0, 1, 1000, 500)]) === null,
)
const tres = compararHistorico([entrada(0, 0, 100, 50), entrada(1, 2, 200, 100), entrada(2, 4, 400, 200)])
conferir(
  'comparacao com o dia anterior traz deltas e porcentagem',
  tres.anteriorAte === diaBase + umDia &&
    tres.vsDia.queda.valor === 4 &&
    tres.vsDia.queda.referencia === 2 &&
    tres.vsDia.queda.delta === 2 &&
    tres.vsDia.queda.pct === 100 &&
    tres.vsDia.volta.delta === 0 &&
    tres.vsDia.ouroHora.delta === 200 &&
    tres.vsDia.ouroHora.pct === 100 &&
    tres.vsDia.xpHora.delta === 100 &&
    tres.vsDia.xpHora.pct === 100,
)
conferir(
  'comparacao semanal usa a media dos dias anteriores',
  tres.vsSemana.queda.referencia === 1 &&
    tres.vsSemana.queda.delta === 3 &&
    tres.vsSemana.queda.pct === 300 &&
    tres.vsSemana.ouroHora.referencia === 150 &&
    tres.vsSemana.ouroHora.delta === 250 &&
    tres.vsSemana.ouroHora.pct === 167,
)
const semMedia = compararHistorico([entrada(0, 0, 0, null), entrada(1, 1, 100, null)])
conferir(
  'comparacao sem media positiva nao calcula porcentagem',
  semMedia.vsDia.ouroHora.delta === 100 &&
    semMedia.vsDia.ouroHora.pct === null &&
    semMedia.vsDia.xpHora === null,
)

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0
