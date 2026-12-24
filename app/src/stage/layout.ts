import type { Mode } from '../state/machine.ts'

/**
 * One layout drives the DOM labels, the SVG stage and the WebGL camera.
 * The camera looks straight ahead with a shifted lens (like an architectural photograph), so
 * anything on the front plane z = FRONT maps linearly: x = cx + X*S, y = floorY - Y*S.
 */
export const FRONT = 0.75
const RISE = 0.27 // camera height as a share of its distance: how much of the plinth tops you see

export interface Layout {
  w: number; h: number; mobile: boolean
  S: number; cx: number; floorY: number
  fov: number; dist: number; camH: number
  /** Top of the free area under the header. */
  top: number
  annoTop: number; dockTop: number
  lever: { y: number; k: number }
  wall: { x: number; y: number; w: number; h: number; cols: number; rows: number }
}

export interface Point { x: number; y: number; s: number }

export function project(l: Layout, x: number, y: number, z: number): Point {
  const s = l.dist / (l.dist + FRONT - z)
  const horizon = l.floorY - l.camH * l.S
  return { x: l.cx + x * l.S * s, y: horizon + (l.camH - y) * l.S * s, s }
}

/** Tallest plinth plus 32 discs plus a little air. */
const HEADROOM = 5.25
const HEADROOM_MOBILE = 6.3
/** World width of the stage, including the gaps between plinths. */
export const PLINTH = {
  gap: 0.35, depth: 1.5, low: 1.05, high: 1.25,
  width: 3.6, podiumWidth: 3.6, podiumWidthMobile: 3.3,
  spread: 1.12, spreadMobile: 1.07,
} as const

export function computeLayout(w: number, h: number, mode: Mode, lever = mode === 'switch'): Layout {
  const mobile = w < 768
  // The wall is a catalogue: a long lens keeps every shelf at eye level.
  const fov = mode === 'wall' ? 7 : mobile ? 34 : 26
  const dockTop = mobile ? h - 126 : h - (h >= 1000 ? 104 : 88)
  const top = mobile ? 184 : h >= 1000 ? 96 : 88
  const base = { w, h, mobile, fov, cx: w / 2, dockTop, top, annoTop: 0, lever: { y: 0, k: 1 }, wall: { x: 0, y: 0, w: 0, h: 0, cols: 0, rows: 0 } }

  if (mode === 'wall') {
    const S = 100
    const margin = mobile ? 14 : w >= 1440 ? 48 : 40
    const y = mobile ? 176 : top + (h >= 1000 ? 96 : 78)
    const wall = { x: margin, y, w: w - margin * 2, h: dockTop - (mobile ? 8 : 18) - y, cols: mobile ? 5 : 11, rows: mobile ? 11 : 5 }
    const dist = h / (2 * Math.tan((fov * Math.PI) / 360) * S)
    return { ...base, S, floorY: y + wall.h, dist, camH: wall.h / 2 / S, wall }
  }

  const podium = mode === 'podium'
  const annoH = podium ? (mobile ? 74 : 92) : mobile ? 104 : 112
  const leverH = mobile && lever ? 76 : 0
  const gapToDock = mobile ? 10 : h >= 1000 ? 58 : 30
  const annoTop = dockTop - gapToDock - annoH
  const floorY = annoTop - (mobile ? 12 : 20) - leverH
  const headTop = podium ? top + (mobile ? 74 : 96) : top
  const units = podium ? (mobile ? PLINTH.podiumWidthMobile : PLINTH.podiumWidth) * 3 + PLINTH.gap * 2 : PLINTH.width * 2 + PLINTH.gap
  const wide = mobile ? (w * (podium ? 0.96 : 0.88)) / units : podium ? (w - 170) / units : w * 0.0645
  const S = Math.min(wide, (floorY - headTop) / (mobile ? HEADROOM_MOBILE : HEADROOM))
  const k = mobile ? 1.1 : Math.max(0.8, Math.min(1.05, S / 115))
  return {
    ...base, S, floorY, annoTop,
    dist: h / (2 * Math.tan((fov * Math.PI) / 360) * S),
    camH: (h / (2 * Math.tan((fov * Math.PI) / 360) * S)) * RISE,
    lever: { y: mobile ? floorY + 6 : floorY - 71 * k, k },
  }
}
