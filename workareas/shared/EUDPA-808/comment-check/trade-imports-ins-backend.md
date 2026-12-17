# PR comment check: trade-imports-ins-backend #49 @ b19c1fa
Counts: Fixed 70, Partly fixed 8, Not done 0, Declined 18, Out of ticket 20 (of 116 rows)

Paths: `src/.../` is `src/main/java/uk/gov/defra/trade/imports/ins/backend/`, `test/.../` is `src/test/java/uk/gov/defra/trade/imports/ins/backend/`. The review clone is shallow, so history was read in `repos/trade-imports-ins-backend` at the same SHA, which has the full history. The reply mentions every row.

## Author claims that do not hold
- #20 (with #102): the reply says status and duration moved to mapped fields. They did, but the completed line still puts the outcome in tenant.message ("outcome FAILED") and has no event.category, event.action or event.outcome. src/.../addresslookup/AddressLookupClient.java:62-70
- #33 (with #112): the reply says it is fixed. The override line is tested, but no test proves nothing is logged without an override. test/.../configuration/AwsConfigTest.java:31
- #46: the reply says "not changed". In fact 1ed96da added the throwable-case warning (EcsEventEncoder.java:105). An error.* key other than type, message or stack_trace, on a line with no throwable, is still written flat with no warning. src/.../logging/EcsEventEncoder.java:107
- #47: the reply says the Javadoc now states its contract once (361b2b1). It still says "the error.code key-value pair" (:22), though an error.code MDC entry is nested too (:124, :227). It still says "Nothing is written both flat and nested" (:24). src/.../logging/EcsEventEncoder.java:22
- #51: the reply says the Javadoc "says it returns text and writes no field". It still says "Writes the values a log line decided on, which no mapped field holds". src/.../logging/NamedValuesText.java:9
- #52: the reply says it is fixed (d4fd926). The line now logs the name only, but the class Javadoc still says "logged with its name and tags". src/.../metrics/EmfMeterRegistry.java:38
- #87: the reply says it is fixed. The tests use the helper and Level.ERROR, but "event.reference", "tenant.message" and "agg-1" are still literals beside LogFields.TRACE_ID and DEFAULT_AGGREGATE_ID. test/.../notification/NotificationErrorHandlerTest.java:42
- #101: the reply says it is fixed. assertOneSearchFailureLine still copies assertOneLine's checks. test/.../addresslookup/AddressLookupClientTest.java:329-336
- #22, #26, #74, #76, #104: the reply defers these to EUDPA-909 as "matches main", but this branch rewrote the lines.
  - #26: the warn line at src/.../addresslookup/AddressLookupMapper.java:50-52 was rewritten here (stand-in cause) and still carries no context. The test pins `keyValues(line).isEmpty()` (AddressLookupMapperTest.java:100).
  - #22: AddressLookupConfig.java:93-99 split the header parse into separate fields. The `split(" ")[0]` and `length() - 7` expressions are verbatim from main.
  - #74 and #76: the parameterised test at TraceIdPropagationInterceptorTest.java:86-107 is new on this branch. It keeps the When/Then/And comments and the verify/isSameAs asserts copied from main's three tests.

## Rows still open in this ticket
- #20, src/.../addresslookup/AddressLookupClient.java:62, Major logging. Left: event.category, event.action and event.outcome on the completed line; outcome out of tenant.message; tests assert them. Ledger 5
- #33, test/.../configuration/AwsConfigTest.java:31, Major coverage-gap. Left: a test that nothing is logged without an override. Ledger 6
- #46, src/.../logging/EcsEventEncoder.java:107, Major logging. Left: a warning for an error.* key other than type, message or stack_trace when there is no throwable. Ledger 7
- #47, src/.../logging/EcsEventEncoder.java:22, Major comments. Left: the error.code MDC entry, and the "nothing both flat and nested" sentence. Ledger 8
- #51, src/.../logging/NamedValuesText.java:9, Major comments. Left: the Javadoc still says "Writes" and describes callers. Ledger 9
- #52, src/.../metrics/EmfMeterRegistry.java:38, Major correctness. Left: the Javadoc still says "name and tags". Ledger 10
- #87, test/.../notification/NotificationErrorHandlerTest.java:42, Major duplication. Left: key and reference literals; use LogFields and DEFAULT_AGGREGATE_ID. Ledger 11
- #101, test/.../addresslookup/AddressLookupClientTest.java:329, Major duplication. Left: assertOneSearchFailureLine should call assertOneLine. Ledger 12

