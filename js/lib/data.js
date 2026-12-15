/* JSON, CSV, diffing, and encoding helpers. Pure functions only. */

/**
 * Locate the first syntax error in a JSON string. JSON.parse gives a position
 * on some runtimes but not others, so this scanner fills the gap. Returns the
 * zero-based index of the offending character, or null when the input parses.
 */
function jsonErrorPosition(source) {
  const text = String(source);
  const end = text.length;
  let index = 0;

  const fail = () => {
    throw { position: index };
  };

  const skipWhitespace = () => {
    while (index < end) {
      const ch = text[index];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') index++;
      else break;
    }
  };

  const parseString = () => {
    index++; // opening quote
    while (index < end) {
      const ch = text[index];
      if (ch === '"') {
        index++;
        return;
      }
      if (ch === '\\') {
        index++;
        const escape = text[index];
        if (escape === 'u') {
          for (let i = 1; i <= 4; i++) {
            if (!/[0-9a-f]/i.test(text[index + i] || '')) fail();
          }
          index += 5;
        } else if ('"\\/bfnrt'.includes(escape || '')) {
          index++;
        } else {
          fail();
        }
        continue;
      }
      if (ch < ' ') fail();
      index++;
    }
    fail();
  };

  const parseNumber = () => {
    if (text[index] === '-') index++;
    if (text[index] === '0') index++;
    else if (/[1-9]/.test(text[index] || '')) {
      while (/[0-9]/.test(text[index] || '')) index++;
    } else fail();

    if (text[index] === '.') {
      index++;
      if (!/[0-9]/.test(text[index] || '')) fail();
      while (/[0-9]/.test(text[index] || '')) index++;
    }

    if (text[index] === 'e' || text[index] === 'E') {
      index++;
      if (text[index] === '+' || text[index] === '-') index++;
      if (!/[0-9]/.test(text[index] || '')) fail();
      while (/[0-9]/.test(text[index] || '')) index++;
    }
  };

  const parseLiteral = (word) => {
    for (const expected of word) {
      if (text[index] !== expected) fail();
      index++;
    }
  };

  const parseArray = () => {
    index++; // [
    skipWhitespace();
    if (text[index] === ']') {
      index++;
      return;
    }
    for (;;) {
      parseValue();
      skipWhitespace();
      if (text[index] === ',') {
        index++;
        continue;
      }
      if (text[index] === ']') {
        index++;
        return;
      }
      fail();
    }
  };

  const parseObject = () => {
    index++; // {
    skipWhitespace();
    if (text[index] === '}') {
      index++;
      return;
    }
    for (;;) {
      skipWhitespace();
      if (text[index] !== '"') fail();
      parseString();
      skipWhitespace();
      if (text[index] !== ':') fail();
      index++;
      parseValue();
      skipWhitespace();
      if (text[index] === ',') {
        index++;
        continue;
      }
      if (text[index] === '}') {
        index++;
        return;
      }
      fail();
    }
  };

  const parseValue = () => {
    skipWhitespace();
    const ch = text[index];
    if (ch === '{') return parseObject();
    if (ch === '[') return parseArray();
    if (ch === '"') return parseString();
    if (ch === 't') return parseLiteral('true');
    if (ch === 'f') return parseLiteral('false');
    if (ch === 'n') return parseLiteral('null');
    if (ch === '-' || /[0-9]/.test(ch || '')) return parseNumber();
    return fail();
  };

  try {
    parseValue();
    skipWhitespace();
    if (index < end) fail();
    return null;
  } catch (err) {
    if (err && typeof err.position === 'number') return Math.min(err.position, end);
    return null;
  }
}

