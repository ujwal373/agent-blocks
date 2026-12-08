import { useEffect, useState } from 'react'
import { LearnView } from './learn/LearnView'
import { Playground } from './playground/Playground'
import { ModeContext } from './playground/mode'
import type { Mode } from './playground/mode'
import { useProgress } from './state/progress'
import { Welcome, firstVisit } from './intro/Welcome'

type View = 'learn' | 'play'

export default function App() {
  const [view, setView] = useState<View>(location.hash === '#playground' ? 'play' : 'learn')
  const [mode, setMode] = useState<Mode>('explore')
  const [cur, setCur] = useState(0)
  const [focus, setFocus] = useState<{ lesson: number; nonce: number } | null>(null)
  const { done, toggle } = useProgress()
  const [welcome, setWelcome] = useState(firstVisit)

  useEffect(() => { try { history.replaceState(null, '', view === 'learn' ? '#learn' : '#playground') } catch { /* sandboxed */ } }, [view])

  const tryLesson = (i: number) => { setFocus({ lesson: i, nonce: Date.now() }); setView('play') }
  const openLesson = (i: number) => { setCur(i); setView('learn') }

  return (
    <ModeContext.Provider value={mode}>
      {/* The header is navigation only; canvas tools live in the Playground's own toolbar. */}
      <header className="top">
        <div>
          <h1><span>AgentBlocks</span></h1>
          <p className="sub">Learn how AI agents work, then snap the pieces together like Lego.</p>
        </div>
        <nav className="tools" aria-label="Main">
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === 'learn'} onClick={() => setView('learn')}>Learn</button>
            <button aria-pressed={view === 'play'} onClick={() => setView('play')}>Playground</button>
          </div>
          <button onClick={() => setWelcome(true)} title="What AgentBlocks is and who built it">About</button>
        </nav>
      </header>
      {/* Both views stay mounted so the canvas keeps its blocks while you read a lesson. */}
      <div hidden={view !== 'learn'}><LearnView cur={cur} setCur={setCur} done={done} toggleDone={toggle} onTry={tryLesson} /></div>
      <div hidden={view !== 'play'}><Playground visible={view === 'play'} focus={focus} onLesson={openLesson} mode={mode} setMode={setMode} /></div>
      <Welcome open={welcome} onClose={() => setWelcome(false)} onLearn={() => setView('learn')} onPlay={() => setView('play')} />
    </ModeContext.Provider>
  )
}
