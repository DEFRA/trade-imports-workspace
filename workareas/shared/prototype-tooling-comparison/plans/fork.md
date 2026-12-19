# Plan: a UCD-first fork of the NRF prototype setup

What this is: a plan for trade imports to get its own copy of the Nature Restoration Fund (NRF) team's content-driven prototype, for our user-centred design (UCD) team.

The angle: designers first. We take the NRF engine, move the import notification journeys into markdown pages and `journey.yaml` flows, and keep it separate from engineering. We optimise for designer speed and research, not for closeness to the real service.

It builds on three analyses in this folder:

- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`
- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`
- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/feature-comparison.md`

Paths start with the repo name. `content-driven-prototype/` is the NRF team's generic copy, `nrf-prototypes/` is their live project, `GB-notification-service/` is our Heroku prototype, `trade-imports-workspace/` is this workspace.

## Summary

- **Take `content-driven-prototype`, not `nrf-prototypes`.** It is on Prototype Kit 14, has no NRF coupling and is documented. Then bring across a named list of NRF fixes it lacks.
- **Make a new repo, kept in step with theirs by an `upstream` remote.** Not a GitHub fork: a fork cannot live in the same organisation as its source.
- **Engine first, then journeys.** Our journeys need date inputs, conditional reveals, look-ups, task lists and add-another. Their engine has none of these. We add them as page types and offer each one back upstream.
- **8 increments, with a pilot after the third.** The pilot runs one slice of Design release 2.1 (live animals) through one crit and one research round, beside the Heroku prototype.
- **Heroku stays live until the pilot passes,** then freezes as an archive.
- **The plants prototype stops being a designer tool.** Its designer layer (about 59,200 lines) is frozen, then retired once the plants journey is ported.
- **We keep the walkthrough videos and Heroku's communication ideas.** We drop our service map for their flow diagram, and our real-app sync, which has nothing to sync in this model.
- **The main loss is fidelity.** No Welsh, no real validation, no examples the real rules accept, and no patch a developer can apply. Only words carry across to the real app.
- **The main risk is the work around the journey.** Dashboards, address book and templates are most of what our designers change now, and the engine expresses them only as code.

### Scope and risk at a glance

| | |
|---|---|
| Increments | 8, plus a conversation with the NRF team before any build |
| Pilot gate | After increment 3 |
| Biggest increments | 2 (engine page types), 4 (task list and add-another) and 5 (around the journey) |
| Highest risk | Increment 5: dashboards, address book and templates need hooks and custom templates |
| Lowest risk | Increment 1: their repo is designed to be copied |
| What it retires | The Heroku prototype (after the pilot), the plants prototype's designer layer, most of the workspace `prototype` skill |

## Why this angle

| Fact | Where it comes from |
|---|---|
| Our designers use the Heroku prototype, not the plants one: 86 commits by 3 designers since 1 October, against 5 by 1 designer | `our-setup.md`, Summary |
| Designers want speed and a live URL more than fidelity | `our-setup.md`, section 7 |
| Our designers already choose an AI agent as their main way to change a prototype | `GB-notification-service` commits co-authored by Claude, from one Claude Code on the web session |
| NRF's content designer made 141 copy-only commits with no developer | `their-setup.md`, "Who does what now" |
| The plants prototype cannot be changed without Claude; one page is about 9 files | `our-setup.md`, section 2 |

## What we take

### Which repo

| Option | For | Against | Call |
|---|---|---|---|
| `content-driven-prototype` | Kit 14, Express 5, Node 24. Generic. 567-line content guide. `mockSignIn()`. CI hardening (`ignore-scripts`, `min-release-age`) | Untouched since 23 October. 32 engine commits behind NRF | **Take this** |
| `nrf-prototypes` | All the fixes and features. Proven every week | Kit 13 (needs `npm ci --force`). 19 hand-built NRF journeys, three generations of map code, stale Cursor rules | Take named parts only |

Sources: `content-driven-prototype/package.json`, `content-driven-prototype/ISSUES.md`, `nrf-prototypes/package.json`, `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/nrf-diff.md`.

Licence: MIT and OGL (`content-driven-prototype/LICENSES/LICENCE-MIT`, `LICENCE-OGL-UK-3`). The repo is public. Copying is allowed.

### What we bring across from NRF

| From NRF | Why we need it | Where |
|---|---|---|
| Background git snapshot for handoff history | The fresh repo runs 4 git calls per page; NRF measured 276 processes for one homepage | `nrf-prototypes/app/lib/journey-engine/history.js` |
| "Changed since handoff" compares contents | The fresh repo counts any later commit, even a revert | same |
| Hand over again on the same day | Designers hand over pages more than once a day | same |
| `includes` condition, `:::each`, `\| list` filter | Lists of commodities and species | `nrf-prototypes/app/lib/journey-engine/expressions.js`, `markdown.js` |
| UK postcode check and formatting | Every address page | `nrf-prototypes/app/lib/journey-engine/validation.js` |
| Defra ID mock pages and layouts | Our service signs in with Defra ID, not One Login | `nrf-prototypes/content/shared/defra-id/` (22 pages) |
| Survey links, journey-wide research links, `?_nojs` | Research rounds | `nrf-prototypes/app/views/layouts/main.html` |
| Screen wall: lazy loading, captions, aligned branches | Our journeys are bigger than the juggling examples | `nrf-prototypes/app/assets/javascripts/tools/screen-wall.js` |
| JPG export waits on `load`, clears cookies per screen | Reliable exports | `nrf-prototypes/app/lib/journey-engine/screenshots.js` |
| Latest-version guard hook | Stops an agent editing an old version | `nrf-prototypes/.claude/hooks/guard-latest-version.sh` |

What we leave in NRF: the signature page type, map code, Mural drawing, Figma scripts, prompt-era AI commands and the 19 hand-built journeys.

### Where it lives

- A new repo, `DEFRA/trade-imports-design-prototype`.
- Made the way Henry made his: create it from CDP's prototype template in the CDP Portal, then bring in `content-driven-prototype` with its history (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/nrf-history.md`, "template 10:15").
- An `upstream` remote points at `DEFRA/content-driven-prototype`, so engine fixes merge in as commits.
- Hosted on CDP ext-test with basic auth, published on every push to `main`, as NRF does (`content-driven-prototype/.github/workflows/publish.yml`).
- Sam creates the service in the CDP Portal. Agents never write to CDP platform repos.

