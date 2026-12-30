# Cut map: running the real frontends, and re-syncing Heroku

What in the four pull requests exists only to run the real frontends behind the design prototype, or only to keep re-syncing the Heroku prototype. Each item gets a fate under the new design.

Written 15 December 2026, from the branch heads of:

| Pull request | Repo | Size against `main` | State |
| --- | --- | --- | --- |
| Design prototype, PR #5 | `repos/trade-imports-prototype` | 895 files, +128,545 lines | Open |
| Workspace, PR #436 | this workspace (tim, skills) | 251 files, +34,571 lines | Open |
| Plants frontend, PR #202 | `repos/trade-imports-plants-frontend` | 10 files, +414 lines | Closed |
| Animals frontend, PR #553 | `repos/trade-imports-animals-frontend` | 12 files, +416 lines | Closed |

Updated the same day for the snapshot design's rulings: nothing is read-only, the full postcode lookup stays, and the two frontend pull requests are closed.

## Summary

- **About 115,000 of PR #5's lines go.** Nearly all of it is the lifted Heroku code (about 92,000 lines) and the real-frontends layer (about 12,000 lines plus its tests).
- **The real-frontends layer is already on the prototype's `main`.** PR #4 merged the first part of it (33 files under `app/lib/real-journeys/`, the launcher, the stand-ins, `tests/base/`). Cutting it means deleting from `main` too, not only dropping PR #5's additions.
- **No designer work is lost.** The three overlays hold only `overlay.json` pins. No page has been taken yet.
- **The two frontend pull requests are closed** (plants #202, animals #553). Both existed only for the prototype's proxy and its live-data read.
- **Four tim commands lose their reason to exist as they are.** `take`, `export-page`, `pin-bump` and `adopt` ask a running prototype for each page's rendered form.
- **Two tim commands survive with smaller changes.** `words` and `handoff` read source and files.
- **The setup chore is large.** Two of the seven Heroku versions are converted (71 views, about 3,400 lines). Five versions and the intro pages are left: 222 views, so roughly 100 markdown pages and 10,000 lines at the same rate.
- **The full postcode lookup stays.** Its 3,468 files are committed once as the prototype's own data, and its code moves off the lift.
- **Some pieces carry over to snapshots.** These are the page export from the frontend's source, the key-by-key page merge and diff, the words patch, `tim capture --commit` and the content-journey walkthroughs.
- **Two converted journeys need reworking.** Sign-in to dashboard and Cross-journey dashboard still call Heroku's handlers and extend Heroku's layout, so they cannot outlive the lift as they are.
- **Recommendation: cut before merge, on the existing branches.** The reasons are in "What's left if we cut first".

## Fates

| Fate | Meaning |
| --- | --- |
| CUT | Delete. It has no use without a running real frontend or a repeatable lift |
| KEEP | Still useful under snapshots as it is, or with only its words changed |
| REWORK | A piece the snapshot design can reuse, with the change named |

## What each tim command reads

The question was whether each one reads source at a commit or asks a running app.

| Command | Reads | Evidence |
| --- | --- | --- |
| `tim prototype export-page` | **Both.** It asks the running prototype for the page's rendered form, then reads the words, fields and hashes from the pinned checkout's source | `tim/src/prototype-page/export/index.js:57-60` calls `client.pageForm`. Lines 61-67 read `page.js`, `copy.en.js` and `evaluation.js` under `checkoutDir`. The form comes from `app/routes/real-journeys.js:165-202` → `app/lib/real-journeys/page-form.js:17` `readSeededPageForm`, which renders the real page in the running frontend against a seeded notification. Its help text says "Needs the prototype running" (`tim/src/commands/prototype/export-page.js:10`) |
| `tim prototype take` | **Running app**, through the export, plus the inventory over HTTP | `tim/src/commands/prototype/take.js:24-31`: `exportPage({ client … })` then `client.inventory`. The inventory itself is built from source (`read-navigation.mjs` over the checkout's `flow.js`), but tim reads it through `/tools/real-journeys/<set>/inventory.json` (`app/routes/real-journeys.js:84-91`) |
| `tim prototype pin-bump` | **Running app, and it drives the app.** It runs `npm run overlay:new`, then polls the prototype until the running frontend has moved, then re-exports every taken page | `tim/src/commands/prototype/pin-bump.js:66-78` runs `overlay:new`. Lines 84-101 (`waitForMove`) poll `client.status`. Lines 281-296 read status, inventory and Kit-only fields over HTTP. Line 130 re-exports each page |
| `tim prototype adopt` | **Running app** for the inventory, the content journey's git history (served by the app) and an export of every real page | `tim/src/commands/prototype/adopt.js:44` (`client.inventory`) and `:109` (`client.contentJourney`). `tim/src/prototype-page/adopt/real-pages.js:13-22` exports each real page through the client. The git history is read in the app (`app/routes/real-journeys.js:122-154`), not by tim |
| `tim prototype words` | **Source at a commit.** It reads the taken page's base record from disk and the real copy file at the base pin with git | `tim/src/commands/prototype/words.js:84-90` passes `realRepoFolderOf`. `tim/src/prototype-page/words/words-list.js:153-176` reads `copy.en.js` and the Welsh file at `record.pin` (`fileAt(repoDir, pin, copyFile)`). Help text: "Reads files only, so the prototype does not need to run" (`words.js:105`) |
| `tim prototype handoff` | **Files only**, but two of its four inputs exist only because real frontends run behind the prototype: the ledger and the prototype-only list. Its capture input expects a capture run through the prototype's proxy | `tim/src/prototype-handoff/assemble.js:150-169` names the capture, `ledger.json` and `prototype-only.json` as sources. Line 238's fix message asks for `tim capture --base-url <the prototype's address> --no-web-server --storage-state`. `real-page-state.js:47-49` reads `page.js` maturity and openspec sign-off from the workspace checkout, not at a commit |
| `tim capture` (new options) | `--commit`: **source at a commit**. It runs `git archive`, then `npm ci`, then the repo's own suite in a scratch folder. `--base-url`, `--storage-state` and `--no-web-server`: point that suite at **a running app** other than its own, which was the prototype | `tim/src/capture/run.js` (`extractCommit`, `installDependencies`, `runFolderFor`). `tim/src/capture/proxy-config.js` writes a Playwright config that overrides `baseURL` and drops `webServer` |
| Walkthroughs (`npm run walkthrough`) | **The running prototype**, driven by Playwright. Content-journey stories need nothing else. Base stories go through the proxy to the running real frontends and run each set's real journey smoke. Heroku stories walk the lifted routes | `scripts/walkthrough/plan.js:23` reads `heroku.json`, `:84` builds the Heroku journey, `:104` builds the base stories. `scripts/walkthrough/drive-base.js:1,51-77` reads overlay pages and runs the real journey smoke. `scripts/walkthrough/drive-heroku.js:36` |
| Data sync (`npm run data:sync`) | **Source at a commit.** It fetches the pin into a bare repo, extracts the tree and runs `stub-reader.mjs` over it with the frontend's own Node. No app runs | `scripts/sync-real-data/read-commit.js:9-11` imports `fetchPin` and `extractPin` from `app/lib/real-journeys/checkout.js`, and lines 70-77 call them. Line 14 imports `resolveNodeRuntime` from `app/lib/real-journeys/node-runtime.js`, and line 80 uses it to pick the frontend's Node for the stub reader |

## Design prototype, PR #5 (and what PR #4 already put on `main`)

### (a) Running the real frontends behind the prototype

| Area | Files | Rough size | What depends on it | Fate |
| --- | --- | --- | --- | --- |
| Launch and pin: launcher, port probe, registry, manifest, frontend environment, runtime record, sign-in redirect, set base | `app/lib/real-journeys/{launcher,port-probe,registry,manifest,frontend-environment,runtime-record,sign-in-redirect,set-base}.js` and tests, `scripts/launch.js`, `scripts/prepare-real-frontends.js`, `scripts/overlay-new.js`, `overlays/*/overlay.json` | about 1,250 lines | `npm run dev` and `start`, the Dockerfile, every other row here | CUT. `scripts/launch.js` becomes the plain Kit launch that `dev:kit-only` is today |
| Checkout of a pinned commit, and the frontend's Node runtime | `app/lib/real-journeys/checkout.js`, `git-remote.js`, `inventory.js`, `read-navigation.mjs`, `node-runtime.js` and tests | about 600 lines | Launcher, data sync (`scripts/sync-real-data/read-commit.js:9-14`), real-journey tools page | REWORK. This is the snapshot fetcher: a shallow fetch of one commit and a tree extract, plus a flow reader that gives the page order. `node-runtime.js` stays only while the data sync runs the stub reader with the frontend's own Node; it goes if the data is dropped or read without that Node. Drop the `npm ci` and `.ready` marker the checkout needs only to run the app |
| Proxying: pass-through, request router, real-frontend request, real page, new-page redirect, notification path | `app/lib/real-journeys/{pass-through,request-router,real-frontend-request,real-page,new-page-redirect,notification-path}.js` and tests, the wiring in `app/routes.js:11-16` | about 1,900 lines | Every real-journey URL | CUT |
| Write-through, stand-ins and placeholders: taken-page handler and environment, page form, answers mirror, prototype-only, overlay pages, cards and command, Kit-only fields | `app/lib/real-journeys/{taken-page-handler,taken-page-environment,page-form,answers-mirror,prototype-only,overlay-pages,overlay-cards,overlay-command}.js` and tests, `app/views/real-journeys/taken/` | about 3,300 lines | `tim prototype take`, `pin-bump`, `adopt`, the walkthrough base driver | CUT. A snapshot is a content journey the engine renders, with nothing to post through to |
| Live data via the view-model read | `app/lib/real-journeys/live-data.js` and test, `liveDataPages` in `app/config/real-frontends.json`, `tests/base/live-data.spec.js`, `tests/base/view-model-pins.json` | about 950 lines | Live-data taken pages, and both frontend pull requests (now closed) | CUT |
| Ledger and its refused list | `app/lib/real-journeys/{ledger,ledger-page}.js` and tests, `app/views/tools/ledger.html`, `/tools/real-journeys/<set>/ledger` | about 600 lines | `tim prototype handoff` (as a source), the walkthrough handoff record | CUT. With no real service behind a page, nothing can refuse an answer |
| Seeding and example notifications | `app/lib/real-journeys/{seeding,seeding-runner.mjs,germinal-seed-notification.mjs,germinal-products-happy-path.json}`, `POST /tools/real-journeys/<set>/seed` | about 500 lines | "Add examples to your dashboard", `form.json` | CUT as code. The example answers are data whose fate is open (see "Data whose fate is unclear") |
| Real-journey tools page and JSON endpoints | `app/routes/real-journeys.js` and test, `app/views/tools/real-journey.html` | about 470 lines | `tim prototype` client, screen wall of a real set | REWORK. A snapshot's screen wall and flow diagram are the engine's own `/tools/journeys/<journey>`. Keep only a "what changed between two snapshots" view if one is built |
| Content journey read from git history | `app/lib/real-journeys/content-journey-read.js` and test | about 470 lines | `tim prototype adopt` only | REWORK or CUT, with adopt (below) |
| Registry of real frontends | `app/config/real-frontends.json` | 53 lines | Launcher, tim `overlay-set.js`, data sync, walkthrough plan | REWORK. It becomes the list of journeys a snapshot can be taken from: clone URL, set, `flow.js` path and branch. Drop `liveDataPages`, `normalGetBranches` and `smoke` |
| Base tests and stand-ins | `tests/base/` (22 files), `playwright.base.config.js`, `test-support/{stand-in-real-frontend,stand-in-data-frontend,stand-in-node-dist,overlay-folder,cached-node-runtime,checkout-playwright}.js` | about 3,200 lines | The `test:base` script | CUT |
| Image test | `tests/image/`, `playwright.image.config.js` | about 200 lines | The `test:image` CI rung | REWORK. Keep the image build check, but open a content journey, not a real one |
| CI rungs | `.github/workflows/check-pull-request.yml` steps "Check the real frontends behind the prototype" (`test:base`) and "Check the synced real services data" (`data:sync -- --check`) | 2 steps | Every PR check | CUT `test:base`. `data:sync --check` follows the data decision |
| Dockerfile | `Dockerfile` lines 2-3 and 10, 42 (the `FRONTEND_NODE_VERSION` args), 6 (the `frontend-runtime` stage), 12 and 44 (`ENV IMAGE_FRONTEND_NODE_VERSION`), 21-23 (the second Node runtime), 30 and 59 (overlays), 32 (`real-frontends:prepare`) and 61 (`.real-frontends`). Line 60 copies `./scripts` and stays | about 14 lines | The hosted image | CUT those lines |
| Handoff proxy capture | `tests/handoff/proxy-capture.spec.js`, `playwright.handoff.config.js`, the `test:handoff` script | about 190 lines | `tim prototype handoff` | CUT |
| Walkthrough base driver | `scripts/walkthrough/drive-base.js`, the base stories in `plan.js`, the ledger part of `handoff-record.js`, `tests/base/walkthrough-base.spec.js` | about 400 lines | The demo page's base section | CUT. The rest of the walkthrough is KEEP |
| Docs | `DESIGNERS.md` "Starting from a real journey" and "Taking a real page", `CLAUDE.md` rules on overlays, take, adopt, pin-bump, research mode and live data, `content/README.md` overlay parts, `docs/handoff.md`, `tests/README.md` | about 150 lines | Designers, agents | REWORK. Rewrite for snapshots: take one, change it, copy it, move it |

### (b) Keeping Heroku in sync

Everything here is CUT once every Heroku page and version has been converted into content journeys. It stays only as the input to that one conversion.

| Area | Files | Rough size | What depends on it | Fate |
| --- | --- | --- | --- | --- |
| Re-runnable lift and its transforms | `scripts/lift-heroku/` (lift, transforms, data transforms, data map, source map, clashes, anchors), `npm run lift:heroku` | about 2,200 lines with tests | Every lifted file | CUT, after one last run at Heroku's current commit to catch up |
| Fidelity re-checks | `scripts/lift-heroku/fidelity.js` and test, the `lift:` and `walkthrough:` tables in `docs/heroku-lift.md` | about 320 lines plus the tables | The lift | CUT. Fidelity is checked once, during the conversion |
| The record, the latest-version guard and converted-changes tracking | `heroku.json` (`commit`, `latest`, `versions`, `converted`, `demoStartPaths`), `app/lib/heroku/converted-versions.js` and test | about 690 lines | The walkthrough plan, `/heroku`, the converted journeys, the `CLAUDE.md` "latest version" rule | CUT |
| Lifted routes and handlers | `app/routes/heroku.js` (16,939 lines), `app/lib/heroku/lifted/` (version mounts, utils, data modules) | about 30,000 lines | Every lifted page, and both converted journeys' hooks | CUT after conversion |
| Lifted views and assets | `app/views/heroku/` (430 files across 7 versions plus `intro/`, partials and layouts), `app/assets/javascripts/heroku/`, `app/assets/sass/heroku.scss` (10,442 lines), `app/assets/data/common-names-live.json` | about 60,000 lines | Every lifted page, and the converted journeys' layout and partials | CUT after conversion. Any style the converted pages still need moves into the journey's own Sass |
| Our Heroku glue | `app/lib/heroku/{adapter,real-data,postcode-data,index}.js` and tests | about 1,200 lines | Lifted data modules, converted journeys | CUT. The postcode fetch in `postcode-data.js` goes; the lookup itself stays (next row) |
| Postcode lookup | `app/lib/heroku/lifted/utils/{postcode,postcode-address-lookup,postcode-lookup-addresses}.js`, its routes in `app/routes/heroku.js`, the 3,468 files fetched into `app/lib/heroku/lifted/data/generated/postcode-addresses/` | 3 modules, 122 MB of data | Design release 2's "Add an address" and "Select an address", `/postcode-lookup` | REWORK, once, in the setup chore. The three modules move to `app/lib/postcode-lookup/`. The files, taken from Heroku's catch-up commit, are committed as plain files in `app/data/postcode-addresses/`, as Heroku commits them: about 21.5 MB compressed, no file over 1 MB, never refreshed. Git LFS, a release asset and a data package were rejected (see the snapshot design, section 7) |
| Heroku data fetch and record in the image | `scripts/prepare-heroku-data.js`, `npm run heroku-data:prepare`, Dockerfile line 33, and Dockerfile lines 27 and 56 (copy `heroku.json`; on line 56 keep the `package*.json` copy) | about 15 lines | Postcode lookup, the lifted routes at run time | CUT, with the postcode lines in `.gitignore` and `.dockerignore`. Whatever data the converted journeys need is committed once as plain data, the postcode files included |
| Heroku walkthroughs | `scripts/walkthrough/drive-heroku.js`, the Heroku journey in `plan.js`, `tests/e2e/walkthrough-heroku.spec.js` | about 150 lines | The demo page's Heroku section | CUT. The converted journeys are walked as content journeys |
| Heroku tests and fixtures | `tests/e2e/heroku-routes.spec.js`, `tests/e2e/real-data.spec.js`, `tests/e2e/helpers/heroku.js`, `test-support/heroku-repo.js` | about 480 lines | CI | CUT |
| Converted journeys | `content/sign-in-to-dashboard/`, `content/cross-journey-dashboard/`, `app/views/{sign-in-to-dashboard,cross-journey-dashboard}/`, `app/lib/{sign-in-to-dashboard,cross-journey-dashboard}/hooks.js` | about 3,400 lines | Designers | REWORK. They are the pattern every other version follows, but their hooks call Heroku's handlers (`app/lib/sign-in-to-dashboard/hooks.js:1-2,41`, `app/lib/cross-journey-dashboard/hooks.js:1,26-39`) and their views extend `heroku/layouts/main.html`. Move that behaviour into the journeys' own hooks and layout |
| Docs | `docs/heroku-lift.md` (425 lines), `DESIGNERS.md` "Heroku's versions", the `CLAUDE.md` lift and data rules | about 470 lines | Designers, agents | CUT. Replace with one line saying each Heroku version is now a content journey, and naming the Heroku commit it came from |

### What PR #5 keeps

| Area | Fate |
| --- | --- |
| Engine extensions: date, reveal, task list and add-another page types, history, flow, handoff state and marks, preview params | KEEP |
| Page-type examples, shared Defra ID pages, mock sign-in | KEEP |
| Walkthroughs of content journeys, the demo page, `.github/workflows/walkthroughs.yml`, `/walkthroughs` | KEEP |
| Frozen handoffs (`/handoffs/<journey>/<date>`), `scripts/handoff-tags.js`, the handoffs table | KEEP |
| `scripts/ci-check.js` content-only fast path, `test:production` | KEEP |
| Every Heroku version, converted into content journeys | New work, the one-off setup chore |

## Workspace, PR #436

| Area | Files | Rough size | What depends on it | Fate |
| --- | --- | --- | --- | --- |
| Prototype client and its stand-in | `tim/src/clients/prototype-client.js` and test, `tim/src/test-support/prototype-stand-in.js` | about 570 lines | `take`, `export-page`, `pin-bump`, `adopt` | CUT |
| `tim prototype take` and `let-go` | `tim/src/commands/prototype/take.js` and test, `tim/src/prototype-page/{take-files,placeholders,requirements}.js` and tests | about 1,000 lines | Designers taking a page | REWORK into "take a snapshot". `take-files.js` (the page file, base record and `journey.yaml` entry) and `requirements.js` (openspec ids for a page) carry over, writing the journey's pages and its record. Placeholders go: nothing is posted to a real service |
| `tim prototype export-page` and the export | `tim/src/commands/prototype/export-page.js`, `tim/src/prototype-page/export/` (bound fields, gate reads, feature folder, page kind, content hash, join rendered) with fixtures, `copy-data.js` | about 1,100 lines | Take, pin-bump, adopt | REWORK. This is the core of taking a snapshot. Everything except `form` already reads the frontend's source. Replace `client.pageForm`. Default: read the rendered DOM from the traces of a `tim capture --commit` run at the snapshot commit. Fallback, for pages the suite never visits: boot the frontend once at that commit in a scratch folder and read each page there. Both boot the frontend once, at snapshot time, outside the prototype; the prototype never runs it (see "Calls I made") |
| `tim prototype pin-bump` | `tim/src/commands/prototype/pin-bump.js` and test, `tim/src/prototype-page/{page-diff,page-merge,pin-bump-report}.js` and tests | about 1,600 lines | Moving to a newer real commit | REWORK into "move a journey onto a newer snapshot". `page-diff`, `page-merge` (key by key, keeping the designer's words) and `pin-bump-report` carry over. Running `overlay:new`, `waitForMove` and every `client` call go |
| `tim prototype adopt` | `tim/src/commands/prototype/adopt.js` and test, `tim/src/prototype-page/adopt/` and tests, `tim/src/test-support/adopt-fixture.js` | about 2,100 lines | Moving a content journey onto an overlay | REWORK, later. Matching content pages to real pages by heading and fields (`adopt/matching.js`) could write a snapshot record for an existing content journey, such as a converted Heroku one, so it gets a "Not built yet" list. Its inputs change to the snapshot's pages and plain `git log`. It is not needed for the setup chore |
| `tim prototype words` | `tim/src/commands/prototype/words.js` and test, `tim/src/prototype-page/words/` and tests, `tim/src/test-support/words-fixture.js` | about 2,300 lines | Copy patches for `frontend-change` | KEEP, with small changes: read a journey's page against the real copy at the snapshot's recorded commit, instead of an overlay's taken page against its base record. It already reads the real copy at a commit with git |
| `tim prototype handoff` | `tim/src/commands/prototype/handoff.js` and test, `tim/src/prototype-handoff/` and tests, `tim/src/test-support/handoff-fixture.js` | about 1,500 lines | The requirements pipeline's trace sources | REWORK. Keep the walkthrough set, the page map, the real-page state and a plain `tim capture --commit` of the real frontend. Drop the ledger and prototype-only sources and the proxy-capture fix message |
| `tim capture` options | `tim/src/capture/run.js` (`--commit`), `tim/src/capture/proxy-config.js` and test, `tim/src/commands/capture/options.js` | about 560 lines | Handoff, and possibly snapshot taking | KEEP `--commit`. CUT `--base-url`, `--storage-state` and `--no-web-server`: they exist to run the real suite through the prototype |
| Overlay plumbing | `tim/src/commands/prototype/overlay-set.js` and test, `tim/src/prototype-page/{journey-file,page-files}.js` | about 580 lines | Every prototype command | REWORK. Overlay becomes the snapshot record. Drop the `--prototype-url` option and `needsPrototype`. `realRepoFolderOf` and `isLiveDataPage` go |
| Output helpers, `setup.js` tidy | `tim/src/commands/prototype/{output,setup}.js` | about 100 lines | Every command | KEEP |
| Roster entry, gate rungs, doc page, the content-changes exemption | `repos.json`, `.claude/skills/requirements-pipeline/references/gates.json`, `docs/repos/trade-imports-prototype.md`, `CLAUDE.md` rule 2 and 3 edits, `.claude/rules/nightly.md`, `docs/testing/e2e-tests-cdp.md` | about 120 lines | Everything | KEEP. Rewrite the doc page's "Taking a page" and "Integrations" sections, and its lifted-Heroku line |
| tim README sections | `tim/README.md` (+310 lines) | 310 lines | Readers | REWORK. Cut the take, pin-bump, adopt and proxy-capture sections; rewrite words and handoff |
| `docs/reference/workareas.md` | 3 lines | 3 lines | Readers | REWORK. Drop the ledger and prototype-only list from the handoff line |
| Requirements-pipeline loop changes, `tim build awake`, detach, docker lease, distil sources, sonar hook, spec maturity, install flags | `.claude/skills/requirements-pipeline/`, `tim/src/build/`, `tim/src/commands/{build,docker,distil,workspace}/`, `tim/src/exec/keep-awake.js`, `tim/src/spec/checks/`, `tim/src/sonar/` | about 2,500 lines | The build loop | KEEP. None of it depends on the real frontends or on Heroku |

## The two frontend pull requests

| Area | Files | Rough size | What depends on it | Fate |
| --- | --- | --- | --- | --- |
| View-model read hook | `src/server/common/helpers/view-model-read.js`, its line in `src/server/server.js`, the `mode.js` comment, `docs/services.md` | about 75 lines each | The prototype's live data | CUT. Both pull requests are closed (plants #202, animals #553) |
| Request-contract test | `src/server/app/request-contract.test.js` ("the requests a proxy in front of the frontend relies on"), `test-helpers/cookies.js` and test, `docs/testing.md` lines, small test tweaks | about 340 lines each | The prototype's proxy | CUT. If the cookie helper is wanted on its own, raise it separately |

## What's left if we cut first

### PR #5 would still deliver

- The design prototype on the CDP template with the content engine and its new page types.
- Sign-in to dashboard and Cross-journey dashboard as content journeys, standing on their own hooks and layout.
- Every other Heroku version (both design releases, the three research rounds and the intro pages) converted into content journeys, in the same pull request, as the one-off setup chore.
- Walkthroughs and the demo page for every content journey, frozen handoffs and the content-only fast check.
- A plain `npm run dev` with no second Node runtime, no pinned checkouts and no stub frontends in the image.

The snapshot feature itself is new work, not something these pull requests deliver.

### PR #436 would still deliver

- The prototype's roster entry, gate rungs, doc page and the content-changes merge exemption.
- `tim prototype words`, `tim prototype handoff` (smaller) and `tim capture --commit`.
- The build-loop and tim changes that have nothing to do with the prototype.
- Not the reusable export, diff and merge code, by default (see the call below).

**A call on the reusable code.** The page export, `page-diff`, `page-merge` and `take-files` would have no caller on `main` once `take`, `export-page`, `pin-bump` and `adopt` go. The options:

| Option | Gain | Cost |
| --- | --- | --- |
| A. Land it with no caller | The snapshot work starts from `main` | Code on `main` that nothing runs, which "only what stays" argues against |
| B. Hold it on the branch until the snapshot work (default) | `main` carries only code in use | The snapshot work picks it up from the branch's history, and may need to rebase it |

I chose B, so the "cut before merge" case below holds as written.

### Cut first, or merge then cut

| | Cut before merge | Merge, then cut |
| --- | --- | --- |
| Work | One pass of deletions and rewrites on branches that are already open | The same deletions, plus a second set of pull requests to review, and docs written twice |
| What lands on `main` | Only what stays and is used | Four tim commands built on a running app (`take`, `export-page`, `pin-bump`, `adopt`), the proxy options, the designer guide and the prototype's `CLAUDE.md` describing a model that is withdrawn days later |
| Deploys | The hosted prototype stops carrying stub frontends at the next deploy | It deploys the base and the lift first, and removes them in a later deploy |
| Scope | The cuts, plus converting 222 lifted views (five versions and the intro pages, about 100 markdown pages) and reworking the two converted journeys, all on PR #5 | The same conversion, in later pull requests |
| Risk | PR #5 stays open longer and needs `main` merged in. It is already 895 files, and the conversion adds roughly 10,000 lines before the lift's 92,000 come out | A window in which designers may take pages or start overlays that are then removed |
| Workspace rule | Matches "a programme of several tasks in one repo: one branch, one PR, a commit per task, merged once at the end" (CLAUDE.md rule 2) | Splits one programme across several merges |

**Recommendation: cut before merge.** Order the commits on the existing branches like this:

1. Close the plants and animals pull requests. Done: both are closed.
2. Delete the real-frontends layer from the prototype, including what PR #4 put on `main`, and cut the prototype client and proxy-capture options from tim.
3. Run the lift once more at Heroku's current commit. `heroku.json` records `066f12b`. The current head was not checked, because the workspace denied `git ls-remote` to this agent.
4. Convert every Heroku version into content journeys. Rework the two already converted so they stop calling Heroku's handlers.
5. Delete the lift, the lifted code, `heroku.json`, the converted-changes tracking, the latest-version guard and the lift docs.
6. Merge.

The lifted routes stay runnable until step 5, so each converted page can be checked against Heroku's own rendering side by side during step 4.

## Data whose fate is unclear

| Data | Today | Options |
| --- | --- | --- |
| Synced stub data from the real frontends (`app/data/plants/`, `app/data/animals/`, about 6,000 lines), the weekly `sync-real-data.yml` workflow and the `data:sync --check` CI rung | Its only reader is the lifted Heroku data modules, through `app/lib/heroku/real-data.js`. The backlog's invariant says the data comes from the stubs through a sync, never a hand copy | **A. Take it with each snapshot.** The data is read at the snapshot's commit (the sync already reads source at a commit), and the weekly workflow and `--check` rung go. It keeps `checkout.js` and `node-runtime.js`, since the stub reader runs with the frontend's own Node. This fits "no forevermore sync". **B. Keep the weekly sync** and point the converted journeys' pickers at it. **C. Drop it** and let the converted journeys use Heroku's own data, which contradicts the invariant |
| Heroku-only data: `common-names-live.json`, contact and branch addresses, dashboard notification snapshots | Lifted from Heroku at the recorded commit | **A. Commit it once** as plain data owned by the converted journeys. **B. Replace it** with synced stub data where the stubs have an equivalent. **C. Drop** a feature that only Heroku's data serves. That breaks the parity invariant. The postcode files are settled: see "Postcode lookup" in (b) |
| Example notifications and seeding (`germinal-products-happy-path.json`, the germinal seeder, `happy-path.json` in each set's data) | Seeded into a running stub frontend to fill a dashboard and to render pages for `form.json` | **A. Become the snapshot's preview data** (`previewData` and journey scenarios), so `?preview=1` and walkthroughs use them. **B. Drop them** |
| `requirements.json` per overlay (openspec requirement ids per page) | Written by `take` for the ledger's "needs engineering" checks | **A. Keep it in each snapshot's record**, so a handoff cites the requirements a changed page touches. **B. Drop it** with the ledger |
| `app/data/handoff-state/` | Written by `tim prototype handoff` from each real page's maturity and sign-off | Keep if handoff stays. It reads the workspace checkout, not a running app |
| Overlay pins (`overlays/*/overlay.json`, three sets) | Pins only, with no taken pages | Become the first snapshot commits, or are deleted |

## Calls I made

- I counted lines with whole files on the branch, not diff lines. Sizes are rough, as asked.
- I counted `app/lib/real-journeys/checkout.js` and `inventory.js` as REWORK, not CUT. They already fetch and read a commit's source, which a snapshot needs.
- I marked `adopt` as REWORK later, not CUT. Its matching could put a converted Heroku journey onto a snapshot, but nothing in the setup chore needs it.
- I sized the setup chore by extrapolating from the two converted versions: 71 views became about 30 markdown pages and 3,400 lines. The 222 views left (34 in design release 1 as built, 45 in design release 2, 24, 39 and 39 in the three research rounds, 41 intro) give roughly 100 pages and 10,000 lines. The 100 shared partials and 34 shared top-level views fold into those pages, not into pages of their own.
- I made capture traces the default way to read a snapshot page's rendered form, with a one-off scratch boot as the fallback. Both start the real frontend once, at snapshot time, outside the prototype. I read that as fitting "a snapshot rendered by the prototype's own engine", since nothing runs behind the prototype. If Sam reads it more strictly, the form has to come from the templates alone, which is new parsing work.
- I held the reusable export, diff and merge code on the branch rather than landing it with no caller.
- I recommended committing the postcode files as plain files, as Heroku does. They never change, so Git LFS, a release asset or a package would add a tool or a fetch step for no gain.
- I moved `node-runtime.js` from CUT to REWORK, because the data sync needs it while the data's fate is open.
- I counted the build-loop changes in PR #436 as KEEP. They share the branch but have nothing to do with the prototype.
