<?php
// Dynamic sitemap: always reflects the current case studies in /content/work.json.
$site = 'https://novaadv.com';
require __DIR__ . '/admin/shared.php';
$work = json_decode(@file_get_contents(__DIR__ . '/content/work.json'), true) ?: [];
$mtime = date('Y-m-d', @filemtime(__DIR__ . '/content/work.json') ?: time());
header('Content-Type: application/xml; charset=utf-8');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
$sm = date('Y-m-d', @filemtime(__DIR__ . '/content/home.json') ?: @filemtime(__DIR__ . '/defaults/home.json') ?: time());
echo "  <url><loc>$site/</loc><lastmod>$sm</lastmod><priority>1.0</priority></url>\n";
echo "  <url><loc>$site/work</loc><lastmod>$mtime</lastmod><priority>0.8</priority></url>\n";
echo "  <url><loc>$site/contact</loc><lastmod>$sm</lastmod><priority>0.6</priority></url>\n";
$jm = date('Y-m-d', @filemtime(__DIR__ . '/content/jobs.json') ?: @filemtime(__DIR__ . '/defaults/home.json') ?: time());
echo "  <url><loc>$site/careers</loc><lastmod>$jm</lastmod><priority>0.6</priority></url>\n";
$nm = date('Y-m-d', @filemtime(__DIR__ . '/content/news.json') ?: @filemtime(__DIR__ . '/defaults/home.json') ?: time());
echo "  <url><loc>$site/news</loc><lastmod>$nm</lastmod><priority>0.6</priority></url>\n";
foreach (nova_open_news(__DIR__) as $np) {
    $ns = htmlspecialchars($np['slug'], ENT_XML1);
    echo "  <url><loc>$site/news/$ns</loc><lastmod>" . htmlspecialchars($np['date'], ENT_XML1) . "</lastmod><priority>0.6</priority></url>\n";
}
foreach (nova_open_jobs(__DIR__) as $j) {
    $js = htmlspecialchars($j['slug'], ENT_XML1);
    echo "  <url><loc>$site/careers/$js</loc><lastmod>$jm</lastmod><priority>0.6</priority></url>\n";
}
// Pages appear only while switched on.
foreach (nova_enabled_pages(__DIR__) as $p) {
    $slug = htmlspecialchars($p['slug'], ENT_XML1);
    $pm = date('Y-m-d', @filemtime(__DIR__ . '/content/pages.json') ?: @filemtime(__DIR__ . '/defaults/pages.json') ?: time());
    echo "  <url><loc>$site/$slug</loc><lastmod>$pm</lastmod><priority>0.8</priority></url>\n";
}
foreach ($work as $cs) {
    $slug = htmlspecialchars($cs['slug'], ENT_XML1);
    echo "  <url><loc>$site/work/$slug</loc><lastmod>$mtime</lastmod><priority>0.7</priority></url>\n";
}
echo "</urlset>\n";
