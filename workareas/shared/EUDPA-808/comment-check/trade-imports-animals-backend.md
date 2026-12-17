# PR comment check: trade-imports-animals-backend #161 @ 9bbe3e7
Counts: Fixed 127, Partly fixed 14, Not done 2, Declined 18, Out of ticket 23 (of 184 rows)

Paths below are relative to `src/main/java/uk/gov/defra/trade/imports/animals/` (main) or `src/test/java/uk/gov/defra/trade/imports/animals/` (test) unless they start with `.github/`, `src/` or `docs/`.

## Author claims that do not hold
- #71/#168: claim "ProxyConfigTest titles say what the tests prove" (7c3d3f5). That commit retitled two other tests; `configureProxy_unparseableUrl_setsNoProxy...` (test configuration/ProxyConfigTest.java:60) and `configureProxy_urlWithoutPort_logsWarningAndLeavesConnectionsDirect` (:75) are unchanged and still assert only `http.proxyHost` is null. Both tests are new on this branch.
- #100/#182 (and #76): claim "the admin log tests share their siblings' request set-up" (ebd4fe1). Only delete-all moved to testsupport/AdminRequests.java. The replay log test (notification/AdminNotificationControllerTest.java:197-204) and the delete log test (:267-275) still copy their siblings' requests.
- #73/#133/#159: claim "one-line log checks go through the CapturedLogs helpers" (3918b31, 17ba4d8). `handleForbiddenException_shouldLogOnceUnderAFixedMessageWithTheThrowable` (exceptions/GlobalExceptionHandlerTest.java:710-725), which this branch added, still sets up its own ListAppender.
- #35/#153: claim "the encoder's class Javadoc states the contract once" (4f02119). logging/EcsEventEncoder.java:21-22 nests only "the error.code key-value pair", but `MdcEntries.splitting` (via `isNested`) nests an MDC error.code too. The caller guidance "MDC values are strings, so a field CDP types as a number is a key-value pair" is still there (:36-37).
- #44: claim "the line names the meter, not its debug text" (e72ba59). The line is fixed, but the class Javadoc at metrics/EmfMeterRegistry.java:38 still says the meter is "logged with its name and tags". That was true on main, and this change made it untrue.
- #53: claim "notificationCount named for what it counts, once" (33dcde0, e243ad9). notification/NotificationService.java:48 is still the constant `NOTIFICATION_COUNT`, used beside literal names in the same call (:214, :459). AdminNotificationController.java:110 writes the same name as the literal "notificationCount".
- #43/#176: claim "the Javadoc says NamedValuesText.of returns the text" (15b5b6d). The class Javadoc at logging/NamedValuesText.java:8-11 still says it "Writes the values a log line decided on, which no mapped field holds". That tells callers which values to pass and gives a reason; it does not state the contract.
- #62/#63/#140/#156: the reason given for not changing them is "Logback cannot share one encoder". It covers #62, but not #63's point: nothing loads src/main/resources/logback-spring.xml in any test (application-integration-test.yml:47 names logback-integration-test.xml).

## Rows still open in this ticket
- #71 (merged #168): test configuration/ProxyConfigTest.java:75 (and :60), Major. The titles claim no proxy is set or connections stay direct, but the tests assert only http.proxyHost. Ledger **16** (new).
- #73 (merged #133, #159): test exceptions/GlobalExceptionHandlerTest.java:710, Major. One branch-added log test still sets up its own ListAppender. Ledger **17** (new).
- #35 (merged #153): logging/EcsEventEncoder.java:17, Major. The Javadoc's error.code rule leaves out MDC entries, and the caller guidance sentence is still there. Ledger **18** (new).
- #44: metrics/EmfMeterRegistry.java:38, Major. The Javadoc says the meter is logged with "name and tags", but the line logs the name only. Ledger **19** (new).
- #53: notification/NotificationService.java:48, Major. The `NOTIFICATION_COUNT` name still reads as a count, and one call writes some names as the constant and others as literals. Ledger **20** (new).
- #43: logging/NamedValuesText.java:8, Major. The class Javadoc still tells callers which values to pass and gives a reason. Ledger **21** (new).
- #63: src/main/resources/logback-spring.xml:6, Major. No test loads the production logback config. Ledger **22** (new).
- #78: test integration/EcsLoggingIT.java:64, Major. The test checks only that log.logger is not blank, uses two absence checks and never checks the full set of top-level fields. #179's narrower Must is met. Ledger **23** (new).
- #100 (merged #182): test notification/AdminNotificationControllerTest.java:197, Major. The replay and delete log tests copy their siblings' requests. Ledger **24** (new).
- #103: test notification/NotificationExpiryStampingLogTest.java:16, Major. LoggedLine drops the level and cannot catch an extra key. #134's owner Must is met. Ledger **25** (new).
- #114: test outbox/OutboxReplayServiceTest.java:79, Major. The branch promoted `eventOf`, but four inline builder chains remain (:79, :80, :93, :241). Ledger **26** (new).

