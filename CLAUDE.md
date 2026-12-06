# AgentBlocks: project instructions

AgentBlocks is a free, browser-only learning platform and design canvas for agentic AI.
Learners first follow a learning path (maths up to production AI), then build AI systems on an
open grid canvas by snapping blocks together like Lego. The same canvas doubles as a
communication tool: anyone can sketch an AI system and pitch it to a developer or BA team.
It teaches and visualises; it does not run real agents (unlike Langflow, Flowise or n8n).

## Non-negotiables
1. Completely free. No paid APIs, no API keys, no backend required. Everything runs in the
   browser as an honest simulation. Optional real AI later only via in-browser open models
   (for example Transformers.js), still free.
2. Two audiences on every surface:
   Explorers (non-technical): friendly block names ("Creativity dial"), plain words, analogies.
   Builders (developers): real names ("Temperature sampler"), formulas, settings JSON, code,
   and "what breaks" notes.
   Lessons show both side by side ("In plain words" and "Under the hood").
   The Playground switches with the Explore / Build toggle; the canvas itself never changes.
3. Learn first, then build. Every lesson links to a block ("Try it on the canvas") and every
   block links back to its lesson.
4. Be honest about simplifications. Toy numbers are labelled as illustrative.

## Theme: college scratchbook
Paper ground #F6F4F1, navy ink #0F3473, red pen accent #C62839.
Highlighter colours by block group: yellow = input/output, mint = data and retrieval,
sky = model, pink = agents. Square corners, 2px ink borders, hard offset shadows,
washi tape strips, pinned sticky notes, squared grid paper canvas, lined lesson pages.
Font: Lexend only, for readability. No decorative or handwritten fonts for content.
Motion: gentle and purposeful (block pop-in, wires animating during a run, page slide).
Always respect prefers-reduced-motion. Dark theme is "the same notebook at night".
All colours are tokens in src/styles/theme.css; never hard-code new colours in components.

## Stack
Vite + React 18 + TypeScript + React Flow (@xyflow/react) for the canvas. No UI framework.
Plain CSS in src/styles. Static build in dist/ deploys anywhere (Vercel, GitHub Pages, Netlify).

## Where things live
src/data/lessons.ts      all lessons and chapters (content only, no UI)
src/data/blocks.ts       block catalogue: names, explanations, settings, what breaks, sim output
src/lib/math.ts          softmax, sampling, cosine similarity, toy vectors
src/learn/               learning path UI; labs/Labs.tsx holds every interactive lab
src/playground/          React Flow canvas, custom block node, notebook panel, graph helpers
src/state/progress.ts    lesson progress in localStorage (keyed by lesson title)
docs/PLAN.md             product plan and problem statement
docs/ROADMAP.md          what to build next

## How to add things
New lesson: add an entry to LESSONS in src/data/lessons.ts (c, t, p, h, f or code, d, b, k).
New lab: add a component in src/learn/labs/Labs.tsx, add its id to LabId and LAB_TITLES,
and a case in Lab().
New block: add it to BlockKind and BLOCKS in src/data/blocks.ts and to PALETTE.

## Working rules
Build in small, runnable increments; run `npm run build` before calling work done.
Write every explanation in two layers (plain, then technical). Keep text short and specific.
Ask before adding new dependencies.
Output formatting for Ujwal: no bold markers, no dash bullets, no em dashes in chat replies.
