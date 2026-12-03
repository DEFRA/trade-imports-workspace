# Spike: one prototype, two git upstreams

Date: 1 December 2026. Hands-on spike, run on throwaway copies only.

- Prototype copy: `<scratchpad>/spike-multi-upstream`, from trade-imports-plants-prototype main `2a34ca0`.
- Animals upstream copy: `<scratchpad>/spike-animals-upstream`, from trade-imports-animals-frontend main `c4f43d44`.
- Plants upstream: the read-only clone `<scratchpad>/src/trade-imports-plants-frontend` at `3ae50902`. It was fetched as a remote and never written to.
- Working files: `<scratchpad>/mu-work/`, where `<scratchpad>` is `/private/tmp/claude-501/-Users-samfarrington-git-defra-trade-imports-workspace/f5e1a2d4-cd3e-4332-82eb-8a1c9ef62283/scratchpad`. They include the run logs, the allow-list regex, the import edges and the export check.

Nothing was pushed. No real repo was committed to. The commits below exist only in the two scratch copies, which have no git hooks installed (`core.hooksPath` unset, `.git/hooks` holds only samples).

**Limits of this session.** The permission system refused `node`, `perl` and running a script file. Because of that:

- The spike is a series of inline git, awk and grep commands, not a Node script.
- `npm run sync:upstream` itself was not run. Its merge step (`git merge --no-commit --no-ff upstream/main`) was run by hand.
- Nothing was booted. "Would it start" comes from a static import and export check (section 4). ESM rules make that check decisive for the gaps it finds, but it cannot prove the set starts.

## 1. The answer in short

- **A naive second parent does not work.** `git merge --allow-unrelated-histories animals/main` gives 282 add/add conflicts with 1,468 conflict hunks, plus 674 clean adds. (Section 2.)
- **A path-scoped import at a pinned SHA works well as a mechanism.**
  - It is history-free: per path, a three-way `git merge-file` between the pin and the new SHA. That makes it immune to the squash-merge problem.
  - Run 1 added 538 files with no conflicts.
  - Run 2 took the later animals commits. The overlapping designer edit gave 1 localised conflict. A non-overlapping upstream edit to the same file merged cleanly. An unrelated designer edit was kept. The upstream add and delete both applied. (Section 3.)
- **The imported set would not start on the prototype's platform.**
  - After run 1, production code in the imported files has 28 named imports, from 37 files, that the prototype's platform does not export, across 17 platform modules.
  - It also imports a file that does not exist, `services/transporters/stub/index.js`, inside a folder the prototype owns.
  - 40 of the 57 platform modules the set imports differ from the prototype's copies.
  - Run 2 then showed the import going stale in the normal way. 2 of the 3 animals commits changed the platform as well as the set, so the import took half of each change and broke two more imports. (Section 4.)
- **Who owns which file is the second problem.**
  - The 38 "add-only" platform files the set needs had no plants counterpart on 7 Oct.
  - By 27 Nov, plants-frontend had added 4 of them at the same paths with different content (`a586ba07`, EUDPA-819).
  - The next plants sync then hits 4 extra add/add conflicts that the import caused. (Section 5.)
- **Verdict.**
  - Making `sync:upstream` handle N upstreams is roughly 2 to 3 days of script work (section 6).
  - It gives a working multi-journey prototype only after the shared platform converges. Until then each sync needs a person to port the platform half of every animals change by hand.
  - For the coming research round this is not the route. A separate stub-mode animals app (or the Kit re-host in `hosting.md`) is.

## 2. Naive approach: animals main as a second merge parent

```bash
git -C $P remote add animals $A
git -C $P remote set-url --push animals DISABLED
git -C $P fetch animals main --no-tags
git -C $P switch -c naive/animals-merge main
git -C $P merge --no-commit --no-ff --allow-unrelated-histories animals/main   # exit 1
git -C $P status --porcelain=v1 | cut -c1-2 | sort | uniq -c
#  674 A
#  282 AA
```

- All 282 conflicted files hold markers: **1,468 conflict hunks** in total.
- Conflicts by area:

| Area | Conflicted files |
|---|---|
| src/server/app/services | 62 |
| src/server/app/model | 32 |
| src/server/common | 27 |
| src/server/app/engine | 21 |
| src/server/app/bridge | 18 |
| src/server/app/shared | 16 |
| src/server/app/docs | 15 |
| root files | 14 |
| src/client/stylesheets | 9 |
| src/server/app/lib | 8 |
| others | 60 |

- The 14 root files include `package.json`, `package-lock.json`, `Dockerfile`, `webpack.config.js`, `eslint.config.js`, `vitest.config.js`, `playwright.config.js`, `README.md` and `AGENTS.md`.
- 3 of the conflicts are inside prototype-owned service folders (`services/transporters/**` and the like).
- This matches `git-multi-upstream.md` (282 AA, 674 A), now confirmed at today's HEADs.
- Merging this way means one side loses every one of those 282 files, every week, for good. Aborted.

