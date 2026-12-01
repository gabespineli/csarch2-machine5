export function splitDecimal64Binary(value: bigint) {
  const bits = value.toString(2).padStart(64, '0')
  const declets: string[] = []

  for (let start = 14; start < 64; start += 10) {
    declets.push(bits.slice(start, start + 10))
  }

  return {
    sign: bits.slice(0, 1),
    combination: bits.slice(1, 6),
    exponent: bits.slice(6, 14),
    declets,
  }
}
