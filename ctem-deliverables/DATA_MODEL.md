# Tracker CTEM: data model by collection

Updated 15 December 2026.

Every ArangoDB collection in the target model for **CTEM_PLAN_v2.md** (v2, updated 15 December 2026), with its fields. Existing fields come from the current code; new fields come from the plan. Item numbers (`1.1`, `2.3`…) are plan work items.

- **B1 is the schema of record** for assets and findings. Where this file and B1 differ, B1 wins.
- **API names** (types, fields and enum values) follow `tracker-ctem-schema.graphql`, so the plan, the schema and this file agree.
- **Removed items.** Work items 2.13 (port and service scanning), 2.14 (sensitive-artifact probing) and 2.19 (zone-transfer checks) were dropped on 15 December 2026. Tracker runs no active checks. Their IDs stay as gaps, and nothing in this file depends on them.

## Conventions

- **Kind:** `document` or `edge`. Every edge also has `_from` and `_to`. Every document has `_key`, `_id` and `_rev`, which aren't repeated in the tables.
- **Change** column:

  | Value | Meaning |
  | ----- | ------- |
  | — | Exists today, unchanged |
  | **New** | Added by plan v2 |
  | **Changed** | Exists today; shape or meaning changes |
  | **Removed** | Deleted by plan v2 |
  | **Deprecated** | Kept for now, superseded |

- **Types:** `string`, `number`, `boolean`, `date` (ISO 8601 string), `object`, `array<…>`, `enum(a, b, …)`, `ref(collection)` (an `_id` string).
- **Enum values** are stored in the plan's spelling (`gc-compliance`, `in_progress`, `false_positive`). The API exposes them as upper-case enum values (`GC_COMPLIANCE`, `IN_PROGRESS`, `FALSE_POSITIVE`).
- **Bilingual text** is `{ en: string, fr: string }`, shown as `i18n`.
- **Names marked *(proposed)*** aren't fixed by the plan; agree them in Phase 1.
- **Open** marks a choice the plan leaves open. The plan's **Open items** section tracks each one.
- **Retention.** 7 years for findings, comments, rollups and asset history, to back Risk and Compliance Process evidence. Exceptions: `changeEvents` (13 months) and data whose PIA sets a shorter period (2.9).
- Every new collection is added to `database-migration/database.json`, `api/database.json` and `api/src/collection-names.js`, with replication factor 3 and 6 shards like the existing ones.

## Collections at a glance

