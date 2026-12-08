import { useState } from 'react'
import { Bars } from './Bars'
import { Slider } from './Labs'
import { Pick, Result, Sorter, Toggle } from './ui'

/** Playable labs for the Hardware and cost chapter. Prices and speeds are illustrative. */

/* The chip alphabet: few big cores or thousands of small ones, then match jobs to chips */
export function ChipsLab() {
  const [chip, setChip] = useState<'cpu' | 'gpu'>('cpu')
  const cores = chip === 'cpu' ? 8 : 256
  return <>
    <Pick label="Chip" items={[['cpu', 'CPU: 8 big cores'], ['gpu', 'GPU: thousands of small cores (256 shown)']]} value={chip} set={setChip} />
    <div className={'cores ' + chip} aria-hidden="true">{Array.from({ length: cores }, (_, i) => <i key={i} />)}</div>
    <p className="hint">{chip === 'cpu' ? 'Each core is clever and fast at one thing at a time: great for logic and branching.' : 'Each core is simple, but they all multiply numbers at once: perfect for matrix maths.'}</p>
    <Sorter intro="Which chip fits each job best?" buckets={[['cpu', 'CPU'], ['gpu', 'GPU'], ['tpu', 'TPU'], ['npu', 'NPU']]} items={[
      ['Run your web server and database logic', 'cpu', 'General logic with lots of branching suits a CPU.'],
      ['Train a 7 billion parameter model', 'gpu', 'Massive parallel matrix maths: GPUs dominate training.'],
      ['Face unlock on a phone, on battery', 'npu', 'Low power on-device inference is what NPUs are for.'],
      ['Train Gemini inside Google data centres', 'tpu', 'TPUs are Google’s own matrix accelerators.'],
      ['Open a spreadsheet', 'cpu', 'Everyday software runs on the CPU.'],
    ]} />
  </>
}

/* What CUDA does: the software stack between your code and the chip */
const STACKS = {
  nvidia: ['PyTorch code: y = x @ W', 'cuBLAS and cuDNN (fast maths libraries)', 'CUDA runtime and driver', 'NVIDIA GPU'],
  amd: ['PyTorch code: y = x @ W', 'rocBLAS and MIOpen', 'ROCm runtime', 'AMD GPU'],
  apple: ['PyTorch code: y = x @ W', 'Metal Performance Shaders', 'Metal', 'Apple silicon GPU'],
  cpu: ['PyTorch code: y = x @ W', 'Plain loops, no GPU library', 'Operating system', 'CPU'],
}
type Hw = keyof typeof STACKS
export function CudaLab() {
  const [hw, setHw] = useState<Hw>('nvidia')
  const time = { nvidia: 2, amd: 3, apple: 5, cpu: 900 }[hw]
  return <>
    <Pick label="Hardware" items={[['nvidia', 'NVIDIA'], ['amd', 'AMD'], ['apple', 'Apple'], ['cpu', 'No GPU']]} value={hw} set={setHw} />
    <ol className="stack">{STACKS[hw].map((l, i) => <li key={i} className={i === 0 ? 'same' : ''}>{l}</li>)}</ol>
    <Bars rows={[{ label: 'This setup', value: Math.log10(time + 1) / 3, text: `${time} ms` }, { label: 'NVIDIA', value: Math.log10(3) / 3, text: '2 ms' }]} scaleToMax={false} />
    <p className="hint">Multiplying two 1024 × 1024 matrices (illustrative). Your code stays the same; only the layers underneath change. {hw === 'nvidia' ? 'Most tools are built and tested on CUDA first, which is why NVIDIA dominates.' : hw === 'cpu' ? 'Without a GPU library the same maths is hundreds of times slower.' : 'Alternatives work, but some libraries and kernels arrive later or not at all.'}</p>
  </>
}

