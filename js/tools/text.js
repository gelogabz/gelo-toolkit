/* Text tools: word stats, case conversion, Markdown tables. */

import { wordStats, topKeywords, caseVariants } from '../lib/text.js';
import { parseDelimited } from '../lib/data.js';
import { buildMarkdownTable } from '../lib/misc.js';
import { markdownToPlain, markdownToHtml } from '../lib/markdown.js';
import {
  h, textarea, input, select, btn, panel, copyButton, copyRich, stats, debounce, toast
} from '../ui.js';

const number = (value) => value.toLocaleString('en-US');

function duration(minutes) {
  if (!minutes) return '—';
  if (minutes < 1) return '<1 min';
  return `${Math.round(minutes)} min`;
}

const wordCountTool = {
  id: 'word-count',
  name: 'Word count & reading time',
  roles: ['writing', 'km', 'enablement'],
  blurb: 'Words, characters, reading time, and the terms you lean on too much.',
  keywords: ['words', 'characters', 'reading time', 'essay', 'blog', 'keywords', 'count'],
  icon: 'text',

  render(root) {
    const area = textarea({
      rows: 10,
      placeholder: 'Paste an essay, a README, or a commit message…'
    });

    const counts = h('div');
    const terms = h('div', { class: 'stack-sm' });

    const update = () => {
      const result = wordStats(area.value);

      counts.replaceChildren(
        stats([
          { label: 'Words', value: number(result.words) },
          { label: 'Characters', value: number(result.characters) },
          { label: 'No spaces', value: number(result.charactersNoSpaces) },
          { label: 'Sentences', value: number(result.sentences) },
          { label: 'Paragraphs', value: number(result.paragraphs) },
          { label: 'Reading', value: duration(result.readingMinutes) },
          { label: 'Speaking', value: duration(result.speakingMinutes) }
        ])
      );

      const keywords = topKeywords(area.value, 8);
      if (keywords.length === 0) {
        terms.replaceChildren(h('p', { class: 'small muted', text: 'No repeated terms yet.' }));
      } else {
        terms.replaceChildren(
          ...keywords.map((item) =>
            h('div', { class: 'row row-between' },
              h('span', { text: item.word }),
              h('span', { class: 'mono muted', text: `×${item.count}` })
            )
          )
        );
      }
    };

    area.addEventListener('input', debounce(update, 100));

    root.append(
      panel('Text', area, h('p', { class: 'field-hint', text: 'Reading time assumes 200 words per minute; speaking assumes 130.' })),
      panel('Counts', counts),
      panel('Frequent terms', terms)
    );

    update();
  }
};

const caseTool = {
  id: 'case-converter',
  name: 'Case & slug converter',
  roles: ['writing', 'km'],
  blurb: 'One string, eleven formats: slugs, camelCase, CONSTANTS, and the rest.',
  keywords: ['case', 'slug', 'camel', 'kebab', 'snake', 'pascal', 'uppercase', 'lowercase', 'filename'],
  icon: 'case',

  render(root) {
    const area = textarea({
      rows: 3,
      placeholder: 'Type a title, filename, or phrase…',
      value: 'Gelo’s Toolkit: small tools for web projects'
    });

    const list = h('div', { class: 'stack-sm' });
    const rows = caseVariants(area.value).map((variant) => {
      const value = input({ value: variant.value, readOnly: true, class: 'input-mono', 'aria-label': variant.label });
      const row = h('div', { class: 'case-row' },
        h('span', { class: 'case-label', text: variant.label }),
        value,
        copyButton(() => value.value, 'Copy')
      );
      return { variant, value, row };
    });

    list.append(...rows.map((row) => row.row));

    const update = () => {
      const variants = caseVariants(area.value);
      rows.forEach((row, index) => {
        row.value.value = variants[index].value;
      });
    };

    area.addEventListener('input', update);

    root.append(
      panel('Source text', area),
      panel('Formats', list)
    );
  }
};

const markdownTableTool = {
  id: 'markdown-table',
  name: 'Markdown table builder',
  roles: ['km', 'writing', 'enablement'],
  blurb: 'Paste tab, comma, or pipe-separated rows; get a clean Markdown table.',
  keywords: ['markdown', 'table', 'csv', 'tsv', 'docs', 'readme', 'generate'],
  icon: 'table',

  render(root) {
    const example = [
      'Name\tRole\tNotes',
      'Gelo\tBuilder\tShips things',
      'Callie\tDog\tChief morale officer'
    ].join('\n');

    const area = textarea({ rows: 8, value: example, spellcheck: 'false' });
    const align = select([
      ['left', 'Left'],
      ['center', 'Center'],
      ['right', 'Right']
    ], { value: 'left' });
    const headerCheck = h('input', { type: 'checkbox', checked: true });
    const output = h('pre', { tabindex: '0' });
    const outputBox = h('div', { class: 'output' },
      h('div', { class: 'output-head' },
        h('span', { class: 'output-label', text: 'Markdown' }),
        copyButton(() => output.textContent)
      ),
      output
    );

    const detectDelimiter = (text) => {
      const firstLine = text.split('\n')[0] || '';
      if (firstLine.includes('\t')) return '\t';
      if (firstLine.includes('|')) return '|';
      if (firstLine.includes(';') && !firstLine.includes(',')) return ';';
      return ',';
    };

    const update = () => {
      const delimiter = detectDelimiter(area.value);
      let rows = parseDelimited(area.value, delimiter);

      if (delimiter === '|') {
        rows = rows.map((row) => {
          const copy = [...row];
          if (copy[0] !== undefined && copy[0].trim() === '') copy.shift();
          if (copy.length && copy[copy.length - 1].trim() === '') copy.pop();
          return copy;
        });
      }

      output.textContent = buildMarkdownTable(rows, {
        align: align.value,
        header: headerCheck.checked
      });
    };

    area.addEventListener('input', update);
    align.addEventListener('change', update);
    headerCheck.addEventListener('change', update);

    const clear = btn('Clear', () => {
      area.value = '';
      update();
      area.focus();
    }, { variant: 'ghost', size: 'sm' });

    root.append(
      panel('Rows',
        area,
        h('div', { class: 'row row-wrap' },
          h('label', { class: 'check' }, headerCheck, h('span', { text: 'First row is a header' })),
          align,
          clear
        ),
        h('p', { class: 'field-hint', text: 'Delimiter is detected from the first line: tab, pipe, semicolon, or comma. Quoted fields are respected.' })
      ),
      outputBox
    );

    update();
  }
};

