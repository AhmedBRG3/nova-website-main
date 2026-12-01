// Serve dist/ with real Apache + PHP (Docker php:8.2-apache), using the real
// .htaccess files — the closest local match to GoDaddy cPanel hosting.
//   npm run build && npm run preview:apache      -> http://localhost:8090
//   npm run preview:apache -- stop
// Admin users/backups/logs live in .dev/apache-data (never inside dist/).
// Email: nothing leaves the machine. PHP's mail() hands each message to a small catcher that
// saves it as .dev/apache-data/mail/<time>.eml (first line: the sendmail arguments), so the
// contact form and job applications can be checked (npm run test:careers reads them).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const NAME = 'nova-apache';
const PORT = process.env.PORT || 8090;
const docker = (...args) => spawnSync('docker', args, { encoding: 'utf8' });
// The stock php image has no GD; GoDaddy cPanel does. Build a matching image once
// (JPEG + PNG + WebP + EXIF) so photo uploads work like on the live server.
const IMAGE = 'nova-php-gd:8.2';
const DOCKERFILE = `FROM php:8.2-apache
RUN apt-get update && apt-get install -y --no-install-recommends libjpeg62-turbo-dev libpng-dev libwebp-dev \\
 && docker-php-ext-configure gd --with-jpeg --with-webp && docker-php-ext-install -j"$(nproc)" gd exif \\
 && rm -rf /var/lib/apt/lists/*
`;

docker('rm', '-f', NAME);
if (process.argv.includes('stop')) { console.log('Stopped.'); process.exit(0); }

if (docker('info').status !== 0) {
  console.error('Docker is not running. Start Docker Desktop, then run this again.');
  process.exit(1);
}
if (!existsSync(`${root}dist/seo.php`)) {
  console.error('dist/ not built yet. Run: npm run build');
  process.exit(1);
}

if (docker('image', 'inspect', IMAGE).status !== 0) {
  console.log(`Building ${IMAGE} (PHP + GD for photo uploads, first run only, ~2 min)…`);
  const b = spawnSync('docker', ['build', '-t', IMAGE, '-'], { input: DOCKERFILE, encoding: 'utf8' });
  if (b.status !== 0) { console.error(b.stderr || b.stdout); process.exit(1); }
}

const data = `${root}.dev/apache-data`;
mkdirSync(data, { recursive: true });
if (!existsSync(`${data}/users.php`)) {
  if (existsSync(`${root}.dev/admin-data/users.php`)) copyFileSync(`${root}.dev/admin-data/users.php`, `${data}/users.php`);
  else console.log(execFileSync('php', [`${root}scripts/make-admin-user.php`, `--out=${data}/users.php`], { encoding: 'utf8' }));
}

const setup = [
  'a2enmod rewrite headers expires deflate >/dev/null',
  "sed -i 's/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf",
  "echo 'SetEnv NOVA_ADMIN_DATA /srv/nova-admin-data' > /etc/apache2/conf-enabled/nova.conf",
  `printf '%s\\n' '#!/bin/sh' 'd=/srv/nova-admin-data/mail; mkdir -p $d; f=$d/$(date +%s%N).eml; echo "X-Sendmail-Args: $*" > $f; cat >> $f' > /usr/local/bin/catchmail`,
  'chmod +x /usr/local/bin/catchmail',
  "echo 'sendmail_path = /usr/local/bin/catchmail' > /usr/local/etc/php/conf.d/mail.ini",
  'mkdir -p /var/www/html/uploads && chown -R www-data /srv/nova-admin-data /var/www/html/content /var/www/html/uploads',
  'exec apache2-foreground',
].join(' && ');

const r = docker('run', '-d', '--name', NAME, '-p', `${PORT}:80`,
  '-v', `${root}dist:/var/www/html`, '-v', `${data}:/srv/nova-admin-data`,
  IMAGE, 'bash', '-c', setup);
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
console.log(`Apache preview: http://localhost:${PORT}   admin: http://localhost:${PORT}/admin/`);
// Docker publishes the port on every network interface, so phones and other computers on
// the same Wi-Fi can open it too (private addresses are exempt from the HTTPS redirect).
for (const ip of Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address)) {
  console.log(`On your network:  http://${ip}:${PORT}   admin: http://${ip}:${PORT}/admin/`);
}
console.log('Logins are in .dev/admin-data (same as npm run dev). Stop with: npm run preview:apache -- stop');
