# AgentBlocks

Learn how AI agents work, then snap the pieces together like Lego.

Live site: https://agent-blocks-seven.vercel.app/

AgentBlocks is a free, browser-only learning platform and design canvas for agentic AI. Follow a learning path from the maths up to production AI, then build AI systems on a grid canvas by snapping blocks together. The canvas is also a communication tool: anyone can sketch an AI system and pitch it to a developer or BA team.

It teaches and visualises. It does not run real agents. Every run is an honest simulation, and toy numbers are labelled as illustrative.

## Why it exists

Most people meet agentic AI as a wall of jargon: embeddings, RAG, tool calling, MCP, guardrails. AgentBlocks turns each idea into a short lesson and a block you can hold, so you learn the concept first and then see where it fits in a real system.

## What you can do

1. Learn the fundamentals. 47 lessons across 8 chapters: Maths, Inside the LLM, Agents, Connecting to systems, Knowledge and RAG, Changing a model, Hardware and cost, and Production. Many lessons include an interactive lab.
2. Build on the canvas. 17 blocks in four colour coded groups (input and output, data and retrieval, model, agents). Drag them onto the grid, wire them up, and press Run to watch data flow through your system.
3. Play through missions. 8 guided missions that unlock in order, from tuning the creativity dial to blocking a prompt injection. Each step ticks the moment your wiring is right.
4. Save and share your work. Canvases autosave in your browser, and you can export or import them as JSON files.

## Two audiences, one canvas

Explore mode is for non-technical learners: friendly block names like "Creativity dial", plain words and analogies.

Build mode is for developers: real names like "Temperature sampler", formulas, settings, code and "what breaks" notes.

Lessons show both side by side. In the Playground, the Explore / Build toggle switches the language while the canvas stays the same.

## Free, no login

No account, no API keys, no backend. Everything runs in your browser, and your progress, missions and canvases are stored locally on your device.

## Tech stack

Vite, React 18, TypeScript, React Flow (@xyflow/react) and plain CSS. No UI framework. The production build is a static site, so it can be hosted anywhere (it is deployed on Vercel).

## Run locally

You need Node.js 18 or newer.

```bash
npm install
npm run dev
```

Then open the address Vite prints, usually http://localhost:5173.

To check the production build locally:

```bash
npm run build
npm run preview
```

The static site lands in dist/.

## Project structure

```
src/data/lessons.ts      lessons and chapters (content only)
src/data/blocks.ts       block catalogue: names, explanations, settings, what breaks
src/data/missions.ts     Playground missions and their checks
src/learn/               learning path UI; labs/Labs.tsx holds the interactive labs
src/playground/          canvas, block node, notebook panel, mission card, save and export
src/intro/Welcome.tsx    first visit welcome pop up and builder card
src/state/               lesson and mission progress (localStorage)
src/styles/              theme tokens and styles
docs/                    product plan and roadmap
```

## Roadmap

Next up: share a canvas by link, export as PNG, more blocks (supervisor, evaluator, human in the loop, tracer), code export to LangGraph starter code, and an accessibility pass. See docs/ROADMAP.md for details.

## Contributing

Ideas, bug reports and feedback are welcome. Open an issue, or get in touch below.

## Built by

Ujwal Mojidra

GitHub: https://github.com/ujwal373

LinkedIn: https://www.linkedin.com/in/ujwalmojidra/

Email: ujwalmojidra.work@gmail.com
