# tim — Trade Imports CLI

Node.js Ink/React CLI for the [trade-imports workspace](../). It is the workspace's command line: setting up and updating the repos, running the Docker stack, starting a service from source, Jira, Confluence, the backlog and the build loop all go through it. `tim docker` runs the Docker stack in [`../docker/stack/`](../docker/stack/) itself. Every workspace command is here: `tim --help` lists them all. GitHub work uses the GitHub CLI (`gh`) directly. [`../docs/reference/tools-index.md`](../docs/reference/tools-index.md) lists the hook scripts, and the one script and data file left under `../tools/`.

## Install

```bash
cd tim
npm install
npm i -g .
```

`tim` is now on your PATH. The global `tim` is a launcher: it finds the
workspace you address (`--workspace`, `TIM_WORKSPACE`, or the folders
above the current one) and, when that clone holds its own `tim/src/cli.js`
and `repos.json`, runs that clone's tim against that clone's repo roster.
One install serves every clone on the machine. A clone whose
`tim/node_modules` is missing is refused with exit code 2 and a message to
run `npm ci` in its `tim` folder.

To uninstall:

```bash
npm un -g tim
```

For active CLI development (edits visible immediately, no reinstall):

```bash
cd tim
npm link
```

## Usage

### Interactive menu

Run with no arguments in a terminal to open the Ink menu:

```bash
tim
```

Arrow keys navigate, Enter selects, Enter on an empty input goes back. Every top-level entry is wired to the same library code the direct CLI uses — pick whichever you prefer.

#### Menu quick reference

| Menu path                                                   | CLI equivalent                    |
| ----------------------------------------------------------- | --------------------------------- |
| Workspace → Status                                          | `tim workspace status`            |
| Workspace → Branch                                          | `tim workspace branch [name]`     |
| Workspace → Install                                         | `tim workspace install`           |
| Workspace → Lint                                            | `tim workspace lint`              |
| Workspace → Test                                            | `tim workspace test`              |
| Workspace → Clean                                           | `tim workspace clean`             |
| Workspace → Setup                                           | `tim workspace setup`             |
| Workspace → Update                                          | `tim workspace update`            |
| Workspace → Reset                                           | `tim workspace reset`             |
| Docker → Start the stack (tim docker up)                    | `tim docker up`                   |
| Docker → Start the stack from local source (tim docker dev) | `tim docker dev`                  |
| Docker → Stop the stack (tim docker down)                   | `tim docker down`                 |
| Docker → Restart the whole stack (tim docker restart)       | `tim docker restart`              |
| Docker → Bounce backend (tim docker bounce-backend)         | `tim docker bounce-backend`       |
| Start → Frontend (npm run dev)                              | `tim start frontend`              |
| Start → Backend (mvn spring-boot:run)                       | `tim start backend`               |
| Start → INS administration (npm run dev)                    | `tim start ins-administration`    |
| Auth                                                        | `tim auth`                        |
| Jira → Look up a ticket                                     | `tim jira ticket <id>`            |
| Jira → Read comments on a ticket                            | `tim jira comments <id>`          |
| Confluence → Look up a page                                 | `tim confluence page <id-or-url>` |
| Quit                                                        | exits the menu                    |

### Direct CLI

Pass a subcommand to skip the menu and run a command in one shot:

```bash
tim hello
tim hello --json
tim --version
tim workspace status
tim workspace status --json | jq
```

Every command supports:

- `--json` — emit one structured JSON line on stdout (suppresses Ink)
- `--no-ui` — plain text on stdout (suppresses Ink; auto-set when stdout is not a TTY)
- `--verbose` — structured logs to stderr
- `--workspace <path>` — override the resolved workspace root

### `tim workspace repo-state` — one report of several repos' git state

Reports each repo you name, from local git: its branch, HEAD, whether it is
dirty and every changed path, how many changes are staged, whether a merge is
in progress, and how far it is ahead of and behind origin. The build loop reads
it instead of asking an agent to read `git status` in each repo.

```bash
tim workspace repo-state --repos frontend:repos/trade-imports-plants-frontend,workspace:. --json
tim workspace repo-state --repos tests:repos/trade-imports-ins-tests --branch feat/EUDPA-1-x --base main
```

`--branch` adds whether each repo is on that branch and where the branch
points locally. `--base` counts commits against `origin/<base>`. `--fetch`
fetches origin first.

### `tim workspace pin-fetch` — keep gh-pages out of a clone

Pins one clone's fetch refspec so a bare `git fetch` or `git pull` cannot
bring in gh-pages, and deletes the gh-pages remote-tracking ref. Safe to run
again.

```bash
tim workspace pin-fetch . --exclude-gh-pages --prune
tim workspace pin-fetch workareas/reviews/EUDPA-1/repos/trade-imports-stub --pr 42 --include-main
```

`--exclude-gh-pages` fetches every branch except gh-pages (git 2.29 or
later); `--prune` then runs `git gc --prune=now`. `--pr <number>` fetches
only that pull request's head, as `origin/pr-<number>`; `--include-main`
adds main.

### `tim ci` — the e2e workflow's test scope

The E2E workflow (`.github/workflows/e2e-tests.yml`) runs these. Each
reads environment variables, as the workflow sets them, and prints only
what the step captures. A refusal prints `::error::<message>` on stderr and
exits 1. `--json` gives the result as one envelope instead.

```bash
REPOSITORY=DEFRA/trade-imports-ins-backend tim ci scope >> "$GITHUB_OUTPUT"
REPOSITORY=DEFRA/trade-imports-ins-frontend tim ci idm >> "$GITHUB_OUTPUT"
SUITES="tests/ins tests/animals" tim ci suites
TAGS="@ins-backend @gateway" tim ci tags
```

- `scope` prints `suites=` and `tags=` lines from the repo's entry in
  `config/e2e-tests-pr-scope.json` (`REPOSITORY` is owner/name; a repo with
  no entry uses `default`). With `MANUAL=true` it takes `SUITES` and `TAGS`
  instead. `all` runs every suite and stands alone. It notes where the
  scope came from on stderr.
- `idm` prints `idm=true` or `idm=false`: whether the run also takes the
  `@idm` specs, from the `idm` value of the repo's entry (or of `default`).
  An entry without one runs none. With `MANUAL=true` it takes `IDM`, which
  must be `true` or `false`. It refuses an entry whose `idm` is not true or
  false, and notes where the choice came from on stderr.
- `suites` prints one Playwright path per line, giving a folder a trailing
  slash so `tests/admin-animals` cannot also select `tests/admin-animals-dlq/`. It
  refuses a path outside `tests/`, with `..`, or with characters other than
  letters, digits, `.`, `_`, `-` and `/`.
- `tags` prints the tags joined by `|`, as one `--grep` pattern. It refuses
  a tag that is not `@` followed by letters, digits, `_` or `-`.

### `tim refine` — the ticket-refiner skill's workarea

```bash
tim refine prepare EUDPA-1234
tim refine finalize EUDPA-1234 --verdict READY --reason "Clear AC, repos identified"
```

- `prepare` writes `workareas/ticket-refinement/<ticket>/` in the workspace
  it runs in: `ticket.md` (the rendered description, comments and the
  Confluence pages the description links to), `.refinement-meta.json` with
  `verdict: null`, and `review.md` from the skill's template. It keeps a
  `review.md` that already has content. Running it again resets the
  verdict. Comments or a page it cannot read are left out, and `--json`
  lists them under `skipped`.
- `finalize` records the verdict, which must be `READY`, `NEEDS WORK` or
  `SPIKE REQUIRED`, its reason (null when empty) and `completed_at`,
  keeping the meta's other keys in place.

### `tim service-tag` — what the service-tag skill reads

```bash
tim service-tag start --service address-book --json
tim service-tag specs --domain animals --type e2e --json
```

- `start` reads, and changes nothing: the workspace's and the ins-tests
  clone's branch and `git status --porcelain` lines, each entry of
  `config/e2e-tests-pr-scope.json` but `default` (or the one `--service`
  names, short or full) with the services that call it directly, the
  `SERVICE_TAG_DOMAINS` map the ins-tests lint reads, and the places where
  the scope file and the map disagree. A direct call is a list-form
  `- TRADE_IMPORTS_<NAME>_URL=` entry under a service in
  `docker/stack/*.compose.yml`; `_BASE_URL` and map-form entries are not
  calls. Without `--json` it prints `MODE: READY`, then the report.
- `specs` lists the ins-tests clone's specs with their tags, each with one
  leading `@`, by asking Playwright to list the tests (no stack needed).
  `--domain` keeps specs under `tests/<domain>/`, `--type` those of one test
  type, and `--tag` those carrying the tag.
- Both refuse, with exit 1, a workspace with no `repos/trade-imports-ins-tests`;
  `start` also refuses one with no scope file.

### `tim confluence sync` — mirror Confluence as Markdown

```bash
tim confluence sync                        # the whole tree under folder 6447269328
tim confluence sync --clean                # remove docs/confluence first, then sync
tim confluence sync --page-id 6468764101   # refresh one already-synced page in place
tim confluence sync --root-id <id> --dry-run
```

- Writes under `<workspace>/docs/confluence` of the workspace tim resolves,
  never anywhere else. A page with children becomes `<slug>/index.md`, a
  page without becomes `<slug>.md`, a folder becomes `<slug>/`, and a full
  sync writes `_index.md`.
- Each file starts with front matter: `confluence-page-id`, `title`,
  `version`, `space`, `last-updated` and `url`.
- `--clean` removes only `docs/confluence`, so pages deleted in Confluence
  go too.
- `--page-id` exits 1 when the page has no synced file yet.
- `--page-id` and `--root-id` take a page id or a page URL with
  `/pages/<id>` in it. Anything else exits 2 before `--clean` removes
  anything.

### `tim capabilities extract` — read the capability map

```bash
tim capabilities extract docs/confluence/import-notification-capability-map.md
tim capabilities extract docs/confluence/import-notification-capability-map.md --format tsv
```

- A row is any table line whose first cell starts with a capability code
  (`CAP-0.4`, `CAP-H.3`, `COMMON-CAP-01.2`, `CORE-CAP-1.1`). A canonical
  row has the code alone in its first cell, an empty or `STATUS: <value>`
  second cell, and a name in its third.
- `list` (the default) prints `CODE — Name [STATUS]` for each row. When any
  row is not canonical it prints nothing on stdout, reports each broken row
  on stderr and exits 1.
- `tsv` prints `code`, `status`, `name`, `verdict` and `line` for every row,
  canonical or not, and exits 0.
- `--json` gives the rows, the violations, `total` and `canonical`. In
  `list` format a map that is not canonical is an error naming each broken
  row.

### `tim capabilities check` — report on the synced capability map

```bash
tim capabilities check
tim capabilities check --no-sync --quiet
```

- Reads `docs/confluence/import-notification-capability-map.md` in this
  workspace, and exits 1 when it is not there.
- First refreshes that file from Confluence page `--cap-page` (default
  6468764101), using `JIRA_USER`, `JIRA_TOKEN` and `JIRA_BASE_URL`. A
  refresh that fails prints a warning on stderr and the local copy is
  checked as it is. `--no-sync` skips the refresh.
- Prints the version, a table of every row (`--quiet` leaves it out), the
  codes breaking each rule, and status values outside NOT STARTED, IN
  PROGRESS, SKELETON, COMPLETE and POST DAY ONE.
- Exits 0 only when every row is canonical.

### `tim jira prereqs` — the ticket-creator's session-start files

```bash
tim jira prereqs
tim jira prereqs --board 13780 --cap-page 6468764101 --json
```

- Writes `workareas/ticket-creation/.prereqs/` in this workspace:
  `epics.txt` (the board's open epics as `KEY — summary`),
  `capabilities.txt` (the strict `list` lines of the synced capability map,
  sorted and without repeats) and `meta.json`.
- `capabilities.txt` is replaced only when the map is canonical. A map that
  is not canonical leaves the old file, prints the parser's report on
  stderr and an `ERROR:` line, and exits 1. Fewer codes than
  `MIN_CAPABILITIES` (default 20) is an `ERROR:` too.
- A synced map at a different version from the live page, or no synced map
  at all, prints a `WARNING:` line.
- When Jira will not list the board, `epics.txt` is left empty and nothing
  else is written.

### `tim skill` — the skill-creator skill's steps

```bash
tim skill start "scaffold skill ticket-notes" --json
tim skill answer --run-id ticket-notes --field fanout.enabled --value 'true'
tim skill render --run-id ticket-notes
tim skill scaffold --run-id ticket-notes --dry-run
```

- `start` reads a trigger phrase. CREATE (`scaffold skill <name>`,
  `skill-create <name>`, `new workspace skill <name>`) refuses a skill
  folder that exists and seeds `workareas/skill-creator/<name>/decisions.json`
  unless it is there already. AUDIT_ONE (`audit skill <name>`,
  `review skill <name>`) names the skill's SKILL.md and audit file.
  AUDIT_ALL (`audit skills`, `audit all skills`) lists every skill with a
  SKILL.md except skill-creator. Plain output is `MODE: <mode>` then one
  line of JSON; `--json` puts the mode in `result.mode`.
- `answer` sets one answer under `answers`, splitting `--field` on dots and
  reading `--value` as JSON. It refuses a value that is not JSON and a
  field under a value that is not an object, and prints nothing.
- `render` prints the answers as markdown, with `(not answered)` where one
  is missing.
- `scaffold` refuses while an answer is missing, then writes SKILL.md, a
  reference per worker, a state schema for JSON state, a stub script per
  helper (executable), `decisions.md`, appends the skill's two
  `tools/<name>/` entries to `.claude/settings.json` (never twice) and
  stamps `scaffolded_at`. `--dry-run` only says what it would write.
- Every refusal exits 1. Paths come from the workspace tim runs in.

### `tim theme-ticket` — the theme-ticket skill's steps

```bash
tim theme-ticket start "which theme tickets are stale" --workarea shared/design-release-2-1
tim theme-ticket derive --workarea shared/design-release-2-1 --theme origin-page --out derived.json
tim theme-ticket stale --workarea shared/design-release-2-1
tim theme-ticket push workareas/shared/design-release-2-1/tickets/animals-journey --confirm
tim theme-ticket comment --workarea shared/eudpa-832 --derived workareas/shared/eudpa-832/tickets/derived.json --confirm
```

- `start` prints `MODE: <NAME>` (STUB, START, WRITE, MERGE or STALE, from
  `--mode` or the trigger phrase), then indented JSON with the workarea's
  paths, the branch, the Jira ticket its backlog names (`ticket`, null when
  it names none) and each ticket folder with its Jira key. It makes the
  workarea's `tickets/` folder if it is missing.
- `derive` finds the commits that wrote the theme's openspec (scoped by the
  theme, a Jira key `tickets.json` records for it, or a row scope), takes
  the scenarios they added, reads each from the current spec, and splits
  scenarios, spec files and rows by domain. A scenario a later commit
  renamed keeps its id and counts; one whose id no spec holds now is
  named in `warnings`. A review commit counts only inside the spec files
  the row commits wrote, unless `footprint-overrides.json` includes it.
  It fails rather than publish a split that does not sum, or one with an
  openspec area it has no domain for.
- `stale` compares, per ticket folder, the last change on the branch to
  the spec files its description links to against the Jira ticket's last
  update, as instants with their offsets. It reads only.
- `push` posts `description.txt` and the summary from `ticket.json` in one
  update, refusing hard-wrapped prose and `{expand}`. It is a dry run that
  sends nothing until `--confirm`. It refuses the ticket a ticket backlog
  names: that description is a person's.
- `comment` posts one what-shipped comment on the ticket a ticket backlog
  names, from the file `derive --out` wrote: each domain's scenarios, each
  linked to its spec file. It finds the earlier comment by its heading line
  and edits it in place, so a second run never adds a second comment, and
  refuses a ticket with more than one. It never changes the description or
  summary, and is a dry run until `--confirm`.
- A usage error exits 2; every other refusal exits 1.

### `tim understanding-check` — the understanding-check skill's steps

```bash
tim understanding-check start EUDPA-123
tim understanding-check prepare EUDPA-123 --select
tim understanding-check prepare EUDPA-123 [--max-diff-bytes 200000]
tim understanding-check analysis add-finding EUDPA-123 --repo trade-imports-stub \
  --section edgeCases --evidence-file src/a.js --evidence-lines 4-9 --field case="Empty list"
tim understanding-check analysis complete EUDPA-123 --repo trade-imports-stub \
  --change-summary "Adds the check." --why-it-changed "Users asked for it."
tim understanding-check question add EUDPA-123 --category implementation \
  --prompt "Why does the retry skip 4xx?" --anchor-file src/retry.js --anchor-lines 42-58 \
  --expected-concepts "retry budget,idempotency" --rubric-pass "Names both reasons" \
  --rubric-partial "Names one reason but not the other" --rubric-fail "Conflates them"
tim understanding-check question replace EUDPA-123 --id Q3 ...   # the same options as add
tim understanding-check question remove EUDPA-123 --id Q3
tim understanding-check report EUDPA-123 --preview
tim understanding-check answer EUDPA-123 --question-id Q3 --answer-file answer.txt
tim understanding-check score EUDPA-123 --question-id Q3 --verdict PARTIAL \
  --rubric-match "Names one reason but not the other" --missed-concepts "retry budget" \
  --evidence-cited src/retry.js:42-58
tim understanding-check counts EUDPA-123
tim understanding-check verify EUDPA-123
tim understanding-check finalize EUDPA-123
tim understanding-check report EUDPA-123
```

- State lives in `workareas/understanding-checks/<ticket>/` of the
  workspace tim runs in.
- `start` prints `MODE: RESUME` and the meta when the check has
  `.interview-meta.json`. Otherwise it prints `MODE: FRESH` and makes the
  check's `.raw/` folder, where the skill saves what `gh` gives back:
  `prs.json` from `gh search prs`, then `<repo>.sha` and `<repo>.diff`
  from `gh pr view` and `gh pr diff`. tim makes no GitHub calls.
- `prepare --select` prints `<repo> <number>` for one pull request per
  repo: an open one over any other, then the newest.
- `prepare` fetches the ticket from Jira (`JIRA_USER`, `JIRA_TOKEN`,
  `JIRA_BASE_URL`) into `ticket.md`, cuts each saved diff to
  `--max-diff-bytes` (a cut is a coverage gap), redacts its secrets into
  `.diffs/<repo>.diff`, writes `best-practices/<repo>.md` and an
  `analysis.<repo>.json` placeholder, writes `.interview-meta.json`, then
  removes `.raw/`. A repo with no saved diff is left out. The redaction
  count goes to stderr; the matched text never does. `--json` gives the
  meta.
- `analysis add-finding` appends a finding to `analysis.<repo>.json`: an
  id one past the section's highest, each `--field KEY=VALUE` (split on
  the first `=`) in order, then the evidence. It prints the id.
  `analysis complete` stamps `changeSummary` and `whyItChanged` (at most
  300 characters each), `verdict: "complete"` and `completed_at`.
- `question add` appends a question to `questions.json`, starting the file
  with the ticket and `generated_at`, and prints its id, one past the
  number of questions. It refuses a 13th question, a category outside
  `architecture`, `implementation`, `scenario`, `debugging`,
  `test-coverage`, `operability` and `security`, and a PASS or PARTIAL
  clause without one of the categorical verbs (names, identifies,
  explains, describes, cites, distinguishes, contrasts, enumerates) as a
  whole word in any ASCII case. A letter, a decimal digit or an
  underscore next to the verb makes it part of a longer word.
  `--expected-concepts` splits on commas, drops empty parts, then trims
  each. `question replace` swaps a question for a new one with the same
  id; `question remove` drops one and numbers the rest from Q1.
- `answer` records the answer file's text, without its trailing
  newlines, as the question's only entry in `transcript.json`, last. An
  empty answer, or `--skipped`, records a skip.
- `score` writes the score onto the question's entry. The rubric match
  must quote the rubric: after each run of white space becomes one space,
  a match of at least 12 characters must hold a line of a clause, sit
  inside one, or hold one of its 24-character windows taken every 4
  characters. Otherwise the score is FAIL, `<unscorable>` and the missed
  concept `unscorable`, with an unscorable coverage gap on
  `.interview-meta.json`, and a match that was not empty or
  `<unscorable>` prints a warning on stderr.
- `report --preview` prints the plan-gate preview; `report` writes the
  ten-section `report.md`. A full report needs `questions.json`.
- `counts` prints PASS, PARTIAL, FAIL and PENDING overall and by question
  category, with security FAILs and coverage gaps. It refuses an answer to
  a question with no category in `questions.json`.
- `verify` lists, on stderr, every missing state file, incomplete or
  missing analysis, finding without evidence (a missing section counts as
  one), unanswered question and unscored answer, and exits 1 when there
  are any.
- `finalize` applies the counting rule in
  `.claude/skills/understanding-check/assets/verdict-rule.md`, stamps the
  verdict, its reason, `exit_code`, `completed_at` and the counts onto
  `.interview-meta.json`, and exits 0 for pass, 1 for needs-review and 2
  for high-risk. `--json` adds `meta_path`.
- Every refusal, a usage error included, exits 1, so it never reads as
  high-risk.

### `tim govuk` — start, read and change a govuk-frontend upgrade run

```bash
tim govuk start --ticket EUDPA-264
tim govuk start --branch chore/EUDPA-264-govuk-6 --target 6.1.0 --force
tim govuk plans --run-id EUDPA-264
tim govuk plans --run-id EUDPA-264 --repo trade-imports-animals-frontend --filter pending --sort-semver --json
tim govuk summaries --run-id EUDPA-264 --json
tim govuk render-plan --run-id EUDPA-264 --repo trade-imports-animals-frontend --govuk-version 5.9.1
tim govuk classify --run-id EUDPA-264 --repo trade-imports-animals-frontend --govuk-version 5.9.1 --classification todo --summary "Rename the header macro"
tim govuk add-change --run-id EUDPA-264 --repo trade-imports-animals-frontend --govuk-version 5.9.1 --file src/a.njk --why "..." --change "..."
tim govuk mark-done --run-id EUDPA-264 --repo trade-imports-animals-frontend --govuk-version 5.9.1 --commit 0123abc
tim govuk mark-failed --run-id EUDPA-264 --repo trade-imports-animals-frontend --govuk-version 5.9.1 --reason "npm test failed"
tim govuk apply --run-id EUDPA-264 --repo trade-imports-animals-frontend --govuk-version 5.9.1
tim govuk start --unattended --ticket NO_JIRA --target 6.6.0
tim govuk start --unattended --ticket NO_JIRA --target 6.6.0 --repo trade-imports-animals-frontend
tim govuk add-evidence --run-id EUDPA-802-govuk-frontend-6.6.0 --repo trade-imports-animals-frontend --govuk-version 6.6.0 --item "Remove the service name link class" --outcome applied --pattern govuk-header__link--service-name
tim govuk add-evidence --run-id EUDPA-802-govuk-frontend-6.6.0 --repo trade-imports-plants-prototype --govuk-version 6.4.0 --item "Give date input items an error state" --outcome applied --accepted-by "Sam Farrington" --reason "The red border is taken as it comes" --replace
tim govuk check-evidence --run-id EUDPA-802-govuk-frontend-6.6.0 --repo trade-imports-animals-frontend --govuk-version 6.6.0
tim govuk apply --run-id EUDPA-802-govuk-frontend-6.6.0 --repo trade-imports-animals-frontend --govuk-version 6.6.0 --unattended --trailer "Co-Authored-By: Claude <noreply@anthropic.com>"
tim govuk render-evidence --run-id EUDPA-802-govuk-frontend-6.6.0 --repo trade-imports-animals-frontend --json
```

- `start` finds every repo in scope for the dependency sets
  (`defaults.repos` in `config/dependency-sets.json`, `exclude` honoured)
  that is cloned under `repos/` and whose `package.json` lists
  govuk-frontend. `--repo` (repeatable) narrows the run to those repos,
  recorded as `repos_given`; a repo out of scope, or not using
  govuk-frontend, exits 2. It writes `.run-meta.json`, puts each repo on the branch
  (`chore/<ticket>`, or `--branch` as given), seeds each repo's state with
  every stable version up to `--target` (else npm's latest, from
  `npm_config_registry` when set), caches govuk-frontend's CHANGELOG.md
  and each version's section, writes the best-practices bundle, prints
  the plans and reports each repo's `npm audit` critical and high counts.
  A re-run keeps each version's state; `--force` reseeds it. `--ticket`
  must be a key of `JIRA_PROJECT_KEY`, else EUDPA.
- State lives in `workareas/govuk-upgrades/<run>/<repo>/versions.<repo>.json`
  of the workspace tim runs in. `plans`, `summaries` and `render-plan`
  only read.
