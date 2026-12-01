// ─────────────────────────────────────────
//  ProjectDetail — /work/<slug>, one case study.
//  Follows the content brief's template ("From Brief to Opening Day"):
//  [Sector] · [Service] · [City, Country] · [Month Year], the brief, what
//  we did, how it came together, the result and a client quote — each
//  part shown only when it has been filled in /admin — then the photos,
//  a link to the matching service page and "Plan a project like this".
// ─────────────────────────────────────────
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CASE_STUDIES, SECTORS, SEO_CONTENT as seo, categoryLabel, getCaseStudy, getPage, getWorkPhoto, workKind } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import RichText from './RichText';
import { Actions } from './bands';
import { stripRichText } from '../lib/richText';
import { trackEvent } from '../lib/plugins';

/** The service page for each Work subsection (linked while it is live); the first match among the project's subsections wins. */
const SERVICE_PAGES = {
  activations: 'services/brand-activations', events: 'services/events-conferences', stands: 'services/exhibition-stands',
  branding: 'services/brand-identity', digital: 'services/digital-marketing',
};

function Story({ title, children }) {
  return (
    <section className="case-story-part">
      <h2 className="case-story-title">{title}</h2>
      {children}
    </section>
  );
}


const GRID_SIZES = '(max-width:768px) 92vw, (max-width:900px) 80vw, 760px';

export default function ProjectDetail() {
  const { slug } = useParams();
  const study = getCaseStudy(slug);
  const heroPhoto = study && getWorkPhoto(study.photos[0]);
  useSeo({
    title: study ? study.seoTitle || `${study.project} | NOVA` : 'Project not found | NOVA',
    description: study ? study.seoDescription || stripRichText(study.summary) : seo.workDefaultDescription,
    path: `/work/${slug}`,
    image: heroPhoto ? heroPhoto.fallback : undefined,
    noindex: !study,
  });
  useEffect(() => { if (study) trackEvent('case_study_view', { case_study: slug }); }, [slug, study]);

  if (!study) {
    return (
      <section className="case-study-notfound">
        <p className="section-eyebrow">Cases</p>
        <h1 className="section-title">Project not found</h1>
        <p className="section-body">That case study doesn't exist — it may have been renamed.</p>
        <Link to="/work" className="btn-p">Back to Cases</Link>
      </section>
    );
  }

  const idx = CASE_STUDIES.findIndex((c) => c.slug === slug);
  const prev = CASE_STUDIES[(idx - 1 + CASE_STUDIES.length) % CASE_STUDIES.length];
  const next = CASE_STUDIES[(idx + 1) % CASE_STUDIES.length];
  const [heroBase, ...restBases] = study.photos;
  const hero = getWorkPhoto(heroBase);
  const kind = workKind(study);
  const meta = [SECTORS[kind.sector], ...kind.categories.map(categoryLabel), study.location, study.date].filter(Boolean);
  const service = kind.categories.map((c) => getPage(SERVICE_PAGES[c] || '')).find(Boolean);
  const did = Array.isArray(study.did) ? study.did : [];
  const q = study.quote || {};
  const hasStory = study.brief || study.idea || did.length || study.how || study.result || q.text;

  return (
    <article className="case-study" aria-label={`${study.project} case study`}>
      <div className="case-study-head">
        <Link to="/work" className="case-study-back">← Cases</Link>
        <p className="section-eyebrow">{meta.length ? meta.join(' · ') : study.tag}</p>
        <h1 className="case-study-title">{study.project}</h1>
        <p className="case-study-client">{study.client}</p>
        <RichText className="case-study-summary" text={study.summary} />
      </div>

      {hero && (
        <div className="case-study-hero">
          <picture>
            {hero.srcSetWebp && <source type="image/webp" srcSet={hero.srcSetWebp} sizes="90vw" />}
            <img
              src={hero.fallback}
              srcSet={hero.srcSetJpg}
              sizes="90vw"
              width={1400}
              height={Math.round(1400 / hero.aspect)}
              alt={study.photoAlts[heroBase] || `${study.project} — main view`}
            />
          </picture>
        </div>
      )}

      {hasStory && (
        <div className="case-story">
          {study.brief && <Story title="The brief"><RichText className="info-p" text={study.brief} /></Story>}
          {(study.idea || did.length > 0) && (
            <Story title="What we did">
              {study.idea && <p className="info-p case-story-idea">{study.idea}</p>}
              {did.length > 0 && <ul className="case-story-list">{did.map((d, i) => <li key={i}><RichText as="span" text={d} /></li>)}</ul>}
            </Story>
          )}
          {study.how && <Story title="How it came together"><RichText className="info-p" text={study.how} /></Story>}
          {study.result && <Story title="The result"><RichText className="info-p" text={study.result} /></Story>}
          {q.text && (
            <figure className="case-story-quote">
              <blockquote>“{q.text}”</blockquote>
              <figcaption>— {[q.name, q.title, q.company].filter(Boolean).join(', ')}</figcaption>
            </figure>
          )}
        </div>
      )}

      {restBases.length > 0 && (
        <div className="case-study-grid">
          {restBases.map((base) => {
            const photo = getWorkPhoto(base);
            if (!photo) return null;
            return (
              <picture key={base}>
                {photo.srcSetWebp && <source type="image/webp" srcSet={photo.srcSetWebp} sizes={GRID_SIZES} />}
                <img
                  src={photo.fallback}
                  srcSet={photo.srcSetJpg}
                  sizes={GRID_SIZES}
                  width={800}
                  height={Math.round(800 / photo.aspect)}
                  alt={study.photoAlts[base] || `${study.project} — additional view`}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            );
          })}
        </div>
      )}

      <div className="case-study-next-step">
        {service && <p className="case-study-related">Related: <Link to={`/${service.slug}`} className="text-link">{service.menu?.label || service.title}</Link></p>}
        <Actions primary={{ label: 'Plan a project like this', to: '/contact' }} whatsapp={false} />
      </div>

      <div className="case-study-nav" role="navigation" aria-label="Other projects">
        <Link to={`/work/${prev.slug}`} className="case-study-nav-link">
          <span>← Previous</span>
          <strong>{prev.project}</strong>
        </Link>
        <Link to={`/work/${next.slug}`} className="case-study-nav-link case-study-nav-next">
          <span>Next →</span>
          <strong>{next.project}</strong>
        </Link>
      </div>
    </article>
  );
}
