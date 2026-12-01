<?php
// ─────────────────────────────────────────
//  Uploads: photos (page heroes, Photo blocks, case studies) and client logos.
//  Photos: the admin's browser first shrinks them to at most 2400px (so they
//  fit the host's upload limit), then upload_photo():
//    • accepts only real JPEG / PNG / WebP images (checked by content, not name)
//    • requires a minimum size for the use (hero 1400×600, other photos 800×450)
//    • fixes phone rotation (EXIF), then re-encodes it with GD into
//      /uploads/up-<random>-<width>.jpg (+ .webp) at 420/800/1400/2000 px.
//  Logos: upload_logo() removes a plain background (white, or any single
//  colour), trims empty edges and saves /uploads/logo-<random>.png (+ .webp)
//  at most 480×160 px, keeping transparency.
//  Re-encoding means the uploaded file itself is never stored: no hidden
//  data (GPS location, camera details) and nothing that could run as code.
//  /uploads/.htaccess serves only those generated files.
//  Requests come from the editors as JSON (index.php?upload=1).
// ─────────────────────────────────────────
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

/** Minimum size per use: [width, height, what the rule is for]. */
const UPLOAD_KINDS = ['hero' => [1400, 600, 'Hero backgrounds'], 'photo' => [800, 450, 'Photos']];
const UPLOAD_MAX_PIXELS = 16000000; // ≈ 4900×3265; keeps GD memory use safe on shared hosting
const UPLOAD_MAX_COUNT = 150;
const LOGO_MAX_W = 480, LOGO_MAX_H = 160, LOGO_MIN_SIDE = 120, LOGO_MAX_FILES = 200;
const UPLOAD_HTACCESS = <<<'HTA'
# Files uploaded in /admin. Only the generated photo sizes (up-<id>-<width>.jpg/.webp)
# and logos (logo-<id>.png/.webp) are served; nothing in this folder can run as code.
<IfModule mod_mime.c>
  RemoveHandler .php .phtml .php3 .php4 .php5 .php7 .php8 .phar .pl .py .cgi .shtml
  RemoveType .php .phtml .php3 .php4 .php5 .php7 .php8 .phar
</IfModule>
<FilesMatch "^(?!(up-[a-f0-9]{10}-[0-9]{3,4}\.(jpg|webp)|logo-[a-f0-9]{10}\.(png|webp))$)">
  Require all denied
</FilesMatch>

HTA;

function upload_error(string $msg): array { return ['error' => $msg]; }

/** Free a GD image. From PHP 8 images free themselves (imagedestroy is deprecated in 8.5, and a notice would break the JSON reply). */
function img_free($im): void { if (PHP_VERSION_ID < 80000) imagedestroy($im); }

/** Create /uploads with its protective .htaccess (and keep that file current). */
function ensure_upload_dir(): ?string {
    $dir = ROOT . '/uploads';
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) return 'Could not create the uploads folder on the server (check folder permissions).';
    if (trim((string)@file_get_contents("$dir/.htaccess")) !== trim(UPLOAD_HTACCESS)) @file_put_contents("$dir/.htaccess", UPLOAD_HTACCESS);
    return is_writable($dir) ? null : 'The uploads folder is not writable on the server (check folder permissions).';
}