- `classify`, `add-change`, `mark-done` and `mark-failed` each change one
  version in the state file, through a temporary file and a rename, and
  print one line saying what they did. `--json` gives `{message, entry}`.
  `classify --classification noop` empties the version's changes;
  `--summary ""` clears the summary and leaving `--summary` out keeps it.
  Two writes to one file at the same moment can still lose one.
- `apply` sets the govuk-frontend constraint in the repo's `package.json`
  (the exact version, or the run's original prefix plus the version for
  the target or with `--final`), runs `npm install` and `npm test` in the
  repo's real path with their output in
  `/tmp/govuk-{install,test}-<repo>-<version>-<stamp>.txt`, commits
  everything in the repo and marks the version done. A failed npm step
  marks the version failed, prints the reason to stderr and exits 1. An
  intermediate noop version is only marked done, and a version already
  done is left alone. `--json` gives the outcome.
- `plans` prints each repo's counts (unplanned, todo, noop, done, failed)
  and its versions, then the totals. `--filter` lists only the versions
  that are `unplanned` (not classified), `todo` (classified todo, not
  applied), `noop`, `done`, `failed` or `pending` (not applied); the
  counts always cover every version. `--sort-semver` orders versions by
  their first three numeric parts. `--json` gives `run_id`, `repos` and
  `summary` as the result.
- `summaries` prints one tab-separated line per version that is not
  applied and is not a noop: repo, version, classification (`unplanned`
  when not classified), number of changes and summary, sorted by repo and
  then version. A run with no state files prints nothing.
- `render-plan` prints one version's plan as markdown, ending with its
  pre-baked changelog section. `--json` gives `{markdown}`.
- Every command that names one version takes `--govuk-version`, because
  `--version` prints tim's own version.
- A missing option, or a classification other than todo or noop, exits
  2; every other refusal exits 1.

Unattended mode, for the nightly jobs (the govuk-upgrade skill's
"Unattended mode"):

- `start --unattended` takes `--ticket` only, as a key or `NO_JIRA`, and
  refuses `--branch`. The target defaults to npm's latest and must be
  `X.Y.Z`. The run id is `<ticket>-govuk-frontend-<target>` and the
  branch `chore/<run id>`, in every repo, made from `origin/main` after a
  fetch. It stops before switching any branch when a repo has
  uncommitted changes. `.run-meta.json` records the bare ticket, which
  the commit messages carry, and `"mode": "unattended"`.
- `add-evidence` adds a row for one changelog item to the version's
  `evidence`, with the pattern's hits in the repo now as `hitsBefore`. An
  `applied` row needs a pattern with hits; a `not-applicable` row needs a
  reason, and its pattern, if any, must have none; a `needs-a-person` row
  needs a reason. Hits are counted as `tim deps evidence count` counts
  them. An `applied` row a person accepted with no code change takes
  `--accepted-by <name>` and a reason saying what they accepted, and no
  pattern; the row records `acceptedBy` and today's date as `acceptedOn`.
  `--replace` puts the row in place of the version's row for the same
  `--item` (an exact match, else exit 1) rather than adding one. When its
  pattern is the same as the replaced row's, it keeps that row's
  `hitsBefore`, which was counted before the change, so a row first
  recorded as `needs-a-person` can become `applied` after the change is
  made.
- `check-evidence` counts every row of a version again and records
  `hitsAfter`. It exits 0 when every row is clean, and 1 when any row is
  not or the version has no rows. An accepted `applied` row with no
  pattern is clean only when it names who accepted it, when, and what.
- `apply --unattended` counts the version's evidence again, without
  writing it, when moving govuk-frontend to it is `changelog-driven` in
  `config/dependency-sets.json`. It exits 1, changing nothing, when any
  row is not clean. This covers an intermediate noop too.
- `render-evidence` prints one repo's evidence as the markdown for its
  pull request: one table across every version, in version order, and a
  line saying whether every row is clean. A version also gets a
  needs-a-person row when it has no changelog section, nobody planned
  it, it failed to apply, it is planned but not applied, or it is planned
  with no evidence. It reads the counts as recorded. It exits 0 either
  way; `--json` gives `allClean`.

### `tim npm packages` — read and change an npm upgrade run's packages

```bash
tim npm packages list --run-id EUDPA-500 --classification manual --json
tim npm packages counts --run-id EUDPA-500 --repo trade-imports-animals-frontend
tim npm packages set-status --run-id EUDPA-500 --repo trade-imports-animals-frontend --package lodash --status done --commit-sha 0123abc
tim npm packages set-classification --run-id EUDPA-500 --repo trade-imports-animals-frontend --package lodash --classification auto --risk LOW --safe-for-automation true --rationale "Patch fix only"
tim npm packages aggregate --run-id EUDPA-500
tim npm packages verify --run-id EUDPA-500 --json
tim npm packages set-policy --run-id EUDPA-802-vitest-4.2 --repo trade-imports-animals-frontend
tim npm packages add-evidence --run-id EUDPA-802-eslint-10 --repo trade-imports-animals-frontend --package eslint --item "Remove the no-old-rule rule" --outcome applied --pattern no-old-rule
tim npm packages check-evidence --run-id EUDPA-802-eslint-10 --repo trade-imports-animals-frontend --package eslint
tim npm packages render-evidence --run-id EUDPA-802-eslint-10 --json
```

- The state is `workareas/npm-upgrades/<run>/<repo>/packages.<repo>.json`.
- `list` prints one tab-separated line per package; `--json` gives the
  rows, each with its `repo`. A `pending` classification is one nobody
  has set; a `pending` status is none or `todo`. `--filter` is the same
  as `--classification`.
- `list` and `counts` refuse a missing run, but give `[]` or zero counts
  with `--json`.
- `set-classification` writes one file per package under
  `<repo>/classifications/`, so planners can run at once. `aggregate`
  folds those files into the packages file.
- `verify` runs `aggregate` first, writing what it did to stderr, then
  exits 1 and lists the packages still not classified when there are any.
  `--json` gives `{pending_count, pending}`.
- Every refusal, a usage error included, exits 1, except in the
  evidence commands below.
- `set-policy` records each package's merge policy on its row of
  `packages.<repo>.json`, from `config/dependency-sets.json`: `policy`
  (`ci-is-enough`, `changelog-driven` or `held`, as `tim deps policy
--repo <repo>` decides it), `set`, `set_scope` and `policy_reason`. A
  package whose versions tim cannot compare is `changelog-driven`. `tim
npm upgrade --unattended` runs it in phase 1, then takes each `held`
  row out of the packages file.
- `add-evidence` records one changelog item's row for one package in
  `<repo>/evidence/<package>.json` (`/` becomes `__`), never in the
  packages file, so planners can record at once. The file keeps the
  package's target, and `add-evidence` and `check-evidence` refuse
  evidence recorded for another target. The outcome rules are those of
  `tim govuk add-evidence`. `--accepted-by <name>` records an `applied`
  row with no pattern that a person accepted, on `--accepted-on
<YYYY-MM-DD>` (today by default). `--replace` puts the row in place of
  the package's row for the same item, keeping its `hitsBefore` when the
  pattern is the same; with no such row it exits 2. A bad option exits 2.
- `check-evidence` counts a package's rows again and records
  `hitsAfter`. It exits 0 when every row is clean and 1 when any is not.
- `render-evidence` prints, per repo, the run's packages and their
  evidence as the markdown for a pull request. A package is clean when
  it is classified, has a policy recorded and is upgraded, and every
  evidence row is clean; a `changelog-driven` package needs evidence.
  A repo with no packages recorded is not clean, and says so. It exits 0
  either way; `--json` gives `clean` for the run, each repo
  and each package.

### `tim npm discover` and `tim npm context` — seed a run and prepare its planners

```bash
tim npm discover --repo trade-imports-animals-frontend --run-id EUDPA-500 --strategy minor
tim npm discover repos/trade-imports-animals-frontend --run-id EUDPA-500 --json
tim npm context best-practices --run-id EUDPA-500 --repo trade-imports-animals-frontend
tim npm context prebake --run-id EUDPA-500 --repo trade-imports-animals-frontend --package @hapi/hapi
```

- `discover` runs npm-check-updates, a pinned tim dependency, so you do
  not need `ncu` installed. It takes a repository path or `--repo`, writes
  `packages.<repo>.json` and `.upgrades-meta.json`, and keeps the
  classification, status and context of every package still outdated.
  `--json` gives the packages file. A `service`, `app` or `src` folder is
  named for its parent. `--package` (repeatable, `*` as a wildcard)
  discovers only those packages. `--record-policy` records each
  package's merge policy, as `tim npm packages set-policy` does.
- `context best-practices` writes the repo's `best-practices.md` (the
  Hapi, GOV.UK Frontend, testing and Playwright guides) and prints its
  path.
- `context prebake` writes `.context/<package>/` (`/` becomes `__`):
  `package-meta.json`, `usages.txt` (the repo's `src` lines that import
  the package, in path order) and, when the package's public npm registry
  record names a GitHub repository, `changelog.md` from main or master. A
  failed download is skipped. It sets the row's `context_baked` and
  `context_missing`.
- Every refusal exits 1.

### `tim npm audit` and `tim npm exec` — audit a repo, keep its allowlist and run npm in it

```bash
tim npm audit baseline --run-id EUDPA-500 --repo trade-imports-ins-administration --label before-upgrade
tim npm audit allow --run-id EUDPA-500 --repo trade-imports-animals-frontend --ghsa GHSA-c475-qrg2-pj4r --reason "Dev only" --owner "Sam Farrington" --expiry-days 30
tim npm audit allow --run-id EUDPA-802 --repo trade-imports-animals-frontend --ghsa GHSA-ghv9-86vm-4v8m --reason "cross-spawn ReDoS; fix inside the npm cooldown" --owner "Sam Farrington" --until-installable
tim npm audit remove --run-id EUDPA-802 --repo trade-imports-animals-frontend --ghsa GHSA-ghv9-86vm-4v8m
tim npm audit forget --run-id EUDPA-500 --repo trade-imports-animals-frontend --ghsa GHSA-c475-qrg2-pj4r
tim npm audit gate --run-id EUDPA-500 --repo trade-imports-animals-frontend --package lodash --target 4.17.21
tim npm exec --repo trade-imports-animals-frontend -- install date-fns@4.3.0
```

- `baseline` runs `npx --no-install audit-ci` with the repo's
  `audit-ci.jsonc`, saves the report, its stderr and a summary under
  `workareas/npm-upgrades/<run>/<repo>/`, and prints the summary as
  indented JSON. It asks `npm view`, in the repo, whether each advisory
  at the threshold has a fixed version. Exit 0 green, 1 red or an
  allowlisted advisory that now has a fix, 2 when the audit cannot run.
- `allow` writes one entry into `audit-ci.jsonc` in jq's layout and
  records it in `allowlist.<repo>.json`. An expiry is a UTC day; three
  months on from the 31st is the last day of that month, as BSD `date
-v+3m` gives. A refusal exits 1, a usage error or no audit 2.
- `allow --until-installable` is for an advisory whose fix is published
  but still inside the npm cooldown (`defaults.cooldownDays` in
  `config/dependency-sets.json`), so the repo cannot install it yet. It
  takes the place of `--expiry-days` and `--blocked-by`. It reads publish
  times from the npm registry (`npm_config_registry` when set, else the
  public registry). For each vulnerable version the lockfile installs, the
  fix is the earliest published stable release outside every vulnerable
  range, in the fixed version's major and no lower than it. The entry
  expires on the UTC day after the day the last of those fixes clears the
  cooldown: a fix installable on 7 December gives 8 December. Its notes
  name the cooldown and when the fix installs, after
  `Fix blocked upstream:`. It refuses a fix that has cleared the cooldown (bump the package instead), an advisory with
  no fixed release above every vulnerable version the lockfile installs,
  an existing entry it would extend, and an expiry more than 3 months
  away.
- `remove` takes entries out of `audit-ci.jsonc` once you have taken the
  fix, and drops them from `allowlist.<repo>.json`. It refuses (exit 1)
  while the repo's `npm audit` still reports any of them. A GHSA with no
  entry is listed under `not_allowlisted`, not refused. When none of them
  has an entry, `audit-ci.jsonc` is left as it is.
- `forget` drops entries from `allowlist.<repo>.json` and tells you on
  stderr.
- `gate` prints `{status, reason, allowlisted}` and exits 0 green, 1 red,
  2 when the audit cannot run.
- `exec` runs `npm --prefix <real path>` with the arguments after `--`,
  in that real path, and exits with npm's exit code. A command npm starts,
  such as the one `npm exec` runs, runs in the checkout too, so
  `tim npm exec --repo <repo> -- exec --yes --package npm@<version> -- npm install --package-lock-only`
  regenerates the repo's lockfile under that npm. A missing repo or
  argument exits 1.

### `tim npm upgrade-one`, `run-manual`, `run-auto`, `refresh-lockfile` and `reset-overrides` — change a repo

```bash
tim npm upgrade-one --run-id EUDPA-500 --repo trade-imports-animals-frontend --package lodash
tim npm run-manual --run-id EUDPA-500 --repo trade-imports-animals-frontend --package @hapi/hapi --allowlist-owner "Sam Farrington" --expiry-days 30
tim npm run-auto --repo trade-imports-animals-frontend --run-id EUDPA-500
tim npm refresh-lockfile --run-id EUDPA-500 --repo trade-imports-schemas
tim npm reset-overrides --run-id EUDPA-500 --repo trade-imports-animals-frontend
```

- `upgrade-one` and `run-manual` run the baseline tests and audit, the
  install, the tests and `audit gate`, then commit. npm runs on the Node
  version the repo's `.nvmrc` names when `$NVM_DIR/nvm.sh` (else
  `~/.nvm/nvm.sh`) exists. tim runs `nvm install` there, so a Node the
  machine lacks is downloaded first, with nvm's output hidden; if the
  install fails, npm runs on the Node on PATH. The same holds for every
  tim command that runs npm in a repo, `tim npm exec` included, so a Node
  move's new `.nvmrc` takes effect at once. A failure after the install restores
  `package.json`, `package-lock.json` and `audit-ci.jsonc` from HEAD.
  `upgrade-one` demotes the package to manual and exits 0, 1 on a
  cascade, 3 when the audit is red before the install or cannot run.
  `run-manual` marks it failed and exits 0, 1 on a cascade, 2 on
  uncommitted changes. Progress goes to stdout.
- `run-auto` runs `upgrade-one` for every pending automatic package of
  one repo, then `refresh-lockfile`, and exits 0, 1 or 3 the same way.
  The repo can also be the first argument. In
  `trade-imports-ins-tests` it then runs `npm run test:docker-compose`
  once. `--unattended` skips that, says so on stderr, and refuses
  `--allowlist-owner`.
- `refresh-lockfile` and `reset-overrides` print one JSON line (an
  envelope with `--json`). Everything npm prints goes to a log under
  `workareas/npm-upgrades/<run>/<repo>/`.
- Each of them, `tim npm upgrade` (phases 2 and 4), `tim govuk apply`
  and `tim review share` takes `--trailer <line>`, as often as you like.
  Each line goes at the end of every commit message the command makes,
  after one blank line, in the order given, such as
  `--trailer "Co-Authored-By: Claude <noreply@anthropic.com>"`. A line
  that is not `Name: value` is refused before anything changes.

### `tim npm upgrade` — run one phase of an npm upgrade across its repos

```bash
tim npm upgrade EUDPA-500 --phase 0 --branch chore/EUDPA-500-npm
tim npm upgrade EUDPA-500 --phase 1 --branch chore/EUDPA-500-npm --json
tim npm upgrade EUDPA-500 --phase 2 --branch chore/EUDPA-500-npm --allowlist-owner "Sam Farrington" --expiry-days 30
tim npm upgrade EUDPA-500 --phase 3 --repo trade-imports-animals-frontend --json
tim npm upgrade EUDPA-802 --unattended --branch chore/EUDPA-802-vitest-4.2 --phase 1 --package vitest --package "@vitest/*"
tim npm upgrade EUDPA-802 --unattended --branch chore/EUDPA-802-cssnano-8 --phase 1 --package cssnano --to 8.0.1
```

- Without `--repo` it runs on every repo `repos.json` flags
  `npmUpgradeDefault`. A repo with no checkout or no `package.json` is
  skipped with a warning; with none left, every phase but 3 exits 1.
  `--branch` refuses to run unless every repo is checked out on it.
- Phase 0 runs `audit baseline` in each repo and adds the run to
  `workareas/npm-upgrades/<run>/phase0.json`; it exits 1 when any repo is
  red. Phase 1 refuses unless the last phase 0 run was green for every
  repo at its current HEAD, then runs `discover`, `context
best-practices` and `context prebake`, and lists one PACKAGE_PLANNER
  task per unclassified package. Phase 2 runs `run-auto` in every repo
  at once, keeps each one's output as `<repo>/phase2.log` and exits 1
  unless every repo finished. Phase 3 gives the WALKER's handoff: manual
  and failed automatic packages, the held ones, the allowlist and the
  first and last phase 0 audits. Phase 4 runs `reset-overrides` in every
  repo at once and exits 1 when any repo stopped.
- Text mode prints each phase's report on stdout (phase 1's between
  `MANIFEST_BEGIN` and `MANIFEST_END` lines) and its progress on stderr.
  `--json` puts the report in the envelope's `result`; a refusal is an
  error envelope and exits 1.
- `--package <name>` (repeatable, `*` as a wildcard) narrows phase 1's
  discovery on any run.
- `--to <version>` with phase 1 and exactly one `--package`, with no `*`,
  records that exact version as the package's target instead of what
  npm-check-updates proposes. A repo whose `package.json` does not list
  the package gets no row. A version that is not newer than the repo's
  exits with a usage refusal, and one the npm registry has not published
  is refused as not found.
- `--unattended` is for the nightly jobs (the npm-upgrade skill's
  "Unattended mode"). The ticket can be `NO_JIRA`. It needs a `--branch`
  of the form `chore|fix|feat/<ticket>-<lower-case slug>`, and the run id
  is the branch without that prefix. It refuses `--allowlist-owner` and
  `--expiry-days`. Phase 0 stops if any repo has uncommitted changes,
  then puts every repo on the branch, made from `origin/main` when it is
  new. Phase 1 records each package's policy, and each planner task
  gets `mode`, `policy` and `set`. Phase 2 runs `run-auto --unattended`.
  Phase 3 points stderr at the skill's "Unattended mode" instead of the
  WALKER. Without `--unattended`, `NO_JIRA` is refused.

### `tim review` — the review skill's helpers

```bash
tim review detect-tech repos/trade-imports-stub --no-ui
tim review detect-tech repos/trade-imports-animals-frontend --json
```

- `detect-tech` reads `.claude/skills/review/assets/routing.json` from the
  workspace tim runs in and prints the technologies it detects in the
  repo, with each one's best-practice files in routing order, as
  `{"technologies":[...],"best_practices":[...]}`. `--json` gives the same
  object as the result.
- A missing, empty or non-folder path prints empty arrays and exits 0.
  Routing it cannot read exits 1.

```bash
tim review file init EUDPA-1234 --repo trade-imports-stub --file src/Main.java --commit abc1234 --pr 42 --mode FRESH
tim review file add EUDPA-1234 --repo trade-imports-stub --file src/Main.java --line 41 --severity Major --category correctness --issue "Returns 200 for a missing id" --fix "Must: return 404."
tim review file verdict EUDPA-1234 --repo trade-imports-stub --file src/Main.java --verdict RISKY --reason "Logs a token"
tim review items list EUDPA-1234 --filter pending --json
tim review items add EUDPA-1234 --repo trade-imports-stub --file src/Main.java --line 41 --severity Major --category correctness --issue "..." --fix "..."
tim review items mark EUDPA-1234 --repo trade-imports-stub --item 3 --disposition Fix
tim review items status EUDPA-1234 --repo trade-imports-stub --item 3 --status Done --note abc1234
tim review items edit EUDPA-1234 --repo trade-imports-stub --item 3 --fix "Must: return 404. One way: map NotFound in the handler."
tim review items counts EUDPA-1234
```

- `file init|add|verdict` write one file's review under
  `workareas/reviews/<review-id>/file-reviews/<repo>/`, in the workspace
  tim runs in. `init` prints the file's path, `add` the new todo's id and
  `verdict` nothing. A todo's line is stored as a number.
- `items list|counts|add|mark|status|edit` read and change
  `workareas/reviews/<review-id>/items.<repo>.json`. `list` prints one
  tab-separated line per item (repo, id, file, line, severity, category,
  issue, fix, disposition, status, notes); `add` prints the new id, with
  the line stored as text; `mark` and `status` print one confirmation
  line, ending `, Notes set` (`mark`) or `, Note added` (`status`) only
  when given a note.
- `mark --note` replaces the notes. `status --note` adds the note after
  the notes there, separated by `; `, so a walk's decision stays beside
  the fix's commit. It skips a note the notes already hold, and an empty
  note changes nothing.
- `edit` replaces an item's issue, its fix or both, and leaves its
  disposition, status and notes, for a finding a later reading shows to
  be wrong. It prints `Edited #N in <repo>: Issue and Fix replaced`,
  naming the fields it replaced, and refuses an empty text or neither.
- `--json` gives the envelope: the items for `list`, the review id, repo,
  breakdown and total for `counts`, and the item written for the others.
- Every refusal exits 1, as the scripts they replace did.

```bash
tim review items render EUDPA-1234 --repo trade-imports-stub --write
tim review aggregate EUDPA-1234 --repo trade-imports-stub --write-items --section file-summary
gh api repos/DEFRA/trade-imports-stub/pulls/42/files --paginate --slurp > workareas/reviews/EUDPA-1234/.prs/trade-imports-stub-42.json
tim review verify files EUDPA-1234
tim review verify consistency EUDPA-1234
tim review verify style EUDPA-1234
tim review reconcile EUDPA-1234 --repo trade-imports-stub --dry-run
```

- `items render` prints a repo's `## Items` markdown table. `--write` puts
  it into `review.<repo>.md`: over the table there, else over a comment
  naming `tim review items render` or `render-items.sh`, else before
  `## Repository Verdict`.
- `aggregate` prints the File Analysis Summary, the items table or both.
  `--write-items` starts `items.<repo>.json` afresh from the file reviews
  and stamps `reconciled_at` on each reviewed one. `--json` gives each
  file's rollup.
- `verify files|consistency|style` write the checklist beside the file
  reviews and print the coverage. `files` reads each pull request's changed
  files from `.prs/<repo>-<pr>.json`, which `gh` writes, and refuses a pull
  request with none; tim never calls GitHub.
- `reconcile` appends each finding from the file reviews refreshed since
  they were last reconciled, and lists the fixed items in those files to
  spot-check. `--json` gives the counts, the items added and the
  spot-check.

```bash
tim review refresh pull EUDPA-1234
tim review refresh merge-resolved workareas/reviews/EUDPA-1234/repos/trade-imports-stub 1a2b3c4 5d6e7f8
tim review refresh gaps EUDPA-1234 --repo trade-imports-stub --pr 42
tim review refresh scope EUDPA-1234 --write-snapshot --json
tim review file-diff src/Main.java --ticket EUDPA-1234 --repo trade-imports-stub
gh pr diff 42 --repo DEFRA/trade-imports-stub | tim review file-diff src/Main.java --stdin
```

- `refresh pull` pins each review clone's fetch refspec to its pull
  request (and main for a merged one), fetches, and detaches at
  `origin/pr-<n>`, or `origin/main` for a merged pull request. It exits 1
  when any repo fails.
- `refresh merge-resolved` lists the files a merge commit in the window
  lists under `# Conflicts:`, leaving out one the window leaves unchanged.
- `refresh gaps` lists the files a pull request changes with no
  `.review.json`, from `.prs/<repo>-<pr>.json`, which `gh` writes.
- `refresh scope` pulls, then sorts the refresh into lists A (changed), B
  (open items in unchanged files), C (merge-resolved) and D (gaps) per
  repo. It prints a summary; `--json` gives the lists. `--write-snapshot`
  records the window in `.review-meta.json` and clears the findings of
  the files in lists A and C.
- `file-diff` prints one file's blocks from the review's cached pull
  request diff, `.diffs/<repo>.diff`, or from a diff piped in with
  `--stdin`. It refuses when there is no cached diff.

```bash
tim review start EUDPA-1234
tim review prepare EUDPA-1234 --select
tim review prepare EUDPA-1234
tim review prepare --branch feat/tidy-logs --desc "Tidy the logs"
tim review prepare --local trade-imports-stub feat/tidy-logs --files src/Main.java
tim review start --local trade-imports-stub feat/tidy-logs
```

- `start` prints `MODE: REFRESH` and the `refresh scope --write-snapshot`
  envelope when the review has a `review-index.md`. Otherwise it prints
  `MODE: FRESH`, makes the review's `.raw` folder and names the
  `gh search prs` command that fills it. With `--local` it prints
  `MODE: FRESH` and runs `prepare --local`.
