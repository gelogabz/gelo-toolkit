/* A small Markdown reader for the converter tool. Pure functions only.
   Covers the subset that turns up in docs, READMEs, and AI output: ATX
   headings, paragraphs, fenced code, blockquotes, ordered and unordered lists
   nested by indentation, GFM tables, horizontal rules, and the usual inline
   marks. Setext headings, reference links, footnotes, and raw HTML are not
   interpreted; raw HTML is kept as literal text. */

import { escapeHtml } from './data.js';

const HEADING = /^(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/;
const FENCE = /^[ \t]*(`{3,}|~{3,})[ \t]*([^`]*)$/;
const RULE = /^[ \t]{0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/;
const LIST_ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+)(.*)$/;
const QUOTE = /^[ \t]{0,3}>[ \t]?(.*)$/;
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!>~|]/;

/* --------------------------------------------------------------------------
   Block parsing
   -------------------------------------------------------------------------- */

export function parseMarkdown(source) {
  const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  return parseBlocks(lines);
}

function parseBlocks(lines) {
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1][0];
      const closing = new RegExp(`^[ \\t]*${marker}{3,}[ \\t]*$`);
      const body = [];
      i++;
      while (i < lines.length && !closing.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', lang: fence[2].trim(), text: body.join('\n') });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, children: parseInline(heading[2]) });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const body = [];
      while (i < lines.length && lines[i].trim() && QUOTE.test(lines[i])) {
        body.push(QUOTE.exec(lines[i])[1]);
        i++;
      }
      blocks.push({ type: 'blockquote', blocks: parseBlocks(body) });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const list = parseList(lines, i);
      blocks.push(list.block);
      i = list.next;
      continue;
    }

    if (isTableStart(lines, i)) {
      const table = parseTable(lines, i);
      blocks.push(table.block);
      i = table.next;
      continue;
    }

    const body = [];
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i)) {
      body.push(lines[i].trimStart());
      i++;
    }

    if (body.length) blocks.push({ type: 'paragraph', children: parseInline(body.join('\n')) });
    else i++;
  }

  return blocks;
}

function startsBlock(lines, i) {
  const line = lines[i];
  return FENCE.test(line)
    || HEADING.test(line)
    || RULE.test(line)
    || QUOTE.test(line)
    || LIST_ITEM.test(line)
    || isTableStart(lines, i);
}

function indentWidth(text) {
  let width = 0;
  for (const ch of text) {
    if (ch === ' ') width += 1;
    else if (ch === '\t') width += 4;
    else break;
  }
  return width;
}

function dedent(line, columns) {
  let removed = 0;
  let index = 0;
  while (index < line.length && removed < columns) {
    const ch = line[index];
    if (ch === ' ') removed += 1;
    else if (ch === '\t') removed += 4;
    else break;
    index++;
  }
  return line.slice(index);
}

function matchListItem(line) {
  const match = LIST_ITEM.exec(line);
  if (!match) return null;
  const marker = match[2];
  const ordered = /^\d/.test(marker);
  return {
    indent: match[1],
    prefixWidth: indentWidth(match[1]) + marker.length + indentWidth(match[3]),
    ordered,
    number: ordered ? Number(marker.slice(0, -1)) : 1,
    text: match[4]
  };
}

function parseList(lines, start) {
  const first = matchListItem(lines[start]);
  const baseIndent = indentWidth(first.indent);
  const ordered = first.ordered;
  const items = [];
  let i = start;

  while (i < lines.length) {
    const item = matchListItem(lines[i]);

    if (!item) {
      /* A blank line only continues the list when another item follows. */
      if (!lines[i].trim()) {
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        const after = j < lines.length ? matchListItem(lines[j]) : null;
        if (after && indentWidth(after.indent) === baseIndent && after.ordered === ordered) {
          i = j;
          continue;
        }
      }
      break;
    }

    if (indentWidth(item.indent) !== baseIndent || item.ordered !== ordered) break;

    const content = [item.text];
    i++;

    while (i < lines.length) {
      const line = lines[i];

      if (!line.trim()) {
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j >= lines.length) break;
        const nextItem = matchListItem(lines[j]);
        const deeper = indentWidth(lines[j]) >= item.prefixWidth
          && !(nextItem && indentWidth(nextItem.indent) <= baseIndent);
        if (!deeper) break;
        content.push('');
        i = j;
        continue;
      }

      const nextItem = matchListItem(line);
      if (nextItem && indentWidth(nextItem.indent) <= baseIndent) break;
      if (indentWidth(line) < item.prefixWidth) break;
      content.push(dedent(line, item.prefixWidth));
      i++;
    }

    items.push({ blocks: parseBlocks(content) });
  }

  return { block: { type: 'list', ordered, start: ordered ? first.number : 1, items }, next: i };
}

