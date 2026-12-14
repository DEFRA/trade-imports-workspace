export const copy = {
  title: 'Has the consignment reached Great Britain?',
  closingNote: 'You can change this answer until you submit.',
  statusHints: {
    'already-arrived': (days) =>
      `You must notify no later than ${days} days after arrival.`
  },
  errors: {
    arrivalStatus: 'Select whether the consignment has arrived'
  }
}
