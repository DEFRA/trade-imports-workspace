# Theme tickets

One ticket per **domain**, not per theme. A theme is built on one branch across
every repo it touches, but its stakeholders are different per service, so the
ticket a business reader opens contains only their domain's changes.

Each folder holds `description.txt` — the Jira description field, verbatim — and
`ticket.json`, a `tim-ticket/1` manifest.

## The tickets

Six themes have their filled-in tickets. Design snagging's are `Deskcheck` (merged to main on 23 October), as are the type question's (merged 6 November); the rest are `In Dev`. All hang
off epic **EUDPA-328**.

### Journey foundation — 74 scenarios, 19 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `animals-journey/` | [EUDPA-691](https://eaflood.atlassian.net/browse/EUDPA-691) | Live animals journey | 5 | 35 | 7 |
| `plants-journey/` | [EUDPA-699](https://eaflood.atlassian.net/browse/EUDPA-699) | High-risk plants journey | 6 | 34 | 11 |
| `ins-front-door/` | [EUDPA-700](https://eaflood.atlassian.net/browse/EUDPA-700) | Front door | 1 | 5 | 1 |

### Reference lists — 14 scenarios, 6 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `reference-lists-animals/` | [EUDPA-692](https://eaflood.atlassian.net/browse/EUDPA-692) | Live animals journey | 3 | 10 | 3 |
| `reference-lists-plants/` | [EUDPA-701](https://eaflood.atlassian.net/browse/EUDPA-701) | High-risk plants journey | 2 | 3 | 2 |
| `reference-lists-ins/` | [EUDPA-702](https://eaflood.atlassian.net/browse/EUDPA-702) | Front door | 1 | 1 | 1 |

### Arrival and transit — 14 scenarios, 5 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `arrival-and-transit-animals/` | [EUDPA-694](https://eaflood.atlassian.net/browse/EUDPA-694) | Live animals journey | 4 built (inc-240, inc-241, inc-029, inc-174) | 14 | 5 |
| `arrival-and-transit-plants/` | [EUDPA-703](https://eaflood.atlassian.net/browse/EUDPA-703) | High-risk plants journey | 1 (inc-240, the main merge) | 0 | 0 |

14 + 0 = 14, the theme's total. The two overview scenarios are counted through `footprint-overrides.json`. The Welsh means of transport scenario SCN-ARRIVAL-006-C was added and then removed, so it is not counted. Rewritten 3 November after the reused branch was rebuilt on `main`: the 13 October wording and port label rows reached `main` through design snagging and reference lists, so neither ticket claims them. Plants gains no behaviour change; the plants pull request carries only the joi 18.3.1 and @hapi/content 6.0.3 security fix.

### Accompanying documents — 11 scenarios, 1 file

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `documents-stub/` | [EUDPA-724](https://eaflood.atlassian.net/browse/EUDPA-724) | Live animals journey | 8 | 11 | 1 |

One domain only: plants has no documents page and the front door is untouched,
so the theme's totals and the domain's are the same 11 scenarios in the one
file, `live-animals/journey-pages/upload-documents/spec.md`. The folder keeps
its `documents-stub/` name from the split, but the ticket is no longer a stub:
the WRITE flow filled it in on 27 October and `tickets.json` records it under
`animals` rather than `stub`.

Eight rows of the theme's nine appear in the table. The ninth, inc-036 (files up
to 50MB), is left out because it was dropped rather than built: EUDPA-296 had
already delivered it, and the CDP request-size limit it was thought to wait on
(EUDPA-518) never applied to the upload route. inc-040 is in the table and was
not in the theme at the split: it is the row that took `main` into the branch
after the pull request stopped running checks.


### Commodities and reason — 36 scenarios, 8 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `commodities-and-reason-animals/` | [EUDPA-693](https://eaflood.atlassian.net/browse/EUDPA-693) | Live animals journey | 12 | 36 | 8 |

One domain only: the theme changes nothing in plants or the front door, so the
theme's totals and the domain's are the same 36 scenarios across the same 8
files. The folder is new; the ticket is not — EUDPA-693 was the stub raised at
split time to name the branch, filled in by the WRITE flow on 6 November, and
`tickets.json` now records it under `animals` rather than `stub`.

Twelve of the theme's nineteen rows appear in the table. Two are dropped and
named in the description rather than left silent: inc-012, a commodity catalogue
matching Design Release 2.1, and inc-022, keeping earlier answers on a blank
main import reason. The other five — inc-019, inc-248, inc-249, inc-250 and
inc-251 — changed only test suites or took `main` into the branch, so they carry
no behaviour a reader can check. inc-029 is in the table with its blocked state
shown, because it is work being held rather than work refused.

### Type question — 55 scenarios, 21 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `type-question-ins/` | [EUDPA-690](https://eaflood.atlassian.net/browse/EUDPA-690) | Front door | 8 | 25 | 3 |
| `type-question-animals/` | [EUDPA-779](https://eaflood.atlassian.net/browse/EUDPA-779) | Live animals journey | 8 | 14 | 8 |
| `type-question-plants/` | [EUDPA-780](https://eaflood.atlassian.net/browse/EUDPA-780) | High-risk plants journey | 6 | 16 | 10 |

25 + 14 + 16 = 55, the theme's total, across 3 + 8 + 10 = 21 files. All three are `Deskcheck`: the theme merged to `main` on 6 November and the MERGE flow wrote all three that day, with spec links to `main`. EUDPA-690 was the stub for the old `type-question-and-templates` theme; templates is parked, so the stub became the front door's ticket and `tickets.json` records it under `type-question`, not `stub`.

The workspace pull request was squash-merged, so `main` holds no theme-scoped commits to derive from. The derivation ran against the local `feat/EUDPA-690-type-question` branch, whose `openspec/` is identical to `main`'s; its output is `derived-type-question.json`. One scenario, the plants commodity type Save and return check (inc-247), was written under the ticket key and is counted through `footprint-overrides.json`.

### Transporters — 78 scenarios, 10 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `transporters-ins/` | [EUDPA-785](https://eaflood.atlassian.net/browse/EUDPA-785) | Front door | 4 | 43 | 2 |
| `transporters-animals/` | [EUDPA-781](https://eaflood.atlassian.net/browse/EUDPA-781) | Live animals journey | 12 | 35 | 8 |

43 + 35 = 78, the theme's total, across 2 + 8 = 10 files. The front door's 43 hold one
scenario reached through two rows, so 42 distinct ones are listed in its ticket. Three
rows changed both services and so appear on both tickets: inc-074, inc-076 and the
blocked inc-042. Both tickets are `Deskcheck`: the theme merged to `main` on 9 November.

**The WRITE flow was missed when the loop drained** and was run on 9 November after the
merge, so EUDPA-781 carried its stub placeholder for three days while the theme was
built. The stub became the live animals ticket and the front door's was created then.
Nothing was lost — the description derives from `openspec/`, which was complete — but a
reader looking at EUDPA-781 during the build saw a placeholder promising a fill-in that
had not happened. The theme also has no section in `../themes/HOW-TO-BUILD.md`, which is
where that omission would have been visible.

The workspace pull request was squash-merged, so `main` holds no theme-scoped commits to
derive from — the same problem the type question hit. `tim theme-ticket derive` takes
`--branch main --commits-from <theme branch>`, so the derivation reads the commits from
the theme branch and links to `main` in one run rather than being corrected by hand.

The front door's question offers four types: Live animals; Plants for planting; Potatoes (seed and ware); Wood products. Germinal products is held back until the germinal products set has a start page (inc-263); three scenarios that described it were added and later removed, so they are not counted. Of the 19 rows, inc-250, inc-261 and inc-262 changed only animals admin and inc-258 only the test suites, so they appear in no table. inc-260 changed only docs and the spec and is listed on the front door's ticket, whose navigation scenarios it wrote.

`derived.json` reports 39 scenarios where this table says 36. The deriver tracks
a scenario by its heading, so each of the three the 5 November spec catch-up
renamed is counted twice — once textless under its old name, once under its new.
36 is the number of distinct scenario ids, and the number the ticket carries.

### Origin page — 16 scenarios, 4 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `origin-page-animals/` | [EUDPA-695](https://eaflood.atlassian.net/browse/EUDPA-695) | Live animals journey | 3 | 14 | 3 |
| `origin-page-plants/` | [EUDPA-704](https://eaflood.atlassian.net/browse/EUDPA-704) | High-risk plants journey | 1 | 2 | 1 |

### Design snagging — 102 scenarios, 26 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `design-snagging-animals/` | [EUDPA-720](https://eaflood.atlassian.net/browse/EUDPA-720) | Live animals journey | 21 | 73 | 14 |
| `design-snagging-plants/` | [EUDPA-730](https://eaflood.atlassian.net/browse/EUDPA-730) | High-risk plants journey | 12 | 29 | 12 |
| `design-snagging-common/` | [EUDPA-729](https://eaflood.atlassian.net/browse/EUDPA-729) | Common to both frontends | 7 | (summary) | (summary) |

73 + 29 = 102 scenarios and 14 + 12 = 26 files. The common ticket is not a
domain: it summarises the search boxes, date pickers and Back links both
frontends share, with representative scenarios from both, all already counted
in the two domain tickets. It goes beyond this skill's one-ticket-per-domain
split, at Sam's request. Both domain tickets *relate to* it and point to it.

EUDPA-720 was the stub raised at split time; it is now the live animals ticket,
updated in place, and its folder was renamed from `design-snagging-stub/`.

The row counts include the second build's five rows from
`themes/design-snagging-b/backlog.json` (inc-214, inc-216, inc-217, inc-219,
and the final tidy inc-221), which `derived.json` does not
read. Merged-into rows are listed with that state; the dropped row inc-222 is
left out. The work merged to main on 23 October (animals #421, plants #113, tests #42); the engineering review's follow-ups are in `themes/design-snagging-followups/backlog.json`.

### Address book — 171 scenarios, 3 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `address-book/` | [EUDPA-789](https://eaflood.atlassian.net/browse/EUDPA-789) | INS front door | 24 | 155 | 2 |
| `address-book/` | [EUDPA-789](https://eaflood.atlassian.net/browse/EUDPA-789) | Live animals journey | 2 + EUDPA-721 | 16 | 1 |

155 + 16 = 171 scenarios and 2 + 1 = 3 files. One ticket covers both domains,
in two sections, at the user's request (epic EUDPA-646), so `tickets.json`
records EUDPA-789 under both `ins` and `animals`. The theme was delivered as six
tickets (EUDPA-706 to 711) and then EUDPA-721's picker work, all scoped by Jira
key rather than by theme slug, so `tickets.json` lists those keys under
`rowScopes` for `tim theme-ticket derive` to find the footprint. All merged to `main`;
the ticket is `Deskcheck`. 7 scenarios (2 INS, 5 live animals) are partly
proved, each one only an end-to-end test can prove in full.

A later change is made under EUDPA-789 itself: every address type, and every
role picker's add page, offers every country, and the address book accepts any
role in any country. Its commits are scoped by the ticket key, which
`tickets.json` records for the theme, so they count inside the footprint. It
changed existing scenarios, not the count. While it is on
`feat/EUDPA-789-any-country`, the ticket's spec links point at that branch;
regenerate them to `main` once it merges.

Every theme's per-domain scenarios and files sum to its own totals, which is how
a dropped or double-counted file gets caught. Each new ticket *relates to* the
ticket the theme was split with.

A folder whose ticket already existed has a `ticket.created.json` but no plan id:
those were raised at theme-split time to supply the branch name, before this
skill existed, so their descriptions are updated in place rather than created.

### Not yet ticketed

Two themes are not fully drained, so their tickets would describe unfinished
work: overview and review (2 todo, 2 blocked) and type question and templates
(9 rows held). Each still has only the stub raised at split time. Two themes have
left this list: documents (EUDPA-724) drained on 27 October, and commodities and
reason (EUDPA-693) on 5 November — both filled in. The ten unsplit themes in the
main backlog have no tickets at all.

Germinal products has left this list: it drained on 8 December and is filled in
(see its section below). `germinal-products-stub/` keeps the placeholder it was raised with.

Commodities and reason drained with two rows still blocked, inc-029 and inc-249,
both waiting on MDM. A theme is ticketed once no row is buildable, not once every
row is done, so a blocked row is shown with its state rather than holding the
whole ticket back.

All three hang off epic **EUDPA-328**, "Catch up frontend with prototype".

The same row appears in more than one ticket, because one increment changes
several services. That is the programme's design, not duplication: *"Where a row
changes a page or behaviour plants also has, the same increment changes plants.
Plants keeps its own questions and data."*

## Rules and method

These tickets are owned by the **`theme-ticket`** skill, which holds the rules
and the derivation steps as its single source of truth — see
[`.claude/skills/theme-ticket/SKILL.md`](../../../../.claude/skills/theme-ticket/SKILL.md).
The two that most often catch someone out:

- acceptance criteria come from `openspec/specs/`, never from the backlog — on
  this theme the two disagreed about whether an incomplete amend review shows an
  error;
- the per-domain scenario counts must sum to the theme's total, which is what
  caught 19 spec files here rather than 20.

## Working on these

```bash
# derive a theme, split by domain
tim theme-ticket derive --workarea shared/design-release-2-1 --theme journey-foundation

# push one folder's description and summary together (a dry run until --confirm)
tim theme-ticket push workareas/shared/design-release-2-1/tickets/animals-journey --confirm

# which tickets has openspec moved on from?
tim theme-ticket stale --workarea shared/design-release-2-1
```

Creation goes through `tim jira create --from <folder>/ticket.json`, a dry run
until you pass `--confirm <planId>`.

### Identification and permanent address — 69 scenarios, 7 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `identification-and-permanent-address-animals/` | [EUDPA-796](https://eaflood.atlassian.net/browse/EUDPA-796) | Live animals journey | 11 | 69 | 7 |

69 scenarios in one domain and 7 files, so the per-domain totals are the
theme's. Every row changed live animals alone, so there is no sibling ticket.
The folder was `identification-and-permanent-address-stub/` until the WRITE
flow filled it in, and `tickets.json` now records `animals` in place of
`stub`.

The theme holds 13 rows; 11 are in the ticket's table. inc-049 was dropped and
inc-058 changed only the end-to-end test suite, so neither is attributed to
the domain, and `derived.json` reports the first as an `excludedRow`. inc-045
is in the table as **Not built**: it is blocked behind the templates theme,
which is parked, and nothing else in the theme depends on it.

Of the 69 scenarios, 54 are written out in the ticket. The other 15 are each a
mirror, pair or boundary twin of one that is, named in a line beneath it — a
full write-out came to 33,715 characters against Jira's 32,767 limit.

Not yet merged. Three pull requests are open on
`feat/EUDPA-796-design-release-2-1-identification-and-permanent-address`
(frontend #476, backend #126, tests #100), all green. The ticket is `In Dev`
and the MERGE flow moves it to `Deskcheck`.

### Consignment parties — 77 scenarios, 12 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `consignment-parties-animals/` | [EUDPA-805](https://eaflood.atlassian.net/browse/EUDPA-805) | Live animals journey | 11 | 52 | 7 |
| `consignment-parties-plants/` | [EUDPA-821](https://eaflood.atlassian.net/browse/EUDPA-821) | High-risk plants journey | 5 | 21 | 4 |
| `consignment-parties-ins/` | [EUDPA-822](https://eaflood.atlassian.net/browse/EUDPA-822) | Import notification service front door | 2 | 4 | 1 |

52 + 21 + 4 = 77 scenarios, and 7 + 4 + 1 = 12 files, so the per-domain
totals are the theme's. The folder was `consignment-parties-stub/` until the
WRITE flow filled it in as the animals domain, and `tickets.json` now records
`animals`, `plants` and `ins` in place of `stub`.

The theme holds 13 rows, and the three tables hold 18 row entries between
them, because five rows changed more than one service: inc-087, inc-090,
inc-094, inc-097 and inc-243 each appear in both the animals and the plants
ticket. inc-272 is in no table — it changed only the performance-test suite,
so it altered no behaviour a business reader can go and look at. inc-237 is in
the animals table marked test-suites-only for the same reason, because its row
still belongs to the domain it proves.

Of the 52 animals scenarios, 40 are written out in that ticket; the other 12
are each a mirror, pair or boundary twin of one that is, named in a line
beneath it. The plants and ins tickets write out all 21 and all 4.

`derived.json` reported no `outsideFootprint` entries and one warning:
`SCN-ADDR-016-C` was added to `live-animals/addresses/spec.md` by `8bd56993`
and later removed, so it is not counted.

Merged on 19 November. All six pull requests landed on `main` — animals-frontend
#486 (`c944e373`), plants-frontend #148 (`294a0c73`), ins-tests #114
(`a9978e79`), ins-frontend #87 (`1f2dd64f`), performance-tests #37
(`2c3841d2`) and workspace #273 (`5f23d166`). The build loop's signed-off check
had held them as drafts over an edit to a file holding a test linked to
`SCN-ARRIVAL-012-A`, which is signed off; a person approved it. The workspace
pull request was squashed, so `main` carries no row commits and the MERGE flow
re-derived with `--branch main --commits-from
feat/EUDPA-805-design-release-2-1-consignment-parties`, reporting the same
52/21/4 split. The three tickets are `Deskcheck` and their specification links
point at `main`.

### Overview and review — 143 scenarios, 14 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `overview-and-review-animals/` | [EUDPA-696](https://eaflood.atlassian.net/browse/EUDPA-696) | Live animals journey | 25 | 120 | 10 |
| `overview-and-review-plants/` | [EUDPA-828](https://eaflood.atlassian.net/browse/EUDPA-828) | High-risk plants journey | 10 | 23 | 4 |

120 + 23 = 143 scenarios, and 10 + 4 = 14 files, so the per-domain totals are
the theme's. EUDPA-696 was the theme's stub; the WRITE flow filled it in as the
animals domain at merge, and `tickets.json` now records `animals` and `plants`
in place of `stub`. The animals folder's `ticket.created.json` was written by
hand, since the stub was raised before the folder existed. No front-door ticket:
ins-frontend #85 changed only its tests, and the one front-door scenario the
theme added (SCN-INS-DASH-002-C, "Submitted action required" on the dashboard)
was removed again by inc-273.

The theme holds 28 rows. The two tables hold 35 row entries: the 26 rows left
once the two dropped ones are out, plus nine that changed both live animals and plants and so
appear in both tables (inc-098, inc-109, inc-110, inc-111, inc-112, inc-115,
inc-187, inc-274 and inc-276). inc-274's plants entry only reworded existing
scenarios, so it adds none to the plants count. inc-199 is plants only. inc-118 and inc-119 were dropped and are named in the animals ticket's
prose, not its table. inc-104, inc-107 and inc-112 are shown as folded into
inc-106, inc-109 and inc-111; inc-116 is blocked.

inc-272 merged `main` into the theme branch on 13 November. Its commit carried
the identification details and permanent address theme's 66 scenarios into
this diff, so they are excluded through `footprint-overrides.json` (judged
2026-11-20) and stay on EUDPA-796; before that exclusion the derive counted
209. Seven scenarios were added and later removed by inc-273 (the "Submitted
action required" status), so they are not counted. No `outsideFootprint`
entries. The derive for this theme is in `derived-overview-and-review.json`,
so `derived.json` still holds consignment parties.

Of the 120 animals scenarios, 30 are written out in that ticket and the other
90 are named by heading beneath their group, to stay inside Jira's 32,767
character limit. The plants ticket writes out all 23.

Merged on 20 November. All six pull requests landed on `main` — workspace #266
(`8e0d3dcf`), animals-backend #130, animals-frontend #484, ins-frontend #85,
plants-frontend #145 and ins-tests #112. The workspace pull request was
squashed, so the derive ran with `--branch main --commits-from
feat/EUDPA-696-overview-and-review`. Both tickets are `Deskcheck` and their
specification links point at `main`.

### Germinal products — 337 scenarios, 40 files

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
|---|---|---|---|---|---|
| `germinal-products-animals/` | [EUDPA-854](https://eaflood.atlassian.net/browse/EUDPA-854) | Germinal products journey (live animals service) | 19 (17 done, 1 blocked, 1 deferred) | 331 | 39 |
| `germinal-products-ins/` | [EUDPA-883](https://eaflood.atlassian.net/browse/EUDPA-883) | Import notification service front door | 1 (1 done) | 6 | 1 |

331 + 6 = 337, the theme's total, across 39 + 1 = 40 files (308 scenarios in 27
germinal-products files and 23 in 12 live-animals files on EUDPA-854). Regenerated on
31 December by the MERGE flow, after all six pull requests merged (workspace #387
squashed as feb0ddd), with `--branch main --commits-from 4f5b445c` (the deleted theme
branch's last head). The counts rose from 287 / 34 files because rows inc-178, inc-304,
inc-305, inc-312, inc-357, inc-359 and inc-360 were built after the 8 December write,
not because anything else landed on main. inc-178 is now a copy of the live animals
transporter list and changes the live animals service only, so it left EUDPA-883.
inc-306 (add a transporter through the address book) was dropped under the
30 December ruling (`../sources/ruling-sam-2026-12-30.md`) and is named on both
tickets. inc-304, inc-305, inc-312 and inc-357 built prototype changes that inc-359 and
inc-360 took back out under that ruling; each row says which replaced it. inc-191 (the
selected panel) is blocked on reference data serving a commodity name per germinal
line; inc-186 (templates) is deferred. The 11 rows folded into others while planning
are named beside the row that carries them, and inc-184 (test suite only) is named
under inc-183. Both tickets are `Deskcheck`; the specification links point at `main`.

The `germinal-products/` spec area maps to the `animals` domain in
`tim/src/theme-ticket/derive.js`: the germinal set lives in the live animals repos, so
its rows and its scenarios land on the same ticket. EUDPA-854 was the stub; it is now
the germinal journey's ticket, updated in place, and its summary changed to say it
sends no event yet.

Both tickets say what the 8 December ruling
(`../sources/ruling-sam-2026-12-08.md`) changes: a germinal notification is stored
with a frontend-supplied category in the one collection and sends no outbox event,
so INS and PIMS receive nothing for it until EUDPA-882 (the germinal event schema)
lands. inc-017's published quantity was replaced by inc-358, and both rows say so.

EUDPA-854 writes out 117 of its 331 scenarios and names the rest as close variants;
the description is about 61,600 characters and Jira stored it whole. 50 scenarios
were added and later removed (four `notification-events` ones by inc-358, and the
transporter summary and delete page ones by inc-359 and inc-360), so they are not
counted. No `outsideFootprint` entries.
The derive for this theme is in `derived-germinal-products.json`, so `derived.json` still
holds consignment parties.
