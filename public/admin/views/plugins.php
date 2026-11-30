<?php
// Plugins & tracking (/content/plugins.json): ad and analytics pixels by ID,
// the cookie-bar text, site-verification meta tags and (admin only) custom code.
// The site loads pixels and consent-gated code only after a visitor presses
// Accept (src/lib/plugins.js + CookieBanner.jsx); verification tags are written
// into every page's <head> by seo.php.
if (!defined('NOVA_ADMIN')) { http_response_code(404); exit; }

/**
 * key => [label, example, exact pattern, pattern that finds the ID inside a pasted snippet, case, where to find it].
 * Keep the exact patterns in sync with ID_RULES in src/lib/plugins.js.
 */
const PLUGIN_IDS = [
    'gtm' => ['Google Tag Manager', 'GTM-XXXXXXX', '/^GTM-[A-Z0-9]{4,10}$/', '/\bGTM-[A-Z0-9]{4,10}\b/i', 'upper',
        'Tag Manager → your container → the ID at the top (GTM-…). If you use it, add GA4 / Google Ads inside Tag Manager and leave their boxes empty.'],
    'ga4' => ['Google Analytics 4', 'G-XXXXXXXXXX', '/^G-[A-Z0-9]{4,12}$/', '/\bG-[A-Z0-9]{4,12}\b/', 'upper',
        'Analytics → Admin → Data streams → your website → Measurement ID.'],
    'googleAds' => ['Google Ads tag', 'AW-123456789', '/^AW-[0-9]{6,12}$/', '/\bAW-[0-9]{6,12}\b/i', 'upper',
        'Google Ads → Goals → Conversions → Settings → Google tag → Tag ID (AW-…).'],
    'meta' => ['Meta Pixel (Facebook & Instagram)', '123456789012345', '/^[0-9]{10,20}$/', '/(?:fbq\(\s*[\'"]init[\'"]\s*,\s*[\'"]?|facebook\.com\/tr\?id=)([0-9]{10,20})/', '',
        'Meta Events Manager → Data sources → your pixel → Pixel ID.'],
    'tiktok' => ['TikTok Pixel', 'C4ABCDEFGH12345678IJ', '/^[A-Z0-9]{15,25}$/', '/ttq\.load\(\s*[\'"]([A-Z0-9]{15,25})[\'"]/i', 'upper',
        'TikTok Ads Manager → Tools → Events → Web events → your pixel → Pixel ID.'],
    'snap' => ['Snapchat Pixel', 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx', '/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/',
        '/snaptr\(\s*[\'"]init[\'"]\s*,\s*[\'"]([a-f0-9-]{36})[\'"]/i', 'lower', 'Snap Ads Manager → Events Manager → your pixel → Pixel ID.'],
    'linkedin' => ['LinkedIn Insight Tag', '1234567', '/^[0-9]{4,10}$/', '/_linkedin_partner_id\s*=\s*[\'"]?([0-9]{4,10})/', '',
        'Campaign Manager → Analyze → Insight Tag → Partner ID.'],
    'clarity' => ['Microsoft Clarity (heatmaps)', 'abcd1234ef', '/^[a-z0-9]{6,16}$/', '/(?:clarity\.ms\/tag\/|[\'"]script[\'"]\s*,\s*[\'"])([a-z0-9]{6,16})[\'"]?/i', 'lower',
        'Clarity → your project → Settings → Overview → Project ID.'],
];
const PLUGIN_CODE_MAX = 20000;
const PLUGIN_DEFAULT_BANNER = 'We use cookies to measure our ads and see how visitors use this site. You can accept or decline — the site works the same either way.';

/** Plugins with every key present (defaults for a site that has never saved this screen). */
function load_plugins(): array {
    $p = read_content('plugins.json');
    $out = ['bannerText' => PLUGIN_DEFAULT_BANNER, 'verification' => [], 'headCode' => '', 'bodyCode' => '', 'customNeedsConsent' => true];
    foreach (PLUGIN_IDS as $k => $_) $out[$k] = '';
    foreach ($out as $k => $v) if (array_key_exists($k, $p)) $out[$k] = $p[$k];
    return $out;
}

