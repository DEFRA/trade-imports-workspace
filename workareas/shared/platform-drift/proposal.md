
# Platform drift between the animals and plants frontends: proposal

Compared on 1 December 2026, using fresh clones of each repo's `main`. Nothing was changed in either repo.

## 1. The answer in five lines

1. 374 paths differ between `trade-imports-animals-frontend` and `trade-imports-plants-frontend` outside the journey feature folders. They fall into 35 themes.
2. Your guess is about a third right. Animals is ahead on 128 paths, plants is ahead on 66, both sides changed 103, 47 are journey content and 29 are the same.
3. Plants lags on real platform behaviour. Examples are the concurrency token on submit, the "answers differ from submitted" flag, copy carrying trade answers, `pageValidation` and the newer gate helpers. Animals lags on test design, and it has put about 70 files of live-animals code into shared folders.
4. One cause runs through all of it. Platform changes travelled inside journey tickets, and each hand-port took only part of the change.
5. Proposal: reconcile both ways in about 18 pull requests across 4 waves, plants first as the canary. Then add a drift check in CI on a declared list of platform files, so the two copies cannot drift apart again.

## 2. How big the drift is

**By direction (374 paths)**

| Direction | Paths |
|---|---|
| Animals ahead (plants must catch up) | 128 |
| Both changed (reconcile) | 103 + 1 mixed |
| Plants ahead (animals must catch up) | 66 |
| Journey-specific (neither side is ahead) | 47 |
| Equivalent (only names, ports or keys differ) | 29 |

**By category**

| Category | Paths |
|---|---|
| Test-only | 106 |
| Platform behaviour | 75 |
| Platform refactor | 72 |
| Intentional per journey | 40 |
| Journey leak (journey code in shared folders) | 25 |
| Docs | 23 |
| Cosmetic | 22 |
| Tooling and config | 11 |

**By action**

| Action | Paths |
|---|---|
| Port to plants | 125 |
| Reconcile both | 117 |
| Port to animals | 65 |
| Leave | 31 |
| Move into the live-animals set | 24 |
| Make configurable per set | 12 |

**By effort:** 285 small, 77 medium, 12 large.

**Areas.** The biggest themes are:

- journey-neutral test fixtures: 35 paths
- gate helpers and the completeness engine: 30
- per-repo identity: 24
- live-animals services and mappers in shared folders: 24
- the concurrency token: 22
- outbound dependency calls and errors: 19

The rest are spread across persistence, the shared page kit, validation, client components, auth tests, Lighthouse, FIT, docs and comments.

## 3. Was the hypothesis right?

Partly. "Animals moved on and plants must catch up" explains 128 of 374 paths, about a third.

### Where it holds

Most platform behaviour changed in animals only, inside journey tickets whose hand-ports missed it:

- **Gate helpers and the completeness floor.** Plants last synced the engine on 2026-09-10. Animals then added these:
  - `moreThanOne` and the empty-collection floor (parity-dr1, one day after that sync)
  - `allowListedPairs`, `anyNotInUnionOf` and `admitsValue` (EUDPA-617)
  - `entryOwesNestedRecord` (EUDPA-696)

  Animals also fixed a real bug: `notInUnionOf` now refuses a blank value, and plants still accepts `''`.
- **The reviewed concurrency token (EUDPA-676).** Plants' submit sends no token, and its stub never checks one. Plants' real `copy()` already takes a token, so plants' stub and real adapters disagree.
- **`answersDifferFromSubmitted` and the one writes-blocked error (EUDPA-696).** Plants' same-day port missed both.
- **Copy carrying trade answers (EUDPA-845).** Plants never declares `givenAgainOnCopy`.
- **`pageValidation` (EUDPA-130).** Plants wrote its own stale-answer helpers instead.
- **The `lib/object.js` move (EUDPA-690 inc-256).** Plants' same-day hand-port took only the comment trims.
- **The pre-push quality gate.** Plants still runs the whole suite on every commit and keeps a dead Vortex Stop hook.

Several of these need a plants-backend change or a plants product decision, so they are not copy-across jobs. The concurrency token, the differ flag and the copy carry above all.

### Where it does not hold

