# Spring Boot — Best Practices

Project baseline: Spring Boot 3.5, Java 25, Maven, Lombok. This doc covers the patterns used in `trade-imports-animals-backend`.

---

## 1. Application structure

Use **feature-based packages**, not layer-based. Each feature owns its controller, service, repository, model, and DTO.

```
src/main/java/uk/gov/defra/trade/imports/animals/
├── Application.java
├── notification/
│   ├── NotificationController.java
│   ├── NotificationService.java
│   ├── NotificationRepository.java
│   ├── Notification.java           ← MongoDB document
│   └── NotificationDto.java
├── audit/
│   ├── AuditRepository.java
│   └── Audit.java
├── configuration/
│   ├── CacheConfig.java
│   ├── MongoConfig.java
│   └── MetricsConfig.java
├── exceptions/
│   ├── GlobalExceptionHandler.java
│   ├── NotFoundException.java
│   └── ConflictException.java
├── filter/
│   ├── RequestTracingFilter.java
│   └── AdminSecretFilter.java
├── logging/
│   └── EcsEventEncoder.java
└── metrics/
    ├── EmfMeterRegistry.java
    ├── ExternalCallRecorder.java      ← records each dependency call (meters, log line, outcome)
    ├── MongoCallRecorder.java         ← MongoDB driver CommandListener
    ├── AwsCallRecorder.java           ← AWS SDK ExecutionInterceptor (SNS)
    └── DependencyAvailabilityMetrics.java
```

This is an excerpt: each package holds more classes than are shown.

---

## 2. Entry point

```java
@SpringBootApplication
@EnableScheduling
@EnableConfigurationProperties(AppConfig.class)
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
```

---

## 3. REST controllers

```java
@Slf4j
@RestController
@RequiredArgsConstructor
@RequestMapping("/notifications")
@Tag(name = "Notifications")
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    @Timed("notification.find_all")
    public List<NotificationDto> findAll() {
        log.info("Finding all notifications");
        return notificationService.findAll();
    }

    @GetMapping("/{referenceNumber}")
    @Timed("notification.find_by_reference")
    public NotificationDto findByReferenceNumber(@PathVariable String referenceNumber) {
        return notificationService.findByReferenceNumber(referenceNumber);
    }

    @PostMapping
    @Timed("notification.save")
    public NotificationDto save(
            @Valid @RequestBody NotificationRequest request,
            @RequestHeader HttpHeaders headers) {
        return notificationService.save(request, headers);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteByReferenceNumbers(
            @Valid @RequestBody List<String> referenceNumbers,
            @RequestHeader HttpHeaders headers) {
        notificationService.deleteByReferenceNumbers(referenceNumbers, headers);
    }
}
```

Key points:
- `@RequiredArgsConstructor` (Lombok) — constructor injection, never `@Autowired` on fields
- `@Slf4j` (Lombok) — provides `log` field
- `@Timed` — Micrometer metric per endpoint
- `@RequestHeader HttpHeaders` — captures all headers for audit trail

### Security defaults for controllers

Controllers that accept user-controlled URLs, file streams, or take `{id}`-style path variables must apply these defaults. They are not optional — each one prevents a class of vulnerability.

**Validate `redirectUrl` against an allowlist (open-redirect)**

A controller that takes a `redirectUrl` from a request body or query parameter and returns it (directly or via `Location` header) is an open redirect unless the URL is checked against a known origin.

```java
// Wrong — caller controls where the user lands after the upload completes
@PostMapping("/document-uploads")
public ResponseEntity<DocumentUploadResponse> initiate(@RequestBody DocumentUploadRequest req) {
    return documentService.initiate(req.redirectUrl());  // attacker-controlled URL
}

// Correct — reject any URL that doesn't start with the known frontend origin
@PostMapping("/document-uploads")
public ResponseEntity<DocumentUploadResponse> initiate(@RequestBody DocumentUploadRequest req) {
    String allowed = cdpConfig.frontend().baseUrl();
    String redirectUrl = req.redirectUrl() != null ? req.redirectUrl() : allowed;
    if (!redirectUrl.startsWith(allowed)) {
        throw new IllegalArgumentException("redirectUrl must match " + allowed);
    }
    return documentService.initiate(redirectUrl);
}
```

**`Location` header on `201 Created` must be an absolute URI (RFC 9110)**

A relative URI in the `Location` header is non-conformant for `201 Created`. Build it from the current request so it survives reverse proxies and mounted context paths.

```java
// Wrong — relative URI
return ResponseEntity.created(URI.create("/document-uploads/" + uploadId)).body(response);

// Correct — absolute URI built from current request
URI location = ServletUriComponentsBuilder.fromCurrentRequest()
        .path("/{uploadId}")
        .buildAndExpand(uploadId)
        .toUri();
return ResponseEntity.created(location).body(response);
```

**Forwarded `Content-Type` is never trusted**

