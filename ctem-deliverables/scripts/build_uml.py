"""Build the Tracker CTEM system model (UML) page.

Every Mermaid block is kept as plain text here and HTML-escaped on output.
Run:  python3 -I build_uml.py <out.html>
"""
import html, sys, pathlib

OUT = pathlib.Path(sys.argv[1])
esc = html.escape

# ───────────────────────── Diagrams ─────────────────────────
D = {}

D["context"] = r"""
flowchart TB
  subgraph People["People"]
    OP["Department operator<br/>org user, admin, owner"]
    RA["Department risk authority<br/>riskAuthority flag"]
    EX["TBS executive<br/>gc_viewer"]
    SA["Tracker operator<br/>super_admin"]
    PUB["Public"]
  end
  T(("Tracker<br/>CTEM platform"))
  OP -->|"triage, assign, rescan"| T
  RA -->|"approve risk acceptance"| T
  EX -->|"read scorecards and packs"| T
  SA -->|"admin, flags, health"| T
  PUB -->|"verified summaries"| T
  subgraph Partners["Second and third parties"]
    CCCS["CCCS<br/>public advisories, DMARC<br/>Protected B data only as an agreed extract"]
    SSC["SSC<br/>ASM and vuln scans<br/>only if an unclassified extract is agreed"]
    H1["HackerOne"]
  end
  subgraph Public["Public data"]
    PDNS["Public DNS and RDAP"]
    PWEB["Public web endpoints"]
    CTL["Certificate Transparency logs"]
    NVD["NVD, CISA KEV, EPSS"]
  end
  subgraph DeptSys["Department systems"]
    ITSM["ServiceNow or Jira"]
    SIEM["SIEM and webhooks"]
  end
  NOTIFY["GC Notify"]
  REG["Central Domain Registry Service"]
  GH["GitHub ownership file"]
  COSMOS["Azure Cosmos DB<br/>DMARC aggregates"]
  T -->|"daily scans"| PDNS
  T -->|"HTTPS, TLS"| PWEB
  CTL -->|"new names"| T
  NVD -->|"nightly mirror"| T
  CCCS -->|"advisories; findings only if extract agreed"| T
  T -->|"lookalike referrals"| CCCS
  SSC -.->|"findings, only if extract agreed"| T
  T <-->|"scope, reports, status"| H1
  T -->|"TFA, alerts, digests"| NOTIFY
  T <-->|"tickets both ways"| ITSM
  T -->|"signed events"| SIEM
  T -->|"reconcile inventory"| REG
  GH -->|"domain ownership"| T
  COSMOS -->|"DMARC summaries"| T
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  class RA,EX,SSC,CTL,NVD,ITSM,SIEM,REG future
"""

D["comp_today_runtime"] = r"""
flowchart TB
  B["Browser<br/>React, Chakra, Apollo"] -->|"HTTPS"| IG["Istio publicgateway"]
  IG -->|"/"| FE["frontend<br/>Express static server"]
  IG -->|"/graphql"| API["api<br/>Express 5 + Apollo Server"]
  API <-->|"AQL"| DB[("ArangoDB")]
  API -->|"TFA codes, invites"| GN["GC Notify"]
  API -->|"scans.requests_priority"| DS
  API -->|"scans.discovery"| DISC
  API -->|"scans.add_domain_to_easm"| ADE
  DD["domain-dispatcher<br/>cron 20:00"] -->|"scans.requests"| DS["dns-scanner x3"]
  DS -->|"scans.dns_scanner_results"| DP["dns-processor"]
  DS -->|"scans.subdomain_takeover_requests"| ST["subdomain-takeover"]
  DP -->|"scans.dns_processor_results<br/>one per public IP"| WS["web-scanner x10"]
  WS -->|"scans.web_scanner_results"| WP["web-processor"]
  ST -->|"scans.findings.subdomain-takeover"| FP["findings-processor"]
  DISC["domain-discovery<br/>Findomain"] -->|"scans.requests"| DS
  ADE["add-domain-to-easm"] -->|"discovery group"| EASM["Defender EASM"]
  DD -->|"reads domains"| DB
  DS -->|"reads selectors"| DB
  DP -->|"writes dns, web, webScan, edges, domains"| DB
  DP -->|"MX change alerts"| GN
  WP -->|"writes webScan, domains"| DB
  FP -->|"upserts additionalFindings"| DB
  DISC -->|"inserts domains, claims"| DB
"""

D["comp_today_jobs"] = r"""
flowchart LR
  subgraph Daily["Scheduled jobs, America/Toronto"]
    SUM["summaries 08:00"]
    DEC["detect-decay 09:00"]
    OFP["org-footprint 09:00"]
    PRG["progress-report 09:00 day 1"]
    DMR["dmarc-report 19:40"]
    UPS["update-selectors 19:50"]
    CLN["domain-cleanup 19:30<br/>SUSPENDED"]
    CVD["cvd-enrollment 03:00"]
    LBL["label-known-easm-assets 05:00"]
    AEA["add-easm-assets-to-tracker 07:00 Tue"]
    IEF["import-easm-additional-findings 22:00<br/>SUSPENDED"]
  end
  DB[("ArangoDB")]
  SUM -->|"writes chartSummaries, organizationSummaries"| DB
  DEC -->|"reads statuses"| DB
  DEC -->|"decay email"| GN["GC Notify"]
  OFP -->|"reads auditLogs"| DB
  OFP -->|"footprint email"| GN
  PRG -->|"reads organizationSummaries"| DB
  PRG -->|"monthly email"| GN
  DMR -->|"reads aggregates"| COS["Azure Cosmos DB"]
  DMR -->|"reads ownership file"| GH["GitHub"]
  DMR -->|"writes dmarcSummaries, ownership"| DB
  UPS -->|"reads DKIM selectors"| COS
  UPS -->|"writes selectors, domainsToSelectors"| DB
  CLN -->|"removes NXDOMAIN, unclaimed"| DB
  CVD -->|"reads cvdEnrollment"| DB
  CVD -->|"pushes scope"| H1["HackerOne API"]
  LBL -->|"labels assets"| KQ["Kusto / EASM"]
  AEA -->|"reads labelled assets"| KQ
  AEA -->|"inserts domains, claims, auditLogs"| DB
  AEA -->|"scans.requests"| NATS{{"NATS SCANS"}}
  IEF -->|"reads CVEs, ports"| KQ
  IEF -->|"upserts additionalFindings by domain"| DB
  classDef suspended stroke-dasharray:3 3,opacity:0.65
  class CLN,IEF suspended
"""

D["comp_target"] = r"""
flowchart TB
  subgraph Disc["Discovery"]
    DCJ["weekly discovery CronJob 2.1<br/>Sun 02:00, one message per org"]
    DI["domain-discovery 2.1<br/>Findomain per apex, liveness"]
    CTM["ct-monitor 2.2"]
  end
  DCJ -->|"scans.discovery per org"| DI
  API["api"] -->|"requestDiscovery(orgId), once a week"| DI
  DI -->|"claim confirmation=candidate"| DOM[("domains + claims<br/>the anchor")]
  CTM -->|"candidate with reasons"| DOM
  subgraph Detect["Detectors and feeds"]
    TS["dns and web processors<br/>gc-compliance findings 1.1"]
    TKO["subdomain-takeover"]
    LKS["lookalike-scanner 2.7"]
    PSC["port-scanner 2.13"]
    APR["artifact-prober 2.14"]
    CLD["cloud and mgmt detection 2.10"]
    ING["CCCS, SSC connectors 2.11<br/>only if extract agreed"]
    H1P["HackerOne report pull 4.5"]
    ADV["advisory ingest 3.3"]
    LCF["leaked-credential feed 2.9"]
  end
  UCL[("untrustedCas<br/>super-admin list 2.25")]
  RMJ["cert re-match job 2.25<br/>on list change"]
  UCL -->|"read by web-processor, cached, short TTL"| TS
  API -->|"super admin: create, update, retire"| UCL
  UCL -->|"list version changed"| RMJ
  RMJ -->|"reads stored certificates"| DA
  RMJ -->|"scans.findings.untrusted-certificate, coverage"| FP
  RMJ -.->|"optional changes.cert_trust_change"| BUS
  WPF["web-processor fingerprints 1.9"] -->|"component, runs_component"| DA[("domainAssets<br/>domainsToAssets, assetLinks")]
  TS -->|"ip, certificate (with untrustedCa match 2.25), cloud_endpoint"| DA
  PSC -->|"service"| DA
  LKS -->|"lookalike_domain"| DA
  DA -->|"linked from"| DOM
  AT["auto-tagger 1.10<br/>tagRules"] -->|"system tag assignments"| DOM
  Detect -->|"scans.findings.*"| FP["findings-processor<br/>dedupe, auto-resolve 1.1"]
  FP -->|"new or changed finding"| EN["finding-enrichment 3.1<br/>KEV, EPSS, NVD, risk score 3.2"]
  EN -->|"writes"| FND[("findings<br/>gc-compliance | threat-exposure")]
  MIR["nightly mirrors<br/>NVD, KEV, EPSS, EOL"] -->|"writes"| CAT[("cveCatalog")]
  CAT -->|"reads"| EN
  CAT -->|"CPE match over components 2.8"| FP
  FP -->|"findings.events.*"| BUS{{"NATS event stream"}}
  API -->|"lifecycle mutations publish findings.events.*"| BUS
  PROC["processors and detect-decay 2.5"] -->|"changes.*"| BUS
  BUS --> WHD["webhook-dispatcher 4.4<br/>HMAC, retries"]
  BUS --> ITC["ServiceNow and Jira connectors 4.4"]
  BUS --> NTF["Notify alerts and digests 2.5, 4.2"]
  BUS --> H1S["HackerOne status push 4.5"]
  BUS --> CHG[("changeEvents")]
  SLA["SLA job 4.2"] -->|"findings.events.sla_breach"| BUS
  EXP["acceptance expiry job 4.3"] -->|"reopens expired"| FND
  SUM["summaries 1.5, 1.8, 5.1"] -->|"reads"| FND
  SUM -->|"reads webPhase, phase, reachability, tags"| DOM
  SUM -->|"writes"| SC[("orgScorecards<br/>chartSummaries")]
  API -->|"reads rollups only for exec"| SC
  API -->|"patchList, components 1.9"| DA
  RPT["report renderer 5.3"] -->|"reads"| SC
  ITC <-->|"tickets"| ITSM["Department ITSM"]
  WHD -->|"POST"| SIEM["Department SIEM"]
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  classDef optional stroke-dasharray:3 3,opacity:0.65
  class DCJ,CTM,LKS,PSC,APR,CLD,H1P,ADV,LCF,UCL,RMJ,EN,MIR,CAT,BUS,WHD,ITC,NTF,H1S,CHG,SLA,EXP,RPT,SC,FND,DA,WPF,AT future
  class ING optional
"""

D["dm_identity"] = r"""
classDiagram
  direction LR
  class users {
    <<document>>
    +String userName
    +String displayName
    +String password
    +Boolean emailValidated
    +Boolean phoneValidated
    +Boolean insideUser
    +String tfaSendMethod
    +Object refreshInfo
    +Object emailUpdateOptions
    +Int failedLoginAttempts
    +Date lastLogin
  }
  class organizations {
    <<document>>
    +Boolean verified
    +Boolean externallyManaged
    +String externalId
    +Object orgDetails
  }
  class affiliations {
    <<edge>>
    +String permission
  }
  class favourites {
    <<edge>>
  }
  class domains {
    <<document>>
  }
  class tags {
    <<document>>
    +String tagId
    +Object label
    +Object description
    +Boolean visible
    +String ownership
    +List organizations
  }
  class auditLogs {
    <<document>>
    +Date timestamp
    +Object initiatedBy
    +Object target
    +String action
    +String reason
  }
  organizations "1" --> "*" affiliations : _from
  affiliations "*" --> "1" users : _to
  users "1" --> "*" favourites : _from
  favourites "*" --> "1" domains : _to
  tags "*" ..> "*" organizations : scoped to
  auditLogs ..> users : initiatedBy
"""

