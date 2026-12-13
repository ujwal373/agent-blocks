import type { NodeProps } from '@xyflow/react'
import { Handle, Position, useReactFlow } from '@xyflow/react'
import { BLOCKS, GROUP_COLOUR, GROUP_NAME, isMath } from '../data/blocks'
import type { BlockNode as BN } from './graph'
import { useHint } from './hint'
import { MathBody, SamplerBody } from './MathBody'
import { useMode } from './mode'

export function cfgSummary(cfg: Record<string, unknown>) {
  return Object.entries(cfg).filter(([, v]) => String(v).length < 16).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(', ')
}

export function BlockNode({ id, data }: NodeProps<BN>) {
  const mode = useMode()
  const hinted = useHint() === data.kind
  const t = BLOCKS[data.kind]
  const math = isMath(data.kind)
  const dial = data.kind === 'sampler'
  const { deleteElements } = useReactFlow()
  const name = mode === 'explore' ? t.name : t.real
  return (
    <div className={'blk' + (math ? ' math' : dial ? ' dialblk' : '') + (data.lit ? ' lit' : '') + (hinted ? ' hinted' : '')}>
      {hinted && <span className="look" aria-hidden="true">look here</span>}
      {t.hasIn && <Handle type="target" position={Position.Left} />}
      <span className="tag" style={{ background: GROUP_COLOUR[t.g] }}>{mode === 'explore' ? t.real : GROUP_NAME[t.g]}</span>
      <button className="blk-x nodrag" aria-label={`Remove ${name}`} title="Remove this block and its wires" onClick={e => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }) }}>✕</button>
      <b>{mode === 'explore' ? t.name : t.real}</b>
      {mode === 'build' && !math && !dial && <small>{cfgSummary(t.cfg)}</small>}
      {math && <MathBody id={id} kind={data.kind} m={data.m} />}
      {dial && <SamplerBody />}
      {data.out && !math && <div className="out">{data.out}</div>}
      {t.hasOut && <Handle type="source" position={Position.Right} />}
    </div>
  )
}
