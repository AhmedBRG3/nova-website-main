// ─────────────────────────────────────────
//  ApplyForm — the careers application form (/careers/<job>/apply and
//  /careers/apply for an open application).
//  First name, last name, email, phone and the CV (PDF, DOC or DOCX) are
//  required, plus a consent checkbox. POSTs multipart/form-data to
//  /apply.php, which saves the application (admin → Applications) and emails
//  it with the CV attached. The form checks the same things the server does;
//  the real upload limit comes from /apply.php?limit. If the server can't be
//  reached the form says so (with NOVA's email address) and keeps what was typed.
//  A successful send fires `submit_application` for analytics (only when the
//  visitor accepted tracking — see lib/plugins.js).
// ─────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT } from '../data';
import { SITE, getPage } from '../data/caseStudies';
import { trackEvent } from '../lib/plugins';
import { Field } from './ContactForm';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\s.-]{6,40}$/;
const URL_RE = /^https?:\/\/[^\s<>"]{4,}$/i;
const CV_RE = /\.(pdf|docx?)$/i;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const SOURCES = ['LinkedIn', 'Instagram', 'Facebook', 'A friend or colleague', 'Search engine', 'Other'];
const EMPTY = { first: '', last: '', email: '', phone: '', city: '', headline: '', linkedin: '', portfolio: '', salary: '', source: '', cover: '', consent: false, website: '' };

const size = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function validate(v, cv, maxBytes) {
  const e = {};
  if (!v.first.trim()) e.first = 'Please enter your first name.';
  if (!v.last.trim()) e.last = 'Please enter your last name.';
  if (!v.email.trim()) e.email = 'Please enter your email.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'That email address doesn’t look right.';
  if (!v.phone.trim()) e.phone = 'Please enter a phone or WhatsApp number.';
  else if (!PHONE_RE.test(v.phone.trim())) e.phone = 'That number doesn’t look right.';
  if (v.linkedin.trim() && !URL_RE.test(v.linkedin.trim())) e.linkedin = 'Use a full address starting with https://';
  if (v.portfolio.trim() && !URL_RE.test(v.portfolio.trim())) e.portfolio = 'Use a full address starting with https://';
  if (!cv) e.cv = 'Please attach your CV.';
  else if (!CV_RE.test(cv.name)) e.cv = 'Please attach a PDF, DOC or DOCX file.';
  else if (cv.size > maxBytes) e.cv = `Your CV is ${size(cv.size)}. The limit is ${size(maxBytes)}.`;
  if (!v.consent) e.consent = 'Please agree so we can consider your application.';
  return e;
}

/** @param {{ job?: object }} props  job = the open role being applied for; none = an open application */
export default function ApplyForm({ job }) {
  const [values, setValues] = useState(EMPTY);
  const [cv, setCv] = useState(null);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent
  const [maxBytes, setMaxBytes] = useState(DEFAULT_MAX_BYTES);
  const [sentName, setSentName] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const privacy = ['privacy-policy', 'privacy'].map(getPage).find(Boolean);

  // The server's real upload limit (never more than 5 MB).
  useEffect(() => {
    fetch('/apply.php?limit').then((r) => r.json()).then((j) => { if (j?.maxBytes > 0) setMaxBytes(Math.min(DEFAULT_MAX_BYTES, j.maxBytes)); }).catch(() => {});
  }, []);

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };
  const pick = (e) => {
    const file = e.target.files?.[0] || null;
    setCv(file);
    if (errors.cv) setErrors((er) => ({ ...er, cv: undefined }));
  };
  const a11y = (id, hint) => ({
    id: `field-${id}`,
    'aria-invalid': !!errors[id],
    'aria-describedby': [errors[id] && `error-${id}`, hint && `hint-${id}`].filter(Boolean).join(' ') || undefined,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const next = validate(values, cv, maxBytes);
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`field-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setStatus('sending');
    const body = new FormData();
    Object.entries(values).forEach(([k, v]) => { if (k !== 'consent') body.append(k, typeof v === 'string' ? v.trim() : v); });
    body.append('consent', '1');
    body.append('job', job?.slug || '');
    body.append('cv', cv);
    try {
      const res = await fetch('/apply.php', { method: 'POST', body });
      const json = await res.json();
      if (!res.ok && Array.isArray(json.fields) && json.fields.includes('job')) {
        setErrors({ form: json.error }); // the role has closed since the page was opened
        setStatus('idle');
        return;
      }
      if (!res.ok && Array.isArray(json.fields) && json.fields.length) {
        const message = json.fields.length === 1 && json.error ? json.error : 'Please check this field.';
        setErrors(Object.fromEntries(json.fields.map((f) => [f, message])));
        document.getElementById(`field-${json.fields[0]}`)?.focus();
        setStatus('idle');
        return;
      }
      if (!res.ok || !json.ok) { setErrors({ form: json.error || 'We could not send your application. Please try again.' }); setStatus('idle'); return; }
      trackEvent('submit_application', { page_path: window.location.pathname, job: job?.slug || 'open' });
      setSentName(values.first.trim());
      setConfirmed(json.confirmation === true);
      setValues(EMPTY);
      setCv(null);
      setStatus('sent');
    } catch {
      // The server didn't answer properly (offline, or the site's PHP isn't running). Never pretend
      // it worked: say so, and give the email address (a CV can't be attached to a mailto link).
      setErrors({ form: `We couldn't send your application just now. Please try again in a minute, or email your CV to ${CONTACT.email}.` });
      setStatus('idle');
    }
  };

  if (status === 'sent') {
    return (
      <div className="contact-form-sent apply-sent" role="status">
        <p className="contact-form-sent-title">Thanks, {sentName}. We received your application.</p>
        <p className="contact-form-sent-body">
          {job ? `We'll review your application for ${job.title}` : 'We\'ll keep your CV in mind'} and get back to you as quickly as we can.
          {confirmed && ` We've emailed a confirmation to you from ${CONTACT.email}.`}
        </p>
        <Link to="/careers" className="btn-g">Back to Careers</Link>
      </div>
    );
  }

  return (
    <form className="contact-form project-form apply-form" onSubmit={handleSubmit} noValidate>
      {errors.form && <p className="contact-form-error apply-form-error" role="alert">{errors.form}</p>}
      <div className="contact-form-row">
        <Field id="first" label="First name" required error={errors.first}><input type="text" autoComplete="given-name" value={values.first} onChange={set('first')} {...a11y('first')} /></Field>
        <Field id="last" label="Last name" required error={errors.last}><input type="text" autoComplete="family-name" value={values.last} onChange={set('last')} {...a11y('last')} /></Field>
      </div>
      <div className="contact-form-row">
        <Field id="email" label="Email" required error={errors.email}><input type="email" autoComplete="email" value={values.email} onChange={set('email')} {...a11y('email')} /></Field>
        <Field id="phone" label="Phone / WhatsApp" required error={errors.phone}><input type="tel" autoComplete="tel" value={values.phone} onChange={set('phone')} {...a11y('phone')} /></Field>
      </div>
      <div className="contact-form-row">
        <Field id="city" label="City / country" error={errors.city}><input type="text" autoComplete="address-level2" value={values.city} onChange={set('city')} {...a11y('city')} /></Field>
        <Field id="headline" label="Current role and company" hint="e.g. Videographer at Studio X" error={errors.headline}><input type="text" value={values.headline} onChange={set('headline')} {...a11y('headline', true)} /></Field>
      </div>

      <Field id="cv" label="CV / résumé" required hint={`PDF, DOC or DOCX, up to ${size(maxBytes)}`} error={errors.cv}>
        <div className={`apply-file${cv ? ' has-file' : ''}`}>
          <input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={pick} {...a11y('cv', true)} />
          <span className="apply-file-name" aria-live="polite">{cv ? `${cv.name} · ${size(cv.size)}` : 'No file chosen'}</span>
        </div>
      </Field>

      <div className="contact-form-row">
        <Field id="linkedin" label="LinkedIn" hint="https://www.linkedin.com/in/…" error={errors.linkedin}><input type="url" inputMode="url" value={values.linkedin} onChange={set('linkedin')} {...a11y('linkedin', true)} /></Field>
        <Field id="portfolio" label="Portfolio or website" hint="A link to your work" error={errors.portfolio}><input type="url" inputMode="url" value={values.portfolio} onChange={set('portfolio')} {...a11y('portfolio', true)} /></Field>
      </div>
      <Field id="cover" label="Cover letter" hint="A few lines on why you want this role (optional)" error={errors.cover}>
        <textarea rows={6} maxLength={3000} value={values.cover} onChange={set('cover')} {...a11y('cover', true)} />
      </Field>
      <div className="contact-form-row">
        <Field id="salary" label="Expected salary" hint="Monthly, in EGP or USD" error={errors.salary}><input type="text" value={values.salary} onChange={set('salary')} {...a11y('salary', true)} /></Field>
        <Field id="source" label="How did you hear about us?" error={errors.source}>
          <select value={values.source} onChange={set('source')} {...a11y('source')}>
            <option value="">Choose one…</option>
            {SOURCES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div className="contact-form-hp" aria-hidden="true"><label>Website<input type="text" tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} /></label></div>

      <div className={`contact-form-consent${errors.consent ? ' has-error' : ''}`}>
        <input type="checkbox" checked={values.consent} onChange={set('consent')} {...a11y('consent')} />
        <label htmlFor="field-consent">
          I agree that NOVA may keep my details and CV to consider me for this and future roles, as described in the{' '}
          {privacy ? <Link to={`/${privacy.slug}`}>privacy policy</Link> : 'privacy policy'}.
        </label>
        {errors.consent && <span className="contact-form-error" id="error-consent">{errors.consent}</span>}
      </div>
      {SITE.careersPage?.applyNote && <p className="contact-form-hint">{SITE.careersPage.applyNote}</p>}

      <button type="submit" className="btn-p" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Submit my application'}</button>
    </form>
  );
}