## Declined by the author
- #3, #16, #98: CI does not run the log check's own tests ("not worth its cost"). Weak: the tests of the AC 6 gate can go red while CI stays green.
- #6: a line not starting with `{` is still skipped; the JSDoc now says so. Does not fully hold: a broken encoder writing a non-JSON line passes the check.
- #9, #108: CI passes no arguments, so strict parsing guards nothing. Partly holds: `--logs` with no value now exits 1 (run-check.js:13-14), but `--logs=dir` still silently checks the default.
- #10, #14, #100: the shared helper would only tidy tests that CI does not run. Does not hold against the house test rule. run-check.test.js still has its own mkdtempSync copy and never removes its temp directories (:20-22, :44, :54, :72, :89).
- #12, #106: no test that line numbers count skipped lines, or that checked sums across files ("no known failure needs it"). Weak: both contracts are still unproven.
- #13: where the shared checker lives is deferred to EUDPA-909. The checker is new on this branch, so this is not out of ticket. It is a reasonable cross-repo placement call.
- #22: deferred to EUDPA-909 as older than this ticket. Partly holds: the parse expressions are verbatim from main, but the branch rewrote the lines and made tokenLength its own field (AddressLookupConfig.java:93-99).
- #26: deferred to EUDPA-909 under #104. Does not hold: this branch rewrote the warn line (AddressLookupMapper.java:50-52), and it still has no searchedBy or tenant context.
- #63: assertOneSearchFailureLine stays, because assertCause asserts the message. Partly holds: that is true of the cause half only, and assertOneLine could replace :331-334. Tracked under #101 (ledger 12).
- #74: deferred to EUDPA-909. Partly holds: most of the comments are from main, but the parameterised test this branch added (TraceIdPropagationInterceptorTest.java:86-107) keeps When/Then/And comments.
- #76: deferred to EUDPA-909. Partly holds: the verify/isSameAs asserts are carried from main into the parameterised test this branch added (:103, :106).
- #104: deferred to EUDPA-909. Partly holds: the content-type branch (#27) predates this branch, but the malformed-JSON warn line (#26) is this branch's.

## Out of ticket
- #25 (EUDPA-909): AddressLookupController.java Javadoc and MAX_TERM_LENGTH comment; the diff does not touch them.
- #27 (EUDPA-909): AddressLookupMapper.java:40-41, the silent content-type return; the diff does not touch it.
- #28, #29, #30 (EUDPA-909): AddressLookupMapper.java, rejectedPostcode, REJECTED_POSTCODE_PREFIX and the class Javadoc; the diff touches only the import and the catch.
- #32 (EUDPA-909): FederatedTokenConfig.java class Javadoc; the diff touches only log lines and imports.
- #43 (EUDPA-909): RequestTracingFilter `implements Filter` and the instanceof branch are identical on origin/main.
- #44 (EUDPA-909): TraderOrganisationHeaderFilter TYPE_BAD_REQUEST is at origin/main :33.
- #55 (EUDPA-867): `catch (RuntimeException)` logging at DEBUG is identical on main; the branch only reshaped the line.
- #61 (EUDPA-909): ProblemDetailsFactory PROPERTY_TRACE_ID is on origin/main; the diff only swaps the MDC key import.
- #62, #110 (EUDPA-909): logback-common.xml levels moved verbatim from main's logback-spring.xml (root, org.springframework, .web, org.mongodb.driver, org.apache.coyote).
- #64 (EUDPA-909): the principal() Javadoc is at origin/main AddressLookupClientTest.java:270.
- #67 (EUDPA-909): the AddressLookupMapperTest comments (:18, :127, :187, :229) are outside the diff.
- #69 (EUDPA-909): the GlobalExceptionHandlerTest Given/When/Then comments are in tests from main; the five tests the branch added carry none.
- #70, #113 (EUDPA-909): the *_shouldHandleNullTraceId tests are untouched by the diff.
- #71 (EUDPA-909): TraderOrganisationHeaderFilterTest :86-87 and the helper's ObjectMapper are outside the diff.
- #75, #116 (EUDPA-909): the interceptor setUp literal at :54 is unchanged from main.

