# Design Release 2.1: backlog report

## Summary

- The backlog has 113 rows: 65 ready to go and 21 blocked. 5 are deferred, 11 dropped and 11 merged into others.
- The blocked rows wait on the INS dashboard's requirements (9), a real source of completion (3) and MDM (3). The rest wait on the INS address lookup (2), the plants backend (2), approved transporters (1) and the outstanding-actions banner (1).
- The ready rows bring pages already merged up to the 26 November prototype and the November rulings (55, in the prototype-catch-up theme), reframe the notification lists (8) and update the plants records (2).
- The combine review weighed 93 candidate pairs: 67 rows became 62.
- 44 questions are open, each with a default the rows build to. The challenge settled none.
- Step 0: land the germinal products branch before 7 of the 8 list rows.

**Settled after the run (30 November):**

- inc-287 and inc-346 are ready: EUDPA-774 merged to the animals frontend's main (b9ae05ed), the only condition their requirements carried.
- inc-332 is ready, with the Branch tab (req-2779) added: question 40 (c-499) is settled by c-502's precedence. Paul's 5 November ruling and Design Release 2.1 outrank the repos, so Branch comes back.
- inc-314 is dropped and req-539 and req-542 are out of scope: main's one-page-order rule (req-2397) holds for Upload documents, and Save and return to overview covers the return.
- Question 18 (c-388) keeps its default, GB-NIR as built. No row builds XI, and the rule that a commercial transporter is in Northern Ireland holds under either code (req-2276).
- 2 open split branches have work to pick up: type-question-and-templates (`feat/NO_JIRA-design-release-2-1-type-question-and-templates`) and germinal-products (`feat/EUDPA-854-design-release-2-1-germinal-products`). The other 14 merged on 30 November and take no new work.

## Before you build: step 0

1. **Land the germinal products branch first.** 7 of the 8 ready animals-dashboard rows wait on rows on `feat/EUDPA-854-design-release-2-1-germinal-products`: inc-129 on inc-141, inc-126 on inc-185, inc-172 on inc-141 and inc-017. inc-135 to inc-138 follow inc-126. Only inc-239 can land before it.
2. **Pick up the split-branch changes** listed under "For the split branches" before those 2 branches merge.

## Decisions the pipeline made

**Repos (10).** The pipeline chose these from the goal:

| Key | Repo | Why |
|---|---|---|
| frontend | trade-imports-animals-frontend | The live animals and germinal products sets, their journey pages and their notification lists |
| backend | trade-imports-animals-backend | The notification record: germinal data, category, list query and sort, copy, status |
| insfrontend | trade-imports-ins-frontend | The INS home, the type question, the address book and transporter pages, and the dashboard |
| insbackend | trade-imports-ins-backend | The read model behind the INS dashboard, and the address lookup |
| addressbook | trade-imports-address-book | The system of record for addresses and transporters |
| referencedata | trade-imports-reference-data | The country, port and commodity lists the journey reads from MDM |
| stub | trade-imports-stub | The address lookup stub and the MDM country, port and commodity fixtures |
| tests | trade-imports-ins-tests | Every service's end-to-end suite |
| perftests | trade-imports-performance-tests | The k6 suite walks the live animals set and requests the INS home |
| plantsfrontend | trade-imports-plants-frontend | Shares the journey engine, overview, review, actions, pickers and list; takes the same change in the same increment |

No repo is read without being changed. trade-imports-plants-backend is outside the programme; inc-200 and inc-355 wait on it.

**Which source wins a disagreement**, highest first:

1. Sam, 27 November (ruling:sam-2026-11-27)
2. Ian, 25 November, second ruling (ruling:ian-2026-11-25b)
3. Ian, 25 November
4. Ian, 23 November
5. Sam, 19 November
6. Sam, 17 November
7. Sam, 16 November
8. Ian, 16 November
9. Design, 13 November
10. Ian, 11 November
11. Sam, 10 November, second ruling
12. Sam, 10 November
13. Sam, 9 November
14. Interaction designer, 9 November
15. Ian, 6 November
16. Paul, 5 November
17. Sam, 4 November
18. Sam, 26 October
19. Paul, 14 October
20. Sam, 9 October afternoon
21. Sam, 9 October templates
22. Sam, 9 October
23. Sam, 7 October
24. V4: Live Animals and Germinals Data Fields, Confluence 6497338582
25. DR1 parity notes
26. DR1 parity backlog
27. Design Release 2.1 prototype source, commit c2078fb (26 November)
28. Design Release 2.1 prototype traces
29. Design Release 2.1 prototype specs
30. Animals backend repo
31. INS backend repo
32. Address book repo
33. Reference data repo
34. Stub repo
35. Animals frontend repo
36. INS frontend repo
37. Plants frontend repo
38. Tests repo
39. Performance tests repo
40. Animals fit traces
41. INS fit traces
42. End-to-end traces

## Questions for Sam

45 questions survive the challenge. It settled none by precedence or a ruling, and found none waiting on a blocker. Each lists the default built if nobody answers.

### 1. What does the plants notification list's h1 say? (c-303)

- **Default:** "Plants", the prototype's own label, with a Welsh machine draft that ships only after translator sign-off.
- **Affects:** req-2029, inc-129.
- **Why it is open:** the frame names the category in the h1, but nothing names plants' category.

### 2. Does a template hold every answer a notification holds? (c-318)

- **Default:** a template stores answers in the notification's own shape. It never holds the arrival date or documents. A live animals template holds and seeds transit countries. Plants has no templates.
- **Affects:** req-2112, and req-1344, req-1345, req-2048, req-2849 on the type-question-and-templates branch. Templates are parked, so nothing is built now.
- **Why it is open:** the templates ruling hedges, and the prototype contradicts itself on transit countries.

### 3. Is the region of origin code chosen from a list, or typed? (c-322)

- **Default:** typed into the five-character box after the country prefix, in both animals sets. No region list and no reference-data work.
- **Affects:** req-2127.
- **Why it is open:** V4's source cell reads two ways, and nothing ranks them.

### 4. Does "numeric - max 10" on Number of packages mean 10 digits or 10 packages? (c-325)

- **Default:** a digit count, capped at 2,147,483,647, which the service already meets. No cap of 10 packages.
- **Affects:** req-2133.
- **Why it is open:** V4's table writes maximums both ways, and this row's own examples (25 and 5000) fit only a digit count.

### 5. What is the maximum number of species under one commodity? (c-326)

- **Default:** no maximum, as today. A cap is built once the number is given.
- **Affects:** req-2134.
- **Why it is open:** V4 says a maximum exists but not what it is.

### 6. Must the exit date take a two-digit day and month? (c-330)

- **Default:** hint "For example, 27/3/2026"; a day or month is accepted with or without a leading zero.
- **Affects:** req-2139.
- **Why it is open:** "DD/MM/YYYY" reads as a digit count or a field order. A strict rule refuses the MOJ date picker's own text.

### 7. Does a notification still capture a microchip? (c-335)

- **Default:** keep "Microchip/transponder" on cat, dog, ferret, horse and donkey panels, after "Passport".
- **Affects:** req-2153, req-222; inc-299 builds the default.
- **Why it is open:** V4's six identifier fields leave it out, but V4 never de-scopes it as it did the wing ring.

### 8. Must every animal carry an identifier before submit? (c-336)

- **Default:** yes, the per-animal bar the frontend now applies; the hub's Identification details row uses the same bar.
- **Affects:** req-248, req-249.
- **Why it is open:** the 9 October ruling accepted an older, looser gate.

### 9. Does "what a trader typed is never dropped" reach the identification page's save buttons? (c-337)

- **Default:** each save button reads only the panel it owns. Enter saves every panel holding a value.
- **Affects:** req-203, req-204.
- **Why it is open:** the 26 October ruling states the principle generally, but its words reach only the Enter key.

### 10. What does Enter do in a single-animal panel, or outside any panel? (c-338)

- **Default:** it submits the page as "Save and continue", as today.
- **Affects:** req-2159.
- **Why it is open:** the ruling settles only the panel for several animals.

### 11. Is "Journey log" still a document type? (c-350)

- **Default:** keep it.
- **Affects:** req-499, already in place.
- **Why it is open:** V4's change log de-scopes it, while its October document list still names it.

### 12. Does the same-checks rule reach plants' check answers? (c-365)

- **Default:** no. Plants' check answers keeps "Save and return to overview" whatever is outstanding.
- **Affects:** req-2010, already in place.
- **Why it is open:** the review page collects no answers, so the 26 October rule reads two ways.

### 13. Does the address delete banner re-case the name? (c-367)

- **Default:** no; the name shows as the trader entered it.
- **Affects:** req-2194, and req-1148, already in place; inc-331 follows the default.
- **Why it is open:** lower-casing mangles names such as "Alpine Dairy GmbH", and the prototype gives no reason.

### 14. Is the "Filter addresses" disclosure open when a filter is applied? (c-368)

- **Default:** open when the request carries a search or a Type, collapsed otherwise.
- **Affects:** req-2195.
- **Why it is open:** "collapsed when the list loads" reads two ways once the filter is server-side.

### 15. Must an address in a country without postcodes still give one? (c-369)

- **Default:** yes, for every country, free text of at most 12 characters.
- **Affects:** req-2200.
- **Why it is open:** every source marks it mandatory, and the germinal data fields flag the gap without answering it.

### 16. How far does the commodity-search ticket reach? (c-379)

- **Default:** the narrow reading. Only the as-you-type call, the joined button and the germinal-codes search leave this programme.
- **Affects:** req-075, req-080, req-081, req-2225, req-2585.
- **Why it is open:** the 10 November ruling names no ticket and no boundary.

### 17. Do destination country and port of exit keep the accessible autocomplete? (c-381)

- **Default:** yes, as the animals frontend configures it today. Only placeholder, labels and order follow the prototype.
- **Affects:** req-2237.
- **Why it is open:** the 9 October afternoon plain-select clause reads two ways.

### 18. Is a commercial transporter's country stored as XI or GB-NIR? (c-388)

- **Default:** keep what is built: GB-NIR in the address book and the INS front door, shown as "Northern Ireland".
- **Affects:** req-2275.
- **Why it is open:** the 6 November ruling may name a value, or only decide the code is forced rather than looked up.

### 19. In journey mode, does "Add a commercial transporter" know the notification? (c-390)

- **Default:** follow the design where the hand-off can carry it: status strip on that page, banner for live animals only.
- **Affects:** req-2278, req-2640.
- **Why it is open:** nothing shows the hand-off carrying a notification's status or set into the front door.

### 20. Does plants' Overview take "Consignment addresses"? (c-403)

- **Default:** no. "3. Addresses" satisfies the ruling, and plants keeps its three party rows.
- **Affects:** req-2322.
- **Why it is open:** plants has no consignment addresses page to title.

### 21. Does plants' check answers take one "Consignment addresses" card? (c-414)

- **Default:** no. Plants takes the section heading "Addresses" and keeps its own party cards.
- **Affects:** req-2337.
- **Why it is open:** plants' review has no single addresses card.

### 22. Which atypical items does the review fix beyond those named? (c-415)

- **Default:** only the items the 19 November ruling names.
- **Affects:** req-2338.
- **Why it is open:** the engineering review the ruling answers is not one of this programme's sources.

### 23. Does the status filter still offer "Action required"? (c-419)

- **Default:** no. It comes back with the outstanding-actions banner.
- **Affects:** req-2346.
- **Why it is open:** the 16 November ruling does not name the filter.

### 24. Which environments drop their addresses when roles arrive? (c-433)

- **Default:** dev, test and local now; perf-test and ext-test when the change reaches them. Pre-production and production are untouched.
- **Affects:** req-2359.
- **Why it is open:** the ruling names only dev, test and the local stack.

### 25. Does "every other atypical item" reach the animals frontend's recorded exceptions? (c-446)

- **Default:** no. Each recorded exception keeps its reason.
- **Affects:** req-2480.
- **Why it is open:** the ruling's sweep refers to a list it does not carry.

### 26. Which plants pages are signed off? (c-450)

- **Default:** a page's level comes from its own page identity module; a page with none is below agreed.
- **Affects:** req-2490.
- **Why it is open:** plants records no level a reader can find.

### 27. Does the journey keep its trail, or go back to ?change=1? (c-451)

- **Default:** keep the trail both frontends have merged.
- **Affects:** req-2521.
- **Why it is open:** the 9 October ruling kept ?change=1, and the merged save and continue work uses a trail.

### 28. Where must the other cross-service links be proved? (c-453)

- **Default:** configuration per service, proved in both Docker stacks. Other hand-overs are also walked by hand in CDP dev and test.
- **Affects:** req-2533, req-2946, both already in place: the Address book item and the hand-off back to a journey.
- **Why it is open:** the 27 November ruling reaches only the INS hand-over.

### 29. Does a changed plants page get accessibility and security specs? (c-454)

- **Default:** no. Plants' end-to-end and visual specs and its in-repo checks prove it.
- **Affects:** req-2557, and req-2941, out of scope.
- **Why it is open:** "same increment" reads as carrying the change or carrying the proof.

### 30. Does plants' strip name the commodity type? (c-455)

- **Default:** yes, once plants' commodity type page has been answered; tag and reference alone before then.
- **Affects:** req-2568.
- **Why it is open:** plants learns its type on its own page, not from the type question.

### 31. Does an open reveal drop GOV.UK's border and indent? (c-464)

- **Default:** no. GOV.UK's standard reveal styling, with no custom CSS.
- **Affects:** req-2610.
- **Why it is open:** the toolbox ruling does not say whether restyling a component stays inside it.

### 32. Does the saved-animals table hide unused identifier columns? (c-467)

- **Default:** no. Every identifier the species is asked for has a column.
- **Affects:** req-2620.
- **Why it is open:** hiding columns changes how entered data is shown, for no visible reason.

### 33. Does the "transporter added" banner re-case the name? (c-471)

- **Default:** no; the name shows exactly as entered.
- **Affects:** req-2639.
- **Why it is open:** re-casing mangles "Ltd" and proper nouns.

### 34. Do the postcode lookup pages take the journey layout? (c-483)

- **Default:** yes, strip and service title as on the add-address page. The lookup is blocked, so this costs nothing now.
- **Affects:** req-2737, and req-647, req-648, req-2727 (inc-282).
- **Why it is open:** the design draws them two ways.

### 35. Is a contact address asked in the animals sets? (c-484)

