import type { Edge } from '@xyflow/react'
import { isMath } from '../data/blocks'
import type { BlockKind, MathState } from '../data/blocks'
import type { BlockNode } from './graph'

/**
 * Maths blocks pass real numbers along their wires:
 * Arrow (vector) → Mixer (y = xW) → Chance maker (softmax) → Surprise meter (loss).
 * Everything here is pure so the canvas, the checks and the tests all agree.
 */

/** The three words the Mixer scores. Toy vocabulary, so every number fits on a block. */
export const VOCAB = ['cat', 'dog', 'car']
/** Learning rate for one press of Learn. Small enough to watch the loss fall over a few presses. */
export const LR = 0.15

export const MATH_DEFAULT: Partial<Record<BlockKind, MathState>> = {
  mvec: { v: [1, 2], name: 'cat' },
  matmul: { W: [[1, 0.5, -1], [0.5, -0.5, 1]] },
  softmax: { T: 1 },
  loss: { target: 1, hist: [] },
}

export type MathVal =
  /** a list of numbers; cos is set when another vector is wired in to compare */
  | { t: 'vec'; v: number[]; labels?: string[]; other?: number[]; cos?: number; x?: number[]; W?: number[][] }
  | { t: 'probs'; p: number[]; labels: string[]; z: number[] }
  | { t: 'loss'; loss: number; p: number; label: string; labels: string[]; target: number }
  /** the block is missing an input or has the wrong one; msg says what to wire */
  | { t: 'need'; msg: string }

export const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * (b[i] ?? 0), 0)
const norm = (a: number[]) => Math.hypot(...a)
export const cos = (a: number[], b: number[]) => { const n = norm(a) * norm(b); return n ? dot(a, b) / n : 0 }
export function softmaxT(z: number[], T: number) {
  const m = Math.max(...z)
  const e = z.map(x => Math.exp((x - m) / T))
  const s = e.reduce((a, b) => a + b, 0)
  return e.map(x => x / s)
}

/** W with exactly n rows and 3 columns: extra rows dropped, missing ones filled with zeros. */
export function fitW(W: number[][] | undefined, n: number): number[][] {
  const base = W ?? MATH_DEFAULT.matmul!.W!
  return Array.from({ length: n }, (_, i) => Array.from({ length: 3 }, (_, j) => base[i]?.[j] ?? 0))
}
export const matmul = (x: number[], W: number[][]) => W[0].map((_, j) => x.reduce((s, xi, i) => s + xi * W[i][j], 0))

const st = (n: BlockNode): MathState => ({ ...MATH_DEFAULT[n.data.kind], ...(n.data.m ?? {}) })

/** Work out the value of every maths block on the canvas. Loops and non maths inputs are ignored. */
export function evaluate(nodes: BlockNode[], edges: Edge[]): Record<string, MathVal> {
  const byId = new Map(nodes.map(n => [n.id, n]))
  const out: Record<string, MathVal> = {}
  const busy = new Set<string>()
  /** The first maths block wired into id, or null. */
  const inputOf = (id: string): MathVal | null => {
    for (const e of edges) {
      if (e.target !== id) continue
      const src = byId.get(e.source)
      if (src && isMath(src.data.kind)) { const v = val(src.id); if (v) return v }
    }
    return null
  }
  const val = (id: string): MathVal | null => {
    if (out[id]) return out[id]
    if (busy.has(id)) return null // a loop: stop here
    const n = byId.get(id)
    if (!n || !isMath(n.data.kind)) return null
    busy.add(id)
    const s = st(n)
    const inp = inputOf(id)
    let r: MathVal
    switch (n.data.kind) {
      case 'mvec': {
        const v = s.v ?? [1, 2]
        r = inp?.t === 'vec' ? { t: 'vec', v, other: inp.v, cos: cos(inp.v, v) } : { t: 'vec', v }
        break
      }
      case 'matmul': {
        if (!inp) { r = { t: 'need', msg: 'Wire an Arrow (vector) in' }; break }
        if (inp.t !== 'vec') { r = { t: 'need', msg: 'The Mixer needs plain numbers, not chances' }; break }
        const W = fitW(s.W, inp.v.length)
        r = { t: 'vec', v: matmul(inp.v, W), labels: VOCAB, x: inp.v, W }
        break
      }
      case 'softmax': {
        if (!inp) { r = { t: 'need', msg: 'Wire scores in, for example from a Mixer' }; break }
        if (inp.t !== 'vec') { r = { t: 'need', msg: 'These are already chances. Wire raw scores in' }; break }
        const T = s.T ?? 1
        r = { t: 'probs', p: softmaxT(inp.v, T), labels: inp.labels ?? inp.v.map((_, i) => `#${i + 1}`), z: inp.v }
        break
      }
      case 'loss': {
        if (!inp) { r = { t: 'need', msg: 'Wire chances in from a Chance maker' }; break }
        if (inp.t !== 'probs') { r = { t: 'need', msg: 'Put a Chance maker (softmax) first: loss needs chances, not raw scores' }; break }
        const target = Math.min(s.target ?? 0, inp.p.length - 1)
        const p = inp.p[target]
        r = { t: 'loss', loss: -Math.log(Math.max(p, 1e-9)), p, label: inp.labels[target], labels: inp.labels, target }
        break
      }
      default: r = { t: 'need', msg: '' }
    }
    busy.delete(id)
    out[id] = r
    return r
  }
  nodes.forEach(n => val(n.id))
  return out
}

