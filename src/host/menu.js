/** Contribute launchers to the live terminal shell menu. */

/**
 * Keep one set of launcher paths in `terminalController.config.shellCandidates`.
 *
 * The terminal controller reads that array on every shell discovery, so a
 * mutation is visible the next time the user opens the shell menu. Hosts are
 * added only when absent and removed only when this registry owns them.
 */
export class MenuRegistry {
  /**
   * @param {{ warn?: (message: string) => void }} [options] - diagnostics.
   */
  constructor(options = {}) {
    this.warn = options.warn ?? (() => {})
    this.controller = undefined
    this.owned = new Set()
    this.desired = new Set()
    this.warned = false
  }

  /** @param {object} controller - resolved terminal controller service. */
  attach(controller) {
    this.controller = controller
    this.sync()
  }

  /** @param {string[]} paths - complete set of launcher paths that should be offered. */
  setAll(paths) {
    this.desired = new Set(paths)
    this.sync()
  }

  /** @returns {{ attached: boolean, owned: string[], desired: number }} live state for diagnostics. */
  state() {
    return { attached: this.controller !== undefined, owned: [...this.owned], desired: this.desired.size }
  }

  /** Remove every path this registry added. */
  clear() {
    const candidates = this.#candidates()
    if (candidates === undefined) {
      this.owned.clear()
      return
    }
    for (const candidate of this.owned) {
      const at = candidates.indexOf(candidate)
      if (at >= 0) candidates.splice(at, 1)
    }
    this.owned.clear()
  }

  /** Reconcile the contributed set with the live candidate array. */
  sync() {
    const candidates = this.#candidates()
    if (candidates === undefined) {
      if (!this.warned && this.desired.size > 0) {
        this.warned = true
        this.warn('the terminal controller exposes no shellCandidates list; SSH hosts stay out of the terminal menu')
      }
      return
    }
    for (const candidate of [...this.owned]) {
      if (this.desired.has(candidate)) continue
      const at = candidates.indexOf(candidate)
      if (at >= 0) candidates.splice(at, 1)
      this.owned.delete(candidate)
    }
    for (const candidate of this.desired) {
      if (this.owned.has(candidate)) continue
      if (!candidates.includes(candidate)) {
        candidates.push(candidate)
        this.owned.add(candidate)
      }
    }
  }

  /** @returns {string[] | undefined} live candidate array, or undefined when unavailable. */
  #candidates() {
    const list = this.controller?.config?.shellCandidates
    return Array.isArray(list) ? list : undefined
  }
}
