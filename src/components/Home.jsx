// ─────────────────────────────────────────
//  Home — the content brief's home page, in NOVA's look.
//  Text: /admin → Site text (SITE.home). Order, following the brief's
//  design rules (proof high on the page, directly after the four services):
//    Hero → Trusted by (client logos under the hero, from the minimum set in Site text) → Four
//    services (cards that open each service page while it's live) → Full Package (its own
//    background) → Why NOVA → Our work (3 case studies) → Built for every sector → How we
//    work → Based in Cairo → Call to action → FAQs.
//  Section ids keep older links working: #clients, #services, #portfolio,
//  #about, #contact.
// ─────────────────────────────────────────
import { Link } from 'react-router-dom';
import { CASE_STUDIES, CLIENT_LOGOS, SITE, SEO_CONTENT as seo } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import useReveal from '../hooks/useReveal';
import Hero from './Hero';
import LogoMarquee from './LogoMarquee';
import RichText from './RichText';
import { Actions, Band, Block, CaseCard, FeatureCards, Head, LinkCard } from './bands';

/** Default minimum for the logo strip (Site text → logo minimum; the content brief suggests 5). */
export const MIN_HOME_LOGOS = 1;

function LogoStrip({ title, min }) {
  const ref = useReveal();
  if (CLIENT_LOGOS.length < min) return null;
  return (
    <section id="clients" ref={ref} className="page-logos rv" aria-labelledby="clients-label">
      <p id="clients-label" className="ticker-label">{title}</p>
      <LogoMarquee logos={CLIENT_LOGOS} />
    </section>
  );
}

export default function Home() {
  const h = SITE.home || {};
  useSeo({ ...seo.home, image: seo.home.ogImage, path: '/' });
  const list = (a) => (Array.isArray(a) ? a : []);
  const work = CASE_STUDIES.slice(0, 3);

  return (
    <>
      <Hero />
      <LogoStrip title={h.logosTitle || 'Trusted by'} min={Math.max(1, Number(h.logosMin) || MIN_HOME_LOGOS)} />

      <Band id="services" tone="ember" deco={1} aria-labelledby="home-services">
        <div className="info-wide-head solo"><Head number={1} id="home-services" title={h.servicesTitle} /></div>
        <div className="link-cards n-4">
          {list(h.services).map((s, i) => <LinkCard key={i} i={i} title={s.title} text={s.text} to={s.link} />)}
        </div>
      </Band>

      <section className="package-band" aria-labelledby="home-package">
        <div className="package-inner">
          <p className="package-eyebrow">Full Marketing Package</p>
          <h2 id="home-package" className="package-title">{h.packageTitle}</h2>
          {h.packageText && <RichText className="package-text" text={h.packageText} />}
          <Actions primary={{ label: h.packageButton || 'Explore the Full Package', to: '/full-marketing-package' }} whatsapp={false} />
          {h.eventsNote && <RichText className="package-note" text={h.eventsNote} />}
        </div>
      </section>

      {work.length > 0 && (
        <Band id="portfolio" tone="deep" deco={2} aria-labelledby="home-work">
          <div className="info-wide-head">
            <Head number={2} id="home-work" title={h.workTitle} />
            <p className="info-wide-lead"><Link to="/work" className="text-link">{h.workButton || 'See all our work'}</Link></p>
          </div>
          <div className="case-grid">{work.map((cs, i) => <CaseCard key={cs.slug} cs={cs} i={i} />)}</div>
        </Band>
      )}

      <Band id="about" tone="plain" deco={3} aria-labelledby="home-why">
        <div className="info-wide-head solo"><Head number={3} id="home-why" title={h.whyTitle} /></div>
        <FeatureCards items={list(h.why)} wideFirst />
      </Band>


      <Band tone="glow" aria-labelledby="home-sectors">
        <div className="info-split">
          <Head id="home-sectors" title={h.sectorsTitle} />
          <div className="info-body"><RichText className="info-p" text={h.sectorsText || ''} /></div>
        </div>
      </Band>

      <Band tone="ember" deco={4} aria-labelledby="home-steps">
        <div className="info-wide-head solo"><Head number={4} id="home-steps" title={h.stepsTitle} /></div>
        <Block block={{ type: 'steps', items: list(h.steps).map((s) => `${s.title}: ${s.text}`) }} />
      </Band>

      <Band tone="plain" aria-labelledby="home-base">
        <div className="info-split">
          <Head id="home-base" title={h.baseTitle} />
          <div className="info-body"><RichText className="info-p" text={h.baseText || ''} /></div>
        </div>
      </Band>

      <section id="contact" className="info-closing" aria-labelledby="home-cta">
        <h2 id="home-cta" className="info-closing-title home-cta-title">{h.ctaTitle}</h2>
        {h.ctaText && <RichText className="info-closing-sub" text={h.ctaText} />}
        <Actions primary={{ label: h.button || 'Talk to our team', to: '/contact' }} book className="center" />
      </section>

      <Band tone="deep" aria-labelledby="home-faqs">
        <div className="info-split">
          <Head id="home-faqs" title={h.faqTitle || 'FAQs'} />
          <div className="info-body"><Block block={{ type: 'faqs', items: list(h.faqs) }} /></div>
        </div>
      </Band>
    </>
  );
}
