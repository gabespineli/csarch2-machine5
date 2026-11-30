import { makeSpecial } from './specialCases';
import { DECIMAL64 } from './types';
import type {
  Decimal64Parts,
  GrsDigits,
  RawSignificandQuotient,
  RoundingMode,
  SignBit,
} from './types';

const MIN_18_DIGITS = 10n ** 17n;
const MAX_18_DIGITS = 10n ** 18n;

export function computeResultSign(signA: SignBit, signB: SignBit): SignBit {
  return signA === signB ? 0 : 1;
}

export function computePreliminaryExponent(expA: number, expB: number): number {
  return expA - expB;
}

export function divideSignificandsWithGrs(
  sigA: bigint,
  sigB: bigint,
): RawSignificandQuotient {
  const digitsA = sigA.toString().length;
  const digitsB = sigB.toString().length;
  let scale = 18 - (digitsA - digitsB);

  let num = scale >= 0 ? sigA * 10n ** BigInt(scale) : sigA;
  let den = scale < 0 ? sigB * 10n ** BigInt(-scale) : sigB;

  while (num / den < MIN_18_DIGITS) {
    num *= 10n;
    scale += 1;
  }

  while (num / den >= MAX_18_DIGITS) {
    den *= 10n;
    scale -= 1;
  }

  const fullQuotient = num / den;
  const remainder = num % den;

  const quotient = fullQuotient / 100n;
  const guard = Number((fullQuotient / 10n) % 10n);
  const round = Number(fullQuotient % 10n);
  const sticky: 0 | 1 = remainder !== 0n ? 1 : 0;

  return {
    quotient,
    exponentShift: 2 - scale,
    grs: { guard, round, sticky },
  };
}

export function applyRounding(
  quotient: bigint,
  grs: GrsDigits,
  sign: SignBit,
  mode: RoundingMode,
): bigint {
  const hasRemainder = grs.guard > 0 || grs.round > 0 || grs.sticky > 0;

  switch (mode) {
    case 'chopping':
      return quotient;
    case 'round-up':
      return sign === 0 && hasRemainder ? quotient + 1n : quotient;
    case 'round-down':
      return sign === 1 && hasRemainder ? quotient + 1n : quotient;
    case 'round-to-nearest-even': {
      if (grs.guard > 5) {
        return quotient + 1n;
      }
      if (grs.guard < 5) {
        return quotient;
      }
      if (grs.round > 0 || grs.sticky > 0) {
        return quotient + 1n;
      }
      return quotient % 2n === 1n ? quotient + 1n : quotient;
    }
  }
}

export function normalizeAndClamp(
  sign: SignBit,
  significand: bigint,
  exponent: number,
  mode: RoundingMode,
): Decimal64Parts {
  let sig = significand;
  let exp = exponent;

  if (sig === 0n) {
    return makeSpecial('zero', sign);
  }

  while (sig > DECIMAL64.MAX_SIGNIFICAND) {
    const dropped = sig % 10n;
    sig = sig / 10n;
    exp += 1;
    sig = applyRounding(
      sig,
      { guard: Number(dropped), round: 0, sticky: 0 },
      sign,
      mode,
    );
  }

  if (exp < DECIMAL64.Q_MIN) {
    const shift = DECIMAL64.Q_MIN - exp;
    if (shift > DECIMAL64.PRECISION + 2) {
      const rounded = applyRounding(
        0n,
        { guard: 0, round: 0, sticky: 1 },
        sign,
        mode,
      );
      if (rounded === 0n) {
        return makeSpecial('zero', sign);
      }
      return {
        kind: 'finite',
        sign,
        exponent: DECIMAL64.Q_MIN,
        significand: rounded,
      };
    }

    const factor = 10n ** BigInt(shift);
    const shifted = sig / factor;
    const rem = sig % factor;
    const guardFactor = 10n ** BigInt(shift - 1);
    const guard = Number(rem / guardFactor);
    const afterGuard = rem % guardFactor;
    const round =
      shift >= 2 ? Number(afterGuard / 10n ** BigInt(shift - 2)) : 0;
    const stickyRem =
      shift >= 2 ? afterGuard % 10n ** BigInt(shift - 2) : 0n;
    const sticky: 0 | 1 = stickyRem !== 0n ? 1 : 0;

    sig = applyRounding(shifted, { guard, round, sticky }, sign, mode);
    exp = DECIMAL64.Q_MIN;

    if (sig === 0n) {
      return makeSpecial('zero', sign);
    }
  }

  while (sig * 10n <= DECIMAL64.MAX_SIGNIFICAND && exp > DECIMAL64.Q_MAX) {
    sig *= 10n;
    exp -= 1;
  }

  if (exp > DECIMAL64.Q_MAX) {
    const shouldReturnMaxFinite =
      mode === 'chopping' ||
      (mode === 'round-up' && sign === 1) ||
      (mode === 'round-down' && sign === 0);

    if (shouldReturnMaxFinite) {
      return {
        kind: 'finite',
        sign,
        exponent: DECIMAL64.Q_MAX,
        significand: DECIMAL64.MAX_SIGNIFICAND,
      };
    }

    return makeSpecial('infinity', sign);
  }

  while (sig > 0n && sig % 10n === 0n && exp < DECIMAL64.Q_MAX) {
    sig /= 10n;
    exp += 1;
  }

  return {
    kind: 'finite',
    sign,
    exponent: exp,
    significand: sig,
  };
}
