# PR comment check: trade-imports-reference-data #57 @ d2d8105
Counts: Fixed 54, Partly fixed 3, Not done 2, Declined 15, Out of ticket 5 (of 79 rows)

## Author claims that do not hold
- #36 "the LogFields Javadoc is true of every key, in 350db07": it still says "keys of the key-value pairs". TRACE_ID, URL_PATH and HTTP_REQUEST_METHOD are MDC keys (RequestTracingFilter:38-50, HealthCheckLogFilter:22). 350db07 only added "and helpers ..." (for another item, 97).
- #62 "CapturedConsole owns turning console output into JSON lines, in 9c8d470": EmfMeterRegistryIT.mdmCallDocument:90-98 still runs its own lines/filter/EmfDocuments.parse pipeline, with a second ObjectMapper. 9c8d470 only touched EcsLoggingIT and CapturedConsole.
- #63 "every captured event is event or events in CapturedLogs, in d17c5d5": assertLogsStandInFor(ILoggingEvent line, ...) at CapturedLogs:135 still says `line`.
- #31 "Javadoc rewritten as one statement of what it writes": line 16 still gives the CDP framing ("the fields CDP keeps in the nested form CDP keeps them in"), and lines 36-37 still give callers advice ("MDC values are strings, so a field CDP types as a number is a key-value pair").
- #37 "the NamedValuesText Javadoc describes only the text it returns": it still says "Writes the values a log line decided on, which no mapped field holds" (lines 8-11). of() returns a String.
- #51 listed as "older than this ticket": this branch edited that test's lines (the MDC key became TRACE_ID and its Given/When/Then comments were deleted), so the file is not untouched.
- "CI is green on the latest commit": not checked here (read-only code check).

## Rows still open in this ticket
- #31, EcsEventEncoder.java:16 (and :36-37), Major: the CDP rationale and the numeric-field advice are still in the class Javadoc. Ledger 11.
- #36, LogFields.java:6, Minor: the Javadoc is untrue for the MDC keys. Ledger 12.
- #37, NamedValuesText.java:9, Major: the Javadoc still says "Writes" and describes the log-field mapping. Ledger 13.
- #62, testsupport/CapturedConsole.java:43, Major: two homes still parse console JSON (CapturedConsole and EmfMeterRegistryIT with EmfDocuments.parse). Ledger 14.
- #63, testsupport/CapturedLogs.java:135, Major: assertLogsStandInFor still names its ILoggingEvent `line`. Ledger 15.

## Declined by the author
- #1: deferred to EUDPA-911 (Dependabot for .github/scripts). This branch adds package.json, so the row is not out of ticket. Holds as a deferral: EUDPA-911 exists, links to EUDPA-808 and has ACs for this gap.
- #2, #11, #72: CI does not run the log check's own tests, because the extra step was judged not worth its cost. Weak: it is one `npm --prefix .github/scripts test` step, and without it the AC 6 guard can be weakened unseen. EUDPA-911's notes confirm the gap.
- #6: the author could not make the name-order test fail with the sort removed. Partly holds: the test is still not proven to fail, and the seam the reviewer suggested was not tried.
- #7, #9, #73: no shared temp-directory helper, because CI does not run these tests. Does not hold: the house test rule does not depend on CI. run-check.test.js still has its own mkdtempSync/writeKeptLineTo with no cleanup, and SUMMARY_OF_ONE_LINE is duplicated.
- #8: the line numbers are right today, so no test was added. Weak: no test pins line 2 after a skipped line.
- #10: `.github/**` was kept in the coverage exclusions. Holds: sonar-maven-plugin 5.9.0 (pom:333) scans every file by default, so .github JS is indexed (shown by cfe0de7 followed by 48c0dcc).
- #28, #76: a dropped field is still reported only through addWarn, with no status listener, so it is unseen in deployed logs. A scope choice. Weak against the Must, since the encoder is this ticket's own code.
- #34: the stand-in keeps no cause-chain class names, to avoid changing all six services. A scope choice. The class is new on this branch.
- #40: the encoder block is still written twice (logback-console-appender.xml:6-9 and logback-ecs-file-appender.xml:7-10). Partly holds: the include route fails in Logback, but reading service.name/version in start() was not tried. The two copies are identical today.
- #51: deferred to EUDPA-909. Weak: this branch edited the test (TRACE_ID key, comments deleted), and the redundant test stays.

