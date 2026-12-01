<?php
// ─────────────────────────────────────────
//  NOVA content admin (router).
//  Login-gated editor for the media buyer. Edits /content/*.json
//  directly, so changes are live immediately (no rebuild). Every save
//  keeps a backup (History → Restore) and a line in the audit log.
//    lib.php        session, CSRF, IO, backups, form helpers
//    richtext.php   [text](url) link grammar (shared with ../seo.php)
//    photos.php     photo + logo uploads
//    views/*.php    one file per screen
//  Roles: admin = everything; editor (mediabuyer) = adds pages, jobs, logos and pixel IDs
//  and reads applications, but no slug changes, no case-study deletes and no custom code.
// ─────────────────────────────────────────
declare(strict_types=1);
define('NOVA_ADMIN', true);
require __DIR__ . '/lib.php';
require __DIR__ . '/photos.php';
require __DIR__ . '/views/seo.php';
require __DIR__ . '/views/home.php';
require __DIR__ . '/views/work.php';
require __DIR__ . '/views/history.php';
require __DIR__ . '/views/pages.php';
require __DIR__ . '/views/logos.php';
require __DIR__ . '/views/plugins.php';
require __DIR__ . '/views/jobs.php';
require __DIR__ . '/views/news.php';
require __DIR__ . '/views/categories.php';
require __DIR__ . '/views/applications.php';

start_session();
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'");
header('Cache-Control: no-store');

$users  = load_users();
$isPost = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
$action = $isPost ? (string)($_POST['action'] ?? '') : '';
$errors = [];

// ---------- auth ----------
if ($action === 'login') {
    $u = (string)($_POST['user'] ?? ''); $p = (string)($_POST['pass'] ?? '');
    if (throttled()) {
        $errors[] = 'Too many attempts. Try again in 15 minutes.';
    } elseif (isset($users[$u]) && password_verify($p, $users[$u]['hash'])) {
        session_regenerate_id(true);
        $_SESSION['user'] = $u; $_SESSION['role'] = $users[$u]['role']; csrf();
        audit('login');
        header('Location: /admin/'); exit;
    } else {
        record_failure(); audit('failed login for ' . preg_replace('/[^a-z0-9_-]/i', '', $u));
        $errors[] = 'Wrong username or password.';
    }
}
if (isset($_GET['logout'])) { audit('logout'); session_destroy(); header('Location: /admin/'); exit; }

$authed  = isset($_SESSION['user'], $users[$_SESSION['user']]);
$isAdmin = $authed && ($_SESSION['role'] ?? '') === 'admin';

// ---------- photo / logo upload, photo delete (JSON, from the editors) ----------
if (isset($_GET['upload'])) {
    $json = function (array $a, int $code = 200) {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    };
    if (!$isPost) $json(['error' => 'Send the photo with POST.'], 405);
    // A body bigger than post_max_size arrives with $_POST and $_FILES empty.
    if (!$_POST && !$_FILES && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
        $json(['error' => 'The photo is larger than the server accepts (' . ini_get('post_max_size') . '). Use a smaller photo.'], 413);
    }
    if (!$authed) $json(['error' => 'You were logged out. Log in again in another tab, then retry.'], 401);
    if (!hash_equals(csrf(), (string)($_POST['csrf'] ?? ''))) $json(['error' => 'Session expired. Reload the page and try again.'], 403);
    if ($action === 'upload_photo') {
        $r = upload_photo($_FILES['photo'] ?? [], ($_POST['kind'] ?? '') === 'photo' ? 'photo' : 'hero');
        $json($r, isset($r['error']) ? 422 : 200);
    }
    if ($action === 'upload_logo') { $r = upload_logo($_FILES['logo'] ?? []); $json($r, isset($r['error']) ? 422 : 200); }
    if ($action === 'delete_photo') {
        if (!$isAdmin) $json(['error' => 'Only an admin can delete photos.'], 403);
        $err = delete_photo((string)($_POST['id'] ?? ''));
        $json($err ? ['error' => $err] : ['ok' => true], $err ? 422 : 200);
    }
    $json(['error' => 'Unknown action.'], 400);
}

