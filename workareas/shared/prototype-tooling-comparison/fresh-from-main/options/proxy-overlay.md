# Option: a proxy overlay over the real app

What this is: one option for starting a light-tool prototype from the real service's current `main`, and for keeping engineering reality in it.

The light tool sits in front of the real frontend, running in stub mode. Pages the designer has not touched come from the real app. Pages they change come from the light tool.

Written 10 December 2026. Paths are prefixed with their repo's name.

## Corrected after review

`../options.md` overturned these. Where the body below disagrees, this block is right.

- **44 of 44 is a projection, not a result.** No live proxy ran. Read every fidelity figure here as "if the spike passes".
- **The trace is older than stated.** It was recorded on 20 November 2026, not at checkout `3ae5090` on 30 November. That is why origin shows 41 options; main's fixture now has 34 countries (`d5af2bc`).
- **Participants need not share `stub-org-1`.** Stub sign-in reads `organisationId` from the query (`trade-imports-plants-frontend/src/server/auth/stub-sign-in.js` line 37).
- **The contract does not "change rarely".** 16 of 151 plants commits since 10 October touched it: about twice a week.
- **`NODE_ENV=development` alone is not enough.** It turns on Nunjucks watch, which needs chokidar, a dev dependency the image leaves out. Set `NUNJUCKS_WATCH=false` and `NUNJUCKS_NO_CACHE=false` too.
- **Write-through is not optional.** Without it a taken required question loops, and a taken commodity type blocks every later page at the entry guard.
- **One origin has a path clash.** The real app serves `/public/{param*}` and `/auth/*` at the root, and the Kit serves `/public` too.
- **Patch and eject are dropped as designer tools.** Taken pages become Kit pages instead.

## Summary

1. **A fresh prototype is an empty overlay.** Point it at the real app built from `main` and every page, branch, rule and piece of stub data is the real one. Nothing is copied, so nothing goes stale.
2. **The HTTP contract makes this workable.** A real walk is a plain chain of form POST, 302 redirect, GET, all under one URL prefix. Forms post to their own URL. State rides on 4 cookies and the journey id in the path.
3. **Three ways to change a page, each with a different fidelity:**
   - *patch*: the live real page, with edits applied by selector, so data stays live
   - *eject*: a frozen copy of the real page's HTML, turned into a template with 4 variables
   - *new*: a light-tool page, markdown or custom
4. **Engineering reality reaches an in-progress prototype by itself** for every page that is untouched or patched. Restarting on a newer `main` is the whole catch-up.
5. **Impossible designs surface as events the proxy can see:** the real app refuses an answer, sends the user back for an answer the design skipped, or never receives a field the design added.
6. **Main costs:** designers must run the real app beside the tool; overlay-only answers never reach the real store; and stub mode on a published image is untested.
7. **Scope:** 7 increments. The first 2 give a working fresh-from-main prototype with no page changes.

## The problem, restated

| Half | What is needed |
|---|---|
| Fresh from main | A designer starts from today's whole journey at full fidelity, and changes only the pages they care about |
| Reality back | When engineering changes the real service, or the design does something the real service cannot, the prototype shows it, including one already in progress |

Today the plants prototype copies a set folder and freezes it (`trade-imports-plants-prototype/scripts/new-set/copy-set.js`). Its catch-up route, `carry`, has never been used (ground note `plants-release.md`, facts 3 to 6).

## How it works

```text
browser ──► light tool (Kit, Express) ──► real frontend, STUB_MODE=true
             │                              (main image or local checkout)
             ├─ path not in overlay ──────► pass through unchanged
             ├─ patch page ───────────────► fetch real page, apply edits, return
             ├─ eject page ───────────────► render frozen template, write-through POST
             └─ new page ─────────────────► light-tool page, overlay-only state
```

- The tool and the real app share one origin, so the real app's absolute links and cookies work unchanged.
- The overlay is keyed by the real URL pattern: `/high-risk-plants/notifications/{journeyId}/{slug}` (`trade-imports-plants-frontend/src/server/app/shared/paths.js`).
- A prototype is a folder of overlay files plus a pin: the real app image or commit it runs against.

