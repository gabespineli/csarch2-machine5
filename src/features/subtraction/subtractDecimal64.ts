import {
  decodeDecimal64,
  encodeDecimal64,
  formatDecimal64,
  parseDecimal64,
  roundToDecimal64,
} from '../decimal64/decimal64'
import type { Decimal64, FiniteDecimal64, GRS } from '../decimal64/decimal64'

export type SubtractionResult = {
  decimal: string
  hex: string
  grs: GRS | null
  steps: string[]
}

function readOperand(input: string, format: 'decimal' | 'hex', label: string, steps: string[]) {
  try {
    if (format === 'hex') {
      const value = decodeDecimal64(input)
      steps.push(`Decode ${label} from decimal64 DPD: ${formatDecimal64(value)}.`)
      return value
    }

    const { value, inexact } = parseDecimal64(input)
    if (inexact) {
      steps.push(`Round ${label} to decimal64 before subtracting: ${formatDecimal64(value)}.`)
    }
    return value
  } catch (error) {
    if (error instanceof Error) throw new Error(`${label}: ${error.message}`)
    throw error
  }
}

function subtractSpecial(left: Decimal64, right: Decimal64, steps: string[]): Decimal64 {
  const nanOperands = [left, right].filter((value) => value.kind === 'nan')
  const nan = nanOperands.find((value) => value.signaling) ?? nanOperands[0]
  if (nan) {
    steps.push(nan.signaling
      ? 'A signaling NaN makes this an invalid operation and is returned as a quiet NaN.'
      : 'The quiet NaN operand propagates to the result.')
    return { ...nan, signaling: false }
  }

  if (left.kind === 'infinity') {
    if (right.kind === 'infinity' && left.negative === right.negative) {
      steps.push('Subtracting infinities with the same sign is invalid and produces a quiet NaN.')
      return { kind: 'nan', negative: false, signaling: false, payload: 0n }
    }
    steps.push('The difference has the sign of the first operand, which is infinite.')
    return left
  }

  if (right.kind === 'infinity') {
    steps.push('Subtracting infinity from a finite value produces infinity with the opposite sign.')
    return { ...right, negative: !right.negative }
  }

  throw new Error('Expected at least one non-finite operand.')
}

function alignedCoefficient(value: FiniteDecimal64, exponent: number) {
  const magnitude = value.coefficient * 10n ** BigInt(value.exponent - exponent)
  return value.negative ? -magnitude : magnitude
}

export function subtractDecimal64(first: string, second: string, format: 'decimal' | 'hex'): SubtractionResult {
  const steps: string[] = []
  const left = readOperand(first, format, 'First operand', steps)
  const right = readOperand(second, format, 'Second operand', steps)

  if (left.kind !== 'finite' || right.kind !== 'finite') {
    const result = subtractSpecial(left, right, steps)
    return { decimal: formatDecimal64(result), hex: encodeDecimal64(result), grs: null, steps }
  }

  // Preserve every aligned digit through subtraction. Cancellation or a borrow
  // can change which digits become guard, round, and sticky.
  const exponent = Math.min(left.exponent, right.exponent)
  const alignedLeft = alignedCoefficient(left, exponent)
  const alignedRight = alignedCoefficient(right, exponent)
  const difference = alignedLeft - alignedRight
  const negativeZero = left.coefficient === 0n && right.coefficient === 0n && left.negative && !right.negative
  const negative = difference < 0n || negativeZero
  const magnitude = difference < 0n ? -difference : difference
  const { value, kept, grs, tie, increment, carry } = roundToDecimal64(
    negative, magnitude.toString(), BigInt(exponent),
  )
  const [guard, round, sticky] = grs

  steps.push(`Align both operands to exponent ${exponent}: ${alignedLeft} × 10^${exponent} and ${alignedRight} × 10^${exponent}.`)
  steps.push(`Subtract the signed coefficients: ${alignedLeft} − (${alignedRight}) = ${difference}.`)
  if (negativeZero) steps.push('Negative zero minus positive zero gives negative zero.')

  steps.push(`The retained magnitude is ${kept}. The guard digit is ${guard}, the round digit is ${round}, and the sticky bit is ${sticky}.`)
  if (tie) {
    steps.push(increment
      ? 'The difference is exactly halfway and the last retained digit is odd. Increase the coefficient to make it even.'
      : 'The difference is exactly halfway and the last retained digit is even. Keep the coefficient.')
  } else if (guard !== 0 || round !== 0 || sticky !== 0) {
    steps.push(increment
      ? 'The discarded digits are above halfway. Increase the magnitude by one unit in the last retained place.'
      : 'The discarded digits are below halfway. Keep the retained magnitude.')
  } else if (value.kind !== 'infinity') {
    steps.push('All discarded digits are zero. The difference is exact.')
  }
  if (carry) steps.push('The rounding increment produced a carry. Shift the coefficient right and increase the exponent by one.')
  if (value.kind === 'infinity') steps.push('The rounded difference exceeds the decimal64 range and overflows to infinity.')

  const decimal = formatDecimal64(value)
  steps.push(`Final decimal64 result: ${decimal}.`)
  return { decimal, hex: encodeDecimal64(value), grs, steps }
}
