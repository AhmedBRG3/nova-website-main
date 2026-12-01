<?php
// ─────────────────────────────────────────
//  Pages: the full pages of the site besides Home, Work, Contact and case studies.
//   • Built-in pages ship with the code (defaults/pages.json): the content brief's
//     About, Full Package and service pages (live by default), plus older section
//     pages (/philosophy, …) kept as hidden drafts. Their address is fixed;
//     "Use the PDF version" puts back the brief's text. Deleting one keeps a
//     { slug, deleted } marker in content/pages.json; "Deleted pages" restores it.
//   • Every page has a menu setting (top menu, footer or none) — except About,
//     which always has its own "About" tab. Any page can be
//     deleted (never while live content links to it); History keeps the version before.
//  A hidden page is a draft: no URL, no links, not in the sitemap. Each page has
//  a hero (subtitle, button) and a list of content blocks:
//    h2 / h3      plain text                  {type, text}
//    p            text with links             {type, text}
//    list / steps one item per line, links    {type, items}
//    faq          question + answer           {type, q, a}
//    cta          button text + link          {type, label, link}
//    image        photo + alt text            {type, image, widths, alt}
// ─────────────────────────────────────────
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

const BLOCK_TYPES = [
    'h2' => 'Heading', 'h3' => 'Subheading', 'p' => 'Paragraph', 'list' => 'Bullet list',
    'steps' => 'Numbered steps', 'faq' => 'FAQ', 'cta' => 'Button', 'image' => 'Photo',
];
const GENERIC_LABELS = ['read more', 'more', 'click here', 'learn more', 'read', 'details', 'see more', 'here', 'more info', 'continue'];
const MAX_BLOCKS = 40;
const THIN_WORDS = 300;
const MAX_TOP_TABS = 5; // page tabs besides the fixed About · Work tabs
// The fixed tabs have order numbers About 10, Work 30 (NAV_LINKS in src/data/index.js, seo.php);
// page tabs sort among them, e.g. Services 20 → About · Services · Work · Full Package (40).
const PAGE_LOGO_TITLE = 'Trusted by leading brands'; // default strip title; keep in sync with InfoPage.jsx
const MENU_PLACES = ['none' => 'No menu link', 'top' => 'Tab in the top menu', 'footer' => 'Link in the footer'];
// Fixed menu tabs (keep in sync with NAV_LINKS in src/data/index.js): the page whose
// sectionAnchor matches opens from that tab, so it needs no menu setting of its own.
const MENU_TABS = ['about' => 'About'];

/** Built-in pages of the earlier home page's sections (fixed address). */
function is_section_page(array $p): bool { return !empty($p['sectionAnchor']); }

/** About has the fixed "About" tab (top menu + footer), so it gets no menu setting. */
function owns_menu_tab(array $p): bool { return isset(MENU_TABS[$p['sectionAnchor'] ?? '']); }

/** Where a live page is linked from on the site, e.g. 'top menu tab “Branding”'. */
function page_entry_points(array $p): string {
    if (owns_menu_tab($p)) return '“' . MENU_TABS[$p['sectionAnchor']] . '” menu tab';
    $m = $p['menu'] ?? [];
    if (($m['place'] ?? 'none') === 'top') return 'top menu tab “' . ($m['label'] ?? '') . '”';
    if (($m['place'] ?? 'none') === 'footer') return 'footer link “' . ($m['label'] ?? '') . '”';
    return 'no menu link';
}

/** The content brief's pages: built-in pages that ship live (see "Use the PDF version"). */
function pdf_page_slugs(): array {
    return array_column(array_filter(nova_read_json(ROOT . '/defaults/pages.json'), function ($p) { return !empty($p['enabled']); }), 'slug');
}

/**
 * Admin only: put the content brief's text back on its pages and make them live, by
 * removing their saved versions so the shipped ones show through. A page's own client
 * logos are kept. The previous version stays in History.
 */
function reset_pdf_pages($baseVersion): ?string {
    if ($ve = version_error('pages.json', $baseVersion)) return $ve;
    $pdf = pdf_page_slugs();
    $out = [];
    foreach (read_content('pages.json') as $p) {
        if (!in_array($p['slug'] ?? '', $pdf, true)) { $out[] = $p; continue; }
        $keep = array_intersect_key($p, array_flip(['slug', 'logos', 'logoMode', 'clientNames', 'logoTitle', 'logoPlace']));
        if (!empty($keep['logos']) || !empty($keep['clientNames'])) $out[] = $keep;
    }
    write_content('pages.json', $out, 'PDF version put back on ' . count($pdf) . ' pages');
    audit('put the PDF version back on ' . count($pdf) . ' pages');
    return null;
}

function find_page(array $pages, string $slug): ?array {
    foreach ($pages as $p) if ($p['slug'] === $slug) return $p;
    return null;
}

/** The starter version of a built-in page, as shipped in defaults/pages.json. */
function starter_page(string $slug): ?array {
    return find_page(nova_read_json(ROOT . '/defaults/pages.json'), $slug);
}

/** Visible words on a page (links count as their text). */
function page_words(array $page): int {
    $parts = [(string)($page['hero']['sub'] ?? '')];
    foreach ($page['blocks'] ?? [] as $b) {
        switch ($b['type'] ?? '') {
            case 'list': case 'steps': $parts = array_merge($parts, $b['items'] ?? []); break;
            case 'faq': $parts[] = ($b['q'] ?? '') . ' ' . ($b['a'] ?? ''); break;
            case 'cta': case 'image': break;
            default: $parts[] = (string)($b['text'] ?? '');
        }
    }
    $w = preg_split('/\s+/u', trim(rt_strip(implode(' ', $parts))), -1, PREG_SPLIT_NO_EMPTY);
    return $w ? count($w) : 0;
}

/** Every address a page links to: links inside its text plus its button links. */
function page_hrefs(array $p): array {
    $texts = [(string)($p['hero']['sub'] ?? '')];
    $hrefs = [(string)($p['hero']['ctaLink'] ?? '')];
    foreach ($p['blocks'] ?? [] as $b) {
        switch ($b['type'] ?? '') {
            case 'list': case 'steps': $texts = array_merge($texts, $b['items'] ?? []); break;
            case 'faq': $texts[] = (string)($b['a'] ?? ''); break;
            case 'cta': $hrefs[] = (string)($b['link'] ?? ''); break;
            default: $texts[] = (string)($b['text'] ?? '');
        }
    }
    foreach ($texts as $t) foreach (rt_parse((string)$t) as $tok) if ($tok['type'] === 'link') $hrefs[] = $tok['href'];
    return array_values(array_filter($hrefs, 'strlen'));
}

