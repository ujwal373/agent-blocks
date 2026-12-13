import type { BlockKind } from '../data/blocks'
import { BLOCKS, GROUP_COLOUR } from '../data/blocks'
import { lessonForBlock } from '../data/lessons'
import { Bars } from '../learn/labs/Bars'
import { cosine, NOTES, QUERIES, softmax, WORDS } from '../lib/math'
import { useMode } from './mode'

interface Props {
  kind: BlockKind | null
  temp: number
  setTemp: (t: number) => void
  onLesson: (i: number) => void
}

function MathPanel({ m, temp, setTemp }: { m: string; temp: number; setTemp: (t: number) => void }) {
  const build = useMode() === 'build'
  if (m === 'temp') {
    const p = softmax(WORDS.map(w => w[1]), temp)
    return <>
      <p><b>Try it:</b> the model is finishing "Temperature makes answers more ___". Move the dial.</p>
      <div className="slider"><span>Safe</span><b>T = {temp.toFixed(1)}</b><span>Wild</span></div>
      <input type="range" aria-label="Temperature" min={0.1} max={2} step={0.1} value={temp} onChange={e => setTemp(+e.target.value)} />
      <Bars rows={WORDS.map((w, i) => ({ label: w[0], value: p[i], text: (p[i] * 100).toFixed(0) + '%' }))} />
      {build
        ? <><div className="formula">pᵢ = e^(zᵢ/T) ÷ Σⱼ e^(zⱼ/T)</div><p className="hint">z are the raw scores (logits). Dividing by a small T stretches the gaps, so the top word wins almost every time.</p></>
        : <p className="hint">At a low setting one word wins almost every time. Turn it up and unlikely words get a real chance.</p>}
    </>
  }
  if (m === 'cos') {
    const q = QUERIES[0][1]
    return <>
      <p><b>Which note matches</b> "{QUERIES[0][0]}"</p>
      <Bars rows={NOTES.map(([t, d]) => { const c = cosine(q, d); return { label: t.split(' ')[0], value: c, text: c.toFixed(2) } })} />
      {build
        ? <><div className="formula">cos(q, d) = (q · d) ÷ (‖q‖ ‖d‖)</div><p className="hint">Toy 3D vectors here: q = [{q.join(', ')}]. Real embeddings have hundreds of dimensions, same formula.</p></>
        : <p className="hint">The closer the arrows point the same way, the higher the score. The top note gets handed to the AI.</p>}
    </>
  }
  if (m === 'attn') return build
    ? <><div className="formula">Attention(Q,K,V) = softmax(QKᵀ ÷ √d) V</div><p className="hint">Each token makes a query, compares it with every key, and mixes the values by those weights.</p></>
    : <p className="hint">Like reading a sentence and underlining the words that matter most for what comes next.</p>
  return null
}

export function Notebook({ kind, temp, setTemp, onLesson }: Props) {
  const mode = useMode()
  if (!kind) return (
    <aside className="note">
      <h2>Notebook</h2>
      <p>Tap a block to open its page. Pick blocks from the pencil case, then join them by dragging from a block's right dot to another block's left dot.</p>
      <p className="hint">To remove a block, press its ✕. To remove several, hold Shift and drag a box around them, then press Delete.</p>
    </aside>
  )
  const t = BLOCKS[kind]
  const cfg = kind === 'sampler' ? { ...t.cfg, temperature: +temp.toFixed(1) } : t.cfg
  const li = lessonForBlock(kind)
  return (
    <aside className="note">
      <span className="kind" style={{ background: GROUP_COLOUR[t.g] }}>{t.real}</span>
      <h3>{mode === 'build' ? t.real : t.name}</h3>
      <p className="real">{mode === 'explore' ? `Real name: ${t.real}` : `Build mode, also called ${t.name}`}</p>
      <p>{mode === 'explore' ? t.exp : t.bld}</p>
      {t.math && <MathPanel m={t.math} temp={temp} setTemp={setTemp} />}
      {mode === 'build' && <>
        <p className="label">Settings</p>
        <pre>{JSON.stringify(cfg, null, 1)}</pre>
        {t.brk && <div className="warn"><b>What breaks:</b> {t.brk}</div>}
      </>}
      {li >= 0 && <button className="small" onClick={() => onLesson(li)}>Open the lesson</button>}
    </aside>
  )
}
