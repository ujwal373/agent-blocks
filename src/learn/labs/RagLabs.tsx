import { useState } from 'react'
import type { ReactNode } from 'react'
import { Bars } from './Bars'
import { Slider } from './Labs'

/**
 * Playable labs for the Knowledge and RAG chapter.
 * Scores, costs and timings are illustrative toy numbers chosen to show the trade off.
 */

function Result({ tone, title, children }: { tone: 'good' | 'warn' | 'bad'; title: string; children: ReactNode }) {
  return <div className={`result ${tone}`} role="status" aria-live="polite"><b>{title}</b><div>{children}</div></div>
}
function Pick<T extends string | number>({ items, value, set, label }: { items: [T, string][]; value: T; set: (v: T) => void; label: string }) {
  return <div className="words" role="group" aria-label={label}>
    {items.map(([k, t]) => <button key={String(k)} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => set(k)}>{t}</button>)}
  </div>
}

/* Beyond basic RAG: mix keyword and meaning scores, then optionally rerank */
const DOCS = ['Error E-4012: refund failed', 'Damaged items policy', 'Shipping times', 'Gift cards']
const HQ: { q: string; bm25: number[]; vec: number[]; right: number }[] = [
  { q: 'refund error E-4012', bm25: [.95, .30, .05, .10], vec: [.55, .62, .20, .30], right: 0 },
  { q: 'my mug arrived smashed, can I get my money back?', bm25: [.10, .05, .15, .05], vec: [.45, .91, .35, .20], right: 1 },
]
export function HybridLab() {
  const [qi, setQi] = useState(0)
  const [alpha, setAlpha] = useState(.5)
  const [rerank, setRerank] = useState(false)
  const q = HQ[qi]
  const score = DOCS.map((_, i) => alpha * q.vec[i] + (1 - alpha) * q.bm25[i])
  const top = rerank ? q.right : score.indexOf(Math.max(...score))
  const ok = top === q.right
  return <>
    <Pick label="Question" items={HQ.map((h, i) => [i, h.q] as [number, string])} value={qi} set={setQi} />
    <Slider label="Mix α (0 = keywords only, 1 = meaning only)" value={alpha} show={`α = ${alpha.toFixed(1)}`} min={0} max={1} step={.1} onChange={setAlpha} />
    <Bars rows={DOCS.map((d, i) => ({ label: d.split(':')[0].split(' ')[0], value: score[i], text: score[i].toFixed(2), win: i === top }))} />
    <pre className="live">{`hybrid = ${alpha.toFixed(1)} × vector + ${(1 - alpha).toFixed(1)} × bm25
top    = "${DOCS[score.indexOf(Math.max(...score))]}"`}</pre>
    <div className="words"><button className={rerank ? 'on' : ''} aria-pressed={rerank} onClick={() => setRerank(r => !r)}>{rerank ? '✓ ' : ''}Rerank the top 3 with a cross-encoder (+120 ms)</button></div>
    <Result tone={ok ? 'good' : 'bad'} title={ok ? 'Right document found' : 'Wrong document on top'}>
      {ok ? `“${DOCS[top]}” goes to the model.` : `The model would answer from “${DOCS[top]}”. ${qi === 0 ? 'Codes like E-4012 need exact keywords: lower α.' : 'The words differ from the policy text: raise α so meaning counts more.'}`}
    </Result>
    <p className="hint">Try both questions: no single α wins every time, which is why teams mix both and rerank.</p>
  </>
}

/* A field guide to RAG variants: match the lookup style to the question */
type Variant = 'simple' | 'corrective' | 'agentic'
const VQ: { q: string; need: Variant; out: Record<Variant, [boolean, string]> }[] = [
  { q: 'What is your returns window?', need: 'simple', out: {
    simple: [true, 'retrieve → answer: “30 days.”'], corrective: [true, 'retrieve → grade: good → answer: “30 days.” (an extra grading call)'], agentic: [true, 'plan → search policies → search FAQ → reflect → answer: “30 days.” (5 calls for a one line fact)'] } },
  { q: 'Does the new 2026 policy cover sale items?', need: 'corrective', out: {
    simple: [false, 'retrieve → answer from the 2024 policy: “Yes.” (wrong, it changed)'], corrective: [true, 'retrieve → grade: outdated → search again with year filter → answer: “No, not since 2026.”'], agentic: [true, 'plan → search → reflect → search → answer: “No.” (right, but slower than needed)'] } },
  { q: 'How does our refund rate compare with last year, and why?', need: 'agentic', out: {
    simple: [false, 'retrieve → answer: one chunk about refunds, no numbers.'], corrective: [false, 'retrieve → grade: weak → retry → still one source, no comparison.'], agentic: [true, 'plan → SQL: rates 2025 and 2026 → search notes for causes → reflect → answer with both numbers and a reason.'] } },
]
const VCOST: Record<Variant, [number, number]> = { simple: [1, 0.8], corrective: [2, 1.6], agentic: [5, 6] }
export function VariantsLab() {
  const [qi, setQi] = useState(0)
  const [v, setV] = useState<Variant>('simple')
  const q = VQ[qi]
  const [right, trace] = q.out[v]
  const [calls, secs] = VCOST[v]
  const tone = !right ? 'bad' : v === q.need ? 'good' : 'warn'
  return <>
    <Pick label="Question" items={VQ.map((x, i) => [i, x.q] as [number, string])} value={qi} set={setQi} />
    <Pick label="Lookup style" items={[['simple', 'Simple RAG'], ['corrective', 'Self-correcting'], ['agentic', 'Agentic']]} value={v} set={setV} />
    <pre className="live">{trace}</pre>
    <div className="stat"><span><b>{calls}</b>model calls</span><span><b>{secs} s</b>to answer</span></div>
    <Result tone={tone} title={!right ? 'Wrong or weak answer' : v === q.need ? 'Best fit' : 'Right, but overkill'}>
      {!right ? 'This style cannot handle this kind of question.' : v === q.need ? 'The cheapest style that gets it right.' : 'A simpler style would get the same answer for less.'}
    </Result>
  </>
}

