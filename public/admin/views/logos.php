<?php
// Client logos. Files are made by upload_logo() (photos.php); the logo manager
// below names, orders and removes them. Two kinds of list use it:
//   • the home page strip — /content/logos.json, on its own screen (Admin → Client logos)
//   • each page's own strip — the page's "logos" in pages.json, in the page editor
// Nothing changes on the site until Save.
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

const MAX_LOGOS = 40;

function logo_row(array $l): string {
    $id = (string)($l['id'] ?? '');
    $src = $id !== '' ? ' src="/uploads/' . e($id) . '.png"' : '';
    return '<div class="logo-row" data-logo>'
        . '<input type="hidden" name="logo_id[]" value="' . e($id) . '">'
        . '<figure class="logo-tile on-site"><img alt=""' . $src . '><figcaption>On the site</figcaption></figure>'
        . '<figure class="logo-tile file"><img alt=""' . $src . '><figcaption>Your file</figcaption></figure>'
        . '<div class="logo-name"><label>Client name <span class="hint">(alt text)</span></label>'
        . '<input type="text" name="logo_name[]" value="' . e($l['name'] ?? '') . '" data-min="2" data-max="60"></div>'
        . '<span class="block-btns"><button type="button" class="btn2 small" data-logo-move="-1" aria-label="Move logo up">↑</button>'
        . '<button type="button" class="btn2 small" data-logo-move="1" aria-label="Move logo down">↓</button>'
        . '<button type="button" class="btn2 small" data-logo-remove aria-label="Remove this logo">✕</button></span>'
        . '</div>';
}

/** [id, name] pairs posted by the logo manager, in order, without blanks. */
function posted_logo_rows(array $in): array {
    $ids = array_values((array)($in['logo_id'] ?? []));
    $names = array_values((array)($in['logo_name'] ?? []));
    $rows = [];
    foreach ($ids as $i => $id) {
        $id = clean_text($id);
        if ($id !== '') $rows[] = [$id, str_replace("\n", ' ', clean_text($names[$i] ?? ''))];
    }
    return $rows;
}

/**
 * Validate a posted logo list (no write). Returns [$errors, $list].
 * $versionField: the form field holding the logos.json version it was opened with (null for a page's own list).
 */
function check_logos(array $in, ?string $versionField = 'base_version'): array {
    $errors = []; $list = []; $seen = [];
    foreach (posted_logo_rows($in) as $i => [$id, $name]) {
        if (isset($seen[$id])) continue;
        $seen[$id] = true;
        if (!nova_logo_id_ok($id) || !is_file(ROOT . "/uploads/$id.png")) {
            $errors[] = 'Logo ' . ($i + 1) . ($name !== '' ? " ($name)" : '') . ': the file is missing on the server. Remove it and upload it again.';
            continue;
        }
        $label = 'Logo ' . (count($list) + 1) . ($name !== '' ? " ($name)" : '');
        if (len($name) < 2 || len($name) > 60) $errors[] = "$label: client name must be 2–60 characters.";
        if (strpos($name, '](') !== false) $errors[] = "$label: links aren't allowed in the client name.";
        $size = @getimagesize(ROOT . "/uploads/$id.png");
        $list[] = ['id' => $id, 'name' => $name, 'w' => (int)($size[0] ?? 0), 'h' => (int)($size[1] ?? 0), 'webp' => is_file(ROOT . "/uploads/$id.webp")];
    }
    if (count($list) > MAX_LOGOS) $errors[] = 'Up to ' . MAX_LOGOS . ' logos fit the strip. Remove ' . (count($list) - MAX_LOGOS) . '.';
    if ($versionField !== null && ($ve = version_error('logos.json', $in[$versionField] ?? null))) array_unshift($errors, $ve);
    return [$errors, $list];
}

function write_logos(array $list): void {
    write_content('logos.json', $list, 'Client logos saved (' . count($list) . ')');
    audit('saved client logos (' . count($list) . ')');
    cleanup_logo_files();
}

/** Admin → Client logos. */
function save_logos(array $in): array {
    [$errors, $list] = check_logos($in);
    if (!$errors) write_logos($list);
    return [$errors, $list];
}

