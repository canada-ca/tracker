import { GraphQLList, GraphQLObjectType, GraphQLString } from 'graphql'
import { DotnetStatusEnum } from '../../enums'
import { CveID } from '../../scalars'

export const dotnetResultType = new GraphQLObjectType({
  name: 'DotnetResult',
  description:
    ".NET Framework seen in the domain's own responses in the latest web scan, checked against CVE-2026-142748.",
  fields: () => ({
    status: {
      type: DotnetStatusEnum,
      description: 'Whether the .NET Framework seen is affected by CVE-2026-142748.',
      resolve: ({ status }) => status,
    },
    builds: {
      type: new GraphQLList(GraphQLString),
      description: 'The full .NET Framework builds the server showed, if any.',
      resolve: ({ builds }) => builds,
    },
    advisories: {
      type: new GraphQLList(GraphQLString),
      description: 'The open advisories that affect the .NET Framework seen.',
      resolve: ({ advisories }) => advisories,
    },
    cves: {
      type: new GraphQLList(CveID),
      description: 'The CVEs that affect the .NET Framework seen.',
      resolve: ({ cves }) => cves,
    },
    evidence: {
      type: new GraphQLList(GraphQLString),
      description: 'What was seen in the responses that shows .NET Framework.',
      resolve: ({ evidence }) => evidence,
    },
  }),
})
