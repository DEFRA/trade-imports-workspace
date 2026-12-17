# PR comment check: trade-imports-plants-backend #34 @ ad245a3
Counts: Fixed 68, Partly fixed 7, Not done 5, Declined 8, Out of ticket 3 (of 91 rows)

Critical rows: #82 Fixed (the cross-organisation refusal now logs "Trader notification access denied" with event.reference, event.reason and tenant.id from the MDC, the same as animals, and NotificationServiceTest:735-764 and NotificationIT:310-311 pin it). #88 Fixed (RequestTracingFilter and LogFields are identical to animals, "Response sent" carries http.response.status_code nested, and EcsLoggingIT:92-103 pins it). #20, which was merged into #82, is only Partly fixed: see below.

## Author claims that do not hold
- #2 "fixed in 15a4638": 3ead789 put the old @param wording back. check-log-directory.js:32 again says "the directory the tests wrote their log lines to".
- #63/#65/#83 "the log checks this ticket added assert the level and every field … checks already on main are left": LoggedLine and loggedLinesOf were added by this branch and are not on origin/main. NotificationServiceTest (502 on) and NotificationExpiryStampingLogTest still assert through LoggedLine, which drops the level and every other key.
- #29 "states what is written nested and flat, once": the caller guidance "MDC values are strings, so…" (36-37) is still there, and so is "Nothing is written both flat and nested" (24).
- #35 "says it returns the text": the class Javadoc still says "Writes the values a log line decided on, which no mapped field holds".
- #36 "logs the meter name, not its id": that is done, but the class Javadoc (38) still says the meter is "logged with its name and tags". It was true on main, where getId() carried the tags.
- #39 "locals renamed": environmentLabel is done. environmentOnly, which holds the text, is not renamed.
- #46/#60 "built through AdminRequests": only delete-all goes through the helper. The delete-by-reference request is still copied in two places, and the 401 test and the log test for the unconfigured filter are still two tests.
- #49 "older than this ticket": this branch rewrote the file. It merged three tests into one parameterised test that verifies execute(request, body) again.
- #28 is listed as "decided against", but the code does what the Must asks: EcsEventEncoder:105 warns, the Javadoc (30-34) says so, and EcsEventEncoderTest:196 tests it. Classified Fixed.

## Rows still open in this ticket
- #2, .github/scripts/src/check-log-directory.js:32, Minor: the @param describes the tests again (it regressed in 3ead789). Ledger 10
- #20, exceptions/GlobalExceptionHandler.java:157, Critical: a reference that exists nowhere (NotificationService:156, :414) is logged only as "Resource not found", with the reference in error.message and not in event.reference. The cross-organisation case is fixed. Animals has the same gap. Ledger 11
- #29, logging/EcsEventEncoder.java:24, Major: the Javadoc still has caller guidance and the "nothing flat and nested" claim. Ledger 12
- #35, logging/NamedValuesText.java:9, Minor: the class Javadoc still says "Writes … a log line". Ledger 13
- #36, metrics/EmfMeterRegistry.java:38, Major: the Javadoc says "name and tags", but the line logs the name only. Ledger 14
- #39, notification/NotificationExpiryStampingLog.java:30, Major: environmentOnly is not renamed. Ledger 15
- #46, filter/AdminSecretFilterUnconfiguredTest.java:38, Major: the 401 and the refusal log are still two tests that send the same request. Ledger 16
- #49, interceptor/TraceIdPropagationInterceptorTest.java:89, Major: the "withCorrectArguments" test duplicates the others, in lines this branch rewrote. Ledger 17
- #60, notification/AdminNotificationControllerTest.java:88, Major: the delete-by-reference request is still written out at :88 and :103. Ledger 18
- #83 (with #63 and #65), testsupport/CapturedLogs.java:104, Major: LoggedLine drops the level and the other keys, and two test files still use it. Ledger 19

## Declined by the author
- #1, #11, #80: CI does not run the .github/scripts unit tests ("costs more than it saves"). Weak: those tests are the only guard against the AC 6 check failing open.
- #5, #8, #81: no shared temp-dir helper, because "CI does not run those tests". Does not hold against the house rule on shared set-up: run-check.test.js still calls mkdtempSync inline 4 times, with no clean-up.
- #4: run-check keeps its simple argument parsing, because CI passes no arguments. Holds for CI, but `--logs=<dir>` still falls back to the default directory without a word.
- #32: the stand-in drops the cause chain "to keep input out". Does not hold: the row asked for class names only, and class names carry no input.

