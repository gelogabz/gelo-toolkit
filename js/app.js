/* Shell: routing, search, theme, recent tools. */

import { CATEGORIES, TOOLS, TOOLS_BY_ID, toolsInCategory, countInCategory } from './registry.js';
import { h, icon, btn, panel, isTypingTarget } from './ui.js';

const view = document.getElementById('view');
const railNav = document.getElementById('rail-nav');
const searchInput = document.getElementById('tool-search');
const themeToggle = document.getElementById('theme-toggle');
const main = document.getElementById('main');

const RECENT_KEY = 'gelo-toolkit-recent';
const THEME_KEY = 'gelo-toolkit-theme';
const RECENT_LIMIT = 6;

let query = '';
let currentRoute = { name: 'home' };
let cleanup = null;

/* --------------------------------------------------------------------------
   Routing
   -------------------------------------------------------------------------- */

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { name: 'home' };

  const [kind, id] = raw.split('/');

  if (kind === 'tool') {
    const tool = TOOLS_BY_ID.get(id);
    if (tool) return { name: 'tool', tool };
  }

  if (kind === 'category' && CATEGORIES.some((category) => category.id === id)) {
    return { name: 'category', category: id };
  }

  return { name: 'missing', path: raw };
}

function titleFor(route) {
  if (route.name === 'tool') return `${route.tool.name} — Gelo's Toolkit`;
  if (route.name === 'category') {
    const category = CATEGORIES.find((item) => item.id === route.category);
    return `${category ? category.navLabel : 'Tools'} — Gelo's Toolkit`;
  }
  if (route.name === 'missing') return "Not found — Gelo's Toolkit";
  return "Gelo's Toolkit — small tools for web projects";
}

function renderRoute() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }

  currentRoute = parseRoute();
  view.replaceChildren();

  switch (currentRoute.name) {
    case 'tool':
      renderTool(currentRoute.tool);
      break;
    case 'category':
      renderCategory(currentRoute.category);
      break;
    case 'missing':
      renderMissing(currentRoute.path);
      break;
    default:
      renderHome();
  }

  renderNav(currentRoute);
  document.title = titleFor(currentRoute);
  window.scrollTo(0, 0);
}

/* --------------------------------------------------------------------------
   Navigation
   -------------------------------------------------------------------------- */

function navLink({ href, label, count, active }) {
  return h('a', { class: 'nav-link', href, 'aria-current': active ? 'page' : null },
    h('span', { text: label }),
    count == null ? null : h('span', { class: 'nav-count', text: String(count) })
  );
}

function renderNav(route) {
  const activeCategory = route.name === 'tool'
    ? route.tool.primaryCategory.id
    : route.name === 'category' ? route.category : null;

  railNav.replaceChildren(
    h('span', { class: 'nav-label', text: 'Browse' }),
    navLink({
      href: '#/',
      label: 'All tools',
      count: TOOLS.length,
      active: route.name === 'home'
    }),
    ...CATEGORIES.map((category) => navLink({
      href: `#/category/${category.id}`,
      label: category.navLabel,
      count: countInCategory(category.id),
      active: activeCategory === category.id
    }))
  );
}

function breadcrumb(...items) {
  const children = [];

  items.forEach((item, index) => {
    if (index > 0) children.push(h('span', { text: '/' }));
    children.push(item.href
      ? h('a', { href: item.href, text: item.label })
      : h('span', { text: item.label, 'aria-current': item.current ? 'page' : null })
    );
  });

  return h('nav', { class: 'crumb', 'aria-label': 'Breadcrumb' }, ...children);
}

/* --------------------------------------------------------------------------
   Home
   -------------------------------------------------------------------------- */

