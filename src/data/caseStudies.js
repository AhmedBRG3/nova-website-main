// ─────────────────────────────────────────
//  Case studies for the Portfolio section.
//  Content lives in /content/work.json on the server and is
//  edited by the media buyer through /admin (public/admin/index.php),
//  so changes go live with no rebuild. loadContent() runs once
//  before React renders (see main.jsx) and fills the live bindings
//  below; every other module keeps importing the same names.
//  It also fetches /content/home.json and merges it into the
//  home-page copy in ./index.js (bundled defaults stay if it fails),
//  and loads the "Read more" section pages: /defaults/pages.json
//  (shipped with the code) merged by slug with /content/pages.json
//  (written by the admin's first save; may not exist yet), plus the
//  client logos (/content/logos.json) and plugin settings
//  (/content/plugins.json) — both optional.
// ─────────────────────────────────────────
import { applyHomeContent, NAV_LINKS, WORK_PHOTO_BY_BASE } from './index';

export let CASE_STUDIES = [];
export let PHOTO_TO_CASE_STUDY = {};
export let SEO_CONTENT = {
  home: { title: 'NOVA — Brand Activations, Events & Exhibitions in Cairo, Egypt', description: '', ogImage: '/og-image.jpg' },
  workDefaultDescription: '',
};

export function getCaseStudy(slug) {
  return CASE_STUDIES.find((c) => c.slug === slug);
}

/** Uploaded case-study photos by id, in the same shape as WORK_PHOTOS entries. */
let UPLOADED_PHOTOS = {};
/** Every case study's uploaded photos, in case-study order (shown first in the Portfolio grid). */
export let UPLOADED_CASE_PHOTOS = [];

/** A case-study photo: site photos (work-05) from the bundled manifest, uploaded ones (up-…) from work.json. */
export function getWorkPhoto(id) {
  return WORK_PHOTO_BY_BASE[id] || UPLOADED_PHOTOS[id];
}

function uploadedPhoto(p) {
  const widths = (Array.isArray(p?.widths) ? p.widths : []).filter(Number.isInteger).sort((a, b) => a - b);
  if (!/^up-[a-f0-9]{10}$/.test(p?.id) || !widths.length) return null;
  const set = (ext) => widths.map((w) => `/uploads/${p.id}-${w}.${ext} ${w}w`).join(', ');
  return {
    base: p.id,
    aspect: p.aspect > 0 ? p.aspect : 1.5,
    widths,
    srcSetWebp: p.webp === false ? '' : set('webp'),
    srcSetJpg: set('jpg'),
    fallback: `/uploads/${p.id}-${widths[widths.length - 1]}.jpg`,
  };
}

/**
 * Site text: the Home page and the copy on the Work and Contact pages.
 * /defaults/home.json (shipped, the content brief's copy) merged with
 * /content/home.json (saved in /admin → Site text). PHP twin: nova_load_site().
 */
export let SITE = { home: {}, workPage: {}, contactPage: {} };

/** Saved values win key by key and list item by list item (same rules as nova_merge_deep in admin/shared.php). */
export function mergeDeep(base, over) {
  if (Array.isArray(base) && Array.isArray(over)) {
    const out = [...base];
    over.forEach((v, i) => { out[i] = i in base ? mergeDeep(base[i], v) : v; });
    return out;
  }
  if (base && over && typeof base === 'object' && typeof over === 'object' && !Array.isArray(base) && !Array.isArray(over)) {
    const out = { ...base };
    Object.keys(over).forEach((k) => { out[k] = k in base ? mergeDeep(base[k], over[k]) : over[k]; });
    return out;
  }
  return over ?? base;
}

/** Work page filters. Keep in sync with NOVA_WORK_TYPES / NOVA_SECTORS in admin/shared.php. */
export const WORK_TYPES = { activations: 'Activations', events: 'Events & Conferences', stands: 'Exhibition Stands' };
export const SECTORS = { healthcare: 'Healthcare & Pharma', fmcg: 'FMCG & Retail', corporate: 'Corporate & Government', education: 'Education' };

/** A case study's type of work and sector: set in the admin, or sorted from its tag ("Pharma Congress · Exhibition Booth"). */
export function workKind(cs) {
  const tag = String(cs?.tag || '');
  const [first = '', second = ''] = tag.split('·').map((t) => t.trim());
  let type = cs?.type in WORK_TYPES ? cs.type : '';
  if (!type) {
    if (/booth|stand|pavilion/i.test(second || tag)) type = 'stands';
    else if (/conference|congress session|summit|launch|gala|event/i.test(second)) type = 'events';
    else if (/activation|experience|awareness|campaign|roadshow|sampling|pop-?up/i.test(second || tag)) type = 'activations';
  }
  let sector = cs?.sector in SECTORS ? cs.sector : '';
  if (!sector) {
    if (/pharma|health|medical|hospital/i.test(first)) sector = 'healthcare';
    else if (/retail|fmcg|consumer|outdoor|beauty|food/i.test(first)) sector = 'fmcg';
    else if (/public|government|ministry|corporate/i.test(first)) sector = 'corporate';
    else if (/education|school|university/i.test(first)) sector = 'education';
  }
  return { type, sector };
}

