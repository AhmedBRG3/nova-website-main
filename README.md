# NOVA — React Component Library v2
### (Fable 5 cinematic pass)

The full React breakdown of the upgraded NOVA landing page — preloader,
custom cursor, film grain, magnetic buttons, a continuously-interpolated
services sweep, and four hand-illustrated, living SVG story scenes.

## Content editing, SEO and hosting (GoDaddy cPanel)

Site copy is **not** in the JS bundle. It lives in `public/content/*.json` and is
edited live on the server through a login-gated admin at **`/admin`**:

| File | Edited in admin as | Used by |
|------|--------------------|---------|
| `content/home.json` | Site text: the Home page and the Work / Contact page copy (starts from `defaults/home.json`, the content brief's copy) | React + `seo.php` |
| `content/seo.json`  | Home page SEO (title, meta description, share image) | `seo.php` |
| `content/work.json` | Case studies (summary, SEO title/description, photo alt text) | React + `seo.php` + `sitemap.php` |
| `content/pages.json` | Pages: section pages behind the home page's buttons (`/about`, …), the service pages from the content brief (`/services/brand-identity`, …) and pages added in the admin | React + `seo.php` + `sitemap.php` |
| `content/logos.json` | Client logos (the "Trusted by leading brands" strip) | React + `seo.php` |
| `content/plugins.json` | Plugins & tracking (pixel IDs, cookie-bar text, verification tags, custom code) | React (`src/lib/plugins.js`) + `seo.php` |

- **Layout = the content brief (PDF):** Home (hero, logo strip under the hero (from the minimum set in Site text; the brief suggests 5), four services, 3 case studies,
  Why NOVA, Full Package block, sectors, how we work, call to action, FAQs), `/work` (filters by type of work and
  sector), `/contact` (the 9-field enquiry form + consent, sent by `contact.php`), case studies in the brief's
  template, and the brief's menu: Strategy · Branding · Digital · Events & Exhibitions · Full Package · Work · About ·
  [Talk to us]. Each call-to-action block has one primary button; "WhatsApp us" and "Book a call" (only once a
  booking page is set in Site text) are text links. Cards link only to pages that are live. The Pre-publication
  Register's fallback wording is used until the owner confirms each claim. *Admin → Pages → Use the PDF version*
  (admin only) puts the brief's text back on its 9 pages and makes them live. Arabic (`/ar/`) is the next step.
- **Pages (Admin → Pages):** the media buyer can **add pages** (address with one optional folder, e.g.
  `services/seo`), and every page has a **hero** (the home page's animated 3D scene, headline, text, one
  button), a **menu setting** (top-menu tab, footer link or none; max 4 extra top tabs),
  **related pages**, and content blocks: heading, subheading, paragraph, bullet list, numbered steps, FAQ
  (adds FAQPage JSON-LD), button, photo. Each heading starts a full-width band; band colours rotate
  (ember, deep, plain, glow) and the layout follows the content: bullet lists → coloured cards, steps →
  numbered timeline, 2+ subheadings → feature cards, FAQs → answer cards, runs of short sections → bento
  tiles, otherwise a sticky heading beside the text. Headings get the home page's italic shimmer word, and
  pages end with a "Have a brief in mind?" band and related-page cards (`src/components/InfoPage.jsx`). Built-in pages have **Load starter text** to bring back the shipped copy
  without saving. Only admins can delete, and only pages added in the admin.
- **Photo uploads** (Photo blocks, case studies): JPG/PNG/WebP, at least 800×450 px. The browser shrinks it to ≤2400 px first (fits the
  host's upload limit); `admin/photos.php` checks it's a real image, fixes phone rotation and re-encodes it with
  PHP GD into `uploads/up-<id>-{420,800,1400,2000}.jpg/.webp`. The original file is never stored (no GPS/camera
  data, nothing executable), and `uploads/.htaccess` serves only those generated files. Admins can delete
  uploads that no page or case study uses. Uploaded case-study photos store their sizes in `work.json` and
  appear first in the home page's "Our Work" grid. Needs the PHP **gd** extension (on by default in cPanel; else
  *Select PHP Version → Extensions → gd*).
- **Client logos (Admin → Client logos):** upload several at once (PNG/WebP with transparency, or a logo on a
  plain background such as white JPG — the background is removed), name them (alt text), reorder, remove, Save.
  Stored as `uploads/logo-<id>.png/.webp` (≤480×160, trimmed). They replace the client names in the home page
  strip (`src/components/Clients.jsx`), drawn in one light tone to suit the dark design; with no logos the names
  show. **Every page also has its own logo strip** (*Client logos on this page* in the page editor, under the
  hero): its own logos, title and place (under the hero or before the closing call to action), stored with the
  page in `pages.json` and rendered by `src/components/LogoMarquee.jsx`. No logos = no strip. Logo files that
  neither the home list nor any page uses are deleted after a day.
- **Plugins & tracking (Admin → Plugins & tracking):** IDs for Google Tag Manager, GA4, Google Ads, Meta Pixel,
  TikTok, Snapchat, LinkedIn Insight and Microsoft Clarity (a whole pasted snippet works too; the ID is picked
  out). Nothing that tracks loads until the visitor presses **Accept** in the cookie bar
  (`src/components/CookieBanner.jsx`, choice kept 180 days, *Cookie settings* in the footer reopens it).
  Page changes are sent to Meta/TikTok/Snapchat and as a `nova_page_view` event to GTM. Site-verification
  `<meta>` tags (Meta domain verification, Search Console…) are written into every page's `<head>` by
  `seo.php`. **Custom code** (head / end of body) is admin-only and, unless unticked, also waits for consent.
  The 9 pages from the EN content brief (About, Full Package, the 4 service pillars, 3 event sub-pages) ship as
  hidden drafts in `public/defaults/pages.json`, production notes removed.
- **Section pages ("Read more"):** each page is off by default. While off it is a draft: no button on the home page, no URL (404),
  not in the sitemap. The media buyer writes it in *Admin → Section pages* (headings, paragraphs, bullet lists, links), then ticks
  *Page is live*. Once About or Services is live, the menu's original *About* / *Services* tab (navbar, mobile menu and
  footer) opens that page instead of scrolling to the section (`src/hooks/useSectionNav.js`). Button text must be descriptive ("More about NOVA", not "Read more"). A page that other live content links to
  can't be switched off until those links are removed. Starter text ships in `public/defaults/pages.json`; the first save creates
  `content/pages.json`, and both are merged by slug, so a code update can add a page without touching live content.
