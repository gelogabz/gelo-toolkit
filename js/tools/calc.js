/* Convert & calculate: units, percentages, px/rem, calculator. */

import { UNIT_GROUPS, getGroup, convert, formatNumber } from '../lib/units.js';
import {
  pxToRem, remToPx, percentOf, whatPercent, percentChange, evaluateExpression
} from '../lib/misc.js';
import {
  BASE_CODE, COMMON_CODES, currenciesOf, convertCurrency, currencyName, formatMoney, unitRate
} from '../lib/currency.js';
import {
  SALARY_PERIODS, annualSalary, convertSalaryBreakdown, normalizeSchedule, salaryBreakdown
} from '../lib/salary.js';
import { describeRates, loadRates } from '../rates.js';
import {
  h, field, input, select, btn, panel, copyButton, icon, isTypingTarget, debounce
} from '../ui.js';

const unitsTool = {
  id: 'unit-converter',
  name: 'Unit converter',
  roles: ['everyday'],
  blurb: 'Length, mass, temperature, data size, and time in one place.',
  keywords: ['unit', 'convert', 'length', 'mass', 'temperature', 'celsius', 'fahrenheit', 'bytes', 'time'],
  icon: 'swap',

  render(root) {
    const defaults = {
      length: ['m', 'ft'],
      mass: ['kg', 'lb'],
      temperature: ['c', 'f'],
      data: ['MB', 'MiB'],
      time: ['h', 'min']
    };

    const groupSelect = select(UNIT_GROUPS.map((group) => [group.id, group.label]), { value: 'length' });
    const valueInput = input({ type: 'number', step: 'any', value: '1', class: 'input-mono' });
    const fromSelect = select([], {});
    const toSelect = select([], {});
    const decimals = select([
      ['auto', 'Auto'],
      ['0', '0'],
      ['1', '1'],
      ['2', '2'],
      ['3', '3'],
      ['4', '4'],
      ['6', '6']
    ], { value: 'auto' });
    const result = h('div', { class: 'ratio' });
    const resultUnit = h('span', { class: 'mono small muted' });
    const tableWrap = h('div', { class: 'table-wrap' });

    const formatValue = (number) => decimals.value === 'auto'
      ? formatNumber(number)
      : formatNumber(number, Number(decimals.value));

    const setOptions = (element, units, selected) => {
      element.replaceChildren(...units.map((unit) => h('option', { value: unit.id, text: unit.label })));
      if (selected) element.value = selected;
    };

    const fillGroup = () => {
      const group = getGroup(groupSelect.value);
      const [from, to] = defaults[group.id] || [group.units[0].id, group.units[1]?.id || group.units[0].id];
      setOptions(fromSelect, group.units, from);
      setOptions(toSelect, group.units, to);
    };

    const update = () => {
      const group = getGroup(groupSelect.value);
      const raw = valueInput.value.trim();
      const value = Number(raw);

      if (raw === '' || !Number.isFinite(value)) {
        result.textContent = '—';
        resultUnit.textContent = '';
        tableWrap.replaceChildren();
        return;
      }

      const converted = convert(value, group.id, fromSelect.value, toSelect.value);
      const target = group.units.find((unit) => unit.id === toSelect.value);
      result.textContent = formatValue(converted);
      resultUnit.textContent = target ? target.label : '';

      tableWrap.replaceChildren(
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', { text: 'Unit' }), h('th', { text: 'Value' }))),
          h('tbody', {},
            ...group.units.map((unit) =>
              h('tr', {},
                h('td', { text: unit.label }),
                h('td', { class: 'num', text: formatValue(convert(value, group.id, fromSelect.value, unit.id)) })
              )
            )
          )
        )
      );
    };

    const swap = btn([icon('swap'), h('span', { text: 'Swap' })], () => {
      const from = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = from;
      update();
    }, { variant: 'ghost', size: 'sm' });

    groupSelect.addEventListener('change', () => {
      fillGroup();
      update();
    });
    valueInput.addEventListener('input', update);
    fromSelect.addEventListener('change', update);
    toSelect.addEventListener('change', update);
    decimals.addEventListener('change', update);

    root.append(
      panel('Convert',
        h('div', { class: 'cols cols-2' },
          field('Category', groupSelect),
          field('Value', valueInput),
          field('From', fromSelect),
          field('To', toSelect),
          field('Decimals', decimals)
        ),
        h('div', { class: 'row row-between row-wrap' },
          h('div', { class: 'row row-wrap' }, result, resultUnit, copyButton(() => `${result.textContent}${resultUnit.textContent ? ` ${resultUnit.textContent}` : ''}`)),
          swap
        )
      ),
      panel('All units', tableWrap)
    );

    fillGroup();
    update();
  }
};

