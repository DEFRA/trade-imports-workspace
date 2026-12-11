# Spike: the real plants journey behind a Prototype Kit, with taken pages

What this is: the first spike from [`options.md`](options.md), section "What a first spike should prove". It runs the recommended combination for real, on the plants frontend.

Run 10 December 2026, in the scratchpad only. Nothing was merged, pushed or changed in `repos/`.

Path prefixes name the repo: `trade-imports-plants-frontend/`, `trade-imports-workspace/`. Spike files are in `/private/tmp/claude-501/s/197246073109/scratchpad/proxy-spike/`, shortened below to `proxy-spike/`.

## Summary

**The base works, taking a page works, and a pin bump works.** 8 of the 9 checks passed on observed evidence. 1 passed in part.

- **The published image runs in stub mode with no change to it.** It needs `STUB_MODE=true` as well as the 3 settings the paper names.
- **The real FIT journey smoke passes through the Kit unchanged:** 9 of 9 tests. Its traces pair with a direct run by URL.
- **Taken pages write through.** A taken commodity type opens the whole journey past the entry guard. A taken arrival status reaches the real check answers page.
- **A pin bump from an older main to today** shows the new amend page and the delete changes with no other step. It lists 4 engineering word changes on a taken page and keeps the designer's own wording.
- **Partial: check 4.** Replaying `happy-path.json` seeded 5 examples. Two browsers did get separate dashboards, but `organisationId` is not what separates them: the session cookie is.
- **Strictly, the spike does not meet its pass rule** ("passes on 1, 2, 4, 5, 6 and 7"), because of check 4. The miss is in the paper's reasoning, not in the proxy. No fallback is needed, only a change to one increment's scope (see "What it means for the recommendation").

Germinal products is out of scope for this run. It still needs its own run on the germinal products branch, including the accompanying documents upload that plants does not have.

## The 9 checks

| # | Check | Result | Evidence (in `proxy-spike/evidence/`) |
|---|---|---|---|
| 1 | The published image serves stub mode | **Pass** | `c1-result.json`, `c1-image-*.png`, `c1-image-container.log`, `c1-image-container-config.txt` |
| 2 | Kit 14 passes the real paths through; the journey completes; `/public` clash settled | **Pass** (no upload in plants) | `c2-c3-result.json`, `c2-*public*.txt`, `c2-proxy-*.png`, `run-c7-fit-through-proxy.log` |
| 3 | The Kit's session and password cookies do not break the real app's | **Pass** | `c2-c3-result.json` (cookie list), every run through the password-protected Kit |
| 4 | `happy-path.json` replay seeds examples; `organisationId` separates dashboards | **Partial** | `c4-result.json`, `c4-*.png`, `run-c4.log` |
| 5 | Taken pages write through: commodity type, arrival status, a refusal, a removed question | **Pass** | `c5-old-pin-result.json`, `c5-main-after-bump-result.json`, `c5b-main-result.json`, `c5*.png` |
| 6 | A pin bump from an older main to today | **Pass** | `c6-old-pin-result.json`, `c6-main-after-bump-result.json`, `rebase-designer-a-05cad0c.json`, `c6-*.png` |
| 7 | The real FIT journey smoke passes through the proxy; traces pair by URL | **Pass** | `run-c7-fit-through-proxy.log`, `run-c7-fit-direct-image.log`, `c7-trace-pairing.txt`, `fit-*/test-results/*/trace.zip` |
| 8 | A refused answer and a guard redirect on untouched pages reach the ledger | **Pass** (noisy) | `ledger-empty.json`, `c8-ledger-page-empty-overlay.png`, `c8-result.json` |
| 9 | A taken check answers page renders real answers from a view-model read | **Pass**, with a change to a scratch copy of the real app | `c9-result.json`, `c9-view-model-through-proxy.json`, `c9-taken-check-answers.png` |

Every process and container was stopped at the end: `evidence/cleanup.txt` shows nothing listening on 3300 to 3399 and no `proxy-spike` container.

## What ran

