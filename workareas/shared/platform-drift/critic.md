## Critic's notes

The coverage holds. Seven direction calls hold against the clones, plus two smaller ones. The main problems are the catch-up plan's arithmetic, work from several themes that no wave picks up, one wrong "no change to plants" claim, and missing safeguards: signed-off pages and the openspec catch-up.

### 1. Is every path accounted for? Yes

- I listed every tracked file that differs between the two clones outside `src/server/app/sets/`: 126 animals-only, 24 plants-only and 273 that differ, 423 files in all. Every one matches a theme path, either exactly or under a theme directory such as `dev-tools` or `services/transporters`.
- The 35 themes hold 374 paths. No path is in two themes, and every theme path has a real difference behind it.
- The direction, category, action and effort tables each add up to 374.
- **Correction:** a reader cannot rebuild the 374 from what is on disk. The batch files use bare names in places (`index.js`, `README.md`, `client.test.js` in `b102.md`). The 106 skeptic corrections are not saved anywhere. Write `workareas/shared/platform-drift/records.md`, with full paths and the corrected values, before anyone is shown the proposal. Section 8 asks the user to do this, but the workflow should do it.

### 2. Spot-checks of the direction calls

| Claim | Evidence in the clones | Verdict |
|---|---|---|
| `notInUnionOf` refuses a blank value in animals but not in plants (T06) | animals: `isOutsideUnion(value, …)`; plants: `!currentValues().includes(value)` | Holds. **But the risk is overstated.** No file under plants' `sets/` calls `notInUnionOf`. Only animals' `commodities/identifiers.js` does. Plants journey behaviour cannot change, so T06's risk is Low, not Medium, and A4 does not need a plants E2E run for it. |
| Plants' submit sends no token (T13) | plants `write/submit.js`: `records.submit(journeyId, actor)`. Plants `real/lifecycle/transition.js` line 15: `submit = (journeyId, actor)`. Plants-backend `origin/main` `NotificationController.submit` takes no token. | Holds. Plants' real `copy(journeyId, concurrencyToken, actor)` against stub `copy(journeyId)` also holds. Small slip: plants' `stub/marshal/document.js` and `list-item.js` do mention `concurrencyToken`. The claim is only true for the stub's lifecycle and store. |
| Plants never declares `givenAgainOnCopy` (T15) | No file in plants `src` mentions it. | Holds |
| Plants is ahead on `templateMacros` (T21) | No file in animals `src` mentions it. | Holds |
| Animals never took the `submittedAt` fix (T17) | animals' real `list-item.js` line 8 is `submittedAt: null`. Plants sets it when the status is SUBMITTED. animals-backend `main` already sends `submittedAt` (`NotificationRepository` projection, `NotificationAggregate`). | Holds. The port needs no backend change, so A3 is frontend only. |
| Animals' `test/fixtures` has only two files (T07) | animals: `index.js` and `second-set.js`. Plants adds bindings, flow, obligations, pages, reference and values. | Holds |
| Plants has no `lib/object.js` (T04) | plants `lib/` holds `answered.js`, `http-status.js`, `path.js` and `validate/` | Holds |
| Plants locks task rows (T19) | `rowGatePasses` appears once in plants' `navigation.js` and not at all in animals' | Holds |
| Plants has no `moreThanOne` or `allowListedPairs` | No match in plants `src` | Holds |

### 3. Concrete corrections

1. **The PR arithmetic in section 5 is wrong.** The tables have 16 rows (A1–A4, B1–B3, C1–C5, D1–D4), not "about 18". By size they are 7 large (A4, B1, B3, C1, C4, D1, D2), 7 medium (A3, B2, C2, C3, C5, D3, D4) and 2 small (A1, A2), not 4, 9 and 5. Counted per repo the number is higher: C1 touches 3 repos, and A1, B2, B3, C2, C3, C4, D1, D3 and D4 each touch 2. Fix the numbers, and rework the time estimate to match: 7 large rows, not 4.
2. **The journey-leak counts in section 3 do not match each other.** "About 70 records are live-animals content in shared folders" does not fit the tables: 25 journey leak, 24 to move into the set, and T30 plus T31 together hold 34. Use one number and say where it comes from.
3. **D2 is wrong to say "No change to plants".** Plants also keeps a mapper in the shared folder: `services/persistence/records/notification-mapper/index.js` and its test. A "set-owned mapper hook" therefore moves plants' mapper into `sets/high-risk-plants` too. D2 has to cover both repos on one branch name, with plants as the canary. The same applies to making document upload an optional capability, because `server.js` is a platform file in both repos.
4. **The `$HOME` path is not an animals-plus-plants fix.** All 8 sonar-integrated repos have `bash $HOME/git/defra/trade-imports-workspace/tools/sonar/sonar-push-check.sh` (I counted the 8 in `repos/*/.claude/settings.json`). Plants has no such line, because it still has the Vortex hook. Fixing it in two repos would create new drift between the 8. Take it out of A1 and make it a separate canary-first workspace change (rule 7). Port the hook to plants as animals has it now, so it matches the other 7.
5. **Work from several themes has no wave.** Each of these needs a slot, or a "folded into X" note:
   - T06: delete `maxDocuments` in animals, and send the neutral doc wording back to animals. A4 is plants only.
   - T17: move the commodity label into a set hook. That needs T30, so it belongs in D2, which does not list it.
   - T19: the "port animals' navigation to plants" outcome has no slot. D1 only covers the set-option outcome.
   - T20: the title-suffix test to animals.
   - T22: search-fold names and README to animals.
   - T23: delete plants' dead notification-list CSS, and add the stylelint rule.
   - T24: `use-ins-frontend-base-url` to animals.
   - T25: the doc comment to animals.
   - T27: the stricter assertions to plants, and lining up how the create route is registered. A3 takes only `auth/page.js`.

   C5 and A3 each cover one repo, so the reverse halves of these themes fall through. Add a C6 (animals) or make C5 cover both repos.
