export type BlockKind =
  | 'input' | 'docs' | 'output'
  | 'chunk' | 'embed' | 'vector' | 'retr' | 'rerank' | 'memory'
  | 'prompt' | 'llm' | 'sampler' | 'cache' | 'gateway'
  | 'agent' | 'tool' | 'guard'
  | 'super' | 'human' | 'judge' | 'trace' | 'lora'
  | 'mvec' | 'matmul' | 'softmax' | 'loss'

export type BlockGroup = 'io' | 'data' | 'model' | 'agent' | 'maths'
export type MathPanel = 'cos' | 'temp' | 'attn'

/**
 * Editable numbers carried by a maths block. Only the fields its kind uses are set.
 * v: Vector arrow, W: Matrix multiply weights (rows match the input size, 3 columns),
 * T: Softmax temperature, target: Loss correct answer index, hist: Loss values while learning.
 */
export interface MathState {
  v?: number[]
  name?: string
  W?: number[][]
  T?: number
  target?: number
  hist?: number[]
}

/** Maths blocks compute real numbers that flow along the wires. */
export const MATH_KINDS = new Set<BlockKind>(['mvec', 'matmul', 'softmax', 'loss'])
export const isMath = (k: BlockKind) => MATH_KINDS.has(k)

export interface BlockDef {
  g: BlockGroup
  /** friendly name for Explore mode */
  name: string
  /** real technical name for Build mode */
  real: string
  /** Explore explanation */
  exp: string
  /** Build explanation */
  bld: string
  math?: MathPanel
  /** default settings shown in Build mode */
  cfg: Record<string, string | number | boolean>
  /** what breaks */
  brk?: string
  /** simulated output when the flow runs */
  out: string
  hasIn: boolean
  hasOut: boolean
}

export const GROUP_COLOUR: Record<BlockGroup, string> = {
  io: 'var(--yel)', data: 'var(--mint)', model: 'var(--sky)', agent: 'var(--pink)', maths: 'color-mix(in srgb, var(--yel) 55%, var(--mint))',
}
export const GROUP_NAME: Record<BlockGroup, string> = {
  io: 'Input / output', data: 'Data and retrieval', model: 'Model', agent: 'Agents', maths: 'Maths, live numbers',
}

