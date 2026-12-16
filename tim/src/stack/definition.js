import { join } from 'node:path'

// docker/stack/compose.yml's `name:`. Every container the stack starts
// carries it as its compose project label.
export const STACK_PROJECT = 'trade-imports'

/**
 * The repo-backed services: the short label `-e` takes, the compose service
 * name, and the variable that carries its image tag into the compose files.
 */
export const SERVICES = [
  {
    label: 'frontend',
    composeName: 'trade-imports-animals-frontend',
    tagVariable: 'TRADE_IMPORTS_ANIMALS_FRONTEND'
  },
  {
    label: 'backend',
    composeName: 'trade-imports-animals-backend',
    tagVariable: 'TRADE_IMPORTS_ANIMALS_BACKEND'
  },
  {
    label: 'ins-frontend',
    composeName: 'trade-imports-ins-frontend',
    tagVariable: 'TRADE_IMPORTS_INS_FRONTEND'
  },
  {
    label: 'routing-proxy',
    composeName: 'trade-imports-routing-proxy',
    tagVariable: 'TRADE_IMPORTS_ROUTING_PROXY'
  },
  {
    label: 'stub',
    composeName: 'trade-imports-stub',
    tagVariable: 'TRADE_IMPORTS_STUB'
  },
  {
    label: 'defra-id-stub',
    composeName: 'trade-imports-defra-id-stub',
    tagVariable: 'TRADE_IMPORTS_DEFRA_ID_STUB'
  },
  {
    label: 'idm-stub',
    composeName: 'trade-imports-idm-stub',
    tagVariable: 'TRADE_IMPORTS_IDM_STUB'
  },
  {
    label: 'reference-data',
    composeName: 'trade-imports-reference-data',
    tagVariable: 'TRADE_IMPORTS_REFERENCE_DATA'
  },
  {
    label: 'address-book',
    composeName: 'trade-imports-address-book',
    tagVariable: 'TRADE_IMPORTS_ADDRESS_BOOK'
  },
  {
    label: 'gateway',
    composeName: 'trade-imports-dynamics-gateway',
    tagVariable: 'TRADE_IMPORTS_DYNAMICS_GATEWAY'
  },
  {
    label: 'ins-backend',
    composeName: 'trade-imports-ins-backend',
    tagVariable: 'TRADE_IMPORTS_INS_BACKEND'
  },
  {
    label: 'ins-administration',
    composeName: 'trade-imports-ins-administration',
    tagVariable: 'TRADE_IMPORTS_INS_ADMINISTRATION'
  },
  {
    label: 'plants-frontend',
    composeName: 'trade-imports-plants-frontend',
    tagVariable: 'TRADE_IMPORTS_PLANTS_FRONTEND'
  },
  {
    label: 'plants-backend',
    composeName: 'trade-imports-plants-backend',
    tagVariable: 'TRADE_IMPORTS_PLANTS_BACKEND'
  }
]

/**
 * Sidecars excluded with the service they proxy to. `loss` is what a
 * host-side run of the service loses.
 */
export const SIDECARS = [
  {
    label: 'frontend',
    composeName: 'animals-frontend-nginx',
    loss: "host port 3000 is the natively-run frontend's, and /upload-and-scan is no longer proxied to cdp-uploader"
  }
]

/** The compose files every stack command names, in this order. */
export const COMPOSE_FILES = [
  'compose.yml',
  'database.compose.yml',
  'infrastructure.compose.yml',
  'stubs.compose.yml',
  'backend.compose.yml',
  'frontend.compose.yml',
  'security.compose.yml',
  'monitoring.compose.yml'
]

/** Builds the repo-backed services from local source under repos/. */
export const DEV_COMPOSE_FILE = 'dev.compose.yml'

/** Puts both stubs on a latency profile. */
export const PERF_COMPOSE_FILE = 'perf.compose.yml'

/** The profiles a stack starts with when none is named. */
export const ALL_PROFILES = [
  'database',
  'infrastructure',
  'servicebus',
  'stubs',
  'backend',
  'frontend'
]

