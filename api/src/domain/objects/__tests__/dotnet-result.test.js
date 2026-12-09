import { graphql, GraphQLList, GraphQLSchema, GraphQLString } from 'graphql'
import { dbNameFromFile } from 'arango-tools'
import { createQuerySchema } from '../../../query'
import { createMutationSchema } from '../../../mutation'
import { createUserContextGenerator, ensureDatabase as ensure } from '../../../testUtilities'
import dbschema from '../../../../database.json'
import { createI18n } from '../../../create-i18n'
import { collectionNames } from '../../../collection-names'
import { DotnetStatusEnum } from '../../../enums'
import { CveID } from '../../../scalars'
import { dotnetResultType } from '../dotnet-result'

const { DB_PASS: rootPass, DB_URL: url, AUTHENTICATED_KEY, HASHING_SALT } = process.env

const schema = new GraphQLSchema({
  query: createQuerySchema(),
  mutation: createMutationSchema(),
})
const consoleOutput = []
const mockedInfo = (output) => consoleOutput.push(output)
const mockedWarn = (output) => consoleOutput.push(output)
const mockedError = (output) => consoleOutput.push(output)
console.info = mockedInfo
console.warn = mockedWarn
console.error = mockedError

const i18n = createI18n('en')

const source = `
  query {
    findDomainByDomain(domain: "dotnet.domain.gc.ca") {
      dotnetResult {
        status
        builds
        advisories
        cves
        evidence
      }
    }
  }
`

describe('given the dotnetResult object', () => {
  describe('testing its field definitions', () => {
    it('has the dotnetResult fields', () => {
      const fields = dotnetResultType.getFields()

      expect({
        status: fields.status.type,
        builds: fields.builds.type,
        advisories: fields.advisories.type,
        cves: fields.cves.type,
        evidence: fields.evidence.type,
      }).toEqual({
        status: DotnetStatusEnum,
        builds: new GraphQLList(GraphQLString),
        advisories: new GraphQLList(GraphQLString),
        cves: new GraphQLList(CveID),
        evidence: new GraphQLList(GraphQLString),
      })
    })
  })

  describe('read through the domain dotnetResult field', () => {
    let db, query, drop, truncate, collections, transaction, createUserContext, userWithAccess, userWithoutAccess

    beforeAll(async () => {
      ;({ db, query, drop, truncate, collections, transaction } = await ensure({
        variables: {
          dbname: dbNameFromFile(__filename),
          username: 'root',
          rootPassword: rootPass,
          password: rootPass,
          url,
        },
        schema: dbschema,
      }))

      createUserContext = createUserContextGenerator({
        db,
        query,
        transaction,
        collectionNames,
        i18n,
        secret: AUTHENTICATED_KEY,
        salt: HASHING_SALT,
      })
    })

    beforeEach(async () => {
      userWithAccess = await collections.users.save({
        userName: 'with.access@email.gc.ca',
        emailValidated: true,
      })
      userWithoutAccess = await collections.users.save({
        userName: 'without.access@email.gc.ca',
        emailValidated: true,
      })
      const org = await collections.organizations.save({
        orgDetails: {
          en: { slug: 'test-org', acronym: 'TO' },
          fr: { slug: 'org-test', acronym: 'OT' },
        },
      })
      const domain = await collections.domains.save({
        domain: 'dotnet.domain.gc.ca',
        slug: 'dotnet-domain-gc-ca',
        dotnetResult: {
          status: 'confirmed',
          builds: ['4.8.4797.0'],
          advisories: [],
          cves: ['CVE-2026-142748'],
          evidence: ['x-build header: 4.8.4797.0', 'ASP.NET_SessionId cookie'],
        },
      })
      await collections.affiliations.save({ _from: org._id, _to: userWithAccess._id, permission: 'user' })
      await collections.claims.save({ _from: org._id, _to: domain._id })
    })

    afterEach(async () => {
      consoleOutput.length = 0
      await truncate()
    })

    afterAll(async () => {
      await drop()
    })

    it('returns the scan-derived result to a user with permission for the domain', async () => {
      const contextValue = await createUserContext({ userKey: userWithAccess._key, loginRequiredBool: false })

      const response = await graphql({ schema, source, contextValue })

      expect(response).toEqual({
        data: {
          findDomainByDomain: {
            dotnetResult: {
              status: 'CONFIRMED',
              builds: ['4.8.4797.0'],
              advisories: [],
              cves: ['CVE-2026-142748'],
              evidence: ['x-build header: 4.8.4797.0', 'ASP.NET_SessionId cookie'],
            },
          },
        },
      })
    })

    it('returns null without an error to a user without permission for the domain', async () => {
      const contextValue = await createUserContext({ userKey: userWithoutAccess._key, loginRequiredBool: false })

      const response = await graphql({ schema, source, contextValue })

      expect(response).toEqual({
        data: {
          findDomainByDomain: {
            dotnetResult: null,
          },
        },
      })
    })
  })
})
