# PR comment check: trade-imports-address-book #42 @ f6508f1
Counts: Fixed 64, Partly fixed 12, Not done 1, Declined 10, Out of ticket 12 (of 99 rows)

Note: the clone is shallow at b70cb7c, so `git blame` puts every older line on that commit. Out-of-ticket checks used `git diff origin/main...HEAD` and `git show origin/main:<path>` instead.

## Author claims that do not hold
- #26 (claimed fixed, 31b6e05): the resource kind is still named `resource` in the parameter, field, accessor and `tenant.message` name. Nothing was renamed.
- #27 (claimed fixed, 31b6e05): the field and accessor are now `pathOrganisationId`, but `organisationMismatch` still takes the same value as `orgId` (NotFoundException.java:87).
- #17 (claimed fixed, 31b6e05): the caller's id is `callerOrganisationId` in `authorise` and `organisationId` in `organisationMismatch` (:88). `notFoundMessage` and its Javadoc "the message to raise" are unchanged.
- #19 and #90 (claimed fixed, 91604d6): only the parse-failure half is done. `connectFailed` still puts the uri and the proxy address in `tenant.message` (ProxyConfig.java:141).
- #20 (claimed fixed): only "expected" moved into the message. `PROXY` still labels both proxyUrl and sa, and "host"/"port" still label proxyHost/proxyPort.
- #36 (claimed fixed, 94bab5b): the Javadoc still ends with advice to callers ("MDC values are strings, so ...", EcsEventEncoder.java:37).
- #43 (claimed fixed, 25130ec): the Javadoc still says "Writes the values a log line decided on, which no mapped field holds".
- #71 and #85 (claimed fixed, b2e4939, 9b00767): `ExternalCallRecorderTest.recordSuccess_logsOneInfoLine...` (:53-62) still checks the one line, its level and its message by hand.
- #53 (claimed fixed, da7aca0): that commit retitled a different test. The two tests the row names (blankProxyUrl, invalidUrl) are unchanged, but they are older than this branch, so this row is Out of ticket.

## Rows still open in this ticket
- #11, .github/scripts/test/support/ecs-line.js:3, Major: serviceVersion 'test' is still written twice (also check-log-directory.js:43). Ledger #3
- #19, configuration/ProxyConfig.java:141, Major: connectFailed uri/proxy belong in url.full (no query) and server.address. Ledger #4
- #20, configuration/ProxyConfig.java:29, Major: PROXY names two values, and host/port are not the code names. Ledger #5
- #26, exceptions/NotFoundException.java:16, Major: the resource kind is still named `resource` everywhere. Ledger #6
- #27, exceptions/NotFoundException.java:87, Major: the parameter `orgId` feeds the field `pathOrganisationId`. Ledger #7
- #17, exceptions/NotFoundException.java:88, Major: the caller's id is `organisationId` here and `callerOrganisationId` in authorise. The `notFoundMessage` line is older than this branch. Ledger #8
- #36, logging/EcsEventEncoder.java:37, Major: the Javadoc still gives callers advice. Ledger #9
- #43, logging/NamedValuesText.java:9, Major: the Javadoc still describes log lines and mapped fields, and "Writes" predicts a side effect. Ledger #10
- #68, logging/EcsEventEncoderTest.java:117, Major: the key-value keys are still literals beside the LogFields MDC keys. Ledger #11
- #71, metrics/ExternalCallRecorderTest.java:53, Major: the success-line test checks the line by hand. Ledger #12
- #85 (owner of #71), #89 (owner of #16, #17, #26, #27) and #90 (owner of #19, #20): Partly fixed through the rows above. No separate ledger item.

