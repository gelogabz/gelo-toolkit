import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseHex, parseColor, rgbToHex, rgbToHsl, hslToRgb, formatRgb, formatHsl,
  relLuminance, contrastRatio, mix, colorRamp, suggestContrast
} from '../js/lib/color.js';

import {
  splitWords, slugify, titleCase, sentenceCase, camelCase, pascalCase,
  snakeCase, kebabCase, constantCase, dotCase, caseVariants, wordStats, topKeywords
} from '../js/lib/text.js';

import {
  parseJson, sortKeysDeep, parseDelimited, toCsv, jsonToCsv, csvToJson,
  diffLines, base64Encode, base64Decode, escapeHtml, unescapeHtml
} from '../js/lib/data.js';

import { convert, formatNumber, getGroup, UNIT_GROUPS } from '../js/lib/units.js';

import {
  BASE_CODE, COMMON_CODES, convertCurrency, currenciesOf, currencyName,
  formatMoney, formatRates, normalizeRates, parseRateTable, unitRate
} from '../js/lib/currency.js';

import { markdownToHtml, markdownToPlain, parseMarkdown } from '../js/lib/markdown.js';

import {
  DEFAULT_SCHEDULE, SALARY_PERIODS, annualSalary, convertSalaryBreakdown,
  normalizeSchedule, periodsPerYear, salaryBreakdown
} from '../js/lib/salary.js';

import {
  aspectRatio, scaleToWidth, scaleToHeight, pxToRem, remToPx, percentOf,
  whatPercent, percentChange, fluidClamp, fluidSizeAt, rangeValues, primesUpTo,
  fibonacci, randomInts, evaluateExpression, buildMarkdownTable
} from '../js/lib/misc.js';

/* -------------------------------------------------------------------------- */
/* Color                                                                      */
/* -------------------------------------------------------------------------- */

test('parseHex expands shorthand and rejects junk', () => {
  assert.deepEqual(parseHex('#fff'), { r: 255, g: 255, b: 255 });
  assert.deepEqual(parseHex('067647'), { r: 6, g: 118, b: 71 });
  assert.equal(parseHex('#12345'), null);
  assert.equal(parseHex('nope'), null);
});

test('parseHex and parseColor reject transparency instead of dropping it', () => {
  assert.equal(parseHex('#ff000080'), null);
  assert.equal(parseHex('#ff00'), null);
  assert.equal(parseColor('#ff000080'), null);
  assert.equal(parseColor('rgba(255, 0, 0, 0.5)'), null);
  assert.equal(parseColor('hsla(0, 100%, 50%, 0.5)'), null);
  assert.deepEqual(parseColor('rgba(255, 0, 0, 1)'), { r: 255, g: 0, b: 0 });
  assert.deepEqual(parseColor('hsla(0, 100%, 50%, 100%)'), { r: 255, g: 0, b: 0 });
});

test('parseColor handles hex, rgb, and hsl', () => {
  assert.deepEqual(parseColor('#00ff00'), { r: 0, g: 255, b: 0 });
  assert.deepEqual(parseColor('rgb(255, 0, 0)'), { r: 255, g: 0, b: 0 });
  assert.deepEqual(parseColor('rgba(0 0 255)'), { r: 0, g: 0, b: 255 });
  assert.deepEqual(parseColor('hsl(0, 100%, 50%)'), { r: 255, g: 0, b: 0 });
  assert.equal(parseColor('rgb(999, 0, 0)').r, 255);
  assert.equal(parseColor('hsl(nope)'), null);
});

test('rgb and hsl round-trip', () => {
  const colors = [
    { r: 6, g: 118, b: 71 },
    { r: 244, g: 236, b: 220 },
    { r: 12, g: 17, b: 23 },
    { r: 255, g: 255, b: 255 }
  ];

  for (const color of colors) {
    const hsl = rgbToHsl(color);
    const back = hslToRgb(hsl);
    assert.ok(Math.abs(back.r - color.r) <= 2);
    assert.ok(Math.abs(back.g - color.g) <= 2);
    assert.ok(Math.abs(back.b - color.b) <= 2);
  }
});

