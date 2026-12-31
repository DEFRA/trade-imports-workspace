# Maven upgrade: one package in the Java services, unattended

The changelog-driven job follows this when step 8 of
[`SKILL.md`](../SKILL.md) chooses a Maven package: a major, a 0.x minor or
a prerelease of a `groupId:artifactId` in one or more Java services (the
repos `tim deps drift --maven` reads, from `maven.repos` in
`config/dependency-sets.json`). It is the Maven counterpart of the
"Unattended mode" sections of `npm-upgrade` and `govuk-upgrade`, and
everything `nightly.md` says applies.

Each repo stands on its own: one branch name across every repo the run
moves, one pull request in each, and each merges when its own evidence is
clean and its own checks are green.

`<run-id>`, `<branch>`, `<repo>`, `<package>` (the `groupId:artifactId`),
`<artifactId>`, `<from>`, `<target>`, `<date>` (the window's digest date,
as `SKILL.md` works it out), `<model>` and `<session link>` are
placeholders you fill in. The last two come from the session's commit
attribution lines.

The run's folder is `workareas/nightly/changelog-driven/<run-id>/`. It
holds:

| File | Written by | What it holds |
|---|---|---|
| `changelog-items.json` | the planner (M2) | every changelog item between the lowest `<from>` and `<target>`, with its old forms |
| `<repo>/evidence.json` | the repo worker (M3), through `tim deps evidence add` | one evidence row per item for that repo |
| `<repo>/verify.log` | the repo worker | the output of `mvn verify` |
| `<repo>/pr-body.md` | this run (M5) | the pull request body |

The folder must outlive the run: a later run's step 5 recounts the
rows in it before any merge.

## M1. Find where each repo sets the version

For each repo of the run, read its pom at `origin/main`, never the
checkout:

```bash
git -C repos/<repo> fetch origin main --quiet
```

```bash
git -C repos/<repo> show origin/main:pom.xml
```

Note where `<package>`'s version comes from, because the worker moves it
there and nowhere else:

| Where | Example |
|---|---|
| the `<parent>` version | `spring-boot-starter-parent` |
| a BOM import in `<dependencyManagement>` | `testcontainers-bom`, `awssdk` `bom` |
| a `<version>` on the dependency or plugin | `jjwt-api`, `maven-checkstyle-plugin` |
| a property the `<version>` names, such as `${mapstruct.version}` | `mapstruct.version` |
| a property that overrides a version Spring Boot manages, with no `<version>` on the dependency | `testcontainers.version` in `trade-imports-dynamics-gateway` |

`tim deps drift --maven --json` gives the same, as each entry's `source`.
When the drift and the pom disagree, the pom wins.

Moving a property moves every coordinate that uses it: `jjwt-api`,
`jjwt-impl` and `jjwt-jackson` on `${jjwt.version}`, or every artifact a
BOM property sets. They are one run, listed in its `packages`, one
project, and the planner reads one changelog for them.

## M2. Read the changelog once

Start one planner as a `general-purpose` Task, with a prompt that begins:

```text
Follow the instructions in .claude/skills/nightly-changelog-driven/references/MAVEN_PLANNER.md.

**Workspace root:** the folder this session runs in
**Package:** <package>
**From:** <lowest from across the repos>
**To:** <target>
**Dependabot pull requests:** <link of each, or none>
**Run folder:** workareas/nightly/changelog-driven/<run-id>/
```

It writes `changelog-items.json` and returns one JSON line:

```json
{"package":"<package>","items":12,"changelogFound":true,"needsSpringBoot":null,"reason":""}
```