- `prepare` reads what `gh` saved: `.raw/prs.json` from `gh search prs`,
  `.raw/<repo>.json` from `gh pr view`, `.prs/<repo>-<pr>.json` from
  `gh api .../files` and `.diffs/<repo>.diff` from `gh pr diff`. `--select`
  prints the pull request to save for each repo, as `<repo> <number>`.
  Without it, prepare writes `ticket.md` from Jira and Confluence (or from
  `--branch` and `--desc`), clones each pull request's merge commit (or
  head) into `repos/`, writes `.review-meta.json`, the best-practices
  bundles, the file review placeholders and the per-repo stubs, then
  removes `.raw`. `--json` gives the meta.
- `prepare --local` needs no Jira or GitHub. It lists the files the branch
  changes since its merge-base with main, plus staged and unstaged files,
  or takes `--files`, and writes the same workspace under
  `workareas/reviews/local/<repo>/<branch>`.

```bash
tim review share EUDPA-1234 --repo trade-imports-stub --pr 42 --comment-only --reviewer "$(gh api user --jq .login)"
tim review share EUDPA-1234 --repo trade-imports-stub --pr 42 --reviewer "$(gh api user --jq .login)"
gh pr comment 42 --repo DEFRA/trade-imports-stub --body-file <the file share printed>
```

- `share` writes one comment body per pull request in scope to the
  system temp folder and prints the `gh pr comment` command that posts
  each. tim posts nothing itself. `--reviewer` is the login the body
  names; without it the body says `(unknown)`.
- Without `--comment-only` it is a handoff. It copies the review to
  `workareas/shared/<ticket>` without `repos/` and `.diffs/`, deleting
  files the review no longer has. It refuses when the workspace has
  changes outside `workareas/shared/`. It checks out the handoff branch
  (`chore/<ticket>` unless `--branch`): the local one, else origin's,
  tracked, else a new one. It commits the copy when it changed, pushes
  without forcing, and goes back to the branch you were on, even when
  the push fails.
- A body over GitHub's 65536-character limit stops it and names the
  file it left. `--summary` posts status and severity counts in place of
  the item table. `--dry-run` renders and copies only.
- Each PR's verdict comes from its own repo's items: FAIL while a
  Critical or Major item is open, APPROVED WITH CHANGES while only Minor
  ones are, else APPROVED. An item nobody has walked counts as open. Any
  other PR in the ticket that is not APPROVED is named as a possible
  blocker. The `**Notes:**` line of `review-index.md` is posted as
  written; its `**Verdict:**` is not.
- `--refresh` posts a refresh review's counts under a re-review heading,
  naming the commit first reviewed and the commit the latest re-review in
  `.review-meta.json` read. It refuses a repo with no re-review.
- `--head <sha>`, with `--summary` or `--refresh` and one PR, names the
  PR's head and, when it is past the commit last reviewed, says the
  later commits have not been reviewed.

### `tim style` — the code-style skill's helpers

```bash
tim style start EUDPA-1234
tim style start --local trade-imports-plants-prototype design/1-home
tim style prepare EUDPA-1234 --json
tim style scope EUDPA-1234 --no-pull --repo trade-imports-stub
tim style topics tests/specs/a.spec.ts
tim style bundle EUDPA-1234 trade-imports-animals-frontend hapi repos/trade-imports-animals-frontend
tim style file init EUDPA-1234 --repo trade-imports-stub --file src/a.js --commit abc1234 --pr 42 --mode FRESH
tim style file add EUDPA-1234 --repo trade-imports-stub --file src/a.js --line 4 --rule 6 --category naming --severity WARN --issue "Abbreviated name" --fix "Spell it out"
tim style file verdict EUDPA-1234 --repo trade-imports-stub --file src/a.js --verdict MINOR_ISSUES --reason "One long line"
tim style aggregate EUDPA-1234 --repo trade-imports-stub --write-items --section file-summary
tim style items list EUDPA-1234 --filter fix --status not-done --by-file --json
tim style items mark EUDPA-1234 --repo trade-imports-stub --item 3 --disposition Fix
tim style items status EUDPA-1234 --repo trade-imports-stub --item 3 --status Done --note abc1234
tim style items counts EUDPA-1234
tim style items render EUDPA-1234 --repo trade-imports-stub
tim style reconcile EUDPA-1234 --repo trade-imports-stub --dry-run
```

- They read and write `workareas/code-style-reviews/<review-id>/` in the
  workspace tim runs in, as `tim review`'s same-named commands do under
  `workareas/reviews/`.
- `start` says `MODE: REFRESH` when the review has `.style-meta.json`,
  then prints the scope envelope as `scope --write-snapshot --json` does;
  otherwise it says `MODE: FRESH` and runs `prepare`.
- `prepare` reads the ticket's review workspace, which `tim review
prepare` writes first, and each pull request's changed files from
  `.prs/<repo>-<pr>.json` there (`gh api repos/DEFRA/<repo>/pulls/<pr>/files
--paginate --slurp` writes it). It refuses a pull request whose file is
  missing, or lists no files when the pull request changes some. With
  `--local` it runs `tim review prepare --local` first, printing its report
  on stderr.
- `scope` keeps only files `topics` maps to a topic. List D reads the
  latest pull request's `.prs/` file; a missing one is left out with a
  warning that names the `gh api` command.
- `topics` and `bundle` read `.claude/skills/code-style/assets/routing.json`.
- Style findings have a rule, a FAIL or WARN severity and, on items, an
  optional category; the line is stored as text and may be empty. The
  dispositions are Fix, Won't Fix, Discuss and Auto-Resolved.
- `items list` prints one tab-separated line per item (repo, id, file,
  line, rule, severity, issue, fix, disposition, status, notes).
  `--by-file` prints the items grouped by repo and file as JSON instead.
- `items mark` and `items status` end their line with `, Notes set` only
  when `--note` is given.
- `file verdict` takes COMPLIANT, MINOR_ISSUES or NEEDS_WORK.
  `aggregate`'s File Analysis Summary counts FAIL and WARN.
- `--json` gives the envelope: the items, or the groups, for `items list`,
  the review id, repo, breakdown and total for `items counts`, each file's
  rollup for `aggregate`, the summary for `reconcile`, and what was written
  for the others. Every refusal exits 1.

### `tim ticket` — the ticket skill's helpers

```bash
tim ticket prepare-plan EUDPA-1234 --repos trade-imports-stub,trade-imports-animals-frontend
tim ticket prepare-implement EUDPA-1234
tim ticket branch EUDPA-1234 --repo trade-imports-stub --slug tidy-logs --type chore
```

- `prepare-plan` writes `workareas/ticket-planning/<ticket>/ticket.md`
  (the ticket, its comments and the Confluence pages its description
  links to) and `.plan-meta.json`. With `--repos` it also detects each
  repo's technologies and writes `best-practices/<repo>.md`. It reads
  `JIRA_USER`, `JIRA_TOKEN` and `JIRA_BASE_URL`. A ticket it cannot read
  exits 1.
- `prepare-implement` checks `plan.md` is there (exit 1 if not), detects
  the technologies again for the repos `.plan-meta.json` names, or for
  `--repo` alone, and writes `.implement-meta.json`. Prior pull request
  diffs come from `gh`, as `references/IMPLEMENTOR.md` says.
- `branch` fetches origin, checks out and fast-forwards `--base` (default
  `main`), then switches to `<type>/<ticket>-<slug>`: the local branch,
  else one tracking `origin/<branch>`, else a new one. `--type` is `feat`
  (the default), `fix` or `chore`. A git step that fails exits with git's
  code and message.
- The ticket must start with `EUDPA-` (`branch` also takes `NO_JIRA`), and
  a refused ticket or `--type` exits 2.

### `tim capture` — photograph a running app

Runs an app's own FIT suite with Playwright tracing on, keeps the traces under
the workarea, and says which of the journey's pages the suite reached.

```bash
tim capture shared/my-programme --app animals-frontend          # run the suite, keep the traces
tim capture shared/my-programme --app animals-frontend --json   # the same, as one JSON line
tim capture shared/my-programme --app plants-frontend --commit <sha>  # a pinned commit
```

The workarea's `capture.json` names each app it can capture. Each entry gives
the `repo` the app lives in, the `fitScript` that runs its FIT suite, the
Playwright `projects` to run, the `flow` module the journey's pages are
declared in, and the `pagePath` those pages are served under — a URL template
ending in `{slug}`, such as `/notifications/{journeyId}/{slug}`. An app may name
`pageAddresses`, page id to the path template a page is served at when it is not
the page path with its slug, such as the dashboard at the set base. A page named
there is matched at that address.

```json
{
  "apps": {
    "animals-frontend": {
      "repo": "repos/trade-imports-animals-frontend",
      "fitScript": "test:fit",
      "projects": ["chromium"],
      "flow": "src/server/app/flow.js",
      "pagePath": "/notifications/{journeyId}/{slug}",
      "pageAddresses": { "dashboard": "/" }
    }
  }
}
```

Traces land in `<workarea>/traces/<app>/<sha>/`, one folder per commit, beside
a `manifest.json` (what ran, when, and how it exited) and a `coverage.json`
(every page in the flow, and whether a trace reached it). A capture never
writes over one that is already there: the sha names the folder, so re-running
at the same commit is refused rather than silently replacing the evidence.

The gap list is the point. The suite is the app's own, so a page it never
visits is a page nothing photographs — and those are the pages still needing a
spec before the app is fully captured. `tim capture` names them rather than
reporting a clean run over partial evidence.

The command reads the flow module before the suite starts, so a `capture.json`
naming the wrong flow is refused in a second rather than after a browser run.
Playwright has to be installed in the app's own repo; without `--commit` the
suite is run there, not here. The repo's own config and specs are never edited.
Artifacts go to a folder tim owns, and the suite streams on stderr so `--json`
stays one line.

#### A pinned commit

| Option           | What it does                                                                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--commit <sha>` | Captures that full sha. tim extracts it with `git archive` into a temporary folder, runs `npm ci` there, runs the suite there and removes the folder. The capture folder is named by the sha |

A commit the repo does not have, or a failed install, is refused naming the
commit, the repo and the step.

The design prototype's `tim prototype snapshot` runs this same capture at the
commit it takes, with the settings its `app/config/real-frontends.json` gives
the set, into `workareas/prototype-snapshots/`. It reads a finished capture of
the commit there again rather than running the suite twice, when that capture
ran the same `fitScript` and `projects`. A capture's `manifest.json` records
both. Otherwise the take removes that capture and runs the suite again.
`tim capture` itself refuses a commit it has already captured.

The suite runs at this machine's worker count for the app's repo when
`config/machine.json` names one (`tim build workers` lists them), as
`--workers=<n>`. With no count there, the repo's own setting applies.

### `tim prototype handoff` — bring a handed-over page and the real app together

```bash
tim prototype handoff shared/my-programme --tag handoff/apply-juggling-licence/2026-10-23 \
  --app plants-frontend --commit <sha>
```

Run it in this order: tag the handoff, run
`npm run walkthrough -- --handoff <tag>` in the design prototype,
run `tim capture` with `--commit`, then this.
The workarea can be any programme's, a design release's included.

It reads the walkthrough's trace set in the prototype's `.walkthroughs/traces/`,
the capture in the workarea's `traces/<app>/<sha>/` and the workarea's
`sources.json` and `capture.json`. It then:

- copies the walkthrough set to `<workarea>/sources/handoffs/<journey>-<date>/walkthrough/` and writes `page-map.json` beside it, pairing each handed-over page with a real page or with none. For a journey with a record, each page pairs with its recorded real page, and a page the record does not list pairs with the real page of the nearest recorded page it follows. Pairing by id or slug applies only to a journey with no record
- adds or replaces three sources in `sources.json`: the walkthrough set and the capture (`trace`), and the real-page state (`document`, `real-pages.json` beside the walkthrough folder, holding what each real page says and how it differs from the design). A new id goes last in `precedence`. An id already there keeps its rank
- writes `app/data/handoff-state/<journey>.json` in the prototype: for each page, the real URL, the maturity its `page.js` declares, the dates its spec scenarios were signed off, and how the built page differs from the designed one

It refuses, naming the folder or file and the command that makes it, a walk or
capture that is missing, a trace set with no `.zip`, a `.zip` that is not a
Playwright trace tim can read, and a `sources.json` that would not pass
`tim distil check --stage sources`. It writes nothing when it refuses. `--prototype-folder <path>`
points it at another prototype checkout.

For a journey with a record, each handed-over page is paired with its real page
through the record, and carries the differences from `tim prototype
not-built-yet` and the requirement ids of its real page. The words a designer
changed come from `tim prototype words`.

### `tim backlog` — programme backlogs

One writer core over any registered programme, through the profile the
programme names — `requirements-v2` for a DESIGN section 3.4 requirements
atom set.

```bash
tim backlog registry list --json                 # every registered programme, its profile and workarea
tim backlog registry show fixture-requirements    # one programme's resolved paths
tim backlog ingest fixture-requirements --dry-run --json  # assemble backlog.json from item files
tim backlog ingest <programme> --increments       # ingest requirement increments (requirements-v2 only)
tim backlog ingest <programme> --replace          # rebuild ids from scratch; refuses while any row is ruled or started
tim backlog ingest <programme> --op-id r1:inc-001:1:plan:t1:ingest --json   # replaying the same --op-id is a no-op that prints the original result
tim backlog ingest <programme> --expect-sha <sha256> --json                # refused with exit 3 if backlog.json has changed since
tim backlog state set <programme> inc-001 phase --value '"plan"' --json    # set one field on one increment's build/state.json entry (requirements-v2 only)
tim backlog state note <programme> inc-001 --file note.txt --stage plan --json  # append one note to build/journal.jsonl
tim backlog rule <programme> q-house-rules-source --option A --by sam --at 2026-09-21T10:00:00Z --words "..." --note "..." --json  # record and apply a ruling (requirements-v2 only)
tim backlog rule <programme> q-house-rules-source --by default --at 2026-09-21T10:00:00Z --json   # apply a defaulted question's default at once
tim backlog rule <programme> q-house-rules-source --option B --supersedes d-005 --by sam --at 2026-09-21T10:00:00Z --words "Move to option B." --note "..." --json  # reverse a decision in force, naming it with --supersedes
tim backlog rule <programme> q-house-rules-source --option B --by sam --at 2026-09-21T10:00:00Z --words "maybe B?" --note "..." --json  # a hedge in --words is recorded tentative, not applied; --supersedes is not used here
tim backlog question check-page <programme> --page design/decisions-for-sam.md --json  # check the hand-written decisions page's ids, defaults and blocked increments against backlog.json
```