function heroBlock(q, count) {
  const searching = Boolean(q);

  return h('section', { class: 'hero' },
    h('h1', {
      text: searching
        ? `Results for “${q}”`
        : 'Small tools for the work I keep repeating.'
    }),
    h('p', {
      class: 'hero-lede',
      text: searching
        ? `${count} tool${count === 1 ? '' : 's'} matched. Everything still runs in this tab.`
        : 'Color checks, text cleanup, JSON wrangling, unit math. Grouped by the roles I work in: knowledge management, enablement, web development, and technical writing. Nothing is uploaded; nothing needs an account.'
    }),
    h('div', { class: 'hero-meta' },
      h('span', {}, h('b', { text: String(TOOLS.length) }), ' tools'),
      h('span', {}, h('b', { text: String(CATEGORIES.length) }), ' groups'),
      h('span', {}, h('b', { text: 'No' }), ' uploads'),
      searching ? btn('Clear search', clearSearch, { variant: 'ghost', size: 'sm' }) : null
    )
  );
}

function searchTools(text) {
  const q = text.toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);

  return TOOLS
    .map((tool) => {
      const name = tool.name.toLowerCase();
      const keywords = tool.keywords.join(' ').toLowerCase();
      const haystack = `${name} ${keywords} ${tool.blurb.toLowerCase()} ${tool.searchText.toLowerCase()}`;

      if (!terms.every((term) => haystack.includes(term))) return { tool, score: -1 };

      const score = name.startsWith(q) ? 0
        : name.includes(q) ? 1
          : keywords.includes(q) ? 2
            : 3;

      return { tool, score };
    })
    .filter((item) => item.score >= 0)
    .sort((a, b) => a.score - b.score || a.tool.name.localeCompare(b.tool.name))
    .map((item) => item.tool);
}

function toolCard(tool) {
  return h('a', { class: 'tool-card', href: `#/tool/${tool.id}` },
    h('span', { class: 'tool-icon' }, icon(tool.icon)),
    h('span', { class: 'tool-card-body' },
      h('span', { class: 'tool-name', text: tool.name }),
      h('span', { class: 'tool-blurb', text: tool.blurb })
    )
  );
}

function toolGrid(tools) {
  return h('div', { class: 'tool-grid' }, ...tools.map(toolCard));
}

function appendRecent() {
  const recent = getRecent()
    .map((id) => TOOLS_BY_ID.get(id))
    .filter(Boolean)
    .slice(0, 5);

  if (recent.length === 0) return;

  view.append(h('div', { class: 'recent' },
    h('span', { class: 'recent-label', text: 'Recently used' }),
    ...recent.map((tool) =>
      h('a', { class: 'chip', href: `#/tool/${tool.id}` },
        icon(tool.icon),
        h('span', { text: tool.name })
      )
    )
  ));
}

function emptyState() {
  return h('div', { class: 'empty' },
    h('strong', { text: 'Nothing matches' }),
    h('p', { text: 'Try “color”, “json”, “image”, or “ratio”.' })
  );
}

function renderHome() {
  const q = query.trim();
  const matches = q ? searchTools(q) : TOOLS;

  view.append(heroBlock(q, matches.length));

  if (q) {
    view.append(matches.length ? toolGrid(matches) : emptyState());
    return;
  }

  appendRecent();

  for (const category of CATEGORIES) {
    const tools = toolsInCategory(category.id);
    view.append(h('section', { class: 'cat-block' },
      h('div', { class: 'cat-head' },
        h('h2', { class: 'cat-title', text: category.label }),
        h('span', { class: 'cat-rule' }),
        h('span', { class: 'cat-count', text: String(tools.length) })
      ),
      toolGrid(tools)
    ));
  }
}

/* --------------------------------------------------------------------------
   Category + tool pages
   -------------------------------------------------------------------------- */

