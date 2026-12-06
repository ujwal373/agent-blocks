import type { Edge, Node } from '@xyflow/react'
import type { BlockKind } from '../data/blocks'

export interface BlockData extends Record<string, unknown> {
  kind: BlockKind
  out: string
  lit: boolean
}
export type BlockNode = Node<BlockData, 'block'>

let uid = 0
export const newId = () => `n${++uid}`

export const makeNode = (kind: BlockKind, x: number, y: number): BlockNode => ({
  id: newId(), type: 'block', position: { x: Math.round(x / 24) * 24, y: Math.round(y / 24) * 24 },
  data: { kind, out: '', lit: false },
})

/** Starter graph: a RAG question-answering bot. */
export function exampleGraph(): { nodes: BlockNode[]; edges: Edge[] } {
  const at: [BlockKind, number, number][] = [
    ['docs', 24, 24], ['chunk', 216, 24], ['embed', 408, 24], ['vector', 600, 24],
    ['input', 24, 216], ['retr', 216, 216], ['prompt', 408, 216],
    ['llm', 216, 408], ['sampler', 408, 408], ['output', 600, 408],
  ]
  const nodes = at.map(([k, x, y]) => makeNode(k, x, y))
  const by = (k: BlockKind) => nodes.find(n => n.data.kind === k)!.id
  const pairs: [BlockKind, BlockKind][] = [['docs', 'chunk'], ['chunk', 'embed'], ['embed', 'vector'], ['vector', 'retr'], ['input', 'retr'], ['retr', 'prompt'], ['prompt', 'llm'], ['llm', 'sampler'], ['sampler', 'output']]
  return { nodes, edges: pairs.map(([a, b]) => ({ id: `e-${by(a)}-${by(b)}`, source: by(a), target: by(b), type: 'smoothstep' })) }
}

/** Longest-path depth of each node from a source, used to animate the run level by level. */
export function levels(nodes: BlockNode[], edges: Edge[]): Record<string, number> {
  const L: Record<string, number> = {}
  nodes.forEach(n => (L[n.id] = 0))
  for (let i = 0; i < nodes.length; i++) edges.forEach(e => { if (L[e.target] < L[e.source] + 1) L[e.target] = L[e.source] + 1 })
  return L
}

/** True when an edge joins a block of kind a to a block of kind b. */
export const hasLink = (nodes: BlockNode[], edges: Edge[], a: BlockKind, b: BlockKind) =>
  edges.some(e => nodes.find(n => n.id === e.source)?.data.kind === a && nodes.find(n => n.id === e.target)?.data.kind === b)