D["dm_scans"] = r"""
classDiagram
  direction LR
  class organizations {
    <<document>>
  }
  class claims {
    <<edge>>
    +List tags
    +String assetState
    +Date firstSeen
  }
  class domains {
    <<document>>
    +String domain
    +String hash
    +Date lastRan
    +Object status
    +Boolean archived
    +Boolean blocked
    +String phase
    +Object negativeTags
    +Object cvdEnrollment
    +List ignoredCves
    +Boolean cveDetected
    +Boolean webScanPending
    +Boolean highAvailability
    +Boolean sendsEmail
    +Object phpResult
  }
  class domainsDNS {
    <<edge>>
    +Date timestamp
  }
  class dns {
    <<document>>
    +Date timestamp
    +String rcode
    +List resolveIps
    +List resolveChain
    +Object mxRecords
    +Object nsRecords
    +Boolean zoneDnssecEnabled
    +Object dmarc
    +Object spf
    +Object dkim
  }
  class domainsWeb {
    <<edge>>
    +Date timestamp
  }
  class web {
    <<document>>
    +Date timestamp
    +String domain
  }
  class webToWebScans {
    <<edge>>
  }
  class webScan {
    <<document>>
    +String status
    +String ipAddress
    +Boolean isPrivateIp
    +Object results
  }
  class domainsToSelectors {
    <<edge>>
    +Date firstSeen
    +Date lastSeen
  }
  class selectors {
    <<document>>
    +String selector
  }
  class additionalFindings {
    <<document>>
    +String findingKey
    +String domain
    +String source
    +String findingType
    +String confidence
    +String severity
    +Date firstSeen
    +Date lastSeen
    +Int occurrenceCount
    +String status
    +List webComponents
  }
  organizations "1" --> "*" claims : _from
  claims "*" --> "1" domains : _to
  domains "1" --> "*" domainsDNS
  domainsDNS --> dns
  domains "1" --> "*" domainsWeb
  domainsWeb --> web
  web "1" --> "*" webToWebScans
  webToWebScans --> webScan : one per IP
  domains "1" --> "*" domainsToSelectors
  domainsToSelectors --> selectors
  additionalFindings "*" ..> "1" domains : domain id
"""

D["dm_rollups"] = r"""
classDiagram
  direction LR
  class domains {
    <<document>>
  }
  class organizations {
    <<document>>
  }
  class ownership {
    <<edge>>
  }
  class domainsToDmarcSummaries {
    <<edge>>
    +Date startDate
  }
  class dmarcSummaries {
    <<document>>
    +Object categoryTotals
    +Object categoryPercentages
    +Int totalMessages
    +Object detailTables
  }
  class chartSummaries {
    <<document>>
    +Date date
    +String scope
    +Object categoryCounts
    +Object dmarc_phase
  }
  class organizationSummaries {
    <<document>>
    +String organization
    +Date date
    +Object https
    +Object dmarc
    +Object web_connections
    +Object dmarc_phase
    +Object negative_tags
  }
  class guidanceTags {
    <<document>>
    +String _key
    +Object en
    +Object fr
  }
  class scanSummaryCriteria {
    <<document>>
  }
  class chartSummaryCriteria {
    <<document>>
  }
  organizations "1" --> "*" ownership : _from
  ownership --> domains : _to
  domains "1" --> "*" domainsToDmarcSummaries
  domainsToDmarcSummaries --> dmarcSummaries
  organizationSummaries "*" ..> "1" organizations
  chartSummaryCriteria ..> chartSummaries : rules for
  scanSummaryCriteria ..> organizationSummaries : rules for
"""

D["dm_target_core"] = r"""
classDiagram
  direction TB
  class organizations {
    <<document>>
  }
  class claims {
    <<edge>>
    +Confirmation confirmation
    +Scope scope
    +OwnerType ownerType
    +Int criticality
    +Object owner
    +Vendor vendor
    +Discovery discovery
    +Object registry
    +String reviewer
    +String reason
    +Date stateChangedAt
    +List~TagAssignment~ tags
  }
  class domains {
    <<document · anchor>>
    +String domain
    +Object status
    +String phase
    +WebPhase webPhase
    +Reachability reachability
    +String businessService
    +String dataClassification
    +String compensatingControl
    +Object registration
    +List~TagAssignment~ systemTags
    +Float riskScore
  }
  class Reachability {
    <<embedded>>
    +String value public|internal|unknown
    +String source system|operator
    +String reason
    +String setBy
    +Date setAt
  }
  class domainsToAssets {
    <<edge>>
    +Relation relation
    +String source
    +Object evidence
    +Date firstSeen
    +Date lastSeen
  }
  class domainAssets {
    <<document>>
    +String _key natural key
    +DomainAssetType type
    +Date firstSeen
    +Date lastSeen
  }
  class assetLinks {
    <<edge>>
    +String relation
  }
  class IpAsset {
    +String ip
    +String asn
    +String provider
  }
  class CertificateAsset {
    +String fingerprint
    +String issuer
    +Date notAfter
    +List sans
    +UntrustedCaMatch untrustedCa
  }
  class UntrustedCaMatch {
    <<embedded>>
    +String caId
    +String matchedField
    +String matchedValue
    +String chainPosition
    +Int listVersion
  }
  class untrustedCas {
    <<document>>
    +String caId
    +Object name
    +List evidence
    +String reason
    +String referenceUrl
    +String status
    +Int version
    +String addedBy
    +Date addedAt
    +Date retiredAt
  }
  class UntrustedCaRule {
    <<embedded>>
    +String field
    +String attribute
    +String value
  }
  class UntrustedCertificateEvidence {
    <<embedded>>
    +String fingerprint
    +String chainPosition
    +String matchedField
    +String matchedValue
    +String caId
    +Int listVersion
  }
  class ServiceAsset {
    +String ipPort
    +String banner
    +String cpe
  }
  class ComponentAsset {
    +String product
    +String vendor
    +String version
    +String cpe
  }
  class CloudEndpointAsset {
    +String provider
    +String endpoint
  }
  class LookalikeDomainAsset {
    +String permutation
    +Object cccsReferral
  }
  class RepositoryAsset {
    +String url
    +String classification
  }
  class DomainAssetType {
    <<enumeration>>
    ip
    certificate
    service
    component
    cloud_endpoint
    lookalike_domain
    repository
  }
  class Relation {
    <<enumeration>>
    resolves_to
    presents_certificate
    runs_component
    cname_to
    impersonated_by
    referenced_by
  }
  class Finding {
    <<document>>
    +String findingKey
    +String domain
    +String domainAsset
    +Category category
    +String source
    +String type
    +String detector
    +Severity severity
    +Confidence confidence
    +Float riskScore
    +List riskFactors
    +Status status
    +String assignee
    +Date dueDate
    +String slaClass
    +Date firstSeen
    +Date lastSeen
    +Date resolvedAt
    +Int occurrenceCount
  }
  class Compliance {
    <<embedded, gc-compliance only>>
    +String guidanceTag
    +String control
    +String requirementLevel
    +String blocksStep
  }
  class Category {
    <<enumeration>>
    gc-compliance
    threat-exposure
  }
  class Evidence {
    <<embedded>>
    +String host
    +String url
    +Int port
    +String proof
  }
  class Enrichment {
    <<embedded>>
    +Boolean kev
    +Float epss
    +Boolean fixAvailable
  }
  class Acceptance {
    <<embedded>>
    +String reason
    +String approver
    +String approverAuthority
    +Date expiry
  }
  class Validation {
    <<embedded>>
    +String source
    +String result
    +String evidence
    +Date at
  }
  class ExternalRefs {
    <<embedded>>
    +Object hackerone
    +Object itsm
    +Object cccsReferral
  }
  organizations "1" --> "*" claims : _from
  claims "*" --> "1" domains : _to
  domains *-- Reachability
  domains "1" --> "*" domainsToAssets : _from
  domainsToAssets "*" --> "1" domainAssets : _to
  domainsToAssets ..> Relation
  domainAssets "1" --> "*" assetLinks : _from
  assetLinks "*" --> "1" domainAssets : _to
  domainAssets ..> DomainAssetType
  domainAssets <|-- IpAsset
  domainAssets <|-- CertificateAsset
  CertificateAsset *-- UntrustedCaMatch
  UntrustedCaMatch ..> untrustedCas : caId
  untrustedCas *-- UntrustedCaRule : evidence
  domainAssets <|-- ServiceAsset
  domainAssets <|-- ComponentAsset
  domainAssets <|-- CloudEndpointAsset
  domainAssets <|-- LookalikeDomainAsset
  domainAssets <|-- RepositoryAsset
  Finding "*" --> "1" domains : domain
  Finding "*" ..> "0..1" domainAssets : domainAsset
  Finding ..> Category
  Finding *-- Compliance
  Finding *-- Evidence
  Evidence ..> UntrustedCertificateEvidence : type untrusted-certificate
  UntrustedCertificateEvidence ..> untrustedCas : caId
  Finding *-- Enrichment
  Finding *-- Acceptance
  Finding *-- Validation
  Finding *-- ExternalRefs
"""

D["dm_target_workflow"] = r"""
classDiagram
  direction LR
  class Finding {
    <<document>>
  }
  class organizations {
    <<document>>
  }
  class users {
    <<document>>
    +Object preferences
  }
  class affiliations {
    <<edge>>
    +String permission
    +Boolean riskAuthority
  }
  class findingComments {
    <<document>>
    +String finding
    +String author
    +String body
    +Date createdAt
  }
  class slaPolicies {
    <<document>>
    +String organization
    +Object targetsBySeverity
    +Object gcBaseline
  }
  class tags {
    <<document>>
    +String tagId
    +Object label
    +TagCategory category
    +Boolean reportable
    +String createdBy
    +String createdByOrg
  }
  class TagAssignment {
    <<embedded>>
    +String tag
    +String source system|operator
    +String rule
    +String setBy
    +Date setAt
  }
  class tagRules {
    <<document>>
    +String condition
    +String tag
    +Int version
  }
  class TagCategory {
    <<enumeration>>
    environment
    service
    hosting
    technology
    program
    lifecycle
    status
  }
  class advisories {
    <<document>>
    +String advisoryId
    +Object title
    +Date issued
    +List products
    +Object versionRanges
    +String link
  }
  class advisoryFindings {
    <<edge>>
  }
  class cveCatalog {
    <<document>>
    +String cve
    +Float cvss
    +String cwe
    +Boolean kev
    +Float epss
    +Boolean fixAvailable
  }
  class changeEvents {
    <<document>>
    +String asset
    +String type
    +Object before
    +Object after
    +Date at
  }
  class savedViews {
    <<document>>
    +String owner
    +String scope
    +Object filter
    +Boolean shared
    +Boolean campaign
  }
  class dashboards {
    <<document>>
  }
  class reportSchedules {
    <<document>>
  }
  organizations "1" --> "*" affiliations : _from
  affiliations "*" --> "1" users : _to
  TagAssignment ..> tags : on domains.systemTags and claims.tags
  tagRules ..> tags : applies
  tags ..> TagCategory
  organizations "1" --> "1" slaPolicies
  Finding "1" --> "*" findingComments
  advisories "1" --> "*" advisoryFindings : _from
  advisoryFindings --> Finding : _to
  Finding ..> cveCatalog : enriched from
  users "1" --> "*" savedViews
  users "1" --> "*" dashboards
  savedViews "1" --> "*" reportSchedules
"""