### Starting a fresh prototype

1. Create an empty overlay folder for the prototype, with `base: main` in its manifest.
2. Start the real app in stub mode from the latest `main` image, or the local checkout.
3. Start the light tool with that folder. Every page now passes through to the real app.
4. Seed examples by replaying the real fixture `happy-path.json` against the real routes (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/fixtures/happy-path.json`). A refused answer is a real refusal, unlike today's prototype seed.
5. Change pages one at a time with `patch`, `eject` or `new`.

No copy step exists. The NRF-style family and version block (ground note `nrf-versioning.md`, fact 2) names the overlay folder, not a copy of pages.

## The three ways to change a page

| Way | What the designer edits | Data on the page | Real page changes later | Good for |
|---|---|---|---|---|
| Patch | A small file of edits by selector: change words, hide an element, insert markdown before or after an anchor | Live from the real app | Arrives by itself. An edit whose anchor has gone fails loudly | Words, hints, hiding or adding a question, task list and check answers |
| Eject | A full template captured from a real render | Frozen at eject time, except 4 variables | Reported as drift, never merged | Reworking the layout of a simple form |
| New | A markdown or custom light-tool page | Overlay-only | Not affected | Pages the real service does not have |

### Patch

- The tool fetches the real page for the same request, then applies the edits to its HTML.
- Real pages carry stable anchors: field ids and hint ids match field names (`supplierIdentificationNumber`, `supplierIdentificationNumber-hint`), and each page has one `h1`. No page has test ids.
- The POST goes straight to the real app. The real app validates, stores and redirects.

### Eject

- The tool captures the real page's HTML and replaces 4 per-session values with template variables: `journeyId`, `crumb`, `concurrencyToken` and the `from=` back-link trail.
- The template's form keeps the real field names, so its POST can be relayed to the real route (write-through).
- The eject records the real commit and a structural hash of the page, so drift can be reported later.

### New

- A light-tool page at a URL under the same prefix, with its answers stored by the tool against the journey id.
- Its fields never reach the real store. The tool lists every one in the reality ledger (below).

## Session and state hand-off

What the probe found in one real walk (details under "The probe"):

| State | Where it lives | What the tool does |
|---|---|---|
| Sign-in | `plants-sid` cookie, set by `/auth/stub-sign-in` | Passes it through |
| CSRF token | `crumb` cookie, echoed as a hidden `crumb` field | Reads it from the request cookie and prints it into ejected forms |
| Journey list | `highRiskPlantsKnownJourneys` cookie | Passes it through |
| Declaration | `highRiskPlantsFlowOnlyAnswers` cookie | Passes it through |
| Every other answer | The real app's in-memory stub store, by set and journey id (`trade-imports-plants-frontend/src/server/app/services/persistence/records/stub/store/state.js`) | Can only write it by posting the real form to the real route |
| Write version | Hidden `concurrencyToken` field | Reads it from a background GET of the real page before an ejected form renders |
| Back-link history | `from=` query string, grown by each real redirect | Copied from the real 302 when relaying, so it stays right |
| Overlay-only answers | The tool's own session, by journey id | Never sent to the real app |

Consequences:

- **Write-through is the only way in.** The real store has no write API, so the tool keeps real field names or the answer is lost.
- **The real app guards later pages.** If an answer the real flow needs is missing, the next step lands on the page that asks for it (`nextStepLanding` in `trade-imports-plants-frontend/src/server/app/flow/navigation.js`). Pages past the first step also check that the notification has a committed answer (`trade-imports-plants-frontend/.../flow/entry-guard.js`).
- **A restart loses everything.** The stub store is in memory, so every running notification goes with the real app process.

## Flow changes

| Change | How | What it costs |
|---|---|---|
| Reword or hide a step | Patch | Nothing |
| Reorder steps | Rewrite the `Location` of the real 302 with an overlay flow table: "after page X, go to Y" | The real guard sends the user back to a skipped page that asks for a required answer. The tool logs that as an impossible-design event |
| Add a step | A new page, plus a flow rule that sends the user to it and on to the real next page | Its answers are overlay-only |
| Remove a step | A flow rule that skips it | Works only if the real flow does not need its answers |
| Change the task list | Patch the hub page | Row status comes from the real app, so a new row needs its status faked in the patch |
| New branch on an answer | Flow rule keyed on an answer the tool has seen in a relayed POST | Possible, but the tool reads answers only as they pass through |

Branching today lives in obligation gates, not `flow.js` (ground note `real-app-shape.md`, fact 3). The overlay never edits those. Its flow rules sit on top, and the real gates still decide what the real app does.

## Reality back

### Engineering changes reach an in-progress prototype

| Page kind | What happens when `main` moves |
|---|---|
| Untouched | The new version shows on the next restart. Nothing to do |
| Patched | The new version shows, with the designer's edits on top. An edit whose anchor moved fails, and the page shows a banner naming it |
| Ejected | Stays as ejected. A drift check compares the structural hash with the real page now and lists the change |
| New | Unaffected, unless the real app now has its own page at that URL. The tool reports the clash |

Moving a prototype to a newer `main` is a change to its pin and a restart. No `carry`, no conflict markers.

Germinal products is not on `main` yet (ground note `real-app-shape.md`, fact 1). Until its pull request #529 merges, a germinal overlay pins the `feat/EUDPA-854-design-release-2-1-germinal-products` image or checkout.

### The reality ledger: catching an impossible design

The tool sees every request, so it can record these events per prototype:

| Event | How the tool sees it | What it means |
|---|---|---|
| Refused answer | A relayed POST returns 200 with an error summary, not a 302 | The real service will not take this answer |
| Sent back | A real 302 lands on a page the overlay flow skipped | The real service needs an answer the design does not ask for |
| Overlay-only field | A new page's field, or a posted field name the real form does not have | The real service cannot store this |
| Broken patch | A patch anchor not found in the real page | Engineering changed a page the design edits |
| Ejected drift | Ejected hash differs from the real page now | Engineering changed a page the design froze |
| Clash | Real app now answers a URL the overlay owns | Engineering built a page where the design has its own |

- The ledger becomes one page in the tool and a section of the hand-off brief.
- It replaces the hand-written `design-gaps.md` rows and "built/designed" dictionaries (ground notes `plants-release.md` fact 9, `heroku-as-built.md` fact 3) for anything the proxy can see.
- It cannot see rules the real backend would refuse at submission when the stub accepts them. The stub store is not the backend.

### Walkthroughs and traces

- The prototype keeps the real URLs. A Playwright walkthrough or the real FIT smoke suite can run against the tool unchanged, as long as overlay pages keep the real labels.
- Traces from the prototype and the real app pair by URL with no slug map, which the trace-tooling note names as the hard part for a light tool (ground note `trace-tooling.md`, fact 9).
- `tim capture` reads the real flow module, which still describes every real page. Overlay-only pages need a small flow addendum before it marks them reached.

## Fidelity across the whole journey

Fidelity on day one of a fresh prototype: **44 of 44 screens (100%) at full real fidelity**, the 2 POST-only handlers included, because every request passes through.

Fidelity once the designer changes a screen, by the way that screen can be changed. Counts use the 44 screens in ground note `real-app-shape.md`, sorted by what the probe showed a captured page carries.

| How the screen can be changed | Plants | Germinal products | Total |
|---|---|---|---|
| Patch, eject or new: a simple form whose markup does not depend on earlier answers | 8 | 7 | 15 (34%) |
| Patch, or eject with markup that varies by earlier answers or commodity line frozen | 3 | 5 | 8 (18%) |
| Patch only: the page shows live answers or lists, so ejecting freezes data | 8 | 11 | 19 (43%) |
| Pass-through only: a POST handler with no screen | 1 | 1 | 2 (5%) |
| **Total** | **20** | **24** | **44** |

Which screens are in each row:

| Row | Plants | Germinal products |
|---|---|---|
| Simple form | commodity-type, arrival-status, party-edit, identification-numbers, declaration, confirmation, amend, cancel-amend | import-reason, transporter-add, commercial-transporter-details, private-transporter-details, party-edit, declaration, cancel-amend |
| Varies by answers | commodity-details, origin, arrival-details | origin, port-of-entry, consignment-details, identification, confirmation |
| Live data | dashboard, hub, commodities list, place-of-destination, consignor-select, consignment-contact-select, notification-view, delete-notification | dashboard, hub, commodities search, transit-countries, transporters, accompanying-documents, addresses, party-picker, notification-view, amend, delete-notification |
| Handler | notification-actions | notification-actions |

- Every screen can be patched, so every screen keeps live data and real behaviour under the designer's edits.
- The 19 live-data screens include those designers change most: check answers, task list, dashboard and the pickers (ground note `real-app-shape.md`, fact 7). Under a copy-based tool these are the hardest to port. Here they stay real.
- Germinal accompanying documents keeps its real upload and scan polling, which no copy-based option can fake.
- The 15 simple forms are the only screens where a markdown rewrite is as good as the real page.

## The probe

Where: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/proxy-overlay/`.

### What I could not do

- Starting the real app was refused twice in this session: `node` directly, and `npm run fit:start` with `STUB_MODE=true` on port 3411. Python was refused too.
- So there is no live proxy run. Nothing was started, so nothing needed stopping.

### What I did instead

I read the HTTP contract from a real-app trace the FIT suite had already recorded in stub mode: `trade-imports-plants-frontend/test-results/journey-smoke.fit-plantsFo-e32fb-O-code-reaches-confirmation-journeys/trace.zip` (recorded 20 November 2026 at 14:19 UTC, by the trace's `wallTime`; main was then at `1844256` or earlier, before the 30 November country fixture change in `d5af2bc`). I unzipped it to `trace-real/` and read its network log with `jq`.

| Check | Result |
|---|---|
| Request chain | 33 page requests: sign-in, dashboard, create, then POST, 302, GET for every step through declaration and confirmation |
| URL shape | Every journey URL is under `/high-risk-plants/notifications/GBN-HRP-26-G9D873/` |
| Cookies set | 4: `crumb`, `plants-sid`, `highRiskPlantsKnownJourneys`, `highRiskPlantsFlowOnlyAnswers` |
| POST bodies | Small form bodies: `crumb`, `concurrencyToken`, then the page's own fields, such as `supplierIdentificationNumber=DE-12345&consignmentNumber=` |
| Form action | No `action` attribute: every form posts to its own URL |
| Redirect on GET | An empty commodities list redirects to commodity details, so the real app branches on GET as well as POST |

Then I ejected 4 captured page bodies into templates with `sed`, replacing the journey id, crumb, concurrency token and `from=` trail. Output is in `ejected/`.

| Page | Lines | Session values replaced | Baked-in data left |
|---|---|---|---|
| identification-numbers | 293 | 7 | None |
| arrival-status | 305 | 7 | None |
| origin | 328 | 7 | Country list (41 `option` elements), which is reference data |
| notification-view (check answers) | 595 | 32 | 20 summary rows of this notification's answers, such as "Picea abies" and "27/11/2026" |

What this proves:

- The overlay can sit on the real URLs with no rewriting of links or form actions.
- A simple real form becomes a working template with 4 variables.
- A data page cannot be ejected without freezing someone's answers. It has to be patched live.

What it does not prove:

- That a proxy in front of a running stub-mode app behaves as the trace suggests (cookies, compression, the crumb check).
- That a published image runs in stub mode (below).

### A hosting finding

- `isStubMode()` is off when `NODE_ENV` is `production` (`trade-imports-plants-frontend/src/server/common/services/mode.js`, `src/config/config.js`).
- The published image's last stage runs `node src` on the `defradigital/node` base, built with `NODE_ENV=production` (`trade-imports-plants-frontend/Dockerfile`).
- So running a `main` image in stub mode needs `NODE_ENV=development` set at run time. `pino-pretty` is a runtime dependency, so logging should still work. Untested.

## Hosting

| Where | How | Catch |
|---|---|---|
| Designer's Mac | The real app from the latest `main` image with `STUB_MODE=true`, `NODE_ENV=development` and a free port; the light tool on the Kit port | Docker on every designer's machine, or Node 26 and a full `npm ci` and webpack build of the real repo |
| Heroku or similar | One container running both processes | Two Node apps in one dyno's memory. A restart wipes every notification |
| Research sessions | Hosted, behind the Kit password | Stub sign-in gives everyone the same organisation, `stub-org-1` (`trade-imports-plants-frontend/src/server/auth/stub-sign-in.js`), so participants see each other's notifications on the dashboard |

Stub sign-in hands a session to anyone who asks, so a hosted overlay must never be reachable without the Kit password.

## Increments

| # | Increment | What it gives | Risk |
|---|---|---|---|
| 1 | Run the real app in stub mode as the tool's dependency, from a pinned image or checkout | Proves the hosting finding | Medium: untested image settings |
| 2 | Pass-through proxy in the Kit, with an overlay folder and manifest | A fresh prototype from `main` with no page changes | Low |
| 3 | Patch: edits by selector on the live page, failing loudly on a missing anchor | Most design changes, live data kept | Medium: designers write selectors |
| 4 | Eject and write-through POST, with commit and structural hash recorded | Layout rework of simple forms | Medium: concurrency token and refusal relaying |
| 5 | New pages and flow rules: `Location` rewrite, overlay-only state, hub patch | New steps and order changes | High: the real guards fight the overlay flow |
| 6 | Reality ledger page and hand-off section | Impossible designs and drift, listed per prototype | Low |
| 7 | Walkthroughs and `tim capture` through the proxy, with a flow addendum for overlay-only pages | Demo videos and traces paired with the real app's | Low |

Increments 1 and 2 are enough for Sam's main ask: a full journey from `main`, at full fidelity.

Ongoing maintenance sits in one place: the proxy depends on the real app's framework contract (URL shape, `crumb`, `concurrencyToken`, `from=`, stub sign-in). That contract is shared by every set, so it changes rarely. When it does, every overlay breaks at once and one fix mends them all.

## What a designer experiences

- "New prototype" gives the whole live journey straight away, with real data and every branch.
- Changing words or hiding a question is a small edit file per page, not a template.
- They see a banner on any page where engineering has changed something under their edit.
- The ledger tells them, in plain words, where the design asks for something the real service cannot do.
- They cannot freely redesign a data-heavy page in markdown. They patch it, or eject a frozen copy.
- They must start two things, or use a hosted instance. A restart empties every notification they made.

## Risks

| Risk | Likelihood | What it costs |
|---|---|---|
| Stub mode will not run from a published image | Medium | Designers build the real repo locally, or a stub-mode image tag is published |
| Designers find selectors and two processes too technical | Medium | Low uptake, as with the plants prototype (ground note `plants-release.md`, fact 7). An agent can write patches |
| Overlay flow rules fight the real guards | High for flow changes | Order changes and skips need the ledger to explain each bounce |
| Overlay-only answers never reach the real check answers page | High for new questions | The designer must patch check answers to show them |
| Mixed styling: Kit pages render with the Kit's govuk-frontend, real pages with the real app's | Medium | New pages look slightly different from real ones |
| In-memory stub store and a shared stub organisation | Certain | Lost work on restart. Research participants see each other's notifications |
| The real backend refuses at submit what the stub accepts | Medium | The ledger is blind to backend rules |
| Germinal products is not on `main` | Certain until #529 merges | A germinal overlay pins the feature branch |

## Calls I made

- I used a recorded real-app trace instead of a live run, because starting the app and running interpreters were refused.
- I sorted the 44 screens by what a captured page carries, using the probe's evidence on 4 pages and the ground note's template descriptions for the rest.
- I set the light tool on the Kit's Express server as the proxy, because the bridge plan already chose the Kit.
