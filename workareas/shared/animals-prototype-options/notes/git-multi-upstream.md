# One prototype repo, more than one git parent

Can `trade-imports-plants-prototype` take changes from `trade-imports-animals-frontend` as well as from `trade-imports-plants-frontend`? This note compares the git ways of doing it, using the real repos.

Written 1 December 2026. Read alongside `platform-parity.md` (how far apart the two platforms are) and `proto-mechanics.md` (how the prototype works). It does not repeat their numbers except where an option depends on them.

## Snapshots and method

| Repo | HEAD | Date | Root commit |
|---|---|---|---|
| trade-imports-plants-prototype | `2a34ca0` | 27 Nov | `9c73759` (CDP template, 21 Sep) and `98a136a` (plants', joined by `a3c8440`) |
| trade-imports-plants-frontend | `3ae5090` | 30 Nov | `98a136a` (CDP template, 4 Sep) |
| trade-imports-animals-frontend | `c4f43d44` | 1 Dec | `6662254` (unrelated to plants) |

All read from the read-only clones in the session scratchpad (`.../scratchpad/src/`). Every git experiment ran in a separate throwaway clone of the prototype at `/private/tmp/claude-501/-Users-samfarrington-git-defra-trade-imports-workspace/f5e1a2d4-cd3e-4332-82eb-8a1c9ef62283/scratchpad/gmu/exp`, with the animals and plants clones added as local remotes. Nothing was pushed, and nothing in `repos/` or the source clones was written to. Nothing was installed or booted: Node was not run, so "does it boot" claims are marked as inferred.

Git 2.56.1. `git subtree` is available. `git filter-repo` is **not** installed (`git: 'filter-repo' is not a git command`).

## The answer

- **One repo can take from two parents.** The way that works is to keep each parent's tree in its own folder: a `git subtree` import of the whole animals frontend under a prefix such as `apps/animals/`. I tried it. The first import of 1,151 files merged with no conflicts. A month of animals changes (735 files, +41,240 -21,309, `e1237ac`..`c4f43d44`) then merged in cleanly too. A designer's edit to a file that animals also changed gave exactly one conflict, in that file only. Each parent is then synced the way the plants sync works today, without touching the other parent's folder.
- **Joining the two parents in one tree does not work.** That covers a two-remote merge with `--allow-unrelated-histories`, and "plants is the platform and animals brings only its set". The two shared platforms have drifted apart, and they keep drifting further every week (table below). One tree can hold only one copy of `src/server/app/engine/**`, and each set only runs on its own repo's copy. I tried the two-remote merge: 282 add/add conflicts, mostly on the platform.
- **The cost of the subtree option is at runtime, not in git.** The prototype ends up holding two apps: two `package.json` files, two lockfiles and two servers. Getting them in front of designers at one URL needs either one container that runs both apps, or a second CDP service. The animals app also needs the prototype's own patches (stub sign-in in production, stub data, port, password, chooser), applied a second time.
- **Fix first, whatever option is chosen: never squash a sync pull request.** The prototype's 27 November sync (#35, `2a34ca0`) was squash-merged, so git still thinks the merge base is `2466185`, from 7 October. The next weekly sync, branch `sync/upstream-2026-11-30` at `475951d`, has *"conflicts in 66 file(s)"*: seven weeks of upstream work replayed on top of itself. Every option below that merges (two remotes, subtree, filter-repo mirrors) breaks in the same way if its pull request is squashed. The repo allows squash merges today (`gh api`: `allow_squash_merge: true`).

## The evidence the options rest on

### 1. The two platforms diverge, and the gap is growing (verified)

Diff of `src/` excluding `src/server/app/sets/**` and `src/server/app/routes-*.js`, plants against animals, at three points:

| Date | Plants commit | Animals commit | Files that differ | Lines |
|---|---|---|---|---|
| 7 Oct | `2466185` | `4c2119da` | 236 | +9,733 -5,345 |
| 1 Nov | `2288e1a` | `e1237ac` | 278 | +14,306 -7,252 |
| 30 Nov / 1 Dec | `3ae5090` | `c4f43d44` | 354 | +18,391 -8,860 |

Today, leaving out tests, test support and `src/server/app/docs`: 200 files, +5,213 -1,741.

Of plants' 470 non-set `src/` files: 220 are identical in animals, 238 are in both repos with different content, and 12 exist only in plants. Animals has 108 non-set `src/` files that plants does not. That agrees with `platform-parity.md` (220 of 458).

### 2. Each set uses its own repo's version of the platform API (verified)

The shared modules export different things. A few of the export differences in modified files (`git diff plants/main animals/main`, `^[+-]export` lines):

| Module | Plants | Animals |
|---|---|---|
| `engine/write/submit.js` | `submitJourney(request, h)` | `submitJourney(request, h, { concurrencyToken })` |
| `shared/kit.js` | `nextTarget(request, page, scope)`, `readDate`, `chromeFor`, `serverWideBase` | `nextTarget(..., { saveChoice })`, `readDateAnswer`, `requestSaveChoice`, `setlessBase`, `nextTargetKeepingTrail` |
| `bridge/applicability.js` | `gateAdmits`, `appliesForCommodity` | `appliesForGateValue` |
| `flow/navigation.js` | `sectionEntry`, `rowGatePasses` | `askingPagePath` |
| `lib/validate/validators.js` | `requiredOneOf(name, values, message)` | `requiredOneOf(name, values, messageOrMessages)` |
| `engine/journey.js` | `copyJourney` copies the record | `copyJourney` carries answers through `bridge/carried-answers.js`, and removes the copy if that fails |

Both sets depend on these differences. 16 non-test files in `sets/live-animals` use animals-only names (`readDateAnswer`, `requestSaveChoice`, `setlessBase`, `renderMacro`, `appliesForGateValue` and so on). 5 non-test files in `sets/high-risk-plants` use plants-only names (`readDate`, `chromeFor`, `sectionEntry` and so on). So neither set runs on the other's platform without a port. That is inferred from the names, not from a boot.

The live-animals set also imports 17 platform modules that exist only in animals (non-test files, counted by occurrence): `multi-select-search` 20, `services/transporters` 11, `document-uploads` 7, `region-code-prefix` 6, `cdp-uploader` 6, `table-cells` 4, `transport-reference`, `ins-address-book-urls`, `import-reason-purpose`, `document-types`, `certification-purposes` 3 each, `commodity-reference` 2, and one each of `welsh-results-available`, `visually-hidden-text`, `transporter-filter`, `remove-action-button` and `frontend-url`. The set has 484 import lines that reach the platform, from 499 set files in all. Its gateway, `routes-live-animals.js`, calls `configureCommodityReference`, which exists only in animals.

### 3. One path clash makes even a set-only import break (verified)

`src/server/app/services/transporters/**` is in the prototype's `overrides.json` `ours`. It is the prototype's own stub service: `listTransporters`, `getTransporter`, `createTransporter`, `deleteTransporter`, plus a `contract.json` that says *"until a real service exists"*. Animals-frontend has a real service at the **same path** with a different API: `parties`, `partiesFor`, `saveTransporter`, `nameKey`, plus `records.js`, `wire-types.js` and `stub/`. The animals set imports it 11 times. Under today's sync rules (`scripts/sync-upstream/rules.js` `oursAction`), a conflicting path keeps our side, and a path that upstream adds inside an `ours` folder is removed. So the animals transporter pages would get the wrong module. `proto-mechanics.md` lists the missing animals-only services, but not this clash.

### 4. Most commits change the set and the platform together (verified)

First-parent commits to `main` that touch `src/`, since sets were introduced on 23 September (animals `9b45dc9e`, EUDPA-619):

| Repo | Set and platform | Set only | Platform only |
|---|---|---|---|
| animals-frontend | 58 | 15 | 12 |
| plants-frontend | 26 | 5 | 13 |

79% of animals commits that change the set also change the platform. Any import of the set folder alone (subtree split, filter-repo mirror, or a path allow-list) therefore takes half of a change about four times in five.

### 5. The squash merge is already costing the prototype (verified)

- `2a34ca0` has a single parent, `95af6ad`. `gh pr view 35` confirms it was a squash merge of `chore/EUDPA-802-prototype-sync-upstream`.
- `git merge-base 2a34ca0 2f2b07f` (plants `main` at the time of #35) gives `2466185`, the 7 October upstream merge.
- `origin/sync/upstream-2026-11-30` (`475951d`, parents `2a34ca0` and `2f2b07f`): *"chore: sync upstream/main (conflicts in 66 file(s))"*. `git grep -l '^<<<<<<< ' 475951d` lists 64 files that hold conflict markers. Among them: `package.json`, `server.js`, `engine/test-support.js`, `shared/kit.js`, the records lifecycle files, the metrics helpers, and 15 files in `sets/high-risk-plants`. These are files where #35 had already settled the same upstream content.

Body of #35: *"Upstream removed the answers-read seam, the opening run, `nextInSection`, `nextRunTarget` ... Each release now gets these from `src/server/prototype-support/release-journey.js`"*. A single upstream's platform churn already breaks design releases built on top of it. With two upstreams, there are two sources of that churn.

## The options

The four questions for each option:

- **Conflicts:** what happens when the two upstreams disagree about a shared platform file.
- **Review:** how an update is reviewed.
- **Designer:** what a designer sees.
- **Effort:** what it takes to build.

### A. Two remotes, merged with `--allow-unrelated-histories`

`git remote add animals …; git merge --allow-unrelated-histories animals/main`. The prototype already did this once with plants (`a3c8440`, 21 Sep: *"Joins the plants frontend history so later syncs are ordinary merges of upstream/main"*).

**Tried:** a trial merge of `animals/main` into prototype `main` gave **282 `AA` (add/add) conflicts and 674 clean adds**. The conflicts were in `services` 62, `model` 32, `src/server` 32, `engine` 21, `bridge` 18, `shared` 16, `docs` 15, `client` 15, plus every root config (`package.json`, the lockfile, `Dockerfile`, `eslint.config.js`, `playwright.config.js`, `vitest.config.js`, `webpack.config.js`, `.github/workflows/*`) and all 12 platform `*.test.js` files that name their set (`contract.test.js`, `co-residency.test.js` and others). The 499 set files and the animals-only services added cleanly, except `services/transporters` (`AA` on `index.js`, `client.js` and `transporters.test.js`).

- **Conflicts:** with no merge base, the first merge makes every differing shared file a conflict, and a person has to pick one platform per file. After that, git treats the prototype as a third fork of the platform. Each week plants changes some platform files and animals changes others, and since 61 and 50 platform commits landed in 60 days (`platform-parity.md`), they often touch the same ones. Every overlap is a conflict, and resolving it means porting one repo's platform change onto the other's version by hand. In other words, the platform convergence gets done again in the prototype every week. `overrides.json` has three rules (`deleted`, `ours`, `patched`) and no way to say "this path belongs to the animals upstream".
- **Review:** a weekly merge PR with a large, mixed diff. Reviewers cannot tell a real upstream change from a conflict resolution.
- **Designer:** one app, one chooser, both journeys, until a resolution goes wrong. Then both journeys break at once, because they share one platform.
- **Effort:** the first merge is about a day of conflict resolution, but only if the platform has already been converged, which is a separate and larger job. After that, the weekly cost never ends. **Not workable.**

### B. `git subtree` / `read-tree --prefix`, imported by path

There are two versions of this, depending on how much is imported.

#### B1. The whole animals frontend under a prefix (recommended, if one repo is a must)

`git subtree add --prefix=apps/animals animals main`, later `git subtree pull --prefix=apps/animals animals main` (or the lower-level `git merge -X subtree=apps/animals animals/main`).

**Tried:**

- `subtree add` at `c4f43d44`: merge commit `9d163e34` (parents `2a34ca0`, `c4f43d44`), 1,151 files under `apps/animals/`, no conflicts.
- `subtree add` at `e1237ac` (1 Nov), then `subtree merge` to `animals/main`: *"Merge made by the 'ort' strategy"*, 735 files changed, no conflicts.
- The same, with a simulated designer edit first (`taskListHeading` in `apps/animals/src/server/app/sets/live-animals/journeys/linear/features/hub/copy/copy.en.js`, a line animals also changed): **one** `CONFLICT (content)`, in that file only.

- **Conflicts:** the two upstreams never meet. Plants owns the root, and animals owns `apps/animals/**`, each with its own platform copy. A conflict can only be between one upstream and the prototype's own edits inside that upstream's folder. That is the same exposure as today's plants sync, and the same `deleted` / `ours` / `patched` rules apply, scoped by prefix.
- **Review:** one sync PR per upstream per week, each touching only its own folder. That is reviewable and can be reverted on its own. Use `subtree pull` without `--squash` so the history keeps the link (or with `--squash`, which subtree tracks through its `git-subtree-split:` trailer). Either way, the GitHub PR must use a **merge commit** (see evidence 5).
- **Designer:** one repo and one clone. Two `npm run dev` targets, `npm run dev` at the root and in `apps/animals`, unless a root script runs both. Two ports: animals' own default is 3000, and the prototype would set something like 3101 by its plus-100 rule. Design releases of the animals journey work exactly as plants ones do, inside `apps/animals` (`new:set --from live-animals`). That needs the prototype's set tooling inside `apps/animals` too: either copy it, or make `scripts/new-set` and `scripts/designer/**` take an app root.
- **Effort, git side:** small. The first import is one command. A sync is `subtree pull` plus the existing overrides rules, given a path prefix and a second upstream entry. Today the rules classify bare root paths, and `git.js` hard-codes `UPSTREAM_URL`/`UPSTREAM_REMOTE`/`upstream/main`. `repos.json`'s `"upstream": "trade-imports-plants-frontend"` is a single string that tim reads, so it would become an `upstreams` list in `tim`, with tests (CLAUDE.md rule 8).
- **Effort, runtime side (the real cost, inferred):**
  1. The animals app needs the prototype's patches applied again. Animals' `isStubMode()` is *"Never honoured in production"* (`src/server/common/services/mode.js:9`), so it needs the same `mode.js`/`isStubDataMode` seams as the plants patches, plus `prototype-defaults.js`, the port, `PROTOTYPE_PASSWORD` and cookie names. In practice that means an `apps/animals` section in `overrides.json`, mirroring about 15 of today's 26 `patched` entries.
  2. One URL on CDP, which serves one port per service, needs either (a) one container running both apps, with the prototype's Hapi server forwarding `/live-animals/*` to the animals process (no proxy dependency is present today: no `@hapi/h2o2` or `http-proxy` in either `package.json`), or (b) a second CDP service built from the same repo (a second Dockerfile and publish workflow). Option (b) means CDP onboarding, which is the "getting it exposed" work Sam wants to avoid.
  3. Two lockfiles to keep in step with Dependabot and the nightly jobs. The two `package.json` files differ in only 36/23 lines, mostly scripts. govuk-frontend is `^6.6.0` in plants and `6.6.0` in animals.
  4. The image is bigger: two `node_modules` trees.

  Effort, roughly: a day for the git and sync part, and 2 to 4 days for runtime composition, patching and CI. That is an estimate, not measured.

#### B2. Only the animals set, under its own path (path-scoped `read-tree`)

`git subtree split --prefix=src/server/app/sets/live-animals animals/main` gives a history of the set alone, which can be merged with `-X subtree=src/server/app/sets/live-animals`.

**Tried:** the split runs and is deterministic. It gave branch `exp/animals-set-only` = `f1fd45a`, 215 commits, matching `git rev-list --count animals/main -- src/server/app/sets/live-animals`. It lands with no clash, because no set path is shared.

- **Conflicts:** none in git. The problem moves to runtime: the set needs 17 animals-only modules and animals' versions of about 28 differing ones (evidence 2 and 3), and 79% of its commits come with a platform change that this import leaves behind (evidence 4). A sync can leave a set that does not boot, while git reports the merge as clean.
- **Review:** clean set-only diffs, which hide the breakage.
- **Designer:** an animals set in the plants chooser, until the first upstream platform change it depends on.
- **Effort:** the git part is small. The platform part needs a converged platform first. **Not workable on its own.** It is the same thing as "proto-mechanics B, path-scoped import", and the transporters clash makes it worse.

### C. Path-filtered mirrors (`git filter-repo`)

A CI job runs `git filter-repo --path src/server/app/sets/live-animals/` (or `--to-subdirectory-filter apps/animals`) on a fresh animals clone and pushes the result to a mirror. The prototype merges from the mirror.

- **Conflicts:** the same as B2 for a set-only mirror, and the same as B1 for a whole-app mirror under a prefix. Filtering changes which files arrive, not how they conflict.
- **Review:** as B1 or B2, plus a mirror to watch over. Re-running filter-repo rewrites history, so it must be deterministic (the same flags every time) or the prototype loses its merge base. `git subtree split` (B2) is the deterministic, built-in version, and it is installed here. filter-repo is not.
- **Designer:** as B1 or B2.
- **Effort:** more than B, for no gain. It needs somewhere to put the mirror: a new repo, which Sam wants to avoid, or a branch in the prototype repo that a scheduled job rewrites. It also needs filter-repo installed in CI. **Not recommended.** B1 gets the same tree without a mirror.

### D. A file-level vendoring script with pinned SHAs

The way vendoring tools such as `vendir`, `git-vendor` and Go's old `dep` work. An `upstreams.lock.json` records, for each upstream, the commit last taken and the paths it owns. The sync does `git archive <sha> <paths>` (or `git checkout <remote>/main -- <paths>`) into those paths, commits once, and updates the lock.

- **Conflicts:** none in git, because there is no merge. What happens to a local edit is up to the script. A plain copy overwrites it. A safe script does a three-way merge per file with `git merge-file` (ours, the old pinned blob as base, the new upstream blob), and that is exactly what `subtree merge` does already. Disagreements between upstreams cannot happen, as in B1, as long as each owns a separate prefix. If the paths overlap (a set-only allow-list over a shared platform), D behaves like B2.
- **Review:** the best of the options. The PR diff is exactly the upstream change, the lock file names the old and new SHA, and the PR body can list `git log <old>..<new>` for that upstream. Squash merges do no harm, because the base is in the lock file and not in history. That is a real advantage over B1, given evidence 5.
- **Designer:** as B1 (whole-app prefix) or B2 (set allow-list).
- **Effort:** about 1 to 2 days to extend `scripts/sync-upstream/` (it already has `classifyPath`, override rules, checks, a summary and PR creation) with a per-upstream loop, a lock file and a `merge-file` step. Its own tests come with it. Building it means re-implementing subtree's merge.

**Worth choosing over B1 if the team keeps squash merging. Otherwise B1 is less code.**

### E. Git submodules

`git submodule add https://github.com/DEFRA/trade-imports-animals-frontend apps/animals`, pinned to a SHA.

- **Conflicts:** none in the prototype repo, because it holds only a pointer. Updating it means bumping that pointer.
- **Review:** the PR shows a SHA change and nothing else. Reviewers have to open the comparison in animals-frontend to see what changed.
- **Designer:** poor. A designer's edit inside `apps/animals` is a commit in the animals-frontend repo. It has to go to a branch there (DEFRA/trade-imports-animals-frontend, a real service repo) or to a fork, and the prototype has to point at that. The prototype's overrides, the `patched` changes such as stub sign-in, and design releases (new sets) can't live in the submodule without changing the real repo. Clone, CI and Docker also need `--recurse-submodules`, and CDP's publish workflow needs the same.
- **Effort:** small to set up, ongoing friction for everyone after. **Not recommended.** It puts design edits into the real animals repo, which is the reverse of the prototype's contract ("every hand-off lands as one real `feat/EUDPA-N-<slug>`").

### F. Publish the platform as an npm package

Extract `src/server/app/{engine,bridge,model,flow,lib,shared,…}` into a package (for example `@defra/trade-imports-journey-platform`). Each frontend and the prototype depends on it, and each repo then holds only sets.

- **Conflicts:** the platform conflict goes away by definition. There is one version, upgraded by semver. But that needs one platform first, and today there are two (evidence 1 and 2). A package per repo (two versions loaded in one process) would hit the platform's module-level registries (`registerSetMount`, `configure*`, `set-context`'s AsyncLocalStorage). Two copies would each hold half of the sets. That is inferred from the gateway code and not tested.
- **Review:** platform changes are reviewed once, in the package repo. Set PRs are small.
- **Designer:** the cleanest experience. The prototype holds only sets, and every journey sits on the same platform.
- **Effort:** large. It needs platform convergence first (see `platform-parity.md`, which concludes that animals' platform plus the plants-only additions is the cheaper base). Then rewriting 484 non-test platform imports in the animals set, and the equivalent in plants, from relative paths to package imports. Then publishing (the workspace has no published npm package yet; `trade-imports-schemas` is the nearest). **This is the long-term destination, not a fix under time pressure.**

### G. Plants is the platform, animals contributes only its set

The prototype keeps plants-frontend as its only full upstream and adds animals' `sets/live-animals/**` plus `routes-live-animals.js` (by B2, C or D).

- **Conflicts:** in git, only the transporters clash (evidence 3). At runtime, the set calls animals-only API (`readDateAnswer`, `requestSaveChoice`, `appliesForGateValue`, `submitJourney(…, { concurrencyToken })` and others) and imports 17 modules plants lacks. Importing those modules too gets past the missing files, but not the 28-odd shared files whose behaviour or signatures differ. Every week the platform gap grows (evidence 1), and the animals set follows animals' platform, not plants'.
- **Review:** set-only diffs that look clean and may not boot (B2's problem).
- **Designer:** one app and one chooser, the ideal experience, until the platform gap shows.
- **Effort:** only workable after a port that makes the animals set run on plants' platform, or after a converged platform. `platform-parity.md` argues the port is cheaper the other way round (plants set onto animals' platform). For the prototype that would mean making animals the platform upstream and plants the set-only one, which reverses the prototype's identity and all of its `patched` list. **Not workable within the research deadline.**

### H. Variant: a second long-lived root inside the same repo

Keep a separate orphan branch in the prototype repo (for example `animals/main`) whose upstream is animals-frontend, synced by the same `sync-upstream` script pointed at a second remote.

- **Conflicts:** none between upstreams, because the branches never merge.
- **Designer:** has to switch branches to change journeys. Designers do not use branches (`designer-prototyping/analysis.md`: one branch besides `main` in the Heroku repo's whole history).
- **Effort:** low in git. But CDP builds `main`, so a second deployable needs a second CDP service anyway. It is a new repo in all but name. **Not recommended.** B1 gives the same isolation on `main`.

## Side by side

| Option | Upstreams clash in git? | Set still boots after a sync? | Designer sees | New repo or CDP service? | Build effort | Verdict |
|---|---|---|---|---|---|---|
| A. two remotes, unrelated histories | Yes: 282 files the first time, then weekly | Only after hand-porting | One app | No | First merge days, then weekly | No |
| B1. subtree, whole app under `apps/animals` | No (tested) | Yes: each app keeps its own platform | One repo, two apps or ports | One container with a proxy (no), or a second service (yes) | 3 to 5 days, estimated | **Yes, if one repo is required** |
| B2. subtree, set only | No | No (17 missing modules, API gap, transporters clash) | One app | No | Small, then blocked | No |
| C. filter-repo mirror | As B1 or B2 | As B1 or B2 | As B1 or B2 | A mirror to host | More than B | No |
| D. vendoring script with lock | No, if prefixes are separate | As B1 or B2, by scope | As B1 or B2 | As B1 | 1 to 2 days on top of B1's runtime work | Yes, in place of B1's git half if squash merges stay |
| E. submodule | No | Yes | Edits land in the real animals repo | As B1 | Small, then friction | No |
| F. npm package | n/a | Yes | One app | No | Weeks, after convergence | Long-term |
| G. plants platform + animals set | Transporters only | No | One app | No | Port first | Not before research |
| H. orphan branch | No | Yes | Branch switching | Yes, in effect | Low | No |

## What I would do

1. **Now, whatever is chosen:** stop squash merges of sync PRs in the prototype (repo setting, or a check in `sync-upstream.yml`), and re-sync from `2f2b07f` with a merge commit so the merge base moves past `2466185`. The 30 November sync branch is not worth resolving by hand: 66 conflicts, most of them already resolved in #35.
2. **For research under time pressure:** git cannot make the animals journey sit on the plants platform in time. The quickest real animals prototype is B1. Animals-frontend's own app goes under `apps/animals`, with the prototype's stub, password and port patches applied, and runs as a second process. That keeps a weekly path back to the real animals service. If a second process in the container is not acceptable, B1 is only reachable through a second CDP service, and then a separate prototype repo costs about the same. `hosting.md` covers that trade-off.
3. **Long-term:** converge the platform (`platform-parity.md`), then either G (one platform, sets from each upstream, by D's lock file) or F (the platform as a package). Once there is one platform, B1's `apps/animals` collapses into a set like any other.

## Verified and inferred

**Verified by running git in a throwaway clone, or by reading the files:**

- the root commits, and the unrelated-histories merge `a3c8440`
- that #35 was squash-merged, the stale merge base `2466185`, and the 66-file conflict on `475951d`
- the platform divergence at three dates, the export differences, and the uses of animals-only API in the animals set
- the 17 animals-only modules the set imports, and the transporters path and API clash
- the counts of commits that change both the set and the platform
- the 282/674 result of the trial unrelated-histories merge
- the subtree add and merge (no conflicts) and the one-conflict designer edit
- the 215-commit subtree split
- that filter-repo is absent and subtree is present
- the repo merge settings

**Inferred, not run:**

- that the animals set fails to boot on plants' platform (inferred from export names, not from a boot)
- that two platform copies in one Node process would split the set registries
- the effort estimates
- that animals-frontend under `apps/animals` boots with the prototype's patches (its own `STUB_MODE` runs locally, but it refuses stub mode in production, so it needs the `mode.js` patch)
- the proxy and container shape for one URL on CDP
