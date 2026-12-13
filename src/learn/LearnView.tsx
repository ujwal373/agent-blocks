import { Fragment, useRef, useState } from 'react'
import { CHAPTERS, LESSONS } from '../data/lessons'
import { hasScene } from '../data/scenes'
import { Lab, LAB_TITLES } from './labs/Labs'

interface Props {
  cur: number
  setCur: (i: number) => void
  done: Set<string>
  toggleDone: (id: string) => void
  onTry: (i: number) => void
  /** the learner did what the lesson asks: tick it off (quietly when they simply moved on) */
  onLessonDone: (i: number, quiet?: boolean) => void
}

/** How many touches on a lab count as really playing with it. */
const PLAYED = 3

export function LearnView({ cur, setCur, done, toggleDone, onTry, onLessonDone }: Props) {
  const x = LESSONS[cur]
  // Touches on this lesson's lab are counted in a ref, so typing in a lab never waits on a re-render;
  // state changes once, when the count reaches PLAYED. Lessons with canvas practice finish on the canvas.
  const touches = useRef({ lesson: -1, n: 0 })
  const [playedLesson, setPlayedLesson] = useState(-1)
  const played = playedLesson === cur
  const scene = hasScene(cur)
  const isDone = done.has(x.t)
  const onPlay = () => {
    const t = touches.current
    if (t.lesson !== cur) { t.lesson = cur; t.n = 0 }
    t.n += 1
    if (t.n !== PLAYED) return
    setPlayedLesson(cur)
    if (!scene) onLessonDone(cur)
  }

  // Going on to the next lesson means this one was read: tick it off.
  const goNext = () => { onLessonDone(cur, true); setCur(cur + 1) }
  const steps: [string, boolean][] = [['Read', played || isDone], ['Play with the lab', played || isDone], ...(scene ? [['Practise on the canvas', isDone] as [string, boolean]] : [])]
  const chapters = [...new Set(LESSONS.map(l => l.c))]
  return (
    <section className="learn">
      <nav className="path" aria-label="Learning path">
        <h2>Learning path</h2>
        <div className="meter"><i style={{ width: `${done.size / LESSONS.length * 100}%` }} /></div>
        <span className="hint">{done.size} of {LESSONS.length} lessons done</span>
        {chapters.map(ch => (
          <Fragment key={ch}>
            <div><span className="ch" style={{ background: CHAPTERS[ch] }}>{ch}</span></div>
            <div className="stops">
              {LESSONS.map((l, i) => l.c !== ch ? null : (
                <button key={l.t} className={`stop${i === cur ? ' cur' : ''}${done.has(l.t) ? ' done' : ''}`} onClick={() => setCur(i)}>
                  <b>{done.has(l.t) ? '✓' : i + 1}</b>{l.t}
                </button>
              ))}
            </div>
          </Fragment>
        ))}
      </nav>

      <article className="lesson" key={cur}>
        <span className="crumb">{x.c}, lesson {cur + 1} of {LESSONS.length}</span>
        <h2>{x.t}</h2>
        {x.d && <ol className="lsteps" aria-label="Your steps in this lesson">
          {steps.map(([t, ok], i) => <li key={t} className={ok ? 'ok' : ''}><b aria-hidden="true">{ok ? '✓' : i + 1}</b>{t}{ok && <span className="sr-only"> (done)</span>}</li>)}
        </ol>}
        <div className="two">
          <div className="box"><h4 style={{ background: 'var(--yel)' }}>In plain words</h4><p>{x.p}</p></div>
          <div className="box"><h4 style={{ background: 'var(--sky)' }}>Under the hood</h4><p>{x.h}</p></div>
        </div>
        {x.f && <><p className="label">The formula</p><pre>{x.f}</pre></>}
        {x.code && <><p className="label">In code</p><pre>{x.code}</pre></>}
        {x.d && <div className="lab" onPointerDownCapture={onPlay} onKeyDownCapture={e => { if (e.key !== 'Tab') onPlay() }}>
          <h4>{LAB_TITLES[x.d]}</h4><Lab id={x.d} />
        </div>}
        {/* The natural next step appears once the learner has played with the lab. */}
        {played && !isDone && scene && <div className="nextstep">
          <p><b>Nice, you've got the idea.</b> Now practise it on the canvas. Finish the steps there and this lesson ticks itself off.</p>
          <button className="go" onClick={() => onTry(cur)}>Practise on the canvas →</button>
        </div>}
        {isDone && <div className="nextstep ok">
          <p><b>Lesson done.</b> {cur < LESSONS.length - 1 ? `Up next: ${LESSONS[cur + 1].t}.` : 'That was the last lesson. Well done!'}</p>
          {cur < LESSONS.length - 1 && <button className="go" onClick={goNext}>Next lesson →</button>}
        </div>}
        <div className="warn"><b>What breaks:</b> {x.b}</div>
        <div className="navrow">
          <div>
            <button disabled={cur === 0} onClick={() => setCur(cur - 1)}>← Back</button>
            <button disabled={cur === LESSONS.length - 1} onClick={goNext}>Next →</button>
          </div>
          <div>
            <button onClick={() => toggleDone(x.t)}>{done.has(x.t) ? '✓ Done' : 'Mark as done'}</button>
            {scene && <button className="go" onClick={() => onTry(cur)}>Try it on the canvas</button>}
          </div>
        </div>
      </article>
    </section>
  )
}
