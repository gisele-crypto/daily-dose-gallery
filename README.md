# Studio DSGNN

Website of Studio DSGNN, Blaricum (a trade name of Rocking Roses): art, interior and design.
Astro (static) on Netlify, content in Sanity, payments with Mollie.

- `npm install`, then `npm run dev` for the site and `npm run studio` for the CMS locally.
- `npm run build` builds the site into `dist/` and, when `SANITY_STUDIO_PROJECT_ID` is set, the CMS into `dist/cms/` (served at `/cms`).
- Content comes from Sanity when `SANITY_STUDIO_PROJECT_ID` is set. Anything missing there falls back to `content/` and `images/`.
- Shop: `netlify/functions/checkout.mjs`, `mollie-webhook.mjs`, `order-status.mjs` (see `docs/MOLLIE.md`). Tests: `npm test`.
- Instagram feed: `docs/INSTAGRAM.md`. Newsletter: `docs/LAPOSTA.md`.
- Import starting content into Sanity: `npm run import` (existing documents are skipped).
- Owner manual (Dutch): `HANDLEIDING-CMS.md`.
