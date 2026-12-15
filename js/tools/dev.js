/* Dev tools: hashes, UUIDs, JWT decoding, test-data sequences. */

import { rangeValues, primesUpTo, fibonacci, randomInts } from '../lib/misc.js';
import {
  h, field, input, select, textarea, btn, panel, outputBox, copyButton, badge, note, debounce
} from '../ui.js';

const hashTool = {
  id: 'hash',
  name: 'Hash generator',
  roles: ['web'],
  blurb: 'SHA-1, SHA-256, and SHA-512 of any text, computed locally.',
  keywords: ['hash', 'sha', 'sha256', 'sha512', 'checksum', 'digest', 'security'],
  icon: 'hash',

  render(root) {
    const area = textarea({
      rows: 5,
      spellcheck: 'false',
      class: 'input-mono',
      placeholder: 'Type or paste the text to hash…'
    });

    const algorithms = ['SHA-1', 'SHA-256', 'SHA-512'];
    const rows = algorithms.map((algorithm) => {
      const value = input({ readOnly: true, class: 'input-mono', 'aria-label': `${algorithm} hash` });
      const row = h('div', { class: 'case-row' },
        h('span', { class: 'case-label', text: algorithm }),
        value,
        copyButton(() => value.value)
      );
      return { algorithm, value, row };
    });

    const list = h('div', { class: 'stack-sm' }, ...rows.map((row) => row.row));
    let runId = 0;

    const update = debounce(async () => {
      const current = ++runId;
      const text = area.value;

      if (!text) {
        rows.forEach((row) => { row.value.value = ''; });
        return;
      }

      const bytes = new TextEncoder().encode(text);
      try {
        const digests = await Promise.all(
          algorithms.map((algorithm) => crypto.subtle.digest(algorithm, bytes))
        );
        if (current !== runId) return;

        digests.forEach((buffer, index) => {
          const hex = [...new Uint8Array(buffer)]
            .map((byte) => byte.toString(16).padStart(2, '0'))
            .join('');
          rows[index].value.value = hex;
        });
      } catch (err) {
        rows.forEach((row) => { row.value.value = 'Hash failed in this browser'; });
      }
    }, 150);

    area.addEventListener('input', update);

    root.append(
      panel('Input', area),
      panel('Digests', list),
      note('Hashes are computed with the browser’s Web Crypto API. The text never leaves this tab.')
    );

    update();
  }
};

const uuidTool = {
  id: 'uuid',
  name: 'UUID generator',
  roles: ['web'],
  blurb: 'Bulk v4 UUIDs with optional uppercase and no-hyphen formats.',
  keywords: ['uuid', 'guid', 'random', 'id', 'v4', 'identifier'],
  icon: 'uuid',

  render(root) {
    const count = input({ type: 'number', min: '1', max: '100', step: '1', value: '5', class: 'input-mono' });
    const uppercase = h('input', { type: 'checkbox' });
    const hyphens = h('input', { type: 'checkbox', checked: true });
    const output = outputBox({ label: 'UUIDs' });

    const generateOne = () => {
      if (crypto.randomUUID) return crypto.randomUUID();
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };

    const generate = () => {
      const total = Math.min(100, Math.max(1, Number(count.value) || 1));
      count.value = total;

      const values = Array.from({ length: total }, () => {
        let value = generateOne();
        if (!hyphens.checked) value = value.replace(/-/g, '');
        if (uppercase.checked) value = value.toUpperCase();
        return value;
      });

      output.set(values.join('\n'));
    };

    const generateBtn = btn('Generate', generate, { size: 'sm' });

    root.append(
      panel('Options',
        h('div', { class: 'cols cols-3' },
          field('How many', count),
          field('Format', h('div', { class: 'stack-sm' },
            h('label', { class: 'check' }, uppercase, h('span', { text: 'Uppercase' })),
            h('label', { class: 'check' }, hyphens, h('span', { text: 'Keep hyphens' }))
          ))
        ),
        h('div', { class: 'btn-row' }, generateBtn)
      ),
      output.el
    );

    generate();
  }
};

