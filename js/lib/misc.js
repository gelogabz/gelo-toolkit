/* Aspect ratios, px/rem, percentages, fluid clamp math, sequences,
   and a tiny safe expression evaluator for the calculator. */

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    [x, y] = [y, x % y];
  }
  return x;
}

function trimNumber(value) {
  return Number(value.toFixed(4));
}

export function aspectRatio(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;

  const scale = 1000;
  const wi = Math.round(width * scale);
  const hi = Math.round(height * scale);
  const divisor = gcd(wi, hi) || 1;
  const rw = wi / divisor;
  const rh = hi / divisor;

  return {
    w: rw,
    h: rh,
    label: `${rw}:${rh}`,
    decimal: width / height
  };
}

export function scaleToWidth(width, height, newWidth) {
  if (!(width > 0) || !(height > 0) || !(newWidth > 0)) return null;
  return { width: newWidth, height: (newWidth * height) / width };
}

export function scaleToHeight(width, height, newHeight) {
  if (!(width > 0) || !(height > 0) || !(newHeight > 0)) return null;
  return { width: (newHeight * width) / height, height: newHeight };
}

export function pxToRem(px, base = 16) {
  if (!(base > 0)) return null;
  return px / base;
}

export function remToPx(rem, base = 16) {
  if (!(base > 0)) return null;
  return rem * base;
}

export function percentOf(percent, value) {
  return (percent / 100) * value;
}

export function whatPercent(part, whole) {
  if (whole === 0) return null;
  return (part / whole) * 100;
}