/** "GTM-ab12cd" or a whole pasted snippet → the ID, or null if none is found. */
function plugin_id(string $key, string $raw): ?string {
    [, , $exact, $find, $case] = PLUGIN_IDS[$key];
    $norm = function ($v) use ($case) { return $case === 'upper' ? strtoupper($v) : ($case === 'lower' ? strtolower($v) : $v); };
    $v = $norm(trim($raw));
    if (preg_match($exact, $v)) return $v;
    if (preg_match($find, $raw, $m)) { $v = $norm($m[1] ?? $m[0]); return preg_match($exact, $v) ? $v : null; }
    return null;
}

/** Verification tags textarea → [['name','content'], …]; problems are added to $errors. */
function parse_verification(string $text, array &$errors): array {
    $out = [];
    foreach (preg_split('/\n+/', clean_text($text)) as $line) {
        $line = trim($line);
        if ($line === '') continue;
        $attrs = [];
        if (preg_match('~^<meta\s+(.*?)\s*/?>$~is', $line, $m)) {
            preg_match_all('~([a-z-]+)\s*=\s*(["\'])(.*?)\2~i', $m[1], $all, PREG_SET_ORDER);
            foreach ($all as $a) $attrs[strtolower($a[1])] = $a[3];
        }
        $name = (string)($attrs['name'] ?? ''); $content = (string)($attrs['content'] ?? '');
        $short = mb_substr($line, 0, 60) . (len($line) > 60 ? '…' : '');
        if ($name === '' || $content === '') { $errors[] = "Verification tags: “{$short}” isn't a <meta name=\"…\" content=\"…\"> tag."; continue; }
        if (!nova_verification_name_ok($name)) { $errors[] = "Verification tags: “{$name}” isn't a site-verification tag (its name should end in verification, verify or validate.01)."; continue; }
        if (!nova_verification_content_ok($content)) { $errors[] = "Verification tags: the code in “{$short}” has unexpected characters."; continue; }
        $out[] = ['name' => $name, 'content' => $content];
    }
    if (count($out) > 10) $errors[] = 'Verification tags: up to 10.';
    return $out;
}

function save_plugins(array $in, bool $isAdmin): array {
    $cur = load_plugins();
    $p = $cur;
    $errors = [];
    foreach (PLUGIN_IDS as $k => [$label, $example]) {
        $raw = clean_text($in[$k] ?? '');
        if ($raw === '') { $p[$k] = ''; continue; }
        $id = plugin_id($k, $raw);
        if ($id === null) { $errors[] = "$label: that doesn't look like a $label ID (it looks like $example)."; $p[$k] = $raw; continue; }
        $p[$k] = $id;
    }
    $p['bannerText'] = clean_text($in['bannerText'] ?? '');
    $errors = array_merge($errors, rt_validate($p['bannerText'], 'Cookie bar text', 40, 300, case_slugs(), page_slugs()));
    $p['verification'] = parse_verification((string)($in['verification'] ?? ''), $errors);
    if ($isAdmin) {
        foreach (['headCode' => 'Code for the <head>', 'bodyCode' => 'Code before </body>'] as $k => $label) {
            $p[$k] = clean_text($in[$k] ?? '');
            if (len($p[$k]) > PLUGIN_CODE_MAX) $errors[] = "$label: up to " . PLUGIN_CODE_MAX . ' characters.';
            if ($p[$k] !== '' && strpos($p[$k], '<') === false) $errors[] = "$label: paste the code exactly as given, including its <script> tags.";
        }
        $p['customNeedsConsent'] = !empty($in['customNeedsConsent']);
    }
    if ($ve = version_error('plugins.json', $in['base_version'] ?? null)) array_unshift($errors, $ve);
    if (!$errors) { write_content('plugins.json', $p, 'Plugins & tracking saved'); audit('saved plugins & tracking'); }
    return [$errors, $p];
}