/** Where other live content links to /$slug (so switching it off or deleting it would break those links). */
function links_to_page(string $slug, array $pages): array {
    $needle = '#\]\(/' . preg_quote($slug, '#') . '[)\#]#';
    $hits = [];
    // Only the text the site shows (older keys left in home.json are ignored).
    $site = array_intersect_key(nova_load_site(ROOT), ['home' => 1, 'workPage' => 1, 'contactPage' => 1, 'careersPage' => 1, 'newsPage' => 1]);
    if (preg_match($needle, json_encode($site, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Site text';
    foreach (read_content('work.json') as $c) if (preg_match($needle, json_encode($c, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Case study: ' . $c['project'];
    // News posts and jobs that are visible (drafts can be fixed before they go live).
    foreach (nova_open_news(ROOT) as $n) if (preg_match($needle, (string)($n['summary'] ?? '') . ' ' . (string)($n['body'] ?? ''))) $hits[] = 'News: ' . $n['title'];
    foreach (nova_open_jobs(ROOT) as $j) if (preg_match($needle, json_encode($j, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Job: ' . $j['title'];
    foreach ($pages as $p) {
        if ($p['slug'] === $slug || empty($p['enabled'])) continue;
        foreach (page_hrefs($p) as $h) {
            if (explode('#', $h)[0] === "/$slug") { $hits[] = 'Page: ' . $p['title']; break; }
        }
    }
    return $hits;
}

/** Validate one button link (same rules as links inside text). */
function link_errors(string $href, string $label, array $caseSlugs, array $liveSlugs): array {
    if ($href === '') return ["$label: add a link."];
    if (preg_match('/[\s()\[\]]/', $href)) return ["$label: the link can't contain spaces or brackets."];
    return rt_validate("[x]($href)", $label, 1, 1, $caseSlugs, $liveSlugs);
}

function is_generic_label(string $label): bool {
    return in_array(trim(preg_replace('/[^\p{L}\p{N} ]+/u', '', mb_strtolower($label))), GENERIC_LABELS, true);
}

function one_line($v): string { return str_replace("\n", ' ', clean_text($v)); }

/** Parse and validate the block editor's parallel arrays. Every block posts all five fields; only the ones its type uses count. */
function parse_blocks(array $in, array $caseSlugs, array $liveSlugs, array &$errors): array {
    $types = array_values((array)($in['block_type'] ?? []));
    $field = function (string $k, int $i) use ($in) { return array_values((array)($in[$k] ?? []))[$i] ?? ''; };
    $photos = page_photo_ids();
    $blocks = [];
    foreach ($types as $i => $type) {
        $type = (string)$type;
        $text = clean_text($field('block_text', $i));
        $answer = clean_text($field('block_answer', $i));
        $link = trim((string)$field('block_link', $i));
        $photo = trim((string)$field('block_photo', $i));
        $used = ['faq' => $text . $answer, 'cta' => $text . $link, 'image' => $text . $photo][$type] ?? $text;
        if ($used === '') continue; // empty blocks are dropped
        $n = count($blocks) + 1;
        if (!isset(BLOCK_TYPES[$type])) { $errors[] = "Block $n: unknown type."; continue; }
        $label = "Block $n (" . BLOCK_TYPES[$type] . ')';
        $noLinks = function (string $s, string $what) use (&$errors, $label) {
            if (strpos($s, '](') !== false) $errors[] = "$label: $what can't contain links.";
        };
        switch ($type) {
            case 'h2': case 'h3':
                $text = str_replace("\n", ' ', $text);
                if (len($text) < 3 || len($text) > 120) $errors[] = "$label: must be 3–120 characters.";
                $noLinks($text, 'headings');
                $blocks[] = ['type' => $type, 'text' => $text];
                break;
            case 'p':
                $errors = array_merge($errors, rt_validate($text, $label, 1, 1500, $caseSlugs, $liveSlugs));
                $blocks[] = ['type' => 'p', 'text' => $text];
                break;
            case 'list': case 'steps':
                $items = array_values(array_filter(array_map('trim', explode("\n", $text)), 'strlen'));
                if (count($items) > 15) $errors[] = "$label: at most 15 items (one per line).";
                foreach ($items as $j => $item) $errors = array_merge($errors, rt_validate($item, "$label item " . ($j + 1), 2, 250, $caseSlugs, $liveSlugs));
                $blocks[] = ['type' => $type, 'items' => $items];
                break;
            case 'faq':
                $q = str_replace("\n", ' ', $text);
                if (len($q) < 5 || len($q) > 150) $errors[] = "$label: the question must be 5–150 characters.";
                $noLinks($q, 'the question');
                $errors = array_merge($errors, rt_validate($answer, "$label answer", 10, 600, $caseSlugs, $liveSlugs));
                $blocks[] = ['type' => 'faq', 'q' => $q, 'a' => $answer];
                break;
            case 'cta':
                $btn = str_replace("\n", ' ', $text);
                if (len($btn) < 3 || len($btn) > 40) $errors[] = "$label: button text must be 3–40 characters.";
                elseif (is_generic_label($btn)) $errors[] = "$label: button text must say what happens (e.g. \"Talk to our team\"), not just \"$btn\".";
                $noLinks($btn, 'button text');
                $errors = array_merge($errors, link_errors($link, "$label link", $caseSlugs, $liveSlugs));
                $blocks[] = ['type' => 'cta', 'label' => $btn, 'link' => $link];
                break;
            case 'image':
                $alt = str_replace("\n", ' ', $text);
                if (!in_array($photo, $photos, true)) $errors[] = "$label: choose a photo.";
                if (len($alt) < 5 || len($alt) > 125) $errors[] = "$label: describe the photo in 5–125 characters (alt text for people who can't see it).";
                $noLinks($alt, 'alt text');
                $info = nova_photo(ROOT, $photo);
                $blocks[] = ['type' => 'image', 'image' => $photo, 'widths' => $info['widths'] ?? [], 'webp' => $info['webp'] ?? false, 'alt' => $alt];
                break;
        }
    }
    if (count($blocks) > MAX_BLOCKS) $errors[] = 'At most ' . MAX_BLOCKS . ' blocks per page.';
    return $blocks;
}

function save_page(array $in): array {
    $pages = load_pages();
    $slug = (string)($in['slug'] ?? '');
    $orig = find_page($pages, $slug);
    if (!$orig) return [['Unknown page.'], null];

    $enabled = !empty($in['enabled']);
    $page = $orig; // slug, section, sectionAnchor and custom are fixed
    foreach (['eyebrow', 'title', 'seoTitle', 'seoDescription'] as $k) $page[$k] = one_line($in[$k] ?? '');
    $page['enabled'] = $enabled;

    $errors = [];
    $caseSlugs = case_slugs();
    $liveSlugs = array_values(array_unique(array_merge(page_slugs(), $enabled ? [$slug] : [])));
    $page['blocks'] = parse_blocks($in, $caseSlugs, $liveSlugs, $errors);

    if (len($page['eyebrow']) > 40) $errors[] = 'Small label above the title: max 40 characters.';
    if (len($page['title']) < 3 || len($page['title']) > 120) $errors[] = 'Page title (H1) must be 3–120 characters.';

    // Hero: subtitle and one button (the background is always the animated 3D scene).
    $hero = [
        'sub' => clean_text($in['hero_sub'] ?? ''),
        'ctaLabel' => one_line($in['hero_cta_label'] ?? ''), 'ctaLink' => trim((string)($in['hero_cta_link'] ?? '')),
    ];
    $errors = array_merge($errors, rt_validate($hero['sub'], 'Hero subtitle', 0, 400, $caseSlugs, $liveSlugs));
    if ($hero['ctaLabel'] !== '' || $hero['ctaLink'] !== '') {
        if (len($hero['ctaLabel']) < 3 || len($hero['ctaLabel']) > 40) $errors[] = 'Hero button text must be 3–40 characters (or leave both button fields empty).';
        elseif (is_generic_label($hero['ctaLabel'])) $errors[] = 'Hero button text must say what happens (e.g. "Talk to our team").';
        $errors = array_merge($errors, link_errors($hero['ctaLink'], 'Hero button link', $caseSlugs, $liveSlugs));
    }
    $page['hero'] = $hero;

    // This page's own client strip (the home page strip is edited in Admin → Client logos):
    // uploaded logos, or client names picked from the case studies (each opens its case study).
    $page['logoMode'] = ($in['logo_mode'] ?? '') === 'names' ? 'names' : 'logos';
    if ($page['logoMode'] === 'names') {
        [$nameErrors, $page['clientNames']] = check_client_names($in);
        foreach ($nameErrors as $m) $errors[] = "Client names — $m";
        $page['logos'] = [];
    } else {
        [$logoErrors, $page['logos']] = check_logos($in, null);
        foreach ($logoErrors as $m) $errors[] = "Client logos — $m";
        $page['clientNames'] = [];
    }
    $page['logoTitle'] = one_line($in['logo_title'] ?? '');
    // Where the strip goes: under the hero, after one of the page's headings (after-N), or at the end.
    $place = (string)($in['logo_place'] ?? 'top');
    $headings = count(array_filter($page['blocks'], function ($b) { return ($b['type'] ?? '') === 'h2'; }));
    $page['logoPlace'] = $place === 'end' ? 'end' : (preg_match('/^after-([1-9][0-9]?)$/', $place, $m) && (int)$m[1] <= $headings ? $place : 'top');
    if (len($page['logoTitle']) > 60) $errors[] = 'Client logos — title above the logos: max 60 characters.';
    if (strpos($page['logoTitle'], '](') !== false) $errors[] = 'Client logos — title above the logos: links aren\'t allowed here.';

    if (!owns_menu_tab($page)) {
        $place = (string)($in['menu_place'] ?? 'none');
        if (!isset(MENU_PLACES[$place])) $place = 'none';
        $menu = ['place' => $place, 'label' => one_line($in['menu_label'] ?? ''), 'order' => max(0, min(99, (int)($in['menu_order'] ?? 50)))];
        if ($place !== 'none' && (len($menu['label']) < 2 || len($menu['label']) > 20)) $errors[] = 'Menu label must be 2–20 characters.';
        if ($enabled && $place === 'top') {
            $others = array_filter($pages, function ($p) use ($slug) {
                return $p['slug'] !== $slug && !empty($p['enabled']) && !owns_menu_tab($p) && ($p['menu']['place'] ?? '') === 'top';
            });
            if (count($others) >= MAX_TOP_TABS) $errors[] = 'The top menu already has ' . MAX_TOP_TABS . ' extra tabs (' . implode(', ', array_map(function ($p) { return $p['menu']['label']; }, $others)) . '). Move one to the footer first, or put this page in the footer.';
        }
        $page['menu'] = $menu;
    }

    $allSlugs = array_column($pages, 'slug');
    $page['related'] = array_slice(array_values(array_filter(array_unique(array_map('strval', (array)($in['related'] ?? []))),
        function ($s) use ($allSlugs, $slug) { return $s !== $slug && in_array($s, $allSlugs, true); })), 0, 6);

    // Drafts may be incomplete; a page can only go live once it is complete.
    if ($enabled) {
        if (len($page['seoTitle']) < 30 || len($page['seoTitle']) > 70) $errors[] = 'SEO title must be 30–70 characters to switch the page on.';
        if (len($page['seoDescription']) < 70 || len($page['seoDescription']) > 160) $errors[] = 'SEO description must be 70–160 characters to switch the page on.';
        if (count($page['blocks']) < 2) $errors[] = 'Add at least 2 blocks before switching the page on.';
    } else {
        if (len($page['seoTitle']) > 70) $errors[] = 'SEO title: max 70 characters.';
        if (len($page['seoDescription']) > 160) $errors[] = 'SEO description: max 160 characters.';
        if (!empty($orig['enabled']) && ($refs = links_to_page($slug, $pages))) {
            $errors[] = "Can't switch this page off: other live content links to /$slug (" . implode('; ', $refs) . '). Remove those links first.';
        }
    }

    if ($ve = version_error('pages.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) {
        foreach ($pages as $i => $p) if ($p['slug'] === $slug) $pages[$i] = $page;
        write_content('pages.json', keep_deleted_pages($pages),
            'Page “' . $page['title'] . '” (/' . $slug . ') saved as ' . ($enabled ? 'live' : 'a draft'));
        audit("saved page $slug" . ($enabled ? ' (live)' : ' (draft)'));
        cleanup_logo_files();
    }
    return [$errors, $page];
}

/** Add a new hidden page. Returns [errors, slug]. */
function create_page(array $in): array {
    $slug = strtolower(trim((string)($in['new_slug'] ?? ''), " /\t"));
    $title = one_line($in['new_title'] ?? '');
    $errors = [];
    if ($e = page_slug_error($slug)) $errors[] = $e;
    if (len($title) < 3 || len($title) > 120) $errors[] = 'Page title must be 3–120 characters.';
    if ($ve = version_error('pages.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) {
        $pages = load_pages();
        $pages[] = [
            'slug' => $slug, 'custom' => true, 'enabled' => false, 'eyebrow' => '', 'title' => $title,
            'seoTitle' => '', 'seoDescription' => '',
            'hero' => ['image' => '', 'widths' => [], 'sub' => '', 'ctaLabel' => 'Talk to our team', 'ctaLink' => '/#contact'],
            'menu' => ['place' => 'none', 'label' => '', 'order' => 50],
            'related' => [], 'blocks' => [],
        ];
        write_content('pages.json', keep_deleted_pages($pages), 'Page “' . $title . '” (/' . $slug . ') added');
        audit("created page $slug");
    }
    return [$errors, $slug];
}

/**
 * Pages deleted from the built-in set are kept as { slug, deleted: true } in content/pages.json, so
 * the shipped version doesn't come back. Page saves write the merged list; this puts those markers back.
 */
function keep_deleted_pages(array $pages): array {
    $have = array_column($pages, 'slug');
    foreach (read_content('pages.json') as $p) {
        if (!empty($p['deleted']) && isset($p['slug']) && !in_array($p['slug'], $have, true)) $pages[] = ['slug' => $p['slug'], 'deleted' => true];
    }
    return $pages;
}

/** Built-in pages that were deleted: [slug => title]. Restorable. */
function deleted_pages(): array {
    $out = [];
    foreach (read_content('pages.json') as $p) {
        if (empty($p['deleted']) || !isset($p['slug'])) continue;
        if ($d = starter_page($p['slug'])) $out[$p['slug']] = (string)($d['title'] ?? $p['slug']);
    }
    return $out;
}

/**
 * Delete a page. One added in the admin is removed; a built-in one is marked deleted (so the shipped
 * version stays away) and can be restored from Pages. Refused while live content links to it.
 * The previous version stays in History. Returns an error message or null.
 */
function delete_page(string $slug, $baseVersion): ?string {
    $pages = load_pages();
    $p = find_page($pages, $slug);
    if (!$p) return 'Unknown page.';
    if ($refs = links_to_page($slug, $pages)) return "Can't delete /$slug: other live content links to it (" . implode('; ', $refs) . '). Remove those links first.';
    if ($ve = version_error('pages.json', $baseVersion)) return $ve;
    $out = [];
    foreach (read_content('pages.json') as $q) {
        if (($q['slug'] ?? '') === $slug) continue;
        if (!empty($q['related'])) $q['related'] = array_values(array_diff($q['related'], [$slug]));
        $out[] = $q;
    }
    if (starter_page($slug)) $out[] = ['slug' => $slug, 'deleted' => true];
    $what = 'Page “' . ($p['title'] ?? $slug) . '” (/' . $slug . ') deleted';
    write_content('pages.json', $out, $what);
    audit("deleted page $slug");
    return null;
}

/** Bring back a deleted built-in page (its shipped text, hidden or live as shipped). Returns an error or null. */
function restore_deleted_page(string $slug, $baseVersion): ?string {
    $starter = starter_page($slug);
    if (!$starter || !isset(deleted_pages()[$slug])) return 'That page isn\'t in the deleted list.';
    if ($ve = version_error('pages.json', $baseVersion)) return $ve;
    $out = array_values(array_filter(read_content('pages.json'), function ($q) use ($slug) { return ($q['slug'] ?? '') !== $slug; }));
    write_content('pages.json', $out, 'Page “' . ($starter['title'] ?? $slug) . '” (/' . $slug . ') restored');
    audit("restored page $slug");
    return null;
}

function delete_button(string $slug): string {
    return '<form method="post" style="display:inline" onsubmit="return confirm(\'Delete /' . e($slug) . '? It disappears from the site. A page that came with the site can be brought back from “Deleted pages”, and History keeps the version before.\')">'
        . csrf_field() . version_field('pages.json') . '<input type="hidden" name="action" value="delete_page"><input type="hidden" name="slug" value="' . e($slug) . '">'
        . '<button class="small danger">Delete</button></form>';
}

function view_pages_list(bool $isAdmin, ?array $draft = null): string {
    $b = '<div class="card"><h2>Pages</h2><p class="hint">Full pages of the site. A hidden page has no address, no links and isn\'t in Google until you switch it on. '
       . 'Live pages appear where their menu setting says; About always has its own tab. Aim for at least ' . THIN_WORDS . ' words of original text.</p>'
       . ($isAdmin ? '<form method="post" class="add-page" onsubmit="return confirm(\'Replace the text of the ' . count(pdf_page_slugs()) . ' PDF pages with the PDF version and make them live? Their current text stays in History.\')">'
           . csrf_field() . version_field('pages.json') . '<input type="hidden" name="action" value="reset_pdf_pages">'
           . '<strong>Use the PDF version</strong> <span class="hint">Puts the content brief\'s text back on its ' . count(pdf_page_slugs()) . ' pages (About, Full Package and the service pages) and makes them live. '
           . 'Client logos on those pages are kept; the current text stays in History.</span> <button class="btn2 small">Use the PDF version</button></form>' : '')
       . '<form method="post" class="add-page">' . csrf_field() . version_field('pages.json') . '<input type="hidden" name="action" value="create_page">'
       . '<strong>Add a new page</strong><div class="add-grid"><label>Address<span class="slug-in">/<input type="text" name="new_slug" value="' . e($draft['new_slug'] ?? '') . '" placeholder="services/seo" required></span></label>'
       . '<label>Title (H1)<input type="text" name="new_title" value="' . e($draft['new_title'] ?? '') . '" required></label><button>Add page</button></div>'
       . '<div class="hint">Lowercase letters, numbers and dashes; one folder allowed (e.g. <code>pricing</code> or <code>services/seo</code>). The address can\'t be changed later.</div></form>'
       . '<table><tr><th>Page</th><th>Status</th><th>Words</th><th></th></tr>';
    foreach (load_pages() as $p) {
        $w = page_words($p);
        $b .= '<tr><td><strong>' . e($p['title']) . '</strong><br><span class="hint">/' . e($p['slug']) . ' · ' . e(page_entry_points($p)) . (!empty($p['custom']) ? ' · added in admin' : '') . '</span></td>'
            . '<td>' . (!empty($p['enabled']) ? '<span style="color:#1e7d3a">● Live</span>' : '<span class="hint">○ Hidden (draft)</span>') . '</td>'
            . '<td' . ($w < THIN_WORDS ? ' class="bad"' : '') . '>' . $w . '</td>'
            . '<td><a href="/admin/?view=page&slug=' . urlencode($p['slug']) . '">Edit</a>'
            . (!empty($p['enabled']) ? ' · <a href="/' . e($p['slug']) . '" target="_blank">View</a>' : '')
            . ' · ' . delete_button($p['slug']) . '</td></tr>';
    }
    $b .= '</table>';
    if ($gone = deleted_pages()) {
        $b .= '<h3>Deleted pages</h3><p class="hint">Pages that came with the site and were deleted. Restoring brings back the original text.</p><table>';
        foreach ($gone as $gs => $gt) {
            $b .= '<tr><td><strong>' . e($gt) . '</strong><br><span class="hint">/' . e($gs) . '</span></td><td><form method="post" style="margin:0">'
                . csrf_field() . version_field('pages.json') . '<input type="hidden" name="action" value="restore_page"><input type="hidden" name="slug" value="' . e($gs) . '">'
                . '<button class="btn2 small">Restore</button></form></td></tr>';
        }
        $b .= '</table>';
    }
    return $b . '</div><style>.add-page{background:#faf8f4;border:1px solid #e4dfd6;border-radius:8px;padding:12px;margin:12px 0}'
        . '.add-grid{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end}.add-grid label{margin:8px 0 0}'
        . '.slug-in{display:flex;align-items:center;gap:4px;font-weight:400}@media(max-width:640px){.add-grid{grid-template-columns:1fr}}</style>';
}

/** Editor fields for one block: [text, answer, link, photo]. */
function block_fields(array $b): array {
    switch ($b['type'] ?? 'p') {
        case 'list': case 'steps': return [implode("\n", $b['items'] ?? []), '', '', ''];
        case 'faq': return [(string)($b['q'] ?? ''), (string)($b['a'] ?? ''), '', ''];
        case 'cta': return [(string)($b['label'] ?? ''), '', (string)($b['link'] ?? ''), ''];
        case 'image': return [(string)($b['alt'] ?? ''), '', '', (string)($b['image'] ?? '')];
        default: return [(string)($b['text'] ?? ''), '', '', ''];
    }
}

/** "work-05" / "up-3fa9…  (uploaded)" — how a photo is named in the Photo block menu. */
function photo_label(string $id): string { return nova_photo_dir($id) === 'uploads' ? "$id (uploaded)" : $id; }

function block_html(array $b): string {
    $type = isset(BLOCK_TYPES[$b['type'] ?? '']) ? $b['type'] : 'p';
    [$text, $answer, $link, $photo] = block_fields($b);
    $opts = '';
    foreach (BLOCK_TYPES as $k => $label) $opts .= '<option value="' . $k . '"' . ($k === $type ? ' selected' : '') . '>' . $label . '</option>';
    $photoOpts = '<option value="">— choose a photo —</option>';
    foreach (page_photo_ids() as $id) $photoOpts .= '<option value="' . e($id) . '"' . ($id === $photo ? ' selected' : '') . '>' . e(photo_label($id)) . '</option>';
    return '<div class="block" data-block data-type="' . e($type) . '">'
        . '<div class="block-bar"><select name="block_type[]" data-block-type aria-label="Block type">' . $opts . '</select>'
        . '<span class="block-btns"><button type="button" class="btn2 small" data-move="-1" aria-label="Move up">↑</button>'
        . '<button type="button" class="btn2 small" data-move="1" aria-label="Move down">↓</button>'
        . '<button type="button" class="btn2 small" data-remove aria-label="Delete block">✕</button></span></div>'
        . '<label class="block-label"><span data-label>Text</span></label>'
        . '<div class="rt-tools x-links"><button type="button" class="btn2 small" data-insert-link>🔗 Insert link</button>'
        . '<span class="hint" data-hint></span></div>'
        . '<textarea name="block_text[]" data-rich>' . e($text) . '</textarea><div class="rt-preview" aria-live="polite"></div>'
        // Extra fields: always posted (keeps the arrays aligned), shown only for the type that uses them.
        . '<div class="x x-faq"><label>Answer</label><div class="rt-tools"><button type="button" class="btn2 small" data-insert-link>🔗 Insert link</button></div>'
        . '<textarea name="block_answer[]" data-rich data-min="10" data-max="600">' . e($answer) . '</textarea><div class="rt-preview" aria-live="polite"></div></div>'
        . '<div class="x x-cta"><label>Button link</label><input type="text" name="block_link[]" value="' . e($link) . '" placeholder="/#contact · /services/brand-identity · https://…"></div>'
        . '<div class="x x-image"><label>Photo</label><div class="img-pick"><select name="block_photo[]" data-photo aria-label="Photo">' . $photoOpts . '</select>'
        . '<img data-thumb alt="" ' . ($photo !== '' && nova_photo_dir($photo) ? 'src="' . e(nova_photo_url($photo, 420)) . '"' : 'hidden') . '>'
        . '<label class="btn2 small up-btn">⬆ Upload<input type="file" accept="image/jpeg,image/png,image/webp" data-block-upload class="vh"></label></div>'
        . '<div class="hint" data-block-status role="status">Or upload one: JPG, PNG or WebP, at least 800×450 px.</div></div>'
        . '</div>';
}

/** Small picture of a /work photo for the admin preview. */
function admin_img(string $id, string $alt, string $style = ''): string {
    return nova_photo_dir($id) ? '<img src="' . e(nova_photo_url($id, 420)) . '" alt="' . e($alt) . '" style="max-width:100%;border-radius:6px;' . $style . '">' : '';
}

function render_page_preview(array $p): string {
    $hero = $p['hero'] ?? [];
    $bg = 'background:radial-gradient(circle at 70% 45%,rgba(236,32,39,.35),transparent 45%),#0B0906';
    $h = '<div style="' . $bg . ';color:#F3EAD3;border-radius:8px;padding:34px 22px;text-align:center;margin-bottom:16px">'
       . '<p class="hint" style="margin:0 0 8px;color:#e8c98a">Background: the animated 3D scene from the home page</p>'
       . '<p style="margin:0;font-size:11px;letter-spacing:.25em;text-transform:uppercase;color:#ff6b4a">' . e($p['eyebrow'] ?? '') . '</p>'
       . '<h1 style="margin:.3em 0 .4em;font-family:Georgia,serif;font-weight:400">' . e($p['title'] ?? '') . '</h1>'
       . (!empty($hero['sub']) ? '<p style="opacity:.8;max-width:560px;margin:0 auto">' . rt_to_html($hero['sub']) . '</p>' : '')
       . (!empty($hero['ctaLabel']) ? '<p><span style="display:inline-block;background:#EC2027;border-radius:30px;padding:8px 20px">' . e($hero['ctaLabel']) . '</span></p>' : '')
       . '</div>';
    // This page's logo strip, where it will appear (light logos on the dark strip, like the site).
    $strip = '';
    $names = array_values(array_filter(array_map(function ($slug) { return logo_cases()[$slug]['client'] ?? null; }, ($p['logoMode'] ?? '') === 'names' ? (array)($p['clientNames'] ?? []) : [])));
    if ($names) {
        $strip = '<div style="background:#0A0806;border-radius:8px;padding:14px 16px;margin:16px 0;text-align:center">'
            . '<p style="margin:0 0 10px;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#b8ac8c">' . e(($p['logoTitle'] ?? '') ?: PAGE_LOGO_TITLE) . '</p>'
            . '<p style="margin:0;font-family:Georgia,serif;font-style:italic;font-size:20px;color:#cfc3a5">' . e(implode('  ◆  ', $names)) . '</p></div>';
    } elseif (($p['logoMode'] ?? '') !== 'names' && !empty($p['logos'])) {
        $strip = '<div style="background:#0A0806;border-radius:8px;padding:14px 16px;margin:16px 0;text-align:center">'
            . '<p style="margin:0 0 10px;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#b8ac8c">' . e(($p['logoTitle'] ?? '') ?: PAGE_LOGO_TITLE) . '</p>'
            . '<div style="display:flex;flex-wrap:wrap;gap:14px 28px;justify-content:center;align-items:center">';
        foreach ($p['logos'] as $l) $strip .= '<img src="/uploads/' . e($l['id']) . '.png" alt="' . e($l['name']) . '" style="height:26px;max-width:120px;object-fit:contain;filter:brightness(0) invert(.88) sepia(.3)">';
        $strip .= '</div></div>';
    }
    $place = (string)($p['logoPlace'] ?? 'top');
    $after = preg_match('/^after-(\d+)$/', $place, $pm) ? (int)$pm[1] : 0; // after the Nth heading's section
    if ($place === 'top' || ($after === 0 && $place !== 'end')) $h .= $strip;
    $nh = 0;
    foreach ($p['blocks'] ?? [] as $bl) {
        if ($bl['type'] === 'h2') { if ($after && $nh === $after) $h .= $strip; $nh++; }
        switch ($bl['type']) {
            case 'h2': case 'h3': $h .= '<' . $bl['type'] . '>' . e($bl['text']) . '</' . $bl['type'] . '>'; break;
            case 'list': case 'steps':
                $tag = $bl['type'] === 'list' ? 'ul' : 'ol';
                $h .= "<$tag>" . implode('', array_map(function ($i) { return '<li>' . rt_to_html($i) . '</li>'; }, $bl['items'] ?? [])) . "</$tag>";
                break;
            case 'faq': $h .= '<details open><summary><strong>' . e($bl['q']) . '</strong></summary><p>' . rt_to_html((string)$bl['a']) . '</p></details>'; break;
            case 'cta': $h .= '<p><span class="btn">' . e($bl['label']) . '</span> <span class="hint">→ ' . e($bl['link']) . '</span></p>'; break;
            case 'image': $h .= '<p>' . admin_img((string)$bl['image'], (string)$bl['alt'], 'max-height:220px') . '<br><span class="hint">' . e($bl['alt']) . '</span></p>'; break;
            default: $h .= '<p>' . rt_to_html((string)($bl['text'] ?? '')) . '</p>';
        }
    }
    return $h . (($place === 'end' || ($after && $nh <= $after)) ? $strip : '');
}

function view_page_edit(string $slug, ?array $draft, bool $isAdmin, bool $starter = false): string {
    $pages = load_pages();
    $saved = find_page($pages, $slug);
    if (!$saved) return '<div class="err">Page not found.</div>';
    $start = starter_page($slug);
    $p = $draft ?? $saved;
    if ($starter && !$draft && $start) $p = array_merge($saved, $start, ['enabled' => !empty($saved['enabled'])]);
    $hero = $p['hero'] ?? [];
    $menu = $p['menu'] ?? ['place' => 'none', 'label' => '', 'order' => 50];
    $w = page_words($p);

    $b = '<div class="card"><p><a href="/admin/?view=pages">← All pages</a></p><h2>Edit: ' . e($saved['title']) . ' <span class="hint">/' . e($slug) . '</span></h2>';
    if ($starter && !$draft && $start) {
        $b .= '<div class="ok">Starter text loaded into the form below. <strong>Nothing is saved yet</strong> — check it, then press Save. '
            . '<a href="/admin/?view=page&slug=' . urlencode($slug) . '">Cancel</a></div>';
    }
    $b .= '<form method="post" id="page-form">' . csrf_field() . version_field('pages.json')
       . '<input type="hidden" name="action" value="save_page"><input type="hidden" name="slug" value="' . e($slug) . '">'
       . '<label style="display:flex;gap:8px;align-items:center;font-size:16px"><input type="checkbox" name="enabled" value="1" style="width:auto"' . (!empty($p['enabled']) ? ' checked' : '') . '> '
       . 'Page is live (publishes /' . e($slug) . ' and links it from the ' . e(page_entry_points($p)) . ')</label>'
       . '<div class="hint">' . $w . ' words' . ($w < THIN_WORDS ? ' — <span class="bad">pages under ' . THIN_WORDS . ' words of original text may rank poorly.</span>' : '') . '</div>'
       . ($start ? '<p class="hint">Want the original text back? <a href="/admin/?view=page&slug=' . urlencode($slug) . '&starter=1">Load starter text</a> (you can review it before saving).</p>' : '')

       . '<fieldset><legend>Hero (top of the page)</legend>'
       . plain_field('eyebrow', 'Small label above the title', (string)($p['eyebrow'] ?? ''), 0, 40)
       . plain_field('title', 'Page title (H1, the big headline)', (string)($p['title'] ?? ''), 3, 120)
       . rich_field('hero_sub', 'Text under the headline', (string)($hero['sub'] ?? ''), 0, 400)
       . '<div class="two">' . plain_field('hero_cta_label', 'Button text', (string)($hero['ctaLabel'] ?? ''), 0, 40, 'e.g. "Talk to our team". Leave both empty for no button.')
       . '<div><label>Button link</label><input type="text" name="hero_cta_link" value="' . e($hero['ctaLink'] ?? '') . '" placeholder="/#contact"></div></div>'
       . '<p class="hint">Background: the animated 3D scene from the home page.</p></fieldset>';

    // This page's own logo strip. Each page has its own list; the home page's is in Admin → Client logos.
    $place = (string)($p['logoPlace'] ?? 'top');
    $heads = []; foreach ($p['blocks'] ?? [] as $bl) if (($bl['type'] ?? '') === 'h2') $heads[] = (string)$bl['text'];
    $mode = ($p['logoMode'] ?? '') === 'names' ? 'names' : 'logos';
    $b .= '<fieldset id="client-logos"><legend>Clients strip on this page</legend>'
        . '<p class="hint" style="margin-top:4px">A scrolling strip of clients for this page only — every page can show different ones. '
        . 'Nothing chosen = no strip. (The home page strip is edited in <a href="/admin/?view=logos">Client logos</a>.)</p>'
        . '<div class="radio-row" role="radiogroup" aria-label="The strip shows">'
        . '<label><input type="radio" name="logo_mode" value="names"' . ($mode === 'names' ? ' checked' : '') . ' data-strip-mode> Client names <span class="hint">(picked from the case studies; each opens its case study)</span></label>'
        . '<label><input type="radio" name="logo_mode" value="logos"' . ($mode === 'logos' ? ' checked' : '') . ' data-strip-mode> Uploaded logos</label></div>'
        . '<div class="two">' . plain_field('logo_title', 'Title above the strip', (string)($p['logoTitle'] ?? ''), 0, 60, 'Empty = “' . PAGE_LOGO_TITLE . '”.')
        . '<div><label for="logo-place">Where on the page</label><select id="logo-place" name="logo_place">'
        . '<option value="top"' . ($place === 'top' ? ' selected' : '') . '>Under the hero</option>'
        . implode('', array_map(function ($h, $i) use ($place) { return '<option value="after-' . ($i + 1) . '"' . ($place === 'after-' . ($i + 1) ? ' selected' : '') . '>After the section “' . e($h) . '”</option>'; }, $heads, array_keys($heads)))
        . '<option value="end"' . ($place === 'end' ? ' selected' : '') . '>Before the closing call to action at the end</option></select></div></div>'
        . '<div data-strip-part="names"' . ($mode === 'names' ? '' : ' hidden') . '>' . client_names_manager((array)($p['clientNames'] ?? [])) . '</div>'
        . '<div data-strip-part="logos"' . ($mode === 'logos' ? '' : ' hidden') . '>' . logo_manager((array)($p['logos'] ?? [])) . '</div>'
        . '<style>.radio-row{display:flex;flex-wrap:wrap;gap:8px 24px;margin:12px 0 4px}.radio-row label{margin:0;font-weight:400;display:flex;gap:6px;align-items:center}</style>'
        . '<script>(function(){var f=document.getElementById("client-logos");if(!f)return;function show(){var m=(f.querySelector("[data-strip-mode]:checked")||{}).value;'
        . 'f.querySelectorAll("[data-strip-part]").forEach(function(d){d.hidden=d.getAttribute("data-strip-part")!==m})}f.addEventListener("change",function(e){if(e.target.matches("[data-strip-mode]"))show()})})();</script>'
        . '</fieldset>';

    $b .= '<fieldset><legend>Where it appears</legend>';
    if (owns_menu_tab($saved)) {
        $b .= '<p class="hint" style="margin-top:14px"><strong>Menu:</strong> while this page is live, the existing “' . e(MENU_TABS[$saved['sectionAnchor']])
            . '” tab in the top menu and footer opens it, so it needs no extra menu link.</p>';
    } else {
        $b .= '<div class="three"><div><label>Menu link</label><select name="menu_place">';
        foreach (MENU_PLACES as $k => $label) $b .= '<option value="' . $k . '"' . (($menu['place'] ?? 'none') === $k ? ' selected' : '') . '>' . e($label) . '</option>';
        $b .= '</select></div>' . '<div>' . plain_field('menu_label', 'Menu label', (string)($menu['label'] ?? ''), 2, 20) . '</div>'
            . '<div><label>Order</label><input type="number" name="menu_order" min="0" max="99" value="' . (int)($menu['order'] ?? 50) . '"></div></div>'
            . '<div class="hint">Short labels work best (e.g. "Branding"). Up to ' . MAX_TOP_TABS . ' page tabs fit in the top menu. Lower numbers come first: About is 10 and Work is 30, so 20 sits between them and 40 after Work.</div>';
    }
    $b .= '<label>Related pages (shown at the bottom; only live ones appear)</label><div class="rel">';
    $rel = $p['related'] ?? [];
    foreach ($pages as $o) {
        if ($o['slug'] === $slug) continue;
        $b .= '<label><input type="checkbox" name="related[]" value="' . e($o['slug']) . '"' . (in_array($o['slug'], $rel, true) ? ' checked' : '') . '> '
            . e($o['title']) . ' <span class="hint">/' . e($o['slug']) . (empty($o['enabled']) ? ' · hidden' : '') . '</span></label>';
    }
    $b .= '</div></fieldset>'

       . '<fieldset><legend>SEO</legend>'
       . plain_field('seoTitle', 'SEO title', (string)($p['seoTitle'] ?? ''), 30, 70)
       . plain_field('seoDescription', 'SEO description', (string)($p['seoDescription'] ?? ''), 70, 160, 'Plain text, no links.', 3)
       . '</fieldset>'

       . '<h3 style="margin-top:28px">Page content</h3><p class="hint">Each Heading starts a new section on the page. Lists and steps: one item per line — text before a colon (e.g. "Brief: …") shows in bold. '
       . 'Links may point to case studies (<code>/work/…</code>), home sections (<code>/#contact</code>) or pages that are live.</p>'
       . '<div id="blocks" data-max-bytes="' . upload_limit_bytes() . '">';
    foreach ($p['blocks'] ?? [] as $bl) $b .= block_html($bl);
    $b .= '</div><p class="add-blocks">Add: ';
    foreach (BLOCK_TYPES as $k => $label) $b .= '<button type="button" class="btn2 small" data-add="' . $k . '">+ ' . $label . '</button> ';
    $b .= '</p><template id="block-template">' . block_html(['type' => 'p']) . '</template>'
        . '<p class="sticky-save"><button>Save</button> <span class="hint">Saving with “Page is live” unticked keeps it as a hidden draft.</span></p></form>'
        . '<p>' . delete_button($slug) . '</p>'
        . '<h3>Preview (last saved version)</h3><div class="card" style="background:#faf8f4">' . render_page_preview($saved) . '</div></div>';
    $b .= <<<'HTML'
<style>
.block{border:1px solid #e4dfd6;border-radius:8px;padding:10px 12px;margin:12px 0;background:#fdfcfa}
.block-bar{display:flex;justify-content:space-between;gap:8px;align-items:center}
.block-bar select{width:auto}.block-label{margin-top:8px}
.block .x{display:none}
.block[data-type=faq] .x-faq,.block[data-type=cta] .x-cta,.block[data-type=image] .x-image{display:block}
.block[data-type=h2] textarea[data-rich],.block[data-type=h3] textarea[data-rich],.block[data-type=faq] textarea[name^=block_text],
.block[data-type=cta] textarea[name^=block_text],.block[data-type=image] textarea[name^=block_text]{min-height:0;height:46px}
.block[data-type=h2] .x-links button,.block[data-type=h3] .x-links button,.block[data-type=faq] .x-links button,
.block[data-type=cta] .x-links button,.block[data-type=image] .x-links button{display:none}
.img-pick{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.img-pick select{width:auto;max-width:100%}.img-pick img{height:64px;border-radius:4px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.three{display:grid;grid-template-columns:1fr 1fr 100px;gap:12px}
.rel{max-height:220px;overflow:auto;border:1px solid #e4dfd6;border-radius:6px;padding:4px 10px}.rel label{font-weight:400;margin:6px 0}.rel input{width:auto}
@media(max-width:640px){.two,.three{grid-template-columns:1fr}}
</style>
<script>
(function(){
  var box=document.getElementById('blocks'),tpl=document.getElementById('block-template');
  var hints={h2:'Section heading (H2) — starts a new section. Plain text.',h3:'Smaller heading (H3). Plain text.',p:'Paragraph. Links allowed.',
    list:'One bullet per line. Links allowed.',steps:'One step per line, e.g. "Brief: the goal, the date…". Links allowed.',
    faq:'The question (plain text). Write the answer below.',cta:'Button text, e.g. "Talk to our team".',image:'Describe the photo for people who can\'t see it.'};
  var labels={h2:'Heading',h3:'Subheading',p:'Text',list:'Bullets',steps:'Steps',faq:'Question',cta:'Button text',image:'Alt text'};
  var limits={h2:[3,120],h3:[3,120],p:[1,1500],list:[0,0],steps:[0,0],faq:[5,150],cta:[3,40],image:[5,125]};
  function setType(block,type){
    block.dataset.type=type;
    var ta=block.querySelector('textarea[name^=block_text]');
    block.querySelector('[data-hint]').textContent=hints[type];
    block.querySelector('[data-label]').textContent=labels[type];
    if(limits[type][1]){ta.dataset.min=limits[type][0];ta.dataset.max=limits[type][1];}
    else{delete ta.dataset.min;delete ta.dataset.max;if(ta._count)ta._count.textContent='';}
    window.novaInitFields(block);window.novaRefreshField(ta);
  }
  box.querySelectorAll('[data-block]').forEach(function(b){setType(b,b.dataset.type)});
  box.addEventListener('change',function(e){
    if(e.target.matches('[data-block-type]'))setType(e.target.closest('[data-block]'),e.target.value);
    if(e.target.matches('[data-photo]')){var img=e.target.parentNode.querySelector('[data-thumb]');
      if(e.target.value){img.src='/'+(e.target.value.indexOf('up-')===0?'uploads':'work')+'/'+e.target.value+'-420.jpg';img.hidden=false;}else img.hidden=true;}
  });
  box.addEventListener('click',function(e){
    var b=e.target.closest('[data-block]');if(!b)return;
    if(e.target.matches('[data-remove]')){var empty=[].every.call(b.querySelectorAll('textarea,input,select:not([data-block-type])'),function(f){return f.value.trim()===''});
      if(empty||confirm('Delete this block?'))b.remove();}
    var m=e.target.getAttribute('data-move');
    if(m==='-1'&&b.previousElementSibling)box.insertBefore(b,b.previousElementSibling);
    if(m==='1'&&b.nextElementSibling)box.insertBefore(b.nextElementSibling,b);
  });
  document.querySelectorAll('[data-add]').forEach(function(btn){btn.addEventListener('click',function(){
    var b=tpl.content.firstElementChild.cloneNode(true);box.appendChild(b);
    b.querySelector('select').value=btn.dataset.add;setType(b,btn.dataset.add);b.querySelector('textarea').focus();
  })});

  // ── Photo block uploads (≥800×450): the new photo is offered in every Photo block's menu ──
  var maxBytes=+box.dataset.maxBytes||2097152;
  function say(el,msg,bad){el.textContent=msg;el.classList.toggle('bad',!!bad)}
  function offer(j){
    [].slice.call(document.querySelectorAll('select[data-photo]')).concat([].slice.call(tpl.content.querySelectorAll('select[data-photo]')))
      .forEach(function(s){s.add(new Option(j.id+' (uploaded)',j.id),1)});
  }
  box.addEventListener('change',function(e){
    if(!e.target.matches('[data-block-upload]'))return;
    var inp=e.target,f=inp.files[0],block=inp.closest('[data-block]'),bst=block.querySelector('[data-block-status]');if(!f)return;
    inp.disabled=true;say(bst,'Preparing and uploading the photo…');
    window.novaUpload(f,{kind:'photo',minW:800,minH:450,maxBytes:maxBytes}).then(function(j){
      if(j.error){say(bst,j.error,true);return;}
      offer(j);
      var sel=block.querySelector('select[data-photo]');sel.value=j.id;sel.dispatchEvent(new Event('change',{bubbles:true}));
      say(bst,'Uploaded and chosen for this block. Write the alt text above, then press Save.');
      block.querySelector('textarea[name^=block_text]').focus();
    }).then(function(){inp.value='';inp.disabled=false});
  });
})();
</script>
HTML;
    return $b;
}
