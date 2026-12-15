# prototype-tooling-comparison: deferred work

What this is: everything the design prototype programme pushed out of `backlog.json`, because a person decides it or it lives in another team's repo. The build loop never builds these.

Written 10 December 2026, for Sam's ruling to build the combined proposal now.

## Before the build loop can start

**The whole run waits for Sam to create the design prototype repo in the CDP Portal and clone it.** No row launches before that, the workspace-only factory row (inc-025) included.

- The branch lifecycle needs `feat/NO_JIRA-design-prototype` open, with a pull request, in every repo the envelope names.
- `tim build branch --open` checks every envelope repo first. While one is not cloned it refuses them all, with "Nothing changed.".
- The loop's preflight also stops when the envelope and the args name different repos.

| What | Why | Who acts | State |
|---|---|---|---|
| Create `DEFRA/trade-imports-prototype` from the CDP Portal with the prototype template (`DEFRA/cdp-node-prototype-template`), then clone it to `repos/trade-imports-prototype` | The loop opens its branch in every envelope repo before any row, and cannot while this one does not exist | Sam, in the CDP Portal | Done 11 December: created as `trade-imports-prototype` and cloned |
| Open `feat/NO_JIRA-design-prototype` in every repo the backlog builds (`tim build branch shared/prototype-tooling-comparison --open`), push it and raise the draft pull requests | The branch lifecycle builds onto a branch that already exists, with its pull requests open | The orchestrating session, once the repo is cloned | Open |
| Commit `backlog.json`, `deferred.md`, `plan.md` and `README.md` in this folder, by explicit path, on the workspace's `feat/NO_JIRA-design-prototype` | The loop commits "record <id> as landed" only when git tracks the backlog. Untracked, progress would live only in this machine's working tree (workspace rule 10) | The orchestrating session, once the workspace branch is open and before the first launch | Open |
| Give the service a `PASSWORD` secret in the CDP Portal | Basic auth is on by default for prototypes in CDP, so the hosted copy needs a password. It is never written in the repo | Sam, in the CDP Portal | Done 11 December: set for dev and ext-test |
| Protect `main` in the design prototype so a pull request merges only on a green check | A GitHub repo setting, not code | Claude, with gh | Done 11 December: ruleset "Protect main branch", as the plants frontend has: no deletion, no force push, the "Run Pull Request Checks" check required (inc-002 adds it) |

## Sam: wire the prototype's Claude Code hooks

