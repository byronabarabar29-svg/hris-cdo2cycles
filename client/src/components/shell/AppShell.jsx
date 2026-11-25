import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { LuMenu, LuX } from 'react-icons/lu'
import logo from '../../../media/images/logo.png'
import { m, AnimatePresence, backdrop, drawer, page } from '../../motion'
import { useRouteFocus } from './useRouteFocus.js'
import { useModal } from './useModal.js'
import './AppShell.css'

/* Responsive app frame for signed-in areas.
   - Phone  (<768px):     sticky top bar + hamburger that opens a left drawer.
   - Tablet (768–1023px): icon rail with short labels (no hover needed).
   - Desktop (≥1024px):   full sidebar with grouped sections.

   Props
   - navLabel: accessible name of the <nav> ("HR navigation").
   - brand:    { to, title, subtitle }
   - groups:   [{ label, items: [{ to, label, icon: Component, end? }] }]
   - footer:   [{ to?, onClick?, label, sub?, icon: node }]  account / log out
   - actions:  node shown on the right of the phone top bar (e.g. notifications)
   - pageKey:  changes when the user moves to another section; drives the page
               transition and focus reset. Child routes (e.g. /jobs/:id) should
               keep the same key so their parent page keeps its state. */
export const AppShell = ({ navLabel, brand, groups, footer = [], actions, pageKey, children }) => {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const toggleRef = useRef(null)
  const mainRef = useRef(null)

  const close = useCallback(() => setOpen(false), [])

  // Any navigation closes the drawer.
  useEffect(() => { setOpen(false) }, [location.pathname])

  useRouteFocus(mainRef, pageKey)

  // If the window grows past the phone breakpoint, the drawer is not needed.
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event) => event.matches && setOpen(false)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return (
    <div className="app-shell">
      <a className="shell-skip" href="#main">Skip to content</a>

      <header className="shell-topbar" inert={open}>
        <button
          ref={toggleRef}
          type="button"
          className="shell-icon-btn"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="shell-drawer"
          onClick={() => setOpen(true)}
        >
          <LuMenu aria-hidden="true" className="shell-icon" />
        </button>
        <Brand {...brand} />
        {actions && <div className="shell-topbar__actions">{actions}</div>}
      </header>

      <aside className="shell-sidebar">
        <Brand {...brand} />
        <ShellNav label={navLabel} groups={groups} />
        <ShellFooter items={footer} />
      </aside>

      <AnimatePresence>
        {open && (
          <Drawer
            key="drawer"
            onClose={close}
            returnFocusTo={toggleRef}
            brand={brand}
            navLabel={navLabel}
            groups={groups}
            footer={footer}
          />
        )}
      </AnimatePresence>

      <main id="main" ref={mainRef} tabIndex={-1} className="shell-main" inert={open}>
        <m.div key={pageKey} {...page}>{children}</m.div>
      </main>
    </div>
  )
}

const Brand = ({ to, title, subtitle }) => (
  <Link to={to} className="shell-brand">
    <img src={logo} alt="" className="shell-brand__logo" />
    <span className="shell-brand__text">
      <span className="shell-brand__title">{title}</span>
      {subtitle && <span className="shell-brand__subtitle">{subtitle}</span>}
    </span>
  </Link>
)

const ShellNav = ({ label, groups }) => (
  <nav aria-label={label} className="shell-nav">
    {groups.map((group) => (
      <div className="shell-nav__group" key={group.label}>
        <p className="shell-nav__heading">{group.label}</p>
        <ul className="shell-nav__list" aria-label={group.label}>
          {group.items.map(({ to, label: itemLabel, icon: Icon, end }) => (
            <li key={to}>
              {/* NavLink sets aria-current="page"; CSS adds a bar + fill so the
                  current page is not shown by color alone. */}
              <NavLink to={to} end={end} className="shell-nav__link">
                <Icon aria-hidden="true" className="shell-icon" />
                <span className="shell-nav__label">{itemLabel}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </nav>
)

const ShellFooter = ({ items }) =>
  items.length > 0 && (
    <ul className="shell-footer" aria-label="Account">
      {items.map(({ to, onClick, label, sub, icon }) => {
        const content = (
          <>
            {icon}
            <span className="shell-nav__label">
              {label}
              {sub && <span className="shell-nav__sub">{sub}</span>}
            </span>
          </>
        )
        return (
          <li key={label}>
            {to ? (
              <NavLink to={to} className="shell-nav__link">{content}</NavLink>
            ) : (
              <button type="button" onClick={onClick} className="shell-nav__link">{content}</button>
            )}
          </li>
        )
      })}
    </ul>
  )

/* Modal drawer (focus, Esc, scroll lock: see useModal). The page behind is
   also made inert by AppShell while the drawer is open. */
const Drawer = ({ onClose, returnFocusTo, brand, navLabel, groups, footer }) => {
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  useModal(panelRef, { onClose, initialFocusRef: closeRef, returnFocusTo })

  return (
    <>
      <m.div className="shell-backdrop" aria-hidden="true" onClick={onClose} {...backdrop} />
      <m.div
        id="shell-drawer"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className="shell-drawer"
        {...drawer('left')}
      >
        <div className="shell-drawer__head">
          <Brand {...brand} />
          <button ref={closeRef} type="button" className="shell-icon-btn" aria-label="Close menu" onClick={onClose}>
            <LuX aria-hidden="true" className="shell-icon" />
          </button>
        </div>
        <ShellNav label={navLabel} groups={groups} />
        <ShellFooter items={footer} />
      </m.div>
    </>
  )
}
