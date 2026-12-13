import { useEffect, useState } from 'react'

const KEY = 'agentblocks-progress-v1'

/** Lesson completion, kept per browser. Keyed by lesson title so reordering lessons keeps ticks. */
export function useProgress() {
  const [done, setDone] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return new Set() }
  })
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify([...done])) } catch { /* storage unavailable */ }
  }, [done])
  const toggle = (id: string) => setDone(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n
  })
  /** Mark a lesson done without ever un-marking it (used when the learner finishes the practice). */
  const complete = (id: string) => setDone(prev => prev.has(id) ? prev : new Set(prev).add(id))
  return { done, toggle, complete }
}
