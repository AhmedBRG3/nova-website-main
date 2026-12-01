<?php
// Jobs (/content/jobs.json): the open roles on /careers. List, add/edit, switch on/off, delete.
// A job is a hidden draft until "Job is open" is ticked; a closing date (optional) takes it off
// the site by itself. Applications arrive through ../apply.php (see views/applications.php).
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

/** Job slugs that can't be used (they are fixed words in the /careers URLs). */
const JOB_RESERVED_SLUGS = ['apply'];

/** One item per line, empty lines dropped. */
function job_lines($v): array {
    return array_values(array_filter(array_map('trim', explode("\n", clean_text($v)))));
}

function find_job(array $jobs, string $slug): ?array {
    foreach ($jobs as $j) if (($j['slug'] ?? '') === $slug) return $j;
    return null;
}

/** Applications received for one job slug ('' = open applications). */
function job_application_count(string $slug): int {
    $n = 0;
    foreach (list_applications() as $a) if (($a['job'] ?? '') === $slug) $n++;
    return $n;
}

function save_job(array $in): array {
    $jobs = read_content('jobs.json');
    $orig = (string)($in['orig_slug'] ?? '');
    $isNew = $orig === '';
    $slug = $isNew ? strtolower(clean_text($in['slug'] ?? '')) : $orig; // fixed once created
    $f = function ($k) use ($in) { return str_replace("\n", ' ', clean_text($in[$k] ?? '')); };
    $job = [
        'slug' => $slug, 'enabled' => !empty($in['enabled']), 'order' => (int)($in['order'] ?? 50),
        'title' => $f('title'), 'team' => $f('team'), 'location' => $f('location'),
        'type' => $f('type'), 'workplace' => $f('workplace'), 'closes' => $f('closes'),
        'summary' => clean_text($in['summary'] ?? ''),
        'responsibilities' => job_lines($in['responsibilities'] ?? ''), 'requirements' => job_lines($in['requirements'] ?? ''),
        'offer' => job_lines($in['offer'] ?? ''),
        'seoTitle' => $f('seoTitle'), 'seoDescription' => $f('seoDescription'),
    ];
    $errors = [];
    if ($isNew) {
        if (!preg_match('/^[a-z0-9-]{3,60}$/', $slug) || preg_match('/(^-|-$|--)/', $slug)) $errors[] = 'Address: 3–60 lowercase letters, numbers and single dashes (e.g. content-creator).';
        elseif (in_array($slug, JOB_RESERVED_SLUGS, true)) $errors[] = "Address: \"$slug\" is reserved. Choose another.";
        elseif (find_job($jobs, $slug)) $errors[] = "Address: /careers/$slug already exists.";
    } elseif (!find_job($jobs, $orig)) {
        $errors[] = 'Unknown job.';
    }
    if (len($job['title']) < 3 || len($job['title']) > 100) $errors[] = 'Job title must be 3–100 characters.';
    if (len($job['team']) > 60) $errors[] = 'Team: max 60 characters.';
    if (len($job['location']) < 2 || len($job['location']) > 80) $errors[] = 'Location must be 2–80 characters (e.g. Cairo, Egypt).';
    if (!in_array($job['type'], NOVA_JOB_TYPES, true)) $errors[] = 'Choose the job type.';
    if (!in_array($job['workplace'], NOVA_JOB_WORKPLACES, true)) $errors[] = 'Choose where the work happens.';
    if ($job['closes'] !== '' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $job['closes']) || !strtotime($job['closes']))) $errors[] = 'Closing date: use the date picker, or leave it empty.';
    if ($job['order'] < 1 || $job['order'] > 999) $errors[] = 'Order must be 1–999.';
    $links = [case_slugs(), page_slugs()];
    $errors = array_merge($errors, rt_validate($job['summary'], 'About the role', 40, 900, ...$links));
    foreach (['responsibilities' => ['What you will do', 1, 10], 'requirements' => ['What we are looking for', 1, 10], 'offer' => ['What we offer', 0, 8]] as $k => [$n, $min, $max]) {
        if (count($job[$k]) < $min || count($job[$k]) > $max) $errors[] = "$n: " . ($min ? "$min–$max" : "up to $max") . ' lines (one point per line).';
        foreach ($job[$k] as $i => $line) $errors = array_merge($errors, rt_validate($line, "$n, line " . ($i + 1), 3, 240, ...$links));
    }
    if ($job['seoTitle'] !== '' && (len($job['seoTitle']) < 20 || len($job['seoTitle']) > 70)) $errors[] = 'SEO title: 20–70 characters (or leave empty to use the job title).';
    if ($job['seoDescription'] !== '' && (len($job['seoDescription']) < 50 || len($job['seoDescription']) > 160)) $errors[] = 'SEO description: 50–160 characters (or leave empty).';
    if ($ve = version_error('jobs.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) {
        $found = false;
        foreach ($jobs as $i => $j) if ($j['slug'] === $slug) {
            $job['posted'] = $j['posted'] ?? date('Y-m-d');
            $jobs[$i] = $job; $found = true;
        }
        if (!$found) { $job['posted'] = date('Y-m-d'); $jobs[] = $job; }
        usort($jobs, function ($a, $b) { return $a['order'] <=> $b['order']; });
        write_content('jobs.json', $jobs, 'Job “' . $job['title'] . '” (/careers/' . $slug . ') ' . ($isNew ? 'added' : 'saved') . ' as ' . ($job['enabled'] ? 'open' : 'a draft'));
        audit(($isNew ? 'created' : 'saved') . " job $slug" . ($job['enabled'] ? ' (open)' : ' (draft)'));
    }
    return [$errors, $job];
}

