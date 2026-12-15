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

## Follow-ups from the rest of the build run

The build loop raised these as the later rows landed, from taking a page to adopting a content journey. None blocks the design prototype from working. Each says what to do and why.

### Taking, handing over and adopting pages

- Detect the view-model read at a pin and let taken live-data pages (check answers, the hub, the dashboard and the pickers) use it. Today tim refuses those pages at a pin whose frontend gives no view model.
- Take the view-model read onto germinal products' branch, so germinal products uses the read rather than the answers mirror.
- Once `feat/NO_JIRA-design-prototype` merges in both frontends, move the committed overlay pins to the merged `main` commits, switch `tests/base/overlays-copy.js` back to them, and delete `tests/base/view-model-pins.json` and the overlay copy's pin write. They exist only while the view-model read is unmerged.
- Carry the real type-ahead's enhancement onto a taken select page, so a type-ahead looks the same taken as real.
- Let a new page follow another new page, or sit before a real page, if designers ask for it. Today a new page can only follow a real one.
- Let a designer take a page that is not in the flow inventory, such as party edit or cancel amendment, from a tools page list of every routed page.
- Classify refused answers on untouched pages that answer 200, by reading the error summary of the proxied POST response. Today only a non-200 answer counts as refused.
- Add a tools page button that runs the pin bump, for a designer with no terminal.
- Add per-page live-data starters in tim for the dashboard, the hub and the pickers, so taking one starts from a working page.
- Make `tim prototype take` write a taken real date, reveal, hub or add-another page as the matching new page type rather than a custom page. Germinal products' arrival and document dates, origin and import-reason reveals, hub and four lists would then be editable in markdown.
- Let a page of an overlay journey be handed over (tagged, frozen and its changes counted), so a base handoff pairs with the real app by URL with no page map.
- Once a plants prototype design release page can be handed over, run `tim prototype handoff` into that design release's workarea, so its `sources.json` gains the pair.
- Replace a lifted Heroku page's hand-written as-built note with the generated list, once that page is handed over through a content journey or the base.
- Show a content journey's open research round on its homepage card and screen wall, so a designer sees why `tim prototype adopt` refuses it.

### Content journeys and page types

- Let a designer set `featured` and `headline` on a content journey's scenario, with the setting in `content/README.md` and a loader check.
- Let new pages on an overlay carry a content journey's branching rules (conditions on `after:`), if designers ask for it.
- Port the plants prototype's error-state story to every journey: each page sent empty first, with its error summary pictured.
- Settle one word for asking for videos before designers use both: the plants prototype uses `[no video]` and the design prototype uses `[video]`.
- Let the two converted dashboards' MoJ date-range filters share one date-picker partial with the date page type's template.

### The lifted Heroku prototype and the pages around the journey

- Convert the lifted Heroku plain Kit pages with date pickers, reveals and add-another lists (origin of the import, upload documents, transporter, arrival date picker) to the new engine page types, as their own row.
- Convert Design release 2.1's own dashboards, templates, transporters and address book, and the shared root address book at `/address-book`, into content journeys. Remove the root address book views once no lifted version renders them.
- Once every version that runs them is converted, move the shared dashboard, template, address book and transporter handlers out of the lifted routes file into one module of hooks of ours, and stop calling Heroku's.
- Add a lift transform that drops the entry-only route handlers (start, sign-in, the six choose pages, the placeholder dashboards and the entry-only actions) from the lifted routes file, since the content journey answers every one of their paths.
- Give Design release 1 (as designed) a dashboard path of its own, since the homepage takes `/`.
- Ask the designers whether the Heroku commodities that share one tariff code (cat, dog, ferret, other live mammals) should take the real species split by name.
- Decide whether the Heroku address book shows a tab for records with no role, as the real pickers list them.

### Realistic data and the germinal products set

