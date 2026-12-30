import { dependabotFolderOf } from './npm-projects.js'
import {
  DEPENDENCY_SETS_FILE,
  holdEcosystemOf,
  setEcosystemOf
} from './dependency-sets.js'

const holdsOn = (holds, { repo, ecosystem }) =>
  holds.filter(
    (hold) =>
      hold.repos.includes(repo) && holdEcosystemOf(hold.package) === ecosystem
  )

const appendWord = (lines, word, room) => {
  const last = lines.at(-1)
  const joined = `${last} ${word}`
  return last !== undefined && joined.length <= room
    ? [...lines.slice(0, -1), joined]
    : [...lines, word]
}

const wrapComment = (text, indent) => {
  const commentWidth = 78
  const prefix = `${indent}# `
  const room = commentWidth - prefix.length
  return text
    .split(/\s+/)
    .filter(Boolean)
    .reduce((lines, word) => appendWord(lines, word, room), [])
    .map((line) => `${prefix}${line}`)
}

const quoted = (value) => `'${value}'`

const listOf = (key, values, indent) => [
  `${indent}${key}:`,
  ...values.map((value) => `${indent}  - ${quoted(value)}`)
]

const setGroup = ({ name, reason, members }) => [
  ...wrapComment(reason, '      '),
  `      ${name}:`,
  '        applies-to: version-updates',
  ...listOf('patterns', members, '        ')
]

const patchAndMinorGroup = [
  '      patch-and-minor:',
  '        applies-to: version-updates',
  ...listOf('update-types', ['patch', 'minor'], '        '),
  ...listOf('patterns', ['*'], '        ')
]

const SET_GROUPS_COMMENT =
  'Dependabot puts a dependency in the first group it matches, so each coupled set comes before the catch-all. A set takes every update type, so even a major arrives as one PR for the whole set.'

const npmGroups = (repoSets) => [
  ...(repoSets.length > 0 ? wrapComment(SET_GROUPS_COMMENT, '    ') : []),
  '    groups:',
  ...repoSets.flatMap((set) => [...setGroup(set), '']),
  ...wrapComment(
    'One rolling PR for every other patch and minor bump. Majors match no group, so Dependabot raises each one on its own: they are the likeliest to break, and the nightly job reads their changelogs before merging.',
    '      '
  ),
  ...patchAndMinorGroup
]

const repoSetsFor = (sets, ecosystem) =>
  sets.filter(
    (set) => set.scope === 'repo' && setEcosystemOf(set) === ecosystem
  )

export const VERSION_UPDATE_TYPES = [
  'version-update:semver-major',
  'version-update:semver-minor',
  'version-update:semver-patch'
]

const ignoredSetLines = ({ name, reason, members }) => [
  `      # ${name}`,
  ...wrapComment(reason, '      '),
  ...members.flatMap((member) => [
    `      - dependency-name: ${quoted(member)}`,
    ...listOf('update-types', VERSION_UPDATE_TYPES, '        ')
  ])
]

const liftWhen = ({ package: packageName, clashesWith }) =>
  clashesWith
    ? `Lift it with tim deps lift when a newer ${packageName} or ${clashesWith} clears it.`
    : `Lift it with tim deps lift when a newer ${packageName} clears it.`

const heldPackageLines = (hold) => [
  `      # held: ${hold.package}, since ${hold.since}`,
  ...[
    hold.reason,
    `Failing test: ${hold.failingTest}`,
    liftWhen(hold),
    ...(hold.link ? [hold.link] : [])
  ].flatMap((text) => wrapComment(text, '      ')),
  `      - dependency-name: ${quoted(hold.package)}`,
  ...listOf('versions', [hold.versions], '        ')
]

const firstVersionAfter = (line) => {
  const [major, minor] = line.split('.').map(Number)
  return `${major}.${minor + 1}`
}

const lineSetLines = ({ name, line, members }) => [
  `      # ${name} stays on ${line}`,
  ...members.flatMap((member) => [
    `      - dependency-name: ${quoted(member)}`,
    ...listOf('versions', [`[${firstVersionAfter(line)},)`], '        ')
  ])
]

