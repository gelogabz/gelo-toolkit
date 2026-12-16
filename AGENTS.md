# AGENTS.md — gelo-toolkit

Local-first browser toolkit: 24 utilities I use across Knowledge Management, Enablement / Instructional Design / Training, Web Development (full-stack), and Technical Writing / Blogging. Plain HTML, CSS, and ES modules. No build step, no dependencies, no backend. The currency and salary converters are the exception to "no network": they share one public rate table.

Parent workspace instructions: [`../../AGENTS.md`](../../AGENTS.md). Product-state docs: [`contexts/features.md`](contexts/features.md).

## Layout

| Path | Purpose |
|---|---|
| `index.html` | Shell only: rail, search, theme toggle, `#view`, toast. Body is rendered by JS. |
| `css/tokens.css` | Dark and light tokens: palette, type scale, radii. |
| `css/styles.css` | Layout, components, per-tool styles, responsive rules. |
| `js/app.js` | Hash router, search, theme toggle, recent tools, keyboard shortcuts. |
| `js/registry.js` | Tool registry, role categories, lookups, role counts. |
| `js/ui.js` | DOM helpers: `h`, `field`, `input`, `select`, `btn`, `panel`, `outputBox`, `copyButton`, `toast`, `download`. |
| `js/icons.js` | 24×24 SVG inner markup keyed by name. |
| `js/rates.js` | Shared exchange-rate loading and cache for the currency and salary tools. |
| `js/lib/*.js` | Pure logic, DOM-free so Node can import it. |
| `js/tools/*.js` | Tool definitions grouped by category; each exports an array. |
| `tests/lib.test.mjs` | Unit tests for every lib module. |
| `legacy/` | The two 2022 projects this replaced, kept untouched for reference. Not part of the site. |

## Rules

- **No dependencies, no build step.** If something needs a bundler, it does not belong here.
- **Pure logic goes in `js/lib/`.** Tool modules handle DOM only. Anything with a decision in it should be testable from Node.
- **Add a test with every lib change.** `npm test` must stay green.
- **Tool contract:** each tool is an object with `id`, `name`, `roles`, `blurb`, `keywords`, `icon`, and `render(root)`. `roles` is an array of role ids (`km`, `enablement`, `web`, `writing`, `everyday`) and the first entry is the primary role. A tool can belong to several roles; role pages and home sections list every tool in that role. `render` may return a cleanup function; the router calls it before the next view.
- **Event handlers in `h()` use the `on:` prefix** (`'on:click': fn`). A bare `onclick:` is written out as an HTML attribute and silently does nothing; `h()` throws instead, so the mistake surfaces at render time.
- **No `eval`.** The calculator uses the recursive-descent parser in `js/lib/misc.js`.
- **One network call, and only one.** The currency and salary converters share a single public rate-table fetch. Any new outbound request needs a stated reason and a note in `README.md`, `contexts/features.md`, and the tool's own UI.
- **Copy is mine:** direct, sentence case, no marketing. Keep it short.
- **Accessibility is a gate:** labels on every control, visible focus, `aria-current` on nav, no horizontal scroll from 320px up, contrast checked in both themes.
- **Keep `README.md` and `contexts/features.md` in sync** when tools or behavior change.
- **GitHub Pages compatible:** relative asset paths only; navigation stays hash-based. Do not introduce server-side routing.

## Commands

```sh
npm test                          # node --test tests/*.test.mjs
python3 -m http.server 8000       # then http://localhost:8000
```

## Deploy

GitHub Pages, branch `main`, root folder. `.nojekyll` is present; hash routing means no 404 fallback is required. Details in `README.md`.