const percentTool = {
  id: 'percentage',
  name: 'Percentage calculator',
  roles: ['everyday', 'enablement'],
  blurb: 'Three everyday percentage questions, answered without a scratchpad.',
  keywords: ['percentage', 'percent', 'discount', 'increase', 'decrease', 'change', 'math'],
  icon: 'percent',

  render(root) {
    const make = (inputs, compute) => {
      const result = h('div', { class: 'result-value' });
      const run = () => {
        const values = inputs.map((node) => Number(node.value));
        if (values.some((value) => !Number.isFinite(value))) {
          result.textContent = '—';
          return;
        }
        result.textContent = compute(...values);
      };
      for (const node of inputs) node.addEventListener('input', run);
      run();
      return { inputs, result, run };
    };

    const a1 = input({ type: 'number', step: 'any', value: '15', class: 'input-mono' });
    const a2 = input({ type: 'number', step: 'any', value: '240', class: 'input-mono' });
    const ofCalc = make([a1, a2], (percent, value) => formatNumber(percentOf(percent, value)));

    const b1 = input({ type: 'number', step: 'any', value: '45', class: 'input-mono' });
    const b2 = input({ type: 'number', step: 'any', value: '180', class: 'input-mono' });
    const ratioCalc = make([b1, b2], (part, whole) => {
      const result = whatPercent(part, whole);
      return result == null ? 'Cannot divide by zero' : `${formatNumber(result)}%`;
    });

    const c1 = input({ type: 'number', step: 'any', value: '80', class: 'input-mono' });
    const c2 = input({ type: 'number', step: 'any', value: '100', class: 'input-mono' });
    const changeCalc = make([c1, c2], (from, to) => {
      const result = percentChange(from, to);
      if (result == null) return 'Start value cannot be zero';
      const label = result > 0 ? 'increase' : result < 0 ? 'decrease' : 'no change';
      return `${formatNumber(Math.abs(result))}% ${label}`;
    });

    root.append(
      panel('X% of Y',
        h('div', { class: 'row row-wrap' },
          h('span', { class: 'small muted', text: 'What is' }),
          a1,
          h('span', { class: 'small muted', text: '% of' }),
          a2
        ),
        h('div', { class: 'row row-between row-wrap' }, h('span', { class: 'field-label', text: 'Result' }), ofCalc.result)
      ),
      panel('X is what percent of Y',
        h('div', { class: 'row row-wrap' }, b1, h('span', { class: 'small muted', text: 'is what percent of' }), b2),
        h('div', { class: 'row row-between row-wrap' }, h('span', { class: 'field-label', text: 'Result' }), ratioCalc.result)
      ),
      panel('Percent change',
        h('div', { class: 'row row-wrap' }, c1, h('span', { class: 'small muted', text: '→' }), c2),
        h('div', { class: 'row row-between row-wrap' }, h('span', { class: 'field-label', text: 'Change' }), changeCalc.result)
      )
    );
  }
};

const remTool = {
  id: 'px-rem',
  name: 'PX ↔ REM converter',
  roles: ['web'],
  blurb: 'Convert between px and rem at your root size, with a common-size table.',
  keywords: ['px', 'rem', 'em', 'font size', 'css', 'root', 'convert'],
  icon: 'ruler',

  render(root) {
    const base = input({ type: 'number', min: '1', step: 'any', value: '16', class: 'input-mono' });
    const px = input({ type: 'number', step: 'any', value: '24', class: 'input-mono' });
    const rem = input({ type: 'number', step: 'any', value: '1.5', class: 'input-mono' });
    const tableWrap = h('div', { class: 'table-wrap' });

    const common = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 56, 64, 72, 80, 96];

    const buildTable = () => {
      const root = Number(base.value);
      if (!(root > 0)) {
        tableWrap.replaceChildren();
        return;
      }
      tableWrap.replaceChildren(
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', { text: 'Pixels' }), h('th', { text: 'Rem' }))),
          h('tbody', {},
            ...common.map((value) =>
              h('tr', {},
                h('td', { text: `${value}px` }),
                h('td', { class: 'num', text: `${formatNumber(pxToRem(value, root))}rem` })
              )
            )
          )
        )
      );
    };

    const syncFromPx = () => {
      const root = Number(base.value);
      const value = Number(px.value);
      if (!(root > 0) || !Number.isFinite(value)) {
        rem.value = '';
        return;
      }
      rem.value = formatNumber(pxToRem(value, root));
    };

    const syncFromRem = () => {
      const root = Number(base.value);
      const value = Number(rem.value);
      if (!(root > 0) || !Number.isFinite(value)) {
        px.value = '';
        return;
      }
      px.value = formatNumber(remToPx(value, root));
    };

    px.addEventListener('input', syncFromPx);
    rem.addEventListener('input', syncFromRem);
    base.addEventListener('input', () => {
      syncFromPx();
      buildTable();
    });

    root.append(
      panel('Convert',
        h('div', { class: 'cols cols-3' },
          field('Root font size (px)', base),
          field('Pixels', px),
          field('Rem', rem)
        ),
        h('p', { class: 'field-hint', text: '1rem equals the root font size. Browsers default to 16px unless the user changes it.' })
      ),
      panel('Common sizes', tableWrap)
    );

    buildTable();
  }
};

