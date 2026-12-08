import { BLOCKS } from './blocks'
import type { BlockKind } from './blocks'
import { LESSONS } from './lessons'
import { MISSIONS } from './missions'
import type { Check, Mission, MissionStep } from './missions'

/**
 * Lesson scenes: what the canvas shows when you press "Try it on the canvas".
 * A scene has the same shape as a mission (src/data/missions.ts) so the coach panel and the
 * checks work the same way. Hand written scenes come first; every other lesson gets one built
 * from its block, so no lesson ever lands on an unrelated canvas.
 */

const link = (a: BlockKind, b: BlockKind): Check => ({ type: 'link', a, b })
const open = (k?: BlockKind): Check => ({ type: 'open', k })
const run: Check = { type: 'run' }
const lab: Check = { type: 'lab' }
const all = (...of: Check[]): Check => ({ type: 'all', of })

/** Hand written scenes, keyed by lesson title. */
const SCENES: Record<string, Omit<Mission, 'id' | 'chapter' | 'lesson'>> = {
  'Vectors and similarity': {
    title: 'Turn words into arrows',
    real: 'Embeddings and cosine similarity',
    goal: 'Computers compare meaning by turning text into arrows of numbers. Arrows that point the same way mean similar things. Here your notes become arrows, and the Fetcher finds the one closest to your question.',
    goalBuild: 'Each note is embedded as a vector. At query time the question is embedded too, and the retriever ranks notes by cosine similarity: (q · d) ÷ (‖q‖ ‖d‖).',
    start: [['docs', 24, 24], ['embed', 264, 24], ['vector', 504, 24], ['input', 24, 240], ['retr', 504, 240]],
    pairs: [['docs', 'embed'], ['embed', 'vector']],
    lab: 'vec',
    sim: { docs: '3 notes', embed: 'text → [0.9, 0.1, 0.3]', vector: '3 arrows stored', input: '"Can I get my money back?"', retr: 'closest: refunds (0.98)' },
    steps: [
      { say: 'Tap the glowing Meaning map to see what it does', build: 'Open the Embedding block', check: open('embed'), hint: 'embed' },
      { say: 'Drag the arrows in the lab under the block page: when do they count as similar?', build: 'Use the lab: move q and d and watch cos(q, d) and the live Python', check: lab },
      { say: 'Drag a wire from Your question to the Fetcher', build: 'Wire Input → Retriever (the query gets embedded too)', check: link('input', 'retr'), hint: 'input' },
      { say: 'Now wire the Memory shelf to the Fetcher', build: 'Wire Vector store → Retriever', check: link('vector', 'retr'), hint: 'vector' },
      { say: 'Press Run and watch the closest note get picked', build: 'Run it: the top cosine score wins', check: run },
    ],
  },
  'Matrix multiplication': {
    title: 'One tiny layer of a model',
    real: 'A linear layer: y = xW',
    goal: 'Inside the Word predictor, numbers flow through layers. Each layer multiplies every input number by a weight and adds them up. Stack thousands of these and you get a language model.',
    goalBuild: 'A dense layer computes y = xW + b. For a token vector x of size d and W of size d × k, each output is a dot product of x with one column of W.',
    start: [['input', 24, 120], ['llm', 264, 120], ['output', 504, 120]],
    lab: 'mat',
    sim: { input: '"cat" → x = [1, 2]', llm: 'x × W = [2.5, 0, 1]', output: 'passed to the next layer' },
    steps: [
      { say: 'Tap the glowing Word predictor: layers of multiply and add live inside it', build: 'Open the LLM block', check: open('llm'), hint: 'llm' },
      { say: 'Change a number in the lab under the block page and watch the outputs change', build: 'Use the lab: edit x or W and check y = xW', check: lab },
      { say: 'Wire Your question into the Word predictor', build: 'Wire Input → LLM', check: link('input', 'llm'), hint: 'input' },
      { say: 'Wire the Word predictor to the Answer', build: 'Wire LLM → Output', check: link('llm', 'output'), hint: 'llm' },
      { say: 'Press Run and follow the numbers through the layer', build: 'Run it and read each block output', check: run },
    ],
  },
  'Softmax: from scores to chances': {
    title: 'Turn scores into chances',
    real: 'Softmax over logits',
    goal: 'The Word predictor gives every possible next word a raw score. Softmax turns those scores into chances that add up to 100%, and the Creativity dial decides how sharp those chances are.',
    goalBuild: 'softmax(zᵢ) = e^(zᵢ/T) ÷ Σⱼ e^(zⱼ/T). The sampler applies it to the logits, then draws the next token.',
    start: [['input', 24, 120], ['llm', 240, 120], ['sampler', 456, 120], ['output', 672, 120]],
    pairs: [['input', 'llm']],
    lab: 'temp',
    sim: { llm: 'scores: 2.1, 1.3, 0.4', sampler: 'chances: 62%, 28%, 10%' },
    steps: [
      { say: 'Tap the glowing Creativity dial: its page shows the chances', build: 'Open the Temperature sampler', check: open('sampler'), hint: 'sampler' },
      { say: 'Play with the lab below and see the chances always add up to 100%', build: 'Use the lab: vary T and check the distribution still sums to 1', check: lab },
      { say: 'Wire Word predictor → Creativity dial → Answer', build: 'Wire LLM → Sampler → Output', check: all(link('llm', 'sampler'), link('sampler', 'output')), hint: 'llm' },
      { say: 'Press Run and see which word gets picked', build: 'Run it: one token is sampled from the distribution', check: run },
    ],
  },
  'Loss: how a model learns': {
    title: 'How wrong was the guess?',
    real: 'Cross entropy loss',
    goal: 'While learning, the Word predictor guesses the next word and is told the right one. Loss is a number for how surprised it was. Big surprise means a big correction.',
    goalBuild: 'Cross entropy for one token is −log p(correct). Training nudges the weights against the gradient of this loss.',
    start: [['input', 24, 120], ['llm', 264, 120], ['output', 504, 120]],
    lab: 'xent',
    sim: { input: '"The capital of France is"', llm: 'guess: Paris 80%', output: '"Paris" (right, loss 0.22, illustrative)' },
    steps: [
      { say: 'Tap the glowing Word predictor, the part that learns', build: 'Open the LLM block', check: open('llm'), hint: 'llm' },
      { say: 'Move the slider in the lab: how does the loss change as the guess gets more confident?', build: 'Use the lab: compare −log p at low and high p', check: lab },
      { say: 'Wire Your question → Word predictor → Answer', build: 'Wire Input → LLM → Output', check: all(link('input', 'llm'), link('llm', 'output')), hint: 'input' },
      { say: 'Press Run to see one guess and its loss', build: 'Run one forward pass', check: run },
    ],
  },
  'From neural networks to transformers': {
    title: 'The parts of a language model',
    real: 'Transformer inference pipeline',
    goal: 'A language model reads your words, runs them through many layers, and picks the next word one at a time. This scene lays out that journey from question to answer.',
    goalBuild: 'Prompt → tokenise → stacked transformer blocks (attention + MLP) → logits → sampling, repeated per token.',
    start: [['input', 24, 120], ['prompt', 240, 120], ['llm', 456, 120], ['sampler', 672, 120], ['output', 672, 312]],
    steps: [
      { say: 'Tap the glowing Word predictor: the stack of layers lives here', build: 'Open the LLM block', check: open('llm'), hint: 'llm' },
      { say: 'Wire Your question → Recipe card → Word predictor', build: 'Wire Input → Prompt template → LLM', check: all(link('input', 'prompt'), link('prompt', 'llm')), hint: 'input' },
      { say: 'Wire Word predictor → Creativity dial → Answer', build: 'Wire LLM → Sampler → Output', check: all(link('llm', 'sampler'), link('sampler', 'output')), hint: 'sampler' },
      { say: 'Press Run and watch the words travel through', build: 'Run it end to end', check: run },
    ],
  },
  'Tokens': {
    title: 'Words become pieces',
    real: 'Tokenisation',
    goal: 'Before the AI reads anything, your words are cut into small pieces called tokens. Cost and memory limits are counted in tokens, not words.',
    goalBuild: 'A BPE style tokeniser splits text into subword ids. Context limits and pricing are per token; roughly 4 characters per token in English.',
    start: [['input', 24, 120], ['llm', 264, 120], ['output', 504, 120]],
    lab: 'tok',
    sim: { input: '7 tokens: How| does| temper|ature| work|?', llm: 'read 7 tokens' },
    steps: [
      { say: 'Tap the glowing Your question block', build: 'Open the Input block and note its token count', check: open('input'), hint: 'input' },
      { say: 'Type something in the lab under the block page and watch it split into pieces', build: 'Use the lab: compare words and tokens', check: lab },
      { say: 'Wire Your question → Word predictor → Answer', build: 'Wire Input → LLM → Output', check: all(link('input', 'llm'), link('llm', 'output')), hint: 'llm' },
      { say: 'Press Run and see how many tokens were read', build: 'Run it', check: run },
    ],
  },
  'Attention': {
    title: 'Which words matter most?',
    real: 'Self attention',
    goal: 'When the AI reads a sentence, each word looks back at the others and decides which ones matter for it. That is attention.',
    goalBuild: 'Attention(Q, K, V) = softmax(QKᵀ ÷ √d) V. Every token scores every other token and mixes their values by those weights.',
    start: [['input', 24, 120], ['llm', 264, 120], ['output', 504, 120]],
    lab: 'attn',
    sim: { llm: '"it" looks at "cat" (0.71)' },
    steps: [
      { say: 'Tap the glowing Word predictor: attention happens inside it', build: 'Open the LLM block and read the attention formula', check: open('llm'), hint: 'llm' },
      { say: 'Tap a word in the lab under the block page to see what it pays attention to', build: 'Use the lab: inspect the attention weights for a token', check: lab },
      { say: 'Wire Your question → Word predictor → Answer', build: 'Wire Input → LLM → Output', check: all(link('input', 'llm'), link('llm', 'output')), hint: 'input' },
      { say: 'Press Run', build: 'Run it', check: run },
    ],
  },
  'Temperature, top p and top k': {
    title: 'Tune the creativity dial',
    real: 'Temperature tuning',
    goal: 'The same model can sound careful or playful. Turn the dial low for facts and high for ideas, and run it both ways.',
    goalBuild: 'Insert a temperature sampler after the LLM and compare outputs at low and high T. Same logits, different softmax sharpness.',
    start: [['input', 24, 120], ['llm', 240, 120], ['sampler', 456, 120], ['output', 672, 120]],
    pairs: [['input', 'llm']],
    steps: [
      { say: 'Wire Word predictor → Creativity dial → Answer', build: 'Wire LLM → Sampler → Output', check: all(link('llm', 'sampler'), link('sampler', 'output')), hint: 'sampler' },
      { say: 'Tap the Creativity dial, turn it to 0.3 or lower, then Run', build: 'Run with T ≤ 0.3', check: { type: 'run', maxT: 0.3 }, hint: 'sampler' },
      { say: 'Now turn it to 1.2 or higher and Run again', build: 'Run with T ≥ 1.2', check: { type: 'run', minT: 1.2 }, hint: 'sampler' },
    ],
  },
  'The context window as a budget': {
    title: 'Fit it in the window',
    real: 'Context window budget',
    goal: 'The AI can only read so much at once. Your notes and your question share that space, and facts buried in the middle are easiest to miss.',
    goalBuild: 'System prompt, retrieved context, history and the question all share one token budget. Recall dips for facts in the middle of long contexts.',
    start: [['docs', 24, 24], ['input', 24, 216], ['prompt', 264, 120], ['llm', 504, 120], ['output', 744, 120]],
    lab: 'lost',
    sim: { docs: '3,800 tokens of notes', prompt: '4,100 of 8,000 tokens used', output: '"Found it: the key fact was near the start." (illustrative)' },
    steps: [
      { say: 'Tap the glowing Recipe card: this is where everything gets packed in', build: 'Open the Prompt template', check: open('prompt'), hint: 'prompt' },
      { say: 'Move the key fact in the lab under the block page and watch when it gets missed', build: 'Use the lab: compare recall at the start, middle and end', check: lab },
      { say: 'Wire Your notes and Your question into the Recipe card', build: 'Wire Documents → Prompt and Input → Prompt', check: all(link('docs', 'prompt'), link('input', 'prompt')), hint: 'docs' },
      { say: 'Wire Recipe card → Word predictor → Answer, then Run', build: 'Wire Prompt → LLM → Output and run it', check: all(link('prompt', 'llm'), link('llm', 'output'), run), hint: 'llm' },
    ],
  },
}

