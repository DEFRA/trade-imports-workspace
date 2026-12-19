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
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  closeHttpMocks,
  installHttpMocks
} from '../../test-support/http-mock.js'
import {
  caseEnv,
  checkCases,
  createRepo,
  gateCases,
  hookInput
} from '../__fixtures__/push-check.js'
import {
  bashRecordingOf,
  collectedText,
  comparable,
  recordTimCase,
  serveSonarPullRequests
} from '../__fixtures__/push-check-runs.js'
import { pushedRepoOf, runPushCheckHook } from './hook.js'

let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
})

const answerHook = (testCase, inputOf) =>
  recordTimCase(testCase, async (paths) => {
    const stderr = collectedText()
    const exitCode = await runPushCheckHook({
      input: inputOf(paths),
      env: caseEnv(paths, testCase),
      platform: 'linux',
      writeError: stderr.write
    })
    return { exitCode, stderr: stderr.text() }
  })

describe('#runPushCheckHook matches the Bash gate', () => {
  test.each(gateCases.map((testCase) => [testCase.name, testCase]))(
    '%s',
    async (name, testCase) => {
      serveSonarPullRequests(mockPool, testCase)

      const recording = await answerHook(testCase, (paths) =>
        hookInput(testCase.command?.(paths) ?? 'git push', testCase.cwd(paths))
      )

      expect(recording).toEqual(comparable(bashRecordingOf('gate', name)))
    }
  )
})

describe('#runPushCheckHook matches the Bash check run from inside the repo', () => {
  test.each(checkCases.map((testCase) => [testCase.name, testCase]))(
    '%s',
    async (name, testCase) => {
      serveSonarPullRequests(mockPool, testCase)

      const recording = await answerHook(testCase, (paths) =>
        hookInput(testCase.command ?? 'git push', paths.repo)
      )

      expect(recording).toEqual(comparable(bashRecordingOf('check', name)))
    }
  )
})

describe('#runPushCheckHook', () => {
  const zshSlowerThanFiveSeconds = '6'

  test('waits for an interactive zsh slower than five seconds, as the Bash gate does', async () => {
    const testCase = gateCases.find(({ name }) => name === 'token from zsh')
    const slowCase = {
      ...testCase,
      env: { ...testCase.env, FAKE_ZSH_DELAY: zshSlowerThanFiveSeconds }
    }
    serveSonarPullRequests(mockPool, slowCase)

    const recording = await answerHook(slowCase, (paths) =>
      hookInput('git push', slowCase.cwd(paths))
    )

    expect(recording).toEqual(
      comparable(bashRecordingOf('gate', 'token from zsh'))
    )
  }, 20_000)

  test.each([
    ['input that is not JSON', 'git push'],
    ['JSON with no command', '{"cwd":"/"}'],
    ['a command that is not text', '{"tool_input":{"command":7},"cwd":"/"}']
  ])('lets %s through with nothing written', async (_title, input) => {
    const stderr = collectedText()

    const exitCode = await runPushCheckHook({
      input,
      env: {},
      writeError: stderr.write
    })

    expect({ exitCode, stderr: stderr.text() }).toEqual({
      exitCode: 0,
      stderr: ''
    })
  })
})

describe('#runPushCheckHook keeps a Mac awake', () => {
  let home

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'tim-push-awake-'))
  })

  afterEach(() => {
    rmSync(home, { recursive: true, force: true })
  })

  const binWithRecordingCaffeinate = () => {
    const bin = join(home, 'bin')
    const recorded = join(home, 'caffeinate-args')
    mkdirSync(bin)
    writeFileSync(join(bin, 'zsh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
    writeFileSync(
      join(bin, 'caffeinate'),
      `#!/bin/sh\necho "$@" > ${recorded}\n`,
      { mode: 0o755 }
    )
    return { env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` }, recorded }
  }

  const recordedArguments = async (recorded) => {
    const deadline = Date.now() + 5000
    while (!existsSync(recorded) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    return existsSync(recorded) ? readFileSync(recorded, 'utf8') : null
  }

  test('holds a Mac awake until the hook process ends while it checks a push', async () => {
    const { env, recorded } = binWithRecordingCaffeinate()
    await createRepo(join(home, 'service'))

    await runPushCheckHook({
      input: hookInput('git push', join(home, 'service')),
      env,
      platform: 'darwin',
      writeError: collectedText().write
    })

    expect(await recordedArguments(recorded)).toBe(`-s -i -w ${process.pid}\n`)
  })

  test('starts no hold on Linux', async () => {
    const { env, recorded } = binWithRecordingCaffeinate()
    await createRepo(join(home, 'service'))

    await runPushCheckHook({
      input: hookInput('git push', join(home, 'service')),
      env,
      platform: 'linux',
      writeError: collectedText().write
    })

    expect(existsSync(recorded)).toBe(false)
  })
})

describe('#pushedRepoOf', () => {
  test('narrows a folder inside a repo to the repo', async () => {
    const home = mkdtempSync(join(tmpdir(), 'tim-pushed-repo-'))
    const repo = realpathSync(await createRepo(join(home, 'service')))

    const pushed = await pushedRepoOf(
      { command: 'git -C service/src push', cwd: home },
      { PATH: process.env.PATH, HOME: home }
    )
    rmSync(home, { recursive: true, force: true })

    expect(pushed).toBe(repo)
  })

  test('is null when the named folder does not exist', async () => {
    const home = mkdtempSync(join(tmpdir(), 'tim-pushed-repo-'))

    const pushed = await pushedRepoOf(
      { command: 'git -C nowhere push', cwd: home },
      { PATH: process.env.PATH, HOME: home }
    )
    rmSync(home, { recursive: true, force: true })

    expect(pushed).toBeNull()
  })
})