- **Edit conflicts:** every editor form remembers the version it opened. If someone else (or another tab) saved in between,
  the save is refused instead of overwriting their work.

- **Links in text:** rich fields accept `[visible text](url)`. The admin has an *Insert link*
  button and a live preview. Allowed: `https://…`, `mailto:…`, `tel:…`, `/work/<slug>`, live pages (`/about`,
  `/services/brand-identity`), `/#about`, `/#services`, `/#portfolio`, `/#clients`, `/#contact`. Internal links are checked against real pages.
  Grammar: `public/admin/richtext.php` (PHP) and `src/lib/richText.js` (JS), kept in sync by `npm run test:content`.
- **SEO router:** `.htaccess` sends every page URL through `seo.php`, which returns `index.html`
  with that page's title, description, canonical, social tags, JSON-LD and a crawlable text copy
  (hidden from JS visitors). Unknown URLs return a real 404. `sitemap.xml` is generated live.
- **Roles:** `admin` can do everything. `mediabuyer` edits text/SEO/alt text, adds case studies, pages,
  photos, logos and pixel IDs, but can't change URLs (slugs), delete, or add custom code.
- **Safety:** every save keeps the previous version. *Admin → History → Restore* undoes any change.
  Changes are logged in `admin/data/audit.log`.

### Local development

```bash
npm install
npm run dev            # site + real PHP admin at http://localhost:5173/admin/
```

`npm run dev` starts PHP's built-in server for `/admin`, `/contact.php` and `/sitemap.xml`
(requires PHP: `brew install php`). The first run prints local admin logins. They're stored in
`.dev/admin-data/` and never shipped. **Saving in the local admin edits `public/content/*.json`,**
so revert those files if you don't want to keep test edits.

### Open it from other devices (phone, another computer)

