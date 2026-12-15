/* Text shaping: word stats, case formats, slugs, keyword counts. */

const SMALL_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor',
  'of', 'on', 'onto', 'or', 'over', 'per', 'the', 'to', 'up', 'via', 'vs', 'with'
]);

const STOP_WORDS = new Set([
  'a', 'about', 'after', 'again', 'against', 'all', 'also', 'am', 'an', 'and',
  'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below',
  'between', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing',
  'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has',
  'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself',
  'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just',
  'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off',
  'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over',
  'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the',
  'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
  'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was',
  'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why',
  'will', 'with', 'would', 'you', 'your', 'yours', 'yourself', 'yourselves'
]);

export function splitWords(text) {
  return String(text)
    .replace(/[’'`]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function slugify(text) {
  return String(text)
    .replace(/[’'`]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function capitalize(word) {
  return word.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (_, pre, ch) => pre + ch.toUpperCase());
}

export function titleCase(text) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  return words
    .map((word, index) => {
      const bare = word.toLowerCase().replace(/[^\p{L}]/gu, '');
      if (index > 0 && index < words.length - 1 && SMALL_WORDS.has(bare)) return word.toLowerCase();
      return capitalize(word.toLowerCase());
    })
    .join(' ');
}

export function sentenceCase(text) {
  return String(text)
    .toLowerCase()
    .replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, pre, ch) => pre + ch.toUpperCase());
}

export function camelCase(text) {
  return splitWords(text)
    .map((word, index) => {
      const lower = word.toLowerCase();
      return index === 0 ? lower : capitalize(lower);
    })
    .join('');
}

export function pascalCase(text) {
  return splitWords(text).map((word) => capitalize(word.toLowerCase())).join('');
}

export function snakeCase(text) {
  return splitWords(text).map((word) => word.toLowerCase()).join('_');
}

export function kebabCase(text) {
  return splitWords(text).map((word) => word.toLowerCase()).join('-');
}

export function constantCase(text) {
  return splitWords(text).map((word) => word.toUpperCase()).join('_');
}

export function dotCase(text) {
  return splitWords(text).map((word) => word.toLowerCase()).join('.');
}

export function caseVariants(text) {
  return [
    { id: 'sentence', label: 'Sentence case', value: sentenceCase(text) },
    { id: 'title', label: 'Title Case', value: titleCase(text) },
    { id: 'upper', label: 'UPPERCASE', value: String(text).toUpperCase() },
    { id: 'lower', label: 'lowercase', value: String(text).toLowerCase() },
    { id: 'camel', label: 'camelCase', value: camelCase(text) },
    { id: 'pascal', label: 'PascalCase', value: pascalCase(text) },
    { id: 'snake', label: 'snake_case', value: snakeCase(text) },
    { id: 'kebab', label: 'kebab-case', value: kebabCase(text) },
    { id: 'constant', label: 'CONSTANT_CASE', value: constantCase(text) },
    { id: 'dot', label: 'dot.case', value: dotCase(text) },
    { id: 'slug', label: 'url-slug', value: slugify(text) }
  ];
}

export function wordStats(text) {
  const source = String(text);
  const trimmed = source.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  /* Drop decimal points (3.14) before counting, so they are not sentence ends. */
  const prose = source.replace(/(\d)\.(\d)/g, '$1$2');
  const sentenceMarks = (prose.match(/[.!?…]+/g) || []).length;
  const sentences = trimmed ? Math.max(1, sentenceMarks) : 0;
  const paragraphs = trimmed ? source.split(/\n\s*\n/).filter((p) => p.trim()).length : 0;

  return {
    words,
    characters: source.length,
    charactersNoSpaces: source.replace(/\s/g, '').length,
    sentences,
    paragraphs,
    readingMinutes: words / 200,
    speakingMinutes: words / 130
  };
}

export function topKeywords(text, limit = 8) {
  const counts = new Map();
  const matches = String(text).toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];

  for (const raw of matches) {
    const word = raw.replace(/^'+|'+$/g, '');
    if (word.length < 3 || STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }

  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}
