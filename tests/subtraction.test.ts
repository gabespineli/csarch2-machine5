import { describe, expect, it } from 'vitest'
import { decodeDecimal64, encodeDecimal64 } from '../src/features/decimal64/decimal64'
import { subtractDecimal64 } from '../src/features/subtraction/subtractDecimal64'

describe('decimal64 GRS subtraction', () => {
  it.each([
    ['7.5', '2.4', '5.1', [0, 0, 0]],
    ['1e16', '9999999999999999', '1', [0, 0, 0]],
    ['-2.4', '-7.5', '5.1', [0, 0, 0]],
    ['1e16', '-4.999', '1.000000000000000e+16', [4, 9, 1]],
    ['1e16', '-5', '1.000000000000000e+16', [5, 0, 0]],
    ['10000000000000010', '-5', '1.000000000000002e+16', [5, 0, 0]],
    ['1e16', '-5.1', '1.000000000000001e+16', [5, 1, 0]],
    ['-1e16', '5.001', '-1.000000000000001e+16', [5, 0, 1]],
    ['1e16', '0.5', '1.000000000000000e+16', [5, 0, 0]],
    ['1', '1e-398', '1.000000000000000', [9, 9, 1]],
    ['1.000000000000000e-383', '9.99999999999999e-384', '1e-398', [0, 0, 0]],
  ])('subtracts %s − %s', (first, second, decimal, grs) => {
    expect(subtractDecimal64(first, second, 'decimal')).toMatchObject({ decimal, grs })
  })

  it('decodes hexadecimal operands and encodes the difference', () => {
    expect(subtractDecimal64('0x2234 0000 0000 0075', '2234000000000024', 'hex')).toMatchObject({
      decimal: '5.1',
      hex: '2234000000000051',
      grs: [0, 0, 0],
    })
  })

  it('rounds decimal inputs to decimal64 before subtraction', () => {
    const result = subtractDecimal64('1.0000000000000005', '1', 'decimal')
    expect(result).toMatchObject({ decimal: '0e-15', grs: [0, 0, 0] })
    expect(result.steps[0]).toContain('Round First operand to decimal64')
  })

  it.each([
    ['-0', '0', '-0', 'A238000000000000'],
    ['-0', '-0', '0', '2238000000000000'],
    ['Infinity', 'Infinity', 'NaN', '7C00000000000000'],
    ['1', 'Infinity', '-Infinity', 'F800000000000000'],
    ['Infinity', '-Infinity', 'Infinity', '7800000000000000'],
    ['NaN1', '-sNaN2', '-NaN2', 'FC00000000000002'],
    ['9.999999999999999e384', '-5e368', 'Infinity', '7800000000000000'],
  ])('handles the boundary or special case %s − %s', (first, second, decimal, hex) => {
    expect(subtractDecimal64(first, second, 'decimal')).toMatchObject({ decimal, hex })
  })

  it('quietens a hexadecimal signaling NaN and preserves its payload', () => {
    expect(subtractDecimal64('2238000000000001', '7E000000000000FF', 'hex')).toMatchObject({
      decimal: 'NaN999',
      hex: '7C000000000000FF',
      grs: null,
    })
  })

  it('identifies the malformed operand', () => {
    expect(() => subtractDecimal64('2.4', 'abc', 'decimal')).toThrow(/Second operand/)
    expect(() => subtractDecimal64('1234', '2234000000000024', 'hex')).toThrow(/First operand.*16 hexadecimal/)
  })
})

describe('decimal64 DPD encoding', () => {
  it('encodes and decodes every three-digit coefficient', () => {
    const encodings = new Set<string>()
    for (let coefficient = 0n; coefficient < 1000n; coefficient++) {
      const value = { kind: 'finite', negative: false, coefficient, exponent: 0 } as const
      const hex = encodeDecimal64(value)
      encodings.add(hex)
      expect(decodeDecimal64(hex)).toEqual(value)
    }
    expect(encodings.size).toBe(1000)
  })

  it('normalizes redundant declets with three digits in the 8–9 range', () => {
    expect(decodeDecimal64('22380000000003FF')).toEqual(decodeDecimal64('22380000000000FF'))
    expect(encodeDecimal64(decodeDecimal64('22380000000003FF'))).toBe('22380000000000FF')
  })
})