export function parseJson(text) {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (err) {
    const message = String(err && err.message ? err.message : err);
    let line = null;
    let column = null;

    const positionMatch = message.match(/position\s+(\d+)/i);
    const lineColumnMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);

    let position = null;
    if (lineColumnMatch) {
      line = Number(lineColumnMatch[1]);
      column = Number(lineColumnMatch[2]);
    } else if (positionMatch) {
      position = Number(positionMatch[1]);
    } else {
      position = jsonErrorPosition(text);
    }

    if (line == null && position != null) {
      const before = text.slice(0, position);
      line = before.split('\n').length;
      column = position - before.lastIndexOf('\n');
    }

    const cleaned = message
      .replace(/,\s*(?:\.\.\.)?"[\s\S]*"\s+is not valid JSON\s*$/i, '')
      .replace(/\s*(?:in|after) JSON at position \d+.*$/i, '')
      .replace(/\s*\(line \d+ column \d+\)$/i, '')
      .trim();

    return { ok: false, error: { message: cleaned || 'Invalid JSON', line, column } };
  }
}

/** Assign a key without going through the prototype, so names like
    "__proto__" stay ordinary data instead of changing the object. */
function setKey(target, key, value) {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}

export function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      setKey(out, key, sortKeysDeep(value[key]));
    }
    return out;
  }
  return value;
}

/** RFC 4180-ish parser. Quotes only open a field at its start. */
export function parseDelimited(text, delimiter = ',') {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const source = String(text);

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];

    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field === '') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }

  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

export function toCsv(rows, delimiter = ',') {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell == null ? '' : String(cell);
          const needsQuotes = value.includes('"') || value.includes('\n') || value.includes('\r') || value.includes(delimiter);
          return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(delimiter)
    )
    .join('\n');
}

function cellValue(value) {
  if (value == null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function jsonToCsv(data, delimiter = ',') {
  if (!Array.isArray(data)) throw new Error('Expected a JSON array at the top level.');

  if (data.length === 0) return '';

  const allArrays = data.every((item) => Array.isArray(item));
  if (allArrays) {
    const width = Math.max(...data.map((row) => row.length));
    return toCsv(
      data.map((row) => Array.from({ length: width }, (_, i) => cellValue(row[i]))),
      delimiter
    );
  }

  const objects = data.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
  if (objects.length !== data.length) {
    throw new Error('Every item in the array must be an object or every item must be an array.');
  }

  const headers = [];
  for (const item of objects) {
    for (const key of Object.keys(item)) {
      if (!headers.includes(key)) headers.push(key);
    }
  }

  return toCsv(
    [headers, ...objects.map((item) => headers.map((key) => cellValue(item[key])))],
    delimiter
  );
}

export function csvToJson(text, { delimiter = ',', hasHeader = true } = {}) {
  const rows = parseDelimited(text, delimiter);
  if (rows.length === 0) return [];

  if (!hasHeader) return rows;

  const headers = rows[0].map((header, index) => header.trim() || `column_${index + 1}`);
  return rows.slice(1).map((row) => {
    const object = {};
    headers.forEach((header, index) => {
      setKey(object, header, row[index] ?? '');
    });
    return object;
  });
}

export function diffLines(before, after) {
  const toLines = (text) => {
    const source = String(text);
    return source === '' ? [] : source.split('\n');
  };

  const a = toLines(before);
  const b = toLines(after);

  if (a.length * b.length > 4_000_000) {
    throw new Error('Too many lines to compare at once. Split the input into smaller chunks.');
  }

  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  const at = (i, j) => i * width + j;

  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[at(i, j)] = a[i] === b[j]
        ? table[at(i + 1, j + 1)] + 1
        : Math.max(table[at(i + 1, j)], table[at(i, j + 1)]);
    }
  }

  const out = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i], aLine: i + 1, bLine: j + 1 });
      i++;
      j++;
    } else if (table[at(i + 1, j)] >= table[at(i, j + 1)]) {
      out.push({ type: 'del', text: a[i], aLine: i + 1 });
      i++;
    } else {
      out.push({ type: 'add', text: b[j], bLine: j + 1 });
      j++;
    }
  }

  while (i < a.length) {
    out.push({ type: 'del', text: a[i], aLine: i + 1 });
    i++;
  }
  while (j < b.length) {
    out.push({ type: 'add', text: b[j], bLine: j + 1 });
    j++;
  }

  return out;
}

export function base64Encode(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64Decode(text) {
  const clean = String(text).replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => HTML_ENTITIES[ch]);
}

export function unescapeHtml(text) {
  return String(text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&nbsp;/g, '\u00a0')
    .replace(/&amp;/g, '&');
}