Why not Heroku: frozen handoff copies need git history baked into the image in CI. Heroku's GitHub integration builds without `.git`, so handoff would not work (`content-driven-prototype/scripts/handoff-snapshots.js`).

## The increments

Each increment ends with something a designer can do that they could not before.

### Before anything is built: talk to Henry's team

Henry said their team has had "a fair few people interested" and that the fresh copy needs a process to stay up to date. We would be the second team depending on the engine. Their own plan says that is the point to make it a package (`content-driven-prototype/PLAN.md`, "Distribution decision").

What to agree:

| Topic | What we propose |
|---|---|
| Which copy is the upstream | `content-driven-prototype`, brought up to NRF's engine, so both teams merge from one place |
| How we share back | Pull requests to `content-driven-prototype` for each engine feature we add, reviewed by their team |
| Their Kit 14 upgrade | We follow `content-driven-prototype/ISSUES.md` too, and share what we find |
| The npm package | We offer to help extract it once both teams use the same engine |
| A regular check-in | A short call each time either team adds a page type |

The plan does not wait on this. If they cannot take pull requests, we keep our additions in our copy and offer them later.

### Increment 1: stand up the copy

| | |
|---|---|
| Scope | Copy the repo. Bring across the NRF list above. Load the flow diagram's layout library locally, not from a CDN. Host on CDP ext-test with a password. A short `CLAUDE.md` for our designers, and a launch config so Claude Code on the web can run it |
| Risk | Low. The repo is built to be copied |
| A designer can | Open the hosted prototype. Change words in an example page, by hand or through Claude Code on the web. See the change live after a push |

The juggling examples stay for now, as a reference for every page type.

### Increment 2: the page types our journeys need

