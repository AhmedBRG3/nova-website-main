// ─────────────────────────────────────────
//  WorkHub — /work, every case study, split into subsections.
//  Tabs: All · then each subsection set in /admin → Work subsections (Logos &
//  Branding, Booths & Stands, Digital Marketing, …), one at a time, with its
//  short intro. Subsections with no projects yet are not shown. A project can
//  be in several subsections (ticked per case study in /admin).
//  Second filter: sector (Healthcare & Pharma, FMCG & Retail, …), counted
//  within the chosen subsection; a sector with no projects there is disabled.
//  The choice is kept in the address (?category=stands&sector=healthcare) so
//  it can be shared; the older ?filter=… links still work.
//  Cards: photo, client, subsection, one-line result; each opens the case.
// ─────────────────────────────────────────
import { useSearchParams } from 'react-router-dom';
import { CASE_STUDIES, SECTORS, SITE, WORK_CATEGORIES, workKind } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import PageHero from './PageHero';
import { Accent, Actions, Band, CaseCard, PageTitle } from './bands';

const inCategory = (cs, slug) => !slug || workKind(cs).categories.includes(slug);
const inSector = (cs, key) => !key || workKind(cs).sector === key;

export default function WorkHub() {
  const w = SITE.workPage || {};
  const [params, setParams] = useSearchParams();
  useSeo({ title: w.seoTitle || 'Cases | NOVA', description: w.seoDescription || '', path: '/work' });

  // Subsections that have at least one project, in the admin's order.
  const tabs = WORK_CATEGORIES.filter((c) => CASE_STUDIES.some((cs) => inCategory(cs, c.slug)));
  const legacy = params.get('filter') || ''; // links from before the subsections (?filter=stands / ?filter=healthcare)
  const askedCat = params.get('category') || (tabs.some((c) => c.slug === legacy) ? legacy : '');
  const askedSector = params.get('sector') || (legacy in SECTORS ? legacy : '');
  const category = tabs.some((c) => c.slug === askedCat) ? askedCat : '';
  const sector = askedSector in SECTORS ? askedSector : '';
  const current = tabs.find((c) => c.slug === category);

  const inTab = CASE_STUDIES.filter((cs) => inCategory(cs, category));
  const shown = inTab.filter((cs) => inSector(cs, sector));
  const sectors = Object.entries(SECTORS).map(([key, label]) => [key, label, inTab.filter((cs) => inSector(cs, key)).length]);

  const choose = (next) => {
    const merged = { category, sector, ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v)), { replace: true, preventScrollReset: true });
  };

  return (
    <article className="info-page work-hub" aria-labelledby="page-title">
      <PageHero title={w.title || 'Cases'} sub={w.text} back={{ to: '/', label: 'Home' }} />
      <PageTitle text="Success Stories" />

      <Band tone="intro" aria-label="Case studies">
        {tabs.length > 0 && (
          <nav className="work-tabs" aria-label="Work subsections">
            {[{ slug: '', label: 'All' }, ...tabs].map((c) => (
              <button key={c.slug || 'all'} type="button" className="work-tab" aria-pressed={category === c.slug}
                onClick={() => choose({ category: c.slug, sector: '' })}>
                {c.label}<span aria-hidden="true">{CASE_STUDIES.filter((cs) => inCategory(cs, c.slug)).length}</span>
              </button>
            ))}
          </nav>
        )}

        {current && (
          <header className="work-tab-head">
            <h2 className="info-h2"><Accent text={current.label} /></h2>
            {current.intro && <p className="work-tab-intro">{current.intro}</p>}
          </header>
        )}

        <div className="work-filters work-sectors" role="group" aria-label="Filter by sector">
          <button type="button" className="work-filter" aria-pressed={!sector} onClick={() => choose({ sector: '' })}>All sectors</button>
          {sectors.map(([key, label, count]) => (
            <button key={key} type="button" className="work-filter" aria-pressed={sector === key} disabled={!count} onClick={() => choose({ sector: key })}>
              {label}<span aria-hidden="true">{count}</span>
            </button>
          ))}
        </div>
        <p className="vh" role="status">{shown.length} projects shown</p>
        {shown.length > 0
          ? <div className="case-grid">{shown.map((cs, i) => <CaseCard key={cs.slug} cs={cs} i={i} />)}</div>
          : <p className="job-empty">No projects here yet.</p>}
      </Band>

      <section className="info-closing" aria-labelledby="work-cta">
        <h2 id="work-cta" className="info-closing-title home-cta-title">{w.ctaText || 'Planning something similar?'}</h2>
        <Actions primary={{ label: w.ctaLabel || 'Plan your project', to: '/contact' }} whatsapp={false} className="center" />
      </section>
    </article>
  );
}