```bash
npm run dev:lan        # like npm run dev, but also on this computer's network address
```

It prints the addresses to use, e.g. `http://192.168.1.186:5173/` and `…/admin/` — open them from any
device on the same Wi-Fi (allow incoming connections if macOS asks). `npm run preview:apache` is always
reachable the same way on port 8090 (private addresses are exempt from the HTTPS redirect in
`.htaccess`; the live domain still forces HTTPS). Plain `npm run dev` stays on this computer only.

- **VS Code → Ports → Forward a Port (5173):** works too (`*.devtunnels.ms` is allowed in `vite.config.js`;
  add other host names with `NOVA_ALLOWED_HOSTS=name.example.com`).
- **Router port forwarding (reach it from the internet):** forward an outside port to this computer's
  address and port 8090 (the Apache preview), not 5173 — the Vite dev server isn't built to face the
  internet. Give the computer a fixed address in the router (DHCP reservation) so the rule keeps working.
  Anyone with the address can then reach `/admin/`, so use strong logins.

### Preview exactly like GoDaddy (Apache + .htaccess)

```bash
npm run build
npm run preview:apache     # Docker php:8.2-apache → http://localhost:8090
npm run test:admin         # 183 end-to-end checks (redirects, 404s, admin, links, pages, uploads, logos, plugins, restore…)
npm run preview:apache -- stop
```

`npm run test:content` checks the PHP and JS link parsers agree.

### Deploy to GoDaddy cPanel

1. In cPanel → *MultiPHP Manager*, set the domain to **PHP 8.1 or newer** (7.4 minimum).
2. Create the real admin logins (once): `php scripts/make-admin-user.php`. Note the printed
   passwords. To choose your own: `--mediabuyer=YourLongPassword`.
3. `npm run package` builds the site and creates two zips in `deploy/`:
   - `first-install.zip` (**first upload only**) includes `content/`.
   - `site-update.zip` (**every later redeploy**) has no `content/` and no logins, so the media
     buyer's live edits, uploaded photos and logos are never overwritten.
4. cPanel → File Manager → `public_html` → Upload the zip → Extract. Then upload
   `public/admin/data/users.php` to `public_html/admin/data/` (first time, or when passwords change).
5. If the SSL certificate isn't active yet, delete the 3 "Force HTTPS" lines in `.htaccess`.
6. Optional live check: `BASE=https://novaadv.com npm run test:admin -- --read-only`.
7. Submit `https://novaadv.com/sitemap.xml` in Google Search Console.

## File Structure

```
src/
├── App.jsx                        ← Root — assembles every section
├── tokens.js                      ← Design tokens (colours, fonts, radii)
├── styles/
│   └── GlobalStyles.jsx           ← Every CSS var, class, and keyframe
│                                     animation (~40 of them) as one
│                                     injected <style> block
├── data/
│   └── index.js                   ← All static copy, lists, config
├── hooks/
│   ├── useScrollEngine.js         ← Shared lerped-scroll RAF loop
│   ├── useReveal.js               ← IntersectionObserver reveal (.rv classes)
│   ├── useTilt.js                 ← 3D magnetic tilt + specular shine
│   ├── useMagnet.js               ← Magnetic button pull effect
│   ├── useSplitChars.js           ← Hero headline char-cascade split
│   └── useCountUp.js              ← Scroll-triggered number count-up
└── components/
    ├── NovaLogo.jsx                ← SVG brand mark (reusable)
    ├── Preloader.jsx                ← 0→100% curtain-lift loading screen
    ├── Grain.jsx                    ← Film grain overlay
    ├── Cursor.jsx                   ← Custom cursor + "View" morph
    ├── ProgressBar.jsx              ← Top scroll progress bar
    ├── Navbar.jsx                   ← Fixed nav, glass on scroll
    ├── Hero.jsx                     ← Three.js scene + char-cascade headline
    ├── Stats.jsx                    ← Sticky pinned count-up stats
    ├── Services.jsx                 ← Continuously-interpolated card sweep
    ├── About.jsx                    ← Split layout + 3D tilt cards
    ├── Portfolio.jsx                ← 3D flip cards + cursor morph
    ├── Clients.jsx                  ← Dual-direction infinite ticker
    ├── Contact.jsx                  ← CTA section with pulsing glow
    ├── Footer.jsx                   ← Logo + nav links + copyright
    └── story/
        ├── IEIBlock.jsx             ← "Imagination. Energy. Impact."
        ├── SMSBlock.jsx             ← "Strategy meets Story." (scroll timeline)
        ├── FFWBlock.jsx             ← "Factory floor → world stage" (2 scenes)
        ├── YBEBlock.jsx             ← "Your brand, everywhere" (4 scenes)
        ├── SceneSVG.jsx             ← Shared illustration hover wrapper
        └── illustrations/
            ├── factory.js           ← Raw SVG string: the factory scene
            ├── booth.js              ← Raw SVG string: the booth scene
            ├── roadshow.js           ← Raw SVG string: branded van scene
            ├── retail.js             ← Raw SVG string: mall activation scene
            ├── toll.js                ← Raw SVG string: toll gantry scene
            └── instore.js             ← Raw SVG string: in-store demo scene
```

