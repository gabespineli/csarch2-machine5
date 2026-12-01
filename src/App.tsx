import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ResultFormats } from './components/ResultFormats'
import { roundNumber } from './features/rounding'
import { parseDecimal64, encodeDecimal64, formatDecimal64 } from './features/decimal64/decimal64'
import type { NumberBase, RoundingResult } from './features/rounding'
import { divideDecimal64 } from './features/division'
import type { DivisionStep } from './features/division'
import { subtractDecimal64 } from './features/subtraction/subtractDecimal64'
import type { SubtractionResult } from './features/subtraction/subtractDecimal64'
import { arithmeticExamples, conversionExample, roundingExamples } from './preview'
import './App.css'

const views = { convert: 'Convert', rounding: 'Rounding', arithmetic: 'Arithmetic' } as const
type View = keyof typeof views
type Operation = keyof typeof arithmeticExamples
type OperandFormat = 'decimal' | 'hex'
type RoundingFormat = keyof typeof roundingExamples
type ResultState = 'ready' | 'empty' | 'unavailable'

const arithmeticFormats = ['decimal', 'binary', 'hex'] as const
const conversionFormats = ['binary', 'hex'] as const
const grsLabels = ['Guard', 'Round', 'Sticky'] as const
const roundingLabels = ['Chopping', 'Round up', 'Round down', 'Round to nearest, ties to even'] as const

function Workspace({
  view,
  title,
  form,
  result,
  state,
  action,
  note = 'Example data',
  error,
  onSubmit,
  onEdit,
  onLoadExample,
}: {
  view: View
  title: string
  form: ReactNode
  result: ReactNode
  state: ResultState
  action: string
  note?: string | null
  error?: string | null
  onSubmit: () => void
  onEdit: () => void
  onLoadExample: () => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <section aria-labelledby={`${view}-title`}>
      <h1 id={`${view}-title`}>{title}</h1>
      <div className="workspace">
        <form aria-labelledby={`${view}-calculation`} onChange={onEdit} onSubmit={submit}>
          <h2 id={`${view}-calculation`}>Calculation</h2>
          <div className="fields">{form}</div>
          <div className="calculation-actions">
            <button className="button button--primary" type="submit">{action}</button>
            <button className="button button--secondary" type="button" onClick={onLoadExample}>
              Load example
            </button>
          </div>
          {note && <p className="preview-note">{note}</p>}
        </form>
        <section className="result" aria-labelledby={`${view}-result`}>
          <h2 id={`${view}-result`}>Result</h2>
          {state === 'ready' ? result : (
            <p className="result-message" role="status">
              {state === 'unavailable'
                ? error ?? 'This preview supports the provided examples. Load an example to see its result.'
                : 'Submit the calculation to see the result.'}
            </p>
          )}
        </section>
      </div>
    </section>
  )
}

type ArithmeticResult = SubtractionResult

function formatDivisionStep(step: DivisionStep): string {
  const details = step.details
    ? ` (${Object.entries(step.details).map(([key, value]) => `${key}=${value}`).join(', ')})`
    : ''
  return `${step.title}: ${step.description}${details}`
}

function runDivision(firstInput: string, secondInput: string, format: OperandFormat): ArithmeticResult {
  const divisionResult = divideDecimal64({
    dividend: firstInput,
    divisor: secondInput,
    inputFormat: format,
    roundingMode: 'round-to-nearest-even',
  })
  const grsStep = divisionResult.steps.find(
    (step) =>
      step.details?.G !== undefined &&
      step.details?.R !== undefined &&
      step.details?.S !== undefined,
  )
  const grs: ArithmeticResult['grs'] = grsStep?.details
    ? [Number(grsStep.details.G), Number(grsStep.details.R), Number(grsStep.details.S) as 0 | 1]
    : null

  return {
    decimal: divisionResult.outputs.decimal,
    hex: divisionResult.outputs.hex,
    grs,
    steps: divisionResult.steps.map(formatDivisionStep),
  }
}

