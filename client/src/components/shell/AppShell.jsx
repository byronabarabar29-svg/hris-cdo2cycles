import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { LuMenu, LuChevronsLeft, LuChevronsRight, LuSearch, LuX } from 'react-icons/lu'
import logo from '../../../media/images/logo.png'
import { m, AnimatePresence, backdrop, drawer, page } from '../../motion'
import { useRouteFocus } from './useRouteFocus.js'
import { useModal } from './useModal.js'
import './AppShell.css'

/* Responsive app frame for signed-in areas.
   - Phone  (<768px):     sticky top bar + hamburger that opens a left drawer.
   - Tablet (768–1023px): icon rail with short labels (no hover needed).
   - Desktop (≥1024px):   full sidebar with grouped sections.

   Sidebar: the user can collapse it to icons (tablet and up); the choice is
   remembered in localStorage.

   Props
   - navLabel: accessible name of the <nav> ("HR navigation").
   - brand:    { to, title, subtitle }
   - groups:   [{ label, items: [{ to, label, icon: Component, end? }] }]
   - footer:   [{ to?, onClick?, label, sub?, icon: node }]  account / log out
   - actions:  node for the right of the header / phone top bar (e.g. the notification bell)
   - search:   ({ autoFocus, onDone }) => node. Header search on tablet/desktop;
               on phones a search button turns the top bar into the search field.
   - pageKey:  changes when the user moves to another section; drives the page
               transition and focus reset. Child routes (e.g. /jobs/:id) should
               keep the same key so their parent page keeps its state. */
const COLLAPSE_KEY = 'shell.sidebar.collapsed'
const readCollapsed = () => {
  try { return localStorage.getItem(COLLAPSE_KEY) === 'true' } catch { return false }
}

/** True from the tablet breakpoint up. Only one of the phone top bar / desktop header is rendered, so the bell polls once. */
const useWide = () => {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event) => setWide(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return wide
}

export const AppShell = ({ navLabel, brand, groups, footer = [], actions, search, pageKey, children }) => {
  const [open, setOpen] = useState(false)
  const [phoneSearch, setPhoneSearch] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const wide = useWide()
  const location = useLocation()
  const toggleRef = useRef(null)
  const mainRef = useRef(null)

  const close = useCallback(() => setOpen(false), [])

  // Any navigation closes the drawer and the phone search.
  useEffect(() => { setOpen(false); setPhoneSearch(false) }, [location.pathname])

  const toggleCollapsed = () => setCollapsed((value) => {
    try { localStorage.setItem(COLLAPSE_KEY, String(!value)) } catch { /* private mode: keep it for this visit */ }
    return !value
  })
  const CollapseIcon = collapsed ? LuChevronsRight : LuChevronsLeft

  useRouteFocus(mainRef, pageKey)

  // If the window grows past the phone breakpoint, the drawer is not needed.
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event) => event.matches && setOpen(false)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return (
    <div className="app-shell" data-collapsed={collapsed}>
      <a className="shell-skip" href="#main">Skip to content</a>

      {!wide && <header className={`shell-topbar${phoneSearch ? ' shell-topbar--search' : ''}`} inert={open}>
        {phoneSearch ? (
          <>
            <div className="shell-topbar__search">{search?.({ autoFocus: true, onDone: () => setPhoneSearch(false) })}</div>
            <button type="button" className="shell-icon-btn" aria-label="Close search" onClick={() => setPhoneSearch(false)}>
              <LuX aria-hidden="true" className="shell-icon" />
            </button>
          </>
        ) : (
          <>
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
            <div className="shell-topbar__actions">
              {search && (
                <button type="button" className="shell-icon-btn" aria-label="Search" onClick={() => setPhoneSearch(true)}>
                  <LuSearch aria-hidden="true" className="shell-icon" />
                </button>
              )}
              {actions}
            </div>
          </>
        )}
      </header>}

      <div className="shell-sidebar-wrap">
        <aside className="shell-sidebar" id="shell-sidebar">
          <Brand {...brand} />
          <ShellNav label={navLabel} groups={groups} />
          <ShellFooter items={footer} />
        </aside>
        {/* Collapse button: sits on the sidebar's right edge and appears when the pointer is near
            the edge, or the button has keyboard focus (always shown on touch screens). */}
        <div className="shell-edge">
          <button
            type="button"
            className="shell-edge__btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="shell-sidebar"
            onClick={toggleCollapsed}
          >
            <CollapseIcon aria-hidden="true" className="shell-edge__icon" />
          </button>
        </div>
      </div>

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

      <div className="shell-content" inert={open}>
        {wide && (search || actions) && (
          <header className="shell-header">
            {search && <div className="shell-header__search">{search({})}</div>}
            {actions && <div className="shell-header__end">{actions}</div>}
          </header>
        )}
        <main id="main" ref={mainRef} tabIndex={-1} className="shell-main">
          <m.div key={pageKey} {...page}>{children}</m.div>
        </main>
      </div>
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
              <NavLink to={to} end={end} className="shell-nav__link" data-tip={itemLabel}>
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
              <NavLink to={to} className="shell-nav__link" data-tip={label}>{content}</NavLink>
            ) : (
              <button type="button" onClick={onClick} className="shell-nav__link" data-tip={label}>{content}</button>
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
