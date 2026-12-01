<?php
// Applications (admin/data/applications/): what the careers form (../apply.php) received.
// One <id>.json per application plus its CV (<id>.pdf/.doc/.docx). Kept outside the web-served
// folders; the CV is only ever sent through this screen (login required, as a download).
// Personal data: delete what you no longer need ("Delete older than 12 months" helps).
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

const APPLICATION_KEEP_MONTHS = 12;

/** Every application, newest first. Unreadable files are skipped. */
function list_applications(): array {
    $out = [];
    foreach (glob(APPLICATIONS . '/*.json') ?: [] as $p) {
        $a = json_decode((string)@file_get_contents($p), true);
        if (is_array($a) && preg_match('/^[a-f0-9]{16}$/', (string)($a['id'] ?? ''))) $out[] = $a;
    }
    usort($out, function ($a, $b) { return strcmp((string)$b['created'], (string)$a['created']); });
    return $out;
}

function find_application(string $id): ?array {
    if (!preg_match('/^[a-f0-9]{16}$/', $id)) return null;
    $a = json_decode((string)@file_get_contents(APPLICATIONS . "/$id.json"), true);
    return is_array($a) ? $a : null;
}

/** Remove one application and its CV. */
function remove_application(array $a): void {
    @unlink(APPLICATIONS . '/' . $a['id'] . '.json');
    $cv = (string)($a['cv']['file'] ?? '');
    if (preg_match('/^[a-f0-9]{16}\.(pdf|doc|docx)$/', $cv)) @unlink(APPLICATIONS . "/$cv");
}

