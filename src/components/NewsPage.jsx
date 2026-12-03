// ─────────────────────────────────────────
//  NewsPage — /news: what's new at NOVA (written in /admin → News).
//  Editorial layout, top to bottom:
//   1. Photo hero: a big "NEWS" over a darkened photo (an older post's photo,
//      or a case-study photo), the headline and intro from Site text.
//   2. Lead + list: the newest post as a tall photo card with its title on
//      the photo; beside it the next four as small rows (thumbnail, date, title).
//   3. Spotlight: one full-width photo card with a short summary and a
//      "Read more" button: the next upcoming event, or the next post.
//   4. "Read the latest": every post as light cards on a dark band, three to
//      a row, with a type filter (All · Company news · Projects · Events, kept
//      in ?type=) and "See more" in steps of nine.
//   5. The closing call to action.
//  Posts that are drafts or dated in the future are not shown.
// ─────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CASE_STUDIES, NEWS_TYPES, SITE, getCaseStudy, getWorkPhoto, isUpcoming, openNews } from '../data/caseStudies';
import useReveal from '../hooks/useReveal';
import useSeo from '../hooks/useSeo';
import RichText from './RichText';
import { PostPhoto, eventDates, formatDate } from './NewsCard';
import { Actions } from './bands';

const STEP = 9; // cards per "See more"

/** "28 Nov 2026 / Project highlight" (events: their dates). */
function meta(p) {
  const when = p.type === 'event' && p.event?.start ? eventDates(p.event) : formatDate(p.date);
  return `${when} / ${NEWS_TYPES[p.type] || 'News'}`;
}

/** The small line under a title: the client (project), the venue (event). */
function byline(p) {
  if (p.type === 'project') return getCaseStudy(p.caseStudy)?.client || '';
  if (p.type === 'event') return [p.event?.venue, p.event?.city].filter(Boolean).join(', ');
  if (p.type === 'insight') return p.author || 'NOVA';
  return 'NOVA';
}

const PostLink = ({ post, className = 'news-card-a' }) => <Link to={`/news/${post.slug}`} className={className}>{post.title}</Link>;

function Hero({ c, photoId }) {
  const ref = useRef(null);
  const photo = photoId ? getWorkPhoto(photoId) : null;
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <header className="news-hero">
      {photo && (
        <picture className="news-hero-bg" aria-hidden="true">
          {photo.srcSetWebp && <source type="image/webp" srcSet={photo.srcSetWebp} sizes="100vw" />}
          <img src={photo.fallback} srcSet={photo.srcSetJpg} sizes="100vw" alt="" decoding="async" fetchPriority="high" />
        </picture>
      )}
      <div className="news-hero-content">
        <Link to="/" className="page-hero-back">← Home</Link>
        <h1 id="page-title" ref={ref} tabIndex={-1} className="news-hero-title">News</h1>
        {c.title && <p className="news-hero-lead">{c.title}</p>}
        {c.text && <RichText className="news-hero-sub" text={c.text} />}
      </div>
    </header>
  );
}

function Lead({ post }) {
  return (
    <article className={`news-lead${post.photo?.id ? '' : ' no-photo'}`}>
      <div className="news-lead-img"><PostPhoto post={post} sizes="(max-width:900px) 92vw, 58vw" eager /></div>
      <div className="news-lead-body">
        <p className="news-kicker">{meta(post)}</p>
        <h2 className="news-lead-title"><PostLink post={post} /></h2>
        {byline(post) && <p className="news-by">{byline(post)}</p>}
      </div>
    </article>
  );
}

function SideItem({ post }) {
  return (
    <li className="news-side-item">
      <div className="news-side-img">{post.photo?.id ? <PostPhoto post={post} sizes="(max-width:900px) 38vw, 14vw" /> : <span className="news-noimg" aria-hidden="true">N</span>}</div>
      <div>
        <p className="news-kicker">{meta(post)}</p>
        <h3 className="news-side-title"><PostLink post={post} /></h3>
      </div>
    </li>
  );
}

function Spotlight({ post }) {
  const ref = useReveal();
  return (
    <section ref={ref} className={`news-spot rv${post.photo?.id ? '' : ' no-photo'}`} aria-labelledby="news-spot-title">
      <div className="news-spot-img"><PostPhoto post={post} sizes="(max-width:1300px) 94vw, 1200px" /></div>
      <div className="news-spot-body">
        <p className="news-kicker">{isUpcoming(post) ? `Upcoming event · ${meta(post).split(' / ')[0]}` : meta(post)}</p>
        <h2 id="news-spot-title" className="news-spot-title">{post.title}</h2>
        {byline(post) && <p className="news-by">{byline(post)}</p>}
        {post.summary && <RichText as="p" className="news-spot-text" text={post.summary} />}
        <Link to={`/news/${post.slug}`} className="btn-p news-spot-btn" aria-label={`Read more: ${post.title}`}>Read more</Link>
      </div>
    </section>
  );
}

