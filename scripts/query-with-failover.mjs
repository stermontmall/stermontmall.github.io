// Shared Neon -> Supabase -> committed-snapshot read failover.
// Providers are callbacks so Node build scripts and tests can supply their own adapters.
// Only connection/quota/timeout failures trigger a provider switch; auth/schema errors stay visible.
const FAILOVER_CODES = new Set([
  '402', '408', '425', '429', '500', '502', '503', '504', '53300', '57P01', 'ECONNREFUSED', 'ECONNRESET',
  'ETIMEDOUT', 'ESOCKETTIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT'
]);
const FAILOVER_TEXT = /quota|exceeded|too many connections|remaining connection slots|connection refused|connection reset|server closed the connection|terminating connection|timeout|timed out|temporarily unavailable/i;

export function isNeonFailoverError(error) {
  const code = String(error?.code ?? error?.status ?? error?.statusCode ?? '');
  return FAILOVER_CODES.has(code) || FAILOVER_TEXT.test(String(error?.message ?? error ?? ''));
}

function withTimeout(promise, timeoutMs, label) {
  let timer;
  return Promise.race([
    Promise.resolve().then(promise),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error(label + ' timed out after ' + timeoutMs + 'ms');
        error.code = 'ETIMEDOUT';
        reject(error);
      }, timeoutMs);
    })
  ]).finally(() => clearTimeout(timer));
}

export async function queryWithFailover({
  neon,
  supabase,
  snapshot,
  timeoutMs = 5000,
  supabaseTimeoutMs = 10000,
  forceNeonFail = process.env.FORCE_NEON_FAIL === 'true',
  validate = value => value !== null && value !== undefined && (!Array.isArray(value) || value.length > 0),
  label = 'catalogue query'
}) {
  if (typeof neon !== 'function') throw new TypeError(label + ': neon provider is required');
  if (typeof supabase !== 'function') throw new TypeError(label + ': supabase provider is required');

  let neonError;
  try {
    if (forceNeonFail) {
      const forced = new Error('FORCE_NEON_FAIL=true: simulated Neon quota/connection failure');
      forced.code = '53300';
      throw forced;
    }
    const data = await withTimeout(() => neon(), timeoutMs, 'Neon ' + label);
    if (!validate(data)) {
      const invalid = new Error('Neon ' + label + ' returned incomplete data');
      invalid.code = '53300';
      throw invalid;
    }
    return { data, source: 'neon', neonError: null };
  } catch (error) {
    neonError = error;
    if (!forceNeonFail && !isNeonFailoverError(error)) throw error;
  }

  let supabaseError;
  try {
    const data = await withTimeout(() => supabase(), supabaseTimeoutMs, 'Supabase ' + label);
    if (!validate(data)) throw new Error('Supabase ' + label + ' returned incomplete data');
    return { data, source: 'supabase', neonError: String(neonError?.message ?? neonError) };
  } catch (error) {
    supabaseError = error;
  }

  if (typeof snapshot === 'function') {
    try {
      const data = await snapshot();
      if (!validate(data)) throw new Error('Static snapshot ' + label + ' returned incomplete data');
      return {
        data,
        source: 'snapshot',
        neonError: String(neonError?.message ?? neonError),
        supabaseError: String(supabaseError?.message ?? supabaseError)
      };
    } catch (snapshotError) {
      throw new AggregateError([neonError, supabaseError, snapshotError], label + ' failed on Neon, Supabase and static snapshot');
    }
  }

  throw new AggregateError([neonError, supabaseError], label + ' failed on Neon and Supabase');
}