test('format helpers produce CSS strings', () => {
  assert.equal(formatRgb({ r: 6, g: 118, b: 71 }), 'rgb(6, 118, 71)');
  assert.match(formatHsl({ r: 6, g: 118, b: 71 }), /^hsl\(\d+, \d+%, \d+%\)$/);
  assert.equal(rgbToHex({ r: 6, g: 118, b: 71 }), '#067647');
});

test('WCAG contrast is correct at the extremes', () => {
  assert.equal(relLuminance({ r: 0, g: 0, b: 0 }), 0);
  assert.equal(relLuminance({ r: 255, g: 255, b: 255 }), 1);
  assert.equal(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }).toFixed(2), '21.00');
  assert.equal(contrastRatio({ r: 255, g: 255, b: 255 }, { r: 255, g: 255, b: 255 }).toFixed(2), '1.00');
});

test('mix and ramp stay in gamut', () => {
  const red = { r: 255, g: 0, b: 0 };
  assert.deepEqual(mix(red, { r: 0, g: 0, b: 0 }, 0.5), { r: 128, g: 0, b: 0 });
  const ramp = colorRamp(red, 9);
  assert.equal(ramp.length, 9);
  assert.equal(ramp[4], '#ff0000');
  for (const hex of ramp) assert.match(hex, /^#[0-9a-f]{6}$/);
});

test('suggestContrast returns a passing color', () => {
  const bg = { r: 244, g: 236, b: 220 };
  const fg = { r: 120, g: 130, b: 110 };
  assert.ok(contrastRatio(fg, bg) < 4.5);

  const fixed = parseHex(suggestContrast(fg, bg, 4.5));
  assert.ok(fixed);
  assert.ok(contrastRatio(fixed, bg) >= 4.5);
});

/* -------------------------------------------------------------------------- */
/* Text                                                                       */
/* -------------------------------------------------------------------------- */

test('word splitting handles camelCase and separators', () => {
  assert.deepEqual(splitWords('helloWorld-foo_bar.baz'), ['hello', 'World', 'foo', 'bar', 'baz']);
});

test('slugify strips accents and punctuation', () => {
  assert.equal(slugify('Gelo’s Toolkit: small tools!'), 'gelos-toolkit-small-tools');
  assert.equal(slugify('Café résumé'), 'cafe-resume');
});

test('case helpers produce expected shapes', () => {
  assert.equal(camelCase('hello world'), 'helloWorld');
  assert.equal(pascalCase('hello world'), 'HelloWorld');
  assert.equal(snakeCase('Hello World'), 'hello_world');
  assert.equal(kebabCase('Hello World'), 'hello-world');
  assert.equal(constantCase('Hello World'), 'HELLO_WORLD');
  assert.equal(dotCase('Hello World'), 'hello.world');
  assert.equal(titleCase('the quick brown fox'), 'The Quick Brown Fox');
  assert.equal(titleCase('a tale of two cities'), 'A Tale of Two Cities');
  assert.equal(sentenceCase('HELLO THERE. HOW ARE YOU?'), 'Hello there. How are you?');
  assert.equal(caseVariants('Hello World').length, 11);
});

test('word stats count words, sentences, and paragraphs', () => {
  const stats = wordStats('One two three. Four five!\n\nSix.');
  assert.equal(stats.words, 6);
  assert.equal(stats.sentences, 3);
  assert.equal(stats.paragraphs, 2);
  assert.equal(stats.characters, 31);
  assert.equal(stats.charactersNoSpaces, 25);
});

test('word stats do not treat decimal points as sentence ends', () => {
  assert.equal(wordStats('Version 3.14 is out.').sentences, 1);
  assert.equal(wordStats('It costs 1,000.00 pesos. Really.').sentences, 2);
  assert.equal(wordStats('No terminal mark here').sentences, 1);
});

test('topKeywords ignores stop words', () => {
  const keywords = topKeywords('the color and the color of the palette and palette palette', 2);
  assert.deepEqual(keywords, [
    { word: 'palette', count: 3 },
    { word: 'color', count: 2 }
  ]);
});

/* -------------------------------------------------------------------------- */
/* Data                                                                       */
/* -------------------------------------------------------------------------- */

test('parseJson reports valid data and error positions', () => {
  assert.deepEqual(parseJson('{"a":1}').value, { a: 1 });

  const bad = parseJson('{\n  "a": 1,\n  "b": }\n}');
  assert.equal(bad.ok, false);
  assert.equal(bad.error.line, 3);
  assert.ok(bad.error.message.length > 0);
});

test('sortKeysDeep sorts recursively but keeps array order', () => {
  const sorted = sortKeysDeep({ b: 1, a: { d: 2, c: 3 }, list: [{ z: 1, y: 2 }] });
  assert.deepEqual(Object.keys(sorted), ['a', 'b', 'list']);
  assert.deepEqual(Object.keys(sorted.a), ['c', 'd']);
  assert.deepEqual(Object.keys(sorted.list[0]), ['y', 'z']);
});

test('sortKeysDeep keeps "__proto__" as ordinary data', () => {
  const sorted = sortKeysDeep(JSON.parse('{"__proto__":{"polluted":true},"a":1}'));
  assert.deepEqual(Object.keys(sorted), ['__proto__', 'a']);
  assert.deepEqual(sorted.a, 1);
  assert.equal(Object.getPrototypeOf(sorted), Object.prototype);
  assert.equal({}.polluted, undefined);
});

test('CSV parser respects quotes and newlines', () => {
  const rows = parseDelimited('name,note\n"Callie, the dog","line one\nline two"\nGelo,"say ""hi"""');
  assert.deepEqual(rows, [
    ['name', 'note'],
    ['Callie, the dog', 'line one\nline two'],
    ['Gelo', 'say "hi"']
  ]);
});

test('CSV serialisation quotes when needed', () => {
  assert.equal(toCsv([['a', 'b,c'], ['say "hi"', 'plain']]), 'a,"b,c"\n"say ""hi""",plain');
});

test('JSON and CSV convert both ways', () => {
  const data = [
    { name: 'Callie', role: 'Dog' },
    { name: 'Gelo', role: 'Builder' }
  ];
  const csv = jsonToCsv(data);
  assert.equal(csv, 'name,role\nCallie,Dog\nGelo,Builder');
  assert.deepEqual(csvToJson(csv), data);

  const sparse = jsonToCsv([{ a: 1 }, { b: 2 }]);
  assert.equal(sparse, 'a,b\n1,\n,2');
});

test('csvToJson keeps a "__proto__" column as ordinary data', () => {
  const rows = csvToJson('__proto__,name\nX,Gelo');
  assert.equal(rows.length, 1);
  assert.deepEqual(Object.keys(rows[0]), ['__proto__', 'name']);
  assert.equal(Object.getOwnPropertyDescriptor(rows[0], '__proto__').value, 'X');
  assert.equal(rows[0].name, 'Gelo');
  assert.equal(Object.getPrototypeOf(rows[0]), Object.prototype);
});

test('diffLines marks additions, removals, and matches', () => {
  const diff = diffLines('one\ntwo\nthree', 'one\nTWO\nthree');
  assert.deepEqual(diff.map((row) => row.type), ['same', 'del', 'add', 'same']);
  assert.equal(diff[0].aLine, 1);
  assert.equal(diff[3].bLine, 3);
});

test('diffLines treats an empty side as no lines', () => {
  const added = diffLines('', 'hello');
  assert.deepEqual(added.map((row) => row.type), ['add']);
  assert.equal(added[0].text, 'hello');

  const removed = diffLines('hello', '');
  assert.deepEqual(removed.map((row) => row.type), ['del']);
  assert.deepEqual(diffLines('', ''), []);
});

test('base64 round-trips unicode', () => {
  const text = 'Gelo’s toolkit — ₱1,000';
  assert.equal(base64Decode(base64Encode(text)), text);
});

test('HTML escaping round-trips', () => {
  const text = '<a href="x">Tom & Jerry\'s</a>';
  assert.equal(unescapeHtml(escapeHtml(text)), text);
});

/* -------------------------------------------------------------------------- */
/* Units                                                                      */
/* -------------------------------------------------------------------------- */

test('unit groups expose consistent factors', () => {
  for (const group of UNIT_GROUPS) {
    if (group.id === 'temperature') continue;
    for (const unit of group.units) assert.ok(unit.factor > 0, `${group.id}/${unit.id}`);
  }
});

test('length, mass, data, and time convert', () => {
  assert.equal(convert(1, 'length', 'km', 'm'), 1000);
  assert.equal(convert(5280, 'length', 'ft', 'mi'), 1);
  assert.equal(convert(1, 'mass', 'lb', 'g'), 453.59237);
  assert.equal(convert(1, 'data', 'MB', 'KB'), 1000);
  assert.equal(convert(1, 'data', 'MiB', 'KiB'), 1024);
  assert.equal(convert(2, 'time', 'h', 'min'), 120);
});

test('temperature converts through Celsius', () => {
  assert.equal(convert(32, 'temperature', 'f', 'c'), 0);
  assert.equal(convert(100, 'temperature', 'c', 'f'), 212);
  assert.equal(convert(0, 'temperature', 'c', 'k'), 273.15);
  assert.equal(convert(273.15, 'temperature', 'k', 'c'), 0);
});

test('formatNumber trims float noise', () => {
  assert.equal(formatNumber(0.30000000000000004), '0.3');
  assert.equal(formatNumber(1000), '1000');
  assert.equal(formatNumber(1e-12), '1e-12');
  assert.equal(formatNumber(Infinity), '—');
});

test('formatNumber fixes the decimal places when asked', () => {
  assert.equal(formatNumber(1.6666666, 2), '1.67');
  assert.equal(formatNumber(1000, 0), '1000');
  assert.equal(formatNumber(0.5, 3), '0.500');
  assert.equal(formatNumber(2, 6), '2.000000');
  assert.equal(formatNumber(3.14159, 0), '3');
  assert.equal(formatNumber(0.30000000000000004, 1), '0.3');
  assert.equal(formatNumber(Infinity, 2), '—');
  /* Decimals are clamped, so a silly value cannot throw. */
  assert.equal(formatNumber(1.5, -3), '2');
  assert.equal(formatNumber(1.5, 99), '1.50000000000000000000');
});

/* -------------------------------------------------------------------------- */
/* Misc                                                                       */
/* -------------------------------------------------------------------------- */

test('aspect ratios simplify', () => {
  assert.equal(aspectRatio(1920, 1080).label, '16:9');
  assert.equal(aspectRatio(1000, 1000).label, '1:1');
  assert.equal(aspectRatio(9, 16).label, '9:16');
  assert.equal(aspectRatio(0, 10), null);
  assert.equal(aspectRatio(1920, 1080).decimal.toFixed(2), '1.78');
});

test('scale helpers keep the ratio', () => {
  assert.deepEqual(scaleToWidth(1920, 1080, 1280), { width: 1280, height: 720 });
  assert.deepEqual(scaleToHeight(1920, 1080, 720), { width: 1280, height: 720 });
  assert.equal(scaleToWidth(0, 10, 5), null);
});

test('px and rem convert at the root size', () => {
  assert.equal(pxToRem(24, 16), 1.5);
  assert.equal(remToPx(1.5, 16), 24);
  assert.equal(pxToRem(10, 0), null);
});

test('percentage helpers', () => {
  assert.equal(percentOf(15, 240), 36);
  assert.equal(whatPercent(45, 180), 25);
  assert.equal(whatPercent(1, 0), null);
  assert.equal(percentChange(80, 100), 25);
  assert.equal(percentChange(100, 80), -20);
  assert.equal(percentChange(0, 5), null);
});

test('fluid clamp builds a sane CSS declaration', () => {
  const result = fluidClamp({ minPx: 16, maxPx: 28, minVw: 320, maxVw: 1440, basePx: 16 });
  assert.equal(result.css, 'clamp(1rem, 0.7857rem + 1.0714vw, 1.75rem)');
  assert.ok(Math.abs(fluidSizeAt(result, 320) - 16) < 0.001);
  assert.ok(Math.abs(fluidSizeAt(result, 1440) - 28) < 0.001);
  assert.ok(fluidSizeAt(result, 800) > 16 && fluidSizeAt(result, 800) < 28);
  assert.throws(() => fluidClamp({ minPx: 16, maxPx: 28, minVw: 1440, maxVw: 320 }));
});

test('fluid clamp rejects inverted and non-positive font sizes', () => {
  assert.throws(() => fluidClamp({ minPx: 28, maxPx: 16, minVw: 320, maxVw: 1440 }));
  assert.throws(() => fluidClamp({ minPx: 0, maxPx: 28, minVw: 320, maxVw: 1440 }));
  assert.throws(() => fluidClamp({ minPx: 16, maxPx: -4, minVw: 320, maxVw: 1440 }));

  const constant = fluidClamp({ minPx: 18, maxPx: 18, minVw: 320, maxVw: 1440, basePx: 16 });
  assert.equal(constant.slopeVw, 0);
  assert.ok(Math.abs(fluidSizeAt(constant, 900) - 18) < 0.001);
});

test('sequences respect caps and produce exact Fibonacci', () => {
  assert.deepEqual(rangeValues(1, 5, 2), [1, 3, 5]);
  assert.deepEqual(rangeValues(5, 1, -2), [5, 3, 1]);
  assert.throws(() => rangeValues(1, 10, 0));
  assert.deepEqual(primesUpTo(20), [2, 3, 5, 7, 11, 13, 17, 19]);
  assert.deepEqual(fibonacci(8), ['0', '1', '1', '2', '3', '5', '8', '13']);
  assert.equal(fibonacci(100).at(-1).length, 21);
  assert.throws(() => primesUpTo(200000));
});

test('random integers stay in range and can be unique', () => {
  const values = randomInts(50, 1, 10);
  assert.equal(values.length, 50);
  assert.ok(values.every((value) => value >= 1 && value <= 10));

  const unique = randomInts(10, 1, 10, true);
  assert.equal(new Set(unique).size, 10);
  assert.throws(() => randomInts(11, 1, 10, true));
});

test('calculator respects precedence and parentheses', () => {
  assert.equal(evaluateExpression('2+3*4'), 14);
  assert.equal(evaluateExpression('(2+3)*4'), 20);
  assert.equal(evaluateExpression('-2 + 10 / 5'), 0);
  assert.equal(evaluateExpression('2 × 3 ÷ 2'), 3);
  assert.throws(() => evaluateExpression('1/0'));
  assert.throws(() => evaluateExpression('2+'));
  assert.throws(() => evaluateExpression('alert(1)'));
  assert.throws(() => evaluateExpression(''));
});

test('calculator multiplies when a factor sits beside a bracket', () => {
  assert.equal(evaluateExpression('1(1*2)+1'), 3);
  assert.equal(evaluateExpression('2(3+4)'), 14);
  assert.equal(evaluateExpression('(2)(3)'), 6);
  assert.equal(evaluateExpression('(2)3'), 6);
  assert.equal(evaluateExpression('(1+2)(3+4)'), 21);
  assert.equal(evaluateExpression('2(3)(4)'), 24);
  assert.equal(evaluateExpression('-2(3)'), -6);
  /* Implicit multiplication has the same precedence as an explicit sign. */
  assert.equal(evaluateExpression('6/2(1+2)'), 9);
  /* Two bare numbers are not a product. The keypad drops spaces, so this only
     guards direct parser use. */
  assert.throws(() => evaluateExpression('2 3'));
});

test('markdown table builder escapes pipes', () => {
  const table = buildMarkdownTable([['a|b', 'c'], ['d', 'e']], { align: 'center' });
  assert.equal(table, '| a\\|b | c |\n| :---: | :---: |\n| d | e |');

  const noHeader = buildMarkdownTable([['1', '2']], { header: false });
  assert.equal(noHeader, '|  |  |\n| --- | --- |\n| 1 | 2 |');
});

/* -------------------------------------------------------------------------- */
/* Currency                                                                   */
/* -------------------------------------------------------------------------- */

test('normalizeRates reads both rate payload shapes', () => {
  const live = normalizeRates({
    result: 'success',
    base_code: 'USD',
    time_last_update_utc: 'Tue, 15 Dec 2026 00:02:31 +0000',
    rates: { USD: 1, EUR: 0.93, PHP: 64.15 }
  });
  assert.equal(live.base, 'USD');
  assert.equal(live.rates.PHP, 64.15);
  assert.match(live.date, /15 Dec 2026/);

  const ecb = normalizeRates({ amount: 1, base: 'USD', date: '2026-12-15', rates: { EUR: 0.93171, PHP: 64.063 } });
  assert.equal(ecb.date, '2026-12-15');
  assert.equal(ecb.rates.EUR, 0.93171);

  assert.equal(normalizeRates(null), null);
  assert.equal(normalizeRates({}), null);
  assert.equal(normalizeRates({ rates: {} }), null);
  assert.equal(normalizeRates({ rates: { EUR: 0 } }), null);
});

test('normalizeRates always includes the base at 1 and drops junk', () => {
  const table = normalizeRates({ base_code: 'USD', rates: { EUR: 0.9, XX: 2, TOOLONG: 3, BAD: 'x' } });
  assert.equal(table.rates[BASE_CODE], 1);
  assert.equal(table.rates.XX, undefined);
  assert.equal(table.rates.TOOLONG, undefined);
  assert.equal(table.rates.BAD, undefined);
});

test('currency conversion is symmetric', () => {
  const rates = { USD: 1, PHP: 64, EUR: 0.8 };
  assert.equal(convertCurrency(100, 'USD', 'PHP', rates), 6400);
  assert.equal(convertCurrency(6400, 'PHP', 'USD', rates), 100);
  assert.equal(unitRate('EUR', 'USD', rates), 1.25);
  assert.equal(convertCurrency(10, 'USD', 'USD', rates), 10);
  assert.equal(convertCurrency(10, 'USD', 'ZZZ', rates), null);
  assert.equal(convertCurrency('nope', 'USD', 'EUR', rates), null);
});

test('currenciesOf lists common codes first, then the rest sorted', () => {
  const rates = { ZWL: 1, PHP: 1, USD: 1, EUR: 1, AAA: 1 };
  const codes = currenciesOf(rates);
  assert.deepEqual(codes.slice(0, 3), ['USD', 'PHP', 'EUR']);
  assert.deepEqual(codes.slice(3), ['AAA', 'ZWL']);
  for (const code of COMMON_CODES) assert.ok(!codes.includes(code) || rates[code] !== undefined);
});

test('parseRateTable accepts loose input', () => {
  const parsed = parseRateTable('# base USD\nUSD 1\nEUR = 0.92\nPHP:64.5\n\nnonsense\nJPY 0');
  assert.deepEqual(parsed.rates, { USD: 1, EUR: 0.92, PHP: 64.5 });
  assert.equal(parsed.base, 'USD');
  assert.equal(parseRateTable('nothing here'), null);
  assert.equal(formatRates({ base: 'USD', rates: { PHP: 64, EUR: 0.92 } }), 'EUR 0.92\nPHP 64');
});

test('currencyName falls back to the code', () => {
  assert.equal(currencyName('PHP'), 'Philippine Peso');
  assert.equal(currencyName('ZZZ'), 'ZZZ');
});

test('formatMoney groups thousands and honours the decimal setting', () => {
  assert.equal(formatMoney(6415.55, 2), '6,415.55');
  assert.equal(formatMoney(6415.55, 0), '6,416');
  assert.equal(formatMoney(1234567.891, 2), '1,234,567.89');
  assert.equal(formatMoney(1.5, 4), '1.5000');
  assert.equal(formatMoney(0.015, 2), '0.02');
  assert.equal(formatMoney(6415.55, 'auto'), '6,415.55');
  assert.equal(formatMoney(0.000123456, 'auto'), '0.000123');
  assert.equal(formatMoney(NaN, 2), '—');
  assert.equal(formatMoney(Infinity, 2), '—');
});

/* -------------------------------------------------------------------------- */
/* Salary                                                                     */
/* -------------------------------------------------------------------------- */

test('periods per year use the 8/5 default', () => {
  assert.equal(periodsPerYear('hourly'), 2080);
  assert.equal(periodsPerYear('daily'), 260);
  assert.equal(periodsPerYear('weekly'), 52);
  assert.equal(periodsPerYear('biweekly'), 26);
  assert.equal(periodsPerYear('semimonthly'), 24);
  assert.equal(periodsPerYear('monthly'), 12);
  assert.equal(periodsPerYear('yearly'), 1);
  assert.equal(periodsPerYear('fortnightly'), null);
});

test('schedule changes daily and hourly counts but not weekly or longer', () => {
  assert.equal(periodsPerYear('hourly', { hoursPerDay: 4, daysPerWeek: 4 }), 832);
  assert.equal(periodsPerYear('daily', { hoursPerDay: 4, daysPerWeek: 4 }), 208);
  assert.equal(periodsPerYear('weekly', { hoursPerDay: 4, daysPerWeek: 4 }), 52);
  assert.equal(periodsPerYear('monthly', { hoursPerDay: 4, daysPerWeek: 4 }), 12);
});

test('normalizeSchedule falls back on junk and keeps the range', () => {
  assert.deepEqual(normalizeSchedule(), DEFAULT_SCHEDULE);
  assert.deepEqual(normalizeSchedule({ hoursPerDay: 0, daysPerWeek: 9 }), DEFAULT_SCHEDULE);
  assert.deepEqual(normalizeSchedule({ hoursPerDay: 25, daysPerWeek: 0 }), DEFAULT_SCHEDULE);
  assert.deepEqual(normalizeSchedule({ hoursPerDay: '6', daysPerWeek: '3' }), { hoursPerDay: 6, daysPerWeek: 3 });
});

test('annualSalary and salaryBreakdown agree at every period', () => {
  const annual = annualSalary(50000, 'monthly');
  assert.equal(annual, 600000);

  const monthly = salaryBreakdown(annual);
  assert.equal(monthly.monthly, 50000);
  assert.equal(monthly.semimonthly, 25000);
  assert.equal(monthly.biweekly, 600000 / 26);
  assert.equal(monthly.weekly, 600000 / 52);
  assert.equal(monthly.daily, 600000 / 260);
  assert.equal(monthly.hourly, 600000 / 2080);

  for (const { id } of SALARY_PERIODS) {
    assert.ok(Math.abs(monthly[id] * periodsPerYear(id) - annual) < 1e-9);
  }
});

test('salary math rejects negative and non-finite amounts', () => {
  assert.equal(annualSalary(-1, 'monthly'), null);
  assert.equal(annualSalary('nope', 'monthly'), null);
  assert.equal(annualSalary(1, 'fortnightly'), null);
  assert.equal(salaryBreakdown(-1), null);
  assert.equal(salaryBreakdown(NaN), null);
  assert.equal(annualSalary(0, 'monthly'), 0);
});

test('convertSalaryBreakdown converts every period', () => {
  const rates = { PHP: 64, USD: 1 };
  const source = salaryBreakdown(640000);
  const converted = convertSalaryBreakdown(source, 'PHP', 'USD', rates);

  assert.equal(converted.yearly, 10000);
  assert.ok(Math.abs(converted.monthly - 833.3333333333334) < 1e-9);
  assert.equal(convertSalaryBreakdown(source, 'PHP', 'ZZZ', rates), null);
  assert.equal(convertSalaryBreakdown(null, 'PHP', 'USD', rates), null);
});

/* -------------------------------------------------------------------------- */
/* Markdown                                                                   */
/* -------------------------------------------------------------------------- */

test('markdown parses headings, paragraphs, and rules', () => {
  const blocks = parseMarkdown('# Title\n\nBody text.\n\n---\n\n## Sub');
  assert.deepEqual(blocks.map((block) => block.type), ['heading', 'paragraph', 'hr', 'heading']);
  assert.equal(blocks[0].level, 1);
  assert.equal(blocks[3].level, 2);
});

test('markdown keeps headings, lists, and emphasis in HTML', () => {
  const html = markdownToHtml('# Title\n\nSome **bold**, *italic*, and `code`.');
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /<code>code<\/code>/);
});

