'use strict';
// The command line itself: flags, exit codes and the report it prints.

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

const CLI = path.join(__dirname, '..', 'bin', 'health-check.js');

function run(args) {
  return new Promise((resolve) => {
    execFile(process.execPath, [CLI, ...args], { timeout: 20000 }, (error, stdout, stderr) => {
      resolve({ code: error && typeof error.code === 'number' ? error.code : (error ? 1 : 0), stdout, stderr });
    });
  });
}

test('--list prints one target per line with its url', async () => {
  const { code, stdout } = await run(['--list']);
  assert.equal(code, 0);
  const lines = stdout.trim().split('\n');
  assert.ok(lines.length >= 9, `only ${lines.length} targets listed`);
  for (const line of lines) assert.match(line, /^.+\thttps?:\/\/.+/);
});

test('--help explains the flags and exits 0', async () => {
  const { code, stdout } = await run(['--help']);
  assert.equal(code, 0);
  assert.match(stdout, /--only/);
  assert.match(stdout, /--file/);
});

test('an unknown flag is a usage error', async () => {
  const { code, stderr } = await run(['--nope']);
  assert.equal(code, 2);
  assert.match(stderr, /unknown option --nope/);
});

test('a flag without a value is a usage error', async () => {
  const { code, stderr } = await run(['--only']);
  assert.equal(code, 2);
  assert.match(stderr, /needs a value/);
});

test('a non-numeric budget is a usage error', async () => {
  const { code, stderr } = await run(['--budget', 'soon']);
  assert.equal(code, 2);
  assert.match(stderr, /whole number/);
});

test('--only with no match is a usage error, not a silent pass', async () => {
  const { code, stderr } = await run(['--only', 'no-such-tool']);
  assert.equal(code, 2);
  assert.match(stderr, /no target matches/);
});

test('a missing targets file is a usage error', async () => {
  const { code, stderr } = await run(['--file', '/nonexistent/targets.json']);
  assert.equal(code, 2);
  assert.match(stderr, /cannot read targets/);
});

test('the whole run passes and prints a table against a local server', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<title>Amer Karim Study Planner</title>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-'));
  const file = path.join(dir, 'targets.json');
  fs.writeFileSync(file, JSON.stringify([
    { name: 'Local One', url: `http://127.0.0.1:${port}/one` },
    { name: 'Local Two', url: `http://127.0.0.1:${port}/two`, budgetMs: 4000 },
  ]));
  try {
    const { code, stdout } = await run(['--file', file, '--retries', '0']);
    assert.equal(code, 0, stdout);
    assert.match(stdout, /Local One\s+pass/);
    assert.match(stdout, /all 2 targets passed/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a failing target makes the run exit 1 and shows the reason', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/broken') { res.writeHead(503); res.end('down'); return; }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('Amer Karim');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-'));
  const file = path.join(dir, 'targets.json');
  fs.writeFileSync(file, JSON.stringify([
    { name: 'Fine', url: `http://127.0.0.1:${port}/ok` },
    { name: 'Broken', url: `http://127.0.0.1:${port}/broken` },
  ]));
  try {
    const { code, stdout } = await run(['--file', file, '--retries', '0']);
    assert.equal(code, 1);
    assert.match(stdout, /Broken\s+FAIL\s+503/);
    assert.match(stdout, /1 of 2 targets failed/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('--json prints a report a program can read', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('Amer Karim');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-'));
  const file = path.join(dir, 'targets.json');
  fs.writeFileSync(file, JSON.stringify([{ name: 'Solo', url: `http://127.0.0.1:${port}/` }]));
  try {
    const { code, stdout } = await run(['--file', file, '--json', '--retries', '0']);
    assert.equal(code, 0);
    const report = JSON.parse(stdout);
    assert.equal(report.ok, true);
    assert.equal(report.checked, 1);
    assert.equal(report.failed, 0);
    assert.equal(report.results[0].name, 'Solo');
    assert.equal(report.results[0].status, 200);
    assert.equal(typeof report.durationMs, 'number');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
