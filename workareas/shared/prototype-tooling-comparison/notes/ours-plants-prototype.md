# Our engineering-aligned prototype: trade-imports-plants-prototype

Notes written 10 December 2026, from the code on `origin/main` (`96c3747`, PR #41, 6 December 2026), the local branches in `repos/trade-imports-plants-prototype`, GitHub and the CDP deployment record.

All paths are in `trade-imports-plants-prototype` unless they start with another repo name or `workspace:`.

## Summary

- It is a full copy of the real plants frontend (`trade-imports-plants-frontend`), running on stubs, with a large designer tool layer bolted on.
- A designer's "design release" is a copied folder of real Hapi/Nunjucks/JavaScript journey code, not a set of HTML pages.
- The designer is not meant to edit it by hand. They talk to Claude Code at the workspace root, and the `prototype` skill drives about 17 `designer:*` scripts.
- The designer suite is merged to `main` (PR #15, 28 September 2026). It is not a branch any more. The handover in `workspace:workareas/shared/designer-prototyping/README.md` is out of date on this.
- It is deployed by CDP's auto deployment to dev (31 deployments since 28 September), test and ext-test, and it publishes a demo page and Playwright report to GitHub Pages. `PROTOTYPE.md` still says "It is not deployed yet".
- Real designer use is thin: one person, five commits on `main`, written 13 October to 2 November 2026 and pushed from 27 October. The same person kept working in the old Heroku prototype before, during and after, and used it for user research on 9 November.
- Everything else (8 trials in 3 rounds, 4 refinement trials, 4 workspace trials) was agents playing designers.
- It is heavy: 1,613 files against the real frontend's 847, and 36,905 lines of designer scripts and their tests. A weekly sync from the real service broke both design releases once, and took an engineering pull request to fix: 568 files in all, of which about 114 were the port (87 release files, 27 prototype-owned) and the rest the upstream merge.

## Status at a glance

### Where things are

| Thing | State | Evidence |
|---|---|---|
| Designer suite (`scripts/designer/`, docs, rules, services) | Merged to `main` | PR #15 "designer prototyping suite, worked from the workspace", merged 28 September 2026 |
| Walkthroughs and stakeholder demo page | Merged | PR #17, 29 September |
| Branches made optional, report at Pages root | Merged | PR #16, 29 September |
| Shared password | Merged | PR #18, 29 September |
| Service map per release | Merged | PR #19, 29 September |
| Designer README wording | Merged | PR #20, 1 October |
| Release patterns (own Sass and scripts, mandates) | Merged | PR #24, 27 October |
| First real designer change (filter playground) | Merged | PR #25, 27 October |
| Sync upstream and port both releases | Merged (squashed) | PR #35, 27 November (+27,775 / −16,135, 568 files) |
| Weekly sync of 30 November | Closed, 66 conflicts after the squash | PR #36 |
| Sync again with the merge base repaired, refuse after a squashed sync | Merged | PR #38, 3 December |
| Weekly sync of 7 December | Open as a draft, labelled `needs-person`. The sync script's own unit-test run failed. CI has not run: the run waits for approval (`action_required`) | PR #42 |
| Skip walkthrough videos on push, keep deployed address private | Open since 28 October | PR #26, branch `chore/NO_JIRA-designer-push-without-video` |

### Branches

`git -C repos/trade-imports-plants-prototype branch -a` for local branches, and `git ls-remote --heads origin` for what is really on GitHub. The local `remotes/origin/*` list is stale: it still shows branches GitHub has deleted. Counts are `git rev-list --count` against `origin/main`.

| Branch | Where it is | Ahead / behind `origin/main` | What it is |
|---|---|---|---|
| `main` (local checkout) | Local | 0 / 118 | The checkout is 118 commits behind. Read `origin/main`, not the working tree |
| `feat/NO_JIRA-designer-prototyping` | Local only (deleted on GitHub) | 0 / 199 | Fully merged (PR #15). Safe to delete |
| `feat/NO_JIRA-optional-branches`, `-prototype-password`, `-service-map`, `-stakeholder-walkthroughs`, `-designer-readme`, `-plants-prototype-setup` | Local only (deleted on GitHub) | 0 ahead | All merged |
| `chore/NO_JIRA-release-assets` | Local only (deleted on GitHub) | 8 / 133 | Merged as PR #24 (squashed), so the branch looks ahead. Safe to delete |
| `chore/NO_JIRA-designer-push-without-video` | GitHub only | 2 / 128 | PR #26, open, by the one real designer |
| `sync/upstream-2026-10-05` to `-11-23` | GitHub only | various | 8 old weekly sync branches, never deleted. `-11-30` (PR #36) has been deleted |
| `sync/upstream-2026-12-07` | GitHub only | 50 upstream commits | The open sync, PR #42 |
| `design/plants-working-arrival-date-hint` | Local only | 5 / 206 | Agent workspace trial, 28 September. Holds a hand-off story commit |
| `design/plants-working-consignment-addresses-t1r2` | Local only | 3 / 213 | Agent trial T1 round 2 |
| `design/plants-dashboard-content` | Local only | 2 / 119 | Made under Sam's git identity on 26 November from `plants-working` |
| `design/plants-retro` | Local only | 1 / 119 | Made under Sam's git identity on 26 November from `high-risk-plants` |
| 26 trial branches (`feat/NO_JIRA-designer-prototyping-*trial*`: 18 trial, 4 refine-trial, 4 ws-trial) | Local only | 0 to 7 ahead | Agent trial evidence. Never pushed. Not for merging |

No `design/*` branch exists on GitHub (`git ls-remote --heads origin` lists none). Every one is local to this machine.

## What it is

- `AGENTS.md`, "What this repo is": "A copy of the real plants frontend ... with real GOV.UK components and the real journey engine. ... work on one page and the next page is already there, because it is the real one."
- It runs with no backend. Every service is stubbed (`src/server/common/services/mode.js`, `isStubDataMode()`).
- It holds several **sets** under `src/server/app/sets/<id>/`, each mounted at `/<id>`:

| Set | What it is | Owner |
|---|---|---|
| `high-risk-plants` | The real journey, 294 files, kept in step by the weekly sync | Real service |
| `sample-journey` | A placeholder that proves more than one journey can be served | Prototype |
| `plants-working` | "Working release", made 13 October from `high-risk-plants` (163 files). Holds the Figma dashboard and the filter playground | Designer |
| `routing` | "Experiment: tell us what you are importing and get routed to the right service" | Designer |

- A chooser at `/` lists every set with a tag (real journey, working, research, frozen, placeholder), the date it was made, and links to its examples (`src/server/sets-index/controller.js`, `src/server/app/sets-index/template.njk`).

## How it relates to the real plants frontend

### The upstream remote

- `upstream` is `trade-imports-plants-frontend`, fetch only, push `DISABLED` (`git remote -v`).
- `tim prototype setup` and `tim workspace setup` add it (`workspace:docs/repos/trade-imports-plants-prototype.md`, "Integrations").
- `repos.json` sets `workspaceBranchSync: false`, so `tim workspace branch|reset|update` leave this repo alone.

### `overrides.json`: three lists

`overrides.json` decides what happens to every file when the real service is merged in.

| List | Meaning | Examples |
|---|---|---|
| `deleted` (14 globs) | Upstream file always removed | Sonar files, `.mcp.json`, upstream's e2e, Lighthouse and branch-publish workflows, `.github/dependabot.yml` |
| `ours` (44 globs) | Prototype's own file. Our side always wins | `scripts/designer/**`, `docs/designers/**`, `src/server/prototype-*/**`, every design release folder and its `routes-<set>.js`, the 4 prototype-owned service folders, `PROTOTYPE.md`, `AGENTS.md`, `CLAUDE.md`, `.claude/rules/**`, this repo's own workflows |
| `patched` (26 files, each with a `why`) | Upstream file carrying a small prototype change. Merges normally, may conflict | `src/config/config.js` (port 3103, dead address book link), `src/server/common/services/mode.js` (stub data in production), `src/server/router.js` (chooser and password), the 3 data seams, `package.json` (the `designer:*` block, `webpack.prototype.config.js`), `eslint.config.js` (3 extra house rules) |

Everything not listed belongs to the real service and merges normally.

### The weekly sync

- `.github/workflows/sync-upstream.yml` runs every Monday at 04:00 (cron `0 4 * * 1`).
- It runs `npm run sync:upstream -- --push` (`scripts/sync-upstream/sync.js`):
  1. fetch `upstream/main` and merge it onto `sync/upstream-<date>`
  2. apply the three lists (`scripts/sync-upstream/rules.js`, `applyOverrideRules` in `sync.js`)
  3. run the CI checks (`scripts/sync-upstream/checks.js`)
  4. open a pull request with a summary of commits, rules applied, conflicts and checks (`scripts/sync-upstream/summary.js`)
- A person merges every sync pull request. None merges itself.
- Merges must be merge commits. A squash merge of PR #35 on 27 November dropped the upstream parent, so the next sync (PR #36) conflicted in 66 files and was closed. Squash and rebase merging were turned off on 3 December (`workspace:docs/repos/trade-imports-plants-prototype.md`, "Merging a sync pull request"). `scripts/sync-upstream/stale-base.js` now refuses to sync over a squashed sync.
- Today `origin/main` is 52 upstream commits behind (`git rev-list --count origin/main..upstream/main`). The 7 December sync (PR #42, 50 of those commits) merged with no conflicts, but the sync script's own unit-test run failed. Its summary shows only log lines from `src/server/sets-index/examples-controller.test.js`, not which test failed. It is a draft labelled `needs-person`.
- CI has not run on PR #42: its "Check Pull Request" run is `action_required`, waiting for someone to approve it (`gh run list --branch sync/upstream-2026-12-07`). The sync workflow opens the pull request as `github-actions` with `GITHUB_TOKEN` (`.github/workflows/sync-upstream.yml`). CI did run on the one sync pull request before it (PR #36).
- The weekly sync only began opening pull requests on 26 November (PR #34). Before that, sync branches `-10-05` to `-11-23` were pushed with no pull request. Each is still 1 merge commit ahead of `origin/main`, so none was merged. That is why PR #35 had to take about 95 upstream commits at once.

### Design releases are snapshots, the platform is not

- A release copies the real journey's folder on the day it is made (`docs/designers/design-releases.md`, "A release is a snapshot").
- The shared platform under it (`src/server/app/{engine,model,bridge,flow,shared,lib,services}`) is not copied. The weekly sync keeps changing it.
- So a sync can break a release. It did: PR #35 says "The sync left 27 tests red and the releases unable to boot, because they used APIs upstream had removed". The fix added `src/server/prototype-support/release-journey.js` to keep removed engine behaviour alive for releases.
- `designer:release drift <release>` and the "Real journey changed since" column in `designer:release list` show how far a release is behind (`scripts/designer/release/drift.js`).
- To catch up, a designer starts a fresh release and has Claude replay their saved commits into it (`designer:release carry`, `scripts/designer/release/carry.js`).

## Anatomy of a page

What a designer is changing, using the `origin` page in `plants-working` as the example. Paths are under `src/server/app/sets/plants-working/journeys/linear/`.

| File | What it holds | Lines |
|---|---|---|
| `features/origin/page.js` | Page id and slug | 1 |
| `features/origin/controller.js` | GET and POST handlers, validation, save, redirect to next page, back link | 193 |
| `features/origin/template.njk` | Nunjucks view extending `shared/layout.njk`, with GOV.UK macros | 34 |
| `features/origin/copy/copy.en.js` and `copy.cy.js` | Every word on the page, as JavaScript objects, English and Welsh | 37 and 36 |
| `features/origin/evaluation.js` | Binds the page's field to an obligation | 9 |
| `../../obligations/sections/origin.js` | The field's id (a UUID), name and status (`mandatory`) | 14 |
| `flow/flow.js` | Page order, as sections of pages with gates | 66 |
| `flow/fixtures/happy-path.json` | The answers an example walks through | — |

`origin` is a heavier page than most: the 18 controllers in this release run from 61 lines (`confirmation`) to 269 (`commodities/details`), with half under about 130.

The controller imports from 6 levels up (`../../../../../../shared/kit.js`, `lib/validate`, `services/countries`). A designer cannot read or change a page without meeting JavaScript, imports, obligations and UUIDs.

The real service's own recipe for adding a page, `src/server/app/sets/high-risk-plants/docs/add-a-page.md`, is 526 lines in 10 steps (identity, model and binding, controller, copy and view, routes, flow and task row, check answers, client script, tests, checks).

## How a designer changes things

The intended way is always "say what you want to Claude Code at the workspace root". The `prototype` skill routes it to a reference, and the reference runs scripts.

### Words

- Words live in `copy.en.js` and `copy.cy.js` beside each page, plus section captions in `flow/section-captions/copy/`.
- `designer:words -- find "<words>" --set <id>` finds every home of a phrase, including captions, task list groups and check your answers (`scripts/designer/words/find.js`, 374 lines).
- `designer:words -- page <page>` lists every word on one page.
- Rules (`.claude/rules/copy.md`): change English and Welsh in the same edit, same keys and shape, `'[Welsh needed] <English>'` when there is no Welsh, curly apostrophes, never rename keys during a wording change.
- `src/server/app/shared/copy.en.js` is shared and owned by the real service. A designer cannot change it in a release. They log a design gap.
- Checks: `src/server/prototype-checks/copy-shape.js` (English and Welsh match), `copy-usage.js` (every key is used), `gds-wording.js` (GDS style hints).
- Welsh is never shown in the prototype ("Welsh is never shown", `PROTOTYPE.md`).

### Look and layout

- Templates are Nunjucks with GOV.UK Frontend macros (`.claude/rules/templates.md`).
- The ladder: GOV.UK Frontend first, then MoJ Frontend, then a "release pattern".
- A release pattern is the release's own Sass and scripts in `src/server/app/sets/<id>/assets/`, with `app-<id>-` classes. `webpack.prototype.config.js` adds a `release-<id>` bundle per release (`scripts/release-assets/with-release-assets.js`).
- A pattern needs a **mandate**: the designer's own words recorded by `designer:mandate -- record` into `mandates.md` (`scripts/designer/mandate/record.js`). Each pattern is written up in `patterns.md`. Without a mandate the agent builds the nearest GOV.UK option and logs a row in `design-gaps.md`.
- No inline styles or scripts work, because the real service's content security policy applies.
- Only the MoJ date picker is styled and running. Other MoJ components render as plain HTML until a release switches them on (`workspace:.claude/skills/prototype/SKILL.md`, rule 4).
- Real example: `plants-working` has 4 release Sass files (`assets/_card.scss`, `_filters.scss`, `_search.scss`, `_summary.scss`) and 2 mandates from 27 October and 2 November (`mandates.md`). Its `design-gaps.md` lists 9 rows from a Figma frame.

### Pages and flow

- Page order is `sections` in `journeys/linear/flow/flow.js`. Each section has pages and an optional `gate` function.
- Which page shows depends on obligations and their scope (`obligations/sections/*.js`), not on `if` statements in routes.
- Designer recipes: `docs/designers/recipes/` (add a branch, move a page, guidance page, task list, check answers, confirmation variant, validation rules).
- The skill reference `workspace:.claude/skills/prototype/references/change-the-journey.md` (344 lines) runs a recipe in 8 steps: find the release, pick a recipe, check what is already true, read, check ownership, check the starting point, change, check and show.
- `designer:release orders <release> <page>` shows the four orders a page sits in (flow, opening run, task list, check your answers) (`scripts/designer/release/orders.js`).
- No tests are copied into a release, and none may be added (`.claude/rules/designer-sets.md`, rule 7).

### Example data

- Examples are made by **replaying the real pages**: a list of answers posted to the set's own routes (`src/server/prototype-seed/seed-set.js`). A record is never written by hand (`.claude/rules/prototype-seed.md`, rule 1).
- Every set gets 4 or 5 default examples: draft just started, draft part way, submitted, submitted then amended, and late (`src/server/prototype-seed/scenarios/default.js`).
- An example has a `label`, a stable `slug`, a `fixture`, a `through` page, and can be `featured` with a `headline` and `story` for the demo page.
- Stable links: `/examples/<set-id>/<slug>` follows the example to its current reference after a reset (`src/server/sets-index/examples-controller.js`).
- Extra parties, ports and countries go in JSON under `src/server/prototype-data/` (`_all/` or `<set-id>/`), wrapped into the stub services by one-line seams.
- `designer:examples -- check <set-id>` proves the examples still reach the end (`src/server/prototype-seed/cli/commands.js`).

### Things the real service does not have yet

- A **prototype-owned service** lives in `src/server/app/services/<name>/`, in the real shape: `index.js` picks `stub.js` or `client.js`, plus `contract.json` (owner, operations, open questions) and a test.
- `designer:service -- new <name> --owner <backend> --describe "<text>"` scaffolds one from templates in `scripts/designer/service/templates/` and adds it to `ours` (`scripts/designer/service/cli.js`, 379 lines).
- Today there are 4: `transporters`, `templates`, `ins-address-book`, `notification-search`.
- Stub plumbing: `src/server/prototype-support/` (fake store, persistence, derived dashboard columns, search page).

## The `designer:*` commands

All are `npm run <script>` in the prototype, defined in `package.json`. The designer never types them: Claude runs them.

| Command | What it does | Code |
|---|---|---|
| `designer:preflight` | Checks Node, packages, browser, port 3103, git identity, upstream remote, `gh`. `--share` checks push rights. `--wait` waits for the server | `scripts/designer/preflight/` |
| `designer:where -- <paths>` | Says whose file each path is: yours, real service, shared on purpose, frozen, removed by sync. Always exits 0 | `scripts/designer/where/cli.js`, `lib/ownership.js` |
| `new:set -- <id> --from <set>` | Makes a design release: copies the set folder and gateway, renames the set id, replaces every obligation UUID, writes `release.json`, adds it to `ours`, registers it | `scripts/new-set/` |
| `designer:release` | `list`, `orders`, `changes`, `drift`, `freeze`, `carry`, `retire`, `remount` | `scripts/designer/release/` |
| `designer:words` | `find` a phrase, or list a `page`'s words | `scripts/designer/words/` |
| `designer:examples` | List, check and open example data | `src/server/prototype-seed/cli/` |
| `designer:check -- --set <id>` | `--quick` (tidy, ownership, English and Welsh, templates, prototype checks), `--full` (plus format, lint, `npm test`, as the pre-commit hook), `--walk` (plus browser journeys). Plain pass or fail table, each failure explained | `scripts/designer/check/` |
| `designer:show -- --set <id>` | Screenshot gallery: before and after, error states, phone width, Figma side by side, axe accessibility results, video | `scripts/designer/show/` (24 files) |
| `designer:save -- -m "<msg>"` | Commits what is staged, runs the hooks, hides their output in `.cache/designer/commit.log`. Refuses `--no-verify`, `--amend`, `-a` | `scripts/designer/save/cli.js` |
| `designer:format` | Prettier, printing only changed files | `scripts/designer/format/cli.js` |
| `designer:fresh` | `npm run dev` with `PROTOTYPE_PERSIST=false`, so every restart starts from the examples | `scripts/designer/fresh/cli.js` |
| `designer:research` | `on` (one commit relaxing save rules, logged in `research-mode.md`), `off` (`git revert` of it), `status`, `sheet` (an HTML sheet with one link per task) | `scripts/designer/research/` |
| `designer:kit` | Finds the old Heroku Prototype Kit clone and copies one page for porting | `scripts/designer/kit/` |
| `designer:handoff -- --set <id>` | Writes `handoffs/<date>-<slug>/`: `brief.md`, `brief.jira.txt`, `ticket.json` for `tim jira create`, `upstream.patch`, screenshots | `scripts/designer/handoff/` (26 files, `brief.js` 1,231 lines, `build.js` 1,133 lines) |
| `designer:service` | `new`, `list`, `retire` prototype-owned services | `scripts/designer/service/` |
| `designer:mandate` | `record` a designer's words as permission for release patterns, `show` one | `scripts/designer/mandate/` |
| `designer:walkthrough` | Walks every example page by page at human pace: Playwright report with a picture of each page, a video and a trace | `scripts/designer/walkthrough/`, `fit/walkthroughs/walkthroughs.walkthrough.spec.js` |
| `designer:service-map` | A map of how a set's pages connect, with a picture of each, built from the set's journey files | `scripts/designer/service-map/cli.js`, `scripts/reports/service-map/` (`graph.js` 1,030 lines) |

There is no `designer:sync` for a designer. The weekly sync is a maintainer job.

## How it runs

- `npm run dev` (or `designer:fresh`) starts Hapi with nodemon and webpack watch, on port 3103 (`src/config/config.js`, the real twin's 3003 plus 100).
- No Docker stack, backend, Defra ID, Redis or reference data is needed (`workspace:docs/repos/trade-imports-plants-prototype.md`, "How to run").
- `src/prototype-defaults.js` sets `STUB_MODE=true` and `SESSION_CACHE_ENGINE=memory` before config loads.
- Sign-in stays on. Stub sign-in signs you in at once with no password (`src/server/auth/stub-sign-in.js`).
- `PROTOTYPE_PASSWORD` puts one shared password in front of every page except `/health` (`src/server/prototype-password/`).
- Designer data is kept in `.cache/designer/data/` on a designer's own machine and survives a restart (`src/server/prototype-support/persist.js`). Data is shared by everyone signed in. "Reset this prototype's data" on the chooser puts the examples back.
- Saving a source file restarts the server (nodemon watches `src/`). Release assets are ignored by nodemon, so a Sass change rebuilds without signing the designer out.
- Install only through `tim workspace install --repo trade-imports-plants-prototype`, never a bare `npm install` (`AGENTS.md`, rule 8).
- Node 26.13.1 is required (`.nvmrc`). On Windows, Git Bash or WSL is needed (`docs/designers/your-first-hour.md`).

## Tests and checks

| Check | What | Where |
|---|---|---|
| Unit tests | 365 test files in the repo, 157 of them prototype-owned. PR #35 reported 4,478 passed | `npm test` (Vitest) |
| Lint | The real service's ESLint, plus 3 prototype house rules (route params validated, POST handlers validate, service barrel imports) | `eslint.config.js`, `scripts/designer/eslint-rules/` |
| Architecture | dependency-cruiser, including "a set never imports another set" | `.dependency-cruiser.cjs` |
| Prototype checks | Copy shape, copy usage, frozen releases untouched, GDS wording, every release renders, service conformance | `src/server/prototype-checks/` |
| Browser tests | 25 `.fit.spec.js` files. Only the real journey has page tests. Releases get none | `fit/`, `src/server/app/sets/high-risk-plants/**/*.fit.spec.js` |
| Walkthroughs | One spec that generates a story per example for every set at run time. Never gates | `fit/walkthroughs/walkthroughs.walkthrough.spec.js` |
| Pre-commit hook | `format:check`, `lint`, `npm test` | `.husky/pre-commit`, `package.json` `git:pre-commit-hook` |

`designer:check --full` runs exactly what the pre-commit hook runs, so a designer's save passes if the check passed.

## CI, Pages and deployment

### `.github/workflows/check-pull-request.yml`

Runs on every pull request, on push to `main`, on Mondays at 07:00 and by hand.

| Job | What it proves |
|---|---|
| Run Pull Request Checks | `npm ci`, lint, unit tests, Docker build |
| Production boot check | Boots the image with `NODE_ENV=production`, signs in by stub, opens a release page and an example link; then boots with a password and checks every page asks for it |
| Design release canary | Makes a throwaway release `ci-canary` from the real journey, runs `designer:check --full`, the chooser spec, a walkthrough and a service map, then throws it away. Catches a sync that breaks the release machinery |
| Security audit | `audit-ci`, plus allowlist rules |
| FIT Tests | Playwright `journeys` and `features`, video and trace on |
| Walkthroughs | `designer:walkthrough -- --ci` for every set. Fails only on a crash |
| Merge and publish the Playwright report | To `gh-pages`: `reports/pr-<n>/` for a pull request, the site root for `main`, with a comment on the pull request |

On 7 December the whole run took about 28 minutes from start to publish.

### GitHub Pages

- On, from `gh-pages` at `/`: `https://defra.github.io/trade-imports-plants-prototype/` (`gh api repos/DEFRA/trade-imports-plants-prototype/pages`).
- The root is a stakeholder demo page: short walkthrough videos, `featured` examples first (`scripts/reports/demo/`). The full Playwright report is at `tests/`. A service map per release is at `service-map/<set>/`.
- `prune-reports.yml` removes closed pull requests' folders daily.
- The repository is public, so the demo videos are public.
- The latest Pages build (10 December 03:30) failed. The ones before it succeeded.

### CDP

- `.github/workflows/publish.yml` builds and publishes the image on every push to `main` (`DEFRA/cdp-build-action`), plus an arm64 tag.
- CDP deploys it automatically ("Auto deployment") to three environments, all public zone, one instance, 512 CPU, 1,024 MB memory, all on 0.30.0 today:
  - dev: `DEFRA/cdp-app-deployments` `environments/dev/public/trade-imports-plants-prototype.json`, 31 deployments, from 0.3.0 on 28 September to 0.30.0 on 6 December
  - test: `environments/test/public/trade-imports-plants-prototype.json`, from 0.4.0 on 29 September
  - ext-test: `environments/ext-test/public/trade-imports-plants-prototype.json`, from 0.7.0 on 29 September
- No perf-test or production deployment (no file under `environments/perf-test/` or `environments/prod/`).
- One instance with in-memory sessions, so every deploy resets all data to the examples (`workspace:workareas/shared/designer-prototyping/password/cdp.md`, step 3).
- `scripts/designer/prototype.json` has `deployedUrl: null` on purpose: open PR #26 keeps the deployed address out of the public repository.
- Whether `PROTOTYPE_PASSWORD` is set on CDP is not visible from the repo. The steps are drafted in `workspace:workareas/shared/designer-prototyping/password/cdp.md`, headed "Nothing here has been done".
- `PROTOTYPE.md`, "Known gaps", still says "It is not deployed yet". That is out of date.
- There are no branch previews. Only `main` deploys.

## The agent layer

The repo is built to be driven by an agent, not edited by hand.

| Part | Where | Size |
|---|---|---|
| Repo contract (11 load-bearing rules, branches, commands) | `AGENTS.md`, with `CLAUDE.md` as `@AGENTS.md` | — |
| Path-scoped rules for copy, templates, sets, example data, ownership | `.claude/rules/*.md` (5 files) | — |
| Front-door skill: routes a designer's words to a reference | `workspace:.claude/skills/prototype/SKILL.md`, `references/ROUTING.md` | — |
| 19 references plus sub-references (change the words, change the journey, design release, example data, fake a service, match the design, port a Kit page, research session, show, check, share, hand off, build it for real, raise the story, house conventions, custom pattern) | `workspace:.claude/skills/prototype/references/` | about 9,200 lines with the workflows |
| 4 multi-agent workflows: design session (a list of crit notes), wording sweep, port a Kit page, prepare a hand-off | `workspace:.claude/skills/prototype/workflow/*.js` | 554 to 1,030 lines each |
| Designer marker and setup | `tim prototype setup` writes `CLAUDE.local.md`, adds the upstream remote, installs, checks Jira and Confluence | `workspace:tim` |
| Designer docs | `PROTOTYPE.md`, `docs/designers/` (28 files) | 5,311 lines |

Key design choices:

- **Workspace-first.** Claude must be opened at the workspace root, not in the prototype folder. That is where the skill lives, and it makes Claude read the real `trade-imports-plants-frontend`, `openspec/` and `docs/best-practices/` while it builds (`PROTOTYPE.md`, "Getting started", step 3).
- **Ownership before every edit.** `designer:where` first. Real-service files are never edited in a release (`AGENTS.md`, rules 1, 6, 10).
- **Branches optional.** A designer can work and push straight to `main`, which is unprotected (`AGENTS.md`, "Branches"). `design/<set>-<slug>` is offered, never required.
- **Hand-off to the real team.** `designer:handoff` writes a Jira-ready story and a checked `upstream.patch`. The build happens in `trade-imports-plants-frontend` on a `feat/EUDPA-N-<slug>` branch (`references/hand-off.md`, `references/build-it-for-real.md`).

Gaps in the agent layer:

- The prototype's own `.claude/settings.json` is still the real frontend's copy. It calls three Sonar hook scripts that `overrides.json` deletes. The edit guard (`scripts/designer/hooks/guard-edit.js`) is not wired in. This only bites a Claude session opened inside the prototype folder, which the docs tell designers not to do. The fix was proposed on 28 September and never applied (`workspace:workareas/shared/designer-prototyping/README.md`, "Decisions for you", item 2).
- The 4 workflows need Claude Code's Workflow tool. Trial agents had none, so they were "tested only by following their manual steps" (same handover, section 3).
- No hand-off has landed on `main`: `handoffs/` holds only `README.md`. Hand-offs exist only on trial branches.

## What is proven, and by whom

### By a real person

| Who | What | Evidence |
|---|---|---|
| One designer (GitHub `theboypayne`) | Started `plants-working` and `routing`: written 13 October, pushed in PR #25 on 27 October | `676329e`, `6fc81c4` on `origin/main` (author date 13 October, commit date 27 October) |
| Same | Let a push to `main` skip the walkthrough videos, and keep the deployed address out of the public repo | PR #26, 28 October, still open (`6e5a563`, `ca38ec8`) |
| Same | A filter page in the GOV.UK finder layout, after trying the MoJ filter, under a recorded mandate | PR #25, `mandates.md` entry `m-2026-10-27-1` |
| Same | "Find" questions and placeholder notifications in `routing` | `a6e4a59`, 28 October, pushed straight to `main` |
| Same | Dashboard rebuilt from a Figma frame with counts, tabs, filters and cards, using custom code | `ce34385`, 2 November, pushed straight to `main`; mandate `m-2026-11-02-1` "Use custom code if you need to in order to match it exactly" |

- Every commit was written through Claude Code (the pull request body is agent-written, with check counts and a "Generated with Claude Code" line).
- After 2 November there are no more designer commits in the plants prototype.
- The same person committed to the old Heroku prototype all through this time, not only after it: 10 commits from 2 October to 9 November, including "testing folder for germinals user testing" (23 October) and "Urgent content updates for user testing sessions" (9 November) (`GB-notification-service`, `git log --all --author=theboypayne`). User research ran on the Heroku prototype, not this one.
- The two designers who make most of the Heroku prototype's commits (87 and 54 commits) have none in the plants prototype.
- The real programme that brings services up to Design Release 2.1 takes the Heroku prototype as its source, not this one (`workspace:workareas/shared/design-release-2-1/sources.json`, "goal").

### By agents only

| Trial set | What it covered | Result | Evidence |
|---|---|---|---|
| 8 trials, rounds 1 to 3 | Content pass, freeze and carry, dashboard from Figma, port a transporter page, research round, branch and move, confirmation with undo and hand-off, crit notes and demo video | Round 2: all hit the same save blocker; once fixed, 3 succeeded, 4 partial, 1 no-op. Round 3 found a second blocker and a data-loss bug, both fixed | `workspace:workareas/shared/designer-prototyping/README.md`, `trials/` |
| 4 refinement trials | Intent-first routing in designer words, ticket from prototype, new service, vague request | All routed correctly | `workspace:workareas/shared/designer-prototyping/refinement/README.md` |
| 4 workspace trials | Change and ticket, new service, vague, make it real | Ran from the workspace root | local branches `feat/NO_JIRA-designer-prototyping-ws-trial-*` |
| CI canary on every pull request | A fresh release can be made, checked, walked and mapped | Green on `main` | `check-pull-request.yml`, "Design release canary" |

Things nobody has done:

- A real designer has never followed `docs/designers/your-first-hour.md` from a clean machine (handover "Decisions for you", item 1, still open).
- Nobody has watched a walkthrough video for quality ("the agent cannot view video", trial T8).
- No real hand-off has reached the plants-frontend team through `designer:handoff`.
- No research session has been run on this prototype with real participants.

## Weight and complexity for a designer

| Measure | Plants prototype | For comparison |
|---|---|---|
| Files in the repo | 1,613 | Real plants frontend: 847 |
| Designer scripts and their tests | 193 files, 36,905 lines (`scripts/designer/`) | — |
| Designer docs | 28 files, 5,311 lines (`docs/designers/`) | — |
| Workspace skill references and workflows | about 9,200 lines | — |
| Files in one design release | 163 (`plants-working`) | — |
| Files to touch to add a page | page, controller, template, 2 copy files, evaluation, obligation, flow, happy path | Real recipe: 526 lines, 10 steps |
| Setup | GitHub write access, git identity, the whole workspace cloned to a fixed path, Node 26, Claude Code, `tim` linked, `tim prototype setup`, Playwright browser; Git Bash on Windows | — |
| Ways to break it | Edit a real-service file, edit a frozen release, mismatch English and Welsh keys, add an inline style, import across sets, run a bare `npm install`, run a bare `git` from the workspace root | Each has a rule and most have a check |

What this means:

- A designer cannot realistically work without Claude. The code is the real service's code, and every page is JavaScript plus Nunjucks plus obligations.
- The safety net is large: ownership answers, checks with plain explanations, a pre-commit hook, a CI canary. But it exists because the base is fragile for a non-engineer.
- The weekly sync can break a designer's release without the designer doing anything. PR #35 needed an engineer-sized port (27 tests red, both releases unable to boot; about 114 of its 568 files were the port, the rest the upstream merge).
- Every save runs the full pre-commit hook: format, lint and about 4,500 unit tests.
- Data is shared and resets on every CDP deploy, which happens on every push to `main`.

## Strengths worth keeping

- **Highest fidelity of any option.** Real engine, real validation, real GOV.UK components, real content security policy. "Work on one page and the next page is already there."
- **Known distance from the real service.** `PROTOTYPE.md`, "How close is this to the real service?", lists every difference, and `designer:release drift` measures it.
- **Example data that cannot lie.** Examples replay real pages, so the real rules refuse an impossible example.
- **Stable example links** that survive a reset (`/examples/<set>/<slug>`).
- **Auto-generated walkthrough videos, stakeholder demo page and service map** for every set, with no per-release code (`fit/walkthroughs/`, `scripts/reports/demo/`, `scripts/reports/service-map/`).
- **Per-pull-request previews of the report** on GitHub Pages (`reports/pr-<n>/`).
- **Hand-off as a Jira story plus a patch** that applies to the real repo (`designer:handoff`).
- **Design gaps and release patterns as records**, each tied to the designer's own words (`design-gaps.md`, `patterns.md`, `mandates.md`).
- **Research mode as one revertable commit** (`designer:research on|off`).

## Out of date or broken today

| Item | Where | Problem |
|---|---|---|
| "It is not deployed yet" | `PROTOTYPE.md`, "Known gaps" | Deployed to CDP dev since 28 September, and test and ext-test since 29 September |
| "Nothing is pushed and no pull request is open" | `workspace:workareas/shared/designer-prototyping/README.md` | Merged as PR #15 on 28 September |
| Sonar hooks pointing at deleted scripts, edit guard not wired | `.claude/settings.json` | Proposal never applied |
| Weekly sync waiting, its own unit-test run red, CI waiting for approval | PR #42 | `main` is 52 upstream commits behind |
| Open since 28 October | PR #26 | Deployed address and video skip not merged |
| Local checkout 118 commits behind | `repos/trade-imports-plants-prototype` on `main` | Anyone reading the working tree sees old code |
| 26 trial branches and 4 `design/*` branches (local), 8 unmerged old `sync/*` branches (GitHub), stale local tracking refs for deleted branches | Local and GitHub | Clutter; trial branches are evidence only |
| Latest Pages build failed | GitHub Pages, 10 December | Unknown cause |
| `plants-working` page files lack `maturity` | e.g. `.../plants-working/journeys/linear/features/origin/page.js` | The real one has `maturity: 'exploring'`; the release was copied before it existed |

## Source index

| Topic | Path |
|---|---|
| Designer's guide | `PROTOTYPE.md` |
| Repo contract | `AGENTS.md`, `CLAUDE.md` |
| Rules by file type | `.claude/rules/copy.md`, `designer-sets.md`, `ownership.md`, `prototype-seed.md`, `templates.md` |
| Sync rules | `overrides.json`, `scripts/sync-upstream/` |
| Designer docs | `docs/designers/README.md`, `your-first-hour.md`, `design-releases.md`, `where-changes-go.md` |
| Designer scripts | `scripts/designer/*/cli.js`, `scripts/new-set/` |
| Example data | `src/server/prototype-seed/`, `src/server/prototype-data/` |
| Stub plumbing and owned services | `src/server/prototype-support/`, `src/server/app/services/{transporters,templates,ins-address-book,notification-search}/` |
| Chooser and password | `src/server/sets-index/`, `src/server/prototype-sets/`, `src/server/prototype-password/` |
| CI | `.github/workflows/check-pull-request.yml`, `publish.yml`, `sync-upstream.yml`, `prune-reports.yml` |
| Design releases | `src/server/app/sets/plants-working/`, `src/server/app/sets/routing/` |
| Workspace page | `workspace:docs/repos/trade-imports-plants-prototype.md` |
| Workspace skill | `workspace:.claude/skills/prototype/` |
| History and trials | `workspace:workareas/shared/designer-prototyping/` |

## Added by the checker

- **The sync was dormant for 7 weeks.** From 7 October to 26 November the weekly sync pushed a branch each Monday but opened no pull request, and none was merged (8 `sync/upstream-*` branches each still 1 commit ahead of `origin/main`). The drift built up to about 95 upstream commits, which is what broke both releases in PR #35. PR #34 ("the weekly sync opens its pull request") fixed the opening on 26 November.
- **A person has to act on every sync, twice.** PR #42 is a draft labelled `needs-person`, and its CI run is `action_required`, waiting for approval (`gh pr checks 42` reports no checks). The "unit tests red" verdict is the sync script's own check (`scripts/sync-upstream/checks.js`), not CI.
- **The deployed prototype is in three CDP environments, not one.** dev, test and ext-test all auto-deploy each push to `main` (`DEFRA/cdp-app-deployments`, `environments/{dev,test,ext-test}/public/trade-imports-plants-prototype.json`). The repo is public, so its demo videos on GitHub Pages are public too.
- **The local `origin/*` list misleads.** Every `feat/NO_JIRA-*` branch, `chore/NO_JIRA-release-assets` and the Dependabot branches have been deleted on GitHub; only stale tracking refs remain locally. Use `git ls-remote --heads origin`.
- **Most of the repo's commits are engineering, not design.** `git shortlog -sne origin/main`: about 250 commits under Sam's identities, then other engineers from the real service's history, and 5 from the one designer.
- **The real frontend's own pull requests show no hand-off from the prototype.** `gh pr list -R DEFRA/trade-imports-plants-frontend --search prototype` finds none raised from `designer:handoff`. Hand-off output exists only on 6 trial branches and the local `design/plants-working-arrival-date-hint` branch.
- **`routing` is as big as `plants-working`.** 165 files against 163, both whole copies of `high-risk-plants` (294 files). `sample-journey` is 25.
- **The README admits the settings gap.** The prototype's `README.md` ("Two things are still pending") says `.claude/settings.json` is still plants-frontend's copy and wires up deleted Sonar hooks rather than the edit guard, and leaves the fix to Sam.
