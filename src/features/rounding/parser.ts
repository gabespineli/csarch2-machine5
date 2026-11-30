import type {
    Sign,
    NumberBase,
    NumberInput,
    NumberParsed,
    RoundingErrors,
    RoundingValidationError,
} from './types';

export class RoundingInputError extends Error implements RoundingValidationError {
    readonly code: RoundingErrors;

    constructor(code: RoundingErrors, message: string) {
        super(message);
        this.code = code;
        this.name = 'RoundingInputError';
    }
}

export function checkFormat(format: unknown): NumberBase {
  if (format !== 10 && format !== 2) {
    throw new RoundingInputError(
      'INVALID_FORMAT',
      `Unsupported base "${String(format)}". Expected decimal or binary.`,
    );
  }
  return format;
}

export function checkSigFig(sigFigs: unknown): number {
  if (
    typeof sigFigs !== 'number' ||
    !Number.isInteger(sigFigs) ||
    sigFigs < 1
  ) {
    throw new RoundingInputError(
      'INVALID_SIGNIFICANT_DIGITS',
      `Invalid significant digits "${String(sigFigs)}". Expected a positive integer (>= 1).`,
    );
  }
  return sigFigs;
}

export function parseNumber(value: string, format: NumberBase): NumberParsed {
  const validFormat = checkFormat(format);

  if (typeof value !== 'string') {
    throw new RoundingInputError('EMPTY_INPUT', 'Input value must be a non-empty string.');
  }

  const raw = value.trim();
  if (raw.length === 0) {
    throw new RoundingInputError('EMPTY_INPUT', 'Input value cannot be empty.');
  }

  // 1. Extract optional leading sign
  let sign: Sign = '+';
  let unsigned = raw;
  if (raw[0] === '+' || raw[0] === '-') {
    sign = raw[0];
    unsigned = raw.slice(1);
  }

  if (unsigned.length === 0) {
    throw new RoundingInputError('INVALID_NUMBER', `Invalid number "${raw}".`);
  }

  // 2. Split on radix point (at most one '.' allowed)
  const parts = unsigned.split('.');
  if (parts.length > 2) {
    throw new RoundingInputError(
      'INVALID_NUMBER',
      `Invalid number "${raw}": multiple radix points are not allowed.`,
    );
  }

  const intPart = parts[0];
  const fracPart = parts[1] ?? '';

  // Reject standalone "." or "+." / "-."
  if (intPart.length === 0 && fracPart.length === 0) {
    throw new RoundingInputError('INVALID_NUMBER', `Invalid number "${raw}".`);
  }

  const combined = intPart + fracPart;

  // 3. Validate characters: must be ASCII digits, and for base 2 only '0' or '1'
  if (!/^[0-9]+$/.test(combined)) {
    throw new RoundingInputError(
      'INVALID_NUMBER',
      `Invalid number "${raw}": contains non-numeric characters.`,
    );
  }

  if (validFormat === 2 && !/^[01]+$/.test(combined)) {
    throw new RoundingInputError(
      'INVALID_DIGIT_FOR_BASE',
      `Invalid binary number "${raw}": only digits 0 and 1 are allowed in base 2.`,
    );
  }

  // 4. Normalize into { digits, exponent, isZero }
  const firstNonZeroIdx = combined.search(/[1-9]/);

  // Handle zero explicitly (e.g., "0", "-0.000", ".0")
  if (firstNonZeroIdx === -1) {
    return {
      raw,
      format: validFormat,
      sign,
      digits: '0',
      exponent: 0,
      isZero: true,
    };
  }

  const digits = combined.slice(firstNonZeroIdx);
  // Place value of index 0 in intPart is (intPart.length - 1); subtract firstNonZeroIdx
  const exponent = intPart.length - 1 - firstNonZeroIdx;

  return {
    raw,
    format: validFormat,
    sign,
    digits,
    exponent,
    isZero: false,
  };
}

export function parseRoundingInput(input: NumberInput): NumberParsed {
  checkFormat(input.format);
  checkSigFig(input.sigFigs);
  return parseNumber(input.value, input.format);
}