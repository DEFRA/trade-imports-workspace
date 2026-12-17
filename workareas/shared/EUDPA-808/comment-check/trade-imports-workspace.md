# PR comment check: trade-imports-workspace #406 @ 5ecce340
Counts: Fixed 45, Partly fixed 0, Not done 1, Declined 3, Out of ticket 5 (of 54 rows)

## Author claims that do not hold
- #25 "the count is now 19, what EcsEventEncoderTest has today" (6351c0e2, 16 Dec): it was 19 at animals-backend 7c4f437, but animals-backend 87a7180 (17 Dec, B-3) added two tests. The test now has 21 `@Test` methods, so unit.md:543 is stale again. The Proves cell also leaves out the new warn-on-dropped-key cases.
- #37, #38, #39 "no longer apply: the change is no longer on this branch (04164de2)": true for #406 (no `tim/src/build` change against origin/main). But the same change is now PR #427 (head 3559b4a7, unchanged since the review), and all three findings are still open there (see "## PR #427").
- #40, #54 (and the key half of #49): grouped as "follow-up ticket EUDPA-912". That is a deferral of this ticket's own code, not older code: `eventFields` is new on EUDPA-808 in every Node service (animals main had `journeyEventFields`; ins-frontend main has no log-fields.js).
- #53, "follow-up ticket EUDPA-911": `.github/scripts/package.json` (`@defra/cdp-log-pipeline`) is new on EUDPA-808 in the Java services (for example animals-backend adds 10 files there). The Dependabot gap is this ticket's.

## Rows still open in this ticket
- #25, docs/best-practices/java/testing/unit.md:543, Minor. The count says 19 but the test has 21 (87a7180 added `encode_shouldNotWriteAnErrorKeyValuePair_andWarnNamingTheKey_whenTheLineCarriesAThrowable` and `encode_shouldKeepTheFirstValue_andWarnNamingTheKey_whenANestedKeyIsGivenTwice`). Ledger item 15 (new).

## Declined by the author
- #40, deferred to EUDPA-912 (To Do). Reason: pino-logging.md §4 (line 112) says which key each service takes. Holds only in part: the output field (`event.reference`) is the same everywhere, so AC 7 holds, and the doc is now accurate. But the two key names were created on this branch, which breaks the "one concept, one name across twin repos" rule now.
- #54, deferred to EUDPA-912. Same reason, and the same answer as #40.
- #53, deferred to EUDPA-911 (To Do). Reason: Dependabot does not yet cover `.github/scripts` npm. As a deferral this is reasonable, but it is not older code: EUDPA-808 added the package in all six Java services.

## Out of ticket
- #22 (part), EUDPA-909. spring-boot.md:882 ("Bad, from `ExternalCallMetrics`") and the first sentence of :902 ("`ExternalCallMetrics.measure` catches…") match origin/main:870/:886 word for word. `ExternalCallMetrics` is not on origin/main in reference-data or dynamics-gateway either. The sentences this branch rewrote in :902 are now true: every Java `ExternalCallRecorder` logs "External call failed" with `error.type`/`error.message` and no throwable, and reference-data's carries `http.response.status_code`.
- #35, EUDPA-909. The names already differ on origin/main: animals test-support.js:485/502 `refusalLogLine`/`saveFallbackLogLine`, plants :153/176 `refusalLogged`/`saveFallbackLogged`. origin/main frontend.md:142-143 already listed the plants names. The branch rewrote only the row text, not the names.
- #37, #38, #39, no ticket named. Not on #406: the reverts 04164de2 (and c5771a26, 5a026644) take it out, and `git diff origin/main...5ecce340 -- tim/src/build tim/README.md` is empty. Judged on #427 below.

## Non-EUDPA-808 commits on the branch
- Every non-merge commit in origin/main..5ecce340 names EUDPA-808 (`git log --invert-grep --grep=EUDPA-808` is empty). The rest are 5 `Merge origin/main` commits.
- The 9 December review flagged three EUDPA-808 commits that are not structured logging. They are still in the history, but each is reverted on the branch, and the net diff has none of their files (docker/, tim/src/build, tim/src/commands):
  - c65c7e88 "tim sonar coverage lists the files…" (tim sonar, not logging), reverted by 5a026644
  - eb179273 "dev Node frontends 120s start period" (dev stack healthcheck, not logging), reverted by c5771a26. It lives on as PR #426.
  - 08601e76 "tim build duplication skips package and import statements" (tim tooling, not logging), reverted by 04164de2. It lives on as PR #427.
