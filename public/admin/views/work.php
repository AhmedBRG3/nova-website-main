<?php
// Case studies (/content/work.json): list, edit/create, delete (admin only).
// Each follows the content brief's template ("From Brief to Opening Day"): the brief,
// what we did, how it came together, the result and a client quote — every part
// optional and shown only when filled — plus the Work page filters (type of work, sector).
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

function save_work(array $in, bool $isAdmin): array {
    $work = read_content('work.json');
    $orig = (string)($in['orig_slug'] ?? '');
    $isNew = $orig === '';
    $slug = ($isNew || $isAdmin) ? clean_text($in['slug'] ?? '') : $orig;
    $f = function ($k) use ($in) { return clean_text($in[$k] ?? ''); };
    $cs = ['order' => (int)$f('order'), 'slug' => $slug, 'client' => $f('client'), 'project' => $f('project'), 'tag' => $f('tag'),
           'summary' => $f('summary'), 'seoTitle' => $f('seoTitle'), 'seoDescription' => $f('seoDescription'), 'photos' => []];
    $errors = [];
    if (!preg_match('/^[a-z0-9-]{3,80}$/', $slug)) $errors[] = 'Slug: 3–80 lowercase letters, numbers, hyphens.';
    foreach ($work as $c) if ($c['slug'] === $slug && $slug !== $orig) $errors[] = 'That slug already exists.';
    if (!$isNew && $slug !== $orig && ($used = case_study_used_by($orig))) {
        $errors[] = "Can't change the address: these link to /work/$orig (" . implode('; ', $used) . '). Change those first, or keep the address.';
    }
    foreach (['client' => 'Client', 'project' => 'Project title', 'tag' => 'Tag'] as $k => $n) {
        if (len($cs[$k]) < 2 || len($cs[$k]) > 160) $errors[] = "$n must be 2–160 characters.";
    }
    $errors = array_merge($errors, rt_validate($cs['summary'], 'Summary', 20, 600, array_merge(array_column($work, 'slug'), [$slug]), page_slugs()));
    if (len($cs['seoTitle']) < 30 || len($cs['seoTitle']) > 70) $errors[] = 'SEO title must be 30–70 characters.';
    if (len($cs['seoDescription']) < 70 || len($cs['seoDescription']) > 160) $errors[] = 'SEO description must be 70–160 characters.';
    if ($cs['order'] < 1 || $cs['order'] > 999) $errors[] = 'Order must be 1–999.';

    // Work page subsections (none ticked = sorted from the tag), sector, and the case-study story.
    $labels = nova_category_labels(ROOT);
    $cs['categories'] = array_values(array_filter(array_keys($labels), function ($s) use ($in) { return in_array($s, (array)($in['categories'] ?? []), true); }));
    $sector = $f('sector');
    $cs['sector'] = isset(NOVA_SECTORS[$sector]) ? $sector : '';
    $links = [array_merge(array_column($work, 'slug'), [$slug]), page_slugs()];
    foreach (['location' => ['City, country', 80], 'date' => ['Month and year', 40], 'idea' => ['What we did — the idea in one sentence', 220]] as $k => [$n, $max]) {
        $cs[$k] = str_replace("\n", ' ', $f($k));
        if (len($cs[$k]) > $max) $errors[] = "$n: max $max characters.";
    }
    foreach (['brief' => ['The brief', 700], 'how' => ['How it came together', 900], 'result' => ['The result', 600]] as $k => [$n, $max]) {
        $cs[$k] = $f($k);
        $errors = array_merge($errors, rt_validate($cs[$k], $n, 0, $max, ...$links));
    }
    $cs['did'] = array_values(array_filter(array_map('trim', explode("\n", $f('did')))));
    if (count($cs['did']) > 8) $errors[] = 'What we did: up to 8 lines.';
    foreach ($cs['did'] as $i => $line) $errors = array_merge($errors, rt_validate($line, 'What we did, line ' . ($i + 1), 3, 240, ...$links));
    $quote = ['text' => $f('quote_text'), 'name' => $f('quote_name'), 'title' => $f('quote_title'), 'company' => $f('quote_company')];
    if ($quote['text'] !== '') {
        if (len($quote['text']) > 400) $errors[] = 'Client quote: max 400 characters.';
        if (len($quote['name']) < 2) $errors[] = 'Client quote: add the name of the person quoted (with their written approval).';
        $cs['quote'] = $quote;
    }
    $cs = array_filter($cs, function ($v) { return $v !== '' && $v !== []; }) + ['photos' => []];
    $valid = page_photo_ids();
    foreach ((array)($in['photo_id'] ?? []) as $i => $id) {
        $id = clean_text($id); if ($id === '') continue;
        $alt = clean_text($in['photo_alt'][$i] ?? '');
        if (!in_array($id, $valid, true)) $errors[] = "Unknown photo $id.";
        if (len($alt) < 20 || len($alt) > 125) $errors[] = "Alt text for $id must be 20–125 characters.";
        $cs['photos'][] = work_photo_entry($id, $alt);
    }
    if (!$cs['photos']) $errors[] = 'Add at least one photo.';
    if ($ve = version_error('work.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) {
        $found = false;
        foreach ($work as $i => $c) if ($c['slug'] === $orig) { $work[$i] = $cs; $found = true; }
        if (!$found) $work[] = $cs;
        usort($work, function ($a, $b) { return $a['order'] <=> $b['order']; });
        write_content('work.json', $work, 'Case study “' . $cs['project'] . '” (/work/' . $slug . ') ' . ($isNew ? 'added' : 'edited'));
        audit(($isNew ? 'created' : 'edited') . " case study $slug");
    }
    return [$errors, $cs];
}

/**
 * One photo of a case study. Site photos (/work) are described by the bundled
 * manifest; uploaded ones (/uploads) also store their sizes and shape so the
 * site can build srcset and reserve space without asking the server.
 */
function work_photo_entry(string $id, string $alt): array {
    $entry = ['id' => $id, 'alt' => $alt];
    if (nova_photo_dir($id) === 'uploads' && ($ph = nova_photo(ROOT, $id))) {
        $size = @getimagesize(ROOT . "/uploads/$id-{$ph['widths'][0]}.jpg");
        $entry += ['widths' => $ph['widths'], 'webp' => $ph['webp'], 'aspect' => $size ? round($size[0] / $size[1], 4) : 1.5];
    }
    return $entry;
}

/** Subsections, sector and the optional story sections of a case study. */
function work_story_fields(array $cs): string {
    $labels = nova_category_labels(ROOT);
    $kind = nova_work_kind($cs, $labels);
    $auto = nova_work_kind(['tag' => $cs['tag'] ?? '', 'type' => $cs['type'] ?? ''], $labels)['categories'];
    $ticked = !empty($cs['categories']) ? (array)$cs['categories'] : [];
    $select = function (string $name, string $label, array $options, string $value, string $auto) {
        $b = '<div><label for="cs-' . $name . '">' . $label . '</label><select id="cs-' . $name . '" name="' . $name . '">'
           . '<option value="">Automatic from the tag' . ($auto !== '' ? ' (' . e($options[$auto]) . ')' : ' (none)') . '</option>';
        foreach ($options as $k => $l) $b .= '<option value="' . $k . '"' . ($value === $k ? ' selected' : '') . '>' . e($l) . '</option>';
        return $b . '</select></div>';
    };
    $q = $cs['quote'] ?? [];
    $boxes = '';
    foreach ($labels as $s => $l) {
        $boxes .= '<label class="cat-box"><input type="checkbox" name="categories[]" value="' . e($s) . '"' . (in_array($s, $ticked, true) ? ' checked' : '') . '> ' . e($l) . '</label>';
    }
    $autoNames = array_map(function ($s) use ($labels) { return $labels[$s]; }, $auto);
    return '<fieldset><legend>Work page subsections</legend>'
        . '<div class="hint">Tick every subsection this project belongs to; it shows under each one on <a href="/work" target="_blank">/work</a> and on the matching service pages (e.g. Booths &amp; Stands → “Stands we\'ve built”). '
        . 'Add or remove subsections in <a href="/admin/?view=categories">Work subsections</a>.'
        . ($ticked ? '' : ' None ticked: sorted from the tag' . ($autoNames ? ' (' . e(implode(', ', $autoNames)) . ')' : ' (none)') . '.') . '</div>'
        . '<div class="cat-boxes">' . ($boxes ?: '<span class="hint">No subsections yet.</span>') . '</div>'
        . '<div class="two">' . $select('sector', 'Sector', NOVA_SECTORS, (string)($cs['sector'] ?? ''), (string)nova_work_kind(['tag' => $cs['tag'] ?? ''], $labels)['sector']) . '</div>'
        . '<div class="hint">Now shown under: ' . e($kind['categories'] ? implode(', ', array_map(function ($s) use ($labels) { return $labels[$s]; }, $kind['categories'])) : 'no subsection (only in “All”)')
        . ' · ' . e(NOVA_SECTORS[$kind['sector']] ?? 'no sector') . '.</div></fieldset>'
        . '<fieldset><legend>The story (optional — each part shows only when filled)</legend>'
        . '<div class="hint">“From Brief to Opening Day”. Only facts the client has approved in writing; no invented or rounded-up numbers.</div>'
        . '<div class="two">' . plain_field('location', 'City, country', (string)($cs['location'] ?? ''), 0, 80) . plain_field('date', 'Month and year', (string)($cs['date'] ?? ''), 0, 40) . '</div>'
        . rich_field('brief', 'The brief', (string)($cs['brief'] ?? ''), 0, 700, 'What the client needed and why it mattered, in 2–3 sentences, including the constraint: the deadline, the venue, the regulations or the audience.')
        . plain_field('idea', 'What we did — the idea, in one sentence', (string)($cs['idea'] ?? ''), 0, 220)
        . '<label>What we did — one line each (what we designed, built in our facility and ran on site)</label>'
        . '<textarea name="did" rows="4" style="min-height:0">' . e(implode("\n", (array)($cs['did'] ?? []))) . '</textarea>'
        . rich_field('how', 'How it came together', (string)($cs['how'] ?? ''), 0, 900, 'The timeline from brief to delivery, and one problem solved along the way.')
        . rich_field('result', 'The result', (string)($cs['result'] ?? ''), 0, 600, 'Its first sentence also shows on the Work page card.')
        . '<label>Client quote</label><textarea name="quote_text" rows="2" style="min-height:0">' . e($q['text'] ?? '') . '</textarea>'
        . '<div class="three">' . plain_field('quote_name', 'Name', (string)($q['name'] ?? ''), 0, 80) . plain_field('quote_title', 'Title', (string)($q['title'] ?? ''), 0, 80)
        . plain_field('quote_company', 'Company', (string)($q['company'] ?? ''), 0, 80) . '</div></fieldset>'
        . '<style>.cat-boxes{display:flex;flex-wrap:wrap;gap:6px 18px;margin:10px 0 4px}.cat-box{display:inline-flex;gap:6px;align-items:center;margin:0;font-weight:400}'
        . '.two{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}.three{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 12px}@media(max-width:640px){.two,.three{grid-template-columns:1fr}}</style>';
}

/** One photo row: picker + thumbnail + alt text. */
function work_photo_row(array $p, array $ids): string {
    $b = '<div class="photo" data-photo-row><div><select name="photo_id[]" data-photo aria-label="Photo"><option value="">— none —</option>';
    foreach ($ids as $id) $b .= '<option value="' . e($id) . '"' . ($id === $p['id'] ? ' selected' : '') . '>' . e(photo_label($id)) . '</option>';
    $thumb = $p['id'] !== '' && nova_photo_dir($p['id']) ? ' src="' . e(nova_photo_url($p['id'], 420)) . '"' : ' hidden';
    return $b . '</select><img alt="" data-thumb' . $thumb . ' style="width:100%;margin-top:6px;border-radius:6px"></div>'
        . '<textarea name="photo_alt[]" style="min-height:60px" aria-label="Alt text" placeholder="Describe what is visible, e.g. “Pfizer booth with a curved LED wall at the cardiology congress”">' . e($p['alt']) . '</textarea></div>';
}

/**
 * What would break if case study $slug went away or got a new address: news posts about it
 * (project highlights), and pages, posts, jobs or other case studies linking to /work/$slug.
 */
function case_study_used_by(string $slug): array {
    $needle = '#\]\(/work/' . preg_quote($slug, '#') . '[)\#]#';
    $hits = [];
    foreach (read_content('news.json') as $n) {
        if (($n['caseStudy'] ?? '') === $slug || preg_match($needle, (string)($n['summary'] ?? '') . ' ' . (string)($n['body'] ?? ''))) $hits[] = 'News: ' . ($n['title'] ?? '');
    }
    foreach (nova_load_logos(ROOT) as $l) if (($l['caseStudy'] ?? '') === $slug) $hits[] = 'Client logos (home): ' . $l['name'];
    foreach (load_pages() as $p) {
        foreach ((array)($p['logos'] ?? []) as $l) if (($l['caseStudy'] ?? '') === $slug) $hits[] = 'Client logos on page “' . $p['title'] . '”: ' . ($l['name'] ?? '');
        if (in_array($slug, (array)($p['clientNames'] ?? []), true)) $hits[] = 'Client names on page “' . $p['title'] . '”';
        if (preg_match($needle, json_encode($p, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Page: ' . $p['title'];
    }
    foreach (read_content('jobs.json') as $j) if (preg_match($needle, json_encode($j, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Job: ' . $j['title'];
    foreach (read_content('work.json') as $c) if (($c['slug'] ?? '') !== $slug && preg_match($needle, json_encode($c, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Case study: ' . $c['project'];
    $site = array_intersect_key(nova_load_site(ROOT), ['home' => 1, 'workPage' => 1, 'contactPage' => 1, 'careersPage' => 1, 'newsPage' => 1]);
    if (preg_match($needle, json_encode($site, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) $hits[] = 'Site text';
    return $hits;
}

function delete_work(string $slug): void {
    $work = read_content('work.json');
    write_content('work.json', array_values(array_filter($work, function ($c) use ($slug) { return $c['slug'] !== $slug; })), "Case study /work/$slug deleted");
    audit("deleted case study $slug");
}

function view_work_list(): string {
    $b = '<div class="card"><h2>Case studies</h2><p><a class="btn" href="/admin/?view=edit">+ New case study</a></p>'
       . '<table><tr><th>#</th><th>Project</th><th>Client</th><th></th></tr>';
    foreach (read_content('work.json') as $c) {
        $b .= '<tr><td>' . (int)$c['order'] . '</td><td>' . e($c['project']) . '</td><td>' . e($c['client'])
            . '</td><td><a href="/admin/?view=edit&slug=' . urlencode($c['slug']) . '">Edit</a> · <a href="/work/' . e($c['slug']) . '" target="_blank">View</a></td></tr>';
    }
    return $b . '</table></div>';
}

function view_work_edit(string $slug, ?array $draft, bool $isAdmin): string {
    $work = read_content('work.json');
    $cs = $draft;
    if (!$cs && $slug !== '') foreach ($work as $c) if ($c['slug'] === $slug) $cs = $c;
    $isNew = $slug === '';
    if (!$cs && !$isNew) return '<div class="err">Case study not found.</div>';
    $cs = $cs ?: ['order' => count($work) + 1, 'slug' => '', 'client' => '', 'project' => '', 'tag' => '', 'summary' => '',
                  'seoTitle' => '', 'seoDescription' => '', 'photos' => []];
    $b = '<div class="card"><h2>' . ($isNew ? 'New case study' : 'Edit: ' . e($cs['project'])) . '</h2><form method="post">' . csrf_field()
        . version_field('work.json') . '<input type="hidden" name="action" value="save_work"><input type="hidden" name="orig_slug" value="' . e($isNew ? '' : $slug) . '">'
        . '<label>Order on site (1 = first)</label><input type="number" name="order" min="1" max="999" value="' . (int)$cs['order'] . '">'
        . '<label>URL slug</label><input type="text" name="slug" value="' . e($cs['slug']) . '"' . (!$isNew && !$isAdmin ? ' readonly' : '') . '><div class="hint">'
        . ($isNew ? 'Lowercase letters, numbers and hyphens, e.g. <code>pfizer-congress-booth-2026</code>. It cannot be changed later.'
                  : ($isAdmin ? 'Changing this breaks the old URL and any links to it.' : 'Locked — changing it would break the page URL.')) . '</div>'
        . plain_field('client', 'Client', $cs['client'], 2, 160)
        . plain_field('project', 'Project title (page H1)', $cs['project'], 2, 160)
        . plain_field('tag', 'Tag', $cs['tag'], 2, 160)
        . rich_field('summary', 'Summary (shown on the page)', $cs['summary'], 20, 600, 'Link to the client, related case studies, or <code>/#services</code>.')
        . plain_field('seoTitle', 'SEO title', $cs['seoTitle'], 30, 70)
        . plain_field('seoDescription', 'SEO description', $cs['seoDescription'], 70, 160, 'Plain text — no links.', 3)
        . work_story_fields($cs)
        . '<label>Photos &amp; alt text</label><div class="hint">First photo is the main image. Describe what is visible (20–125 chars). Choose "— none —" to remove a photo. '
        . 'Uploaded photos of a case study also appear first in the “Our Work” grid on the home page.</div>'
        . '<div class="upload-row"><label class="btn2 small up-btn">⬆ Upload photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" data-work-upload class="vh"></label>'
        . '<span class="hint" data-upload-status role="status">JPG, PNG or WebP, at least 800×450 px. Big photos are resized for the site and their hidden data (e.g. GPS location) removed. You can choose several at once.</span></div>'
        . '<div id="photo-rows" data-max-bytes="' . upload_limit_bytes() . '">';
    $ids = page_photo_ids();
    foreach (array_merge($cs['photos'], [['id' => '', 'alt' => ''], ['id' => '', 'alt' => '']]) as $p) $b .= work_photo_row($p, $ids);
    $b .= '</div><template id="photo-row-template">' . work_photo_row(['id' => '', 'alt' => ''], $ids) . '</template>'
        . '<p class="sticky-save"><button>Save &amp; publish</button> <a class="btn btn2" href="/admin/?view=work">Cancel</a></p></form>';
    if ($isAdmin && !$isNew) {
        $b .= '<form method="post" onsubmit="return confirm(\'Delete this case study? Its URL will stop working.\')">' . csrf_field()
            . '<input type="hidden" name="action" value="delete_work"><input type="hidden" name="slug" value="' . e($slug) . '"><button class="danger">Delete</button></form>';
    }
    $b .= <<<'HTML'
<script>
(function(){
  var rows=document.getElementById('photo-rows'),tpl=document.getElementById('photo-row-template');
  var input=document.querySelector('[data-work-upload]'),st=document.querySelector('[data-upload-status]');
  var maxBytes=+rows.dataset.maxBytes||2097152;
  function say(m,bad){st.textContent=m;st.classList.toggle('bad',!!bad)}
  function thumb(sel){var img=sel.parentNode.querySelector('[data-thumb]');
    if(sel.value){img.src='/'+(sel.value.indexOf('up-')===0?'uploads':'work')+'/'+sel.value+'-420.jpg';img.hidden=false;}else img.hidden=true;}
  rows.addEventListener('change',function(e){if(e.target.matches('[data-photo]'))thumb(e.target)});
  // An uploaded photo goes into the first empty row (a new row if none is left) and every picker.
  function place(j){
    [].slice.call(document.querySelectorAll('select[data-photo]')).concat([].slice.call(tpl.content.querySelectorAll('select[data-photo]')))
      .forEach(function(s){s.add(new Option(j.id+' (uploaded)',j.id),1)});
    var sel=[].filter.call(rows.querySelectorAll('select[data-photo]'),function(s){return !s.value})[0];
    if(!sel){var r=tpl.content.firstElementChild.cloneNode(true);rows.appendChild(r);sel=r.querySelector('select');}
    sel.value=j.id;thumb(sel);return sel.closest('[data-photo-row]').querySelector('textarea');
  }
  input.addEventListener('change',function(){
    var files=[].slice.call(input.files),done=0,failed=[],first=null;
    if(!files.length)return;input.disabled=true;
    files.reduce(function(p,f,i){return p.then(function(){
      say('Preparing and uploading '+(i+1)+' of '+files.length+'…');
      return window.novaUpload(f,{kind:'photo',minW:800,minH:450,maxBytes:maxBytes}).then(function(j){
        if(j.error){failed.push('“'+f.name+'”: '+j.error);return;}
        var ta=place(j);first=first||ta;done++;
      });
    })},Promise.resolve()).then(function(){
      input.value='';input.disabled=false;
      var msg=done?done+' photo'+(done>1?'s':'')+' added. Write the alt text for each, then press Save.':'';
      say((msg+(failed.length?' Not added — '+failed.join(' '):'')).trim(),failed.length>0);
      if(first)first.focus();
    });
  });
})();
</script>
HTML;
    return $b . '</div>';
}
