# PR comment check: trade-imports-dynamics-gateway #48 @ 25c1c08
Counts: Fixed 79, Partly fixed 11, Not done 3, Declined 7, Out of ticket 13 (of 113 rows)

## Author claims that do not hold
- #5: claim "default directory and --logs resolve from the repo, not the working directory" (fdddbde) is listed as fixed. Code: `resolve(repoRoot, directory)`, so a relative --logs path is read against the repo root, not the caller's directory as the Must says. run-check.test.js:84 pins the repo-root reading. `.github/scripts/src/run-check.js:16`
- #10: claim "assert the full problem text" (376e3e6). deepEqual is done, but a title still names the earlier defect: "Should quote the raw line, not undefined, ...". `.github/scripts/test/check-logs.test.js:107`
- #13: claim "Not changed: decided against". The code did move the service name into src (SERVICE_NAME, 5effd65, imported by the test support), so the claim understates the change. serviceVersion 'test' is still written twice. `.github/scripts/src/check-log-directory.js:43`, `.github/scripts/test/support/ecs-line.js:3`
- #30: claim "class Javadoc states what is written nested and flat" (659baf3). The Javadoc names only "the error.code key-value pair" as nested and says any MDC entry with another prefix stays flat. In fact MdcEntries.splitting nests an MDC error.code too. `EcsEventEncoder.java:22,27,124,227`
- #32 / #105: claim "single-use literals moved" (3749990). NESTED_PREFIXES is still at class scope, and only isNested reads it. `EcsEventEncoder.java:41-42,124`
- #37: claim "NamedValuesText.of Javadoc says it returns the text" (553eded). The class Javadoc still says "the values a log line decided on, which no mapped field holds". `NamedValuesText.java:9-10`
- #43 (with 96, 103): claim "SQS message id logged as sqsMessageId everywhere" (5e9efee only renamed the key in NotificationErrorHandler and added the constant). The receipt line carries deduplicationId, receiveCount and bodyLength but no sqsMessageId. The retry and discard lines carry only sqsMessageId, so they still share no message id with the receipt. `NotificationSqsListener.java:99-105`, `NotificationErrorHandler.java:42,51`
- #54: claim "out of ticket, EUDPA-909". This branch added the "Custom SSL context initialized" / customCertificates 0 assertions to `customSslContext_shouldUseDefaultTrustStore_whenNoCertProvided`, and the title does not say so. Only the line-66 test title predates. `TrustStoreConfigurationTest.java:52`
- #60: claim "stand-in exceptions checked through one helper" (765fc73). NotificationSqsListenerTest still hard-codes "Exception whose message can quote its input: com.fasterxml.jackson.core.JsonParseException". `NotificationSqsListenerTest.java:221-223`
- #66 (with 70, 109): claim "a console line is found by its message through one helper" (7aeed7f). The find-by-message part is done. Capturing the console while posting, and the trace/http/url nested-field assertions, are still copied. `EventsSendControllerIT.java:85-100` vs `ExternalCallRecorderIT.java:26-35`
- #71 / #112: claim "start method named startEncoder" (8945029). This is only the rename (#72). The started-encoder set-up is still in two places. `EcsEventEncoderTest.java:34-38` vs `CapturedLogs.java:133-136`
- #73: claim "the two collision tests assert the status warning" (bf5606e). The warnings are asserted, but the drop is still proven by a whole-line absence check. `EcsEventEncoderTest.java:253`
- #49: claim "Not changed: the code is older than this ticket". The three level lines were moved verbatim by this branch into the new file `src/main/resources/logback-common.xml:8-11`, so they are this branch's lines. Classified Declined, not Out of ticket.

