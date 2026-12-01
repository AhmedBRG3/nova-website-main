<?php
// Work subsections (/content/categories.json): the tabs of the Work page — Logos & Branding,
// Booths & Stands, Digital Marketing, … Add, rename, reorder and remove them; each has a short
// intro shown under its tab. Case studies are ticked into subsections in /admin → Case studies.
// The address part (?category=…) is made from the first name and kept when it is renamed, so
// shared links and the service pages' "Stands we've built" lists keep working.
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

/** "Booths & Stands" → "booths-stands" (made unique against $taken). */
function category_slug(string $label, array $taken): string {
    $base = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $label) ?: $label)), '-');
    $base = substr($base !== '' ? $base : 'section', 0, 36);
    if (strlen($base) < 2) $base .= '-x';
    $slug = $base; $n = 2;
    while (in_array($slug, $taken, true)) $slug = $base . '-' . $n++;
    return $slug;
}

/** How many case studies are in each subsection (ticked, or sorted from their tag). */
function category_counts(array $labels): array {
    $n = array_fill_keys(array_keys($labels), 0);
    foreach (read_content('work.json') as $c) foreach (nova_work_kind($c, $labels)['categories'] as $s) $n[$s]++;
    return $n;
}

/** Service pages that list a subsection's projects ("Stands we've built"), by slug. */
function category_pages(): array {
    $out = [];
    foreach (load_pages() as $p) if (!empty($p['work']['type'])) $out[$p['work']['type']][] = $p['title'];
    return $out;
}