function splitTableRow(line) {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);

  const cells = [];
  let buffer = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && text[i + 1] === '|') {
      buffer += '|';
      i++;
      continue;
    }
    if (ch === '|') {
      cells.push(buffer);
      buffer = '';
      continue;
    }
    buffer += ch;
  }
  cells.push(buffer);
  return cells;
}

function isDividerRow(line) {
  if (!line.includes('-')) return false;
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell.trim()));
}

function isTableStart(lines, i) {
  if (i + 1 >= lines.length) return false;
  if (!lines[i].includes('|')) return false;
  return isDividerRow(lines[i + 1]);
}

function parseTable(lines, start) {
  const head = splitTableRow(lines[start]).map((cell) => parseInline(cell.trim()));
  const aligns = splitTableRow(lines[start + 1]).map((cell) => {
    const text = cell.trim();
    const left = text.startsWith(':');
    const right = text.endsWith(':');
    if (left && right) return 'center';
    return right ? 'right' : 'left';
  });

  const rows = [];
  let i = start + 2;
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
    const cells = splitTableRow(lines[i]).map((cell) => parseInline(cell.trim()));
    while (cells.length < head.length) cells.push([]);
    rows.push(cells.slice(0, head.length));
    i++;
  }

  return { block: { type: 'table', head, aligns, rows }, next: i };
}

/* --------------------------------------------------------------------------
   Inline parsing
   -------------------------------------------------------------------------- */