6. **The dependency list leaves out two edges the themes declare.**
   - T28 depends on T08 and T13, so D3 also needs B2 and C1, not just D2.
   - T26 depends on T09. C5 follows B3 only because the waves run in order. Say so.
   - A3 takes `submittedAt` from T17 in wave A, although T17 is listed as needing 16 and 30. State that the `submittedAt` part does not depend on either.
7. **B1 has to wait for decision 2.** Neutral fixtures are an open decision, and animals' `test/fixtures/index.js` says binding to live-animals was deliberate. The plan schedules B1 straight after A4 anyway. Mark B1 as blocked until decision 2 is made. If the answer is no, T07 needs a fallback.
8. **The proposal never mentions signed-off pages.** Animals has 6 feature folders at `maturity: 'agreed'` (transport, additional-details, commodities, import-reason, documents, origin). They back 11 `**Maturity**: agreed` specs under `openspec/specs/live-animals/journey-pages/`. Plants has none. These animals-side changes reach agreed pages:
   - D2 moves transporters, the transporter filter, document uploads and the region-code prefix used by the origin page.
   - D1 replaces `secondary` with `buttonsAfterPrimary`, which changes the save actions on every page.
   - C4's message-code scheme changes error text if animals moves to `number.range` or `required`/`unknown`.
   - T26 may change the UK's place in the origin country list.
   - A3 removes the `storedAnswers` alias, which nine live-animals readers use.

   Each of these PRs must either change no behaviour on those pages, with the linked tests unchanged, or go through `.claude/rules/signed-off-pages.md` (rows held as drafts with a person's approval). Add this to the risk column and to decisions 7, 8, 10 and 11.
9. **No proof column mentions the Behaviour Spec.** C1 (stale submit refused), C3 (what a copy contains), T19 (row locking), T26 (country order), C4 (error messages) and D1 change behaviour that `openspec/specs/high-risk-plants` or `live-animals` describe. Rule 2 and `frontend-change` expect the workspace `openspec/` change, with its coverage entries, on the same branch name. Add "openspec spec and coverage updated; `tim spec lint`" to those rows. Otherwise `spec-catchup` will find the drift later.
10. **"Plants first as the canary" sits oddly with the hypothesis.** Many rows are ports from animals into plants. For those, animals is where the change was already proven and plants is the only target. The canary rule only matters for rows that change both repos: A1, B2, B3, C4, D1, D3 and D4. Say that, so nobody reads it as "plants must merge before animals" for A3 or B1.

### 4. Stopping it recurring (option B)

It is broadly realistic, and some pieces already exist. Both repos are public and both already call shared workflows from `DEFRA/trade-imports-workspace` (`e2e-tests.yml@main`, and `publish-branch.yml` in plants), so a reusable drift-check workflow fits the existing pattern. Some caveats:

- **A hard-fail check sits badly with one-merge-at-a-time.** Both frontends deploy on merge and dev runs one instance per service, so paired PRs cannot merge together. They merge one after the other, about 20 or more minutes apart. Between the two merges, the sibling's `main` differs, and every other open PR in the sibling repo goes red. Start in report-only mode, comparing against the sibling's same-named branch and otherwise reporting without failing. Give it a recorded way out: a label plus a ticket for "port to sibling pending". Only then make it fail.
- **A platform fix in one repo now costs two PRs.** Say this plainly to the team, because it is the real price of option B. Without the escape hatch, people will route round the check.
- **The prototype is a third copy of the platform.** `trade-imports-plants-prototype` takes plants' platform through `sync:upstream` and `overrides.json`. The manifest and `tim platform drift` should name the prototype as a consumer. Otherwise the original problem, the prototype falling behind, stays outside the check. The proposal's "the prototype's own sync problem is a separate job" is true for the fix, but not for prevention.
- **`tim platform drift` should compare the `repos/` checkouts after a fetch** (`git show origin/main:<path>`), not call the GitHub API, to stay within rule 8. Adding it to the digest means editing the `nightly-digest` skill. That is allowed, but it must be listed as work.

### 5. Open questions

1. Plants-backend capacity for C1 and C2: is there someone, and does C3 wait on both of them, or only on decision 4?
2. Does any plants E2E in `trade-imports-ins-tests` rely on rows being locked, plants' current `requiredOneOf` message text, or the UK coming first? Those tests have to change in the same PR, on the same branch.
3. Should the `$HOME` push-check path be fixed across all 8 repos now, as its own change? It is not drift between these two repos.
4. The proposal leaves `dev-tools` (animals-only, adds a `mongodb` dependency) in "per-repo identity". Should it move to the tests repo or `sets/live-animals` with D2, so the platform `package.json` stops differing?
5. If option B's check goes in, which repo is the reference when both sides change the same platform file in the same week?