/** Upload button + logo rows + their script. Used inside a form; posts logo_id[] and logo_name[]. */
function logo_manager(array $logos): string {
    $b = '<div data-logo-manager data-max-bytes="' . upload_limit_bytes() . '">'
       . '<div class="upload-row"><label class="btn2 up-btn">⬆ Upload logos<input type="file" multiple accept="image/png,image/webp,image/jpeg" data-logo-upload class="vh"></label>'
       . '<span class="hint" data-logo-status role="status">Best: PNG with a transparent background. A logo on plain white (or one plain colour) works too — the background is removed. You can choose several files at once.</span></div>'
       . '<div class="logo-list" data-logo-list>';
    foreach ($logos as $l) $b .= logo_row($l);
    $b .= '</div><p class="hint" data-logo-empty' . ($logos ? ' hidden' : '') . '>No logos yet — the strip shows the client names from “Home page text”.</p>'
        . '<template data-logo-template>' . logo_row(['id' => '', 'name' => '']) . '</template></div>';
    return $b . <<<'HTML'
<style>
.logo-row{display:grid;grid-template-columns:150px 150px 1fr auto;gap:12px;align-items:center;border:1px solid #e4dfd6;border-radius:8px;padding:10px 12px;margin:10px 0;background:#fdfcfa}
.logo-row.is-new{border-color:#e8c98a;background:#fffaf0}
.logo-tile{margin:0;height:76px;border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:6px;box-sizing:border-box}
.logo-tile img{max-width:100%;max-height:40px;object-fit:contain}
.logo-tile figcaption{font-size:11px;line-height:1}
.logo-tile.on-site{background:#0A0806}.logo-tile.on-site figcaption{color:#b8ac8c}
.logo-tile.on-site img{filter:brightness(0) invert(.88) sepia(.3)}
.logo-tile.file{background:repeating-conic-gradient(#e9e5dd 0 25%,#fff 0 50%) 0 0/16px 16px}.logo-tile.file figcaption{color:#6d665a}
.logo-name label{margin-top:0}
[data-logo-status].bad{color:#b3261e}
@media(max-width:640px){.logo-row{grid-template-columns:1fr 1fr}.logo-name{grid-column:1/-1}}
</style>
<script>
(function(){
  var root=document.querySelector('[data-logo-manager]');if(!root)return;
  var box=root.querySelector('[data-logo-list]'),tpl=root.querySelector('[data-logo-template]'),empty=root.querySelector('[data-logo-empty]');
  var input=root.querySelector('[data-logo-upload]'),st=root.querySelector('[data-logo-status]');
  var maxBytes=+root.dataset.maxBytes||2097152;
  function say(m,bad){st.textContent=m;st.classList.toggle('bad',!!bad)}
  function sync(){empty.hidden=!!box.querySelector('[data-logo]')}
  box.addEventListener('click',function(e){
    var r=e.target.closest('[data-logo]');if(!r)return;
    if(e.target.closest('[data-logo-remove]')){r.remove();sync();say('Removed from the list. Press Save to update the site.');return;}
    var b=e.target.closest('[data-logo-move]');if(!b)return;
    var m=b.getAttribute('data-logo-move');
    if(m==='-1'&&r.previousElementSibling)box.insertBefore(r,r.previousElementSibling);
    if(m==='1'&&r.nextElementSibling)box.insertBefore(r.nextElementSibling,r);
  });
  // "acme-logo_white.png" → "acme white" as a starting point for the client name.
  function nameFrom(f){return f.name.replace(/\.[a-z0-9]+$/i,'').replace(/[-_]+/g,' ').replace(/\blogo\b/ig,'').replace(/\s+/g,' ').trim().slice(0,60)}
  function addRow(j,file){
    var r=tpl.content.firstElementChild.cloneNode(true);r.classList.add('is-new');
    r.querySelector('input[type=hidden]').value=j.id;
    r.querySelectorAll('img').forEach(function(i){i.src=j.url});
    var name=r.querySelector('input[type=text]');name.value=nameFrom(file);
    box.appendChild(r);window.novaInitFields(r);sync();return name;
  }
  input.addEventListener('change',function(){
    var files=[].slice.call(input.files),done=0,failed=[],first=null;
    if(!files.length)return;input.disabled=true;
    files.reduce(function(p,f,i){return p.then(function(){
      say('Uploading '+(i+1)+' of '+files.length+'…');
      return window.novaUpload(f,{action:'upload_logo',field:'logo',type:'image/png',max:2000,keep:true,maxBytes:maxBytes}).then(function(j){
        if(j.error){failed.push('“'+f.name+'”: '+j.error);return;}
        var n=addRow(j,f);first=first||n;done++;
      });
    })},Promise.resolve()).then(function(){
      input.value='';input.disabled=false;
      var msg=done?done+' logo'+(done>1?'s':'')+' added below. Check each client name, then press Save.':'';
      say((msg+(failed.length?' Not added — '+failed.join(' '):'')).trim(),failed.length>0);
      if(first)first.focus();
    });
  });
})();
</script>
HTML;
}

function view_logos(?array $draft): string {
    return '<div class="card"><h2>Client logos</h2>'
       . '<p class="hint">These scroll in the “Trusted by leading brands” strip on the home page, in this order. '
       . 'While at least one logo is saved they replace the client names; remove them all to show the names again. '
       . 'Every logo is shown in one light colour so they all sit well on the dark design (see “On the site”). '
       . 'Other pages have their own logos: add them in each page’s editor (Pages → Edit → Client logos on this page).</p>'
       . '<form method="post" id="logo-form">' . csrf_field() . version_field('logos.json') . '<input type="hidden" name="action" value="save_logos">'
       . logo_manager($draft ?? nova_load_logos(ROOT))
       . '<p class="sticky-save"><button>Save &amp; publish</button> <span class="hint">New uploads appear on the site after you save. Up to ' . MAX_LOGOS . ' logos.</span></p></form></div>';
}
