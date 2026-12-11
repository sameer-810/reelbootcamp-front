// Builds dist/: a copy of public/ with __SITE_URL__ and __API_BASE_URL__ filled in. No bundler needed.
// In production both URLs must be set (env vars or frontend/.env); the build refuses localhost values.
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTokens, loadPublicEnv, TOKEN_FILES } from './site-config.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = join(root, 'public');
const out = join(root, 'dist');
const DEV_ONLY = new Set(['_scenes.html']);
const cfg = loadPublicEnv();

const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
for (const [k, v] of Object.entries(cfg)) {
  if (!/^https?:\/\/[^\s"'<>]+$/.test(v)) throw new Error(`${k} is not a valid URL: ${v}`);
  if (isProd && /localhost|127\.0\.0\.1/.test(v)) throw new Error(`${k} points at localhost in a production build. Set it in the hosting environment.`);
}

rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true, filter: (p) => !DEV_ONLY.has(p.split(/[\\/]/).pop()) });

let n = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== 'vendor') walk(p); continue; }
    if (!TOKEN_FILES.test(name)) continue;
    const text = readFileSync(p, 'utf8');
    const next = applyTokens(text, cfg);
    if (next !== text) { writeFileSync(p, next); n++; }
  }
};
walk(out);
console.log(`dist/ built: tokens applied in ${n} files. SITE_URL=${cfg.SITE_URL} API_BASE_URL=${cfg.API_BASE_URL}`);
