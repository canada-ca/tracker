"""Build the Tracker CTEM system model (UML) page.

Every Mermaid block is kept as plain text here and HTML-escaped on output.
Run:  python3 -I build_uml.py <out.html> [<standalone.html>]
  <out.html>         artifact body (no doctype, head or Mermaid script; the artifact viewer renders Mermaid),
                     written to src/tracker-ctem-system-model.artifact.html
  <standalone.html>  optional; the same page wrapped in a full HTML document with the Mermaid CDN script,
                     written to tracker-ctem-system-model.html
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
    TM["Team member<br/>org user in one or more teams 1.11"]
    RA["Department risk authority<br/>riskAuthority flag, granted by owner or admin"]
    DX["Department CIO or DG<br/>exec flag, department exec mode 5.2"]
    EX["TBS executive<br/>gc_viewer, gc:read"]
    TR["TBS compliance reviewer<br/>gc_viewer with gc:review"]
    SA["Tracker operator<br/>super_admin"]
    PUB["Public"]
  end
  T(("Tracker<br/>CTEM platform"))
  OP -->|"triage, assign, rescan"| T
  TM -->|"own and team's work, next steps"| T
  RA -->|"approve risk acceptance"| T
  DX -->|"read own department scorecards"| T
  EX -->|"read scorecards and packs"| T
  TR -->|"review false positives, acceptances, overrides"| T
  SA -->|"admin, flags, health"| T
  PUB -->|"verified summaries"| T
  subgraph Partners["Second and third parties"]
    CCCS["CCCS<br/>public advisories, DMARC<br/>ObservationDeck through an aggregated pipeline 2.11, needs design"]
    SSC["SSC<br/>ASM and vuln scans<br/>through an aggregated pipeline 2.11, needs design"]
    H1["HackerOne"]
  end
  subgraph Public["Public data"]
    PDNS["Public DNS and RDAP"]
    PWEB["Public web endpoints"]
    CTL["Certificate Transparency logs"]
    PAS["Passive DNS, reverse WHOIS<br/>and passive service datasets<br/>sources open"]
    NVD["NVD, CISA KEV, EPSS"]
  end
  subgraph Mail["Published mail servers 2.26"]
    PMX["Department MX hosts, port 25"]
    SMX["Shared mail gateways<br/>SSC-run, Microsoft 365<br/>checked once per host"]
  end
  subgraph DeptSys["Department systems"]
    ITSM["ServiceNow or Jira"]
    SIEM["SIEM, STIX/TAXII and webhooks"]
  end
  NOTIFY["GC Notify"]
  REG["Central Domain Registry Service"]
  GH["GitHub ownership file"]
  COSMOS["Azure Cosmos DB<br/>DMARC aggregates"]
  T -->|"daily scans; MTA-STS, TLS-RPT and TLSA records 2.26"| PDNS
  T -->|"HTTPS, TLS; MTA-STS policy fetch 2.26"| PWEB
  T -->|"daily SMTP STARTTLS per unique MX host,<br/>stops after the TLS handshake 2.26"| PMX
  T -->|"same check, published source IP,<br/>per-host rate limit 2.26"| SMX
  T -.->|"mail TLS results, notice and routing open 2.26"| SSC
  CTL -->|"new names"| T
  PAS -->|"names, registrants, ports and banners"| T
  NVD -->|"nightly mirror"| T
  CCCS -->|"advisories; aggregated findings once the pipeline is agreed"| T
  T -->|"lookalike referrals"| CCCS
  SSC -.->|"aggregated findings, once the pipeline is agreed"| T
  T <-->|"scope, reports, status"| H1
  T -->|"TFA, alerts, digests"| NOTIFY
  T <-->|"tickets both ways"| ITSM
  T -->|"signed events, STIX/TAXII, syslog/CEF"| SIEM
  T -->|"reconcile inventory"| REG
  GH -->|"domain ownership"| T
  COSMOS -->|"DMARC summaries"| T
  PG[("PostgreSQL 1.12<br/>hosting open: managed in a Canadian region, or CloudNativePG")]
  T <-->|"all Tracker data"| PG
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  class TM,RA,DX,EX,TR,SSC,CTL,PAS,NVD,ITSM,SIEM,REG,PG,PMX,SMX future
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
  subgraph Disc["Discovery, passive only"]
    DCJ["weekly discovery CronJob 2.1<br/>Sun 02:00, one message per org"]
    DI["domain-discovery 2.1<br/>Findomain per apex, liveness"]
    CTM["ct-monitor 2.2<br/>CT logs, passive DNS, reverse WHOIS"]
    IPC["GC-attributed IP ranges 2.3<br/>domainless IP candidates"]
  end
  DCJ -->|"scans.discovery per org"| DI
  API["api"] -->|"requestDiscovery(orgId), once a week"| DI
  DI -->|"claim confirmation=candidate"| DOM[("domains + claims<br/>the anchor")]
  CTM -->|"candidate with confidence and reasons"| DOM
  IPC -->|"candidate review, then orgClaimsAsset edge"| DA
  subgraph Detect["Detectors and feeds"]
    TS["dns and web processors<br/>gc-compliance findings 1.1<br/>certificate-expiring 2.4<br/>email3 to email8 from ITSP.40.062 classes 2.26"]
    TKO["subdomain-takeover"]
    LKS["lookalike-scanner 2.7"]
    CVM["cve-matcher 2.8<br/>CPE to CVE over services and components"]
    CLD["cloud and mgmt detection 2.10"]
    ING["CCCS, SSC aggregated pipelines 2.11<br/>needs design with the partners"]
    H1P["HackerOne report pull 4.5"]
    ADV["advisory ingest 3.3"]
    LCF["leaked-credential feed 2.9<br/>CCCS first"]
  end
  subgraph MailT["Mail transport encryption 2.26, ROADMAP M1"]
    MXD["dns-scanner additions 2.26<br/>MX hosts, _mta-sts and _smtp._tls TXT,<br/>TLSA at _25._tcp of each MX host"]
    MTF["MTA-STS policy fetch 2.26<br/>HTTPS to mta-sts of the domain"]
    MTL["mail TLS check 2.26<br/>web-scanner sslyze with SMTP STARTTLS<br/>once a day per unique MX host<br/>published source IP, per-host rate limit"]
  end
  MXS["published MX hosts, port 25<br/>EHLO, STARTTLS, handshake, QUIT"]
  SHG["shared gateways, SSC-run and Microsoft 365<br/>checked once, linked to every domain"]
  MXD -->|"policy URL"| MTF
  MXD -->|"unique MX hosts"| MTL
  MTL -->|"SMTP, stops after the TLS handshake"| MXS
  MTL -->|"SMTP, stops after the TLS handshake"| SHG
  MTL -->|"protocols, ciphers, curves, certificate chain"| TS
  MXD -->|"mtaSts, tlsRpt, dane on the DNS result"| TS
  MTF -->|"policy mode, max_age, MX patterns"| TS
  PSD["passive service dataset 2.8<br/>commercial, source open"] -->|"service, linked from ip"| DA
  UCL[("untrustedCas<br/>super-admin list 2.25")]
  RMJ["cert re-match job 2.25<br/>on list change"]
  UCL -->|"read by web-processor, cached, short TTL"| TS
  API -->|"super admin: create, update, retire"| UCL
  UCL -->|"list version changed"| RMJ
  RMJ -->|"reads stored certificates"| DA
  RMJ -->|"scans.findings.untrusted-certificate, coverage"| FP
  RMJ -.->|"optional changes.cert_trust_change"| BUS
  WPF["web-processor fingerprints 1.9"] -->|"component, runs_component"| DA[("domainAssets<br/>domainsToAssets, assetLinks, orgClaimsAsset")]
  TS -->|"ip, certificate (with untrustedCa match 2.25), cloud_endpoint;<br/>service mx-host:25 with mx_for, from 1.1 (2.26)"| DA
  LKS -->|"lookalike_domain"| DA
  DA -->|"linked from"| DOM
  AT["auto-tagger 1.10<br/>tagRules"] -->|"system tag assignments"| DOM
  Detect -->|"scans.findings.*: guidanceTag, endpoint, evidence.observed, never tag text"| FP["findings-processor<br/>dedupe, coverage, auto-resolve 1.1"]
  FP -->|"new or changed finding"| EN["finding-enrichment 3.1<br/>KEV, EPSS, NVD, risk score 3.2"]
  EN -->|"writes"| FND[("findings<br/>gc-compliance | threat-exposure<br/>per-org overlay orgs[]")]
  AF[("additionalFindings<br/>interim view until 1.1")] -.->|"moved into findings in 1.1"| FND
  MIR["nightly mirrors<br/>NVD, KEV, EPSS, EOL"] -->|"writes"| CAT[("cveCatalog")]
  CAT -->|"reads"| EN
  CAT -->|"reads"| CVM
  GCAT[("guidance catalogue<br/>services/guidance/guidance.json<br/>tags and threat entries")]
  GCAT -->|"Finding.guidance at read time, reader's language"| API
  GCAT -->|"requirementLevel, countsFrom"| TS
  FP -->|"findings.events.*, none for backfilled"| BUS{{"NATS event stream"}}
  API -->|"lifecycle mutations publish findings.events.*"| BUS
  PROC["processors and detect-decay 2.5"] -->|"changes.*"| BUS
  BUS --> WHD["webhook-dispatcher 4.4<br/>HMAC, retries"]
  BUS --> ITC["ServiceNow and Jira connectors 4.4"]
  BUS --> STX["STIX/TAXII feed and SIEM export 4.4"]
  BUS --> NTF["Notify alerts and digests 2.5, 4.2<br/>team members or team contact 1.11"]
  BUS --> H1S["HackerOne status push 4.5"]
  BUS --> CHG[("changeEvents<br/>13 months")]
  LCJ["lifecycle job 1.1<br/>webPhase, phase, purgeOverdueAt 2.16<br/>default team 1.11"] -->|"reads open gc-compliance findings"| FND
  LCJ -->|"writes webPhase and phase"| DOM
  LCJ -->|"reads claims.owner team"| TMS[("teams 1.11<br/>members on affiliations.teamIds")]
  LCJ -->|"orgs[].assignee.team on new findings"| FND
  LCJ -->|"findings.events.assigned"| BUS
  NXS["grouped next steps 1.8, in the API<br/>open gc-compliance findings by guidanceTag<br/>ordered by compliance impact, then risk"]
  NXS -->|"reads open gc-compliance findings, owner, riskScore"| FND
  NXS -->|"reads webPhase, phase"| DOM
  OUI["Operator UI<br/>Overview and asset Overview"] -->|"nextSteps for org, team or domain"| NXS
  NXS -->|"plain-language names and fixes"| GCAT
  SLA["SLA job 4.2"] -->|"findings.events.sla_breach"| BUS
  EXP["acceptance expiry job 4.3<br/>reviewAt reminders"] -->|"reopens expired, fresh SLA"| FND
  TBQ[("TBS review queue 1.3, 4.3")]
  API -->|"false positives, acceptances, overrides, controls"| TBQ
  TBQ -->|"gc:review decisions"| FND
  SUM["summaries 1.5, 1.8, 1.9, 5.1"] -->|"reads"| FND
  SUM -->|"reads webPhase, phase, reachability, tags"| DOM
  SUM -->|"writes"| SC[("orgScorecards<br/>chartSummaries")]
  SUM -->|"reads runs_component for in-scope web domains"| DA
  SUM -->|"daily, per org and GC-wide"| CRU[("componentRollups 1.9, name proposed<br/>per product with category,<br/>plus not identified")]
  API -->|"reads rollups only for exec"| SC
  API -->|"componentRollup 1.9<br/>org:read, or gc:read or super admin for GC"| CRU
  API -->|"patchList, components 1.9"| DA
  RPT["report renderer 5.3"] -->|"reads"| SC
  ITC <-->|"tickets"| ITSM["Department ITSM"]
  WHD -->|"POST"| SIEM["Department SIEM"]
  STX -->|"feed, syslog/CEF, Sentinel, Splunk"| SIEM
  subgraph PGS["PostgreSQL 1.12: tables and join tables"]
    DOM
    DA
    FND
    TMS
    UCL
    CAT
    TBQ
    CHG
    SC
    CRU
  end
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  classDef optional stroke-dasharray:3 3,opacity:0.65
  class DCJ,CTM,IPC,LKS,CVM,PSD,CLD,H1P,ADV,LCF,UCL,RMJ,EN,MIR,CAT,GCAT,BUS,WHD,ITC,STX,NTF,H1S,CHG,LCJ,SLA,EXP,TBQ,RPT,SC,FND,DA,WPF,AT,TMS,NXS,OUI,MXD,MTF,MTL,MXS,SHG,CRU future
  class ING,AF optional
"""

D["comp_data"] = r"""
flowchart LR
  API["api, Node<br/>SQL through one query library<br/>library proposed, not chosen"]
  PY["Python services and scanners<br/>processors, summaries, detect-decay,<br/>cvd-enrollment, update-selectors<br/>psycopg, proposed"]
  GO["findings-processor, Go<br/>pgx, proposed"]
  MIG["database-migration<br/>SQL migration tool, proposed"]
  subgraph PGS["PostgreSQL 1.12"]
    TBL[("tables and join tables<br/>B1 and DATA_MODEL.md")]
    JSN["JSONB for scan payloads and evidence"]
    PRT["partitioned tables for scan results,<br/>rollups and change events"]
    REC["recursive queries for graph traversals<br/>domain to IP to service, 5.5 chokepoints"]
    FTS["full-text search and pg_trgm<br/>domain, organization, user and audit search"]
    RLS["row-level security keyed on org<br/>defence in depth; the API still checks every permission"]
  end
  API -->|"reads and writes"| TBL
  PY -->|"reads and writes"| TBL
  GO -->|"upserts findings"| TBL
  MIG -->|"schema changes, staging first 0.16"| TBL
  TBL --- JSN
  TBL --- PRT
  TBL --- REC
  TBL --- FTS
  TBL --- RLS
  HOST{"Gate before 1.1: hosting"}
  HOST -.->|"option"| MAN["managed, Canadian region<br/>Cloud SQL or AlloyDB on GCP,<br/>Azure Database for PostgreSQL"]
  HOST -.->|"option"| CNP["CloudNativePG operator<br/>on Tracker's own clusters"]
  MAN -.-> PGS
  CNP -.-> PGS
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  class API,PY,GO,MIG,TBL,JSN,PRT,REC,FTS,RLS,HOST,MAN,CNP future
"""

