#!/usr/bin/env node
'use strict';
// Build demo_data.json for the live page.
//
// Two halves, both real:
//   targets  - the live list, read from src/targets.js
//   sample   - a run of the same checker against a local fixture server, so the
//              page can show what a pass and a failure actually look like
//              without pretending it is a live status board.
//
//   node tools/gen_demo.js [--out demo_data.json]

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { checkAll } = require('../src/check');
const { targets } = require('../src/targets');

const outArg = process.argv.indexOf('--out');
const outFile = outArg > -1 ? process.argv[outArg + 1] : 'demo_data.json';

async function main() {
  const fixtures = [
    { name: 'Study Planner', path: '/planner', status: 200, body: '<title>Amer Karim Study Planner</title>', delay: 0 },
    { name: 'Timed Quiz', path: '/quiz', status: 200, body: '<title>Amer Karim Timed Quiz</title>', delay: 60 },
    { name: 'Circuit Solver', path: '/circuit', status: 200, body: '<title>Circuit Solver</title>', delay: 0 },
    { name: 'Team Streak', path: '/streak', status: 500, body: 'server error', delay: 0 },
    { name: 'Sig-Fig Rounder', path: '/sigfig', status: 200, body: '<title>Amer Karim Sig-Fig Rounder</title>', delay: 400 },
  ];

  const server = http.createServer((req, res) => {
    const fixture = fixtures.find((f) => f.path === req.url);
    if (!fixture) { res.writeHead(404); res.end('not found'); return; }
    setTimeout(() => {
      res.writeHead(fixture.status, { 'content-type': 'text/html' });
      res.end(fixture.body);
    }, fixture.delay);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const sampleTargets = fixtures.map((f) => ({
    name: f.name,
    url: `http://127.0.0.1:${port}${f.path}`,
    marker: 'Amer Karim',
    budgetMs: 300,
  }));

  const results = await checkAll(sampleTargets, { retries: 0, concurrency: 3, timeoutMs: 2000 });
  await new Promise((resolve) => server.close(resolve));

  const data = {
    targets: targets.map((t) => ({ name: t.name, url: t.url, marker: t.marker, budgetMs: t.budgetMs })),
    sample: {
      note: 'A sample run of the same checker against a local fixture server: two clean passes, one slow page, one page that lost its branding, one server error.',
      results: results.map((r) => ({
        name: r.name, ok: r.ok, status: r.status, ms: r.ms, reason: r.reason,
      })),
    },
  };

  fs.writeFileSync(outFile, `${JSON.stringify(data, null, 1)}\n`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`wrote ${outFile}: ${data.targets.length} targets, sample run ${results.length - failed} pass / ${failed} fail`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