if (!$authed) {
    if ($action === 'preview') { http_response_code(401); header('Content-Type: application/json'); echo '{"error":"login"}'; exit; }
    $b = '<div class="card" style="max-width:380px;margin:60px auto"><h2>Log in</h2>';
    if (!$users) $b .= '<div class="err">No users configured. Run <code>php scripts/make-admin-user.php</code> and upload <code>admin/data/users.php</code>.</div>';
    foreach ($errors as $er) $b .= '<div class="err">' . e($er) . '</div>';
    $b .= '<form method="post"><input type="hidden" name="action" value="login"><label>Username</label><input type="text" name="user" autocomplete="username" required>'
        . '<label>Password</label><input type="password" name="pass" autocomplete="current-password" required><p><button>Log in</button></p></form></div>';
    page($b);
}

// ---------- every POST after login needs the CSRF token ----------
if ($isPost && !hash_equals(csrf(), (string)($_POST['csrf'] ?? ''))) {
    http_response_code(403);
    page('<div class="err">Session expired. Go back and reload the page.</div>', true);
}

// ---------- CV download (login required; the file never has a public address) ----------
if (isset($_GET['download'])) {
    download_cv((string)$_GET['download']);
    http_response_code(404);
    page('<div class="err">That CV was not found.</div>', true);
}

// ---------- live preview for rich fields (JSON) ----------
if ($action === 'preview') {
    $text = clean_text($_POST['text'] ?? '');
    $min = max(0, (int)($_POST['min'] ?? 0)); $max = max($min, (int)($_POST['max'] ?? 10000));
    $links = count(array_filter(rt_parse($text), function ($t) { return $t['type'] === 'link'; }));
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['html' => rt_to_html($text), 'links' => $links, 'errors' => $links || strpos($text, '](') !== false
        ? array_values(array_filter(rt_validate($text, 'Field', $min, $max, case_slugs(), page_slugs()), function ($m) { return strpos($m, 'visible text') === false; }))
        : []], JSON_UNESCAPED_UNICODE);
    exit;
}

// ---------- actions ----------
$view = (string)($_GET['view'] ?? 'home');
$slug = (string)($_GET['slug'] ?? '');
$draft = null;
$notices = ['deleted' => 'Deleted.', 'restored' => 'Restored — live now.', 'created' => 'Page added. It stays hidden until you fill it in and tick “Page is live”.',
            'pdf' => 'The PDF version is back on its pages, and they are live.', 'pagerestored' => 'Page restored with its original text.',
            'histdeleted' => 'History entry deleted.', 'histcleared' => 'All history deleted.', 'jobsaved' => 'Job saved.', 'postsaved' => 'Post saved.',
            'appdeleted' => 'Application deleted.', 'purged' => 'Old applications deleted.'];
$notice = isset($_GET['done']) ? ($notices[$_GET['done']] ?? 'Saved — live now.') : '';