## Out of ticket
- #19 (EUDPA-909): the TrustStoreConfiguration comments are unchanged. The branch hunks touch only the log lines at 64-75 and 104-112.
- #37 (EUDPA-909): the silent 400 for an empty reference list in AdminNotificationController.delete is identical on origin/main. The branch changed only the lines after it.
- #44 (EUDPA-909): the `...shouldHandleNullTraceId` titles and their `if (properties != null)` guards are identical on origin/main. The branch deleted only Given/When/Then comments in those tests.

## Non-EUDPA-808 commits on the branch
- 7b01c6b Merge remote-tracking branch 'origin/main': a merge from main, not logging work. (bc2a53e and bcf0626 are inc-002, so they are this ticket's.)

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .github/scripts/package.json:13 | Major | CI runs scripts tests | declined | Declined | sonarcloud.yml:77 runs only `check` |
| 2 | check-log-directory.js:18 | Minor | @param without callers | fixed 15a4638 | Not done | :32 old text restored by 3ead789 |
| 3 | check-logs.js:27 | Major | rename messageOf | fixed | Fixed | lineLabelOf :34, always a string |
| 4 | run-check.js:7 | Minor | refuse unknown args | declined | Declined | `--logs=x` still falls back |
| 5 | check-log-directory.test.js:14 | Major | shared temp-dir helper | declined | Declined | local helper; run-check.test.js has inline copies |
| 6 | check-logs.test.js:67 | Major | honest title | fixed | Fixed | :67 "neither check nor count" |
| 7 | check-logs.test.js:76 | Major | exact problems | fixed | Fixed | deepEqual :80, :86 |
| 8 | run-check.test.js:19 | Major | shared temp-dir helper | declined | Declined | mkdtempSync :44, :54, :71, :85 |
| 9 | run-check.test.js:27 | Major | test failing CLI | fixed | Fixed | :53-68 stderr, exit 1, empty stdout |
| 10 | test/support/ecs-line.js:1 | Major | one service-name owner | fixed | Fixed | SERVICE_NAME read from package.json |
| 11 | sonarcloud.yml:56 | Major | CI runs scripts tests | declined | Declined | as #1 |
| 12 | .gitignore:179 | Major | drop fixtures negation | fixed | Fixed | only node_modules rule left |
| 13 | docs/architecture.md:77 | Major | no false field list | fixed | Fixed | :81-84 points to the guide |
| 14 | ProxyConfig.java:60 | Major | class in error.type, no raw URL | fixed | Fixed | stand-in cause :66, redacted proxy and parse reason |
| 15 | ProxyConfig.java:41 | Major | format in message | fixed | Fixed | :44, same as animals |
| 16 | CertificateLoader.java:21 | Major | true Javadoc | fixed | Fixed | :14-18 states null and the IAE |
| 17 | CertificateLoader.java:5 | Minor | unused imports | fixed | Fixed | no slf4j imports |
| 18 | TrustStoreConfiguration.java:65 | Major | real cert count | fixed | Fixed | :67-69, same as animals |
| 19 | TrustStoreConfiguration.java:19 | Major | comment rules | EUDPA-909 | Out of ticket | comment lines not in the branch diff |
| 20 | GlobalExceptionHandler.java:147 | Critical | refusal/not-found ids in fields | fixed | Partly fixed | cross-org done; plain 404 has the ref only in error.message |
| 21 | HealthCheckFilter.java:9 | Major | rename and move | fixed | Fixed | logging/HealthCheckLogFilter |
| 22 | RequestTracingFilter.java:36 | Critical | status code like animals | fixed | Fixed | :49-53 identical to animals |
| 23 | RequestTracingFilter.java:23 | Major | one trace-header owner | fixed | Fixed | TRACE_ID_HEADER_PROPERTY used by all |
| 24 | TraderOrganisationHeaderFilter.java:37 | Major | LogFields.TENANT_ID | fixed | Fixed | :62, :65 |
| 25 | TraderOrganisationHeaderFilter.java:25 | Major | contract-only Javadoc | fixed | Fixed | :25-29 |
| 26 | TraceIdPropagationInterceptor.java:17 | Major | one name | fixed | Fixed | traceIdHeaderName |
| 27 | EcsEventEncoder.java:45 | Major | no ThreadLocal | fixed | Fixed | view carries the MDC :61-68 |
| 28 | EcsEventEncoder.java:75 | Major | warn on dropped error.* | declined | Fixed | :105 warns, Javadoc :30-34, test :196 |
| 29 | EcsEventEncoder.java:24 | Major | Javadoc contract only | fixed | Partly fixed | :24 claim and :36-37 caller advice remain |
| 30 | EventWithoutNestedContext.java:12 | Major | rename | fixed | Fixed | EventWithOnlyFlatFields |
| 31 | ExceptionWithoutInput.java:10 | Major | inline prefix | fixed | Fixed | literal in the constructor :13 |
| 32 | ExceptionWithoutInput.java:22 | Major | keep cause class names | declined | Declined | chain dropped; class names carry no input |
| 33 | LogFields.java:8 | Major | HTTP_RESPONSE_STATUS_CODE | fixed | Fixed | :23, same order as animals |
| 34 | LogFields.java:29 | Minor | contract-only Javadoc | fixed | Fixed | :39 |
| 35 | NamedValuesText.java:8 | Minor | contract-only Javadoc | fixed | Partly fixed | :9 still "Writes … a log line" |
| 36 | EmfMeterRegistry.java:123 | Major | name and tags explicit | fixed | Partly fixed | logs the name only; Javadoc :38 says "and tags" |
| 37 | AdminNotificationController.java:63 | Major | log the 400 refusal | EUDPA-909 | Out of ticket | branch left the 400 branch alone |
| 38 | NotificationController.java:97 | Major | one logRequest | fixed | Fixed | copy() uses logRequest :96 |
| 39 | NotificationExpiryStampingLog.java:28 | Major | honest local names | fixed | Partly fixed | environmentOnly not renamed :30 |
| 40 | NotificationService.java:411 | Major | event.reason | fixed | Fixed | :419 |
| 41 | NotificationService.java:411 | Major | test the refusal | fixed | Fixed | NST:735-764; NotificationIT:310-311 tenant.id |
| 42 | ProxyConfigTest.java:28 | Major | assert level/message | fixed | Fixed | :41, :56 |
| 43 | GlobalExceptionHandlerTest.java:304 | Major | fields, not text | fixed | Fixed | handler id-free; fields asserted in NST |
| 44 | GlobalExceptionHandlerTest.java:74 | Major | NullTraceId titles | EUDPA-909 | Out of ticket | titles and guards same as main |
| 45 | GlobalExceptionHandlerTest.java:140 | Major | drop dead lines | fixed | Fixed | 075eae9; no MDC.put in the Forbidden log test |
| 46 | AdminSecretFilterUnconfiguredTest.java:50 | Major | one 401+log test | fixed | Partly fixed | still two tests :38, :46 |
| 47 | EcsLoggingIT.java:50 | Major | drop history checks | fixed | Fixed | no url.full or organisationId |
| 48 | EcsLoggingIT.java:20 | Major | local literal | fixed | Fixed | notificationsPath local :28 |
| 49 | TraceIdPropagationInterceptorTest.java:89 | Major | drop the dup test | EUDPA-909 | Not done | branch rewrote the file; dup at :89 and :83 |
| 50 | EcsEventEncoderTest.java:29 | Major | startEncoder | fixed | Fixed | :35 |
| 51 | EcsEventEncoderTest.java:191 | Major | assert warnings | fixed | Fixed | :255, :277 |
| 52 | EcsEventEncoderTest.java:133 | Major | log.level own test | fixed | Fixed | :149 |
| 53 | EcsEventEncoderTest.java:7 | Minor | sort imports | fixed | Fixed | :3-25 |
| 54 | EventWithoutNestedContextTest.java:42 | Major | honest titles | fixed | Fixed | :39, :45 |
| 55 | EventWithoutNestedContextTest.java:74 | Major | one event builder | fixed | Fixed | helper :81 |
| 56 | ExceptionWithoutInputTest.java:12 | Major | honest title | fixed | Fixed | :12 |
| 57 | EmfMeterRegistryTest.java:223 | Major | use CapturedLogs | fixed | Fixed | assertOneLineWithFieldsAndCause :224 |
| 58 | EmfMeterRegistryTest.java:228 | Major | exact fields and cause | fixed | Fixed | :224-230 |
| 59 | ExternalCallRecorderTest.java:77 | Major | exact key set | fixed | Fixed | :74-78, :90-98 |
| 60 | AdminNotificationControllerTest.java:100 | Major | request helpers | fixed | Partly fixed | delete-by-ref copied :88, :103 |
| 61 | NotificationControllerTest.java:303 | Major | test the dashboard line | fixed | Fixed | :364 |
| 62 | NotificationControllerTest.java:317 | Major | one replace body | fixed | Fixed | REPLACE_BODY :62, replaceRequest :368 |
| 63 | NotificationExpiryStampingLogTest.java:16 | Major | level and all keys | fixed | Not done | still LoggedLine :16-38 |
| 64 | NotificationExpiryStampingLogTest.java:16 | Major | same helper as animals | fixed in animals | Fixed | animals test uses LoggedLine |
| 65 | NotificationServiceTest.java:497 | Major | full key map | fixed | Not done | linesLoggedDuring :502 uses LoggedLine |
| 66 | NotificationServiceTest.java:720 | Major | test refusal and copy | fixed | Fixed | :745-778 |
| 67 | CapturedLogs.java:68 | Major | move the refusal assert | fixed | Fixed | filter/AdminSecretFilterRefusal |
| 68 | application-integration-test.yml:51 | Major | true comments | fixed | Fixed | no comments; web at INFO |
| 69 | RequestTracingFilter.java:23 | Major | one name | fixed | Fixed | as #23 |
| 70 | CertificateLoader.java:59 | Major | one message | fixed | Fixed | :54, same as animals |
| 71 | LogFields.java:8 | Major | twin constants | fixed | Fixed | identical to animals |
| 72 | docs/architecture.md:77 | Major | full field list | fixed | Fixed | list removed (#79) |
| 73 | NotificationController.java:34 | Major | Javadoc in step | fixed | Fixed | :32 one line |
| 74 | RequestTracingFilter.java:36 | Major | twins agree | fixed | Fixed | as #22 |
| 75 | NotificationController.java:215 | Major | user.id in both | fixed | Fixed | :219-224, same as animals |
| 76 | RequestTracingFilter.java:23 | Major | one owner | fixed | Fixed | as #23 |
| 77 | RequestTracingFilter.java:36 | Critical | one request/response decision | fixed | Fixed | as #88 |
| 78 | NotificationController.java:215 | Major | one logRequest | fixed | Fixed | as #38/#75 |
| 79 | docs/architecture.md:77 | Major | mapping in one home | fixed | Fixed | :84 |
| 80 | sonarcloud.yml:56 | Major | CI runs tests | declined | Declined | as #1 |
| 81 | check-log-directory.test.js:14 | Major | shared helper | declined | Declined | as #5 |
| 82 | NotificationService.java:411 | Critical | refusal in fields, tested | fixed 79d6dfe | Fixed | :418-420, :152, :412; same as animals :528 |
| 83 | CapturedLogs.java | Major | level and full map | fixed | Not done | LoggedLine :104 added by the branch |
| 84 | CertificateLoader.java:59 | Major | one message, tested | fixed | Fixed | CertificateLoaderTest :90, :103 |
| 85 | CertificateLoader.java:21 | Major | true Javadoc | fixed | Fixed | as #16 |
| 86 | CertificateLoader.java:5 | Minor | imports | fixed | Fixed | as #17 |
| 87 | RequestTracingFilter.java:23 | Major | traceIdHeaderName | fixed | Fixed | both classes |
| 88 | RequestTracingFilter.java:36 | Critical | status code in every service | fixed | Fixed | same as animals; EcsLoggingIT:92-103 |
| 89 | NotificationController.java:215 | Major | user.id in both | fixed | Fixed | as #75 |
| 90 | HealthCheckFilter.java:9 | Major | log filter name and place | fixed | Fixed | as #21 |
| 91 | application-integration-test.yml:51 | Major | true comments | fixed | Fixed | as #68 |
