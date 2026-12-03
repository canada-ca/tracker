import { GraphQLSchema, parse, specifiedRules, validate } from 'graphql'

import { createQuerySchema } from '../../query'
import { createMutationSchema } from '../../mutation'
import {
  limitSensitiveMutations,
  SENSITIVE_MUTATIONS,
  SENSITIVE_MUTATION_LIMIT_MESSAGE,
} from '../limit-sensitive-mutations'

describe('limitSensitiveMutations validation rule', () => {
  let schema
  const consoleOutput = []
  beforeAll(() => {
    console.warn = (output) => consoleOutput.push(output)
    schema = new GraphQLSchema({
      query: createQuerySchema(),
      mutation: createMutationSchema(),
    })
  })
  afterEach(() => {
    consoleOutput.length = 0
  })

  const errorsFor = (source) =>
    validate(schema, parse(source), [...specifiedRules, limitSensitiveMutations()]).map((err) => err.message)

  const authenticateField = (alias, code) => `
    ${alias ? `${alias}: ` : ''}authenticate(
      input: { sendMethod: EMAIL, authenticationCode: ${code}, authenticateToken: "token" }
    ) {
      result {
        ... on AuthResult {
          authToken
        }
      }
    }
  `

  it('lists only mutations that exist in the schema', () => {
    const mutationFields = Object.keys(schema.getMutationType().getFields())
    expect(mutationFields).toEqual(expect.arrayContaining(SENSITIVE_MUTATIONS))
  })

  it('allows a single authenticate mutation', () => {
    expect(errorsFor(`mutation { ${authenticateField(null, 123456)} }`)).toEqual([])
    expect(consoleOutput).toEqual([])
  })

  it('rejects aliased authenticate mutations in one operation', () => {
    expect(
      errorsFor(`mutation {
        ${authenticateField('a', 100000)}
        ${authenticateField('b', 100001)}
        ${authenticateField('c', 100002)}
      }`),
    ).toEqual([SENSITIVE_MUTATION_LIMIT_MESSAGE])
    expect(consoleOutput).toEqual(['User attempted to run 3 sensitive mutations in one request.'])
  })

  it('rejects different sensitive mutations in one operation', () => {
    expect(
      errorsFor(`mutation {
        signIn(input: { userName: "a@b.ca", password: "pw" }) {
          result {
            ... on SignInError {
              code
            }
          }
        }
        ${authenticateField(null, 123456)}
      }`),
    ).toEqual([SENSITIVE_MUTATION_LIMIT_MESSAGE])
  })

  it('counts mutations reached through fragments and inline fragments', () => {
    expect(
      errorsFor(`
        mutation {
          ...Guesses
          ... on Mutation {
            ${authenticateField('c', 100002)}
          }
        }
        fragment Guesses on Mutation {
          ${authenticateField('a', 100000)}
          ${authenticateField('b', 100001)}
        }
      `),
    ).toEqual([SENSITIVE_MUTATION_LIMIT_MESSAGE])
  })

  it('does not count a field repeated under the same response key twice', () => {
    expect(
      errorsFor(`
        mutation {
          ...Guess
          ...Guess
        }
        fragment Guess on Mutation {
          ${authenticateField('a', 100000)}
        }
      `),
    ).toEqual([])
  })

  it('rejects aliased mutations that send email to a chosen address', () => {
    expect(
      errorsFor(`mutation {
        a: updateUserProfile(input: { userName: "a@example.com" }) {
          result {
            __typename
          }
        }
        b: updateUserProfile(input: { userName: "b@example.com" }) {
          result {
            __typename
          }
        }
      }`),
    ).toEqual([SENSITIVE_MUTATION_LIMIT_MESSAGE])
  })

  it('allows several mutations that are not sensitive mutations', () => {
    expect(
      errorsFor(`mutation {
        a: completeTour(input: { tourId: "a" }) {
          result {
            __typename
          }
        }
        b: completeTour(input: { tourId: "b" }) {
          result {
            __typename
          }
        }
      }`),
    ).toEqual([])
  })

  it('ignores queries', () => {
    expect(errorsFor(`query { a: isUserAdmin b: isUserAdmin }`)).toEqual([])
  })
})
