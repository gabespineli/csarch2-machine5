import { useState } from 'react'

const formatLabels = { decimal: 'Decimal', binary: 'Binary', hex: 'Hex' } as const
type ResultFormat = keyof typeof formatLabels

function formatBinary(hex: string) {
  const bits = BigInt(`0x${hex}`).toString(2).padStart(64, '0')
  return [bits.slice(0, 1), bits.slice(1, 6), bits.slice(6, 14), bits.slice(14)].join(' ')
}

export function ResultFormats({
  decimal,
  hex,
  formats,
}: {
  decimal: string
  hex: string
  formats: readonly [ResultFormat, ...ResultFormat[]]
}) {
  const [format, setFormat] = useState<ResultFormat>(formats[0])
  const values = { decimal, binary: formatBinary(hex), hex }

  return (
    <>
      <output className={`result-value result-value--${format}`} aria-label={`${formatLabels[format]} result`}>
        {values[format]}
      </output>
      <div className="format-switch" role="group" aria-label="Result format">
        {formats.map((option) => (
          <button className="button button--toggle" key={option} type="button" aria-pressed={format === option} onClick={() => setFormat(option)}>
            {formatLabels[option]}
          </button>
        ))}
      </div>
    </>
  )
}