function parseInline(text) {
  const nodes = [];
  let buffer = '';
  let i = 0;

  const flush = () => {
    if (buffer) {
      nodes.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    if (ch === '\\' && i + 1 < text.length && ESCAPABLE.test(text[i + 1])) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    if (ch === '`') {
      const ticks = /^`+/.exec(text.slice(i))[0];
      const close = text.indexOf(ticks, i + ticks.length);
      if (close !== -1) {
        flush();
        nodes.push({ type: 'code', value: text.slice(i + ticks.length, close).trim() });
        i = close + ticks.length;
        continue;
      }
    }

    if (ch === '!' && text[i + 1] === '[') {
      const image = readLink(text, i + 1);
      if (image) {
        flush();
        nodes.push({ type: 'image', href: safeUrl(image.dest), alt: inlinePlain(parseInline(image.label)) });
        i = image.end;
        continue;
      }
    }

    if (ch === '[') {
      const link = readLink(text, i);
      if (link) {
        flush();
        nodes.push({ type: 'link', href: safeUrl(link.dest), children: parseInline(link.label) });
        i = link.end;
        continue;
      }
    }

    if (ch === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^>\s]+)>/i.exec(text.slice(i));
      if (auto) {
        flush();
        nodes.push({ type: 'link', href: safeUrl(auto[1]), children: [{ type: 'text', value: auto[1] }] });
        i += auto[0].length;
        continue;
      }
    }

    if (ch === '*' || ch === '_') {
      const emphasis = readEmphasis(text, i);
      if (emphasis) {
        flush();
        nodes.push(emphasis.node);
        i = emphasis.end;
        continue;
      }
    }

    if (ch === '~' && text[i + 1] === '~') {
      const close = text.indexOf('~~', i + 2);
      if (close !== -1) {
        flush();
        nodes.push({ type: 'del', children: parseInline(text.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }

    if (ch === '\n') {
      const hard = /(?: {2,}|\\)$/.test(buffer);
      if (hard) {
        buffer = buffer.replace(/(?: {2,}|\\)$/, '');
        flush();
        nodes.push({ type: 'break' });
      } else {
        buffer += '\n';
      }
      i++;
      continue;
    }

    buffer += ch;
    i++;
  }

  flush();
  return nodes;
}

function matchBracket(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function matchParen(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function readLink(text, start) {
  const close = matchBracket(text, start);
  if (close === -1 || text[close + 1] !== '(') return null;

  const end = matchParen(text, close + 1);
  if (end === -1) return null;

  const label = text.slice(start + 1, close);
  const dest = text
    .slice(close + 2, end)
    .trim()
    .replace(/\s+"[^"]*"$/, '')
    .replace(/\s+'[^']*'$/, '')
    .replace(/^<|>$/g, '');

  return { label, dest, end: end + 1 };
}

function findClosingMarker(text, from, char, len) {
  const needle = char.repeat(len);
  for (let i = from; i <= text.length - len; i++) {
    if (text[i] === '\\') {
      i++;
      continue;
    }
    if (!text.startsWith(needle, i)) continue;
    if (char === '_' && /[\p{L}\p{N}]/u.test(text[i + len] || '')) continue;
    return i;
  }
  return -1;
}

function readEmphasis(text, i) {
  const run = /^(\*{1,3}|_{1,3})/.exec(text.slice(i));
  if (!run) return null;

  const marker = run[1];
  const char = marker[0];
  const len = marker.length;

  /* Underscores inside a word (snake_case) are not emphasis. */
  if (char === '_' && /[\p{L}\p{N}]/u.test(text[i - 1] || '')) return null;

  const close = findClosingMarker(text, i + len, char, len);
  if (close === -1) return null;

  const inner = text.slice(i + len, close);
  if (!inner) return null;

  const children = parseInline(inner);
  let node;
  if (len === 1) node = { type: 'em', children };
  else if (len === 2) node = { type: 'strong', children };
  else node = { type: 'strong', children: [{ type: 'em', children }] };

  return { node, end: close + len };
}

/* Only http(s), mailto, and tel survive, so a pasted javascript: link cannot
   end up in the rich-text output or the preview. */
function safeUrl(url) {
  const value = String(url || '').trim().replace(/[\u0000-\u001f]/g, '');
  if (!value) return '';

  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (!scheme) return value;

  const name = scheme[1].toLowerCase();
  return ['http', 'https', 'mailto', 'tel'].includes(name) ? value : '';
}

/* --------------------------------------------------------------------------
   Renderers
   -------------------------------------------------------------------------- */

export function markdownToPlain(source) {
  const text = renderBlocksPlain(parseMarkdown(source)).replace(/[ \t]+$/gm, '');

  /* Drop surrounding blank lines only. A plain trim() would eat the leading
     indent of a document that starts with a quote or a nested list. */
  const lines = text.split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join('\n');
}

export function markdownToHtml(source) {
  return renderBlocksHtml(parseMarkdown(source));
}

function renderBlocksPlain(blocks, separator = '\n\n') {
  return blocks
    .map(renderBlockPlain)
    .filter((part) => part !== '')
    .join(separator);
}

function renderBlockPlain(block) {
  switch (block.type) {
    case 'heading':
    case 'paragraph':
      return inlinePlain(block.children);
    case 'code':
      return block.text;
    case 'hr':
      return '---';
    case 'blockquote':
      return indentLines(renderBlocksPlain(block.blocks), '  ');
    case 'list':
      return renderListPlain(block);
    case 'table':
      return renderTablePlain(block);
    default:
      return '';
  }
}

const indentLines = (text, prefix) =>
  text.split('\n').map((line) => (line ? prefix + line : line)).join('\n');

function renderListPlain(block) {
  const lines = [];

  block.items.forEach((item, index) => {
    const marker = block.ordered ? `${block.start + index}. ` : '- ';
    const body = renderBlocksPlain(item.blocks, '\n');

    if (!body) {
      lines.push(marker.trimEnd());
      return;
    }

    const bodyLines = body.split('\n');
    lines.push(marker + bodyLines[0]);
    const pad = ' '.repeat(marker.length);
    for (const line of bodyLines.slice(1)) lines.push(line ? pad + line : '');
  });

  return lines.join('\n');
}

function renderTablePlain(block) {
  const rows = [block.head, ...block.rows].map((row) => row.map(inlinePlain));
  const columns = block.head.length;
  const widths = Array.from({ length: columns }, (_, c) =>
    Math.max(1, ...rows.map((row) => (row[c] || '').length))
  );

  const pad = (text, width, align) => {
    const value = text || '';
    const gap = width - value.length;
    if (gap <= 0) return value;
    return align === 'right' ? ' '.repeat(gap) + value : value + ' '.repeat(gap);
  };

  return rows
    .map((row, index) => {
      const line = row
        .map((cell, c) => pad(cell, widths[c], block.aligns[c]))
        .join('  ')
        .trimEnd();

      if (index !== 0) return line;
      const rule = widths.map((width) => '-'.repeat(width)).join('  ');
      return `${line}\n${rule}`;
    })
    .join('\n');
}

function inlinePlain(nodes) {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
        case 'code':
          return node.value;
        case 'strong':
        case 'em':
        case 'del':
          return inlinePlain(node.children);
        case 'link': {
          const label = inlinePlain(node.children);
          if (!node.href || node.href === label) return label || node.href;
          return label ? `${label} (${node.href})` : node.href;
        }
        case 'image': {
          const alt = node.alt || '';
          if (alt && node.href) return `${alt} (${node.href})`;
          return alt || node.href;
        }
        case 'break':
          return '\n';
        default:
          return '';
      }
    })
    .join('');
}

function renderBlocksHtml(blocks) {
  return blocks
    .map(renderBlockHtml)
    .filter((part) => part !== '')
    .join('\n');
}

function renderBlockHtml(block) {
  switch (block.type) {
    case 'heading':
      return `<h${block.level}>${inlineHtml(block.children)}</h${block.level}>`;
    case 'paragraph':
      return `<p>${inlineHtml(block.children)}</p>`;
    case 'code': {
      const lang = block.lang ? ` class="language-${escapeHtml(block.lang)}"` : '';
      return `<pre><code${lang}>${escapeHtml(block.text)}</code></pre>`;
    }
    case 'hr':
      return '<hr>';
    case 'blockquote':
      return `<blockquote>\n${renderBlocksHtml(block.blocks)}\n</blockquote>`;
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      const start = block.ordered && block.start !== 1 ? ` start="${block.start}"` : '';
      const items = block.items
        .map((item) => `<li>${renderItemHtml(item)}</li>`)
        .join('\n');
      return `<${tag}${start}>\n${items}\n</${tag}>`;
    }
    case 'table': {
      const head = block.head
        .map((cell, c) => `<th${alignStyle(block.aligns[c])}>${inlineHtml(cell)}</th>`)
        .join('');
      const body = block.rows
        .map((row) => `<tr>${row.map((cell, c) => `<td${alignStyle(block.aligns[c])}>${inlineHtml(cell)}</td>`).join('')}</tr>`)
        .join('\n');
      return `<table>\n<thead>\n<tr>${head}</tr>\n</thead>\n<tbody>\n${body}\n</tbody>\n</table>`;
    }
    default:
      return '';
  }
}

const alignStyle = (align) => (align && align !== 'left' ? ` style="text-align: ${align}"` : '');

/* A one-paragraph item stays bare, so pasting into a document does not pick up
   the paragraph spacing around every bullet. */
function renderItemHtml(item) {
  const blocks = item.blocks;
  if (blocks.length === 1 && blocks[0].type === 'paragraph') {
    return inlineHtml(blocks[0].children);
  }
  return `\n${renderBlocksHtml(blocks)}\n`;
}

function inlineHtml(nodes) {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'code':
          return `<code>${escapeHtml(node.value)}</code>`;
        case 'strong':
          return `<strong>${inlineHtml(node.children)}</strong>`;
        case 'em':
          return `<em>${inlineHtml(node.children)}</em>`;
        case 'del':
          return `<del>${inlineHtml(node.children)}</del>`;
        case 'link': {
          const inner = inlineHtml(node.children);
          return node.href ? `<a href="${escapeHtml(node.href)}">${inner}</a>` : inner;
        }
        case 'image':
          if (!node.href) return escapeHtml(node.alt || '');
          return `<img src="${escapeHtml(node.href)}" alt="${escapeHtml(node.alt || '')}">`;
        case 'break':
          return '<br>';
        default:
          return '';
      }
    })
    .join('');
}
