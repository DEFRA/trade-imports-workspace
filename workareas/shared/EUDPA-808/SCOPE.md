# EUDPA-808 fresh review — ticket scope

This is a **new** Fresh review. Ignore `workareas/reviews/OLD_EUDPA-808/` and any prior SAFE stamps.

## Ticket

Move every log line to CDP-kept ECS fields under a **fixed message**. No new data. Context lives only in mapped fields (`docs/best-practices/logging.md`).

Invariants (from the backlog):

- No new data is logged.
- Message is fixed text; other values go in `tenant.message` as `name value` pairs.
- Never set a reserved field except nested `trace.id`.
- Types match CDP's schema.
- No PII in any field, kept or dropped.
- User/org only as `user.id` / `tenant.id`.

## Verify against (local only)

1. Code in `workareas/reviews/EUDPA-808/repos/{repo}/` (pinned PR head).
2. Diff: `tim review file-diff {file} --ticket EUDPA-808 --repo {repo}`.
3. Plan: `workareas/shared/eudpa-808-structured-ecs-logging-across-all/plans/` (especially `inc-005.md` twin-fixes).
4. Docs: `docs/best-practices/logging.md`, `docs/best-practices/node/pino-logging.md`, `docs/best-practices/java/spring-boot.md`, `.claude/rules/code-quality.md`.
5. Twin of the same helper in a sibling service.

Do not assume a twin is correct. Quote file:line from both.

## In scope

EUDPA-808 increments inc-001…inc-005 (subjects `EUDPA-808` or `inc-00N` on this branch). Logging helpers, call sites, CI log-check scripts, tests of those, logging guides.

## Out of this ticket — do not raise findings

- Files whose **only** commits vs `origin/main` are merges of another ticket (`EUDPA-824`, `EUDPA-879`, Dependabot, `chore(deps)`, npm cross-spawn cooldown that is not a logging change).
- `trade-imports-routing-proxy` and `trade-imports-ins-tests` empty diffs (branch coordination only).
- Other tickets' behaviour (paging, OIDC/Redis, admin notifications).

How to verify a file is out of ticket:

```
git -C repos/{repo} log --oneline origin/main..HEAD -- {file}
```

If every commit is `Merge origin/main` / another ticket key, verdict SAFE with reason naming those commits. No findings.

## How to review (required)

Follow `.claude/skills/review/references/FILE_REVIEWER.md` for **each** file.

**Forbidden:** bulk scanners, Python/Node loops that stamp SAFE, skipping the file body, copying the previous review.

Lockfiles / `.gitignore` / pure mechanical format: read the hunk, then SAFE if no logic.

Production logging files and their tests: read the whole file, related test, twin helper, and logging.md mapping. Raise code-quality findings by default. Functional findings need evidence.

Record with `tim review file add` (if any) then **always** `tim review file verdict`.
