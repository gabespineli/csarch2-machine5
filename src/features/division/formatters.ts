import { applyRounding, normalizeAndClamp } from './grsEngine';
import { makeSpecial } from './specialCases';
import { DECIMAL64 } from './types';
import type {
  Decimal64Parts,
  FormattedOutputs,
  InputFormat,
  SignBit,
} from './types';

function encodeDpdDeclet(d2: number, d1: number, d0: number): number {
  const a = (d2 >> 3) & 1;
  const b = (d2 >> 2) & 1;
  const c = (d2 >> 1) & 1;
  const d = d2 & 1;

  const e = (d1 >> 3) & 1;
  const f = (d1 >> 2) & 1;
  const g = (d1 >> 1) & 1;
  const h = d1 & 1;

  const i = (d0 >> 3) & 1;
  const j = (d0 >> 2) & 1;
  const k = (d0 >> 1) & 1;
  const m = d0 & 1;

  const selector = (a << 2) | (e << 1) | i;

  let bits: [number, number, number, number, number, number, number, number, number, number];
  switch (selector) {
    case 0b000:
      bits = [b, c, d, f, g, h, 0, j, k, m];
      break;
    case 0b001:
      bits = [b, c, d, f, g, h, 1, 0, 0, m];
      break;
    case 0b010:
      bits = [b, c, d, j, k, h, 1, 0, 1, m];
      break;
    case 0b100:
      bits = [j, k, d, f, g, h, 1, 1, 0, m];
      break;
    case 0b110:
      bits = [j, k, d, 0, 0, h, 1, 1, 1, m];
      break;
    case 0b101:
      bits = [f, g, d, 0, 1, h, 1, 1, 1, m];
      break;
    case 0b011:
      bits = [b, c, d, 1, 0, h, 1, 1, 1, m];
      break;
    default:
      bits = [0, 0, d, 1, 1, h, 1, 1, 1, m];
      break;
  }

  let value = 0;
  for (const bit of bits) {
    value = (value << 1) | bit;
  }
  return value;
}

function decodeDpdDeclet(declet: number): [number, number, number] {
  const p = (declet >> 9) & 1;
  const q = (declet >> 8) & 1;
  const r = (declet >> 7) & 1;
  const s = (declet >> 6) & 1;
  const t = (declet >> 5) & 1;
  const u = (declet >> 4) & 1;
  const v = (declet >> 3) & 1;
  const w = (declet >> 2) & 1;
  const x = (declet >> 1) & 1;
  const y = declet & 1;

  if (v === 0) {
    return [(p << 2) | (q << 1) | r, (s << 2) | (t << 1) | u, (w << 2) | (x << 1) | y];
  }

  if (w === 0 && x === 0) {
    return [(p << 2) | (q << 1) | r, (s << 2) | (t << 1) | u, 8 | y];
  }

  if (w === 0 && x === 1) {
    return [(p << 2) | (q << 1) | r, 8 | u, (s << 2) | (t << 1) | y];
  }

  if (w === 1 && x === 0) {
    return [8 | r, (s << 2) | (t << 1) | u, (p << 2) | (q << 1) | y];
  }

  if (s === 0 && t === 0) {
    return [8 | r, 8 | u, (p << 2) | (q << 1) | y];
  }

  if (s === 0 && t === 1) {
    return [8 | r, (p << 2) | (q << 1) | u, 8 | y];
  }

  if (s === 1 && t === 0) {
    return [(p << 2) | (q << 1) | r, 8 | u, 8 | y];
  }

  return [8 | r, 8 | u, 8 | y];
}

function encodeDecimal64Bits(value: Decimal64Parts): bigint {
  if (value.kind === 'nan') {
    return 0x7c00000000000000n;
  }

  const signBit = BigInt(value.sign) << 63n;

  if (value.kind === 'infinity') {
    return signBit | (0b11110n << 58n);
  }

  const biasedExp =
    value.kind === 'zero'
      ? DECIMAL64.BIAS
      : Math.max(0, Math.min(767, value.exponent + DECIMAL64.BIAS));

  const expTop = (biasedExp >> 8) & 0b11;
  const expCont = biasedExp & 0xff;

  const digitsStr = value.significand.toString().padStart(DECIMAL64.PRECISION, '0');
  const msd = Number(digitsStr[0]);

  const combination =
    msd >= 8
      ? (0b11 << 3) | (expTop << 1) | (msd & 1)
      : (expTop << 3) | msd;

  let trailing = 0n;
  for (let i = 0; i < 5; i += 1) {
    const offset = 1 + i * 3;
    const declet = encodeDpdDeclet(
      Number(digitsStr[offset]),
      Number(digitsStr[offset + 1]),
      Number(digitsStr[offset + 2]),
    );
    trailing = (trailing << 10n) | BigInt(declet);
  }

  return (
    signBit |
    (BigInt(combination) << 58n) |
    (BigInt(expCont) << 50n) |
    trailing
  );
}