function Arithmetic() {
  const [operation, setOperation] = useState<Operation>('division')
  const [format, setFormat] = useState<OperandFormat>('decimal')
  const [first, setFirst] = useState<string>(arithmeticExamples.division.operands.decimal[0])
  const [second, setSecond] = useState<string>(arithmeticExamples.division.operands.decimal[1])
  const [state, setState] = useState<ResultState>('ready')
  const [result, setResult] = useState<ArithmeticResult | null>(() =>
    runDivision(
      arithmeticExamples.division.operands.decimal[0],
      arithmeticExamples.division.operands.decimal[1],
      'decimal',
    ),
  )
  const [error, setError] = useState<string | null>(null)

  function calculate(firstInput = first, secondInput = second) {
    setError(null)
    try {
      const nextResult = operation === 'subtraction'
        ? subtractDecimal64(firstInput, secondInput, format)
        : runDivision(firstInput, secondInput, format)
      setResult(nextResult)
      setState('ready')
    } catch (err) {
      setResult(null)
      setError(
        err instanceof Error
          ? err.message
          : operation === 'subtraction'
            ? 'Unable to subtract these operands.'
            : 'Unable to divide these operands.',
      )
      setState('unavailable')
    }
  }

  function loadExample() {
    const [exampleFirst, exampleSecond] = arithmeticExamples[operation].operands[format]
    setFirst(exampleFirst)
    setSecond(exampleSecond)
    calculate(exampleFirst, exampleSecond)
  }

  return (
    <Workspace
      view="arithmetic"
      title="Decimal64 arithmetic"
      action="Calculate"
      state={state}
      note={format === 'hex' ? '16 hexadecimal digits per operand (decimal64 DPD).' : null}
      error={error}
      onSubmit={calculate}
      onEdit={() => setState('empty')}
      onLoadExample={loadExample}
      form={(
        <>
          <label className="field">
            <span>Operation</span>
            <select value={operation} onChange={(event) => setOperation(event.target.value as Operation)}>
              <option value="division">Division</option>
              <option value="subtraction">Subtraction</option>
            </select>
          </label>
          <label className="field">
            <span>Input format</span>
            <select value={format} onChange={(event) => setFormat(event.target.value as OperandFormat)}>
              <option value="decimal">Decimal</option>
              <option value="hex">IEEE hexadecimal</option>
            </select>
          </label>
          <label className="field">
            <span>First operand</span>
            <input value={first} onChange={(event) => setFirst(event.target.value)} required spellCheck={false} />
          </label>
          <label className="field">
            <span>Second operand</span>
            <input value={second} onChange={(event) => setSecond(event.target.value)} required spellCheck={false} />
          </label>
        </>
      )}
      result={result && (
        <>
          <ResultFormats decimal={result.decimal} hex={result.hex} formats={arithmeticFormats} />
          <section className="grs" aria-labelledby="grs-title">
            <h3 id="grs-title">GRS steps</h3>
            {result.grs ? (
              <>
                <dl className="result-rows">
                  {result.grs.map((digit, index) => (
                    <div key={grsLabels[index]}>
                      <dt>{grsLabels[index]}</dt>
                      <dd>{digit}</dd>
                    </div>
                  ))}
                </dl>
                <p className="rounding-method">Round to nearest, ties to even</p>
              </>
            ) : <p className="rounding-method">GRS does not apply to this special case.</p>}
            <details className="solution">
              <summary>Show calculation steps</summary>
              <ol>
                {result.steps.map((step, index) => <li key={index}>{step}</li>)}
              </ol>
            </details>
          </section>
        </>
      )}
    />
  )
}

function Convert() {
  const [input, setInput] = useState<string>(conversionExample.decimal)
  const [state, setState] = useState<ResultState>('ready')
  const [converted, setConverted] = useState<{ decimal: string; hex: string }>(conversionExample)
  const [error, setError] = useState<string | null>(null)

  function convert(value: string) {
    try {
      const parsed = parseDecimal64(value)
      const hex = encodeDecimal64(parsed.value)
      setConverted({ decimal: formatDecimal64(parsed.value), hex })
      setError(null)
      setState('ready')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert this number.')
      setState('unavailable')
    }
  }

  function loadExample() {
    setInput(conversionExample.decimal)
    convert(conversionExample.decimal)
  }

  return (
    <Workspace
      view="convert"
      title="Decimal64 conversion"
      action="Convert"
      state={state}
      error={error}
      onSubmit={() => convert(input)}
      onEdit={() => setState('empty')}
      onLoadExample={loadExample}
      form={(
        <label className="field">
          <span>Decimal number</span>
          <input value={input} onChange={(event) => setInput(event.target.value)} required spellCheck={false} placeholder="e.g. 12.5, -0, Infinity, NaN" />
        </label>
      )}
      result={<ResultFormats {...converted} formats={conversionFormats} />}
    />
  )
}