export const BLOCKS: Record<BlockKind, BlockDef> = {
  input: { g: 'io', name: 'Your question', real: 'Input', exp: 'Where everything starts: the words a person types.', bld: 'A user message. In an API call this becomes {"role":"user","content":"..."}. Tokens are counted from here.', cfg: { role: 'user', tokens: 7 }, out: '"How does temperature work?"', hasIn: false, hasOut: true },
  docs: { g: 'io', name: 'Your notes', real: 'Documents', exp: 'The pages you want the AI to read before answering.', bld: 'Raw source text, usually loaded from PDFs, web pages or a database before chunking.', cfg: { files: 3, tokens: 4200 }, out: '3 notes', hasIn: false, hasOut: true },
  output: { g: 'io', name: 'Answer', real: 'Output', exp: 'What the person finally sees.', bld: 'The decoded tokens. Check length, cost and latency here.', cfg: { tokens: 60, latency_ms: 850 }, out: '', hasIn: true, hasOut: false },
  chunk: { g: 'data', name: 'Scissors', real: 'Chunker', exp: 'Cuts long notes into small pieces so the AI can find the right bit quickly.', bld: 'Splits text into chunks of about 300 to 800 tokens with some overlap, so a sentence cut at the edge still appears whole in one chunk.', cfg: { chunk_size: 500, overlap: 50, splitter: 'recursive' }, brk: 'Chunks too small lose context, too large blur the match.', out: '9 pieces', hasIn: true, hasOut: true },
  embed: { g: 'data', name: 'Meaning map', real: 'Embedding', exp: 'Turns words into a point on a map. Similar ideas land close together.', bld: 'A model maps text to a vector, often 384 to 3072 numbers. Closeness is measured with cosine similarity.', math: 'cos', cfg: { model: 'all-MiniLM-L6-v2', dims: 384, metric: 'cosine' }, brk: 'Mixing two embedding models makes scores meaningless.', out: '9 vectors', hasIn: true, hasOut: true },
  vector: { g: 'data', name: 'Memory shelf', real: 'Vector store', exp: 'A shelf that keeps every note piece sorted by meaning, ready to be fetched.', bld: 'Stores vectors with an index (HNSW, IVF) for fast nearest neighbour search. Examples: FAISS, Chroma, pgvector.', math: 'cos', cfg: { index: 'HNSW', M: 16, ef_search: 64 }, brk: 'Approximate indexes can miss the true nearest neighbour.', out: 'indexed', hasIn: true, hasOut: true },
  retr: { g: 'data', name: 'Fetcher', real: 'Retriever', exp: 'Grabs the few note pieces closest to your question.', bld: 'Returns the top k chunks by similarity score, then optionally reranks them.', math: 'cos', cfg: { top_k: 3, rerank: false, min_score: 0.3 }, brk: 'If the right chunk is not retrieved, the model still answers confidently.', out: 'top note: 0.98', hasIn: true, hasOut: true },
  rerank: { g: 'data', name: 'Second opinion', real: 'Reranker', exp: 'The fetcher grabs a handful of likely notes quickly. The second opinion reads each one carefully next to your question and puts the truly best ones on top.', bld: 'A cross-encoder scores each (query, chunk) pair jointly instead of comparing two separate vectors. Retrieve a wide top k (say 20), rerank, keep the top n (say 3). Examples: bge-reranker, ms-marco MiniLM cross-encoders.', cfg: { model: 'bge-reranker-base', candidates: 20, top_n: 3 }, brk: 'Every candidate is a full model pass, so latency grows with the candidate count. Measure whether the accuracy gain is worth it.', out: 'best 3 of 20', hasIn: true, hasOut: true },
  memory: { g: 'data', name: 'Diary', real: 'Agent memory', exp: 'The AI forgets everything between chats. The diary is where it writes down what matters, so next time it remembers your name and what you prefer.', bld: 'Long term memory stored outside the context window: semantic (facts), episodic (past sessions) and procedural (how to do tasks). The agent decides what to write, summarise and search, usually through a vector store keyed by user.', cfg: { type: 'semantic', scope: 'per_user', write: 'summarise', recall_k: 3 }, brk: 'Storing everything makes recall noisy; storing nothing makes the agent ask the same questions again.', out: 'recalled 2 facts', hasIn: true, hasOut: true },
  prompt: { g: 'model', name: 'Recipe card', real: 'Prompt template', exp: 'Puts your question and the fetched notes together into one clear instruction.', bld: 'Fills a template like "Answer using only this context: {chunks}. Question: {q}". Order and wording change the answer.', cfg: { template: 'Answer only from {context}. Q: {question}', tokens: 900 }, brk: 'Instructions hidden in retrieved text can hijack the prompt (prompt injection).', out: 'context + question', hasIn: true, hasOut: true },
  llm: { g: 'model', name: 'Word predictor', real: 'LLM', exp: 'Reads everything and guesses the best next word, again and again.', bld: 'A transformer. Attention lets each token weigh every earlier token, then the model outputs a score (logit) for every word in its vocabulary.', math: 'attn', cfg: { context_window: 8192, max_tokens: 256 }, brk: 'Cost and latency grow fast with long contexts.', out: 'scores ready', hasIn: true, hasOut: true },
  sampler: { g: 'model', name: 'Creativity dial', real: 'Temperature sampler', exp: 'Low means safe and predictable. High means surprising and creative.', bld: 'Divides logits by temperature T before softmax. T below 1 sharpens the distribution, above 1 flattens it. Top p trims the long tail.', math: 'temp', cfg: { temperature: 0.7, top_p: 0.9, top_k: 40 }, brk: 'High temperature on factual questions raises made-up answers.', out: '', hasIn: true, hasOut: true },
  cache: { g: 'model', name: 'Sticky note', real: 'Prompt cache', exp: 'Remembers the part of the question that never changes, so repeat answers are faster and cheaper.', bld: 'Reuses the processed prefix (KV cache) of a prompt. Put stable instructions first so the cache hits.', cfg: { type: 'prefix', ttl: '5m' }, brk: 'Changing text at the start of the prompt breaks the cache.', out: 'cache hit', hasIn: true, hasOut: true },
  gateway: { g: 'model', name: 'Front desk', real: 'AI gateway / router', exp: 'Decides which AI model should handle each request: a quick cheap one for easy questions, a bigger one for hard ones, and a backup if one is down.', bld: 'Sits between apps and model providers. Routes by task, cost or latency, applies fallbacks, retries, rate limits and token budgets, and logs every call. Examples: LiteLLM, Portkey, Kong AI Gateway.', cfg: { route: 'by_task', primary: 'small-model', fallback: 'large-model', budget_usd_day: 5 }, brk: 'One gateway with no redundancy becomes a single point of failure for every AI feature.', out: 'routed: small model', hasIn: true, hasOut: true },
  agent: { g: 'agent', name: 'Thinker', real: 'Agent loop', exp: 'An AI that plans, uses tools, looks at the result and decides what to do next.', bld: 'Loop: reason, call tool, observe, repeat until a stop condition or step limit. Pattern often called ReAct.', cfg: { pattern: 'ReAct', max_steps: 5 }, brk: 'Without a step limit, an agent can loop and burn tokens.', out: 'plan: 2 steps', hasIn: true, hasOut: true },
  tool: { g: 'agent', name: 'Toolbox', real: 'Tool / MCP server', exp: 'Lets the AI do things: search, calculate, read a calendar.', bld: 'Tools are described with a JSON schema. An MCP server exposes many tools through one standard protocol.', cfg: { protocol: 'MCP', transport: 'stdio' }, brk: 'Vague tool descriptions make the model pick the wrong tool.', out: 'tool result', hasIn: true, hasOut: true },
  guard: { g: 'agent', name: 'Bouncer', real: 'Guardrail', exp: 'Checks what goes in and what comes out. It stops sneaky hidden instructions, private details and unsafe answers before they cause harm.', bld: 'Input and output filters around the model or agent: prompt injection detection, PII redaction, topic and schema checks, and blocking risky tool calls until a human confirms. Examples: Llama Guard, NeMo Guardrails, Guardrails AI.', cfg: { checks: 'injection, pii', on_fail: 'block', human_confirm: true }, brk: 'Filters are never perfect. Keep least privilege on tools too, because one missed injection with write access does real damage.', out: 'passed 2 checks', hasIn: true, hasOut: true },
  super: { g: 'agent', name: 'Team lead', real: 'Supervisor agent', exp: 'A manager for a team of helpers. It splits the job, hands each part to the right specialist, then puts their answers together.', bld: 'An orchestrator agent that routes sub tasks to worker agents (often as tools), collects their results and decides when the whole task is done. Frameworks: LangGraph supervisor, OpenAI Agents SDK handoffs, CrewAI.', cfg: { workers: 2, routing: 'by_skill', max_rounds: 3 }, brk: 'Every hand off adds latency and tokens. A team is only worth it when the job truly splits into different specialist parts.', out: 'split into 2 tasks', hasIn: true, hasOut: true },
  human: { g: 'agent', name: 'Ask a person', real: 'Human approval (HITL)', exp: 'Pauses before anything risky, like paying money or deleting data, and waits for a person to say yes.', bld: 'A human in the loop interrupt: the graph checkpoints its state, waits for approve or reject, then resumes. In LangGraph: interrupt_before on the tool node.', cfg: { pause_before: 'write tools', timeout: '24h', on_reject: 'explain' }, brk: 'Ask for approval on everything and people click yes without reading. Gate only the actions that are costly or hard to undo.', out: 'approved by a person', hasIn: true, hasOut: true },
  judge: { g: 'agent', name: 'Marker', real: 'Evaluator (LLM as judge)', exp: 'A teacher with an answer sheet. It marks the AI answers against expected ones and gives a score, so you know if a change made things better or worse.', bld: 'Runs a fixed eval set: compares outputs to references with exact checks or an LLM judge rubric, and reports a pass rate you can gate releases on.', cfg: { dataset: 'golden_v3', cases: 50, method: 'llm_judge', pass_gate: 0.9 }, brk: 'An LLM judge has its own biases (it likes long answers). Spot check its marks by hand and keep some exact checks.', out: 'score 46 of 50 (92%)', hasIn: true, hasOut: true },
  trace: { g: 'data', name: 'Flight recorder', real: 'Tracer', exp: 'Writes down every step of every request: what went in, what came out and how long it took. When something goes wrong, you can replay it.', bld: 'Collects spans (OpenTelemetry style) for retrieval, model calls and tools with inputs, outputs, tokens, cost and latency. Tools: LangSmith, Langfuse, Arize Phoenix.', cfg: { exporter: 'otel', sample_rate: 1, redact_pii: true }, brk: 'Traces can capture personal data. Redact before storing and set a retention limit.', out: '4 spans, 1.4 s, €0.003', hasIn: true, hasOut: false },
  lora: { g: 'model', name: 'Add on lesson', real: 'LoRA adapter', exp: 'A small add on that teaches the Word predictor a new style or skill without retraining the whole thing. Swap it in and out like a lens.', bld: 'Low rank matrices A and B (rank r) trained on your examples while the base weights stay frozen. Often under 1% of the parameters; merge it in or load it per request.', cfg: { rank: 8, alpha: 16, target: 'q_proj, v_proj', epochs: 3 }, brk: 'LoRA changes behaviour and format, not knowledge. For facts that change, use RAG instead.', out: 'adapter: 4 MB, house style', hasIn: true, hasOut: true },
  mvec: { g: 'maths', name: 'Arrow', real: 'Vector', exp: 'A list of numbers drawn as an arrow. Drag the tip to change it. Wire one Arrow into another and you see how alike they are.', bld: 'A 2D vector v = [x, y]. Wiring vector a into vector b shows cos(a, b) = (a · b) ÷ (‖a‖ ‖b‖). Real embeddings have hundreds of dimensions; the formula is the same.', cfg: { dims: 2 }, out: '', hasIn: true, hasOut: true },
  matmul: { g: 'maths', name: 'Mixer', real: 'Matrix multiply', exp: 'Takes the numbers coming in and mixes them with its own weights into new numbers, one score per word. Change a weight and watch the scores move.', bld: 'y = xW. Each output yⱼ is the dot product of x with column j of W. A model layer is exactly this, at a much bigger size.', cfg: { shape: 'n × 3' }, out: '', hasIn: true, hasOut: true },
  softmax: { g: 'maths', name: 'Chance maker', real: 'Softmax', exp: 'Turns any scores into chances that add up to 100%. Its little dial makes the winner more or less sure.', bld: 'pᵢ = e^(zᵢ/T) ÷ Σⱼ e^(zⱼ/T). Order is kept, gaps are exaggerated at low T and flattened at high T.', cfg: { T: 1 }, out: '', hasIn: true, hasOut: true },
  loss: { g: 'maths', name: 'Surprise meter', real: 'Cross entropy loss', exp: 'Says how surprised the model is by the right answer. Press Learn and the Mixer weights shift a little so the right answer gets more likely.', bld: 'L = −log p(correct). Learn takes one gradient descent step on W: ∂L/∂zⱼ = (pⱼ − yⱼ) ÷ T and ∂L/∂Wᵢⱼ = xᵢ ∂L/∂zⱼ.', cfg: { lr: 0.15 }, out: '', hasIn: true, hasOut: false },
}

export const PALETTE: [string, BlockKind[]][] = [
  ['Start and finish', ['input', 'docs', 'output']],
  ['Data and memory', ['chunk', 'embed', 'vector', 'retr', 'rerank', 'memory']],
  ['Model', ['prompt', 'llm', 'sampler', 'cache', 'gateway', 'lora']],
  ['Agents', ['agent', 'super', 'tool', 'human', 'guard']],
  ['Quality and ops', ['judge', 'trace']],
  ['Maths, live numbers', ['mvec', 'matmul', 'softmax', 'loss']],
]
