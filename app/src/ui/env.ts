import { useSyncExternalStore } from 'react'

const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
/** Live value: flips as soon as the system setting changes. */
export const usePrefersReducedMotion = () => useSyncExternalStore((cb) => {
  motion.addEventListener('change', cb)
  return () => motion.removeEventListener('change', cb)
}, () => motion.matches)

let size = { w: window.innerWidth, h: window.innerHeight }
export const useViewport = () => useSyncExternalStore((cb) => {
  const read = () => {
    if (size.w === window.innerWidth && size.h === window.innerHeight) return
    size = { w: window.innerWidth, h: window.innerHeight }
    cb()
  }
  window.addEventListener('resize', read)
  return () => window.removeEventListener('resize', read)
}, () => size)

export function hasWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}
