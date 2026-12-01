/** Contribute SSH launchers to the live terminal controller as launch-only targets. */

/** Plan A's controller config key; absent on older DSH versions. */
const LAUNCH_KEY = 'launchCandidates'
/** Older controller key used when launch-only targets are unavailable. */
const SHELL_KEY = 'shellCandidates'

/**
 * Keep one set of launcher paths in the terminal controller's launch-only list.
 *
 * The new-terminal shell menu and the "open a tab with an explicit shellPath"
 * path are different concerns: SSH hosts belong to the latter. Plan A therefore
 * registers launchers under `launchCandidates`, so `discoverShells` never offers
 * them while `userLaunch` still resolves them.
 *
 * A controller without `launchCandidates` (older DSH) receives the same paths in
 * `shellCandidates`; the Client half hides them from the shell menu until the
 * Host seam is available.
 */
export class LaunchTargets {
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

  /** @param {string[]} paths - complete set of launcher paths a tab may launch. */
  setAll(paths) {
    this.desired = new Set(paths)
    this.sync()
  }

  /** @returns {{ attached: boolean, mode: 'launch-candidates' | 'shell-candidates', size: number }} live state. */
  state() {
    return {
      attached: this.controller !== undefined,
      mode: this.#hiddenList() === undefined ? 'shell-candidates' : 'launch-candidates',
      size: this.desired.size,
    }
  }

  /** Remove every path this registry added. */
  clear() {
    const list = this.#list()
    if (list === undefined) {
      this.owned.clear()
      return
    }
    for (const candidate of this.owned) {
      const at = list.indexOf(candidate)
      if (at >= 0) list.splice(at, 1)
    }
    this.owned.clear()
  }

  /** Reconcile the contributed set with the live controller list. */
  sync() {
    const list = this.#list()
    if (list === undefined) {
      if (!this.warned && this.desired.size > 0) {
        this.warned = true
        this.warn('the terminal controller exposes no candidate list; SSH hosts cannot be launched')
      }
      return
    }
    for (const candidate of [...this.owned]) {
      if (this.desired.has(candidate)) continue
      const at = list.indexOf(candidate)
      if (at >= 0) list.splice(at, 1)
      this.owned.delete(candidate)
    }
    for (const candidate of this.desired) {
      if (this.owned.has(candidate)) continue
      if (!list.includes(candidate)) {
        list.push(candidate)
        this.owned.add(candidate)
      }
    }
  }

  /** @returns {string[] | undefined} Plan A's launch-only list when the controller supports it. */
  #hiddenList() {
    const list = this.controller?.config?.[LAUNCH_KEY]
    return Array.isArray(list) ? list : undefined
  }

  /** @returns {string[] | undefined} the list this controller resolves explicit shellPath values from. */
  #list() {
    const hidden = this.#hiddenList()
    if (hidden !== undefined) return hidden
    const list = this.controller?.config?.[SHELL_KEY]
    return Array.isArray(list) ? list : undefined
  }
}
