<?php
// ─────────────────────────────────────────
//  SEO router (all non-file URLs land here via .htaccess).
//  Serves the built React app (index.html) with each page's own
//  <title>, description, canonical, social tags and JSON-LD, plus a
//  crawlable text version of the page inside <div class="ssr">.
//  Visitors with JS never see that block (index.html hides it and
//  React replaces it); crawlers and link previews read it.
//  Content comes from /content/*.json (edited via /admin) — no rebuild.
//  Works on PHP 7.4+.
// ─────────────────────────────────────────
require __DIR__ . '/admin/richtext.php';
require __DIR__ . '/admin/shared.php';

$site = 'https://novaadv.com';
$html = @file_get_contents(__DIR__ . '/index.html');
if ($html === false) { http_response_code(500); exit('index.html missing'); }

$load = function ($f) { return json_decode((string)@file_get_contents(__DIR__ . "/content/$f"), true) ?: []; };
$seo  = $load('seo.json');
$work = $load('work.json');
$home = $load('home.json');
$plugins = $load('plugins.json');
$pages = nova_enabled_pages(__DIR__);
$e = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); };
$rich = function ($s) { return rt_to_html((string)$s); };
/** A live page by slug, or null. */
$findPage = function ($slug) use ($pages) { foreach ($pages as $p) if ($p['slug'] === $slug) return $p; return null; };

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
// One URL per page: /work/x/ -> /work/x (also handled in .htaccess).
if ($path !== '/' && substr($path, -1) === '/') {
    header('Location: ' . rtrim($path, '/'), true, 301);
    exit;
}

$h     = $seo['home'] ?? [];
$title = $h['title'] ?? 'NOVA';
$desc  = $h['description'] ?? '';
$image = $h['ogImage'] ?? '/og-image.jpg';
$body  = '';
$ld    = [];
$status = 200;

$site_text = nova_load_site(__DIR__);
$org = [
    '@context' => 'https://schema.org', '@type' => ['Organization', 'LocalBusiness'],
    'name' => 'NOVA Marketing & Events', 'url' => $site . '/', 'logo' => $site . '/favicon.svg',
    'image' => $site . $image, 'email' => 'info@novaadv.com', 'telephone' => '+201299911031',
    'description' => $desc, 'openingHours' => 'Su-Th 09:00-18:00',
    'address' => ['@type' => 'PostalAddress', 'streetAddress' => '3/B, Masr El Taamir Buildings, Zahraa El Maadi',
                  'addressLocality' => 'Cairo', 'addressCountry' => 'EG'],
];
$text = function ($s) use ($rich) { return '<p>' . $rich($s) . '</p>'; };
$faqLd = function (array $faqs) { return ['@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => array_map(function ($f) {
    return ['@type' => 'Question', 'name' => $f['q'] ?? '', 'acceptedAnswer' => ['@type' => 'Answer', 'text' => rt_strip((string)($f['a'] ?? ''))]];
}, $faqs)]; };
/** A live page's address, or null (links to hidden pages aren't shown). */
$liveHref = function ($to) use ($findPage, $work) {
    $to = (string)$to;
    if (preg_match('#^https?://#', $to) || in_array($to, ['/', '/work', '/contact'], true)) return $to;
    if (preg_match('#^/work/([a-z0-9-]+)$#', $to, $m)) return in_array($m[1], array_column($work, 'slug'), true) ? $to : null;
    return $findPage(ltrim($to, '/')) ? $to : null;
};
$caseList = function (array $cases) use ($e, $rich) {
    $b = '<ul>';
    foreach ($cases as $c) $b .= '<li><a href="/work/' . $e($c['slug']) . '">' . $e($c['client']) . ' — ' . $e($c['project']) . '</a>' . (!empty($c['result']) ? ' ' . $rich($c['result']) : '') . '</li>';
    return $b . '</ul>';
};

