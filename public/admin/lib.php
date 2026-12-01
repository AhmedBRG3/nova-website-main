<?php
// ─────────────────────────────────────────
//  Admin core: config, session, CSRF, login throttle, content IO
//  with automatic backups, audit log, and shared form helpers.
//  Included by admin/index.php only (direct requests are refused).
// ─────────────────────────────────────────
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

require __DIR__ . '/richtext.php';
require __DIR__ . '/shared.php';

define('ROOT', dirname(__DIR__));
// Local dev keeps users/backups/logs outside public/ (see vite.config.js).
define('DATA', nova_data_dir());
define('APPLICATIONS', DATA . '/applications');
const CONTENT_FILES = ['categories.json', 'home.json', 'jobs.json', 'news.json', 'logos.json', 'pages.json', 'plugins.json', 'seo.json', 'work.json'];
const KEEP_BACKUPS = 40;

@mkdir(DATA . '/backups', 0750, true);

function start_session(): void {
    session_set_cookie_params([
        'httponly' => true, 'samesite' => 'Strict', 'path' => '/admin',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_name('nova_admin');
    session_start();
}

function e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function len(string $s): int { return mb_strlen($s); }
function csrf(): string { return $_SESSION['csrf'] ??= bin2hex(random_bytes(16)); }
function csrf_field(): string { return '<input type="hidden" name="csrf" value="' . e(csrf()) . '">'; }
function current_user(): string { return (string)($_SESSION['user'] ?? '-'); }
function load_users(): array { return is_file(DATA . '/users.php') ? (require DATA . '/users.php') : []; }

function audit(string $msg): void {
    @file_put_contents(DATA . '/audit.log', date('c') . ' ' . current_user() . ' ' . $msg . "\n", FILE_APPEND | LOCK_EX);
}

// ---------- login throttle: 5 failures per IP per 15 minutes ----------
function fail_file(): string { return DATA . '/fail-' . md5($_SERVER['REMOTE_ADDR'] ?? 'x'); }
function fail_count(): int {
    $f = fail_file();
    return is_file($f) && time() - filemtime($f) < 900 ? (int)file_get_contents($f) : 0;
}
function throttled(): bool { return fail_count() >= 5; }
function record_failure(): void { file_put_contents(fail_file(), (string)(fail_count() + 1)); }

// ---------- content IO ----------
function read_content(string $f): array {
    return json_decode((string)@file_get_contents(ROOT . "/content/$f"), true) ?: [];
}

/**
 * Atomic write; the previous version is kept in DATA/backups first. $what says what this save
 * changed (e.g. "Page “About” (/about) saved"); History shows it next to that backup.
 */
function write_content(string $f, array $data, string $what = ''): void {
    if (!in_array($f, CONTENT_FILES, true)) throw new InvalidArgumentException("Not a content file: $f");
    $path = ROOT . "/content/$f";
    if (is_file($path)) {
        $user = preg_replace('/[^a-z0-9]/i', '', current_user()) ?: 'system';
        // Names are to the second; a second save within the same second takes the next free one
        // instead of overwriting the first backup.
        $t = time();
        while (glob(DATA . '/backups/' . date('Ymd-His', $t) . "__*__$f")) $t++;
        $bk = DATA . '/backups/' . date('Ymd-His', $t) . "__{$user}__$f";
        copy($path, $bk);
        if ($what !== '') @file_put_contents("$bk.note", $what);
        $old = glob(DATA . "/backups/*__$f") ?: [];
        sort($old);
        foreach (array_slice($old, 0, max(0, count($old) - KEEP_BACKUPS)) as $o) { @unlink($o); @unlink("$o.note"); }
    }
    $tmp = $path . '.tmp';
    file_put_contents($tmp, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", LOCK_EX);
    rename($tmp, $path);
}

/** Backups newest first: [name, time, user, file, what]. "what" is the note kept with the backup ('' for older ones). */
function list_backups(): array {
    $out = [];
    foreach (glob(DATA . '/backups/*.json') ?: [] as $p) {
        $n = basename($p);
        if (preg_match('/^(\d{8}-\d{6})__([a-z0-9]+)__([a-z]+\.json)$/i', $n, $m)) {
            $out[] = ['name' => $n, 'time' => DateTime::createFromFormat('Ymd-His', $m[1]), 'user' => $m[2], 'file' => $m[3],
                      'what' => (string)@file_get_contents("$p.note")];
        }
    }
    usort($out, function ($a, $b) { return strcmp($b['name'], $a['name']); });
    return $out;
}

/** Photo IDs that exist on disk (e.g. work-05), from the optimized /work images. */
function photo_ids(): array {
    $ids = [];
    foreach (glob(ROOT . '/work/work-*-420.jpg') ?: [] as $f) $ids[] = preg_replace('/-420\.jpg$/', '', basename($f));
    sort($ids, SORT_NATURAL);
    return $ids;
}

/** Photos uploaded in the admin (see photos.php), newest first. */
function upload_ids(): array {
    $files = glob(ROOT . '/uploads/up-*-420.jpg') ?: [];
    usort($files, function ($a, $b) { return filemtime($b) <=> filemtime($a) ?: strcmp($b, $a); });
    return array_values(array_filter(array_map(function ($f) { return preg_replace('/-420\.jpg$/', '', basename($f)); }, $files),
        function ($id) { return nova_photo_dir($id) === 'uploads'; }));
}

/** Photos a page may use: uploads first, then the site's /work photos. (Case studies use photo_ids() only.) */
function page_photo_ids(): array { return array_merge(upload_ids(), photo_ids()); }

/** The smaller of upload_max_filesize and post_max_size, in bytes (what one upload may weigh). */
function upload_limit_bytes(): int {
    $toBytes = function ($v) {
        $v = trim((string)$v); $n = (float)$v;
        switch (strtolower(substr($v, -1))) { case 'g': $n *= 1024; // fall through
            case 'm': $n *= 1024; // fall through
            case 'k': $n *= 1024; }
        return (int)$n;
    };
    $limits = array_filter([$toBytes(ini_get('upload_max_filesize')), $toBytes(ini_get('post_max_size'))]);
    return $limits ? min($limits) : 2 * 1024 * 1024;
}

function case_slugs(): array { return array_column(read_content('work.json'), 'slug'); }

// ---------- pages ----------
function load_pages(): array { return nova_load_pages(ROOT); }
/** Slugs of pages that are switched on (the only valid link targets). */
function page_slugs(): array {
    return array_column(array_filter(load_pages(), function ($p) { return !empty($p['enabled']); }), 'slug');
}

// First URL segments that belong to the site itself, never to a page.
const RESERVED_SLUGS = ['admin', 'content', 'defaults', 'work', 'contact', 'careers', 'news', 'uploads', 'assets', 'ar', 'api', 'index', 'seo', 'sitemap', 'robots'];

/** Null if $slug is a valid new page URL (e.g. "pricing" or "services/seo"), else the reason. */
function page_slug_error(string $slug): ?string {
    if (!preg_match('~^[a-z0-9-]{3,40}(/[a-z0-9-]{3,40})?$~', $slug)) {
        return 'Page address: use 3–40 lowercase letters, numbers or dashes, optionally inside one folder (e.g. "pricing" or "services/seo").';
    }
    if (preg_match('~(^|/)-|-($|/)|--~', $slug)) return 'Page address: no dash at the start or end of a part, and no double dashes.';
    if (in_array(explode('/', $slug)[0], RESERVED_SLUGS, true)) return 'Page address: "' . explode('/', $slug)[0] . '" is reserved by the site. Choose another.';
    if (in_array($slug, array_column(load_pages(), 'slug'), true)) return "Page address: /$slug already exists.";
    foreach (read_content('pages.json') as $p) {
        if (($p['slug'] ?? '') === $slug && !empty($p['deleted'])) return "Page address: /$slug is a deleted page. Restore it from “Deleted pages” in Pages, or choose another address.";
    }
    return null;
}

// ---------- edit-conflict guard ----------
// Each editor form carries the version of the file it was loaded from. If the
// file changed in the meantime (another person or another tab saved), the save
// is refused instead of silently overwriting their work.
function content_version(string $f): string {
    $path = ROOT . "/content/$f";
    return is_file($path) ? sha1_file($path) : 'none';
}
function version_field(string $f): string {
    return '<input type="hidden" name="base_version" value="' . e(content_version($f)) . '">';
}
function version_error(string $f, $base): ?string {
    if (is_string($base) && hash_equals(content_version($f), $base)) return null;
    return 'Someone saved this content while you were editing (maybe in another tab). Your changes were NOT saved. '
         . 'Copy anything you need, then reload the page to see the latest version.';
}

/** Normalise textarea input: unify line breaks, trim. */
function clean_text($v): string { return trim(str_replace(["\r\n", "\r"], "\n", (string)$v)); }

// ---------- form helpers ----------

/** Plain one-line (or $rows-line) text field with a live character counter. */
function plain_field(string $name, string $label, string $value, int $min, int $max, string $hint = '', int $rows = 1): string {
    $attrs = 'name="' . e($name) . '" data-min="' . $min . '" data-max="' . $max . '"';
    $input = $rows > 1
        ? '<textarea ' . $attrs . ' rows="' . $rows . '" style="min-height:0">' . e($value) . '</textarea>'
        : '<input type="text" ' . $attrs . ' value="' . e($value) . '">';
    return '<label>' . e($label) . '</label>' . $input . ($hint ? '<div class="hint">' . $hint . '</div>' : '');
}

/** Text field that may contain links: Insert-link button + live server-rendered preview. */
function rich_field(string $name, string $label, string $value, int $min, int $max, string $hint = ''): string {
    return '<label>' . e($label) . '</label>'
        . '<div class="rt-tools"><button type="button" class="btn2 small" data-insert-link>🔗 Insert link</button>'
        . '<span class="hint">Select words, then click. Links: https://…, /work/…, /about, /#services, mailto:…, tel:…</span></div>'
        . '<textarea name="' . e($name) . '" data-rich data-min="' . $min . '" data-max="' . $max . '">' . e($value) . '</textarea>'
        . '<div class="rt-preview" aria-live="polite"></div>'
        . ($hint ? '<div class="hint">' . $hint . '</div>' : '');
}

function page(string $body, bool $authed = false): void {
    $nav = $authed
        ? e(current_user()) . ' <a href="/admin/">Home</a><a href="/admin/?view=history">History</a><a href="/admin/?logout=1">Log out</a>'
        : '';
    $csrf = $authed ? e(csrf()) : '';
    // Field and upload helpers, loaded first in <body> because the editors'
    // own scripts (inside $body) call them as soon as they run. initFields(root)
    // is re-run for blocks added later by the page editor (window.novaInitFields),
    // so every field gets its counter and live link preview. Insert-link uses
    // event delegation for the same reason.
    $script = <<<'JS'
(function(){
  var csrf=document.body.dataset.csrf;
  // Visible length: links count as their text only (the server re-checks).
  function visible(v){return v.replace(/\[([^\[\]\n]+)\]\(([\x21-\x27\x2A-\x7E]+)\)/g,'$1')}
  function counter(el){
    if(!el.dataset.min&&!el.dataset.max)return;
    var c=el._count;
    if(!c){c=document.createElement('span');c.className='count';el._count=c;
      var lab=el.previousElementSibling;while(lab&&lab.tagName!=='LABEL')lab=lab.previousElementSibling;
      if(lab)lab.appendChild(c);else el.parentNode.insertBefore(c,el);}
    var n=visible(el.value).length,min=+(el.dataset.min||0),max=+(el.dataset.max||1e9);
    c.textContent=n+' chars (need '+min+'–'+max+')';c.className='count'+(n<min||n>max?' bad':'');
  }
  function preview(ta){
    var prev=ta.nextElementSibling;if(!prev||!prev.classList.contains('rt-preview'))return;
    // Nothing to preview without a link (the server would return nothing either).
    if(ta.value.indexOf('](')<0){prev.innerHTML='';return;}
    var fd=new FormData();fd.append('action','preview');fd.append('csrf',csrf);fd.append('text',ta.value);
    fd.append('min','0');fd.append('max','100000');
    fetch('/admin/',{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
      prev.innerHTML=j.links?'<strong style="font-size:12px;color:#6d665a">Preview:</strong> '+j.html:'';
      (j.errors||[]).forEach(function(m){var d=document.createElement('div');d.className='err';d.textContent=m;prev.appendChild(d)});
    }).catch(function(){});
  }
  function initFields(root){
    root.querySelectorAll('[data-min],[data-max]').forEach(function(el){
      if(el._inited)return;el._inited=true;el.addEventListener('input',function(){counter(el)});counter(el);
    });
    root.querySelectorAll('[data-rich]').forEach(function(ta){
      if(ta._rich)return;ta._rich=true;var t;
      ta.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){preview(ta)},400)});preview(ta);
    });
  }
  window.novaInitFields=function(root){initFields(root||document)};

  // Uploads (photos and logos) for every editor: big photos are shrunk in the
  // browser first so they fit the host's upload limit; the server re-checks
  // everything. Resolves to the server's JSON reply ({error} on failure).
  function shrink(file,o){return new Promise(function(res){
    var url=URL.createObjectURL(file),img=new Image();
    img.onload=function(){
      var w=img.naturalWidth,h=img.naturalHeight,s=Math.min(1,o.max/Math.max(w,h));
      URL.revokeObjectURL(url);
      // Too small (the server explains the size rule) or fine as it is: send the original.
      if(w<o.minW||h<o.minH||(o.keep&&s===1&&file.size<=o.maxBytes)){res(file);return;}
      var c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);
      var x=c.getContext('2d');
      if(o.type==='image/jpeg'){x.fillStyle='#0B0906';x.fillRect(0,0,c.width,c.height);}
      x.drawImage(img,0,0,c.width,c.height);c.toBlob(function(b){res(b||file)},o.type,.9);
    };
    img.onerror=function(){URL.revokeObjectURL(url);res(file)};img.src=url;
  })}
  function postJson(fd){
    fd.append('csrf',csrf);
    return fetch('/admin/?upload=1',{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){
      return r.json().catch(function(){return{error:'Upload failed (server error '+r.status+'). The file may be too large for the server — try a smaller one.'}});
    }).catch(function(){return{error:'Upload failed — check your connection and try again.'}});
  }
  window.novaPostJson=function(fields){var fd=new FormData();for(var k in fields)fd.append(k,fields[k]);return postJson(fd)};
  window.novaUpload=function(file,opts){
    var o=Object.assign({action:'upload_photo',field:'photo',kind:'',max:2400,minW:0,minH:0,type:'image/jpeg',keep:false,maxBytes:2097152},opts||{});
    if(!/^image\/(jpeg|png|webp)$/.test(file.type))return Promise.resolve({error:'“'+file.name+'” isn\'t a JPG, PNG or WebP image.'});
    return shrink(file,o).then(function(blob){
      if(blob.size>o.maxBytes)return{error:'“'+file.name+'” is '+(blob.size/1048576).toFixed(1)+' MB even after resizing; the server accepts up to '+(o.maxBytes/1048576).toFixed(1)+' MB.'};
      var fd=new FormData();fd.append('action',o.action);if(o.kind)fd.append('kind',o.kind);
      fd.append(o.field,blob,o.type==='image/png'?'upload.png':'upload.jpg');
      return postJson(fd);
    });
  };
  window.novaRefreshField=function(el){counter(el);preview(el)};
  document.addEventListener('click',function(ev){
    var btn=ev.target.closest('[data-insert-link]');if(!btn)return;
    var ta=btn.closest('.rt-tools').nextElementSibling,s=ta.selectionStart,e=ta.selectionEnd,sel=ta.value.slice(s,e);
    var text=sel||prompt('Link text (the words people will click):','');if(!text)return;
    var url=prompt('Link address — e.g. https://example.com, /work/project-slug, /about, /#services, mailto:name@x.com','https://');
    if(!url||url==='https://')return;
    url=encodeURI(url.trim()).replace(/%25([0-9A-F]{2})/gi,'%$1').replace(/\(/g,'%28').replace(/\)/g,'%29');
    text=text.replace(/[\[\]]/g,'');
    ta.setRangeText('['+text+']('+url+')',s,e,'end');ta.focus();ta.dispatchEvent(new Event('input'));
  });
  // This script sits at the top of <body> so editors can use the helpers above
  // while the page is still loading; fields get set up once it has.
  document.addEventListener('DOMContentLoaded',function(){initFields(document)});
})();
JS;
    echo <<<HTML
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>NOVA Content Manager</title><style>
body{font:15px/1.5 system-ui,sans-serif;background:#f5f3ef;color:#1b1814;margin:0}
header{background:#0B0906;color:#fff;padding:14px 24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}
header a{color:#e8c98a;text-decoration:none;margin-left:16px}
main{max-width:880px;margin:24px auto;padding:0 16px}
.card{background:#fff;border:1px solid #e4dfd6;border-radius:10px;padding:18px;margin-bottom:16px}
fieldset{border:1px solid #e4dfd6;border-radius:8px;padding:6px 14px 14px;margin:16px 0}legend{font-weight:700;padding:0 6px}
label{display:block;font-weight:600;margin:14px 0 4px}
input[type=text],input[type=number],input[type=password],textarea,select{width:100%;box-sizing:border-box;padding:9px;border:1px solid #cfc8bb;border-radius:6px;font:inherit}
textarea{min-height:90px}
.hint{color:#6d665a;font-size:13px}.count{font-size:12px;color:#6d665a;float:right;font-weight:400}.bad{color:#b3261e}
button,.btn{background:#0B0906;color:#fff;border:0;border-radius:6px;padding:10px 18px;font:inherit;cursor:pointer;text-decoration:none;display:inline-block}
.btn2{background:#fff;color:#1b1814;border:1px solid #cfc8bb}.small{padding:4px 10px;font-size:13px}.danger{background:#b3261e}
.rt-tools{display:flex;gap:10px;align-items:center;margin-bottom:6px;flex-wrap:wrap}
.rt-preview{background:#faf8f4;border:1px dashed #d8d0c2;border-radius:6px;padding:8px 10px;margin-top:6px;font-size:14px;min-height:1.5em}
.rt-preview:empty{display:none}.rt-preview a{color:#b3261e}.rt-preview .err{margin:6px 0 0}
.ok{background:#e6f4ea;border:1px solid #a8d5b5;padding:10px;border-radius:6px;margin-bottom:12px}
.err{background:#fdecea;border:1px solid #f2b8b5;padding:10px;border-radius:6px;margin-bottom:12px}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:8px;border-bottom:1px solid #eee}
.photo{display:grid;grid-template-columns:190px 1fr;gap:10px;margin-bottom:10px}
.sticky-save{position:sticky;bottom:0;background:#fff;padding:12px 0;margin:0;border-top:1px solid #eee;display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.btn-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
button,.btn{box-sizing:border-box;line-height:1.3}
.vh{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.upload-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px}.up-btn{margin:0;font-weight:400;display:inline-block}
.up-btn:focus-within{outline:2px solid #1b1814;outline-offset:2px}[data-upload-status].bad,[data-block-status].bad{color:#b3261e}
.block-btns{display:flex;gap:4px;flex:none}
</style></head><body data-csrf="$csrf"><script>$script</script>
<header><strong>NOVA Content Manager</strong><span>$nav</span></header><main>$body</main></body></html>
HTML;
    exit;
}
