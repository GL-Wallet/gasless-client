// Walt timing (spec 011): calm springs everywhere, one bouncy move.

/** Calm spring, no overshoot: every move except the success check. */
export const CALM_SPRING = { type: 'spring', bounce: 0, duration: 0.35 } as const
/** The success check pop: the one spring that overshoots. */
export const POP_SPRING = { type: 'spring', bounce: 0.45, duration: 0.5 } as const
