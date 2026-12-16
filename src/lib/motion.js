export const motionDuration = {
  micro: 0.12,
  component: 0.16,
  screen: 0.2,
  progress: 0.55,
}

export const motionEase = [0.22, 1, 0.36, 1]

export const motionSpring = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
}

export const reducedMotion = typeof window !== 'undefined'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const standardTransition = reducedMotion
  ? { duration: 0 }
  : { duration: motionDuration.component, ease: motionEase }