- **Default:** no, in live animals and germinal products. Plants keeps its contact page.
- **Affects:** req-752 to req-769, req-771 to req-775, req-2187, req-2312, req-2313, req-2980, req-2981, req-2982.
- **Why it is open:** V4 still lists it; the 26 November design and main have removed it.

### 36. Does "Save and continue" from an overview-opened page return to the overview? (c-487)

- **Default:** no; it goes on through the journey, as the merged EUDPA-774 work built.
- **Affects:** req-766, req-768, req-808, req-1934; and the blocked inc-314.
- **Why it is open:** the 9 October ruling and the design return to the overview; the merged work goes on.

### 37. Does the review drop the Additional details card? (c-491)

- **Default:** no. The card stays in live animals; germinal shows none.
- **Affects:** req-849, req-850, req-851.
- **Why it is open:** the prototype builds the card but does not render it.

### 38. Which tab words do the lists use? (c-497)

- **Default:** the 26 November prototype's: "Submitted", "Draft and Amend" and "Past", on all three lists.
- **Affects:** req-1057 to req-1062, req-1099, req-2769 to req-2771, req-1082, req-1739; inc-135, inc-137, inc-142, inc-200.
- **Why it is open:** the 9 October afternoon ruling named the tabs as they were then.

### 39. Does "Past" hold completed notifications, or those two weeks past arrival? (c-498)

- **Default:** completed only, so the tab stays empty until a real source of completion exists.
- **Affects:** req-2771, req-1082; inc-135, inc-137, inc-142.
- **Why it is open:** the prototype's code and its description disagree.

### 40. Does the address book get back its Branch tab and role? (c-499)

- **Default:** no. Five roles and three tabs, as main has them since EUDPA-776.
- **Affects:** req-2779; inc-332 builds only on a yes; inc-329 and inc-330 follow the default.
- **Why it is open:** the design draws one, but branch addresses went with the consignment contact.

### 41. Does the edit banner re-case the name? (c-503)

- **Default:** no; the name shows as saved.
- **Affects:** req-2798; inc-331 builds the default.
- **Why it is open:** the prototype's add and edit banners disagree.

### 42. Does the INS add page in journey mode read "Add an address"? (c-505)

- **Default:** yes, in both modes, with no caption; journey mode keeps its strip, roles question, buttons and Back link.
- **Affects:** req-2801; inc-330 changes the address-book mode and keeps the journey mode's heading apart.
- **Why it is open:** the prototype never shows the INS add page in journey mode.

### 43. Do the confirmation pages capitalise every word of a Latin name? (c-510)

- **Default:** no; names show as the service holds them.
- **Affects:** req-2859; inc-350 builds the default.
- **Why it is open:** the design's own review shows them as held.

### 44. Which delete message does the germinal list show? (c-511)

- **Default:** today's live animals message while built from main. It takes "Notification has been deleted." in inc-126, together with the live animals list.
- **Affects:** req-2860, inc-126; inc-350's germinal amend page follows the same rule.
- **Why it is open:** the 27 November ruling copies the germinal list from main, and the manage notifications work changes the live animals message.

### 45. Does the overview task row read "Arrival date at port of entry"? (c-522)

- **Default:** no. The row keeps "Arrival details" in both animals sets, and on plants' Overview ("Manylion cyrraedd" in Welsh). The hub shows no arrival date of its own.
- **Affects:** req-3038. No row changes the hub for it.
- **Why it is open:** the 27 November ruling names the overview task list, which shows no date. Read as a title, it renames a task after one of its answers.

## Waiting on others

247 adopted requirements wait on someone outside the build loop.

| Requirement | Waiting for | Increment |
|---|---|---|
| req-951, 954, 955, 971, 972, 980, 981, 1023, 1025, 1848, 1850, 1905, 2027 | The INS dashboard's requirements (Sam, 9 October); req-1905 also on the overall home | inc-128 |
| req-967, 983 to 989, 993 to 996, 1014, 1015, 1019, 1022, 2766 | The INS dashboard's requirements; req-988 and req-996 also on the banner and the outstanding-items rule | inc-132 |
| req-990, 991, 992 | The INS dashboard's requirements | inc-133 |
| req-973, 975, 976, 978 | The INS dashboard's requirements; req-973 and req-976 also on the banner | inc-134 |
| req-1039, 1040 | The INS dashboard's requirements; req-1040 also on the banner | inc-139 |
| req-974, 997, 998, 999, 1000, 1002 | The INS dashboard's requirements | inc-143 |
| req-977, 1001 | The authorities' inspection and delay outcomes | inc-143 |
| req-1004 to 1010, 1012, 1013 | The INS dashboard's requirements | inc-144 |
| req-1011 | The authorities' inspection selection feed | inc-144 |
| req-979, 2193 | The INS dashboard's requirements; req-2193 also on the outstanding-items rule | inc-145 |
| req-982 | Plants publishing to the INS read model | inc-146 |
| req-1081, 1085 | The authorities' outcome feed (PIMS Dynamics) | inc-142 |
| req-1082, 1739 | A real source of completion (Sam, 16 November) | inc-142 |
| req-1735 | The INS dashboard's requirements and the outcome feed | inc-142 |
| req-910 | A real source of completion | inc-347 |
| req-2114 | A real source of completion, from PIMS Dynamics | inc-351 |
| req-2334 | The outstanding-actions banner design | inc-348 |
| req-051, 2124 | The EUDPA-774 save and continue work merging (it has merged) | inc-287 |
| req-837, 867 | The EUDPA-774 save and continue work merging (it has merged) | inc-346 |
| req-2034, 2035, 2036 | The plants backend | inc-200 |
| req-456, 457, 1819, 2641 to 2647 | The INS address lookup becoming real; address search parked | inc-310 |
| req-2172 | Approved transporters, parked (Ian, 6 November) | inc-311 |
| req-647, 648, 650, 651, 2725 to 2730, 2802 to 2829 | Address search parked; the INS address lookup | inc-282 |
| req-458, 652, 653, 654, 1214 | Address search parked; the INS address lookup | inc-194 (deferred) |
| req-1217, 1218 | The INS address lookup becoming real | inc-353 (deferred) |
| req-2131 | MDM serving commodity types | inc-293 |
| req-2137 | The MDM catalogue adding pigs, sheep and goats | inc-297 |
| req-1656 | The MDM catalogue's chicken species page | inc-341 |
| req-1875, 1876 | Sam picking templates up again | germinal-products branch |
| req-167, 290, 291, 814 to 818, 1291 to 1298, 1300 to 1314, 1316 to 1334, 1336, 1338, 1340, 1343 to 1354, 1356, 1358 to 1361, 1363 to 1365, 1367 to 1382, 2048, 2049, 2052, 2107, 2202, 2632, 2633, 2842 to 2856 | Sam picking templates up again | type-question-and-templates branch |

## Settled without a question

The challenge settled no question this run. Every row below was settled by precedence.

Settled-by key: dates are rulings (Sam unless named). DR2.1 is the 26 November prototype. DR1 is the DR1 parity judgements. V4 is the data fields page. "Repo" is the named repo's own code. "tpl" is the 9 October templates ruling; "pm" the 9 October afternoon ruling; "9 Nov ID" the interaction designer.

### New in this run

| Decision | Settled by | Conflict |
|---|---|---|
| The address book refuses a consignee, importer or place of destination outside the UK; sending roles may be anywhere | 5 Nov (Paul) | c-523 |

### Settled at the 27 November re-distil

| Decision | Settled by | Conflict |
|---|---|---|
| Germinal total gross weight is asked per species on Commodity details; no consignment weight page is built | 27 Nov | c-461 |
| The germinal list stays a copy of today's live animals list; each animals-dashboard reframe row changes the germinal copy in the same increment | 27 Nov | c-496 |
| Cancelling an amendment is confirmed on its own page, not a dialog | 9 Nov ID | c-521 |
| Template mode checks an entered answer and accepts a blank | 26 Oct, 27 Nov, tpl | c-308 |
| Germinal counts are per species | 27 Nov | c-327 |
| No germinal exit date | 27 Nov | c-331 |
| The germinal confirmation names the ITAHC; plants names none | 27 Nov | c-364 |
| Same checks reach hard stops plus mandatory-to-proceed answers | 27 Nov | c-372 |
| The INS hand-over is configured per service and proved in the Docker stacks | 27 Nov | c-373 |
| Other ports sit in their own group after rail | 9 Oct | c-384 |
| Both guards refuse a commercial transporter outside Northern Ireland | 6 Nov, repo | c-389 |
| The picker cuts its page of eight in the frontend | 27 Nov | c-394 |
| The add-address hand-off is proved as the INS hand-over is | 27 Nov | c-398 |
| No contact route; the button reads "Save and select" | DR2.1 | c-399 |
| The card reads "Arrival date" | 27 Nov | c-421 |
| Journey add asks "What else should this address be used for?" | INS front door | c-434 |
| Amend is a link once its confirmation page exists | 25 Nov b | c-438 |
| The answersDifferFromSubmitted flag sits on the record, unpublished | 19 Nov, repo | c-443 |
| Plants gains Copy as new | 25 Nov b | c-447 |
| Health certificate wording sits in the inset | DR2.1 | c-456 |
| "Opens in new tab" text sits inside the link | Accessibility | c-457 |
| Commodity names come from MDM | 11 Nov | c-458 |
| Packages are asked per V4's list | 11 Nov | c-459 |
| "Error: " title prefix | Rulings | c-460 |
| Germinal temperature is optional | V4 | c-462 |
| Reveals are open without JavaScript | pm | c-463 |
| V4's identifiers only | 11 Nov | c-465 |
| "Equine name" and "Microchip/transponder" labels | 11 Nov | c-466 |
| "Error: " title prefix | Rulings | c-468 |
| Germinal transit countries are asked | 10 Nov | c-469 |
| "Save and return to template" goes to the template review | tpl | c-470 |
| The commercial transporter is stored as XI, over the tests repo | 6 Nov | c-472 |
| A document's Remove opens a confirmation page | DR2.1 | c-473 |
| Remove names the document by its reference | DR2.1 | c-474 |
| The health certificate sentence | DR2.1 | c-475 |
| "Error: " title prefix | c-006 | c-476 |
| The document delete page sits in the service's own path | 9 Oct | c-477 |
| Remove on consignment address rows | DR2.1 | c-478 |
| The permanent address list is per animal | DR2.1 | c-479 |
| Fraud warning on the place of destination picker | DR2.1 | c-480 |
| Separate find-an-address pages | DR2.1 | c-481 |
| "Consignor" caption | Repo | c-482 |
| The plants strip uses plants' own labels | pm | c-485 |
| No germinal gross weight row on the overview | 27 Nov | c-486 |
| Five review sections | DR2.1, repo | c-488 |
| An "Actions" menu built with the MoJ button menu | DR2.1 | c-489 |
| "Draft" tag grey, "Submitted" blue | DR2.1 | c-490 |
| The review shows gross weight per species | 27 Nov | c-492 |
| Focus moves to the error summary | Accessibility | c-493 |
| Drill-downs show no "Action required" | 16 Nov | c-494 |
| The germinal list ships now as a copy of today's live animals list | 27 Nov | c-495 |
| Pagination with ellipses | 23 Nov | c-500 |
| The INS address book follows DR2.1 | DR2.1 | c-501 |
| Branch type and role added back | 5 Nov, DR2.1 | c-502 |
| The edit page asks the roles | DR2.1 | c-504 |
| UK postcode search for consignee, importer and place of destination | Rulings | c-506 |
| Find-an-address waits on the lookup | Rulings | c-507 |
| Addresses come from the INS backend lookup | Ruling | c-508 |
| Search by postcode only | DR2.1 | c-509 |
| The amend confirmation takes the design's wording | 27 Nov | c-512 |
| "Notification has been deleted." | 9 Oct | c-513 |
| The record holds a list of commodities | Repo | c-514 |
| No consignment contact party | Repo | c-515 |
| Unweaned is asked per V4's list | 11 Nov | c-516 |
| Completing Consignment addresses saves to the overview | DR2.1 | c-517 |
| Cancel amendment is its own page | 9 Nov ID | c-518 |
| INS page titles use a hyphen; already met | Repo | c-519 |
| Germinal "Change number of commodities" | 11 Nov | c-520 |

### Settled earlier, still standing

