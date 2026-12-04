import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import logo from "../../media/images/logo.png";

const LINKS = [
  { href: "/#why", label: "About" },
  { href: "/#roles", label: "Careers" },
  { href: "/#talent", label: "Contact" },
];

/** Public site header (.site-header in index.css, DESIGN.md §4 Navigation).
    Inline links at 1024px and up; below that they collapse behind a 44px menu
    button. Esc or a tap outside closes the menu and returns focus to the button;
    choosing a link or changing page closes it. */
export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);
  const { pathname, hash } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname, hash]);

  useEffect(() => {
    if (!open) return;
    const closeAndFocus = () => {
      setOpen(false);
      toggleRef.current?.focus();
    };
    const onKey = (event) => {
      if (event.key === "Escape") closeAndFocus();
    };
    const onPointer = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header
      ref={headerRef}
      className={`site-header site-header--fixed${open ? " is-open" : ""}`}
    >
      <Link to="/" className="site-name" onClick={close}>
        <img src={logo} alt="" className="site-name__logo" />
        CDO 2 Cycles
      </Link>

      <button
        ref={toggleRef}
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="nav-toggle__bar" />
        <span className="nav-toggle__bar" />
        <span className="nav-toggle__bar" />
      </button>

      <nav id="site-menu" aria-label="Main navigation">
        <NavLink to="/" end onClick={close}>
          Home
        </NavLink>
        {LINKS.map(({ href, label }) => (
          <a key={href} href={href} onClick={close}>
            {label}
          </a>
        ))}
        <NavLink to="/apply" className="cta" onClick={close}>
          Apply now
        </NavLink>
      </nav>
    </header>
  );
};