function decodeDecimal64Hex(raw: string): Decimal64Parts {
  const cleaned = raw.trim().replace(/^0[xX]/, '').replace(/[\s_]/g, '');
  if (!/^[0-9a-fA-F]{16}$/.test(cleaned)) {
    throw new Error(`Invalid Decimal64 hexadecimal input: "${raw}"`);
  }

  const bits = BigInt(`0x${cleaned}`);
  const sign: SignBit = ((bits >> 63n) & 1n) === 1n ? 1 : 0;
  const combination = Number((bits >> 58n) & 0b11111n);
  const expCont = Number((bits >> 50n) & 0xffn);

  if ((combination & 0b11110) === 0b11110) {
    if ((combination & 1) === 1) {
      return makeSpecial('nan');
    }
    return makeSpecial('infinity', sign);
  }

  let expTop: number;
  let msd: number;

  if ((combination & 0b11000) === 0b11000) {
    expTop = (combination >> 1) & 0b11;
    msd = 8 | (combination & 1);
  } else {
    expTop = (combination >> 3) & 0b11;
    msd = combination & 0b111;
  }

  const biasedExp = (expTop << 8) | expCont;
  const exponent = biasedExp - DECIMAL64.BIAS;

  let digits = String(msd);
  for (let i = 0; i < 5; i += 1) {
    const shift = BigInt((4 - i) * 10);
    const declet = Number((bits >> shift) & 0x3ffn);
    const [d2, d1, d0] = decodeDpdDeclet(declet);
    digits += `${d2}${d1}${d0}`;
  }

  const significand = BigInt(digits);
  if (significand === 0n) {
    return makeSpecial('zero', sign);
  }

  return {
    kind: 'finite',
    sign,
    exponent,
    significand,
  };
}

function parseDecimalString(raw: string): Decimal64Parts {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new Error('Operand cannot be empty.');
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'nan' || lower === '+nan' || lower === '-nan') {
    return makeSpecial('nan');
  }

  let sign: SignBit = 0;
  let body = trimmed;
  if (body.startsWith('-')) {
    sign = 1;
    body = body.slice(1);
  } else if (body.startsWith('+')) {
    body = body.slice(1);
  }

  const lowerBody = body.toLowerCase();
  if (lowerBody === 'infinity' || lowerBody === 'inf') {
    return makeSpecial('infinity', sign);
  }

  const match = /^(\d+(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?$/.exec(body);
  if (!match) {
    throw new Error(`Invalid decimal input: "${raw}"`);
  }

  const mantissa = match[1];
  const explicitExp = match[2] !== undefined ? Number.parseInt(match[2], 10) : 0;

  const dotIndex = mantissa.indexOf('.');
  const fracLength = dotIndex === -1 ? 0 : mantissa.length - dotIndex - 1;
  const rawDigits = mantissa.replace('.', '').replace(/^0+/, '');

  if (rawDigits.length === 0) {
    return makeSpecial('zero', sign);
  }

  let exponent = explicitExp - fracLength;
  let significand: bigint;

  if (rawDigits.length > DECIMAL64.PRECISION) {
    const kept = rawDigits.slice(0, DECIMAL64.PRECISION);
    const dropped = rawDigits.slice(DECIMAL64.PRECISION);
    const guard = Number(dropped[0] ?? '0');
    const round = Number(dropped[1] ?? '0');
    const sticky: 0 | 1 = /[1-9]/.test(dropped.slice(2)) ? 1 : 0;

    exponent += dropped.length;
    significand = applyRounding(
      BigInt(kept),
      { guard, round, sticky },
      sign,
      'round-to-nearest-even',
    );
  } else {
    significand = BigInt(rawDigits);
  }

  return normalizeAndClamp(sign, significand, exponent, 'round-to-nearest-even');
}

function formatSpacedBinary(bits: bigint): string {
  const bin = bits.toString(2).padStart(64, '0');
  const sign = bin.slice(0, 1);
  const combination = bin.slice(1, 6);
  const expCont = bin.slice(6, 14);
  const declets: string[] = [];
  for (let i = 14; i < 64; i += 10) {
    declets.push(bin.slice(i, i + 10));
  }
  return `${sign} ${combination} ${expCont} ${declets.join(' ')}`;
}

function formatDecimalString(value: Decimal64Parts): string {
  if (value.kind === 'nan') {
    return 'NaN';
  }

  const prefix = value.sign === 1 ? '-' : '';

  if (value.kind === 'infinity') {
    return `${prefix}Infinity`;
  }

  if (value.kind === 'zero') {
    return `${prefix}0`;
  }

  const digits = value.significand.toString();
  const adjustedExp = value.exponent + digits.length - 1;

  if (adjustedExp >= -6 && adjustedExp < DECIMAL64.PRECISION) {
    if (value.exponent >= 0) {
      return `${prefix}${digits}${'0'.repeat(value.exponent)}`;
    }
    const splitPos = digits.length + value.exponent;
    if (splitPos > 0) {
      return `${prefix}${digits.slice(0, splitPos)}.${digits.slice(splitPos)}`;
    }
    return `${prefix}0.${'0'.repeat(-splitPos)}${digits}`;
  }

  const lead = digits[0];
  const rest = digits.slice(1).replace(/0+$/, '');
  const mantissa = rest.length > 0 ? `${lead}.${rest}` : lead;
  const expSign = adjustedExp >= 0 ? '+' : '';
  return `${prefix}${mantissa}e${expSign}${adjustedExp}`;
}

export function parseOperand(raw: string, format: InputFormat): Decimal64Parts {
  return format === 'hex' ? decodeDecimal64Hex(raw) : parseDecimalString(raw);
}

export function formatDecimal64Result(value: Decimal64Parts): FormattedOutputs {
  const bits = encodeDecimal64Bits(value);
  return {
    decimal: formatDecimalString(value),
    binary: formatSpacedBinary(bits),
    hex: bits.toString(16).toUpperCase().padStart(16, '0'),
  };
}
