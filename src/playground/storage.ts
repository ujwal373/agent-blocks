import type { Edge } from '@xyflow/react'
import { BLOCKS } from '../data/blocks'
import type { BlockKind, MathState } from '../data/blocks'
import { syncIds } from './graph'
import type { BlockNode } from './graph'

/** Where the autosaved canvas lives in this browser. Bump the suffix if the format changes. */
const KEY = 'agentblocks-canvas-v1'
/** Your own free build, kept aside while a lesson scene or the tour uses the canvas. */
export const MINE_KEY = 'agentblocks-canvas-mine-v1'
const FORMAT = 'agentblocks-canvas'
const VERSION = 1
const MAX_BYTES = 1_000_000

/** The JSON shape we write to localStorage and to exported files. Only layout, never run output. */
export interface CanvasFile {
  format: typeof FORMAT
  version: number
  savedAt: string
  temperature: number
  nodes: { id: string; kind: BlockKind; x: number; y: number; m?: MathState }[]
  edges: { id: string; source: string; target: string }[]
}

export interface Canvas { nodes: BlockNode[]; edges: Edge[]; temp: number }
export interface Loaded { canvas: Canvas; skipped: number }

export function toFile(nodes: BlockNode[], edges: Edge[], temp: number): CanvasFile {
  return {
    format: FORMAT,
    version: VERSION,
    savedAt: new Date().toISOString(),
    temperature: +temp.toFixed(1),
    nodes: nodes.map(n => ({ id: n.id, kind: n.data.kind, x: Math.round(n.position.x), y: Math.round(n.position.y), ...(n.data.m ? { m: n.data.m } : {}) })),
    edges: edges.map(e => ({ id: e.id, source: e.source, target: e.target })),
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const nums = (v: unknown, max: number) => Array.isArray(v) && v.length && v.length <= max && v.every(isNum) ? (v as number[]).map(x => clamp(x, -99, 99)) : undefined

/** Keep only the maths numbers we understand, in safe ranges. Anything else in the file is dropped. */
function cleanMath(raw: unknown): MathState | undefined {
  if (!isObj(raw)) return undefined
  const m: MathState = {}
  const v = nums(raw.v, 4); if (v) m.v = v
  if (typeof raw.name === 'string') m.name = raw.name.slice(0, 24)
  if (Array.isArray(raw.W) && raw.W.length <= 4) {
    const rows = raw.W.map(r => nums(r, 3))
    if (rows.every(Boolean)) m.W = rows as number[][]
  }
  if (isNum(raw.T)) m.T = clamp(raw.T, 0.1, 5)
  if (isNum(raw.target)) m.target = clamp(Math.round(raw.target), 0, 5)
  const h = nums(raw.hist, 20); if (h) m.hist = h
  return Object.keys(m).length ? m : undefined
}

/**
 * Check untrusted JSON and turn it into canvas state. Throws an Error with a friendly message
 * when the file is not a canvas. Unknown block kinds (from a newer version) are skipped and counted.
 */
export function fromFile(raw: unknown): Loaded {
  if (!isObj(raw) || raw.format !== FORMAT) throw new Error('This file is not an AgentBlocks canvas.')
  if (!isNum(raw.version) || raw.version > VERSION) throw new Error('This canvas was made by a newer version of AgentBlocks.')
  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) throw new Error('This canvas file is missing its blocks or wires.')

  let skipped = 0
  const nodes: BlockNode[] = []
  const seen = new Set<string>()
  for (const n of raw.nodes) {
    if (!isObj(n) || typeof n.id !== 'string' || !n.id || seen.has(n.id) || !isNum(n.x) || !isNum(n.y)) { skipped++; continue }
    if (typeof n.kind !== 'string' || !Object.prototype.hasOwnProperty.call(BLOCKS, n.kind)) { skipped++; continue }
    seen.add(n.id)
    const m = cleanMath(n.m)
    nodes.push({ id: n.id, type: 'block', position: { x: n.x, y: n.y }, data: { kind: n.kind as BlockKind, out: '', lit: false, ...(m ? { m } : {}) } })
  }

  const edges: Edge[] = []
  const pairs = new Set<string>()
  for (const e of raw.edges) {
    if (!isObj(e) || typeof e.source !== 'string' || typeof e.target !== 'string') continue
    if (!seen.has(e.source) || !seen.has(e.target) || e.source === e.target) continue
    const pair = `${e.source}>${e.target}`
    if (pairs.has(pair)) continue
    pairs.add(pair)
    edges.push({ id: typeof e.id === 'string' && e.id ? e.id : `e-${e.source}-${e.target}`, source: e.source, target: e.target, type: 'smoothstep' })
  }

  const temp = isNum(raw.temperature) ? Math.min(2, Math.max(0.1, raw.temperature)) : 0.7
  syncIds(nodes.map(n => n.id))
  return { canvas: { nodes, edges, temp }, skipped }
}

/** Write the canvas to localStorage. Returns false when storage is full or blocked. */
export function saveCanvas(nodes: BlockNode[], edges: Edge[], temp: number, key = KEY): boolean {
  try { localStorage.setItem(key, JSON.stringify(toFile(nodes, edges, temp))); return true } catch { return false }
}

/** Read the autosaved canvas, or null when there is none or it is damaged. */
export function loadCanvas(key = KEY): Canvas | null {
  try {
    const s = localStorage.getItem(key)
    return s ? fromFile(JSON.parse(s)).canvas : null
  } catch { return null }
}

/** Download the canvas as a .json file. */
export function downloadCanvas(nodes: BlockNode[], edges: Edge[], temp: number) {
  const blob = new Blob([JSON.stringify(toFile(nodes, edges, temp), null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `agentblocks-canvas-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Read a file the user picked and check it. Rejects with a friendly message. */
export async function readCanvasFile(file: File): Promise<Loaded> {
  if (file.size > MAX_BYTES) throw new Error('That file is too big to be a canvas (over 1 MB).')
  let raw: unknown
  try { raw = JSON.parse(await file.text()) } catch { throw new Error('That file is not valid JSON.') }
  return fromFile(raw)
}
