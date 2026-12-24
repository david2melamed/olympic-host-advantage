/** Designer tokens needed in script (SVG and WebGL). CSS has the same values in index.css. */
export const COLOR = {
  limestone: '#F4F1EA', limestoneDeep: '#EAE5DA', plinth: '#E3D8C6', plinthTop: '#EDE5D7', plinthEdge: '#D3C7B2',
  alabaster: '#FAF8F4', ink: '#141413', ink3: '#6E6B64', prussian: '#1B365D',
  hairline: '#DCD7CC', hairlineStrong: '#CFC9BC', shadow: '#5A4E3A', glass: '#F7F5EF', glassTint: '#E9E4D8',
  gold: '#D4B24C', silver: '#C9CCCE', bronze: '#8A6F52', stone: '#B4AFA4',
} as const

/** Medal proportions follow the approved hero render (disc about 9 times wider than thick). */
export const MEDAL = { radius: 0.5, thickness: 0.103, pitch: 0.105, bevel: 0.012, /** Chunkier on a phone, where a disc is only 45 px wide. */ pitchMobile: 0.15 } as const
export const MAX_DISCS = 32

export const PHYSICS = {
  step: 1 / 120,
  /** Slow devices catch up instead of playing in slow motion; the cost per step is tiny. */
  maxSubsteps: 36,
  gravity: 22, restitution: 0.18, spawnHeight: 2.2,
  stagger: 0.055, metalDelay: { gold: 0, silver: 0.12, bronze: 0.24, stone: 0 },
  /** Every drop settles inside this many seconds, however many medals fall. */
  settleWithin: 1.8,
  leave: 0.42,
} as const
