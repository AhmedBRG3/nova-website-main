<?php
// Site text (/content/home.json): the Home page, and the copy on the Work and
// Contact pages. Starts from defaults/home.json (see nova_load_site()); lists keep
// a fixed length (4 services, 5 reasons, 5 steps, 6 FAQs) so the layout stays as designed.
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

/**
 * Field schema: [path, label, type, min, max, section].
 * Types: plain (one line, no links), rich (links allowed), link (a site address or https://),
 * url (optional https:// address, e.g. a booking page).
 */
function home_schema(array $site): array {
    $H = 'Home — '; $f = [
        ['home.title', 'Headline (page H1)', 'plain', 10, 90, $H . 'top of the page'],
        ['home.text', 'Text under the headline', 'rich', 40, 300, $H . 'top of the page'],
        ['home.button', 'Button text (opens the Contact page)', 'plain', 3, 40, $H . 'top of the page'],
        ['home.tagline', 'Line under the buttons', 'plain', 5, 60, $H . 'top of the page'],
        ['home.logosTitle', 'Title of the logo strip', 'plain', 2, 40, $H . 'top of the page'],
        ['home.logosMin', 'Show the logo strip under the hero from this many saved client logos (the content brief suggests 5: a thin strip can hurt trust)', 'int', 1, 20, $H . 'top of the page'],
        ['home.servicesTitle', 'Section title', 'plain', 5, 90, $H . 'four services'],
    ];
    foreach ($site['home']['services'] ?? [] as $i => $_) {
        $n = $i + 1;
        $f[] = ["home.services.$i.title", "Service $n — title", 'plain', 3, 60, $H . 'four services'];
        $f[] = ["home.services.$i.text", "Service $n — text", 'rich', 30, 260, $H . 'four services'];
        $f[] = ["home.services.$i.link", "Service $n — page it opens", 'link', 1, 200, $H . 'four services'];
    }
    $f[] = ['home.workTitle', 'Section title', 'plain', 3, 60, $H . 'our work (3 case studies)'];
    $f[] = ['home.workButton', 'Link text to the Cases page', 'plain', 3, 40, $H . 'our work (3 case studies)'];
    $f[] = ['home.whyTitle', 'Section title', 'plain', 3, 60, $H . 'why NOVA'];
    foreach ($site['home']['why'] ?? [] as $i => $_) {
        $f[] = ["home.why.$i.title", 'Reason ' . ($i + 1) . ' — title', 'plain', 3, 70, $H . 'why NOVA'];
        $f[] = ["home.why.$i.text", 'Reason ' . ($i + 1) . ' — text', 'rich', 20, 320, $H . 'why NOVA'];
    }
    $f[] = ['home.packageTitle', 'Title', 'plain', 5, 90, $H . 'Full Package block'];
    $f[] = ['home.packageText', 'Text', 'rich', 30, 300, $H . 'Full Package block'];
    $f[] = ['home.packageButton', 'Button text (opens the Full Package page)', 'plain', 3, 40, $H . 'Full Package block'];
    $f[] = ['home.eventsNote', 'Note under the block', 'rich', 0, 240, $H . 'Full Package block'];
    $f[] = ['home.sectorsTitle', 'Title', 'plain', 3, 60, $H . 'sectors and location'];
    $f[] = ['home.sectorsText', 'Text', 'rich', 20, 300, $H . 'sectors and location'];
    $f[] = ['home.baseTitle', 'Title', 'plain', 3, 60, $H . 'sectors and location'];
    $f[] = ['home.baseText', 'Text', 'rich', 20, 400, $H . 'sectors and location'];
    $f[] = ['home.stepsTitle', 'Section title', 'plain', 3, 60, $H . 'how we work'];
    foreach ($site['home']['steps'] ?? [] as $i => $_) {
        $f[] = ["home.steps.$i.title", 'Step ' . ($i + 1) . ' — title', 'plain', 3, 40, $H . 'how we work'];
        $f[] = ["home.steps.$i.text", 'Step ' . ($i + 1) . ' — text', 'rich', 10, 220, $H . 'how we work'];
    }
    $f[] = ['home.ctaTitle', 'Title', 'plain', 5, 90, $H . 'call to action'];
    $f[] = ['home.ctaText', 'Text', 'rich', 20, 300, $H . 'call to action'];
    $f[] = ['home.faqTitle', 'Section title', 'plain', 3, 40, $H . 'FAQs'];
    foreach ($site['home']['faqs'] ?? [] as $i => $_) {
        $f[] = ["home.faqs.$i.q", 'Question ' . ($i + 1), 'plain', 5, 150, $H . 'FAQs'];
        $f[] = ["home.faqs.$i.a", 'Answer ' . ($i + 1), 'rich', 10, 600, $H . 'FAQs'];
    }
    foreach ([['seoTitle', 'SEO title', 'plain', 30, 70], ['seoDescription', 'SEO description', 'plain', 70, 160], ['title', 'Headline (page H1)', 'plain', 10, 90],
              ['text', 'Text under the headline', 'rich', 40, 400], ['ctaText', 'Line above the button', 'plain', 5, 80], ['ctaLabel', 'Button text (opens the Contact page)', 'plain', 3, 40]] as [$k, $l, $t, $mn, $mx]) {
        $f[] = ["workPage.$k", $l, $t, $mn, $mx, 'Cases page (/work)'];
    }
    foreach ([['seoTitle', 'SEO title', 'plain', 30, 70], ['seoDescription', 'SEO description', 'plain', 70, 160], ['title', 'Headline (page H1)', 'plain', 10, 90],
              ['text', 'Text under the headline', 'rich', 40, 400], ['thanks', 'Message after the form is sent', 'plain', 20, 200],
              ['hours', 'Working hours', 'plain', 5, 80], ['facility', 'Production facility address', 'plain', 5, 160],
              ['bookingUrl', 'Booking page (Calendly or similar) — adds “Book a call” buttons; empty = no buttons', 'url', 0, 300],
              ['facebookUrl', 'Facebook page (icon in the footer and on Contact) — empty = not shown', 'url', 0, 300],
              ['instagramUrl', 'Instagram page (icon in the footer and on Contact) — empty = not shown', 'url', 0, 300],
              ['linkedinUrl', 'LinkedIn page (icon in the footer and on Contact) — empty = not shown', 'url', 0, 300]] as [$k, $l, $t, $mn, $mx]) {
        $f[] = ["contactPage.$k", $l, $t, $mn, $mx, 'Contact page (/contact)'];
    }
    foreach ([['seoTitle', 'SEO title', 'plain', 30, 70], ['seoDescription', 'SEO description', 'plain', 70, 160], ['title', 'Headline (page H1)', 'plain', 10, 90],
              ['text', 'Text under the headline', 'rich', 40, 400], ['emptyText', 'Text when there are no open roles', 'plain', 20, 200],
              ['openTitle', 'Open application — title', 'plain', 5, 60], ['openText', 'Open application — text', 'plain', 20, 200],
              ['applyNote', 'Note under the application form (privacy)', 'plain', 20, 200],
              ['confirmSubject', 'Confirmation email to applicants — subject (the job title is added after it)', 'plain', 5, 80],
              ['confirmText', 'Confirmation email to applicants — what happens next (sent from info@novaadv.com after “Hi {first name}, thank you for applying for {job}…”)', 'plain', 30, 600]] as [$k, $l, $t, $mn, $mx]) {
        $f[] = ["careersPage.$k", $l, $t, $mn, $mx, 'Careers page (/careers)'];
    }
    foreach ([['seoTitle', 'SEO title', 'plain', 30, 70], ['seoDescription', 'SEO description', 'plain', 70, 160], ['title', 'Headline (page H1)', 'plain', 10, 90],
              ['text', 'Text under the headline', 'rich', 40, 300], ['emptyText', 'Text when there are no posts', 'plain', 20, 200], ['ctaText', 'Line above the contact button', 'plain', 5, 80]] as [$k, $l, $t, $mn, $mx]) {
        $f[] = ["newsPage.$k", $l, $t, $mn, $mx, 'News page (/news)'];
    }
    return $f;
}