/** Delete a job. Applications already received for it are kept (Applications screen). Returns an error or null. */
function delete_job(string $slug, $baseVersion): ?string {
    $jobs = read_content('jobs.json');
    $job = find_job($jobs, $slug);
    if (!$job) return 'Unknown job.';
    if ($ve = version_error('jobs.json', $baseVersion)) return $ve;
    write_content('jobs.json', array_values(array_filter($jobs, function ($j) use ($slug) { return $j['slug'] !== $slug; })),
        'Job “' . ($job['title'] ?? $slug) . '” (/careers/' . $slug . ') deleted');
    audit("deleted job $slug");
    return null;
}

function view_jobs_list(): string {
    $jobs = read_content('jobs.json');
    $b = '<div class="card"><h2>Jobs</h2><p class="hint">The open roles on the Careers page (<a href="/careers" target="_blank">/careers</a>). A job stays hidden until you tick “Job is open”. '
       . 'Applications arrive in <a href="/admin/?view=applications">Applications</a> and by email.</p>'
       . '<p class="btn-row"><a class="btn" href="/admin/?view=job">+ New job</a></p>';
    if (!$jobs) return $b . '<p class="hint">No jobs yet. The Careers page shows “no open roles” and the open application form.</p></div>';
    $b .= '<table><tr><th>#</th><th>Job</th><th>Status</th><th>Applications</th><th></th></tr>';
    $today = date('Y-m-d');
    foreach ($jobs as $j) {
        $closed = ($j['closes'] ?? '') !== '' && $j['closes'] < $today;
        $status = empty($j['enabled']) ? '<span class="hint">○ Hidden (draft)</span>' : ($closed ? '<span class="hint">○ Closed ' . e($j['closes']) . '</span>' : '<span style="color:#1e7d3a">● Open</span>');
        $n = job_application_count($j['slug']);
        $b .= '<tr><td>' . (int)($j['order'] ?? 50) . '</td><td><strong>' . e($j['title']) . '</strong><br><span class="hint">/careers/' . e($j['slug']) . ' · '
            . e(trim(($j['team'] ?? '') . ' · ' . ($j['location'] ?? ''), ' ·')) . '</span></td><td>' . $status . '</td>'
            . '<td>' . ($n ? '<a href="/admin/?view=applications&job=' . urlencode($j['slug']) . '">' . $n . '</a>' : '0') . '</td>'
            . '<td><div class="btn-row"><a href="/admin/?view=job&slug=' . urlencode($j['slug']) . '">Edit</a>'
            . (!empty($j['enabled']) && !$closed ? '<a href="/careers/' . e($j['slug']) . '" target="_blank">View</a>' : '')
            . '<form method="post" style="margin:0" onsubmit="return confirm(\'Delete this job? Its page disappears. Applications already received are kept.\')">'
            . csrf_field() . version_field('jobs.json') . '<input type="hidden" name="action" value="delete_job"><input type="hidden" name="slug" value="' . e($j['slug']) . '">'
            . '<button class="danger small">Delete</button></form></div></td></tr>';
    }
    return $b . '</table></div>';
}