D["dm_target_platform"] = r"""
classDiagram
  direction LR
  class organizations {
    <<document>>
  }
  class apiTokens {
    <<document>>
    +String organization
    +String tokenHash
    +List scopes
    +Date expiresAt
  }
  class webhooks {
    <<document>>
    +String organization
    +String url
    +String secretHash
    +List eventFilter
  }
  class integrations {
    <<document>>
    +String organization
    +String kind
    +Object config
    +String credentialRef
    +String agreementRef
  }
  class scanPolicies {
    <<document>>
    +String organization
    +Boolean activeChecksOptIn
    +List ports
  }
  class sourceAgreements {
    <<document>>
    +String partner
    +String agreementRef
    +String classification
    +String dataScope
    +Date reviewDate
  }
  class scanRuns {
    <<document>>
    +String component
    +String organization
    +Object counts
    +Date startedAt
    +Int failures
    +Int queueDepth
  }
  class featureFlags {
    <<document>>
    +String key
    +Object audience
  }
  class banners {
    <<document>>
    +Object text
    +String severity
    +Object audience
    +Date start
    +Date end
    +String advisory
  }
  class orgScorecards {
    <<document>>
    +String organization
    +Date date
    +Float fullWebCompliance
    +Float fullEmailCompliance
    +Object webPhaseMix
    +Object dmarcPhaseMix
    +Object byReachability
    +Object byTag
    +Object controlPassRates
    +Object coverage
    +Object exposureByCategory
    +Object mttr
    +Float slaCompliance
  }
  organizations "1" --> "*" apiTokens
  organizations "1" --> "*" webhooks
  organizations "1" --> "*" integrations
  organizations "1" --> "1" scanPolicies
  organizations "1" --> "*" orgScorecards : daily
"""

D["migration"] = r"""
flowchart LR
  DOM["domains"] -->|"1.1 stays the anchor, no move"| DOMA["domains + reachability 1.2<br/>+ webPhase 1.8 + systemTags 1.10"]
  NT["domains.negativeTags"] -->|"1.1 backfill"| GCF["findings category=gc-compliance"]
  AS["claims.assetState<br/>5 values"] -->|"1.2 split"| AS3["claims.confirmation<br/>+ scope + ownerType"]
  AF["additionalFindings<br/>2 shapes"] -->|"0.2 archive EASM shape, 1.1 move"| FN["findings category=threat-exposure"]
  IC["domains.ignoredCves, cveDetected"] -->|"0.11 archive"| AUD["auditLogs, then removed"]
  SEC["orgDetails sector and zone"] -->|"0.10"| GONE["removed, grouping uses tags"]
  TG["tags ownership global, org, pending"] -->|"1.10 merge after review"| TGS["shared tags with category"]
  LBL["DomainTagLabel enum<br/>nxdomain, powered-by-php"] -->|"1.10"| STG["system tags"]
  TIER["TieredSummaries, Tier 1 to 3"] -->|"1.8"| RM["web roadmap webPhase<br/>+ DMARC phases"]
  EASM["EASM jobs, subject, credentials"] -->|"0.11 after 2.1 runs side by side"| DEL["deleted"]
  ABT["ABTestWrapper insideUser"] -->|"1.7"| FF["featureFlags"]
  BAN["banners hardcoded in App.js"] -->|"1.7"| BN["banners"]
  HE["hasEntrustCertificate flag"] -->|"2.4"| CERT["domainAssets type=certificate<br/>+ certificate findings"]
  PHP["php_detection.py, AL26-026 hardcoded"] -->|"1.9"| CMP["domainAssets type=component<br/>+ runs_component"]
  PHP -->|"3.3"| ADV["advisories"]
  KQ["CPE matching in kusto_client.py"] -->|"2.8"| MAT["shared CPE to CVE matcher"]
  FAV["favourites"] -->|"B6"| WAT["watch list"]
  REG["dns.registration 0.4"] -->|"copied"| REGA["registration on the domain"]
"""

D["seq_daily"] = r"""
sequenceDiagram
  autonumber
  participant CR as CronJob 20:00
  participant DD as domain-dispatcher
  participant N as NATS SCANS
  participant DS as dns-scanner
  participant DP as dns-processor
  participant WS as web-scanner
  participant WP as web-processor
  participant ST as subdomain-takeover
  participant FP as findings-processor
  participant DB as ArangoDB
  CR->>DD: start
  DD->>DB: read non-archived domains, NOERROR first
  loop every domain
    DD->>N: scans.requests with domain, domain_key, hash
  end
  N->>DS: pull, durable dns_scanner
  DS->>DB: read DKIM selectors
  DS->>DS: DMARC, SPF, DKIM, MX, NS, CNAME, registrar
  DS->>N: scans.dns_scanner_results
  opt takeover evidence found
    DS->>N: scans.subdomain_takeover_requests
    N->>ST: pull
    ST->>N: scans.findings.subdomain-takeover
    N->>FP: pull
    FP->>DB: upsert additionalFindings by findingKey, status stays active
  end
  N->>DP: pull
  DP->>DB: insert dns, web, webScan pending, and edges
  DP->>DB: update domains.status and negativeTags.dns
  DP->>N: scans.dns_processor_results, one per public IP
  N->>WS: pull
  WS->>WS: TLS, PQC, CRLite, HTTP chain, security.txt
  WS->>N: scans.web_scanner_results
  N->>WP: pull
  WP->>DB: webScan complete, domains.status, negativeTags.web
"""

D["seq_auth"] = r"""
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend Apollo client
  participant API as API
  participant DB as ArangoDB
  participant GN as GC Notify
  U->>FE: email and password
  FE->>API: mutation signIn
  API->>DB: load user, check bcrypt and lockout counters
  alt TFA enabled
    API->>DB: store tfaCode and refreshInfo
    API->>GN: send 6-digit code by email or SMS
    API-->>FE: authenticateToken, JWT signed with SIGN_IN_KEY
    U->>FE: enter code
    FE->>API: mutation authenticate
    API->>DB: compare code, reset counters
  end
  API-->>FE: auth JWT plus httpOnly refresh_token cookie
  FE->>API: queries with Authorization header
  API->>API: verifyToken gives userKey, each resolver checks access-control
  opt token expired
    FE->>API: refreshTokens, cookie sent same-origin
    API->>DB: check refreshInfo, rotate uuid
    API-->>FE: new auth JWT, request retried
  end
  Note over FE,API: Target 0.8 and 1.3, findMe returns roles per org and gc read. The UI calls can() to choose views. The API still checks every resolver.
"""

D["seq_rescan"] = r"""
sequenceDiagram
  autonumber
  actor OP as Operator
  participant FE as Operator UI
  participant API as API
  participant DB as ArangoDB
  participant N as NATS SCANS
  participant PIPE as dns and web pipeline
  OP->>FE: Rescan, from asset header or bulk bar
  FE->>API: requestScan with scanType WEB and DNS
  API->>DB: check 30-minute pending guard and per-user, per-org rate limits
  alt over the limit
    API-->>FE: error with time to retry
  else allowed
    API->>DB: set webScanPending, write auditLogs
    API->>N: scans.requests_priority with scanType
    API-->>FE: accepted
    N->>PIPE: priority consumers
    PIPE->>DB: new dns and webScan results
    loop until complete
      FE->>API: scan status, polling or subscription
      API-->>FE: pending or complete
    end
  end
"""

D["seq_finding"] = r"""
sequenceDiagram
  autonumber
  participant DET as Any detector or connector
  participant N as NATS SCANS
  participant FP as findings-processor
  participant EN as finding-enrichment
  participant DB as ArangoDB
  participant EV as findings.events stream
  Note over DET,N: dns-processor and web-processor publish each negative guidance tag as a gc-compliance finding
  DET->>N: scans.findings event, plus the checks the run covered
  N->>FP: pull, explicit ack, max 10 deliveries
  FP->>DB: look up finding by findingKey
  alt new finding
    FP->>EN: enrich
    EN->>DB: read cveCatalog, domain criticality and reachability
    EN->>DB: insert finding with enrichment, riskScore, riskFactors
    FP->>EV: findings.events.created
  else seen before
    FP->>DB: update lastSeen, occurrenceCount plus 1
    opt finding was resolved
      FP->>DB: status open again
      FP->>EV: findings.events.reopened
    end
  end
  Note over FP,DB: When a run ends, findings it covered but did not reproduce are closed
  FP->>DB: status resolved, resolvedAt now
  FP->>EV: findings.events.resolved
  Note over EN,DB: Nightly NVD, KEV and EPSS mirrors re-enrich open findings. A criticality or reachability change re-scores the domain's findings.
"""

D["seq_discovery"] = r"""
sequenceDiagram
  autonumber
  participant CJ as Weekly CronJob, Sun 02:00
  participant N as NATS SCANS
  participant DI as domain-discovery
  participant CT as ct-monitor
  participant DB as ArangoDB
  participant RJ as Registry reconciliation
  actor OA as Org admin
  participant API as API
  CJ->>N: scans.discovery, one message per verified org with all its apexes
  OA->>API: requestDiscovery(orgId), at most once a week on top of the schedule
  API->>N: scans.discovery for that org
  N->>DI: pull
  DI->>DI: Findomain per apex, liveness check
  DI->>DB: dedupe across the org's apexes and names any org already claims
  DI->>DB: new domains, claim confirmation=candidate, discovery.runId
  DI->>DB: scanRuns entry, apexes, names found, new candidates
  CT->>CT: tail CT logs for gc.ca, canada.ca and department apexes
  CT->>DB: candidate claim with discovery.confidence and reasons
  DI->>N: scans.requests for new candidates
  RJ->>DB: set registry.listed and checkedAt per name
  OA->>API: candidates, with last and next run dates
  OA->>API: reviewCandidates, approve, reject or dependency
  API->>DB: claim confirmation, scope, ownerType, reviewer, reason, stateChangedAt
  API->>DB: auditLogs
"""

D["seq_triage"] = r"""
sequenceDiagram
  autonumber
  actor SL as Security lead
  participant API as API
  participant DB as ArangoDB
  participant EV as findings.events stream
  participant NT as Notify alerts
  participant WH as webhook-dispatcher
  participant IC as ITSM connector
  participant SN as ServiceNow or Jira
  participant SJ as SLA job
  SL->>API: assignFindings and setDueDate
  API->>DB: assignee, dueDate from the org slaPolicies
  API->>DB: auditLogs
  API->>EV: findings.events.assigned
  EV->>NT: assigned-to-you email
  EV->>WH: signed POST, HMAC, retries
  SL->>API: open ticket, bulk action
  API->>IC: create ticket
  IC->>SN: create incident
  IC->>DB: findings.externalRefs.itsm
  loop status sync
    SN-->>IC: ticket state
    IC->>API: updateFindingStatus
  end
  loop scheduled
    SJ->>DB: findings due soon or breached
    SJ->>EV: findings.events.sla_breach
    EV->>NT: SLA breach email
  end
"""