| | |
|---|---|
| Scope | Add, one at a time, each with loader checks and tests: a date input, a conditional reveal under an option, a look-up from a data file (country, port, commodity), and a postcode address finder |
| Risk | Medium. Each one touches the loader, templates and validation. A loader mistake breaks every journey (`answerLabels()` in `content-driven-prototype/app/lib/journey-engine/loader.js`) |
| A designer can | Write a date page, a reveal or a look-up as a markdown file, with no developer |

Each type is offered to `content-driven-prototype` as its own pull request.

### Increment 3: the pilot slice

| | |
|---|---|
| Scope | Move one slice of Design release 2.1 into markdown and YAML: start to check your answers, for one commodity. Bring the commodity list (48 commodities, 856 species) and the postcode look-up data. A homepage card grouped by status with a "Last updated" date, as the Heroku index has |
| Risk | Medium. The port is agent work from `GB-notification-service/app/views/design-release-2.1/` and `app/routes.js`. A fidelity table per page shows what moved and what did not |
| A designer can | Run a crit on the slice. Change its words and flow in the files. Mark a page handed over |

The address book stays a single custom page with canned addresses in this slice.

The postcode data is 122 MB in Heroku (`GB-notification-service/app/data/generated/postcode-addresses/`). For the pilot we take a sample of postcode areas, not all of it.

### The pilot (gate)

See "How the UCD team tries it first" below. Increments 4 onwards start only if the pilot passes.

### Increment 4: task list and add-another

| | |
|---|---|
| Scope | Two engine features: a task list page whose rows read status from answers, and add-another for repeating items. Then move the rest of Design release 2.1 and Round 1 (germinals) |
| Risk | High. Neither exists in either NRF repo. Add-another needs the engine to store and loop over lists, which it has no concept of today |
| A designer can | Research with the whole notification journey, several commodities included |

Both features go upstream as pull requests.

### Increment 5: around the journey

| | |
|---|---|
| Scope | The dashboard, address book, templates, transporters and Defra ID sign-in. Hooks and custom templates, written by an engineer or an agent. Their words still live in markdown |
| Risk | High. This is most of what our designers change now. Neil's recent work is "mostly around the journey (dashboards, address book, templates, sign-in)" (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-heroku.md`). NRF's equivalent hooks run to 642 to 2,321 lines per journey (`nrf-prototypes/app/lib/lpa-manage-1/hooks.js`) |
| A designer can | Change dashboard and address book words alone. Change their layout through Claude Code |

### Increment 6: our keepers

| | |
|---|---|
| Scope | Walkthrough videos made from each journey's scenarios, with our human pacing. Accessibility checks in the smoke test. An "as built" note per page, from a front matter field |
| Risk | Low. The walkthrough pacing is self-contained (`trade-imports-plants-prototype/scripts/designer/walkthrough/pace.js`) |
| A designer can | Send a stakeholder a video of any journey. See accessibility failures in CI. Show where the build differs from the design |

Videos and accessibility checks go upstream too. Sam told Henry about the videos already.

### Increment 7: plants

| | |
|---|---|
| Scope | Generate the plants journey from the real plants frontend. 6 of its 13 flow pages generate cleanly; the rest become custom pages or use the increment 4 features |
| Risk | Medium. The generator is a one-off. The flow cannot go back to the real app |
| A designer can | Design plants changes in the same tool as animals |