test('markdown strips the syntax in plain text', () => {
  const plain = markdownToPlain('## Heading\n\nA **bold** and *italic* and `code` word.');
  assert.equal(plain, 'Heading\n\nA bold and italic and code word.');
  assert.ok(!plain.includes('*'));
  assert.ok(!plain.includes('#'));
});

test('markdown links keep the URL in plain text and become anchors in HTML', () => {
  const plain = markdownToPlain('See [the docs](https://example.com/a).');
  assert.equal(plain, 'See the docs (https://example.com/a).');

  const html = markdownToHtml('[the docs](https://example.com/a)');
  assert.equal(html, '<p><a href="https://example.com/a">the docs</a></p>');

  /* A bare URL keeps its text without repeating itself. */
  assert.equal(markdownToPlain('[https://example.com](https://example.com)'), 'https://example.com');
});

test('markdown drops unsafe URLs but keeps the label', () => {
  const html = markdownToHtml('[click](javascript:alert(1))');
  assert.equal(html, '<p>click</p>');

  const image = markdownToHtml('![x](data:text/html,bad)');
  assert.equal(image, '<p>x</p>');
});

test('markdown treats raw HTML as literal text', () => {
  const html = markdownToHtml('a <script>alert(1)</script> b');
  assert.equal(html, '<p>a &lt;script&gt;alert(1)&lt;/script&gt; b</p>');
});