| Decision | Settled by | Conflict |
|---|---|---|
| Country of origin list keeps what MDM serves; the prototype's content goes to MDM as a content report | DR1, 9 Oct | c-001 |
| Country of origin is stored as its ISO code and shown by name | 7 Oct | c-002 |
| Origin page keeps all three return controls | DR1 | c-003 |
| Saving origin with no country lands on the overview | 7 Oct | c-004 |
| Origin page keeps its server checks; a refused save stores nothing | 7 Oct | c-005 |
| Accessibility and no-JavaScript duties override DR2.1 only as far as they need to | 7 Oct, pm | c-006 |
| A start from the all-types dashboard asks "What are you importing?" first, in the INS front door | DR2.1, 9 Oct | c-007 |
| Region code prefix is drawn on the server | pm | c-008 |
| Country control stays the accessible autocomplete: no hint, "Search for a country" placeholder | pm | c-009 |
| Region code hint changes, box caps at 5 characters, server check stays | 7 Oct | c-010 |
| Internal reference hint drops the 58-character sentence; the limit stays | 7 Oct | c-011 |
| Commodity search is the separate ticket's work: nothing here builds or changes the control | 10 Nov | c-012 |
| Commodity search hint takes DR2.1's wording | DR2.1 | c-013 |
| Correct the prototype's species typos rather than copy them | 7 Oct | c-014 |
| Commodity pages chain as journey steps; opened from the overview, a page returns there | DR2.1, 9 Oct | c-015 |
| Commodity details keeps the three return controls | DR1 | c-016 |
| "Error: " title prefix stays | 7 Oct | c-017 |
| Commodity details still redirects when no commodity is chosen | 7 Oct | c-018 |
| Live-animal number of packages stays optional but validated | 7 Oct | c-019 |
| Cat and dog species take DR2.1's names, as MDM serves them | DR2.1 | c-020 |
| After a change from check answers, both commodity pages return there | 7 Oct | c-021 |
| Germinal "Total gross weight" is each line's gross weight in kg: stored and shown, not published | 9 Oct, V4, 27 Nov | c-022 |
| Answers stay stored as service codes | Rulings | c-023 |
| Off-list values are refused; a refused submit saves nothing | 7 Oct | c-024 |
| One shared destination country and port of exit, prefilled in each reveal | DR1, 9 Oct | c-025 |
| Destination select built from reference-data's GBNAG_SPS_EX countries, labelled "<territory> (<parent>)" | 9 Oct | c-026 |
| Both port of exit selects offer the whole ports-of-entry list | 9 Oct | c-027 |
| "Error: " title prefix stays | 7 Oct | c-028 |
| Reason page heading becomes "Main import reason" | DR2.1 | c-029 |
| Reason page Back goes to the previous page, or the overview | DR2.1 | c-030 |
| Reason page continues to Commodity details | DR2.1 | c-031 |
| Destination country placeholder "Select one", no divider | DR2.1 | c-032 |
| Port of exit placeholder "Select one", no divider | DR2.1 | c-033 |
| Certification hint becomes "You can find this information on the ITAHC." | DR2.1 | c-034 |
| Cattle and pigs are asked the unweaned question | DR2.1 | c-035 |
| Additional details Back goes to the previous journey page | DR2.1 | c-036 |
| Additional details sits after identification or commodity details, then Arrival details | DR2.1 | c-037 |
| Main reason task completes on its own answers | DR2.1 | c-038 |
| Identification page keeps the real address, guards, tokens and field names | Rulings | c-039 |
| Identifier limit and stale-action safeguards stay | 7 Oct | c-040 |
| One identifier is enough; Complete uses the submit bar; DR1 inc-103 is closed | 9 Oct | c-041 |
| A partly filled animal saves with no error; an animal with no identifier is refused | 9 Oct | c-042 |
| Commodity details refuses a count below the saved records | DR1 | c-043 |
| Permanent address leaves the identification page for its own page | 7 Oct | c-044 |
| Arrival and transit keep every server-side field check | 7 Oct | c-045 |
| Pages keep submitting and storing codes | Rulings | c-047 |
| Port of entry and transit lists built from MDM content; ports ordered airports, seaports, rail | 9 Oct | c-048 |
| Arrival date reads "Arrival date at port of entry" everywhere, review included | 17 Nov, 27 Nov | c-049 |
| Arrival date hint keeps its wording with an example inside the window | 7 Oct | c-050 |
| Each transporter row gets "View details", pointing at the address book | DR2.1, 6 Nov | c-052 |
| Status strip follows DR2.1 page by page on the transporter pages; journey mode is c-390 | DR2.1 | c-053 |
| Private transporter country list is the UK plus GBNAG_SPS_EX countries as MDM serves them | 9 Oct, 6 Nov, 11 Nov | c-054 |
| A commercial transporter with a non-Northern Ireland country is refused | 7 Oct | c-055 |
| Add transporter forms keep DR1's return controls and add "Cancel and return to dashboard" | DR1, 6 Nov | c-056 |
| Approved transporters are parked: the eight shipped records stay as they are | 6 Nov, 11 Nov | c-057 |
| Added transporters stay scoped to the organisation, in both sets | Rulings | c-058 |
| Documents page stays at accompanying-documents | 9 Oct | c-059 |
| Documents Back returns to the review when come from it, else the overview | DR2.1 | c-060 |
| Row drops the leading "An" | DR2.1 | c-061 |
| Row drops the leading "An" | DR2.1 | c-062 |
| Document reference hint removed | DR2.1 | c-063 |
| Document reference keeps its 58-character limit | 7 Oct | c-064 |
| Document references accept punctuation; frontend and backend agree | DR2.1 | c-065 |
| Document type travels as the service code | 7 Oct | c-066 |
| Date of issue hint "For example, 27/3/2026" | DR2.1 | c-067 |
| Size bullet opens "files that are smaller than" | DR2.1 | c-068 |
| File limit is 50MB everywhere; already built | DR1, DR2.1 | c-069 |
| File-type bullet drops the leading "a" | DR2.1 | c-070 |
| Stated file rules stay enforced | 7 Oct | c-071 |
| GOV.UK file upload component stays | DR1 | c-072 |
| Chosen file is not kept after a server error | 7 Oct | c-073 |
| Typed values are not restored after an over-cap body | 7 Oct | c-074 |
| Maximum-documents error points at the Attachment field | DR2.1 | c-075 |
| Hidden column heading becomes "Action" | DR2.1 | c-076 |
| Empty-state line goes | DR2.1 | c-077 |
| Virus scanning stays real, with failure states | 7 Oct | c-078 |
| View file stays for clean documents | 7 Oct | c-079 |
| Save and continue stops waiting for scans; a rejected document still holds | DR2.1 | c-080 |
| Upload documents continues to consignment addresses, or back to where the trader came from | DR2.1 | c-081 |
| Save and return checks and saves a part-filled document, in live animals and germinal | DR2.1, 27 Nov | c-082 |
| Upload documents link opens once the origin is answered; already built | DR2.1 | c-083 |
| Documents are stored durably by the backend | 7 Oct | c-084 |
| Document types drop "Health certificate" | 7 Oct | c-085 |
| Roles and addresses keeps its summary list, with full addresses | DR1 | c-087 |
| Fraud warning has no full stop | DR2.1 | c-088 |
| Each empty row's add link names what it adds | DR2.1 | c-089 |
| Answered party rows show the whole address | DR2.1 | c-090 |
| Germinal products are their own set with no CPH page; live animals still exempts only 0101 and 01061900 | 9 Oct | c-091 |
| Consignment addresses continues to the review, or the overview when opened from it | DR2.1, 9 Oct | c-092 |
| Picker's "Add a new address" looks and sits as drawn | DR2.1 | c-093 |
| Every picker pages at eight with a "Selected address" inset, searched on the server, with no live filtering | 25 Nov, 23 Nov, pm | c-094 |
| Picker count wording follows DR2.1 | DR2.1 | c-095 |
| Picker address column shows one line per address line | DR2.1 | c-096 |
| Animals picker rows get a "View" link to the INS address book; plants' pickers keep their own | DR2.1, pm | c-097 |
| A blank picker save returns to consignment addresses, party unchanged; an address not in the book is refused | DR2.1 | c-098 |
| Party pickers end with the primary button alone | DR1 | c-099 |
| DR1's address-page blocks do not stop these differences | 7 Oct | c-100 |
| Records with no role yet appear on every picker; plants' pickers filter by role too | DR1, pm | c-101 |
| The place of origin picker takes the same search box, hint and server search as the other four | pm, DR2.1 | c-102 |
| The party is named "Consignor", in animals and plants | DR2.1, pm | c-103 |
| Consignment addresses completes when every shown section is complete | DR2.1 | c-104 |
| Picker search has a medium label and an icon button "Search", in animals and plants | DR2.1, pm | c-105 |
| Journey add-address stays on the INS address book through today's handshake | Rulings | c-106 |
| Manual-entry Country list built with what MDM serves; "Select one" placeholder | 9 Oct | c-107 |
| Add-address keeps the address book's length and email checks | 7 Oct | c-108 |
| Add-address keeps GOV.UK accessibility patterns | 7 Oct | c-109 |
| CPH page keeps "Save and continue" alone | DR1 | c-110 |
| Permanent address page ends with "Save and continue" alone | DR1 | c-111 |
| CPH is stored as 9 digits and shown as 12/345/6789 | 7 Oct | c-112 |
| CPH page can be saved blank | DR2.1 | c-113 |
| Part-filled CPH numbers are still checked | 7 Oct | c-114 |
| CPH Back and Save go to consignment addresses | DR2.1 | c-115 |
| Consignment addresses never goes on to the CPH or permanent address page; from the overview it returns there | DR2.1, 9 Oct | c-116 |
| CPH help's second paragraph takes DR2.1's wording and link | 7 Oct | c-117 |
| Permanent address page and same-as-destination are built | 7 Oct | c-119 |
| Contact page's sentence, structure and add-a-branch | 7 Oct | c-120 |
| Contact page offers only the organisation's branch addresses | DR2.1, DR1 | c-121 |
| A blank contact save shows "Select a contact address" | DR2.1 | c-122 |
| Contact page continues to review on the first pass; from the overview it returns there | DR2.1, 9 Oct | c-123 |
| Contact stays complete when the address-book record goes | 7 Oct | c-124 |
| Contact page drops the "Current contact address" card; the edit route stays | DR2.1, 9 Oct | c-125 |
| A new permanent address keeps its county and fields | 7 Oct | c-126 |
| Overview "Cancel amend" goes to the cancel-amendment confirmation page | pm | c-127 |
| Each notification keeps its own overview, in each set's own path | Rulings | c-128 |
| Overview keeps the GOV.UK Task list component | 7 Oct | c-129 |
| Transport card shows the transporter's stored country | 7 Oct | c-130 |
| Submitted view shows the notification's own answers | 7 Oct | c-131 |
| Declaration submit keeps its completeness re-check | 7 Oct | c-132 |
| Identifier-driven outstanding items built, with no blocker; the action-required warnings come out (c-410) | 9 Oct, DR2.1 | c-133 |
| Review names unfinished commodity and species answers as drawn | DR2.1 | c-134 |
| Review error summary has one entry per unfinished card | 7 Oct | c-135 |
| Amend review opens without errors; an incomplete amendment is refused with errors | 7 Oct | c-136 |
| Review drops row-level "Edit details" links | 7 Oct | c-138 |
| Review keeps errors from real validation | 7 Oct | c-139 |
| Review keeps virus-scan errors | 7 Oct | c-140 |
| Transit countries move into Arrival details on the review | DR2.1 | c-141 |
| Subsection headings above review cards go | DR2.1 | c-142 |
| "Return to your dashboard" and the view's Back go to the set's own notification list | pm, tpl | c-143 |
| A trader with something left to do amends from the view; the action-required view is withdrawn (c-410) | 7 Oct, 16 Nov | c-144 |
| INS root becomes the DR2.1 overall dashboard, blocked with the summary information; today's table stays meanwhile | DR2.1, 9 Oct | c-145 |
| Home title "Dashboard - Import notification service - GOV.UK" built now; caption and h1 wait with the overall home | DR2.1, pm | c-146 |
| "Create new" always shows and goes to the type choice, on today's home | 7 Oct, tpl | c-147 |
| Glance counts come from the organisation's real notifications, and wait on the INS dashboard requirements | 7 Oct | c-148 |
| "Action needed" means a submitted notification missing a required document or identifier; its status stays Submitted | DR2.1, 9 Oct, 16 Nov | c-149 |
| No "Messages" link or unread count | 7 Oct | c-150 |
| Plants "View dashboard" links to the real plants dashboard | 7 Oct | c-151 |
| Plants glance cards link like the others; the cards and counts wait | 7 Oct, pm | c-152 |
| "Log out" stays | 7 Oct | c-153 |
| Drill-down cards keep status-driven links | DR1 | c-154 |
| Drill-downs apply the chosen search and sort | 7 Oct | c-155 |
| Home and drill-downs take DR2.1's styling | DR2.1 | c-156 |
| Drill-downs are always sorted, "Newest first" by default | DR1 | c-157 |
| Per-category glance cards replace DR1's band | 7 Oct | c-158 |
| Each list stays in its own frontend at its set root, reframed in place; the animals backend's list gains the category filter | pm, tpl | c-159 |
| Drafts keep Resume, Copy as new and Delete; submitted cards keep status actions; plants mirrors with its own | 7 Oct, DR1 | c-160 |
| List is always sorted: "Newest first", "Oldest first", "Arrival date" | DR1 | c-161 |
| Search, sort and filters really change the list, through one GET form | 7 Oct | c-162 |
| Page links keep tab, sort, search and filters | 7 Oct | c-163 |
| Card writes the arrival date as "2 December 2026" | DR2.1 | c-164 |
| Amending notifications sit with the drafts, tagged yellow "Amend" | DR2.1 | c-165 |
| Unreadable or reversed filter dates show GOV.UK errors | 7 Oct | c-166 |
| DR1's deferred dashboard rows do not hold back DR2.1 | Rulings | c-167 |
| Address book shows 8 a page, asked for through the list API's page size (1 to 100, default 25) | DR2.1, 5 Nov, 25 Nov | c-168 |
| Address book search runs on the server; it does not filter as the trader types | pm, 13 Nov | c-169 |
| Address book honours same-site and approved cross-origin returns | 7 Oct | c-170 |
| INS list drops controls DR2.1 lacks; the banner stays and stops hiding itself | 7 Oct, pm | c-171 |
| Address book stays persisted and organisation-wide | 7 Oct | c-172 |
| Address view reads the book only | 7 Oct | c-173 |
| View link keeps the visually hidden name | 7 Oct | c-174 |
| Log out stays in the INS navigation | 7 Oct | c-175 |
| The address record carries roles alone: "use" renamed "role", at least one required, no stored address type | 5 Nov | c-176 |
| Country select offers reference data's unfiltered list, as MDM serves it | 9 Oct | c-177 |
| Address search keeps DR2.1's look with results from the INS lookup, blocked until the lookup is real and parked as concept work | 9 Oct, 9 Nov | c-178 |
| Length limits and email check stay | 7 Oct, V4 | c-179 |
| Error-state accessibility stays | 7 Oct | c-180 |
| Addresses persist; an edit keeps every role the address has | 7 Oct | c-181 |
| Templates are stored by the backend, with no seeded examples | Rulings | c-183 |
| A template is private to the user who saved it | DR2.1 | c-184 |
| Manage templates has no sort control; the sort is dropped with templates | pm, 9 Nov ID | c-185 |
| A template saves each party's address separately | 7 Oct | c-186 |
| Using a template seeds the transporter's country | 7 Oct | c-187 |
| No saving a template by GET | 7 Oct | c-188 |
| Amend, cancel amendment, copy and delete change state by form posts | Rulings | c-189 |
| Amend and cancel-amendment confirmations are pages; the dialogs are dropped outright | 9 Nov ID | c-190 |
| Confirming an amendment lands on the amend review; already built | DR2.1 | c-191 |
| Amendment edits are saved to the record | 7 Oct | c-192 |
| Delete stays a soft delete | 7 Oct | c-193 |
| Dashboard cards keep status-driven actions | DR1 | c-194 |
| DR2.1 copy adopted on the delete and cancel-amend pages | DR1 | c-195 |
| A copy carries exactly DR2.1's list | DR2.1 | c-196 |
| Copying mid-amendment copies the submitted version | DR2.1 | c-197 |
| Guards, delete and view Back go to the set's own notification list | pm | c-198 |
| Continue on the amend review is held while anything is invalid, with an error summary | 7 Oct | c-201 |
| Reason for import is asked before commodity details | DR2.1, 9 Oct | c-202 |
| CPH number is reached only from its consignment addresses row | DR2.1 | c-203 |
| Pages opened from the overview return to it on save | DR2.1, 9 Oct | c-204 |
| Opening run always ends on the review page; plants takes the same | DR2.1, pm | c-205 |
| Back follows the page's context, read from the service's own state | DR2.1 | c-206 |
| Origin page offers the overview return controls | 7 Oct, DR1 | c-207 |
| Pickers, CPH and permanent address pages end with the primary button alone | 7 Oct, DR1 | c-208 |
| No contact page is left to carry hub-worded controls | 7 Oct, DR2.1 | c-209 |
| While amending, overview pages get the amend ending; pickers, CPH and permanent address show "Save and return" | 7 Oct | c-210 |
| **Replaced:** the soft save is withdrawn. On every page with both buttons, "Save and return to overview" makes the same checks as "Save and continue". How far they reach is settled by c-372 | 26 Oct, 27 Nov | c-211 |
| Log out stays last in the navigation on every frontend | 7 Oct | c-212 |
| Address book item goes to the INS address book from both frontends and both sets | 9 Oct | c-213 |
| Logo links to gov.uk; service name to each set's or frontend's own dashboard home | 9 Oct | c-214 |
| Feedback link stays the APHA service desk email, plants included | DR1 | c-215 |
| No page shows the signed-in identity | Animals frontend | c-216 |
| Address search is built in no environment until the lookup is real, and is parked as concept work; manual entry is built now | 9 Oct, 9 Nov | c-217 |
| The commercial transporter's Northern Ireland search uses the INS lookup filtered to BT postcodes; blocked on the lookup alone | 9 Oct, 6 Nov | c-218 |
| Choosing a different type starts a new notification; the old one is untouched | 9 Oct | c-219 |
| No template mode is built on the type question while templates are parked | 4 Nov, 9 Nov ID | c-220 |
| Country of origin labels subdivisions "<territory> (<parent>)", sorted by label, in both sets | DR2.1, 9 Oct | c-221 |
| Taking germinal lines out of the live-animals catalogue is the commodity-search ticket's work, now landed | 10 Nov | c-222 |
| The real commodity lines and fields stay; the prototype's hidden fields are not copied | 9 Oct | c-223 |
| Commodity pages keep their real paths | 9 Oct | c-224 |
| Performance tests change in each increment whose change breaks a k6 script | 7 Oct, 9 Oct | c-225 |
| Port of exit options read "<name> - <code>" | DR2.1 | c-226 |
| Germinal products is a sibling set at /germinal-products, started from its own route | 9 Oct | c-227 |
| The germinal set holds only germinal products; there is no mixed case | 9 Oct | c-228 |
| Embryos and ova are separate catalogue items (EMBRYO, OVA); a combined line carries EMBRYO meanwhile | 9 Oct | c-229 |
| The germinal catalogue's content is MDM's; V4 still decides which germinal fields apply | V4, 9 Oct, 11 Nov | c-230 |
| Germinal gross weight is asked and stored per species line, in each species block on Commodity details | 27 Nov, 9 Oct | c-231 |
| Germinal gross weight and temperature are optional | V4 | c-232 |
| Temperature is asked once and stored on every line | V4, DR2.1 | c-233 |
| A germinal line's mandatory count is Quantity (unit/pieces), 1 to 1,000; Number of packages is optional where V4's list names it | V4, 9 Oct | c-234 |
| A germinal species counts as identified once its entry holds one identifier | 9 Oct, V4 | c-235 |
| Arrival details page stays at port-of-entry | 9 Oct | c-236 |
| Documents page returns without ?from= markers | 9 Oct | c-237 |
| No template-mode guard on documents; templates never offer it | 9 Oct | c-238 |
| Permanent address storage shape is the real model's | 9 Oct | c-239 |
| CPH, permanent address and contact pages use real paths and field names | 9 Oct | c-240 |
| No new link to the kept contact edit route | DR2.1 | c-241 |
| CPH, permanent address and contact error states keep "Error: " and HTTP 400 | Rulings | c-242 |
| Pages return to the overview by the flow's fallback, with no from=hub marker | 9 Oct | c-243 |
| The germinal overview shows "Units/pieces" and "Packages/boxes" cards and no weight card | DR2.1, 9 Oct | c-244 |
| Review, declaration and confirmation keep their real paths | 9 Oct | c-245 |
| A draft's review shows the view header with its Draft status and stays editable | 9 Oct | c-246 |
| Confirmation's "Create a new notification" keeps today's mechanism, styled as a link | 9 Oct | c-247 |
| No template guard on the declaration | 9 Oct | c-248 |
| No /dashboard redirect | 9 Oct | c-249 |
| Home and drill-down links use each service's own paths; category lists sit in their own frontends | 9 Oct | c-250 |
| Lists keep the prototype's content; each list's own frontend names addresses and parameters | 9 Oct | c-251 |
| The list banner stays triggered by the redirect flag, in animals and plants | 9 Oct | c-252 |
| The INS service names the tab and search parameters | 9 Oct | c-253 |
| Only transporters carry a transporter authorisation number | 9 Oct | c-255 |
| Phone stays free text up to 20 characters | Address book, V4 silent | c-256 |
| Templates pages use real paths and field names | 9 Oct | c-258 |
| Template ids are the backend's design | 9 Oct | c-259 |
| A notification does not record its template | 9 Oct | c-260 |
| No whole-template edit mode | 9 Oct | c-261 |
| No POST handler on a template page | 9 Oct | c-262 |
| No section allow-list redirect | 9 Oct | c-263 |
| No template-mode URL guards | 9 Oct | c-264 |
| Template creation offers Live animals and Germinal products only | 9 Oct | c-265 |
| A template's category is the set it was made in | 9 Oct | c-266 |
| Amendment buttons post the service's own fields | 9 Oct | c-267 |
| ?cancelled=1 stays; no success banner after cancelling | 9 Oct, DR2.1 | c-268 |
| The deletion message shows on the set's own list through ?deleted=1 | pm | c-269 |
| The deletion banner does not dismiss itself, in every set | pm, accessibility | c-271 |
| The category is stored on the record only; no event or schema change | pm | c-272 |
| Live-animal lines carry LIVE_ANIMAL; germinal lines SEMEN or EMBRYO until MDM separates ova | 9 Oct | c-273 |
| Journey pages keep real paths; germinal uses /germinal-products | 9 Oct | c-274 |
| Buttons keep the service's own fields | 9 Oct | c-275 |
| No from=hub, from=review or from=template-review markers | 9 Oct | c-276 |
| Every germinal species, a lone one included, needs one identifier before submit and Complete | V4, 9 Oct | c-277 |
| The catalogue's content is MDM's and out of scope; only the reference-data integration stays blocked on MDM | 11 Nov | c-278 |
| Germinal set asks "Total gross weight", stored per line in kilograms; no conditional temperature | 9 Oct | c-279 |
| No mixed live-and-germinal consignment behaviour is built | 9 Oct | c-280 |
| A germinal notification starts from the type question or the germinal set's own list | pm | c-281 |
| The germinal catalogue's content leaves the backlog as an MDM concern; the set goes ahead on the lines it holds | 11 Nov | c-282 |
| The germinal dates keep the MOJ date picker over a text input, built with the germinal identification dates | 9 Nov ID, 10 Nov | c-283 |
| Port search matches are not bolded, in animals or plants | pm | c-284 |
| **Overruled 6 November:** the address book manages transporters; only the commercial address search still waits, on the lookup (c-218) | pm, 6 Nov | c-285 |
| The template-review controls go on the transporter list as it stands | pm | c-286 |
| The no-JavaScript address search is built when the lookup lands; no live filtering | pm, 13 Nov, 9 Nov | c-287 |
| The CPH boxes follow the GOV.UK date input with no JavaScript; the server keeps its checks | 9 Nov ID | c-288 |
| No cancel-amend dialog on the CPH page; the Amend bar's "Cancel amend" goes to the confirmation page | pm | c-289 |
| Plants' contact page takes only the new intro and "Select an address" heading | pm | c-290 |
| Plants' contact page keeps the whole address book and no add link | pm | c-291 |
| The plants contact picker keeps its pagination and "Selected address" inset, and pages at eight | 25 Nov | c-292 |
| Plants' party cards drop telephone and email rows and read the address line by line | pm | c-293 |
| Import reference numbers stay selectable text; no Copy button is built | 13 Nov | c-294 |
| Each category list stays in its own frontend; "View dashboard" and drill-down Back links point there | tpl, pm | c-295 |
| The category is not published on the notification event | pm | c-296 |
| The INS home's germinal section waits with the summary information | pm | c-297 |
| No list carries a Back link to the overall home | pm | c-298 |
| The list uses GOV.UK and MoJ components, with no custom JavaScript | pm | c-299 |
| Plants' list drops its empty-list sentence | pm, DR2.1 | c-300 |
| Plants' card mirrors the component: "Submitted" blue tag, "Draft" tag, "Amend" yellow | pm, DR2.1 | c-301 |
| Plants' tabs, 8 a page, search, sort and filters wait on the plants backend (inc-200); the rest of plants' frame changes now | pm | c-302 |
| Address book category tabs are MoJ sub navigation | pm | c-304 |
| The address search is server-side find-an-address pages; the add-details step shows its fields straight away | pm, 13 Nov | c-305 |
| **Overruled 6 November:** "Transporter" is an option on "Choose an address type", third before "Branch" | pm, 6 Nov | c-306 |
| Plants' navigation gains no Templates item while templates are parked | tpl, 4 Nov | c-307 |
| "Use template" is a form post | pm | c-309 |
| Card Amend goes through the amend confirmation page, in every set | pm | c-310 |
| The strip reads "Amend" in every set, plants included | pm | c-311 |
| Plants' opening run ends on check your answers even when incomplete | pm | c-312 |
| **Replaced:** plants' lenient save is withdrawn; both buttons make the same checks | 26 Oct | c-313 |
| Each set's root renders its own notification list | pm, tpl | c-314 |
| The performance suite does not join the list reframe for a route move | pm | c-315 |
| Arrival and transit keep the "Error: " title prefix and named Remove buttons that work without JavaScript | pm | c-316 |
| Plants' Overview changes only where an animals overview row changes the same page | pm | c-317 |
| Country of origin is mandatory to proceed on both buttons | V4, 26 Oct | c-319 |
| The animals origin page shows "Select a country of origin"; plants keeps its own wording | V4 silent | c-320 |
| On the origin page both buttons make the same checks; a blank region code still saves | 26 Oct | c-321 |
| On the commodity page, Commodity details and the plants commodity type page, both buttons make the same checks | 26 Oct, 27 Nov | c-323 |
| Number of packages is asked where V4's list names the species' commodity, and withheld elsewhere | V4 | c-324 |
| The live-animals catalogue's names are whatever MDM serves | 9 Oct, V4 | c-328 |
| Remove on Commodity details keeps unsaved typed numbers | 26 Oct | c-329 |
| On the main import reason and additional details pages both buttons make the same checks | 26 Oct | c-332 |
| A species whose commodity needs no specific identifier is asked free-text Identification details and a Description | V4 | c-333 |
| A tattoo is asked on cattle and pigs as well as cats, dogs and ferrets | 11 Nov | c-334 |
| On every germinal page with both buttons the two make the same checks | 27 Nov, 26 Oct, 9 Oct | c-339 |
| A germinal commodity's code is the catalogue's eight-digit code | pm | c-340 |
| On arrival details and transit countries both buttons make the same checks | 26 Oct | c-341 |
| The port of entry offers every port MDM returns for GBNAG, in both sets | 9 Oct | c-342 |
| Four means of transport, stored AIRPLANE, RAILWAY, ROAD_VEHICLE, VESSEL, read Air, Rail, Road, Sea | V4, DR2.1 | c-343 |
| The germinal set asks transit countries on the same terms as live animals | 9 Oct, V4 | c-344 |
| Transit countries stay optional | V4 | c-345 |
| A transporter is mandatory to proceed on both buttons | V4, 26 Oct | c-346 |
| Both transporter forms take the Standard Address Block's fields and limits and DR2.1's labels | 11 Nov | c-347 |
| The Document type select offers the business's thirteen types in order; three wait on codelist codes | V4 | c-348 |
| Each document type keeps DR2.1's wording where both name it | V4 | c-349 |
| Any detail entered makes the add-a-document form a document, refused with an error for each missing one | 26 Oct, 10 Nov | c-351 |
| The date of issue accepts a one- or two-digit day and month with a four-digit year | DR2.1, V4 | c-352 |
| On upload documents both buttons make the same checks | 26 Oct, 27 Nov | c-353 |
| The four document fields keep their labels | V4 | c-354 |
| The attachment's format is taken from the file and checked against eight formats | V4, DR2.1 | c-355 |
| The CPH question applies to V4's seventeen commodity codes only | V4 | c-357 |
| A CPH number is 2, 3 and 4 digits, hinted "For example 12/345/6789", stored as nine digits | 11 Nov | c-358 |
| The contact address comes from the organisation's branch-address records, with no manual entry | 11 Nov, 9 Oct | c-359 |
| A new permanent address asks DR2.1's eight fields with County and no country | 11 Nov, 14 Oct | c-360 |
| Both buttons make the same checks; which answers a page needs comes from V4's markings | 26 Oct, V4 | c-361 |
| The germinal contact address page carries the live-animals save-button behaviour | 26 Oct, 9 Oct | c-362 |
| Only cats, dogs and ferrets need a permanent address | V4, DR2.1 | c-363 |
| A germinal notification needs action on the documents its set requires, with no identifier test | 10 Nov | c-366 |
| While amending, "Save and return to overview" makes the same checks, upload documents included | 26 Oct, 27 Nov | c-370 |
| The amend review's heading switches once a saved answer differs from the submitted one | 19 Nov, DR2.1 | c-371 |
| Commodity-area deltas are read from the frontend and tests repo, not the stale traces | Repo | c-374 |
| The commodity pages build no template behaviour while templates are parked | 4 Nov, 9 Nov ID, 9 Nov | c-375 |
| The number of animals accepts whole numbers up to 9,223,372,036,854,775,807, and the store widens | V4, 11 Nov | c-376 |
| Reference-data now serves a commodity search and species check backed by MDM | Repo | c-377 |
| A stale unweaned answer is cleared on the service's own applicability rule | 11 Nov | c-378 |
| No template-mode behaviour on main import reason or additional details | 4 Nov, 9 Nov ID | c-380 |
| The germinal commodity search goes to the commodity-search ticket; the page keeps the server-side search | 10 Nov | c-382 |
| Port and transit country searches keep the autocomplete's own announcements | 9 Nov, pm | c-383 |
| The INS front door's add pages are the one route to adding a transporter; the animals frontend's add pages go | 6 Nov | c-385 |
| The transporter list pages at eight, with an inset naming the chosen transporter | 25 Nov | c-386 |
| The transporter list searches on the server behind its button and Enter; no filtering as you type, no bolding | 13 Nov, pm | c-387 |
| The animals frontend's own source says what the transporter pages do today | Repo | c-391 |
| The address book is the system of record for transporters; the frontend's in-memory store is replaced | 6 Nov | c-392 |
| The section reads "Addresses" and its page and overview row "Consignment addresses", plants included | 17 Nov | c-393 |
| "County (optional)" stays on the add-address page the journey reaches | 14 Oct | c-395 |
| The add page is already DR2.1's "Add address and contact details" page | Repo | c-396 |
| A journey-added address record holds roles only, at least one, with no stored type | 5 Nov | c-397 |
| The animals frontend's own extract says what it does now | Repo | c-400 |
| The CPH and permanent address pages show the caption "Addresses" | 17 Nov | c-401 |
| The animals contact address page pages at eight with the "Selected address" restatement | 25 Nov | c-402 |
| The overview heading is "Notification task list"; a template's reads "Template task list" | 19 Nov | c-404 |
| The overview's fifth section reads "Addresses" with its number kept, its row "Consignment addresses" | 17 Nov | c-405 |
| The repository says what the live-animals overview now shows | Repo | c-406 |
| The review row reads "Port of exit" | 17 Nov | c-407 |
| The review row reads "Arrival date at port of entry" | 17 Nov, 27 Nov | c-408 |
| The review's section reads "Addresses", its card "Consignment addresses", its message "Complete consignment addresses" | 17 Nov | c-409 |
| No "Submitted action required" status, view warning, Continue, review error or list marking | 16 Nov | c-410 |
| Submitting records the submitted date and no outstanding items list; both come back with the banner | 19 Nov | c-411 |
| An unknown notification reference answers 404 "Page not found", in animals and plants | 19 Nov | c-412 |
| No template review, template sections or "Save template" button in this programme | 4 Nov | c-413 |
| The INS home has no "Use template" button or Templates item; it offers "Create new" alone | 4 Nov, 9 Nov, 9 Nov ID | c-416 |
| The Action needed card and drill-down wait on the banner and the INS requirements | 16 Nov, 19 Nov | c-417 |
| The list shows no "Action required" tag, error card or outstanding-items message | 16 Nov, 19 Nov | c-418 |
| No list offers a "Use template" button | 4 Nov, 9 Nov, 9 Nov ID | c-420 |
| Every list of an organisation's addresses is served a page at a time, role filter first | 25 Nov, 5 Nov | c-422 |
| The list takes repeatable roles plus search roles, so one request serves a whole tab | 5 Nov, 25 Nov | c-423 |
| An address's roles all come from one group, so it is listed on exactly one tab | 5 Nov | c-424 |
| A listed name breaks after its first word | DR2.1 | c-425 |
| The Transporter tab lists transporter records with a Commercial or Private type; no seventh role | 6 Nov, 5 Nov | c-426 |
| "Transporter" sits third on the address type question, before "Branch" | 5 Nov, 6 Nov | c-427 |
| The address-book theme's end-to-end claims and the November rulings say what add and edit do today | 25 Nov | c-428 |
| A create or update carrying an address type is refused with a 400 and a per-field message | 6 Nov | c-429 |
| One save reports every missing or invalid answer, roles included | 26 Oct, 7 Oct | c-430 |
| The edit page's Country select has no blank option unless the stored code is no longer served | 7 Oct | c-431 |
| "County (optional)" stays on the address book's add-details step | 14 Oct | c-432 |
| The templates pages read "Addresses" and "Consignment addresses" | 17 Nov | c-435 |
| A task list heading is spelled "task list", two words | 19 Nov | c-436 |
| Templates are built when the parking lifts; every adopted templates requirement carries that blocker | 4 Nov, 9 Nov, 9 Nov ID | c-437 |
| Amend, copy and delete accept a submitted notification with outstanding items as any other | 16 Nov | c-439 |
| A copy carries certified-for over as stored | 11 Nov | c-440 |
| The record holds no outstanding items list; the submitted date is still recorded | 19 Nov | c-441 |
| No "Submitted action required" status: the enum stays DRAFT, SUBMITTED, AMEND, DELETED | 16 Nov | c-442 |
| The submission event's data is the GBN-AG exchanged document and specified consignment | Repo | c-444 |
| A decision in the animals frontend's own design record is not one of the named overrides | 7 Oct, 9 Oct | c-445 |
| The deleted plants journey spec ruling is not restored | 19 Nov | c-448 |
| Every plants picker pages at eight and keeps the restatement of the chosen address | 25 Nov | c-449 |
| A page opened from a review Change link returns to the review when saved | 7 Oct | c-452 |

