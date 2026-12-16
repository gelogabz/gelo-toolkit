# gelo-toolkit — features

State as of 2026-12-17. 24 tools, 5 role-based categories, one shell. Tools can belong to more than one role; the first role listed is the primary one (used for the breadcrumb and the accent tag).

## Shell

- Hash router: `#/` (home), `#/category/<id>`, `#/tool/<id>`. Unknown routes show a not-found page.
- Roles / categories:
  - `km` — Knowledge Management
  - `enablement` — Enablement / Instructional Design / Training
  - `web` — Web Development (full-stack)
  - `writing` — Technical Writing / Blogging
  - `everyday` — Everyday
- Search filters tools live across name, keywords, blurb, and role names. Press `/` anywhere outside a field to focus it; `Escape` clears.
- Home lists one section per role, with tools that fit that role. Sidebar shows role counts; a tool in two roles counts in both.
- Tool pages show the primary role in the breadcrumb and all matching role tags under the title.
- Theme toggle writes `gelo-toolkit-theme` to `localStorage`; first load follows the system preference. No flash: the theme is resolved by an inline script before first paint.
- Recent tools (last 6, shown as chips on home) live in `gelo-toolkit-recent`.
- Responsive: rail becomes a horizontal scrolling nav below 980px; single-column forms below 720px.
- Each tool view can return a cleanup function; the calculator uses this to unbind its keyboard listener.

## Tools and roles

| Roles | Tool | id | What it does |
|---|---|---|---|
| Web Development | Contrast checker | `contrast` | WCAG AA/AAA verdicts for a foreground/background pair, live preview, nearest passing shade |
| Web Development | Color converter | `color` | Hex/RGB/HSL output, CSS variables, nine-step tint and shade ramp |
| Web Development | Fluid type calculator | `fluid-type` | `clamp()` from min/max font size and viewport range, with a viewport preview slider |
| Technical Writing, Knowledge Management, Enablement | Word count & reading time | `word-count` | Words, characters, sentences, paragraphs, reading and speaking time, frequent terms |
| Technical Writing, Knowledge Management | Case & slug converter | `case-converter` | 11 formats including slug, camel, pascal, snake, kebab, constant, dot |
| Knowledge Management, Technical Writing, Enablement | Markdown table builder | `markdown-table` | Tab/comma/pipe/semicolon input to a Markdown table with alignment |
| Knowledge Management, Technical Writing, Enablement | Markdown to text | `markdown-text` | Markdown to plain text, rich text, or HTML; rich copy puts formatted HTML on the clipboard |
| Web Development | JSON formatter | `json-formatter` | Validate with line/column, format, minify, recursive key sort, download |
| Web Development | JSON ↔ CSV | `json-csv` | Both directions, quoted fields respected, delimiter choice |
| Knowledge Management, Technical Writing, Web Development | Diff checker | `diff` | Line diff with added/removed counts and copyable unified output |
| Web Development | Base64, URL & HTML | `encode-decode` | Encode and decode all three |
| Web Development, Technical Writing | Meta & Open Graph tags | `meta-tags` | Tag block plus search-result and social-card previews |
| Web Development, Technical Writing, Enablement | Image resizer & converter | `image-converter` | Batch resize and re-encode to WebP/JPEG/PNG in the tab |
| Web Development, Enablement, Technical Writing | Aspect ratio calculator | `aspect-ratio` | Simplified ratio, shape preview, scale to a target width or height |
| Everyday | Unit converter | `unit-converter` | Length, mass, temperature, data size, time, with an all-units table and a decimals control (Auto or 0–6) |
| Everyday | Currency converter | `currency` | Live rates for 160+ currencies, amount converted to every one, unit rate line, decimals control; falls back to the last saved table offline |
| Everyday | Salary converter | `salary` | Gross pay across hourly, daily, weekly, bi-weekly, semi-monthly, monthly, and yearly from one annual figure; custom hours/day and days/week; converts every period into a second currency using the shared rate table |
| Everyday, Enablement | Percentage calculator | `percentage` | X% of Y, X is what percent of Y, percent change |
| Web Development | PX ↔ REM converter | `px-rem` | Two-way conversion at a custom root size, common-size table |
| Everyday | Quick calculator | `calculator` | Keypad plus keyboard, history, safe parser, implicit multiplication like `2(3+4)` |
| Web Development | Hash generator | `hash` | SHA-1, SHA-256, SHA-512 via Web Crypto |
| Web Development | UUID generator | `uuid` | Bulk v4 UUIDs, optional uppercase and no-hyphen output |
| Web Development | JWT decoder | `jwt` | Header and payload, readable time claims, expiry badge; no signature check |
| Web Development, Enablement | Sequence & test data | `sequence` | Ranges, even/odd, primes, Fibonacci, random integers |

## Deliberate limits

- Everything is client-side except the shared currency rate fetch; there is no account, sync, or saved history.
- **The currency and salary converters are the only tools that touch the network.** They share `open.er-api.com/v6/latest/USD`, fall back to `api.frankfurter.app`, and cache the result in `localStorage` under `gelo-toolkit-rates`. If both fail they use that cache and say so; with no cache the currency tool shows an error and a retry button, and the salary tool keeps working in one currency. Rates are provider data, not financial advice.
- The salary converter is gross only: it does not subtract tax, SSS, PhilHealth, Pag-IBIG, or any other deduction. Yearly is the base; daily and hourly use the hours-per-day and days-per-week fields, defaulting to 8 × 5 (2,080 hours and 260 days a year).
- Markdown conversion is a small reader in `js/lib/markdown.js`, not CommonMark. Supported: ATX headings, paragraphs, fenced code, blockquotes, lists nested by indentation, GFM tables, horizontal rules, bold, italic, inline code, strikethrough, links, images, autolinks, hard breaks, and backslash escapes. Not supported: setext headings, reference links, footnotes, task lists, and raw HTML (kept as literal text).
- Only `http`, `https`, `mailto`, and `tel` URLs reach the HTML output and the rich-text preview; anything else keeps its label and drops the link.
- Rich copy needs a secure context and `ClipboardItem`; when unavailable it falls back to plain text and says so.
- JWT decoding does not verify signatures and says so in the UI. Header and payload must both be JSON objects; anything else shows a message instead of partial output.
- Color tools accept solid colors only. Four- and eight-digit hex and any non-opaque alpha are rejected with a message, rather than scored as if they were opaque.
- Fluid type requires max font size ≥ min font size and both above zero, so the copied `clamp()` cannot disagree with the preview.
- Image processing caps at 40 megapixels per image and never enlarges. The JPEG background fill applies to JPEG output only, and the control is hidden for WebP and PNG.
- Sequence caps: 1,000 values, primes to 100,000, 200 Fibonacci terms, 500 random integers.
- Diff renders the first 800 lines; the copy button includes all of them. A blank side counts as zero lines, not one empty line.
- Sentence counting ignores dots between digits, so `3.14` is not read as two sentences.
- The calculator claims keys in the capture phase and ignores keys aimed at a field, so `/` types division on that page while the global `/` search shortcut still works elsewhere. A pointer click on a keypad button releases focus, so Enter always evaluates.
- Implicit multiplication is supported (`2(3+4)`, `(2)(3)`, `(2)3`) and binds at the same precedence as `*` and `/`, so `6/2(1+2)` is 9. Two bare numbers are not a product, and the keypad ignores spaces.
- `legacy/` is not served by the app and is not referenced anywhere in the site.
