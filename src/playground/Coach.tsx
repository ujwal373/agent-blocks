import { useState } from 'react'
import type { Mission } from '../data/missions'
import { MISSIONS } from '../data/missions'
import { needsRun } from './graph'
import { useMode } from './mode'

/** Which guide the canvas is following. */
export type Guide =
  | { t: 'scene'; lesson: number }
  | { t: 'mission'; i: number }
  | { t: 'tour' }
  | { t: 'free' }

/** True when mission i is open: the first one always, later ones once the previous is finished. */
export const unlocked = (i: number, done: Set<string>) => i === 0 || done.has(MISSIONS[i - 1].id)

interface Props {
  guide: Guide
  g: Mission | null
  ok: boolean[]
  done: Set<string>
  lessonCount: number
  onRun: () => void
  onRestart: () => void
  onLesson: (i: number) => void
  onGuide: (g: Guide) => void
}

/**
 * The coach: tells the learner what they are looking at, shows one step at a time with live ticks,
 * offers the right next move when they finish.
 */
export function Coach({ guide, g, ok, done, lessonCount, onRun, onRestart, onLesson, onGuide }: Props) {
  const build = useMode() === 'build'
  const [open, setOpen] = useState(true)

  if (!g) return (
    <section className="coach" aria-label="Coach">
      <p className="coach-kicker">Free build</p>
      <h2>Build anything you like</h2>
      <p>Pick blocks from the pencil case on the left and wire them together. Want a guide? Open a lesson and press Try it on the canvas, or start one below.</p>
      <div className="row">
        <button onClick={() => onGuide({ t: 'mission', i: firstOpen(done) })}>Start a mission</button>
        <button onClick={() => onGuide({ t: 'tour' })}>Take the tour</button>
      </div>
    </section>
  )

  const cur = ok.findIndex(x => !x)
  const complete = cur < 0
  const count = ok.filter(Boolean).length
  const kicker = guide.t === 'scene' ? `Lesson ${guide.lesson + 1}, ${g.chapter}`
    : guide.t === 'mission' ? `Mission ${guide.i + 1} of ${MISSIONS.length}, ${g.chapter}`
      : 'Quick tour'
  const nextLocked = guide.t === 'mission' && guide.i < MISSIONS.length - 1 && !unlocked(guide.i + 1, done)

  return (
    <section className="coach" aria-label="Coach">
      <button className="coach-fold" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className="coach-kicker">{kicker}</span>
        <span className="coach-title">{build ? g.real : g.title}</span>
        <span className="coach-count">{count} of {ok.length} steps done {open ? '▾' : '▸'}</span>
      </button>
      <div className="coach-bar" aria-hidden="true">{ok.map((x, i) => <i key={i} className={x ? 'ok' : i === cur ? 'now' : ''} />)}</div>
      {open && <>
        {/* The intro shows until the first step is done, then folds away to keep the next step in view. */}
        <details className="coach-what" open={count === 0} key={count === 0 ? 'fresh' : 'started'}>
          <summary>{build ? 'What this shows' : "What you're looking at"}</summary>
          <p>{build ? g.goalBuild : g.goal}</p>
        </details>

        {!complete && <div className="coach-now">
          <span className="tick" aria-hidden="true">{cur + 1}</span>
          <div>
            <p className="now-tag">Do this now</p>
            <p>{build ? g.steps[cur].build : g.steps[cur].say}</p>
            {needsRun(g.steps[cur].check) && <button className="run" onClick={onRun}>▶ Run</button>}
          </div>
        </div>}
        <p className="sr-only" aria-live="polite">{complete ? 'All steps done.' : `Step ${cur + 1}: ${build ? g.steps[cur].build : g.steps[cur].say}`}</p>

        {complete && <div className="coach-done">
          <p><b>Nice work, you've got it.</b> {guide.t === 'scene' ? 'Read the next lesson, then try it here too.' : guide.t === 'tour' ? 'That is the whole canvas: blocks, wires and Run.' : guide.t === 'mission' && guide.i < MISSIONS.length - 1 ? 'The next mission is open.' : 'Every mission complete. Now try your own design.'}</p>
          <div className="row">
            {guide.t === 'scene' && <>
              <button onClick={() => onLesson(guide.lesson)}>← Back to the lesson</button>
              {guide.lesson < lessonCount - 1 && <button className="go" onClick={() => onLesson(guide.lesson + 1)}>Next lesson →</button>}
            </>}
            {guide.t === 'tour' && <>
              <button className="go" onClick={() => onLesson(0)}>Start lesson 1 →</button>
              <button onClick={() => onGuide({ t: 'mission', i: firstOpen(done) })}>Try a mission</button>
            </>}
            {guide.t === 'mission' && guide.i < MISSIONS.length - 1 && <button className="go" onClick={() => onGuide({ t: 'mission', i: guide.i + 1 })}>Next mission →</button>}
            {guide.t === 'mission' && guide.i === MISSIONS.length - 1 && <button className="go" onClick={() => onGuide({ t: 'free' })}>Build freely →</button>}
            {!(guide.t === 'mission' && guide.i === MISSIONS.length - 1) && <button title="Leave this guide and build your own canvas" onClick={() => onGuide({ t: 'free' })}>Build freely</button>}
          </div>
        </div>}

        <details className="coach-all">
          <summary>All steps</summary>
          <ol className="coach-steps">
            {g.steps.map((s, i) => (
              <li key={i} className={ok[i] ? 'ok' : i === cur ? 'now' : ''} aria-current={i === cur ? 'step' : undefined}>
                <span className="tick" aria-hidden="true">{ok[i] ? '✓' : i + 1}</span>
                <span>{build ? s.build : s.say}</span>
              </li>
            ))}
          </ol>
        </details>

        <div className="row">
          <button onClick={onRestart}>Start again</button>
          {guide.t === 'mission' && g.lesson && <button onClick={() => onLesson(-1)}>Open the lesson</button>}{/* -1: the mission's own lesson */}
          {guide.t === 'scene' && !complete && <button onClick={() => onLesson(guide.lesson)}>Read the lesson</button>}
          {!complete && <button title="Leave this guide and build your own canvas" onClick={() => onGuide({ t: 'free' })}>Build freely</button>}
        </div>
        {guide.t === 'mission' && <div className="row coach-nav">
          <button disabled={guide.i === 0} onClick={() => onGuide({ t: 'mission', i: guide.i - 1 })} aria-label="Previous mission">‹</button>
          <span>{guide.i + 1} of {MISSIONS.length}</span>
          <button disabled={guide.i === MISSIONS.length - 1 || nextLocked} onClick={() => onGuide({ t: 'mission', i: guide.i + 1 })} aria-label="Next mission">›</button>
        </div>}
        {nextLocked && <p className="hint">Finish this mission to unlock the next one.</p>}
      </>}
    </section>
  )
}

/** The first unfinished mission, or the last one if all are done. */
export function firstOpen(done: Set<string>) {
  const i = MISSIONS.findIndex(m => !done.has(m.id))
  return i < 0 ? MISSIONS.length - 1 : i
}
