# prototype-tooling-comparison: deferred work

What this is: everything the design prototype programme pushed out of `backlog.json`, because a person decides it or it lives in another team's repo. The build loop never builds these.

Written 10 December 2026, for Sam's ruling to build the combined proposal now. Tidied 30 December 2026, after the build loop finished: 62 rows done, 4 deferred, 4 merged into others, 2 dropped.

During the run, two things changed what is left here:

- Snapshots replaced running the real frontends behind the prototype (inc-026 cut it). Every follow-up about overlays, taking a page, write-through, the ledger, adopt and the data sync went with it.
- Every Heroku version is now a content journey, and the lift is deleted (inc-043). Every follow-up about lifted Heroku pages went with it.

## Sam: wire the prototype's Claude Code hooks

Still open: `repos/trade-imports-prototype/.claude/settings.json` does not exist yet.

Agents may not write `.claude/settings.json` (a workspace hook protects it), so this one file is Sam's. The two guard scripts are in `.claude/hooks/`. Create the file on `feat/NO_JIRA-design-prototype` with the contents below, commit and push. It merges NRF's two guards with a session-start pull of `main` that never blocks the session.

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

## Moved out of the backlog

The four deferred rows, then the person actions still open.

| What | Why | Where it lives | State |
|---|---|---|---|
| Repair the plants prototype (inc-001): the silent Pages failure, sync pull request 42, designer pull request 26 and workspace twin 181, dead Sonar hooks, `PROTOTYPE.md` | The design prototype does not need it, and the plants prototype is not a repo this backlog builds | `trade-imports-plants-prototype`. Who acts: Sam, or a session he starts | Not raised. Pull requests 42, 26 and 181 still open on 30 December |
| Retire the plants prototype and slim down (inc-012) | A person's decision. Snapshots now stand where fresh from main was planned (see the row's note); Sam decides when designers have moved | `trade-imports-plants-prototype`, `trade-imports-workspace` prototype skill and docs. Who acts: Sam | Not raised |
| Retire the Heroku prototype (inc-015): archive it read-only, turn off `journey-demo/` CI, point docs at the design prototype | A person's decision, in another organisation's repo (`defra-design/GB-notification-service`). The designers decide when they have moved | Who acts: Sam with the UCD team | Not raised |
| A shared tools package with NRF (inc-013) | Needs Henry's team to agree, and their repo | Who acts: Sam, with Henry's team | Not raised. Default: offer it; if they decline, keep the tools in our repo |
| Pull requests to NRF's `DEFRA/content-driven-prototype`: `links:`, the NRF fixes, the hardening fixes, the page types, and the items under "Offering our changes to NRF" below | Another team's repo. Our extensions sit in their own files, so offering them later stays cheap | Who acts: Sam, with Henry's team | Not raised |
| Ask Henry's team what shape of date, reveal, task list and add-another types upstream would accept | Another team's answer. Our page types are built (inc-004) without it | Who acts: Sam | Not asked |
| Each of the three designers opens the converted journey of their own latest Heroku work on the hosted copy and reports any difference | A person's check. The side-by-side conversion check is the loop's evidence | Who acts: the UCD team | Once the design prototype's pull request has merged and deployed |
| Show the editor preview (`.claude/launch.json`) and the pull-on-start hook working in a Claude Code on the web session | A person's check: the loop cannot open a Claude Code on the web session. inc-002's tests cover the set-up itself. Needs Sam's hooks file above first | Who acts: the UCD team's most active designer, with Sam | Open |
| Fix an engine fault that blocks a designer's content pull request before that designer's next session | A standing promise, not code. The failing check names the engine owner | Who acts: the engine owner, Sam until a second owner is named | From the first merge |
| A monthly scheduled comparison of NRF's tool and engine files with ours | A scheduled job a person registers, not a row | Who acts: Sam | Not set up |

## Dropped, not deferred

| What | Why |
|---|---|
| Pilot A and Pilot B | Sam's ruling: build now, no pilot gates. The UCD team plays with what is built |
| The second spike (inc-017) | Its checks on germinal products became tests in the base row (inc-008). The designer trial, the hosted-shaped start and the CDP platform's answer went with the ruling: hosting is solved the way NRF does it |
| The germinal products pilot slice (inc-005) | It was Pilot A's hard slice. Germinal products is now one of the first snapshots (inc-030) |
| Germinal products journey smoke and `happy-path.json` in the animals frontend (inc-016) | Dropped 15 December by the snapshot design: nothing seeds or walks a running real frontend behind the prototype any more, and a snapshot's example answers come from its capture traces. A germinal journey smoke for engineering's own sake belongs to the germinal products theme |

## From the words-back row (tim prototype words)

| What | Why | Who acts | State |
|---|---|---|---|
| Add `tim prototype words` to `docs/handoff.md`, `CLAUDE.md` and `DESIGNERS.md` in `repos/trade-imports-prototype`. In `CLAUDE.md`, add it to the command list and to the rule that it writes nothing into the prototype. In `DESIGNERS.md`, say it is how a snapshot journey's changed words reach the real service | Designers and agents read those three files to learn the commands, and none of them names this one | The orchestrating session, in the design prototype | Open |
| Correct `repos/trade-imports-plants-prototype/.claude/rules/copy.md:16`, then decide whether the real frontends' copy parity tests should refuse `[Welsh needed]` before release | The line says the real copy parity tests refuse `[Welsh needed]`, and they do not | Sam decides the parity rule. A session corrects the line | Open |
| Let a `frontend-change` recipe take a `tim prototype words` patch (`words.patch`) as its input, rebasing it from the snapshot's commit onto `main` | The patch reaches a real frontend only through `frontend-change`, and no recipe takes it yet | The orchestrating session, in `.claude/skills/frontend-change` | Open |

