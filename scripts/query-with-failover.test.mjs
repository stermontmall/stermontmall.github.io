import assert from 'node:assert/strict';
import { queryWithFailover, isNeonFailoverError } from './query-with-failover.mjs';

{
  const result = await queryWithFailover({
    neon: async () => ['primary'],
    supabase: async () => ['standby']
  });
  assert.equal(result.source, 'neon');
  assert.deepEqual(result.data, ['primary']);
}
{
  let supabaseCalls = 0;
  const result = await queryWithFailover({
    neon: async () => { const e = new Error('too many connections'); e.code = '53300'; throw e; },
    supabase: async () => { supabaseCalls++; return ['standby']; }
  });
  assert.equal(result.source, 'supabase');
  assert.equal(supabaseCalls, 1);
}
{
  const result = await queryWithFailover({
    neon: async () => ['must not run'],
    supabase: async () => ['forced standby'],
    forceNeonFail: true
  });
  assert.equal(result.source, 'supabase');
}
{
  const result = await queryWithFailover({
    neon: async () => { const e = new Error('quota exceeded'); e.code = '402'; throw e; },
    supabase: async () => { throw new Error('standby offline'); },
    snapshot: async () => ['snapshot']
  });
  assert.equal(result.source, 'snapshot');
}
{
  let supabaseCalls = 0;
  const unauthorized = new Error('Neon HTTP 401');
  unauthorized.status = 401;
  assert.equal(isNeonFailoverError(unauthorized), false);
  for (const status of [402, 408, 425, 429, 500, 502, 503, 504]) {
    const transient = new Error('Neon HTTP ' + status);
    transient.status = status;
    assert.equal(isNeonFailoverError(transient), true, 'HTTP ' + status + ' must activate standby failover');
  }
  await assert.rejects(() => queryWithFailover({
    neon: async () => { throw unauthorized; },
    supabase: async () => { supabaseCalls++; return ['should not run']; }
  }), /HTTP 401/);
  assert.equal(supabaseCalls, 0);
}
{
  const result = await queryWithFailover({
    neon: () => new Promise(resolve => setTimeout(() => resolve(['late']), 50)),
    supabase: async () => ['fast standby'],
    timeoutMs: 5
  });
  assert.equal(result.source, 'supabase');
}
console.log('query-with-failover: 6 tests passed');