test('markdown handles ordered, unordered, and nested lists', () => {
  const plain = markdownToPlain('- one\n- two\n  - deep\n\n1. first\n2. second');
  assert.equal(plain, '- one\n- two\n  - deep\n\n1. first\n2. second');

  const html = markdownToHtml('1. first\n2. second');
  assert.equal(html, '<ol>\n<li>first</li>\n<li>second</li>\n</ol>');

  const nested = markdownToHtml('- top\n  - inner');
  assert.equal(nested, '<ul>\n<li>\n<p>top</p>\n<ul>\n<li>inner</li>\n</ul>\n</li>\n</ul>');
});

test('markdown honours a start number and blockquotes', () => {
  assert.equal(markdownToHtml('3. third'), '<ol start="3">\n<li>third</li>\n</ol>');
  assert.equal(markdownToHtml('> quoted'), '<blockquote>\n<p>quoted</p>\n</blockquote>');
  assert.equal(markdownToPlain('> quoted'), '  quoted');
});

test('markdown keeps code blocks verbatim', () => {
  const source = '```js\nconst a = 1;\n  spaced\n```';
  assert.equal(markdownToPlain(source), 'const a = 1;\n  spaced');
  assert.equal(
    markdownToHtml(source),
    '<pre><code class="language-js">const a = 1;\n  spaced</code></pre>'
  );
});

