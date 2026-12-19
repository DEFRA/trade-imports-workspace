# Engineering judgement: the recommended combination, plants prototype lite and the plan's bridge

What this is: an engineering lead's score of three ways to start a prototype from the real service's main and keep it honest.

Written 10 December 2026. Read at `trade-imports-plants-frontend` `origin/main` `05cad0c`, `trade-imports-animals-frontend` `origin/main`, and `trade-imports-plants-prototype` `origin/main`.

The criteria: honest to the real service, catches impossible designs, cheap to keep up as the real apps change weekly, works for plants and germinal products, not a second product, hosts safely on CDP.

## Summary

| Candidate | Score | In one line |
|---|---|---|
| **Recommended combination** (`options.md`) | **6.5 of 10** | The right shape. Unproven, and its hosting story clashes with a deliberate security guard in both frontends |
| Plants prototype lite (`options/plants-prototype-lite.md`) | 5.5 of 10 | Most honest for plants. Germinal products needs a second copy-of-frontend product, which fails the brief |
| The plan's bridge (`plan.md` increments 9 to 11, as it stands) | 5 of 10 | Safest to host. Least honest: a mostly-custom export that starts drifting the day it is written |

**Verdict:** back the combination, gated on the spike, with the conditions below. The spike's pass list needs two more checks: one origin's cookies (step 3) and a hosting route that keeps the production guard.

It rises to about 7.5 if the spike passes with those additions.

## The finding that matters most: stub mode is refused in production on purpose

Both real frontends refuse stub mode when `NODE_ENV=production`:

- `trade-imports-plants-frontend/src/server/common/services/mode.js`: "Never honoured in production: stub mode hands a session to any unauthenticated caller with no identity provider involved."
- `trade-imports-animals-frontend/src/server/common/services/mode.js` has the same guard.
- The plants prototype gets round it only by overriding `mode.js` in its own copy (`trade-imports-plants-prototype/src/server/common/services/mode.js`, an `ours` file).

The combination's answer is to run the published image with `NODE_ENV=development`. On a hosted copy that also changes, by default (`trade-imports-plants-frontend/src/config/config.js`):

| Setting | Under `development` |
|---|---|
| Session cookie `secure` flag | Off |
| CSRF cookie `secure` flag | Off |
| Secure context headers | Off |
| Log redaction of `authorization` and `cookie` headers | Off |
| Log format | `pino-pretty`, not ECS |
| Session cache | In memory, not Redis |
| `/call-counts` endpoint | On |

- Each has its own env var, so a hosted copy can set them back. None of that is in the paper.
- The "fallback: build a stub-mode image in each frontend's CI" is a second image per frontend. That is a small second product, and it still needs `NODE_ENV` off `production`.
- The plan says "hosting on CDP". The paper's hosting risk is "Unknown" and its fallback is two Node apps in one container. That container would bundle a pinned frontend build (Node 26, webpack) inside the light tool's image.

**What I'd accept:** the real app is never reachable except through the light tool's password. Every `development` default above is set back explicitly in the hosted config. CDP is asked before the base increment, as the paper already says. The spike adds one check: a hosted-shaped run with those settings.

## Scores against the criteria

| Criterion | Combination | Lite | Plan's bridge |
|---|---|---|---|
| Honest to the real service | 8. All 44 screens real until taken. Taken pages still meet real validation through write-through | 8. Real code on every page, taken pages included. Plants only | 4. Only 2 of 13 germinal flow pages export cleanly; the rest are custom pages with guessed context. Real validation is gone for designers |
| Catches impossible designs | 7. Real refusals and guards on every page; "not built yet" kept apart from "refused" | 7. Import resolver, collects diff, page-model diff | 4. Flow diff and DISTIL, after handoff |
| Cheap to keep up | 6. One contract surface, but it moves about twice a week. 8 increments of new machinery | 4. A weekly sync per prototype, about 26 patched seams each, one owner | 5. The exporter reads gate `.metadata` and task rows in two hand-synced engines |
| Plants and germinal products | 8. Nothing per frontend beyond a contract test; germinal pins its branch | 3. Germinal needs a second copy-of-frontend prototype (Large, high risk) | 6. Works for both through tim, but waits for germinal to merge |
| Not a second product | 5. No second frontend copy, but proxy, write-through, ledger, merge, adopt and a view-model read is a real system | 2. The animals twin is a second product by definition | 7. A tim command and a contract test per frontend |
| Hosting and security on CDP | 4. See above: works against a deliberate guard; two processes; unknown platform answer | 6. The plants prototype already deploys on CDP. The twin doubles it | 9. The light tool alone, behind a password, with no stub sign-in hosted |

These are not averaged. The headline scores weigh honesty and upkeep highest, because that is what the study is for.

## Claims checked against source

