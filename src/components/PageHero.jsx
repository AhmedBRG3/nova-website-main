// ─────────────────────────────────────────
//  PageHero
//  Top of every page except Home (pages from /admin → Pages, Work, Contact):
//  the home page's animated 3D scene, a back link, eyebrow, the cascading
//  H1 in the home hero's type, a subtitle and the call-to-action block.
//  The H1 takes focus on arrival (keyboard and screen-reader users start at
//  the new page); render the page with a key so moving between pages
//  replays the entrance.
// ─────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useScrollEngine from '../hooks/useScrollEngine';
import initIcosahedronScene from '../three/icosahedronScene';
import RichText from './RichText';
import SplitLine from './SplitLine';
import { reducedMotion } from './bands';

/** Headline size step (see .page-hero-title in GlobalStyles): home-hero size up to 24 characters. */
const titleSize = (title) => (title.length > 48 ? ' is-long' : title.length > 24 ? ' is-md' : '');

export default function PageHero({ title, sub, back, children }) {
  const titleRef = useRef(null);
  const bgRef = useRef(null);
  const contentRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [shown, setShown] = useState(false);

  // The home page's 3D scene. With reduced motion it draws a few frames and then holds still.
  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const scene = initIcosahedronScene(canvasRef.current);
    sceneRef.current = scene;
    const hold = reducedMotion() ? setTimeout(() => scene.setRunning(false), 150) : null;
    return () => { clearTimeout(hold); scene.cleanup(); sceneRef.current = null; };
  }, []);

  // Flip .is-in after the first paint so the headline cascade plays on every
  // page visit (body.loaded alone is already set after the first page).
  useEffect(() => {
    let inner;
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setShown(true)); });
    titleRef.current?.focus({ preventScroll: true });
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
  }, []);

  const still = reducedMotion();
  useScrollEngine(({ sy }) => {
    const vh = window.innerHeight;
    if (!still) sceneRef.current?.setRunning(sy < vh * 1.15); // no point rendering what nobody sees
    if (still || sy > vh * 1.2) return;
    if (bgRef.current) bgRef.current.style.transform = `translate3d(0,${(sy * 0.28).toFixed(1)}px,0) scale(1.06)`;
    if (contentRef.current) {
      contentRef.current.style.transform = `translate3d(0,${(sy * 0.16).toFixed(1)}px,0)`;
      contentRef.current.style.opacity = String(Math.max(0, 1 - sy / (vh * 0.8)));
    }
  });

  return (
    <div className={`page-hero has-3d${shown ? ' is-in' : ''}`}>
      <div ref={bgRef} className="page-hero-bg">
        <canvas ref={canvasRef} className="page-hero-canvas" aria-hidden="true" />
      </div>
      <div className="page-hero-shade" />
      <div ref={contentRef} className="page-hero-content">
        {back && <Link to={back.to} className="page-hero-back">← {back.label}</Link>}
        <h1 id="page-title" ref={titleRef} tabIndex={-1} className={`page-hero-title${titleSize(title)}`}>
          <span className="vh">{title}</span>
          {/* Same letter cascade as the home hero; long titles get a quicker step so they finish in ~1s. */}
          <span aria-hidden="true"><SplitLine text={title} base={0.3} step={Math.min(0.028, 1.1 / title.length)} /></span>
        </h1>
        {sub && <RichText className="page-hero-sub" text={sub} />}
        {children && <div className="page-hero-btns">{children}</div>}
      </div>
      <div className="page-hero-scroll" aria-hidden="true"><span>Scroll</span><i /></div>
    </div>
  );
}
