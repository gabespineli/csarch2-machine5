// Sample results for the UI preview, including DPD-encoded decimal64 values.
export const conversionExample = {
  decimal: '12.5',
  hex: '22340000000000A5',
} as const

export const arithmeticExamples = {
  division: {
    operands: { decimal: ['1', '3'], hex: ['2238000000000001', '2238000000000003'] },
    result: { decimal: '0.3333333333333333', hex: '2DF9B36CDB36CDB3' },
    grs: ['3', '3', '1'],
    steps: [
      'Divide 1 by 3 to get the repeating quotient 0.333…',
      'Keep 16 significant digits. The next two digits are 3 and 3.',
      'The remaining digits are nonzero, so the sticky bit is 1.',
      'The guard digit is below 5, so keep the retained digits.',
    ],
  },
  subtraction: {
    operands: { decimal: ['7.5', '2.4'], hex: ['2234000000000075', '2234000000000024'] },
    result: { decimal: '5.1', hex: '2234000000000051' },
    grs: ['0', '0', '0'],
    steps: [
      'Express both operands in tenths: 75 × 10⁻¹ and 24 × 10⁻¹.',
      'Subtract the coefficients: 75 − 24 = 51.',
      'The exact result is 51 × 10⁻¹, or 5.1. All three GRS values are zero.',
    ],
  },
} as const

export const roundingExamples = {
  decimal: { input: '1.25', digits: '2', values: ['1.2', '1.3', '1.2', '1.2'] },
  binary: { input: '1.01', digits: '2', values: ['1.0', '1.1', '1.0', '1.0'] },
} as const

export function matchesOperand(value: string, example: string, format: 'decimal' | 'hex') {
  if (format === 'hex') {
    return value.trim().replace(/^0x/i, '').replace(/\s/g, '').toUpperCase() === example
  }

  return value.trim() === example
}
