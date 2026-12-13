import { useEffect, useState } from 'react'
import { LESSONS } from './data/lessons'
import { Home } from './intro/Home'
import { Welcome } from './intro/Welcome'
import type { Party } from './learn/Celebrate'
import { Celebrate } from './learn/Celebrate'
import { LearnView } from './learn/LearnView'
import { Playground } from './playground/Playground'
import type { Mode } from './playground/mode'
import { ModeContext } from './playground/mode'
import { useProgress } from './state/progress'

type View = 'home' | 'learn' | 'play'
const HASH: Record<View, string> = { home: '#home', learn: '#learn', play: '#playground' }
const viewOf = (h: string): View => h === '#playground' || h.startsWith('#share=') ? 'play' : h === '#learn' ? 'learn' : 'home'
type Theme = 'light' | 'dark'

/** Light or dark: your saved choice, otherwise your device setting. index.html applies a saved choice before first paint. */
const THEME_KEY = 'agentblocks-theme-v1'
function startTheme(): Theme {
  try { const t = localStorage.getItem(THEME_KEY); if (t === 'light' || t === 'dark') return t } catch { /* storage blocked */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [view, setView] = useState<View>(() => viewOf(location.hash))
  // A share link (#share=...) opens its canvas once; the address bar then goes back to #playground.
  const [shared] = useState<string | null>(() => location.hash.startsWith('#share=') ? location.hash.slice(7) : null)
  const [mode, setMode] = useState<Mode>('explore')
  const [cur, setCur] = useState(0)
  const [focus, setFocus] = useState<{ lesson: number; nonce: number } | null>(null)
  const { done, toggle, complete } = useProgress()
  const [party, setParty] = useState<Party | null>(null)

  /**
   * The learner finished what a lesson asks (its lab, or its canvas practice): tick it off and celebrate.
   * Finishing the last open lesson of a chapter gets the big celebration.
   */
  const finishLesson = (i: number, quiet = false) => {
    const l = LESSONS[i]
    if (!l || done.has(l.t)) return
    complete(l.t)
    const chapterDone = LESSONS.every(x => x.c !== l.c || x.t === l.t || done.has(x.t))
    // Moving on with Next ticks a lesson quietly; only a finished chapter gets the confetti then.
    if (quiet && !chapterDone) return
    setParty({ text: chapterDone ? `Chapter complete: ${l.c}!` : `Lesson done: ${l.t}`, big: chapterDone, n: Date.now() })
  }

  // Ticking "Mark as done" by hand celebrates too; un-ticking just un-ticks.
  const markByHand = (id: string) => {
    const i = LESSONS.findIndex(l => l.t === id)
    if (done.has(id) || i < 0) toggle(id)
    else finishLesson(i)
  }

  // The homepage now introduces AgentBlocks, so the About card only opens when asked.
  const [welcome, setWelcome] = useState(false)
  const [theme, setTheme] = useState<Theme>(startTheme)
  const flipTheme = () => {
    const t: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(t)
    try { localStorage.setItem(THEME_KEY, t) } catch { /* storage blocked */ }
  }
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])

  useEffect(() => { try { history.replaceState(null, '', HASH[view]) } catch { /* sandboxed */ } }, [view])
  // A new view starts at the top of the page.
  useEffect(() => { window.scrollTo(0, 0) }, [view])

  const tryLesson = (i: number) => { setFocus({ lesson: i, nonce: Date.now() }); setView('play') }
  const openLesson = (i: number) => { setCur(i); setView('learn') }

  return (
    <ModeContext.Provider value={mode}>
      {/* The header is navigation only; canvas tools live in the Playground's own toolbar. */}
      <header className="top">
        <div>
          <h1><a href="#home" className="brand" onClick={e => { e.preventDefault(); setView('home') }}><span>AgentBlocks</span></a></h1>
          <p className="sub">Learn how AI agents work, then snap the pieces together like Lego.</p>
        </div>
        <nav className="tools" aria-label="Main">
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === 'home'} onClick={() => setView('home')}>Home</button>
            <button aria-pressed={view === 'learn'} onClick={() => setView('learn')}>Learn</button>
            <button aria-pressed={view === 'play'} onClick={() => setView('play')}>Playground</button>
          </div>
          <button className="theme" onClick={flipTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span> {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button onClick={() => setWelcome(true)} title="What AgentBlocks is and who built it">About</button>
        </nav>
      </header>
      {view === 'home' && <Home done={done} onLesson={openLesson} onPlay={() => setView('play')} />}
      {/* Both views stay mounted so the canvas keeps its blocks while you read a lesson. */}
      <div hidden={view !== 'learn'}><LearnView cur={cur} setCur={setCur} done={done} toggleDone={markByHand} onTry={tryLesson} onLessonDone={finishLesson} /></div>
      <div hidden={view !== 'play'}><Playground visible={view === 'play'} shared={shared} focus={focus} onLessonDone={finishLesson} onLesson={openLesson} mode={mode} setMode={setMode} /></div>
      <Celebrate party={party} onDone={() => setParty(null)} />
      <Welcome open={welcome} onClose={() => setWelcome(false)} onLearn={() => setView('learn')} onPlay={() => setView('play')} />
    </ModeContext.Provider>
  )
}
