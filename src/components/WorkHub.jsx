// ─────────────────────────────────────────
//  WorkHub — /work, every case study (the content brief's Work page).
//  Filters: All · Activations · Events & Conferences · Exhibition Stands ·
//  Healthcare & Pharma · FMCG & Retail · Corporate & Government · Education
//  (type of work and sector are set per case study in /admin, or sorted
//  from its tag). A filter with no projects is shown disabled. The choice
//  is kept in the address (?filter=stands) so it can be shared.
//  Cards: photo, client, type of work, one-line result; each opens the case.
// ─────────────────────────────────────────
import { useSearchParams } from 'react-router-dom';
import { CASE_STUDIES, SECTORS, SITE, WORK_TYPES, workKind } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import PageHero from './PageHero';
import { Actions, Band, CaseCard, PageTitle } from './bands';

const FILTERS = [['', 'All'], ...Object.entries(WORK_TYPES), ...Object.entries(SECTORS)];

export default function WorkHub() {
  const w = SITE.workPage || {};
  const [params, setParams] = useSearchParams();
  const active = FILTERS.some(([k]) => k === params.get('filter')) ? params.get('filter') : '';
  useSeo({ title: w.seoTitle || 'Our Work | NOVA', description: w.seoDescription || '', path: '/work' });

  const matches = (cs, key) => {
    if (!key) return true;
    const k = workKind(cs);
    return k.type === key || k.sector === key;
  };
  const shown = CASE_STUDIES.filter((cs) => matches(cs, active));
  const choose = (key) => setParams(key ? { filter: key } : {}, { replace: true, preventScrollReset: true });

  return (
    <article className="info-page work-hub" aria-labelledby="page-title">
      <PageHero title={w.title || 'Our work'} sub={w.text} back={{ to: '/', label: 'Home' }} />
      <PageTitle text="Our Work" />

      <Band tone="intro" aria-label="Case studies">
        <div className="work-filters" role="group" aria-label="Filter the projects">
          {FILTERS.map(([key, label]) => {
            const count = CASE_STUDIES.filter((cs) => matches(cs, key)).length;
            return (
              <button key={key || 'all'} type="button" className="work-filter" aria-pressed={active === key} disabled={!count} onClick={() => choose(key)}>
                {label}<span aria-hidden="true">{count}</span>
              </button>
            );
          })}
        </div>
        <p className="vh" role="status">{shown.length} projects shown</p>
        <div className="case-grid">{shown.map((cs, i) => <CaseCard key={cs.slug} cs={cs} i={i} />)}</div>
      </Band>

      <section className="info-closing" aria-labelledby="work-cta">
        <h2 id="work-cta" className="info-closing-title home-cta-title">{w.ctaText || 'Planning something similar?'}</h2>
        <Actions primary={{ label: w.ctaLabel || 'Plan your project', to: '/contact' }} whatsapp={false} className="center" />
      </section>
    </article>
  );
}
