// ─────────────────────────────────────────
//  CareersPage — /careers: the open roles (written in /admin → Jobs) and an
//  open application for everyone else. Each role is a card that opens its job
//  page (stretched-link pattern: only the title is the link). With two or more
//  teams a filter appears. With no open roles the page says so and still takes CVs.
// ─────────────────────────────────────────
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SITE, openJobs } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import PageHero from './PageHero';
import RichText from './RichText';
import { Actions, Band, Head, JobMeta, PageTitle, acc } from './bands';

export default function CareersPage() {
  const c = SITE.careersPage || {};
  useSeo({ title: c.seoTitle || 'Careers at NOVA', description: c.seoDescription || '', path: '/careers' });
  const jobs = openJobs();
  const teams = [...new Set(jobs.map((j) => j.team).filter(Boolean))];
  const [team, setTeam] = useState('');
  const shown = team ? jobs.filter((j) => j.team === team) : jobs;

  return (
    <article className="info-page careers-page" aria-labelledby="page-title">
      <PageHero title={c.title || 'Join the team that plans it, brands it and builds it.'} sub={c.text} back={{ to: '/', label: 'Home' }} />
      <PageTitle text="Careers at NOVA" />

      <Band tone="intro" aria-labelledby="open-roles">
        <Head id="open-roles" title="Open roles" />
        {teams.length > 1 && (
          <div className="work-filters" role="group" aria-label="Filter the roles by team">
            {['', ...teams].map((t) => (
              <button key={t || 'all'} type="button" className="work-filter" aria-pressed={team === t} onClick={() => setTeam(t)}>
                {t || 'All'}<span aria-hidden="true">{t ? jobs.filter((j) => j.team === t).length : jobs.length}</span>
              </button>
            ))}
          </div>
        )}
        {jobs.length > 0 ? (
          <>
            <p className="vh" role="status">{shown.length} open roles shown</p>
            <ul className="job-cards">
              {shown.map((j, i) => (
                <li key={j.slug} className={`link-card job-card stagger ${acc(i)} is-link`} style={{ '--i': i % 6 }}>
                  <span className="info-card-mark" aria-hidden="true" />
                  <h3 className="link-card-title"><Link to={`/careers/${j.slug}`} className="link-card-a">{j.title}</Link></h3>
                  <JobMeta job={j} />
                  <RichText as="p" className="link-card-text" text={j.summary} />
                  <span className="link-card-arrow" aria-hidden="true">→</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="job-empty">{c.emptyText || 'We have no open roles right now.'}</p>
        )}
      </Band>

      <section className="info-closing" aria-labelledby="open-application">
        <h2 id="open-application" className="info-closing-title home-cta-title">{c.openTitle || 'Don’t see the right role?'}</h2>
        {c.openText && <p className="info-closing-text">{c.openText}</p>}
        <Actions primary={{ label: 'Send us your CV', to: '/careers/apply' }} whatsapp={false} className="center" />
      </section>
    </article>
  );
}