function renderCategory(categoryId) {
  const category = CATEGORIES.find((item) => item.id === categoryId);
  const tools = toolsInCategory(categoryId);

  view.append(
    breadcrumb(
      { href: '#/', label: 'All tools' },
      { label: category.navLabel }
    ),
    h('header', { class: 'tool-head' },
      h('h1', { class: 'tool-title', text: category.label }),
      h('p', { class: 'tool-blurb', text: category.description }),
      h('div', { class: 'tool-meta' },
        h('span', { class: 'tag tag-accent', text: `${tools.length} tools` })
      )
    ),
    h('div', { class: 'tool-body' }, toolGrid(tools))
  );
}

function renderTool(tool) {
  const primary = tool.primaryCategory;
  const roleTags = tool.roleLabels.map((label, index) =>
    h('span', { class: index === 0 ? 'tag tag-accent' : 'tag', text: label })
  );

  view.append(
    breadcrumb(
      { href: '#/', label: 'All tools' },
      { href: `#/category/${primary.id}`, label: primary.navLabel },
      { label: tool.name, current: true }
    ),
    h('header', { class: 'tool-head' },
      h('h1', { class: 'tool-title', text: tool.name }),
      h('p', { class: 'tool-blurb', text: tool.blurb }),
      h('div', { class: 'tool-meta' },
        ...roleTags,
        h('span', { class: 'tag', text: 'Runs locally' }),
        h('span', { class: 'tag', text: 'No upload' })
      )
    )
  );

  const body = h('div', { class: 'tool-body' });
  view.append(body);

  try {
    const result = tool.render(body);
    if (typeof result === 'function') cleanup = result;
  } catch (err) {
    console.error(err);
    body.append(panel('Something broke',
      h('p', { text: 'This tool failed to load. Reload the page and try again.' })
    ));
  }

  rememberTool(tool.id);
}

function renderMissing(path) {
  view.append(
    h('header', { class: 'tool-head' },
      h('h1', { class: 'tool-title', text: 'Not found' }),
      h('p', { class: 'tool-blurb', text: `There is no tool at “${path}”.` })
    ),
    h('div', { class: 'tool-body' },
      h('a', { class: 'btn', href: '#/' }, 'Back to all tools')
    )
  );
}

/* --------------------------------------------------------------------------
   Search
   -------------------------------------------------------------------------- */

function syncSearch() {
  query = searchInput.value;

  if (currentRoute.name !== 'home') {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
    history.replaceState(null, '', '#/');
    currentRoute = { name: 'home' };
    renderNav(currentRoute);
    document.title = titleFor(currentRoute);
  }

  view.replaceChildren();
  renderHome();
}

function clearSearch() {
  searchInput.value = '';
  syncSearch();
  searchInput.focus();
}

searchInput.addEventListener('input', syncSearch);

/* Leaving the home view clears the search so the next visit starts fresh. */
document.addEventListener('click', (event) => {
  if (!event.target.closest?.('a[href^="#/"]')) return;
  if (!query) return;
  query = '';
  searchInput.value = '';
});

/* --------------------------------------------------------------------------
   Theme
   -------------------------------------------------------------------------- */

function setTheme(theme, persist) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* Storage can be unavailable; the theme still applies for this page. */
    }
  }

  themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0c1117' : '#f5f6f3');
}

themeToggle.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(next, true);
});

/* --------------------------------------------------------------------------
   Recent tools
   -------------------------------------------------------------------------- */

function getRecent() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function rememberTool(id) {
  const next = [id, ...getRecent().filter((item) => item !== id)].slice(0, RECENT_LIMIT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* Ignore unavailable storage. */
  }
}

/* --------------------------------------------------------------------------
   Keyboard
   -------------------------------------------------------------------------- */

document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !isTypingTarget(event.target)) {
    event.preventDefault();
    searchInput.focus();
    searchInput.select();
    return;
  }

  if (event.key === 'Escape' && document.activeElement === searchInput) {
    clearSearch();
    searchInput.blur();
  }
});

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

setTheme(document.documentElement.dataset.theme || 'dark', false);
renderRoute();

window.addEventListener('hashchange', () => {
  renderRoute();
  main.focus({ preventScroll: true });
});
