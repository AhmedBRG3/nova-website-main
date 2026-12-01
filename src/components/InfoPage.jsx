// ─────────────────────────────────────────
//  InfoPage
//  Every page written in /admin → Pages: About, Full Package, the service
//  pages (/services/brand-identity, …) and pages the media buyer adds.
//  Content is loaded at runtime (see loadContent() in data/caseStudies.js).
//
//  Follows the content brief's page layout, in NOVA's look (bands.jsx):
//    1. Hero — 3D scene, H1, intro, one button + "WhatsApp us" (PageHero).
//    2. Intro text, then one band per section (every h2 starts one). The
//       layout follows what the section holds, and the band colours rotate
//       (ember, deep, plain, glow):
//         bullet list    → coloured cards ("[Title](/page): text" items
//                          become cards that open that page while it's live)
//         numbered steps → timeline with numbered circles
//         2+ subheadings → feature cards ("Why NOVA")
//         FAQs           → answer cards
//         short text     → runs of short sections become one bento grid
//         anything else  → heading on the left (sticky), text on the right
//    3. Approved case studies of the page's kind of work ("Recent
//       activations", …; `work` in the page data) before the FAQs — left out
//       when there are none.
//    4. The page's call-to-action block (its button + WhatsApp + Book a
//       call), then links to related pages.
//  Optional: the page's own clients strip — uploaded logos (LogoMarquee) or
//  client names picked from the case studies (NameMarquee, each opening its
//  case study) — under the hero, after a section or before the call to
//  action (set in the editor).
// ─────────────────────────────────────────
import { useParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { cleanLogos, enabledPages, getCaseStudy, getPage } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import useReveal from '../hooks/useReveal';
import NotFound from './NotFound';
import LogoMarquee, { NameMarquee } from './LogoMarquee';
import PageHero from './PageHero';
import { Actions, Band, Blocks, PageTitle, CaseCard, FeatureCards, Head, Accent, acc, caseStudiesOf, pad } from './bands';

const PAGE_LOGO_TITLE = 'Trusted by leading brands'; // same default as admin/views/pages.php
const TONES = ['ember', 'deep', 'plain', 'glow'];

/** "01 — Brief & Discovery" → number 1 + "Brief & Discovery" (headings that number themselves). */
function splitNumber(text) {
  const m = /^(\d{1,2})\s*[—–-]\s*(.+)$/.exec(text);
  return m ? { num: Number(m[1]), text: m[2] } : { num: null, text };
}

/** Split blocks into sections at each h2 and merge neighbouring FAQ blocks into one list. */
function toSections(blocks = []) {
  const sections = [{ heading: null, blocks: [] }];
  blocks.forEach((b) => {
    if (b.type === 'h2') { sections.push({ heading: b.text, blocks: [] }); return; }
    const list = sections[sections.length - 1].blocks;
    const prev = list[list.length - 1];
    if (b.type === 'faq') {
      if (prev?.type === 'faqs') prev.items.push(b);
      else list.push({ type: 'faqs', items: [b] });
    } else list.push(b);
  });
  return sections.filter((s) => s.heading || s.blocks.length);
}

const textLength = (blocks) => blocks.reduce((n, b) => n + (b.text || '').length, 0);

/** Which layout a section gets, from what it holds. */
function layoutOf(section) {
  const types = section.blocks.map((b) => b.type);
  if (types.includes('steps')) return 'steps';
  if (types.includes('faqs')) return 'faq';
  if (types.filter((t) => t === 'h3').length >= 2) return 'features';
  if (types.includes('list')) return 'cards';
  if (types.length && types.every((t) => t === 'p') && textLength(section.blocks) <= 260) return 'short';
  return 'split';
}

/** Page bands: the intro, one band per section, and runs of 2+ short sections gathered into one bento grid. */
function toBands(sections) {
  const bands = [];
  let n = 0;
  sections.forEach((s) => {
    if (!s.heading) { bands.push({ kind: 'intro', blocks: s.blocks }); return; }
    n += 1;
    const { num, text } = splitNumber(s.heading);
    const item = { blocks: s.blocks, title: text, number: num ?? n, id: `sec-${n}`, layout: layoutOf(s) };
    const last = bands[bands.length - 1];
    if (item.layout === 'short' && last?.kind === 'bento') last.items.push(item);
    else if (item.layout === 'short') bands.push({ kind: 'bento', items: [item] });
    else bands.push({ kind: 'section', item });
  });
  // A lone short section reads better in the two-column layout.
  return bands.map((b) => (b.kind === 'bento' && b.items.length === 1 ? { kind: 'section', item: { ...b.items[0], layout: 'split' } } : b));
}

/** "Why NOVA" style sections: each subheading and the text after it become one card. */
function Features({ blocks }) {
  const first = blocks.findIndex((b) => b.type === 'h3');
  const lead = blocks.slice(0, first);
  const groups = [];
  blocks.slice(first).forEach((b) => {
    if (b.type === 'h3') groups.push({ title: b.text, blocks: [] });
    else groups[groups.length - 1].blocks.push(b);
  });
  return (
    <>
      {lead.length > 0 && <div className="info-wide-lead"><Blocks blocks={lead} /></div>}
      <FeatureCards items={groups} />
    </>
  );
}

function SectionBand({ item, tone }) {
  const label = { 'aria-labelledby': item.id };
  if (item.layout === 'split' || item.layout === 'faq') {
    return (
      <Band tone={tone} deco={item.number} {...label}>
        <div className="info-split">
          <Head number={item.number} id={item.id} title={item.title} />
          <div className="info-body"><Blocks blocks={item.blocks} /></div>
        </div>
      </Band>
    );
  }
  // Wide layouts: heading (and any opening text beside it), then the content across the full width.
  const special = item.layout === 'features' ? -1 : item.blocks.findIndex((b) => b.type === (item.layout === 'steps' ? 'steps' : 'list'));
  const lead = special > 0 ? item.blocks.slice(0, special) : [];
  const rest = special >= 0 ? item.blocks.slice(special) : item.blocks;
  return (
    <Band tone={tone} deco={item.number} {...label}>
      <div className={`info-wide-head${lead.length ? '' : ' solo'}`}>
        <Head number={item.number} id={item.id} title={item.title} />
        {lead.length > 0 && <div className="info-wide-lead"><Blocks blocks={lead} /></div>}
      </div>
      {item.layout === 'features' ? <Features blocks={rest} /> : <Blocks blocks={rest} />}
    </Band>
  );
}

/** Two or more short sections side by side as tiles (each keeps its own h2). */
function BentoBand({ items, tone }) {
  const n = items.length;
  const wide = (i) => (n % 3 === 2 && i === 0) || (n % 3 === 1 && (i === 0 || i === n - 1));
  return (
    <Band as="div" tone={tone} deco={items[0].number}>
      <div className="info-bento">
        {items.map((it, i) => (
          <section key={it.id} className={`info-tile stagger ${acc(i)}${wide(i) ? ' span-2' : ''}`} style={{ '--i': i }} aria-labelledby={it.id}>
            <span className="info-num" aria-hidden="true">{pad(it.number)}<i /></span>
            <h2 id={it.id} className="info-tile-title"><Accent text={it.title} /></h2>
            <div className="info-tile-body"><Blocks blocks={it.blocks} /></div>
          </section>
        ))}
      </div>
    </Band>
  );
}

/** Approved case studies of this page's kind of work ("Recent activations", …). Left out when none match. */
function WorkBand({ work, tone }) {
  const items = caseStudiesOf(work.type || '', work.count || 3);
  if (!items.length) return null;
  return (
    <Band tone={tone} aria-labelledby="page-work">
      <div className="info-wide-head">
        <Head id="page-work" title={work.title || 'Our work'} />
        <p className="info-wide-lead"><Link to="/work" className="text-link">See all our work</Link></p>
      </div>
      <div className="case-grid">{items.map((cs, i) => <CaseCard key={cs.slug} cs={cs} i={i} />)}</div>
    </Band>
  );
}

/** This page's own client strip (logos, or client names), full width, fading in when scrolled to. */
function PageLogos({ logos, names, title }) {
  const ref = useReveal();
  return (
    <section ref={ref} className={`page-logos rv${names ? ' page-names' : ''}`} aria-labelledby="page-logos-title">
      <p id="page-logos-title" className="ticker-label">{title || PAGE_LOGO_TITLE}</p>
      {names ? <NameMarquee items={names} /> : <LogoMarquee logos={logos} />}
    </section>
  );
}

/** Client names chosen for a page: the client of each case study that still exists. */
const pageNames = (slugs) => (Array.isArray(slugs) ? slugs : [])
  .map((s) => getCaseStudy(s)).filter((cs) => cs && cs.client)
  .map((cs) => ({ name: cs.client, caseStudy: cs.slug }));

/** The page's call-to-action block, e.g. [Start your brand] · WhatsApp us · Book a call. */
function Closing({ hero }) {
  const ref = useReveal();
  return (
    <section ref={ref} className="info-closing info-closing-actions rv" aria-label="Next step">
      <Actions primary={{ label: hero.ctaLabel || 'Talk to our team', to: hero.ctaLink || '/contact' }} book />
    </section>
  );
}

export function Related({ pages, label = 'Keep exploring' }) {
  if (!pages.length) return null;
  return (
    <nav className="info-related-band" aria-label="More from NOVA">
      <div className="info-related-inner">
        <p className="info-related-label">{label}</p>
        <div className="info-related-grid">
          {pages.map((p, i) => (
            <Link key={p.slug} to={`/${p.slug}`} className={`info-related-card ${acc(i)}`}>
              <span className="info-related-eyebrow">{p.eyebrow || p.section || 'NOVA'}</span>
              <strong>{p.title}</strong>
              <span className="info-related-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}

/** Back link: a nested page goes back to its folder's page while that is live; everything else to Home. */
function backLink(page) {
  const [folder, rest] = page.slug.split('/');
  const parent = rest ? getPage(folder) : null;
  return parent ? { to: `/${parent.slug}`, label: `Back to ${parent.menu?.label || parent.title}` } : { to: '/', label: 'Home' };
}

function InfoPageView({ slug }) {
  const page = getPage(slug);

  useSeo({
    title: page ? (page.seoTitle || page.title) : 'Page not found | NOVA',
    description: page ? page.seoDescription : '',
    path: `/${slug}`,
    noindex: !page,
  });

  if (!page) return <NotFound />;
  const hero = page.hero || {};
  const related = Array.isArray(page.related)
    ? page.related.map(getPage).filter(Boolean)
    : enabledPages().filter((p) => p.slug !== page.slug);
  const names = page.logoMode === 'names' ? pageNames(page.clientNames) : null;
  const logos = names ? [] : cleanLogos(page.logos);
  const strip = names
    ? names.length > 0 && <PageLogos names={names} title={page.logoTitle} />
    : logos.length > 0 && <PageLogos logos={logos} title={page.logoTitle} />;
  // "after-N": the strip follows the section started by the Nth heading ("Who we work with").
  const afterMatch = /^after-(\d+)$/.exec(page.logoPlace || '');
  const afterN = afterMatch ? Number(afterMatch[1]) : 0;
  const lastHeading = (b) => (b.kind === 'bento' ? Math.max(...b.items.map((it) => it.number)) : b.item.number);

  const bands = toBands(toSections(page.blocks));
  const intro = bands.find((b) => b.kind === 'intro');
  const sections = bands.filter((b) => b.kind !== 'intro');
  // Case studies go just before the FAQs (or at the end when there are none).
  const faqAt = sections.findIndex((b) => b.kind === 'section' && b.item.layout === 'faq');
  const workAt = page.work ? (faqAt < 0 ? sections.length : faqAt) : -1;
  let t = 0;
  const tone = () => TONES[t++ % TONES.length];

  return (
    <article className="info-page" aria-labelledby="page-title">
      <PageHero title={page.title} sub={hero.sub} back={backLink(page)}>
        {hero.ctaLabel && hero.ctaLink && <Actions primary={{ label: hero.ctaLabel, to: hero.ctaLink }} />}
      </PageHero>
      {!afterN && page.logoPlace !== 'end' && strip}
      <PageTitle text={page.eyebrow} />

      {intro && (
        <Band as="div" tone="intro">
          <div className="info-intro"><Blocks blocks={intro.blocks} /></div>
        </Band>
      )}

      {sections.map((b, i) => (
        <div key={i} className="band-slot">
          {i === workAt && <WorkBand work={page.work} tone={tone()} />}
          {b.kind === 'bento' ? <BentoBand items={b.items} tone={tone()} /> : <SectionBand item={b.item} tone={tone()} />}
          {afterN > 0 && lastHeading(b) >= afterN && (i === 0 || lastHeading(sections[i - 1]) < afterN) && strip}
        </div>
      ))}
      {workAt === sections.length && <WorkBand work={page.work} tone={tone()} />}

      {(page.logoPlace === 'end' || (afterN > 0 && !sections.some((b) => lastHeading(b) >= afterN))) && strip}
      {/* A page that already ends with its own buttons (About → Join us) needs no second call to action. */}
      {page.blocks?.[page.blocks.length - 1]?.type !== 'cta' && <Closing hero={hero} />}
      <Related pages={related} />
    </article>
  );
}

/** Route element for /:pageSlug and /:parent/:pageSlug. */
export default function InfoPage() {
  const { parent, pageSlug } = useParams();
  const slug = parent ? `${parent}/${pageSlug}` : pageSlug;
  return <InfoPageView key={slug} slug={slug} />;
}
