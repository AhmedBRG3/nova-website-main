// ─────────────────────────────────────────
//  ContactPage — /contact (the content brief's Contact page).
//  The quickest ways to reach NOVA (WhatsApp, phone, email, and a booking
//  link once one is set in /admin → Site text), the project enquiry form,
//  and where to visit. Links to LinkedIn / Instagram appear once their
//  addresses are set. The map opens Google Maps in a new tab rather than
//  embedding it, so no third-party content loads before consent.
// ─────────────────────────────────────────
import { CONTACT, whatsappUrl } from '../data';
import { SITE } from '../data/caseStudies';
import useSeo from '../hooks/useSeo';
import PageHero from './PageHero';
import ContactForm from './ContactForm';
import { Band, Head, PageTitle } from './bands';

export default function ContactPage() {
  const c = SITE.contactPage || {};
  useSeo({ title: c.seoTitle || 'Contact NOVA', description: c.seoDescription || '', path: '/contact' });
  const social = [['LinkedIn', c.linkedinUrl], ['Instagram', c.instagramUrl]].filter(([, url]) => url);

  return (
    <article className="info-page contact-page" aria-labelledby="page-title">
      <PageHero title={c.title || 'Let’s plan your project.'} sub={c.text} back={{ to: '/', label: 'Home' }} />
      <PageTitle text="Contact" />

      <Band tone="intro" aria-label="Contact NOVA">
        <div className="contact-layout">
          <aside className="contact-side">
            <h2 className="contact-side-title">The quickest ways to reach us</h2>
            <ul className="contact-ways">
              <li><span>WhatsApp</span><a href={whatsappUrl()} target="_blank" rel="noopener" className="text-link">Message us</a></li>
              <li><span>Phone</span>{CONTACT.phones.map((p) => <a key={p} href={`tel:${p.replace(/\s/g, '')}`}>{p}</a>)}</li>
              <li><span>Email</span><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
              {c.bookingUrl && <li><span>Book a 20-minute call</span><a href={c.bookingUrl} target="_blank" rel="noopener" className="text-link">Choose a time</a></li>}
            </ul>
          </aside>

          <div className="contact-main">
            <Head id="enquiry" title="Project enquiry form" />
            <ContactForm />
          </div>
        </div>
      </Band>

      <Band tone="deep" aria-labelledby="visit-us">
        <div className="info-split">
          <Head id="visit-us" title="Visit us" />
          <div className="info-body">
            <ul className="contact-ways">
              <li><span>Head office</span><a href={CONTACT.mapUrl} target="_blank" rel="noopener">{CONTACT.address}</a></li>
              {c.facility && <li><span>Production facility</span>{c.facility}</li>}
              {c.hours && <li><span>Working hours</span>{c.hours}</li>}
            </ul>
            {social.length > 0 && (
              <p className="contact-follow">
                <span>Follow our work:</span>{' '}
                {social.map(([name, url], i) => <span key={name}>{i > 0 && ' · '}<a href={url} target="_blank" rel="noopener">{name}</a></span>)}
              </p>
            )}
          </div>
        </div>
      </Band>
    </article>
  );
}
