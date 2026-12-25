# How NRF versions, freezes and refreshes a journey

Ground notes for the "fresh from main" question: how NRF starts a new version of a journey, hands it over, and whether production reality ever flows back into the prototype.

Read from the real code on 10 December 2026.

- `nrf-prototypes` is the NRF project repo (Kit 13, 906 commits).
- `content-driven-prototype` is the fresh repo built from it (Kit 14).

## Summary

1. A new version is a hand-made folder copy, done in one commit. There is no tool, script or command for it.
2. The copy takes 4 kinds of file: content, hooks, custom templates and test specs. The old version is then rolled back to an earlier commit.
3. Versions share nothing after the copy except the engine, `content/shared/` and hooks that `require` each other.
4. Nothing compares two versions. The tools page "Compare" only compares copy variants of one page.
5. Handoff is per page: a date in `journey.yaml`, a git tag, a frozen URL, and a "Changed since handoff" flag that only watches the page's markdown.
6. A frozen copy freezes content only. Hooks, templates and engine are always today's.
7. Production reality comes back in for one thing only: the map. The npm component is a version bump; the client glue is a hand-port kept diffable; production services can be proxied by setting env vars.
8. No copy or flow ever comes back from the production frontend. The prototype is upstream of production for pages, never downstream.
9. The engine can already load a journey from a folder other than `content/` (`contentDir`), and mount it at another path. That is how frozen handoffs work, and it is the closest thing to a slot for an imported journey.

## 1. Starting a new version

### What happened: quote V7 to V7.1, request to use V1 to V1.1

One commit, `nrf-prototypes` `b378336` (1 October 2026, Henry with Claude Code):

> nrf-quote-7-1 and nrf-request-to-use-1-1 carry the journeys as they are now and become the main homepage cards. nrf-quote-7 and nrf-request-to-use-1 are rolled back to a739ca5 (Monday evening) and sit under Previous versions. The new versions link to each other; handoff dates stay with V7 and V1.

78 files, 4,197 lines added. What it copied:

| Kind of file | Path pattern | Example |
|---|---|---|
| Journey flow | `content/<id>/journey.yaml` | `nrf-prototypes/content/nrf-request-to-use-1-1/journey.yaml` (910 lines) |
| Page copy | `content/<id>/pages/*.md`, variants `~b.md` included | 19 quote pages, 33 request-to-use pages |
| Hooks | `app/lib/<id>/hooks.js` | quote 655 lines, request to use 682 lines, copied whole |
| Custom templates | `app/views/<id>/*.html` | quote's `map.html`, `checking-file.html`, `file-preview.html` |
| Route constants for tests | `app/config/<id>/routes.js` | 11 lines each |
| E2E specs | `tests/e2e/<id>.spec.js` | renamed to the new id, not duplicated |

Then by hand in the same commit:

- the old versions' content was reset to commit `a739ca5` (28 September), the state at the last handoff
- links between journeys were re-pointed: V7.1's exits go to V1.1 and back
- `handoff:` dates were removed from the new versions and left on the old ones
- the `homepage:` block's `version` was raised, so the homepage shows the new one as the main card and the old under "Previous versions"

### What tells the versions apart

- `homepage: { family, version }` in each `journey.yaml`. The highest `version` in a family is the main homepage card (`nrf-prototypes/CLAUDE.md` line 71).
- A journey's id is its folder name and its URL (`/nrf-quote-7-1/...`). The version lives in the id.
- `nrf-prototypes/.claude/hooks/guard-latest-version.sh` turns any write under an older version's `content/<id>/` into a permission prompt naming the latest. The fresh repo does not have this guard.

### The documented recipe

`nrf-prototypes/content/README.md` "Adding a new journey" says: create the folder, copy `content/nrf-request-to-use-1/` as the smallest example, add a `homepage:` block, restart `npm run dev`.

`content-driven-prototype/content/README.md` "Adding a new journey" (line 476) is more explicit: copy the example folder, change `id`, `name` and `serviceName`, delete unwanted pages, **take out the `handoff:` dates**, copy the hooks file too.

Both READMEs warn that cross-journey links (`goto: /other-journey/...`, borrowed pages) are not checked: **"when a newer version becomes the target, update the path in the other journey's `journey.yaml`"** (`nrf-prototypes/content/README.md` lines 350 and 393).

### How far versions drift after the copy

| Pair | Content difference today | Hooks difference today |
|---|---|---|
| quote 7 vs 7.1 | 8 page files differ, 2 files new in 7.1 (`private-beta.yaml`, `private-beta-signup.md`) | 205 diff lines (655 vs 795) |
| request to use 1 vs 1.1 | 1,070 diff lines | 642 vs 971 lines |

Edits to old versions after 2 October 2026:

| Path | Commits |
|---|---|
| `content/nrf-quote-7` | 1 (a shared-page change) |
| `app/lib/nrf-quote-7/hooks.js` | 0 |
| `content/nrf-request-to-use-1` | 5 |
| `app/lib/nrf-request-to-use-1/hooks.js` | 4 |
| `app/lib/journey-engine` (shared by every version) | 46 |

So an old version is frozen in content and hooks, but runs on today's engine.

### Coupling that a copy carries along

Hooks reach into other journeys' hooks by id:

- `nrf-prototypes/app/lib/nrf-quote-7-1/hooks.js` line 23 requires `../nrf-request-to-use-1-1/hooks`
- `nrf-prototypes/app/lib/nrf-quote-7/hooks.js` line 19 requires `../nrf-request-to-use-1/hooks`
- `nrf-prototypes/app/lib/lpa-manage-1/hooks.js` requires both V1 and V1.1 hooks
- `nrf-prototypes/app/lib/assume-liability-1/hooks.js` requires V1.1 hooks

A new version must re-point these by hand, as the `b378336` commit did.

## 2. Comparing and diffing versions

- No tool compares two versions of a journey.
- `/tools/journeys/:journey/compare/:page` (`nrf-prototypes/app/routes/tools.js` line 374) puts a page's default copy beside its copy variants (`page~b.md`). It is one page, one journey.
- Diffing is plain git. The README tells developers: `git diff handoff/nrf-quote-7/2026-09-01 handoff/nrf-quote-7/2026-09-17 -- content/` (`nrf-prototypes/content/README.md` line 458).
- Across versions, the designer writes the difference by hand in `homepage.changes` ("Design changes" bullets on the card).

## 3. Freezing handoffs

### The mechanism

| Piece | What it does | Path |
|---|---|---|
| `handoff: YYYY-MM-DD` | One line on a page entry in `journey.yaml` marks that page handed over | `content/<id>/journey.yaml` |
| History | Finds the commit that last wrote that line, and asks git if the page's markdown moved since | `nrf-prototypes/app/lib/journey-engine/history.js` |
| Marks | The screen wall's menu writes, re-dates, removes or undoes the line as a text edit, so YAML comments survive | `nrf-prototypes/app/lib/journey-engine/handoff-marks.js` |
| Tags | Publish tags each new handoff commit `handoff/<journey>/<date>` | `nrf-prototypes/scripts/handoff-tags.js`, `.github/workflows/publish.yml` |
| Manifest | Bakes the git answers into `app/data/content-history.json`, since the image has no `.git` | `nrf-prototypes/scripts/content-history.js` |
| Snapshots | `git archive` of `content/` at each handoff commit, into `.tmp/handoffs/<sha>` locally or `app/data/handoffs/<sha>` in the image | `nrf-prototypes/app/lib/journey-engine/snapshots.js`, `scripts/handoff-snapshots.js` |
| Frozen routes | `/handoffs/<journey>/latest/<page>` (each page from its own latest handoff) and `/handoffs/<journey>/<date>/<page>` (whole journey at one commit) | `nrf-prototypes/app/routes/handoffs.js` |

In use: 44 `handoff/*` tags in `nrf-prototypes`, across quote 7, quote 7.1, request to use 1.1 and assume liability 1.

### What a frozen copy freezes

From the header of `nrf-prototypes/app/lib/journey-engine/snapshots.js`:

> Templates, hooks and the engine are today's; only the content (copy, options, errors, flow) is frozen.

- Back, Continue and Change links stay inside the frozen copy, because the same `dispatch` serves it.
- A page never handed over shows the live copy under a grey "Not handed over" banner.
- Copy variants never appear in a frozen copy.

### Flagging copy changed after handoff

- "Changed since handoff" (yellow tag) appears when the page's `.md` differs from the handoff commit, or has uncommitted edits (`history.js` header).
- Changes to the page's rules in `journey.yaml` (`next`, `guard`, `set`) are **not** detected. The README says "tell the developer about those" (`nrf-prototypes/content/README.md` line 457).
- Hook and template changes are not detected either.
- Re-handing over the same day: add a comment to the line (`handoff: 2026-09-18 # copy corrected`); the handoff is the commit that last wrote the line.

### Handoff and versions

- When V7.1 was made, handoff dates stayed with V7. V7.1 started with none and built up its own (`handoff/nrf-quote-7-1/2026-10-16` onwards).
- So the "latest" frozen URL is per version id. Nothing links V7's frozen copy to V7.1's.

## 4. Does production reality come back in?

Only for the map, and only for the component and its services. Never for pages, copy or flow.

### The map