When streaming a file retrieved from a third-party (CDP Uploader, S3, any external store), allow-list the MIME types you'll forward and always set `X-Content-Type-Options: nosniff`. Default to `application/octet-stream` for unknown types.

```java
private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
        "application/pdf", "image/jpeg", "image/png",
        "application/vnd.ms-excel", "application/msword",
        "application/octet-stream"
);

@GetMapping("/document-uploads/{uploadId}/file")
public ResponseEntity<StreamingResponseBody> downloadFile(@PathVariable String uploadId) {
    var fileData = documentService.findFile(uploadId);

    String contentType;
    try {
        var parsed = MediaType.parseMediaType(fileData.contentType());
        contentType = ALLOWED_CONTENT_TYPES.contains(parsed.toString())
                ? parsed.toString()
                : MediaType.APPLICATION_OCTET_STREAM_VALUE;
    } catch (InvalidMediaTypeException e) {
        LogFields.withTenantMessage(log.atWarn(), NamedValuesText.of("uploadId", uploadId, "contentType", fileData.contentType())).log("Bad content-type from upstream");
        contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;
    }

    return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_TYPE, contentType)
            .header("X-Content-Type-Options", "nosniff")           // always
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment") // never inline
            .body(fileData.streamingBody());
}
```

**IDOR — verify ownership before returning a resource by ID**

If an endpoint accepts a resource ID from the request and the caller could plausibly have access to *some* resources but not others, the service must check ownership. "Authentication = authorisation" is only acceptable in skeleton/all-or-nothing phases and should be a recorded decision, not an implicit assumption. When in doubt, pass the parent reference (e.g. notification ref) into the lookup so the data layer enforces the join.

---

## 4. Request / response

```java
// Path variable — always constrain format on @PathVariable.
// Without @Pattern / @Size, any malformed value reaches the service layer
// (and database queries) before being rejected. Class needs @Validated.
@GetMapping("/{referenceNumber}")
public ResponseEntity<NotificationDto> getByReference(
        @PathVariable @Pattern(regexp = "^[A-Z0-9.\\-]{1,50}$") String referenceNumber) {
    return ResponseEntity.ok(service.findByReferenceNumber(referenceNumber));
}

// Query params
@GetMapping
public ResponseEntity<List<NotificationDto>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size) {
    return ResponseEntity.ok(service.findAll(page, size));
}

// Request headers
@PostMapping
public ResponseEntity<NotificationDto> create(
        @Valid @RequestBody NotificationRequest body,
        @RequestHeader HttpHeaders headers) {
    var result = service.create(body, headers);
    return ResponseEntity.status(HttpStatus.CREATED).body(result);
}

// No content response
@DeleteMapping("/{id}")
@ResponseStatus(HttpStatus.NO_CONTENT)
public void delete(@PathVariable String id) {
    service.delete(id);
}
```

---

## 5. Bean validation

```java
public record NotificationRequest(
    @NotBlank(message = "Reference number is required")
    String referenceNumber,

    @NotNull(message = "Origin is required")
    @Valid
    Origin origin,

    @Size(max = 500)
    String notes
) {}
```

Constraint annotations:

| Annotation | Description |
|-----------|-------------|
| `@NotNull` | Value must not be null |
| `@NotBlank` | String must not be null, empty, or whitespace |
| `@NotEmpty` | Collection/String must not be null or empty |
| `@Size(min, max)` | Collection/String size bounds |
| `@Min` / `@Max` | Numeric bounds |
| `@Pattern(regexp)` | Regex match |
| `@Email` | Valid email format |
| `@Valid` | Cascade validation to nested objects |
| `@Positive` | Number > 0 |

Use `@Valid` on `@RequestBody` parameters to trigger validation. Failures throw `MethodArgumentNotValidException` — handled by `@ControllerAdvice`.

---

## 6. Exception handling

```java
@ControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidationException(
            MethodArgumentNotValidException ex) {
        var traceId = MDC.get(LogFields.TRACE_ID);
        var errors = ex.getBindingResult().getFieldErrors().stream()
                .collect(Collectors.toMap(
                        FieldError::getField,
                        fe -> Objects.requireNonNullElse(fe.getDefaultMessage(), "Invalid"),
                        (a, b) -> a));

        var problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Validation failed");
        problem.setType(URI.create("/problems/validation-error"));
        problem.setProperty("errors", errors);
        problem.setProperty("traceId", traceId);
        return ResponseEntity.badRequest().body(problem);
    }

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ProblemDetail> handleNotFoundException(NotFoundException ex) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setType(URI.create("/problems/not-found"));
        problem.setProperty("traceId", MDC.get(LogFields.TRACE_ID));
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(problem);
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ProblemDetail> handleConflictException(ConflictException ex) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setType(URI.create("/problems/conflict"));
        problem.setProperty("traceId", MDC.get(LogFields.TRACE_ID));
        return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleException(Exception ex) {
        log.error("Unexpected error", ex);
        var problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred");
        problem.setType(URI.create("/problems/internal-error"));
        problem.setProperty("traceId", MDC.get(LogFields.TRACE_ID));
        return ResponseEntity.internalServerError().body(problem);
    }
}
```

