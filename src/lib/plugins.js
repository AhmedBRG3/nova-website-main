// ─────────────────────────────────────────
//  Plugins: ad / analytics pixels and custom code set in
//  /admin → Plugins & tracking (/content/plugins.json).
//
//  Nothing that tracks visitors loads until they press Accept in the
//  cookie bar (CookieBanner.jsx). The choice is kept in this browser for
//  180 days; "Cookie settings" in the footer reopens the bar.
//  Each pixel is the platform's official loader, written out here so a
//  pixel ID — re-checked against ID_RULES (same patterns as
//  admin/views/plugins.php) — is the only value that comes from content.
//  The site changes pages without reloading, so trackPageView() sends
//  Meta / TikTok / Snapchat a page view on every route change, and pushes
//  a `nova_page_view` event for Google Tag Manager. GA4 counts these
//  itself (Enhanced measurement → browser history events).
// ─────────────────────────────────────────
import { PLUGINS, SITE } from '../data/caseStudies';

const bookingUrl = () => (typeof SITE.contactPage?.bookingUrl === 'string' ? SITE.contactPage.bookingUrl : '');

const ID_RULES = {
  gtm: /^GTM-[A-Z0-9]{4,10}$/,
  ga4: /^G-[A-Z0-9]{4,12}$/,
  googleAds: /^AW-[0-9]{6,12}$/,
  meta: /^[0-9]{10,20}$/,
  tiktok: /^[A-Z0-9]{15,25}$/,
  snap: /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,
  linkedin: /^[0-9]{4,10}$/,
  clarity: /^[a-z0-9]{6,16}$/,
};
const CONSENT_KEY = 'nova-consent';
const CONSENT_DAYS = 180;

const pluginId = (k) => {
  const v = PLUGINS?.[k];
  return typeof v === 'string' && ID_RULES[k].test(v) ? v : '';
};
const customCode = (k) => (typeof PLUGINS?.[k] === 'string' ? PLUGINS[k].trim() : '');
const customNeedsConsent = () => PLUGINS?.customNeedsConsent !== false;
const hasCustom = () => !!(customCode('headCode') || customCode('bodyCode'));

/** True when something on the site waits for consent (then the cookie bar is shown). */
export function needsConsent() {
  return Object.keys(ID_RULES).some(pluginId) || (hasCustom() && customNeedsConsent());
}

/** 'granted' | 'denied' | null (not asked yet, or asked over 180 days ago). */
export function consent() {
  try {
    const c = JSON.parse(localStorage.getItem(CONSENT_KEY));
    if ((c?.v === 'granted' || c?.v === 'denied') && Date.now() - c.t < CONSENT_DAYS * 864e5) return c.v;
  } catch { /* storage blocked or empty */ }
  return null;
}

function remember(v) {
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ v, t: Date.now() })); } catch { /* private mode: ask again next visit */ }
}

function addScript(src) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/**
 * Inserts pasted HTML (custom code) so its scripts run — innerHTML alone
 * would leave them inert — in order: an external script without async/defer
 * finishes loading (or fails, or 8 s pass) before the next node is added,
 * like in a static page.
 */
async function insertHtml(html, target) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  for (const node of [...tpl.content.childNodes]) {
    if (node.nodeName === 'NOSCRIPT') continue; // JS is running, so the fallback isn't needed
    if (node.nodeName !== 'SCRIPT') { target.appendChild(node); continue; }
    const s = document.createElement('script');
    for (const a of node.attributes) s.setAttribute(a.name, a.value);
    s.text = node.textContent;
    const waits = s.src && !node.hasAttribute('async') && !node.hasAttribute('defer');
    if (s.src) s.async = node.hasAttribute('async');
    // Wait for it like a page would, but never more than 8 s (a hung server mustn't block the rest).
    const loaded = waits ? new Promise((done) => { s.onload = done; s.onerror = done; setTimeout(done, 8000); }) : null;
    target.appendChild(s);
    if (loaded) await loaded;
  }
}

let customDone = false;
function loadCustom() {
  if (customDone) return;
  customDone = true;
  const head = customCode('headCode');
  const body = customCode('bodyCode');
  if (head) insertHtml(head, document.head).catch((e) => console.error('Custom <head> code failed:', e));
  if (body) insertHtml(body, document.body).catch((e) => console.error('Custom <body> code failed:', e));
}

