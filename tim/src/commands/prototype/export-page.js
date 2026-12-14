import { exportPage } from '../../prototype-page/export/index.js'
import { registrationFor } from './overlay-set.js'

const exportPageOf = ({ overlayId, pageId, client, custom }) =>
  exportPage({ client, overlayId, pageId, custom })

export const registerExportPage = registrationFor({
  name: 'export-page',
  description:
    "Print one real page's words, fields and form as JSON, read at the overlay's pinned commit. Needs the prototype running.",
  example: 'tim prototype export-page high-risk-plants arrival-status --json',
  work: exportPageOf,
  custom: true
})
