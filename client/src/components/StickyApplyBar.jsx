import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { m, AnimatePresence, slideUp } from '../motion'
import './StickyApplyBar.css'

/** Phone/tablet sticky primary action (DESIGN.md §5: "sticky Apply button on
    mobile"). Hidden at 1024px and up, where the header shows "Apply now".
    It only appears while none of the `hideWhen` sections are on screen, so it
    never doubles up with the hero button or the role cards' own actions. */
export const StickyApplyBar = ({ to = '/apply', label = 'Apply now', hideWhen = [] }) => {
  const [visible, setVisible] = useState(false)
  const watchKey = hideWhen.join('|')

  useEffect(() => {
    const targets = watchKey.split('|').map((selector) => document.querySelector(selector)).filter(Boolean)
    if (!targets.length || !('IntersectionObserver' in window)) return undefined
    const onScreen = new Map()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => onScreen.set(entry.target, entry.isIntersecting))
      setVisible(![...onScreen.values()].some(Boolean))
    })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [watchKey])

  return (
    <AnimatePresence>
      {visible && (
        <m.div key="sticky-apply" className="sticky-apply" {...slideUp}>
          <Link to={to} className="sticky-apply__button">{label}</Link>
        </m.div>
      )}
    </AnimatePresence>
  )
}