/* Agentic RAG: you are the agent, choose which tool to call next */
type Tool = 'orders' | 'policies' | 'web'
export function AgenticRagLab() {
  const [log, setLog] = useState<Tool[]>([])
  const [answered, setAnswered] = useState(false)
  const has = (t: Tool) => log.includes(t)
  const evidence = (has('orders') ? 50 : 0) + (has('policies') ? 50 : 0)
  const max = 5
  const obs: Record<Tool, string> = {
    orders: 'search_orders("A1042") → delivered 9 days ago, item: mug, status: damaged',
    policies: 'search_policies("damaged item refund") → damaged items: full refund within 30 days',
    web: 'search_web("refund A1042") → 3 unrelated forum posts (noise, +€0.01)',
  }
  const call = (t: Tool) => { if (!answered && log.length < max) setLog(l => [...l, t]) }
  const reset = () => { setLog([]); setAnswered(false) }
  return <>
    <p className="hint">You are the agent. Question: “Is order A1042 eligible for a refund?” Pick a tool each step, then answer when you have enough evidence.</p>
    <div className="words">
      <button disabled={answered || log.length >= max} onClick={() => call('orders')}>search_orders</button>
      <button disabled={answered || log.length >= max} onClick={() => call('policies')}>search_policies</button>
      <button disabled={answered || log.length >= max} onClick={() => call('web')}>search_web</button>
      <button className="go" disabled={answered} onClick={() => setAnswered(true)}>Answer now</button>
      <button onClick={reset}>Start again</button>
    </div>
    <div className="meter-row"><span>Evidence</span><div className="meter"><i style={{ width: `${evidence}%` }} /></div><span>{log.length} of {max} steps</span></div>
    <ol className="trace">{log.map((t, i) => <li key={i}><span className="k">Step {i + 1}</span>{obs[t]}</li>)}</ol>
    {answered && (evidence === 100
      ? <Result tone="good" title="Correct, with evidence">Yes: the mug arrived damaged 9 days ago, and damaged items get a full refund within 30 days. {log.length > 2 ? `(${log.length - 2} wasted step${log.length - 2 > 1 ? 's' : ''})` : 'No wasted steps.'}</Result>
      : <Result tone="bad" title="Answered too early">{evidence === 0 ? 'A guess with no evidence at all.' : has('orders') ? 'You know the order, but not what the policy says.' : 'You know the policy, but not what happened to this order.'}</Result>)}
    {!answered && log.length >= max && <Result tone="warn" title="Step limit reached">The agent hit its cap of {max} steps. Caps stop endless searching.</Result>}
  </>
}

