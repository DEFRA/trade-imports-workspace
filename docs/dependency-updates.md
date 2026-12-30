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

- **Dependabot version updates** raise pull requests in each repo: npm
  daily, Maven weekly, GitHub Actions, and Docker images weekly. Do not
  edit a repo's `.github/dependabot.yml` by hand. Generate it with
  `tim deps dependabot <repo> --write`, and check it with `--check`. In
  this workspace it covers `tim` and the Compose files in `docker/stack/`.
- **Docker images.** The generated file has a `docker` update for every
  folder holding a Dockerfile, and a `docker-compose` update for every
  folder holding a Compose file, that names an image no set moves. An
  image written in several files moves in one pull request. An image a
  set lists in `images` (`mcr.microsoft.com/playwright`, and `node` for
  the Node set) or `runtime.images` (`defradigital/node`) is left to that set's job. An
  image whose tag a variable sets, or that has no version tag, such as
  `latest`, is not a pin, so Dependabot does not move it.
- **npm projects in a Java service.** A Java service's log check
  (`.github/scripts/package.json`) pins `@defra/cdp-log-pipeline`. Each
  folder whose `package.json` names a package `maven.npmProjectsNaming`
  lists gets an npm update beside the Maven one, set as an npm repo's is.
- **Pins nothing moves.** `acceptedUnmovedPins` in
  `config/dependency-sets.json` lists each pin no bot moves on purpose,
  with who moves it and why. `tim deps check` leaves those out and fails
  on any other (see below). Today it lists:
  - the Maven wrapper. `.mvn/wrapper/maven-wrapper.properties` in a Java
    service names the Maven release (`distributionUrl`) and its SHA-256
    (`distributionSha256Sum`). Dependabot's `maven` ecosystem reads only
    `pom.xml`, and no nightly job moves the wrapper, so a person moves
    both lines together, in every Java service at once, with
    `./mvnw wrapper:wrapper -Dmaven=<version> -Dtype=only-script` and the
    new checksum.
  - `hectorvent/floci:latest-aws` in a Java service's `compose.yml`.
    Floci publishes its AWS-CLI variant only as `latest-aws`, with no
    versioned `-aws` tag to pin, so it floats until one is published.
- **Dependabot security updates** are a repo setting, on in every repo but the plants prototype. When
  an alert opens, Dependabot raises a pull request that moves the package
  the alert is about to its fixed version, transitive dependencies
  included. See "Version updates and security updates" below.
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

## Which pins the bots move

Every version a repo pins is in a file a Dependabot ecosystem scans, or
in a set a nightly job moves. A pin in neither stays where it is until
someone remembers it.

| Pin | Where it is written | What moves it |
|---|---|---|
| An npm package a repo names | `package.json` and `package-lock.json` | Dependabot `npm`, grouped by repo-scoped set |
| A transitive npm package | `package-lock.json`, inside its parents' ranges | Dependabot security updates, or the deps-fix job's lockfile refresh |
| A Maven dependency or BOM | `pom.xml` | Dependabot `maven`, one group per Maven set ahead of patch-and-minor |
| The Tomcat or Netty release a service sets over the Spring Boot parent's | `pom.xml`, a property a dependency or BOM import in the service's own `dependencyManagement` uses, so Dependabot sees it | Dependabot `maven`, in the `tomcat` or `netty` group, kept on the line the set's `line` names (10.1, 4.1): the generated config ignores every release from the next minor on |
| An npm package a Java service's log check names | `.github/scripts/package.json` and its lockfile | Dependabot `npm`, for each folder whose `package.json` names a package `maven.npmProjectsNaming` lists |
| A third-party GitHub action | a workflow's `uses:`, as a full commit SHA with its release in a comment | Dependabot `github-actions`, which moves the SHA and the comment together |
| An image in a Dockerfile `FROM` line, a Java service's base image included | `Dockerfile`, with a full tag | Dependabot `docker` |
| An image in a Compose file | `compose.yml`, `docker/stack/*.compose.yml` | Dependabot `docker-compose` |
| A container image the integration tests run | `src/test/resources/containers/<name>.Dockerfile` in a Java service, `containers/<name>.Dockerfile` in a Node repo's `test-helpers` folder, one `FROM` line each, which the tests read | Dependabot `docker` |
| The Maven release the wrapper downloads | `.mvn/wrapper/maven-wrapper.properties` | a person, as `acceptedUnmovedPins` says |
| govuk-frontend | `package.json`, exact version | the changelog-driven job, in every repo at once |
| Playwright and its image | `package.json` and the image tag that goes with it | the cross-repo-sets job, in every repo at once |
| Node, the DEFRA base image and the npm `packageManager` names | `ARG PARENT_VERSION`, `.nvmrc`, `engines`, `packageManager`, setup-node's `node-version` | the cross-repo-sets job, through `tim deps node` |
| A version in npm `overrides` | `package.json` | nothing: Dependabot never edits `overrides`. Write a reference to a root dependency, such as `"$joi"`, so the override follows it |

