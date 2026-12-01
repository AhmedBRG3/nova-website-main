// ─────────────────────────────────────────
//  Bands — the building blocks of every page (Home, Work, Contact, the
//  pages written in /admin → Pages and case studies), in NOVA's look:
//  full-width coloured bands, Newsreader headings with one italic shimmer
//  word, accents rotating red / ember / gold.
//
//  What is clickable follows the content brief:
//    • one primary button per call-to-action block; other actions
//      ("WhatsApp us", "Book a call") are text links (<Actions>)
//    • cards that lead somewhere are links only while their target is
//      live (isLive) — a card for a hidden page is plain text
//    • everything else is text.
// ─────────────────────────────────────────
import { Link } from 'react-router-dom';
import { CASE_STUDIES, SITE, categoryLabel, getCaseStudy, getJob, getPage, getPost, getWorkPhoto, workKind } from '../data/caseStudies';
import { whatsappUrl } from '../data';
import useReveal from '../hooks/useReveal';
import RichText from './RichText';

export const ACCENTS = ['red', 'ember', 'gold'];
export const acc = (i) => `acc-${ACCENTS[i % ACCENTS.length]}`;
export const pad = (n) => String(n).padStart(2, '0');
export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Whether a site address leads to something that exists right now (hidden pages don't). */
export function isLive(to) {
  if (!to) return false;
  if (/^(https?:|mailto:|tel:)/.test(to)) return true;
  const path = to.split('#')[0];
  if (path === '' || path === '/' || path === '/work' || path === '/contact' || path === '/careers' || path === '/news') return true;
  const m = /^\/work\/([a-z0-9-]+)$/.exec(path);
  if (m) return !!getCaseStudy(m[1]);
  const job = /^\/careers\/([a-z0-9-]+)$/.exec(path);
  if (job) return !!getJob(job[1]);
  const post = /^\/news\/([a-z0-9-]+)$/.exec(path);
  if (post) return !!getPost(post[1]);
  return !!getPage(path.replace(/^\//, ''));
}

/** Site links use the router; everything else is a normal link (external ones open in a new tab). */
export function SmartLink({ to, className, children, ...rest }) {
  if (/^(\/|#)/.test(to)) return <Link to={to.startsWith('#') ? `/${to}` : to} className={className} {...rest}>{children}</Link>;
  const external = /^https?:/.test(to);
  return <a href={to} className={className} {...(external ? { target: '_blank', rel: 'noopener' } : {})} {...rest}>{children}</a>;
}

/**
 * A call-to-action block: one primary button, then "WhatsApp us" (and "Book a call"
 * when a booking page is set in /admin → Site text) as text links.
 */
export function Actions({ primary, book = false, whatsapp = true, className = '' }) {
  const booking = SITE.contactPage?.bookingUrl;
  return (
    <div className={`actions ${className}`}>
      {primary?.label && primary?.to && <SmartLink to={primary.to} className="btn-p">{primary.label}</SmartLink>}
      {whatsapp && <a href={whatsappUrl()} className="text-link" target="_blank" rel="noopener">WhatsApp us</a>}
      {book && booking && <a href={booking} className="text-link" target="_blank" rel="noopener">Book a call</a>}
    </div>
  );
}

/**
 * "Brief: the goal…" → bold "Brief" + the rest (lists and steps only).
 * `stacked`: the bold part sits on its own line as a small title (cards, steps).
 */
export function LeadIn({ text, stacked }) {
  const i = text.indexOf(': ');
  if (i > 0 && i <= 60 && !text.slice(0, i).includes('[')) {
    return stacked
      ? <><strong>{text.slice(0, i)}</strong><span className="vh">: </span><RichText as="span" text={text.slice(i + 2)} /></>
      : <><strong>{text.slice(0, i)}</strong>: <RichText as="span" text={text.slice(i + 2)} /></>;
  }
  return <RichText as="span" text={text} />;
}

/** The home page's heading style: the last word in the italic red-gold shimmer. */
export function Accent({ text }) {
  const t = String(text || '').trim();
  const i = t.lastIndexOf(' ');
  return i < 0 ? <em className="shimmer">{t}</em> : <>{t.slice(0, i + 1)}<em className="shimmer">{t.slice(i + 1)}</em></>;
}

/** Site photos live in /work (work-05); photos uploaded in the admin in /uploads (up-3fa9c01b2e). */
export const photoUrl = (id, w, ext = 'jpg') => `/${id.startsWith('up-') ? 'uploads' : 'work'}/${id}-${w}.${ext}`;

/** `webp: false` = the server couldn't make WebP copies, so only JPEG is offered. */
export function Photo({ id, widths, webp, alt, className, sizes }) {
  if (!id || !widths?.length) return null;
  const set = (ext) => widths.map((w) => `${photoUrl(id, w, ext)} ${w}w`).join(', ');
  return (
    <picture>
      {webp !== false && <source type="image/webp" srcSet={set('webp')} sizes={sizes} />}
      <img className={className} src={photoUrl(id, Math.max(...widths))} srcSet={set('jpg')} sizes={sizes} alt={alt} loading="lazy" decoding="async" />
    </picture>
  );
}

/** A full-width coloured band that fades in when scrolled to; `deco` = the big outlined number behind it. */
export function Band({ as: Tag = 'section', tone, deco, className = '', children, ...rest }) {
  const ref = useReveal();
  return (
    <Tag ref={ref} className={`info-band tone-${tone} rv ${className}`} {...rest}>
      {deco != null && <span className="info-deco" aria-hidden="true">{pad(deco)}</span>}
      <div className="info-band-inner">{children}</div>
    </Tag>
  );
}

/**
 * The page's small label (e.g. "About NOVA", "Marketing Strategy & Consultancy") shown as a
 * title right after the hero and its logo strip. Nothing is drawn when the label is empty.
 */
export function PageTitle({ text }) {
  const ref = useReveal();
  if (!text) return null;
  return (
    <div ref={ref} className="page-title-band rv">
      <h2 className="logos-title page-title"><Accent text={text} /></h2>
    </div>
  );
}

/** Section heading: "01 —" + the h2 with its shimmer word. */
export function Head({ number, id, title, children }) {
  return (
    <header className="info-head">
      {number != null && <span className="info-num" aria-hidden="true">{pad(number)}<i /></span>}
      <h2 id={id} className="info-h2"><Accent text={title} /></h2>
      {children}
    </header>
  );
}

/** "[Brand Activations](/services/brand-activations): Sampling, …" → { title, to, text }, or null. */
function linkItem(text) {
  const m = /^\[([^\]\n]+)\]\((\/[a-z0-9/#-]*)\)(?::\s*|\s+[—–-]\s+)(.*)$/s.exec(text);
  return m ? { title: m[1], to: m[2], text: m[3] } : null;
}

/** A card that opens a page while that page is live; otherwise the same card as plain text. */
export function LinkCard({ title, text, to, i = 0, as: Tag = 'article', className = '' }) {
  const live = isLive(to);
  return (
    <Tag className={`link-card stagger ${acc(i)}${live ? ' is-link' : ''} ${className}`} style={{ '--i': i }}>
      <span className="info-card-mark" aria-hidden="true" />
      <h3 className="link-card-title">{live ? <SmartLink to={to} className="link-card-a">{title}</SmartLink> : title}</h3>
      {text && <RichText as="p" className="link-card-text" text={text} />}
      {live && <span className="link-card-arrow" aria-hidden="true">→</span>}
    </Tag>
  );
}

/** A job's facts as small chips: team, location, type, where the work happens. */
export function JobMeta({ job }) {
  const facts = [job.team, job.location, job.type, job.workplace].filter(Boolean);
  return <ul className="job-meta" aria-label="Job details">{facts.map((f) => <li key={f}>{f}</li>)}</ul>;
}

/** Numbered feature cards ("Why NOVA"): [{ title, text }]. `wideFirst` gives the first card more room. */
export function FeatureCards({ items, wideFirst = false }) {
  return (
    <div className={`info-features n-${Math.min(items.length, 5)}${wideFirst ? ' wide-first' : ''}`}>
      {items.map((g, i) => (
        <article key={i} className={`info-feature stagger ${acc(i)}`} style={{ '--i': i }}>
          <span className="info-feature-n" aria-hidden="true">{pad(i + 1)}</span>
          <h3 className="info-feature-title">{g.title}</h3>
          {g.blocks ? <Blocks blocks={g.blocks} /> : <RichText className="info-p" text={g.text || ''} />}
        </article>
      ))}
    </div>
  );
}

/** First sentence of a case study's result, for the cards. */
const firstSentence = (s) => (String(s || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').match(/^.*?[.!?](\s|$)/)?.[0] || String(s || '')).trim();

const CARD_SIZES = '(max-width:768px) 92vw, (max-width:1200px) 45vw, 380px';

/** One case study as a card: photo, client, type of work, one-line result. The whole card opens it. */
export function CaseCard({ cs, i = 0 }) {
  const photo = getWorkPhoto(cs.photos?.[0]);
  const { type } = workKind(cs);
  const line = firstSentence(cs.result);
  return (
    <article className={`case-card stagger ${acc(i)}`} style={{ '--i': i % 6 }}>
      <div className="case-card-img">
        {photo && (
          <picture>
            {photo.srcSetWebp && <source type="image/webp" srcSet={photo.srcSetWebp} sizes={CARD_SIZES} />}
            <img src={photo.fallback} srcSet={photo.srcSetJpg} sizes={CARD_SIZES} width={800} height={Math.round(800 / photo.aspect)}
              alt={cs.photoAlts?.[cs.photos[0]] || ''} loading="lazy" decoding="async" />
          </picture>
        )}
      </div>
      <div className="case-card-body">
        <span className="case-card-type">{categoryLabel(type) || String(cs.tag || '').split('·').pop().trim()}</span>
        <h3 className="case-card-client"><Link to={`/work/${cs.slug}`} className="case-card-a">{cs.client}</Link></h3>
        <p className="case-card-project">{cs.project}</p>
        {line && <p className="case-card-result">{line}</p>}
      </div>
    </article>
  );
}

/** Case studies of one type ('' = any), in their order. */
export const caseStudiesOf = (type, count) => CASE_STUDIES.filter((c) => !type || workKind(c).categories.includes(type)).slice(0, count);

// ── Content blocks (pages written in /admin → Pages) ──

export function Block({ block }) {
  switch (block.type) {
    case 'h3': return <h3 className="info-h3">{block.text}</h3>;
    case 'list':
      return (
        <ul className="info-cards">
          {(block.items || []).map((t, i) => {
            const li = linkItem(t);
            if (li) return <LinkCard key={i} as="li" i={i} {...li} />;
            return (
              <li key={i} className={`stagger ${acc(i)}`} style={{ '--i': i }}>
                <span className="info-card-mark" aria-hidden="true" /><LeadIn text={t} stacked />
              </li>
            );
          })}
        </ul>
      );
    case 'steps': {
      const items = block.items || [];
      const cols = items.length > 5 ? 3 : Math.max(1, items.length);
      return (
        <ol className={`info-steps${items.length > 5 ? ' wrap3' : ''}`} style={{ '--cols': cols }}>
          {items.map((t, i) => (
            <li key={i} className="stagger" style={{ '--i': i }}>
              <span className="info-step-n" aria-hidden="true">{pad(i + 1)}</span>
              <div><LeadIn text={t} stacked /></div>
            </li>
          ))}
        </ol>
      );
    }
    case 'faqs':
      return (
        <div className="info-faq">
          {block.items.map((f, i) => (
            <details key={i} className="stagger" style={{ '--i': i }}>
              <summary>{f.q}</summary>
              <RichText className="info-faq-a" text={f.a || ''} />
            </details>
          ))}
        </div>
      );
    case 'cta':
      return <p className="info-cta-inline"><SmartLink to={block.link || '/contact'} className="btn-p">{block.label}</SmartLink></p>;
    case 'image':
      return (
        <figure className="info-figure">
          <Photo id={block.image} widths={block.widths} webp={block.webp} alt={block.alt || ''} sizes="(max-width: 900px) 100vw, 1180px" />
        </figure>
      );
    default: return <RichText className="info-p" text={block.text || ''} />;
  }
}

/** Neighbouring button blocks form one call-to-action block: the first is the primary button, the rest are text links. */
function ButtonRow({ buttons }) {
  return (
    <div className="actions info-cta-inline">
      {buttons.map((c, i) => <SmartLink key={i} to={c.link || '/contact'} className={i === 0 ? 'btn-p' : 'text-link'}>{c.label}</SmartLink>)}
    </div>
  );
}

export function Blocks({ blocks }) {
  const out = [];
  for (let i = 0; i < blocks.length; i += 1) {
    if (blocks[i].type !== 'cta') { out.push(<Block key={i} block={blocks[i]} />); continue; }
    const run = [blocks[i]];
    while (blocks[i + 1]?.type === 'cta') { i += 1; run.push(blocks[i]); }
    out.push(run.length > 1 ? <ButtonRow key={i} buttons={run} /> : <Block key={i} block={run[0]} />);
  }
  return out;
}
