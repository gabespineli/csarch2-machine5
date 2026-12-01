import { describe, expect, it } from 'vitest'
import {
  decodeDecimal64,
  encodeDecimal64,
  formatDecimal64,
  parseDecimal64,
} from '../src/features/decimal64/decimal64'

function toBinary(hex: string) {
  const bits = BigInt(`0x${hex}`).toString(2).padStart(64, '0')
  return [bits.slice(0, 1), bits.slice(1, 6), bits.slice(6, 14), bits.slice(14)].join(' ')
}

describe('Decimal to Decimal64 conversion', () => {
  it.each([
    ['5.1', '2234000000000051'],
    ['-5.1', 'A234000000000051'],
    ['0', '2238000000000000'],
    ['-0', 'A238000000000000'],
    ['Infinity', '7800000000000000'],
    ['-Infinity', 'F800000000000000'],
    ['NaN', '7C00000000000000'],
  ])('converts %s to expected hexadecimal', (input, expectedHex) => {
    const result = parseDecimal64(input)
    expect(encodeDecimal64(result.value)).toBe(expectedHex)
  })


  it('returns a 64-bit binary representation grouped as sign, combination, exponent, and coefficient', () => {
    const hex = encodeDecimal64(parseDecimal64('5.1').value)
    const binary = toBinary(hex)
    expect(binary.split(' ').map((group) => group.length)).toEqual([1, 5, 8, 50])
    expect(binary.replaceAll(' ', '')).toHaveLength(64)
  })

  it('decodes the encoded value back to its decimal representation', () => {
    const encoded = encodeDecimal64(parseDecimal64('5.1').value)
    expect(formatDecimal64(decodeDecimal64(encoded))).toBe('5.1')
  })

  it('rounds a value that exceeds Decimal64 precision', () => {
    const result = parseDecimal64('1.0000000000000005')
    expect(result.inexact).toBe(true)
    expect(formatDecimal64(result.value)).toBe('1.000000000000000')
  })

  it.each(['abc', '', '1.2.3', '--5', '1e'])('rejects invalid decimal input: %s', (input) => {
    expect(() => parseDecimal64(input)).toThrow()
  })
})
