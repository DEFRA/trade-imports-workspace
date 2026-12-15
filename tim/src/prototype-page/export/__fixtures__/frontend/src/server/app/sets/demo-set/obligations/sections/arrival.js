import { equalsGate } from '../../../../model/equals-gate.js'

export const commodityType = {
  id: 'commodity-type-id',
  name: 'commodityType',
  status: 'mandatory'
}

export const arrivalStatus = {
  id: 'arrival-status-id',
  name: 'arrivalStatus',
  status: 'mandatory',
  applyTo: equalsGate(
    commodityType,
    'plants-for-planting',
    { inScope: true, status: 'mandatory' },
    { inScope: false }
  )
}

export const originCountry = {
  id: 'origin-country-id',
  name: 'originCountry',
  status: 'optional'
}

export const arrivalDate = {
  id: 'arrival-date-id',
  name: 'arrivalDate',
  status: 'mandatory'
}

export const contactName = {
  id: 'contact-name-id',
  name: 'contactName',
  status: 'mandatory'
}

export const contactEmail = {
  id: 'contact-email-id',
  name: 'contactEmail',
  status: 'mandatory'
}

export const notes = {
  id: 'notes-id',
  name: 'notes',
  status: 'optional'
}
