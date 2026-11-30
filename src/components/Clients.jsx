// ─────────────────────────────────────────
//  Clients — "Trusted by leading brands" (home page)
//    • Client logos uploaded in /admin → Client logos scroll here
//      (LogoMarquee). Pages have their own strips (InfoPage).
//    • With no logos: the client names from the home text, in two
//      infinite rows scrolling in opposite directions (hover pauses).
//  Screen readers get one plain list of the names; the moving copies
//  are hidden from them and from reduced-motion users.
// ─────────────────────────────────────────
import { CLIENTS } from '../data';
import { CLIENT_LOGOS } from '../data/caseStudies';
import LogoMarquee, { loop } from './LogoMarquee';

function NameRow({ names, reverse }) {
  const { track } = loop(names, names.length);
  return (
    <div className={`ticker-inner${reverse ? ' is-repeat' : ''}`}>
      <div className={`ticker-track${reverse ? ' rev' : ''}`}>
        {track.map((name, i) => (
          <span key={i} className="client-name" data-copy={i >= names.length || undefined}>{name}</span>
        ))}
      </div>
    </div>
  );
}

export default function Clients() {
  return (
    <section id="clients" className="light-section" aria-labelledby="clients-label">
      <p id="clients-label" className="ticker-label">Trusted by leading brands</p>
      {CLIENT_LOGOS.length ? <LogoMarquee logos={CLIENT_LOGOS} /> : (
        <>
          <ul className="vh">{CLIENTS.map((n, i) => <li key={i}>{n}</li>)}</ul>
          <div aria-hidden="true">
            <NameRow names={CLIENTS} />
            <NameRow names={[...CLIENTS].reverse()} reverse />
          </div>
        </>
      )}
    </section>
  );
}