D["deploy"] = r"""
flowchart LR
  PR["pull request merged to master"] --> CI["CI builds images<br/>from master"]
  CI --> IMG[("image registry")]
  IMG -->|"newest master images"| IA["Flux image automation<br/>k8s/clusters/auto-image-update"]
  subgraph Repo["Git, master branch"]
    BASE["k8s/apps/bases<br/>shared manifests, no environment tags"]
    STO["k8s/apps/overlays/staging<br/>image tags written by automation"]
    PRO["k8s/apps/overlays/production<br/>pinned image tags"]
  end
  IA -->|"commits tag bumps"| STO
  BASE --> STO
  BASE --> PRO
  subgraph STG["Staging cluster, the dev deployment"]
    SAPP["full production service set plus new services<br/>feature flags on for testing 1.7"]
    SDIS["dispatcher scans the bounded domain set only"]
    SMIG["database migrations run here first"]
    SDB[("own database<br/>synthetic orgs and users<br/>bounded set of real public domains")]
    SEXT["GC Notify test keys<br/>no HackerOne or partner writes<br/>ITSM connectors on sandboxes"]
  end
  STO -->|"Flux sync"| SAPP
  SAPP --> SDB
  SDIS --> SDB
  SMIG --> SDB
  SAPP --> SEXT
  SAPP --> CHK{"promotion checks, proposed<br/>API and frontend end-to-end smoke tests pass<br/>migrations succeed<br/>no new error-rate alarm for one business day"}
  CHK -->|"promotion pull request, by hand or<br/>proposed on a schedule with staging's tags"| PRO
  subgraph PRD["Production cluster"]
    PAPP["production services"]
    PMIG["database migrations run on promotion"]
    PDB[("production database")]
  end
  PRO -->|"Flux sync"| PAPP
  PAPP --> PDB
  PMIG --> PDB
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  class STO,PRO,SAPP,SDIS,SMIG,SDB,SEXT,CHK,PMIG future
"""

D["migration_pg"] = r"""
flowchart LR
  HOST{"Gate before 1.1<br/>choose PostgreSQL hosting"}
  HOST --> PG[("PostgreSQL<br/>collection becomes a table,<br/>edge collection a join table")]
  NEW["1.1 tables built in PostgreSQL<br/>from the start: findings, domainAssets,<br/>domainsToAssets, assetLinks"] --> PG
  ADB[("ArangoDB 3.12.3 today<br/>kube-arangodb operator<br/>collections, edges, search views")]
  ADB -->|"one-off ETL per collection"| ETL["ETL job per collection"]
  ETL -->|"writes"| PG
  ETL --> PAR{"parity checks per collection<br/>row counts and spot checks"}
  PAR -->|"mismatch"| ETL
  PAR -->|"match"| CUT["cut over one service at a time<br/>behind a feature flag"]
  CUT -->|"service now reads and writes"| PG
  CUT -->|"until the last service moves"| RO["ArangoDB read-only"]
  RO -->|"last service moved"| RM["remove kube-arangodb operator<br/>and ArangoDB backups"]
  STG["staging first 0.16<br/>every step runs in staging,<br/>then in production on promotion"] -.-> ETL
  STG -.-> CUT
  LT["load tests at 7-year volume<br/>findings queue and rollups"] -.-> CUT
  classDef future stroke:#E65225,stroke-width:2px,stroke-dasharray:6 4
  classDef suspended stroke-dasharray:3 3,opacity:0.65
  class HOST,PG,NEW,ETL,PAR,CUT,STG,LT future
  class RO,RM suspended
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
    <<table>>
    +String primaryEmailDomain
  }
  class claims {
    <<join table>>
    +Confirmation confirmation
    +Scope scope
    +OwnerType ownerType
    +Criticality criticality
    +Owner owner
    +Vendor vendor
    +Discovery discovery
    +Object registry
    +String reviewer
    +String reason
    +Date stateChangedAt
    +List~TagAssignment~ tags
  }
  class orgClaimsAsset {
    <<join table, 2.3>>
    +Confirmation confirmation
    +Scope scope
    +OwnerType ownerType
    +Criticality criticality
    +Owner owner
    +Discovery discovery
  }
  class Owner {
    <<embedded, 1.2, 1.11>>
    +String user
    +String team
    +String contact
  }
  class Team {
    <<table · teams, 1.11>>
  }
  class domains {
    <<table · anchor>>
    +String domain
    +Object status
    +String phase
    +WebPhase webPhase
    +Reachability reachability
    +String businessService
    +String dataClassification
    +CompensatingControl compensatingControl
    +Object registration
    +Object edgeProvider
    +Date lastActiveAt
    +List~TagAssignment~ systemTags
    +Float riskScore
  }
  class Reachability {
    <<embedded, 1.2>>
    +String value effective
    +SystemValue system
    +Override override
  }
  class SystemValue {
    <<embedded>>
    +String value public|internal|unknown
    +String reason
    +Date setAt
  }
  class Override {
    <<embedded>>
    +String value
    +String reason
    +String setBy
    +Date setAt
    +TbsReview tbsReview
  }
  class CompensatingControl {
    <<embedded>>
    +String kind
    +String description
    +String setBy
    +Date setAt
    +TbsReview tbsReview
  }
  class domainsToAssets {
    <<join table>>
    +Relation relation
    +String source
    +Object evidence
    +Date firstSeen
    +Date lastSeen
  }
  class domainAssets {
    <<table>>
    +String key natural key
    +DomainAssetType type
    +Date firstSeen
    +Date lastSeen
  }
  class assetLinks {
    <<join table>>
    +String relation
  }
  class IpAsset {
    +String ip
    +String asn
    +String provider
    +String country
  }
  class CertificateAsset {
    +String fingerprint
    +String issuer
    +Date notAfter
    +List sans
    +List publicKey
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
    <<table>>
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
  class ServiceAsset {
    <<passive dataset 2.8, mx-host:25 2.26>>
    +String ipPort
    +String banner
    +String product
    +String version
    +String cpe
    +String role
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
    mx_for 2.26
  }
  organizations "1" --> "*" claims : org
  claims "*" --> "1" domains : domain
  organizations "1" --> "*" orgClaimsAsset : org
  orgClaimsAsset "*" --> "1" domainAssets : asset, domainless IP
  claims *-- Owner
  orgClaimsAsset *-- Owner
  Owner ..> Team : team, same org
  domains *-- Reachability
  Reachability *-- SystemValue
  Reachability *-- Override
  domains *-- CompensatingControl
  domains "1" --> "*" domainsToAssets : domain
  domainsToAssets "*" --> "1" domainAssets : asset
  domainsToAssets ..> Relation
  domainAssets "1" --> "*" assetLinks : from asset
  assetLinks "*" --> "1" domainAssets : to asset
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
"""

D["dm_target_mail"] = r"""
classDiagram
  direction LR
  class domains {
    <<table>>
  }
  class dns {
    <<table · DNS scan result>>
    +Object mxRecords
    +Boolean zoneDnssecEnabled
    +MtaSts mtaSts
    +TlsRpt tlsRpt
    +Dane dane
    +List~MailTlsResult~ mailTls until 1.1
  }
  class MtaSts {
    <<embedded, 2.26>>
    +String mode enforce|testing|none
    +Int maxAge
    +List mxPatterns
    +Date fetchedAt
  }
  class TlsRpt {
    <<embedded, 2.26, neutral tag only>>
    +List rua
  }
  class Dane {
    <<embedded, 2.26>>
    +List tlsa
    +Boolean matches
  }
  class domainsToAssets {
    <<join table>>
    +Relation relation mx_for
    +String source
    +Date firstSeen
    +Date lastSeen
  }
  class MxHostAsset {
    <<domainAssets type=service, from 1.1>>
    +String key mx-host:25
    +String host
    +Int port 25
    +MailTlsResult scanData
  }
  class MailTlsResult {
    <<embedded, one per MX host per day>>
    +String host
    +Boolean starttlsOffered
    +List protocols
    +List cipherClasses ITSP.40.062
    +List curves
    +Object certificateChain
    +Boolean certificateValid
    +Date checkedAt
  }
  class MailTransportTag {
    <<guidance tags, B7, recommended>>
    email3 no STARTTLS
    email4 TLS below 1.2 or ciphers outside ITSP.40.062
    email5 certificate expired, untrusted or wrong host
    email6 no MTA-STS or DANE
    email7 MTA-STS testing, unreachable or MX not listed
    email8 DANE does not match the certificate
  }
  domains "1" --> "*" dns : latest DNS scans
  dns *-- MtaSts
  dns *-- TlsRpt
  dns *-- Dane
  dns *-- MailTlsResult : mailTls, until 1.1
  domains "1" --> "*" domainsToAssets : domain
  domainsToAssets "*" --> "1" MxHostAsset : shared host stored once
  MxHostAsset *-- MailTlsResult : scan data, from 1.1
  MailTlsResult ..> MailTransportTag : email3 to email5
  MtaSts ..> MailTransportTag : email6, email7
  Dane ..> MailTransportTag : email6, email8, valid only if DNSSEC-signed
"""

D["dm_target_findings"] = r"""
classDiagram
  direction TB
  class Finding {
    <<table · findings, B1>>
    +String findingKey
    +String domain
    +String domainAsset
    +Category category
    +String type
    +String guidanceTag
    +String source
    +String detector
    +Endpoint endpoint
    +String subject
    +Evidence evidence
    +Confidence confidence
    +Severity severity
    +SeveritySource severitySource
    +Date firstSeen
    +Date lastSeen
    +Int occurrenceCount
    +Status status
    +List~StatusInterval~ statusHistory
    +Date resolvedAt
    +Resolution resolution
    +Int consecutiveMisses
    +Boolean backfilled
    +TbsReview falsePositiveReview
    +List~OrgOverlay~ orgs
    +Validation validation
    +Enrichment enrichment
    +CveDetails cve
    +Date purgeOverdueAt
    +ExternalRefs externalRefs
    +Boolean restricted
  }
  class GuidanceTag {
    <<reference data · guidance.json>>
    +String tagId
    +String kind tag|threat entry
    +String requirement
    +RequirementLevel requirementLevel
    +Date countsFrom
    +Severity defaultSeverity
    +String control
    +RoadmapStep roadmapStep
    +String replacedBy
    +Date retiredAt
    +String findingType
    +Object en name, guidance, nextSteps, links
    +Object fr name, guidance, nextSteps, links
  }
  class RequirementLevel {
    <<enumeration>>
    required
    recommended
    informational
  }
  class Category {
    <<enumeration>>
    gc-compliance
    threat-exposure
  }
  class Status {
    <<enumeration>>
    open
    in_progress
    resolved
    accepted
    false_positive
  }
  class Resolution {
    <<enumeration>>
    rescan
    feed
    manual
    tag-retired
  }
  class Endpoint {
    <<embedded>>
    +String host
    +String ip
    +Int port
  }
  class Evidence {
    <<embedded>>
    +String host
    +String url
    +Int port
    +String observed
    +String proof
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
  class StatusInterval {
    <<embedded>>
    +Date openedAt
    +Date closedAt
    +Resolution resolution
    +List changes
  }
  class OrgOverlay {
    <<embedded, one per claiming org>>
    +String org
    +Criticality criticality
    +Assignee assignee
    +Date dueDate
    +DueDateOverride dueDateOverride
    +String slaClass
    +Acceptance acceptance
    +Float riskScore
    +List riskFactors
  }
  class Assignee {
    <<embedded, 1.11>>
    +String user
    +String team
  }
  class DueDateOverride {
    <<embedded>>
    +Date date
    +String reason
    +String setBy
  }
  class Acceptance {
    <<embedded>>
    +String reason
    +String compensatingControls
    +String requestedBy
    +String approvedBy
    +String approverAuthority
    +Date approvedAt
    +Date expiresAt
    +Date reviewAt
    +TbsReview tbsReview
  }
  class TbsReview {
    <<embedded, 1.3>>
    +String state pending|approved|rejected|not_required
    +String reviewedBy
    +Date reviewedAt
    +String reason
  }
  class Validation {
    <<embedded, shape open>>
    +String source
    +String result confirmed|not-reproducible|fixed
    +Object evidence
    +Date testedAt
    +String recordedBy
  }
  class Enrichment {
    <<embedded>>
    +Boolean kev
    +Date kevDueDate
    +Float epss
    +Float epssPercentile
    +Boolean exploitAvailable
    +Boolean fixAvailable
  }
  class CveDetails {
    <<embedded>>
    +String cveId
    +Float cvss
    +String cwe
    +String matchConfidence
  }
  class ExternalRefs {
    <<embedded>>
    +Object hackerone
    +List itsm
    +Object cccsReferral
  }
  class domains {
    <<table>>
  }
  class domainAssets {
    <<table>>
  }
  class tbsReviewItems {
    <<table, name proposed>>
    +String itemType
    +String state
    +String organization
    +String domain
    +String finding
    +String submittedBy
    +Date submittedAt
    +String departmentReason
  }
  Finding "*" --> "1" domains : domain
  Finding "*" ..> "0..1" domainAssets : domainAsset
  Finding "*" ..> "1" GuidanceTag : guidanceTag, never copied
  GuidanceTag ..> RequirementLevel
  Finding ..> Category
  Finding ..> Status
  Finding ..> Resolution
  Finding *-- Endpoint
  Finding *-- Evidence
  Evidence ..> UntrustedCertificateEvidence : type untrusted-certificate
  Finding *-- StatusInterval
  Finding *-- OrgOverlay
  OrgOverlay *-- Assignee
  OrgOverlay *-- DueDateOverride
  OrgOverlay *-- Acceptance
  Acceptance *-- TbsReview
  Finding *-- TbsReview : falsePositiveReview
  TbsReview ..> tbsReviewItems : queue item
  Finding *-- Validation
  Finding *-- Enrichment
  Finding *-- CveDetails
  Finding *-- ExternalRefs
"""

