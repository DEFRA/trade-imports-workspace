import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import { loadDependencySets } from '../deps/dependency-sets.js'
import { TimError } from '../errors.js'
import { run } from '../exec/exec.js'
import {
  AUDIT_CONFIG_FILE,
  BLOCKED_MARKER,
  advisoriesOf,
  allowlistNotesOf,
  allowlistOf,
  baselineExitCodeOf,
  checkFixes,
  classifyAudit,
  isGhsaId,
  jqText,
  lastInstallableFixOf,
  summariseAudit,
  thresholdOf,
  utcDayAfterDays,
  utcDayAfterMonths,
  utcDayOf,
  utcStampOf,
  withAllowlistEntry,
  withAllowlistRecord,
  withoutAllowlistEntries,
  withoutAllowlistRecords
} from './audit-rules.js'
import { isFolder, runFolder } from './state.js'

const BASELINE_USAGE =
  'Usage: tim npm audit baseline --run-id TICKET --repo REPO [--label LABEL] [--repo-path PATH]'
const ALLOW_USAGE =
  'Usage: tim npm audit allow --run-id TICKET --repo REPO --ghsa GHSA-xxxx-xxxx-xxxx --reason "..." --owner "Name" (--expiry-days N [--blocked-by "parent pins the vulnerable range"] | --until-installable) [--stage N] [--repo-path PATH]'
const FORGET_USAGE =
  'Usage: tim npm audit forget --run-id TICKET --repo REPO --ghsa GHSA [--ghsa GHSA ...]'
const REMOVE_USAGE =
  'Usage: tim npm audit remove --run-id TICKET --repo REPO --ghsa GHSA [--ghsa GHSA ...] [--repo-path PATH]'

/**
 * @param {string} workspaceRoot
 * @param {string} runId
 * @param {string} repo
 * @returns {string} The folder a run keeps one repo's audit state in
 */
export const auditStateFolder = (workspaceRoot, runId, repo) =>
  join(runFolder(workspaceRoot, runId), repo)

/**
 * The repo checkout with every symlink resolved: `repoPath` when given,
 * else `repos/<repo>`.
 *
 * @param {{workspaceRoot: string, repo: string, repoPath?: string}} target
 * @returns {string}
 * @throws {TimError} USAGE when the checkout is not a folder
 */
export const resolveRepoCheckout = ({ workspaceRoot, repo, repoPath }) => {
  const path = repoPath || join(workspaceRoot, 'repos', repo)
  if (!isFolder(path)) throw new TimError('USAGE', `Repo not found: ${path}`)
  return realpathSync(path)
}

const readAuditConfig = (checkout) => {
  const path = join(checkout, AUDIT_CONFIG_FILE)
  if (!existsSync(path)) {
    throw new TimError(
      'USAGE',
      `No ${AUDIT_CONFIG_FILE} in ${checkout}. Adopt audit-ci first.`
    )
  }
  const unreadable = new TimError(
    'USAGE',
    `${path} is not comment-free JSON with an allowlist array. Remove any comments so jq can read it.`
  )
  try {
    const config = JSON.parse(readFileSync(path, 'utf8'))
    if (!Array.isArray(config?.allowlist)) throw unreadable
    return { path, config }
  } catch {
    throw unreadable
  }
}

const parsedReportOf = (text) => {
  try {
    const report = JSON.parse(text)
    const { vulnerabilities } = report ?? {}
    const isReport =
      typeof vulnerabilities === 'object' &&
      vulnerabilities !== null &&
      !Array.isArray(vulnerabilities)
    return isReport ? report : null
  } catch {
    return null
  }
}

const readLockfile = (checkout) => {
  const path = join(checkout, 'package-lock.json')
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
}

const registryReader =
  ({ checkout, runCommand, warn }) =>
  async (packageName) => {
    const result = await runCommand(
      'npm',
      ['view', packageName, 'versions', '--json'],
      { cwd: checkout }
    )
    if (result.exitCode !== 0) {
      if (result.stderr) warn(result.stderr)
      throw new Error(`npm view ${packageName} failed`)
    }
    const versions = JSON.parse(result.stdout)
    return Array.isArray(versions) ? versions : [versions]
  }