- **Plants is ahead on test design.** Its journey-neutral fixture set (about 1,300 lines headed "SYNTHETIC FIXTURE") lets platform tests prove the engine without naming a journey. Animals' `test/fixtures` holds only `index.js` and `second-set.js`, and its platform tests run on live-animals data. A shared platform needs plants' approach.
- **Plants is ahead on several shared pieces:**
  - `services/http/request-dependency.js`
  - the `dependency-answers.js` and `defra-id-network.js` test helpers
  - `templateMacros`, which loads a table's macros once instead of compiling them per cell
  - the `submittedAt` fix for "Date submitted" in real mode, which animals never took
  - the `inverse-text` colour token
  - `URLSearchParams` in the list query
  - a maturity level for the unauthorised page
- **Much of the animals drift is not platform code at all.** About 70 records are live-animals content placed in shared folders:
  - certification purposes, document types, import reasons, transport reference and transporters
  - Mapper A and its contract tests
  - the commodity reference
  - document upload, which is wired into `server.js`
  - transport routing in `common/`
  - the transporter filter and the region-code prefix
  - `GBN-AG` hard-coded into the shared lint config

  Plants left these out on purpose. They should move into `sets/live-animals`, not across to plants.
- **Some work was done two different ways and is not a lag on either side:**
  - The metrics port (animals EUDPA-674, plants labelled it EUDPA-819) and the organisation context (EUDPA-713, built twice on the same day) took different shapes. Each side is better in places.
  - The task-row hub differs by design: animals lets traders start tasks in any order, and plants locks rows. A person needs to decide this one.
- **Places where both sides are wrong:**
  - The `$HOME/git/defra/trade-imports-workspace` path is hard-coded in animals' `.claude/settings.json`, which breaks rules 1 and 9.
  - Cookie counts in the docs are wrong on both sides.
  - Address-book refusals are recoverable in one repo and not in the other, with no decision recorded.
  - The comment house rules were applied unevenly, so each side has stale comments the other removed.

## 4. The themes, in dependency order

