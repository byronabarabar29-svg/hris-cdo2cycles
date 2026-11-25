import { useRef } from 'react'
import { LuX } from 'react-icons/lu'
import { m, AnimatePresence, backdrop, drawer } from '../motion'
import { useMediaQuery, useModal } from './shell/useModal.js'
import './ResponsivePanel.css'

/* Detail panel for list + detail pages (DESIGN.md §5 HR: "detail side panel
   (desktop) or page (mobile)").
   - ≥1024px: a normal <aside> next to the list (always rendered, so it can show
     an empty "pick an item" state).
   - <1024px: nothing inline; when `open`, a full-height sheet slides in from the
     right so the details are not buried under a long list.

   Props: open, onClose, title (sheet heading + accessible name),
          className (desktop aside classes), children. */
export const ResponsivePanel = ({ open, onClose, title, className = '', children }) => {
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  if (isDesktop) {
    return <aside aria-label={title} className={className}>{children}</aside>
  }

  return (
    <AnimatePresence>
      {open && <Sheet key="sheet" title={title} onClose={onClose}>{children}</Sheet>}
    </AnimatePresence>
  )
}

const Sheet = ({ title, onClose, children }) => {
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  useModal(panelRef, { onClose, initialFocusRef: closeRef })

  return (
    <>
      <m.div className="detail-sheet__backdrop" aria-hidden="true" onClick={onClose} {...backdrop} />
      <m.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-sheet-title"
        className="detail-sheet"
        {...drawer('right')}
      >
        <div className="detail-sheet__head">
          <h2 id="detail-sheet-title" className="detail-sheet__title">{title}</h2>
          <button ref={closeRef} type="button" className="detail-sheet__close" aria-label="Close details" onClick={onClose}>
            <LuX aria-hidden="true" />
          </button>
        </div>
        <div className="detail-sheet__body">{children}</div>
      </m.div>
    </>
  )
}