## Quick Start

```bash
npm create vite@latest nova-site -- --template react
cd nova-site
# copy all files from this folder into src/
npm install
npm run dev
```

Add to `index.html` `<head>`:
```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Bodoni+Moda:ital,opsz,wght@1,6..96,500;1,6..96,600&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
```

## What's new vs. v1

| Feature | How it works |
|---|---|
| **Preloader** | `Preloader.jsx` counts 0→100% then lifts away; calls `onDone()` which adds `body.loaded` — that single class flip choreographs the entire hero entrance via CSS (`body.loaded .hero-eyebrow{...}` etc. in GlobalStyles) |
| **Shared scroll engine** | `useScrollEngine.js` runs ONE `requestAnimationFrame` loop for the whole page and lerps raw `scrollY` into a smoothed value, so every parallax effect (ghost numbers, orbs, hero fade) reads buttery instead of jittery — instead of each component running its own loop |
| **Continuous services sweep** | `Services.jsx` computes each card's position as a continuous function of scroll progress (not stepped states), with its own internal lerp on top of the shared one, for a fluid glide instead of a snap |
| **Living illustrations** | The 6 SVG scenes (factory, booth, roadshow, retail, toll, in-store) are extracted as raw markup strings and rendered via `dangerouslySetInnerHTML` — hand-converting ~300 attributes to camelCase JSX per illustration wasn't worth the typo risk when the source is already pixel-tested. The animation (spinning wheels, rising barriers, drifting smoke, flickering windows) is pure CSS classes baked into the markup, so it runs on the compositor thread for free |
| **Magnetic buttons** | `useMagnet.js` — buttons drift toward the cursor while it's inside their bounds |
| **Custom cursor morph** | `Cursor.jsx` — dot + lagging ring; morphs into a solid red "View" badge over portfolio cards (`.pview` class) |
| **Film grain** | `Grain.jsx` — SVG turbulence noise stepping through 8 offset positions |
| **Character-cascade headline** | `useSplitChars.js` + `Hero.jsx` — the hero title splits into individual `<span>` chars that cascade up with staggered delay |

## Why GlobalStyles instead of CSS Modules / styled-components

This design leans on ~40 keyframe animations (shimmer text, spinning
wheels, rising toll barriers, drifting smoke, dot pulse, card-tilt
shine, the whole reveal system). Re-implementing all of that as
per-frame inline-style JS updates would be slower (main thread instead
of compositor) and much more error-prone to port. `GlobalStyles.jsx`
renders the exact CSS from the shipped page as one `<style>` block —
render it once near the top of `<App />` and every component below
just references the matching `className`.

## Customising

All copy lives in `src/data/index.js` — edit `SERVICES`, `PORTFOLIO_ITEMS`,
`YBE_CARDS`, `SMS_STEPS`, etc.

All colours live in `src/tokens.js` and as CSS vars at the top of
`GlobalStyles.jsx`:
```js
pulse: '#EC2027',   // brand red
hot:   '#FF3B41',   // lighter red (hover)
ember: '#FF6B4A',   // warm accent
void:  '#0A0808',   // page background
```
