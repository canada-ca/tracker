import { dbNameFromFile } from 'arango-tools'
import { ensureDatabase as ensure } from '../../../testUtilities'
import { setupI18n } from '@lingui/core'

import { loadDomainOwnershipByDomainId } from '../load-domain-ownership-by-domain-id'
import { checkSuperAdmin } from '../../checks'
import englishMessages from '../../../locale/en/messages'
import frenchMessages from '../../../locale/fr/messages'
import dbschema from '../../../../database.json'

const { DB_PASS: rootPass, DB_URL: url } = process.env

const orgDetails = (slug) => ({
  en: {
    slug,
    acronym: 'TBS',
    name: slug,
    zone: 'FED',
    sector: 'TBS',
    country: 'Canada',
    province: 'Ontario',
    city: 'Ottawa',
  },
  fr: {
    slug: `${slug}-fr`,
    acronym: 'SCT',
    name: slug,
    zone: 'FED',
    sector: 'TBS',
    country: 'Canada',
    province: 'Ontario',
    city: 'Ottawa',
  },
})

describe('given the loadDomainOwnershipByDomainId loader', () => {
  let query, drop, truncate, collections, i18n

  const consoleOutput = []
  const mockedError = (output) => consoleOutput.push(output)

  beforeAll(() => {
    console.error = mockedError
  })
  afterEach(() => {
    consoleOutput.length = 0
  })

  describe('given a successful domain ownership load', () => {
    let user, org, domain

    const buildLoader = () =>
      loadDomainOwnershipByDomainId({
        query,
        userKey: user._key,
        i18n: {},
        checkSuperAdmin: checkSuperAdmin({ query, userKey: user._key, i18n: {} }),
      })

    beforeAll(async () => {
      ;({ query, drop, truncate, collections } = await ensure({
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

    beforeEach(async () => {
      user = await collections.users.save({
        userName: 'test.account@istio.actually.exists',
        displayName: 'Test Account',
        tfaValidated: false,
        emailValidated: false,
      })
      org = await collections.organizations.save({ verified: false, orgDetails: orgDetails('owning-org') })
      domain = await collections.domains.save({ domain: 'test.gc.ca', lastRan: null, selectors: [] })
      await collections.ownership.save({ _from: org._id, _to: domain._id })
    })

    afterEach(async () => {
      await truncate()
    })

    afterAll(async () => {
      await drop()
    })

    describe('when user is affiliated with the org that owns the domain', () => {
      beforeEach(async () => {
        await collections.affiliations.save({ _from: org._id, _to: user._id, permission: 'user' })
      })

      it('returns true', async () => {
        expect(await buildLoader().load(domain._id)).toBe(true)
      })
    })

    describe('when user has a pending affiliation with the org that owns the domain', () => {
      beforeEach(async () => {
        await collections.affiliations.save({ _from: org._id, _to: user._id, permission: 'pending' })
      })

      it('returns false', async () => {
        expect(await buildLoader().load(domain._id)).toBe(false)
      })
    })

    describe('when user has no affiliation with the org that owns the domain', () => {
      it('returns false', async () => {
        expect(await buildLoader().load(domain._id)).toBe(false)
      })
    })

    describe('when the owning org is verified and user belongs to another verified org', () => {
      beforeEach(async () => {
        await query`UPDATE ${org._key} WITH { verified: true } IN organizations`
        const otherOrg = await collections.organizations.save({ verified: true, orgDetails: orgDetails('other-org') })
        await collections.affiliations.save({ _from: otherOrg._id, _to: user._id, permission: 'user' })
      })

      it('returns true', async () => {
        expect(await buildLoader().load(domain._id)).toBe(true)
      })
    })

    describe('when user is a super admin', () => {
      let unownedDomain

      beforeEach(async () => {
        const superAdminOrg = await collections.organizations.save({ orgDetails: orgDetails('super-admin') })
        await collections.affiliations.save({ _from: superAdminOrg._id, _to: user._id, permission: 'super_admin' })
        unownedDomain = await collections.domains.save({ domain: 'unowned.gc.ca', lastRan: null, selectors: [] })
      })

      it('returns whether each domain has any owning org', async () => {
        expect(await buildLoader().loadMany([domain._id, unownedDomain._id])).toEqual([true, false])
      })
    })

    describe('when loading multiple domain IDs in one batch', () => {
      let unownedDomain

      beforeEach(async () => {
        unownedDomain = await collections.domains.save({ domain: 'unowned.gc.ca', lastRan: null, selectors: [] })
        await collections.affiliations.save({ _from: org._id, _to: user._id, permission: 'user' })
      })

      it('returns ownership for each domain from a single query', async () => {
        const countingQuery = jest.fn(query)
        const loader = loadDomainOwnershipByDomainId({
          query: countingQuery,
          userKey: user._key,
          i18n: {},
          checkSuperAdmin: checkSuperAdmin({ query: countingQuery, userKey: user._key, i18n: {} }),
        })

        const result = await loader.loadMany([domain._id, unownedDomain._id])

        expect({ result, queries: countingQuery.mock.calls.length }).toEqual({ result: [true, false], queries: 2 })
      })
    })
  })

  describe('given an unsuccessful domain ownership load', () => {
    describe('language is set to english', () => {
      beforeAll(() => {
        i18n = setupI18n({
          locale: 'en',
          localeData: { en: { plurals: {} }, fr: { plurals: {} } },
          locales: ['en', 'fr'],
          messages: { en: englishMessages.messages, fr: frenchMessages.messages },
        })
      })

      describe('database error on batch domain ownership check', () => {
        it('throws an error', async () => {
          const mockQuery = jest.fn().mockRejectedValue(new Error('Database error occurred.'))
          const loader = loadDomainOwnershipByDomainId({
            query: mockQuery,
            userKey: '1',
            i18n,
            checkSuperAdmin: async () => false,
          })

          await expect(loader.load('domains/1')).rejects.toThrow(
            'Ownership check error. Unable to request domain information.',
          )

          expect(consoleOutput).toEqual([
            `Database error when checking domain ownership for user: users/1: Error: Database error occurred.`,
          ])
        })
      })

      describe('cursor error on batch domain ownership check', () => {
        it('throws an error', async () => {
          const errorCursor = {
            forEach() {
              throw new Error('Cursor error occurred.')
            },
          }
          const mockQuery = jest.fn().mockResolvedValue(errorCursor)
          const loader = loadDomainOwnershipByDomainId({
            query: mockQuery,
            userKey: '1',
            i18n,
            checkSuperAdmin: async () => false,
          })

          await expect(loader.load('domains/1')).rejects.toThrow(
            'Ownership check error. Unable to request domain information.',
          )

          expect(consoleOutput).toEqual([
            `Cursor error when checking domain ownership for user: users/1: Error: Cursor error occurred.`,
          ])
        })
      })
    })
  })
})
