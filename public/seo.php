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
$catLabels = nova_category_labels(__DIR__); // Work page subsections, slug => name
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
$noindex = false;      // true for pages that are for people only (the application form)
$canonicalPath = null; // canonical address when it differs from the one asked for

$site_text = nova_load_site(__DIR__);
$org = [
    '@context' => 'https://schema.org', '@type' => ['Organization', 'LocalBusiness'],
    'name' => 'NOVA Marketing & Events', 'url' => $site . '/', 'logo' => $site . '/favicon.svg',
    'image' => $site . $image, 'email' => 'info@novaadv.com', 'telephone' => '+201299911031',
    'description' => $desc, 'openingHours' => 'Su-Th 09:00-18:00',
    'address' => ['@type' => 'PostalAddress', 'streetAddress' => '3/B, Masr El Taamir Buildings, Zahraa El Maadi',
                  'addressLocality' => 'Cairo', 'addressCountry' => 'EG'],
];
// Facebook / Instagram / LinkedIn pages set in Site text → Contact page.
$social = array_filter(['Facebook' => $site_text['contactPage']['facebookUrl'] ?? '', 'Instagram' => $site_text['contactPage']['instagramUrl'] ?? '',
    'LinkedIn' => $site_text['contactPage']['linkedinUrl'] ?? ''], function ($u) { return is_string($u) && preg_match('~^https://[^\s<>"]{4,}$~', $u); });
if ($social) $org['sameAs'] = array_values($social);
$text = function ($s) use ($rich) { return '<p>' . $rich($s) . '</p>'; };
$faqLd = function (array $faqs) { return ['@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => array_map(function ($f) {
    return ['@type' => 'Question', 'name' => $f['q'] ?? '', 'acceptedAnswer' => ['@type' => 'Answer', 'text' => rt_strip((string)($f['a'] ?? ''))]];
}, $faqs)]; };
/** A live page's address, or null (links to hidden pages aren't shown). */
$liveHref = function ($to) use ($findPage, $work) {
    $to = (string)$to;
    if (preg_match('#^https?://#', $to) || in_array($to, ['/', '/work', '/contact', '/careers'], true)) return $to;
    if (preg_match('#^/work/([a-z0-9-]+)$#', $to, $m)) return in_array($m[1], array_column($work, 'slug'), true) ? $to : null;
    return $findPage(ltrim($to, '/')) ? $to : null;
};
$caseList = function (array $cases) use ($e, $rich) {
    $b = '<ul>';
    foreach ($cases as $c) $b .= '<li><a href="/work/' . $e($c['slug']) . '">' . $e($c['client']) . ' — ' . $e($c['project']) . '</a>' . (!empty($c['result']) ? ' ' . $rich($c['result']) : '') . '</li>';
    return $b . '</ul>';
};

// One client logo as a list item; linked to its case study when one is chosen and still exists.
$caseSlugs = array_flip(array_column($work, 'slug'));
$logoItem = function ($l) use ($e, $caseSlugs) {
    $cs = (string)($l['caseStudy'] ?? '');
    return '<li>' . (isset($caseSlugs[$cs]) ? '<a href="/work/' . $e($cs) . '">' . $e($l['name'] ?? '') . '</a>' : $e($l['name'] ?? '')) . '</li>';
};