Custom exceptions:

```java
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) { super(message); }
}

public class ConflictException extends RuntimeException {
    public ConflictException(String message) { super(message); }
}
```

`ProblemDetail` produces RFC 7807 JSON:
```json
{
  "type": "/problems/not-found",
  "title": "Not Found",
  "status": 404,
  "detail": "Notification DRAFT.IMP.2026.123 not found",
  "traceId": "abc-123"
}
```

---

## 7. Dependency injection

Always use **constructor injection** via `@RequiredArgsConstructor`. Never use `@Autowired` on fields.

```java
// Correct — constructor injection via Lombok
@Service
@RequiredArgsConstructor
public class NotificationService {
    private final NotificationRepository notificationRepository;
    private final AuditRepository auditRepository;
}

// Wrong — field injection
@Service
public class NotificationService {
    @Autowired  // ← Never do this
    private NotificationRepository notificationRepository;
}
```

Stereotype annotations:

| Annotation | Use |
|-----------|-----|
| `@Component` | Generic Spring-managed bean |
| `@Service` | Business logic layer |
| `@Repository` | Data access layer (enables exception translation) |
| `@Controller` / `@RestController` | Web layer |
| `@Configuration` | Config class with `@Bean` methods |

```java
@Configuration
public class CacheConfig {

    @Bean
    public CacheManager cacheManager() {
        var caffeine = Caffeine.newBuilder()
                .maximumSize(500)
                .expireAfterWrite(10, TimeUnit.MINUTES);
        var manager = new CaffeineCacheManager();
        manager.setCaffeine(caffeine);
        return manager;
    }
}
```

---

## 8. Configuration

```yaml
# application.yml
app:
  backend-url: ${BACKEND_URL:http://localhost:8085}
  aws:
    region: ${AWS_REGION:eu-west-2}
    endpoint-override: ${AWS_ENDPOINT_OVERRIDE:}

admin:
  secret: ${ADMIN_SECRET}

spring:
  data:
    mongodb:
      uri: ${MONGO_URI:mongodb://localhost:27017/trade-imports}
  cache:
    type: caffeine

server:
  port: ${PORT:8085}
  forward-headers-strategy: framework
  shutdown: graceful
```

```yaml
# application-local.yml — overrides for local dev
app:
  aws:
    endpoint-override: http://localhost:4566
logging:
  level:
    root: DEBUG
```

`@ConfigurationProperties`:

```java
@ConfigurationProperties(prefix = "app")
@Validated   // ← required: without this, the @NotBlank etc. are silent decoration
public record AppConfig(
    @NotBlank String backendUrl,
    AwsConfig aws
) {
    public record AwsConfig(
        @NotBlank String region,
        @Pattern(regexp = "^(https?://.*)?$")  // optional but format-checked
        String endpointOverride
    ) {}
}
```

Register: `@EnableConfigurationProperties(AppConfig.class)` on the application class.

**Why `@Validated` matters.** Without it, missing or malformed YAML produces NPEs at the first bean that calls `cdpConfig.uploader().maxFileSize()` — typically deep in a service method, with a stack trace that doesn't name the missing key. With `@Validated`, the application fails to start with a clear `ConfigurationPropertiesBindException` naming the offending field. Apply this to **every** `@ConfigurationProperties` record.

Constraint annotations to use on config records:

| Annotation | Use |
|-----------|-----|
| `@NotNull` | Required key — null is a configuration error, not a default |
| `@NotBlank` | Required string that must be non-empty |
| `@Pattern(regexp)` | URL formats, reference number formats, anything with structure |
| `@Positive` / `@PositiveOrZero` | Sizes, timeouts, counts |
| `@Min` / `@Max` | Bounded numeric ranges |
| `@Nullable` | Document optional fields explicitly (Jakarta annotation, not Spring) |

Match constraint annotation packages to your overall stack — this project uses Jakarta (`jakarta.validation.constraints.*`, `jakarta.annotation.Nullable`); don't mix in `org.springframework.lang.Nullable`.

---

## 9. Conditional beans

