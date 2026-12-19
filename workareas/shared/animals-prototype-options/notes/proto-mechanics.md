# How the plants prototype works, and every place it assumes plants

Notes for the animals-prototype options work. Read on 1 December 2026 from
read-only clones of `main`:

| Repo | HEAD read |
|---|---|
| trade-imports-plants-prototype | `2a34ca0` (27 Nov 2026, "sync upstream and port the design releases (#35)") |
| trade-imports-plants-frontend | `3ae5090` (Dependabot updates of 30 November) |
| trade-imports-animals-frontend | `c4f43d44` (cross-spawn allowlist, #530) |

"Verified" means I read the file or ran the command. "Inferred" means I
reasoned from what I read and did not run it.

## In short

- The prototype is **plants-frontend plus a thin layer of its own**: one
  `upstream` remote, one weekly `git merge upstream/main`, and an
  `overrides.json` (14 `deleted` globs, 44 `ours` globs, 24 `patched` files)
  that says which side wins per path. Everything else in the repo is
  plants-frontend's and merges normally.
- The app is already **multi-set**: one process mounts several sets under
  their own prefixes (`/high-risk-plants`, `/plants-working`, `/routing`,
  `/sample-journey`), with a chooser at `/` that lists whatever is mounted.
  This came from EUDPA-619, which landed the same set mechanism in
  animals-frontend (`live-animals` at `/live-animals`). So **"host an animals
  journey beside the plants one" is the shape the runtime was built for**.
- What is single-journey is everything around it: the sync (one remote, one
  URL, one `upstream/main`), "the real journey" (the literal
  `high-risk-plants` defined **6 separate times** as a constant and used
  as a literal in many more places), the hand-off (one real service,
  `trade-imports-plants-frontend`), CI smoke checks, the workspace's
  `repos.json` `upstream` field (a single string) and the `prototype` skill
  (697 mentions of "plants").
- **A second git parent cannot simply be merged in.** Git allows it (the
  prototype already has two root commits), but animals-frontend and
  plants-frontend are separate histories that both own the same
  526 paths, 274 of which differ, including the journey platform itself
  (`engine/`, `model/`, `bridge/`, `shared/`, `flow/`). Each weekly merge
  from the second parent would fight the first over those files. The workable
  shape is **one platform owner (plants-frontend, merged as today) plus a
  path-scoped import of animals' journey folders**, and even that needs the
  platform gap closed: `live-animals` imports at least 19 platform modules
  the prototype does not have and 31 it has in a different version.
- Separate finding: **the last sync (#35) was squash-merged**, so prototype
  `main` no longer has plants-frontend's history after `2466185` (7 Oct).
  101 plants-frontend commits are in the prototype's content but not its
  ancestry. The next weekly sync will re-merge them from that older base.

## 1. How the single-upstream prototype works today

### 1.1 The sync

`npm run sync:upstream` runs `node scripts/sync-upstream/sync.js`
(`package.json:69`). Weekly from `.github/workflows/sync-upstream.yml`
(`cron: '0 4 * * 1'`, Mondays 04:00 UTC, plus manual runs), with
`--push --summary "$RUNNER_TEMP/sync.md"`.

`scripts/sync-upstream/` is 1,490 lines across 11 files (5 modules, 6 tests).
What one run does (`sync.js:160-218`):

1. `ensureUpstreamRemote()` (`git.js:53-59`) adds remote `upstream` at the
   hard-coded `UPSTREAM_URL = 'https://github.com/DEFRA/trade-imports-plants-frontend.git'`
   (`git.js:9-10`) with push disabled.
2. `fetchUpstreamMain()` fetches `upstream main --no-tags` (`git.js:61-62`).
3. `upstreamAlreadyMerged()` checks `merge-base --is-ancestor upstream/main HEAD`
   (`git.js:66-73`); stops if so.
4. Branches `sync/upstream-<yyyy-mm-dd>` off `main` (`sync.js:54-57`,
   `git.js:75-78`).
5. `git merge --no-commit --no-ff upstream/main` (`git.js:98-108`).
6. `applyOverrideRules` (`sync.js:91-110`) walks `git status --porcelain`:
   `deleted` paths are removed, `ours` paths get our side back
   (`rules.js:110-119`: checkout HEAD, checkout --ours, or remove when
   upstream added it), everything else stays as merged. A path upstream adds
   under a prototype-owned service folder (`rules.js:60-72`,
   `src/server/app/services/<name>/**` listed in `ours`) is reported as
   `service-arrived` for a person to retire the prototype's copy.
7. Commits with `--no-verify` (`git.js:147`), then runs `npm ci`, `lint`,
   `npm test` and `test:fit` (`checks.js:74-85`).
8. With `--push`: pushes, opens a PR with `gh` against
   `GH_REPO=DEFRA/trade-imports-plants-prototype` (`git.js:12`, `38-44`),
   draft plus a `needs-person` label when anything conflicted or failed
   (`summary.js`).

### 1.2 overrides.json

`overrides.json` (171 lines) has three lists, classified by
`rules.js:50-58` (`deleted` wins over `ours`; anything else is "patched",
meaning merge normally):

- `deleted` (14): Sonar, Lighthouse, Dependabot, E2E and branch-publish
  workflows, `scripts/check-workspace-stack.js`.
- `ours` (44): the sync itself, prototype-sets, sets-index, prototype-seed,
  prototype-checks/-data/-support/-password, `scripts/designer/**`,
  `scripts/new-set/**`, `scripts/reports/**`, `docs/designers/**`,
  `handoffs/**`, the CI workflows, 4 prototype-owned services
  (`transporters`, `templates`, `ins-address-book`, `notification-search`),
  and per design release `src/server/app/sets/<id>/**` plus
  `src/server/app/routes-<id>.js` (today `plants-working` and `routing`,
  `overrides.json:57-60`).
- `patched` (24 entries, each with a `why`): the seams the prototype hooks
  into: `src/index.js` (loads `prototype-defaults.js`), `mode.js`
  (`isStubDataMode()`), the stub data barrels (records, address book,
  countries, ports), `config.js` (port 3103, cookie name, dead address-book
  link), `router.js` (mounts `prototype-sets` instead of redirecting `/`),
  `package.json`, `Dockerfile`, `README.md`, `NOTICE`, `eslint.config.js`,
  `playwright.config.js` and others.

The ownership answer designers see (`scripts/designer/lib/ownership.js`,
`designer:where`) is computed from the same `rules.js`, so it can never
disagree with what the sync does.

### 1.3 Sets, the registry and the chooser

- A set is `src/server/app/sets/<id>/set.js` exporting `SET_ID` and
  `SET_BASE = /<id>`, plus a gateway `src/server/app/routes-<id>.js` that
  configures every engine seam for that set id (`routes-plants-working.js:50-99`:
  obligations, fulfilment registry, journey flow, dispatch, records, session,
  entry guard) and ends with `assertSetConfigured`.
- The real journey is mounted by upstream code: `src/server/router.js:29-31`
  registers `serviceRoutes` (`src/server/app/routes.js:1` re-exports
  `routes-high-risk-plants.js`) at `HIGH_RISK_PLANTS_BASE`; then
  `router.js:35` registers `prototypeSets`.
- `src/server/prototype-sets/index.js:20-36` mounts the prototype's own sets
  by hand (sample-journey, plants-working, routing) and the chooser.
  `new:set` edits this file to add each new release (`scripts/new-set/register-set.js`).
- The chooser (`src/server/sets-index/`) reads mounted sets at request time
  from upstream's `mountedSetIds()` (`sets-index/index.js:18-19`), so no list
  to maintain. Row kind, tag and order come from
  `src/server/prototype-sets/releases.js:18-24` (`KINDS`: real, working,
  research, frozen, placeholder) and description from
  `prototype-sets/descriptions.js:9-18`.

### 1.4 Design releases

- `npm run new:set -- <id> [--from <set>] [--purpose working|frozen|research]`
  (`scripts/new-set/index.js:98-163`) copies a set folder and its gateway,
  renames every shape of the id (`transform.js:27-36`), regenerates every
  obligation UUID, mounts it, adds its two paths to `ours`, adds a chooser
  description and writes `sets/<id>/release.json` with `from`, `root`,
  `fromCommit` and `upstreamCommit` (`merge-base HEAD upstream/main`,
  `release-record.js:35-36`). A copy of the real journey drops test-only
  files by following imports from the gateway (`copy-set.js:52-66`).
- `npm run designer:release -- list|orders|changes|drift|freeze|carry|retire|remount`
  (`scripts/designer/release/cli.js`). `drift` reports pages the real team
  changed under `sets/high-risk-plants` since `fromCommit`
  (`release/drift.js:18`, `104-107`, `129`).
- `release.json` already carries `root` (both existing releases say
  `"root": "high-risk-plants"`). Both say `"upstreamCommit": null`,
  meaning the remote was not fetched where they were made.

### 1.5 Example data (prototype-seed)

- At `onPostStart`, `src/server/prototype-seed/` drives each set's real
  routes (including `submit`, `amend`, `cancel-amend` posts,
  `seed-set.js:123-147`) to make example notifications.
- Answers come from the set's own
  `sets/<id>/journeys/linear/flow/fixtures/happy-path.json`
  (`fixtures.js:41-50`). There are four in the prototype: high-risk-plants
  (two copies, one under `spec/fixtures`), plants-working and routing.
  **animals-frontend has the same file at the same path**
  (`src/server/app/sets/live-animals/journeys/linear/flow/fixtures/happy-path.json`).
- A set gets `scenarios/<set-id>.js` if it exists, otherwise the defaults
  (`scenarios/default.js`). The defaults name plants fixtures
  (`warePotatoes`, `plantsForPlanting`, `seedPotatoes`, `woodWithoutBark`,
  `default.js:15-53`) and plants page slugs (`commodities/details`,
  `destinations/select`), **but fall back to whichever fixtures the happy
  path has** (`default.js:113-130`). So an animals set would get the four
  default kinds of example without new code (inferred, not run).

### 1.6 Prototype-owned services and data overlays

- `ours` owns four service folders. A service upstream later adds with the
  same name is flagged `service-arrived` (§1.1). **animals-frontend already
  has `src/server/app/services/transporters/`**, which the prototype owns its
  own copy of (`overrides.json:48`).
- `src/server/prototype-data/` adds a set's extra parties, countries and
  ports on top of the stub rows, through the patched barrels
  (`overrides.json:89-100`).

### 1.7 CI, Dockerfile and image

- `check-pull-request.yml` (838 lines): unit tests, Docker build, a
  production boot check that curls `/high-risk-plants` and expects
  `href="/high-risk-plants"` on the chooser (`:133`, `:148`, `:157`, `:165`,
  `:199`, `:234`), a design-release canary that runs
  `new:set -- ci-canary --from high-risk-plants` then `designer:check`,
  walkthrough and service map (`:256-330`), FIT, walkthroughs, merged
  Playwright report published to GitHub Pages.
- `publish.yml:56`: `image-name: trade-imports-plants-prototype` (CDP).
- `Dockerfile`: generic apart from `ARG PORT=3103`.
- GitHub repo settings (`gh api`): public, merge commit, squash and rebase
  all allowed, Pages on.

### 1.8 Workspace side

- `repos.json:100-107`: the prototype has `"upstream": "trade-imports-plants-frontend"`
  (a single string), `dockerStack: null`, `workspaceBranchSync: false`.
- `tim/src/constants/repos.js:32-48` validates `upstream` as one non-empty
  string naming a roster repo; `rosterFrom` builds
  `upstreamRepos: { repo: upstream }` (`:68-73`); `upstreamOf` returns one
  name (`:130-131`).
- `tim/src/commands/workspace/setup.js:92-95` fixes the remote name
  (`upstream`) and its refspec (`+refs/heads/main:refs/remotes/upstream/main`);
  `ensureUpstreamRemote` (`:138`) configures that one remote.
- `tim/src/commands/prototype/setup.js:12`:
  `PROTOTYPE_REPO = 'trade-imports-plants-prototype'`; the designer note and
  the `--help` text say "the plants prototype" (`:77`, `:176`).
- `.claude/skills/prototype/`: SKILL.md plus 30-odd references, 6,237 lines
  of references; 697 lines mention "plants", 115 name `high-risk-plants`.
  `workflow/prepare-handoff.js:98-99` hard-codes
  `repos/trade-imports-plants-frontend` and `-backend` as the build target,
  and `openspec/specs/plants` as the spec (`:195`, `:493`).

## 2. Git history facts (verified)

- Root commits: prototype has two, `9c73759` (its own) and `98a136a`
  (plants-frontend's), so it is one history merged with
  `--allow-unrelated-histories`. animals-frontend's root is `6662254`:
  **unrelated to both**.
- 14 merges in the prototype have a second parent in plants-frontend, the
  last being `45a43b7` (7 Oct 2026, base `2466185`).
- `2a34ca0` (#35, 27 Nov), titled "sync upstream", has **one parent**
  (`95af6ad`). It was squash-merged. plants-frontend has 101 commits after
  `2466185`, which the prototype has as content but not as ancestry.
  Inferred effect: the next `sync:upstream` will find
  `upstreamAlreadyMerged()` false and three-way merge from base `2466185`,
  where both sides already changed the same lines. Where ours equals theirs
  that is clean. Where the prototype patched on top it conflicts again. **A
  sync PR must be merged with a merge commit, never squashed.** Nothing in
  the repo enforces that.

## 3. The platform is shared but not identical (verified)

The journey platform is the same design in both frontends (same folders,
same `set.js` shape, same `happy-path.json` location, same router shape:
animals' `router.js` is plants' without the prototype hook). But the two
copies have drifted:

| `src/server/app/` folder | plants files | differ in animals | only in animals |
|---|---|---|---|
| engine | 35 | 21 | 5 |
| model | 67 | 32 | 6 |
| bridge | 38 | 18 | 4 |
| shared | 23 | 16 | 0 |
| flow | 7 | 4 | 1 |
| lib | 12 | 8 | 4 |
| services | 90 | 56 | 25 |

Whole repos: plants-frontend tracks 844 files and animals-frontend 1,151,
with 526 paths in common, of which 252 are byte-identical and 274 differ.
`shared/set-context.js` differs by 63 lines and `engine/journey.js` by 75.
`flow/journey-flow.js`, `set-completeness.js` and `obligation-purity.js` are
identical.

What `live-animals` would need from the host: a naive static scan of its
non-test files (`sets/live-animals/**` and `routes-live-animals.js`,
following `../` imports out of the set) found 60 platform modules it
imports. **19 are missing from the prototype** and 31 differ:

- Missing: `services/cdp-uploader/*` (4), `document-uploads/*` (2),
  `document-types`, `certification-purposes`, `import-reason-purpose`,
  `transport-reference`, `transporters/stub/index.js`,
  `transporters/wire-types.js`, `services/reference-data/request.js`,
  `server/common/helpers/frontend-url.js`, `ins-address-book-urls.js`,
  `server/common/components/remove-action-button.js`,
  `server/common/constants/table-cells.js`,
  `server/common/visually-hidden-text.js`,
  `client/common/helpers/welsh-results-available.js`.
- Differ: `engine/{index,journey,store,persistence/session,test-support}.js`,
  `flow/{dispatch,navigation,section-status}.js`,
  `bridge/{applicability,collection-complete,obligation-source,status/index}.js`,
  `shared/{copy,copy.en,copy.cy,kit,render-macro}.js`, `services/{address-book,countries,ports,transporters}/index.js`,
  `server/common/services/mode.js`, and others.

The scan is a lower bound. 138 import specifiers did not resolve with
the naive approach, mostly imports inside the set.

## 4. Every hard-coded plants assumption

Effort: S is an hour or two, M a day or so, L several days. "N journeys"
means more than one real journey, each with its own upstream repo.

### 4.1 Sync and ownership

| Where | Assumption | For N journeys |
|---|---|---|
| `scripts/sync-upstream/git.js:9-12` | One `UPSTREAM_URL` (plants-frontend), one remote name `upstream`, one `PROTOTYPE_REPO` | A list of upstreams, each `{ name, url, remote }`. Remote per upstream (`upstream-plants`, `upstream-animals`). M |
| `git.js:61-73`, `:149-153` | Fetch, ancestry check and commit log all on `upstream/main` | Parameterise by remote. S |
| `git.js:98-108`, `sync.js:184` | One `git merge` of the whole upstream tree | Only the platform owner can be merged whole. A second journey must be imported by path (`git checkout upstream-animals/main -- <paths>` or `git read-tree --prefix`), not merged, because the two histories are unrelated and both own `src/**`. L (new mode) |
| `sync.js:54-57` | Branch `sync/upstream-<date>` | `sync/<upstream>-<date>`. S |
| `overrides.json` | One set of `deleted`/`ours`/`patched` against one upstream | Per upstream: which paths that upstream may write. For a path-imported journey, an allow-list (`sets/live-animals/**`, `routes-live-animals.js`, its own services) rather than a deny-list. M |
| `rules.js:60-72` | `service-arrived` assumes one real service can bring a service folder | Name which upstream brought it. Today the prototype's `transporters` would collide with animals'. S |
| `summary.js:32-35` | "the real plants service now has..." | Name the upstream. S |
| `checks.js:65-66` | One boot check over all sets (`test:fit`) | Fine as is; add the animals set's FIT specs to the suite or they are not run. S |
| `scripts/designer/lib/ownership.js:9` | "real-service: everything else. It belongs to plants-frontend" | Split real-service by upstream (platform, plants journey, animals journey). M |
| `.github/workflows/sync-upstream.yml` | One job, "Sync from trade-imports-plants-frontend" | A matrix over upstreams, or sequential steps. S |
| Squash-merge of sync PRs (§2) | Nothing stops a squash | Turn off squash for this repo, or have the sync use a merge commit the PR keeps. S |

### 4.2 "The real journey" constant

Defined six times, independently:

| Where | Name |
|---|---|
| `src/server/prototype-sets/releases.js:9` | `REAL_JOURNEY = 'high-risk-plants'` |
| `src/server/prototype-checks/sets-on-disk.js:16` | `REAL_JOURNEY_SET` |
| `scripts/designer/lib/sets.js:15` | `REAL_JOURNEY_SET` |
| `scripts/designer/check/tiers.js:14` | `REAL_JOURNEY_SET` |
| `scripts/designer/handoff/build.js:75` | `REAL_JOURNEY` |
| `scripts/designer/handoff/flow.js:12` | `REAL_JOURNEY` |

Plus literals: `scripts/designer/release/carry.js:248`,
`scripts/designer/research/research-mode.js:21-22`,
`scripts/designer/handoff/story.js:150`, `fit/designer-sets.fit.spec.js:46`,
`src/server/prototype-support/wrap.js:99`.

How each is used: `kindOf` (`releases.js:64-75`) and `releaseInfo`
(`lib/sets.js:63`) give the one real set kind `real`; `refuseNonRelease`
(`release/sets.js:52-56`) and `carry` refuse to touch it; `remount.js:38`
fixes it; `drift.js:18`, `:104-107` compares a release with it;
`check/steps.js:251`, `:321`, `:456` skip or run its upstream tests by name
(`test:high-risk-plants`); `walkthrough/plan.js:29`, `:52`, `:240` and
`reports/demo/model.js:32`, `:160-218`, `reports/service-map/graph.js:68`
title it "The real journey" or "How the service works today" and sort it
first.

**For N journeys:** replace the six constants with one registry, say
`src/server/prototype-sets/real-journeys.js` exporting
`[{ setId: 'high-risk-plants', upstream: 'plants', title: 'High-risk plants' }, { setId: 'live-animals', upstream: 'animals', ... }]`
and `isRealJourney(id)`. Every `=== REAL_JOURNEY` becomes `isRealJourney`.
Every "the real journey" becomes the release's own `root`, which
`release.json` already records. Titles become per-journey ("How live animals
works today"). M, mostly mechanical, about 25 call sites plus their tests.

### 4.3 Sets, chooser and router

| Where | Assumption | For N journeys |
|---|---|---|
| `src/server/router.js:10-12`, `:29-31` (patched) | The real journey is upstream's `serviceRoutes`, mounted at `HIGH_RISK_PLANTS_BASE` | Mount a second real journey from `prototype-sets/index.js` (ours), like the releases, so `router.js` is unchanged. S |
| `src/server/app/routes.js:1` (upstream) | `serviceRoutes` means plants | Leave it. Animals' gateway comes in as `routes-live-animals.js`. S |
| `prototype-sets/index.js:20-36` | Mounts by hand | One more `server.register(liveAnimals, { routes: { prefix: '/live-animals' } })`. Set ids do not collide (`live-animals` vs `high-risk-plants`). S |
| `prototype-sets/releases.js:18-24` | One `real` kind, "Real journey, updates weekly" | Tag per journey, or group the chooser by journey. S |
| `prototype-sets/descriptions.js:9-18` | Plants descriptions only | Add rows. S |
| `fit/sets-chooser.fit.spec.js:122` | Expects a heading "High risk plants" | Expect every real journey. S |
| `eslint.config.js:10`, `:94` (patched) | `SET_NAMES` from the sets folder feeds `no-set-vocabulary` | Picks up `live-animals` automatically. It may then flag the word "animals" in platform code (inferred). S |

### 4.4 Design releases (`new:set`, `designer:release`)

| Where | Assumption | For N journeys |
|---|---|---|
| `scripts/new-set/cli.js:1` | Default template `sample-journey` | Unchanged. `--from live-animals` would work once that set is mounted. S |
| `new-set/index.js:33`, `:52`, `:57` | Example ids `plants-dr2`, `plants-<id>` | Wording. S |
| `new-set/index.js:186-191` | `http://localhost:3103/<id>` | Fine. One port for the whole host. |
| `new-set/release-record.js:35-36` | `upstreamCommit` = `merge-base HEAD upstream/main` | Record the commit of the upstream that owns `root`. S |
| `new-set/copy-set.js:52-66` | Trims tests by following imports from `routes-<id>.js` | Generic. Works for an animals release. |
| `release/drift.js:18`, `:104-107`, `:129` | Drift is measured against `sets/high-risk-plants` | Measure against `sets/<record.root>`, and the commit range of that root's upstream. M |
| `release/sets.js:20`, `:52-56` | "owned by the plants-frontend team" | Name the owning team per root. S |
| `release/carry.js:248` | Refuses only `high-risk-plants` | `isRealJourney`. S |
| `release/remount.js:38` | `FIXED_SETS = {REAL_JOURNEY, PLACEHOLDER}` | Add every real journey. S |

### 4.5 Example data

| Where | Assumption | For N journeys |
|---|---|---|
| `prototype-seed/scenarios/high-risk-plants.js` | Plants-only scenario file | Add `scenarios/live-animals.js` if the defaults are not enough. S |
| `prototype-seed/scenarios/default.js:15-53` | Plants fixture names and page slugs | Already falls back to whatever the happy path has (`:113-130`). None needed. |
| `prototype-seed/seed-high-risk-plants.js` | Kept for tests | None. |
| `prototype-seed/seed-set.js` | Drives `submit`, `amend`, `cancel-amend` | Same platform routes in animals (inferred from the shared platform; the routes would need the animals engine version). |
| `cli/commands.js:43`, `:393` | Example `high-risk-plants` in usage | Wording. S |

### 4.6 Designer scripts (`scripts/designer/**`, 193 files)

224 lines name `high-risk-plants` and 82 name `plants-frontend`, tests
included. The ones that change behaviour:

| Where | Assumption | For N journeys |
|---|---|---|
| `scripts/designer/prototype.json` | One `realService` (`plants-frontend`), one hand-off route | `realServices: { plants: {...}, animals: {...} }`, chosen by the release's `root`. M |
| `handoff/build.js:75-80`, `:165-178`, `:328`, `:469`, `:542`, `:644-654`, `:785-835`, `:962` | Hand-off diffs against `high-risk-plants`, checks the patch against `upstream/main` and a sibling `../trade-imports-plants-frontend` | Parameterise by the release's root and its upstream. L (the biggest piece, about 1,000 lines) |
| `handoff/brief.js:39-42`, `:90-120`, `:255-259`, `:611-684`, `:863`, `:1064-1078` | Brief text and build steps name plants-frontend, `openspec/specs/plants`, the plants recipe folder, `test:high-risk-plants` | Per-journey template values. M |
| `handoff/story.js:150-172`, `:277` | Recipes live in `sets/high-risk-plants/docs/`; ladder runs `test:high-risk-plants` | animals-frontend has the same recipe docs at `sets/live-animals/docs/` (verified: `add-a-page.md`, `journey-flow-and-gates.md`, `page-design.md`). Parameterise. S |
| `handoff/flow.js:12`, `:393-397` | Compares with the real journey | By root. S |
| `handoff/contract.js:4-67` | A prototype service travels to plants-frontend as proposed | By root. S |
| `service/cli.js:138-222` | Checks `upstream/main` for a service of the same name | Check every upstream. S |
| `check/steps.js:251-254`, `:321-322`, `:456`; `check/tiers.js:14`, `:63` | Real-journey checks run `test:high-risk-plants` | A `test:<set>` script per real journey, or one `vitest run src/server/app/sets/<id>`. S |
| `check/release-assets.js:59` | Scans `sets/high-risk-plants` templates for real class names | Scan every real journey. S |
| `check/translate.js:203`, `:283` | Advice names `routes-high-risk-plants.js` | Wording. S |
| `preflight/checks.js:13-15`, `:256-278` | One `upstream` remote, "the real service (plants-frontend)" | One check per upstream. S |
| `research/research-mode.js:21-22` | Refuses research mode on `high-risk-plants` | `isRealJourney`. S |
| `walkthrough/plan.js:29-53`, `:240-243`; `walkthrough/run.js:110` | One real journey, walked by default | All real journeys, or the one the release roots in. S |
| `service-map/cli.js:70` | Defaults to `REAL_JOURNEY_SET` | By root. S |
| `research/sheet.js:20`, `handoff/brief.js:39`, `show/server.js:16`, `show/run.js:61`, `preflight/checks.js:13` | Port 3103 | Fine. One host, one port. |
| `words/find.js:184`, `:202`, `:363`; `words/fixture-tree.js:9`, `:157` | Welsh pinning reads the real journey only | Every real journey. S |
| `eslint-rules/post-handler-validates.js:6` | Exempts `high-risk-plants` | Exempt every real journey (it is upstream's code). S |
| `eslint-rules/service-barrel-imports.js:3-24` | Services travel to plants-frontend | Wording only. S |

### 4.7 Reports

`scripts/reports/demo/model.js:16`, `:32`, `:160-218` and
`reports/service-map/graph.js:18-21`, `:68-69`: one "How the service
works today" entry. Make it one per real journey. S.

### 4.8 Package, Docker and CI

| Where | Assumption | For N journeys |
|---|---|---|
| `package.json:2`, `:4` (patched) | Name `trade-imports-plants-prototype`, description "high-risk plants" | Wording. Keep the repo name (renaming touches CDP, Pages and remotes). S |
| `package.json:41-42` | `test:high-risk-plants`, `capture:high-risk-plants` (upstream's) | Add `test:live-animals` in the prototype block. S |
| `package.json:38` | `depcruise:graph` writes `high-risk-plants-arch.svg` | Upstream's. Leave it. |
| `Dockerfile:2` | Port 3103 | Fine. |
| `check-pull-request.yml:133-234` | Boot check curls `/high-risk-plants` and its example | Loop over real journeys. S |
| `check-pull-request.yml:279` | Canary `--from high-risk-plants` | A second canary from `live-animals`. S |
| `publish.yml:56` | Image `trade-imports-plants-prototype` | Fine. One host image. |
| `src/config/config.js:211`, `:268`, `:301`, `:357` (patched) | Defra ID service id, cookie `plants-prototype-sid`, Redis prefix and metrics namespace name plants | Cosmetic in stub mode. S |
| `serviceName` (`config.js:66-69`, `'Plants'`) | Used only as nunjucks context; the layout uses `sharedCopy.layout.serviceName`, "Import notification service" | Header and title are already journey-neutral. None. |

### 4.9 Workspace (`repos.json`, `tim`, skill)

| Where | Assumption | For N journeys |
|---|---|---|
| `repos.json:106` | `"upstream": "trade-imports-plants-frontend"` (one string) | `"upstreams": [{ "repo": "trade-imports-plants-frontend", "remote": "upstream" }, { "repo": "trade-imports-animals-frontend", "remote": "upstream-animals" }]`, keeping `upstream` working. S |
| `tim/src/constants/repos.js:32-48`, `:68-73`, `:130-131` | Validates and returns one upstream | Accept a string or a list; `upstreamsOf` returns a list. S, with tests |
| `tim/src/commands/workspace/setup.js:92-95`, `:138-175` | One remote named `upstream`, refspec to `refs/remotes/upstream/main` | Loop; refspec per remote name. S |
| `tim/src/commands/prototype/setup.js:12`, `:77`, `:176` | `PROTOTYPE_REPO = 'trade-imports-plants-prototype'`, "the plants prototype" | Wording only, if the repo keeps its name. S |
| `.claude/skills/prototype/SKILL.md:3`, `:9` and references | "the high-risk plants prototype"; 697 "plants" lines, 115 `high-risk-plants` | Most say "the real journey" and would read "the real journey your release came from". Wording sweep. M |
| `.claude/skills/prototype/workflow/prepare-handoff.js:98-99`, `:195`, `:227-230`, `:299-353`, `:410-416`, `:493`, `:518`, `:553` | Builds hand-offs in plants-frontend and plants-backend against `openspec/specs/plants`, profile `high-risk-plants-frontend` | Choose repos, spec prefix and `frontend-change` target profile by the release's root. animals-frontend already has a `frontend-change` profile (the skill says it serves `trade-imports-animals-frontend`). M |
| `CLAUDE.md` rule 2 exemption and repo map | "the plants prototype's own `design/<set>-<slug>` branches" | Wording. S |

## 5. What generalising takes, by approach

### A. A true second git parent (merge animals-frontend like plants)

What it would take: `git merge --allow-unrelated-histories upstream-animals/main`.
**Not workable as a weekly sync.**

- 526 common paths would add/add-conflict on the first merge, 274 of them
  with different content, including the whole platform.
- After that, every week, both parents would change the same platform files
  differently, and the prototype can only hold one version. One upstream has
  to lose every platform path, which turns the second parent into a
  path-scoped import anyway, with git merge noise on top.
- `overrides.json` has no way to say "this path belongs to the animals
  upstream and not the plants one".

### B. Path-scoped import of the second journey (recommended shape for N)

Plants-frontend stays the platform owner, merged as today. Each extra
journey has an allow-list of paths it owns, copied from its upstream's
`main` by a second sync step:

- `src/server/app/sets/live-animals/**`
- `src/server/app/routes-live-animals.js`
- the services only it has (`cdp-uploader`, `document-uploads`,
  `document-types`, `certification-purposes`, `import-reason-purpose`,
  `transport-reference`), plus whichever `server/common` helpers it needs
- its assets, if any

The step does `git checkout upstream-animals/main -- <allow-list>`, then
records the commit in a file such as `upstreams.lock.json`, then runs the same
checks. Those paths go in a new `overrides.json` list, say
`imported: { animals: [...] }`, so the plants sync never touches them and
`designer:where` can say "belongs to the animals team".

**Blocker:** the animals set expects the animals platform. §3 lists 19
missing modules and 31 differing ones. Ways round it, cheapest first:

1. Import the 19 missing modules as animals-owned too (most are
   animals-only services). Then find out whether the 31 differing
   platform files break `live-animals` at boot or at runtime. **Not tested
   here.** It needs a throwaway copy and `npm run dev`. That is the canary
   (CLAUDE.md rule 7) before choosing this.
2. Converge the platform: backport animals' platform changes into
   plants-frontend (it already took "Align plants with ins and animals" in
   #69, merged into the prototype as `f4c4abd`), so the platform is one
   version. That is real-repo work and slower, but it is the long-term fix
   whichever approach is chosen.
3. Extract the platform into a shared package both frontends depend on.
   The cleanest, and the largest.

### C. Tactical: an animals design release with no animals upstream

Make `animals-<slug>` as a hand-made set in the prototype (from
`sample-journey`, or by copying `live-animals` once by hand), owned
entirely by the prototype (`ours`), with no weekly sync from
animals-frontend. Everything in §4.2-4.9 can stay as it is. The chooser
lists it as a working release. Costs:

- the same platform gap as B, paid once by hand, not every week
- no drift report, and no hand-off to animals-frontend (the hand-off
  tooling targets plants-frontend only)
- example data works if the copied set keeps its `happy-path.json`
- `designer:check`'s real-journey checks do not apply; the release checks do

This is the quickest way to put an animals journey in front of research,
because it is an ordinary design release. B is where it goes after
research, once the platform gap is known.

## 6. Verified versus inferred

Verified by reading files or running commands: every file:line above, the
`overrides.json` counts, the sync's steps, root commits, the 14 upstream
merges, `2a34ca0` having one parent, the 101-commit gap, the
platform-divergence counts, the 19 missing and 31 differing modules (naive
scan), repo merge settings, animals' `happy-path.json` and recipe docs.

Inferred, not run: that the next sync re-conflicts because of the squash;
that default example data would work for an animals set; that
`no-set-vocabulary` would flag "animals"; whether `live-animals` boots on
the prototype's platform. Nothing was installed, built or started.