Source for what generates: `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3.

### Increment 8: retire the old tools

| | |
|---|---|
| Scope | Freeze Heroku. Freeze and retire the plants prototype's designer layer. Shrink the workspace `prototype` skill to point at the new repo. Update `trade-imports-workspace/CLAUDE.md` rule 2 and `trade-imports-workspace/docs/repos/trade-imports-plants-prototype.md` |
| Risk | Low, once the earlier increments land |
| A designer can | Find every journey, old and new, from one homepage |

## What happens to our existing prototypes

### The Heroku prototype

| Stage | What happens |
|---|---|
| Up to the pilot | Unchanged. Designers keep working in it |
| During the pilot | Still the main tool. The pilot slice runs beside it |
| If the pilot passes | No new journeys. New work goes to the new prototype. Heroku's index links to it |
| After increment 4 | Frozen. Old research rounds stay viewable for reference |
| After increment 8 | Archived on GitHub. The Heroku app is switched off once nobody needs the old rounds |

What moves out of it first:

- The commodity list and its check (`GB-notification-service/scripts/build-commodities/`).
- The postcode look-up build (`GB-notification-service/scripts/build-postcode-addresses/`).
- Its communication ideas: status index, "as built" notes, design switches, demo start routes. Their engine already has the last two as copy variants and live scenarios.

What does not move: `GB-notification-service/journey-demo/`. Its tests have been red on 65 of 74 runs, and the new repo's tests replace it.

### The plants prototype

| Part | What happens |
|---|---|
| Designer layer: 17 `designer:*` commands, skills, docs | Frozen now. No further investment. Retired in increment 8 |
| Weekly sync from the real service | Kept only if engineering wants a high-fidelity preview of the real app. Otherwise stopped |
| `plants-working` and `routing` design releases | Left as they are. Their ideas move across in increment 7 if a designer still wants them |
| Open pull requests: the 52-commit sync (42), the push without video (26) | Closed, unless engineering keeps the sync |
| Hosting on CDP | Kept while it is used; the service is removed in the Portal by Sam once nothing uses it |

The code stays in git history. Nothing is deleted from the repo before increment 8.

## Which of our features we keep

| Feature | Keep? | How |
|---|---|---|
| Walkthrough videos and demo page | **Keep** | Port the pacing onto their scenarios in increment 6. They have nothing like it |
| Auto flow maps | **Keep the idea, take theirs** | Their diagram reads `journey.yaml`, which is now the source. Our service map reads our engine, which this prototype does not use |
| Service map (`trade-imports-plants-prototype/scripts/reports/service-map/`) | **Drop** | It cannot read a content-driven journey. Its byte-identical layout is worth suggesting upstream |
| Upstream sync from the real service | **Drop** | Nothing to sync: the journeys are rewritten, not copied |
| Upstream sync, the idea | **Keep, pointed elsewhere** | An `upstream` remote to `content-driven-prototype`, merged when their engine changes |
| Example data by replaying real pages | **Drop** | Replaced by `preview.data` and scenarios |
| Status index, "as built" notes (from Heroku) | **Keep** | Increments 3 and 6 |
| Commodity and postcode data (from Heroku) | **Keep** | Increment 3 |
| `designer:handoff` patch and Jira brief | **Drop** | Replaced by handoff dates and frozen URLs pasted into a story |
| Mandates and the design-gaps log | **Drop** | Designers are free to use any pattern here; that is the point |
| Accessibility results | **Keep** | axe in the smoke test, increment 6 |

## How the UCD team tries it first

### The pilot

| | |
|---|---|
| What | The Design release 2.1 slice from increment 3 |
| Who | The interaction designer most active now, plus a content designer |
| How long | One crit cycle and one research round |
| Alongside | Heroku stays the main tool. Nothing is moved out of it yet |
| Support | Sam or an agent fixes engine problems the same day |

### What "it worked" means

| Question | Passes when |
|---|---|
| Can a content designer change words alone? | They make copy changes with no agent and no developer |
| Can the interaction designer change flow? | They add a page and a branch through Claude Code on the web, and it loads first time or the loader says why |
| Is it faster than Heroku for the same change? | The designers say so, after doing the same change in both |
| Does research run on it? | A research round runs on the hosted copy, with participant details and errors off |
| Does handoff mean something? | At least one page is handed over and a developer reads it from the frozen URL |
| Did the engine get in the way? | Each time a designer needed a developer is written down, with why |

### If it fails

- Heroku carries on unchanged. Nothing was moved out of it.
- The engine page types from increment 2 still go upstream, so the work helps NRF and other teams.
- We write down why, and share it with Henry's team.

## How it stays maintained

| Who | Owns |
|---|---|
| UCD team | Every markdown page and `journey.yaml`. Handoff dates. Research scenarios |
| Sam, or an engineer he names | The engine, hooks, custom templates, Kit and dependency upgrades |
| NRF team | The upstream engine, under whatever we agree in the first conversation |

How:

- **Dependencies:** add the repo to `trade-imports-workspace/repos.json` with `dockerStack: null`, as the plants prototype is. The nightly dependency job then covers it. No build loop, no openspec, no Sonar gate.
- **Upstream:** merge from `content-driven-prototype` when it changes. Offer every engine change back as a pull request first, and keep our own copy only when they decline.
- **Kit upgrades:** follow theirs. Both NRF repos pin govuk-frontend 6.6.0.
- **Agent guard rails:** take both NRF hooks: ask before changing shared copy, ask before editing an old version (`nrf-prototypes/.claude/hooks/`).
- **Tests:** keep their rule that tests read copy from content, so a rewording never breaks a test (`content-driven-prototype/tests/e2e/test-conventions.spec.js`).
- **Before live:** make Publish wait for tests. NRF publishes even when tests fail (`nrf-prototypes/.github/workflows/test.yml`, `publish.yml`). We share this back too.

## Risks

| Risk | Effect | What we do |
|---|---|---|
| Our journeys need features the engine lacks | Many custom pages; designers wait on a developer | Build the page types first (increments 2 and 4). Measure developer waits in the pilot |
| Work around the journey is code | Dashboards and address book stay developer or agent work | Accept it. Keep their words in markdown so content designers still own them |
| One broken journey breaks them all | A half-saved file stops every content page | Fix `answerLabels()` to load each journey on its own, and share the fix upstream |
| Condition typos fail open | A wrong rule in check your answers always shows | Add shape checks for `:::if` and row conditions, and share upstream |
| Upstream does not take our changes | Our copy drifts as theirs did from NRF (32 commits in 7 weeks) | Agree a route in the first conversation. Keep engine changes small and separate |
| One person holds the engine | As at NRF, where Henry made nearly every engine commit with no review | Engine changes go through pull requests with review, even when designers commit content straight to `main` |
| Push to `main` publishes | A broken change is live in minutes | Publish waits for tests. Content changes still go straight to `main` |
| Versions are full copies | NRF's two versions of one journey differ in 23 pages and 373 lines of hooks | One live version per journey. Old versions are handoff tags and frozen copies, not folders |
| Postcode data weight | 122 MB in the repo slows every clone | A sample in the pilot. Later, build it at image time or read it from a store |
| Designers stay on Heroku | Two prototypes to keep alive | Pilot on real upcoming work, not an exercise. Freeze Heroku as soon as the pilot passes |

## What is lost

| Lost | Where we have it today |
|---|---|
| Welsh, kept in step with English | Plants prototype and real app (`trade-imports-plants-frontend/src/server/app/copy-parity.test.js`) |
| The real validation rules | Plants prototype runs the real Joi validation |
| Flow by what is owed (obligation gates) | Real app and plants prototype. A "next" rule cannot be compiled back into gates |
| Examples the real rules accept | Plants prototype's replayed examples (`trade-imports-plants-prototype/src/server/prototype-seed/`) |
| A patch a developer can apply | `designer:handoff`'s `upstream.patch`, never used for real |
| Drift measured against the real service | `designer:release drift` |
| "The next page is already there" | Every plants prototype release starts as the real service |
| Our service map's exact layout | `trade-imports-plants-prototype/scripts/reports/service-map/` |
| About 59,200 lines of designer tooling and 14,700 lines of skill | Mostly unused by designers so far |

What carries to the real app: words, page order and the intent of each branch. Developers rebuild the rest, as they do from Heroku today.

## Calls I made

- I chose `content-driven-prototype` as the base, and a named list of NRF parts, over taking NRF whole.
- I named the repo `trade-imports-design-prototype`. Any name works.
- I chose CDP ext-test over Heroku for hosting, because handoff needs git history in the image.
- I chose Design release 2.1 (live animals) for the pilot, because it is the latest design and the busiest copy in Heroku.
- I put the engine page types before any journey port, so the pilot tests the format with the features our journeys need.
- I kept the repo in `repos.json` for the nightly dependency job, while keeping it out of the build loop, openspec and Sonar.
- I made Publish wait for tests, unlike NRF. Content still goes straight to `main`.
- I treated "auto flow maps" as the capability and "service map" as our own implementation of it.
