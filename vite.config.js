import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const PHP_PORT = 8081;
const root = fileURLToPath(new URL('.', import.meta.url));
const devData = `${root}.dev/admin-data`;

/** This computer's addresses on the local network (Wi-Fi / Ethernet), e.g. 192.168.1.186. */
export function lanAddresses() {
  return Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
}

// Vite doesn't run PHP. During `npm run dev` this starts PHP's built-in
// server on public/ and proxies the PHP endpoints to it, so /admin, the
// contact form, job applications and the sitemap work locally. Admin users,
// backups, logs and applications go to .dev/admin-data (git-ignored) instead
// of public/, so nothing from local testing ends up in dist/.
// Emails are never sent from this Mac: they are saved as .eml files in
// .dev/admin-data/mail (scripts/catch-mail.sh) — double-click one to read it.
// Uploads allow 6 MB like the live server (.user.ini), so a 5 MB CV fits.
function phpDevServer() {
  let php;
  return {
    name: 'nova-php-dev',
    apply: 'serve',
    configureServer(server) {
      if (spawnSync('php', ['-v']).status !== 0) {
        server.config.logger.warn('\n  ⚠ PHP not found — the site runs, but /admin and the contact form need PHP (brew install php).\n');
        return;
      }
      if (!existsSync(`${devData}/users.php`)) {
        const r = spawnSync('php', [`${root}scripts/make-admin-user.php`, `--out=${devData}/users.php`], { encoding: 'utf8' });
        server.config.logger.info(`\n  Local admin logins (dev only):\n${r.stdout.replace(/^/gm, '    ')}`);
      }
      php = spawn('php', [
        '-d', `sendmail_path=${root}scripts/catch-mail.sh`, '-d', 'upload_max_filesize=6M', '-d', 'post_max_size=8M',
        '-S', `127.0.0.1:${PHP_PORT}`, '-t', 'public',
      ], {
        cwd: root,
        env: { ...process.env, NOVA_ADMIN_DATA: devData, NOVA_MAIL_DIR: `${devData}/mail` },
        stdio: 'ignore',
      });
      server.httpServer?.once('close', () => php?.kill());
      process.once('exit', () => php?.kill());
      const port = server.config.server.port;
      server.config.logger.info(`  ➜  Admin:   http://localhost:${port}/admin/  (PHP on :${PHP_PORT})`);
      // `npm run dev:lan` (vite --host): also show the addresses other devices on the network use.
      if (server.config.server.host) {
        for (const ip of lanAddresses()) server.config.logger.info(`  ➜  Admin on your network: http://${ip}:${port}/admin/`);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), phpDevServer()],
  server: {
    port: Number(process.env.PORT) || 5173,
    strictPort: false,
    // Network addresses (192.168.x.x …) are always allowed. Also allow this Mac's
    // Bonjour name (name.local) and VS Code's forwarded-port addresses (*.devtunnels.ms);
    // add more with NOVA_ALLOWED_HOSTS=example.com,other.org.
    allowedHosts: ['.local', '.devtunnels.ms', ...(process.env.NOVA_ALLOWED_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean)],
    proxy: {
      '/admin': `http://127.0.0.1:${PHP_PORT}`,
      '/contact.php': `http://127.0.0.1:${PHP_PORT}`,
      '/apply.php': `http://127.0.0.1:${PHP_PORT}`,
      '/sitemap.xml': { target: `http://127.0.0.1:${PHP_PORT}`, rewrite: () => '/sitemap.php' },
    },
  },
});
