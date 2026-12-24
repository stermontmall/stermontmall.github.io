# Handoff: keep only the Version 8 rule

## Done
- Backup: Supabase `archive.publishing_rules_backup_20261222_cleanup`.
- Live rule: added a START HERE note, removed the old Supabase-Aiven-Neon order, removed the missing validator script step.
- `AGENTS.md` and `post-product.md` now point to Supabase.
- 2026-12-24: added section 10 (completion and recovery) to the live Supabase rule. Backup: `archive.publishing_rules_backup_20261224_section10`. No products published in that step.
- 2026-12-24: added `.github/workflows/rebuild-missing-pages.yml`. Every 30 minutes it starts the page build if an active product added in the last 48 hours has no page. To undo, delete that file.
- 2026-12-24: live rule changed to batches of 5 (default 5) and section 11 (auto-continue) added. Backup: `archive.publishing_rules_backup_20261224_batch5`.

## Left
- Confirm the new check ran green in Actions and that `/p/kungunil-200sl-insecticide-50ml.html` opens.
- Test one ChatGPT run of 5 and see whether it still stops early.
- Owner to say which Version 8 text is theirs. The live rule was cut from about 53,000 to 8,300 characters on 2026-12-24. The last long text is in `archive.publishing_rules_backup_20261224_rewrite`; the short one before section 10 is in `..._section10`. Keep all backups.
- Owner decisions: word count (800 minimum or 600-800) and car pricing (10% markup or 10% margin). The live rule currently says at least 500 words and 10% markup.
- Then clean the remaining old lines in `CLAUDE.md` and the admin rulebook page (still reads Neon).
- Both order numbers confirmed correct by the owner: +254 789 514 060 and +254 748 888 230.
