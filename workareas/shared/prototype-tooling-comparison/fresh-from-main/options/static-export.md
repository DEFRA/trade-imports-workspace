# Option: a static exporter from the real app to a light-tool journey

A `tim` command reads a real frontend's source at a commit and writes a light-tool (NRF-style) journey from it.

A fresh prototype is "run the exporter".

Engineering reality comes back by running it again and merging the new export into the designer's work.

## Corrected after review

`../options.md` overturned these. Where the body below disagrees, this block is right.

- **The words did not come across exactly.** The declaration page lost "Date of declaration" and the "Save and return to overview" controls (`trade-imports-plants-frontend/src/server/app/shared/save-actions.njk`).
- **The merge evidence is evidence for what exists.** The plants prototype's `sync:upstream` already merges the whole real app the same way.
- **The exported flow is a straight line with no hub,** and each page needed hand-written settings.
- **Kept:** the prototype-only list, and the rule to leave volatile comments out of generated files. The full-journey exporter is dropped.

## Summary

- **Starting fresh works for words and order.** The probe exported 4 real plants pages and the whole page order from source alone. The words came across exactly, including hints built by functions.
- **It does not carry behaviour.** About a third of the screens become plain markdown pages. About two thirds need the real template ported, and those show frozen sample data unless someone writes a hook.
- **Refresh by merge works.** A git "vendor branch" merge of a newer export kept every designer edit and took every engineering change. It stopped only where both had touched the same thing.
- **A conflict is the useful signal.** In the probe, engineering had removed a hint the designer had reworded. The merge stopped on exactly that line.
- **The big gap is silent loss.** Engineering's visible change to the declaration page never reached the export, because a markdown page has no template to carry it. Validation rules never come across at all.
- **Cost: 5 increments, then a standing coupling.** The exporter reads the real app's internals (flow, copy, gates, templates), which changed shape twice in the 2 months probed.

## How it works

| Part of the real app | What the exporter writes | How faithful |
| --- | --- | --- |
| `flow.js` sections and `page.js` ids | `journey.yaml` `pages` in order | Exact order. Sub-pages and hub entry are approximate |
| Top-level obligation gates (`includesGate`, `equalsGate`) | `next:` rules with `when: { key, in }` on the page before | Exact for page-level gates. Field-level gates are lost |
| `copy/copy.en.js` | Page front matter and markdown body, or `text:` for custom pages | Exact. Function leaves need a sample value per argument |
| `template.njk` of a simple page | Nothing: a built-in page type (`radios`, `checkboxes`, `form`, `content`) | Words exact, markup approximate |
| `template.njk` of a complex page | `app/views/<journey>/<page>.html`, copied as-is | Markup exact. Needs the real partials, macros and a view model |
| `services/_capture/fixtures/*.json`, address-book stub data | Data files beside `journey.yaml` that hooks read | Exact at the export commit |
| `flow/fixtures/happy-path.json` (5 scenarios) | `preview.data` and `scenarios` | Exact answers. Slugs need a map |
| `openspec/specs/<domain>/journey-pages/<page>/spec.md` | A "Real service rules" note beside each page | Read-only. Shown, never enforced |
| Controllers, validation, services | Nothing | Lost |
| The source commit and file hashes | `export.lock.json` | Exact |

## Starting a fresh prototype from main

1. The designer says "start a new prototype of plants from main" in a Claude Code session at the workspace root.
2. Claude runs `tim prototype export --repo trade-imports-plants-frontend --set high-risk-plants --ref origin/main --into <light-tool repo>`.
   - Germinal products is not on `main`, so it needs `--ref feat/EUDPA-854-design-release-2-1-germinal-products` until pull request #529 merges.
3. The exporter commits the result on a branch that holds only exports, such as `export/high-risk-plants`.
4. It creates the designer's branch from that commit, such as `design/plants-dr3`.
   - It sets NRF's `homepage: {family, version}` so the new card sits beside earlier versions.