const checkFixesInRegistry = async (advisories, context, failureMessage) => {
  try {
    return await checkFixes(advisories, {
      lock: readLockfile(context.checkout),
      publishedVersionsOf: registryReader(context)
    })
  } catch (error) {
    throw new TimError('NETWORK', failureMessage, error)
  }
}

const firstLinesOf = (text, count) =>
  text.split('\n').slice(0, count).join('\n').replace(/\n$/, '')

const noReportError = ({ repo, exitCode, errorLog, stderr }) =>
  new TimError(
    'NETWORK',
    [
      `audit-ci did not produce an npm audit report for ${repo} (exit ${exitCode}).`,
      `Is audit-ci installed (npm ci) and the registry reachable? stderr: ${errorLog}`,
      ...(stderr ? [firstLinesOf(stderr, 20)] : [])
    ].join('\n')
  )

const runAuditCi = async ({ checkout, config, runCommand }) => {
  const configFolder = mkdtempSync(join(tmpdir(), 'tim-audit-ci-'))
  const fullJsonReportConfig = join(configFolder, AUDIT_CONFIG_FILE)
  writeFileSync(
    fullJsonReportConfig,
    jqText({ ...config, 'report-type': 'full', 'output-format': 'json' })
  )
  try {
    return await runCommand(
      'npx',
      ['--no-install', 'audit-ci', '--config', fullJsonReportConfig],
      { cwd: checkout, stripFinalNewline: false }
    )
  } finally {
    rmSync(configFolder, { recursive: true, force: true })
  }
}

const fileSafeLabelOf = (label) => label.replace(/[^A-Za-z0-9._-]/g, '_')

const ignoreLine = () => undefined

/**
 * Runs the repo's audit-ci check (`npx --no-install audit-ci` with its
 * audit-ci.jsonc settings and a full JSON report, from a copy of that
 * config in a temporary folder that it deletes afterwards; the repo's file
 * is not changed), saves the npm audit report, its stderr and a summary
 * under the run's state folder, and asks the registry whether each
 * advisory at the threshold has a fixed version.
 *
 * @param {object} request
 * @param {string} request.workspaceRoot
 * @param {string} request.runId
 * @param {string} request.repo
 * @param {string} [request.label='baseline'] - Names the saved files; anything outside `[A-Za-z0-9._-]` becomes `_`
 * @param {string} [request.repoPath] - Audit this checkout instead of `repos/<repo>`
 * @param {Date} [request.now]
 * @param {typeof run} [request.runCommand]
 * @param {(line: string) => void} [request.warn]
 * @returns {Promise<object>} The summary, from `summariseAudit`
 * @throws {TimError} USAGE for a missing option, repo or config; NETWORK when audit-ci gives no report or the registry cannot be asked
 */
export const runAuditBaseline = async ({
  workspaceRoot,
  runId,
  repo,
  label = 'baseline',
  repoPath,
  now = new Date(),
  runCommand = run,
  warn = ignoreLine
}) => {
  const safeLabel = fileSafeLabelOf(label ?? '')
  if (!runId || !repo || !safeLabel) throw new TimError('USAGE', BASELINE_USAGE)
  const checkout = resolveRepoCheckout({ workspaceRoot, repo, repoPath })
  const { config } = readAuditConfig(checkout)
  const stateFolder = auditStateFolder(workspaceRoot, runId, repo)
  mkdirSync(stateFolder, { recursive: true })
  const fileStem = join(stateFolder, `audit.${repo}.${safeLabel}`)
  const snapshot = `${fileStem}.json`
  const errorLog = `${fileStem}.stderr.log`

  const auditCi = await runAuditCi({ checkout, config, runCommand })
  writeFileSync(snapshot, auditCi.stdout)
  writeFileSync(errorLog, auditCi.stderr)
  const report = parsedReportOf(auditCi.stdout)
  if (!report) {
    throw noReportError({
      repo,
      exitCode: auditCi.exitCode,
      errorLog,
      stderr: auditCi.stderr
    })
  }

  const allowlist = allowlistOf(config, utcDayOf(now))
  const classified = classifyAudit({
    advisories: advisoriesOf(report),
    allowlist,
    threshold: thresholdOf(config)
  })
  const toCheck = classified.advisories.map(
    ({ ghsa, package: name, ranges }) => ({
      ghsa,
      package: name,
      ranges
    })
  )
  const fixRows =
    toCheck.length === 0
      ? []
      : await checkFixesInRegistry(
          toCheck,
          { checkout, runCommand, warn },
          'Could not check the registry for fixed versions (npm view failed).'
        )
  const summary = summariseAudit({
    repo,
    label: safeLabel,
    green: auditCi.exitCode === 0,
    classified,
    fixRows,
    allowlist,
    snapshot
  })
  writeFileSync(`${fileStem}.summary.json`, jqText(summary))

  const failingCount = summary.failing.length
  if ((auditCi.exitCode === 0) !== (failingCount === 0)) {
    warn(
      `Warning: audit-ci exit ${auditCi.exitCode} disagrees with ${failingCount} failing advisories found here. Check ${errorLog}.`
    )
  }
  return summary
}