Agents may not write `.claude/settings.json` (a workspace hook protects it), so this one file is Sam's. Once inc-002 has landed the two guard scripts, create `repos/trade-imports-prototype/.claude/settings.json` on `feat/NO_JIRA-design-prototype` with the contents below, commit and push. It merges NRF's two guards with a session-start pull of `main` that never blocks the session.

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "git -C \"$CLAUDE_PROJECT_DIR\" pull --rebase --autostash origin main || true",
            "timeout": 60,
            "statusMessage": "Pulling the latest main"
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Edit|Write|MultiEdit|NotebookEdit|Bash",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/guard-written-copy.sh",
            "timeout": 10,
            "statusMessage": "Checking for written-copy changes"
          },
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/guard-latest-version.sh",
            "timeout": 10,
            "statusMessage": "Checking the journey version"
          }
        ]
      }
    ]
  }
}
```

`USE_HTTPS=false` needs nothing from Sam: the image sets it itself (inc-002), so no `DEFRA/cdp-app-config` change is needed.

Not chosen: landing the factory row first, by launching once with `designproto` taken out of both the envelope and the args, then putting it back before inc-002. It edits the envelope twice for one workspace-only row, and creating the repo is one Portal step.

## When designers first get something

The branch lifecycle merges nothing, and CDP publishes and deploys the design prototype from `main`. Without a merge, the hosted copy shows the bare template until all 14 rows have landed.

So the design prototype's pull request merges at two points mid-run:

| After | What designers get on the hosted copy |
|---|---|
| inc-002, the light tool | Content pages, custom pages and plain Kit pages, behind the password |
| inc-008, the real-journey base | Today's real germinal products, live animals and plants journeys under the light tool |

Each time:

1. Merge the design prototype's pull request once every check is green. Keep the branch: do not delete it on merge.
2. Deploy the published image from the CDP Portal if it does not deploy itself.
3. Before the next launch, open a new pull request on `feat/NO_JIRA-design-prototype` in the design prototype. Without an open one, the next row stops at `no-open-pr`.

Who merges: Sam, or the orchestrating session on green under Sam's rule for merging his own pull requests. Only the design prototype's pull request merges at these points; the frontends' and the workspace's stay open until the run ends.

## Moved out of the backlog

| What | Why | Where it lives | State |
|---|---|---|---|
| Repair the plants prototype (inc-001): the silent Pages failure, sync pull request 42, designer pull request 26 and workspace twin 181, dead Sonar hooks, `PROTOTYPE.md` | The design prototype does not need it, and the plants prototype is not a repo this backlog builds | `trade-imports-plants-prototype`. Who acts: Sam, or a session he starts | Not raised |
| Retire the plants prototype and slim down (inc-012) | A person's decision. The old plan waited for realistic data, walkthroughs, fresh from main and a designer starting from main; Sam decides when those are enough | `trade-imports-plants-prototype`, `trade-imports-workspace` prototype skill and docs. Who acts: Sam | Not raised |
| Retire the Heroku prototype (inc-015): archive it read-only, turn off `journey-demo/` CI, point docs at the design prototype | A person's decision, in another organisation's repo (`defra-design/GB-notification-service`). The designers decide when they have moved | Who acts: Sam with the UCD team | Not raised |
| Pull requests to NRF's `DEFRA/content-driven-prototype`: `links:`, the NRF fixes, the hardening fixes, the page types | Another team's repo. Our extensions sit in their own files, so offering them later stays cheap | Who acts: Sam, with Henry's team | Not raised |
| Ask Henry's team what shape of date, reveal, task list and add-another types upstream would accept | Another team's answer. The page types row builds without it | Who acts: Sam | Not asked |
| A shared tools package with NRF (inc-013) | Needs Henry's team to agree, and their repo | Who acts: Sam, with Henry's team | Not raised. Default: offer it; if they decline, keep the tools in our repo |
| Germinal products journey smoke FIT spec and `flow/fixtures/happy-path.json` in the animals frontend (inc-016) | Germinal products is not on the animals frontend's `main` yet, so these belong on its own branch (`feat/EUDPA-854-design-release-2-1-germinal-products`, pull request 529), not `feat/NO_JIRA-design-prototype`. The base seeds germinal products from its own scenario until then | The germinal products theme. Who acts: Sam, for that theme's backlog | Not raised |
| Each of the three designers opens their own latest Heroku work on the hosted copy and reports any difference | A person's check. The lift's smoke test and walkthroughs are the loop's evidence | Who acts: the UCD team | After inc-014 lands |
| Show the editor preview (`.claude/launch.json`) and the pull-on-start hook working in a Claude Code on the web session | A person's check: the loop cannot open a Claude Code on the web session. inc-002's tests cover the set-up itself | Who acts: the UCD team's most active designer, with Sam | After inc-002 merges |
| Fix an engine fault that blocks a designer's content pull request before that designer's next session | A standing promise, not code. The failing check names the engine owner | Who acts: the engine owner, Sam until a second owner is named | From the first merge |
| Name an animals frontend engineer as second owner of the proxy contract | A person's decision | Who acts: Sam | Not done |
| A monthly scheduled comparison of NRF's tool and engine files with ours | A scheduled job a person registers, not a row | Who acts: Sam | Not set up |

## Dropped, not deferred

| What | Why |
|---|---|
| Pilot A and Pilot B | Sam's ruling: build now, no pilot gates. The UCD team plays with what is built |
| The second spike (inc-017) | Its checks on germinal products became tests in the base row (inc-008). The designer trial, the hosted-shaped start and the CDP platform's answer went with the ruling: hosting is solved the way NRF does it |
| The germinal products pilot slice (inc-005) | It was Pilot A's hard slice. The base gives germinal products as the real journey |

## Follow-ups from the real-journey base

The build loop raised these when the real plants and animals frontends went under the design prototype. None blocks the next rows.

- Let a set hold more than one overlay at once: decide how two overlays of one set share one origin (a host per overlay, or versioned overlays where the latest runs).
- Show each real page live on an overlay's screen wall, on one of the participant's seeded examples, and draw the gates' branches on its flow diagram.
- Add a gate rung for the design prototype's `test:base`, on port 3057, so the loop runs the base on every row that touches it.
- Pin each frontend's `scripts/lighthouse/seed-notification.js` and `journey-client.js` exports in its contract test, since the prototype's seeding imports them.
- Delete the prototype's kept germinal scenario and seeder once the animals frontend's germinal set has its own `happy-path.json` and seeder on main.
- Make the plants frontend's `src/server/app/docs/test-ownership.md` true about what `fit/` holds (it says only `sign-in.js`).
- Give the Node runtime in the prototype's image one source, so a frontend `.nvmrc` bump moves the Dockerfile `ARG` with it.
- Give each overlay of one frontend its own `SESSION_CACHE_NAME` as well as its own `AUTH_SESSION_COOKIE_NAME`. Today every overlay's yar cookie is called `session` on one origin, so overlays overwrite each other's session.

## From the words-back row (tim prototype words)

The build loop raised these when `tim prototype words` landed. None blocks the next rows.

| What | Why | Who acts | State |
|---|---|---|---|
| Add `tim prototype words` to `docs/handoff.md`, `CLAUDE.md` and `DESIGNERS.md` in `repos/trade-imports-prototype`. In `CLAUDE.md`, add it to the command list and to the rule that it writes nothing into the prototype. In `DESIGNERS.md`, say it is how a taken page's words reach the real service | Designers and agents read those three files to learn the commands, and none of them names this one | The orchestrating session, in the design prototype | Open |
| Correct `repos/trade-imports-plants-prototype/.claude/rules/copy.md:16`, then decide whether the real frontends' copy parity tests should refuse `[Welsh needed]` before release | The line says the real copy parity tests refuse `[Welsh needed]`, and they do not | Sam decides the parity rule. A session corrects the line | Open |
| Let a `frontend-change` recipe take a `tim prototype words` patch (`words.patch`) as its input, rebasing it from the base pin onto `main` | The patch reaches a real frontend only through `frontend-change`, and no recipe takes it yet | The orchestrating session, in `.claude/skills/frontend-change` | Open |
| Record at take time, in each taken page's base record written by `tim/src/prototype-page/take-files.js`, which state a state-keyed copy leaf showed | Words can then write a patch for that one state. Today it lists that leaf for an engineer | The orchestrating session, in tim | Open |