| What it returns | What to do |
|---|---|
| `needsSpringBoot` names a major, such as `4` | The target needs a Spring Boot every repo is held back from, and so will every release in its major. Record the run's repos as `parked`, with the reason "needs Spring Boot `<major>`, held (`<ticket>`)", naming the ticket the Spring Boot hold's reason in `tim deps holds --json` names, such as EUDPA-852, or "needs Spring Boot `<major>`, held" with an empty `ticket` when it names none. Add one `parked` entry for the whole major (`"to": "<target major>.x"`) with `"clashesWith": "org.springframework.boot:spring-boot-starter-parent"` and `"waitsOn": {"hold": "org.springframework.boot:spring-boot-starter-parent", "ticket": "<ticket>"}`, so step 8 skips every release in it while the Spring Boot hold stands, takes it up once the hold is lifted, and the digest lists it under "Waiting". End this procedure |
| `changelogFound` false | Carry on. The items file holds one item, "No changelog found", that every repo records as `needs-a-person`. Each repo still moves the version and pushes it when its tests pass, so its pull request opens as a draft with CI's result |
| Otherwise | Carry on |

## M3. Move the version in each repo

Start the canary only while the window is open: read it first, as "The
window and the kill switch" in `SKILL.md` says. Once the canary has
pushed, the upgrade has started, so start every other repo's worker even
if the window closes meanwhile, as `SKILL.md` step 9 says.

**Canary first** (CLAUDE.md rule 7). Pick the repo with the most hits of
the planner's old forms, counted with `tim deps evidence count <repo>
"<old form>"` for each form in `changelog-items.json`; on a tie, or with
no forms, the first repo in drift order. Start its worker alone. Start the
others only when it returns `pushed`, at most 3 at once: each runs
`mvn verify`, and Testcontainers needs the Docker daemon. When the canary
returns `parked`, park the run for every repo with its reason, and start
no other worker. When it returns `stop` or `waiting`, start the next repo
as the canary in its place.

Each worker is a `general-purpose` Task whose prompt begins:

```text
Follow the instructions in .claude/skills/nightly-changelog-driven/references/MAVEN_REPO_WORKER.md.

