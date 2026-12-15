# Keeping dependencies up to date

How the trade imports repos keep their npm, Maven and GitHub Actions
dependencies current. Every step here can be done by hand. Scheduled
nightly jobs (a Claude Code session) do the same work out of hours, under
the rules in [`.claude/rules/nightly.md`](../.claude/rules/nightly.md).

The packages, sets, holds and approvals all live in
[`config/dependency-sets.json`](../config/dependency-sets.json).

## Where updates come from

- **Dependabot** raises pull requests in each repo: npm daily, Maven
  weekly, and GitHub Actions. Do not edit a repo's
  `.github/dependabot.yml` by hand. Generate it with
  `tim deps dependabot <repo> --write`, and check it with `--check`.
- **The cooldown.** No repo installs a release published in the last 7
  days (`defaults.cooldownDays`, npm's `min-release-age`). A brand new
  release waits a week before anyone takes it.
- **Drift.** `tim deps drift` lists what each repo could move to from its
  `origin/main` manifests. `tim deps drift --maven` does the same for the
  Java services. It changes nothing.

## Two merge policies

`tim deps policy <package> --from <version> --to <version> --repo <repo>`
says which one an upgrade takes.

| Policy | Covers | Merge when |
|---|---|---|
| `ci-is-enough` | minors and patches of most packages | every check is green, "E2E Tests" included |
| `changelog-driven` | govuk-frontend at every version, every major, 0.x minors, prereleases and Spring Cloud release-train steps | every check is green and every row of the evidence table is clean |
| `held` | a version a hold covers | do not move to it |

A changelog-driven pull request carries an evidence table, with a row for
every changelog item between the old version and the new one:

| Changelog item | Outcome | Evidence |
|---|---|---|
| Rename `govukFoo` to `govukBar` | applied | `grep -rn govukFoo src/` finds nothing |
| New `govuk-baz` modifier | not applicable | we use no `govuk-baz` |
| Header layout changes | needs a person | visual change to every page |

A row is clean when it is "applied", with a search for the old form that
now finds nothing, or "not applicable", with the reason. "Needs a person"
is never clean. `tim deps evidence` records, recounts and renders the rows
(`add`, `recount`, `render`). For govuk-frontend, `tim govuk add-evidence`
and `tim govuk render-evidence` do the same.

## Sets

A set is packages that must move together.

- **Repo-scoped sets** (eslint, vitest) move together inside one repo.
  Dependabot groups them.
- **Cross-repo sets** (govuk-frontend, Playwright, Node) move in every repo
  on one version, on one branch name (CLAUDE.md rule 2). Dependabot ignores
  them. Merge every repo's pull request in the same session, or none:
  wait until all are green, then merge them one after another.

## Holds

When one package breaks a Dependabot group, hold it back rather than leave
the group red.

1. `tim deps hold <package> --versions <range> --repo <repo> --reason "..."
   --failing-test "..." [--clashes-with <package>] [--link <url>]`
2. `tim deps dependabot <repo> --write` for each repo it lists.
3. Raise both in pull requests on one branch name: this workspace first,
   then each repo.

`tim deps holds` lists the holds. A hold also blocks Dependabot's security
updates in its range, so check for a fix yourself with
`tim deps versions <package>`. Once a new release passes the failing test,
`tim deps lift <package>` and regenerate each repo's Dependabot config.

## Audit allowlist entries

When the Security audit fails on an advisory whose fix is still inside the
cooldown, or has no fix the repo can take, no bump turns it green. Allow
it for a short time:

- Fix inside the cooldown: `tim npm audit allow --run-id <ticket> --repo
  <repo> --ghsa <GHSA> --reason "..." --owner "<name>" --until-installable`
- No fix the repo can take: the same with `--expiry-days 7`, and
  `--blocked-by "<parent> pins <range>"` when a fixed release exists.
  Renew it while the fix still cannot be taken.

Once the fix can be installed, bump the package and remove the entry with
`tim npm audit remove --run-id <ticket> --repo <repo> --ghsa <GHSA>`, in
the same pull request.

## Approved changes

Some upgrades need a change that alters what the code does, such as a
build config change a new major needs. A person can approve one such
change in advance by adding an entry to `approvedChanges` in
`config/dependency-sets.json`, through a reviewed pull request. An entry
names the package, the version range, the repos, exactly what change is
approved, a fixed string (`inPlacePattern`) that shows the change is in,
who approved it, when and why.

- `tim deps approvals <package> --to <version> --repo <repo>` lists the
  entries that cover one upgrade.
- The upgrade makes that change and nothing more. Its evidence row is
  "applied", names the approver and date, and
  `tim deps evidence count <repo> "<inPlacePattern>"` must find it at least
  once.
- Remove the entry in its own pull request once no upgrade it covers is
  left.

## Merging safely

- Squash merge: `gh pr merge <number> --repo DEFRA/<repo> --squash`.
  Delete the branch only after the merge. The plants prototype takes merge
  commits only (`--merge`).
- **A repo that deploys** (one with a file under `environments/dev/` in
  `DEFRA/cdp-app-deployments`, which is every service repo) deploys to dev
  on each merge. Merge one pull request at a time across all of them.
  Before the next merge, wait for the Publish run to go green, the dev
  deployment to appear, and 20 minutes more for the deployment's test runs.
- **A repo that does not deploy** (this workspace, `trade-imports-ins-tests`,
  `trade-imports-performance-tests`, `trade-imports-schemas`) merges on
  green with no wait.

## Doing it by hand

1. Read the state: the morning report and `tim deps drift --fetch`.
2. For each upgrade, run `tim deps policy` to get its policy. Skip a
   `held` version.
3. Branch from `origin/main` as `chore/EUDPA-XXXX-<slug>`, with the same
   name in every repo the change touches.
4. Make the upgrade:
   - npm packages: the `npm-upgrade` skill, or `tim npm upgrade` by phase
     (see `tim npm upgrade --help`)
   - govuk-frontend: the `govuk-upgrade` skill, or `tim govuk start` then
     `tim govuk apply`, one version at a time
   - a green Dependabot pull request: use it as it is
5. For a changelog-driven upgrade, record a row for every changelog item
   and put the table in the pull request description.
6. Watch CI with `gh pr checks <number> --repo DEFRA/<repo> --watch`. Fix a
   red test (CLAUDE.md rule 6).
7. Merge as "Merging safely" says.

## Where to see the state

- [`reports/dependency-updates.md`](../reports/dependency-updates.md): the
  morning report, with what needs a person, what merged, what waits (holds,
  cooldowns, allowlist entries) and the drift per repo.
- `tim deps drift` and `tim deps holds`: the live picture.
