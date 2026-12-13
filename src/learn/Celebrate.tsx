import { useEffect, useMemo } from 'react'

export interface Party {
    /** what to say, for example "Lesson done: Tokens" */
    text: string
    /** a whole chapter is finished: more confetti, longer on screen */
    big: boolean
    /** changes every time, so the same message can celebrate twice */
    n: number
}

const COLOURS = ['var(--yel)', 'var(--mint)', 'var(--pink)', 'var(--sky)', 'var(--red)']

/**
 * A short celebration when a lesson or a chapter is finished: a toast and a burst of paper confetti.
 * No library. With reduced motion only the toast shows. Clicks pass straight through it.
 */
export function Celebrate({ party, onDone }: { party: Party | null; onDone: () => void }) {
    useEffect(() => {
        if (!party) return
        const t = setTimeout(onDone, party.big ? 4200 : 2800)
        return () => clearTimeout(t)
    }, [party?.n]) // eslint-disable-line react-hooks/exhaustive-deps

    // Random pieces are worked out once per celebration, not on every render.
    const pieces = useMemo(() => !party ? [] : Array.from({ length: party.big ? 90 : 36 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * (party.big ? 0.9 : 0.4),
        dur: 1.6 + Math.random() * 1.2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 480),
        drift: (Math.random() - 0.5) * 160,
        w: 6 + Math.random() * 6,
        colour: COLOURS[i % COLOURS.length],
    })), [party?.n]) // eslint-disable-line react-hooks/exhaustive-deps

    if (!party) return null
    return (
        <div className={'party' + (party.big ? ' big' : '')} aria-hidden="false">
            <div className="party-toast" role="status" aria-live="polite">
                <span aria-hidden="true">{party.big ? '🎉' : '✓'}</span> {party.text}
            </div>
            <div className="party-paper" aria-hidden="true">
                {pieces.map((p, i) => <i key={i} style={{
                    left: `${p.left}%`, width: p.w, height: p.w * 0.45, background: p.colour,
                    animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
                    ['--spin' as string]: `${p.spin}deg`, ['--drift' as string]: `${p.drift}px`,
                }} />)}
            </div>
        </div>
    )
}
