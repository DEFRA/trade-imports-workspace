# trade-imports workspace

This is a local workspace aggregating the independent GitHub repos of the DEFRA trade imports services. It is **not** a monorepo — each repo has its own git history, remotes, and CI. This folder provides shared tooling and cross-repo context.

The load-bearing rules that agents must always honour are kept **inline** below. The volatile reference catalogues (common workflows, the `tools/` index, worker references, the workareas map) live as topic files under [`docs/reference/`](docs/reference/) — see the [Reference catalogues](#reference-catalogues) pointer near the foot of this file.

## Load-bearing rules

### 1. Clone location and paths

The default place to clone the workspace is `~/git/defra/trade-imports-workspace` — see [`docs/agent-onboarding.md`](docs/agent-onboarding.md#1-clone-location). Any other folder works, and several clones can work at once. Every path in skills, rules and docs is relative to the workspace root, so run Bash from there. A spawned agent may start in a sub-repo, so its brief names the workspace root.

### 2. Branches: naming, cross-repo parity and where to work

- Branch naming: `feat/EUDPA-XXXX[-slug]` or `chore/EUDPA-XXXX[-slug]` (also `fix/EUDPA-XXXX[-slug]`).
- Cross-repo branches must share the **same name** across every affected repo — the workspace stack's `--branch` flag probes each repo for a matching branch-tagged image and falls back to `:latest` per service, so mismatched names break the linked-branch pickup.
- PRs: raise against `main` in the relevant repo. Write the description as [`docs/best-practices/pull-requests.md`](docs/best-practices/pull-requests.md) says: what, why and checks, with no notes about other branches.
- Cross-repo changes: coordinate via the tests repo. A fix that needs two repos changes both, the tests repo included.
- Splitting a branch: every part keeps the ticket key. `chore/EUDPA-35-frontend-test-rewrites`, not `chore/admin-notifications-tidy`.
- A programme of several tasks in one repo: one branch, one PR, a commit per task, merged once at the end.
- **Where to work:** on branches in this checkout and in `repos/`, switched in place (`git checkout` or `tim workspace branch <name>`). No git worktrees: the stack builds and mounts `repos/<repo>`, so work in a worktree is invisible to E2E and to `git status`. No side clones to keep out of another session's way.
- **Reading `main`:** a `repos/` checkout is often on a spike branch, so check `git -C <repo> branch --show-current` first. Read `main` with `git -C <repo> show origin/main:<path>`, or from a shallow clone in the scratchpad that you read and never write to.
- **Stashing:** only when a branch switch forces it, with `git stash push -u`. Leave untracked `workareas/` files alone.
- **Exempt: the design prototype's content changes.** In `trade-imports-prototype` (no Docker stack service, no branch-tagged image), a designer's content changes (words, the markdown page files and `journey.yaml`) and a journey's own custom templates, hooks and plain Kit pages go on the designer's own branch, with no ticket key and no same-name rule. The designer merges the pull request on a green check, with no go. Engine changes (the engine, tools, tests, CI and dependencies) follow the same-name branch rule above and the workspace merge rule in rule 3. See [`docs/repos/trade-imports-prototype.md`](docs/repos/trade-imports-prototype.md).
- **Exempt: the plants prototype's own `design/<set>-<slug>` branches.** `trade-imports-plants-prototype` has no Docker stack service (`dockerStack: null`) and no branch-tagged image to probe for, so a design branch never needs a matching name anywhere else. A hand-off out of the prototype is different work, not a prototype branch: it lands as one real `feat/EUDPA-N-<slug>` (or `feat/NO_JIRA-<slug>` without a ticket yet) across every real repo it touches — `trade-imports-plants-frontend`, `trade-imports-plants-backend`, the tests repo, this workspace's `openspec/` — following the same-name rule above like any other cross-repo change.

### 3. Banned actions

- **Never edit `docker/stack/.staged/`** — it is generated on every stack start; edits are silently overwritten.
- **Never commit `workareas/`** — it is gitignored runtime cache. The sole exception is `workareas/shared/` (tracked via a `.gitignore` negation for review handoff).
- **Never let cross-repo branches drift** — same branch name across every affected repo (see rule 2).
- **Never merge a PR you raised by hand without the user's go in that conversation.** When it is green, post the PR link and the evidence, then stop. Delete the branch only after the merge. This holds even when a brief says "merge on green". A build loop merges its own green increments as its skill says (`requirements-pipeline` BUILD). A scheduled nightly job, run from a `[nightly:<job>]` prompt that `/nightly-start` registered, merges only the Dependabot and nightly pull requests that [`.claude/rules/nightly.md`](.claude/rules/nightly.md)'s merge policy allows. A designer's own changes to the design prototype (`trade-imports-prototype`) merge on a green check with no go, as rule 2 says.
- **Never write to CDP platform repos** (`DEFRA/cdp-app-config`, `cdp-tf-svc-infra`, `cdp-app-deployments`, `cdp-documentation`): no branch, commit, push, PR or `git add`. Edit the files in a local clone, show the user the diff and leave the rest to them. Reading is fine.
- **Before pushing code changes:** a `PreToolUse` hook runs the real SonarCloud quality gate automatically on `git push` and blocks the push if it fails (see SonarCloud integration below). If `SONAR_TOKEN` isn't set locally, the hook skips gracefully — run the same check manually in that case.

### 4. Skill routing index

Skills live at `.claude/skills/<name>/SKILL.md` and are auto-discovered. Route by trigger phrase:

| Skill                   | Triggers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ticket-creator`        | "create ticket", "raise ticket", "new ticket", "file a bug", "flesh out ticket"                                                                                                                                                                                                                                                                                                                                                                                                                   | Create a new Jira ticket end-to-end (Bug/Story/Task).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `ticket-refiner`        | "is ticket ready", "pre-refinement", "refinement check"                                                                                                                                                                                                                                                                                                                                                                                                                                           | Assess whether a ticket is READY / NEEDS WORK / SPIKE REQUIRED.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `ticket`                | "plan EUDPA-", "how should I implement EUDPA-", "follow the plan", "implement EUDPA-X by hand", "refactor", "tidy up"                                                                                                                                                                                                                                                                                                                                                                             | Plan, implement by hand or refactor an existing ticket. A plain "build EUDPA-X" or "implement EUDPA-X" goes to `requirements-pipeline` ticket mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `review`                | "review EUDPA-", "re-review", "walk review", "implement review"                                                                                                                                                                                                                                                                                                                                                                                                                                   | Code review across all languages and repos (correctness, security, tests).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `code-style`            | "style review EUDPA-", "walk style EUDPA-", "triage style", "fix style EUDPA-", "lint review"                                                                                                                                                                                                                                                                                                                                                                                                     | JS code-style review + remediation against the 16-rule guide.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `npm-upgrade`           | "upgrade npm deps", "upgrade dependencies", "walk upgrade EUDPA-X", "implement upgrade EUDPA-X"                                                                                                                                                                                                                                                                                                                                                                                                   | Three-phase non-govuk-frontend npm upgrade workflow + interactive manual-side walker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `govuk-upgrade`         | "upgrade govuk-frontend", "govuk upgrade", "walk govuk EUDPA-X", "implement govuk EUDPA-X"                                                                                                                                                                                                                                                                                                                                                                                                        | Per-version govuk-frontend upgrade with CHANGELOG-driven plans (JSON-state, dispatcher, walker).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `skill-creator`         | "scaffold skill `<name>`", "skill-create `<name>`", "new workspace skill `<name>`", "audit skill `<name>`", "audit skills"                                                                                                                                                                                                                                                                                                                                                                        | Meta-skill — CREATE scaffolds a new workspace skill; AUDIT walks an existing skill against the 8-pattern checklist.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `understanding-check`   | "interview EUDPA-X", "check understanding EUDPA-X", "understanding-check EUDPA-X"                                                                                                                                                                                                                                                                                                                                                                                                                 | Pre-merge author-understanding check on an AI-assisted PR.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `service-observability` | "add observability to", "add metrics and alerts to", "add a dashboard and alerts to", "observability for EUDPA-"                                                                                                                                                                                                                                                                                                                                                                                  | Add custom metrics, dependency call logging, a Grafana dashboard and alerts to one CDP service, then promote them and prove the alerts fire. Java and Node recipes; its "What is proven" table says which steps have been done on a real service.                                                                                                                                                                                                                                                                                                                                                                                           |
| `frontend-change`       | "add a field to the frontend", "add a page to the frontend", "add a section to the frontend", "add a collection to the frontend", "change an obligation", "change the journey flow", "change the frontend"                                                                                                                                                                                                                                                                                        | One recipe-verbatim increment on a frontend repo (today `trade-imports-animals-frontend`, src/server/app): recipes for additive elements, guard-railed maintenance for obligations and journey flow, verification ladder throughout, then a post-verification sync of the `openspec/` behaviour spec and coverage entries the increment touched.                                                                                                                                                                                                                                                                                            |
| `requirements-pipeline` | "build EUDPA-X", "implement EUDPA-X", "backlog EUDPA-X", "build EUDPA-X on a branch", "get EUDPA-X into a backlog", "distil requirements", "distil these sources", "turn these requirements into a backlog", "build a backlog from", "consolidate requirements", "re-distil", "orchestrate the build", "run the increment build loop", "build increments from", "build N increments", "resume the build run", "hand over the build", "walk the pre-flight for `<theme>`", "triage the pre-flight" | Sources in, one backlog.json of full-stack requirement increments out (DISTIL), then built one increment at a time through the increment build loop (BUILD). TICKET: one ready Jira ticket into a backlog, its branch opened in every repo, built by the loop, stopped at green pull requests for the merge go. The backlog shape, the loop and its Codex briefs live beside it. Starting a split theme goes through a pre-flight walker: `tim backlog check` refuses a theme holding requirements a re-distil handed it, and the walker triages those and any repo that has moved under its extract, one batch keystroke string at a time. |
| `service-tag`           | "tag specs for `<service>`", "service-tag", "tag service specs", "add service tags"                                                                                                                                                                                                                                                                                                                                                                                                               | Tags the ins-tests specs in other domains that a service's PR should also run, tags only specs that exercise the service, and keeps `config/e2e-tests-pr-scope.json`'s `tags` in step. Asks at the start whether to leave changes unstaged (default), commit on current branches, or branch first.                                                                                                                                                                                                                                                                                                                                          |
| `spec-catchup`          | "catch-up", "catch-up animals/plants/ins/admin", "catch-up and cover"                                                                                                                                                                                                                                                                                                                                                                                                                     | **The code does something the spec does not say** — runs one domain's full test suite, walks every `spec.md` in the prefix (not `tim spec gaps`) against the report and source, edits/adds/updates a coverage link/deletes as the evidence dictates. Drives "catch-up and cover" (this skill then `spec-cover`, per domain).                                                                                                                                                                                                                                                                                                                |
| `spec-cover`            | "cover", "cover animals/plants/ins/admin"                                                                                                                                                                                                                                                                                                                                                                                                                                                 | **The spec says something no test proves** — works `tim spec gaps --none` for that prefix, maps every Then to an assert, writes the test, proves it with an invert-red/restore-green probe, commits in the service repo on the same branch name.                                                                                                                                                                                                                                                                                                                                                                                            |
| `theme-ticket`          | "write the business tickets for `<theme>`", "write the theme ticket", "the build loop is starting on `<theme>`", "`<theme>` has merged", "which theme tickets are stale"                                                                                                                                                                                                                                                                                                                          | Fills in a built theme's Jira tickets automatically from `openspec/` — one Story per service domain, run at four points in the theme's life (split, loop start, loop drained, merge). No approval gate: the ticket is what the business reviews.                                                                                                                                                                                                                                                                                                                                                                                            |
| `nightly-start`         | "/nightly-start", "start the nightly jobs", "register the nightly crons", "restart the nightly jobs"                                                                                                                                                                                                                                                                                                                                                                                              | Check the always-on session is ready, fetch every repo, then register the jobs in `config/nightly-jobs.json` as session crons that run under [`.claude/rules/nightly.md`](.claude/rules/nightly.md). Run again every 7 days, when the crons expire.                                                                                                                                                                                                                                                                                                                                                                                         |
| `prototype`             | "the prototype", "my design release", "crit notes", "research session", "demo the prototype", "hand this to the real team", "make this real" — or any request from a designer (`CLAUDE.local.md` marker)                                                                                                                                                                                                                                                                                          | Front door for a designer working on the high-risk plants prototype (`trade-imports-plants-prototype`) from a Claude Code session opened at this workspace root. Holds no steps of its own beyond routing — every change is made by a `references/<name>.md` file it opens for you, read against the real `trade-imports-plants-frontend`, its recipes and `docs/best-practices/` so the result matches house conventions without the designer having to ask.                                                                                                                                                                               |

A request about pages, words, examples or journeys goes to `prototype` when
the person is a designer (see `CLAUDE.local.md`, set by `tim prototype
setup`) or names the prototype, a design release or a `design/*` branch;
otherwise the developer skills above apply. `frontend-change` and
`ticket-creator` already say so in their own descriptions. With no
`CLAUDE.local.md` marker, a request that names only a page several services
have ("the dashboard", "the address page") and no service or repo gets one
plain question before any work: the prototype, or which service?

Per-skill fan-out worker personas are catalogued in [`docs/reference/worker-references.md`](docs/reference/worker-references.md).

### 5. Code quality

The house rules on comments, names, structure, logging and tests live in [`.claude/rules/code-quality.md`](.claude/rules/code-quality.md). They apply to every session, skill, workflow and agent, and win over any guide under `docs/best-practices/`. An agent that does not load `.claude/rules/` (Codex, a workflow agent) gets that file's path in its brief.

### 6. A red test on your branch is yours to fix

Fix it, whoever caused it. "Pre-existing", "flaky", "unrelated", "environmental" and "track it separately" never close a failure. A different test failing on each run points to a race: read `test-results/*/error-context.md` and find it. If you cannot fix it (it needs product input or credentials you lack), say so and ask. A nightly job asks by leaving a draft PR and a line in the digest (see [`.claude/rules/nightly.md`](.claude/rules/nightly.md)).

### 7. Canary first

To make one change across several repos, services or environments, apply it to one target that needs the whole change, check it, then do the rest. Check every target afterwards, not a sample.

### 8. Extend the tools, don't work round them

When `tim` or a `tools/` script lacks an option you need, add it (with its `--help` and tests) and commit it. Do not reach for a one-off `curl`, `jq` or raw API call.

GitHub is the exception. Use the GitHub CLI (`gh`) directly for pull requests, checks, Actions runs and the GitHub API (`gh api`). Never wrap `gh` or the GitHub API in `tim` or a new `tools/` script.

### 9. Workspace config is committed and portable

Config at the workspace root (MCP servers, hooks, settings) goes in a committed file with no machine-specific paths, so every clone gets it. Not in local scope (`~/.claude.json`).

### 10. Rules go in the repo, not memory

A correction about code, tests, tooling or process is an edit to its committed home: `.claude/rules/`, `docs/best-practices/`, a skill, a repo's `docs/`, or lint. Make the edit and commit it. A programme's state goes in its workarea handover (`workareas/shared/<programme>/`).

### 11. The main session orchestrates

The main session talks to the user, scopes, briefs, launches, watches and reports. It delegates the work to subagents and workflows, and does only a handful of tool calls itself. Authoring goes through a workflow with an author stage and an independent review stage. The user has opted in to workflows, so it does not ask first. This rule wins over a skill step that has "the parent" do the work: hand that step to an agent. A scheduled nightly run follows its own skill instead. The detail is in [`.claude/rules/orchestrator.md`](.claude/rules/orchestrator.md).

## Repo map

| Folder                                  | GitHub repo                           | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Stack                |
| --------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `repos/trade-imports-animals-frontend`  | DEFRA/trade-imports-animals-frontend  | User-facing web application                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Node.js              |
| `repos/trade-imports-animals-backend`   | DEFRA/trade-imports-animals-backend   | API / business logic service                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Java / Spring Boot   |
| `repos/trade-imports-ins-tests`         | DEFRA/trade-imports-ins-tests         | End-to-end, accessibility and security test suite — one directory per domain (`animals`, `admin`, `admin-animals`, `admin-animals-dlq`, `admin-plants`, `ins`, `plants`), each with `e2e`, `a11y` and `security` test types, run by a single `chromium` Playwright project                                                                                                                                                                                                                                                                                                                                                                   | Node.js              |
| `repos/trade-imports-performance-tests` | DEFRA/trade-imports-performance-tests | k6 performance-test suite for INS (a CDP performance-test suite) — runs against the stack rather than in it (`dockerStack: null` in `repos.json`)                                                                                                                                                                                                                                                                                                                                                                                                                                              | k6 / Node.js tooling |
| `repos/trade-imports-ins-administration` | DEFRA/trade-imports-ins-administration | Internal administration interface for every journey: sign-in, each journey's notifications, the Outbox and the dynamics gateway's dead-letter queue. Every route carries the journey it acts on                                                                                                                                                                                                                                                                                                                                                                                              | Node.js              |
| `repos/trade-imports-stub`              | DEFRA/trade-imports-stub              | Stub of upstream trade-imports services                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Java / Spring Boot   |
| `repos/trade-imports-reference-data`    | DEFRA/trade-imports-reference-data    | Reference data service                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Java / Spring Boot   |
| `repos/trade-imports-defra-id-stub`     | DEFRA/trade-imports-defra-id-stub     | Stub of the Defra ID (OIDC) sign-in service                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Node.js              |
| `repos/trade-imports-dynamics-gateway`  | DEFRA/trade-imports-dynamics-gateway  | Centralised gateway forwarding events to Azure Service Bus (ADR-EUDP-001 Option B)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Java / Spring Boot   |
| `repos/trade-imports-address-book`      | DEFRA/trade-imports-address-book      | Org-scoped address book API (system of record for Standard Address Block records)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Java / Spring Boot   |
| `repos/trade-imports-ins-frontend`      | DEFRA/trade-imports-ins-frontend      | Import Notification Service front-door (address-book UI, sign-in, dashboard shell)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Node.js              |
| `repos/trade-imports-routing-proxy`     | DEFRA/trade-imports-routing-proxy     | INS public entry point: it will forward each request to the INS service its path addresses, but forwarding is not built yet. Today it serves the CDP template's pages and `/health`, and signs no one in                                                                                                                                                                                                                                                                                                                                                                                       | Node.js              |
| `repos/trade-imports-ins-backend`       | DEFRA/trade-imports-ins-backend       | Aggregates notification events into a cross-journey read model                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Java / Spring Boot   |
| `repos/trade-imports-plants-frontend`   | DEFRA/trade-imports-plants-frontend   | High-risk plants journey (implemented on the shared journey platform; requirements still being reconciled)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Node.js              |
| `repos/trade-imports-plants-prototype`  | DEFRA/trade-imports-plants-prototype  | Prototype copy of the plants frontend, for designers — its `upstream` remote is `trade-imports-plants-frontend`; sync with `npm --prefix repos/trade-imports-plants-prototype run sync:upstream` (overrides-aware, applies `overrides.json`'s `ours`/`deleted` rules — a plain upstream merge would not). Runs standalone on port 3103 (its real twin's plus 100), by design not part of the Docker stack (`dockerStack: null` in `repos.json`) and not covered by `workspaceBranchSync` — see [`docs/repos/trade-imports-plants-prototype.md`](docs/repos/trade-imports-plants-prototype.md). | Node.js              |
| `repos/trade-imports-prototype`         | DEFRA/trade-imports-prototype         | Design prototype for designers: a GOV.UK Prototype Kit on the CDP prototype template, with the content-driven engine. By design not part of the Docker stack (`dockerStack: null` in `repos.json`) and not covered by `workspaceBranchSync` — see [`docs/repos/trade-imports-prototype.md`](docs/repos/trade-imports-prototype.md) | Node.js              |
| `repos/trade-imports-plants-backend`    | DEFRA/trade-imports-plants-backend    | High-risk plants notification persistence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Java / Spring Boot   |
| `repos/trade-imports-schemas`           | DEFRA/trade-imports-schemas           | Shared schema definitions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Node.js              |

Work on a specific repo by entering its directory:

```bash
cd repos/trade-imports-animals-frontend   # then use claude, git, npm etc. as normal
```

Run `tim --help` to see all cross-repo commands.

## `tim` CLI

[`tim/`](tim/) is the workspace's command line: every cross-repo command,
the Docker stack and the read-only parts of `tools/` go through it.
Library-first integrations (REST clients — no shell-out to `gh`/`jq`),
behaviourally tested, deterministic `--json` output for skill use.

tim has no GitHub commands. For pull requests, checks, Actions runs and
GitHub auth, use the GitHub CLI directly: `gh search prs EUDPA-X --owner
DEFRA`, `gh pr create|view|diff|checks|merge`, `gh run view|rerun|watch`,
`gh auth status` (see rule 8).

```bash
npm --prefix tim link     # from any clone's root, once per machine: tim on PATH
tim --help                # full surface
tim workspace status      # git status for every repo, with jq-friendly --json
tim docker dev            # start the stack from local source
tim jira ticket EUDPA-X [--rendered]   # a ticket with its parent, labels, last update, subtasks and links; --rendered shows the HTML description
tim auth                  # check Jira and Confluence sign-in (GitHub: gh auth status)
tim capture <workarea> --app <name>  # photograph a running app from its own Playwright traces; --commit <sha> captures a pinned commit from a copy tim extracts
tim backlog registry list # every registered programme, its profile and workarea
tim jira create --from ticket.json --dry-run   # plan a Jira create from a tim-ticket/1 manifest; --confirm <planId> to create for real
tim jira update EUDPA-X --summary "..." --description-file d.txt   # rewrite an existing ticket's title, description, --priority, --parent or labels; dry run by default, --confirm to write
tim jira attach|link|detach|unlink             # the rest of the Jira write surface — also dry run by default; --confirm to write
tim jira epics [--board <id>]                  # list open epics in a project or on a board (read-only)
tim jira labels --board <id>                   # count the labels in a board's backlog (read-only)
tim jira search <words> [--open] | --jql <q>   # find tickets by text or JQL (read-only)
tim jira transition EUDPA-X "Done"             # move a ticket's status straight away (no dry run); --list shows what it offers
tim jira move-to-top EUDPA-X                   # rank a ticket first in its status's column; dry run by default, --confirm to rank
tim nightly check --fetch         # is this session ready to run the nightly jobs; tim nightly stopped reads the kill switch
tim prototype setup               # onboard a designer session: CLAUDE.local.md note, upstream remote, install, auth readiness
tim prototype handoff <workarea> --tag <tag> --app <name> --commit <sha>  # assemble a walked handoff and a capture into a workarea's sources.json
tim prototype words <journey> [--workarea <workarea>]  # list the strings changed on a snapshot journey against the real copy at its recorded commit, by copy file and key, and write them as a copy patch with Welsh marked [Welsh needed]
tim prototype copy <journey> <name>  # copy a snapshot journey to its own address with a record naming the same source commit
tim prototype move <journey> [--to <commit>]  # move a snapshot journey onto a newer commit of its real frontend, keeping the designer's words, in one commit git can undo, listing each clash, joining the designer's added pages, working the Not built yet list out again and keeping a report of the move
tim prototype take-theirs <journey> <place...> [--page <page>]  # take engineering's version of one place a move listed as a clash, committing nothing
tim prototype not-built-yet <journey>  # write the journey's list of what the real service does not have yet, each item with its requirement ids
tim prototype real-changes <journey>  # work out what engineering changed on the real frontend since the journey's recorded commit, with pictures, and how far behind it is, moving nothing
```

`tim/` is a sub-project of this repo rather than one of the cloned
repos, so the workspace-wide install, lint and test skip it. Run its own
scripts against it directly, with no `cd` needed:

```bash
npm --prefix tim test
npm --prefix tim run lint
npm --prefix tim run format
```

`npm ci` is the one exception: it needs the shell to be inside `tim`.
Under `--prefix` it refuses with `Missing: tim@0.0.0 from lock file`
against a lockfile that is in step with `package.json`, so the error
points at the wrong thing. A stale `tim/node_modules` shows up as a red
`src/distil/trace.test.js`, which compares the Playwright tim installs
with the one each repo records traces with, so reach for this when that
test fails:

```bash
cd tim
npm ci
```

`tim` finds the workspace from `--workspace`, then `TIM_WORKSPACE`, then
by walking up from the current directory, then falls back to the
canonical path, printing one warning to stderr that names `TIM_WORKSPACE`.
The global `tim` is a launcher: once it has found a
workspace clone that holds `tim/src/cli.js` and `repos.json`, it runs
that clone's own tim, against that clone's roster. One `npm link` serves
every clone on the machine, and each clone runs its own code. A clone
whose `tim/node_modules` is missing is refused with a message to run
`npm ci` in its `tim` folder. Standing in another checkout — the old
`trade-imports-animals` clone, say — that walk-up wins and reads the
wrong data, so pass `--workspace <path to this clone>` when you are not
inside this one.

See [`tim/CLAUDE.md`](tim/CLAUDE.md) for rails (test-on-input/output,
library-first, GDS plain English, `__mocks__`-style network-boundary
mocking via nock) and [`tim/README.md`](tim/README.md) for usage and
the env-var contract (the same `JIRA_USER`/`JIRA_TOKEN`/`JIRA_BASE_URL`
the bash uses — seamless pickup).

Skills should prefer `tim <cmd> --json` over bare bash once a surface
is covered by tim — the JSON envelope is schema-versioned and stable.

## Workspace stack (what `tim docker` runs)

`tim docker up` (and `dev`, `restart`) starts the stack from `tim/src/stack/` and
takes the flags `tim docker up --help` lists. CI starts the stack the same way. It brings up the full stack from Dockerhub — the
only compose stack in the workspace and its repos. Supports `-b <branch>`
(probe for branch-tagged images), `-d/--dev` (build the repo-backed
services from local source under `repos/`), `-e <service>` (exclude one so
you can run it natively), and `--profile <name>` (run only a subset of
tiers), and `--perf` (both stubs answer at their SLA latency, on published
images; `tim docker perf` takes the lease in perf mode). In `--dev` mode the Java backend, stub and reference-data hot-reload
edited source via Spring Boot DevTools; `tim docker bounce-backend` rebuilds the backend
image and recreates its container (e.g. after a `pom.xml`/dependency change), and
`tim docker service rebuild|restart <service>...` does the same for any named service.

Init scripts are staged from their owning repos on every stack start
(backend: Floci init; tests repo: mongo seed fixtures; dynamics-gateway:
ASB emulator config) — locally from `repos/`, in CI via sparse fetch.
`docker/stack/.staged/` is generated; never edit it.

See `docker/stack/AGENTS.md` for the full index — flag reference, file
layout (role overlays + dev overlay), init-script ownership/staging, env
knobs that must use `host.docker.internal`, and the running-E2E recipe.

## Docs

- `docs/` — project documentation. Architecture notes, ADRs, runbooks.
- [`docs/repos/architecture-overview.md`](docs/repos/architecture-overview.md) —
  how the services connect and what each is responsible for (read this first
  when a task crosses repos). Per-repo pages sit alongside it in
  [`docs/repos/`](docs/repos/).
- [`docs/adr/`](docs/adr/) — architecture decision records. See
  [`docs/adr/0001-consolidate-workspace-docs-under-docs.md`](docs/adr/0001-consolidate-workspace-docs-under-docs.md)
  for why `docs/` is the single canonical documentation root.
- [`docs/agent-skills.md`](docs/agent-skills.md) — agentskills.io
  conventions used in this workspace (path conventions,
  `find_workspace_root` helper, subagent format, cross-host notes).
- [`docs/agent-onboarding.md`](docs/agent-onboarding.md) — auth /
  credential setup for the agent skills.
- [`docs/dependency-updates.md`](docs/dependency-updates.md) — how dependencies are kept up to date, by hand or by the nightly jobs.
- `docs/best-practices/` — tech-specific practice guides
  (gds/, java/, node/, playwright/, k6/, rest-api/, doc-comments/,
  docker-compose.md, github-actions.md, pull-requests.md, shell.md). Cited by SKILL.md files via
  `docs/best-practices/<topic>/<file>`.
  Read [`shell.md`](docs/best-practices/shell.md) before any bulk rename: this
  workspace is macOS, so `sed`'s `\b` matches nothing and still exits 0, and BSD
  `grep` rejects the word-boundary syntax BSD `sed` accepts — a rename verified
  by exit code can silently do nothing.
- `docs/testing/` — how this project tests, and the general theory behind it:
  - [`docs/testing/test-and-spec-vocabulary.md`](docs/testing/test-and-spec-vocabulary.md) — what domain, test type, suite, profile, capability and service tag mean across the test repo and the Behaviour Spec, and how a test domain maps to a spec prefix.
  - [`config/e2e-tests-pr-scope.json`](config/e2e-tests-pr-scope.json) — the suites and service tags each repo's PR-triggered GitHub Actions e2e run covers.
  - [`docs/testing/e2e-tests-gh-actions.md`](docs/testing/e2e-tests-gh-actions.md) — how a PR run applies that scope file, what it leaves out, the scheduled runs, and why.
  - [`docs/testing/e2e-tests-cdp.md`](docs/testing/e2e-tests-cdp.md) — which `PROFILE` suites (and domains) each service's CDP Portal deployment runs, per environment.
  - [`docs/testing/theory/`](docs/testing/theory/) — general testing theory (pyramid, classification, doubles, flaky tests and so on), not specific to this project.
- `docs/analysis/` — point-in-time, cross-repo investigation write-ups (not
  volatile catalogues — snapshot findings, re-run the investigation if the
  codebases have moved on). See
  [`docs/analysis/gbn-ag-field-lineage.md`](docs/analysis/gbn-ag-field-lineage.md)
  for the frontend → NotificationAggregate → GBN-AG → PIMS GBN-AG field-mapping
  audit, and
  [`docs/analysis/sonarcloud-branch-gate-status.md`](docs/analysis/sonarcloud-branch-gate-status.md)
  for the branch-level (not PR-scoped) quality gate status of all eight
  sonar-integrated repos — read it before trusting a green PR check as
  evidence that a repo's `main` is clean.

## SonarCloud integration

`trade-imports-animals-frontend`, `-backend`, `-dynamics-gateway`, `-address-book`, `-reference-data`, `-ins-backend`, `-ins-frontend`, `-plants-backend` and `-plants-frontend` each have a SonarCloud Claude Code integration committed to `.claude/` and `.mcp.json`. This provides:

- **Secrets scanning** — `UserPromptSubmit` and `PreToolUse(Read)` hooks block prompts/reads containing API keys or tokens.
- **MCP server** — query SonarCloud issues, quality gate status and rules via the repo's `sonar-*` MCP server (e.g. `mcp__sonar-gateway__search_sonar_issues_in_projects` for `trade-imports-dynamics-gateway`). Only loaded in a session opened **inside that repo**: the workspace root registers none, because each one is a ~0.5–0.8 GiB docker container started at session start whether used or not. From the workspace root, use the `sonar` CLI instead (`sonar list issues --project DEFRA_<repo>`). Nothing automated depends on these servers — the push gate below uses the CLI and scanners.
- **Pre-push quality gate** — a `PreToolUse(Bash)` hook fires only when the command is an actual `git push`, running one shared check, [`tools/sonar/sonar-push-check.sh`](tools/sonar/sonar-push-check.sh), by one of two routes. A session opened at the workspace root runs `tim sonar push-check --hook` from this repo's `.claude/settings.json`; it works out which repo the push targets and runs the check there. A session opened inside a repo runs the check directly from that repo's `.claude/settings.json`. The check runs the _real_ build/test/analysis pipeline CI uses (`mvn clean verify sonar:sonar` for Java repos, `npm ci && npm test` then `sonar-scanner` for Node repos) against the current branch's open PR when one exists, and **blocks the push** if the quality gate fails. Every other Bash command passes through untouched.

  For Node repos the check runs the cheap gates before the expensive ones — `npm ci`, then `format:check`, then `lint` (both via `npm run --if-present`, so repos lacking those scripts are unaffected), and only then `npm test` and the scanner. A formatting slip therefore fails in seconds rather than after a production build and the full suite, and a lint-dirty branch never reaches SonarCloud as an uploaded analysis. `npm ci` has to stay first because format and lint need the devDependencies it installs.

  Once all three pass it writes `.cache/prepush-verified` (gitignored) containing the verified SHA, but only when the tree is clean — a dirty tree means what ran is not what HEAD will push. A repo whose own git `pre-push` hook reads that marker skips outright rather than repeating any of it. `trade-imports-animals-frontend` is the first repo wired up this way (see rule 7, canary first): its slow gate moved off `pre-commit` and onto `pre-push`, because a commit is private and cheap to amend while a push is the first point the work reaches anyone else, and a per-commit suite is what drives people to `--no-verify`. Its `pre-commit` is now cheap instead of absent — `lint-staged` formatting and auto-fixing the staged files only, so fixes land in the commit that caused them. Auto-fix cannot live on `pre-push`: by then the code is committed, so a fixer writes changes the commit does not contain and leaves a dirty tree. The other Node repos still run the whole gate on `pre-commit`; move them once this one has been lived with.

**Why not the server-side "Agentic Analysis" (Vortex) feature** the `sonar` CLI also offers (`sonar analyze agentic`, or `sonar analyze --staged`'s quality-check half): this DEFRA SonarCloud organization does not have that feature licensed (`403 Vortex Analysis is not available for this organization`) — confirmed by direct testing, not a config problem. The secrets-scanning half of the `sonar` CLI integration above is unaffected and still works. Don't reach for `sonar analyze agentic`/`--staged` expecting a working quality check; use the pre-push hook or run its script manually instead.

**Requires `SONAR_TOKEN`** in the environment (a personal SonarCloud token, works across all these repos) — set alongside the other credentials in `~/.zshrc`. If it isn't set, the hook skips gracefully rather than blocking pushes over a missing local prerequisite; CI's own SonarCloud Scan check is still the authoritative backstop either way.

The check also skips when SonarCloud has no project for the repo, because a scanner run cannot create one and would fail whatever the code says. Every CDP repo ships `sonar-project.properties`, which is the check's only signal that a repo is in scope, so a newly created service reaches it before anyone has created its SonarCloud project. Create the project to turn the check on for that repo. `trade-imports-ins-administration` and `trade-imports-routing-proxy` are in that position: both ship `sonar-project.properties`, so the push gate covers them, but neither has the `.claude/` and `.mcp.json` integration above. To run the same check manually (e.g. mid-investigation, or on a repo without an open PR yet):

```bash
bash tools/sonar/sonar-push-check.sh <<< '{"tool_input":{"command":"git push"}}'
```

(the script reads its trigger command from that JSON on stdin, matching the real hook's contract) — or just invoke the underlying `mvn .../sonar:sonar` or `sonar-scanner` command the script runs, directly.

## Reference catalogues

The volatile catalogues live as topic files under [`docs/reference/`](docs/reference/) — read the relevant one on demand; edit the topic file, not this list:

- `tim --help`, and `tim <command> --help` for each command, with usage and the env-var contract in [`tim/README.md`](tim/README.md) — every cross-repo command and what it does.
- [`docs/reference/workflows.md`](docs/reference/workflows.md) — common workflows (setup, daily update, running the stack, tests).
- [`docs/reference/tools-index.md`](docs/reference/tools-index.md) — the hook script left under `tools/`; every other command is in `tim --help`.
- [`docs/reference/worker-references.md`](docs/reference/worker-references.md) — per-skill fan-out worker personas.
- [`docs/reference/workareas.md`](docs/reference/workareas.md) — the `workareas/` runtime-cache map.
- [`docs/reference/openspec.md`](docs/reference/openspec.md) — OpenSpec CLI, coverage gap queries, and how to read coverage rows for the Behaviour Spec under `openspec/` (authoring conventions: [`openspec/config.yaml`](openspec/config.yaml)).
