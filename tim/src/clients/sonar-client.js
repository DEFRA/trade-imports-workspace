import { TimError } from '../errors.js'

const DEFAULT_BASE_URL = 'https://sonarcloud.io'
const PROJECT_PREFIX = 'DEFRA_'
const PAGE_SIZE = 500

const mapStatus = (status, action) => {
  if (status === 401 || status === 403) {
    return new TimError(
      'AUTH',
      `${action}: SonarCloud refused the request. Set SONAR_TOKEN to a SonarCloud token that can read this project.`
    )
  }
  if (status === 404) {
    return new TimError(
      'NOT_FOUND',
      `${action}: SonarCloud can't find that project, branch or pull request.`
    )
  }
  if (status === 429) {
    return new TimError('RATE_LIMIT', `${action}: SonarCloud rate limited.`)
  }
  if (status >= 400) {
    return new TimError('NETWORK', `${action}: SonarCloud returned ${status}.`)
  }
  return null
}

const projectKeyOf = (project) =>
  project.startsWith(PROJECT_PREFIX) ? project : `${PROJECT_PREFIX}${project}`

const fileOf = (component) => component.slice(component.indexOf(':') + 1)

const scopeParamsOf = ({ pullRequest, branch }) => {
  const params = new URLSearchParams()
  if (pullRequest !== undefined) params.set('pullRequest', String(pullRequest))
  if (branch !== undefined) params.set('branch', branch)
  return params
}

const conditionSummary = ({
  status,
  metricKey,
  comparator,
  errorThreshold,
  actualValue
}) => ({
  metric: metricKey,
  status,
  comparator,
  threshold: errorThreshold ?? null,
  actual: actualValue ?? null
})

const pullRequestSummary = ({ key, branch, base, commit }) => ({
  key,
  branch,
  base,
  sha: commit?.sha ?? null
})

const NEW_CODE_COVERAGE_METRICS = [
  'new_lines_to_cover',
  'new_uncovered_lines',
  'new_conditions_to_cover',
  'new_uncovered_conditions'
]

const newCodeMeasure = (measures, metric) => {
  const measure = measures.find((candidate) => candidate.metric === metric)
  return Number(measure?.periods?.[0]?.value ?? 0)
}

const fileCoverage = ({ path, measures = [] }) => ({
  file: path,
  linesToCover: newCodeMeasure(measures, 'new_lines_to_cover'),
  uncoveredLines: newCodeMeasure(measures, 'new_uncovered_lines'),
  conditionsToCover: newCodeMeasure(measures, 'new_conditions_to_cover'),
  uncoveredConditions: newCodeMeasure(measures, 'new_uncovered_conditions')
})

const hasUncoveredNewCode = ({ uncoveredLines, uncoveredConditions }) =>
  uncoveredLines + uncoveredConditions > 0

const byMostUncovered = (first, second) =>
  second.uncoveredLines +
  second.uncoveredConditions -
  (first.uncoveredLines + first.uncoveredConditions)

const issueSummary = (baseUrl, projectKey, scope) => (issue) => ({
  key: issue.key,
  rule: issue.rule,
  severity: issue.severity,
  type: issue.type,
  file: fileOf(issue.component),
  line: issue.textRange?.startLine ?? issue.line ?? null,
  message: issue.message,
  url: `${baseUrl}/project/issues?id=${projectKey}&${scope}&open=${issue.key}`
})

/**
 * Create a SonarCloud client. A public project needs no token; SONAR_TOKEN
 * is sent when set, so a private project works too.
 *
 * @param {object} [opts]
 * @param {string} [opts.token]
 * @param {string} [opts.baseUrl]
 * @returns {object} client with listIssues, listPullRequests, qualityGate and uncoveredNewCode
 */
