// ─────────────────────────────────────────
//  ContactForm — the content brief's project enquiry form (Contact page).
//  9 fields, 5 required (full name, company, work email, WhatsApp/mobile,
//  project type) + a required consent checkbox. POSTs JSON to /contact.php,
//  which emails the lead with the page, language and project type. If that
//  endpoint isn't reachable (local dev without PHP) it falls back to a
//  prefilled email. A successful send fires `generate_lead` for analytics
//  (only when the visitor accepted tracking — see lib/plugins.js).
// ─────────────────────────────────────────
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT, whatsappUrl } from '../data';
import { SITE, getPage } from '../data/caseStudies';
import { trackEvent } from '../lib/plugins';

// Keep in sync with PROJECT_TYPES in public/contact.php. No weddings or private parties.
export const PROJECT_TYPES = ['Brand activation', 'Corporate event or launch', 'Medical / scientific conference', 'Exhibition stand',
  'Digital experience', 'Marketing strategy or consultancy', 'Brand identity & logo', 'Digital marketing', 'Full marketing package', 'Other business project'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\s.-]{6,40}$/;
const EMPTY = { name: '', company: '', role: '', email: '', phone: '', type: '', date: '', city: '', details: '', consent: false, website: '' };

function validate(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Please enter your full name.';
  if (!v.company.trim()) e.company = 'Please enter your company.';
  if (!v.email.trim()) e.email = 'Please enter your work email.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'That email address doesn’t look right.';
  if (!v.phone.trim()) e.phone = 'Please enter a WhatsApp or mobile number.';
  else if (!PHONE_RE.test(v.phone.trim())) e.phone = 'That number doesn’t look right.';
  if (!v.type) e.type = 'Please choose what you’re planning.';
  if (!v.consent) e.consent = 'Please agree so we can contact you about this enquiry.';
  return e;
}

/** A field with its label, optional hint and error message. */
export function Field({ id, label, required, hint, error, children }) {
  return (
    <div className={`contact-form-field${error ? ' has-error' : ''}`}>
      <label htmlFor={`field-${id}`}>{label}{!required && <span className="contact-form-optional"> (optional)</span>}</label>
      {children}
      {hint && <span className="contact-form-hint" id={`hint-${id}`}>{hint}</span>}
      {error && <span className="contact-form-error" id={`error-${id}`}>{error}</span>}
    </div>
  );
}

export default function ContactForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent | mailto
  const [sentName, setSentName] = useState('');
  const privacy = ['privacy-policy', 'privacy'].map(getPage).find(Boolean);

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };
  const a11y = (id, hint) => ({
    id: `field-${id}`,
    'aria-invalid': !!errors[id],
    'aria-describedby': [errors[id] && `error-${id}`, hint && `hint-${id}`].filter(Boolean).join(' ') || undefined,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const next = validate(values);
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`field-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setStatus('sending');
    const lead = { ...values, page: window.location.pathname + window.location.search, language: 'en' };
    try {
      const res = await fetch('/contact.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
      const json = await res.json();
      if (res.status === 422 && Array.isArray(json.fields)) {
        setErrors(Object.fromEntries(json.fields.map((f) => [f, 'Please check this field.'])));
        setStatus('idle');
        return;
      }
      if (!res.ok || !json.ok) throw new Error(json.error || 'failed');
      trackEvent('generate_lead', { page_path: lead.page, language: 'en', project_type: values.type });
      setSentName(values.name.trim().split(/\s+/)[0]);
      setValues(EMPTY);
      setStatus('sent');
    } catch {
      const body = [
        `Full name: ${values.name}`, `Company: ${values.company}`, values.role && `Role: ${values.role}`,
        `Work email: ${values.email}`, `WhatsApp / mobile: ${values.phone}`, `Planning: ${values.type}`,
        values.date && `Event date: ${values.date}`, values.city && `City / country: ${values.city}`, '', values.details,
      ].filter((l) => l !== false && l !== undefined).join('\n');
      window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(`Project enquiry: ${values.type} — ${values.company}`)}&body=${encodeURIComponent(body)}`;
      setStatus('mailto');
    }
  };

  if (status === 'sent' || status === 'mailto') {
    return (
      <div className="contact-form-sent" role="status">
        {status === 'sent' ? (
          <>
            <p className="contact-form-sent-title">Thanks, {sentName}.</p>
            <p className="contact-form-sent-body">
              {SITE.contactPage?.thanks || 'Our team will get back to you as quickly as we can on working days.'} Need us sooner?{' '}
              <a href={whatsappUrl()} className="text-link" target="_blank" rel="noopener">WhatsApp us</a>
            </p>
          </>
        ) : (
          <>
            <p className="contact-form-sent-title">Your email app should be opening now.</p>
            <p className="contact-form-sent-body">Didn’t open? Email us at <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.</p>
          </>
        )}
        <button type="button" className="btn-g" onClick={() => setStatus('idle')}>Send another enquiry</button>
      </div>
    );
  }

  return (
    <form className="contact-form project-form" onSubmit={handleSubmit} noValidate>
      <div className="contact-form-row">
        <Field id="name" label="Full name" required error={errors.name}><input type="text" autoComplete="name" value={values.name} onChange={set('name')} {...a11y('name')} /></Field>
        <Field id="company" label="Company" required error={errors.company}><input type="text" autoComplete="organization" value={values.company} onChange={set('company')} {...a11y('company')} /></Field>
      </div>
      <div className="contact-form-row">
        <Field id="role" label="Your role" error={errors.role}><input type="text" autoComplete="organization-title" value={values.role} onChange={set('role')} {...a11y('role')} /></Field>
        <Field id="email" label="Work email" required error={errors.email}><input type="email" autoComplete="email" value={values.email} onChange={set('email')} {...a11y('email')} /></Field>
      </div>
      <div className="contact-form-row">
        <Field id="phone" label="WhatsApp / mobile" required error={errors.phone}><input type="tel" autoComplete="tel" value={values.phone} onChange={set('phone')} {...a11y('phone')} /></Field>
        <Field id="type" label="What are you planning?" required error={errors.type}>
          <select value={values.type} onChange={set('type')} {...a11y('type')}>
            <option value="">Choose one…</option>
            {PROJECT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
      </div>
      <div className="contact-form-row">
        <Field id="date" label="Event date (or month)" hint="e.g. 14 March 2027, or March 2027" error={errors.date}><input type="text" value={values.date} onChange={set('date')} {...a11y('date', true)} /></Field>
        <Field id="city" label="City / country" error={errors.city}><input type="text" autoComplete="address-level2" value={values.city} onChange={set('city')} {...a11y('city')} /></Field>
      </div>
      <Field id="details" label="Tell us more" hint="Venue, size, audience, what you want people to remember" error={errors.details}>
        <textarea rows={5} value={values.details} onChange={set('details')} {...a11y('details', true)} />
      </Field>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div className="contact-form-hp" aria-hidden="true"><label>Website<input type="text" tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} /></label></div>

      <div className={`contact-form-consent${errors.consent ? ' has-error' : ''}`}>
        <input type="checkbox" checked={values.consent} onChange={set('consent')} {...a11y('consent')} />
        <label htmlFor="field-consent">
          I agree that NOVA may contact me about this enquiry and process my details as described in the{' '}
          {privacy ? <Link to={`/${privacy.slug}`}>privacy policy</Link> : 'privacy policy'}.
        </label>
        {errors.consent && <span className="contact-form-error" id="error-consent">{errors.consent}</span>}
      </div>

      <button type="submit" className="btn-p" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send my project details'}</button>
    </form>
  );
}
