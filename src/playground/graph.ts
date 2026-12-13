import type { Edge, Node } from '@xyflow/react'
import type { BlockKind, MathState } from '../data/blocks'
import { BLOCKS, isMath } from '../data/blocks'
import type { Check } from '../data/missions'
import type { MathVal } from './mathflow'
import { MATH_DEFAULT, mathPasses } from './mathflow'

export interface BlockData extends Record<string, unknown> {
  kind: BlockKind
  out: string
  lit: boolean
  /** numbers a maths block holds (vector, weights, temperature, target) */
  m?: MathState
}
export type BlockNode = Node<BlockData, 'block'>

let uid = 0
export const newId = () => `n${++uid}`

/** After loading saved blocks, move the id counter past them so new blocks never reuse an id. */
export function syncIds(ids: string[]) {
  for (const id of ids) {
    const m = /^n(\d+)$/.exec(id)
    if (m) uid = Math.max(uid, +m[1])
  }
}

export const makeNode = (kind: BlockKind, x: number, y: number, m?: MathState): BlockNode => {
  const d = MATH_DEFAULT[kind]
  return {
    id: newId(), type: 'block', position: { x: Math.round(x / 24) * 24, y: Math.round(y / 24) * 24 },
    data: { kind, out: '', lit: false, ...(d || m ? { m: structuredClone({ ...d, ...m }) } : {}) },
  }
}

/** A starter block: kind, x, y and, for maths blocks, optional starting numbers. */
export type Placed = [BlockKind, number, number] | [BlockKind, number, number, MathState]

/** Place blocks from a layout list and optionally wire them by kind. */
export function buildGraph(at: Placed[], pairs: [BlockKind, BlockKind][] = []): { nodes: BlockNode[]; edges: Edge[] } {
  const nodes = at.map(([k, x, y, m]) => makeNode(k, x, y, m))
  const by = (k: BlockKind) => nodes.find(n => n.data.kind === k)!.id
  return { nodes, edges: pairs.map(([a, b]) => ({ id: `e-${by(a)}-${by(b)}`, source: by(a), target: by(b), type: 'smoothstep' })) }
}

/** Starter graph: a RAG question-answering bot. */
export function exampleGraph(): { nodes: BlockNode[]; edges: Edge[] } {
  return buildGraph(
    [
      ['docs', 24, 24], ['chunk', 216, 24], ['embed', 408, 24], ['vector', 600, 24],
      ['input', 24, 216], ['retr', 216, 216], ['prompt', 408, 216],
      ['llm', 216, 408], ['sampler', 408, 408], ['output', 648, 408],
    ],
    [['docs', 'chunk'], ['chunk', 'embed'], ['embed', 'vector'], ['vector', 'retr'], ['input', 'retr'], ['retr', 'prompt'], ['prompt', 'llm'], ['llm', 'sampler'], ['sampler', 'output']],
  )
}

/**
 * Longest-path depth of each node from a source, used to animate the run level by level.
 * Wires that close a loop (agent → tool → agent) are skipped, so loops do not inflate the depth.
 */
export function levels(nodes: BlockNode[], edges: Edge[]): Record<string, number> {
  const out: Record<string, string[]> = {}
  nodes.forEach(n => (out[n.id] = []))
  edges.forEach(e => out[e.source]?.push(e.target))
  // Depth first search marks back edges; what remains is acyclic.
  const state: Record<string, 0 | 1 | 2> = {}
  const back = new Set<string>()
  const visit = (id: string) => {
    state[id] = 1
    for (const t of out[id] ?? []) {
      if (state[t] === 1) back.add(`${id}>${t}`)
      else if (!state[t]) visit(t)
    }
    state[id] = 2
  }
  // Start from blocks with no incoming wire, so the natural flow direction wins.
  const hasIn = new Set(edges.map(e => e.target))
  nodes.filter(n => !hasIn.has(n.id)).forEach(n => { if (!state[n.id]) visit(n.id) })
  nodes.forEach(n => { if (!state[n.id]) visit(n.id) })
  const dag = edges.filter(e => !back.has(`${e.source}>${e.target}`))
  const L: Record<string, number> = {}
  nodes.forEach(n => (L[n.id] = 0))
  for (let i = 0; i < nodes.length; i++) dag.forEach(e => { if (L[e.target] < L[e.source] + 1) L[e.target] = L[e.source] + 1 })
  return L
}

