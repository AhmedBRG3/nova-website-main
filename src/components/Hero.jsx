// ─────────────────────────────────────────
//  Hero (home page)
//  The animated 3D scene behind the content brief's opening:
//  "All your marketing. One team. Built to deliver." (one line per
//  sentence, letters cascading up once the preloader is done), the intro,
//  one primary button (Contact page) + "WhatsApp us", and the line
//  "Plan it. Brand it. Build it." Text comes from /admin → Site text.
// ─────────────────────────────────────────
import { useEffect, useRef } from 'react';
import useScrollEngine from '../hooks/useScrollEngine';
import initIcosahedronScene from '../three/icosahedronScene';
import { SITE } from '../data/caseStudies';
import RichText from './RichText';
import SplitLine from './SplitLine';
import { Actions } from './bands';

/** "All your marketing. One team. Built to deliver." → one line per sentence. */
const toLines = (title) => String(title || '').split(/(?<=[.!?])\s+/).filter(Boolean);

export default function Hero() {
  const home = SITE.home || {};
  const lines = toLines(home.title);
  const canvasRef = useRef(null);
  const contentRef = useRef(null);
  const controlRef = useRef(null);

  useEffect(() => {
    controlRef.current = initIcosahedronScene(canvasRef.current);
    return () => controlRef.current?.cleanup();
  }, []);

  useScrollEngine(({ sy }) => {
    const vh = window.innerHeight;
    const f = Math.max(0, 1 - sy / (vh * 0.85));
    if (canvasRef.current) canvasRef.current.style.opacity = f;
    if (contentRef.current) {
      contentRef.current.style.transform = `translateY(${sy * 0.32}px) scale(${1 - Math.min(sy / vh, 1) * 0.06})`;
      contentRef.current.style.opacity = f;
    }
    controlRef.current?.setRunning(sy < vh * 1.15);
  });

  let start = 0;
  return (
    <section id="hero" aria-labelledby="hero-title">
      <canvas ref={canvasRef} id="three-canvas" />
      <div className="hero-vignette" />

      <div ref={contentRef} className="hero-content">
        <h1 id="hero-title" className={`hero-title${lines.join(' ').length > 40 ? ' is-long' : ''}`} style={{ perspective: 600 }}>
          {/* {' '} keeps a real space between lines for search engines / screen readers */}
          {lines.map((line, i) => {
            const el = <SplitLine key={i} text={line} startIndex={start} accent={i === lines.length - 1 && lines.length > 1} />;
            start += line.length;
            return i ? [' ', el] : el;
          })}
        </h1>

        {home.text && <RichText className="hero-sub" text={home.text} />}

        <div className="hero-btns">
          <Actions primary={{ label: home.button || 'Talk to our team', to: '/contact' }} />
        </div>
        {home.tagline && <p className="hero-tagline">{home.tagline}</p>}
      </div>

      <div className="scroll-ind" aria-hidden="true">
        <span>Scroll</span>
        <div className="scroll-line" />
      </div>
    </section>
  );
}
