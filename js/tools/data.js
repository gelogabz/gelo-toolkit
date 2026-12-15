/* Data tools: JSON, CSV, diff, encoding. */

import {
  parseJson, sortKeysDeep, jsonToCsv, csvToJson, diffLines,
  base64Encode, base64Decode, escapeHtml, unescapeHtml
} from '../lib/data.js';
import {
  h, field, input, textarea, select, btn, panel, outputBox, copyButton,
  badge, note, download, debounce, formatBytes
} from '../ui.js';

const byteLength = (text) => new TextEncoder().encode(text).length;

const jsonTool = {
  id: 'json-formatter',
  name: 'JSON formatter',
  roles: ['web'],
  blurb: 'Format, minify, sort keys, and find the exact line where parsing broke.',
  keywords: ['json', 'format', 'minify', 'validate', 'pretty', 'sort', 'parse'],
  icon: 'json',

  render(root) {
    const area = textarea({
      rows: 12,
      spellcheck: 'false',
      class: 'input-mono',
      placeholder: 'Paste JSON here…'
    });

    const status = badge('Waiting for input');
    const error = h('p', { class: 'error', hidden: true });
    const summary = h('span', { class: 'mono small muted' });
    const output = outputBox({ label: 'Output' });

    const indent = select([
      ['2', '2 spaces'],
      ['4', '4 spaces'],
      ['tab', 'Tab']
    ], { value: '2' });
    const sortCheck = h('input', { type: 'checkbox' });

    const formatBtn = btn('Format', () => run(false), { size: 'sm' });
    const minifyBtn = btn('Minify', () => run(true), { variant: 'ghost', size: 'sm' });
    const clearBtn = btn('Clear', () => {
      area.value = '';
      output.set('');
      summary.textContent = '';
      validate();
      area.focus();
    }, { variant: 'ghost', size: 'sm' });
    const downloadBtn = btn([h('span', { text: 'Download .json' })], () => {
      if (!output.pre.textContent) return;
      download('data.json', new Blob([output.pre.textContent], { type: 'application/json' }));
    }, { variant: 'ghost', size: 'sm' });

    function validate() {
      if (!area.value.trim()) {
        status.className = 'badge';
        status.textContent = 'Waiting for input';
        error.hidden = true;
        return null;
      }

      const result = parseJson(area.value);
      if (result.ok) {
        status.className = 'badge badge-pass';
        status.textContent = 'Valid JSON';
        error.hidden = true;
        return result;
      }

      status.className = 'badge badge-fail';
      status.textContent = 'Invalid JSON';
      error.hidden = false;
      const where = result.error.line ? `Line ${result.error.line}${result.error.column ? `, column ${result.error.column}` : ''}: ` : '';
      error.textContent = `${where}${result.error.message}`;
      return result;
    }

    function run(minify) {
      const result = validate();
      if (!result || !result.ok) return;

      const value = sortCheck.checked ? sortKeysDeep(result.value) : result.value;
      const indentValue = indent.value === 'tab' ? '\t' : Number(indent.value);
      const text = minify ? JSON.stringify(value) : JSON.stringify(value, null, indentValue);
      output.set(text);

      const before = byteLength(area.value);
      const after = byteLength(text);
      const change = before ? Math.round(((after - before) / before) * 100) : 0;
      summary.textContent = `${formatBytes(before)} → ${formatBytes(after)} (${change > 0 ? '+' : ''}${change}%)`;
    }

    area.addEventListener('input', debounce(() => {
      const result = validate();
      if (result && result.ok) {
        if (output.pre.textContent) run(false);
      } else {
        output.set('');
        summary.textContent = '';
      }
    }, 180));

    area.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        run(false);
      }
    });

    root.append(
      panel('Input',
        area,
        h('div', { class: 'row row-between row-wrap' },
          h('div', { class: 'row row-wrap' }, status, summary),
          h('div', { class: 'row row-wrap' },
            field('Indent', indent),
            h('label', { class: 'check' }, sortCheck, h('span', { text: 'Sort keys' }))
          )
        ),
        h('div', { class: 'btn-row' }, formatBtn, minifyBtn, downloadBtn, clearBtn),
        error,
        h('p', { class: 'field-hint', text: '⌘/Ctrl + Enter formats. Sorting is recursive and keeps array order.' })
      ),
      output.el
    );

    validate();
  }
};