/** Checks shared by photos and logos. Returns ['tmp', 'info', 'load'] or ['error']. */
function upload_check(array $file, string $what): array {
    if (!function_exists('imagecreatetruecolor')) {
        return upload_error('This server can\'t process images yet: turn on the PHP "gd" extension (cPanel → Select PHP Version → Extensions).');
    }
    $err = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) return upload_error("The $what is larger than the server accepts (" . ini_get('upload_max_filesize') . "). Use a smaller file.");
    if ($err === UPLOAD_ERR_NO_FILE) return upload_error("Choose a $what to upload.");
    if ($err !== UPLOAD_ERR_OK || !is_uploaded_file((string)($file['tmp_name'] ?? ''))) return upload_error("The upload didn't arrive completely (code $err). Please try again.");
    $info = @getimagesize($file['tmp_name']);
    $types = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng'];
    if (function_exists('imagecreatefromwebp')) $types[IMAGETYPE_WEBP] = 'imagecreatefromwebp';
    if (!$info || !isset($types[$info[2]])) return upload_error("That file isn't a JPG, PNG or WebP " . ($what === 'logo' ? 'image' : 'photo') . '.');
    [$w, $h] = $info;
    if ($w * $h > UPLOAD_MAX_PIXELS) return upload_error("This $what is very large ({$w}×{$h} px). Resize it to under 4900 px wide and try again.");
    if ($dirErr = ensure_upload_dir()) return upload_error($dirErr);
    return ['tmp' => $file['tmp_name'], 'info' => $info, 'load' => $types[$info[2]]];
}