/* Knowledge graphs: follow links across documents for multi hop questions */
const N: Record<string, [string, number, number, string]> = {
  sam: ['Sam', 60, 40, 'cust'], priya: ['Priya', 60, 150, 'cust'],
  a1042: ['Order A1042', 185, 40, 'order'], a1043: ['Order A1043', 185, 150, 'order'],
  mug: ['Mug', 310, 40, 'prod'], lamp: ['Lamp', 310, 150, 'prod'],
  clay: ['ClayCo', 440, 95, 'supp'],
}
const E: [string, string, string][] = [['sam', 'a1042', 'PLACED'], ['priya', 'a1043', 'PLACED'], ['a1042', 'mug', 'CONTAINS'], ['a1043', 'lamp', 'CONTAINS'], ['mug', 'clay', 'MADE_BY'], ['lamp', 'clay', 'MADE_BY']]
const GQ: { q: string; path: string[]; answer: string; vector: string; cypher: string }[] = [
  { q: 'Which supplier made the item Sam reported damaged?', path: ['sam', 'a1042', 'mug', 'clay'], answer: 'ClayCo (Sam → order A1042 → mug → ClayCo)',
    vector: 'Finds Sam’s complaint email about a broken mug, but the supplier is in a different document, so the answer is “unknown”.',
    cypher: 'MATCH (c {name:"Sam"})-[:PLACED]->(o)-[:CONTAINS]->(p)-[:MADE_BY]->(s)\nRETURN s.name' },
  { q: 'Which customers bought from ClayCo?', path: ['clay', 'mug', 'a1042', 'sam', 'lamp', 'a1043', 'priya'], answer: 'Sam and Priya, through the mug and the lamp',
    vector: 'Finds the ClayCo supplier sheet, which lists products but no customers.',
    cypher: 'MATCH (c)-[:PLACED]->()-[:CONTAINS]->()-[:MADE_BY]->(s {name:"ClayCo"})\nRETURN c.name' },
]
export function GraphLab() {
  const [qi, setQi] = useState(0)
  const [hops, setHops] = useState(0)
  const [mode, setMode] = useState<'vector' | 'graph'>('graph')
  const q = GQ[qi]
  const lit = new Set(mode === 'graph' ? q.path.slice(0, hops + 1) : [])
  const done = mode === 'graph' && hops >= q.path.length - 1
  const pick = (i: number) => { setQi(i); setHops(0) }
  return <>
    <Pick label="Question" items={GQ.map((g, i) => [i, g.q] as [number, string])} value={qi} set={pick} />
    <Pick label="Method" items={[['vector', 'Vector search only'], ['graph', 'Follow the graph']]} value={mode} set={m => { setMode(m); setHops(0) }} />
    <svg className="kg" viewBox="0 0 500 190" role="img" aria-label="Knowledge graph of customers, orders, products and a supplier">
      {E.map(([a, b, rel]) => {
        const on = lit.has(a) && lit.has(b)
        const [, x1, y1] = N[a], [, x2, y2] = N[b]
        return <g key={a + b} className={on ? 'on' : ''}><line x1={x1} y1={y1} x2={x2} y2={y2} /><text className="rel" x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 5}>{rel}</text></g>
      })}
      {Object.entries(N).map(([id, [label, x, y, kind]]) => <g key={id} className={'node ' + kind + (lit.has(id) ? ' on' : '')}>
        <rect x={x - 42} y={y - 13} width={84} height={26} /><text x={x} y={y + 4}>{label}</text></g>)}
    </svg>
    {mode === 'graph'
      ? <>
          <div className="words"><button className="go" disabled={done} onClick={() => setHops(h => h + 1)}>Follow the next link</button><button onClick={() => setHops(0)}>Start again</button></div>
          <pre className="live">{q.cypher}</pre>
          {done ? <Result tone="good" title="Answer">{q.answer}</Result> : <p className="hint">Hop {hops} of {q.path.length - 1}. Each hop joins facts that live in different documents.</p>}
        </>
      : <Result tone="bad" title="Vector search alone">{q.vector}</Result>}
  </>
}

/* A living knowledge base: keep it fresh and owned, or it contradicts itself */
type Habit = 'reindex' | 'expire' | 'owners'
export function LivingKbLab() {
  const [months, setMonths] = useState(6)
  const [on, setOn] = useState<Set<Habit>>(new Set())
  const t = (h: Habit) => setOn(s => { const n = new Set(s); n.has(h) ? n.delete(h) : n.add(h); return n })
  const h = (k: Habit) => on.has(k)
  const changes = Math.round(months * 1.5)
  const stale = h('reindex') ? 0 : changes
  const dupes = h('expire') ? 0 : Math.min(changes, Math.ceil(months / 2))
  const orphan = h('owners') ? 0 : Math.round(months * .8)
  const health = Math.max(0, 100 - stale * 4 - dupes * 8 - orphan * 2)
  const answer = dupes > 0 ? '“You have 30 days to return items… or 14 days, according to another document.”' : stale > 0 ? '“You have 30 days.” (the policy changed to 14 days, but the index never saw it)' : '“You have 14 days, per refund_policy.md version 2026-11.”'
  return <>
    <Slider label="Time since launch" value={months} show={`${months} months, ${changes} document changes`} min={1} max={12} onChange={setMonths} />
    <div className="words" role="group" aria-label="Habits">
      {([['reindex', 'Re-index on every change'], ['expire', 'Remove old versions'], ['owners', 'Owners and review dates']] as [Habit, string][]).map(([k, txt]) =>
        <button key={k} className={h(k) ? 'on' : ''} aria-pressed={h(k)} onClick={() => t(k)}>{h(k) ? '✓ ' : ''}{txt}</button>)}
    </div>
    <div className="stat">
      <span><b>{stale}</b>stale chunks</span><span><b>{dupes}</b>conflicting versions</span><span><b>{orphan}</b>docs nobody owns</span><span><b>{health}%</b>health</span>
    </div>
    <Result tone={health > 80 ? 'good' : health > 40 ? 'warn' : 'bad'} title="Asked “How long do I have to return an item?”">{answer}</Result>
    <p className="hint">Knowledge bases rot quietly. Each habit removes one kind of rot. Illustrative numbers.</p>
  </>
}
