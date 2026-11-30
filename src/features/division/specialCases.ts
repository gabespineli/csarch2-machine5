import type { Decimal64Parts, SignBit } from './types';

export function resolveSpecialDivision(
  dividend: Decimal64Parts,
  divisor: Decimal64Parts,
): Decimal64Parts | null {
  if (dividend.kind === 'nan' || divisor.kind === 'nan') {
    return makeSpecial('nan');
  }

  const sign: SignBit = dividend.sign === divisor.sign ? 0 : 1;

  if (dividend.kind === 'infinity' && divisor.kind === 'infinity') {
    return makeSpecial('nan');
  }

  if (dividend.kind === 'zero' && divisor.kind === 'zero') {
    return makeSpecial('nan');
  }

  if (dividend.kind === 'infinity') {
    return makeSpecial('infinity', sign);
  }

  if (divisor.kind === 'infinity') {
    return makeSpecial('zero', sign);
  }

  if (dividend.kind === 'zero') {
    return makeSpecial('zero', sign);
  }

  if (divisor.kind === 'zero') {
    return makeSpecial('infinity', sign);
  }

  return null;
}

export function makeSpecial(
  kind: 'zero' | 'infinity' | 'nan',
  sign: SignBit = 0,
): Decimal64Parts {
  return {
    kind,
    sign: kind === 'nan' ? 0 : sign,
    exponent: 0,
    significand: 0n,
  };
}