D["dm_target_workflow"] = r"""
classDiagram
  direction LR
  class Finding {
    <<table>>
  }
  class organizations {
    <<table>>
  }
  class users {
    <<table>>
    +Preferences preferences
    +Boolean gcViewer flag or TBS affiliation, open
    +Boolean gcReview granted by super admin
  }
  class affiliations {
    <<join table>>
    +String permission
    +Boolean riskAuthority
    +String riskAuthorityGrantedBy owner or admin, never self
    +Boolean execAccess department exec mode 5.2
    +Boolean orgSensitive restricted types, storage open
    +List teamIds 1.11, teams in this org only
  }
  class Preferences {
    <<embedded, 0.8, B3>>
    +String colorMode light|dark
    +String viewMode tabbed|scroll
    +String density comfortable|compact
    +Boolean showTechnical off by default
  }
  class Team {
    <<table · teams, 1.11>>
    +String organization
    +String name
    +String description
    +String contactEmail optional
    +String createdBy
  }
  class findingComments {
    <<table>>
    +String finding
    +String author
    +String body
    +Date createdAt
  }
  class slaPolicies {
    <<table>>
    +String organization
    +Object targetsBySeverity VMG C.6 seed, provisional
    +Object gcBaseline
  }
  class tags {
    <<table>>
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
    <<table>>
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
    <<table>>
    +String advisoryId
    +Object title
    +Date issued
    +List products
    +Object versionRanges
    +String link
  }
  class advisoryFindings {
    <<join table>>
  }
  class cveCatalog {
    <<table>>
    +String cve
    +Float cvss
    +String cwe
    +Boolean kev
    +Float epss
    +Boolean fixAvailable
  }
  class changeEvents {
    <<table>>
    +String asset
    +String type
    +Object before
    +Object after
    +Date at
  }
  class savedViews {
    <<table>>
    +String owner
    +String scope
    +Object filter
    +Boolean shared
    +Boolean campaign
  }
  class dashboards {
    <<table>>
  }
  class reportSchedules {
    <<table>>
  }
  organizations "1" --> "*" affiliations : org
  affiliations "*" --> "1" users : user
  users *-- Preferences
  organizations "1" --> "*" Team : org
  affiliations "*" ..> "*" Team : teamIds, a user can be in several
  TagAssignment ..> tags : on domains.systemTags and claims.tags
  tagRules ..> tags : applies
  tags ..> TagCategory
  organizations "1" --> "1" slaPolicies
  Finding "1" --> "*" findingComments
  advisories "1" --> "*" advisoryFindings : advisory
  advisoryFindings --> Finding : finding
  Finding ..> cveCatalog : enriched from
  users "1" --> "*" savedViews
  users "1" --> "*" dashboards
  savedViews "1" --> "*" reportSchedules
"""

D["dm_target_platform"] = r"""
classDiagram
  direction LR
  class organizations {
    <<table>>
  }
  class apiTokens {
    <<table>>
    +String organization
    +String tokenHash
    +List scopes
    +Date expiresAt
  }
  class webhooks {
    <<table>>
    +String organization
    +String url
    +String secretHash
    +List eventFilter
  }
  class integrations {
    <<table>>
    +String organization
    +IntegrationType type
    +Object config
    +String language EN|FR, ticket content
    +Boolean restrictedApproved
    +String credentialRef
    +String agreementRef
  }
  class IntegrationType {
    <<enumeration>>
    servicenow
    jira
    stix_taxii
    syslog_cef
    sentinel
    splunk
  }
  class sourceAgreements {
    <<table>>
    +String partner
    +String agreementRef
    +String classification
    +String aggregationLevel 2.11
    +String dataScope
    +Date reviewDate
  }
  class scanRuns {
    <<table>>
    +String component
    +String organization
    +Object counts
    +Date startedAt
    +Int failures
    +Int queueDepth
  }
  class featureFlags {
    <<table>>
    +String key
    +Object audience
  }
  class banners {
    <<table>>
    +Object text
    +String severity
    +Object audience
    +Date start
    +Date end
    +String advisory
  }
  class orgScorecards {
    <<table>>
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
    +Object findingCountsByType
    +Int acceptedRisk own column
    +Object mttrMedianBySeverity
    +Float slaCompliance closed by due date
    +Float exposureScore formula open
    +Object peerBenchmark 5.2
    +Boolean agentOfParliament labelled
  }
  class componentRollups {
    <<table, 1.9, name proposed>>
    +Date date
    +String scope org|gc
    +String organization null for gc
    +Int inScopeWebDomains denominator
    +Int notIdentified
    +List~ProductShare~ products
  }
  class ProductShare {
    <<embedded>>
    +String product
    +ComponentCategory category
    +Int domainCount
    +Float share of in-scope web domains
    +Int versionsSeen
  }
  class ComponentCategory {
    <<enumeration>>
    platform
    web_server
    content_management
  }
  organizations "1" --> "*" apiTokens
  organizations "1" --> "*" webhooks
  organizations "1" --> "*" integrations
  integrations ..> IntegrationType
  organizations "1" --> "*" orgScorecards : daily, confirmed and in-scope domains only
  organizations "1" --> "*" componentRollups : daily, plus one GC-wide row per day
  componentRollups *-- ProductShare
  ProductShare ..> ComponentCategory
"""

D["migration"] = r"""
flowchart LR
  DOM["domains"] -->|"1.1 stays the anchor, no move"| DOMA["domains + reachability 1.2<br/>+ webPhase 1.8 + systemTags 1.10"]
  NT["domains.negativeTags"] -->|"1.1 backfill, backfilled=true, no events, SLA from migration date"| GCF["findings category=gc-compliance<br/>guidanceTag per negative tag"]
  AS["claims.assetState<br/>5 values"] -->|"1.2 split"| AS3["claims.confirmation<br/>+ scope + ownerType"]
  AF["additionalFindings<br/>2 shapes, interim view until 1.1"] -->|"0.2 archive EASM shape"| AUD2["archived, then deleted"]
  AF -->|"1.1 move takeovers, confidence unchanged"| FN["findings category=gc-compliance<br/>guidanceTag dns5 or dns6"]
  AFV["additional-findings API and AdditionalFindingsList"] -->|"1.1 replaced by Exposures on findings"| GONE2["removed"]
  IC["domains.ignoredCves, cveDetected"] -->|"0.11 archive"| AUD["auditLogs, then removed"]
  SEC["orgDetails sector and zone"] -->|"0.10"| GONE["removed, no grouping of departments"]
  TG["tags ownership global, org, pending"] -->|"1.10 merge after review"| TGS["shared tags with category"]
  LBL["DomainTagLabel enum<br/>nxdomain, powered-by-php"] -->|"1.10"| STG["system tags"]
  TIER["TieredSummaries, Tier 1 to 3"] -->|"1.8"| RM["web roadmap webPhase<br/>+ DMARC phases"]
  EASM["EASM jobs, subject, credentials"] -->|"0.11, removed outright, no side-by-side run"| DEL["deleted"]
  EAD["domains EASM added"] -->|"0.11"| EAC["stay claimed, discovery.origin tbs-discovered, source easm"]
  RCH["no reachability today"] -->|"1.2"| RCH2["domains.reachability<br/>system value and override kept apart"]
  ABT["ABTestWrapper insideUser"] -->|"1.7"| FF["featureFlags"]
  BAN["banners hardcoded in App.js"] -->|"1.7"| BN["banners"]
  HE["hasEntrustCertificate flag"] -->|"2.4"| CERT["domainAssets type=certificate<br/>+ certificate-expiring, ssl10, untrusted-certificate findings"]
  PHP["php_detection.py, AL26-026 hardcoded"] -->|"1.9"| CMP["domainAssets type=component<br/>+ runs_component"]
  PHP -->|"3.3"| ADV["advisories"]
  KQ["CPE matching in kusto_client.py"] -->|"2.8"| MAT["shared CPE to CVE matcher"]
  FAV["favourites"] -->|"B6"| WAT["watch list"]
  REG["dns.registration 0.4"] -->|"copied"| REGA["registration on the domain"]
  ACOL["ArangoDB collections and edge collections"] -->|"1.12 one ETL per collection, parity checks, staging first"| PGT["PostgreSQL tables and join tables, see 8.2"]
  SRCH["search views domainSearch, organizationSearch,<br/>userSearch, auditLogSearch"] -->|"1.12"| FTS["full-text search and pg_trgm"]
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
  Note over FE,API: Target 0.8 and 1.3, findMe returns roles per org (with riskAuthority and execAccess), gc:read and gc:review. The UI calls can() to choose views. The API still checks every resolver.
"""

D["seq_rescan"] = r"""
sequenceDiagram
  autonumber
  actor OP as Operator
  participant FE as Operator UI
  participant API as API
  participant DB as PostgreSQL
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
  participant DB as PostgreSQL
  participant EV as findings.events stream
  actor OP as Operator
  participant API as API
  participant GC as guidance catalogue
  Note over DET,N: dns-processor and web-processor publish each negative required or recommended tag as a gc-compliance finding
  DET->>N: scans.findings event with guidanceTag, endpoint and evidence.observed, never tag text
  DET->>N: coverage message, the checks the run covered
  N->>FP: pull, explicit ack, max 10 deliveries
  FP->>DB: look up finding by findingKey
  alt new finding
    FP->>EN: enrich
    EN->>DB: read cveCatalog, each claiming org's criticality, domain reachability
    EN->>DB: insert finding, status open, orgs[] overlay with dueDate, slaClass, riskScore
    FP->>EV: findings.events.created
  else seen before
    FP->>DB: update lastSeen, occurrenceCount plus 1, consecutiveMisses 0
    opt finding was resolved
      FP->>DB: same row back to open, firstSeen kept, new statusHistory interval
      FP->>EV: findings.events.reopened
    end
  end
  Note over FP,DB: When a run ends, each finding it covered but did not see gets consecutiveMisses plus 1
  opt second consecutive covered miss
    FP->>DB: status resolved, resolution rescan, resolvedAt now
    FP->>EV: findings.events.resolved
  end
  Note over FP,EV: Backfilled findings (1.1 migration) fire no events and are left out of MTTR
  Note over EN,DB: Nightly NVD, KEV and EPSS mirrors re-enrich open findings. A criticality or reachability change re-scores the domain's findings.
  OP->>API: findings query, Exposures table or drawer
  API->>DB: read findings, filtered by permission, restricted types need org:sensitive
  API->>GC: resolve Finding.guidance by guidanceTag, in the reader's language
  API-->>OP: findings with name, guidance, next steps, links, requirement and level
"""

D["seq_discovery"] = r"""
sequenceDiagram
  autonumber
  participant CJ as Weekly CronJob, Sun 02:00
  participant N as NATS SCANS
  participant DI as domain-discovery
  participant CT as ct-monitor
  participant DB as PostgreSQL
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
  participant DB as PostgreSQL
  participant EV as findings.events stream
  participant NT as Notify alerts
  participant WH as webhook-dispatcher
  participant IC as ITSM connector
  participant SN as ServiceNow or Jira
  participant SX as STIX/TAXII and SIEM export
  participant SJ as SLA job
  Note over API,DB: dueDate is set by the system from the org's slaPolicies and severity. A KEV due date wins when earlier. SLAs apply to both categories.
  SL->>API: assignFindings
  API->>DB: orgs[].assignee for this org, auditLogs
  API->>EV: findings.events.assigned
  EV->>NT: assigned-to-you email
  EV->>WH: signed POST, HMAC, retries
  EV->>SX: same events, restricted types only if approved
  opt operator overrides the due date
    SL->>API: overrideDueDate with a reason
    API->>DB: orgs[].dueDateOverride date, reason, setBy, auditLogs
  end
  SL->>API: open ticket, bulk action
  API->>IC: create ticket
  IC->>SN: title, guidance and links from the guidance entry in the integration language, evidence and due date from the finding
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
  participant DB as PostgreSQL
  participant NT as GC Notify
  participant TQ as TBS review queue
  participant EX as Expiry job
  M->>API: requestAcceptance with reason and compensating controls
  API->>DB: orgs[].acceptance requested, requestedBy, auditLogs
  API->>NT: notify the org's risk authorities
  RA->>API: approveAcceptance
  API->>DB: check affiliations.riskAuthority in this org, granted by an owner or admin
  alt approver holds authority and is not the requester
    API->>DB: status accepted, approvedBy, approverAuthority, approvedAt
    API->>DB: expiresAt at most 12 months after approvedAt, reviewAt set
    opt gc-compliance finding
      API->>TQ: acceptance item, tbsReview pending, finding still counts
    end
  else gc_viewer, super_admin, requester or no authority
    API-->>RA: forbidden
  end
  EX->>DB: daily, acceptances near reviewAt
  EX->>NT: review reminder before expiry
  EX->>DB: daily, acceptances past expiresAt
  EX->>DB: status open, fresh SLA from the reopen date
  EX->>NT: notify owner and approver
  Note over DB: An accepted finding still auto-resolves when two covering scans no longer see it
"""

