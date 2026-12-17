# EUDPA-808: Structured ECS logging across all services

## Metadata
- **Type:** Task
- **Status:** In Dev
- **Priority:** Lowest
- **Labels:** technicalImprovement
- **Parent:** EUDPA-144
- **Assignee:** Amir Naveed

## Description

<p><b>We need to</b> move every log line in our frontends and backends to ECS fields that CDP's log schema keeps.<br/>
<b>So that</b> we can see, filter, group and count log lines in OpenSearch by notification, organisation and user.</p>

<h3><a name="Background"></a>Background</h3>

<p>A useful log line says what happened, to what, and for whom, so it can be filtered, grouped and counted. That needs a fixed message, with the context in <a href="https://www.elastic.co/docs/reference/ecs" class="external-link" rel="nofollow noreferrer">ECS</a> fields the platform keeps.</p>

<p>Our logging today doesn't do this. We put context either:</p>

<ul>
	<li>in fields we named ourselves, which CDP drops because they're not in its <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging.md#current-streamlined-ecs-schema-on-cdp" class="external-link" rel="nofollow noreferrer">log schema table</a> (each field needs its own index, so the schema can't take every service's own)</li>
	<li>in the message text, which can't be grouped or counted</li>
</ul>


<p>See <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging.md" class="external-link" rel="nofollow noreferrer">Logging</a> in the CDP docs.</p>

<p>The CDP team <a href="https://defra-digital-team.slack.com/archives/C05UJ3SE5C6/p1793794817047329?thread_ts=1793793796.531659&amp;cid=C05UJ3SE5C6" class="external-link" rel="nofollow noreferrer">explained in Slack</a> why the schema stays generic, and that they'll add fields only if they meet their conditions. They suggest the <tt>event.*</tt> fields for app-specific data, as many teams already do, since they're generic.</p>

<h3><a name="Loggingexamples"></a>Logging examples</h3>

<p><b>Scenario:</b> a user tries to read another organisation's notification, and the backend refuses. To investigate, we need to know which notification, which organisation and which user, so the context matters.</p>

<p>Here is the frontend's log line for it, written four ways. The backends must log the equivalent line the same way, in the same mapped fields.</p>

<p><b>1. No context.</b> CDP shows something was refused, but not what or by whom.</p>

<div class="code panel" style="border-width: 1px;"><div class="codeContent panelContent">
<pre class="code-javascript">logger.warn(<span class="code-quote">'Backend refused fulfilment read'</span>)</pre>
</div></div>

<p><b>2. Context in our own fields (what the frontends mostly do today).</b> CDP drops <tt>journeyId</tt> and <tt>organisationId</tt>, so it shows the same as 1.</p>

<div class="code panel" style="border-width: 1px;"><div class="codeContent panelContent">
<pre class="code-javascript">logger.warn({ journeyId, organisationId }, <span class="code-quote">'Backend refused fulfilment read'</span>)</pre>
</div></div>

<p><b>3. Context in the message text (the pattern the backends mostly use today).</b> It can be searched as text, but every line differs, so lines can't be filtered, grouped or counted.</p>

<div class="code panel" style="border-width: 1px;"><div class="codeContent panelContent">
<pre class="code-javascript">logger.warn(<span class="code-quote">`Backend refused fulfilment read <span class="code-keyword">for</span> notification ${journeyId}, organisation ${organisationId}`</span>)</pre>
</div></div>

<p><b>4. Context in schema fields.</b> CDP keeps every field, so lines can be filtered, grouped and counted. The fields shown illustrate the shape only, not which fields to use (for example, <tt>tenant.id</tt> may not be the right home for <tt>organisationId</tt>). AC 1 decides that.</p>

<div class="code panel" style="border-width: 1px;"><div class="codeContent panelContent">
<pre class="code-javascript">logger.warn(
  {
    event: { action: <span class="code-quote">'fulfilment-read'</span>, outcome: <span class="code-quote">'failure'</span>, reason: <span class="code-quote">'Notification belongs to another organisation'</span>, reference: journeyId },
    tenant: { id: organisationId },
    user: { id: userId }
  },
  <span class="code-quote">'Backend refused fulfilment read'</span>
)</pre>
</div></div>

