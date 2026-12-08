import { useState } from 'react'
import type { ReactNode } from 'react'

/** Shared bits for the playable labs. */

/** Coloured result card: good, warn or bad. Announced to screen readers when it changes. */
export function Result({ tone, title, children }: { tone: 'good' | 'warn' | 'bad'; title: string; children: ReactNode }) {
  return <div className={`result ${tone}`} role="status" aria-live="polite"><b>{title}</b><div>{children}</div></div>
}

/** Pick exactly one option. */
export function Pick<T extends string | number>({ items, value, set, label }: { items: [T, string][]; value: T; set: (v: T) => void; label: string }) {
  return <div className="words" role="group" aria-label={label}>
    {items.map(([k, t]) => <button key={String(k)} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => set(k)}>{t}</button>)}
  </div>
}

/** One on or off switch shown as a chip. */
export function Toggle({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) {
  return <button className={on ? 'on' : ''} aria-pressed={on} onClick={() => set(!on)}>{on ? '✓ ' : ''}{children}</button>
}

/** Sort items into buckets, with instant feedback per item. */
export function Sorter<B extends string>({ items, buckets, intro }: { items: [string, B, string][]; buckets: [B, string][]; intro: string }) {
  const [ans, setAns] = useState<Record<number, B>>({})
  const done = Object.keys(ans).length
  const right = items.filter((it, i) => ans[i] === it[1]).length
  return <>
    <p className="hint">{intro}</p>
    <ul className="sort">{items.map(([t, want, why], i) => {
      const a = ans[i]
      return <li key={i} className={a ? (a === want ? 'right' : 'wrong') : ''}>
        <span>{t}</span>
        <span className="sort-btns">{buckets.map(([b, label]) =>
          <button key={b} aria-pressed={a === b} onClick={() => setAns(s => ({ ...s, [i]: b }))}>{label}</button>)}</span>
        {a && <em>{a === want ? '✓ ' : `✗ Better: ${buckets.find(x => x[0] === want)?.[1]}. `}{why}</em>}
      </li>
    })}</ul>
    <p className="hint">{done < items.length ? `${done} of ${items.length} sorted.` : `${right} of ${items.length} right.`} <button className="small" onClick={() => setAns({})}>Start again</button></p>
  </>
}