| Claim | Where | Holds? |
|---|---|---|
| Stub mode is off when `NODE_ENV=production` | `mode.js` in both frontends | Yes. And it is a stated security guard, not an accident. The paper treats it as a config detail |
| `NODE_ENV=development` turns on Nunjucks watch and no-cache | `config.js` lines 318 to 329 | Yes |
| Stub sign-in reads `organisationId` from the query | `stub-sign-in.js` line 37, plants and animals | Yes, both |
| The real app serves `/public/{param*}` and `/auth/*` at the root | `co-residency.test.js` lines 456 to 503 | Yes |
| Pages render through `@hapi/vision` | plants `package.json`: `@hapi/vision` 7.0.3 | Yes. Whether `response.source.context` is readable in `onPreResponse` is untried |
| The request contract changes about twice a week | 151 plants commits since 10 October | Consistent. 19 touched `paths.js`, `auth/`, `navigation.js`, the layout, save actions, set context or the entry guard. That file set is wider than the contract, so 16 is plausible |
| Germinal products is on an open branch | `origin/feat/EUDPA-854-design-release-2-1-germinal-products` in the animals frontend | Yes |
| Both frontends carry crumb and concurrency token the same way | `concurrencyToken` in `engine/journey.js` in both | Yes, by name. Not walked in animals |
| Plants prototype is hosted on CDP today | `.claude/rules/nightly.md` lists it as a repo that deploys on merge | Yes. Lite's hosting has precedent; the combination's does not |
| "Take" in lite renders the real template | Not re-checked | Taken from `judgements/README.md` |

## Concerns about the combination

1. **Nothing has run.** Every figure is a projection from one 20 November trace. The spike is the whole case.
2. **Placeholders can pick a branch.** Branching lives in obligation gates (`applyTo`). A placeholder committed for a removed required question that a gate reads decides which pages follow. The ledger line "answered by the prototype" does not say which branch it forced.
3. **The view-model read puts prototype code in the real frontends.** An `onPreResponse` hook that returns view context as JSON is a new stub-mode endpoint in two production services. The plan rejected graft partly for changing the real service for a prototype goal.
4. **Write-through is a small integration engine.** Background GET for the concurrency token, crumb relay, 302 rewriting, refusal parsing into a Kit page's fields. It is the highest-risk row and has no fallback inside the combination: failure drops back to the plan's exporter.
5. **Step 3 is not in the pass list.** Kit session and password cookies beside four real cookies on one origin is a prerequisite for step 2, not a nice-to-have.
6. **Contract churn breaks every overlay at once.** One fix mends them all, but a research round on a pinned image is the only shield. The contract test in each frontend must land before the base merges, not with "Take a page".
7. **`adopt` is scope creep inside "Take a page".** Matching content pages to real URLs by heading and fields is its own risk. It belongs in its own row, after Pilot A's round.
8. **Two processes and Node 26 for designers.** The real app needs Docker or Node 26 and a webpack build. Claude Code on the web may run neither.
9. **Mixed govuk-frontend versions.** Plants is on `^6.6.0`; the Kit pin follows it, but the animals frontend must be checked too.
10. **In-memory data.** A hosted crash loses every participant's notification mid-session.

## Concerns about plants prototype lite

1. The animals twin is a second product, gated on germinal merging, with Sam as sole owner of both.
2. Weekly syncs with about 26 patched seams each, twice over. Sync #35 needed an engineer for 87 files.
3. Shared obligation ids across co-resident sets are unproven.
4. Designers still change real JavaScript through Claude, which is why they left it.

## Concerns about the plan's bridge

1. An export is stale on the day it is written, and the taken-or-not distinction is lost: all 44 screens become designer-owned copies.
2. The exporter couples tim to the internals of two hand-synced engines (gate metadata, task-row rules).
3. Real validation, guards and obligation branching are gone for designers. Impossible designs surface only at DISTIL.
4. Increment 13's "real frontend in stub mode" check is untested and meets the same production guard as the combination.

## Conditions for backing the combination

| # | Condition | Before |
|---|---|---|
| 1 | The spike passes on 1, 2, **3**, 4, 5, 6 and 7 | `inc-008` is rewritten |
| 2 | The spike runs one hosted-shaped start: secure cookies, secure context, log redaction and ECS set back by env var, real app reachable only through the Kit password | `inc-008` |
| 3 | CDP platform answers how a two-process or bundled service is hosted, and accepts stub sign-in behind a password | `inc-008` |
| 4 | A placeholder is refused for any field an `applyTo` gate reads. That page is listed "needs a person", not silently answered | `inc-018` |
| 5 | The view-model read is a separate decision, not part of the spike's pass. If built, it exists only under `isStubMode()`, with a test that it is absent when `NODE_ENV=production`, and follows the workspace merge rule | `inc-022` |
| 6 | The contract test lands in both frontends, and the animals second owner is named | `inc-008`, not `inc-018` |
| 7 | `adopt` moves to its own row after Pilot A's round | `inc-018` |
| 8 | The germinal branch publishes a tagged image, or the base can run from a checkout | Germinal canary |
| 9 | A prototype always runs on a pinned tag. No floating `latest` | `inc-008` |

## Calls I made

- **Scores weigh honesty and upkeep over hosting.** The bridge would win on hosting alone.
- **I scored the bridge as increments 9 to 11 only,** not the whole plan. The light tool, lift and pilots are shared by all three.
- **I did not rerun the earlier judges' scores.** Proxy overlay at 7 and lite at 6.5 were for single options. Lite drops to 5.5 here because "not a second product" and "both journeys" are now explicit criteria.
- **I treated the production guard as a security finding,** not a config detail, because the code comment says it is one.
- **I did not check the animals frontend's request contract by walking it.** Only the names match.
