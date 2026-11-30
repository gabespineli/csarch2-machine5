import { formatDecimal64Result, parseOperand } from './formatters';
import {
  applyRounding,
  computePreliminaryExponent,
  computeResultSign,
  divideSignificandsWithGrs,
  normalizeAndClamp,
} from './grsEngine';
import { resolveSpecialDivision } from './specialCases';
import type { DivisionRequest, DivisionResult, DivisionStep } from './types';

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

  const roundedSignificand = applyRounding(
    raw.quotient,
    raw.grs,
    sign,
    request.roundingMode,
  );

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Apply Rounding',
    description: `Applied ${request.roundingMode} using G=${raw.grs.guard}, R=${raw.grs.round}, S=${raw.grs.sticky}.`,
    details: {
      roundedSignificand: roundedSignificand.toString(),
    },
  });

  const finalResult = normalizeAndClamp(
    sign,
    roundedSignificand,
    prelimExponent + raw.exponentShift,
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
    outputs: formatDecimal64Result(finalResult),
    steps,
  };
}