```java
@Bean
@ConditionalOnProperty(name = "aws.emf.enabled", havingValue = "true")
EmfMeterRegistry emfMeterRegistry(
        @Value("${aws.emf.namespace}") String namespace,
        @Value("${aws.emf.step}") Duration step,
        @Value("${aws.emf.environment:}") String environment) {
    overrideEmfEnvironment(environment);
    EmfMeterRegistry registry = new EmfMeterRegistry(namespace, step, Clock.SYSTEM, MetricsLogger::new);
    registry.start(new NamedThreadFactory("emf-meter-registry"));
    LogFields.withTenantMessage(log.atInfo(), NamedValuesText.of("namespace", namespace, "step", step)).log("Publishing metrics to CloudWatch");
    return registry;
}

@Bean
ApplicationRunner emfPublishingOffLog(ObjectProvider<EmfMeterRegistry> emfMeterRegistry) {
    return args -> {
        if (emfMeterRegistry.getIfAvailable() == null) {
            log.info("Not publishing metrics to CloudWatch: aws.emf.enabled is not true");
        }
    };
}

private static void overrideEmfEnvironment(String environment) {
    if (environment.isBlank()) {
        return;
    }
    EnvironmentConfigurationProvider.getConfig()
        .setEnvironmentOverride(Environments.valueOf(environment));
    LogFields.withTenantMessage(log.atInfo(), NamedValuesText.of("environment", environment)).log("Writing metrics to the EMF environment");
}
```

`@ConditionalOnProperty` leaves the bean out entirely — no stub, no `if` check needed. The condition is written once: the off-state log asks whether the bean exists rather than restating the property test. The EMF environment override changes JVM-wide state, so it sits in a method whose name says so, and the bean method only builds and starts the registry. Integration tests leave `aws.emf.enabled` false, so Spring Boot's in-memory registry is used and nothing is published.

---

## 10. Caching

```java
@Configuration
@EnableCaching
public class CacheConfig {

    @Bean
    public CacheManager cacheManager() {
        var caffeine = Caffeine.newBuilder()
                .maximumSize(1000)
                .expireAfterWrite(Duration.ofMinutes(10))
                .recordStats();
        var manager = new CaffeineCacheManager("notifications", "commodities");
        manager.setCaffeine(caffeine);
        return manager;
    }
}
```

```java
@Service
@RequiredArgsConstructor
public class CommodityService {

    @Cacheable(value = "commodities", key = "#code")
    public Commodity findByCode(String code) {
        // Only called on cache miss
        return commodityRepository.findByCode(code)
                .orElseThrow(() -> new NotFoundException("Commodity not found: " + code));
    }

    @CacheEvict(value = "commodities", key = "#commodity.code")
    public void update(Commodity commodity) {
        commodityRepository.save(commodity);
    }

    @CachePut(value = "commodities", key = "#result.code")
    public Commodity save(Commodity commodity) {
        return commodityRepository.save(commodity);
    }
}
```

**Self-invocation caveat**: `@Cacheable` is AOP-based — calling a cached method from within the same bean bypasses the cache. Extract to a separate bean if needed.

---

## 11. Scheduling

```java
@Configuration
@EnableScheduling
public class SchedulingConfig {}
```

```java
@Service
@ConditionalOnProperty(name = "scheduling.enabled", havingValue = "true", matchIfMissing = true)
public class DraftCleanup {

    // Fixed rate in milliseconds
    @Scheduled(fixedRate = 60_000)
    public void removeExpiredDraftsEveryMinute() { ... }

    // Cron expression
    @Scheduled(cron = "0 0 * * * *")  // top of every hour
    public void removeExpiredDraftsHourly() { ... }

    // From property — allows env-specific intervals
    @Scheduled(fixedRateString = "${drafts.cleanup-interval-ms:60000}")
    public void removeExpiredDraftsAtTheConfiguredRate() { ... }
}
```

Metrics are not published by a scheduled job: the meter registry publishes on its own thread (section 19).

Disable in tests via `application-integration-test.yml`:
```yaml
scheduling:
  enabled: false
```

---

## 12. Security — JWT resource server

```java
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http,
            JwtDecoder jwtDecoder,
            JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
        return http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health/**").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt
                                .decoder(jwtDecoder)
                                .jwtAuthenticationConverter(jwtAuthenticationConverter)))
                .sessionManagement(sm -> sm
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .csrf(AbstractHttpConfigurer::disable)
                .build();
    }

    @Bean
    public JwtDecoder jwtDecoder(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuerUri,
            @Value("${jwt.audience}") String audience) {
        var decoder = JwtDecoders.fromIssuerLocation(issuerUri);
        var audienceValidator = new JwtClaimValidator<List<String>>(
                JwtClaimNames.AUD, aud -> aud != null && aud.contains(audience));
        var validator = new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(issuerUri), audienceValidator);
        ((NimbusJwtDecoder) decoder).setJwtValidator(validator);
        return decoder;
    }

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        var converter = new JwtGrantedAuthoritiesConverter();
        converter.setAuthoritiesClaimName("roles");
        converter.setAuthorityPrefix("ROLE_");
        var authConverter = new JwtAuthenticationConverter();
        authConverter.setJwtGrantedAuthoritiesConverter(converter);
        return authConverter;
    }
}
```

Admin secret filter (shared-secret auth for internal endpoints):

