# HANDOFF: admin approve/reject for every order + order tracking (branch wip-admin-orders-tracking)

Date: 2026-11-29. Status: code pushed to the branch, database change already live in Neon, NOT merged, NOT tested in a browser.

## Request
Owner: "Fix my admin, I need it to have an approve and reject button for all orders then manage order tracking."

## Findings
- /neon-admin.html (catalogue admin) had no way to reach orders. /neon-admin-orders.html existed but was only reachable from the staff alert email link.
- On the orders page, Approve showed only on pending orders and Decline only on pending/approved ones; packed and delivered orders had no Reject, and there was no real tracking (no courier, ETA, message or history, and no out-for-delivery stage).
- Neon (project stermont-arcade-temporary, database stermont): public.orders has status (pending|paid|declined) and stage (pending|confirmed|packed|delivered, null when declined). RLS: admins (is_store_admin()) can select and update; anonymous can only insert pending orders. track_order(p_ref, p_phone) is SECURITY DEFINER and is what track.html calls.

## Done
- Neon (applied 2026-11-29, also saved as sql/order-tracking-admin.sql): orders gets decline_reason, courier, tracking_code, eta, tracking_note; new table order_events (RLS: admin read + insert only) with a backfill of "Order placed" and the current state for the 5 existing orders; track_order() now also returns tracking, reason and events. Additive: the old track.html still works against it.
- neon-admin-orders.html: Approve (pending and rejected orders) and Reject (every order that is not already rejected, with a reason that the customer sees), next-step button, filter tabs with counts, search, and a "Tracking & updates" box per approved order: stage (confirmed, packed, out for delivery, delivered; pickup orders use ready for collection and collected), courier or rider, tracking number or rider phone, expected time, message to the customer, optional email. Every change is written to order_events and admin_audit_log.
- neon-admin.html: header link "Orders & tracking".
- order-emails.js: STMOrderEmails.status(order, state, extra) with a new dispatched (out for delivery) email and the courier, tracking, ETA, message or rejection reason in the email.
- track.html: friendly status labels, courier/ETA/message, progress timeline, rejection reason.

## Left
- Open the PR into main and let CI run. No build script, seo-*.mjs, category-hubs.mjs or check-product-pages.mjs was touched. Note: `validate` may still fail on main for older reasons (see HANDOFF.md).
- After merge and GitHub Pages deploys: sign in at /neon-admin.html, open Orders & tracking, check order STM-DVT2ED6L (pending since 2026-11-29): approve or reject it, save a tracking update, then open /track.html with its ref and phone and confirm the timeline shows.
- Test emails: EmailJS template_n60yao4 is shared by all order emails; the new html_body is sent the same way as before.
- Not changed: checkout-deferred.js still shows the old M-Pesa account number and sql/track_order.sql is the old version (superseded by sql/order-tracking-admin.sql).
