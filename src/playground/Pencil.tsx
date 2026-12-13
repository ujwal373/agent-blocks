import { useEffect, useRef, useState } from 'react'
import type { BlockKind } from '../data/blocks'
import { BLOCKS, GROUP_COLOUR, PALETTE } from '../data/blocks'
import type { Mode } from './mode'

/** How long the pointer rests on a block before its card shows, so it does not flicker while moving. */
const DELAY = 350

interface Tip { k: BlockKind; x: number; y: number }

/**
 * The Pencil case: every block, grouped. Hovering over a block (or reaching it with Tab)
 * shows a small card that says what the block does once it is on the canvas.
 */
export function Pencil({ mode, onAdd }: { mode: Mode; onAdd: (k: BlockKind) => void }) {
    const [tip, setTip] = useState<Tip | null>(null)
    const timer = useRef<ReturnType<typeof setTimeout>>()
    useEffect(() => () => clearTimeout(timer.current), [])

    const show = (k: BlockKind, el: HTMLElement, now = false) => {
        clearTimeout(timer.current)
        const place = () => {
            const r = el.getBoundingClientRect()
            // Beside the palette on wide screens, under the block on narrow ones.
            const wide = window.innerWidth > 700
            const x = wide ? Math.min(r.right + 10, window.innerWidth - 290) : Math.max(8, Math.min(r.left, window.innerWidth - 290))
            const y = wide ? Math.min(r.top, window.innerHeight - 170) : r.bottom + 6
            setTip({ k, x, y })
        }
        if (now) place(); else timer.current = setTimeout(place, DELAY)
    }
    const hide = () => { clearTimeout(timer.current); setTip(null) }
    // The card is fixed on screen, so it goes away when the page scrolls under it.
    useEffect(() => {
        if (!tip) return
        const off = () => setTip(null)
        window.addEventListener('scroll', off, { passive: true })
        return () => window.removeEventListener('scroll', off)
    }, [tip])

    const b = tip && BLOCKS[tip.k]
    return (
        <aside className="pal" onScroll={hide}>
            <h2>Pencil case</h2>
            {PALETTE.map(([grp, ks]) => (
                <div key={grp} style={{ display: 'contents' }}>
                    <div className="group">{grp}</div>
                    {ks.map(k => (
                        <button
                            key={k} className="pb"
                            aria-describedby={tip?.k === k ? 'pb-tip' : undefined}
                            onClick={() => { hide(); onAdd(k) }}
                            onMouseEnter={e => show(k, e.currentTarget)} onMouseLeave={hide}
                            onFocus={e => { if (e.currentTarget.matches(':focus-visible')) show(k, e.currentTarget, true) }} onBlur={hide}
                            onKeyDown={e => { if (e.key === 'Escape') hide() }}
                        >
                            <i style={{ background: GROUP_COLOUR[BLOCKS[k].g] }} />{mode === 'build' ? BLOCKS[k].real : BLOCKS[k].name}
                        </button>
                    ))}
                </div>
            ))}
            {tip && b && <div id="pb-tip" role="tooltip" className="pb-tip" style={{ left: tip.x, top: tip.y }}>
                <b><i style={{ background: GROUP_COLOUR[b.g] }} />{mode === 'build' ? b.real : b.name}</b>
                {mode === 'explore' && b.real !== b.name && <span className="pb-real">Real name: {b.real}</span>}
                <p>{mode === 'build' ? b.bld : b.exp}</p>
                <span className="pb-how">Click to add it to the canvas, then wire it up.</span>
            </div>}
        </aside>
    )
}