function save_categories(array $in): array {
    $old = nova_load_categories(ROOT);
    $oldSlugs = array_column($old, 'slug');
    $rows = [];
    $errors = [];
    $slugs = (array)($in['cat_slug'] ?? []);
    foreach ((array)($in['cat_label'] ?? []) as $i => $label) {
        $label = str_replace("\n", ' ', clean_text($label));
        $intro = str_replace("\n", ' ', clean_text($in['cat_intro'][$i] ?? ''));
        $slug = (string)($slugs[$i] ?? '');
        if (!empty($in['cat_remove'][$i]) || ($label === '' && $intro === '' && $slug === '')) continue; // removed, or the empty "add" row
        if ($slug !== '' && !in_array($slug, $oldSlugs, true)) $slug = ''; // only existing addresses are kept
        $n = count($rows) + 1;
        if (len($label) < 2 || len($label) > 40) $errors[] = "Subsection $n: the name must be 2–40 characters.";
        if (len($intro) > 220) $errors[] = "Subsection $n (" . $label . '): the intro is at most 220 characters.';
        if (strpos($label . $intro, '](') !== false) $errors[] = "Subsection $n: links aren't allowed here.";
        foreach ($rows as $r) if (mb_strtolower($r['label']) === mb_strtolower($label)) $errors[] = "Two subsections are called “{$label}”.";
        $rows[] = ['slug' => $slug, 'label' => $label, 'intro' => $intro, 'order' => (int)($in['cat_order'][$i] ?? ($n * 10))];
    }
    usort($rows, function ($a, $b) { return $a['order'] <=> $b['order']; });
    $taken = array_filter(array_column($rows, 'slug'));
    foreach ($rows as &$r) {
        if ($r['slug'] === '') { $r['slug'] = category_slug($r['label'], array_merge($taken, $oldSlugs)); $taken[] = $r['slug']; }
        unset($r['order']);
    }
    unset($r);
    if (!$rows) $errors[] = 'Keep at least one subsection.';
    if (count($rows) > NOVA_MAX_CATEGORIES) $errors[] = 'At most ' . NOVA_MAX_CATEGORIES . ' subsections (more tabs get hard to use).';
    if ($ve = version_error('categories.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) {
        $removed = array_diff($oldSlugs, array_column($rows, 'slug'));
        $added = array_diff(array_column($rows, 'slug'), $oldSlugs);
        $what = 'Work subsections saved (' . implode(', ', array_column($rows, 'label')) . ')'
              . ($added ? '; added ' . implode(', ', $added) : '') . ($removed ? '; removed ' . implode(', ', $removed) : '');
        // First save: keep the shipped list as the version to go back to (History → Restore).
        if (!is_file(ROOT . '/content/categories.json')) write_content('categories.json', $old);
        write_content('categories.json', $rows, $what);
        audit('saved work subsections' . ($added ? ' +' . implode(',', $added) : '') . ($removed ? ' -' . implode(',', $removed) : ''));
    }
    return [$errors, $rows];
}

function category_row(array $c, int $i, int $count, array $pages): string {
    $isNew = ($c['slug'] ?? '') === '';
    return '<tr' . ($isNew ? ' class="cat-new"' : '') . '><td style="width:70px"><input type="number" name="cat_order[' . $i . ']" value="' . (($i + 1) * 10) . '" min="0" max="999" aria-label="Order"></td>'
        . '<td><input type="hidden" name="cat_slug[' . $i . ']" value="' . e($c['slug'] ?? '') . '">'
        . '<input type="text" name="cat_label[' . $i . ']" value="' . e($c['label'] ?? '') . '" placeholder="' . ($isNew ? 'New subsection, e.g. Packaging Design' : '') . '" aria-label="Name" maxlength="40">'
        . '<textarea name="cat_intro[' . $i . ']" rows="2" style="min-height:0;margin-top:6px" placeholder="One sentence shown under the tab (optional)" aria-label="Intro" maxlength="220">' . e($c['intro'] ?? '') . '</textarea>'
        . (!$isNew ? '<div class="hint">/work?category=' . e($c['slug']) . ($pages ? ' · listed on: ' . e(implode(', ', $pages)) : '') . '</div>' : '') . '</td>'
        . '<td style="width:110px">' . ($isNew ? '<span class="hint">new</span>' : ($count ? '<a href="/work?category=' . e($c['slug']) . '" target="_blank">' . $count . ' project' . ($count > 1 ? 's' : '') . '</a>' : '<span class="hint">0 — tab hidden</span>')) . '</td>'
        . '<td style="width:90px">' . ($isNew ? '' : '<label style="margin:0;font-weight:400;display:flex;gap:6px;align-items:center"><input type="checkbox" name="cat_remove[' . $i . ']" value="1"> Remove</label>') . '</td></tr>';
}

function view_categories(?array $draft): string {
    $cats = $draft ?? nova_load_categories(ROOT);
    $labels = array_column(nova_load_categories(ROOT), 'label', 'slug');
    $counts = category_counts($labels);
    $pages = category_pages();
    $b = '<div class="card"><h2>Work subsections</h2><p class="hint">The tabs of the <a href="/work" target="_blank">Work page</a>, in this order. '
       . 'Tick projects into them in <a href="/admin/?view=work">Case studies</a> (a project can be in several). A subsection with no projects yet stays hidden on the site. '
       . 'Removing a subsection doesn\'t delete any project — they stay under “All” and in their other subsections.</p>'
       . '<form method="post">' . csrf_field() . version_field('categories.json') . '<input type="hidden" name="action" value="save_categories">'
       . '<table class="cat-table"><tr><th>Order</th><th>Name and intro</th><th>Projects</th><th></th></tr>';
    $i = 0;
    foreach ($cats as $c) { $b .= category_row($c, $i, $counts[$c['slug'] ?? ''] ?? 0, $pages[$c['slug'] ?? ''] ?? []); $i++; }
    $b .= category_row(['slug' => '', 'label' => '', 'intro' => ''], $i, 0, []);
    return $b . '</table><p class="hint">To add one, fill in the last row (“New subsection”) and save; a new empty row appears each time. Lower order numbers come first.</p>'
        . '<p class="sticky-save"><button>Save &amp; publish</button> <a class="btn btn2" href="/work" target="_blank">View the Work page</a></p></form></div>'
        . '<style>.cat-table td{vertical-align:top}.cat-new td{background:#faf8f4}</style>';
}
