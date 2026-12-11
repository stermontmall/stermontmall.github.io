# HANDOFF: phone and WhatsApp number change (wip-update-phone-number-legacy)

Date: 2026-12-04. This is a historical, superseded contact-number handoff. Current official customer-care / WhatsApp number: +254 789 514 060.

The retired customer-care number is intentionally omitted here to prevent accidental reuse.

## Done
- Repo: every occurrence of 789514060 / "789 514 060" / "789-514-060" in text files was replaced with the then-current customer-care number in one commit (fcec188, 6,172 lines in many files: static pages, services/, p/, c/, generator scripts such as generate-products.mjs, seo-*.mjs, order-emails.js, checkout-deferred.js, wa-float.js, adverts.js, mobile-shell/pp-whatsapp.js). This covers tel: links, wa.me links, visible text and JSON-LD telephone. Other historical handoff notes were left unchanged at that time; this document is now superseded.
- The one-off workflow used for the replacement was added and deleted again on this branch (it is not in the final diff).
- Neon (project restless-shape-79120240): public.products.description updated on 233 rows and public.publishing_rules.content on 1 row (the generated /p/ pages are rebuilt from these, so without this the old number would have come back on the next build). public.storefront_products is a view, so it follows automatically.
- Neon backups of the pre-migration text: archive.products_phone_backup_20261204 (id, slug, description) and archive.publishing_rules_phone_backup_20261204 (key, content).

## Not changed
- Neon archive.* backup tables and public.products.description_backup may contain the retired contact text (they are backups, not shown on the site).
- No schema changes. No seo-titles.mjs, seo-meta.mjs, seo-fixes.mjs, category-hubs.mjs or check-product-pages.mjs logic was edited (number text only).

## Left
- Open the PR into main, wait for CI (validate, route-regression, mobile-shell). If a test asserts the old number, update that test to the new number.
- After merge and green Actions: check the live URLs listed in the PR description, then a final search of the live site for any retired customer-care contact.
- Roll back (if needed): revert the PR; restore descriptions from the two archive tables above.
