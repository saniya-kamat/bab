export type Level = 'none' | 'limited' | 'good'

export const LEVEL_TEXT: Record<Level, string> = {
  none: 'No rooms free',
  limited: 'Few rooms free',
  good: 'Many rooms free',
}

const LIMITED_SHARE = 0.3 // under 30% of a building's rooms free counts as "few"

/** red = none, yellow = few, green = many. Without a total, 1 or 2 free counts as few. */
export function availabilityLevel(free: number, total?: number): Level {
  if (free <= 0) return 'none'
  if (total && total > 0) return free / total < LIMITED_SHARE ? 'limited' : 'good'
  return free <= 2 ? 'limited' : 'good'
}