const csvTool = {
  id: 'json-csv',
  name: 'JSON ↔ CSV',
  roles: ['web'],
  blurb: 'Two-way conversion that respects quoted commas and newlines.',
  keywords: ['json', 'csv', 'convert', 'spreadsheet', 'excel', 'table', 'export'],
  icon: 'csv',

  render(root) {
    let mode = 'json2csv';

    const area = textarea({ rows: 12, spellcheck: 'false', class: 'input-mono' });
    const error = h('p', { class: 'error', hidden: true });
    const delimiter = select([
      [',', 'Comma'],
      [';', 'Semicolon'],
      ['\t', 'Tab']
    ], { value: ',' });
    const headerCheck = h('input', { type: 'checkbox', checked: true });
    const headerRow = h('label', { class: 'check' }, headerCheck, h('span', { text: 'First row is a header' }));
    const output = outputBox({ label: 'Output' });

    const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Conversion direction' });
    const buttons = [
      ['json2csv', 'JSON → CSV'],
      ['csv2json', 'CSV → JSON']
    ].map(([value, label]) => {
      const button = h('button', { type: 'button', text: label, 'aria-pressed': String(value === mode) });
      button.addEventListener('click', () => {
        mode = value;
        buttons.forEach((other) => other.button.setAttribute('aria-pressed', String(other.value === mode)));
        updateLabels();
        run();
      });
      return { value, button };
    });
    modeSeg.append(...buttons.map((item) => item.button));

    const inputLabel = h('span', { text: 'JSON input' });
    const outputLabel = output.el.querySelector('.output-label');

    function updateLabels() {
      inputLabel.textContent = mode === 'json2csv' ? 'JSON input' : 'CSV input';
      outputLabel.textContent = mode === 'json2csv' ? 'CSV output' : 'JSON output';
      headerRow.hidden = mode === 'json2csv';
      area.placeholder = mode === 'json2csv'
        ? '[{"name":"Callie","role":"Dog"},{"name":"Gelo","role":"Builder"}]'
        : 'name,role\nCallie,Dog\nGelo,Builder';
    }

    function run() {
      const text = area.value;
      if (!text.trim()) {
        output.set('');
        error.hidden = true;
        return;
      }

      try {
        if (mode === 'json2csv') {
          const parsed = parseJson(text);
          if (!parsed.ok) throw new Error(parsed.error.message);
          output.set(jsonToCsv(parsed.value, delimiter.value));
        } else {
          const data = csvToJson(text, {
            delimiter: delimiter.value,
            hasHeader: headerCheck.checked
          });
          output.set(JSON.stringify(data, null, 2));
        }
        error.hidden = true;
      } catch (err) {
        error.hidden = false;
        error.textContent = err.message;
        output.set('');
      }
    }

    const downloadBtn = btn('Download', () => {
      if (!output.pre.textContent) return;
      const isCsv = mode === 'json2csv';
      download(isCsv ? 'data.csv' : 'data.json', new Blob([output.pre.textContent], {
        type: isCsv ? 'text/csv' : 'application/json'
      }));
    }, { variant: 'ghost', size: 'sm' });

    area.addEventListener('input', debounce(run, 150));
    delimiter.addEventListener('change', run);
    headerCheck.addEventListener('change', run);

    root.append(
      panel(null,
        h('div', { class: 'row row-between row-wrap' }, modeSeg, delimiter),
        field(inputLabel, area),
        h('div', { class: 'row row-wrap' }, headerRow, downloadBtn),
        error,
        h('p', { class: 'field-hint', text: 'JSON input needs an array of objects (or an array of arrays). CSV output quotes fields that contain the delimiter, quotes, or newlines.' })
      ),
      output.el
    );

    updateLabels();
  }
};

