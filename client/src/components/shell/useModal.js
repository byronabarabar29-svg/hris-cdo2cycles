import { useEffect, useRef, useSyncExternalStore } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/* Shared behavior for script-driven modals (drawer, detail sheet):
   focus moves in, Tab stays inside, Esc closes, page scroll is locked, and on
   close focus returns to what opened it, unless something else (e.g. a
   navigation) has already taken focus. Call it from the modal's own component
   so it runs on mount/unmount. */
export const useModal = (panelRef, { onClose, initialFocusRef, returnFocusTo }) => {
  // Latest onClose without re-running the effect (callers may pass inline functions).
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    const panel = panelRef.current
    const trigger = returnFocusTo?.current ?? document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    ;(initialFocusRef?.current ?? panel?.querySelector(FOCUSABLE))?.focus()

    const onKeyDown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); onCloseRef.current(); return }
      if (event.key !== 'Tab') return
      const nodes = panel?.querySelectorAll(FOCUSABLE)
      if (!nodes?.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      // Unmount happens after the exit animation; only restore focus if it is
      // still in the panel (or lost).
      const active = document.activeElement
      if (!active || active === document.body || panel?.contains(active)) {
        trigger?.focus?.({ preventScroll: true })
      }
    }
    // Mount/unmount only: refs are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/** Live media query match, e.g. useMediaQuery('(min-width: 1024px)'). */
export const useMediaQuery = (query) =>
  useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