5. The designer opens the light tool. They see the full journey, the screen wall and the flow diagram, with real words and real stub data.
6. They change only the pages they care about, by editing markdown or, with help, a ported template.

## Bringing engineering reality back

### The mechanism: a vendor branch

1. `tim prototype refresh <journey>` runs the exporter again at the new `main`.
2. It commits the new export on `export/<journey>`, on top of the last one.
3. It merges `export/<journey>` into the designer's branch.
4. Git does a three-way merge. The base is the last export, "ours" is the designer's work, "theirs" is the new export.
5. Claude reports in plain words what came in, what clashed and what exists only in the prototype.

The branch holds the base for every future merge, so nothing else has to remember it.

It also handles new, removed and renamed files, which a per-file merge does not.

### What each kind of engineering change does

| Engineering change on main | What the designer gets | Signal |
| --- | --- | --- |
| Words changed on a page the designer has not touched | New words, silently | None needed |
| Words changed where the designer also changed them | A conflict on that line | Good |
| A string removed that the designer had reworded | A conflict (seen in the probe) | Good |
| A ported template changed, designer edited elsewhere in it | Both changes kept (seen in the probe) | None needed |
| A ported template rewritten where the designer also rewrote it | A conflict block (seen on the real dashboard) | Good, but hard to resolve |
| Markup changed on a page exported as markdown | Nothing (seen on the declaration page) | **Lost silently** |
| Page order or a top-level gate changed | New `next:` rules | Good |
| A new page on main | A new page file and a `journey.yaml` entry | Good |
| A page removed on main that the designer edited | A modify/delete conflict | Good |
| Validation or a business rule changed | Nothing in the page. The openspec note beside it changes | Weak: only if someone reads the note |
| Engine or shared-chrome refactor | The exporter may break, or ported templates fail to render | Loud, but lands on whoever runs the exporter |

### Spotting a design the real service cannot do

| How | What it catches | What it misses |
| --- | --- | --- |
| Merge conflicts on refresh | The designer and engineering changed the same thing | Anything engineering never touched |
| Pages, fields and options with no source in `export.lock.json` | Everything the prototype added. This is the hand-off list | Whether the real backend can store it |
| The openspec note beside each page (257 scenarios over 14 plants pages) | Rules the real page enforces, for a person to read | Nothing is checked automatically |
| A page diff of prototype traces against real traces (the retired parity extractor, see `ground/trace-tooling.md`) | Different headings, labels, hints, options and order | Rules a test never sends to both sides |

None of these tells the designer "the backend cannot store this field". That needs a real service behind the page, which a static export does not have.

## Fidelity across the whole journey

The probe classified every screen template by the GOV.UK macros it imports. A template using only radios, checkboxes, inputs, a panel or nothing becomes a markdown page. Anything else needs its template ported.

| Fidelity | What comes across | Plants (20 screens) | Germinal products (24 screens) | Total (44) |
| --- | --- | --- | --- | --- |
| Markdown page | Exact words, GOV.UK markup from the light tool, required-field errors, branching | 7 | 6 | 13 (30%) |
| Markdown page, borderline | As above, with a notification banner as a `:::notification` block | 1 (confirmation) | 1 (commercial transporter details) | 2 (5%) |
| Ported template, frozen view model | Exact markup and words for one recorded state. No live search, autocomplete data, validation or upload without a hook | 11 (from 9 templates: 3 pickers share 1) | 16 | 27 (61%) |
| Neither | No screen (`notification-actions`) | 1 | 1 | 2 (5%) |

This matches the hand count in `ground/real-app-shape.md` (15 markdown, 27 custom, 2 neither) once the 2 borderline pages count as markdown.

What each tier loses:

- **Markdown:** template detail such as small checkboxes, a hidden legend and bold text; conditional content beyond `:::if`; options a controller filters; any rule except "required".
- **Ported template:** everything the controller computes. Origin needs `countryItems` and `guidance`; check answers needs its cards; the dashboard needs stored notifications.
- **Both:** every validation rule. Plants origin alone has 3 narrowing errors that depend on commodity and country.