| # | Theme | Direction | Action | Effort | Risk |
|---|---|---|---|---|---|
| 1 | Per-repo identity and no-op differences (24) | equivalent | Leave. Optionally move the two Obsidian canvases out of the animals root. | S | None |
| 2 | Pre-push gate, Vortex hook removed (9) | animals ahead | Port to plants. Fix the `$HOME` path in both. Drop `--pass-with-no-tests`. | S | Low: may expose an empty FIT run |
| 3 | lib/object.js move (14) | animals ahead | Port to plants as one `git mv` commit | S | Very low |
| 4 | CI and depcruise hardening (3) | animals ahead | Port to plants. Run lint first to find violations. | S | Low |
| 5 | Obligation-source tidy, EUDPA-617 (4) | animals ahead | Port to plants, including plants' set docs and spec text | S | Low |
| 6 | Gate helpers and completeness engine (30) | animals ahead (code), plants ahead (test data) | Port the code to plants over neutral fixtures. Make doc examples neutral in both. | L | Medium: the blank-value fix changes plants' gates |
| 7 | Journey-neutral platform fixtures (35) | plants ahead | Adopt in animals, with the seams animals also wires. Move tests one file at a time. | L | Medium |
| 8 | Organisation context, EUDPA-713 (7) | animals ahead | Port animals' per-test binding to plants. Drop the fallback and `enterOrganisationIdForTests`. | M | Medium: plants tests relying on the global binding will fail |
| 9 | Outbound calls, refusal errors and logging (19) | both | One layer: plants' `requestDependency` plus animals' trace headers, error shapes and CDP-schema logging | M | Medium: alerts and the recoverable flag |
| 10 | HTTP test doubles (13) | both | Adopt plants' fetch doubles in animals. Port animals' log assertions to plants. | M | Low |
| 11 | Defra ID network helper (9) | plants ahead | Port to animals | M | Low |
| 12 | Engine test-support split (3) | both | One file set with no set import | M | Low |
| 13 | Concurrency token, EUDPA-676 (22) | animals ahead | Port to plants with a plants-backend change | L | High |
| 14 | Answers differ from submitted, writes-blocked error (8) | animals ahead | Error factory first, then the flag with a plants-backend change | M | Medium |
| 15 | Copy carries trade answers, EUDPA-845 (5) | animals ahead | Port after 13, once plants' `givenAgainOnCopy` is decided | M | Medium: users see it |
| 16 | pageValidation and dates, EUDPA-130 (9) | animals ahead; validators both | Port with every plants `validate.js`. Agree one message-code scheme. | L | Medium |
| 17 | List row marshalling (5) | both | `submittedAt` to animals; date helper to plants; commodity label into a set hook | S | Low |
| 18 | Shared page kit and save actions (10) | both | One kit. Plants' `buttonsAfterPrimary` replaces animals' `secondary`. | L | Medium |
| 19 | Task-row entry (2) | design difference | Product decision, or make hide-or-lock a set option | S | Medium |
| 20 | Shared copy strings (3) | animals ahead | Port to plants. Port the title-suffix test to animals. | S | Low |
| 21 | Plants-only tidy refactors (4) | plants ahead | Port to animals. Rename the `storedAnswers` readers first. | S | Low |
| 22 | Search components (15) | both | Port the hint and Welsh helper. Port multi-select only when plants needs it. | M | Low |
| 23 | Stylesheet tokens (6) | plants ahead | Port the token to animals. Add a stylelint rule for the BEM style. | S | Very low |
| 24 | INS links and frontend config (11) | mostly animals ahead | Port URL validation and the link helper. Agree one file name. | S | Low |
| 25 | Address-book stub helpers (3) | both | Swap tests and comments | S | None |
| 26 | Country options (4) | animals ahead | Port to plants. Decide UK-first with design. | S | Low: users see it |
| 27 | Page maturity and unauthorised page (7) | both | Union of tests. `auth/page.js` to animals. | S | Low |
| 28 | Multi-set co-residency tests (7) | both | Union of cases | M | Low |
| 29 | Set names hard-coded in shared files (15) | journey-specific | Make each one a set or service setting, in both repos | M | Low per file |
| 30 | Live-animals services and mappers in shared folders (24) | journey leak | Move into `sets/live-animals`. Add a set-owned mapper hook. Make upload an optional capability. | L | Medium: large moves |
| 31 | Live-animals UI pieces in shared folders (10) | journey leak | Move into the set. Decide link-button and table cells with design. | M | Low |
| 32 | Lighthouse seeding (6) | both | One engine with a seed plan per set | M | Low |
| 33 | FIT journey helpers (4) | both | One platform FIT module. Journey steps go into each set. | M | Low |
| 34 | Comment house rules (13) | mixed | Apply `code-quality.md` once and copy the result to both | S | None |
| 35 | Platform docs (11) | both | Rewrite once, last | M | None |

What depends on what:

- 6 needs 3 and 5.
- 7 needs 5 and 6.
- 9 needs 8. 10 needs 9. 12 needs 10.
- 13 needs 3, 9 and 12. 14 needs 13. 15 needs 13 and 14.
- 17 needs 16 and 30.
- 18 needs 9 and 16.
- 29 needs 28. 30, 32 and 33 need 29.
- 35 comes last.

## 5. The catch-up plan

**Branch names.** `EUDPA-XXXX` stands for one ticket per row below. Each row is its own ticket, so rule 2's "one programme in one repo is one branch, one PR" does not fold them together. If you would rather raise one ticket for the lot, rule 2 makes it one branch per repo with a commit per row, merged once at the end. That is decision 1 below.

A row that touches more than one repo uses the same branch name in each, the tests repo included when it changes.

**How each pull request is proven:**

- **Unit:** `npm test` (vitest) in each repo touched.
- **FIT:** the repo's Playwright FIT suite, `npm run test:fit`.
- **E2E:** the `plants` or `animals` domain in `trade-imports-ins-tests`, run on the stack with `--branch` so it picks up linked branches.
- **CI:** every pull request goes through the pre-push Sonar gate and CI's "E2E Tests" check.

**Canary first (rule 7).** Plants is the canary for every change that goes to both repos: it is smaller and has fewer consumers. Each wave lands and is checked in plants before animals takes the same change.

### Wave A: mechanical ports, running in parallel by repo

