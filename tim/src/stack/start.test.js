import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import {
  recordedStackScenario,
  recordTimStackRun
} from '../test-support/fake-docker.js'
import { sanitiseBranch } from './start.js'

const RECORDED = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../test-support/fixtures/stack/run-stack.json', import.meta.url)
    ),
    'utf8'
  )
)

const outcomeOf = ({
  exitCode,
  stdout,
  stderr,
  sequence,
  concurrent,
  stagedInitFiles
}) => ({ exitCode, stdout, stderr, sequence, concurrent, stagedInitFiles })

const withMachineArchHidden = (outcome) =>
  JSON.parse(
    JSON.stringify(outcome).replace(
      /"DEV_BUILD_PLATFORM":"linux\/[^"]+"/g,
      '"DEV_BUILD_PLATFORM":"linux/<MACHINE>"'
    )
  )

const isComposeCall =
  (...words) =>
  ({ tool, args }) =>
    tool === 'docker' &&
    args[0] === 'compose' &&
    words.every((word) => args.includes(word))

const sortedUpServicesOf = (upArgs) =>
  upArgs.filter((arg, index) => index > upArgs.lastIndexOf('always')).sort()

const profilesOf = (composeCallArgs) =>
  composeCallArgs.flatMap((arg, index) =>
    composeCallArgs[index - 1] === '--profile' ? [arg] : []
  )

