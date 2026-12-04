# Consistency Check: trade-imports-workspace

**Ticket:** EUDPA-824
**All repos in scope:** trade-imports-animals-frontend, trade-imports-ins-tests, trade-imports-workspace
**PR:** #381 | **Commit:** c0fc04a

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| Coverage links to renamed or deleted frontend tests | frontend renamed or deleted 14 `transporter-filter.test.js` titles and 2 `rows.test.js` titles | ✅ every surviving link resolves; no link to a removed title is left (searched all removed titles under `openspec/coverage`) | CONSISTENT |
| Coverage links to new tests | frontend (unit, fit) and ins-tests (e2e) titles | ✅ every new title is linked, verbatim | CONSISTENT |
| Page size eight | frontend `TRANSPORTERS_A_PAGE = 8`, ins-tests `TRANSPORTERS_A_PAGE = 8` | ✅ REQ-TRANSPORTER-011 "eight a page" | CONSISTENT |
| Signed-off page contract | frontend `transport/page.js` keeps `maturity: 'agreed'` on `transportersPage` | ❌ `**Maturity**: agreed` is kept, but SCN-002-C and SCN-002-D lost their `**Signed off**` lines, and SCN-011-A..E and SCN-006-B were added with none | INCONSISTENT |

## Missing Changes

- **Signed-off dates (Must).** `.claude/rules/signed-off-pages.md` defines a signed-off page as `maturity: 'agreed'` in `page.js`, the same level on the spec's `**Maturity**:` line, and a `**Signed off**: <date>` on every scenario in its contract. The ticket's AC adds: "A person has agreed the changes to the signed-off transporter page spec, and the changed scenarios carry a new **Signed off** date". As written, 8 scenarios in `openspec/specs/live-animals/journey-pages/transporter/spec.md` have no date: 002-C (line 80), 002-D (93), 011-A (120), 011-B (129), 011-C (135), 011-D (143), 011-E (149) and 006-B (207). Meanwhile the frontend's `page.js` and the spec's line 5 still claim `agreed`. Either a person signs off, and each of those scenarios gets `**Signed off**: <date>` before merge, or the page and spec maturity drop below `agreed` in both repos, on one branch name, until they do. Leaving the gap merges a page that the rule's own definition does not count as signed off.

## Unique Changes

- REQ-TRANSPORTER-011 and SCN-006-B are new. Both are backed by frontend and ins-tests tests, as the ticket scope asks.
- REQ-TRANSPORTER-006's name and body gain "with paging shown", and its coverage drops from `full` to `partial` because 006-B is only partially proven. This is honest and intended.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `openspec/coverage/live-animals/journey-pages/transporter/coverage.json:243-245` | SCN-TRANSPORTER-002-C stays `"coverage": "full"`. Its new Then, "the first eight of the matches are shown from the first page, and the pagination is updated to match" (spec lines 88-90), is backed only by `partial` tests: the unit test `Should show the first eight transporters matching across every page…`, the fit test `searches every page and pages the matches from the first page` and the e2e test `searches the transporters on every page…`, each marked "not red-probed yet". The scenario level claims more than its evidence for that Then. | The scenario's coverage level matches the weakest Then's evidence. | Set 002-C to `partial`, and REQ-TRANSPORTER-002 to `partial` with it, until one of those tests is red-probed. Or red-probe the unit test and mark it `full`. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `openspec/specs/live-animals/journey-pages/transporter/spec.md:79` | Scenario name "Typing narrows the list in place with bold matches and an announced count" | The list is now narrowed by the server. The browser fetches and swaps in a new results region, paged at eight across every transporter. "In place" still holds for "no reload", so the name is only loose. | The name states the new behaviour, or this is noted as accepted wording when the person signs it off. | "Typing narrows the list across every page, with no reload, bold matches and an announced count" |

Searched `openspec/specs/**`, `docs/**` and `docs/best-practices/**` for `filter(s) in place`, `hides rows`, `filtered out of view`, `whole list`, `one page`, `shown count`, `transporter-filter`, `eight a page` and `8 a page`. The only hit outside the changed lines is the scenario name above. `openspec/specs/live-animals/addresses/spec.md` and `ins/transporters/spec.md` make no claim about the transporter list being on one page.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 3 inconsistencies found
**Summary:** The coverage links match the frontend and ins-tests exactly. But the spec keeps the page `agreed` while 8 of its scenarios carry no `Signed off` date, against the frontend's `maturity: 'agreed'` and the ticket's AC, and SCN-002-C claims `full` coverage for a new Then backed only by partial tests.
