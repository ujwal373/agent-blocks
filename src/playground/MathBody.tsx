import type { KeyboardEvent, PointerEvent } from 'react'
import { createContext, useContext, useId, useRef, useState } from 'react'
import type { BlockKind, MathState } from '../data/blocks'
import { WORDS } from '../lib/math'
import type { MathVal } from './mathflow'
import { MATH_DEFAULT, round, softmaxT } from './mathflow'
import { useMode } from './mode'

/** What maths blocks need from the canvas: live values, a way to change their numbers, and Learn. */
export interface MathApi {
  vals: Record<string, MathVal>
  set: (id: string, kind: BlockKind, patch: Partial<MathState>) => void
  /** one learning step from a Surprise meter; returns a reason when nothing can learn */
  learn: (id: string) => string | null
}
export const MathContext = createContext<MathApi>({ vals: {}, set: () => { }, learn: () => null })

/** The creativity dial (temperature) lives on the Creativity dial block itself. */
export const DialContext = createContext<{ temp: number; setTemp: (t: number) => void }>({ temp: 0.7, setTemp: () => { } })

const MOODS: [number, string, string][] = [
  [0.3, 'Safe', 'Almost always picks the top word. Good for facts.'],
  [0.8, 'Balanced', 'Usually the top word, sometimes the next one.'],
  [1.3, 'Creative', 'Several words get a real chance. Good for ideas.'],
  [9, 'Wild', 'Unlikely words sneak in. Answers may get strange.'],
]
const moodOf = (T: number) => MOODS.find(m => T <= m[0] + 1e-9)!

/** Slider, mood and live chances on the Creativity dial block. */
export function SamplerBody() {
  const { temp, setTemp } = useContext(DialContext)
  const build = useMode() === 'build'
  const p = softmaxT(WORDS.map(w => w[1]), temp)
  const order = p.map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 3)
  const [, mood, say] = moodOf(temp)
  return <div className="mbody nodrag nowheel">
    <div className={'dial-mood m' + MOODS.findIndex(m => m[1] === mood)}><b>{mood}</b> {build ? `T = ${temp.toFixed(1)}` : temp.toFixed(1)}</div>
    <label className="mslide dial-slide"><span>Safe</span>
      <input type="range" min={0.1} max={2} step={0.1} value={temp} onChange={e => setTemp(+e.target.value)} aria-label={build ? 'Temperature' : 'Creativity'} />
      <span>Wild</span>
    </label>
    <p className="mtip">{build ? 'Logits are divided by T before softmax.' : say}</p>
    <p className="mtip dial-q">"Temperature makes answers more ___"</p>
    {order.map(([x, i], k) => <div key={i} className={'mbar' + (k === 0 ? ' win' : '')}>
      <span>{WORDS[i][0]}</span><span className="mtrack"><i style={{ width: pct(x) }} /></span><b>{pct(x)}</b>
    </div>)}
  </div>
}

const pct = (p: number) => `${Math.round(p * 100)}%`

/** The body of a maths block on the canvas. Everything inside is "nodrag" so editing never moves the block. */
export function MathBody({ id, kind, m }: { id: string; kind: BlockKind; m?: MathState }) {
  const api = useContext(MathContext)
  const s = { ...MATH_DEFAULT[kind], ...m }
  const v = api.vals[id]
  const set = (patch: Partial<MathState>) => api.set(id, kind, patch)
  return <div className="mbody nodrag nowheel">
    {kind === 'mvec' && <VecBody s={s} v={v} set={set} />}
    {kind === 'matmul' && <MatBody s={s} v={v} set={set} />}
    {kind === 'softmax' && <SoftBody s={s} v={v} set={set} />}
    {kind === 'loss' && <LossBody id={id} s={s} v={v} set={set} learn={api.learn} />}
  </div>
}

type BodyProps = { s: MathState; v: MathVal | undefined; set: (p: Partial<MathState>) => void }

function Need({ v }: { v: MathVal | undefined }) {
  return v?.t === 'need' ? <p className="mneed">{v.msg}</p> : null
}

