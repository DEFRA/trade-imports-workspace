# GitHub Actions — Best Practices

Applies to every repo in the trade-imports workspace. Covers the publish-HTML-report-to-`gh-pages` story (E2E + Lighthouse), the checkout-depth knobs that interact with it, how a pipeline calls a repo's tests (§7), how to read a red or missing E2E or Lighthouse check (§8), the rule that protects `main` (§9), how to rebuild a published commit with a hotfix (§10), where branch images are published (§11), and how to pin an action (§12). Broader CI standardisation (e.g. `cdp-build-action` conventions, conventional-commits migration) is out of scope here.

---

## 1. Use the workspace reusable `e2e-tests.yml` — don't re-implement

E2E publishes go through the workspace-level reusable workflow at `DEFRA/trade-imports-workspace/.github/workflows/e2e-tests.yml`. Per-repo callers stay thin:

```yaml
jobs:
  e2e:
    uses: DEFRA/trade-imports-workspace/.github/workflows/e2e-tests.yml@main
    with:
      branch: ${{ github.head_ref || github.ref_name }}
```

The reusable workflow:

- Spins up the workspace stack via `tim docker up --branch <name>` (after `npm ci` in `tim/`) so the same branch tag drives all linked service images. `tim docker up` also stages the repo-owned init scripts (backend Floci init, tests-repo mongo seeds), sparse-fetching them from GitHub on the same branch (falling back to `main`) since CI checks out only the workspace repo.
- Shards Playwright × 3, merges blob reports, publishes the HTML report to `gh-pages` at `e2e/<branch-tag>/`.
- Runs the k6 smoke run of `trade-imports-performance-tests` beside the shards, by calling that repo's `smoke.yml` on a runner and stack of its own. A breached threshold fails the workflow, so the caller's E2E check fails too.
- Outputs `report-url` so the caller can comment on the PR.

If you find yourself copying the publish step into a new repo's own `gh-pages` job, stop and call the reusable workflow instead.

---

## 2. One `gh-pages` branch per repo; namespace per-feature-branch under subdirectories

The publish layout is **one** `gh-pages` branch per repo with per-PR previews living at `e2e/<branch-tag>/` (and `lighthouse/<branch-tag>/` on frontend). Concurrent PRs coexist as sibling subdirectories on a single branch.

Do **not** introduce additional `gh-pages-*` git branches (one per PR, etc.) — `peaceiris/actions-gh-pages@v4` is configured with `keep_files: true` to preserve sibling subdirectories on every publish, and that mechanism only works on a single shared branch.

```yaml
- name: Deploy to GitHub Pages
  uses: peaceiris/actions-gh-pages@v4
  with:
    github_token: ${{ secrets.GITHUB_TOKEN }}
    publish_dir: ./report/playwright-report
    destination_dir: e2e/${{ steps.branch-tag.outputs.tag }}
    keep_files: true        # preserves sibling PR previews
```

---

## 3. Retention is enforced in the shared cleanup workflow — don't opt out

`gh-pages` retention is handled by `DEFRA/trade-imports-workspace/.github/workflows/cleanup-e2e-reports.yml`. Three jobs route by input:

| Job | Trigger | Effect |
|---|---|---|
| `cleanup-branch` | PR closed (`head-ref` populated) | Deletes `e2e/<tag>/` **and** `lighthouse/<tag>/` for that branch. |
| `cleanup-stale` | Daily schedule (`head-ref == ''`, `mode == ''`) | Deletes any `e2e/*/` or `lighthouse/*/` whose last commit is older than 7 days. |
| `truncate-history` | Manual `workflow_dispatch` with `mode: truncate` (iteration 1) | Orphan-resets `gh-pages` history while preserving HEAD files — reclaims pack-size growth that HEAD-only pruning leaves behind. Promoted to a weekly schedule once the canary has been observed. |

Per-repo callers stay thin:

