export type LogoBrand = 'main' | 'fees'

export type LogoAnimation =
  | 'blueprint'
  | 'foundation'
  | 'forge'
  | 'loader'
  | 'modules'
  | 'doorway'
  | 'coins'

/** Animations eligible for the random pool. Blueprint is intentionally excluded. */
export const RANDOM_POOL: Record<LogoBrand, LogoAnimation[]> = {
  main: ['foundation', 'forge', 'loader', 'modules', 'doorway'],
  fees: ['foundation', 'forge', 'loader', 'coins', 'doorway'],
}

/** The welcome/intro animation. Always blueprint, never in the random pool. */
export const WELCOME_ANIMATION: LogoAnimation = 'blueprint'

/**
 * Pick a random animation for `brand` that is not `last`.
 * `last` is the previously played animation (persisted across reloads by the caller).
 * Math.random is intentionally used here; callers must invoke this from an effect
 * or event handler, never during render, to avoid hydration mismatches.
 */
export function pickAnimation(brand: LogoBrand, last: LogoAnimation | null): LogoAnimation {
  const pool = RANDOM_POOL[brand]
  const candidates = last === null ? pool : pool.filter((name) => name !== last)
  const index = Math.floor(Math.random() * candidates.length)
  return candidates[index]
}