- The tim golden and fixture changes in the net diff (rules.test.js, detect-tech.json, review-prepare.json and others) follow from adding logging.md to the rules and the review routes, so they are logging work.
- The separate PRs #426 and #427 carry the EUDPA-808 key but are not structured-logging work (scope creep under this ticket's key).

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .claude/rules/code-quality.md:82 | Major | No partial field list or "CDP drops every other field" | Fixed (ee21f797) | Fixed | :82 states the principle and points at logging.md; the phrase is gone from .claude |
| 2 | code-quality.md:83 | Major | Good example uses LogFields.withTenantMessage | Fixed | Fixed | :84 Good uses `LogFields.withTenantMessage(...).setCause(...)` |
| 3 | code-quality.md:83 | Major | Bad example: message-only, valid | Fixed (ee21f797) | Fixed | Bad is `addKeyValue(LogFields.ERROR_MESSAGE, getMessage())` |
| 4 | codex/fix.md:45 | Major | Drop restated parenthetical | Fixed (1f2d40df) | Fixed | codex/ has no logging.md mention, not in diff |
| 5 | codex/implement.md:76 | Major | Same as #4 | Fixed | Fixed | same |
| 6 | codex/implement.md:77 | Minor | Anchored path | Fixed (removed) | Fixed | parenthetical removed |
| 7 | codex/review.md:67 | Major | Anchored path | Fixed (removed) | Fixed | parenthetical removed |
| 8 | increment-build-loop.js:737 | Major | HOUSE_RULES matches logging.md | Fixed | Fixed | HOUSE_RULES is word for word code-quality.md |
| 9 | review/assets/routing.json:84 | Major | logging.md in springboot route | Fixed (33d2b681) | Fixed | springboot bestPractice ends with logging.md |
| 10 | FILE_REVIEWER.md:301 | Major | Flag Rule 6 PII at any level | Fixed (788929ee) | Fixed | "Personal or sensitive data… any level… Rule 6"; no "at INFO" left |
| 11 | WALKER.md:101 | Minor | Cite cell is one relative path | Fixed (35e77cac) | Fixed | Cite `logging.md` |
| 12 | service-observability/LOGGING.md:116 | Major | Every line describes one Java failure line | Fixed via services | Fixed | services log "External call failed", no setCause; LOGGING.md :18,:38-41,:98,:124-129,:185,:208-212,:222-223 agree |
| 13 | LOGGING.md:134 | Major | Step 2 is true of encoder and wiring | Fixed (aca75412, 5ecce340) | Fixed | :147-176 name logback-console-appender.xml (all 6 repos), copy only when missing, nesting list |
| 14 | LOGGING.md:92 | Major | Name every Node service; eventFields key | Fixed (da0f870c, 11f9b184) | Fixed | :100 "In every Node service"; :64-67 links pino §4 |
| 15 | NODE.md:77 | Major | Refusal fields as send.js writes | Fixed (ae059e6f) | Fixed | NODE.md:76-80 matches animals/plants send.js (err, status, event, tenant, user) |
| 16 | NODE.md:107 | Major | Each claim its own reason | Fixed (40474ad7) | Fixed | metric (METRICS.md) and field (CDP drops) reasons split |
| 17 | plan-review-checklist.md:15 | Major | Row 7 defers to code-quality.md | Fixed (91fae513) | Fixed | row 7 cites code-quality.md (Logging and errors) |
| 18 | IMPLEMENTOR.md:116 | Major | Same rule as code-quality.md | Fixed (0bdd7618) | Fixed | restated id rule removed (#51 route); summary sits under "house rules in code-quality.md" |
| 19 | java/aws-sdk-v2.md:476 | Major | AWS code in error.code | Fixed (0f4fdc80) | Fixed | `.addKeyValue("error.code", …)`; LogFields has no ERROR_CODE |
| 20 | java/modern-java.md:241 | Major | No personal data in example | Fixed (9513ad2d) | Fixed | Port/Country codes |
| 21 | modern-java.md:393 | Major | Examples use LogFields | Fixed | Fixed | withReference, withTenantMessage, withUserId; no literal keys |
| 22 | java/spring-boot.md:904 | Major | Cited class, message and fields match code | Fixed (5ecce340) + EUDPA-909 for the rest | Out of ticket | branch-written text true; ExternalCallMetrics lines identical to origin/main |
| 23 | spring-boot.md:821 | Major | LogFields keys in examples | Fixed (3ef36e26) | Fixed | no `addKeyValue("` or `MDC.put("` left in java/ docs except error.code |
| 24 | spring-boot.md:660 | Major | One owner for blank secret | Fixed (81300c68) | Fixed | `@Value("${admin.secret}")` + isBlank refusal; AppConfig has no adminSecret; bullet :705 matches |
| 25 | java/testing/unit.md:543 | Minor | Count matches EcsEventEncoderTest | Fixed (19) | Not done | animals-backend now has 21 tests (87a7180); ledger 15 |
| 26 | logging.md:31 | Major | One home for request ID, or say what differs | Fixed (f733cd9f) | Fixed | :30 http.request.id = hapi request.info.id (request-logger.js:17); trace.id = CDP id |
| 27 | logging.md:38 | Major | Form column matches named fields | Fixed (24b90913) | Fixed | :39 no event.type; action/outcome forms given |
| 28 | logging.md:106 | Major | log.logger requirement written | Fixed (206c1683) | Fixed | Rule 3 :57 lists nested log.logger; :115 points to rule 3 |
| 29 | node/code-style.md:268 | Minor | Pointer out of Bad sample | Fixed (16de7446) | Fixed | link in prose at :278 |
| 30 | node/hapi.md:248 | Major | journeyLogArguments documented in pino §4 | Fixed (da0f870c) | Fixed | pino-logging.md:114 documents it, including isErrorLogged |
| 31 | pino-logging.md:175 | Major | One field for notification ref; same value | Fixed (941e968f) | Fixed | 4a table has no reference in tenant.message; :145/:149 both journeyId |
| 32 | pino-logging.md:110 | Major | Say each service's key | Fixed | Fixed | :112 names journeyId vs notificationReference by repo |
| 33 | pino-logging.md:612 | Minor | Mixin wording; retry names both | Fixed (e773f636) | Fixed | :277, :442, :620-631 say mixin; :192 "animals and plants frontends" |
| 34 | node/testing/frontend.md:143 | Major | Rows 138/143/184 true | Fixed (11f9b184) | Fixed | recordingLogger, saveFallbackLogged tenant.*, linesAtLevel animals+plants |
| 35 | frontend.md:142 | Major | One helper name across twins | EUDPA-909 | Out of ticket | names differ on origin/main in both repos |
| 36 | frontend.md:184 | Major | Row for every ecs-log-lines export | Fixed (11f9b184) | Fixed | every export in all 4 files has a row; ANY_ECS_ERROR/noTypeChosenLine no longer exist |
| 37 | tim/src/build/duplication.js:92 | Major | Patterns inside jscpdArgs | No longer applies | Out of ticket | not on #406; open on #427 |
| 38 | duplication.js:101 | Major | README says imports skipped | No longer applies | Out of ticket | not on #406; open on #427 |
| 39 | duplication.test.js:109 | Major | Positive Java clone test | No longer applies | Out of ticket | not on #406; open on #427 |
| 40 | pino-logging.md:110 | Major | One eventFields key in 5 services | EUDPA-912 | Declined | key split is new on this branch; doc now accurate |
| 41 | spring-boot.md:904 | Major | Paragraph states current message/cause | Fixed via services | Fixed | code went back to "External call failed", no throwable; :902 says so |
| 42 | LOGGING.md:187 | Major | Tests row true | Fixed via services | Fixed | :222 "no throwable" matches the no-setCause recorders |
| 43 | LOGGING.md:188 | Major | IT row true | Fixed via services | Fixed | :223 "no error.stack_trace" matches |
| 44 | LOGGING.md:37 | Major | Field table agrees with step 1 | Fixed via services | Fixed | :41 stack_trace Node only; :98 Java writes only error.type/message |
| 45 | LOGGING.md:114 | Major | Drop dangling guard parenthetical | Fixed via services | Fixed | parenthetical gone |
| 46 | frontend.md:143 | Major | saveFallback ids in tenant.* | Fixed | Fixed | row says tenant.id + tenant.message |
| 47 | LOGGING.md:92 | Major | Every Node service runs pipeline | Fixed (11f9b184) | Fixed | :100-105 |
| 48 | LOGGING.md:116 | Major | One owner for Java failure line | Fixed (aca75412, d937f316) | Fixed | LOGGING.md step 1 owns it; spring-boot :902 one sentence + link |
| 49 | pino-logging.md:110 | Major | pino §4 owns the Node helper contract | Fixed + EUDPA-912 | Fixed | §4 :110-114 owns it; LOGGING.md links; key unification is #40/#54 |
| 50 | frontend.md:143 | Major | Fix row 143 once | Fixed | Fixed | as #34 |
| 51 | code-quality.md:82 | Major | One owner for the log-field rule | Fixed | Fixed | code-quality.md owns it; HOUSE_RULES copy; codex/IMPLEMENTOR/frontend-change restatements gone |
| 52 | spring-boot.md:902 | Major | LogFields owns the Java keys in examples | Fixed (3ef36e26) | Fixed | as #21/#23 |
| 53 | config/dependency-sets.json:1 | Major | Dependabot covers .github/scripts npm | EUDPA-911 | Declined | package new on EUDPA-808; deferral, not older code |
| 54 | pino-logging.md:110 | Major | One eventFields key | EUDPA-912 | Declined | as #40 |

## PR #427
Head 3559b4a7 (`fix/EUDPA-808-duplication-skip-imports`), the same commit the review saw. The author has not replied on #427, and the #406 reply ("no longer on this branch") does not deal with these findings. It is not structured-logging work. No ledger items (the ledger belongs to #406).

| # | File:Line | Sev | Reviewer asked (short) | Verified | Evidence |
|---|---|---|---|---|---|
| 37 | tim/src/build/duplication.js:92 | Major | Patterns local to jscpdArgs | Not done | `git show 3559b4a7:tim/src/build/duplication.js` :92-96 still module-scope const, read only at :102 |
| 38 | duplication.js:101 | Major | tim/README.md says imports not counted | Not done | README not in the diff; 3559b4a7 README "tim build duplication" section (:1583) has no "package and import" text |
| 39 | duplication.test.js:109 | Major | Positive test: Java pair with shared imports + copied block reported | Not done | test file has only the two absence tests (`clones` toEqual []); no Java clone-reported test |
