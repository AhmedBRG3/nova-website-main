// ─────────────────────────────────────────
//  News building blocks shared by /news and the post page:
//  dates, the post photo, the card (stretched-link pattern: only the title is the link)
//  and the event date block. A post's photo is a /work photo or an uploaded one (getWorkPhoto).
// ─────────────────────────────────────────
import { Link } from 'react-router-dom';
import { NEWS_TYPES, getWorkPhoto, isUpcoming } from '../data/caseStudies';
import RichText from './RichText';
import { acc } from './bands';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return { y, m: MONTHS[m - 1], d }; };

/** "2026-12-01" → "1 Dec 2026". */
export function formatDate(iso) {
  if (!iso) return '';
  const { y, m, d } = parts(iso);
  return `${d} ${m} ${y}`;
}

/** An event's dates: "14 Mar 2027" or "14–16 Mar 2027" or "30 Mar – 2 Apr 2027". */
export function eventDates(ev = {}) {
  if (!ev.start) return '';
  if (!ev.end || ev.end === ev.start) return formatDate(ev.start);
  const a = parts(ev.start); const b = parts(ev.end);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${a.m} ${a.y}`;
  if (a.y === b.y) return `${a.d} ${a.m} – ${b.d} ${b.m} ${a.y}`;
  return `${formatDate(ev.start)} – ${formatDate(ev.end)}`;
}

const SIZES = '(max-width:768px) 92vw, (max-width:1200px) 45vw, 380px';

/** The post's photo as <picture> (webp + jpg sets), or nothing when it has none. */
export function PostPhoto({ post, sizes = SIZES, eager = false }) {
  const photo = post.photo?.id ? getWorkPhoto(post.photo.id) : null;
  if (!photo) return null;
  return (
    <picture>
      {photo.srcSetWebp && <source type="image/webp" srcSet={photo.srcSetWebp} sizes={sizes} />}
      <img src={photo.fallback} srcSet={photo.srcSetJpg} sizes={sizes} width={800} height={Math.round(800 / photo.aspect)}
        alt={post.photo.alt || ''} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    </picture>
  );
}

/** Calendar-style block for an event: month, day. */
export function EventDate({ ev }) {
  const { m, d } = parts(ev.start);
  return <span className="news-date-block" aria-hidden="true"><b>{d}</b><i>{m}</i></span>;
}

export default function NewsCard({ post, i = 0 }) {
  const ev = post.event || {};
  const upcoming = isUpcoming(post);
  return (
    <article className={`news-card stagger ${acc(i)}${post.photo?.id ? '' : ' no-photo'}`} style={{ '--i': i % 6 }}>
      {post.photo?.id && <div className="news-card-img"><PostPhoto post={post} /></div>}
      <div className="news-card-body">
        <p className="news-meta">
          <span className="news-type">{NEWS_TYPES[post.type] || 'News'}</span>
          {post.type === 'event' ? <span>{eventDates(ev)}{upcoming ? '' : ' · past'}</span> : <time dateTime={post.date}>{formatDate(post.date)}</time>}
        </p>
        <h3 className="news-card-title"><Link to={`/news/${post.slug}`} className="news-card-a">{post.title}</Link></h3>
        {post.type === 'event' && ev.venue && <p className="news-venue">{[ev.venue, ev.city].filter(Boolean).join(', ')}</p>}
        <RichText as="p" className="news-card-text" text={post.summary} />
      </div>
    </article>
  );
}
