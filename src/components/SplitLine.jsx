// ─────────────────────────────────────────
//  SplitLine
//  One headline line split into per-character spans (.ch) that cascade
//  up when a parent class flips (home: `body.loaded .hero-title`,
//  pages: `body.loaded .page-hero.is-in`). Chars are grouped into
//  words so a line can wrap between words but never mid-word.
//  Purely visual: wrap it in aria-hidden and give screen readers the
//  plain text (see InfoPage), or keep it inside a real heading (Hero).
// ─────────────────────────────────────────
import useSplitChars from '../hooks/useSplitChars';

/** `accent`: the line is set in the accent style (italic, NOVA red — see .ln-accent). */
export default function SplitLine({ text, startIndex = 0, shimmer, accent, base = 0.55, step = 0.028 }) {
  const chars = useSplitChars(text, startIndex);
  const words = [];
  let word = [];
  chars.forEach((c) => {
    if (c.char === ' ') { words.push(word); word = []; }
    else word.push(c);
  });
  words.push(word);

  return (
    <span className={`ln${accent ? ' ln-accent' : ''}`}>
      <span className={shimmer ? 'shimmer' : undefined}>
        {words.map((w, wi) => (
          <span key={wi}>
            {wi > 0 && ' '}
            <span className="word">
              {w.map(({ char, delay }, i) => (
                <span key={i} className="ch" style={{ transitionDelay: `${base + delay * step}s` }}>
                  {char}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
