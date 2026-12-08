import { useState } from 'react'
import { Bars } from './Bars'
import { Slider } from './Labs'
import { Pick, Result, Sorter, Toggle } from './ui'
import { softmax } from '../../lib/math'

/**
 * Playable labs for "From neural networks to transformers" and the Changing a model chapter.
 * All numbers are illustrative.
 */

/* RNN versus transformer: one token at a time, or all at once */
export function SeqLab() {
  const [n, setN] = useState(12)
  const [arch, setArch] = useState<'rnn' | 'tf'>('rnn')
  const [step, setStep] = useState(0)
  const rnn = arch === 'rnn'
  const words = 'The mug that Sam ordered from the shop last week arrived broken so he asked for a refund and got it'.split(' ').slice(0, n)
  const memory = rnn ? Math.pow(.9, n - 1) : 1
  const steps = rnn ? n : 1
  const shown = rnn ? Math.min(step, n) : (step > 0 ? n : 0)
  return <>
    <Pick label="Architecture" items={[['rnn', 'RNN (one word at a time)'], ['tf', 'Transformer (all at once)']]} value={arch} set={a => { setArch(a); setStep(0) }} />
    <Slider label="Sentence length" value={n} show={`${n} tokens`} min={4} max={22} onChange={v => { setN(v); setStep(0) }} />
    <div className="toks">{words.map((w, i) => <span key={i} className={i < shown ? 'done' : ''}>{w}</span>)}</div>
    <div className="words">
      <button className="go" disabled={shown >= n} onClick={() => setStep(s => s + 1)}>{rnn ? 'Process next word' : 'Process all words'}</button>
      <button onClick={() => setStep(0)}>Start again</button>
    </div>
    <div className="stat">
      <span><b>{steps}</b>steps that must run in order</span>
      <span><b>{Math.round(memory * 100)}%</b>of the first word still remembered at the end</span>
    </div>
    <p className="hint">{rnn ? 'Each step waits for the one before, so GPUs sit idle, and early words fade. Make the sentence longer and watch the memory drop.' : 'Self-attention lets every word look at every other word in one parallel step, so nothing fades with distance.'}</p>
  </>
}

/* Data architecture: each pipeline stage fixes one kind of bad data */
type Stage = 'clean' | 'dedupe' | 'label' | 'split' | 'version'
const STAGES: [Stage, string, string][] = [
  ['clean', 'Clean', 'Fixes broken text like “refnud ### €€”.'],
  ['dedupe', 'Dedupe', 'Removes the same ticket copied 40 times.'],
  ['label', 'Check labels', 'Catches “angry customer” labelled as happy.'],
  ['split', 'Split before training', 'Keeps test questions out of the training data.'],
  ['version', 'Version the dataset', 'Lets you say exactly what model v3 learned from.'],
]
export function PipelineLab() {
  const [on, setOn] = useState<Set<Stage>>(new Set())
  const t = (s: Stage) => setOn(o => { const n = new Set(o); n.has(s) ? n.delete(s) : n.add(s); return n })
  const h = (s: Stage) => on.has(s)
  const real = 58 + (h('clean') ? 8 : 0) + (h('dedupe') ? 7 : 0) + (h('label') ? 12 : 0)
  const test = h('split') ? real : 97
  return <>
    <p className="hint">You are building a support ticket classifier. Switch on pipeline stages.</p>
    <ol className="chain">
      <li>raw tickets</li>
      {STAGES.filter(s => h(s[0])).map(s => <li key={s[0]}>{s[1].toLowerCase()}</li>)}
      <li>{h('version') ? 'dataset@v3' : 'dataset (which one?)'}</li>
      <li>train</li>
    </ol>
    <div className="words" role="group" aria-label="Pipeline stages">{STAGES.map(([k, name]) => <Toggle key={k} on={h(k)} set={() => t(k)}>{name}</Toggle>)}</div>
    <Bars rows={[{ label: 'Test score', value: test / 100, text: `${test}%` }, { label: 'Real world', value: real / 100, text: `${real}%` }]} scaleToMax={false} />
    <Result tone={!h('split') ? 'bad' : real > 80 ? 'good' : 'warn'} title={!h('split') ? 'The test score is lying' : real > 80 ? 'Scores you can trust' : 'Honest, but the data is still messy'}>
      {!h('split') ? 'Test questions leaked into training, so the model memorised the answers. It looks like 97% and is really much lower.' : STAGES.filter(s => !h(s[0])).map(s => s[2]).join(' ') || 'Every stage is on.'}
    </Result>
    {!h('version') && <p className="hint">Without versioning, nobody can reproduce this model next month.</p>}
  </>
}