| PR | Repos | Themes | Branch | Proof | Size |
|---|---|---|---|---|---|
| A1 | plants (canary), then animals | 2, 4 | `chore/EUDPA-XXXX-local-gate-and-ci-hardening` | lint (new depcruise rules), unit, a real `git push` through the gate. In animals: only the `$HOME` fix. | S |
| A2 | plants | 3, 5, and 14's error factory | `chore/EUDPA-XXXX-platform-mechanical-ports` | unit; `rg isNonArrayObject` and `rg MAX_ENTRIES_FROM` find nothing | S |
| A3 | animals | 21, 23, 11, the start-server Wreck test, `auth/page.js`, `submittedAt` from 17 | `chore/EUDPA-XXXX-take-plants-platform-fixes` | unit, FIT, animals E2E (dashboard "Date submitted") | M |
| A4 | plants | 6 | `feat/EUDPA-XXXX-gate-helpers-and-completeness` | unit over neutral fixtures; reachability and coverage tests; plants FIT; plants E2E to prove the blank-value change in `notInUnionOf` | L |

A1 to A3 can run in parallel. A4 follows A2.

### Wave B: test foundations and the shared layers, in both repos

| PR | Repos | Themes | Branch | Proof | Size |
|---|---|---|---|---|---|
| B1 | animals | 7 | `chore/EUDPA-XXXX-journey-neutral-platform-fixtures` | Both suites before and after. Coverage must not drop. One commit per test file. | L |
| B2 | plants (canary), then animals | 8 | `chore/EUDPA-XXXX-organisation-context-one-shape` | unit; no global org binding left in plants | M |
| B3 | plants (canary), then animals | 9, 10, 12 | `chore/EUDPA-XXXX-one-dependency-layer` | unit (CDP-schema refusal lines in both); one alert query from each repo checked against the new log shape; FIT; E2E in both domains for refusal pages | L |

B1 can start once A4 is merged, so that the engine and fixtures agree. B2 and B3 run in sequence.

### Wave C: plants behaviour catch-up, with backend changes

| PR | Repos | Themes | Branch | Proof | Size |
|---|---|---|---|---|---|
| C1 | plants-frontend, plants-backend, ins-tests | 13 | `feat/EUDPA-XXXX-submit-reviewed-concurrency-token` | Unit for the stub refusing stale (409) and missing (400) tokens; `real.integration.test.js` against the backend; backend Testcontainers tests; plants FIT; a new E2E for a stale submit | L |
| C2 | plants-frontend, plants-backend | 14 | `feat/EUDPA-XXXX-answers-differ-from-submitted` | unit for stub and marshal; backend test computing the flag; plants E2E for the amend journey | M |
| C3 | plants-frontend, ins-tests | 15 | `feat/EUDPA-XXXX-copy-carries-trade-answers` | unit for the carry and rollback; E2E for copy as new. Waits on decision 4. | M |
| C4 | plants (canary for message codes), then animals | 16 | `feat/EUDPA-XXXX-page-validation` | unit for every plants `validate.js`; copy parity in both languages; FIT; E2E error messages in both domains | L |
| C5 | plants | 20, 22, 24, 25, 26, 17's date helper | `chore/EUDPA-XXXX-small-platform-ports` | unit, FIT, plants E2E for the address form country list | M |

C1, C2 and C3 run in that order. C4 and C5 can run in parallel with them.

### Wave D: one platform able to host both sets

| PR | Repos | Themes | Branch | Proof | Size |
|---|---|---|---|---|---|
| D1 | both | 18, and 19 if decided as a set option | `feat/EUDPA-XXXX-one-page-kit` | render tests in both repos; FIT; E2E in both domains | L |
| D2 | animals | 30, 31 | `chore/EUDPA-XXXX-live-animals-into-its-set` | Behaviour must not change: unit, Mapper A contract test with the same payload, FIT, animals E2E | L |
| D3 | plants (canary), then animals | 28, 29, 32, 33 | `chore/EUDPA-XXXX-set-names-configurable` | co-residency tests mounting both sets; Lighthouse CI; FIT | M |
| D4 | both | 34, 35 | `chore/EUDPA-XXXX-platform-docs-one-version` | `diff` of the platform docs between repos is empty | M |

D1 and D2 can run in parallel. D3 needs D2. D4 is last.

### Rough total

16 pull requests: 7 large, 7 medium and 2 small (corrected by the critic; more when counted per repo, since C1 touches 3 repos and nine rows touch 2). With two people working by repo, waves A and B take about 2 weeks. Wave C takes 2 to 3 weeks, set by the backend work and decisions. Wave D takes about 2 weeks.