These commands work on any workarea's `backlog.json` in the one backlog shape,
with no registration. The shape is defined by
`.claude/skills/requirements-pipeline/references/backlog.schema.json`, which
`check` reads from the workspace at runtime and validates against; it then checks
what a schema cannot say (every dependency is in the backlog, no cycle, no
duplicate id, the theme rules, and every `externalDependsOn` row is in its own
workarea's backlog). The requirements-pipeline skill's DISTIL and BUILD phases
and the build loop use them:

```bash
tim backlog check shared/my-programme --json     # the shape, dependencies, cycles, recipe fields and themes; a ticket backlog is also held to its intake.json; exits 1 when out of shape
tim backlog next shared/my-programme --json      # the next buildable id, or NONE; an externalDependsOn row must be done in its own workarea
tim backlog combine-candidates shared/my-programme --json   # the rows still to build that share a code area or wait only on each other; changes no file
tim backlog from-ticket EUDPA-123 --json         # fetch a Jira ticket into a workarea and name it as a distil source
tim backlog from-ticket EUDPA-123 --check --json # has the ticket changed in Jira since; changes no file
tim backlog from-ticket EUDPA-123 --workarea shared/eudpa-123-my-ticket --json   # when the key alone finds more than one workarea
tim backlog set shared/my-programme inc-004 --commit abc1234 --status done --json   # record build state
tim backlog set shared/my-programme inc-004 --pr '{"repo":"frontend","url":"https://github.com/DEFRA/x/pull/9"}' --json
tim backlog set shared/my-programme inc-004 --attempt '{"stage":"ladder","reason":"ladder-red","at":"2026-10-30T11:00:00Z","planReviewed":true,"work":{"kind":"wip","branch":"feat/EUDPA-900-x","sha":"abc1234"}}' --json
tim backlog set shared/my-programme inc-004 --attempt none --json   # the next run builds it from the top
tim backlog split shared/my-programme --json     # a dry run: one backlog per theme, and the landing order
tim backlog split shared/my-programme --write --branch-prefix feat/EUDPA-123-plants --json
tim backlog split shared/my-programme --theme origin-pages --json          # a dry run: split one ready theme off early
tim backlog split shared/my-programme --theme origin-pages --write --json  # its rows leave backlog.json, which keeps a splitOff pointer
tim backlog move shared/my-programme inc-009 --before inc-004 --write --json   # reorder: the build takes the first buildable row in file order
tim backlog add shared/my-programme --from inc-012.json --after inc-004 --write --json   # add a row; refused if it puts the backlog out of shape
tim backlog merge shared/my-programme inc-004 --absorb inc-009,inc-012 --title "<new title>" --note "<why>" --write --json   # combine rows still to build: the host carries every criterion, the others become merged-into, and every wait on them, in any backlog of the programme, moves to the host
tim backlog unmerge shared/my-programme inc-009 --title "<host's title>" --note "<why>" --write --json   # take a merged-into row back out of its host, so it builds on its own with its own criteria
tim backlog move-criteria shared/my-programme inc-004 --to-new inc-044.json --criteria 2,3 --note "<why>" --write --json   # split a row: criteria 2 and 3 move to a new row straight after it, which waits on it; every row that waited on inc-004 waits on the new row too
tim backlog move-criteria shared/my-programme inc-004 --to inc-009 --criteria 5 --note "<why>" --unbuilt --write --json   # move a criterion to another row still to build; --unbuilt lets a landed row give what its build left unbuilt
tim backlog set shared/my-programme/themes/one inc-009 --external-depends-on shared/my-programme/themes/two:inc-304 --json   # replace the rows an increment waits for in other backlogs
tim backlog set shared/my-programme inc-004 --title "<new title>" --detail "<new detail>" --criterion 2="<new wording>" --json   # narrow a row still to build (todo or blocked): replace its title, its detail, and any criterion by number from 1; refused if the backlog would go out of shape
tim backlog set shared/my-programme inc-004 --add-criterion "<new criterion>" --add-criterion "<another>" --json   # add criteria after a row's last, in the order given; todo or blocked rows only; refused if the backlog would go out of shape
tim backlog notes shared/my-programme inc-004 --json                            # list a row's notes, numbered from 1
tim backlog notes shared/my-programme inc-004 --replace 3=note.txt --remove 6 --write --json
```

`move`, `add`, `move-criteria` and a `notes` edit are dry runs unless given `--write`.
`set` writes straight away.

`set --title`, `--detail` and `--criterion <number>=<text>` reword a row
still to build, for example when the build loop splits a row by page set
and each part needs narrower words. Repeat `--criterion` for more than one
criterion. `set` refuses them on a row that is not todo or blocked, a
criterion number past the row's last, a number given twice, and any change
that puts the backlog out of the shape `tim backlog check` holds it to. In a
ticket backlog, that includes a reworded criterion that no longer ends with
its provenance bracket.

`set --add-criterion <text>` adds one acceptance criterion after a row's
last. Repeat it to add more, in the order given; they go after any
`--criterion` rewording in the same call. It takes the same guards: a row
that is todo or blocked, text that is not empty, and a backlog that stays
in shape, so in a ticket backlog each added criterion needs its provenance
bracket.

`move-criteria` refuses a number out of range, a move that leaves the giving
row no criteria, a row that is not todo or blocked (except a landed giving
row under `--unbuilt`), and any move that puts the backlog out of the shape
`tim backlog check` holds it to. The row that takes the criteria gains the
giving row's repos and sources and waits on it. A new row also takes its
kind, theme, code areas and dependencies, unless its file gives its own.
Both rows take the note.

`from-ticket` reads a Jira ticket and writes, under
`workareas/shared/<key in lower case>-<slug>/`, `sources/ticket-<key>.md` (the
description, comments, linked Confluence pages, parent, linked tickets, subtasks
and a list of the attachments), `sources/ticket-<key>.json` (the ticket's branch,
and its last update time, which `--check` reads), `sources/attachments/` (the image and PDF
attachments) and a `sources.json` with the tests repo and one `ticket` source.
The slug is the first five words of the summary. The result gives the branch,
`fix/`, `feat/` or `chore/` by the ticket's type, and lists each blocker it sees:
a Done or Closed status, no acceptance criteria heading, or an open "is blocked
by" link. It finds the ticket's workarea from the key alone: the one folder under
`workareas/shared/` named for the key. A second run writes into that folder
whatever the summary now says, and keeps a `sources.json` already there. It
refuses a workarea whose backlog has a built row, and refuses more than one
matching folder until `--workarea` names one. `--check` changes no file.

`combine-candidates` lists, each pair once, the rows still to build whose
`touches` share a code area (the same path, or one inside the other, in one repo)
or where one waits only on the other, with the count of rows still to build and
the rows that have no `touches`. The distil workflow runs it after the combiner.

`set --attempt` records how far a failed attempt at an increment got, so the
build loop's next launch restores its work and re-enters the pipeline at that
stage instead of planning and implementing the row again. Recording a `--commit`
clears it: a landed row has no attempt in flight.

`split` takes a backlog with `themes` and writes one backlog per theme at
`workareas/<workarea>/themes/<theme id>/backlog.json`, plus
`workareas/<workarea>/themes/themes.json`. Each split backlog carries the
parent's envelope (its programme suffixed with the theme id), only the repos
its rows use, its `theme`, `branch` (default `feat/NO_JIRA-<programme>-<theme id>`;
`--branch-prefix` replaces the part before the theme id), `parent` (the parent
workarea, its landing wave and the themes it lands after) and `touches`, and
only its own rows. A `dependsOn` on another theme's row becomes an
`externalDependsOn` on that theme's workarea; one on a row in no theme points
at the parent. `themes.json` lists each theme's id, title, workarea, branch,
wave, row count, `dependsOn` and `touches`, every cross-theme row dependency,
the rows in no theme, and the landing order as waves: themes in one wave have
no ordering need between them and build in parallel.

It is a dry run unless given `--write`. It checks the parent and every split
backlog first, and writes nothing if any fails (exit 1). It writes only the
files that change, so a second run changes nothing. On a re-split, a row whose
split copy the build loop has built or set aside (any status but `todo` or
`blocked`) is kept as it is; a `todo` or `blocked` row is refreshed from the
parent, keeping the ticket, branch, commit, pull requests, notes and open
questions written on the split copy. It refuses, writing nothing, when the
parent now puts a built row in another theme or in none.

A programme is registered in `tools/backlog/registry.json` — including
`fixture-requirements`, the tracked fixture this file's own tests re-ingest on
every run. `tim backlog registry list` reports what it holds.

`tim backlog ingest`, `state set`, `state note` and `rule` (requirements-v2
only) all go through the same write-safety core: `--op-id` makes a call
idempotent (a replay returns the first result and writes nothing), and
`--expect-sha` refuses a write whose target changed underneath it. Both exit
3 (`LOST_UPDATE`) on a stale `--expect-sha` and 4 (`LOCKED`) when another
process holds the write lock after every retry.

`tim backlog standards` lists what a task must read before it changes a file
or a repo, resolved from the working tree at the time you run it:

```bash
tim backlog standards --files plants-frontend:src/server/app/sets/high-risk-plants/journeys/linear/features/origin/controller.js --json
tim backlog standards --repo-level trade-imports-animals-frontend --json
tim backlog standards --lint      # every rule and routing path in the workspace resolves
```

Each entry lists the matching `.claude/rules` files, the code-style or review
routing's `bestPractice` files, `repoDocs`, the `CLAUDE.md` chain with its `@`
imports, and the memory index, each with its blob sha. `repoDocs` are the
repo's own docs, as `~/` paths, and only files that exist:

1. the file's topics' `repoRelativeBestPractice` from the code-style routing
   (for example `src/server/app/docs/validation.md` for a controller)
2. `src/server/app/docs/` `architecture.md`, `features.md`, `flow-and-gates.md`,
   `journey-flow-and-gates.md` and every `add-a-*.md` recipe
3. `src/server/app/sets/<set>/docs/` `README.md`, the same named docs and its
   recipes, for the set that holds the file, or for every set when the file is
   in none or the entry is for the whole repo

A file's rules come from the `.claude/rules` folders on its own folder's
ancestor chain only, never a whole-workspace scan, so stale copies under
`workareas/` or `.claude/worktrees/` never apply. A symlinked `.claude` (such
as `docs/.claude`) is skipped, so the root rules are not counted twice.
`--lint` walks every `.claude/rules` folder, skipping `node_modules`, `.git`,
`workareas`, `.claude/worktrees` and dot-folders other than `.claude`.

A rule points at the docs it needs in the list items of its body:

1. A list item is a line starting `- ` plus its indented continuation lines.
   Paragraph text and fenced code are never read for pointers.
2. The backticked token after `Topic dir:` is the rule's base folder, and must
   end with `/`.
3. Every other backticked token that ends in `.md`, after one level of brace
   expansion (`a/{b,c}.md`), is a pointer.
4. A pointer or Topic dir starting `~/git/defra/trade-imports-workspace/` is
   workspace-relative. Any other pointer resolves against the Topic dir, or the
   rule's own scope root when it has none.
5. The resolved paths, without repeats and in the order they appear, are the
   rule's `pointsTo`.

A repo key can be the full key (`workspace`, a folder under `repos/`, or a
programme's backlog key with `--programme`) or a short form that names one
repo: `plants-frontend`, `plantsFrontend` and `trade-imports-plants-frontend`
all name `repos/trade-imports-plants-frontend`. An unknown or ambiguous key
exits 2 and names the keys you can use. A `--files` path need not exist yet,
so a plan can name a file it will create, but it must be relative and stay
inside the repo.

### `tim distil` — the DISTIL files in one workarea

The deterministic steps of the requirements-pipeline skill's DISTIL phase, run
by the distil workflow's agents instead of hand-written `jq`. The workflow is
`.claude/skills/requirements-pipeline/workflow/distil.js`; its README lists
which stage runs which command. Each command
takes a workarea under `workareas/`, reads its `sources.json` and `distil/`
files, and checks them against the schemas beside `backlog.schema.json` in
`.claude/skills/requirements-pipeline/references/` (`sources`, `partition`,
`extract`, `verify`, `areas`, `reconcile-part`, `requirements`, `conflicts`
and `challenge`), read from the workspace at runtime.

Every source is extracted in parts: a characterise agent writes
`distil/extract/<slug>.partition.json`, one agent per part writes
`distil/extract/<slug>.part<N>.json`, and `merge-extract` joins them into
`distil/extract/<slug>.json`. Reconcile is cut into areas the same way: an
area-plan agent writes `distil/areas.json`, `areas --write` gives each area
its working set, one agent per area writes
`distil/areas/<area id>/reconciled.json`, and `merge-reconcile` joins them
into `distil/requirements.json` and `distil/conflicts.json`. Each question
conflict is then challenged, one verdict per file in `distil/challenge/`.

```bash
tim distil status shared/my-programme --json        # every source's state and what it needs next: the work list
tim distil check shared/my-programme --source repo:tests --stage partition --clear-parts --json   # the partition, then remove old extract parts
tim distil check shared/my-programme --source repo:tests --stage extract --part 2 --json           # one extract part file, against the partition
tim distil merge-extract shared/my-programme --source repo:tests --json   # join the extract parts into the extract and stamp its scope hash
tim distil check shared/my-programme --source repo:tests --stage extract --chunk 60 --json   # the extract, its parts and verify ranges
tim distil check shared/my-programme --stage sources --json                                 # only sources.json: its shape, and each source's kind and scope, before any extract exists
tim distil check shared/my-programme --stage all --json                                     # every source, both stages
tim distil check shared/my-programme --source repo:tests --stage extract --clear-parts --json   # and, once it passes, remove old verify parts
tim distil reset shared/my-programme --source repo:tests --json          # move a source's extract and verify files aside, so it is extracted again
tim distil reset shared/my-programme --all --json                        # every source
tim distil reset shared/my-programme --stage reconcile --json            # keep every extract; move requirements, conflicts, areas, verdicts, backlog and report aside
tim distil stamp shared/my-programme --source repo:tests --json          # record the source's scope hash in its extract
tim distil merge-verify shared/my-programme --source repo:tests --json   # join verify parts into one file with the extract's hash, then remove them
tim distil adopt shared/my-programme --source repo:tests --json          # take on a source distilled by hand: record both hashes
tim distil working-set shared/my-programme --write --json   # held plus missed claims, to distil/working-set.json
tim distil areas shared/my-programme --json                 # check distil/areas.json: every claim in an area, every existing id in one
tim distil areas shared/my-programme --write --json         # each area's working set, and clear the last reconcile's area files and verdicts
tim distil areas shared/my-programme --area origin --json   # one area's reconciled requirements, and those still to build
tim distil areas shared/my-programme --requirements --json  # every area's, and the requirements no area holds
tim distil merge-reconcile shared/my-programme --area origin --json   # check one area's reconciled.json, writing nothing
tim distil merge-reconcile shared/my-programme --json       # join every area into requirements.json and conflicts.json
tim distil challenge shared/my-programme --json             # the question conflicts to challenge, and the verdicts written
tim distil challenge shared/my-programme --conflict c-002 --json   # check one verdict
tim distil challenge shared/my-programme --clear --json     # remove every verdict
tim distil coverage shared/my-programme --json      # requirements and conflicts against the working set, sources, verdicts, and the backlog
tim distil backlog-snapshot shared/my-programme --save before --json        # keep the row ids, the rows still to build, and the rows built or set aside
tim distil backlog-snapshot shared/my-programme --compare-to before --json  # rows removed, rows built or set aside that changed, rows added, and rows still to build that are now merged-into (with the row their notes name), since
tim distil trace shared/my-programme --source trace:ched-p --folder part2 --out actions.txt --json -- actions   # playwright trace, in a sub-folder of the source's .work folder
```

A source's state is `pending` (no extract), `extracted` (no verification),
`verified`, `stale` (its kind, locator or scope changed since it was
extracted, the extract records no scope hash, or its claims changed after they
were verified) or `invalid` (a file out of shape). `next` says what it needs:
`extract`, `verify` or nothing. A relaunch skips every verified source whose
scope hash and extract hash are unchanged. `reset` is how to extract one again
anyway: it moves the source's extract, partition, parts and verify files to
`distil/superseded/<time>/`, keeping them, and the source reads `pending`.

`check --stage partition` checks the partition alone: its parts numbered 1 to
n, no two sharing a prefix, no old claim id kept by two. `check --stage
extract` also checks every part file against `extract.schema.json` and its
prefix, that every part has its file and no file is outside the partition, no
claim id is in two parts, and that the extract is exactly its parts merged.
`--clear-parts` removes the part files the next stage writes: extract parts
after the partition stage, verify parts after any other.

`reset --stage reconcile` is how to reconcile from nothing after the
reconcile or consolidate method changes: it keeps every verified extract and
moves `requirements.json`, `conflicts.json`, the working sets, `areas.json` and
`distil/areas/`, `distil/challenge/`, the backlog snapshots, `backlog.json` and
`report.md` to `distil/superseded/<time>/reconcile/`. It refuses while a
backlog row has build work on it. A normal re-distil keeps every id and needs
no reset.

`areas` refuses a claim in no area, a slice whose source is not verified or
whose part or claim does not exist, a range that runs backwards, an area with
no claim, and an existing requirement or conflict in no area or two.
`merge-reconcile` refuses an area with no file, an id that is not the area's
(`req-<area>-NNN` new, or an existing id the area owns), an existing id left
out, a claim outside the area's working set, and a conflict nobody can find; it
numbers new ids on from the highest and writes `distil/areas/id-map.json`.
`coverage` refuses a verified source that backs no requirement or conflict
(its held claims were never weighed), a challenge verdict out of shape or not
applied, `blockedBy` on a requirement that is not adopted, and a todo row that
covers a blocked requirement. It reports each source's cited claims and every
blocked requirement.

`check`, `merge-extract`, `merge-verify`, `merge-reconcile`, `areas`,
`challenge --conflict`, `adopt` and `coverage` exit 1 (`LINT`) and name every
problem when anything is out of shape; `merge-extract`, `merge-verify`,
`merge-reconcile` and `adopt` then write nothing. With `--json`, `coverage`
also lists each problem in `errors[0].problems` with its scope, `reconcile` or
`backlog`, so the workflow routes it to the step that can fix it.

`trace` takes tim's options first, then `--`, then the `playwright trace`
subcommand. It runs in `distil/extract/<slug>.work/`, or with `--folder` in a
sub-folder of it, so a trace opened there belongs to that agent: part and
verify agents reading one source side by side never open over each other's
trace. Playwright cannot read a trace recorded by a newer version of itself,
so `open` reads the version the trace recorded and picks a Playwright at least
that new: tim's own (pinned to the newest the workspace repos use), else the
newest a cloned repo has installed. The folder records the choice, so every
later subcommand uses the same one. A trace newer than any of them is refused
with `MISSING_DEP` and the command that updates tim's.

### `tim docker` — run the workspace stack

```bash
tim docker up                        # start the stack from published Dockerhub images
tim docker up -b feat/EUDPA-123-x    # run each service's branch-tagged image where one exists
tim docker dev                       # build the repo-backed services from local source
tim docker up -e backend             # leave the backend out, to run it with tim start backend
tim docker up --with idm --with auth # the default profiles, and the IDM stub and auth service too
tim docker restart -d                # stop the stack, wipe its volumes, start it from source
tim docker bounce-backend            # rebuild and recreate the backend container only
tim docker service rebuild <svc...>  # dev stack: rebuild and recreate these services, wait until healthy
tim docker service restart <svc...>  # dev stack: restart these containers as they are, wait until healthy
tim docker logs [services...]        # follow service logs (Ctrl-C to stop)
tim docker owner                     # print the clone that owns the stack
tim docker down                      # stop the stack and wipe its volumes
```

`up`, `dev` and `restart` take the stack's start flags: `-b`,
`-e`, `--profile`, `--with`, `-d` and `--perf`. Run `tim docker up --help` for the full
list.

`tim start <service>` runs one service from source in the foreground:
`frontend`, `backend`, `admin`, `gateway`, `address-book`, `ins-backend`,
`plants-frontend` or `plants-backend`.

### `tim docker lease` — who holds the workspace stack

The workspace stack is one compose project per machine. A build run takes
one lease, held as its run id alone (such as `ibl-20261001T150000Z`), when
it starts; every stage and gate in the run passes that same `--holder`, so
each reuses the run's stack; the run gives the lease back when it ends. A
stack is never left up with nobody owning it.

```bash
tim docker lease acquire --holder "ibl-20261001T150000Z" --json  # start it, or reuse your own
tim docker lease acquire --holder "ibl-20261001T150000Z" --for-workarea shared/my-theme --e2e targeted  # only what that backlog needs
tim docker lease release --holder "ibl-20261001T150000Z" --json  # take down what you started
tim docker lease status --json                                                    # up or down, and who holds it
```

- `--domain <name>`, repeated, starts only the services those test domains
  need. `--for-workarea <path>` works them out instead, from the domains a
  backlog's unbuilt rows put in play, as `tim build stack-plan` reports them;
  give the run's `--e2e` with it, because under `targeted` the gate runs only
  the specs a row changed, so the specs a repo reaches through its service
  tags run on the pull request and their domains are left out. Add
  `--next-row` for the next buildable row alone, which is how a build run
  takes its lease: each row's gate then asks for the domains its own specs
  run in, and a stack missing one is started again for that row. The two are
  alternatives, not a pair. A backlog needing every domain, or no stack,
  starts the whole stack.

- `--result <file>` also writes the JSON result to that file, and
  `--detach` with it runs the acquire in its own background process and
  returns at once. A cold start from local source can run past the Bash
  tool's 10-minute limit, so a build run takes its lease this way and waits
  in slices with `tim build gate-wait <file>`. On a Mac the acquire stops the
  machine sleeping until it ends (`caffeinate -s -i`).

- `acquire` on a stack that is down records the lease, then starts it
  (`tim docker dev`; `--mode up` for the published images; `--mode perf` for
  the published images with both stubs on a latency profile) and records its
  container ids and, in dev mode, each locally built service's build and
  source fingerprints (what `tim build gate` compares on reuse). On a stack the same holder already leases it reuses it as it
  is, but only when that start finished and the containers are still the ones
  recorded. A start of the holder's own that died part-way (a timeout killing
  `acquire`, say) is taken down and started again; one still running is
  refused. A stack that has lost a container since it started, which is what
  an OOM kill leaves behind, is taken down and started again too: it runs fewer
  of the ids the lease recorded and none it did not, so it is still the
  holder's own stack.
- `acquire` on a stack leased to anyone else, up with no lease at all (one
  somebody started by hand with `tim docker dev`), or restarted by hand under
  a lease (a container id the lease never started), refuses with `STACK_HELD`,
  naming the holder, its mode, its branches and when it took the lease. It
  never reuses or takes down such a stack.
- `release` takes down the stack its holder started, then clears the lease,
  including one a container short.
  It refuses a lease somebody else holds (`NOT_HOLDER`) and never touches a
  stack nobody leases. A stack restarted by hand under the lease is left up and
  the lease cleared (`FOREIGN_STACK`). When `docker compose down` fails the lease is
  kept.
- A lease whose stack has gone, and whose start is not still running, is stale
  and the next `acquire` replaces it, under a lock (`stack-lease.json.lock`) so
  two processes never both take it over.
- While a lease is held, `tim docker up`, `dev`, `down`, `restart`,
  `bounce-backend` and `service` refuse with `STACK_HELD`, naming the holder. Add `--force`
  to go ahead anyway; the holder then refuses to reuse or take down what you
  start.
- Any clone of the workspace may own the one stack. The lease records the
  clone that took it (`workspace`). `acquire` and `release` refuse the same
  holder name from another clone: `acquire` with `STACK_HELD` while that
  stack is up or starting, `release` with `NOT_HOLDER`. Add `--force` to take
  or give back the lease anyway.
- `tim docker up`, `dev`, `down`, `restart`, `bounce-backend` and `service` read the
  clone each running container was started from (its
  `com.docker.compose.project.working_dir` label). When that is another clone
  they refuse with `STACK_OTHER_CLONE`, naming it. Add `--force` to go ahead
  anyway. `tim docker lease status --json` gives that clone as `workspace`.
- `tim docker owner` prints the clone that owns the stack: the clone its
  running containers were started from or, while it is still starting, the
  clone on its lease. It prints nothing on stdout when the stack is down.
  `--json` gives `{workspace, source, thisClone, ownedHere}`. Only the owner
  runs local E2E: the tests repo's docker-compose Playwright config, and
  `tim build gate`'s E2E phase, stop with "The stack belongs to <clone>"
  from any other clone. `ALLOW_FOREIGN_STACK=1` skips the Playwright check.

The lease is one file per machine, outside every repo: `TIM_STACK_LEASE`, or
`tim/stack-lease.json` under `XDG_STATE_HOME` (default `~/.local/state`).
`tim build gate` takes the same lease for its E2E phase.

### `tim docker perf` — the stack as a performance target

`tim docker perf` takes the stack lease in perf mode (`--mode perf` on
`tim docker lease acquire` does the same). It starts the published images
with `tim docker up --perf`, so both stubs answer at the latency profile in
`STUB_PROFILE` (default `sla`; the other value is `zero-delay`). The lease
records the profile, and `tim docker lease status` says
`perf mode, stubs on sla`. An unknown `STUB_PROFILE` exits 2 before anything
starts. A stack leased to a build, or up with no lease, is refused with
`STACK_HELD`. The holder defaults to `perf` followed by the clone's path,
such as `perf /path/to/your-clone`, and `tim docker
perf` prints the release command to run. The build gate never uses perf mode.

```bash
tim docker perf
STUB_PROFILE=zero-delay tim docker perf --json
tim docker lease release --holder "perf <this clone’s path>"
```

**Running the gate by hand.** `tim build gate --phase e2e` refuses a stack you
started with `tim docker dev`, because nobody leases it. Either run
`tim docker down` first and let the gate start and stop its own stack, or hold
a lease yourself for the whole session:

```bash
tim docker lease acquire --holder "sam manual"
tim build gate shared/my-programme --phase e2e --holder "sam manual"
tim docker lease release --holder "sam manual"
```

### `tim build` — the build loop's deterministic steps

The build loop's start, branch and gate steps, run the same way every time.
Each reads the repos a backlog builds from its envelope `repos` map.

```bash
tim build start shared/my-programme --base main --jira-project EUDPA --epic EUDPA-20628 \
  --in-dev-status "In Dev" --done-status Done --json  # derive, ticket, branch
tim build branch shared/my-programme feat/EUDPA-123-origin --json   # every backlog repo on one branch
tim build branch shared/my-programme --open --json          # the envelope's branch, opened in every repo and the workspace
tim build gate shared/my-programme --phase unit --json      # unit rungs only
tim build gate shared/my-programme --json                   # unit+FIT (repos at once), then k6 alone, then E2E
tim build gate shared/my-programme --serial --json          # one rung at a time: unit, then FIT, then E2E
tim build gate shared/my-programme --logs /tmp/gate --json  # logs somewhere other than <workarea>/logs/
tim build gate shared/my-programme --phase e2e --holder "ibl-20261001T150000Z" --json
tim build tune                                              # once per machine: time FIT and E2E at 2, 3, 4 workers, save config/machine.json
tim build workers --json                                    # this machine's worker counts, as the gate reads them
tim build push-workflows . --commit 4cd37b9c --json          # which workflows a push of that commit to main starts
```

How hard the gate drives the machine comes from the workspace's gitignored
`config/machine.json`, which `tim build tune` writes (see
[`machine-tuning.md`](../.claude/skills/requirements-pipeline/references/machine-tuning.md)).

`tim build start` starts one increment, in three steps. **Derive**: the
increment `--id` names, or the next buildable one (`--last <id>` stops before
the ticket when the next one is the id the previous attempt built, reporting
`repeat`). **Ticket**: reuse the key on the row, or an open ticket under `--epic` with this increment's exact summary (a create that timed out may have raised one), or raise a Task under
`--epic` with the row's title, detail, acceptance criteria and sources as its
wiki-markup description, and record the key on the row before anything else,
so a retry never raises a second. A status other than `--in-dev-status` is
moved there by an exact-name transition; one already at `--done-status` is
left alone with a warning. Then the ticket is moved onto `--board`, every time:
the workspace's board, `jiraBoard` in `repos.json`, when `--board` is left out.
Jira's agile API answers a partial rejection with 200 and an error body, so
only a 204 counts as moved.
**Branch**: the row's branch, or `<type>/<KEY>-<slug>` recorded on the row,
checked out in each of the increment's repos (a row naming none takes every repo, in `--repos` order when given) (fast-forwarded to what is
pushed), tracked from origin, or cut with `--no-track` from a freshly fetched
`origin/<base>`. A repo with uncommitted work stops it before any repo
changes. The result names `resumeAt` from the row's `commit` and `prs`. A
failure names its step (`failedStep`: `derive`, `ticket` or `branch`) and its
exact reason, and exits 1; nothing buildable is `id: null` and exits 0.

`tim build branch` checks the branch out in each repo where it exists
locally, and otherwise cuts it with `--no-track` from `origin/<branch>` if the
remote has it, else from the repo's default branch. It changes nothing if a
repo it would move has uncommitted work (exit 1, `DIRTY_TREE`, naming the
files). Running it again is a no-op.

`tim build branch --open` opens a ticket's branch. It takes the branch from
the backlog's envelope when none is given, adds the workspace repo after the
envelope's repos (unless the envelope maps it), and gives each repo with no
commits of its own on the branch, counted from its default branch, one empty
opening commit. The commit runs the repo's own git hooks and takes nothing
from the index. A hook that refuses it fails that repo with
`OPENING_COMMIT_FAILED`; the others still report. Each repo's result also
says whether origin has the branch and whether a push is still needed, read
with `git ls-remote origin`, or null with git's reason when origin cannot be
read. It never pushes and never calls GitHub. Like the rest of `tim build
branch` it has no dry run: it refuses before any change when a repo has
uncommitted work, and a second run is a no-op.

`tim build gate` runs the rungs in
`.claude/skills/requirements-pipeline/references/gates.json` for each backlog
repo, keyed by the repo's folder name (the workspace repo's is
`trade-imports-workspace`, wherever it is cloned): the unit rungs, the FIT rungs (each on the first free port at or above
the one gates.json plans for it, passed to its script as `PORT`; a rung that
moves records `{planned, used, heldBy}` in its `ports`, so two clones can run
the same FIT suite at once) and the E2E rungs against
the workspace stack built from local source (the path
`tim docker dev` takes), under a stack lease held as `--holder` (default:
this gate run). It runs in three layers, each starting only once the one
before has finished — passed or not. Layer one is every unit and FIT rung:
each repo's in the order gates.json lists them, while other repos run at the
same time. Layer two is every rung gates.json marks `exclusive` (the k6
performance suite), one at a time with nothing else running, so a
performance test never shares the machine. It goes before the Playwright
E2E so k6 measures a stack the E2E suite has not yet filled with data.
Layer three is the other E2E rungs, one after another. Taking the lease and
starting or refreshing the stack begins straight away, during layer one,
and is finished before layer two starts. Each FIT rung serves on its own port, clear
of the stack's, so FIT runs while the stack is up. `--serial` runs one rung at a time instead —
every unit rung, then every FIT rung, then E2E — to compare against.
Whichever way it runs, `rungs` comes back in plan order. One repo's rungs
never overlap, because its FIT rung builds the frontend into the folder its
unit rungs read. A red or flaky E2E rung leaves each stack container's log
beside its own, as `gate-stack-after-<repo>-<rung>-<container>.log`, written
before the stack goes.

On a Mac the gate stops the machine sleeping until it ends, with
`caffeinate -s -i` waiting on the gate's own process. A Mac nobody is using
falls asleep and then keeps waking for a few seconds of maintenance and
sleeping again. Each sleep freezes the Docker VM, the stack and Playwright
together, so pages that answer in a quarter of a second take several, and
the long cross-service E2E tests run out of time. Holding a sleep assertion
is the fix, not a longer timeout. If `caffeinate` cannot start, the gate says
so on stderr and carries on.

If the stack was down, the gate starts it, leases it and always releases it
afterwards. If this holder already leases it, the gate does not start it
again: it rebuilds only the services whose image inputs changed, restarts
only those whose bind-mounted `src/` changed (waiting until each is healthy),
and leaves the rest — see `docker/stack/AGENTS.md` for the fingerprints. A
stack leased to anyone else, or up with no lease, is refused and left alone:
`stack.held` names the holder (null
for no lease) and the reason. Each rung writes to `gate-<repo>-<rung>.log`;
nothing streams. A rung that cannot run fails with its reason.

The result is `{green, phase, serial, logs, durationMs, phases, layers,
rungs, stack}`: `durationMs` is the gate's own wall-clock time,
`phases.<unit|fit|e2e>.durationMs` each phase's (for E2E, the E2E rungs plus
any wait for the stack that ran on past layer one), and
`layers.local`, `layers.performance` and `layers.e2e` (each `{durationMs}`)
the time to the end of layer one, the exclusive rungs, and everything else
after layer one (other E2E rungs, any wait for the stack, taking it down). `stack.refresh` is null unless the stack was reused, then
`{ok, rebuilt, restarted, left, rebuildLog, restartLog, reason}`. The
command exits 1 unless every rung passed. gates.json refuses any rung that names a remote or
CDP script. The tests repo's E2E is one `e2e` rung that runs its whole suite; a
machine that times out under the full stack sets `PLAYWRIGHT_WORKERS` (e.g. 2
on a 16 GB machine) in its shell profile.

A rung whose `run` is `tim build duplication` or `tim build coverage` runs that
command in the rung's folder, in the unit phase. Every repo in gates.json has a
duplication rung; a repo whose suite writes a coverage report has a coverage
rung too, straight after the rung that writes it.

### `tim build duplication` — test code a branch copies

```bash
tim build duplication trade-imports-plants-frontend --json   # a folder under repos/, or a path
tim build duplication . --base origin/main                   # the default base
```