## Declined by the author
- #1, #11, #136, #148: CI should run the .github/scripts unit tests. Reason: "a CI step costs more than it gives". Does not hold: the gate code is new on this branch and its tests never run in CI (sonarcloud.yml runs only `npm run check`), while the step is one line.
- #2: Dependabot should cover /.github/scripts. Deferred to EUDPA-911 for all six services. The package is new on this branch, so it is not out of ticket. The deferral is reasonable because the config is generated from the workspace, but the gap is this change's.
- #6, #10, #135, #142: a shared temp-directory helper. Reason: "only tidies tests CI does not run". Does not hold: the house rule on shared set-up applies, and run-check.test.js still leaks its run-check-* temp directories (:44, :55, :72, :88).
- #7, #143: name-order test cannot be made red. Reason: readdir returned name order on macOS and in Linux /tmp. Partly holds, but the alternative the reviewer offered (drop the ordering claim from the title) was not taken.
- #122, #147: the service name stays in logback-test.xml. Reason: the copies are only in test and CI files, and a missed rename fails the log check at once. Holds: since 80894a7 the check reads the name from package.json, so drift fails loudly.
- #62, #140, #156: one home for the encoder block. Reason: Logback ignores an `<encoder>` that comes from an include. Plausible and not verified here; the copies are 3 lines each (logback-console-appender.xml, logback-ecs-file-appender.xml).
- #152: dropped fields leave a trace support can see. Reason: the CI log check sees only written lines, so the workspace logging.md now has "What the Java check cannot see" (docs/best-practices/logging.md:119). Partly holds: the drops are documented, but still reported only to the status manager.
- #126: Forbidden and not-found lines should carry their context in fields. Reason: the "Trader notification access denied" line logged just before (NotificationService.java:526-529) carries event.reference and event.reason, and the exception text is the response detail. Partly holds: the Forbidden line's error.message still repeats the reference and organisationId as text (NotificationService.java:177-178).

## Out of ticket
- #24 (CertificateLoader class Javadoc), #26 and #170 (TrustStoreConfiguration narration comments), #27 (trust manager lookup duplicated). Author named EUDPA-909. Those lines are identical on origin/main; the branch's TLS hunks touch only the log lines (CertificateLoader.java:55-60, TrustStoreConfiguration.java:67-69 and 107-112).
- #48, #181 (admin delete 400 logs nothing) and #49 (AdminNotificationController Javadoc). EUDPA-909. The `badRequest()` branch at :105-107 and the Javadoc are unchanged against main.
- #61 (S3DocumentService @throws) and #119 (S3DocumentServiceTest comment). EUDPA-909. The branch's diff touches only the client-stopped line and its test.
- #80-#85 (NotificationIT, TransactionRetryAdvisorIT and OutboxPollerIT comments, titles and Javadoc). EUDPA-909. The branch changed only `buildAggregateId` to `OutboxAggregateIds.aggregateIdOf`; the comment and title lines are main's.
- #86, #87, #88, #177, #178 (TraceIdPropagationInterceptorTest comments and the redundant test). EUDPA-909. The branch merged three tests into one parameterized test and renamed the MDC key, but the comment lines and the withCorrectArguments test are main's.
- #108 (OutboxPollerTest noneMatch, :103-110), #113 (OutboxPublishServiceTest Given/When/Then), #115 (OutboxReplayServiceTest comments, :127-170). EUDPA-909. The lines are unchanged against main.