## 3. The path-scoped import

### Manifest

The manifest is `upstreams.json`, committed in the spike copy:

- plants: `mode: "merge"`. It owns everything, as today.
- animals: `mode: "import"`, with:
  - `pinned` (the animals SHA last imported)
  - `paths`: `src/server/app/sets/live-animals/**` and `src/server/app/routes-live-animals.js`
  - `addOnly`: 38 animals-only platform files
  - `driftReport` globs

The `addOnly` list was not picked by hand. It is the set's import closure into files the prototype does not have. The closure is computed with grep and awk:

- seeds: the 351 non-test set files plus the routes file
- followed: relative imports
- reached a fixed point after 4 iterations

It includes:

- cdp-uploader (5 files)
- document-uploads (4)
- document-types, certification-purposes, import-reason-purpose and transport-reference (2 each)
- 4 persistence/real files
- backend-client (2)
- frontend-url, ins-address-book-urls, table-cells, remove-action-button and visually-hidden-text
- `services/transporters/wire-types.js`, which sits inside the prototype-owned transporters folder

The allow-list is 40 regexes in `mu-work/allow.regex`.

### Per-path algorithm

The same loop ran for both runs. It is shown here as a script; it ran as one inline command.

```bash
NEW=$(git rev-parse animals/main); BASE=<pinned or empty>
paths = (ls-tree BASE ∪ ls-tree NEW) filtered by allow.regex
for f in paths:
  b=BASE:f  n=NEW:f  o=HEAD:f          # blob ids, empty if absent
  b == n            -> skip  (report "local-edit-kept" if o != n)
  o == n            -> skip  (already the same)
  !b &&  n && !o    -> add
  !b &&  n &&  o    -> CLASH add/add   (git merge-file with an empty base)
   b && !n          -> delete if o == b; CONFLICT if prototype changed it
   b &&  n && o==b  -> update
   b &&  n && !o    -> CONFLICT (deleted in prototype, changed upstream)
   b &&  n          -> git merge-file -L prototype -L animals-base -L animals-new HEAD:f b n
then: write NEW into "pinned", stage, commit
```

Nothing here depends on history: no merge-base, and no ancestry between the prototype and animals. A squashed sync PR cannot break it. That avoids the failure today's plants sync is suffering after PR #35 (section 5).

### Run 1: first import at `c4f43d44`

```text
paths 538
538 add
```

All 538 paths were added cleanly: 499 set files, 1 routes file and 38 add-only files. The spike commit `342563f5` changed 539 files (+73,370 −1), the pin included.

### Between runs

The designer commit in the prototype (`dd68c6e1`) made three edits to imported files:

- origin copy `title`: 'Origin of the import' to 'Where is the consignment coming from?'
- origin `regionCode.hint`: reworded
- a comment line added to `commodities/copy/copy.en.js`

The throwaway animals commits on top of `c4f43d44`:

| Commit | Change | Files |
|---|---|---|
| `d6f16146` | origin copy: `title` (overlaps the designer edit) and `noResults` (does not) | set only |
| `8245138e` | new `trimmedAnswer` export in `shared/kit.js`, imported by `origin/validate.js` | set and platform |
| `951e69d9` | new platform service `services/region-lookup/index.js`, a new set file `origin/region-label.js` that imports it, and deletion of the set test `journey-strip.test.js` | set and platform |

### Run 2: base `c4f43d44`, new `951e69d9`

```text
local-edit-kept  .../features/commodities/copy/copy.en.js
delete           .../features/journey-strip.test.js
CONFLICT content .../features/origin/copy/copy.en.js
add              .../features/origin/region-label.js
update           .../features/origin/validate.js
```

The one conflict is exactly the overlapping line. The upstream `noResults` change merged around it, and the designer's `hint` edit was kept:

```diff
 export const copy = {
+<<<<<<< prototype
   title: 'Where is the consignment coming from?',
+=======
+  title: 'Country of origin of the import',
+>>>>>>> animals-new
   country: {
...
-    noResults: 'No countries found'
+    noResults: 'No matching countries'
```

It was resolved to the designer's wording, with the pin moved to `951e69d9` (spike commit `3108a126`). A third run against the same SHA is a no-op, because `b == n` for every path.

So the git mechanics are sound and pleasant to review. Every conflict sits in a file the journey owns, and it is small.

## 4. Drift: why a clean import is not a working set

### Platform the set imports, after run 1

