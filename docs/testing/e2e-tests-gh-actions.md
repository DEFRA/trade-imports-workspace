# E2E tests: GitHub Actions

This page describes how GitHub Actions picks the e2e tests for a pull request, and the scheduled runs in `trade-imports-ins-tests`. What each repo runs is in [`config/e2e-tests-pr-scope.json`](../../config/e2e-tests-pr-scope.json), not here.

For the runs the CDP Portal triggers, see [E2E tests: CDP](e2e-tests-cdp.md). For what domain, suite and service tag mean, see [Test and spec vocabulary](test-and-spec-vocabulary.md).

## Pull requests

Only a repo that calls [`.github/workflows/e2e-tests.yml`](../../.github/workflows/e2e-tests.yml) gets ins-tests e2e tests on its pull requests. [Repos that do not call it](#repos-that-do-not-call-the-workflow) run none. A PR run is e2e only: its shards exclude specs carrying `@a11y`, `@active`, `@dynamics` or `@idm`. The `@idm` specs run in [a job of their own](#the-idm-job) for the repos that ask for them.

For a repo that does, the workflow takes its entry from the scope file and runs it. An entry has two lists:

- `suites`: paths under `tests/` to run, in one command. A suite is a domain's directory (`tests/animals/`) or a test type within it (`tests/animals/e2e/`).
- `tags`: service tags. Tests from any domain carrying one of these run in a second command, after the suites.

Both commands are sharded, and each shard runs both. A caller sets the number of shards with the workflow's `shard-total` input, from 1 to 6. A caller that leaves it out gets 3.

Playwright splits shards by test count, in file order, so with equal shards the slow animals tests all land on shard 1. When every suite runs (`all`) over 3 shards, the workflow weights the shards `9:14:17` through Playwright's `PWTEST_SHARD_WEIGHTS`, so each runs about the same time of tests. The weights come from per-test times in the October 2026 runs. `PWTEST_SHARD_WEIGHTS` is not in Playwright's documentation, and the weights drift as tests are added: re-check the per-shard `Run E2E tests` times every few weeks, and after a Playwright upgrade.

A new push to a workspace pull request cancels that pull request's run still in progress. A caller's run is cancelled by the caller's own concurrency group, not by this workflow.

```json
"trade-imports-animals-backend": {
  "suites": ["tests/animals/", "tests/admin-animals/"],
  "tags": ["@animals-backend"]
}
```

This runs the animals and admin-animals suites, then any other spec tagged `@animals-backend`.

### What an entry can do

- **Several suites**: list as many paths as needed.
- **Nested suites**: a path can go below a domain, such as `tests/animals/e2e/`.
- **Several tags**: list them, and one command runs every spec carrying any of them.
- **Everything**: `"suites": ["all"]`. It stands alone and cannot be combined with tags, since it already runs every test.
- **Tags only**: set `tags` and leave `suites` out or empty (`"suites": []`). Only the tagged tests run, and a shard with none passes.
- **No entry**: a repo missing from the file uses `default`, which runs everything. An entry whose suites and tags are both empty or missing fails the run, such as `{ "suites": [], "tags": [] }` or `{}`.
- **Manual runs**: a manual run of the workflow in the workspace repo takes its suites and tags from the run inputs instead of the scope file, under the same rules.
- **The `@idm` specs**: `"idm": true` runs them too, in a job of their own (below). An entry without `idm` runs none.
- **Characters**: a suite is `all`, or a path under `tests/` of letters, digits, `.`, `_`, `-` and `/`, with no `..`, and a tag is `@` and letters, digits, `_` or `-`. Each reaches `docker run`, and the tags a `--grep` pattern, so anything else fails the run.

### The `@idm` job

The `@idm` specs sign in through the INS auth service, so they need the stack's opt-in `idm` and `auth` profiles, which the shards' stack leaves out. For an entry with `"idm": true`, the workflow's `idm` job starts its own stack with `tim docker up --with idm --with auth`, every default profile plus those two, and runs them once, unsharded, through `npm run test:docker-compose:idm:ci`. The `resolve` job reads the entry with `tim ci idm`, so for an entry without it the `idm` job shows as skipped and takes no runner.

- The auth service publishes no image until its `main` does, so the job checks out `trade-imports-auth` into `repos/` on the same branch name, or `main`, and the `auth` profile builds it. For the same reason the auth service's own caller runs on its pull requests directly, as the workspace's run does; every other service caller runs once its branch image publishes. It reports the same E2E Tests check through `report-e2e-status`, which reads the pull requests from either event.
- The IDM stub, `trade-imports-idm-stub`, is pulled like the other services: its branch image when the stub repo has published one for the branch, else `latest`.
- The repos whose changes can break the sign-in set it: the workspace, the tests repo, `trade-imports-ins-frontend`, `trade-imports-routing-proxy`, `trade-imports-auth`, `trade-imports-idm-stub` and `trade-imports-ins-administration`.
- It doesn't gate merges yet: the job has `continue-on-error`, so a failure shows in the run but leaves the caller's E2E Tests check green. It becomes required when the sign-in leaves `/auth/next`.
- A manual run of the workflow in the workspace repo runs it when its `idm` input is ticked.

A service runs its own suite plus the specs carrying its tag. A missing tag loses extra coverage, never the service's own suite.

A deployment on CDP runs a whole [family](e2e-tests-cdp.md#families) of domains; a PR runs only the domains in its entry, plus tagged specs, to keep PR feedback fast.

`npm run lint` in `trade-imports-ins-tests` fails a spec that carries a service's tag when it sits in a domain that service already runs by path.

### Repos that run everything

These repos run every suite: most through the `default` entry, and the workspace and the tests repo through entries of their own, which also set `idm`. If pull-request run time grows too long, a tag could narrow them instead.

| Repo | Why | Future consideration |
|---|---|---|
| dynamics-gateway | Forwards notification events from the stack to Azure Service Bus; only animals publishes today, but any journey may use it. | `@dynamics-gateway` (to add) — event routing and admin outbox/replay specs. |
| defra-id-stub | OIDC sign-in stub; all four UIs depend on it. | `@defra-id-sign-in` (exists) — sign-in specs in each domain. |
| reference-data | Shared countries and ports; multiple frontends read it. | `@reference-data` (to add) — specs that load countries or ports of entry. |
| stub | Stub for upstream trade-platform and MDM; stack-wide. | `@trade-platform` (to add) — specs that call this repo's trade-platform or MDM endpoints. |
| workspace | Holds the shared e2e workflow and Docker Compose stack. | `@smoke` (exists) — a cheap "stack + front doors" signal (Compose up, minimal journey per domain); not the full e2e suite. |
| ins-tests | Playwright e2e testing suite; holds every domain's specs. | Narrow by changed paths under `tests/` (shared code still runs everything). |

### Repos that do not call the workflow

These repos do not call the workflow, so their pull requests run no ins-tests e2e tests. Having no entry means "run everything" only for a repo that does call it. They still run their own checks, such as unit tests, lint and the SonarCloud scan, where they have them.

| Repo | Why |
|---|---|
| schemas | Shared JSON Schema and JSON-LD contracts, consumed by several services (such as animals-backend and dynamics-gateway). |
| performance-tests | Performance testing suite, separate from the ins-tests Playwright e2e. |
| plants-prototype | Designer prototype, outside the Docker stack. |

### Tagging specs for a service

The `service-tag` skill tags the specs in other domains that a service's pull request should also run, and keeps each entry's `tags` in `config/e2e-tests-pr-scope.json` in step. Ask for "tag specs for `<service>`", or `service-tag` for every entry except `default`. It skips the `default` entry, so the future tags in [Repos that run everything](#repos-that-run-everything) aren't covered.

It reads which services call the service directly from the stack's compose wiring, searches those callers' domains (minus the ones the service already runs by path) for specs that use the service's fixtures, and tags only the ones that exercise it. It skips specs carrying `@a11y`, `@active`, `@dynamics` or `@idm`, which the PR run filters out. How a spec reaches each service, the links the wiring can't show, and the specs ruled out are in [`service-decisions.md`](../../.claude/skills/service-tag/references/service-decisions.md). At the start it asks whether to leave changes unstaged, commit, or branch first, and it never pushes.

### Cross-browser tests

A pull request runs the `@cross-browser` tests in Chromium, with the rest of the e2e specs. The Firefox, WebKit and iPhone runs are not part of a pull request: they run on [CDP](e2e-tests-cdp.md#scheduled-runs).

### The first run of a cross-repo branch can pair old tests with new services

The workflow picks its images by branch tag and falls back to `latest` for each one the branch does not have. It probes Dockerhub three times, so an image that is still building when the job starts is not always lost:

- the `Resolve branch tag` step probes for the tests image, near the top of the job;
- `tim docker up --branch` probes for every service image when it starts the stack;
- `tim docker up` probes for them **again** once the stack is healthy, and recreates any service whose branch image has appeared since, logging `switched to branch (<tag>)` (`tim/src/stack/start.js`, `recheckBranchImages`).

Raise pull requests across several repos on one branch and every repo starts building its branch image at once. The service side recovers by itself: the post-health re-check picks up any branch image published while the stack came up. The tests image is the one to watch, because it is the only one with no second probe. So the failure this produces is always the same shape — `main`'s tests against the branch's services. Those tests assert the behaviour the branch changed, so they fail, and the failures read as though the change is broken.

Tell the two apart by the test titles in the run log. The titles come from the image that ran, so a failure quoting wording the branch rewrote is `main`'s tests, not the branch's. The job also logs its choice, in one of three forms:

- `Tests image: branch (<tag>)` — the branch's own tests ran.
- `Tests image: latest (no branch tag)` — the branch exists in `trade-imports-ins-tests` but its image was not published yet. This is the race.
- `Tests image: latest (no branch <branch> in trade-imports-ins-tests)` — the branch has no tests-repo counterpart at all, so `main`'s tests are the right ones. This is the usual line on a workspace-only or service-only pull request, and it is not the race.

Check that line before reading any failure on the first run of a cross-repo branch. The fix for the middle case is a rerun once the tests repo's `Publish branch-tagged index` is green, not a change to the code. Nothing merges on that first run anyway.

### Dependabot branches with the same name

A PR run tests each service on its branch image when that service's repo has a branch of the same name and an image tagged with it, and on `:latest` otherwise. Dependabot often gives a group the same branch name in several repos, such as `dependabot/npm_and_yarn/<group>`. So one repo's Dependabot pull request can run against another repo's branch image built from an old `main`, and go red for a reason that is not its own. When that happens, comment `@dependabot rebase` on each same-named pull request that is behind its `main` and wait for its "Publish Branch Image" run. Then rebase the red pull request, or rerun its failed E2E if it is not behind. The run also checks out the workspace (tim) and the performance tests at a branch of the same name. A stale same-named Dependabot branch there is fixed by rebasing it alone, with no image to wait for. The nightly deps-fix job does this before it treats a red E2E as real.

## Merging a tests-repo change with its service change

When a change needs a pull request in `trade-imports-ins-tests` and one in a service on the same branch name, merge the service's first. Wait for the service's `Publish` run on `main` to finish, because that run pushes the service's `:latest` image. Then merge the tests-repo pull request.

The tests repo's `main` E2E run pulls each service's `:latest` image when it starts. If both merge together, that run can start before the service's `Publish` has pushed, run the new tests against the old service, and go red. A rerun once `Publish` is green passes.

The nightly digest reports a red tests-repo `main` that started before a paired service's `Publish` finished as "rerun", not "broken".

## Scheduled runs

### Security tests

`trade-imports-ins-tests` runs the ZAP security scans on a schedule, not on a pull request. Its `scheduled-security-scans.yml` calls the workspace's `security-scans.yml`, which runs two scans in parallel, each on its own runner, stack and ZAP session:

- The passive scan uses the bare `security` profile. It runs the specs `test:security` selects: every spec but the opt-in tags (`@a11y`, `@active`, `@dynamics`, `@idm`) and `@visual`.
- The active scan uses the bare `security:active` profile. It runs only the `@active` specs, under each domain's `security/` directory. Pull-request runs exclude them. CDP cannot run this profile.

Neither scan is split into shards: a shard's ZAP would see only part of the site's traffic.

| Profile | Environment | Domains | Schedule | Report folder |
|---|---|---|---|---|
| `security` | docker-compose stack, `main` images | all | 01:00 UTC, Monday to Friday | `security-passive/<date>/` |
| `security:active` | docker-compose stack, `main` images | all | 01:00 UTC, Monday to Friday | `security-active/<date>/` |

Reports are encrypted with `ZAP_REPORT_PASSWORD`; one scan failing does not stop the other's publishing.

Times are in the zone the schedule is set in: UTC here, Europe/London on CDP. In summer, 01:00 UTC is 02:00 in London.

## Keeping this up to date

Change `config/e2e-tests-pr-scope.json` when scope changes, and the skill's `service-decisions.md` when a service's fixtures or decisions change. This page describes the approach, so it needs updating only when the approach changes. The CDP Portal is configured separately, in [E2E tests: CDP](e2e-tests-cdp.md). Nothing keeps the two docs in sync.
