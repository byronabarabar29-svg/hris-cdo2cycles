import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/* After moving to another section (key changes), send focus to <main> so
   screen readers start at the new content, and scroll to the top, or to the
   #hash target when the link had one. Skipped on first render. */
export const useRouteFocus = (mainRef, key) => {
  const { hash } = useLocation()
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    mainRef.current?.focus({ preventScroll: true })
    let id = hash.slice(1)
    try { id = decodeURIComponent(id) } catch { /* malformed %-escape: use as-is */ }
    const target = id && document.getElementById(id)
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
    // Only the section key should trigger this; hash is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