if ($path === '/') {
    $ld[] = $org;
    $ld[] = ['@context' => 'https://schema.org', '@type' => 'WebSite', 'name' => 'NOVA Marketing & Events', 'url' => $site . '/'];
    $hm = $site_text['home'] ?? [];
    $body .= '<h1>' . $e($hm['title'] ?? $title) . '</h1>' . (!empty($hm['text']) ? $text($hm['text']) : '')
           . '<p><a href="/contact">' . $e($hm['button'] ?? 'Talk to our team') . '</a></p><p>' . $e($hm['tagline'] ?? '') . '</p>';
    $logos = nova_load_logos(__DIR__);
    if (count($logos) >= max(1, (int)($hm['logosMin'] ?? 1))) $body .= '<h2>' . $e($hm['logosTitle'] ?? 'Trusted by') . '</h2><ul>' . implode('', array_map(function ($l) use ($e) { return '<li>' . $e($l['name']) . '</li>'; }, $logos)) . '</ul>';
    $body .= '<section id="services"><h2>' . $e($hm['servicesTitle'] ?? '') . '</h2>';
    foreach ((array)($hm['services'] ?? []) as $sv) {
        $href = $liveHref($sv['link'] ?? '');
        $body .= '<h3>' . ($href ? '<a href="' . $e($href) . '">' . $e($sv['title'] ?? '') . '</a>' : $e($sv['title'] ?? '')) . '</h3>' . $text($sv['text'] ?? '');
    }
    $body .= '</section>';
    $body .= '<h2>' . $e($hm['packageTitle'] ?? '') . '</h2>' . $text($hm['packageText'] ?? '')
           . ($findPage('full-marketing-package') ? '<p><a href="/full-marketing-package">' . $e($hm['packageButton'] ?? '') . '</a></p>' : '')
           . (!empty($hm['eventsNote']) ? $text($hm['eventsNote']) : '');
    $body .= '<section id="about"><h2>' . $e($hm['whyTitle'] ?? '') . '</h2>';
    foreach ((array)($hm['why'] ?? []) as $w) $body .= '<h3>' . $e($w['title'] ?? '') . '</h3>' . $text($w['text'] ?? '');
    $body .= '</section>';
    if ($work) $body .= '<section id="portfolio"><h2>' . $e($hm['workTitle'] ?? 'Our work') . '</h2>' . $caseList(array_slice($work, 0, 3)) . '<p><a href="/work">' . $e($hm['workButton'] ?? 'See all our work') . '</a></p></section>';
    $body .= '<h2>' . $e($hm['sectorsTitle'] ?? '') . '</h2>' . $text($hm['sectorsText'] ?? '');
    $body .= '<h2>' . $e($hm['stepsTitle'] ?? '') . '</h2><ol>' . implode('', array_map(function ($st) use ($e, $rich) {
        return '<li><strong>' . $e($st['title'] ?? '') . '.</strong> ' . $rich($st['text'] ?? '') . '</li>'; }, (array)($hm['steps'] ?? []))) . '</ol>';
    $body .= '<h2>' . $e($hm['baseTitle'] ?? '') . '</h2>' . $text($hm['baseText'] ?? '');
    $body .= '<section id="contact"><h2>' . $e($hm['ctaTitle'] ?? '') . '</h2>' . $text($hm['ctaText'] ?? '') . '<p><a href="/contact">' . $e($hm['button'] ?? 'Talk to our team') . '</a></p></section>';
    if (!empty($hm['faqs'])) {
        $body .= '<h2>' . $e($hm['faqTitle'] ?? 'FAQs') . '</h2>';
        foreach ($hm['faqs'] as $f) $body .= '<h3>' . $e($f['q'] ?? '') . '</h3>' . $text($f['a'] ?? '');
        $ld[] = $faqLd($hm['faqs']);
    }
} elseif ($path === '/work') {
    $wp = $site_text['workPage'] ?? [];
    $title = ($wp['seoTitle'] ?? '') ?: 'Our Work | NOVA';
    $desc = $wp['seoDescription'] ?? '';
    $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $site . '/'],
        ['@type' => 'ListItem', 'position' => 2, 'name' => 'Our Work', 'item' => $site . '/work']]];
    $body = '<article><p><a href="/">Home</a></p><h1>' . $e($wp['title'] ?? 'Our work') . '</h1>' . (!empty($wp['text']) ? $text($wp['text']) : '')
          . $caseList($work) . '<p>' . $e($wp['ctaText'] ?? '') . ' <a href="/contact">' . $e($wp['ctaLabel'] ?? 'Plan your project') . '</a></p></article>';
} elseif ($path === '/contact') {
    $cp = $site_text['contactPage'] ?? [];
    $title = ($cp['seoTitle'] ?? '') ?: 'Contact NOVA';
    $desc = $cp['seoDescription'] ?? '';
    $ld[] = $org;
    $body = '<article><p><a href="/">Home</a></p><h1>' . $e($cp['title'] ?? 'Contact') . '</h1>' . (!empty($cp['text']) ? $text($cp['text']) : '')
          . '<h2>The quickest ways to reach us</h2><ul><li>Phone: <a href="tel:+201299911031">+20 12 999 11 031</a> / <a href="tel:+201299911032">+20 12 999 11 032</a></li>'
          . '<li>Email: <a href="mailto:info@novaadv.com">info@novaadv.com</a></li></ul>'
          . '<h2>Visit us</h2><p>Head office: 3/B, Masr El Taamir Buildings, Zahraa El Maadi, Cairo, Egypt</p>'
          . (!empty($cp['facility']) ? '<p>Production facility: ' . $e($cp['facility']) . '</p>' : '') . (!empty($cp['hours']) ? '<p>Working hours: ' . $e($cp['hours']) . '</p>' : '') . '</article>';
} elseif (preg_match('#^/work/([a-z0-9-]+)$#', $path, $m)) {
    $cs = null;
    foreach ($work as $c) if (($c['slug'] ?? '') === $m[1]) { $cs = $c; break; }
    if ($cs) {
        $summary = rt_strip($cs['summary'] ?? '');
        $title = $cs['seoTitle'] ?? ($cs['project'] . ' | NOVA');
        $desc  = $cs['seoDescription'] ?? $summary;
        $kind = nova_work_kind($cs);
        $first = (string)($cs['photos'][0]['id'] ?? '');
        if ($first !== '' && ($ph = nova_photo(__DIR__, $first))) $image = nova_photo_url($first, max($ph['widths']));
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
            ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $site . '/'],
            ['@type' => 'ListItem', 'position' => 2, 'name' => 'Our Work', 'item' => $site . '/work'],
            ['@type' => 'ListItem', 'position' => 3, 'name' => $cs['project'], 'item' => $site . $path]]];
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'CreativeWork', 'name' => $cs['project'],
                 'description' => $desc, 'image' => $site . $image, 'url' => $site . $path,
                 'creator' => ['@type' => 'Organization', 'name' => 'NOVA Marketing & Events', 'url' => $site . '/'],
                 'about' => $cs['client']];
        $metaLine = array_filter([NOVA_SECTORS[$kind['sector']] ?? '', NOVA_WORK_TYPES[$kind['type']] ?? '', $cs['location'] ?? '', $cs['date'] ?? '']);
        $body = '<article><p><a href="/work">Our Work</a></p><h1>' . $e($cs['project']) . '</h1><p>' . $e($cs['client']) . ' — ' . $e($metaLine ? implode(' · ', $metaLine) : $cs['tag'])
              . '</p><p>' . $rich($cs['summary'] ?? '') . '</p>';
        foreach (['brief' => 'The brief', 'how' => 'How it came together', 'result' => 'The result'] as $k => $h) {
            if ($k === 'how' && (!empty($cs['idea']) || !empty($cs['did']))) {
                $body .= '<h2>What we did</h2>' . (!empty($cs['idea']) ? '<p>' . $e($cs['idea']) . '</p>' : '')
                       . (!empty($cs['did']) ? '<ul>' . implode('', array_map(function ($d) use ($rich) { return '<li>' . $rich($d) . '</li>'; }, (array)$cs['did'])) . '</ul>' : '');
            }
            if (!empty($cs[$k])) $body .= '<h2>' . $h . '</h2><p>' . $rich($cs[$k]) . '</p>';
        }
        if (!empty($cs['quote']['text'])) {
            $q = $cs['quote'];
            $body .= '<blockquote><p>' . $e($q['text']) . '</p><footer>' . $e(implode(', ', array_filter([$q['name'] ?? '', $q['title'] ?? '', $q['company'] ?? '']))) . '</footer></blockquote>';
        }
        foreach ($cs['photos'] as $p) {
            $ph = nova_photo(__DIR__, (string)($p['id'] ?? ''));
            if ($ph) $body .= '<img src="' . $e(nova_photo_url($p['id'], min($ph['widths']))) . '" alt="' . $e($p['alt'] ?? '') . '" width="' . min($ph['widths']) . '" loading="lazy">';
        }
        $body .= '<p><a href="/contact">Plan a project like this</a></p></article>';
    } else {
        $status = 404; $title = 'Project not found | NOVA'; $desc = $seo['workDefaultDescription'] ?? '';
    }
} elseif (preg_match('#^/([a-z0-9-]+(?:/[a-z0-9-]+)?)$#', $path, $m) && ($pg = $findPage($m[1]))) {
    // Page (/about, /services/brand-identity, …) — only reachable while switched on.
    $title = ($pg['seoTitle'] ?? '') ?: $pg['title'];
    $desc  = $pg['seoDescription'] ?? '';
    $hero  = $pg['hero'] ?? [];

    // Back link and breadcrumb: section pages → their home section; nested pages → the folder's page if it is live.
    $parent = strpos($pg['slug'], '/') !== false ? $findPage(explode('/', $pg['slug'])[0]) : null;
    $crumbs = [['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $site . '/']];
    if ($parent) $crumbs[] = ['@type' => 'ListItem', 'position' => 2, 'name' => $parent['title'], 'item' => $site . '/' . $parent['slug']];
    $crumbs[] = ['@type' => 'ListItem', 'position' => count($crumbs) + 1, 'name' => $pg['title'], 'item' => $site . $path];
    $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => $crumbs];
    $ld[] = ['@context' => 'https://schema.org', '@type' => $pg['slug'] === 'about' ? 'AboutPage' : 'WebPage',
             'name' => $pg['title'], 'description' => $desc, 'url' => $site . $path,
             'isPartOf' => ['@type' => 'WebSite', 'name' => 'NOVA Marketing & Events', 'url' => $site . '/']];

    $back = $parent ? ['/' . $parent['slug'], 'Back to ' . (($parent['menu']['label'] ?? '') ?: $parent['title'])] : ['/', 'Home'];
    $body = '<article><p><a href="' . $e($back[0]) . '">' . $e($back[1]) . '</a></p>'
          . (!empty($pg['eyebrow']) ? '<p>' . $e($pg['eyebrow']) . '</p>' : '') . '<h1>' . $e($pg['title']) . '</h1>'
          . (!empty($hero['sub']) ? '<p>' . $rich($hero['sub']) . '</p>' : '')
          . (!empty($hero['ctaLabel']) && !empty($hero['ctaLink']) ? '<p><a href="' . $e(rt_internal_href($hero['ctaLink'])) . '">' . $e($hero['ctaLabel']) . '</a></p>' : '');
    // This page's own client logos (names only; files that are gone are skipped).
    $logoNames = array_column(array_filter((array)($pg['logos'] ?? []), function ($l) {
        return nova_logo_id_ok((string)($l['id'] ?? '')) && is_file(__DIR__ . '/uploads/' . $l['id'] . '.png');
    }), 'name');
    $logoHtml = $logoNames ? '<h2>' . $e(($pg['logoTitle'] ?? '') ?: 'Trusted by leading brands') . '</h2><ul>'
        . implode('', array_map(function ($n) use ($e) { return '<li>' . $e($n) . '</li>'; }, $logoNames)) . '</ul>' : '';
    $place = (string)($pg['logoPlace'] ?? 'top');
    $after = preg_match('/^after-(\d+)$/', $place, $pm) ? (int)$pm[1] : 0; // after the Nth heading's section
    if ($place === 'top' || ($after === 0 && $place !== 'end')) $body .= $logoHtml;
    $faq = [];
    $nh = 0;
    foreach ($pg['blocks'] ?? [] as $bl) {
        $t = $bl['type'] ?? 'p';
        if ($t === 'h2') { if ($after && $nh === $after) { $body .= $logoHtml; $after = -1; } $nh++; }
        if ($t === 'h2' || $t === 'h3') $body .= "<$t>" . $e($bl['text'] ?? '') . "</$t>";
        elseif ($t === 'list' || $t === 'steps') {
            $tag = $t === 'list' ? 'ul' : 'ol';
            $body .= "<$tag>" . implode('', array_map(function ($i) use ($rich) { return '<li>' . $rich($i) . '</li>'; }, $bl['items'] ?? [])) . "</$tag>";
        } elseif ($t === 'faq') {
            $body .= '<h3>' . $e($bl['q'] ?? '') . '</h3><p>' . $rich($bl['a'] ?? '') . '</p>';
            $faq[] = ['@type' => 'Question', 'name' => $bl['q'] ?? '', 'acceptedAnswer' => ['@type' => 'Answer', 'text' => rt_strip((string)($bl['a'] ?? ''))]];
        } elseif ($t === 'cta') {
            $body .= '<p><a href="' . $e(rt_internal_href((string)($bl['link'] ?? '/'))) . '">' . $e($bl['label'] ?? '') . '</a></p>';
        } elseif ($t === 'image') {
            $w = nova_photo_widths(__DIR__, (string)($bl['image'] ?? ''));
            if ($w) $body .= '<img src="' . $e(nova_photo_url((string)$bl['image'], max($w))) . '" alt="' . $e($bl['alt'] ?? '') . '" loading="lazy">';
        } else $body .= '<p>' . $rich($bl['text'] ?? '') . '</p>';
    }
    if ($faq) $ld[] = ['@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $faq];
    // Case studies of this page's kind of work ("Recent activations", …), as on the page.
    if (!empty($pg['work'])) {
        $type = (string)($pg['work']['type'] ?? '');
        $cases = array_slice(array_values(array_filter($work, function ($c) use ($type) { return $type === '' || nova_work_kind($c)['type'] === $type; })), 0, (int)($pg['work']['count'] ?? 3));
        if ($cases) $body .= '<h2>' . $e($pg['work']['title'] ?? 'Our work') . '</h2>' . $caseList($cases);
    }
    if ($place === 'end' || $after > 0) $body .= $logoHtml; // 'after' still > 0: it was the last section

    // Related pages: the chosen ones (live only); older section pages without a list show all other live pages.
    $others = isset($pg['related'])
        ? array_values(array_filter(array_map($findPage, $pg['related'])))
        : array_filter($pages, function ($p) use ($pg) { return $p['slug'] !== $pg['slug']; });
    if ($others) {
        $body .= '<nav><h2>More from NOVA</h2><ul>';
        foreach ($others as $p) $body .= '<li><a href="/' . $e($p['slug']) . '">' . $e($p['title']) . '</a></li>';
        $body .= '</ul></nav>';
    }
    $body .= '<p><a href="' . $e(($hero['ctaLink'] ?? '') ?: '/contact') . '">' . $e(($hero['ctaLabel'] ?? '') ?: 'Talk to our team') . '</a></p></article>';
} else {
    $status = 404; $title = 'Page not found | NOVA'; $desc = '';
}

// The site's menu (as in the navbar and footer), so crawlers can reach every live page.
if ($status === 200) {
    // Top menu: fixed tabs About (10) and Work (30) sorted among the page tabs by order
    // (as NAV_LINKS in src/data/index.js), then the footer links, then Contact.
    $item = function (string $to, string $label, int $order, int $fixed) { return ['to' => $to, 'label' => $label, 'order' => $order, 'fixed' => $fixed]; };
    $top = [$item('/work', 'Work', 30, 0)];
    if ($findPage('about')) $top[] = $item('/about', 'About', 10, 0);
    $foot = [];
    foreach ($pages as $p) {
        $place = $p['menu']['place'] ?? '';
        if (($p['sectionAnchor'] ?? '') === 'about' || !in_array($place, ['top', 'footer'], true)) continue; // About has its own tab
        $it = $item('/' . $p['slug'], ($p['menu']['label'] ?? '') ?: $p['title'], (int)($p['menu']['order'] ?? 50), 1);
        if ($place === 'top') $top[] = $it; else $foot[] = $it;
    }
    $byOrder = function ($a, $b) { return [$a['order'], $a['fixed']] <=> [$b['order'], $b['fixed']]; };
    usort($top, $byOrder); usort($foot, $byOrder);
    $links = array_map(function ($i) use ($e) { return '<li><a href="' . $e($i['to']) . '">' . $e($i['label']) . '</a></li>'; }, array_merge($top, $foot));
    $links[] = '<li><a href="/contact">Contact</a></li>';
    $body = '<nav aria-label="Main navigation"><ul>' . implode('', $links) . '</ul></nav>' . $body;
}

$url = $site . $path;
$imgUrl = strncmp($image, 'http', 4) === 0 ? $image : $site . $image;
$robots = $status === 404 ? 'noindex,nofollow' : 'index,follow';

$meta = '<title>' . $e($title) . '</title>' . "\n"
  . '    <meta name="description" content="' . $e($desc) . '" />' . "\n"
  . '    <meta name="robots" content="' . $robots . '" />' . "\n"
  . '    <link rel="canonical" href="' . $e($url) . '" />' . "\n"
  . '    <meta property="og:type" content="website" />' . "\n"
  . '    <meta property="og:url" content="' . $e($url) . '" />' . "\n"
  . '    <meta property="og:site_name" content="NOVA Marketing &amp; Events" />' . "\n"
  . '    <meta property="og:title" content="' . $e($title) . '" />' . "\n"
  . '    <meta property="og:description" content="' . $e($desc) . '" />' . "\n"
  . '    <meta property="og:image" content="' . $e($imgUrl) . '" />' . "\n"
  . '    <meta name="twitter:card" content="summary_large_image" />' . "\n"
  . '    <meta name="twitter:title" content="' . $e($title) . '" />' . "\n"
  . '    <meta name="twitter:description" content="' . $e($desc) . '" />' . "\n"
  . '    <meta name="twitter:image" content="' . $e($imgUrl) . '" />' . "\n";
// Domain-verification tags from /admin → Plugins & tracking (Meta, Google Search Console, …).
foreach ((array)($plugins['verification'] ?? []) as $v) {
    $vn = (string)($v['name'] ?? ''); $vc = (string)($v['content'] ?? '');
    if (nova_verification_name_ok($vn) && nova_verification_content_ok($vc)) $meta .= '    <meta name="' . $e($vn) . '" content="' . $e($vc) . '" />' . "\n";
}
foreach ($ld as $obj) {
    $meta .= '    <script type="application/ld+json">' . json_encode($obj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>' . "\n";
}

// Drop the static head tags index.html ships with, then insert ours.
// preg_replace_callback: the inserted text is used literally (no $1 / \1 parsing).
$html = preg_replace('#<title>.*?</title>#s', '', $html, 1);
$html = preg_replace('#\s*<meta\s+(?:name|property)="(?:description|robots|og:[a-z:]+|twitter:[a-z:]+)"[^>]*?/?>#s', '', $html);
$html = preg_replace('#\s*<link\s+rel="canonical"[^>]*?/?>#s', '', $html);
$html = preg_replace_callback('#<meta name="theme-color"[^>]*>#', function ($m) use ($meta) { return $m[0] . "\n    " . $meta; }, $html, 1);
$html = str_replace('<div id="root"></div>', '<div id="root"><div class="ssr">' . $body . '</div></div>', $html);

http_response_code($status);
header('Content-Type: text/html; charset=utf-8');
echo $html;