## Rows still open in this ticket
- #5, `.github/scripts/src/run-check.js:16`, Major: a relative --logs path is resolved against the repo root, not the caller's directory. Ledger #20
- #10, `.github/scripts/test/check-logs.test.js:107`, Major: a title still says "not undefined". Ledger #21
- #13, `.github/scripts/test/support/ecs-line.js:3`, Major: serviceVersion 'test' is in two places (and check-log-directory.js:43). Ledger #22
- #30, `src/main/java/.../logging/EcsEventEncoder.java:22`, Major: the Javadoc does not say an MDC error.code is nested, and the flat-MDC sentence contradicts it. Ledger #23
- #32 (+#105 owner), `EcsEventEncoder.java:41`, Major: NESTED_PREFIXES is still at class scope. Ledger #24
- #37, `src/main/java/.../logging/NamedValuesText.java:9`, Major: the class Javadoc still describes log-line callers and mapped fields. Ledger #25
- #43, `src/main/java/.../notification/NotificationSqsListener.java:105`, Major: the receipt line and the retry/discard lines share no SQS message id. Ledger #26
- #54, `src/test/java/.../configuration/tls/TrustStoreConfigurationTest.java:52`, Major: the title does not state the log-line assertions this branch added. Ledger #27
- #60, `src/test/java/.../notification/NotificationSqsListenerTest.java:221`, Major: the stand-in message prefix is hard-coded and the helper is not used. Ledger #28
- #66, `src/test/java/.../integration/EventsSendControllerIT.java:85`, Major: capture-while-posting and the nested request-field assertions are copied in two ITs. Ledger #29
- #71 (+#112 owner), `src/test/java/.../logging/EcsEventEncoderTest.java:34`, Major: the started-encoder set-up is duplicated with CapturedLogs:133. Ledger #30
- #73, `EcsEventEncoderTest.java:253`, Major: `doesNotContain("\"method\"")` is still used as the proof of the drop. Ledger #31

## Declined by the author
- #1: Dependabot does not watch `.github/scripts` (manifest added by this branch). Deferred to EUDPA-911 because the fix is in workspace `config/dependency-sets.json`. Holds as a cross-repo deferral, but @defra/cdp-log-pipeline stays pinned at 0.1.0 with nothing proposing updates until then (`.github/dependabot.yml` has only maven and github-actions).
- #2 / #14 / #101: CI does not run the `.github/scripts` tests, "chose not to for now". Does not hold: the gate's own tests never run in CI (sonarcloud.yml:55-77 runs only `run check`), and pom.xml now sets `sonar.coverage.exclusions=.github/**` (0adb768), so a regression that makes the check accept every line goes unnoticed.
- #9: KEPT_LINE / FLAT_KEY_LINE stay per file "because CI does not run these tests". Does not hold: the shared-set-up rule does not depend on CI. check-logs.test.js:33,56 still build the same lines inline as check-log-directory.test.js:14-16.
- #18: observability.md keeps the short list because the EcsEventEncoder Javadoc lists every field and the drop rule. Partly holds: the Javadoc does say it, but observability.md:48 still reads as the complete nested list and does not say an unprefixed pair is dropped.
- #49: the levels were moved unchanged from logback-spring.xml, and the overlap with application.yml is on main. Holds on content: logback-common.xml:8-11 are byte-identical to main's logback-spring.xml lines and application.yml is untouched. But the new file is this branch's.

