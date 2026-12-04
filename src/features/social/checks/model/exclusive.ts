// Module-scoped (survives the passcode screen's unmount/remount): one check
// creation at a time, so a double tap or a MainButton double fire cannot
// activate and fund two check addresses.
let creating = false

/** Runs `job` unless one is already running; resolves false when refused. */
export async function runExclusive(job: () => Promise<void>): Promise<boolean> {
  if (creating)
    return false
  creating = true
  try {
    await job()
    return true
  }
  finally {
    creating = false
  }
}
