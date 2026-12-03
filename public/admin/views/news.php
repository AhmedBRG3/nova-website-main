<?php
// News (/content/news.json): the posts on /news. Three kinds:
//   company  — news about NOVA (a new client, service, facility, team member)
//   project  — a project we delivered, linked to its case study (/work/…), with a photo
//   event    — where NOVA's work will be seen next (congress, expo): dates and venue; it moves
//              from "Upcoming" to the past by itself after its end date
// A post is a hidden draft until "Published" is ticked; one dated in the future waits for that day.
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

function find_post(array $posts, string $slug): ?array {
    foreach ($posts as $p) if (($p['slug'] ?? '') === $slug) return $p;
    return null;
}

/** A Y-m-d string that is a real date, or ''. */
function news_date($v): string {
    $v = trim((string)$v);
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) && strtotime($v) !== false && date('Y-m-d', strtotime($v)) === $v ? $v : '';
}

function save_post(array $in): array {
    $posts = read_content('news.json');
    $orig = (string)($in['orig_slug'] ?? '');
    $isNew = $orig === '';
    $slug = $isNew ? strtolower(clean_text($in['slug'] ?? '')) : $orig; // fixed once created
    $one = function ($k) use ($in) { return str_replace("\n", ' ', clean_text($in[$k] ?? '')); };
    $type = $one('type');
    $post = [
        'slug' => $slug, 'enabled' => !empty($in['enabled']), 'type' => $type, 'date' => news_date($in['date'] ?? ''),
        'title' => $one('title'), 'summary' => clean_text($in['summary'] ?? ''), 'body' => clean_text($in['body'] ?? ''),
        'seoTitle' => $one('seoTitle'), 'seoDescription' => $one('seoDescription'),
    ];
    $errors = [];
    if ($isNew) {
        if (!preg_match('/^[a-z0-9-]{3,60}$/', $slug) || preg_match('/(^-|-$|--)/', $slug)) $errors[] = 'Address: 3–60 lowercase letters, numbers and single dashes (e.g. new-stand-at-congress).';
        elseif (find_post($posts, $slug)) $errors[] = "Address: /news/$slug already exists.";
    } elseif (!find_post($posts, $orig)) {
        $errors[] = 'Unknown post.';
    }
    if (!isset(NOVA_NEWS_TYPES[$type])) $errors[] = 'Choose what kind of post this is.';
    if ($post['date'] === '') $errors[] = 'Date: use the date picker.';
    if (len($post['title']) < 8 || len($post['title']) > 110) $errors[] = 'Title must be 8–110 characters.';
    $links = [case_slugs(), page_slugs()];
    $errors = array_merge($errors, rt_validate($post['summary'], 'Summary', 40, 260, ...$links));
    $paras = array_values(array_filter(array_map('trim', preg_split('/\n\s*\n/', $post['body']))));
    // Insights are articles, so they may run longer than news.
    [$maxChars, $maxParas] = $type === 'insight' ? [15000, 40] : [3000, 12];
    if (len($post['body']) > $maxChars) $errors[] = 'Text: max ' . number_format($maxChars) . ' characters.';
    if (count($paras) > $maxParas) $errors[] = "Text: at most $maxParas paragraphs.";
    if ($type === 'insight') {
        $post['author'] = $one('author');
        if ($post['author'] !== '' && (len($post['author']) < 3 || len($post['author']) > 60)) $errors[] = 'Written by: 3–60 characters (or leave empty for “NOVA”).';
        if (strpos($post['author'], '](') !== false) $errors[] = 'Written by: links aren\'t allowed here.';
        if ($post['author'] === '') unset($post['author']);
    }
    foreach ($paras as $i => $para) $errors = array_merge($errors, rt_validate(str_replace("\n", ' ', $para), 'Text, paragraph ' . ($i + 1), 10, 1500, ...$links));
    if ($type !== 'event' && $paras === []) $errors[] = 'Text: write at least one paragraph.';
    if ($post['seoTitle'] !== '' && (len($post['seoTitle']) < 20 || len($post['seoTitle']) > 70)) $errors[] = 'SEO title: 20–70 characters (or leave empty to use the title).';
    if ($post['seoDescription'] !== '' && (len($post['seoDescription']) < 50 || len($post['seoDescription']) > 160)) $errors[] = 'SEO description: 50–160 characters (or leave empty to use the summary).';

    // Photo (required for project highlights).
    $photoId = clean_text($in['photo_id'] ?? ''); $alt = $one('photo_alt');
    if ($photoId !== '') {
        if (!in_array($photoId, page_photo_ids(), true)) $errors[] = "Unknown photo $photoId.";
        if (len($alt) < 20 || len($alt) > 125) $errors[] = 'Photo description (alt text): 20–125 characters, say what is visible.';
        $post['photo'] = work_photo_entry($photoId, $alt);
    } elseif ($type === 'project') {
        $errors[] = 'A project highlight needs a photo.';
    }

    if ($type === 'project') {
        $post['caseStudy'] = $one('caseStudy');
        if (!in_array($post['caseStudy'], case_slugs(), true)) $errors[] = 'Choose the case study this project highlight is about.';
    }
    if ($type === 'event') {
        $ev = ['start' => news_date($in['ev_start'] ?? ''), 'end' => news_date($in['ev_end'] ?? ''), 'venue' => $one('ev_venue'), 'city' => $one('ev_city'), 'link' => $one('ev_link')];
        if ($ev['start'] === '') $errors[] = 'Event: choose the start date.';
        if ($ev['end'] !== '' && $ev['start'] !== '' && $ev['end'] < $ev['start']) $errors[] = 'Event: the end date can\'t be before the start date.';
        if (len($ev['venue']) < 3 || len($ev['venue']) > 120) $errors[] = 'Event: venue must be 3–120 characters.';
        if (len($ev['city']) < 2 || len($ev['city']) > 80) $errors[] = 'Event: city must be 2–80 characters.';
        if ($ev['link'] !== '' && !preg_match('~^https://[^\s<>"]{4,}$~', $ev['link'])) $errors[] = 'Event: the website must start with https:// (or be empty).';
        $post['event'] = array_filter($ev, function ($v) { return $v !== ''; });
    }
    if ($ve = version_error('news.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) {
        $found = false;
        foreach ($posts as $i => $p) if ($p['slug'] === $slug) { $posts[$i] = $post; $found = true; }
        if (!$found) $posts[] = $post;
        usort($posts, function ($a, $b) { return strcmp($b['date'], $a['date']); });
        write_content('news.json', $posts, 'Post “' . $post['title'] . '” (/news/' . $slug . ') ' . ($isNew ? 'added' : 'saved') . ' as ' . ($post['enabled'] ? 'published' : 'a draft'));
        audit(($isNew ? 'created' : 'saved') . " news post $slug" . ($post['enabled'] ? ' (published)' : ' (draft)'));
    }
    return [$errors, $post + ['_ev' => $in]];
}

/** Delete a post (History keeps the version before). Returns an error or null. */
function delete_post(string $slug, $baseVersion): ?string {
    $posts = read_content('news.json');
    $post = find_post($posts, $slug);
    if (!$post) return 'Unknown post.';
    if ($ve = version_error('news.json', $baseVersion)) return $ve;
    write_content('news.json', array_values(array_filter($posts, function ($p) use ($slug) { return $p['slug'] !== $slug; })), 'Post “' . ($post['title'] ?? $slug) . '” (/news/' . $slug . ') deleted');
    audit("deleted news post $slug");
    return null;
}

function view_news_list(): string {
    $posts = nova_load_news(ROOT);
    $b = '<div class="card"><h2>News</h2><p class="hint">The posts on the <a href="/news" target="_blank">News page</a>: company news, project highlights and events. '
       . 'A post stays hidden until you tick “Published”; one dated in the future appears on that day.</p>'
       . '<p class="btn-row"><a class="btn" href="/admin/?view=post">+ New post</a></p>';
    if (!$posts) return $b . '<p class="hint">No posts yet. The News page shows its “nothing yet” message.</p></div>';
    $b .= '<table><tr><th>Date</th><th>Post</th><th>Status</th><th></th></tr>';
    $today = date('Y-m-d');
    foreach ($posts as $p) {
        $live = !empty($p['enabled']) && $p['date'] <= $today;
        $status = empty($p['enabled']) ? '<span class="hint">○ Draft</span>' : ($live ? '<span style="color:#1e7d3a">● Published</span>' : '<span class="hint">◔ Scheduled</span>');
        $extra = ($p['type'] ?? '') === 'event' ? ' · ' . (nova_event_upcoming($p) ? 'upcoming' : 'past') : '';
        $b .= '<tr><td>' . e($p['date']) . '</td><td><strong>' . e($p['title']) . '</strong><br><span class="hint">' . e(NOVA_NEWS_TYPES[$p['type'] ?? ''] ?? '') . $extra . ' · /news/' . e($p['slug']) . '</span></td>'
            . '<td>' . $status . '</td><td><div class="btn-row"><a href="/admin/?view=post&slug=' . urlencode($p['slug']) . '">Edit</a>'
            . ($live ? '<a href="/news/' . e($p['slug']) . '" target="_blank">View</a>' : '')
            . '<form method="post" style="margin:0" onsubmit="return confirm(\'Delete this post? Its page disappears. History keeps the version before.\')">'
            . csrf_field() . version_field('news.json') . '<input type="hidden" name="action" value="delete_post"><input type="hidden" name="slug" value="' . e($p['slug']) . '">'
            . '<button class="danger small">Delete</button></form></div></td></tr>';
    }
    return $b . '</table></div>';
}

function view_post_edit(string $slug, ?array $draft): string {
    $posts = read_content('news.json');
    $post = $draft ?: ($slug !== '' ? find_post($posts, $slug) : null);
    $isNew = $slug === '';
    if (!$post && $slug !== '') return '<div class="err">Post not found.</div>';
    $post = $post ?: ['slug' => '', 'enabled' => false, 'type' => 'company', 'date' => date('Y-m-d'), 'title' => '', 'summary' => '', 'body' => '', 'seoTitle' => '', 'seoDescription' => ''];
    $ev = $post['event'] ?? [];
    if ($draft && isset($draft['_ev'])) $ev = ['start' => $draft['_ev']['ev_start'] ?? '', 'end' => $draft['_ev']['ev_end'] ?? '', 'venue' => $draft['_ev']['ev_venue'] ?? '', 'city' => $draft['_ev']['ev_city'] ?? '', 'link' => $draft['_ev']['ev_link'] ?? ''];
    $photo = $post['photo'] ?? ['id' => '', 'alt' => ''];
    if ($draft && isset($draft['_ev']['photo_id'])) $photo = ['id' => (string)$draft['_ev']['photo_id'], 'alt' => (string)($draft['_ev']['photo_alt'] ?? '')];
    $typeOpts = '';
    foreach (NOVA_NEWS_TYPES as $k => $l) $typeOpts .= '<option value="' . $k . '"' . (($post['type'] ?? '') === $k ? ' selected' : '') . '>' . e($l) . '</option>';
    $photoOpts = '<option value="">— no photo —</option>';
    foreach (page_photo_ids() as $id) $photoOpts .= '<option value="' . e($id) . '"' . ($id === $photo['id'] ? ' selected' : '') . '>' . e(photo_label($id)) . '</option>';
    $caseOpts = '<option value="">— choose a case study —</option>';
    foreach (read_content('work.json') as $c) $caseOpts .= '<option value="' . e($c['slug']) . '"' . (($post['caseStudy'] ?? '') === $c['slug'] ? ' selected' : '') . '>' . e($c['client'] . ' — ' . $c['project']) . '</option>';
    $thumb = $photo['id'] !== '' && nova_photo_dir($photo['id']) ? ' src="' . e(nova_photo_url($photo['id'], 420)) . '"' : ' hidden';
    $b = '<div class="card"><h2>' . ($isNew ? 'New post' : 'Edit: ' . e($post['title'])) . '</h2><form method="post" id="post-form">' . csrf_field() . version_field('news.json')
       . '<input type="hidden" name="action" value="save_post"><input type="hidden" name="orig_slug" value="' . e($isNew ? '' : $slug) . '">'
       . '<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" name="enabled" value="1"' . (!empty($post['enabled']) ? ' checked' : '') . '> Published (visible on /news)</label>'
       . '<div class="hint">Unticked = hidden draft: no page, not in Google. A post dated in the future appears on that day.</div>'
       . '<label>Kind of post</label><select name="type" id="post-type">' . $typeOpts . '</select>'
       . '<div class="hint" data-for="company">News about NOVA: a new client, service, facility or team member.</div>'
       . '<div class="hint" data-for="project">A project we delivered. It links to its case study and needs a photo.</div>'
       . '<div class="hint" data-for="event">Where NOVA\'s work will be seen next. It moves to the past by itself after the end date.</div>'
       . '<div class="hint" data-for="insight">An article: what NOVA has learned about marketing, brands, events or the market. Up to 15,000 characters.</div>'
       . '<label>Date</label><input type="date" name="date" value="' . e($post['date']) . '" style="max-width:200px">'
       . '<label>Address</label><input type="text" name="slug" value="' . e($post['slug']) . '"' . ($isNew ? '' : ' readonly') . ' placeholder="new-stand-at-congress">'
       . '<div class="hint">' . ($isNew ? 'Lowercase letters, numbers and dashes. The page will be <code>/news/…</code>. It cannot be changed later.' : 'Locked — changing it would break the page address.') . '</div>'
       . plain_field('title', 'Title (page H1)', (string)$post['title'], 8, 110)
       . rich_field('summary', 'Summary (shown on the card and in search results)', (string)$post['summary'], 40, 260, 'One or two sentences.')
       . '<div data-show="project"><label>Case study</label><select name="caseStudy">' . $caseOpts . '</select><div class="hint">The post gets a “See the full case study” button.</div></div>'
       . '<fieldset data-show="event"><legend>Event</legend><div class="two"><div><label>Start date</label><input type="date" name="ev_start" value="' . e($ev['start'] ?? '') . '"></div>'
       . '<div><label>End date (optional)</label><input type="date" name="ev_end" value="' . e($ev['end'] ?? '') . '"></div></div>'
       . '<div class="two"><div><label>Venue</label><input type="text" name="ev_venue" value="' . e($ev['venue'] ?? '') . '" placeholder="Cairo International Convention Centre" maxlength="120"></div>'
       . '<div><label>City</label><input type="text" name="ev_city" value="' . e($ev['city'] ?? '') . '" placeholder="Cairo" maxlength="80"></div></div>'
       . '<label>Event website (optional)</label><input type="text" name="ev_link" value="' . e($ev['link'] ?? '') . '" placeholder="https://…" spellcheck="false"></fieldset>'
       . '<div data-show="insight">' . plain_field('author', 'Written by (optional — empty shows “NOVA”)', (string)($post['author'] ?? ''), 0, 60, 'e.g. “Omar Rafee, Strategy Director”.') . '</div>'
       . '<label>Text</label><textarea name="body" rows="9" data-rich data-min="0" data-max="' . (($post['type'] ?? '') === 'insight' ? 15000 : 3000) . '">' . e((string)$post['body']) . '</textarea>'
       . '<div class="rt-preview" aria-live="polite"></div><div class="hint">Separate paragraphs with an empty line. Links: use the same [words](https://…) form, or /work/…, /about, /contact. Events can have no text.</div>'
       . '<label>Photo</label><div class="photo"><div><select name="photo_id" data-photo aria-label="Photo">' . $photoOpts . '</select><img alt="" data-thumb' . $thumb . ' style="width:100%;margin-top:6px;border-radius:6px"></div>'
       . '<textarea name="photo_alt" style="min-height:60px" aria-label="Photo description (alt text)" placeholder="Describe what is visible, e.g. “NOVA\'s curved exhibition stand at the 2026 cardiology congress”">' . e($photo['alt'] ?? '') . '</textarea></div>'
       . '<div class="upload-row"><label class="btn2 small up-btn">⬆ Upload a photo<input type="file" accept="image/jpeg,image/png,image/webp" data-news-upload class="vh"></label>'
       . '<span class="hint" data-upload-status role="status" data-max-bytes="' . upload_limit_bytes() . '">JPG, PNG or WebP, at least 800×450 px. Or choose a photo already on the site.</span></div>'
       . plain_field('seoTitle', 'SEO title (optional — empty uses the title)', (string)($post['seoTitle'] ?? ''), 0, 70)
       . plain_field('seoDescription', 'SEO description (optional — empty uses the summary)', (string)($post['seoDescription'] ?? ''), 0, 160, 'Plain text — no links.', 3)
       . '<p class="sticky-save"><button>Save</button> <a class="btn btn2" href="/admin/?view=news">Cancel</a><span class="hint">Saving with “Published” unticked keeps it as a hidden draft.</span></p></form></div>';
    $b .= <<<'HTML'
<style>.two{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}@media(max-width:640px){.two{grid-template-columns:1fr}}.photo{display:grid;grid-template-columns:190px 1fr;gap:10px;margin-bottom:10px}</style>
<script>
(function(){
  var form=document.getElementById('post-form'),type=document.getElementById('post-type');
  function show(){var t=type.value;
    [].forEach.call(form.querySelectorAll('[data-show]'),function(el){el.hidden=el.dataset.show!==t});
    [].forEach.call(form.querySelectorAll('[data-for]'),function(el){el.hidden=el.dataset.for!==t});
    var body=form.querySelector('[name=body]');if(body){body.dataset.max=t==='insight'?'15000':'3000';body.dispatchEvent(new Event('input',{bubbles:true}));}}
  type.addEventListener('change',show);show();
  var sel=form.querySelector('[data-photo]'),img=form.querySelector('[data-thumb]'),alt=form.querySelector('[name=photo_alt]');
  function thumb(){if(sel.value){img.src='/'+(sel.value.indexOf('up-')===0?'uploads':'work')+'/'+sel.value+'-420.jpg';img.hidden=false;}else img.hidden=true;}
  sel.addEventListener('change',thumb);
  var input=form.querySelector('[data-news-upload]'),st=form.querySelector('[data-upload-status]'),max=+st.dataset.maxBytes||2097152;
  function say(m,bad){st.textContent=m;st.classList.toggle('bad',!!bad)}
  input.addEventListener('change',function(){
    var f=input.files[0];if(!f)return;input.disabled=true;say('Preparing and uploading…');
    window.novaUpload(f,{kind:'photo',minW:800,minH:450,maxBytes:max}).then(function(j){
      input.value='';input.disabled=false;
      if(j.error){say(j.error,true);return;}
      sel.add(new Option(j.id+' (uploaded)',j.id),1);sel.value=j.id;thumb();
      say('Photo added. Describe what is visible below, then press Save.');alt.focus();
    });
  });
})();
</script>
HTML;
    return $b;
}