## Out of ticket
- #25 (EUDPA-909): EventsSendController.java:41-42 (the throw on a serialisation failure) is identical on origin/main. The branch changed only lines 37-38.
- #41 (EUDPA-909): DlqService.java:118 `log.warn("Could not release a browsed DLQ batch early", e)` is not in the branch diff (it changes only lines 60 and 132-140).
- #56 / #84 / #106 (EUDPA-909): the Given/When/Then labels and prose comments in DlqServiceTest and EventsSendControllerTest are all present on origin/main (`git show origin/main:...DlqServiceTest.java`). The branch edited the tests around them but left these lines unchanged.
- #61 (EUDPA-909): GlobalExceptionHandlerTest comments "Given — DlqService's .join()...", "Then — same mapping..." and "The handler must not echo..." are on origin/main (lines 194, 207, 245, 265 there).
- #79 / #82 / #111 (EUDPA-909): the comment above @WebMvcTest (DlqControllerTest.java:37-38) is identical on origin/main. Caveat for #82: this branch's @Import of the real DlqService (DlqControllerTest.java:41-45) makes "tests the controller's own behaviour" less true.
- #88 (EUDPA-909): the "// Covers:" comments (EventEnvelopeTest.java:51-53, 84-85) are on origin/main at lines 39 and 71, unchanged.
- #99 / #100 / #104 (EUDPA-909): the observability.md:58 sentence "A notification that arrives over SQS carries no trace id..." is unchanged from origin/main. `git grep correlationId origin/main -- src/main` shows the listener never read the correlationId attribute (only the PIMS metadata mapping does), so trace.id on queue lines would be new behaviour.