- The set's production files import **57 platform modules** that the prototype already has. **40 of them differ** from the prototype's copies (`mu-work/platform-deps-diff.txt`).
- Static named-import check (`mu-work/export-check.txt`):
  - It covered 1,033 distinct (module, name) pairs imported by the imported files.
  - Restricted to production importers (no `*.spec.js`, `fit/` or test-support files), **28 named imports in 37 files point at an export the prototype's platform lacks, across 17 modules.** Under ESM, a missing named export is a link error, so the server would fail when the module loads. That is inferred from ESM rules, not booted.
  - Examples:
    - `shared/kit.js` lacks `readDateAnswer` and `dateTextOf`
    - `shared/render-macro.js` lacks `renderMacro`
    - `engine/index.js` lacks `isStaleConcurrencyRefusal`
    - `engine/journey.js` lacks `amendableJourney`
    - `flow/navigation.js` lacks `askingPagePath`
    - `flow/dispatch.js` lacks `validationOf`
    - `lib/validate/index.js` lacks `pageValidation`, `hasErrors` and `isoDateFromDateParts`
    - `bridge/applicability.js` lacks `appliesForGateValue`
    - `services/countries/index.js` lacks `UNITED_KINGDOM` and `UNITED_KINGDOM_CODE`
    - `engine/persistence/session.js` lacks 3 cookie exports
    - `services/transporters/index.js` lacks `partiesFor`, `saveTransporter`, `parties`, `APPROVED`, `NEW`, `COMMERCIAL` and `PRIVATE`
  - The check reads only `import { … } from`. Namespace imports such as `import * as kit` in `origin/controller.js` are not checked, so the real gap is at least this size.
- **The transporters clash.**
  - The prototype owns `src/server/app/services/transporters/**` (overrides.json `ours`). On main it holds `client.js`, `contract.json`, `index.js`, `stub.js` and a test.
  - The animals set imports `services/transporters/index.js` 10 times, with a different API, and `services/transporters/stub/index.js` twice. That file does not exist in the prototype.
  - The import put `wire-types.js` inside the prototype-owned folder.
  - So two owners claim one folder. Either the prototype's stub service is renamed (it is used by the plants-working and routing releases), or the animals service is moved, which is an upstream change.
- The set's own tests would also fail in the prototype. 156 named imports in set fit specs come from `fit/live-animals-journey.js`, which is outside the set and not imported. Unit tests import animals-only test-support helpers (`engine/test-support.js` lacks `commodityLine`, `amendmentOpened` and others).
  - The sync's own checks (`checks.js`: `npm ci`, lint, `npm test`, `test:fit`) would go red.
  - So would the CI boot check, unless the set's tests are excluded.
- Platform drift between the prototype and animals at `c4f43d44`, outside the allow-list, under `src/server/app`, `src/server/common`, `src/client`, `src/config` and `package.json` (`mu-work/run1-drift.txt`):
  - 242 files differ, 153 of them non-test
  - 94 files exist only in animals
  - 677 files exist only in the prototype (plants sets and prototype-owned files)

### Run 2: half-changes

```text
d6f16146 origin copy changes                         | imported:1 not-imported:0
8245138e origin trims answers via shared kit helper  | imported:1 not-imported:1
    NOT IMPORTED: src/server/app/shared/kit.js
951e69d9 region lookup service, new set file, ...    | imported:2 not-imported:1
    NOT IMPORTED: src/server/app/services/region-lookup/index.js
```

After run 2:

- `origin/validate.js` imports `trimmedAnswer`, which the prototype's `shared/kit.js` does not export.
- `origin/region-label.js` imports `services/region-lookup/index.js`, which is missing.

The git import was clean, and the set got worse. This is the normal case, not a contrived one. `git-multi-upstream.md` measured that 58 of 73 real animals commits that changed the set since 23 Sep also changed the platform (79%). The report above is the drift report a real tool should print on every run: each commit split into its imported and non-imported halves, plus a link check of the imported files.

## 5. How the import and the plants sync interact

Here the plants merge step of `sync:upstream` ran on top of the animals import (`3108a126`), compared with the same merge on plain prototype main:

```bash
git -C $P remote add upstream <scratchpad>/src/trade-imports-plants-frontend
git -C $P fetch upstream main --no-tags            # upstream/main = 3ae50902
git -C $P merge-base HEAD upstream/main            # 2466185f (7 Oct)
git -C $P merge --no-commit --no-ff upstream/main  # exit 1
```

| Merge | Unmerged paths before overrides.json rules |
|---|---|
| plants into prototype main (baseline) | 129 |
| plants into prototype main plus the animals import | 133 |

The 4 extra paths are all add/add on add-only files:

```text
AA src/server/app/services/http/dependency-error.js                (plants +8 −7 vs animals)
AA src/server/app/services/persistence/records/real/http/send.js   (+20 −11)
AA src/server/app/services/reference-data/request.js               (+23 −25)
AA src/server/common/helpers/backend-client/backend-dependency.js  (+1 −1)
```