/** Lessons that also teach on the canvas: hand written scenes, missions, and the home lesson of a key block. */
const EXTRA = new Set(['What makes something an agent', 'Chunking', 'Embeddings and vector databases'])
export const hasScene = (i: number) => {
  const t = LESSONS[i]?.t
  return !!t && (t in SCENES || EXTRA.has(t) || MISSIONS.some(m => m.lesson === t))
}

/** Kinds every scene can build a simple chain around. */
const BASIC = new Set<BlockKind>(['input', 'llm', 'output'])

/** Build the scene for lesson i: hand written, else from a matching mission, else a simple chain. */
export function sceneFor(i: number): Mission {
  const l = LESSONS[i]
  const base = { id: `lesson:${l.t}`, chapter: l.c, lesson: l.t }
  const hand = SCENES[l.t]
  if (hand) return { lab: l.d || undefined, ...base, ...hand }

  const b = BLOCKS[l.k]
  const meet: MissionStep = { say: `Tap the glowing ${b.name} to read what it does`, build: `Open the ${b.real} block`, check: open(l.k), hint: l.k }
  const intro = { goal: l.p, goalBuild: l.h }

  // A mission that teaches this lesson, or one that uses its block, makes a ready made scene.
  const m = MISSIONS.find(x => x.lesson === l.t) ?? (BASIC.has(l.k) ? undefined : MISSIONS.find(x => x.start.some(s => s[0] === l.k)))
  if (m) return { ...m, ...base, ...intro, title: l.t, real: l.t, lab: l.d || undefined, steps: [meet, ...m.steps] }

  // Otherwise a short question → model → answer chain with the lesson's block in it.
  const chain: BlockKind[] = BASIC.has(l.k) ? ['input', 'llm', 'output'] : b.hasIn ? ['input', l.k, 'llm', 'output'] : [l.k, 'llm', 'output']
  const name = (k: BlockKind) => BLOCKS[k].name
  const real = (k: BlockKind) => BLOCKS[k].real
  const wires: MissionStep[] = chain.slice(1).map((k, j) => ({
    say: `Drag a wire from ${name(chain[j])} to ${name(k)}`,
    build: `Wire ${real(chain[j])} → ${real(k)}`,
    check: link(chain[j], k),
    hint: chain[j],
  }))
  return {
    ...base, ...intro, title: l.t, real: l.t, lab: l.d || undefined,
    start: chain.map((k, j) => [k, 24 + j * 216, 120] as [BlockKind, number, number]),
    steps: [meet, ...wires, { say: 'Press Run and watch it flow', build: 'Run it', check: run }],
  }
}

