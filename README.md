# Gelo's Toolkit

Twenty-four small browser tools I use in my work, grouped by role: Knowledge Management, Enablement / Instructional Design / Training, Web Development (full-stack), Technical Writing / Blogging, and a small Everyday bucket. Contrast checks, color conversion, fluid type math, text counts, case conversion, Markdown tables, Markdown to plain or rich text, JSON and CSV formatting, diffs, Base64/URL/HTML encoding, meta tag generation, image resizing, aspect ratios, unit conversion, currency at live rates, salary conversion across pay periods, percentages, px/rem, a calculator, hashes, UUIDs, JWT decoding, and test-data sequences.

Everything runs in the tab. No uploads, no accounts, no build step. Two tools, the currency converter and the salary converter, ask a public rate service for the latest table; nothing you type is sent.

## Run it locally

```sh
cd gelo-toolkit
python3 -m http.server 8000
```

Open http://localhost:8000. Any static server works; the site is a single `index.html` plus ES modules.

## Tests

The pure logic lives in `js/lib/*.js` with no DOM dependencies, so Node can test it directly.

```sh
npm test
```

No dependencies are installed. `npm test` runs `node --test tests/*.test.mjs`.

## Deploy to GitHub Pages

The site is already shaped for a project page at `https://<user>.github.io/gelo-toolkit/`:

- All asset paths are relative, so the `/gelo-toolkit/` subpath works.
- Navigation is hash-based (`#/tool/contrast`), so no server rewrites or 404 fallback are needed.
- `.nojekyll` stops Jekyll from processing the folder.

Steps:

1. Create the repository, then push this folder's contents to the default branch.
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Wait for the Pages build, then open `https://<user>.github.io/gelo-toolkit/`.

If the repo is named `<user>.github.io`, the same files work at the domain root; nothing needs changing.

## Structure

```
index.html            shell: rail, search, theme toggle, #view
css/tokens.css        color and type tokens for dark and light
css/styles.css        layout, components, tool styles
js/app.js             hash router, search, theme, recent tools
js/registry.js        tool list, role categories, lookups
js/ui.js              DOM helpers: fields, buttons, output boxes, toast
js/icons.js           24×24 SVG icon paths
js/rates.js           shared exchange-rate fetch and cache
js/lib/               pure logic: color, text, data, units, misc, markdown, currency, salary
js/tools/             one module per category, 24 tool definitions
tests/lib.test.mjs    unit tests for every lib
legacy/               the two 2022 projects this replaced, untouched
```

To add a tool, add an object to the right `js/tools/*.js` file with `id`, `name`, `roles`, `blurb`, `keywords`, `icon`, and `render(root)`. `roles` is an array of role ids (`km`, `enablement`, `web`, `writing`, `everyday`); the first entry is the primary role. `render` may return a cleanup function; the router calls it when you leave the page.

## Notes

- Theme choice and recent tools are stored in `localStorage` under `gelo-toolkit-theme` and `gelo-toolkit-recent`.
- The calculator parses expressions itself; there is no `eval`. It claims keys in the capture phase and ignores keys aimed at a field, so `/` types division there while the global `/` shortcut still focuses search. A number beside a bracket multiplies: `2(3+4)` is 14.
- Image conversion uses `createImageBitmap` and canvas `toBlob`; files never leave the browser. The JPEG background fill applies to JPEG output only.
- Hashing uses Web Crypto. JWT decoding does not verify signatures.
- The color tools take solid colors only; alpha is rejected instead of ignored.
- **The currency and salary converters are the only tools that use the network.** They share one rate table from `open.er-api.com`, falling back to `api.frankfurter.app`, and keep the last copy in `localStorage` under `gelo-toolkit-rates` so both tools still work offline. No input is sent.
- Markdown conversion is a small reader in `js/lib/markdown.js`, not a full CommonMark implementation. It reads ATX headings, paragraphs, fenced code, blockquotes, nested lists, GFM tables, rules, and the usual inline marks. Raw HTML in the source is kept as literal text, and only `http`, `https`, `mailto`, and `tel` links survive, so a pasted `javascript:` URL cannot reach the preview or the clipboard.
