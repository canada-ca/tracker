import { t } from '@lingui/macro'
import { GraphQLBoolean, GraphQLInt, GraphQLList, GraphQLNonNull, GraphQLObjectType, GraphQLString } from 'graphql'
import { connectionArgs, globalIdField } from 'graphql-relay'

import { domainStatus } from './domain-status'
import { AssetStateEnums, PeriodEnums, DmarcPhaseEnum, PqcReadinessEnum } from '../../enums'
import { nodeInterface } from '../../node'
import { CveID, Domain, Selectors, Slug, Year } from '../../scalars'
import { dmarcSummaryType } from '../../dmarc-summaries/objects'
import { dnsScanConnection } from '../../dns-scan/objects/dns-scan-connection'
import { webConnection } from '../../web-scan/objects'
import { organizationOrder } from '../../organization/inputs'
import { organizationConnection } from '../../organization/objects'
import { GraphQLDateTime } from 'graphql-scalars'
import { dnsOrder } from '../../dns-scan/inputs'
import { webOrder } from '../../web-scan/inputs/web-order'
import { additionalFindingConnection } from '../../additional-findings/objects/additional-finding-connection'
import { additionalFindingOrder } from '../../additional-findings/inputs'
import { tagType } from '../../tags/objects'
import { cvdEnrollment } from '../../additional-findings/objects'
import { phpResultType } from './php-result'
import { pqcEnabled } from '../../feature-flags'

