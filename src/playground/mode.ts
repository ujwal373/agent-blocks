import { createContext, useContext } from 'react'

export type Mode = 'explore' | 'build'
export const ModeContext = createContext<Mode>('explore')
export const useMode = () => useContext(ModeContext)