/** Client logos for the home "Trusted by" strip: [{ id, name, w, h, webp }]. */
export let CLIENT_LOGOS = [];

/** Only well-formed logo entries (home list in logos.json, or a page's own `logos`). */
export function cleanLogos(list) {
  return (Array.isArray(list) ? list : []).filter(
    (l) => /^logo-[a-f0-9]{10}$/.test(l?.id) && typeof l.name === 'string' && l.w > 0 && l.h > 0,
  );
}
/** Pixel IDs, cookie-bar text and custom code from /admin → Plugins & tracking (see lib/plugins.js). */
export let PLUGINS = {};

/** All section pages (enabled or not), defaults merged with live content. */
export let PAGES = [];

/** Live-content entries win field by field; pages only in the defaults are kept. */
export function mergePages(defaults, content) {
  const live = Object.fromEntries((Array.isArray(content) ? content : []).map((p) => [p.slug, p]));
  // A built-in page deleted in the admin is saved as { slug, deleted: true } and stays out.
  const merged = (Array.isArray(defaults) ? defaults : []).filter((d) => !live[d.slug]?.deleted).map((d) => ({ ...d, ...(live[d.slug] || {}) }));
  const known = new Set((Array.isArray(defaults) ? defaults : []).map((p) => p.slug));
  return [...merged, ...Object.values(live).filter((p) => !known.has(p.slug) && !p.deleted)];
}

/** A section page that is switched on, or undefined. */
export function getPage(slug) {
  return PAGES.find((p) => p.slug === slug && p.enabled);
}

export function enabledPages() {
  return PAGES.filter((p) => p.enabled);
}

/** The enabled page that expands a given home-page section anchor (e.g. 'about'). */
export function pageForSection(anchor) {
  return PAGES.find((p) => p.sectionAnchor === anchor && p.enabled);
}

/** Page tabs allowed besides the fixed About · Work tabs (the admin enforces the same cap). */
export const MAX_TOP_TABS = 5;

/**
 * Live pages placed in the 'top' menu or the 'footer' by the media buyer,
 * sorted by their order. About and Services are excluded: they already
 * own a base tab (see useSectionNav).
 */
export function menuPages(place) {
  const ownTab = new Set(NAV_LINKS.map((l) => l.anchor).filter(Boolean)); // About already has its own tab
  const list = PAGES
    .filter((p) => p.enabled && !ownTab.has(p.sectionAnchor) && p.menu?.place === place && p.menu?.label)
    .sort((a, b) => (a.menu.order ?? 50) - (b.menu.order ?? 50) || a.title.localeCompare(b.title));
  return place === 'top' ? list.slice(0, MAX_TOP_TABS) : list;
}

/**
 * Where a menu tab for a home section ('#about') should go: the section's
 * live page ('/about') if it has one, otherwise the section on the home page ('/#about').
 */
export function sectionHref(hash) {
  const page = pageForSection(hash.replace(/^#/, ''));
  return page ? `/${page.slug}` : `/${hash}`;
}

async function getJson(url) {
  // no-cache = always revalidate with the server, so admin edits show immediately.
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return res.json();
}

export async function loadContent() {
  const [seo, work, home, siteDefaults, pageDefaults, pageContent, logos, plugins] = await Promise.all([
    getJson('/content/seo.json').catch(() => null),
    getJson('/content/work.json').catch(() => []),
    getJson('/content/home.json').catch(() => null),
    getJson('/defaults/home.json').catch(() => null),
    getJson('/defaults/pages.json').catch(() => []),
    getJson('/content/pages.json').catch(() => []),
    getJson('/content/logos.json').catch(() => []),
    getJson('/content/plugins.json').catch(() => null),
  ]);
  if (seo) SEO_CONTENT = seo;
  SITE = mergeDeep({ home: {}, workPage: {}, contactPage: {} }, mergeDeep(siteDefaults || {}, home && typeof home === 'object' ? home : {}));
  CLIENT_LOGOS = cleanLogos(logos);
  PLUGINS = plugins && typeof plugins === 'object' && !Array.isArray(plugins) ? plugins : {};
  PAGES = mergePages(pageDefaults, pageContent);
  applyHomeContent(home);
  CASE_STUDIES = work
    .map((cs) => ({
      ...cs,
      photoAlts: Object.fromEntries(cs.photos.map((p) => [p.id, p.alt])),
      photos: cs.photos.map((p) => p.id),
    }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  PHOTO_TO_CASE_STUDY = Object.fromEntries(
    CASE_STUDIES.flatMap((cs) => cs.photos.map((base) => [base, cs.slug])),
  );
  UPLOADED_PHOTOS = Object.fromEntries(
    work.flatMap((cs) => cs.photos.map(uploadedPhoto).filter(Boolean)).map((p) => [p.base, p]),
  );
  UPLOADED_CASE_PHOTOS = [...new Set(CASE_STUDIES.flatMap((cs) => cs.photos))]
    .map((id) => UPLOADED_PHOTOS[id])
    .filter(Boolean);
}