466 conflicts were settled this way.

## Already in place

1,657 adopted requirements already exist in the services. They need no build, only care not to break them. Each sits in the first group whose evidence backs it.

| Where the evidence is | Count | Requirements |
|---|---|---|
| Animals frontend, its fit traces and the shared suites | 1,018 | req-001, 009, 011 to 016, 021 to 025, 030 to 032, 035 to 050, 052 to 056, 066, 068, 070 to 074, 076 to 079, 082 to 090, 103, 104, 106, 107, 109, 111, 113 to 118, 120, 126, 129 to 162, 164 to 166, 171 to 177, 179, 180, 185 to 188, 194, 195, 197, 200 to 202, 205, 206, 209 to 212, 214, 215, 219 to 221, 223 to 228, 230 to 233, 235 to 247, 263 to 265, 268, 269, 272 to 279, 281 to 289, 292 to 295, 297, 298, 300, 304 to 326, 329 to 331, 333 to 347, 350 to 352, 355 to 360, 362 to 368, 370, 371, 373, 379 to 382, 384 to 388, 390 to 395, 399 to 406, 409, 411 to 418, 421 to 431, 433 to 437, 439 to 454, 459, 460, 464, 465, 467, 468, 473, 476, 478 to 481, 484 to 500, 502 to 504, 506 to 534, 537, 538, 540, 541, 544 to 547, 549 to 551, 556, 557, 559 to 583, 586 to 589, 591, 593 to 597, 599 to 608, 611, 615, 616, 618 to 620, 630, 632, 661 to 663, 665, 666, 668, 669, 672, 674, 676, 679, 681 to 695, 702 to 710, 714 to 727, 730, 733 to 748, 777 to 779, 783 to 786, 790 to 799, 801, 802, 804 to 807, 809 to 813, 820, 822 to 829, 833 to 836, 838 to 841, 843 to 848, 852, 853, 855 to 863, 866, 868 to 883, 885 to 894, 898 to 901, 911 to 919, 921 to 930, 932 to 938, 945, 1032, 1047, 1065, 1084, 1088, 1089, 1091, 1094, 1394, 1396 to 1398, 1402, 1405, 1406, 1410 to 1418, 1421 to 1428, 1432 to 1434, 1436, 1438, 1439, 1442, 1446 to 1454, 1459, 1460, 1468, 1476, 1478, 1487, 1610, 1611, 1613, 1614, 1616, 1617, 1619, 1630, 1635, 1637, 1638, 1640, 1641, 1644 to 1650, 1653, 1655, 1659 to 1661, 1674 to 1680, 1684, 1685, 1687, 1689 to 1691, 1693, 1694, 1696 to 1703, 1705 to 1708, 1715, 1723, 1743, 1753, 1755 to 1760, 1768, 1770, 1771, 1807 to 1811, 1813, 1821 to 1823, 1828, 1834, 1835, 1844, 1845, 1881, 1882, 1897, 1904, 1909, 1910, 1918, 1956, 1959, 1960, 1973 to 1975, 2026, 2061, 2078 to 2080, 2086 to 2088, 2105, 2122, 2123, 2125, 2130, 2135, 2142 to 2152, 2154, 2155, 2157, 2158, 2163 to 2165, 2169, 2174 to 2180, 2183, 2184, 2189, 2213, 2215, 2222 to 2224, 2226 to 2228, 2232 to 2234, 2239, 2240, 2242, 2243, 2245 to 2251, 2269, 2271, 2273, 2276, 2280 to 2282, 2285 to 2291, 2298, 2299, 2314, 2316 to 2320, 2326, 2328 to 2330, 2335, 2347, 2368, 2372, 2388 to 2417, 2419 to 2461, 2463 to 2476, 2522, 2523, 2525, 2528, 2529, 2532, 2533, 2535 to 2540, 2552, 2558, 2559, 2561, 2562, 2576 to 2582, 2590, 2591, 2637, 2648, 2712, 2734, 2757 to 2759, 2762, 2763, 2901, 2904, 2907, 2908, 2910 to 2912, 2918, 2919, 2922 to 2924, 2944, 2967, 2975 to 2977, 2990 to 2994, 3001, 3010, 3035, 3070, 3071 |
| INS front door, its read model and the address book | 252 | req-002, 004 to 006, 008, 461, 463, 953, 956 to 958, 960 to 963, 966, 968 to 970, 1020, 1021, 1024, 1026, 1027, 1108, 1109, 1111 to 1116, 1118 to 1127, 1129 to 1132, 1134 to 1146, 1148, 1149, 1151 to 1153, 1155 to 1159, 1161, 1162, 1164 to 1166, 1168, 1169, 1171 to 1176, 1179 to 1185, 1188, 1192 to 1198, 1200 to 1203, 1207, 1208, 1211, 1213, 1221 to 1223, 1226 to 1229, 1231, 1232, 1234, 1237 to 1245, 1247, 1251, 1252, 1254, 1255, 1257 to 1259, 1261 to 1274, 1276, 1278, 1280 to 1282, 1284, 1686, 1695, 1704, 1710, 1711, 1713, 1714, 1728, 1729, 1731, 1732, 1849, 1862, 1867 to 1869, 1874, 2040, 2041, 2046, 2199, 2212, 2216, 2217, 2219, 2260 to 2262, 2270, 2274, 2277, 2279, 2352 to 2354, 2357, 2358, 2360, 2362, 2363, 2565, 2566, 2569 to 2572, 2653 to 2666, 2668, 2669, 2671 to 2675, 2677, 2679, 2683 to 2690, 2692 to 2697, 2784 to 2786, 2799, 2800, 2830 to 2834, 2945 to 2947, 3007, 3008, 3050, 3066 |
| Plants frontend | 121 | req-598, 1407, 1662, 1663, 1911 to 1917, 1929 to 1931, 1935 to 1949, 1952 to 1954, 1976 to 1979, 1992, 1993, 1995 to 1998, 2001 to 2003, 2005 to 2024, 2033, 2037, 2070 to 2074, 2084, 2091 to 2094, 2120, 2128, 2136, 2252 to 2255, 2303, 2321, 2336, 2484, 2488, 2489, 2491 to 2514, 2520, 2534, 2722, 2753, 2920, 2921, 3091 |
| Animals backend | 118 | req-501, 548, 1395, 1409, 1437, 1477, 1488 to 1531, 1533, 1535 to 1537, 1539 to 1545, 1547 to 1554, 1557 to 1562, 1565 to 1572, 1576, 1577, 1579, 1585, 1586, 1588 to 1590, 1592, 1593, 1595 to 1601, 1987, 2201, 2209, 2367, 2376, 2385, 2713, 2865 to 2870, 3072 to 3074, 3078, 3079 |
| Reference data and the stub | 27 | req-1744, 1745, 1754, 1871, 2256, 2259, 2574, 2575, 2872 to 2877, 2880 to 2887, 2894, 2897, 3081, 3083, 3086 |
| Tests repo and end-to-end traces only | 88 | req-007, 361, 462, 474, 609, 610, 614, 633, 636 to 641, 644, 645, 657 to 659, 667, 671, 673, 675, 677, 696 to 698, 781, 1095, 1147, 1187, 1401, 1546, 1580, 1581, 1604 to 1608, 1618, 1625, 1651, 1664, 1712, 1716, 1727, 1815, 1824, 1830, 1860, 2208, 2218, 2220, 2294, 2304, 2342, 2355, 2361, 2373 to 2375, 2379, 2380, 2531, 2542, 2544 to 2548, 2550, 2554, 2563, 2900, 2905, 2913 to 2915, 2932 to 2936, 2939, 2940, 2943, 3052 |
| Performance suite | 3 | req-1853, 1861, 2925 |
| Rulings, V4, DR1 or design only: confirm before passing on | 30 | req-060 to 064, 374, 931, 1719 to 1722, 1725, 1746, 1748, 1749, 1812, 1858, 1902, 1903, 1906, 1950, 1963, 1966 to 1970, 2050, 2257, 2293 |

