/* The standard motion presets. Use these instead of writing one-off animations.

   Usage (inside <MotionProvider>, which the app root already provides):
     import { m, AnimatePresence, fade, slideUp } from '../motion'
     <m.div {...slideUp}>…</m.div>

   Rules (see DESIGN.md §3.5):
   - Animate only opacity and transform (x, y, scale).
   - Enter with ease.out, exit with ease.in and a shorter duration.
   - No loops, no motion on first page load except the page preset.
   - Reduced motion is handled globally by <MotionProvider>; transforms are
     dropped and only opacity fades remain. */

import { duration, ease, exitDuration } from './tokens.js'

const enter = (d) => ({ duration: d, ease: ease.out })
const leave = (d) => ({ duration: exitDuration(d), ease: ease.in })

/* Spreadable props: <m.div {...fade}> */
const preset = (hidden, shown, d = duration.base) => ({
  initial: hidden,
  animate: { ...shown, transition: enter(d) },
  exit: { ...hidden, transition: leave(d) },
})

/** Plain opacity fade. Tooltips, inline messages, swapped content. */
export const fade = preset({ opacity: 0 }, { opacity: 1 })

/** Rise in 8px. Cards, toasts, banners, list items. */
export const slideUp = preset({ opacity: 0, y: 8 }, { opacity: 1, y: 0 })

/** Small scale-in from the trigger. Dropdowns, popovers, menus. */
export const pop = preset({ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }, duration.fast)

/** Dimmed layer behind drawers and dialogs. */
export const backdrop = preset({ opacity: 0 }, { opacity: 1 }, duration.slow)

/** Off-canvas drawer. side: 'left' | 'right'. */
export const drawer = (side = 'left') =>
  preset({ x: side === 'left' ? '-100%' : '100%' }, { x: 0 }, duration.slow)

/** Route change. Enter only (no exit) so navigation is never delayed. */
export const page = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: enter(duration.base) },
}

/** Staggered lists: parent gets `list`, each child gets `listItem`.
    Stagger is capped so long lists do not take long to appear. */
export const list = {
  initial: 'hidden',
  animate: 'shown',
  variants: {
    hidden: {},
    shown: { transition: { staggerChildren: 0.03, delayChildren: 0 } },
  },
}
export const listItem = {
  variants: {
    hidden: { opacity: 0, y: 8 },
    shown: { opacity: 1, y: 0, transition: enter(duration.base) },
  },
}

/** Expand/collapse (accordions, "show more"). Height animation is the one
    allowed exception to opacity/transform; keep the content small. */
export const collapse = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1, transition: enter(duration.base) },
  exit: { height: 0, opacity: 0, transition: leave(duration.base) },
  style: { overflow: 'hidden' },
}
