---
name: nightly-start
description: 'Start, or restart, the scheduled nightly maintenance jobs in an ordinary Claude Code session that the person opens at the workspace root over SSH with Remote Control on, and leaves open: check the session is ready (SONAR_TOKEN set, no ANTHROPIC_API_KEY, gh signed in, tim on PATH, the kill switch off, every checkout clean outside workareas/, every repo in the Node set cloned), check a test push notification reaches the phone, fetch every repo, delete the nightly crons this session registered before, then register every job config/nightly-jobs.json turns on as a recurring session cron, report when each runs next and when they all expire, and offer to run one job now so the person can watch it work. Run it when the session starts and again every 7 days, because recurring crons expire after 7 days. Triggers: "/nightly-start", "start the nightly jobs", "restart the nightly jobs", "register the nightly crons". NOT for running a nightly job by hand (run that job''s own skill), NOT for changing what a job may do (edit .claude/rules/nightly.md), and NOT for adding a job or changing its schedule (edit config/nightly-jobs.json, then run this).'
---

The nightly jobs run in an ordinary interactive Claude Code session on an
always-on Mac. Connect to the Mac over SSH, open
`claude --remote-control` at the workspace root, run `/nightly-start` and
leave the session open. The jobs fire while the
session is idle, and you can watch each one work in that window, or from
the Claude app through Remote Control.

Remote Control is what carries the morning's push notification to your
phone: without it the digest job can only try a desktop notification,
which a headless Mac never shows.

`CronCreate` registers the jobs for this session only, and a recurring cron
expires after 7 days. This skill sets them up in one command, so the weekly
restart is one command too.

It registers what [`config/nightly-jobs.json`](../../../config/nightly-jobs.json)
turns on. What each job may do once it fires is in
[`.claude/rules/nightly.md`](../../rules/nightly.md).

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene** — one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".

## When to use

| Trigger | What to do |
|---|---|
| "/nightly-start", "start the nightly jobs" | Steps 1 to 7, in a session opened at the workspace root over SSH |
| "restart the nightly jobs", the 7-day expiry is near | Steps 1 to 7. Step 5 deletes the old crons first, so nothing runs twice |
| "stop the nightly jobs" | Not this skill. Create the stop file (see "Stopping the jobs") |

## Steps

Stop at the first step that fails. Report what failed and what the person
should do, and register nothing. A half-ready session must not run jobs
unattended.

### 1. Check the session

Run:

```bash
tim nightly check --fetch --json
```

If the shell cannot find `tim`, stop: tim is not on PATH. Tell the person to run
`npm --prefix tim link` from the workspace root and restart the
session.

`tim nightly check` fetches origin in the workspace and every cloned repo,
then checks:

| Check | Fails when |
|---|---|
| `sonar-token` | `SONAR_TOKEN` is not set, so the Sonar push gate would skip |
| `no-anthropic-api-key` | `ANTHROPIC_API_KEY` is set, so the session would bill the API |
| `stop-file` | `workareas/nightly/STOP` exists |
| `jobs-config` | `config/nightly-jobs.json` is missing or invalid, its `window` included |
| `clean-checkouts` | the workspace or a cloned repo has uncommitted changes. Changes under the workspace's `workareas/`, tracked or untracked, do not count |
| `node-set-checkouts` | a repo in the Node set (`tim deps node status`) has no checkout, so the cross-repo-sets job would hold back every Node move but a security move. Clone it with `tim workspace setup` |
| `fetch` | fetching origin failed in the workspace or a repo |

If `result.ready` is false, print each check whose `ok` is false, with its
`detail`, and stop. An environment variable is fixed in `~/.zshrc`, then a new
session. Do not clean a checkout for the person: the changes may be someone's
work.

### 2. Check GitHub sign-in

Run:

```bash
gh auth status
```

If it exits non-zero, stop and tell the person to run `gh auth login`. tim has
no GitHub commands (CLAUDE.md rule 8), so this check lives here.

### 3. Check a push notification reaches the phone

The digest job's notification must reach the person's phone overnight,
when nobody is at the Mac. That needs Remote Control in this session and a
one-time setup on the Mac and the phone.

First, run `printenv CLAUDE_CODE_DISABLE_NOTIFICATION_PRESENCE_CHECK`. If it
does not print `1`, tell the person, without stopping, that a push can be
skipped while the terminal looks active. The morning's push is sent when
nobody is at the terminal, so this setting is not required.

Then check each of these, in order, and stop at the first that fails,
telling the person how to fix it:

| Check | How | Fix |
|---|---|---|
| Remote Control is connected | Ask the person to run `/remote-control` and say whether it shows connected, with no "No mobile registered" warning | Run `/remote-control`. It needs a claude.ai sign-in, not an API key. For "No mobile registered", open the Claude app on the phone so it registers, then run `/nightly-start` again |
| Mobile push is on | Ask the person whether "Push when Claude decides" is on in `/config` | Turn it on in `/config` |
| The phone can receive it | Ask the person whether the Claude app on their phone is signed in to the same account, with notifications allowed and Claude allowed through Focus | Install the Claude app, sign in, accept the notification prompt, and add Claude to Focus |