| Part | What | Port |
|---|---|---|
| Real app, today's main | Published image `defradigital/trade-imports-plants-frontend:latest`. Its `git.hash` label is `05cad0c`, which is `origin/main` | 3301 |
| Real app, older main | `git archive` of `2f2b07f`, the parent of "manage notifications" (`848294c`, 30 November). It has no amend page and the old delete page | 3302 |
| Real app with the view-model read | `git archive` of `05cad0c` plus a spike-only extension in `src/server/server.js` | 3303 |
| Light tool, empty overlay | Kit 14.0.1 with `http-proxy-middleware` 3.0.5, password on, pinned to 3301 | 3310 |
| Light tool, designer A | Commodity type, arrival status and cancel amendment taken; first on the older pin, then bumped | 3311 |
| Light tool, designer B | Arrival status taken, with its question removed | 3312 |
| Light tool, designer C | Check answers taken through the view-model read | 3313 |

- The older pin ran from source, not an image. Listing older image tags needs a Docker Hub API call, so the pin came from git.
- The Kit's own code is about 580 lines (`proxy-spike/kit/app/`). The Playwright scripts are about 690 (`proxy-spike/kit/tests/`).

## What each check showed, and what had to change

### 1. The published image in stub mode

```text
docker run --rm --name proxy-spike-plants -p 3301:3003 \
  -e NODE_ENV=development -e STUB_MODE=true \
  -e NUNJUCKS_WATCH=false -e NUNJUCKS_NO_CACHE=false \
  defradigital/trade-imports-plants-frontend:latest
```

- It started with the memory session cache, signed in at `/auth/stub-sign-in?organisationId=c1-org`, showed the dashboard and opened a new notification's commodity type page.
- **What had to change:** nothing in the image. `STUB_MODE=true` is needed too; the paper's list leaves it out.
- `latest` carries `git.hash` = `05cad0c`. That label is enough to pin a round to a commit.
- The FIT suite's own `fit:start` already runs with `NODE_ENV=development`, so stub mode on the image is the same mode the FIT suite tests.

### 2. The pass-through

- The proxy passes `/high-risk-plants`, `/auth`, `/public`, `/health` and `/favicon.ico` to the real app. Everything else is the Kit's.
- Seen through it: stub sign-in, the crumb field matching the `crumb` cookie, a concurrency token on the form, a refused POST (400), POST then 302 then GET, gzip on 32 responses, and sign-out clearing `plants-sid`.
- The whole journey completes: the real FIT smoke passes through it (check 7).
- **The `/public` clash:** the Kit serves 5 files under `/public` and the real app 19, at both pins. No name is served by both, at either pin (`c2-kit-public.txt`, `c2-real-public-*.txt`). The real app's names carry a content hash, so a clash is unlikely to appear later.
- **Not run: an upload.** Plants has no upload. The germinal products run must cover accompanying documents.

What had to change:

| Change | Why |
|---|---|
| Re-serialise form bodies before proxying | The Kit parses every urlencoded POST before its router runs, so the proxied body is empty without it |
| `USE_HTTPS=false` on a local Kit | `govuk-prototype-kit serve` runs in production mode and redirects every request to https |
| Nothing in the real app | |

### 3. Cookies on one origin

- After a walk the browser held 5 cookies: the Kit's session cookie, the Kit's `authentication` (password) cookie, and the real `plants-sid`, `crumb` and `highRiskPlantsKnownJourneys`.
- The real app ignored the Kit's cookies on every request; it already sets `strictHeader: false` (`trade-imports-plants-frontend/src/server/server.js`).
- Every run in this spike went through the Kit's password, including the real FIT smoke, with the password cookie loaded as Playwright storage state.
- **What had to change:** nothing.

### 4. Replay and separate dashboards: partial

- **Replay works.** The real app's own seeder (`trade-imports-plants-frontend/scripts/lighthouse/seed-notification.js`) replayed all 5 `happy-path.json` shapes through the proxy and submitted one. A seeded example opens at its real check answers page with 20 rows.
- **Two browsers got separate dashboards**, participant A with its 5 examples and participant B with only its own notification.
- **But `organisationId` is not what separates them.** The dashboard lists the journeys in the `highRiskPlantsKnownJourneys` cookie (`listKnownJourneys`, `trade-imports-plants-frontend/src/server/app/engine/journey.js`).
- A new browser signed in to participant A's organisation saw an empty dashboard.
- Participant B opened one of A's notifications by URL (200), and it then appeared on B's dashboard.

What had to change:

- The seeder had to run on each participant's own browser cookies. Run with its own cookie jar, it seeded 5 notifications that no browser's dashboard showed.
- The spike wraps the seeder's client round Playwright's `page.request`, so the seeded journeys land in that browser's cookie.