export const createSonarClient = ({
  token = process.env.SONAR_TOKEN,
  baseUrl = DEFAULT_BASE_URL
} = {}) => {
  const root = baseUrl.replace(/\/+$/, '')

  const get = async (path, action) => {
    const headers = { Accept: 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    let response
    try {
      response = await fetch(`${root}${path}`, { headers })
    } catch (error) {
      throw new TimError('NETWORK', `${action}: ${error.message}`, error)
    }
    const mapped = mapStatus(response.status, action)
    if (mapped) throw mapped
    try {
      return await response.json()
    } catch (error) {
      throw new TimError('PARSE', `${action}: invalid JSON response.`, error)
    }
  }

  return {
    /**
     * Open issues in a project, a pull request or a branch. For a pull
     * request, these are the issues its quality gate counts as new.
     *
     * @param {string} project - repo name, with or without the DEFRA_ prefix
     * @param {object} [scope]
     * @param {string|number} [scope.pullRequest]
     * @param {string} [scope.branch]
     * @param {string[]} [scope.severities] - only issues of these severities, such as BLOCKER and CRITICAL
     */
    listIssues: async (project, { pullRequest, branch, severities } = {}) => {
      const projectKey = projectKeyOf(project)
      const scopeParams = scopeParamsOf({ pullRequest, branch })
      const scope = scopeParams.toString()
      const query = new URLSearchParams({
        componentKeys: projectKey,
        issueStatuses: 'OPEN,CONFIRMED',
        ps: String(PAGE_SIZE)
      })
      for (const [name, value] of scopeParams) query.set(name, value)
      if (severities?.length) query.set('severities', severities.join(','))
      const data = await get(
        `/api/issues/search?${query}`,
        `listIssues(${projectKey})`
      )
      return {
        project: projectKey,
        pullRequest: pullRequest === undefined ? null : String(pullRequest),
        branch: branch ?? null,
        total: data.total ?? data.issues.length,
        issues: data.issues.map(issueSummary(root, projectKey, scope))
      }
    },

    /**
     * The pull requests SonarCloud knows for a project, each with the
     * commit it last analysed. `sha` is null for one it has not analysed.
     *
     * @param {string} project - repo name, with or without the DEFRA_ prefix
     * @returns {Promise<{project: string, pullRequests: Array<{key: string, branch: string, base: string, sha: string|null}>}>}
     */
    listPullRequests: async (project) => {
      const projectKey = projectKeyOf(project)
      const query = new URLSearchParams({ project: projectKey })
      const data = await get(
        `/api/project_pull_requests/list?${query}`,
        `listPullRequests(${projectKey})`
      )
      return {
        project: projectKey,
        pullRequests: (data.pullRequests ?? []).map(pullRequestSummary)
      }
    },

    /**
     * The quality gate's verdict on a pull request, a branch or the main
     * branch, with every condition it weighed. A gate failure has no GitHub
     * job log, so this is the only machine-readable account of one.
     *
     * @param {string} project - repo name, with or without the DEFRA_ prefix
     * @param {object} [scope]
     * @param {string|number} [scope.pullRequest]
     * @param {string} [scope.branch]
     */
    qualityGate: async (project, { pullRequest, branch } = {}) => {
      const projectKey = projectKeyOf(project)
      const scopeParams = scopeParamsOf({ pullRequest, branch })
      const query = new URLSearchParams({ projectKey })
      for (const [name, value] of scopeParams) query.set(name, value)
      const data = await get(
        `/api/qualitygates/project_status?${query}`,
        `qualityGate(${projectKey})`
      )
      const scope = scopeParams.toString()
      return {
        project: projectKey,
        pullRequest: pullRequest === undefined ? null : String(pullRequest),
        branch: branch ?? null,
        status: data.projectStatus?.status ?? 'NONE',
        conditions: (data.projectStatus?.conditions ?? []).map(
          conditionSummary
        ),
        url: `${root}/summary/new_code?id=${projectKey}${scope ? `&${scope}` : ''}`
      }
    },

    /**
     * Each file whose new code SonarCloud counts as not covered by tests,
     * most uncovered first, with the totals the coverage condition weighs.
     *
     * @param {string} project - repo name, with or without the DEFRA_ prefix
     * @param {object} [scope]
     * @param {string|number} [scope.pullRequest]
     * @param {string} [scope.branch]
     */
    uncoveredNewCode: async (project, { pullRequest, branch } = {}) => {
      const projectKey = projectKeyOf(project)
      const scopeParams = scopeParamsOf({ pullRequest, branch })
      const query = new URLSearchParams({
        component: projectKey,
        metricKeys: NEW_CODE_COVERAGE_METRICS.join(','),
        qualifiers: 'FIL',
        strategy: 'leaves',
        ps: String(PAGE_SIZE)
      })
      for (const [name, value] of scopeParams) query.set(name, value)
      const data = await get(
        `/api/measures/component_tree?${query}`,
        `uncoveredNewCode(${projectKey})`
      )
      const files = (data.components ?? []).map(fileCoverage)
      const sum = (key) => files.reduce((total, file) => total + file[key], 0)
      const scope = scopeParams.toString()
      return {
        project: projectKey,
        pullRequest: pullRequest === undefined ? null : String(pullRequest),
        branch: branch ?? null,
        linesToCover: sum('linesToCover'),
        uncoveredLines: sum('uncoveredLines'),
        conditionsToCover: sum('conditionsToCover'),
        uncoveredConditions: sum('uncoveredConditions'),
        files: files.filter(hasUncoveredNewCode).sort(byMostUncovered),
        url: `${root}/component_measures?id=${projectKey}&metric=new_coverage&view=list${scope ? `&${scope}` : ''}`
      }
    }
  }
}
