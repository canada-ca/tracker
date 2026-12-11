import { aql } from 'arangojs'
import { t } from '@lingui/macro'

import { buildFindingsConnection } from './helpers/build-findings-connection'

export const loadAdditionalFindingsConnectionsByDomainId =
  ({ query, userKey, cleanseInput, i18n }) =>
  async ({ domainId, ...connectionArgs }) => {
    if (domainId === undefined) {
      console.warn(
        `User: ${userKey} did not set \`domainId\` argument for: loadAdditionalFindingsConnectionsByDomainId.`,
      )
      throw new Error(i18n._(t`You must provide a \`domainId\` to retrieve a domain's additional findings.`))
    }

    return buildFindingsConnection({
      query,
      userKey,
      cleanseInput,
      i18n,
      loaderName: 'loadAdditionalFindingsConnectionsByDomainId',
      scope: `domain '${domainId}'`,
      filters: aql`
        FILTER finding.domain == ${domainId}
        FILTER finding.status == 'active'
      `,
      ...connectionArgs,
    })
  }
