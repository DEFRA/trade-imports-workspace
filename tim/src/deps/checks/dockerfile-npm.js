const instructionsOf = (text) =>
  text.split('\n').reduce(
    ({ instructions, open }, line, index) => {
      const continues = line.trimEnd().endsWith('\\')
      const body = line.trimEnd().replace(/\\$/, '')
      if (open) {
        const joined = { ...open, text: `${open.text} ${body.trim()}` }
        return continues
          ? { instructions, open: joined }
          : { instructions: [...instructions, joined], open: null }
      }
      const instruction = { line: index + 1, start: line.trim(), text: body }
      return continues
        ? { instructions, open: instruction }
        : { instructions: [...instructions, instruction], open: null }
    },
    { instructions: [], open: null }
  ).instructions

const FROM = /^\s*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/i
const COPY = /^\s*(?:COPY|ADD)\s+(.*)$/i
const RUN = /^\s*RUN\s+(.*)$/i

const copiedSourcesOf = (argumentsText) => {
  const words = argumentsText.split(/\s+/).filter(Boolean)
  return words.filter((word) => !word.startsWith('--')).slice(0, -1)
}

const copiesNpmrc = (argumentsText) =>
  copiedSourcesOf(argumentsText).some(
    (source) =>
      source === '.' || source === './' || source.split('/').at(-1) === '.npmrc'
  )

const NPM_INSTALL = /\bnpm\s+(?:install|i)\b(?![^&;|]*\s(?:-g|--global)\b)/
const NPM_CI = /\bnpm\s+ci\b/

const finding = ({ file, instruction, message }) => ({
  check: 'dockerfile-npm',
  file,
  line: instruction.line,
  text: instruction.start,
  message
})

const withFinishedStage = (stages, stage) =>
  stage.name ? new Map([...stages, [stage.name, stage]]) : stages

const stageAfter = (stages, current, instruction) => {
  const from = FROM.exec(instruction.text)
  if (from) {
    const finished = withFinishedStage(stages, current)
    return {
      stages: finished,
      stage: {
        name: from[2]?.toLowerCase(),
        npmrc: finished.get(from[1].toLowerCase())?.npmrc ?? false
      }
    }
  }
  const copy = COPY.exec(instruction.text)
  return copy && copiesNpmrc(copy[1])
    ? { stages, stage: { ...current, npmrc: true } }
    : { stages, stage: current }
}

const runFindings = ({ file, instruction, stage, npmrcTracked }) => {
  const run = RUN.exec(instruction.text)
  if (!run) return []
  if (NPM_INSTALL.test(run[1])) {
    return [
      finding({
        file,
        instruction,
        message:
          'The image installs with npm install, which can rewrite the lockfile. Use npm ci, so the image installs exactly what package-lock.json records.'
      })
    ]
  }
  if (NPM_CI.test(run[1]) && npmrcTracked && !stage.npmrc) {
    return [
      finding({
        file,
        instruction,
        message:
          "npm ci runs before this stage copies .npmrc, so the install ignores the repo's npm settings, such as min-release-age. Copy .npmrc beside package*.json first."
      })
    ]
  }
  return []
}

/**
 * Each npm install step in a Dockerfile that does not install the
 * committed lockfile with the repo's npm settings: a `RUN npm install`
 * (other than a global install), and, when the repo tracks `.npmrc`, a
 * `RUN npm ci` in a stage that has not copied `.npmrc` by then. A stage
 * built `FROM` an earlier stage keeps what that stage copied. Copying `.`
 * counts as copying `.npmrc`.
 *
 * @param {{file: string, text: string}} dockerfile
 * @param {object} options
 * @param {boolean} options.npmrcTracked - Whether the repo tracks `.npmrc` at its root
 * @returns {{check: 'dockerfile-npm', file: string, line: number, text: string, message: string}[]}
 */
export const npmInstallFindingsIn = ({ file, text }, { npmrcTracked }) =>
  instructionsOf(text).reduce(
    ({ stages, stage, findings }, instruction) => {
      const next = stageAfter(stages, stage, instruction)
      return {
        ...next,
        findings: [
          ...findings,
          ...runFindings({
            file,
            instruction,
            stage: next.stage,
            npmrcTracked
          })
        ]
      }
    },
    { stages: new Map(), stage: { npmrc: false }, findings: [] }
  ).findings
