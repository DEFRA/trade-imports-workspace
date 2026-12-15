import { register as registerSetup } from './setup.js'
import { registerExportPage } from './export-page.js'
import { registerAdopt } from './adopt.js'
import { registerPinBump } from './pin-bump.js'
import { registerTake, registerLetGo } from './take.js'
import { registerHandoff } from './handoff.js'
import { registerWords } from './words.js'

export const register = (program, { timVersion }) => {
  const prototype = program
    .command('prototype')
    .description(
      'Commands for a designer working on the plants prototype or the design prototype from the workspace'
    )

  registerSetup(prototype, { timVersion })
  registerExportPage(prototype, { timVersion })
  registerTake(prototype, { timVersion })
  registerLetGo(prototype, { timVersion })
  registerPinBump(prototype, { timVersion })
  registerAdopt(prototype, { timVersion })
  registerHandoff(prototype, { timVersion })
  registerWords(prototype, { timVersion })
}
