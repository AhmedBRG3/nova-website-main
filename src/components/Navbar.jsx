// ─────────────────────────────────────────
//  Navbar
//  Logo, the menu (see menuItems) and the "Talk to us" button (Contact
//  page). Below 1360px wide the menu moves into a drawer.
// ─────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useScrollEngine from '../hooks/useScrollEngine';
import useMagnet from '../hooks/useMagnet';
import NovaLogo from './NovaLogo';
import { NAV_LINKS } from '../data';
import { menuPages, sectionHref } from '../data/caseStudies';

/**
 * The menu: the fixed tabs (About 10, Work 30) and the page tabs set in
 * /admin → Pages (live pages only, max 5), sorted by their order number —
 * About · Services · Work · Full Package. On a tie the fixed tab comes first.
 * About opens the About page while it is live, otherwise the "Why NOVA"
 * section of the home page.
 */
export function menuItems() {
  return [
    ...NAV_LINKS.map((l) => ({ label: l.label, to: l.to || sectionHref(`#${l.anchor}`), order: l.order, fixed: 0 })),
    ...menuPages('top').map((p) => ({ label: p.menu.label, to: `/${p.slug}`, order: p.menu.order ?? 50, fixed: 1 })),
  ].sort((a, b) => a.order - b.order || a.fixed - b.fixed);
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const ctaRef = useMagnet();
  const location = useLocation();
  const items = menuItems();
  const current = (to) => (to === location.pathname ? 'page' : undefined);
  // A tab like Services also shows as active on the pages inside its folder (/services/brand-identity).
  const inside = (to) => to !== '/' && location.pathname.startsWith(`${to}/`);
  const links = items.map(({ label, to }) => (
    <li key={to}>
      <Link to={to} onClick={() => setMenuOpen(false)} aria-current={current(to) || (inside(to) ? 'true' : undefined)}>{label}</Link>
    </li>
  ));

  useScrollEngine(({ sy }) => setScrolled(sy > 60));

  // Close the drawer on route change and stop body scroll while it's open.
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    document.body.classList.toggle('nav-open', menuOpen);
  }, [menuOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      <nav aria-label="Main navigation" className={`site-nav${scrolled ? ' sc' : ''}${items.length > 4 ? ' nav-many' : ''}`}>
        <Link to="/" aria-label="NOVA Home" className="nav-logo">
          <NovaLogo height={38} />
        </Link>

        <ul className="nav-links">{links}</ul>

        <Link ref={ctaRef} to="/contact" className="nav-cta" aria-current={current('/contact')}>Talk to us</Link>

        <button
          type="button"
          className={`nav-toggle${menuOpen ? ' open' : ''}`}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="nav-mobile-menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span /><span /><span />
        </button>
      </nav>

      {/* Rendered as a sibling of <nav>, not a child — nav.sc's backdrop-filter
          (applied past 60px of scroll) establishes a new containing block for
          fixed-position descendants, which would collapse this drawer down to
          nav's own ~70px box instead of the full viewport. */}
      <div id="nav-mobile-menu" className={`nav-mobile${menuOpen ? ' open' : ''}`}>
        <ul>{links}</ul>
        <Link to="/contact" onClick={() => setMenuOpen(false)} className="nav-mobile-cta">Talk to us</Link>
      </div>
    </>
  );
}
