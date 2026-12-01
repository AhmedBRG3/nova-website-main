// ─────────────────────────────────────────
//  JobPage — one role on the careers site, in two views like a job board:
//    /careers/<job>        Overview: what the role is, what you will do, what we
//                          are looking for, what we offer, and an Apply button
//    /careers/<job>/apply  Application: the same job header and the form
//    /careers/apply        Open application (no role) — the form only
//  A job that is hidden, closed or unknown shows the not-found page. The
//  Overview | Application switch is a pair of links (aria-current), so every
//  view has its own address.
// ─────────────────────────────────────────
import { Link, useParams } from 'react-router-dom';
import { getJob, openJobs, SITE } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import NotFound from './NotFound';
import PageHero from './PageHero';
import RichText from './RichText';
import ApplyForm from './ApplyForm';
import { Band, Head, JobMeta, PageTitle } from './bands';

function Points({ title, id, items, number }) {
  if (!items?.length) return null;
  return (
    <section className="job-points" aria-labelledby={id}>
      <Head number={number} id={id} title={title} />
      <ul className="job-list">{items.map((t, i) => <li key={i}><RichText text={t} /></li>)}</ul>
    </section>
  );
}

function JobTabs({ slug, mode }) {
  return (
    <nav className="job-tabs" aria-label="Job sections">
      <Link to={`/careers/${slug}`} aria-current={mode === 'overview' ? 'page' : undefined}>Overview</Link>
      <Link to={`/careers/${slug}/apply`} aria-current={mode === 'apply' ? 'page' : undefined}>Application</Link>
    </nav>
  );
}

function JobView({ slug, mode }) {
  const job = getJob(slug);
  const c = SITE.careersPage || {};
  useSeo({
    title: job ? (job.seoTitle || `${job.title} | Careers at NOVA`) : 'Job not found | NOVA',
    description: job ? (job.seoDescription || '') : '',
    path: `/careers/${slug}`, // the application view points back to the job (as the server's canonical does)
    noindex: !job || mode === 'apply',
  });
  if (!job) return <NotFound />;
  const others = openJobs().filter((j) => j.slug !== job.slug).slice(0, 3);

  return (
    <article className="info-page job-page" aria-labelledby="page-title">
      <PageHero title={job.title} back={{ to: '/careers', label: 'Careers' }}>
        <JobMeta job={job} />
        {mode === 'overview' && <Link to={`/careers/${job.slug}/apply`} className="btn-p">Apply for this job</Link>}
      </PageHero>
      <PageTitle text={mode === 'apply' ? 'Apply for this job' : (job.team || 'Careers at NOVA')} />

      <Band tone="intro" aria-label={mode === 'apply' ? 'Application' : 'Job description'}>
        <JobTabs slug={job.slug} mode={mode} />
        {mode === 'overview' ? (
          <div className="job-layout">
            <div className="job-main">
              <section aria-label="About the role"><RichText as="p" className="job-summary" text={job.summary} /></section>
              <Points number={1} id="job-do" title="What you will do" items={job.responsibilities} />
              <Points number={2} id="job-need" title="What we are looking for" items={job.requirements} />
              <Points number={3} id="job-offer" title="What we offer" items={job.offer} />
            </div>
            <aside className="job-side" aria-label="Apply">
              <p className="job-side-title">Interested in this role?</p>
              <p className="job-side-text">{c.applyNote || 'Apply online with your CV.'}</p>
              <Link to={`/careers/${job.slug}/apply`} className="btn-p">Apply for this job</Link>
            </aside>
          </div>
        ) : (
          <div className="job-apply">
            <Head id="apply-title" title="Your application" />
            <ApplyForm job={job} />
          </div>
        )}
      </Band>

      {others.length > 0 && (
        <Band tone="deep" aria-labelledby="more-roles">
          <Head id="more-roles" title="Other open roles" />
          <ul className="job-others">
            {others.map((j) => <li key={j.slug}><Link to={`/careers/${j.slug}`}>{j.title}</Link><JobMeta job={j} /></li>)}
          </ul>
        </Band>
      )}
    </article>
  );
}

/** Open application: no role, just the form (/careers/apply). */
function OpenApplication() {
  const c = SITE.careersPage || {};
  useSeo({ title: 'Send your CV | Careers at NOVA', description: '', path: '/careers/apply', noindex: true });
  return (
    <article className="info-page job-page" aria-labelledby="page-title">
      <PageHero title="Send us your CV" sub={c.openText} back={{ to: '/careers', label: 'Careers' }} />
      <PageTitle text="Open application" />
      <Band tone="intro" aria-label="Open application">
        <div className="job-apply">
          <Head id="apply-title" title="Open application" />
          <ApplyForm />
        </div>
      </Band>
    </article>
  );
}

/** Route element for /careers/apply, /careers/:slug and /careers/:slug/apply. */
export default function JobPage({ mode = 'overview' }) {
  const { slug } = useParams();
  if (!slug || (slug === 'apply' && mode === 'overview')) return <OpenApplication key="open" />;
  return <JobView key={`${slug}-${mode}`} slug={slug} mode={mode} />;
}