/** One line for the block's output label during a run. */
export function summary(v: MathVal | undefined): string {
  if (!v) return ''
  switch (v.t) {
    case 'vec': return v.cos !== undefined ? `cos = ${round(v.cos)}` : v.labels ? v.labels.map((l, i) => `${l} ${round(v.v[i], 1)}`).join(', ') : `[${v.v.map(x => round(x, 1)).join(', ')}]`
    case 'probs': return v.labels.map((l, i) => `${l} ${Math.round(v.p[i] * 100)}%`).join(', ')
    case 'loss': return `loss ${round(v.loss)} (${v.label} at ${Math.round(v.p * 100)}%)`
    case 'need': return v.msg
  }
}

/**
 * One step of gradient descent from a Surprise meter back to the Mixer behind its Chance maker.
 * Returns the Mixer id and its new weights, or a reason why there is nothing to learn.
 */
export function learnStep(lossId: string, nodes: BlockNode[], edges: Edge[], vals: Record<string, MathVal>):
  { ok: true; mixer: string; W: number[][] } | { ok: false; why: string } {
  const kindOf = (id: string) => nodes.find(n => n.id === id)?.data.kind
  const from = (id: string, k: BlockKind) => edges.find(e => e.target === id && kindOf(e.source) === k)?.source
  const lv = vals[lossId]
  const sm = from(lossId, 'softmax')
  const mx = sm && from(sm, 'matmul')
  if (lv?.t !== 'loss' || !sm || !mx) return { ok: false, why: 'Learning needs a Mixer → Chance maker → Surprise meter chain, so there are weights to change.' }
  const mv = vals[mx], pv = vals[sm]
  if (mv?.t !== 'vec' || !mv.x || !mv.W || pv?.t !== 'probs') return { ok: false, why: 'Wire an Arrow into the Mixer first.' }
  const smNode = nodes.find(n => n.id === sm)!
  const T = smNode.data.m?.T ?? MATH_DEFAULT.softmax!.T!
  const dz = pv.p.map((p, j) => (p - (j === lv.target ? 1 : 0)) / T)
  const W = mv.W.map((row, i) => row.map((w, j) => round(w - LR * mv.x![i] * dz[j], 2)))
  return { ok: true, mixer: mx, W }
}

/** Tests used by the guided scenes. */
export type MathTest = 'cos' | 'top' | 'peak' | 'loss'
export function mathPasses(v: MathVal | undefined, test: MathTest, min?: number, max?: number, i?: number): boolean {
  if (!v) return false
  const inR = (x: number) => (min === undefined || x >= min - 1e-9) && (max === undefined || x <= max + 1e-9)
  const top = (a: number[]) => a.indexOf(Math.max(...a))
  switch (test) {
    case 'cos': return v.t === 'vec' && v.cos !== undefined && inR(v.cos)
    case 'top': return (v.t === 'vec' && !!v.labels && top(v.v) === i) || (v.t === 'probs' && top(v.p) === i)
    case 'peak': return v.t === 'probs' && inR(Math.max(...v.p))
    case 'loss': return v.t === 'loss' && inR(v.loss)
  }
}
