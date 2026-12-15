// Guards the failover rule: the hourly Neon -> Supabase mirror must never overwrite an order that was
// edited in the Supabase emergency admin and has not been pushed back to Neon yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const script = readFileSync(new URL('./scripts/sync-neon-to-supabase.mjs', import.meta.url), 'utf8');

test('mirror reads orders with pending failover edits before copying orders', () => {
  assert.match(script, /failover_edit_pending=eq\.true/);
  assert.ok(script.indexOf('pendingFailoverRefs()') < script.indexOf("upsert('orders'"));
});

test('mirror only upserts orders that have no pending failover edit', () => {
  assert.match(script, /ordersToMirror = orders\.filter\(row => !pendingRefs\.has\(row\.ref\)\)/);
  assert.match(script, /upsert\('orders', 'ref', ordersToMirror\)/);
  assert.doesNotMatch(script, /upsert\('orders', 'ref', orders\)/);
});

test('mirror stops instead of guessing when pending edits cannot be read', () => {
  assert.match(script, /Could not read orders with pending failover edits/);
});