export function percentChange(from, to) {
  if (from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

export function fluidClamp({ minPx, maxPx, minVw, maxVw, basePx = 16 }) {
  const values = { minPx, maxPx, minVw, maxVw, basePx };
  for (const [key, value] of Object.entries(values)) {
    if (!Number.isFinite(value)) throw new Error(`${key} must be a number.`);
  }
  if (basePx <= 0) throw new Error('Root size must be greater than zero.');
  if (minPx <= 0 || maxPx <= 0) throw new Error('Font sizes must be greater than zero.');
  if (maxPx < minPx) throw new Error('Max font size must be at least the min font size.');
  if (maxVw <= minVw) throw new Error('Max viewport must be larger than min viewport.');

  const slope = (maxPx - minPx) / (maxVw - minVw);
  const interceptPx = minPx - slope * minVw;
  const minRem = minPx / basePx;
  const maxRem = maxPx / basePx;
  const interceptRem = interceptPx / basePx;
  const slopeVw = slope * 100;

  return {
    css: `clamp(${trimNumber(minRem)}rem, ${trimNumber(interceptRem)}rem + ${trimNumber(slopeVw)}vw, ${trimNumber(maxRem)}rem)`,
    minRem: trimNumber(minRem),
    maxRem: trimNumber(maxRem),
    interceptRem: trimNumber(interceptRem),
    slopeVw: trimNumber(slopeVw),
    interceptPx,
    slope,
    minPx,
    maxPx
  };
}

export function fluidSizeAt(result, viewportPx) {
  const raw = result.interceptPx + result.slope * viewportPx;
  return Math.min(result.maxPx, Math.max(result.minPx, raw));
}

export function rangeValues(start, end, step) {
  if (![start, end, step].every(Number.isFinite)) throw new Error('Start, end, and step must be numbers.');
  if (step === 0) throw new Error('Step cannot be zero.');

  const values = [];
  const push = (value) => {
    values.push(Number(value.toPrecision(12)));
    if (values.length > 1000) throw new Error('That range is too large. Keep it under 1,000 values.');
  };

  if (step > 0) {
    for (let value = start; value <= end + 1e-9; value += step) push(value);
  } else {
    for (let value = start; value >= end - 1e-9; value += step) push(value);
  }

  return values;
}

export function primesUpTo(limit) {
  if (!Number.isFinite(limit) || limit < 2) return [];
  const max = Math.floor(limit);
  if (max > 100000) throw new Error('Keep the limit at 100,000 or lower.');

  const sieve = new Uint8Array(max + 1).fill(1);
  sieve[0] = 0;
  sieve[1] = 0;
  for (let i = 2; i * i <= max; i++) {
    if (!sieve[i]) continue;
    for (let j = i * i; j <= max; j += i) sieve[j] = 0;
  }

  const primes = [];
  for (let i = 2; i <= max; i++) if (sieve[i]) primes.push(i);
  return primes;
}

export function fibonacci(count) {
  if (!Number.isFinite(count) || count < 1) throw new Error('Enter a count of at least 1.');
  if (count > 200) throw new Error('Keep the count at 200 or lower.');

  let a = 0n;
  let b = 1n;
  const out = [];
  for (let i = 0; i < Math.floor(count); i++) {
    out.push(a.toString());
    [a, b] = [b, a + b];
  }
  return out;
}

export function randomInts(count, min, max, unique = false) {
  const n = Math.floor(count);
  const lo = Math.ceil(min);
  const hi = Math.floor(max);

  if (![n, lo, hi].every(Number.isFinite)) throw new Error('Count, min, and max must be numbers.');
  if (n < 1) throw new Error('Count must be at least 1.');
  if (n > 500) throw new Error('Keep the count at 500 or lower.');
  if (lo > hi) throw new Error('Min must be less than or equal to max.');

  if (!unique) {
    return Array.from({ length: n }, () => lo + Math.floor(Math.random() * (hi - lo + 1)));
  }

  const span = hi - lo + 1;
  if (n > span) throw new Error('Not enough unique values in that range.');

  const values = new Set();
  while (values.size < n) values.add(lo + Math.floor(Math.random() * span));
  return [...values];
}

/* --------------------------------------------------------------------------
   Calculator — recursive-descent parser. No eval.
   -------------------------------------------------------------------------- */

function tokenize(input) {
  const source = String(input)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-');

  const tokens = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < source.length && /[0-9.]/.test(source[j])) j++;
      const raw = source.slice(i, j);
      if ((raw.match(/\./g) || []).length > 1) throw new Error(`Invalid number “${raw}”`);
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error(`Invalid number “${raw}”`);
      tokens.push({ type: 'num', value });
      i = j;
      continue;
    }

    if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Invalid character “${ch}”`);
  }

  return tokens;
}

export function evaluateExpression(input) {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new Error('Nothing to calculate.');

  let position = 0;
  const peek = () => tokens[position];
  const next = () => tokens[position++];

  const parseExpression = () => {
    let value = parseTerm();
    while (peek() && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  };

  const parseTerm = () => {
    let value = parseFactor();

    for (;;) {
      const token = peek();
      if (!token) break;

      if (token.value === '*' || token.value === '/') {
        next();
        const right = parseFactor();
        if (token.value === '/') {
          if (right === 0) throw new Error('Division by zero.');
          value /= right;
        } else {
          value *= right;
        }
        continue;
      }

      /* Juxtaposition means multiplication: 2(3+4) and (2)(3) and (2)3.
         Two bare numbers ("2 3") stay an error; that reads as a typo. */
      const previous = tokens[position - 1];
      const implicit = token.value === '(' || (token.type === 'num' && previous && previous.value === ')');
      if (!implicit) break;

      value *= parseFactor();
    }

    return value;
  };

  const parseFactor = () => {
    const token = peek();
    if (!token) throw new Error('Expression ends too early.');

    if (token.value === '+' || token.value === '-') {
      next();
      const value = parseFactor();
      return token.value === '-' ? -value : value;
    }

    if (token.value === '(') {
      next();
      const value = parseExpression();
      const close = next();
      if (!close || close.value !== ')') throw new Error('Missing closing parenthesis.');
      return value;
    }

    if (token.type === 'num') {
      next();
      return token.value;
    }

    throw new Error(`Unexpected token “${token.value}”`);
  };

  const result = parseExpression();
  if (position < tokens.length) throw new Error(`Unexpected token “${tokens[position].value}”`);
  if (!Number.isFinite(result)) throw new Error('Result is not a finite number.');
  return result;
}

export function buildMarkdownTable(rows, { align = 'left', header = true } = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return '';

  const width = Math.max(...rows.map((row) => row.length));
  const normalise = (row) => Array.from({ length: width }, (_, i) => escapeCell(row[i] ?? ''));
  const normalised = rows.map(normalise);
  const alignToken = align === 'center' ? ':---:' : align === 'right' ? '---:' : '---';

  const lines = [];
  const alignment = `| ${Array.from({ length: width }, () => alignToken).join(' | ')} |`;

  if (header) {
    lines.push(`| ${normalised[0].join(' | ')} |`);
    lines.push(alignment);
    for (const row of normalised.slice(1)) lines.push(`| ${row.join(' | ')} |`);
  } else {
    lines.push(`| ${Array.from({ length: width }, () => '').join(' | ')} |`);
    lines.push(alignment);
    for (const row of normalised) lines.push(`| ${row.join(' | ')} |`);
  }

  return lines.join('\n');
}

function escapeCell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\s*\n+\s*/g, ' ').trim();
}
