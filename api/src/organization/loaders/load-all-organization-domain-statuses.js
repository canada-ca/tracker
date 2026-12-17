import { t } from '@lingui/macro'
import { aql } from 'arangojs'
import { pqcEnabled } from '../../feature-flags'

export const loadAllOrganizationDomainStatuses =
  ({ query, userKey, i18n, language }) =>
  async ({ filters }) => {
    let domains
    let domainFilters = aql``
    let archivedFilter = aql`FILTER d.archived != true`
    if (typeof filters !== 'undefined') {
      filters.forEach(({ filterCategory, comparison, filterValue }) => {
        if (comparison === '==') {
          comparison = aql`==`
        } else {
          comparison = aql`!=`
        }
        if (filterCategory === 'dmarc-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.dmarc ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'dkim-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.dkim ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'https-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.https ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'spf-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.spf ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'ciphers-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.ciphers ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'curves-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.curves ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'hsts-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.hsts ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'protocols-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.protocols ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'certificates-status') {
          domainFilters = aql`
          ${domainFilters}
          FILTER d.status.certificates ${comparison} ${filterValue}
        `
        } else if (filterCategory === 'tags') {
          if (filterValue === 'nxdomain') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.rcode ${comparison} "NXDOMAIN"
          `
          } else if (filterValue === 'blocked') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.blocked ${comparison} true
          `
          } else if (filterValue === 'wildcard-sibling') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.wildcardSibling ${comparison} true
          `
          } else if (filterValue === 'wildcard-entry') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.wildcardEntry ${comparison} true
          `
          } else if (filterValue === 'scan-pending') {
            domainFilters = aql`${domainFilters}`
          } else if (filterValue === 'has-entrust-certificate') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.hasEntrustCertificate ${comparison} true
          `
          } else if (filterValue === 'powered-by-php') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.poweredByPHP ${comparison} true
          `
          } else if (filterValue === 'php-vulnerable') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.phpResult.status ${comparison} "vulnerable"
          `
          } else if (filterValue === 'php-unknown-version') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.phpResult.status ${comparison} "unknown_version"
          `
          } else if (filterValue === 'php-not-affected') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.phpResult.status ${comparison} "not_affected"
          `
          } else if (filterValue === 'powered-by-dotnet') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.poweredByDotnet ${comparison} true
          `
          } else if (filterValue === 'internet-serving') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.internetFacingImport ${comparison} "Internet-serving"
          `
          } else if (pqcEnabled && filterValue === 'pqc-ready') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.pqcReadiness ${comparison} "ready"
          `
          } else if (pqcEnabled && filterValue === 'pqc-partial') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.pqcReadiness ${comparison} "partial"
          `
          } else if (pqcEnabled && filterValue === 'pqc-not-ready') {
            domainFilters = aql`
            ${domainFilters}
            FILTER d.pqcReadiness ${comparison} "not_ready"
          `
          } else if (filterValue === 'archived') {
            archivedFilter = aql`FILTER d.archived ${comparison} true`
          }
        } else if (filterCategory === 'dmarc-phase') {
          domainFilters = aql`
          ${domainFilters}
          FILTER v.phase ${comparison} ${filterValue}
        `
        }
      })
    }

    try {
      domains = (
        await query`
          WITH domains
          FOR d IN domains
            ${archivedFilter}
            ${domainFilters}
            LET ipAddresses = FIRST(
              FILTER d.latestDnsScan
              LET latestDnsScan = DOCUMENT(d.latestDnsScan)
              FILTER latestDnsScan.resolveIps
              RETURN latestDnsScan.resolveIps
            )
            LET verifiedOrgs = (
              FOR v,e IN 1..1 INBOUND d._id claims
                FILTER v.verified == true
                RETURN MERGE({ externalId: v.externalId || null }, TRANSLATE(${language}, v.orgDetails))
            )
            RETURN {
              "domain": d.domain,
              "orgNames": verifiedOrgs[*].name,
              "orgAcronyms": verifiedOrgs[*].acronym,
              "orgExternalIDs": verifiedOrgs[*].externalId,
              "ipAddresses": ipAddresses,
              "https": d.status.https,
              "hsts": d.status.hsts,
              "certificates": d.status.certificates,
              "ciphers": d.status.ciphers,
              "curves": d.status.curves,
              "protocols": d.status.protocols,
              "spf": d.status.spf,
              "dkim": d.status.dkim,
              "dmarc": d.status.dmarc,
              "phase": d.phase,
              "rcode": d.rcode,
              "blocked": d.blocked,
              "wildcardSibling": d.wildcardSibling,
              "wildcardEntry": d.wildcardEntry,
              "hasEntrustCertificate": d.hasEntrustCertificate,
              "poweredByPHP": d.poweredByPHP,
              "phpStatus": d.phpResult.status,
              "phpVersion": d.phpResult.version,
              "poweredByDotnet": d.poweredByDotnet,
              "isInternetFacing": d.internetFacingImport,
              "pqcReadiness": d.pqcReadiness,
            }
          `
      ).all()
    } catch (err) {
      console.error(`Database error occurred when user: ${userKey} running loadOrganizationDomainStatuses: ${err}`)
      throw new Error(i18n._(t`Unable to load organization domain statuses. Please try again.`))
    }

    return domains
  }