```java
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
@Slf4j
public class AdminSecretFilter extends OncePerRequestFilter {

    public static final String HEADER_NAME = "Trade-Imports-Animals-Admin-Secret";

    private final String adminSecret;

    public AdminSecretFilter(@Value("${admin.secret}") String adminSecret) {
        this.adminSecret = adminSecret;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
            HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String provided = request.getHeader(HEADER_NAME);

        if (adminSecret.isBlank()) {
            refuse(response, "admin-secret-not-configured");
            return;
        }
        if (provided == null) {
            refuse(response, "admin-secret-header-absent");
            return;
        }
        if (!MessageDigest.isEqual(
                adminSecret.getBytes(StandardCharsets.UTF_8),
                provided.getBytes(StandardCharsets.UTF_8))) {
            refuse(response, "admin-secret-mismatch");
            return;
        }

        chain.doFilter(request, response);
    }

    private void refuse(HttpServletResponse response, String reason) {
        log.atWarn()
                .addKeyValue(LogFields.EVENT_REASON, reason)
                .log("Refused privileged request");
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !AdminNotificationRoutes.isSecretProtectedRoute(request);
    }
}
```

Four things in that example are load-bearing:

- **`MessageDigest.isEqual`, not `equals`.** A secret compared with `String.equals`
  leaks its length and its matching prefix through timing.
- **`shouldNotFilter` reads a route list, not a path literal.** One class says which
  routes are privileged, and the organisation-header filter reads the same list, so
  a new admin endpoint cannot be added to one and forgotten in the other. Match the
  destructive routes by prefix rather than by exact path, so a route added later is
  guarded without anyone remembering to extend the filter — and keep the method
  check, or a prefix will also catch the unguarded `GET` listings.
- **A blank secret admits no one.** The filter reads `admin.secret` with
  `@Value`. When the secret is empty or whitespace-only, it refuses every
  privileged request with `admin-secret-not-configured` in `event.reason`,
  rather than admitting everyone.
- **The refusal logs why.** A silent 401 is the hardest admin failure to diagnose.
  The line carries a kebab-case code in `event.reason` through `LogFields`. Method,
  path and trace id reach the line from the MDC under the keys `LogFields` owns,
  which `RequestTracingFilter` (section 13) puts there. It never carries the
  secret, or the value offered for it.

---

## 13. Servlet filters

```java
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestTracingFilter extends OncePerRequestFilter {

    public static final String TRACE_HEADER = "x-cdp-request-id";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
            HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var traceId = request.getHeader(TRACE_HEADER);
        if (traceId != null && !traceId.isBlank()) {
            MDC.put(LogFields.TRACE_ID, traceId);
        }
        MDC.put(LogFields.HTTP_REQUEST_METHOD, request.getMethod());
        MDC.put(LogFields.URL_PATH, request.getRequestURI());
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.clear();  // always clear — prevents bleed between requests in thread pools
        }
    }
}
```

Outbound trace propagation via `RestClient` interceptor:

```java
@Component
public class TraceIdPropagationInterceptor implements ClientHttpRequestInterceptor {

    @Override
    public ClientHttpResponse intercept(HttpRequest request, byte[] body,
            ClientHttpRequestExecution execution) throws IOException {
        var traceId = MDC.get(LogFields.TRACE_ID);
        if (traceId != null && !traceId.isBlank()) {
            request.getHeaders().add(RequestTracingFilter.TRACE_HEADER, traceId);
        }
        return execution.execute(request, body);
    }
}
```

---

## 14. Actuator

```yaml
# application.yml
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus
  endpoint:
    health:
      show-details: when-authorized
      show-components: when-authorized
  health:
    defaults:
      enabled: true
```

```yaml
# application-local.yml — expose everything locally
management:
  endpoints:
    web:
      exposure:
        include: "*"
```

Custom health indicator:

```java
@Component
public class BackendHealthIndicator implements HealthIndicator {

    private final NotificationRepository notificationRepository;

    @Override
    public Health health() {
        try {
            notificationRepository.count();
            return Health.up().build();
        } catch (Exception ex) {
            return Health.down(ex).build();
        }
    }
}
```

---

## 15. Logging

```java
@Slf4j  // Lombok — provides log field
@Service
public class NotificationService {

    public NotificationDto save(NotificationRequest request, HttpHeaders headers) {
        LogFields.withReference(log.atInfo(), request.referenceNumber())
                .log("Saving notification");

        LogFields.withUserId(
                        LogFields.withReference(log.atDebug(), request.referenceNumber()),
                        headers.getFirst("User-Id"))
                .log("Save request received");

        try {
            var result = doSave(request);
            LogFields.withReference(log.atInfo(), result.referenceNumber())
                    .log("Notification saved");
            return result;
        } catch (Exception ex) {
            LogFields.withReference(log.atError(), request.referenceNumber())
                    .addKeyValue(LogFields.ERROR_TYPE, ex.getClass().getName())
                    .addKeyValue(LogFields.ERROR_MESSAGE, ex.getMessage())
                    .log("Failed to save notification");
            throw ex;
        }
    }
}
```

