import { useEffect, useState } from 'react'

const KEY = 'agentblocks-missions-v1'

/** Finished missions, kept per browser. Keyed by mission id so reordering missions keeps ticks. */
export function useMissionProgress() {
    const [done, setDone] = useState<Set<string>>(() => {
        try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return new Set() }
    })
    useEffect(() => {
        try { localStorage.setItem(KEY, JSON.stringify([...done])) } catch { /* storage unavailable */ }
    }, [done])
    const finish = (id: string) => setDone(prev => prev.has(id) ? prev : new Set(prev).add(id))
    return { done, finish }
}
