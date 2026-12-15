import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { markWorkspaceRoot } from './workspace-marker.js'

export const makePrototypeWorkspace = ({
  overlayId,
  pin = 'b'.repeat(40),
  liveDataPages = [],
  files = {}
}) => {
  const workspace = mkdtempSync(join(tmpdir(), 'tim-prototype-'))
  markWorkspaceRoot(workspace)
  const prototypeRoot = join(workspace, 'repos', 'trade-imports-prototype')
  const overlayDir = join(prototypeRoot, 'overlays', overlayId)
  const everyFile = {
    'app/config/real-frontends.json': JSON.stringify({
      frontends: { plants: { sets: { [overlayId]: { liveDataPages } } } }
    }),
    [`overlays/${overlayId}/overlay.json`]: JSON.stringify({ pin }),
    ...files
  }
  Object.entries(everyFile).forEach(([file, text]) => {
    mkdirSync(dirname(join(prototypeRoot, file)), { recursive: true })
    writeFileSync(join(prototypeRoot, file), text)
  })
  return {
    workspace,
    prototypeRoot,
    overlayDir,
    remove: () => rmSync(workspace, { recursive: true, force: true })
  }
}