D["seq_acceptance"] = r"""
sequenceDiagram
  autonumber
  actor M as Org member
  actor RA as Risk authority
  participant API as API
  participant DB as ArangoDB
  participant NT as GC Notify
  participant EX as Expiry job
  M->>API: requestAcceptance with reason, compensating controls, expiresAt
  API->>API: expiresAt no more than 12 months out
  API->>DB: findings.acceptance requested, auditLogs
  API->>NT: notify the org's risk authorities
  RA->>API: approveAcceptance
  API->>DB: check affiliations.riskAuthority in this org
  alt approver holds authority and is not the requester
    API->>DB: status accepted, approvedBy, approverAuthority
  else gc_viewer, super_admin, requester or no authority
    API-->>RA: forbidden
  end
  EX->>DB: daily, acceptances past expiresAt
  EX->>DB: status open again
  EX->>NT: notify owner and approver
"""

D["seq_h1"] = r"""
sequenceDiagram
  autonumber
  participant CV as cvd-enrollment 03:00
  participant DB as ArangoDB
  participant H1 as HackerOne API
  participant N as NATS SCANS
  participant FP as findings-processor
  participant EV as findings.events stream
  CV->>DB: read domains.cvdEnrollment, ownership, organizations
  CV->>H1: push scope, assets and tags, as today
  CV->>H1: pull reports for enrolled assets, 4.5
  CV->>N: scans.findings.hackerone, already validated, minimal researcher data
  N->>FP: pull
  FP->>DB: finding source=hackerone, externalRefs.hackerone reportId, state, url
  EV->>CV: lifecycle change on a HackerOne finding
  CV->>H1: push new state
  H1-->>CV: H1 state changes on next pull
  CV->>DB: flag reports unreviewed after 5 business days
"""

D["seq_partners"] = r"""
sequenceDiagram
  autonumber
  participant CC as CCCS connector, if extract agreed
  participant SC as SSC connector, if extract agreed
  participant N as NATS SCANS
  participant FP as findings-processor
  participant DB as ArangoDB
  actor OP as Operator
  participant API as API
  opt unclassified extract agreed, recorded in sourceAgreements
    CC->>N: scans.findings source=cccs, plus discovery candidates
    SC->>N: scans.findings source=ssc
    N->>FP: pull
    FP->>DB: upsert findings with one key scheme
  end
  OP->>API: recordValidation with result and evidence, or a reference for Protected B reports
  API->>DB: findings.validation source, result, evidence, at
  alt result is fixed
    API->>N: scans.requests_priority, rescan confirms closure
  else result is confirmed
    API->>DB: confidence confirmed, risk re-scored
  end
"""

D["seq_exec"] = r"""
sequenceDiagram
  autonumber
  participant SU as summaries 08:00
  participant DB as ArangoDB
  actor EX as TBS executive
  participant FE as Exec UI
  participant API as API
  SU->>DB: read domains, claims with scope policy, findings, latest scans
  SU->>DB: write orgScorecards per org per day, full web and email compliance, phase mix
  SU->>DB: split every measure by finding category and reachability, counts by reportable tag
  SU->>DB: write chartSummaries
  EX->>FE: open GC overview
  FE->>API: gcSummary and gcScorecards with scope, reachability, tags, period
  API->>API: require gc read
  API->>DB: read precomputed rollups only
  API-->>FE: KPIs, trends, ranking
  EX->>FE: select a department
  FE->>API: organization queries, read-only
  API->>API: gc read covers every verified org, no mutations
  API-->>FE: data, the UI hides actions
"""

D["seq_reports"] = r"""
sequenceDiagram
  autonumber
  actor RQ as Exec or org member
  participant API as API
  participant RR as Report renderer
  participant DB as ArangoDB
  participant FS as File storage, to be chosen
  participant SR as Scheduled report runner
  participant NT as GC Notify
  RQ->>API: generateReport, BRIEFING or RCP_EVIDENCE or ORG, scope, period
  API->>API: BRIEFING needs gc read, RCP evidence needs org membership
  API->>RR: render
  RR->>DB: read orgScorecards and chartSummaries
  RR->>FS: PDF and CSV
  API->>DB: auditLogs
  API-->>RQ: download URL
  SR->>DB: reportSchedules that are due
  SR->>RR: render
  SR->>NT: email with link
"""

D["seq_advisory"] = r"""
sequenceDiagram
  autonumber
  participant AI as advisory ingest
  participant CC as CCCS alerts and advisories
  participant DB as ArangoDB
  participant N as NATS SCANS
  participant FP as findings-processor
  AI->>CC: fetch new advisories
  AI->>DB: upsert advisories with bilingual title, products, versions, link
  AI->>DB: match products and versions against the component inventory 1.9
  AI->>N: scans.findings.advisory per affected domain, category threat-exposure
  N->>FP: pull
  FP->>DB: findings plus advisoryFindings edges
  AI->>DB: optional banners entry, 1.7
  Note over AI,DB: Each advisory links to its patch list, the same query as the component search
"""

D["seq_patchlist"] = r"""
sequenceDiagram
  autonumber
  participant WP as web-processor
  participant DB as ArangoDB
  participant AT as auto-tagger
  actor OP as Operator or TBS exec
  participant API as API
  WP->>WP: fingerprint headers, cookies, generator tags, TLS
  WP->>DB: upsert domainAssets type=component, keyed by CPE
  WP->>DB: upsert runs_component edge, endpoint, evidence, lastSeen
  Note over WP,DB: A component not seen on the next scan gets a final lastSeen and leaves the current inventory
  WP->>AT: scan done
  AT->>DB: system tag technology: product on the domain
  OP->>API: patchList, product and version range, or advisoryId, scope
  API->>DB: traverse runs_component back to domains, scoped by permission
  API-->>OP: domains with org, owner, criticality, reachability, last seen
  OP->>API: export CSV
  API->>DB: auditLogs for GC-wide exports
"""

D["seq_untrusted_ca"] = r"""
sequenceDiagram
  autonumber
  participant WS as web-scanner tls_scanner
  participant N as NATS SCANS
  participant WP as web-processor
  participant DB as ArangoDB
  participant FP as findings-processor
  actor SA as Super admin
  participant API as API
  participant RJ as cert re-match job
  Note over WS,WP: Scan path, every daily scan
  WS->>N: scans.web_scanner_results with the served certificate chain
  N->>WP: pull
  WP->>DB: read untrustedCas, status active (cached, short TTL, list version kept)
  WP->>WP: match O= in issuer or subject of every certificate in the chain, leaf and intermediates
  WP->>DB: upsert domainAssets type=certificate with untrustedCa match, plus presents_certificate edge
  alt chain has a match
    WP->>N: scans.findings.untrusted-certificate, plus the checks the run covered
    Note over WP,N: Evidence is host, port, fingerprint, chain position, matched field and value, caId, list version. The full certificate is never stored.
  else no match, and the run covered the check
    WP->>N: coverage message, no finding event
  end
  N->>FP: pull
  FP->>DB: upsert finding, confirmed if issuer matched, probable if subject only (proposed)
  Note over FP,DB: A later scan that covers the check and sees no match closes the finding. Replacing the certificate resolves it.
  Note over SA,RJ: List change path
  SA->>API: create, update or retire an untrustedCas entry
  API->>DB: write new entry version and auditLogs record
  API->>RJ: list version changed
  RJ->>DB: read active untrustedCas and the stored certificate inventory
  RJ->>RJ: re-match every stored certificate
  RJ->>N: scans.findings.untrusted-certificate for new matches, coverage for removed ones
  N->>FP: pull
  FP->>DB: open new findings, resolve findings whose match is gone
  opt change event enabled
    RJ->>N: changes.cert_trust_change
  end
"""

D["st_finding"] = r"""
stateDiagram-v2
  direction TB
  state "Open" as open
  state "In progress" as inprog
  state "Accepted" as accepted
  state "False positive" as fp
  state "Resolved" as resolved
  [*] --> open: detected
  open --> inprog: assigned or work started
  inprog --> open: unassigned
  open --> fp: operator marks
  inprog --> fp: operator marks
  open --> accepted: risk authority approves
  inprog --> accepted: risk authority approves
  accepted --> open: acceptance expires
  open --> resolved: not reproduced by a covering scan
  inprog --> resolved: not reproduced by a covering scan
  resolved --> open: reproduced again
  fp --> [*]
  resolved --> [*]
"""

D["st_claim"] = r"""
stateDiagram-v2
  direction TB
  state "Candidate" as candidate
  state "Requires investigation" as investigate
  state "Confirmed" as confirmed
  state "Rejected" as rejected
  [*] --> candidate: discovered
  candidate --> confirmed: approve
  candidate --> rejected: reject
  candidate --> investigate: unsure
  investigate --> confirmed: approve
  investigate --> rejected: reject
  confirmed --> rejected: wrong org
"""

D["st_acceptance"] = r"""
stateDiagram-v2
  direction TB
  state "Requested" as requested
  state "Approved" as approved
  state "Declined" as declined
  state "Expired" as expired
  [*] --> requested: requestAcceptance
  requested --> approved: risk authority, not the requester
  requested --> declined: risk authority
  approved --> expired: expiresAt, at most 12 months
  expired --> [*]: finding reopens
  declined --> [*]
"""

D["st_validation"] = r"""
stateDiagram-v2
  direction TB
  state "Requested" as req
  state "Confirmed" as conf
  state "Not reproducible" as nrep
  state "Fixed" as fixed
  [*] --> req: requestValidation
  [*] --> conf: test result recorded
  req --> conf: test confirms
  req --> nrep: test cannot reproduce
  req --> fixed: test shows fixed
  conf --> fixed: retest
  fixed --> [*]: Tracker rescan confirms closure
"""

D["deps"] = r"""
flowchart TB
  subgraph P0["Phase 0"]
    W02["0.2 additionalFindings split"]
    W04["0.4 WHOIS, RDAP"]
    W05["0.5 DNS rescan"]
    W08["0.8 UI foundations"]
    W09["0.9 Platform health"]
    W010["0.10 Remove sector, zone"]
    W011["0.11 Retire EASM"]
  end
  subgraph P1["Phase 1"]
    W11["1.1 Domain-centred assets, finding categories"]
    W12["1.2 Criticality, owner, scope, reachability"]
    W13["1.3 gc_viewer"]
    W14["1.4 Operator view"]
    W15["1.5 GC aggregates"]
    W16["1.6 Exec view"]
    W17["1.7 Flags, banners"]
    W18["1.8 Compliance roadmap"]
    W19["1.9 Components, patch lists"]
    W110["1.10 Shared tags"]
  end
  subgraph P2["Phase 2"]
    W21["2.1 Weekly discovery, candidates"]
    W22["2.2 CT monitor"]
    W23["2.3 IP, ASN assets"]
    W24["2.4 Certificate inventory"]
    W26["2.6 DNS extras"]
    W27["2.7 Lookalikes"]
    W28["2.8 Ports, services to CVE"]
    W210["2.10 Cloud, mgmt"]
    W211["2.11 CCCS, SSC extract, optional"]
    W213["2.13 Port scanning"]
    W225["2.25 Untrusted-CA certificates"]
  end
  subgraph P3["Phase 3"]
    W31["3.1 Enrichment"]
    W32["3.2 Risk score"]
    W33["3.3 Advisories"]
    W34["3.4 Policy verdict"]
  end
  subgraph P4["Phase 4"]
    W41["4.1 Validation evidence"]
    W42["4.2 Triage, SLA"]
    W43["4.3 Risk acceptance"]
  end
  subgraph P5["Phase 5"]
    W51["5.1 Exposure, MTTR, SLA rollups"]
    W52["5.2 Ranking, heatmap"]
    W53["5.3 Briefing packs"]
    W55["5.5 Attack paths"]
  end
  W02 --> W11
  W08 --> W14
  W08 --> W16
  W010 --> W12
  W11 --> W14
  W11 --> W18
  W11 --> W19
  W11 --> W21
  W11 --> W23
  W11 --> W24
  W11 --> W225
  W24 --> W225
  W225 --> W32
  W11 --> W31
  W11 --> W42
  W12 --> W15
  W12 --> W32
  W13 --> W16
  W15 --> W16
  W15 --> W51
  W18 --> W15
  W18 --> W34
  W19 --> W28
  W19 --> W33
  W19 --> W110
  W110 --> W15
  W110 --> W52
  W21 --> W011
  W04 --> W23
  W22 --> W21
  W22 --> W27
  W23 --> W28
  W23 --> W55
  W213 --> W28
  W28 --> W210
  W31 --> W28
  W31 --> W32
  W26 --> W34
  W17 --> W33
  W32 --> W55
  W211 -.-> W41
  W05 --> W41
  W42 --> W51
  W43 --> W51
  W51 --> W52
  W51 --> W53
  W09 --> W14
  classDef key stroke:#E65225,stroke-width:3px
  class W11 key
"""

