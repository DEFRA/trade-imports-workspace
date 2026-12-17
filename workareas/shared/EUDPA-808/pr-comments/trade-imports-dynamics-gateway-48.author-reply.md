@amieljemei we have dealt with every item in your review. CI is green on the latest commit, SonarCloud and E2E Tests included.

The other Java services with the same code got the same fix on this branch.

Item numbers below are the ones in your table.

### Fixed (87 items)

**Log check (`.github/scripts`)**

- 3: `@returns` names every case that exits 1, in c8f8bf8
- 4: `checkLogs` split into named steps, in 2ab5dde
- 5: the default directory and `--logs` resolve from the repo, not the working directory, in fdddbde
- 6: `flag` renamed `logsFlagIndex`, in 06592ca
- 7, 12 and 102: `run-check` tested against a log directory that fails, in 683bfd0
- 8: the check finishes writing before it exits, in 25a4791
- 10: the two malformed-line tests assert the full problem text, in 376e3e6
- 11: the repeated-key tests assert the exact problems, in 4d3c303
- 15: the log check reads its Node version from `.nvmrc`, in 7edb6f1

**Encoder and logging classes**

- 30: the `EcsEventEncoder` class Javadoc states what is written nested and flat, once, in 659baf3
- 31: the encoder now leaves off an `error.*` pair beside a throwable, and a second value for a key the line already holds, each with a warning to its status manager, as its Javadoc and the workspace's `docs/best-practices/logging.md` say. e63b55f
- 23, 32, 34, 45 and 105: single-use literals moved into the methods that read them, in 3749990
- 29: the encoder no longer uses a `ThreadLocal`, in ab0b28c
- 33: `EventWithoutNestedContext` renamed `EventWithOnlyFlatFields`, in 1212cdd
- 35: shorter `withTenantMessage` Javadoc, in 58865b9
- 36: a test that the encoder writes every `LogFields` key, in 32a2353
- 37: `NamedValuesText.of` Javadoc says it returns the text, in 553eded
- 38: an external-call failure writes `error.type` and `error.message`, the sender logs the stack trace, and the handler that catches the rethrown error logs it again, as on `main` (see 26), in 221beca and c8c0d32

**Service code and docs**

- 16: `AwsConfig` says why it builds both clients, in 1560ec8
- 17: `docs/observability.md` names the lines that carry `event.reference`, in 0195c00
- 19: the AWS endpoint override line is tested, in 56766c0
- 20: the endpoint override is logged from one helper, in 1e6e12d
- 21: `MetricsConfig` Javadoc wrapped at 100 columns, in 9197331
- 22, 52 and 113: every `ProxyConfig` line this ticket changed is tested, in 03d1091
- 24: an SSL context start-up failure is logged once, in b488fcd
- 26: an unexpected send failure is logged at warn, in 8bdd3ab
- 27: the `asbMessageId` key is named once, in 7027a65
- 28: the interceptor test uses the `LogFields` trace id key, in 6cac070
- 39: the failed queue-depth read warning is tested, in 057fdf5
- 40: `user.id` is left out when no user id is sent, in 37db8d7
- 42: the unparseable-body warning names the message, in a2d8ed5
- 43, 96 and 103: the SQS message id is logged as `sqsMessageId` everywhere, in 5e9efee
- 44: `withNotification` adds only `event.reference`, in b0054c1
- 46: `NotificationReference` is package-private, in 2b18ecf
- 47: the best-effort failure message no longer holds the schema version, in 8c3f619
- 48: one fixed message when the PIMS payload cannot be written, in 84145a7
- 98: the README says where the message id is logged, in 4d02268

**Tests**

