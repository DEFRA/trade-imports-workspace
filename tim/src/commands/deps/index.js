import { register as registerApprovals } from './approvals.js'
import { register as registerCheck } from './check.js'
import { register as registerDependabot } from './dependabot.js'
import { register as registerDrift } from './drift.js'
import { register as registerEvidence } from './evidence.js'
import { register as registerHolds } from './holds.js'
import { register as registerNode } from './node.js'
import { register as registerPolicy } from './policy.js'
import { register as registerSource } from './source.js'
import { register as registerVersions } from './versions.js'

export const register = (program, { timVersion }) => {
  const deps = program
    .command('deps')
    .description(
      'Packages that must move together, from config/dependency-sets.json: the Dependabot config generated from them, the merge policy for an upgrade, the changelog evidence a changelog-driven upgrade needs, the packages held at their current version, the changes a person has approved in advance, how far each repo is behind, the versions a registry has published, where a package keeps its changelog, the Node set with its DEFRA base image, and checks on the dependency declarations of one repo'
    )

  registerDependabot(deps, { timVersion })
  registerPolicy(deps, { timVersion })
  registerEvidence(deps, { timVersion })
  registerHolds(deps, { timVersion })
  registerApprovals(deps, { timVersion })
  registerDrift(deps, { timVersion })
  registerVersions(deps, { timVersion })
  registerSource(deps, { timVersion })
  registerNode(deps, { timVersion })
  registerCheck(deps, { timVersion })
}