## Declined by the author
- #2: the log check's own tests are not run in CI, judged "not worth the cost". Does not hold well: the Log check job already sets up Node, so running them is one more step.
- #7, #10, #86: no shared temp-directory helper, "tests not in CI". Does not hold: the shared-helper house rule does not depend on CI. run-check.test.js still uses writeKeptLineTo and mkdtempSync with no cleanup.
- #35: a dropped field still reaches only logback's status manager. The workspace guide (workspace#406) documents this. That holds as documentation only: CDP output still gets no trace of the dropped field.
- #39, #99: the stand-in keeps only the outer class, because a change would touch six backends. Weak: the ticket already edits all six copies.
- #52, #93: tests keep literal keys so they fail if the written key changes. Sound on its own, but EcsEventEncoderTest now uses LogFields constants (dc345b1), so tests still spell keys two ways, which is what #93 asks to settle.
- #78: the ECS_FILE encoder block is still a copy, because logback ignores a shared encoder block. Partly holds: the author names an alternative (defaults in EcsEventEncoder.start()) and did not take it.

## Out of ticket
- #15: ExpiryIndexes class Javadoc, unchanged from origin/main (diff touches only the log line). Author: EUDPA-909.
- #23: CombinedTrustManager Javadoc, unchanged from origin/main. Author: EUDPA-909.
- #24, #98: TrustStoreConfiguration class Javadoc, unchanged from origin/main. Author: EUDPA-909.
- #47: the early return in TransporterService.delete is the same on origin/main (main's AddressService already logged "already deleted"). Author: EUDPA-909.
- #49: TRANSPORTER_NOT_FOUND Javadoc, shown as unchanged context in the diff. Author: EUDPA-909.
- #53: ProxyConfigTest blankProxyUrl/invalidUrl are origin/main:38/61, unchanged. The author wrongly claims it fixed.
- #60: IdentityHeaderFilterTest.addsOnlyOrganisationIdToTheLoggingContext_noPiiFieldValues is not in the diff. Author: EUDPA-909.
- #62: AddressScopingIT.linesLoggedBy is unchanged context in the diff. Author: older, no follow-up.
- #64: the ExternalCallRecorderIT failing-find set-up is in both tests on origin/main. Only a title changed. Author: EUDPA-909.
- #80: IdentityHeaderFilter's class name is on origin/main. Author: EUDPA-909.
- #81: MongoCommandMetrics is on origin/main. Author: EUDPA-835.

## Non-EUDPA-808 commits on the branch
- d603b36 "Merge remote-tracking branch 'origin/main' into chore/EUDPA-808-...": a merge of main. It brings main's content, not logging work for this ticket. Every other commit (95) has EUDPA-808 in its subject.

