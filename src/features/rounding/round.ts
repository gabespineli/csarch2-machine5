import { parseRoundingInput } from './parser';
import type {
  NumberBase,
  NumberInput,
  NumberParsed,
  RoundingBreakdown,
  RoundingMethod,
  RoundingMethodResult,
  RoundingResult,
  Sign,
} from './types';

const methods: Record<RoundingMethod, string> = {
  chopping: 'Chopping',
  roundUp: 'Round-Up',
  roundDown: 'Round-Down',
  roundToNearestEven: 'Round-to-Nearest Ties-to-Even',
};

export function buildBreakdown(
  parsed: NumberParsed,
  sigFigs: number,
): RoundingBreakdown {
  if (parsed.isZero) {
    return {
      keptDigits: '0',
      firstDropped: null,
      remainingDigits: null,
      checkRemaining: false,
      checkDropped: false,
      isExact: true,
    };
  }

  // If the input already has <= sigFigs digits, pad trailing zeros to sigFigs
  if (parsed.digits.length <= sigFigs) {
    return {
      keptDigits: parsed.digits.padEnd(sigFigs, '0'),
      firstDropped: null,
      remainingDigits: null,
      checkRemaining: false,
      checkDropped: false,
      isExact: true,
    };
  }

  const keptDigits = parsed.digits.slice(0, sigFigs);
  const firstDropped = parsed.digits[sigFigs];
  const rest = parsed.digits.slice(sigFigs + 1);
  const remainingDigits = rest.length > 0 ? rest : null;
  const checkRemaining = rest.length > 0 && /[1-9]/.test(rest);
  const checkDropped = firstDropped !== '0' || checkRemaining;

  return {
    keptDigits,
    firstDropped,
    remainingDigits,
    checkRemaining,
    checkDropped,
    isExact: !checkDropped,
  };
}

function incrementDigits(
  digits: string,
  base: NumberBase,
  exponent: number,
): { digits: string; exponent: number; carry: boolean } {
  const arr = digits.split('').map((ch) => Number(ch));
  let carry = 1;

  for (let i = arr.length - 1; i >= 0 && carry > 0; i--) {
    const sum = arr[i] + carry;
    if (sum >= base) {
      arr[i] = sum - base;
      carry = 1;
    } else {
      arr[i] = sum;
      carry = 0;
    }
  }

  // Carry-out past index 0: keep target length by dropping the trailing '0' and bumping exponent
  if (carry > 0) {
    const overflowDigits = '1' + arr.join('').slice(0, digits.length - 1);
    return {
      digits: overflowDigits,
      exponent: exponent + 1,
      carry: true,
    };
  }

  return {
    digits: arr.join(''),
    exponent,
    carry: false,
  };
}

export function formatPositional(
  sign: Sign,
  digits: string,
  exponent: number,
  isZero: boolean,
): string {
  const prefix = sign === '-' ? '-' : '';

  if (isZero) {
    return `${prefix}0`;
  }

  // Value < 1: prepend "0." and leading fractional zeros
  if (exponent < 0) {
    const leadingZeros = '0'.repeat(-exponent - 1);
    return `${prefix}0.${leadingZeros}${digits}`;
  }

  // Integer magnitude >= number of significant digits: append trailing magnitude zeros
  if (exponent >= digits.length - 1) {
    const trailingZeros = '0'.repeat(exponent - (digits.length - 1));
    return `${prefix}${digits}${trailingZeros}`;
  }

  // Radix point falls inside the significant digits
  const splitIdx = exponent + 1;
  return `${prefix}${digits.slice(0, splitIdx)}.${digits.slice(splitIdx)}`;
}