### 5. Taken pages write through

A taken page is a Kit page built from the real copy at the pin (`proxy-spike/kit/overlay/designer-a/taken/*.json`). On submit the light tool:

1. Reads the crumb from the participant's cookie, and the concurrency token from a background GET of the real page.
2. Posts the answers under their real field names to the real URL.
3. Relays the real 302 and any cookies the real app set.

| Part | Seen, on both pins |
|---|---|
| **Taking commodity type** | Before answering, `origin` sent the user back to commodity type. After the taken page's answer: the hub and `origin` both answered 200, and the real 302 took the user on to commodity details |
| **A required mid-journey question: arrival status** | Taken, with the designer's own hint. Answered, then the real journey went on to check answers, which showed "Has the consignment arrived? No, it has not arrived yet" |
| **A refused answer on a taken page** | An empty submit got the real 400. The Kit page showed "Select what you are importing" in its own error summary and against its own field. The ledger listed it as refused by the real service |
| **A removed required field** | Designer B's arrival status page has no question. The light tool posted `arrivalStatus=not-yet-arrived`, the journey went on to check answers, and the ledger listed it as answered by the prototype, not the participant |
| **A question the real form lacks** | "Have you imported this consignment before?" stayed in the Kit session. The ledger listed it as not built yet |

- The taken pages kept the real Back link: the Kit page copies it from the background GET.
- **What had to change:** nothing in the real app.

### 6. The pin bump

The bump was 3 steps, all scripted: re-export the taken pages at the new commit and merge, change the manifest's pin, restart the Kit.

On untouched pages, with no other step:

| Page | Older pin (`2f2b07f`) | After the bump (`05cad0c`) |
|---|---|---|
| Amend, from the dashboard | A button that posts straight into the amendment | A link to the new amend page, "Amend notification", with "Yes, continue" |
| Delete | "This cannot be undone." "Yes, delete notification" | A summary of the notification, "This action cannot be undone.", "Yes, delete" and "No, cancel" |

On the taken cancel amendment page, the "changed since you took it" list (`rebase-designer-a-05cad0c.json`):

| Key | Change | Was | Now |
|---|---|---|---|
| `title` | Reworded | Cancel this amendment? | Are you sure you want to cancel this amendment? |
| `body` | Removed | Your changes since you started amending will be discarded… | |
| `noLink` | Removed | No, return to notification | |
| `goBackLink` | Added | | Go back |

- The template changed too, and the list says so.
- The designer's own button wording, "Yes, cancel my changes", was kept, and shows on the page after the bump.
- The taken page still wrote through after the bump: cancelling restored the submitted notification on both pins.
- Commodity type and arrival status had no engineering change between the two commits. Their lists are empty and their designer words were kept.

What had to change:

- **The taken page for the copy change had to be cancel amendment.** No words on commodity type or arrival status changed between the two pins.
- The paper's example, the amend page, is a new page, not a change to one.

### 7. The real FIT journey smoke

- `trade-imports-plants-frontend/fit/journey-smoke.fit.spec.js`, unchanged, passed 9 of 9 through the empty overlay, and 9 of 9 straight against the image.
- **What had to change:** a scratch Playwright config with no `webServer`, the base URL pointed at the Kit, and the Kit's password cookie as storage state.
- Every request sequence under `/high-risk-plants` and `/auth` pairs by URL with the journey id masked (`c7-trace-pairing.txt`).
- The one difference in each pair: stub sign-in redirects to `/`. Straight against the image, `/` redirects to the dashboard. Through the Kit, `/` is the Kit's home page, so the direct trace has one extra `GET /high-risk-plants`.

### 8. The ledger on untouched pages

- A refused commodity type and the entry guard sending `arrival-status` back to commodity type both reached the ledger and its page.
- **It is noisy.** 10 of the 11 "sent back" entries were the commodities list's own redirect to commodity details when the list is empty. That is a branch on GET, not a guard.
- A real ledger needs to know which GET redirects are normal journey branches.

### 9. Taking check answers through a view-model read