const ignoreComment = ({ ignoredSets, lineSets, repoHolds }) => [
  ...(ignoredSets.length > 0
    ? [
        'The nightly job moves these sets in every repo at once, on one branch name, so Dependabot proposes no version update for them. It still raises security updates, because each entry names every version update type.'
      ]
    : []),
  ...(lineSets.length > 0
    ? [
        "A set with a line stays on it: Dependabot proposes only that line's releases, security fixes among them."
      ]
    : []),
  ...(repoHolds.length > 0
    ? [
        'A held package stays at its current version: Dependabot does not propose the versions it breaks, security fixes among them.'
      ]
    : [])
]

const ignoreLines = ({ ignoredSets = [], lineSets = [], repoHolds = [] }) =>
  ignoredSets.length === 0 && lineSets.length === 0 && repoHolds.length === 0
    ? []
    : [
        ...wrapComment(
          ignoreComment({ ignoredSets, lineSets, repoHolds }).join(' '),
          '    '
        ),
        '    ignore:',
        ...ignoredSets.flatMap(ignoredSetLines),
        ...lineSets.flatMap(lineSetLines),
        ...repoHolds.flatMap(heldPackageLines)
      ]

const npmIgnores = (crossRepoSets, repoHolds) => {
  const lines = ignoreLines({
    ignoredSets: crossRepoSets.filter((set) => set.members.length > 0),
    repoHolds
  })
  return lines.length === 0 ? [] : ['', ...lines]
}

const cooldownLines = (cooldownDays) => [
  ...wrapComment(
    `Wait ${cooldownDays} days after a release before proposing it, so a broken release is usually withdrawn first.`,
    '    '
  ),
  '    cooldown:',
  `      default-days: ${cooldownDays}`
]

const scheduleLines = ({ interval, time, timezone }) => [
  '    # Check for updates on this schedule, local time',
  '    schedule:',
  `      interval: ${interval}`,
  `      time: ${quoted(time)}`,
  `      timezone: ${quoted(timezone)}`
]

const directoryLines = (directories) =>
  directories.length === 1
    ? [`    directory: ${directories[0]}`]
    : listOf('directories', directories, '    ')

const patternMatcherOf = (member) => {
  const escaped = member
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`^${escaped.join('.*')}$`)
}

const isNamedByRepo = ({ members }, packageNames) =>
  members
    .map(patternMatcherOf)
    .some((matcher) => packageNames.some((name) => matcher.test(name)))

const repoSetsNamedBy = (repoSets, packageNames) =>
  repoSets.filter((set) => isNamedByRepo(set, packageNames))

const npmUpdate = (
  repo,
  npmDirectories,
  { defaults, sets, holds },
  packageNames
) => [
  '  # Update npm packages',
  '  - package-ecosystem: npm',
  ...directoryLines(npmDirectories),
  `    open-pull-requests-limit: ${defaults.dependabot.openPullRequestsLimit}`,
  '',
  ...npmGroups(repoSetsNamedBy(repoSetsFor(sets, 'npm'), packageNames)),
  ...npmIgnores(
    sets.filter(
      (set) => set.scope === 'cross-repo' && setEcosystemOf(set) === 'npm'
    ),
    holdsOn(holds, { repo, ecosystem: 'npm' })
  ),
  '',
  ...cooldownLines(defaults.cooldownDays),
  '',
  ...scheduleLines(defaults.dependabot.schedule),
  '',
  `    versioning-strategy: ${defaults.dependabot.versioningStrategy}`
]

const blankLineBetween = (...blocks) =>
  blocks
    .filter((block) => block.length > 0)
    .flatMap((block, index) => (index === 0 ? block : ['', ...block]))

const actionsGroupLines = (policyOwner) => [
  ...wrapComment(
    `Same policy as ${policyOwner}: one rolling PR for patch and minor bumps, majors raised one at a time. Action majors change inputs or runtime, so they are the ones worth reading.`,
    '    '
  ),
  '    groups:',
  ...patchAndMinorGroup
]

