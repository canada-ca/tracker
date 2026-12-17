import { GraphQLInputObjectType, GraphQLList, GraphQLNonNull, GraphQLString } from 'graphql'

import { FindingConfidenceEnum } from '../../enums'

export const findingFilter = new GraphQLInputObjectType({
  name: 'FindingFilter',
  description: 'Filters used to limit the findings returned.',
  fields: () => ({
    confidence: {
      type: new GraphQLList(new GraphQLNonNull(FindingConfidenceEnum)),
      description: 'Only return findings with one of these confidence levels.',
    },
    findingTypes: {
      type: new GraphQLList(new GraphQLNonNull(GraphQLString)),
      description: 'Only return findings with one of these finding types (e.g. `subdomain-takeover-cname`).',
    },
  }),
})
