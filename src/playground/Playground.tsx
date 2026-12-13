import type { Connection, Edge } from '@xyflow/react'
import {
  Background, BackgroundVariant, Controls,
  ReactFlow,
  ReactFlowProvider,
  addEdge, useEdgesState, useNodesState, useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { ChangeEvent, KeyboardEvent as ReactKeyEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BlockKind, MathState } from '../data/blocks'
import { BLOCKS, isMath } from '../data/blocks'
import { LESSONS } from '../data/lessons'
import type { Mission } from '../data/missions'
import { MISSIONS } from '../data/missions'
import { TOUR, sceneFor } from '../data/scenes'
import { sampleWord } from '../lib/math'
import { useMissionProgress } from '../state/missions'
import { BlockNode } from './BlockNode'
import type { Guide } from './Coach'
import { Coach, firstOpen, unlocked } from './Coach'
import type { BlockNode as BN } from './graph'
import { buildGraph, canRun, checkStep, exampleGraph, levels, makeNode, mathChecks, mathKey } from './graph'
import { HintContext } from './hint'
import type { MathApi } from './MathBody'
import { DialContext, MathContext } from './MathBody'
import { evaluate, learnStep, summary } from './mathflow'
import type { Mode } from './mode'
import { Notebook } from './Notebook'
import { Pencil } from './Pencil'
import { LONG_LINK, copyText, makeShareLink, readShareLink } from './share'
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

interface Props {
  visible: boolean
  /** the part of a share link after #share=, opened once when the page loads */
  shared: string | null
  /** set by "Try it on the canvas": open that lesson's scene */
  focus: { lesson: number; nonce: number } | null
  onLesson: (i: number) => void
  /** the learner finished a lesson's practice: tick the lesson off */
  onLessonDone: (i: number) => void
  mode: Mode
  setMode: (m: Mode) => void
}

/** How many steps Undo can go back. */
const UNDO_LIMIT = 30

function Inner({ visible, shared, focus, onLesson, onLessonDone, mode, setMode }: Props) {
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
  /** a share link the browser would not copy, shown in the File menu to copy by hand */
  const [linkBox, setLinkBox] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [runTemps, setRunTemps] = useState<number[]>([])
  const [opened, setOpened] = useState<Set<BlockKind>>(new Set())
  const [labUsed, setLabUsed] = useState(false)
  const [edited, setEdited] = useState<Set<BlockKind>>(new Set())
  const [seen, setSeen] = useState<Set<string>>(new Set())
  const running = useRef(false)
  const flow = useReactFlow()
  const file = useRef<HTMLDetailsElement>(null)

  // Undo: a snapshot is taken before every change to blocks or wires (moving a block is not tracked).
  const [history, setHistory] = useState<{ nodes: BN[]; edges: Edge[] }[]>([])
  const snap = () => setHistory(h => [...h.slice(-(UNDO_LIMIT - 1)), { nodes, edges }])
  const undo = () => {
    if (running.current || !history.length) return
    const last = history[history.length - 1]
    setHistory(h => h.slice(0, -1))
    setNodes(last.nodes.map(n => ({ ...n, data: { ...n.data, out: '', lit: false } }))); setEdges(last.edges.map(e => ({ ...e, animated: false })))
  }
  // Ctrl+Z or Cmd+Z on the canvas page undoes, unless you are typing in a box.
  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) { e.preventDefault(); undo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Maths blocks: live numbers flow along the wires every time anything changes.
  const vals = useMemo(() => evaluate(nodes, edges), [nodes, edges])
  const setMath = (id: string, kind: BlockKind, patch: Partial<MathState>) => {
    if (running.current) return
    setNodes(ns => ns.map(n => n.id === id ? { ...n, data: { ...n.data, m: { ...n.data.m, ...patch } } } : n))
    if (!edited.has(kind)) setEdited(s => new Set(s).add(kind))
  }
  const mathApi: MathApi = {
    vals,
    set: setMath,
    learn: id => {
      const r = learnStep(id, nodes, edges, vals)
      if (!r.ok) return r.why
      setMath(r.mixer, 'matmul', { W: r.W })
      setEdited(s => new Set(s).add('loss'))
      return null
    },
  }

  const selected = nodes.find(n => n.selected) ?? null
  // Several blocks can be picked at once (Shift + drag a box, or Ctrl/Cmd + click) and removed together.
  const picked = nodes.filter(n => n.selected)
  const removePicked = () => { if (running.current) return; flow.deleteElements({ nodes: picked.map(n => ({ id: n.id })) }) }
  const select = (id: string | null) => setNodes(ns => ns.map(n => ({ ...n, selected: n.id === id })))

  // Remember every block kind the learner opens, for "tap the ... block" steps.
  useEffect(() => {
    const k = selected?.data.kind
    if (k && !opened.has(k)) setOpened(s => new Set(s).add(k))
  }, [selected?.data.kind]) // eslint-disable-line react-hooks/exhaustive-deps

  const onConnect = useCallback((c: Connection) => { snap(); setEdges(es => addEdge(c, es)) }, [setEdges, nodes, edges]) // eslint-disable-line react-hooks/exhaustive-deps
  // Deleting with the keyboard also gets an undo step.
  const onDelete = () => snap()

  const addBlock = (kind: BlockKind) => {
    const c = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    const n = { ...makeNode(kind, c.x - 75 + Math.random() * 60, c.y - 40 + Math.random() * 60), selected: true }
    snap()
    setNodes(ns => [...ns.map(x => ({ ...x, selected: false })), n])
  }

  const fit = () => setTimeout(() => flow.fitView({ padding: .15, maxZoom: 1.1 }), 80) // after React Flow has measured new blocks
  const resetProgress = () => { setRunTemps([]); setOpened(new Set()); setLabUsed(false); setEdited(new Set()); setSeen(new Set()) }
  const loadStarter = (m: Mission) => {
    const gr = buildGraph(m.start, m.pairs ?? [])
    snap()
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

  // Opening a share link: show that canvas in Free build. Your previous canvas is one Undo away.
  useEffect(() => {
    if (!shared) return
    readShareLink(shared).then(({ canvas, skipped }) => {
      if (guide.t !== 'free') { setGuideState({ t: 'free' }); saveGuide({ t: 'free' }); resetProgress() }
      snap()
      setNodes(canvas.nodes); setEdges(canvas.edges); setTemp(canvas.temp); fit()
      setMsg({ text: `Opened a shared canvas with ${canvas.nodes.length} blocks` + (skipped ? ` (skipped ${skipped} unknown)` : '') + '. Undo brings your own back.' })
    }).catch(err => setMsg({ text: err instanceof Error ? err.message : 'Could not open that share link.', err: true }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const shareLink = async () => {
    if (!nodes.length) { closeFile(); setMsg({ text: 'Add some blocks first, then share.', err: true }); return }
    const url = await makeShareLink(nodes, edges, temp)
    const long = url.length > LONG_LINK ? ' It is long, so some chat apps may cut it: Save to file is safer.' : ''
    if (await copyText(url)) { closeFile(); setLinkBox(null); setMsg({ text: `Link copied. Anyone who opens it sees this canvas.${long}`, err: !!long }) }
    else setLinkBox(url) // clipboard blocked: show the link so it can be copied by hand
  }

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
    closeFile()
    downloadCanvas(nodes, edges, temp)
    setMsg({ text: `Downloaded ${nodes.length} blocks and ${edges.length} wires` })
  }
  const openFile = () => { closeFile(); fileInput.current?.click() }
  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still fires
    if (!file || running.current) return
    try {
      const { canvas, skipped } = await readCanvasFile(file)
      snap()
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
    // Nothing flows until the blocks are wired through to the Answer.
    if (!canRun(nodes, edges)) {
      setMsg({
        err: true, text: mode === 'build'
          ? 'Nothing to run yet: wire a path from Input (or Documents) to Output.'
          : 'Nothing to run yet: wire Your question (or Your notes) through to Answer, then press Run.'
      })
      return
    }
    running.current = true
    setNodes(ns => ns.map(n => ({ ...n, data: { ...n.data, out: '', lit: false } })))
    // Blocks left on their own, with no wires, stay quiet.
    const wired = new Set(edges.flatMap(e => [e.source, e.target]))
    const L = levels(nodes.filter(n => wired.has(n.id)), edges)
    const max = Math.max(0, ...Object.values(L))
    const word = sampleWord(temp) // one pick per run, so the dial and the answer agree
    const sim = g?.sim ?? {}
    for (let lv = 0; lv <= max; lv++) {
      setNodes(ns => ns.map(n => {
        if (L[n.id] !== lv) return n
        const k = n.data.kind
        if (isMath(k)) return { ...n, data: { ...n.data, out: summary(vals[n.id]), lit: true } }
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
  const reset = () => { if (running.current) return; snap(); const gr = exampleGraph(); setNodes(gr.nodes); setEdges(gr.edges); fit() }
  const clear = () => { if (running.current) return; snap(); setNodes([]); setEdges([]) }
  const closeFile = () => { if (file.current) file.current.open = false }

  // Guide steps are data (src/data/missions.ts, src/data/scenes.ts), each tested against the live canvas.
  const ctx = { runTemps, opened, temp, labUsed, math: vals, edited, seen }
  // Remember maths goals once reached, so the next goal (for example "now make them opposite") does not untick it.
  useEffect(() => {
    const fresh = mathChecks(g?.steps.map(s => s.check) ?? []).map(mathKey).filter(k => !seen.has(k))
    const hit = fresh.filter(k => checkStep(JSON.parse(k), nodes, edges, ctx))
    if (hit.length) setSeen(s => new Set([...s, ...hit]))
  })
  const ok = g ? g.steps.map(s => checkStep(s.check, nodes, edges, ctx)) : []
  const complete = ok.length > 0 && ok.every(Boolean)
  useEffect(() => {
    if (!complete) return
    if (guide.t === 'mission') finish(MISSIONS[guide.i].id)
    // Finishing a lesson's canvas practice (its scene, or the mission that teaches it) completes the lesson.
    const lesson = guide.t === 'scene' ? guide.lesson : guide.t === 'mission' ? LESSONS.findIndex(l => l.t === MISSIONS[guide.i].lesson) : -1
    if (lesson >= 0) onLessonDone(lesson)
  }, [complete]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = ok.findIndex(x => !x)
  const hint = g && cur >= 0 ? g.steps[cur].hint ?? null : null

  const coachLesson = (i: number) => {
    // -1 means "the lesson this mission teaches"
    const j = i >= 0 ? i : LESSONS.findIndex(l => l.t === g?.lesson)
    if (j >= 0) onLesson(j)
  }

  // Arrow keys move between the Explore and Build tabs, as in any tab list.
  const tabKeys = (e: ReactKeyEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const next: Mode = mode === 'explore' ? 'build' : 'explore'
    setMode(next)
    const other = (e.currentTarget.parentElement?.querySelectorAll('button') ?? [])[next === 'explore' ? 0 : 1] as HTMLButtonElement | undefined
    other?.focus()
  }

  return (
    <>
      {/* Canvas toolbar: Edit and File on the left, Run (the main action) on the right. */}
      <div className="ptool" role="toolbar" aria-label="Canvas tools">
        <div className="zone editz" role="group" aria-label="Edit">
          <span className="zone-label">Edit</span>
          <button onClick={undo} disabled={!history.length} title="Undo (Ctrl+Z)">↶ Undo</button>
          {/* Missions and scenes bring their own blocks (Start again reloads them); the RAG example is for Free build. */}
          {guide.t === 'free' && <button onClick={reset} title="Load the example RAG bot">Example</button>}
          {picked.length > 1 && <button onClick={removePicked} title="Remove the selected blocks and their wires (Delete key)">✕ Remove {picked.length}</button>}
          <button onClick={clear} title="Remove every block">Clear</button>
        </div>
        <div className="zone filez" role="group" aria-label="File">
          <span className="zone-label">File</span>
          <details className="menu" ref={file}>
            <summary>File ▾</summary>
            <div className="menu-pop">
              <button onClick={exportFile}>{mode === 'build' ? 'Export JSON' : 'Save to file'}</button>
              <button onClick={openFile}>{mode === 'build' ? 'Import JSON' : 'Open a file'}</button>
              <button onClick={shareLink}>Copy share link</button>
              {linkBox && <label className="linkbox">Copy this link:
                <input readOnly value={linkBox} onFocus={e => e.target.select()} autoFocus />
              </label>}
              <p className="hint">Your canvas also saves in this browser automatically. A share link holds the whole canvas inside the link: nothing is uploaded.</p>
            </div>
          </details>
        </div>
        <div className="zone runz" role="group" aria-label="Run">
          <span className="zone-label">Run</span>
          <button className="run big" onClick={run}>▶ Run</button>
        </div>
      </div>
      <main className="wrap">
        <Pencil mode={mode} onAdd={addBlock} />
        <section className="board" aria-label="Canvas">
          <DialContext.Provider value={{ temp, setTemp }}>
            <MathContext.Provider value={mathApi}>
              <HintContext.Provider value={hint}>
                <ReactFlow
                  nodes={nodes} edges={edges} nodeTypes={nodeTypes}
                  onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onBeforeDelete={async () => { onDelete(); return true }}
                  snapToGrid snapGrid={[24, 24]} fitView fitViewOptions={{ padding: .15, maxZoom: 1.1 }} minZoom={.4} maxZoom={1.6}
                  deleteKeyCode={['Backspace', 'Delete']} defaultEdgeOptions={{ type: 'smoothstep' }} proOptions={{ hideAttribution: true }}
                >
                  <Background variant={BackgroundVariant.Lines} gap={24} color="var(--grid)" />
                  <Controls showInteractive={false} position="top-right" />
                </ReactFlow>
              </HintContext.Provider>
            </MathContext.Provider>
          </DialContext.Provider>
          {stamp && <div className={'stamp' + (stamp.err ? ' err' : '')} role="status" aria-live="polite">{stamp.text}</div>}
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onPick} />
        </section>
        <div className="side">
          <div className="modebar">
            <span>Explain it as</span>
            <div className="tabs" role="tablist" aria-label="Explanation depth">
              <button role="tab" aria-selected={mode === 'explore'} tabIndex={mode === 'explore' ? 0 : -1} onClick={() => setMode('explore')} onKeyDown={tabKeys} title="Friendly names and plain words">Explore</button>
              <button role="tab" aria-selected={mode === 'build'} tabIndex={mode === 'build' ? 0 : -1} onClick={() => setMode('build')} onKeyDown={tabKeys} title="Real names, formulas and settings">Build</button>
            </div>
          </div>
          <Coach
            guide={guide} g={g} ok={ok} done={done} lessonCount={LESSONS.length}
            onRun={run} onRestart={() => g && loadStarter(g)} onLesson={coachLesson} onGuide={setGuide}
          />
          <Notebook
            kind={selected?.data.kind ?? null} temp={temp} setTemp={setTemp} onLesson={onLesson}
          />
        </div>
      </main>
    </>
  )
}

export function Playground(p: Props) {
  return <ReactFlowProvider><Inner {...p} /></ReactFlowProvider>
}
