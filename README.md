# NF Skills Reel Bootcamp — Frontend

A static site written in plain HTML, CSS and ES modules. There is no framework and nothing to install.

What it uses:
- **Motion:** GSAP 3 and ScrollTrigger, saved in `public/vendor/` under GSAP's no-charge license.
- **Fonts:** Space Grotesk, Bodoni Moda and Manrope, served from `public/fonts/` under the OFL.

## Run locally

```bash
node scripts/serve.mjs          # http://localhost:5180, serves public/
npm run build                   # writes dist/
npm run preview                 # build, then serve dist/
```

Start the backend too (`cd ../backend && npm start`). Without it, the page still works, but every fact stays hidden and payment stays disabled.

## Configuration

`.env` (see `.env.example`) holds two **public** values:
- `API_BASE_URL`
- `SITE_URL`

The dev server and `scripts/build.mjs` substitute them for `__API_BASE_URL__` and `__SITE_URL__`. A production build fails if either value still points at localhost.

Program facts are **not** set here. Dates, fee, timings, mode, benefits and support contacts come from the backend's `/api/bootcamp`. Anything not confirmed stays hidden.

## Content you may need to add

| What | Where |
|---|---|
| Instructors | `public/data/instructors.json`: an array of `{ "name", "designation", "experience", "expertise": [], "photo", "links": [{ "label", "href" }] }`. Photos go in `public/assets/instructors/`. Set `"active": false` to hide one person. The section stays hidden while the array is empty |
| Student work | `public/data/student-work.json`: `{ "name", "video": "/media/…", "poster", "testimonial", "verifiedResult" }`. Use real work, with the creator's permission |
| Real reels | Add `data-src="/media/<file>.mp4"` to a `<figure class="reel">`. The player switches from the drawn demo to the video |
| Legal pages | `privacy.html`, `terms.html` and `refund.html`. Each shows a "Last updated" date: change it whenever the wording changes. Refund rules are business decisions; keep them in step with what NF Skills actually offers. Have a lawyer review the text if possible |

## Pages

- `/`: the landing page
- `/success`: confirmation, invoice, joining instructions and "Find my registration"
- `/privacy`, `/terms`, `/refund`, `/contact`
- `404.html`

`public/_scenes.html` is a development-only test page and is left out of `dist/`.

## Deploy (Vercel)

1. Import with root directory `frontend`. `vercel.json` sets the build command, `dist` as the output, clean URLs and security headers.
2. Set `API_BASE_URL` and `SITE_URL` in the project environment variables.