function path_get(array $a, string $path) {
    foreach (explode('.', $path) as $k) { if (!is_array($a) || !array_key_exists($k, $a)) return null; $a = $a[$k]; }
    return $a;
}
function path_set(array &$a, string $path, $value): void {
    $ref = &$a;
    foreach (explode('.', $path) as $k) { if (!isset($ref[$k]) || !is_array($ref[$k])) $ref[$k] = $ref[$k] ?? []; $ref = &$ref[$k]; }
    $ref = $value;
}
/** home.services.0.title -> home[services][0][title] */
function path_name(string $path): string {
    $p = explode('.', $path);
    return array_shift($p) . implode('', array_map(function ($k) { return "[$k]"; }, $p));
}

/**
 * Where a "link" field may point: a page (live or still hidden — the site only makes it
 * clickable while the page is live), /work, /work/<case>, /contact, a home section or https://.
 */
function site_link_error(string $v, string $name): ?string {
    if (preg_match('~^https://[^\s<>"]+$~', $v)) return null;
    if (in_array($v, ['/', '/work', '/contact', '/careers', '/news'], true) || preg_match('~^/#(about|services|portfolio|clients|contact)$~', $v)) return null;
    if (preg_match('~^/work/([a-z0-9-]+)$~', $v, $m)) return in_array($m[1], case_slugs(), true) ? null : "$name: there is no case study /work/{$m[1]}.";
    if (preg_match('~^/([a-z0-9-]+(?:/[a-z0-9-]+)?)$~', $v, $m)) {
        return in_array($m[1], array_column(load_pages(), 'slug'), true) ? null : "$name: there is no page /{$m[1]} (see Pages).";
    }
    return "$name: use a page address like /services/brand-identity, or a full https:// address.";
}