/** The first visit tour: three moves that teach the whole canvas. */
export const TOUR: Mission = {
  id: 'tour',
  chapter: 'Start here',
  lesson: '',
  title: 'Your first build in 4 moves',
  real: 'Canvas basics',
  goal: 'This is your canvas. Blocks are the parts of an AI system, and wires show how information flows between them. Follow the steps and you will have a working build in under a minute.',
  goalBuild: 'Blocks are components, edges are data flow. Run simulates the graph level by level; outputs are illustrative.',
  start: [['input', 24, 120], ['llm', 264, 120], ['output', 504, 120]],
  sim: { input: '"What is an AI agent?"', llm: 'thinking…', output: '"An AI that plans, uses tools and checks its work." (illustrative)' },
  steps: [
    { say: 'Tap any block. Its page opens in the Notebook with a plain explanation', build: 'Select a block to open its notebook page', check: open(), hint: 'llm' },
    { say: 'Drag from the dot on the right of Your question to the dot on the left of Word predictor', build: 'Wire Input → LLM', check: link('input', 'llm'), hint: 'input' },
    { say: 'Now join Word predictor to Answer the same way', build: 'Wire LLM → Output', check: link('llm', 'output'), hint: 'llm' },
    { say: 'Press Run and watch your question travel along the wires', build: 'Run the graph', check: run },
  ],
}
