import { useEffect, useState } from 'react'
import { Welcome, firstVisit } from './intro/Welcome'
import { LearnView } from './learn/LearnView'
import { Playground } from './playground/Playground'
import type { Mode } from './playground/mode'
import { ModeContext } from './playground/mode'
import { useProgress } from './state/progress'

type View = 'learn' | 'play'
type Theme = 'light' | 'dark'

/** Light or dark: your saved choice, otherwise your device setting. index.html applies a saved choice before first paint. */
const THEME_KEY = 'agentblocks-theme-v1'
function startTheme(): Theme {
  try { const t = localStorage.getItem(THEME_KEY); if (t === 'light' || t === 'dark') return t } catch { /* storage blocked */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [view, setView] = useState<View>(location.hash === '#playground' ? 'play' : 'learn')
  const [mode, setMode] = useState<Mode>('explore')
  const [cur, setCur] = useState(0)
  const [focus, setFocus] = useState<{ lesson: number; nonce: number } | null>(null)
  const { done, toggle } = useProgress()
  const [welcome, setWelcome] = useState(firstVisit)
  const [theme, setTheme] = useState<Theme>(startTheme)
  const flipTheme = () => {
    const t: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(t)
    try { localStorage.setItem(THEME_KEY, t) } catch { /* storage blocked */ }
  }
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])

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
          <button className="theme" onClick={flipTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span> {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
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
