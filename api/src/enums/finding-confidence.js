import { GraphQLEnumType } from 'graphql'

export const FindingConfidenceEnum = new GraphQLEnumType({
  name: 'FindingConfidence',
  description: 'Level of confidence that a finding is accurate.',
  values: {
    SUSPECTED: { value: 'suspected', description: 'The finding is suspected.' },
    PROBABLE: { value: 'probable', description: 'The finding is probable.' },
    CONFIRMED: { value: 'confirmed', description: 'The finding is confirmed.' },
  },
})
