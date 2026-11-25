/* JS mirror of the motion tokens in src/index.css (:root --duration-*, --ease-*).
   Motion needs numbers (seconds) and bezier arrays, so keep both files in sync. */

export const duration = {
  fast: 0.12, // hover, press, small state changes
  base: 0.18, // most enter/exit (cards, toasts, dropdowns, pages)
  slow: 0.24, // large surfaces only (drawer, side panel)
}

export const ease = {
  out: [0.2, 0, 0, 1], // entering: starts fast, settles gently
  in: [0.4, 0, 1, 1], // leaving: speeds up as it goes
}

/* Exits run ~20% faster than entrances so the UI feels responsive. */
export const exitDuration = (value) => Math.round(value * 0.8 * 1000) / 1000
