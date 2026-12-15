/* Small DOM toolkit shared by every tool. */

import { ICONS } from './icons.js';

let uid = 0;

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;

    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'for') node.htmlFor = value;
    else if (key === 'value') node.value = value;
    else if (key === 'checked' || key === 'disabled' || key === 'selected' || key === 'readOnly' || key === 'multiple') {
      node[key] = value;
    } else if (key.startsWith('on:')) {
      node.addEventListener(key.slice(3), value);
    } else {
      if (typeof value === 'function' && /^on[a-z]+$/.test(key)) {
        throw new Error(`Handler key "${key}" does nothing. Write "on:${key.slice(2)}".`);
      }
      node.setAttribute(key, value);
    }
  }

  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }

  return node;
}

export function icon(name, extraClass = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `icon ${extraClass}`.trim());
  svg.innerHTML = ICONS[name] || ICONS.grid;
  return svg;
}

export function field(labelText, control, hint) {
  const fieldEl = h('div', { class: 'field' });
  const label = h('label', { class: 'field-label' });
  const name = typeof labelText === 'string' ? labelText : String(labelText?.textContent || '');

  if (typeof labelText === 'string') label.textContent = labelText;
  else if (labelText) label.append(labelText);

  if (control.matches?.('input, select, textarea')) {
    const id = control.id || `field-${++uid}`;
    control.id = id;
    label.htmlFor = id;
  } else {
    control.setAttribute('role', 'group');
    control.setAttribute('aria-label', name);
  }

  fieldEl.append(label, control);
  if (hint) fieldEl.append(h('p', { class: 'field-hint', text: hint }));
  return fieldEl;
}

export function input(attrs = {}) {
  return h('input', { type: 'text', ...attrs, class: `input ${attrs.class || ''}`.trim() });
}

export function textarea(attrs = {}) {
  const node = h('textarea', { ...attrs, class: `input ${attrs.class || ''}`.trim() });
  if (attrs.value != null) node.value = attrs.value;
  return node;
}

export function select(options, attrs = {}) {
  const node = h('select', { ...attrs, class: `input select ${attrs.class || ''}`.trim() });
  for (const option of options) {
    const value = Array.isArray(option) ? option[0] : option.value;
    const label = Array.isArray(option) ? option[1] : option.label;
    node.append(h('option', { value, text: label }));
  }
  if (attrs.value != null) node.value = attrs.value;
  return node;
}

export function btn(label, onClick, { variant = '', size = '', type = 'button', title } = {}) {
  const classes = ['btn'];
  if (variant) classes.push(`btn-${variant}`);
  if (size) classes.push(`btn-${size}`);
  const node = h('button', { type, class: classes.join(' '), title });

  for (const child of Array.isArray(label) ? label : [label]) {
    if (child == null) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }

  if (onClick) node.addEventListener('click', onClick);
  return node;
}

export async function copyText(text) {
  const value = String(text);
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const helper = h('textarea', { readonly: true });
  helper.value = value;
  helper.style.position = 'fixed';
  helper.style.top = '-1000px';
  helper.style.opacity = '0';
  document.body.append(helper);
  helper.select();
  const ok = document.execCommand('copy');
  helper.remove();
  if (!ok) throw new Error('Copy failed');
}

/** Copy as rich text so a paste into a document keeps the formatting.
    Returns false when the browser could not do it and plain text was used. */
export async function copyRich(html, plain) {
  if (navigator.clipboard?.write && window.ClipboardItem && window.isSecureContext) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        })
      ]);
      return true;
    } catch {
      /* Rich copy is unavailable here; fall back to plain text. */
    }
  }

  await copyText(plain);
  return false;
}

export function copyButton(getText, label = 'Copy') {
  const node = btn([icon('copy'), h('span', { text: label })], async () => {
    try {
      await copyText(getText());
      toast('Copied to clipboard');
    } catch {
      toast('Copy failed. Select the text instead.');
    }
  }, { variant: 'ghost', size: 'sm' });
  node.setAttribute('aria-label', `Copy ${label === 'Copy' ? 'to clipboard' : label}`);
  return node;
}

export function outputBox({ label = 'Result' } = {}) {
  const pre = h('pre', { tabindex: '0' });
  const el = h('div', { class: 'output' },
    h('div', { class: 'output-head' },
      h('span', { class: 'output-label', text: label }),
      copyButton(() => pre.textContent)
    ),
    pre
  );

  return {
    el,
    pre,
    set(value) {
      pre.textContent = value == null ? '' : String(value);
    }
  };
}

export function stats(items) {
  return h('div', { class: 'stats' },
    items.map((item) =>
      h('div', { class: 'stat' },
        h('b', { text: item.value }),
        h('span', { text: item.label })
      )
    )
  );
}

export function badge(text, tone = '') {
  return h('span', { class: `badge ${tone ? `badge-${tone}` : ''}`.trim(), text });
}

export function note(text, { warn = false } = {}) {
  return h('div', { class: `note ${warn ? 'note-warn' : ''}`.trim() }, h('p', { text }));
}

export function panel(title, ...children) {
  const el = h('section', { class: 'panel' });
  if (title) {
    const head = h('div', { class: 'panel-head' });
    head.append(typeof title === 'string' ? h('h2', { class: 'panel-title', text: title }) : title);
    el.append(head);
  }
  el.append(...children.filter(Boolean));
  return el;
}

export function debounce(fn, wait = 120) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[index]}`;
}

export function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = h('a', { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let toastTimer = null;

export function toast(message) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = message;
  node.dataset.show = 'true';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.dataset.show = 'false';
  }, 1800);
}

/** True when the keystroke belongs to a form field and should not be hijacked. */
export function isTypingTarget(target) {
  if (!target || typeof target.tagName !== 'string') return false;
  return target.tagName === 'INPUT'
    || target.tagName === 'TEXTAREA'
    || target.tagName === 'SELECT'
    || target.isContentEditable === true;
}
