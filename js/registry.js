/* The tool registry. One flat list, grouped by role. */

import { designTools } from './tools/design.js';
import { textTools } from './tools/text.js';
import { dataTools } from './tools/data.js';
import { webTools } from './tools/web.js';
import { calcTools } from './tools/calc.js';
import { devTools } from './tools/dev.js';

export const CATEGORIES = [
  {
    id: 'km',
    label: 'Knowledge Management',
    navLabel: 'Knowledge Management',
    description: 'Docs, standards, and reference material: diffs, naming, and clean tables.'
  },
  {
    id: 'enablement',
    label: 'Enablement / Instructional Design / Training',
    navLabel: 'Enablement & Training',
    description: 'Course content, scripts, visuals, and practice sets.'
  },
  {
    id: 'web',
    label: 'Web Development (full-stack)',
    navLabel: 'Web Development',
    description: 'Front end, data, protocol checks, and assets for building and shipping sites.'
  },
  {
    id: 'writing',
    label: 'Technical Writing / Blogging',
    navLabel: 'Technical Writing',
    description: 'Drafting, editing, and publishing posts and documentation.'
  },
  {
    id: 'everyday',
    label: 'Everyday',
    navLabel: 'Everyday',
    description: 'Quick math and conversions that come up in any role.'
  }
];

const rawTools = [
  ...designTools,
  ...textTools,
  ...dataTools,
  ...webTools,
  ...calcTools,
  ...devTools
];

export const TOOLS = rawTools.map((tool) => {
  if (!Array.isArray(tool.roles) || tool.roles.length === 0) {
    throw new Error(`Tool “${tool.id}” has no roles.`);
  }

  const categories = tool.roles.map((id) => {
    const category = CATEGORIES.find((item) => item.id === id);
    if (!category) throw new Error(`Unknown category “${id}” on tool “${tool.id}”.`);
    return category;
  });

  return {
    ...tool,
    primaryCategory: categories[0],
    roleLabels: categories.map((category) => category.navLabel),
    searchText: categories.map((category) => `${category.navLabel} ${category.label}`).join(' ')
  };
});

const seen = new Set();
for (const tool of TOOLS) {
  if (seen.has(tool.id)) throw new Error(`Duplicate tool id “${tool.id}”.`);
  seen.add(tool.id);
}

export const TOOLS_BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]));

export function toolsInCategory(categoryId) {
  return TOOLS.filter((tool) => tool.roles.includes(categoryId));
}

export function countInCategory(categoryId) {
  return toolsInCategory(categoryId).length;
}