- Sync the animals certification purposes, import reason purpose and transport reference stubs, and point Heroku's certification purposes and import reasons at them.
- Point the lifted views' document type options at the synced animals document types, once the upload documents page is converted.
- Point the kept dashboard templates' port of entry (`data/dashboard-templates.js:44`) at a synced port, so using a template does not ask for the port again.
- Show plants synced data (commodities, address book) on a light-tool plants page once one exists.
- Make `germinal-seed-notification.mjs` read the kept happy-path file through the registry's new function instead of its own path.
- Write germinal products page specs, so its obligation checks cite requirement ids.
- Read the plants happy-path path in `tests/base/pass-through.spec.js:12` (its local `firstStepOfHappyPath`) through the set's one happy-path home once that exists, rather than hard-coding it.
- Read the set's journey smoke in `tests/base/plants-smoke.spec.js:14` from the registry key, rather than hard-coding `fit/journey-smoke.fit.spec.js`.

### Docs and routing designers

- Route the design prototype's designer requests through the `prototype` skill, which today knows only the plants prototype.
- Add walkthroughs, the `/walkthroughs` demo page, the `[video]` push and `npm run data:sync` to the workspace's `docs/repos/trade-imports-prototype.md`.
- Add the design prototype to `docs/reference/workflows.md` beside the plants prototype: a `workspaceBranchSync: false` repo, run on its own with `npm run dev`.
- Add the design prototype's place to `docs/repos/architecture-overview.md`: a prototype that runs the real frontends in stub mode in its own container.
- Extend the designer onboarding in `docs/agent-onboarding.md` to the design prototype, now its designer guide exists.
- List the designer commands (`tim prototype take`, `export-page`, `let-go` and `adopt`) in the workspace `CLAUDE.md` tim block, which names only setup, handoff and words.

### The design prototype's dependencies, checks and scripts

- Add a lint script (ESLint and the Nunjucks comment check the frontends run) to the design prototype, and a gate rung for it.
- Make the design prototype's Vitest run write a coverage report, and add a `tim build coverage` rung for it.
- Regenerate the design prototype's `.github/dependabot.yml` with `tim deps dependabot trade-imports-prototype --write`, so its new dependencies (Playwright, Vitest, `@axe-core/playwright`, js-yaml, markdown-it, multer, archiver, elkjs) move in groups, not one pull request each.
- Bump archiver to 8 and multer to 2.5.0 in the design prototype, with `tools.js`'s `ZipArchive` change, as NRF did.
- Make the design prototype's Playwright and Vitest versions part of the cross-repo and policy checks in `config/dependency-sets.json`, so the nightly cross-repo-sets job moves them with the frontends.
- Add a row for the design prototype to the "who moves dependencies" tables in the nightly cross-repo-sets and changelog-driven skills. It has no upstream sync, and the row should say whether govuk-frontend moves in it.
- Decide how the nightly jobs merge in the design prototype (squash or merge commit).
- Add an npm script that writes the password storage state a proxy capture needs, instead of a person saving it by hand.
- Add `tests/e2e/errors.spec.js` and `flow-diagram-offline.spec.js` to `upstream.json`'s excluded list if upstream's next change to them conflicts with the content-journey filter.

### Tidying the design prototype's code

- Move the facts in the comments of `app/views/tools/journey.html` and `scripts/content-history.js` (such as the opening doc comment) to `docs/`, and delete the comments. They describe other modules or carry rationale, against the house rules.
- Bring our own engine files to the house comment rules: `flow.js`, `back-link.js`, `history.js`, `handoff-marks.js`, the rest of `snapshots.js`, `app/config/shared/journeys.js` and the journey-engine templates the rows did not edit.
- Fold `scripts/sync-upstream/git.js` and `app/lib/real-journeys/git-remote.js` into one git helper.
- Give the `app/routes/*.js` modules plain routers. Each gets its router from `setupRouter()` and is also `router.use`d by `app/routes.js`, so every one is mounted twice.
- Replace the wait loops in `stand-in-kit.js` and `image.global-setup.js` with one wait-until-answering in `port-probe.js`, next to `launcher.js`'s `waitUntilAnswering`.
- Move the pinned-commit fetch, extract and step helpers out of `app/lib/real-journeys/checkout.js` into their own module if a third user arrives.
- Decide whether `atStep` in `app/lib/real-journeys/checkout.js:59-72` should name the operation once the data sync reuses it. Today every failure reads "Preparing <subject> failed at <step>", so a sync failure reads as an overlay preparation failure.
- Log once, with the overlay and the page, when `templateSourceOf` in `overlay-pages.js:22-25` finds a custom page's template missing. Today it returns an empty string and the page shows no control names, with no log line.