<h3><a name="Scope"></a>Scope</h3>

<ul>
	<li><b>Frontends (Node.js):</b> <tt>trade-imports-animals-frontend</tt>, <tt>trade-imports-animals-admin</tt>, <tt>trade-imports-plants-frontend</tt>, <tt>trade-imports-ins-frontend</tt></li>
	<li><b>Services (Node.js):</b> <tt>trade-imports-routing-proxy</tt></li>
	<li><b>Backends (Java):</b> <tt>trade-imports-animals-backend</tt>, <tt>trade-imports-plants-backend</tt>, <tt>trade-imports-ins-backend</tt>, <tt>trade-imports-address-book</tt>, <tt>trade-imports-reference-data</tt>, <tt>trade-imports-dynamics-gateway</tt></li>
	<li><b>Workspace:</b> the new mapping guide, house rules, AI skills and any other logging guides</li>
	<li><b>Out of scope:</b> the stubs (<tt>trade-imports-stub</tt>, <tt>trade-imports-defra-id-stub</tt>), the tests repos and the plants prototype</li>
	<li><b>Related tickets:</b>
	<ul>
		<li><a href="https://eaflood.atlassian.net/browse/EUDPA-727#icft=EUDPA-727" class="external-link" rel="nofollow noreferrer">EUDPA-727</a> replaces the animals admin with an INS admin service. If it lands first, the INS admin service is in scope instead.</li>
		<li><a href="https://eaflood.atlassian.net/browse/EUDPA-848#icft=EUDPA-848" class="external-link" rel="nofollow noreferrer">EUDPA-848</a> renames <tt>journeyId</tt> to <tt>referenceNumber</tt> in the frontends. If it lands first, use <tt>referenceNumber</tt> in the new log lines.</li>
	</ul>
	</li>
</ul>


<h3><a name="Acceptancecriteria"></a>Acceptance criteria</h3>

<div class='table-wrap'>
<table class='confluenceTable'><tbody>
<tr>
<th class='confluenceTh'><b>#</b></th>
<th class='confluenceTh'><b>AC</b></th>
</tr>
<tr>
<td class='confluenceTd'>1</td>
<td class='confluenceTd'>The CDP log schema is analysed, and each piece of context we log (such as notification, organisation and user) is mapped to a field in it</td>
</tr>
<tr>
<td class='confluenceTd'>2</td>
<td class='confluenceTd'>The mapping lives in one language-neutral guide in the workspace (for example, <tt>docs/best-practices/logging.md</tt>)</td>
</tr>
<tr>
<td class='confluenceTd'>3</td>
<td class='confluenceTd'>House rules, AI skills and any other logging guides point to the mapping guide, and no longer tell us to use fields outside the log schema</td>
</tr>
<tr>
<td class='confluenceTd'>4</td>
<td class='confluenceTd'>In the frontends (and Node.js services) in scope, every log line that has context carries it only in the mapped fields</td>
</tr>
<tr>
<td class='confluenceTd'>5</td>
<td class='confluenceTd'>In the backends in scope, every log line that has context carries it only in the mapped fields</td>
</tr>
<tr>
<td class='confluenceTd'>6</td>
<td class='confluenceTd'>Each service in scope runs sample log lines through <tt>@defra/cdp-log-pipeline</tt> (in a test for the Node.js services, in the build or CI for the Java backends), so a change that breaks the logging fails the build</td>
</tr>
<tr>
<td class='confluenceTd'>7</td>
<td class='confluenceTd'>Equivalent services in each domain log consistently: the animals and plants backends, for example, log the same event with the same message and fields</td>
</tr>
<tr>
<td class='confluenceTd'>8</td>
<td class='confluenceTd'>Log lines identify users and organisations only by ID, with no personal or sensitive data such as names, contact details or credentials</td>
</tr>
<tr>
<td class='confluenceTd'>9</td>
<td class='confluenceTd'>Log lines from each service show their fields in OpenSearch in a CDP environment, and none reach <tt>cdp-broken-logs</tt></td>
</tr>
</tbody></table>
</div>


