import { dbNameFromFile } from 'arango-tools'
import { ensureDatabase as ensure } from '../../../testUtilities'
import bcrypt from 'bcryptjs'
import { graphql, GraphQLSchema, GraphQLError } from 'graphql'
import { toGlobalId } from 'graphql-relay'
import { setupI18n } from '@lingui/core'
import { v4 as uuidv4 } from 'uuid'

import englishMessages from '../../../locale/en/messages'
import frenchMessages from '../../../locale/fr/messages'
import { createQuerySchema } from '../../../query'
import { createMutationSchema } from '../../../mutation'
import { cleanseInput } from '../../../validators'
import { tokenize, verifyToken } from '../../../auth'
import { loadUserByKey } from '../../loaders'
import dbschema from '../../../../database.json'
import { collectionNames } from '../../../collection-names'
import jwt from 'jsonwebtoken'
import ms from 'ms'

const {
  DB_PASS: rootPass,
  DB_URL: url,
  SIGN_IN_KEY,
  REFRESH_TOKEN_EXPIRY,
  AUTH_TOKEN_EXPIRY,
  REFRESH_KEY,
} = process.env

describe('authenticate user account', () => {
  let query, drop, truncate, schema, collections, transaction, mockTokenize

  const consoleOutput = []
  const mockedInfo = (output) => consoleOutput.push(output)
  const mockedWarn = (output) => consoleOutput.push(output)
  const mockedError = (output) => consoleOutput.push(output)
  beforeAll(() => {
    console.info = mockedInfo
    console.warn = mockedWarn
    console.error = mockedError
    // Create GQL Schema
    schema = new GraphQLSchema({
      query: createQuerySchema(),
      mutation: createMutationSchema(),
    })
    mockTokenize = jest.fn().mockReturnValue('token')
  })
  afterEach(() => {
    consoleOutput.length = 0
  })
  describe('given successful authentication', () => {
    beforeAll(async () => {
      // Generate DB Items
      ;({ query, drop, truncate, collections, transaction } = await ensure({
        variables: {
          dbname: dbNameFromFile(__filename),
          username: 'root',
          rootPassword: rootPass,
          password: rootPass,
          url,
        },

        schema: dbschema,
      }))
    })
    afterEach(async () => {
      await truncate()
    })
    afterAll(async () => {
      await drop()
    })
    describe('user does not enable rememberMe', () => {
      beforeEach(async () => {
        await collections.users.save({
          userName: 'test.account@istio.actually.exists',
          displayName: 'Test Account',
          phoneValidated: false,
          emailValidated: false,
          tfaCode: 123456,
          tfaCodeId: 'code-id',
          tfaCodePurpose: 'signIn',
          refreshInfo: {
            refreshId: '123',
            rememberMe: false,
            expiresAt: '',
          },
        })
      })
      it('returns users information and JWT', async () => {
        let cursor = await query`
          FOR user IN users
            FILTER user.userName == "test.account@istio.actually.exists"
            RETURN user
        `
        let user = await cursor.next()

        const token = tokenize({
          parameters: { userKey: user._key, tfaCodeId: 'code-id' },
          secret: String(SIGN_IN_KEY),
        })

        const mockedCookie = jest.fn()
        const mockedResponse = { cookie: mockedCookie }

        const response = await graphql({
          schema,
          source: `
            mutation {
              authenticate(
                input: {
                  sendMethod: EMAIL
                  authenticationCode: 123456
                  authenticateToken: "${token}"
                }
              ) {
                result {
                  ... on AuthResult {
                    authToken
                    user {
                      id
                      userName
                      displayName
                      phoneValidated
                      emailValidated
                    }
                  }
                  ... on AuthenticateError {
                    code
                    description
                  }
                }
              }
            }
          `,
          rootValue: null,
          contextValue: {
            query,
            collections: collectionNames,
            transaction,
            uuidv4,
            response: mockedResponse,
            auth: {
              bcrypt,
              tokenize: mockTokenize,
              verifyToken: verifyToken({}),
            },
            validators: {
              cleanseInput,
            },
            loaders: {
              loadUserByKey: loadUserByKey({ query }),
            },
          },
        })

        const expectedResult = {
          data: {
            authenticate: {
              result: {
                authToken: 'token',
                user: {
                  id: `${toGlobalId('user', user._key)}`,
                  userName: 'test.account@istio.actually.exists',
                  displayName: 'Test Account',
                  phoneValidated: false,
                  emailValidated: true,
                },
              },
            },
          },
        }

        cursor = await query`
          FOR user IN users
            FILTER user.userName == "test.account@istio.actually.exists"
            RETURN user
        `
        user = await cursor.next()

        expect(response).toEqual(expectedResult)

        expect(user.tfaCode).toEqual(null)

        expect(mockedCookie).toHaveBeenCalledWith('refresh_token', 'token', {
          httpOnly: true,
          expires: 0,
          sameSite: true,
          secure: true,
        })

        expect(consoleOutput).toEqual([`User: ${user._key} successfully authenticated their account.`])
      })
    })
    describe('user has rememberMe enabled', () => {
      beforeEach(async () => {
        await collections.users.save({
          userName: 'test.account@istio.actually.exists',
          displayName: 'Test Account',
          phoneValidated: false,
          emailValidated: false,
          tfaCode: 123456,
          tfaCodeId: 'code-id',
          tfaCodePurpose: 'signIn',
          refreshInfo: {
            refreshId: '123',
            rememberMe: true,
            expiresAt: '',
          },
        })
      })
      it('returns users information and JWT', async () => {
        let cursor = await query`
          FOR user IN users
            FILTER user.userName == "test.account@istio.actually.exists"
            RETURN user
        `
        let user = await cursor.next()

        const token = tokenize({
          parameters: { userKey: user._key, tfaCodeId: 'code-id' },
          secret: String(SIGN_IN_KEY),
        })

        const mockedCookie = jest.fn()
        const mockedResponse = { cookie: mockedCookie }

        const authToken = tokenize({
          expiresIn: AUTH_TOKEN_EXPIRY,
          parameters: { userKey: user._key, tfaCodeId: 'code-id' },
          secret: String(SIGN_IN_KEY),
        })
        const refreshToken = tokenize({
          expiresIn: REFRESH_TOKEN_EXPIRY,
          parameters: { userKey: user._key, uuid: '456' },
          secret: String(REFRESH_KEY),
        })

        const mockedTokenize = jest.fn().mockReturnValueOnce(authToken).mockReturnValueOnce(refreshToken)

        const response = await graphql({
          schema,
          source: `
            mutation {
              authenticate(
                input: {
                  sendMethod: EMAIL
                  authenticationCode: 123456
                  authenticateToken: "${token}"
                }
              ) {
                result {
                  ... on AuthResult {
                    authToken
                    user {
                      id
                      userName
                      displayName
                      phoneValidated
                      emailValidated
                    }
                  }
                  ... on AuthenticateError {
                    code
                    description
                  }
                }
              }
            }
          `,
          rootValue: null,
          contextValue: {
            query,
            collections: collectionNames,
            transaction,
            uuidv4,
            response: mockedResponse,
            jwt,
            auth: {
              bcrypt,
              tokenize: mockedTokenize,
              verifyToken: verifyToken({}),
            },
            validators: {
              cleanseInput,
            },
            loaders: {
              loadUserByKey: loadUserByKey({ query }),
            },
          },
        })

        const expectedResult = {
          data: {
            authenticate: {
              result: {
                authToken: authToken,
                user: {
                  id: `${toGlobalId('user', user._key)}`,
                  userName: 'test.account@istio.actually.exists',
                  displayName: 'Test Account',
                  phoneValidated: false,
                  emailValidated: true,
                },
              },
            },
          },
        }

        cursor = await query`
          FOR user IN users
            FILTER user.userName == "test.account@istio.actually.exists"
            RETURN user
        `
        user = await cursor.next()

        expect(response).toEqual(expectedResult)

        expect(user.tfaCode).toEqual(null)

        expect(mockedCookie).toHaveBeenCalledWith('refresh_token', refreshToken, {
          httpOnly: true,
          maxAge: ms(REFRESH_TOKEN_EXPIRY),
          sameSite: true,
          secure: true,
        })

        expect(consoleOutput).toEqual([`User: ${user._key} successfully authenticated their account.`])
      })
    })
  })
  describe('given unsuccessful authentication', () => {
    let i18n
    describe('users language is set to english', () => {
      beforeAll(() => {
        i18n = setupI18n({
          locale: 'en',
          localeData: {
            en: { plurals: {} },
            fr: { plurals: {} },
          },
          locales: ['en', 'fr'],
          messages: {
            en: englishMessages.messages,
            fr: frenchMessages.messages,
          },
        })
      })
      describe('when userKey in token is undefined', () => {
        it('returns an error message', async () => {
          const token = tokenize({
            parameters: { userKey: undefined },
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction,
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: loadUserByKey({ query }),
              },
            },
          })

          const error = {
            data: {
              authenticate: {
                result: {
                  code: 400,
                  description: 'Token value incorrect, please sign in again.',
                },
              },
            },
          }

          expect(response).toEqual(error)
          expect(consoleOutput).toEqual([`Authentication token does not contain the userKey`])
        })
      })
      describe('when userKey is not a field in the token parameters', () => {
        it('returns an error message', async () => {
          const token = tokenize({
            parameters: {},
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction,
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: loadUserByKey({ query }),
              },
            },
          })

          const error = {
            data: {
              authenticate: {
                result: {
                  code: 400,
                  description: 'Token value incorrect, please sign in again.',
                },
              },
            },
          }

          expect(response).toEqual(error)
          expect(consoleOutput).toEqual([`Authentication token does not contain the userKey`])
        })
      })
      describe('when user cannot be found in database', () => {
        it('returns an error message', async () => {
          const token = tokenize({
            parameters: { userKey: 1, tfaCodeId: 'code-id' },
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction: jest.fn().mockReturnValue({
                step: jest.fn().mockReturnValue({ next: jest.fn().mockReturnValue(undefined) }),
                abort: jest.fn(),
              }),
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: {
                  load: jest.fn().mockReturnValue(undefined),
                },
              },
            },
          })

          const error = {
            data: {
              authenticate: {
                result: {
                  code: 400,
                  description: 'Unable to authenticate. Please try again.',
                },
              },
            },
          }

          expect(response).toEqual(error)
          expect(consoleOutput).toEqual([`User: 1 attempted to authenticate, no account is associated with this id.`])
        })
      })
      describe('when tfa codes do not match', () => {
        beforeAll(async () => {
          // Generate DB Items
          ;({ query, drop, truncate, collections, transaction } = await ensure({
            variables: {
              dbname: dbNameFromFile(__filename),
              username: 'root',
              rootPassword: rootPass,
              password: rootPass,
              url,
            },

            schema: dbschema,
          }))
        })
        afterEach(async () => {
          await truncate()
        })
        afterAll(async () => {
          await drop()
        })
        it('returns an error message, clears the code and counts the attempt', async () => {
          const savedUser = await collections.users.save({
            userName: 'test.account@istio.actually.exists',
            tfaCode: 123456,
            tfaCodeId: 'code-id',
            tfaCodePurpose: 'signIn',
            failedLoginAttempts: 0,
            refreshInfo: { refreshId: '123', rememberMe: false, expiresAt: '' },
          })
          const token = tokenize({
            parameters: { userKey: savedUser._key, tfaCodeId: 'code-id' },
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction,
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: loadUserByKey({ query }),
              },
            },
          })

          const error = [new GraphQLError('Incorrect TFA code. Please sign in again.')]

          expect(response.errors).toEqual(error)
          expect(consoleOutput).toEqual([
            `User: ${savedUser._key} attempted to authenticate their account, however the tfaCodes did not match.`,
          ])

          const stored = await (await query`FOR u IN users FILTER u._key == ${savedUser._key} RETURN u`).next()
          expect(stored.tfaCode).toEqual(null)
          expect(stored.failedLoginAttempts).toEqual(1)
        })
      })
      describe('transaction step error occurs', () => {
        describe('when clearing tfa code and setting refresh id', () => {
          it('throws an error', async () => {
            const token = tokenize({
              parameters: { userKey: 123, tfaCodeId: 'code-id' },
              secret: String(SIGN_IN_KEY),
            })

            const response = await graphql({
              schema,
              source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 123456
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
              rootValue: null,
              contextValue: {
                i18n,
                query,
                collections: collectionNames,
                transaction: jest.fn().mockReturnValue({
                  step: jest.fn().mockRejectedValue(new Error('Transaction step error')),
                  abort: jest.fn(),
                }),
                uuidv4,
                auth: {
                  bcrypt,
                  tokenize,
                  verifyToken: verifyToken({}),
                },
                validators: {
                  cleanseInput,
                },
                loaders: {
                  loadUserByKey: {
                    load: jest.fn().mockReturnValue({
                      _key: 123,
                      tfaCode: 123456,
                      refreshInfo: {
                        remember: false,
                      },
                    }),
                  },
                },
              },
            })

            const error = [new GraphQLError('Unable to authenticate. Please try again.')]

            expect(response.errors).toEqual(error)
            expect(consoleOutput).toEqual([
              `Trx step error occurred when checking tfa code for user: 123 during authentication: Error: Transaction step error`,
            ])
          })
        })
      })
      describe('transaction commit error occurs', () => {
        describe('when user attempts to authenticate', () => {
          it('throws an error', async () => {
            const token = tokenize({
              parameters: { userKey: 123, tfaCodeId: 'code-id' },
              secret: String(SIGN_IN_KEY),
            })

            const response = await graphql({
              schema,
              source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 123456
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
              rootValue: null,
              contextValue: {
                i18n,
                query,
                collections: collectionNames,
                transaction: jest.fn().mockReturnValue({
                  step: jest.fn().mockReturnValue({
                    next: jest.fn().mockReturnValue({ ok: true, locked: false, user: { _key: 123 } }),
                  }),
                  commit: jest.fn().mockRejectedValue(new Error('Transaction commit error')),
                  abort: jest.fn(),
                }),
                uuidv4,
                auth: {
                  bcrypt,
                  tokenize,
                  verifyToken: verifyToken({}),
                },
                validators: {
                  cleanseInput,
                },
                loaders: {
                  loadUserByKey: {
                    load: jest.fn().mockReturnValue({
                      _key: 123,
                      tfaCode: 123456,
                      refreshInfo: {
                        remember: false,
                      },
                    }),
                  },
                },
              },
            })

            const error = [new GraphQLError('Unable to authenticate. Please try again.')]

            expect(response.errors).toEqual(error)
            expect(consoleOutput).toEqual([
              `Trx commit error occurred while user: 123 attempted to authenticate: Error: Transaction commit error`,
            ])
          })
        })
      })
    })
    describe('users language is set to french', () => {
      beforeAll(() => {
        i18n = setupI18n({
          locale: 'fr',
          localeData: {
            en: { plurals: {} },
            fr: { plurals: {} },
          },
          locales: ['en', 'fr'],
          messages: {
            en: englishMessages.messages,
            fr: frenchMessages.messages,
          },
        })
      })
      describe('when userKey in token is undefined', () => {
        it('returns an error message', async () => {
          const token = tokenize({
            parameters: { userKey: undefined },
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction,
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: loadUserByKey({ query }),
              },
            },
          })

          const error = {
            data: {
              authenticate: {
                result: {
                  code: 400,
                  description: 'La valeur du jeton est incorrecte, veuillez vous connecter à nouveau.',
                },
              },
            },
          }

          expect(response).toEqual(error)
          expect(consoleOutput).toEqual([`Authentication token does not contain the userKey`])
        })
      })
      describe('when userKey is not a field in the token parameters', () => {
        it('returns an error message', async () => {
          const token = tokenize({
            parameters: {},
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction,
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: loadUserByKey({ query }),
              },
            },
          })

          const error = {
            data: {
              authenticate: {
                result: {
                  code: 400,
                  description: 'La valeur du jeton est incorrecte, veuillez vous connecter à nouveau.',
                },
              },
            },
          }

          expect(response).toEqual(error)
          expect(consoleOutput).toEqual([`Authentication token does not contain the userKey`])
        })
      })
      describe('when user cannot be found in database', () => {
        it('returns an error message', async () => {
          const token = tokenize({
            parameters: { userKey: 1, tfaCodeId: 'code-id' },
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction: jest.fn().mockReturnValue({
                step: jest.fn().mockReturnValue({ next: jest.fn().mockReturnValue(undefined) }),
                abort: jest.fn(),
              }),
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: {
                  load: jest.fn().mockReturnValue(undefined),
                },
              },
            },
          })

          const error = {
            data: {
              authenticate: {
                result: {
                  code: 400,
                  description: "Impossible de s'authentifier. Veuillez réessayer.",
                },
              },
            },
          }

          expect(response).toEqual(error)
          expect(consoleOutput).toEqual([`User: 1 attempted to authenticate, no account is associated with this id.`])
        })
      })
      describe('when tfa codes do not match', () => {
        beforeAll(async () => {
          // Generate DB Items
          ;({ query, drop, truncate, collections, transaction } = await ensure({
            variables: {
              dbname: dbNameFromFile(__filename),
              username: 'root',
              rootPassword: rootPass,
              password: rootPass,
              url,
            },

            schema: dbschema,
          }))
        })
        afterEach(async () => {
          await truncate()
        })
        afterAll(async () => {
          await drop()
        })
        it('returns an error message, clears the code and counts the attempt', async () => {
          const savedUser = await collections.users.save({
            userName: 'test.account@istio.actually.exists',
            tfaCode: 123456,
            tfaCodeId: 'code-id',
            tfaCodePurpose: 'signIn',
            failedLoginAttempts: 0,
            refreshInfo: { refreshId: '123', rememberMe: false, expiresAt: '' },
          })
          const token = tokenize({
            parameters: { userKey: savedUser._key, tfaCodeId: 'code-id' },
            secret: String(SIGN_IN_KEY),
          })
          const response = await graphql({
            schema,
            source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 654321
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
            rootValue: null,
            contextValue: {
              i18n,
              query,
              collections: collectionNames,
              transaction,
              uuidv4,
              auth: {
                bcrypt,
                tokenize,
                verifyToken: verifyToken({}),
              },
              validators: {
                cleanseInput,
              },
              loaders: {
                loadUserByKey: loadUserByKey({ query }),
              },
            },
          })

          const error = [new GraphQLError('Code TFA incorrect. Veuillez vous reconnecter.')]

          expect(response.errors).toEqual(error)
          expect(consoleOutput).toEqual([
            `User: ${savedUser._key} attempted to authenticate their account, however the tfaCodes did not match.`,
          ])

          const stored = await (await query`FOR u IN users FILTER u._key == ${savedUser._key} RETURN u`).next()
          expect(stored.tfaCode).toEqual(null)
          expect(stored.failedLoginAttempts).toEqual(1)
        })
      })
      describe('transaction step error occurs', () => {
        describe('when clearing tfa code and setting refresh id', () => {
          it('throws an error', async () => {
            const token = tokenize({
              parameters: { userKey: 123, tfaCodeId: 'code-id' },
              secret: String(SIGN_IN_KEY),
            })

            const response = await graphql({
              schema,
              source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 123456
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
              rootValue: null,
              contextValue: {
                i18n,
                query,
                collections: collectionNames,
                transaction: jest.fn().mockReturnValue({
                  step: jest.fn().mockRejectedValue(new Error('Transaction step error')),
                  abort: jest.fn(),
                }),
                uuidv4,
                auth: {
                  bcrypt,
                  tokenize,
                  verifyToken: verifyToken({}),
                },
                validators: {
                  cleanseInput,
                },
                loaders: {
                  loadUserByKey: {
                    load: jest.fn().mockReturnValue({
                      _key: 123,
                      tfaCode: 123456,
                      refreshInfo: {
                        remember: false,
                      },
                    }),
                  },
                },
              },
            })

            const error = [new GraphQLError("Impossible de s'authentifier. Veuillez réessayer.")]

            expect(response.errors).toEqual(error)
            expect(consoleOutput).toEqual([
              `Trx step error occurred when checking tfa code for user: 123 during authentication: Error: Transaction step error`,
            ])
          })
        })
      })
      describe('transaction commit error occurs', () => {
        describe('when user attempts to authenticate', () => {
          it('throws an error', async () => {
            const token = tokenize({
              parameters: { userKey: 123, tfaCodeId: 'code-id' },
              secret: String(SIGN_IN_KEY),
            })

            const response = await graphql({
              schema,
              source: `
              mutation {
                authenticate(
                  input: {
                    sendMethod: EMAIL
                    authenticationCode: 123456
                    authenticateToken: "${token}"
                  }
                ) {
                  result {
                    ... on AuthResult {
                      authToken
                      user {
                        id
                        userName
                        displayName
                        phoneValidated
                        emailValidated
                      }
                    }
                    ... on AuthenticateError {
                      code
                      description
                    }
                  }
                }
              }
            `,
              rootValue: null,
              contextValue: {
                i18n,
                query,
                collections: collectionNames,
                transaction: jest.fn().mockReturnValue({
                  step: jest.fn().mockReturnValue({
                    next: jest.fn().mockReturnValue({ ok: true, locked: false, user: { _key: 123 } }),
                  }),
                  commit: jest.fn().mockRejectedValue(new Error('Transaction commit error')),
                  abort: jest.fn(),
                }),
                uuidv4,
                auth: {
                  bcrypt,
                  tokenize,
                  verifyToken: verifyToken({}),
                },
                validators: {
                  cleanseInput,
                },
                loaders: {
                  loadUserByKey: {
                    load: jest.fn().mockReturnValue({
                      _key: 123,
                      tfaCode: 123456,
                      refreshInfo: {
                        remember: false,
                      },
                    }),
                  },
                },
              },
            })

            const error = [new GraphQLError("Impossible de s'authentifier. Veuillez réessayer.")]

            expect(response.errors).toEqual(error)
            expect(consoleOutput).toEqual([
              `Trx commit error occurred while user: 123 attempted to authenticate: Error: Transaction commit error`,
            ])
          })
        })
      })
    })
  })

  describe('given repeated or replayed second-factor attempts', () => {
    let i18n, user
    const mockedCookie = jest.fn()
    const authenticateField = (alias, code, token) => `
      ${alias}: authenticate(input: { sendMethod: EMAIL, authenticationCode: ${code}, authenticateToken: "${token}" }) {
        result {
          ... on AuthResult {
            authToken
          }
          ... on AuthenticateError {
            code
            description
          }
        }
      }
    `
    const runMutation = (source) =>
      graphql({
        schema,
        source,
        rootValue: null,
        contextValue: {
          i18n,
          query,
          collections: collectionNames,
          transaction,
          uuidv4,
          jwt,
          response: { cookie: mockedCookie },
          auth: { bcrypt, tokenize: mockTokenize, verifyToken: verifyToken({}) },
          validators: { cleanseInput },
          loaders: { loadUserByKey: loadUserByKey({ query }) },
        },
      })
    const storedUser = async () => (await query`FOR u IN users FILTER u._key == ${user._key} RETURN u`).next()
    const saveUser = async (fields = {}) => {
      user = await collections.users.save({
        userName: 'test.account@istio.actually.exists',
        emailValidated: false,
        tfaCode: 123456,
        tfaCodeId: 'code-id',
        tfaCodePurpose: 'signIn',
        failedLoginAttempts: 0,
        refreshInfo: { refreshId: '123', rememberMe: false, expiresAt: '' },
        ...fields,
      })
    }
    beforeAll(async () => {
      i18n = setupI18n({
        locale: 'en',
        localeData: { en: { plurals: {} }, fr: { plurals: {} } },
        locales: ['en', 'fr'],
        messages: { en: englishMessages.messages, fr: frenchMessages.messages },
      })
      ;({ query, drop, truncate, collections, transaction } = await ensure({
        variables: {
          dbname: dbNameFromFile(__filename),
          username: 'root',
          rootPassword: rootPass,
          password: rootPass,
          url,
        },
        schema: dbschema,
      }))
    })
    afterEach(async () => {
      mockedCookie.mockClear()
      await truncate()
    })
    afterAll(async () => {
      await drop()
    })
    it('rejects the correct code in an alias that follows a wrong guess in the same request', async () => {
      await saveUser()
      const token = tokenize({ parameters: { userKey: user._key, tfaCodeId: 'code-id' }, secret: String(SIGN_IN_KEY) })

      const response = await runMutation(`mutation {
        ${authenticateField('first', 654321, token)}
        ${authenticateField('second', 123456, token)}
      }`)

      expect(response.errors).toEqual([
        new GraphQLError('Incorrect TFA code. Please sign in again.'),
        new GraphQLError('Incorrect TFA code. Please sign in again.'),
      ])
      expect(mockedCookie).not.toHaveBeenCalled()
      expect((await storedUser()).failedLoginAttempts).toEqual(2)
    })
    it('rejects a code when the token was issued for a different code', async () => {
      await saveUser()
      const token = tokenize({
        parameters: { userKey: user._key, tfaCodeId: 'earlier-code-id' },
        secret: String(SIGN_IN_KEY),
      })

      const response = await runMutation(`mutation { ${authenticateField('authenticate', 123456, token)} }`)

      expect(response.errors).toEqual([new GraphQLError('Incorrect TFA code. Please sign in again.')])
      const stored = await storedUser()
      expect(stored.tfaCode).toEqual(null)
      expect(stored.failedLoginAttempts).toEqual(1)
    })
    it('rejects a token that is not tied to a code', async () => {
      await saveUser()
      const token = tokenize({ parameters: { userKey: user._key }, secret: String(SIGN_IN_KEY) })

      const response = await runMutation(`mutation { ${authenticateField('authenticate', 123456, token)} }`)

      expect(response.data.authenticate.result).toEqual({
        code: 400,
        description: 'Token value incorrect, please sign in again.',
      })
    })
    it('returns the lockout error once the failed attempt limit is reached', async () => {
      await saveUser({ failedLoginAttempts: 10 })
      const token = tokenize({ parameters: { userKey: user._key, tfaCodeId: 'code-id' }, secret: String(SIGN_IN_KEY) })

      const response = await runMutation(`mutation { ${authenticateField('authenticate', 123456, token)} }`)

      expect(response.data.authenticate.result).toEqual({
        code: 401,
        description: 'Too many failed login attempts, please reset your password, and try again.',
      })
      expect(mockedCookie).not.toHaveBeenCalled()
      const stored = await storedUser()
      expect(stored.tfaCode).toEqual(null)
      expect(stored.failedLoginAttempts).toEqual(10)
    })
  })
})
