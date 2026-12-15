/* Web tools: meta tags, image conversion, aspect ratios. */

import { aspectRatio, scaleToWidth, scaleToHeight } from '../lib/misc.js';
import { escapeHtml } from '../lib/data.js';
import {
  h, icon, field, input, select, btn, panel, outputBox, copyButton,
  note, toast, formatBytes, debounce, download
} from '../ui.js';

function safeHost(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value.replace(/^https?:\/\//, '').split('/')[0] || 'example.com';
  }
}

const metaTool = {
  id: 'meta-tags',
  name: 'Meta & Open Graph tags',
  roles: ['web', 'writing'],
  blurb: 'Fill the fields once; copy a complete set of meta and social tags.',
  keywords: ['meta', 'open graph', 'og', 'twitter', 'seo', 'social', 'head', 'html'],
  icon: 'tag',

  render(root) {
    const title = input({ placeholder: 'Leave Nothing, a Philippine nature journal' });
    const description = input({ placeholder: 'A short description of the page, kept under 160 characters.' });
    const url = input({ placeholder: 'https://example.com/journal/post', class: 'input-mono' });
    const image = input({ placeholder: 'https://example.com/og.png', class: 'input-mono' });
    const siteName = input({ placeholder: 'Leave Nothing' });
    const twitter = input({ placeholder: '@gelogabz', class: 'input-mono' });
    const type = select([
      ['website', 'Website'],
      ['article', 'Article'],
      ['profile', 'Profile']
    ], { value: 'website' });
    const themePicker = h('input', { type: 'color', class: 'swatch-input', value: '#0c1117', 'aria-label': 'Theme color' });
    const themeText = input({ value: '#0c1117', class: 'input-mono', spellcheck: 'false' });

    const output = outputBox({ label: 'Tags' });
    const searchPreview = h('div', { class: 'search-preview' });
    const ogCard = h('div', { class: 'og-card' });
    const ogImage = h('div', { class: 'og-img', text: '1200 × 630 image' });
    const ogBody = h('div', { class: 'og-body' });
    ogCard.append(ogImage, ogBody);

    const build = () => {
      const values = {
        title: title.value.trim(),
        description: description.value.trim(),
        url: url.value.trim(),
        image: image.value.trim(),
        siteName: siteName.value.trim(),
        twitter: twitter.value.trim(),
        theme: themeText.value.trim(),
        type: type.value
      };

      const tags = [];
      if (values.title) tags.push(`<title>${escapeHtml(values.title)}</title>`);
      if (values.description) tags.push(`<meta name="description" content="${escapeHtml(values.description)}">`);
      if (values.url) tags.push(`<link rel="canonical" href="${escapeHtml(values.url)}">`);
      if (values.theme) tags.push(`<meta name="theme-color" content="${escapeHtml(values.theme)}">`);

      tags.push('');
      tags.push('<!-- Open Graph -->');
      tags.push(`<meta property="og:type" content="${values.type}">`);
      if (values.siteName) tags.push(`<meta property="og:site_name" content="${escapeHtml(values.siteName)}">`);
      if (values.title) tags.push(`<meta property="og:title" content="${escapeHtml(values.title)}">`);
      if (values.description) tags.push(`<meta property="og:description" content="${escapeHtml(values.description)}">`);
      if (values.url) tags.push(`<meta property="og:url" content="${escapeHtml(values.url)}">`);
      if (values.image) tags.push(`<meta property="og:image" content="${escapeHtml(values.image)}">`);

      tags.push('');
      tags.push('<!-- Twitter / X -->');
      tags.push(`<meta name="twitter:card" content="${values.image ? 'summary_large_image' : 'summary'}">`);
      if (values.twitter) {
        const handle = values.twitter.startsWith('@') ? values.twitter : `@${values.twitter}`;
        tags.push(`<meta name="twitter:site" content="${escapeHtml(handle)}">`);
      }
      if (values.title) tags.push(`<meta name="twitter:title" content="${escapeHtml(values.title)}">`);
      if (values.description) tags.push(`<meta name="twitter:description" content="${escapeHtml(values.description)}">`);
      if (values.image) tags.push(`<meta name="twitter:image" content="${escapeHtml(values.image)}">`);

      output.set(tags.join('\n').replace(/\n{3,}/g, '\n\n').trim());

      const host = safeHost(values.url || 'example.com');
      const previewTitle = values.title || 'Page title';
      const previewDescription = values.description || 'A short description of the page, kept under 160 characters.';

      searchPreview.replaceChildren(
        h('div', { class: 'sp-url', text: `${host} › ${values.url ? values.url.split('/').filter(Boolean).slice(-1)[0] || 'page' : 'page'}` }),
        h('div', { class: 'sp-title', text: previewTitle }),
        h('div', { class: 'sp-desc', text: previewDescription })
      );

      ogImage.replaceChildren();
      if (values.image) {
        const img = h('img', {
          src: values.image,
          alt: '',
          style: 'width:100%;height:100%;object-fit:cover;display:block'
        });
        img.addEventListener('error', () => {
          img.remove();
          ogImage.textContent = 'Image could not load';
        });
        ogImage.append(img);
      } else {
        ogImage.textContent = '1200 × 630 image';
      }

      ogBody.replaceChildren(
        h('div', { class: 'og-domain', text: host }),
        h('div', { class: 'og-title', text: previewTitle }),
        h('div', { class: 'og-desc', text: previewDescription })
      );
    };

    const update = debounce(build, 120);
    for (const node of [title, description, url, image, siteName, twitter, themeText]) {
      node.addEventListener('input', update);
    }
    type.addEventListener('change', build);
    themePicker.addEventListener('input', () => {
      themeText.value = themePicker.value;
      build();
    });
    themeText.addEventListener('input', () => {
      if (/^#[0-9a-f]{6}$/i.test(themeText.value)) themePicker.value = themeText.value;
      update();
    });

    root.append(
      panel('Page',
        h('div', { class: 'cols cols-2' },
          field('Page title', title),
          field('Site name', siteName),
          field('Description', description),
          field('Canonical URL', url),
          field('Social image URL', image),
          field('Twitter / X handle', twitter),
          field('Open Graph type', type),
          field('Theme color', h('div', { class: 'color-row' }, themePicker, themeText))
        ),
        note('Character targets: titles around 60, descriptions around 155. The previews below use your real values.')
      ),
      panel('Previews',
        h('div', { class: 'preview-grid' },
          h('div', { class: 'stack-sm' }, h('span', { class: 'field-label', text: 'Search result' }), searchPreview),
          h('div', { class: 'stack-sm' }, h('span', { class: 'field-label', text: 'Social card' }), ogCard)
        )
      ),
      output.el
    );

    build();
  }
};

function loadBitmap(file) {
  if ('createImageBitmap' in window) return createImageBitmap(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read that image.'));
    };
    img.src = objectUrl;
  });
}

