import DataLoader from 'dataloader'
import { t } from '@lingui/macro'

export const loadDomainOwnershipByDomainId = ({ query, userKey, i18n, checkSuperAdmin }) =>
  new DataLoader(async (domainIds) => {
    const userKeyString = `users/${userKey}`
    const isSuperAdmin = await checkSuperAdmin()

    let cursor
    try {
      if (isSuperAdmin) {
        cursor = await query`
          WITH domains, organizations, ownership
          FOR domainId IN ${domainIds}
            LET domainOwnerships = (FOR v, e IN 1..1 ANY domainId ownership LIMIT 1 RETURN e._from)
            RETURN { domainId: domainId, owned: LENGTH(domainOwnerships) > 0 }
        `
      } else {
        cursor = await query`
          WITH affiliations, domains, organizations, ownership, users
          LET userAffiliations = (
            FOR v, e IN 1..1 ANY ${userKeyString} affiliations
              FILTER e.permission != "pending"
              RETURN v
          )
          LET hasVerifiedOrgAffiliation = POSITION(userAffiliations[*].verified, true)
          FOR domainId IN ${domainIds}
            LET domainOwnerships = (FOR v, e IN 1..1 ANY domainId ownership RETURN v)
            LET domainBelongsToVerifiedOrg = POSITION(domainOwnerships[*].verified, true)
            LET affiliatedOwnership = INTERSECTION(userAffiliations, domainOwnerships)
            RETURN {
              domainId: domainId,
              owned: (domainBelongsToVerifiedOrg && hasVerifiedOrgAffiliation) || LENGTH(affiliatedOwnership) > 0
            }
        `
      }
    } catch (err) {
      console.error(`Database error when checking domain ownership for user: ${userKeyString}: ${err}`)
      throw new Error(i18n._(t`Ownership check error. Unable to request domain information.`))
    }

    const ownershipMap = {}
    try {
      await cursor.forEach(({ domainId, owned }) => {
        ownershipMap[domainId] = owned
      })
    } catch (err) {
      console.error(`Cursor error when checking domain ownership for user: ${userKeyString}: ${err}`)
      throw new Error(i18n._(t`Ownership check error. Unable to request domain information.`))
    }

    return domainIds.map((id) => ownershipMap[id] ?? false)
  })