## Non-EUDPA-808 commits on the branch
- 6de952f fix(inc-004): name the asbMessageId log field once in QueueMessageSender. Logging work for this ticket (EUDPA-808 increment inc-004).
- c331739 Merge origin/main (second parent 6f65905, chore(deps) #52). Merge only, not logging work.
- f40e7ee Merge origin/main (second parent 0914b02, chore(deps) #49). Merge only, not logging work.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .github/scripts/package.json:16 | Major | Dependabot watches .github/scripts npm | Follow-up EUDPA-911 | Declined | dependabot.yml has no npm entry; manifest is new on branch |
| 2 | .github/scripts/package.json:13 | Major | CI runs scripts unit tests | Decided against | Declined | sonarcloud.yml:76-77 runs only `run check` |
| 3 | check-log-directory.js:19 | Minor | @returns names every exit-1 case | Fixed c8f8bf8 | Fixed | check-log-directory.js:33-35 |
| 4 | check-logs.js:77 | Major | checkLogs as named steps | Fixed 2ab5dde | Fixed | checkedLinesOf / reportedProblemsOf :69-77 |
| 5 | run-check.js:6 | Major | default dir from repo; --logs from caller cwd | Fixed fdddbde | Partly fixed | run-check.js:16 resolves --logs vs repoRoot |
| 6 | run-check.js:7 | Major | rename flag | Fixed 06592ca | Fixed | logsFlagIndex :8 |
| 7 | run-check.js:24 | Major | tests over real dir, default, stdout/stderr | Fixed 683bfd0 | Fixed | run-check.test.js:43-98 |
| 8 | run-check.js:28 | Minor | no process.exit before drain | Fixed 25a4791 | Fixed | process.exitCode :22,28 |
| 9 | check-log-directory.test.js:10 | Major | share KEPT/FLAT_KEY fixtures | Decided against | Declined | check-logs.test.js:33,56 inline copies |
| 10 | check-logs.test.js:84 | Major | deepEqual + titles without past defect | Fixed 376e3e6 | Partly fixed | :107 "not undefined" |
| 11 | check-logs.test.js:105 | Major | repeated-key titles + exact lists | Fixed 4d3c303 | Fixed | :117,126,156 deepEqual |
| 12 | run-check.test.js:11 | Major | real-dir pass/fail tests | Fixed 683bfd0 | Fixed | run-check.test.js:43-68 |
| 13 | support/ecs-line.js:3 | Major | service identity declared once in src | Decided against | Partly fixed | name via SERVICE_NAME (5effd65); 'test' at ecs-line.js:3 and check-log-directory.js:43 |
| 14 | sonarcloud.yml:56 | Major | CI runs scripts tests | Decided against | Declined | no `test` step; pom sonar.coverage.exclusions .github/** |
| 15 | sonarcloud.yml:51 | Minor | Node version from one place | Fixed 7edb6f1 | Fixed | node-version-file .github/scripts/.nvmrc (26) |
| 16 | notification-pipeline.md:37 | Major | AwsConfig always builds both clients | Fixed 1560ec8 | Fixed | notification-pipeline.md:37 |
| 17 | observability.md:58 | Minor | name lines carrying event.reference | Fixed 0195c00 | Fixed | observability.md:58 |
| 18 | observability.md:48 | Minor | full nested list + drop rule | Decided against | Declined | Javadoc EcsEventEncoder.java:18-34 holds it |
| 19 | AwsConfig.java:53 | Major | test override log lines | Fixed 56766c0 | Fixed | AwsConfigTest.java:49-74 |
| 20 | AwsConfig.java:116 | Major | one override helper | Fixed 1e6e12d | Fixed | loggedEndpointOverride :119-124 |
| 21 | MetricsConfig.java:29 | Minor | wrap Javadoc at 100 | Fixed 9197331 | Fixed | no line >100 |
| 22 | ProxyConfig.java:51 | Major | test configured + warn lines | Fixed 03d1091 | Fixed | ProxyConfigTest.java:104-135 |
| 23 | TrustStoreConfiguration.java:25 | Major | alias as local | Fixed 3749990 | Fixed | :71 local certificateAlias |
| 24 | TrustStoreConfiguration.java:51 | Major | stack trace once | Fixed b488fcd | Fixed | :48-49 rethrow only |
| 25 | EventsSendController.java:42 | Major | refusal carries event.reference | Out of ticket EUDPA-909 | Out of ticket | :41-42 identical on origin/main |
| 26 | QueueMessageSender.java:98 | Major | non-retryable failures one level | Fixed 8bdd3ab | Fixed | :88 and :107 both atWarn |
| 27 | QueueMessageSender.java:32 | Major | asbMessageId one constant | Fixed 7027a65 | Fixed | NotificationLogFields.ASB_MESSAGE_ID :9 |
| 28 | TraceIdPropagationInterceptor.java:25 | Major | test uses LogFields.TRACE_ID | Fixed 6cac070 | Fixed | no MDC_TRACE_ID in src/test |
| 29 | EcsEventEncoder.java:45 | Major | no ThreadLocal | Fixed ab0b28c | Fixed | addCustomFields :66-68 view.original() |
| 30 | EcsEventEncoder.java:12 | Major | Javadoc true and complete | Fixed 659baf3 | Partly fixed | MDC error.code nested (:124,227) not stated |
| 31 | EcsEventEncoder.java:81 | Major | warn on every unwritten field | Fixed e63b55f | Fixed | :105, :149 |
| 32 | EcsEventEncoder.java:38 | Major | single-use literals into methods | Fixed 3749990 | Partly fixed | NESTED_PREFIXES :41 used only :124 |
| 33 | EventWithoutNestedContext.java:12 | Major | name predicts what it hides | Fixed 1212cdd | Fixed | EventWithOnlyFlatFields |
| 34 | ExceptionWithoutInput.java:10 | Major | MESSAGE_PREFIX inline | Fixed 3749990/6644738 | Fixed | ExceptionWithoutInput.java:13 |
| 35 | LogFields.java:28 | Major | withTenantMessage contract only | Fixed 58865b9 | Fixed | LogFields.java:38 |
| 36 | LogFields.java:5 | Major | one owner of namespaces / test | Fixed 32a2353 | Fixed | EcsEventEncoderTest.java:388 |
| 37 | NamedValuesText.java:8 | Major | class Javadoc only what it does | Fixed 553eded | Partly fixed | NamedValuesText.java:9-10 |
| 38 | ExternalCallRecorder.java:133 | Major | stack trace once | Fixed 221beca/c8c0d32 | Fixed | logCall error.type/message, no setCause |
| 39 | QueueDepthMetrics.java:44 | Major | test failed-read warn | Fixed 057fdf5 | Fixed | QueueDepthMetricsTest.java:33-61 |
| 40 | DlqController.java:70 | Major | no "unknown" user.id | Fixed 37db8d7 | Fixed | withUserId; DlqControllerTest.java:135,171 |
| 41 | DlqService.java:118 | Major | release line carries count | Out of ticket EUDPA-909 | Out of ticket | :118 not in branch diff |
| 42 | EventEnvelope.java:22 | Major | warn names the message | Fixed a2d8ed5 | Fixed | EventEnvelope.java:27-31 |
| 43 | NotificationErrorHandler.java:37 | Major | receipt + error lines share message id | Fixed 5e9efee | Not done | NotificationSqsListener.java:99-105 no sqsMessageId |
| 44 | NotificationLogFields.java:21 | Major | withNotification adds only reference | Fixed b0054c1 | Fixed | NotificationLogFields.java:21-23 |
| 45 | NotificationReference.java:6 | Major | prefix local | Fixed 3749990 | Fixed | NotificationReference.java:8 |
| 46 | NotificationReference.java:3 | Minor | package-private, no Javadoc | Fixed 2b18ecf | Fixed | NotificationReference.java:3,7 |
| 47 | NotificationSqsListener.java:154 | Major | no version in message | Fixed 8c3f619 | Fixed | :161-165 forwardedSchemaVersion |
| 48 | PimsPayloadMapper.java:52 | Major | fixed "write as JSON" message | Fixed 84145a7 | Fixed | PimsPayloadMapper.java:52 |
| 49 | logback-common.xml:8 | Major | levels in one place | Out of ticket | Declined | moved verbatim into new file :8-11 |
| 50 | MetricsConfigTest.java:120 | Minor | `});` own line | Fixed 3fb0cab | Fixed | MetricsConfigTest.java:107 |
| 51 | MetricsConfigTest.java:124 | Major | test EMF env + TimedAspect lines | Fixed c7370da | Fixed | MetricsConfigTest.java:143-185 |
| 52 | ProxyConfigTest.java:34 | Major | pin WARN/INFO lines | Fixed 03d1091 | Fixed | ProxyConfigTest.java:104-135 |
| 53 | TrustStoreConfigurationTest.java:70 | Major | assert customCertificates 1 | Fixed bfec7d6 | Fixed | TrustStoreConfigurationTest.java:75-87 |
| 54 | TrustStoreConfigurationTest.java:51 | Major | titles state assertions | Out of ticket EUDPA-909 | Not done | branch added log asserts to :52 test |
| 55 | EventsSendControllerTest.java:37 | Major | sender from shared helper | Fixed ffb6fee | Fixed | QueueMessageSenders.over |
| 56 | EventsSendControllerTest.java:160 | Minor | drop G/W/T labels | Out of ticket EUDPA-909 | Out of ticket | labels on origin/main |
| 57 | QueueMessageSenderTest.java:89 | Major | literal event.reason | Fixed eca44fe | Fixed | :93,114 "GENERAL_ERROR" |
| 58 | QueueMessageSenderTest.java:61 | Major | no pass-through factory | Fixed 34e7d3b | Fixed | :60 constructor |
| 59 | GlobalExceptionHandlerTest.java:341 | Major | assert which throwable | Fixed d2fd655 | Fixed | tuples with class + message |
| 60 | GlobalExceptionHandlerTest.java:306 | Major | one stand-in helper | Fixed 765fc73 | Partly fixed | NotificationSqsListenerTest.java:221-223 |
| 61 | GlobalExceptionHandlerTest.java:202 | Major | drop rationale comments | Out of ticket EUDPA-909 | Out of ticket | on origin/main :194,207,245,265 |
| 62 | AdminSecretFilterTest.java:46 | Major | one filter helper | Fixed e17f7b7 | Fixed | filterCapturingLogs :87 |
| 63 | HealthCheckFilterTest.java:18 | Minor | prove or drop null guard | Already fixed | Fixed | HealthCheckLogFilterTest.java:40 |
| 64 | RequestTracingFilterTest.java:81 | Major | pin only status_code | Already fixed b065210 | Fixed | :84-100 |
| 65 | RequestTracingFilterTest.java:35 | Major | split MDC-cleared test | Fixed da62cd4 | Fixed | :53-60 |
| 66 | EventsSendControllerIT.java:85 | Major | shared capture + nested asserts | Fixed 7aeed7f | Partly fixed | EventsSendControllerIT:85-100 vs ExternalCallRecorderIT:26-35 |
| 67 | ExternalCallRecorderIT.java:23 | Major | title names every claim | Fixed 762fd0c | Fixed | ExternalCallRecorderIT.java:23 |
| 68 | NotificationSqsListenerIT.java:154 | Major | back "no flat keys" | Fixed 404e613 | Fixed | :170-171 field-name check |
| 69 | NotificationSqsListenerIT.java:163 | Major | exact tenant.message | Fixed 7bfaa1e | Fixed | :166-167 isEqualTo |
| 70 | NotificationSqsListenerIT.java:172 | Major | firstLineWithMessage helper | Fixed 7aeed7f | Fixed | firstJsonLineWithMessage |
| 71 | EcsEventEncoderTest.java:29 | Major | shared started encoder | Fixed 8945029 | Not done | :34-38 vs CapturedLogs.java:133-136 |
| 72 | EcsEventEncoderTest.java:29 | Major | rename startEncoder | Fixed 8945029 | Fixed | :34 |
| 73 | EcsEventEncoderTest.java:184 | Major | assert warnings, positive drop | Fixed bf5606e | Partly fixed | :253 doesNotContain |
| 74 | EventWithoutNestedContextTest.java:42 | Major | titles only what's proved | Fixed ff37c3e | Fixed | :39,45 |
| 75 | EventWithoutNestedContextTest.java:75 | Major | one logger set-up | Fixed 03f6cc7 | Fixed | eventWith :80-84 |
| 76 | ExceptionWithoutInputTest.java:12 | Major | title states message | Fixed 226a3d0 | Fixed | :12 |
| 77 | NamedValuesTextTest.java:36 | Major | literal expected | Fixed 62e05fb | Fixed | :35-36 |
| 78 | DlqControllerTest.java:65 | Major | shared DLQ stubs | Fixed 80ce194 | Fixed | DlqSqsStubs |
| 79 | DlqControllerTest.java:48 | Major | drop comment | Out of ticket EUDPA-909 | Out of ticket | identical on origin/main |
| 80 | DlqControllerTest.java:64 | Major | shared DLQ stubs/captors | Fixed 80ce194 | Fixed | DlqSqsStubs |
| 81 | DlqControllerTest.java:163 | Major | assert ARN / URL | Fixed 374b213 | Fixed | :120, :156 |
| 82 | DlqControllerTest.java:49 | Major | drop comment | Out of ticket EUDPA-909 | Out of ticket | identical on main; @Import now stales it |
| 83 | DlqServiceTest.java:137 | Major | givenTwoMessagesOnDlq | Fixed 7e2942d | Fixed | :62-67 |
| 84 | DlqServiceTest.java:114 | Major | drop labels/prose | Out of ticket EUDPA-909 | Out of ticket | on origin/main |
| 85 | DlqServiceTest.java:136 | Major | title names listed count | Fixed 572859d | Fixed | :90 |
| 86 | EventEnvelopeTest.java:101 | Major | use assertOneLine | Already fixed | Fixed | EventEnvelopeTest.java:111-112 |
| 87 | EventEnvelopeTest.java:97 | Major | check every body word | Fixed 82856c8 | Fixed | :120-123 |
| 88 | EventEnvelopeTest.java:44 | Major | drop "Covers:" | Out of ticket EUDPA-909 | Out of ticket | on origin/main :39,71 |
| 89 | EventEnvelopeTest.java:105 | Minor | class.getName() | Already fixed | Fixed | assertLogsStandInFor(JsonParseException.class) |
| 90 | NotificationErrorHandlerTest.java:132 | Major | shared grouped message + constants | Fixed 60b52d5 | Fixed | SqsMessages.groupedMessage; DEFAULT_REFERENCE |
| 91 | NotificationSqsListenerTest.java:391 | Major | shared grouped message | Fixed 60b52d5 | Fixed | :403 groupedMessage() |
| 92 | NotificationSqsListenerTest.java:296 | Major | prove one line each | Fixed 89e5cd5 | Fixed | :310, :391 assertOneLine(linesSaying) |
| 93 | QueueMessageSenders.java:18 | Major | delete 2-arg over | Fixed 34e7d3b | Fixed | QueueMessageSenders has one over |
| 94 | QueueMessageSenders.java:15 | Major | one discarding recorder | Fixed b1c2c13 | Fixed | ExternalCallRecorders.discarding() |
| 95 | logback-ecs-file-appender.xml:5 | Minor | check sees latest run only | Fixed eed7944 | Fixed | pom.xml maven-clean ecs-logs at initialize |
| 96 | NotificationErrorHandler.java:37 | Major | one name for SQS message id | Fixed 5e9efee | Fixed | SQS_MESSAGE_ID used at :42,51 |
| 97 | EcsEventEncoderTest.java:47 | Major | gateway fixture + real message | Fixed b22be95 | Fixed | :53-56 azure-service-bus, "External call succeeded" |
| 98 | README.md:93 | Major | README names asbMessageId | Fixed 4d02268 | Fixed | README.md:93 |
| 99 | observability.md:58 | Major | doc states what SQS message carries | Out of ticket EUDPA-909 | Out of ticket | sentence unchanged from origin/main |
| 100 | NotificationSqsListener.java:88 | Major | trace.id from correlationId | Out of ticket EUDPA-909 | Out of ticket | no correlationId read on origin/main |
| 101 | sonarcloud.yml:56 | Major | owner: scripts tests in CI | Decided against | Declined | no test step |
| 102 | run-check.test.js:11 | Major | owner: run-check end to end | Fixed 683bfd0 | Fixed | run-check.test.js:43-98 |
| 103 | NotificationLogFields.java:21 | Major | owner: one SQS id key | Fixed 5e9efee | Fixed | NotificationLogFields.java:10 |
| 104 | NotificationSqsListener.java:88 | Major | owner: trace.id decision | Out of ticket EUDPA-909 | Out of ticket | as #99/#100 |
| 105 | EcsEventEncoder.java:38 | Major | owner: single-use literals | Fixed 3749990 | Partly fixed | NESTED_PREFIXES :41 |
| 106 | DlqServiceTest.java:114 | Major | owner: no G/W/T labels | Out of ticket EUDPA-909 | Out of ticket | on origin/main |
| 107 | DlqControllerTest.java:64 | Major | owner: shared DLQ set-up | Fixed 80ce194 | Fixed | DlqSqsStubs |
| 108 | NotificationErrorHandlerTest.java:132 | Major | owner: grouped message helper | Fixed 60b52d5 | Fixed | testsupport/SqsMessages.java |
| 109 | EventsSendControllerIT.java:85 | Major | owner: find line by message | Fixed 7aeed7f | Fixed | CapturedConsole.firstJsonLineWithMessage |
| 110 | QueueMessageSenders.java:18 | Major | owner: drop 2-arg over | Fixed 34e7d3b | Fixed | as #93 |
| 111 | DlqControllerTest.java:48 | Major | owner: class comment | Out of ticket EUDPA-909 | Out of ticket | identical on origin/main |
| 112 | EcsEventEncoderTest.java:29 | Major | owner: shared started encoder | Fixed 8945029 | Partly fixed | rename done; duplication as #71 |
| 113 | ProxyConfigTest.java:34 | Major | owner: every ProxyConfig line pinned | Fixed 03d1091 | Fixed | ProxyConfigTest.java:88-135 |