const githubActionsUpdate = (
  actionsDirectories,
  { policyOwner, groupPatchAndMinor, cooldownDays, schedule }
) =>
  blankLineBetween(
    [
      '  # Update GitHub Actions',
      '  - package-ecosystem: github-actions',
      ...directoryLines(actionsDirectories)
    ],
    groupPatchAndMinor ? actionsGroupLines(policyOwner) : [],
    cooldownLines(cooldownDays),
    scheduleLines(schedule)
  )

const npmActionsSettings = ({ defaults }) => ({
  policyOwner: 'npm',
  groupPatchAndMinor: true,
  cooldownDays: defaults.cooldownDays,
  schedule: defaults.dependabot.schedule
})

const mavenActionsSettings = ({ defaults, maven: { dependabot } }) => ({
  policyOwner: 'Maven',
  groupPatchAndMinor: dependabot.groupPatchAndMinor,
  cooldownDays: defaults.cooldownDays,
  schedule: dependabot.schedule
})

const mavenPatchAndMinorLines = [
  ...wrapComment(
    'One rolling PR for every patch and minor bump. Majors match no group, so Dependabot raises each one on its own.',
    '    '
  ),
  '    groups:',
  ...patchAndMinorGroup
]

const mavenSetGroupLines = (repoSets, { groupPatchAndMinor }) => [
  ...wrapComment(SET_GROUPS_COMMENT, '    '),
  '    groups:',
  ...repoSets.flatMap((set, index) => [
    ...(index === 0 ? [] : ['']),
    ...setGroup(set)
  ]),
  ...(groupPatchAndMinor
    ? [
        '',
        ...wrapComment(
          'One rolling PR for every other patch and minor bump. Every other major matches no group, so Dependabot raises each one on its own.',
          '      '
        ),
        ...patchAndMinorGroup
      ]
    : [])
]

const mavenGroupLines = (repoSets, dependabot) => {
  if (repoSets.length > 0) return mavenSetGroupLines(repoSets, dependabot)
  return dependabot.groupPatchAndMinor ? mavenPatchAndMinorLines : []
}

const mavenUpdate = (repo, mavenDirectory, { defaults, maven, sets, holds }) =>
  blankLineBetween(
    [
      '  # Update Maven packages',
      '  - package-ecosystem: maven',
      `    directory: ${mavenDirectory}`,
      `    open-pull-requests-limit: ${maven.dependabot.openPullRequestsLimit}`
    ],
    mavenGroupLines(repoSetsFor(sets, 'maven'), maven.dependabot),
    ignoreLines({
      lineSets: repoSetsFor(sets, 'maven').filter(({ line }) => line),
      repoHolds: holdsOn(holds, { repo, ecosystem: 'maven' })
    }),
    cooldownLines(defaults.cooldownDays),
    scheduleLines(maven.dependabot.schedule)
  )

const npmUpdateBesideMaven = (repo, npmDirectories, dependencySets, names) =>
  npmDirectories.length === 0
    ? []
    : ['', ...npmUpdate(repo, npmDirectories, dependencySets, names)]

const updatesOf = ({
  repo,
  ecosystem,
  directories,
  dependencySets,
  packageNames
}) =>
  ecosystem === 'maven'
    ? [
        ...mavenUpdate(repo, directories.maven, dependencySets),
        ...npmUpdateBesideMaven(
          repo,
          directories.npm ?? [],
          dependencySets,
          packageNames
        ),
        '',
        ...githubActionsUpdate(
          directories.actions,
          mavenActionsSettings(dependencySets)
        )
      ]
    : [
        ...npmUpdate(repo, directories.npm, dependencySets, packageNames),
        '',
        ...githubActionsUpdate(
          directories.actions,
          npmActionsSettings(dependencySets)
        )
      ]

const DOCKER_UPDATES = [
  {
    ecosystem: 'docker',
    heading: '  # Update the images Dockerfiles are built from'
  },
  {
    ecosystem: 'docker-compose',
    heading: '  # Update the images Compose files run'
  }
]

const DOCKER_IMAGES_GROUP = 'docker-images'

const imageOwnersOf = (sets) =>
  sets.flatMap((set) =>
    [...(set.images ?? []), ...(set.runtime?.images ?? [])].map((image) => ({
      image,
      set
    }))
  )

