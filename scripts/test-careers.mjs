// Careers checks against the Apache preview (real .htaccess + PHP): jobs in /admin, the public
// pages and their SEO, the application endpoint (apply.php), saved applications and CV access.
//   npm run build && npm run preview:apache && npm run test:careers
// Write tests use throwaway logins (this rewrites .dev/apache-data/users.php, preview only);
// content files in dist/ and the applications folder are restored/emptied afterwards.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const BASE = (process.env.BASE || 'http://localhost:8090').replace(/\/$/, '');
const DATA = `${root}.dev/apache-data`;
const CONTENT = `${root}dist/content`;
const APPS = `${DATA}/applications`;
if (!BASE.includes('localhost') && !BASE.includes('127.0.0.1')) { console.error('These tests only run against localhost.'); process.exit(1); }

let failures = 0;
const ok = (cond, msg, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${msg}${!cond && extra ? `\n    ${extra}` : ''}`);
  if (!cond) failures++;
};
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');

let cookie = '';
async function req(path, { method = 'GET', form, anon = false } = {}) {
  const res = await fetch(BASE + path, {
    method, redirect: 'manual',
    headers: { ...(cookie && !anon ? { cookie } : {}), ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const sc = res.headers.getSetCookie().filter((c) => c.startsWith('nova_admin=')).pop();
  if (sc && !anon) cookie = sc.split(';')[0];
  return { status: res.status, location: res.headers.get('location') || '', type: res.headers.get('content-type') || '', disposition: res.headers.get('content-disposition') || '',
    text: await res.text() };
}
const csrfOf = (html) => (html.match(/name="csrf" value="([a-f0-9]+)"/) || [])[1];
const versionOf = (html) => (html.match(/name="base_version" value="([^"]+)"/) || [])[1];
const errorsOf = (html) => [...html.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => unescape(m[1])).join(' | ');

/** POST a job form (fresh csrf + version each time). */
async function saveJob(fields, slug = '') {
  const page = (await req(slug ? `/admin/?view=job&slug=${encodeURIComponent(slug)}` : '/admin/?view=job')).text;
  const base = {
    action: 'save_job', csrf: csrfOf(page), base_version: versionOf(page), orig_slug: slug, slug: slug || 'test-job', enabled: '1', order: '1',
    title: 'Content Creator', team: 'Digital', location: 'Cairo, Egypt', type: 'Full-time', workplace: 'On-site', closes: '',
    summary: 'You will plan, shoot and edit short videos for our clients’ social channels and help the team find new ideas.',
    responsibilities: 'Shoot and edit reels, shorts and TikToks\nPlan content with the strategy team', requirements: 'Two years of video editing experience\nA portfolio we can look at',
    offer: 'A creative team in Cairo\nReal projects from day one', seoTitle: '', seoDescription: '', ...fields,
  };
  const form = Object.fromEntries(Object.entries(base).filter(([k, v]) => !(k === 'enabled' && !v)));
  return req('/admin/', { method: 'POST', form });
}

const resetFlood = () => { try { execFileSync('docker', ['exec', 'nova-apache', 'sh', '-c', 'rm -f /tmp/nova_ap* /tmp/nova_cf_*']); } catch { /* container name differs */ } };
const tmp = mkdtempSync(`${tmpdir()}/nova-careers-`);
const pdf = (extra = '') => Buffer.from(`%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% ${'CV text '.repeat(40)}${extra}\ntrailer << /Root 1 0 R >>\n%%EOF\n`);
function docx() {
  mkdirSync(`${tmp}/dx/word`, { recursive: true });
  writeFileSync(`${tmp}/dx/word/document.xml`, '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>My CV text for the test, long enough to count as a file.</w:t></w:r></w:p></w:body></w:document>');
  writeFileSync(`${tmp}/dx/[Content_Types].xml`, '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
  rmSync(`${tmp}/cv.docx`, { force: true });
  execFileSync('zip', ['-qr', `${tmp}/cv.docx`, '.'], { cwd: `${tmp}/dx` });
  return readFileSync(`${tmp}/cv.docx`);
}

/** POST an application to apply.php as a visitor (no login cookie). */
async function apply({ file = pdf(), name = 'cv.pdf', type = 'application/pdf', omit = [], ...over } = {}) {
  const fd = new FormData();
  const v = { first: 'Salma', last: 'Hassan', email: 'salma@example.com', phone: '+20 100 123 4567', city: 'Cairo, Egypt', headline: 'Videographer at Studio X',
    linkedin: 'https://www.linkedin.com/in/salma-test', portfolio: 'https://salma.example.com', salary: '20000 EGP', source: 'LinkedIn', cover: 'I make short videos.',
    consent: '1', job: 'test-job', website: '', ...over };
  for (const [k, val] of Object.entries(v)) if (!omit.includes(k)) fd.append(k, val);
  if (file && !omit.includes('cv')) fd.append('cv', new Blob([file], { type }), name);
  const res = await fetch(`${BASE}/apply.php`, { method: 'POST', body: fd });
  let json = {};
  try { json = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, json };
}
const stored = () => (existsSync(APPS) ? readdirSync(APPS).filter((f) => f.endsWith('.json')) : []);

// Emails caught by the preview's mail catcher (see preview-apache.mjs): newest last.
const MAIL = `${DATA}/mail`;
const mailFiles = () => (existsSync(MAIL) ? readdirSync(MAIL).filter((f) => f.endsWith('.eml')).sort() : []);
const decodeWords = (s) => s.replace(/=\?UTF-8\?B\?([^?]+)\?=/gi, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
/** Parse one caught email: sendmail args, headers (decoded), text body, attachment. */
function readMail(file) {
  const raw = readFileSync(`${MAIL}/${file}`, 'utf8').replace(/\r\n/g, '\n');
  const [head, ...rest] = raw.split('\n\n');
  const body = rest.join('\n\n');
  const h = {};
  for (const line of head.split('\n')) { const m = /^([A-Za-z-]+):\s?(.*)$/.exec(line); if (m) h[m[1].toLowerCase()] = m[2]; }
  const b64 = (s) => Buffer.from(s.replace(/\s+/g, ''), 'base64');
  let text = ''; let attachment = null;
  const boundary = (/boundary="([^"]+)"/.exec(h['content-type'] || '') || [])[1];
  if (boundary) {
    for (const part of body.split(`--${boundary}`).slice(1, -1)) {
      const [ph, ...pb] = part.replace(/^\n/, '').split('\n\n');
      if (/attachment/.test(ph)) attachment = { name: (/filename="([^"]+)"/.exec(ph) || [])[1], data: b64(pb.join('\n\n')) };
      else text = b64(pb.join('\n\n')).toString('utf8');
    }
  } else text = b64(body).toString('utf8');
  return { args: h['x-sendmail-args'] || '', to: h.to || '', from: decodeWords(h.from || ''), fromRaw: h.from || '', replyTo: decodeWords(h['reply-to'] || ''),
    replyToRaw: h['reply-to'] || '', subject: decodeWords(h.subject || ''), text, attachment };
}
/** Emails caught since `before` (a mailFiles() snapshot length). */
const newMails = (before) => mailFiles().slice(before).map(readMail);

const snapshot = Object.fromEntries(readdirSync(CONTENT).map((f) => [f, readFileSync(`${CONTENT}/${f}`)]));
const pass = { admin: `admin-${Math.random().toString(36).slice(2)}`, mediabuyer: `buyer-${Math.random().toString(36).slice(2)}` };
execFileSync('php', [`${root}scripts/make-admin-user.php`, `--out=${DATA}/users.php`, `--admin=${pass.admin}`, `--mediabuyer=${pass.mediabuyer}`]);
const clearThrottle = () => readdirSync(DATA).filter((f) => f.startsWith('fail-')).forEach((f) => rmSync(`${DATA}/${f}`));
clearThrottle();
rmSync(`${CONTENT}/jobs.json`, { force: true });
rmSync(APPS, { recursive: true, force: true });
rmSync(MAIL, { recursive: true, force: true });
resetFlood();

try {
  let login;
  for (let i = 0; i < 4; i++) {
    login = await req('/admin/', { method: 'POST', form: { action: 'login', user: 'mediabuyer', pass: pass.mediabuyer } });
    if (login.status === 302) break;
    clearThrottle();
    await new Promise((r) => setTimeout(r, 1500));
  }
  ok(login.status === 302, 'mediabuyer logs in');
  if (login.status !== 302) throw new Error('Cannot log in');

  // ── No jobs yet ──────────────────────────────────────────
  let r = await req('/careers');
  ok(r.status === 200 && r.text.includes('<h1>Join the team that plans it, brands it and builds it.</h1>') && r.text.includes('We have no open roles right now'), '/careers works with no jobs (empty message)', r.text.slice(0, 200));
  ok(r.text.includes('href="/careers/apply"') && r.text.includes('<title>Careers at NOVA'), '/careers offers the open application and has its own title');
  r = await req('/careers/apply');
  ok(r.status === 200 && r.text.includes('content="noindex,follow"') && r.text.includes('rel="canonical" href="https://novaadv.com/careers"'), '/careers/apply is noindex and points to /careers');
  for (const p of ['/careers/no-such-job', '/careers/no-such-job/apply', '/careers/a/b/c']) ok((await req(p)).status === 404, `${p} → 404`);
  const nav = ((await req('/')).text.match(/<nav aria-label="Main navigation">(.*?)<\/nav>/s) || [])[1] || '';
  const order = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  ok(order.slice(0, 6).join(' ') === '/about /services /work /full-marketing-package /news /careers', 'top menu ends with News · Careers', order.join(' '));
  ok((await req('/sitemap.xml')).text.includes('https://novaadv.com/careers<'), 'sitemap lists /careers');
  r = await req('/admin/?view=pages');
  const pageForm = { action: 'create_page', csrf: csrfOf(r.text), base_version: versionOf(r.text), new_slug: 'careers', new_title: 'Careers page' };
  r = await req('/admin/', { method: 'POST', form: pageForm });
  ok(r.status === 200 && r.text.includes('reserved by the site'), 'a normal page cannot take the /careers address', errorsOf(r.text));

  // ── Admin: Jobs ──────────────────────────────────────────
  r = await req('/admin/');
  ok(r.text.includes('view=jobs') && r.text.includes('view=applications'), 'admin start page has Jobs and Applications');
  r = await req('/admin/?view=jobs');
  ok(r.status === 200 && r.text.includes('No jobs yet'), 'Jobs screen opens for the editor');
  for (const [fields, why] of [[{ slug: 'Bad Slug' }, 'bad address'], [{ slug: 'apply' }, 'reserved address'], [{ title: 'No' }, 'short title'],
    [{ type: '' }, 'no job type'], [{ summary: 'Too short.' }, 'short summary'], [{ requirements: '' }, 'no requirements'], [{ closes: '31/12/2026' }, 'bad date']]) {
    r = await saveJob(fields);
    ok(r.status === 200 && r.text.includes('Not saved'), `job refused: ${why}`, errorsOf(r.text));
  }
  r = await saveJob({ enabled: '' });
  ok(r.status === 302 && r.location.includes('view=job'), 'editor adds a job as a hidden draft', errorsOf(r.text));
  ok((await req('/careers/test-job')).status === 404 && (await req('/careers/test-job/apply')).status === 404, 'a hidden job is a 404');
  ok(!(await req('/careers')).text.includes('Content Creator') && !(await req('/sitemap.xml')).text.includes('/careers/test-job'), 'a hidden job is not listed or in the sitemap');
  r = await saveJob({ slug: 'test-job' });
  ok(r.status === 200 && r.text.includes('already exists'), 'a duplicate address is refused', errorsOf(r.text));
  r = await saveJob({ enabled: '1' }, 'test-job');
  ok(r.status === 302, 'job switched on', errorsOf(r.text));
  r = await req('/careers/test-job');
  ok(r.status === 200 && r.text.includes('<h1>Content Creator</h1>') && r.text.includes('<h3>What you will do</h3>') && r.text.includes('/careers/test-job/apply'), 'live job page has H1, sections and the apply link');
  ok(r.text.includes('"@type":"JobPosting"') && r.text.includes('"employmentType":"FULL_TIME"') && r.text.includes('"addressCountry":"EG"') && r.text.includes('"directApply":true'), 'live job page has JobPosting JSON-LD');
  ok(r.text.includes('rel="canonical" href="https://novaadv.com/careers/test-job"') && r.text.includes('content="index,follow"'), 'job page is indexable with its own canonical');
  r = await req('/careers/test-job/apply');
  ok(r.status === 200 && r.text.includes('content="noindex,follow"') && r.text.includes('rel="canonical" href="https://novaadv.com/careers/test-job"') && !r.text.includes('JobPosting'), 'apply page is noindex, canonical to the job, no JobPosting');
  ok((await req('/careers')).text.includes('href="/careers/test-job"') && (await req('/sitemap.xml')).text.includes('/careers/test-job<'), 'live job is on /careers and in the sitemap');
  r = await saveJob({ closes: '2020-01-01', title: 'Content Creator (closed)' }, 'test-job');
  ok(r.status === 302 && (await req('/careers/test-job')).status === 404 && !(await req('/sitemap.xml')).text.includes('/careers/test-job'), 'a job past its closing date leaves the site by itself');
  r = await saveJob({ closes: '' }, 'test-job');
  ok(r.status === 302 && (await req('/careers/test-job')).status === 200, 'clearing the closing date opens it again');
  ok(/Job “Content Creator” \(\/careers\/test-job\) saved as open/.test((await req('/admin/?view=history')).text), 'History says which job was edited');

  // ── apply.php ────────────────────────────────────────────
  r = await fetch(`${BASE}/apply.php?limit`);
  const lim = await r.json();
  ok(r.status === 200 && lim.maxBytes > 0 && lim.maxBytes <= 5 * 1024 * 1024, 'apply.php?limit reports the upload limit', JSON.stringify(lim));
  ok((await fetch(`${BASE}/apply.php`)).status === 405, 'apply.php refuses GET without ?limit');
  const before = stored().length;
  for (const [over, field, why] of [[{ omit: ['consent'] }, 'consent', 'no consent'], [{ email: 'not-an-email' }, 'email', 'bad email'], [{ first: '' }, 'first', 'no first name'],
    [{ phone: 'abc' }, 'phone', 'bad phone'], [{ linkedin: 'javascript:alert(1)' }, 'linkedin', 'bad LinkedIn address'], [{ omit: ['cv'] }, 'cv', 'no CV'],
    [{ file: Buffer.from('MZ'.padEnd(500, 'x')), name: 'cv.pdf' }, 'cv', 'an .exe renamed .pdf'], [{ file: Buffer.from('just text '.repeat(40)), name: 'cv.pdf' }, 'cv', 'a text file named .pdf'],
    [{ file: pdf(), name: 'cv.exe' }, 'cv', 'a PDF with the wrong extension'], [{ file: Buffer.concat([pdf(), Buffer.alloc(5.5 * 1024 * 1024)]) }, 'cv', 'a CV over 5 MB'],
    [{ job: 'no-such-job' }, 'job', 'an unknown job'], [{ source: 'Telepathy' }, 'source', 'an unknown source']]) {
    const x = await apply(over);
    ok(x.status >= 400 && x.json.ok === false && (x.json.fields || []).includes(field), `application refused: ${why}`, `${x.status} ${JSON.stringify(x.json)}`);
  }
  const hp = await apply({ website: 'http://spam.example' });
  ok(hp.status === 200 && hp.json.ok === true && stored().length === before, 'honeypot: looks fine to the bot, nothing is stored');
  ok(stored().length === before, 'refused applications store nothing');
  r = await saveJob({ enabled: '' }, 'test-job');
  const hidden = await apply();
  ok(hidden.status === 422 && hidden.json.fields.includes('job'), 'cannot apply to a hidden job');
  await saveJob({ enabled: '1' }, 'test-job');

  const mailsBefore = mailFiles().length;
  const good = await apply();
  ok(good.status === 200 && good.json.ok === true, 'a valid application (PDF) is accepted', JSON.stringify(good));
  {
    const mails = newMails(mailsBefore);
    const team = mails.find((m) => m.to === 'info@novaadv.com');
    const conf = mails.find((m) => m.to === 'salma@example.com');
    ok(mails.length === 2 && team && conf, 'two emails go out: one to NOVA, one to the applicant', mails.map((m) => m.to).join(', '));
    if (team) {
      ok(team.from === 'NOVA Website <no-reply@novaadv.com>' && team.replyTo === 'Salma Hassan <salma@example.com>', 'NOVA email: from no-reply@novaadv.com, Reply-To the applicant', `${team.from} / ${team.replyTo}`);
      ok(team.subject === 'New job application: Content Creator — Salma Hassan' && team.text.includes('Email: salma@example.com') && team.text.includes('I make short videos.'), 'NOVA email: subject and all the details', team.subject);
      ok(team.attachment?.name === 'CV-Salma-Hassan.pdf' && team.attachment.data.toString('latin1').startsWith('%PDF-'), 'NOVA email: the CV is attached', team.attachment?.name);
    }
    if (conf) {
      ok(conf.from === 'NOVA <info@novaadv.com>' && conf.replyTo === 'NOVA <info@novaadv.com>' && conf.args.includes('-finfo@novaadv.com'), 'confirmation: sent from info@novaadv.com (also the envelope sender), replies go to info@', `${conf.from} / ${conf.args}`);
      ok(conf.subject === 'We received your application: Content Creator', 'confirmation: subject names the job', conf.subject);
      ok(conf.text.startsWith('Hi Salma,') && conf.text.includes('applying for the Content Creator role at NOVA') && conf.text.includes('Our team reviews every application') && conf.text.includes('https://novaadv.com/careers'),
        'confirmation: greets the applicant, names the job and says what happens next', conf.text.slice(0, 200));
      ok(!conf.attachment && !conf.text.includes('I make short videos.') && !conf.text.includes('salma.example.com'), 'confirmation: no attachment and nothing else the applicant typed');
    }
    const recNow = JSON.parse(readFileSync(`${APPS}/${stored().find((f) => JSON.parse(readFileSync(`${APPS}/${f}`, 'utf8')).first === 'Salma')}`, 'utf8'));
    ok(recNow.mail?.team === true && recNow.mail?.applicant === true, 'the application records that both emails went out');
  }
  ok(stored().length === before + 1 && readdirSync(APPS).some((f) => f.endsWith('.pdf')), 'the application and its CV are saved');
  const again = await apply();
  ok(again.status === 429, 'a second application within 30 seconds is refused', `${again.status}`);
  resetFlood();
  const before2 = mailFiles().length;
  const w = await apply({ file: docx(), name: 'cv.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', first: 'Omar', job: '' });
  ok(w.status === 200 && w.json.ok === true && readdirSync(APPS).some((f) => f.endsWith('.docx')), 'a DOCX open application (no job) is accepted', JSON.stringify(w));
  {
    const conf = newMails(before2).find((m) => m.to === 'salma@example.com');
    ok(conf && conf.subject === 'We received your application' && conf.text.startsWith('Hi Omar,') && conf.text.includes('open application'), 'open application: its own confirmation wording', conf?.subject);
    const team = newMails(before2).find((m) => m.to === 'info@novaadv.com');
    ok(team?.attachment?.name === 'CV-Omar-Hassan.docx', 'open application: the DOCX is attached for NOVA');
  }
  // A name with a comma, an address and Arabic letters can't add a second reply address or garble the header.
  resetFlood();
  const before3 = mailFiles().length;
  const odd = await apply({ first: 'سلمى, evil@spam.example', last: '<b>Test</b>', job: '' });
  ok(odd.status === 200, 'an unusual name is still accepted');
  {
    const mails = newMails(before3);
    const team = mails.find((m) => m.to === 'info@novaadv.com');
    const conf = mails.find((m) => m.to === 'salma@example.com');
    ok(team && (team.replyToRaw.match(/@/g) || []).length === 1 && team.replyTo.endsWith('<salma@example.com>') && /^=\?UTF-8\?B\?/.test(team.replyToRaw), 'Reply-To stays one encoded address', team?.replyToRaw);
    ok(conf && conf.text.startsWith('Hi سلمى evilspamexample,') && !conf.text.includes('@spam'), 'confirmation greeting keeps letters only (no addresses or markup)', conf?.text.split('\n')[0]);
  }
  ok(readdirSync(APPS).every((f) => !f.endsWith('.tmp')), 'no temporary files are left behind');

  // ── The contact form uses the same email code ─────────────
  {
    const before4 = mailFiles().length;
    const res = await fetch(`${BASE}/contact.php`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      name: 'Karim, x@spam.example', company: 'Acme', email: 'karim@example.com', phone: '+20 100 000 0000', type: 'Exhibition stand', consent: true, details: 'A 6×3 stand' }) });
    const m = newMails(before4)[0];
    ok(res.status === 200 && m && m.to === 'info@novaadv.com' && m.from === 'NOVA Website <no-reply@novaadv.com>' && (m.replyToRaw.match(/@/g) || []).length === 1
      && m.subject === 'New project enquiry: Exhibition stand — Acme' && m.text.includes('A 6×3 stand'), 'contact form email: fixed sender, one encoded Reply-To, details intact', m ? `${m.from} / ${m.replyToRaw}` : String(res.status));
  }

  // ── CV and application files are private ─────────────────
  const rec = JSON.parse(readFileSync(`${APPS}/${stored().map((f) => f).find((f) => JSON.parse(readFileSync(`${APPS}/${f}`, 'utf8')).first === 'Salma')}`, 'utf8'));
  for (const p of [`/admin/data/applications/${rec.id}.json`, `/admin/data/applications/${rec.cv.file}`, '/admin/data/applications/']) {
    ok([403, 404].includes((await req(p, { anon: true })).status), `${p} is not reachable from the web`);
  }
  const anon = await req(`/admin/?download=${rec.id}`, { anon: true });
  ok(!anon.type.includes('pdf') && anon.text.includes('Log in'), 'the CV cannot be downloaded without logging in');

  // ── Admin: Applications ──────────────────────────────────
  r = await req('/admin/?view=applications');
  ok(r.status === 200 && r.text.includes('Salma Hassan') && r.text.includes('Content Creator') && r.text.includes('Open application') && r.text.includes('Omar Hassan'), 'Applications screen lists the applications automatically');
  ok((r.text.match(/>New</g) || []).length === 3 && r.text.includes('To applicant: <span style="color:#1e7d3a">✓ Sent'), 'unopened applications are marked New, with which emails were sent');
  ok((await req('/admin/')).text.includes('Applications (3 new)'), 'the admin start page shows how many applications are new');
  r = await req(`/admin/?view=application&id=${rec.id}`);
  ok(r.status === 200 && r.text.includes('salma@example.com') && r.text.includes('Videographer at Studio X') && r.text.includes('rel="noopener noreferrer nofollow"') && r.text.includes('I make short videos.'), 'an application opens with all its details');
  ok(r.text.includes('Confirmation to applicant') && r.text.includes('(from info@novaadv.com to salma@example.com)'), 'the application shows the confirmation email status');
  ok((await req('/admin/')).text.includes('Applications (2 new)'), 'opening an application clears its New mark');
  r = await req(`/admin/?download=${rec.id}`);
  ok(r.status === 200 && r.type.includes('application/pdf') && r.disposition.includes('attachment') && r.text.startsWith('%PDF-'), 'the CV downloads (logged in) as an attachment');
  ok((await req('/admin/?download=../../content/home.json')).status === 404 && (await req('/admin/?download=zzzzzzzzzzzzzzzz')).status === 404, 'CV download refuses anything but a real application id');
  r = await req('/admin/?view=jobs');
  ok(/view=applications&job=test-job">1</.test(r.text), 'the Jobs list counts applications per job');
  // Old applications: write one dated two years ago, then purge.
  const oldId = 'abcdef0123456789';
  writeFileSync(`${APPS}/${oldId}.json`, JSON.stringify({ id: oldId, created: '2023-01-01T10:00:00+02:00', job: '', jobTitle: '', first: 'Old', last: 'Applicant', email: 'old@example.com', phone: '+201000000000', cv: { file: `${oldId}.pdf`, name: 'old.pdf', size: 500 } }));
  writeFileSync(`${APPS}/${oldId}.pdf`, pdf());
  r = await req('/admin/?view=applications');
  r = await req('/admin/', { method: 'POST', form: { action: 'purge_applications', csrf: csrfOf(r.text) } });
  ok(r.status === 302 && !existsSync(`${APPS}/${oldId}.json`) && !existsSync(`${APPS}/${oldId}.pdf`) && stored().length === 3, 'purge deletes applications older than 12 months (with their CVs) and keeps the rest');
  r = await req('/admin/?view=applications');
  r = await req('/admin/', { method: 'POST', form: { action: 'delete_application', csrf: csrfOf(r.text), id: rec.id } });
  ok(r.status === 302 && !existsSync(`${APPS}/${rec.id}.json`) && !existsSync(`${APPS}/${rec.cv.file}`), 'deleting an application removes its file and its CV');
  r = await req('/admin/?view=applications');
  r = await req('/admin/', { method: 'POST', form: { action: 'delete_application', csrf: csrfOf(r.text), id: '../x' } });
  ok(r.status === 200 && r.text.includes('Application not found'), 'delete_application refuses a made-up id');

  // ── Delete a job ─────────────────────────────────────────
  r = await req('/admin/?view=jobs');
  r = await req('/admin/', { method: 'POST', form: { action: 'delete_job', csrf: csrfOf(r.text), base_version: versionOf(r.text), slug: 'test-job' } });
  ok(r.status === 302 && (await req('/careers/test-job')).status === 404, 'the editor deletes a job');
  ok(stored().length === 2, 'applications already received are kept when their job is deleted');
  ok(!(await req('/admin/?view=history')).text.includes('undefined') && (await req('/admin/?view=history')).text.includes('deleted'), 'History records the deletion');
} finally {
  clearThrottle();
  rmSync(`${CONTENT}/jobs.json`, { force: true });
  for (const [f, buf] of Object.entries(snapshot)) writeFileSync(`${CONTENT}/${f}`, buf);
  for (const f of readdirSync(CONTENT)) if (!(f in snapshot)) rmSync(`${CONTENT}/${f}`, { force: true });
  rmSync(APPS, { recursive: true, force: true });
  rmSync(MAIL, { recursive: true, force: true });
  if (existsSync(`${DATA}/backups`)) rmSync(`${DATA}/backups`, { recursive: true, force: true });
  rmSync(tmp, { recursive: true, force: true });
  resetFlood();
  console.log(`\nPreview logins were reset for this run: admin / ${pass.admin}   mediabuyer / ${pass.mediabuyer}`);
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
