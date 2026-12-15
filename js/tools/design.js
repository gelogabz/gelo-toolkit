/* Design tools: contrast, color conversion, fluid type. */

import {
  parseColor, rgbToHex, rgbToHsl, formatRgb, formatHsl, contrastRatio,
  colorRamp, suggestContrast
} from '../lib/color.js';
import { fluidClamp, fluidSizeAt } from '../lib/misc.js';
import {
  h, icon, field, input, btn, panel, outputBox, badge, note, stats
} from '../ui.js';

function colorControl(labelText, initial, onChange) {
  const picker = h('input', {
    type: 'color',
    class: 'swatch-input',
    value: initial,
    'aria-label': `${labelText} color picker`
  });
  const text = input({
    value: initial,
    class: 'input-mono',
    spellcheck: 'false',
    'aria-label': `${labelText} value`
  });

  const el = field(labelText, h('div', { class: 'color-row' }, picker, text));

  picker.addEventListener('input', () => {
    text.value = picker.value;
    onChange();
  });

  text.addEventListener('input', () => {
    const parsed = parseColor(text.value);
    if (parsed) picker.value = rgbToHex(parsed);
    onChange();
  });

  return {
    el,
    get: () => parseColor(text.value),
    set(hex) {
      text.value = hex;
      picker.value = hex;
      onChange();
    }
  };
}

const contrastTool = {
  id: 'contrast',
  name: 'Contrast checker',
  roles: ['web'],
  blurb: 'Score any two colors against WCAG AA and AAA, then get the nearest passing shade.',
  keywords: ['accessibility', 'a11y', 'wcag', 'contrast', 'ratio', 'color', 'text', 'aa', 'aaa'],
  icon: 'contrast',

  render(root) {
    const fg = colorControl('Foreground', '#0f172a', () => update());
    const bg = colorControl('Background', '#f4ecdc', () => update());

    const error = h('p', { class: 'error', hidden: true });
    const ratioValue = h('div', { class: 'ratio' });
    const verdicts = h('div', { class: 'row row-wrap' });
    const preview = h('div', { class: 'contrast-preview' });
    const suggestion = h('div', { class: 'stack-sm' });
    const resultPanel = panel('Result',
      h('div', { class: 'row row-between row-wrap' },
        h('div', { class: 'stack-sm' },
          h('span', { class: 'field-label', text: 'Contrast ratio' }),
          ratioValue
        ),
        verdicts
      ),
      preview
    );
    const suggestionPanel = panel('Nearest passing shade', suggestion);

    const swap = btn([icon('swap'), h('span', { text: 'Swap colors' })], () => {
      const f = fg.get();
      const b = bg.get();
      if (!f || !b) return;
      const fHex = rgbToHex(f);
      const bHex = rgbToHex(b);
      fg.set(bHex);
      bg.set(fHex);
    }, { variant: 'ghost', size: 'sm' });

    const colorPanel = panel('Colors',
      h('div', { class: 'cols cols-2' }, fg.el, bg.el),
      h('div', { class: 'btn-row' }, swap),
      error
    );

    root.append(colorPanel, resultPanel, suggestionPanel);

    function update() {
      const f = fg.get();
      const b = bg.get();

      if (!f || !b) {
        error.hidden = false;
        error.textContent = 'Enter a valid solid color: hex (#0f172a), rgb(15 23 42), or hsl(222 47% 11%). Transparency is not supported.';
        resultPanel.hidden = true;
        suggestionPanel.hidden = true;
        return;
      }

      error.hidden = true;
      resultPanel.hidden = false;

      const ratio = contrastRatio(f, b);
      ratioValue.textContent = `${ratio.toFixed(2)}:1`;

      const checks = [
        ['AA normal', 4.5],
        ['AAA normal', 7],
        ['AA large', 3],
        ['AAA large', 4.5]
      ];
      verdicts.replaceChildren(
        ...checks.map(([label, threshold]) =>
          badge(`${label} ${ratio >= threshold ? 'pass' : 'fail'}`, ratio >= threshold ? 'pass' : 'fail')
        )
      );

      const fgHex = rgbToHex(f);
      const bgHex = rgbToHex(b);
      preview.style.background = bgHex;
      preview.style.color = fgHex;
      preview.replaceChildren(
        h('p', { class: 'preview-large' }, 'Cloud marketplaces move fast.'),
        h('p', { class: 'preview-large-bold' }, 'Contrast is not optional.'),
        h('p', { class: 'preview-normal' }, 'Small body text is where most pages quietly fail WCAG. This sample is set at 14px.'),
        h('span', { class: 'preview-caption', text: `${fgHex} on ${bgHex}` })
      );

      if (ratio >= 4.5) {
        suggestionPanel.hidden = true;
        return;
      }

      suggestionPanel.hidden = false;
      const fixedHex = suggestContrast(f, b, 4.5);
      const fixed = parseColor(fixedHex);
      const fixedRatio = fixed ? contrastRatio(fixed, b) : 0;

      suggestion.replaceChildren(
        h('p', { class: 'small muted', text: 'The foreground fails AA for normal text. This is the closest lightness that passes while keeping hue and saturation.' }),
        h('div', { class: 'row row-wrap' },
          h('span', {
            style: `display:inline-block;width:26px;height:26px;border-radius:6px;border:1px solid var(--swatch-edge);background:${fixedHex}`,
            'aria-hidden': 'true'
          }),
          h('code', { class: 'mono', text: fixedHex }),
          badge(`${fixedRatio.toFixed(2)}:1`, 'pass'),
          btn('Use this color', () => fg.set(fixedHex), { size: 'sm' })
        )
      );
    }

    update();
  }
};

