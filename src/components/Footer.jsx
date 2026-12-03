// ─────────────────────────────────────────
//  Footer
//  Dimmed logo, the same links as the menu (+ Contact), the Facebook /
//  Instagram / LinkedIn icons (SocialLinks), the footer-only page links set
//  in /admin → Pages, the copyright and — when a pixel waits for consent —
//  "Cookie settings".
// ─────────────────────────────────────────
import { Link } from 'react-router-dom';
import NovaLogo from './NovaLogo';
import SocialLinks from './SocialLinks';
import { menuPages } from '../data/caseStudies';
import { menuItems } from './Navbar';
import { needsConsent, openCookieSettings } from '../lib/plugins';

export default function Footer() {
  const more = menuPages('footer');

  return (
    <footer role="contentinfo" className="light-section" aria-label="NOVA site footer">
      <NovaLogo height={30} dim dark />

      <div className="footer-links">
        {[...menuItems(), { label: 'Contact', to: '/contact' }].map(({ label, to }) => <Link key={to} to={to}>{label}</Link>)}
      </div>

      <SocialLinks className="footer-social" label="Follow NOVA" />

      {more.length > 0 && (
        <div className="footer-links footer-more">
          {more.map((p) => <Link key={p.slug} to={`/${p.slug}`}>{p.menu.label}</Link>)}
        </div>
      )}

      <span className="footer-end">
        <span className="footer-copy">© 2025 NOVA Marketing &amp; Events. All rights reserved.</span>
        {needsConsent() && <button type="button" className="footer-cookie" onClick={openCookieSettings}>Cookie settings</button>}
      </span>
    </footer>
  );
}
