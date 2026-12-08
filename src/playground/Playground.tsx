import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow, Background, BackgroundVariant, Controls, addEdge, useEdgesState, useNodesState, useReactFlow, ReactFlowProvider,
} from '@xyflow/react'
import type { ChangeEvent } from 'react'
import type { Connection, Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { BLOCKS, GROUP_COLOUR, PALETTE } from '../data/blocks'
import type { BlockKind } from '../data/blocks'
import { sampleWord } from '../lib/math'
import { LESSONS } from '../data/lessons'
import { MISSIONS } from '../data/missions'
import type { Mission } from '../data/missions'
import { TOUR, sceneFor } from '../data/scenes'
import { useMissionProgress } from '../state/missions'
import { BlockNode } from './BlockNode'
import { Notebook } from './Notebook'
import { Coach, CoachLab, firstOpen, unlocked } from './Coach'
import type { Guide } from './Coach'
import { buildGraph, checkStep, exampleGraph, levels, makeNode } from './graph'
import type { BlockNode as BN } from './graph'
import { HintContext } from './hint'
import { useMode } from './mode'
import { MINE_KEY, downloadCanvas, loadCanvas, readCanvasFile, saveCanvas } from './storage'

const nodeTypes = { block: BlockNode }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Which guide was open last time, so a refresh keeps you where you were. */
const GUIDE_KEY = 'agentblocks-guide-v1'
type SavedGuide = { t: 'scene'; lesson: string } | { t: 'mission'; i: number } | { t: 'tour' } | { t: 'free' }
function loadGuide(done: Set<string>): Guide {
  try {
    const s = localStorage.getItem(GUIDE_KEY)
    if (!s) return { t: 'tour' } // first visit: show the tour
    const g = JSON.parse(s) as SavedGuide
    if (g.t === 'scene') { const i = LESSONS.findIndex(l => l.t === g.lesson); if (i >= 0) return { t: 'scene', lesson: i } }
    if (g.t === 'mission' && MISSIONS[g.i] && unlocked(g.i, done)) return g
    if (g.t === 'tour' || g.t === 'free') return g
  } catch { /* storage unavailable or damaged */ }
  return { t: 'mission', i: firstOpen(done) }
}
function saveGuide(g: Guide) {
  const s: SavedGuide = g.t === 'scene' ? { t: 'scene', lesson: LESSONS[g.lesson].t } : g
  try { localStorage.setItem(GUIDE_KEY, JSON.stringify(s)) } catch { /* storage unavailable */ }
}
const guideOf = (g: Guide): Mission | null =>
  g.t === 'scene' ? sceneFor(g.lesson) : g.t === 'mission' ? MISSIONS[g.i] : g.t === 'tour' ? TOUR : null

export interface PlaygroundHandle { run: () => void; reset: () => void; clear: () => void; exportFile: () => void; openFile: () => void }
interface Props {
  visible: boolean
  /** set by "Try it on the canvas": open that lesson's scene */
  focus: { lesson: number; nonce: number } | null
  onLesson: (i: number) => void
  register: (h: PlaygroundHandle) => void
}

function Inner({ visible, focus, onLesson, register }: Props) {
  const { done, finish } = useMissionProgress()
  const [guide, setGuideState] = useState<Guide>(() => loadGuide(done))
  const g = useMemo(() => guideOf(guide), [guide])

  // Reopen the last canvas from this browser; on a first visit start with the tour blocks.
  const start = useMemo(() => loadCanvas() ?? (guide.t === 'tour' ? { ...buildGraph(TOUR.start), temp: 0.7 } : { ...exampleGraph(), temp: 0.7 }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [nodes, setNodes, onNodesChange] = useNodesState<BN>(start.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(start.edges)
  const [temp, setTemp] = useState(start.temp)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [runTemps, setRunTemps] = useState<number[]>([])
  const [opened, setOpened] = useState<Set<BlockKind>>(new Set())
  const [labUsed, setLabUsed] = useState(false)
  const running = useRef(false)
  const flow = useReactFlow()
  const mode = useMode()

  const selected = nodes.find(n => n.selected) ?? null
  const select = (id: string | null) => setNodes(ns => ns.map(n => ({ ...n, selected: n.id === id })))

  // Remember every block kind the learner opens, for "tap the ... block" steps.
  useEffect(() => {
    const k = selected?.data.kind
    if (k && !opened.has(k)) setOpened(s => new Set(s).add(k))
  }, [selected?.data.kind]) // eslint-disable-line react-hooks/exhaustive-deps

  const onConnect = useCallback((c: Connection) => setEdges(es => addEdge(c, es)), [setEdges])

  const addBlock = (kind: BlockKind) => {
    const c = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    const n = { ...makeNode(kind, c.x - 75 + Math.random() * 60, c.y - 40 + Math.random() * 60), selected: true }
    setNodes(ns => [...ns.map(x => ({ ...x, selected: false })), n])
  }

  const fit = () => setTimeout(() => flow.fitView({ padding: .15, maxZoom: 1.1 }), 80) // after React Flow has measured new blocks
  const resetProgress = () => { setRunTemps([]); setOpened(new Set()); setLabUsed(false) }
  const loadStarter = (m: Mission) => {
    const gr = buildGraph(m.start, m.pairs ?? [])
    setNodes(gr.nodes); setEdges(gr.edges); resetProgress(); fit()
  }

  /**
   * Switch guide. Lessons, missions and the tour load their own starter blocks, so your own canvas
   * is put aside first (when you leave Free build, or the first time you ever switch) and comes
   * back when you pick Free build.
   */
  const setGuide = (next: Guide) => {
    if (running.current) return
    if (guide.t === 'free' || loadCanvas(MINE_KEY) === null) saveCanvas(nodes, edges, temp, MINE_KEY)
    setGuideState(next); saveGuide(next); resetProgress()
    const m = guideOf(next)
    if (m) loadStarter(m)
    else {
      const mine = loadCanvas(MINE_KEY)
      if (mine) { setNodes(mine.nodes); setEdges(mine.edges); setTemp(mine.temp); fit() }
    }
  }

  // The canvas mounts hidden (Learn opens first), so fit the view whenever it becomes visible.
  useEffect(() => { if (visible) fit() }, [visible]) // eslint-disable-line react-hooks/exhaustive-deps

  // "Try it on the canvas" from a lesson: open that lesson's own scene.
  useEffect(() => {
    if (focus) setGuide({ t: 'scene', lesson: focus.lesson })
  }, [focus?.nonce]) // eslint-disable-line react-hooks/exhaustive-deps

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
      fit()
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
    const sim = g?.sim ?? {}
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
  const reset = () => { const gr = exampleGraph(); setNodes(gr.nodes); setEdges(gr.edges); fit() }
  const clear = () => { setNodes([]); setEdges([]) }
  register({ run, reset, clear, exportFile, openFile })

  // Guide steps are data (src/data/missions.ts, src/data/scenes.ts), each tested against the live canvas.
  const ctx = { runTemps, opened, temp, labUsed }
  const ok = g ? g.steps.map(s => checkStep(s.check, nodes, edges, ctx)) : []
  const complete = ok.length > 0 && ok.every(Boolean)
  useEffect(() => {
    if (!complete) return
    if (guide.t === 'mission') finish(MISSIONS[guide.i].id)
  }, [complete]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = ok.findIndex(x => !x)
  const hint = g && cur >= 0 ? g.steps[cur].hint ?? null : null

  const coachLesson = (i: number) => {
    // -1 means "the lesson this mission teaches"
    const j = i >= 0 ? i : LESSONS.findIndex(l => l.t === g?.lesson)
    if (j >= 0) onLesson(j)
  }

  return (
    <main className="wrap">
      <aside className="pal">
        <h2>Pencil case</h2>
        {PALETTE.map(([grp, ks]) => (
          <div key={grp} style={{ display: 'contents' }}>
            <div className="group">{grp}</div>
            {ks.map(k => (
              <button key={k} className="pb" onClick={() => addBlock(k)}>
                <i style={{ background: GROUP_COLOUR[BLOCKS[k].g] }} />{mode === 'build' ? BLOCKS[k].real : BLOCKS[k].name}
              </button>
            ))}
          </div>
        ))}
      </aside>
      <section className="board" aria-label="Canvas">
        <HintContext.Provider value={hint}>
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            snapToGrid snapGrid={[24, 24]} fitView fitViewOptions={{ padding: .15, maxZoom: 1.1 }} minZoom={.4} maxZoom={1.6}
            deleteKeyCode={['Backspace', 'Delete']} defaultEdgeOptions={{ type: 'smoothstep' }} proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Lines} gap={24} color="var(--grid)" />
            <Controls showInteractive={false} position="top-right" />
          </ReactFlow>
        </HintContext.Provider>
        {stamp && <div className={'stamp' + (stamp.err ? ' err' : '')} role="status" aria-live="polite">{stamp.text}</div>}
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onPick} />
      </section>
      <div className="side">
        <Coach
          guide={guide} g={g} ok={ok} done={done} lessonCount={LESSONS.length}
          onRun={run} onRestart={() => g && loadStarter(g)} onLesson={coachLesson} onGuide={setGuide}
        />
        <Notebook
          kind={selected?.data.kind ?? null} temp={temp} setTemp={setTemp} onLesson={onLesson}
          onRemove={() => { if (!selected) return; setNodes(ns => ns.filter(n => n.id !== selected.id)); setEdges(es => es.filter(e => e.source !== selected.id && e.target !== selected.id)) }}
        />
        <CoachLab g={g} onUse={() => setLabUsed(true)} />
      </div>
    </main>
  )
}

export function Playground(p: Props) {
  return <ReactFlowProvider><Inner {...p} /></ReactFlowProvider>
}