const ALLOW_REQUIRED = [
  ['run-id', 'runId'],
  ['repo', 'repo'],
  ['ghsa', 'ghsa'],
  ['reason', 'reason'],
  ['owner', 'owner']
]

const checkUntilInstallableOptions = ({ expiryDays, blockedBy }) => {
  if (expiryDays || blockedBy) {
    throw new TimError(
      'USAGE',
      `--until-installable sets the expiry and what blocks the fix itself. Leave out --expiry-days and --blocked-by.\n${ALLOW_USAGE}`
    )
  }
}

const checkAllowOptions = (request) => {
  const required = request.untilInstallable
    ? ALLOW_REQUIRED
    : [...ALLOW_REQUIRED, ['expiry-days', 'expiryDays']]
  const missing = required.find(([, key]) => !request[key])
  if (missing) {
    throw new TimError('USAGE', `Missing --${missing[0]}\n${ALLOW_USAGE}`)
  }
  const { ghsa, expiryDays, stage = '', reason } = request
  if (!isGhsaId(ghsa)) {
    throw new TimError(
      'USAGE',
      `--ghsa must look like GHSA-xxxx-xxxx-xxxx (lower case): ${ghsa}`
    )
  }
  if (request.untilInstallable) {
    checkUntilInstallableOptions(request)
  } else if (!/^[1-9][0-9]*$/.test(expiryDays)) {
    throw new TimError(
      'USAGE',
      '--expiry-days must be a whole number of days, 1 or more'
    )
  }
  if (stage && !/^[0-9]+$/.test(stage)) {
    throw new TimError('USAGE', '--stage must be a number')
  }
  if (reason.includes('Owner:') || reason.includes(BLOCKED_MARKER)) {
    throw new TimError(
      'USAGE',
      `--reason must not contain 'Owner:' or '${BLOCKED_MARKER}'. Pass them as --owner and --blocked-by.`
    )
  }
}

const checkExpiryWithinThreeMonths = (now, expiry, nextStep) => {
  const limit = utcDayAfterMonths(now, 3)
  if (expiry > limit) {
    throw new TimError(
      'REFUSED',
      `Refusing: expiry ${expiry} is more than 3 months away (latest allowed ${limit}). ${nextStep}`
    )
  }
  return expiry
}

const npmAuditAdvisories = async ({ checkout, runCommand }) => {
  const audit = await runCommand('npm', ['audit', '--json'], { cwd: checkout })
  const report = parsedReportOf(audit.stdout)
  if (!report) {
    throw new TimError(
      'NETWORK',
      `npm audit did not produce a report in ${checkout}. Is the registry reachable?`
    )
  }
  return advisoriesOf(report)
}

const reportedAdvisory = async ({ checkout, repo, ghsa, runCommand }) => {
  const advisories = await npmAuditAdvisories({ checkout, runCommand })
  const advisory = advisories.find((row) => row.ghsa === ghsa)
  if (!advisory) {
    throw new TimError(
      'REFUSED',
      `Refusing: ${ghsa} is not in ${repo}'s current audit. Nothing to allowlist.`
    )
  }
  return advisory
}

