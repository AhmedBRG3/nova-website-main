<?php
// ─────────────────────────────────────────
//  Content readers shared by the admin, ../seo.php and ../sitemap.php.
//  Section pages: defaults/pages.json ships with the code; content/pages.json
//  is written by the admin's first save. Merged by slug — the live entry wins
//  field by field, and pages that only exist in the defaults are kept, so a
//  code update can add a page without touching live content.
//  The JS twin is mergePages() in src/data/caseStudies.js.
// ─────────────────────────────────────────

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

// ── Case studies: what kind of work and which sector (Work page filters) ──
// Set in /admin → Case studies; older entries without them are sorted from their tag
// ("Pharma Congress · Exhibition Booth"). JS twin: workKind() in src/data/caseStudies.js.
const NOVA_WORK_TYPES = ['activations' => 'Activations', 'events' => 'Events & Conferences', 'stands' => 'Exhibition Stands'];
const NOVA_SECTORS = ['healthcare' => 'Healthcare & Pharma', 'fmcg' => 'FMCG & Retail', 'corporate' => 'Corporate & Government', 'education' => 'Education'];

/** ['type' => activations|events|stands|'', 'sector' => healthcare|fmcg|corporate|education|''] */
function nova_work_kind(array $c): array {
    $tag = (string)($c['tag'] ?? '');
    [$first, $second] = array_pad(array_map('trim', explode('·', $tag, 2)), 2, '');
    $type = (string)($c['type'] ?? '');
    if (!isset(NOVA_WORK_TYPES[$type])) {
        $type = preg_match('/booth|stand|pavilion/i', $second ?: $tag) ? 'stands'
            : (preg_match('/conference|congress session|summit|launch|gala|event/i', $second) ? 'events'
            : (preg_match('/activation|experience|awareness|campaign|roadshow|sampling|pop-?up/i', $second ?: $tag) ? 'activations' : ''));
    }
    $sector = (string)($c['sector'] ?? '');
    if (!isset(NOVA_SECTORS[$sector])) {
        $sector = preg_match('/pharma|health|medical|hospital/i', $first) ? 'healthcare'
            : (preg_match('/retail|fmcg|consumer|outdoor|beauty|food/i', $first) ? 'fmcg'
            : (preg_match('/public|government|ministry|corporate/i', $first) ? 'corporate'
            : (preg_match('/education|school|university/i', $first) ? 'education' : '')));
    }
    return ['type' => $type, 'sector' => $sector];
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
        $out[] = ['id' => $id, 'name' => (string)($l['name'] ?? ''), 'w' => (int)($l['w'] ?? 0), 'h' => (int)($l['h'] ?? 0), 'webp' => !empty($l['webp'])];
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