function save_home(array $in): array {
    $site = nova_load_site(ROOT);
    $saved = read_content('home.json');
    $slugs = case_slugs();
    $pages = page_slugs();
    $errors = [];
    foreach (home_schema($site) as [$path, $label, $type, $min, $max, $section]) {
        $v = clean_text(path_get($in, $path) ?? '');
        $name = "$section › $label";
        if ($type === 'rich') {
            $errors = array_merge($errors, rt_validate($v, $name, $min, $max, $slugs, $pages));
        } else {
            $v = str_replace("\n", ' ', $v);
            if ($type === 'int') {
                if (!preg_match('/^[0-9]{1,2}$/', $v) || (int)$v < $min || (int)$v > $max) $errors[] = "$name: enter a number from $min to $max.";
            } elseif ($type === 'url') {
                if ($v !== '' && !preg_match('~^https://[^\s<>"]{4,}$~', $v)) $errors[] = "$name: use a full address starting with https://, or leave it empty.";
            } elseif ($type === 'link') {
                if ($err = site_link_error($v, $name)) $errors[] = $err;
            } else {
                if (len($v) < $min || len($v) > $max) $errors[] = "$name: must be $min-$max characters (now " . len($v) . ').';
                if (strpos($v, '](') !== false) $errors[] = "$name: links aren't allowed in this field.";
            }
        }
        path_set($saved, $path, $v);
    }
    if ($ve = version_error('home.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) { write_content('home.json', $saved, 'Site text (Home, Work, Contact) saved'); audit('saved site text'); }
    return [$errors, nova_merge_deep($site, $saved)];
}

function view_home(?array $draft): string {
    $site = $draft ?? nova_load_site(ROOT);
    $b = '<div class="card"><h2>Site text</h2><p class="hint">The Home page, and the text on the Work and Contact pages. Changes go live as soon as you save. '
       . 'Use links to point readers to pages that are live (e.g. <code>/services/brand-identity</code>), case studies (<code>/work/vyndamax-pfizer</code>) or <code>/contact</code>. '
       . 'Good link text describes the destination ("our production facility"), not "click here".</p>'
       . '<form method="post">' . csrf_field() . version_field('home.json') . '<input type="hidden" name="action" value="save_home">';
    $section = null;
    foreach (home_schema($site) as [$path, $label, $type, $min, $max, $sec]) {
        if ($sec !== $section) { $b .= ($section !== null ? '</fieldset>' : '') . '<fieldset><legend>' . e($sec) . '</legend>'; $section = $sec; }
        $val = (string)(path_get($site, $path) ?? '');
        $name = path_name($path);
        if ($type === 'rich') $b .= rich_field($name, $label, $val, $min, $max);
        elseif ($type === 'int') $b .= '<label>' . e($label) . '</label><input type="number" name="' . e($name) . '" min="' . $min . '" max="' . $max . '" value="' . e($val) . '" style="max-width:120px">';
        elseif ($type === 'url' || $type === 'link') {
            $b .= '<label>' . e($label) . '</label><input type="text" name="' . e($name) . '" value="' . e($val) . '" placeholder="' . ($type === 'url' ? 'https://…' : '/services/…') . '" spellcheck="false">'
                . ($type === 'link' ? '<div class="hint">Clickable on the site while that page is live.</div>' : '');
        } else $b .= plain_field($name, $label, $val, $min, $max);
    }
    return $b . '</fieldset><p class="sticky-save"><button>Save &amp; publish</button> <a class="btn btn2" href="/" target="_blank">View site</a></p></form></div>';
}
