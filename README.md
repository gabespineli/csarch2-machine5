# Machine 5 Decimal64 simulator

CSARCH2 Case Project 2, Section S05, Group 5. The web app demonstrates IEEE 754 Decimal64 conversion, rounding, subtraction, and division. All calculations run in the browser.

- [Live application](https://csarch2-machine5.vercel.app/)
- [Video walkthrough on YouTube](https://www.youtube.com/watch?v=RylcguaJNds) (7 minutes 32 seconds)
- [Test results and screenshots](docs/screenshots/README.md) (45 cases and 82 screenshots)

## What the app demonstrates

| View | Inputs | Outputs |
| --- | --- | --- |
| Convert | Decimal text, including scientific notation, signed zero, infinities, and NaN | Labeled Decimal64 DPD binary fields and the corresponding hex encoding |
| Rounding | A decimal or binary value and the number of significant digits or bits | Chopping, round up, round down, and round to nearest, ties to even |
| Arithmetic | Two decimal or IEEE Decimal64 hex operands, plus the operation | Decimal, binary, and hex results, with Guard, Round, and Sticky digits when applicable |

Division offers four rounding modes. The subtraction examples use round to nearest, ties to even.

## Analysis

### Conversion and special values

The binary and hex views describe the same 64 bits. For `5`, a zero sign bit, a stored exponent of 398, and a coefficient of 5 produce `2238000000000005`. For `-5`, the sign bit changes and the rest of the value is the same. The tests also distinguish `0` from `-0` and `NaN` from signaling `sNaN`. Infinity and NaN use designated combination-field patterns. [Decimal64 encoding reference](https://speleotrove.com/decimal/dbspec.html)

### Rounding behavior

At two significant decimal digits, `1.45` rounds to `1.4` and `1.55` rounds to `1.6` under nearest-even. These two ties show that parity of the last retained digit determines the result. `1.2501` rounds to `1.3` because the digits after the `5` make it strictly larger than a halfway case. With `-1.55`, round up gives `-1.5` and round down gives `-1.6`, demonstrating the direction of each mode for negative values. In binary, `1.11` at two significant bits rounds to `10` under nearest-even, so the carry crosses the radix point.

### Subtraction and division

For `1e16 − (-5)`, GRS is `5 0 0`. The even retained digit stays, producing `1.000000000000000e+16`. Changing the second operand to `-5.001` gives GRS `5 0 1`, which increases the retained result by one unit. For `1 ÷ 3`, the repeating quotient yields `0.3333333333333333` with GRS `3 3 1`. The hex operands `2238000000000001` and `2238000000000003` produce the same result because they encode `1` and `3`. Overflow produces infinity in the tested nearest-even cases. `0 ÷ 0` and `Infinity − Infinity` produce NaN.

### Verification

The live application passed all 45 browser cases with corrected expectations, including 9 conversions, 11 decimal rounding cases, 11 binary rounding cases, 7 subtraction cases, and 7 division cases. The screenshot index records the observed outputs. Where the supplied test sheet paired inconsistent binary and hex values, the index uses the representations of the same Decimal64 value. The hexadecimal division row is checked against the decoded operands.

## Run locally

Use Node.js 22.

```sh
npm ci
npm run dev
npm test
npm run build
```

The Vite production build writes to `dist/`. The project is deployed as a static site on Vercel.
