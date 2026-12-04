# Discovery and Planning — npm-upgrade Phase 1

**Job:** Discover outdated packages across all requested repos and
delegate per-package research to `general-purpose` Task subagents
following `references/PACKAGE_PLANNER.md`. Verify every package row
in every `packages.{repo}.json` has been classified before handing
off to Phase 2.

## Boundaries

Discover, fan out, gate. Do not read the migration content the
PACKAGE_PLANNER produced (it's in JSON via `tim npm packages set-classification`),
do not override classifications, do not touch source files.

## Inputs

- `{run-id}` — Jira ticket, e.g. EUDPA-20578.
- `{branch}` — the ticket's shared branch, e.g. `chore/EUDPA-668-npm-security-sweep`.

Repos default to the Node repos the skill lists under `## Repos`, all of them
beneath `repos/`. Strategy defaults to
`latest`.

---

## Step 1: Dispatcher — discover and pre-bake

One call sets up everything: discovery, per-repo best-practices
bundle, per-package context pre-bake, and gives the spawn manifest as
the JSON envelope's `.result`.

```bash
tim npm upgrade {run-id} --phase 1 --branch {branch} --json
```

Optionally narrow to a subset:

```bash
tim npm upgrade {run-id} --phase 1 --branch {branch} --repo trade-imports-animals-frontend --repo trade-imports-ins-administration --strategy minor --json
```

`.result` shape:

```json
[
  {"ticket":"EUDPA-X","repo":"...","package":"...","current":"...","target":"...","upgrade_type":"...","dependency_type":"...","context_baked":...,"context_missing":[...]},
  {"ticket":"EUDPA-X","repo":"...","package":"...",...}
]
```

Each entry is a complete spawn task for one PACKAGE_PLANNER subagent.
A refusal (no green phase 0 covering every repo at its HEAD) gives
`ok: false` with the reason in `errors[0].message`, and exit 1.

---

## Step 2: Spawn PACKAGE_PLANNER workers (parallel)

For each manifest entry, spawn one `general-purpose` Task subagent
concurrently. The spawn prompt is the same shape regardless of
context-bake state — the worker reads its pre-baked files and
hydrates anything marked partial/false.

### Spawn prompt template

```markdown
Follow the instructions in .claude/skills/npm-upgrade/references/PACKAGE_PLANNER.md.

Run ID: {ticket}
Repository: {repo}
Package: {package}
Current: {current}
Target: {target}
Upgrade type: {upgrade_type}
Dependency: {dependency_type}

Context bundle: workareas/npm-upgrades/{ticket}/{repo}/.context/{normalized-package}/
  - package-meta.json (always present)
  - usages.txt (Grep over repos/{repo}/src — may be empty if no usages found)
  - changelog.md (present iff context_baked != false and "changelog" not in context_missing)
  - migration.md (rarely present — worker normally hydrates)

context_baked: {context_baked}
context_missing: {context_missing}

Per-repo best practices: workareas/npm-upgrades/{ticket}/{repo}/best-practices.md
```

Where `{normalized-package}` substitutes `/` with `__` (so
`@hapi/hapi` → `@hapi__hapi`).

In an unattended run (SKILL.md "Unattended mode"), each manifest entry
also has `mode`, `policy` and `set`. Add them to the spawn prompt as
`Mode: unattended`, `Policy: {policy}` and `Set: {set}`. A package still
pending after the retry in Step 3 does not stop the run: the evidence
table shows it as needing a person.

---

## Step 3: Verify coverage gate

After all subagents return, run the gate:

```bash
tim npm packages verify --run-id {run-id}
```

Exit 0 → every package has `classification != null`. Move to Step 4.

Exit 1 → pending packages listed on stderr. Re-spawn PACKAGE_PLANNER
workers for the offending packages once more. If still pending after
retry, list them in the Phase 1 report as INCOMPLETE and stop.

---

## Step 4: Report

```bash
tim npm packages counts --run-id {run-id}
```

Format the operator-facing summary verbatim from that output, then
present:

```
=== PHASE 1 COMPLETE ===

Counts (from tim npm packages counts):
  Total: {N}
  Auto:    {count}  → Phase 2
  Manual:  {count}  → Phase 3
  Pending: {count}  → INCOMPLETE (re-run discovery or escalate)

By risk (manual side):
  HIGH:   {count}
  MEDIUM: {count}
  LOW:    {count}
```

---

## Notes for the worker

- PACKAGE_PLANNER writes its classification via
  `tim npm packages set-classification`. There is no markdown plan file on
  disk to inspect.
- `tim npm packages list --filter pending --json` answers "what's still
  unclassified" if you need it between worker waves; the dispatcher
  uses it inside `tim npm packages verify`.