## The increments

### Ready to go

The table is in build order. A row builds once every row in its Lands after cell has landed. A theme marked "merged" has already landed on main.

A **Review point** is a check the owner makes once the theme is built. The build never waits for it mid-run.

| Id | What it delivers | Criteria | Repos | Lands after | Theme |
|---|---|---|---|---|---|
| inc-239 | A success banner only when an action sends the trader back to the list | 4 | frontend | nothing | animals-dashboard |
| inc-277 **Review point** | Plants rulings records carry the decisions now in force | 8 | plantsfrontend | nothing | recorded-decisions-plants |
| inc-278 | The plants journey specification and guides say what the set now has | 19 | plantsfrontend | inc-277 | recorded-decisions-plants |
| inc-285 **Review point** | The status strip names the notification's type before its reference, in live animals and plants | 12 | frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-286 | The origin task completes only once the region of origin code question is answered | 5 | frontend, tests | nothing | prototype-catch-up |
| inc-288 | The stub's country and port tests, both frontends' captured country and port lists, and the suite's country names follow the regenerated stub data (takes in inc-303) | 12 | stub, frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-289 | In stub mode the INS address book's Country select offers the captured reference-data countries | 3 | insfrontend, tests | nothing | prototype-catch-up |
| inc-290 | The commodity page inset names the health certificate; a new commodity clears an unweaned answer it no longer needs | 5 | frontend, tests | nothing | prototype-catch-up |
| inc-291 **Review point** | Commodity names on the commodity page come from MDM | 5 | referencedata, frontend, tests | nothing | prototype-catch-up |
| inc-292 | The k6 live-animals walk visits the import reason page and searches a term the catalogue matches | 2 | perftests | nothing | prototype-catch-up |
| inc-294 **Review point** | Commodity details names each commodity and species, asks for packages on every package-count commodity and uses the full width | 12 | frontend, tests | nothing | prototype-catch-up |
| inc-295 | Main import reason and additional details: Back to the page before, exit ports by port type, the design's layout | 11 | frontend, tests | nothing | prototype-catch-up |
| inc-296 | The main import reason task completes on its own answers; no submission without reason, follow-ups and additional details | 12 | frontend, tests | nothing | prototype-catch-up |
| inc-298 | Identification details: inset, Back link, selected commodities summary and commodity sections | 11 | frontend, tests | nothing | prototype-catch-up |
| inc-299 | Identification details: identifier order and field labels per species | 10 | frontend, tests | nothing | prototype-catch-up |
| inc-300 | Identification details: the one-identifier hint and the blank-panel errors | 9 | frontend, tests | nothing | prototype-catch-up |
| inc-301 | Arrival details: today's date as the hint example, and Save and continue back to the overview | 8 | frontend, tests | nothing | prototype-catch-up |
| inc-302 **Review point** | Overview: a stale arrival date and an empty transit list show To do | 6 | frontend, tests | nothing | prototype-catch-up |
| inc-304 | The chosen transporter shows on its own with Change and Remove; one transporter per notification | 12 | frontend, tests | nothing | prototype-catch-up |
| inc-305 | The transporter list pages at eight, with the chosen transporter named above the table | 8 | frontend, tests | inc-304 | prototype-catch-up |
| inc-306 **Review point** | Adding a transporter mid-journey opens the address book's transporter pages and returns to the transporter list | 10 | insfrontend, frontend, tests | nothing | prototype-catch-up |
| inc-307 | The address book's add-a-transporter pages read as the design when reached from the journey | 10 | insfrontend, tests | inc-306 | prototype-catch-up |
| inc-308 | The transporter pages refuse bad answers with the design's messages and offer its country select | 8 | insfrontend, tests | inc-307 | prototype-catch-up |
| inc-309 | The address book holds a transporter's approval status apart from its deleted status | 4 | addressbook, frontend, tests | nothing | prototype-catch-up |
| inc-312 | Removing a document asks for confirmation on its own "Delete this document?" page | 16 | frontend, tests | nothing | prototype-catch-up |
| inc-313 | Save and return to overview on Upload documents makes the same checks as Save and continue | 3 | frontend, tests | inc-312 | prototype-catch-up |
| inc-315 | Remove a party's address on consignment addresses; every street line in a party's inset; the review reads each party back as name, lines and country (takes in inc-328) | 10 | frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-316 | The Consignment addresses task status counts every section shown; the Overview shows "Transit countries" only when required (takes in inc-337) | 12 | frontend, tests | nothing | prototype-catch-up |
| inc-317 | Fraud warning on the place of destination picker, a medium search label on every picker, and what each picker offers and saves (takes in inc-318) | 15 | frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-319 | Permanent address page: guidance, the question, animal cards by common and scientific name, full-width cards, a checked email | 11 | frontend, tests | nothing | prototype-catch-up |
| inc-320 | Consignment addresses and review: who is asked for a CPH number, each animal's permanent address, removing a CPH or the permanent addresses | 16 | frontend, tests | inc-315, inc-319 | prototype-catch-up |
| inc-321 **Review point** | While amending, question pages end with "Save and return", "Save and continue" and "Save and return to overview", all making the same checks | 11 | plantsfrontend, frontend, tests | nothing | prototype-catch-up |
| inc-322 | While amending, the pickers, CPH and permanent address pages end with "Save and return" and "Save and continue" | 7 | frontend, tests | inc-321 | prototype-catch-up |
| inc-323 | Plants consignment contact page: intro, heading, picker layout, eight a page with a selected-address inset, and its amend endings | 15 | plantsfrontend, tests | nothing | prototype-catch-up |
| inc-324 | Plants contact page's return controls name the Overview; a plants copy asks for the contact address again (takes in inc-354) | 9 | plantsfrontend, tests | inc-323 | prototype-catch-up |
| inc-325 | The add-address page from a party picker names the role, skips the type step, and takes the design's legend, labels, messages and widths | 11 | insfrontend, tests | nothing | prototype-catch-up |
| inc-326 | The add-address round trip from every party picker is proved end to end, refusals included, in both Docker stacks | 10 | insfrontend, frontend, tests | nothing | prototype-catch-up |
| inc-327 | The party edit page narrows country to the UK for destination-side parties, refuses an unlisted country with one message, and hints the county | 6 | frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-329 | Receiving addresses stay in the UK; the receiving add form is a UK address form | 7 | addressbook, insfrontend, tests, perftests | nothing | prototype-catch-up |
| inc-330 | Address type and add-details pages take the new headings, labels, country list and success message | 14 | insfrontend, tests | nothing | prototype-catch-up |
| inc-331 | The edit page asks what the address can be used for, with the new layout and wording | 15 | insfrontend, tests | nothing | prototype-catch-up |
| inc-333 | Address book search: placeholder, no clear link, transporter search by approval number | 6 | insfrontend, tests | nothing | prototype-catch-up |
| inc-334 | Address view and delete pages: labels, roles row, insets and delete wording | 10 | insfrontend, tests | inc-330 | prototype-catch-up |
| inc-335 **Review point** | Address book pages return a user to the animals journey page they came from | 7 | insfrontend, tests | nothing | prototype-catch-up |
| inc-336 | Both commodity total cards always show a figure, summed over every species' saved counts | 5 | frontend, tests | nothing | prototype-catch-up |
| inc-338 **Review point** | A saved page returns to the overview or the review it was opened from | 8 | frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-339 | Plants' opening run ends on check your answers even when incomplete; its overview heads the task list visibly | 8 | plantsfrontend, tests | nothing | prototype-catch-up |
| inc-340 | Arrival details stops a save only without a means of transport; commodity details only without a required number of packages | 6 | frontend, tests | nothing | prototype-catch-up |
| inc-342 **Review point** | The view header gathers Amend, Copy as new and Delete in one Actions menu, with a grey Draft tag and a blue Submitted tag, in live animals and plants | 12 | frontend, plantsfrontend, tests | nothing | prototype-catch-up |
| inc-343 | The review reads the commodity, species, transport and CPH answers as the design writes them, treats documents as optional, and fills the full width | 12 | frontend, tests | nothing | prototype-catch-up |
| inc-344 | The tests prove the review, declaration and confirmation paths left unproven, and find the review's cards by structure | 12 | frontend, tests | inc-342, inc-343 | prototype-catch-up |
| inc-345 | The local stub holds "answers differ from submitted" as a stored yes-or-no flag | 3 | frontend, tests | nothing | prototype-catch-up |
| inc-349 | The declaration opens ticked when already confirmed; submitting keeps recording the submitted date | 7 | frontend, tests | nothing | prototype-catch-up |
| inc-350 **Review point** | The amend confirmation asks "Amend this notification?" with a summary and "Yes, amend" or "No, cancel"; plants' amend review offers Delete | 14 | plantsfrontend, frontend, tests, perftests | nothing | prototype-catch-up |
| inc-352 **Review point** | A complete notification's opening run ends on its overview; the poultry-by-rail transit walk reaches submitted | 10 | stub, frontend, tests | nothing | prototype-catch-up |
| inc-129 **Review point** | The live animals list reframed in place, scoped to the organisation; plants' list and the germinal list copy take the same frame | 9 | plantsfrontend, frontend, tests | germinal-products (inc-141) | animals-dashboard |
| inc-126 | "Notification has been deleted." with a "Success" banner, and the cards' facts and status styles, on the live animals, plants and germinal lists | 16 | backend, plantsfrontend, frontend, tests | inc-129; germinal-products (inc-185); overview-and-review (inc-110) and manage-notifications (inc-120, 121, 125), merged | animals-dashboard |
| inc-135 | Tabs "Submitted", "Draft and Amend" and "Past" | 6 | backend, frontend, tests | inc-126 | animals-dashboard |
| inc-136 | Search and sort as one form that really searches and sorts | 9 | backend, plantsfrontend, frontend, tests | inc-135; design-snagging (inc-210), merged | animals-dashboard |
| inc-137 | "Additional filters" for arrival date, date range and status | 11 | backend, frontend, tests | inc-136 | animals-dashboard |
| inc-138 | 8 a page with numbered pages, and no results count or empty-list message | 7 | backend, plantsfrontend, frontend, tests | inc-136, inc-137 | animals-dashboard |
| inc-172 | The germinal list takes the rest of the reframed frame, with its own card facts | 3 | frontend, tests | inc-126, inc-137; germinal-products (inc-141, inc-017) | animals-dashboard |