The pages designers change most (commodities, origin, arrival, pickers, check answers, task list, dashboard) are all in the ported tier.

## The probe

Everything ran in `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/static-export/`. Nothing under `repos/` was switched or written.

`node`, `python3` and running a script file with `bash` were all refused in this session. So the exporter is about 180 lines of `awk` and inline shell instead of an in-process import, and nothing was rendered.

### What I did

1. Extracted `trade-imports-plants-frontend` at 2 commits with `git archive`:
   - `09f1fed`, the last merge to `main` before the plants prototype's 2 design releases were cut (13 October)
   - `af97af0`, `main` today
2. Exported 4 pages and the whole page order at each commit (`bin/flatten-copy.awk`, `bin/page.awk`, `bin/flow.awk`, `bin/journey.awk`):
   - commodity type and arrival status as `radios`
   - declaration as `checkboxes`
   - origin as `custom`, with its `template.njk` copied
3. Made 5 designer edits to the old export: a reworded hint, a reworded origin hint, a new declaration bullet, a paragraph in the origin template, and a new page in `journey.yaml`.
4. Merged the new export into the edited old one with `git merge-file`, then again as a real vendor-branch `git merge`.
5. Repeated the merge with a real designer edit: the dashboard rewrite in `trade-imports-plants-prototype` `ce34385` (`plants-working`), against the dashboard on `main`.
6. Classified all 44 screen templates by macro (plants at `af97af0`, germinal at its branch head).

### What happened

| Test | Result |
| --- | --- |
| Words from `copy.en.js` | 4 of 4 pages exact. 4 function leaves bound with values read from `timing-windows.js` (2 and 4 days) |
| Copy across all 20 plants copy modules | All flattened by the `awk` reader. An in-process import would be exact |
| Page order from `flow.js` | 14 pages, same order at both commits. Section ids changed (9 sections became 5) |
| Gates from obligations | 7 gates found across 4 pages at both commits. 2 are page-level and became `next:` rules |
| Commodity details | Wrongly placed in the line: it is a sub-page reached from the list, not by Continue |
| Arrival status, commodity type merge | Clean. Designer edit kept |
| Declaration merge | Clean, designer bullet kept. Engineering's visible changes (small checkboxes, hidden legend, bold date) were never in either export |
| Origin page copy merge | 1 conflict: engineering removed the hint the designer had reworded, and renamed the placeholder |
| Origin template merge | Clean. Designer paragraph kept; engineering's hint removal, new placeholder and new `saveActions` call taken |
| `journey.yaml` merge | 1 conflict, caused only by section comments the exporter wrote. Clean once they were left out |
| Vendor-branch `git merge` | Same result as the per-file merges, with the base held by the branch |
| Real dashboard rewrite (257 changed lines) against engineering's change (21 lines) | 1 conflict block in the template and 1 in the copy |

### What the probe proves and what it does not

| Proved | Not proved |
| --- | --- |
| Words, order and page-level gates can be read from source with no server | That ported templates render in the light tool. The repos' own tests render them with plain Nunjucks, but my run was refused |
| A three-way merge keeps designer edits and takes engineering's | Where a ported page's view model comes from |
| Conflicts land where a designer meets a real change | That a designer can resolve a template conflict |
| Markdown pages silently drop engineering's markup changes | How often that matters across a year |

Since 13 October, every one of the 19 plants features with a template had a template or copy change on `main`. A prototype cut then would have 19 pages to refresh.

## Cost

5 increments, each a pull request with tests.

