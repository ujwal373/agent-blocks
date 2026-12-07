import type { BlockKind } from './blocks';

/**
 * Missions: guided builds on the Playground canvas.
 * Content only, no UI. Each step holds a check that the canvas tests against the live graph
 * (see checkStep in src/playground/graph.ts), so a tick appears the moment the wiring is right.
 * Missions unlock in order: finish one to open the next.
 */

/** A rule tested against the canvas. */
export type Check =
    /** an edge joins a block of kind a straight to a block of kind b */
    | { type: 'link'; a: BlockKind; b: BlockKind }
    /** a can reach b by following wires, through any blocks in between */
    | { type: 'path'; a: BlockKind; b: BlockKind }
    /** a run has finished since the mission opened, optionally with the dial inside a range */
    | { type: 'run'; minT?: number; maxT?: number }
    | { type: 'all'; of: Check[] }
    | { type: 'any'; of: Check[] }

export interface MissionStep {
    /** Explore wording */
    say: string
    /** Build wording */
    build: string
    check: Check
}

export interface Mission {
    id: string
    /** chapter name, matches a key in CHAPTERS (src/data/lessons.ts) */
    chapter: string
    /** Explore title */
    title: string
    /** Build title */
    real: string
    /** Explore goal, one or two sentences */
    goal: string
    /** Build goal */
    goalBuild: string
    /** title of the lesson that teaches this mission (it holds the matching lab) */
    lesson: string
    /** starter blocks, unwired, placed on the 24px grid */
    start: [BlockKind, number, number][]
    /** illustrative outputs shown on blocks during a run of this mission */
    sim?: Partial<Record<BlockKind, string>>
    steps: MissionStep[]
}

const link = (a: BlockKind, b: BlockKind): Check => ({ type: 'link', a, b })
const path = (a: BlockKind, b: BlockKind): Check => ({ type: 'path', a, b })
const all = (...of: Check[]): Check => ({ type: 'all', of })
const any = (...of: Check[]): Check => ({ type: 'any', of })

export const MISSIONS: Mission[] = [
    {
        id: 'temperature',
        chapter: 'Inside the LLM',
        title: 'Tune the creativity dial',
        real: 'Temperature tuning',
        goal: 'The same model can sound careful or playful. Wire up the dial, then run it once for a factual job and once for a creative one.',
        goalBuild: 'Insert a temperature sampler after the LLM and compare outputs at low and high T. Same logits, different softmax sharpness.',
        lesson: 'Temperature, top p and top k',
        start: [['input', 24, 24], ['llm', 240, 24], ['sampler', 456, 24], ['output', 672, 24]],
        steps: [
            { say: 'Send your question to the word predictor', build: 'Route Input to the LLM (a prompt template in between is fine)', check: path('input', 'llm') },
            { say: 'Put the creativity dial between the predictor and the answer', build: 'Wire LLM → Temperature sampler → Output', check: all(link('llm', 'sampler'), link('sampler', 'output')) },
            { say: 'Factual job: tap the dial, turn it to 0.3 or lower, then Run', build: 'Run with T ≤ 0.3 (near greedy decoding)', check: { type: 'run', maxT: 0.3 } },
            { say: 'Creative job: turn the dial to 1.2 or higher and Run again', build: 'Run with T ≥ 1.2 (flatter distribution, more varied picks)', check: { type: 'run', minT: 1.2 } },
        ],
    },
    {
        id: 'rag',
        chapter: 'Knowledge and RAG',
        title: 'A bot that answers from your notes',
        real: 'Basic RAG pipeline',
        goal: 'Teach the AI to look things up in your notes before it answers, so it sticks to what you gave it.',
        goalBuild: 'Build ingestion (chunk, embed, index) and query time retrieval feeding a grounded prompt.',
        lesson: 'Basic RAG',
        start: [
            ['docs', 24, 24], ['chunk', 216, 24], ['embed', 408, 24], ['vector', 600, 24],
            ['input', 24, 216], ['retr', 216, 216], ['prompt', 408, 216],
            ['llm', 216, 408], ['sampler', 408, 408], ['output', 600, 408],
        ],
        steps: [
            { say: 'Put notes on the memory shelf', build: 'Ingest: Documents → Chunker → Embedding → Vector store', check: all(path('docs', 'embed'), link('embed', 'vector')) },
            { say: 'Fetch notes for the question', build: 'Query: Vector store and Input both feed the Retriever', check: all(link('vector', 'retr'), link('input', 'retr')) },
            { say: 'Send to the word predictor and answer', build: 'Retriever → Prompt template → LLM → Output (sampler optional)', check: all(path('retr', 'llm'), any(all(link('llm', 'sampler'), link('sampler', 'output')), link('llm', 'output'))) },
            { say: 'Press Run and watch the answer appear', build: 'Run the pipeline end to end', check: { type: 'run' } },
        ],
    },
    {
        id: 'refund',
        chapter: 'Agents',
        title: 'A helper that sorts out refunds',
        real: 'Tool calling refund agent',
        goal: 'A customer says their order arrived broken. Build a helper that checks the order, reads the policy and pays the refund by itself.',
        goalBuild: 'Build a ReAct loop: the agent calls get_order, search_policies and issue_refund, observes each result and stops with a reply.',
        lesson: 'Tool calling',
        start: [['input', 24, 120], ['agent', 264, 120], ['llm', 264, 312], ['tool', 504, 312], ['output', 504, 72]],
        sim: {
            input: '"Order A1042 arrived broken. Refund?"',
            agent: 'plan: order, policy, refund',
            llm: 'reasoning ready',
            tool: 'get_order, search_policies, issue_refund',
            output: '"Sorry about that. I have refunded €39.99 to your card." (illustrative)',
        },
        steps: [
            { say: 'Pass the customer message to the thinker', build: 'Input → Agent loop', check: link('input', 'agent') },
            { say: 'Give the thinker a word predictor to reason with', build: 'Connect the LLM to the agent (either direction)', check: any(link('llm', 'agent'), link('agent', 'llm')) },
            { say: 'Hand it the toolbox: order lookup, policy search, refund', build: 'Agent → Tool (get_order, search_policies, issue_refund)', check: link('agent', 'tool') },
            { say: 'Send tool results back so it can look before it acts', build: 'Tool → Agent closes the observe step of the loop', check: link('tool', 'agent') },
            { say: 'Let it reply to the customer, then Run', build: 'Agent → Output, then run it', check: all(path('agent', 'output'), { type: 'run' }) },
        ],
    },
]
