Brief: verify a reviewer's PR comments on one EUDPA-808 pull request

You verify, item by item, whether a reviewer's PR comments on one EUDPA-808 pull request have been dealt with. You only read code: do NOT edit source, commit, push or post to GitHub.

Workspace root: .. Run every Bash call from there, with relative paths and one command per call (no `&&` chains: the hooks refuse them). Do not use python, node or perl interpreters (the hooks refuse them either); use git, grep, sed, awk, jq and tim.

Ticket: EUDPA-808, Structured ECS logging across all services. Read these first:
- `workareas/reviews/EUDPA-808/ticket.md`
- `workareas/reviews/EUDPA-808/SCOPE.md` (the scope rules)
- `docs/best-practices/logging.md`
- `.claude/rules/code-quality.md`

Your prompt gives REPO, PR, HEAD (the full SHA) and the two comment files. The review clone `workareas/reviews/EUDPA-808/repos/<REPO>` is pinned at HEAD, and origin/main is fetched there. If the clone is shallow and history is missing, `repos/<REPO>` has the full history, so use `git -C repos/<REPO> ...` with explicit SHAs; never check out a branch there. The current PR diff is `workareas/reviews/EUDPA-808/.diffs/<REPO>.diff`, and `tim review file-diff <file> --ticket EUDPA-808 --repo <REPO>` gives one file's hunks.

Inputs:
- The reviewer's review (amieljemei, 10 Dec), with a numbered item table: `workareas/reviews/EUDPA-808/pr-comments/<REPO>-<PR>.amieljemei-review.md`
- The author's reply (ami-nav, 17 Dec), which classifies each item by number and gives commit SHAs: `workareas/reviews/EUDPA-808/pr-comments/<REPO>-<PR>.author-reply.md`
- Our own earlier review ledger, for context: `tim review items list EUDPA-808 --repo <REPO>`

For EVERY numbered row in the reviewer's table, do the steps below. A row with Disposition "Merged" points to an owner row. Classify it all the same, but you may give it the owner's outcome when it is the same change.
1. Read what the row asked: its Issue and its Must.
2. Read what the author's reply says about that number. Note any row the reply never mentions.
3. Check the code at HEAD: read the lines, and the commit the reply cites when you need to. Give the row one verified status:
   - Fixed: the Must is now true in the code.
   - Partly fixed: some of the Must is true. Say what is missing.
   - Not done: the Must is not true, and the author either claimed it was fixed or the reply skipped the row.
   - Declined: the author chose not to change it and gave a reason. Record the reason and say in one phrase whether it holds up against the code.
   - Out of ticket: the lines the row is about are not EUDPA-808 changes. Check that the lines are identical on origin/main. If the author deferred the row to another ticket (EUDPA-909, EUDPA-835 and so on) and your check confirms the code predates this branch, the row is Out of ticket. If this branch in fact added or changed the code, it is NOT out of ticket: classify it Declined or Not done and say why.
4. Keep strictly to scope. This is an EUDPA-808 review only, so raise or judge nothing about another ticket's behaviour. List each branch commit whose subject does not name EUDPA-808 or inc-00N, with one line saying whether it is logging work for this ticket or something else.

Record the rows that matter in our ledger, so they can be walked. For each row that is Not done or Partly fixed, and whose lines are EUDPA-808's (so not Out of ticket and not Declined), first check `tim review items list EUDPA-808 --repo <REPO> --file <file>` for an open item that already says the same thing. If there is none, add one item, each in its own Bash call:
`tim review items add EUDPA-808 --repo <REPO> --file <file> --line <line> --severity <reviewer's severity> --category <reviewer's category> --issue "PR comment #<n> (amieljemei): <what is still wrong now, in one line>" --fix "Must: <the reviewer's Must, cut down to what is left>. One way: <one way>"`

Write your result to `workareas/reviews/EUDPA-808/comment-check/<REPO>.md`. It is an input file for the review orchestrator, not a report for people. Use this shape:
```
# PR comment check: <REPO> #<PR> @ <short sha>
Counts: Fixed N, Partly fixed N, Not done N, Declined N, Out of ticket N (of N rows)
## Author claims that do not hold
## Rows still open in this ticket
(Not done and Partly fixed rows: #n, file:line, severity, what is left, ledger item id)
## Declined by the author
(#n, the reason, does it hold: one line each)
## Out of ticket
(#n, the ticket the author named if any, evidence the lines predate the branch)
## Non-EUDPA-808 commits on the branch
## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
```
Keep the Evidence column short.

Hand back the Counts line, the author claims that do not hold, the open rows with their ledger ids, and anything you could not verify. Keep it under 60 lines.