## Follow-ups from the rest of the build run

The build loop raised these as rows landed. None blocks the design prototype from working. Each says what to do and why.

### Content journeys and page types

- Let a designer set `featured` and `headline` on a content journey's scenario, with the setting in `content/README.md` and a loader check.
- Port the plants prototype's error-state story to every journey: each page sent empty first, with its error summary pictured. Snapshots already keep the error states their traces show (inc-045).
- Settle one word for asking for videos before designers use both: the plants prototype uses `[no video]` and the design prototype uses `[video]`.
- Let the converted dashboards' MoJ date-range filters share one date-picker partial with the date page type's template.

### Questions for the designers from the Heroku conversion

- Ask the designers whether the Heroku commodities that share one tariff code (cat, dog, ferret, other live mammals) should take the real species split by name.
- Decide whether the Heroku address book shows a tab for records with no role, as the real pickers list them.

### The real frontends

- Write germinal products page specs, so its obligation checks, and a snapshot's Not built yet list, cite requirement ids.
- Make the plants frontend's `src/server/app/docs/test-ownership.md` true about what `fit/` holds (it says only `sign-in.js`).

### Docs and routing designers

- Route the design prototype's designer requests through the `prototype` skill, which today knows only the plants prototype.
- Extend the designer onboarding in `docs/agent-onboarding.md` to the design prototype, now its designer guide exists.
- Add `tim prototype snapshot` to the workspace `CLAUDE.md` tim block, which lists every other snapshot command.

### The design prototype's dependencies, checks and scripts

- Add a lint script (ESLint and the Nunjucks comment check the frontends run) to the design prototype, and a gate rung for it.
- Make the design prototype's Vitest run write a coverage report, and add a `tim build coverage` rung for it.
- Make the design prototype's Playwright and Vitest versions part of the cross-repo and policy checks in `config/dependency-sets.json`, so the nightly cross-repo-sets job moves them with the frontends.
- Add a row for the design prototype to the "who moves dependencies" tables in the nightly cross-repo-sets and changelog-driven skills. It has no upstream sync, and the row should say whether govuk-frontend moves in it.
- Add `tests/e2e/errors.spec.js` and `flow-diagram-offline.spec.js` to `upstream.json`'s excluded list if upstream's next change to them conflicts with the content-journey filter.

### Tidying the design prototype's code

- Bring our own engine files and views to the house comment rules: `flow.js`, `back-link.js`, `history.js`, `handoff-marks.js`, `app/config/shared/journeys.js`, `app/views/tools/journey.html` and the journey-engine templates the rows did not edit.
- Give the `app/routes/*.js` modules plain routers. Each gets its router from `setupRouter()` and is also `router.use`d by `app/routes.js`, so every one is mounted twice.
- Replace the wait loop in `tests/image/image.global-setup.js` with the wait in `scripts/walkthrough/port-probe.js`, so there is one wait-until-answering.
- Move the pinned-commit fetch, extract and step helpers out of `app/lib/real-journeys/checkout.js` into their own module if a third user arrives. Today the snapshot data read (`scripts/read-snapshot-data/read-commit.js`) is the second.
- Decide whether `atStep` in `app/lib/real-journeys/checkout.js` should name the operation now the snapshot data read reuses it. Today every failure reads "Preparing <subject> failed at <step>".

### Tidying tim

- Have `tim/src/spec/signed-off/diff.js` read whether a scenario is signed off through the reader `maturity.js` exports, instead of its own `SIGNED_OFF_LINE` at line 19, so the Signed off line has one owner.
- Make `pageMarkdownOf` (`tim/src/prototype-page/page-files.js:99`) write through the page-file serialiser in `page-merge.js`, so tim has one page-file writer.
- Remove the ruling id (C-069) from the comment at `tim/src/test-support/workflow-runtime.js:4`, against the house rule on ids in code.

### Offering our changes to NRF's content-driven prototype

Another team's repo (`DEFRA/content-driven-prototype`), so a person offers these, as in "Moved out of the backlog". Each one taken shrinks what `npm run sync:upstream` has to reconcile.

- Offer the defra-id layouts and the exported page lookup.
- Offer the loader's log-once refusal, the preview store and the whole-tree handoff tagging in `publish.yml`.
- Offer a comment tidy of the upstream engine files (`loader.js`, `router.js`, `validation.js`, `markdown.js`, `journeys.js` and the journey-engine templates), which describe other modules, give rationale and doc-comment internal helpers. Take it back through `npm run sync:upstream`, then bring any taken engine file still left to the house rules.

## Follow-ups for the build loop and tooling

Raised while the build loop ran the design prototype rows. None is design prototype work, but each affects the next run.

- Watch the first real verdicts of the light agent that now confirms each line the plan lint flags as code text, and correct it if it clears dictation or flags real code.
- The tests repo's `main` publish still re-tags `latest` in ECR, and may fail on the immutable-tag error now ECR tags are immutable.
- Set an ECR lifecycle rule for the old per-commit branch tags pushed between 13:36 and 15:00 on 14 December, so they do not pile up.
- Check `docs/best-practices/github-actions.md` section 10, which may be untrue now ECR tags are immutable.
- The plants frontend's E2E k6 smoke check "events reached the dashboard read model" (live animals) failed once on 15 December, at tests commit `e0e48b9c`. Investigate if it fails again.
- Say plainly in `tim/README.md` and the requirements pipeline's `references/machine-tuning.md` ("Tuning the gate to a machine") that `tim capture` reads the machine config as well as the gate. It now does (`tim/src/capture/run.js`).
- Confirm the line range for `chooseSignIn` in `tests/e2e/renew-juggling-licence.spec.js` when moving it. A plan cites 38 to 42 and its review cites 38 to 41.