/* A pointer click must not leave the control focused: with focus on a key,
   Enter would press that key again instead of evaluating the expression.
   Keyboard activation (detail === 0) keeps focus, so Tab + Enter still works. */
const blurAfterPointerClick = (event) => {
  if (event.detail > 0) event.currentTarget.blur();
};

const calculatorTool = {
  id: 'calculator',
  name: 'Quick calculator',
  roles: ['everyday'],
  blurb: 'A keypad and a keyboard, with history you can click back into.',
  keywords: ['calculator', 'math', 'arithmetic', 'keypad', 'expression', 'add', 'divide', 'multiply', 'parentheses'],
  icon: 'calculator',

  render(root) {
    let expression = '';
    let display = '';
    let lastResult = '0';
    let justEvaluated = false;
    const history = [];

    const expressionLine = h('div', { class: 'calc-expr', text: '' });
    const resultLine = h('div', { class: 'calc-result', text: '0' });
    const historyList = h('div', { class: 'history' });

    const render = () => {
      expressionLine.textContent = display || ' ';
      resultLine.textContent = lastResult;
    };

    const renderHistory = () => {
      historyList.replaceChildren(
        ...history.slice(0, 8).map((entry) =>
          h('button', {
            type: 'button',
            text: `${entry.expression} = ${entry.result}`,
            'on:click': (event) => {
              expression = entry.result;
              display = entry.result;
              lastResult = entry.result;
              justEvaluated = false;
              render();
              blurAfterPointerClick(event);
            }
          })
        )
      );
    };

    const evaluate = () => {
      if (!expression.trim()) return;
      try {
        const value = evaluateExpression(expression);
        const formatted = formatNumber(value);
        display = expression;
        history.unshift({ expression, result: formatted });
        lastResult = formatted;
        expression = formatted;
        justEvaluated = true;
        renderHistory();
      } catch (err) {
        display = err.message;
        lastResult = 'Error';
        justEvaluated = false;
        expressionLine.textContent = display;
        resultLine.textContent = lastResult;
        return;
      }
      render();
    };

    const press = (token) => {
      if (token === 'equals') {
        evaluate();
        return;
      }
      if (token === 'clear') {
        expression = '';
        display = '';
        lastResult = '0';
        justEvaluated = false;
        render();
        return;
      }
      if (token === 'back') {
        expression = expression.slice(0, -1);
        display = expression;
        justEvaluated = false;
        render();
        return;
      }

      if (justEvaluated) {
        if (/^[0-9.(]$/.test(token)) {
          expression = '';
          display = '';
        }
        justEvaluated = false;
      }

      expression += token;
      display = expression;
      render();
    };

    const keys = [
      ['C', 'clear', 'key-op'], ['⌫', 'back', 'key-op'], ['(', '(', 'key-op'], [')', ')', 'key-op'],
      ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '/', 'key-op'],
      ['4', '4'], ['5', '5'], ['6', '6'], ['×', '*', 'key-op'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['−', '-', 'key-op'],
      ['0', '0'], ['.', '.'], ['=', 'equals', 'key-eq'], ['+', '+', 'key-op']
    ];

    const keypad = h('div', { class: 'keys' },
      ...keys.map(([label, token, extra]) =>
        h('button', {
          type: 'button',
          class: `key ${extra || ''}`.trim(),
          text: label,
          'aria-label': token === 'clear' ? 'Clear' : token === 'back' ? 'Backspace' : token === 'equals' ? 'Equals' : label,
          'on:click': (event) => {
            press(token);
            blurAfterPointerClick(event);
          }
        })
      )
    );

    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      /* Leave keys aimed at a field alone. A focused button owns its own
         activation keys, so Enter and Space still press it. */
      if (isTypingTarget(event.target)) return;
      if (event.target?.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ')) return;

      const map = {
        Enter: 'equals',
        '=': 'equals',
        Backspace: 'back',
        Escape: 'clear',
        Delete: 'clear',
        '×': '*',
        '÷': '/'
      };

      let token = map[event.key];

      if (!token) {
        if (/^[0-9.]$/.test(event.key) || '+-*/()'.includes(event.key)) token = event.key;
      }

      if (!token) return;
      event.preventDefault();
      event.stopPropagation();
      press(token);
    };

    /* Capture phase, so a handled key never reaches the app's "/" shortcut. */
    window.addEventListener('keydown', onKeyDown, true);

    render();

    root.append(
      h('div', { class: 'calc' },
        panel('Calculator',
          h('div', { class: 'calc-display' }, expressionLine, resultLine),
          keypad,
          h('p', { class: 'field-hint', text: 'Keyboard works too: digits, operators, Enter to evaluate, Backspace to delete, Escape to clear. A number beside a bracket multiplies, so 2(3+4) is 14.' }),
          historyList
        )
      )
    );

    return () => window.removeEventListener('keydown', onKeyDown, true);
  }
};

const currencyTool = {
  id: 'currency',
  name: 'Currency converter',
  roles: ['everyday'],
  blurb: 'Convert between 160+ currencies at live rates, with the rate you used shown.',
  keywords: ['currency', 'exchange', 'rate', 'money', 'forex', 'usd', 'php', 'eur', 'convert', 'peso'],
  icon: 'currency',

  render(root) {
    const amount = input({ type: 'number', step: 'any', value: '100', class: 'input-mono' });
    const fromSelect = select([], {});
    const toSelect = select([], {});
    const decimals = select([
      ['2', '2'],
      ['0', '0'],
      ['3', '3'],
      ['4', '4'],
      ['auto', 'Auto']
    ], { value: '2' });

    const result = h('div', { class: 'ratio' });
    const resultCode = h('span', { class: 'mono small muted' });
    const unitLine = h('span', { class: 'mono small muted' });
    const status = h('span', { class: 'small muted' });
    const error = h('p', { class: 'error', hidden: true });
    const tableWrap = h('div', { class: 'table-wrap' });

    let rates = null;

    const formatValue = (value) => formatMoney(value, decimals.value === 'auto' ? 'auto' : Number(decimals.value));

    const fillPickers = () => {
      const codes = currenciesOf(rates.rates);
      const previousFrom = fromSelect.value;
      const previousTo = toSelect.value;

      const options = codes.map((code) => [code, `${code} — ${currencyName(code)}`]);
      fromSelect.replaceChildren(...options.map(([value, label]) => h('option', { value, text: label })));
      toSelect.replaceChildren(...options.map(([value, label]) => h('option', { value, text: label })));

      fromSelect.value = codes.includes(previousFrom) ? previousFrom : (codes.includes(BASE_CODE) ? BASE_CODE : codes[0]);
      toSelect.value = codes.includes(previousTo) ? previousTo : (codes.includes('PHP') ? 'PHP' : codes[1] || codes[0]);
    };

    const update = () => {
      if (!rates) return;

      const value = Number(amount.value);
      const from = fromSelect.value;
      const to = toSelect.value;
      const converted = convertCurrency(value, from, to, rates.rates);

      if (converted == null) {
        result.textContent = '—';
        resultCode.textContent = '';
      } else {
        result.textContent = formatValue(converted);
        resultCode.textContent = to;
      }

      const single = unitRate(from, to, rates.rates);
      unitLine.textContent = single == null ? '' : `1 ${from} = ${formatValue(single)} ${to}`;

      if (!Number.isFinite(value)) {
        tableWrap.replaceChildren();
        return;
      }

      const codes = currenciesOf(rates.rates);
      tableWrap.replaceChildren(
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            h('th', { text: 'Currency' }),
            h('th', { text: 'Name' }),
            h('th', { text: '1 ' + from }),
            h('th', { text: 'Amount' })
          )),
          h('tbody', {},
            ...codes.map((code) =>
              h('tr', {},
                h('td', { class: 'mono', text: code }),
                h('td', { text: currencyName(code) }),
                h('td', { class: 'num', text: formatValue(unitRate(from, code, rates.rates)) }),
                h('td', { class: 'num', text: formatValue(convertCurrency(value, from, code, rates.rates)) })
              )
            )
          )
        )
      );
    };

    const load = async ({ silent = false } = {}) => {
      if (!silent) {
        status.textContent = 'Fetching live rates…';
        error.hidden = true;
      }

      const result = await loadRates();
      if (result) {
        rates = result.payload;
        fillPickers();
        status.textContent = describeRates(result.payload, result.live);
        update();
        return;
      }

      rates = null;
      error.hidden = false;
      error.textContent = 'Could not reach a rate service. Check your connection and try again.';
      status.textContent = 'No rates yet.';
    };

    const refreshBtn = btn('Refresh rates', () => load(), { variant: 'ghost', size: 'sm' });

    const swap = btn([icon('swap'), h('span', { text: 'Swap' })], () => {
      const from = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = from;
      update();
    }, { variant: 'ghost', size: 'sm' });

    amount.addEventListener('input', debounce(update, 140));
    fromSelect.addEventListener('change', update);
    toSelect.addEventListener('change', update);
    decimals.addEventListener('change', update);

    root.append(
      panel('Convert',
        h('div', { class: 'cols cols-2' },
          field('Amount', amount),
          field('From', fromSelect),
          field('To', toSelect),
          field('Decimals', decimals)
        ),
        h('div', { class: 'row row-between row-wrap' },
          h('div', { class: 'row row-wrap' }, result, resultCode, copyButton(() => `${result.textContent} ${resultCode.textContent}`.trim())),
          swap
        ),
        unitLine
      ),
      panel('Rates',
        h('div', { class: 'row row-between row-wrap' }, status, refreshBtn),
        error,
        h('p', { class: 'field-hint', text: 'This is the one tool here that uses the network: it asks a public rate service for the latest table. Nothing you type is sent, and the last copy is kept in this browser so the tool still works offline.' })
      ),
      panel('All currencies', tableWrap)
    );

    load({ silent: true });
  }
};