<h3><a name="SuggestedAIapproach"></a>Suggested AI approach</h3>

<p>One way to do this with our AI skills. Steps 1 and 2 are needed anyway (AC 1 to AC 3). How you do the rest is up to you: the acceptance criteria are what must be met.</p>

<ol>
	<li>Map our log context to the fields in the <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging-json-schema.md" class="external-link" rel="nofollow noreferrer">log schema JSON</a>, and write the mapping guide (AC 1, AC 2).</li>
	<li>Point the other guides, house rules and AI skills at it (AC 3).</li>
	<li>Use the skills to update one frontend and one backend, and add the log pipeline check to each (AC 6). Run the tests, and <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/check-logs-locally.md" class="external-link" rel="nofollow noreferrer">check their logs locally</a> with <tt>@defra/cdp-log-pipeline</tt>. Refine the guide and skills if needed.</li>
	<li>Update the remaining frontends, services and backends the same way.</li>
	<li>Once each service is deployed, check its logs in OpenSearch (AC 9).</li>
</ol>


<h3><a name="Technotes"></a>Tech notes</h3>

<div class="panel" style="background-color: #eae6ff;border-width: 1px;"><div class="panelContent" style="background-color: #eae6ff;">
<ul>
	<li>If AC 1 finds context with no suitable field in the log schema, request one in <a href="https://defra-digital-team.slack.com/archives/C05UJ3SE5C6/" class="external-link" rel="nofollow noreferrer">#cdp-support</a> on Slack. Check it meets their conditions first (see Background).</li>
	<li>Each field must have the form (nested or flat) and type CDP expects, or CDP drops it or rejects the whole line. The <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging-json-schema.md" class="external-link" rel="nofollow noreferrer">log schema JSON</a> lists the fields and types; the <tt>cdp-log-pipeline</tt> <a href="https://github.com/DEFRA/cdp-libraries/tree/main/packages/cdp-log-pipeline" class="external-link" rel="nofollow noreferrer">README</a> explains the form rules and why.</li>
	<li>If a service's logs don't show, see <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging.md#finding-missing-logs" class="external-link" rel="nofollow noreferrer">Finding "missing" logs</a>.</li>
	<li>The standard Java ECS encoder writes fields flat, so the backends need a custom encoder to nest them. Some already have one (<tt>EcsEventEncoder</tt>, for <tt>event.*</tt> only), which could be extended and shared.</li>
	<li>Backends only know the user and organisation if the frontend sends them.</li>
	<li>The user's ID is likely the actor ID from <tt>buildActor</tt>, not the user's name or email: the Defra ID <tt>contactId</tt> for traders, or the Entra object ID (<tt>sub</tt>) for internal users. If personal data reaches the logs, see <a href="https://github.com/DEFRA/cdp-documentation/blob/main/how-to/pii-exposure-in-logs.md" class="external-link" rel="nofollow noreferrer">PII exposure in logs</a>.</li>
	<li>For how ECS fields are meant to be used, see the <a href="https://www.elastic.co/docs/reference/ecs/ecs-guidelines" class="external-link" rel="nofollow noreferrer">ECS guidelines</a>. Where they differ from CDP's log schema, CDP's schema wins.</li>
</ul>
</div></div>

## Acceptance Criteria

<!-- Extract from description above - look for "AC:", "Acceptance Criteria:", numbered lists, Given/When/Then -->

## Comments (2)

### Martyn Nevers (2026-11-16)
Slack:

* [Initial Logging Thread|https://defra-digital-team.slack.com/archives/C0AHJCN3RQF/p1794583997062319]
* [Backlog Refinement Thread|https://defra-digital-team.slack.com/archives/C0ALWB064Q3/p1794846658784609]

### Amir Naveed (2026-12-08)
h4. What shipped
0 scenarios in 0 domains, each linked to its specification.

## Confluence References