### Merging

Each pull request stops at green for your go to merge (rule 3).

Both frontends deploy on merge. Merge one at a time, and only after the previous merge's dev deployment and its tests have finished.

## 6. Stopping it happening again

| Option | For | Against |
|---|---|---|
| **A. Shared npm package for the platform** | Strongest guarantee: one source, versioned | The platform is not packaged today. It uses Nunjucks templates, client JS, SCSS, test fixtures and relative-import depcruise rules. Every platform change becomes a release, which slows journey work, and drift moves into version pins. |
| **B. Platform paths synced by a tool, with a drift check in CI** | Cheap. Keeps today's CDP services, repos and pipelines. A pull request that changes a platform file fails until its sibling pull request (same branch name, rule 2) has the same change, so a partial hand-port cannot merge. | Needs a clean platform boundary first, which waves A to D produce. Two copies still exist. |
| **C. One repo hosting both journeys** | Ends drift outright. The platform already mounts several sets (EUDPA-619). | Changes CDP services, Defra ID service ids, image names, Sonar projects, deployment files (we may not write to CDP repos) and both teams' workflow. It is a programme decision, not a tidy-up. |
| **D. A "port to the sibling" rule in the build loop and the PR template** | Cheap | This is what failed: hand-ports were done and took only part of each change. A rule nobody checks drifts too. |
| **E. A scheduled drift report (a tim command or a nightly job)** | Finds drift the next morning. Useful while the catch-up runs. | Reports drift but does not prevent it |

**Recommendation: B, with E as the interim, and C kept open as the possible end state.**

1. Now, while the catch-up runs: add `tim platform drift`, using the classification this workflow produced, to the nightly digest. It reports new drift between the two `main` branches every morning and needs no change to how anyone works.
2. Once wave D has landed:
   1. Commit a manifest of platform paths in the workspace (for example `config/platform-paths.json`), listing everything outside `sets/`, with stated exceptions for per-repo identity.
   2. Add a check to a shared workflow both repos already call. On a pull request it diffs the manifest paths against the sibling repo's same-named branch, or its `main`, and fails when they differ.
   3. Add `tim platform sync` to copy a change across.
   4. Retire the nightly report once the check is in place.
3. Choose A or C only if a third journey arrives or the check proves noisy. B keeps the boundary clean, so either is a later, smaller step.

**What this means for the prototype hosting animals.** The prototype takes its platform from plants-frontend upstream. Once the platform files are identical in both repos and set names are configurable (D3), the prototype can mount `sets/live-animals` beside its plants set without a second platform copy. The drift check keeps that true. Until then, hosting animals would mean picking one side of 103 two-way conflicts by hand. The prototype's own sync problem is a separate job.

## 7. Decisions for you

1. **Tickets:** one ticket per row in section 5 (recommended), or one programme ticket? With one ticket, rule 2 means one branch per repo, merged once at the end.
2. **Neutral fixtures:** should platform tests run on journey-neutral fixtures, as plants does? Animals' fixture file says binding them to live-animals was deliberate. Wave B1 depends on this.
3. **Task-row hub:** may plants traders start tasks in any order, as animals allows, or should rows stay locked? If locked, the platform gets a hide-or-lock set option.
4. **Copy as new in plants:** which plants answers are "given again" for each shipment (`givenAgainOnCopy`)? This needs the plants product owner.
5. **Concurrency token in plants:** priority and plants-backend capacity. It is the highest-risk item and the most important correctness gap.
6. **Address-book refusals:** recoverable (animals) or not (plants)? Users see the difference.
7. **UK first in the country list:** first (plants), or sorted among the served countries (animals)? This needs design.
8. **Link-styled remove button and table-cell helpers:** platform components, or live-animals only? Plants removed `.app-link-button` under its "stay in the govuk-frontend toolbox" rule.
9. **Address hand-off cookies** (`addressHandshakeTokens`, `addedAddressBanner`): platform defaults every set must configure, or a set option?
10. **Validator message codes:** animals' `number.min` and `number.max`, and `required`/`only`; or plants' `number.range` and `required`/`unknown`? Error text changes in one repo either way.
11. **Save actions:** plants' `buttonsAfterPrimary` in place of animals' `secondary`, and which button order?
12. **Plants' extra auth redirect log lines:** keep them, and add them to animals?
13. **Prevention:** agree option B with E as the interim, or choose another.