const colorTool = {
  id: 'color',
  name: 'Color converter',
  roles: ['web'],
  blurb: 'Hex, RGB, and HSL, converted both ways, plus a nine-step tint and shade ramp.',
  keywords: ['hex', 'rgb', 'hsl', 'color', 'palette', 'tint', 'shade', 'css'],
  icon: 'palette',

  render(root) {
    const picker = h('input', {
      type: 'color',
      class: 'swatch-input',
      value: '#067647',
      'aria-label': 'Pick a color'
    });
    const text = input({ value: '#067647', class: 'input-mono', spellcheck: 'false' });
    const error = h('p', { class: 'error', hidden: true });
    const output = outputBox({ label: 'Formats' });
    const ramp = h('div', { class: 'ramp' });

    const inputPanel = panel('Color',
      h('div', { class: 'color-row' }, picker, text),
      error
    );
    const rampPanel = panel('Tints and shades',
      h('p', { class: 'small muted', text: 'Click a swatch to make it the base color.' }),
      ramp
    );

    root.append(inputPanel, output.el, rampPanel);

    function update() {
      const parsed = parseColor(text.value);
      if (!parsed) {
        error.hidden = false;
        error.textContent = 'Not a color yet. Try #067647, rgb(6 118 71), or hsl(155 90% 24%). Solid colors only.';
        output.set('');
        ramp.replaceChildren();
        return;
      }

      error.hidden = true;
      const hex = rgbToHex(parsed);
      const hsl = rgbToHsl(parsed);
      picker.value = hex;

      output.set([
        `HEX   ${hex}`,
        `RGB   ${formatRgb(parsed)}`,
        `HSL   ${formatHsl(parsed)}`,
        '',
        `--color: ${hex};`,
        `--color-rgb: ${parsed.r}, ${parsed.g}, ${parsed.b};`,
        `--color-hsl: ${hsl.h}, ${hsl.s}%, ${hsl.l}%;`
      ].join('\n'));

      ramp.replaceChildren(
        ...colorRamp(parsed).map((swatch) =>
          h('div', { class: 'ramp-item' },
            h('button', {
              type: 'button',
              class: 'ramp-swatch',
              style: `background:${swatch}`,
              title: `Use ${swatch}`,
              'aria-label': `Use ${swatch}`,
              'on:click': () => {
                text.value = swatch;
                update();
              }
            }),
            h('span', { class: 'ramp-hex', text: swatch.replace('#', '') })
          )
        )
      );
    }

    picker.addEventListener('input', () => {
      text.value = picker.value;
      update();
    });
    text.addEventListener('input', update);

    update();
  }
};

const fluidTypeTool = {
  id: 'fluid-type',
  name: 'Fluid type calculator',
  roles: ['web'],
  blurb: 'Turn a min and max font size into a clamp() that scales with the viewport.',
  keywords: ['clamp', 'font', 'size', 'typography', 'responsive', 'css', 'vw', 'rem'],
  icon: 'type',

  render(root) {
    const minPx = input({ type: 'number', value: '16', min: '1', step: '1', class: 'input-mono' });
    const maxPx = input({ type: 'number', value: '28', min: '1', step: '1', class: 'input-mono' });
    const minVw = input({ type: 'number', value: '320', min: '1', step: '1', class: 'input-mono' });
    const maxVw = input({ type: 'number', value: '1440', min: '1', step: '1', class: 'input-mono' });
    const basePx = input({ type: 'number', value: '16', min: '1', step: '1', class: 'input-mono' });

    const output = outputBox({ label: 'CSS' });
    const error = h('p', { class: 'error', hidden: true });
    const slider = h('input', {
      type: 'range',
      min: '320',
      max: '1600',
      step: '1',
      value: '768',
      class: 'slider',
      'aria-label': 'Preview viewport width'
    });
    const sliderLabel = h('span', { class: 'mono small muted' });
    const previewText = h('p', {
      style: 'margin:0;font-weight:600;letter-spacing:-0.02em;line-height:1.2;transition:font-size 80ms linear',
      text: 'Fluid type, measured.'
    });

    let last = null;

    const inputPanel = panel('Range',
      h('div', { class: 'cols cols-3' },
        field('Min font size (px)', minPx),
        field('Max font size (px)', maxPx),
        field('Root size (px)', basePx),
        field('Min viewport (px)', minVw),
        field('Max viewport (px)', maxVw)
      ),
      error
    );

    const previewPanel = panel('Preview',
      h('div', { class: 'row row-between row-wrap' }, h('span', { class: 'field-label', text: 'Viewport width' }), sliderLabel),
      slider,
      h('div', { class: 'contrast-preview', style: 'min-height:120px;justify-content:center' }, previewText)
    );

    root.append(inputPanel, output.el, previewPanel);

    function update() {
      try {
        last = fluidClamp({
          minPx: Number(minPx.value),
          maxPx: Number(maxPx.value),
          minVw: Number(minVw.value),
          maxVw: Number(maxVw.value),
          basePx: Number(basePx.value)
        });
        error.hidden = true;
        output.set(`font-size: ${last.css};`);
        updatePreview();
      } catch (err) {
        last = null;
        error.hidden = false;
        error.textContent = err.message;
        output.set('');
        previewText.style.fontSize = '';
        sliderLabel.textContent = '';
      }
    }

    function updatePreview() {
      if (!last) return;
      const viewport = Number(slider.value);
      const size = fluidSizeAt(last, viewport);
      sliderLabel.textContent = `${viewport}px → ${size.toFixed(1)}px`;
      previewText.style.fontSize = `${size}px`;
    }

    for (const node of [minPx, maxPx, minVw, maxVw, basePx]) node.addEventListener('input', update);
    slider.addEventListener('input', updatePreview);

    update();
  }
};

export const designTools = [contrastTool, colorTool, fluidTypeTool];
