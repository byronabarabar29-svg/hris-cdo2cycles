/* Single entry point for animation. Import from here, never from 'motion/react'
   directly, so every component uses the same presets and the lightweight `m`. */
export { m, AnimatePresence, useReducedMotion } from 'motion/react'
export { MotionProvider } from './MotionProvider.jsx'
export * from './presets.js'
export { duration, ease } from './tokens.js'
