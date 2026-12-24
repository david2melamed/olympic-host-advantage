/** A short metallic clink per landing, synthesised, so nothing is downloaded. Silent until unmuted. */
let ctx: AudioContext | null = null
let last = 0

export function unlockSound(): void {
  ctx ??= new AudioContext()
  void ctx.resume()
}

export function clink(): void {
  if (!ctx || ctx.state !== 'running') return
  const now = ctx.currentTime
  if (now - last < 0.018) return
  last = now
  const pitch = 1 + (Math.random() - 0.5) * 0.12 // +-6%
  const out = ctx.createGain()
  out.gain.setValueAtTime(0.126, now) // -18 dBFS
  out.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
  out.connect(ctx.destination)
  for (const [f, level] of [[3150, 0.6], [5270, 0.3], [7480, 0.1]] as const) {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.frequency.value = f * pitch
    g.gain.value = level
    osc.connect(g).connect(out)
    osc.start(now)
    osc.stop(now + 0.17)
  }
}
