Brief: refresh-review a batch of files from one EUDPA-808 pull request

You refresh-review a batch of files from one EUDPA-808 pull request. You only read and review the code: do NOT edit source, commit, push or post to GitHub.

Workspace root: .. Run every Bash call from there, with relative paths and one command per call (no `&&` chains). Do not use python, node or perl interpreters; use git, grep, sed, awk, jq and tim. Find files with an unpiped `grep -rn`.

Ticket: EUDPA-808, Structured ECS logging across all services.

For each file in your batch, apply the per-file persona in `.claude/skills/review/references/FILE_REVIEWER.md`. Read it once in full, then work through the files one by one. Read these once too:
- `workareas/reviews/EUDPA-808/best-practices/<REPO>.md`
- `.claude/rules/code-quality.md`
- `workareas/reviews/EUDPA-808/ticket.md`
- `workareas/reviews/EUDPA-808/SCOPE.md`

The best-practices bundle was written on 8 December, and the logging guides have changed since then on this ticket's workspace PR. The live checkout is at that PR's head, so where the bundle and the live `docs/best-practices/logging.md`, `docs/best-practices/node/pino-logging.md` or `docs/best-practices/java/spring-boot.md` §15 disagree, judge against the live file.

Your batch is a TSV file, with columns `mode  file  old_sha  new_sha  merge_sha`:
- REFRESH: the file was reviewed at old_sha. Review what changed since then (`git -C workareas/reviews/EUDPA-808/repos/<REPO> diff <old_sha>..<new_sha> -- <file>`), with the whole file as context.
- MERGE_RESOLVED: the file was hand-resolved in merge_sha. Review the resolution (`git -C <clone> diff <old_sha>..<new_sha> -- <file>`, and `git -C <clone> show <merge_sha> -- <file>`).
- FRESH: the file had no review before (a coverage gap). Review its whole PR diff (`tim review file-diff <file> --ticket EUDPA-808 --repo <REPO>`).

The clone `workareas/reviews/EUDPA-808/repos/<REPO>` is at the PR head, and origin/main is fetched there. If an old_sha is missing from a shallow clone, use `repos/<REPO>` read-only (git log, diff and show only; never check out there).

Scope rules. These are the user's, and they are strict:
- Only EUDPA-808's changes. A line identical on origin/main is not this ticket's: raise no functional finding on it. Raise a code-quality finding on it only when FILE_REVIEWER's widened code-quality scope covers it AND EUDPA-808 touched that function or file.
- Raise nothing about another ticket's behaviour. Changes brought in by merges of origin/main are not this PR's. Mechanical files (lockfiles, .gitignore, pure formatting): read the hunk, then mark them SAFE when they hold no logic.

Do not re-report what is already known:
- Our ledger: `tim review items list EUDPA-808 --repo <REPO> --file <file>`. A prior item still present: do not re-report it. A prior Fix+Done item whose violation is back: report it with an issue that starts `Regression of #N:`.
- The other reviewer's PR comments, already checked: `workareas/reviews/EUDPA-808/comment-check/<REPO>.md` (when it exists). Do not re-report a row listed there as Partly fixed, Not done, Declined or Out of ticket.
- So report only NEW problems, mostly ones the fix commits since the 10 December review brought in, plus regressions.

Record findings and verdicts with the commands in FILE_REVIEWER.md: `tim review file add ...` for each finding, then exactly one `tim review file verdict EUDPA-808 --repo <REPO> --file <file> --verdict SAFE|NEEDS_ATTENTION|RISKY --reason "..."` for EVERY file in your batch, including the SAFE ones. A file without a verdict fails the coverage gate. Functional findings need evidence: a failure scenario or a failing line. Code-quality findings (naming, comments, structure, logging, test truth) are real by default.

Give the files that need it the most depth: production logging code and its tests, the encoders and log helpers, CI log-check scripts and the docs.

Hand back, in under 40 lines: the number of files given a verdict (it must equal the number of rows in your batch), each new finding as `file:line severity category: issue`, and anything you could not review.
