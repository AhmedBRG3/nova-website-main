<?php
// NOVA careers application endpoint (cPanel / any PHP host).
// Receives the careers form (src/components/ApplyForm.jsx) as multipart/form-data with the CV.
//   1. validates every field and the CV (type by its first bytes, not its name; size),
//   2. SAVES the application and the CV in the admin's private data folder
//      (admin/data/applications — never web-served; read in /admin → Applications),
//   3. then sends two emails (see nova_mail() in admin/shared.php):
//        • to NOVA ($TO), with the details and the CV attached, Reply-To the applicant;
//        • to the applicant, from info@novaadv.com: "We received your application"
//          (text from /admin → Site text → Careers page; no attachment, nothing they typed
//          except their first name).
//      If an email can't be sent the application is still saved and the visitor sees
//      success; Admin → Applications shows which emails went out.
// GET ?limit returns the real upload limit so the form can warn before uploading.
$TO = 'info@novaadv.com';

require __DIR__ . '/admin/shared.php';

const MAX_CV_BYTES = 5 * 1024 * 1024;
const MAX_STORE_BYTES = 200 * 1024 * 1024; // refuse new CVs when the folder gets this big
const PER_IP_PER_DAY = 5;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function fail($code, $msg, $fields = []) { http_response_code($code); echo json_encode(['ok' => false, 'error' => $msg, 'fields' => $fields]); exit; }