switch ($action) {
    case 'save_seo':
        $errors = save_seo($_POST);
        $view = 'seo';
        if (!$errors) { header('Location: /admin/?view=seo&done=1'); exit; }
        $draft = $_POST;
        break;
    case 'save_home':
        [$errors, $draft] = save_home($_POST);
        $view = 'text';
        if (!$errors) { header('Location: /admin/?view=text&done=1'); exit; }
        break;
    case 'save_work':
        [$errors, $draft] = save_work($_POST, $isAdmin);
        $saved = $draft['slug'];
        if (!$errors) { header('Location: /admin/?view=edit&slug=' . urlencode($saved) . '&done=1'); exit; }
        $view = 'edit'; $slug = (string)($_POST['orig_slug'] ?? '');
        break;
    case 'delete_work':
        if (!$isAdmin) { $errors[] = 'Only an admin can delete case studies.'; break; }
        if ($used = case_study_used_by((string)($_POST['slug'] ?? ''))) {
            $errors[] = "Can't delete this case study: these link to it (" . implode('; ', $used) . '). Change those first.';
            $view = 'edit'; $slug = (string)($_POST['slug'] ?? '');
            break;
        }
        delete_work((string)($_POST['slug'] ?? ''));
        header('Location: /admin/?view=work&done=deleted'); exit;
    case 'save_categories':
        [$errors, $draft] = save_categories($_POST);
        $view = 'categories';
        if (!$errors) { header('Location: /admin/?view=categories&done=1'); exit; }
        break;
    case 'save_post':
        [$errors, $draft] = save_post($_POST);
        $slug = (string)($_POST['orig_slug'] ?? '');
        if (!$errors) { header('Location: /admin/?view=post&slug=' . urlencode($draft['slug']) . '&done=postsaved'); exit; }
        $view = 'post';
        break;
    case 'delete_post':
        $view = 'news';
        $err = delete_post((string)($_POST['slug'] ?? ''), $_POST['base_version'] ?? null);
        if ($err === null) { header('Location: /admin/?view=news&done=deleted'); exit; }
        $errors[] = $err;
        break;
    case 'save_job':
        [$errors, $draft] = save_job($_POST);
        $slug = (string)($_POST['orig_slug'] ?? '');
        if (!$errors) { header('Location: /admin/?view=job&slug=' . urlencode($draft['slug']) . '&done=jobsaved'); exit; }
        $view = 'job';
        break;
    case 'delete_job':
        $view = 'jobs';
        $err = delete_job((string)($_POST['slug'] ?? ''), $_POST['base_version'] ?? null);
        if ($err === null) { header('Location: /admin/?view=jobs&done=deleted'); exit; }
        $errors[] = $err;
        break;
    case 'delete_application':
        $err = delete_application((string)($_POST['id'] ?? ''));
        if ($err === null) { header('Location: /admin/?view=applications&done=appdeleted'); exit; }
        $errors[] = $err; $view = 'applications';
        break;
    case 'purge_applications':
        purge_applications();
        header('Location: /admin/?view=applications&done=purged'); exit;
    case 'save_page':
        [$errors, $draft] = save_page($_POST);
        $slug = (string)($_POST['slug'] ?? '');
        if (!$errors) { header('Location: /admin/?view=page&slug=' . urlencode($slug) . '&done=1'); exit; }
        $view = 'page';
        break;
    case 'create_page':
        [$errors, $slug] = create_page($_POST);
        if (!$errors) { header('Location: /admin/?view=page&slug=' . urlencode($slug) . '&done=created'); exit; }
        $view = 'pages'; $draft = $_POST;
        break;
    case 'delete_page':
        $view = 'pages';
        $err = delete_page((string)($_POST['slug'] ?? ''), $_POST['base_version'] ?? null);
        if ($err === null) { header('Location: /admin/?view=pages&done=deleted'); exit; }
        $errors[] = $err;
        break;
    case 'restore_page':
        $view = 'pages';
        $err = restore_deleted_page((string)($_POST['slug'] ?? ''), $_POST['base_version'] ?? null);
        if ($err === null) { header('Location: /admin/?view=pages&done=pagerestored'); exit; }
        $errors[] = $err;
        break;
    case 'save_logos':
        [$errors, $draft] = save_logos($_POST);
        $view = 'logos';
        if (!$errors) { header('Location: /admin/?view=logos&done=1'); exit; }
        break;
    case 'save_plugins':
        [$errors, $draft] = save_plugins($_POST, $isAdmin);
        $view = 'plugins';
        if (!$errors) { header('Location: /admin/?view=plugins&done=1'); exit; }
        break;
    case 'reset_pdf_pages':
        $view = 'pages';
        if (!$isAdmin) { $errors[] = 'Only an admin can put the PDF version back.'; break; }
        $err = reset_pdf_pages($_POST['base_version'] ?? null);
        if ($err === null) { header('Location: /admin/?view=pages&done=pdf'); exit; }
        $errors[] = $err;
        break;
    case 'restore':
        $err = restore_backup((string)($_POST['name'] ?? ''));
        if ($err === null) { header('Location: /admin/?view=history&done=restored'); exit; }
        $errors[] = $err; $view = 'history';
        break;
    case 'delete_backup':
        $err = delete_backup((string)($_POST['name'] ?? ''));
        if ($err === null) { header('Location: /admin/?view=history&done=histdeleted'); exit; }
        $errors[] = $err; $view = 'history';
        break;
    case 'clear_history':
        clear_history();
        header('Location: /admin/?view=history&done=histcleared'); exit;
}

