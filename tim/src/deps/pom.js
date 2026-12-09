const DEFAULT_PLUGIN_GROUP = 'org.apache.maven.plugins'
const SPRING_BOOT_GROUP = 'org.springframework.boot'
const SPRING_BOOT_MANAGERS = new Set([
  'spring-boot-starter-parent',
  'spring-boot-dependencies'
])

/**
 * The properties Spring Boot reads to choose a version it manages, and
 * the `groupId:artifactId` each one moves. Setting one in a POM overrides
 * Spring Boot's choice where Dependabot cannot see it.
 */
export const SPRING_BOOT_MANAGED_PROPERTIES = {
  'testcontainers.version': 'org.testcontainers:testcontainers-bom',
  'httpcore5.version': 'org.apache.httpcomponents.core5:httpcore5',
  'httpclient5.version': 'org.apache.httpcomponents.client5:httpclient5',
  'jackson-bom.version': 'com.fasterxml.jackson:jackson-bom',
  'netty.version': 'io.netty:netty-bom',
  'logback.version': 'ch.qos.logback:logback-classic',
  'snakeyaml.version': 'org.yaml:snakeyaml',
  'mockito.version': 'org.mockito:mockito-bom',
  'junit-jupiter.version': 'org.junit:junit-bom',
  'postgresql.version': 'org.postgresql:postgresql',
  'flyway.version': 'org.flywaydb:flyway-core',
  'mongodb.version': 'org.mongodb:mongodb-driver-bom',
  'tomcat.version': 'org.apache.tomcat.embed:tomcat-embed-core'
}

const blankedComments = (xml) =>
  xml.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ' '))

const lineAt = (text, offset) => text.slice(0, offset).split('\n').length

