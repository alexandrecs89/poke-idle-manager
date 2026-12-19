// Prova dos alertas de suprimentos: limites, checkboxes, tipos e som.
const path = require('node:path')
const {
  ALERTAS_PADRAO,
  estadoAlertasInicial,
  normalizarAlertas,
  avaliarAlertas,
} = require(path.resolve(__dirname, '..', 'dist', 'alertas.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

const padrao = normalizarAlertas(undefined)
conferir('padrao liga pocoes, bolas e revives', padrao.pocoesAtivo && padrao.bolasAtivo && padrao.revivesAtivo)
conferir('padrao liga painel, avisos e som', padrao.painel === true && padrao.avisos === true && padrao.som === true)
conferir('padrao usa os limites', padrao.pocoes === 20 && padrao.bolas === 10 && padrao.revives === 5)

const antigo = normalizarAlertas({ pocoes: 1000, bolas: 0, modo: 'notificacao' })
conferir('dados antigos: pocoes ativas', antigo.pocoesAtivo === true && antigo.pocoes === 1000)
conferir('dados antigos: bolas com limite 0 ficam inativas', antigo.bolasAtivo === false && antigo.bolas === 0)
conferir('dados antigos: revives entram no padrao', antigo.revivesAtivo === true && antigo.revives === 5)
conferir('dados antigos: modo notificacao liga avisos e desliga painel', antigo.avisos === true && antigo.painel === false)

const antigoPainel = normalizarAlertas({ modo: 'painel' })
conferir('dados antigos: modo painel liga painel e desliga avisos', antigoPainel.painel === true && antigoPainel.avisos === false)
const antigoAmbos = normalizarAlertas({ modo: 'ambos' })
conferir('dados antigos: modo ambos liga os dois', antigoAmbos.painel === true && antigoAmbos.avisos === true)

const tipos = normalizarAlertas({ painel: false, avisos: true, som: false })
conferir('tipos independentes: painel desligado, avisos ligado, som desligado', tipos.painel === false && tipos.avisos === true && tipos.som === false)
const tipos2 = normalizarAlertas({ painel: true, avisos: false, som: true, modo: 'painel' })
conferir('campos novos vencem o modo antigo', tipos2.painel === true && tipos2.avisos === false && tipos2.som === true)

const desligado = normalizarAlertas({ pocoes: 50, pocoesAtivo: false, bolas: 10, bolasAtivo: true, revives: 2, revivesAtivo: false, som: false })
conferir('respeita checkbox desligada', desligado.pocoesAtivo === false && desligado.revivesAtivo === false)
conferir('respeita som desligado', desligado.som === false)

const cfg = { ...ALERTAS_PADRAO, pocoes: 10, bolas: 5, revives: 2 }
let r = avaliarAlertas({ pocoes: 25, bolas: 20, revives: 10 }, cfg, estadoAlertasInicial())
conferir('acima do limite nao dispara', r.disparados.length === 0 && !r.estado.pocoes && !r.estado.bolas && !r.estado.revives)

r = avaliarAlertas({ pocoes: 10, bolas: 4, revives: 2 }, cfg, r.estado)
conferir(
  'no limite dispara os tres',
  r.disparados.length === 3 &&
    r.disparados.some((d) => d.chave === 'pocoes' && d.valor === 10 && d.limite === 10) &&
    r.disparados.some((d) => d.chave === 'bolas' && d.valor === 4 && d.limite === 5) &&
    r.disparados.some((d) => d.chave === 'revives' && d.valor === 2 && d.limite === 2),
)
conferir('estado fica alertando', r.estado.pocoes && r.estado.bolas && r.estado.revives)

r = avaliarAlertas({ pocoes: 8, bolas: 4, revives: 1 }, cfg, r.estado)
conferir('nao repete alerta enquanto continua baixo', r.disparados.length === 0 && r.estado.pocoes && r.estado.bolas && r.estado.revives)

r = avaliarAlertas({ pocoes: 15, bolas: 7, revives: 3 }, cfg, r.estado)
conferir('subir acima do limite limpa o alerta', !r.estado.pocoes && !r.estado.bolas && !r.estado.revives)

r = avaliarAlertas({ pocoes: 3, bolas: 1, revives: 0 }, cfg, r.estado)
conferir('dispara de novo depois de recuperar', r.disparados.length === 3)

const antes = { pocoes: true, bolas: false, revives: false }
r = avaliarAlertas({ pocoes: null, bolas: null, revives: null }, cfg, antes)
conferir('HUD sem valor mantem o estado', r.disparados.length === 0 && r.estado.pocoes === true && r.estado.bolas === false)

const parcial = { ...ALERTAS_PADRAO, pocoesAtivo: false, bolas: 5 }
r = avaliarAlertas({ pocoes: 1, bolas: 4, revives: 1 }, parcial, estadoAlertasInicial())
conferir('checkbox desligada nao alerta', r.estado.pocoes === false && r.disparados.every((d) => d.chave !== 'pocoes'))
conferir('so o alerta ligado dispara', r.disparados.some((d) => d.chave === 'bolas'))

const zero = { ...ALERTAS_PADRAO, pocoes: 0, pocoesAtivo: true, bolas: 0, bolasAtivo: true, revives: 0, revivesAtivo: true }
r = avaliarAlertas({ pocoes: 0, bolas: 0, revives: 0 }, zero, estadoAlertasInicial())
conferir('limite 0 nao alerta', r.disparados.length === 0)

const semRevives = avaliarAlertas({ pocoes: 1, bolas: 1, revives: 0 }, cfg, estadoAlertasInicial(), { revives: false })
conferir(
  'jogo sem revives ignora o alerta de revives',
  semRevives.disparados.length === 2 &&
    semRevives.disparados.every((d) => d.chave !== 'revives') &&
    semRevives.estado.revives === false,
)

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0