## 8. Evidence

- The batch records are `~/git/defra/trade-imports-workspace/workareas/shared/platform-drift/batches/b01.md` to `b141.md` (`batches/*.md`). Each has a path table and a "What the batch shows" section. They are the first-pass records.
- **Skeptic corrections.** The skeptic pass corrected 106 records. The batch files do not show which ones: a search for "skeptic", "corrected" and "correction" finds no correction notes. Three batches match only because the word appears in their content (`b03.md`, `b54.md` and `b122.md`). The corrected values are in the merged record set this workflow used to write this proposal, not on disk. Corrections you can see in that set:
  - `test/fixtures/index.js`: the direction is now a design choice, and plants' `installFixture` misses two seams.
  - `real/marshal/document.js`: `answersDifferFromSubmitted` is part of the platform record contract, so it is a port to plants.
  - `src/client/stylesheets/core/_main.scss`: now counted as a partial journey leak.
  - `bridge/fulfilments/fulfilments.test.js`: mixed. Plants is ahead on data, animals on comments.
  - `shared/layout.test.js`: the test drift mirrors drift in the source.
  - `fit/seed-fields.js`: a low-priority shared date helper.

  The merged record set, with every correction, is saved as [records.md](records.md) and `records.json`. The batch notes for b09 and b71 were not written, but their records are in that set. A critic then checked this proposal: its notes follow, and they take precedence where they disagree with the sections above.
- **Clones compared:**
  - animals: `/private/tmp/claude-501/-Users-samfarrington-git-defra-trade-imports-workspace/f5e1a2d4-cd3e-4332-82eb-8a1c9ef62283/scratchpad/src/trade-imports-animals-frontend`
  - plants: `/private/tmp/claude-501/-Users-samfarrington-git-defra-trade-imports-workspace/f5e1a2d4-cd3e-4332-82eb-8a1c9ef62283/scratchpad/src/trade-imports-plants-frontend`
- **Base point:** plants commit `dba9c35` (2026-09-05) copied the platform from animals. Plants last synced the engine in `2f59a27` (2026-09-10).

## Critic's notes

The coverage holds. Seven direction calls hold against the clones, plus two smaller ones. The main problems are the catch-up plan's arithmetic, work from several themes that no wave picks up, one wrong "no change to plants" claim, and missing safeguards: signed-off pages and the openspec catch-up.

### 1. Is every path accounted for? Yes

- I listed every tracked file that differs between the two clones outside `src/server/app/sets/`: 126 animals-only, 24 plants-only and 273 that differ, 423 files in all. Every one matches a theme path, either exactly or under a theme directory such as `dev-tools` or `services/transporters`.
- The 35 themes hold 374 paths. No path is in two themes, and every theme path has a real difference behind it.
- The direction, category, action and effort tables each add up to 374.
- **Correction:** a reader cannot rebuild the 374 from what is on disk. The batch files use bare names in places (`index.js`, `README.md`, `client.test.js` in `b102.md`). The 106 skeptic corrections are not saved anywhere. Write `workareas/shared/platform-drift/records.md`, with full paths and the corrected values, before anyone is shown the proposal. Section 8 asks the user to do this, but the workflow should do it.

### 2. Spot-checks of the direction calls