const diffTool = {
  id: 'diff',
  name: 'Diff checker',
  roles: ['km', 'writing', 'web'],
  blurb: 'Line-by-line comparison with added and removed lines marked.',
  keywords: ['diff', 'compare', 'changes', 'text', 'before', 'after', 'review'],
  icon: 'diff',

  render(root) {
    const before = textarea({ rows: 8, spellcheck: 'false', class: 'input-mono', placeholder: 'Before…' });
    const after = textarea({ rows: 8, spellcheck: 'false', class: 'input-mono', placeholder: 'After…' });
    const error = h('p', { class: 'error', hidden: true });
    const summary = h('div', { class: 'row row-wrap' });
    const view = h('div', { class: 'diff' });
    const copyBtn = copyButton(() => view.dataset.text || '', 'Copy diff');

    const update = () => {
      error.hidden = true;
      if (!before.value && !after.value) {
        view.replaceChildren();
        view.dataset.text = '';
        summary.replaceChildren();
        return;
      }

      try {
        const rows = diffLines(before.value, after.value);
        const added = rows.filter((row) => row.type === 'add').length;
        const removed = rows.filter((row) => row.type === 'del').length;

        summary.replaceChildren(
          badge(`+${added} added`, added ? 'pass' : ''),
          badge(`−${removed} removed`, removed ? 'fail' : '')
        );

        const visible = rows.slice(0, 800);
        view.replaceChildren(
          ...visible.map((row) => {
            const sign = row.type === 'add' ? '+' : row.type === 'del' ? '−' : ' ';
            return h('div', { class: `diff-line ${row.type === 'same' ? '' : row.type}`.trim() },
              h('span', { class: 'n', text: row.type === 'add' ? row.bLine : row.aLine }),
              h('span', { class: 's', text: sign }),
              h('span', { class: 't', text: row.text || ' ' })
            );
          })
        );

        view.dataset.text = rows
          .map((row) => `${row.type === 'add' ? '+' : row.type === 'del' ? '-' : ' '} ${row.text}`)
          .join('\n');

        if (rows.length > 800) {
          view.append(h('div', { class: 'diff-line' },
            h('span', { class: 'n' }),
            h('span', { class: 's', text: '…' }),
            h('span', { class: 't muted', text: `${rows.length - 800} more lines. Copy the diff for all of them.` })
          ));
        }
      } catch (err) {
        error.hidden = false;
        error.textContent = err.message;
        view.replaceChildren();
        summary.replaceChildren();
      }
    };

    const swapBtn = btn('Swap sides', () => {
      const temp = before.value;
      before.value = after.value;
      after.value = temp;
      update();
    }, { variant: 'ghost', size: 'sm' });

    before.addEventListener('input', debounce(update, 160));
    after.addEventListener('input', debounce(update, 160));

    root.append(
      panel('Compare',
        h('div', { class: 'cols cols-2' },
          field('Before', before),
          field('After', after)
        ),
        h('div', { class: 'row row-between row-wrap' },
          summary,
          h('div', { class: 'row row-wrap' }, copyBtn, swapBtn)
        ),
        error
      ),
      view
    );
  }
};

const encodeTool = {
  id: 'encode-decode',
  name: 'Base64, URL & HTML',
  roles: ['web'],
  blurb: 'Base64, URL components, and HTML entities, both directions.',
  keywords: ['base64', 'url', 'encode', 'decode', 'html', 'entities', 'uri', 'escape'],
  icon: 'encode',

  render(root) {
    const area = textarea({ rows: 7, spellcheck: 'false', class: 'input-mono', placeholder: 'Type or paste text…' });
    const error = h('p', { class: 'error', hidden: true });
    const output = outputBox({ label: 'Output' });

    const apply = (fn) => {
      try {
        output.set(fn(area.value));
        error.hidden = true;
      } catch (err) {
        error.hidden = false;
        error.textContent = err.message || 'That input could not be decoded.';
        output.set('');
      }
    };

    const group = (title, encodeLabel, decodeLabel, encodeFn, decodeFn) =>
      panel(title,
        h('div', { class: 'btn-row' },
          btn(encodeLabel, () => apply(encodeFn), { size: 'sm' }),
          btn(decodeLabel, () => apply(decodeFn), { variant: 'ghost', size: 'sm' })
        )
      );

    const useResultBtn = btn('Move result into input', () => {
      if (!output.pre.textContent) return;
      area.value = output.pre.textContent;
      area.focus();
    }, { variant: 'ghost', size: 'sm' });

    root.append(
      panel('Input', area, error),
      group('Base64', 'Encode', 'Decode', base64Encode, base64Decode),
      group('URL component', 'Encode', 'Decode', encodeURIComponent, decodeURIComponent),
      group('HTML entities', 'Escape', 'Unescape', escapeHtml, unescapeHtml),
      output.el,
      h('div', { class: 'btn-row' }, useResultBtn),
      note('Base64 is encoding, not encryption. Anything you paste here stays in this tab.')
    );
  }
};

export const dataTools = [jsonTool, csvTool, diffTool, encodeTool];
