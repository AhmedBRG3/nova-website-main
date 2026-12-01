// ─────────────────────────────────────────
//  LogoMarquee
//  Scrolling client logos, shared by the home page strip (Clients.jsx)
//  and each page's own strip (InfoPage.jsx). One row; two rows in
//  opposite directions from 10 logos. Each row's list is doubled so the
//  loop point is invisible; hovering a row pauses it.
//  A logo linked to a client's case study (/admin → Client logos → Client)
//  opens it when clicked.
//  Screen readers get one plain list of the names (linked ones as links);
//  the moving copies are hidden from them and can't be tabbed to (and
//  reduced-motion users see one still, centred set — see the ticker rules
//  in GlobalStyles). Keyboard users tab through the list's links, which
//  show as a row of client names while one has focus.
// ─────────────────────────────────────────
import { Link } from 'react-router-dom';
import { getCaseStudy } from '../data/caseStudies';

/** The case study a logo opens, if it is linked to one that still exists. */
const caseOf = (logo) => (logo.caseStudy ? getCaseStudy(logo.caseStudy) : undefined);

/** Repeat a short list until one half of the loop is wide enough, then double it. */
export function loop(items, min) {
  let half = [...items];
  while (half.length < min) half = half.concat(items);
  return { half: half.length, track: [...half, ...half] };
}

function Logo({ logo, copy }) {
  // Wide logos are drawn a little shorter and tall ones a little taller, so they look equally big.
  const s = Math.min(1.3, Math.max(0.6, Math.sqrt(2.6 / (logo.w / logo.h))));
  const cs = caseOf(logo);
  const pic = (
    <picture className="client-logo" style={{ '--s': s.toFixed(3) }} data-copy={(!cs && copy) || undefined}>
      {logo.webp && <source type="image/webp" srcSet={`/uploads/${logo.id}.webp`} />}
      <img
        src={`/uploads/${logo.id}.png`}
        width={logo.w}
        height={logo.h}
        alt=""
        loading="lazy"
        decoding="async"
        onError={(e) => { (e.currentTarget.closest('a') || e.currentTarget.closest('picture')).hidden = true; }}
      />
    </picture>
  );
  if (!cs) return pic;
  return (
    <Link to={`/work/${cs.slug}`} className="client-logo-link" tabIndex={-1} title={`${logo.name} — see the case study`} data-copy={copy || undefined}>
      {pic}
    </Link>
  );
}

function LogoRow({ logos, reverse }) {
  const { half, track } = loop(logos, 8);
  return (
    <div className="ticker-inner">
      <div className={`ticker-track logo-track${reverse ? ' rev' : ''}`} style={{ animationDuration: `${Math.max(24, Math.round(half * 3.4))}s` }}>
        {track.map((l, i) => <Logo key={i} logo={l} copy={i >= logos.length} />)}
      </div>
    </div>
  );
}

/** Screen-reader list of the names (linked ones as links; shown while a link has keyboard focus). */
function NameList({ items }) {
  return (
    <ul className="logo-links">
      {items.map((l, i) => {
        const cs = caseOf(l);
        return cs
          ? <li key={i}><Link to={`/work/${cs.slug}`}>{l.name}<span className="vh"> — case study</span></Link></li>
          : <li key={i} className="logo-links-plain">{l.name}</li>;
      })}
    </ul>
  );
}

/** One row, two rows (opposite directions) from 10 items. */
const toRows = (items) => (items.length >= 10 ? [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)] : [items]);

/** `logos`: [{ id, name, w, h, webp }] — already checked (see cleanLogos in data/caseStudies.js). */
export default function LogoMarquee({ logos }) {
  return (
    <>
      <NameList items={logos} />
      <div aria-hidden="true">
        {toRows(logos).map((row, i) => <LogoRow key={i} logos={row} reverse={i === 1} />)}
      </div>
    </>
  );
}

function NameItem({ item, copy }) {
  const cs = caseOf(item);
  return cs
    ? <Link to={`/work/${cs.slug}`} className="client-name client-name-link" tabIndex={-1} title={`${item.name} — see the case study`} data-copy={copy || undefined}>{item.name}</Link>
    : <span className="client-name" data-copy={copy || undefined}>{item.name}</span>;
}

function NameRow({ items, reverse }) {
  const { half, track } = loop(items, 6);
  return (
    <div className="ticker-inner">
      <div className={`ticker-track${reverse ? ' rev' : ''}`} style={{ animationDuration: `${Math.max(24, Math.round(half * 4.5))}s` }}>
        {track.map((n, i) => <NameItem key={i} item={n} copy={i >= items.length} />)}
      </div>
    </div>
  );
}

/** A page's strip of client names (italic serif, like the home names): `items`: [{ name, caseStudy }]. */
export function NameMarquee({ items }) {
  return (
    <>
      <NameList items={items} />
      <div aria-hidden="true">
        {toRows(items).map((row, i) => <NameRow key={i} items={row} reverse={i === 1} />)}
      </div>
    </>
  );
}
