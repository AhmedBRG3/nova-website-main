<?php
// NOVA project enquiry endpoint (cPanel / any PHP host).
// Receives the Contact page form (src/components/ContactForm.jsx) as JSON and
// emails it to $TO. The fields follow the content brief: 9 fields, 5 required
// (full name, company, work email, WhatsApp/mobile, project type) plus the
// required privacy consent. Each lead records the page it came from, its
// language and the project type, so NOVA can see which pages bring qualified leads.
// Change $TO if leads should go to a different inbox.
$TO = 'info@novaadv.com';

// Keep in sync with PROJECT_TYPES in ContactForm.jsx. No weddings or private
// parties: NOVA works on business projects only.
const PROJECT_TYPES = ['Brand activation', 'Corporate event or launch', 'Medical / scientific conference', 'Exhibition stand',
    'Digital experience', 'Marketing strategy or consultancy', 'Brand identity & logo', 'Digital marketing', 'Full marketing package', 'Other business project'];

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function fail($code, $msg, $fields = []) { http_response_code($code); echo json_encode(['ok' => false, 'error' => $msg, 'fields' => $fields]); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST only');

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) fail(400, 'Bad request');

// Honeypot: real visitors never see or fill this field; bots do.
if (!empty($data['website'])) { echo json_encode(['ok' => true]); exit; }

$clean = function ($key, $max) use ($data) {
    $v = trim((string)($data[$key] ?? ''));
    $v = str_replace(["\r", "\n"], ' ', $v);          // no header injection
    return mb_substr($v, 0, $max);
};
$f = [
    'name' => $clean('name', 120), 'company' => $clean('company', 160), 'role' => $clean('role', 120),
    'email' => $clean('email', 160), 'phone' => $clean('phone', 40), 'type' => $clean('type', 60),
    'date' => $clean('date', 60), 'city' => $clean('city', 120),
    'page' => $clean('page', 200), 'language' => $clean('language', 10),
];
$details = mb_substr(trim((string)($data['details'] ?? '')), 0, 5000);

$bad = [];
foreach (['name', 'company', 'phone'] as $k) if ($f[$k] === '') $bad[] = $k;
if (!filter_var($f['email'], FILTER_VALIDATE_EMAIL)) $bad[] = 'email';
if ($f['phone'] !== '' && !preg_match('/^[0-9+()\s.-]{6,40}$/', $f['phone'])) $bad[] = 'phone';
if (!in_array($f['type'], PROJECT_TYPES, true)) $bad[] = 'type';
if (empty($data['consent'])) $bad[] = 'consent';
if ($bad) fail(422, 'Please check the highlighted fields.', array_values(array_unique($bad)));

// Basic flood control: one enquiry per IP every 30 seconds.
$ipFile = sys_get_temp_dir() . '/nova_cf_' . md5($_SERVER['REMOTE_ADDR'] ?? 'x');
if (file_exists($ipFile) && time() - filemtime($ipFile) < 30) fail(429, 'Please wait a moment and try again.');
@touch($ipFile);

$host = preg_replace('/^www\./', '', $_SERVER['HTTP_HOST'] ?? 'novaadv.com');
$subject = 'New project enquiry: ' . $f['type'] . ' — ' . $f['company'];
$lines = [
    'Full name' => $f['name'], 'Company' => $f['company'], 'Role' => $f['role'], 'Work email' => $f['email'],
    'WhatsApp / mobile' => $f['phone'], 'Planning' => $f['type'], 'Event date (or month)' => $f['date'], 'City / country' => $f['city'],
];
$body = '';
foreach ($lines as $k => $v) if ($v !== '') $body .= "$k: $v\n";
$body .= "\n" . ($details !== '' ? $details : '(no details given)') . "\n\n--\n"
       . 'Sent from ' . ($f['page'] !== '' ? $f['page'] : 'the website') . ' (' . ($f['language'] !== '' ? $f['language'] : 'en') . "). Consent to be contacted: yes.\n";
$headers = [
    'From: NOVA Website <no-reply@' . $host . '>',
    'Reply-To: ' . $f['name'] . ' <' . $f['email'] . '>',
    'Content-Type: text/plain; charset=UTF-8',
];

if (!mail($TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\r\n", $headers))) fail(500, 'Mail failed');
echo json_encode(['ok' => true]);
