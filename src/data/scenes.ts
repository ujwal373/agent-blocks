import { BLOCKS } from './blocks'
import type { BlockKind } from './blocks'
import { LESSONS } from './lessons'
import { MISSIONS } from './missions'
import type { Check, Mission, MissionStep } from './missions'
import type { MathTest } from '../playground/mathflow'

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
const edited = (k: BlockKind): Check => ({ type: 'edited', k })
const math = (k: BlockKind, test: MathTest, o: { min?: number; max?: number; i?: number } = {}): Check => ({ type: 'math', k, test, ...o })

/** Hand written scenes, keyed by lesson title. */
const SCENES: Record<string, Omit<Mission, 'id' | 'chapter' | 'lesson'>> = {
  'Vectors and similarity': {
    title: 'Turn words into arrows',
    real: 'Vectors and cosine similarity',
    goal: 'Computers compare meaning by turning words into arrows of numbers. Arrows that point the same way mean similar things. These two Arrows are live: drag them and the numbers change.',
    goalBuild: 'Each Vector block holds v = [x, y]. Wire vector a into vector b and b shows cos(a, b) = (a · b) ÷ (‖a‖ ‖b‖), the score an embedding retriever ranks by.',
    start: [['mvec', 24, 48, { v: [2, 1], name: 'refund' }], ['mvec', 336, 48, { v: [-1, 2], name: 'money back' }]],
    steps: [
      { say: 'Tap the glowing Arrow to read what it does', build: 'Open a Vector block', check: open('mvec'), hint: 'mvec' },
      { say: 'Drag the tip of either arrow and watch its numbers change', build: 'Move a vector: drag the tip or type x and y', check: edited('mvec'), hint: 'mvec' },
      { say: 'Drag a wire from refund to money back to compare them', build: 'Wire Vector → Vector to get cos(a, b)', check: link('mvec', 'mvec'), hint: 'mvec' },
      { say: 'Same meaning should point the same way. Drag money back until Similarity is above 0.9', build: 'Rotate b until cos(a, b) > 0.9', check: math('mvec', 'cos', { min: 0.9 }), hint: 'mvec' },
      { say: 'Now make them opposite: Similarity below −0.8', build: 'Point b away from a: cos(a, b) < −0.8', check: math('mvec', 'cos', { max: -0.8 }), hint: 'mvec' },
    ],
  },
  'Matrix multiplication': {
    title: 'Build one tiny layer',
    real: 'A linear layer: y = xW',
    goal: 'Inside every language model, numbers flow through layers. Each layer mixes the numbers coming in with its own weights to make new numbers. Here the word cat goes in and the Mixer gives a score to three possible next words.',
    goalBuild: 'x = [1, 2] is a 2D token vector. W is 2 × 3. Each output yⱼ = x · W[:, j]. Real layers are the same with d in the thousands.',
    start: [['mvec', 24, 72, { v: [1, 2], name: 'cat' }], ['matmul', 336, 48]],
    steps: [
      { say: 'Tap the glowing Mixer to read what it does', build: 'Open the Matrix multiply block', check: open('matmul'), hint: 'matmul' },
      { say: 'Wire the cat Arrow into the Mixer', build: 'Wire Vector → Matrix multiply', check: link('mvec', 'matmul'), hint: 'mvec' },
      { say: 'Change any weight in the Mixer and watch the scores change. Point at a score to see the sum', build: 'Edit a weight in W and check yⱼ = Σ xᵢ Wᵢⱼ', check: edited('matmul'), hint: 'matmul' },
      { say: 'Make dog the highest score. Tip: raise the numbers in the dog column', build: 'Make argmax(y) = dog', check: math('matmul', 'top', { i: 1 }), hint: 'matmul' },
      { say: 'Press Run and read the scores on the Mixer', build: 'Run it', check: run },
    ],
  },
  'Softmax: from scores to chances': {
    title: 'Turn scores into chances',
    real: 'Softmax over logits',
    goal: 'The Mixer gives every word a raw score. The Chance maker turns scores into chances that always add up to 100%, and its slider decides how sure the winner is.',
    goalBuild: 'softmax(zᵢ) = e^(zᵢ/T) ÷ Σⱼ e^(zⱼ/T). Same order as the logits; T sets how peaked the distribution is.',
    start: [['mvec', 24, 72, { v: [1, 2], name: 'cat' }], ['matmul', 288, 48], ['softmax', 600, 48]],
    pairs: [['mvec', 'matmul']],
    steps: [
      { say: 'Wire the Mixer into the glowing Chance maker', build: 'Wire Matrix multiply → Softmax', check: link('matmul', 'softmax'), hint: 'matmul' },
      { say: 'Tap the Chance maker to read what it does', build: 'Open the Softmax block', check: open('softmax'), hint: 'softmax' },
      { say: 'Slide Sureness left until the top word has more than 95%', build: 'Lower T until max p > 0.95', check: math('softmax', 'peak', { min: 0.95 }), hint: 'softmax' },
      { say: 'Now slide right until no word has more than 50%', build: 'Raise T until max p < 0.5', check: math('softmax', 'peak', { max: 0.5 }), hint: 'softmax' },
      { say: 'Press Run and read the chances', build: 'Run it', check: run },
    ],
  },
  'Loss: how a model learns': {
    title: 'Teach the layer yourself',
    real: 'Cross entropy and one gradient step',
    goal: 'The right next word is dog, but the model bets on cat. The Surprise meter measures how wrong that is. Each time you press Learn, the Mixer weights shift a little so dog becomes more likely. That is training.',
    goalBuild: 'L = −log p(dog). Learn applies W ← W − η xᵀ(p − y) ÷ T with η = 0.15. Watch W change in the Mixer and L fall.',
    start: [['mvec', 24, 72, { v: [1, 2], name: 'cat' }], ['matmul', 264, 48], ['softmax', 576, 48], ['loss', 576, 336]],
    pairs: [['mvec', 'matmul'], ['matmul', 'softmax']],
    steps: [
      { say: 'Wire the Chance maker into the glowing Surprise meter', build: 'Wire Softmax → Loss', check: link('softmax', 'loss'), hint: 'softmax' },
      { say: 'Tap the Surprise meter to read what it does', build: 'Open the Loss block', check: open('loss'), hint: 'loss' },
      { say: 'Press Learn one step a few times until the loss is under 0.3. Watch the Mixer weights move', build: 'Take gradient steps until L < 0.3', check: math('loss', 'loss', { max: 0.3 }), hint: 'loss' },
      { say: 'Change the right answer to car and teach it again until car wins', build: 'Set target = car and train until argmax p = car', check: math('softmax', 'top', { i: 2 }), hint: 'loss' },
      { say: 'Press Run to see the final guess and its loss', build: 'Run one forward pass', check: run },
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
