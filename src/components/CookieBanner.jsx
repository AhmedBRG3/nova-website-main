// ─────────────────────────────────────────
//  CookieBanner
//  Asks for consent before any pixel or tracking code loads (see
//  lib/plugins.js). Only shown when something is set up in
//  /admin → Plugins & tracking and the visitor hasn't chosen yet;
//  "Cookie settings" in the footer brings it back. Accept and Decline
//  are equally easy, and the site works the same either way.
//  It's a small non-blocking bar (not a dialog), so it never traps focus.
// ─────────────────────────────────────────
import { useEffect, useState } from 'react';
import { PLUGINS } from '../data/caseStudies';
import { acceptTracking, consent, declineTracking, needsConsent } from '../lib/plugins';
import RichText from './RichText';

const DEFAULT_TEXT = 'We use cookies to measure our ads and see how visitors use this site. You can accept or decline — the site works the same either way.';

export default function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!needsConsent()) return undefined;
    let timer;
    // First visit: wait until the preloader has finished, then a moment more.
    const waitForSite = () => {
      if (document.body.classList.contains('loaded')) timer = setTimeout(() => setOpen(true), 1400);
      else timer = setTimeout(waitForSite, 300);
    };
    if (consent() === null) waitForSite();
    const reopen = () => setOpen(true);
    window.addEventListener('nova:cookie-settings', reopen);
    return () => { clearTimeout(timer); window.removeEventListener('nova:cookie-settings', reopen); };
  }, []);

  // Slide in after mounting so the transition plays.
  useEffect(() => {
    if (!open) { setShown(false); return undefined; }
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, [open]);

  if (!open) return null;
  const choice = consent();
  const decide = (yes) => {
    if (yes) acceptTracking(); else declineTracking();
    setOpen(false);
  };
  const text = typeof PLUGINS.bannerText === 'string' && PLUGINS.bannerText.trim() ? PLUGINS.bannerText : DEFAULT_TEXT;

  return (
    <div className={`cookie-bar${shown ? ' is-in' : ''}`} role="region" aria-label="Cookie choice">
      <p className="cookie-eyebrow">Cookies</p>
      <RichText className="cookie-text" text={text} />
      {choice && <p className="cookie-now">Your current choice: {choice === 'granted' ? 'accepted' : 'declined'}.</p>}
      <div className="cookie-btns">
        <button type="button" className="cookie-btn" onClick={() => decide(false)}>Decline</button>
        <button type="button" className="cookie-btn cookie-yes" onClick={() => decide(true)}>Accept</button>
      </div>
    </div>
  );
}
