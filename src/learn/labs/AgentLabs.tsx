import { useState } from 'react'
import type { ReactNode } from 'react'
import { Slider } from './Labs'

/**
 * Playable labs for the Agents and Connecting to systems chapters.
 * Every number here is illustrative: the point is the shape of the trade off, not exact figures.
 */

/** A row of toggle chips. */
function Chips<T extends string>({ items, on, toggle, label }: { items: [T, string][]; on: (k: T) => boolean; toggle: (k: T) => void; label: string }) {
  return <div className="words" role="group" aria-label={label}>
    {items.map(([k, t]) => <button key={k} className={on(k) ? 'on' : ''} aria-pressed={on(k)} onClick={() => toggle(k)}>{on(k) ? '✓ ' : ''}{t}</button>)}
  </div>
}

/** Coloured result card: good, warn or bad. */
function Result({ tone, title, children }: { tone: 'good' | 'warn' | 'bad'; title: string; children: ReactNode }) {
  return <div className={`result ${tone}`} role="status" aria-live="polite"><b>{title}</b><div>{children}</div></div>
}

/* What makes something an agent: add the ingredients one by one */
type Ing = 'tools' | 'loop' | 'stop' | 'memory'
export function AgentIngredientsLab() {
  const [has, setHas] = useState<Set<Ing>>(new Set())
  const toggle = (k: Ing) => setHas(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const h = (k: Ing) => has.has(k)
  const level = (h('tools') ? 1 : 0) + (h('loop') ? 1 : 0) + (h('stop') ? 1 : 0) + (h('memory') ? 1 : 0)
  let out: [('good' | 'warn' | 'bad'), string, string, string[]]
  if (!h('tools')) out = ['warn', 'A chatbot, not an agent', 'I can’t book flights myself, but you could try a travel site and filter for flights under €600.', ['Answer in words only']]
  else if (!h('loop')) out = ['warn', 'One shot tool use', 'I searched and found a €520 flight. Would you like me to do something with it?', ['Think', 'search_flights()', 'Stop after one action']]
  else if (!h('stop')) out = ['bad', 'Runaway loop', 'Still searching… step 25, 26, 27… The agent keeps refining and never decides it is done, burning tokens.', ['Think', 'search_flights()', 'Think', 'search_flights()', 'Think', 'search_flights()', '… forever']]
  else out = ['good', 'A working agent', h('memory') ? 'Booked flight EI 102 for €520, aisle seat as you prefer. Confirmation sent.' : 'Booked flight EI 102 for €520. Which seat would you like? (It has forgotten you always pick aisle.)', ['Think', 'search_flights()', 'Observe: €520', 'Think', 'book_flight()', 'Observe: booked', 'Stop: goal met']]
  return <>
    <p className="hint">Goal: “Book me the cheapest flight from Dublin to Mumbai under €600.” Start with just a model, then add ingredients.</p>
    <Chips label="Agent ingredients" items={[['tools', 'Tools'], ['loop', 'Loop'], ['stop', 'Stop condition'], ['memory', 'Memory']]} on={h} toggle={toggle} />
    <div className="meter-row"><span>Autonomy</span><div className="meter"><i style={{ width: `${level * 25}%` }} /></div><span>{['Chatbot', 'Tool user', 'Looping', 'Agent', 'Agent with memory'][level]}</span></div>
    <ol className="chain">{out[3].map((s, i) => <li key={i}>{s}</li>)}</ol>
    <Result tone={out[0]} title={out[1]}>{out[2]}</Result>
    <p className="hint">agent = model + tools + memory + loop + stop condition. Remove any one and watch what breaks.</p>
  </>
}

/* The five subsystems: break one link and see the whole agent fail */
const SUBS: [string, string, string][] = [
  ['Perceive', 'reads the email and the photo', 'It never opens the photo, so it thinks the order arrived fine and closes the ticket.'],
  ['Reason', 'plans: check order, check policy, refund', 'It refunds first and checks the policy afterwards, paying out for an order outside the 30 day window.'],
  ['Act', 'calls get_order and issue_refund', 'The refund tool call has a typo in the order id, so nothing actually happens.'],
  ['Learn', 'notes that Sam prefers store credit', 'Next week Sam gets asked the same questions again and a card refund they did not want.'],
  ['Communicate', 'replies to Sam and tells the team', 'The refund is done, but nobody tells Sam, who opens three more tickets.'],
]
export function SubsystemsLab() {
  const [broken, setBroken] = useState<number | null>(null)
  return <>
    <p className="hint">Sam emails a photo of a cracked mug and asks for a refund. Tap a subsystem to break it.</p>
    <div className="ring">{SUBS.map(([name, job], i) =>
      <button key={name} className={'sub' + (broken === i ? ' broken' : '')} aria-pressed={broken === i} onClick={() => setBroken(b => b === i ? null : i)}>
        <b>{name}</b><span>{broken === i ? 'broken' : job}</span>
      </button>)}
    </div>
    {broken === null
      ? <Result tone="good" title="All five working">Photo read, policy checked, €12 refunded, Sam told, preference saved for next time.</Result>
      : <Result tone="bad" title={`${SUBS[broken][0]} is broken`}>{SUBS[broken][2]}</Result>}
    <p className="hint">The model is only the Reason box. Most real failures happen in the other four.</p>
  </>
}

/* Agent memory: what to write down decides what the agent can recall */
type Policy = 'none' | 'facts' | 'all'
export function MemoryLab() {
  const [policy, setPolicy] = useState<Policy>('facts')
  const [weeks, setWeeks] = useState(4)
  const chats = weeks * 3
  const stored = policy === 'none' ? 0 : policy === 'facts' ? Math.min(3 + weeks, 12) : chats * 18
  const useful = policy === 'none' ? 0 : 3
  const precision = stored ? Math.min(1, useful / Math.min(stored, 3)) * (policy === 'all' ? Math.max(.15, 1 - weeks * .08) : 1) : 0
  const reply = policy === 'none' ? 'Hi! Can I get your name and order number? And how would you like the refund?'
    : precision > .7 ? 'Welcome back Sam. Store credit again, like last time? I have order A1042 ready.'
    : 'Welcome back Sam. I found notes about mugs, a delivery in March, someone called Priya and a voucher… which order is this about?'
  return <>
    <p className="hint">Sam has chatted with your refund agent for a few weeks. What should the agent write in its diary?</p>
    <div className="words" role="group" aria-label="What to remember">
      {([['none', 'Nothing'], ['facts', 'Key facts only'], ['all', 'Every message']] as [Policy, string][]).map(([k, t]) =>
        <button key={k} className={policy === k ? 'on' : ''} aria-pressed={policy === k} onClick={() => setPolicy(k)}>{t}</button>)}
    </div>
    <Slider label="Time Sam has been a customer" value={weeks} show={`${weeks} weeks, ${chats} chats`} min={1} max={10} onChange={setWeeks} />
    <div className="stat">
      <span><b>{stored}</b>memories stored</span>
      <span><b>{Math.round(precision * 100)}%</b>of recalled notes are useful</span>
    </div>
    <Result tone={policy === 'none' ? 'warn' : precision > .7 ? 'good' : 'bad'} title="The agent says">{reply}</Result>
    <p className="hint">{policy === 'all' ? 'Storing everything makes recall noisy, and it gets worse over time.' : policy === 'none' ? 'Storing nothing makes the agent ask the same questions every time.' : 'Short, specific facts stay easy to find. Numbers are illustrative.'}</p>
  </>
}

/* Single agent or many: cost and speed versus how well the work splits */
const TASKS = {
  faq: { name: 'Answer an FAQ', parts: 1, parallel: false },
  refund: { name: 'Refund with a manager check', parts: 2, parallel: false },
  research: { name: 'Research report from 5 sources', parts: 5, parallel: true },
}
type TaskK = keyof typeof TASKS
export function TeamSizeLab() {
  const [task, setTask] = useState<TaskK>('refund')
  const [n, setN] = useState(1)
  const t = TASKS[task]
  const useful = Math.min(n, t.parts)
  const waste = n - useful
  const cost = 0.02 * t.parts + 0.01 * (n - 1) * 2 + 0.015 * waste
  const time = t.parallel ? 12 * t.parts / useful + 3 * (n - 1) : 12 * t.parts + 4 * (n - 1)
  const quality = Math.max(10, Math.min(98, 70 + (useful - 1) * (t.parts > 1 ? 9 : 0) - waste * 12))
  const best = t.parts
  return <>
    <div className="words" role="group" aria-label="Task">
      {(Object.keys(TASKS) as TaskK[]).map(k => <button key={k} className={task === k ? 'on' : ''} aria-pressed={task === k} onClick={() => setTask(k)}>{TASKS[k].name}</button>)}
    </div>
    <Slider label="Number of agents" value={n} show={`${n} agent${n > 1 ? 's' : ''}`} min={1} max={6} onChange={setN} />
    <div className="agents" aria-hidden="true">{Array.from({ length: n }, (_, i) => <span key={i} className={i < useful ? 'busy' : 'idle'}>{i < useful ? 'working' : 'idle'}</span>)}</div>
    <div className="stat">
      <span><b>{time.toFixed(0)} s</b>time to finish</span>
      <span><b>€{cost.toFixed(3)}</b>cost per task</span>
      <span><b>{quality}%</b>answer quality</span>
    </div>
    <Result tone={n === best ? 'good' : n < best ? 'warn' : 'bad'} title={n === best ? 'A good fit' : n < best ? 'Room to split' : 'Too many cooks'}>
      {n === best ? `This job has ${best} distinct part${best > 1 ? 's' : ''}, one agent each.` : n < best ? 'The job has independent parts that could run side by side.' : `${waste} agent${waste > 1 ? 's have' : ' has'} nothing distinct to do, but still add messages, cost and chances to disagree.`}
    </Result>
    <p className="hint">Start with one agent. Add more only when the work truly splits. Illustrative numbers.</p>
  </>
}

/* Multi agent roles: a supervisor routes by amount, boundaries stop double actions */
export function RolesLab() {
  const [amount, setAmount] = useState(60)
  const [overlap, setOverlap] = useState(false)
  const route = amount <= 100 ? 'refund' : 'human'
  const node = (id: string, title: string, rule: string) =>
    <div className={'role' + ((id === 'triage') || id === route || (overlap && id === 'billing' && amount <= 100) ? ' active' : '')}><b>{title}</b><span>{rule}</span></div>
  return <>
    <p className="hint">A customer asks for a refund. The supervisor sends each request to whoever is allowed to handle it.</p>
    <Slider label="Refund amount" value={amount} show={`€${amount}`} min={10} max={400} step={10} onChange={setAmount} />
    <div className="words"><button className={overlap ? 'on' : ''} aria-pressed={overlap} onClick={() => setOverlap(o => !o)}>{overlap ? '✓ ' : ''}Billing agent can also refund</button></div>
    <div className="org">
      <div className="role sup active"><b>Supervisor</b><span>routes, never acts</span></div>
      <div className="org-kids">
        {node('triage', 'Triage agent', 'read only')}
        {node('refund', 'Refund agent', 'can refund ≤ €100')}
        {overlap && node('billing', 'Billing agent', 'can refund too')}
        {node('human', 'Human manager', 'anything above €100')}
      </div>
    </div>
    {overlap && amount <= 100
      ? <Result tone="bad" title="Refunded twice">Refund agent and billing agent both acted on order A1042: the customer got €{amount * 2}.</Result>
      : <Result tone="good" title={route === 'refund' ? 'Handled by the refund agent' : 'Escalated to a human'}>{route === 'refund' ? `€${amount} refunded within its limit.` : `€${amount} is over the agent limit, so a person approves it.`}</Result>}
    <p className="hint">Clear roles mean exactly one owner per action, with permissions to match.</p>
  </>
}

/* MCP: N apps × M tools integrations versus one shared plug */
export function McpLab() {
  const [apps, setApps] = useState(3)
  const [tools, setTools] = useState(3)
  const [mcp, setMcp] = useState(false)
  const W = 300, H = 170
  const y = (i: number, n: number) => 20 + (H - 40) * (n === 1 ? .5 : i / (n - 1))
  const lines: [number, number, number, number][] = []
  if (mcp) {
    for (let i = 0; i < apps; i++) lines.push([70, y(i, apps), W / 2 - 18, H / 2])
    for (let j = 0; j < tools; j++) lines.push([W / 2 + 18, H / 2, W - 70, y(j, tools)])
  } else for (let i = 0; i < apps; i++) for (let j = 0; j < tools; j++) lines.push([70, y(i, apps), W - 70, y(j, tools)])
  return <>
    <div className="words"><button className={mcp ? '' : 'on'} aria-pressed={!mcp} onClick={() => setMcp(false)}>Without MCP</button><button className={mcp ? 'on' : ''} aria-pressed={mcp} onClick={() => setMcp(true)}>With MCP</button></div>
    <Slider label="AI apps" value={apps} show={apps} min={1} max={6} onChange={setApps} />
    <Slider label="Tools and data sources" value={tools} show={tools} min={1} max={6} onChange={setTools} />
    <svg className="mcp-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${lines.length} connections to build`}>
      {lines.map((l, i) => <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} />)}
      {Array.from({ length: apps }, (_, i) => <g key={'a' + i}><rect x={8} y={y(i, apps) - 9} width={62} height={18} /><text x={39} y={y(i, apps) + 4}>App {i + 1}</text></g>)}
      {Array.from({ length: tools }, (_, j) => <g key={'t' + j}><rect className="tool" x={W - 70} y={y(j, tools) - 9} width={62} height={18} /><text x={W - 39} y={y(j, tools) + 4}>Tool {j + 1}</text></g>)}
      {mcp && <g><rect className="plug" x={W / 2 - 18} y={H / 2 - 14} width={36} height={28} /><text x={W / 2} y={H / 2 + 4}>MCP</text></g>}
    </svg>
    <div className="stat">
      <span><b>{lines.length}</b>integrations to build and maintain</span>
      <span><b>{apps * tools}</b>without MCP ({apps} × {tools})</span>
      <span><b>{apps + tools}</b>with MCP ({apps} + {tools})</span>
    </div>
    <p className="hint">Each tool server is written once; every app that speaks MCP discovers its tools with a tools/list call.</p>
  </>
}