## Non-EUDPA-808 commits on the branch
- 8b86f99 `fix(inc-003): reuse AGGREGATE_VERSION constant in log fields`: logging work for this ticket (inc-003). It touches only NotificationUpsertService log fields.
- 5566c1f `Merge remote-tracking branch 'origin/main' into chore/EUDPA-808-…`: a merge of main that brings other tickets' code. It is not a logging change by itself.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .github/scripts/package-lock.json:2 | Major | lockfile names ins-backend | fixed 5cad44c | Fixed | lock :2,:8 ins-backend-log-check |
| 2 | .github/scripts/package.json:2 | Major | lock name matches package | fixed 5cad44c | Fixed | as #1 |
| 3 | .github/scripts/package.json:13 | Major | CI runs script tests | not changed | Declined | sonarcloud.yml:77 runs only check |
| 4 | .github/scripts/src/check-logs.js:15 | Major | malformed line never throws | fixed f911af0 | Fixed | zeroOrOneParsedValuesOf :3-9; raw-tab test |
| 5 | .github/scripts/src/check-logs.js:27 | Major | lineLabelOf, never "undefined" | fixed 96c233d | Fixed | check-logs.js:34-41 |
| 6 | .github/scripts/src/check-logs.js:77 | Major | report non-JSON lines | not changed | Declined | check-logs.js:72 still skips |
| 7 | .github/scripts/src/check-logs.js:61 | Major | JSDoc untrue | fixed 772d7ad | Fixed (via #103) | JSDoc :79-89 now true; kept, not deleted |
| 8 | .github/scripts/src/run-check.js:7 | Major | logsFlagIndex | fixed 7ae689c | Fixed | run-check.js:8 |
| 9 | .github/scripts/src/run-check.js:5 | Minor | parseArgs strict | not changed | Declined | run-check.js:5-17 indexOf |
| 10 | .github/scripts/test/check-log-directory.test.js:14 | Major | shared temp-dir helper | not changed | Declined | run-check.test.js:20-22 copy |
| 11 | .github/scripts/test/check-logs.test.js:76 | Major | exact problem strings | fixed 35791b7 | Fixed | deepEqual :73-87 |
| 12 | .github/scripts/test/check-logs.test.js:7 | Major | line-number/sum test | not changed | Declined | no multi-file test |
| 13 | .github/scripts/test/check-logs.test.js:1 | Major | one home for checker | EUDPA-909 | Declined | checker new on branch |
| 14 | .github/scripts/test/run-check.test.js:43 | Major | helper with clean-up | not changed | Declined | no rmSync in run-check.test.js |
| 15 | .github/scripts/test/run-check.test.js:27 | Major | test exit 1 + stderr | fixed 98c92fc | Fixed | run-check.test.js "Should exit 1 and write the problem" |
| 16 | .github/workflows/sonarcloud.yml:56 | Major | CI runs script tests | not changed | Declined | sonarcloud.yml:77 |
| 17 | .gitignore:178 | Major | drop dead fixtures rule | fixed 139dcd0 | Fixed | .gitignore:177 only node_modules |
| 18 | docs/architecture.md:64 | Major | name every MDC setter | fixed d6075c2 | Fixed | architecture.md:64 |
| 19 | docs/architecture.md:57 | Minor | list recorder fields | fixed 15056e8 | Fixed | architecture.md:57 |
| 20 | src/.../addresslookup/AddressLookupClient.java:127 | Major | status/outcome/duration in mapped fields | fixed 57fd2dd | Partly fixed | :62-70 outcome in tenant.message; ledger 5 |
| 21 | src/.../addresslookup/AddressLookupClient.java:17 | Major | searchedBy literal local | fixed 004bf3d | Fixed | :94-101 |
| 22 | src/.../addresslookup/AddressLookupConfig.java:93 | Major | one header parse | EUDPA-909 | Declined | :97,:99 verbatim from main, lines rewritten |
| 23 | src/.../addresslookup/AddressLookupConfig.java:56 | Major | entraTenantId | fixed ea32cc9 | Fixed | :56 |
| 24 | src/.../addresslookup/AddressLookupController.java:55 | Major | which search ran | fixed b8b91b4 | Fixed | tenant.message searchedBy find/postcode/defaultPostcode |
| 25 | src/.../addresslookup/AddressLookupController.java:32 | Major | drop rationale/Javadoc | EUDPA-909 | Out of ticket | outside diff |
| 26 | src/.../addresslookup/AddressLookupMapper.java:50 | Major | context on parse warn | EUDPA-909 (via #104) | Declined | warn rewritten by branch; MapperTest:100 isEmpty |
| 27 | src/.../addresslookup/AddressLookupMapper.java:41 | Major | log NON_JSON_200 content-type | EUDPA-909 (via #104) | Out of ticket | :40-41 unchanged |
| 28 | src/.../addresslookup/AddressLookupMapper.java:57 | Major | boolean name | EUDPA-909 | Out of ticket | outside diff |
| 29 | src/.../addresslookup/AddressLookupMapper.java:18 | Major | prefix literal local | EUDPA-909 | Out of ticket | outside diff |
| 30 | src/.../addresslookup/AddressLookupMapper.java:12 | Minor | drop Javadoc | EUDPA-909 | Out of ticket | outside diff |
| 31 | src/.../addresslookup/FederatedTokenConfig.java:100 | Major | status/duration mapped | fixed 57fd2dd | Fixed | HTTP_RESPONSE_STATUS_CODE, EVENT_DURATION |
| 32 | src/.../addresslookup/FederatedTokenConfig.java:45 | Minor | drop class Javadoc | EUDPA-909 | Out of ticket | outside diff |
| 33 | src/.../configuration/AwsConfig.java:48 | Major | test override line + none without | fixed 96d8ba4 | Partly fixed | AwsConfigTest:63 only; ledger 6 |
| 34 | src/.../configuration/MetricsConfig.java:37 | Major | test 3 lines | fixed c4f727d | Fixed | MetricsConfigTest:73,:99,:123 |
| 35 | src/.../configuration/ProxyConfig.java:62 | Major | error.type + reason, no creds | fixed b3b243a/55b1960/b637533 | Fixed | ProxyConfig.java:61-73 |
| 36 | src/.../configuration/tls/CertificateLoader.java:21 | Major | Javadoc matches | fixed 4f9f75d | Fixed | :14-18 states the base64 throw |
| 37 | src/.../configuration/tls/CertificateLoader.java:5 | Minor | unused imports | fixed 4f9f75d | Fixed | imports :3-12 |
| 38 | src/.../configuration/tls/TrustStoreConfiguration.java:49 | Major | test SSL line | fixed 3828c64 | Fixed | TrustStoreConfigurationTest:19,:31 |
| 39 | src/.../exceptions/GlobalExceptionHandler.java:28 | Major | URIs in handlers | fixed bae6803 | Fixed | :83,:97,:115 |
| 40 | src/.../exceptions/GlobalExceptionHandler.java:43 | Major | one validation builder; one URI base | fixed e4bb7a0; URI base not changed | Fixed (URI base predates) | validationProblem :57; URI base on origin/main |
| 41 | src/.../filter/HealthCheckFilter.java:9 | Major | move to logging as HealthCheckLogFilter | fixed 52e5c02 | Fixed | logging/HealthCheckLogFilter.java:10 |
| 42 | src/.../filter/RequestTracingFilter.java:21 | Major | traceIdHeaderName everywhere | fixed 85b3bee | Fixed | interceptor :17 |
| 43 | src/.../filter/RequestTracingFilter.java:19 | Major | OncePerRequestFilter | EUDPA-909 | Out of ticket | implements Filter on main |
| 44 | src/.../filter/TraderOrganisationHeaderFilter.java:33 | Major | inline TYPE_BAD_REQUEST | EUDPA-909 | Out of ticket | main :33 |
| 45 | src/.../logging/EcsEventEncoder.java:45 | Major | no ThreadLocal | fixed c76fd67 | Fixed | :60-68 |
| 46 | src/.../logging/EcsEventEncoder.java:80 | Major | warn every dropped error.* | not changed | Partly fixed | :105 warns (1ed96da); :107 silent; ledger 7 |
| 47 | src/.../logging/EcsEventEncoder.java:16 | Major | Javadoc true | fixed 361b2b1 | Partly fixed | :22, :24; ledger 8 |
| 48 | src/.../logging/EventWithoutNestedContext.java:12 | Major | rename | fixed 20e4b9b | Fixed | EventWithOnlyFlatFields |
| 49 | src/.../logging/ExceptionWithoutInput.java:10 | Major | inline prefix | fixed a45562d | Fixed | :13 |
| 50 | src/.../logging/LogFields.java:24 | Major | Javadocs own contract | fixed 52b3b0d/8fb0fcc | Fixed | :28,:33 |
| 51 | src/.../logging/NamedValuesText.java:8 | Major | Javadoc own contract | fixed 7e7ee87 | Partly fixed | :9 "Writes…"; ledger 9 |
| 52 | src/.../metrics/EmfMeterRegistry.java:120 | Major | same meter text; Javadoc matches | fixed d4fd926 | Partly fixed | :120 name; :38 "name and tags"; ledger 10 |
| 53 | src/.../metrics/EmfMeterRegistry.java:120 | Major | test publish-failure line | fixed e815ae9 | Fixed | EmfMeterRegistryTest:217 |
| 54 | src/.../notification/AggregatedNotificationIndexMaintenance.java:36 | Major | test 3 lines | fixed 2d765cd | Fixed | IndexMaintenanceTest:59,:78,:103 |
| 55 | src/.../notification/AggregatedNotificationIndexMaintenance.java:39 | Major | narrow catch | EUDPA-867 | Out of ticket | catch RuntimeException at DEBUG on main |
| 56 | src/.../notification/NotificationErrorHandler.java:54 | Major | use withNotification | fixed 313035a | Fixed | :43-58 |
| 57 | src/.../notification/NotificationLogFields.java:21 | Major | one owner | fixed 313035a | Fixed | as #56 |
| 58 | src/.../notification/NotificationReference.java:6 | Major | prefix local | earlier f198f50 | Fixed | fromAggregateId local |
| 59 | src/.../notification/NotificationSqsListener.java:74 | Major | refusal logged once | fixed ab4e4e7 | Fixed | listener has no warn; handler :56 eventType |
| 60 | src/.../notification/NotificationSqsListener.java:24 | Major | eventType local | fixed 124dc34 | Fixed | :73-74 |
| 61 | src/.../support/ProblemDetailsFactory.java:12 | Major | inline traceId | EUDPA-909 | Out of ticket | PROPERTY_TRACE_ID on main |
| 62 | src/main/resources/logback-common.xml:8 | Major | levels one home | EUDPA-909 (via #110) | Out of ticket | moved verbatim from main logback-spring.xml |
| 63 | test/.../addresslookup/AddressLookupClientTest.java:306 | Major | use CapturedLogs | not changed | Declined | :329-336; see #101 |
| 64 | test/.../addresslookup/AddressLookupClientTest.java:338 | Major | drop helper Javadoc | EUDPA-909 | Out of ticket | main :270 |
| 65 | test/.../addresslookup/AddressLookupMapperTest.java:93 | Major | exact stand-in assert | earlier d44ba59 | Fixed | assertLogsStandInFor :101 |
| 66 | test/.../addresslookup/AddressLookupMapperTest.java:84 | Major | split test | fixed 7441f12 | Fixed | :86, :94 |
| 67 | test/.../addresslookup/AddressLookupMapperTest.java:16 | Major | drop comments | EUDPA-909 | Out of ticket | outside diff |
| 68 | test/.../exceptions/GlobalExceptionHandlerTest.java:48 | Major | test every handler line | fixed 531b52a | Fixed | 4 new log tests |
| 69 | test/.../exceptions/GlobalExceptionHandlerTest.java:50 | Major | drop G/W/T | EUDPA-909 | Out of ticket | comments in main's tests |
| 70 | test/.../exceptions/GlobalExceptionHandlerTest.java:79 | Major | unconditional asserts | EUDPA-909 (via #113) | Out of ticket | untouched |
| 71 | test/.../filter/TraderOrganisationHeaderFilterTest.java:87 | Major | dedupe asserts | EUDPA-909 | Out of ticket | outside diff |
| 72 | test/.../integration/EcsLoggingIT.java:72 | Major | shared level helper | fixed 233040b | Fixed | captureSystemOutWhileLoggerAt; no Requests |
| 73 | test/.../integration/EcsLoggingIT.java:66 | Major | every request line | fixed 91035a2 | Fixed | :78-81 noneMatch |
| 74 | test/.../interceptor/TraceIdPropagationInterceptorTest.java:68 | Major | drop narration | EUDPA-909 | Declined | new param test :96-105 keeps comments |
| 75 | test/.../interceptor/TraceIdPropagationInterceptorTest.java:54 | Major | use TRACE_ID_HEADER | EUDPA-909 (via #116) | Out of ticket | :54 unchanged |
| 76 | test/.../interceptor/TraceIdPropagationInterceptorTest.java:89 | Major | one behaviour per test | EUDPA-909 | Declined | :103,:106 in branch-added test |
| 77 | test/.../logging/EcsEventEncoderTest.java:184 | Major | assert collision warning | fixed d4351e3 | Fixed | :260, :280 |
| 78 | test/.../logging/EcsEventEncoderTest.java:133 | Major | titles match | fixed afe7a8f/a7e2b3e | Fixed | :108,:149,:179 |
| 79 | test/.../logging/EventWithoutNestedContextTest.java:42 | Major | titles match | fixed 92a75f5 | Fixed | :39,:45 |
| 80 | test/.../logging/EventWithoutNestedContextTest.java:75 | Major | one logger set-up | fixed 5ce9d7a | Fixed | eventWith :80 |
| 81 | test/.../logging/ExceptionWithoutInputTest.java:12 | Major | retitle | fixed 9cd78fc | Fixed | :12 |
| 82 | test/.../logging/TraceContextTest.java:38 | Major | URL_PATH via LogFields | fixed b4d8d58 | Fixed | :39,:50 |
| 83 | test/.../metrics/MongoAvailabilityTest.java:157 | Major | prove once | fixed c98bd35 | Fixed | :166-167 |
| 84 | test/.../metrics/MongoCallRecorderTest.java:98 | Major | outcome + duration | earlier 1014d84 | Fixed | timedFailureLineFields; :141-142 |
| 85 | test/.../notification/NotificationErrorHandlerTest.java:27 | Major | retitle | fixed 7cbaec9 | Fixed | :29 |
| 86 | test/.../notification/NotificationErrorHandlerTest.java:57 | Major | test retryable line | fixed 4061594 | Fixed | :71 |
| 87 | test/.../notification/NotificationErrorHandlerTest.java:35 | Major | CapturedLogs, ERROR, one source | fixed 4d01866/2adb988 | Partly fixed | :42 literals; ledger 11 |
| 88 | test/.../notification/NotificationSqsListenerTest.java:101 | Major | catchThrowableOfType | fixed d78e772 | Fixed | :100 |
| 89 | test/.../notification/NotificationSqsListenerTest.java:128 | Major | drop absence check | fixed 76154b3 | Fixed | no doesNotContain |
| 90 | test/.../notification/NotificationSqsListenerTest.java:151 | Major | whole values | fixed 84bc666 | Fixed | :146 containsExactly |
| 91 | test/.../notification/NotificationUpsertServiceTest.java:217 | Major | one helper | fixed 8674e7f | Fixed | commonNameOnlyEdited :372 |
| 92 | test/.../notification/NotificationUpsertServiceTest.java:237 | Major | one exact assert | fixed 17c0c0f | Fixed | :224 |
| 93 | test/.../notification/NotificationUpsertServiceTest.java:202 | Major | builder | fixed 3eea86a | Fixed | :202 |
| 94 | test/.../testsupport/CapturedConsole.java:41 | Major | IT uses firstJsonLine | fixed 8d39833 | Fixed | ExternalCallRecorderIT:117,:152 |
| 95 | src/.../notification/NotificationErrorHandler.java:54 | Major | one helper | fixed 313035a | Fixed | as #56 |
| 96 | src/.../filter/TraderOrganisationHeaderFilter.java:60 | Major | tenant.id on MDC | fixed 86e7bb8 | Fixed | :61-66; architecture.md:64 |
| 97 | .github/scripts/package-lock.json:2 | Major | regenerate lock | fixed 5cad44c | Fixed | as #1 |
| 98 | .github/workflows/sonarcloud.yml:56 | Major | CI runs tests | not changed | Declined | as #3 |
| 99 | src/.../notification/NotificationLogFields.java:21 | Major | one owner | fixed 313035a | Fixed | as #56 |
| 100 | .github/scripts/test/check-log-directory.test.js:14 | Major | shared temp-dir helper | not changed | Declined | as #10 |
| 101 | test/.../testsupport/CapturedLogs.java:1 | Major | owner of log asserts | fixed | Partly fixed | AddressLookupClientTest:329; ledger 12 |
| 102 | src/.../logging/LogFields.java:24 | Major | mapped fields not text | fixed 57fd2dd | Fixed | no status/duration/type in tenant.message |
| 103 | .github/scripts/src/check-logs.js:77 | Major | one rule for non-JSON | fixed 772d7ad | Fixed | :72 and JSDoc :80-81 agree |
| 104 | src/.../addresslookup/AddressLookupMapper.java:41 | Major | one NON_JSON_200 warn | EUDPA-909 | Declined | see #26/#27 |
| 105 | .github/scripts/src/check-logs.js:15 | Major | survive malformed lines | fixed f911af0 | Fixed | raw tab + stray colon tests |
| 106 | .github/scripts/test/check-logs.test.js:7 | Major | line-number test | not changed | Declined | as #12 |
| 107 | .github/scripts/package-lock.json:2 | Major | lock name | fixed 5cad44c | Fixed | as #1 |
| 108 | .github/scripts/src/run-check.js:5 | Minor | parseArgs | not changed | Declined | as #9 |
| 109 | test/.../logging/EcsEventEncoderTest.java:133 | Major | log.level own test | fixed afe7a8f | Fixed | :149 |
| 110 | src/main/resources/logback-common.xml:8 | Major | levels one home | EUDPA-909 | Out of ticket | as #62 |
| 111 | test/.../testsupport/CapturedConsole.java:41 | Major | no local copies | fixed 8d39833 | Fixed | as #94 |
| 112 | src/.../configuration/AwsConfig.java:48 | Major | override line pinned | fixed 96d8ba4 | Fixed | AwsConfigTest:63 |
| 113 | test/.../exceptions/GlobalExceptionHandlerTest.java:79 | Major | unconditional asserts | EUDPA-909 | Out of ticket | as #70 |
| 114 | src/.../configuration/MetricsConfig.java:37 | Major | 3 lines pinned | fixed c4f727d | Fixed | as #34 |
| 115 | src/.../configuration/tls/TrustStoreConfiguration.java:49 | Major | SSL line pinned | fixed 3828c64 | Fixed | as #38 |
| 116 | test/.../interceptor/TraceIdPropagationInterceptorTest.java:54 | Major | use TRACE_ID_HEADER | EUDPA-909 | Out of ticket | as #75 |
