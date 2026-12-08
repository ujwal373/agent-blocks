import { Fragment } from 'react'
import { CHAPTERS, LESSONS } from '../data/lessons'
import { hasScene } from '../data/scenes'
import { Lab, LAB_TITLES } from './labs/Labs'

interface Props {
  cur: number
  setCur: (i: number) => void
  done: Set<string>
  toggleDone: (id: string) => void
  onTry: (i: number) => void
}

export function LearnView({ cur, setCur, done, toggleDone, onTry }: Props) {
  const x = LESSONS[cur]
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
        <div className="two">
          <div className="box"><h4 style={{ background: 'var(--yel)' }}>In plain words</h4><p>{x.p}</p></div>
          <div className="box"><h4 style={{ background: 'var(--sky)' }}>Under the hood</h4><p>{x.h}</p></div>
        </div>
        {x.f && <><p className="label">The formula</p><pre>{x.f}</pre></>}
        {x.code && <><p className="label">In code</p><pre>{x.code}</pre></>}
        {x.d && <div className="lab"><h4>{LAB_TITLES[x.d]}</h4><Lab id={x.d} /></div>}
        <div className="warn"><b>What breaks:</b> {x.b}</div>
        <div className="navrow">
          <div>
            <button disabled={cur === 0} onClick={() => setCur(cur - 1)}>← Back</button>
            <button disabled={cur === LESSONS.length - 1} onClick={() => setCur(cur + 1)}>Next →</button>
          </div>
          <div>
            <button onClick={() => toggleDone(x.t)}>{done.has(x.t) ? '✓ Done' : 'Mark as done'}</button>
            {hasScene(cur) && <button className="go" onClick={() => onTry(cur)}>Try it on the canvas</button>}
          </div>
        </div>
      </article>
    </section>
  )
}
