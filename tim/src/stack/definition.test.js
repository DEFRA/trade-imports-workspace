import { execa } from 'execa'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { composeArgs } from './compose.js'
import {
  ALL_PROFILES,
  CORE_SERVICES,
  DOMAIN_NAMES,
  OPT_IN_PROFILES,
  SERVICES,
  servicesForDomain,
  servicesForDomains,
  SIDECARS,
  stackDir
} from './definition.js'

const workspaceRoot = fileURLToPath(new URL('../../../', import.meta.url))

describe('the IDM stub the stack builds', () => {
  const idmContractTestsWorkflow = join(
    workspaceRoot,
    'repos/trade-imports-ins-frontend/.github/workflows/idm-contract-tests.yml'
  )

  const commitMatching = (pattern, text) => text.match(pattern)?.[1]

  test("Should be built at the commit ins-frontend's IDM contract tests pin", (context) => {
    if (!existsSync(idmContractTestsWorkflow)) context.skip()
    const stubsCompose = readFileSync(
      join(stackDir(workspaceRoot), 'stubs.compose.yml'),
      'utf8'
    )
    const workflow = readFileSync(idmContractTestsWorkflow, 'utf8')

    const builtCommit = commitMatching(
      /customer-identity-performance-stub\.git#([0-9a-f]{40})/,
      stubsCompose
    )
    const pinnedCommit = commitMatching(
      /IDM_STUB_COMMIT:\s*([0-9a-f]{40})/,
      workflow
    )

    expect(builtCommit).toMatch(/^[0-9a-f]{40}$/)
    expect(builtCommit).toBe(pinnedCommit)
  })
})

describe('the stack definition matches the compose files', () => {
  test('Should name an image tag variable for each service in its compose file', () => {
    const composeText = readdirSync(stackDir(workspaceRoot))
      .filter((file) => file.endsWith('.yml'))
      .map((file) => readFileSync(join(stackDir(workspaceRoot), file), 'utf8'))
      .join('\n')

    const servicesWithoutTheirImage = SERVICES.filter(
      ({ composeName, tagVariable }) =>
        !composeText.includes(
          `image: defradigital/${composeName}:\${${tagVariable}:-latest}`
        )
    ).map(({ label }) => label)

    expect(servicesWithoutTheirImage).toEqual([])
  })

  const dockerComposeAnswers = async () => {
    try {
      const { exitCode } = await execa('docker', ['compose', 'version'], {
        reject: false
      })
      return exitCode === 0
    } catch {
      return false
    }
  }

  const composeConfigLines = async (profiles, listFlag) => {
    const { stdout } = await execa('docker', [
      ...composeArgs({ workspaceRoot, profiles }),
      'config',
      listFlag
    ])
    return stdout.split('\n')
  }

  const servicesDefinedFor = (profiles) =>
    composeConfigLines(profiles, '--services')

  test('Should name only services and sidecars the compose files define', async (context) => {
    if (!(await dockerComposeAnswers())) context.skip()
    const defined = await servicesDefinedFor([
      ...ALL_PROFILES,
      ...OPT_IN_PROFILES
    ])

    const unknown = [...SERVICES, ...SIDECARS]
      .map(({ composeName }) => composeName)
      .filter((composeName) => !defined.includes(composeName))

    expect(unknown).toEqual([])
  })

  test('Should name only services the compose files define in every domain', async (context) => {
    if (!(await dockerComposeAnswers())) context.skip()
    const defined = await servicesDefinedFor([
      ...ALL_PROFILES,
      ...OPT_IN_PROFILES
    ])

    const unknown = DOMAIN_NAMES.flatMap((domain) =>
      servicesForDomain(domain)
        .filter((service) => !defined.includes(service))
        .map((service) => `${domain}: ${service}`)
    )

    expect(unknown).toEqual([])
  })

  test('Should declare exactly the default and opt-in profiles in the compose files', async (context) => {
    if (!(await dockerComposeAnswers())) context.skip()
    const declared = await composeConfigLines([], '--profiles')

    expect(declared.toSorted()).toEqual(
      [...ALL_PROFILES, ...OPT_IN_PROFILES].toSorted()
    )
  })

  test('Should hold only the IDM stub in the opt-in idm profile', async (context) => {
    if (!(await dockerComposeAnswers())) context.skip()
    const idmServices = await servicesDefinedFor(['idm'])

    expect(OPT_IN_PROFILES).toContain('idm')
    expect(idmServices).toEqual(['customer-identity-performance-stub'])
  })
})

describe('#servicesForDomain', () => {
  test.each(DOMAIN_NAMES)('Should give %s the core services', (domain) => {
    const missing = CORE_SERVICES.filter(
      (service) => !servicesForDomain(domain).includes(service)
    )

    expect(missing).toEqual([])
  })

  test('Should name the plants services and the core, sorted', () => {
    expect(servicesForDomain('plants')).toEqual([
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
    ])
  })

  test('Should name each service once, in every domain', () => {
    const duplicated = DOMAIN_NAMES.filter((domain) => {
      const services = servicesForDomain(domain)
      return new Set(services).size !== services.length
    })

    expect(duplicated).toEqual([])
  })

  test('Should start fewer services than the whole stack, for every domain', () => {
    const sizes = Object.fromEntries(
      DOMAIN_NAMES.map((domain) => [domain, servicesForDomain(domain).length])
    )

    expect(sizes).toEqual({
      animals: 15,
      admin: 7,
      'admin-animals': 13,
      'admin-animals-dlq': 8,
      'admin-plants': 10,
      ins: 17,
      plants: 10
    })
  })
})

describe('#servicesForDomains', () => {
  const runsServiceBusChain = (domains) =>
    ['mssql', 'servicebus-emulator', 'toxiproxy'].map((service) =>
      servicesForDomains(domains).includes(service)
    )

  test('Should add the Service Bus chain when the gateway runs beside the animals backend', () => {
    expect(runsServiceBusChain(['admin-animals', 'admin-animals-dlq'])).toEqual(
      [true, true, true]
    )
  })

  test('Should leave the Service Bus chain out for the gateway on its own', () => {
    expect(runsServiceBusChain(['admin-animals-dlq'])).toEqual([
      false,
      false,
      false
    ])
  })

  test('Should give the whole stack for every domain', () => {
    expect(servicesForDomains(DOMAIN_NAMES)).toHaveLength(22)
  })
})
