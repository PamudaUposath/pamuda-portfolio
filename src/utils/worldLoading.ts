/**
 * Real loading state of the 3D world, reported by the code that does the work
 * and read by the loading screen, which must not pull in three.js itself.
 */
export interface WorldLoading {
  /** The 3D code has been downloaded. */
  code: boolean;
  /** Share of textures and data files that have arrived. */
  assets: number;
  /** Shaders are compiled. */
  compiled: boolean;
  /** The first frames are on screen. */
  ready: boolean;
  failed: boolean;
}

let state: WorldLoading = { code: false, assets: 0, compiled: false, ready: false, failed: false };
const listeners = new Set<() => void>();

export const worldLoading = {
  get: () => state,
  update(change: Partial<WorldLoading>) {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
