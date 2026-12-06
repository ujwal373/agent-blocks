# AgentBlocks: plan and problem statement

## Problem
Learning agentic AI is mostly theoretical. People read about tokens, temperature, embeddings,
vector databases, RAG, agents, MCP and orchestration, but rarely see how the pieces connect or
what each setting changes. Business users also lack a simple, visual way to sketch the AI
system they want and hand it to a BA or developer team.

## Solution
A free, browser-based scratchbook with two halves:
1. Learn: a guided path of lessons from the maths up to production AI. Each lesson has a plain
   words card, an under the hood card, a formula or code, an interactive lab and a
   "what breaks" note.
2. Playground: an open grid canvas where users drag blocks (LLM, vector store, retriever,
   agent, tool, gateway and more), wire them together, run a simulated flow and open any block
   to see how it works. Diagrams can later be shared as a link, image or file.

## Audiences
Explorers: non-technical people who want to understand and design with AI.
Builders: developers who want a fast, solid grasp of how modern agent systems work.
One Explore / Build toggle serves both without changing the canvas.

## Positioning
Langflow, Flowise and n8n run agents for developers. AgentBlocks teaches and communicates:
closer to Excalidraw or ERDPlus, but every shape is a real AI building block that explains
itself, with the maths one click away.

## Success criteria
An Explorer can finish the path, build a RAG bot on the canvas and explain what temperature,
cosine similarity and retrieval do. A Builder can design a multi-agent system, explain each
block's settings and failure modes, and export a starting point in code.

## Learning path (47 lessons, 8 chapters)
Maths; Inside the LLM; Agents; Connecting to systems; Knowledge and RAG; Changing a model;
Hardware and cost; Production. The chapter structure was informed by a course outline that
Ujwal shared (agents, MCP, gateways, RAG variants, LoRA, distillation, RL, chips, LLMOps,
evals, red teaming, platform engineering).
