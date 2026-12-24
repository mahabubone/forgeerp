export interface DecimalRules {
  /** Blank values are valid for optional fields. */
  allowEmpty?: boolean;
  /** Negative values are valid (rare); default is non-negative. */
  allowNegative?: boolean;
  /** Maximum number of digits after the decimal point. */
  maxScale?: number;
}

/**
 * Validates the *string* representation of a decimal value.
 * Never parses into a JavaScript number — prices, factors and reorder points
 * travel through the API as exact decimal strings.
 */
export function isValidDecimal(value: string | null | undefined, rules: DecimalRules = {}): boolean {
  const raw = (value ?? '').trim();
  if (!raw) return rules.allowEmpty === true;
  const maxScale = rules.maxScale ?? 6;
  const sign = rules.allowNegative ? '-?' : '';
  const pattern = new RegExp(`^${sign}(?:\\d+(?:\\.\\d{1,${maxScale}})?|\\.\\d{1,${maxScale}})$`);
  return pattern.test(raw);
}

/** A factor or credit limit must be greater than zero without using floats. */
export function isPositiveDecimal(value: string | null | undefined, rules: DecimalRules = {}): boolean {
  const raw = normalizeDecimal(value);
  if (!isValidDecimal(raw, rules)) return false;
  return !/^0+(?:\.0+)?$/.test(raw) && !/^\.0+$/.test(raw);
}

/** Trim a decimal string without converting it to a number. */
export function normalizeDecimal(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function scaleOf(value: string): number {
  const [, fraction = ''] = normalizeDecimal(value).split('.');
  return fraction.length;
}

function toScaledBigInt(value: string, scale: number): bigint {
  const raw = normalizeDecimal(value);
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [whole = '0', fraction = ''] = unsigned.split('.');
  const padded = fraction.padEnd(scale, '0').slice(0, scale);
  const result =
    BigInt(whole || '0') * 10n ** BigInt(scale) + BigInt(padded || '0');
  return negative ? -result : result;
}

function fromScaledBigInt(value: bigint, scale: number): string {
  if (scale === 0) return value.toString();
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const factor = 10n ** BigInt(scale);
  const whole = absolute / factor;
  const fraction = (absolute % factor).toString().padStart(scale, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}

/** Exact subtraction of decimal strings using BigInt, never floating point. */
export function subtractDecimals(a: string, b: string): string {
  const scale = Math.max(scaleOf(a), scaleOf(b));
  return fromScaledBigInt(toScaledBigInt(a, scale) - toScaledBigInt(b, scale), scale);
}

/** Exact addition of decimal strings using BigInt, never floating point. */
export function addDecimals(a: string, b: string): string {
  const scale = Math.max(scaleOf(a), scaleOf(b));
  return fromScaledBigInt(toScaledBigInt(a, scale) + toScaledBigInt(b, scale), scale);
}

/** Sum decimal strings exactly; returns '0' for an empty list. */
export function sumDecimals(values: Array<string | null | undefined>): string {
  return values.reduce<string>((sum, value) => {
    const raw = normalizeDecimal(value);
    return raw ? addDecimals(sum, raw) : sum;
  }, '0');
}
