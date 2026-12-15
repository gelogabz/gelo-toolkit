/* Unit conversion tables. Factors are relative to each group's base unit. */

export const UNIT_GROUPS = [
  {
    id: 'length',
    label: 'Length',
    units: [
      { id: 'm', label: 'Meter (m)', factor: 1 },
      { id: 'km', label: 'Kilometer (km)', factor: 1000 },
      { id: 'cm', label: 'Centimeter (cm)', factor: 0.01 },
      { id: 'mm', label: 'Millimeter (mm)', factor: 0.001 },
      { id: 'mi', label: 'Mile (mi)', factor: 1609.344 },
      { id: 'yd', label: 'Yard (yd)', factor: 0.9144 },
      { id: 'ft', label: 'Foot (ft)', factor: 0.3048 },
      { id: 'in', label: 'Inch (in)', factor: 0.0254 },
      { id: 'nmi', label: 'Nautical mile (nmi)', factor: 1852 }
    ]
  },
  {
    id: 'mass',
    label: 'Mass',
    units: [
      { id: 'kg', label: 'Kilogram (kg)', factor: 1 },
      { id: 'g', label: 'Gram (g)', factor: 0.001 },
      { id: 'mg', label: 'Milligram (mg)', factor: 0.000001 },
      { id: 't', label: 'Metric ton (t)', factor: 1000 },
      { id: 'lb', label: 'Pound (lb)', factor: 0.45359237 },
      { id: 'oz', label: 'Ounce (oz)', factor: 0.028349523125 },
      { id: 'st', label: 'Stone (st)', factor: 6.35029318 }
    ]
  },
  {
    id: 'temperature',
    label: 'Temperature',
    units: [
      { id: 'c', label: 'Celsius (°C)' },
      { id: 'f', label: 'Fahrenheit (°F)' },
      { id: 'k', label: 'Kelvin (K)' }
    ]
  },
  {
    id: 'data',
    label: 'Data size',
    units: [
      { id: 'B', label: 'Byte (B)', factor: 1 },
      { id: 'KB', label: 'Kilobyte (KB, 1000 B)', factor: 1000 },
      { id: 'MB', label: 'Megabyte (MB, 1000² B)', factor: 1e6 },
      { id: 'GB', label: 'Gigabyte (GB, 1000³ B)', factor: 1e9 },
      { id: 'TB', label: 'Terabyte (TB, 1000⁴ B)', factor: 1e12 },
      { id: 'KiB', label: 'Kibibyte (KiB, 1024 B)', factor: 1024 },
      { id: 'MiB', label: 'Mebibyte (MiB, 1024² B)', factor: 1048576 },
      { id: 'GiB', label: 'Gibibyte (GiB, 1024³ B)', factor: 1073741824 },
      { id: 'TiB', label: 'Tebibyte (TiB, 1024⁴ B)', factor: 1099511627776 },
      { id: 'bit', label: 'Bit (b)', factor: 0.125 }
    ]
  },
  {
    id: 'time',
    label: 'Time',
    units: [
      { id: 's', label: 'Second (s)', factor: 1 },
      { id: 'ms', label: 'Millisecond (ms)', factor: 0.001 },
      { id: 'min', label: 'Minute (min)', factor: 60 },
      { id: 'h', label: 'Hour (h)', factor: 3600 },
      { id: 'd', label: 'Day (d)', factor: 86400 },
      { id: 'wk', label: 'Week (wk)', factor: 604800 },
      { id: 'mo', label: 'Month (mo, 30.4375 d)', factor: 2629800 },
      { id: 'yr', label: 'Year (yr, 365.25 d)', factor: 31557600 }
    ]
  }
];

export function getGroup(groupId) {
  return UNIT_GROUPS.find((group) => group.id === groupId) || UNIT_GROUPS[0];
}

export function convert(value, groupId, fromId, toId) {
  const group = getGroup(groupId);
  const from = group.units.find((unit) => unit.id === fromId);
  const to = group.units.find((unit) => unit.id === toId);
  if (!from || !to) throw new Error('Unknown unit.');

  if (group.id === 'temperature') {
    const celsius = toCelsius(value, from.id);
    return fromCelsius(celsius, to.id);
  }

  return (value * from.factor) / to.factor;
}

function toCelsius(value, unit) {
  if (unit === 'c') return value;
  if (unit === 'f') return (value - 32) * (5 / 9);
  if (unit === 'k') return value - 273.15;
  throw new Error('Unknown temperature unit.');
}

function fromCelsius(value, unit) {
  if (unit === 'c') return value;
  if (unit === 'f') return value * (9 / 5) + 32;
  if (unit === 'k') return value + 273.15;
  throw new Error('Unknown temperature unit.');
}

/** Trim floating-point noise while keeping small values readable.
    Pass `decimals` to fix the number of decimal places instead. */
export function formatNumber(value, decimals = null) {
  if (!Number.isFinite(value)) return '—';
  if (decimals != null) {
    const places = Math.min(20, Math.max(0, Math.floor(decimals)));
    return value.toFixed(places);
  }
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e15 || abs < 1e-9) {
    return value
      .toExponential(6)
      .replace(/(\.\d*?)0+e/, '$1e')
      .replace(/\.e/, 'e');
  }
  return String(Number(value.toPrecision(12)));
}
