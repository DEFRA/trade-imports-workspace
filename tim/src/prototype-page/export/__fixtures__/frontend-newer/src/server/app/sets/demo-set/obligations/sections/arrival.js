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
