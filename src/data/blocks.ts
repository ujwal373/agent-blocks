export type BlockKind =
  | 'input' | 'docs' | 'output'
  | 'chunk' | 'embed' | 'vector' | 'retr'
  | 'prompt' | 'llm' | 'sampler' | 'cache'
  | 'agent' | 'tool'

export type BlockGroup = 'io' | 'data' | 'model' | 'agent'
export type MathPanel = 'cos' | 'temp' | 'attn'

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
  io: 'var(--yel)', data: 'var(--mint)', model: 'var(--sky)', agent: 'var(--pink)',
}
export const GROUP_NAME: Record<BlockGroup, string> = {
  io: 'Input / output', data: 'Data and retrieval', model: 'Model', agent: 'Agents',
}

export const BLOCKS: Record<BlockKind, BlockDef> = {
  input: { g: 'io', name: 'Your question', real: 'Input', exp: 'Where everything starts: the words a person types.', bld: 'A user message. In an API call this becomes {"role":"user","content":"..."}. Tokens are counted from here.', cfg: { role: 'user', tokens: 7 }, out: '"How does temperature work?"', hasIn: false, hasOut: true },
  docs: { g: 'io', name: 'Your notes', real: 'Documents', exp: 'The pages you want the AI to read before answering.', bld: 'Raw source text, usually loaded from PDFs, web pages or a database before chunking.', cfg: { files: 3, tokens: 4200 }, out: '3 notes', hasIn: false, hasOut: true },
  output: { g: 'io', name: 'Answer', real: 'Output', exp: 'What the person finally sees.', bld: 'The decoded tokens. Check length, cost and latency here.', cfg: { tokens: 60, latency_ms: 850 }, out: '', hasIn: true, hasOut: false },
  chunk: { g: 'data', name: 'Scissors', real: 'Chunker', exp: 'Cuts long notes into small pieces so the AI can find the right bit quickly.', bld: 'Splits text into chunks of about 300 to 800 tokens with some overlap, so a sentence cut at the edge still appears whole in one chunk.', cfg: { chunk_size: 500, overlap: 50, splitter: 'recursive' }, brk: 'Chunks too small lose context, too large blur the match.', out: '9 pieces', hasIn: true, hasOut: true },
  embed: { g: 'data', name: 'Meaning map', real: 'Embedding', exp: 'Turns words into a point on a map. Similar ideas land close together.', bld: 'A model maps text to a vector, often 384 to 3072 numbers. Closeness is measured with cosine similarity.', math: 'cos', cfg: { model: 'all-MiniLM-L6-v2', dims: 384, metric: 'cosine' }, brk: 'Mixing two embedding models makes scores meaningless.', out: '9 vectors', hasIn: true, hasOut: true },
  vector: { g: 'data', name: 'Memory shelf', real: 'Vector store', exp: 'A shelf that keeps every note piece sorted by meaning, ready to be fetched.', bld: 'Stores vectors with an index (HNSW, IVF) for fast nearest neighbour search. Examples: FAISS, Chroma, pgvector.', math: 'cos', cfg: { index: 'HNSW', M: 16, ef_search: 64 }, brk: 'Approximate indexes can miss the true nearest neighbour.', out: 'indexed', hasIn: true, hasOut: true },
  retr: { g: 'data', name: 'Fetcher', real: 'Retriever', exp: 'Grabs the few note pieces closest to your question.', bld: 'Returns the top k chunks by similarity score, then optionally reranks them.', math: 'cos', cfg: { top_k: 3, rerank: false, min_score: 0.3 }, brk: 'If the right chunk is not retrieved, the model still answers confidently.', out: 'top note: 0.98', hasIn: true, hasOut: true },
  prompt: { g: 'model', name: 'Recipe card', real: 'Prompt template', exp: 'Puts your question and the fetched notes together into one clear instruction.', bld: 'Fills a template like "Answer using only this context: {chunks}. Question: {q}". Order and wording change the answer.', cfg: { template: 'Answer only from {context}. Q: {question}', tokens: 900 }, brk: 'Instructions hidden in retrieved text can hijack the prompt (prompt injection).', out: 'context + question', hasIn: true, hasOut: true },
  llm: { g: 'model', name: 'Word predictor', real: 'LLM', exp: 'Reads everything and guesses the best next word, again and again.', bld: 'A transformer. Attention lets each token weigh every earlier token, then the model outputs a score (logit) for every word in its vocabulary.', math: 'attn', cfg: { context_window: 8192, max_tokens: 256 }, brk: 'Cost and latency grow fast with long contexts.', out: 'scores ready', hasIn: true, hasOut: true },
  sampler: { g: 'model', name: 'Creativity dial', real: 'Temperature sampler', exp: 'Low means safe and predictable. High means surprising and creative.', bld: 'Divides logits by temperature T before softmax. T below 1 sharpens the distribution, above 1 flattens it. Top p trims the long tail.', math: 'temp', cfg: { temperature: 0.7, top_p: 0.9, top_k: 40 }, brk: 'High temperature on factual questions raises made-up answers.', out: '', hasIn: true, hasOut: true },
  cache: { g: 'model', name: 'Sticky note', real: 'Prompt cache', exp: 'Remembers the part of the question that never changes, so repeat answers are faster and cheaper.', bld: 'Reuses the processed prefix (KV cache) of a prompt. Put stable instructions first so the cache hits.', cfg: { type: 'prefix', ttl: '5m' }, brk: 'Changing text at the start of the prompt breaks the cache.', out: 'cache hit', hasIn: true, hasOut: true },
  agent: { g: 'agent', name: 'Thinker', real: 'Agent loop', exp: 'An AI that plans, uses tools, looks at the result and decides what to do next.', bld: 'Loop: reason, call tool, observe, repeat until a stop condition or step limit. Pattern often called ReAct.', cfg: { pattern: 'ReAct', max_steps: 5 }, brk: 'Without a step limit, an agent can loop and burn tokens.', out: 'plan: 2 steps', hasIn: true, hasOut: true },
  tool: { g: 'agent', name: 'Toolbox', real: 'Tool / MCP server', exp: 'Lets the AI do things: search, calculate, read a calendar.', bld: 'Tools are described with a JSON schema. An MCP server exposes many tools through one standard protocol.', cfg: { protocol: 'MCP', transport: 'stdio' }, brk: 'Vague tool descriptions make the model pick the wrong tool.', out: 'tool result', hasIn: true, hasOut: true },
}

export const PALETTE: [string, BlockKind[]][] = [
  ['Start and finish', ['input', 'docs', 'output']],
  ['Data and memory', ['chunk', 'embed', 'vector', 'retr']],
  ['Model', ['prompt', 'llm', 'sampler', 'cache']],
  ['Agents', ['agent', 'tool']],
]
