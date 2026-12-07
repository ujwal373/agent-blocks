import { useEffect, useRef } from 'react'

const KEY = 'agentblocks-welcome-v1'

/** True the first time someone opens AgentBlocks in this browser. */
export function firstVisit(): boolean {
    try { return !localStorage.getItem(KEY) } catch { return true }
}

interface Props {
    open: boolean
    onClose: () => void
    onLearn: () => void
    onPlay: () => void
}

/** Author links shown at the bottom of the welcome card. */
const AUTHOR = {
    name: 'Ujwal Mojidra',
    github: 'https://github.com/ujwal373',
    linkedin: 'https://www.linkedin.com/in/ujwalmojidra/',
    email: 'ujwalmojidra.work@gmail.com',
}

/**
 * Welcome pop up: what AgentBlocks is and where to start, then the builder card further down.
 * Uses the native <dialog>, so Escape closes it and focus stays inside while it is open.
 */
export function Welcome({ open, onClose, onLearn, onPlay }: Props) {
    const ref = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const d = ref.current
        if (!d) return
        if (open && !d.open) { d.showModal(); d.scrollTop = 0; d.querySelector<HTMLButtonElement>('.go')?.focus() }
        if (!open && d.open) d.close()
    }, [open])

    // Remember that the welcome was seen, however it was closed.
    const close = () => {
        try { localStorage.setItem(KEY, '1') } catch { /* storage unavailable */ }
        onClose()
    }
    const go = (fn: () => void) => () => { fn(); close() }

    return (
        <dialog ref={ref} className="welcome" aria-labelledby="welcome-title" onClose={close}
            onClick={e => { if (e.target === e.currentTarget) close() }}>
            <div className="welcome-body">
                <button className="welcome-x" onClick={close} aria-label="Close welcome">✕</button>

                <h2 id="welcome-title"><span>Welcome to AgentBlocks</span></h2>
                <p className="welcome-lead">A free notebook for learning how AI agents work, then sketching your own on a grid of blocks.</p>

                <ul className="welcome-points">
                    <li><b>Free, no login.</b> Everything runs in your browser. No account, no API keys, nothing to install.</li>
                    <li><b>Learn the AI fundamentals.</b> A short path from the maths, through how language models think, to agents, RAG and production.</li>
                    <li><b>Build your skeleton system.</b> Snap blocks together on the canvas to sketch an AI system you can show a developer or BA team.</li>
                    <li><b>Test it and play around.</b> Press Run to watch your build come alive, try missions, and change settings to see what breaks.</li>
                </ul>

                <div className="welcome-go">
                    <button className="go" onClick={go(onLearn)}>Start learning</button>
                    <button onClick={go(onPlay)}>Jump to the Playground</button>
                </div>
                <p className="hint">Everything is an honest simulation with illustrative numbers. Your progress stays in this browser.</p>

                <p className="welcome-more" aria-hidden="true">Scroll to meet the builder ↓</p>

                <section className="author" aria-label="About the builder">
                    <p className="author-tag">Built by</p>
                    <h3>{AUTHOR.name}</h3>
                    <p>I built AgentBlocks so anyone can learn how agentic AI fits together, and so teams can sketch a system before writing a line of code. Feedback and ideas are always welcome.</p>
                    <div className="author-links">
                        <a href={AUTHOR.github} target="_blank" rel="noopener noreferrer">GitHub</a>
                        <a href={AUTHOR.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
                        <a href={`mailto:${AUTHOR.email}`}>Email</a>
                    </div>
                </section>
            </div>
        </dialog>
    )
}
