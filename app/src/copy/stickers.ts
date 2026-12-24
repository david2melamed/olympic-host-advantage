import type { Anomaly } from '../types/olympics.ts'

/** Plaque wording. Hosts left out of clean mode all carry the same tag. */
export const anomalySticker = (a: Anomaly): string =>
  a.code === 'excluded' ? 'Odd Games' : a.label.replaceAll("'", '\u2019')