function Tile({ post, i }) {
  return (
    <article className="news-tile stagger" style={{ '--i': i % 3 }}>
      <div className="news-tile-img">{post.photo?.id ? <PostPhoto post={post} /> : <span className="news-noimg" aria-hidden="true">NOVA</span>}</div>
      <p className="news-tile-meta">{meta(post)}</p>
      <h3 className="news-tile-title"><PostLink post={post} /></h3>
    </article>
  );
}

/** "Read the latest": every post, filtered by type, nine at a time. */
function Latest({ all }) {
  const ref = useReveal();
  const [params, setParams] = useSearchParams();
  const [count, setCount] = useState(STEP);
  const types = Object.keys(NEWS_TYPES).filter((t) => all.some((p) => p.type === t));
  const type = types.includes(params.get('type')) ? params.get('type') : '';
  const shown = all.filter((p) => !type || p.type === type);
  const choose = (t) => { setCount(STEP); setParams(t ? { type: t } : {}, { replace: true, preventScrollReset: true }); };

  return (
    <section ref={ref} className="news-latest rv" aria-labelledby="latest-news">
      <div className="news-latest-inner">
        <div className="news-latest-head">
          <span className="news-latest-rule" aria-hidden="true" />
          <h2 id="latest-news" className="news-latest-title">Read the latest</h2>
        </div>
        {types.length > 1 && (
          <div className="news-filters" role="group" aria-label="Filter the news">
            <button type="button" aria-pressed={!type} onClick={() => choose('')}>All</button>
            {types.map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => choose(t)}>{NEWS_TYPES[t]}</button>)}
          </div>
        )}
        <p className="vh" role="status">{Math.min(count, shown.length)} of {shown.length} posts shown</p>
        <div className="news-tiles">{shown.slice(0, count).map((p, i) => <Tile key={p.slug} post={p} i={i} />)}</div>
        {shown.length > count && (
          <p className="news-more"><button type="button" className="btn-g" onClick={() => setCount((n) => n + STEP)}>See more</button></p>
        )}
      </div>
    </section>
  );
}

export default function NewsPage() {
  const c = SITE.newsPage || {};
  useSeo({ title: c.seoTitle || 'News | NOVA', description: c.seoDescription || '', path: '/news' });
  const topRef = useReveal();
  const all = openNews();

  // Spotlight: the next upcoming event; with none, the sixth post (after the lead and its four).
  const nextEvent = all.filter(isUpcoming).sort((a, b) => a.event.start.localeCompare(b.event.start))[0];
  const others = all.filter((p) => p !== nextEvent);
  const lead = others[0];
  const side = others.slice(1, 5);
  const spot = nextEvent || others[5];
  // Hero photo: one not already shown above the fold (the oldest such post's), else a case study's.
  const used = new Set([lead, ...side, spot].filter(Boolean).map((p) => p.photo?.id));
  const heroPhoto = [...all].reverse().map((p) => p.photo?.id).find((id) => id && !used.has(id))
    || CASE_STUDIES.flatMap((cs) => cs.photos).find((id) => !used.has(id));

  return (
    <article className="news-page" aria-labelledby="page-title">
      <Hero c={c} photoId={heroPhoto} />

      {all.length === 0 && <p className="news-empty">{c.emptyText || 'Nothing here yet. Check back soon.'}</p>}

      {lead && (
        <section ref={topRef} className={`news-top rv${side.length ? '' : ' solo'}`} aria-label="Newest posts">
          <Lead post={lead} />
          {side.length > 0 && <ul className="news-side">{side.map((p) => <SideItem key={p.slug} post={p} />)}</ul>}
        </section>
      )}

      {spot && <Spotlight post={spot} />}

      {all.length > 0 && <Latest all={all} />}

      <section className="info-closing" aria-labelledby="news-cta">
        <h2 id="news-cta" className="info-closing-title home-cta-title">{c.ctaText || 'Planning something for your brand?'}</h2>
        <Actions primary={{ label: 'Talk to our team', to: '/contact' }} whatsapp={false} className="center" />
      </section>
    </article>
  );
}