describe('tim docker up', () => {
  test.each(RECORDED.map(({ name }) => [name]))(
    'Should make the recorded run-stack.sh calls and print its output for "%s"',
    async (name) => {
      const recorded = recordedStackScenario('run-stack', name)

      const run = await recordTimStackRun(['up', ...recorded.args], {
        fake: recorded.fake,
        env: recorded.env
      })

      const outcome =
        recorded.fake.serverArch === null
          ? withMachineArchHidden(outcomeOf(run))
          : outcomeOf(run)
      expect(outcome).toEqual(outcomeOf(recorded))
    },
    60_000
  )

  test('Should give up on mongo after MONGO_UP_ATTEMPTS failed starts, start nothing else and exit 1', async () => {
    const run = await recordTimStackRun(['up'], {
      env: { MONGO_UP_ATTEMPTS: '2', MONGO_RETRY_BACKOFF_SECONDS: '0' },
      fake: {
        composeFailures: [
          { command: 'up --wait --detach --pull always mongodb', times: 5 }
        ]
      }
    })

    expect({
      exitCode: run.exitCode,
      mongoStarts: run.sequence.filter(isComposeCall('up', 'mongodb')).length,
      stderr: run.stderr
    }).toEqual({
      exitCode: 1,
      mongoStarts: 2,
      stderr: [
        'fake docker: compose failed',
        'mongo failed to start (attempt 1/2), retrying',
        'fake docker: compose failed',
        'mongo failed to start after 2 attempts',
        ''
      ].join('\n')
    })
  })

  test('Should exit 1, after the stack up, when docker compose up fails', async () => {
    const recorded = recordedStackScenario('run-stack', 'no flags')
    const stackUp = recorded.sequence.at(-1).args
    const upCommand = stackUp.slice(stackUp.indexOf('up')).join(' ')

    const run = await recordTimStackRun(['up'], {
      fake: {
        composeFailures: [{ command: upCommand, times: 1, exitCode: 7 }]
      }
    })

    expect(run.exitCode).toBe(1)
    expect(run.sequence.at(-1).args).toEqual(stackUp)
  })

  test('Should say in --json that docker compose up exited 7', async () => {
    const recorded = recordedStackScenario('run-stack', 'no flags')
    const stackUp = recorded.sequence.at(-1).args
    const upCommand = stackUp.slice(stackUp.indexOf('up')).join(' ')

    const run = await recordTimStackRun(['up', '--json'], {
      fake: {
        composeFailures: [{ command: upCommand, times: 1, exitCode: 7 }]
      }
    })
    const envelope = JSON.parse(run.stdout.split('\n').at(-2))

    expect({
      exitCode: run.exitCode,
      resultExitCode: envelope.result.exitCode,
      errors: envelope.errors.map(({ message }) => message)
    }).toEqual({
      exitCode: 1,
      resultExitCode: 7,
      errors: ['docker compose exited 7']
    })
  })

  test('Should start dev the way up -d does', async () => {
    const recorded = recordedStackScenario('run-stack', 'dev')

    const run = await recordTimStackRun(['dev'], { fake: recorded.fake })

    expect(outcomeOf(run)).toEqual(outcomeOf(recorded))
  })

  test('Should report every compose error and exit 1 when the compose files name no services', async () => {
    const run = await recordTimStackRun(['up'], {
      fake: { servicesByProfile: {} }
    })

    expect({
      exitCode: run.exitCode,
      stderr: run.stderr,
      calls: run.sequence.length
    }).toEqual({
      exitCode: 1,
      stderr:
        'error: no services resolved from compose config — the compose files may be invalid\n',
      calls: 1
    })
  })

  test.each([
    [
      'plants',
      [
        'floci',
        'floci-init',
        'mongodb',
        'redis',
        'trade-imports-address-book',
        'trade-imports-defra-id-stub',
        'trade-imports-plants-backend',
        'trade-imports-plants-frontend',
        'trade-imports-reference-data',
        'trade-imports-stub'
      ]
    ],
    [
      'admin',
      [
        'floci',
        'floci-init',
        'mongodb',
        'redis',
        'trade-imports-address-book',
        'trade-imports-defra-id-stub',
        'trade-imports-ins-administration'
      ]
    ],
    [
      'admin-animals',
      [
        'animals-frontend-nginx',
        'cdp-uploader',
        'floci',
        'floci-init',
        'mongodb',
        'redis',
        'trade-imports-address-book',
        'trade-imports-animals-backend',
        'trade-imports-animals-frontend',
        'trade-imports-defra-id-stub',
        'trade-imports-ins-administration',
        'trade-imports-reference-data',
        'trade-imports-stub'
      ]
    ],
    [
      'admin-plants',
      [
        'floci',
        'floci-init',
        'mongodb',
        'redis',
        'trade-imports-address-book',
        'trade-imports-defra-id-stub',
        'trade-imports-ins-administration',
        'trade-imports-plants-backend',
        'trade-imports-reference-data',
        'trade-imports-stub'
      ]
    ],
    [
      'admin-animals-dlq',
      [
        'floci',
        'floci-init',
        'mongodb',
        'redis',
        'trade-imports-address-book',
        'trade-imports-defra-id-stub',
        'trade-imports-dynamics-gateway',
        'trade-imports-ins-administration'
      ]
    ]
  ])(
    'Should start only the %s services with --domain',
    async (domain, expected) => {
      const run = await recordTimStackRun(['up', '--domain', domain])
      const stackUp = run.sequence.at(-1).args

      expect({
        exitCode: run.exitCode,
        started: sortedUpServicesOf(stackUp)
      }).toEqual({ exitCode: 0, started: expected })
    }
  )

  test('Should start what two domains need between them', async () => {
    const run = await recordTimStackRun([
      'up',
      '--domain',
      'plants',
      '--domain',
      'animals'
    ])
    const started = sortedUpServicesOf(run.sequence.at(-1).args)

    expect({
      count: started.length,
      hasBoth: [
        started.includes('trade-imports-plants-frontend'),
        started.includes('trade-imports-animals-frontend')
      ],
      hasServicebus: started.includes('mssql')
    }).toEqual({ count: 17, hasBoth: [true, true], hasServicebus: false })
  })

  test('Should say how many of the stack services a domain starts', async () => {
    const run = await recordTimStackRun(['up', '--domain', 'plants'])

    expect(run.stdout).toContain('Domain: plants (10 of 22 services)')
  })

  test('Should leave a domain service out when --exclude names it', async () => {
    const run = await recordTimStackRun([
      'up',
      '--domain',
      'plants',
      '-e',
      'plants-backend'
    ])
    const stackUp = run.sequence.at(-1).args

    expect(stackUp).not.toContain('trade-imports-plants-backend')
  })

  test('Should start a domain with only the profiles holding its services, so the gateway comes up without the Service Bus chain', async () => {
    const run = await recordTimStackRun(['up', '--domain', 'admin-animals-dlq'])

    expect({
      exitCode: run.exitCode,
      profiles: profilesOf(run.sequence.at(-1).args),
      heading: run.stdout.split('\n')[0]
    }).toEqual({
      exitCode: 0,
      profiles: ['database', 'infrastructure', 'stubs', 'backend', 'frontend'],
      heading: 'Profiles: database infrastructure stubs backend frontend'
    })
  })

  test('Should start the whole stack with every default profile', async () => {
    const run = await recordTimStackRun(['up'])

    expect(profilesOf(run.sequence.at(-1).args)).toEqual([
      'database',
      'infrastructure',
      'servicebus',
      'stubs',
      'backend',
      'frontend'
    ])
  })

  test('Should start the Service Bus chain when the gateway runs beside the animals backend', async () => {
    const run = await recordTimStackRun([
      'up',
      '--domain',
      'admin-animals',
      '--domain',
      'admin-animals-dlq'
    ])
    const stackUp = run.sequence.at(-1).args

    expect({
      profiles: profilesOf(stackUp),
      chain: sortedUpServicesOf(stackUp).filter((service) =>
        ['mssql', 'servicebus-emulator', 'toxiproxy'].includes(service)
      )
    }).toEqual({
      profiles: [
        'database',
        'infrastructure',
        'servicebus',
        'stubs',
        'backend',
        'frontend'
      ],
      chain: ['mssql', 'servicebus-emulator', 'toxiproxy']
    })
  })

  test.each([
    { profileArgs: ['--with', 'idm', '--with', 'auth'], startsAuth: true },
    { profileArgs: ['--with', 'idm'], startsAuth: false },
    { profileArgs: [], startsAuth: false }
  ])(
    'Should build nothing and bring the stack up without --build when started with $profileArgs, starting the auth service: $startsAuth',
    async ({ profileArgs, startsAuth }) => {
      const run = await recordTimStackRun(['up', ...profileArgs])
      const builds = run.sequence.filter(({ args }) => args.includes('build'))
      const ups = run.sequence.filter(isComposeCall('up', '--wait'))

      expect({
        exitCode: run.exitCode,
        builds: builds.length,
        anUpBuilds: ups.some(({ args }) => args.includes('--build')),
        startsAuth: sortedUpServicesOf(ups.at(-1).args).includes(
          'trade-imports-auth'
        )
      }).toEqual({
        exitCode: 0,
        builds: 0,
        anUpBuilds: false,
        startsAuth
      })
    }
  )

  test.each([
    [
      'its branch tag',
      'feat-x',
      { 'defradigital/trade-imports-auth:feat-x': 'auth-one' }
    ],
    ['no branch tag, so latest,', undefined, {}]
  ])(
    'Should give the auth service %s when Dockerhub holds %j',
    async (_outcome, authTag, manifests) => {
      const run = await recordTimStackRun(
        ['up', '--branch', 'feat/x', '--with', 'idm', '--with', 'auth'],
        { fake: { manifests } }
      )
      const stackUp = run.sequence.at(-1)

      expect({
        exitCode: run.exitCode,
        startsAuth: sortedUpServicesOf(stackUp.args).includes(
          'trade-imports-auth'
        ),
        authTag: stackUp.env.TRADE_IMPORTS_AUTH
      }).toEqual({ exitCode: 0, startsAuth: true, authTag })
    }
  )

  test.each([
    [['--with', 'idm', '--with', 'auth', '-e', 'auth']],
    [['-e', 'auth']]
  ])(
    'Should leave the auth service out of the stack when started with %j',
    async (args) => {
      const run = await recordTimStackRun(['up', ...args])
      const ups = run.sequence.filter(isComposeCall('up', '--wait'))

      expect({
        exitCode: run.exitCode,
        authLine: /^ {2}auth: +excluded$/m.test(run.stdout),
        startsAuth: ups.some(({ args: upArgs }) =>
          upArgs.includes('trade-imports-auth')
        )
      }).toEqual({ exitCode: 0, authLine: true, startsAuth: false })
    }
  )

  test('Should build the auth service from source and bring it up with --build when dev is started with --with idm --with auth', async () => {
    const run = await recordTimStackRun([
      'dev',
      '--with',
      'idm',
      '--with',
      'auth'
    ])
    const stackUp = run.sequence.at(-1).args

    expect({
      exitCode: run.exitCode,
      authLine: /^ {2}auth: +built \(source\)$/m.test(run.stdout),
      upBuilds: stackUp.includes('--build'),
      startsAuth: sortedUpServicesOf(stackUp).includes('trade-imports-auth')
    }).toEqual({
      exitCode: 0,
      authLine: true,
      upBuilds: true,
      startsAuth: true
    })
  })

  test('Should bring up redis once beside the IDM stub when started with --with idm', async () => {
    const run = await recordTimStackRun(['up', '--with', 'idm'])
    const upServices = sortedUpServicesOf(run.sequence.at(-1).args)

    expect({
      exitCode: run.exitCode,
      redisCount: upServices.filter((service) => service === 'redis').length,
      startsIdmStub: upServices.includes('trade-imports-idm-stub')
    }).toEqual({ exitCode: 0, redisCount: 1, startsIdmStub: true })
  })

  test('Should keep the profiles named with --profile on a domain run', async () => {
    const named = [
      'database',
      'infrastructure',
      'servicebus',
      'stubs',
      'backend',
      'frontend'
    ]
    const run = await recordTimStackRun([
      'up',
      '--domain',
      'admin-animals-dlq',
      ...named.flatMap((profile) => ['--profile', profile])
    ])

    expect(profilesOf(run.sequence.at(-1).args)).toEqual(named)
  })

  test("Should refuse to start a domain when compose config cannot say each service's profiles, and exit 1", async () => {
    const run = await recordTimStackRun(
      ['up', '--domain', 'admin-animals-dlq'],
      {
        fake: {
          composeFailures: [{ command: 'config --format json', times: 1 }]
        }
      }
    )

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 1,
      stderr:
        "error: could not read the services' profiles from compose config\nfake docker: compose failed\n"
    })
  })

  test('Should refuse a domain whose services no active profile defines, and exit 1', async () => {
    const run = await recordTimStackRun([
      'up',
      '--domain',
      'admin',
      '--profile',
      'database'
    ])

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 1,
      stderr:
        'error: no active profile defines floci, floci-init, redis, trade-imports-address-book, trade-imports-defra-id-stub, trade-imports-ins-administration, which admin needs\n'
    })
  })

  test('Should refuse a branch with nothing left after sanitising it, and exit 1', async () => {
    const run = await recordTimStackRun(['up', '-b', '///'])

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 1,
      stderr: "error: branch '///' is empty after sanitisation\n"
    })
  })

  test('Should say when an early download fails and still start the stack', async () => {
    const run = await recordTimStackRun(['up', '--profile', 'database'], {
      fake: {
        composeFailures: [
          { command: 'pull --quiet --ignore-buildable mongodb', times: 1 }
        ]
      }
    })

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 0,
      stderr:
        'the early mongo image download failed; the stack up below downloads it again\nfake docker: compose failed\n'
    })
  })

  test.each([[['--help']], [['-h']], [['-d', '--help']]])(
    'Should answer %j with its usage and call no Docker',
    async (args) => {
      const run = await recordTimStackRun(['up', ...args])

      expect({
        exitCode: run.exitCode,
        printsUsage: run.stdout.startsWith('Usage: tim docker up'),
        sequence: run.sequence,
        stagedInitFiles: run.stagedInitFiles
      }).toEqual({
        exitCode: 0,
        printsUsage: true,
        sequence: [],
        stagedInitFiles: []
      })
    }
  )

  test('Should refuse an argument it does not take with its usage, exit 2 and call no Docker', async () => {
    const run = await recordTimStackRun(['up', '--bogus'])

    expect({
      exitCode: run.exitCode,
      firstLine: run.stderr.split('\n')[0],
      showsUsage: run.stderr.includes('Usage: tim docker up'),
      sequence: run.sequence
    }).toEqual({
      exitCode: 2,
      firstLine: 'error: unexpected argument: --bogus',
      showsUsage: true,
      sequence: []
    })
  })
})

describe('#sanitiseBranch', () => {
  test.each([
    ['feat/EUDPA-1-X', 'feat-eudpa-1-x'],
    ['-.leading/Dots', 'leading-dots'],
    ['fix/a b+c', 'fix-abc'],
    ['x'.repeat(200), 'x'.repeat(128)],
    ['///', '']
  ])('Should give %j the tag %j', (branch, tag) => {
    expect(sanitiseBranch(branch)).toBe(tag)
  })
})