- 50: closing brace on its own line, in 3fb0cab
- 51: the three `MetricsConfig` log lines are tested, in c7370da
- 53: the custom SSL context line is tested, in bfec7d6
- 55: the controller test builds its sender from the shared helper, in ffb6fee
- 57: the sender tests expect the literal `event.reason`, in eca44fe
- 58, 93 and 110: the two-argument sender factory is gone, in 34e7d3b
- 59: each handler test asserts which throwable is logged, in d2fd655
- 60: stand-in exceptions are checked through one helper, in 765fc73
- 62: one shared pass-through check in the admin filter tests, in e17f7b7
- 65: MDC clearing has its own test, in da62cd4
- 66, 70 and 109: a console line is found by its message through one helper, in 7aeed7f
- 67: the send line test title names every claim, in 762fd0c
- 68: the receive line test asserts which keys are flat, in 404e613
- 69: the receive line test asserts the exact `tenant.message`, in 7bfaa1e
- 71, 72 and 112: the encoder test's start method is named `startEncoder`, in 8945029
- 73: the two collision tests assert the status warning, in bf5606e
- 74: the `EventWithOnlyFlatFields` test titles say what the view returns, in ff37c3e
- 75: those test events are built with one helper, in 03f6cc7
- 76: the `standingInFor` test title states the message, in 226a3d0
- 77: the empty-collection case compares with literal text, in 62e05fb
- 78, 80 and 107: the DLQ SQS stubs are shared between both DLQ tests, in 80ce194
- 81: the DLQ tests assert the requests reach the configured DLQ, in 374b213
- 83: two DLQ messages are set up through one helper, in 7e2942d
- 85: the DLQ log test title names the listed count, in 572859d
- 87: the parse-failure test checks no part of the body reaches the line, in 82856c8
- 90, 91 and 108: the grouped SQS message and its aggregate id are shared, in 60b52d5
- 92: listener log lines are selected by message, in 89e5cd5
- 94: the discarding call recorder is built in one helper, in b1c2c13
- 95: the last run's ECS logs are deleted before tests write new ones, in eed7944
- 97: the encoder fixture logs the recorder's message, in b22be95

### Already fixed earlier on this branch (4 items)

- 63: `HealthCheckFilterTest` no longer exists. `HealthCheckLogFilter` replaced the filter and has its own tests
- 64: the "Request received" line was removed in b065210, so the test no longer asserts it
- 86: the test now checks the level, message, fields and cause through `CapturedLogs.assertOneLineWithFieldsAndCause`
- 89: the test names `ExceptionWithoutInput.class`, not a string

### Not changed: the code is older than this ticket (15 items)

These are on `main` already, so they are left for a separate change: EUDPA-909.

- 25: `EventsSendController` refusal with no `event.reference`
- 41: `DlqService` release failure line
- 49: log levels set in both `logback-common.xml` and `application.yml`. This ticket moved the levels unchanged from `logback-spring.xml` into `logback-common.xml`. The overlap with `application.yml` is on `main`
- 54: `TrustStoreConfigurationTest` titles
- 61: comments in `GlobalExceptionHandlerTest`
- 88: the "Covers:" comments in `EventEnvelopeTest`
- 104, with 99 and 100: `trace.id` from `correlationId` on queue lines. The gateway's listener never read `correlationId`
- 106, with 56 and 84: Given/When/Then comments in `DlqServiceTest` and `EventsSendControllerTest`
- 111, with 79 and 82: the comment above `@WebMvcTest` in `DlqControllerTest`

### Not changed: decided against (6 items)

- 2, 14 and 101: CI still runs only the log check, not the check's own unit tests. We chose not to add that step for now. The tests run by hand with `npm --prefix .github/scripts test`
- 9: the two fixtures stay in each test file. They only tidy set-up in the log check's own tests, which CI does not run
- 13: the service name stays written in the test and CI files. A missed rename fails the log check at once, and reading the name from the pom would need a parser and a Surefire property
- 18: `docs/observability.md` keeps its short list. The `EcsEventEncoder` class Javadoc lists every field written nested, and says a pair with no kept prefix is not written, in 659baf3

### Follow-up ticket (1 item)

- 1: Dependabot does not watch `.github/scripts` yet. That needs a change to the shared dependency config and regenerating each service's `dependabot.yml`, so it is in EUDPA-911