// ---------- render ----------
$b = '';
if ($notice) {
    $b .= '<div class="ok">' . e($notice);
    if ($view === 'edit' && $slug !== '') $b .= ' <a href="/work/' . e($slug) . '" target="_blank">View page</a>';
    if ($view === 'text' || $view === 'seo' || $view === 'plugins') $b .= ' <a href="/" target="_blank">View site</a>';
    if ($view === 'logos') $b .= ' <a href="/#clients" target="_blank">View the logo strip</a>';
    if ($view === 'page' && $slug !== '' && in_array($slug, page_slugs(), true)) $b .= ' <a href="/' . e($slug) . '" target="_blank">View page</a>';
    $b .= '</div>';
}
if ($errors) $b .= '<div class="err"><strong>Not saved — please fix:</strong><ul>' . implode('', array_map(function ($m) { return '<li>' . e($m) . '</li>'; }, $errors)) . '</ul></div>';

switch ($view) {
    case 'seo':     $b .= view_seo($draft ?? []); break;
    case 'text':    $b .= view_home($draft); break;
    case 'work':    $b .= view_work_list(); break;
    case 'edit':    $b .= view_work_edit($slug, $draft, $isAdmin); break;
    case 'history': $b .= view_history(); break;
    case 'pages':   $b .= view_pages_list($isAdmin, $draft); break;
    case 'page':    $b .= view_page_edit($slug, $draft, $isAdmin, isset($_GET['starter'])); break;
    case 'categories': $b .= view_categories($draft); break;
    case 'news':    $b .= view_news_list(); break;
    case 'post':    $b .= view_post_edit($slug, $draft); break;
    case 'jobs':    $b .= view_jobs_list(); break;
    case 'job':     $b .= view_job_edit($slug, $draft); break;
    case 'applications': $b .= view_applications((string)($_GET['job'] ?? '')); break;
    case 'application':  $b .= view_application((string)($_GET['id'] ?? '')); break;
    case 'logos':   $b .= view_logos($draft); break;
    case 'plugins': $b .= view_plugins($draft, $isAdmin); break;
    default:
        $b .= '<div class="card"><h2>What do you want to edit?</h2><p class="btn-row">'
            . '<a class="btn" href="/admin/?view=text">Site text (Home, Work, Contact)</a> '
            . '<a class="btn" href="/admin/?view=seo">Home page SEO</a> '
            . '<a class="btn" href="/admin/?view=work">Case studies</a> '
            . '<a class="btn" href="/admin/?view=categories">Work subsections</a> '
            . '<a class="btn" href="/admin/?view=pages">Pages</a> '
            . '<a class="btn" href="/admin/?view=news">News</a> '
            . '<a class="btn" href="/admin/?view=jobs">Jobs</a> '
            . '<a class="btn" href="/admin/?view=applications">Applications' . (($n = new_application_count()) ? ' (' . $n . ' new)' : '') . '</a> '
            . '<a class="btn" href="/admin/?view=logos">Client logos</a> '
            . '<a class="btn" href="/admin/?view=plugins">Plugins &amp; tracking</a></p>'
            . '<p class="hint">Changes go live as soon as you save. Made a mistake? <a href="/admin/?view=history">History</a> restores any earlier version.</p></div>';
}
page($b, true);