| Claim | Evidence in the clones | Verdict |
|---|---|---|
| `notInUnionOf` refuses a blank value in animals but not in plants (T06) | animals: `isOutsideUnion(value, …)`; plants: `!currentValues().includes(value)` | Holds. **But the risk is overstated.** No file under plants' `sets/` calls `notInUnionOf`. Only animals' `commodities/identifiers.js` does. Plants journey behaviour cannot change, so T06's risk is Low, not Medium, and A4 does not need a plants E2E run for it. |
| Plants' submit sends no token (T13) | plants `write/submit.js`: `records.submit(journeyId, actor)`. Plants `real/lifecycle/transition.js` line 15: `submit = (journeyId, actor)`. Plants-backend `origin/main` `NotificationController.submit` takes no token. | Holds. Plants' real `copy(journeyId, concurrencyToken, actor)` against stub `copy(journeyId)` also holds. Small slip: plants' `stub/marshal/document.js` and `list-item.js` do mention `concurrencyToken`. The claim is only true for the stub's lifecycle and store. |
| Plants never declares `givenAgainOnCopy` (T15) | No file in plants `src` mentions it. | Holds |
| Plants is ahead on `templateMacros` (T21) | No file in animals `src` mentions it. | Holds |
| Animals never took the `submittedAt` fix (T17) | animals' real `list-item.js` line 8 is `submittedAt: null`. Plants sets it when the status is SUBMITTED. animals-backend `main` already sends `submittedAt` (`NotificationRepository` projection, `NotificationAggregate`). | Holds. The port needs no backend change, so A3 is frontend only. |
| Animals' `test/fixtures` has only two files (T07) | animals: `index.js` and `second-set.js`. Plants adds bindings, flow, obligations, pages, reference and values. | Holds |
| Plants has no `lib/object.js` (T04) | plants `lib/` holds `answered.js`, `http-status.js`, `path.js` and `validate/` | Holds |
| Plants locks task rows (T19) | `rowGatePasses` appears once in plants' `navigation.js` and not at all in animals' | Holds |
| Plants has no `moreThanOne` or `allowListedPairs` | No match in plants `src` | Holds |

### 3. Concrete corrections

1. **The PR arithmetic in section 5 is wrong.** The tables have 16 rows (A1–A4, B1–B3, C1–C5, D1–D4), not "about 18". By size they are 7 large (A4, B1, B3, C1, C4, D1, D2), 7 medium (A3, B2, C2, C3, C5, D3, D4) and 2 small (A1, A2), not 4, 9 and 5. Counted per repo the number is higher: C1 touches 3 repos, and A1, B2, B3, C2, C3, C4, D1, D3 and D4 each touch 2. Fix the numbers, and rework the time estimate to match: 7 large rows, not 4.
2. **The journey-leak counts in section 3 do not match each other.** "About 70 records are live-animals content in shared folders" does not fit the tables: 25 journey leak, 24 to move into the set, and T30 plus T31 together hold 34. Use one number and say where it comes from.
3. **D2 is wrong to say "No change to plants".** Plants also keeps a mapper in the shared folder: `services/persistence/records/notification-mapper/index.js` and its test. A "set-owned mapper hook" therefore moves plants' mapper into `sets/high-risk-plants` too. D2 has to cover both repos on one branch name, with plants as the canary. The same applies to making document upload an optional capability, because `server.js` is a platform file in both repos.
4. **The `$HOME` path is not an animals-plus-plants fix.** All 8 sonar-integrated repos have `bash $HOME/git/defra/trade-imports-workspace/tools/sonar/sonar-push-check.sh` (I counted the 8 in `repos/*/.claude/settings.json`). Plants has no such line, because it still has the Vortex hook. Fixing it in two repos would create new drift between the 8. Take it out of A1 and make it a separate canary-first workspace change (rule 7). Port the hook to plants as animals has it now, so it matches the other 7.
5. **Work from several themes has no wave.** Each of these needs a slot, or a "folded into X" note:
   - T06: delete `maxDocuments` in animals, and send the neutral doc wording back to animals. A4 is plants only.
   - T17: move the commodity label into a set hook. That needs T30, so it belongs in D2, which does not list it.
   - T19: the "port animals' navigation to plants" outcome has no slot. D1 only covers the set-option outcome.
   - T20: the title-suffix test to animals.
   - T22: search-fold names and README to animals.
   - T23: delete plants' dead notification-list CSS, and add the stylelint rule.
   - T24: `use-ins-frontend-base-url` to animals.
   - T25: the doc comment to animals.
   - T27: the stricter assertions to plants, and lining up how the create route is registered. A3 takes only `auth/page.js`.

   C5 and A3 each cover one repo, so the reverse halves of these themes fall through. Add a C6 (animals) or make C5 cover both repos.
6. **The dependency list leaves out two edges the themes declare.**
   - T28 depends on T08 and T13, so D3 also needs B2 and C1, not just D2.
   - T26 depends on T09. C5 follows B3 only because the waves run in order. Say so.
   - A3 takes `submittedAt` from T17 in wave A, although T17 is listed as needing 16 and 30. State that the `submittedAt` part does not depend on either.
