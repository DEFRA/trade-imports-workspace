# The backlog shape

[`backlog.schema.json`](backlog.schema.json) defines the fields of `workareas/<workarea>/backlog.json`: the envelope,
the row, what each field means, which are required, the statuses, and the recipe fields a row may not carry. Every
field has a `description` there. Read it for the fields; this file keeps only the rules a schema cannot check.

`tim backlog check <workarea>` validates a backlog against that schema, then checks what a schema cannot: every
`dependsOn` id is in the backlog, no row depends on itself, there is no cycle, no id appears twice, every repo a
row's `merge` names is in the row's `repos` and in the envelope's, the theme rules below hold, the rules for a theme
split off early hold, every `externalDependsOn` names a row that its workarea's backlog has, and a backlog whose
envelope names a ticket keeps to its intake record (see "Ticket backlogs").

## Ticket backlogs

A backlog built from one Jira ticket names it in the envelope's `ticket` (a row's own `ticket` is the key the build loop raised for that increment), and may carry the `branch` it builds on.
The ticket intake writes `intake.json` beside it, in the shape of [`intake.schema.json`](intake.schema.json).
`tim backlog check` then holds the backlog to the record:

- **No record, no pass.** A ticket backlog with no `intake.json` is refused. The record's `ticket` is the
  envelope's.
- **Coverage.** An acceptance criterion statement passes when a row its `coveredBy` names is `todo`, `blocked` or
  `done`, or when it carries a `notBuilt` reason. A criterion covered only by a `dropped`, `rejected`,
  `merged-into` or `deferred` row is refused. A `coveredBy` id the backlog does not have is always refused.
- **Citations.** Each acceptance criterion of a `todo` or `blocked` row ends with a provenance bracket naming at
  least one of: this ticket with statement ids (`ticket:EUDPA-838 AC1`, or `AC1, AC2`), a `repo:` source, or a
  `ruling:` source. A `ticket:` citation naming another key, no statement id or an id the record does not have is
  refused. Rows `done` or withheld are left as built.
- **Questions.** A question that holds the launch names its cause: security, access, data integrity, a signed-off
  scenario or a rulings-ledger entry. A question that does not hold it names none.
- **Escalation.** The record names an escalation when the readiness verdict is `SPIKE REQUIRED`, when it holds
  more than 3 questions, or when more than 4 rows are still to build. An escalated ticket has no row to build.
- **No themes.** A ticket builds on one branch, so the backlog has no `themes` or `theme`, and so no `splitOff` or
  `movedOut`.

## Themes

A backlog may group its rows into `themes`, so each theme builds on its own machine and its own branch at the same
time as the others. DISTIL writes them when `sources.json` has a `themes` rule. `tim backlog split` then writes one
backlog per theme.

- **A theme's boundary is drawn by the code it touches.** Its `touches` names the code areas it owns, as
  `<repoKey>:<path prefix>`. Its `why` gives the evidence: which requirements change that code. Two themes that can
  build at the same time never touch the same path, or one inside the other, in the same repo: overlapping code means
  conflicting pull requests. Only a theme that lands after another, through its `dependsOn` directly or through
  another theme, may touch that theme's code, and its rows that change it name the other theme's rows in
  `dependsOn` or `externalDependsOn`. Name the narrowest folder the rows change, never a whole repo another theme
  also builds in.
- **Boundaries are drawn at feature-folder granularity.** Where a repo's feature folders are independent by design
  (each page or feature its own folder), they are separate code areas: several themes can build in one app at once,
  each owning a few folders. Group rows by the folders they actually change, never by the app they live in.
- **Shared code goes in a foundation theme in an early wave.** A file several themes would change (a journey's
  flow, the layout, shared copy, a shared component) belongs to one small foundation theme that makes the shared
  change once. The feature themes depend on it and land in the next wave, in parallel.
- **A theme holding most of the rows is a smell.** It means the boundary followed a repo or a shared file rather
  than the code each row owns. Redraw it, or say in its `why` why it cannot split. The aim is several themes that
  genuinely build in parallel.
- **A row belongs to exactly one theme.** Every `todo` or `blocked` row names it in `theme`, and builds only in
  repos its theme touches. A row built or set aside may have no theme.
- **A cross-theme dependency is a real ordering need.** A row may depend on a row in another theme only when it
  cannot be built before that row lands. Its theme then depends on that theme, directly or through another. Each
  one makes a theme wait for another machine, so prefer a boundary that needs none.
- **Themes land in waves.** A theme lands after every theme it depends on. Themes with no ordering need between
  them land in the same wave, in parallel. `tim backlog split` writes the order to `themes/themes.json`.
- **A theme id is stable once its rows are built.** The split's workarea and branch are named by it. On a
  re-distil, keep each row's theme unless the requirements behind it moved to another theme's code. A row built or
  set aside never changes theme.