function view_plugins(?array $draft, bool $isAdmin): string {
    $p = $draft ?? load_plugins();
    $active = array_values(array_filter(array_keys(PLUGIN_IDS), function ($k) use ($p) { return ($p[$k] ?? '') !== ''; }));
    $custom = ($p['headCode'] ?? '') !== '' || ($p['bodyCode'] ?? '') !== '';
    $bar = $active || ($custom && !empty($p['customNeedsConsent']));
    $b = '<div class="card"><h2>Plugins &amp; tracking</h2>'
       . '<p class="hint">Paste just the ID — or the whole snippet the ad platform gives you, and the ID is picked out of it. Leave a box empty to switch that plugin off. '
       . 'Pixels start only after a visitor presses <strong>Accept</strong> in the cookie bar, so visitors who decline are never tracked.</p>'
       . '<p><strong>Now:</strong> ' . ($active ? e(implode(', ', array_map(function ($k) { return PLUGIN_IDS[$k][0]; }, $active))) : 'no pixels')
       . ' · cookie bar ' . ($bar ? '<span style="color:#1e7d3a">shown to new visitors</span>' : '<span class="hint">off (nothing to ask about)</span>') . '</p>'
       . '<form method="post">' . csrf_field() . version_field('plugins.json') . '<input type="hidden" name="action" value="save_plugins">'
       . '<fieldset><legend>Ad &amp; analytics pixels</legend><div class="two">';
    foreach (PLUGIN_IDS as $k => [$label, $example, , , , $where]) {
        $b .= '<div><label for="pl-' . $k . '">' . e($label) . '</label><input type="text" id="pl-' . $k . '" name="' . $k . '" value="' . e($p[$k] ?? '') . '" placeholder="' . e($example) . '" autocomplete="off" spellcheck="false">'
            . '<div class="hint">' . e($where) . '</div></div>';
    }
    $b .= '</div><p class="hint">This site changes pages without reloading. GA4 counts those page views by itself (Enhanced measurement → “Page changes based on browser history events”, on by default); '
        . 'Meta, TikTok and Snapchat get a page view from the site on every page change; in Tag Manager use a “History Change” trigger or the <code>nova_page_view</code> event.</p></fieldset>'

        . '<fieldset><legend>Cookie bar</legend>'
        . rich_field('bannerText', 'Text in the cookie bar', (string)($p['bannerText'] ?? ''), 40, 300,
            'Shown with Accept and Decline buttons to visitors who haven\'t chosen yet. If you add a privacy page, link it here, e.g. <code>[privacy policy](/privacy)</code>. Visitors can change their choice with “Cookie settings” in the footer.')
        . '</fieldset>'

        . '<fieldset><legend>Site verification tags</legend>'
        . '<label for="pl-ver">One tag per line</label><textarea id="pl-ver" name="verification" rows="3" style="min-height:0" spellcheck="false" placeholder="&lt;meta name=&quot;facebook-domain-verification&quot; content=&quot;abc123…&quot; /&gt;">'
        . e(implode("\n", array_map(function ($v) { return '<meta name="' . $v['name'] . '" content="' . $v['content'] . '" />'; }, (array)($p['verification'] ?? []))))
        . '</textarea><div class="hint">For proving you own the domain: Meta (domain verification), Google Search Console, Pinterest, Bing… Only verification tags are accepted. They are added to every page for search engines and ad platforms.</div></fieldset>'

        . '<fieldset><legend>Custom code (admin only)</legend>';
    if ($isAdmin) {
        $b .= '<p class="hint"><strong>Careful:</strong> this code runs on every page of the live site. A wrong paste can break or slow the site — if that happens, empty these boxes and save, or restore an earlier version in History.</p>'
            . '<label for="pl-head">Code for the &lt;head&gt;</label><textarea id="pl-head" name="headCode" rows="5" spellcheck="false" style="font-family:ui-monospace,Menlo,monospace;font-size:13px">' . e($p['headCode'] ?? '') . '</textarea>'
            . '<label for="pl-body">Code before &lt;/body&gt;</label><textarea id="pl-body" name="bodyCode" rows="5" spellcheck="false" style="font-family:ui-monospace,Menlo,monospace;font-size:13px">' . e($p['bodyCode'] ?? '') . '</textarea>'
            . '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="customNeedsConsent" value="1" style="width:auto"' . (!empty($p['customNeedsConsent']) ? ' checked' : '') . '> '
            . 'Load only after the visitor presses Accept (keep this on for any tracking or advertising code)</label>';
    } else {
        $b .= '<p class="hint">Only an admin can add or change custom code. ' . ($custom ? 'Custom code is set (' . len((string)$p['headCode']) . ' + ' . len((string)$p['bodyCode']) . ' characters).' : 'None is set.') . '</p>';
    }
    return $b . '</fieldset><p class="sticky-save"><button>Save &amp; publish</button> <a class="btn btn2" href="/" target="_blank">View site</a></p></form></div>'
        . '<style>.two{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}@media(max-width:640px){.two{grid-template-columns:1fr}}</style>';
}