Finds blocks of 10 or more lines (and 50 or more tokens) copied between test
files: `*.test.js`, `*.fit.spec.js`, `*.spec.ts`, `*IT.java` and
`*Test.java`. It scans every test file in the repo with
[jscpd](https://www.npmjs.com/package/jscpd), a tim dependency, and keeps a
block only when one side is a test file changed since `--base` (committed or
not) and `--base` does not already have the copy. So a clone already on
`origin/main` never fails a branch. Set-up used by two tests belongs in the
shared test helper.

The result is `{base, minLines, minTokens, changedTestFiles, clones}`. Each
clone is `{lines, tokens, first, second}`, and `first` and `second` are
`{file, startLine, endLine}`. It exits 1 with `DUPLICATION_FOUND` when it
finds a clone, and 2 when `--base` does not exist.

### `tim build coverage` — how much of what a branch adds its tests cover

```bash
tim build coverage trade-imports-ins-frontend --json   # a folder under repos/, or a path
tim build coverage . --base origin/main --floor 90     # the defaults
```

Measures what a SonarCloud `new_coverage` condition measures, locally and
before the push rather than after it: every line and condition added since
`--base`, committed or not, that the repo's own coverage report knows about,
covered over coverable. It reads the report the suite has already written —
`coverage/lcov.info` for a Node project, `target/site/jacoco/jacoco.xml` beside
each `pom.xml` of a Java one, each found beside its own manifest so a
sub-project such as `tim/` is read in its own folder — and runs no test itself.

It applies the project's own Sonar properties, from
`sonar-project.properties` or a pom's `<sonar.*>` properties: a file must be
under `sonar.sources` where that is set, and out of `sonar.exclusions`,
`sonar.coverage.exclusions` and `sonar.test.inclusions`. Without them the
number counts files the gate never measures — a FIT helper, say — and reads
far below the gate's own. A changed file the report does not name at all, such
as a test, is left out either way.

The result is `{base, floor, reports, measuredAt, files, toCover, met, percent,
floorMet}`, and each file is `{file, lines, covered, conditions,
coveredConditions, uncovered}`. It exits 1 with `COVERAGE_UNDER_FLOOR` below
the floor, naming every uncovered line, and 2 when no report has been written
or `--base` does not exist.

`measuredAt` is when the report was written, and the text output says so: a
narrow test run (`npm test -- one.test.js`) overwrites the report with just
that run's files, so the number is the whole repo only when the whole suite
wrote it. In the gate the rung runs straight after the suite, so it is.

### `tim build push-workflows` — which workflows a pushed commit starts

```bash
tim build push-workflows . --commit 4cd37b9c --branch main --json
tim build push-workflows trade-imports-ins-tests --commit origin/main
```

Reads the repo's `.github/workflows` files as they are at the commit, and the
files the commit changes from its first parent. A workflow starts when it has a
push trigger whose `branches`, `branches-ignore` and `tags` filters let the
branch through, and whose `paths` or `paths-ignore` match at least one changed
file. `!` patterns count in order, as GitHub reads them. It reads local git
only, so fetch the commit first.

The result is `{commit, branch, changedFiles, workflows, starts}`. Each
workflow is `{file, name, starts, reason}`, where `name` is what GitHub calls
its runs (the workflow's `name`, else its path), and `starts` lists those
names. It always exits 0. The build loop's merge stage uses it to tell a merge
that starts no workflow, which has nothing to watch, from a run that has not
started yet.

### `tim build gate-wait` — wait for a gate run in the background

```bash
tim build gate-wait /tmp/gate-logs/gate-result.json --json
tim build gate-wait /tmp/gate-logs/gate-result.json --seconds 300
```

Waits for a gate started with `tim build gate --result <file>` to finish, then
prints its result and exits as the gate did: 0 when every rung passed, 1
otherwise. Each wait ends inside the Bash tool's 600-second limit, so you can
wait on a longer gate in slices. `--seconds` sets how long to wait before giving
up for now, at most 590 (default 540). It waits the same way on
`tim docker lease acquire --result <file> --detach`, and prints the acquire's
own result.

A gate or acquire still running when the wait ends prints `STILL_RUNNING` and exits 1:
run the same wait again. One whose process has stopped without writing a
result prints `DIED_WITHOUT_RESULT` and exits 1 at once: it did not finish, so run it
again.

### `tim build measure` — sample the machine while a command runs

```bash
tim build measure --label plants-fit-w4 --out /tmp/m --cwd repos/trade-imports-plants-frontend -- npm run test:fit:ci -- --workers=4
tim build measure --label backend-verify --out /tmp/m --cwd repos/trade-imports-ins-backend --json -- mvn -B verify
```

Runs one command, given after `--`, with its output in a log, and samples the
machine while it runs: load, free memory, memory in use and swap (macOS
`sysctl`, `memory_pressure` and `vm_stat`), the Docker containers' memory and
CPU, and how long a shell takes to start, which is how the terminal feels. A
reading this machine cannot take is left empty.

It writes `<label>.log`, every sample as `<label>.csv`, and a summary as
`<label>.json` with the peaks, the lowest free memory, the pages swapped out
and the test result lines, all to `--out`. `--cwd` is the folder to run the
command in (default `.`), and `--interval` how often to sample, in seconds
(default 5). It exits 1 when the command fails. Use it to tune the gate's
worker counts to a machine: see
`.claude/skills/requirements-pipeline/references/machine-tuning.md`.

### `tim build rigour` — propose a rigour preset for each increment

```bash
tim build rigour shared/my-programme
tim build rigour shared/my-programme --json
```

Proposes a rigour preset — `full`, `standard` or `fast` — for every increment
still to build, from the row alone: its repos and its kind. A row that sets its
own rigour keeps it. The reason beside each row says what the proposal keyed
on. It cannot read the code a row changes, which is what the row is really
worth, so the launch shows these proposals and the operator decides. Change
one with `tim backlog set <workarea> <id> --rigour <preset>`.

### `tim spec diff` — what commits changed in the Behaviour Spec

```bash
tim spec diff --commit 575f5f3c --json
tim spec diff --commit e310d0af --commit 72fb2eda
tim spec diff --range main...HEAD
```

Compares each commit with its first parent under `openspec/specs` and
`openspec/coverage`, scenario by scenario: `added`, `changed` (its name or
steps), `removed`, or `coverage` (only its `coverage.json` entry changed). Each
scenario carries its coverage after the commit. `--range base..head` compares
base with head, and `base...head` compares their merge base with head; each
range is reported under `result.ranges`. A commit or range git cannot find is
listed under `skipped`. `result.touched` is every scenario id the commits and
ranges added, changed or re-proved. The build loop uses it to tell a theme's own
unproven scenarios from older ones, and to write each row's spec-diff Jira
comment.

#### `--signed-off` — changes that need a person's decision

```bash
tim spec diff --signed-off --range origin/main...HEAD
tim spec diff --signed-off --repo trade-imports-plants-frontend --base origin/main --json
tim spec diff --signed-off --uncommitted --repo trade-imports-plants-frontend --repo trade-imports-ins-tests --base origin/main --json
```

With `--signed-off`, the report holds only changes to signed-off scenarios (a
scenario with a `**Signed off**: <date>` line). From `--commit` and `--range`
it reports a scenario that is:

| Change     | Why it counts                                    |
| ---------- | ------------------------------------------------ |
| `added`    | It is new and already marked signed off          |
| `changed`  | It was signed off, and its name or steps changed |
| `removed`  | It was signed off, and it is gone                |
| `unmarked` | Its Signed off mark was taken away               |

Marking an existing scenario signed off is a promotion, reviewed in its own
pull request, so it does not count.

`--uncommitted` makes the same comparison between HEAD and the workspace's
working tree under `openspec/`, new files included. The build loop uses it on
each row's spec sync before the row is committed.

`--repo <name> --base <ref>` reads the files changed in `repos/<name>` against
`<ref>`, committed and uncommitted. It reports `test-edited` or `test-deleted`
for each signed-off scenario in the workspace's `openspec/` whose test, linked
by `repo`, `file` and `test` in `coverage.json`, changed. A new file does not
count. Repeat `--repo` to check several repos against the same `--base` in one
report.

It compares the linked test's own block, at the merge base and now, and
ignores changes to other tests in the same file:

| Linked test                                         | Reported                                 |
| --------------------------------------------------- | ---------------------------------------- |
| Its block is the same, bar trailing spaces          | Nothing                                  |
| Its block changed                                   | `test-edited`                            |
| Its title is gone, renamed included, or its file is | `test-deleted`                           |
| It can't be found on its own                        | `test-edited` for any change to the file |

A block is a JavaScript or TypeScript `test`, `it` or `describe` call titled
with a plain string, or a Java test method by name or `@DisplayName`, with its
annotations. A test can't be found on its own when its link names no test, its
title names several tests, it wasn't in the file before the change, or the
file can't be read; `why` then says so. `test.titles` lists only the linked
tests that changed.

A change to shared set-up, such as a `beforeEach` or a helper, that alters a
linked test without touching its block is not reported.

The scenario's links come from the workspace's working tree, so a scenario
removed in the same change is caught by `--commit` or `--range`, not by
`--repo`.

With `--signed-off`, a `--range` whose base or head git cannot find, or that
is not a range, is an error rather than `skipped`, so a missing fetch never
reads as nothing changed.

`result.signedOff` lists each change with its scenario id, name, capability,
`change`, `why`, `foundIn` (the commit, range, or repo and base), the test file
and titles for a test change, and the scenario's name and steps `before` and
`after`. `result.ticketDraft` is a plain-English Jira ticket, `summary` and
`description`, saying which signed-off behaviour changes, from what to what, for
a person to approve or refuse. It is `null` when nothing is found.

| Exit code | Meaning                                                |
| --------- | ------------------------------------------------------ |
| 0         | No signed-off scenario changes                         |
| 3         | At least one signed-off scenario changes               |
| 2         | A usage error, or a range, repo or base it cannot find |

A missing `git` also exits 3. Read `ok` in the `--json` envelope to tell the
two apart.

### `tim spec lint` — check the Behaviour Spec's conventions and coverage links

```bash
tim spec lint --json
tim spec lint --specs --coverage
tim spec lint --capability live-animals/addresses
tim spec lint --root ../another-workspace-checkout
```

Checks `openspec/` in three groups, named for what each one reads:

| Group        | What it checks                                                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `--specs`    | `spec.md` conventions: stable ids, MUST not SHALL, a THEN in every scenario, cross-references that resolve                                      |
| `--coverage` | `coverage.json` on its own: its shape, both rollups, a note on every `none`, `areaCode`, `specFile`, no id used twice                           |
| `--binding`  | The joins: a `coverage.json` for every `spec.md`, the same ids in both, names copied exactly, each link's test title in its file under `repos/` |

Naming any group narrows the check to those groups. Naming none runs all three.
Whatever does not run is listed as not selected, so a narrow pass never reads
like a full one. `--capability <path>` checks one capability and everything
under it, and `--root <checkout>` checks another checkout instead of this one.
It exits non-zero on any finding.

### `tim spec gaps` — scenarios no test fully proves

```bash
tim spec gaps --json
tim spec gaps --none
tim spec gaps --capability live-animals/addresses
```

Lists every scenario the coverage matrix records as not `full` — `none` and
`partial` — riskiest first. `--none` and `--partial` narrow the list to that
coverage; name both, or neither, for every row that is not `full`. They work
like `tim spec lint`'s group flags. `--capability <path>` narrows it to one
capability and everything under it. The `spec-cover` skill works through this
list.

### `tim build awake` — hold a Mac awake while checks run

```bash
tim build awake workareas/shared/my-theme/logs/inc-003-ladder/awake.json --json
tim build awake workareas/shared/my-theme/logs/inc-003-ladder/awake.json --release --json
```

Stops a Mac sleeping (`caffeinate -s -i -t`) from now until you run it again
with `--release`, or for `--minutes` at most (default 240, at most 720), so a
hold that is never released still ends. The file records the hold; holding
again with the same file ends the earlier hold first. A release after the hold's
time is up leaves the process alone, since another process may have its id by
then. It does nothing on another platform. The build loop's ladder runs under
one, so the plan's own checks are held awake as `tim build gate`,
`tim docker lease acquire` and the pre-push check hold themselves. A ladder
that dies before its release step leaves the hold running until `--minutes`
is up.

### `tim build workspace-changes` — the workspace's own changes

```bash
tim build workspace-changes --json
```

Lists the files the workspace repo itself has changed since its last commit,
relative to its root: every tracked change outside `workareas/` and
`openspec/`, staged or not, deletions included, and every untracked file in a
folder the workspace's own gates.json rungs run in (`tim`) or under `docs/`,
`.claude/`, `config/` or `tools/`. The result is `{paths}`.

`tim build gate --with-workspace-changes` gates the same list: when it is not
empty, and the backlog envelope does not name the workspace, the gate adds the
workspace's rungs under the key `workspace`. The workspace added this way runs
its own rungs only. It does not count as a built repo for an e2e rung, so a
`scopeFrom: "gate"` rung still runs what the backlog repos' pull requests run.
A branch-lifecycle build passes the flag on every gate. Its main sync refuses
to start a row while this command lists anything, and its done stage commits
and pushes every path it lists with the row.

### `tim build preserved-stash` — the stash a failed row was saved as

```bash
tim build preserved-stash --name failed-inc-004-workspace --branch feat/EUDPA-900-x --json
```

Finds the workspace stash saved on `--branch` as `--name`: the one
`git stash list` entry whose subject is exactly `On <branch>: <name>`. A stash
whose name only starts with `--name`, or that was saved on another branch, does
not match. The result is `{subject, ref}`, with `ref` such as `stash@{3}`, or
null when no stash matches, and the command exits 0 either way. When more than
one stash matches it refuses with `REFUSED`, naming every ref, and exits 1.
A branch-lifecycle build's restore stage finds a failed row's spec and
workspace stashes with it, because row ids repeat across programmes.

`--repo <repo>` reads the stashes of a repo instead of the workspace's, as a
path or a folder under `repos/`.

```bash
tim build preserved-stash --name failed-inc-004 --branch feat/EUDPA-900-x --repo trade-imports-plants-frontend --relabel-earlier --json
```

`--relabel-earlier` frees the name for a new stash rather than finding one.
Every stash whose subject is exactly `On <branch>: <name>` is stored again as
`On <branch>: <name>-attempt-<n>`, oldest first, numbered on from the highest
attempt already there. The work is kept: a ref of its own,
`refs/tim/preserved-stash-relabelling`, holds each stash from before its old
entry is dropped until its new entry is stored. If a step fails, tim stops
with `UNKNOWN` and names that ref. The result is `{subject, ref: null,
relabelled}`, where `relabelled` lists each stash moved, as `{subject, sha}`.
A build's preserve stage runs it before each stash it saves, so the newest
attempt always holds the plain name and the restore finds exactly one.

### `tim build run-jobs` — whether every job of a run has passed

```bash
gh api repos/DEFRA/trade-imports-plants-frontend/actions/runs/123/jobs?filter=latest > jobs.json
tim build run-jobs trade-imports-plants-frontend --commit 4cd37b9c --workflow .github/workflows/publish.yml --jobs jobs.json --json
```

A run's own status can stay in progress after its jobs have finished. This
judges the jobs instead: each must be completed with success or skipped, and
each job the workflow file defines at the commit must have a job in the run.
A matrix job counts by its name and a suffix. A job that calls a reusable
workflow needs a job named `<its name> / …`, every job of that workflow when
it is in the same repo, or one skipped job of its own name. tim reads the
saved file and local git only: it never calls GitHub itself.

The result is `{workflow, commit, green, declared, missing, notPassed, jobs}`.
It always exits 0. The build loop's merge stage uses it for a base-branch run
still showing in progress after its watches.

### `tim build probe` — does a test witness a line

```bash
tim build probe trade-imports-plants-frontend src/server/app/origin/controller.js \
  --line 42 --test-file src/server/app/origin/controller.test.js --json
tim build probe . tim/src/build/gate.js --search "exitCode === 0" --replace "exitCode !== 0" \
  --json -- npm --prefix tim test -- src/build/gate.test.js
```

Blanks out one line of a production file (`--line`, counting from 1), or
replaces text that appears exactly once (`--search` with `--replace`). Then
it runs the test, writes the file back byte for byte, checks git shows no
change to it, and runs the test again. Give the test as `--test-file` or as a
command after `--`, with every option before the `--`. `--test-file` runs a
`*.test.js` through `npm test -- --no-coverage`, a `*.fit.spec.js` through
`test:fit:ci`, and a Java class through `mvn verify` with `-Dtest`,
`-Dit.test` and `-Djacoco.skip=true`: one class never meets the project's
coverage threshold, so the check would fail the run whatever the test did.

The result is `{file, inversion, redWhenInverted, greenAfterRestore, restored,
logs}`. `redWhenInverted` true means the test failed without the line, so it
witnesses it. False means it does not: the line is dead, or the test checks
something else. Use it as review evidence, not as a gate. `greenAfterRestore`
false means the test was failing before the probe. A run that takes longer
than `--timeout-seconds` (default 270) counts as failed. The probe refuses a
file with uncommitted changes (`DIRTY_TREE`), so commit first. It exits 1
only when it could not put the file back (`NOT_RESTORED`). Logs go to
`--logs`, or `workareas/build-probe/` in the workspace.

### `tim build runs archive|report` — what each run cost

Keeps the full transcripts of workflow runs and reports what each stage cost
and how long it took, so build-loop runs can be compared over time.

```bash
tim build runs archive wf_850da050-87a          # one run, by id or transcript folder path
tim build runs archive --all                    # every run Claude Code still holds for this workspace
tim build runs report wf_850da050-87a           # run → increment → stage → agent table
tim build runs report wf_850da050-87a --json    # the same, for mining
tim build runs report --all --session <id>      # one line per run, then each stage across them
tim build runs report --all --workflow all      # every workflow, not only increment-build-loop
```

`archive` copies a run's `journal.jsonl`, every agent's transcript and
`.meta.json`, the run's own record (`<session>/workflows/<runId>.json`: args,
`log()` lines, result, per-agent progress) and any subagents its agents
started, into `workareas/build-telemetry/runs/<runId>/`, and records the run in
`workareas/build-telemetry/index.json`. It only reads `~/.claude`. Running it
again copies only files that changed, so archiving a run while it is still
going, then again after it stops, is safe. A run with no record yet is indexed
as `unfinished`.

The archive lives under `workareas/` because git ignores it — transcripts hold
prompts, code and private context, and this repo is public — and outside
`~/.claude`, which deletes session folders after `cleanupPeriodDays` (30 days
unless set).

`report` reads only the archive. Tokens are summed once per model request from
each transcript: `input`, `output`, `cache write` and `cache read`, with
`total` the sum of all four, so cache reads dominate it. An agent's own
subagents count towards it. A stage's time is the span from its first agent's
start to its last one's end, so parallel reviewers are not double counted; the
JSON also carries `agentMs`, the sum. The increment and stage come from the
agent's label (`inc-004 review:frontend` → `inc-004`, `review`); agents with no
increment id sit under `(run)`.

### `tim jira create|update|attach|link|assign|epics` — the Jira write surface

`tim jira ticket`/`comments` and `epics` are read-only. `tim jira ticket`
gives the ticket's parent, labels, last update time, subtasks and links, each
link read from this ticket's side; `--rendered` adds the description as Jira
renders it to HTML (`renderedDescription` in `--json`). `create`, `update`,
`attach`, `link` and `assign` write to Jira, so they follow one rule: **dry
run by default, a real write needs an explicit `--confirm`** (or, for
`create`, a matching `--confirm <planId>`). Nothing in the `.claude/settings.json`
allowlist stops `tim jira *`, so this contract — not the allowlist — is what
keeps a skill from creating something nobody agreed to.

```bash
tim jira create --from ticket.json --json          # dry run: prints the plan (fields, attachments with sizes, warnings) and a planId
tim jira create --from ticket.json --confirm <planId> --json   # creates the issue, attaches every file, links every `relates`, writes ticket.created.json
tim jira update EUDPA-200 --summary "A clearer title"   # dry run: the fields that would change, and their new values
tim jira update EUDPA-200 --description-file description.txt --confirm  # writes only the fields that differ, then reads the ticket back to check
tim jira update EUDPA-200 --priority High --parent EUDPA-215 --add-label urgent --confirm  # --parent none takes the parent away; --labels a,b replaces the labels
tim jira attach EUDPA-200 diagram.svg notes.md     # dry run: what would be attached
tim jira attach EUDPA-200 diagram.svg --confirm    # attaches for real; --replace re-attaches over an existing filename instead of adding a duplicate
tim jira link EUDPA-200 relates EUDPA-100          # dry run
tim jira link EUDPA-200 relates EUDPA-100 --confirm  # creates the link, then GETs the ticket back to verify it landed
tim jira link EUDPA-200 --blocks EUDPA-300 --confirm # EUDPA-200 blocks EUDPA-300; reads the link back and reports the direction Jira stored
tim jira link EUDPA-300 --blocked-by EUDPA-200       # dry run of the same link, from the other side
tim jira detach EUDPA-333 --list                    # read-only: id, filename, size and created time of each attachment
tim jira detach EUDPA-333 diagram.svg               # dry run: the attachment that would be deleted
tim jira detach EUDPA-333 diagram.svg --all --confirm  # deletes every attachment with that filename; without --all a shared filename is refused
tim jira detach --id 479899 --confirm               # deletes one attachment by its id
tim jira unlink EUDPA-368 --list                    # read-only: id, type and other side of each issue link
tim jira unlink --id 426407 --confirm               # deletes one issue link by its id (dry run without --confirm)
tim jira assign EUDPA-200 me                        # dry run: resolves "me" to your account id and shows who has the ticket now
tim jira assign EUDPA-200 <accountId> --confirm      # assigns it, then reads the assignee back to check
tim jira move-to-board EUDPA-200                    # dry run: says whether the ticket is in the workspace board's backlog
tim jira move-to-board EUDPA-200 --confirm          # moves it onto the board, then reads the backlog again to check
tim jira comment EUDPA-200 --body "Fixed on main."  # dry run: shows the comment that would be added
tim jira comment EUDPA-200 --file comment.txt --confirm  # posts it, then reads the comments back to check
tim jira epics --project EUDPA --json              # read-only: open epics in a project, for a hand-off's default parent (no dry-run/confirm — nothing is written)
tim jira epics [--include-done]                    # read-only, with no --project or JIRA_PROJECT_KEY: the workspace board's epics as 'KEY — summary' lines, open only unless --include-done (the board decides what is done)
tim jira labels --board 13780 --json               # read-only: how often each label appears in the board's backlog, most used first (--board defaults to the workspace's)
tim jira search commodity MDM --open               # read-only: tickets in JIRA_PROJECT_KEY (or --project) whose text matches the words, newest change first; --open leaves out done tickets
tim jira search --jql "parent = EUDPA-125" --limit 100 --json  # read-only: sends the JQL as written (--limit defaults to 50, up to 500)
```

`tim jira create --from <path>` reads a `tim-ticket/1` manifest (project,
type, summary, `descriptionFile`, parent, labels, priority (Medium when
left out), attachments, relates) from the given JSON file, resolving `descriptionFile` and every
attachment path relative to the manifest's own directory. The dry run's
`planId` is a hash of the exact payload plus every attachment's own content
hash, so `--confirm <planId>` only succeeds when the plan it names is still
the plan on disk — edit the manifest after a dry run and the old `planId` is
refused, naming the mismatch, rather than silently creating something
different from what was shown. A manifest that already has a
`ticket.created.json` receipt beside it refuses to create again, naming the
key it already created. `create` and `attach` also exit `PARTIAL_FAILURE`
(not `ERROR`) when some but not all attachments fail, so the receipt still
gets written for what did succeed. `type` is one of `Story`, `Task`,
`Bug` or `Epic`. The description file's trailing newlines are dropped
before it is sent. Every ticket the workspace raises goes through this
surface; to take the new ticket yourself, follow it with
`tim jira assign <key> me --confirm`.

`tim jira link` takes exactly one link: `relates <key>`, `--blocks <key>` or
`--blocked-by <key>`. A positional `blocks` is refused, because the flags
make the direction explicit. Jira's `issueLink` field names mislead: the
blocker goes in `inwardIssue` and the blocked ticket in `outwardIssue`. The
client's `recordBlocker({ blocker, blocked })` owns that mapping. After the
write, the command reads the ticket's links back; if Jira stored the link the
other way round it fails with `UNKNOWN` and names the stored direction.
`--json` puts `{mode, key, target, type, requested, stored, verified}` in
`result`.

`tim jira assign` leaves a ticket already assigned to that account alone and
reports `unchanged`, even with `--confirm`. `--json` puts
`{mode, key, accountId, previousAssignee, assignee}` in `result` (`mode` is `dry-run`,
`assigned` or `unchanged`).

`tim jira move-to-board` takes a ticket out of a board's backlog and puts it
on the board. A raised ticket lands in the backlog, and no status or field
moves it, so the team does not see it until this runs. The EUDPA board is
13780 and has no sprints. Jira's backlog search trails a move by a second
or two, so the read-back waits a second before each of up to five reads.
A ticket not in the backlog is left alone and
reported `unchanged`, even with `--confirm`. `--json` puts
`{mode, key, board}` in `result` (`mode` is `dry-run`, `moved` or
`unchanged`).

Every command that takes `--board` (`move-to-board`, `epics`, `labels`,
`prereqs` and `tim build start`) defaults it to the workspace's board,
`jiraBoard` in `repos.json`: 13780, the EUDPA board. `--board` still wins.
`epics` lists that board only when no `--project` or `JIRA_PROJECT_KEY`
names a project.

`tim jira update` rewrites a ticket that already exists: `--summary` for the
title, and `--description` or `--description-file` (not both) for the
description, as Jira wiki markup. `--priority` takes Lowest, Low, Medium,
High or Highest. `--parent` takes the parent epic's key, or `none` to take
the parent away. `--labels a,b` replaces the ticket's labels; `--add-label`,
which can be repeated, adds to the labels it has and is not used with
`--labels`. Labels compare as a set, so a new order is not a change. It
reads the ticket first and sends only
the fields whose value differs, so a field already holding that value is
left out of the write and a re-run reports `unchanged` rather than stamping
the ticket's history with a no-op. After the write it reads the ticket back
and fails with `UNKNOWN`, naming the field, if Jira still shows the old
value. `--json` puts `{mode, key, fields, before, url, after}` in `result`
(`mode` is `dry-run`, `updated` or `unchanged`).

`tim jira comment` takes the text from `--body` or `--file`, not both, and
sends it as Jira wiki markup. A ticket that already has a comment with the
same text is left alone and reports `unchanged`, even with `--confirm`, so a
retry never posts a duplicate. `--json` puts `{mode, key, body, comment}` in
`result` (`mode` is `dry-run`, `commented` or `unchanged`).

### `tim jira transition` — move a ticket's status

Moving a ticket is the whole job of this command, so it is **not** a dry run:
it changes the ticket straight away.

```bash
tim jira transition EUDPA-200 "Done" --json   # moves the ticket to the status named exactly "Done", then reads it back to confirm
tim jira transition EUDPA-200 --list          # read-only: the transitions the ticket offers, each as `transition -> status`, with the resolutions each accepts
tim jira transition EUDPA-200 "Done" --resolution "Won't Do" --json   # moves the ticket and sets the resolution, then reads both back
```

- The name is matched exactly against the status each transition leads to.
  When no status matches, a transition with that name is used instead, and
  the output says which status the ticket ended in.
- `--resolution <name>` works only where the transition's screen has a
  resolution field that offers that name. Otherwise the command fails with
  `USAGE` before it moves anything, and names the resolutions it does offer.
- A ticket already in the status is left alone and reported as `unchanged`,
  so running it twice is safe.
- A status the ticket offers no transition to fails with `USAGE` (exit 2) and
  lists every transition it does offer.
- `--json` puts
  `{key, action, status, previousStatus, requested, transition, resolution}`
  in `result` (`action` is `moved`, `unchanged` or `listed`; `--list` gives
  `{key, action, status, transitions}`).

The increment build loop's done stage closes each ticket with
`tim jira transition <KEY> "<jiraDoneStatus>" --workspace <root> --json`.
`tim build start` moves a ticket to the working status through the same
client call (`moveToStatus` in `src/clients/jira-client.js`).

### GitHub: use the GitHub CLI

tim has no GitHub commands. Use `gh` directly. Every repo is a DEFRA repo.

| To                                   | Run                                                                                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find the PRs for a ticket            | `gh search prs EUDPA-X --owner DEFRA --json repository,number,title,url,state`                                                                                            |
| Read a PR or its diff                | `gh pr view <n> --repo DEFRA/<repo>`, `gh pr diff <n> --repo DEFRA/<repo>`                                                                                                |
| Open a PR, unless one is open        | `gh pr list --repo DEFRA/<repo> --head <branch> --state open`, then `gh pr create`                                                                                        |
| Edit or close a PR                   | `gh pr edit <n> --repo DEFRA/<repo>`, `gh pr close <n> --repo DEFRA/<repo> --comment …`                                                                                   |
| Check a PR's checks once             | `gh pr checks <n> --repo DEFRA/<repo>` (exit 0 pass, 1 fail, 8 pending)                                                                                                   |
| Wait for a PR's checks to finish     | `gh pr checks <n> --repo DEFRA/<repo> --watch` (exit 0 pass, 1 fail; it waits with no limit)                                                                              |
| Read a failed job's log              | `gh run view <runId> --repo DEFRA/<repo> --log-failed`, or `gh run view --job <jobId> --log-failed`                                                                       |
| Read a SonarCloud check's report     | `gh api repos/DEFRA/<repo>/check-runs/<id> --jq '.output'`                                                                                                                |
| Run a job again                      | `gh run rerun <runId> --repo DEFRA/<repo> [--failed]`, or `--job <jobId>`                                                                                                 |
| List, check or wait for Actions runs | `gh run list`, `gh run view <id>`, `gh run watch <id> --exit-status`                                                                                                      |
| Merge a green PR                     | Run `gh pr checks <n> --repo DEFRA/<repo>` and merge only when it exits 0: `gh pr merge <n> --repo DEFRA/<repo> --squash --match-head-commit <sha>` checks nothing itself |
| Check GitHub sign-in                 | `gh auth status`                                                                                                                                                          |

### `tim sonar gate` — why a SonarCloud gate failed

A SonarCloud gate failure has no GitHub job log. The scan step inside the
workflow passes, and SonarCloud posts its verdict afterwards as a check of its
own, so `gh run view --log-failed` shows nothing. This is how to read one.

```bash
tim sonar gate trade-imports-animals-frontend --pull-request 435 [--json]
tim sonar gate trade-imports-animals-frontend --branch main [--json]
tim sonar gate trade-imports-animals-frontend            # the main branch
```

- Each failed condition names its metric, the threshold and what the code
  measured: `[FAILED] new_coverage  90 required, 84.2 measured`.
- When a failed condition counts violations, the last line gives the
  `tim sonar issues` command that lists them with file and line. Coverage,
  duplication and hotspot conditions get no such line — no issue list explains
  them.
- It reports and exits 0 whatever the verdict. The pre-push hook and CI own the
  gating.
- `--json` puts `{project, pullRequest, branch, status, conditions, url}` in
  `result`, where `status` is `OK`, `ERROR` or `NONE` and each condition is
  `{metric, status, comparator, threshold, actual}`.
- A public project needs no token. `SONAR_TOKEN` is sent when set, so a
  private project works too.
- Giving both `--pull-request` and `--branch`, or a PR that is not a number,
  fails with `USAGE` before any request is sent.

### `tim sonar issues` — the issues a gate counted

List the open SonarCloud issues on a pull request, a branch or the main
branch. The project is the repo name, with or without the `DEFRA_` prefix.

```bash
tim sonar issues trade-imports-plants-frontend --pull-request 108 [--json]
tim sonar issues trade-imports-plants-frontend --branch main [--json]
```

- On a pull request, these are the new issues its quality gate counts. Each
  entry shows the severity, type, rule, file and line, the message and a link.
- `--json` puts `{project, pullRequest, branch, total, issues}` in `result`.
- A public project needs no token. `SONAR_TOKEN` is sent when set, so a
  private project works too.
- Giving both `--pull-request` and `--branch`, or a PR that is not a number,
  fails with `USAGE` before any request is sent.

### `tim sonar pending record|check` — SonarCloud findings after a push

Two Claude Code hooks that report the BLOCKER and CRITICAL issues SonarCloud
finds on a pushed pull request, the next time you interact after CI's scan
lands.

```bash
tim sonar pending record                          # PostToolUse on git push
tim sonar pending check --event UserPromptSubmit  # UserPromptSubmit
tim sonar pending check --event SessionStart      # SessionStart
```

- `record` writes `pending__<project>__<sha>` under `.sonar-checks/` in the
  workspace, holding the branch then the push time in epoch seconds, for each
  of `trade-imports-animals-frontend`, `-admin`, `-backend` and
  `trade-imports-dynamics-gateway` whose feature branch has its HEAD pushed.
  It skips main, master, a detached HEAD, unpushed commits and a commit
  already marked `seen__<project>__<sha>`.
- `check` looks once at SonarCloud for each pending check. When SonarCloud
  has analysed the commit on its pull request, it prints the issues as
  `{hookSpecificOutput: {hookEventName, additionalContext}}` and marks the
  commit seen. A check still not analysed after 45 minutes is dropped.
- `check` reads `SONAR_TOKEN` from the environment, else from an interactive
  zsh, and works without one for a public project. It needs no `sonar` CLI.
- Both always exit 0 and print nothing to stdout on any failure, so a hook
  never blocks a prompt or a push. Run them as hooks from the session's own
  clone, with `TIM_NO_AUTO_PULL=1`:

```bash
TIM_NO_AUTO_PULL=1 node "$CLAUDE_PROJECT_DIR/tim/src/cli.js" --workspace "$CLAUDE_PROJECT_DIR" sonar pending check --event SessionStart 2>/dev/null || true
```

### `tim sonar mcp-tidy` — remove stale sonar MCP containers

A `SessionStart` hook. The `sonar` CLI's MCP server runs in a docker
container that keeps running after its `sonar run mcp` process dies. For
each project key, `mcp-tidy` keeps as many of the newest containers as there
are live processes whose command line ends `sonar run mcp --project <key>`,
and force-removes the rest.

```bash
tim sonar mcp-tidy
```

- It prints `Removed N stale sonar MCP container(s).` when it removed any,
  and nothing otherwise.
- It only touches containers labelled
  `io.modelcontextprotocol.server.name=io.github.SonarSource/sonarqube-mcp-server`,
  and leaves one with no `SONARQUBE_PROJECT_KEY` alone.
- It always exits 0, and does nothing when docker is not running.

### `tim sonar push-check` — the pre-push build, test and Sonar check

Runs the check CI runs, on the repo you are in or the folder you name, and
waits for the SonarCloud quality gate.

```bash
tim sonar push-check [dir] [--json]
tim sonar push-check --pull-request 435 --base main     # analyse as that pull request
tim sonar push-check --hook < hook-input.json           # as the Claude Code PreToolUse hook
```

- A Java repo (`pom.xml`) runs `mvn -q clean verify sonar:sonar`, integration
  tests included, so Docker must be running for Testcontainers.
- A Node repo (`package.json`) runs `npm ci`, `npm run --if-present
format:check`, `npm run --if-present lint` and `npm test`, cheapest first,
  then `sonar-scanner`. Once all four pass and the tree is clean, it writes
  `HEAD` to `.cache/prepush-verified`, which a repo's own git `pre-push` hook
  can read to skip its run. Without `sonar-scanner` installed it skips.
- As the hook, on a Mac it stops the machine sleeping (`caffeinate -s -i -w`)
  until the check ends, so a build loop's push is held awake as its ladder is.
- Each command's output goes to `.cache/sonar-push-check.log`. A failing
  command shows only the log's last 60 lines.
- Untracked files the check creates are deleted afterwards, however it ends.
  Files that were there before it started are kept.
- It analyses the pull request SonarCloud lists for the current branch, else
  the branch. SonarCloud lists a pull request only once CI has analysed it,
  so the first push of a new pull request is checked on its branch.
  `--pull-request` and `--base` (given together) name the pull request
  instead. A detached `HEAD` with no pull request is skipped, because an
  analysis with no branch is recorded against main.
- Before the build, it fetches from `origin` the branch SonarCloud measures
  new code against: the pull request's base, else `main`. A local branch of
  that name is fast-forwarded to it. The scanner reads changed lines from
  your local branch before `origin`'s, so a stale local `main` would count
  every line since it as new code. When git cannot fast-forward it (it has
  commits `origin` does not), the check says so and carries on.
- It needs `SONAR_TOKEN` and skips, saying how to set it, without one.
- Exit codes: `0` when the check passed or was skipped, `2` when it blocks
  the push. Its text goes to stderr; `--json` puts `{outcome, exitCode,
project, pullRequest, branch}` in `result` on stdout. Without `--hook`, a
  usage error (a bad `--pull-request`, `--pull-request` without `--base`, a
  folder that does not exist) also exits `2`, tim's usage code, with the
  reason on stderr and no check run; `--json` tells the two apart by
  `ok: false` and the `USAGE` error code. With `--hook`, a usage error
  exits `0`.
- A build command that a signal ends (an out-of-memory kill, say) counts
  as a failure with exit `128 + the signal's number`, so it blocks the push
  and shows the log tail.
- When SonarCloud lists several pull requests for the branch, the one with
  the highest number is used. SonarCloud's list does not say which are open.
- `--hook` reads the PreToolUse JSON on stdin. It checks only a Bash call that
  runs `git push` (also `git -C <path> push` and other options before `push`),
  in the repo the call names with `-C`, `--git-dir=` or `--work-tree=`, else
  the call's `cwd`, narrowed to the top of its repo. It looks for the token
  in an interactive zsh when the environment has none, waiting however long
  that zsh takes to start, never updates the
  workspace, writes nothing on stdout and exits 0 on any error, so the hook
  cannot block by accident. A call that does not push exits 0 without
  loading the rest of tim. `--hook` takes no other arguments.

### Workspace safety for repos outside the branch-parity contract

Not every repo under `repos/` follows the workspace's cross-repo
branch-parity rule (`CLAUDE.md` rule 2) — `trade-imports-plants-prototype`
and `trade-imports-prototype` have no Docker stack image to keep in step
with. `repos.json` marks such a repo `"workspaceBranchSync": false`, and
`tim workspace reset|branch|update` skip it by default, printing one plain skip line and listing it under
`skipped` in `--json`:

```bash
tim workspace update                                           # skips every workspaceBranchSync: false repo, updates the rest
tim workspace update --include trade-imports-plants-prototype  # names it explicitly, so it updates too
tim workspace install --repo trade-imports-plants-prototype    # installs just this repo, using its own pinned npm version if `packageManager` differs from the one running
```

`tim workspace setup` also gives such a repo its own fetch-only `upstream`
remote from `repos.json` (name, url, `push: "DISABLED"`) — idempotent, so
running setup again reports "already set up" rather than erroring.

### `tim prototype setup`

Onboards a Claude Code session at the workspace root for a designer working
on the plants prototype, in one idempotent command. The other `tim prototype`
commands below work on the design prototype
(`trade-imports-prototype`):

```bash
tim prototype setup          # add the CLAUDE.local.md designer note, the upstream remote, install, and check Jira and Confluence readiness
tim prototype setup --remove # take the designer note back out of CLAUDE.local.md, leaving everything else in the file untouched
```

It writes a marker-delimited block into a gitignored `CLAUDE.local.md` at
the workspace root (running it again replaces the block with the same text
rather than duplicating it), reuses the `workspace setup`/`install` building
blocks scoped to just `trade-imports-plants-prototype`, and reports
Jira and Confluence auth readiness via the same probes `tim auth` uses — without
failing the command when Jira isn't configured yet. It never touches Jira
and never pushes.

### `tim prototype snapshot` — a real journey at a commit as a content journey

```bash
tim prototype snapshot <journey> [--at <commit>]
```

Writes the real journey at a commit into the design prototype as an ordinary content journey: one page file per real page, in flow order, with its words, fields, options, mandatory flags, error messages and next page, then one custom page file, with no next page, for each page the tests rendered outside the flow. `<journey>` is a set id in `app/config/real-frontends.json`. The set's `name` there is written as both the journey's `name` and its card title; the take refuses a set with no name, naming the set and the key, before it writes anything.

- The take first runs `tim capture` at the commit: the frontend's own test suite runs once, in a scratch copy of the commit where it installs the frontend, with tracing on. The registry gives each set the suite's script (`fitScript`), Playwright `projects` and `pagePath`; a set without them is refused. The traces are kept in `workareas/prototype-snapshots/traces/<journey>/<commit>/`. A finished capture of the commit there is read again rather than run again, so a take refused after its capture can be retried. It is read again only when its `manifest.json` records the same `fitScript` and `projects` the registry now gives the set, in any order. When they differ, or the manifest does not record them, the take removes that capture folder and runs the suite again, so traces from other tests never mix with the new ones. A failing suite still gives the traces it left, and the output says it failed.
- The page source is read from a separate scratch checkout of the commit, deleted afterwards. The read installs nothing and resolves packages from the clone's own `node_modules`. A page whose source needs a package the clone has not installed is refused by name, and nothing is written.
- A take of a frontend with hundreds of traces, such as live animals, needs a raised Node memory limit: set `NODE_OPTIONS=--max-old-space-size=16384`, or run `npm --prefix tim run tim --node-options=--max-old-space-size=16384 -- prototype snapshot <journey>`.
- `--at` takes any commit the clone or origin has. Without it, the tip of the journey's branch (`main` when the registry names none).
- The traces' submissions are joined to the pages. The last answer each question page was given goes in the journey's `preview.data`, as the engine stores it. When the traces took a page to more than one next page and each stored answer always led to the same one, the page gets one `next:` rule per answer, ahead of the flow order. A page whose walks split with no single answer deciding it keeps flow order. Each hub row's pages (from the page its link names to the next linked page, within one section) get a status key: the page's own answer or form key, or, for a page that stores nothing and a page a branch rule skips, a done key set by `set:` on the page's own entry and on the rule that skips it.
- `snapshots/<journey>/snapshot.json` records the source (its frontend, set, commit, branch and the UTC time of the take, `takenAt`), the capture (its commit, folder, whether the suite passed and the gaps), a page map with copy keys, requirement ids, whether each page was seen rendered, whether each page was laid out from the tests (`laidOutFromTrace`), each laid-out page's status cells (the keys a hub row or the participant's dashboard tag counts, the state the page showed and the word for each state the tests showed), the blob id of each file written and the real rules the engine cannot say ("real rule not modelled"). It also holds each page's error states: the distinct lists of messages the tests' error summaries showed, each message with its copy key (none when no copy error holds it) and a picture of the state under `snapshots/<journey>/pictures/` when a frame of its page fits. Each distinct list of messages on a page is kept once, the first seen in trace order. The picture is the last screencast frame of the load's own page after the load and before that page's next document load or page-changing action, else none. A seen message no copy error holds is listed as a real rule not modelled too. Each page the tests rendered also keeps one picture, the frame of its last load that shows no error summary, by the same frame rule, named in the page's record entry (`picture`); a page with no fitting frame keeps none and the take logs it, and the summary counts the pages with a picture. A page the traces reached is seen rendered. A page they never reached is a gap and "not seen rendered". The page cards on the tools page show each page's picture and its error-state pictures.
- A field whose name, label or options the template builds in code is recorded as "not read from source" and, when the tests never rendered it, its page is written as a custom page that shows what could be read.
- After the flow pages the journey also holds each page the tests rendered that `flow.js` does not list: a page the set names an address for (such as the hub) and a page served under the page path (such as the pickers' add and edit pages). Each is a custom page with no `next:` that lists its links, and each is recorded as seen rendered. A page with no feature folder of its own keeps its text other than answers as sample view data, and its answers follow the participant like any laid-out page's. The take logs each page it finds, and one line for a page with no feature folder.
- A page the tests rendered is laid out as the real page drew it: see [docs/repos/trade-imports-prototype.md](../docs/repos/trade-imports-prototype.md). Its answers become references to their questions, and its hub and dashboard statuses become status cells, so they follow the participant's own answers and show the sample until the first answer.
- The take also reads the frontend's stub reference data (address book, countries, origin countries, ports of entry, transporters, document types and the set's commodities) and its own stylesheet and images from the extracted tree, by running the prototype's `npm run data:read-snapshot`. It writes the data to `app/data/<journey>/` and the compiled stylesheet and images to `app/assets/<journey>/`, and the record holds each reference list's path, the stylesheet, the images and the blob id of every file. A laid-out page that shows a whole list becomes a loop over the journey's own data, a text equal to a laid-out picker's label on a check answers page becomes a reference to that answer, and a group that shows part of a list stays sample data. The take is refused, and writes nothing, when the reader stops: for a value with no label in the page copy, a file both the frontend and the set write, or a stylesheet that imports a package the prototype does not have.
- It refuses a journey the registry does not list and a journey that already exists in the prototype. No page is read-only: designers can change any page.
- The prototype's Take a snapshot page (`/tools/snapshot`) runs this command.