function Rounding() {
  const [format, setFormat] = useState<RoundingFormat>('decimal')
  const [input, setInput] = useState<string>(roundingExamples.decimal.input)
  const [digits, setDigits] = useState<string>(roundingExamples.decimal.digits)
  const [state, setState] = useState<ResultState>('ready')
  const [error, setError] = useState<string | null>(null)
  const example = roundingExamples[format]
  const [rounded, setRounded] = useState<RoundingResult | null>(() =>
    roundNumber({ value: example.input, format: 10, sigFigs: Number(example.digits) }),
  )

  function calculate(value: string, base: NumberBase, sigFigs: number) {
    try {
      setRounded(roundNumber({ value, format: base, sigFigs }))
      setError(null)
      setState('ready')
    } catch (err) {
      setRounded(null)
      setError(err instanceof Error ? err.message : 'Unable to round this number.')
      setState('unavailable')
    }
  }

  function round() {
    calculate(input, format === 'binary' ? 2 : 10, Number(digits))
  }

  function loadExample() {
    setInput(example.input)
    setDigits(example.digits)
    calculate(example.input, format === 'binary' ? 2 : 10, Number(example.digits))
  }

  return (
    <Workspace
      view="rounding"
      title="Rounding methods"
      action="Round"
      state={state}
      note={null}
      error={error}
      onSubmit={round}
      onEdit={() => setState('empty')}
      onLoadExample={loadExample}
      form={(
        <>
          <label className="field">
            <span>Input format</span>
            <select value={format} onChange={(event) => setFormat(event.target.value as RoundingFormat)}>
              <option value="decimal">Decimal</option>
              <option value="binary">Binary</option>
            </select>
          </label>
          <label className="field">
            <span>Number</span>
            <input value={input} onChange={(event) => setInput(event.target.value)} required spellCheck={false} />
          </label>
          <label className="field">
            <span>Target digits</span>
            <input type="number" min={1} step={1} value={digits} onChange={(event) => setDigits(event.target.value)} required />
          </label>
        </>
      )}
      result={(
        rounded && (
          <>
            <dl className="result-rows rounding-results">
              {roundingLabels.map((label, index) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{rounded.orderedResults[index].formatted}</dd>
                </div>
              ))}
            </dl>
            <details className="solution">
              <summary>Show rounding steps</summary>
              <ol>
                <li>
                  Kept digits: {rounded.breakdown.keptDigits}; first dropped: {rounded.breakdown.firstDropped ?? 'none'};
                  remaining: {rounded.breakdown.remainingDigits ?? 'none'}.
                </li>
                {rounded.orderedResults.map((result) => (
                  <li key={result.method}>
                    {result.label}: {result.reason}
                  </li>
                ))}
              </ol>
            </details>
          </>
        )
      )}
    />
  )
}

function App() {
  const [view, setView] = useState<View>('arithmetic')

  return (
    <div className="shell">
      <header className="site-header">
        <div>
          <p className="site-title">Machine 5</p>
          <p className="site-subtitle">IEEE 754 Decimal64</p>
        </div>
        <nav className="mode-switch" aria-label="Simulator views">
          {(Object.keys(views) as View[]).map((option) => (
            <button className="button button--toggle" key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)}>
              {views[option]}
            </button>
          ))}
        </nav>
      </header>
      <main>
        <div hidden={view !== 'convert'}><Convert /></div>
        <div hidden={view !== 'rounding'}><Rounding /></div>
        <div hidden={view !== 'arithmetic'}><Arithmetic /></div>
      </main>
    </div>
  )
}

export default App
