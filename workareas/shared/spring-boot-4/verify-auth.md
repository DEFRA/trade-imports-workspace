# Check of the trade-imports-auth analysis

For EUDPA-852, 31 December 2026. Checks `repo-auth.md` against the clone at `96afd3c` and library source at the release tags. Nothing was compiled or run.

## Result

- **"Small" is a fair size.** No finding was refuted and every count was right.
- 9 findings confirmed, 4 corrected (A5, A6, A7, A10).
- 5 things were missed. The most useful is that the Dependabot holds must be narrowed, not just the file regenerated.

## Corrections

### A5. Missing the whole rename in `application.yml` is loud, not silent

- `MongoConfig.java:35-38` and `:51-54` use `@Value` with no default. If the code is renamed and `application.yml` is not, the service does not start in dev.
- The silent cases are narrower:
  - nothing is renamed at all (`MongoConfigIT.java:29` catches this)
  - only the `database` line in `application.yml` is missed (no test catches this, because the test yml has its own copy)
- The fix is unchanged. The 13 places are right (8 + 2 + 3).
- The `test` fallback is confirmed in [MongoProperties](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java) (`DEFAULT_URI = "mongodb://localhost/test"`).

### A6. Right change, but the Dockerfile is the wrong route on CDP

- `README.md:154-156` says ECS runs its own `curl -f http://localhost:8092/health`, and the image's `HEALTHCHECK` is for running outside ECS. The effect still reaches CDP, through the ECS check.
- With MongoDB unreachable, `/health` is likely to hang rather than fail quickly. The driver waits 30 seconds for a server by default ([ClusterSettings](https://github.com/mongodb/mongo-java-driver/blob/r5.8.1/driver-core/src/main/com/mongodb/connection/ClusterSettings.java), line 96) and `MongoConfig` does not change that. The Dockerfile check allows 5 seconds. Inferred, not run.
- The Boot 4 check also does more. It lists every database name and then runs `hello` ([4.1.4](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/health/MongoHealthIndicator.java)). In 3.5 it only ran `hello`. Whether the CDP database user may list databases is unconfirmed.

### A7. True for sign-ins through auth, not every INS sign-in

- The caller is the `/auth/next` route in ins-frontend. The workspace `CLAUDE.md` says ins-frontend's own `/auth/idm/*` sign-in still sits beside it, and that one does not call auth.
- Say "every ordinary sign-in through the auth service".
- The cause is confirmed: `FAIL_ON_NULL_FOR_PRIMITIVES(true)`, and a missing record field reaches the same check ([PropertyValueBuffer](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/deser/bean/PropertyValueBuffer.java), `_findMissing`).
- Both suggested settings work. Boot applies `use-jackson2-defaults` and then switches unknown-field errors back off, so that option does not make auth stricter ([JacksonAutoConfiguration](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-jackson/src/main/java/org/springframework/boot/jackson/autoconfigure/JacksonAutoConfiguration.java)).

### A10. Put `@AutoConfigureTestRestTemplate` on `IntegrationBase`

- On `HealthCheckConfigIT` alone, that class gets a different test setup from the other nine, so Spring should start the application a second time (inferred from how Spring caches test contexts).
- On `IntegrationBase` all ten keep one shared application. The annotation is inherited ([source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-resttestclient/src/main/java/org/springframework/boot/resttestclient/autoconfigure/AutoConfigureTestRestTemplate.java)).

## Confirmed, with something to add

| Id | Note |
|---|---|
| A1 | No `spring-boot-starter-aop` in the 4.1.4 tree. The new starter brings `aspectjweaver`, which `TimedAspect` needs |
| A2 | Stronger than "inferred". Spring Cloud Commons 4.3.2 accepts only Boot `3.5.x` and checks at startup ([source](https://github.com/spring-cloud/spring-cloud-commons/blob/v4.3.2/spring-cloud-commons/src/main/java/org/springframework/cloud/configuration/CompatibilityVerifierProperties.java)). The exact first error is still not run |
| A3 | `application.yml:124-128` turns the API docs off, and springdoc's main configuration depends on that switch. So leaving 2.x in may break only the tests, not the deployed service. `ApiContractIT` checks names, codes and required fields, not types or defaults |
| A4 | Nothing in main uses the beans. Today `TestRestTemplate` picks up the `RestTemplateBuilder` bean in tests. Without it, it falls back to a default one, so no harm is expected |
| A8 | `compression = true` by default in 7.0.12, and no such code in 6.2.19 (the version in Boot 3.5.16). In dev and test the IDM address is our own `trade-imports-idm-stub` over HTTPS, so dev will not prove how the real IDM behaves |
| A9 | 2 endpoints and 2 IDM answers. The third endpoint, `/sessions/checks`, takes no body |
| A11 | 10 import lines, 6 files, 10 classes, 18 `asText(` calls. `asText()` still exists, deprecated |
| A12 | 4 places in code |
| A13 | 7 handlers. The [Framework 7.1 notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.1-Release-Notes) say so directly: "`instance` field is no longer set automatically" |

## Missed

1. **Dependabot holds.** Regenerating `.github/dependabot.yml` is not enough. The holds on Boot `[4.0.0,5.0.0)` and springdoc `[3.0.0,4.0.0)` list auth in `config/dependency-sets.json:219-243`. Left as they are, auth would get no Boot 4.1.x updates after the move, security fixes included. `research-approach.md` section 8 has the new ranges.
2. **Slow health check.** `/health` could hang for up to 30 seconds, and it now lists databases (see A6).
3. **Second application start in tests** (see A10).
4. **Open pull request [#13](https://github.com/DEFRA/trade-imports-auth/pull/13)** moves springdoc to 2.10.3 on the same `pom.xml` line. Merge it first or close it.
5. **Dev and test do not use the real IDM.** A successful dev sign-in proves the code against our stub only. Check compressed answers and the token exchange again when auth first points at real IDM.

## Checked and found fine

- `spring-boot-starter-actuator` 4.1.4 still brings the metrics starter, so `MetricsConfig` gets its registry.
- `spring-boot-starter-webmvc-test` brings the old test starter and `spring-boot-resttestclient`. `spring-boot-restclient` is optional there, so adding it is right.
- `BuildProperties`, used by `LoggingConfig`, has not moved.
- auth has never had a Boot 4 pull request.
- Nothing in the repo has `@EnableScheduling`, so the metrics concern stands.

## Still unconfirmed

- Whether auth compiles, starts or passes its tests on Boot 4.
- How the real IDM answers a request for gzip.
- What the CDP database user is allowed to do.
