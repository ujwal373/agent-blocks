import type { Connection, Edge } from '@xyflow/react'
import {
  Background, BackgroundVariant, Controls,
  ReactFlow,
  ReactFlowProvider,
  addEdge, useEdgesState, useNodesState, useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { ChangeEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BlockKind } from '../data/blocks'
import { BLOCKS, GROUP_COLOUR, PALETTE } from '../data/blocks'
import { LESSONS } from '../data/lessons'
import { MISSIONS } from '../data/missions'
import { sampleWord } from '../lib/math'
import { useMissionProgress } from '../state/missions'
import { BlockNode } from './BlockNode'
import { MissionCard, unlocked } from './MissionCard'
import { Notebook } from './Notebook'
import type { BlockNode as BN } from './graph'
import { buildGraph, checkStep, exampleGraph, levels, makeNode } from './graph'
import { useMode } from './mode'
import { downloadCanvas, loadCanvas, readCanvasFile, saveCanvas } from './storage'

const nodeTypes = { block: BlockNode }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

export interface PlaygroundHandle { run: () => void; reset: () => void; clear: () => void; exportFile: () => void; openFile: () => void }
interface Props {
  visible: boolean
  focus: { kind: BlockKind; nonce: number } | null
  onLesson: (i: number) => void
  register: (h: PlaygroundHandle) => void
}

function Inner({ visible, focus, onLesson, register }: Props) {
  // Reopen the last canvas from this browser, or start with the example.
  const start = useMemo(() => loadCanvas() ?? { ...exampleGraph(), temp: 0.7 }, [])
  const [nodes, setNodes, onNodesChange] = useNodesState<BN>(start.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(start.edges)
  const [temp, setTemp] = useState(start.temp)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const { done, finish } = useMissionProgress()
  // Open on the first unfinished mission; the last one if all are done.
  const [mi, setMi] = useState(() => { const i = MISSIONS.findIndex(m => !done.has(m.id)); return i < 0 ? MISSIONS.length - 1 : i })
  const [runTemps, setRunTemps] = useState<number[]>([])
  const mission = MISSIONS[mi]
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

  // Autosave: wait until the canvas has been still for 400 ms, then write it to localStorage.
  useEffect(() => {
    const t = setTimeout(() => setSaved(saveCanvas(nodes, edges, temp)), 400)
    return () => clearTimeout(t)
  }, [nodes, edges, temp])

  // Import and export messages show for a few seconds, then the save stamp returns.
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 4000)
    return () => clearTimeout(t)
  }, [msg])
  const stamp = msg ?? (saved === null ? null
    : saved ? { text: mode === 'build' ? 'Autosaved to localStorage' : 'Saved in this browser' }
      : { text: 'Could not save in this browser. Use Save to file instead.', err: true })

  const exportFile = () => {
    downloadCanvas(nodes, edges, temp)
    setMsg({ text: `Downloaded ${nodes.length} blocks and ${edges.length} wires` })
  }
  const openFile = () => fileInput.current?.click()
  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still fires
    if (!file || running.current) return
    try {
      const { canvas, skipped } = await readCanvasFile(file)
      setNodes(canvas.nodes)
      setEdges(canvas.edges)
      setTemp(canvas.temp)
      setTimeout(() => flow.fitView({ padding: .1 }), 30)
      setMsg({ text: `Opened ${file.name}` + (skipped ? ` (skipped ${skipped} unknown block${skipped > 1 ? 's' : ''})` : '') })
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Could not open that file.', err: true })
    }
  }

  const run = async () => {
    if (running.current) return
    running.current = true
    setNodes(ns => ns.map(n => ({ ...n, data: { ...n.data, out: '', lit: false } })))
    const L = levels(nodes, edges)
    const max = Math.max(0, ...Object.values(L))
    const word = sampleWord(temp) // one pick per run, so the dial and the answer agree
    const sim = mission.sim ?? {}
    for (let lv = 0; lv <= max; lv++) {
      setNodes(ns => ns.map(n => {
        if (L[n.id] !== lv) return n
        const k = n.data.kind
        const out = sim[k] ?? (k === 'output' ? `"Temperature makes answers more ${word}."`
          : k === 'sampler' ? `picked: ${word} (T ${temp.toFixed(1)})` : BLOCKS[k].out || 'done')
        return { ...n, data: { ...n.data, out, lit: true } }
      }))
      setEdges(es => es.map(e => ({ ...e, animated: L[e.source] === lv })))
      await wait(650)
    }
    setEdges(es => es.map(e => ({ ...e, animated: false })))
    await wait(600)
    setNodes(ns => ns.map(n => ({ ...n, data: { ...n.data, lit: false } })))
    setRunTemps(r => [...r, +temp.toFixed(1)])
    running.current = false
  }
  const reset = () => { const g = exampleGraph(); setNodes(g.nodes); setEdges(g.edges); setTimeout(() => flow.fitView({ padding: .1 }), 0) }
  const clear = () => { setNodes([]); setEdges([]) }
  register({ run, reset, clear, exportFile, openFile })

  // Mission steps are data (src/data/missions.ts); each check is tested against the live graph.
  const ok = mission.steps.map(s => checkStep(s.check, nodes, edges, { runTemps }))
  const complete = ok.every(Boolean)
  useEffect(() => { if (complete) finish(mission.id) }, [complete, mission.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const pickMission = (i: number) => { if (unlocked(i, done)) { setMi(i); setRunTemps([]) } }
  const loadStarter = () => {
    const g = buildGraph(mission.start)
    setNodes(g.nodes); setEdges(g.edges); setRunTemps([])
    setTimeout(() => flow.fitView({ padding: .1 }), 0)
  }
  const missionLesson = () => { const i = LESSONS.findIndex(l => l.t === mission.lesson); if (i >= 0) onLesson(i) }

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
        <MissionCard index={mi} setIndex={pickMission} ok={ok} done={done} onLoad={loadStarter} onLesson={missionLesson} />
        {stamp && <div className={'stamp' + (stamp.err ? ' err' : '')} role="status" aria-live="polite">{stamp.text}</div>}
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onPick} />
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