The handler that catches the rethrown exception logs it in full.

Log levels:
- `TRACE` — very fine-grained, never in production
- `DEBUG` — diagnostic detail for troubleshooting
- `INFO` — normal operations (default production level)
- `WARN` — unexpected but handled
- `ERROR` — operation failed, needs attention

### What to log

Support reads these logs to answer "what happened to this notification, this user, this call?". Write every log line for that reader.

**Every branch that changes an outcome logs once, with the ids support searches by.** An outcome-changing branch is a refusal, a redirect, a retry, a fallback, a state switch, or a caught exception that the code carries on past. Log it once, where the decision is made, with the reference number, notification id, user id, port code, dependency and operation, or whichever of these are in scope. For each new `catch`, retry or fallback, ask: which log line tells support this happened, and which ids does it carry? If the answer is "none", add one. A silent retry or fallback is a defect.

**Log where the ids are.** If the place that spots the problem does not hold the id, return the result and log in the caller that does.

Bad, from `PortType` in `trade-imports-reference-data`. The enum warns, but it only holds the traffic value, so support cannot tell which port is affected:

```java
if (type.isEmpty() && REPORTED_UNKNOWN_TRAFFIC.add(stripped)) {
  log.warn("MDM port traffic '{}' is not a known port type; its ports are listed last with no type", stripped);
}
```

Good: `PortType.fromTraffic` returns `Optional.empty()` and does not log. `PortOfEntry(MdmPortOfEntry)`, which holds the port code, logs a fixed message and puts the code and the traffic in `tenant.message`:

```java
this.type = PortType.fromTraffic(mdm.getTraffic()).orElse(null);
if (type == null) {
  LogFields.withTenantMessage(log.atWarn(), NamedValuesText.of("portCode", code, "traffic", mdm.getTraffic()))
      .log("Port has an unknown port type");
}
```

**Pass the throwable.** Give the exception with `setCause`, or as the last argument of a plain call. SLF4J then prints the type, the message, the stack trace and the cause chain. `e.getMessage()` alone drops the type and the cause, and is often null. The rule, and its one exception for a failure that is rethrown and logged in full where it is handled, is the "Log the throwable" bullet in [`code-quality.md`](../../../.claude/rules/code-quality.md) "Logging and errors". "A failure line says why it failed" below shows the exception.

Bad, from `ExternalCallMetrics` in `trade-imports-reference-data` and `trade-imports-dynamics-gateway`:

```java
} catch (RuntimeException e) {
  log.warn("Could not record external call {}/{}: {}", call.dependency(), call.operation(), e.getMessage());
}
```

Good:

```java
} catch (RuntimeException e) {
  LogFields.withTenantMessage(log.atWarn(), NamedValuesText.of("dependency", call.dependency(), "operation", call.operation()))
      .setCause(e)
      .log("Could not record external call");
}
```

**The message is fixed, and the context goes in mapped fields.** [`../logging.md`](../logging.md) says which field holds which context. `EcsEventEncoder` writes the key-value pairs and MDC keys under each prefix [`../logging.md`](../logging.md) "What the Java check cannot see" lists as nested objects, which CDP keeps. It writes any other MDC key flat, and leaves off any other key-value pair, as the next sentences say. `NamedValuesText.of("uploadId", id, "status", status)` writes the `name value, name value` text for `tenant.message`; `LogFields.withReference` adds the notification reference to a line, and `LogFields.withTenantMessage` adds that text; nest them as `LogFields.withTenantMessage(LogFields.withReference(log.atInfo(), reference), NamedValuesText.of(...))`. `EcsEventEncoder` nests the `error.code` key-value pair, on any line. It writes an `error.type`, `error.message` or `error.stack_trace` pair flat on a line with no throwable, and leaves it off a line that has one, because the throwable writes those three. A key-value pair with any other key, such as `error.id`, is not written, and `EcsEventEncoder` reports a warning naming the key through the logback status manager. [`../logging.md`](../logging.md) "What the Java check cannot see" lists every field the encoder leaves off.

**A failure line says why it failed.** `ExternalCallMetrics.measure` catches the exception, records the call as failed and rethrows. A failure line with only a fixed message and the dependency, operation and duration in `event.*` fields says that the call failed but not why. Support sees a failure and cannot tell a timeout from a refusal. Carry the HTTP status, or the exception type when there is no status, into the failure line. If the exception is rethrown and logged in full where it is handled, do not log its stack trace here as well. `ExternalCallRecorder` in every Java backend does this: each line it writes at WARN for a call that threw carries the cause's class name as the key-value pair `error.type` and the cause's message, when it has one, as `error.message`, with no throwable attached. Reference-data's also logs a call the dependency answered with an error status, and that line carries `http.response.status_code` in place of `error.*` (service-observability's `references/LOGGING.md`).