```yaml
jobs:
  cleanup:
    uses: DEFRA/trade-imports-workspace/.github/workflows/cleanup-e2e-reports.yml@main
    with:
      head-ref: ${{ github.head_ref || '' }}
```

If a repo needs different retention than the shared workflow, raise a follow-up rather than forking the cleanup logic.

---

## 4. `concurrency: pages-${{ github.repository }}` for every job that touches `gh-pages`

Every job that pushes to `gh-pages` — Lighthouse publish, the cleanup workflow's orphan-reset, the security scan — shares the **same** concurrency group:

```yaml
concurrency:
  group: pages-${{ github.repository }}
  cancel-in-progress: false   # never cancel an in-flight publish
```

Splitting the group (e.g. `pages-...-lighthouse`) allows Lighthouse to race the orphan-reset, producing a corrupt force-push. `cancel-in-progress: false` is non-negotiable — cancelling a publish mid-flight would drop a freshly-pushed PR preview before peaceiris finishes the commit.

The one exception is the E2E report publish (`e2e-tests.yml`'s `deploy-report`), which runs on every PR. GitHub keeps at most one job waiting in a group and cancels the older one waiting, so in the shared group a PR whose report arrived while two others queued showed a cancelled, red `deploy-report`. It uses a group per branch instead, `pages-${{ github.repository }}-e2e-<branch>`, and makes it safe two ways:

- It retries the publish up to three times. Two branches' pushes can race, and the later one is refused as not a fast-forward; peaceiris clones `gh-pages` afresh on each attempt, so the retry lands on top. Each branch writes only its own `e2e/<tag>/`, so nothing clashes.
- Every orphan-reset pushes with `--force-with-lease` against the commit it read, never `-f`. A report that landed after the reset's checkout makes the reset fail instead of wiping the report, and the next run prunes.

Caller-side concurrency (e.g. `lighthouse-${{ head_branch }}` to debounce a workflow_run trigger) is fine **at the workflow level**; the `pages-${{ github.repository }}` group must still scope the publishing job.

---

## 5. `fetch-depth: 1` for non-`gh-pages` checkouts; `single-branch: true` when you must use `fetch-depth: 0`

GitHub Actions clones the whole repo by default at depth 1. Most jobs in this workspace don't need more than that. Two jobs across the repos genuinely do, both because they call `anothrNick/github-tag-action` (via `DEFRA/cdp-build-action/build@main`) to compute the next semver tag, which runs `git fetch --tags --unshallow`:

- `publish-hotfix.yml`
- `sonarcloud.yml`

For those, the existing `fetch-depth: 0` stays — but always add `single-branch: true` so the checkout doesn't pull `gh-pages` (or any other branch) into the runner:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
    single-branch: true     # don't fetch gh-pages or other branches
    # Depth 0 is required for branch-based versioning
```

`single-branch: true` is supported on `actions/checkout@v4` and later — no version bump needed.

For everything else (regular PR checks, publish-branch, the workspace E2E reusable, `lighthouse.yml` checkouts of workspace and frontend), the default depth of 1 is correct — do not add `fetch-depth: 0`.

---

## 6. `peaceiris/actions-gh-pages` is a single-maintainer dependency — accept it with an exit ramp

We use `peaceiris/actions-gh-pages@v4` in two places (`e2e-tests.yml`, `lighthouse.yml`) because the first-party `actions/upload-pages-artifact` + `actions/deploy-pages` pair replaces the entire branch on every publish — incompatible with our multi-subdirectory layout for concurrent PR previews.

`peaceiris/actions-gh-pages` is Marketplace-listed, actively maintained, and has been the de-facto community standard for years, but it is single-maintainer. The exit ramp is built into the cleanup workflow's `truncate-history` job, which uses plain `git` commands (no `peaceiris` call). If the action is ever abandoned, we can swap the publish step for a hand-rolled `git push` using the same primitives the cleanup job already exercises.

Do not introduce additional third-party publish actions. Keep `peaceiris/actions-gh-pages@v4` everywhere it's used so the upgrade story stays one decision.

---

## 7. A pipeline calls a named npm script

A workflow runs a repo's tests through one named script, such as `npm run test:ci`, and appends only the arguments that change per run, such as `--shard=$i/3`. The script owns the config file, grep filters, retries and reporters, so the contract lives in the `package.json` of the repo that owns the tests.

```yaml
# bad — the workflow knows the tests repo's config file and flags
- run: npx playwright test --config=playwright.ci.config.ts --grep @smoke --reporter=blob

# good
- run: npm run test:ci -- --shard=${{ matrix.shard }}/3
```

Inside `package.json`, build related scripts from one private base script plus the difference, rather than copying the full command: `_e2e` is `playwright test`, and other scripts call `npm run _e2e -- <difference>`.

---

## 8. Reading a red or missing E2E or Lighthouse check

A red check on a PR is a failure to fix (see `CLAUDE.md` rule 6). These are the CI causes that look like a code defect but are not. Rule each one in or out first, with evidence.

**No run at all for a push.** Check `gh pr view <n> --json mergeable,mergeStateStatus`. `CONFLICTING` or `DIRTY` means GitHub cannot build the merge ref, so every `pull_request` workflow is skipped without a word. An empty commit does nothing. Merge `origin/main` into the branch and resolve the conflicts. On a long-lived branch, expect to merge main once per stage.

**A `workflow_run` E2E labelled `main`.** `workspace-e2e-tests.yml` in the tests repo and `lighthouse.yml` in the frontends start `on: workflow_run`. GitHub stamps such a run with the default branch and its head SHA, not the branch under test. The branch tested is `github.event.workflow_run.head_branch`, and the SHA is the triggering run's. Two runs with the same SHA can test different branches. There is no automatic E2E on a push to `main`.

**A `workflow_run` workflow runs `main`'s copy of itself.** It runs the workflow file from `main` against the branch's code. A branch that deletes a file `main`'s workflow calls fails that job, and editing the branch's copy of the workflow cannot help. Keep the file on the branch until the change reaches `main`.

**Under 15 seconds, no `test-results/`.** The tests image is broken, not the suite. A tests-repo branch image publishes even when that branch's own checks fail, so a frontend PR with the same branch name pulls an image that cannot parse. Read the tests repo's `Check Pull Request` run for that branch.

**New specs against an old service.** The stack falls back to `:latest` for every service with no branch-tagged image. When the tests repo and a service repo merge a paired change, the tests merge lands minutes before the service's `:latest` publishes. An E2E that starts in that gap fails like a real defect. Prove it with controls: compare the merge times and the image publish time with the run's start (`gh run list -R DEFRA/<repo> --branch main --limit 10`), and find PRs whose E2E started outside the gap. Failures only in UI or visual specs while every `@mongodb` and `@compose` spec passes point the same way. On a local stack, check the image age with `docker inspect <container> --format '{{.Created}}'`.

**Lighthouse red with "Seed step origin was rejected (400)".** The branch is behind `main`, and `main` changed the seed script or the page it drives. Check `gh api repos/DEFRA/<repo>/compare/main...<branch> --jq .behind_by`. If it is behind, merge `main` in (never rebase a live PR branch) and wait for the re-run before reading the seed script.

**E2E red in seconds, with no Playwright report.** The branch image did not publish, so no E2E ran. The report step marks that a failure, because a skipped check would count as a pass under the main ruleset (§9). Read the `Publish Branch Image` run for the branch and re-run it.

**A re-run went green but the PR still shows red.** `gh run rerun --failed` does not refresh the check run a reporting workflow posted to another repo's PR. Dispatch a fresh run instead, for example `gh workflow run workspace-e2e-tests.yml --repo DEFRA/trade-imports-ins-tests --ref <branch>`. Confirm any outcome with `gh run view <id> --json conclusion`, not the PR rollup.

In a service repo, a dispatched `e2e-tests.yml` run tests the branch but skips its `report-status` job, which reports only for a run started by `Publish Branch Image`. It posts no `E2E Tests`. To post a fresh `E2E Tests` to the pull request, re-run the branch's `Publish Branch Image` instead: `gh run rerun <publish run id> --repo DEFRA/<repo>`.

## 9. `main` takes only a branch that is up to date and green

Every repo protects `main` with one repository ruleset, `Protect main branch`. It blocks deletion and force-pushes, and requires named checks to pass on a branch that is up to date with `main`. [`config/main-branch-rules.json`](../../config/main-branch-rules.json) lists each repo's required checks.

**Why.** A pull request's checks test its code merged with `main` as it stood when they ran. Two pull requests can each go green, touch different lines, and still break `main` together. Without the up-to-date rule, the second merges on a stale green. That happened on 11 November 2026: the animals backend's `main` stopped compiling, and no release could publish.

**What it asks of you.**

- When `main` moves, your pull request shows "This branch is out-of-date". Press **Update branch** (or `gh pr update-branch <n>`), then wait for the checks to go green again.
- Merge `main` in. Never rebase a live pull request branch.
- An admin can still merge past the rule, through the pull request only. Use it for an emergency, and say why on the pull request.

**Choosing a required check.** A required check must report on every pull request, including Dependabot PRs and drafts. A check that never reports blocks the pull request for good. A check that is skipped counts as passed.

- Require the job that builds and tests the repo, plus `E2E Tests` where the repo has it.
- Never require a check that a path filter or a job `if:` can stop from being created.
- `E2E Tests` is posted by the workspace's `report-e2e-status` action. It reports skipped for Dependabot, whose image publish is skipped. It reports a failure when the image publish failed.

**Known gaps.**

- A pull request from a fork never gets `E2E Tests`, so it waits for an admin.
- An `E2E Tests` check left in progress by a cancelled run blocks the merge until `Publish Branch Image` or `E2E Tests` is re-run for the branch.
- A pull request taken out of draft can stay blocked with "E2E Tests: Expected — Waiting for status to be reported" while `E2E Tests` has passed on its head, and `gh api graphql` lists the check as required and passed. A re-run of `Publish Branch Image`, which posts a fresh `E2E Tests`, does not clear it. An empty commit does (`git commit --allow-empty`, then push): the required checks then report on a new head. Seen on `trade-imports-ins-frontend` #130.
- A pull request opened with `GITHUB_TOKEN` (the plants prototype's upstream sync) starts no workflows, so its required checks never report.

**Changing the rule.** Edit `config/main-branch-rules.json` first, then apply it with `gh api -X PUT repos/DEFRA/<repo>/rulesets/<id>`. A repo with no ruleset yet gets one with `gh api -X POST repos/DEFRA/<repo>/rulesets`, its body copied from a sibling's ruleset with the repo's own checks from the config. Check the result with `gh api repos/DEFRA/<repo>/rules/branches/main`. Keep **Update branch** turned on (`allow_update_branch`) in every repo.

---

## 10. Rebuilding a published commit: the hotfix branch needs a commit of its own

Sometimes a service needs a fresh image with no code change, for example to pick up a patched base image. `publish.yml` runs only on a push to `main`. `publish-hotfix.yml` can be started by hand, but `DEFRA/cdp-build-action/build-hotfix` refuses to run on `main`, so start it on a branch.

Give that branch at least one commit that is not on `main`:

```bash
git checkout -b fix/EUDPA-XXXX-rebuild origin/main
git commit --allow-empty -m "fix(EUDPA-XXXX): rebuild on the patched base image"
git push -u origin fix/EUDPA-XXXX-rebuild
gh workflow run publish-hotfix.yml --repo DEFRA/<repo> --ref fix/EUDPA-XXXX-rebuild
```

**Why.** The action gets its version from `anothrNick/github-tag-action`. When the branch's head already has a version tag, which is true of any commit `publish.yml` has published, the tag action logs `No new commits since previous tag. Skipping...` and returns that tag. The action builds anyway and pushes the new image to ECR and Docker Hub under the existing version, replacing the image published there. Two different images have then shipped as one version, and a running service only gets the new one when that version is deployed again. With a commit of its own, the branch gets a new pre-release version (`<next patch>-<branch>.0`) and the published version stays as it was.

**Check the version before you deploy.** Read it from the run log:

```bash
gh run view <run-id> --repo DEFRA/<repo> --log | grep -E "Skipping|naming to docker.io"
```

If it says `Skipping`, the image went out under an existing version. Deploy that version again everywhere it runs, and check each service's startup log rather than its version number.

Refusing to publish over an existing version is a fix for `DEFRA/cdp-build-action`, which the CDP platform team owns.

---

## 11. Branch images go to Docker Hub only

Every service repo's `publish-branch.yml` calls the workspace reusable `.github/workflows/publish-branch.yml` on each pull request push. It publishes one multi-arch image to Docker Hub (`defradigital/<repo>`), tagged with the sanitised branch name. Each push moves the tag to the new image.

ECR gets no branch images. Its tags are immutable, so a branch tag could not move, and nothing reads a branch image from ECR.

Everything that reads a branch image reads Docker Hub: `tim docker up --branch` (`tim/src/stack/start.js`), the workspace `e2e-tests.yml` tests-image probe and the repos' `lighthouse.yml`.

Release images from `main` go to ECR through each repo's own `publish.yml`. The branch workflow does not touch them.

---

## 12. Pin every action to a commit SHA

A tag such as `@v7` or a branch such as `@master` can be moved to other code at any time, with no pull request. That is how the tj-actions compromise reached the repos that used it. A branch is also not a release, so Dependabot cannot propose a move to it or apply its cooldown.

- **A third-party action** is pinned to the full 40-character commit SHA of a release, with that release in a comment on the same line. Dependabot's `github-actions` ecosystem reads the comment and moves the SHA and the comment together, after the cooldown.
- **`@main`** is allowed only for `DEFRA/cdp-build-action`, which follows the CDP platform and which the CDP platform team owns, for this workspace's own reusable workflows and actions (`DEFRA/trade-imports-workspace/.github/...`), which change only through a reviewed pull request here, and for the performance suite's smoke workflow (`DEFRA/trade-imports-performance-tests/.github/workflows/smoke.yml`), which checks out the suite's scripts by branch or `main`, so its workflow file must run from the same branch as its scripts. `actions.mainBranchAllowed` in `config/dependency-sets.json` lists them.
- **A local action** (`uses: ./.github/...`) and a `docker://` image are not covered by this rule. A Docker image follows the pinning rules in [`../dependency-updates.md`](../dependency-updates.md#which-pins-the-bots-move).
- **No commented-out steps.** Delete a step you are not running. A commented-out `uses:` is a pin nobody moves.

```yaml
# bad — a tag and a branch, both moved without a pull request
- uses: actions/checkout@v7
- uses: SonarSource/sonarqube-scan-action@master

# good
- uses: SonarSource/sonarqube-scan-action@df8fcbf68e4d0aa897a60b23717c13dec6bfe079 # v9.0.0
- uses: DEFRA/cdp-build-action/build@main
```

To find the SHA of a release, read the tag with the GitHub CLI: `gh api repos/<owner>/<name>/commits/<tag> --jq .sha`.

`tim deps check <repo> --only action-refs` fails on every `uses:` in `.github/workflows/*.yml` and `.github/actions/**/action.yml` that breaks this rule, naming the file and line.

---

## References

- `.github/workflows/e2e-tests.yml` — the publish source of truth
- `.github/workflows/cleanup-e2e-reports.yml` — retention + history-truncation
- `repos/trade-imports-animals-frontend/.github/workflows/lighthouse.yml` — second publisher (concurrency group must match the E2E publisher)
- `peaceiris/actions-gh-pages` — <https://github.com/peaceiris/actions-gh-pages>
