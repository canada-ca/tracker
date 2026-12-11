import { GraphQLEnumType } from 'graphql'

export const PqcReadinessEnum = new GraphQLEnumType({
  name: 'PqcReadinessEnum',
  values: {
    READY: {
      value: 'ready',
      description: 'Every scanned IP address of the domain supports post-quantum key exchange.',
    },
    PARTIAL: {
      value: 'partial',
      description: 'Some, but not all, scanned IP addresses of the domain support post-quantum key exchange.',
    },
    NOT_READY: {
      value: 'not_ready',
      description: 'None of the scanned IP addresses of the domain support post-quantum key exchange.',
    },
  },
  description: "Whether a domain's web servers support post-quantum key exchange.",
})