/** Mark an application as opened (it stops showing as New). */
function mark_application_seen(array $a): void {
    if (!empty($a['seen'])) return;
    $a['seen'] = date('c');
    $p = APPLICATIONS . '/' . $a['id'] . '.json';
    file_put_contents("$p.tmp", json_encode($a, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    rename("$p.tmp", $p);
}

/** How many applications nobody has opened yet. */
function new_application_count(): int {
    return count(array_filter(list_applications(), function ($a) { return empty($a['seen']); }));
}

/** "Sent" / "Not sent" for one of the two emails ('team' or 'applicant'); older applications have no record. */
function mail_status(array $a, string $which): string {
    if (!isset($a['mail'][$which])) return '<span class="hint">—</span>';
    return $a['mail'][$which] ? '<span style="color:#1e7d3a">✓ Sent</span>' : '<span class="bad">✗ Not sent</span>';
}

function delete_application(string $id): ?string {
    $a = find_application($id);
    if (!$a) return 'Application not found.';
    remove_application($a);
    audit('deleted application ' . $id);
    return null;
}

/** Delete applications older than 12 months. Returns how many. */
function purge_applications(): int {
    $cut = date('c', strtotime('-' . APPLICATION_KEEP_MONTHS . ' months'));
    $n = 0;
    foreach (list_applications() as $a) if (strcmp((string)$a['created'], $cut) < 0) { remove_application($a); $n++; }
    audit("deleted $n applications older than " . APPLICATION_KEEP_MONTHS . ' months');
    return $n;
}

/** Send the CV as a download (login already checked by the router). Exits; returns only when not found. */
function download_cv(string $id): void {
    $a = find_application($id);
    $file = (string)($a['cv']['file'] ?? '');
    if (!$a || !preg_match('/^[a-f0-9]{16}\.(pdf|doc|docx)$/', $file) || !is_file(APPLICATIONS . "/$file")) return;
    $ext = pathinfo($file, PATHINFO_EXTENSION);
    $types = ['pdf' => 'application/pdf', 'doc' => 'application/msword', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    $nice = preg_replace('/[^A-Za-z0-9._-]+/', '-', trim(($a['first'] ?? '') . '-' . ($a['last'] ?? ''), '-')) ?: 'applicant';
    audit('downloaded CV of application ' . $id);
    header('Content-Type: ' . $types[$ext]);
    header('Content-Disposition: attachment; filename="CV-' . $nice . '.' . $ext . '"');
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: ' . filesize(APPLICATIONS . "/$file"));
    readfile(APPLICATIONS . "/$file");
    exit;
}

function human_size(int $bytes): string { return $bytes >= 1048576 ? round($bytes / 1048576, 1) . ' MB' : max(1, (int)round($bytes / 1024)) . ' KB'; }

function view_applications(string $jobFilter = ''): string {
    $all = list_applications();
    $rows = $jobFilter === '' ? $all : array_values(array_filter($all, function ($a) use ($jobFilter) { return ($a['job'] ?? '') === ($jobFilter === 'open' ? '' : $jobFilter); }));
    $b = '<div class="card"><h2>Applications</h2><p class="hint">Every application from the careers form is saved here automatically. NOVA also gets it by email at info@novaadv.com (CV attached), '
       . 'and the applicant gets a confirmation email from info@novaadv.com (its text is in Site text → Careers page). '
       . 'These are personal details: delete applications you no longer need (we suggest keeping them at most ' . APPLICATION_KEEP_MONTHS . ' months).</p>';
    $b .= '<p class="btn-row">' . ($jobFilter !== '' ? '<a class="btn btn2 small" href="/admin/?view=applications">Show all</a>' : '')
        . '<form method="post" style="margin:0" onsubmit="return confirm(\'Delete every application older than ' . APPLICATION_KEEP_MONTHS . ' months, with their CVs?\')">'
        . csrf_field() . '<input type="hidden" name="action" value="purge_applications"><button class="btn2 small">Delete older than ' . APPLICATION_KEEP_MONTHS . ' months</button></form></p>';
    if (!$rows) return $b . '<p class="hint">No applications yet.</p></div>';
    $b .= '<table><tr><th>Received</th><th>Applicant</th><th>For</th><th>Contact</th><th>Emails</th><th></th></tr>';
    foreach ($rows as $a) {
        $when = date('Y-m-d H:i', strtotime((string)$a['created']) ?: 0);
        $for = ($a['job'] ?? '') !== '' ? e($a['jobTitle'] ?? $a['job']) : '<span class="hint">Open application</span>';
        $new = empty($a['seen']) ? ' <span style="background:#EC2027;color:#fff;border-radius:10px;padding:1px 8px;font-size:12px">New</span>' : '';
        $b .= '<tr><td>' . e($when) . '</td><td><strong>' . e(trim(($a['first'] ?? '') . ' ' . ($a['last'] ?? ''))) . '</strong>' . $new . '</td><td>' . $for . '</td>'
            . '<td>' . e($a['email'] ?? '') . '<br><span class="hint">' . e($a['phone'] ?? '') . '</span></td>'
            . '<td style="font-size:13px">To NOVA: ' . mail_status($a, 'team') . '<br>To applicant: ' . mail_status($a, 'applicant') . '</td>'
            . '<td><div class="btn-row"><a href="/admin/?view=application&id=' . e($a['id']) . '">Open</a>'
            . '<a href="/admin/?download=' . e($a['id']) . '">CV</a>'
            . '<form method="post" style="margin:0" onsubmit="return confirm(\'Delete this application and its CV?\')">' . csrf_field()
            . '<input type="hidden" name="action" value="delete_application"><input type="hidden" name="id" value="' . e($a['id']) . '"><button class="danger small">Delete</button></form></div></td></tr>';
    }
    return $b . '</table></div>';
}

function view_application(string $id): string {
    $a = find_application($id);
    if (!$a) return '<div class="err">Application not found.</div>';
    mark_application_seen($a);
    $row = function ($label, $value) { return $value === '' || $value === null ? '' : '<tr><th style="width:190px">' . e($label) . '</th><td>' . nl2br(e((string)$value)) . '</td></tr>'; };
    $link = function ($url) { return $url === '' ? '' : '<a href="' . e($url) . '" target="_blank" rel="noopener noreferrer nofollow">' . e($url) . '</a>'; };
    $b = '<div class="card"><h2>' . e(trim(($a['first'] ?? '') . ' ' . ($a['last'] ?? ''))) . '</h2>'
       . '<p class="btn-row"><a class="btn btn2 small" href="/admin/?view=applications">← All applications</a><a class="btn small" href="/admin/?download=' . e($a['id']) . '">Download CV</a>'
       . '<form method="post" style="margin:0" onsubmit="return confirm(\'Delete this application and its CV?\')">' . csrf_field()
       . '<input type="hidden" name="action" value="delete_application"><input type="hidden" name="id" value="' . e($a['id']) . '"><button class="danger small">Delete</button></form></p><table>'
       . $row('Applied for', ($a['job'] ?? '') !== '' ? ($a['jobTitle'] ?? $a['job']) . ' (/careers/' . $a['job'] . ')' : 'Open application')
       . $row('Received', date('Y-m-d H:i', strtotime((string)$a['created']) ?: 0))
       . $row('Email', $a['email'] ?? '') . $row('Phone', $a['phone'] ?? '') . $row('City / country', $a['city'] ?? '')
       . $row('Current role', $a['headline'] ?? '') . $row('Expected salary', $a['salary'] ?? '') . $row('Heard about us', $a['source'] ?? '');
    if (!empty($a['linkedin'])) $b .= '<tr><th>LinkedIn</th><td>' . $link($a['linkedin']) . '</td></tr>';
    if (!empty($a['portfolio'])) $b .= '<tr><th>Portfolio</th><td>' . $link($a['portfolio']) . '</td></tr>';
    $b .= $row('CV', ($a['cv']['name'] ?? '') . ' (' . human_size((int)($a['cv']['size'] ?? 0)) . ')') . $row('Cover letter', $a['cover'] ?? '')
        . '<tr><th>Email to NOVA</th><td>' . mail_status($a, 'team') . ' <span class="hint">(info@novaadv.com, with the CV)</span></td></tr>'
        . '<tr><th>Confirmation to applicant</th><td>' . mail_status($a, 'applicant') . ' <span class="hint">(from info@novaadv.com to ' . e($a['email'] ?? '') . ')</span></td></tr>'
        . '</table>' . (isset($a['mail']) && (!$a['mail']['team'] || !$a['mail']['applicant'])
            ? '<p class="hint bad">An email could not be sent from the server. The application is safe here; contact the applicant directly at ' . e($a['email'] ?? '') . '.</p>' : '')
        . '</div>';
    return $b;
}
