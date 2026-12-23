/**
 * Leitor do HUD visivel do Pokeidle.io.
 *
 * Roda dentro da pagina do jogo e apenas le o texto e os atributos visiveis.
 * Nao clica, nao envia nada e nao altera o jogo.
 */

const LEITOR = String.raw`
(() => {
  const options = __OPTIONS__ || {};
  const norm = (value) =>
    String(value == null ? '' : value)
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const parseNumber = (text) => {
    const s = norm(text);
    if (!s) return null;
    const match = s.match(/(-?\d[\d., ]*)\s*(k|m|b|mil|mi|bi)?/i);
    if (!match) return null;
    let raw = match[1].replace(/\s/g, '');
    const suffix = (match[2] || '').toLowerCase();
    let multiplier = 1;
    if (suffix === 'k' || suffix === 'mil') multiplier = 1e3;
    else if (suffix === 'm' || suffix === 'mi') multiplier = 1e6;
    else if (suffix === 'b' || suffix === 'bi') multiplier = 1e9;

    const lastComma = raw.lastIndexOf(',');
    const lastDot = raw.lastIndexOf('.');
    if (multiplier > 1) {
      const lastSep = Math.max(lastComma, lastDot);
      if (lastSep > -1) {
        const before = raw.slice(0, lastSep);
        const after = raw.slice(lastSep + 1);
        if (after.length > 0 && after.length <= 2 && !/[.,]/.test(after)) {
          raw = before.replace(/[.,]/g, '') + '.' + after;
        } else {
          raw = raw.replace(/[.,]/g, '');
        }
      }
    } else if (lastComma > -1 && lastDot > -1) {
      const decimal = lastComma > lastDot ? ',' : '.';
      const thousands = decimal === ',' ? /\./g : /,/g;
      raw = raw.replace(thousands, '').replace(decimal, '.');
    } else if (lastComma > -1 || lastDot > -1) {
      const separator = lastComma > -1 ? ',' : '.';
      const parts = raw.split(separator);
      const looksLikeThousands = parts.length > 1 && parts.slice(1).every((part) => part.length === 3);
      raw = looksLikeThousands || parts.length > 2 ? parts.join('') : parts[0] + '.' + parts[1];
    }
    const value = Number(raw);
    return Number.isFinite(value) ? value * multiplier : null;
  };

  const parsePct = (text) => {
    const value = parseNumber(text);
    if (value === null) return null;
    return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
  };

  const visible = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.hidden) return false;
    if (el.classList && el.classList.contains('hidden')) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    try {
      // checkVisibility le o estado sem criar o objeto de estilo calculado.
      if (typeof el.checkVisibility === 'function') {
        return el.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });
      }
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    } catch (error) {
      // Sem estilo calculado, fica a medida do retangulo.
    }
    return true;
  };

  const elementAt = (selector) => {
    try {
      return document.querySelector(selector);
    } catch (error) {
      return null;
    }
  };

  const textVisible = (selector) => {
    const el = elementAt(selector);
    if (!el || !visible(el)) return '';
    return norm(el.textContent || '');
  };

  const numberVisible = (selector) => {
    const text = textVisible(selector);
    return text ? parseNumber(text) : null;
  };

  const cleanLabel = (text) => {
    const value = norm(text);
    if (!value || value === '—' || value === '–' || value === '-') return null;
    return value;
  };

  const widthPct = (selector) => {
    const el = elementAt(selector);
    if (!el || !visible(el)) return null;
    const raw = String(el.style && el.style.width ? el.style.width : '').replace('%', '');
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;
    return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
  };

  const equip = [];
  for (const el of document.querySelectorAll('#time .poke-linha')) {
    if (!visible(el)) continue;
    const nomeEl = el.querySelector('.pl-nome');
    let nome = null;
    let shiny = false;
    if (nomeEl) {
      shiny = /✨|shiny/i.test(nomeEl.textContent || '');
      const clone = nomeEl.cloneNode(true);
      for (const extra of clone.querySelectorAll('.pl-lv, .pl-colecao-marca, [class*="selo-"]')) {
        extra.remove();
      }
      nome =
        norm(clone.textContent || '')
          .replace(/^✨\s*/, '')
          .replace(/^Shiny\s+/i, '')
          .trim() || null;
    }
    const lvText = norm((el.querySelector('.pl-lv') || {}).textContent || '').replace(/^Nv\s*/i, '');
    const nivel = lvText ? parseNumber(lvText) : null;
    const hpEl = el.querySelector('.mini-hp i');
    const hpRaw = hpEl ? Number(String(hpEl.style.width || '').replace('%', '')) : NaN;
    const hpPct = Number.isFinite(hpRaw) ? Math.max(0, Math.min(100, Math.round(hpRaw * 100) / 100)) : null;
    equip.push({
      nome,
      nivel: nivel === null ? null : Math.floor(nivel),
      hpPct,
      ativo: el.classList.contains('ativo'),
      shiny,
    });
  }

  const ativo = equip.find((p) => p.ativo) || equip[0] || null;
  let pokemon = null;
  if (ativo) {
    const el = document.querySelector('#time .poke-linha.ativo') || document.querySelector('#time .poke-linha');
    const xpEl = el ? el.querySelector('.mini-xp i') : null;
    const xpRaw = xpEl ? Number(String(xpEl.style.width || '').replace('%', '')) : NaN;
    pokemon = {
      nome: ativo.nome,
      nivel: ativo.nivel,
      hpPct: ativo.hpPct,
      xpPct: Number.isFinite(xpRaw) ? Math.max(0, Math.min(100, Math.round(xpRaw * 100) / 100)) : null,
    };
  }

  const somarChips = (selector) => {
    const host = elementAt(selector);
    if (!host || !visible(host)) return null;
    const chips = [...host.querySelectorAll('.auto-chip')].filter(visible);
    if (!chips.length) return null;
    let total = 0;
    let algum = false;
    for (const chip of chips) {
      const qtyEl = chip.querySelector('.q');
      const value = parseNumber(qtyEl ? qtyEl.textContent : '');
      if (value !== null) {
        total += value;
        algum = true;
      }
    }
    return algum ? total : null;
  };

  let bolas = somarChips('#auto-ball-opts');
  if (bolas === null) {
    const host = elementAt('#caidos-bolas');
    if (host && visible(host)) {
      let total = 0;
      let algum = false;
      for (const bt of host.querySelectorAll('.caidos-bola')) {
        if (!visible(bt)) continue;
        const match = norm(bt.getAttribute('title') || '').match(/tem\s+([\d.,]+)/i);
        if (!match) continue;
        const value = parseNumber(match[1]);
        if (value !== null) {
          total += value;
          algum = true;
        }
      }
      if (algum) bolas = total;
    }
  }
  const pocoes = somarChips('#auto-potion-opts');
  const revives = somarChips('#auto-revive-opts');

  let ouroPorHora = null;
  let xpPorHora = null;
  const extras = {
    diamantes: numberVisible('#tr-diamantes'),
    gemas: numberVisible('#tr-gemas'),
    online: numberVisible('#tr-online'),
  };

  const painelSessao = elementAt('#sessao-painel');
  if (painelSessao && visible(painelSessao)) {
    ouroPorHora = numberVisible('#sessao-gold-h');
    xpPorHora = numberVisible('#sessao-xp-treinador-h');
    extras.sessaoOuro = numberVisible('#sessao-painel [data-k="gold"]');
    extras.sessaoXpTreinador = numberVisible('#sessao-painel [data-k="xpTreinador"]');
    extras.sessaoAbates = numberVisible('#sessao-painel [data-k="abates"]');
    extras.sessaoCapturas = numberVisible('#sessao-painel [data-k="capturas"]');
    extras.sessaoOuroPorHora = ouroPorHora;
    extras.sessaoXpPorHora = xpPorHora;
    extras.sessaoFonte = 'painel';
  }

  // A sessao do jogo fica salva no localStorage da pagina.
  // Usa a mesma regra do painel: total dividido pelo tempo salvo em ms.
  const lerSessaoSalva = () => {
    try {
      const nick = norm((elementAt('#tr-nick') || {}).textContent || '').toLowerCase();
      if (!nick) return null;
      const bruto = window.localStorage.getItem('sessao-hunt:' + nick);
      if (!bruto) return null;
      const s = JSON.parse(bruto);
      if (!s || typeof s !== 'object') return null;
      const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
      const gold = num(s.gold);
      const xpTreinador = num(s.xpTreinador);
      const ms = num(s.ms);
      if (gold === null || xpTreinador === null || ms === null) return null;
      if (![gold, xpTreinador, ms].every(Number.isFinite)) return null;
      if (ms <= 0) return null;
      const horas = ms / 3600000;
      return {
        gold,
        xpTreinador,
        xpPokemon: num(s.xpPokemon),
        abates: num(s.abates),
        capturas: num(s.capturas),
        ms,
        ouroPorHora: Math.round(gold / horas),
        xpPorHora: Math.round(xpTreinador / horas),
      };
    } catch (erro) {
      return null;
    }
  };
  const sessaoSalva = appVisibleGuard();
  function appVisibleGuard() {
    const app = elementAt('#app');
    if (!app || !visible(app) || !elementAt('#p-treinador')) return null;
    return lerSessaoSalva();
  }
  if (sessaoSalva) {
    ouroPorHora = sessaoSalva.ouroPorHora;
    xpPorHora = sessaoSalva.xpPorHora;
    extras.sessaoOuro = sessaoSalva.gold;
    extras.sessaoXpTreinador = sessaoSalva.xpTreinador;
    extras.sessaoXpPokemon = sessaoSalva.xpPokemon;
    extras.sessaoAbates = sessaoSalva.abates;
    extras.sessaoCapturas = sessaoSalva.capturas;
    extras.sessaoTempoMs = sessaoSalva.ms;
    extras.sessaoOuroPorHora = sessaoSalva.ouroPorHora;
    extras.sessaoXpPorHora = sessaoSalva.xpPorHora;
    extras.sessaoFonte = 'sessao-salva';
  }

  const hudLog = elementAt('#hud-log');
  const ultimoLog = hudLog && visible(hudLog) && hudLog.firstElementChild
    ? norm(hudLog.firstElementChild.textContent || '')
    : null;
  if (ultimoLog) extras.ultimoLog = ultimoLog;
  const eventos = [];
  if (hudLog && visible(hudLog)) {
    for (const item of hudLog.children) {
      if (eventos.length >= 12) break;
      if (!visible(item)) continue;
      const t = norm(item.textContent || '');
      if (t) eventos.push(t.slice(0, 180));
    }
  }

  const hudHunt = elementAt('#hud-hunt');
  let mapa = null;
  if (hudHunt && visible(hudHunt)) {
    const text = norm(hudHunt.textContent || '');
    if (text && !/escolha um mapa/i.test(text)) mapa = text;
    const pokeId = parseNumber(hudHunt.getAttribute('data-poke-id') || '');
    if (pokeId !== null) extras.mapaPokeId = pokeId;
  }

  const appEl = elementAt('#app');
  const appVisible = Boolean(appEl && visible(appEl));
  const loginVisible = Boolean(visible(elementAt('#login')) || visible(elementAt('#form-entrar')));
  const carregandoVisible = Boolean(visible(elementAt('#carregando')));
  let tela = 'desconhecida';
  if (appVisible && elementAt('#p-treinador')) tela = 'jogo';
  else if (loginVisible) tela = 'login';
  else if (carregandoVisible || visible(elementAt('#portal'))) tela = 'carregando';

  let xpPct = parsePct(textVisible('#tr-xp-txt'));
  if (xpPct === null) xpPct = widthPct('#tr-xp-fill');

  // Bonus Twitch pela leitura da tela: botao lateral e painel "Bonus Twitch".
  // O jogo nao usa mais o selo "BONUS ATIVADO": mostra o bonus ativo com
  // tempo restante e a lista de canais oficiais da Twitch.
  const lerTwitch = () => {
    const tw = {
      situacao: 'desconhecido',
      vinculado: null,
      login: null,
      pct: null,
      bonus: { xp: null, captura: null, shiny: null },
      bonusFim: null,
      canais: [],
    };
    const tipoDeBonus = (texto) => {
      const t = norm(texto);
      if (/shiny/i.test(t)) return 'shiny';
      if (/captur/i.test(t)) return 'captura';
      if (/\bxp\b/i.test(t)) return 'xp';
      return null;
    };
    const botao = [...document.querySelectorAll('.tr-ativo.twitch')].find(visible) || null;
    if (botao) {
      const cl = botao.classList;
      if (cl.contains('tw-conectar')) {
        tw.situacao = 'sem-vinculo';
        tw.vinculado = false;
      } else if (cl.contains('tw-ativo')) {
        tw.situacao = 'ativo';
        tw.vinculado = true;
      } else if (cl.contains('tw-aovivo')) {
        tw.situacao = 'ao-vivo';
        tw.vinculado = true;
      } else if (cl.contains('tw-vinculado')) {
        tw.situacao = 'vinculado';
        tw.vinculado = true;
      }
      const fim = parseNumber(botao.getAttribute('data-tw-fim') || '');
      if (fim !== null && fim > 0) tw.bonusFim = fim;
      const titulo = norm(botao.getAttribute('title') || '');
      const pctTitulo = titulo.match(/(\d+(?:[.,]\d+)?)\s*%/);
      if (pctTitulo) tw.pct = parseNumber(pctTitulo[1]);
      if (fim !== null && fim > 0) {
        const partes = titulo.split(/·|,|\se\s/);
        for (const parte of partes) {
          const tipo = tipoDeBonus(parte);
          if (tipo) tw.bonus[tipo] = fim;
        }
      }
    }
    const corpo = [...document.querySelectorAll('#tw-corpo')].find(visible) || null;
    if (corpo) {
      if (visible(corpo.querySelector('.vt-desligado'))) {
        tw.situacao = 'desligado';
      }
      const conta = [...corpo.querySelectorAll('.kk-conta')].find(visible) || null;
      const botaoVincular = [...corpo.querySelectorAll('#tw-vincular')].find(visible) || null;
      if (conta) {
        tw.vinculado = true;
        const b = conta.querySelector('b');
        const textoConta = norm(conta.textContent || '');
        const achado = norm(b ? b.textContent : textoConta.match(/vinculada:\s*([^\s·]+)/i)?.[1] || '');
        const login = achado.toLowerCase();
        if (/^[a-z0-9_]{2,30}$/.test(login)) tw.login = login;
      } else if (botaoVincular) {
        tw.vinculado = false;
        if (tw.situacao === 'desconhecido') tw.situacao = 'sem-vinculo';
      }
      const premio = [...corpo.querySelectorAll('.tw-premio-qtd')].find(visible) || null;
      if (premio) {
        const m = norm(premio.textContent || '').match(/(\d+(?:[.,]\d+)?)\s*%/);
        if (m) tw.pct = parseNumber(m[1]);
      }
      const cards = [...corpo.querySelectorAll('.kk-rec')].filter(visible);
      if (cards.length) {
        for (const card of cards) {
          const tipo = tipoDeBonus((card.querySelector('.kk-rec-nome') || {}).textContent || '');
          if (!tipo) continue;
          const ativo = card.classList.contains('ativo');
          const tempoEl = card.querySelector('.tw-tempo[data-ate]');
          const ate = ativo && tempoEl ? parseNumber(tempoEl.getAttribute('data-ate') || '') : null;
          tw.bonus[tipo] = ate !== null && ate > 0 ? ate : null;
        }
      }
      for (const item of corpo.querySelectorAll('.tw-canal')) {
        if (!visible(item)) continue;
        const href = norm(item.getAttribute('href') || '');
        const m = href.match(/twitch\.tv\/([^/?#]+)/i);
        const login = m ? m[1].toLowerCase() : '';
        if (!/^[a-z0-9_]{2,30}$/.test(login)) continue;
        const nome = norm((item.querySelector('.tw-canal-nome') || {}).textContent || '') || login;
        const selo = norm((item.querySelector('.tw-canal-selo') || {}).textContent || '');
        const aoVivo = item.classList.contains('ao-vivo') || /ao vivo/i.test(selo);
        const pontosAtivos = item.classList.contains('com-pontos') || Boolean(item.querySelector('.kk-canal-pontos'));
        if (!tw.canais.some((c) => c.login === login)) {
          tw.canais.push({ login, nome, aoVivo, pontosAtivos });
        }
      }
    }
    return tw;
  };
  const twitch = lerTwitch();

  const debug = options.debug
    ? { amostras: [...document.querySelectorAll('#app *')].filter(visible).slice(0, 60).map((el) => norm(el.textContent || '').slice(0, 40)).filter(Boolean) }
    : undefined;

  return {
    ok: true,
    jogo: 'pokeidle-io',
    url: location.href,
    tela,
    jogador: cleanLabel(textVisible('#tr-nick')),
    nivel: numberVisible('#tr-level') === null ? null : Math.floor(numberVisible('#tr-level')),
    xpPct,
    ouro: numberVisible('#tr-gold'),
    porHora: { ouro: ouroPorHora, xp: xpPorHora },
    bolas,
    pocoes,
    revives,
    pokemon,
    equipe: equip,
    mapa,
    extras,
    eventos,
    twitch,
    debug,
  };
})()
`

export function leitorPokeidleIo(opcoes: { debug?: boolean } = {}): string {
  return LEITOR.replace('__OPTIONS__', JSON.stringify(opcoes || {}))
}