**No request or response bodies, apart from the excerpt below.** Bodies hold personal data (names, addresses) and can be large. Log the status and what the code did with the answer, such as a result count. If a body is the only way to tell two failures apart, log a bounded excerpt that holds no personal data, at WARN, on the failure path only ([`../logging.md`](../logging.md) Rule 6).

Bad, from `AddressLookupClient` in `trade-imports-ins-backend`. Every successful lookup writes the full address list to the log:

```java
log.info("Address lookup answered, status {} body {}", response.getStatusCode().value(), responseBody);
```

Good:

```java
log.atInfo().addKeyValue(LogFields.HTTP_RESPONSE_STATUS_CODE, response.getStatusCode().value()).log("Address lookup answered");
```

`logRefusal` in the same class logs a refusal at WARN with the status and the `WWW-Authenticate` header, and no body.

**Do not test diagnostic log lines.** A test that pins a spike or debugging log line keeps it alive after the spike ends. Test the outcome; if a log line is part of the contract (an audit event, an ECS field), test that in an IT such as `EcsLoggingIT`.

`logback-spring.xml` — switch format by Spring profile:

```xml
<configuration>
  <springProfile name="!local">
    <!-- ECS format for deployed environments. EcsEventEncoder, not EcsEncoder: it writes the
         nested fields CDP's OpenSearch keeps. -->
    <appender name="STDOUT" class="ch.qos.logback.core.ConsoleAppender">
      <encoder class="uk.gov.defra.trade.imports.animals.logging.EcsEventEncoder">
        <serviceName>trade-imports-animals-backend</serviceName>
      </encoder>
    </appender>
  </springProfile>

  <springProfile name="local">
    <!-- Human-readable for local dev -->
    <appender name="STDOUT" class="ch.qos.logback.core.ConsoleAppender">
      <encoder>
        <pattern>%d{HH:mm:ss} %-5level [%X{trace.id}] %logger{36} - %msg%n</pattern>
      </encoder>
    </appender>
  </springProfile>

  <!-- Suppress health check noise -->
  <logger name="org.springframework.web.servlet.DispatcherServlet" level="WARN"/>

  <root level="${LOG_LEVEL:-INFO}">
    <appender-ref ref="STDOUT"/>
  </root>
</configuration>
```

---

## 16. Spring Data MongoDB (brief)

Full reference: `docs/java/spring-data-mongodb.md`.

```java
@Document(collection = "notifications")
@Builder
@Data
public class Notification {

    @Id
    private String id;

    @Indexed(sparse = true, unique = true)
    private String referenceNumber;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
```

```java
public interface NotificationRepository extends MongoRepository<Notification, String> {

    Optional<Notification> findByReferenceNumber(String referenceNumber);

    List<Notification> findAllByReferenceNumberIn(List<String> referenceNumbers);

    boolean existsByReferenceNumber(String referenceNumber);
}
```

---

## 17. HTTP clients (RestClient)

```java
@Configuration
@RequiredArgsConstructor
public class HttpClientConfig {

    private final TraceIdPropagationInterceptor traceInterceptor;

    @Bean
    public RestClient backendRestClient(
            @Value("${app.backend-url}") String baseUrl) {
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestInterceptor(traceInterceptor)
                .defaultHeader("Content-Type", "application/json")
                .build();
    }
}
```

```java
@Service
@RequiredArgsConstructor
public class BackendClient {

    private final RestClient backendRestClient;

    public NotificationDto getNotification(String referenceNumber) {
        return backendRestClient.get()
                .uri("/notifications/{ref}", referenceNumber)
                .retrieve()
                .onStatus(HttpStatusCode::is4xxClientError, (req, res) -> {
                    throw new NotFoundException("Notification not found: " + referenceNumber);
                })
                .body(NotificationDto.class);
    }

    public NotificationDto saveNotification(NotificationRequest request) {
        return backendRestClient.post()
                .uri("/notifications")
                .body(request)
                .retrieve()
                .body(NotificationDto.class);
    }
}
```

Prefer `RestClient` (Spring 6.1+). Do not use `RestTemplate` for new code.

---

## 18. OpenAPI (brief)

Full reference: `docs/java/openapi-springdoc.md`.

```java
@Tag(name = "Notifications", description = "Manage import notifications")
@RestController
public class NotificationController {

    @Operation(summary = "Get all notifications")
    @ApiResponse(responseCode = "200", description = "Notifications retrieved")
    @GetMapping("/notifications")
    public List<NotificationDto> findAll() { ... }
}
```

---

## 19. Micrometer metrics

Every metric is a Micrometer meter, and `EmfMeterRegistry` publishes them all to CloudWatch with each meter's tags as its dimensions. The rule, the classes to copy, the allowlist and the tests are in `.claude/skills/service-observability/references/METRICS.md` → "Publish (Java, Spring Boot)". Follow it; this section only shows the shape.

`MetricsConfig` creates the registry when `aws.emf.enabled` is true (section 9), and holds the aspects `@Timed` and `@Counted` need:

```java
@Configuration
public class MetricsConfig {

    @Bean
    @ConditionalOnProperty(name = "aws.emf.enabled", havingValue = "true")
    EmfMeterRegistry emfMeterRegistry(
            @Value("${aws.emf.namespace}") String namespace,
            @Value("${aws.emf.step}") Duration step,
            @Value("${aws.emf.environment:}") String environment) { ... }

    @Bean
    TimedAspect timedAspect(MeterRegistry meterRegistry) {
        return new TimedAspect(meterRegistry);
    }

    @Bean
    CountedAspect countedAspect(MeterRegistry registry) {
        return new CountedAspect(registry);
    }
}
```

`@Timed` on controller/service methods:
```java
@Timed("controller.notification.save.time")
public NotificationDto save(NotificationRequest request, HttpHeaders headers) { ... }
```

A business metric is a meter, tagged by its dimension:
```java
public void countChange(Change change) {
    Counter.builder("address.change")
        .tag("change", change.name().toLowerCase(Locale.ROOT))
        .register(meterRegistry)
        .increment();
}
```

Calls to MongoDB and SNS are recorded at the transport, not in the calling class: MongoDB by `MongoCallRecorder`, the driver's `CommandListener`, and SNS by `AwsCallRecorder`, an AWS SDK `ExecutionInterceptor`. Do not time them by hand. An S3 download is the exception: `S3DocumentService.streamToOutput` times its `get-object` call itself, summing the time spent in `getObject` and in each read of the body and leaving out the writes to the client, because a streamed body is still being read after the SDK call has returned. For the design, see the backend's `docs/design-notes.md` ("Metrics and dependency calls").

Each metric name goes on the allowlist (`management.metrics.enable` in `application.yml`), or its meter publishes nothing.

---

## 20. Testing

Full reference: `docs/java/testing/unit.md` and `docs/java/testing/integration.md`.

Key pattern — Testcontainers `@DynamicPropertySource`:

```java
@SpringBootTest
@Testcontainers
class NotificationServiceIT {

    @Container
    static MongoDBContainer mongo = new MongoDBContainer("mongo:7");

    @DynamicPropertySource
    static void mongoProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.data.mongodb.uri", mongo::getReplicaSetUrl);
    }
}
```

---

## 21. Project conventions

| Convention | Value |
|-----------|-------|
| Base package | `uk.gov.defra.trade.imports.animals` |
| Java version | Java 25 (Amazon Corretto) |
| Spring Boot | 3.5.x |
| Build tool | Maven |
| Coverage minimum | 65% (JaCoCo enforced in `verify`) |
| HTTP port | 8085 |
| Shutdown | Graceful (`server.shutdown=graceful`) |
| Proxy headers | `server.forward-headers-strategy=framework` |

**Lombok annotations to use:**

| Annotation | Purpose |
|-----------|---------|
| `@RequiredArgsConstructor` | Constructor injection |
| `@Slf4j` | Provides `log` field |
| `@Builder` | Builder pattern |
| `@Data` | Getters + setters + equals + hashCode (use on mutable entities) |
| `@Value` | Immutable value class (all fields final) |
| `@With` | Generates `withX()` copy methods |

**Error type URI convention:** `/problems/{problem-type}` (e.g. `/problems/not-found`, `/problems/validation-error`)

---

## 22. Maven — coordinated dependency versions via BOMs

Spring Boot's `spring-boot-starter-parent` already imports a curated BOM for Spring/Jackson/etc. For dependency families *outside* Spring (AWS SDK, Spring Cloud, Testcontainers), import their BOM in `dependencyManagement` rather than pinning each artifact's `<version>` separately. A BOM keeps every artifact in the family at a compatible version.

```xml
<dependencyManagement>
    <dependencies>
        <!-- AWS SDK v2 — one BOM, every aws-sdk dep stays consistent -->
        <dependency>
            <groupId>software.amazon.awssdk</groupId>
            <artifactId>bom</artifactId>
            <version>${aws.sdk.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>

        <!-- Spring Cloud — manages spring-cloud-starter-* artifacts -->
        <dependency>
            <groupId>org.springframework.cloud</groupId>
            <artifactId>spring-cloud-dependencies</artifactId>
            <version>${spring.cloud.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <!-- No <version> — comes from the BOM -->
    <dependency>
        <groupId>software.amazon.awssdk</groupId>
        <artifactId>s3</artifactId>
    </dependency>
    <dependency>
        <groupId>software.amazon.awssdk</groupId>
        <artifactId>sts</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.cloud</groupId>
        <artifactId>spring-cloud-starter-openfeign</artifactId>
    </dependency>
</dependencies>
```

**Why it matters.** Manual per-artifact versions drift — one upgrade leaves siblings on incompatible versions, surfacing as `NoSuchMethodError`/`LinkageError` at runtime. A single BOM property bumps all family members atomically.