const ownerOf = (owners, { image }) =>
  owners.find((owner) => owner.image === image)?.set

const uniqueSorted = (values) => [...new Set(values)].sort()

const groupNameOf = (imageName) =>
  imageName.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')

const namesWrittenInSeveralFiles = (files) => {
  const fileCountByName = files
    .flatMap(({ images }) => uniqueSorted(images.map(({ name }) => name)))
    .reduce(
      (counts, name) => counts.set(name, (counts.get(name) ?? 0) + 1),
      new Map()
    )
  return [...fileCountByName]
    .filter(([, count]) => count > 1)
    .map(([name]) => name)
    .sort()
}

const ownedImageSets = (files, owners) => {
  const owned = files.flatMap(({ images }) =>
    images
      .map((image) => ({ image, set: ownerOf(owners, image) }))
      .filter(({ set }) => set)
  )
  return uniqueSorted(owned.map(({ set }) => set.name)).map((setName) => {
    const { name, reason } = owned.find(({ set }) => set.name === setName).set
    const members = uniqueSorted(
      owned
        .filter(({ set }) => set.name === setName)
        .map(({ image }) => image.name)
    )
    return { name, reason, members }
  })
}

const dockerPlanOf = (dockerFiles, ecosystem, owners) => {
  const files = dockerFiles.filter((file) => file.ecosystem === ecosystem)
  const movableFiles = files
    .map((file) => ({
      ...file,
      images: file.images.filter((image) => !ownerOf(owners, image))
    }))
    .filter(({ images }) => images.length > 0)
  const directories = uniqueSorted(
    movableFiles.map(({ path }) => dependabotFolderOf(path))
  )
  const scannedFiles = files.filter(({ path }) =>
    directories.includes(dependabotFolderOf(path))
  )
  return {
    ecosystem,
    directories,
    imageNames: uniqueSorted(
      movableFiles.flatMap(({ images }) => images.map(({ name }) => name))
    ),
    sharedNames: namesWrittenInSeveralFiles(movableFiles),
    ignoredSets: ownedImageSets(scannedFiles, owners)
  }
}

const sharedImageGroupLines = (sharedNames) =>
  sharedNames.length === 0
    ? []
    : [
        ...wrapComment(
          'Each of these images is written in more than one file, so one pull request moves it in all of them.',
          '    '
        ),
        '    groups:',
        ...sharedNames.flatMap((name, index) => [
          ...(index === 0 ? [] : ['']),
          `      ${groupNameOf(name)}:`,
          '        applies-to: version-updates',
          ...listOf('patterns', [name], '        ')
        ])
      ]

const dockerIgnoreLines = (ignoredSets) =>
  ignoredSets.length === 0
    ? []
    : [
        ...wrapComment(
          'A set moves these images with the packages they must match, so Dependabot proposes no update for them.',
          '    '
        ),
        '    ignore:',
        ...ignoredSets.flatMap(ignoredSetLines)
      ]

const multiEcosystemMembershipLines = [
  ...wrapComment(
    'An image is written in both Dockerfiles and Compose files, so both updates join one group and one pull request moves every image, on the group schedule.',
    '    '
  ),
  `    multi-ecosystem-group: ${DOCKER_IMAGES_GROUP}`,
  ...listOf('patterns', ['*'], '    ')
]

const dockerUpdate = (
  { ecosystem, directories, sharedNames, ignoredSets },
  { heading, inMultiEcosystemGroup, defaults, docker }
) =>
  blankLineBetween(
    [
      heading,
      `  - package-ecosystem: ${ecosystem}`,
      ...directoryLines(directories),
      ...(inMultiEcosystemGroup
        ? []
        : [
            `    open-pull-requests-limit: ${docker.dependabot.openPullRequestsLimit}`
          ])
    ],
    inMultiEcosystemGroup ? [] : sharedImageGroupLines(sharedNames),
    dockerIgnoreLines(ignoredSets),
    cooldownLines(defaults.cooldownDays),
    inMultiEcosystemGroup
      ? multiEcosystemMembershipLines
      : scheduleLines(docker.dependabot.schedule)
  )