`tim deps check <repo>` fails on a pin no bot moves:

- a version written in npm `overrides`
- a cross-repo set member declared with a range
- a GitHub action pinned other than as the policy in
  [`best-practices/github-actions.md`](best-practices/github-actions.md#12-pin-every-action-to-a-commit-sha)
  says
- (`unmoved-pins`) the Maven release the wrapper downloads, a
  `package.json` in a folder the generated Dependabot config gives no npm
  update, and a Dockerfile or Compose image with no tag, no version
  number in its tag or a `latest` tag, unless `acceptedUnmovedPins`
  lists it

It also fails when a test image names a tag other than the one the
workspace stack runs for the same image (the tags must match exactly),
when test code writes an image as a string, and (`dockerfile-npm`) when a
Dockerfile installs with `npm install`, or runs `npm ci` in a stage that
has not copied the repo's `.npmrc` yet, so the install would skip its
`min-release-age`. `tim deps node status` fails on a Node version in a
form `tim deps node move` cannot move, such as a `FROM node:` line or an
`ARG` ending in `NODE_VERSION`.

tim CI runs `tim deps check tim` with `overrides`, `set-ranges`,
`unmoved-pins` and `dockerfile-npm` on every workspace pull request.
`action-refs` joins it once the workspace's own actions are pinned to
commit SHAs. No repo's own checks run `tim deps check` yet.

## Versions left floating

A version that floats is read from one place, so the tests and the
stack never disagree about it.

| Version | Why it floats | The one place it is read from |
|---|---|---|
| Each trade imports service image in the stack | The stack runs the newest published image of every service, or the image of a matching branch with `tim docker up -b <branch>`, so end-to-end tests run against what is deployed next | the `${TRADE_IMPORTS_<SERVICE>:-latest}` default in each `docker/stack/*.compose.yml` |
| `DEFRA/cdp-build-action` and the workspace's reusable workflows and actions, at `@main` | CDP's build action follows the CDP platform, and the workspace workflows change only through a reviewed pull request in this workspace | `actions.mainBranchAllowed` in `config/dependency-sets.json` lists the repos that may be used at `@main` |
| The GitHub-hosted runner, `ubuntu-latest` | GitHub keeps the image patched, and Dependabot does not move a runner label | each workflow's `runs-on` |
| A transitive npm package's patch and minor | npm resolves it inside the range its parent declares | `package-lock.json`, which `npm ci` installs exactly |
| A Maven dependency a BOM or parent manages | the Spring Boot parent and the imported BOMs set it, so it moves when they do | the parent or BOM version in `pom.xml` |
| The patch release under `nginx:1.30-alpine` in the stack | the tag names a minor line, so Docker Hub moves the patch under it. Dependabot moves the minor. No test names nginx | `docker/stack/frontend.compose.yml` |
| The JDK and AWS CLI in the ins-tests image | `apt-get install openjdk-17-jre-headless` and the AWS CLI's unversioned zip take the newest release at build time | the ins-tests `Dockerfile` |

## Version updates and security updates

| | Version updates | Security updates |
|---|---|---|
| Turned on by | `.github/dependabot.yml` | The repo setting (`gh api -X PUT repos/DEFRA/<repo>/automated-security-fixes`) |
| Moves | the packages a repo names directly, to their newest release | the package an open alert is about, transitive ones included, to its fixed version |
| Grouped | yes, by the generated groups | no: one pull request per alert |
| Cooldown and `min-release-age` | applied | not applied |
| `ignore` entries naming `update-types` (cross-repo set members) | applied | not applied, so a set member's security fix still comes |
| `ignore` entries naming `versions` (holds) | applied | applied: no fix inside a held range comes |
| `allow` entries | applied | applied, so the generated config has none: `dependency-type: direct` would stop every transitive security fix. Version updates still move only the packages a manifest names, by default |
| Limit | `open-pull-requests-limit` (10) | 10 per repo, fixed |

The nightly deps-fix job takes security pull requests before version
updates, as `ci-is-enough`, once each release they move to is past the
cooldown. A set member's fix comes with the set's own move, in every repo
at once. A fix inside a held range waits for a person to lift or narrow
the hold. When Dependabot raises no pull request for a transitive npm
alert, the job refreshes the lockfile (`npm update <package>`) to take the
fix within its parents' ranges. A Maven version a BOM or parent manages,
or a renamed artifact, needs a person.

The morning report gives each repo's open alert counts by severity and
the oldest alert's age, and lists an alert with a fix that has had no pull
request for more than 7 days. It never names an alert's package or
advisory: this workspace is public. `.claude/rules/nightly.md` "Dependabot
security updates" has the detail.

tim's own CI runs `npm run security-audit` (audit-ci, failing on high or
critical), like the Node repos. Its allowlist is `tim/audit-ci.jsonc`,
written with `tim npm audit allow --repo tim --repo-path tim`.