function decideIncrement(
  method: RoundingMethod,
  parsed: NumberParsed,
  breakdown: RoundingBreakdown,
): { shouldIncrement: boolean; reason: string } {
  if (parsed.isZero) {
    return {
      shouldIncrement: false,
      reason: 'Input is zero; no rounding required.',
    };
  }

  if (breakdown.isExact || breakdown.firstDropped === null) {
    return {
      shouldIncrement: false,
      reason: 'No non-zero digits were dropped; value is exact.',
    };
  }

  switch (method) {
    case 'chopping':
      return {
        shouldIncrement: false,
        reason: 'Chopping truncates all dropped digits toward zero.',
      };

    case 'roundUp':
      if (parsed.sign === '+') {
        return {
          shouldIncrement: true,
          reason: 'Positive number with non-zero dropped digits; increment toward positive infinity.',
        };
      }
      return {
        shouldIncrement: false,
        reason: 'Negative number; truncating magnitude moves toward positive infinity.',
      };

    case 'roundDown':
      if (parsed.sign === '-') {
        return {
          shouldIncrement: true,
          reason: 'Negative number with non-zero dropped digits; increment magnitude toward negative infinity.',
        };
      }
      return {
        shouldIncrement: false,
        reason: 'Positive number; truncating magnitude moves toward negative infinity.',
      };

    case 'roundToNearestEven': {
      const guard = Number(breakdown.firstDropped);
      const half = parsed.format / 2; // 5 for base 10, 1 for base 2

      if (guard > half) {
        return {
          shouldIncrement: true,
          reason: `First dropped digit (${guard}) > ${half}; round away from zero.`,
        };
      }

      if (guard < half) {
        return {
          shouldIncrement: false,
          reason: `First dropped digit (${guard}) < ${half}; round toward zero.`,
        };
      }

      if (breakdown.checkRemaining) {
        return {
          shouldIncrement: true,
          reason: `Strictly past halfway (first dropped = ${guard} with non-zero remaining digits); round away from zero.`,
        };
      }

      const lastKept = Number(breakdown.keptDigits[breakdown.keptDigits.length - 1]);
      if (lastKept % 2 === 1) {
        return {
          shouldIncrement: true,
          reason: `Exact tie (first dropped = ${guard}, no remaining non-zero digits); last kept digit ${lastKept} is odd → increment to even.`,
        };
      }

      return {
        shouldIncrement: false,
        reason: `Exact tie (first dropped = ${guard}, no remaining non-zero digits); last kept digit ${lastKept} is even → keep as is.`,
      };
    }
  }
}

function applyMethod(
  method: RoundingMethod,
  parsed: NumberParsed,
  breakdown: RoundingBreakdown,
): RoundingMethodResult {
  const { shouldIncrement, reason } = decideIncrement(method, parsed, breakdown);

  let finalDigits = breakdown.keptDigits;
  let finalExponent = parsed.exponent;
  let carry = false;

  if (shouldIncrement) {
    const incremented = incrementDigits(
      breakdown.keptDigits,
      parsed.format,
      parsed.exponent,
    );
    finalDigits = incremented.digits;
    finalExponent = incremented.exponent;
    carry = incremented.carry;
  }

  const formatted = formatPositional(
    parsed.sign,
    finalDigits,
    finalExponent,
    parsed.isZero,
  );

  return {
    method,
    label: methods[method],
    formatted,
    digits: finalDigits,
    exponent: finalExponent,
    incremented: shouldIncrement,
    carry,
    reason,
  };
}

export function roundNumber(input: NumberInput): RoundingResult {
  const parsed = parseRoundingInput(input);
  const breakdown = buildBreakdown(parsed, input.sigFigs);
  const chopping = applyMethod('chopping', parsed, breakdown);
  const roundUp = applyMethod('roundUp', parsed, breakdown);
  const roundDown = applyMethod('roundDown', parsed, breakdown);
  const roundToNearestEven = applyMethod('roundToNearestEven', parsed, breakdown);

  return {
    input,
    parsed,
    breakdown,
    methods: {
      chopping,
      roundUp,
      roundDown,
      roundToNearestEven,
    },
    orderedResults: [chopping, roundUp, roundDown, roundToNearestEven],
  };
}