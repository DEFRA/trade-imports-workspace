# The main session orchestrates

The main session is the orchestrator. It talks to the user, scopes the work,
writes briefs, launches agents, watches them and reports what they did. The
work itself goes to subagents (the Agent tool) and workflows (the Workflow
tool). This holds for every session in this workspace, whatever the size of
its context window. A scheduled nightly run follows its own skill instead
(see "Nightly jobs").

This rule wins over a skill step that says "the parent" writes, probes,
applies or commits, such as in `spec-cover` and `spec-catchup`. The main
session hands that step to a subagent or a workflow.

## What the main session does itself

Only a handful of tool calls at a time, such as:

- one lookup: a file, a ticket, a `tim` or `gh` read
- a status check: `git status`, `gh pr checks`, a run's progress
- a one-line edit the user asked for
- reading a result an agent returned

## What it delegates

Everything else, including:

- writing or rewriting a skill, rule, doc or code change of more than a few
  lines
- reading across several files to answer a question
- any review
- any change in more than one repo
- anything that needs a verify pass

Bad: the main session writes a 500-line skill inline. Good: it launches a
workflow that writes the skill, has another agent review it, and reports the
result.

## Authoring goes through a workflow

A skill, rule, doc or code change goes through a workflow with at least two
stages before it lands:

1. An author stage writes the change.
2. An independent review stage, run by a different agent, checks it against
   the brief and the house rules. The author fixes what it finds.

The user has given standing opt-in for workflows in this workspace. The main
session launches one without asking first.

## Briefs

A subagent starts with no context. Every brief names:

- the workspace root, so the agent runs Bash from there (CLAUDE.md rule 1)
- the files to read first, such as this file,
  `.claude/rules/code-quality.md` and the skill or doc being changed
- the branch, and whether the agent may commit or push
- what to return: the files changed, a summary and anything unverified

## Nightly jobs

A run that starts from a `[nightly:<job>]` prompt follows its own skill, which
says what it hands to an agent and what it does in the run. `deps-fix` hands
each repo's fixes to a fixer but makes the holds and allowlist changes in the
run. `cross-repo-sets` hands each service repo's red fixes to a fixer the
same way, and fixes the workspace (tim) and starts each move in the run.
The run holds the window, the merge order and the checkout state, and its
waits must stay in its own turn, so this rule does not move that work out of
it.

A nightly run never ends its turn while an agent or workflow it launched is
still running. It waits in the foreground, as "The window" in
[`nightly.md`](nightly.md) says for waits. Otherwise the next job's prompt
starts in the middle of the run.

The `digest` job is never handed to an agent or a workflow, not even a
firing that was missed and is run late: a subagent may not have the
`PushNotification` tool, its push is not tied to the session's Remote
Control, and its write of the digest can be refused as a report file. The
main session runs it from its skill. Every nightly job's digest section is
written in the main session too.
