// One-command launcher: rebuilds, serves the folder and opens the game in your browser.
// Usage: node tools/play.mjs [mission_id]     e.g.  node tools/play.mjs ambush_set
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const b = spawnSync(process.execPath, [path.join(root, 'tools', 'build.mjs')], { stdio: 'inherit' });
if (b.status) process.exit(b.status);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
server.listen(8080, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:8080/' + (process.argv[2] ? '?mission=' + process.argv[2] : '');
  console.log('Platoon Command is running at ' + url + '\n(close this window or press Ctrl+C to stop)');
  const open = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try { spawn(open[0], open[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* open the address by hand */ }
});
server.on('error', (e) => { console.log(e.code === 'EADDRINUSE' ? 'Port 8080 is busy: the game may already be running at http://127.0.0.1:8080/' : String(e)); process.exit(1); });
