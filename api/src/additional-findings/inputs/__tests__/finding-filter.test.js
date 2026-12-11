import { GraphQLList, GraphQLNonNull, GraphQLString } from 'graphql'

import { findingFilter } from '../finding-filter'
import { FindingConfidenceEnum } from '../../../enums'

describe('given the findingFilter input object', () => {
  const fields = findingFilter.getFields()

  it('is named FindingFilter', () => {
    expect(findingFilter.name).toBe('FindingFilter')
  })

  it('has a confidence field that is a list of FindingConfidence', () => {
    expect(fields.confidence.type).toEqual(new GraphQLList(new GraphQLNonNull(FindingConfidenceEnum)))
  })

  it('has a findingTypes field that is a list of strings', () => {
    expect(fields.findingTypes.type).toEqual(new GraphQLList(new GraphQLNonNull(GraphQLString)))
  })
})

describe('given the FindingConfidence enum', () => {
  it.each([
    ['SUSPECTED', 'suspected'],
    ['PROBABLE', 'probable'],
    ['CONFIRMED', 'confirmed'],
  ])('maps %s to the stored value %s', (name, value) => {
    expect(FindingConfidenceEnum.getValue(name).value).toBe(value)
  })
})
