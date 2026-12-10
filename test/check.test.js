'use strict';
// Tests for the checker itself. No network: the HTTP client is either a stub or
// a server started here on a loopback port.

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { checkTarget, checkAll, judge } = require('../src/check');

// ---------------------------------------------------------------- judge

test('judge passes a fast 200 that carries the marker', () => {
  assert.deepEqual(judge({ status: 200, ms: 120, body: 'Amer Karim study planner' }, { budgetMs: 3000, marker: 'Amer Karim' }),
    { ok: true, reason: null });
});

test('judge fails a non-200 and says what came back', () => {
  const v = judge({ status: 404, ms: 50, body: 'nope' }, { budgetMs: 3000, marker: 'Amer Karim' });
  assert.equal(v.ok, false);
  assert.match(v.reason, /404/);
});

test('judge fails a page that is too slow', () => {
  const v = judge({ status: 200, ms: 4200, body: 'Amer Karim' }, { budgetMs: 3000, marker: 'Amer Karim' });
  assert.equal(v.ok, false);
  assert.match(v.reason, /slow/);
  assert.match(v.reason, /4200/);
});

test('judge fails a 200 page that lost its branding', () => {
  const v = judge({ status: 200, ms: 100, body: 'Service unavailable' }, { budgetMs: 3000, marker: 'Amer Karim' });
  assert.equal(v.ok, false);
  assert.match(v.reason, /does not contain "Amer Karim"/);
});

test('judge passes when no marker is wanted', () => {
  assert.equal(judge({ status: 200, ms: 10, body: 'anything' }, { budgetMs: 100, marker: '' }).ok, true);
});

test('judge reports a transport failure in words', () => {
  const v = judge({ status: 0, ms: 8000, body: '', error: 'no answer within 8000 ms' }, { budgetMs: 3000, marker: 'x' });
  assert.equal(v.ok, false);
  assert.match(v.reason, /no answer within 8000 ms/);
});

// ---------------------------------------------------------------- stubs

const stub = (answers) => {
  let call = 0;
  const fn = async () => {
    const answer = answers[Math.min(call, answers.length - 1)];
    call += 1;
    if (answer instanceof Error) throw answer;
    return { status: answer.status, url: 'http://example.test/', text: async () => answer.body };
  };
  fn.calls = () => call;
  return fn;
};

test('a passing target reports its status and time', async () => {
  const fetchImpl = stub([{ status: 200, body: 'Amer Karim' }]);
  const r = await checkTarget({ name: 'A', url: 'http://example.test/', marker: 'Amer Karim' },
    { fetchImpl, retries: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.status, 200);
  assert.equal(r.attempts, 1);
  assert.equal(fetchImpl.calls(), 1);
});

test('a failing target is retried and the attempts are counted', async () => {
  const fetchImpl = stub([{ status: 500, body: 'boom' }]);
  const r = await checkTarget({ name: 'A', url: 'http://example.test/' }, { fetchImpl, retries: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.attempts, 3);
  assert.equal(fetchImpl.calls(), 3);
});

test('a retry that succeeds stops the retries', async () => {
  const fetchImpl = stub([{ status: 503, body: '' }, { status: 200, body: 'Amer Karim' }]);
  const r = await checkTarget({ name: 'A', url: 'http://example.test/' }, { fetchImpl, retries: 3 });
  assert.equal(r.ok, true);
  assert.equal(r.attempts, 2);
});

test('a target budget overrides the run budget', async () => {
  const fetchImpl = stub([{ status: 200, body: 'Amer Karim' }]);
  const slowButAllowed = await checkTarget(
    { name: 'HF', url: 'http://example.test/', budgetMs: 5000 },
    { fetchImpl, budgetMs: 1, retries: 0 });
  assert.equal(slowButAllowed.ok, true);
});

test('a thrown fetch is a failed check, not a crash', async () => {
  const fetchImpl = stub([new Error('getaddrinfo ENOTFOUND')]);
  const r = await checkTarget({ name: 'A', url: 'http://example.test/' }, { fetchImpl, retries: 0 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /request failed/);
});

// ---------------------------------------------------------------- checkAll

test('checkAll keeps the input order and checks every target', async () => {
  const fetchImpl = async (url) => ({
    status: 200,
    url,
    text: async () => (url.includes('bad') ? 'nothing' : 'Amer Karim'),
  });
  const targets = [
    { name: 'one', url: 'http://example.test/one' },
    { name: 'bad', url: 'http://example.test/bad' },
    { name: 'three', url: 'http://example.test/three' },
  ];
  const results = await checkAll(targets, { fetchImpl, retries: 0, concurrency: 2 });
  assert.deepEqual(results.map((r) => r.name), ['one', 'bad', 'three']);
  assert.deepEqual(results.map((r) => r.ok), [true, false, true]);
});

test('checkAll never runs more requests at once than asked', async () => {
  let inFlight = 0;
  let peak = 0;
  const fetchImpl = async () => {
    inFlight += 1;
    peak = Math.max(peak, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    inFlight -= 1;
    return { status: 200, url: 'http://example.test/', text: async () => 'Amer Karim' };
  };
  const targets = Array.from({ length: 9 }, (_, i) => ({ name: `t${i}`, url: 'http://example.test/' }));
  await checkAll(targets, { fetchImpl, retries: 0, concurrency: 3 });
  assert.ok(peak <= 3, `peak concurrency was ${peak}`);
  assert.ok(peak > 1, 'requests should overlap');
});

// ---------------------------------------------------------------- a real server

async function withServer(handler, run) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    return await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('a real 200 page with the marker passes', async () => {
  await withServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<title>Amer Karim Circuit Solver</title>');
  }, async (base) => {
    const r = await checkTarget({ name: 'local', url: `${base}/` }, { retries: 0 });
    assert.equal(r.ok, true);
    assert.equal(r.status, 200);
  });
});

test('a real 500 fails with the status in the reason', async () => {
  await withServer((req, res) => {
    res.writeHead(500);
    res.end('server error');
  }, async (base) => {
    const r = await checkTarget({ name: 'local', url: `${base}/` }, { retries: 0 });
    assert.equal(r.ok, false);
    assert.match(r.reason, /500/);
  });
});

test('a server that never answers fails on the timeout', async () => {
  await withServer(() => { /* deliberately never responds */ }, async (base) => {
    const r = await checkTarget({ name: 'local', url: `${base}/` }, { retries: 0, timeoutMs: 150 });
    assert.equal(r.ok, false);
    assert.match(r.reason, /no answer within 150 ms/);
  });
});

test('a redirect is followed to the final page', async () => {
  await withServer((req, res) => {
    if (req.url === '/old') {
      res.writeHead(302, { location: '/new' });
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('Amer Karim moved here');
  }, async (base) => {
    const r = await checkTarget({ name: 'local', url: `${base}/old` }, { retries: 0 });
    assert.equal(r.ok, true);
    assert.match(r.finalUrl, /\/new$/);
  });
});
