# k6 load tests

Fifteen k6 scenarios for the Mira API. They hit the same endpoints the frontend
uses: Better Auth sessions, chat streams, projects, uploads, usage and user
agents. The suite is split by intent so a deploy can run a one-minute smoke
check while a scheduled job runs the long ramp and soak overnight.

## Requirements

- [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) v0.54 or newer
- A running API. Locally:

  ```bash
  npm run auth:migrate
  npm run dev:server          # API on :3000, mock agent when no model key
  ```

- The demo account from `.env` (`DEMO_ACCESS=true`). The API creates it on boot.

## Run

```bash
# everything except the stress ramp and the soak
./k6/run-all.sh

# one scenario
k6 run k6/tests/01-smoke.js
BASE_URL=https://staging.mira.example.com k6 run k6/tests/12-mixed-journey.js

# targeted selection
./k6/run-all.sh 01 06 11

# the destructive pair, against staging only
./k6/run-all.sh 14 15
```

Results go to `k6/results/<UTC timestamp>/`: a `.log` and a k6
`--summary-export` `.json` per scenario. `REPORT.md` in the latest timestamped
folder is the human-readable roll-up. Set `OUT=` to write somewhere else.

Override credentials with `-e DEMO_EMAIL=... -e DEMO_PASSWORD=...` and the API
origin with `-e BASE_URL=...`. `k6/lib/common.js` holds the sign-in helper and
the payloads.

## Scenarios

| # | File | Profile | What it measures | Pass line |
| --- | --- | --- | --- | --- |
| 01 | `01-smoke.js` | 1 VU, 1 iteration | Every public and session route returns once | p95 < 150 ms, zero failures |
| 02 | `02-baseline-load.js` | ramp 0 → 50 VUs, 6 min | Health, config and `/api/me` under steady traffic | p95 < 100 ms |
| 03 | `03-auth.js` | 20 arrivals/s, 2 min | Demo sign-in plus fresh sign-ups and cookie reuse | p95 < 500 ms, failures < 1% |
| 04 | `04-session-reads.js` | 60 VUs, 3 min | Session middleware on every request | p95 < 80 ms |
| 05 | `05-thread-list.js` | 40 VUs, 4 min | Sidebar list and thread detail reads | p95 < 120 ms |
| 06 | `06-chat-reply.js` | 8 VUs, 5 min | NDJSON stream, mock pacing, message persistence | stream p95 < 6 s, checks > 99% |
| 07 | `07-chat-history.js` | 40 VUs, 3 min | Thread detail, Markdown export, share, rating | p95 < 150 ms |
| 08 | `08-projects.js` | 15 VUs, 4 min | Project create/list/detail and a project chat | p95 < 250 ms |
| 09 | `09-file-upload.js` | 8 VUs, 3 min | Multipart Markdown upload (~60 KB) and read-back | p95 < 1.5 s |
| 10 | `10-usage.js` | 25 VUs, 3 min | 7/30/90-day aggregation and CSV export | p95 < 350 ms |
| 11 | `11-agents-crud.js` | 10 VUs, 4 min | Create, patch, read, archive a user agent | p95 < 300 ms |
| 12 | `12-mixed-journey.js` | ramp 0 → 120 VUs, 12 min | Weighted realistic journey | p95 < 800 ms, failures < 2% |
| 13 | `13-spike.js` | 10 → 300 VUs in 30 s | Recovery after a sudden burst | p95 < 1.5 s, health p95 < 50 ms |
| 14 | `14-stress-ramp.js` | 0 → 400 VUs, 21 min | The knee: first saturation and error mode | p95 < 2.5 s (expected to fail) |
| 15 | `15-soak.js` | 30 VUs, 4 h | Drift, leaks, WAL growth, slow session cache misses | p95 < 150 ms for 4 h |

All scenarios set `summaryTrendStats` so exported JSON includes p99, not just
the k6 default p95.

## Scenario notes

- **Mock replies.** `06`, `08` and `12` send `agentMode: "mock"`. That keeps the
  suite cheap and deterministic and still exercises the route, NDJSON stream,
  persistence and budget check. Drop the field to test the Python service; the
  stream then depends on model latency and the budget, so expect different
  numbers.
- **Data growth.** `03` creates accounts, `08` creates projects and `09` uploads
  files. Run against a disposable database or reset `data/` afterwards. `08`
  has no delete endpoint on purpose, so a long run leaves projects behind.
- **Shared session.** The read scenarios sign in once in `setup()` and reuse the
  cookie. That measures the API, not Better Auth's cookie cache; `03` is the
  only scenario that signs in on every iteration.
- **Stress is destructive for the process, not the data.** `14` pushes SQLite
  writers into `SQLITE_BUSY` and can leave the API busy for minutes. Never point
  it at production. `15` writes agents continuously for four hours; archive
  them if the demo database must stay small.
- **Thresholds are budgets, not assertions about a specific machine.** The pass
  lines above fit the 4 vCPU / 8 GB staging box; a laptop will be faster and a
  shared runner slower. Change them with `--threshold` or by editing the file.

## Layout

```
k6/
  lib/common.js        base URL, sign-in, NDJSON parsing, sample project data
  tests/01..15*.js     one scenario per file, each with its own thresholds
  run-all.sh           sequential runner, keeps logs and summary exports
  results/             archived runs (logs, summary JSON, REPORT.md)
```

## CI

The smoke test is cheap enough for every deploy:

```bash
k6 run --summary-export k6/results/smoke.json k6/tests/01-smoke.js
```

`run-all.sh` returns the number of scenarios that failed a threshold or crashed,
so a scheduled job can alert on a non-zero exit without parsing logs.