const allowlistKindOf = ({ fix, ghsa, blockedBy, warn }) => {
  if (fix.fixed_version !== null) {
    if (!blockedBy) {
      const fixes = fix.fixes
        .map(({ installed, fixed }) => `${installed} -> ${fixed}`)
        .join(', ')
      throw new TimError(
        'REFUSED',
        `Refusing: ${ghsa} (${fix.package}) has a fixed version (${fixes}).\nTake the fix. If a parent package stops you, pass --blocked-by naming it.`
      )
    }
    return { kind: 'fix_blocked_upstream', recordedBlockedBy: blockedBy }
  }
  if (blockedBy) {
    warn(
      `Note: ${ghsa} has no fixed version, so --blocked-by is not recorded (kind no_fix).`
    )
  }
  return { kind: 'no_fix', recordedBlockedBy: '' }
}

const readAllowlistState = (path, { runId, repo }) =>
  existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8'))
    : { ticket: runId, repo, entries: [] }

const allowanceForExpiryDays = async (context) => {
  const { checkout, repo, ghsa, expiryDays, blockedBy, now, runCommand } =
    context
  const expiry = checkExpiryWithinThreeMonths(
    now,
    utcDayAfterDays(now, Number(expiryDays)),
    'Use a smaller --expiry-days.'
  )
  const advisory = await reportedAdvisory({ checkout, repo, ghsa, runCommand })
  const [fix] = await checkFixesInRegistry(
    [{ ghsa, package: advisory.package, ranges: advisory.ranges }],
    context,
    `Could not check the registry for a fixed version of ${advisory.package} (npm view failed).`
  )
  const { kind, recordedBlockedBy } = allowlistKindOf({
    fix,
    ghsa,
    blockedBy,
    warn: context.warn
  })
  return {
    advisory,
    kind,
    blockedBy: recordedBlockedBy,
    fixedVersion: fix.fixed_version ?? '',
    expiry
  }
}

const utcMinuteOf = (instant) =>
  `${instant.toISOString().slice(0, 16).replace('T', ' ')} UTC`

const fixedReleaseOf = async ({ advisory, checkout, repo, ghsa, registry }) => {
  const publishTimes = await registry.publishTimes(advisory.package)
  const [fix] = await checkFixes(
    [{ ghsa, package: advisory.package, ranges: advisory.ranges }],
    {
      lock: readLockfile(checkout),
      publishedVersionsOf: async () => Object.keys(publishTimes)
    }
  )
  if (fix.fixes.length === 0) {
    throw new TimError(
      'REFUSED',
      `Refusing: ${ghsa} (${advisory.package}) has no fixed release above the versions ${repo} installs, so there is no date it can be installed. Use --expiry-days instead.`
    )
  }
  const unfixedVersions = fix.vulnerable.filter(
    (version) => !fix.fixes.some(({ installed }) => installed === version)
  )
  if (unfixedVersions.length > 0) {
    throw new TimError(
      'REFUSED',
      `Refusing: ${ghsa} (${advisory.package}) has no fixed release above ${unfixedVersions.join(', ')}, which ${repo} installs, so there is no date every installed version can be fixed. Use --expiry-days instead.`
    )
  }
  return { fix, publishTimes }
}

const checkNotYetInstallable = ({
  release,
  packageName,
  cooldownDays,
  now
}) => {
  if (release.installableAt <= now) {
    throw new TimError(
      'REFUSED',
      `Refusing: ${packageName} ${release.version} was published ${utcMinuteOf(release.publishedAt)} and cleared the ${cooldownDays}-day npm cooldown ${utcMinuteOf(release.installableAt)}. Bump ${packageName} instead.`
    )
  }
}

const checkNotExtendingEntry = ({ config, ghsa, repo, expiry, now }) => {
  const existing = allowlistOf(config, utcDayOf(now)).find(
    (row) => row.id === ghsa && typeof row.expiry === 'string'
  )
  if (existing && existing.expiry <= expiry) {
    throw new TimError(
      'REFUSED',
      `Refusing: ${repo} already allowlists ${ghsa} until ${existing.expiry}, and --until-installable never extends an entry. Ask a person whether to renew it with --expiry-days.`
    )
  }
}

