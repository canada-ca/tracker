import {
  loadPermissionByOrgId,
  loadDomainPermissionByDomainId,
  loadDomainOwnershipByDomainId,
  loadOrgOwnerByOrgId,
} from './loaders'
import { checkSuperAdmin as buildCheckSuperAdmin } from './checks'

export class AuthDataSource {
  constructor({ query, userKey, i18n, checkSuperAdmin = buildCheckSuperAdmin({ query, userKey, i18n }) }) {
    this.permissionByOrgId = loadPermissionByOrgId({ query, userKey, i18n, checkSuperAdmin })
    this.domainPermissionByDomainId = loadDomainPermissionByDomainId({ query, userKey, i18n, checkSuperAdmin })
    this.domainOwnershipByDomainId = loadDomainOwnershipByDomainId({ query, userKey, i18n, checkSuperAdmin })
    this.orgOwnerByOrgId = loadOrgOwnerByOrgId({ query, userKey, i18n })
  }
}
