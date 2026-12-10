#!/usr/bin/env node
'use strict';
// Check that every Amer Karim study tool is up, fast and carrying its branding.
//
//   node bin/health-check.js [--json] [--only NAME] [--timeout MS]
//                            [--budget MS] [--retries N] [--concurrency N]
//                            [--file targets.json]
//
// Exit codes: 0 every target passed, 1 at least one failed, 2 bad usage.

const { checkAll } = require('../src/check');
const { targets } = require('../src/targets');

const USAGE = `usage: health-check [--json] [--only NAME] [--timeout MS] [--budget MS]
                    [--retries N] [--concurrency N] [--list]

  --json           machine-readable report
  --only NAME      only targets whose name contains NAME (case-insensitive)
  --timeout MS     give up on a single request after MS (default 8000)
  --budget MS      slowest acceptable answer, in ms (default 3000, per target)
  --retries N      retries after the first attempt (default 1)
  --concurrency N  requests in flight at once (default 4)
  --list           print the target list and exit
  --file PATH      check the targets in a JSON file instead of the built-in list
`;

function parse(argv) {
  const options = { json: false, only: null, timeout: 8000, budget: 3000, retries: 1, concurrency: 4, list: false, file: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const takeValue = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`${arg} needs a value`);
      }
      i += 1;
      return value;
    };
    switch (arg) {
      case '--json': options.json = true; break;
      case '--list': options.list = true; break;
      case '--only': options.only = takeValue(); break;
      case '--file': options.file = takeValue(); break;
      case '--timeout': options.timeout = number(arg, takeValue()); break;
      case '--budget': options.budget = number(arg, takeValue()); break;
      case '--retries': options.retries = number(arg, takeValue()); break;
      case '--concurrency': options.concurrency = number(arg, takeValue()); break;
      case '-h':
      case '--help': options.help = true; break;
      default: throw new Error(`unknown option ${arg}`);
    }
  }
  return options;
}

// A target list from a file: [{ "name": ..., "url": ..., "marker": ..., "budgetMs": ... }]
function loadTargets(path) {
  const fs = require('node:fs');
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read targets from ${path}: ${error.message}`);
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`${path} must hold a non-empty array of targets`);
  }
  parsed.forEach((t, i) => {
    if (!t || typeof t.name !== 'string' || typeof t.url !== 'string') {
      throw new Error(`target ${i} in ${path} needs a name and a url`);
    }
  });
  return parsed;
}

function number(flag, value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${flag} needs a whole number, got "${value}"`);
  return n;
}

function table(results) {
  const width = Math.max(...results.map((r) => r.name.length), 6);
  const lines = [`${'target'.padEnd(width)}  ${'result'.padEnd(6)}  ${'code'.padEnd(4)}  ${'ms'.padStart(6)}  detail`];
  for (const r of results) {
    lines.push(`${r.name.padEnd(width)}  ${(r.ok ? 'pass' : 'FAIL').padEnd(6)}  ${String(r.status).padEnd(4)}  ${String(r.ms).padStart(6)}  ${r.reason || ''}`);
  }
  return lines.join('\n');
}

async function main(argv) {
  let options;
  try {
    options = parse(argv);
  } catch (error) {
    process.stderr.write(`health-check: ${error.message}\n\n${USAGE}`);
    return 2;
  }
  if (options.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (options.list) {
    for (const t of targets) process.stdout.write(`${t.name}\t${t.url}\n`);
    return 0;
  }

  let list = targets;
  if (options.file) {
    try {
      list = loadTargets(options.file);
    } catch (error) {
      process.stderr.write(`health-check: ${error.message}\n`);
      return 2;
    }
  }

  const chosen = options.only
    ? list.filter((t) => t.name.toLowerCase().includes(options.only.toLowerCase()))
    : list;

  if (chosen.length === 0) {
    process.stderr.write(`health-check: no target matches "${options.only}"\n`);
    return 2;
  }

  const started = Date.now();
  const results = await checkAll(chosen, {
    timeoutMs: options.timeout,
    budgetMs: options.budget,
    retries: options.retries,
    concurrency: options.concurrency,
  });
  const failed = results.filter((r) => !r.ok);

  if (options.json) {
    process.stdout.write(`${JSON.stringify({
      ok: failed.length === 0,
      checked: results.length,
      failed: failed.length,
      durationMs: Date.now() - started,
      results,
    }, null, 2)}\n`);
  } else {
    process.stdout.write(`${table(results)}\n\n`);
    process.stdout.write(failed.length === 0
      ? `all ${results.length} targets passed in ${Date.now() - started} ms\n`
      : `${failed.length} of ${results.length} targets failed\n`);
  }
  return failed.length === 0 ? 0 : 1;
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`health-check: ${error && error.stack ? error.stack : error}\n`);
  process.exitCode = 1;
});
