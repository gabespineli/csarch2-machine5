export const conversionExample = '12.5'

export const arithmeticExamples = {
  division: {
    operands: { decimal: ['1', '3'], hex: ['2238000000000001', '2238000000000003'] },
  },
  subtraction: {
    operands: { decimal: ['7.5', '2.4'], hex: ['2234000000000075', '2234000000000024'] },
  },
} as const

export const roundingExamples = {
  decimal: { input: '1.25', digits: '2' },
  binary: { input: '1.01', digits: '2' },
} as const