A split backlog, at `workareas/<workarea>/themes/<theme id>/backlog.json`, has `theme`, `branch`, `parent` and
`touches` in its envelope instead of `themes`, and only its theme's rows. A `dependsOn` on another theme's row
becomes an `externalDependsOn` on that theme's split workarea; one on a row in no theme points at the parent. Never
edit a split backlog's rows by hand: re-distil the parent and split again. A theme split off early is the
exception: its parent no longer has its rows, so its own backlog is where they change.

## A theme split off early

`tim backlog split <workarea> --theme <id> --write` moves one ready theme out of a backlog that is still being ruled
on (see [`DISTIL.md`](DISTIL.md#8-splitting-a-theme-off-early)). Its split backlog is the only copy of its rows. The
parent keeps one pointer per such theme in `splitOff`, and `tim backlog check` holds it to these rules:

- **A theme split off is never also in `themes`,** and is split off once.
- **No row in the parent is in a split-off theme,** and none reuses the id of a row that moved.
- **No theme left in `themes` touches an open split-off theme's code.** Its `touches` still count for overlap.
  A closed theme's do not (below).
- **A theme left may depend on a split-off theme,** and lands after it.
- **Every theme a pointer's `dependsOn` names is still in `themes` or `splitOff`,** under the same id. A theme it
  depends on is never renamed or removed, built or not.
- **`increments` lists every row that moved,** dropped, rejected and merged rows too, so no row reuses their ids.
  `requirements` lists only what the covering rows (`todo`, `blocked`, `done`, `deferred`) covered.
- **No requirement is held by two split-off themes.**
- **A row left that waited on a moved row waits through `externalDependsOn`** on the split workarea, never
  `dependsOn`. A moved row that waited on a row left in the parent has an `externalDependsOn` on the parent's
  workarea; `tim backlog next` follows it into that row's own theme split once there is one.
- **The pointer is fixed once written, except `pickUp`.** A re-distil carries it over and may only add to an open
  pointer's `pickUp` the requirements adopted later that fall in the theme's `touches`. Never draft a row for a
  requirement a pointer holds. `tim backlog split --close` is the one other change: it closes the pointer once the
  theme's branch has merged.

`tim distil coverage` counts every requirement a pointer holds, in `requirements` or `pickUp`, as covered by the
split backlog, and refuses a row in the parent that covers one.

### A closed theme

Once a theme's branch has merged, it takes no new work. The session closes its pointer:

```bash
tim backlog split <workarea> --close <theme id> --json           # what it lets go of
tim backlog split <workarea> --close <theme id> --write --json   # close it
```

It refuses a theme whose own backlog still has a `todo` row. `blocked`, `deferred` and `dropped` rows stay where they
are. Closing sets `closed` to the day's date, takes out `pickUp`, and takes out of `requirements` and `fingerprints`
every requirement changed since the split or no longer to build. It lists each one it lets go of, and which of them
are still to build.

`tim backlog check` then holds the closed pointer to these rules, as well as the ones above:

- **Its `pickUp` is empty.** A new or changed requirement in its `touches` gets a row in the parent, in a theme in
  `themes`.
- **A theme left in `themes` may touch its code.** A theme may still depend on it.
- **It is fixed in every field,** `pickUp` included.

`tim distil coverage` still counts a requirement it holds as covered while its fingerprint is unchanged. One whose
fingerprint has changed since, or that is no longer to build, is `released`: a row in the parent must cover a
released requirement still to build, and coverage never refuses that row.

## Rows moved out of a split backlog

`tim backlog split <workarea>/themes/<theme id> --rows <ids> --to <new theme id> --write` moves rows out of a split
backlog into a new theme's split backlog beside it (see
[`DISTIL.md`](DISTIL.md#9-moving-rows-out-of-a-split-theme-to-a-second-machine)). The old backlog keeps one pointer
per move in `movedOut`, and `tim backlog check` holds it to these rules. `--into <theme id>` in place of `--to` moves
the rows into a theme's split backlog that is already there, and leaves the same pointer, joined to any earlier one
to that theme:

- **Only a split backlog has `movedOut`,** and it never names the backlog's own theme, or one theme twice.
- **No row left reuses the id of a row that moved.**
- **A dependency between the two backlogs is an `externalDependsOn`,** both ways. An `externalDependsOn` on a moved
  row in the old workarea is refused, naming the new one.
- **The pointer changes only when rows move back** (below).

### Moving rows back

When the second machine cannot build them, `tim backlog split <workarea>/themes/<theme id> --rows <ids> --back-from
<new theme id> --write`, run on the backlog that holds the `movedOut` pointer, moves the rows back. Each row keeps
every field and its status, takes the old theme again, and goes before the first row that waits for it. Dependencies
between the two backlogs become `dependsOn` again. The pointer loses the rows and is dropped once it holds none. The
backlog they leave keeps one pointer per move in `movedBack`, and `tim backlog check` refuses a row there that reuses
one of those ids, so neither machine builds a row twice. A theme left with no rows leaves the landing order in
`themes.json`, and its entry says `movedBackTo`.

## Rows for the branch lifecycle

A backlog built onto an existing branch (the build loop's `lifecycle: 'branch'`, see [`BUILD.md`](BUILD.md#branch-lifecycle))
may use three more row fields: `merge`, `gatePhases` and `awaitCi`. They say what the loop must do around the row,
never how to write the change, so they are not recipe fields.

- A merge row is still a requirement. Its acceptance says what is true once the ref is in: what survived, what now
  behaves as the ref does. How each conflict is resolved belongs in the plan, or in a resolutions file the row's
  `notes` point at, never in the row.
- A row with `repos: []` changes no backlog repo, only the workspace repo. It is for work such as rewriting a report
  under `workareas/`, and normally sets `gatePhases: []`.
- A row whose acceptance is pull request text or state (a title, a body, lifting a draft) cannot be built by the
  loop, which never touches a pull request. Give it a withheld status and do it by hand.

## A row is a requirement, never a recipe

A row says what, why and acceptance. The build loop's plan stage works out the how against the live tree, just in
time, and writes it to `workareas/<workarea>/plans/<id>.md`.

## A row is a full-stack slice, never a layer

A row covers every repo the behaviour needs, and its acceptance can be observed once it lands. It is never "the
backend half of X" or "the tests for X". A row whose acceptance can only be observed once another row in a different
repo lands is a layer split, and is wrong. `dependsOn` is a real ordering need, not a layer order.

## Rows are combined by default

Every stage that creates rows combines them: DISTIL's combine review and the ticket intake. Each row carries a fixed
cost: a ticket, a branch, a plan, its reviews, the ladder, pull requests and CI. Two rows that share set-up cost
that twice for nothing.

A row stands alone only with a reason in its notes:

- an open question the other row does not carry
- a different code area with no shared set-up
- too much for one plan: more than 3 service repos, or about 15 acceptance criteria

These are not reasons: smaller is safer, a layer split, or different headings in the source.

A row merged away keeps its id, with status `merged-into` naming the row that took it.

Merge rows that are already in a backlog with `tim backlog merge <workarea> <host> --absorb <ids> --title <text>
--note <why>`, a dry run until `--write`. It carries every criterion, requirement, source, dependency, code area, open
question and note onto the host, so none is lost, and moves every wait on an absorbed row to the host, in this
backlog and in every other backlog of the programme. That matters because `merged-into` meets a dependency at once: a
row left waiting on an absorbed row would build before the host does. A theme split off early is merged this way in
its own backlog, which is the only copy of its rows.

When a merged row turns out to wait on something the host does not, such as rows in another theme or a repo the host
does not touch, take it back out with `tim backlog unmerge <workarea> <id> --title <host's title> --note <why>`, a
dry run until `--write`. The row builds on its own again with its own criteria and requirements, and the host keeps
the rest. Then give the row its own waits: `tim backlog set <workarea> <id> --external-depends-on
<workarea>:<row>,...` for rows in other backlogs, and `--repos` for the repos it needs.

## A prototype sets look and feel, never structure

A row may change page content, wording, layout, components and question order to match a design prototype. No row
exists only to match a prototype's URL paths, set or journey split, data model or code layout: the target's own
architecture decides those.

## An acceptance criterion may name

- rendered copy, options and error text;
- a route, only when another service links to it;
- a stored or published document shape, only when another system reads it;
- a GOV.UK component, only when a design source mandates it.

## An acceptance criterion must not name

- files, functions, classes, annotations, test file names, CSS classes or commands;
- requirement, conflict, row or ruling ids (`req-014`, `c-201`, `inc-004`, `ruling:sam-2026-10-02`), outside the
  provenance bracket;
- release names or session words, such as "Design Release 2.1" or "the real service";
- a source as the thing to match, such as "as the prototype does";
- removed copy. A criterion never says "no '<old text>'". It states what is shown.

The same holds for a row's `title` and `detail`. Ids stop at the plan: they live in `requirements`, `sources`,
`notes` and the provenance bracket, and nothing built from the row carries them.

## An acceptance criterion states the end state

It says what is true once the row lands, in the words a user sees.

| Bad | Good |
|---|---|
| There is no "It can be up to 58 characters." sentence under the internal reference field | The internal reference field shows the design's label and no hint |
| Saving keeps the c-201 behaviour | Saving a submitted notification with no changes returns to the dashboard and leaves it submitted |

- **A change to how a value is formatted lists every page that shows the value**, in one row, so one rule has one
  owner.
- **Page chrome belongs to the row that owns the layout**: the page title, header, banners, footer and back link. A
  feature row that needs a chrome change depends on that row, in the foundation theme where there are themes.
- **A `gate` is a check for the end of the theme**, never a wait for a person mid-run.

## Provenance

Each acceptance criterion ends with where it came from, in brackets: the source id, then the place in it, such as
`(confluence:6518997274 §Notification data; trace:ched-pp pages/country-of-origin.json fields[0])`. A row's `sources`
list the same sources as `{ "source": "<source id>", "ref": "<place>" }`, and `requirements` names the distiller's
requirement ids it covers.

On a ticket backlog the source is `ticket:<KEY>` and the place is a statement id of `intake.json`, such as
`(ticket:EUDPA-838 AC1)`.