### Tidying tim

- Have `tim/src/spec/signed-off/diff.js` read whether a scenario is signed off through the reader `maturity.js` exports, instead of its own `SIGNED_OFF_LINE` at line 19, so the Signed off line has one owner.
- Make `pageMarkdownOf` (`tim/src/prototype-page/page-files.js:43`) write through the page-file serialiser in `page-merge.js`, so tim has one page-file writer.
- Move the hand-built temporary workspace and prototype folder in `take.test.js` and `pin-bump.test.js` onto the shared prototype-folder helper in `tim/src/test-support/`, and delete their local copies.
- Remove the ruling id from the comment at `tim/src/test-support/workflow-runtime.js:4`, against the house rule on ids in code.
- Delete the rationale sentence from `runCapture`'s doc comment (`tim/src/capture/run.js:153-156`). The fact is already in `tim/README.md`.
- Give `tim capture` a way to bound the Playwright worker count for a captured suite (a `capture.json` key or an option), so no capture runs a browser per core.

### Offering our changes to NRF's content-driven prototype

Another team's repo (`DEFRA/content-driven-prototype`), so a person offers these, as in "Moved out of the backlog". Each one taken shrinks what `npm run sync:upstream` has to reconcile.

- Offer the defra-id layouts and the exported page lookup.
- Offer the loader's log-once refusal, the preview store and the whole-tree handoff tagging in `publish.yml`.
- Offer a comment tidy of the upstream engine files (`loader.js`, `router.js`, `validation.js`, `markdown.js`, `snapshots.js`, `journeys.js` and the journey-engine templates), which describe other modules, give rationale and doc-comment internal helpers. Take it back through `npm run sync:upstream`, then bring any taken engine file still left to the house rules.

## Follow-ups for the build loop and tooling

Raised while the build loop ran the design prototype rows. None is design prototype work, but each affects the next run.

- Watch the first real verdicts of the light agent that now confirms each line the plan lint flags as code text, and correct it if it clears dictation or flags real code.
- The tests repo's `main` publish still re-tags `latest` in ECR, and may fail on the immutable-tag error now ECR tags are immutable.
- Set an ECR lifecycle rule for the old per-commit branch tags pushed between 13:36 and 15:00 on 14 December, so they do not pile up.
- Check `docs/best-practices/github-actions.md` section 10, which may be untrue now ECR tags are immutable.
- The plants frontend's E2E k6 smoke check "events reached the dashboard read model" (live animals) failed once on 15 December, at tests commit `e0e48b9c`. Investigate if it fails again.
- Say plainly in `tim/README.md:1497-1499` and the requirements pipeline's `references/machine-tuning.md` ("Tuning the gate to a machine") that `tim capture` reads the machine config as well as the gate, once it does.
- Fix the paths in the take-a-page plan template's read table: `take-files.js`, `journey-file.js`, `page-files.js`, `page-merge.js`, `placeholders.js` and `requirements.js` sit in `tim/src/prototype-page/`, not its `export/` folder.
- Confirm the line range for `chooseSignIn` in `tests/e2e/renew-juggling-licence.spec.js` when moving it. A plan cites 38 to 42 and its review cites 38 to 41.