/** Profiles that start only when named. */
export const OPT_IN_PROFILES = ['security', 'monitoring', 'idm', 'auth']

/** Opt-in profiles whose services are built from a clone under `repos/`, so every start builds them. */
export const LOCAL_BUILD_PROFILES = ['auth']

/** The values STUB_PROFILE may take in a performance run. */
export const STUB_LATENCY_PROFILES = ['zero-delay', 'sla']

/** Services every domain's stack runs. */
export const CORE_SERVICES = [
  'mongodb',
  'redis',
  'floci',
  'floci-init',
  'trade-imports-defra-id-stub',
  'trade-imports-address-book'
]

/** Services each test domain needs on top of {@link CORE_SERVICES}. */
export const DOMAIN_SERVICES = {
  animals: [
    'trade-imports-animals-frontend',
    'animals-frontend-nginx',
    'trade-imports-animals-backend',
    'trade-imports-reference-data',
    'trade-imports-stub',
    'cdp-uploader',
    'trade-imports-ins-administration',
    'trade-imports-ins-frontend',
    'trade-imports-ins-backend'
  ],
  admin: ['trade-imports-ins-administration'],
  'admin-animals': [
    'trade-imports-ins-administration',
    'trade-imports-animals-backend',
    'trade-imports-animals-frontend',
    'animals-frontend-nginx',
    'trade-imports-reference-data',
    'trade-imports-stub',
    'cdp-uploader'
  ],
  'admin-animals-dlq': [
    'trade-imports-ins-administration',
    'trade-imports-dynamics-gateway'
  ],
  'admin-plants': [
    'trade-imports-ins-administration',
    'trade-imports-plants-backend',
    'trade-imports-reference-data',
    'trade-imports-stub'
  ],
  ins: [
    'trade-imports-ins-frontend',
    'trade-imports-ins-backend',
    'trade-imports-routing-proxy',
    'trade-imports-reference-data',
    'trade-imports-stub',
    'trade-imports-animals-frontend',
    'animals-frontend-nginx',
    'trade-imports-animals-backend',
    'cdp-uploader',
    'trade-imports-plants-frontend',
    'trade-imports-plants-backend'
  ],
  plants: [
    'trade-imports-plants-frontend',
    'trade-imports-plants-backend',
    'trade-imports-reference-data',
    'trade-imports-stub'
  ]
}

/** The domains `--domain` takes. */
export const DOMAIN_NAMES = Object.keys(DOMAIN_SERVICES)

/**
 * Every compose service one domain's stack runs: its own and the core.
 *
 * @param {string} domain - One of {@link DOMAIN_NAMES}
 * @returns {string[]} Compose service names, sorted
 */
export const servicesForDomain = (domain) =>
  [...CORE_SERVICES, ...(DOMAIN_SERVICES[domain] ?? [])].sort()

const SERVICE_BUS_CHAIN = ['mssql', 'servicebus-emulator', 'toxiproxy']

const gatewayForwardsEvents = (services) =>
  services.includes('trade-imports-dynamics-gateway') &&
  services.includes('trade-imports-animals-backend')

/**
 * Every compose service a stack for these domains runs, with no repeats.
 * When the dynamics gateway runs beside the animals backend, the Service Bus
 * chain it forwards their events to runs too. Naming every domain gives the
 * whole stack.
 *
 * @param {string[]} domains - Any of {@link DOMAIN_NAMES}
 * @returns {string[]} Compose service names, sorted
 */
export const servicesForDomains = (domains) => {
  const services = [
    ...new Set(domains.flatMap((domain) => servicesForDomain(domain)))
  ]
  const withChain = gatewayForwardsEvents(services)
    ? [...services, ...SERVICE_BUS_CHAIN]
    : services
  return withChain.sort()
}

/**
 * The folder holding the stack's compose files.
 *
 * @param {string} workspaceRoot
 * @returns {string}
 */
export const stackDir = (workspaceRoot) =>
  join(workspaceRoot, 'docker', 'stack')