plants-frontend added all four on 27 Nov in `a586ba07`, "EUDPA-819: publish dependency, request and journey metrics with dot-case names (#170)". That is the same platform work landed in both repos with different content, as `platform-parity.md` describes.

The add-only class is therefore unstable. Any animals-only platform file can become a shared file the next time plants ports the same feature. The tool must then decide who owns it: drop it from `addOnly` and let plants win, which may break the set, or let animals win, which may break plants.

The baseline 129 also confirms the squash-merge problem:

- The merge base is still `2466185` (7 Oct), because sync PR #35 (`2a34ca0`) was squash-merged.
- `git-multi-upstream.md` reported 66 files still conflicted after the overrides rules on the 30 Nov sync branch.
- The import mechanism above does not have this problem, because it records a SHA, not ancestry.

## 6. What making sync:upstream handle N upstreams would take

Today, `scripts/sync-upstream` (1,490 lines with tests) is written for one upstream:

- `git.js:9-12` hard-codes `UPSTREAM_URL`, the remote name `upstream` and `PROTOTYPE_REPO`.
- `fetchUpstreamMain`, `upstreamAlreadyMerged`, `mergeUpstream` and `mergedCommitLog` all name `upstream/main`.
- `sync.js` names the branch `sync/upstream-<date>` and the PR "Sync upstream/main".
- `rules.js` knows three rules: deleted, ours and patched-by-default.

| Change | Where | Size |
|---|---|---|
| A manifest (`upstreams.json`, or an `upstreams` key in overrides.json): name, url, ref, mode, pinned, paths, addOnly | new file, plus overrides.test.js consistency checks | S |
| Pass remote, URL and ref in as parameters instead of constants. One `ensureRemote(name, url)`. `fetch(ref)`. A commit log over `pinned..new` for import mode | git.js | S |
| `import.js`: the per-path three-way algorithm from section 3 (about 120 lines), on `git ls-tree`, `git cat-file` and `git merge-file`, plus pin update and tests on a fixture repo | new | M |
| A new rule, `imported:<name>`. In the plants merge, an imported path keeps our side, as `ours` does. When plants adds a path an import owns (the 4 AA above), report `owner-clash` instead of resolving it silently. Precedence: deleted, then ours, then imported, then patched | rules.js, sync.js applyOverrideRules | S |
| Drift report: per-commit imported and non-imported split; a link check of imported files (missing files and missing named exports); a count of platform modules the set imports that differ | summary.js, plus a small resolver | M |
| Checks: the existing `npm ci`, lint, `npm test` and `test:fit` run unchanged, but go red until the platform converges. An import-only PR needs a way to exclude the imported set's own tests, or it is always red | checks.js, vitest and playwright config | S |
| One branch and one PR per upstream: `sync/<name>-<date>`, titled by upstream; `--upstream <name>` on the CLI; a workflow matrix | sync.js, sync-upstream.yml | S |
| Mounting: a new set needs a line in `src/server/prototype-sets/index.js` (prototype-owned), plus the chooser and seed. A manual, one-off step per journey | prototype-sets | S |
| Outside the script: `repos.json:106` `upstream` as a list; tim `constants/repos.js` and `workspace/setup.js` for N remotes; `tim prototype setup`; the hand-off tooling, which targets plants-frontend only (proto-mechanics.md); docs | workspace | M |

Total: about 2 to 3 days for the script and its tests, plus about 1 to 2 days for the workspace, tim and hand-off generalisation. This is my estimate, not measured.

**It is worth having only after the platform converges.** While the two `src/server/app` platforms differ, every import is a clean git run followed by a hand port of the platform half: 17 modules and 28 exports today, plus the transporters folder. That port is the real cost, and it recurs. Once the platforms match, or the platform becomes one package, the same tool keeps a multi-journey prototype in sync cheaply, and `addOnly` shrinks to near zero.

**Before any of this, fix the plants sync.** Turn off squash merges for sync PRs, or move plants to the same pinned-SHA import. Today's single-upstream sync already re-conflicts every week because of the squashed PR #35.

## 7. Verified and inferred

**Verified by running commands:**

- the naive merge counts
- run 1 and run 2 outcomes and the conflict text
- the closure and allow-list
- the 57/40 platform-dependency comparison
- the 28/17 missing-export count (static)
- the half-change split
- the 129 versus 133 plants merge comparison, with the 4 clash files and `a586ba07`
- the transporters folder contents

**Inferred, not verified:**

- that the set fails at module load (ESM link rules, not booted)
- that the namespace imports hide more gaps
- that the tests and `test:fit` go red
- the effort estimates in section 6
