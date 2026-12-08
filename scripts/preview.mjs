// The real app in a browser, for checking screens on a machine without a simulator.
//   npm run preview:app     then open http://localhost:8099
// Listens on this computer only. Never deploy what it builds.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, '.preview', 'app');
const port = Number(process.env.PORT) || 8099;

execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out, '--clear'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, MARGINALIA_APP_PREVIEW: '1' },
});

const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.css': 'text/css' };

createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let file = join(out, path);
  if (!file.startsWith(out) || !existsSync(file) || !statSync(file).isFile()) file = join(out, 'index.html');
  res.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    // expo-sqlite on the web needs SharedArrayBuffer.
    'Cross-Origin-Embedder-Policy': 'credentialless',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`App preview on http://localhost:${port}`));
