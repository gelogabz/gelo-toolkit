/* Currency conversion and rate-table handling. Pure functions only. Rates are
   kept relative to one base currency (USD), so a rate table is portable. */

export const BASE_CODE = 'USD';

/* Shown first in the pickers; the rest follow alphabetically. */
export const COMMON_CODES = ['USD', 'PHP', 'EUR', 'GBP', 'JPY', 'SGD', 'AUD', 'CAD', 'CNY', 'HKD', 'KRW', 'INR'];

/**
 * Read one of the supported rate payloads into `{ base, date, rates }`.
 * Handles both open.er-api.com and frankfurter.app shapes. Returns null when
 * the payload carries no usable rate table.
 */
export function normalizeRates(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const rates = payload.rates || payload.conversion_rates;
  if (!rates || typeof rates !== 'object') return null;

  const base = String(payload.base_code || payload.base || BASE_CODE).toUpperCase();
  const date = payload.time_last_update_utc || payload.date || payload.time_last_update_unix || null;

  const clean = {};
  for (const [code, value] of Object.entries(rates)) {
    if (!/^[A-Z]{3}$/.test(code)) continue;
    const rate = Number(value);
    if (Number.isFinite(rate) && rate > 0) clean[code] = rate;
  }

  if (Object.keys(clean).length === 0) return null;
  clean[base] = 1;

  return { base, date: date == null ? null : String(date), rates: clean };
}

export function currenciesOf(rates) {
  const codes = Object.keys(rates || {});
  const common = COMMON_CODES.filter((code) => codes.includes(code));
  const rest = codes.filter((code) => !common.includes(code)).sort();
  return [...common, ...rest];
}

/** Amount in `from`, expressed in `to`. Both must exist in the table. */
export function convertCurrency(amount, from, to, rates) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return null;

  const table = rates || {};
  const source = table[from];
  const target = table[to];
  if (!(source > 0) || !(target > 0)) return null;

  return (value / source) * target;
}

/** How much one unit of `from` is worth in `to`. */
export function unitRate(from, to, rates) {
  return convertCurrency(1, from, to, rates);
}

/** Currency name from the platform, falling back to the code. */
export function currencyName(code) {
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'currency' });
    return names.of(code) || code;
  } catch {
    return code;
  }
}

/** Money with thousands separators. `decimals` may be a number, or 'auto' to
    keep up to six places and trim the rest. */
export function formatMoney(value, decimals = 2) {
  if (!Number.isFinite(value)) return '—';

  const auto = decimals === 'auto';
  const places = auto ? 6 : Math.min(20, Math.max(0, Math.floor(decimals)));

  try {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: auto ? 0 : places,
      maximumFractionDigits: places
    }).format(value);
  } catch {
    return auto ? String(value) : value.toFixed(places);
  }
}

/**
 * Parse a pasted rate table: one `CODE rate` pair per line, `=` or whitespace
 * separated, `#` starts a comment. Returns null when nothing parses.
 */
export function parseRateTable(text) {
  const rates = {};
  let base = null;

  for (const rawLine of String(text).split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;

    const match = /^([A-Za-z]{3})\s*[=:]?\s*(-?[\d.,]+)$/.exec(line);
    if (!match) continue;

    const code = match[1].toUpperCase();
    const rate = Number(match[2].replace(/,/g, ''));
    if (!Number.isFinite(rate) || rate <= 0) continue;

    rates[code] = rate;
    if (!base) base = code;
  }

  if (Object.keys(rates).length === 0) return null;
  return { base: base || BASE_CODE, date: null, rates };
}

export function formatRates({ base, rates }) {
  return Object.keys(rates)
    .sort()
    .map((code) => `${code} ${rates[code]}`)
    .join('\n');
}