### Blocked

#### Waiting on the INS dashboard's requirements

Sam and the people they are agreed with must firm up the INS dashboard's requirements (Sam, 9 October). Several rows also wait on a second thing, named in the table.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-128 **Review point** | The INS home becomes the overall dashboard; the k6 readiness probe follows its heading | insfrontend, tests, perftests | ins-dashboard |
| inc-132 **Review point** | Action needed page; also waits on the banner design and the outstanding-items rule | insbackend, insfrontend, tests | ins-dashboard |
| inc-133 | Search and sort on Action needed | insbackend, insfrontend, tests | ins-dashboard |
| inc-134 | Action needed glance card; also waits on the outstanding-items rule | insfrontend, tests | ins-dashboard |
| inc-139 | Live animals Summary glance cards; also waits on the banner | backend, frontend, tests | animals-dashboard |
| inc-143 | Status updates cards and page; also waits on the authorities' outcomes | insbackend, insfrontend, tests | ins-dashboard |
| inc-144 | Inspection required page; also waits on the inspection selection feed | insbackend, insfrontend, tests | ins-dashboard |
| inc-145 | Germinal section on the INS home; also waits on the outstanding-items rule | insfrontend, tests | ins-dashboard |
| inc-146 | Plants glance cards; also waits on plants publishing to the INS read model | insfrontend, tests | ins-dashboard |

#### Waiting on a real source of completion

The PIMS Dynamics integration owners must send post-submission outcomes, completed included. Sam and the service owner name that source (16 November).

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-142 | Cards show the authorities' outcomes: delayed and past, "View" and the status-updated count; also waits on the INS dashboard's requirements | backend, frontend, tests | animals-dashboard |
| inc-347 | A finished notification shows a green "Past" tag and offers no amend | backend, frontend, tests | prototype-catch-up |
| inc-351 | A completed notification can be copied and deleted but not amended | backend, frontend, tests | prototype-catch-up |

#### Waiting on MDM

Whoever owns the MDM integration must serve commodity types and the catalogue entries these rows need.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-293 | The commodity page offers each commodity's types from MDM and narrows the species to the chosen type | referencedata, frontend, tests | prototype-catch-up |
| inc-297 | The unweaned question for pigs, sheep and goats once the catalogue holds them | frontend, tests | prototype-catch-up |
| inc-341 | A poultry-by-rail notification walked from create to submitted, once MDM serves the chicken species page | stub, tests | prototype-catch-up |

#### Waiting on EUDPA-774

Both rows wait for the save and continue work to merge to the animals frontend's main. It merged as pull request 468, so both can move to ready.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-287 | The origin page ends with Save and continue and both overview return controls, and both save buttons make the same checks | frontend, plantsfrontend, tests | prototype-catch-up |
| inc-346 | Saving a page reached from a review Change link returns to the review, the CPH number included | frontend, tests | prototype-catch-up |

#### Waiting on the INS address lookup

Sam must pick address search up again, and the INS backend's owners must make the lookup real.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-282 | Find an address by postcode before the address form, in the address book and the consignee, importer and destination sections | stub, insbackend, insfrontend, frontend, plantsfrontend, tests | waiting-on-design |
| inc-310 | Find a transporter's address by postcode on both add-a-transporter pages | stub, insbackend, insfrontend, tests | prototype-catch-up |

#### Waiting on the plants backend

The owners of trade-imports-plants-backend, outside the programme, must add what each row names.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-200 | Plants' list tabs, 8 a page, search, sort and filters; needs a query by status, keyword and date | plantsfrontend, tests | animals-dashboard |
| inc-355 | Plants' amend review headed "Review before re-submitting" once an answer differs; needs an "answers differ" flag; also lands after inc-350 | plantsfrontend | prototype-catch-up |

#### Waiting on a decision from Sam

Each row builds only if Sam answers one way.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-314 | Save and continue on Upload documents returns to the overview or review the trader came from. If main's one-page-order rule (req-2397) stands, the row is dropped | frontend, tests | prototype-catch-up |
| inc-332 | A Branch address type with its own branch address role; builds only on a yes to question 40 (c-499) | addressbook, insfrontend, tests | prototype-catch-up |

#### Waiting on approved transporters

Ian parked approved transporters (6 November). The product owner must unpark them and name the list.

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-311 | Offer commercial transporters from the approved-transporter list | frontend, tests | prototype-catch-up |

#### Waiting on the outstanding-actions banner

The interaction designer must settle the banner's wording, placement, look and trigger (Sam, 16 November).

| Id | What it delivers | Repos | Theme |
|---|---|---|---|
| inc-348 | Outstanding actions on a submitted notification show in a banner-style alert, read from the items kept at submission | backend, frontend, tests | prototype-catch-up |

### Not being built

