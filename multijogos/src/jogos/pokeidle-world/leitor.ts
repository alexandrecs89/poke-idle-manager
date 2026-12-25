/**
 * Leitor do HUD visivel do Poke Idle World (poke.idleworld.online).
 *
 * Roda dentro da pagina do jogo e apenas le o texto e os atributos visiveis.
 * Nao clica, nao envia nada e nao altera o jogo.
 */

const LEITOR = String.raw`
(() => {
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

  const primeiroVisivel = (selector) => {
    try {
      return [...document.querySelectorAll(selector)].find(visible) || null;
    } catch (error) {
      return null;
    }
  };

  const textOf = (el) => norm(el && el.textContent);

  const widthPct = (el) => {
    if (!el || !visible(el)) return null;
    const raw = String(el.style && el.style.width ? el.style.width : '').replace('%', '');
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;
    return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
  };

  const cleanLabel = (text) => {
    const value = norm(text);
    if (!value || value === '—' || value === '–' || value === '-') return null;
    return value;
  };

  // Tela: o HUD do treinador marca o jogo; o formulario de senha marca o login.
  const phud = primeiroVisivel('.phud');
  const hudVisivel = Boolean(
    phud || primeiroVisivel('.field-hud') || primeiroVisivel('.game-hud') || primeiroVisivel('.game-hud-tl'),
  );
  const loginVisivel = Boolean(
    primeiroVisivel('input[type="password"]') ||
      /^\/(login|register|forgot-password)/i.test(location.pathname) ||
      [...document.querySelectorAll('button, a')].some(
        (el) => /^(log ?in|entrar|iniciar sesi[oó]n)$/i.test(norm(el.textContent)) && visible(el),
      ),
  );
  // Sessao recusada pelo servidor: a tela do jogo mostra so o erro
  // ("Sessao invalida ou expirada") e nao oferece o formulario de login.
  const erroEl = primeiroVisivel('.cc-error');
  const sessaoErro = Boolean(erroEl && /sess[aã]o|session/i.test(textOf(erroEl)));
  let tela = 'carregando';
  if (hudVisivel) tela = 'jogo';
  else if (loginVisivel || sessaoErro) tela = 'login';

  let jogador = null;
  for (const selector of ['.phud-tname', '.hud-name', '.hud-trainer-txt']) {
    const el = primeiroVisivel(selector);
    const nome = el ? cleanLabel(textOf(el)) : null;
    if (nome) {
      jogador = nome;
      break;
    }
  }

  // O cabecalho do time mostra "Nivel 120 · Cerulean" (ou "Level"/"Nivel").
  let nivel = null;
  let mapa = null;
  const tloc = primeiroVisivel('.phud-tloc');
  if (tloc) {
    const texto = textOf(tloc);
    const m = texto.match(/(?:n[íi]vel|nivel|level)\s*[:.]?\s*(\d+)/i);
    if (m) nivel = Number(m[1]);
    const parte = texto.split(/[·•|]/).slice(1).join(' · ').trim();
    if (parte) mapa = parte;
  }

  const equipe = [];
  let primeiroMon = null;
  let monAtivo = null;
  for (const mon of document.querySelectorAll('.phud-mon')) {
    if (!visible(mon)) continue;
    if (!primeiroMon) primeiroMon = mon;
    if (mon.classList.contains('active') && !monAtivo) monAtivo = mon;
    const nome = cleanLabel(textOf(mon.querySelector('.phud-name')));
    const lvText = textOf(mon.querySelector('.phud-lv'));
    const lvMatch = lvText.match(/(\d+)/);
    const nivelMon = lvMatch ? Number(lvMatch[1]) : null;
    let hpPct = widthPct(mon.querySelector('.sbar-hp .sbar-fill'));
    if (hpPct === null) {
      const hpText = textOf(mon.querySelector('.sbar-hp .sbar-txt'));
      const hpMatch = hpText.match(/(\d[\d.,]*)\s*\/\s*(\d[\d.,]*)/);
      if (hpMatch) {
        const atual = parseNumber(hpMatch[1]);
        const max = parseNumber(hpMatch[2]);
        if (atual !== null && max !== null && max > 0) {
          hpPct = Math.max(0, Math.min(100, Math.round((atual / max) * 10000) / 100));
        }
      }
    }
    equipe.push({
      nome,
      nivel: nivelMon,
      hpPct,
      ativo: mon.classList.contains('active'),
      shiny: Boolean(mon.querySelector('.pk-ts-shiny')) || /\bshiny\b/i.test(String(mon.className || '')),
    });
  }

  const ativo = equipe.find((p) => p.ativo) || equipe[0] || null;
  let pokemon = null;
  if (ativo) {
    const mon = monAtivo || primeiroMon;
    let xpPct = null;
    if (mon) {
      const expText = textOf(mon.querySelector('.sbar-exp .sbar-txt'));
      const expMatch = expText.match(/(\d+(?:[.,]\d+)?)\s*%/);
      if (expMatch) xpPct = parsePct(expMatch[1]);
      if (xpPct === null) xpPct = widthPct(mon.querySelector('.sbar-exp .sbar-fill'));
    }
    pokemon = { nome: ativo.nome, nivel: ativo.nivel, hpPct: ativo.hpPct, xpPct };
  }

  // Ouro visivel: carteira da loja (.nsh-gold) ou rotulo com "ouro", "gold" ou "moedas".
  // "Live Coins" e outra moeda (evento da loja) e nao entra aqui.
  const GOLD = /(^|\W)(gold|ouro|oro|coins?|moedas?|dinheiro)(\W|$)/i;
  const LIVE_COINS = /live\s*coins?/i;
  const valueNear = (labelEl) => {
    const label = textOf(labelEl);
    const parent = labelEl.parentElement;
    if (parent && visible(parent)) {
      const value = parseNumber(textOf(parent).replace(label, ' '));
      if (value !== null) return value;
    }
    let irmao = labelEl.nextElementSibling;
    for (let i = 0; i < 3 && irmao; i += 1, irmao = irmao.nextElementSibling) {
      if (!visible(irmao)) continue;
      const value = parseNumber(textOf(irmao));
      if (value !== null) return value;
    }
    return null;
  };
  let ouro = null;
  const carteira = primeiroVisivel('.nsh-gold');
  if (carteira) ouro = parseNumber(textOf(carteira));
  if (ouro === null) {
    for (const el of document.querySelectorAll('span, div, p, b, strong, small, em, label')) {
      const t = textOf(el);
      // O filtro de texto vem antes de visible(): evita medir estilo e layout
      // de quase todos os elementos da pagina.
      if (!t || t.length > 22 || !GOLD.test(t) || LIVE_COINS.test(t)) continue;
      if (!visible(el)) continue;
      const value = valueNear(el);
      if (value !== null && !LIVE_COINS.test(textOf(el.parentElement))) {
        ouro = value;
        break;
      }
    }
  }

  // Taxas do painel Hunt Analyzer do proprio jogo, quando aberto.
  const assinado = (text) => {
    const value = parseNumber(text);
    if (value === null) return null;
    const negativo = /[−–]/.test(text) || /-\s*\$/.test(text) || text.indexOf('📉') > -1;
    return negativo ? -Math.abs(value) : value;
  };
  let ouroPorHora = null;
  let xpPorHora = null;
  let abatesPorHora = null;
  let huntSaldo = null;
  let huntXpSessao = null;
  const analisador = primeiroVisivel('.ha-window');
  if (analisador) {
    for (const el of analisador.querySelectorAll('.ha-rate')) {
      if (!visible(el)) continue;
      const t = textOf(el);
      if (/\$\s*[−–+-]?\s*\d[\d.,]*\s*\/\s*h/i.test(t)) ouroPorHora = assinado(t);
      else if (/\d[\d.,]*\s*[kmb]?\s*(xp|exp)\s*\/\s*h/i.test(t)) xpPorHora = parseNumber(t);
      else if (/\/\s*h\b/i.test(t)) {
        const v = parseNumber(t);
        if (v !== null) abatesPorHora = v;
      }
    }
    const saldoEl = analisador.querySelector('.ha-balance b');
    if (saldoEl) huntSaldo = assinado(textOf(saldoEl));
    const xpEl = analisador.querySelector('.ha-card.ha-xp b');
    if (xpEl) huntXpSessao = parseNumber(textOf(xpEl));
  }

  // Itens visiveis no inventario aberto e no painel de captura.
  // A lista de slots visiveis e montada uma vez e reaproveitada nas tres buscas.
  const slotsVisiveis = [...document.querySelectorAll('.inv-slot')].filter(visible);
  const sumSlots = (pattern) => {
    if (!slotsVisiveis.length) return null;
    let total = null;
    for (const slot of slotsVisiveis) {
      const icon = slot.querySelector('.inv-ico');
      const label = norm(
        (icon && (icon.getAttribute('alt') || icon.getAttribute('aria-label'))) ||
          slot.getAttribute('title') ||
          '',
      );
      if (!pattern.test(label)) continue;
      if (slot.querySelector('.inv-qty.inv-inf')) continue;
      const qty = parseNumber(textOf(slot.querySelector('.inv-qty')));
      total = (total || 0) + (qty === null ? 1 : qty);
    }
    return total;
  };
  const pocoes = sumSlots(/po[cç][aã]o|potion/i);
  const revives = sumSlots(/revive/i);
  let bolas = sumSlots(/ball|bola/i);
  if (bolas === null) {
    let total = null;
    for (const chip of document.querySelectorAll('.cap-balls .cap-chip')) {
      if (!visible(chip)) continue;
      const qty = parseNumber(textOf(chip.querySelector('.cap-chip-n') || chip));
      if (qty !== null) total = (total || 0) + qty;
    }
    bolas = total;
  }

  // Linhas visiveis de log/evento do jogo, se a pagina mostrar alguma.
  const eventos = [];
  for (const el of document.querySelectorAll(
    '.phud-log, .game-log, #hud-log, .event-toast, .evento-raro, [data-evento-raro]',
  )) {
    if (eventos.length >= 12) break;
    if (!visible(el)) continue;
    const t = norm(el.textContent || '');
    if (t) eventos.push(t.slice(0, 180));
  }

  const extras = {};
  if (sessaoErro) extras.sessaoErro = 1;
  if (analisador) extras.analisador = 1;
  if (abatesPorHora !== null) extras.huntAbatesPorHora = abatesPorHora;
  if (huntSaldo !== null) extras.huntSaldo = huntSaldo;
  if (huntXpSessao !== null) extras.huntXpSessao = huntXpSessao;

  return {
    ok: true,
    jogo: 'pokeidle-world',
    url: location.href,
    tela,
    jogador,
    nivel,
    xpPct: null,
    ouro,
    porHora: { ouro: ouroPorHora, xp: xpPorHora },
    bolas,
    pocoes,
    revives,
    pokemon,
    equipe,
    mapa,
    extras,
    eventos,
  };
})()
`

export function leitorPokeidleWorld(): string {
  return LEITOR
}