| Group | Collection | Kind | Change | Work items |
| ----- | ---------- | ---- | ------ | ---------- |
| Identity and tenancy | [users](#users) | document | Changed | 0.8, 1.1, 1.3, 4.2, 4.7 |
| | [organizations](#organizations) | document | Changed | 0.10, 1.5, 2.21 |
| | [affiliations](#affiliations) | edge | Changed | 1.3, 4.3, 5.2 |
| | [favourites](#favourites) | edge | Changed | 1.4, 2.5 |
| Domains and claims | [domains](#domains) | document | Changed | 0.4, 0.11–0.13, 1.2, 1.8, 1.9, 1.10, 2.20, 2.22, 3.2, 3.4 |
| | [claims](#claims) | edge | Changed | 1.2, 1.10, 2.1, 2.2 |
| Scan results | [dns](#dns) | document | Changed | 0.4, 2.6, 2.17, 2.18 |
| | [web](#web) | document | — | |
| | [webScan](#webscan) | document | Changed | 0.12–0.15, 1.9 |
| | [domainsDNS, domainsWeb, webToWebScans](#scan-edges) | edge | — | |
| | [selectors, domainsToSelectors](#selectors-and-domainstoselectors) | document, edge | — | |
| Derived assets | [domainAssets](#domainassets) | document | **New** | 1.1, 1.9, 2.3, 2.4, 2.7, 2.8, 2.10, 2.12, 2.23–2.25 |
| | [domainsToAssets](#domainstoassets) | edge | **New** | 1.1 |
| | [assetLinks](#assetlinks) | edge | **New** | 2.3, 2.8 |
| | [orgClaimsAsset](#orgclaimsasset) | edge | **New** | 2.3 |
| Findings and workflow | [findings](#findings) | document | **New** | 1.1, 1.3, 2.16, 3.1, 3.2, 4.1–4.5 |
| | [findingComments](#findingcomments) | document | **New** | 4.2 |
| | [tbsReviews](#tbsreviews) *(proposed name)* | document | **New** | 1.3, 4.3 |
| | [slaPolicies](#slapolicies) | document | **New** | 4.2 |
| | [cveCatalog](#cvecatalog) | document | **New** | 3.1 |
| | [advisories](#advisories) | document | **New** | 3.3 |
| | [advisoryFindings](#advisoryfindings) | edge | **New** | 3.3 |
| | [changeEvents](#changeevents) | document | **New** | 2.5 |
| | [changeSubscriptions](#changesubscriptions) | document | **New** | 2.5 |
| Compliance and rollups | [guidanceTags](#guidancetags) | document | Changed | 0.12, 1.1, 2.6, 4.6 |
| | [scanSummaryCriteria, chartSummaryCriteria](#criteria) | document | — | |
| | [chartSummaries](#chartsummaries) | document | Changed | 1.5, 1.8, 5.1 |
| | [organizationSummaries](#organizationsummaries) | document | Changed | 1.5, 1.8, 1.10 |
| | [orgScorecards](#orgscorecards) | document | **New** | 1.5, 5.1, 5.2 |
| | [scanSummaries](#scansummaries) | document | — | |
| DMARC | [dmarcSummaries](#dmarcsummaries) | document | — | |
| | [ownership](#ownership) | edge | — | |
| | [domainsToDmarcSummaries](#domainstodmarcsummaries) | edge | — | |
| Tags | [tags](#tags) | document | Changed | 1.10 |
| | [tagRules](#tagrules) | document | **New** | 1.10 |
| Platform | [auditLogs](#auditlogs) | document | Changed | 1.1, 1.3, 1.9, 4.2–4.4, 5.3 |
| | [scanRuns](#scanruns) | document | **New** | 0.9, 1.1, 2.1 |
| | [featureFlags](#featureflags) | document | **New** | 1.7 |
| | [banners](#banners) | document | **New** | 1.7, 3.3 |
| | [sourceAgreements](#sourceagreements) | document | **New** | 2.11 |
| | [untrustedCas](#untrustedcas) | document | **New** | 2.25 |
| Integrations | [apiTokens](#apitokens) | document | **New** | 4.4 |
| | [webhooks](#webhooks) | document | **New** | 4.4 |
| | [integrations](#integrations) | document | **New** | 4.4 |
| | [identityProviders](#identityproviders) | document | **New** | 4.7 |
| Reporting | [savedViews](#savedviews) | document | **New** | 5.4 |
| | [dashboards](#dashboards) | document | **New** | 5.4 |
| | [reportSchedules](#reportschedules) | document | **New** | 5.4 |
| | [reports](#reports) | document | **New** | 5.3 |
| Interim and retired | [additionalFindings](#additionalfindings) | document | Deprecated | 0.2, 0.11, 1.1 |
| | [legacy guidance tag collections](#legacy-guidance-tag-collections) | document | Deprecated | — |

Removed from earlier drafts of this file: the `scanPolicies` collection (opt-in for the dropped active checks). Its discovery schedule fields are covered by `scanRuns` (see [scanRuns](#scanruns)).

Search views stay: `domainSearch` (domains.domain), `organizationSearch` (orgDetails names and acronyms), `userSearch` and `auditLogSearch`. Add `componentSearch` *(proposed)* on `domainAssets.product` and `vendor` for patch-list search (1.9).

### Reference data outside the database

| Data | Location | Work item |
| ---- | -------- | --------- |
| Guidance catalogue: guidance tags and threat guidance entries | `services/guidance/guidance.json`, loaded into [guidanceTags](#guidancetags) by `services/guidance/guidance.py` | 0.12, 1.1, 4.6 |
| Deprecated GC technologies list | `guidance/deprecated-technologies.json`, checked monthly | 0.15 |
| Cloud provider IP ranges | Refreshed daily; storage not fixed by the plan | 2.15 |
| GC-approved CDN list | Configuration. Open: where it is published and who maintains it | 2.22 |
| TLS criteria | `scanners/web-processor/web_processor/tls-guidance.json`, synced by CI | 3.5 |

---

## Identity and tenancy

### users

People who sign in.

| | |
| - | - |
| Kind | document |
| Written by | API (`user`), `services/super-admin` |
| Read by | API, `detect-decay`, `org-footprint`, `progress-report` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `userName` | string | — | Email address; unique |
| `displayName` | string | — | |
| `password` | string | — | bcrypt hash |
| `emailValidated` | boolean | — | |
| `phoneValidated` | boolean | — | |
| `phoneDetails` | object | — | Encrypted phone number for SMS TFA |
| `tfaSendMethod` | enum(email, phone, none) | — | |
| `tfaCode` | number | — | Short-lived TFA code |
| `failedLoginAttempts` | number | — | Lockout counter |
| `tfaFailedAttempts` | number | — | Lockout counter |
| `refreshInfo` | object `{refreshId, rememberMe, expiresAt}` | — | Refresh-token rotation |
| `lastLogin` | date | — | |
| `insideUser` | boolean | Deprecated | Becomes the `beta-features` flag audience (1.7) |
| `emailUpdateOptions` | object of booleans | Changed | Adds `changesDigest` (2.5) |
| `dismissedMessages` | array<`{messageId, dismissedAt}`> | — | Banner dismissal |
| `completedTours` | array | — | Onboarding |
| `preferences` | object `{colorMode: enum(system, light, dark), viewMode: enum(tabbed, scroll), notifications: {newCritical, assignedToMe, slaBreach}}` | **New** | `colorMode` and `viewMode` from 0.8; `?view=` overrides `viewMode` for one link. `notifications` from 4.2 (API: `UserPreferences`) |
| `lastVisitAt` *(proposed name)* | date | **New** | Per-user last-visit marker for Overview "new since last visit" (1.1) |
| `gcViewer` | boolean | **New** | Only if 1.3 picks a user-level flag over a TBS affiliation. Open (`gc_viewer`) |
| `gcReview` *(proposed name)* | boolean | **New** | The `gc:review` permission for TBS compliance reviewers, granted by super admins and audit-logged (1.3). Moves to the TBS affiliation if 1.3 picks one. API: `isGcReviewer` |
| `identityLinks` | array<`{provider: ref(identityProviders), subject}`> | **New** | SSO account linking (4.7) |

### organizations

Departments and agencies.

| | |
| - | - |
| Kind | document |
| Written by | API (`organization`), `services/super-admin` |
| Read by | Almost every component |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `orgDetails.en`, `orgDetails.fr` | object | Changed | Per language: `name`, `acronym`, `slug` and the existing location fields |
| `orgDetails.{en,fr}.sector` | string | **Removed** | Deprecated; removed in 0.10. No replacement taxonomy and no grouping of departments |
| `orgDetails.{en,fr}.zone` | string | **Removed** | Deprecated; removed in 0.10 |
| `verified` | boolean | — | Verified orgs appear in public summaries and exec views |
| `externallyManaged` | boolean | — | |
| `externalId` | string | — | |
| `policies` | object `{psd: boolean, pgs: boolean}` | — | Policy scopes for summaries |
| `agentOfParliament` | boolean | **New** | Agents of Parliament are outside PSD 4.3.1 monitoring (PSD 6.4.3). Tracker includes them in every view and labels them on every scorecard and report; they're never excluded (1.5). API: `isAgentOfParliament` |
| `primaryEmailDomain` | string | **New** | Set by org admins, pre-filled from the domain with the most MX traffic in DMARC data. `dns-processor` builds the reversed bilingual alias from it (2.21) |

Indexes: `orgDetails.en.slug`, `orgDetails.fr.slug` (unique, existing lookups).

### affiliations

Membership and role of a user in an organization.

| | |
| - | - |
| Kind | edge `organizations → users` |
| Written by | API (`affiliation`), `services/super-admin` |
| Read by | API, `detect-decay`, `org-footprint` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `permission` | enum(pending, user, admin, owner, super_admin) | Changed | Adds `gc_viewer` if 1.3 uses a TBS affiliation instead of a user flag (Open). It must not count as org membership |
| `riskAuthority` | boolean | **New** | Holds delegated authority to accept residual risk in this org (DSM B.2.6.4). Granted by an org owner or admin, never to themselves; audit-logged (4.3) |
| `riskAuthorityGrantedBy` | ref(users) | **New** | Never the affiliated user |
| `riskAuthorityGrantedAt` | date | **New** | |
| `execAccess` | boolean | **New** | Department exec mode (`/o/:org/exec`) for department CIOs and DGs (5.2). The plan doesn't say who grants it |

### favourites

A user's watched domains.

| | |
| - | - |
| Kind | edge `users → domains` |
| Written by | API (`domain`) |
| Read by | API |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| (none beyond `_from`/`_to`) | | Changed | Shown as the Overview "Watched assets" list (B6, 1.4) |
| `notify` | boolean | **New** | Include this domain in the user's changes digest (2.5) |

---

## Domains and claims

### domains

The anchor of the model. Every derived asset, finding and scan hangs off a domain (v2 decision 1). There is no `domains` → `assets` migration.

| | |
| - | - |
| Kind | document |
| Written by | API (`domain`), `dns-processor`, `web-processor`, findings lifecycle job (1.1, 1.8), `domain-discovery`, `ct-monitor` (2.2), auto-tagging (1.10), `services/summaries` (2.20) |
| Read by | All |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `domain` | string | — | Lower-case FQDN; unique |
| `hash` | string | — | Salted hash |
| `lastRan` | date | — | Last scan |
| `status` | object | Changed | `{https, hsts, ssl, protocols, ciphers, curves, certificates, spf, dkim, dmarc, policy}`, each `enum(pass, fail, info)`. Adds `securityHeaders` (0.12), `securityTxt` (0.13) and `dnssec` (2.6) |
| `status.policy` | enum(pass, fail, info) | Changed | Computed only from `required` guidance tags (3.4); always `info` today |
| `phase` | enum(assess, deploy, enforce, maintain) | Changed | DMARC phase, which is the email roadmap (1.8). `maintain` = fully email-compliant. From 1.8 the findings lifecycle job computes it from open `gc-compliance` findings, so a TBS-reviewed false positive or acceptance no longer blocks a step |
| `webPhase` | enum(assess, deploy, enforce, harden) | **New** | Web roadmap step (1.8), computed the same way. `harden` = fully web-compliant. The web steps are proposed (Open, Web roadmap) |
| `negativeTags` | object `{dns: array<string>, web: array<string>}` | — | Guidance tag IDs; stay in place for the compliance screens. Each negative tag whose level in force is `required` or `recommended` also raises a `gc-compliance` finding (1.1) |
| `rcode` | string | — | DNS response code (NOERROR, NXDOMAIN…) |
| `latestDnsScan`, `latestWebScan` | object | — | Summary of the latest scans |
| `dmarcLocation` | string | — | |
| `hasCyberRua` | boolean | — | `dmarc@cyber.gc.ca` in RUA |
| `sendsEmail` | boolean | — | From DMARC aggregates |
| `wildcardSibling`, `wildcardEntry` | boolean | — | |
| `blocked` | boolean | — | Scanner blocked |
| `webScanPending` | boolean | — | |
| `archived` | boolean | — | Super-admin only |
| `ignoreRua` | boolean | — | Super-admin only |
| `highAvailability` | boolean | — | Super-admin only; feeds the uptime config. 2.22 checks these domains (or those whose criticality implies it) for DoS mitigation and a GC-approved CDN |
| `cvdEnrollment` | object `{status, description, reference}` | — | HackerOne enrollment. Its GraphQL type moves from the `additional-findings` module to `domain` when that module is removed (1.1) |
| `reachability` | object | **New** | `{value, system {value, reason, setAt}, override {value, reason, setBy, setAt, tbsReview}}`, each value `enum(public, internal, unknown)` (1.2). See [Reachability](#reachability) |
| `businessService` | string | **New** | Business service the domain supports (1.2) |
| `dataClassification` | enum(unclassified, protected-a, protected-b) | **New** | Of the service behind the domain, not of data in Tracker (1.2) |
| `compensatingControl` | object `{kind: enum(waf, cdn, other), description, setBy, setAt, tbsReview}` | **New** | Department-declared (1.2). The risk score (3.2) uses it as an override of passive CDN/WAF detection only once TBS has reviewed it (1.3) |
| `registration` | object | **New** | Copied from the latest DNS scan: `{registrar, createdAt, expiresAt, statusCodes, nameservers, checkedAt}` (0.4) |
| `lastActiveAt` | date | **New** | Last web response, MX or subdomain in use. Registered apexes with none for 180 days are `dns4` candidates unless tagged `defensive-registration` (2.20). Open: whether that tag is a system or operator tag |
| `edgeProvider` | object `{name, evidence}` | **New** | Detected from the CNAME chain, ASN (2.3) and response headers, then compared with the GC-approved CDN list (2.22). Open: detection method and list |
| `systemTags` | array<`{tag: ref(tags), rule: ref(tagRules), setAt}`> | **New** | Tags applied by rules (1.10). Operator tags live on `claims` |
| `riskScore` | number | **New** | Asset-level risk from the domain's open findings (3.2). Open: max or combined |
| `phpResult` | object | Deprecated | Replaced by `component` assets (1.9); remove once the inventory covers PHP |
| `ignoredCves` | array | **Removed** | EASM CVE ignores; archived to the audit log and deleted (0.11). Not migrated into acceptance (4.3) |
| `cveDetected` | boolean | **Removed** | EASM-only (0.11) |

Indexes: `domain` (unique), `reachability.value`, `webPhase`, `phase`, `systemTags[*].tag`.

#### Reachability

The 1.2 shape keeps the system value and the operator override apart.

- `system` is set by `dns-processor` on each scan and keeps updating under an override:
  - `public`: the domain resolves in public DNS to at least one public IP.
  - `internal`: every resolved IP is private (`all_ips_private`).
  - `unknown`: the name doesn't resolve publicly.
- `override` is set by an operator with a reason, for example a name that resolves publicly but is firewalled to GC networks. An override that takes a domain out of public KPIs counts only after TBS review (`override.tbsReview`, 1.3). When the system value later disagrees with the override, the disagreement is flagged.
- `value` is the effective label: the override when one is approved, otherwise the system value.
- It lives on the domain, not the claim, because it describes the name. Derived assets take the most-public reachability of their domains.
- Open: how `internal` and `unknown` are detected, and whether internal domains count in public-facing compliance KPIs (Reachability rules).

### claims

An organization's claim on a domain, and everything the department decides about it.

| | |
| - | - |
| Kind | edge `organizations → domains` |
| Written by | API (`domain`, `discovery`), `domain-discovery`, `ct-monitor`, `dns-processor` (monitor-only rule) |
| Read by | API, `summaries`, `detect-decay`, findings lifecycle job (per-org overlay) |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `assetState` | enum(approved, dependency, monitor-only, candidate, requires-investigation) | **Removed** | Split into the three fields below and migrated (1.2) |
| `confirmation` | enum(confirmed, candidate, requires-investigation, rejected) | **New** | New discovered names default to `candidate` |
| `scope` | enum(in-scope, monitor-only, out-of-scope) | **New** | Drives the shared scope policy (1.2). Rollups count only `confirmed` + `in-scope` domains |
| `ownerType` | enum(self, third-party, vendor, shared) | **New** | |
| `reviewer` | ref(users) | **New** | Who set the current state |
| `reason` | string | **New** | |
| `stateChangedAt` | date | **New** | |
| `criticality` | number (1–4) | **New** | Tier (1.2). Copied into each finding's per-org overlay. The schema's `CriticalityEnum` treats tier 1 as most critical; the direction is Open (Risk score) |
| `owner` | object `{user: ref(users)}` or `{name, email}` | **New** | Technical owner |
| `vendor` | object `{name, contact, contractRef}` | **New** | For third-party and vendor domains; linked to CVD (4.5) |
| `tags` | array<`{tag: ref(tags), setBy: ref(users), setAt}`> | Changed | Operator tags, per org. Today an array of tag IDs; migrated to objects (1.10) |
| `firstSeen` | date | — | |
| `discovery` | object | **New** | `{source, origin: enum(department-declared, tbs-discovered, partner), firstSeen, evidence, runId: ref(scanRuns), confidence, reasons: array<{signal, source, weight, detail}>}` (2.1, 2.2). `source` is, for example, `findomain`, `ct-monitor`, `passive-dns`, `reverse-whois`, `operator`, `cccs` or `ssc`. EASM-added domains keep `origin = tbs-discovered` and `source = easm` for history (0.11) |
| `registry` | object `{listed: boolean, checkedAt}` | **New** | Central Domain Registry Service reconciliation (2.1). Open: registry access |

Indexes: `_from` + `confirmation`, `_from` + `scope`, `tags[*].tag`.

Migration from `assetState` (1.2):

| assetState | confirmation | scope | ownerType |
| ---------- | ------------ | ----- | --------- |
| approved | confirmed | in-scope | self |
| dependency | confirmed | in-scope | third-party |
| monitor-only | confirmed | monitor-only | self |
| candidate | candidate | in-scope | self |
| requires-investigation | requires-investigation | in-scope | self |

Candidate review (`reviewCandidates`, 2.1): approve → `confirmed` + `in-scope` + `self`; reject → `rejected`; dependency → `confirmed` + `in-scope` + `third-party`.

---

## Scan results

### dns

One document per DNS scan of a domain.

| | |
| - | - |
| Kind | document |
| Written by | `dns-processor` |
| Read by | API (`dns-scan`), `summaries`, `detect-decay` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `domain` | string | — | |
| `timestamp` | date | — | |
| `durationSeconds` | number | — | |
| `baseDomain`, `zoneApex` | string | — | |
| `recordExists` | boolean | — | |
| `rcode` | string | — | |
| `resolveChain` | array | — | CNAME chain |
| `resolveIps` | array<string> | — | Source for `ip` assets (2.3) and the system reachability value (1.2) |
| `cnameRecord` | string | — | |
| `mxRecords` | object | — | Includes the diff used for MX-change alerts |
| `nsRecords` | object | — | |
| `zoneDnssecEnabled` | boolean | Deprecated | Relies on a resolver's AD flag (`minimal_dnssec_check`). Replaced by `dnssec` (2.6, 2.18) |
| `dnssec` | object | **New** | `{signed, validated, algorithms[], keySizes[], dsDigestTypes[], rrsigExpiry}`. Tracker's own validation: DS at the parent, then DNSKEY, then RRSIG. Tags `dns10` (2.6), `dns11`–`dns13` (2.18) |
| `dmarc` | object | — | `status`, `record`, `phase`, `pPolicy`, `spPolicy`, `pct`, `rua`, plus `positiveTags`, `neutralTags`, `negativeTags` |
| `spf` | object | — | Status, record and tags as above |
| `dkim` | object | — | Selectors and tags as above |
| `registration` | object | **New** | RDAP result: `{registrar, createdAt, expiresAt, statusCodes, nameservers}` (0.4) |
| `caa`, `mtaSts`, `tlsRpt`, `bimi`, `dane` | object | **New** | DNS extras (2.6), each with tags. MTA-STS and DANE map to `recommended` tags; CAA, TLS-RPT and BIMI to neutral (`informational`) tags that raise no findings |
| `srvRecords` | array | **New** | Common SRV names per apex and mail domain (2.17). A target that doesn't resolve, or resolves to a released cloud IP, raises `dns9`. Directory-service SRV records get a neutral tag |

Positive and neutral tags stay here as evidence. Only negative tags at `required` or `recommended` level raise findings (v2 decision 2). A level is in force only from the tag's `countsFrom` date.

### web

One document per web scan of a domain; parent of one `webScan` per resolved IP.

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `domain` | string | — | |
| `timestamp` | date | — | |

Written by `dns-processor`; read by API (`web-scan`) and `summaries`.

### webScan

Web scan results for one IP of a domain.

| | |
| - | - |
| Kind | document |
| Written by | `dns-processor` (creates), `web-processor` (completes) |
| Read by | API, `summaries`, `detect-decay` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `status` | enum(pending, complete) | — | |
| `ipAddress` | string | — | |
| `isPrivateIp` | boolean | — | Feeds the system reachability value (1.2) |
| `results.tlsResult` | object | Changed | Protocols, ciphers, curves, certificate chain, CRLite revocation, PQC, plus positive/neutral/negative tags. Each chain entry gains `publicKey {type, size, curve}` (0.14). `ssl26` and `ssl27` cover keys and signatures; the chain also feeds the untrusted-CA match (2.25) |
| `results.connectionResults` | object | Changed | HTTP chain, HSTS, redirects, security.txt, plus tags. Adds `securityHeaders {csp, frameAncestors, xFrameOptions}` (0.12, `web1`, `web2`); security.txt is scored as `web5`/`web6` (0.13) |
| `results.supportStatus` | object `{deprecatedOn, source}` | **New** | Deprecated GC technology from headers (0.15, `atr1`). Moves to `component` assets when 1.9 ships |
| `results.components` | array<`{product, version, cpe, evidence}`> | **New** | Raw fingerprint matches before they're upserted as `component` assets (1.9) |

### Scan edges

| Edge | From → To | Fields | Written by |
| ---- | --------- | ------ | ---------- |
| `domainsDNS` | domains → dns | `timestamp` | `dns-processor` |
| `domainsWeb` | domains → web | `timestamp` | `dns-processor` |
| `webToWebScans` | web → webScan | — | `dns-processor` |

Unchanged. History and diffs (2.5) read them with `limit` greater than 1.

### selectors and domainsToSelectors

DKIM selectors per domain.

| Collection | Kind | Fields | Written by |
| ---------- | ---- | ------ | ---------- |
| `selectors` | document | `selector` | `update-selectors` |
| `domainsToSelectors` | edge domains → selectors | `firstSeen`, `lastSeen` | `update-selectors` (prunes edges older than a year in production) |

Unchanged.

---

## Derived assets

### domainAssets

Everything Tracker learns about a domain that isn't the domain itself (v2 decision 1).

**Storage.** This file uses one collection with a `type` field, which the plan recommends (B1). The alternative is one collection per type (`ips`, `certificates`, `services`, `components`…), each with its own edge collection and loaders. The choice is Open until 1.1 decides it, before Phase 2 starts (Asset storage). The API shape is the same either way.

| | |
| - | - |
| Kind | document **New** |
| Key | Deterministic `_key` from `type` and the natural key, so a shared asset (an IP or certificate used by many domains) is one document |
| Written by | `dns-processor` (ip), `web-processor` (certificate, component, cloud_endpoint), the passive service data connector (service, 2.8), `lookalike-scanner` (2.7), repository discovery (2.12) |
| Read by | API (`domain-asset`, `software`), `finding-enrichment`, `summaries`, the graph job (5.5) |

Common fields:

| Field | Type | Notes |
| ----- | ---- | ----- |
| `type` | enum(ip, certificate, service, component, cloud_endpoint, lookalike_domain, repository) | |
| `naturalKey` | string | `ip`, certificate SHA-256, `ip:port`, CPE (or `product@version`), endpoint host, lookalike FQDN, repository URL |
| `firstSeen`, `lastSeen` | date | Across all linking domains |
| `sources` | array<string> | Detectors that have seen it |
| `riskScore` | number | Asset-level risk from its open findings (3.2). Open: max or combined |

A derived asset has no `claims`. Its org, scope, criticality and reachability aren't stored; they come from the domains that link to it. When those domains disagree, it takes the highest criticality and the most-public reachability (B1). The one exception is a domainless IP with an [orgClaimsAsset](#orgclaimsasset) edge.

Fields by type:

| Type | Fields | Work item |
| ---- | ------ | --------- |
| `ip` | `ip`, `version` (4/6), `asn`, `asnOrg`, `provider`, `country`, `isPrivate`. ASN, provider and country come from a local MaxMind / IP-to-ASN database | 2.3 |
| `certificate` | `fingerprintSha256`, `subject`, `issuer`, `issuerOrg`, `serial`, `notBefore`, `notAfter`, `sans: array<string>`, `publicKey {type, size, curve}`, `signatureHashAlgorithm`, `untrustedCa {caId, matchedField, matchedValue, listVersion}` (null when nothing matches). Tracker stores only the fingerprint and the matched DN attribute values from the untrusted-CA check, never more of the certificate | 0.14, 2.4, 2.25 |
| `service` | `ip`, `port`, `protocol`, `banner`, `product`, `version`, `cpe`, `role: enum(printer, remote-access)`, `source` (the passive dataset name, or `cccs`/`ssc` for a partner extract). Tracker doesn't scan ports. Open: which passive dataset | 2.8, 2.23, 2.24 |
| `component` | `vendor`, `product`, `version` (null when hidden), `versionKnown: boolean`, `cpe`, `category: enum(web-server, language-runtime, framework, cms, library, app-server, other)`, `endOfLife: boolean`, `eolDate`, `supportStatus {deprecatedOn, source}` (from 0.15) | 0.15, 1.9, 2.24, 3.1 |
| `cloud_endpoint` | `provider`, `serviceKind` (blob, s3, gcs, app hosting…), `endpoint`. Tracker records the endpoint only and never reads or lists its contents | 2.10 |
| `lookalike_domain` | `fqdn`, `permutation` (hyphen, homoglyph, TLD swap…), `registered: boolean`, `registrar`, `registeredAt`, `hasMx: boolean`, `hasWeb: boolean`. The CCCS referral is on the finding (`externalRefs.cccsReferral`), not the asset | 2.7 |
| `repository` | `url`, `host` (GitHub…), `ownerAccount`, `classification: enum(sanctioned, employee-created, vendor-owned, unrelated-third-party)`, `classifiedBy`, `classifiedAt`. An asset, not a finding. The employee-created class needs a privacy check before go-live | 2.12 |

Indexes: `type` + `naturalKey` (unique); `type` + `product` + `version` (patch lists); `type` + `notAfter` (certificate expiry); `type` + `untrustedCa.caId` (re-match job).

### domainsToAssets

Links each domain to the derived assets that come from it. Org, scope and reachability flow along these edges.

| | |
| - | - |
| Kind | edge `domains → domainAssets` **New** |
| Written by | The same detectors as `domainAssets` |
| Read by | API, `summaries`, enrichment, graph job |

| Field | Type | Notes |
| ----- | ---- | ----- |
| `relation` | enum(resolves_to, presents_certificate, runs_component, cname_to, impersonated_by, referenced_by) | |
| `source` | string | Detector. Passive service banners (2.8) write `runs_component` edges with their own source |
| `firstSeen`, `lastSeen` | date | Per domain |
| `current` | boolean | False once the next covering scan no longer sees it; history is kept |
| `ip`, `port` | string, number | For `runs_component` and `presents_certificate`: which endpoint |
| `evidence` | object | For example the header or banner a component was read from (1.9) |

Indexes: `_from` + `relation` + `current`; `_to` + `current`.

### assetLinks

Links between derived assets.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `relation` | enum(exposes_service) *(proposed)* | ip → service. The plan doesn't name assetLinks relations |
| `firstSeen`, `lastSeen` | date | |

Kind: edge `domainAssets → domainAssets` **New** (2.3, 2.8). Written by `dns-processor` and the passive service data connector.

### orgClaimsAsset

An organization's claim on a derived asset that no claimed domain links to. Today that means only a domainless IP: an IP in a GC-attributed range (by ASN or registry record) that no claimed domain resolves to (B1, 2.3).

| | |
| - | - |
| Kind | edge `organizations → domainAssets` **New** |
| Written by | The IP enrichment step (2.3) creates candidates; API (`discovery`, `reviewCandidates`) records decisions |
| Read by | API, `summaries`, findings lifecycle job |

| Field | Type | Notes |
| ----- | ---- | ----- |
| `confirmation`, `scope`, `ownerType` | enum | Same values as [claims](#claims). Created as `candidate` and reviewed like a candidate domain |
| `reviewer`, `reason`, `stateChangedAt` | ref(users), string, date | |
| `criticality` | number (1–4) | As on claims |
| `owner` | object | As on claims |
| `discovery` | object `{source, evidence, firstSeen, confidence, reasons}` | For example the ASN or registry record of the range |

Once approved it gives the IP an org, scope and owner. API: `AssetClaim`, `IpAsset.claims`.

---

## Findings and workflow

### findings

One model for every issue on a domain or derived asset, in two categories (v2 decisions 2 and 15). B1 is the schema of record.

| | |
| - | - |
| Kind | document **New** (replaces `additionalFindings` in 1.1) |
| Key | `findingKey`: SHA-256 of the dedupe key (see [Dedupe key](#dedupe-key)), using today's `findings-processor` hash scheme |
| Written by | `findings-processor` and the findings lifecycle job (create, `lastSeen`, `consecutiveMisses`, auto-resolve, reopen, `purgeOverdueAt`), `finding-enrichment` (enrichment, CVE fields, overlay risk), API (status, assignee, due-date override, acceptance, validation, external refs), SLA job (due dates), expiry job (acceptances), ITSM connectors (ticket status), `cvd-enrollment` (HackerOne reports) |
| Read by | API, `summaries`, `webhook-dispatcher`, ITSM and SIEM connectors, `cvd-enrollment` |
| Retention | 7 years |

**Identity**

| Field | Type | Notes |
| ----- | ---- | ----- |
| `findingKey` | string | Unique |
| `category` | enum(gc-compliance, threat-exposure) | Follows the guidance entry (see [Category](#category)). Reported separately in every rollup |
| `domain` | ref(domains) | Always set |
| `domainAsset` | ref(domainAssets) | When the finding is on a derived asset |
| `type` | string | See [Finding types](#finding-types) |
| `guidanceTag` | ref(guidanceTags) | Always set. A requirement tag for `gc-compliance` (for example `dns5`, `web1`, `ssl26`) or a threat guidance entry for `threat-exposure` (for example `threat-cve`) |
| `source` | enum(tracker, hackerone, cccs, ssc) | `cccs`/`ssc` only if an unclassified extract is agreed (2.11). No `easm` |
| `detector` | string | `dns-processor`, `web-processor`, `subdomain-takeover`, `lookalike-scanner`, the CVE matcher… Carried on `findings.events.false_positive` events for detector-owner review |
| `endpoint` | object `{host, ip, port}` | Part of the dedupe key |
| `subject` | string | `threat-exposure` dedupe subject, for example a CVE ID or a credential hash. Null for `gc-compliance` |

**Instance**

| Field | Type | Notes |
| ----- | ---- | ----- |
| `evidence` | object `{host, url, port, observed, proof}` | `observed` is the value the check saw: the DMARC record, the header, the cipher list or the certificate fingerprint. Processors publish it with the finding event; it never carries tag text. `proof` is short and redacted; never secrets, file contents or plaintext passwords. `untrusted-certificate` findings add `{fingerprint, chainPosition: enum(leaf, intermediate), matchedField, matchedValue, caId, listVersion}` (2.25) |
| `confidence` | enum(suspected, probable, confirmed) | Raised by a confirmed validation (4.1) |
| `severity` | enum(critical, high, medium, low, info) | |
| `severitySource` | enum(tag-default, detector, enrichment) | Tag default is the entry's `defaultSeverity` |
| `firstSeen`, `lastSeen` | date | `firstSeen` is kept when a resolved finding reopens |
| `occurrenceCount` | number | |
| `raw` | object | Original event, as today. Restricted types keep minimal evidence here too |

**Lifecycle**

| Field | Type | Notes |
| ----- | ---- | ----- |
| `status` | enum(open, in_progress, resolved, accepted, false_positive) | See [Status and transitions](#status-and-transitions) |
| `statusHistory` | array<`{openedAt, closedAt, resolution, changes: array<{from, to, by, at, reason}>}`> | One entry per open interval. A recurrence starts a new interval. API: `FindingStatusInterval` |
| `resolvedAt` | date | When the last open interval resolved |
| `resolution` | enum(rescan, feed, manual, tag-retired) | How it resolved. `tag-retired` findings are left out of MTTR |
| `consecutiveMisses` | number | Covering scans in a row that didn't see it. Two resolve it |
| `lastCoveredRun` | ref(scanRuns) | Run that last covered this check; used by auto-resolve (1.1) |
| `backfilled` | boolean | True for findings backfilled in 1.1 (see [Backfill](#backfill-11)) |
| `falsePositiveReview` | object `tbsReview` | TBS review of a false positive on a `gc-compliance` finding (1.3). `not-required` on `threat-exposure` findings. Shape in [tbsReviews](#tbsreviews) |

**Per-org overlay `orgs[]`**, one entry per claiming org:

| Field | Type | Notes |
| ----- | ---- | ----- |
| `org` | ref(organizations) | |
| `criticality` | number (1–4) | From this org's claim (1.2) |
| `assignee` | ref(users) | 4.2 |
| `dueDate` | date | Set by the system from the org's SLA policy and the finding's severity (4.2). A KEV due date (3.1) wins when earlier. The SLA starts when the interval opens; for backfilled findings, on the migration date; after an expired acceptance, on the reopen date |
| `dueDateOverride` | object `{date, reason, setBy, setAt}` | Operator override with a reason, audit-logged. Replaces `dueDate` when set |
| `slaClass` | enum(critical, high, medium, low) | From severity and the SLA policy. SLAs apply to both categories |
| `acceptance` | object | `{state: enum(requested, approved, declined, expired), reason, compensatingControls, requestedBy, requestedAt, approvedBy, approverAuthority, approvedAt, expiresAt, reviewAt, tbsReview}` (4.3). The acceptance runs from `approvedAt`; `expiresAt` is at most 12 months later; `reviewAt` triggers a reminder before expiry. `declined` is proposed (the plan defines request, approval and expiry). On `gc-compliance` findings it changes compliance numbers only once `tbsReview` is approved |
| `riskScore` | number | Versioned model (3.2): severity × exploitability (KEV/EPSS) × criticality × reachability. Open: factor values, defaults, scale and recompute triggers |
| `riskFactors` | array<`{name, value, explanation}`> | "Why this score" (3.2). Includes the reachability factor and any TBS-reviewed compensating control |
| `riskModelVersion` | string | |

The API's `Finding.riskScore` is the highest overlay value the reader can read, and the default sort. It isn't stored at top level.

**Context**

| Field | Type | Notes |
| ----- | ---- | ----- |
| `validation` | object | `{source: enum(department, ssc, cccs, hackerone), result: enum(confirmed, not-reproducible, fixed), evidence, testedAt, recordedBy}` (4.1). Evidence must be unclassified; for Protected B reports, a reference only (system, report ID, date). Open: one object or a history (Validation shape) |
| `validationRequested` | boolean | Set by `requestValidation` (4.1) |
| `enrichment` | object | `{kev, kevDueDate, epss, epssPercentile, exploitAvailable, fixAvailable}` (3.1). Re-computed when the mirrored feeds change |
| `cve` | object | `{cveId, cvss, cwe, matchConfidence}` on `cve` findings (2.8, 3.1). Separate from `enrichment`. API: `Finding.cve` (`CveDetails`), where `cve` is `cveId` |
| `purgeOverdueAt` | date | 2.16. Set by the lifecycle job once an open `dns5`–`dns8` finding has been open 24 hours from `firstSeen` (DSD-G DNS 2.3). A flag on the dangling finding, not a separate finding or tag |
| `externalRefs` | object | `{hackerone: {reportId, state, url, receivedAt}, itsm: array<{system, ticketId, url, state}>, cccsReferral: {status, referredAt, reference}}` (2.7, 4.4, 4.5) |
| `restricted` | boolean | True for restricted types (see [Restricted types](#restricted-types)) |

No tag content is stored on a finding. The name, guidance, next steps, links, requirement, level, control, roadmap step and default severity all come from the guidance entry.

Indexes: `findingKey` (unique); `domain` + `status`; `domainAsset` + `status`; `category` + `status`; `guidanceTag` + `status` (tag retirement and re-pointing); `orgs[*].org`; `orgs[*].assignee`; `orgs[*].dueDate` (SLA job); `orgs[*].acceptance.expiresAt` and `orgs[*].acceptance.reviewAt` (expiry job); `enrichment.kev`; `purgeOverdueAt`.

#### Guidance tag versus finding

B1 splits the repeatable part from the occurrence.

- **The guidance tag is reference data.** It lives in [guidanceTags](#guidancetags), loaded from the catalogue. It holds the name, guidance and next steps, links, EN/FR text, requirement, level, `countsFrom`, control, roadmap step and default severity.
- **The finding is instance data plus a `guidanceTag` reference.** It holds evidence, first and last seen, lifecycle, the per-org overlay, validation and external references.
- **`Finding.guidance` resolves at read time,** from the catalogue, in the reader's language (1.1). An edit to a tag's text or links shows on every finding at once. The finding's display title also resolves from the entry's name.
- Ticket content (4.4) follows the same split: title, guidance, next steps and links come from the entry in the integration's language; evidence, first seen, due date and a link back come from the finding.

#### Category

The category follows the guidance entry the finding references.

- A negative tag whose level in force is `required` or `recommended` raises a `gc-compliance` finding. This covers the processors' tags and any detector whose result breaks an Appendix G or H requirement, for example takeovers (`dns5`/`dns6`), lookalikes (`dns2`/`dns3`) and exposed printers (`prn1`).
- Positive tags, and neutral tags (`informational`), stay on scan results. They never raise findings. A new tag acts as `informational` until its `countsFrom` date.
- Every other finding is `threat-exposure` and references a threat guidance entry.
- `untrusted-certificate` (2.25) stays `threat-exposure` until a GC requirement is confirmed.

#### Dedupe key

- `gc-compliance`: (domain or derived asset, `guidanceTag`, endpoint). In `findings-processor` terms, `findingType` is the finding type, `reasonCode` is the guidance tag ID and `subject` is the endpoint.
- `threat-exposure`: (asset, type, subject, endpoint). The subject is, for example, a CVE ID or a credential hash.

#### Status and transitions

- **Auto:**
  - `open` or `in_progress` becomes `resolved` (resolution `rescan`) after two consecutive scans that covered the check no longer see it. Every scan run publishes the checks it ran (`scanRuns.checksCovered`).
  - A resolved finding that reappears reopens the same document. It keeps `firstSeen` and starts a new `statusHistory` interval.
  - An expired acceptance returns to `open` with a fresh SLA from the reopen date.
- **Manual:**
  - Org members move a finding to `in_progress`.
  - Risk authorities move it to `accepted` (4.3); an approver can't approve their own request, and `gc_viewer` and super admins can't approve.
  - Org admins move it to `false_positive`.
  - On `gc-compliance` findings, `accepted` and `false_positive` change compliance numbers only after TBS review (1.3). Until then the change shows as "pending TBS review" and the finding still counts.
- `fixed` is a validation result (4.1), not a status. It triggers a rescan, and the finding resolves when the rescans confirm the fix. Accepted findings still auto-resolve when fixed.
- Open: what resolves findings that no scan covers (HackerOne, feeds, advisories, partner findings), and findings on domains that become internal (Resolution without scans). The `feed` and `manual` resolutions wait on it.

#### Several orgs, one finding

A domain or asset claimed by several orgs has one finding, with one `orgs[]` entry per org. Each org's rollups count it once, with that org's criticality, SLA, assignee and acceptance.

#### Tag changes

- Text and link edits show on every finding immediately, because findings hold only the reference.
- A level change takes effect from its `countsFrom` date. Rollups record the level in force each day.
- Retiring a tag resolves its open findings with resolution `tag-retired`, excluded from MTTR. If the tag names a replacement in `replacedBy`, its findings move to that tag instead.

#### Backfill (1.1)

- `gc-compliance` findings are backfilled from each domain's current negative tags (latest DNS and web scan results), one per domain, guidance tag and endpoint. `firstSeen` comes from scan history where it's available.
- Backfilled findings have `backfilled: true`. They fire no Notify or webhook events, start their SLA on the migration date and are left out of MTTR.
- Takeover findings migrate from `additionalFindings` as `gc-compliance` findings referencing `dns5` (CNAME) or `dns6` (NS), with their confidence unchanged.

#### Restricted types

From the plan's Classification section. Until a classification assessment decides (Open, Classification assessment), these types are restricted: `leaked-credential`, `exposed-secret`, `hackerone-report`, `cve` findings with a KEV match or confirmed exploitability, and findings referencing `ra2`.

- `restricted` is set when the finding is written, and re-set when enrichment adds a KEV match or exploit.
- Restricted findings keep minimal evidence: no exploit detail, and redacted proofs.
- They're visible to org members with `org:sensitive`, `gc_viewer` and super admins. Every view is audit-logged (`view-restricted`).
- They're left out of exports, webhooks and tickets unless the receiving system is approved for them (`integrations.restrictedApproved`).
- A type the assessment rates Protected B isn't stored in Tracker. Departments record a reference instead, as in 4.1.

#### Finding types

Proposed identifiers; the plan names most types in prose and Appendix B is the catalogue. The API exposes them as `FindingTypeEnum`.

| `type` | Category | Guidance entry | Work item |
| ------ | -------- | -------------- | --------- |
| `compliance` | gc-compliance | The processors' negative tags (`https*`, `ssl*`, `spf*`, `dkim*`, `dmarc*`, `web1`–`web6`, `ssl26`, `ssl27`, `atr1`, `dns1`, `dns4`, `dns9`–`dns13`, `email1`, `email2`) | 1.1, 0.12–0.15, 2.1, 2.6, 2.17, 2.18, 2.20–2.22 |
| `subdomain-takeover` | gc-compliance | `dns5`, `dns6` | 1.1 |
| `dangling-record` | gc-compliance | `dns7`, `dns8`; carries `purgeOverdueAt` | 2.15, 2.16 |
| `lookalike` | gc-compliance | `dns2`, `dns3` | 2.7 |
| `end-of-life` | gc-compliance | `sys2` | 2.8 (live with 3.1) |
| `exposed-management-interface` | gc-compliance | `sys1` | 2.10 |
| `exposed-printer` | gc-compliance | `prn1` | 2.23 |
| `remote-access-portal` | gc-compliance | `ra1`, `ra2` (`ra2` live with 3.1) | 2.24 |
| `cve` | threat-exposure | `threat-cve` | 2.8 (enriched in 3.1) |
| `advisory` | threat-exposure | `threat-advisory` | 3.3 |
| `cloud-storage-endpoint` | threat-exposure | `threat-cloud-storage-endpoint`; becomes `dangling-record` (`dns7`) if it dangles | 2.10 |
| `certificate-expiring` | threat-exposure | `threat-certificate-expiring`. Default severity low, or medium within 7 days. Resolves when a renewed certificate is served. Once expired, `ssl10` (`compliance`) applies instead | 2.4 |
| `leaked-credential` | threat-exposure | `threat-leaked-credential` | 2.9 |
| `exposed-secret` | threat-exposure | `threat-exposed-secret` | 2.9 |
| `untrusted-certificate` | threat-exposure | `threat-untrusted-certificate`. Proposed default severity high | 2.25 |
| `hackerone-report` | threat-exposure | `threat-hackerone`; source `hackerone` | 4.5 |
| `partner-finding` | threat-exposure | `threat-partner`; source `cccs` or `ssc` | 2.11 |

Open: one flaw can appear as `cve`, `advisory` and `ra2`, and `atr1` overlaps `sys2`. Whether to link them parent and child and count once, or keep them separate, is still to decide (Cross-type overlap).

### findingComments

| Field | Type | Notes |
| ----- | ---- | ----- |
| `finding` | ref(findings) | |
| `author` | ref(users) | |
| `body` | string | |
| `createdAt`, `editedAt` | date | |

Kind: document **New** (4.2). Written by API (`finding-comment`). Retention 7 years.

### tbsReviews

The TBS review queue (1.3, 4.3; Admin screen in C3). A department change that would change compliance or exposure numbers waits here for a `gc:review` holder.

| | |
| - | - |
| Kind | document **New** *(proposed name)* |
| Written by | API: the department mutation creates the item; `decideTbsReviews` (gc:review holders) records the decision |
| Read by | API (TBS review queue), `summaries`, findings lifecycle job (roadmap steps), `finding-enrichment` (compensating controls) |

| Field | Type | Notes |
| ----- | ---- | ----- |
| `itemType` | enum(false_positive, acceptance, reachability-override, compensating-control) | False positives and acceptances on `gc-compliance` findings; reachability overrides that take a domain out of public KPIs; department-declared compensating controls |
| `state` | enum(pending, approved, rejected, not-required) | `not-required` when the change doesn't affect the numbers |
| `organization` | ref(organizations) | |
| `domain` | ref(domains) | |
| `finding` | ref(findings) | For `false_positive` and `acceptance` items |
| `submittedBy`, `submittedAt` | ref(users), date | |
| `departmentReason` | string | |
| `proposedChange` | string | For example "reachability public to internal" |
| `reviewedBy`, `reviewedAt` | ref(users), date | |
| `reason` | string | The reviewer's reason, shown to the department |

The embedded **`tbsReview`** object on `findings.falsePositiveReview`, `findings.orgs[].acceptance`, `domains.reachability.override` and `domains.compensatingControl` mirrors the item: `{state, item: ref(tbsReviews), submittedAt, reviewedBy, reviewedAt, reason}`. Until `state` is `approved`, the change shows as "pending TBS review" and the finding or domain still counts as before.

Open: who holds `gc:review`, the target turnaround, and what happens to an item left unreviewed (TBS review).

### slaPolicies

One per org.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | Unique |
| `targets` | object `{critical, high, medium, low}` | Durations, for example `48h`, `14d`, `30d`, `90d` |
| `gcBaseline` | object | Same shape: the GC-recommended baseline for comparison. Seeded provisionally from VMG Table C.6; Open (SLA baseline) |
| `updatedBy`, `updatedAt` | ref(users), date | |

Kind: document **New** (4.2). Written by API (org admin); read by API, SLA job, `summaries`. SLAs apply to both `gc-compliance` and `threat-exposure` findings.

### cveCatalog

Local mirror for enrichment.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `cve` | string | `_key` |
| `cvss` | object `{version, baseScore, vector}` | NVD |
| `cwe` | array<string> | |
| `cpeMatches` | array<`{cpe, versionStartIncluding, versionEndExcluding…}`> | Used by the CPE → CVE matcher (2.8) |
| `kev` | object `{listed: boolean, dateAdded, dueDate}` | CISA KEV |
| `epss` | object `{score, percentile, date}` | |
| `exploitAvailable`, `fixAvailable` | boolean | |
| `updatedAt` | date | |

Kind: document **New** (3.1). Written by nightly mirrors; read by `finding-enrichment`. 3.1 also mirrors an end-of-life dataset; its source and storage are Open (End-of-life and fix-availability data).

### advisories

| Field | Type | Notes |
| ----- | ---- | ----- |
| `advisoryId` | string | For example `AL26-026`; `_key` |
| `title` | i18n | |
| `issued` | date | |
| `products` | array<`{vendor, product, versionRange, cpe}`> | Matched against `component` assets (1.9). Open: where structured product data comes from (CCCS advisory parsing) |
| `link` | i18n | canada.ca / cyber.gc.ca URL |
| `active` | boolean | |
| `banner` | ref(banners) | Optional (1.7) |

Kind: document **New** (3.3). Written by advisory ingest; read by API (exec Threat & advisory impact, operator Advisories, patch lists).

### advisoryFindings

| Field | Type | Notes |
| ----- | ---- | ----- |
| `matchedOn` | object `{product, version}` | |
| `matchedAt` | date | |

Kind: edge `advisories → findings` **New** *(proposed name)* (3.3).

### changeEvents

The "what changed" feed.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `domain` | ref(domains) | |
| `domainAsset` | ref(domainAssets) | When the change is on a derived asset |
| `type` | enum(new-asset, ip-change, port-change, cert-rotated, component-change, phase-change, regression) *(proposed)* | API: `ChangeTypeEnum`. Port changes come from the passive service data (2.8). 2.25 may add a certificate trust change (optional) |
| `before`, `after` | object | |
| `at` | date | |

Kind: document **New** (2.5). Retention 13 months (TTL index on `at`). Written by processors and `detect-decay`; read by API and the Notify digest.

### changeSubscriptions

| Field | Type | Notes |
| ----- | ---- | ----- |
| `user` | ref(users) | |
| `scope` | object `{organization, domains: array, savedView}` | |
| `types` | array<string> | `changeEvents.type` values |
| `frequency` | enum(daily, weekly) | |

Kind: document **New** *(proposed name)* (2.5). Written by API (`subscribeToChanges`).

---

## Compliance and rollups

### guidanceTags

The guidance catalogue: reference data that findings reference by ID and never copy (B1, B7). It holds both kinds of entry: guidance tags and threat guidance entries.

| | |
| - | - |
| Kind | document |
| Key | Entry ID (`https9`, `ssl6`, `dns5`, `threat-cve`…). IDs are never reused; a retired tag keeps its ID |
| Written by | `services/guidance`: `guidance.py` loads `services/guidance/guidance.json`. Today it copies only `en` and `fr`, so it must also copy the new fields. The copies under `guidance/tags_*.json` are out of date (they miss `ssl17`–`ssl25` and `dkim15`–`dkim19`) and aren't used |
| Read by | API (`guidance-tag`, `Finding.guidance`), processors, findings lifecycle job, `summaries` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `en`, `fr` | object | Changed | `tagName`, `guidance`, `refLinksGuide: array<{description, ref_link}>`, `refLinksTechnical`. Adds `nextSteps: array<string>` (1.1; 4.6 writes the full text) |
| `kind` | enum(guidance-tag, threat-entry) | **New** | 1.1 |
| `polarity` | enum(positive, neutral, negative) | **New** | 0.12. Made explicit; today implied by which list a processor puts it in |
| `requirement` | string | **New** | 0.12. The clause the tag tests, for example `DSD-G DNS 2.2` or `DSD-G Email 1.3.3 (CCCS B.1.1)`. Null for threat entries |
| `requirementLevel` | enum(required, recommended, informational) | **New** | 0.12. Null for threat entries. See [Levels](#levels) |
| `countsFrom` | date | **New** | 0.12. Before this date the tag acts as `informational`. A level change also takes effect from it |
| `defaultSeverity` | enum(critical, high, medium, low, info) | **New** | 0.12. Default severity of findings that reference the entry |
| `control` | string | **New** | 0.12. https, hsts, ssl, security-headers, security-txt, deprecated-technology, spf, dkim, dmarc, dnssec, dns-hygiene… |
| `roadmapStep` | object `{roadmap: enum(web, email), step}` | **New** | 0.12. The roadmap step a negative tag blocks (1.8) |
| `replacedBy` | ref(guidanceTags) | **New** | 0.12. On retirement, open findings move to this tag instead of resolving |
| `retiredAt` | date | **New** | 0.12. Open findings resolve with `tag-retired` unless `replacedBy` is set |
| `findingType` | string | **New** | 1.1. For threat entries: the finding type the entry is keyed by |

The 0.12 fields are added for the new tags and filled in for the existing `https`, `ssl`, `dmarc`, `spf` and `dkim` tags. The new tags go in `guidance.json` as new sections (for example a `tags_web.json` section in 0.12).

#### Levels

- `required` tags are negative and fail the policy verdict (3.4).
- `recommended` tags are negative and show in compliance views, but don't fail the verdict. They cover Appendix G "should" clauses and recommendations that appear only in CCCS guidance.
- `informational` tags are neutral and raise no finding.
- A new tag ships with a `countsFrom` date one monthly cycle out and counts automatically from that date.

#### Catalogue contents (Appendix B)

- **Live tags (37):** `https3`, `https6`–`https9`, `https14`, `ssl2`–`ssl4`, `ssl6`–`ssl8`, `ssl10`–`ssl12`, `ssl15`–`ssl17`, `ssl24`, `ssl25`, `spf2`–`spf6`, `spf10`, `spf11`, `spf13`, `dkim11`–`dkim13`, `dkim16`, `dmarc2`, `dmarc3`, `dmarc9`, `dmarc12`, `dmarc24`. They keep their IDs and gain the 0.12 fields.
- **Planned tags (29):**
  - DNS: `dns1`–`dns13` (2.1, 2.6, 2.7, 2.15, 2.17, 2.18, 2.20, and 1.1 for `dns5`/`dns6`).
  - Web: `web1`–`web6` (0.12, 0.13, 2.22).
  - Certificates: `ssl26`, `ssl27` (0.14), the next free IDs after `ssl25`; confirm against the guidance collection before assigning.
  - Email: `email1`, `email2` (2.21).
  - System management: `sys1` (2.10), `sys2` (2.8).
  - At-risk IT: `atr1` (0.15).
  - Remote access: `ra1`, `ra2` (2.24).
  - Printers: `prn1` (2.23).
- **Threat guidance entries (9):** `threat-cve`, `threat-advisory`, `threat-certificate-expiring`, `threat-cloud-storage-endpoint`, `threat-leaked-credential`, `threat-exposed-secret`, `threat-untrusted-certificate`, `threat-hackerone`, `threat-partner`. Same reference content as a tag, with no requirement or level.
- **No tag:**
  - The 24-hour purge rule (2.16) is the `purgeOverdueAt` flag on `dns5`–`dns8` findings, not a tag. Their guidance cites DNS 2.3.
  - Untrusted-CA certificates (2.25) have no tag. `ssl28` would apply only if TBS confirms a GC requirement, and isn't assigned now.

Each entry ships with placeholder text in the item that introduces its finding type; 4.6 writes the full bilingual content. Open: who assigns new tag IDs and approves each tag's `requirementLevel` and `countsFrom` (Tag catalogue).

### Criteria

`scanSummaryCriteria` and `chartSummaryCriteria`: rules that `summaries` uses to count pass and fail. Loaded by `services/guidance` from the same `guidance.json`. Unchanged. With the tiers gone, the chart keys (`https`, `dmarc`, `web_connections`, `ssl`, `spf`, `dkim`, `web`, `mail`) remain the per-control breakdown (1.8).

### chartSummaries

GC-wide daily summary.

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `date` | date | — | |
| `scope` | enum(all, verified, psd, pgs) | — | |
| `https`, `dmarc`, `web_connections`, `ssl`, `spf`, `dkim` | object `{pass, fail, total}` | — | Per-control breakdown |
| `web`, `mail` | object `{pass, fail, total}` | Changed | Become the two headline measures: fully web-compliant (`harden`) and fully email-compliant (`maintain`) (1.8) |
| `dmarc_phase` | object `{assess, deploy, enforce, maintain, total}` | — | Email roadmap mix |
| `web_phase` | object `{assess, deploy, enforce, harden, total}` | **New** | Web roadmap mix (1.8) |
| `reachability` | object `{public, internal, unknown}` | **New** | Domain counts (1.2) |

From 1.5 these counts follow the [counting rules](#counting-rules): confirmed, in-scope domains only, computed from findings.

### organizationSummaries

Per org per day. Same counters as `chartSummaries`, plus:

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `organization` | ref(organizations) | — | |
| `date` | date | — | |
| `negative_tags` | object | — | Counts per guidance tag; feeds "most common blockers" (1.8) |
| `web_phase`, `reachability` | object | **New** | As above |
| `tags` | object | **New** | Counts per reportable tag (1.10). Tags group domains, not departments: there is no grouping of departments by tag |

Read by API and `progress-report`.

### orgScorecards

Exec rollup, one row per org per day. It may instead be an extension of `organizationSummaries`; 1.5 decides.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | |
| `date` | date | |
| `webCompliantPct`, `emailCompliantPct` | number | Headline measures: at `harden` and at `maintain` (1.8) |
| `controls` | object | Pass % per control (heatmap, 1.6) |
| `webPhaseMix`, `emailPhaseMix` | object | |
| `domainCounts` | object `{total, inScope, public, internal, unknown, byConfirmation}` | |
| `coverage` | object `{candidatesUnreviewedPct, ownerSetPct, criticalitySetPct, componentInventoryPct, registryReconciled}` | 1.5, 1.9. The first version may show asset counts only |
| `exposure` | object `{gcCompliance, threatExposure, exposureScore}` | 5.1. Each category: `{openBySeverity, kev, accepted, overdueAcceptances, purgeOverdue, mttrBySeverity, slaCompliancePct, slaBaselinePct}`. `exposureScore` formula is Open (Exposure score) |
| `byReachability` | object | 5.1. The same measures split by reachability |
| `findingCounts` | object | 5.1. Per-department counts named under "FE Exec": `deprecatedTechnology`, `liveLookalikesWithMx`, `danglingPurgeOverdue`, `highAvailabilityUnprotected`, `exposedPrinters`, `remoteAccessPortalsWithKev`, `untrustedCertificates`, `acceptedRisk`, `acceptancesOverdueForReview`, `hackerOne`, `leakedCredentialsAndSecrets`, `nonSanctionedRepositories`. Restricted types are aggregate counts |
| `findingCountsByType` | array<`{type, category, open, accepted}`> | 5.1 |
| `tagLevels` *(proposed name)* | object | The level in force for each tag that day, so rollups follow `countsFrom` and level changes (B1) |
| `peerPercentile` | number | Within the size band (number of in-scope domains), normalized for criticality mix and onboarding completeness (5.2). No sector grouping. Also feeds department exec mode |
| `tags` | object | Counts per reportable tag (1.10) |
| `cvdParticipating`, `securityTxtCoveragePct` | boolean, number | 4.5 |
| `agentOfParliament` | boolean | So scorecards and reports label it. Agents of Parliament are included, never excluded |

Kind: document **New**. Written by `summaries`; read by API (`scorecard`) and the report renderer. Retention 7 years.

#### Counting rules

These follow B1 (Rollups) and apply to `chartSummaries`, `organizationSummaries` and `orgScorecards`.

- **Separate categories.** `gc-compliance` and `threat-exposure` are always counted separately.
- **Source.** Compliance KPIs are computed from findings, not from scan tags. A TBS-reviewed false positive or acceptance doesn't count against a domain; a pending one still does.
- **What counts.** Only approved domains (confirmed and in-scope under the 1.2 scope policy) and their derived assets. Accepted findings are counted in their own column, so accepted risk stays visible.
- **Several orgs.** Each org counts a shared finding once, with its own overlay.
- **MTTR.** The median, over findings resolved in the period, of the time from opening to resolution for the last open interval (`statusHistory`). False positives, backfilled findings and `tag-retired` resolutions are excluded.
- **SLA %.** The share of findings resolved in the period that closed by their due date (the override when one is set). It is measured against the department's own policy, with the GC-recommended baseline alongside.
- **Agents of Parliament** are included and labelled.
- **Exposure score.** Open.

### scanSummaries

In the schema and read by `summaries`; no writer found in the code. Confirm before 1.5.

---

## DMARC

### dmarcSummaries

| Field | Type | Notes |
| ----- | ---- | ----- |
| `categoryTotals` | object `{pass, fail, passDkimOnly, passSpfOnly}` | |
| `categoryPercentages` | object | Same keys |
| `totalMessages` | number | |
| `detailTables` | object `{dkimFailure, dmarcFailure, fullPass, spfFailure}` | |

Kind: document. Written by `dmarc-report` (aggregates from Azure Cosmos DB); read by API. Unchanged.

### ownership

Which org owns a domain for DMARC reporting, from the GitHub ownership file. Kind: edge `organizations → domains`, no fields. Written by `dmarc-report`. Unchanged.

### domainsToDmarcSummaries

| Field | Type | Notes |
| ----- | ---- | ----- |
| `startDate` | date | Reporting month |

Kind: edge `domains → dmarcSummaries`. Written by `dmarc-report`. Unchanged.

---

## Tags

### tags

One shared catalogue that every user can see (v2 decision 7). These are domain tags, not guidance tags.

| | |
| - | - |
| Kind | document |
| Key | `tagId` (slug) |
| Written by | API (`tags`: org admins create in non-system categories, as 1.10 proposes; super admins update and merge). Open: who can create tags (Tag creation) |
| Read by | API, auto-tagging, `summaries` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `tagId` | string | — | |
| `label` | i18n | — | |
| `description` | i18n | — | |
| `visible` | boolean | — | |
| `ownership` | enum(global, org, pending) | **Removed** | All tags are visible to all users |
| `organizations` | array<ref(organizations)> | **Removed** | Replaced by `createdByOrg` |
| `category` | enum(environment, service, hosting, technology, program, lifecycle, status) | **New** | Proposed starting set. Open: the categories and which are reportable (Tag categories) |
| `systemOnly` | boolean | **New** | `technology` and `status` tags are applied by rules only |
| `reportable` | boolean | **New** | `summaries` keeps counts for reportable tags |
| `createdBy`, `createdByOrg`, `createdAt` | ref(users), ref(organizations), date | **New** | Provenance |
| `mergedInto` | ref(tags) | **New** | Set when a duplicate is merged |

Assignments aren't stored here: system tags are on `domains.systemTags`, operator tags on `claims.tags`. The `DomainTagLabel` enum values (archived, nxdomain, blocked, wildcard-sibling, wildcard-entry, scan-pending, cvd-enrolled, cvd-deny, powered-by-php, php-*) become system tags in the `status`, `program` and `technology` categories. `defensive-registration` (2.20) is Open: system or operator tag, and its category.

### tagRules

Auto-tagging rules (1.10).

| Field | Type | Notes |
| ----- | ---- | ----- |
| `name` | string | |
| `tag` | ref(tags) | Tag applied when the rule matches |
| `condition` | object | Declarative match on domain fields, scan results, components or derived assets. Example: `{cnameEndsWith: ".azurewebsites.net"}` → `hosting: Azure` |
| `enabled` | boolean | |
| `version` | number | Bumped on every change |
| `updatedBy`, `updatedAt` | ref(users), date | |
| `matchCount` | number | Last evaluation |

Kind: document **New**. Written by API (super admin); read by the auto-tagging step.

---

## Platform

### auditLogs

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `timestamp` | date | — | |
| `initiatedBy` | object `{id, userName, role}` | — | |
| `target` | object `{resource, resourceType, organization, updatedProperties: array<{name, oldValue, newValue}>}` | — | |
| `action` | enum(create, delete, add, update, remove, scan, export, …) | Changed | Adds *(proposed values)* `view-restricted` (every view of a restricted finding, Classification), `update-finding-status` (1.1), `grant-role` (`gc_viewer` and `gc:review`, 1.3), `tbs-review` (1.3), `export-patch-list` (GC-wide lists, 1.9), `override-due-date` (4.2), `set-risk-authority` and `approve-acceptance` (4.3), `token-issued` (4.4), `generate-report` (5.3) |
| `reason` | string | — | |

Written by API, `dns-processor`, `domain-cleanup` (one entry per removal, 0.6). EASM writers are removed in 0.11.

### scanRuns

Per-run metrics for every scanner and job (0.9), including weekly per-org discovery (2.1).

| Field | Type | Notes |
| ----- | ---- | ----- |
| `scanner` | string | `dns-scanner`, `domain-discovery`… |
| `organization` | ref(organizations) | Discovery runs only |
| `trigger` *(proposed name)* | enum(scheduled, on-demand) | Discovery runs. The on-demand limit (one per org per week) is checked against the last `on-demand` run |
| `startedAt`, `finishedAt` | date | |
| `status` | enum(running, ok, failed, partial) | |
| `itemsProcessed`, `failureCount`, `deadLettered` | number | |
| `queueDepth` | number | At start |
| `checksCovered` | array<string> | The checks the run covered; used by auto-resolve (1.1) |
| `discovery` | object `{apexes, namesFound, newCandidates}` | Discovery runs only |

Kind: document **New**. TTL on `startedAt` *(proposed: 90 days)*.

The weekly discovery schedule is a CronJob, not data. Proposed time: Sunday 02:00 America/Toronto; Open (Discovery schedule). The last run, next run and on-demand availability come from `scanRuns` (API: `DiscoveryStatus`).

### featureFlags

| Field | Type | Notes |
| ----- | ---- | ----- |
| `key` | string | `_key`, for example `exposures-v1` |
| `description` | string | |
| `audience` | object `{all: boolean, insideUsers: boolean, organizations: array, roles: array}` | |
| `enabled` | boolean | |

Kind: document **New** (1.7).

### banners

| Field | Type | Notes |
| ----- | ---- | ----- |
| `text` | i18n | |
| `severity` | enum(info, warning, error) | |
| `audience` | object | Same shape as flags |
| `startsAt`, `endsAt` | date | |
| `advisory` | ref(advisories) | Optional |
| `dismissible` | boolean | |

Kind: document **New** (1.7). Replaces the banners hardcoded in `App.js`.

### sourceAgreements

| Field | Type | Notes |
| ----- | ---- | ----- |
| `partner` | enum(cccs, ssc, hackerone, other) | |
| `agreementRef` | string | |
| `classification` | enum(unclassified, protected-a, protected-b) | What the partner releases. Tracker ingests only `unclassified` |
| `dataScope` | string | |
| `status` | enum(proposed, agreed, active, expired) | |
| `reviewDate` | date | |
| `lastIngestAt` | date | |

Kind: document **New** (2.11). EASM has no agreement row; it is retired (0.11).

### untrustedCas

The list of untrusted certificate authorities (2.25).

| Field | Type | Notes |
| ----- | ---- | ----- |
| `caId` | string | `_key` |
| `name` | i18n | |
| `evidence` | array<`{field: enum(issuer, subject, either), attribute: O, value}`> | Matches the `O=` value, case-insensitive and whitespace-normalised, over every certificate in the served chain |
| `reason` | string | |
| `referenceUrl` | string | |
| `status` | enum(active, retired) | |
| `version` | number | Recorded in finding evidence and on each certificate match |
| `addedBy`, `addedAt`, `retiredAt` | ref(users), date | |

Kind: document **New** (2.25). Written by API (super admins; versioned and audit-logged). Read by every signed-in user, `web-processor` (cached with a short TTL) and the re-match job, which runs over the certificate inventory on every list change. Open: who maintains the list, the exact matching rule, default severity and confidence (Untrusted-CA list).

---

## Integrations

### apiTokens

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | |
| `name` | string | |
| `tokenHash` | string | Shown once, stored hashed |
| `scopes` | array<string> | For example `findings:read`, `findings:write` |
| `createdBy`, `createdAt`, `expiresAt`, `lastUsedAt` | ref(users), date | |
| `revokedAt` | date | |

Kind: document **New** (4.4).

### webhooks

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | |
| `url` | string | HTTPS only |
| `secretHash` | string | HMAC secret, stored hashed |
| `events` | array<string> | `findings.events.*`, `changes.*` subjects. Backfilled findings fire no events. Restricted types are left out |
| `enabled` | boolean | |
| `lastDelivery` | object `{at, status, attempts}` | |

Kind: document **New** (4.4).

### integrations

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | |
| `kind` | enum(servicenow, jira, stix-taxii, syslog-cef, sentinel, splunk) | ITSM tickets, a STIX/TAXII feed or a SIEM export (4.4). API: `IntegrationTypeEnum` |
| `config` | object | Instance URL, project or assignment group, field mapping, TAXII collection or collector endpoint |
| `language` | enum(en, fr) | Language of ticket and event content, taken from the guidance entry |
| `restrictedApproved` | boolean | Whether the receiving system is approved for restricted types. When false, restricted findings are left out |
| `credentialRef` | string | Pointer to a secret store; no credentials in the database |
| `agreementRef` | string | Written arrangement (PGS 4.1.9) |
| `status` | enum(configured, active, failing, disabled) | |
| `lastSyncAt` | date | |

Kind: document **New** (4.4).

### identityProviders

| Field | Type | Notes |
| ----- | ---- | ----- |
| `name` | string | |
| `protocol` | enum(oidc, saml) | |
| `config` | object | Issuer, client ID, metadata URL |
| `secretRef` | string | |
| `enabled` | boolean | |

Kind: document **New** (4.7). Depends on the SSO open item.

---

## Reporting

### savedViews

Built-in presets ship with 0.8 as URL-encoded filter views (for example "Critical + KEV" and "DNS hygiene"). This collection holds the views users save and share, from 5.4.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `owner` | ref(users) | |
| `organization` | ref(organizations) | Null for GC views |
| `screen` | enum(exposures, assets, components, changes, departments…) | |
| `name` | i18n | |
| `filter` | object | Serialized filter input, including tag and category filters |
| `shared` | boolean | |
| `campaign` | boolean | Marks a scoping campaign (5.4) |

Kind: document **New** (5.4).

### dashboards

| Field | Type | Notes |
| ----- | ---- | ----- |
| `owner` | ref(users) | |
| `name` | i18n | |
| `widgets` | array<`{kind: enum(kpi, trend, ranking, heatmap, table), savedView, groupByTagCategory, position}`> | |
| `shared` | boolean | |

Kind: document **New** (5.4).

### reportSchedules

| Field | Type | Notes |
| ----- | ---- | ----- |
| `owner` | ref(users) | |
| `type` | enum(BRIEFING, RCP_EVIDENCE, ORG, PATCH_LIST) | |
| `scope` | object `{organization, gc: boolean, savedView}` | |
| `cadence` | enum(weekly, monthly, quarterly) | |
| `recipients` | array<string> | |
| `nextRunAt` | date | |

Kind: document **New** (5.4).

### reports

Generated report metadata.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `type` | enum(BRIEFING, RCP_EVIDENCE, ORG, PATCH_LIST) | |
| `scope`, `period` | object | |
| `requestedBy` | ref(users) | |
| `generatedAt` | date | |
| `files` | array<`{format: enum(pdf, csv), location, sizeBytes}`> | Storage location to be chosen |
| `expiresAt` | date | |

Kind: document **New** *(proposed name)* (5.3). Agents of Parliament are labelled in every report.

---

## Interim and retired

### additionalFindings

**Deprecated; removed in 1.1.** It is the interim findings store until `findings` replaces it.

Today it holds two shapes in one collection:

| Shape | Writer | Upsert key | Fields |
| ----- | ------ | ---------- | ------ |
| Takeover finding | `findings-processor` | `findingKey` | `domain`, `domainKey`, `source`, `findingType`, `subject`, `confidence`, `severity`, `reasonCode`, `firstSeen`, `lastSeen`, `evidence`, `attributes`, `occurrenceCount`, `raw`, `status` |
| EASM import | `import-easm-additional-findings` (suspended) | `{domain}` | `domain`, `timestamp`, `webComponents`, `locations`, `ports`, `headers` |

- **0.2:** the EASM import is retired (0.11), so `findings-processor` becomes the only writer. The EASM-shaped documents, which have no `findingKey`, are archived and deleted.
- **Until 1.1:** the collection stays the store behind the interim `AdditionalFindingsList` view on the domain page (#7815) and the `additional-findings` API module.
- **1.1:** takeover findings move into `findings` as `gc-compliance` findings referencing `dns5` or `dns6` (see [Backfill](#backfill-11)). The collection and the `additional-findings` API module are then removed.

### Legacy guidance tag collections

`dkimGuidanceTags`, `dmarcGuidanceTags`, `spfGuidanceTags`, `httpsGuidanceTags`, `sslGuidanceTags`, `aggregateGuidanceTags`: **Deprecated.**

- They predate `guidanceTags`. Only `dkimGuidanceTags` is still clearly read (`api/src/dns-scan/objects/dkim-selector-result.js`).
- Move that read to `guidanceTags`, then drop all six.
- Plan v2 doesn't include this cleanup; it fits with 0.8 or 1.1.