const blocksOf = (text, tag) =>
  [...text.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map(
    (match) => ({
      body: match[1],
      start: match.index,
      bodyStart: match.index + tag.length + 2,
      end: match.index + match[0].length
    })
  )

const blankedBlocks = (body, tags) =>
  tags.reduce(
    (text, tag) =>
      text.replace(new RegExp(`<${tag}>[\\s\\S]*?</${tag}>`, 'g'), (block) =>
        block.replace(/[^\n]/g, ' ')
      ),
    body
  )

const childOf = (body, tag) => {
  const match = new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`).exec(body)
  return match ? { value: match[1], offset: match.index } : null
}

const propertiesOf = (text) => {
  const [block] = blocksOf(text, 'properties')
  if (!block) return {}
  return Object.fromEntries(
    [...block.body.matchAll(/<([\w.-]+)>\s*([^<]*?)\s*<\/\1>/g)].map(
      (match) => [
        match[1],
        {
          value: match[2],
          line: lineAt(text, block.bodyStart + match.index)
        }
      ]
    )
  )
}

const PROPERTY_REFERENCE = /^\$\{([\w.-]+)\}$/

const versionOf = ({ text, properties, body, bodyStart }) => {
  const version = childOf(body, 'version')
  if (!version) return null
  const reference = PROPERTY_REFERENCE.exec(version.value)
  if (!reference) {
    if (version.value.includes('${')) return null
    return {
      version: version.value,
      line: lineAt(text, bodyStart + version.offset)
    }
  }
  const property = properties[reference[1]]
  if (!property || property.value.includes('${')) return null
  return {
    version: property.value,
    property: reference[1],
    line: property.line
  }
}

const insideAny = (ranges) => (offset) =>
  ranges.some(({ start, end }) => offset > start && offset < end)

const coordinateEntry = ({ text, properties }, block, kind, defaultGroup) => {
  const body = blankedBlocks(block.body, [
    'exclusions',
    'dependencies',
    'configuration',
    'executions',
    'annotationProcessorPaths'
  ])
  const groupId = childOf(body, 'groupId')?.value ?? defaultGroup
  const artifactId = childOf(body, 'artifactId')?.value
  if (!groupId || !artifactId) return null
  const version = versionOf({
    text,
    properties,
    body,
    bodyStart: block.bodyStart
  })
  if (!version) return null
  return {
    package: `${groupId}:${artifactId}`,
    current: version.version,
    source: {
      kind,
      ...(version.property ? { property: version.property } : {}),
      line: version.line
    },
    usesProperty: version.property ?? null,
    imports: kind === 'bom'
  }
}

const isImportedBom = (body) =>
  childOf(body, 'scope')?.value === 'import' &&
  childOf(body, 'type')?.value === 'pom'

const dependencyEntries = (pom, inManagement) =>
  blocksOf(pom.text, 'dependency').map((block) =>
    coordinateEntry(
      pom,
      block,
      inManagement(block.start) && isImportedBom(block.body)
        ? 'bom'
        : 'dependency'
    )
  )

const pathEntries = (pom) =>
  blocksOf(pom.text, 'path').map((block) =>
    coordinateEntry(pom, block, 'dependency')
  )

const pluginEntries = (pom) =>
  blocksOf(pom.text, 'plugin').map((block) =>
    coordinateEntry(pom, block, 'plugin', DEFAULT_PLUGIN_GROUP)
  )

const parentEntry = ({ text, properties }) => {
  const [block] = blocksOf(text, 'parent')
  if (!block) return null
  const entry = coordinateEntry({ text, properties }, block, 'parent')
  return entry && { ...entry, imports: true }
}

const isSpringBootManager = (entry) => {
  const [groupId, artifactId] = entry.package.split(':')
  return groupId === SPRING_BOOT_GROUP && SPRING_BOOT_MANAGERS.has(artifactId)
}

const managedOverrideEntries = ({ properties }, entries) => {
  if (!entries.some((entry) => entry.imports && isSpringBootManager(entry))) {
    return []
  }
  const referenced = new Set(entries.map(({ usesProperty }) => usesProperty))
  return Object.entries(SPRING_BOOT_MANAGED_PROPERTIES)
    .filter(([property]) => properties[property] && !referenced.has(property))
    .filter(([property]) => !properties[property].value.includes('${'))
    .map(([property, packageName]) => ({
      package: packageName,
      current: properties[property].value,
      source: {
        kind: 'managed-override',
        property,
        line: properties[property].line
      }
    }))
}

const firstOfEach = (entries) => {
  const seen = new Set()
  return entries.filter((entry) => {
    const key = `${entry.package}@${entry.current}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const withoutWorkingFields = ({ usesProperty, imports, ...entry }) => entry

/**
 * Every versioned coordinate a `pom.xml` sets: its `<parent>`, each BOM
 * it imports in `<dependencyManagement>`, each dependency, annotation
 * processor path and plugin with a `<version>`, and, under a Spring Boot
 * parent or BOM, each property in {@link SPRING_BOOT_MANAGED_PROPERTIES}
 * that overrides a version Spring Boot manages. A `${property}` version
 * is resolved from `<properties>`, and its line is the property's. A
 * version that cannot be resolved is left out, as is a second entry for
 * the same coordinate at the same version.
 *
 * @param {string} pomText
 * @returns {{package: string, current: string, source: {kind: 'parent'|'bom'|'dependency'|'plugin'|'managed-override', property?: string, line: number}}[]}
 */
export const pomCoordinates = (pomText) => {
  const text = blankedComments(pomText)
  const pom = { text, properties: propertiesOf(text) }
  const managementRanges = blocksOf(text, 'dependencyManagement')
  const inManagement = insideAny(managementRanges)
  const entries = [
    parentEntry(pom),
    ...dependencyEntries(pom, inManagement),
    ...pathEntries(pom),
    ...pluginEntries(pom)
  ].filter(Boolean)
  return firstOfEach([...entries, ...managedOverrideEntries(pom, entries)]).map(
    withoutWorkingFields
  )
}