export const domainType = new GraphQLObjectType({
  name: 'Domain',
  fields: () => ({
    id: globalIdField('domain'),
    domain: {
      type: Domain,
      description: 'Domain that scans will be ran on.',
      resolve: ({ domain }) => domain,
    },
    dmarcPhase: {
      type: DmarcPhaseEnum,
      description: 'The current dmarc phase the domain is compliant to.',
      resolve: ({ phase }) => phase,
    },
    hasDMARCReport: {
      type: GraphQLBoolean,
      description: 'Whether or not the domain has a aggregate dmarc report.',
      resolve: async ({ _id }, _, { auth: { checkDomainOwnership } }) => {
        return await checkDomainOwnership({
          domainId: _id,
        })
      },
    },
    lastRan: {
      type: GraphQLString,
      description: 'The last time that a scan was ran on this domain.',
      resolve: ({ lastRan }) => lastRan,
    },
    rcode: {
      type: GraphQLString,
      description: `The status code when performing a DNS lookup for this domain.`,
    },
    selectors: {
      type: new GraphQLList(Selectors),
      description: 'Domain Keys Identified Mail (DKIM) selector strings associated with domain.',
      resolve: async (
        { _id },
        _,
        { userKey, auth: { userRequired }, dataSources: { auth: authDS, domain: domainDataSource } },
      ) => {
        await userRequired()
        const permitted = await authDS.domainPermissionByDomainId.load(_id)
        if (!permitted) {
          console.warn(`User: ${userKey} attempted to access selectors for ${_id}, but does not have permission.`)
          throw new Error(t`Cannot query domain selectors without permission.`)
        }

        return await domainDataSource.dkimSelectorsByDomainId({
          domainId: _id,
        })
      },
    },
    status: {
      type: domainStatus,
      description: 'The domains scan status, based on the latest scan data.',
      resolve: ({ status }) => status,
    },
    archived: {
      description: 'Value that determines if a domain is excluded from any results and scans.',
      type: GraphQLBoolean,
      resolve: ({ archived }) => archived,
    },
    blocked: {
      description: 'Value that determines if a domain is possibly blocked.',
      type: GraphQLBoolean,
      resolve: ({ blocked }) => blocked,
    },
    wildcardSibling: {
      description: 'Value that determines if a domain has a wildcard sibling.',
      type: GraphQLBoolean,
      resolve: ({ wildcardSibling }) => wildcardSibling,
    },
    wildcardEntry: {
      description: 'Value that determines if a domain has a wildcard entry.',
      type: GraphQLBoolean,
      resolve: ({ wildcardEntry }) => wildcardEntry,
    },
    webScanPending: {
      description: 'Value that determines if a domain has a web scan pending.',
      type: GraphQLBoolean,
      resolve: ({ webScanPending }) => webScanPending,
    },
    organizations: {
      type: organizationConnection.connectionType,
      args: {
        orderBy: {
          type: organizationOrder,
          description: 'Ordering options for organization connections',
        },
        search: {
          type: GraphQLString,
          description: 'String argument used to search for organizations.',
        },
        isAdmin: {
          type: GraphQLBoolean,
          description: 'Filter orgs based off of the user being an admin of them.',
        },
        includeSuperAdminOrg: {
          type: GraphQLBoolean,
          description: 'Filter org list to either include or exclude the super admin org.',
        },
        ...connectionArgs,
      },
      description: 'The organization that this domain belongs to.',
      resolve: async ({ _id }, args, { auth: { checkSuperAdmin }, dataSources: { organization } }) => {
        const isSuperAdmin = await checkSuperAdmin()

        return await organization.connectionsByDomainId({
          domainId: _id,
          isSuperAdmin,
          ...args,
        })
      },
    },
    dnsScan: {
      type: dnsScanConnection.connectionType,
      args: {
        startDate: {
          type: GraphQLDateTime,
          description: 'Start date for date filter.',
        },
        endDate: {
          type: GraphQLDateTime,
          description: 'End date for date filter.',
        },
        orderBy: {
          type: dnsOrder,
          description: 'Ordering options for DNS connections.',
        },
        limit: {
          type: GraphQLInt,
          description: 'Number of DNS scans to retrieve.',
        },
        ...connectionArgs,
      },
      description: `DNS scan results.`,
      resolve: async ({ _id }, args, { userKey, auth: { userRequired }, dataSources: { auth: authDS, dnsScan } }) => {
        await userRequired()
        const permitted = await authDS.domainPermissionByDomainId.load(_id)
        if (!permitted) {
          console.warn(
            `User: ${userKey} attempted to access dns scan results for ${_id}, but does not have permission.`,
          )
          throw new Error(t`Cannot query dns scan results without permission.`)
        }

        return await dnsScan.getConnectionsByDomainId({
          domainId: _id,
          ...args,
        })
      },
    },
    web: {
      type: webConnection.connectionType,
      description: 'HTTPS, and TLS scan results.',
      args: {
        startDate: {
          type: GraphQLDateTime,
          description: 'Start date for date filter.',
        },
        endDate: {
          type: GraphQLDateTime,
          description: 'End date for date filter.',
        },
        orderBy: {
          type: webOrder,
          description: 'Ordering options for web connections.',
        },
        limit: {
          type: GraphQLInt,
          description: 'Number of web scans to retrieve.',
        },
        excludePending: {
          type: GraphQLBoolean,
          description: `Exclude web scans which have pending status.`,
        },
        ...connectionArgs,
      },
      resolve: async ({ _id }, args, { userKey, auth: { userRequired }, dataSources: { auth: authDS, webScan } }) => {
        await userRequired()
        const permitted = await authDS.domainPermissionByDomainId.load(_id)
        if (!permitted) {
          console.warn(
            `User: ${userKey} attempted to access web scan results for ${_id}, but does not have permission.`,
          )
          throw new Error(t`Cannot query web scan results without permission.`)
        }

        return await webScan.getConnectionsByDomainId({
          domainId: _id,
          ...args,
        })
      },
    },
    additionalFindings: {
      type: additionalFindingConnection.connectionType,
      description: 'Additional findings produced by the findings processor for this domain.',
      args: {
        orderBy: {
          type: additionalFindingOrder,
          description: 'Ordering options for additional finding connections.',
        },
        limit: {
          type: GraphQLInt,
          description: 'Number of additional findings to retrieve.',
        },
        ...connectionArgs,
      },
      resolve: async (
        { _id },
        args,
        { userKey, auth: { userRequired }, dataSources: { auth: authDS, additionalFindings } },
      ) => {
        await userRequired()
        const permitted = await authDS.domainPermissionByDomainId.load(_id)
        if (!permitted) {
          console.warn(
            `User: ${userKey} attempted to access additional findings for domain: ${_id}, but does not have permission.`,
          )
          throw new Error(t`Cannot query additional findings without permission.`)
        }

        return await additionalFindings.getConnectionsByDomainId({
          domainId: _id,
          ...args,
        })
      },
    },
    ignoredCves: {
      type: new GraphQLList(CveID),
      description: 'List of CVEs that have been ignored by the user.',
      resolve: ({ ignoredCves }) => ignoredCves || [],
    },
    dmarcSummaryByPeriod: {
      description: 'Summarized DMARC aggregate reports.',
      args: {
        month: {
          type: new GraphQLNonNull(PeriodEnums),
          description: 'The month in which the returned data is relevant to.',
        },
        year: {
          type: new GraphQLNonNull(Year),
          description: 'The year in which the returned data is relevant to.',
        },
      },
      type: dmarcSummaryType,
      resolve: async (
        { _id, _key, domain },
        { month, year },
        {
          i18n,
          userKey,
          loaders: { loadDmarcSummaryEdgeByDomainIdAndPeriod, loadStartDateFromPeriod },
          auth: { checkDomainOwnership, userRequired },
        },
      ) => {
        await userRequired()
        const permitted = await checkDomainOwnership({
          domainId: _id,
        })

        if (!permitted) {
          console.warn(
            `User: ${userKey} attempted to access dmarc report period data for ${_key}, but does not belong to an org with ownership.`,
          )
          throw new Error(i18n._(t`Unable to retrieve DMARC report information for: ${domain}`))
        }

        const startDate = loadStartDateFromPeriod({ period: month, year })

        const dmarcSummaryEdge = await loadDmarcSummaryEdgeByDomainIdAndPeriod({
          domainId: _id,
          startDate,
        })

        if (!dmarcSummaryEdge) return null

        return {
          domainKey: _key,
          _id: dmarcSummaryEdge._to,
          startDate,
        }
      },
    },
    yearlyDmarcSummaries: {
      description: 'Yearly summarized DMARC aggregate reports.',
      type: new GraphQLList(dmarcSummaryType),
      resolve: async (
        { _id, _key, domain },
        __,
        { i18n, userKey, loaders: { loadDmarcYearlySumEdge }, auth: { checkDomainOwnership, userRequired } },
      ) => {
        await userRequired()

        const permitted = await checkDomainOwnership({
          domainId: _id,
        })

        if (!permitted) {
          console.warn(
            `User: ${userKey} attempted to access dmarc report period data for ${_key}, but does not belong to an org with ownership.`,
          )
          throw new Error(i18n._(t`Unable to retrieve DMARC report information for: ${domain}`))
        }

        const dmarcSummaryEdges = await loadDmarcYearlySumEdge({
          domainId: _id,
        })

        return dmarcSummaryEdges.map((edge) => ({
          domainKey: _key,
          _id: edge._to,
          startDate: edge.startDate,
        }))
      },
    },
    claimTags: {
      description: 'List of labelled tags users of an organization have applied to the claimed domain.',
      type: new GraphQLList(tagType),
      args: {
        isVisible: {
          type: GraphQLBoolean,
          description: 'Filter tags to only those that are visible.',
          defaultValue: true,
        },
      },
      resolve: async ({ claimTags }, args, { dataSources: { tags } }) => {
        const loadedTags = await tags.byTagId.loadMany(claimTags)
        return loadedTags.filter((tag) => {
          return args.isVisible ? tag.visible : true
        })
      },
    },
    userHasPermission: {
      description:
        'Value that determines if a user is affiliated with a domain, whether through organization affiliation, verified organization network affiliation, or through super admin status.',
      type: GraphQLBoolean,
      resolve: async ({ _id }, __, { dataSources: { auth: authDS } }) => {
        return await authDS.domainPermissionByDomainId.load(_id)
      },
    },
    ignoreRua: {
      description: 'Value that determines if a domain is ignoring rua reports.',
      type: GraphQLBoolean,
      resolve: ({ ignoreRua }) => ignoreRua,
    },
    assetState: {
      description: 'Value that determines if a domain is considered an asset.',
      type: AssetStateEnums,
      resolve: ({ assetState }) => assetState,
    },
    hasEntrustCertificate: {
      type: GraphQLBoolean,
      description: `Whether or not the certificate chain contains an Entrust certificate.`,
      resolve: ({ hasEntrustCertificate }) => hasEntrustCertificate,
    },
    cvdEnrollment: {
      type: cvdEnrollment,
      description:
        'The Coordinated Vulnerability Disclosure (CVD) enrollment status and requirements for this domain asset, including HackerOne integration details.',
      resolve: async ({ cvdEnrollment }, __, { auth: { userRequired } }) => {
        await userRequired()

        return cvdEnrollment
      },
    },
    highAvailability: {
      type: GraphQLBoolean,
      description: 'Value that determines if the service is scanned for uptime.',
      resolve: async ({ highAvailability }, __, { auth: { checkSuperAdmin } }) => {
        const isSuperAdmin = await checkSuperAdmin()
        if (isSuperAdmin) return highAvailability
        return false
      },
    },
    orgHasOwnership: {
      type: GraphQLBoolean,
      args: {
        orgSlug: {
          type: new GraphQLNonNull(Slug),
          description: 'The slug of the organization to check ownership for.',
        },
      },
      description: 'Whether the specified organization has ownership of this domain.',
      resolve: async (
        { _id: domainId },
        args,
        { auth: { userRequired }, dataSources: { domain, organization }, validators: { cleanseInput } },
      ) => {
        await userRequired()
        const org = await organization.bySlug.load(cleanseInput(args.orgSlug))
        if (!org) return false
        return await domain.organizationHasOwnership({ orgId: org._id, domainId })
      },
    },
    poweredByPHP: {
      type: GraphQLBoolean,
      description: 'Domain returns a response header that includes PHP.',
      resolve: ({ poweredByPHP }) => poweredByPHP,
    },
    poweredByDotnet: {
      type: GraphQLBoolean,
      description: 'Domain returns a response header that includes .NET Framework.',
      resolve: ({ poweredByDotnet }) => poweredByDotnet,
    },
    ...(pqcEnabled
      ? {
          pqcReadiness: {
            type: PqcReadinessEnum,
            description:
              "Whether the domain's web servers support post-quantum key exchange in the latest web scan. Null when no IP address could be checked.",
            resolve: ({ pqcReadiness }) => pqcReadiness,
          },
        }
      : {}),
    phpResult: {
      type: phpResultType,
      description:
        "PHP seen in the domain's own responses in the latest web scan, checked against the open PHP advisories. Null when no PHP was seen.",
      resolve: async ({ _id, phpResult }, __, { auth: { userRequired }, dataSources: { auth: authDS } }) => {
        await userRequired()
        const permitted = await authDS.domainPermissionByDomainId.load(_id)
        if (!permitted) return null
        return phpResult
      },
    },
    isInternetServing: {
      type: GraphQLBoolean,
      description: 'Whether the imported internet-facing list marks the domain as internet-serving.',
      resolve: ({ internetFacingImport }) => internetFacingImport === 'Internet-serving',
    },
  }),
  interfaces: [nodeInterface],
  description: 'Domain object containing information for a given domain.',
})
