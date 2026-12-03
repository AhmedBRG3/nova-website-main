<?php
// ─────────────────────────────────────────
//  Content readers shared by the admin, ../seo.php and ../sitemap.php.
//  Section pages: defaults/pages.json ships with the code; content/pages.json
//  is written by the admin's first save. Merged by slug — the live entry wins
//  field by field, and pages that only exist in the defaults are kept, so a
//  code update can add a page without touching live content.
//  The JS twin is mergePages() in src/data/caseStudies.js.
// ─────────────────────────────────────────

// The site works in Cairo time (application dates, job closing dates, backups, the activity log).
date_default_timezone_set('Africa/Cairo');

// ── Email (contact form, job applications) ──
// Sent with PHP's mail() through the hosting's mail server. The domain is fixed (never taken
// from the request), names go into headers encoded (Arabic names and commas are safe), and the
// envelope sender is info@novaadv.com so bounces come back there and SPF can line up.
const NOVA_MAIL_DOMAIN = 'novaadv.com';
const NOVA_MAIL_INFO = 'info@novaadv.com';

/** "Name <email>" with the name encoded for an email header. */
function nova_mail_address(string $name, string $email): string {
    $name = trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $name));
    return ($name === '' ? '' : '=?UTF-8?B?' . base64_encode($name) . '?= ') . '<' . $email . '>';
}

/**
 * Send one plain-text email (UTF-8), optionally with one attachment. Returns whether the mail
 * server accepted it. $from / $replyTo = [name, email]; $attach = [path, file name, MIME type].
 */
function nova_mail(string $to, array $from, string $subject, string $text, ?array $replyTo = null, ?array $attach = null): bool {
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return false;
    $headers = ['From: ' . nova_mail_address($from[0], $from[1]), 'MIME-Version: 1.0'];
    if ($replyTo && filter_var($replyTo[1], FILTER_VALIDATE_EMAIL)) $headers[] = 'Reply-To: ' . nova_mail_address($replyTo[0], $replyTo[1]);
    $textPart = "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text));
    if ($attach && is_file($attach[0])) {
        $b = 'nova-' . bin2hex(random_bytes(8));
        $file = preg_replace('/[^A-Za-z0-9._-]+/', '-', $attach[1]);
        $headers[] = "Content-Type: multipart/mixed; boundary=\"$b\"";
        $body = "--$b\r\n$textPart--$b\r\nContent-Type: {$attach[2]}; name=\"$file\"\r\nContent-Transfer-Encoding: base64\r\n"
              . "Content-Disposition: attachment; filename=\"$file\"\r\n\r\n" . chunk_split(base64_encode((string)file_get_contents($attach[0]))) . "--$b--\r\n";
    } else {
        $headers[] = 'Content-Type: text/plain; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        $body = chunk_split(base64_encode($text));
    }
    return @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\r\n", $headers), '-f' . NOVA_MAIL_INFO);
}

