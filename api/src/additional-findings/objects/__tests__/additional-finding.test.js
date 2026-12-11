import { GraphQLObjectType } from 'graphql'
import { toGlobalId } from 'graphql-relay'

import { additionalFinding } from '../additional-finding'
import { nodeInterface } from '../../../node'
import { domainType } from '../../../domain/objects'

describe('given the additionalFinding object', () => {
  const fields = additionalFinding.getFields()

  it('is a GraphQLObjectType named AdditionalFinding that implements the node interface', () => {
    expect(additionalFinding).toBeInstanceOf(GraphQLObjectType)
    expect(additionalFinding.name).toBe('AdditionalFinding')
    expect(additionalFinding.getInterfaces()).toContain(nodeInterface)
  })

  describe('field resolvers', () => {
    it('resolves the global id from the finding id', () => {
      expect(fields.id.resolve({ id: '123' })).toEqual(toGlobalId('additionalFinding', '123'))
    })

    it.each([
      { field: 'firstSeen', stored: '2024-01-01T00:00:00.000Z', expected: new Date('2024-01-01T00:00:00.000Z') },
      { field: 'lastSeen', stored: '2024-03-04T05:06:07.000Z', expected: new Date('2024-03-04T05:06:07.000Z') },
      { field: 'firstSeen', stored: undefined, expected: null },
      { field: 'lastSeen', stored: null, expected: null },
    ])('resolves $field of $stored to $expected', ({ field, stored, expected }) => {
      expect(fields[field].resolve({ [field]: stored })).toEqual(expected)
    })

    it.each(['evidence', 'attributes'])('returns the stored %s object', (field) => {
      const value = { target: 'a.example.ca', nested: { count: 2 } }
      expect(fields[field].resolve({ [field]: value })).toEqual(value)
    })

    it.each([
      { field: 'evidence', stored: undefined },
      { field: 'evidence', stored: null },
      { field: 'attributes', stored: undefined },
      { field: 'attributes', stored: null },
    ])('defaults $field to an empty object when stored as $stored', ({ field, stored }) => {
      expect(fields[field].resolve({ [field]: stored })).toEqual({})
    })

    describe('domain', () => {
      const buildContext = () => ({
        dataSources: {
          domain: { byKey: { load: jest.fn().mockResolvedValue({ _key: '7', domain: 'a.example.ca' }) } },
        },
      })

      it('is typed as a Domain', () => {
        expect(fields.domain.type).toBe(domainType)
      })

      it('loads the domain by the stored domainKey', async () => {
        const context = buildContext()
        await expect(fields.domain.resolve({ domainKey: '7', domain: 'domains/9' }, {}, context)).resolves.toEqual({
          _key: '7',
          domain: 'a.example.ca',
        })
        expect(context.dataSources.domain.byKey.load).toHaveBeenCalledWith('7')
      })

      it('falls back to the key in the stored domain id', async () => {
        const context = buildContext()
        await fields.domain.resolve({ domain: 'domains/9' }, {}, context)
        expect(context.dataSources.domain.byKey.load).toHaveBeenCalledWith('9')
      })

      it('returns null when the finding has no domain reference', async () => {
        const context = buildContext()
        await expect(fields.domain.resolve({}, {}, context)).resolves.toBeNull()
        expect(context.dataSources.domain.byKey.load).not.toHaveBeenCalled()
      })
    })
  })
})
