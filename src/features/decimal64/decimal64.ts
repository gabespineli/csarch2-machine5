export const DECIMAL64_PRECISION = 16
const MIN_EXPONENT = -398
const MAX_EXPONENT = 369
const EXPONENT_BIAS = 398
const DECLET_MASK = 0x3ffn
const TRAILING_MASK = (1n << 50n) - 1n
const SIGN_BIT = 1n << 63n
const SIGNALING_BIT = 1n << 57n

export type FiniteDecimal64 = {
  kind: 'finite'
  negative: boolean
  coefficient: bigint
  exponent: number
}

export type Decimal64 = FiniteDecimal64
  | { kind: 'infinity'; negative: boolean }
  | { kind: 'nan'; negative: boolean; signaling: boolean; payload: bigint }

export type GRS = readonly [guard: number, round: number, sticky: number]

function encodeDeclet(hundreds: number, tens: number, ones: number) {
  const largeDigits = ((hundreds >> 3) << 2) | ((tens >> 3) << 1) | (ones >> 3)
  const left = hundreds & 7
  const middle = tens & 7
  const right = ones & 7
  const leftLow = left & 1
  const middleLow = middle & 1
  const rightLow = right & 1

  // Pack pqr, stu, and vwxy according to which BCD digits are 8 or 9.
  // https://speleotrove.com/decimal/DPDecimal.html
  switch (largeDigits) {
    case 0: return (left << 7) | (middle << 4) | right
    case 1: return (left << 7) | (middle << 4) | 0b1000 | rightLow
    case 2: return (left << 7) | (((right & 6) | middleLow) << 4) | 0b1010 | rightLow
    case 3: return (left << 7) | ((4 | middleLow) << 4) | 0b1110 | rightLow
    case 4: return (((right & 6) | leftLow) << 7) | (middle << 4) | 0b1100 | rightLow
    case 5: return (((middle & 6) | leftLow) << 7) | ((2 | middleLow) << 4) | 0b1110 | rightLow
    case 6: return (((right & 6) | leftLow) << 7) | (middleLow << 4) | 0b1110 | rightLow
    default: return (leftLow << 7) | ((6 | middleLow) << 4) | 0b1110 | rightLow
  }
}

const dpdToDigits: number[] = []
const digitsToDpd = Array.from({ length: 1000 }, (_, digits) => {
  const hundreds = Math.floor(digits / 100)
  const tens = Math.floor(digits / 10) % 10
  const ones = digits % 10
  const declet = encodeDeclet(hundreds, tens, ones)
  dpdToDigits[declet] = digits
  if (hundreds >= 8 && tens >= 8 && ones >= 8) {
    // The top two bits are ignored when all three digits are 8 or 9.
    dpdToDigits[declet | 0x100] = digits
    dpdToDigits[declet | 0x200] = digits
    dpdToDigits[declet | 0x300] = digits
  }
  return declet
})

function decodeTrailing(bits: bigint) {
  let coefficient = 0n
  for (let shift = 40n; shift >= 0n; shift -= 10n) {
    coefficient = coefficient * 1000n + BigInt(dpdToDigits[Number((bits >> shift) & DECLET_MASK)])
  }
  return coefficient
}

function encodeTrailing(coefficient: bigint) {
  let bits = 0n
  for (let shift = 0n; shift < 50n; shift += 10n) {
    bits |= BigInt(digitsToDpd[Number(coefficient % 1000n)]) << shift
    coefficient /= 1000n
  }
  return bits
}

export function decodeDecimal64(hex: string): Decimal64 {
  const input = hex.trim().replace(/^0x/i, '').replace(/\s/g, '')
  if (!/^[0-9a-f]{16}$/i.test(input)) {
    throw new Error('Enter exactly 16 hexadecimal digits for a decimal64 DPD value.')
  }

  const bits = BigInt(`0x${input}`)
  const negative = (bits & SIGN_BIT) !== 0n
  const combination = Number((bits >> 58n) & 31n)
  if (combination === 30) return { kind: 'infinity', negative }
  if (combination === 31) {
    return {
      kind: 'nan',
      negative,
      signaling: (bits & SIGNALING_BIT) !== 0n,
      payload: decodeTrailing(bits & TRAILING_MASK),
    }
  }

  const leadingIsLarge = combination >= 24
  const leadingDigit = leadingIsLarge ? 8 + (combination & 1) : combination & 7
  const exponentHigh = leadingIsLarge ? (combination >> 1) & 3 : combination >> 3
  const exponentLow = Number((bits >> 50n) & 255n)
  return {
    kind: 'finite',
    negative,
    coefficient: BigInt(leadingDigit) * 10n ** 15n + decodeTrailing(bits & TRAILING_MASK),
    exponent: ((exponentHigh << 8) | exponentLow) - EXPONENT_BIAS,
  }
}

