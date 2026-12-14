/**
 * Script de leitura do HUD do jogo.
 *
 * Roda dentro da pagina do Poke Idle World e apenas le o texto e os atributos
 * visiveis. Nao clica, nao envia nada e nao altera o jogo.
 */

export const READER_SCRIPT = String.raw`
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
      raw = raw.replace(/,/g, '.');
      if (!/^\d+\.\d+$/.test(raw)) raw = raw.replace(/\./g, '');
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

  const isVisible = (el) => {
    if (!el || !el.getBoundingClientRect) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  const textOf = (el) => norm(el && (el.textContent || ''));

  const fromSelector = (selector) => {
    if (!selector) return null;
    try {
      const el = document.querySelector(selector);
      if (!el) return null;
      const raw = el.getAttribute('data-value') || el.textContent || '';
      return parseNumber(raw);
    } catch (error) {
      return null;
    }
  };

  const byAttribute = (pattern) => {
    const nodes = document.querySelectorAll('[aria-label], [title], [alt]');
    for (const el of nodes) {
      const label =
        el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') || '';
      if (!pattern.test(label)) continue;
      const value = parseNumber(
        textOf(el) || el.getAttribute('data-value') || el.getAttribute('value') || '',
      );
      if (value !== null) return value;
    }
    return null;
  };

  const labelsMatching = (pattern) => {
    const found = [];
    const nodes = document.querySelectorAll('span, div, p, b, strong, small, em, label, button');
    for (const el of nodes) {
      if (found.length >= 30) break;
      const text = textOf(el);
      if (!text || text.length > 22) continue;
      if (!pattern.test(text)) continue;
      if (!isVisible(el)) continue;
      found.push(el);
    }
    return found;
  };

  const valueNear = (labelEl) => {
    const label = textOf(labelEl);
    const parent = labelEl.parentElement;
    if (parent) {
      const value = parseNumber(textOf(parent).replace(label, ' '));
      if (value !== null) return value;
    }
    let sibling = labelEl.nextElementSibling;
    for (let i = 0; i < 3 && sibling; i += 1, sibling = sibling.nextElementSibling) {
      const value = parseNumber(textOf(sibling));
      if (value !== null) return value;
    }
    sibling = labelEl.previousElementSibling;
    for (let i = 0; i < 2 && sibling; i += 1, sibling = sibling.previousElementSibling) {
      const value = parseNumber(textOf(sibling));
      if (value !== null) return value;
    }
    return null;
  };

  const findAmount = (pattern, selector) => {
    const direct = fromSelector(selector);
    if (direct !== null) return direct;
    const attr = byAttribute(pattern);
    if (attr !== null) return attr;
    for (const el of labelsMatching(pattern)) {
      const value = valueNear(el);
      if (value !== null) return value;
    }
    return null;
  };

  const GOLD = /(^|\W)(gold|ouro|oro|coins?|moedas?|dinheiro)(\W|$)/i;
  const XP = /^(xp|exp|experi[eê]ncia|experiencia)$/i;

  // Ouro total: seletor da conta, depois a faixa do Mercado/Loja, depois o rotulo.
  const walletEl = document.querySelector('.nsh-gold');
  const gold =
    findAmount(GOLD, options.gold) !== null
      ? findAmount(GOLD, options.gold)
      : walletEl
        ? parseNumber(textOf(walletEl))
        : null;

  // XP total do treinador nao aparece no HUD. So existe por seletor da conta
  // ou pelo painel Hunt Analyzer (XP ganha na sessao).
  const xp = options.xp ? findAmount(XP, options.xp) : null;

  // Valores com sinal: o painel usa "−$" e icone de queda para negativos.
  const signed = (text) => {
    const value = parseNumber(text);
    if (value === null) return null;
    const negative = /[−–]\s*\$?\s*\d/.test(text) || text.indexOf('−') > -1 || text.indexOf('📉') > -1;
    return negative ? -Math.abs(value) : value;
  };

  let goldPerHour = null;
  let xpPerHour = null;
  let balance = null;
  let sessionXp = null;
  const analyzerOpen = Boolean(document.querySelector('.ha-window'));

  // Painel Hunt Analyzer do proprio jogo.
  const analyzer = document.querySelector('.ha-window');
  if (analyzer) {
    for (const el of analyzer.querySelectorAll('.ha-rate')) {
      const text = textOf(el);
      if (/\$/.test(text) && /\/\s*h\b/i.test(text)) goldPerHour = signed(text);
      else if (/xp\s*\/\s*h/i.test(text)) xpPerHour = signed(text);
    }
    const balanceEl = analyzer.querySelector('.ha-balance b');
    if (balanceEl) balance = signed(textOf(balanceEl));
    const gainedEl = analyzer.querySelector('.ha-card.ha-xp b');
    if (gainedEl) sessionXp = parseNumber(textOf(gainedEl));
  }

  // O proprio jogo mostra "{{valor}} XP/h" em outros paineis.
  let xpPerHourHint = xpPerHour;
  if (xpPerHourHint === null) {
    const nodes = document.querySelectorAll('span, div, b, strong, small, p');
    for (const el of nodes) {
      if (xpPerHourHint !== null) break;
      const text = textOf(el);
      if (!text || text.length > 90) continue;
      if (!/\d[\d.,]*\s*[kmb]?\s*(xp|exp)\s*\/\s*h\b/i.test(text)) continue;
      xpPerHourHint = parseNumber(text);
    }
  }

  if (goldPerHour === null) {
    const nodes = document.querySelectorAll('span, div, b, strong, small, p');
    for (const el of nodes) {
      if (goldPerHour !== null) break;
      const text = textOf(el);
      if (!text || text.length > 60) continue;
      if (!/\$\s*[−-]?\s*\d[\d.,]*\s*[kmb]?\s*\/\s*h/i.test(text)) continue;
      goldPerHour = signed(text);
    }
  }

  // Amostras curtas do topo da tela, para diagnostico.
  const samples = [];
  if (options.debug) {
    const all = document.querySelectorAll('body *');
    for (const el of all) {
      if (samples.length >= 90) break;
      if (el.children.length > 3) continue;
      const text = textOf(el);
      if (!text || text.length > 34) continue;
      if (!/\d/.test(text)) continue;
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top > 240) continue;
      const entry = text + '  |  ' + el.tagName.toLowerCase() + '.' + String(el.className || '').slice(0, 60);
      if (!samples.includes(entry)) samples.push(entry);
    }
  }

  const goldLabels = [];
  const xpLabels = [];
  if (options.debug) {
    for (const el of labelsMatching(GOLD)) goldLabels.push(textOf(el));
    for (const el of labelsMatching(XP)) xpLabels.push(textOf(el));
  }

  // Consumiveis visiveis: inventario aberto (poções e bolas) e painel Captura (bolas).
  const sumSlots = (pattern) => {
    const slots = document.querySelectorAll('.inv-slot');
    if (!slots.length) return null;
    let total = null;
    for (const slot of slots) {
      const icon = slot.querySelector('.inv-ico');
      const label = norm(
        (icon && (icon.getAttribute('alt') || icon.getAttribute('aria-label'))) ||
          slot.getAttribute('title') ||
          '',
      );
      if (!pattern.test(label)) continue;
      // Item infinito ("∞") nunca acaba: nao entra na conta.
      if (slot.querySelector('.inv-qty.inv-inf')) continue;
      const qty = parseNumber(textOf(slot.querySelector('.inv-qty')));
      total = (total || 0) + (qty === null ? 1 : qty);
    }
    return total;
  };

  const potions = sumSlots(/po[cç][aã]o|potion/i);
  let balls = sumSlots(/ball|bola/i);
  if (balls === null) {
    for (const chip of document.querySelectorAll('.cap-balls .cap-chip')) {
      const qty = parseNumber(textOf(chip.querySelector('.cap-chip-n') || chip));
      if (qty !== null) balls = (balls || 0) + qty;
    }
  }

  return {
    ok: true,
    url: location.href,
    gold,
    xp,
    goldPerHour,
    xpPerHour,
    balance,
    sessionXp,
    balls,
    potions,
    analyzerOpen,
    xpPerHourHint,
    samples,
    goldLabels,
    xpLabels,
  };
})()
`

export function readerScriptFor(options: { gold?: string; xp?: string; debug?: boolean }): string {
  return READER_SCRIPT.replace('__OPTIONS__', JSON.stringify(options || {}))
}