const markdownTextTool = {
  id: 'markdown-text',
  name: 'Markdown to text',
  roles: ['km', 'writing', 'enablement'],
  blurb: 'Strip Markdown to plain text, or convert it to rich text you can paste into a doc.',
  keywords: ['markdown', 'text', 'plain', 'rich', 'strip', 'clean', 'convert', 'ai', 'chatgpt', 'paste', 'doc'],
  icon: 'markdown',

  render(root) {
    const area = textarea({
      rows: 12,
      spellcheck: 'false',
      class: 'input-mono',
      placeholder: '# Paste Markdown here…'
    });

    let mode = 'plain';

    const output = h('pre', { tabindex: '0' });
    const outputLabel = h('span', { class: 'output-label', text: 'Plain text' });
    const preview = h('div', { class: 'rich-preview' });
    const previewWrap = h('div', { class: 'stack-sm' },
      h('span', { class: 'field-label', text: 'Preview' }),
      preview
    );
    const note = h('p', { class: 'field-hint' });
    const statsLine = h('span', { class: 'mono small muted' });

    const copyBtn = btn('Copy', async () => {
      const html = markdownToHtml(area.value);
      const plain = markdownToPlain(area.value);

      if (mode === 'rich') {
        try {
          const rich = await copyRich(html, plain);
          toast(rich ? 'Rich text copied. Paste into your document.' : 'Copied as plain text. Rich copy is unavailable here.');
        } catch {
          toast('Copy failed. Select the text instead.');
        }
        return;
      }

      try {
        await navigator.clipboard.writeText(output.textContent);
        toast('Copied to clipboard');
      } catch {
        toast('Copy failed. Select the text instead.');
      }
    }, { variant: 'ghost', size: 'sm' });

    const resultBox = h('div', { class: 'output' },
      h('div', { class: 'output-head' }, outputLabel),
      output
    );

    const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Output format' });
    const buttons = [
      ['plain', 'Plain text'],
      ['rich', 'Rich text'],
      ['html', 'HTML']
    ].map(([value, label]) => {
      const button = h('button', { type: 'button', text: label, 'aria-pressed': String(value === mode) });
      button.addEventListener('click', () => {
        mode = value;
        buttons.forEach((other) => other.button.setAttribute('aria-pressed', String(other.value === mode)));
        update();
      });
      return { value, button };
    });
    modeSeg.append(...buttons.map((item) => item.button));

    function update() {
      const source = area.value;
      const isEmpty = !source.trim();

      previewWrap.hidden = mode !== 'rich';
      resultBox.hidden = mode === 'rich';
      outputLabel.textContent = mode === 'html' ? 'HTML' : 'Plain text';
      copyBtn.textContent = mode === 'rich' ? 'Copy rich text' : 'Copy';

      if (mode === 'rich') {
        preview.replaceChildren();
        preview.innerHTML = markdownToHtml(source);
      } else {
        output.textContent = mode === 'html' ? markdownToHtml(source) : markdownToPlain(source);
      }

      if (isEmpty) {
        note.textContent = 'Paste Markdown on the left. Rich text copies as formatted content, so it pastes into Docs, Word, or email with headings and bold intact.';
        statsLine.textContent = '';
        return;
      }

      const plain = markdownToPlain(source);
      const words = wordStats(plain).words;
      const blocks = plain.split('\n').filter(Boolean).length;
      statsLine.textContent = `${words} words · ${blocks} lines`;
      note.textContent = mode === 'rich'
        ? 'Copy rich text puts formatted HTML on the clipboard. Paste with Ctrl/Cmd + V into Docs, Word, or an email. Pasting as plain text falls back to the text version.'
        : 'Links keep their URL in brackets so nothing is lost. Raw HTML in the source is treated as literal text.';
    }

    area.addEventListener('input', debounce(update, 120));

    const clearBtn = btn('Clear', () => {
      area.value = '';
      update();
      area.focus();
    }, { variant: 'ghost', size: 'sm' });

    root.append(
      panel('Markdown',
        h('div', { class: 'row row-between row-wrap' }, modeSeg, clearBtn),
        area
      ),
      previewWrap,
      resultBox,
      h('div', { class: 'row row-between row-wrap' }, copyBtn, statsLine),
      note
    );

    update();
  }
};

export const textTools = [wordCountTool, caseTool, markdownTableTool, markdownTextTool];