## Out of ticket
- #21, #22: EUDPA-909. In TrustStoreConfiguration the branch diff touches only the log lines and the certificateAlias local. The Javadoc (21-33, 45-51, 78-80, 128-138) and the line comments are identical on origin/main.
- #39: EUDPA-909. logback-common.xml took the levels verbatim from the logback-spring.xml on origin/main. application.yml logging.level is unchanged on the branch, so the two homes predate it. Borderline, because the file itself is new.
- #47: EUDPA-909. The `if (properties != null)` tests are at GlobalExceptionHandlerTest:77/108/139/190 on origin/main and are unchanged in the diff.
- #50: EUDPA-909. `new TraceIdPropagationInterceptor("x-cdp-request-id")` is at origin/main:51 and is unchanged.
- Note: the house rule says a touched file meets the rules in full, and both test files for #47 and #50 are touched by the branch.

## Non-EUDPA-808 commits on the branch
- b0623e2 "Merge remote-tracking branch 'origin/main'": a merge only, with no logging content. Every other one of the 90 commits names EUDPA-808.
- Commits that name EUDPA-808 but whose content is not logging work: none found. ad65289 (per-job workflow permissions) and 7e33e43 (the log check as its own job) are CI changes to the log-check job. 21b3515 and 55e1f2f are doc edits on the ExternalCallRecorder logging. pom.xml adds only the ecs-logs clean step and the surefire/failsafe ecs.log.name property. The diff has no dependency bumps, audit fixes or timeouts.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .github/scripts/package.json:16 | Major | Dependabot covers cdp-log-pipeline | Follow-up EUDPA-911 | Declined | dependabot.yml has maven and actions only; EUDPA-911 open |
| 2 | .github/scripts/package.json:13 | Major | CI runs script tests | Not changed | Declined | no `scripts test` step in sonarcloud.yml |
| 3 | check-logs.js:15 | Major | malformed line reported, not thrown | Fixed f8ddcbf | Fixed | zeroOrOneParsedValuesOf; test :99 stray colon |
| 4 | check-logs.js:27 | Major | label fn always string; twins identical | Fixed 414ef78 | Fixed | lineLabelOf:34; identical in 5 twins |
| 5 | run-check.js:7 | Major | rename flag | Fixed c438f2d | Fixed | logsFlagIndex:8 |
| 6 | check-log-directory.test.js:58 | Major | sort test fails without sort | Not changed | Declined | still 2 files b/a, :87 |
| 7 | check-log-directory.test.js:14 | Major | shared temp-dir helper | Not changed | Declined | directoryHolding local; run-check writeKeptLineTo |
| 8 | check-logs.test.js:41 | Major | test pins line number | Not changed | Declined | no line-2 test |
| 9 | run-check.test.js:43 | Major | shared helper with cleanup | Not changed | Declined | mkdtempSync, no rmSync |
| 10 | sonarcloud.yml:48 | Major | drop .github/** | Not changed | Declined | sonar-maven-plugin 5.9 scans all; reason holds |
| 11 | sonarcloud.yml:56 | Major | CI runs checker tests | Not changed | Declined | as #2 |
| 12 | .gitignore:179 | Major | drop dead fixtures negation | Fixed 0dc18ec | Fixed | only node_modules line left |
| 13 | README.md:104 | Major | value in mapped field, rest tenant.message | Fixed db698ca | Fixed | README:104 wording |
| 14 | CommoditySearchService.java:54 | Major | searchTerm in tenant.message | Fixed d97827b | Fixed | :56, :85 |
| 15 | CommoditySearchService.java:39 | Major | test too-short and germinal lines | Fixed d97827b | Fixed | Test:206, :216 |
| 16 | SpeciesCheckService.java:41 | Major | unlisted as "code latinName" | Fixed d97827b | Fixed | :44; Test:75 |
| 17 | AwsConfig.java:52 | Major | drop issuedAt | Fixed 5b6c1ee | Fixed | :47 plain line |
| 18 | ProxyConfig.java:53 | Major | stand-in cause, tests | Fixed 49f0723 | Fixed | :55; ProxyConfigTest:70 |
| 19 | TrustStoreConfiguration.java:70 | Major | log failure once | Fixed 9257acf | Fixed | catch rethrows only, :73-75 |
| 20 | TrustStoreConfiguration.java:65 | Major | say whether a cert was added | Fixed 55eb4b5 | Fixed | customCertificates 0/1, :67-69 |
| 21 | TrustStoreConfiguration.java:19 | Major | trim Javadoc | Older, EUDPA-909 | Out of ticket | identical on main |
| 22 | TrustStoreConfiguration.java:55 | Major | delete narrating comments | Older, EUDPA-909 | Out of ticket | identical on main |
| 23 | GlobalExceptionHandler.java:55 | Major | stand-in for all input-quoting exceptions | Fixed 1e4f30b | Fixed | :31, :55-59; tests :254, :269 |
| 24 | HealthCheckFilter.java:9 | Major | rename, move to logging | Fixed 66bafc4 | Fixed | logging/HealthCheckLogFilter |
| 25 | HealthCheckFilter.java:17 | Major | WARN+ passes | Fixed 224f4b8 | Fixed | :18-20; EcsLoggingIT:84 |
| 26 | RequestTracingFilter.java:21 | Major | one header-name name | Fixed a3a31b0 | Fixed | traceIdHeaderName in both |
| 27 | EcsEventEncoder.java:45 | Major | drop ThreadLocal | Fixed c2b090c | Fixed | addCustomFields reads view.original() |
| 28 | EcsEventEncoder.java:134 | Major | dropped field reaches output | Not changed | Declined | addWarn only, no listener |
| 29 | EcsEventEncoder.java:81 | Major | warn on throwable-shadowed error.* | Fixed 4cabb97 | Fixed | :104-105 |
| 30 | EcsEventEncoder.java:130 | Major | warn on value-on-value | Fixed 4cabb97 | Fixed | :148-150; Test:218 |
| 31 | EcsEventEncoder.java:13 | Major | Javadoc contract only | Fixed cc52ecf | Partly fixed | :16 and :36-37 still rationale (ledger 11) |
| 32 | EventWithoutNestedContext.java:12 | Major | rename | Fixed 36ff2bf | Fixed | EventWithOnlyFlatFields |
| 33 | ExceptionWithoutInput.java:10 | Major | inline MESSAGE_PREFIX | Fixed 5d7d605 | Fixed | literal in constructor :13 |
| 34 | ExceptionWithoutInput.java:22 | Major | name cause-chain classes | Not changed | Declined | standingInFor names outer only |
| 35 | LogFields.java:6 | Major | withTenantMessage owner | Fixed d97827b | Fixed | :26-29; no raw TENANT_MESSAGE in main |
| 36 | LogFields.java:3 | Minor | Javadoc true of MDC keys | Fixed 350db07 | Not done | still "key-value pairs" (ledger 12) |
| 37 | NamedValuesText.java:8 | Major | Javadoc only returned text | Fixed c2c23ab | Partly fixed | "Writes ... which no mapped field holds" (ledger 13) |
| 38 | EmfMeterRegistry.java:45 | Major | rename to newMetricsLogger | Fixed d97827b | Fixed | :45, :53, :56 |
| 39 | logback-common.xml:8 | Major | levels in one place | Older, EUDPA-909 | Out of ticket | moved verbatim from main logback-spring.xml |
| 40 | logback-console-appender.xml:6 | Major | one encoder config | Not changed | Declined | two identical blocks |
| 41 | CommoditySearchServiceTest.java:189 | Major | pin reshaped lines | Fixed d97827b | Fixed | :206, :216 |
| 42 | SpeciesCheckServiceTest.java:61 | Major | two unlisted lines | Fixed d97827b | Fixed | :69-75 |
| 43 | ProxyConfigTest.java:26 | Major | one test for unusable URLs | Fixed d17c5d5 | Fixed | parameterised :35-56, hasSize(1) |
| 44 | ProxyConfigTest.java:34 | Major | read via CapturedLogs | Fixed d17c5d5 | Fixed | loggedLinesOf :48; keyValues exact map :66 |
| 45 | GlobalExceptionHandlerTest.java:219 | Major | title form | Fixed 6a003b5 | Fixed | :241 |
| 46 | GlobalExceptionHandlerTest.java:236 | Major | drop absence check | Fixed 6a003b5 | Fixed | exact assertLogsStandInFor :250 |
| 47 | GlobalExceptionHandlerTest.java:84 | Major | unconditional null-trace asserts | Older, EUDPA-909 | Out of ticket | unchanged from main |
| 48 | EcsLoggingIT.java:44 | Major | drop url.full | Fixed ca99291 | Fixed | absent |
| 49 | ExternalCallRecorderIT.java:59 | Major | rename set-up | Fixed 772f410 | Fixed | stubMdmAndAnAlwaysExpiredTokenAndClearCaches |
| 50 | TraceIdPropagationInterceptorTest.java:48 | Major | header literal once | Older, EUDPA-909 | Out of ticket | line unchanged from main |
| 51 | TraceIdPropagationInterceptorTest.java:90 | Major | drop redundant test | Older, EUDPA-909 | Declined | branch edited the test's lines |
| 52 | EcsEventEncoderTest.java:29 | Major | startEncoder | Fixed 52fb62f | Fixed | :34 |
| 53 | EcsEventEncoderTest.java:184 | Major | assert collision warnings | Fixed d63108d | Fixed | :258, :278 |
| 54 | EcsEventEncoderTest.java:196 | Minor | drop absence check | Fixed 6819c13 | Fixed | :241-258 positive only |
| 55 | EventWithoutNestedContextTest.java:42 | Major | titles prove only view | Fixed 5e13120 | Fixed | :39, :45 |
| 56 | EventWithoutNestedContextTest.java:75 | Major | one logger set-up | Fixed 059d9e9 | Fixed | eventWith :80 |
| 57 | ExceptionWithoutInputTest.java:12 | Major | title matches message | Fixed 99dd24e | Fixed | :12 |
| 58 | NamedValuesTextTest.java:35 | Major | literal expected | Fixed 2ef123e | Fixed | :34-37 "page 2" |
| 59 | EmfMeterRegistryTest.java:190 | Major | exact fields via CapturedLogs | Fixed d17c5d5/8ac0523 | Fixed | assertOneLineWithFieldsAndCause :196 |
| 60 | ExternalCallFeignCapabilityTest.java:120 | Major | titles name exception kind | Fixed f3b7d21 | Fixed | :98, :122 |
| 61 | ExternalCallRecorderTest.java:71 | Major | title matches assertions | Fixed cc3786c | Fixed | :74, exact fields |
| 62 | CapturedConsole.java:32 | Major | one console-JSON owner | Fixed 9c8d470 | Not done | EmfMeterRegistryIT:90-98 own pipeline (ledger 14) |
| 63 | CapturedLogs.java:56 | Major | one name for events | Fixed d17c5d5 | Partly fixed | assertLogsStandInFor `line` :135 (ledger 15) |
| 64 | CapturedLogs.java:58 | Major | named textOf step | Fixed d17c5d5 | Fixed | loggedLine/textOf :125-132 |
| 65 | application-integration-test.yml:71 | Major | trim comments | Fixed 0f88db5 | Fixed | all listed comments gone |
| 66 | LogFields.java:6 | Major | withTenantMessage at all sites | Fixed d97827b | Fixed | as #35 |
| 67 | spring-boot.md:902 | Major | guide holds for ref-data | Fixed d97827b | Fixed | withTenantMessage present; withReference n/a (no reference) |
| 68 | ProxyConfig.java:53 | Major | carry the exception | Fixed 49f0723 | Fixed | as #18 |
| 69 | MetricsConfigTest.java:75 | Major | test reworded lines | Fixed 605d403 | Fixed | :71, :89 |
| 70 | LogFields.java:6 | Major | one owner for tenant.message | Fixed d97827b | Fixed | as #35 |
| 71 | ProxyConfig.java:53 | Major | stand-in owner | Fixed 49f0723 | Fixed | as #18 |
| 72 | sonarcloud.yml:56 | Major | CI runs script tests | Not changed | Declined | as #2 |
| 73 | check-log-directory.test.js:14 | Major | shared temp-dir helper | Not changed | Declined | as #7 |
| 74 | CommoditySearchServiceTest.java:189 | Major | pin every reshaped line | Fixed d97827b | Fixed | as #41 |
| 75 | CapturedLogs.java:56 | Major | tenant.message only via CapturedLogs | Fixed d17c5d5 | Fixed | no hand .get().toString() left |
| 76 | EcsEventEncoder.java:134 | Major | every drop warns | Not changed | Declined | as #28 |
| 77 | GlobalExceptionHandlerTest.java:236 | Major | exact positive stand-in assert | Fixed 6a003b5 | Fixed | as #46 |
| 78 | TrustStoreConfiguration.java:70 | Major | failure written once | Fixed 9257acf | Fixed | as #19 |
| 79 | NamedValuesTextTest.java:35 | Major | literal expected text | Fixed 2ef123e/07e0562 | Fixed | as #58 |
