import { createContext, useContext } from 'react'

// Shared explorer state. Fast-changing values (spread, dim, in-view) live in refs
// so the 3D scene can animate them every frame without React re-renders.
export const ExplorerContext = createContext(null)

export function useExplorer() {
  const ctx = useContext(ExplorerContext)
  if (!ctx) throw new Error('useExplorer must be used inside <ExplorerContext.Provider>')
  return ctx
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOutBack = (t) => {
  const c1 = 1.4
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}
export const clamp01 = (t) => Math.min(1, Math.max(0, t))
/** progress of t within [start, end] → 0..1 */
export const segment = (t, start, end) => clamp01((t - start) / (end - start))
