// ─────────────────────────────────────────
//  LogoMarquee
//  Scrolling client logos, shared by the home page strip (Clients.jsx)
//  and each page's own strip (InfoPage.jsx). One row; two rows in
//  opposite directions from 10 logos. Each row's list is doubled so the
//  loop point is invisible; hovering a row pauses it.
//  Screen readers get one plain list of the names; the moving copies are
//  hidden from them (and from reduced-motion users, who see one still,
//  centred set — see the ticker rules in GlobalStyles).
// ─────────────────────────────────────────

/** Repeat a short list until one half of the loop is wide enough, then double it. */
export function loop(items, min) {
  let half = [...items];
  while (half.length < min) half = half.concat(items);
  return { half: half.length, track: [...half, ...half] };
}

function Logo({ logo, copy }) {
  // Wide logos are drawn a little shorter and tall ones a little taller, so they look equally big.
  const s = Math.min(1.3, Math.max(0.6, Math.sqrt(2.6 / (logo.w / logo.h))));
  return (
    <picture className="client-logo" style={{ '--s': s.toFixed(3) }} data-copy={copy || undefined}>
      {logo.webp && <source type="image/webp" srcSet={`/uploads/${logo.id}.webp`} />}
      <img
        src={`/uploads/${logo.id}.png`}
        width={logo.w}
        height={logo.h}
        alt=""
        loading="lazy"
        decoding="async"
        onError={(e) => { e.currentTarget.closest('picture').hidden = true; }}
      />
    </picture>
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

/** `logos`: [{ id, name, w, h, webp }] — already checked (see cleanLogos in data/caseStudies.js). */
export default function LogoMarquee({ logos }) {
  const rows = logos.length >= 10 ? [logos.filter((_, i) => i % 2 === 0), logos.filter((_, i) => i % 2 === 1)] : [logos];
  return (
    <>
      <ul className="vh">{logos.map((l, i) => <li key={i}>{l.name}</li>)}</ul>
      <div aria-hidden="true">
        {rows.map((row, i) => <LogoRow key={i} logos={row} reverse={i === 1} />)}
      </div>
    </>
  );
}