/* MCP vs skills: sort each need into hands (tools) or know-how (skills) */
const NEEDS: [string, 'mcp' | 'skill', string][] = [
  ['Look up order A1042', 'mcp', 'Live data from the orders system needs a tool.'],
  ['Know our rules for damaged items', 'skill', 'Written know-how: a skill with the refund policy.'],
  ['Write replies in our brand tone', 'skill', 'Style guidance is instructions, not a live system.'],
  ['Issue a €12 refund', 'mcp', 'Changing a real system needs a tool, with limits.'],
  ['Decide when a manager must approve', 'skill', 'A judgement procedure: perfect for a skill.'],
  ['Read today’s sales numbers', 'mcp', 'Fresh numbers come from a live source.'],
]
export function SkillsLab() {
  const [answers, setAnswers] = useState<Record<number, 'mcp' | 'skill'>>({})
  const done = Object.keys(answers).length
  const right = NEEDS.filter((n, i) => answers[i] === n[1]).length
  return <>
    <p className="hint">Does the agent need new hands (an MCP tool) or new know-how (a skill)? Sort each need.</p>
    <ul className="sort">{NEEDS.map(([t, want, why], i) => {
      const a = answers[i]
      return <li key={i} className={a ? (a === want ? 'right' : 'wrong') : ''}>
        <span>{t}</span>
        <span className="sort-btns">
          <button aria-pressed={a === 'mcp'} onClick={() => setAnswers(s => ({ ...s, [i]: 'mcp' }))}>MCP tool</button>
          <button aria-pressed={a === 'skill'} onClick={() => setAnswers(s => ({ ...s, [i]: 'skill' }))}>Skill</button>
        </span>
        {a && <em>{a === want ? '✓ ' : '✗ '}{why}</em>}
      </li>
    })}</ul>
    <p className="hint">{done < NEEDS.length ? `${done} of ${NEEDS.length} sorted.` : `${right} of ${NEEDS.length} right. Most real agents use both: skills for how, tools for doing.`}</p>
  </>
}

