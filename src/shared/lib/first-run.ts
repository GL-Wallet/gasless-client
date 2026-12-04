/**
 * Set when the user leaves the first-run welcome in this session (create,
 * import, connect). While no wallet exists yet, Back to "/" shows that welcome
 * again instead of the wallet chooser (KEEP-LIST U13).
 */
let leftWelcome = false

export function markWelcomeLeft() {
  leftWelcome = true
}

export function hasLeftWelcome(): boolean {
  return leftWelcome
}