| What | How it stays in step with production | Where |
|---|---|---|
| `@defra/interactive-map` | The same npm package production uses, served as a Kit plugin. **Upgrading is a version bump**; vendoring is banned | `nrf-prototypes/package.json`, `.cursor/rules/mapping-components.mdc` line 16 |
| Client glue | A "near-verbatim port" of nrf-frontend's `src/client/javascripts/map/` as browser ES modules. File names and structure kept identical "so the two can be diffed". Three intended differences listed | `nrf-prototypes/app/assets/javascripts/interactive-map/`, `.cursor/rules/mapping-components.mdc` line 18 |
| OS base map | A server-side proxy adding `OS_API_KEY`, ported in the same commit; keyless fallbacks without the key | `nrf-prototypes/app/routes/os-base-map.js` |
| Basemap styles | Served at the same path production uses | `nrf-prototypes/app/assets/data/vts/` |
| EDP overlays | Same tile URL shape as production; sliced locally from open data, or proxied to the real impact assessor when `IMPACT_ASSESSOR_BASE_URL` and its key are set | `nrf-prototypes/app/routes/tileserver-proxy.js`, `app/lib/map/edp-data.js` |
| Boundary check | The hook returns production's payload shape; with `NRF_BACKEND_API_URL` and `BACKEND_API_KEY` it posts to the real backend and falls back to local data if that fails | `nrf-prototypes/app/lib/nrf-quote-7-1/hooks.js`, `app/lib/map/production-services.js` |

The port happened in one commit: `648f939` "run the production @defra/interactive-map in nrf-quote-7" (8 September 2026), replacing 1,400 lines of bespoke map glue.

Later, production's basemaps and services were switched on **for V7.1 only**, and V7 kept its own map as handed over (`0e7a96f`, `677593b`). So a version boundary is also how they decide which version sees production reality.

### Chrome matched by hand

- `853dc38`: upgraded govuk-frontend to 6.5.1 to match production's confirmation panel colour and spacing.
- `7603b9b`: a production-style header and service navigation.
- `bee79f4`: govuk-frontend and interactive-map bumped together with Node.

These are one-off hand edits, prompted by someone noticing a difference.

### What never comes back

- No script, command or skill reads nrf-frontend's pages, routes or copy.
- No commit message mentions pulling copy or flow from production.
- The prototype's pages are the design source. Production builds from handoffs.

## 5. What in their engine would hold an imported journey

| Engine part | What it gives an import | Limit |
|---|---|---|
| Loader `contentDir` | `loadJourney(id, { contentDir, basePath })` reads a journey from any folder laid out like `content/` and mounts it at another path (`content-driven-prototype/app/lib/journey-engine/loader.js` line 1126) | `getJourneyIds()` (line 1180) discovers only `CONTENT_DIR`; an import folder needs its own mount, as `app/routes/handoffs.js` does |
| Strict loader | Refuses a broken `next`, `back` or `guard`, an unknown page, a branch on a value no option stores | An import that fails a check takes no traffic; the error names the page |
| `type: custom` + `template:` | A hand-written Nunjucks view per page, `app/views/<id>/<page>.html` | Templates are per journey id, so a version copy duplicates them |
| Hooks | `app/lib/<id>/hooks.js`, keyed by page id: `load`, `get`, `validate`, `process`, `context`, `scenario`, `routes` | Developer-owned, need a restart, and are found **by journey id**, not by folder |
| `links:` on a page | Tells the flow diagram and screen wall which pages a hand-written template links to | Only for drawing; the engine does not route by it |
| Canned data beside `journey.yaml` | `records.yaml`, `private-beta.yaml`, read by hooks | Hook code decides its shape |
| Snapshots and handoff routes | The working pattern for "a second copy of a journey served beside the live one" | Freezes content only; hooks and templates stay today's |
| History | Per-page "changed since commit X" from git | Watches markdown only, not flow rules |

### Counts that show how much is outside the plain engine

| Journey | Pages | Custom templates | Pages with hooks (`handler: custom`) | Views folder files | `links:` entries |
|---|---|---|---|---|---|
| nrf-quote-7-1 | 22 | 3 | 6 | 3 | 0 |
| nrf-request-to-use-1-1 | 77 | 1 | 16 | 1 | 0 |
| lpa-manage-1 | 24 | 7 | 14 | 10 | 4 |
| assume-liability-1 | 35 | 10 | 20 | 9 | 3 |

The newer journeys lean harder on custom templates and hooks: assume liability has 10 custom pages of 35, and a 1,248-line hooks file.

## What this means for "fresh from main"

- NRF has no answer to it. Their versions start from **the previous prototype version**, never from the live service.
- Their version copy is the shape to copy, though: one folder per version, a `family` and `version`, the old one left runnable, a guard on editing the old one.
- Their only production pull-back is a component by npm version, plus hand-ported glue kept structurally identical so a diff shows drift. That pattern fits shared components (an address lookup, a commodity picker), not pages.
- An imported journey could load through `contentDir` and mount like a frozen handoff. Hooks are found by id, so an import would also need its hooks to live under `app/lib/<id>/`.
- "Changed since" is per page markdown since a commit. The same idea could flag "real service page changed since this prototype was cut", but it would need to watch flow too, which theirs does not.
