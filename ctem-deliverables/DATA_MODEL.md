# Tracker CTEM: data model by collection

Every ArangoDB collection in the target model for **CTEM_PLAN_v2.md**, with its fields. Existing fields come from the current code; new fields come from plan v2. Item numbers (`1.1`, `2.3`…) are plan v2 work items.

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
- **Bilingual text** is `{ en: string, fr: string }`, shown as `i18n`.
- **Names marked *(proposed)*** aren't fixed by the plan; agree them in Phase 1.
- Every new collection is added to `database-migration/database.json`, `api/database.json` and `api/src/collection-names.js`, with replication factor 3 and 6 shards like the existing ones.

## Collections at a glance

| Group | Collection | Kind | Change | Work items |
| ----- | ---------- | ---- | ------ | ---------- |
| Identity and tenancy | [users](#users) | document | Changed | 0.8, 4.2 |
| | [organizations](#organizations) | document | Changed | 0.10 |
| | [affiliations](#affiliations) | edge | Changed | 1.3, 4.3 |
| | [favourites](#favourites) | edge | Changed | B6 |
| Domains and claims | [domains](#domains) | document | Changed | 0.4, 0.11, 1.2, 1.8, 1.9, 1.10 |
| | [claims](#claims) | edge | Changed | 1.2, 1.10, 2.1, 2.2 |
| Scan results | [dns](#dns) | document | Changed | 0.4, 2.6 |
| | [web](#web) | document | — | |
| | [webScan](#webscan) | document | — | |
| | [domainsDNS, domainsWeb, webToWebScans](#scan-edges) | edge | — | |
| | [selectors, domainsToSelectors](#selectors-and-domainstoselectors) | document, edge | — | |
| Derived assets | [domainAssets](#domainassets) | document | **New** | 1.1, 1.9, 2.3, 2.4, 2.7, 2.8, 2.10, 2.12 |
| | [domainsToAssets](#domainstoassets) | edge | **New** | 1.1 |
| | [assetLinks](#assetlinks) | edge | **New** | 2.3, 2.8 |
| Findings and workflow | [findings](#findings) | document | **New** | 1.1, 3.1, 3.2, 4.1–4.5 |
| | [findingComments](#findingcomments) | document | **New** | 4.2 |
| | [slaPolicies](#slapolicies) | document | **New** | 4.2 |
| | [cveCatalog](#cvecatalog) | document | **New** | 3.1 |
| | [advisories](#advisories) | document | **New** | 3.3 |
| | [advisoryFindings](#advisoryfindings) | edge | **New** | 3.3 |
| | [changeEvents](#changeevents) | document | **New** | 2.5 |
| | [changeSubscriptions](#changesubscriptions) | document | **New** | 2.5 |
| Compliance and rollups | [guidanceTags](#guidancetags) | document | Changed | 2.6, 4.6 |
| | [scanSummaryCriteria, chartSummaryCriteria](#criteria) | document | — | |
| | [chartSummaries](#chartsummaries) | document | Changed | 1.5, 1.8, 5.1 |
| | [organizationSummaries](#organizationsummaries) | document | Changed | 1.5, 1.8 |
| | [orgScorecards](#orgscorecards) | document | **New** | 1.5, 5.1, 5.2 |
| | [scanSummaries](#scansummaries) | document | — | |
| DMARC | [dmarcSummaries](#dmarcsummaries) | document | — | |
| | [ownership](#ownership) | edge | — | |
| | [domainsToDmarcSummaries](#domainstodmarcsummaries) | edge | — | |
| Tags | [tags](#tags) | document | Changed | 1.10 |
| | [tagRules](#tagrules) | document | **New** | 1.10 |
| Platform | [auditLogs](#auditlogs) | document | Changed | 1.3, 2.9, 5.3 |
| | [scanRuns](#scanruns) | document | **New** | 0.9, 2.1 |
| | [featureFlags](#featureflags) | document | **New** | 1.7 |
| | [banners](#banners) | document | **New** | 1.7, 3.3 |
| | [sourceAgreements](#sourceagreements) | document | **New** | 2.11 |
| | [scanPolicies](#scanpolicies) | document | **New** | 2.13, 2.14 |
| Integrations | [apiTokens](#apitokens) | document | **New** | 4.4 |
| | [webhooks](#webhooks) | document | **New** | 4.4 |
| | [integrations](#integrations) | document | **New** | 4.4 |
| | [identityProviders](#identityproviders) | document | **New** | 4.7 |
| Reporting | [savedViews](#savedviews) | document | **New** | 5.4 |
| | [dashboards](#dashboards) | document | **New** | 5.4 |
| | [reportSchedules](#reportschedules) | document | **New** | 5.4 |
| | [reports](#reports) | document | **New** | 5.3 |
| Retired | [additionalFindings](#additionalfindings) | document | **Removed** | 0.2, 0.11 |
| | [legacy guidance tag collections](#legacy-guidance-tag-collections) | document | Deprecated | — |

Search views stay: `domainSearch` (domains.domain), `organizationSearch` (orgDetails names and acronyms), `userSearch` and `auditLogSearch`. Add `componentSearch` *(proposed)* on `domainAssets.product` and `vendor` for patch-list search (1.9).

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
| `emailUpdateOptions` | object of booleans | Changed | Adds `changesDigest` (2.5) and finding alerts (4.2): new critical, assigned to you, SLA breach |
| `dismissedMessages` | array<`{messageId, dismissedAt}`> | — | Banner dismissal |
| `completedTours` | array | — | Onboarding |
| `preferences` | object `{colorMode: enum(system, light, dark), density: enum(comfortable, compact)}` | **New** | 0.8 |
| `gcViewer` | boolean | **New** | Only if 1.3 picks a user-level flag over a TBS affiliation (open item) |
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
| `orgDetails.{en,fr}.sector` | string | **Removed** | Deprecated; removed in 0.10. No replacement taxonomy |
| `orgDetails.{en,fr}.zone` | string | **Removed** | Deprecated; removed in 0.10 |
| `verified` | boolean | — | Verified orgs appear in public summaries and exec views |
| `externallyManaged` | boolean | — | |
| `externalId` | string | — | |
| `policies` | object `{psd: boolean, pgs: boolean}` | — | Policy scopes for summaries |
| `agentOfParliament` | boolean | **New** | Labelled and excludable from PSD 4.3.1 rollups (1.5) |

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
| `permission` | enum(pending, user, admin, owner, super_admin) | Changed | Adds `gc_viewer` if 1.3 uses a TBS affiliation instead of a user flag; must not count as org membership |
| `riskAuthority` | boolean | **New** | Holds delegated authority to accept residual risk in this org (DSM B.2.6.4). Set by the org owner, audit-logged (4.3) |
| `riskAuthoritySetBy` | ref(users) | **New** | |
| `riskAuthoritySetAt` | date | **New** | |

### favourites

A user's watched domains.

| | |
| - | - |
| Kind | edge `users → domains` |
| Written by | API (`domain`) |
| Read by | API |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| (none beyond `_from`/`_to`) | | Changed | Shown as the Overview "Watched domains" list (B6) |
| `notify` | boolean | **New** | Include this domain in the user's changes digest (2.5) |

---

## Domains and claims

### domains

The anchor of the model. Every derived asset, finding and scan hangs off a domain (v2 decision 1). There is no `domains` → `assets` migration.

| | |
| - | - |
| Kind | document |
| Written by | API (`domain`), `dns-processor`, `web-processor`, `domain-discovery`, `ct-monitor` (2.2), auto-tagging (1.10) |
| Read by | All |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `domain` | string | — | Lower-case FQDN; unique |
| `hash` | string | — | Salted hash |
| `lastRan` | date | — | Last scan |
| `status` | object | — | `{https, hsts, ssl, protocols, ciphers, curves, certificates, spf, dkim, dmarc, policy}`, each `enum(pass, fail, info)` |
| `status.policy` | enum(pass, fail, info) | Changed | Computed only from required guidance tags (3.4); always `info` today |
| `phase` | enum(assess, deploy, enforce, maintain) | — | DMARC phase, which is the email roadmap (1.8) |
| `webPhase` | enum(assess, deploy, enforce, harden) | **New** | Web roadmap step (1.8). `harden` = fully web-compliant |
| `negativeTags` | object `{dns: array<string>, web: array<string>}` | — | Guidance tag IDs. Each one is also a `gc-compliance` finding (1.1) |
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
| `highAvailability` | boolean | — | Super-admin only; feeds the uptime config |
| `cvdEnrollment` | object `{status, description, reference}` | — | HackerOne enrollment. Its GraphQL type moves from `additional-findings` to `domain` (0.11) |
| `reachability` | object | **New** | `{value: enum(public, internal, unknown), source: enum(system, operator), systemValue, reason, setBy, setAt}` (1.2). `systemValue` keeps updating when an operator overrides |
| `businessService` | string | **New** | Business service the domain supports (1.2) |
| `dataClassification` | enum(unclassified, protected-a, protected-b) | **New** | Of the service behind the domain, not of data in Tracker (1.2) |
| `compensatingControl` | object `{kind: enum(waf, cdn, other), description, declaredBy, declaredAt}` | **New** | Department-declared; lowers reachability weight in 3.2 |
| `registration` | object | **New** | Copied from the latest DNS scan: `{registrar, createdAt, expiresAt, statusCodes, nameservers, checkedAt}` (0.4) |
| `systemTags` | array<`{tag: ref(tags), rule: ref(tagRules), setAt}`> | **New** | Tags applied by rules (1.10). Operator tags live on `claims` |
| `riskScore` | number | **New** | Highest or aggregate risk of the domain's open findings (3.2) |
| `phpResult` | object | Deprecated | Replaced by `component` assets (1.9); remove once the inventory covers PHP |
| `ignoredCves` | array | **Removed** | EASM CVE ignores; archived to the audit log and deleted (0.11) |
| `cveDetected` | boolean | **Removed** | EASM-only (0.11) |

Indexes: `domain` (unique), `reachability.value`, `webPhase`, `phase`, `systemTags[*].tag`.

### claims

An organization's claim on a domain, and everything the department decides about it.

| | |
| - | - |
| Kind | edge `organizations → domains` |
| Written by | API (`domain`, `discovery`), `domain-discovery`, `ct-monitor`, `dns-processor` (monitor-only rule) |
| Read by | API, `summaries`, `detect-decay` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `assetState` | enum(approved, dependency, monitor-only, candidate, requires-investigation) | **Removed** | Split into the three fields below and migrated (1.2) |
| `confirmation` | enum(confirmed, candidate, requires-investigation, rejected) | **New** | New discovered names default to `candidate` |
| `scope` | enum(in-scope, monitor-only, out-of-scope) | **New** | Drives the shared scope policy (1.2) |
| `ownerType` | enum(self, third-party, vendor, shared) | **New** | |
| `reviewer` | ref(users) | **New** | Who set the current state |
| `reason` | string | **New** | |
| `stateChangedAt` | date | **New** | |
| `criticality` | number (1–4) | **New** | Tier 1 is most critical (1.2) |
| `owner` | object `{user: ref(users)}` or `{name, email}` | **New** | Technical owner |
| `vendor` | object `{name, contact, contractRef}` | **New** | For third-party and vendor domains; linked to CVD (4.5) |
| `tags` | array<`{tag: ref(tags), setBy: ref(users), setAt}`> | Changed | Operator tags, per org. Today an array of tag IDs; migrated to objects (1.10) |
| `firstSeen` | date | — | |
| `discovery` | object | **New** | `{source: enum(department, findomain, ct, easm, partner), origin: enum(department-declared, tbs-discovered, partner), firstSeen, evidence, confidence, reasons: array<string>, runId: ref(scanRuns)}` (2.1, 2.2). `easm` stays for history only |
| `registry` | object `{listed: boolean, checkedAt}` | **New** | Central Domain Registry Service reconciliation (2.1) |

Indexes: `_from` + `confirmation`, `_from` + `scope`, `tags[*].tag`.

Migration from `assetState` (1.2):

| assetState | confirmation | scope | ownerType |
| ---------- | ------------ | ----- | --------- |
| approved | confirmed | in-scope | self |
| dependency | confirmed | in-scope | third-party |
| monitor-only | confirmed | monitor-only | (unchanged) |
| candidate | candidate | (unchanged) | (unchanged) |
| requires-investigation | requires-investigation | (unchanged) | (unchanged) |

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
| `resolveIps` | array<string> | — | Source for `ip` assets (2.3) and reachability (1.2) |
| `cnameRecord` | string | — | |
| `mxRecords` | object | — | Includes the diff used for MX-change alerts |
| `nsRecords` | object | — | |
| `zoneDnssecEnabled` | boolean | Changed | Joined by full DNSSEC validation results (2.6) |
| `dmarc` | object | — | `status`, `record`, `phase`, `pPolicy`, `spPolicy`, `pct`, `rua`, plus `positiveTags`, `neutralTags`, `negativeTags` |
| `spf` | object | — | Status, record and tags as above |
| `dkim` | object | — | Selectors and tags as above |
| `registration` | object | **New** | RDAP result: `{registrar, createdAt, expiresAt, statusCodes, nameservers}` (0.4) |
| `caa`, `mtaSts`, `tlsRpt`, `bimi`, `dane` | object | **New** | DNS extras (2.6), each with tags carrying a `requirementLevel` |

Positive and neutral tags stay here as evidence. Only negative tags become findings (v2 decision 2).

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
| `isPrivateIp` | boolean | — | Feeds `domains.reachability` (1.2) |
| `results.tlsResult` | object | — | Protocols, ciphers, curves, certificate chain, CRLite revocation, PQC, plus positive/neutral/negative tags |
| `results.connectionResults` | object | — | HTTP chain, HSTS, redirects, security.txt, plus tags |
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

Everything Tracker learns about a domain that isn't the domain itself (v2 decision 1). One collection with a `type` field is recommended; per-type collections are the alternative (decide in 1.1).

| | |
| - | - |
| Kind | document **New** |
| Key | Deterministic `_key` from `type` and the natural key, so a shared asset (an IP or certificate used by many domains) is one document |
| Written by | `dns-processor` (ip), `web-processor` (certificate, component, cloud_endpoint), `port-scanner` (service), `lookalike-scanner`, repository discovery (2.12) |
| Read by | API (`domain-asset`, `software`), `finding-enrichment`, `summaries`, the graph job (5.5) |

Common fields:

| Field | Type | Notes |
| ----- | ---- | ----- |
| `type` | enum(ip, certificate, service, component, cloud_endpoint, lookalike_domain, repository) | |
| `naturalKey` | string | `ip`, certificate SHA-256, `ip:port`, CPE (or `product@version`), endpoint host, lookalike FQDN, repository URL |
| `firstSeen`, `lastSeen` | date | Across all linking domains |
| `sources` | array<string> | Detectors that have seen it |
| `riskScore` | number | Highest open finding on this asset (3.2) |

Fields by type:

| Type | Fields | Work item |
| ---- | ------ | --------- |
| `ip` | `ip`, `version` (4/6), `asn`, `asnOrg`, `provider`, `country`, `isPrivate` | 2.3 |
| `certificate` | `fingerprintSha256`, `subject`, `issuer`, `issuerOrg`, `serial`, `notBefore`, `notAfter`, `sans: array<string>`, `keyAlgorithm`, `keySize`, `signatureAlgorithm`, `distrustEvent` | 2.4 |
| `service` | `ip`, `port`, `protocol`, `banner`, `product`, `version`, `cpe`, `source: enum(port-scanner, commercial-dataset, partner)` | 2.8, 2.13 |
| `component` | `vendor`, `product`, `version` (null when hidden), `versionKnown: boolean`, `cpe`, `category: enum(web-server, language-runtime, framework, cms, library, app-server, other)`, `endOfLife: boolean`, `eolDate` | 1.9, 3.1 |
| `cloud_endpoint` | `provider`, `serviceKind` (blob, s3, gcs, app hosting…), `endpoint`, `publicAccess: enum(unknown, suspected)`. Contents are never listed or read | 2.10 |
| `lookalike_domain` | `fqdn`, `permutation` (hyphen, homoglyph, TLD swap…), `registered: boolean`, `registrar`, `registeredAt`, `hasMx: boolean`, `hasWeb: boolean`, `cccsReferral: {status, referredAt, reference}` | 2.7 |
| `repository` | `url`, `host` (GitHub…), `ownerAccount`, `classification: enum(sanctioned, employee, vendor, unrelated)`, `classifiedBy`, `classifiedAt` | 2.12 |

Indexes: `type` + `naturalKey` (unique); `type` + `product` + `version` (patch lists); `type` + `notAfter` (certificate expiry).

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
| `source` | string | Detector |
| `firstSeen`, `lastSeen` | date | Per domain |
| `current` | boolean | False once the next covering scan no longer sees it; history is kept |
| `ip`, `port` | string, number | For `runs_component` and `presents_certificate`: which endpoint |
| `evidence` | object | For example the header or banner a component was read from (1.9) |

Indexes: `_from` + `relation` + `current`; `_to` + `current`.

### assetLinks

Links between derived assets.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `relation` | enum(exposes_service, served_by) | ip → service, service → component |
| `firstSeen`, `lastSeen` | date | |

Kind: edge `domainAssets → domainAssets` **New** (2.3, 2.8). Written by `dns-processor` and `port-scanner`.

---

## Findings and workflow

### findings

One model for every issue on a domain or derived asset, in two categories (v2 decision 2).

| | |
| - | - |
| Kind | document **New** (replaces `additionalFindings`) |
| Key | `findingKey` = SHA-256 of domain key, source, type, subject and reason code (today's `findings-processor` scheme) |
| Written by | `findings-processor` (create, lastSeen, auto-resolve), `finding-enrichment` (enrichment, risk), API (status, assignee, acceptance, validation), expiry and SLA jobs |
| Read by | API, `summaries`, `webhook-dispatcher`, ITSM connectors, `cvd-enrollment` |

| Field | Type | Notes |
| ----- | ---- | ----- |
| `findingKey` | string | Unique |
| `category` | enum(gc-compliance, threat-exposure) | Reported separately in every rollup |
| `domain` | ref(domains) | Always set |
| `domainAsset` | ref(domainAssets) | When the finding is on a derived asset |
| `source` | enum(tracker, hackerone, cccs, ssc) | `cccs`/`ssc` only if an unclassified extract is agreed (2.11). No `easm` |
| `detector` | string | `dns-processor`, `web-processor`, `subdomain-takeover`, `lookalike-scanner`, `port-scanner`, `artifact-prober`… |
| `type` | string | `compliance`, `subdomain-takeover`, `cve`, `end-of-life`, `exposed-management-interface`, `exposed-artifact`, `cloud-storage-endpoint`, `lookalike`, `certificate-expiring`, `leaked-credential`, `exposed-secret`, `hackerone-report`, `advisory` |
| `subject` | string | What the finding is about (domain, `ip:port`, URL, CVE ID…) |
| `guidanceTag` | ref(guidanceTags) | `gc-compliance` only: the negative tag (for example `ssl6`, `https9`, `dmarc2`) |
| `control` | enum(https, hsts, ssl, protocols, ciphers, curves, certificates, spf, dkim, dmarc, dnssec, security-txt) | `gc-compliance` only |
| `requirementLevel` | enum(required, recommended, informational) | From the guidance tag (2.6) |
| `roadmap` | object `{track: enum(web, email), blocksStep}` | `gc-compliance` only: which roadmap step it blocks (1.8) |
| `severity` | enum(critical, high, medium, low, info) | |
| `confidence` | enum(suspected, probable, confirmed) | |
| `evidence` | object `{host, url, port, proof}` | Redacted proof only; never secrets or file contents |
| `status` | enum(open, in-progress, accepted, false-positive, resolved) | Lifecycle |
| `statusHistory` | array<`{status, by, at, reason}`> | |
| `assignee` | ref(users) | 4.2 |
| `dueDate` | date | From `slaPolicies` (4.2) |
| `slaClass` | enum(critical, high, medium, low) | |
| `riskScore` | number (0–100) | 3.2 |
| `riskFactors` | array<`{factor, value, weight, explanation}`> | Severity, exploitability, criticality, reachability; model version |
| `riskModelVersion` | string | |
| `enrichment` | object | `{cve, cvss, cwe, kev, kevDueDate, epss, epssPercentile, exploitAvailable, fixAvailable, endOfLife}` (3.1) |
| `acceptance` | object | `{status: enum(requested, approved, declined, expired), reason, compensatingControls, requestedBy, requestedAt, approvedBy, approverAuthority, approvedAt, expiresAt}`. `expiresAt` is at most 12 months out (4.3) |
| `validation` | object | `{source: enum(department, ssc, cccs, hackerone), result: enum(confirmed, not-reproducible, fixed), evidenceRef, testedAt, recordedBy}`. For Protected B reports, `evidenceRef` is a reference only (4.1) |
| `externalRefs` | object | `{hackerone: {reportId, state, url, receivedAt}, itsm: {system, ticketId, url, state}, cccsReferral: {reference, status}}` |
| `firstSeen`, `lastSeen`, `resolvedAt` | date | MTTR = `resolvedAt − firstSeen` (5.1) |
| `occurrenceCount` | number | |
| `lastCoveredRun` | ref(scanRuns) | Run that last covered this check; used by auto-resolve (1.1) |
| `sensitive` | boolean | True for leaked credentials and secrets: org admins only, every view audit-logged (2.9) |
| `raw` | object | Original event, as today |

Indexes: `findingKey` (unique); `domain` + `status`; `category` + `status` + `riskScore`; `assignee` + `status`; `dueDate` (SLA job); `acceptance.expiresAt` (expiry job); `enrichment.kev`.

### findingComments

| Field | Type | Notes |
| ----- | ---- | ----- |
| `finding` | ref(findings) | |
| `author` | ref(users) | |
| `body` | string | |
| `createdAt`, `editedAt` | date | |

Kind: document **New** (4.2). Written by API (`finding-comment`).

### slaPolicies

One per org.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | Unique |
| `targets` | object `{critical, high, medium, low}` | Durations, for example `48h`, `14d`, `30d`, `90d` |
| `gcBaseline` | object | Same shape: the GC-recommended baseline for comparison (VMG Table C.6 pending the open item) |
| `updatedBy`, `updatedAt` | ref(users), date | |

Kind: document **New** (4.2). Written by API (org admin); read by API, SLA job, `summaries`.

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

Kind: document **New** (3.1). Written by nightly mirrors; read by `finding-enrichment`.

### advisories

| Field | Type | Notes |
| ----- | ---- | ----- |
| `advisoryId` | string | For example `AL26-026`; `_key` |
| `title` | i18n | |
| `issued` | date | |
| `products` | array<`{vendor, product, versionRange, cpe}`> | Matched against `component` assets (1.9) |
| `link` | i18n | canada.ca / cyber.gc.ca URL |
| `active` | boolean | |
| `banner` | ref(banners) | Optional (1.7) |

Kind: document **New** (3.3). Written by advisory ingest; read by API.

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
| `type` | enum(new-domain, ip-change, port-change, certificate-rotated, component-change, regression, reachability-change, auto-resolved) | |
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

| | |
| - | - |
| Kind | document |
| Key | Tag ID (`https9`, `ssl6`, `dmarc2`…) |
| Written by | `services/guidance` (loads `guidance/tags_*.json`) |
| Read by | API, processors |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `en`, `fr` | object | — | `tagName`, `guidance`, `refLinksGuide: array<{description, ref_link}>`, `refLinksTechnical` |
| `polarity` | enum(positive, neutral, negative) | **New** | Made explicit; today implied by which list a processor puts it in |
| `control` | string | **New** | https, hsts, ssl, spf, dkim, dmarc… |
| `requirementLevel` | enum(required, recommended, informational) | **New** | 2.6. Only `required` counts toward the policy verdict (3.4) |
| `sourceClause` | i18n | **New** | DSD-G clause or CCCS publication, with link (2.6, 4.6) |
| `roadmapStep` | object `{track: enum(web, email), step}` | **New** | The step a negative tag blocks (1.8) |
| `findingType` | string | **New** | For CTEM guidance entries (takeover, lookalike, CVE…) (4.6) |

### Criteria

`scanSummaryCriteria` and `chartSummaryCriteria`: rules that `summaries` uses to count pass and fail. Loaded by `services/guidance`. Unchanged. With the tiers gone, the chart keys (`https`, `dmarc`, `web_connections`, `ssl`, `spf`, `dkim`, `web`, `mail`) remain the per-control breakdown (1.8).

### chartSummaries

GC-wide daily summary.

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `date` | date | — | |
| `scope` | enum(all, verified, psd, pgs) | — | |
| `https`, `dmarc`, `web_connections`, `ssl`, `spf`, `dkim` | object `{pass, fail, total}` | — | Per-control breakdown |
| `web`, `mail` | object `{pass, fail, total}` | Changed | Become the two headline measures: fully web-compliant and fully email-compliant (1.8) |
| `dmarc_phase` | object `{assess, deploy, enforce, maintain, total}` | — | Email roadmap mix |
| `web_phase` | object `{assess, deploy, enforce, harden, total}` | **New** | Web roadmap mix (1.8) |
| `reachability` | object `{public, internal, unknown}` | **New** | Domain counts (1.2) |

### organizationSummaries

Per org per day. Same counters as `chartSummaries`, plus:

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `organization` | ref(organizations) | — | |
| `date` | date | — | |
| `negative_tags` | object | — | Counts per guidance tag; feeds "most common blockers" (1.8) |
| `web_phase`, `reachability` | object | **New** | As above |
| `tags` | object | **New** | Counts per reportable tag (1.10) |

Read by API and `progress-report`.

### orgScorecards

Exec rollup, one row per org per day (or an extension of `organizationSummaries`, decided in 1.5).

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | |
| `date` | date | |
| `webCompliantPct`, `emailCompliantPct` | number | Headline measures (1.8) |
| `controls` | object | Pass % per control |
| `webPhaseMix`, `emailPhaseMix` | object | |
| `domainCounts` | object `{total, inScope, public, internal, byConfirmation}` | |
| `coverage` | object `{candidatesUnreviewedPct, ownerSetPct, criticalitySetPct, componentInventoryPct, registryReconciled}` | 1.5, 1.9 |
| `exposure` | object `{openBySeverity, kev, acceptedRisk, exposureScore}` | Threat exposure only (5.1) |
| `compliance` | object `{openBySeverity}` | `gc-compliance` findings, kept separate |
| `mttr` | object `{critical, high, medium, low}` | Days (5.1) |
| `slaCompliancePct` | number | Against the org's own policy (4.2) |
| `peerPercentile` | number | Within the size band (5.2) |
| `tags` | object | Counts per reportable tag (1.10) |
| `agentOfParliament` | boolean | So rollups can exclude it |

Kind: document **New**. Written by `summaries`; read by API (`scorecard`) and the report renderer.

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

One shared catalogue that every user can see (v2 decision 7).

| | |
| - | - |
| Kind | document |
| Key | `tagId` (slug) |
| Written by | API (`tags`: org admins create in non-system categories; super admins update and merge) |
| Read by | API, auto-tagging, `summaries` |

| Field | Type | Change | Notes |
| ----- | ---- | ------ | ----- |
| `tagId` | string | — | |
| `label` | i18n | — | |
| `description` | i18n | — | |
| `visible` | boolean | — | |
| `ownership` | enum(global, org, pending) | **Removed** | All tags are visible to all users |
| `organizations` | array<ref(organizations)> | **Removed** | Replaced by `createdByOrg` |
| `category` | enum(environment, service, hosting, technology, program, lifecycle, status) | **New** | Starting set; confirm in 1.10 |
| `systemOnly` | boolean | **New** | `technology` and `status` tags are applied by rules only |
| `reportable` | boolean | **New** | `summaries` keeps counts for reportable tags |
| `createdBy`, `createdByOrg`, `createdAt` | ref(users), ref(organizations), date | **New** | Provenance |
| `mergedInto` | ref(tags) | **New** | Set when a duplicate is merged |

Assignments aren't stored here: system tags are on `domains.systemTags`, operator tags on `claims.tags`. The `DomainTagLabel` enum values (archived, nxdomain, blocked, wildcard-sibling, wildcard-entry, scan-pending, cvd-enrolled, cvd-deny, powered-by-php, php-*) become system tags in the `status`, `program` and `technology` categories.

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
| `action` | enum(create, delete, add, update, remove, scan, export, …) | Changed | Adds `view-sensitive` (2.9), `generate-report` (5.3), `grant-role` (1.3), `approve-acceptance` (4.3), `token-issued` (4.4) |
| `reason` | string | — | |

Written by API, `dns-processor`, `domain-cleanup`. EASM writers are removed in 0.11.

### scanRuns

Per-run metrics for every scanner and job (0.9), including weekly per-org discovery (2.1).

| Field | Type | Notes |
| ----- | ---- | ----- |
| `component` | string | `dns-scanner`, `domain-discovery`… |
| `organization` | ref(organizations) | Discovery runs only |
| `startedAt`, `finishedAt` | date | |
| `status` | enum(running, ok, failed, partial) | |
| `itemsProcessed`, `failures`, `deadLettered` | number | |
| `queueDepth` | number | At start |
| `checksCovered` | array<string> | Used by auto-resolve (1.1) |
| `discovery` | object `{apexes, namesFound, newCandidates}` | Discovery runs only |

Kind: document **New**. TTL on `startedAt` *(proposed: 90 days)*.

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

### scanPolicies

One per org.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | Unique |
| `portScanning` | boolean | Opt-in for active checks (2.13) |
| `artifactProbing` | boolean | 2.14 |
| `ports` | array<number> | Within the GC-approved list |
| `notifyContacts` | array<string> | |
| `discovery` | object `{weekday, time, lastRunAt, nextRunAt, onDemandUsedAt}` | Weekly per-org discovery (2.1) |

Kind: document **New**.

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
| `events` | array<string> | `findings.events.*`, `changes.*` subjects |
| `enabled` | boolean | |
| `lastDelivery` | object `{at, status, attempts}` | |

Kind: document **New** (4.4).

### integrations

| Field | Type | Notes |
| ----- | ---- | ----- |
| `organization` | ref(organizations) | |
| `kind` | enum(servicenow, jira) | |
| `config` | object | Instance URL, project or assignment group, field mapping |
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

Kind: document **New** *(proposed name)* (5.3).

---

## Retired

### additionalFindings

**Removed (0.2, 0.11).** Today it holds two shapes in one collection:

| Shape | Writer | Upsert key | Fields |
| ----- | ------ | ---------- | ------ |
| Takeover finding | `findings-processor` | `findingKey` | `domain`, `domainKey`, `source`, `findingType`, `subject`, `confidence`, `severity`, `reasonCode`, `firstSeen`, `lastSeen`, `evidence`, `attributes`, `occurrenceCount`, `raw`, `status` |
| EASM import | `import-easm-additional-findings` (suspended) | `{domain}` | `domain`, `timestamp`, `webComponents`, `locations`, `ports`, `headers` |

Takeover findings move to `findings` (1.1). EASM documents are archived and deleted with the EASM integration (0.11).

### Legacy guidance tag collections

`dkimGuidanceTags`, `dmarcGuidanceTags`, `spfGuidanceTags`, `httpsGuidanceTags`, `sslGuidanceTags`, `aggregateGuidanceTags`: **Deprecated.**

- They predate `guidanceTags`. Only `dkimGuidanceTags` is still clearly read (`api/src/dns-scan/objects/dkim-selector-result.js`).
- Move that read to `guidanceTags`, then drop all six.
- Plan v2 doesn't include this cleanup; it fits with 0.8 or 1.1.
