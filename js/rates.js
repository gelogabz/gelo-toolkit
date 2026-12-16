/* Live exchange rates, shared by the currency and salary tools. This is the
   only outbound request in the toolkit; the last table is cached in this
   browser so both tools keep working offline. */

import { normalizeRates } from './lib/currency.js';

export const RATE_SOURCES = [
  { label: 'exchangerate-api.com', url: 'https://open.er-api.com/v6/latest/USD' },
  { label: 'frankfurter.app', url: 'https://api.frankfurter.app/latest?from=USD' }
];

export const RATES_KEY = 'gelo-toolkit-rates';

function readCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RATES_KEY) || 'null');
    if (!parsed || !parsed.rates) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload) {
  try {
    localStorage.setItem(RATES_KEY, JSON.stringify(payload));
  } catch {
    /* Storage can be unavailable; the rates still work for this visit. */
  }
}

async function fetchLiveRates() {
  for (const source of RATE_SOURCES) {
    try {
      const response = await fetch(source.url, { cache: 'no-store' });
      if (!response.ok) continue;

      const payload = normalizeRates(await response.json());
      if (!payload) continue;

      payload.source = source.label;
      payload.fetchedAt = new Date().toISOString();
      return payload;
    } catch {
      /* Try the next source. */
    }
  }

  return null;
}

/** Fresh rates when the network answers, otherwise the last cached table.
    Returns `{ payload, live }`, or null when neither is available. */
export async function loadRates() {
  const live = await fetchLiveRates();
  if (live) {
    writeCache(live);
    return { payload: live, live: true };
  }

  const cached = readCache();
  return cached ? { payload: cached, live: false } : null;
}

/** One sentence describing where the table came from and how old it is. */
export function describeRates(payload, live) {
  const when = payload.date ? new Date(payload.date) : null;
  const stamp = when && !Number.isNaN(when.getTime())
    ? when.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'an unknown date';
  const count = Object.keys(payload.rates).length;

  return live
    ? `Live rates from ${payload.source || 'the rate service'}, dated ${stamp}. ${count} currencies.`
    : `Live rates were unavailable, so this is the last copy saved in this browser (${stamp}).`;
}