const allowanceUntilInstallable = async (context) => {
  const { workspaceRoot, checkout, repo, ghsa, now, runCommand } = context
  const { cooldownDays } = loadDependencySets(workspaceRoot).defaults
  const advisory = await reportedAdvisory({ checkout, repo, ghsa, runCommand })
  const { fix, publishTimes } = await fixedReleaseOf({ ...context, advisory })
  const release = lastInstallableFixOf({
    fixes: fix.fixes,
    ranges: advisory.ranges,
    publishTimes,
    cooldownDays
  })
  checkNotYetInstallable({
    release,
    packageName: advisory.package,
    cooldownDays,
    now
  })
  const expiry = checkExpiryWithinThreeMonths(
    now,
    utcDayAfterDays(release.installableAt, 1),
    `${advisory.package} ${release.version} cannot be installed until ${utcMinuteOf(release.installableAt)}. Ask a person what to do.`
  )
  checkNotExtendingEntry({ ...context, expiry })
  return {
    advisory,
    kind: 'fix_blocked_upstream',
    blockedBy: `npm min-release-age (${cooldownDays} days): ${advisory.package} ${release.version} cannot be installed until ${utcMinuteOf(release.installableAt)}`,
    fixedVersion: release.version,
    expiry
  }
}

/**
 * Writes or renews one allowlist entry in the repo's audit-ci.jsonc,
 * `{"GHSA-…": {"active": true, "notes": "<reason>. Owner: <owner>", "expiry": "YYYY-MM-DD"}}`,
 * and records it in the run's allowlist.<repo>.json. It refuses an expiry
 * more than 3 calendar months away, a GHSA the repo's audit does not
 * report, and an advisory with a fixed version unless `blockedBy` names
 * what stops the repo taking it.
 *
 * With `untilInstallable`, the entry lasts until the fix clears the npm
 * cooldown (`defaults.cooldownDays` in config/dependency-sets.json): it
 * expires on the UTC day after the day the fix becomes installable, and
 * names that cooldown as what blocks the fix. It then also refuses a fix that has cleared the
 * cooldown, an advisory with no fixed release above every vulnerable
 * version the repo installs, and an entry it would extend.
 *
 * @param {object} request
 * @param {string} request.workspaceRoot
 * @param {string} request.runId
 * @param {string} request.repo
 * @param {string} request.ghsa
 * @param {string} request.reason
 * @param {string} request.owner
 * @param {string} [request.expiryDays] - Whole days, 1 or more; required without `untilInstallable`
 * @param {string} [request.blockedBy]
 * @param {boolean} [request.untilInstallable] - Leave out `expiryDays` and `blockedBy` with it
 * @param {string} [request.stage] - Digits
 * @param {string} [request.repoPath]
 * @param {Date} [request.now]
 * @param {typeof run} [request.runCommand]
 * @param {(line: string) => void} [request.warn]
 * @param {{publishTimes: (name: string) => Promise<Record<string, string>>}} [request.registry] - Asked for publish times with `untilInstallable`
 * @returns {Promise<{repo: string, kind: 'no_fix' | 'fix_blocked_upstream', entry: object}>}
 * @throws {TimError} USAGE for a bad option, repo or config; REFUSED for a refusal; NETWORK when npm audit or the registry gives no answer; NOT_FOUND or PARSE for a missing or malformed config/dependency-sets.json
 */
export const allowAdvisory = async (request) => {
  const {
    workspaceRoot,
    runId,
    repo,
    ghsa,
    reason,
    owner,
    blockedBy = '',
    stage = '',
    repoPath,
    now = new Date(),
    runCommand = run,
    warn = ignoreLine
  } = request
  checkAllowOptions(request)
  const checkout = resolveRepoCheckout({ workspaceRoot, repo, repoPath })
  const { path: configPath, config } = readAuditConfig(checkout)
  const context = {
    ...request,
    blockedBy,
    checkout,
    config,
    now,
    runCommand,
    warn
  }
  const allowance = request.untilInstallable
    ? await allowanceUntilInstallable({
        ...context,
        registry: request.registry ?? createNpmRegistryClient()
      })
    : await allowanceForExpiryDays(context)
  const { advisory, kind, expiry } = allowance
  const notes = allowlistNotesOf({
    reason,
    blockedBy: allowance.blockedBy,
    owner
  })
  const entry = { [ghsa]: { active: true, notes, expiry } }
  writeFileSync(configPath, jqText(withAllowlistEntry(config, ghsa, entry)))

  const stateFolder = auditStateFolder(workspaceRoot, runId, repo)
  mkdirSync(stateFolder, { recursive: true })
  const statePath = join(stateFolder, `allowlist.${repo}.json`)
  const state = readAllowlistState(statePath, { runId, repo })
  const recorded = withAllowlistRecord(state, {
    ghsa,
    packageName: advisory.package,
    kind,
    blockedBy: allowance.blockedBy,
    fixedVersion: allowance.fixedVersion,
    reason,
    owner,
    notes,
    expiry,
    stamp: utcStampOf(now),
    stage
  })
  writeFileSync(statePath, jqText(recorded))
  return { repo, kind, entry }
}

