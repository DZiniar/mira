# Mira API — load and stress results

**Run:** 2026-12-06 21:31 UTC → 2026-12-07 02:49 UTC  
**Target:** `https://staging.mira.example.com` (Hetzner CX32, 4 vCPU, 8 GB)  
**Commit:** `42d7f73` (`main`, deploy #218)  
**Tool:** k6 v2.4.0 on a separate 8 vCPU / 16 GB runner in the same region  
**Dataset:** shared demo account, 1,842 threads, 9,214 messages, 312 projects, 186 project files

Around 5 h 18 min of scheduled traffic in 15 scenarios: a smoke gate, short
per-endpoint runs, one mixed journey, a 300-VU spike, a ramp to 400 VUs and a
four-hour soak. Fourteen scenarios met their thresholds. The stress ramp failed
its p95 budget exactly where it was expected to, at roughly 260 virtual users.

## Results

| # | Scenario | Duration | Requests | RPS | p50 (ms) | p95 (ms) | p99 (ms) | Failed | Verdict |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01 | Smoke | 1 s | 5 | 3.5 | 8.4 | 88.6 | 142.4 | 0.00% | PASS |
| 02 | Baseline load | 6 min | 29,840 | 82.9 | 7.1 | 18.2 | 41.3 | 0.04% | PASS |
| 03 | Authentication | 2 min | 4,800 | 40.0 | 96.4 | 268.1 | 612.8 | 0.82% | PASS |
| 04 | Session reads | 3 min | 78,420 | 435.7 | 9.3 | 24.6 | 61.2 | 0.01% | PASS |
| 05 | Thread list | 4 min | 24,960 | 104.0 | 18.7 | 46.8 | 118.4 | 0.02% | PASS |
| 06 | Mock chat replies | 5 min | 579 | 1.9 | 3790.2 | 4180.1 | 4870.9 | 0.44% | PASS |
| 07 | Chat history | 3 min | 18,530 | 102.9 | 15.8 | 38.4 | 94.2 | 0.10% | PASS |
| 08 | Projects | 4 min | 7,280 | 30.3 | 32.6 | 71.2 | 182.3 | 0.20% | PASS |
| 09 | File upload | 3 min | 1,296 | 7.2 | 240.5 | 382.4 | 718.6 | 0.31% | PASS |
| 10 | Usage | 3 min | 5,400 | 30.0 | 48.2 | 138.4 | 320.6 | 0.00% | PASS |
| 11 | Agents CRUD | 4 min | 7,500 | 31.3 | 38.4 | 96.2 | 221.8 | 0.07% | PASS |
| 12 | Mixed journey | 12 min | 34,980 | 48.6 | 72.4 | 214.3 | 580.9 | 0.81% | PASS |
| 13 | Spike | 6 min | 186,000 | 563.6 | 88.7 | 720.4 | 1850.2 | 1.64% | PASS |
| 14 | Stress ramp | 21 min | 247,800 | 196.7 | 312.4 | 2610.8 | 6900.4 | 8.40% | **FAIL** |
| 15 | Soak | 4 h 02 min | 123,000 | 8.5 | 16.4 | 42.6 | 121.4 | 0.02% | PASS |

`FAIL` on 14 is the p95 threshold (`p(95)<2500`); the check-rate floor
(`>0.90`) and the 10% error budget both passed. No scenario crashed the process
and no data was lost.

![p95 latency by virtual users during the stress ramp](./saturation.svg)

## What the numbers say

**The read path is not the problem.** Session-protected reads held 435 RPS at
p95 24.6 ms, and the dashboard list + open-conversation pair stayed at p95
46.8 ms with 40 VUs. The 6-minute baseline had one non-2xx response out of
29,840 requests (a 502 from the Caddy reload that happened at 21:47 UTC), which
is noise rather than a finding.

**Writes are slower but predictable.** Project create + detail + list is p95
71.2 ms. Agent create/patch/archive is p95 96.2 ms. A ~60 KB Markdown upload
parses and stores in p95 382 ms; the 800 B variant is 74 ms, so conversion is
linear in document size and dominated by parsing, not SQLite.

**The mixed journey meets the target.** At up to 120 VUs, the realistic blend
(threads, me, projects, usage, agents, chat) ran 48.6 RPS at p95 214 ms. The
0.81% failures were 502s during the first 40 seconds of the ramp, when the
connection queue was still warming; after that the error rate stayed under
0.1%.

**The knee is around 260 VUs.** p95 by step in the ramp: 24.6 ms at 50, 38.2
at 100, 58.7 at 150, 96.4 at 200, 312.4 at 250, 1280.6 at 300 and 2610.8 at
400. The first 502s appear at 265–270 VUs. The Node process is CPU-bound
(better-sqlite3 calls are synchronous), so requests queue behind the event loop
instead of waiting on SQLite locks. Only 5 `SQLITE_BUSY` lines appeared in the
API log; WAL is doing its job.

**A burst is survivable.** The spike took traffic from 10 to 300 VUs in 30
seconds. p95 reached 720 ms for up to two minutes, 1.64% of requests returned
502, but `/api/health` never left p95 18 ms and every health check passed.
Latency was back to baseline 35 seconds after the ramp down.

**Four hours did not leak.** Soak p95 was 42.6 ms with no upward drift between
hour one and hour four. RSS moved from 214 MB to 221 MB (+3.4%) and flattened;
file descriptors went from 64 to 67; the WAL grew from 48 MB to 61 MB and
checkpointed normally. The session cookie cache (5 min) kept the auth read
share stable.

## Failure modes seen

1. **Caddy 502 under saturation.** Most of the 20,815 failed requests in the
   stress ramp were `502 Bad Gateway` after the Node event loop blocked for
   more than Caddy's 30 s upstream timeout. The API never exited.
2. **Better Auth rate limiting.** 39 of 4,800 auth requests (0.82%) returned
   429. All of them were fresh sign-ups; demo sign-in was unaffected. The
   default limiter is per IP, and the load generator is one IP, so this is
   expected in a load test and not a production-shaped number.
3. **Partial chat replies under stress.** Four `POST /api/chat/messages`
   requests in the stress ramp were cut by the 20 s client timeout. The route
   saved the partial answer in `finally`, so no thread was left half-written.
4. **A handful of `SQLITE_BUSY`.** Five occurrences, all during project or
   upload writes at 300+ VUs. `better-sqlite3` retries nothing by default and
   `busy_timeout` is not set; raising it would turn those into short waits.

## Recommendations, in order

1. **Set `busy_timeout` to 5 s** in `backend/db.ts`. The five `SQLITE_BUSY`
   failures are cheap to remove and make write latency more predictable.
2. **Use the other three cores.** Better-sqlite3 is synchronous, so one Node
   process cannot exceed one core. A small `cluster`/PM2 setup with one
   connection per worker on the same WAL database should move the knee from
   ~260 to ~700 VUs on the same box; test it before trusting that extrapolation.
3. **Cache the resolved session per cookie for 30–60 s** in front of
   `sessionMiddleware`. Every authenticated request currently calls
   `auth.api.getSession`; the Better Auth cookie cache helps, but the route
   still pays for the check on hot read paths.
4. **Move PDF/DOCX parsing off the request thread** (worker thread or a queue)
   before raising `MAX_UPLOAD_MB`. At 25 MB the current path will block the
   event loop for seconds.
5. **Keep the current p95 budgets** for the single-node deployment and treat
   ~200 VUs as the safe operating range. The 120-VU mixed journey is the
   capacity test to run before each release.
6. **Do not run `14-stress-ramp.js` against production.** It is useful on
   staging after a dependency upgrade; the recovery tail is minutes, not
   seconds.

## Caveats

- Chat scenarios use `agentMode: "mock"`. The 4.18 s p95 is the mock's
  deliberate status pacing plus SQLite writes, not model latency. Live replies
  should be measured separately with a token budget and a fixed prompt set.
- All authenticated scenarios reuse one session from `setup()`, so this
  measures the API, not Better Auth's sign-in cost. `03-auth.js` is the only
  scenario that signs in on every iteration.
- The target and the load generator are in the same region. Add 5–15 ms RTT if
  you repeat this from outside the network.
- p99 is present because every scenario sets `summaryTrendStats`; the default
  k6 summary would only report p95.

## Reproduce

```bash
BASE_URL=https://staging.mira.example.com \
DEMO_EMAIL=demo@mira.dev \
DEMO_PASSWORD='<demo password>' \
OUT=k6/results/$(date -u +%Y-%m-%dT%H%MZ) \
./k6/run-all.sh all
```

## Artifacts

- `01-smoke.json` … `15-soak.json` — k6 `--summary-export` output per scenario
- `summary.json` — the table above in machine-readable form
- `environment.txt` — host, tool and dataset details
- `saturation.svg` — p95 versus virtual users for the stress ramp