function nova_read_json(string $path): array {
    $data = json_decode((string)@file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

function nova_load_pages(string $root): array {
    $live = [];
    foreach (nova_read_json("$root/content/pages.json") as $p) if (isset($p['slug'])) $live[$p['slug']] = $p;
    $out = [];
    foreach (nova_read_json("$root/defaults/pages.json") as $d) {
        if (!isset($d['slug'])) continue;
        $gone = !empty($live[$d['slug']]['deleted']); // a built-in page deleted in the admin stays as { slug, deleted: true }
        if (!$gone) $out[] = array_merge($d, $live[$d['slug']] ?? []);
        unset($live[$d['slug']]);
    }
    return array_merge($out, array_values(array_filter($live, function ($p) { return empty($p['deleted']); })));
}

// ── Photos ──
// Two kinds of photo id: "work-05" (site photos in /work, shipped with the code)
// and "up-3fa9c01b2e" (uploaded in the admin, stored in /uploads). Each exists as
// <id>-<width>.jpg (+ .webp when the server can make WebP) in some of these widths.
const NOVA_PHOTO_WIDTHS = [420, 800, 1400, 2000];

/** Folder a photo id lives in ('work' or 'uploads'), or null for an invalid id. */
function nova_photo_dir(string $id): ?string {
    if (preg_match('/^work-[0-9]{2,3}$/', $id)) return 'work';
    if (preg_match('/^up-[a-f0-9]{10}$/', $id)) return 'uploads';
    return null;
}

/** ['dir', 'widths' (jpg sizes on disk), 'webp' (every size also as .webp)] or null if the photo doesn't exist. */
function nova_photo(string $root, string $id): ?array {
    $dir = nova_photo_dir($id);
    if (!$dir) return null;
    $widths = array_values(array_filter(NOVA_PHOTO_WIDTHS, function ($w) use ($root, $dir, $id) { return is_file("$root/$dir/$id-$w.jpg"); }));
    if (!$widths) return null;
    $webp = !array_filter($widths, function ($w) use ($root, $dir, $id) { return !is_file("$root/$dir/$id-$w.webp"); });
    return ['dir' => $dir, 'widths' => $widths, 'webp' => $webp];
}

function nova_photo_widths(string $root, string $id): array {
    $p = nova_photo($root, $id);
    return $p ? $p['widths'] : [];
}

/** Public URL of one size of a photo, e.g. /uploads/up-3fa9c01b2e-1400.jpg */
function nova_photo_url(string $id, int $width, string $ext = 'jpg'): string {
    return '/' . (nova_photo_dir($id) ?? 'work') . "/$id-$width.$ext";
}

function nova_enabled_pages(string $root): array {
    return array_values(array_filter(nova_load_pages($root), function ($p) { return !empty($p['enabled']); }));
}

// ── Jobs (content/jobs.json) and where applications are kept ──
// Jobs are written in /admin → Jobs. A job is open while it is switched on and its closing
// date (if any) hasn't passed. JS twin: openJobs() in src/data/caseStudies.js.
const NOVA_JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance'];
const NOVA_JOB_WORKPLACES = ['On-site', 'Hybrid', 'Remote'];

/** The admin's private data folder (users, backups, applications). Never inside a web-served folder. */
function nova_data_dir(): string { return getenv('NOVA_ADMIN_DATA') ?: __DIR__ . '/data'; }

/** Every saved job (switched on or not), in the order set in the admin. */
function nova_load_jobs(string $root): array {
    $jobs = array_values(array_filter(nova_read_json("$root/content/jobs.json"), function ($j) { return isset($j['slug']); }));
    usort($jobs, function ($a, $b) { return (int)($a['order'] ?? 50) <=> (int)($b['order'] ?? 50); });
    return $jobs;
}

/** Jobs people can see and apply to: switched on, not past their closing date. */
function nova_open_jobs(string $root): array {
    $today = date('Y-m-d');
    return array_values(array_filter(nova_load_jobs($root), function ($j) use ($today) {
        return !empty($j['enabled']) && (($j['closes'] ?? '') === '' || $j['closes'] >= $today);
    }));
}

// ── News (content/news.json) ──
// Posts are written in /admin → News: company news, project highlights (linked to a case study)
// and events (start/end date, venue). A post is visible while it is published and its date has
// come. An event is "upcoming" until its end (or start) date has passed. JS twin: openNews() in
// src/data/caseStudies.js.
const NOVA_NEWS_TYPES = ['company' => 'Company news', 'project' => 'Project highlight', 'event' => 'Event', 'insight' => 'Insights'];

/** Every saved post (published or not), newest first. */
function nova_load_news(string $root): array {
    $posts = array_values(array_filter(nova_read_json("$root/content/news.json"), function ($p) { return isset($p['slug']); }));
    usort($posts, function ($a, $b) { return strcmp((string)($b['date'] ?? ''), (string)($a['date'] ?? '')); });
    return $posts;
}

/** Posts people can see: published, and dated today or earlier. */
function nova_open_news(string $root): array {
    $today = date('Y-m-d');
    return array_values(array_filter(nova_load_news($root), function ($p) use ($today) { return !empty($p['enabled']) && ($p['date'] ?? '9999') <= $today; }));
}

/** Whether an event post is still to come (or happening today). */
function nova_event_upcoming(array $p): bool {
    $end = (string)(($p['event']['end'] ?? '') ?: ($p['event']['start'] ?? ''));
    return ($p['type'] ?? '') === 'event' && $end !== '' && $end >= date('Y-m-d');
}

// ── Site text (Home, Work and Contact pages) ──
// defaults/home.json ships with the code (the content brief's copy); content/home.json
// holds what was saved in /admin → Site text. Saved values win, key by key and item by
// item, so a code update can add new text without touching edits. Keys of the earlier
// home page (hero, services, iei, …) may still be in content/home.json and are ignored.
// JS twin: mergeDeep() in src/data/caseStudies.js.
function nova_merge_deep($base, $over) {
    if (is_array($base) && is_array($over)) {
        foreach ($over as $k => $v) $base[$k] = array_key_exists($k, $base) ? nova_merge_deep($base[$k], $v) : $v;
        return $base;
    }
    return $over ?? $base;
}

function nova_load_site(string $root): array {
    return nova_merge_deep(nova_read_json("$root/defaults/home.json"), nova_read_json("$root/content/home.json"));
}

// ── Case studies: subsections of the Work page (categories) and sectors ──
// Categories (Logos & Branding, Booths & Stands, …) are edited in /admin → Work subsections and
// saved in content/categories.json (the whole list, in order); until the first save the list in
// defaults/categories.json is used. A case study can be in several (`categories` in work.json).
// Older case studies without that are sorted from their tag ("Pharma Congress · Exhibition Booth")
// or their earlier single `type`. Sectors stay fixed. JS twins: categoriesOf()/workKind() in src/data/caseStudies.js.
const NOVA_SECTORS = ['healthcare' => 'Healthcare & Pharma', 'fmcg' => 'FMCG & Retail', 'corporate' => 'Corporate & Government', 'education' => 'Education'];
const NOVA_MAX_CATEGORIES = 12;

/** The Work page's subsections, in order: [{slug, label, intro}]. */
function nova_load_categories(string $root): array {
    $saved = "$root/content/categories.json";
    $list = is_file($saved) ? nova_read_json($saved) : nova_read_json("$root/defaults/categories.json");
    return array_values(array_filter($list, function ($c) {
        return is_array($c) && preg_match('/^[a-z0-9-]{2,40}$/', (string)($c['slug'] ?? '')) && trim((string)($c['label'] ?? '')) !== '';
    }));
}

/** slug => label of the current subsections. */
function nova_category_labels(string $root): array {
    return array_column(nova_load_categories($root), 'label', 'slug');
}

/** The subsections sorted from an older case study's tag (only used when none are ticked). */
function nova_categories_from_tag(array $c): array {
    $tag = (string)($c['tag'] ?? '');
    $second = trim(explode('·', $tag, 2)[1] ?? '');
    if (isset($c['type']) && $c['type'] !== '') return [(string)$c['type']]; // earlier single "Type of work"
    if (preg_match('/booth|stand|pavilion/i', $second ?: $tag)) return ['stands'];
    if (preg_match('/conference|congress session|summit|launch|gala|event/i', $second)) return ['events'];
    if (preg_match('/activation|experience|awareness|campaign|roadshow|sampling|pop-?up/i', $second ?: $tag)) return ['activations'];
    return [];
}

/**
 * ['categories' => [slugs that exist, in the admin's order], 'type' => the first one or '', 'sector' => …].
 * $labels = nova_category_labels() (passed in by callers that loop, to read the file once).
 */
function nova_work_kind(array $c, ?array $labels = null): array {
    $labels = $labels ?? nova_category_labels(defined('ROOT') ? ROOT : __DIR__ . '/..');
    $mine = !empty($c['categories']) && is_array($c['categories']) ? $c['categories'] : nova_categories_from_tag($c);
    $cats = array_values(array_filter(array_keys($labels), function ($s) use ($mine) { return in_array($s, $mine, true); }));
    [$first] = array_pad(array_map('trim', explode('·', (string)($c['tag'] ?? ''), 2)), 1, '');
    $sector = (string)($c['sector'] ?? '');
    if (!isset(NOVA_SECTORS[$sector])) {
        $sector = preg_match('/pharma|health|medical|hospital/i', $first) ? 'healthcare'
            : (preg_match('/retail|fmcg|consumer|outdoor|beauty|food/i', $first) ? 'fmcg'
            : (preg_match('/public|government|ministry|corporate/i', $first) ? 'corporate'
            : (preg_match('/education|school|university/i', $first) ? 'education' : '')));
    }
    return ['categories' => $cats, 'type' => $cats[0] ?? '', 'sector' => $sector];
}

// ── Client logos ──
// Uploaded in /admin → Client logos as /uploads/logo-<10 hex>.png (+ .webp) and
// listed, in order, in content/logos.json. Entries whose file is gone (e.g. an
// old version restored from History) are skipped. JS twin: loadContent().
function nova_logo_id_ok(string $id): bool { return (bool)preg_match('/^logo-[a-f0-9]{10}$/', $id); }

/** [['id','name','w','h','webp'], …] for the logos that exist on disk. */
function nova_load_logos(string $root): array {
    $out = [];
    foreach (nova_read_json("$root/content/logos.json") as $l) {
        $id = (string)($l['id'] ?? '');
        if (!nova_logo_id_ok($id) || !is_file("$root/uploads/$id.png")) continue;
        $out[] = ['id' => $id, 'name' => (string)($l['name'] ?? ''), 'w' => (int)($l['w'] ?? 0), 'h' => (int)($l['h'] ?? 0), 'webp' => !empty($l['webp'])]
               + (is_string($l['caseStudy'] ?? null) && $l['caseStudy'] !== '' ? ['caseStudy' => $l['caseStudy']] : []);
    }
    return $out;
}

// ── Plugins ── (content/plugins.json, edited in /admin → Plugins & tracking)
// Only verification <meta> tags are rendered by the server (crawlers that verify a
// domain don't run JS); pixels and custom code are loaded in the browser after
// consent (src/lib/plugins.js).
/** Names allowed for verification meta tags: google-site-verification, facebook-domain-verification, p:domain_verify, msvalidate.01, … */
function nova_verification_name_ok(string $name): bool {
    return (bool)preg_match('/^[a-zA-Z0-9_.:-]{2,60}$/', $name) && (bool)preg_match('/(verification|verify|validate\.01)$/i', $name);
}
function nova_verification_content_ok(string $content): bool { return (bool)preg_match('~^[A-Za-z0-9_.:=+/-]{2,200}$~', $content); }