const salaryTool = {
  id: 'salary',
  name: 'Salary converter',
  roles: ['everyday'],
  blurb: 'Gross pay across hourly, daily, weekly, bi-weekly, semi-monthly, monthly, and yearly, in two currencies.',
  keywords: ['salary', 'pay', 'wage', 'hourly', 'daily', 'weekly', 'biweekly', 'semi-monthly', 'monthly', 'yearly', 'annual', 'gross', 'income', 'remote', 'php', 'usd'],
  icon: 'currency',

  render(root) {
    const amount = input({ type: 'number', step: 'any', min: '0', value: '50000', class: 'input-mono' });
    const period = select(SALARY_PERIODS.map(({ id, label }) => [id, label]), { value: 'monthly' });
    const fromSelect = select([], {});
    const toSelect = select([], {});
    const hours = input({ type: 'number', step: 'any', min: '0', max: '24', value: '8', class: 'input-mono' });
    const days = input({ type: 'number', step: 'any', min: '0', max: '7', value: '5', class: 'input-mono' });

    const status = h('span', { class: 'small muted' });
    const error = h('p', { class: 'error', hidden: true });
    const scheduleHint = h('p', { class: 'field-hint' });
    const tableWrap = h('div', { class: 'table-wrap' });

    let rates = null;
    let plain = '';

    const fillPickers = () => {
      const codes = rates ? currenciesOf(rates.rates) : COMMON_CODES;
      const previousFrom = fromSelect.value;
      const previousTo = toSelect.value;

      const options = codes.map((code) => [code, `${code} — ${currencyName(code)}`]);
      fromSelect.replaceChildren(...options.map(([value, label]) => h('option', { value, text: label })));
      toSelect.replaceChildren(...options.map(([value, label]) => h('option', { value, text: label })));

      fromSelect.value = codes.includes(previousFrom) ? previousFrom : (codes.includes('PHP') ? 'PHP' : codes[0]);
      toSelect.value = codes.includes(previousTo) ? previousTo : (codes.includes('USD') ? 'USD' : codes[1] || codes[0]);
    };

    const update = () => {
      const schedule = normalizeSchedule({ hoursPerDay: hours.value, daysPerWeek: days.value });
      const hoursPerYear = schedule.hoursPerDay * schedule.daysPerWeek * 52;
      scheduleHint.textContent = `At ${schedule.hoursPerDay} hours a day, ${schedule.daysPerWeek} days a week: ${formatMoney(hoursPerYear, 0)} working hours and ${formatMoney(schedule.daysPerWeek * 52, 0)} working days a year.`;

      const annual = annualSalary(amount.value, period.value, schedule);
      if (annual == null) {
        plain = '';
        tableWrap.replaceChildren(h('p', { class: 'field-hint', text: 'Enter a salary amount to see every pay period.' }));
        return;
      }

      const source = salaryBreakdown(annual, schedule);
      const from = fromSelect.value;
      const to = toSelect.value;
      const canConvert = Boolean(rates) && from !== to;
      const converted = canConvert ? convertSalaryBreakdown(source, from, to, rates.rates) : null;

      tableWrap.replaceChildren(
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            h('th', { text: 'Pay period' }),
            h('th', { text: `Gross (${from})` }),
            converted ? h('th', { text: `Gross (${to})` }) : null
          )),
          h('tbody', {},
            ...SALARY_PERIODS.map(({ id, label }) =>
              h('tr', {},
                h('td', { text: label }),
                h('td', { class: 'num mono', text: formatMoney(source[id], 2) }),
                converted ? h('td', { class: 'num mono', text: formatMoney(converted[id], 2) }) : null
              )
            )
          )
        )
      );

      const periodLabel = SALARY_PERIODS.find(({ id }) => id === period.value)?.label || 'Pay';
      plain = [
        `Gross pay, ${periodLabel.toLowerCase()}: ${formatMoney(Number(amount.value), 2)} ${from}`,
        ''
      ].concat(
        SALARY_PERIODS.map(({ id, label }) =>
          `${label}: ${formatMoney(source[id], 2)} ${from}${converted ? ` (${formatMoney(converted[id], 2)} ${to})` : ''}`
        )
      ).join('\n');
    };

    const load = async ({ silent = false } = {}) => {
      if (!silent) {
        status.textContent = 'Fetching live rates…';
        error.hidden = true;
      }

      const result = await loadRates();
      if (result) {
        rates = result.payload;
        fillPickers();
        status.textContent = describeRates(result.payload, result.live);
        error.hidden = true;
      } else {
        rates = null;
        status.textContent = 'No rate table available, so amounts stay in one currency.';
        error.hidden = false;
        error.textContent = 'Could not reach a rate service. Check your connection and try again.';
      }

      update();
    };

    const refreshBtn = btn('Refresh rates', () => load(), { variant: 'ghost', size: 'sm' });

    const swap = btn([icon('swap'), h('span', { text: 'Swap' })], () => {
      const from = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = from;
      update();
    }, { variant: 'ghost', size: 'sm' });

    amount.addEventListener('input', debounce(update, 140));
    period.addEventListener('change', update);
    fromSelect.addEventListener('change', update);
    toSelect.addEventListener('change', update);
    hours.addEventListener('input', debounce(update, 140));
    days.addEventListener('input', debounce(update, 140));

    root.append(
      panel('Salary',
        h('div', { class: 'cols cols-2' },
          field('Amount', amount),
          field('Pay period', period),
          field('From currency', fromSelect),
          field('To currency', toSelect)
        ),
        h('div', { class: 'row row-between row-wrap' },
          h('p', { class: 'field-hint', text: 'Gross pay only: no tax, contributions, or other deductions are subtracted.' }),
          swap
        )
      ),
      panel('Work schedule',
        h('div', { class: 'cols cols-2' },
          field('Hours per day', hours),
          field('Days per week', days)
        ),
        scheduleHint
      ),
      panel('Every pay period',
        h('div', { class: 'row row-between row-wrap' },
          status,
          h('div', { class: 'row row-wrap' }, refreshBtn, copyButton(() => plain))
        ),
        error,
        tableWrap,
        h('p', { class: 'field-hint', text: 'Yearly is the base: monthly is yearly ÷ 12, semi-monthly ÷ 24, bi-weekly ÷ 26, weekly ÷ 52. Daily and hourly use the schedule above. Currency conversion shares the currency converter’s rate table.' })
      )
    );

    fillPickers();
    update();
    load({ silent: true });
  }
};

export const calcTools = [unitsTool, percentTool, remTool, calculatorTool, currencyTool, salaryTool];