function decodeBase64Url(part) {
  const padded = part.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4;
  const base64 = pad ? padded + '='.repeat(4 - pad) : padded;
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function timeClaim(value) {
  if (!Number.isFinite(Number(value))) return null;
  const date = new Date(Number(value) * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

const jwtTool = {
  id: 'jwt',
  name: 'JWT decoder',
  roles: ['web'],
  blurb: 'Decode a JWT header and payload, with readable timestamps.',
  keywords: ['jwt', 'token', 'json web token', 'decode', 'auth', 'claims', 'exp'],
  icon: 'key',

  render(root) {
    const area = textarea({
      rows: 5,
      spellcheck: 'false',
      class: 'input-mono',
      placeholder: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…'
    });

    const error = h('p', { class: 'error', hidden: true });
    const headerOutput = outputBox({ label: 'Header' });
    const payloadOutput = outputBox({ label: 'Payload' });
    const claimTable = h('div', { class: 'table-wrap' });

    const clear = () => {
      headerOutput.set('');
      payloadOutput.set('');
      claimTable.replaceChildren();
    };

    const update = debounce(() => {
      const token = area.value.trim();
      error.hidden = true;

      if (!token) {
        clear();
        return;
      }

      const parts = token.split('.');
      if (parts.length < 2) {
        clear();
        error.hidden = false;
        error.textContent = 'A JWT has three dot-separated parts. This one has fewer than two.';
        return;
      }

      let header;
      let payload;
      try {
        header = JSON.parse(decodeBase64Url(parts[0]));
        payload = JSON.parse(decodeBase64Url(parts[1]));
      } catch {
        clear();
        error.hidden = false;
        error.textContent = 'The header or payload is not valid Base64URL-encoded JSON.';
        return;
      }

      const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
      if (!isObject(header) || !isObject(payload)) {
        clear();
        error.hidden = false;
        error.textContent = 'The header and payload must both be JSON objects.';
        return;
      }

      headerOutput.set(JSON.stringify(header, null, 2));
      payloadOutput.set(JSON.stringify(payload, null, 2));

      const claims = ['exp', 'iat', 'nbf', 'iss', 'aud', 'sub'];
      const rows = [];

      for (const claim of claims) {
        if (payload[claim] === undefined) continue;
        const raw = payload[claim];

        if (claim === 'exp' || claim === 'iat' || claim === 'nbf') {
          const date = timeClaim(raw);
          let status = '';
          if (date) {
            if (claim === 'exp') status = date.getTime() < Date.now() ? 'expired' : 'valid';
            rows.push(h('tr', {},
              h('td', { text: claim }),
              h('td', { class: 'num', text: String(raw) }),
              h('td', { text: date.toUTCString() }),
              h('td', {}, status ? badge(status, status === 'expired' ? 'fail' : 'pass') : '')
            ));
          }
          continue;
        }

        rows.push(h('tr', {},
          h('td', { text: claim }),
          h('td', { class: 'num', text: typeof raw === 'string' ? raw : JSON.stringify(raw) }),
          h('td', { text: '' }),
          h('td', { text: '' })
        ));
      }

      if (rows.length) {
        claimTable.replaceChildren(
          h('table', { class: 'table' },
            h('thead', {}, h('tr', {},
              h('th', { text: 'Claim' }),
              h('th', { text: 'Value' }),
              h('th', { text: 'Readable' }),
              h('th', { text: 'Status' })
            )),
            h('tbody', {}, ...rows)
          )
        );
      } else {
        claimTable.replaceChildren(h('p', { class: 'small muted', text: 'No exp, iat, nbf, iss, aud, or sub claims.' }));
      }
    }, 160);

    area.addEventListener('input', update);

    root.append(
      panel('Token', area, error),
      h('div', { class: 'cols cols-2' }, headerOutput.el, payloadOutput.el),
      panel('Time claims', claimTable),
      note('Decoding is not verification. The signature is not checked here, and this tool cannot tell you whether the token is trustworthy.', { warn: true })
    );

    update();
  }
};

const sequenceTool = {
  id: 'sequence',
  name: 'Sequence & test data',
  roles: ['web', 'enablement'],
  blurb: 'Ranges, primes, Fibonacci, and random sets for test data.',
  keywords: ['sequence', 'range', 'primes', 'fibonacci', 'random', 'numbers', 'test data', 'mock'],
  icon: 'sequence',

  render(root) {
    const mode = select([
      ['range', 'Number range'],
      ['parity', 'Even or odd'],
      ['primes', 'Primes up to'],
      ['fibonacci', 'Fibonacci'],
      ['random', 'Random integers']
    ], { value: 'range' });

    const format = select([
      ['comma', 'Comma separated'],
      ['lines', 'One per line'],
      ['json', 'JSON array']
    ], { value: 'comma' });

    const rangeStart = input({ type: 'number', value: '1', step: 'any', class: 'input-mono' });
    const rangeEnd = input({ type: 'number', value: '10', step: 'any', class: 'input-mono' });
    const rangeStep = input({ type: 'number', value: '1', step: 'any', class: 'input-mono' });

    const parityStart = input({ type: 'number', value: '1', step: '1', class: 'input-mono' });
    const parityEnd = input({ type: 'number', value: '20', step: '1', class: 'input-mono' });
    const parityKind = select([['even', 'Even'], ['odd', 'Odd']], { value: 'even' });

    const primeLimit = input({ type: 'number', value: '100', min: '2', step: '1', class: 'input-mono' });
    const fibCount = input({ type: 'number', value: '12', min: '1', step: '1', class: 'input-mono' });

    const randomCount = input({ type: 'number', value: '10', min: '1', step: '1', class: 'input-mono' });
    const randomMin = input({ type: 'number', value: '1', step: '1', class: 'input-mono' });
    const randomMax = input({ type: 'number', value: '100', step: '1', class: 'input-mono' });
    const randomUnique = h('input', { type: 'checkbox' });

    const fields = h('div', { class: 'cols cols-3' });
    const error = h('p', { class: 'error', hidden: true });
    const output = outputBox({ label: 'Values' });
    const countLabel = h('span', { class: 'mono small muted' });

    const fieldSets = {
      range: [
        field('Start', rangeStart),
        field('End', rangeEnd),
        field('Step', rangeStep)
      ],
      parity: [
        field('Start', parityStart),
        field('End', parityEnd),
        field('Keep', parityKind)
      ],
      primes: [
        field('Upper limit', primeLimit)
      ],
      fibonacci: [
        field('How many', fibCount)
      ],
      random: [
        field('How many', randomCount),
        field('Min', randomMin),
        field('Max', randomMax),
        field('Unique only', h('label', { class: 'check' }, randomUnique, h('span', { text: 'No repeats' })))
      ]
    };

    const renderFields = () => {
      fields.replaceChildren(...fieldSets[mode.value]);
    };

    const generate = () => {
      error.hidden = true;
      let values = [];

      try {
        switch (mode.value) {
          case 'range':
            values = rangeValues(Number(rangeStart.value), Number(rangeEnd.value), Number(rangeStep.value));
            break;
          case 'parity': {
            const all = rangeValues(Number(parityStart.value), Number(parityEnd.value), 1);
            values = all.filter((value) => (parityKind.value === 'even' ? value % 2 === 0 : Math.abs(value % 2) === 1));
            break;
          }
          case 'primes':
            values = primesUpTo(Number(primeLimit.value));
            break;
          case 'fibonacci':
            values = fibonacci(Number(fibCount.value));
            break;
          case 'random':
            values = randomInts(
              Number(randomCount.value),
              Number(randomMin.value),
              Number(randomMax.value),
              randomUnique.checked
            );
            break;
          default:
            break;
        }

        const text = format.value === 'comma'
          ? values.join(', ')
          : format.value === 'lines'
            ? values.join('\n')
            : JSON.stringify(values);

        output.set(text);
        countLabel.textContent = `${values.length} value${values.length === 1 ? '' : 's'}`;
      } catch (err) {
        output.set('');
        countLabel.textContent = '';
        error.hidden = false;
        error.textContent = err.message;
      }
    };

    mode.addEventListener('change', () => {
      renderFields();
      generate();
    });
    format.addEventListener('change', generate);
    for (const node of [rangeStart, rangeEnd, rangeStep, parityStart, parityEnd, parityKind, primeLimit, fibCount, randomCount, randomMin, randomMax, randomUnique]) {
      node.addEventListener('input', debounce(generate, 180));
      node.addEventListener('change', generate);
    }

    const generateBtn = btn('Generate', generate, { size: 'sm' });

    root.append(
      panel('Options',
        h('div', { class: 'cols cols-2' },
          field('Sequence', mode),
          field('Output format', format)
        ),
        fields,
        h('div', { class: 'btn-row' }, generateBtn),
        error
      ),
      output.el,
      h('div', { class: 'row' }, countLabel),
      note('Caps: 1,000 sequence values, primes up to 100,000, 200 Fibonacci terms, 500 random integers. Fibonacci uses BigInt, so large terms stay exact.')
    );

    renderFields();
    generate();
  }
};

export const devTools = [hashTool, uuidTool, jwtTool, sequenceTool];
