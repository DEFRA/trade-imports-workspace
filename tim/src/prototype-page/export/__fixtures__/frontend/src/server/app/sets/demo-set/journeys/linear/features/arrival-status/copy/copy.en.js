export const copy = {
  title: 'Has the consignment arrived in Great Britain?',
  statusHints: {
    'already-arrived': (days) =>
      `You must notify no later than ${days} days after arrival.`,
    'not-yet-arrived': 'You will give the expected date of landing.'
  },
  errors: {
    arrivalStatus: 'Select whether the consignment has arrived'
  }
}