/* AI gateway: route each request, survive an outage, stay in budget */
const REQS: [string, 'easy' | 'hard'][] = [
  ['What time do you open?', 'easy'], ['Summarise this 40 page contract', 'hard'], ['Translate “thank you” to Hindi', 'easy'], ['Plan a 3 step data migration', 'hard'],
]
export function GatewayLab() {
  const [req, setReq] = useState(0)
  const [routing, setRouting] = useState(true)
  const [down, setDown] = useState(false)
  const [, kind] = REQS[req]
  const wanted = !routing ? 'large' : kind === 'easy' ? 'small' : 'large'
  const used = down && wanted === 'large' ? 'fallback' : down && wanted === 'small' ? 'small' : wanted
  const price = { small: 0.0002, large: 0.006, fallback: 0.004 }
  const easyShare = .7
  const daily = 1000 * (routing ? easyShare * price.small + (1 - easyShare) * (down ? price.fallback : price.large) : (down ? price.fallback : price.large))
  return <>
    <div className="words" role="group" aria-label="Request">{REQS.map(([t], i) => <button key={i} className={req === i ? 'on' : ''} aria-pressed={req === i} onClick={() => setReq(i)}>{t}</button>)}</div>
    <div className="words">
      <button className={routing ? 'on' : ''} aria-pressed={routing} onClick={() => setRouting(r => !r)}>{routing ? '✓ ' : ''}Route by difficulty</button>
      <button className={down ? 'on' : ''} aria-pressed={down} onClick={() => setDown(d => !d)}>{down ? '✓ ' : ''}Large model is down</button>
    </div>
    <div className="gw">
      <div className="gw-box app">App</div><span className="gw-arrow">→</span>
      <div className="gw-box desk">Gateway<small>{kind} request</small></div><span className="gw-arrow">→</span>
      <div className="gw-models">
        {(['small', 'large', 'fallback'] as const).map(m => <div key={m} className={'gw-box' + (used === m ? ' used' : '') + (down && m === 'large' ? ' down' : '')}>
          {m === 'small' ? 'Small model' : m === 'large' ? 'Large model' : 'Fallback model'}<small>{down && m === 'large' ? 'outage' : `€${price[m]} per call`}</small></div>)}
      </div>
    </div>
    <div className="stat"><span><b>€{daily.toFixed(2)}</b>per 1,000 requests a day (70% easy)</span></div>
    <p className="hint">{down ? 'The gateway retried and fell back, so users never saw the outage.' : routing ? 'Easy questions go to the cheap model, hard ones to the big one.' : 'Without routing every request pays the large model price.'} Illustrative prices.</p>
  </>
}