/* Knowledge, behaviour or size: pick the right fix for each problem */
export function ChooseFixLab() {
  return <Sorter intro="Each problem needs a different fix. Is it missing knowledge, wrong behaviour, or too big and slow?"
    buckets={[['rag', 'RAG'], ['tune', 'Prompt, then fine-tune'], ['small', 'Smaller model']]}
    items={[
      ['The bot does not know this week’s prices', 'rag', 'Fast-changing facts belong in retrieval, not in weights.'],
      ['Replies are always too long and in the wrong format', 'tune', 'Behaviour and style: fix the prompt first, then fine-tune if it persists.'],
      ['It takes 4 seconds to answer on a phone', 'small', 'Size and speed: distil or quantise to a smaller model.'],
      ['It has never heard of the product launched yesterday', 'rag', 'New knowledge: add the launch notes to the knowledge base.'],
      ['It must always output our exact JSON schema', 'tune', 'A consistent behaviour: prompt with examples, then fine-tune.'],
      ['The monthly bill for simple questions is too high', 'small', 'Route or distil simple tasks to a cheaper model.'],
    ]} />
}

/* Distillation: a small student learns from a big teacher */
export function DistilLab() {
  const [size, setSize] = useState(20)
  const [soft, setSoft] = useState(true)
  const speed = 100 / size
  const kept = Math.min(99, (soft ? 70 : 60) + 30 * Math.sqrt(size / 100) - (soft ? 0 : 4))
  const teacher = softmax([3.1, 2.0, 1.2], 1.5)
  return <>
    <Slider label="Student size (share of the teacher)" value={size} show={`${size}%`} min={5} max={100} step={5} onChange={setSize} />
    <Pick label="What the student learns from" items={[[1, 'Soft labels (full probabilities)'], [0, 'Hard labels (only the top answer)']]} value={soft ? 1 : 0} set={v => setSoft(v === 1)} />
    <p className="hint">Teacher, finishing “The capital of France is ___”:</p>
    <Bars rows={['Paris', 'Lyon', 'Rome'].map((w, i) => ({ label: w, value: soft ? teacher[i] : i === 0 ? 1 : 0, text: soft ? `${(teacher[i] * 100).toFixed(0)}%` : i === 0 ? '100%' : '0%' }))} scaleToMax={false} />
    <div className="stat">
      <span><b>{speed.toFixed(1)}×</b>faster</span>
      <span><b>{(size / 100 * 10).toFixed(1)}¢</b>per 1,000 answers (teacher 10¢)</span>
      <span><b>{kept.toFixed(0)}%</b>of the teacher’s quality</span>
    </div>
    <p className="hint">{soft ? 'Soft labels also teach which wrong answers are nearly right (Lyon is closer than Rome), so the student learns more from each example.' : 'Hard labels only say “Paris”, so the student learns less per example.'} Illustrative numbers.</p>
  </>
}

/* Reinforcement learning from preferences: you are the human rater */
const STYLES = ['Polite and correct', 'Rude but correct', 'Polite but wrong']
const ANS = [
  'Sorry about the mug! You can get a full refund within 30 days. I have started it for you.',
  'Refunds are within 30 days. Read the policy next time.',
  'So sorry! Refunds are only possible within 3 days, so unfortunately not.',
]
const PAIRS: [number, number][] = [[0, 1], [0, 2], [1, 2]]
export function RlhfLab() {
  const [score, setScore] = useState([0, 0, 0])
  const [pi, setPi] = useState(0)
  const [votes, setVotes] = useState(0)
  const p = softmax(score, 1)
  const [a, b] = PAIRS[pi % PAIRS.length]
  const vote = (win: number, lose: number) => { setScore(s => s.map((v, i) => i === win ? v + .6 : i === lose ? v - .6 : v)); setPi(i => i + 1); setVotes(v => v + 1) }
  return <>
    <p className="hint">You are the human rater. Question: “My mug arrived broken, can I get a refund?” Pick the better answer each time.</p>
    <div className="pair">
      {[a, b].map((k, i) => <button key={k} onClick={() => vote(k, i === 0 ? b : a)}><b>Answer {i === 0 ? 'A' : 'B'}</b>{ANS[k]}</button>)}
    </div>
    <p className="label">How likely the model is to answer in each style</p>
    <Bars rows={STYLES.map((_, i) => ({ label: ['Nice, right', 'Rude, right', 'Nice, wrong'][i], value: p[i], text: `${(p[i] * 100).toFixed(0)}%` }))} scaleToMax={false} />
    <p className="hint">{votes} {votes === 1 ? 'vote' : 'votes'}. {votes < 3 ? 'Each vote nudges the model towards the answer people prefer.' : 'Your preferences now shape the model. RLHF learns a reward model from votes like these; DPO learns from the pairs directly.'} <button className="small" onClick={() => { setScore([0, 0, 0]); setVotes(0); setPi(0) }}>Start again</button></p>
  </>
}
