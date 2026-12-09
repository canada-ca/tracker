import { GraphQLEnumType } from 'graphql'

export const DotnetStatusEnum = new GraphQLEnumType({
  name: 'DotnetStatusEnum',
  values: {
    CONFIRMED: {
      value: 'confirmed',
      description: 'A .NET Framework build older than the CVE-2026-142748 fix is shown.',
    },
    SUSPECTED: {
      value: 'suspected',
      description:
        '.NET Framework is in use, but no build, or one that cannot be checked against the CVE-2026-142748 fix, is shown.',
    },
    PATCHED: {
      value: 'patched',
      description: 'The .NET Framework build shown includes the CVE-2026-142748 fix.',
    },
  },
  description: 'Whether a domain that shows .NET Framework is affected by CVE-2026-142748.',
})
