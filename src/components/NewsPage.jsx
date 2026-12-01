// ─────────────────────────────────────────
//  NewsPage — /news: what's new at NOVA (written in /admin → News).
//  1. Upcoming events (soonest first): where NOVA's work will be seen next.
//  2. Latest news: company news, project highlights and past events, newest first,
//     with a type filter (All · Company news · Projects · Events) kept in ?type=.
//  Empty: a short message from Site text. Posts that are drafts or dated in the
//  future are not shown.
// ─────────────────────────────────────────
import { useSearchParams } from 'react-router-dom';
import { NEWS_TYPES, SITE, isUpcoming, openNews } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import PageHero from './PageHero';
import NewsCard, { EventDate, eventDates } from './NewsCard';
import { Actions, Band, Head, PageTitle } from './bands';
import { Link } from 'react-router-dom';

export default function NewsPage() {
  const c = SITE.newsPage || {};
  useSeo({ title: c.seoTitle || 'News | NOVA', description: c.seoDescription || '', path: '/news' });
  const [params, setParams] = useSearchParams();
  const all = openNews();
  const upcoming = all.filter(isUpcoming).sort((a, b) => (a.event.start).localeCompare(b.event.start));
  const rest = all.filter((p) => !isUpcoming(p));
  const types = Object.keys(NEWS_TYPES).filter((t) => rest.some((p) => p.type === t));
  const type = types.includes(params.get('type')) ? params.get('type') : '';
  const shown = rest.filter((p) => !type || p.type === type);
  const choose = (t) => setParams(t ? { type: t } : {}, { replace: true, preventScrollReset: true });

  return (
    <article className="info-page news-page" aria-labelledby="page-title">
      <PageHero title={c.title || 'What’s new at NOVA.'} sub={c.text} back={{ to: '/', label: 'Home' }} />
      <PageTitle text="News" />

      {all.length === 0 && (
        <Band tone="intro" aria-label="News">
          <p className="job-empty">{c.emptyText || 'Nothing here yet. Check back soon.'}</p>
        </Band>
      )}

      {upcoming.length > 0 && (
        <Band tone="deep" aria-labelledby="upcoming-events">
          <Head id="upcoming-events" title="Upcoming events" />
          <ul className="news-events">
            {upcoming.map((p, i) => (
              <li key={p.slug} className={`news-event stagger ${i % 2 ? 'acc-ember' : 'acc-red'}`} style={{ '--i': i }}>
                <EventDate ev={p.event} />
                <div>
                  <h3 className="news-card-title"><Link to={`/news/${p.slug}`} className="news-card-a">{p.title}</Link></h3>
                  <p className="news-venue">{eventDates(p.event)} · {[p.event.venue, p.event.city].filter(Boolean).join(', ')}</p>
                </div>
                <span className="link-card-arrow" aria-hidden="true">→</span>
              </li>
            ))}
          </ul>
        </Band>
      )}

      {rest.length > 0 && (
        <Band tone="intro" aria-labelledby="latest-news">
          <Head id="latest-news" title="Latest news" />
          {types.length > 1 && (
            <div className="work-filters" role="group" aria-label="Filter the news">
              <button type="button" className="work-filter" aria-pressed={!type} onClick={() => choose('')}>All<span aria-hidden="true">{rest.length}</span></button>
              {types.map((t) => (
                <button key={t} type="button" className="work-filter" aria-pressed={type === t} onClick={() => choose(t)}>
                  {NEWS_TYPES[t]}<span aria-hidden="true">{rest.filter((p) => p.type === t).length}</span>
                </button>
              ))}
            </div>
          )}
          <p className="vh" role="status">{shown.length} posts shown</p>
          <div className="news-grid">{shown.map((p, i) => <NewsCard key={p.slug} post={p} i={i} />)}</div>
        </Band>
      )}

      <section className="info-closing" aria-labelledby="news-cta">
        <h2 id="news-cta" className="info-closing-title home-cta-title">{c.ctaText || 'Planning something for your brand?'}</h2>
        <Actions primary={{ label: 'Talk to our team', to: '/contact' }} whatsapp={false} className="center" />
      </section>
    </article>
  );
}
