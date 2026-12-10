'use strict';
// One target, one verdict. Everything here takes its HTTP client as an
// argument so the tests can drive it without a network.

const DEFAULTS = { timeoutMs: 8000, retries: 1, budgetMs: 3000, marker: 'Amer Karim' };

async function once(target, { fetchImpl, timeoutMs }) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(target.url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'amer-karim-study-tools-health-check' },
    });
    const body = await response.text();
    return {
      status: response.status,
      finalUrl: response.url || target.url,
      body,
      ms: Date.now() - started,
    };
  } catch (error) {
    const timedOut = error && (error.name === 'AbortError' || error.name === 'TimeoutError');
    return {
      status: 0,
      finalUrl: target.url,
      body: '',
      ms: Date.now() - started,
      error: timedOut ? `no answer within ${timeoutMs} ms` : `request failed: ${error && error.message}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

// Returns { name, url, ok, status, ms, reason }. reason is a short phrase a
// person can read, and null when the check passed.
async function checkTarget(target, options = {}) {
  const settings = { ...DEFAULTS, ...options };
  const budgetMs = target.budgetMs || settings.budgetMs;
  const marker = target.marker || settings.marker;
  const attempts = Math.max(1, Number(settings.retries) + 1);

  let last;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    last = await once(target, { fetchImpl: settings.fetchImpl || fetch, timeoutMs: settings.timeoutMs });
    const verdict = judge(last, { budgetMs, marker });
    if (verdict.ok) {
      return {
        name: target.name, url: target.url, ok: true,
        status: last.status, ms: last.ms, attempts: attempt, reason: null,
        finalUrl: last.finalUrl,
      };
    }
    last.verdict = verdict;
  }

  return {
    name: target.name,
    url: target.url,
    ok: false,
    status: last.status,
    ms: last.ms,
    attempts,
    reason: last.verdict.reason,
    finalUrl: last.finalUrl,
  };
}

function judge(result, { budgetMs, marker }) {
  if (result.error) return { ok: false, reason: result.error };
  if (result.status !== 200) return { ok: false, reason: `answered ${result.status}, not 200` };
  if (result.ms > budgetMs) return { ok: false, reason: `slow: ${result.ms} ms over a ${budgetMs} ms budget` };
  if (marker && !result.body.includes(marker)) return { ok: false, reason: `the page does not contain "${marker}"` };
  return { ok: true, reason: null };
}

// Run every target, at most `concurrency` at a time, keeping the input order.
async function checkAll(targets, options = {}) {
  const concurrency = Math.max(1, Number(options.concurrency) || 4);
  const results = new Array(targets.length);
  let next = 0;
  async function worker() {
    while (true) {
      const index = next;
      next += 1;
      if (index >= targets.length) return;
      results[index] = await checkTarget(targets[index], options);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  return results;
}

module.exports = { checkTarget, checkAll, judge, DEFAULTS };