D["seq_h1"] = r"""
sequenceDiagram
  autonumber
  participant CV as cvd-enrollment 03:00
  participant DB as PostgreSQL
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
  participant CC as CCCS pipeline, once agreed
  participant SC as SSC pipeline, once agreed
  participant N as NATS SCANS
  participant FP as findings-processor
  participant DB as PostgreSQL
  actor OP as Operator
  participant API as API
  Note over CC,SC: Needs design with CCCS and SSC (2.11): aggregation level, classification, delivery, matching, overlap, lifecycle, access and agreement
  opt pipeline agreed, recorded in sourceAgreements with its classification and aggregation level
    CC->>N: scans.findings source=cccs at the agreed aggregation level, unknown names as discovery candidates
    SC->>N: scans.findings source=ssc at the agreed aggregation level
    N->>FP: pull
    FP->>DB: match hostnames to domains and IPs to ip assets
    FP->>DB: upsert findings, the dedupe key includes source
  end
  OP->>API: recordValidation with result and evidence, or a reference for Protected B reports
  API->>DB: findings.validation source, result, evidence, testedAt, recordedBy
  alt result is fixed, a validation result and not a status
    API->>N: scans.requests_priority, rescans confirm closure and resolve the finding
  else result is confirmed
    API->>DB: confidence confirmed, risk re-scored
  end
"""

D["seq_exec"] = r"""
sequenceDiagram
  autonumber
  participant SU as summaries 08:00
  participant DB as PostgreSQL
  actor EX as TBS executive
  participant FE as Exec UI
  participant API as API
  SU->>DB: read domains, claims with scope policy, findings, latest scans
  SU->>SU: count only confirmed, in-scope domains and their derived assets
  SU->>SU: accepted findings in their own column, TBS-reviewed false positives and acceptances stop counting
  SU->>SU: MTTR is the median, false positives, backfilled and tag-retired left out. SLA % is the share closed by the due date
  SU->>DB: write orgScorecards per org per day, full web and email compliance, phase mix, counts by type
  SU->>DB: split every measure by finding category and reachability, counts by reportable tag
  SU->>DB: write chartSummaries
  EX->>FE: open GC overview
  FE->>API: gcSummary and gcScorecards with scope, reachability, tags, period
  API->>API: require gc:read
  API->>DB: read precomputed rollups only
  API-->>FE: KPIs, trends, ranking, Agents of Parliament labelled
  EX->>FE: select a department
  FE->>API: organization queries, read-only
  API->>API: gc:read covers every verified org, no mutations
  opt restricted finding opened
    API->>DB: auditLogs, gc:read sees restricted findings in full
  end
  API-->>FE: data, the UI hides actions
  Note over FE,API: Department exec mode (5.2) serves the same screens scoped to one org, for affiliations with execAccess
"""

D["seq_reports"] = r"""
sequenceDiagram
  autonumber
  actor RQ as Exec or org member
  participant API as API
  participant RR as Report renderer
  participant DB as PostgreSQL
  participant FS as File storage, to be chosen
  participant SR as Scheduled report runner
  participant NT as GC Notify
  RQ->>API: generateReport, BRIEFING or RCP_EVIDENCE or ORG, scope, period
  API->>API: BRIEFING needs gc:read, RCP evidence needs org membership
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
  participant DB as PostgreSQL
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
  participant DB as PostgreSQL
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
  API->>DB: join runs_component rows in domainsToAssets back to domains, scoped by permission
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
  participant DB as PostgreSQL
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
  Note over FP,DB: Covering scans that no longer see a match resolve the finding under the 1.1 rule (two consecutive misses). Replacing the certificate resolves it.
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

D["seq_tbs_review"] = r"""
sequenceDiagram
  autonumber
  actor OA as Org admin
  participant API as API
  participant DB as PostgreSQL
  participant EV as findings.events stream
  actor TR as TBS reviewer, gc:review
  participant LC as lifecycle job
  participant SU as summaries
  OA->>API: updateFindingStatus false_positive on a gc-compliance finding
  API->>DB: status false_positive, falsePositiveReview pending, auditLogs
  API->>DB: tbsReviewItems entry, itemType FALSE_POSITIVE
  API->>EV: findings.events.false_positive with detector, evidence and domain
  Note over OA,DB: Acceptances on gc-compliance findings (4.3), reachability overrides and compensating controls (1.2) enter the same queue. Threat-exposure changes are NOT_REQUIRED.
  SU->>DB: daily rollup, pending items still count against the department
  TR->>API: tbsReviewQueue, PENDING by default
  API->>API: require gc:review, granted by super admins
  TR->>API: decideTbsReviews APPROVE or REJECT, with a reason
  API->>DB: TbsReview state, reviewedBy, reviewedAt, reason, auditLogs
  alt approved
    LC->>DB: recompute webPhase and phase without the finding
    SU->>DB: next rollup leaves it out of compliance numbers
  else rejected
    API->>DB: numbers unchanged, the department is told and can resubmit
  end
"""

D["seq_team"] = r"""
sequenceDiagram
  autonumber
  participant DET as Any detector
  participant N as NATS SCANS
  participant FP as findings-processor
  participant LC as lifecycle job
  participant DB as PostgreSQL
  participant EV as findings.events stream
  participant NT as Notify alerts
  actor TM as Team members
  actor SL as Security lead
  participant API as API
  DET->>N: scans.findings event for a domain
  N->>FP: pull
  FP->>DB: insert finding, status open, orgs[] overlay per claiming org
  LC->>DB: read each claiming org's claims.owner for the domain
  alt owner names a team
    LC->>DB: orgs[].assignee.team set to the domain's owning team
    LC->>EV: findings.events.assigned with the team
    alt team has a contact email
      EV->>NT: assigned to your team
      NT->>TM: one email to the team contact
    else no contact email
      EV->>NT: assigned to your team
      NT->>TM: email each team member
    end
  else no owning team, or the org has no teams
    LC->>DB: no team default, the org works as before
  end
  TM->>API: myQueue and My team's work on Overview
  API->>DB: findings assigned to the user or to any of the user's teams in this org
  opt reassign
    SL->>API: assignFindings to another team, a person, or a person within a team
    API->>DB: orgs[].assignee user and team, auditLogs
    API->>EV: findings.events.assigned
  end
  Note over EV,TM: SLA alerts (4.2) go to the assigned person, otherwise to the team. Teams never span orgs.
"""

D["seq_next_steps"] = r"""
sequenceDiagram
  autonumber
  actor OP as Operator or team member
  participant FE as Operator UI
  participant API as API
  participant DB as PostgreSQL
  participant GC as guidance catalogue
  OP->>FE: open Overview, or the Overview tab of an asset
  FE->>API: nextSteps for the org, a team, or one domain
  API->>DB: open gc-compliance findings in scope, with webPhase, phase, owner and riskScore
  API->>API: group by guidanceTag, one action per fix with a count, the domains and an owner
  API->>API: order by how far each action moves the department toward full compliance, then by risk
  API->>GC: plain-language name, why it matters and how to fix it, in the reader's language
  API-->>FE: grouped actions
  FE-->>OP: NextStepsList, for example Turn on HSTS on 12 websites
  opt showTechnical is on
    FE-->>OP: tag IDs and clauses inline
  end
  OP->>FE: open an action
  FE-->>OP: the domains and findings behind it, with assign and rescan
"""

D["seq_mail_tls"] = r"""
sequenceDiagram
  autonumber
  participant DS as dns-scanner
  participant MS as mta-sts host of the domain, HTTPS
  participant N as NATS SCANS
  participant MT as mail TLS check, web-scanner sslyze
  participant MX as Published MX host, port 25
  participant PR as processor
  participant DB as PostgreSQL
  participant FP as findings-processor
  DS->>DS: MX records, _mta-sts and _smtp._tls TXT, TLSA at _25._tcp of each MX host
  DS->>MS: fetch the MTA-STS policy file
  DS->>N: DNS result with MX hosts, mtaSts, tlsRpt and dane
  Note over DS,MT: Once a day per unique MX host. A shared gateway (SSC-run, Microsoft 365) is checked once and linked to every domain that uses it.
  N->>MT: one request per unique MX host, subject name proposed
  MT->>MX: connect from the published source IP, within the per-host rate limit
  MX-->>MT: 220 greeting
  MT->>MX: EHLO with an identifying name
  MT->>MX: STARTTLS
  MT->>MX: TLS handshake
  MT->>MX: QUIT, never MAIL FROM or a message
  MT->>N: mail TLS result, STARTTLS offered, protocols, ciphers, curves, certificate chain
  N->>PR: pull
  PR->>PR: apply the ITSP.40.062 classes from tls-guidance.json, as for web TLS
  PR->>PR: check MTA-STS mode and MX list against the MX records, DANE valid only if the zone is DNSSEC-signed (dns10)
  alt until 1.1
    PR->>DB: mailTls per MX host on the DNS result, email3 to email8 in negativeTags
  else from 1.1
    PR->>DB: upsert domainAssets type=service mx-host:25, mx_for edge to each domain
    PR->>N: scans.findings with email3 to email8 for each mail domain, plus coverage
    N->>FP: pull
    FP->>DB: upsert gc-compliance findings, requirement level recommended
  end
  Note over PR,DB: TLS-RPT gets a neutral tag and raises no finding
"""

D["seq_component_rollup"] = r"""
sequenceDiagram
  autonumber
  participant SU as services/summaries, daily
  participant DB as PostgreSQL
  actor OP as Operator, org:read
  actor EX as TBS exec or super admin
  participant FE as Components screen
  participant API as API
  SU->>DB: read runs_component rows for in-scope web domains
  SU->>SU: count domains per product, each with a category, platform, web server or content management
  SU->>SU: share is domains running the product over in-scope web domains, so shares can add up to more than 100%
  SU->>SU: count domains with no identified component
  SU->>DB: write componentRollups per org and GC-wide for the day
  OP->>FE: open Components
  FE->>API: componentRollup with scope org, orgId, category, top
  API->>API: require org:read for that org
  API->>DB: read the precomputed rollup
  API-->>FE: per product the domain count, share and versions seen, plus not identified
  FE-->>OP: horizontal bars, one-line reading, category filter, table alternative
  OP->>FE: select a bar, for example PHP
  FE->>API: patchList for that product, scope org
  API->>DB: join runs_component rows back to domains, scoped by permission
  API-->>FE: matching domains with version, owner, criticality, reachability, last seen
  FE-->>OP: the product's patch list, with its versions
  opt GC scope
    EX->>FE: GC-wide rollup, in the exec view (1.6) or on Components for super admins until then
    FE->>API: componentRollup with scope gc
    API->>API: require gc:read or super admin
    API-->>FE: GC-wide shares, with a drill-down from each product to the departments running it
  end
"""

D["st_finding"] = r"""
stateDiagram-v2
  direction TB
  state accepted {
    state "pending TBS review, still counts" as acc_pending
    state "counted as accepted" as acc_done
    [*] --> acc_pending: gc-compliance
    [*] --> acc_done: threat-exposure
    acc_pending --> acc_done: TBS reviewer approves
  }
  state false_positive {
    state "pending TBS review, still counts" as fp_pending
    state "excluded from numbers" as fp_done
    [*] --> fp_pending: gc-compliance
    [*] --> fp_done: threat-exposure
    fp_pending --> fp_done: TBS reviewer approves
  }
  [*] --> open: detected
  open --> in_progress: org member starts work
  open --> resolved: two consecutive covered misses
  in_progress --> resolved: two consecutive covered misses
  open --> accepted: risk authority approves
  in_progress --> accepted: risk authority approves
  accepted --> open: acceptance expires, fresh SLA
  accepted --> resolved: fixed, covered misses
  open --> false_positive: org admin marks
  in_progress --> false_positive: org admin marks
  resolved --> open: recurrence reopens the same finding
  open --> resolved: tag retired, resolution tag-retired
  note right of resolved
    fixed is a validation result (4.1), not a state.
    It triggers a rescan, and the covering scans resolve the finding.
  end note
  false_positive --> [*]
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
  requested --> approved: riskAuthority holder, not the requester
  requested --> declined: risk authority
  approved --> approved: reviewAt reminder
  approved --> expired: expiresAt, at most 12 months after approvedAt
  approved --> [*]: finding fixed, auto-resolves
  expired --> [*]: finding reopens, fresh SLA
  declined --> [*]
  note right of approved
    On gc-compliance findings the
    acceptance counts only after TBS review.
  end note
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
  fixed --> [*]: rescan (0.5), covering scans resolve the finding
"""

D["st_tbs_review"] = r"""
stateDiagram-v2
  direction TB
  state "Pending" as pending
  state "Approved" as approved
  state "Rejected" as rejected
  state "Not required" as notreq
  [*] --> pending: gc-compliance false positive or acceptance, reachability override, compensating control
  [*] --> notreq: threat-exposure change, or no effect on public KPIs
  pending --> approved: TBS reviewer approves
  pending --> rejected: TBS reviewer rejects
  rejected --> pending: department resubmits
  approved --> [*]: change now affects numbers
  notreq --> [*]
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
    W016["0.16 Staging as the dev deployment"]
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
    W111["1.11 Teams"]
    W112["1.12 Move to PostgreSQL"]
  end
  subgraph P2["Phase 2"]
    W21["2.1 Weekly discovery, candidates"]
    W22["2.2 CT, passive DNS, reverse WHOIS"]
    W23["2.3 IP, ASN assets"]
    W24["2.4 Certificate inventory"]
    W26["2.6 DNS extras"]
    W27["2.7 Lookalikes"]
    W28["2.8 Passive services to CVE"]
    W210["2.10 Cloud, mgmt"]
    W211["2.11 Partner aggregated pipelines, needs design"]
    W225["2.25 Untrusted-CA certificates"]
    W226["2.26 Mail transport encryption<br/>ROADMAP M1"]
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
    W44["4.4 Webhooks, ITSM, SIEM, STIX/TAXII"]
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
  W04 --> W23
  W22 --> W21
  W22 --> W27
  W23 --> W28
  W23 --> W55
  W28 --> W210
  W31 --> W28
  W31 --> W32
  W26 --> W34
  W17 --> W33
  W32 --> W55
  W211 -.-> W41
  W05 --> W41
  W42 --> W51
  W13 --> W43
  W11 --> W44
  W43 --> W51
  W51 --> W52
  W51 --> W53
  W09 --> W14
  W016 --> W112
  W112 --> W11
  W11 --> W111
  W12 --> W111
  W111 --> W42
  W19 --> W16
  W11 -.-> W226
  classDef key stroke:#E65225,stroke-width:3px
  class W11 key
