import { GraphQLEnumType } from 'graphql'
import { pqcEnabled } from '../feature-flags'

export const DomainTagLabel = new GraphQLEnumType({
  name: 'DomainTagLabel',
  values: {
    ARCHIVED: {
      value: 'archived',
      description: 'English label for tagging domains that are archived.',
    },
    NXDOMAIN: {
      value: 'nxdomain',
      description: 'Label for tagging domains that have an rcode status of NXDOMAIN.',
    },
    BLOCKED: {
      value: 'blocked',
      description: 'Label for tagging domains that are possibly blocked by a firewall.',
    },
    WILDCARD_SIBLING: {
      value: 'wildcard-sibling',
      description: 'Label for tagging domains that have a wildcard sibling.',
    },
    WILDCARD_ENTRY: {
      value: 'wildcard-entry',
      description: 'Label for tagging domains that have a wildcard entry.',
    },
    SCAN_PENDING: {
      value: 'scan-pending',
      description: 'Label for tagging domains that have a pending web scan.',
    },
    CVD_ENROLLED: {
      value: 'cvd-enrolled',
      description: 'Label for tagging domains that are enrolled in the Coordinated Vulnerability Disclosure program.',
    },
    CVD_DENY: {
      value: 'cvd-deny',
      description:
        'Label for tagging domains that have been explicitly excluded from the Coordinated Vulnerability Disclosure program.',
    },
    POWERED_BY_PHP: {
      value: 'powered-by-php',
      description: 'Label for tagging domains that return a response header including PHP.',
    },
    POWERED_BY_DOTNET: {
      value: 'powered-by-dotnet',
      description: 'Label for tagging domains that return a response header including .NET Framework.',
    },
    ...(pqcEnabled
      ? {
          PQC_READY: {
            value: 'pqc-ready',
            description: 'Label for tagging domains where every scanned IP address supports post-quantum key exchange.',
          },
          PQC_PARTIAL: {
            value: 'pqc-partial',
            description:
              'Label for tagging domains where some, but not all, scanned IP addresses support post-quantum key exchange.',
          },
          PQC_NOT_READY: {
            value: 'pqc-not-ready',
            description: 'Label for tagging domains where no scanned IP address supports post-quantum key exchange.',
          },
        }
      : {}),
    PHP_VULNERABLE: {
      value: 'php-vulnerable',
      description: 'Label for tagging domains that show a PHP version affected by an open advisory.',
    },
    PHP_UNKNOWN_VERSION: {
      value: 'php-unknown-version',
      description:
        'Label for tagging domains that use PHP without showing a version complete enough to check against the open advisories.',
    },
    PHP_NOT_AFFECTED: {
      value: 'php-not-affected',
      description: 'Label for tagging domains that show a PHP version not affected by any open advisory.',
    },
    INTERNET_SERVING: {
      value: 'internet-serving',
      description: 'Label for tagging domains marked as internet-serving in the imported internet-facing list.',
    },
  },
  description: 'An enum used to assign and test user-generated domain tags',
})