# ───────────────────────── Tables ─────────────────────────
# name, kind, state, work items, written by, read by
CATALOGUE = [
    # existing
    ("users", "doc", "changed", "0.8, 4.2, 4.7", "API, super-admin job", "API, detect-decay, org-footprint, progress-report", "Adds preferences (colour mode, notifications)."),
    ("organizations", "doc", "changed", "0.10, 1.3", "API, super-admin job", "almost every component", "orgDetails sector and zone are removed (0.10). No replacement taxonomy; groupings use tags."),
    ("affiliations", "edge", "changed", "1.3, 4.3", "API", "API, detect-decay, org-footprint", "Adds riskAuthority. gc_viewer must not look like org membership."),
    ("domains", "doc", "changed", "1.1, 1.2, 1.8, 1.10, 0.11", "API, dns/web processors, discovery, auto-tagger", "all", "Stays the anchor; no migration. Adds reachability, webPhase, businessService, dataClassification and system tag assignments. ignoredCves and cveDetected are archived and removed (0.11)."),
    ("claims", "edge", "changed", "1.2, 1.10, 2.1, 2.2", "API, discovery, dns-processor, domain-cleanup", "API, summaries, detect-decay", "assetState splits into confirmation, scope and ownerType; adds criticality, owner, vendor, discovery, registry. Operator tag assignments record source and setBy."),
    ("dns", "doc", "changed", "0.4, 2.6", "dns-processor", "API, summaries, detect-decay", "Adds registration (copied to the domain so it can be filtered) and DNS extras."),
    ("web", "doc", "kept", "2.5", "dns-processor", "API, summaries", "History tab reads stored scans."),
    ("webScan", "doc", "kept", "2.5", "dns-processor, web-processor", "API, summaries, detect-decay", ""),
    ("domainsDNS · domainsWeb · webToWebScans", "edge", "kept", "", "dns-processor", "API, summaries", ""),
    ("selectors · domainsToSelectors", "doc · edge", "kept", "", "update-selectors", "dns-scanner, API", ""),
    ("guidanceTags", "doc", "changed", "2.6, 4.6", "guidance job", "API", "Adds requirementLevel and source clause; CTEM guidance entries."),
    ("scanSummaryCriteria · chartSummaryCriteria", "doc", "kept", "", "guidance job", "summaries", ""),
    ("chartSummaries", "doc", "changed", "1.5, 1.8, 5.1", "summaries", "API", "Backs gcSummary. Adds web and DMARC phase mix; CHARTS keys stay as the per-control breakdown."),
    ("organizationSummaries", "doc", "changed", "1.5, 1.8", "summaries", "API, progress-report", "Adds full web and email compliance, phase mix, category and reachability splits. Tier grouping retired. May be replaced by orgScorecards."),
    ("scanSummaries", "doc", "kept", "", "unclear", "summaries", "Writer not found in code; confirm before 1.5."),
    ("dmarcSummaries · ownership · domainsToDmarcSummaries", "doc · edge", "kept", "", "dmarc-report", "API", ""),
    ("auditLogs", "doc", "changed", "0.11, 1.3, 1.9, 2.9, 5.3", "API, dns-processor, domain-cleanup", "API, org-footprint", "New actions: role grants, sensitive views, report and GC-wide patch-list exports. Receives the archived ignoredCves."),
    ("tags", "doc", "changed", "1.10", "API, auto-tagger", "API, summaries", "One shared catalogue with a category; ownership and per-org visibility retired. Duplicates merged after org admin review."),
    ("favourites", "edge", "changed", "B6", "API", "API", "Becomes the watch list."),
    ("additionalFindings", "doc", "retired", "0.2, 0.11, 1.1", "findings-processor (EASM import deleted in 0.11)", "API", "EASM-shaped documents archived and deleted; the rest moves into findings in 1.1."),
    ("dkim/dmarc/spf/https/ssl/aggregate GuidanceTags", "doc", "kept", "", "none found", "API loaders", "Six legacy collections; only dkimGuidanceTags is clearly read. Cleanup is not in the plan."),
    # new
    ("domainAssets", "doc", "new", "1.1, 1.9, 2.3, 2.4, 2.7, 2.10, 2.12, 2.13, 2.25", "dns/web processors, port-scanner, detectors", "API, summaries, enrichment, 5.5 graph job", "One collection with a type: ip, certificate, service, component, cloud_endpoint, lookalike_domain, repository. Certificates gain an untrustedCa match (2.25). Natural keys, so shared assets are stored once. No claims; org, scope and reachability come from linked domains."),
    ("domainsToAssets", "edge", "new", "1.1, 1.9", "dns/web processors, detectors", "API, summaries, 5.5 graph job", "relation (resolves_to, presents_certificate, runs_component, cname_to, impersonated_by, referenced_by), source, firstSeen, lastSeen."),
    ("assetLinks", "edge", "new", "1.1, 2.13", "port-scanner, dns-processor", "API, 5.5 graph job", "Derived asset to derived asset, for example ip to service."),
    ("findings", "doc", "new", "1.1", "findings-processor, finding-enrichment, API", "API, summaries, SLA and expiry jobs", "One model for every source. category is gc-compliance (negative guidance tags) or threat-exposure; rollups always count them separately."),
    ("scanRuns", "doc", "new", "0.9, 2.1", "every scanner, domain-discovery", "API (admin), summaries", "Per-run metrics, failures, queue depth; per-org weekly discovery runs."),
    ("tagRules", "doc", "new", "1.10", "API (super admin)", "auto-tagger", "Versioned rules that map domain facts, scan results and components to system tags."),
    ("orgScorecards", "doc", "new", "1.5, 5.1, 5.2", "summaries", "API, report renderer", "Or an organizationSummaries extension."),
    ("featureFlags", "doc", "new", "1.7", "API (super admin)", "API", "Replaces ABTestWrapper."),
    ("banners", "doc", "new", "1.7, 3.3", "API (super admin), advisory ingest", "API", "Bilingual, dated, audience-scoped."),
    ("changeEvents", "doc", "new", "2.5", "processors, detect-decay", "API, Notify digest", "13-month retention."),
    ("change subscriptions", "doc", "new", "2.5", "API", "Notify digest", "Per-user; collection not named in the plan."),
    ("sourceAgreements", "doc", "new", "2.11", "API (super admin)", "API, connectors", "Partner, agreement ref, classification of the released data, data scope, review date. CCCS and SSC only."),
    ("scanPolicies", "doc", "new", "2.13", "API (org admin)", "port-scanner, artifact-prober", "Opt-out and port list."),
    ("cveCatalog", "doc", "new", "3.1", "nightly mirrors", "finding-enrichment", "NVD, KEV, EPSS, end-of-life."),
    ("untrustedCas", "doc", "new", "2.25", "API (super admin)", "web-processor, cert re-match job, API", "Versioned list of untrusted CAs, audit-logged and readable by every signed-in user. Each entry has bilingual name, evidence rules (field issuer, subject or either; attribute O; value), reason, referenceUrl, status, version, addedBy, addedAt, retiredAt. Collection name proposed."),
    ("advisories · advisoryFindings", "doc · edge", "new", "3.3", "advisory ingest", "API", "Matched against the component inventory (1.9). Edge name proposed."),
    ("findingComments", "doc", "new", "4.2", "API", "API", ""),
    ("slaPolicies", "doc", "new", "4.2", "API (org admin)", "API, SLA job, summaries", "Seeded from VMG; GC baseline stored alongside."),
    ("apiTokens · webhooks · integrations", "doc", "new", "4.4", "API (org admin)", "API, webhook-dispatcher, ITSM connectors", "Tokens and secrets hashed."),
    ("identity provider config", "doc", "new", "4.7", "API (super admin)", "API", "Depends on the SSO open item."),
    ("generated reports", "doc", "new", "5.3", "report renderer", "API", "Metadata for download links; name proposed."),
    ("savedViews · dashboards · reportSchedules", "doc", "new", "5.4", "API", "API, scheduled report runner", "A saved view can be a scoping campaign."),
]

SUBJECTS_TODAY = [
    ("scans.requests", "domain-dispatcher, domain-discovery, add-easm-assets-to-tracker", "dns-scanner (dns_scanner)"),
    ("scans.requests_priority", "API requestScan, createDomain", "dns-scanner (dns_scanner_priority)"),
    ("scans.dns_scanner_results", "dns-scanner", "dns-processor"),
    ("scans.dns_processor_results / _priority", "dns-processor, one message per public IP", "web-scanner (web_scanner, web_scanner_priority)"),
    ("scans.web_scanner_results", "web-scanner", "web-processor"),
    ("scans.subdomain_takeover_requests", "dns-scanner, only with takeover evidence", "subdomain-takeover (5 workers)"),
    ("scans.findings.*", "subdomain-takeover", "findings-processor (ack explicit, 30 s, max 10 deliveries)"),
    ("scans.discovery", "API requestDiscovery", "domain-discovery"),
    ("scans.add_domain_to_easm", "API createDomain", "add-domain-to-easm"),
    ("scans.web_processor_results", "none", "none (in stream config only)"),
]
SUBJECTS_TARGET = [
    ("scans.findings.<type>", "dns and web processors (gc-compliance), takeover, lookalike, ports, artifacts, cloud, HackerOne, advisories, leaked credentials; CCCS and SSC only if an extract is agreed", "findings-processor", "1.1, 2.x, 3.3, 4.5"),
    ("scans.findings.untrusted-certificate, plus the run's coverage message", "web-processor (every scan), cert re-match job (list change)", "findings-processor", "2.25, 1.1"),
    ("scans.discovery, one per org", "weekly discovery CronJob, API requestDiscovery(orgId)", "domain-discovery", "2.1"),
    ("scans.add_domain_to_easm", "removed with the EASM integration", "none", "0.11"),
    ("findings.events.created / reopened / resolved", "findings-processor", "webhook-dispatcher, Notify, ITSM, H1 push", "1.1"),
    ("findings.events.false_positive", "API updateFindingStatus", "detector-owner review counts", "1.1"),
    ("findings.events.assigned / sla_breach", "API, SLA job", "Notify, webhooks", "4.2"),
    ("findings.events.accepted / acceptance_expired", "API, expiry job", "Notify, webhooks", "4.3"),
    ("changes.new_asset / ip_change / port_change / cert_rotated / component_change / phase_change / regression", "processors, detect-decay", "changeEvents writer, Notify digest, webhooks", "2.5"),
    ("changes.cert_trust_change (optional)", "cert re-match job", "changeEvents writer, Notify digest", "2.25, 2.5"),
    ("scans.requests_priority with scanType", "API requestScan, recordValidation(fixed)", "dns-scanner priority lane", "0.5, 4.1"),
]

