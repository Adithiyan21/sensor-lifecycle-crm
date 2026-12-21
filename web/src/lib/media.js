import { useEffect, useState } from 'react'

function useMedia(query, fallback = false) {
  const get = () => (typeof window === 'undefined' ? fallback : window.matchMedia(query).matches)
  const [match, setMatch] = useState(get)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')
export const useIsMobile = () => useMedia('(max-width: 767px)')

let webglOk
function hasWebGL() {
  if (webglOk !== undefined) return webglOk
  try {
    const c = document.createElement('canvas')
    webglOk = !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    webglOk = false
  }
  return webglOk
}

/** 3D only on ≥768px, with motion allowed and WebGL available. Otherwise show photos. */
export function useCan3D() {
  const mobile = useIsMobile()
  const reduced = useReducedMotion()
  return !mobile && !reduced && hasWebGL()
}