export function encodeDecimal64(value: Decimal64) {
  let bits = value.negative ? SIGN_BIT : 0n
  if (value.kind === 'infinity') {
    bits |= 30n << 58n
  } else if (value.kind === 'nan') {
    bits |= (31n << 58n) | encodeTrailing(value.payload)
    if (value.signaling) bits |= SIGNALING_BIT
  } else {
    const biased = value.exponent + EXPONENT_BIAS
    const exponentHigh = biased >> 8
    const leadingDigit = Number(value.coefficient / (10n ** 15n))
    const combination = leadingDigit < 8
      ? (exponentHigh << 3) | leadingDigit
      : 24 | (exponentHigh << 1) | (leadingDigit & 1)
    bits |= (BigInt(combination) << 58n) | (BigInt(biased & 255) << 50n)
    bits |= encodeTrailing(value.coefficient)
  }
  return bits.toString(16).toUpperCase().padStart(16, '0')
}

export function roundToDecimal64(negative: boolean, digits: string, exponent: bigint) {
  const precisionDrop = BigInt(Math.max(0, digits.length - DECIMAL64_PRECISION))
  const exponentDrop = BigInt(MIN_EXPONENT) - exponent
  const drop = digits === '0' ? 0n : exponentDrop > precisionDrop ? exponentDrop : precisionDrop
  const cutoff = Number(BigInt(digits.length) - drop)
  const kept = digits.slice(0, Math.max(0, cutoff)) || '0'
  const guard = Number(digits[cutoff] ?? '0')
  const round = Number(digits[cutoff + 1] ?? '0')
  const sticky = /[1-9]/.test(digits.slice(Math.max(0, cutoff + 2))) ? 1 : 0
  const grs: GRS = [guard, round, sticky]

  // A guard of 5 is a tie only when every digit after it is zero.
  const tie = guard === 5 && round === 0 && sticky === 0
  const increment = guard > 5 || (guard === 5 && !tie) || (tie && Number(kept.at(-1)) % 2 === 1)
  const inexact = guard !== 0 || round !== 0 || sticky !== 0
  let coefficient = BigInt(kept) + (increment ? 1n : 0n)
  let resultExponent = exponent + drop
  const carry = coefficient === 10n ** BigInt(DECIMAL64_PRECISION)
  if (carry) {
    coefficient /= 10n
    resultExponent += 1n
  }

  let value: Decimal64
  if (coefficient === 0n) {
    const boundedExponent = Math.max(MIN_EXPONENT, Math.min(MAX_EXPONENT, Number(resultExponent)))
    value = { kind: 'finite', negative, coefficient, exponent: boundedExponent }
  } else if (resultExponent > BigInt(MAX_EXPONENT)) {
    const padding = resultExponent - BigInt(MAX_EXPONENT)
    const coefficientLength = coefficient.toString().length
    value = padding > BigInt(DECIMAL64_PRECISION - coefficientLength)
      ? { kind: 'infinity', negative }
      : {
          kind: 'finite',
          negative,
          coefficient: coefficient * 10n ** padding,
          exponent: MAX_EXPONENT,
        }
  } else {
    value = { kind: 'finite', negative, coefficient, exponent: Number(resultExponent) }
  }

  return { value, kept, grs, tie, increment, inexact: inexact || value.kind === 'infinity', carry }
}

export function parseDecimal64(input: string): { value: Decimal64; inexact: boolean } {
  const text = input.trim()
  const special = /^([+-]?)(inf(?:inity)?|s?nan)(\d*)$/i.exec(text)
  if (special) {
    const [, sign, kind, payload] = special
    const negative = sign === '-'
    const lower = kind.toLowerCase()
    if (lower.startsWith('inf') && payload === '') {
      return { value: { kind: 'infinity', negative }, inexact: false }
    }
    if (lower.endsWith('nan') && payload.length <= 15) {
      return {
        value: { kind: 'nan', negative, signaling: lower === 'snan', payload: BigInt(payload || '0') },
        inexact: false,
      }
    }
  }

  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/i.exec(text)
  if (!match) {
    throw new Error('Enter a decimal number, Infinity, or NaN. Scientific notation such as 1.25e-3 is supported.')
  }
  const [, sign, integer = '', fraction, fractionOnly, scientificExponent = '0'] = match
  const fractionalDigits = fraction ?? fractionOnly ?? ''
  const digits = (integer + fractionalDigits).replace(/^0+/, '') || '0'
  const exponent = BigInt(scientificExponent) - BigInt(fractionalDigits.length)
  return roundToDecimal64(sign === '-', digits, exponent)
}

export function formatDecimal64(value: Decimal64): string {
  const sign = value.negative ? '-' : ''
  if (value.kind === 'infinity') return sign + 'Infinity'
  if (value.kind === 'nan') {
    const payload = value.payload === 0n ? '' : value.payload.toString()
    return sign + (value.signaling ? 'sNaN' : 'NaN') + payload
  }
  const digits = value.coefficient.toString()
  const decimalPoint = digits.length + value.exponent
  if (value.exponent <= 0 && decimalPoint > 0) {
    return sign + digits.slice(0, decimalPoint) + (decimalPoint < digits.length ? '.' + digits.slice(decimalPoint) : '')
  }
  if (value.exponent < 0 && decimalPoint >= -5) {
    return sign + '0.' + '0'.repeat(-decimalPoint) + digits
  }
  const mantissa = digits.length > 1 ? digits[0] + '.' + digits.slice(1) : digits
  const adjustedExponent = decimalPoint - 1
  return sign + mantissa + 'e' + (adjustedExponent >= 0 ? '+' : '') + adjustedExponent
}