const dockerPlansOf = (dockerFiles, { sets }) => {
  const owners = imageOwnersOf(sets)
  const plans = DOCKER_UPDATES.map(({ ecosystem }) =>
    dockerPlanOf(dockerFiles, ecosystem, owners)
  )
  const [dockerfileNames, composeNames] = plans.map(
    ({ imageNames }) => imageNames
  )
  return {
    plans,
    inMultiEcosystemGroup: dockerfileNames.some((name) =>
      composeNames.includes(name)
    )
  }
}

const dockerUpdates = ({ plans, inMultiEcosystemGroup }, dependencySets) =>
  plans
    .map((plan, index) => ({ plan, heading: DOCKER_UPDATES[index].heading }))
    .filter(({ plan }) => plan.directories.length > 0)
    .flatMap(({ plan, heading }) => [
      '',
      ...dockerUpdate(plan, {
        heading,
        inMultiEcosystemGroup,
        ...dependencySets
      })
    ])

const multiEcosystemGroupLines = (
  { inMultiEcosystemGroup },
  { docker: { dependabot } }
) =>
  inMultiEcosystemGroup
    ? [
        'multi-ecosystem-groups:',
        ...wrapComment(
          'The docker and docker-compose updates below share an image, so they move together on this schedule, local time.',
          '  '
        ),
        `  ${DOCKER_IMAGES_GROUP}:`,
        '    schedule:',
        `      interval: ${dependabot.schedule.interval}`,
        `      time: ${quoted(dependabot.schedule.time)}`,
        `      timezone: ${quoted(dependabot.schedule.timezone)}`,
        ''
      ]
    : []

const DEFAULT_DIRECTORIES = {
  npm: { npm: ['/'], actions: ['/'] },
  maven: { maven: '/', actions: ['/'] }
}

/**
 * The text of a repo's `.github/dependabot.yml`, generated from the
 * workspace's coupled package sets. The same sets always give the same
 * text, so a file can be compared with it byte for byte.
 *
 * @param {object} args
 * @param {string} args.repo - Named in the header's regenerate command; only the holds that list it are ignored
 * @param {{defaults: object, maven: object, sets: object[], holds: object[]}} args.dependencySets - From `loadDependencySets`
 * @param {'npm'|'maven'} [args.ecosystem='npm'] - The package manager to update beside GitHub Actions. npm takes the sets, `defaults` and npm holds; Maven takes `maven`, Maven holds and an ignore for each Maven set's `line`
 * @param {{npm?: string[], maven?: string, actions: string[]}} [args.directories] - Folders relative to the GitHub repo's root: the npm projects', the Maven project's, and those holding the workflows and composite actions to update. A Maven repo gets an npm update too when `npm` lists any folder
 * @param {{path: string, ecosystem: 'docker'|'docker-compose', images: object[]}[]} [args.dockerFiles] - From `findDockerFiles`, with paths relative to the GitHub repo's root. Each folder holding an image no set moves gets a `docker` or `docker-compose` update
 * @param {string[]} args.packageNames - The npm packages the npm projects' `package.json` files declare, from `declaredPackageNamesIn`. An npm repo-scoped set gets a group only when one of them matches a member
 * @returns {string}
 */
export const renderDependabotConfig = ({
  repo,
  dependencySets,
  ecosystem = 'npm',
  directories = DEFAULT_DIRECTORIES[ecosystem],
  dockerFiles = [],
  packageNames
}) => {
  const dockerPlans = dockerPlansOf(dockerFiles, dependencySets)
  return [
    `# Generated by \`tim deps dependabot ${repo} --write\` from`,
    `# ${DEPENDENCY_SETS_FILE} in the trade-imports workspace. Change that`,
    '# file and regenerate. A hand edit here fails `--check`.',
    'version: 2',
    '',
    ...multiEcosystemGroupLines(dockerPlans, dependencySets),
    'updates:',
    ...updatesOf({
      repo,
      ecosystem,
      directories,
      dependencySets,
      packageNames
    }),
    ...dockerUpdates(dockerPlans, dependencySets),
    ''
  ].join('\n')
}
