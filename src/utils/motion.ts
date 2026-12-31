const query = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

/** True when the visitor asked their system for less movement. Cheap enough to call every frame. */
export const prefersReducedMotion = () => query?.matches ?? false;
