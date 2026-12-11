// Public configuration only. Nothing secret may ever be added here: these values are shipped to browsers.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function loadPublicEnv() {
  const env = {};
  try {
    const text = readFileSync(fileURLToPath(new URL('../.env', import.meta.url)), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* no .env: fine */ }
  const pick = (k, fallback) => (process.env[k] ?? env[k] ?? fallback).replace(/\/$/, '');
  return {
    API_BASE_URL: pick('API_BASE_URL', 'http://localhost:8787'),
    SITE_URL: pick('SITE_URL', 'http://localhost:5180'),
  };
}

/** Replaces __SITE_URL__ and __API_BASE_URL__ in text files (HTML, XML, robots, config.js). */
export function applyTokens(text, cfg) {
  return text.replaceAll('__SITE_URL__', cfg.SITE_URL).replaceAll('__API_BASE_URL__', cfg.API_BASE_URL);
}

export const TOKEN_FILES = /\.(html|xml|txt|js|json|webmanifest)$/;
