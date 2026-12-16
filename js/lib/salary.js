/* Gross salary math. One annual figure is the source of truth; every period
   derives from it. Tax and contributions are deliberately out of scope. */

import { convertCurrency } from './currency.js';

export const SALARY_PERIODS = [
  { id: 'hourly', label: 'Hourly' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'biweekly', label: 'Bi-weekly' },
  { id: 'semimonthly', label: 'Semi-monthly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' }
];

export const DEFAULT_SCHEDULE = { hoursPerDay: 8, daysPerWeek: 5 };

export const WEEKS_PER_YEAR = 52;

/** Hours per day and days per week, with sane fallbacks. */
export function normalizeSchedule(schedule = {}) {
  const hours = Number(schedule.hoursPerDay);
  const days = Number(schedule.daysPerWeek);

  return {
    hoursPerDay: Number.isFinite(hours) && hours > 0 && hours <= 24
      ? hours
      : DEFAULT_SCHEDULE.hoursPerDay,
    daysPerWeek: Number.isFinite(days) && days > 0 && days <= 7
      ? days
      : DEFAULT_SCHEDULE.daysPerWeek
  };
}

/** How many times `period` fits in a year under this schedule. */
export function periodsPerYear(period, schedule = DEFAULT_SCHEDULE) {
  const { hoursPerDay, daysPerWeek } = normalizeSchedule(schedule);
  const days = daysPerWeek * WEEKS_PER_YEAR;

  switch (period) {
    case 'hourly': return hoursPerDay * days;
    case 'daily': return days;
    case 'weekly': return WEEKS_PER_YEAR;
    case 'biweekly': return WEEKS_PER_YEAR / 2;
    case 'semimonthly': return 24;
    case 'monthly': return 12;
    case 'yearly': return 1;
    default: return null;
  }
}

/** Annual gross pay for an amount paid once per `period`. */
export function annualSalary(amount, period, schedule = DEFAULT_SCHEDULE) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) return null;

  const count = periodsPerYear(period, schedule);
  if (count == null) return null;

  return value * count;
}

/** Every period's gross pay, derived from one annual figure. */
export function salaryBreakdown(annual, schedule = DEFAULT_SCHEDULE) {
  const value = Number(annual);
  if (!Number.isFinite(value) || value < 0) return null;

  const breakdown = {};
  for (const { id } of SALARY_PERIODS) {
    const count = periodsPerYear(id, schedule);
    breakdown[id] = value / count;
  }
  return breakdown;
}

/** The same breakdown in another currency, or null when a rate is missing. */
export function convertSalaryBreakdown(breakdown, from, to, rates) {
  if (!breakdown) return null;

  const converted = {};
  for (const [id, value] of Object.entries(breakdown)) {
    const result = convertCurrency(value, from, to, rates);
    if (result == null) return null;
    converted[id] = result;
  }
  return converted;
}