/**
 * Drops entries from the run's allowlist.<repo>.json. It leaves
 * audit-ci.jsonc alone, and an entry that is not there is not an error.
 *
 * @param {{workspaceRoot: string, runId: string, repo: string, ghsas: string[]}} request
 * @returns {{dropped: string[], state_file: string}}
 * @throws {TimError} USAGE for a missing option or a GHSA that is not one
 */
export const forgetAllowlistEntries = ({
  workspaceRoot,
  runId,
  repo,
  ghsas = []
}) => {
  if (!runId || !repo || ghsas.length === 0) {
    throw new TimError('USAGE', FORGET_USAGE)
  }
  const notGhsa = ghsas.find((ghsa) => !isGhsaId(ghsa))
  if (notGhsa !== undefined) {
    throw new TimError('USAGE', `Not a GHSA id: ${notGhsa}`)
  }
  const statePath = join(
    auditStateFolder(workspaceRoot, runId, repo),
    `allowlist.${repo}.json`
  )
  if (existsSync(statePath)) {
    const state = JSON.parse(readFileSync(statePath, 'utf8'))
    writeFileSync(statePath, jqText(withoutAllowlistRecords(state, ghsas)))
  }
  return { dropped: ghsas, state_file: statePath }
}

const checkNoLongerReported = async ({ checkout, repo, ghsas, runCommand }) => {
  const advisories = await npmAuditAdvisories({ checkout, runCommand })
  const stillReported = advisories
    .map((advisory) => advisory.ghsa)
    .filter((ghsa) => ghsas.includes(ghsa))
  if (stillReported.length > 0) {
    throw new TimError(
      'REFUSED',
      `Refusing: ${repo}'s audit still reports ${stillReported.join(' ')}. Take the fix first, then remove the entry.`
    )
  }
}

/**
 * Removes the allowlist entries for `ghsas` from the repo's audit-ci.jsonc
 * and drops them from the run's allowlist.<repo>.json, once the repo's
 * `npm audit` no longer reports any of them. A GHSA with no entry is not
 * an error, and when none of `ghsas` has an entry audit-ci.jsonc is left
 * as it is.
 *
 * @param {object} request
 * @param {string} request.workspaceRoot
 * @param {string} request.runId
 * @param {string} request.repo
 * @param {string[]} request.ghsas
 * @param {string} [request.repoPath]
 * @param {typeof run} [request.runCommand]
 * @returns {Promise<{repo: string, removed: string[], not_allowlisted: string[], config_file: string}>}
 * @throws {TimError} USAGE for a bad option, repo or config; REFUSED when the audit still reports one of `ghsas`; NETWORK when npm audit gives no report
 */
export const removeAllowlistEntries = async ({
  workspaceRoot,
  runId,
  repo,
  ghsas = [],
  repoPath,
  runCommand = run
}) => {
  if (!runId || !repo || ghsas.length === 0) {
    throw new TimError('USAGE', REMOVE_USAGE)
  }
  const notGhsa = ghsas.find((ghsa) => !isGhsaId(ghsa))
  if (notGhsa !== undefined) {
    throw new TimError('USAGE', `Not a GHSA id: ${notGhsa}`)
  }
  const checkout = resolveRepoCheckout({ workspaceRoot, repo, repoPath })
  const { path: configPath, config } = readAuditConfig(checkout)
  await checkNoLongerReported({ checkout, repo, ghsas, runCommand })
  const { config: remaining, removed } = withoutAllowlistEntries(config, ghsas)
  if (removed.length > 0) writeFileSync(configPath, jqText(remaining))
  forgetAllowlistEntries({ workspaceRoot, runId, repo, ghsas })
  return {
    repo,
    removed,
    not_allowlisted: ghsas.filter((ghsa) => !removed.includes(ghsa)),
    config_file: configPath
  }
}

/**
 * @param {{dropped: string[], state_file: string}} forgotten
 * @returns {string} What `forget` tells the user
 */