PERMS = [
    # capability, org user, org admin/owner, risk authority, gc_viewer, super_admin, work item
    ("Read own org assets and findings", "yes", "yes", "yes", "read all verified orgs", "yes, all", "1.3"),
    ("Triage own queue, comment, change status", "yes", "yes", "yes", "no", "yes", "1.1, 4.2"),
    ("Assign findings, set due dates", "no", "yes", "if admin", "no", "yes", "4.2"),
    ("Request a rescan", "yes", "yes", "yes", "no", "yes", "0.5"),
    ("Record validation evidence", "yes", "yes", "yes", "no", "yes", "4.1"),
    ("Request risk acceptance", "yes", "yes", "yes", "no", "to confirm", "4.3"),
    ("Approve risk acceptance", "no", "no", "yes, not own request", "no", "no", "4.3"),
    ("Review discovery candidates, run discovery now (once a week)", "no", "yes", "if admin", "no", "yes", "2.1"),
    ("Mark a gc-compliance finding false positive", "no", "yes", "if admin", "no", "yes", "1.1"),
    ("Search components, export a patch list", "own org", "own org", "own org", "yes, GC-wide, audit-logged", "yes", "1.9"),
    ("Add operator tags; create tags in non-system categories", "add only", "yes", "if admin", "no", "yes", "1.10"),
    ("See leaked-credential and secret findings", "no", "yes, audit-logged", "if admin", "counts only", "to confirm", "2.9"),
    ("Manage SLA policy, integrations, tokens, scan policy", "no", "yes", "if admin", "no", "yes", "4.2, 4.4, 2.13"),
    ("Exec view and GC briefing packs", "no", "no", "no", "yes", "yes", "1.6, 5.3"),
    ("RCP evidence pack for own org", "yes", "yes", "yes", "no", "yes", "5.3"),
    ("Grant gc_viewer, manage tag categories and rules, merge tags, flags, banners", "no", "no", "no", "no", "yes, audit-logged", "1.3, 1.7, 1.10"),
    ("Manage the untrusted-CA list (create, edit, retire; audit-logged)", "no", "no", "no", "no", "yes, audit-logged", "2.25"),
    ("Read the untrusted-CA list and see why a certificate is flagged", "yes", "yes", "yes", "yes", "yes", "2.25"),
    ("Admin area: platform health, sources, false-positive review", "no", "no", "no", "no", "yes", "0.9, 1.1, 2.11"),
]

ASSET_STATE_MAP = [
    ("approved", "confirmed", "in-scope", "self"),
    ("dependency", "confirmed", "in-scope", "third-party"),
    ("monitor-only", "confirmed", "monitor-only", "unchanged"),
    ("candidate", "candidate", "unchanged", "unchanged"),
    ("requires-investigation", "requires-investigation", "unchanged", "unchanged"),
]

RISKS = [
    ("additionalFindings collision", "findings-processor upserts on findingKey; the EASM import upserts on {domain} and can merge EASM fields into a takeover finding for the same domain. ignoreCve reads the first document for a domain and may pick the wrong one (api/src/domain/data-source.js ~L838). Dormant while the EASM import is suspended.", "0.2 archives the EASM shape; 0.11 deletes the import"),
    ("findings never resolve", "findings-processor only bumps lastSeen; status stays active, so MTTR cannot be measured.", "1.1 auto-resolve"),
    ("domainAssets storage", "One collection with a type field (recommended: asset detail, graph and finding lookups are one traversal from the domain) or one collection per type (per-type schemas and indexes, but a new collection, edge collection and loaders per type).", "Decide in 1.1, before Phase 2"),
    ("Web roadmap and email mapping", "The four web steps are proposed. How the existing mail pass maps onto the DMARC phases is not confirmed.", "1.8 open item"),
    ("Reachability rules", "How internal and unknown are detected, and whether internal domains count in public-facing compliance KPIs.", "1.2 open item"),
    ("Removing sector and zone", "External API clients may read the fields; mark them @deprecated for one release first.", "0.10"),
    ("EASM removal", "Weekly discovery must run side by side with the EASM discovery jobs for a few cycles before the jobs, subject and credentials are deleted.", "0.11 after 2.1"),
    ("Privacy gates", "Leaked credentials (2.9), HackerOne researcher data (4.5) and employee-created repositories (2.12) need privacy sign-off before data is stored.", "PIA and legal opinion"),
    ("Partner data", "CCCS and SSC data is Protected B. Tracker is unclassified, so it ingests only an agreed unclassified extract, and no other work item depends on it.", "2.11 open item"),
    ("Active checks", "port-scanner and artifact-prober reverse the passive-only rule and need an agreed authority, notification and opt-out.", "2.13, 2.14 open item"),
    ("Untrusted-CA list rules", "Who maintains the list and its source, exact O= match against contains, issuer against subject, default severity and confidence (high; confirmed on issuer, probable on subject), whether sub-CA-only evidence counts, and whether departments are notified when a new entry matches their active certificate. The matching runs on chain data, not the client trust store.", "2.25 open item"),
    ("Unknown writer", "scanSummaries is in the schema and read by summaries, but no writer was found.", "Confirm before 1.5"),
]

# ───────────────────────── Page ─────────────────────────
def fig(key, caption, aria=None):
    return f'''<figure class="diagram"><div class="scroll"><pre class="mermaid" role="img" aria-label="{esc(aria or caption)}">{esc(D[key].strip())}</pre></div><figcaption>{caption}</figcaption></figure>'''

state_pill = {"new": "s-new", "changed": "s-changed", "migrated": "s-migrated", "retired": "s-retired", "kept": "s-kept"}
def wi_chips(s):
    return " ".join(f'<span class="wi">{esc(x.strip())}</span>' for x in s.split(",") if x.strip()) or '<span class="dim">—</span>'

cat_rows = "\n".join(
    f'<tr data-state="{st}"><td class="mono">{esc(n)}</td><td>{esc(k)}</td><td><span class="pill {state_pill[st]}">{st}</span></td><td>{wi_chips(w)}</td><td>{esc(wr)}</td><td>{esc(rd)}</td><td class="note">{esc(note)}</td></tr>'
    for n, k, st, w, wr, rd, note in CATALOGUE)
counts = {s: sum(1 for r in CATALOGUE if r[2] == s) for s in state_pill}

subj_today = "\n".join(f'<tr><td class="mono">{esc(a)}</td><td>{esc(b)}</td><td>{esc(c)}</td></tr>' for a, b, c in SUBJECTS_TODAY)
subj_target = "\n".join(f'<tr><td class="mono">{esc(a)}</td><td>{esc(b)}</td><td>{esc(c)}</td><td>{wi_chips(d)}</td></tr>' for a, b, c, d in SUBJECTS_TARGET)

def perm_cell(v):
    cls = "p-yes" if v.startswith("yes") else "p-no" if v == "no" else "p-part"
    mark = {"p-yes": "✓", "p-no": "✕", "p-part": "◐"}[cls]
    return f'<td class="{cls}"><span aria-hidden="true">{mark}</span> {esc(v)}</td>'
perm_rows = "\n".join(f'<tr><td>{esc(c)}</td>{"".join(perm_cell(v) for v in vals)}<td>{wi_chips(w)}</td></tr>' for c, *vals, w in PERMS)
asm_rows = "\n".join(f'<tr><td class="mono">{a}</td><td class="mono">{b}</td><td class="mono">{c}</td><td class="mono">{d}</td></tr>' for a, b, c, d in ASSET_STATE_MAP)
risk_rows = "\n".join(f'<tr><td><strong>{esc(a)}</strong></td><td>{esc(b)}</td><td>{esc(c)}</td></tr>' for a, b, c in RISKS)

TOC = [
    ("summary", "Summary"), ("context", "1 · System context"), ("components", "2 · Components today"),
    ("target", "3 · Target components"), ("events", "4 · NATS subjects and events"),
    ("model-today", "5 · Data model today"), ("model-target", "6 · Target data model"),
    ("catalogue", "7 · Collection catalogue"), ("migration", "8 · Migrations"),
    ("sequences", "9 · Interactions"), ("states", "10 · Lifecycles"),
    ("permissions", "11 · Roles and permissions"), ("deps", "12 · Build order"), ("risks", "13 · Risks and open items"),
]
toc_html = "\n".join(f'<a href="#{i}">{esc(t)}</a>' for i, t in TOC)

SEQS = [
    ("seq_daily", "9.1 Daily scan pipeline", "Today", "One domain's path through the SCANS stream. Every arrow into or out of N is a JetStream subject with a durable pull consumer."),
    ("seq_auth", "9.2 Sign-in, TFA, token refresh and permission checks", "Today, with the 0.8 and 1.3 change noted", "The refresh token lives only in an httpOnly cookie; the short-lived auth JWT travels in the Authorization header."),
    ("seq_rescan", "9.3 On-demand rescan with live status", "0.5", "requestScan gains a DNS scan type and rate limits on top of today's 30-minute pending guard."),
    ("seq_finding", "9.4 Finding lifecycle, enrichment and auto-resolve", "1.1, 3.1, 3.2", "Auto-resolve is what makes MTTR measurable: a finding closes when a scan that covered its check no longer reproduces it."),
    ("seq_discovery", "9.5 Weekly per-org discovery, attribution and candidate review", "2.1, 2.2", "Discovery runs once a week per organization across all its apexes. New names arrive as candidates, never as approved, and carry the reasons Tracker attributes them to the department."),
    ("seq_triage", "9.6 Triage, SLA alerts and ITSM tickets", "4.2, 4.4", "Lifecycle changes go onto one event stream; Notify, webhooks and ticket connectors all subscribe to it."),
    ("seq_acceptance", "9.7 Risk acceptance and expiry", "4.3", "Only a holder of delegated authority in the same org can approve, never their own request, and never gc_viewer or super admin."),
    ("seq_h1", "9.8 HackerOne two-way sync", "4.5", "cvd-enrollment already pushes scope nightly; 4.5 adds the report pull and the status push."),
    ("seq_partners", "9.9 Optional CCCS and SSC extracts, and validation evidence", "2.11, 4.1", "Partner findings arrive only if an unclassified extract is agreed. Protected B test reports are recorded as a reference only. EASM is not a source."),
    ("seq_exec", "9.10 Exec rollups and read-only drill-down", "1.3, 1.5, 5.1", "Exec screens read only precomputed rollups; the browser never aggregates. Filters are scope, reachability and tag; there is no sector grouping."),
    ("seq_reports", "9.11 Briefing packs and scheduled reports", "5.3, 5.4", "Report generation is audit-logged. The plan does not name where files are stored."),
    ("seq_advisory", "9.12 CCCS advisory to affected domains", "1.9, 3.3", "Generalizes the AL26-026 logic hardcoded in php_detection.py and App.js, using the component inventory."),
    ("seq_patchlist", "9.13 Component inventory and patch lists", "1.9, 1.10", "Components are inventory, not findings. A patch list works before any CVE or advisory mapping exists."),
    ("seq_untrusted_ca", "9.14 Untrusted-CA certificate detection and list change", "2.25, 2.4, 1.1", "The scan path matches the served chain against the untrustedCas list. A list change re-matches the stored certificate inventory, so findings appear or resolve without waiting for the next daily scan."),
]
seq_html = "\n".join(
    f'<section class="sub" id="{k}"><h3>{esc(t)} <span class="when">{esc(w)}</span></h3>{fig(k, c, t)}</section>' for k, t, w, c in SEQS)