if ($path === '/') {
    $ld[] = $org;
    $ld[] = ['@context' => 'https://schema.org', '@type' => 'WebSite', 'name' => 'NOVA Marketing & Events', 'url' => $site . '/'];
    $hm = $site_text['home'] ?? [];
    $body .= '<h1>' . $e($hm['title'] ?? $title) . '</h1>' . (!empty($hm['text']) ? $text($hm['text']) : '')
           . '<p><a href="/contact">' . $e($hm['button'] ?? 'Talk to our team') . '</a></p><p>' . $e($hm['tagline'] ?? '') . '</p>';
    $logos = nova_load_logos(__DIR__);
    if (count($logos) >= max(1, (int)($hm['logosMin'] ?? 1))) $body .= '<h2>' . $e($hm['logosTitle'] ?? 'Trusted by') . '</h2><ul>' . implode('', array_map($logoItem, $logos)) . '</ul>';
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
    $title = ($wp['seoTitle'] ?? '') ?: 'Cases | NOVA';
    $desc = $wp['seoDescription'] ?? '';
    $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $site . '/'],
        ['@type' => 'ListItem', 'position' => 2, 'name' => 'Cases', 'item' => $site . '/work']]];
    // One section per subsection (Logos & Branding, Booths & Stands, …) with its projects, as the tabs on the page.
    $body = '<article><p><a href="/">Home</a></p><h1>' . $e($wp['title'] ?? 'Cases') . '</h1>' . (!empty($wp['text']) ? $text($wp['text']) : '');
    $listed = [];
    foreach (nova_load_categories(__DIR__) as $cat) {
        $in = array_values(array_filter($work, function ($c) use ($cat, $catLabels) { return in_array($cat['slug'], nova_work_kind($c, $catLabels)['categories'], true); }));
        if (!$in) continue;
        $body .= '<section><h2>' . $e($cat['label']) . '</h2>' . (!empty($cat['intro']) ? '<p>' . $e($cat['intro']) . '</p>' : '') . $caseList($in) . '</section>';
        $listed = array_merge($listed, array_column($in, 'slug'));
    }
    $rest = array_values(array_filter($work, function ($c) use ($listed) { return !in_array($c['slug'] ?? '', $listed, true); }));
    if ($rest) $body .= '<section><h2>More projects</h2>' . $caseList($rest) . '</section>';
    $body .= '<p>' . $e($wp['ctaText'] ?? '') . ' <a href="/contact">' . $e($wp['ctaLabel'] ?? 'Plan your project') . '</a></p></article>';
} elseif ($path === '/contact') {
    $cp = $site_text['contactPage'] ?? [];
    $title = ($cp['seoTitle'] ?? '') ?: 'Contact NOVA';
    $desc = $cp['seoDescription'] ?? '';
    $ld[] = $org;
    $body = '<article><p><a href="/">Home</a></p><h1>' . $e($cp['title'] ?? 'Contact') . '</h1>' . (!empty($cp['text']) ? $text($cp['text']) : '')
          . '<h2>The quickest ways to reach us</h2><ul><li>Phone: <a href="tel:+201299911031">+20 12 999 11 031</a> / <a href="tel:+201299911032">+20 12 999 11 032</a></li>'
          . '<li>Email: <a href="mailto:info@novaadv.com">info@novaadv.com</a></li></ul>'
          . '<h2>Visit us</h2><p>Head office: 3/B, Masr El Taamir Buildings, Zahraa El Maadi, Cairo, Egypt</p>'
          . (!empty($cp['facility']) ? '<p>Production facility: ' . $e($cp['facility']) . '</p>' : '') . (!empty($cp['hours']) ? '<p>Working hours: ' . $e($cp['hours']) . '</p>' : '')
          . ($social ? '<h2>Follow us</h2><ul>' . implode('', array_map(function ($n, $u) use ($e) { return '<li><a href="' . $e($u) . '">' . $e($n) . '</a></li>'; }, array_keys($social), $social)) . '</ul>' : '') . '</article>';
} elseif (preg_match('#^/work/([a-z0-9-]+)$#', $path, $m)) {
    $cs = null;
    foreach ($work as $c) if (($c['slug'] ?? '') === $m[1]) { $cs = $c; break; }
    if ($cs) {
        $summary = rt_strip($cs['summary'] ?? '');
        $title = $cs['seoTitle'] ?? ($cs['project'] . ' | NOVA');
        $desc  = $cs['seoDescription'] ?? $summary;
        $kind = nova_work_kind($cs, $catLabels);
        $first = (string)($cs['photos'][0]['id'] ?? '');
        if ($first !== '' && ($ph = nova_photo(__DIR__, $first))) $image = nova_photo_url($first, max($ph['widths']));
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
            ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $site . '/'],
            ['@type' => 'ListItem', 'position' => 2, 'name' => 'Cases', 'item' => $site . '/work'],
            ['@type' => 'ListItem', 'position' => 3, 'name' => $cs['project'], 'item' => $site . $path]]];
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'CreativeWork', 'name' => $cs['project'],
                 'description' => $desc, 'image' => $site . $image, 'url' => $site . $path,
                 'creator' => ['@type' => 'Organization', 'name' => 'NOVA Marketing & Events', 'url' => $site . '/'],
                 'about' => $cs['client']];
        $metaLine = array_filter(array_merge([NOVA_SECTORS[$kind['sector']] ?? ''], array_map(function ($s) use ($catLabels) { return $catLabels[$s]; }, $kind['categories']), [$cs['location'] ?? '', $cs['date'] ?? '']));
        $body = '<article><p><a href="/work">Cases</a></p><h1>' . $e($cs['project']) . '</h1><p>' . $e($cs['client']) . ' — ' . $e($metaLine ? implode(' · ', $metaLine) : $cs['tag'])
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
} elseif (preg_match('#^/news(?:/([a-z0-9-]+))?$#', $path, $nm)) {
    // News: /news (upcoming events + latest posts) and /news/<slug> (one post). Drafts and future-dated posts are 404.
    $np = $site_text['newsPage'] ?? [];
    $openNews = nova_open_news(__DIR__);
    $crumb = function ($pos, $name, $item) { return ['@type' => 'ListItem', 'position' => $pos, 'name' => $name, 'item' => $item]; };
    $postLine = function ($p) use ($e) {
        $when = ($p['type'] ?? '') === 'event' ? implode(' · ', array_filter([$p['event']['start'] ?? '', $p['event']['venue'] ?? '', $p['event']['city'] ?? ''])) : ($p['date'] ?? '');
        return '<li><a href="/news/' . $e($p['slug']) . '">' . $e($p['title']) . '</a> — ' . $e($when) . '</li>';
    };
    if (($nm[1] ?? '') === '') {
        $title = ($np['seoTitle'] ?? '') ?: 'News | NOVA';
        $desc = $np['seoDescription'] ?? '';
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [$crumb(1, 'Home', $site . '/'), $crumb(2, 'News', $site . '/news')]];
        $upcomingPosts = array_values(array_filter($openNews, 'nova_event_upcoming'));
        usort($upcomingPosts, function ($a, $b) { return strcmp($a['event']['start'], $b['event']['start']); });
        $restPosts = array_values(array_filter($openNews, function ($p) { return !nova_event_upcoming($p); }));
        $body = '<article><p><a href="/">Home</a></p><h1>' . $e($np['title'] ?? 'News') . '</h1>' . (!empty($np['text']) ? $text($np['text']) : '');
        if ($upcomingPosts) $body .= '<h2>Upcoming events</h2><ul>' . implode('', array_map($postLine, $upcomingPosts)) . '</ul>';
        if ($restPosts) $body .= '<h2>Latest news</h2><ul>' . implode('', array_map($postLine, $restPosts)) . '</ul>';
        if (!$openNews) $body .= '<p>' . $e($np['emptyText'] ?? '') . '</p>';
        $body .= '<p><a href="/contact">Talk to our team</a></p></article>';
    } else {
        $post = null;
        foreach ($openNews as $p) if ($p['slug'] === $nm[1]) { $post = $p; break; }
        if (!$post) {
            $status = 404; $title = 'Post not found | NOVA'; $desc = '';
        } else {
            $title = ($post['seoTitle'] ?? '') ?: ($post['title'] . ' | NOVA News');
            $desc = ($post['seoDescription'] ?? '') ?: rt_strip((string)($post['summary'] ?? ''));
            $ph = !empty($post['photo']['id']) ? nova_photo(__DIR__, (string)$post['photo']['id']) : null;
            if ($ph) $image = nova_photo_url((string)$post['photo']['id'], max($ph['widths']));
            $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
                $crumb(1, 'Home', $site . '/'), $crumb(2, 'News', $site . '/news'), $crumb(3, $post['title'], $site . $path)]];
            $isInsight = ($post['type'] ?? '') === 'insight';
            $article = ['@context' => 'https://schema.org', '@type' => $isInsight ? 'BlogPosting' : 'NewsArticle', 'headline' => mb_substr($post['title'], 0, 110), 'datePublished' => $post['date'],
                'dateModified' => $post['date'], 'description' => $desc, 'mainEntityOfPage' => $site . $path,
                'author' => $isInsight && !empty($post['author']) ? ['@type' => 'Person', 'name' => $post['author']] : ['@type' => 'Organization', 'name' => 'NOVA Marketing & Events'],
                'publisher' => ['@type' => 'Organization', 'name' => 'NOVA Marketing & Events', 'logo' => ['@type' => 'ImageObject', 'url' => $site . '/favicon.svg']]];
            if ($ph) $article['image'] = [$site . $image];
            $ld[] = $article;
            $evn = $post['event'] ?? [];
            if (($post['type'] ?? '') === 'event' && !empty($evn['start']) && !empty($evn['venue'])) {
                $ld[] = ['@context' => 'https://schema.org', '@type' => 'Event', 'name' => $post['title'], 'description' => $desc, 'startDate' => $evn['start'],
                    'endDate' => ($evn['end'] ?? '') ?: $evn['start'], 'eventAttendanceMode' => 'https://schema.org/OfflineEventAttendanceMode',
                    'location' => ['@type' => 'Place', 'name' => $evn['venue'], 'address' => ['@type' => 'PostalAddress', 'addressLocality' => $evn['city'] ?? '']],
                    'url' => $site . $path] + ($ph ? ['image' => [$site . $image]] : []);
            }
            $paras = array_values(array_filter(array_map('trim', preg_split('/\n\s*\n/', (string)($post['body'] ?? '')))));
            $body = '<article><p><a href="/news">News</a></p><h1>' . $e($post['title']) . '</h1><p>' . $e(NOVA_NEWS_TYPES[$post['type'] ?? ''] ?? '') . ' · ' . $e($post['date']) . '</p><p>' . $rich($post['summary'] ?? '') . '</p>';
            if (($post['type'] ?? '') === 'event') $body .= '<p>' . $e(implode(' · ', array_filter([$evn['start'] ?? '', $evn['end'] ?? '', $evn['venue'] ?? '', $evn['city'] ?? '']))) . '</p>'
                . (!empty($evn['link']) ? '<p><a href="' . $e($evn['link']) . '" rel="noopener nofollow">Event website</a></p>' : '');
            if ($ph) $body .= '<img src="' . $e(nova_photo_url((string)$post['photo']['id'], min($ph['widths']))) . '" alt="' . $e($post['photo']['alt'] ?? '') . '" width="' . min($ph['widths']) . '" loading="lazy">';
            foreach ($paras as $para) $body .= '<p>' . $rich(str_replace("\n", ' ', $para)) . '</p>';
            if (($post['type'] ?? '') === 'project' && !empty($post['caseStudy']) && in_array($post['caseStudy'], array_column($work, 'slug'), true)) {
                $body .= '<p><a href="/work/' . $e($post['caseStudy']) . '">See the full case study</a></p>';
            }
            $body .= '<p><a href="/contact">Talk to our team</a></p></article>';
        }
    }
} elseif (preg_match('#^/careers(?:/([a-z0-9-]+)(?:/(apply))?)?$#', $path, $cm)) {
    // Careers: /careers (open roles), /careers/<job> (overview), /careers/<job>/apply and /careers/apply (the form, noindex).
    $cp = $site_text['careersPage'] ?? [];
    $open = nova_open_jobs(__DIR__);
    $slugAsked = $cm[1] ?? '';
    $isApply = ($cm[2] ?? '') === 'apply' || $slugAsked === 'apply';
    $job = null;
    if ($slugAsked !== '' && $slugAsked !== 'apply') foreach ($open as $j) if ($j['slug'] === $slugAsked) { $job = $j; break; }
    $crumb = function ($pos, $name, $item) { return ['@type' => 'ListItem', 'position' => $pos, 'name' => $name, 'item' => $item]; };
    if ($slugAsked !== '' && $slugAsked !== 'apply' && !$job) {
        $status = 404; $title = 'Job not found | NOVA'; $desc = '';
    } elseif ($job) {
        $types = ['Full-time' => 'FULL_TIME', 'Part-time' => 'PART_TIME', 'Contract' => 'CONTRACTOR', 'Internship' => 'INTERN', 'Freelance' => 'CONTRACTOR'];
        $list = function ($items) use ($rich) { return '<ul>' . implode('', array_map(function ($i) use ($rich) { return '<li>' . $rich($i) . '</li>'; }, (array)$items)) . '</ul>'; };
        $descHtml = '<p>' . $rich($job['summary'] ?? '') . '</p><h3>What you will do</h3>' . $list($job['responsibilities'] ?? [])
                  . '<h3>What we are looking for</h3>' . $list($job['requirements'] ?? [])
                  . (!empty($job['offer']) ? '<h3>What we offer</h3>' . $list($job['offer']) : '');
        $title = ($job['seoTitle'] ?? '') ?: ($job['title'] . ' | Careers at NOVA');
        $desc = ($job['seoDescription'] ?? '') ?: mb_substr(rt_strip((string)($job['summary'] ?? '')), 0, 160);
        $jobUrl = $site . '/careers/' . $job['slug'];
        if ($isApply) { $noindex = true; $canonicalPath = '/careers/' . $job['slug']; }
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
            $crumb(1, 'Home', $site . '/'), $crumb(2, 'Careers', $site . '/careers'), $crumb(3, $job['title'], $jobUrl)]];
        if (!$isApply) {
            $posting = ['@context' => 'https://schema.org', '@type' => 'JobPosting', 'title' => $job['title'], 'description' => $descHtml,
                'datePosted' => $job['posted'] ?? date('Y-m-d'), 'employmentType' => $types[$job['type'] ?? ''] ?? 'OTHER',
                'hiringOrganization' => ['@type' => 'Organization', 'name' => 'NOVA Marketing & Events', 'sameAs' => $site . '/', 'logo' => $site . '/favicon.svg'],
                'directApply' => true, 'url' => $jobUrl,
                'jobLocation' => ['@type' => 'Place', 'address' => ['@type' => 'PostalAddress', 'addressLocality' => 'Cairo', 'addressCountry' => 'EG']]];
            if (($job['workplace'] ?? '') === 'Remote') { $posting['jobLocationType'] = 'TELECOMMUTE'; $posting['applicantLocationRequirements'] = ['@type' => 'Country', 'name' => 'Egypt']; }
            if (!empty($job['closes'])) $posting['validThrough'] = $job['closes'] . 'T23:59:59+02:00';
            $ld[] = $posting;
        }
        $jobMeta = implode(' · ', array_filter([$job['team'] ?? '', $job['location'] ?? '', $job['type'] ?? '', $job['workplace'] ?? '']));
        $body = '<article><p><a href="/careers">Careers</a></p><h1>' . $e($job['title']) . '</h1><p>' . $e($jobMeta) . '</p>'
              . ($isApply ? '<p><a href="/careers/' . $e($job['slug']) . '">Back to the job</a></p><h2>Apply for this job</h2><p>The application form needs JavaScript. You can also email your CV to <a href="mailto:info@novaadv.com">info@novaadv.com</a>.</p>'
                          : $descHtml . '<p><a href="/careers/' . $e($job['slug']) . '/apply">Apply for this job</a></p>')
              . '</article>';
    } elseif ($isApply) {
        // Open application (no job).
        $noindex = true; $canonicalPath = '/careers';
        $title = 'Send your CV | Careers at NOVA'; $desc = '';
        $body = '<article><p><a href="/careers">Careers</a></p><h1>Send us your CV</h1><p>The application form needs JavaScript. You can also email your CV to <a href="mailto:info@novaadv.com">info@novaadv.com</a>.</p></article>';
    } else {
        $title = ($cp['seoTitle'] ?? '') ?: 'Careers at NOVA';
        $desc = $cp['seoDescription'] ?? '';
        $ld[] = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [$crumb(1, 'Home', $site . '/'), $crumb(2, 'Careers', $site . '/careers')]];
        $body = '<article><p><a href="/">Home</a></p><h1>' . $e($cp['title'] ?? 'Careers') . '</h1>' . (!empty($cp['text']) ? $text($cp['text']) : '');
        if ($open) {
            $body .= '<h2>Open roles</h2><ul>';
            foreach ($open as $j) $body .= '<li><a href="/careers/' . $e($j['slug']) . '">' . $e($j['title']) . '</a> — '
                . $e(implode(' · ', array_filter([$j['team'] ?? '', $j['location'] ?? '', $j['type'] ?? '']))) . '</li>';
            $body .= '</ul>';
        } else {
            $body .= '<p>' . $e($cp['emptyText'] ?? '') . '</p>';
        }
        $body .= '<h2>' . $e($cp['openTitle'] ?? '') . '</h2><p>' . $e($cp['openText'] ?? '') . '</p><p><a href="/careers/apply">Send us your CV</a></p></article>';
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
    // This page's own client logos (names, linked to their case studies; files that are gone are skipped).
    if (($pg['logoMode'] ?? '') === 'names') {
        // Client names picked from the case studies: the name is the case study's client.
        $byCase = array_column($work, null, 'slug');
        $pageLogos = array_map(function ($s) use ($byCase) { return ['name' => $byCase[$s]['client'], 'caseStudy' => $s]; },
            array_values(array_filter((array)($pg['clientNames'] ?? []), function ($s) use ($byCase) { return is_string($s) && !empty($byCase[$s]['client']); })));
    } else $pageLogos = array_filter((array)($pg['logos'] ?? []), function ($l) {
        return nova_logo_id_ok((string)($l['id'] ?? '')) && is_file(__DIR__ . '/uploads/' . $l['id'] . '.png');
    });
    $logoHtml = $pageLogos ? '<h2>' . $e(($pg['logoTitle'] ?? '') ?: 'Trusted by leading brands') . '</h2><ul>'
        . implode('', array_map($logoItem, $pageLogos)) . '</ul>' : '';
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
        $cases = array_slice(array_values(array_filter($work, function ($c) use ($type, $catLabels) { return $type === '' || in_array($type, nova_work_kind($c, $catLabels)['categories'], true); })), 0, (int)($pg['work']['count'] ?? 3));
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
    $top = [$item('/work', 'Cases', 30, 0), $item('/news', 'News', 45, 0), $item('/careers', 'Careers', 50, 0)];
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

$url = $site . ($canonicalPath ?? $path);
$imgUrl = strncmp($image, 'http', 4) === 0 ? $image : $site . $image;
$robots = $status === 404 ? 'noindex,nofollow' : ($noindex ? 'noindex,follow' : 'index,follow');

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
