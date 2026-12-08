import { createContext, useContext } from 'react'
import type { BlockKind } from '../data/blocks'

/** The block kind the coach wants the learner to look at right now, so it can glow on the canvas. */
export const HintContext = createContext<BlockKind | null>(null)
export const useHint = () => useContext(HintContext)
