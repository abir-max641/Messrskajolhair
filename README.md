# Messrs Kajol Hair – website

Hair cap manufacturer website with a database-driven catalog, inquiry form and a secure admin panel.
Plain HTML/CSS/JS + Vercel serverless functions (no framework). Postgres (Neon / Vercel Postgres) for data, Vercel Blob for images.

## Structure
- `public/` – static pages (`index, products, about, factory, contact, admin`), CSS, JS, images, `robots.txt`
- `api/public.js` – public JSON API (products, categories, gallery, content, inquiry submit)
- `api/admin.js` – admin JSON API (session-protected: products, categories, inquiries, gallery, testimonials, content, image upload)
- `api/page-product.js` – server-rendered product page `/product/<slug>` (SEO + JSON-LD); `api/sitemap.js` – `/sitemap.xml`
- `lib/` – DB, auth, validation, layout. `db/schema.sql` – tables (also created automatically, additive only, `CREATE TABLE IF NOT EXISTS`)
- `src/pages` + `scripts/build-pages.mjs` – sources for the static pages. After editing, run `node scripts/build-pages.mjs` and commit `public/*.html`.
- `tests/` – API and browser tests

## Environment variables
| Name | Required | Notes |
|---|---|---|
| `ADMIN_PASSWORD` | yes | Admin login password (long and unique) |
| `SESSION_SECRET` | yes | Random string, 32+ characters, signs the login cookie |
| `DATABASE_URL` (or `POSTGRES_URL`) | yes | Added automatically when you connect a Neon / Vercel Postgres database to the project |
| `BLOB_READ_WRITE_TOKEN` | yes (for image upload) | Added automatically when you create a Vercel Blob store and connect it |
| `SITE_URL` | optional | Canonical URL, defaults to `https://messrskajolhair.vercel.app` |

Secrets are only read on the server. Nothing secret is in the browser code.

## Deploy to Vercel
1. Upload/push this folder to the GitHub repo `abir-max641/Messrskajolhair` (replace the old files).
2. Vercel → your project → **Storage** → create/connect a **Postgres (Neon)** database and a **Blob** store, and connect both to this project.
3. Vercel → **Settings → Environment Variables**: add `ADMIN_PASSWORD` and `SESSION_SECRET` (Production, Preview).
4. **Redeploy**. Framework preset: *Other*. No build command is needed (`public/` is served as-is, `vercel.json` sets it).
5. Open `/admin`, log in, add categories and products, then fill in **Site content** (email, address, Google Maps embed link – these stay hidden until you enter them).
6. Submit the sitemap `https://<your-domain>/sitemap.xml` in Google Search Console.

## Notes
- The old site stored its catalog/admin data in the browser only; there was no server database, so nothing could be migrated automatically. Add products again in the new admin.
- Photos: upload real factory and product photos in the admin (Gallery / Products). The homepage banner photo is low resolution – replace `public/img/hero-bg.jpg` and `factory-team.jpg` with a better photo.
- All wording on the site is generic. Check it, and only add facts (certifications, history, capacity, testimonials) that are true.

## Local tests
Tests need a Postgres database and the two dependencies installed (`npm install`). `node scripts/dev-server.mjs` runs the site locally like Vercel;
then `BASE=http://localhost:3000 ADMIN_PASSWORD=... node tests/api.test.mjs` and `python3 tests/browser_test.py` (Playwright).