### `tim prototype words` — changed words as a copy patch

```bash
tim prototype words <journey> [--workarea <workarea>]
```

Compares each string on the journey's pages with the real copy at the commit
the journey's record names, read with git from the real frontend's clone. It
lists every changed string by its copy file and key, and writes the ones that
sit on one plain English copy leaf as a patch for the real frontend, with the
Welsh leaf marked `[Welsh needed]`.

- Strings on a copy function, text no copy key holds, new words and two new texts for one key are listed for an engineer, and no patch is written for them.
- A removed field and a view whose words changed are listed for a person.
- With `--workarea`, the list and patch are written into the workarea under `sources/words/<journey>/` and the list is named as a source. Without it, nothing is written and the list is printed.
- It refuses a journey with no record.

### `tim prototype copy` — a journey copied to its own address

```bash
tim prototype copy <journey> <name>
```

Copies a journey as it stands now to its own address, with its own record that
names the same source commit and the journey it was copied from. The copy's
pages, views, data and assets are the journey's, byte for byte, under the new
name. Use it to try a different version of a whole journey. A copy is never the
newest snapshot of its frontend. A copy starts with no move reports and no
real-changes report: the original's `moves/` and `real-changes/` folders stay
with the original, and the copy's move page lists only the copy's own moves.

It refuses a journey with no record, a name the design prototype already uses
and a name whose folders exist, and writes nothing when it refuses. The
prototype's tools page for a journey runs this command.

### `tim prototype move` — a journey moved onto a newer commit

```bash
tim prototype move <journey> [--to <commit>]
```

Moves a journey that has a record onto a newer commit of its real frontend,
keeping the designer's own words. `--to` defaults to the tip of the set's
branch.