| Id | What it was | Status |
|---|---|---|
| inc-194 | Address search's search-only layout and live results | Deferred with address search |
| inc-196 | "Use template" on the live animals list | Deferred with templates |
| inc-271 | The needs-action view names missing identifiers | Deferred until the banner |
| inc-284 | Manage notifications, second pass: amend confirmation summary, plants' Copy as new header, the no-JavaScript route, k6 and test assertions | Deferred: Ian, 28 November |
| inc-353 | Find an address by postcode from the real address lookup | Deferred with address search |
| inc-014 | Commodity search as the trader types | Dropped: the commodity-search ticket's work |
| inc-030 | Transit add and remove with JavaScript | Dropped: design answered 13 November |
| inc-093 | CPH boxes with JavaScript | Dropped: interaction designer, 9 November |
| inc-147 | "Information is missing" on the list card | Dropped: 16 November ruling |
| inc-162 | A templates sort | Dropped with templates |
| inc-189 | Country search announcements | Dropped: 9 November ruling |
| inc-193 | Pickers filtering as the trader types | Dropped: design, 13 November |
| inc-195 | Amend and cancel confirmations as dialogs | Dropped: they are pages |
| inc-198 | Copy buttons on import reference numbers | Dropped: design, 13 November |
| inc-245 | The obligation model | Dropped: Sam, 10 November second ruling |
| inc-130, inc-131, inc-140 | Card facts, status styles and the list banner | Merged into inc-126 |
| inc-192 | Germinal date calendar | Merged into the germinal branch's inc-053 |
| inc-270 | Incomplete identifiers flag action | Merged into overview-and-review's inc-266 |
| inc-279 | Plants guides | Merged into inc-278 |
| inc-303 | Ports fixtures recaptured in both frontends | Merged into inc-288 this run |
| inc-318 | What a party picker offers and saves | Merged into inc-317 this run |
| inc-328 | The review reads each party back as name, lines and country | Merged into inc-315 this run |
| inc-337 | "Transit countries" on the Overview only when required | Merged into inc-316 this run |
| inc-354 | A plants copy asks for the contact address again | Merged into inc-324 this run |

**Check these ordering decisions:**

- The list reframe follows the germinal set. inc-129 waits on germinal inc-141, and inc-126 on germinal inc-185. Only inc-239 can land before the germinal branch.
- inc-126 could land earlier if germinal's own delete row took the new message itself.
- inc-287, inc-346, inc-314 and inc-332, and question 18: settled after the run, under the summary.
- inc-321 and inc-350 change the germinal pages in the same increment by default. Those pages live on the germinal branch until it merges. Either build after it, or the germinal branch picks the change up.
- inc-297 and inc-341 wait on MDM catalogue content. The goal calls new catalogue content out of scope, not blocked. They could build on the catalogue as served, or drop.
- inc-352 walks poultry by rail to submitted, while inc-341 does the same walk and waits on MDM's chicken species page. Check inc-352 can reach it on today's catalogue.
- inc-291 changes only the commodity search and its selected panel. Other pages naming a commodity follow in a later row. The stored notification's mapper stays with the germinal branch.
- Several rows may be too big to review: inc-278 (19 criteria), inc-126, inc-312 and inc-320 (16 each), inc-317, inc-323 and inc-331 (15 each).
- The combine review merged 5 pairs. It kept the rest apart: too much for one plan, another row's open question, or a dependency cycle.
- inc-284 holds 9 requirements kept out of the started manage-notifications theme (Ian, 28 November). That theme has now closed, so they could join prototype-catch-up.
- inc-132 depends on inc-147, which is dropped. That link no longer holds it back.

## Themes

Each theme builds on its own branch and machine. No two themes touch the same code.

| Theme | Ready | Blocked | Touches | Lands after |
|---|---|---|---|---|
| prototype-catch-up | inc-285, 286, 288, 289, 290, 291, 292, 294, 295, 296, 298, 299, 300, 301, 302, 304, 305, 306, 307, 308, 309, 312, 313, 315, 316, 317, 319, 320, 321, 322, 323, 324, 325, 326, 327, 329, 330, 331, 333, 334, 335, 336, 338, 339, 340, 342, 343, 344, 345, 349, 350, 352 | inc-287, 293, 297, 310, 311, 314, 332, 341, 346, 347, 348, 351, 355 | Pages already merged in the animals, plants and INS frontends; the address book; the backend notification; reference-data commodities; stub fixtures; k6 scripts; their tests | nothing: can start now |
| recorded-decisions-plants | inc-277, inc-278 | — | Plants set spec ledgers, journey spec, fixtures and docs | consignment-parties, journey-foundation, overview-and-review, all merged: can start now |
| animals-dashboard | inc-239, inc-129, inc-126, inc-135, inc-136, inc-137, inc-138, inc-172 | inc-139, inc-142, inc-200 | Live animals, germinal and plants dashboard folders, list reads in persistence, the backend's list query and sort, k6 list endpoints, list tests, the germinal end-to-end folder | germinal-products; manage-notifications and overview-and-review, merged |
| type-question-and-templates | split off to `feat/NO_JIRA-design-release-2-1-type-question-and-templates` | — | The backend template store, animals templates and template review, the INS type question and home controls, plants' commodity type page | design-snagging, merged |
| germinal-products | split off to `feat/EUDPA-854-design-release-2-1-germinal-products` | — | The germinal set folder and routes, the notification mapper, backend germinal fields and outbox, the INS type question, germinal tests | type-question-and-templates; 9 merged themes |
| journey-foundation | merged from `feat/EUDPA-691-design-release-2-1-journey-foundation`, closed | — | Both animals and plants journey flow and shared layout, the shared flows and base page in tests | nothing |
| reference-lists | merged from `feat/EUDPA-692-design-release-2-1-reference-lists`, closed | — | Country and port services in three frontends, reference-data, the MDM stub fixtures | nothing |
| origin-page | merged from `feat/EUDPA-695-design-release-2-1-origin-page`, closed | — | Animals and plants origin pages and their tests | nothing |
| commodities-and-reason | merged from `feat/EUDPA-693-design-release-2-1-commodities-and-reason`, closed | — | Animals commodity search and details, import reason, additional details, their obligations, the k6 walk | design-snagging, journey-foundation |
| arrival-and-transit | merged from `feat/EUDPA-694-design-release-2-1-arrival-and-transit`, closed | — | Animals port of entry and transit countries, plants arrival pages | design-snagging, journey-foundation, reference-lists |
| design-snagging | merged from `feat/EUDPA-720-design-release-2-1-design-snagging`, closed | — | The accessible autocomplete component, shared styles, transport copy, origin snags | journey-foundation, reference-lists |
| documents | merged from `feat/EUDPA-724-design-release-2-1-documents`, closed | — | Animals documents page, document types, the backend's accompanying documents | design-snagging, journey-foundation |
| address-book | merged from `feat/EUDPA-707-design-release-2-1-address-book`, closed | — | The address book service and the INS address book pages | reference-lists |
| identification-and-permanent-address | merged from `feat/EUDPA-796-design-release-2-1-identification-and-permanent-address`, closed | — | Animals identification and permanent address pages, the backend's AnimalIdentifier | commodities-and-reason, design-snagging, journey-foundation, type-question-and-templates |
| overview-and-review | merged from `feat/EUDPA-696-design-release-2-1-overview-and-review`, closed | — | Animals hub and check answers, plants review, declaration and confirmation | arrival-and-transit, design-snagging, identification-and-permanent-address |
| manage-notifications | merged from `feat/EUDPA-845-design-release-2-1-manage-notifications`, closed | — | Amend, cancel amend, delete and notification actions in both frontends, the backend's copy, the k6 journeys | overview-and-review |
| transporters | merged from `feat/EUDPA-781-design-release-2-1-transporters`, closed | — | Animals transporter pages and service, the address lookup stub and INS lookup | address-book, documents, journey-foundation, reference-lists |
| consignment-parties | merged from `feat/EUDPA-805-design-release-2-1-consignment-parties`, closed | — | Animals addresses page, pickers, CPH and contact; plants' address-book service | address-book, design-snagging, identification-and-permanent-address, journey-foundation |
| test-hygiene | merged from `feat/NO_JIRA-design-release-2-1-test-hygiene`, closed | — | Type-ahead and caption fit specs, client helpers, the tests repo README | arrival-and-transit, commodities-and-reason, design-snagging, documents, journey-foundation, origin-page |
| ins-dashboard | — | inc-128, 132, 133, 134, 143, 144, 145, 146 | The INS read model, drill-down feature folders, notification list, k6 INS page and readiness checks | animals-dashboard, germinal-products |
| waiting-on-design | — | inc-282 | Client-side enhancements, the address lookup stub and INS lookup, the INS add page, party pickers | prototype-catch-up, germinal-products and 9 merged themes |
| obligation-model | — | — | Obligation models in both frontends; holds only the dropped inc-245 | nothing |

In no theme: inc-270, merged into overview-and-review's inc-266; inc-284 and inc-353, both deferred.

**Cross-theme dependencies:**

- inc-129 (animals-dashboard) on inc-141 (germinal-products): the first reframe row changes the germinal list copy in the same increment.
- inc-126 (animals-dashboard) on inc-185 (germinal-products): the deletion message changes on the germinal list too, so germinal delete comes first.
- inc-172 (animals-dashboard) on inc-141 and inc-017 (germinal-products): it reframes the germinal list and totals the germinal quantity.
- inc-126 on overview-and-review (inc-110) and manage-notifications (inc-120, 121, 125), both merged: the list follows the rebuilt overview and actions.
- inc-136 and inc-200 (animals-dashboard) on design-snagging (inc-210), merged: they build on its list snags.
- inc-132 (ins-dashboard) on inc-126 (animals-dashboard), and on the dropped inc-147.
- inc-145 (ins-dashboard) on inc-141 (germinal-products): the INS germinal section links to the germinal list.
- inc-128 (ins-dashboard) on the type question (inc-149): the INS home follows it.
- inc-196 (deferred) on type-question-and-templates (inc-151): "Use template" needs the Manage templates page.
- No prototype-catch-up row depends on another theme's row.

## For the split branches

Each branch below adds or changes rows in its own backlog for these requirements. Every full statement is in `distil/requirements.json`.

### type-question-and-templates

Branch `feat/NO_JIRA-design-release-2-1-type-question-and-templates`, backlog `shared/design-release-2-1/themes/type-question-and-templates/backlog.json`.

| Requirement | What happened | What it now says |
|---|---|---|
| req-2595 | New since the split | While a template is created, Commodity details lets a blank field pass and flags only an invalid entered value |
| req-2632, 2633 | New since the split; blocked on templates | Template-mode arrival details needs no means of transport; arrival and transit end with "Save and continue", "Save and return to template" and "Cancel and return to template" |
| req-2049 | New since the split; blocked on templates | Template question pages: both buttons check an entered answer as the notification page does |
| req-2842 to 2846 | New since the split; blocked on templates | Manage templates: "Help with templates" details, its wording and warning; one list for both categories |
| req-2847 to 2851 | New since the split; blocked on templates | "Make template" from a submitted notification: name page, review, cancel and discard |
| req-2852 to 2856 | New since the split; blocked on templates | Return goes to the template review; review title, "Save template" and "Delete"; no task list Back link; named Change links |
| req-003 | Changed since the split | The type question's options in order, no hint, none pre-selected on a new start |
| req-119 | Changed since the split | Commodity pages return to check answers, or to the overview when opened from it |
| req-543 | Changed since the split | Template mode skips Upload documents, in the shared journey flow |
| req-407 | Changed since the split | Amending: the transporter list shows "Save and return", "Save and continue", "Save and return to overview" |
| req-408 | Changed since the split | From a template review: one "Save and return" and a "Cancel" link, animals only |
| req-2107 | Changed since the split; blocked on templates | In template mode each picker's "Add a new address" round trip and "Edit details" work as in a notification |
| req-2202 | Changed since the split; blocked on templates | On every template page with both buttons, the two make exactly the same checks |
| req-167, 290, 291, 814 to 818, 1291 to 1298, 1300 to 1314, 1316 to 1334, 1336, 1338, 1340, 1343 to 1354, 1356, 1358 to 1361, 1363 to 1365, 1367 to 1382, 2048, 2052 | Changed since the split | Now blocked until Sam picks templates up again (4 and 9 November rulings) |
| req-010, 091, 941, 942, 943, 964, 965, 1299 | No longer to build | Out of scope: templates parked |

### germinal-products

Branch `feat/EUDPA-854-design-release-2-1-germinal-products`, backlog `shared/design-release-2-1/themes/germinal-products/backlog.json`.

| Requirement | What happened | What it now says |
|---|---|---|
| req-2132 | New since the split | A number of animals above 9,223,372,036,854,775,807 is refused with an error naming that figure; the store holds a number that large |
| req-1429 | New since the split | A copy carries over certified-for, unweaned and storage temperature |
| req-782 | New since the split | While amending, the hub's status line shows a "Cancel amend" link to the cancel-amendment confirmation page |
| req-1831 | New since the split | Adding an address from a germinal party picker crosses to the INS address book by the same handshake as live animals |
| req-057 | New since the split | Every English string on the type and origin pages has its Welsh counterpart, germinal set included |
| req-2364 | New since the split | On a germinal view header, "Copy as new" posts its own form; Amend and Delete are links outside it |
| req-2365 | New since the split | "Amend this notification" on the view header is a link to the amend confirmation page, in every set |
| req-123 | Changed since the split | Each germinal species block asks "Quantity (unit/pieces)" for that species, in a text field with no hint |
| req-1837 | Changed since the split | The germinal hub's total cards are regions "Quantity summary" and "Packages summary", with the other blocks as regions too |
| req-1806 | Changed since the split | The germinal specs live in the tests repo's animals project, under `germinal-products` folders |
| req-1762 | Changed since the split | Germinal Commodity details lists errors by question, all species for one question before the next |
| req-1787 | Changed since the split | A blank quantity shows "Enter the quantity", linked to that species' field |
| req-1788 | Changed since the split | A quantity not a whole number of 1 or more shows "Enter a whole number greater than 0" |
| req-1880 | Changed since the split | A copy keeps its source's category: a germinal copy is a germinal draft only the germinal set opens |

Nothing on this branch is no longer to build.

## Where the requirements came from

- 42 sources gave 22,803 claims. 22,568 held, 235 were refuted and dropped, and 699 missed claims were added.
- Reconcile weighed 32 areas apart: start and origin, commodities, commodity details, reason and additional details, animal identification, germinal products, arrival and transit, transporters, transporter records, documents, consignment parties, party address add and edit, CPH permanent and contact, notification hub, review and submit, declaration and submitted, dashboard home, notification list, address book list, address book add and edit, address lookup, templates, manage notifications, notification record, reference lists, recorded decisions for animals, recorded decisions for plants, plants set docs, journey flow, whole journeys, test suites, layout and sign-in.
- 2,916 requirements: 2,367 adopted (430 new and 280 to change, so 710 to build; 1,657 already in place), 89 questions and 460 out of scope.