## Other observation (not a PR comment row)
- After #41, `LogFields.withReference` (LogFields.java:29) has no production caller, only LogFieldsTest. This conflicts with "Build only what this change makes reachable", unless the twins keep it for parity.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | .github/scripts/package-lock.json:2 | Major | lockfile names this package | fixed ab64ee2 | Fixed | lock :2,:8 name address-book-log-check |
| 2 | .github/scripts/package.json:13 | Major | run script tests in CI | not changed (cost) | Declined | sonarcloud.yml runs only `run check` |
| 3 | src/check-log-directory.js:20 | Minor | @returns names every exit 1 | fixed 2ab2a13 | Fixed | @returns lists missing dir, no lines, problem |
| 4 | src/check-logs.js:27 | Major | rename messageOf | fixed b08ffda | Fixed | lineLabelOf |
| 5 | src/check-logs.js:61 | Major | JSDoc says only `{` lines | fixed 6f29cf8 | Fixed | JSDoc on checkLogs |
| 6 | src/run-check.js:6 | Major | default dir repo-relative, tested | fixed 4df2e04 | Fixed | repoRoot resolve; 2 cwd tests |
| 7 | test/check-log-directory.test.js:14 | Major | one temp-dir helper | not changed | Declined | directoryHolding + writeKeptLineTo |
| 8 | test/check-logs.test.js:79 | Major | exact problems array | fixed 28ed183 | Fixed | deepEqual 'dropped temp_log' |
| 9 | test/run-check.test.js:43 | Major | failing dir: exit 1, stderr | fixed 5fc2d27 | Fixed | test asserts status 1, stdout '', stderr |
| 10 | test/run-check.test.js:20 | Major | shared helper with cleanup | not changed | Declined | mkdtempSync, no rmSync |
| 11 | test/support/ecs-line.js:3 | Major | one owner of service identity | partly baf108d | Partly fixed | name shared; 'test' twice. Ledger #3 |
| 12 | .github/workflows/sonarcloud.yml:51 | Major | log check in own named job | fixed 6ecedf0 | Fixed | job `log-check`, name "Log check" |
| 13 | .gitignore:178 | Major | no dead fixtures rule | fixed 95d121c | Fixed | only node_modules rule added |
| 14 | ExpiryIndexes.java:58 | Major | test TTL index line | fixed 756fec9 | Fixed | ExpiryIndexesTest:130-150 |
| 15 | ExpiryIndexes.java:19 | Major | drop Javadoc rationale | EUDPA-909 | Out of ticket | Javadoc not in diff |
| 16 | OrganisationScope.java:29 | Major | same param order | fixed 31b6e05 | Fixed | resource, resourceId, path, caller, detail |
| 17 | OrganisationScope.java:17 | Major | detail name, one org-id name | fixed 31b6e05 | Partly fixed | callerOrganisationId vs organisationId. Ledger #8 |
| 18 | MetricsConfig.java:40 | Major | test 3 MetricsConfig lines | fixed 72c9353 | Fixed | MetricsConfigTest:126-182 |
| 19 | ProxyConfig.java:74 | Major | error.type, url.full, server.address | fixed 91604d6 | Partly fixed | connectFailed still tenant.message. Ledger #4 |
| 20 | ProxyConfig.java:27 | Major | names = code names | fixed | Partly fixed | PROXY two values; host/port. Ledger #5 |
| 21 | CertificateLoader.java:51 | Major | test subject line | fixed 85cac48 | Fixed | CertificateLoaderTest:93 |
| 22 | TrustStoreConfiguration.java:87 | Major | one alias home | fixed 4b02b9b | Fixed | certificateAlias local |
| 23 | TrustStoreConfiguration.java:108 | Major | no private Javadoc | EUDPA-909 | Out of ticket | not in diff |
| 24 | TrustStoreConfiguration.java:24 | Major | Javadoc no MongoConfig | EUDPA-909 | Out of ticket | not in diff |
| 25 | GlobalExceptionHandler.java:137 | Major | mismatch event.reason | fixed 31b6e05 | Fixed | ex.logRefusal adds event.reason |
| 26 | NotFoundException.java:15 | Major | name says resource kind | fixed 31b6e05 | Not done | still `resource`. Ledger #6 |
| 27 | NotFoundException.java:16 | Major | one path-org-id name | fixed 31b6e05 | Partly fixed | param orgId :87. Ledger #7 |
| 28 | NotFoundException.java:43 | Major | kind on every not-found | fixed 31b6e05 | Fixed | "address"/"transporter" passed |
| 29 | NotFoundException.java:8 | Minor | Javadoc own contract | fixed 31b6e05 | Fixed | no log-line sentence |
| 30 | IdentityHeaderFilter.java:151 | Major | one mismatch log owner | fixed 31b6e05 | Fixed | filter :152 calls logRefusal |
| 31 | IdentityHeaderFilter.java:135 | Major | one refusal verb, one name | fixed eb04bae | Fixed | refuse*; local pathOrgId :91 predates |
| 32 | RequestTracingFilter.java:42 | Major | test MDC keys + clear | covered 0cd8f9f | Fixed | EcsLoggingIT:42-44,77-80; MDC.clear predates |
| 33 | RequestTracingFilter.java:26 | Major | name trace header field | fixed e5ad08d | Fixed | traceIdHeaderName |
| 34 | EcsEventEncoder.java:44 | Major | no ThreadLocal | fixed c9421af | Fixed | view.original() |
| 35 | EcsEventEncoder.java:133 | Major | dropped field reaches output | not changed (guide) | Declined | addWarn only |
| 36 | EcsEventEncoder.java:22 | Major | Javadoc true, contract only | fixed 94bab5b | Partly fixed | :37 caller advice. Ledger #9 |
| 37 | EventWithoutNestedContext.java:12 | Major | name says what it hides | fixed aaf72bf | Fixed | EventWithOnlyFlatFields |
| 38 | EventWithoutNestedContext.java:12 | Major | one channel for original | fixed c9421af | Fixed | record only |
| 39 | ExceptionWithoutInput.java:22 | Major | keep cause chain stand-ins | not changed | Declined | cause null in ctor |
| 40 | ExceptionWithoutInput.java:10 | Major | no class constant | fixed a8c6d75 | Fixed | literal in ctor |
| 41 | LogFields.java:26 | Major | guide and code agree on ids | fixed 797d7a5 | Fixed | ids in tenant.message |
| 42 | LogFields.java:31 | Minor | Javadoc own contract | fixed e68154f | Fixed | no CDP claim |
| 43 | NamedValuesText.java:8 | Major | Javadoc own contract | fixed 25130ec | Partly fixed | still "Writes ... log line". Ledger #10 |
| 44 | EmfMeterRegistry.java:119 | Major | test publish-failure line | fixed 044469c | Fixed | EmfMeterRegistryTest:185-190 |
| 45 | ExternalCallRecorder.java:73 | Major | error.* not throwable; doc | fixed c3c920e | Fixed | logCall; spring-boot.md:902 |
| 46 | MongoAvailability.java:62 | Major | connected/failed servers | fixed ea98168 | Fixed | :65-68 |
| 47 | TransporterService.java:192 | Major | log already-deleted | EUDPA-909 | Out of ticket | early return on main |
| 48 | TransporterService.java:127 | Major | test transporter lines | fixed 96335c0 | Fixed | TransporterServiceTest:154-188 |
| 49 | TransporterService.java:27 | Major | drop constant Javadoc | EUDPA-909 | Out of ticket | not in diff |
| 50 | OrganisationScopeTest.java:23 | Major | title no handler | fixed eb04bae | Fixed | title :23 |
| 51 | AddressServiceTest.java:102 | Major | titles match asserts | fixed 0a58d66 | Fixed | logsTheAddressId titles |
| 52 | ProxyConfigTest.java:86 | Major | no literal key | not changed | Declined | literal kept |
| 53 | ProxyConfigTest.java:38 | Major | titles = asserts | fixed da7aca0 | Out of ticket | tests origin/main:38,61 unchanged |
| 54 | GlobalExceptionHandlerTest.java:159 | Major | 4 handler log tests | covered 6eff136 | Fixed | :209,:335,:353,:372 |
| 55 | GlobalExceptionHandlerTest.java:203 | Major | use CapturedLogs helpers | fixed b2e4939 | Fixed | assertOneLine* throughout |
| 56 | GlobalExceptionHandlerTest.java:216 | Major | no redundant absence check | fixed 78266f9 | Fixed | :193-206 |
| 57 | HealthCheckFilterTest.java:22 | Major | real route | fixed 716bc43 | Fixed | /info (exposed, base-path /) |
| 58 | IdentityHeaderFilterTest.java:243 | Major | one capture helper | fixed eb04bae | Fixed | new tests use helper; old copy predates |
| 59 | IdentityHeaderFilterTest.java:256 | Major | one refusal assertion | fixed | Fixed | assertOneLineWithFields |
| 60 | IdentityHeaderFilterTest.java:321 | Major | test can fail | EUDPA-909 | Out of ticket | not in diff |
| 61 | AddressScopingIT.java:74 | Major | use helpers | fixed | Fixed | assertOneLineWithFields* |
| 62 | AddressScopingIT.java:109 | Major | no local wrapper | older | Out of ticket | linesLoggedBy unchanged |
| 63 | EcsLoggingIT.java:21 | Major | own request line by message | fixed 0cd8f9f | Fixed | firstJsonLineWithMessage("Response sent") |
| 64 | ExternalCallRecorderIT.java:41 | Major | one failing-find set-up | EUDPA-909 | Out of ticket | both on main |
| 65 | EcsEventEncoderTest.java:29 | Major | singular name | fixed 84f74f6 | Fixed | startEncoder |
| 66 | EcsEventEncoderTest.java:140 | Major | one behaviour per test | fixed 4e72aa8 | Fixed | :149 log level flat |
| 67 | EcsEventEncoderTest.java:184 | Major | collision warnings tested | fixed ba08498 | Fixed | :255-280 |
| 68 | EcsEventEncoderTest.java:104 | Major | keys spelled one way | partly dc345b1 | Partly fixed | :117,:119 literals. Ledger #11 |
| 69 | EventWithoutNestedContextTest.java:42 | Major | titles = asserts | fixed 3235374 | Fixed | :39,:45 |
| 70 | ExceptionWithoutInputTest.java:12 | Major | title = asserts | fixed a0ab11d | Fixed | :12 |
| 71 | ExternalCallRecorderTest.java:51 | Major | use shared helper | fixed 9b00767 | Partly fixed | :53-62 hand-rolled. Ledger #12 |
| 72 | MongoAvailabilityTest.java:110 | Major | assertOneLine | fixed | Fixed | assertOneLine* only |
| 73 | CapturedConsole.java:33 | Major | ITs use jsonLines | fixed 0d96305 | Fixed | ExternalCallRecorderIT; EmfMeterRegistryIT not in diff |
| 74 | CapturedLogs.java:48 | Major | only called helpers | covered | Fixed | Level overload used x2 |
| 75 | CapturedLogs.java:59 | Major | one home for one-line check | fixed | Fixed | Mongo tests use it |
| 76 | application-integration-test.yml:51 | Major | true comments | fixed 7a31cd1 | Fixed | no comments left |
| 77 | application-integration-test.yml:40 | Minor | no label comments | fixed 7a31cd1 | Fixed | no comments left |
| 78 | logback-ecs-file-appender.xml:7 | Major | one encoder settings home | not changed | Declined | block copied |
| 79 | logback-test.xml:5 | Major | file name per JVM | fixed 44b4b84 | Fixed | pom :187/:205 set unit/integration |
| 80 | IdentityHeaderFilter.java:41 | Major | one filter name across repos | EUDPA-909 | Out of ticket | class on main |
| 81 | MongoCommandMetrics.java:18 | Major | one recorder name | EUDPA-835 | Out of ticket | class on main |
| 82 | README.md:380 | Major | README names every field | fixed 3463f08 | Fixed | README:380 |
| 83 | MetricsConfig.java:40 | Major | EMF lines tested | fixed 72c9353 | Fixed | as #18 |
| 84 | TransporterService.java:127 | Major | transporter lines tested | fixed 96335c0 | Fixed | as #48 |
| 85 | CapturedLogs.java:59 | Major | one captured-line owner | fixed | Partly fixed | via #71 |
| 86 | check-log-directory.test.js:14 | Major | one temp-dir owner | not changed | Declined | as #7/#10 |
| 87 | EcsEventEncoder.java:44 | Major | one original-event channel | fixed c9421af | Fixed | as #34 |
| 88 | NotFoundException.java:77 | Major | one mismatch line owner | fixed 31b6e05 | Fixed | logRefusal |
| 89 | NotFoundException.java:64 | Major | one name/order of facts | fixed 31b6e05 | Partly fixed | via #17/#26/#27 |
| 90 | ProxyConfig.java:74 | Major | one ProxyConfig field rule | fixed | Partly fixed | via #19/#20 |
| 91 | MetricsConfigTest.java:1 | Major | one test owner | fixed 72c9353 | Fixed | as #18 |
| 92 | TransporterServiceTest.java:1 | Major | one test owner | fixed 96335c0 | Fixed | as #48 |
| 93 | LogFields.java:13 | Major | one key-naming rule | not changed | Declined | literals and constants both |
| 94 | CapturedLogs.java:48 | Major | no local loggedBy wrappers | fixed eb04bae | Fixed | ticket helper calls loggedBy; old copies predate |
| 95 | check-log-directory.js:20 | Minor | @returns twin | fixed 2ab2a13 | Fixed | as #3 |
| 96 | run-check.js:6 | Major | repo-relative twin | fixed 4df2e04 | Fixed | as #6 |
| 97 | LogFields.java:31 | Minor | Javadoc twin | fixed e68154f | Fixed | as #42 |
| 98 | TrustStoreConfiguration.java:24 | Major | Javadoc twin | EUDPA-909 | Out of ticket | as #24 |
| 99 | ExceptionWithoutInput.java:22 | Major | cause chain twin | not changed | Declined | as #39 |
