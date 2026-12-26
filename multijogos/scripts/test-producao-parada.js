// Prova das funcoes puras do aviso de producao parada: quando ouro/h e XP/h
// ficam zerados ou abaixo do limiar da media recente, o tempo minimo e o
// texto do painel e do Discord.
const path = require('node:path')
const {
  avaliarProducao,
  textoProducaoParada,
  LIMIAR_PRODUCAO_BAIXA,
} = require(path.resolve(__dirname, '..', 'dist', 'producaoParada.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

const agora = 1_000_000
const base = {
  agora,
  desde: 0,
  ouroHora: 1000,
  xpHora: 500,
  mediaOuroHora: 1000,
  mediaXpHora: 500,
  limiteMs: 300_000,
}

// ---------- condicao normal ----------
let d = avaliarProducao(base)
conferir('producao normal nao esta baixa', d.baixa === false && d.desde === 0 && d.avisar === false)
conferir('limiar padrao e 20% da media', LIMIAR_PRODUCAO_BAIXA === 0.2)
d = avaliarProducao({ ...base, ouroHora: 200, xpHora: 100 })
conferir('no limiar de 20% ainda nao esta baixa', d.baixa === false)
d = avaliarProducao({ ...base, ouroHora: 199, xpHora: 99 })
conferir('abaixo de 20% da media fica baixa', d.baixa === true && d.avisar === false && d.desde === agora)

// ---------- zerado e tempo minimo ----------
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: 0 })
conferir('zerado marca o inicio da producao baixa', d.baixa === true && d.desde === agora && d.avisar === false)
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: 0, desde: agora - 299_999 })
conferir(
  'antes do tempo minimo ainda nao avisa',
  d.baixa === true && d.desde === agora - 299_999 && d.avisar === false,
)
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: 0, desde: agora - 300_000 })
conferir(
  'no tempo minimo avisa e mantem o inicio',
  d.baixa === true && d.desde === agora - 300_000 && d.avisar === true,
)

// ---------- um canal normal segura o aviso ----------
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: 450, desde: agora - 600_000 })
conferir('ouro zerado com XP normal nao avisa', d.baixa === false && d.avisar === false)
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: null, desde: agora - 600_000 })
conferir('so o ouro medido e zerado avisa', d.baixa === true && d.avisar === true)

// ---------- conta nova e dados invalidos ----------
d = avaliarProducao({
  ...base,
  ouroHora: 0,
  xpHora: 0,
  mediaOuroHora: 0,
  mediaXpHora: null,
  desde: agora - 600_000,
})
conferir('conta sem media positiva nao avisa', d.baixa === false)
d = avaliarProducao({ ...base, ouroHora: null, xpHora: null, desde: agora - 600_000 })
conferir('sem leitura atual nao avisa', d.baixa === false)
d = avaliarProducao({ ...base, ouroHora: NaN, xpHora: NaN, desde: agora - 600_000 })
conferir('valor invalido nao conta como baixo', d.baixa === false)
d = avaliarProducao({ ...base, agora: NaN })
conferir('agora invalido nao avisa', d.baixa === false)
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: 0, desde: agora - 600_000, limiteMs: 0 })
conferir('limite zero nao avisa', d.baixa === true && d.avisar === false)
d = avaliarProducao({ ...base, ouroHora: 0, xpHora: 0, desde: agora + 50 })
conferir('desde no futuro recomeca agora', d.baixa === true && d.desde === agora && d.avisar === false)
d = avaliarProducao({
  ...base,
  ouroHora: 0,
  xpHora: 0,
  desde: agora - 300_000,
  limiar: 0.5,
})
conferir('limiar maior adianta a queda', d.baixa === true && d.avisar === true)

// ---------- texto do painel e do Discord ----------
const texto = textoProducaoParada(
  'Alpha',
  { ouroHora: 0, xpHora: 0, mediaOuroHora: 1000, mediaXpHora: 500 },
  5,
)
conferir(
  'texto traz nome, tempo, valores e medias',
  texto ===
    'Alpha: produção parada há 5 min: 0 ouro/h e 0 XP/h (média recente: 1.000 ouro/h e 500 XP/h).',
)
const um = textoProducaoParada('Beta', { ouroHora: 10, xpHora: null, mediaOuroHora: 1000, mediaXpHora: 500 }, 0.2)
conferir(
  'texto com um canal e tempo minimo de 1 min',
  um === 'Beta: produção parada há 1 min: 10 ouro/h (média recente: 1.000 ouro/h).',
)
conferir(
  'texto sem nome usa Conta',
  textoProducaoParada('', { ouroHora: 0, xpHora: 0, mediaOuroHora: 10, mediaXpHora: 10 }, 2).startsWith(
    'Conta: ',
  ),
)

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0
