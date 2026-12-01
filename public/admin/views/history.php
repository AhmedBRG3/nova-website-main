<?php
// Version history: every save keeps the previous file; restore is one click.
// Each row says what the save changed (which page, case study, …) and can be deleted;
// "Delete all history" empties the list. Deleting history removes restore points only —
// the live content is not touched.
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

const FILE_LABELS = ['categories.json' => 'Work subsections', 'home.json' => 'Site text', 'jobs.json' => 'Jobs', 'news.json' => 'News', 'logos.json' => 'Client logos', 'pages.json' => 'Pages',
                     'plugins.json' => 'Plugins & tracking', 'seo.json' => 'Home page SEO', 'work.json' => 'Case studies'];
// Words in an audit-log line that tie it to a content file (used for backups saved before notes existed).
const AUDIT_HINTS = ['categories.json' => '/subsection/i', 'jobs.json' => '/job/i', 'news.json' => '/news/i', 'pages.json' => '/page|PDF/i', 'work.json' => '/case study/i', 'home.json' => '/site text/i',
                     'seo.json' => '/SEO/i', 'logos.json' => '/logos/i', 'plugins.json' => '/plugins/i'];

function restore_backup(string $name): ?string {
    foreach (list_backups() as $bk) {
        if ($bk['name'] !== $name) continue;
        $data = json_decode((string)file_get_contents(DATA . '/backups/' . $name), true);
        if (!is_array($data)) return 'That backup is unreadable.';
        $when = $bk['time'] ? $bk['time']->format('Y-m-d H:i') : $name;
        write_content($bk['file'], $data, (FILE_LABELS[$bk['file']] ?? $bk['file']) . " restored to the version from $when"); // backs up the current version first
        audit("restored {$bk['file']} from $name");
        return null;
    }
    return 'Backup not found.';
}

/** Delete one history entry (the backup file and its note). Returns an error or null. */
function delete_backup(string $name): ?string {
    foreach (list_backups() as $bk) {
        if ($bk['name'] !== $name) continue;
        @unlink(DATA . '/backups/' . $name);
        @unlink(DATA . '/backups/' . $name . '.note');
        audit("deleted history entry $name");
        return null;
    }
    return 'History entry not found.';
}

/** Delete every history entry. Returns how many were removed. */
function clear_history(): int {
    $n = 0;
    foreach (list_backups() as $bk) {
        @unlink(DATA . '/backups/' . $bk['name']);
        @unlink(DATA . '/backups/' . $bk['name'] . '.note');
        $n++;
    }
    audit("deleted all history ($n entries)");
    return $n;
}

/**
 * What a save changed: the note kept with the backup, or — for older backups — the audit-log line
 * written by the same user within a few seconds that fits the file ("saved page about (live)").
 */
function backup_what(array $bk, array $auditLines): string {
    if ($bk['what'] !== '') return $bk['what'];
    if (!$bk['time'] || !isset(AUDIT_HINTS[$bk['file']])) return '';
    $t = $bk['time']->getTimestamp();
    foreach ($auditLines as [$at, $user, $msg]) {
        if ($user === $bk['user'] && $at >= $t - 1 && $at <= $t + 4 && preg_match(AUDIT_HINTS[$bk['file']], $msg)) return $msg;
    }
    return '';
}

/** audit.log as [timestamp, user (letters/digits only), message]. */
function audit_lines(): array {
    $out = [];
    foreach (@file(DATA . '/audit.log', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        if (!preg_match('/^(\S+) (\S+) (.+)$/', $line, $m) || ($t = strtotime($m[1])) === false) continue;
        $out[] = [$t, preg_replace('/[^a-z0-9]/i', '', $m[2]), $m[3]];
    }
    return $out;
}

function view_history(): string {
    $rows = list_backups();
    $b = '<div class="card"><h2>History</h2><p class="hint">Each row is the version that was live <em>before</em> that save, with what the save changed. '
       . 'Restoring replaces the live version (the current one is kept here too, so a restore can be undone). '
       . 'Deleting an entry only removes that restore point; the live site stays as it is.</p>';
    if ($rows) {
        $b .= '<form method="post" class="btn-row" style="margin:10px 0" onsubmit="return confirm(\'Delete ALL history? You will no longer be able to restore earlier versions. The live site is not changed.\')">'
            . csrf_field() . '<input type="hidden" name="action" value="clear_history"><button class="danger small">Delete all history</button></form>';
    }
    $b .= '<table><tr><th>Saved over at</th><th>By</th><th>Content</th><th>What was edited</th><th></th></tr>';
    if (!$rows) $b .= '<tr><td colspan="5" class="hint">No history.</td></tr>';
    $lines = $rows ? audit_lines() : [];
    foreach ($rows as $bk) {
        $what = backup_what($bk, $lines);
        $b .= '<tr><td>' . e($bk['time'] ? $bk['time']->format('Y-m-d H:i') : '?') . '</td><td>' . e($bk['user']) . '</td><td>'
            . e(FILE_LABELS[$bk['file']] ?? $bk['file']) . '</td><td>' . ($what !== '' ? e($what) : '<span class="hint">—</span>') . '</td><td>'
            . '<div class="btn-row"><form method="post" style="margin:0" onsubmit="return confirm(\'Restore this version? It goes live immediately.\')">'
            . csrf_field() . '<input type="hidden" name="action" value="restore"><input type="hidden" name="name" value="' . e($bk['name']) . '">'
            . '<button class="btn2 small">Restore</button></form>'
            . '<form method="post" style="margin:0" onsubmit="return confirm(\'Delete this history entry? You will no longer be able to restore this version.\')">'
            . csrf_field() . '<input type="hidden" name="action" value="delete_backup"><input type="hidden" name="name" value="' . e($bk['name']) . '">'
            . '<button class="danger small">Delete</button></form></div></td></tr>';
    }
    return $b . '</table></div>';
}