const imageTool = {
  id: 'image-converter',
  name: 'Image resizer & converter',
  roles: ['web', 'writing', 'enablement'],
  blurb: 'Resize and re-encode to WebP, JPEG, or PNG without uploading anything.',
  keywords: ['image', 'resize', 'convert', 'webp', 'jpeg', 'png', 'compress', 'optimize', 'photos'],
  icon: 'image',

  render(root) {
    const fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true });
    const drop = h('label', { class: 'drop' },
      icon('upload'),
      h('strong', { text: 'Drop images here' }),
      h('small', { text: 'or click to choose files. Batch friendly.' }),
      fileInput
    );

    const maxWidth = input({ type: 'number', min: '1', step: '1', placeholder: 'Original width', class: 'input-mono' });
    const format = select([
      ['webp', 'WebP'],
      ['jpeg', 'JPEG'],
      ['png', 'PNG']
    ], { value: 'webp' });
    const quality = h('input', { type: 'range', min: '40', max: '100', step: '1', value: '82', class: 'slider', 'aria-label': 'Image quality' });
    const qualityLabel = h('span', { class: 'mono small muted', text: '82%' });
    const background = h('input', { type: 'color', class: 'swatch-input', value: '#ffffff', 'aria-label': 'JPEG background color' });
    const results = h('div', { class: 'file-list' });
    const status = h('p', { class: 'field-hint' });
    const error = h('p', { class: 'error', hidden: true });

    let objectUrls = [];

    const processFiles = async (fileList) => {
      const files = [...fileList].filter((file) => file.type.startsWith('image/'));
      error.hidden = true;

      if (files.length === 0) {
        toast('No images in that drop');
        return;
      }

      for (const url of objectUrls) URL.revokeObjectURL(url);
      objectUrls = [];
      results.replaceChildren();
      status.textContent = `Processing ${files.length} image${files.length === 1 ? '' : 's'}…`;

      for (const file of files) {
        try {
          const row = await processOne(file);
          results.append(row);
        } catch (err) {
          results.append(h('div', { class: 'file-row' },
            h('span'),
            h('div', { class: 'stack-sm' },
              h('div', { class: 'file-name', text: file.name }),
              h('div', { class: 'file-meta', text: err.message })
            )
          ));
        }
      }

      status.textContent = `Finished ${files.length} image${files.length === 1 ? '' : 's'}. Files are generated in this tab and never uploaded.`;
    };

    const encodeOne = async (file, bitmap) => {
      const sourceWidth = bitmap.width;
      const sourceHeight = bitmap.height;
      const target = Number(maxWidth.value) || sourceWidth;
      const scale = Math.min(1, target / sourceWidth);
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));

      if (width * height > 40_000_000) throw new Error('That image is too large to process in one pass.');

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is unavailable in this browser.');

      if (format.value === 'jpeg') {
        context.fillStyle = background.value;
        context.fillRect(0, 0, width, height);
      }

      context.drawImage(bitmap, 0, 0, width, height);

      const mime = `image/${format.value}`;
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error('Encoding failed.'));
        }, mime, format.value === 'png' ? undefined : Number(quality.value) / 100);
      });

      const extension = format.value === 'jpeg' ? 'jpg' : format.value;
      const name = `${file.name.replace(/\.[^.]+$/, '')}.${extension}`;
      const objectUrl = URL.createObjectURL(blob);
      objectUrls.push(objectUrl);

      const savings = file.size ? Math.round((1 - blob.size / file.size) * 100) : 0;
      const change = savings > 0 ? `${savings}% smaller` : `${Math.abs(savings)}% larger`;

      return h('div', { class: 'file-row' },
        h('img', { src: objectUrl, alt: '' }),
        h('div', { class: 'stack-sm' },
          h('div', { class: 'file-name', text: name }),
          h('div', { class: 'file-meta', text: `${sourceWidth}×${sourceHeight} → ${width}×${height} · ${formatBytes(file.size)} → ${formatBytes(blob.size)} · ${change}` })
        ),
        h('a', { class: 'btn btn-ghost btn-sm', href: objectUrl, download: name, text: 'Download' })
      );
    };

    /* Close the decoded image even when the encode step fails. */
    const processOne = async (file) => {
      const bitmap = await loadBitmap(file);
      try {
        return await encodeOne(file, bitmap);
      } finally {
        if (bitmap.close) bitmap.close();
      }
    };

    drop.addEventListener('dragover', (event) => {
      event.preventDefault();
      drop.classList.add('drag');
    });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', (event) => {
      event.preventDefault();
      drop.classList.remove('drag');
      processFiles(event.dataTransfer.files);
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files.length) processFiles(fileInput.files);
      fileInput.value = '';
    });

    quality.addEventListener('input', () => {
      qualityLabel.textContent = `${quality.value}%`;
    });

    const qualityRow = h('div', { class: 'field' },
      h('div', { class: 'row row-between' },
        h('span', { class: 'field-label', text: 'Quality' }),
        qualityLabel
      ),
      quality
    );

    const backgroundRow = field('JPEG background', background);

    const syncFormatRows = () => {
      qualityRow.hidden = format.value === 'png';
      backgroundRow.hidden = format.value !== 'jpeg';
    };

    format.addEventListener('change', syncFormatRows);
    syncFormatRows();

    root.append(
      panel('Images', drop, error, status),
      panel('Output settings',
        h('div', { class: 'cols cols-2' },
          field('Max width (px)', maxWidth, 'Blank keeps the original width. Images are never enlarged.'),
          field('Format', format)
        ),
        backgroundRow,
        qualityRow
      ),
      results
    );
  }
};