/** A number box small enough for a block. */
function NumBox({ value, onChange, label, step = 0.5 }: { value: number; onChange: (v: number) => void; label: string; step?: number }) {
  return <input className="mnum" type="number" step={step} value={value} aria-label={label}
    onChange={e => { const x = parseFloat(e.target.value); if (Number.isFinite(x)) onChange(Math.max(-9, Math.min(9, x))) }} />
}

const R = 3 // plot shows -3 to 3 on both axes
const SIZE = 132
const toPx = (x: number) => SIZE / 2 + (x / R) * (SIZE / 2 - 8)
const toPy = (y: number) => SIZE / 2 - (y / R) * (SIZE / 2 - 8)

function VecBody({ s, v, set }: BodyProps) {
  const vec = s.v ?? [1, 2]
  const build = useMode() === 'build'
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef(false)
  const uid = useId().replace(/:/g, '')
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current || !svg.current) return
    const r = svg.current.getBoundingClientRect()
    const px = (e.clientX - r.left) * (SIZE / r.width), py = (e.clientY - r.top) * (SIZE / r.height)
    const x = ((px - SIZE / 2) / (SIZE / 2 - 8)) * R, y = -((py - SIZE / 2) / (SIZE / 2 - 8)) * R
    const c = (a: number) => Math.max(-R, Math.min(R, Math.round(a * 2) / 2))
    set({ v: [c(x), c(y)] })
  }
  const key = (e: KeyboardEvent) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, .5], ArrowDown: [0, -.5] }
    const k = d[e.key]; if (!k) return
    e.preventDefault(); e.stopPropagation()
    set({ v: [Math.max(-R, Math.min(R, vec[0] + k[0])), Math.max(-R, Math.min(R, vec[1] + k[1]))] })
  }
  const other = v?.t === 'vec' ? v.other : undefined
  const c = v?.t === 'vec' ? v.cos : undefined
  const verdict = c === undefined ? '' : c > 0.9 ? 'very alike' : c > 0.5 ? 'somewhat alike' : c > -0.5 ? 'unrelated' : 'opposite'
  return <>
    <svg ref={svg} className="mplot" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Arrow at ${vec[0]}, ${vec[1]}`}
      onPointerDown={e => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={move} onPointerUp={() => (drag.current = false)}>
      <defs>
        <marker id={`a${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="mhead" /></marker>
        <marker id={`b${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="mhead2" /></marker>
      </defs>
      <line x1={0} y1={SIZE / 2} x2={SIZE} y2={SIZE / 2} className="maxis" />
      <line x1={SIZE / 2} y1={0} x2={SIZE / 2} y2={SIZE} className="maxis" />
      {other && <line x1={SIZE / 2} y1={SIZE / 2} x2={toPx(other[0])} y2={toPy(other[1] ?? 0)} className="marrow2" markerEnd={`url(#b${uid})`} />}
      <line x1={SIZE / 2} y1={SIZE / 2} x2={toPx(vec[0])} y2={toPy(vec[1])} className="marrow" markerEnd={`url(#a${uid})`} />
      <circle cx={toPx(vec[0])} cy={toPy(vec[1])} r={9} className="mgrab" tabIndex={0} onKeyDown={key} aria-label="Arrow tip: use arrow keys to move it" />
    </svg>
    <div className="mrow">
      <span className="mname">{s.name ?? 'v'} =</span>[<NumBox label="x" value={vec[0]} onChange={x => set({ v: [x, vec[1]] })} />,
      <NumBox label="y" value={vec[1]} onChange={y => set({ v: [vec[0], y] })} />]
    </div>
    {c !== undefined && <p className={'mcos ' + (c > 0.9 ? 'hi' : c < -0.5 ? 'lo' : '')}>
      {build ? 'cos(a, b)' : 'Similarity'} <b>{round(c)}</b> {verdict}
    </p>}
    {c === undefined && <p className="mtip">{build ? 'Wire another Vector in to compare' : 'Drag the tip. Wire another Arrow in to compare'}</p>}
  </>
}

function MatBody({ v, set }: BodyProps) {
  const [col, setCol] = useState<number | null>(null)
  if (v?.t !== 'vec' || !v.W || !v.x) return <Need v={v} />
  const { x, W, labels = [] } = v
  const edit = (i: number, j: number, val: number) => set({ W: W.map((r, a) => r.map((w, b) => (a === i && b === j ? val : w))) })
  return <>
    <table className="mmat">
      <thead><tr><th>x</th>{labels.map((l, j) => <th key={l} className={col === j ? 'on' : ''}>{l}</th>)}</tr></thead>
      <tbody>{W.map((row, i) => <tr key={i}>
        <th>{round(x[i], 1)}</th>
        {row.map((w, j) => <td key={j} className={col === j ? 'on' : ''}><NumBox label={`Weight row ${i + 1} ${labels[j]}`} value={w} onChange={val => edit(i, j, val)} /></td>)}
      </tr>)}</tbody>
      <tfoot><tr><th>y</th>{v.v.map((y, j) => <td key={j} className={col === j ? 'on' : ''} onPointerEnter={() => setCol(j)} onPointerLeave={() => setCol(null)}><b>{round(y)}</b></td>)}</tr></tfoot>
    </table>
    <p className="mtip">{col === null ? 'Point at a score to see how it is made' : x.map((xi, i) => `${round(xi, 1)}×${round(W[i][col], 2)}`).join(' + ') + ` = ${round(v.v[col])}`}</p>
  </>
}

function SoftBody({ s, v, set }: BodyProps) {
  const build = useMode() === 'build'
  if (v?.t !== 'probs') return <Need v={v} />
  const T = s.T ?? 1
  const top = v.p.indexOf(Math.max(...v.p))
  return <>
    {v.p.map((p, i) => <div key={i} className={'mbar' + (i === top ? ' win' : '')}>
      <span>{v.labels[i]}</span><span className="mtrack"><i style={{ width: pct(p) }} /></span><b>{pct(p)}</b>
    </div>)}
    <label className="mslide">{build ? 'T' : 'Sureness'} <b>{T.toFixed(1)}</b>
      <input type="range" min={0.1} max={3} step={0.1} value={T} onChange={e => set({ T: +e.target.value })} aria-label="Softmax temperature" />
    </label>
    <p className="mtip">Adds up to 100%. {build ? 'Low T sharpens, high T flattens.' : 'Slide left and the winner takes almost everything.'}</p>
  </>
}

function LossBody({ id, s, v, set, learn }: BodyProps & { id: string; learn: (id: string) => string | null }) {
  const [why, setWhy] = useState<string | null>(null)
  const build = useMode() === 'build'
  if (v?.t !== 'loss') return <Need v={v} />
  const hist = s.hist ?? []
  const press = () => {
    const r = learn(id)
    setWhy(r)
    if (!r) set({ hist: [...hist, v.loss].slice(-20) })
  }
  const max = Math.max(v.loss, ...hist, 0.5)
  return <>
    <div className="mpick" role="group" aria-label="Correct answer">
      <span>Right answer</span>
      {v.labels.map((l, i) => <button key={l} aria-pressed={v.target === i} onClick={() => set({ target: i, hist: [] })}>{l}</button>)}
    </div>
    <p className="mloss"><b>{round(v.loss)}</b> {build ? `= −log ${round(v.p, 3)}` : v.loss < 0.3 ? 'barely surprised' : v.loss < 1 ? 'a bit surprised' : 'very surprised'}</p>
    <div className="mspark" aria-label="Loss after each learning step">
      {[...hist, v.loss].map((h, i) => <i key={i} style={{ height: `${Math.max(4, (h / max) * 100)}%` }} />)}
    </div>
    <button className="mlearn" onClick={press}>Learn one step</button>
    {why ? <p className="mneed">{why}</p> : <p className="mtip">{hist.length ? `${hist.length} steps: ${round(hist[0])} → ${round(v.loss)}` : `The model gives ${v.label} ${pct(v.p)}.`}</p>}
  </>
}
