const {createContext} = require('../create-context.js')
const { createI18n } = require('../create-i18n')
const { emailVerificationKey, passwordResetKey, tokenize } = require('../auth')

describe('given the create context function', () => {
  describe('request authorization token is not set', () => {
    it('returns object with userKey as "NO_USER"', async () => {
      const context = await createContext({
        query: jest.fn(),
        transaction: jest.fn(),
        collections: [],
        req: {headers: {}, language: 'en'},
        res: {},
      })

      expect(context.userKey).toEqual('NO_USER')
    })
  })

  describe('request authorization token is set', () => {
    it('returns object with userKey as value', async () => {
      const context = await createContext({
        query: jest.fn(),
        transaction: jest.fn(),
        collections: [],
        req: {
          language: 'en',
          headers: {
            authorization: tokenize({parameters: {userKey: '1234'}}),
          },
        },
        res: {},
      })

      expect(context.userKey).toEqual('1234')
    })

    it('returns object with affiliation data source', async () => {
      const context = await createContext({
        query: jest.fn(),
        transaction: jest.fn(),
        collections: [],
        req: {
          language: 'en',
          headers: {
            authorization: tokenize({parameters: {userKey: '1234'}}),
          },
        },
        res: {},
      })

      expect(context.dataSources.affiliation).toBeDefined()
      expect(context.dataSources.affiliation.byKey).toBeDefined()
      expect(context.dataSources.affiliation.connectionsByUserId).toBeDefined()
      expect(context.dataSources.affiliation.connectionsByOrgId).toBeDefined()
    })
  })

  describe('request authorization token was sent in an email', () => {
    it.each([
      ['password reset', passwordResetKey],
      ['email verification', emailVerificationKey],
    ])('rejects a %s token', async (_purpose, secret) => {
      await expect(
        createContext({
          query: jest.fn(),
          transaction: jest.fn(),
          collections: [],
          req: {
            language: 'en',
            headers: {
              authorization: tokenize({ parameters: { userKey: '1234' }, secret }),
            },
          },
          res: {},
          i18n: createI18n('en'),
        }),
      ).rejects.toThrow('Invalid token, please sign in.')
    })
  })
})