let tracking = false;
function loadTracking() {
  if (tracking) return;
  tracking = true;
  const w = window;
  try {
    const gtm = pluginId('gtm');
    if (gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
    }

    const google = [pluginId('ga4'), pluginId('googleAds')].filter(Boolean);
    if (google.length) {
      w.dataLayer = w.dataLayer || [];
      // gtag must push the `arguments` object itself, as in Google's snippet.
      w.gtag = w.gtag || function gtag() { w.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
      w.gtag('js', new Date());
      google.forEach((id) => w.gtag('config', id));
      addScript(`https://www.googletagmanager.com/gtag/js?id=${google[0]}`);
    }

    const meta = pluginId('meta');
    if (meta) {
      if (!w.fbq) {
        const n = function fbq() { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; // eslint-disable-line prefer-rest-params
        w.fbq = n;
        if (!w._fbq) w._fbq = n;
        Object.assign(n, { push: n, loaded: true, version: '2.0', queue: [] });
        addScript('https://connect.facebook.net/en_US/fbevents.js');
      }
      w.fbq('init', meta);
      w.fbq('track', 'PageView');
    }

    const tiktok = pluginId('tiktok');
    if (tiktok) {
      w.TiktokAnalyticsObject = 'ttq';
      const ttq = (w.ttq = w.ttq || []);
      ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group',
        'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
      ttq.setAndDefer = (obj, m) => { obj[m] = (...args) => { obj.push([m, ...args]); }; };
      ttq.methods.forEach((m) => ttq.setAndDefer(ttq, m));
      ttq.instance = (name) => { const e = ttq._i[name] || []; ttq.methods.forEach((m) => ttq.setAndDefer(e, m)); return e; };
      ttq.load = (id, opts) => {
        const u = 'https://analytics.tiktok.com/i18n/pixel/events.js';
        ttq._i = ttq._i || {}; ttq._i[id] = []; ttq._i[id]._u = u;
        ttq._t = ttq._t || {}; ttq._t[id] = Date.now();
        ttq._o = ttq._o || {}; ttq._o[id] = opts || {};
        addScript(`${u}?sdkid=${id}&lib=ttq`);
      };
      ttq.load(tiktok);
      ttq.page();
    }

    const snap = pluginId('snap');
    if (snap) {
      if (!w.snaptr) {
        const a = function snaptr() { a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments); }; // eslint-disable-line prefer-rest-params
        a.queue = [];
        w.snaptr = a;
        addScript('https://sc-static.net/scevent.min.js');
      }
      w.snaptr('init', snap, {});
      w.snaptr('track', 'PAGE_VIEW');
    }

    const linkedin = pluginId('linkedin');
    if (linkedin) {
      w._linkedin_partner_id = linkedin;
      w._linkedin_data_partner_ids = w._linkedin_data_partner_ids || [];
      w._linkedin_data_partner_ids.push(linkedin);
      if (!w.lintrk) { w.lintrk = (a, b) => { w.lintrk.q.push([a, b]); }; w.lintrk.q = []; }
      addScript('https://snap.licdn.com/li.lms-analytics/insight.min.js');
    }

    const clarity = pluginId('clarity');
    if (clarity) {
      w.clarity = w.clarity || function clarity() { (w.clarity.q = w.clarity.q || []).push(arguments); }; // eslint-disable-line prefer-rest-params
      addScript(`https://www.clarity.ms/tag/${clarity}`);
    }
  } catch (e) {
    console.error('A tracking pixel failed to start:', e); // never take the site down with it
  }
  if (customNeedsConsent()) loadCustom();
}

/**
 * Analytics events from the content brief (GA4 names): generate_lead, whatsapp_click,
 * phone_click, email_click, book_call, case_study_view. Sent to GA4 / Google Ads (gtag)
 * and Tag Manager (dataLayer) — only once the visitor has accepted tracking.
 */
export function trackEvent(name, params = {}) {
  if (!tracking) return;
  const w = window;
  try {
    if ((pluginId('ga4') || pluginId('googleAds')) && w.gtag) w.gtag('event', name, params);
    if (pluginId('gtm') && w.dataLayer) w.dataLayer.push({ event: name, ...params });
    if (name === 'generate_lead' && pluginId('meta') && w.fbq) w.fbq('track', 'Lead');
  } catch { /* never break the page for analytics */ }
}

/** One listener for every WhatsApp, phone, email and booking link on the site. */
function trackClicks() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const booking = bookingUrl();
    const page = { page_path: window.location.pathname };
    if (/wa\.me\//.test(href)) trackEvent('whatsapp_click', page);
    else if (href.startsWith('tel:')) trackEvent('phone_click', page);
    else if (href.startsWith('mailto:')) trackEvent('email_click', page);
    else if (booking && href === booking) trackEvent('book_call', page);
  }, true);
}

/** Runs once after the content has loaded (main.jsx). */
export function startPlugins() {
  if (hasCustom() && !customNeedsConsent()) loadCustom();
  if (consent() === 'granted') loadTracking();
  trackClicks();
}

export function acceptTracking() {
  remember('granted');
  loadTracking();
}

/** Declining after accepting reloads the page, because scripts already running can't be unloaded. */
export function declineTracking() {
  remember('denied');
  if (tracking) window.location.reload();
}

/** A page view for each route change after the first (the pixels count the first page themselves). */
export function trackPageView() {
  if (!tracking) return;
  const w = window;
  try {
    if (pluginId('meta') && w.fbq) w.fbq('track', 'PageView');
    if (pluginId('tiktok') && w.ttq) w.ttq.page();
    if (pluginId('snap') && w.snaptr) w.snaptr('track', 'PAGE_VIEW');
    if (pluginId('gtm') && w.dataLayer) {
      w.dataLayer.push({ event: 'nova_page_view', page_path: w.location.pathname + w.location.search, page_title: document.title });
    }
  } catch { /* a pixel's own error must not break navigation */ }
}

/** Reopens the cookie bar ("Cookie settings" in the footer). */
export const openCookieSettings = () => window.dispatchEvent(new Event('nova:cookie-settings'));