## Two merge policies

`tim deps policy <package> --from <version> --to <version> --repo <repo>`
says which one an upgrade takes.

| Policy | Covers | Merge when |
|---|---|---|
| `ci-is-enough` | minors and patches of most packages, and a major of a transitive npm dependency that every parent's declared range already accepts | every check is green, "E2E Tests" included |
| `changelog-driven` | govuk-frontend at every version, every other major, 0.x minors, prereleases and Spring Cloud release-train steps | every check is green and every row of the evidence table is clean |
| `held` | a version a hold covers | do not move to it |

A Docker image tag takes the same policies: run `tim deps policy` on each
tag's version without its variant (`1.29` for `1.29-alpine`). A change of
variant, a tag with no version, or a major is `changelog-driven`, and the
nightly jobs leave a `changelog-driven` image for a person.
`.claude/rules/nightly.md` "Docker, Compose and Maven-set pull requests"
has the merge order.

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

- **Repo-scoped sets** (eslint, vitest, outbound-proxy, and the Maven families
  apache-httpcomponents, aws-sdk, azure, testcontainers, shedlock,
  spring-cloud, bouncycastle, tomcat and netty) move together inside one
  repo. A Maven set with a `line`, such as tomcat on `10.1` and netty on
  `4.1`, stays on it: the generated config ignores every release from the
  next minor on, because the Spring Boot parent the services run manages
  that line. Dependabot
  groups them, majors included, ahead of the patch-and-minor group. The
  nightly jobs never split a member out of a set's group, and never hold
  one member back on its own. aws-sdk takes Spring Cloud AWS with the SDK,
  because Spring Cloud AWS imports its own SDK BOM.
  apache-httpcomponents is a Maven set: `httpclient5` fails at runtime
  on an `httpcore5` older than the one it was built against, and the AWS
  SDK's sync client (`apache5-client`) runs on that pair.
  - No repo declares a version for either: every Java service takes the
    pair from the Spring Boot parent, so a Boot bump moves both together.
    The group therefore raises nothing today. It is there so a repo that
    pins them later gets the client and core in one pull request.
  - The group does not keep Spring Boot and the AWS SDK together. The SDK
    releases on its own schedule and moves in the aws-sdk group, so the
    Boot parent and the SDK come as two pull requests.
  - The SDK is built against `httpclient5` 5.6.4 and `httpcore5` 5.4.3,
    and Spring Boot 3.5 manages them down to 5.5.2 and 5.3.6. The services
    run on Boot's pair because their HTTPS-through-proxy integration tests
    prove the SDK works on it. When a Boot or SDK bump turns one of those
    tests red, override Boot's `httpclient5.version` and
    `httpcore5.version` together, to the pair the SDK names.
  - What goes red on a bad pair is each service's own build, not the
    group. The services that run `apache5-client`, animals-backend (S3 and
    SNS) and ins-backend (STS), each have three checks.
    `HttpClientPairTest` fails when the `httpcore5` on the classpath is
    older than the one the `httpclient5` there was built against, which
    catches a lone override of one Boot property. The
    `http-client-convergence` enforcer execution fails when one
    HttpComponents or AWS SDK artifact resolves to two versions, such as a
    hand-pinned `httpclient5` beside the SDK's. It does not catch a lone
    property override, because Boot's dependency management makes every
    path in the tree agree. The integration test calls the service's own
    client over HTTPS through a Squid proxy, the path CDP takes, and fails
    on a pair the SDK cannot run on, such as `httpclient5` 5.7 on
    `httpcore5` 5.4.4.
  - dynamics-gateway builds only an async SQS client on Netty, and its
    enforcer bans HttpComponents from its runtime classpath.
    reference-data, address-book, auth, plants-backend and the stub make
    no AWS SDK call and carry no SDK.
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
    with the tag and npm from that repo's `to` (a repo already above the
    target keeps its own Node and moves only its npm; leave `--to` out
    when its `to.tag` is null), and `npm install` for the lockfile, under the npm `packageManager`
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
  `DEFRA/cdp-app-deployments` and not on the list of repos deployed by
  hand in [`nightly.md`](../.claude/rules/nightly.md) "One merge at a
  time in a repo that deploys") deploys to dev on each merge. Merge one
  pull request at a time across all of them. Before the next merge, wait
  for the Publish run to go green, the dev deployment to appear, and 20
  minutes more for the deployment's test runs.
- **A repo that does not deploy** (this workspace, `trade-imports-ins-tests`,
  `trade-imports-performance-tests`, `trade-imports-schemas`, and every
  repo on that list) merges on green with no wait.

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
