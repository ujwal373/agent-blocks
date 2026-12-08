import { Handle, Position } from '@xyflow/react'
import type { NodeProps } from '@xyflow/react'
import { BLOCKS, GROUP_COLOUR, GROUP_NAME } from '../data/blocks'
import type { BlockNode as BN } from './graph'
import { useHint } from './hint'
import { useMode } from './mode'

export function cfgSummary(cfg: Record<string, unknown>) {
  return Object.entries(cfg).filter(([, v]) => String(v).length < 16).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(', ')
}

export function BlockNode({ data }: NodeProps<BN>) {
  const mode = useMode()
  const hinted = useHint() === data.kind
  const t = BLOCKS[data.kind]
  return (
    <div className={'blk' + (data.lit ? ' lit' : '') + (hinted ? ' hinted' : '')}>
      {hinted && <span className="look" aria-hidden="true">look here</span>}
      {t.hasIn && <Handle type="target" position={Position.Left} />}
      <span className="tag" style={{ background: GROUP_COLOUR[t.g] }}>{mode === 'explore' ? t.real : GROUP_NAME[t.g]}</span>
      <b>{mode === 'explore' ? t.name : t.real}</b>
      {mode === 'build' && <small>{cfgSummary(t.cfg)}</small>}
      {data.out && <div className="out">{data.out}</div>}
      {t.hasOut && <Handle type="source" position={Position.Right} />}
    </div>
  )
}
