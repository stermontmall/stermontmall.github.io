# HANDOFF: phone and WhatsApp number change (wip-update-phone-number-254748888230)

Date: 2026-12-04. Owner request: change the website phone number to +254748888230 and use it for both WhatsApp and calls.

Old number: +254 789 514 060 (254789514060, set on 2026-11-23 in PR #1076). New number: +254 748 888 230 (254748888230).

## Done
- Repo: every occurrence of 789514060 / "789 514 060" / "789-514-060" in text files was replaced with the new number in one commit (fcec188, 6,172 lines in many files: static pages, services/, p/, c/, generator scripts such as generate-products.mjs, seo-*.mjs, order-emails.js, checkout-deferred.js, wa-float.js, adverts.js, mobile-shell/pp-whatsapp.js). This covers tel: links, wa.me links, visible text and JSON-LD telephone. HANDOFF*.md history notes were left unchanged on purpose, so they still mention the old number.
- The one-off workflow used for the replacement was added and deleted again on this branch (it is not in the final diff).
- Neon (project restless-shape-79120240): public.products.description updated on 233 rows and public.publishing_rules.content on 1 row (the generated /p/ pages are rebuilt from these, so without this the old number would have come back on the next build). public.storefront_products is a view, so it follows automatically.
- Neon backups of the old text: archive.products_phone_backup_20261204 (id, slug, description) and archive.publishing_rules_phone_backup_20261204 (key, content).

## Not changed
- Neon archive.* backup tables and public.products.description_backup still contain the old number (they are backups, not shown on the site).
- No schema changes. No seo-titles.mjs, seo-meta.mjs, seo-fixes.mjs, category-hubs.mjs or check-product-pages.mjs logic was edited (number text only).

## Left
- Open the PR into main, wait for CI (validate, route-regression, mobile-shell). If a test asserts the old number, update that test to the new number.
- After merge and green Actions: check the live URLs listed in the PR description, then a final search of the live site for the old number.
- Roll back (if needed): revert the PR; restore descriptions from the two archive tables above.