/* Inside a GPU: how much memory does a model need? */
const BYTES = { fp32: 4, fp16: 2, int8: 1, int4: .5 }
type Prec = keyof typeof BYTES
export function GpuMemLab() {
  const [params, setParams] = useState(7)
  const [prec, setPrec] = useState<Prec>('fp16')
  const [train, setTrain] = useState(false)
  const [ctx, setCtx] = useState(8)
  const weights = params * BYTES[prec]
  const extra = train ? params * 12 : params * .12 * ctx / 8 // training: gradients and optimiser state; inference: KV cache
  const total = weights + extra
  const gpus = Math.ceil(total / 80)
  return <>
    <Slider label="Model size" value={params} show={`${params} billion parameters`} min={1} max={70} onChange={setParams} />
    <Pick label="Precision" items={[['fp32', 'FP32'], ['fp16', 'FP16'], ['int8', 'INT8'], ['int4', 'INT4']]} value={prec} set={setPrec} />
    <div className="words"><Toggle on={train} set={setTrain}>Training (not just answering)</Toggle></div>
    {!train && <Slider label="Context length" value={ctx} show={`${ctx}k tokens`} min={1} max={128} onChange={setCtx} />}
    <Bars rows={[
      { label: 'Weights', value: weights / Math.max(total, 80), text: `${weights.toFixed(0)} GB` },
      { label: train ? 'Grads, optim' : 'KV cache', value: extra / Math.max(total, 80), text: `${extra.toFixed(0)} GB` },
      { label: 'One GPU', value: 80 / Math.max(total, 80), text: '80 GB' },
    ]} scaleToMax={false} />
    <Result tone={gpus <= 1 ? 'good' : gpus <= 4 ? 'warn' : 'bad'} title={`${total.toFixed(0)} GB: ${gpus} × 80 GB GPU${gpus > 1 ? 's' : ''}`}>
      {train ? 'Training stores gradients and optimiser state for every weight, roughly 16 bytes per parameter.' : prec === 'int4' ? 'Quantising to 4 bits shrinks the weights to an eighth of FP32.' : 'Answering needs the weights plus a KV cache that grows with context length.'}
    </Result>
    <p className="hint">Rule of thumb: weights = parameters × bytes per number. Rough, illustrative estimate.</p>
  </>
}

/* Clouds built for AI: when does renting a GPU beat paying per token? */
export function CloudLab() {
  const [req, setReq] = useState(200)
  const [eu, setEu] = useState(false)
  const [control, setControl] = useState(false)
  const api = req * 1000 * .002 // € per month: thousands of requests × price per request
  const gpu = 1800 + req * .4 // one rented GPU plus a little per request
  const cheaper = api < gpu ? 'api' : 'gpu'
  const pick = control ? (eu ? 'A hyperscaler or GPU cloud in an EU region' : 'A GPU cloud you manage') : cheaper === 'api' ? (eu ? 'A model API with EU data residency' : 'A model API') : 'Serverless inference or a rented GPU'
  return <>
    <Slider label="Requests per month" value={req} show={`${req}k`} min={10} max={3000} step={10} onChange={setReq} />
    <div className="words"><Toggle on={eu} set={setEu}>Data must stay in the EU</Toggle><Toggle on={control} set={setControl}>We need full control of the model</Toggle></div>
    <Bars rows={[{ label: 'Model API', value: api, text: `€${api.toFixed(0)}`, win: cheaper === 'api' }, { label: 'Own GPU', value: gpu, text: `€${gpu.toFixed(0)}`, win: cheaper === 'gpu' }]} />
    <Result tone="good" title={`Suggested: ${pick}`}>
      {cheaper === 'api' ? 'At this volume, paying per request is cheaper and needs no setup.' : 'At this volume, a GPU that is busy all month costs less than paying per request.'} {control ? 'Full control means running the model yourself.' : ''}
    </Result>
    <p className="hint">Slide the volume up to find the crossover point. Illustrative prices.</p>
  </>
}