/** Turn an uploaded photo into site-ready sizes. $kind: 'hero' or 'photo'. Returns ['id','thumb','widths','webp'] or ['error']. */
function upload_photo(array $file, string $kind = 'hero'): array {
    [$minW, $minH, $what] = UPLOAD_KINDS[$kind] ?? UPLOAD_KINDS['hero'];
    $c = upload_check($file, 'photo');
    if (isset($c['error'])) return $c;
    if (count(upload_ids()) >= UPLOAD_MAX_COUNT) return upload_error('There are already ' . UPLOAD_MAX_COUNT . ' uploaded photos. Ask an admin to delete unused ones first.');

    @ini_set('memory_limit', '256M');
    $src = @$c['load']($c['tmp']);
    if (!$src) return upload_error('That photo couldn\'t be read. Try saving it again as JPG.');

    // Phone photos store their rotation separately; apply it so the photo isn't sideways.
    if ($c['info'][2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $o = (int)(@exif_read_data($c['tmp'])['Orientation'] ?? 1);
        $angle = [3 => 180, 6 => 270, 8 => 90][$o] ?? 0;
        if ($angle && ($rot = imagerotate($src, $angle, 0))) { img_free($src); $src = $rot; }
    }
    $w = imagesx($src); $h = imagesy($src);
    if ($w < $minW || $h < $minH) {
        img_free($src);
        return upload_error("This photo is {$w}×{$h} px. $what need at least {$minW}×{$minH} px to stay sharp on large screens.");
    }

    $id = 'up-' . bin2hex(random_bytes(5));
    $webp = function_exists('imagewebp');
    $made = [];
    foreach (NOVA_PHOTO_WIDTHS as $tw) {
        if ($tw > $w) continue;
        $th = max(1, (int)round($h * $tw / $w));
        $dst = imagecreatetruecolor($tw, $th);
        imagefill($dst, 0, 0, imagecolorallocate($dst, 11, 9, 6)); // transparent PNG areas → site background
        imagecopyresampled($dst, $src, 0, 0, 0, 0, $tw, $th, $w, $h);
        imageinterlace($dst, true);
        $base = ROOT . "/uploads/$id-$tw";
        $ok = imagejpeg($dst, "$base.jpg", 82) && (!$webp || imagewebp($dst, "$base.webp", 80));
        img_free($dst);
        if (!$ok) {
            img_free($src);
            foreach (glob(ROOT . "/uploads/$id-*") ?: [] as $f) @unlink($f);
            return upload_error('The server could not save the photo (disk full or no permission).');
        }
        $made[] = $tw;
    }
    img_free($src);
    audit("uploaded photo $id ({$w}×{$h}, $kind)");
    return ['id' => $id, 'thumb' => nova_photo_url($id, 420), 'widths' => $made, 'webp' => $webp];
}

// ---------- logos ----------

/** New transparent canvas holding $src (or the part x,y,w,h of it) scaled to fit $maxW×$maxH (never enlarged). */
function logo_fit($src, int $maxW, int $maxH, ?array $part = null) {
    [$x, $y, $w, $h] = $part ?? [0, 0, imagesx($src), imagesy($src)];
    $s = min(1, $maxW / $w, $maxH / $h);
    $tw = max(1, (int)round($w * $s)); $th = max(1, (int)round($h * $s));
    $dst = imagecreatetruecolor($tw, $th);
    imagealphablending($dst, false);
    imagesavealpha($dst, true);
    imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
    imagecopyresampled($dst, $src, 0, 0, $x, $y, $tw, $th, $w, $h);
    return $dst;
}

/** [r, g, b, alpha 0 (opaque)…127 (clear)] of one pixel. */
function logo_px($im, int $x, int $y): array {
    $c = imagecolorat($im, $x, $y);
    return [($c >> 16) & 0xFF, ($c >> 8) & 0xFF, $c & 0xFF, ($c >> 24) & 0x7F];
}

/**
 * The logo's background: null = already transparent, [r,g,b] = one plain colour,
 * false = can't tell (e.g. a photo). Looks at the corners and ~120 points around the edge.
 */
function logo_background($im) {
    $w = imagesx($im); $h = imagesy($im);
    $edge = [];
    for ($i = 0; $i < 30; $i++) {
        $x = (int)round($i * ($w - 1) / 29); $y = (int)round($i * ($h - 1) / 29);
        array_push($edge, logo_px($im, $x, 0), logo_px($im, $x, $h - 1), logo_px($im, 0, $y), logo_px($im, $w - 1, $y));
    }
    $corners = [logo_px($im, 0, 0), logo_px($im, $w - 1, 0), logo_px($im, 0, $h - 1), logo_px($im, $w - 1, $h - 1)];
    $clear = function ($p) { return $p[3] >= 100; };
    if (count(array_filter($corners, $clear)) >= 3 || count(array_filter($edge, $clear)) >= 0.6 * count($edge)) return null;
    if (array_filter($corners, function ($p) { return $p[3] > 20; })) return false;
    $bg = [];
    for ($i = 0; $i < 3; $i++) {
        $ch = array_column($corners, $i);
        if (max($ch) - min($ch) > 40) return false;
        $bg[] = (int)round(array_sum($ch) / 4);
    }
    // Most of the edge must be that colour too (a logo may touch the edge here and there; a photo won't match).
    $same = array_filter($edge, function ($p) use ($bg) { return $p[3] <= 20 && max(abs($p[0] - $bg[0]), abs($p[1] - $bg[1]), abs($p[2] - $bg[2])) <= 40; });
    return count($same) >= 0.6 * count($edge) ? $bg : false;
}

/**
 * Makes the background colour $bg transparent and returns the bounding box
 * [x, y, w, h] of what is left (null if nothing is). With $bg = null only the
 * box is measured. Opacity follows how far a pixel is from the background,
 * scaled to this logo's own colours: the logo's typical colour becomes fully
 * solid (so a red or pale logo doesn't turn see-through) while anti-aliased
 * edges stay soft; edge colours are un-blended from the background.
 */
function logo_clean($im, ?array $bg): ?array {
    $w = imagesx($im); $h = imagesy($im);
    $x0 = $w; $y0 = $h; $x1 = -1; $y1 = -1;
    if ($bg) {
        $hist = array_fill(0, 256, 0); $n = 0;
        for ($y = 0; $y < $h; $y++) for ($x = 0; $x < $w; $x++) {
            $c = imagecolorat($im, $x, $y);
            $d = max(abs((($c >> 16) & 0xFF) - $bg[0]), abs((($c >> 8) & 0xFF) - $bg[1]), abs(($c & 0xFF) - $bg[2]));
            if ($d > 24) { $hist[$d]++; $n++; }
        }
        if (!$n) return null;
        // The logo's typical distance from the background: 90th percentile of its pixels.
        for ($d = 25, $seen = 0; $d < 255 && ($seen += $hist[$d]) < 0.9 * $n; $d++);
        $span = max(20.0, $d * 0.85 - 10);
        imagealphablending($im, false);
    }
    for ($y = 0; $y < $h; $y++) {
        for ($x = 0; $x < $w; $x++) {
            $c = imagecolorat($im, $x, $y);
            $op = (127 - (($c >> 24) & 0x7F)) / 127;
            if ($bg) {
                $r = ($c >> 16) & 0xFF; $g = ($c >> 8) & 0xFF; $b = $c & 0xFF;
                $k = min(1.0, max(0.0, (max(abs($r - $bg[0]), abs($g - $bg[1]), abs($b - $bg[2])) - 10) / $span));
                if ($k > 0 && $k < 1) {
                    $r = max(0, min(255, (int)round(($r - $bg[0]) / $k + $bg[0])));
                    $g = max(0, min(255, (int)round(($g - $bg[1]) / $k + $bg[1])));
                    $b = max(0, min(255, (int)round(($b - $bg[2]) / $k + $bg[2])));
                }
                $op *= $k;
                imagesetpixel($im, $x, $y, imagecolorallocatealpha($im, $r, $g, $b, 127 - (int)round($op * 127)));
            }
            if ($op > 0.06) {
                if ($x < $x0) $x0 = $x; if ($x > $x1) $x1 = $x;
                if ($y < $y0) $y0 = $y; if ($y > $y1) $y1 = $y;
            }
        }
    }
    return $x1 < 0 ? null : [$x0, $y0, $x1 - $x0 + 1, $y1 - $y0 + 1];
}

/** Logo files on disk (ids), newest first. */
function logo_file_ids(): array {
    $files = glob(ROOT . '/uploads/logo-*.png') ?: [];
    usort($files, function ($a, $b) { return filemtime($b) <=> filemtime($a); });
    return array_values(array_filter(array_map(function ($f) { return basename($f, '.png'); }, $files), 'nova_logo_id_ok'));
}

/**
 * The image work behind upload_logo(): GD image in → ['im' => trimmed logo with a
 * transparent background, at most LOGO_MAX_W×LOGO_MAX_H] or ['error'].
 */
function logo_process($src): array {
    $w = imagesx($src); $h = imagesy($src);
    if (!imageistruecolor($src)) imagepalettetotruecolor($src);
    imagealphablending($src, false);
    imagesavealpha($src, true);

    // Find the background and the logo's edges on a small copy (quick to scan) …
    $work = logo_fit($src, 960, 320);
    $k = $w / imagesx($work);
    $bg = logo_background($work);
    $box = $bg === false ? null : logo_clean($work, $bg);
    img_free($work);
    if ($bg === false) return upload_error('Couldn\'t tell this logo from its background. Use a PNG with a transparent background, or the logo on plain white.');
    if (!$box) return upload_error('This image looks empty after removing its background. Check the file.');
    // … then cut the logo from the original, so it keeps its full sharpness, and clear the background at the final size.
    $x0 = max(0, (int)floor(($box[0] - 1) * $k)); $y0 = max(0, (int)floor(($box[1] - 1) * $k));
    $x1 = min($w, (int)ceil(($box[0] + $box[2] + 1) * $k)); $y1 = min($h, (int)ceil(($box[1] + $box[3] + 1) * $k));
    $logo = logo_fit($src, LOGO_MAX_W, LOGO_MAX_H, [$x0, $y0, $x1 - $x0, $y1 - $y0]);
    if ($bg) logo_clean($logo, $bg);
    $lw = imagesx($logo); $lh = imagesy($logo);
    if (max($lw, $lh) < 60) { img_free($logo); return upload_error("Once its empty edges are removed this logo is only {$lw}×{$lh} px. Use a bigger file."); }
    return ['im' => $logo];
}

/** Turn an uploaded logo into a transparent PNG (+ WebP). Returns ['id','url','w','h','webp'] or ['error']. */
function upload_logo(array $file): array {
    $c = upload_check($file, 'logo');
    if (isset($c['error'])) return $c;
    [$w, $h] = $c['info'];
    if (max($w, $h) < LOGO_MIN_SIDE) return upload_error("This logo is only {$w}×{$h} px. Use a bigger file (at least 300 px wide) so it stays sharp.");
    if (count(logo_file_ids()) >= LOGO_MAX_FILES) return upload_error('Too many logo files are stored. Save the logo list (unused files are cleared after a day) and try again tomorrow.');

    @ini_set('memory_limit', '256M');
    $src = @$c['load']($c['tmp']);
    if (!$src) return upload_error('That logo couldn\'t be read. Try saving it again as PNG.');
    $r = logo_process($src);
    if (isset($r['error'])) return $r;
    $logo = $r['im'];
    $lw = imagesx($logo); $lh = imagesy($logo);

    $id = 'logo-' . bin2hex(random_bytes(5));
    $base = ROOT . "/uploads/$id";
    $webp = function_exists('imagewebp');
    $ok = imagepng($logo, "$base.png", 9) && (!$webp || imagewebp($logo, "$base.webp", 90));
    img_free($logo);
    if (!$ok) {
        @unlink("$base.png"); @unlink("$base.webp");
        return upload_error('The server could not save the logo (disk full or no permission).');
    }
    audit("uploaded logo $id ({$lw}×{$lh})");
    return ['id' => $id, 'url' => "/uploads/$id.png", 'w' => $lw, 'h' => $lh, 'webp' => $webp];
}

/**
 * Delete logo files that neither the home strip nor any page uses, once they are a
 * day old (so uploads not saved yet, and a same-day History restore, still work).
 */
function cleanup_logo_files(): void {
    $keep = array_column(read_content('logos.json'), 'id');
    foreach (load_pages() as $p) $keep = array_merge($keep, array_column((array)($p['logos'] ?? []), 'id'));
    foreach (logo_file_ids() as $id) {
        if (in_array($id, $keep, true) || time() - (int)@filemtime(ROOT . "/uploads/$id.png") < 86400) continue;
        @unlink(ROOT . "/uploads/$id.png"); @unlink(ROOT . "/uploads/$id.webp");
    }
}

// ---------- photos in use ----------

/** Pages and case studies that use photo $id. */
function photo_used_by(string $id): array {
    $hits = [];
    foreach (load_pages() as $p) {
        $used = ($p['hero']['image'] ?? '') === $id;
        foreach ($p['blocks'] ?? [] as $b) if (($b['type'] ?? '') === 'image' && ($b['image'] ?? '') === $id) $used = true;
        if ($used) $hits[] = $p['title'] . ' (/' . $p['slug'] . ')';
    }
    foreach (read_content('work.json') as $c) {
        if (in_array($id, array_column($c['photos'] ?? [], 'id'), true)) $hits[] = 'Case study: ' . ($c['project'] ?? '') . ' (/work/' . ($c['slug'] ?? '') . ')';
    }
    foreach (read_content('news.json') as $n) {
        if (($n['photo']['id'] ?? '') === $id) $hits[] = 'News: ' . ($n['title'] ?? '') . ' (/news/' . ($n['slug'] ?? '') . ')';
    }
    return $hits;
}

/** Delete an uploaded photo (admin only, checked by the caller). Returns an error or null. */
function delete_photo(string $id): ?string {
    if (nova_photo_dir($id) !== 'uploads' || !nova_photo(ROOT, $id)) return 'Unknown photo.';
    if ($used = photo_used_by($id)) return 'This photo is still used on: ' . implode('; ', $used) . '. Choose another photo there first.';
    foreach (glob(ROOT . "/uploads/$id-*") ?: [] as $f) @unlink($f);
    audit("deleted photo $id");
    return null;
}
