import { useEffect, useRef, useState } from 'react'
import type { BlockKind } from './data/blocks'
import { LESSONS } from './data/lessons'
import { Welcome, firstVisit } from './intro/Welcome'
import { LearnView } from './learn/LearnView'
import type { PlaygroundHandle } from './playground/Playground'
import { Playground } from './playground/Playground'
import type { Mode } from './playground/mode'
import { ModeContext } from './playground/mode'
import { useProgress } from './state/progress'

type View = 'learn' | 'play'

export default function App() {
  const [view, setView] = useState<View>(location.hash === '#playground' ? 'play' : 'learn')
  const [mode, setMode] = useState<Mode>('explore')
  const [cur, setCur] = useState(0)
  const [focus, setFocus] = useState<{ kind: BlockKind; nonce: number } | null>(null)
  const { done, toggle } = useProgress()
  const pg = useRef<PlaygroundHandle | null>(null)
  const [welcome, setWelcome] = useState(firstVisit)

  useEffect(() => { try { history.replaceState(null, '', view === 'learn' ? '#learn' : '#playground') } catch { /* sandboxed */ } }, [view])

  const tryLesson = (i: number) => { setFocus({ kind: LESSONS[i].k, nonce: Date.now() }); setMode('build'); setView('play') }
  const openLesson = (i: number) => { setCur(i); setView('learn') }

  return (
    <ModeContext.Provider value={mode}>
      <header className="top">
        <div>
          <h1><span>AgentBlocks</span></h1>
          <p className="sub">Learn how AI agents work, then snap the pieces together like Lego.</p>
        </div>
        <div className="tools">
          <button onClick={() => setWelcome(true)} title="What AgentBlocks is and who built it">About</button>
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === 'learn'} onClick={() => setView('learn')}>Learn</button>
            <button aria-pressed={view === 'play'} onClick={() => setView('play')}>Playground</button>
          </div>
          {view === 'play' && <>
            <div className="seg" role="group" aria-label="Depth">
              <button aria-pressed={mode === 'explore'} onClick={() => setMode('explore')}>Explore</button>
              <button aria-pressed={mode === 'build'} onClick={() => setMode('build')}>Build</button>
            </div>
            <button className="run" onClick={() => pg.current?.run()}>▶ Run</button>
            <button onClick={() => pg.current?.reset()}>Reset example</button>
            <button onClick={() => pg.current?.clear()}>Clear</button>
            <button onClick={() => pg.current?.exportFile()} title="Download this canvas as a JSON file">{mode === 'build' ? 'Export JSON' : 'Save to file'}</button>
            <button onClick={() => pg.current?.openFile()} title="Open a canvas JSON file">{mode === 'build' ? 'Import JSON' : 'Open file'}</button>
          </>}
        </div>
      </header>
      {/* Both views stay mounted so the canvas keeps its blocks while you read a lesson. */}
      <div hidden={view !== 'learn'}><LearnView cur={cur} setCur={setCur} done={done} toggleDone={toggle} onTry={tryLesson} /></div>
      <div hidden={view !== 'play'} style={{ height: '100%' }}><Playground visible={view === 'play'} focus={focus} onLesson={openLesson} register={h => (pg.current = h)} /></div>
      <Welcome open={welcome} onClose={() => setWelcome(false)} onLearn={() => setView('learn')} onPlay={() => setView('play')} />
    </ModeContext.Provider>
  )
}
