import { getFrontendOrigin } from '../frontend-origin'

describe('getFrontendOrigin', () => {
  beforeAll(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it.each([
    ['suivi.test', 'https://suivi.test'],
    ['SUIVI.TEST', 'https://suivi.test'],
    ['suivi.test:443', 'https://tracker.test'],
    ['ker.test', 'https://tracker.test'],
    ['tracker.test@not-allowed.test', 'https://tracker.test'],
    [undefined, 'https://tracker.test'],
  ])('maps host %p to %p', (host, expectedOrigin) => {
    expect(getFrontendOrigin(host)).toEqual(expectedOrigin)
  })
})