test('markdown renders tables with alignment', () => {
  const source = '| Plan | Price |\n| :--- | ---: |\n| Free | 0 |\n| Pro | 49 |';
  const plain = markdownToPlain(source);
  assert.equal(plain, 'Plan  Price\n----  -----\nFree      0\nPro      49');

  const html = markdownToHtml(source);
  assert.match(html, /<th>Plan<\/th>/);
  assert.match(html, /<th style="text-align: right">Price<\/th>/);
  assert.match(html, /<td>Free<\/td><td style="text-align: right">0<\/td>/);
});

test('markdown does not italicise underscores inside a word', () => {
  assert.equal(markdownToPlain('call snake_case_name here'), 'call snake_case_name here');
  assert.equal(markdownToPlain('a _real_ emphasis'), 'a real emphasis');
});

test('markdown handles escapes, hard breaks, and strikethrough', () => {
  assert.equal(markdownToPlain('a \\*literal\\* star'), 'a *literal* star');
  assert.equal(markdownToHtml('one  \ntwo'), '<p>one<br>two</p>');
  assert.equal(markdownToHtml('~~gone~~'), '<p><del>gone</del></p>');
});

test('markdown leaves setext headings as text and copes with empty input', () => {
  assert.equal(markdownToPlain('Title\n====='), 'Title\n=====');
  assert.equal(markdownToPlain(''), '');
  assert.equal(markdownToHtml(''), '');
  assert.equal(markdownToPlain('   \n\n  '), '');
});