| Source | Claims | Held | Refuted | Missed, added | Cited | Requirements backed (in scope) |
|---|---|---|---|---|---|---|
| Sam, 27 November | 28 | 28 | 0 | 0 | 28 of 28 | 90 (86) |
| Ian, 25 November b | 40 | 40 | 0 | 0 | 37 of 40 | 24 (22) |
| Ian, 25 November | 41 | 40 | 1 | 1 | 41 of 41 | 32 (30) |
| Ian, 23 November | 15 | 15 | 0 | 0 | 15 of 15 | 11 (11) |
| Sam, 19 November | 41 | 41 | 0 | 2 | 42 of 43 | 40 (35) |
| Sam, 17 November | 20 | 20 | 0 | 1 | 21 of 21 | 40 (39) |
| Sam, 16 November | 21 | 21 | 0 | 1 | 22 of 22 | 36 (24) |
| Ian, 16 November | 46 | 46 | 0 | 1 | 23 of 47 | 9 (7) |
| Design, 13 November | 31 | 31 | 0 | 0 | 28 of 31 | 24 (12) |
| Ian, 11 November | 40 | 40 | 0 | 1 | 22 of 41 | 58 (37) |
| Sam, 10 November b | 49 | 49 | 0 | 1 | 28 of 50 | 18 (15) |
| Sam, 10 November | 24 | 24 | 0 | 1 | 14 of 25 | 23 (17) |
| Sam, 9 November | 23 | 22 | 1 | 1 | 16 of 23 | 38 (25) |
| Interaction designer, 9 November | 48 | 48 | 0 | 2 | 32 of 50 | 37 (25) |
| Ian, 6 November | 74 | 74 | 0 | 2 | 73 of 76 | 65 (56) |
| Paul, 5 November | 53 | 52 | 1 | 3 | 51 of 55 | 34 (33) |
| Sam, 4 November | 25 | 25 | 0 | 3 | 10 of 28 | 32 (17) |
| Sam, 26 October | 26 | 26 | 0 | 2 | 28 of 28 | 57 (55) |
| Paul, 14 October | 19 | 19 | 0 | 1 | 14 of 20 | 6 (5) |
| Sam, 9 October afternoon | 302 | 301 | 1 | 5 | 271 of 306 | 525 (438) |
| Sam, 9 October templates | 52 | 52 | 0 | 0 | 50 of 52 | 76 (62) |
| Sam, 9 October | 200 | 199 | 1 | 2 | 199 of 201 | 421 (364) |
| Sam, 7 October | 23 | 23 | 0 | 0 | 14 of 23 | 95 (88) |
| V4 data fields | 648 | 646 | 2 | 17 | 663 of 663 | 223 (202) |
| DR1 parity notes | 88 | 88 | 0 | 1 | 89 of 89 | 64 (50) |
| DR1 parity backlog | 481 | 481 | 0 | 64 | 545 of 545 | 173 (140) |
| Prototype source | 2,081 | 2,062 | 19 | 69 | 2,128 of 2,131 | 1,368 (1,195) |
| Prototype traces | 1,592 | 1,581 | 11 | 48 | 1,626 of 1,629 | 1,089 (988) |
| Prototype specs | 1,166 | 1,160 | 6 | 26 | 1,179 of 1,186 | 735 (654) |
| backend | 565 | 557 | 8 | 12 | 569 of 569 | 179 (155) |
| insbackend | 244 | 244 | 0 | 3 | 247 of 247 | 5 (1) |
| addressbook | 440 | 437 | 3 | 6 | 443 of 443 | 84 (81) |
| referencedata | 225 | 222 | 3 | 12 | 234 of 234 | 42 (30) |
| stub | 581 | 581 | 0 | 7 | 588 of 588 | 19 (16) |
| frontend | 3,014 | 2,973 | 41 | 60 | 3,033 of 3,033 | 1,306 (1,218) |
| insfrontend | 1,008 | 1,003 | 5 | 23 | 1,026 of 1,026 | 332 (314) |
| plantsfrontend | 2,928 | 2,891 | 37 | 85 | 2,976 of 2,976 | 403 (343) |
| tests | 2,606 | 2,556 | 50 | 47 | 2,602 of 2,603 | 987 (897) |
| perftests | 234 | 233 | 1 | 11 | 244 of 244 | 37 (30) |
| Animals fit traces | 1,948 | 1,921 | 27 | 81 | 2,002 of 2,002 | 795 (744) |
| INS fit traces | 250 | 248 | 2 | 27 | 275 of 275 | 105 (98) |
| End-to-end traces | 1,463 | 1,448 | 15 | 70 | 1,518 of 1,518 | 798 (736) |
| **Total, 42 sources** | **22,803** | **22,568** | **235** | **699** | **23,066 of 23,267** | |

- Every source backs at least one requirement. No source has under a tenth of its working set cited.
- Sam's 4 November ruling has the lowest share, 10 of 28. Its uncited claims are about branch names, the type question theme and who merges it: process, not service behaviour.
- insbackend backs 5 requirements, only one in scope.
- Strongest: req-594 and req-1391 rest on 12 sources each; req-608, req-1079, req-1256 and req-1259 on 11. 21 more rest on 10: req-025, 040, 068, 134, 137, 144, 150, 234, 509, 564, 603, 611, 727, 892, 1032, 1046, 1052, 1084, 1108, 1410, 2130.
- 432 in-scope requirements rest on one source: frontend 109, backend 69, plantsfrontend 60, insfrontend 36, tests 36, prototype source 33, Sam 9 October 19, addressbook 16, referencedata 11. Then prototype specs 7; Sam 9 October afternoon, end-to-end traces and prototype traces 6 each; stub 4; V4 and animals fit traces 3 each.
- Sam 10 November b and Sam 19 November back 2 each. perftests, Sam 7 October, Sam 16 November and INS fit traces back one each.
- Inferred claims only, in scope: req-060, 061, 062, 063, 064, 267, 373, 957, 1351, 1372, 1746, 1747, 1748, 1752, 1812, 1851, 1856, 1902, 1903, 1905, 1927, 1928, 2213, 2257, 2576, 2601, 2803, 2805, 2855, 3078.
- Resting on a gap only: req-2695. On an inference and a gap only: req-950, 1184, 1300, 1699, 1894, 2036, 2863.
- Confirm before passing on: the 30 requirements in place on rulings or design alone, and the requirements above that rest on inferences or gaps.

| Count | Number |
|---|---|
| Requirements | 2,916 |
| Adopted | 2,367: 1,657 exist, 430 new, 280 change |
| Questions | 89 |
| Out of scope | 460 |
| Conflicts | 511: 466 settled by precedence, 45 questions |
| Areas | 32 |
| Backlog rows | 113: 62 todo, 25 blocked, 5 deferred, 10 dropped, 11 merged |
| Requirements in this backlog's rows | 472 |
| Requirements in the open split themes | 261 |
| Themes | 6 here, 16 split off (14 merged and closed) |

## Out of scope

460 requirements are not built.

| Why | Count | Requirements |
|---|---|---|
| Templates, parked | 18 | req-010, 091, 819, 941, 942, 943, 964, 965, 1038, 1299, 1846, 2623, 2650, 2651, 2718, 2732, 2743, 2986 |
| Nothing action-required until the banner is designed | 12 | req-902, 903, 904, 905, 906, 907, 908, 939, 940, 2111, 2113, 2776 |
| Design has answered by dropping it | 12 | req-348, 349, 353, 354, 592, 711, 712, 713, 1393, 1951, 1986, 2039 |
| The 26 November design no longer shows it | 14 | req-649, 789, 803, 1083, 1216, 1285, 1622, 1863, 1864, 1957, 2043, 2044, 2310, 2864 |
| The separate commodity-search ticket's work | 6 | req-1782, 2229, 2230, 2231, 2583, 2584 |
| Approved transporters, parked | 5 | req-396, 397, 398, 2173, 2284 |
| Reference-list content, handed to MDM | 22 | req-026, 027, 028, 029, 065, 093, 094, 095, 096, 097, 098, 099, 100, 101, 302, 303, 1766, 1767, 1818, 2384, 2594, 2928 |
| Search mechanics the real component replaces | 7 | req-017, 020, 621, 622, 623, 624, 1908 |
| Other notification types | 7 | req-059, 1668, 1764, 1921, 1922, 1923, 1924 |
| URL paths, field names, data shapes and owners the prototype does not decide | 26 | req-271, 477, 626, 821, 1016, 1128, 1341, 1342, 1355, 1357, 1362, 1366, 1430, 1829, 1855, 1879, 1887, 2593, 2613, 2622, 2736, 2783, 2836, 2978, 3004, 3067 |
| Prototype mechanics, seed data and defects | 58 | req-189, 190, 378, 383, 410, 419, 438, 469, 471, 625, 750, 751, 776, 946, 947, 1017, 1018, 1106, 1189, 1286, 1287, 1289, 1384 to 1389, 1486, 1665, 1666, 1667, 1681, 1682, 1742, 2196, 2197, 2204, 2649, 2652, 2731, 2733, 2751, 2764, 2767, 2782, 2837 to 2841, 2857, 2858, 2927, 2950, 2985, 2995, 3002 |
| Set aside by a conflict, a ruling or an accessibility duty | 26 | req-033, 627, 629, 642, 952, 959, 1003, 1035, 1087, 1097, 1104, 1107, 1150, 1170, 1225, 1290, 1847, 1920, 2045, 2206, 2207, 2308, 2369, 2624, 2747, 2750 |
| Duplicates | 21 | req-2103, 2366, 2386, 2952 to 2954, 2956 to 2959, 2961 to 2965, 2968 to 2970, 2972 to 2974 |
| No longer supported by the evidence | 5 | req-1532, 1534, 1574, 1583, 2214 |
| The DR1 parity backlog is not a source of requirements | 8 | req-192, 369, 555, 1031, 1190, 1288, 1734, 2082 |
| Data V4 de-scopes, or that comes from sign-in | 6 | req-1802, 1803, 1804, 1805, 2190, 2983 |
| Plants keeps its own, or has parked it | 31 | req-1925, 1926, 1955, 1962, 1972, 1981 to 1985, 1991, 1994, 2025, 2047, 2056, 2059, 2062, 2063, 2064, 2075, 2095, 2096, 2104, 2108, 2110, 2116, 2129, 2168, 2192, 2323, 2518 |
| Weighed in another area | 65 | req-184, 198, 266, 270, 301, 375, 482, 552, 949, 1028, 1029, 1030, 1564, 1657, 1658, 1765, 1778, 1779, 1816, 1817, 1961, 2038, 2058, 2060, 2081, 2106, 2115, 2117, 2118, 2119, 2121, 2160, 2182, 2191, 2221, 2235, 2258, 2297, 2301, 2340, 2343, 2350, 2378, 2517, 2519, 2549, 2553, 2555, 2556, 2560, 2714, 2777, 2778, 2871, 2890, 2929, 2951, 2988, 3000, 3003, 3005, 3037, 3039, 3068, 3098 |
| Suite mechanics, test data and gaps in the evidence | 18 | req-1609, 1669, 1670, 1671, 2238, 2302, 2345, 2351, 2371, 2543, 2699, 2765, 2930, 2931, 2979, 2989, 3006, 3064 |
| The specification document, not the service | 5 | req-2161, 2167, 2181, 2185, 2211 |
| Welsh sign-off | 7 | req-376, 475, 554, 948, 2418, 2592, 2698 |
| Page sign-off and maturity are their own reviewed change | 6 | req-2324, 2339, 2370, 2754, 2971, 3093 |
| Nothing designed, or nothing to build | 9 | req-191, 1883, 2341, 2344, 2348, 2462, 2889, 2948, 2949 |
| Problems for the owning teams | 66 | req-193, 377, 553, 1105, 1154, 1191, 1283, 1481 to 1485, 1538, 1555, 1556, 1563, 1573, 1575, 1578, 1582, 1584, 1587, 1591, 1594, 1602, 1603, 1717, 1718, 1724, 1726, 1730, 1733, 1873, 2109, 2292, 2295, 2296, 2349, 2377, 2381, 2382, 2383, 2387, 2477, 2478, 2479, 2515, 2516, 2541, 2551, 2667, 2735, 2835, 2888, 2891, 2898, 2937, 2941, 3051, 3065, 3075, 3076, 3077, 3080, 3082, 3084 |

Among the problems for owning teams:

- req-1482, req-1556, req-1730, req-1154, req-2292 and req-3051 are security or platform findings for the owning teams. The detail is in the programme's local files.
- req-2941 is a gap in security scan coverage, for the tests repo's owners. The detail is in the programme's local files.
- req-2937 is a gap in accessibility scan coverage.
- New this run: an animals backend publisher setting and a document retention gap (req-3075, req-3076), and an API description gap (req-3077).
- Also new: reference-data's client timeouts and its missing tests (req-3082, req-3084), a tests-repo event model gap (req-3080) and address book housekeeping (req-3065).

## Terms used

| Term | Meaning |
|---|---|
| CDP | The Defra platform the services deploy to |
| Closed theme | A split theme whose branch has merged; it takes no new work |
| CPH | County parish holding number |
| DR1 | Design Release 1 and its parity judgements |
| DR2.1 | Design Release 2.1, the prototype pinned at commit c2078fb (26 November) |
| EUDPA-774 | The save and continue work, now merged, that some return links waited on |
| GB-NIR, XI | Two codes for Northern Ireland; question 18 asks which one a transporter stores |
| GBN-AG | The animals notification and its reference prefix |
| INS | Import Notification Service, the front door holding the home, type question and address book |
| ITAHC | Intra-trade animal health certificate |
| k6 | The performance-test tool the perftests suite runs |
| MDM | Master data management, which owns reference-list content |
| MoJ | Ministry of Justice design system components |
| Overview | A notification's task list page, once called the hub |
| PIMS Dynamics | The authorities' case system that would send post-submission outcomes |
| Review | The check your answers page before the declaration |
| Review point | A check the owner makes once a theme is built; the build never waits for it |
| Set | One journey in a frontend: live animals, germinal products, or plants |
| Split theme | A theme built on its own branch and backlog |
| V4 | The Live Animals and Germinals Data Fields page in Confluence |

