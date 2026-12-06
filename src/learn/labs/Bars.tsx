export interface BarRow { label: string; value: number; text: string; win?: boolean }

/** Horizontal bar list. Highlights the largest value unless a row sets win explicitly. */
export function Bars({ rows, scaleToMax = true }: { rows: BarRow[]; scaleToMax?: boolean }) {
  const max = Math.max(...rows.map(r => r.value)) || 1
  const anyWin = rows.some(r => r.win !== undefined)
  return (
    <div>
      {rows.map(r => (
        <div key={r.label} className={'bar' + ((anyWin ? r.win : r.value === max) ? ' win' : '')}>
          <span>{r.label}</span>
          <span><i style={{ width: `${(scaleToMax ? r.value / max : r.value) * 100}%` }} /></span>
          <em>{r.text}</em>
        </div>
      ))}
    </div>
  )
}
