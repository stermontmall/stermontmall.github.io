# Instructions for any Claude session on this repo

> **PRODUCT PUBLISHING SOURCE OF TRUTH (Version 8):** Use Neon `stermont.public.publishing_rules` key `publish_products`; the exact repository mirror is `PUBLISHING_RULES.md`. Do not follow superseded product/photo instructions or use Supabase as a product-publishing source. Read the live Neon rule first for every publishing task.

## Product posting — mandatory

For every request to discover, add, post, or publish products or product photos, read the root `PUBLISHING_RULES.md` and fetch the live Neon Version 8 source:
`SELECT content FROM public.publishing_rules WHERE key = 'publish_products';`
Neon project: `restless-shape-79120240`, database: `stermont`. If Neon cannot be read, use the exact root-file mirror. Follow Version 8 end-to-end; product creation, price, stock, and publishing writes stay in Neon. Supabase project `stermont-fallback` is a standby mirror only: the storefront may read active catalogue data from Supabase when Neon fails, checkout may queue an order there after a definitive Neon rejection or Neon Auth failure, and tracking checks both providers. Never put a Supabase secret/service-role key in browser code; only the publishable key is allowed. Keep the static `catalog-snapshot.json` as the third fallback. Supabase is not the V8 publishing source. Internal category-to-product, product-to-product and editorial recommendation links use the canonical `/p/<slug>.html` route. Functional checkout, pack-selection and WhatsApp actions continue to use the Version 8 mobile-shell `/?product=<slug>` route. Keep `/p/<slug>.html` pages live and indexable for Google.

## Handoff and progress saving
1. FIRST read `HANDOFF-live.md` (newest progress, wins over everything), THEN `HANDOFF.md` (long history).
2. AUTO-SAVE RULE (owner): after every step (commit, merge, finding, blocker) update `HANDOFF-live.md` straight away: Done / In progress / Next / Blocked, with links and exact commands. The owner may hit a usage limit at any moment and continue on another Claude account; an unsaved step is lost.
   - Save when a task starts, when each task finishes, BEFORE any long command (clone, test run, build) with the exact command to re-run, and whenever blocked.
   - Commit and push `HANDOFF-live.md` with each step (on the `wip-` branch, or on `main` for note-only commits). Add one line to `HANDOFF.md` only when a branch is finished or merged.
   - Each entry: date and time (Africa/Nairobi), what changed, branch and commit, exact next command.
3. Working rules: small steps on a `wip-<task>` branch, push after each, merge to `main` only when finished AND tested. Never edit generated pages (`p/`, `c/`, `guides/`, `blog/index.html`, `sitemap*.xml`); edit the generators. Bump `?v=` in `index.html` for every change to `mobile-shell/app.js` or `tailwind.css`. Back up old product text in Neon `description_backup` before changing a product description. Do not touch product titles unless explicitly asked.
4. If the sandbox has no network or clone, say which tests could not be run and put the exact command in `HANDOFF-live.md`.
5. To rebuild product pages NEVER edit or rewrite `.github/workflows/product-pages.yml` (on 2026-11-08 a commit replaced it with comments only and no page was rebuilt for two hours). Trigger it with `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`. `workflow-guard.yml` fails the push if any workflow file is empty or invalid. Owner-approved exception (2026-11-16): the commit step and the conflict-resolution `case` list in that workflow include `robots.txt`, so the generated `robots.txt` is committed with the other generated files. Keep that addition when touching the workflow; do not remove it.
6. Never link to `/classic.html`; the checkout is `/checkout.html` (opened only inside the shell). `no-classic-hop.test.mjs` enforces this.


## Product data notes (pricing and word-count rules moved to the bulk publishing rule below)
- Pricing, stock defaults and description length are set by `