**Workspace root:** the folder this session runs in
**Repo:** <repo>
**Package:** <package>
**Moves with it:** <the other coordinates on the same property, or none>
**From:** <from in this repo>
**To:** <target>
**Version set at:** <what M1 found, such as "property testcontainers.version, pom.xml line 36">
**Dependabot pull request:** <number and headRefName in this repo, or none>
**Branch:** <branch>
**Run folder:** workareas/nightly/changelog-driven/<run-id>/
**Trailers:** Co-Authored-By: <model> <noreply@anthropic.com> | Claude-Session: <session link>
```

A worker never raises, comments on or merges a pull request, and never
touches the workspace checkout. It returns one JSON line, as its reference
says.

## M4. Act on what each worker returns

| Outcome | What to do |
|---|---|
| `pushed` | M5 and M6. The pull request opens as a draft when the evidence is not clean or the worker gives a `draftReason` |
| `parked` | Nothing could be pushed: `mvn verify` or the pre-push gate stays red for a reason no mechanical change fixes, so the gate refuses the push. The worker has put the checkout back clean. Record the repo as `parked` with the worker's reason and log path, and add a `parked` entry (with the group, when the package came out of one) |
| `stop` | The worker stopped before it changed anything, for the reason it gives, such as uncommitted changes in the checkout or a branch already there. One digest line. Leave the repo out of the run |
| `waiting` | The window closed or the kill switch came on first, and the worker has put the checkout back clean. Leave the repo out of the run. Step 8 picks the package again in a later run |

## M5. Write the pull request body

Render the repo's evidence table:

```bash
tim deps evidence render --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json
```

Read whether it is clean:

```bash
tim deps evidence check --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --json
```

Read `result.allClean`; `result.notCleanCount` and each row's `problem`
say why it is not. The command exits 1 when the evidence is not clean:
with `ok: true`, that is the answer, not an error.

Write the body to `workareas/nightly/changelog-driven/<run-id>/<repo>/pr-body.md`,
as "Raising a pull request" in `SKILL.md` says: the first line, one
sentence saying what moves (`<package> <from> to <target>`), where the
version is set, the rendered table as it is, a "Why this is a draft"
paragraph when the check is not clean or the worker gave a `draftReason`, the Dependabot pull request it
supersedes, and the attribution line.

## M6. Open the pull request

Look for one first:

```bash
gh pr list --repo DEFRA/<repo> --head <branch> --state open --json number,url,isDraft
```

None open: raise it as "Raising a pull request" in `SKILL.md` says, with
`--draft` when the evidence is not clean. One open: update its body with
`gh pr edit`.

On a Java pull request from a branch Dependabot did not raise, "Test
Docker Image Build" is skipped, and the publish builds prove the image.
"SonarCloud Scan / CDP SonarCloud coverage scan" and "E2E Tests" are the
checks the ruleset needs.

## M7. Record the run

For each repo, record the pull request number, `pushes` 1 and `open` (or
`draft`) in `state.json`, with `supersedes`. When the package came from
inside a Dependabot group, set the repo's `group` to the group's link: the
job comments `@dependabot recreate` on it once this repo's pull request
merges.

## M8. Fix on red

The job's step 6 sends a red Maven pull request here. Work in the repo's
checkout, on the run's branch. Use only the fix guidance here: pushes,
watching and re-rendering go as the job's step 6 says.

Which check is red decides where to look. Take the first row that
matches:

| Red check | What to do |
|---|---|
| "E2E Tests" only, other checks green | It needs the stack, which a job never starts, so `mvn verify` cannot reproduce it. Download the run's Playwright artifacts with `gh run download <run id> --repo DEFRA/<repo> --dir workareas/nightly/<date>/changelog-driven/<repo>-e2e/` and read each `test-results/*/error-context.md`. Fix it, with steps 2 to 6, only when a changelog item names the cause. Otherwise make it a draft, naming the failing spec and the line that shows why |
| "SonarCloud" only | Read the gate's failing conditions with `sonar list issues --project DEFRA_<repo>`, or the "SonarCloud Scan" job's log. Fix only a rename or deprecation a changelog item names, with steps 2 to 6. Never add tests or code just to raise coverage: a coverage or new-issues failure with no such cause is a draft, naming the condition |
| Anything else | Steps 1 to 6 |

1. Read the failing log the step wrote. Reproduce it with
   `run_in_background`, since it can pass a foreground call's 10-minute
   limit:

   ```bash
   mvn -f repos/<repo>/pom.xml verify > workareas/nightly/changelog-driven/<run-id>/<repo>/verify.log 2>&1
   ```

   When you are told it has finished, decide green or red from the log's
   `BUILD SUCCESS` or `BUILD FAILURE` line; no such line is red. If it is
   green here but red in CI, read the CI log again for a cause outside the
   build (a runner, a service the build calls): with none a mechanical
   change fixes, make it a draft naming the check.

2. Fix it only with a mechanical change: a rename or package move the
   changelog names, an artifact rename, a configuration key moving to its
   new name, or a test set-up change that leaves every assertion as it
   was. Then run `mvn verify` again, the same way.

3. When the fix removes an old form that has no evidence row yet, add the
   row first, from the changelog item that names it. The item is
   `"<version>: <item>"`, taken from `changelog-items.json`, the same form
   the worker used, so a row for the same item and pattern is replaced,
   not added twice:

   ```bash
   tim deps evidence add --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --repo <repo> --item "<version>: <item>" --outcome applied --pattern "<old form>"
   ```

   Never pass `--accepted-by` or `--accepted-on`: only a person accepts a
   row.

4. Count the files the branch changes:

   ```bash
   git -C repos/<repo> diff --stat origin/main...HEAD
   ```

5. Commit as `chore(EUDPA-802): <what the fix does>`, with the trailers.
   Push. The pre-push Sonar gate runs `mvn clean verify sonar:sonar`.

   ```bash
   git -C repos/<repo> push origin <branch>
   ```

   If the gate refuses the push, the commit is this job's own: drop it
   with `git -C repos/<repo> reset --hard origin/<branch>`, check the tree
   is clean, and make the pull request a draft with the gate's reason.

6. Recount, check and re-render, then update the body (M5, then
   `gh pr edit`):

   ```bash
   tim deps evidence recount --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --repo <repo>
   ```

Stop and make it a draft when the fix would change what the code does at
runtime, edit a test assertion, take the branch past about 10 files, or be
the fourth push.
