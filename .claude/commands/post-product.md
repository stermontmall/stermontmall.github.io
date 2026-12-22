---
description: Publish Stermont Arcade products using the live Version 8 rule.
---

# /post-product

1. Read the live rule from Supabase project `wuuufrmsngawrmgxzlfm`:
   `SELECT content FROM public.publishing_rules WHERE key = 'publish_products';`
2. Follow it end to end and publish to `public.products` in the same project.
3. Do not follow superseded publishing, pricing, photo or activation instructions.
4. If the rule cannot be read, stop and report that.
