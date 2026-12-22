// Pure helpers for the ImageKit uploader: backup sources, logo rejection, retry.
export function groupByName(lines, cleanName) {
  const groups = new Map();
  for (const line of lines) {
    const sep = line.indexOf('|');
    const name = cleanName(sep >= 0 ? line.slice(0, sep) : line);
    if (!name) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(line);
  }
  return groups; // every line for a name is a candidate, tried in queue order
}

export function isNonProductImage(value) {
  try {
    const u = new URL(value);
    const path = decodeURIComponent(u.pathname).toLowerCase();
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    return /logo|banner|placeholder|no-?image|\/_og\//.test(path) || path.split('/').pop().includes(host);
  } catch { return false; }
}

export async function fetchRetry(url, options = {}, { tries = 3, timeoutMs = 15000, waitMs = 1500, fetchFn = fetch } = {}) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetchFn(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
      if (i >= tries || (r.status !== 429 && r.status < 500)) return r; // 403/404 are final: move to the next source
    } catch (e) {
      if (i >= tries) throw e;
    }
    await new Promise((done) => setTimeout(done, waitMs * i));
  }
}