"""

# ───────────────────────── Tables ─────────────────────────
# name, kind, state, work items, written by, read by
CATALOGUE = [
    # existing
    ("users", "doc", "changed", "0.8, B3, 4.2, 4.7", "API, super-admin job", "API, detect-decay, org-footprint, progress-report", "Adds preferences: colorMode, viewMode (tabbed or scroll), density (comfortable by default, compact as an opt-in) and showTechnical (off by default), plus notification settings."),
    ("organizations", "doc", "changed", "0.10, 1.3, 2.21", "API, super-admin job", "almost every component", "orgDetails sector and zone are removed (0.10), with no replacement taxonomy and no grouping of departments by tag. Adds primaryEmailDomain (2.21). Agents of Parliament are included and labelled."),
    ("affiliations", "edge", "changed", "1.3, 1.11, 2.9, 4.3, 5.2", "API", "API, detect-decay, org-footprint, lifecycle job", "Adds teamIds (1.11): a user can be in several teams in the same org, and teams never span orgs. Adds riskAuthority with who granted it (an org owner or admin, never to themselves) and execAccess for department exec mode (5.2). Where org:sensitive is stored is not set. gc_viewer must not look like org membership; gc:review is granted by super admins."),
    ("domains", "doc", "changed", "1.1, 1.2, 1.8, 1.10, 0.11, 2.20, 2.22", "API, dns/web processors, lifecycle job, discovery, auto-tagger", "all", "Stays the anchor; no migration. Adds reachability {value, system {value, reason, setAt}, override {value, reason, setBy, setAt, tbsReview}}: the system value and the override are kept apart, and value is the override only once TBS approves it. Adds webPhase, businessService, dataClassification, compensatingControl (with tbsReview), edgeProvider, lastActiveAt and system tag assignments. ignoredCves and cveDetected are archived and removed (0.11)."),
    ("claims", "edge", "changed", "1.2, 1.10, 1.11, 2.1, 2.2", "API, discovery, dns-processor, domain-cleanup", "API, summaries, detect-decay, lifecycle job", "assetState splits into confirmation, scope and ownerType; adds criticality, owner {user, team, contact} (the owning team, 1.11), vendor, discovery, registry. Derived assets inherit the owner. Operator tag assignments record source and setBy."),
    ("dns", "doc", "changed", "0.4, 2.6, 2.26", "dns-processor", "API, summaries, detect-decay", "Adds registration (copied to the domain so it can be filtered) and the 2.6 DNS extras (CAA, BIMI, DNSSEC signing). 2.26 adds mtaSts {mode, maxAge, mxPatterns, fetchedAt}, tlsRpt {rua} and dane {tlsa[], matches}, and until 1.1 a mailTls result per MX host with its tags in negativeTags."),
    ("web", "doc", "kept", "2.5", "dns-processor", "API, summaries", "History tab reads stored scans."),
    ("webScan", "doc", "kept", "2.5", "dns-processor, web-processor", "API, summaries, detect-decay", ""),
    ("domainsDNS · domainsWeb · webToWebScans", "edge", "kept", "", "dns-processor", "API, summaries", ""),
    ("selectors · domainsToSelectors", "doc · edge", "kept", "", "update-selectors", "dns-scanner, API", ""),
    ("guidanceTags (guidance catalogue)", "doc", "changed", "0.12, 1.1, 2.6, 2.26, 4.6", "guidance job, from services/guidance/guidance.json (services/guidance/guidance.py)", "API (Finding.guidance at read time), processors, summaries", "Reference data. Each tag adds requirement, requirementLevel (required, recommended, informational), countsFrom, defaultSeverity, control, roadmapStep, replacedBy and EN/FR name, guidance, next steps and links. Adds threat guidance entries keyed by type (threat-cve, threat-advisory, threat-certificate-expiring, threat-cloud-storage-endpoint, threat-leaked-credential, threat-exposed-secret, threat-untrusted-certificate, threat-hackerone, threat-partner) with no requirement or level. Adds email3 to email8 for mail transport encryption (2.26), recommended unless TBS makes them required, and a neutral TLS-RPT tag. Findings reference an entry by guidanceTag and never copy its text. The guidance/tags_*.json copies are out of date and unused."),
    ("scanSummaryCriteria · chartSummaryCriteria", "doc", "kept", "", "guidance job", "summaries", ""),
    ("chartSummaries", "doc", "changed", "1.5, 1.8, 5.1", "summaries", "API", "Backs gcSummary. Adds web and DMARC phase mix; CHARTS keys stay as the per-control breakdown."),
    ("organizationSummaries", "doc", "changed", "1.5, 1.8", "summaries", "API, progress-report", "Adds full web and email compliance, phase mix, category and reachability splits. Tier grouping retired. May be replaced by orgScorecards."),
    ("scanSummaries", "doc", "kept", "", "unclear", "summaries", "Writer not found in code; confirm before 1.5."),
    ("dmarcSummaries · ownership · domainsToDmarcSummaries", "doc · edge", "kept", "", "dmarc-report", "API", ""),
    ("auditLogs", "doc", "changed", "0.11, 1.3, 1.9, 2.9, 4.2, 4.3, 5.3", "API, dns-processor, domain-cleanup", "API, org-footprint", "New actions: gc_viewer, gc:review and riskAuthority grants, every view of a restricted finding (including by gc:read), TBS review decisions, due-date overrides, report and GC-wide patch-list exports. Receives the archived ignoredCves."),
    ("tags", "doc", "changed", "1.10", "API, auto-tagger", "API, summaries", "One shared catalogue with a category; ownership and per-org visibility retired. Duplicates merged after org admin review."),
    ("favourites", "edge", "changed", "B6", "API", "API", "Becomes the watch list."),
    ("additionalFindings", "doc", "retired", "0.2, 0.11, 1.1", "findings-processor (EASM import deleted in 0.11)", "API (additional-findings module)", "Interim: stays the store behind the additional-findings API and AdditionalFindingsList (#7815) until 1.1. EASM-shaped documents are archived and deleted (0.2). In 1.1 takeovers move into findings as gc-compliance findings referencing dns5 or dns6, and the module is removed."),
    ("dkim/dmarc/spf/https/ssl/aggregate GuidanceTags", "doc", "kept", "", "none found", "API loaders", "Six legacy collections; only dkimGuidanceTags is clearly read. Cleanup is not in the plan."),
    ("domainSearch · organizationSearch · userSearch · auditLogSearch", "search view", "retired", "1.12", "database (search views)", "API search", "Replaced by PostgreSQL full-text search and pg_trgm indexes."),
    # new
    ("domainAssets", "doc", "new", "1.1, 1.9, 2.3, 2.4, 2.7, 2.8, 2.10, 2.12, 2.25, 2.26", "dns/web processors, passive service ingest, detectors", "API, summaries, enrichment, 5.5 graph job", "One table with a type: ip, certificate, service, component, cloud_endpoint, lookalike_domain, repository. Services come from passive datasets (2.8), and from 1.1 each MX host is a service keyed mx-host:25 with its mail TLS result as scan data (2.26). Certificates gain an untrustedCa match (2.25). Natural keys, so shared assets are stored once. No claims; org, scope and reachability come from linked domains, taking the highest criticality and the most-public reachability. 7-year retention for asset history."),
    ("domainsToAssets", "edge", "new", "1.1, 1.9, 2.26", "dns/web processors, detectors", "API, summaries, 5.5 graph job", "relation (resolves_to, presents_certificate, runs_component, cname_to, impersonated_by, referenced_by, and mx_for from 2.26), source, firstSeen, lastSeen. A shared MX host, such as an SSC-run or Microsoft 365 gateway, is one asset with an mx_for row for every domain that uses it."),
    ("assetLinks", "edge", "new", "1.1, 2.8", "passive service ingest, dns-processor", "API, 5.5 graph job", "Derived asset to derived asset, for example ip to service."),
    ("orgClaimsAsset", "edge", "new", "2.3, 1.11", "API (reviewCandidates), IP range attribution", "API, summaries", "An org's claim on a domainless IP in a GC-attributed range. Created as a candidate and reviewed like a candidate domain; once approved it gives the IP an org, scope, owner and criticality."),
    ("findings", "doc", "new", "1.1, 1.11, 2.16, 3.2, 4.2, 4.3", "findings-processor, finding-enrichment, lifecycle job, API", "API, summaries, SLA and expiry jobs, grouped next steps", "Follows B1, the schema of record. One finding per domain or asset with a per-org overlay orgs[] (criticality, assignee {user, team}, dueDate, dueDateOverride, slaClass, acceptance, riskScore). References its guidance entry by guidanceTag; holds evidence.observed, statusHistory, resolution, consecutiveMisses, backfilled and purgeOverdueAt. category is gc-compliance or threat-exposure; rollups always count them separately. Restricted types keep minimal evidence. A new finding takes its domain's owning team as assignee (1.11). Open gc-compliance findings grouped by guidanceTag give the grouped next steps (1.8). 7-year retention."),
    ("teams", "doc", "new", "1.11", "API (org admin)", "API, lifecycle job, Notify, summaries", "Org, name, description, optional contact email, createdBy. Members are listed on affiliations.teamIds. Optional, with no size threshold: an org with no teams works as before and never sees team controls. Per-team open counts and SLA % appear in the org's own views (5.1); exec views stay per org."),
    ("tbsReviewItems", "doc", "new", "1.3, 4.3", "API (department changes)", "API (gc:review), summaries, lifecycle job", "The TBS review queue: false positives and acceptances on gc-compliance findings, reachability overrides and compensating controls. Pending items still count. Table name proposed."),
    ("scanRuns", "doc", "new", "0.9, 2.1", "every scanner, domain-discovery", "API (admin), summaries", "Per-run metrics, failures, queue depth; per-org weekly discovery runs."),
    ("tagRules", "doc", "new", "1.10", "API (super admin)", "auto-tagger", "Versioned rules that map domain facts, scan results and components to system tags."),
    ("orgScorecards", "doc", "new", "1.5, 1.11, 5.1, 5.2", "summaries", "API, report renderer", "Or an organizationSummaries extension. Counts only confirmed, in-scope domains and their derived assets; accepted findings in their own column; MTTR is the median; SLA % is the share closed by the due date; exposure score formula open. Per-team counts for the org's own views (1.11). 7-year retention."),
    ("componentRollups", "doc", "new", "1.9", "summaries (daily)", "API (componentRollup)", "Per org and GC-wide, per day: for each product its category (platform, web server or content management), domain count, share of in-scope web domains and versions seen, plus a not identified count. Shares can add up to more than 100% because a site can run several products. Table name proposed."),
    ("featureFlags", "doc", "new", "1.7", "API (super admin)", "API", "Replaces ABTestWrapper."),
    ("banners", "doc", "new", "1.7, 3.3", "API (super admin), advisory ingest", "API", "Bilingual, dated, audience-scoped."),
    ("changeEvents", "doc", "new", "2.5", "processors, detect-decay", "API, Notify digest", "13-month retention, the exception to the 7-year rule."),
    ("change subscriptions", "doc", "new", "2.5", "API", "Notify digest", "Per-user; table not named in the plan."),
    ("sourceAgreements", "doc", "new", "2.11", "API (super admin)", "API, connectors", "Partner, agreement ref, classification of the released data, aggregation level (per-org counts or per-asset records), data scope, review date. CCCS and SSC only. The aggregated pipeline needs design work with both partners first."),
    ("cveCatalog", "doc", "new", "3.1", "nightly mirrors", "finding-enrichment", "NVD, KEV, EPSS, end-of-life."),
    ("untrustedCas", "doc", "new", "2.25", "API (super admin)", "web-processor, cert re-match job, API", "Versioned list of untrusted CAs, audit-logged and readable by every signed-in user. Each entry has bilingual name, evidence rules (field issuer, subject or either; attribute O; value), reason, referenceUrl, status, version, addedBy, addedAt, retiredAt. Table name proposed."),
    ("advisories · advisoryFindings", "doc · edge", "new", "3.3", "advisory ingest", "API", "Matched against the component inventory (1.9). Edge name proposed."),
    ("findingComments", "doc", "new", "4.2", "API", "API", "7-year retention."),
    ("slaPolicies", "doc", "new", "4.2", "API (org admin)", "API, SLA job, summaries", "Seeded provisionally from VMG Table C.6 (48 hours, 14, 30, 90 days); GC baseline stored alongside. Applies to both categories."),
    ("apiTokens · webhooks · integrations", "doc", "new", "4.4", "API (org admin)", "API, webhook-dispatcher, ITSM, STIX/TAXII and SIEM connectors", "Tokens and secrets hashed. Integration types: ServiceNow, Jira, STIX/TAXII, syslog/CEF, Sentinel, Splunk, each with a ticket-content language. Restricted types go only to integrations approved for them."),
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
    ("scans.findings.<type>, for example compliance, dns-hygiene, certificate-expiring", "dns and web processors (gc-compliance, certificate-expiring), takeover, lookalike, cve-matcher, cloud and management detection, HackerOne, advisories, leaked credentials; CCCS and SSC once the aggregated pipeline is agreed (2.11). Each event carries the guidanceTag, endpoint and evidence.observed, never tag text", "findings-processor", "1.1, 2.x, 3.3, 4.5"),
    ("scan coverage message", "every scan run: the checks it covered", "findings-processor (consecutiveMisses, auto-resolve after two)", "1.1"),
    ("scans.findings.untrusted-certificate, plus the run's coverage message", "web-processor (every scan), cert re-match job (list change)", "findings-processor", "2.25, 1.1"),
    ("scans.discovery, one per org", "weekly discovery CronJob, API requestDiscovery(orgId)", "domain-discovery", "2.1"),
    ("scans.add_domain_to_easm", "removed with the EASM integration", "none", "0.11"),
    ("findings.events.created / reopened / resolved", "findings-processor; none for backfilled findings", "webhook-dispatcher, Notify, ITSM, STIX/TAXII and SIEM export, H1 push", "1.1, 4.4"),
    ("findings.events.false_positive", "API updateFindingStatus", "detector-owner review counts; gc-compliance ones also enter the TBS review queue", "1.1, 1.3"),
    ("findings.events.purge_overdue (proposed name)", "lifecycle job, once a dns5 to dns8 finding has been open 24 hours", "Notify, webhooks", "2.16"),
    ("findings.events.assigned / sla_breach", "API, lifecycle job (default owning team), SLA job", "Notify (the assigned person, otherwise the team's members or its contact email), webhooks", "4.2, 1.11"),
    ("findings.events.accepted / acceptance_expired", "API, expiry job (reopens with a fresh SLA)", "Notify, webhooks", "4.3"),
    ("changes.new_asset / ip_change / port_change / cert_rotated / component_change / phase_change / regression", "processors, detect-decay; port_change from passive service data", "changeEvents writer, Notify digest, webhooks, STIX/TAXII and SIEM export", "2.5, 4.4"),
    ("changes.cert_trust_change (optional)", "cert re-match job", "changeEvents writer, Notify digest", "2.25, 2.5"),
    ("scans.requests_priority with scanType", "API requestScan, recordValidation(fixed)", "dns-scanner priority lane", "0.5, 4.1"),
    ("mail TLS request and result (names proposed)", "one request per unique MX host per day, from the MX hosts dns-scanner found; the result from the mail TLS check (web-scanner sslyze, SMTP STARTTLS)", "mail TLS check, then the processor that raises email3 to email8", "2.26"),
]

PERMS = [
    # capability, org user, org admin/owner, risk authority, gc_viewer, TBS reviewer (gc:review), super_admin, work item
    ("Read own org assets and findings", "yes", "yes", "yes", "read all verified orgs (gc:read)", "read all verified orgs (gc:read)", "yes, all", "1.3"),
    ("Read restricted finding types: leaked-credential, exposed-secret, HackerOne, cve with KEV or confirmed exploit, ra2", "with org:sensitive, audit-logged", "with org:sensitive, audit-logged", "with org:sensitive, audit-logged", "yes, in full, audit-logged", "yes, in full, audit-logged", "yes, in full, audit-logged", "2.9, 1.3"),
    ("Triage own queue, comment, set in_progress", "yes", "yes", "yes", "no", "no", "yes", "1.1, 4.2"),
    ("Assign findings to a person, a team or a person within a team; override a due date with a reason (due dates come from SLA policy)", "no", "yes", "if admin", "no", "no", "yes", "4.2, 1.11"),
    ("Manage teams and team members (create, update, delete, set members)", "no", "yes", "if admin", "no", "no", "yes", "1.11"),
    ("See own and team's work: My work, My team's work, team filter; myQueue includes the user's teams", "yes, own teams", "yes, every team", "yes, own teams", "no, exec views stay per org", "no, exec views stay per org", "yes", "1.11"),
    ("Request a rescan", "yes", "yes", "yes", "no", "no", "yes", "0.5"),
    ("Record validation evidence", "yes", "yes", "yes", "no", "no", "yes", "4.1"),
    ("Request risk acceptance", "yes", "yes", "yes", "no", "no", "to confirm", "4.3"),
    ("Approve risk acceptance", "no", "no", "yes, not own request", "no", "no", "no", "4.3"),
    ("Grant risk authority", "no", "yes, never to themselves", "if admin, never to themselves", "no", "no", "to confirm", "4.3"),
    ("Mark a gc-compliance finding false positive (counts after TBS review)", "no", "yes", "if admin", "no", "no", "yes", "1.1, 1.3"),
    ("Mark a threat-exposure finding false positive", "to confirm", "yes", "if admin", "no", "no", "yes", "1.1"),
    ("Override reachability, declare a compensating control (counts after TBS review)", "no", "yes", "if admin", "no", "no", "yes", "1.2, 1.3"),
    ("Approve or reject TBS review items: gc-compliance false positives and acceptances, reachability overrides, compensating controls", "no", "no", "no", "no", "yes, audit-logged", "reads the queue; deciding to confirm", "1.3, 4.3"),
    ("Review discovery and domainless IP candidates, run discovery now (once a week)", "no", "yes", "if admin", "no", "no", "yes", "2.1, 2.3"),
    ("Search components, export a patch list", "own org", "own org", "own org", "yes, GC-wide, audit-logged", "yes, GC-wide, audit-logged", "yes", "1.9"),
    ("View the component rollup chart for an org, and open a product's patch list from a bar (org:read)", "yes", "yes", "yes", "yes, any verified org (gc:read)", "yes, any verified org (gc:read)", "yes", "1.9"),
    ("View the GC-wide component rollup, with a drill-down by department (gc:read or super admin)", "no", "no", "no", "yes", "yes", "yes, on Components until the exec view ships", "1.9, 1.6"),
    ("Add operator tags; create tags in non-system categories", "add only", "yes", "if admin", "no", "no", "yes", "1.10"),
    ("Manage SLA policy, integrations (ITSM, STIX/TAXII, SIEM), tokens, webhooks", "no", "yes", "if admin", "no", "no", "yes", "4.2, 4.4"),
    ("Exec view and GC briefing packs", "no", "no", "no", "yes", "yes", "yes", "1.6, 5.3"),
    ("Department exec mode (/o/:org/exec), with execAccess on the affiliation", "with execAccess", "with execAccess; grants it (proposed)", "with execAccess", "no, uses the GC exec view", "no, uses the GC exec view", "yes", "5.2"),
    ("RCP evidence pack for own org", "yes", "yes", "yes", "no", "no", "yes", "5.3"),
    ("Grant gc_viewer and gc:review, manage tag categories and rules, merge tags, flags, banners", "no", "no", "no", "no", "no", "yes, audit-logged", "1.3, 1.7, 1.10"),
    ("Manage the untrusted-CA list (create, edit, retire; audit-logged)", "no", "no", "no", "no", "no", "yes, audit-logged", "2.25"),
    ("Read the untrusted-CA list and see why a certificate is flagged", "yes", "yes", "yes", "yes", "yes", "yes", "2.25"),
    ("Set own display preferences: colour mode, view mode, density, technical labels", "yes", "yes", "yes", "yes", "yes", "yes", "0.8, B3"),
    ("Admin area: platform health, sources, false positives by detector", "no", "no", "no", "no", "TBS review queue only", "yes", "0.9, 1.1, 1.3, 2.11"),
]

DATA_ACCESS = [
    # component, today, target, status
    ("api (Node)", "AQL loaders through arangojs, about 36 files", "SQL through one query library", "Library proposed, not chosen"),
    ("Python services and scanners (processors, summaries, detect-decay, cvd-enrollment, update-selectors, domain-discovery)", "python-arango", "psycopg", "Named in 1.12, proposed"),
    ("findings-processor (Go)", "Go ArangoDB driver", "pgx", "Named in 1.12, proposed"),
    ("database-migration", "ArangoDB migration scripts (database.json)", "a SQL migration tool", "Tool proposed, not chosen"),
    ("Node jobs (domain-dispatcher, dmarc-report, org-footprint, progress-report, super-admin, domain-cleanup)", "arangojs", "not named in 1.12; the API's query library is the likely fit", "Open"),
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
    ("findings never resolve", "findings-processor only bumps lastSeen; status stays active, so MTTR cannot be measured.", "1.1 auto-resolve after two consecutive covered misses"),
    ("Resolution without scans", "What resolves findings that no scan covers (HackerOne, feeds, advisories, partner findings), and findings on domains that become internal and are no longer scanned.", "B1 open item"),
    ("Validation shape and cross-type overlap", "Whether validation is one object or a history. Whether one flaw seen as cve, advisory and ra2 (or atr1 and sys2) is linked parent and child and counted once.", "B1, 4.1 open items"),
    ("TBS review", "Who holds gc:review, the target turnaround, and what happens to an item left unreviewed. Pending items keep counting against the department.", "1.3 open item"),
    ("Restricted finding types", "Until the classification assessment decides, leaked-credential, exposed-secret, HackerOne, KEV or exploitable cve and ra2 findings are restricted. A type rated Protected B is not stored; departments record a reference instead.", "Classification gate"),
    ("Metrics", "The exposure score formula and the risk score factors, defaults, scale and recompute triggers are open. MTTR (median) and SLA % (closed by the due date) are settled.", "B1, 3.2, 5.1 open items"),
    ("domainAssets storage", "One table with a type column (recommended: asset detail, graph and finding lookups are one traversal from the domain) or one table per type (per-type schemas and indexes, but a new table, join table and loaders per type).", "Decide in 1.1, before Phase 2"),
    ("Database hosting", "PostgreSQL is agreed. The hosting is open: a managed service in a Canadian region (Cloud SQL or AlloyDB on GCP, Azure Database for PostgreSQL), or the CloudNativePG operator on Tracker's own clusters.", "Gate before 1.1 starts (1.12)"),
    ("Move to PostgreSQL", "Every component changes its data access, including about 36 API loader files. Each collection needs a parity check, and the findings queue and rollups need load tests at 7-year volume. The query library and migration tool are not chosen.", "1.12 verification, staging first (0.16)"),
    ("Grouped next steps", "1.8 sets the grouping (open gc-compliance findings by guidanceTag) and the order (compliance impact, then risk). It does not say whether the API computes them at read time, as drawn here, or summaries precomputes them per org and team.", "Confirm in 1.8"),
    ("Teams", "Whether teams need a lead role, and whether a team can be the risk authority's scope.", "1.11 open item"),
    ("Staging", "The bounded domain set staging scans, the promotion checks, and who approves a promotion.", "0.16 open item"),
    ("Web roadmap and email mapping", "The four web steps are proposed. How the existing mail pass maps onto the DMARC phases is not confirmed.", "1.8 open item"),
    ("Reachability rules", "How internal and unknown are detected, and whether internal domains count in public-facing compliance KPIs.", "1.2 open item"),
    ("Removing sector and zone", "External API clients may read the fields; mark them @deprecated for one release first.", "0.10"),
    ("EASM removal", "EASM is removed outright, with no side-by-side run. Until weekly discovery (2.1) and the CT monitor (2.2) ship, discovery runs only per domain on request.", "0.11, 2.1, 2.2"),
    ("Privacy gates", "Leaked credentials (2.9), HackerOne researcher data (4.5) and employee-created repositories (2.12) need privacy sign-off before data is stored.", "PIA and legal opinion"),
    ("Partner aggregated pipelines", "CCCS and SSC data is Protected B in detail. An aggregated pipeline is a realistic option, with precedent: Tracker hosted aggregated EASM CVE data, and CCCS already sends aggregated DMARC data. It needs design work on the aggregation level, classification, delivery, matching, overlap, lifecycle, access and the agreement. No other work item depends on it.", "2.11 gate"),
    ("Passive data sources", "Port and service data (2.8), passive DNS and reverse WHOIS (2.2), and end-of-life data (3.1) need a chosen source. Tracker runs no active checks of its own: its only connections are HTTPS requests to public web endpoints and, from 2.26, SMTP connections to published mail servers that stop after the TLS handshake.", "2.2, 2.8, 3.1 open items"),
    ("Mail transport encryption level", "email3 to email8 are recommended, because the Email common configuration page has no transport-encryption clause. If TBS makes STARTTLS with TLS 1.2 or higher (and MTA-STS or DANE) required for GC email, they become required, and the email roadmap may gain a step.", "TBS decision, 2.26 open item"),
    ("Shared mail gateways and SSC notice", "Many GC mail servers are SSC-run or Microsoft 365 gateways shared by many domains. Who a finding on a shared gateway is routed to is not agreed, and SSC may want advance notice of the SMTP checks and their source IP.", "2.26 open item, before M1 go-live, with SSC"),
    ("Untrusted-CA list rules", "Who maintains the list and its source, exact O= match against contains, issuer against subject, default severity and confidence (high; confirmed on issuer, probable on subject), whether sub-CA-only evidence counts, and whether departments are notified when a new entry matches their active certificate. The matching runs on chain data, not the client trust store.", "2.25 open item"),
    ("Unknown writer", "scanSummaries is in the schema and read by summaries, but no writer was found.", "Confirm before 1.5"),
]

# ───────────────────────── Page ─────────────────────────
def fig(key, caption, aria=None):
    return f'''<figure class="diagram"><div class="scroll"><pre class="mermaid" role="img" aria-label="{esc(aria or caption)}">{esc(D[key].strip())}</pre></div><figcaption>{caption}</figcaption></figure>'''

state_pill = {"new": "s-new", "changed": "s-changed", "migrated": "s-migrated", "retired": "s-retired", "kept": "s-kept"}
def wi_chips(s):
    return " ".join(f'<span class="wi">{esc(x.strip())}</span>' for x in s.split(",") if x.strip()) or '<span class="dim">—</span>'

# 1.12 naming rule: a collection becomes a table, an edge collection a join table.
KIND = {"doc": "table", "edge": "join table"}
def kind_label(k):
    return " · ".join(KIND.get(x, x) for x in k.split(" · "))

cat_rows = "\n".join(
    f'<tr data-state="{st}"><td class="mono">{esc(n)}</td><td>{esc(kind_label(k))}</td><td><span class="pill {state_pill[st]}">{st}</span></td><td>{wi_chips(w)}</td><td>{esc(wr)}</td><td>{esc(rd)}</td><td class="note">{esc(note)}</td></tr>'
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
da_rows = "\n".join(f'<tr><td>{esc(a)}</td><td class="mono">{esc(b)}</td><td class="mono">{esc(c)}</td><td>{esc(d)}</td></tr>' for a, b, c, d in DATA_ACCESS)
risk_rows = "\n".join(f'<tr><td><strong>{esc(a)}</strong></td><td>{esc(b)}</td><td>{esc(c)}</td></tr>' for a, b, c in RISKS)

TOC = [
    ("summary", "Summary"), ("context", "1 · System context"), ("components", "2 · Components today"),
    ("target", "3 · Target components"), ("events", "4 · NATS subjects and events"),
    ("model-today", "5 · Data model today"), ("model-target", "6 · Target data model"),
    ("catalogue", "7 · Table catalogue"), ("migration", "8 · Migrations"),
    ("sequences", "9 · Interactions"), ("states", "10 · Lifecycles"),
    ("permissions", "11 · Roles and permissions"), ("deps", "12 · Build order"), ("risks", "13 · Risks and open items"),
]
toc_html = "\n".join(f'<a href="#{i}">{esc(t)}</a>' for i, t in TOC)

SEQS = [
    ("seq_daily", "9.1 Daily scan pipeline", "Today", "One domain's path through the SCANS stream. Every arrow into or out of N is a JetStream subject with a durable pull consumer."),
    ("seq_auth", "9.2 Sign-in, TFA, token refresh and permission checks", "Today, with the 0.8 and 1.3 change noted", "The refresh token lives only in an httpOnly cookie; the short-lived auth JWT travels in the Authorization header."),
    ("seq_rescan", "9.3 On-demand rescan with live status", "0.5", "requestScan gains a DNS scan type and rate limits on top of today's 30-minute pending guard."),
    ("seq_finding", "9.4 Finding lifecycle, enrichment, auto-resolve and guidance at read time", "1.1, 3.1, 3.2", "Events carry the guidanceTag and evidence.observed, never tag text. A finding resolves after two consecutive covering scans miss it, and a recurrence reopens the same finding. The API resolves Finding.guidance from the guidance catalogue when the finding is read, so a text edit shows everywhere at once."),
    ("seq_discovery", "9.5 Weekly per-org discovery, attribution and candidate review", "2.1, 2.2", "Discovery runs once a week per organization across all its apexes. New names arrive as candidates, never as approved, and carry the reasons Tracker attributes them to the department."),
    ("seq_triage", "9.6 Triage, SLA alerts and ITSM tickets", "4.2, 4.4", "Lifecycle changes go onto one event stream; Notify, webhooks, ticket connectors and the STIX/TAXII and SIEM export all subscribe to it. Due dates come from the org's SLA policy; operators can only override them, with a reason."),
    ("seq_acceptance", "9.7 Risk acceptance, review and expiry", "4.3, 1.3", "Only a holder of delegated authority in the same org can approve, never their own request, and never gc_viewer or super admin. The acceptance runs from approval. On gc-compliance findings it changes compliance numbers only after TBS review."),
    ("seq_h1", "9.8 HackerOne two-way sync", "4.5", "cvd-enrollment already pushes scope nightly; 4.5 adds the report pull and the status push."),
    ("seq_partners", "9.9 Partner aggregated pipelines and validation evidence", "2.11, 4.1", "An aggregated pipeline from CCCS ObservationDeck or SSC attack surface management is a realistic option. There is precedent: Tracker hosted aggregated EASM CVE data, and CCCS already sends aggregated DMARC data that services/dmarc-report reads. It needs design work with both partners before it is built, and nothing else depends on it. Until then, departments record a reference to a CCCS or SSC result on the finding. Protected B test reports are recorded as a reference only. EASM is not a source."),
    ("seq_exec", "9.10 Exec rollups and read-only drill-down", "1.3, 1.5, 5.1, 5.2", "Exec screens read only precomputed rollups; the browser never aggregates. Rollups count only confirmed, in-scope domains, show accepted findings in their own column and use the median for MTTR. Filters are scope, reachability and tag; there is no sector grouping."),
    ("seq_reports", "9.11 Briefing packs and scheduled reports", "5.3, 5.4", "Report generation is audit-logged. The plan does not name where files are stored."),
    ("seq_advisory", "9.12 CCCS advisory to affected domains", "1.9, 3.3", "Generalizes the AL26-026 logic hardcoded in php_detection.py and App.js, using the component inventory."),
    ("seq_patchlist", "9.13 Component inventory and patch lists", "1.9, 1.10", "Components are inventory, not findings. A patch list works before any CVE or advisory mapping exists."),
    ("seq_untrusted_ca", "9.14 Untrusted-CA certificate detection and list change", "2.25, 2.4, 1.1", "The scan path matches the served chain against the untrustedCas list. A list change re-matches the stored certificate inventory, so findings appear or resolve without waiting for the next daily scan."),
    ("seq_tbs_review", "9.15 TBS review of department changes", "1.3, 4.3, 1.2", "A false positive or acceptance on a gc-compliance finding, a reachability override or a compensating control waits for a gc:review holder. Until it is approved it shows as pending TBS review and the finding still counts."),
    ("seq_team", "9.16 New finding goes to the domain's owning team", "1.11, 1.1, 4.2", "The lifecycle job sets the default assignee from the claim's owner, so a new finding lands with the team that owns its domain. Members are notified, or the team's contact email if one is set. An org with no teams works exactly as before."),
    ("seq_next_steps", "9.17 Grouped next steps on Overview and asset Overview", "1.8, 1.11, B3", "One fix across many domains is one action with a count, the domains and an owner. Actions are ordered by how far each moves the department toward full compliance, then by risk. Labels are plain language first; tag IDs appear only in the technical layer or with technical labels on. The plan does not say where the grouping is computed; it is drawn in the API at read time."),
    ("seq_mail_tls", "9.18 Mail transport encryption check", "2.26, ROADMAP M1", "Each unique MX host is checked once a day with a standard SMTP connection that stops after the TLS handshake: EHLO, STARTTLS, the handshake, then QUIT. It reuses the web-scanner TLS scanner (sslyze supports SMTP STARTTLS), from a published source IP within a per-host rate limit. The processor applies the same ITSP.40.062 classes as web TLS and raises email3 to email8 for each mail domain. Until 1.1 the result sits on the DNS result; from 1.1 each MX host is a service asset linked by mx_for. Which processor scores the result and the subject names are not set in the plan."),
    ("seq_component_rollup", "9.19 Web component rollup and patch list", "1.9, 1.6", "services/summaries precomputes the rollup once a day, per org and GC-wide, so the chart never aggregates in the browser. Shares use in-scope web domains as the denominator and can add up to more than 100%. Each bar opens that product's patch list. The org scope needs org:read; the GC scope needs gc:read or super admin."),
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
  <p class="lede">How data moves through Tracker today, and what the CTEM roadmap adds: components, NATS subjects, database tables, interactions, lifecycles, deployment and permissions. Each new element is tagged with the work item from the plan that delivers it.</p>
  <div class="meta"><span><b>Version</b> v2, 2 December 2026 (updated 15 December 2026: passive checks only, with 2.13, 2.14 and 2.19 removed; the B1 finding model with a guidance catalogue, per-org overlay and new lifecycle; TBS review and new roles; rollup and retention rules. Updated 16 December 2026: PostgreSQL as the target database (1.12); teams (1.11); staging as the dev deployment (0.16); partner aggregated pipelines (2.11); grouped next steps (1.8); density and technical-label preferences (B3). Updated 17 December 2026: mail transport encryption checks on published MX hosts, with SMTP connections that stop after the TLS handshake (2.26, ROADMAP M1); the web component rollup chart leading the Components screen (1.9))</span><span><b>Sources</b> CTEM_PLAN_v2.md (updated 17 December 2026), tracker-ctem-schema.graphql and the tracker repository (code read on 1 December 2026)</span><span><b>Notation</b> UML class, sequence and state diagrams, plus flowcharts for components</span></div>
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
    <div><b>{counts["new"]}</b><span>new tables or table groups in the target model</span></div>
    <div><b>{counts["changed"] + counts["migrated"] + counts["retired"]}</b><span>existing collections changed, migrated or retired; every one becomes a PostgreSQL table (1.12)</span></div>
    <div><b>1 stream</b><span>NATS JetStream SCANS, 10 subjects, 7 days retention</span></div>
    <div><b>8 + 12</b><span>long-running consumers and scheduled jobs today (2 jobs suspended)</span></div>
  </div>
  <ol class="findings-list">
    <li><strong>Updated 17 December 2026.</strong> Tracker checks how mail servers protect email in transit (2.26, ROADMAP M1): once a day per unique MX host, a STARTTLS connection that stops after the TLS handshake, scored with the ITSP.40.062 classes, plus MTA-STS, TLS-RPT and DANE records, raising the recommended tags <code>email3</code> to <code>email8</code>. The Components screen leads with a daily rollup of the share of web domains running each product, per org and GC-wide, and each bar opens that product's patch list (1.9).</li>
    <li><strong>Updated 16 December 2026.</strong> PostgreSQL is the target database (1.12), and the target sections now speak of tables and join tables. Teams arrive as an option for larger orgs (1.11). Staging becomes the dev deployment that every change passes through (0.16). Partner data is now an aggregated pipeline that needs design work (2.11). Next steps are grouped by fix (1.8), and users gain density and technical-label preferences (B3).</li>
    <li><strong>PostgreSQL, built once (1.12).</strong> 1.1 builds its new tables in PostgreSQL from the start. Each existing collection becomes a table and each edge collection a join table, moved by its own ETL with parity checks, then one service at a time behind a flag, in staging first (8.2). Hosting is open: managed in a Canadian region, or CloudNativePG on Tracker's clusters, chosen before 1.1 starts.</li>
    <li><strong>One keystone, centred on domains.</strong> <code>domains</code> stays the anchor. Derived assets live in <code>domainAssets</code>, linked through the <code>domainsToAssets</code> join table, and inherit org, scope and reachability from their domains. A domainless IP in a GC-attributed range joins through candidate review and an <code>orgClaimsAsset</code> edge (2.3). <code>findings</code> (1.1) carries a category: <code>gc-compliance</code> or <code>threat-exposure</code>. Today findings never resolve.</li>
    <li><strong>Guidance is reference data.</strong> A finding references a guidance tag or threat guidance entry by <code>guidanceTag</code> and holds only the instance: evidence, lifecycle and a per-org overlay <code>orgs[]</code>. The API resolves <code>Finding.guidance</code> from <code>services/guidance/guidance.json</code> when the finding is read.</li>
    <li><strong>Passive only.</strong> Tracker runs no active checks. Its only connections are HTTPS requests to public web endpoints and, from 2.26, SMTP connections to published mail servers that stop after the TLS handshake, as any sending mail server does. Port scanning (2.13), sensitive-artifact probing (2.14) and zone-transfer checks (2.19) are removed; their IDs stay as gaps. Service data comes from passive datasets (2.8).</li>
    <li><strong>Full compliance, not tiers.</strong> Headline measures are the % of domains fully web-compliant and fully email-compliant, with a web roadmap (<code>domains.webPhase</code>) beside the DMARC phases (1.8).</li>
    <li><strong>One bus in, one bus out.</strong> Every detector publishes onto <code>scans.findings.*</code>. EASM is retired (0.11); CCCS and SSC can join through an aggregated pipeline once its design is agreed (2.11). Every lifecycle change publishes onto <code>findings.events.*</code>, which Notify, webhooks, ITSM and HackerOne subscribe to.</li>
    <li><strong>Exec screens read rollups only.</strong> <code>services/summaries</code> precomputes per-org, per-day scorecards; the API serves them to <code>gc_viewer</code> read-only. Rollups count only confirmed, in-scope domains, count accepted findings separately, and report MTTR as the median.</li>
    <li><strong>Departments keep decisions, TBS reviews what changes the numbers.</strong> Risk acceptance needs a holder of delegated authority in the same org. False positives and acceptances on <code>gc-compliance</code> findings, reachability overrides and compensating controls change compliance numbers only after a <code>gc:review</code> holder approves them (1.3).</li>
    <li><strong>Teams and next steps.</strong> An org can split its work into teams (1.11). A user can be in several teams, and teams never span orgs. A claim's owner is a user, team or contact, and a finding's assignee is a user or team, defaulting to the domain's owning team. Overview and each asset's Overview lead with grouped next steps: open <code>gc-compliance</code> findings grouped by guidance tag, ordered by compliance impact and then risk (1.8).</li>
    <li><strong>Staging first (0.16).</strong> Staging follows the newest <code>master</code> images automatically. Production pins its tags in its own overlay and moves forward only by a promotion pull request after the staging checks pass. Database migrations run in staging first.</li>
    <li><strong>A live defect to fix first.</strong> Two writers share <code>additionalFindings</code> with different upsert keys (see 13). It is dormant while the EASM import is suspended, and 0.11 deletes the import. The collection stays behind the interim findings view until 1.1.</li>
  </ol>
</section>

<section id="context">
  <h2>1 · System context</h2>
  <p>Who uses Tracker and which outside systems it exchanges data with. Dashed orange marks people and systems that join through the roadmap.</p>
  {fig("context", "Tracker sits between GC departments, TBS executives, partners and public data. HackerOne and department ITSM exchange data in both directions; every other partner either sends data or receives it. Tracker keeps its data in PostgreSQL (1.12); where it is hosted is still open. Team members are org users working in one or more teams (1.11). From 2.26 Tracker also opens an SMTP connection to each published MX host, including shared SSC-run and Microsoft 365 gateways, and stops after the TLS handshake.")}
</section>

<section id="components">
  <h2>2 · Components today</h2>
  <h3>2.1 Request path and scan pipeline</h3>
  {fig("comp_today_runtime", "Arrows between scanners name the NATS subject they publish on; all of them pass through the single SCANS JetStream stream. The API publishes three subjects: priority scans, discovery and EASM seeding. The EASM jobs and subject are removed in 0.11.")}
  <h3>2.2 Scheduled jobs and external integrations</h3>
  {fig("comp_today_jobs", "Cron schedules use America/Toronto. domain-cleanup and import-easm-additional-findings are suspended in production; staging and GKE also suspend domain-dispatcher. The three EASM jobs are removed outright in 0.11, with no side-by-side run.")}
</section>

<section id="target">
  <h2>3 · Target components</h2>
  <p>What the roadmap adds around the existing pipeline. The scanners and processors in section 2 stay; they gain new publishers alongside them and new subscribers downstream.</p>
  <h3>3.1 Services and data flow</h3>
  {fig("comp_target", "Weekly per-org discovery and the CT monitor (with passive DNS and reverse WHOIS) feed candidates onto domains; domainless IPs come in through candidate review. Derived assets hang off domains, and services come from a passive dataset. All detectors converge on findings-processor with the guidanceTag and evidence.observed, enrichment sits between it and storage, and a single event stream feeds every outbound integration. The API reads guidance text from the catalogue at read time. Exec reads come only from orgScorecards and chartSummaries. The stores sit in PostgreSQL (1.12). The lifecycle job gives new findings their domain's owning team (1.11), and the API groups open gc-compliance findings into next steps for Overview and asset Overview (1.8). The mail TLS check (2.26) reuses the web-scanner TLS scanner once a day per unique MX host and stops after the TLS handshake; dns-scanner adds the MTA-STS, TLS-RPT and TLSA records and fetches the MTA-STS policy over HTTPS. summaries writes the daily component rollup that the Components chart reads (1.9). The partner pipeline and the interim additionalFindings store are drawn faint.")}
  <h3>3.2 Data store and data access <span class="when">1.12</span></h3>
  <p>Every component reaches PostgreSQL through a SQL driver. The plan names <code>psycopg</code> and <code>pgx</code>; the API's query library and the migration tool are still to be chosen, so every library choice here is proposed.</p>
  {fig("comp_data", "The API, the Python services and scanners, the Go findings-processor and database-migration all read and write the same tables. Scan payloads and evidence go in JSONB, high-volume history in partitioned tables, graph walks in recursive queries, and search in full-text and pg_trgm indexes. Row-level security keyed on org backs up the API's permission checks. The hosting is a gate before 1.1.")}
  <h3>3.3 Deployment: staging, then production <span class="when">0.16</span></h3>
  <p>Today Flux syncs both clusters from <code>master</code>, and image automation writes tags into the shared bases, so a merge reaches staging and production at once. Staging runs fewer services, and its daily dispatcher is suspended. 0.16 makes staging the dev deployment that every change passes through first.</p>
  {fig("deploy", "Staging follows the newest master images automatically, because image automation writes to the staging overlay. Production pins its tags in its own overlay and moves forward only by a promotion pull request after the checks pass. Staging has its own database with synthetic orgs and users and a bounded set of real public domains, and never reaches real people or partners. Database migrations run in staging first, and in production on promotion. The bounded domain set, the checks and who approves a promotion are open. The staging banner reads Development (staging).")}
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
  <p>The target model is built in PostgreSQL (1.12). A class marked <code>table</code> is a table, and a <code>join table</code> is what the plan calls an edge collection; links are labelled with the column they join on. Names stay as written in the plan until <code>DATA_MODEL.md</code> sets the table names and column layout.</p>
  <h3>6.1 Domains and derived assets, the keystone (1.1, 1.2, 1.9, 2.3, 2.25, 2.26)</h3>
  {fig("dm_target_core", "domains stays the anchor and keeps its keys and join tables. untrustedCas (2.25) is the super-admin list that certificate matches point to by caId. domainAssets is one table with a type column (recommended; one table per type is the alternative, decided in 1.1); the subclasses show the fields each type adds. Derived assets have no claims; the one exception is a domainless IP approved through candidate review, which gets an orgClaimsAsset join table row (2.3). Claims carry the department's view of each domain: confirmation, scope, owner type, criticality and owner, where the owner is a user, a team or a contact (1.11). Reachability lives on the domain because it describes the name, and keeps the system value and the override apart.")}
  <h3>6.2 Findings and the guidance catalogue (B1, B7, 1.1, 1.3, 4.2, 4.3)</h3>
  {fig("dm_target_findings", "B1 is the schema of record. A finding is one occurrence on one domain or derived asset. It references a GuidanceTag by guidanceTag: a requirement tag for gc-compliance findings, or a threat guidance entry (threat-cve and so on, with no requirement or level) for threat-exposure findings. Findings never copy tag text. orgs[] holds one overlay per claiming org, so each org counts the finding once with its own criticality, SLA, assignee and acceptance. The assignee is a user, a team or a user within a team (1.11). fixed is a validation result, not a status. Restricted types keep minimal evidence. Retention is 7 years.")}
  <h3>6.3 Workflow, governance, teams and context</h3>
  {fig("dm_target_workflow", "Teams (1.11) belong to one org; a user's teams are listed on their affiliation, so a user can be in several teams and never in a team from another org. User preferences hold colour mode, view mode, density and showTechnical (0.8, B3). Triage (comments, SLA policy), risk authority and exec mode on the affiliation, gc:review on the user, the shared tag catalogue with categories and rules (1.10), advisories, the CVE catalogue that enrichment reads, change events and saved views. There is no sector taxonomy and no grouping of departments by tag. advisoryFindings is a proposed name.")}
  <h3>6.4 Integrations, platform and rollups</h3>
  {fig("dm_target_platform", "Per-org integration settings (tokens, webhooks, ServiceNow, Jira, STIX/TAXII and SIEM connectors) and platform records (scan runs, partner agreements with the aggregation level they allow, flags, banners). orgScorecards is the daily exec rollup: full web and email compliance, phase mix, counts by finding type, and every measure split by finding category and reachability. It counts only confirmed, in-scope domains, keeps accepted findings in their own column, and reports MTTR as the median. componentRollups (1.9, name proposed) holds the daily web component rollup per org and GC-wide: each product's category, domain count, share of in-scope web domains and versions seen, plus a not identified count.")}
  <h3>6.5 Mail transport encryption <span class="when">2.26</span></h3>
  {fig("dm_target_mail", "dns-scanner adds mtaSts, tlsRpt and dane to the DNS result. Until 1.1 the mail TLS result for each MX host sits on the DNS result as mailTls, with its tags in negativeTags. From 1.1 each MX host is a domainAssets row of type service keyed mx-host:25, linked to every domain that uses it by an mx_for relation, so a shared gateway is checked and stored once. email3 to email8 are recommended; TLS-RPT gets a neutral tag and raises no finding. A DANE result counts only when the zone is DNSSEC-signed.")}
</section>

<section id="catalogue">
  <h2>7 · Table catalogue</h2>
  <p>Every table, today and target, with the work item that touches it and who writes and reads it. Under 1.12 each collection becomes a table and each edge collection a join table, moved by its own ETL (8.2); State describes the change to its shape. Names stay as written in the plan until <code>DATA_MODEL.md</code> sets the table names. Retention is 7 years for findings, comments, rollups and asset history, to back Risk and Compliance Process evidence; <code>changeEvents</code> (13 months) and data whose PIA sets a shorter period (2.9) are the exceptions. Use the filters to narrow the list.</p>
  <div class="filters" role="group" aria-label="Filter tables">
    <button type="button" data-filter="all" aria-pressed="true">All ({len(CATALOGUE)})</button>
    <button type="button" data-filter="new" aria-pressed="false">New ({counts["new"]})</button>
    <button type="button" data-filter="changed" aria-pressed="false">Changed ({counts["changed"]})</button>
    <button type="button" data-filter="migrated" aria-pressed="false">Migrated ({counts["migrated"]})</button>
    <button type="button" data-filter="retired" aria-pressed="false">Retired ({counts["retired"]})</button>
    <button type="button" data-filter="kept" aria-pressed="false">Unchanged ({counts["kept"]})</button>
  </div>
  <div class="tbl"><table id="cat"><thead><tr><th>Table</th><th>Kind</th><th>State</th><th>Work items</th><th>Written by</th><th>Read by</th><th>Notes</th></tr></thead><tbody>{cat_rows}</tbody></table></div>
</section>

<section id="migration">
  <h2>8 · Migrations</h2>
  {fig("migration", "Today's structures on the left and where each one lands. Each migration is tested up and down against a copy of production data (database-migration/), and runs in staging before production (0.16).")}
  <h3>8.1 assetState split (1.2)</h3>
  <p>The single enum on the claim edge becomes three fields. New discovered assets default to <code>candidate</code>. It is sequenced with 1.1, because the shared scope policy decides which findings count. There is no <code>domains</code> to <code>assets</code> migration in v2.</p>
  <div class="tbl"><table><thead><tr><th>assetState today</th><th>confirmation</th><th>scope</th><th>ownerType</th></tr></thead><tbody>{asm_rows}</tbody></table></div>
  <h3>8.2 ArangoDB to PostgreSQL <span class="when">1.12, 0.16</span></h3>
  <p>The data is already relational, and 1.1 rebuilds most of the model anyway, so it is built once in the target database. Tracker runs ArangoDB 3.12.3, whose Community Edition licence caps a deployment at 100 GB and rules out hosted use; today's database size needs checking against that cap. Outside the views of today (sections 2, 5, 9.1 and 9.2), this is the only place ArangoDB appears.</p>
  {fig("migration_pg", "Choose the hosting before 1.1 starts, then build the 1.1 tables in PostgreSQL. Move each existing collection with a one-off ETL and check parity with row counts and spot checks. Cut over one service at a time behind a flag. ArangoDB stays read-only until the last service moves, and then the kube-arangodb operator and its backups are removed. Every step runs in staging first.")}
  <div class="tbl"><table><thead><tr><th>Component</th><th>Data access today</th><th>Target</th><th>Status</th></tr></thead><tbody>{da_rows}</tbody></table></div>
</section>

<section id="sequences">
  <h2>9 · Interactions</h2>
  <p>Sequence diagrams for the flows a project manager is most likely to be asked about. Each is tagged with the work items it depends on; 9.1 and 9.2 describe the system as it runs today. The other sequences show the target database, PostgreSQL (1.12); work that ships before its service's cutover runs the same steps against today's database.</p>
  {seq_html}
</section>

<section id="states">
  <h2>10 · Lifecycles</h2>
  <div class="two">
    <div><h3>10.1 Finding status <span class="when">1.1, 1.3, 4.3</span></h3>{fig("st_finding", "Statuses are open, in_progress, resolved, accepted and false_positive. A finding resolves after two consecutive covering scans miss it, and a recurrence reopens the same finding with a new statusHistory interval. An expired acceptance reopens with a fresh SLA. On gc-compliance findings, accepted and false_positive change compliance numbers only after TBS review.")}</div>
    <div><h3>10.2 Asset confirmation <span class="when">1.2, 2.1</span></h3>{fig("st_claim", "Confirmation is one of three claim fields; scope (in-scope, monitor-only, out-of-scope) and owner type (self, third-party, vendor, shared) change independently.")}</div>
    <div><h3>10.3 Risk acceptance <span class="when">4.3</span></h3>{fig("st_acceptance", "Declined is a proposed state; the plan defines request, approval and expiry. The acceptance runs from approval and gets a reviewAt reminder. Expiry reopens the finding with a fresh SLA and notifies its owner.")}</div>
    <div><h3>10.4 Validation evidence <span class="when">4.1</span></h3>{fig("st_validation", "Results come from the department, SSC, CCCS or HackerOne. fixed is a result, not a finding status: it triggers a Tracker rescan, and the finding resolves when the rescans confirm the fix.")}</div>
    <div><h3>10.5 TBS review <span class="when">1.3, 4.3</span></h3>{fig("st_tbs_review", "Pending items still count against the department. Who holds gc:review, the target turnaround and what happens to an item left unreviewed are open.")}</div>
  </div>
</section>

<section id="permissions">
  <h2>11 · Roles and permissions</h2>
  <p>Target behaviour, enforced by the API in <code>api/src/access-control.js</code>. The frontend's <code>can()</code> only decides what to show. Cells marked "to confirm" are not settled in the plan. A team member is an org user in one or more teams (1.11): the Org user column covers them, with their own and their team's work. Restricted finding types follow Classification: minimal evidence, every view audit-logged, and left out of exports, webhooks and tickets unless the receiving system is approved for them.</p>
  <div class="tbl"><table><thead><tr><th>Capability</th><th>Org user</th><th>Org admin / owner</th><th>Risk authority</th><th>gc_viewer</th><th>TBS reviewer (gc:review)</th><th>super_admin</th><th>Work item</th></tr></thead><tbody>{perm_rows}</tbody></table></div>
</section>

<section id="deps">
  <h2>12 · Build order</h2>
  <p>Data dependencies between work items, taken from the plan text. An arrow means the left item supplies data or structure the right item needs.</p>
  {fig("deps", "1.1 (thick outline) feeds most later items directly or indirectly. 1.2 must land before 1.5 because the shared scope policy decides what counts in rollups. 0.11 removes EASM outright, with no side-by-side run, so it has no dependency on 2.1. 1.3 feeds 4.3 because acceptances on gc-compliance findings go through TBS review. 2.25 is in Phase 2. 1.12 comes before 1.1, because 1.1 creates its tables in PostgreSQL, and staging (0.16) is where the move runs first. 1.11 needs owners on claims (1.2) and the finding overlay (1.1), and feeds team SLA alerts (4.2). 1.9 feeds 1.6, because the exec view carries the GC-wide component rollup. 2.26 is in Phase 2 of the plan but ships in ROADMAP M1 on today's tag pipeline. The dotted arrow from 1.1 marks its later move to mx-host service assets. The dotted arrow from 2.11 is optional: the partner pipeline needs design work and nothing depends on it.")}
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
