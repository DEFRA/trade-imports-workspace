# Keeping dependencies up to date

How the trade imports repos keep their npm, Maven and GitHub Actions
dependencies current. Every step here can be done by hand. Scheduled
nightly jobs (a Claude Code session) do the same work out of hours, under
the rules in [`.claude/rules/nightly.md`](../.claude/rules/nightly.md).

The packages, sets, holds and approvals all live in
[`config/dependency-sets.json`](../config/dependency-sets.json). Every
`tim deps` and `tim npm audit` command below is described, with its flags,
in [`tim/README.md`](../tim/README.md) and its own `--help`.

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
  Java services. It changes nothing. For npm it sorts every newer release
  into two lists. Newer means newer than the version the repo's lockfile
  installs, so a release a caret range already installs is in neither.
  - **Available, not taken yet**, with the reason: held, inside the
    cooldown (with the date it becomes installable), parked by the
    changelog-driven or cross-repo-sets job, a new major of a cross-repo
    set other than Node (for a person: the cross-repo-sets job moves a
    Node major), the npm version `packageManager` names (the
    cross-repo-sets job moves it with the Node set), or installable for
    less than `defaults.flagAfterDays` days (3), naming the job that takes
    it. The morning report adds a release with a pull
    request already open.
  - **Worth flagging**: installable for `flagAfterDays` days or more, not
    held, not parked and with no pull request open. A job should have
    taken it and has not, so a person looks at why.

  A newer release is not a sign that the jobs are behind. Most of the
  list is inside the cooldown or held on purpose.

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
  them. Merge every repo's pull request in the same session, or none, so a
  set is never left half-moved:
  - wait until every pull request is green at once
  - start only when there is time for every deploying repo's Publish,
    deployment and settle wait (see "Merging safely")
  - merge the repos that do not deploy first, then the ones that do, one
    after another
- **Node** has no npm members, and Dependabot moves none of its pins: the
  Dockerfile's `ARG PARENT_VERSION` (the DEFRA base image tag, such as
  `3.2.13-node26.15.1`, which carries the image release and the Node
  version together), `.nvmrc`, `engines.node`, `engines.npm`, the npm
  version `packageManager` names, setup-node's `node-version` and any
  Markdown line naming the version. The nightly cross-repo-sets job owns
  it, with no person in the loop. `tim deps node status` reads every
  repo's pins, Docker Hub's tags for `defradigital/node` and
  `defradigital/node-development`, and the nodejs.org release index, and
  gives the target. `tim deps node move` writes one repo's pins to it.
  - A move inside one Node major, or to a newer image release on the same
    Node, is `ci-is-enough`: it merges on green CI like Playwright.
  - A release nodejs.org marks as a security release skips the cooldown.
    The pull request, the job's state and the morning report name the
    release and why. While no base image carries it yet, the report lists
    it under "Waiting", and under "Needs you" after `flagAfterDays` days.
    A repo on an older major than the others is checked against its own
    major too: a security release there moves it, on its own major, the
    same way, while its move to the others' line waits.
  - A new Node major is a candidate only once it is even, nodejs.org marks
    it LTS and both base images have it, past the cooldown. It is
    `changelog-driven`: the job records an evidence row for each
    semver-major change and end-of-life deprecation in every major's
    changelog it crosses, the odd major between two LTS lines included
    (`tim deps node status` lists them as `changelogs`). The move also
    takes `@types/node` to the new major. A clean, green move merges. One
    the job cannot make clean is parked, and the job tries again on each
    newer patch or image of that major. It reaches "Needs you" only after
    `runtime.parkedMajorFlagAfterDays` days parked (60). A repo a major
    behind the others moves to their line the same way.
  - By hand: `tim deps node status`, then on one branch name in every repo
    behind, `tim deps node move --repo <repo> --to <tag> --npm <version>`
    and `npm install` for the lockfile, under the npm `packageManager`
    names, tim first.

## Holds

When one package breaks a Dependabot group, hold it back rather than leave
the group red.

1. `tim deps hold <package>` with the range, repos, reason and failing test.
2. `tim deps dependabot <repo> --write` for each repo it lists.
3. Raise both in pull requests on one branch name: this workspace first,
   then each repo.

`tim deps holds` lists the holds. Dependabot proposes nothing in a held
range, security fixes included, so check for a new release yourself with
`tim deps versions <package>`. Try it on a draft pull request that moves
only that package. When the hold's failing test passes there, run
`tim deps lift <package>`, regenerate each repo's Dependabot config and
raise the lift the way the hold was raised.

## Audit allowlist entries

When the Security audit fails on an advisory whose fix is still inside the
cooldown, or has no fix the repo can take, no bump turns it green. Allow
it for a short time:

- Fix inside the cooldown: `tim npm audit allow ... --until-installable`
- No fix the repo can take: `tim npm audit allow ... --expiry-days 7`, with
  `--blocked-by` naming the parent that pins it when a fixed release
  exists. Renew it while the fix still cannot be taken.

Once the fix can be installed, bump the package and remove the entry with
`tim npm audit remove`, in the same pull request.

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
3. Work the Dependabot pull requests:
   - merge a green `ci-is-enough` one as it is
   - fix a red one on Dependabot's own branch
   - if one package in a group explains the red, hold it back (see
     "Holds")
4. For work Dependabot does not raise (cross-repo sets, changelog-driven
   upgrades and Maven majors), branch from `origin/main` as
   `chore/EUDPA-XXXX-<slug>`, with the same name in every repo the change
   touches.
5. Make the upgrade:
   - npm packages: the
     [`npm-upgrade`](../.claude/skills/npm-upgrade/SKILL.md) skill, or
     `tim npm upgrade` by phase (see `tim npm upgrade --help`)
   - govuk-frontend: the
     [`govuk-upgrade`](../.claude/skills/govuk-upgrade/SKILL.md) skill, or
     `tim govuk start` then `tim govuk apply`, one version at a time
6. For a changelog-driven upgrade, record a row for every changelog item
   and put the table in the pull request description.
7. Watch CI with `gh pr checks <number> --repo DEFRA/<repo> --watch`. Fix a
   red test (CLAUDE.md rule 6).
8. Merge as "Merging safely" says.

## Where to see the state

- [`reports/dependency-updates.md`](../reports/dependency-updates.md): the
  morning report, with what needs a person, what merged, what waits (holds,
  cooldowns, allowlist entries), and the drift: what is not taken yet and
  why, and what is worth flagging.
- `tim deps drift` and `tim deps holds`: the live picture.