| Increment | Scope | Risk |
| --- | --- | --- |
| 1. Export words and flow | `tim prototype export`: import the set in-process, write `journey.yaml`, markdown pages, `text:` blocks and `export.lock.json`. A sample-arguments file per journey for function leaves | Low. Reading is proven |
| 2. Port the real chrome | Copy the 5 shared partials, 3 custom macros, 2 animals globals, the MoJ date picker and client JS into the light tool, behind a layout shim. Copy the complex templates | Medium. The real partials change often (`saveActions` changed its signature in the probe window) |
| 3. View models for ported pages | Record `(template, context)` pairs while `happy-path.json` drives the real app in stub mode, and save them as fixtures the pages render with | High. Untried. It needs the real app running, so the exporter is no longer purely static |
| 4. Data and scenarios | Copy `_capture` fixtures and stub data, turn `happy-path.json` into `preview.data` and `scenarios`, keep real slugs | Low |
| 5. Refresh | `tim prototype refresh`: the vendor branch, a plain-words report of what came in, what clashed and what exists only in the prototype, and the openspec note per page | Medium. Conflict reports need care to be readable by a designer |

An optional sixth increment brings back the parity page-model extractor to diff prototype traces against real ones.

### Ongoing maintenance

- The exporter depends on the real app's internal shapes: `flow.js`, `page.js`, copy modules, obligation helpers and template conventions.
- In the 2 months probed, plants removed `run.js` (where the opening order lived), regrouped its sections and changed a shared macro's signature.
- Live animals changes screens about 5 times as often as plants, so germinal products will too.
- Every such change is exporter work for an engineer, not a designer.

## Risks

- **Two thirds of the pages need a ported template and a view model.** Without increment 3 they are pictures, not pages, and the pages designers change most are among them.
- **Silent loss on markdown pages.** Engineering's markup changes never arrive, so a designer believes a page is current when it is not.
- **No behaviour.** Validation, narrowing, search and upload are controller code. The prototype will accept answers the real service refuses.
- **Coupling to internals.** Each refactor of the real frontend can break the exporter, and the light tool's copy of the real chrome has to move with it.
- **Template conflicts are hard for designers.** A rewrite of a complex page, like the real dashboard, conflicts with almost any engineering change to it.
- **Function leaves and slugs need hand-kept maps** (sample arguments; slugs such as `commodities/details` that are not page ids).
- **Germinal products is on a branch,** so its exports point at a ref that will disappear on merge.
- **Not proven to render.** The probe could not run Node.

## What it is like for a designer

Good:

- A full journey from today's `main` in one command, with real words, real stub data and real scenarios.
- Editing words and simple pages is markdown, the NRF experience.
- The screen wall, flow diagram, variants and handoff tags all work on the exported journey.
- Refresh is one command, and most of it lands with no questions.

Hard:

- The pages they most want to change are Nunjucks files with a view model they cannot see.
- A conflict in a template needs a developer or Claude to resolve.
- Nothing warns them when their design breaks a real rule, unless they read the openspec note.
- They cannot tell which pages are exact and which are approximate unless the tools page shows each page's tier.

## Calls I made

- I used `09f1fed` as the old export, because it is the last `main` merge before both plants design releases were cut.
- I made the designer edits myself, plus one real one from the plants prototype, to test the merge.
- I treated the confirmation and commercial transporter details pages as borderline markdown: only a notification banner stops them.
- I recommend a vendor branch over storing the base export in a folder, because git then handles new, deleted and renamed files.
- I recommend leaving volatile comments, such as section names, out of exported files. They caused the only avoidable conflict.

## Sources

- Probe scripts: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/static-export/bin/`
- Exports: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/static-export/export-old/`, `export-new/`, `designer/`, `merged/`, `vendor/`
- Real dashboard merge: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/static-export/real-merge/`
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/flow.js`
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/obligations/sections/arrival.js`
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/` (commodity-type, arrival-status, declaration, origin, dashboard)
- `trade-imports-plants-prototype` commit `ce34385` (designer dashboard) and `src/server/app/sets/plants-working/release.json`
- `trade-imports-animals-frontend` branch `feat/EUDPA-854-design-release-2-1-germinal-products`, `src/server/app/sets/germinal-products/`
- `content-driven-prototype/content/README.md` (page types, blocks, `journey.yaml`, variants)
- `trade-imports-workspace/openspec/specs/plants/journey-pages/`
- Ground notes in `../ground/`
