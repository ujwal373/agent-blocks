/** Toy next-word logits used by the temperature demos. */
export const WORDS: [string, number][] = [
  ['random', 2.6], ['creative', 2.1], ['focused', 1.4], ['spicy', 0.3], ['purple', -0.8],
]

export function softmax(logits: number[], T = 1): number[] {
  const m = Math.max(...logits)
  const z = logits.map(l => Math.exp((l - m) / T))
  const s = z.reduce((a, b) => a + b, 0)
  return z.map(v => v / s)
}

export function sampleWord(T: number): string {
  const p = softmax(WORDS.map(w => w[1]), T)
  let r = Math.random(), i = 0
  while (i < p.length - 1 && (r -= p[i]) > 0) i++
  return WORDS[i][0]
}

export const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)
export const cosine = (a: number[], b: number[]) => dot(a, b) / (Math.hypot(...a) * Math.hypot(...b))

/** Toy 3D "embeddings" for the similarity demos. */
export const NOTES: [string, number[]][] = [
  ['Temperature changes randomness', [0.9, 0.3, 0.1]],
  ['Vector stores keep embeddings', [0.2, 0.9, 0.3]],
  ['Cricket rules for beginners', [0.1, 0.1, 0.95]],
]
export const QUERIES: [string, number[]][] = [
  ['How does temperature work?', [0.85, 0.4, 0.15]],
  ['Where are embeddings stored?', [0.25, 0.95, 0.2]],
  ['Explain an LBW decision', [0.1, 0.15, 0.9]],
]
