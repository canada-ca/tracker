import { aql } from 'arangojs'
import { t } from '@lingui/macro'

import { buildFindingsConnection } from './helpers/build-findings-connection'

export const loadAdditionalFindingsConnectionsByOrgId =
  ({ query, userKey, cleanseInput, i18n }) =>
  async ({ orgId, permission, search, filters = {}, ...connectionArgs }) => {
    if (orgId === undefined) {
      console.warn(`User: ${userKey} did not set \`orgId\` argument for: loadAdditionalFindingsConnectionsByOrgId.`)
      throw new Error(i18n._(t`You must provide an \`orgId\` to retrieve an organization's findings.`))
    }

    const showArchivedDomains = permission === 'super_admin' ? aql`` : aql`FILTER v.archived != true`

    let searchFilter = aql``
    if (typeof search === 'string' && search !== '') {
      // Same semantics as the organization domains search: users opt in to wildcards with `%`.
      searchFilter = aql`FILTER LOWER(v.domain) LIKE LOWER(${cleanseInput(search)})`
    }

    const { confidence, findingTypes } = filters ?? {}
    const confidenceFilter =
      Array.isArray(confidence) && confidence.length > 0 ? aql`FILTER finding.confidence IN ${confidence}` : aql``
    const findingTypeFilter =
      Array.isArray(findingTypes) && findingTypes.length > 0
        ? aql`FILTER finding.findingType IN ${findingTypes.map((type) => cleanseInput(type))}`
        : aql``

    return buildFindingsConnection({
      query,
      userKey,
      cleanseInput,
      i18n,
      loaderName: 'loadAdditionalFindingsConnectionsByOrgId',
      scope: `organization '${orgId}'`,
      prelude: aql`
        LET orgDomainIds = (
          FOR v IN 1..1 OUTBOUND ${orgId} claims
            OPTIONS {order: "bfs"}
            ${showArchivedDomains}
            ${searchFilter}
            RETURN DISTINCT v._id
        )
      `,
      filters: aql`
        FILTER finding.domain IN orgDomainIds
        FILTER finding.status == 'active'
        ${confidenceFilter}
        ${findingTypeFilter}
      `,
      ...connectionArgs,
    })
  }
