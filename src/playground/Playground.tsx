import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow, Background, BackgroundVariant, Controls, addEdge, useEdgesState, useNodesState, useReactFlow, ReactFlowProvider,
} from '@xyflow/react'
import type { Connection, Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { BLOCKS, GROUP_COLOUR, PALETTE } from '../data/blocks'
import type { BlockKind } from '../data/blocks'
import { sampleWord } from '../lib/math'
import { BlockNode } from './BlockNode'
import { Notebook } from './Notebook'
import { exampleGraph, hasLink, levels, makeNode } from './graph'
import type { BlockNode as BN } from './graph'
import { useMode } from './mode'

const nodeTypes = { block: BlockNode }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

export interface PlaygroundHandle { run: () => void; reset: () => void; clear: () => void }
interface Props {
  visible: boolean
  focus: { kind: BlockKind; nonce: number } | null
  onLesson: (i: number) => void
  register: (h: PlaygroundHandle) => void
}

function Inner({ visible, focus, onLesson, register }: Props) {
  const start = useMemo(exampleGraph, [])
  const [nodes, setNodes, onNodesChange] = useNodesState<BN>(start.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(start.edges)
  const [temp, setTemp] = useState(0.7)
  const [missionOpen, setMissionOpen] = useState(true)
  const running = useRef(false)
  const flow = useReactFlow()
  const mode = useMode()

  const selected = nodes.find(n => n.selected) ?? null
  const select = (id: string | null) => setNodes(ns => ns.map(n => ({ ...n, selected: n.id === id })))

  const onConnect = useCallback((c: Connection) => setEdges(es => addEdge(c, es)), [setEdges])

  const addBlock = (kind: BlockKind) => {
    const c = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    const n = { ...makeNode(kind, c.x - 75 + Math.random() * 60, c.y - 40 + Math.random() * 60), selected: true }
    setNodes(ns => [...ns.map(x => ({ ...x, selected: false })), n])
  }

  // The canvas mounts hidden (Learn opens first), so fit the view whenever it becomes visible.
  useEffect(() => { if (visible) setTimeout(() => flow.fitView({ padding: .1 }), 30) }, [visible, flow])

  // "Try it on the canvas" from a lesson: select that block, adding it if missing.
  useEffect(() => {
    if (!focus) return
    const found = nodes.find(n => n.data.kind === focus.kind)
    if (found) select(found.id)
    else setNodes(ns => [...ns.map(x => ({ ...x, selected: false })), { ...makeNode(focus.kind, 24, 408), selected: true }])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce])

  const run = async () => {
    if (running.current) return
    running.current = true
    setNodes(ns => ns.map(n => ({ ...n, data: { ...n.data, out: '', lit: false } })))
    const L = levels(nodes, edges)
    const max = Math.max(0, ...Object.values(L))
    for (let lv = 0; lv <= max; lv++) {
      setNodes(ns => ns.map(n => {
        if (L[n.id] !== lv) return n
        const k = n.data.kind
        const out = k === 'output' ? `"Temperature makes answers more ${sampleWord(temp)}."`
          : k === 'sampler' ? `picked: ${sampleWord(temp)} (T ${temp.toFixed(1)})` : BLOCKS[k].out || 'done'
        return { ...n, data: { ...n.data, out, lit: true } }
      }))
      setEdges(es => es.map(e => ({ ...e, animated: L[e.source] === lv })))
      await wait(650)
    }
    setEdges(es => es.map(e => ({ ...e, animated: false })))
    await wait(600)
    setNodes(ns => ns.map(n => ({ ...n, data: { ...n.data, lit: false } })))
    running.current = false
  }
  const reset = () => { const g = exampleGraph(); setNodes(g.nodes); setEdges(g.edges); setTimeout(() => flow.fitView({ padding: .1 }), 0) }
  const clear = () => { setNodes([]); setEdges([]) }
  register({ run, reset, clear })

  const steps: [string, boolean][] = [
    ['Put notes on the memory shelf', hasLink(nodes, edges, 'embed', 'vector')],
    ['Fetch notes for the question', hasLink(nodes, edges, 'vector', 'retr') && hasLink(nodes, edges, 'input', 'retr')],
    ['Send to the word predictor and answer', (hasLink(nodes, edges, 'llm', 'sampler') && hasLink(nodes, edges, 'sampler', 'output')) || hasLink(nodes, edges, 'llm', 'output')],
  ]

  return (
    <main className="wrap">
      <aside className="pal">
        <h2>Pencil case</h2>
        {PALETTE.map(([g, ks]) => (
          <div key={g} style={{ display: 'contents' }}>
            <div className="group">{g}</div>
            {ks.map(k => (
              <button key={k} className="pb" onClick={() => addBlock(k)}>
                <i style={{ background: GROUP_COLOUR[BLOCKS[k].g] }} />{mode === 'build' ? BLOCKS[k].real : BLOCKS[k].name}
              </button>
            ))}
          </div>
        ))}
      </aside>
      <section className="board" aria-label="Canvas">
        <ReactFlow
          nodes={nodes} edges={edges} nodeTypes={nodeTypes}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
          snapToGrid snapGrid={[24, 24]} fitView fitViewOptions={{ padding: .1 }} minZoom={.4} maxZoom={1.6}
          deleteKeyCode={['Backspace', 'Delete']} defaultEdgeOptions={{ type: 'smoothstep' }} proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Lines} gap={24} color="var(--grid)" />
          <Controls showInteractive={false} position="top-right" />
        </ReactFlow>
        <div className="mission">
          <button className="fold" onClick={() => setMissionOpen(o => !o)} aria-expanded={missionOpen}>
            Mission 1: a bot that answers from your notes ({steps.filter(s => s[1]).length}/{steps.length}) {missionOpen ? '▾' : '▸'}
          </button>
          {missionOpen && <ul>{steps.map(([t, ok]) => <li key={t} className={ok ? 'ok' : ''}>{ok ? '☑' : '☐'} {t}</li>)}</ul>}
        </div>
      </section>
      <Notebook
        kind={selected?.data.kind ?? null} temp={temp} setTemp={setTemp} onLesson={onLesson}
        onRemove={() => { if (!selected) return; setNodes(ns => ns.filter(n => n.id !== selected.id)); setEdges(es => es.filter(e => e.source !== selected.id && e.target !== selected.id)) }}
      />
    </main>
  )
}

export function Playground(p: Props) {
  return <ReactFlowProvider><Inner {...p} /></ReactFlowProvider>
}
