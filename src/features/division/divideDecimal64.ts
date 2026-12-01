import { formatDecimal64Result, parseOperand } from './formatters';
import {
  applyRounding,
  computePreliminaryExponent,
  computeResultSign,
  divideSignificandsWithGrs,
  normalizeAndClamp,
} from './grsEngine';
import { resolveSpecialDivision } from './specialCases';
import { DECIMAL64 } from './types';
import type { DivisionRequest, DivisionResult, DivisionStep, RawSignificandQuotient } from './types';

function shiftForSubnormal(raw: RawSignificandQuotient, shift: number): RawSignificandQuotient {
  const digits = `${raw.quotient}${raw.grs.guard}${raw.grs.round}`;
  const cutoff = digits.length - 2 - shift;
  return {
    quotient: BigInt(digits.slice(0, Math.max(0, cutoff)) || '0'),
    exponentShift: raw.exponentShift + shift,
    grs: {
      guard: Number(digits[cutoff] ?? '0'),
      round: Number(digits[cutoff + 1] ?? '0'),
      sticky: raw.grs.sticky === 1 || /[1-9]/.test(digits.slice(Math.max(0, cutoff + 2))) ? 1 : 0,
    },
  };
}

export function divideDecimal64(request: DivisionRequest): DivisionResult {
  const steps: DivisionStep[] = [];

  const dividend = parseOperand(request.dividend, request.inputFormat);
  const divisor = parseOperand(request.divisor, request.inputFormat);

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Unpack Operands',
    description: `Parsed dividend (${request.dividend}) and divisor (${request.divisor}) from ${request.inputFormat}.`,
  });

  const specialResult = resolveSpecialDivision(dividend, divisor);
  if (specialResult !== null) {
    steps.push({
      stepNumber: steps.length + 1,
      title: 'Special Case Detected',
      description: `Result determined directly as ${specialResult.kind}.`,
    });

    return {
      dividend,
      divisor,
      result: specialResult,
      grs: null,
      outputs: formatDecimal64Result(specialResult),
      steps,
    };
  }

  const sign = computeResultSign(dividend.sign, divisor.sign);
  const prelimExponent = computePreliminaryExponent(
    dividend.exponent,
    divisor.exponent,
  );

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Determine Sign & Preliminary Exponent',
    description:
      'XOR operand signs and subtract divisor exponent from dividend exponent.',
    details: {
      sign: String(sign),
      preliminaryExponent: String(prelimExponent),
    },
  });

  const raw = divideSignificandsWithGrs(
    dividend.significand,
    divisor.significand,
  );

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Divide Significands & Extract GRS',
    description:
      'Computed 16-digit quotient along with Guard, Round, and Sticky digits.',
    details: {
      quotient: raw.quotient.toString(),
      G: String(raw.grs.guard),
      R: String(raw.grs.round),
      S: String(raw.grs.sticky),
      exponentShift: String(raw.exponentShift),
    },
  });

  const shift = DECIMAL64.Q_MIN - (prelimExponent + raw.exponentShift);
  // Round once at the final exponent to avoid turning a subnormal near-tie into a tie.
  const adjusted = shift > 0 ? shiftForSubnormal(raw, shift) : raw;
  if (shift > 0) {
    steps.push({
      stepNumber: steps.length + 1,
      title: 'Align to the Minimum Exponent',
      description: 'Shift the retained digits and recompute GRS for the subnormal precision.',
      details: {
        exponent: String(DECIMAL64.Q_MIN),
        G: String(adjusted.grs.guard),
        R: String(adjusted.grs.round),
        S: String(adjusted.grs.sticky),
      },
    });
  }

  const { quotient, grs } = adjusted;
  const roundedSignificand = applyRounding(
    quotient,
    grs,
    sign,
    request.roundingMode,
  );

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Apply Rounding',
    description: `Applied ${request.roundingMode} using G=${grs.guard}, R=${grs.round}, S=${grs.sticky}.`,
    details: {
      roundedSignificand: roundedSignificand.toString(),
    },
  });

  const finalResult = normalizeAndClamp(
    sign,
    roundedSignificand,
    prelimExponent + adjusted.exponentShift,
    request.roundingMode,
  );

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Normalize & Format Output',
    description:
      'Normalized significand/exponent and encoded final Decimal, Binary, and Hex outputs.',
  });

  return {
    dividend,
    divisor,
    result: finalResult,
    grs,
    outputs: formatDecimal64Result(finalResult),
    steps,
  };
}