- A 20-line `onPreResponse` extension, on in stub mode only, answers a page with its view context as JSON when the request carries `x-prototype-view-model: 1`.
- It returned the real check answers context: 7 cards and 18 rows (`c9-view-model-through-proxy.json`).
- The designer's Kit page rendered the participant's real answers from it, "Picea abies" and "Tech Imports Ltd" included, under the designer's own title.
- **What had to change:** the extension went into a scratch copy of the real app's source. The published image does not have it. It would need a pull request in each frontend.
- The rows come back as GOV.UK summary list rows, so a Kit page can pass them straight to `govukSummaryList`.

## Surprises

| Surprise | What it changes |
|---|---|
| Dashboards are separated by the session cookie, not by `organisationId` | Per-participant organisations do nothing for research. A participant who opens a new browser loses their dashboard. Anyone with a reference can open it by URL |
| Stub sign-in lands on `/`, which is the Kit's home page through the proxy | The light tool should send `/` on to the dashboard, or sign in with `redirect=` |
| The Kit parses and stores every POST it proxies (`useAutoStoreData`) | Proxied answers are copied into the Kit session by field name. That is the "answers mirror" fallback for live-data pages, at no cost |
| `govuk-prototype-kit serve` redirects to https | A local base needs `USE_HTTPS=false`. Hosted copies behind TLS do not |
| Taken pages show the Kit's header ("Service name goes here"), real pages the real one | The mixed-styles risk is visible on every taken page, not only in component versions |
| `latest` was exactly `origin/main`, with the commit in a label | Pinning by image is simple for today's main. Older pins need a tag that names the commit |
| The real app's own seeder drives any base URL | Replay needs no new code, only a client that shares the browser's cookies |
| The real FIT smoke needs no change at all | Its URL matchers ignore the host, so it runs against any origin |

## What it means for the recommendation

The spike supports the recommendation. The base, taking a page and the pin bump all ran on the published image with no change to the real app.

Changes the plan needs:

| Where | Change |
|---|---|
| Real-journey base increment | Drop "organisation per participant". Seed into each participant's own browser session, and send `/` on to the dashboard |
| Real-journey base increment | Add `STUB_MODE=true` to the image settings, and `USE_HTTPS=false` for a local Kit |
| "Take a page" increment | Write-through is proved for radio questions, a confirmation page, a refusal and a removed question. Free-text, dates and type-ahead pages are not tried yet |
| Ledger increment | Add a list of normal GET branches, or every empty-list redirect is reported as a guard |
| Taking a live-data page increment | The view-model read works, but needs a small pull request in each frontend. The answers mirror comes free from the Kit's own data store |
| Open risks, "Research data lost on restart" | Add: a participant's dashboard lives in their cookies, so a new browser or cleared cookies loses it even while the real app is running |
| Open risks, new row | Anyone with a notification reference can open it in stub mode, from any organisation. Hosted copies need the Kit password, as the paper says |

Still to run:

- The same checks on germinal products, pinned to its branch, with the accompanying documents upload.
- A designer using it. Nothing here tests whether designers will run two processes.

## Fallbacks the paper names for failed checks

No check failed outright.

| Check | Result | Paper's fallback |
|---|---|---|
| 1 or 2 | Pass | Not needed. (Would have been: stop the base; increment 9 stands as written, exporter included) |
| 4 | Partial | The paper names none. None is needed: the mechanism is different, the outcome holds. Change the base increment's scope as above |
| 5 | Pass | Not needed. (Would have been: the base stays for untouched pages; taking pages falls back to the plan's bridge) |
| 6 | Pass | Not needed. (Would have been: re-take from the new base, with Claude carrying the designer's words across) |
| 9 | Pass, with a real-app change | Not needed if each frontend takes the extension. If not: the answers mirror, which the Kit already keeps |

## Calls I made

- **The older pin is `2f2b07f`**, the parent of the "manage notifications" merge. It lacks the amend page and has the old delete page, as check 6 asks.
- **Cancel amendment is the taken page for the copy change.** The paper's taken pages had no copy change in range, and strict evidence needed a real one.
- **Check 4 is marked partial, not pass.** The outcome held but the stated mechanism is wrong, and the gap matters for research sessions.
- **Check 2 is marked pass without an upload.** Plants has none to test. The germinal run carries it.
- **The view-model read was tried in a scratch copy of the real app**, because the published image cannot take it.
- **Walks ran without JavaScript** in the spike's own scripts, so type-aheads are plain selects. The real FIT smoke ran with JavaScript, through the proxy.
- **The Kit's password was on for every run**, so check 3 covers the hosted case.