/** True when an edge joins a block of kind a to a block of kind b. */
export const hasLink = (nodes: BlockNode[], edges: Edge[], a: BlockKind, b: BlockKind) =>
  edges.some(e => nodes.find(n => n.id === e.source)?.data.kind === a && nodes.find(n => n.id === e.target)?.data.kind === b)

/** True when some block of kind a can reach some block of kind b by following wires. */
export function hasPath(nodes: BlockNode[], edges: Edge[], a: BlockKind, b: BlockKind): boolean {
  const kind = (id: string) => nodes.find(n => n.id === id)?.data.kind
  const seen = new Set<string>()
  const queue = nodes.filter(n => n.data.kind === a).map(n => n.id)
  while (queue.length) {
    const id = queue.shift()!
    for (const e of edges) {
      if (e.source !== id || seen.has(e.target)) continue
      if (kind(e.target) === b) return true
      seen.add(e.target)
      queue.push(e.target)
    }
  }
  return false
}

/** What a guide can see besides the wiring. */
export interface MissionContext {
  /** dial setting of every run since the guide opened */
  runTemps: number[]
  /** kinds of block tapped open since the guide opened */
  opened: Set<BlockKind>
  /** current dial setting */
  temp: number
  /** true once the learner has touched the coach panel lab */
  labUsed: boolean
  /** live value of every maths block, by block id */
  math: Record<string, MathVal>
  /** kinds of maths block whose numbers the learner has changed */
  edited: Set<BlockKind>
  /** maths goals already reached once (by mathKey), so moving on to the next goal keeps the tick */
  seen: Set<string>
}

export const mathKey = (c: Check) => JSON.stringify(c)

const inRange = (t: number, min?: number, max?: number) => (min === undefined || t >= min - 1e-9) && (max === undefined || t <= max + 1e-9)

/** Test one mission check against the live canvas. */
export function checkStep(c: Check, nodes: BlockNode[], edges: Edge[], ctx: MissionContext): boolean {
  switch (c.type) {
    case 'link': return hasLink(nodes, edges, c.a, c.b)
    case 'path': return hasPath(nodes, edges, c.a, c.b)
    case 'run': return ctx.runTemps.some(t => inRange(t, c.minT, c.maxT))
    case 'open': return c.k ? ctx.opened.has(c.k) : ctx.opened.size > 0
    case 'dial': return inRange(ctx.temp, c.minT, c.maxT)
    case 'lab': return ctx.labUsed
    case 'edited': return ctx.edited.has(c.k)
    case 'fanout': return nodes.some(n => n.data.kind === c.a &&
      new Set(edges.filter(e => e.source === n.id && nodes.find(x => x.id === e.target)?.data.kind === c.b).map(e => e.target)).size >= c.n)
    case 'math': return ctx.seen.has(mathKey(c)) || nodes.some(n => n.data.kind === c.k && mathPasses(ctx.math[n.id], c.test, c.min, c.max, c.i))
    case 'all': return c.of.every(x => checkStep(x, nodes, edges, ctx))
    case 'any': return c.of.some(x => checkStep(x, nodes, edges, ctx))
  }
}

/** True when a check asks for a run, so the coach can offer a Run button right there. */
export function needsRun(c: Check): boolean {
  return c.type === 'run' || ((c.type === 'all' || c.type === 'any') && c.of.some(needsRun))
}

/** Every maths goal inside a list of checks, including inside all and any. */
export function mathChecks(cs: Check[]): Check[] {
  return cs.flatMap(c => c.type === 'math' ? [c] : c.type === 'all' || c.type === 'any' ? mathChecks(c.of) : [])
}

/**
 * Run only makes sense once something is wired end to end: a starting block (one with no input,
 * such as Your question or Your notes) reaches the Answer along wires, or two maths blocks are wired.
 */
export function canRun(nodes: BlockNode[], edges: Edge[]): boolean {
  const kind: Record<string, BlockKind> = {}
  nodes.forEach(n => (kind[n.id] = n.data.kind))
  if (edges.some(e => isMath(kind[e.source]) && isMath(kind[e.target]))) return true
  const out: Record<string, string[]> = {}
  edges.forEach(e => (out[e.source] ??= []).push(e.target))
  const seen = new Set<string>()
  const todo = nodes.filter(n => !BLOCKS[n.data.kind].hasIn).map(n => n.id)
  while (todo.length) {
    const id = todo.pop()!
    if (seen.has(id)) continue
    seen.add(id)
    if (kind[id] === 'output') return true
    todo.push(...(out[id] ?? []))
  }
  return false
}