## Non-EUDPA-808 commits on the branch
- None. Every non-merge commit in origin/main..HEAD has EUDPA-808 in its subject. Some subjects also cite other repos' item numbers (for example "ins-backend item 35"), but these are logging work for this ticket.
- Two merges of origin/main: d21daea and 7785454. They bring in main and add no work of their own.
- Note: the clone is shallow (its root is 6091cdf), so the branch's earliest history is folded into that commit.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .github/scripts/package.json:12 | Major | CI runs scripts' tests | not changed (cost) | Declined | sonarcloud.yml:77 runs only `check` |
| 2 | .github/scripts/package.json:16 | Major | Dependabot covers /.github/scripts | EUDPA-911 | Declined | dependabot.yml has maven and actions only; package is new on branch |
| 3 | check-logs.js:28 | Major | label fn covers raw line, never undefined | fixed 1c17aca, 7720aa7 | Fixed | lineLabelOf check-logs.js:35-42 |
| 4 | check-logs.js:61 | Major | JSDoc says only `{` lines are run and counted | fixed 4ef5191 | Fixed | check-logs.js:80-81 |
| 5 | run-check.js:7 | Major | rename `flag` | fixed 5e2f543 | Fixed | logsFlagIndex run-check.js:8 |
| 6 | check-log-directory.test.js:14 | Major | shared temp-dir helper | not changed | Declined | run-check.test.js:44 mkdtempSync, no cleanup |
| 7 | check-log-directory.test.js:58 | Major | order test fails without .sort() | not changed | Declined | test unchanged :82-95 |
| 8 | check-logs.test.js:78 | Major | exact problem text (+ title) | fixed 9c51617 | Fixed | deepEqual :78, :85 (owner #146); titles not retitled |
| 9 | run-check.test.js:43 | Major | failing-dir CLI test | fixed e3426d2 | Fixed | run-check.test.js:52-68 |
| 10 | run-check.test.js:20 | Major | shared helper, cleanup | not changed | Declined | writeKeptLineTo :20 kept |
| 11 | sonarcloud.yml:56 | Major | CI runs scripts' tests | not changed | Declined | as #1 |
| 12 | .gitignore:183 | Major | drop dead fixtures negation | fixed dfc689a | Fixed | .gitignore:182 only node_modules |
| 13 | DocumentService.java:80 | Major | one owner for upload log context | fixed 4124e1a | Fixed | UploadLogContext.java; constants declared once |
| 14 | DocumentService.java:107 | Major | documentExisted boolean | fixed 8139d68 | Fixed | DocumentService.java:106 |
| 15 | DocumentService.java:224 | Major | event.reason on conflict | fixed 40ea918 | Fixed | DocumentService.java:227 |
| 16 | DocumentService.java:117 | Minor | no new reference on delete | fixed c430fba | Fixed | :115 passes null reference |
| 17 | DocumentService.java:17 | Minor | sorted imports | fixed e293d69 | Fixed | :16-20 |
| 18 | AwsConfig.java:65 | Major | drop issuedAt | fixed 9f9fb0d | Fixed | AwsConfig.java:64 |
| 19 | CommitRetryingMongoTransactionManager.java:55 | Major | test commit-retry lines | fixed cf183e5 | Fixed | test :72-85 assertOneLineWithFieldsAndCause |
| 20 | CommitRetryingMongoTransactionManager.java:55 | Major | warn carries cause | fixed 135b0e6 | Fixed | :57 setCause |
| 21 | ProxyConfig.java:62 | Major | exception type in error.*, not tenant.message | fixed 9e3e21c | Fixed | :65 stand-in cause; error.type from #38 |
| 22 | ProxyConfig.java:41 | Major | expected format in message | fixed 4db8a0b | Fixed | :44 |
| 23 | CertificateLoader.java:55 | Major | test the loaded-cert line | fixed bb5fdb3 | Fixed | CertificateLoaderTest:84-90 |
| 24 | CertificateLoader.java:18 | Minor | class Javadoc true | EUDPA-909 | Out of ticket | Javadoc unchanged vs main |
| 25 | TrustStoreConfiguration.java:65 | Major | success line says if cert added | fixed ce5c0b3 | Fixed | :67-69 customCertificates 0/1 |
| 26 | TrustStoreConfiguration.java:56 | Major | delete narration comments | EUDPA-909 | Out of ticket | comment lines unchanged vs main |
| 27 | TrustStoreConfiguration.java:88 | Major | one x509 lookup helper | EUDPA-909 | Out of ticket | unchanged vs main |
| 28 | GlobalExceptionHandler.java:63 | Major | stand-in for validation and type mismatch | fixed 134aa84 | Fixed | :56, :112 |
| 29 | GlobalExceptionHandler.java:53 | Major | single-use URIs in handler | partly fixed bdf97fb, rest EUDPA-909 | Fixed | branch's TYPE_STALE moved; other 5 on main :42-50 |
| 30 | AdminSecretFilter.java:39 | Major | test header-absent reason | fixed da6b7ca | Fixed | AdminNotificationControllerTest:410-415 |
| 31 | TraderOrganisationHeaderFilter.java:35 | Major | LogFields.TENANT_ID | fixed 7644991 | Fixed | LogFields.java:13 |
| 32 | EcsEventEncoder.java:51 | Major | event.dataset nested only | fixed c10c89d | Fixed | :55-57, :73-77; test :335-337 |
| 33 | EcsEventEncoder.java:45 | Major | no ThreadLocal | fixed 68d3f4d | Fixed | :65-67 reads view.original() |
| 34 | EcsEventEncoder.java:81 | Major | warn on dropped error.* pair | fixed 87a7180 | Fixed | :103-104; test :215 |
| 35 | EcsEventEncoder.java:13 | Major | Javadoc true, caller note moved | fixed 4f02119 | Partly fixed | :21-22 KV-only error.code; :36-37 guidance stays; ledger 18 |
| 36 | EcsEventEncoder.java:58 | Major | named steps, one MDC split | fixed eab03b0 | Fixed | :68-75, MdcEntries :216-224 |
| 37 | EventWithoutNestedContext.java:12 | Major | rename for what it hides | fixed 4c3341d | Fixed | EventWithOnlyFlatFields |
| 38 | ExceptionWithoutInput.java:24 | Major | original class in error.type | fixed 3bc3969 | Fixed | encoder :164-170 originalType() |
| 39 | ExceptionWithoutInput.java:10 | Major | prefix in its one user | fixed a36e2ce | Fixed | constructor :13 |
| 40 | LogFields.java:10 | Major | TENANT_ID in LogFields | fixed 7644991 | Fixed | LogFields.java:13 |
| 41 | LogFields.java:31 | Major | Javadoc own contract | fixed ee9f7cc | Fixed | LogFields.java:5-8, :39 |
| 42 | LogFields.java:26 | Major | test null branches | fixed a387e09 | Fixed | LogFieldsTest:20-36 |
| 43 | NamedValuesText.java:8 | Major | class Javadoc contract only | fixed 15b5b6d | Partly fixed | :8-11 "which no mapped field holds"; ledger 21 |
| 44 | EmfMeterRegistry.java:121 | Major | meter name; Javadoc stays true | fixed e72ba59 | Partly fixed | :121 name ok; :38 "name and tags" untrue; ledger 19 |
| 45 | EmfMeterRegistry.java:120 | Major | test the warn line | fixed cfa9859 | Fixed | EmfMeterRegistryTest:220-221 |
| 46 | ExternalCallRecorder.java:141 | Major | one stack trace for a rethrown failure | fixed 72f2fbd, 954b2c3 | Fixed | :145-147 error.type/message, no setCause |
| 47 | ExternalCallRecorder.java:130 | Major | succeeded/failed messages | fixed 9cbf0e0 | Fixed | :77, :91 |
| 48 | AdminNotificationController.java:106 | Major | log empty-list 400 | EUDPA-909 | Out of ticket | :105-107 unchanged vs main |
| 49 | AdminNotificationController.java:34 | Major | drop Javadoc sentence | EUDPA-909 | Out of ticket | unchanged vs main |
| 50 | NotificationController.java:252 | Major | LogFields.withUserId, no bare null | fixed cd5a58b, 9ea9332 | Fixed | :252-260; OutboxReplayService:63 |
| 51 | NotificationExpiryStampingLog.java:28 | Major | environmentLabel | fixed 37e0ced | Fixed | :28 |
| 52 | NotificationService.java:361 | Major | no correlationId on lock line | fixed 199ab43 | Fixed | :357-363 |
| 53 | NotificationService.java:47 | Major | name says it is the tenant.message name | fixed 33dcde0, e243ad9 | Partly fixed | :48 NOTIFICATION_COUNT beside literals :214, :459; ledger 20 |
| 54 | OutboxAggregateIds.java:14 | Major | no silent fallback | fixed ede44d7 | Fixed | OutboxAggregateIds.java:14-16 |
| 55 | OutboxPublishService.java:84 | Major | test serialization-failure line | fixed 112f886 | Fixed | OutboxPublishServiceTest:299-316 |
| 56 | OutboxReplayService.java:52 | Major | failed replay says so | fixed 92a4784 | Fixed | :59-68; test :196-215 |
| 57 | OutboxService.java:118 | Major | no correlationId | fixed 20e2d67 | Fixed | :116 OutboxEventLog.about |
| 58 | OutboxService.java:118 | Major | use OutboxEventLog | fixed 8e11033 | Fixed | :116 |
| 59 | Clause.java:43 | Major | storedKey | fixed 0991f73 | Fixed | Clause.java:43 |
| 60 | Clause.java:41 | Major | test fallback warn | fixed 5bd4166 | Fixed | GbnAgMapperTest:435-443 |
| 61 | S3DocumentService.java:41 | Major | @throws SdkException | EUDPA-909 | Out of ticket | Javadoc unchanged vs main |
| 62 | logback-console-appender.xml:6 | Major | one encoder home | not changed (Logback) | Declined | encoder block in console-appender and ecs-file-appender |
| 63 | logback-spring.xml:6 | Major | a test loads the prod config; root has one home | not changed (as #62) | Partly fixed | shared includes added; no test loads logback-spring.xml; ledger 22 |
| 64 | DocumentControllerTest.java:541 | Major | use CapturedLogs | fixed 3918b31 | Fixed | :545-551 |
| 65 | DocumentServiceTest.java:534 | Major | assert fields on each line | fixed e878f14 | Fixed | :185, 205, 326, 353, 549, 615, 644 |
| 66 | DocumentServiceTest.java:288 | Major | read reference from WARN | fixed 7c41c18 | Fixed | :323-326 filter WARN |
| 67 | DocumentServiceTest.java:16 | Minor | import order | fixed 6ea7972 | Fixed | :42 |
| 68 | CdpScanResultFormTest.java:187 | Major | use CapturedLogs | fixed 3918b31 | Fixed | :187 assertOneLineWithFields |
| 69 | AwsConfigTest.java:63 | Major | test STS success line | fixed 20e290c | Fixed | AwsConfigTest:98 |
| 70 | MetricsConfigTest.java:75 | Major | one line, level, field together | fixed 576c8fc | Fixed | :73, :92, :116 |
| 71 | ProxyConfigTest.java:66 | Major | titles match assertions | fixed 7c3d3f5 | Not done | :60, :75 titles and assertions unchanged; ledger 16 |
| 72 | TransientTransactionRetryInterceptorTest.java:78 | Major | exact tenant.message and cause | fixed 1cc45b5 | Fixed | :75-79, :134-138 |
| 73 | GlobalExceptionHandlerTest.java:200 | Major | no hand-rolled ListAppender | fixed 17ba4d8 | Partly fixed | :710-725 ListAppender left; ledger 17 |
| 74 | GlobalExceptionHandlerTest.java:242 | Major | delete untrue/other comments | fixed 6e0771d (Javadoc) | Fixed | helper Javadoc gone; other comments on main (:46, :175, :188) |
| 75 | GlobalExceptionHandlerTest.java:708 | Major | drop dead set-up and absence check | fixed f5361e1 | Fixed | :710-725 no MDC.put; :204-212 no doesNotContain |
| 76 | AdminSecretFilterUnconfiguredTest.java:69 | Major | one request builder | fixed ebd4fe1 | Fixed | AdminRequests.deleteAllNotifications used :45, :54, :62 |
| 77 | EcsLoggingIT.java:91 | Major | select line by message | fixed 5580950 | Fixed | :53 firstJsonLineWithMessage |
| 78 | EcsLoggingIT.java:59 | Major | exact field set, log.logger equality | fixed 7c30686 (#179) | Partly fixed | :64 isNotBlank, :66-67 absence; ledger 23 |
| 79 | EcsLoggingIT.java:69 | Major | health filter test can fail | fixed 5580950, ffb0ebe | Fixed | :73-91 DEBUG plus control path |
| 80 | NotificationIT.java:1797 | Major | delete comments | EUDPA-909 | Out of ticket | comment lines unchanged vs main |
| 81 | TransactionRetryAdvisorIT.java:114 | Major | retitle | EUDPA-909 | Out of ticket | title unchanged vs main |
| 82 | TransactionRetryAdvisorIT.java:34 | Minor | drop class Javadoc | EUDPA-909 | Out of ticket | unchanged vs main |
| 83 | OutboxPollerIT.java:86 | Major | title vs ordering | EUDPA-909 | Out of ticket | unchanged vs main |
| 84 | OutboxPollerIT.java:33 | Major | delete comments | EUDPA-909 | Out of ticket | unchanged vs main |
| 85 | OutboxPollerIT.java:21 | Minor | drop class Javadoc | EUDPA-909 | Out of ticket | unchanged vs main |
| 86 | TraceIdPropagationInterceptorTest.java:68 | Major | no G/W/T comments | EUDPA-909 | Out of ticket | comment lines are main's |
| 87 | TraceIdPropagationInterceptorTest.java:31 | Major | untrue comments | EUDPA-909 | Out of ticket | lines are main's |
| 88 | TraceIdPropagationInterceptorTest.java:110 | Major | delete redundant test | EUDPA-909 | Out of ticket | test on main (only MDC key renamed) |
| 89 | EcsEventEncoderTest.java:29 | Major | startEncoder | fixed 80a296e | Fixed | :35 |
| 90 | EcsEventEncoderTest.java:184 | Major | assert collision warnings | fixed bc1a69a | Fixed | :260, :280 |
| 91 | EventWithoutNestedContextTest.java:42 | Major | titles claim only view | fixed 10ca323 | Fixed | EventWithOnlyFlatFieldsTest:39, :45 |
| 92 | EventWithoutNestedContextTest.java:76 | Major | one event builder | fixed 742756a | Fixed | :81-82 single helper |
| 93 | ExceptionWithoutInputTest.java:12 | Major | title states message | fixed cc3eea9 | Fixed | :12 |
| 94 | AwsCallRecorderTest.java:109 | Major | assert outcome and cause | fixed 7102a81 | Fixed | :106-111 failureLineFields with outcome and error.* |
| 95 | ExternalCallRecorderTest.java:70 | Major | exact key-values, no absence | fixed 72f2fbd, b71dbe1 | Fixed | ExternalCallMeters.failureLineFields |
| 96 | MongoAvailabilityTest.java:124 | Major | one helper for line + tenant.message | fixed 3918b31 | Fixed | 6 uses of assertOneLineWithFields |
| 97 | MongoCallRecorderTest.java:102 | Major | one assertCause helper | fixed 5756f93 | Fixed | CapturedLogs.assertCause :105 |
| 98 | MongoCallRecorderTest.java:101 | Major | exact key-values | fixed b71dbe1 | Fixed | timedFailureLineFields |
| 99 | AdminNotificationControllerTest.java:404 | Major | use assertOnlyRefusalLogged, retitle | fixed 9ea9332 | Fixed | :399-405 |
| 100 | AdminNotificationControllerTest.java:196 | Major | shared request set-up | fixed ebd4fe1 | Partly fixed | only delete-all shared; :197-204, :267-275 copy; ledger 24 |
| 101 | NotificationControllerTest.java:549 | Major | use CapturedLogs helper | fixed 3918b31 | Fixed | :554-570 |
| 102 | NotificationControllerTest.java:568 | Major | move test beside filter group | fixed 2eeb1a6 | Fixed | :1381 in TraderOrganisationHeader |
| 103 | NotificationExpiryStampingLogTest.java:15 | Major | CapturedLogs; level and exact keys | fixed 67ed5cb (#134) | Partly fixed | LoggedLine drops level :16-38; ledger 25 |
| 104 | NotificationServiceTest.java:2644 | Major | helper names | fixed 67ed5cb | Fixed | loggedLinesOf / LoggedLine |
| 105 | NotificationServiceTest.java:2723 | Major | one render owner | fixed 67ed5cb | Fixed | CapturedLogs.java:121-133 |
| 106 | OutboxAggregateIdsTest.java:10 | Minor | should-form names | fixed 454d323 | Fixed | :10, :16 |
| 107 | OutboxPollerTest.java:71 | Major | assertOneLine + LogFields key | fixed 3918b31 | Fixed | :72-78 |
| 108 | OutboxPollerTest.java:105 | Major | isEmpty not noneMatch | EUDPA-909 | Out of ticket | :103-110 unchanged vs main |
| 109 | OutboxPublishServiceTest.java:335 | Major | serialization-failure log test | fixed 112f886 | Fixed | :299-316 |
| 110 | OutboxPublishServiceTest.java:43 | Major | REFERENCE_NUMBER | fixed 0d1cb0d | Fixed | :44, titles :252/267/281 |
| 111 | OutboxPublishServiceTest.java:252 | Major | one reference in fixtures | fixed a685fee | Fixed | :252 REFERENCE_NUMBER passed |
| 112 | OutboxPublishServiceTest.java:253 | Major | one stub helper | fixed a9d61e7 | Fixed | new tests use stubPendingEvents; 13 inline copies predate on main |
| 113 | OutboxPublishServiceTest.java:69 | Major | no G/W/T comments | EUDPA-909 | Out of ticket | comment lines on main |
| 114 | OutboxReplayServiceTest.java:177 | Major | every test uses eventOf | fixed cfacd91 | Partly fixed | eventOf is new; inline at :79, 80, 93, 241; ledger 26 |
| 115 | OutboxReplayServiceTest.java:157 | Major | delete narration comments | EUDPA-909 | Out of ticket | :127-170 comment lines on main |
| 116 | OutboxReplayServiceTest.java:192 | Major | one spelling | fixed da3cb9c | Fixed | :218 |
| 117 | OutboxReplayServiceTest.java:202 | Major | exactly one ERROR line | fixed 0e4a272 | Fixed | :227-235 |
| 118 | OutboxServiceTest.java:145 | Major | shared helper | fixed 3918b31 | Fixed | :146-152 |
| 119 | S3DocumentServiceTest.java:99 | Major | delete comment | EUDPA-909 | Out of ticket | unchanged vs main |
| 120 | CapturedLogs.java:74 | Major | refusal check through one helper | fixed 9ea9332 | Fixed | AdminSecretFilterRefusal.java |
| 121 | CapturedLogs.java:60 | Major | name says it checks fields | fixed 348d9aa | Fixed | assertOneLineWithFields :75 |
| 122 | logback-test.xml:4 | Major | service name one home | not changed | Declined | logback-test.xml:4 |
| 123 | logback-test.xml:15 | Minor | design notes record exemption | fixed 42ff901 | Fixed | docs/design-notes.md:95 |
| 124 | TraderOrganisationHeaderFilter.java:35 | Major | TENANT_ID | fixed 7644991 | Fixed | LogFields.java:13 |
| 125 | LogFields.java:12 | Major | constant order matches plants | already met | Fixed | plants LogFields.java:11-25 same order |
| 126 | GlobalExceptionHandler.java:146 | Major | forbidden/not-found context in fields | not changed | Declined | :139, :148; NotificationService.java:177-178 text |
| 127 | EmfMeterRegistryTest.java | Major | test warn line | fixed cfa9859 | Fixed | :220-221 |
| 128 | NotificationController.java:252 | Major | plants logs user.id | fixed (plants) | Fixed | plants NotificationController.java:223 |
| 129 | RequestTracingFilter.java:47 | Major | request lines match twins | fixed 779be7c (+plants, ins) | Fixed | animals and plants RequestTracingFilter:52 "Response sent" |
| 130 | LogFields.java:10 | Major | tenant.id owner | fixed 7644991 | Fixed | LogFields.java:13 |
| 131 | EmfMeterRegistryTest.java:193 | Major | test warn line | fixed cfa9859 | Fixed | :220-221 |
| 132 | CapturedLogs.java:74 | Major | refusal through one helper | fixed 9ea9332 | Fixed | AdminNotificationControllerTest:399-415 |
| 133 | CapturedLogs.java:60 | Major | no hand-rolled one-line checks | fixed 3918b31, 17ba4d8 | Partly fixed | as #73 |
| 134 | CapturedLogs.java | Major | one render owner | fixed 67ed5cb | Fixed | CapturedLogs.java:121-133 |
| 135 | check-log-directory.test.js:14 | Major | shared temp-dir helper | not changed | Declined | as #6 |
| 136 | sonarcloud.yml:56 | Major | CI runs scripts' tests | not changed | Declined | as #1 |
| 137 | OutboxService.java:120 | Major | request id only in trace.id | fixed 199ab43, 20e2d67 | Fixed | as #52, #57 |
| 138 | OutboxPublishServiceTest.java:335 | Major | serialization-failure test | fixed 112f886 | Fixed | as #55 |
| 139 | MongoCallRecorderTest.java:101 | Major | exact key-values | fixed b71dbe1 | Fixed | ExternalCallMeters |
| 140 | logback-spring.xml:6 | Major | config one home | not changed | Declined | as #62 |
| 141 | .gitignore:183 | Major | drop negation | fixed dfc689a | Fixed | as #12 |
| 142 | check-log-directory.test.js:14 | Major | shared helper across twins | not changed | Declined | as #6 |
| 143 | check-log-directory.test.js:58 | Major | order test red without sort | not changed | Declined | as #7 |
| 144 | check-logs.js:28 | Major | label fn name | fixed | Fixed | as #3 |
| 145 | check-logs.js:61 | Major | JSDoc and test title | fixed 4ef5191 | Fixed | check-logs.test.js:65 title |
| 146 | check-logs.test.js:78 | Major | exact problem text | fixed 9c51617 | Fixed | :78, :85, :93, :101 |
| 147 | logback-test.xml:4 | Major | service name one home | not changed | Declined | as #122 |
| 148 | sonarcloud.yml:56 | Major | CI runs tests | not changed | Declined | as #1 |
| 149 | run-check.test.js:43 | Major | failing-dir test | fixed e3426d2 | Fixed | as #9 |
| 150 | run-check.js:7 | Major | index name | fixed 5e2f543 | Fixed | as #5 |
| 151 | EcsEventEncoder.java:45 | Major | no ThreadLocal | fixed 68d3f4d | Fixed | as #33 |
| 152 | EcsEventEncoder.java:81 | Major | visible trace for drops | not changed (docs) | Declined | addWarn only :154-156; logging.md:119 |
| 153 | EcsEventEncoder.java:13 | Major | Javadoc true, stated once | fixed 4f02119 | Partly fixed | as #35 |
| 154 | EcsEventEncoderTest.java:29 | Major | startEncoder | fixed 80a296e | Fixed | as #89 |
| 155 | EcsEventEncoderTest.java:184 | Major | collision warnings | fixed bc1a69a | Fixed | as #90 |
| 156 | logback-spring.xml:6 | Major | encoder block one home | not changed | Declined | as #62 |
| 157 | LogFields.java:31 | Major | withTenantMessage Javadoc | fixed ee9f7cc | Fixed | as #41 |
| 158 | LogFields.java:10 | Major | TENANT_ID | fixed 7644991 | Fixed | as #40 |
| 159 | CapturedLogs.java:60 | Major | no hand-written checks | fixed (branch-written only) | Partly fixed | as #73 |
| 160 | CapturedLogs.java:74 | Major | refusal helper beside filter tests | fixed 214da91 | Fixed | AdminSecretFilterRefusal.java |
| 161 | AwsConfig.java:65 | Major | drop issuedAt | fixed 9f9fb0d | Fixed | as #18 |
| 162 | EmfMeterRegistry.java:121 | Major | meter by name | fixed e72ba59 | Fixed | :121 (Javadoc gap is #44) |
| 163 | EmfMeterRegistryTest.java:193 | Major | test warn line | fixed cfa9859 | Fixed | as #45 |
| 164 | GlobalExceptionHandler.java:63 | Major | stand-in for input-quoting exceptions | fixed 134aa84 | Fixed | as #28 |
| 165 | GlobalExceptionHandler.java:53 | Major | single-use URIs in handler | partly, rest EUDPA-909 | Fixed | as #29 |
| 166 | ProxyConfig.java:62 | Major | parse failure in error.* | fixed 9e3e21c | Fixed | as #21 |
| 167 | ProxyConfig.java:41 | Major | no constant in tenant.message | fixed 4db8a0b | Fixed | as #22 |
| 168 | ProxyConfigTest.java:66 | Major | titles match assertions | fixed 7c3d3f5 | Not done | as #71 |
| 169 | TrustStoreConfiguration.java:65 | Major | 0 or 1 certificates | fixed ce5c0b3 | Fixed | as #25 |
| 170 | TrustStoreConfiguration.java:56 | Major | no narration comments | EUDPA-909 | Out of ticket | as #26 |
| 171 | EventWithoutNestedContext.java:12 | Major | rename | fixed 4c3341d | Fixed | as #37 |
| 172 | EventWithoutNestedContextTest.java:42 | Major | titles | fixed 10ca323 | Fixed | as #91 |
| 173 | EventWithoutNestedContextTest.java:76 | Major | one set-up helper | fixed 742756a | Fixed | as #92 |
| 174 | ExceptionWithoutInput.java:10 | Major | prefix in its user | fixed a36e2ce | Fixed | as #39 |
| 175 | ExceptionWithoutInputTest.java:12 | Major | title | fixed cc3eea9 | Fixed | as #93 |
| 176 | NamedValuesText.java:8 | Major | Javadoc no tenant.message | fixed 15b5b6d | Fixed | no tenant.message wording (rest is #43) |
| 177 | TraceIdPropagationInterceptorTest.java:110 | Major | delete redundant test | EUDPA-909 | Out of ticket | as #88 |
| 178 | TraceIdPropagationInterceptorTest.java:68 | Major | no G/W/T comments | EUDPA-909 | Out of ticket | as #86 |
| 179 | EcsLoggingIT.java:59 | Major | no dead absence checks | fixed 7c30686 | Fixed | url.full/organisationId gone |
| 180 | EcsLoggingIT.java:91 | Major | request line by message, DEBUG | fixed 5580950 | Fixed | as #77, #79 |
| 181 | AdminNotificationController.java:106 | Major | log empty-list 400 | EUDPA-909 | Out of ticket | as #48 |
| 182 | AdminNotificationControllerTest.java:196 | Major | shared admin request builders | fixed ebd4fe1 | Partly fixed | as #100 |
| 183 | NotificationExpiryStampingLog.java:28 | Major | label name | fixed 37e0ced | Fixed | as #51 |
| 184 | ExternalCallRecorder.java:141 | Major | one rule for setCause | fixed 72f2fbd, 954b2c3 | Fixed | as #46 |