/** The smaller of the 5 MB cap, upload_max_filesize and post_max_size, in bytes. */
function cv_limit(): int {
    $toBytes = function ($v) {
        $v = trim((string)$v); $n = (float)$v;
        switch (strtolower(substr($v, -1))) { case 'g': $n *= 1024; case 'm': $n *= 1024; case 'k': $n *= 1024; }
        return (int)$n;
    };
    return min(array_filter([MAX_CV_BYTES, $toBytes(ini_get('upload_max_filesize')), $toBytes(ini_get('post_max_size'))]));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    if (isset($_GET['limit'])) { echo json_encode(['maxBytes' => cv_limit()]); exit; }
    fail(405, 'POST only');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail(405, 'POST only');

// A body bigger than post_max_size arrives with $_POST and $_FILES both empty.
if (!$_POST && !$_FILES && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    fail(413, 'Your CV is larger than the server accepts (' . round(cv_limit() / 1048576, 1) . ' MB). Please send a smaller file.', ['cv']);
}

// Honeypot: real visitors never see or fill this field; bots do.
if (!empty($_POST['website'])) { echo json_encode(['ok' => true]); exit; }

$clean = function ($key, $max) {
    $v = trim((string)($_POST[$key] ?? ''));
    $v = str_replace(["\r", "\n"], ' ', $v);          // no header injection
    return mb_substr($v, 0, $max);
};
$f = [
    'first' => $clean('first', 80), 'last' => $clean('last', 80), 'email' => $clean('email', 160), 'phone' => $clean('phone', 40),
    'city' => $clean('city', 120), 'headline' => $clean('headline', 160), 'linkedin' => $clean('linkedin', 300), 'portfolio' => $clean('portfolio', 300),
    'salary' => $clean('salary', 80), 'source' => $clean('source', 60), 'job' => $clean('job', 60),
];
$cover = mb_substr(trim(str_replace(["\r\n", "\r"], "\n", (string)($_POST['cover'] ?? ''))), 0, 3000);
$sources = ['', 'LinkedIn', 'Instagram', 'Facebook', 'A friend or colleague', 'Search engine', 'Other'];

// The job (if any) must be open right now; no job = an open application.
$job = null;
if ($f['job'] !== '') {
    foreach (nova_open_jobs(__DIR__) as $j) if ($j['slug'] === $f['job']) { $job = $j; break; }
    if (!$job) fail(422, 'This job is no longer open. You can still send an open application.', ['job']);
}

$bad = [];
foreach (['first', 'last', 'phone'] as $k) if ($f[$k] === '') $bad[] = $k;
if (!filter_var($f['email'], FILTER_VALIDATE_EMAIL)) $bad[] = 'email';
if ($f['phone'] !== '' && !preg_match('/^[0-9+()\s.-]{6,40}$/', $f['phone'])) $bad[] = 'phone';
foreach (['linkedin', 'portfolio'] as $k) if ($f[$k] !== '' && !preg_match('~^https?://[^\s<>"]{4,}$~i', $f[$k])) $bad[] = $k;
if (!in_array($f['source'], $sources, true)) $bad[] = 'source';
if (empty($_POST['consent'])) $bad[] = 'consent';

// CV: PDF, DOC or DOCX — judged by the file's first bytes, never by its name or the browser's claim.
$cv = $_FILES['cv'] ?? null;
$ext = '';
$msg = 'Please check the highlighted fields.';
if (!$cv || ($cv['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
    $bad[] = 'cv'; $msg = 'Please attach your CV.';
} elseif ($cv['error'] === UPLOAD_ERR_INI_SIZE || $cv['error'] === UPLOAD_ERR_FORM_SIZE || ($cv['size'] ?? 0) > cv_limit()) {
    $bad[] = 'cv'; $msg = 'Your CV is larger than ' . round(cv_limit() / 1048576, 1) . ' MB. Please send a smaller file.';
} elseif ($cv['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($cv['tmp_name']) || ($cv['size'] ?? 0) < 100) {
    $bad[] = 'cv'; $msg = 'We could not read your CV. Please try again, or use a PDF or Word file.';
} else {
    $head = (string)file_get_contents($cv['tmp_name'], false, null, 0, 8);
    if (strncmp($head, '%PDF-', 5) === 0) $ext = 'pdf';
    elseif (strncmp($head, "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1", 8) === 0) $ext = 'doc';
    elseif (strncmp($head, "PK\x03\x04", 4) === 0) {
        // A Word file is a zip with word/document.xml; zip entry names are stored as plain text, so no zip extension is needed.
        $ext = strpos((string)file_get_contents($cv['tmp_name']), 'word/document.xml') !== false ? 'docx' : '';
    }
    $given = strtolower(pathinfo((string)$cv['name'], PATHINFO_EXTENSION));
    if ($ext === '' || ($given !== $ext && !($ext === 'doc' && $given === 'dot'))) {
        $bad[] = 'cv'; $msg = 'Please attach your CV as a PDF, DOC or DOCX file.'; $ext = '';
    }
}
if ($bad) fail(422, in_array('cv', $bad, true) && count($bad) === 1 ? $msg : 'Please check the highlighted fields.', array_values(array_unique($bad)));

// Flood control: one application per IP every 30 seconds, at most PER_IP_PER_DAY a day.
$ip = md5($_SERVER['REMOTE_ADDR'] ?? 'x');
$ipFile = sys_get_temp_dir() . '/nova_ap_' . $ip;
$dayFile = sys_get_temp_dir() . '/nova_apd_' . $ip . '_' . date('Ymd');
if (file_exists($ipFile) && time() - filemtime($ipFile) < 30) fail(429, 'Please wait a moment and try again.');
$today = is_file($dayFile) ? (int)file_get_contents($dayFile) : 0;
if ($today >= PER_IP_PER_DAY) fail(429, 'You have sent several applications today. Please try again tomorrow.');

// Keep the store from growing without limit.
$dir = nova_data_dir() . '/applications';
if (!is_dir($dir) && !@mkdir($dir, 0750, true)) fail(500, 'We could not save your application. Please email your CV to ' . $TO . '.');
$used = 0;
foreach (glob("$dir/*") ?: [] as $p) $used += (int)@filesize($p);
if ($used > MAX_STORE_BYTES) fail(503, 'We cannot take applications right now. Please email your CV to ' . $TO . '.');

// 1) Save first.
$id = bin2hex(random_bytes(8));
$cvName = preg_replace('/[^\p{L}\p{N} ._()-]+/u', '', (string)$cv['name']) ?: "cv.$ext";
if (!move_uploaded_file($cv['tmp_name'], "$dir/$id.$ext")) fail(500, 'We could not save your application. Please email your CV to ' . $TO . '.');
@chmod("$dir/$id.$ext", 0640);
$record = [
    'id' => $id, 'created' => date('c'), 'job' => $job['slug'] ?? '', 'jobTitle' => $job['title'] ?? '',
    'first' => $f['first'], 'last' => $f['last'], 'email' => $f['email'], 'phone' => $f['phone'], 'city' => $f['city'],
    'headline' => $f['headline'], 'linkedin' => $f['linkedin'], 'portfolio' => $f['portfolio'], 'salary' => $f['salary'],
    'source' => $f['source'], 'cover' => $cover, 'consent' => true,
    'cv' => ['file' => "$id.$ext", 'name' => mb_substr($cvName, 0, 120), 'size' => (int)filesize("$dir/$id.$ext")],
];
file_put_contents("$dir/$id.json.tmp", json_encode($record, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
rename("$dir/$id.json.tmp", "$dir/$id.json");
@chmod("$dir/$id.json", 0640);

// Count it against the flood limits only once it is safely saved.
@touch($ipFile);
@file_put_contents($dayFile, (string)($today + 1));

// 2) Then email it. A failure here never loses the application.
$full = $f['first'] . ' ' . $f['last'];
$role = $job ? $job['title'] : 'Open application';
$lines = [
    'Applying for' => $job ? $job['title'] . ' (https://' . NOVA_MAIL_DOMAIN . '/careers/' . $job['slug'] . ')' : 'Open application', 'Name' => $full, 'Email' => $f['email'], 'Phone' => $f['phone'],
    'City / country' => $f['city'], 'Current role' => $f['headline'], 'LinkedIn' => $f['linkedin'], 'Portfolio' => $f['portfolio'],
    'Expected salary' => $f['salary'], 'Heard about us' => $f['source'],
];
$text = '';
foreach ($lines as $k => $v) if ($v !== '') $text .= "$k: $v\n";
$text .= "\n" . ($cover !== '' ? $cover : '(no cover letter)') . "\n\n--\nSaved in https://" . NOVA_MAIL_DOMAIN . "/admin/ → Applications. Reply to this email to answer the applicant. Consent to be contacted: yes.\n";
$mime = ['pdf' => 'application/pdf', 'doc' => 'application/msword', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'][$ext];
$safeName = preg_replace('/[^A-Za-z0-9._-]+/', '-', trim($f['first'] . '-' . $f['last'], '-')) ?: 'applicant';
$sentTeam = nova_mail($TO, ['NOVA Website', 'no-reply@' . NOVA_MAIL_DOMAIN], 'New job application: ' . $role . ' — ' . $full, $text,
    [$full, $f['email']], ["$dir/$id.$ext", "CV-$safeName.$ext", $mime]);

// The applicant's confirmation. Only their first name (letters only) comes from the form,
// so the form can't be used to send other text to someone else's inbox.
$cp = nova_load_site(__DIR__)['careersPage'] ?? [];
$first = mb_substr(trim(preg_replace('/[^\p{L}\p{M} \'-]+/u', '', $f['first'])), 0, 40);
$intro = $job
    ? "Thank you for applying for the {$job['title']} role at NOVA. We have received your application and your CV."
    : 'Thank you for sending us your CV. We have received your open application.';
$confirm = ($first !== '' ? "Hi $first,\n\n" : "Hello,\n\n") . $intro . "\n\n"
    . trim((string)($cp['confirmText'] ?? '')) . "\n\n"
    . "Best regards,\nThe NOVA team\n\nNOVA Marketing & Events · Cairo, Egypt\nhttps://" . NOVA_MAIL_DOMAIN . "/careers\n";
$sentApplicant = nova_mail($f['email'], ['NOVA', NOVA_MAIL_INFO],
    trim((string)(($cp['confirmSubject'] ?? '') ?: 'We received your application')) . ($job ? ': ' . $job['title'] : ''), $confirm, ['NOVA', NOVA_MAIL_INFO]);

// Record what went out (shown in Admin → Applications).
$record['mail'] = ['team' => $sentTeam, 'applicant' => $sentApplicant];
file_put_contents("$dir/$id.json.tmp", json_encode($record, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
rename("$dir/$id.json.tmp", "$dir/$id.json");
if (!$sentTeam || !$sentApplicant) {
    @file_put_contents(nova_data_dir() . '/audit.log', date('c') . " site application $id saved; email to NOVA " . ($sentTeam ? 'sent' : 'NOT sent')
        . ', confirmation to applicant ' . ($sentApplicant ? 'sent' : 'NOT sent') . "\n", FILE_APPEND | LOCK_EX);
}
echo json_encode(['ok' => true, 'confirmation' => $sentApplicant]); // the form only says "we emailed you" when it went out