const aspectTool = {
  id: 'aspect-ratio',
  name: 'Aspect ratio calculator',
  roles: ['web', 'enablement', 'writing'],
  blurb: 'Simplify a ratio, then scale it to any target width or height.',
  keywords: ['aspect', 'ratio', 'resize', 'video', 'image', 'dimensions', '16:9', 'crop'],
  icon: 'aspect',

  render(root) {
    const width = input({ type: 'number', min: '1', step: 'any', value: '1920', class: 'input-mono' });
    const height = input({ type: 'number', min: '1', step: 'any', value: '1080', class: 'input-mono' });

    const ratioValue = h('div', { class: 'ratio' });
    const decimal = h('span', { class: 'mono small muted' });
    const wrap = h('div', { class: 'aspect-wrap' });
    const box = h('div', { class: 'aspect-box' });
    wrap.append(box);
    const error = h('p', { class: 'error', hidden: true });

    const targetWidth = input({ type: 'number', min: '1', step: 'any', value: '1280', class: 'input-mono' });
    const widthResult = h('div', { class: 'stat' }, h('b', { text: '—' }), h('span', { text: 'New height' }));
    const targetHeight = input({ type: 'number', min: '1', step: 'any', value: '720', class: 'input-mono' });
    const heightResult = h('div', { class: 'stat' }, h('b', { text: '—' }), h('span', { text: 'New width' }));

    const presetRow = h('div', { class: 'btn-row' });

    let current = null;

    function sizeBox() {
      if (!current) return;

      const w = Number(width.value);
      const hgt = Number(height.value);
      const available = wrap.clientWidth || 320;
      const fit = Math.min(available / w, 340 / w, 220 / hgt);

      box.style.width = `${Math.max(1, Math.round(w * fit))}px`;
      box.style.height = `${Math.max(1, Math.round(hgt * fit))}px`;
    }

    function update() {
      const w = Number(width.value);
      const hgt = Number(height.value);
      current = aspectRatio(w, hgt);

      if (!current) {
        error.hidden = false;
        error.textContent = 'Width and height must both be greater than zero.';
        ratioValue.textContent = '—';
        decimal.textContent = '';
        box.replaceChildren();
        widthResult.querySelector('b').textContent = '—';
        heightResult.querySelector('b').textContent = '—';
        return;
      }

      error.hidden = true;
      ratioValue.textContent = current.label;
      decimal.textContent = `${current.decimal.toFixed(3)} : 1`;

      box.replaceChildren(h('span', { text: current.label }));
      sizeBox();

      const byWidth = scaleToWidth(w, hgt, Number(targetWidth.value));
      const byHeight = scaleToHeight(w, hgt, Number(targetHeight.value));

      widthResult.querySelector('b').textContent = byWidth ? `${Math.round(byWidth.height)} px` : '—';
      heightResult.querySelector('b').textContent = byHeight ? `${Math.round(byHeight.width)} px` : '—';
    }

    for (const preset of ['16:9', '4:3', '3:2', '1:1', '21:9', '9:16', '2:3']) {
      const [pw, ph] = preset.split(':');
      presetRow.append(btn(preset, () => {
        width.value = pw;
        height.value = ph;
        update();
      }, { variant: 'ghost', size: 'sm' }));
    }

    width.addEventListener('input', update);
    height.addEventListener('input', update);
    targetWidth.addEventListener('input', update);
    targetHeight.addEventListener('input', update);

    root.append(
      panel('Source dimensions',
        h('div', { class: 'cols cols-2' },
          field('Width (px)', width),
          field('Height (px)', height)
        ),
        h('div', { class: 'row row-between row-wrap' },
          h('div', { class: 'stack-sm' },
            h('span', { class: 'field-label', text: 'Simplified ratio' }),
            ratioValue,
            decimal
          ),
          copyButton(() => current ? current.label : '', 'Copy ratio')
        ),
        presetRow,
        error
      ),
      panel('Shape', wrap),
      panel('Scale',
        h('div', { class: 'cols cols-2' },
          field('Target width (px)', targetWidth),
          widthResult,
          field('Target height (px)', targetHeight),
          heightResult
        )
      )
    );

    const observer = new ResizeObserver(sizeBox);
    observer.observe(wrap);

    update();

    return () => observer.disconnect();
  }
};

export const webTools = [metaTool, imageTool, aspectTool];
