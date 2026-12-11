// Local preview server. No dependencies. Usage: node scripts/serve.mjs [public|dist] [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_FILES, applyTokens, loadPublicEnv } from './site-config.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)), process.argv[2] || 'public');
const port = Number(process.argv[3] || process.env.PORT || 5180);
const cfg = { ...loadPublicEnv(), SITE_URL: `http://localhost:${port}` };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json',
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    let file = normalize(join(root, path));
    if (!file.startsWith(root)) throw new Error('outside root');
    let info = await stat(file).catch(() => null);
    if (!info && !extname(file)) { file += '.html'; info = await stat(file).catch(() => null); }
    if (!info) { file = join(root, '404.html'); res.statusCode = 404; }
    let body = await readFile(file);
    if (TOKEN_FILES.test(file)) body = applyTokens(body.toString('utf8'), cfg);
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
}).listen(port, () => console.log(`Frontend preview: http://localhost:${port}  (API: ${cfg.API_BASE_URL})`));
