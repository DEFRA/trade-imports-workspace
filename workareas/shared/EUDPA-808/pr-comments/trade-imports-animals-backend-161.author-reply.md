Thanks for the review. Every item is answered below by its number in your table. Where an item joins others (130 to 184), the reply covers them all.

Where the same code is in the other Java services (plants, ins, reference-data, address-book, dynamics-gateway), most fixes went to each of them on its EUDPA-808 branch too. The commits below are this repo's unless another repo is named.

**Log check scripts (`.github/scripts`)**

Fixed:

- 3, 144: the helper's name covers the raw-line fallback, and it never prints "undefined". 1c17aca1, 7720aa7d
- 4, 145: the `checkLogs` doc says only lines starting with `{` are checked and counted. 4ef5191e
- 5, 150: `flag` renamed for the index it holds. 5e2f5435
- 8, 146: the invalid-input tests assert the exact problem. 9c516170
- 9, 149: a test runs `run-check` against a failing directory. e3426d24
- 12, 141: the `.gitignore` rule for fixtures that do not exist is gone. dfc689ae

Not changed:

- 1, 11, 136, 148: CI runs the log check, not the check's own tests. They run by hand with `npm --prefix .github/scripts test`. We decided a CI step for them costs more than it gives.
- 6, 10, 135, 142: no shared temp-directory helper. It would only tidy set-up in those same tests, which CI does not run. So `run-check.test.js` still leaves its `run-check-*` temp directories behind when someone runs the tests by hand.
- 7, 143: we could not make the test fail. With `.sort()` removed, `readdir` still returned name order on every filesystem we tried (macOS, and a Linux container's `/tmp`). The sort and the test stay.
- 122, 147: the service name stays in `logback-test.xml`. It is repeated only in test and CI files, and a missed rename fails the log check at once. Reading it from the pom costs more than it saves.

Follow-up ticket:

- 2: Dependabot cover for the `/.github/scripts` npm package, in all six Java services: EUDPA-911

**Encoder and logging helpers**

Fixed:

- 32: `event.dataset` is written nested, not flat. c10c89dc
- 34: an `error.*` pair on a line with a throwable is left off with a status warning naming the key, as the encoder's Javadoc and `docs/best-practices/logging.md` say. 87a7180a
- 33, 151: no `ThreadLocal`. `addCustomFields` reads everything from the view it is given. 68d3f4d4
- 35, 153: the encoder's class Javadoc states the contract once. 4f021190
- 36: `addCustomFields` split into its steps. eab03b06
- 37, 171: `EventWithoutNestedContext` renamed to `EventWithOnlyFlatFields`. 4c3341d5
- 38: `error.type` is the original exception's class, once. 3bc39692
- 39, 174: `MESSAGE_PREFIX` moved into the `ExceptionWithoutInput` constructor. a36e2ced
- 41, 157: `withTenantMessage` Javadoc describes its own code. ee9f7cc4
- 42: tests for the null branches. a387e091
- 43, 176: the Javadoc says `NamedValuesText.of` returns the text. 15b5b6d8
- 31, 40, 124, 130, 158: `tenant.id` is declared once, in `LogFields`. 7644991b
- 89, 154: `startEncoders` renamed. 80a296e8
- 90, 155: the collision tests assert the status warning too. bc1a69aa
- 91, 172: titles match what the tests assert. 10ca3235
- 92, 173: the event set-up is written once. 742756a6
- 93, 175: the title matches the stand-in's message. cc3eea93
- 123: the design notes say why `EcsEventEncoderTest`'s lines stay out of `unit.log`. 42ff9010

Not changed:

- 152: the encoder still reports an unmapped key, a key collision or a caller's `event.dataset` only to Logback's status manager. The CI log check sees only written lines, so it cannot catch these. Instead, the workspace's `docs/best-practices/logging.md` now has "What the Java check cannot see", naming each case.
- 62, 63, 140, 156: Logback cannot share one encoder between appenders. An `<encoder>` included in an appender is ignored ("No encoder set"). The copy is three lines, and both read the same `service.name` and `service.version`.
- 125: already met. The constants are now in the same order as in plants.

**Configuration, metrics and Mongo**

Fixed:

- 18, 161: the STS line no longer logs `issuedAt`. 9f9fb0d4
- 69: a test covers the STS line. 20e290c9
- 19: the commit-retry warn and error lines are asserted. cf183e5e
- 20: the per-attempt warn carries its cause. 135b0e60
- 21, 166: the proxy parse failure carries its cause, and `tenant.message` holds only the redacted proxy. 9e3e21c9
- 22, 167: the fixed message says the expected format. `tenant.message` holds only the redacted proxy. 4db8a0ba
- 71, 168: `ProxyConfigTest` titles say what the tests prove. 7c3d3f54
- 23: a test pins the "Successfully loaded certificate" line and its subject. bb5fdb39
- 25, 169: the SSL context line logs how many custom certificates it loaded, 0 or 1. ce5c0b3f
- 44, 162: the "Could not publish meter" line names the meter, not its debug text. e72ba594
- 45, 127, 131, 163: a test pins that line's message, fields and cause. cfa98590
- 70: `MetricsConfigTest` asserts each line whole. 576c8fc3
- 72: `TransientTransactionRetryInterceptorTest` asserts exact lines. 1cc45b5c

**Exception handling**

Fixed:

- 28, 164: the handlers whose exception message Spring builds from the caller's input (validation and type mismatch) log without that input. The catch-all handler is unchanged. 134aa84a
- 29, 165: the problem-type URI this change moved to class scope, `TYPE_STALE_CONCURRENCY_TOKEN`, is back in its one handler. bdf97fb7. The other single-use URIs are older than this ticket (see the last section).
- 74: the untrue helper Javadoc is removed. 6e0771dd
- 75: the set-up and check that proved nothing are gone. f5361e10

Not changed:

- 126: the "Trader notification access denied" line before the forbidden line already has `event.reference` and `event.reason`. The not-found line's `url.path` already holds the id. The exception text is also the response's detail, so it stays.

**External calls**

Fixed:

- 46, 184: a failed call's line has `error.type` and `error.message` and no stack trace. The handler that catches the exception logs the one stack trace. 72f2fbdf, 954b2c37
- 47: the messages are "External call succeeded" and "External call failed". 9cbf0e04
- 94: the "call never began" test asserts the outcome and cause. 7102a815
- 97: the throwable check is written once. 5756f937
- 95, 98, 139: a failure line's fields are asserted exactly. 72f2fbdf, b71dbe1f

**Accompanying documents**

Fixed:

- 13: an upload's log context has one owner. 4124e1aa
- 14: the scan-result line logs `documentExisted` with its boolean value. 8139d680
- 15: the conflict line carries `event.reason`. 40ea9186
- 16: the delete line no longer adds the reference. It logs only what it logged before. c430fba7
- 17: the imports are now in sorted order. e293d699
- 65: the log fields in `DocumentService` are tested. e878f14d
- 66: the test reads the reference from the not-found warning itself. 7c41c189
- 67: the imports are now in sorted order. 6ea79723

**Notifications and outbox**

Fixed:

- 128: plants now logs `user.id` on the same trader request lines. plants-backend 1c37d0b, 49b6d8b, 1f8cd73 (https://github.com/DEFRA/trade-imports-plants-backend/pull/34)
- 129: the request lines match across the Java services. Animals keeps only "Response sent", with `http.response.status_code` (779be7c6). Plants and ins now write the same line: plants-backend 49b6d8b, 6766da2, 1c37d0b (https://github.com/DEFRA/trade-imports-plants-backend/pull/34), ins-backend b378b45, 46d5e0a (https://github.com/DEFRA/trade-imports-ins-backend/pull/49)
- 51, 183: the locals are named for what they hold. 37e0cedf
- 53: `notificationCount` named for what it counts, once. 33dcde0a, e243ad9b
- 54: `referenceNumberOf` always strips the prefix. ede44d7d
- 56: a failed replay logs at WARN as "Outbox replay failed", with found and published counts. 92a4784d
- 58: one owner for the "Outbox event written" line. 8e110337
- 52, 57, 137: `correlationId` dropped. The request id is already in `trace.id`. 199ab438, 20e2d670
- 55, 109, 138: the serialisation-failure line is asserted in one place. 112f8868
- 59: `storedKey` used throughout. 0991f734
- 60: the fallback warn line is tested. 5bd41663
- 102: the missing organisation header test moved beside its group. 2eeb1a65
- 106: test names in the should form. 454d323c
- 110: the constant is `REFERENCE_NUMBER`. 0d1cb0df
- 111: the test events carry the reference number. a685fee8
- 112: the repository stub is set up once. a9d61e75
- 114: the new test uses `eventOf`. cfacd91a
- 116: one spelling. da3cb9c1
- 117: the test asserts one error line and its cause. 0e4a2720
- 76, 100, 182: the admin log tests share their siblings' request set-up. ebd4fe14
- 50: every admin, outbox and request line adds `user.id` through `LogFields.withUserId`, and `logRequest` has an overload with no tenant message, so no call passes a bare `null`. cd5a58b4, 9ea93322

**Filters, test support and integration tests**

Fixed:

- 30: a test asserts the missing-secret refusal line. da6b7ca8
- 160: the refusal-line check moved out of `CapturedLogs` into `AdminSecretFilterRefusal`, beside the filter tests. 214da917
- 64, 68, 73, 96, 101, 107, 118, 133, 159: one-line log checks go through the `CapturedLogs` helpers. 3918b31a, 17ba4d88
- 103, 104, 105, 134: rendering a captured line has one owner. 67ed5cb3
- 121: `assertLoggedOnce` renamed to `assertOneLineWithFields`, with `assertOneLineWithFieldsAndCause` beside it. 348d9aa8
- 77, 79, 180: each `EcsLoggingIT` test selects its line by message. 55809507
- 78, 179: the absence checks for fields nothing writes are gone (`url.full`, `organisationId`). 7c306863
- 99, 120, 132: the admin-secret mismatch test calls `assertOnlyRefusalLogged`, and its title names the refusal it logs. 9ea93322

**Not changed: older than this ticket**

This code is older than this ticket, so it is left for a separate change: EUDPA-909

- 24, 27, 26 and 170 (`CertificateLoader` and `TrustStoreConfiguration` comments and Javadoc, and the repeated trust manager lookup)
- 48, 181 (the admin delete's 400 logs nothing), 49 (`AdminNotificationController` Javadoc)
- 61, 119 (`S3DocumentService` Javadoc and test comment)
- 80, 81, 82, 83, 84, 85 (`NotificationIT`, `TransactionRetryAdvisorIT` and `OutboxPollerIT` titles and comments)
- 86, 87, 88, 177, 178 (`TraceIdPropagationInterceptorTest` comments and the redundant test). This change merged three of its tests into one parameterized test, which kept their phase comments, including the one that names the wrong header. The comments themselves are older.
- 108, 113, 115 (`OutboxPollerTest`, `OutboxPublishServiceTest` and `OutboxReplayServiceTest`)
- 29, 165: the other single-use problem-type URIs (`TYPE_MALFORMED_REQUEST`, `TYPE_BAD_REQUEST`, `TYPE_FORBIDDEN`, `TYPE_NOT_FOUND`, `TYPE_CONFLICT`)
- 159: hand-written one-line log checks that tests already had on `main`, where this change did not touch them. Only the checks this change wrote moved onto the helpers.

CI is green on the latest commit.

