export type NumberBase = 10 | 2;

export type Sign = '+' | '-';

export type RoundingMethod = 'chopping' | 'roundUp' | 'roundDown' | 'roundToNearestEven';

export interface NumberInput {
  value: string;
  format: NumberBase;
  sigFigs: number;
}


export interface NumberParsed {
  raw: string;
  format: NumberBase;
  sign: Sign;
  digits: string; // Significant digits of the normalized number (no leading zeros).
  exponent: number;
  isZero: boolean;
}

export interface RoundingBreakdown {
  keptDigits: string; // Sig digits that are kept after rounding.
  firstDropped: string | null; // First digit that is dropped during rounding (null if none).
  remainingDigits: string | null; // All dropped digits after the first dropped digit (nullif none).
  checkRemaining: boolean; // `true` if any of the remaining dropped digits are non-zero.
  checkDropped: boolean; // Check if any of the all dropped digits if they are non zero
  isExact: boolean; // Check if no non zero digits are lost during rounding
}


export interface RoundingMethodResult {
  method: RoundingMethod;
  label: string; // Displays the rounding method
  formatted: string; // Final rounded number
  digits: string; // Final significant digits after rounding
  exponent: number; // Final exponent after rounding
  incremented: boolean; // True if the right most digit is rounded up
  carry: boolean; // True if rounding caused a carry
  reason: string; // Why rounding decision is taken
}

export interface RoundingResult {
  input: NumberInput;
  parsed: NumberParsed;
  breakdown: RoundingBreakdown;
  methods: Record<RoundingMethod, RoundingMethodResult>;
  orderedResults: [
    RoundingMethodResult,
    RoundingMethodResult,
    RoundingMethodResult,
    RoundingMethodResult,
  ];
}

export type RoundingErrors = 'EMPTY_INPUT' | 'INVALID_FORMAT' | 'INVALID_NUMBER' | 'INVALID_DIGIT_FOR_BASE' | 'INVALID_SIGNIFICANT_DIGITS';


export interface RoundingValidationError {
  code: RoundingErrors;
  message: string;
}