export const renderForgottenText = ({ dropped, state_file: stateFile }) =>
  `Dropped ${dropped.join(' ')} from ${stateFile} (if present).`

const gateResult = (status, reason, allowlisted) => ({
  status,
  reason,
  allowlisted
})

const fixableListOf = (summary) =>
  [...summary.failing_fixable, ...summary.fixable_allowlisted]
    .map((row) => `${row.ghsa} (${row.package} ${row.fixed_version})`)
    .join(', ')

const auditOutcome = async (request) => {
  try {
    const summary = await runAuditBaseline(request)
    return { summary, exitCode: baselineExitCodeOf(summary) }
  } catch (error) {
    request.warn(error.message)
    return { summary: null, exitCode: 2 }
  }
}

const allowEachNoFixAdvisory = async (request, summary, upgrade) => {
  const allowlisted = []
  for (const { ghsa, title } of summary.failing_no_fix) {
    try {
      await allowAdvisory({
        ...request,
        ghsa,
        reason: `${title.replace(/\.$/, '')}: no fixed release; arrived with ${upgrade}`,
        owner: request.allowlistOwner,
        expiryDays: request.expiryDays
      })
      allowlisted.push(ghsa)
    } catch (error) {
      request.warn(error.message)
      return { allowlisted, failedGhsa: ghsa }
    }
  }
  return { allowlisted, failedGhsa: null }
}

/**
 * The audit gate for one package upgrade: audits the upgraded tree and,
 * when it fails only on advisories with no fixed version and an owner and
 * expiry are given, allowlists them and audits again.
 *
 * @param {object} request - As {@link runAuditBaseline}, plus:
 * @param {string} request.packageName
 * @param {string} request.target - The version upgraded to
 * @param {string} [request.allowlistOwner]
 * @param {string} [request.expiryDays]
 * @returns {Promise<{status: 'green' | 'red' | 'not_run', reason: string | null, allowlisted: string[]}>} `allowlisted` names every entry written, whose audit-ci.jsonc change belongs in the upgrade's commit, or in its rollback
 */
export const runUpgradeGate = async (request) => {
  const { runId, repo, packageName, target, allowlistOwner, expiryDays } =
    request
  const gateRequest = { warn: ignoreLine, ...request }
  if (!runId || !repo || !packageName || !target) {
    throw new TimError(
      'USAGE',
      'Usage: tim npm audit gate --run-id TICKET --repo REPO --package NAME --target VERSION [--allowlist-owner NAME --expiry-days N] [--repo-path PATH]'
    )
  }
  const upgrade = `${packageName} ${target}`
  const label = `upgrade-${fileSafeLabelOf(packageName)}-${target}`
  const audited = await auditOutcome({ ...gateRequest, label })
  if (audited.exitCode === 0) return gateResult('green', null, [])
  if (audited.exitCode !== 1) {
    return gateResult(
      'not_run',
      `audit could not run after upgrading ${packageName} to ${target}`,
      []
    )
  }
  const fixable = fixableListOf(audited.summary)
  if (fixable) {
    return gateResult(
      'red',
      `audit red after upgrading ${packageName} to ${target} on an advisory with a fix: ${fixable}`,
      []
    )
  }
  if (!allowlistOwner || !expiryDays) {
    const noFix = audited.summary.failing_no_fix
      .map((row) => row.ghsa)
      .join(' ')
    return gateResult(
      'red',
      `audit red after upgrading ${packageName} to ${target} on advisories with no fix (${noFix}); pass --allowlist-owner and --expiry-days to allowlist them`,
      []
    )
  }
  const { allowlisted, failedGhsa } = await allowEachNoFixAdvisory(
    gateRequest,
    audited.summary,
    upgrade
  )
  if (failedGhsa) {
    return gateResult(
      'red',
      `audit red after upgrading ${packageName} to ${target}; could not allowlist ${failedGhsa}`,
      allowlisted
    )
  }
  const reaudited = await auditOutcome({
    ...gateRequest,
    label: `${label}-allowlisted`
  })
  if (reaudited.exitCode !== 0) {
    return gateResult(
      'red',
      `audit still red after allowlisting ${allowlisted.join(' ')} for ${packageName} ${target}`,
      allowlisted
    )
  }
  return gateResult('green', null, allowlisted)
}
