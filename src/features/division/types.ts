export const DECIMAL64 = {
  PRECISION: 16,
  BIAS: 398,
  E_MIN: -383,
  E_MAX: 384,
  Q_MIN: -398,
  Q_MAX: 369,
  MAX_SIGNIFICAND: 9_999_999_999_999_999n,
} as const;

export type SignBit = 0 | 1;

export type InputFormat = 'decimal' | 'hex';

export type RoundingMode =
  | 'round-to-nearest-even'
  | 'chopping'
  | 'round-up'
  | 'round-down';

export type SpecialKind = 'finite' | 'zero' | 'infinity' | 'nan';

export interface Decimal64Parts {
  readonly kind: SpecialKind;
  readonly sign: SignBit;
  readonly exponent: number;
  readonly significand: bigint;
}

export interface GrsDigits {
  readonly guard: number;
  readonly round: number;
  readonly sticky: 0 | 1;
}

export interface RawSignificandQuotient {
  readonly quotient: bigint;
  readonly exponentShift: number;
  readonly grs: GrsDigits;
}

export interface DivisionStep {
  readonly stepNumber: number;
  readonly title: string;
  readonly description: string;
  readonly details?: Readonly<Record<string, string>>;
}

export interface FormattedOutputs {
  readonly decimal: string;
  readonly binary: string;
  readonly hex: string;
}

export interface DivisionRequest {
  readonly dividend: string;
  readonly divisor: string;
  readonly inputFormat: InputFormat;
  readonly roundingMode: RoundingMode;
}

export interface DivisionResult {
  readonly dividend: Decimal64Parts;
  readonly divisor: Decimal64Parts;
  readonly result: Decimal64Parts;
  readonly grs: GrsDigits | null;
  readonly outputs: FormattedOutputs;
  readonly steps: readonly DivisionStep[];
}