PAGE = f'''<title>Tracker CTEM System Model</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700&family=Noto+Sans+Mono:wght@400;500&display=swap">
<style>
/* Layout: document column with a sticky contents rail on wide screens; diagrams scroll sideways inside their own frames.
   Palette follows Tracker's theme/canada.js: primary ink, Tracker orange accent, gray scale, status colours. */
:root {{
  --bg: #FAFAFA; --surface: #FFFFFF; --subtle: #F2F2F2; --border: #E3E3E6; --border-strong: #D5D5D5;
  --fg: #2e2e40; --muted: #555560; --dim: #7A7A84;
  --accent: #C9461F; --accent-soft: #FDE9E1;
  --new: #1E6E1A; --new-bg: #E0FFE0; --changed: #8A4B00; --changed-bg: #FFE6C0;
  --migrated: #1460B0; --migrated-bg: #D2E7FC; --retired: #A1070A; --retired-bg: #FFE0E0; --kept: #555560; --kept-bg: #EDEDF0;
  --font: "Noto Sans", "Segoe UI", system-ui, sans-serif; --mono: "Noto Sans Mono", Menlo, Consolas, monospace;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --bg: #131320; --surface: #1B1B2A; --subtle: #232334; --border: #2E2E44; --border-strong: #42425C;
    --fg: #ECECF3; --muted: #B6B6C8; --dim: #8E8EA2; --accent: #F47A4E; --accent-soft: #3A2219;
    --new: #7AD46E; --new-bg: #14301A; --changed: #F4AE50; --changed-bg: #36270F;
    --migrated: #7DB9F7; --migrated-bg: #10263E; --retired: #FF8587; --retired-bg: #3D1517; --kept: #B6B6C8; --kept-bg: #2A2A3A;
    color-scheme: dark;
  }}
}}
:root[data-theme="dark"] {{
  --bg: #131320; --surface: #1B1B2A; --subtle: #232334; --border: #2E2E44; --border-strong: #42425C;
  --fg: #ECECF3; --muted: #B6B6C8; --dim: #8E8EA2; --accent: #F47A4E; --accent-soft: #3A2219;
  --new: #7AD46E; --new-bg: #14301A; --changed: #F4AE50; --changed-bg: #36270F;
  --migrated: #7DB9F7; --migrated-bg: #10263E; --retired: #FF8587; --retired-bg: #3D1517; --kept: #B6B6C8; --kept-bg: #2A2A3A;
  color-scheme: dark;
}}
* {{ box-sizing: border-box; }}
body {{ background: var(--bg); color: var(--fg); font-family: var(--font); font-size: 15px; line-height: 1.55; }}
a {{ color: var(--accent); }}
:focus-visible {{ outline: 3px solid #FEC04F; outline-offset: 2px; }}
.mono, code {{ font-family: var(--mono); font-size: .86em; }}
.dim {{ color: var(--dim); }}
.wrap {{ max-width: 1240px; margin: 0 auto; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }}

header.doc {{ background: var(--surface); border-bottom: 2px solid var(--fg); }}
header.doc .wrap {{ padding-block: 28px 22px; display: grid; gap: 10px; }}
.eyebrow {{ font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--accent); }}
h1 {{ font-size: clamp(1.7rem, 3.4vw, 2.4rem); line-height: 1.15; margin: 0; text-wrap: balance; }}
.lede {{ max-width: 72ch; color: var(--muted); margin: 0; }}
.meta {{ display: flex; gap: 8px 22px; flex-wrap: wrap; font-size: 13px; color: var(--muted); }}
.meta b {{ color: var(--fg); font-weight: 600; }}

.layout {{ display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 36px; padding-block: 28px 64px; }}
nav.toc {{ position: sticky; top: calc(env(safe-area-inset-top, 0px) + 16px); align-self: start; display: grid; gap: 2px; font-size: 13.5px; max-height: calc(100vh - 32px); overflow-y: auto; }}
nav.toc .toc-h {{ font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); margin-bottom: 6px; }}
nav.toc a {{ color: var(--fg); text-decoration: none; padding: 4px 10px; border-radius: 5px; }}
nav.toc a:hover {{ background: var(--subtle); }}
article {{ min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 52px; }}
article > section, .two > div, figure.diagram {{ min-width: 0; }}
h1, h2, h3, p, li, td, figcaption, code {{ overflow-wrap: anywhere; }}
section > h2 {{ font-size: 1.45rem; margin: 0 0 6px; text-wrap: balance; scroll-margin-top: 16px; }}
section h3 {{ font-size: 1.08rem; margin: 26px 0 8px; display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }}
section > p, section .p {{ max-width: 75ch; margin: 0 0 12px; }}
.when {{ font-size: 12px; font-weight: 600; color: var(--muted); background: var(--subtle); border: 1px solid var(--border); padding: 1px 8px; border-radius: 999px; }}

.legend {{ display: flex; gap: 10px 22px; flex-wrap: wrap; font-size: 13px; color: var(--muted); align-items: center; }}
.legend span {{ display: inline-flex; gap: 8px; align-items: center; }}
.lg-box {{ width: 22px; height: 14px; border-radius: 3px; border: 2px dashed #E65225; display: inline-block; }}
.lg-box.susp {{ border: 1.5px dashed var(--dim); opacity: .8; }}
.lg-box.key {{ border: 3px solid #E65225; }}

.glance {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin: 14px 0 18px; }}
.glance div {{ background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 12px 14px; }}
.glance b {{ display: block; font-size: 1.6rem; font-variant-numeric: tabular-nums; line-height: 1.1; }}
.glance span {{ font-size: 13px; color: var(--muted); }}
.findings-list {{ margin: 0; padding-left: 20px; max-width: 78ch; display: grid; gap: 6px; }}

figure.diagram {{ margin: 10px 0 0; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }}
figure.diagram .scroll {{ overflow-x: auto; padding: 18px 14px 8px; }}
figure.diagram pre.mermaid {{ margin: 0; text-align: center; background: transparent; font-family: var(--font); }}
figure.diagram svg {{ max-width: 100%; height: auto; }}
figure.diagram svg[aria-roledescription="sequence"] {{ max-width: none; }}
figcaption {{ font-size: 13px; color: var(--muted); padding: 10px 16px 14px; border-top: 1px solid var(--border); max-width: 90ch; }}

.tbl {{ overflow-x: auto; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; margin-top: 10px; }}
table {{ border-collapse: collapse; width: 100%; font-size: 13.5px; }}
th {{ text-align: left; font-size: 12px; font-weight: 700; color: var(--muted); padding: 9px 12px; border-bottom: 1px solid var(--border-strong); white-space: nowrap; background: var(--surface); }}
td {{ padding: 8px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }}
tbody tr:last-child td {{ border-bottom: 0; }}
td.note {{ color: var(--muted); min-width: 220px; }}
td.mono {{ white-space: normal; min-width: 12ch; }}
.pill {{ display: inline-block; font-size: 11.5px; font-weight: 700; padding: 1px 8px; border-radius: 999px; text-transform: capitalize; white-space: nowrap; }}
.s-new {{ color: var(--new); background: var(--new-bg); }} .s-changed {{ color: var(--changed); background: var(--changed-bg); }}
.s-migrated {{ color: var(--migrated); background: var(--migrated-bg); }} .s-retired {{ color: var(--retired); background: var(--retired-bg); }}
.s-kept {{ color: var(--kept); background: var(--kept-bg); }}
.wi {{ display: inline-block; font-family: var(--mono); font-size: 11px; padding: 1px 5px; border: 1px solid var(--accent); color: var(--accent); border-radius: 4px; margin: 1px 2px 1px 0; white-space: nowrap; }}
.p-yes {{ color: var(--new); }} .p-no {{ color: var(--dim); }} .p-part {{ color: var(--changed); }}
.p-yes, .p-no, .p-part {{ white-space: nowrap; }}
.filters {{ display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }}
.filters button {{ font: inherit; font-size: 13px; border: 1px solid var(--border-strong); background: var(--surface); color: var(--fg); padding: 3px 12px; border-radius: 999px; cursor: pointer; }}
.filters button[aria-pressed="true"] {{ background: var(--fg); color: var(--surface); border-color: var(--fg); }}
.two {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }}

@media (max-width: 980px) {{
  .layout {{ grid-template-columns: minmax(0, 1fr); gap: 24px; }}
  nav.toc {{ position: static; max-height: none; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 12px; }}
  nav.toc .toc-h {{ grid-column: 1 / -1; }}
  .two {{ grid-template-columns: minmax(0, 1fr); }}
}}
@media print {{ nav.toc {{ display: none; }} .layout {{ grid-template-columns: 1fr; }} }}
</style>

<header class="doc"><div class="wrap">
  <div class="eyebrow">Tracker · CTEM roadmap · UML</div>
  <h1>Tracker CTEM system model</h1>
  <p class="lede">How data moves through Tracker today, and what the CTEM roadmap adds: components, NATS subjects, ArangoDB collections, interactions, lifecycles and permissions. Each new element is tagged with the work item from the plan that delivers it.</p>
  <div class="meta"><span><b>Version</b> v2, 2 December 2026 (updated 7 December 2026: untrusted-CA certificates, 2.25)</span><span><b>Sources</b> CTEM_PLAN_v2.md and the tracker repository (code read on 1 December 2026)</span><span><b>Notation</b> UML class, sequence and state diagrams, plus flowcharts for components</span></div>
  <div class="legend">
    <span><i class="lg-box" aria-hidden="true"></i>Added by the roadmap</span>
    <span><i class="lg-box susp" aria-hidden="true"></i>Suspended in production today</span>
    <span><i class="lg-box key" aria-hidden="true"></i>Keystone work item</span>
    <span><span class="wi">1.1</span>Work item in the plan</span>
  </div>
</div></header>

<div class="wrap layout">
<nav class="toc" aria-label="Contents"><div class="toc-h">Contents</div>
{toc_html}
</nav>
<article>

<section id="summary">
  <h2>Summary</h2>
  <div class="glance">
    <div><b>23 + 9</b><span>document and edge collections today, 6 of them legacy guidance-tag collections</span></div>
    <div><b>{counts["new"]}</b><span>new collections or collection groups in the target model</span></div>
    <div><b>{counts["changed"] + counts["migrated"] + counts["retired"]}</b><span>existing collections changed, migrated or retired</span></div>
    <div><b>1 stream</b><span>NATS JetStream SCANS, 10 subjects, 7 days retention</span></div>
    <div><b>8 + 12</b><span>long-running consumers and scheduled jobs today (2 jobs suspended)</span></div>
  </div>
  <ol class="findings-list">
    <li><strong>One keystone, centred on domains.</strong> <code>domains</code> stays the anchor. Derived assets live in <code>domainAssets</code>, linked by <code>domainsToAssets</code> edges, and inherit org, scope and reachability from their domains. <code>findings</code> (1.1) carries a category: <code>gc-compliance</code> or <code>threat-exposure</code>. Today findings never resolve.</li>
    <li><strong>Full compliance, not tiers.</strong> Headline measures are the % of domains fully web-compliant and fully email-compliant, with a web roadmap (<code>domains.webPhase</code>) beside the DMARC phases (1.8).</li>
    <li><strong>One bus in, one bus out.</strong> Every detector publishes onto <code>scans.findings.*</code>. EASM is retired (0.11); CCCS and SSC join only if an unclassified extract is agreed. Every lifecycle change publishes onto <code>findings.events.*</code>, which Notify, webhooks, ITSM and HackerOne subscribe to.</li>
    <li><strong>Exec screens read rollups only.</strong> <code>services/summaries</code> precomputes per-org, per-day scorecards; the API serves them to <code>gc_viewer</code> read-only.</li>
    <li><strong>Departments keep decisions.</strong> Risk acceptance needs a holder of delegated authority in the same org. Tracker records, tracks and reports.</li>
    <li><strong>A live defect to fix first.</strong> Two writers share <code>additionalFindings</code> with different upsert keys (see 13). It is dormant while the EASM import is suspended, and 0.11 deletes the import.</li>
  </ol>
</section>

<section id="context">
  <h2>1 · System context</h2>
  <p>Who uses Tracker and which outside systems it exchanges data with. Dashed orange marks people and systems that join through the roadmap.</p>
  {fig("context", "Tracker sits between GC departments, TBS executives, partners and public data. HackerOne and department ITSM exchange data in both directions; every other partner either sends data or receives it.")}
</section>

<section id="components">
  <h2>2 · Components today</h2>
  <h3>2.1 Request path and scan pipeline</h3>
  {fig("comp_today_runtime", "Arrows between scanners name the NATS subject they publish on; all of them pass through the single SCANS JetStream stream. The API publishes three subjects: priority scans, discovery and EASM seeding. The EASM jobs and subject are removed in 0.11.")}
  <h3>2.2 Scheduled jobs and external integrations</h3>
  {fig("comp_today_jobs", "Cron schedules use America/Toronto. domain-cleanup and import-easm-additional-findings are suspended in production; staging and GKE also suspend domain-dispatcher. The three EASM jobs are retired in 0.11, once weekly discovery (2.1) is live.")}
</section>

<section id="target">
  <h2>3 · Target components</h2>
  <p>What the roadmap adds around the existing pipeline. The scanners and processors in section 2 stay; they gain new publishers alongside them and new subscribers downstream.</p>
  {fig("comp_target", "Weekly per-org discovery and the CT monitor feed candidates onto domains. Derived assets hang off domains. All detectors converge on findings-processor, enrichment sits between it and storage, and a single event stream feeds every outbound integration. Exec reads come only from orgScorecards and chartSummaries. The partner connector is drawn faint because it exists only if an extract is agreed.")}
</section>

<section id="events">
  <h2>4 · NATS subjects and events</h2>
  <h3>4.1 Subjects today</h3>
  <div class="tbl"><table><thead><tr><th>Subject</th><th>Publishers</th><th>Consumer (durable)</th></tr></thead><tbody>{subj_today}</tbody></table></div>
  <p class="p dim" style="margin-top:8px">Legacy core-NATS subjects <code>domains.*</code> used by log4shell and spring4shell are not deployed; 0.7 deletes them.</p>
  <h3>4.2 Subjects and events added by the roadmap</h3>
  <p>The plan names <code>scans.findings.*</code>, <code>findings.events.*</code>, <code>findings.events.false_positive</code> and <code>changes.*</code>. The other event names below are proposed, to agree during Phase 1.</p>
  <div class="tbl"><table><thead><tr><th>Subject</th><th>Publishers</th><th>Subscribers</th><th>Work item</th></tr></thead><tbody>{subj_target}</tbody></table></div>
</section>

<section id="model-today">
  <h2>5 · Data model today</h2>
  <p>ArangoDB collections from <code>database-migration/database.json</code>, grouped by purpose. Edge collections are drawn as classes with <code>_from</code> and <code>_to</code> links so their fields show. Fields listed are the main ones written in code, not a full schema.</p>
  <h3>5.1 Identity, tenancy and audit</h3>
  {fig("dm_identity", "Roles live on the affiliations edge between an organization and a user (pending, user, admin, owner, super_admin, service). Favourites link users to domains.")}
  <h3>5.2 Domains, claims and scan results</h3>
  {fig("dm_scans", "Each scan creates a new dns document, and a web document with one webScan per public IP. The domain keeps a status summary and the latest scan pointers. additionalFindings holds two document shapes today.")}
  <h3>5.3 Rollups, guidance and DMARC</h3>
  {fig("dm_rollups", "summaries writes daily chartSummaries (GC-wide) and organizationSummaries (per org) using the criteria collections that the guidance job loads. dmarc-report builds ownership from a GitHub file and summaries from Cosmos DB.")}
</section>

<section id="model-target">
  <h2>6 · Target data model</h2>
  <h3>6.1 Domains, derived assets and findings, the keystone (1.1, 1.2, 1.8, 1.9, 2.25)</h3>
  {fig("dm_target_core", "domains stays the anchor and keeps its edges. untrustedCas (2.25) is the super-admin list that certificate matches and untrusted-certificate evidence point to by caId. domainAssets is one collection with a type field (recommended; one collection per type is the alternative, decided in 1.1); the subclasses show the fields each type adds. Derived assets have no claims. Claims carry the department's view of each domain: confirmation, scope, owner type, criticality and owner. Reachability lives on the domain because it describes the name.")}
  <h3>6.2 Workflow, governance and context</h3>
  {fig("dm_target_workflow", "Triage (comments, SLA policy), risk authority on the affiliation, the shared tag catalogue with categories and rules (1.10), advisories, the CVE catalogue that enrichment reads, change events and saved views. There is no sector taxonomy. advisoryFindings is a proposed name.")}
  <h3>6.3 Integrations, platform and rollups</h3>
  {fig("dm_target_platform", "Per-org integration settings (tokens, webhooks, ITSM connectors, scan policy) and platform records (scan runs, partner agreements, flags, banners). orgScorecards is the daily exec rollup: full web and email compliance, phase mix, and every measure split by finding category and reachability.")}
</section>

<section id="catalogue">
  <h2>7 · Collection catalogue</h2>
  <p>Every collection, today and target, with the work item that touches it and who writes and reads it. Use the filters to narrow the list.</p>
  <div class="filters" role="group" aria-label="Filter collections">
    <button type="button" data-filter="all" aria-pressed="true">All ({len(CATALOGUE)})</button>
    <button type="button" data-filter="new" aria-pressed="false">New ({counts["new"]})</button>
    <button type="button" data-filter="changed" aria-pressed="false">Changed ({counts["changed"]})</button>
    <button type="button" data-filter="migrated" aria-pressed="false">Migrated ({counts["migrated"]})</button>
    <button type="button" data-filter="retired" aria-pressed="false">Retired ({counts["retired"]})</button>
    <button type="button" data-filter="kept" aria-pressed="false">Unchanged ({counts["kept"]})</button>
  </div>
  <div class="tbl"><table id="cat"><thead><tr><th>Collection</th><th>Kind</th><th>State</th><th>Work items</th><th>Written by</th><th>Read by</th><th>Notes</th></tr></thead><tbody>{cat_rows}</tbody></table></div>
</section>

<section id="migration">
  <h2>8 · Migrations</h2>
  {fig("migration", "Today's structures on the left and where each one lands. Each migration is tested up and down against a copy of production data (database-migration/).")}
  <h3>8.1 assetState split (1.2)</h3>
  <p>The single enum on the claim edge becomes three fields. New discovered assets default to <code>candidate</code>. It is sequenced with 1.1, because the shared scope policy decides which findings count. There is no <code>domains</code> to <code>assets</code> migration in v2.</p>
  <div class="tbl"><table><thead><tr><th>assetState today</th><th>confirmation</th><th>scope</th><th>ownerType</th></tr></thead><tbody>{asm_rows}</tbody></table></div>
</section>

<section id="sequences">
  <h2>9 · Interactions</h2>
  <p>Sequence diagrams for the flows a project manager is most likely to be asked about. Each is tagged with the work items it depends on; 9.1 and 9.2 describe the system as it runs today.</p>
  {seq_html}
</section>

<section id="states">
  <h2>10 · Lifecycles</h2>
  <div class="two">
    <div><h3>10.1 Finding status <span class="when">1.1, 4.3</span></h3>{fig("st_finding", "Resolved comes only from a covering scan that no longer reproduces the finding, so time to close is measured, not declared.")}</div>
    <div><h3>10.2 Asset confirmation <span class="when">1.2, 2.1</span></h3>{fig("st_claim", "Confirmation is one of three claim fields; scope (in-scope, monitor-only, out-of-scope) and owner type (self, third-party, vendor, shared) change independently.")}</div>
    <div><h3>10.3 Risk acceptance <span class="when">4.3</span></h3>{fig("st_acceptance", "Declined is a proposed state; the plan defines request, approval and expiry. Expiry reopens the finding and notifies its owner.")}</div>
    <div><h3>10.4 Validation evidence <span class="when">4.1</span></h3>{fig("st_validation", "Results come from the department, SSC, CCCS or HackerOne. A fixed result triggers a Tracker rescan to confirm closure.")}</div>
  </div>
</section>

<section id="permissions">
  <h2>11 · Roles and permissions</h2>
  <p>Target behaviour, enforced by the API in <code>api/src/access-control.js</code>. The frontend's <code>can()</code> only decides what to show. Cells marked "to confirm" are not settled in the plan.</p>
  <div class="tbl"><table><thead><tr><th>Capability</th><th>Org user</th><th>Org admin / owner</th><th>Risk authority</th><th>gc_viewer</th><th>super_admin</th><th>Work item</th></tr></thead><tbody>{perm_rows}</tbody></table></div>
</section>

<section id="deps">
  <h2>12 · Build order</h2>
  <p>Data dependencies between work items, taken from the plan text. An arrow means the left item supplies data or structure the right item needs.</p>
  {fig("deps", "1.1 (thick outline) feeds most later items directly or indirectly. 1.2 must land before 1.5 because the shared scope policy decides what counts in rollups. 0.11 removes EASM only after weekly discovery (2.1) is live. The dotted arrow from 2.11 is optional.")}
</section>

<section id="risks">
  <h2>13 · Risks and open items for the data model</h2>
  <div class="tbl"><table><thead><tr><th>Item</th><th>What and why</th><th>Resolved by</th></tr></thead><tbody>{risk_rows}</tbody></table></div>
</section>

</article>
</div>

<script>
(() => {{
  // Diagrams shrink to fit their column, but never below 60% of natural size; past that floor the frame scrolls sideways instead.
  const MIN_SCALE = 0.6;
  const floorDiagram = (svg) => {{
    const natural = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width;
    if (!natural || svg.getAttribute('aria-roledescription') === 'sequence') return;
    svg.style.minWidth = Math.round(natural * MIN_SCALE) + 'px';
  }};
  const scan = () => document.querySelectorAll('figure.diagram svg').forEach(floorDiagram);
  new MutationObserver(scan).observe(document.body, {{ childList: true, subtree: true }});
  scan();
  const btns = document.querySelectorAll('.filters button');
  btns.forEach((b) => b.addEventListener('click', () => {{
    btns.forEach((x) => x.setAttribute('aria-pressed', x === b));
    const f = b.dataset.filter;
    document.querySelectorAll('#cat tbody tr').forEach((tr) => {{ tr.hidden = f !== 'all' && tr.dataset.state !== f; }});
  }}));
}})();
</script>
'''

OUT.write_text(PAGE)
print(OUT, len(PAGE) // 1024, "KB,", len(D), "diagrams")

# Standalone copy for opening straight from disk: the artifact viewer renders Mermaid natively, a plain browser does not.
if len(sys.argv) > 2:
    MERMAID = """<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
<script>
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  mermaid.initialize({ startOnLoad: true, theme: dark ? 'dark' : 'default', securityLevel: 'strict',
    fontFamily: '"Noto Sans", system-ui, sans-serif', flowchart: { htmlLabels: true }, sequence: { useMaxWidth: false } });
</script>"""
    standalone = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
                  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
                  + PAGE.split("<header", 1)[0] + "</head>\n<body>\n<header" + PAGE.split("<header", 1)[1]
                  + MERMAID + "\n</body>\n</html>\n")
    pathlib.Path(sys.argv[2]).write_text(standalone)
    print(sys.argv[2], len(standalone) // 1024, "KB (standalone)")