function job_select(string $name, string $label, array $options, string $value): string {
    $o = '<option value="">— choose —</option>';
    foreach ($options as $opt) $o .= '<option' . ($opt === $value ? ' selected' : '') . '>' . e($opt) . '</option>';
    return '<label>' . e($label) . '</label><select name="' . e($name) . '">' . $o . '</select>';
}

function view_job_edit(string $slug, ?array $draft): string {
    $jobs = read_content('jobs.json');
    $job = $draft ?: ($slug !== '' ? find_job($jobs, $slug) : null);
    $isNew = $slug === ''; // after a refused save the router passes the original slug back
    if (!$job && $slug !== '') return '<div class="err">Job not found.</div>';
    $job = $job ?: ['slug' => '', 'enabled' => false, 'order' => count($jobs) + 1, 'title' => '', 'team' => '', 'location' => 'Cairo, Egypt', 'type' => 'Full-time',
                    'workplace' => 'On-site', 'closes' => '', 'summary' => '', 'responsibilities' => [], 'requirements' => [], 'offer' => [], 'seoTitle' => '', 'seoDescription' => ''];
    $lines = function ($k) use ($job) { return is_array($job[$k] ?? null) ? implode("\n", $job[$k]) : (string)($job[$k] ?? ''); };
    $b = '<div class="card"><h2>' . ($isNew ? 'New job' : 'Edit: ' . e($job['title'])) . '</h2><form method="post">' . csrf_field() . version_field('jobs.json')
       . '<input type="hidden" name="action" value="save_job"><input type="hidden" name="orig_slug" value="' . e($isNew ? '' : $slug) . '">'
       . '<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" name="enabled" value="1"' . (!empty($job['enabled']) ? ' checked' : '') . '> Job is open (visible on /careers)</label>'
       . '<div class="hint">Unticked = hidden draft: no page, not in Google, nobody can apply.</div>'
       . '<label>Address</label><input type="text" name="slug" value="' . e($job['slug']) . '"' . ($isNew ? '' : ' readonly') . ' placeholder="content-creator">'
       . '<div class="hint">' . ($isNew ? 'Lowercase letters, numbers and dashes. The page will be <code>/careers/…</code>. It cannot be changed later.' : 'Locked — changing it would break the page address.') . '</div>'
       . plain_field('title', 'Job title (page H1)', (string)$job['title'], 3, 100)
       . plain_field('team', 'Team / department (optional)', (string)($job['team'] ?? ''), 0, 60)
       . plain_field('location', 'Location', (string)$job['location'], 2, 80)
       . job_select('type', 'Job type', NOVA_JOB_TYPES, (string)$job['type'])
       . job_select('workplace', 'Where the work happens', NOVA_JOB_WORKPLACES, (string)$job['workplace'])
       . '<label>Closing date (optional)</label><input type="date" name="closes" value="' . e($job['closes'] ?? '') . '" style="max-width:200px"><div class="hint">After this date the job leaves the site by itself.</div>'
       . '<label>Order on the Careers page (1 = first)</label><input type="number" name="order" min="1" max="999" value="' . (int)$job['order'] . '" style="max-width:120px">'
       . rich_field('summary', 'About the role', (string)$job['summary'], 40, 900, 'Two or three sentences: what the role is and who it is for.')
       . '<label>What you will do</label><textarea name="responsibilities" rows="6">' . e($lines('responsibilities')) . '</textarea><div class="hint">One point per line, 1–10 lines.</div>'
       . '<label>What we are looking for</label><textarea name="requirements" rows="6">' . e($lines('requirements')) . '</textarea><div class="hint">One point per line, 1–10 lines.</div>'
       . '<label>What we offer (optional)</label><textarea name="offer" rows="4">' . e($lines('offer')) . '</textarea><div class="hint">One point per line, up to 8 lines. Don\'t promise salary or benefits you can\'t confirm.</div>'
       . plain_field('seoTitle', 'SEO title (optional — empty uses the job title)', (string)($job['seoTitle'] ?? ''), 0, 70)
       . plain_field('seoDescription', 'SEO description (optional)', (string)($job['seoDescription'] ?? ''), 0, 160, 'Plain text — no links.', 3)
       . '<p class="sticky-save"><button>Save</button> <a class="btn btn2" href="/admin/?view=jobs">Cancel</a>'
       . '<span class="hint">Saving with “Job is open” unticked keeps it as a hidden draft.</span></p></form></div>';
    return $b;
}
