// ─────────────────────────────────────────
//  NewsPost — /news/<slug>: one post. Company news: text. Project highlight: photo, text and a
//  button to the case study. Event: dates and venue block, text, link to the event site.
//  A draft, future-dated or unknown post shows the not-found page. Then up to 3 other posts.
// ─────────────────────────────────────────
import { Link, useParams } from 'react-router-dom';
import { NEWS_TYPES, SITE, getCaseStudy, getPost, isUpcoming, openNews } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import NotFound from './NotFound';
import PageHero from './PageHero';
import RichText from './RichText';
import NewsCard, { PostPhoto, eventDates, formatDate } from './NewsCard';
import { Actions, Band, Head, PageTitle } from './bands';

function PostView({ slug }) {
  const post = getPost(slug);
  const c = SITE.newsPage || {};
  useSeo({
    title: post ? (post.seoTitle || `${post.title} | NOVA News`) : 'Post not found | NOVA',
    description: post ? (post.seoDescription || '') : '',
    path: `/news/${slug}`,
    noindex: !post,
  });
  if (!post) return <NotFound />;
  const ev = post.event || {};
  const cs = post.type === 'project' ? getCaseStudy(post.caseStudy) : null;
  const paras = String(post.body || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  const more = openNews().filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <article className="info-page news-post" aria-labelledby="page-title">
      <PageHero title={post.title} sub={post.summary} back={{ to: '/news', label: 'News' }} />
      <PageTitle text={NEWS_TYPES[post.type] || 'News'} />

      <Band tone="intro" aria-label="Post">
        <div className="news-post-layout">
          {(post.photo?.id || paras.length > 0 || cs) && (
          <div className="news-post-main">
            <p className="news-meta">
              <span className="news-type">{NEWS_TYPES[post.type]}</span>
              <time dateTime={post.date}>{formatDate(post.date)}</time>
              {post.type === 'insight' && <span>By {post.author || 'NOVA'}</span>}
              {post.type === 'event' && !isUpcoming(post) && <span>Past event</span>}
            </p>
            {post.photo?.id && <figure className="news-post-photo"><PostPhoto post={post} sizes="(max-width:900px) 92vw, 720px" eager /></figure>}
            {paras.map((t, i) => <RichText key={i} as="p" className="news-post-p" text={t.replace(/\n/g, ' ')} />)}
            {cs && <p><Link to={`/work/${cs.slug}`} className="btn-p">See the full case study</Link></p>}
          </div>
          )}
          {post.type === 'event' && (
            <aside className="news-post-side" aria-label="Event details">
              <p className="job-side-title">{isUpcoming(post) ? 'Where to find us' : 'Event details'}</p>
              <dl className="news-facts">
                <div><dt>When</dt><dd>{eventDates(ev)}</dd></div>
                <div><dt>Where</dt><dd>{[ev.venue, ev.city].filter(Boolean).join(', ')}</dd></div>
              </dl>
              {ev.link && <p><a href={ev.link} className="text-link" target="_blank" rel="noopener noreferrer">Event website</a></p>}
            </aside>
          )}
        </div>
      </Band>

      {more.length > 0 && (
        <Band tone="deep" aria-labelledby="more-news">
          <Head id="more-news" title="More news" />
          <div className="news-grid">{more.map((p, i) => <NewsCard key={p.slug} post={p} i={i} />)}</div>
        </Band>
      )}

      <section className="info-closing" aria-labelledby="post-cta">
        <h2 id="post-cta" className="info-closing-title home-cta-title">{c.ctaText || 'Planning something for your brand?'}</h2>
        <Actions primary={{ label: 'Talk to our team', to: '/contact' }} className="center" />
      </section>
    </article>
  );
}

export default function NewsPost() {
  const { slug } = useParams();
  return <PostView key={slug} slug={slug} />;
}
