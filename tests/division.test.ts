import { describe, expect, it } from 'vitest';
import {
  DECIMAL64,
  applyRounding,
  computePreliminaryExponent,
  computeResultSign,
  divideDecimal64,
  divideSignificandsWithGrs,
  formatDecimal64Result,
  makeSpecial,
  normalizeAndClamp,
  parseOperand,
  resolveSpecialDivision,
} from '../src/features/division';

describe('GRS Division', () => {
  describe('Special cases (resolveSpecialDivision)', () => {
    const posOne = {
      kind: 'finite' as const,
      sign: 0 as const,
      exponent: 0,
      significand: 1n,
    };
    const negOne = {
      kind: 'finite' as const,
      sign: 1 as const,
      exponent: 0,
      significand: 1n,
    };

    it('returns NaN when either operand is NaN', () => {
      const nan = makeSpecial('nan');
      expect(resolveSpecialDivision(nan, posOne)?.kind).toBe('nan');
      expect(resolveSpecialDivision(posOne, nan)?.kind).toBe('nan');
    });

    it('returns NaN for 0 / 0 and Infinity / Infinity', () => {
      expect(
        resolveSpecialDivision(makeSpecial('zero', 0), makeSpecial('zero', 1))
          ?.kind,
      ).toBe('nan');
      expect(
        resolveSpecialDivision(
          makeSpecial('infinity', 0),
          makeSpecial('infinity', 1),
        )?.kind,
      ).toBe('nan');
    });

    it('returns ±Infinity when dividing a finite non-zero number by ±0', () => {
      const posInf = resolveSpecialDivision(posOne, makeSpecial('zero', 0));
      expect(posInf).toEqual(makeSpecial('infinity', 0));

      const negInf = resolveSpecialDivision(posOne, makeSpecial('zero', 1));
      expect(negInf).toEqual(makeSpecial('infinity', 1));
    });

    it('returns ±0 when dividing ±0 by a finite non-zero number', () => {
      expect(resolveSpecialDivision(makeSpecial('zero', 0), negOne)).toEqual(
        makeSpecial('zero', 1),
      );
      expect(resolveSpecialDivision(makeSpecial('zero', 1), negOne)).toEqual(
        makeSpecial('zero', 0),
      );
    });

    it('returns ±0 when dividing a finite number by ±Infinity', () => {
      expect(
        resolveSpecialDivision(posOne, makeSpecial('infinity', 1)),
      ).toEqual(makeSpecial('zero', 1));
      expect(
        resolveSpecialDivision(negOne, makeSpecial('infinity', 1)),
      ).toEqual(makeSpecial('zero', 0));
    });

    it('returns ±Infinity when dividing ±Infinity by finite or zero', () => {
      expect(
        resolveSpecialDivision(makeSpecial('infinity', 1), posOne),
      ).toEqual(makeSpecial('infinity', 1));
      expect(
        resolveSpecialDivision(
          makeSpecial('infinity', 1),
          makeSpecial('zero', 1),
        ),
      ).toEqual(makeSpecial('infinity', 0));
    });

    it('returns null when both operands are finite non-zero', () => {
      expect(resolveSpecialDivision(posOne, negOne)).toBeNull();
    });
  });

  describe('GRS Engine', () => {
    it('computeResultSign XORs signs', () => {
      expect(computeResultSign(0, 0)).toBe(0);
      expect(computeResultSign(0, 1)).toBe(1);
      expect(computeResultSign(1, 0)).toBe(1);
      expect(computeResultSign(1, 1)).toBe(0);
    });

    it('computePreliminaryExponent subtracts exponents', () => {
      expect(computePreliminaryExponent(5, 2)).toBe(3);
      expect(computePreliminaryExponent(-2, 4)).toBe(-6);
    });

    it('divideSignificandsWithGrs computes exact quotient and G=0, R=0, S=0 for 10 / 2', () => {
      const raw = divideSignificandsWithGrs(10n, 2n);
      expect(raw.quotient).toBe(5_000_000_000_000_000n);
      expect(raw.exponentShift).toBe(-15);
      expect(raw.grs).toEqual({ guard: 0, round: 0, sticky: 0 });
    });

    it('divideSignificandsWithGrs sets sticky=1 for repeating decimals like 1 / 3', () => {
      const raw = divideSignificandsWithGrs(1n, 3n);
      expect(raw.quotient).toBe(3_333_333_333_333_333n);
      expect(raw.exponentShift).toBe(-16);
      expect(raw.grs).toEqual({ guard: 3, round: 3, sticky: 1 });
    });

    it('applyRounding handles all 4 rounding modes', () => {
      expect(
        applyRounding(
          12n,
          { guard: 5, round: 0, sticky: 0 },
          0,
          'round-to-nearest-even',
        ),
      ).toBe(12n);
      expect(
        applyRounding(
          13n,
          { guard: 5, round: 0, sticky: 0 },
          0,
          'round-to-nearest-even',
        ),
      ).toBe(14n);
      expect(
        applyRounding(
          12n,
          { guard: 5, round: 0, sticky: 1 },
          0,
          'round-to-nearest-even',
        ),
      ).toBe(13n);

      expect(
        applyRounding(12n, { guard: 9, round: 9, sticky: 1 }, 0, 'chopping'),
      ).toBe(12n);

      expect(
        applyRounding(12n, { guard: 0, round: 0, sticky: 1 }, 0, 'round-up'),
      ).toBe(13n);
      expect(
        applyRounding(12n, { guard: 9, round: 9, sticky: 1 }, 1, 'round-up'),
      ).toBe(12n);

      expect(
        applyRounding(12n, { guard: 9, round: 9, sticky: 1 }, 0, 'round-down'),
      ).toBe(12n);
      expect(
        applyRounding(12n, { guard: 0, round: 0, sticky: 1 }, 1, 'round-down'),
      ).toBe(13n);
    });

    it('normalizeAndClamp handles carry-out, overflow, and subnormal underflow', () => {
      const carry = normalizeAndClamp(
        0,
        10_000_000_000_000_000n,
        0,
        'round-to-nearest-even',
      );
      expect(carry).toEqual({
        kind: 'finite',
        sign: 0,
        exponent: 16,
        significand: 1n,
      });

      const overflowInf = normalizeAndClamp(
        1,
        1_000_000_000_000_000n,
        DECIMAL64.Q_MAX + 5,
        'round-to-nearest-even',
      );
      expect(overflowInf).toEqual(makeSpecial('infinity', 1));

      const overflowChop = normalizeAndClamp(
        0,
        1_000_000_000_000_000n,
        DECIMAL64.Q_MAX + 5,
        'chopping',
      );
      expect(overflowChop).toEqual({
        kind: 'finite',
        sign: 0,
        exponent: DECIMAL64.Q_MAX,
        significand: DECIMAL64.MAX_SIGNIFICAND,
      });

      const subnormal = normalizeAndClamp(
        0,
        12345n,
        DECIMAL64.Q_MIN - 2,
        'round-to-nearest-even',
      );
      expect(subnormal).toEqual({
        kind: 'finite',
        sign: 0,
        exponent: DECIMAL64.Q_MIN,
        significand: 123n,
      });

      const underflowZero = normalizeAndClamp(
        1,
        5n,
        DECIMAL64.Q_MIN - 50,
        'chopping',
      );
      expect(underflowZero).toEqual(makeSpecial('zero', 1));
    });
  });

  describe('Parsing, Formatting, and End-to-End divideDecimal64', () => {
    it('rounds a subnormal quotient directly at the Decimal64 minimum exponent', () => {
      const result = divideDecimal64({
        dividend: '4999999999999998e-398',
        divisor: '1999999999999999',
        inputFormat: 'decimal',
        roundingMode: 'round-to-nearest-even',
      });

      expect(result.outputs.decimal).toBe('3e-398');
      expect(result.grs).toEqual({ guard: 5, round: 0, sticky: 1 });
    });

    it('parses decimal inputs including signs, scientific notation, and specials', () => {
      expect(parseOperand('-12.5', 'decimal')).toEqual({
        kind: 'finite',
        sign: 1,
        exponent: -1,
        significand: 125n,
      });
      expect(parseOperand('1.5e-2', 'decimal')).toEqual({
        kind: 'finite',
        sign: 0,
        exponent: -3,
        significand: 15n,
      });
      expect(parseOperand('Infinity', 'decimal')).toEqual(
        makeSpecial('infinity', 0),
      );
      expect(parseOperand('NaN', 'decimal')).toEqual(makeSpecial('nan'));
    });

    it('uses the same Decimal64 rounding for subnormal operands as conversion', () => {
      expect(parseOperand('2.5000000000000001e-398', 'decimal')).toEqual({
        kind: 'finite',
        sign: 0,
        exponent: -398,
        significand: 3n,
      });
    });

    it('round-trips Decimal64 DPD hex encoding and decoding', () => {
      const value = parseOperand('1', 'decimal');
      const formatted = formatDecimal64Result(value);
      expect(formatted.decimal).toBe('1');
      expect(formatted.hex).toBe('2238000000000001');
      expect(formatted.binary).toBe(
        '0 01000 10001110 0000000000 0000000000 0000000000 0000000000 0000000001',
      );

      const decoded = parseOperand(formatted.hex, 'hex');
      expect(decoded).toEqual(value);

      const negNineEightSeven = parseOperand('-9876543210987654', 'decimal');
      const encodedHex = formatDecimal64Result(negNineEightSeven).hex;
      expect(parseOperand(encodedHex, 'hex')).toEqual(negNineEightSeven);
    });

    it('executes end-to-end divideDecimal64 for decimal and hex inputs with steps', () => {
      const decResult = divideDecimal64({
        dividend: '10',
        divisor: '4',
        inputFormat: 'decimal',
        roundingMode: 'round-to-nearest-even',
      });
      expect(decResult.outputs.decimal).toBe('2.5');
      expect(decResult.steps.length).toBeGreaterThanOrEqual(5);

      const repeating = divideDecimal64({
        dividend: '1',
        divisor: '3',
        inputFormat: 'decimal',
        roundingMode: 'round-up',
      });
      expect(repeating.outputs.decimal).toBe('0.3333333333333334');

      const hexTen = formatDecimal64Result(parseOperand('10', 'decimal')).hex;
      const hexTwo = formatDecimal64Result(parseOperand('2', 'decimal')).hex;
      const hexDiv = divideDecimal64({
        dividend: hexTen,
        divisor: hexTwo,
        inputFormat: 'hex',
        roundingMode: 'round-to-nearest-even',
      });
      expect(hexDiv.outputs.decimal).toBe('5');
      expect(hexDiv.outputs.hex).toBe('2238000000000005');

      const divByZero = divideDecimal64({
        dividend: '-5',
        divisor: '0',
        inputFormat: 'decimal',
        roundingMode: 'chopping',
      });
      expect(divByZero.outputs.decimal).toBe('-Infinity');
      expect(divByZero.outputs.hex).toBe('F800000000000000');
    });
  });
});
