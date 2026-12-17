@amieljemei every item in your review now has an outcome below. CI is green on the latest commit, E2E included.

Where an item named one service, the guide now describes every service with the same code.

Item numbers below are the ones in your table.

### Fixed (39 items)

**House rules and agent instructions**

- 1, 4, 5, 6, 7, 8, 18, 51: `code-quality.md` states the principle and points at `logging.md` for the field map. It has no partial list and no "CDP drops every other field". The build loop's copy matches it word for word. The restated line is gone from the three Codex prompts, `IMPLEMENTOR.md` and the frontend-change skill. That also removes the unanchored path in 6 and 7. In ee21f797, 0bdd7618 and 1f2d40df
- 3: the Bad example logs the error's message and not the throwable, with a fixed message, in ee21f797
- 9: the Spring Boot review route now includes `logging.md`, in 33d2b681
- 10: `FILE_REVIEWER.md` and the other copies of "no bodies at INFO" now point at `logging.md` Rule 6. Rule 6 allows one exception: a short excerpt with no personal data, at WARN, on a failure path only. In 788929ee, ee21f797 and 0bdd7618
- 11: the example's Cite cell is `logging.md` alone, in 35e77cac
- 17: row 7 defers to `code-quality.md` "Logging and errors", so the user-input exception comes with it, in 91fae513

**Java guides**

- 2, 21, 23, 52: the Java log examples in `code-quality.md`, `modern-java.md`, `spring-boot.md` and `aws-sdk-v2.md` use `LogFields` for every key it owns, in ee21f797 and 3ef36e26
- 19: the AWS error code goes in `error.code`, in 0f4fdc80
- 20: the record-pattern example logs a port code, not a city, in 9513ad2d
- 22: "A failure line says why it failed" no longer says a service's failure line has no cause, and its last sentence says what each `ExternalCallRecorder` writes for a call that failed, including reference-data's `http.response.status_code`, in 5ecce340
- 24: the `AdminSecretFilter` example reads the secret through `@Value`, as the services do, and refuses a blank one. `AppConfig` no longer has `adminSecret`. In 81300c68
- 25: the count is now 19, what `EcsEventEncoderTest` has today, in 6351c0e2

**`logging.md`**

- 26: the `http.request.id` row says it holds hapi's request id, written by the Node request loggers. The CDP request id is `trace.id`. In f733cd9f
- 27: the row gives the form of each field it names, and `event.type` is gone, in 24b90913
- 28: Rule 3 lists `log.logger`, which the Java encoder writes nested, and the `temp_log/logger` note points back to Rule 3, in 206c1683

**Node guides**

- 14, 32: `pino-logging.md` section 4 says which key `eventFields` takes in each service (`journeyId` in animals and plants, `notificationReference` in ins-frontend and ins-administration), and `LOGGING.md` points at it, in da0f870c
- 14, 47: `LOGGING.md` says every Node service runs the CDP pipeline check, in 11f9b184
- 29: the pointer is out of the Bad sample and is a link after it, in 16de7446
- 30: `pino-logging.md` section 4 documents `journeyLogArguments`, including how it leaves out an error already logged, and `hapi.md` links to it, in da0f870c
- 31: the notification reference has one field, `event.reference`, and the success and failure lines pass the same value, in 941e968f
- 33: the lines say the request fields come from the mixin, and the retry line names both frontends, in e773f636
- 34, 36, 46, 50: the test-support rows say what each helper does now and which frontends have it. The save-fallback row puts the organisation in `tenant.id` and the other ids in `tenant.message`. In 11f9b184

**service-observability skill**

- 13: step 2 and the integration-test note name `logback-console-appender.xml`, where every Java backend names `EcsEventEncoder`. Step 2 says a service copies animals-backend's encoder only when it has none, and lists the logback files and the `logging.config` line it copies with it. What the encoder nests is said once, in step 2, and no longer under "What was learned on reference-data". In aca75412 and 5ecce340
- 15: the refusal line's fields are listed as `send.js` writes them, and "and no other field" is gone, in ae059e6f
- 16: each claim has its own reason, in 40474ad7

### Fixed by a change in the services (7 items)

- 12, 41, 42, 43, 44, 45, 48: every Java `ExternalCallRecorder` now logs `External call failed` with `error.type` and `error.message` and no throwable attached. That change is on each Java service's pull request (for example address-book a42efab and c3c920e). `LOGGING.md` and the last sentence of `spring-boot.md`'s "A failure line says why it failed" describe that line, in aca75412 and d937f316.

### Follow-up ticket: one key for `eventFields` (3 items)

- 40, 49, 54: giving the four Node services that have `eventFields` one key for the reference is EUDPA-912. Until then, `pino-logging.md` section 4 says which key each one takes.

### No longer apply (3 items)

- 37, 38, 39: the duplication-check change that skipped package and import lines is no longer on this branch (04164de2).

### Older than this ticket (1 item, and part of 22)

This text is older than this ticket, so it is left for a separate change: EUDPA-909.

- 35: the `refusalLogLine` and `refusalLogged` names.
- 22, in part: the `ExternalCallMetrics` Bad example and the first sentence of "A failure line says why it failed" in `spring-boot.md`.

### Follow-up ticket: Dependabot (1 item)

- 53: Dependabot does not yet cover `@defra/cdp-log-pipeline` in `.github/scripts` in the six Java services. That is EUDPA-911.