Then send a test. Ask the person to take their hands off the keyboard and
watch their phone, and send one with the `PushNotification` tool:

```text
Nightly: test push from /nightly-start. The digest link arrives this way each weekday morning.
```

Only a result containing "Mobile push requested" means the push went to
the phone. "Terminal notification sent" on its own is the desktop
notification, which a headless Mac never shows.

| The result | What to do |
|---|---|
| Contains "Mobile push requested", and the person says the phone showed it | Go on to step 4 |
| Contains "Mobile push requested", but the phone showed nothing | Stop. The person checks the app's notification and Focus settings, then runs `/nightly-start` again |
| "Mobile push not sent (Remote Control inactive).", with or without "Terminal notification sent." before it | Stop. Remote Control is off: run `/remote-control`, then `/nightly-start` again |
| "Push not sent — mobile push is disabled in /config." | Stop. Turn on "Push when Claude decides" in `/config`, then run `/nightly-start` again |
| "Not sent — this terminal is active, ..." | Expected: the person is at the terminal while running `/nightly-start`. Do not stop. Say the push was skipped because the terminal is active, and that the morning digest's push is sent when nobody is at the terminal. Go on to step 4 |
| The tool is missing or errors | Stop. Push runs through Anthropic's servers, so the session must be signed in to claude.ai, not Bedrock, Vertex or Foundry |

Remote Control must also be on when the session restarts. When
`~/.claude/settings.json` has no `"remoteControlAtStartup": true`, tell the
person, without stopping: add it there, or always start the session with
`claude --remote-control`. It must be the user settings file. Project
settings ignore it, so it cannot go in the workspace's committed
`.claude/settings.json` (an exception to CLAUDE.md rule 9).

### 4. Pick the jobs to register

From `result.jobs` in step 1, take every job whose `enabled` is true. If there
are none, say so, run step 5 to clear any old nightly crons, and stop: there is
nothing to register.

### 5. Delete the old nightly crons

Call `CronList`. For every cron whose prompt starts with `[nightly:`, call
`CronDelete` with its id. Leave every other cron alone: it is not this skill's.

### 6. Register the jobs

For each job from step 4, call `CronCreate` with:

- `cron`: the job's `cron`, exactly as written (local time)
- `prompt`: the job's `cronPrompt`, exactly as written. It starts with the
  `[nightly:<name>]` marker step 5 finds next time
- `recurring`: true

Do not change a job's minute. The registry already avoids minutes 0 and 30.

### 7. Report

Call `CronList` again and print a table with a row for each nightly cron:

| Job | Cron | Next run | Purpose |
|---|---|---|---|

Take "Next run" from `CronList`, not from the cron expression: the scheduler
can run a job a little late.

Then read the out-of-hours window the jobs work in:

```bash
tim nightly window --json
```

Then say:

- the jobs work only inside the window `config/nightly-jobs.json` sets
  (`window`), and whether it is open now: until `result.closesAt` when
  `result.open` is true, or from `result.opensAt` when it is not. A work
  job that fires while the window is closed ends at once and does nothing
- the crons expire 7 days from now, on the date (for example
  "21 November 2026"), so run `/nightly-start` again before then
- the jobs fire only while this session is idle, so leave it open with no
  prompt running, and keep the Mac awake. A job that fires while another
  runs starts once that one ends, and the work jobs take turns inside the
  window. Each job works in this terminal, so you can watch it
- the digest for each weekday morning will be at
  `workareas/nightly/<yyyy-mm-dd>/digest.md`, committed to
  `reports/dependency-updates.md` in this workspace through its own pull
  request, at
  <https://github.com/DEFRA/trade-imports-workspace/blob/main/reports/dependency-updates.md>,
  and a push notification on the phone carries that link, or the report's
  pull request when it has not merged. Monday's covers the whole weekend
- the digest job runs in this session, from its cron. If its firing is
  missed, run it here, never in a subagent

Then offer to run one job now, so the person can watch it work without
waiting for its cron. List the jobs from step 4 by name and ask which one to
run, or none. When the window is closed, say that a work job would end at
once, so only the digest job does anything now. If they name one, call
`CronCreate` with:

- `cron`: the next minute, in local time
- `prompt`: that job's `cronPrompt` from step 1, exactly as written, so it
  starts with `[nightly:<name>]` and runs under
  [`.claude/rules/nightly.md`](../../rules/nightly.md) as it would at night
- `recurring`: false

Tell the person it starts within a minute, once the session is idle.

## Stopping the jobs

Create the stop file. Every job checks it first and ends without doing
anything:

```bash
echo "Reason for stopping" > workareas/nightly/STOP
```

Delete the file to turn the jobs back on. To remove the crons as well, call
`CronList`, then `CronDelete` for each `[nightly:` cron.