It takes a fresh snapshot of the journey's set at the new commit, in memory,
and merges it page by page and string by string. The base is what tim wrote at
the recorded commit (read by blob id from the prototype's git), theirs is the
fresh snapshot, and mine is the journey as the designer left it:

- A page the designer did not change takes the new one.
- A page only the designer changed stays as they left it.
- Where both changed different strings of a page, engineering's strings are
  taken and the designer's kept. Where both changed one string, the
  designer's is kept and the move lists the clash with both versions, keep
  mine and take theirs.
- A page engineering removed that the designer changed is kept whole: its page
  file, its custom view and its `journey.yaml` entry. The move lists it as gone
  from the real journey.
- A page the designer added is kept and joins the new flow after the page it
  followed.
- Every other file the record lists (pictures, `app/data/<journey>/`,
  `app/assets/<journey>/` and `hooks.js`) is written from the new snapshot,
  and deleted when the new snapshot no longer has it. A file the record does
  not list is left alone.
- A copy's `journey.yaml` goes through the same rewrite the copy applied, so it
  keeps its own `id` and homepage variant. The copy reuses the capture of its
  set.

The record afterwards is the new snapshot's, so the next comparison reads it
as its base.

The journey and its record are written in one commit on the branch the
design prototype has checked out. The commit has two parents: the commit the
prototype was on, and a commit on no branch that holds the new snapshot, so git
keeps the text the next comparison needs. Undo it with
`git revert -m 1 HEAD`, or with a reset to `HEAD~1`. tim pushes nothing.

A move removes the journey's real-changes report
(`snapshots/<journey>/real-changes/`) in the move commit, and
`git revert -m 1 HEAD` puts it back. A move refuses changes that are not
committed in `snapshots/<journey>/`, so a real-changes report must be
committed before a move.

It refuses, before it writes anything, a journey with no record, a design
prototype that is not a git checkout or has staged changes, a journey whose
folders have changes that are not committed (it names the paths), a set that
the design prototype's real frontends file gives no `fitScript`, `projects` or
`pagePath`, which the capture of its test suite needs, a commit it cannot
find, and the commit the journey is already at.

A clash is any place where your version was kept over engineering's. The move
lists each one, grouped by page, with both versions. `--json` gives the same
list as `clashes`, each with its `pageId` (none for `journey.yaml`), its `path`,
its `kind` and both versions. There are three kinds:

- Both changed one string, a custom view or `journey.yaml`. Both versions are
  listed, each with its two choices. Keep mine needs nothing run, because your
  version is already in place. Take theirs is the exact `tim prototype
take-theirs` command to run.
- Engineering removed a field, an option or a page that you changed. It is
  listed as gone from the real journey, with your version, and no choices.
- You removed something that engineering changed. Your removal is kept and
  engineering's version is listed. Taking theirs offers the command, except for
  a whole page file you deleted: that is listed with no take theirs, because
  taking it would write the page file back without its place in the flow.

A page you added is kept as you wrote it and joins the new flow after the page
it followed. The move puts its entry directly after that page's entry. Where
your page followed a page that led to it, that page keeps leading to it with
no clash. Where your page led on to the page the followed page led to at the
recorded commit, it now leads on to the page the new flow gives that page. A
page you added after pages engineering removed stays after the new flow's
pages. The move lists each added page and the page it now follows as
`joinedPages`. This joins only where engineering changed `journey.yaml` too.
When it did not, your `journey.yaml` is kept byte for byte.

The move works the Not built yet list out again, in the same commit. An item
the new snapshot now has is Built: it leaves Not built yet and is listed under
Built, when the new snapshot still has its page. An item for a removed page is
Built once the new snapshot has removed that page too. An option on a field the
new snapshot now lists as new is not Built. Each clash is listed under Built
differently, with its page, its place, its kind and the requirement ids of its
page. A clash stays on Not built yet too, because the real service does not
have your words there. `--json` gives the list as `list`, with `file`, `items`,
`built` and `builtDifferently`. The move needs the commit the journey is
recorded at, in the clone or on origin, and refuses before it writes anything
when neither has it. A copy moves on its own: moving a copy, or the journey it
was copied from, leaves the other as it was.

The move keeps a report in the same commit, in
`snapshots/<journey>/moves/<id>/`. The id is the UTC day of the move, then the
short from and to commits, such as `2026-12-16-1a2b3c4-5d6e7f8`. The folder
holds `report.json` (what the prototype's move page reads), `report.md` (the
same report to read in git or on GitHub) and a copy of the old and the new
picture of each page the report holds, named `old-<picture>` and
`new-<picture>`. The report holds the journey, both commits, when it moved, the
page counts, the Not built yet counts, the clashes on `journey.yaml` and one
entry for each page whose outcome is not unchanged and each page you added that
the move joined. Each entry has its outcome, its clashes (each worded as the
move words it, with its take theirs command), the page it now follows and its
old and new picture. A page the tests did not render at a commit has no
picture on that side. The pictures are kept inside the report because the next
move overwrites the journey's own pictures. Undoing the move with `git revert
-m 1 HEAD` removes the report. Where a second move on one day has the same from
and to commits as an earlier one (A to B, B to A, A to B), the new report
replaces the folder at that id, and git keeps the earlier one. `--json` gives
the report as `report`, with its `id` and `folder`. The prototype shows each
report at `/tools/journeys/<journey>/move`, with the old, the new and your page
side by side. Your page there is drawn live, as it is now.

### `tim prototype take-theirs` — engineering's version of one clash

```bash
tim prototype take-theirs <journey> <place...> [--page <page>]
```

Takes engineering's version of one place a move listed as a clash, in place of
yours. The move prints the exact command, with each key quoted where a shell
needs it. `<place...>` is one word for each step of the clash's `path`, such as
`heading` or `fields arrivalDate label`. Leave `--page` out for a place in
`journey.yaml`, such as `pages origin next`.

It reads engineering's text of the file from the journey's record (the commit
the journey is at), reads the value at the place and writes your file with that
one value replaced, or put back where you removed it. Every other string stays
as you have it. A place of `view` takes engineering's whole view, and `page`
engineering's whole page file. It commits nothing: commit it yourself. Where
your value already is engineering's it writes nothing and says so.

It refuses, and writes nothing, a journey with no record, a page the record
has no page file for, a place where engineering has no value, a view
engineering has none of, and a page file you deleted. `--json` gives
`{journey, page, path, wrote}`.

### `tim prototype not-built-yet` — what the real service does not have yet

```bash
tim prototype not-built-yet <journey>
```

Writes `snapshots/<journey>/not-built-yet.json` beside the journey's record. It
compares the journey's pages and views with the files tim wrote when it took
or last moved the journey (read by blob id from the prototype's git) and with the real
frontend's copy at the recorded commit (fetched with git). The list holds:

- every new page, field and option
- every changed string
- every page or field removed, with a removed field marked for a person to check
- every view whose words changed

Each item carries the requirement ids of its real page. After a move the file
also holds `lastMove`: the commits the move went from and to, its Built items
and its Built differently entries. Running this command again keeps `lastMove`
while the record still names the commit that move went to, and drops it
otherwise. A copy of a journey has its own list against the same commit, and
its own moves. The prototype's tools page for a journey
shows the list and runs this command. `tim prototype handoff` carries the
differences and requirement ids of a recorded journey into each page's state in real-pages.json and the prototype's handoff state.

### `tim prototype real-changes` — what engineering changed since a snapshot

```bash
tim prototype real-changes <journey>
```

Works out what the real frontend changed between the journey's recorded
commit and the tip of its branch, and how far behind the journey is. It moves
nothing: the journey, its record and its list stay as they are.

It writes `snapshots/<journey>/real-changes/report.json`, a `report.md` that
says the same in words, and a picture of each changed page as it was at the
recorded commit and as it is at the tip. The report holds:

- when it was worked out, the branch, the recorded commit and the tip commit
- how many commits behind the tip the recorded commit is
- whether the order of the pages or their branching changed
- each page that was added, removed or changed, with its items and requirement ids
- how many pages did not change

A journey that is up to date has a report with no pages. Working it out again
replaces the earlier report. A move removes the report in its own commit, and
a copy starts with none. It refuses a journey with no record, a record with no
capture settings, a tip it cannot fetch and a recorded commit it cannot find,
and writes nothing when it refuses. The prototype shows the report at
`/tools/journeys/<journey>/real-changes`, and the journey's tools page says how
many commits behind it is.

### `tim deps dependabot` — Dependabot config from the coupled package sets

`config/dependency-sets.json` records the packages that must move together
and who moves them. Each repo's `.github/dependabot.yml` is generated from
it, never edited by hand.

```bash
tim deps dependabot trade-imports-animals-frontend                 # print the file the sets generate
tim deps dependabot trade-imports-animals-frontend --write         # write it into the repo
tim deps dependabot trade-imports-animals-frontend --check --json  # exit 1 if the file differs or is missing
tim deps dependabot tim --write                                    # write the workspace's own file
tim deps dependabot trade-imports-animals-backend --write          # a Java repo: Maven and GitHub Actions updates
```

The repo must be in scope for the sets or for Maven updates, and cloned
under `repos/`. A repo outside both scopes exits 2. `--write` and
`--check` together exit 2.

A repo in `maven.repos` (each repo in `repos.json` whose `stack` matches,
today every Java repo) gets a Maven update and a GitHub Actions update,
both set by `maven.dependabot`:

- the Maven update looks in `/`, takes `openPullRequestsLimit` and
  `schedule`, and updates direct dependencies only
- a Maven group for each set of Maven members (`groupId:artifactId`
  patterns, with `*` as a wildcard in either part, such as
  `org.apache.httpcomponents.client5:*`), listed before
  the `patch-and-minor` catch-all and taking every update type, as an npm
  set's group does. A Maven set must have `"scope": "repo"`
- a Maven `ignore` entry for each member of a Maven set with a `line`,
  with `versions` from the next minor on (`[10.2,)` for line `10.1`), so
  Dependabot proposes only that line's releases
- a Maven `ignore` entry, with `versions`, for each Maven hold that lists
  the repo, with the same comment an npm hold gets
- an npm update, set as an npm repo's is, for each folder whose
  `package.json` names a package `maven.npmProjectsNaming` lists, such as
  the log check in `.github/scripts`. It comes after the Maven update,
  and lists every such folder
- a `patch-and-minor` group on both updates only when
  `groupPatchAndMinor` is true
- a `cooldown` of `defaults.cooldownDays` on both, the same as npm, so a
  broken Maven release is usually withdrawn before Dependabot proposes it
- no `versioning-strategy`: Dependabot does not support it for Maven

The npm sets and npm holds never reach a Maven repo's file, and the Maven
sets and Maven holds never reach an npm repo's file.

Every repo's file, npm or Maven, also gets Docker updates. tim reads the files
git tracks in the checkout, as they are on disk, for Dockerfiles (any file whose name holds `Dockerfile`) and
Compose files (`compose.yml`, `docker-compose.yml` or `<name>.compose.yml`,
and the `.yaml` forms), leaving out hidden folders, `node_modules` and
`target`. For `tim` it searches the workspace, leaving out `repos/` and
`workareas/` too. It reads the images each `FROM` line and each `image:`
line names, and leaves out `scratch`, an earlier build stage, and any image
whose name or tag a variable sets, such as `defradigital/node:${PARENT_VERSION}`.
An image a set lists in `images` or `runtime.images` is the set's to move.

- a `docker` update for every folder holding a Dockerfile with an image no
  set moves, and a `docker-compose` update for every folder holding such a
  Compose file, as `directory` for one folder or `directories` for several
- a group for each image written in more than one file of one update,
  named after the image without its registry (`mssql-server` for
  `mcr.microsoft.com/mssql/server`), so one pull request moves it
  everywhere
- when one image is written in both a Dockerfile and a Compose file, both
  updates join the `docker-images` multi-ecosystem group, which holds the
  schedule, so one pull request moves every image in the repo
- an `ignore` entry, taking every version update type, for each image a
  set moves that sits in a folder Dependabot reads, with the set's reason
- a `cooldown` of `defaults.cooldownDays`, and the schedule and pull
  request limit from `docker.dependabot`

A folder whose images a set moves or a variable sets gets no Docker update.

`tim` is the name the sets give this folder, so a set or hold that lists
`tim` applies here. tim is not its own GitHub repo, so `tim deps dependabot
tim` writes the workspace's `.github/dependabot.yml`: its npm update looks
in `/tim`, and its GitHub Actions update looks in the workspace's workflows
and in each composite action under `.github/actions/`. tim's own tests
check that file against the sets, so tim CI fails when a change to the sets
is not regenerated.

The generated file has:

- an npm group, with its reason as a comment, for each set with
  `"scope": "repo"` that the folder's `package.json` declares a member of.
  A package only its `package-lock.json` installs does not count, because
  a version update never moves one. A member
  holding `*`, such as `@vitest/*`, matches as a pattern. The groups come
  before the `patch-and-minor` catch-all, because Dependabot puts a
  dependency in the first group it matches. A set's group takes every
  update type, so a major arrives as one PR for the whole set. A repo that
  uses no such set gets no set groups and no comment about their order
- an npm `ignore` entry for every member of each set with
  `"scope": "cross-repo"`, because the nightly job moves those in every repo
  at once on one branch name. Each entry lists every version update type
  (`version-update:semver-major`, `-minor` and `-patch`) under
  `update-types`. That blocks every version update but leaves security
  updates on: an ignore entry with no `update-types` blocks security updates
  too. A security pull request for a set member lands in one repo only, so
  the nightly digest lists the open alert for a person rather than merging
  it alone
- an npm `ignore` entry, with `versions`, for each hold that lists the repo,
  beside any other ignore for the same package, so Dependabot stops
  proposing the versions the hold covers. A repo the hold does not list is
  unchanged. A hold's entry has no `update-types`, so it blocks security
  updates inside its range as well
- `cooldown.default-days` from `defaults.cooldownDays`, on npm and GitHub
  Actions
- the schedule, pull request limit and versioning strategy from
  `defaults.dependabot`, direct dependencies only, and the GitHub Actions
  update with its own `patch-and-minor` group

Each set's `reason` is written as a comment above its group or ignore
entries. Each hold's date, reason, failing test, what would clear it and
link are written as a comment above its ignore entry. `--check` fails for a
repo whose file lacks a hold that lists it, or still has one that was lifted.

#### The shape of `config/dependency-sets.json`

| Field                                         | What it holds                                                                                                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defaults.cooldownDays`                       | Days Dependabot waits after a release before proposing it. Keep it equal to `min-release-age` in each repo's `.npmrc`, or Dependabot proposes releases `npm ci` then refuses                          |
| `defaults.flagAfterDays`                      | Days a release may stay installable, and not taken, before `tim deps drift` lists it as worth flagging. 3 when left out                                                                               |
| `defaults.majorPolicy`                        | The policy every major follows, whatever its set says                                                                                                                                                 |
| `defaults.repos`                              | The repos in scope: each repo in `repos.json` whose flag named by `fromReposJson` is true, plus `include`, less `exclude`                                                                             |
| `defaults.dependabot`                         | `schedule` (`interval`, `time`, `timezone`), `openPullRequestsLimit` and `versioningStrategy` for the npm update                                                                                      |
| `maven.repos`                                 | The repos whose file updates Maven: each repo in `repos.json` whose `stack` is `stack`, plus `include`, less `exclude`                                                                                |
| `maven.dependabot`                            | `schedule`, `openPullRequestsLimit` and `groupPatchAndMinor` for the Maven and GitHub Actions updates of those repos. Their cooldown is `defaults.cooldownDays`                                       |
| `maven.npmProjectsNaming`                     | Optional. Exact npm package names. Each folder of a Maven repo whose `package.json` declares one gets an npm update. None when left out                                                               |
| `sets[].line`                                 | Optional, on a Maven set only. The `major.minor` line its members stay on, such as `10.1`: Dependabot ignores every release from the next minor on                                                    |
| `acceptedUnmovedPins`                         | Optional. Each pin no bot moves on purpose, which `tim deps check`'s `unmoved-pins` leaves out: `kind` (`maven-wrapper`, or `floating-image` with `image`, the image and tag), `movedBy` and `reason` |
| `docker.dependabot`                           | `schedule` and `openPullRequestsLimit` for every repo's `docker` and `docker-compose` updates. Their cooldown is `defaults.cooldownDays`                                                              |
| `actions.mainBranchAllowed`                   | Optional. The GitHub owner/name of each repo whose actions and reusable workflows may be used at `@main`. `tim deps check`'s `action-refs` refuses `@main` on any other                               |
| `sets[].images`                               | Optional. Docker images the set moves with its members, with no tag, such as `mcr.microsoft.com/playwright`. Dependabot ignores them                                                                  |
| `sets[].name`                                 | Lower-case words joined by `-`; the Dependabot group name for a repo set                                                                                                                              |
| `sets[].members`                              | npm package names, or Maven `groupId:artifactId` patterns, never both, with `*` as a wildcard. Empty for a set no package manager manages                                                             |
| `sets[].pins`                                 | Optional. What a set with no npm members pins instead, such as `.nvmrc` for `node`                                                                                                                    |
| `sets[].scope`                                | `repo`: Dependabot moves it in each repo as one group. `cross-repo`: the nightly job moves it in every repo on one branch name, and Dependabot ignores it                                             |
| `sets[].policy`                               | `ci-is-enough`: green CI is enough to merge. `changelog-driven`: every changelog item needs evidence it was applied, as well as green CI                                                              |
| `sets[].reason`                               | Why the members must move together, in a sentence or two                                                                                                                                              |
| `sets[].runtime`                              | Optional, on the `node` set only. What `tim deps node` reads the set by: the keys below                                                                                                               |
| `sets[].runtime.images`                       | The Docker Hub base images whose tags carry the Node version, such as `defradigital/node`. A target must be a tag every one of them has                                                               |
| `sets[].runtime.tagPattern`                   | A regular expression that captures a tag's image release as `(?<image>…)` and its Node version as `(?<node>…)`                                                                                        |
| `sets[].runtime.parkedMajorFlagAfterDays`     | Whole days a parked Node major move waits before the digest lists it under "Needs you". `tim deps node status` reports it in `policy`                                                                 |
| `sets[].runtime.majorPolicy`                  | The policy a move to another Node major follows, such as `changelog-driven`                                                                                                                           |
| `sets[].runtime.securityReleasesSkipCooldown` | `true`: a release nodejs.org marks as a security release is a target whatever its age                                                                                                                 |
| `sets[].runtime.repos`                        | The repos the Node set covers: every repo in `repos.json` whose `stack` is `stack`, plus `include`, less `exclude`. Independent of `defaults.repos`                                                   |
| `holds[].package`                             | The exact npm name, or Maven `groupId:artifactId`, of a package held at its current version. One hold per package                                                                                     |
| `holds[].versions`                            | The Dependabot version range held back: an npm range such as `4.14.x`, or a Maven range such as `[3.0.0,4.0.0)`, so a later release outside it is still proposed and tested                           |
| `holds[].repos`                               | The repos the hold covers. Each must be in scope: for the sets for an npm hold, for Maven updates for a Maven hold                                                                                    |
| `holds[].reason`                              | Why the package is held, in plain English                                                                                                                                                             |
| `holds[].failingTest`                         | The test or check the held versions break                                                                                                                                                             |
| `holds[].clashesWith`                         | Optional. A package whose newer release may clear the hold, such as `govuk-frontend`                                                                                                                  |
| `holds[].link`                                | Optional. A link to the evidence, such as the pull request                                                                                                                                            |
| `holds[].since`                               | The date the hold was added, as `YYYY-MM-DD`                                                                                                                                                          |
| `approvedChanges[].package`                   | The exact npm name, or Maven `groupId:artifactId`, of the package whose upgrade needs the change                                                                                                      |
| `approvedChanges[].versions`                  | The versions it covers: an npm range such as `13.x`, or a Maven range such as `[3.0.0,4.0.0)`                                                                                                         |
| `approvedChanges[].repos`                     | The repos it covers. Each must be in scope, as for a hold                                                                                                                                             |
| `approvedChanges[].change`                    | Exactly what change is approved, and nothing more                                                                                                                                                     |
| `approvedChanges[].inPlacePattern`            | A fixed string each repo holds once the change is in it, which `tim deps evidence count` finds                                                                                                        |
| `approvedChanges[].approvedBy`                | The person who approved it                                                                                                                                                                            |
| `approvedChanges[].approvedOn`                | The date they approved it, as `YYYY-MM-DD`                                                                                                                                                            |
| `approvedChanges[].reason`                    | Why the change is needed and approved                                                                                                                                                                 |
| `approvedChanges[].link`                      | Optional. A link to the evidence                                                                                                                                                                      |

`holds` is required; an empty list means nothing is held. After changing
the file, run `--write` for each repo whose Dependabot config is generated,
then `--check` to confirm. `approvedChanges` is optional and does not change
the Dependabot config.

### `tim deps approvals` — changes a person has approved in advance

```bash
tim deps approvals
tim deps approvals @ministryofjustice/frontend --to 13.0.0 --repo trade-imports-animals-frontend
tim deps approvals @ministryofjustice/frontend --to 13.0.0 --json
```

A nightly job may make only mechanical changes. A person can approve one
named change that is not mechanical, for one package's upgrade within a
version range, in named repos, by adding it to `approvedChanges` in
`config/dependency-sets.json`. The nightly job then makes exactly that
change, and no more, as if it were mechanical (see "A mechanical change" in
`.claude/rules/nightly.md`). Only a person adds or widens one: nothing in
tim writes the list.

`approvals` lists them. `[package]` keeps those for one package, `--to`
those whose range covers the exact version an upgrade moves to, and
`--repo` those that cover one repo. A `--to` that is not an exact version,
or an approved change that covers a repo out of scope, exits 2. `--json`
gives `{approvedChanges}`.

### `tim deps hold|holds|lift` — hold one package at its current version

```bash
tim deps hold @axe-core/playwright --versions 4.14.x \
  --repo trade-imports-animals-frontend \
  --reason "axe 4.14 flags govuk-frontend's enhanced file upload button" \
  --failing-test "FIT accessibility tests (label-content-name-mismatch)" \
  --clashes-with govuk-frontend \
  --link https://github.com/DEFRA/trade-imports-animals-frontend/pull/492
tim deps hold org.springdoc:springdoc-openapi-starter-webmvc-ui --versions '[3.0.0,4.0.0)' \
  --repo trade-imports-animals-backend \
  --reason "springdoc-openapi 3 needs Spring Boot 4" \
  --failing-test "E2E Tests" \
  --clashes-with org.springframework.boot:spring-boot-starter-parent
tim deps holds --json
tim deps lift @axe-core/playwright
```

A package named `groupId:artifactId` is a Maven hold. It takes a Maven
range: one interval, such as `[3.0.0,4.0.0)` or `[3.0.0,)`, or one
version, such as `[3.0.0]`. Quote it in the shell. It may cover only the
repos in `maven.repos`, and an npm hold only the repos in scope for the
sets.

When one package in a Dependabot group turns it red, the nightly job keeps
that package at its current version and records a hold, so the rest of the
group can merge and Dependabot stops proposing the held versions.

- `hold` adds the hold for a package to `config/dependency-sets.json`, or
  replaces the one it has, with today's date as `since`. A hold blocks
  security updates inside its range too, so Dependabot raises no security
  fix for a held version: the nightly digest lists open alerts on held
  packages. `--versions`,
  `--repo` (once for each repo), `--reason` and `--failing-test` are
  required. A repo out of scope, a wildcard package name, a version range
  its package manager cannot read or a link that is not a URL exits 2. It prints the `tim deps dependabot <repo> --write`
  command for every repo to regenerate: those the hold covers, and those a
  replaced hold covered. `--json` gives `{hold, replaced, regenerate}`.
- `holds` lists every hold with its versions, repos, date, reason and the
  package it clashes with. `--json` gives `{holds}`.
- `lift` removes the hold and prints the repos to regenerate. A package
  that is not held exits 2. `--json` gives `{lifted, regenerate}`.

`hold` and `lift` rewrite only `holds`, laid out as Prettier lays out JSON,
so the diff shows only the hold. `tim deps dependabot` refuses, in every
mode, a config whose hold covers a repo out of scope, so a misspelt repo
cannot leave a hold that affects nothing.

### `tim deps drift` — packages behind their latest release

```bash
tim deps drift
tim deps drift --json
tim deps drift --fetch --json
tim deps drift --repo trade-imports-animals-frontend --repo tim
```

Reads each repo's `package.json` at `origin/main` (`--ref` to change it)
and asks npm-check-updates which packages have a newer release. It changes
nothing: no checkout moves and no file is written. The nightly digest uses
it for npm drift and for the cross-repo sets that are waiting.

- `origin/main` is only as new as the last fetch. `--fetch` fetches origin
  in each repo first. A repo whose fetch fails is still read, from its local
  ref, and carries `fetched: false`; the text report says so on its line.

- Without `--repo`, it reads every repo in scope for the dependency sets.
  A repo out of scope exits 2.
- Each package carries its declared range (`current`), the proposed
  range, the jump (`major`, `minor` or `patch`, or none for a range such as
  a git URL), its set, whether a hold covers it in that repo, its `source`
  and `locked`. `source` is `dependency`, or `packageManager` for the npm
  version the `packageManager` field names (its `current` is that
  version). `locked` is the version `package-lock.json` at the ref
  installs, or null when the lockfile does not list it.
- Newer means newer than `locked`, or than the lowest version the range
  allows when there is no `locked`. A package whose locked version is
  already its newest release is left out, so a caret range the lockfile
  has moved on is not drift.
- Each package also says why it has not been taken yet, or that it is
  worth flagging: `target` (the newest release the reason is about),
  `section` (`notTakenYet` or `worthFlagging`), `cause`, `reason` (plain
  English, dates in GOV.UK style) and `installableOn` (the ISO date the
  first newer release clears, or cleared, the npm cooldown). It asks the
  npm registry when each release was published, once a package, and
  judges the cooldown as `tim deps versions --installable` does.

  | `cause`                                                | Section                                                                                             | When                                                                                                                                                                                                                                                                                                                                                     |
  | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `held`                                                 | `notTakenYet`                                                                                       | A hold covering the repo covers every newer release. The reason gives the range and what it clashes with                                                                                                                                                                                                                                                 |
  | `cooldown`                                             | `notTakenYet`                                                                                       | Every newer release that is not held is inside the `defaults.cooldownDays` cooldown. The reason gives the date the first becomes installable and the job that then takes it                                                                                                                                                                              |
  | `parked`                                               | `notTakenYet`                                                                                       | The changelog-driven job (`workareas/nightly/changelog-driven/state.json`, for its repos) or the cross-repo-sets job (`workareas/nightly/cross-repo-sets/state.json`, for every member of the set in every repo) has parked the release line (the major, or the minor of a 0.x) of an installable release. The reason gives the job, its date and reason |
  | `needs-a-person`                                       | `notTakenYet`                                                                                       | A new major, or 0.x minor, of a cross-repo set other than govuk-frontend. The cross-repo-sets job does not take one                                                                                                                                                                                                                                      |
  | `cross-repo-set` (`source: packageManager`)            | `notTakenYet`                                                                                       | The npm version `packageManager` names. The cross-repo-sets job moves it with the Node set, as `tim deps node status` gives it                                                                                                                                                                                                                           |
  | `ci-is-enough`, `changelog-driven` or `cross-repo-set` | `notTakenYet` until it has been installable for `defaults.flagAfterDays` days, then `worthFlagging` | The newest installable release, by the merge policy `tim deps policy` gives it, or its cross-repo set. The reason names the job that takes it                                                                                                                                                                                                            |
  | `unread`                                               | `worthFlagging`                                                                                     | The range names no version, or the npm registry cannot answer for the package                                                                                                                                                                                                                                                                            |

- `notTakenYet` and `worthFlagging` at the top level give one entry per
  package, release and reason, with `repos: [{repo, current}]`. tim has no
  GitHub commands, so it does not know about open pull requests: the
  nightly digest moves a release with one open to "Available, not taken
  yet". The nightly changelog-driven job skips rows with
  `source: packageManager`.
- `setsBehind` lists each cross-repo set with members that some repo has
  not moved to the latest release, with the repos behind.
- A repo with no checkout, or no `package.json` at the ref, is listed with
  `read: false`.
- `--json` gives `{ref, repos: [{repo, read, packages, counts}], setsBehind, notTakenYet, worthFlagging}`,
  with `fetched` on each repo under `--fetch`.

With `--maven`, it reads each Java service's `pom.xml` at the ref instead,
for every repo in `maven.repos` (`--repo` narrows it; a repo out of that
scope exits 2), and compares each versioned coordinate with its newest
stable release on Maven Central (`MAVEN_CENTRAL_URL` when set):

```bash
tim deps drift --maven --fetch --json
tim deps drift --maven --repo trade-imports-dynamics-gateway
```

- It reads the `<parent>`, each BOM imported in `<dependencyManagement>`,
  each dependency, annotation processor path and plugin with a
  `<version>`, resolving `${property}` versions from `<properties>`.
- Under a Spring Boot parent or BOM, a property that overrides a version
  Spring Boot manages, such as `testcontainers.version` or
  `httpcore5.version`, is reported against the coordinate it moves.
  Dependabot cannot see these.
- Each package gives `{package: 'groupId:artifactId', current, proposed,
jump, policy, held, source: {kind, property?, line}}`. `policy` is as
  `tim deps policy --repo` decides it, so `held` when a hold covering that
  repo covers the version. `kind` is `parent`, `bom`, `dependency`,
  `plugin` or `managed-override`; `line` is the `pom.xml` line that sets
  the version, the property's line when a property sets it.
- A coordinate Maven Central has no answer for, such as an internal one,
  is listed under `notChecked` with the reason.

### `tim deps versions` — every published version of a package

```bash
tim deps versions @axe-core/playwright
tim deps versions org.springdoc:springdoc-openapi-starter-webmvc-ui
tim deps versions org.springframework.boot:spring-boot-starter-parent --json
tim deps versions cssnano --installable
tim deps versions org.testcontainers:testcontainers-bom --installable --json
```

Lists every version a package has published, one a line, prereleases
included, in the order the registry gives them. The nightly hold re-check
uses it to find a release a hold has not been tried against.

- An npm package name reads the npm registry: `npm_config_registry` when
  set, else the public registry.
- A Maven `groupId:artifactId` reads its `maven-metadata.xml` on Maven
  Central: `MAVEN_CENTRAL_URL` when set, else
  `https://repo1.maven.org/maven2`.
- A name that is neither, such as a wildcard, exits 2 before any registry
  is asked.
- `--json` gives `{package, ecosystem, versions, published}`, with
  `ecosystem` `npm` or `maven` and `published` the ISO time each version
  was published. Maven times come from Maven Central search
  (`MAVEN_CENTRAL_SEARCH_URL` when set), else from when the version's POM
  was uploaded.
- `--installable` keeps only the stable versions published before the
  cooldown (`defaults.cooldownDays` in `config/dependency-sets.json`),
  so the ones the repos can install today. It writes the cut-off to
  stderr, and `--json` gives it as `installableBefore`.

### `tim deps source` — where a package's changelog lives

```bash
tim deps source cssnano
tim deps source org.springdoc:springdoc-openapi-starter-webmvc-ui --release 2.8.14 --json
```

Names the source repository of a package's release, so a job can read its
changelog. An npm package reads the version's `repository` from the
registry record. A Maven coordinate reads the POM's `<scm><url>`, else
its `<url>`, walking up to 5 parent POMs. Without `--release` it takes
the latest release (Maven: the newest stable). `--json` gives `{package,
version, repository, github, changelogFiles}`, where `github` is
`owner/name` when the repository is on GitHub, else null, and
`changelogFiles` lists the file names to look for. A release that is not
published exits 2.

### `tim deps node status|move` — the Node set and its DEFRA base image

```bash
tim deps node status
tim deps node status --fetch --json
tim deps node move --repo trade-imports-animals-frontend --to 3.2.13-node26.15.1 --npm 11.21.3
tim deps node move --repo tim --to 3.2.13-node26.15.1 --json
tim deps node move --repo trade-imports-ins-tests --npm 11.21.3
```

The `node` set is the one set with a `runtime` in
`config/dependency-sets.json`. Its pins are not npm dependencies, so
Dependabot moves none of them, and the nightly cross-repo-sets job moves
them with these two commands.

The set covers the repos `runtime.repos` picks: every repo on the `node`
stack, and tim. That is wider than `defaults.repos`, the scope of the
other sets, so a repo the npm upgrades leave out, such as either
prototype, still has its Node read.

`status` reads each repo the set covers at `--ref` (`origin/main` by
default; `--fetch` fetches first) and changes nothing:

- Pins: each Dockerfile `ARG PARENT_VERSION`, `.nvmrc`, `package.json`
  `engines.node`, `engines.npm` and `packageManager`, and each GitHub
  workflow `node-version` and `node-version-file`. `tim` is the workspace:
  `tim/package.json` and the workspace's own workflows.
- Pins tim does not move: a Dockerfile `ARG` whose name ends in
  `NODE_VERSION` or `_PARENT_VERSION`, and a `FROM` line on `node`,
  `defradigital/node` or `defradigital/node-development` with its tag
  written out. `unmanaged` lists each one in a reported repo, with its
  repo, file, line, kind, text and value. When there is any, `status`
  names each on stderr and exits 1. `move` moves the repo's other pins,
  leaves each such pin as it was, names it on stderr and lists it in `left`. Derive it from
  `ARG PARENT_VERSION`, or teach `tim deps node` to move it. Its Node
  version counts towards `consistent`.
- Each repo gives the Node it runs (`.nvmrc`, else the image tag's Node,
  else the `engines.node` floor), its image tag, its npm, whether its pins
  agree (`consistent`), and whether it is `behind` the target, by which
  `jump` (`major`, `minor`, `patch`, `image` or `npm`) and under which
  `policy`, and `to`: the `{tag, node, npm}` to move it to (null when it
  is up to date). A repo with no checkout, or no pin at the ref, is
  `read: false`. `upstream` is the repo it takes its pins from when it
  syncs, as `repos.json` names it, or null: such a repo moves when it
  next syncs, never by `move`.
- A repo on an older Node or image release than the target is behind it,
  and its `to` is the target. A repo on the target, or on a newer Node or
  image than it, is never moved down. It is behind only on `npm`: below
  the higher of the target's npm and the npm its own Node bundles. Its
  `to` then keeps its own Node, on its own tag (or, with no tag, the
  newest tag that carries its Node, and null when no base image does).
- `target` is the newest tag on the current line (the highest major any
  repo runs) that every base image has, whose Node release and image push
  are both older than `defaults.cooldownDays`. Its `npm` is the newest
  installable npm in the major the target Node bundles, never lower than a
  repo pins.
- `security` lists the releases on the current line that nodejs.org marks
  `security: true` and that are newer than the oldest Node a repo on the
  line runs. With `runtime.securityReleasesSkipCooldown`, the newest image
  of the first Node at or above the newest of them is a target whatever
  its age: `target.skipsCooldown` and `target.installable` are true, and
  `target.reason` says why. `security.waitingForImage` says when no base
  image carries it yet.
- A repo on a lower major moves to the current line under
  `runtime.majorPolicy`; its `changelogs` name every Node changelog after
  its major, up to the line. `olderLines` lists each lower major with a
  security release newer than a repo on it, with its `security` and the
  `target` on that major that carries the fix (null while no image does),
  chosen as for the current line.
- `major` is a newer even major that nodejs.org marks LTS and that has a
  base image, with the `changelogs` it crosses, odd majors included. It
  is never the target.
- `--repo` limits the repos reported. tim still reads every repo in scope,
  so the line and the target are the same as in the full report.
- `--json` gives `{ref, policy, line, target, security, olderLines, major,
repos, unmanaged}`. `policy` carries `runtime.parkedMajorFlagAfterDays`, the days a
  parked major move waits before the digest lists it under "Needs you".

`move` writes one repo's pins in its checkout as it is on disk and commits
nothing. It refuses a repo with an `upstream` in `repos.json`, a tag any
base image lacks, and a pin in a form it cannot move, naming the file and
line. `.nvmrc`, `engines.node`,
`ARG PARENT_VERSION` and each Markdown line naming the repo's current Node
version (CHANGELOG.md and Markdown in an `adr`, `adrs` or `analysis`
folder aside, since those record the past) move to the target; `packageManager` moves to
`--npm`, and `engines.npm` only when the npm major changes; a workflow
`node-version` moves only when it names another major or a full version.
Give `--to`, `--npm` or both. With `--npm` and no `--to`, the repo keeps
its Node and tag and only npm moves. Run `npm install` in the repo
afterwards for its lockfile.

Tags come from Docker Hub (`DOCKER_HUB_URL` when set, else
`https://hub.docker.com`), Node releases from `NODEJS_DIST_URL` when set,
else `https://nodejs.org/dist`, and npm releases from the npm registry.

### `tim deps check` — checks on one repo's dependency declarations

```bash
tim deps check trade-imports-animals-frontend
tim deps check trade-imports-animals-backend --only stack-images --json
tim deps check tim --only action-refs --ref origin/main
```

Runs these checks against one repo in `repos.json`, or `tim` for the
workspace, lists each finding with its file and line, and exits 1 when
there is any. It changes nothing.

| Check            | Fails on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overrides`      | An npm `overrides` entry in `package.json` that writes a version or an `npm:` alias, not a reference to a root dependency such as `"$joi"`. Dependabot never edits `overrides`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `set-ranges`     | A member of a `cross-repo` set that `package.json` declares in `dependencies`, `devDependencies` or `optionalDependencies` as anything but an exact version                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `action-refs`    | A `uses:` in `.github/workflows/*.yml` or `.github/actions/**/action.yml` that is neither a full commit SHA with a version comment (`@<SHA> # v1.2.3`) nor `@main` on a repo `actions.mainBranchAllowed` names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `stack-images`   | An image a test Dockerfile (`src/test/resources/containers/*.Dockerfile`, or any `*.Dockerfile` in a `test-helpers` folder or under a top-level `test` folder) names at a tag other than the one the Compose files under `docker/stack/` give the same image, compared tag for tag, and an image test code (Java or TypeScript under `src/test/`, a `*.test.js`, `*.test.mjs` or `*.test.ts` file, or JavaScript or TypeScript in a `test-helpers` folder or under a top-level `test` folder) writes as a string: passed to `DockerImageName.parse`, a static `parse` or a container constructor, or any quoted string outside a comment line that names an image the stack runs at a tag that is not a bare number. Only files git tracks are read |
| `unmoved-pins`   | A pin no bot moves: the Maven release in `.mvn/wrapper/maven-wrapper.properties`, a `package.json` in a folder the generated Dependabot config gives no npm update, and a Dockerfile or Compose image with no tag, no version number in its tag or a `latest` tag, unless a digest pins it. `acceptedUnmovedPins` lists the ones left out. For `tim`, the workspace's `repos/` and `workareas/` are left out                                                                                                                                                                                                                                                                                                                                        |
| `dockerfile-npm` | A Dockerfile `RUN npm install`, other than a global install, and, when the repo tracks `.npmrc`, a `RUN npm ci` in a stage that has not copied `.npmrc` yet. A stage built from an earlier stage keeps what that stage copied, and `COPY .` counts as copying `.npmrc`                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

`--only <check>` runs one check, and can be given again. `--ref <ref>`
reads the repo at a git ref; without it, the repo is read as it is on
disk. The workspace stack is always read as it is on disk. For `tim`,
the manifest is `tim/package.json` and the GitHub files are the
workspace's own. A local action and a `docker://` image are left out of
`action-refs`.

The Java integration tests name each container image in a Dockerfile of
its own under `src/test/resources/containers/`, holding one `FROM`
line, so Dependabot's `docker` ecosystem moves it and the tests read the
tag from it. The Node tests do the same in a `test-helpers` folder, such
as animals-frontend's `src/server/common/test-helpers/containers/`, and
`tim deps dependabot` gives that folder a `docker` update.
`stack-images` compares that tag with the stack's, and fails on an image
written as a string in test code instead.

`--json` gives `{repo, ref, checks, findings}`, each finding
`{check, file, line, text, message}`.

### `tim deps policy` — can an upgrade merge on green CI

```bash
tim deps policy vitest --from 4.1.0 --to 4.2.0
tim deps policy govuk-frontend --from 6.5.0 --to 6.6.0 --json
tim deps policy @axe-core/playwright --from 4.13.0 --to 4.14.0 --repo trade-imports-animals-frontend
```

Says whether moving a package from one version to another is
`ci-is-enough` (green CI is enough to merge), `changelog-driven`
(every changelog item needs clean evidence too) or `held` (do not move
to it), from `config/dependency-sets.json`, in this order:

1. A target in the `versions` range of a hold on the package is `held`.
   With `--repo`, only the holds covering that repo count; without it,
   every hold on the package does. tim compares a version with a Maven
   hold's range by its numbers only, so `3.0.0-M1` counts as `3.0.0`.
2. A prerelease target, or a minor of a 0.x version, is
   `changelog-driven`.
3. With `--repo`, a major of an npm package that no `package.json` in the
   repo names is `ci-is-enough` when every package that depends on it
   declares a range that accepts the target, and `changelog-driven` when
   one does not. tim reads those ranges from the repo's
   `package-lock.json` at `--ref` (default `origin/main`), such as a
   Dependabot pull request's branch.
4. Any other major takes `defaults.majorPolicy`, whatever the package's
   set says.
5. Anything else takes the policy of the set the package is in, or
   `ci-is-enough` when it is in none.

`--json` gives `{package, from, to, jump, set, scope, hold, policy,
reason, parents}`, where `hold` is the hold that applies, or null, and
`parents` lists each package that depends on a package no `package.json`
names, with the range it declares, or is null.

Versions may be semver, four-part Maven versions such as `5.9.0.7382`
(the fourth part is a patch), Maven qualifiers such as `.Final` or
`.RELEASE`, or a GitHub Action's `v4` or `v4.2`. A major or minor move of
a Spring Cloud release train (`org.springframework.cloud:*` from 2020 on,
such as `2025.0.3` to `2025.1.0`) is `changelog-driven`. `tim govuk apply
--unattended` and `tim npm packages set-policy` use the same rules for the
repo they work on: `tim govuk apply --unattended` refuses a held version,
and `tim npm upgrade --unattended` leaves a held package out of its run in
phase 1, printing a `Skipping` line for it. `--from` and `--to` are
required.

### `tim deps evidence count|check|render|add|recount` — changelog evidence

```bash
tim deps evidence count trade-imports-animals-frontend govuk-header__link--service-name
tim deps evidence count tim "from 'vitest'" --json
tim deps evidence check --file rows.json
tim deps evidence render --file rows.json --json
tim deps evidence add --file rows.json --repo trade-imports-dynamics-gateway --item "Rename spring.foo" --outcome applied --pattern spring.foo
tim deps evidence recount --file rows.json --repo trade-imports-dynamics-gateway
```

A `changelog-driven` upgrade records an evidence row for each changelog
item: `item`, `outcome` (`applied`, `not-applicable` or
`needs-a-person`), `reason`, and optionally `pattern`, `hitsBefore` and
`hitsAfter`. `tim govuk` and `tim npm packages` record rows with their
own `add-evidence` and `check-evidence`; these commands are the shared
rules underneath.

- `count` prints the number of lines of a repo's tracked files that
  contain a fixed string. Uncommitted edits to tracked files count;
  untracked files, binary files and every `package-lock.json` do not.
  The repo is a clone under `repos/`, or `tim` for the workspace's own
  `tim/` folder.
- `check` reads a JSON list of rows from `--file` and exits 0 when every
  row is clean and 1 when any row is not, or the file holds no rows. An
  `applied` row is clean when its pattern has 0 hits after the change. A
  `not-applicable` row is clean when it has a reason and its pattern, if
  any, has 0 hits after the change; a pattern not counted since the
  change is not clean. A `needs-a-person` row is never clean.
- `render` prints the rows as the pull request table (Changelog item,
  Outcome, Evidence) and a line saying whether every row is clean. A row
  that is not clean has its outcome in bold and its problem in the
  Evidence cell. It exits 0 either way; `--json` gives
  `{markdown, allClean, rowCount, notCleanCount}`.
- `add` records one row in the rows file `--file` (created when missing)
  for a repo with no run of its own, such as a Maven upgrade, counting
  the pattern in `--repo` now as `hitsBefore`. The outcome rules,
  `--accepted-by`, `--accepted-on` and `--reason` are those of `tim npm
packages add-evidence`. A row with the same item and pattern is
  replaced, keeping its `hitsBefore`.
- `recount` counts each row's pattern in `--repo` again as `hitsAfter`,
  writes the rows back and exits 0 when every row is clean, 1 when any
  is not.
- A file that is missing or not a valid list of rows exits 2.

### `tim nightly check|stopped|window|set-aside-run` — the nightly jobs' deterministic checks

The `/nightly-start` skill and every nightly job use these. What the jobs may
do is in `.claude/rules/nightly.md`.

```bash
tim nightly check --fetch --json   # is this session ready to run the jobs unattended
tim nightly stopped --json         # is the kill switch on
tim nightly window --json          # is the out-of-hours window open, and until when
tim nightly window --json --margin 80   # and are at least 80 minutes of it left
```

`check` passes when `SONAR_TOKEN` is set, `ANTHROPIC_API_KEY` is not,
`workareas/nightly/STOP` is absent, `config/nightly-jobs.json` is valid (its
`window` included) and the
workspace and every cloned repo are clean, and every repo in the Node set has a
checkout. Changes under the workspace's
`workareas/`, tracked or untracked, do not count. `--fetch` fetches origin in each
first. It lists every job with the `cronPrompt` to register, which starts
`[nightly:<name>]`. It exits 0 when ready and 3 when not. It checks nothing on
GitHub: run `gh auth status` for that.

`stopped` reports whether `workareas/nightly/STOP` exists, with the text inside
it as the reason. It exits 0 either way.

`window` reports whether the out-of-hours window is open. The window is set
once, in `config/nightly-jobs.json`:

```json
"window": { "start": "21:00", "end": "07:00", "weekends": true }
```

It opens each day at `start` and closes at `end`, the next morning when `end`
is earlier than `start`. With `weekends`, Friday's window stays open until
Monday at `end`. Times are local to the machine, as `TZ` or the system sets
them, so the window keeps to the wall clock across a clock change. Jobs ask
this command rather than reading a clock.

| Field         | Meaning                                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`        | Whether the window is open now                                                                                                                |
| `now`         | The time asked about, as local ISO with its offset, such as `2026-12-11T21:00:00+00:00`                                                       |
| `openedAt`    | When open, when this window opened (Friday's for the whole weekend). `null` when closed                                                       |
| `opensAt`     | When closed, when the window next opens. `null` when open                                                                                     |
| `closesAt`    | When open, when it closes. When closed, when the next window closes                                                                           |
| `minutesLeft` | Whole minutes until it closes. 0 when closed                                                                                                  |
| `margin`      | The `--margin` asked for, or `null`                                                                                                           |
| `hasMargin`   | With `--margin`, whether at least that many minutes are left (false when closed). `null` without it                                           |
| `digestDate`  | The morning a run's digest is dated for: the day an open window closes. When closed, today before midday, else the day the next window closes |
| `timeZone`    | The time zone it read the clock in                                                                                                            |
| `window`      | The window from the config                                                                                                                    |

`--at <time>` answers for a local date and time instead of now, such as
`2026-12-11T21:00`. It exits 0 whether the window is open or closed, 2 for an
`--at` or `--margin` it cannot read or a missing `config/nightly-jobs.json`,
and 1 when that file is not valid.

`set-aside-run` moves the state of the repos the changelog-driven job takes
out of a parked upgrade out of the way before they start again on the same
run id, so the parked run's evidence rows cannot keep the new evidence red:

```bash
tim nightly set-aside-run --run-id EUDPA-802-ministryofjustice-frontend-13.0.0 --parked-on 2026-12-15 --repo trade-imports-animals-frontend --repo trade-imports-ins-frontend --json
```

For each `--repo`, each of `workareas/npm-upgrades/<run-id>/<repo>`,
`workareas/govuk-upgrades/<run-id>/<repo>` and
`workareas/nightly/changelog-driven/<run-id>/<repo>` that exists becomes
`<run-id>.parked-<date>/<repo>` beside it. The run's other repos, which may
still have open pull requests, and the run's own files stay where they are.
`result.moved` lists each move as `{from, to}`, relative to the workspace
root, and is empty when there is nothing to move. It exits 0 then too, 2 for
a run id, date or repo it cannot read or no `--repo`, and 1, moving nothing,
when a folder of the parked name already exists.

### Bypassing the interactive menu

The menu only opens when stdout is a TTY and the user has not asked for plain text. In any of the following situations tim falls back to printing `--help` to stdout, so pipes, CI and skill scripts keep working unchanged:

- A subcommand was given (`tim workspace status`)
- Stdout is not a TTY (`tim | cat`, CI runs)
- `--no-ui` is on the command line
- `--json` is on the command line

## Auth

`tim` reads the same environment variables the workspace's old bash tooling read, so anyone who had that working needs no new setup:

| Variable                                   | Used for                                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JIRA_USER`, `JIRA_TOKEN`, `JIRA_BASE_URL` | Jira and Confluence (Confluence sits at `${JIRA_BASE_URL}/wiki` with the same Atlassian token)                                                    |
| `TIM_WORKSPACE`                            | Workspace root override (same as `--workspace`)                                                                                                   |
| `TIM_GITHUB_BASE_URL`                      | Clone URL prefix override for `workspace setup` (default `https://github.com/DEFRA`) — used by the behavioural tests to clone from local fixtures |
| `TIM_NO_AUTO_PULL`                         | Set to any value to turn off the automatic workspace pull described below                                                                         |

Run `tim auth` to check your setup. It checks Jira and Confluence through library clients. For GitHub, run `gh auth status`.

## Staying up to date

Every `tim` command fast-forwards the workspace repo before it runs, so using tim keeps you current without having to remember to pull.

It is deliberately narrow:

- **Only on `main`.** On any other branch, or a detached HEAD, it does nothing. Merging or rebasing your feature branch is your call, not the CLI's.
- **Only a clean, single-upstream `main`.** With uncommitted changes to tracked files it says so in one line and does nothing. Untracked files, such as `workareas/`, do not stop it. With no upstream, or more than one `branch.main.merge`, it does nothing.
- **Fetch, then fast-forward.** It runs `git fetch --no-write-fetch-head <remote> <branch>`, then `git merge --ff-only main@{upstream}`. It never runs `git pull`, so it never reads `FETCH_HEAD`, which another fetch in the same checkout can be writing at the same time. A `main` that has diverged from its upstream is left alone, with one line saying so.
- **One at a time.** It holds `.git/tim-auto-pull.lock` while it updates, with its own token inside, and removes the lock only while it still holds that token. Another tim run that starts meanwhile, such as one of several agents run side by side, skips the update. A lock more than 2 minutes old is taken over by one run only.
- **Not around the nightly jobs.** While the window in `config/nightly-jobs.json` is open, and for 2 hours after it closes, it does nothing, so the checkout cannot change under a nightly run or its morning digest. `tim nightly window` shows the window. When that file exists but cannot be read, it does nothing and says so in one line. A nightly job run by hand outside these hours, such as one `/nightly-start` offers to run now or a digest run late, should set `TIM_NO_AUTO_PULL=1`.
- **Git cannot read the checkout.** When `git status` or `git rev-parse` fails, it says "git could not read the checkout" in one line and does nothing.
- **Never blocks the command.** No network or a git error — it says so on stderr and carries on.
- **stdout stays clean.** Notes go to stderr, so `--json` output remains one parseable line.

This updates the workspace repo only. Use `tim workspace update` for the repos under `repos/`.

Turn it off with `TIM_NO_AUTO_PULL=1` — worth doing when working offline or on a slow link, since each run makes a network call (bounded to a 10 second timeout).

## Smoke checklist

After install, confirm:

```bash
tim --version              # prints a semver
tim hello                  # prints "Hello from tim"
tim hello --json | jq      # parses as JSON with ok, schema_version, tim_version, message
```

## Developing

```bash
npm test                   # vitest, coverage
npm run test:watch
npm run lint               # eslint + neostandard
npm run lint:fix
npm run format
npm run coverage
```

## Project rules

Project conventions live in [`CLAUDE.md`](CLAUDE.md) and `.claude/rules/`. Highlights:

- **Test on input/output.** No `toHaveBeenCalled[With]` — render the component, spawn the CLI, or call the function and assert on what comes back. Pre-commit hook (`forbid-spy-assertions.sh`) enforces this.
- **Library-first integrations.** External services go through typed clients under `src/clients/`. No shelling out to `gh`, `jq`, `curl` or shell scripts.
- **No GitHub in tim.** GitHub work uses the GitHub CLI (`gh`) directly, outside tim. Never add a GitHub command or client to tim.
- **Mock at the network boundary.** `undici` MockAgent for HTTP; never `vi.mock()` your own client modules.
- **Code and tests ship together.** Every new `src/**/*.js` lands with a sibling `*.test.js`.
- **GDS plain English** for all user-facing strings.
