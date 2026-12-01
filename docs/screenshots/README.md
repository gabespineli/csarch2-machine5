# Machine 5 test screenshots

These screenshots were captured from the [deployed simulator](https://csarch2-machine5.vercel.app/) on December 2, 2026. They cover all 45 test inputs in the group test sheet. The tables record the verified outcomes and use corrected expectations where the original sheet disagrees.

Each arithmetic case has Decimal, Binary, and Hex captures. For division, the selected mode is round to nearest, ties to even. A dash in the GRS column indicates a special case without GRS digits.

## Decimal64 conversion

| Case | Input | Expected hex | Evidence |
| ---: | --- | --- | --- |
| 1 | `5` | `2238000000000005` | [Binary](conversion/01-binary.png) · [Hex](conversion/01-hex.png) |
| 2 | `-5` | `A238000000000005` | [Binary](conversion/02-binary.png) · [Hex](conversion/02-hex.png) |
| 3 | `0` | `2238000000000000` | [Binary](conversion/03-binary.png) · [Hex](conversion/03-hex.png) |
| 4 | `-0` | `A238000000000000` | [Binary](conversion/04-binary.png) · [Hex](conversion/04-hex.png) |
| 5 | `Infinity` | `7800000000000000` | [Binary](conversion/05-binary.png) · [Hex](conversion/05-hex.png) |
| 6 | `-Infinity` | `F800000000000000` | [Binary](conversion/06-binary.png) · [Hex](conversion/06-hex.png) |
| 7 | `Nan` | `7C00000000000000` | [Binary](conversion/07-binary.png) · [Hex](conversion/07-hex.png) |
| 8 | `Snan` | `7E00000000000000` | [Binary](conversion/08-binary.png) · [Hex](conversion/08-hex.png) |
| 9 | `1.25e-3` | `22240000000000A5` | [Binary](conversion/09-binary.png) · [Hex](conversion/09-hex.png) |

## Decimal rounding

| Case | Input | Precision | Chopping | Round up | Round down | Nearest even | Evidence |
| ---: | --- | ---: | --- | --- | --- | --- | --- |
| 1 | `1.55` | 2 | `1.5` | `1.6` | `1.5` | `1.6` | [Results](decimal-rounding/01.png) |
| 2 | `-1.55` | 2 | `-1.5` | `-1.5` | `-1.6` | `-1.6` | [Results](decimal-rounding/02.png) |
| 3 | `1.45` | 2 | `1.4` | `1.5` | `1.4` | `1.4` | [Results](decimal-rounding/03.png) |
| 4 | `-1.45` | 2 | `-1.4` | `-1.4` | `-1.5` | `-1.4` | [Results](decimal-rounding/04.png) |
| 5 | `1.54` | 2 | `1.5` | `1.6` | `1.5` | `1.5` | [Results](decimal-rounding/05.png) |
| 6 | `1.56` | 2 | `1.5` | `1.6` | `1.5` | `1.6` | [Results](decimal-rounding/06.png) |
| 7 | `1.2501` | 2 | `1.2` | `1.3` | `1.2` | `1.3` | [Results](decimal-rounding/07.png) |
| 8 | `-1.2501` | 2 | `-1.2` | `-1.2` | `-1.3` | `-1.3` | [Results](decimal-rounding/08.png) |
| 9 | `0.6767` | 4 | `0.6767` | `0.6767` | `0.6767` | `0.6767` | [Results](decimal-rounding/09.png) |
| 10 | `0.6767` | 3 | `0.676` | `0.677` | `0.676` | `0.677` | [Results](decimal-rounding/10.png) |
| 11 | `-0.6767` | 3 | `-0.676` | `-0.676` | `-0.677` | `-0.677` | [Results](decimal-rounding/11.png) |

## Binary rounding

| Case | Input | Precision | Chopping | Round up | Round down | Nearest even | Evidence |
| ---: | --- | ---: | --- | --- | --- | --- | --- |
| 1 | `1.01` | 2 | `1.0` | `1.1` | `1.0` | `1.0` | [Results](binary-rounding/01.png) |
| 2 | `1.011` | 2 | `1.0` | `1.1` | `1.0` | `1.1` | [Results](binary-rounding/02.png) |
| 3 | `1.11` | 2 | `1.1` | `10` | `1.1` | `10` | [Results](binary-rounding/03.png) |
| 4 | `10.01` | 2 | `10` | `11` | `10` | `10` | [Results](binary-rounding/04.png) |
| 5 | `10.10` | 2 | `10` | `11` | `10` | `10` | [Results](binary-rounding/05.png) |
| 6 | `10.11` | 2 | `10` | `11` | `10` | `11` | [Results](binary-rounding/06.png) |
| 7 | `-10.01` | 2 | `-10` | `-10` | `-11` | `-10` | [Results](binary-rounding/07.png) |
| 8 | `-10.10` | 2 | `-10` | `-10` | `-11` | `-10` | [Results](binary-rounding/08.png) |
| 9 | `10.11` | 3 | `10.1` | `11.0` | `10.1` | `11.0` | [Results](binary-rounding/09.png) |
| 10 | `11.01` | 3 | `11.0` | `11.1` | `11.0` | `11.0` | [Results](binary-rounding/10.png) |
| 11 | `0.100101111` | 7 | `0.1001011` | `0.1001100` | `0.1001011` | `0.1001100` | [Results](binary-rounding/11.png) |

## Decimal64 subtraction

| Case | First operand | Second operand | Input format | Decimal result | GRS | Evidence |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `1e3` | `0.25` | Decimal | `999.75` | `0 0 0` | [Decimal](subtraction/01-decimal.png) · [Binary](subtraction/01-binary.png) · [Hex](subtraction/01-hex.png) |
| 2 | `1e16` | `-5.001` | Decimal | `1.000000000000001e+16` | `5 0 1` | [Decimal](subtraction/02-decimal.png) · [Binary](subtraction/02-binary.png) · [Hex](subtraction/02-hex.png) |
| 3 | `1e16` | `-5` | Decimal | `1.000000000000000e+16` | `5 0 0` | [Decimal](subtraction/03-decimal.png) · [Binary](subtraction/03-binary.png) · [Hex](subtraction/03-hex.png) |
| 4 | `10000000000000010` | `-5` | Decimal | `1.000000000000002e+16` | `5 0 0` | [Decimal](subtraction/04-decimal.png) · [Binary](subtraction/04-binary.png) · [Hex](subtraction/04-hex.png) |
| 5 | `2234000000000075` | `2234000000000024` | IEEE hex | `5.1` | `0 0 0` | [Decimal](subtraction/05-decimal.png) · [Binary](subtraction/05-binary.png) · [Hex](subtraction/05-hex.png) |
| 6 | `9.999999999999999e384` | `-5e368` | Decimal | `Infinity` | `5 0 0` | [Decimal](subtraction/06-decimal.png) · [Binary](subtraction/06-binary.png) · [Hex](subtraction/06-hex.png) |
| 7 | `Infinity` | `Infinity` | Decimal | `NaN` | – | [Decimal](subtraction/07-decimal.png) · [Binary](subtraction/07-binary.png) · [Hex](subtraction/07-hex.png) |

## Decimal64 division

| Case | First operand | Second operand | Input format | Decimal result | GRS | Evidence |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `1` | `3` | Decimal | `0.3333333333333333` | `3 3 1` | [Decimal](division/01-decimal.png) · [Binary](division/01-binary.png) · [Hex](division/01-hex.png) |
| 2 | `-2` | `3` | Decimal | `-0.6666666666666667` | `6 6 1` | [Decimal](division/02-decimal.png) · [Binary](division/02-binary.png) · [Hex](division/02-hex.png) |
| 3 | `2000000000000003` | `2` | Decimal | `1000000000000002` | `5 0 0` | [Decimal](division/03-decimal.png) · [Binary](division/03-binary.png) · [Hex](division/03-hex.png) |
| 4 | `2238000000000001` | `2238000000000003` | IEEE hex | `0.3333333333333333` | `3 3 1` | [Decimal](division/04-decimal.png) · [Binary](division/04-binary.png) · [Hex](division/04-hex.png) |
| 5 | `1e300` | `1e-100` | Decimal | `Infinity` | `0 0 0` | [Decimal](division/05-decimal.png) · [Binary](division/05-binary.png) · [Hex](division/05-hex.png) |
| 6 | `-5` | `0` | Decimal | `-Infinity` | – | [Decimal](division/06-decimal.png) · [Binary](division/06-binary.png) · [Hex](division/06-hex.png) |
| 7 | `0` | `0` | Decimal | `NaN` | – | [Decimal](division/07-decimal.png) · [Binary](division/07-binary.png) · [Hex](division/07-hex.png) |