7. **B1 has to wait for decision 2.** Neutral fixtures are an open decision, and animals' `test/fixtures/index.js` says binding to live-animals was deliberate. The plan schedules B1 straight after A4 anyway. Mark B1 as blocked until decision 2 is made. If the answer is no, T07 needs a fallback.
8. **The proposal never mentions signed-off pages.** Animals has 6 feature folders at `maturity: 'agreed'` (transport, additional-details, commodities, import-reason, documents, origin). They back 11 `**Maturity**: agreed` specs under `openspec/specs/live-animals/journey-pages/`. Plants has none. These animals-side changes reach agreed pages:
   - D2 moves transporters, the transporter filter, document uploads and the region-code prefix used by the origin page.
   - D1 replaces `secondary` with `buttonsAfterPrimary`, which changes the save actions on every page.
   - C4's message-code scheme changes error text if animals moves to `number.range` or `required`/`unknown`.
   - T26 may change the UK's place in the origin country list.
   - A3 removes the `storedAnswers` alias, which nine live-animals readers use.

   Each of these PRs must either change no behaviour on those pages, with the linked tests unchanged, or go through `.claude/rules/signed-off-pages.md` (rows held as drafts with a person's approval). Add this to the risk column and to decisions 7, 8, 10 and 11.
9. **No proof column mentions the Behaviour Spec.** C1 (stale submit refused), C3 (what a copy contains), T19 (row locking), T26 (country order), C4 (error messages) and D1 change behaviour that `openspec/specs/high-risk-plants` or `live-animals` describe. Rule 2 and `frontend-change` expect the workspace `openspec/` change, with its coverage entries, on the same branch name. Add "openspec spec and coverage updated; `tim spec lint`" to those rows. Otherwise `spec-catchup` will find the drift later.
10. **"Plants first as the canary" sits oddly with the hypothesis.** Many rows are ports from animals into plants. For those, animals is where the change was already proven and plants is the only target. The canary rule only matters for rows that change both repos: A1, B2, B3, C4, D1, D3 and D4. Say that, so nobody reads it as "plants must merge before animals" for A3 or B1.

### 4. Stopping it recurring (option B)

It is broadly realistic, and some pieces already exist. Both repos are public and both already call shared workflows from `DEFRA/trade-imports-workspace` (`e2e-tests.yml@main`, and `publish-branch.yml` in plants), so a reusable drift-check workflow fits the existing pattern. Some caveats:

- **A hard-fail check sits badly with one-merge-at-a-time.** Both frontends deploy on merge and dev runs one instance per service, so paired PRs cannot merge together. They merge one after the other, about 20 or more minutes apart. Between the two merges, the sibling's `main` differs, and every other open PR in the sibling repo goes red. Start in report-only mode, comparing against the sibling's same-named branch and otherwise reporting without failing. Give it a recorded way out: a label plus a ticket for "port to sibling pending". Only then make it fail.
- **A platform fix in one repo now costs two PRs.** Say this plainly to the team, because it is the real price of option B. Without the escape hatch, people will route round the check.
- **The prototype is a third copy of the platform.** `trade-imports-plants-prototype` takes plants' platform through `sync:upstream` and `overrides.json`. The manifest and `tim platform drift` should name the prototype as a consumer. Otherwise the original problem, the prototype falling behind, stays outside the check. The proposal's "the prototype's own sync problem is a separate job" is true for the fix, but not for prevention.
- **`tim platform drift` should compare the `repos/` checkouts after a fetch** (`git show origin/main:<path>`), not call the GitHub API, to stay within rule 8. Adding it to the digest means editing the `nightly-digest` skill. That is allowed, but it must be listed as work.

### 5. Open questions

1. Plants-backend capacity for C1 and C2: is there someone, and does C3 wait on both of them, or only on decision 4?
2. Does any plants E2E in `trade-imports-ins-tests` rely on rows being locked, plants' current `requiredOneOf` message text, or the UK coming first? Those tests have to change in the same PR, on the same branch.
3. Should the `$HOME` push-check path be fixed across all 8 repos now, as its own change? It is not drift between these two repos.
4. The proposal leaves `dev-tools` (animals-only, adds a `mongodb` dependency) in "per-repo identity". Should it move to the tests repo or `sets/live-animals` with D2, so the platform `package.json` stops differing?
5. If option B's check goes in, which repo is the reference when both sides change the same platform file in the same week?
