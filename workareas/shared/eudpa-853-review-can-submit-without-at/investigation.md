# EUDPA-853 investigation: review lets a notification submit without an identifier per animal

## Summary

The live animals journey lets a notification be submitted when some animals, or all of them, have no identifier.
The data dictionary says "Provide at least one applicable identifier per animal or germinal unit before submitting".
The rule the frontend enforces now is weaker. It asks for identifiers only when more than one commodity line has a
code with identifiers, and even then it asks for one identified record per line, not one per animal. So a single
cattle line of 3 animals with 1 or 0 identified passes the review, shows "Complete" on the overview, and submits.

The fix sits in the frontend (`trade-imports-animals-frontend`): the identifier floor becomes "every declared animal on
a line whose commodity has identifiers of its own has a record with at least one identifier". That one rule drives the
review refusal (AC1 to AC3), the overview status (AC4a, AC4b), and leaves the confirmation page's warning free to move
to "identifier fields still blank" (AC5, AC6). The behaviour spec under `openspec/specs/live-animals/` changes with it,
and the tests repo's animals e2e specs prove it. The backend stores identifiers and has no submit gate, so it does not
change.

## What exists and where

Frontend, `repos/trade-imports-animals-frontend/src/server/app/`:

- `sets/live-animals/obligations/sections/commodities/identifiers.js:80-99`: the unit-record group `animalIdentifiers`
  requires `anyOfIds` (any one identifier per record) and narrows its empty-collection floor with
  `floorAppliesToParent: moreThanOne(allowListed(commodityCode, identifiedCommodityCodes, null))`. With a single
  identified line the floor is not asked at all; with more, one record per line satisfies it.
- `bridge/status/completeness/invariants.js:61-99`: `floorAskedOfParent` and `emptyCollectionSatisfiesFloor`, where the
  gate stands the floor down. Only an empty collection is checked against the floor; no rule compares the identified
  record count with the declared number of animals.
- `sets/live-animals/docs/services.md:46-48`: documents the current rule ("Animal identifiers are optional unless more
  than one commodity line carries a code with identifiers ... never one per animal").
- `sets/live-animals/journeys/linear/features/check-answers/view-model/species-errors.js:22-50`: the review's
  per-species entries. `owesIdentifiers` reads `entryOwesNestedRecord(... 'animalIdentifiers')`, so it follows the
  floor above; the message is "Enter at least 1 animal identifier for <species>" (`check-answers/copy/copy.en.js:120`)
  and the link goes to the species block on the review page, not to the Identification details page.
- `sets/live-animals/journeys/linear/features/commodities/animal-identification/identified-animals.js:7-25`:
  `anyLineIsShortOfIdentifiedAnimals` already counts identified animals per line against `numberOfAnimalsQuantity`,
  for commodity codes with identifiers of their own. Only the confirmation page uses it.
- `sets/live-animals/journeys/linear/features/confirmation/outstanding.js:16-24`: the confirmation's "complete the
  animal identifier information in the notification" item (`confirmation/copy/copy.en.js:11`) fires when a line is
  short of identified animals. Once a short line cannot submit, it would never fire.
- `sets/live-animals/services/commodities/rules.js:11-30`: which identifiers each commodity asks for (cattle 0102: ear
  tag, passport, tattoo).

Behaviour spec, `openspec/specs/live-animals/journey-pages/` (all `**Maturity**: detailing`, none signed off):

- `check-your-answers/spec.md:225-283` REQ-CYA-007, including SCN-CYA-007-G (two species, each named) and
  SCN-CYA-007-H ("A single identified species with no identifier is not named"): the scenario the bug was built to.
- `identification-details/spec.md:170-185` REQ-IDENT-008 (each record carries at least one identifier, task "To do"
  while any record carries none): says nothing of animals with no record.
- `confirmation/spec.md:110-148` REQ-CONFIRM-008: the identifier item on "short of identified animals".
- `overview/spec.md`: no scenario on the Identification details status for missing animals.

Tests repo, `repos/trade-imports-ins-tests/tests/animals/`: `e2e/pages/confirmation.spec.ts`,
`e2e/pages/animal-identification.spec.ts`, `e2e/features/animal-identifiers-conditional.spec.ts` and the journeys
that submit with fewer identifiers than animals.

## The delta

| Ticket says | Code does now |
|---|---|
| Review refuses while any animal has no identifier (AC1, AC2) | Refuses only with two or more identified lines and an empty line |
| Error leads to the Identification details page (AC1) | Per-species entry links to the species block on the review |
| Overview not "Complete" while any animal has no identifier (AC4a) | "Complete" with 1 of 3 or 0 of 3 identified on a single line |
| Confirmation warns while identifier fields are blank, every animal identified (AC5) | Warns only while a line is short of identified animals |
| No warning when every identifier field is filled (AC6) | No warning once every animal has one identifier |

## Evidence

- Ticket reproduction: GBN-AG-26-WSXKQQ (1 of 3), GBN-AG-26-KGV0FE (none) submitted; GBN-AG-26-JKS8HT shows no
  warning with blank fields. Attachments `502958-submitted-1-of-3-identified.jpg` (review shows Bos taurus 1 only)
  and `502959-submitted-no-identifiers.jpg` (confirmation with the identifier item).
- Data dictionary, Animal and Germinal Identifiers: "Provide at least one applicable identifier per animal or germinal
  unit before submitting."
- `identifiers.js:95` `moreThanOne(...)` and `services.md:46-48` state the weaker rule outright.

## Proposed change

One increment across the frontend and the tests repo:

1. Make the identifier floor per animal: a line whose commodity has identifiers of its own owes one identified record
   for every animal it declares. Extend the existing obligation mechanism rather than adding a second check beside
   it, and drop the `moreThanOne` narrowing.
2. The review refuses while any such line is short, keeps the user on the page with "There is a problem", and the
   entry leads to the Identification details page.
3. The overview's Identification details task reads "Complete" only when the floor is met.
4. The confirmation's identifier item moves to "every animal identified, but an identifier field asked of it is
   blank".
5. Correct the spec: REQ-CYA-007 (G, H), REQ-IDENT-008, REQ-CONFIRM-008, the overview status, and
   `services.md`.
6. Fix every animals e2e journey that submits with fewer identifiers than animals.

## Acceptance criteria

The ticket's AC1, AC2, AC3, AC4a, AC4b, AC5 and AC6, carried on one row. AC5 and AC6 replace AC3 of EUDPA-842.

## Tests to add

- Unit: the evaluator's identifier floor (0 of 3, 1 of 3, 3 of 3, two lines, a commodity with no identifiers of its
  own); the review's error summary entry and link; the task row status; `outstandingItems` with blank fields.
- E2E (tests repo): review refusal with none and with 1 of 3, continue with all identified, overview status both
  ways, confirmation warning with an ear tag and no passport, and no warning with every field filled.

## Related but not the cause

- The identification page lets Save and continue pass with every field blank (SCN-IDENT-009-C). That is a page-level
  choice; the review is the gate the ticket asks for.
- The backend persists identifiers as given and has no submit validation; the gate is the frontend's.
- Commodities with no identifier of their own (poultry, for example) are asked only for free-text "Identification
  details" and "Description". Whether the per-animal floor reaches them is one of the open questions.
