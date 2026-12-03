// End-to-end checks against the Apache preview (real .htaccess + PHP).
//   npm run build && npm run preview:apache && npm run test:admin
//   BASE=https://novaadv.com npm run test:admin -- --read-only   (live site, no logins/writes)
//
// Write tests use throwaway logins: this script rewrites .dev/apache-data/users.php
// (preview only) and prints the new passwords at the end. Content files in dist/
// are snapshotted first and restored afterwards.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const BASE = (process.env.BASE || 'http://localhost:8090').replace(/\/$/, '');
const READ_ONLY = process.argv.includes('--read-only');
const DATA = `${root}.dev/apache-data`;
const CONTENT = `${root}dist/content`;

let failures = 0;
const ok = (cond, msg, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${msg}${!cond && extra ? `\n    ${extra}` : ''}`);
  if (!cond) failures++;
};
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');

let cookie = '';
async function req(path, { method = 'GET', form } = {}) {
  const res = await fetch(BASE + path, {
    method,
    redirect: 'manual',
    headers: { ...(cookie ? { cookie } : {}), ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  // Login can send two session cookies (new session, then regenerated id); like a browser, keep the last.
  const sc = res.headers.getSetCookie().filter((c) => c.startsWith('nova_admin=')).pop();
  if (sc) cookie = sc.split(';')[0];
  return { status: res.status, location: res.headers.get('location') || '', text: await res.text() };
}
const csrfOf = (html) => (html.match(/name="csrf" value="([a-f0-9]+)"/) || [])[1];
/** All input/textarea name→value pairs of the first <form method="post"> containing `action`. */
function formFields(html) {
  const out = [];
  for (const m of html.matchAll(/<input type="(?:hidden|text|number)" name="([^"]+)"[^>]*?value="([^"]*)"/g)) out.push([unescape(m[1]), unescape(m[2])]);
  for (const m of html.matchAll(/<input type="text" name="([^"]+)" data-min[^>]*value="([^"]*)"/g)) out.push([unescape(m[1]), unescape(m[2])]);
  for (const m of html.matchAll(/<textarea name="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g)) out.push([unescape(m[1]), unescape(m[2])]);
  return Object.fromEntries(out);
}

// ── public, read-only checks ────────────────────────────────
const home = await req('/');
ok(home.status === 200, `/ → 200 (no redirect loop)`, `got ${home.status} ${home.location}`);
ok(/<title>[^<]{10,}<\/title>/.test(home.text), '/ has a title');
ok(/<div class="ssr">(<nav[^]*?<\/nav>)?<h1>/.test(home.text), '/ has crawlable H1 in .ssr (after the menu)');
ok(home.text.includes('application/ld+json') && home.text.includes('LocalBusiness'), '/ has LocalBusiness JSON-LD');
ok(home.text.includes(".js #root>.ssr{display:none}"), '/ hides crawler text when JS runs');

for (const [p, loc] of [['/index.html', '/'], ['/seo.php', '/']]) {
  const r = await req(p);
  ok(r.status === 301 && new URL(r.location, BASE).pathname === loc, `${p} → 301 ${loc}`, `got ${r.status} ${r.location}`);
}
const adminPage = await req('/admin/');
ok(adminPage.status === 200 && adminPage.text.includes('Log in'), '/admin/ shows login (not 403)', `got ${adminPage.status}`);

const work = JSON.parse((await req('/content/work.json')).text);
const cs = work[0];
const wp = await req(`/work/${cs.slug}`);
ok(wp.status === 200 && wp.text.includes(`<title>${cs.seoTitle.replace(/&/g, '&amp;')}`), `/work/${cs.slug} → 200 with its own title`);
const slash = await req(`/work/${cs.slug}/`);
ok(slash.status === 301 && slash.location.endsWith(`/work/${cs.slug}`), '/work/x/ → 301 /work/x', `got ${slash.status} ${slash.location}`);
for (const p of ['/work/does-not-exist', '/nothing-here']) ok((await req(p)).status === 404, `${p} → 404`);

const sm = await req('/sitemap.xml');
ok(sm.status === 200 && sm.text.includes('<urlset') && sm.text.includes(`/work/${cs.slug}`), '/sitemap.xml lists case studies');
ok((await req('/robots.txt')).text.includes('Sitemap:'), '/robots.txt references sitemap');
for (const p of ['/admin/data/users.php', '/admin/data/audit.log', '/admin/lib.php', '/admin/richtext.php', '/admin/photos.php', '/admin/views/home.php',
                 '/admin/views/logos.php', '/admin/views/plugins.php']) {
  const s = (await req(p)).status;
  ok(s === 403 || s === 404, `${p} is not served (${s})`);
}

const defaults = await req('/defaults/pages.json');
const DEFAULT_PAGES = defaults.status === 200 ? JSON.parse(defaults.text) : [];
ok(DEFAULT_PAGES.length >= 13 && DEFAULT_PAGES.some((p) => p.slug === 'services/brand-identity'), `/defaults/pages.json has the section + service pages (${DEFAULT_PAGES.length})`);
for (const p of ['/work', '/contact']) {
  const r0 = await req(p);
  ok(r0.status === 200 && /<title>[^<]{10,}<\/title>/.test(r0.text), `${p} → 200 with its own title`);
}
const wslash = await req('/work/');
ok(wslash.status === 301 && new URL(wslash.location, BASE).pathname === '/work', '/work/ → 301 /work (the photo folder doesn\'t get in the way)');
ok((await req('/work/work-01-420.jpg')).status === 200, 'photos in /work are still served');
ok(/<nav aria-label="Main navigation">.*href="\/work".*href="\/contact"/s.test(home.text), 'crawler HTML has the menu (Work, Contact …)');
{
  const nav = (home.text.match(/<nav aria-label="Main navigation">(.*?)<\/nav>/s) || [])[1] || '';
  const order = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  ok(order.slice(0, 4).join(' ') === '/about /services /work /full-marketing-package', 'top menu order: About · Services · Work · Full Package', order.join(' '));
}
// The enquiry form endpoint checks the brief's required fields.
const cf = async (body) => { const r1 = await fetch(`${BASE}/contact.php`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r1.status, json: await r1.json().catch(() => ({})) }; };
let cr = await cf({ name: 'Test', email: 'not-an-email' });
ok(cr.status === 422 && ['company', 'email', 'phone', 'type', 'consent'].every((f) => cr.json.fields.includes(f)), 'enquiry form: missing company, email, phone, project type and consent are refused', JSON.stringify(cr.json));
cr = await cf({ name: 'Test', company: 'X', email: 'a@b.co', phone: '+20 100 000 0000', type: 'Wedding', consent: true });
ok(cr.status === 422 && cr.json.fields.includes('type'), 'enquiry form: project types outside the list (e.g. weddings) are refused');
cr = await cf({ website: 'spam', name: 'Bot' });
ok(cr.status === 200 && cr.json.ok, 'enquiry form: the honeypot quietly drops bots');

if (READ_ONLY) finish();

// ── write tests (preview only) ───────────────────────────────
if (!BASE.includes('localhost') && !BASE.includes('127.0.0.1')) { console.error('Write tests only run against localhost.'); process.exit(1); }
const snapshot = Object.fromEntries(readdirSync(CONTENT).map((f) => [f, readFileSync(`${CONTENT}/${f}`)]));
const hadPages = existsSync(`${CONTENT}/pages.json`);
// Start from the shipped defaults even if pages were edited locally (restored from the snapshot at the end).
rmSync(`${CONTENT}/pages.json`, { force: true });
rmSync(`${CONTENT}/news.json`, { force: true }); // start with no news posts (the snapshot restores the local ones)
const pass = { admin: `admin-${Math.random().toString(36).slice(2)}`, mediabuyer: `buyer-${Math.random().toString(36).slice(2)}` };
execFileSync('php', [`${root}scripts/make-admin-user.php`, `--out=${DATA}/users.php`, `--admin=${pass.admin}`, `--mediabuyer=${pass.mediabuyer}`]);
const clearThrottle = () => readdirSync(DATA).filter((f) => f.startsWith('fail-')).forEach((f) => rmSync(`${DATA}/${f}`));
clearThrottle();

try {
  const bad = await req('/admin/', { method: 'POST', form: { action: 'login', user: 'mediabuyer', pass: 'wrong-password' } });
  ok(bad.text.includes('Wrong username or password'), 'wrong password rejected');
  // Docker Desktop's bind mount can serve the old users.php for a moment
  // after it is rewritten, so retry briefly before calling it a failure.
  let login;
  for (let i = 0; i < 4; i++) {
    login = await req('/admin/', { method: 'POST', form: { action: 'login', user: 'mediabuyer', pass: pass.mediabuyer } });
    if (login.status === 302) break;
    clearThrottle();
    await new Promise((r) => setTimeout(r, 1500));
  }
  ok(login.status === 302, 'mediabuyer logs in');
  if (login.status !== 302) throw new Error('Cannot log in — skipping write tests');

  ok((await req('/admin/', { method: 'POST', form: { action: 'save_home' } })).status === 403, 'POST without CSRF → 403');

  // Home text with links
  const textPage = await req('/admin/?view=text');
  const fields = formFields(textPage.text);
  ok(Object.keys(fields).length > 80 && 'home[services][3][link]' in fields && 'contactPage[bookingUrl]' in fields, `site text form has the Home, Work and Contact fields (${Object.keys(fields).length})`);
  const homeText = () => JSON.parse(readFileSync(`${CONTENT}/home.json`, 'utf8')).home || {};
  const linked = 'NOVA is a full-service marketing company with [exhibition stands](/#services) built in-house, trusted by [Pfizer](https://www.pfizer.com).';
  let r = await req('/admin/', { method: 'POST', form: { ...fields, 'home[text]': linked } });
  ok(r.status === 302, 'site text with links saves', r.text.match(/<li>[^<]+/g)?.join(' '));
  const after = await req('/');
  ok(after.text.includes('<a href="/#services">exhibition stands</a>'), 'internal link in crawler HTML');
  ok(after.text.includes('<a href="https://www.pfizer.com" target="_blank" rel="noopener">Pfizer</a>'), 'external link in crawler HTML');
  ok(homeText().text === linked, 'home.json updated live');
  ok(after.text.includes('<h3><a href="/services/brand-identity">Brand Identity &amp; Design</a></h3>') && after.text.includes('"@type":"FAQPage"'),
    'home crawler HTML: service cards link to the live pages, FAQs give FAQPage JSON-LD');
  r = await req('/admin/', { method: 'POST', form: { ...formFields((await req('/admin/?view=text')).text), 'home[services][0][link]': '/philosophy', 'contactPage[bookingUrl]': 'http://not-secure.example' } });
  ok(r.status === 200 && r.text.includes('https://') && !r.text.includes('there is no page'), 'booking link must be https; a card may point to a hidden page');
  r = await req('/admin/', { method: 'POST', form: { ...formFields((await req('/admin/?view=text')).text), 'home[services][0][link]': '/philosophy' } });
  ok(r.status === 302 && (await req('/')).text.includes('<h3>Marketing Strategy &amp; Consultancy</h3>'), 'a card for a hidden page is plain text, not a link');
  r = await req('/admin/', { method: 'POST', form: { ...formFields((await req('/admin/?view=text')).text), 'home[services][0][link]': '/no-such-page' } });
  ok(r.status === 200 && r.text.includes('there is no page /no-such-page'), 'a card pointing to a page that doesn\'t exist is refused');
  r = await req('/admin/', { method: 'POST', form: { ...formFields((await req('/admin/?view=text')).text), 'home[services][0][link]': '/services/marketing-strategy' } });

  for (const [bad, why] of [['[x](javascript:alert(1)) text here long enough', 'javascript: rejected'],
                            ['See [missing](/work/not-a-case) text here long enough', 'broken internal link rejected'],
                            ['See [x](#nowhere) section text here long enough', 'unknown #anchor rejected']]) {
    const f2 = formFields((await req('/admin/?view=text')).text);
    r = await req('/admin/', { method: 'POST', form: { ...f2, 'home[text]': bad } });
    ok(r.status === 200 && r.text.includes('Not saved'), why);
  }
  ok(homeText().text === linked, 'rejected saves left content unchanged');

  // Preview endpoint
  const pv = JSON.parse((await req('/admin/', { method: 'POST', form: { action: 'preview', csrf: csrfOf(textPage.text), text: 'a [b](https://c.com) d', min: '0', max: '100' } })).text);
  ok(pv.html.includes('<a href="https://c.com"'), 'live preview renders links');

  // Case study: summary link + slug lock for the editor
  const edit = await req(`/admin/?view=edit&slug=${cs.slug}`);
  const ef = formFields(edit.text);
  const photos = cs.photos;
  const form = new URLSearchParams({ ...ef, slug: 'hacked-slug', summary: `${cs.summary} Built in [our factory](/#services).` });
  form.delete('photo_id[]'); form.delete('photo_alt[]');
  photos.forEach((p) => { form.append('photo_id[]', p.id); form.append('photo_alt[]', p.alt); });
  r = await req('/admin/', { method: 'POST', form });
  ok(r.status === 302, 'case study saves', r.text.match(/<li>[^<]+/g)?.join(' '));
  ok((await req('/work/hacked-slug')).status === 404, 'mediabuyer cannot change the slug');
  const wp2 = await req(`/work/${cs.slug}`);
  ok(wp2.text.includes('<a href="/#services">our factory</a>'), 'case-study summary link in crawler HTML');
  ok(!/<meta name="description" content="[^"]*\]\(/.test(wp2.text) && !/"description":"[^"]*\]\(/.test(wp2.text), 'meta + JSON-LD have no link markup');

  // History → restore the home text
  const hist = await req('/admin/?view=history');
  const name = [...hist.text.matchAll(/name="name" value="([^"]+__home\.json)"/g)].pop()?.[1]; // oldest: before the first save
  ok(!!name, 'history lists the site text backup');
  r = await req('/admin/', { method: 'POST', form: { action: 'restore', csrf: csrfOf(hist.text), name } });
  ok(r.status === 302, 'restore succeeds');
  ok(homeText().text !== linked, 'restore brings back the previous text');

  // ── Built-in pages: the PDF pages ship live; older section pages ship hidden ──
  const pdfSlugs = DEFAULT_PAGES.filter((p) => p.enabled).map((p) => p.slug);
  ok(pdfSlugs.length === 10 && pdfSlugs.includes('about') && pdfSlugs.includes('services') && pdfSlugs.includes('services/exhibition-stands'), `the 9 PDF pages + the Services hub ship live (${pdfSlugs.join(', ')})`);
  const aboutPage = await req('/about');
  ok(aboutPage.status === 200 && aboutPage.text.includes('"@type":"AboutPage"') && (await req('/sitemap.xml')).text.includes('/about<'), '/about is live with AboutPage JSON-LD and in the sitemap');
  ok((await req('/philosophy')).status === 404 && !(await req('/sitemap.xml')).text.includes('/philosophy<'), 'hidden page /philosophy → 404, not in the sitemap');
  const list = await req('/admin/?view=pages');
  ok((list.text.match(/Hidden \(draft\)/g) || []).length === DEFAULT_PAGES.length - pdfSlugs.length, `admin lists ${DEFAULT_PAGES.length - pdfSlugs.length} hidden pages`);
  ok(!list.text.includes('reset_pdf_pages'), 'the editor gets no "Use the PDF version" button (admin only)');

  const pageForm = async (overrides = {}, blocks) => {
    const html = (await req('/admin/?view=page&slug=philosophy')).text;
    const f = new URLSearchParams({
      action: 'save_page', slug: 'philosophy', csrf: csrfOf(html),
      base_version: (html.match(/name="base_version" value="([^"]+)"/) || [])[1],
      enabled: '1', eyebrow: 'Our Philosophy', title: 'Imagination. Energy. Impact.',
      seoTitle: 'Our Philosophy | NOVA Marketing Company in Cairo, Egypt',
      seoDescription: 'How NOVA works: imagination before planning, energy in delivery and impact people remember, from one Cairo team with its own facility.',
      ...overrides,
    });
    for (const [type, text] of blocks) { f.append('block_type[]', type); f.append('block_text[]', text); }
    return f;
  };
  const goodBlocks = [
    ['h2', 'Who we are'],
    ['p', `A Cairo agency with its own factory. See the [${cs.client} build](/work/${cs.slug}).`],
    ['list', 'Honesty\nFast delivery\n[Talk to us](/contact)'],
  ];
  r = await req('/admin/', { method: 'POST', form: await pageForm({}, [...goodBlocks, ['p', 'See [brand reach](/brand-reach).']]) });
  ok(r.status === 200 && r.text.includes('is not a live page'), 'link to a hidden page is rejected');
  r = await req('/admin/', { method: 'POST', form: await pageForm({ base_version: 'stale' }, goodBlocks) });
  ok(r.status === 200 && r.text.includes('Someone saved this content'), 'stale form is refused (edit-conflict guard)');
  r = await req('/admin/', { method: 'POST', form: await pageForm({ slug: 'not-a-page' }, goodBlocks) });
  ok(r.status === 200 && r.text.includes('Unknown page'), 'cannot create or rename built-in pages');
  r = await req('/admin/', { method: 'POST', form: await pageForm({}, goodBlocks) });
  ok(r.status === 302, 'Philosophy page saved and switched on', r.text.match(/<li>[^<]+/g)?.join(' '));

  const philoLive = await req('/philosophy');
  ok(philoLive.status === 200 && philoLive.text.includes('<title>Our Philosophy | NOVA'), '/philosophy → 200 with its own title');
  ok(philoLive.text.includes('<h2>Who we are</h2>') && philoLive.text.includes(`<a href="/work/${cs.slug}">`) && philoLive.text.includes('<a href="/contact">'), '/philosophy crawler HTML has H2, internal links and the call to action');
  ok(philoLive.text.includes('"@type":"WebPage"') && philoLive.text.includes('BreadcrumbList'), '/philosophy has WebPage + breadcrumb JSON-LD');
  ok((await req('/sitemap.xml')).text.includes('/philosophy<'), 'live page is in the sitemap');
  ok((await req('/philosophy/')).location.endsWith('/philosophy'), '/philosophy/ → 301 /philosophy');

  // Site text may now link to /philosophy; then switching it off must be refused.
  let hf = formFields((await req('/admin/?view=text')).text);
  r = await req('/admin/', { method: 'POST', form: { ...hf, 'home[ctaText]': `${hf['home[ctaText]']} Read [our philosophy](/philosophy).` } });
  ok(r.status === 302, 'site text can link to a live page');
  r = await req('/admin/', { method: 'POST', form: await pageForm({ enabled: '' }, goodBlocks) });
  ok(r.status === 200 && r.text.includes("Can&#039;t switch this page off") && r.text.includes('Site text'), 'switching off a page that live content links to is refused');
  hf = formFields((await req('/admin/?view=text')).text);
  r = await req('/admin/', { method: 'POST', form: { ...hf, 'home[ctaText]': hf['home[ctaText]'].replace(' Read [our philosophy](/philosophy).', '') } });
  r = await req('/admin/', { method: 'POST', form: await pageForm({ enabled: '' }, goodBlocks) });
  ok(r.status === 302 && (await req('/philosophy')).status === 404, 'after removing the link, the page can be hidden again');
  ok(/__pages\.json"/.test((await req('/admin/?view=history')).text), 'history keeps page versions');


  // ── Page builder: new pages, nested URLs, hero, menu, new blocks ──
  const fieldsOf = (b) => ({ list: [(b.items || []).join('\n'), '', '', ''], steps: [(b.items || []).join('\n'), '', '', ''],
    faq: [b.q, b.a, '', ''], cta: [b.label, '', b.link, ''], image: [b.alt, '', '', b.image] }[b.type] || [b.text, '', '', '']);
  /** A save_page form built from a page object (same shape as defaults/pages.json). */
  const formFor = async (p, overrides = {}) => {
    const html = (await req(`/admin/?view=page&slug=${encodeURIComponent(p.slug)}`)).text;
    const h = p.hero || {}; const m = p.menu || {};
    const f = new URLSearchParams({
      action: 'save_page', slug: p.slug, csrf: csrfOf(html), base_version: (html.match(/name="base_version" value="([^"]+)"/) || [])[1],
      enabled: '1', eyebrow: p.eyebrow || '', title: p.title, seoTitle: p.seoTitle || '', seoDescription: p.seoDescription || '',
      readMoreLabel: p.readMoreLabel || '', hero_image: h.image || '', hero_sub: h.sub || '', hero_cta_label: h.ctaLabel || '',
      hero_cta_link: h.ctaLink || '', menu_place: m.place || 'none', menu_label: m.label || '', menu_order: String(m.order ?? 50), ...overrides,
    });
    (p.related || []).forEach((s) => f.append('related[]', s));
    for (const b of p.blocks) {
      const [t, a, l, ph] = fieldsOf(b);
      f.append('block_type[]', b.type); f.append('block_text[]', t); f.append('block_answer[]', a); f.append('block_link[]', l); f.append('block_photo[]', ph);
    }
    return f;
  };
  const errorsOf = (html) => (html.match(/<li>[^<]+/g) || []).join(' ');
  const pagesFile = () => (existsSync(`${CONTENT}/pages.json`) ? readFileSync(`${CONTENT}/pages.json`, 'utf8') : '');

  const before = pagesFile();
  const starter = await req('/admin/?view=page&slug=about&starter=1');
  ok(starter.text.includes('Nothing is saved yet') && starter.text.includes('A marketing company that plans it'), 'Load starter text fills the form with the PDF text');
  ok(pagesFile() === before, 'Load starter text does not save anything');

  const listHtml = (await req('/admin/?view=pages')).text;
  const create = async (slug, title = 'A test page') => req('/admin/', { method: 'POST', form: {
    action: 'create_page', csrf: csrfOf(listHtml), base_version: (listHtml.match(/name="base_version" value="([^"]+)"/) || [])[1], new_slug: slug, new_title: title } });
  for (const [slug, why] of [['Bad Slug', 'uppercase/space'], ['admin/x', 'reserved'], ['a/b/c', 'three levels'],
                             ['services/brand-identity', 'duplicate'], ['ab', 'too short'], ['services/-x-', 'stray dashes']]) {
    r = await create(slug);
    ok(r.status === 200 && r.text.includes('Not saved'), `new page address rejected: ${why} (${slug})`, errorsOf(r.text));
  }
  r = await create('services/test-page', 'Test page');
  ok(r.status === 302 && r.location.includes('view=page') && r.location.includes('done=created'), 'editor adds a new nested page', errorsOf(r.text));
  ok((await req('/services/test-page')).status === 404, 'a new page starts hidden (404)');

  const longH1 = 'Social media, ads, content and SEO that grow your business, not just your follower count.';
  const testPage = {
    slug: 'services/test-page', title: longH1, eyebrow: 'Test',
    seoTitle: 'Test page title for NOVA checks | NOVA',
    seoDescription: 'A test page created by the automated admin checks. It is removed again at the end of the run.',
    hero: { image: 'work-13', sub: 'Hero text with a [link](/#contact).', ctaLabel: 'Talk to our team', ctaLink: '/#contact' },
    menu: { place: 'footer', label: 'Test', order: 1 }, related: ['services/brand-identity'],
    blocks: [
      { type: 'p', text: 'Intro paragraph for the test page.' }, { type: 'h2', text: 'What we do' },
      { type: 'list', items: ['Brief: the goal and the date', 'Plain item'] },
      { type: 'steps', items: ['Discover: your business', 'Plan: one recommendation'] },
      { type: 'faq', q: 'How long does it take?', a: 'It depends on the scope. [Ask us](/#contact).' },
      { type: 'cta', label: 'See our philosophy', link: '/philosophy' },
      { type: 'image', image: 'work-02', alt: 'A congress booth built by NOVA' },
    ],
  };
  r = await req('/admin/', { method: 'POST', form: await formFor(testPage) });
  ok(r.status === 200 && !r.text.includes('Hero photo'), 'the hero has no photo setting any more (a posted photo is ignored)', errorsOf(r.text));
  ok(r.text.includes('is not a live page'), 'a button linking to a hidden page is rejected');
  testPage.hero.image = 'work-24';
  testPage.blocks[5].link = '/#contact';
  r = await req('/admin/', { method: 'POST', form: await formFor(testPage) });
  ok(r.status === 302, 'custom page with an 89-character H1 and no Read-more text goes live', errorsOf(r.text));

  const tp = await req('/services/test-page');
  ok(tp.status === 200 && tp.text.includes('<title>Test page title for NOVA checks | NOVA</title>'), '/services/test-page → 200 with its own title');
  ok(tp.text.includes('og:image" content="https://novaadv.com/og-image.jpg"') && !tp.text.includes('work-24'), 'pages share the site’s social image (no hero photo)');
  ok(tp.text.includes('"@type":"FAQPage"') && tp.text.includes('How long does it take?'), 'FAQ blocks produce FAQPage JSON-LD');
  ok(tp.text.includes('<ol><li>Discover: your business</li>') && tp.text.includes('alt="A congress booth built by NOVA"'), 'crawler HTML has steps and the photo with alt text');
  ok((await req('/sitemap.xml')).text.includes('/services/test-page<'), 'live nested page is in the sitemap');
  ok((await req('/services/test-page/x')).status === 404, 'three-level URL → 404');
  ok((await req('/services/test-page/')).location.endsWith('/services/test-page'), '/services/test-page/ → 301 without slash');


  // ── Photo uploads (hero backgrounds) ──
  const UPLOADS = `${root}dist/uploads`;
  /** A solid-colour test image made with PHP's GD. */
  const makeImg = (w, h, fmt = 'png') => execFileSync('php', ['-r',
    `$i=imagecreatetruecolor(${w},${h});imagefill($i,0,0,imagecolorallocate($i,180,40,40));ob_start();image${fmt}($i);echo ob_get_clean();`]);
  const upload = async (fields, file) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    if (file) fd.append('photo', new Blob([file.bytes], { type: file.type }), file.name);
    const res = await fetch(`${BASE}/admin/?upload=1`, { method: 'POST', headers: cookie ? { cookie } : {}, body: fd });
    return { status: res.status, json: await res.json().catch(() => ({ error: 'not JSON' })) };
  };
  const editCsrf = csrfOf((await req('/admin/?view=page&slug=services%2Ftest-page')).text);
  const png = { bytes: makeImg(1600, 900), type: 'image/png', name: 'hero.png' };
  let u = await upload({ action: 'upload_photo' }, png);
  ok(u.status === 403 && /Session expired/.test(u.json.error), 'upload without CSRF token is refused');
  u = await upload({ action: 'upload_photo', csrf: editCsrf }, { bytes: makeImg(1000, 800), type: 'image/png', name: 'small.png' });
  ok(u.status === 422 && /1000×800 px/.test(u.json.error), 'photo under 1400 px wide is refused', u.json.error);
  u = await upload({ action: 'upload_photo', csrf: editCsrf }, { bytes: Buffer.from('<?php echo "RAN"; ?>'), type: 'image/jpeg', name: 'evil.php.jpg' });
  ok(u.status === 422 && /isn't a JPG, PNG or WebP/.test(u.json.error), 'non-image disguised as .jpg is refused', u.json.error);
  u = await upload({ action: 'upload_photo', csrf: editCsrf }, { bytes: Buffer.alloc(3 * 1024 * 1024, 7), type: 'image/jpeg', name: 'huge.jpg' });
  ok(u.status === 422 && /larger than the server accepts/.test(u.json.error), 'photo over the server upload limit gets a clear message', u.json.error);

  u = await upload({ action: 'upload_photo', csrf: editCsrf }, png);
  const upId = u.json.id;
  ok(u.status === 200 && /^up-[a-f0-9]{10}$/.test(upId || ''), 'editor uploads a 1600×900 PNG', JSON.stringify(u.json));
  ok(JSON.stringify(u.json.widths) === '[420,800,1400]' && u.json.webp === true, 'upload is resized to 420/800/1400 jpg + webp (no upscaling to 2000)');
  const files = existsSync(UPLOADS) ? readdirSync(UPLOADS).filter((f) => f.startsWith(upId)) : [];
  ok(files.length === 6 && !files.some((f) => f.endsWith('.png')), `only generated files are stored (${files.join(', ')})`);
  const big = await upload({ action: 'upload_photo', csrf: editCsrf }, { bytes: makeImg(2400, 1350, 'jpeg'), type: 'image/jpeg', name: 'wide.jpg' });
  ok(big.status === 200 && big.json.widths.includes(2000), 'a 2400 px photo also gets a 2000 px size for large screens');
  u = await upload({ action: 'upload_photo', csrf: editCsrf, kind: 'photo' }, { bytes: makeImg(1000, 800), type: 'image/png', name: 'block.png' });
  const smallId = u.json.id;
  ok(u.status === 200 && JSON.stringify(u.json.widths) === '[420,800]', 'a 1000×800 photo is accepted for Photo blocks and case studies (420/800 sizes)', JSON.stringify(u.json));
  u = await upload({ action: 'upload_photo', csrf: editCsrf, kind: 'photo' }, { bytes: makeImg(700, 400), type: 'image/png', name: 'tiny.png' });
  ok(u.status === 422 && /800×450/.test(u.json.error), 'a photo under 800×450 is refused for Photo blocks', u.json.error);
  const served = await fetch(`${BASE}/uploads/${upId}-1400.jpg`);
  ok(served.status === 200 && served.headers.get('content-type') === 'image/jpeg', 'uploaded photo is served from /uploads');
  writeFileSync(`${UPLOADS}/evil.php`, '<?php echo "RAN"; ?>');
  writeFileSync(`${UPLOADS}/notes.txt`, 'x');
  for (const f of ['evil.php', 'notes.txt', '.htaccess']) {
    const r2 = await req(`/uploads/${f}`);
    ok(r2.status === 403 && !r2.text.includes('RAN'), `/uploads/${f} is not served or run (${r2.status})`);
  }
  ok((await req('/uploads/')).status === 403 || (await req('/uploads/')).status === 404, '/uploads/ has no file listing');

  const editHtml = (await req('/admin/?view=page&slug=services%2Ftest-page')).text;
  ok(!editHtml.includes('name="hero_image"') && !editHtml.includes('Background photo') && editHtml.includes('animated 3D scene'), 'page editor has no background photo section');
  ok(editHtml.includes(`<option value="${upId}">`), 'uploaded photos are offered in Photo blocks');
  ok(editHtml.includes('data-block-upload') && editHtml.includes(`<option value="${smallId}">`) && !editHtml.includes(`name="hero_image" value="${smallId}"`),
    'Photo blocks have an Upload button and list an 800 px upload');
  testPage.hero.image = upId;
  testPage.blocks.push({ type: 'image', image: big.json.id, alt: 'Uploaded wide photo of a stand' });
  r = await req('/admin/', { method: 'POST', form: await formFor(testPage) });
  ok(r.status === 302, 'page saves with an uploaded photo block', errorsOf(r.text));
  const tp2 = (await req('/services/test-page')).text;
  ok(!tp2.includes(`uploads/${upId}`), 'a hero photo posted anyway is not used');
  ok(tp2.includes(`<img src="/uploads/${big.json.id}-2000.jpg" alt="Uploaded wide photo of a stand"`), 'uploaded photo block is in the crawler HTML');
  const saved = JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8')).find((p) => p.slug === 'services/test-page');
  ok(!('image' in saved.hero) && !('widths' in saved.hero), 'saved hero keeps no photo');
  u = await upload({ action: 'delete_photo', csrf: editCsrf, id: upId });
  ok(u.status === 403 && /Only an admin/.test(u.json.error), 'editor cannot delete photos');

  // ── Case studies can use uploaded photos ──
  const csEdit = (await req(`/admin/?view=edit&slug=${cs.slug}`)).text;
  ok(csEdit.includes('data-work-upload') && csEdit.includes(`<option value="${smallId}">`), 'case-study editor has an Upload button and lists uploaded photos');
  const csForm = new URLSearchParams(formFields(csEdit));
  csForm.delete('photo_id[]'); csForm.delete('photo_alt[]');
  [{ id: smallId, alt: 'Uploaded test photo of a stand seen from the front' }, ...cs.photos].forEach((p) => { csForm.append('photo_id[]', p.id); csForm.append('photo_alt[]', p.alt); });
  r = await req('/admin/', { method: 'POST', form: csForm });
  ok(r.status === 302, 'case study saves with an uploaded main photo', errorsOf(r.text));
  const savedCs = JSON.parse(readFileSync(`${CONTENT}/work.json`, 'utf8')).find((c) => c.slug === cs.slug);
  const sp = savedCs.photos[0];
  ok(sp.id === smallId && JSON.stringify(sp.widths) === '[420,800]' && sp.webp === true && Math.abs(sp.aspect - 1.25) < 0.01 && !('widths' in savedCs.photos[1]),
    'uploaded case-study photo stores its sizes, WebP and shape (site photos stay {id, alt})', JSON.stringify(sp));
  const wp3 = (await req(`/work/${cs.slug}`)).text;
  ok(wp3.includes(`og:image" content="https://novaadv.com/uploads/${smallId}-800.jpg"`) && wp3.includes(`<img src="/uploads/${smallId}-420.jpg" alt="Uploaded test photo`),
    'uploaded case-study photo is the og:image and in the crawler HTML');

  // ── Client logos ──
  /** Test logos made with GD: transparent PNG, logo on white JPG, a photo, and one too small. */
  const makeLogo = (kind) => execFileSync('php', ['-r', {
    png: '$i=imagecreatetruecolor(600,240);imagealphablending($i,false);imagesavealpha($i,true);imagefill($i,0,0,imagecolorallocatealpha($i,0,0,0,127));imagefilledrectangle($i,100,60,499,179,imagecolorallocatealpha($i,20,60,160,0));ob_start();imagepng($i);echo ob_get_clean();',
    jpg: '$i=imagecreatetruecolor(900,450);imagefill($i,0,0,imagecolorallocate($i,255,255,255));imagefilledrectangle($i,200,150,699,299,imagecolorallocate($i,200,30,30));ob_start();imagejpeg($i,null,92);echo ob_get_clean();',
    photo: '$i=imagecreatetruecolor(800,400);for($x=0;$x<800;$x++)imageline($i,$x,0,$x,399,imagecolorallocate($i,intdiv($x*255,799),90,255-intdiv($x*255,799)));ob_start();imagejpeg($i);echo ob_get_clean();',
    tiny: '$i=imagecreatetruecolor(90,40);ob_start();imagepng($i);echo ob_get_clean();',
  }[kind]]);
  /** Alpha (0 opaque … 127 clear) and colour of one pixel of an uploaded logo. */
  const logoPixel = (id, x, y) => execFileSync('php', ['-r', `$i=imagecreatefrompng('${UPLOADS}/${id}.png');$c=imagecolorat($i,${x},${y});echo json_encode([($c>>24)&127,($c>>16)&255,($c>>8)&255,$c&255]);`]).toString();
  const uploadLogo = (fields, file) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    fd.append('logo', new Blob([file.bytes], { type: file.type }), file.name);
    return fetch(`${BASE}/admin/?upload=1`, { method: 'POST', headers: { cookie }, body: fd }).then(async (res) => ({ status: res.status, json: await res.json().catch(() => ({ error: 'not JSON' })) }));
  };
  let lp = await req('/admin/?view=logos');
  ok(lp.status === 200 && lp.text.includes('data-logo-upload') && lp.text.includes('No logos yet'), 'Client logos screen opens for the editor (no logos yet)');
  const logoCsrf = csrfOf(lp.text);
  const l1 = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: makeLogo('png'), type: 'image/png', name: 'brand-one.png' });
  ok(l1.status === 200 && /^logo-[a-f0-9]{10}$/.test(l1.json.id || '') && l1.json.w > 380 && l1.json.w <= 480 && l1.json.h <= 160 && l1.json.webp === true,
    `transparent PNG logo is trimmed to its edges (${l1.json.w}×${l1.json.h})`, JSON.stringify(l1.json));
  const l2 = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: makeLogo('jpg'), type: 'image/jpeg', name: 'brand-two.jpg' });
  ok(l2.status === 200 && l2.json.w === 480 && l2.json.h > 140, `logo on white (JPG) is trimmed and scaled to 480 px (${l2.json.w}×${l2.json.h})`, JSON.stringify(l2.json));
  const [corner, middle] = [JSON.parse(logoPixel(l2.json.id, 0, 0)), JSON.parse(logoPixel(l2.json.id, 240, Math.floor(l2.json.h / 2)))];
  ok(corner[0] === 127 && middle[0] === 0 && middle[1] > 180 && middle[2] < 70, 'its white background became transparent and the red logo stayed solid', JSON.stringify({ corner, middle }));
  let lu = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: makeLogo('photo'), type: 'image/jpeg', name: 'photo.jpg' });
  ok(lu.status === 422 && /background/.test(lu.json.error), 'a photo (no plain background) is refused as a logo', lu.json.error);
  lu = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: makeLogo('tiny'), type: 'image/png', name: 'tiny.png' });
  ok(lu.status === 422 && /90×40/.test(lu.json.error), 'a tiny logo is refused', lu.json.error);
  lu = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: Buffer.from('<svg onload="alert(1)"/>'), type: 'image/png', name: 'x.png' });
  ok(lu.status === 422 && /isn't a JPG, PNG or WebP/.test(lu.json.error), 'a non-image (SVG text) is refused as a logo', lu.json.error);
  for (const ext of ['png', 'webp']) {
    const res = await fetch(`${BASE}/uploads/${l1.json.id}.${ext}`);
    ok(res.status === 200 && res.headers.get('content-type') === `image/${ext}`, `uploaded logo is served as .${ext}`);
  }
  const logoForm = (rows, version = (lp.text.match(/name="base_version" value="([^"]+)"/) || [])[1]) => {
    const f = new URLSearchParams({ action: 'save_logos', csrf: logoCsrf, base_version: version });
    rows.forEach(([id, name]) => { f.append('logo_id[]', id); f.append('logo_name[]', name); });
    return f;
  };
  r = await req('/admin/', { method: 'POST', form: logoForm([[l1.json.id, 'X'], ['logo-0123456789', 'Ghost brand']]) });
  ok(r.status === 200 && r.text.includes('client name must be 2–60') && r.text.includes('file is missing'), 'logo list rejects a 1-letter name and a missing file', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: logoForm([[l2.json.id, 'Brand Two'], [l1.json.id, 'Brand One']]) });
  ok(r.status === 302, 'editor saves two logos', errorsOf(r.text));
  const logosJson = JSON.parse(readFileSync(`${CONTENT}/logos.json`, 'utf8'));
  ok(logosJson.length === 2 && logosJson[0].name === 'Brand Two' && logosJson[0].w === 480 && logosJson[1].webp === true, 'logos.json keeps the order, names, sizes and WebP');
  ok((await req('/')).text.includes('<h2>Trusted by</h2><ul><li>Brand Two</li><li>Brand One</li></ul>'), 'saved logos show in the Home strip right away (default minimum 1)');
  r = await req('/admin/', { method: 'POST', form: logoForm([[l1.json.id, 'Brand One']]) });
  ok(r.status === 200 && r.text.includes('Someone saved this content'), 'stale logo form is refused (edit-conflict guard)');
  lp = await req('/admin/?view=logos');
  ok(lp.text.includes(`value="${l2.json.id}"`) && lp.text.includes('value="Brand Two"'), 'saved logos show in the editor');

  // A logo can be linked to a client (one of the case studies): clicking it opens that case study.
  const linkCs = JSON.parse(readFileSync(`${CONTENT}/work.json`, 'utf8'))[0];
  ok(lp.text.includes('name="logo_case[]"') && lp.text.includes(`<option value="${linkCs.slug}" data-client="`), 'each logo has a Client drop-down listing the case-study clients');
  const linkedForm = (cases) => { const f = logoForm([[l2.json.id, 'Brand Two'], [l1.json.id, 'Brand One']]); cases.forEach((c) => f.append('logo_case[]', c)); return f; };
  r = await req('/admin/', { method: 'POST', form: linkedForm([linkCs.slug, 'no-such-case-study']) });
  ok(r.status === 200 && r.text.includes('that case study no longer exists'), 'a logo linked to an unknown case study is refused', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: linkedForm([linkCs.slug, '']) });
  ok(r.status === 302, 'a logo is linked to a client’s case study', errorsOf(r.text));
  const linkedJson = JSON.parse(readFileSync(`${CONTENT}/logos.json`, 'utf8'));
  ok(linkedJson[0].caseStudy === linkCs.slug && !('caseStudy' in linkedJson[1]), 'logos.json keeps the link (and none for the unlinked logo)', JSON.stringify(linkedJson));
  ok((await req('/')).text.includes(`<ul><li><a href="/work/${linkCs.slug}">Brand Two</a></li><li>Brand One</li></ul>`), 'Home crawler HTML links the logo to its case study');
  lp = await req('/admin/?view=logos');
  ok(lp.text.includes(`<option value="${linkCs.slug}" data-client="${linkCs.client.replace(/&/g, '&amp;')}" selected`), 'the editor shows the chosen client');
  { // Only an admin can delete case studies: try it in an admin session, then carry on as the editor.
    const editorCookie = cookie;
    cookie = '';
    await req('/admin/', { method: 'POST', form: { action: 'login', user: 'admin', pass: pass.admin } });
    const wl = (await req(`/admin/?view=edit&slug=${linkCs.slug}`)).text;
    r = await req('/admin/', { method: 'POST', form: { action: 'delete_work', slug: linkCs.slug, csrf: csrfOf(wl) } });
    ok(r.status === 200 && r.text.includes('Client logos (home): Brand Two') && (await req(`/work/${linkCs.slug}`)).status === 200, 'a case study a logo links to cannot be deleted', errorsOf(r.text));
    cookie = editorCookie;
  }
  r = await req('/admin/', { method: 'POST', form: logoForm([[l2.json.id, 'Brand Two'], [l1.json.id, 'Brand One']]) });
  ok(r.status === 302 && !('caseStudy' in JSON.parse(readFileSync(`${CONTENT}/logos.json`, 'utf8'))[0]), 'choosing “Not linked” removes the link', errorsOf(r.text));
  lp = await req('/admin/?view=logos');

  // Each page has its own logo strip (saved with the page); the home list stays separate.
  const hidden = (html, name) => (html.match(new RegExp(`name="${name}" value="([^"]+)"`)) || [])[1];
  const withLogos = async (pg, rows, over = {}) => {
    const f = await formFor(pg, over);
    rows.forEach(([id, name]) => { f.append('logo_id[]', id); f.append('logo_name[]', name); });
    return f;
  };
  const homeLogos = readFileSync(`${CONTENT}/logos.json`, 'utf8');
  const tpEdit = (await req(`/admin/?view=page&slug=${encodeURIComponent(testPage.slug)}`)).text;
  ok(tpEdit.includes('Clients strip on this page') && tpEdit.includes('data-logo-upload') && tpEdit.includes('name="logo_place"') && !tpEdit.includes(l1.json.id),
    'page editor has its own Client logos section (empty — not the home list)');
  r = await req('/admin/', { method: 'POST', form: await withLogos(testPage, [[l1.json.id, 'Page Brand A'], [l2.json.id, 'Page Brand B']], { logo_title: 'Brands we build for', logo_place: 'top' }) });
  ok(r.status === 302, 'a page saves with its own 2 logos', errorsOf(r.text));
  const tpSaved = JSON.parse(pagesFile()).find((p) => p.slug === testPage.slug);
  ok(tpSaved.logos.length === 2 && tpSaved.logos[0].name === 'Page Brand A' && tpSaved.logos[0].w === l1.json.w && tpSaved.logos[1].webp === true && tpSaved.logoTitle === 'Brands we build for' && tpSaved.logoPlace === 'top',
    'pages.json keeps the page’s logos (names, sizes, WebP), strip title and place', JSON.stringify(tpSaved.logos));
  ok(readFileSync(`${CONTENT}/logos.json`, 'utf8') === homeLogos, 'the home page logo list is not touched');
  const tpLive = (await req(`/${testPage.slug}`)).text;
  const stripAt = tpLive.indexOf('<h2>Brands we build for</h2><ul><li>Page Brand A</li><li>Page Brand B</li></ul>');
  ok(stripAt > 0 && stripAt < tpLive.indexOf('Intro paragraph for the test page'), 'the page’s crawler HTML lists its logos under the hero');

  // A page's strip can show client names picked from the case studies instead of logos.
  {
    const byClient = {};
    for (const c of work) (byClient[c.client.toLowerCase()] ||= []).push(c);
    const [a, b] = Object.values(byClient).map((l) => l[0]);
    const twin = Object.values(byClient).find((l) => l.length > 1);
    ok(tpEdit.includes('name="logo_mode" value="names"') && tpEdit.includes('data-names-manager') && tpEdit.includes(`<option value="${a.slug}">`), 'page editor offers “Client names” with a client drop-down');
    const withNames = async (slugs, over = {}) => { const f = await formFor(testPage, { logo_mode: 'names', logo_place: 'top', ...over }); slugs.forEach((s) => f.append('client_name[]', s)); return f; };
    r = await req('/admin/', { method: 'POST', form: await withNames([a.slug, 'no-such-case-study', ...(twin ? twin.slice(0, 2).map((c) => c.slug) : [])]) });
    ok(r.status === 200 && r.text.includes('no longer exists') && (!twin || r.text.includes('is chosen twice')), 'client names reject an unknown case study and the same client twice', errorsOf(r.text));
    r = await req('/admin/', { method: 'POST', form: await withNames([b.slug, '', a.slug]) });
    ok(r.status === 302, 'a page saves a strip of 2 client names', errorsOf(r.text));
    const named = JSON.parse(pagesFile()).find((p) => p.slug === testPage.slug);
    ok(named.logoMode === 'names' && named.clientNames.join() === `${b.slug},${a.slug}` && named.logos.length === 0, 'pages.json keeps the names in order and drops the uploaded logos', JSON.stringify([named.logoMode, named.clientNames, named.logos]));
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/'/g, '&#039;').replace(/"/g, '&quot;');
    ok((await req(`/${testPage.slug}`)).text.includes(`<ul><li><a href="/work/${b.slug}">${esc(b.client)}</a></li><li><a href="/work/${a.slug}">${esc(a.client)}</a></li></ul>`), 'crawler HTML lists the client names, each linked to its case study');
    const editor = (await req(`/admin/?view=page&slug=${encodeURIComponent(testPage.slug)}`)).text;
    ok(editor.includes('value="names" checked') && editor.includes(`<option value="${b.slug}" selected>`), 'the editor reopens in “Client names” with the chosen clients');
    const editorCookie = cookie; cookie = '';
    await req('/admin/', { method: 'POST', form: { action: 'login', user: 'admin', pass: pass.admin } });
    const wl = (await req(`/admin/?view=edit&slug=${a.slug}`)).text;
    r = await req('/admin/', { method: 'POST', form: { action: 'delete_work', slug: a.slug, csrf: csrfOf(wl) } });
    ok(r.status === 200 && r.text.includes('Client names on page'), 'a case study named in a page’s strip cannot be deleted', errorsOf(r.text));
    cookie = editorCookie;
    // Back to its logos for the checks below.
    r = await req('/admin/', { method: 'POST', form: await withLogos(testPage, [[l1.json.id, 'Page Brand A'], [l2.json.id, 'Page Brand B']], { logo_title: 'Brands we build for', logo_place: 'top' }) });
    ok(r.status === 302 && JSON.parse(pagesFile()).find((p) => p.slug === testPage.slug).logos.length === 2, 'switching back to “Uploaded logos” saves the logos again', errorsOf(r.text));
  }
  const l3 = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: makeLogo('jpg'), type: 'image/jpeg', name: 'strategy-brand.jpg' });
  const strategy = DEFAULT_PAGES.find((p) => p.slug === 'services/marketing-strategy');
  r = await req('/admin/', { method: 'POST', form: await withLogos(strategy, [[l3.json.id, 'Strategy Brand']], { logo_place: 'end' }) });
  ok(r.status === 302, 'another page saves different logos (shown at the end)', errorsOf(r.text));
  const stLive = (await req('/services/marketing-strategy')).text;
  ok(stLive.includes('<h2>Trusted by leading brands</h2><ul><li>Strategy Brand</li></ul>') && !stLive.includes('Page Brand A')
    && stLive.indexOf('<li>Strategy Brand</li>') > stLive.indexOf('</h3>'), 'each page shows only its own logos (default title, after the content)');
  // A strip can sit after any section: "after-1" = after the first heading's section.
  r = await req('/admin/', { method: 'POST', form: await withLogos(testPage, [[l1.json.id, 'Page Brand A']], { logo_place: 'after-1' }) });
  const afterPage = (await req(`/${testPage.slug}`)).text;
  const iLogo = afterPage.indexOf('<li>Page Brand A</li>');
  ok(r.status === 302 && JSON.parse(pagesFile()).find((p) => p.slug === testPage.slug).logoPlace === 'after-1'
    && iLogo > afterPage.indexOf('<h3>How long does it take?</h3>') && iLogo < afterPage.indexOf('More from NOVA'), 'a logo strip can sit after a chosen section: the only heading here, so after all its content (crawler HTML follows)', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: await withLogos(testPage, [[l1.json.id, 'Page Brand A']], { logo_place: 'after-9' }) });
  ok(JSON.parse(pagesFile()).find((p) => p.slug === testPage.slug).logoPlace === 'top', 'a section number that does not exist falls back to under the hero');
  // Home: the strip needs the saved minimum number of logos (the brief says 5).
  const homeMin = async (n) => { const f0 = formFields((await req('/admin/?view=text')).text); return req('/admin/', { method: 'POST', form: { ...f0, 'home[logosMin]': n } }); };
  r = await homeMin('0');
  ok(r.status === 200 && r.text.includes('enter a number from 1 to 20'), 'logo strip minimum must be 1–20');
  r = await homeMin('5');
  ok(r.status === 302 && !(await req('/')).text.includes('<li>Brand Two</li>'), 'with the brief\'s minimum of 5 the Home strip stays hidden until 5 logos are saved');
  await homeMin('1');
  const pagesNow = pagesFile();
  r = await req('/admin/', { method: 'POST', form: await withLogos(testPage, [[l1.json.id, 'B']], { title: 'Changed title that must not be saved' }) });
  ok(r.status === 200 && r.text.includes('Client logos — Logo 1 (B): client name must be 2–60') && pagesFile() === pagesNow && r.text.includes('value="B"'),
    'a logo problem stops the page save and keeps what was typed', errorsOf(r.text));
  // Unused logo files go after a day; files a page uses stay even when the home list doesn't use them.
  const l4 = await uploadLogo({ action: 'upload_logo', csrf: logoCsrf }, { bytes: makeLogo('png'), type: 'image/png', name: 'orphan.png' });
  for (const f of readdirSync(UPLOADS).filter((x) => x.startsWith('logo-'))) execFileSync('touch', ['-t', '202401010000', `${UPLOADS}/${f}`]);
  lp = await req('/admin/?view=logos');
  r = await req('/admin/', { method: 'POST', form: logoForm([[l2.json.id, 'Brand Two']], hidden(lp.text, 'base_version')) });
  const left = readdirSync(UPLOADS);
  ok(r.status === 302 && [l1, l2, l3].every((l) => left.includes(`${l.json.id}.png`)) && !left.some((f) => f.startsWith(l4.json.id)),
    'cleanup deletes old unused logo files but keeps the ones pages use', left.filter((f) => f.startsWith('logo-')).join(' '));

  // ── Plugins & tracking ──
  let pl = await req('/admin/?view=plugins');
  ok(pl.status === 200 && pl.text.includes('name="meta"') && !pl.text.includes('name="headCode"') && pl.text.includes('Only an admin can add or change custom code'),
    'Plugins screen: the editor sets pixel IDs but gets no custom-code boxes');
  const plForm = (over = {}) => new URLSearchParams({ action: 'save_plugins', csrf: csrfOf(pl.text), base_version: (pl.text.match(/name="base_version" value="([^"]+)"/) || [])[1],
    gtm: '', ga4: '', googleAds: '', meta: '', tiktok: '', snap: '', linkedin: '', clarity: '', verification: '',
    bannerText: 'We use cookies to measure our ads. You can accept or decline; the site works either way.', ...over });
  r = await req('/admin/', { method: 'POST', form: plForm({ ga4: 'UA-12345-1', verification: '<meta name="robots" content="noindex" />', bannerText: 'Short [x](javascript:alert(1)) text that is long enough to pass.' }) });
  ok(r.status === 200 && r.text.includes('doesn&#039;t look like a Google Analytics 4 ID') && r.text.includes('isn&#039;t a site-verification tag') && r.text.includes('Cookie bar text'),
    'wrong pixel ID, a robots meta tag and a javascript: link are refused', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: plForm({
    gtm: 'gtm-ab12cd3', meta: "<script>!function(f,b,e,v,n,t,s){}(window);fbq('init', '123456789012345');fbq('track', 'PageView');</script>",
    snap: 'AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE', clarity: 'abcd1234ef', headCode: '<script>window.HACKED=1</script>',
    verification: '<meta name="facebook-domain-verification" content="abc123xyz789" />\n<meta name="google-site-verification" content="Ab-Cd_12" />' }) });
  ok(r.status === 302, 'editor saves pixels (an ID typed in lower case, a whole pasted Meta snippet) and verification tags', errorsOf(r.text));
  const plJson = JSON.parse(readFileSync(`${CONTENT}/plugins.json`, 'utf8'));
  ok(plJson.gtm === 'GTM-AB12CD3' && plJson.meta === '123456789012345' && plJson.snap === 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' && plJson.clarity === 'abcd1234ef',
    'IDs are normalised and picked out of the pasted snippet', JSON.stringify(plJson));
  ok(plJson.headCode === '' && plJson.customNeedsConsent === true, 'the editor cannot add custom code');
  const homeHead = (await req('/')).text.split('</head>')[0];
  ok(homeHead.includes('<meta name="facebook-domain-verification" content="abc123xyz789" />') && homeHead.includes('<meta name="google-site-verification" content="Ab-Cd_12" />'),
    'verification tags are in the <head> of the home page');
  ok((await req(`/work/${cs.slug}`)).text.split('</head>')[0].includes('facebook-domain-verification'), 'and on every other page');

  // Built-in PDF pages publish as written; the top menu holds at most 5 page tabs
  // (Services + Full Package ship there; three more fill it up).
  const seed = (slug) => DEFAULT_PAGES.find((p) => p.slug === slug);
  for (const slug of ['services/brand-identity', 'services/marketing-strategy', 'services/digital-marketing']) {
    r = await req('/admin/', { method: 'POST', form: await formFor(seed(slug), { menu_place: 'top' }) });
    ok(r.status === 302, `PDF page ${slug} goes live unchanged (as a top tab)`, errorsOf(r.text));
  }
  ok((await req('/services/brand-identity')).text.includes('<h1>A brand people recognise'), '/services/brand-identity serves the PDF copy');
  r = await req('/admin/', { method: 'POST', form: await formFor(testPage, { menu_place: 'top', menu_label: 'Test' }) });
  ok(r.status === 200 && r.text.includes('already has 5 extra tabs'), 'a 6th top-menu tab is refused', errorsOf(r.text));

  // Every page gets the menu setting except About, which has its own fixed tab.
  ok((await req('/admin/?view=page&slug=philosophy')).text.includes('name="menu_place"'), 'Philosophy (section page) has the menu setting');
  const aboutEdit = (await req('/admin/?view=page&slug=about')).text;
  ok(!aboutEdit.includes('name="menu_place"') && aboutEdit.includes('existing “About” tab'), 'About explains it already has the About tab (no duplicate menu setting)');
  r = await req('/admin/', { method: 'POST', form: await formFor(seed('philosophy'), { menu_place: 'top', menu_label: 'Philosophy' }) });
  ok(r.status === 200 && r.text.includes('already has 5 extra tabs'), 'a built-in page also counts towards the 5 top tabs');
  r = await req('/admin/', { method: 'POST', form: await formFor(seed('philosophy'), { menu_place: 'footer', menu_label: 'Philosophy', menu_order: '5' }) });
  ok(r.status === 302, 'Philosophy goes live as a footer link', errorsOf(r.text));
  const philo = JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8')).find((p) => p.slug === 'philosophy');
  ok(philo.menu?.place === 'footer', 'Philosophy saves the footer setting');
  ok((await req('/admin/?view=pages')).text.includes('footer link “Philosophy”'), 'pages list shows where each page is linked');
  ok(/<nav aria-label="Main navigation">.*href="\/philosophy"/s.test((await req('/')).text), 'a footer page is in the crawler menu');

  // Buttons count as links: a live page's button keeps its target from being switched off.
  testPage.blocks[5].link = '/services/brand-identity';
  r = await req('/admin/', { method: 'POST', form: await formFor(testPage) });
  ok(r.status === 302, 'button may link to a live page', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: await formFor(seed('services/brand-identity'), { enabled: '' }) });
  ok(r.status === 200 && r.text.includes("Can&#039;t switch this page off") && r.text.includes('Page: ' + longH1.slice(0, 20)), 'switch-off refused while a button links to the page', errorsOf(r.text));

  // Deleting: only admins, only pages added in the admin, never while linked.
  const delForm = async (slug) => { const h = (await req('/admin/?view=pages')).text;
    return { action: 'delete_page', slug, csrf: csrfOf(h), base_version: (h.match(/name="base_version" value="([^"]+)"/) || [])[1] }; };
  // Any user can delete a page: one added in the admin disappears, a built-in one is marked deleted and can be restored.
  const freshCreate = async (slug, title) => { const h = (await req('/admin/?view=pages')).text; return req('/admin/', { method: 'POST', form: {
    action: 'create_page', csrf: csrfOf(h), base_version: (h.match(/name="base_version" value="([^"]+)"/) || [])[1], new_slug: slug, new_title: title } }); };
  r = await freshCreate('services/scratch-page', 'Scratch page for the delete test');
  ok(r.status === 302, 'editor adds a scratch page', errorsOf(r.text));
  ok((await req('/admin/?view=page&slug=services%2Fscratch-page')).text.includes('action" value="delete_page"'), 'the page editor shows a Delete button to the editor');
  r = await req('/admin/', { method: 'POST', form: await delForm('services/scratch-page') });
  ok(r.status === 302 && !JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8')).some((p) => p.slug === 'services/scratch-page'), 'editor deletes a page added in the admin');
  r = await req('/admin/', { method: 'POST', form: await delForm('brand-reach') });
  const afterDel = JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8'));
  ok(r.status === 302 && afterDel.some((p) => p.slug === 'brand-reach' && p.deleted === true), 'editor deletes a built-in page (kept as a deleted marker)');
  let plist = (await req('/admin/?view=pages')).text;
  ok(!plist.includes('view=page&slug=brand-reach') && plist.includes('Deleted pages') && plist.includes('name="slug" value="brand-reach"'), 'a deleted built-in page leaves the list and shows under "Deleted pages"');
  r = await freshCreate('brand-reach', 'Brand reach again');
  ok(r.status === 200 && r.text.includes('is a deleted page'), 'a deleted built-in address cannot be reused', errorsOf(r.text));
  // Saving another page must not bring the deleted one back.
  r = await req('/admin/', { method: 'POST', form: await formFor(seed('services/brand-identity'), { title: 'A changed headline for the delete test' }) });
  ok(r.status === 302 && JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8')).some((p) => p.slug === 'brand-reach' && p.deleted), 'saving another page keeps the deleted marker');
  r = await req('/admin/', { method: 'POST', form: { action: 'restore_page', slug: 'brand-reach', csrf: csrfOf(plist), base_version: (await req('/admin/?view=pages')).text.match(/name="base_version" value="([^"]+)"/)[1] } });
  ok(r.status === 302 && !JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8')).some((p) => p.slug === 'brand-reach')
    && (await req('/admin/?view=pages')).text.includes('view=page&slug=brand-reach'), 'a deleted built-in page can be restored');
  cookie = '';
  r = await req('/admin/', { method: 'POST', form: { action: 'login', user: 'admin', pass: pass.admin } });
  ok(r.status === 302, 'admin logs in');
  const adminCsrf = csrfOf((await req('/admin/?view=pages')).text);
  u = await upload({ action: 'delete_photo', csrf: adminCsrf, id: big.json.id });
  ok(u.status === 422 && /still used on/.test(u.json.error), 'a photo in use (Photo block) cannot be deleted', u.json.error);
  u = await upload({ action: 'delete_photo', csrf: adminCsrf, id: smallId });
  ok(u.status === 422 && /Case study: /.test(u.json.error), 'a photo used by a case study cannot be deleted', u.json.error);
  pl = await req('/admin/?view=plugins');
  ok(pl.text.includes('name="headCode"') && pl.text.includes('name="customNeedsConsent"'), 'the admin gets the custom-code boxes');
  r = await req('/admin/', { method: 'POST', form: plForm({ headCode: 'console.log(1)' }) });
  ok(r.status === 200 && r.text.includes('including its &lt;script&gt; tags'), 'custom code without its tags is refused', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: plForm({ headCode: '<script>window.novaTest=1</script>', bodyCode: '', customNeedsConsent: '' }) });
  ok(r.status === 302, 'admin saves custom code', errorsOf(r.text));
  const pl2 = JSON.parse(readFileSync(`${CONTENT}/plugins.json`, 'utf8'));
  ok(pl2.headCode === '<script>window.novaTest=1</script>' && pl2.customNeedsConsent === false && pl2.gtm === '', 'custom code and its consent setting are stored');
  // "Use the PDF version": brief's text back on its pages, live; a page's logos kept; other pages untouched.
  r = await req('/admin/', { method: 'POST', form: await formFor(seed('services/brand-identity'), { title: 'A changed headline for the reset test' }) });
  ok(r.status === 302 && (await req('/services/brand-identity')).text.includes('<h1>A changed headline'), 'a PDF page can be changed');
  const pl3 = (await req('/admin/?view=pages')).text;
  r = await req('/admin/', { method: 'POST', form: { action: 'reset_pdf_pages', csrf: csrfOf(pl3), base_version: (pl3.match(/name="base_version" value="([^"]+)"/) || [])[1] } });
  const afterReset = JSON.parse(readFileSync(`${CONTENT}/pages.json`, 'utf8'));
  ok(r.status === 302 && (await req('/services/brand-identity')).text.includes('<h1>A brand people recognise') && !afterReset.some((p) => p.slug === 'services/brand-identity')
    && afterReset.some((p) => p.slug === 'services/test-page') && afterReset.some((p) => p.slug === 'philosophy'), 'Use the PDF version restores the brief\'s text and leaves other pages alone');
  ok(pl3.includes('Use the PDF version'), 'the admin sees the Use the PDF version button');
  hf = formFields((await req('/admin/?view=text')).text);
  r = await req('/admin/', { method: 'POST', form: { ...hf, 'home[ctaText]': `${hf['home[ctaText]']} See [the test page](/services/test-page).` } });
  ok(r.status === 302, 'home text can link to a live nested page', errorsOf(r.text));
  r = await req('/admin/', { method: 'POST', form: await delForm('services/test-page') });
  ok(r.text.includes("Can&#039;t delete /services/test-page"), 'delete refused while home text links to the page');
  hf = formFields((await req('/admin/?view=text')).text);
  await req('/admin/', { method: 'POST', form: { ...hf, 'home[ctaText]': hf['home[ctaText]'].replace(' See [the test page](/services/test-page).', '') } });
  r = await req('/admin/', { method: 'POST', form: await delForm('services/test-page') });
  ok(r.status === 302 && (await req('/services/test-page')).status === 404, 'admin deletes the custom page');
  for (const id of [upId, big.json.id]) {
    u = await upload({ action: 'delete_photo', csrf: adminCsrf, id });
    ok(u.status === 200 && !readdirSync(UPLOADS).some((f) => f.startsWith(id)), `admin deletes unused photo ${id} (all sizes removed)`);
  }

  // ── Work subsections (tabs on /work), editable in /admin → Work subsections ──
  {
    let cp = await req('/admin/?view=categories');
    ok(cp.status === 200 && ['Logos &amp; Branding', 'Booths &amp; Stands', 'Brand Activations', 'Events &amp; Conferences', 'Digital Marketing'].every((l) => cp.text.includes(l)), 'Work subsections screen lists the five starting subsections');
    let wk = (await req('/work')).text;
    ok(wk.includes('<h2>Booths &amp; Stands</h2>') && wk.includes('<h2>Brand Activations</h2>') && !wk.includes('<h2>Logos &amp; Branding</h2>'), 'crawler /work is grouped by subsection (empty ones left out)');
    const catForm = (html, edit) => {
      const f = new URLSearchParams(formFields(html));
      edit(f);
      return f;
    };
    const rowOf = (f, label) => [...f.keys()].filter((k) => k.startsWith('cat_label[')).find((k) => f.get(k) === label)?.match(/\[(\d+)\]/)[1];
    // Rename one (address kept), add one, remove one.
    let f = catForm(cp.text, (x) => {
      x.set(`cat_label[${rowOf(x, 'Booths & Stands')}]`, 'Stands & Booths');
      x.append(`cat_remove[${rowOf(x, 'Events & Conferences')}]`, '1');
      const last = Math.max(...[...x.keys()].filter((k) => k.startsWith('cat_label[')).map((k) => Number(k.match(/\d+/)[0])));
      x.set(`cat_label[${last}]`, 'Packaging Design'); x.set(`cat_intro[${last}]`, 'Boxes, labels and shelf displays.'); x.set(`cat_order[${last}]`, '15');
    });
    r = await req('/admin/', { method: 'POST', form: f });
    const cats = JSON.parse(readFileSync(`${CONTENT}/categories.json`, 'utf8'));
    ok(r.status === 302 && cats.map((c) => c.slug).join(' ') === 'branding packaging-design stands activations digital', 'subsections: one added (in its order), one removed', cats.map((c) => c.slug).join(' '));
    ok(cats.find((c) => c.slug === 'stands')?.label === 'Stands & Booths', 'renaming keeps the address (?category=stands)');
    const hist2 = (await req('/admin/?view=history')).text;
    ok(/Work subsections saved \([^<]*\); added packaging-design; removed events/.test(hist2), 'History says what changed in the subsections');
    ok(!(await req('/work')).text.includes('<h2>Events &amp; Conferences</h2>'), 'a removed subsection leaves the Work page');
    cp = await req('/admin/?view=categories');
    r = await req('/admin/', { method: 'POST', form: catForm(cp.text, (x) => { for (const k of [...x.keys()].filter((k) => k.startsWith('cat_label['))) if (x.get(k)) x.append(k.replace('label', 'remove'), '1'); }) });
    ok(r.status === 200 && r.text.includes('Keep at least one subsection'), 'removing every subsection is refused');
    cp = await req('/admin/?view=categories');
    r = await req('/admin/', { method: 'POST', form: catForm(cp.text, (x) => x.set(`cat_label[${rowOf(x, 'Digital Marketing')}]`, 'stands & booths')) });
    ok(r.status === 200 && r.text.includes('Two subsections are called'), 'two subsections with the same name are refused');
    // Tick a case study into two subsections.
    const ed = await req(`/admin/?view=edit&slug=${cs.slug}`);
    ok(ed.text.includes('name="categories[]" value="packaging-design"') && ed.text.includes('Work page subsections'), 'case study editor has a checkbox per subsection');
    const cf = new URLSearchParams(formFields(ed.text));
    cf.set('action', 'save_work'); // the admin's page also holds the Delete form, whose hidden action would win
    cf.delete('photo_id[]'); cf.delete('photo_alt[]');
    cs.photos.forEach((ph) => { cf.append('photo_id[]', ph.id); cf.append('photo_alt[]', ph.alt); });
    cf.append('categories[]', 'branding'); cf.append('categories[]', 'packaging-design'); cf.append('categories[]', 'no-such-section');
    r = await req('/admin/', { method: 'POST', form: cf });
    const saved = JSON.parse(readFileSync(`${CONTENT}/work.json`, 'utf8')).find((c) => c.slug === cs.slug) || {};
    ok(r.status === 302 && JSON.stringify(saved.categories) === '["branding","packaging-design"]' && !('type' in saved), 'a case study is ticked into two subsections (unknown ones dropped)', `${r.status} ${errorsOf(r.text)} ${JSON.stringify(saved.categories)}`);
    wk = (await req('/work')).text;
    const sectionOf = (label) => (wk.split(`<h2>${label}</h2>`)[1] || '').split('</section>')[0];
    ok(sectionOf('Logos &amp; Branding').includes(`/work/${cs.slug}"`) && sectionOf('Packaging Design').includes(`/work/${cs.slug}"`), 'the project shows under both subsections');
    ok((await req(`/work/${cs.slug}`)).text.includes('Logos &amp; Branding · Packaging Design'), 'the case study page names its subsections');
    const bi = (await req('/services/brand-identity')).text;
    ok(bi.includes('<h2>Brands we&#039;ve built</h2>') && bi.split('Brands we&#039;ve built')[1].includes(`/work/${cs.slug}"`), 'the Branding service page lists its subsection\'s projects');
  }

  // ── News: company news, project highlights, events ──
  {
    const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    const nf = async (slug, fields) => {
      const page = (await req(slug ? `/admin/?view=post&slug=${encodeURIComponent(slug)}` : '/admin/?view=post')).text;
      const base = { action: 'save_post', csrf: csrfOf(page), base_version: (page.match(/name="base_version" value="([^"]+)"/) || [])[1], orig_slug: slug || '',
        slug: slug || 'new-client-signed', enabled: '1', type: 'company', date: day(-2), title: 'NOVA signs a new client in Cairo',
        summary: 'NOVA has been chosen to plan and build the brand presence of a new client across Egypt this year.',
        body: 'We are proud to start working with our newest client.\n\nThe first project begins next month.', photo_id: '', photo_alt: '', caseStudy: '',
        ev_start: '', ev_end: '', ev_venue: '', ev_city: '', ev_link: '', seoTitle: '', seoDescription: '', ...fields };
      return req('/admin/', { method: 'POST', form: Object.fromEntries(Object.entries(base).filter(([k, v]) => !(k === 'enabled' && !v))) });
    };
    const alt = 'NOVA exhibition stand with a curved LED wall at a medical congress in Cairo';
    let np = await req('/admin/?view=news');
    ok(np.status === 200 && np.text.includes('No posts yet'), 'News screen opens (no posts yet)');
    ok((await req('/news')).text.includes('<h1>What&#039;s new at NOVA.</h1>') && (await req('/news')).status === 200, '/news works with no posts');
    for (const [fields, why] of [[{ slug: 'Bad Slug' }, 'bad address'], [{ title: 'Short' }, 'short title'], [{ type: '' }, 'no kind'], [{ date: '' }, 'no date'],
      [{ summary: 'Too short.' }, 'short summary'], [{ body: '' }, 'company post without text'],
      [{ type: 'project', photo_id: '', caseStudy: cs.slug }, 'project without a photo'], [{ type: 'project', photo_id: 'work-01', photo_alt: 'short', caseStudy: cs.slug }, 'photo without a proper description'],
      [{ type: 'project', photo_id: 'work-01', photo_alt: alt, caseStudy: 'no-such-case' }, 'project with an unknown case study'],
      [{ type: 'event', body: '', ev_start: '' }, 'event without a date'], [{ type: 'event', body: '', ev_start: day(30), ev_venue: '', ev_city: 'Cairo' }, 'event without a venue'],
      [{ type: 'event', body: '', ev_start: day(30), ev_end: day(20), ev_venue: 'Cairo ICC', ev_city: 'Cairo' }, 'event ending before it starts'],
      [{ type: 'event', body: '', ev_start: day(30), ev_venue: 'Cairo ICC', ev_city: 'Cairo', ev_link: 'http://insecure.example' }, 'event website without https'],
      [{ photo_id: 'work-9999', photo_alt: alt }, 'unknown photo']]) {
      r = await nf('', fields);
      ok(r.status === 200 && r.text.includes('Not saved'), `post refused: ${why}`, errorsOf(r.text));
    }
    r = await nf('', { enabled: '' });
    ok(r.status === 302 && r.location.includes('view=post'), 'a company post is saved as a draft', errorsOf(r.text));
    ok((await req('/news/new-client-signed')).status === 404 && !(await req('/news')).text.includes('NOVA signs a new client') && !(await req('/sitemap.xml')).text.includes('/news/new-client-signed'), 'a draft is a 404, not listed and not in the sitemap');
    r = await nf('', { slug: 'new-client-signed' });
    ok(r.status === 200 && r.text.includes('already exists'), 'a duplicate address is refused');
    r = await nf('new-client-signed', { enabled: '1' });
    ok(r.status === 302, 'the post is published', errorsOf(r.text));
    let pg = await req('/news/new-client-signed');
    ok(pg.status === 200 && pg.text.includes('<h1>NOVA signs a new client in Cairo</h1>') && pg.text.includes('<p>The first project begins next month.</p>'), 'published post: H1 and every paragraph');
    ok(pg.text.includes('"@type":"NewsArticle"') && pg.text.includes('"datePublished":"' + day(-2) + '"') && pg.text.includes('BreadcrumbList') && !pg.text.includes('"@type":"Event"'), 'published post: NewsArticle + breadcrumb JSON-LD (no Event)');
    ok(pg.text.includes('rel="canonical" href="https://novaadv.com/news/new-client-signed"') && pg.text.includes('content="index,follow"'), 'published post: canonical and indexable');
    ok((await req('/sitemap.xml')).text.includes('/news/new-client-signed<') && (await req('/sitemap.xml')).text.includes('/news<'), 'sitemap lists /news and the post');
    r = await nf('', { slug: 'future-news', date: day(10), title: 'A post scheduled for the future' });
    ok(r.status === 302 && (await req('/news/future-news')).status === 404 && !(await req('/news')).text.includes('scheduled for the future'), 'a post dated in the future stays hidden until that day');
    // Insights: articles, longer text, optional author
    const longPara = 'Brands that show up in person earn a kind of trust that a feed rarely does, and the numbers from our last season show it clearly. '.repeat(8).trim();
    const article = Array.from({ length: 6 }, () => longPara).join('\n\n'); // ~6,500 characters, over the 3,000 news limit
    r = await nf('', { slug: 'company-too-long', body: article });
    ok(r.status === 200 && r.text.includes('max 3,000 characters'), 'company news keeps the 3,000-character limit', errorsOf(r.text));
    r = await nf('', { slug: 'why-stands-still-matter', type: 'insight', title: 'Why exhibition stands still matter in a digital year', body: article, author: 'X' });
    ok(r.status === 200 && r.text.includes('Written by: 3–60 characters'), 'an insight author must be 3–60 characters', errorsOf(r.text));
    r = await nf('', { slug: 'why-stands-still-matter', type: 'insight', title: 'Why exhibition stands still matter in a digital year', body: article, author: 'Sara Adel, Strategy Lead' });
    ok(r.status === 302, 'an insight article longer than 3,000 characters is saved', errorsOf(r.text));
    const savedInsight = JSON.parse(readFileSync(`${CONTENT}/news.json`, 'utf8')).find((p) => p.slug === 'why-stands-still-matter') || {};
    ok(savedInsight.type === 'insight' && savedInsight.author === 'Sara Adel, Strategy Lead', 'news.json keeps the type and author', JSON.stringify([savedInsight.type, savedInsight.author]));
    pg = await req('/news/why-stands-still-matter');
    ok(pg.status === 200 && pg.text.includes('"@type":"BlogPosting"') && pg.text.includes('"author":{"@type":"Person","name":"Sara Adel, Strategy Lead"}') && pg.text.includes('<p>Insights · '),
      'an insight page has BlogPosting JSON-LD with its author');
    ok((await req('/admin/?view=post')).text.includes('<option value="insight">Insights</option>'), 'the post editor offers “Insights”');
    // Project highlight
    r = await nf('', { slug: 'stand-at-congress', type: 'project', title: 'A new stand at the cardiology congress', photo_id: 'work-01', photo_alt: alt, caseStudy: cs.slug, body: 'We designed and built this stand in our own facility.' });
    ok(r.status === 302, 'a project highlight is saved', errorsOf(r.text));
    pg = await req('/news/stand-at-congress');
    ok(pg.status === 200 && pg.text.includes(`<a href="/work/${cs.slug}">See the full case study</a>`) && pg.text.includes(`alt="${alt}"`) && /property="og:image" content="https:\/\/novaadv\.com\/work\/work-01-/.test(pg.text),
      'project highlight: case study button, photo with alt text and og:image');
    // Events: one upcoming, one past
    r = await nf('', { slug: 'expo-2027', type: 'event', title: 'Meet NOVA at the Cairo healthcare expo', body: '', ev_start: day(40), ev_end: day(42), ev_venue: 'Cairo International Convention Centre', ev_city: 'Cairo', ev_link: 'https://expo.example.com' });
    ok(r.status === 302, 'an event post needs no text', errorsOf(r.text));
    r = await nf('', { slug: 'expo-last-year', type: 'event', title: 'NOVA at last year\'s healthcare expo', body: '', ev_start: day(-60), ev_end: day(-58), ev_venue: 'Cairo ICC', ev_city: 'Cairo' });
    ok(r.status === 302, 'a past event is saved', errorsOf(r.text));
    pg = await req('/news/expo-2027');
    ok(pg.status === 200 && pg.text.includes('"@type":"Event"') && pg.text.includes('"startDate":"' + day(40) + '"') && pg.text.includes('Cairo International Convention Centre') && pg.text.includes('rel="noopener nofollow">Event website'), 'event post: Event JSON-LD, venue and website');
    const list = (await req('/news')).text;
    ok(list.indexOf('<h2>Upcoming events</h2>') > -1 && list.split('<h2>Latest news</h2>')[0].includes('/news/expo-2027') && !list.split('<h2>Latest news</h2>')[0].includes('/news/expo-last-year')
      && list.split('<h2>Latest news</h2>')[1].includes('/news/expo-last-year'), '/news: the upcoming event is under Upcoming events, the past one under Latest news');
    ok(/Post “NOVA signs a new client in Cairo” \(\/news\/new-client-signed\)/.test((await req('/admin/?view=history')).text), 'History says which post was edited');
    np = await req('/admin/?view=news');
    ok(np.text.includes('Scheduled') && np.text.includes('Draft') === false && np.text.includes('upcoming') && np.text.includes('past'), 'the News list shows Scheduled, upcoming and past');
    // Cross-checks: a page linked from a news post, and a case study a post is about, can't be removed.
    r = await nf('new-client-signed', { body: 'Read more [about NOVA](/about).\n\nThe first project begins next month.' });
    ok(r.status === 302, 'a post may link to a live page', errorsOf(r.text));
    let lh = (await req('/admin/?view=pages')).text;
    r = await req('/admin/', { method: 'POST', form: { action: 'delete_page', slug: 'about', csrf: csrfOf(lh), base_version: (lh.match(/name="base_version" value="([^"]+)"/) || [])[1] } });
    ok(r.status === 200 && r.text.includes('Can&#039;t delete /about') && r.text.includes('News: NOVA signs a new client'), 'a page linked from a news post cannot be deleted');
    lh = (await req(`/admin/?view=edit&slug=${cs.slug}`)).text;
    r = await req('/admin/', { method: 'POST', form: { action: 'delete_work', slug: cs.slug, csrf: csrfOf(lh) } });
    ok(r.status === 200 && r.text.includes('Can&#039;t delete this case study') && r.text.includes('News: A new stand at the cardiology congress') && (await req(`/work/${cs.slug}`)).status === 200,
      'a case study that a news post is about cannot be deleted');
    const rf = new URLSearchParams(formFields(lh));
    rf.set('action', 'save_work'); rf.set('slug', `${cs.slug}-renamed`);
    rf.delete('photo_id[]'); rf.delete('photo_alt[]');
    cs.photos.forEach((ph) => { rf.append('photo_id[]', ph.id); rf.append('photo_alt[]', ph.alt); });
    r = await req('/admin/', { method: 'POST', form: rf });
    ok(r.status === 200 && r.text.includes('Can&#039;t change the address'), 'a case study that a news post is about cannot change its address', errorsOf(r.text));
    // Photo in use cannot be deleted; deleting a post works for the editor.
    const navs = ((await req('/')).text.match(/<nav aria-label="Main navigation">(.*?)<\/nav>/s) || [])[1] || '';
    ok([...navs.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).slice(0, 6).join(' ') === '/about /services /work /full-marketing-package /news /careers', 'crawler menu: About · Services · Work · Full Package · News · Careers');
    for (const slug of ['future-news', 'stand-at-congress', 'expo-2027', 'expo-last-year', 'new-client-signed', 'why-stands-still-matter']) {
      const h = (await req('/admin/?view=news')).text;
      r = await req('/admin/', { method: 'POST', form: { action: 'delete_post', slug, csrf: csrfOf(h), base_version: (h.match(/name="base_version" value="([^"]+)"/) || [])[1] } });
      ok(r.status === 302 && (await req(`/news/${slug}`)).status === 404, `post ${slug} deleted`);
    }
    ok((await req('/news')).text.includes('Nothing here yet'), '/news is empty again after the posts are deleted');
  }

  // History: says what was edited, entries can be deleted, "Delete all history" empties it (live content stays).
  let hp = (await req('/admin/?view=history')).text;
  ok(hp.includes('What was edited') && /Page “[^<]+” \(\/[a-z0-9\/-]+\) (saved as|added|deleted|restored)/.test(hp), 'history says which page was edited');
  ok(hp.includes('Case study') || hp.includes('Site text'), 'history also names other content (case study / site text)');
  const bkCount = (hp.match(/name="action" value="delete_backup"/g) || []).length;
  const firstName = (hp.match(/name="action" value="delete_backup"><input type="hidden" name="name" value="([^"]+)"/) || [])[1];
  ok(bkCount > 3 && !!firstName, 'every history row has a Delete button', String(bkCount));
  r = await req('/admin/', { method: 'POST', form: { action: 'delete_backup', csrf: csrfOf(hp), name: firstName } });
  hp = (await req('/admin/?view=history')).text;
  ok(r.status === 302 && !hp.includes(`value="${firstName}"`) && (hp.match(/name="action" value="delete_backup"/g) || []).length === bkCount - 1, 'deleting one history entry removes just that row');
  r = await req('/admin/', { method: 'POST', form: { action: 'delete_backup', csrf: csrfOf(hp), name: '../../content/home.json' } });
  ok(r.text.includes('History entry not found') && existsSync(`${CONTENT}/home.json`), 'delete_backup only accepts real history entries');
  const homeBefore = readFileSync(`${CONTENT}/home.json`, 'utf8');
  r = await req('/admin/', { method: 'POST', form: { action: 'clear_history', csrf: csrfOf(hp) } });
  hp = (await req('/admin/?view=history')).text;
  ok(r.status === 302 && hp.includes('No history') && !hp.includes('delete_backup') && readFileSync(`${CONTENT}/home.json`, 'utf8') === homeBefore, 'Delete all history empties the list and leaves the live content alone');

  // Login throttle (last, it locks this IP for 15 min)
  cookie = '';
  for (let i = 0; i < 5; i++) await req('/admin/', { method: 'POST', form: { action: 'login', user: 'x', pass: 'y' } });
  ok((await req('/admin/', { method: 'POST', form: { action: 'login', user: 'admin', pass: pass.admin } })).text.includes('Too many attempts'), 'login throttled after 5 failures');
} finally {
  clearThrottle();
  for (const [f, buf] of Object.entries(snapshot)) writeFileSync(`${CONTENT}/${f}`, buf);
  for (const f of readdirSync(CONTENT)) if (!(f in snapshot)) rmSync(`${CONTENT}/${f}`, { force: true }); // e.g. logos.json, plugins.json
  rmSync(`${CONTENT}/pages.json`, { force: true }); // the snapshot above put back the original, if there was one
  if (hadPages) writeFileSync(`${CONTENT}/pages.json`, snapshot['pages.json']);
  const up = `${root}dist/uploads`;
  if (existsSync(up)) readdirSync(up).filter((f) => f !== '.htaccess').forEach((f) => rmSync(`${up}/${f}`, { force: true }));
  if (existsSync(`${DATA}/backups`)) rmSync(`${DATA}/backups`, { recursive: true, force: true });
  console.log(`\nPreview logins were reset for this run: admin / ${pass.admin}   mediabuyer / ${pass.mediabuyer}`);
}
finish();

function finish() {
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
}
