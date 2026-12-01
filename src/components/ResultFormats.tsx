import { useState } from 'react'
import { splitDecimal64Binary } from '../features/decimal64/binary'

const formatLabels = { decimal: 'Decimal', binary: 'Binary', hex: 'Hex' } as const
type ResultFormat = keyof typeof formatLabels

function BinaryResult({ hex }: { hex: string }) {
  const { sign, combination, exponent, declets } = splitDecimal64Binary(BigInt(`0x${hex}`))
  const special = combination === '11110' || combination === '11111'
  const fields = [
    { label: 'Sign', groups: [sign] },
    { label: 'Combination', groups: [combination] },
    { label: special ? 'Special value bits' : 'Exponent continuation', groups: [exponent] },
    { label: special ? 'Trailing bits' : 'Coefficient continuation', groups: declets },
  ]

  return (
    <output className="result-value result-value--binary" aria-label="Binary result">
      {fields.map(({ label, groups }) => (
        <span className="binary-field" key={label}>
          <span className="binary-field-label">{label}</span>
          <span className="binary-field-bits">
            {groups.map((group, index) => (
              <span key={index}>{group}{index < groups.length - 1 ? ' ' : ''}</span>
            ))}
          </span>
        </span>
      ))}
    </output>
  )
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

  return (
    <>
      {format === 'binary' ? <BinaryResult hex={hex} /> : (
        <output className={`result-value result-value--${format}`} aria-label={`${formatLabels[format]} result`}>
          {format === 'decimal' ? decimal : hex}
        </output>
      )}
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
