/* Public runtime configuration. __TOKENS__ are replaced by scripts/serve.mjs (local) and scripts/build.mjs
   (deploy) from frontend/.env. Never put a secret here: everything in this file is public. */
window.NF_CONFIG = {
  apiBase: '__API_BASE_URL__',
  siteUrl: '__SITE_URL__',
};
