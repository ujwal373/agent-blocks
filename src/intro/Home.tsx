import { CHAPTERS, LESSONS } from '../data/lessons'
import { AUTHOR } from './Welcome'

interface Props {
    /** lesson titles finished in this browser */
    done: Set<string>
    /** open lesson i on the Learn page */
    onLesson: (i: number) => void
    onPlay: () => void
}

/** What each chapter gives you, in one line. Keys match CHAPTERS in src/data/lessons.ts. */
const CHAPTER_LINE: Record<string, string> = {
    'Maths': 'Vectors, matrices, softmax and loss, played with by hand.',
    'Inside the LLM': 'Tokens, attention and the creativity dial.',
    'Agents': 'Goals, tools, memory and teams of agents.',
    'Connecting to systems': 'MCP, skills and AI gateways.',
    'Knowledge and RAG': 'Chunking, embeddings and retrieval that works.',
    'Changing a model': 'When to prompt, retrieve, fine tune or distil.',
    'Hardware and cost': 'Chips, GPU memory and what a request really costs.',
    'Production': 'Evals, tracing, red teaming and shipping safely.',
}

const OUTCOMES: [string, string][] = [
    ['Understand the building blocks', 'See why a model picks one word over another, from the maths up, without needing a maths degree.'],
    ['Speak the language', 'RAG, agents, MCP, LoRA, evals: know what each one is, when to use it and what breaks.'],
    ['Sketch a real system', 'Snap blocks together into a skeleton you can show a developer, a BA team or an interviewer.'],
    ['Test your ideas', 'Press Run, turn the dials, remove a guardrail and watch what goes wrong, safely.'],
]

/** The page that opens first: what AgentBlocks is, what you will get from it, and where to start. */
export function Home({ done, onLesson, onPlay }: Props) {
    const chapters = Object.keys(CHAPTERS)
    const firstOf = (c: string) => LESSONS.findIndex(l => l.c === c)
    const count = (c: string) => LESSONS.filter(l => l.c === c).length
    const finished = LESSONS.filter(l => done.has(l.t)).length
    const next = LESSONS.findIndex(l => !done.has(l.t))
    const started = finished > 0

    return (
        <main className="home">
            <section className="hero" aria-labelledby="hero-title">
                <div className="hero-text">
                    <p className="hero-tag">Free · No login · Runs in your browser</p>
                    <h2 id="hero-title">Learn how AI agents work. <span>Then build one, block by block.</span></h2>
                    <p className="hero-lead">
                        AgentBlocks takes you from the maths behind language models to agents, RAG and production AI in {LESSONS.length} short lessons,
                        then lets you snap the pieces together on a canvas and watch them run.
                    </p>
                    <div className="hero-go">
                        {started && next >= 0
                            ? <button className="go" onClick={() => onLesson(next)}>Continue: {LESSONS[next].t}</button>
                            : <button className="go" onClick={() => onLesson(0)}>Start learning</button>}
                        <button onClick={onPlay}>Open the playground</button>
                    </div>
                    {started && <p className="hero-progress">You have finished {finished} of {LESSONS.length} lessons in this browser.</p>}
                </div>

                {/* A tiny drawing of the canvas: four blocks and the wires between them. */}
                <div className="hero-art" aria-hidden="true">
                    <div className="ha-row">
                        <span className="ha-blk y">Your question</span><i />
                        <span className="ha-blk m">Fetcher</span><i />
                        <span className="ha-blk s">Word predictor</span>
                    </div>
                    <div className="ha-row right">
                        <span className="ha-blk p">Bouncer</span><i />
                        <span className="ha-blk y">Answer</span>
                    </div>
                    <span className="ha-run">▶ Run</span>
                </div>
            </section>

            <section className="home-sec" aria-labelledby="outcomes-title">
                <h3 id="outcomes-title">What you will walk away with</h3>
                <ul className="outcomes">
                    {OUTCOMES.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
                </ul>
            </section>

            <section className="home-sec" aria-labelledby="how-title">
                <h3 id="how-title">How it works</h3>
                <ol className="how">
                    <li><b>Learn</b><span>Each lesson is a few minutes long, in plain words or in real technical terms, with a lab you can play with.</span></li>
                    <li><b>Build</b><span>Press Try it on the canvas. A coach shows one step at a time while you wire up the blocks.</span></li>
                    <li><b>Test</b><span>Run your build, finish missions and change settings to see what improves and what breaks.</span></li>
                </ol>
            </section>

            <section className="home-sec" aria-labelledby="path-title">
                <h3 id="path-title">The path: {chapters.length} chapters, from maths to production</h3>
                <ol className="home-path">
                    {chapters.map((c, i) => {
                        const n = count(c)
                        const got = LESSONS.filter(l => l.c === c && done.has(l.t)).length
                        return <li key={c}>
                            <button onClick={() => onLesson(firstOf(c))} style={{ borderLeftColor: CHAPTERS[c] }}>
                                <span className="hp-num">{i + 1}</span>
                                <b>{c}</b>
                                <span className="hp-line">{CHAPTER_LINE[c] ?? ''}</span>
                                <span className="hp-count">{got ? `${got} of ${n} done` : `${n} lessons`}</span>
                            </button>
                        </li>
                    })}
                </ol>
            </section>

            <section className="home-sec two" aria-labelledby="modes-title">
                <div>
                    <h3 id="modes-title">Two ways to read everything</h3>
                    <p><b>Explore</b> uses friendly names and plain words: a Word predictor, a Fetcher, a Creativity dial.</p>
                    <p><b>Build</b> uses the real names, formulas and settings: LLM, Retriever, temperature. Switch any time.</p>
                </div>
                <div>
                    <h3>Honest by design</h3>
                    <p>Everything runs in your browser as a simulation. No account, no API keys, nothing sent anywhere. Numbers are illustrative and labelled that way, and your progress stays in this browser.</p>
                </div>
            </section>

            <section className="author home-author" aria-label="About the builder">
                <p className="author-tag">Built by</p>
                <h3>{AUTHOR.name}</h3>
                <p>I built AgentBlocks so anyone can learn how agentic AI fits together, and so teams can sketch a system before writing a line of code. Feedback and ideas are always welcome.</p>
                <div className="author-links">
                    <a href={AUTHOR.github} target="_blank" rel="noopener noreferrer">GitHub</a>
                    <a href={AUTHOR.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
                    <a href={`mailto:${AUTHOR.email}`}>Email</a>
                </div>
            </section>
        </main>
    )
}
