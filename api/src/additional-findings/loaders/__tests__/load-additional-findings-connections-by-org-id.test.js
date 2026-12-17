import { dbNameFromFile } from 'arango-tools'
import { setupI18n } from '@lingui/core'

import { ensureDatabase as ensure } from '../../../testUtilities'
import englishMessages from '../../../locale/en/messages'
import frenchMessages from '../../../locale/fr/messages'
import { cleanseInput } from '../../../validators'
import { loadAdditionalFindingsConnectionsByOrgId } from '../index'
import dbschema from '../../../../database.json'

const { DB_PASS: rootPass, DB_URL: url } = process.env

describe('given the loadAdditionalFindingsConnectionsByOrgId loader', () => {
  let query, drop, truncate, collections, i18n, org, otherOrg, domainA, domainB, archivedDomain, otherDomain

  const consoleOutput = []
  const mockedConsole = (output) => consoleOutput.push(output)

  beforeAll(async () => {
    console.error = mockedConsole
    console.warn = mockedConsole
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
    i18n = setupI18n({
      locale: 'en',
      localeData: { en: { plurals: {} }, fr: { plurals: {} } },
      locales: ['en', 'fr'],
      messages: { en: englishMessages.messages, fr: frenchMessages.messages },
    })
  })

  beforeEach(async () => {
    consoleOutput.length = 0
    org = await collections.organizations.save({ _key: 'org' })
    otherOrg = await collections.organizations.save({ _key: 'other-org' })
    domainA = await collections.domains.save({ _key: 'a', domain: 'a.example.ca' })
    domainB = await collections.domains.save({ _key: 'b', domain: 'b.example.ca' })
    archivedDomain = await collections.domains.save({ _key: 'archived', domain: 'old.example.ca', archived: true })
    otherDomain = await collections.domains.save({ _key: 'other', domain: 'other.example.ca' })
    await collections.claims.save({ _from: org._id, _to: domainA._id })
    await collections.claims.save({ _from: org._id, _to: domainB._id })
    await collections.claims.save({ _from: org._id, _to: archivedDomain._id })
    await collections.claims.save({ _from: otherOrg._id, _to: otherDomain._id })
  })

  afterEach(async () => {
    await truncate()
  })

  afterAll(async () => {
    await drop()
  })

  const buildLoader = (overrides = {}) =>
    loadAdditionalFindingsConnectionsByOrgId({
      query,
      userKey: '1',
      cleanseInput,
      i18n,
      ...overrides,
    })

  const saveFinding = (overrides) =>
    collections.additionalFindings.save({
      domain: domainA._id,
      status: 'active',
      subject: 'a.example.ca',
      source: 'subdomain-takeover',
      findingType: 'subdomain-takeover-cname',
      confidence: 'confirmed',
      reasonCode: 'NXDOMAIN',
      firstSeen: '2024-01-01T00:00:00.000Z',
      lastSeen: '2024-01-01T00:00:00.000Z',
      occurrenceCount: 1,
      ...overrides,
    })

  const keysOf = (connection) => connection.edges.map(({ node }) => node._key)

  /**
   *   key       | domain   | lastSeen | confidence | findingType
   *   a1        | a        | 01-05    | confirmed  | cname
   *   b1        | b        | 01-04    | probable   | ns
   *   a2        | a        | 01-03    | suspected  | ns
   *   archived1 | archived | 01-06    | confirmed  | cname
   * plus a resolved finding and a finding on another org's domain that must never appear.
   */
  const seedOrgFindings = async () => {
    await saveFinding({ _key: 'a1', lastSeen: '2024-01-05T00:00:00.000Z', confidence: 'confirmed' })
    await saveFinding({
      _key: 'b1',
      domain: domainB._id,
      subject: 'b.example.ca',
      lastSeen: '2024-01-04T00:00:00.000Z',
      confidence: 'probable',
      findingType: 'subdomain-takeover-ns',
    })
    await saveFinding({
      _key: 'a2',
      lastSeen: '2024-01-03T00:00:00.000Z',
      confidence: 'suspected',
      findingType: 'subdomain-takeover-ns',
    })
    await saveFinding({ _key: 'archived1', domain: archivedDomain._id, lastSeen: '2024-01-06T00:00:00.000Z' })
    await saveFinding({ _key: 'resolved', status: 'resolved', lastSeen: '2024-02-01T00:00:00.000Z' })
    await saveFinding({ _key: 'other', domain: otherDomain._id, lastSeen: '2024-02-02T00:00:00.000Z' })
  }

  describe('scoping', () => {
    it("returns only active findings on the organization's non-archived domains", async () => {
      await seedOrgFindings()

      const connection = await buildLoader()({ orgId: org._id, permission: 'user', first: 10 })

      expect(keysOf(connection)).toEqual(['a1', 'b1', 'a2'])
      expect(connection.totalCount).toBe(3)
    })

    it('includes findings on archived domains for super admins', async () => {
      await seedOrgFindings()

      const connection = await buildLoader()({ orgId: org._id, permission: 'super_admin', first: 10 })

      expect(keysOf(connection)).toEqual(['archived1', 'a1', 'b1', 'a2'])
    })

    it("does not return another organization's findings", async () => {
      await seedOrgFindings()

      const connection = await buildLoader()({ orgId: otherOrg._id, permission: 'user', first: 10 })

      expect(keysOf(connection)).toEqual(['other'])
    })

    it('returns an empty connection when the organization has no findings', async () => {
      const connection = await buildLoader()({ orgId: org._id, permission: 'user', first: 10 })

      expect(connection).toEqual({
        edges: [],
        totalCount: 0,
        pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null },
      })
    })
  })

  describe('search and filters', () => {
    it.each([
      { search: 'b.example.ca', expected: ['b1'] },
      { search: 'A.EXAMPLE.CA', expected: ['a1', 'a2'] },
      { search: '%example%', expected: ['a1', 'b1', 'a2'] },
      { search: 'nomatch', expected: [] },
      { search: '', expected: ['a1', 'b1', 'a2'] },
    ])('searching for "$search" returns $expected', async ({ search, expected }) => {
      await seedOrgFindings()

      const connection = await buildLoader()({ orgId: org._id, permission: 'user', first: 10, search })

      expect(keysOf(connection)).toEqual(expected)
      expect(connection.totalCount).toBe(expected.length)
    })

    it.each([
      { filters: { confidence: ['confirmed'] }, expected: ['a1'] },
      { filters: { confidence: ['probable', 'suspected'] }, expected: ['b1', 'a2'] },
      { filters: { findingTypes: ['subdomain-takeover-ns'] }, expected: ['b1', 'a2'] },
      { filters: { confidence: ['suspected'], findingTypes: ['subdomain-takeover-ns'] }, expected: ['a2'] },
      { filters: { confidence: [], findingTypes: [] }, expected: ['a1', 'b1', 'a2'] },
      { filters: null, expected: ['a1', 'b1', 'a2'] },
    ])('filtering by $filters returns $expected', async ({ filters, expected }) => {
      await seedOrgFindings()

      const connection = await buildLoader()({ orgId: org._id, permission: 'user', first: 10, filters })

      expect(keysOf(connection)).toEqual(expected)
      expect(connection.totalCount).toBe(expected.length)
    })
  })

  describe('ordering and pagination', () => {
    it('orders by confidence ascending', async () => {
      await seedOrgFindings()

      const connection = await buildLoader()({
        orgId: org._id,
        permission: 'user',
        first: 10,
        orderBy: { field: 'confidence', direction: 'ASC' },
      })

      expect(keysOf(connection)).toEqual(['a2', 'b1', 'a1'])
    })

    it('walks forward and back across domains without duplicates', async () => {
      await seedOrgFindings()
      const loader = buildLoader()

      const pageOne = await loader({ orgId: org._id, permission: 'user', first: 2 })
      const pageTwo = await loader({ orgId: org._id, permission: 'user', first: 2, after: pageOne.pageInfo.endCursor })
      const back = await loader({ orgId: org._id, permission: 'user', last: 2, before: pageTwo.pageInfo.startCursor })

      expect(keysOf(pageOne)).toEqual(['a1', 'b1'])
      expect(pageOne.pageInfo).toMatchObject({ hasNextPage: true, hasPreviousPage: false })
      expect(keysOf(pageTwo)).toEqual(['a2'])
      expect(pageTwo.pageInfo).toMatchObject({ hasNextPage: false, hasPreviousPage: true })
      expect(pageTwo.totalCount).toBe(3)
      expect(keysOf(back)).toEqual(['a1', 'b1'])
    })
  })

  describe('error handling', () => {
    it('rejects when orgId is missing', async () => {
      const failingQuery = jest.fn()

      await expect(buildLoader({ query: failingQuery })({ first: 5 })).rejects.toEqual(
        new Error("You must provide an `orgId` to retrieve an organization's findings."),
      )
      expect(failingQuery).not.toHaveBeenCalled()
    })

    it('rejects when no page size is given', async () => {
      const failingQuery = jest.fn()

      await expect(buildLoader({ query: failingQuery })({ orgId: org._id })).rejects.toEqual(
        new Error(
          'You must provide a `first`, `last` or `limit` value to properly paginate the `AdditionalFinding` connection.',
        ),
      )
      expect(failingQuery).not.toHaveBeenCalled()
    })

    it('reports a friendly error and logs when the database query fails', async () => {
      const query = jest.fn().mockRejectedValue(new Error('Database error occurred.'))

      await expect(buildLoader({ query })({ orgId: org._id, first: 5 })).rejects.toEqual(
        new Error('Unable to load additional findings. Please try again.'),
      )

      expect(consoleOutput).toEqual([
        `Database error occurred while user: 1 was trying to get additional findings for organization '${org._id}' with cursor 'undefined', error: Error: Database error occurred.`,
      ])
    })
  })
})
