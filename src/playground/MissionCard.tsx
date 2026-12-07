import { useState } from 'react'
import { MISSIONS } from '../data/missions'
import { useMode } from './mode'

interface Props {
    index: number
    setIndex: (i: number) => void
    ok: boolean[]
    done: Set<string>
    onLoad: () => void
    onLesson: () => void
}

/** True when mission i is open: the first one always, later ones once the previous is finished. */
export const unlocked = (i: number, done: Set<string>) => i === 0 || done.has(MISSIONS[i - 1].id)

/** The pinned sticky note on the canvas: current mission, its steps and live ticks. */
export function MissionCard({ index, setIndex, ok, done, onLoad, onLesson }: Props) {
    const [open, setOpen] = useState(true)
    const build = useMode() === 'build'
    const m = MISSIONS[index]
    const count = ok.filter(Boolean).length
    const complete = count === m.steps.length
    const nextLocked = index < MISSIONS.length - 1 && !unlocked(index + 1, done)
    return (
        <div className="mission">
            <button className="fold" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                Mission {index + 1}: {build ? m.real : m.title} ({count}/{m.steps.length}) {open ? '▾' : '▸'}
            </button>
            {open && <>
                <p className="goal">{build ? m.goalBuild : m.goal}</p>
                <ul>{m.steps.map((s, i) => <li key={i} className={ok[i] ? 'ok' : ''}>{ok[i] ? '☑' : '☐'} {build ? s.build : s.say}</li>)}</ul>
                {complete && <p className="done">{index < MISSIONS.length - 1 ? 'Mission complete. The next one is open.' : 'Every mission complete. Nice work.'}</p>}
                <div className="row">
                    <button onClick={onLoad}>Load starter blocks</button>
                    <button onClick={onLesson}>Open the lesson</button>
                </div>
                <div className="row nav">
                    <button disabled={index === 0} onClick={() => setIndex(index - 1)} aria-label="Previous mission">‹</button>
                    <span>{m.chapter}, {index + 1} of {MISSIONS.length}</span>
                    <button disabled={index === MISSIONS.length - 1 || nextLocked} onClick={() => setIndex(index + 1)} aria-label="Next mission">›</button>
                </div>
                {nextLocked && <p className="lock">Finish this mission to unlock the next one.</p>}
            </>}
        </div>
    )
}
