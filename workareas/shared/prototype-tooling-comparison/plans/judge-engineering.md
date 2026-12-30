# Judgement of the three plans: engineering view

What this is: the engineering judge's verdict on the three candidate plans, `bridge.md`, `fork.md` and `graft.md` in this folder.

It is saved as the judge returned it, in the workflow run that wrote `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plan.md` on 10 December 2026.

The words are the judge's own. Only the layout is new.

Later corrections the judge did not have:

- "Carried to plants by the existing engine sync" overstates the sync. It is a manual port, last recorded on 10 September 2026 (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/README.md`, "Engine sync"). The final plan puts the exporter in tim instead (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plan.md`, increment 8).
- "6 of 13 plants pages generate cleanly" is plants only. Germinal products has its own figure (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, "Germinal products in the real animals frontend").

## Scores

| Plan | Score | File |
|---|---|---|
| Bridge | 7.5 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/bridge.md` |
| Graft | 6 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/graft.md` |
| Fork | 5 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/fork.md` |

## Bridge: 7.5 of 10

### Strengths

- The only plan that answers all three engineering tests together.
- Honest: designers start each release from an as-built copy of the real journey, which is regenerated from the real app (exporter reads flow.js, gate .metadata and copy.en.js). A release records its base commit, so drift shows when the real service moves.
- Handoff is clean and narrow, and its 'Is the bridge realistic?' table matches our-setup.md section 3: 6 of 13 plants pages generate cleanly, and only words compile back.
- Words come back as a patch through frontend-change, so the full verification ladder runs. Flow changes come back as a plain-English diff fed to the build loop as requirements, and maturity and signed-off dates are read into handoff state.
- Maintenance: the exporter lives in the shared journey platform, carried to plants by the existing engine sync (notes/ours-real-app.md, 'The animals twin'), with a test in each frontend's CI. A content-format version is pinned, and extensions sit in separate files so upstream merges stay small.
- Two pilot gates with real stop rules: if Pilot A fails, increments 1 and 2 are the whole cost.
- Pilots on germinal products, where the designers and engineering both are now.
- Its claims check out against their-setup.md (Kit 14, 32 engine commits behind, answerLabels bug, ELK CDN) and feature-comparison.md.

### Weaknesses

- It still forks an engine and extends it with date, reveal, task list and add-another. That is the same second-product cost as the fork plan, and add-another is a new list concept for their engine.
- Pilot A waits on all four page types, including the riskiest one.
- The work around the journey (dashboard, address book, templates, sign-in) is a single 'custom pages' row. The fork plan rightly calls this the highest risk and most of what designers change today.
- The exporter adds prototype-serving code to the real platform: a real-app change that needs its own owner.
- Words-back depends on the source map, which breaks when a designer splits or merges pages, and the plan does not say what happens then.
- Retiring the plants prototype loses real validation and back links for designers. The plan says real-app stub mode covers this for engineers but does not test that claim.

## Graft: 6 of 10

### Strengths

- The most honest to the real service: designers work on the real code, validation, Welsh and obligation flow, so 'the next page is already there'.
- The engineering detail is the strongest of the three. Preview through a throwaway session fixes their keepSampleAnswers weakness. Error states come from submitting blank through the real Joi validation.
- 'Changed since handoff' watches the feature folder, flow and obligations, not just the words. Handoff ties into maturity and the signed-off check (.claude/rules/signed-off-pages.md).
- Increment 1 fixes real breakage first: Pages publishing has failed since 28 October behind continue-on-error, the sync is 52 commits behind, and the settings call deleted hooks.
- The tools hub has no CDN and lazy-loads from the start.
- It names a second owner for the loader, and proposes a shared tools package where each engine supplies an adapter (toFlowJson).

### Weaknesses

- It bets on the base designers have not adopted: 1 designer, 5 commits, last on 2 November, against 86 commits by 3 designers on Heroku (our-setup.md). The plan rates this risk as High itself.
- It keeps the 59,200-line designer layer and the weekly sync, which has needed a 568-file repair. This is the costliest option to maintain, and the prototype stays a second product Sam owns.
- Its riskiest increment changes the real plants frontend's copy format for a prototype goal. That is engineering churn on the live service, and words with arguments become placeholder functions.
- One claim is wrong: about 100 files call copyFor, but a grep of repos/trade-imports-plants-frontend/src finds 39.
- Its scope is plants only, so live animals, germinal products and the cross-journey dashboard stay on Heroku, which is where the designers are.
- Flow and new pages still need Claude and about 9 files, so the headline NRF benefit is not delivered.

## Fork: 5 of 10

### Strengths

- The strongest fit for how designers work: markdown and YAML, Claude Code on the web, a live URL. This matches the evidence that designers pick speed and agents (our-setup.md section 7, NRF's 141 copy-only commits).
- Its 'What is lost' table is candid: no Welsh, no real validation, no obligation flow, no applicable patch, and only words carry across.
- It spots the risk the other plans underplay: increment 5, the work around the journey, where designers make most of their changes today.
- It has sensible engineering hygiene: publish waits for tests, one live version per journey with old versions as tags, a sampled postcode dataset instead of all 122 MB, both NRF agent guard hooks, and engine fixes (answerLabels, fail-open conditions) sent upstream.
- Its pilot criteria are concrete and include logging every time a designer needed a developer.

### Weaknesses

- It fails the honesty test by design. Nothing ties the prototype to what the real service does or can do.
- There is no as-built import, so designers start from Heroku's views, not today's service. There is no drift measure and no flow diff.
- Handoff gives developers frozen URLs and handoff dates, and developers rebuild everything, as they do from Heroku today.
- Maintenance is the heaviest of a second product. The team forks an engine, then builds dates, reveals, look-ups, a postcode finder, a task list, add-another, and hooks for the dashboard, address book and templates. NRF's hooks run to 642 to 2,321 lines per journey.
- Three of its eight increments are rated large or high risk.
- Increment 7 generates plants once, with a one-off generator, and the result cannot go back.
- The plan ignores the platform's gate .metadata, maturity and signed-off data, which the bridge plan shows can be read mechanically.

## Recommendation

Recommend the bridge plan (`workareas/shared/prototype-tooling-comparison/plans/bridge.md`).

- It is the only plan where the prototype starts from what the real service does today, which comes from the as-built exporter.
- Handoff becomes real work in the systems we already run. Words come back as a patch through frontend-change, flow comes back as requirements for the build loop, and handoff dates connect to maturity and signed-off pages.
- It is also the only plan that stops cheaply if designers reject the tool, through Pilot A.

Before starting, fix three things in it:

1. Move Pilot A earlier. Run it after date input and conditional reveal only, and build task list and add-another after the pilot passes.
2. Add an explicit increment for the work around the journey, taken from the fork plan's increment 5: the dashboard, address book, templates and Defra ID sign-in.
3. Name an owner for the exporter in the real platform. Write down what words-back does when a designer splits or merges pages: the plan should flag the page for a person, never guess.

Keep the plants prototype's weekly sync running until Pilot B passes, as the bridge plan already says.

## What to take from the other plans

From the graft plan (`workareas/shared/prototype-tooling-comparison/plans/graft.md`):

- Repair now, whatever plan wins:
  - stop the silent GitHub Pages failure (continue-on-error in trade-imports-plants-prototype/.github/workflows/check-pull-request.yml)
  - merge or close sync pull request 42
  - remove the deleted Sonar hooks from the prototype's settings
  - correct 'not deployed yet' in trade-imports-plants-prototype/PROTOTYPE.md
- Preview through a throwaway session, so a shared link never overwrites the visitor's answers (their keepSampleAnswers bug). Send the fix upstream.
- 'Changed since handoff' that also watches journey.yaml rules and conditions, not just the page markdown. Compare contents, not commits.
- Error states made by submitting blank through validation, rather than written by hand.
- Copy variants that the loader refuses when their keys differ from the original.
- Lazy loading on the screen wall from the start. A flow diagram with no CDN, using our service map's fixed-grid layout or a vendored ELK.
- A second named owner for any code that lands in the real platform.
- A shared tools package with a small adapter per engine (pages, flow graph, preview URL), offered to the NRF team. Their toFlowJson already fits it.
- A monthly scheduled comparison of their tool files against ours, with credit in each copied file's header.
- A 'Ready for development' table on the wall, with frozen pictures.

From the fork plan (`workareas/shared/prototype-tooling-comparison/plans/fork.md`):

- Treat the work around the journey (dashboard, address book, templates, sign-in) as its own high-risk increment. Keep its words in markdown so content designers still own them.
- One live version per journey. Old versions are handoff tags and frozen copies, not copied folders. This avoids NRF's 23-page and 373-line drift between versions.
- Publish waits for tests, even though content goes straight to main.
- Fix answerLabels so one journey loads on its own, add shape checks so condition typos fail closed, and send both fixes upstream.
- Load a sampled postcode dataset, not the whole 122 MB.
- Take both NRF agent guard hooks: one asks before changing shared copy, the other before editing an old version.
- Add axe to the smoke test, and an 'as built' note per page from a front-matter field.
- Carry the Heroku index ideas forward: status groups, 'Last updated' and 'Design changes'.
- Pilot pass criteria that log every time a designer needed a developer, and why, plus doing the same change in both tools to compare speed.
- Talk to Henry's team before building page types, so they match what upstream would accept.
