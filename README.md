<!-- ak-author -->
<p align="center">
  <a href="https://eng-amer-karim.vercel.app"><img src="author.png" width="88" height="88" alt="Eng. Amer Karim"></a><br>
  <a href="https://eng-amer-karim.vercel.app"><b>Eng. Amer Karim</b> — Senior 2027 · One Day or Day One</a>
</p>

---

# Amer Karim Study Tools Health Check

One command that asks every live Amer Karim study tool the same three questions: does it answer 200, does it answer inside its time budget, and does the page still carry its branding? A tool that fails gets a plain reason, and the run exits non-zero so a cron job or a CI step notices.

Live page: https://amerkarim114-hab.github.io/Amer-Karim-Study-Tools-Health-Check/

It replaces the old Postman collection and its 15 line script: same nine URLs, but the checks are testable, the report is machine readable, and the Postman collection is gone because nothing in the repo needs it.

## What it checks

Each target has a URL, a marker and a time budget:

```js
{ name: 'Circuit Solver', url: 'https://amerkarim114-hab.github.io/Amer-Karim-Circuit-Solver/',
  marker: 'Amer Karim', budgetMs: 3000 }
```

A target passes when the final response is a 200, arrives inside its budget, and contains the marker. The marker matters: an error page or a parking page can answer 200 and still not be the tool. Redirects are followed, so a moved tool is reported against the page it really serves.

## Use

Needs Node 18 or newer. Nothing else, no dependencies.

```sh
node bin/health-check.js
```

```
target                result  code      ms  detail
Study Planner         pass    200      412
Team Streak           pass    200      380
Circuit Solver        FAIL    200     4210  slow: 4210 ms over a 3000 ms budget
Sig-Fig Rounder       FAIL    200      290  the page does not contain "Amer Karim"

2 of 9 targets failed
```

Flags:

- `--json` the same run as one JSON object: `{ ok, checked, failed, durationMs, results: [...] }`
- `--only NAME` targets whose name contains NAME, case-insensitive
- `--file PATH` a JSON list of targets instead of the built-in list, `[{ "name", "url", "marker", "budgetMs" }]`
- `--timeout MS` give up on a single request (default 8000)
- `--budget MS` the slowest acceptable answer where a target has no budget of its own (default 3000)
- `--retries N` retries after the first attempt (default 1), so one flaky answer does not fail the run
- `--concurrency N` requests in flight at once (default 4)
- `--list` print the targets and exit

Exit codes: 0 everything passed, 1 something failed, 2 bad usage. Asking for `--only` with a name that matches nothing is a usage error rather than a silent pass, because a typo should not look like a clean run.

## How it is checked

`npm test` runs 27 tests with the built-in `node --test`, no network needed:

- the verdict function on its own: a fast 200 with the marker, a 404, a page over budget, a 200 that lost its branding, a transport failure
- retries: a failing target is retried and the attempt count is right, a retry that succeeds stops early, a per-target budget overrides the run budget, a thrown request is a failed check rather than a crash
- the runner: results keep the input order, every target is checked, and no more than the requested number of requests are ever in flight
- real HTTP against a loopback server: a 200 page, a 500, a server that never answers (the timeout fires), and a redirect followed to its final page
- the command line: `--list`, `--help`, an unknown flag, a flag with no value, a non-numeric budget, `--only` matching nothing, a missing targets file, a full passing run, a failing run (exit 1 with the reason), and `--json` parsed back as a report

CI runs the same suite on Node 18, 20 and 22, plus a syntax check of every file, a demo-data build that must show 2 pass and 3 fail, and a command line smoke test.

## Deploy

The page is static and served from the repository root on GitHub Pages. `node tools/gen_demo.js` writes `demo_data.json` and the data block in `index.html`: the target list comes from `src/targets.js`, and the sample table comes from a real run of the same checker against a local fixture server, one page passing, one slow, one missing its branding, one answering 500. The page says so; it is not a live status board and does not pretend to be one.

## Integrations

None. No API keys, no accounts, no dependencies. The only network traffic is the checks themselves, to the nine public pages.

## Limits worth knowing

- The marker is a string on the page. It proves the page is the right page, not that the tool behind it works: a broken calculator that still renders its header passes.
- A single run measures one moment. Flakiness shows up as a retry succeeding, which the report records as `attempts: 2` rather than hiding.
- Response time from one machine is not the same as response time for a student in Egypt.
- It checks the nine tools listed in `src/targets.js`. A new tool has to be added there.

## Licence

MIT, see LICENSE. Unofficial student tooling by Amer Karim.
