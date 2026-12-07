# Tracker → GC Continuous Threat Exposure Management (CTEM) Platform: Full-Stack Roadmap (v2)

> **v2, 2 December 2026.** Revises v1 with ten decisions on the data model, compliance focus, data classification, tags, discovery and EASM. **What changed in v2** lists each one and where it lands.

## Context

Tracker today is a strong **compliance-posture** tool for GC hostnames: HTTPS/HSTS/TLS per ITSP.40.062, and DMARC/SPF/DKIM per CCCS guidance. Its frontend was built as a compliance report card, with cards, doughnuts, and pages organized around domains and organizations.

The next epoch turns Tracker into the GC's one-stop CTEM platform:

- Departments triage threats to their assets and keep them compliant with GC policy.
- Tracker exchanges data with third parties (HackerOne) and second parties (CCCS DMARC, advisories).
- Every asset's full footprint is visible: WHOIS, certificates, IPs, DNS, ports.
- Two purpose-built experiences:

  - an **exec view** for TBS executives (government-wide, read-only, briefing-ready);
  - an **operator view** for department security operators (dense, triage-first).

This document does four things:

1. Sets out the TBS OCIO mandate the roadmap stays within (**Mandate and authority**).
2. Rates every capability against the 5 CTEM stages (**Part A**).
3. Describes the target model and frontend (**Parts B–C**).
4. Breaks the work into **full-stack work items** (**Part D**). For each item it lists the data, pipeline, API and frontend changes, how the item shows up in the exec and operator views, and the policy basis for it.

Every gap in Part A and every screen in Part C points to the work item that delivers it. Every work item cites its policy basis.

**Legend**

- **Status:** ✅ **Good** = exists and fit for purpose · 🟡 **Improve** = exists but partial, suspended, hidden or limited · ❌ **Missing** = not implemented.
- **Work item `n.m`.** A full-stack work item in Part D, where `n` is the phase.
- **Layers.**

  - **Data**: ArangoDB collections and migrations (`database-migration/`).
  - **Pipeline**: scanners, services, NATS, k8s jobs (`scanners/`, `services/`, `azure-defender-easm/`, `k8s/`).
  - **API**: GraphQL in `api/src`.
  - **FE**: `frontend/src`, split into **Exec** and **Operator** screens.

- **Basis.** The policy instrument a work item rests on. The codes are defined under **Mandate and authority**.

**Out of scope.** This roadmap covers external exposure management. These are out of scope or deferred:

- Internal identity / Active Directory exposure
- Web-app scanning (DAST). Work item 2.14 is limited path checking, not DAST.
- Mobile-app inventory
- Shadow-API discovery
- Mapping to control frameworks (ITSG-33 / NIST CSF)
- AI-generated remediation summaries

**Decisions (user)**

- Evolve the existing React/Chakra/Apollo frontend; don't rewrite it.
- Visual direction: Chakra UI restyled as a modern security console, with light and dark themes.
- The "operator" is the department security operator: org users and org admins. Tracker super admins keep a separate Admin area.
- **EASM (v2).** The Microsoft Defender EASM integration is used only for asset discovery and is being wound down. It is not part of future plans: weekly discovery (2.1) and the CT monitor (2.2) replace it, and 0.11 removes it.
- Tracker's own passive discovery is the primary source. CCCS and SSC attack-surface data is Protected B and Tracker is unclassified, so that data is used only if an unclassified extract is agreed (ECSS 2.3.1, "leveraging existing tools where possible").
- HackerOne: push scope, ingest reports as findings, sync status both ways, in support of each department's own vulnerability disclosure program.
- Feeds: CCCS advisories, CISA KEV + EPSS, leaked credentials (plus the existing CCCS DMARC data). Leaked credentials go live only after privacy and legal sign-off.
- Exec view: full web and email compliance scorecards, exposure and mean time to remediate (MTTR), department ranking and drill-down, briefing packs, and evidence for the Risk and Compliance Process (which replaced the Management Accountability Framework in June 2025).
- Remediation workflow: native in Tracker, plus integration with departmental IT service management (ITSM) tools. Departments keep remediation and risk-acceptance decisions; Tracker records, tracks and reports them.
- **Data model (v2).** `domains` stays the central collection. Every other asset type (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories) is derived from a domain and stored in `domainAssets`.
- **Compliance first (v2).** Operators work toward complete web and email compliance. The tiered summaries are retired and become a step-by-step compliance roadmap, like the DMARC phases.
- **Organization fields (v2).** `sector` and `zone` on organization documents are deprecated. The plan doesn't use them and adds no sector taxonomy.
- Discovery and detection are passive by default: public data, DNS, and the HTTPS requests Tracker already makes to public web endpoints. Two limited active checks are allowed, port and service scanning (2.13) and sensitive-artifact probing (2.14), under the guardrails stated in those items.

**Production facts that drive priorities**

- The EASM CVE import is suspended (`k8s/apps/overlays/production/import-easm-additional-findings-suspend-patch.yaml`), and the "Additional Findings" UI was removed (#7528). EASM is otherwise used only for asset discovery, and the integration is being wound down.
- `domain-cleanup` is suspended in production.
- log4shell and spring4shell are not deployed.
- `findings-processor` never resolves findings.
- `findings-processor` and the EASM import both write to `additionalFindings` with different upsert keys, so they will collide.
- Summaries are presented as three tiers (`frontend/src/summaries/Tier{One,Two,Three}Summaries.js`; the `CHARTS` map in `services/summaries/summaries.py`).
- `orgDetails.sector` and `orgDetails.zone` are deprecated but still exposed and sortable in the API (for example `api/src/organization/loaders/load-organization-connections-by-user-id.js`).
- Domain discovery runs per domain on request (`scans.discovery {domain, orgId}`), not on a schedule.

---

# What changed in v2

| # | Decision | What it means for the plan | Where |
| - | -------- | -------------------------- | ----- |
| 1 | **Domains stay the anchor** | `domains` keeps its role, keys and edges. IPs, certificates, services, components, cloud endpoints, lookalikes and repositories are derived from domains and stored in one `domainAssets` collection, linked by edges. There is no `domains` → `assets` migration | B1, 1.1, 2.3, 2.4, 2.7, 2.10, 2.12 |
| 2 | **Two finding categories** | Negative guidance tags become `gc-compliance` findings. Any finding that breaks an Appendix G or H requirement carries that requirement's tag ID (takeovers `dns5`/`dns6`, lookalikes `dns2`/`dns3`) and is `gc-compliance` (B7). Everything else is `threat-exposure`. Positive and neutral tags stay on scan results. Rollups always report the two separately | B1, 1.1, 3.2, 5.1 |
| 3 | **No sector or zone** | The deprecated `orgDetails.sector` and `zone` fields are removed. The sector taxonomy, sector view and sector rollups are out of the plan. Grouping for reports uses tags | 0.10, 1.2, 1.5, 5.2 |
| 4 | **Complete compliance replaces tiers** | Tier 1–3 summaries are retired. Operators and execs see two headline measures, domains fully web-compliant and fully email-compliant, plus a compliance roadmap per domain. The web roadmap is new and modelled on the existing DMARC phases | 1.8, C1, C2, 1.5 |
| 5 | **Protected B partner data is optional** | CCCS ObservationDeck and SSC ASM data are Protected B; Tracker is unclassified. No work item depends on them. They're used only if an unclassified extract is agreed | Classification, Phase 2, 2.8, 2.11, 4.1 |
| 6 | **Public or internal, per domain** | Each domain carries a `reachability` label (public, internal, unknown), set by the system from DNS and overridable by operators | 1.2 |
| 7 | **Tags reworked** | One shared catalogue visible to every user, with categories. Tags are applied by system rules or by operators, and every list, chart and report can filter and group by them | 1.10 |
| 8 | **Component inventory and patch lists** | What each web asset visibly runs (product and version) is asset data, outside findings, so a new vulnerability can be turned into a patch list immediately | 1.9, 3.3 |
| 9 | **Weekly per-org discovery** | Discovery runs once a week per organization across all its apexes, instead of on request per domain | 2.1 |
| 10 | **EASM wound down** | Defender EASM is used only for discovery today. It is removed (0.11) once weekly discovery is live, and no later item uses it: no EASM findings source, component data or CVE matching | 0.2, 0.11, 2.11 |
| 11 | **Requirement-based tag IDs** | Guidance tag IDs come from the requirement they test: the prefix names the Appendix G or H page (`dns`, `web`, `email`, `sys`, `ra`, `prn`, `atr`) and the number follows clause order. Existing `https`, `ssl`, `dmarc`, `spf` and `dkim` IDs stay | B7, 1.1, 2.1, 2.6, 2.7, 2.8, 2.10 |
| 12 | **More Appendix G checks** | Fourteen more requirements that can be checked passively: security headers, security.txt, certificate keys, deprecated GC technology, dangling A/PTR records, the 24-hour purge rule, stale SRV records, DNSSEC algorithms, zone transfers, unused registrations, bilingual alias domains, high-availability protection, exposed printers and remote-access portals | 0.12–0.15, 2.15–2.24 |
| 13 | **Untrusted-CA certificates** | A list of untrusted certificate authorities, kept by super admins, is matched against every certificate in the chain a domain serves. A match raises a `threat-exposure` finding that resolves when the chain no longer matches | 2.4, 2.25, 3.2, 4.6 |
| 14 | **Tabbed and scroller views** | Data pages can render as tabs (default) or as one scrolling page. Each user sets the choice as a preference | 0.8, B3, B5, C1, C2, 1.6 |

# Mandate and authority

## Instruments the roadmap rests on

| Code                              | Instrument                                                                                                                                       | What it gives TBS OCIO                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PSD 4.3.1**                     | Policy on Service and Digital, 4.3.1                                                                                                             | The Secretary of the Treasury Board conducts "risk-based monitoring, providing guidance, and recommending corrective actions" on compliance with the policy and on "departmental performance on service, information, IT and cyber security management". This is the basis for Tracker's monitoring, scorecards and ranking                                                                                                                                 |
| **PSD 4.3.2**                     | Policy on Service and Digital, 4.3.2                                                                                                             | TBS advises deputy heads when "significant incidents of non-compliance" are found. This is the basis for exec reporting and alerts on non-compliance                                                                                                                                                                                                                                                                                                        |
| **PSD 4.4.16–17**                 | Policy on Service and Digital, 4.4.16 and 4.4.17                                                                                                 | The CIO of Canada defines GC cyber security requirements, and can direct "a deputy head to implement a specific response to cyber security events"                                                                                                                                                                                                                                                                                                          |
| **CSEMP**                         | GC Cyber Security Event Management Plan (effective 2026-05-19)                                                                                   | TBS OCIO co-chairs it with CCCS and does "assessment of government-wide program and service impact of cyber threats, vulnerabilities and security incidents". This is the basis for advisory-impact views                                                                                                                                                                                                                                                   |
| **ECSS 2.3.1**                    | GC Enterprise Cyber Security Strategy (2024), 2.3.1                                                                                              | "Implement tools to continuously identify, monitor, and manage the GC's attack surface, leveraging existing tools where possible". Also lists a GC Enterprise Vulnerability Management Program and "an integrated risk management platform… that resonates with senior management"                                                                                                                                                                          |
| **DSD-G Web / Email / DNS / Sys** | Directive on Service and Digital, Appendix G: Standard on Enterprise IT Service Common Configurations (web sites, email, DNS, system management) | The requirements Tracker scores. Web: HTTPS, HSTS, TLS 1.2+, security.txt (4.5). Email: DMARC (p=none minimum), SPF, DKIM, `dmarc@cyber.gc.ca` in RUA. DNS: register domains in the Central Domain Registry Service (1.1), review adjacent names against squatting (1.3), keep records pointing to valid GC resources and purge stale ones within 24 hours (2.2–2.3), DNSSEC (3.1.3, 3.1.7). Sys: management interfaces not exposed to the Internet (4.1.2) |
| **DSD-G RA / Print / PKI / AppHost** | Directive on Service and Digital, Appendix G: remote access, printer, PKI and application hosting configurations | RA: remote-access services encrypt per ITSP.40.062 and ITSP.40.111 (1.1), are configured as edge devices per ITSM.80.101 (2.1), and are patched (3.3). Print: no external network access to multi-function devices (4.1.8). PKI: ITSP.40.111 algorithms; no MD5 or SHA-1 with digital signatures (4.1). AppHost: unsupported technologies can't be deployed to the public cloud or SSC data centres (2.1) |
| **DSD-H** | Directive on Service and Digital, Appendix H: Standard on At-Risk IT, including the deprecated GC technologies list (`canada-ca/TBS-OCIO-ESP/deprecated-obsoletes`) | Dates after which technologies are discontinued, for example Windows Server 2008 and 2012, SharePoint 2013, and SharePoint 2016 and 2019 (discontinued July 14, 2026) |
| **VMG**                           | TBS Guideline on Vulnerability Management (2026-04-27)                                                                                           | Advisory, not mandatory. Recommends KEV, EPSS and CCCS alerts for prioritization; MTTR and SLA-compliance metrics; remediation timelines; risk acceptances that expire within 12 months; a CVD pathway per organization                                                                                                                                                                                                                                     |
| **CCCS guidance**                 | ITSP.40.062, ITSP.40.065                                                                                                                         | Technical guidance that the Appendix G configurations cite. Recommendations that appear only in CCCS guidance (MTA-STS, DANE) are shown as recommendations, not policy failures                                                                                                                                                                                                                                                                             |

## Responsibilities that stay with departments

Tracker records, tracks and reports these, but the decisions belong to the department:

- **Remediation and patching.** Deputy heads take "remedial action" (PSD 4.1.37–4.1.39). Departmental CIOs patch "according to the departmental patch management plan" (DSD 4.3.27).
- **Vulnerability identification and corrective action.** Departments do this under the Directive on Security Management, B.2.3.7.2–.3.
- **Residual-risk acceptance.** It needs "an individual who has the required authority" (DSM B.2.6.4), under authorities the deputy head sets (PGS 4.1.2).
- **Security testing of their own systems.** Departments, SSC and CCCS run this. Tracker takes in the results (work item 4.1) and runs only the limited active checks in 2.13 (port and service scanning) and 2.14 (artifact probing), under the guardrails stated there.
- **Vulnerability disclosure programs.** These are per organization (VMG). Tracker supports enrolled departments.

## Partners

| Partner                                                    | What they already provide                                                                                                                                                                                                                                               | How Tracker works with it                                                                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CCCS (CSE)**                                             | Lead technical authority for IT security. Sensors; ObservationDeck, which summarizes "departmental IT assets and their vulnerabilities"; external threat-surface notifications; alerts and advisories; DMARC aggregate reports; domain takedowns with industry partners | Consume public CCCS advisories and the DMARC data already shared. ObservationDeck and threat-surface data are Protected B and stay out of Tracker unless CCCS releases an unclassified extract. Refer active impersonation domains to CCCS. Don't duplicate CCCS services |
| **SSC**                                                    | Enterprise perimeter, email and network services; vulnerability scanning across SSC-managed assets; attack surface management (2026–27 plan); penetration testing; Cloud Guardrails validation                                                                          | SSC ASM and scan results are Protected B. Take them in only as an unclassified extract under a data-sharing agreement (2.11); otherwise departments record a reference to the SSC result on the finding (4.1)                                                                    |
| **Departmental privacy (ATIP) offices and legal services** | Privacy Impact Assessments (Directive on Privacy Practices 4.1.12), privacy protocols, legal opinions                                                                                                                                                                   | Required before leaked-credential data (2.9) and HackerOne researcher data (4.5) go live                                                                 |

## Classification

Tracker is an unclassified system. It holds public DNS, web and certificate data, plus departmental metadata about those assets. It must not store Protected B information. This affects the plan in three places:

- **Partner data.** CCCS ObservationDeck and threat-surface notifications, and SSC attack surface management and vulnerability scan results, are Protected B. They are nice to have, not dependencies. 2.11 takes them in only if an unclassified extract is agreed.
- **Validation evidence.** For Protected B test reports, Tracker records a reference (system, report ID, date), not the content (4.1).
- **Feeds.** Leaked-credential intelligence (2.9) comes from CCCS only if it can be released at the unclassified level.

## Exclusions

- National security systems (PSD 6.3).
- Agents of Parliament are outside PSD 4.3.1 monitoring (PSD 6.4.3). The scorecards exclude or label them.

---

# Part A — Gap analysis by CTEM stage

## Stage 1 — Scoping (what matters, and who owns it)

| Capability                                                                                                                            | Label      | Evidence / gap                                                                                                                                                                                                              | Work     |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Org tenancy, domain claims, verified orgs                                                                                             | ✅ Good    | `claims` edges, `verify-organization`                                                                                                                                                                                       | —        |
| Asset state (approved / dependency / monitor-only / candidate / requires-investigation)                                               | 🟡 Improve | `api/src/enums/asset-state.js`; CNAMEs on a monitor-only list are set to monitor-only automatically in `dns-processor`. Mixes confirmation, scope and owner type; no rejected state, review metadata or shared scope policy | 1.2      |
| Policy scopes (Policy on Service and Digital `psd`, Policy on Government Security `pgs`)                                              | ✅ Good    | `organization.policies`, `enums/chart-summary-scope.js`                                                                                                                                                                     | —        |
| Tags: shared catalogue, categories, system and operator tagging, reporting by tag | 🟡 Improve | `api/src/tags/` scopes tags by `ownership` (global / org / pending), so orgs can't see each other's tags; tags have no categories; system labels are a separate enum (`enums/domain-tag-label.js`: nxdomain, blocked, wildcard, powered-by-php…); auto-tagging is hardcoded in processors; charts and reports can't group by tag | 1.10 |
| Role-based access control (RBAC): user / admin / owner / super_admin                                                                  | ✅ Good    | `api/src/access-control.js`                                                                                                                                                                                                 | —        |
| Government-wide read-only role for TBS execs                                                                                          | 🟡 Improve | Only super_admin sees everything                                                                                                                                                                                            | 1.3      |
| Unclaimed-asset attribution and inventory hygiene                                                                                     | 🟡 Improve | The "Unclaimed" org exists; `domain-cleanup` is suspended in prod                                                                                                                                                           | 0.6, 2.1 |
| Crown jewels / business context: criticality, service tier, mapping assets to the business services they support, data classification | ❌ Missing | Only the `highAvailability` hint exists; nothing feeds prioritization                                                                                                                                                       | 1.2      |
| Per-asset technical owner / contact                                                                                                   | ❌ Missing | Ownership is org-level only                                                                                                                                                                                                 | 1.2      |
| Public vs internal reachability per domain | 🟡 Improve | `dns-processor/service.py` computes `isPrivateIp` per resolved IP and skips the web scan when every IP is private, but nothing is stored on the domain or shown | 1.2 |
| Deprecated organization `sector` and `zone` fields | 🟡 Improve | Still in `orgDetails` and exposed, sortable and editable through the API; not to be used | 0.10 |
| Department risk-acceptance authority (who can accept residual risk, per DSM B.2.6.4)                                                  | ❌ Missing | Only super admins can ignore CVEs today                                                                                                                                                                                     | 4.3      |
| Reconciliation with the Central Domain Registry Service (DSD-G DNS 1.1)                                                               | ❌ Missing | No link between Tracker's inventory and the GC registry                                                                                                                                                                     | 2.1      |
| Vendor and contractor-managed asset detail (name, contact, contract)                                                                  | ❌ Missing | No vendor fields on assets or claims                                                                                                                                                                                        | 1.2      |
| Scoping campaigns (saved review or scan targets)                                                                                      | ❌ Missing | No way to define a review or scan target from asset state, criticality and tags                                                                                                                                             | 5.4      |

## Stage 2 — Discovery (full asset footprint)

| Capability                                                                                                                                 | Label      | Evidence / gap                                                                                                                                                 | Work          |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Hostname inventory, daily dispatch                                                                                                         | ✅ Good    | `scanners/domain-dispatcher` (daily 20:00 UTC)                                                                                                                 | —             |
| DNS footprint: A, CNAME chain, MX, NS, SOA, wildcard, lame delegation                                                                      | ✅ Good    | `scanners/dns-scanner`                                                                                                                                         | —             |
| Email records: SPF, DKIM (with selector sync), DMARC, RUA validation                                                                       | ✅ Good    | `dns-scanner`, `services/update-selectors`                                                                                                                     | —             |
| TLS and certificate detail per scan (chain, SANs, revocation via CRLite, PQC)                                                              | ✅ Good    | `scanners/web-scanner/scan/tls_scanner`                                                                                                                        | —             |
| HTTP redirect chain, headers, security.txt                                                                                                 | ✅ Good    | `endpoint_chain_scanner`, `security_txt_check.py`                                                                                                              | —             |
| Microsoft Defender EASM (seeding, labelling, CVE import) | 🟡 Improve | Used today only for asset discovery (`add-domain-to-easm`, `label-known-easm-assets`, `add-easm-assets-to-tracker`); the CVE import is suspended. Being wound down: weekly discovery (2.1) and the CT monitor (2.2) replace it, then it is removed | 0.11 |
| Subdomain enumeration | 🟡 Improve | Findomain runs on request per domain (`scans.discovery {domain, orgId}`), for super admins only ("beta"); the frontend button is orphaned. Move to a weekly run per organization | 2.1 |
| WHOIS / RDAP                                                                                                                               | 🟡 Improve | `dns-scanner/ns_registrar.py` exists but `ENABLE_RDAP_LOOKUP=false` everywhere; no registrant/expiry fields; no UI                                             | 0.4           |
| DNS extras: CAA, MTA-STS, TLS-RPT, BIMI, DANE, full DNSSEC validation                                                                      | 🟡 Improve | DNSSEC is minimal, though it's a DSD-G DNS requirement. MTA-STS and DANE are CCCS recommendations. CAA, TLS-RPT and BIMI have no GC requirement                | 2.6           |
| Certificate inventory as assets (expiry calendar, issuer/CA mix, Entrust-style distrust events)                                            | 🟡 Improve | Collected per scan only; `hasEntrustCertificate` is a one-off flag                                                                                             | 2.4, 2.25 |
| Certificates from untrusted CAs (list-based chain check) | ❌ Missing | Only `hasEntrustCertificate` flags one CA; no list or chain check | 2.25 |
| Web component inventory (product and version per web asset) and patch lists | 🟡 Improve | PHP only (`web-processor/php_detection.py`, `php-*` domain tags). EASM web components sit inside `additionalFindings` (suspended), so there's no quick answer to "which of our sites run nginx 1.18?" | 1.9 |
| CPE → CVE matching | 🟡 Improve | Exists only in the suspended EASM import (`import-easm-additional-findings/clients/kusto_client.py`) | 1.9, 2.8 |
| Scan history / change timeline per asset                                                                                                   | 🟡 Improve | Scans are stored, but the UI fetches only the latest (`limit: 1`)                                                                                              | 2.5           |
| Domain-centred asset graph (domain → IP → service, domain → certificate, component, cloud endpoint, lookalike) with a graph explorer view | ❌ Missing | Only domains are assets; everything else hangs off scan results | 1.1, 2.3, 5.5 |
| IPs, ASN and geolocation as first-class assets                                                                                             | ❌ Missing | IPs are attributes of scans; ASN and geolocation come only from the suspended EASM data                                                                        | 2.3           |
| Continuous discovery with attribution confidence: passive DNS, CT logs, reverse WHOIS, ASN/IP-range attribution, "why we think this is yours" | ❌ Missing | Findomain on request plus EASM; no confidence score or explanation. CCCS and SSC hold complementary data, but it is Protected B, so Tracker's own passive collection has to carry this | 2.1, 2.2 |
| Internet-wide port/service fingerprinting from passive data (banner → product/version)                                                     | ❌ Missing | EASM only (suspended)                                                                                                                                          | 2.8, 2.13     |
| Native certificate transparency (CT) log monitoring                                                                                        | ❌ Missing | Only indirectly via Findomain                                                                                                                                  | 2.2           |
| Lookalike / typosquat domains: detection, defensive-registration recommendations (DSD-G DNS 1.3), referral of active impersonation to CCCS | ❌ Missing | —                                                                                                                                                              | 2.7           |
| Cloud-hosted assets: storage and hosting endpoints under GC names (S3 / Azure Blob / GCS / app hosting), found from DNS                    | ❌ Missing | Only takeover fingerprints mention cloud providers                                                                                                             | 2.10          |
| Exposed management interfaces (admin/login panels, RDP/SSH/DB) and dev/staging sites, from passive data (DSD-G Sys 4.1.2)                  | ❌ Missing | —                                                                                                                                                              | 2.10, 2.14    |
| Leaked credentials and secrets in public code repos                                                                                        | ❌ Missing | No feeds or secrets scanning anywhere in the repo                                                                                                              | 2.9           |
| Dangling A/AAAA and PTR records (DSD-G DNS 2.2) | ❌ Missing | The takeover scanner checks only CNAME and NS records | 2.15 |
| Stale SRV records (DSD-G DNS 2.5) | ❌ Missing | No SRV queries | 2.17 |
| Zone transfers allowed by public nameservers (DSD-G DNS 3.1.1) | ❌ Missing | No zone-transfer check | 2.19 |
| Registered domains no longer in use (DSD-G DNS 1.4) | ❌ Missing | NXDOMAIN subdomains are handled by `domain-cleanup`; unused registered apexes aren't flagged | 2.20 |
| Reversed-acronym bilingual email alias domains (DSD-G Email 2.5) | ❌ Missing | — | 2.21 |
| Internet-exposed printers and multi-function devices (DSD-G Print 4.1.8) | ❌ Missing | Needs service data (2.8) | 2.23 |
| Internet-facing remote-access portals (VPN, VDI gateways), with product and version (DSD-G RA 1.1, 2.1, 3.3) | ❌ Missing | Scanned like any other host, with no role or product recorded | 2.24 |
| End-of-life software detection                                                                                                             | ❌ Missing | No end-of-life data or finding type                                                                                                                            | 2.8, 3.1      |
| Public repository inventory by ownership (sanctioned, employee, vendor, unrelated)                                                         | ❌ Missing | No repository assets or classification                                                                                                                         | 2.12          |
| Active port and service scanning of approved assets                                                                                        | ❌ Missing | No Tracker-run port scanner                                                                                                                                    | 2.13          |
| Sensitive artifact and admin-panel probing (.env, API docs, backups, directory listings)                                                   | ❌ Missing | No path checks against web assets                                                                                                                              | 2.14          |

## Stage 3 — Prioritization (what to fix first)

| Capability                                                                                                                   | Label      | Evidence / gap                                                                                                                      | Work     |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------- |
| HTTPS/HSTS/TLS pass/fail per DSD-G Web and ITSP.40.062                                                                       | ✅ Good    | `web-processor`, `guidance/tags_*.json`, `scanSummaryCriteria.json`                                                                 | —        |
| DMARC/SPF/DKIM pass/fail and DMARC phases per DSD-G Email and ITSP.40.065                                                    | ✅ Good    | `dns-processor`                                                                                                                     | —        |
| Tiered summaries (Tier 1 minimum requirements, Tier 2 improved posture, Tier 3 compliance) | 🟡 Improve | `summaries/TieredSummaries.js`, `CHARTS` in `services/summaries/summaries.py`. Tiers split attention across partial measures; the goal is complete web and email compliance. Only email has a step-by-step path (the DMARC phases in `dns-processor`) | 1.8 |
| Guidance tags as compliance findings | 🟡 Improve | Scan results carry positive, neutral and negative tags; negative tags roll up to `domains.negativeTags`. They have no lifecycle, owner or due date, and aren't in the same queue as other findings | 1.1 |
| Bilingual guidance tags with policy and technical links                                                                      | ✅ Good    | `guidance/`, `api/src/guidance-tag`                                                                                                 | —        |
| Guidance tag IDs that name the requirement they test | 🟡 Improve | Tags are grouped by technology (`https`, `ssl`, `dmarc`, `spf`, `dkim`); takeover and other findings have no tag | B7 |
| Web application security headers: Content-Security-Policy and X-Frame-Options (DSD-G Web 2.4) | ❌ Missing | All response headers are stored, but only HSTS is scored | 0.12 |
| security.txt published and valid (DSD-G Web 4.5) | 🟡 Improve | `security_txt_check.py` fetches it, but nothing scores it, and the UI (`SecurityTxt.js`) shows it to inside users only | 0.13 |
| Certificate key strength and full-chain signature hashes (DSD-G Web 1.4.2, PKI 4.1) | 🟡 Improve | Only the leaf certificate's signature hash is checked (`certificate_chain[0]`); key size isn't recorded | 0.14 |
| Deprecated GC technologies (DSD-H, DSD-G AppHost 2.1) | ❌ Missing | Only PHP versions are detected (`php_detection.py`); IIS and SharePoint version headers are ignored | 0.15 |
| DNSSEC algorithms and chain validation (DSD-G DNS 3.1.3, 3.1.7, 4.3) | ❌ Missing | `minimal_dnssec_check` relies on a resolver's AD flag and records no algorithms | 2.18 |
| High-availability services behind DoS protection and a GC-approved CDN (DSD-G Web 3.1.2–3.1.3) | ❌ Missing | The `highAvailability` flag drives only uptime checks | 2.22 |
| Regression detection                                                                                                         | ✅ Good    | `services/detect-decay`                                                                                                             | —        |
| Overall GC policy compliance verdict                                                                                         | 🟡 Improve | `status.policy` is vestigial (always `info`, set in `dns-processor/service.py`). It should be computed from DSD-G requirements only | 3.4      |
| ITSP.40.062 freshness                                                                                                        | 🟡 Improve | `tls-guidance.json` is a vendored copy with no sync                                                                                 | 3.5      |
| CVE severity (CVSS)                                                                                                          | 🟡 Improve | EASM-only, restricted to a "top 25" list, suspended in production                                                                   | 2.8, 3.1 |
| CCCS advisory → affected-asset mapping | 🟡 Improve | AL26-026 is hardcoded (`php_detection.py`, banner in `App.js`) | 1.9, 3.3 |
| Subdomain-takeover confidence                                                                                                | 🟡 Improve | Produced in prod, has no severity. Maps to the DSD-G DNS 2.2–2.3 rules on dangling records                                          | 3.2 |
| Threat-intel context per finding: CISA KEV, EPSS, public exploit code, matching CCCS advisory                                | ❌ Missing | No KEV/EPSS/threat-intel sources in the repo. VMG recommends all of them                                                            | 3.1, 3.3 |
| Contextual risk score: severity × exploitability (KEV, EPSS, exploit code) × asset criticality × internet reachability       | ❌ Missing | No scoring anywhere; CVSS buckets only (suspended)                                                                                  | 3.2      |
| Exposure workqueue: one deduplicated, ranked queue across all sources (compliance and threat findings) with status lifecycle | ❌ Missing | Compliance and CVEs live in separate, partial models; findings are never resolved                                                   | 1.1, 3.2 |
| Attack-path / chokepoint analysis: which single fix removes the most risk                                                    | ❌ Missing | Needs the unified asset graph                                                                                                       | 5.5      |
| Department and government ranking by exposure                                                                                | ❌ Missing | `getTop25Reports` CSV is the only proxy                                                                                             | 1.5, 5.2 |
| Fix-availability (patch readiness) per CVE                                                                                   | ❌ Missing | No fix-availability data on findings                                                                                                | 3.1      |
| Compensating-control awareness (CDN/WAF)                                                                                     | ❌ Missing | Reachability is not scored; no CDN/WAF detection or department-declared control                                                     | 3.2, 1.2 |

## Stage 4 — Validation (is it real, and is it fixed?)

| Capability                                                                                                                                                 | Label      | Evidence / gap                                                                                                                                                 | Work |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| Continuous daily rescan                                                                                                                                    | ✅ Good    | dispatcher cronjob                                                                                                                                             | —    |
| Passive takeover validation                                                                                                                                | ✅ Good    | Gives confidence levels                                                                                                                                        | —    |
| On-demand rescan                                                                                                                                           | 🟡 Improve | `requestScan` is web-only (no DNS/email); the live-results UI (`ScanDomain.js`, subscriptions) is orphaned; the only rate limit is the 30-minute pending guard | 0.5  |
| Risk acceptance and exception governance: reason, approver with delegated authority, expiry within 12 months, scheduled re-review; false-positive handling | 🟡 Improve | `ignoreCve` is super-admin only, per domain, with no reason, expiry or approver. Acceptance belongs to the department (DSM B.2.6.4)                            | 4.3  |
| Automatic fix verification and closure, with time-to-close evidence                                                                                        | ❌ Missing | `findings-processor` sets `status="active"` forever; EASM data is just overwritten                                                                             | 1.1  |
| Dangling records purged within 24 hours (DSD-G DNS 2.3) | ❌ Missing | Nothing tracks how long a dangling record stays open | 2.16 |
| Validation evidence from departmental, SSC and CCCS testing (penetration tests, SSC vulnerability scans) recorded against findings | ❌ Missing | No way to attach test results to a finding. Protected B reports can only be referenced, not stored | 4.1 |
| Validation from HackerOne researcher reports                                                                                                               | ❌ Missing | —                                                                                                                                                              | 4.5  |
| False-positive review loop to detector owners                                                                                                              | ❌ Missing | False positives are not fed back to the detector that raised them                                                                                              | 1.1  |

## Stage 5 — Mobilization (get it fixed, prove it)

| Capability                                                                                                                             | Label      | Evidence / gap                                                                                                           | Work         |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ | ------------ |
| Audit logs                                                                                                                             | ✅ Good    | `api/src/audit-logs`                                                                                                     | —            |
| Push HackerOne scope (CVD enrollment)                                                                                                  | ✅ Good    | `services/cvd-enrollment` (nightly)                                                                                      | —            |
| Org CSV exports                                                                                                                        | ✅ Good    | `Organization.toCsv`; does not include finding/CVE detail                                                                | —            |
| GC Notify digests (decay, monthly progress, footprint, MX change)                                                                      | 🟡 Improve | Compliance only; no alerts for new critical findings or SLA breaches; no per-user subscription to findings               | 2.5, 4.2     |
| GraphQL API for departments                                                                                                            | 🟡 Improve | No API keys or service accounts for external callers                                                                     | 4.4          |
| Advisory / alert banners                                                                                                               | 🟡 Improve | Hardcoded in `frontend/src/app/App.js`                                                                                   | 1.7, 3.3     |
| Remediation guidance content                                                                                                           | 🟡 Improve | Good for HTTPS/TLS/DMARC; none for CTEM exposures (takeover, typosquats, buckets, admin pages, CVEs, leaked credentials) | 4.6          |
| "What changed" alerting: feed and digest of new assets, ports, certificates, technologies and CVEs                                     | 🟡 Improve | Only `detect-decay` regressions and MX-change emails                                                                     | 2.5          |
| Advanced query language, saved searches, custom dashboards, scheduled reports                                                          | 🟡 Improve | Fixed filter builder (`DomainListFilters.js`) and CSV export only                                                        | 5.4          |
| Scanner platform health (retries, dead-letter, run metrics)                                                                            | 🟡 Improve | No run metrics or dead-letter handling visible                                                                           | 0.9          |
| Findings lifecycle (open → in progress → fixed / accepted / false positive)                                                            | ❌ Missing | —                                                                                                                        | 1.1          |
| Assignment, comments, due dates, SLAs by severity (VMG recommended timelines; each department's own patch plan)                        | ❌ Missing | —                                                                                                                        | 4.2          |
| Bi-directional ITSM / SIEM integration: ServiceNow, Jira, Sentinel, Splunk, STIX/TAXII, webhooks, API tokens                           | ❌ Missing | None of these appear anywhere in the repo                                                                                | 4.4          |
| HackerOne report ingestion and bi-directional status sync                                                                              | ❌ Missing | Today's sync is one-way, scope only                                                                                      | 4.5          |
| MTTR and SLA metrics (VMG)                                                                                                             | ❌ Missing | —                                                                                                                        | 5.1          |
| Executive risk posture: scorecards, trends, MTTR/SLA, ranking, peer benchmarking, briefing packs, Risk and Compliance Process evidence | ❌ Missing | Only the landing-page compliance summaries and super-admin CSVs                                                          | 1.6, 5.1–5.3 |
| SSO / federated login for GC identity providers                                                                                        | ❌ Missing | Email and TFA login only                                                                                                 | 4.7          |

## Frontend starting point

| Area          | Today                                                                                                                                                                           | Problem for the new views                                                                                             | Work          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------- |
| Layout        | `app/App.js` (457 lines) holds the routes, the banners and the nav. `TopBanner.js`, `Navigation.js` (horizontal links, hidden on mobile), `FloatingMenu.js`, `Footer.js`        | No app shell, sidebar or scope switcher; content width unconstrained (`components/Layout.js`)                         | 0.8           |
| Folders       | Grouped by page; `guidance/` is really the domain detail page                                                                                                                   | Names reflect history rather than features                                                                            | 0.8, 1.4      |
| Data          | `graphql/queries.js` (1,427 lines, about 38 page-shaped queries); `useQuery` is called directly with about 160 copies of the toast error handling                               | No hooks layer                                                                                                        | 0.8           |
| Lists         | Card lists (`DomainCard`, `OrganizationCard`, `AdminDomainCard`); the filter builder is duplicated in `DomainsPage.js` and `OrganizationDomains.js`                             | Low density; no bulk actions                                                                                          | 0.8, 1.4      |
| Tables        | `components/TrackerTable.js` (react-table v7)                                                                                                                                   | v7 is unmaintained and has no column visibility, pinning or virtualization                                            | 0.8           |
| Charts        | d3 `Doughnut`/`RadialBarChart`, visx `HistoricalSummariesGraph` (fixed 1200×600); history logic duplicated in `LandingPageSummaries.js` and `OrganizationDetails.js`            | Not responsive or themeable; no KPI tiles, sparklines or rankings                                                     | 0.8           |
| Summaries     | `summaries/TieredSummaries.js` with `TierOneSummaries`, `TierTwoSummaries`, `TierThreeSummaries`; also used on the landing page and My Tracker | Tiers are replaced by complete web and email compliance and a compliance roadmap | 1.8 |
| Theme         | `theme/canada.js` raw colours, Noto Sans, 9 component overrides                                                                                                                 | No colour mode or semantic tokens; ~215 hard-coded `white`/`black`/`gray.N` props and 20 hex literals break dark mode | 0.8           |
| Roles         | Inline guards in `App.js`, `withSuperAdmin` per component; `IS_USER_SUPER_ADMIN` queried in 5 places                                                                            | No permission model to switch views by persona                                                                        | 0.8, 1.3      |
| Feature flags | `ABTestWrapper` ("inside user" sees variant B)                                                                                                                                  | A flag system in disguise                                                                                             | 1.7           |
| Dead code     | `AdditionalFindings.js`, `CveIgnorer.js`, `IgnoredCves.js`, `ScanDomain.js`, `SubdomainDiscoveryButton.js`, `graphql/subscriptions.js`                                          | Reusable for Exposures, Validation and Candidates                                                                     | 0.5, 2.1 |
| Bugs          | 404 route has no `path`; `loginRequired` never passed to `OrganizationDetails`; asset-state filter values wrapped in `t`; `GET_TOP_25_REPORT` called with unsupported `filters` | —                                                                                                                     | 0.1           |

**Worth keeping:**

- The technical detail views: `WebTLSResults.js`, `WebConnectionResults.js`, `EmailGuidance.js`, `DmarcReportPage.js`, `GuidanceTagDetails.js`
- Lingui i18n
- Apollo with relay pagination
- `useSearchParam`, which stores view state in the URL
- `lazyWithRetry` code splitting
- `NotificationBanner` dismissal

---

# Part B — Target architecture

## B1. Domain-centred asset and finding model (the keystone)

Most Missing items depend on this model. It is built in work item 1.1 and extended in Phase 2.

- **`domains` stays the anchor**

  - Every asset Tracker knows about starts from a GC domain. Ownership, scope, criticality and reachability are decided at the domain and its `claims` edge, and every derived asset inherits them.
  - `domains` keeps its keys, documents and edges (`claims`, `domainsDNS`, `domainsWeb`, `favourites`, `ownership`). There is no `domains` → `assets` migration.

- **`domainAssets`** (recommended: one collection with a `type` field)

  - Types: `ip`, `certificate`, `service` (ip:port), `component` (product and version, 1.9), `cloud_endpoint`, `lookalike_domain`, `repository` (2.12).
  - Natural keys make shared assets one document: an IP, a certificate fingerprint or a component CPE used by many domains is stored once.
  - **`domainsToAssets`** edges link a domain to each derived asset. Each edge carries a `relation` (`resolves_to`, `presents_certificate`, `runs_component`, `cname_to`, `impersonated_by`, `referenced_by`), plus `source`, `firstSeen` and `lastSeen`. **`assetLinks`** edges link derived assets to each other (ip → service).
  - Derived assets have no `claims`. Their org, scope and reachability come from the domains that link to them, so an IP linked from two departments' domains shows in both.
  - Alternative: one collection per type (`ips`, `certificates`, `services`, `components`…). That gives per-type schemas and indexes, but each new type adds a collection, an edge collection and loaders. The single collection is recommended because asset detail, the graph explorer (5.5) and finding lookups are then one traversal from the domain. Decide in 1.1.

- **`findings`**

  - One model for compliance failures, CVEs, takeovers, lookalikes, cloud endpoints, exposed management interfaces, leaked credentials, HackerOne reports and partner findings.
  - **`category`** is `gc-compliance` or `threat-exposure`:
    
    - `gc-compliance` findings come from **negative guidance tags** raised by `dns-processor` and `web-processor`. Each carries the guidance tag ID, the control (HTTPS, HSTS, TLS, SPF, DKIM, DMARC…), its `requirementLevel` (2.6) and the compliance roadmap step it blocks (1.8).
    - Findings from other detectors (takeover, lookalike, DNS hygiene, exposed printers and so on) are also `gc-compliance` when they break an Appendix G or H requirement. They carry that requirement's tag ID (B7).
    - Positive and neutral tags stay on the scan results, as evidence of a pass or as information. They don't become findings.
    - Every other source produces `threat-exposure` findings.
    - A certificate from an untrusted CA (2.25) stays `threat-exposure` until a GC requirement is confirmed.

  - Fields: `domain` (always set), `domainAsset` (when the finding is on a derived asset), `category`, `source`, `type`, `severity`, `confidence` (suspected, probable, confirmed), `evidence {host, url, port, proof}`, `riskScore`, `status` lifecycle, `assignee`, `dueDate`, `slaClass`, `acceptance {reason, approver, approverAuthority, expiry}`, `validation {source, result, evidence, at}`, `firstSeen` / `lastSeen` / `resolvedAt`, `externalRefs` (H1 report ID, ITSM ticket, CCCS referral).

- **Component inventory** (1.9) is asset data, not findings. `component` assets and `runs_component` edges record what each web asset visibly runs, so a new vulnerability can be matched to a patch list before any CVE, advisory or finding exists.

- **Findings bus**

  - `scanners/findings-processor` stays the generic `scans.findings.*` sink. It already deduplicates and tracks `firstSeen` / `lastSeen` / `occurrenceCount`.
  - Every detector and feed publishes there, including the processors' `gc-compliance` findings and any partner connector (2.11).

- **Enrichment stage** (a new NATS service): adds NVD, KEV, EPSS and CCCS advisory data, then computes the risk score.
- **Event stream**: lifecycle changes publish `findings.events.*`. Notify alerts, webhooks, ITSM connectors and the "what changed" feed all subscribe to it.
- **Rollups**: `services/summaries` extends `organizationSummaries` / `chartSummaries` with full web and email compliance, the compliance roadmap step mix, exposure, MTTR and SLA metrics. `gc-compliance` and `threat-exposure` are always counted separately. Exec screens read these precomputed rollups and never aggregate in the browser.

## B2. Personas and views

| Persona                              | Role                                   | View                                                                                                                 |
| ------------------------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Department analyst / sysadmin        | org `user`                             | **Operator** (read, triage own queue, rescan)                                                                        |
| Department security lead             | org `admin` / `owner`                  | **Operator** + Org settings (assign, integrations, CVD)                                                              |
| Department risk-acceptance authority | org role with the `riskAuthority` flag | **Operator**; approves risk acceptances (DSM B.2.6.4)                                                                |
| TBS executive                        | new `gc_viewer`                        | **Exec** (`/gc/*`, read-only); asset drill-down opens operator pages read-only. Can't change findings or accept risk |
| Department CIO / DG (later)          | org role + exec flag                   | Department-scoped exec mode (`/o/:org/exec`)                                                                         |
| Tracker operator                     | `super_admin`                          | Admin (`/admin/*`) plus both views                                                                                   |
| Public                               | —                                      | Public landing with verified summaries                                                                               |

## B3. Visual direction: Chakra as a security console

**Principles:**

- **Data first.** Numbers, tables and trends replace large doughnuts and cards.
- **Calm by default, loud for risk.** Neutral greys, with colour reserved for severity and status.
- **GC identity stays.** The Federal Identity Program (FIP) signature and wordmark go in the top bar, and the Canada.ca footer links stay. Public pages keep the current Canada.ca-like look.
- **No status by colour alone.** Every status pairs an icon or text label with its colour (WCAG 2.1 AA, per the GC Standard on Web Accessibility).

**Theme (`theme/canada.js` → `theme/` with tokens):**

- **Colour mode.** Chakra `config: { initialColorMode: 'system', useSystemColorMode: true }`, with a toggle in the user menu. The choice is saved per user (an API user preference field).
- **Semantic tokens.** Components use these names instead of raw colours:

| Group        | Tokens                                                           |
| ------------ | ---------------------------------------------------------------- |
| Surfaces     | `bg.canvas`, `bg.surface`, `bg.raised`, `bg.subtle`              |
| Borders      | `border.default`, `border.strong`                                |
| Text         | `fg.default`, `fg.muted`, `fg.onAccent`                          |
| Brand accent | `accent` (Tracker orange `#E65225`, tuned per mode for contrast) |
| Severity     | `severity.{critical,high,medium,low,info}`                       |
| Status       | `status.{pass,fail,info,unknown}`                                |
| Charts       | `chart.{1..8}`                                                   |

Severity and status tokens each come as a `fg` / `bg` / `border` triplet.

- **Typography.** Noto Sans with tabular numerals for metrics; Noto Mono for technical values (IPs, ciphers, records).
- **Density.** `comfortable` (exec) and `compact` (operator, 32px table rows) size variants.
- **Migration.** A codemod in `scripts/` maps `bg="white"` → `bg.surface`, `color="black"` → `fg.default`, `gray.50/100` → `bg.subtle`, and so on. A lint rule then bans raw colour literals outside `theme/`.

**Shared components (`components/ui/`):**

| Group    | Components                                                                                                                                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell    | `AppShell`, `SideNav`, `TopBar`, `ScopeSwitcher`, `CommandPalette` (Ctrl+K / ⌘K), `PageHeader`, `Breadcrumbs`, `SectionLayout` (tabs or scroll, section index, lazy sections), `ViewModeToggle`                                                                                                                                    |
| Data     | `DataTable` on `@tanstack/react-table` v8 (sorting, column visibility, row selection, sticky header, relay-cursor server pagination), `FilterBar` (chip-style, URL-synced; replaces `DomainListFilters`/`FilterList`), `SavedViews`, `DetailDrawer` |
| Metrics  | `KpiTile` (value, delta, sparkline, target), `TrendChart` (responsive visx with a table alternative), `RankingBar`, `Heatmap`, `SeverityBadge`, `StatusPill`, `RiskScore`                                                                           |
| Feedback | `EmptyState`, `ErrorState`, `SkeletonTable`, `useApolloToast` (replaces ~160 inline toast copies)                                                                                                                                                   |

## B4. App shell, routing and permissions

Two layouts:

- **`PublicLayout`**: landing, sign-in, guidance, terms.
- **`ConsoleLayout`**: everything behind sign-in.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [GoC sig] Tracker │ Scope: [Health Canada ▾]  [⌘K Search…]   🔔  EN/FR  ◐  👤 │
├────────────┬─────────────────────────────────────────────────────────────┤
│ OPERATOR   │ Breadcrumb › Page title                       [Actions]     │
│ ▸ Overview │                                                             │
│ ▸ Exposures│   (page content)                                            │
│ ▸ Assets   │                                                             │
│ ▸ Compliance                                                             │
│ ▸ Email/DMARC                                                            │
│ ▸ Changes  │                                                             │
│ ▸ Validation                                                             │
│ ▸ Reports  │                                                             │
│ ▸ Org settings (admin)                                                   │
│ ─────────  │                                                             │
│ EXEC       │  ← only for gc_viewer / super_admin                         │
│ ▸ GC overview · Departments · Policy · Advisories · Reports              │
│ ─────────  │                                                             │
│ ▸ Admin (super admin)                                                    │
└────────────┴─────────────────────────────────────────────────────────────┘
```

- **Admin.** The Admin area includes Untrusted CAs (2.25), with the other super-admin screens.
- **Scope switcher.** Lists the user's orgs and "All my orgs". Exec roles also get "Government of Canada".
- **Scope in the URL** (`/o/:orgSlug/...`, `/gc/...`) so links can be shared. A `?view=scroll|tabbed` parameter sets the view mode for one link (B5).
- **Exec and operator are separate route trees.** Users with both roles move between them through the sidebar.
- **Permissions.** `app/routes.js` route config with `requires: ['org:read'|'org:admin'|'gc:read'|'super_admin']`, plus a `usePermissions()` / `can()` hook backed by one current-user query that returns roles per org.

  - This replaces the inline guards in `App.js`, the `PrivatePage` conditions and `withSuperAdmin`.
  - The API stays the source of truth: every resolver still checks permissions in `api/src/access-control.js`, and `can()` only decides what the UI shows.

## B5. Frontend code organization

- **Feature folders.** `src/features/{exposures,assets,compliance,dmarc,changes,validation,reports,exec,org-settings,admin}/`, each with `pages/`, `components/`, `hooks/` and `graphql.js`.

  - Shared UI goes in `src/components/ui/`.
  - `guidance/` moves into `features/assets/` (the asset detail page) and `features/compliance/` (guidance tag content).

- **Data hooks.** `useDomains(filters)`, `useDomain(id)`, `useDomainAssets(domain, types)`, `useComponents(filter)`, `useFindings(filters)`, `useOrgSummary(org, range)`, `useGcScorecards()` and so on, wrapping `useQuery` and `useApolloToast`.

  - Queries are split by feature and built from shared fragments (`DomainStatusFields`, `SummaryFields`, `FindingFields`).
  - The history logic duplicated in `LandingPageSummaries.js` and `OrganizationDetails.js` becomes `useHistoricalSummaries()`.

- **Feature flags.** `useFlag('exposures-v1')` replaces `ABTestWrapper`. Flags come from API config, and the "inside user" setting becomes the beta-features flag. Every new screen ships behind a flag.
- **View mode.** Feature pages declare a sections list `{id, title, component}` and render it with `SectionLayout`. The preference comes from the current-user query, and `?view=` overrides it.
- **TypeScript.** Allowed (`.tsx`) for new `components/ui` and `features/*` code, with no big-bang conversion.

## B6. Where today's pages go

| Today                                                | New home                                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| `/` landing                                          | `PublicLayout` landing; signed-in users are redirected to their default view |
| `/organizations`                                     | Exec: Department scorecards · Operator: the scope switcher                   |
| `/organizations/:org/summary`, `dmarc_phases`        | Operator Compliance · Exec Department detail                                 |
| `/organizations/:org/domains`, `/domains`            | Operator Assets                                                              |
| `/organizations/:org/users`, `/admin` org tabs       | Operator Org settings                                                        |
| `/domains/:domain/:tab` (`guidance/GuidancePage.js`) | Operator Asset detail                                                        |
| `/domains/:domain/dmarc-report`, `/dmarc-summaries`  | Operator Email/DMARC                                                         |
| `/my-tracker`                                        | Overview "Watched assets" (favourites become a watch list) plus saved views  |
| `/admin` super-admin menu                            | `/admin/*` (orgs, users, global tags, audit logs, platform health)           |
| `/user`                                              | User menu → Profile (notification preferences, theme)                        |

Keep redirects from every old URL, because users have bookmarks and emails link to these pages.

## B7. Requirement-based guidance tag IDs

Every finding that breaks a GC requirement carries a guidance tag whose ID comes from that requirement. The prefix names the Appendix G (or H) page, and the number orders tags by clause within the page. A takeover is `dns5` because it breaks DNS 2.2, whichever detector found it.

**Rules:**

- **Prefixes for new families:** `dns` (DNS), `web` (Web sites, beyond HTTPS and TLS), `email` (Email, beyond SPF, DKIM and DMARC), `sys` (System management), `ra` (Remote access), `prn` (Printer), `atr` (Appendix H at-risk IT).
- **Existing families stay.** Scan results, `negativeTags` and summaries already store `https` and `ssl` (Web 1.1–1.6) and `dmarc`, `spf` and `dkim` (Email 1.3). New TLS and certificate checks extend `ssl`.
- **Numbering.** Numbers follow clause order within the page and are never reused. A retired tag keeps its ID.
- **Tag entries.** Each entry in `guidance/tags_*.json` records `requirement` (for example `DSD-G DNS 2.2`), `requirementLevel` (required, recommended or informational, 2.6), EN/FR text and links.
- **Category.** A negative tag makes its finding `gc-compliance` (B1). Threat detail (takeover confidence, KEV, EPSS) still feeds the risk score (3.2). Findings with no GC requirement behind them (a CVE with no matching rule, a leaked credential, a public repository) have no guidance tag and stay `threat-exposure`.
- **Rollout.** A new `required` tag runs as `informational` for one monthly cycle, announced with a banner (1.7), before it counts toward compliance numbers.

| Tag | Finding | Requirement | Level | Work item |
| --- | --- | --- | --- | --- |
| `dns1` | Name not in the Central Domain Registry Service | DSD-G DNS 1.1 | Required | 2.1 |
| `dns2` | Unregistered lookalike of a department domain: consider defensive registration | DSD-G DNS 1.3 | Recommended | 2.7 |
| `dns3` | Lookalike registered by a third party with live MX or web: refer to CCCS | DSD-G DNS 1.3 | Recommended | 2.7 |
| `dns4` | Registered domain unused for 180 days: review for de-registration | DSD-G DNS 1.4 | Recommended | 2.20 |
| `dns5` | Dangling CNAME: subdomain takeover risk | DSD-G DNS 2.2 | Required | 1.1 |
| `dns6` | Lame or exploitable NS delegation: takeover risk | DSD-G DNS 2.2 | Required | 1.1 |
| `dns7` | A/AAAA record points to a released cloud IP | DSD-G DNS 2.2 | Required | 2.15 |
| `dns8` | PTR record isn't forward-confirmed | DSD-G DNS 2.2 | Required | 2.15 |
| `dns9` | Dangling record open more than 24 hours | DSD-G DNS 2.3 | Required | 2.16 |
| `dns10` | SRV record whose target no longer resolves | DSD-G DNS 2.5 | Required | 2.17 |
| `dns11` | Zone transfer allowed | DSD-G DNS 3.1.1 | Required | 2.19 |
| `dns12` | Zone not DNSSEC-signed | DSD-G DNS 3.1.7 | Required | 2.6 |
| `dns13` | DNSSEC chain doesn't validate | DSD-G DNS 3.1.3, 3.1.7 | Required | 2.18 |
| `dns14` | DNSSEC key uses an unapproved algorithm or size | DSD-G DNS 3.1.7, 4.3 | Required | 2.18 |
| `dns15` | DS record uses a SHA-1 digest | DSD-G DNS 4.3 | Required | 2.18 |
| `web1` | Content-Security-Policy header missing | DSD-G Web 2.4 | Required | 0.12 |
| `web2` | X-Frame-Options missing and no CSP `frame-ancestors` | DSD-G Web 2.4 | Required | 0.12 |
| `web3` | High-availability service with no DoS mitigation or CDN | DSD-G Web 3.1.2 | Required | 2.22 |
| `web4` | High-availability service on a CDN that isn't GC-approved | DSD-G Web 3.1.3 | Required | 2.22 |
| `web5` | security.txt missing | DSD-G Web 4.5 | Required | 0.13 |
| `web6` | security.txt invalid or expired | DSD-G Web 4.5 | Recommended | 0.13 |
| `ssl26` | Certificate key below the ITSP.40.111 minimum | DSD-G Web 1.4.2, PKI 4.1 | Required | 0.14 |
| `ssl27` | SHA-1 or MD5 signature in the certificate chain | DSD-G PKI 4.1 | Required | 0.14 |
| `email1` | Reversed-acronym alias domain missing | DSD-G Email 2.5 | Recommended | 2.21 |
| `email2` | Alias domain without MX, SPF, DKIM or DMARC | DSD-G Email 2.5, 1.3 | Recommended | 2.21 |
| `sys1` | Management interface exposed to the Internet | DSD-G Sys 4.1.2 | Required | 2.10 |
| `sys2` | End-of-life software visible | DSD-G Sys 1.2 | Required | 2.8 |
| `atr1` | Deprecated GC technology in use | DSD-H, DSD-G AppHost 2.1 | Required | 0.15 |
| `ra1` | Remote-access portal TLS below ITSP.40.062 | DSD-G RA 1.1 | Required | 2.24 |
| `ra2` | Remote-access product version with a KEV-listed flaw or out of support | DSD-G RA 2.1, 3.3 | Required | 2.24 |
| `prn1` | Printer or multi-function device reachable from the Internet | DSD-G Print 4.1.8 | Required | 2.23 |

`ssl26` and `ssl27` are the next free `ssl` IDs after `ssl25`, the highest used in `web-processor` today; confirm against the guidance collection before assigning.

---

# Part C — Screens and the work that feeds them

## C1. Exec view (`/gc/*`): government-wide, read-only

**Design:**

- Comfortable density, large numbers, few colours.
- Every chart has a "view as table" option.
- Print and PDF styles for briefings.
- Data pages offer a tabbed view and a scroller view (0.8). The choice is a per-user preference. Exec pages already read as scrolling pages, so they get the section index only, in both modes.
- Every number drills down: GC → department → domain → derived asset.

| Screen                       | Content                                                                                                                                                                                                                                        | Available on existing data                                                                    | Full version needs                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **GC Overview** | Two headline KPIs against targets: % of domains fully web-compliant and % fully email-compliant. Compliance roadmap mix (how many domains sit at each web step and DMARC phase). Threat exposure shown separately: open criticals, KEV, MTTR, SLA %, untrusted-CA certificate count (2.25). Domains monitored, split public and internal; new domains (30 days). Compliance trend. Top 10 departments by gap to full compliance, and by open criticals. Active advisories with affected-department counts | Web and email compliance and trends from the existing `web` and `mail` summaries (`LANDING_PAGE_SUMMARIES`, `GET_HISTORICAL_CHART_SUMMARIES`); DMARC phase mix — 1.6 | Web roadmap mix — 1.8; public/internal — 1.2; exposure, MTTR, SLA — 5.1; advisories — 3.3; new domains — 2.5 |
| **Department scorecards** | Sortable ranking: % fully web-compliant, % fully email-compliant, roadmap step mix, per-control pass rates as the breakdown, exposure score, criticals, MTTR, SLA %, trend sparkline; department × control heatmap; filter by PSD/PGS scope, reachability and tag | Compliance columns via the server-side aggregate — 1.5 | Roadmap mix — 1.8; tag filter — 1.10; exposure / MTTR / SLA columns — 5.1, 5.2 |
| **Department detail** | Same KPIs for one department, its roadmap mix and trends, its 10 domains furthest from full compliance and its 10 worst by risk, and a link to its operator view (read-only) | `ORG_DETAILS_PAGE`, `GET_HISTORICAL_ORG_SUMMARIES` — 1.6 | Roadmap 1.8; worst domains by risk — 3.2 |
| **Policy compliance**        | DSD Appendix G common configurations (web sites, email, DNS, system management) and the CCCS guidance they cite: % compliant per requirement, gap to target, most common failing guidance tags. CCCS-only recommendations are shown separately | `ORG_NEGATIVE_FINDINGS`, `chartSummaries` — 1.6                                               | Real policy verdict — 3.4                                     |
| **Threat & advisory impact** | Per CCCS advisory, KEV entry, major CVE or component search (product and version range): affected departments and domains, remediation progress over time (CSEMP government-wide impact assessment) | — | 1.9, 3.1, 3.3 |
| **Reports**                  | Briefing packs and Risk and Compliance Process evidence (PDF/CSV), scheduled monthly snapshot                                                                                                                                                  | Existing super-admin CSVs                                                                     | 5.3, 5.4                                                      |

## C2. Operator view (`/o/:orgSlug/*`): department security operators

**Design:**

- Compact density, tables first.
- Data pages offer a tabbed view and a scroller view (0.8). The choice is a per-user preference.
- Keyboard triage: `j`/`k` to move between rows, `x` to select, `a` to assign, `e` to open, `/` to filter.
- The detail drawer opens beside the table so operators keep their place.
- Dark mode is first-class.
- Admin-only actions are gated with `can('org:admin')`.

| Screen                   | Content                                                                                                                                                                                                                                                                                                                                | Available on existing data                                                                            | Full version needs                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Overview** | My queue, SLA breaches this week, new exposures since last visit, full web and email compliance with this department's next roadmap steps, recent changes, scan health, watched domains | Compliance tiles from the existing `web` and `mail` summaries and DMARC phases — 1.4 | Roadmap next steps — 1.8; queue — 1.1; SLA — 4.2; changes — 2.5; scan health — 0.9 |
| **Exposures**            | Ranked table with a category facet (GC compliance or threat exposure): risk, severity, type, domain and derived asset, source (scanner, HackerOne, feed, and CCCS or SSC if an extract is agreed), KEV/EPSS badges, status, assignee, due date, first and last seen. Saved views. Bulk assign / status / request acceptance / ticket / rescan. Drawer with evidence, guidance, timeline, comments, tickets, H1 report, validation evidence | —                                                                                                     | Lifecycle 1.1 · risk 3.2 · KEV/EPSS 3.1 · workflow 4.2 · acceptance 4.3 · tickets 4.4 · H1 4.5 · guidance 4.6 · saved views 5.4 |
| **Assets** | Domain inventory table: per-control status, roadmap step, risk, public/internal, asset state, tags grouped by category, criticality, owner, last scan; bulk edit. Derived-asset sub-views (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories), each listing the domains it comes from. Candidates sub-view | Domains via `PAGINATED_ORG_DOMAINS`, `UPDATE_DOMAINS_BY_FILTERS` — 1.4 | Criticality/owner/reachability 1.2 · tags 1.10 · components 1.9 · candidates 2.1/2.2 · IP 2.3 · certs 2.4, 2.25 · lookalikes 2.7 · cloud 2.10 |
| **Components / patch list** | Search by product and version range ("nginx < 1.25.4", "PHP 8.1.x"); matching domains with owner, criticality, public/internal and last seen; CSV export; linked from each advisory | PHP detection results (`phpResult`, `php-*` tags) — 1.9 | Fingerprint library 1.9 · advisory match 3.3 · CVE match 2.8 |
| **Asset detail**         | Header: risk, criticality, owner, asset state, public/internal, rescan, watch. Tabs: Overview · Compliance roadmap · Exposures · Web/TLS · Email/DNS · Components · Certificates · Network · Registration (WHOIS) · DMARC · History                                                                                                                                                       | Web/TLS, Email/DNS and DMARC tabs re-host existing `guidance/*` components — 1.4                      | Roadmap 1.8 · Exposures 1.1 · Components 1.9 · Registration 0.4 · Certificates 2.4, 2.25 · Network 2.3/2.8 · History 2.5 · DNS extras 2.6                        |
| **Compliance** | Headline: % of domains fully web-compliant and fully email-compliant. Compliance roadmap: domains at each web step (1.8) and each DMARC phase, and for each domain its next step with the guidance tags that block it. Control-by-control breakdown (HTTPS, HSTS, TLS protocols, ciphers, curves, certificates and keys, security headers, security.txt, deprecated technology, SPF, DKIM, DMARC, DNSSEC, DNS hygiene), each labelled with its tag IDs (B7); recommended practices shown separately: pass/fail counts, failing domains, guidance, trend | `HistoricalSummariesGraph`, `AggregatedGuidanceSummary`, `DmarcPhaseStepper` — 1.4 (`TieredSummaries` retired) | Web roadmap 1.8 · policy verdict 3.4 |
| **Email / DMARC**        | Domain summary table and per-domain report                                                                                                                                                                                                                                                                                             | `DmarcByDomainPage.js`, `DmarcReportPage.js` (split into hook + presentational parts) — 1.4           | —                                                                                                                               |
| **Changes**              | Feed of new assets, ports, certificate and technology changes, regressions, new CVEs; filterable and subscribable                                                                                                                                                                                                                      | —                                                                                                     | 2.5                                                                                                                             |
| **Validation**           | Rescan requests with live status; validation evidence attached from departmental, SSC and CCCS testing (a reference only for Protected B reports); results history                                                                                                                                                                                                                | Revived `ScanDomain.js`, `subscriptions.js` — 0.5                                                     | 4.1                                                                                                                             |
| **Reports**              | Org CSV/PDF, Risk and Compliance Process evidence, scheduled reports                                                                                                                                                                                                                                                                   | `GET_ORGANIZATION_DOMAINS_STATUSES_CSV` — 1.4                                                         | 5.3, 5.4                                                                                                                        |
| **Org settings** (admin) | Users and risk-acceptance authorities, tags, SLA policy, CVD/HackerOne, integrations, audit log                                                                                                                                                                                                                                        | `AdminPanel.js` tabs moved here — 1.4                                                                 | SLA policy 4.2 · risk authority 4.3 · integrations 4.4 · H1 4.5                                                                 |

```
Exposures                                   [Saved: Critical+KEV ▾] [+ Filter]
┌─┬──────┬─────┬────────────────────┬──────────────────┬───────┬───────┬──────┐
│☐│ Risk │ Sev │ Finding            │ Asset            │ Status│ Owner │ Due  │
├─┼──────┼─────┼────────────────────┼──────────────────┼───────┼───────┼──────┤
│☐│  92  │ CRIT│ Subdomain takeover │ old.dept.gc.ca   │ Open  │ —     │ 2d ⚠ │
│☐│  81  │ HIGH│ CVE-… (KEV)        │ portal.dept.gc.ca│ In prog│ A.B. │ 6d   │
└─┴──────┴─────┴────────────────────┴──────────────────┴───────┴───────┴──────┘
 3 selected: [Assign] [Status] [Request acceptance] [Ticket] [Rescan]  ┌ drawer ┐
```

---

# Part D — Full-stack work items by phase

Each item lists only the layers it touches; "—" means no change. Exec and Operator name the screens from Part C. Each phase ships behind feature flags and keeps old routes working.

## Work item index

| ID   | Work item                                                                  | Basis                                 | Data | Pipeline | API | Exec | Operator |
| ---- | -------------------------------------------------------------------------- | ------------------------------------- | :--: | :------: | :-: | :--: | :------: |
| 0.1  | Frontend bug fixes                                                         | —                                     |      |          |     |  ✓   |    ✓     |
| 0.2  | Resolve the `additionalFindings` collision                                 | —                                     |  ✓   |    ✓     |     |      |          |
| 0.4  | WHOIS / RDAP                                                               | DSD-G DNS 1.1–1.4                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.5  | DNS/email on-demand rescan with live status                                | PSD 4.3.1                             |      |    ✓     |  ✓  |      |    ✓     |
| 0.6  | Re-enable domain cleanup                                                   | —                                     |      |    ✓     |     |      |          |
| 0.7  | Retire log4shell / spring4shell                                            | —                                     |      |    ✓     |     |      |          |
| 0.8  | UI foundations: tokens, dark mode, components, shell, `can()`              | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 0.9  | Scanner platform health                                                    | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.10 | Remove deprecated organization `sector` and `zone`                         | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 0.11 | Retire the EASM integration                                                | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.12 | Security response headers (CSP, X-Frame-Options)                          | DSD-G Web 2.4                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 0.13 | security.txt scoring                                                       | DSD-G Web 4.5                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 0.14 | Certificate key strength and full-chain signature hashes                   | DSD-G Web 1.4.2, PKI 4.1              |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.15 | Deprecated GC technology detection                                         | DSD-H, DSD-G AppHost 2.1              |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.1  | Domain-centred asset model, finding categories, lifecycle, auto-resolve    | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 1.2  | Criticality, owner, scoping, public/internal reachability                  | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.3  | `gc_viewer` role                                                           | PSD 4.3.1–4.3.2                       |  ✓   |          |  ✓  |  ✓   |          |
| 1.4  | Operator view on existing data                                             | PSD 4.3.1                             |      |          |  ✓  |      |    ✓     |
| 1.5  | Server-side GC/department compliance aggregates                            | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |          |
| 1.6  | Exec view on existing data                                                 | PSD 4.3.1–4.3.2                       |      |          |     |  ✓   |          |
| 1.7  | Feature flags and data-driven banners                                      | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 1.8  | Compliance roadmap replaces tiered summaries                               | DSD-G Web / Email, PSD 4.3.1          |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.9  | Web component inventory and patch lists                                    | ECSS 2.3.1, CSEMP                     |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.10 | Tags: shared, categorised, system or operator applied                      | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.1  | Weekly per-org subdomain enumeration, candidate review, registry reconciliation | ECSS 2.3.1, DSD-G DNS 1.1        |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.2  | CT log monitor + attribution confidence                                    | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.3  | IP / ASN / geolocation assets                                              | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.4  | Certificate inventory                                                      | DSD-G Web                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.5  | Scan history, diffs and "what changed"                                     | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.6  | DNS extras (DNSSEC; CCCS-recommended and informational records)            | DSD-G DNS 3.1, CCCS guidance          |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.7  | Lookalike / typosquat detection and CCCS referral                          | DSD-G DNS 1.3                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.8  | Ports and services → CVE                                                   | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.9  | Leaked credentials and secrets feed (after PIA and legal sign-off)         | ECSS 2.3.1, Privacy Act               |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.10 | Passive cloud-endpoint and management-interface detection                  | DSD-G Sys 4.1.2, DSD-G DNS 2.2        |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.11 | Optional partner findings sources (CCCS, SSC)                              | ECSS 2.3.1                            |  ✓   |    ✓     |     |      |    ✓     |
| 2.12 | Public repository inventory                                                | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.13 | Active port and service scanning                                           | To confirm                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.14 | Sensitive artifact and admin-panel probing                                 | DSD-G Sys 4.1.2; otherwise to confirm |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.15 | Dangling A/AAAA and PTR records                                            | DSD-G DNS 2.2                         |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.16 | 24-hour purge clock for dangling records                                   | DSD-G DNS 2.3                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.17 | Stale SRV records                                                          | DSD-G DNS 2.5                         |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.18 | DNSSEC algorithms and chain validation                                     | DSD-G DNS 3.1.3, 3.1.7, 4.3           |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.19 | Zone transfer exposure (after sign-off)                                    | DSD-G DNS 3.1.1; sign-off to confirm  |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.20 | Unused domain registrations                                                | DSD-G DNS 1.4                         |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.21 | Bilingual alias email domains                                              | DSD-G Email 2.3–2.5                   |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.22 | High-availability service protection (DoS mitigation, approved CDN)        | DSD-G Web 3.1.2–3.1.3                 |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.23 | Internet-exposed printers and multi-function devices                       | DSD-G Print 4.1.8                     |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.24 | Remote-access portal inventory and patch status                            | DSD-G RA 1.1, 2.1, 3.3                |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.25 | Untrusted-CA certificate detection                                         | DSD-G Web 1.3; to confirm             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.1  | Enrichment service (NVD, KEV, EPSS)                                        | VMG                                   |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.2  | Risk score and ranked queue                                                | VMG                                   |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.3  | CCCS advisories as data                                                    | CSEMP                                 |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.4  | Real policy compliance verdict                                             | DSD-G, PSD 4.3.1                      |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.5  | ITSP.40.062 sync                                                           | DSD-G Web 1.4                         |      |    ✓     |     |      |    ✓     |
| 4.1  | Validation evidence from departmental, SSC and CCCS testing                | DSM B.2.3.7                           |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.2  | Triage workflow: assignment, comments, SLAs, alerts                        | VMG, DSD 4.3.27                       |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.3  | Risk acceptance and exceptions                                             | DSM B.2.6.4, PGS 4.1.2, VMG           |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 4.4  | API tokens, webhooks, ITSM / SIEM connectors                               | PGS 4.1.9                             |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.5  | HackerOne reports and two-way status sync                                  | VMG (CVD), DSD-G Web 4.5              |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 4.6  | CTEM remediation guidance content                                          | PSD 4.3.1 ("providing guidance")      |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.7  | SSO / federated login                                                      | To confirm                            |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 5.1  | Exposure, MTTR and SLA rollups                                             | PSD 4.3.1, VMG                        |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 5.2  | Ranking, heatmap, peer benchmarking                                        | PSD 4.3.1                             |      |    ✓     |  ✓  |  ✓   |          |
| 5.3  | Briefing packs and Risk and Compliance Process evidence                    | PSD 4.3.1–4.3.2                       |      |    ✓     |  ✓  |  ✓   |    ✓     |
| 5.4  | Saved views, query language, dashboards, scheduled reports                 | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 5.5  | Asset graph explorer and attack-path analysis                              | ECSS 2.3.1                            |      |    ✓     |  ✓  |  ✓   |    ✓     |

## Phase 0 — Stabilize and foundations

### 0.1 Frontend bug fixes

- **FE:**

  - Add `path="*"` to the 404 route (`frontend/src/app/App.js` ~L412).
  - Pass or remove the `loginRequired` prop in `OrganizationDetails`.
  - Stop wrapping asset-state enum values in `t` (`OrganizationDomains.js`).
  - Remove the unsupported `filters` argument from `GET_TOP_25_REPORT`.

### 0.2 Resolve the `additionalFindings` collision

- **Data:** the EASM import (upsert on `{domain}`) and `findings-processor` (upsert on a hash key) can overwrite each other. The EASM import is retired (0.11), so `findings-processor` becomes the only writer. Archive and delete the EASM-shaped documents, which have no `findingKey`. Final home: `findings` (1.1).
- **Pipeline:** keep `import-easm-additional-findings` suspended until 0.11 deletes it.

### 0.4 WHOIS / RDAP

- **Basis:** DSD-G DNS 1.1–1.4 (register domains, de-register those no longer needed). Expiring and orphaned registrations are the signal.
- **Pipeline:** set `ENABLE_RDAP_LOOKUP` in the staging, then production, overlays. Extend `dns-scanner/ns_registrar.py` to keep registrar, creation/expiry dates, status codes and nameservers.
- **Data:** a `registration` sub-document on the DNS scan result, copied to the domain so it can be filtered.
- **API:** `DnsScan.registration` type.
- **FE Operator:** Asset detail → Registration tab, plus an "expires within 60 days" filter.

### 0.5 DNS/email on-demand rescan with live status

- **Pipeline:** `requestScan` publishes DNS scans as well, on `scans.requests_priority` with a `scanType` field. `dns-scanner` consumes the priority lane.
- **API:**

  - `requestScan(scanType: [WEB, DNS])` using the existing `ScanTypeEnums`.
  - Per-user and per-org rate limits on top of the 30-minute pending guard.
  - A scan-status subscription or polling field.

- **FE Operator:** a Rescan button in the asset header and in table bulk actions; a Validation screen showing live status, reviving `ScanDomain.js`, `RequestScanNotificationHandler.js` and `graphql/subscriptions.js`.

### 0.6 Re-enable domain cleanup

- **Pipeline:** remove `domain-cleanup-suspend-patch.yaml` after adding a dry-run mode and an audit log entry for each removal.

### 0.7 Retire log4shell / spring4shell

- **Pipeline:** delete `scanners/log4shell-*` and `scanners/spring4shell`, along with their k8s and CI references. They are exploit probes that send payloads to the target, and they subscribe to stale `domains.*` subjects.

### 0.8 UI foundations

- **FE (both views):**

  - Semantic tokens and colour mode (B3).
  - Colour codemod, plus the lint rule that bans raw colours.
  - `components/ui` (B3) and `AppShell` / `SideNav` / `TopBar` / `ScopeSwitcher` (B4).
  - `SectionLayout` and the `ViewModeToggle` in the page header and in Profile (B3). Every page with tabs is built on `SectionLayout` from the first new screen onward.
  - Route config with `can()`; `useApolloToast`.
  - jest-axe in CI.
  - Start the feature-folder move (B5).

- **API:** the current-user query returns roles per affiliated org and a `preferences { colorMode, viewMode }` field. The update-preferences mutation accepts both.
- **Data:** `users.preferences` gets `viewMode` (`tabbed` | `scroll`) next to `colorMode`.

### 0.9 Scanner platform health

- **Basis:** —
- **Pipeline:**

  - Retries and dead-letter handling for the scanner NATS subjects.
  - Per-scanner run metrics: last run, failures and queue depth.

- **Data:** scan-run records.
- **API:** a platform health query for super admins, and a per-org scan-health field.
- **FE Operator:** feeds the "scan health" tile on Overview.
- **FE Admin:** a platform health screen.

### 0.10 Remove deprecated organization `sector` and `zone`

- **Basis:** —
- **Data:** stop reading and writing `orgDetails.{en,fr}.sector` and `zone`. A migration removes the fields once nothing reads them (`database-migration/`).
- **API:** drop `sector` and `zone` from the `Organization` and `VerifiedOrganization` types, the create and update organization mutations, and the organization, affiliation and verified-organization order-field enums. Remove the sort branches in the organization and verified-organization loaders. If external API clients read the fields, mark them `@deprecated` for one release first.
- **Services:** remove the fields from `services/super-admin` and `services/org-footprint`.
- **FE:** remove sector and zone from `graphql/queries.js`, `graphql/mutations.js`, organization forms and sort options.
- There is no replacement taxonomy. Reports and charts that need a grouping use tags (1.10).

### 0.11 Retire the EASM integration

- **Basis:** — (decision: EASM is used only for asset discovery and is being wound down).
- **Now:**

  - Delete `azure-defender-easm/import-easm-additional-findings` (suspended in production), its CronJob and suspend patch.
  - Archive `domains.ignoredCves` and `domains.cveDetected` to the audit log, then remove them. They apply only to EASM CVE data, so they aren't migrated into `findings.acceptance` (4.3).
  - Remove `ignoreCve` / `unignoreCve` and the `additional-findings` API module, and delete the dead frontend code (`AdditionalFindings.js`, `CveIgnorer.js`, `IgnoredCves.js`).

- **Once weekly discovery (2.1) is live:**

  - Run 2.1 and the EASM discovery jobs side by side for a few weekly cycles, and compare the names each finds.
  - Then delete `add-domain-to-easm`, `label-known-easm-assets` and `add-easm-assets-to-tracker`, the `scans.add_domain_to_easm` subject and the `createDomain` publish to it, their k8s manifests, and the EASM and Kusto credentials.

- **Data:** domains that EASM added stay claimed as they are; their claims keep `discovery.source = easm` for history (2.1).
- **FE:** remove any EASM labels from the UI.

### 0.12 Security response headers (CSP, X-Frame-Options)

- **Basis:** DSD-G Web 2.4: "Web applications implement Content-Security-Policy, HSTS and X-Frame-Options response headers". HSTS is already scored.
- **Tags:** `web1` (CSP missing), `web2` (X-Frame-Options missing and no CSP `frame-ancestors`) (B7).
- **Pipeline:** no new requests. `web-processor` reads the headers `endpoint_chain_scanner` already stores for the final HTTPS response. A CSP `frame-ancestors` directive satisfies the framing check. A CSP that allows `unsafe-inline` scripts, or has no `default-src`, is noted as informational.
- **Data:** the new tags in a new `guidance/tags_web.json`, added to `scanSummaryCriteria.json` as required web criteria.
- **API:** `securityHeaders {csp, frameAncestors, xFrameOptions}` on the web connection result; `status.securityHeaders` on the domain, with a filter.
- **FE Operator:** a Security headers row in the Web/TLS tab, a Compliance control, and a filter.
- **FE Exec:** a requirement row on Policy compliance.

### 0.13 security.txt scoring

- **Basis:** DSD-G Web 4.5 ("Publish a security.txt"). Format follows RFC 9116.
- **Tags:** `web5` (missing, required) and `web6` (invalid or expired, recommended) (B7).
- **Pipeline:** no new requests. `web-processor` scores the result `security_txt_check.py` already fetches: missing at `/.well-known/security.txt`, served only over HTTP, no `Contact` field, or `Expires` in the past.
- **Data:** the tags; `status.securityTxt` on the domain.
- **API:** `status.securityTxt` and a filter; the existing `securityTxt` result object.
- **FE Operator:**

  - Show `SecurityTxt.js` to all users; it is currently limited to inside users (variant B).
  - Add a Compliance control.
  - Link a missing security.txt to CVD enrollment (4.5), since it tells researchers where to report.

- **FE Exec:** security.txt coverage per department (also used in 4.5).

### 0.14 Certificate key strength and full-chain signature hashes

- **Basis:** DSD-G Web 1.4.2 (ITSP.40.111 algorithms) and DSD-G PKI 4.1 ("Weaker algorithms, such as MD5 or SHA-1, must not be used in conjunction with digital signatures").
- **Tags:** `ssl26` (key below the ITSP.40.111 minimum), `ssl27` (SHA-1 or MD5 signature in the chain) (B7).
- **Pipeline:**

  - `web-scanner` already receives each certificate from sslyze. It starts recording the public key type, size and curve for every certificate in the chain.
  - `web-processor` flags RSA or DSA keys below 2048 bits, curves outside ITSP.40.111, and SHA-1 or MD5 signatures on any certificate except the self-signed trust anchor. Today only the leaf's signature hash is checked (`certificate_chain[0]`).
  - RSA-2048 is shown as phase-out, following the ITSP.40.111 transition timeline.

- **Data:** `publicKey {type, size, curve}` on each chain entry.
- **API:** the same fields on the certificate type of the TLS result.
- **FE Operator:** key and signature details per certificate in `WebTLSResults.js`, and a Compliance control. The certificate inventory (2.4) uses the same fields.

### 0.15 Deprecated GC technology detection

- **Basis:** DSD-H, the deprecated GC technologies list, and DSD-G AppHost 2.1 ("unsupported technologies cannot be deployed to the public cloud or Shared Services Canada (SSC) data centres").
- **Tag:** `atr1` (B7). General end-of-life software stays in 2.8 and 3.1 (`sys2`).
- **Pipeline:**

  - Generalize `php_detection.py` into a header fingerprint step that uses only headers already collected:
    - `Server: Microsoft-IIS/7.0` or `7.5` means Windows Server 2008; `8.0` or `8.5` means Windows Server 2012.
    - The `MicrosoftSharePointTeamServices` build means SharePoint 2013 (15.0), 2016 (16.0.4xxx) or 2019 (16.0.10xxx). 2016 and 2019 have been discontinued since July 14, 2026.
  - Match each result against `guidance/deprecated-technologies.json`, a copy of the TBS list with its dates, checked monthly for changes.
  - Record the header as evidence. Headers can be stale or spoofed, so header-based results are `probable`.
  - Results also feed the component inventory (1.9).

- **Data:** the tag; `supportStatus {deprecatedOn, source}` on component assets.
- **API:** deprecated-technology fields and a filter.
- **FE Operator:** a badge in the asset header, a "Deprecated technology" saved view, and the TBS list date in the drawer.
- **FE Exec:** deprecated-technology count per department, by technology.

## Phase 1 — Foundations: model, roles, and both views on existing data

### 1.1 Domain-centred asset model, finding categories, lifecycle and auto-resolve

- **Basis:** ECSS 2.3.1.
- **Data:**

  - `domains` stays as it is. Add the `domainAssets` collection, the `domainsToAssets` and `assetLinks` edge collections (B1), and a `findings` collection.
  - Decide between one `domainAssets` collection (recommended) and one collection per type (see B1) before Phase 2 starts.
  - `findings.category` is `gc-compliance` or `threat-exposure`. Each finding keeps its detector, evidence, domain and (when set) derived asset, so a false-positive event can carry them.
  - Backfill `gc-compliance` findings from each domain's current negative tags (latest DNS and web scan results), one per domain, guidance tag and endpoint, with `firstSeen` taken from scan history where it's available.
  - Migrate takeover findings, tagging each `dns5` (CNAME) or `dns6` (NS) as a `gc-compliance` finding (B7) (`ignoredCves` is archived in 0.11, not migrated). `domains.status` and `negativeTags` stay in place for the compliance screens.

- **Pipeline:**

  - `dns-processor` and `web-processor` publish each negative tag as a `gc-compliance` finding event on `scans.findings.*` (for example `scans.findings.compliance`), with the guidance tag, control and endpoint.
  - `findings-processor` writes to `findings`.
  - Every scan run publishes the set of checks it ran. Findings not reproduced by a run that covered them move to `resolved` with `resolvedAt`, which gives fix verification. For a `gc-compliance` finding, that means its negative tag no longer appears.
  - Publishes `findings.events.*`.
  - When a user sets a finding to false positive, publishes a `findings.events.false_positive` event carrying detector, evidence and domain.

- **API:**

  - `Finding` type with `category`; `findings(filters, orderBy)` on Org, Domain and the root (super admin).
  - A `DomainAsset` interface and `Domain.assets(types)`.
  - `updateFindingStatus` (open, in progress, false positive), audit-logged. On `gc-compliance` findings, only org admins can set false positive, because it changes the department's compliance numbers, and every such change reaches the detector-owner review.
  - `FindingFilter` input with `category`, reused by every screen.
  - A super-admin query that counts false positives by detector.

- **FE Operator:**

  - Exposures table on `findings`, with a category facet (GC compliance or threat exposure).
  - Status column and a lifecycle timeline in `DetailDrawer`.
  - Asset detail Exposures tab switches to the new query.
  - Overview "My queue" shell.

- **FE Admin:** a super-admin "False positives by detector" view for detector review. Tracker does no automatic detector tuning; detector owners review the counts and decide.

### 1.2 Criticality, owner, scoping and public/internal reachability

- **Basis:** PSD 4.3.1.
- **Data:**

  - `criticality` (tier 1–4) and `owner` (user or contact) on claims.
  - `businessService` and `dataClassification` on domains.
  - **Reachability** on each domain: `reachability {value: public | internal | unknown, source: system | operator, reason, setBy, setAt}`.

    - The system value is set by `dns-processor` on each scan. `public`: the domain resolves in public DNS to at least one public IP. `internal`: every resolved IP is private (the `all_ips_private` check already in `dns-processor/service.py`). `unknown`: the name doesn't resolve publicly.
    - Operators can override it with a reason, for example a name that resolves publicly but is firewalled to GC networks. The system value keeps updating underneath, and a disagreement is flagged for review.
    - It lives on the domain, not the claim, because it describes the name, not the org's relationship to it. Derived assets inherit it from their domains.

  - No sector taxonomy. The deprecated `sector` and `zone` fields are removed in 0.10.

- **Pipeline:** `dns-processor` writes the system reachability value. `services/summaries` splits rollups by reachability.
- **API:**

  - Fields and filters, including `reachability`.
  - Bulk mutations extend `updateDomainsByFilters` / `updateDomainsByDomainIds`.

- **FE Operator:** Criticality, Owner and Public/Internal columns, bulk edit, and asset header fields.
- **FE Exec:** domain counts split into public and internal; compliance KPIs can be shown for public domains only.
- **Asset scoping model:** a rework of `assetState` on the claim edge (`api/src/enums/asset-state.js`).

  - Split the single enum into three fields:

    - Confirmation: `confirmed`, `candidate`, `requires-investigation`, `rejected`.
    - Scope: `in-scope`, `monitor-only`, `out-of-scope`.
    - Owner type: `self`, `third-party`, `vendor`, `shared`.

  - Store reviewer, reason and state-changed-at.
  - Add `vendor {name, contact, contractRef}` for third-party and vendor assets, linked to the CVD enrollment in 4.5.
  - Define one shared scope policy. For each scope, owner type and reachability value, it states whether a domain is scanned, risk-scored, and counted in department and GC rollups. Apply it in one shared place (the loaders and `services/summaries`). It lands before 1.5.
  - Add a department-declared compensating-control field per domain (WAF/CDN or other). 3.2 uses it as an override.
  - Default new discovered domains to `candidate`.
  - Migrate existing values:

    - `approved` → `confirmed` + `in-scope` + `self`.
    - `dependency` → `confirmed` + `in-scope` + `third-party`.
    - `monitor-only` → `confirmed` + `monitor-only`.
    - `candidate` → `candidate`.
    - `requires-investigation` → `requires-investigation`.

  - Sequence this with 1.1, because the scope policy decides which findings count.

### 1.3 `gc_viewer` role

- **Basis:** PSD 4.3.1–4.3.2 (TBS monitoring and advice to deputy heads). The role is read-only because remediation and risk decisions stay with departments.
- **Data:** a role on a "TBS" affiliation, or a user-level flag; must not be mistaken for org membership.
- **API:**

  - Add the role to `enums/roles.js`.
  - `access-control.js`: `gc:read` grants read on every verified org, domain and summary, with no mutations.
  - Domain permission loaders honour it. Granting it requires super admin and is audit-logged.

- **FE:** `can('gc:read')` shows the EXEC nav section and the GC scope option. Asset pages open read-only (actions hidden).

### 1.4 Operator view on existing data

- **API:** sorting and filtering on `PAGINATED_ORG_DOMAINS` for every table column, which the table needs; no new data.
- **FE Operator:**

  - Overview (compliance KPIs, watched assets).
  - Assets table, replacing `DomainCard` lists and the duplicated filter code.
  - Asset detail in the new shell, re-hosting `WebTLSResults.js`, `WebConnectionResults.js`, `EmailGuidance.js`, `GuidanceTagDetails.js`.
  - Compliance, led by full web and email compliance (`TieredSummaries` is retired, see 1.8); Email/DMARC (split `DmarcReportPage.js`); Reports.
  - Org settings moved from `admin/AdminPanel.js` (users, tags, CVD, audit log).
  - Old-URL redirects (B6).

### 1.5 Server-side GC / department compliance aggregates

- **Pipeline:** `services/summaries` writes a per-day, per-org rollup row: the % of domains fully web-compliant and fully email-compliant, each control's pass %, the DMARC phase and web roadmap step mix (1.8), and domain counts by reachability. It also writes per-org coverage columns: asset counts by confirmation state, percent of candidates unreviewed, percent of assets with criticality or owner set, and the registry reconciliation result (from 2.1, empty until then). The first version may show asset counts only.
- **Data:** an `organizationSummaries` extension, or a new `orgScorecards` collection.
- **API:**

  - `gcScorecards(scope: all|verified|psd|pgs, reachability, tags, orderBy, period)`, for `gc:read` users.
  - `gcSummary(period)` wraps today's `findChartSummaries`.
  - Agents of Parliament are labelled and can be excluded, because PSD 4.3.1 monitoring doesn't apply to them (PSD 6.4.3).

- **FE Exec:** the coverage columns on Department scorecards, and a coverage KPI on GC Overview.

### 1.6 Exec view on existing data

- **FE Exec:**

  - GC Overview with full web and email compliance KPIs and trends.
  - Department scorecards with ranking and heatmap (from 1.5).
  - Department detail; Policy compliance (from `ORG_NEGATIVE_FINDINGS` and `chartSummaries`).
  - Print/PDF styles, built on the scroller layout (0.8).
  - Exposure widgets show an "available later" empty state until 5.1.

### 1.7 Feature flags and data-driven banners

- **Data:** `featureFlags` (key, audience: all / inside users / orgs / roles) and `banners` (bilingual text, severity, audience, start and end dates, optional advisory link) collections.
- **API:** `flags` and `activeBanners` queries; super-admin mutations to manage both.
- **FE:** `useFlag()` replaces `ABTestWrapper`; banners in `App.js` (including AL26-026) render from `activeBanners`; an Admin screen to manage both.

### 1.8 Compliance roadmap replaces tiered summaries

- **Basis:** DSD-G Web and Email (the requirements Tracker scores); PSD 4.3.1 ("providing guidance").
- **Goal:** operators work toward complete web and email compliance for every domain. The three summary tiers (minimum requirements, improved posture, compliance) are retired. Their checks become ordered steps on a roadmap, the way the DMARC phases already work.
- **Email roadmap:** the existing DMARC phases from CCCS implementation guidance, already computed in `dns-processor`:

| Step     | Reached when                                                    |
| -------- | --------------------------------------------------------------- |
| Assess   | No DMARC policy with an RUA address yet                         |
| Deploy   | A DMARC policy (none, quarantine or reject) with an RUA address |
| Enforce  | Deploy, plus SPF passes and DKIM passes or doesn't apply        |
| Maintain | Enforce, plus `p=quarantine` or `reject` at `pct=100`           |

  "Fully email-compliant" stays the existing `mail` measure (DMARC, SPF and DKIM all pass). Confirm how it maps onto the phases (see open items).

- **Web roadmap (new, proposed):** the same idea for web, built from the checks the tiers group today:

| Step    | Reached when                                                                  | Today's check (tier)          |
| ------- | ----------------------------------------------------------------------------- | ----------------------------- |
| Assess  | No HTTPS endpoint, or HTTPS fails                                             | `https` fails                 |
| Deploy  | HTTPS is available with a valid certificate                                   | `https` (Tier 1)              |
| Enforce | Deploy, plus HTTP redirects to HTTPS and HSTS is set                          | `web_connections` (Tier 2)    |
| Harden  | Enforce, plus TLS 1.2+ only and approved ciphers, curves and certificate (ITSP.40.062). The domain is fully web-compliant | `ssl` (Tier 2); `web` (Tier 3) |

  A domain's step is the last one whose conditions it meets in order. Its next-steps list names every failing check, not only the next one.

- **Next steps per domain:** the first unmet step on each roadmap and the guidance tags that block it, taken from the domain's `gc-compliance` findings (1.1), with the guidance text and its canada.ca or CCCS link. At org level: domains at each step, and the most common blocking tags.
- **Data:** `domains.webPhase` beside the existing `domains.phase` (DMARC). Phase mixes on the rollups.
- **Pipeline:** `web-processor` computes `webPhase`. `services/summaries` adds the web and email phase mix to `organizationSummaries` and `chartSummaries`. The `CHARTS` keys stay as the per-control breakdown; the tier grouping goes.
- **API:** `webPhase` field and filter, beside the existing `dmarc-phase` filter; phase mix on summary types; `Domain.nextSteps`.
- **FE Operator:**

  - The Compliance screen leads with full web and full email compliance, then a web roadmap stepper and the existing `DmarcPhaseStepper`, each with counts and a next-steps list.
  - Asset detail gets a Compliance roadmap tab.
  - `TieredSummaries.js`, `TierOneSummaries.js`, `TierTwoSummaries.js` and `TierThreeSummaries.js` are removed, with their strings in `locales/`. The landing page, organization details and My Tracker drop the tiers.

- **FE Exec:** the headline KPIs are full web and full email compliance; scorecards show each department's step mix.
- **Public landing:** verified summaries show full web and email compliance only.

### 1.9 Web component inventory and patch lists

- **Basis:** ECSS 2.3.1; CSEMP (government-wide impact assessment of vulnerabilities).
- **Goal:** when a new vulnerability is announced in PHP, Java, nginx or similar, an operator or TBS can list every affected domain within minutes, before any CVE feed or advisory mapping exists.
- **Pipeline:**

  - `web-processor` generalizes PHP detection (`php_detection.py`) into a fingerprint library over what Tracker already collects passively: response headers (`Server`, `X-Powered-By`, `X-AspNet-Version`), cookies, HTML generator tags, paths already fetched, and TLS details. Each match yields a product, a version when one is visible, a CPE and the evidence.
  - It upserts `component` documents in `domainAssets` (keyed by CPE, or product and version) and `runs_component` edges from the domain, with endpoint IP, port, evidence, `firstSeen` and `lastSeen`. A component not seen on the next scan gets a final `lastSeen` and leaves the current inventory, but stays in history.
  - Port-scanner banners (2.13) write the same edges with their own `source`.
  - The `powered-by-php` and `php-*` domain labels become system tags derived from the inventory (1.10).

- **Data:** `domainAssets(type=component)` and `domainsToAssets(relation=runs_component)`. Components are inventory, not findings. A finding is raised only when a component matches a known vulnerability (2.8, 3.1, 3.3).
- **API:**

  - `components(filter: {product, vendor, versionRange})` with the matching domains; `Domain.components`.
  - `patchList(product + versionRange, or advisoryId, scope)` returns the matching domains with org, owner, criticality, reachability and last seen, scoped by permission. CSV export; GC-wide lists are audit-logged.

- **FE Operator:** Assets → Components (inventory with counts by product and version), a patch-list search with CSV export, and a Components tab on asset detail.
- **FE Exec:** a GC-wide patch-list search showing affected departments and domain counts.
- **Limits:** passive detection only sees what a site discloses. A site that hides its version is listed as "version unknown" and still belongs on the patch list. Coverage (% of web domains with an identified component) is reported per org.

### 1.10 Tags: shared, categorised, applied by system or operator

- **Basis:** PSD 4.3.1 (monitoring and reporting).
- **Data:**

  - One shared `tags` catalogue that every user can see. The `ownership` field (global / org / pending) and per-org visibility in `api/src/tags/` are retired. `createdBy` and the creating org are kept for provenance.
  - Each tag has a `category`. Proposed starting set, to confirm:

    - `environment`: production, staging, development.
    - `service`: public website, web application, API, mail, DNS only.
    - `hosting`: a named cloud provider, CDN, on-premises, SSC data centre.
    - `technology`: from the component inventory (1.9); system only.
    - `program`: CVD enrolled, onboarding.
    - `lifecycle`: new, decommissioning, legacy.
    - `status`: nxdomain, blocked, wildcard, scan pending; system only.

  - Each assignment records `source: system | operator`, plus the `rule` (system) or `setBy` (operator), and `setAt`.
  - System tags live on the domain, because they describe the name. Operator tags stay on the claim, as `claims.tags` does today, so each org manages its own.
  - The `DomainTagLabel` enum (`archived`, `nxdomain`, `blocked`, `wildcard-sibling`, `scan-pending`, `cvd-enrolled`, `powered-by-php`…) becomes system tags in the `status`, `program` and `technology` categories, so every filter uses one mechanism.
  - Existing org and global tags migrate into the shared catalogue. Duplicates are merged by label after org admins review the proposed merges.

- **Pipeline:** an auto-tagging step runs after each scan, in the processors or a small rules service. Rules map domain facts, scan results and components to system tags (for example a CNAME to `*.azurewebsites.net` → `hosting: Azure`; `X-Powered-By: PHP` → `technology: PHP`). Rules are versioned data managed by super admins. Operators can't remove system tags; they add their own.
- **API:**

  - `tags(category)` for every signed-in user; `createTag` for org admins (non-system categories); `updateTag` and `mergeTags` for super admins; `tagRules` CRUD for super admins.
  - Tag filters (`tags`, `tagCategory`, match any or all) on every list, report and rollup query.
  - `services/summaries` keeps per-org counts by tag for categories marked reportable, so charts and exec views group by tag without aggregating in the browser.

- **FE (both views):** tag facets grouped by category in `FilterBar`; chips that show whether a tag came from the system or an operator; bulk tagging; chart and report builders can split or filter by tag category (5.4).
- **FE Admin:** category and rule editor; merge tool.

## Phase 2 — Discovery: Tracker's own passive collection first

Tracker is unclassified, so its discovery can't depend on Protected B partner data such as CCCS ObservationDeck or SSC attack surface management. Every item in this phase works on Tracker's own collection: public data, DNS, CT logs, and the HTTPS requests Tracker already makes to public web endpoints. If CCCS or SSC later agree an unclassified extract, 2.11 adds it as one more source. Every method in this phase is passive except 2.13, 2.14 and 2.19, which follow their own guardrails. Every derived asset is stored in `domainAssets` and linked to the domain it came from (B1).

### 2.1 Weekly per-org subdomain enumeration, candidate review and registry reconciliation

- **Basis:** ECSS 2.3.1; DSD-G DNS 1.1 (register all GC domains and subdomains in the Central Domain Registry Service).
- **Tag:** `dns1` for names not in the Central Domain Registry Service (B7).
- **Pipeline:**

  - Discovery runs per organization, not per domain. A weekly CronJob publishes one `scans.discovery` message per verified org, carrying all its apexes. Proposed time: Sunday 02:00 America/Toronto, clear of the 20:00 daily scan. Today each message carries one domain (`{domain, orgId}`).
  - `domain-discovery` runs Findomain for each apex in the org and checks liveness. It deduplicates results across the org's apexes and against names any org already claims, then claims new names as `candidate` (today it claims them as `approved`).
  - Each per-org run is recorded in `scanRuns` (0.9): start, apexes, names found and new candidates.
  - A reconciliation job compares Tracker's inventory with the Central Domain Registry Service, once access is agreed (see open items), and flags names missing from either side.

- **Data:** `discovery {source, firstSeen, evidence, origin, runId}` on the claim, where `origin` is department-declared, tbs-discovered or partner; `registry {listed, checkedAt}`. This only adds the flag; it adds no new central enumeration job.
- **API:** `candidates` connection; `reviewCandidates(ids, decision: approve|reject|dependency)`; `requestDiscovery(orgId)` becomes org-scoped and is opened to org admins, limited to one on-demand run per org per week on top of the schedule; a "not in registry" filter.
- **FE Operator:** Assets → Candidates sub-view with bulk approve/reject; an org-level "Run discovery now" button (reviving `SubdomainDiscoveryButton.js`) with the last and next run dates; a badge count in the nav; a "Not in registry" saved view; and an "origin" filter.

### 2.2 Certificate transparency monitor and attribution confidence

- **Pipeline:**

  - A new `ct-monitor` service tails CT logs (or a CT search API) for `*.gc.ca`, `*.canada.ca` and the registered department apexes.
  - It publishes candidates, scored by an attribution score from apex match, certificate org, shared IP/ASN and DNS linkage.

- **Data:** `discovery.confidence` and `discovery.reasons[]`.
- **API:** expose the confidence and reasons; filter candidates by confidence.
- **FE Operator:** confidence column and a "Why we think this is yours" panel in the candidate drawer.

### 2.3 IP, ASN and geolocation assets

- **Pipeline:**

  - `dns-processor` upserts `ip` assets and domain→ip edges from `resolve_ips`.
  - A new enrichment step adds ASN, provider and country, using a local MaxMind / IP-to-ASN database rather than a per-lookup external API.

- **Data:** `domainAssets(type=ip)` and `domainsToAssets(relation=resolves_to)` edges.
- **API:** `IpAsset` on the `DomainAsset` interface; `Domain.assets(types)` and `IpAsset.domains`; an asset-type filter.
- **FE Operator:** asset-type facet on Assets; Network tab (IPs, ASN, provider, geolocation); an IP detail page listing the domains on it.

### 2.4 Certificate inventory

- **Basis:** DSD-G Web 1.3 (certificates follow the GC recommendations for TLS server certificates) and ITSP.40.111 algorithms.
- **Pipeline:** `web-processor` upserts `domainAssets(type=certificate)` (fingerprint key) and `presents_certificate` edges, and emits findings for expiring, weak or distrusted certificates. This generalizes `hasEntrustCertificate`. The untrusted-CA check lives in 2.25.
- **API:** `CertificateAsset` with issuer, validity, SANs and linked domains; `certificates(expiresBefore, issuer)`.
- **FE Operator:** Certificates tab, plus a certificate inventory view with an expiry calendar and issuer mix.
- **FE Exec:** a "certificates expiring in 30 days" KPI and a CA distrust-event impact count.

### 2.5 Scan history, diffs and "what changed"

- **Pipeline:**

  - The processors compare each scan with the previous one and publish `changes.*` events: new asset, IP or port change, certificate rotated, technology change, regression.
  - `detect-decay` publishes onto the same stream.
  - A Notify digest subscribes to it.

- **Data:** a `changeEvents` collection (asset, type, before, after, at), with retention set (e.g. 13 months).
- **API:** `Asset.history(limit)` and `Asset.scanDiff(from, to)` read the scans already stored. `changes(filters)` on Org and GC. `subscribeToChanges` stores per-user subscriptions; `emailUpdateOptions` gains a "changes" digest.
- **FE Operator:** History tab with a diff timeline, the Changes feed screen, a watch button and Overview "recent changes".
- **FE Exec:** "new assets (30 days)" KPI.

### 2.6 DNS extras

- **Basis:** each record is scored by what governs it:

| Record                        | Governed by                                     | How Tracker shows it                  |
| ----------------------------- | ----------------------------------------------- | ------------------------------------- |
| DNSSEC signing and validation | DSD-G DNS 3.1.3, 3.1.7                          | Compliance control (pass/fail)        |
| MTA-STS, DANE/TLSA            | CCCS recommendations (ITSP.40.062, ITSP.40.065) | "Recommended", never a policy failure |
| CAA, TLS-RPT, BIMI            | No GC requirement                               | Informational only, never scored      |

- **Pipeline:** `dns-scanner` adds CAA, MTA-STS, TLS-RPT, BIMI, DANE/TLSA and DNSSEC signing detection (`dns12`; validation and algorithms are in 2.18); `dns-processor` maps them to guidance tags with a `requirementLevel` (required / recommended / informational).
- **Data:** new fields on DNS results; new `guidance/tags_*.json` entries carrying the requirement level and source clause.
- **API:** fields on `DnsScan`; `requirementLevel` on guidance tags.
- **FE Operator:** extra rows in the Email/DNS tab, grouped by requirement level. DNSSEC becomes a Compliance control.

### 2.7 Lookalike / typosquat detection and CCCS referral

- **Basis:** DSD-G DNS 1.3 ("Review adjacent domain names and register them as appropriate to reduce the risk of phishing or domain squatting"). CCCS handles takedowns of impersonating domains with its industry partners.
- **Tags:** `dns2` (unregistered: consider defensive registration) and `dns3` (registered by a third party with live MX or web: refer to CCCS). Both are recommended, so they show in compliance views without failing the policy verdict (B7).
- **Pipeline:**

  - A new `lookalike-scanner` generates permutations of department apexes (dnstwist-style) and checks them passively for registration, DNS, MX and web activity.
  - It also matches CT names (from 2.2).
  - It publishes `lookalike` findings with two outcomes: "unregistered: consider defensive registration" and "registered by a third party with live MX or web: refer to CCCS".

- **Data:** `domainAssets(type=lookalike_domain)`, linked to the impersonated domain by an `impersonated_by` edge, with a `cccsReferral {status, referredAt, reference}` field.
- **API:** lookalike fields and a `referToCccs` mutation, which records the referral and sends it through the agreed CCCS reporting channel.
- **FE Operator:** lookalike asset type, a "Lookalike domains" saved view, a Refer-to-CCCS action, and referral status in the drawer.
- **FE Exec:** a "live lookalikes with MX" count per department.

### 2.8 Ports and services → CVE

- **Basis:** ECSS 2.3.1.
- **Pipeline:**

  - Port and service data comes from Tracker's own scanner (2.13) or an unclassified commercial passive dataset (source to be chosen, see open items). CCCS or SSC data is used only if an unclassified extract is agreed (2.11).
  - It produces `domainAssets(type=service)` (ip:port, banner, product, version, CPE), linked from the IP. Banners also feed the component inventory (1.9).
  - A shared CPE → CVE matcher runs over services and the whole component inventory (1.9). It replaces the matching in the EASM import's `kusto_client.py`, which 0.11 deletes.
  - It publishes `cve` findings (`threat-exposure`), and passes open-port data to 2.10 for `exposed-management-interface` findings.
  - It also publishes `end-of-life` findings, fed by the end-of-life data in 3.1, tagged `sys2` (DSD-G Sys 1.2, B7).

- **API:** `ServiceAsset`; CVE finding fields (CVSS, CWE, match confidence).
- **FE Operator:** Network tab ports and services; CVE findings in Exposures (replacing the "SPIN Top 25" tag).

### 2.9 Leaked credentials and secrets feed*

- **Basis:** ECSS 2.3.1. Credentials tied to named employees are personal information under the Privacy Act (s.3), and collecting them must relate directly to an operating program (s.4).
- **Gates before go-live:**

  - A Privacy Impact Assessment, or a privacy protocol for non-administrative use (Directive on Privacy Practices 4.1.12–4.1.13), with the personal information bank updated.
  - A legal opinion on sourcing, in particular whether acquiring breach data raises Criminal Code s.342.1(1)(d).
  - CCCS as the preferred source, so that Tracker relays CCCS threat intelligence rather than buying dark-web data, provided CCCS can release it at the unclassified level. Otherwise the item waits.

- **Pipeline:** a feed connector for breach data from the agreed source, and a public code-repo secret search scoped to GC domains. It publishes `leaked-credential` and `exposed-secret` findings.
- **Data:** store only the account identifier, source, date and a hash. **Never store plaintext secrets or passwords.** Retention follows the PIA.
- **API:** these finding types are visible to org admins only (a new `org:sensitive` permission), and every view is audit-logged.
- **FE Operator:** a restricted saved view with redacted values.
- **FE Exec:** aggregate counts only.

### 2.10 Passive cloud-endpoint and management-interface detection

- **Basis:**

  - DSD-G Sys 4.1.2: remove "the management interface from direct exposure to the Internet".
  - DSD-G DNS 2.2: records must point to valid and active GC resources.
  - Cloud Guardrails compliance stays with SSC, which validates it.

- **Pipeline:**

  - Identify cloud-hosted resources from CNAMEs and IPs (S3, Azure Blob, GCS, app hosting) as `domainAssets(type=cloud_endpoint)`, linked by `cname_to` edges. Tracker records the endpoint only and never reads or lists its contents.
  - Passive data from 2.8, and the pages Tracker already fetches over HTTPS, flag management interfaces (admin/login panels, RDP/SSH/database ports) and dev/staging hostnames.
  - Exposed management interface data can also come from 2.13 and 2.14.

- **API:** `CloudEndpointAsset`, plus `cloud-storage-endpoint` and `exposed-management-interface` finding types. `exposed-management-interface` findings carry `sys1` (B7). Cloud endpoints carry no tag unless they dangle (`dns7`, 2.15).
- **FE Operator:** cloud asset type, an "Exposed management interfaces" saved view, and a "Request validation" action that asks the department to confirm through its own testing (4.1).

### 2.11 Optional partner findings sources (CCCS, SSC)*

- **Basis:** ECSS 2.3.1 ("leveraging existing tools where possible").
- **Classification:** Tracker is unclassified. CCCS ObservationDeck and threat-surface data, and SSC attack surface management and vulnerability scan results, are Protected B. Tracker can't ingest them as they are, and no other work item depends on them.
- **Pipeline:** if CCCS or SSC release an unclassified extract (for example hostname, finding type, severity and date, without Protected B detail), a connector publishes it onto `scans.findings.*`, and any names onto discovery candidates, with source `cccs` or `ssc`. Until then, departments can record a reference to a CCCS or SSC result on a finding (4.1), without its content.
- **Data:** `findings.source` values `cccs` and `ssc`; `sourceAgreements` (partner, agreement reference, classification of the released data, data scope, review date).
- **FE Operator:** the source facet shows any partner source alongside Tracker's own detections.
- **FE Admin:** each source agreement's status, the classification it allows, and the last successful ingest per source.
- EASM is not a source; it is retired in 0.11.

### 2.12 Public repository inventory

- **Basis:** ECSS 2.3.1.
- **Pipeline:** find public code repositories that reference GC domains or org names. Classify each as sanctioned, employee-created, vendor-owned or unrelated third party. Secrets found in these repositories stay in 2.9.
- **Data:** `domainAssets(type=repository)` with a classification, linked by `referenced_by` edges to the domains it references, so it inherits their org.
- **API:** repository asset fields and a classification filter.
- **FE Operator:** a Repositories saved view with a classification facet.
- **FE Exec:** count of non-sanctioned public repositories per department.
- **Privacy:** the employee-created class may involve personal information. It needs a privacy check before go-live (see open items). The 2.9 PIA does not gate this item, because it covers secrets and leaked credentials only.

### 2.13 Active port and service scanning*

- **Basis:** to confirm. This reverses the passive-only rule for this item only.
- **Pipeline:**

  - A new `port-scanner` service does TCP connect checks and banner grabs on a defined port list. It scans claimed domains in state approved (`confirmed` and `in-scope` after 1.2) whose reachability is `public`, and the IPs they resolve to.
  - Proposed guardrails: rate limits, published source IPs, an identifying user agent or banner request, no authentication attempts, no exploit payloads, and department notification and opt-out (see open items).
  - It publishes `domainAssets(type=service)` (ip:port, banner, product, version, CPE), passes banners to the component inventory (1.9), and passes open-port data to 2.8 and 2.10.

- **Data:** `domainAssets(type=service)`; a `scanPolicy` per org.
- **API:** `ServiceAsset` fields; scan policy settings for org admins.
- **FE Operator:** Network tab ports and services; Org settings shows the scan policy and opt-out.

### 2.14 Sensitive artifact and admin-panel probing*

- **Basis:** DSD-G Sys 4.1.2 for management interfaces; otherwise to confirm. This reverses the passive-only rule for this item only.
- **Pipeline:**

  - A new `artifact-prober` service sends limited GET/HEAD requests to a fixed list of well-known paths on approved, public web assets: `.env`, `.git`, config and backup files, Swagger/OpenAPI docs, debug endpoints, directory listings, and admin or login panels.
  - It follows the same guardrails as 2.13.
  - It is evidence-first: record host, URL, status and a short redacted proof. Never store full file contents or any secret value found.
  - It publishes `exposed-artifact` and `exposed-management-interface` findings.
  - This is path checking, not DAST: no crawling, no input fuzzing, no authentication.

- **Data:** the new finding types, with evidence and confidence.
- **API:** finding fields.
- **FE Operator:** an "Exposed artifacts" saved view, and evidence in the drawer.
- **FE Exec:** count of exposed artifacts per department.

### 2.15 Dangling A/AAAA and PTR records

- **Basis:** DSD-G DNS 2.2 ("Ensure that all DNS-related records point to valid and active GC resources (for example, CNAME, A and PTR records)"). `subdomain-takeover` covers CNAME and NS records only.
- **Tags:** `dns7` (A/AAAA to a released cloud IP), `dns8` (PTR not forward-confirmed) (B7).
- **Pipeline:**

  - `dns-processor` checks each A/AAAA target against the published cloud provider ranges (AWS `ip-ranges.json`, Azure service tags, Google Cloud ranges), refreshed daily. An address in a provider range that doesn't answer the web scan, or presents a certificate for a different name, is a suspected dangling record.
  - For IPs in GC-attributed ranges (2.3), a PTR lookup checks that the name resolves forward to the same IP.
  - Findings publish to `scans.findings.dns-hygiene`.

- **Data:** the cloud range dataset; the finding types.
- **API:** finding fields.
- **FE Operator:** a "DNS hygiene" saved view, and the findings in the asset's Exposures tab.

### 2.16 24-hour purge clock for dangling records

- **Basis:** DSD-G DNS 2.3 ("Disable or purge static DNS records for assets and services within 24 hours of decommissioning").
- **Tag:** `dns9` (B7).
- **Pipeline:** for open `dns5`–`dns8` findings, the lifecycle job (1.1) measures time since `firstSeen`. Past 24 hours it raises `dns9` on the same domain and publishes an event. `dns9` resolves with the dangling finding.
- **Data:** `purgeOverdueAt` on the dangling finding.
- **API:** `purgeOverdue` filter; a count in org rollups.
- **FE Operator:** an "Overdue: purge within 24 hours" badge and saved view.
- **FE Exec:** count of dangling records open more than 24 hours, per department.

### 2.17 Stale SRV records

- **Basis:** DSD-G DNS 2.5 ("Remove service records within 30 days of their expiration or public release").
- **Tag:** `dns10` (B7).
- **Pipeline:** `dns-scanner` queries a fixed list of common SRV names for each apex and mail domain, such as `_autodiscover._tcp`, `_sip._tls`, `_sipfederationtls._tcp` and `_xmpp-server._tcp`. It flags records whose target doesn't resolve, or resolves to a released cloud IP (2.15). Publicly published SRV records for directory services (`_ldap`, `_kerberos`) are recorded as informational.
- **Data:** SRV records on the DNS result.
- **API:** `srvRecords` on `DnsScan`.
- **FE Operator:** an SRV section in the Email/DNS tab; findings in "DNS hygiene".

### 2.18 DNSSEC algorithms and chain validation

- **Basis:** DSD-G DNS 3.1.3 and 3.1.7 (validation and signing with approved algorithms), and 4.3 (ITSP.40.111).
- **Tags:** `dns13` (chain doesn't validate), `dns14` (unapproved algorithm or key size), `dns15` (SHA-1 DS digest) (B7). Signing itself is `dns12` (2.6).
- **Pipeline:**

  - `dns-scanner` replaces `minimal_dnssec_check`, which relies on a resolver's AD flag, with its own validation: DS at the parent, then DNSKEY, then RRSIG.
  - It records DNSKEY algorithms and key sizes, DS digest types, and RRSIG expiry.
  - It flags RSAMD5, DSA and RSASHA1 (algorithms 1, 3, 5, 6 and 7), RSA keys below 2048 bits, SHA-1 DS digests, bogus chains, and signatures expiring within 7 days (informational).

- **Data:** `dnssec {signed, validated, algorithms[], keySizes[], dsDigestTypes[], rrsigExpiry}` on the DNS result.
- **API:** the `dnssec` object on `DnsScan`.
- **FE Operator:** a DNSSEC section in the Email/DNS tab; DNSSEC is a Compliance control (2.6).

### 2.19 Zone transfer exposure*

- **Basis:** DSD-G DNS 3.1.1 ("Prohibit zone transfers to unauthorized devices").
- **Tag:** `dns11` (B7).
- **Gate:** a zone transfer is one standard DNS query, but it asks a department's server for its whole zone. Confirm that TBS can run it under the active-check authorization (see open items) before go-live.
- **Pipeline:** at most one AXFR attempt per authoritative nameserver per apex per week. Record only whether the transfer succeeded and how many records came back. **Discard the zone contents immediately.** Names from a zone transfer never become discovery candidates.
- **Data:** `zoneTransfer {nameserver, allowed, recordCount, checkedAt}`.
- **API:** finding fields.
- **FE Operator:** the finding names the nameserver that allows transfers.

### 2.20 Unused domain registrations

- **Basis:** DSD-G DNS 1.4 ("Ensure that domains are de-registered when no longer required").
- **Tag:** `dns4`, recommended (B7). Tracker can't know whether a domain is still required, so the department decides.
- **Pipeline:** a `services/summaries` step flags registered apexes (RDAP, 0.4) that have no web response, no MX and no subdomains in use for 180 days. Domains tagged `defensive-registration` (1.10) are excluded, since DNS 1.3 asks departments to hold them.
- **Data:** `lastActiveAt` on the domain; the `defensive-registration` system tag.
- **API:** a filter for de-registration candidates.
- **FE Operator:** a "Review for de-registration" saved view, with "Keep (defensive)" and "Keep (in use)" actions that set the tag or reset the clock.

### 2.21 Bilingual alias email domains

- **Basis:** DSD-G Email 2.3–2.5. A department with a hyphenated bilingual domain (for example `ssc-spc.gc.ca`) "should" also create the reversed order (`spc-ssc.gc.ca`) as an alias. Departments with a single bilingual suffix are exempt (2.5).
- **Tags:** `email1` (alias missing), `email2` (alias exists without MX, SPF, DKIM or DMARC) (B7). Both are recommended.
- **Pipeline:** for each org's primary email domain, `dns-processor` builds the reversed domain and checks that it exists, has MX, and passes the same email checks as the primary.
- **Data:** `primaryEmailDomain` on the organization, set by org admins and pre-filled from the domain with the most MX traffic in DMARC data.
- **API:** the org field; finding fields.
- **FE Operator:** the field in Org settings, and a recommended row in the Email/DNS tab.
- **FE Exec:** a recommended-practice row on Policy compliance.

### 2.22 High-availability service protection

- **Basis:** DSD-G Web 3.1.2–3.1.3. Where a high-availability requirement exists, online services use DoS mitigation and a GC-approved CDN. Automatic failover between availability zones (3.1.1) can't be seen from outside and isn't scored.
- **Tags:** `web3` (no DoS mitigation or CDN found), `web4` (CDN not on the GC-approved list) (B7).
- **Pipeline:**

  - For domains with a high-availability requirement (today's `highAvailability` flag, or criticality from 1.2), detect the edge provider from the CNAME chain, the ASN (2.3) and response headers (for example `CF-Ray`, `X-Azure-Ref`, `X-Cache`, `Via`).
  - Compare the provider with the GC-approved CDN list (see open items).
  - The same detection feeds compensating-control awareness in the risk score (3.2).

- **Data:** `edgeProvider {name, evidence}` on the domain; the approved-CDN list as configuration.
- **API:** fields and a filter.
- **FE Operator:** the edge provider in the asset header, and a "High-availability protection" saved view.
- **FE Exec:** count of high-availability services without approved protection, per department.

### 2.23 Internet-exposed printers and multi-function devices

- **Basis:** DSD-G Print 4.1.8 ("Disable external or non-Government of Canada network access to the multi-function device").
- **Tag:** `prn1` (B7).
- **Pipeline:** from the service data in 2.8, flag printing services on GC-attributed IPs and claimed hosts: IPP (631), JetDirect (9100), LPD (515), and printer web interfaces identified from banners. This item adds no scanning of its own; it inherits 2.8's sources and their gates.
- **Ownership:** an IP with no claimed domain is attributed through 2.3, or goes to candidate review.
- **Data:** finding fields; `role=printer` on the service asset.
- **API:** finding fields.
- **FE Operator:** an "Exposed printers" saved view.
- **FE Exec:** count per department.

### 2.24 Remote-access portal inventory and patch status

- **Basis:** DSD-G RA 1.1 (ITSP.40.062 encryption), 2.1 (edge devices configured per ITSM.80.101) and 3.3 (patched per the Patch Management Guidance).
- **Tags:** `ra1` (TLS below ITSP.40.062), `ra2` (version with a KEV-listed flaw, or out of support) (B7).
- **Pipeline:**

  - Classify hosts as remote-access portals from pages Tracker already fetches and from 2.8 banners. Fingerprints cover the login pages of common VPN and VDI gateways (for example Fortinet, Ivanti, Citrix, Palo Alto GlobalProtect and Cisco ASA). Tracker requests no extra paths for this.
  - Set `role=remote-access` and record product and version in the component inventory (1.9).
  - Apply the existing TLS checks as `ra1`, and match versions against KEV and end-of-life data (3.1) for `ra2`.
  - Remote-access portals with KEV matches weigh heavily in the risk score (3.2).

- **Data:** `role`, `product` and `version` on the asset.
- **API:** role filter; finding fields.
- **FE Operator:** a "Remote-access portals" saved view, with product, version and KEV status.
- **FE Exec:** count of remote-access portals with open KEV-listed flaws, per department.

## Phase 3 — Prioritization

### 2.25 Untrusted-CA certificate detection

- **Basis:** DSD-G Web 1.3 (certificates follow the GC recommendations for TLS server certificates). It is to confirm that use of an untrusted CA is itself a requirement.
- **Tag:** none (B7). A finding with no GC requirement behind it has no guidance tag and stays `threat-exposure`. If TBS confirms that an untrusted CA breaks DSD-G Web 1.3, the item moves to `gc-compliance` and takes the next free `ssl` ID. That ID is `ssl28` after `ssl27`; confirm it against the guidance collection. Do not assign `ssl28` now.
- **Rule:**

  - Finding type `untrusted-certificate`, source `tracker`, detector `web-processor`, category `threat-exposure`.
  - An active certificate is the chain the endpoint serves in the latest scan.
  - An evidence rule matches when the named DN attribute (`O`) of the issuer or subject equals the rule value. Comparison is case-insensitive and whitespace-normalised, and the match is exact on the `O=` value.
  - Matching runs over every certificate in the served chain. It doesn't use the client trust store.
  - Default severity: `high` (proposed, to confirm).
  - Confidence: `confirmed` when the match is in the issuer of any certificate in the chain. `probable` when the match is only in a subject (proposed, to confirm).
  - The finding auto-resolves when a scan that covered the check no longer sees a match (1.1 coverage message).

- **Pipeline:**

  - `web-scanner/tls_scanner` already collects the chain. Reuse that chain data, including the per-entry fields from 0.14. Don't add a second chain collection.
  - `web-processor` loads the `untrustedCas` list, cached with a short TTL. It records the list version in the finding evidence.
  - It upserts the certificate asset (2.4) with an `untrustedCa` match, then publishes `scans.findings.untrusted-certificate` and a coverage message.
  - A list change (add, edit or retire) starts a re-match job over the stored certificate inventory. Findings appear or resolve without waiting for the next daily scan.
  - Optional: publish a `changes.cert_trust_change` event (2.5).

- **Data:**

  - New collection `untrustedCas`. Super admins manage it. It is versioned and audit-logged. Every signed-in user can read it.
  - Fields: `caId`, bilingual `name`, `evidence[]`, `reason`, `referenceUrl`, `status` (`active` or `retired`), `version`, `addedBy`, `addedAt`, `retiredAt`.
  - Each `evidence` rule is `{field: issuer|subject|either, attribute: O, value}`.
  - `CertificateAsset.untrustedCa` holds the match: `caId`, `matchedField`, `matchedValue`, `listVersion`.
  - Finding evidence: `{host, port, fingerprint, chainPosition (leaf|intermediate), matchedField, matchedValue, caId, listVersion}`.
  - Tracker stores only the fingerprint and the matched DN attribute values, never more of the certificate.

- **API:** `untrustedCas` query. `createUntrustedCa`, `updateUntrustedCa` and `retireUntrustedCa` mutations for super admins. An `untrusted` filter on `certificates`.
- **FE Operator:** an "Untrusted CA" pill on the Certificates tab. The finding shows in Exposures with its evidence. A read-only "Why is this untrusted?" panel shows the matched rule and the list entry.
- **FE Exec:** count of certificates from untrusted CAs, per department.
- **FE Admin:** an Untrusted CAs screen with the list, add and edit rule, retire, version history, and a preview of affected domains.

### 3.1 Enrichment service: NVD, KEV, EPSS

- **Basis:** VMG, which recommends using "CISA KEV… EPSS… and CCCS alerts" to prioritize.
- **Pipeline:** a new `finding-enrichment` NATS service between `findings-processor` and storage. Nightly jobs mirror NVD, the KEV catalogue, EPSS scores and an end-of-life dataset (source to be chosen) locally and re-enrich open findings when they change.
- **Data:** `cveCatalog` collection; `findings.enrichment {kev, kevDueDate, epss, epssPercentile, exploitAvailable, fixAvailable}`.
- **API:** enrichment fields; `kev`, `epssAbove`, `fixAvailable` and `endOfLife` filters.
- **FE Operator:** KEV, EPSS, fix-available and end-of-life badges and columns, "Critical + KEV" default saved view, enrichment section in the drawer.
- **FE Exec:** "open KEV exposures" KPI.

### 3.2 Risk score and ranked queue

- **Basis:** VMG. The score helps departments prioritize; it doesn't replace their own risk assessment.
- **Pipeline:**

  - Enrichment computes `riskScore`: severity × exploitability (KEV/EPSS) × criticality (1.2) × reachability.
  - The model is versioned and documented in EN and FR.
  - Scores recompute when the criticality of an asset changes.
  - `gc-compliance` findings are scored too, so operators have one queue. Rollups and exec views still report the two categories separately.
  - `untrusted-certificate` findings (2.25) score like other threat exposures.
  - Reachability (1.2) feeds the reachability factor: findings on `internal` domains are weighted lower, never dropped.
  - Reachability includes a passive CDN/WAF detection factor (from CNAMEs and response headers). The department-declared compensating-control field from 1.2 overrides it. Detection may only lower the weight of a finding, never suppress it, because passive detection can miss controls.

- **Data:** `findings.riskScore`, `findings.riskFactors[]`, and an asset-level `riskScore` (max or aggregate of its findings).
- **API:** order by `riskScore`; `riskFactors` explanation; `Asset.riskScore`.
- **FE Operator:** `RiskScore` column (default sort), a "why this score" breakdown in the drawer that shows the reachability factor, asset header risk, and an Assets risk column.
- **FE Exec:** department exposure score; worst assets per department.

### 3.3 CCCS advisories as data

- **Basis:** CSEMP, under which TBS OCIO assesses the government-wide impact of vulnerabilities, and PSD 4.4.17 for any resulting CIO direction. CCCS issues the advisories; Tracker maps them to affected assets.
- **Pipeline:** an advisory ingest (CCCS advisories and alerts) parses affected products and versions and matches them against the component inventory (1.9). This generalizes the hardcoded AL26-026 logic in `php_detection.py`. It publishes `advisory` findings and can create a banner (1.7).
- **Data:** `advisories` collection (bilingual title, ID, date, products, link) with advisory→finding edges.
- **API:** `advisories(active)` with affected-asset and department counts; `Advisory.affectedAssets` (scoped by permission).
- **FE Exec:** Threat & advisory impact screen and Overview widget.
- **FE Operator:** advisory badge on findings, plus an org-scoped advisory banner and page. Each advisory links to its patch list (1.9).

### 3.4 Real policy compliance verdict

- **Basis:** DSD Appendix G requirements, monitored under PSD 4.3.1.
- **Pipeline:** `services/summaries` (or the processors) compute `status.policy` only from guidance tags whose `requirementLevel` is `required` (from 2.6), i.e. the DSD-G Web, Email, DNS and Sys clauses. This replaces the vestigial `info` set in `dns-processor/service.py`. CCCS-only recommendations count toward a separate "recommended practices" score, never the policy verdict. The verdict and the compliance roadmap (1.8) use the same required checks, so a domain at the last web and email steps is policy-compliant.
- **Data:** `policy` status per asset, plus per-requirement results, each citing its DSD-G clause.
- **API:** policy status per requirement, with the source clause, and filters for them.
- **FE Operator:** a policy column and a per-requirement breakdown on Compliance, with each requirement linking to its canada.ca clause.
- **FE Exec:** Policy compliance screen on real verdicts, with recommended practices shown separately.

### 3.5 ITSP.40.062 sync

- **Basis:** DSD-G Web 1.4, which requires TLS configuration per ITSP.40.062.
- **Pipeline:** a scheduled CI job compares `scanners/web-processor/web_processor/tls-guidance.json` with the CCCS source and opens a PR when it changes.
- **FE Operator:** a "Guidance updated" note on Compliance when criteria change (from 1.7 banners).

## Phase 4 — Validation and Mobilization

### 4.1 Validation evidence from departmental, SSC and CCCS testing

- **Basis:** DSM B.2.3.7: departments identify, document and report vulnerabilities and take corrective action. Testing is done by the department, SSC (vulnerability scanning, penetration testing) or CCCS; Tracker records the evidence.
- **Data:** `findings.validation {source: department|ssc|cccs|hackerone, result: confirmed|not-reproducible|fixed, evidence (attachment or reference), testedAt, recordedBy}`.
- **Pipeline:**

  - If an unclassified extract is agreed (2.11), SSC and CCCS results arrive through its connectors and attach to matching findings.
  - Evidence stored in Tracker must be unclassified. For Protected B reports (penetration tests, SSC scans), record a reference only: system, report ID and date.
  - A confirmed result raises the finding's confidence and feeds the risk score (3.2).
  - A "fixed" result triggers a Tracker rescan (0.5) so the passive checks confirm closure.

- **API:** `recordValidation(findingIds, result, evidence)` (org members; audit-logged); `requestValidation(findingIds)` notifies the department's security lead; validation fields on findings.
- **FE Operator:** a Record-validation action in the drawer and bulk bar; validation badges and evidence in the drawer; the Validation screen lists open validation requests and recent results.

### 4.2 Triage workflow: assignment, comments, SLAs, alerts

- **Basis:** VMG (recommended remediation timelines and SLA metrics); DSD 4.3.27 (departments patch "according to the departmental patch management plan"). Each department sets its own SLA policy; Tracker suggests the VMG timelines as defaults.
- **Data:** `findings.assignee`, `dueDate`, `slaClass`; a `findingComments` collection; an `slaPolicies` document per org, seeded from VMG Table C.6 (Critical 48 hours, High 14 days, Medium 30 days, Low 90 days) and editable by the org admin. Also stores the GC-recommended baseline for comparison.
- **Pipeline:**

  - An SLA job flags findings due soon or breached and publishes events.
  - Notify templates for "new critical", "assigned to you" and "SLA breach" (extending the `services/detect-decay` Notify pattern).
  - Per-user subscriptions.

- **API:** `assignFindings`, `addFindingComment`, `setDueDate`; `updateSlaPolicy` (org admin); SLA fields; `myQueue`; notification preferences.
- **FE Operator:** assignee and due-date columns, bulk assign, comments in the drawer, keyboard triage, Overview "My queue" and "SLA breaches", notification settings in Profile, and Org settings → SLA policy (showing the GC-recommended baseline next to the department's values).
- **FE Exec:** SLA compliance is measured against each department's own policy, with the GC-recommended baseline shown alongside.

### 4.3 Risk acceptance and exceptions

- **Basis:** acceptance needs "an individual who has the required authority" (DSM B.2.6.4), under authorities the deputy head sets (PGS 4.1.2). VMG recommends that acceptances expire within 12 months.
- **Data:**

  - `findings.acceptance {reason, compensatingControls, requestedBy, approvedBy, approverAuthority, expiresAt}`, with `expiresAt` at most 12 months out.
  - A `riskAuthority` flag on affiliations, set by the org owner to record who holds delegated authority.

- **Pipeline:** an expiry job reopens expired acceptances and notifies owners.
- **API:**

  - `requestAcceptance` (org members) and `approveAcceptance` (only users with `riskAuthority` in that org; an approver can't approve their own request).
  - `gc_viewer` and super admins can't approve.
  - `ignoreCve` / `unignoreCve` are already removed in 0.11.

- **FE Operator:** a Request-acceptance modal, approval queue for risk authorities, an Exceptions saved view, and expiry warnings. `CveIgnorer.js` is replaced. Org settings → Users marks who holds risk authority.
- **FE Exec:** accepted-risk counts per department, with any acceptance overdue for re-review flagged.

### 4.4 API tokens, webhooks, ITSM / SIEM connectors

- **Basis:** the department sets up and controls every connector into its own systems, under a written arrangement as PGS 4.1.9 requires for security arrangements with other organizations.
- **Data:** `apiTokens` (hashed, scoped, expiring, per org); `webhooks` (URL, secret, event filter); `integrations` (ServiceNow / Jira configuration, credential references, agreement reference).
- **Pipeline:**

  - A `webhook-dispatcher` service subscribes to `findings.events.*` and `changes.*`, signs payloads (HMAC) and retries.
  - ServiceNow and Jira connectors create and update tickets and pull ticket status back.
  - A STIX/TAXII or SIEM export comes later.

- **API:**

  - A token auth path alongside JWT, with rate limits and audit logs.
  - Mutations to manage tokens, webhooks and integrations.
  - `findings.externalRefs` for ticket links.

- **FE Operator:**

  - Org settings → Integrations: tokens (shown once), webhooks with test delivery, connector setup.
  - "Open ticket" bulk action, and ticket links and status in the drawer.

### 4.5 HackerOne reports and two-way status sync

- **Basis:** VMG places coordinated vulnerability disclosure with each organization (review reports "within five business days"); DSD-G Web 4.5 requires a security.txt that says where to report vulnerabilities. Tracker supports departments that enroll; it doesn't run a GC-wide disclosure program.
- **Gate before go-live:** a Privacy Impact Assessment covering researcher data held on a US platform, a privacy notice, and a review of the HackerOne contract terms.
- **Pipeline:** `services/cvd-enrollment` adds a report pull: H1 reports for enrolled assets become `source=hackerone` findings, already marked validated. Lifecycle changes in Tracker push back to H1, and H1 state changes pull in. Store only the report details needed for triage; minimize researcher personal information.
- **Data:** `externalRefs.hackerone {reportId, state, url, receivedAt}`.
- **API:** H1 fields on findings; a sync status per org; "unreviewed after five business days" flag.
- **FE Operator:** HackerOne source badge, report link and state in the drawer; an "Awaiting review" saved view; Org settings → CVD shows sync health. The asset page links the security.txt check (`security_txt_check.py`) to CVD enrollment.
- **FE Exec:** CVD participation, security.txt coverage and HackerOne findings count per department.

### 4.6 CTEM remediation guidance content

- **Basis:** PSD 4.3.1 ("providing guidance"). Each entry cites the DSD-G clause or CCCS publication it rests on.
- **Data / Pipeline:** new bilingual guidance entries in `guidance/` for each finding type (takeover, lookalike, exposed management interface, cloud storage endpoint, CVE, leaked credential, expiring certificate, untrusted certificate), loaded by `services/guidance/guidance.py`.
- **Untrusted certificate entry:** it tells the department to replace the certificate with one from a CA that follows the GC recommendations for TLS server certificates (DSD-G Web 1.3).
- **API:** `Finding.guidance` resolves through the existing `guidance-tag` machinery.
- **FE Operator:** a guidance section in the drawer; `/guidance` gains CTEM topics.

### 4.7 SSO / federated login

- **Basis:** to confirm.
- **Data:** identity provider configuration.
- **Pipeline:** —
- **API:** an OIDC/SAML login path alongside the existing email and TFA login.
- **FE:** a sign-in option and account linking.
- This item depends on the open item about GC identity provider requirements.

## Phase 5 — Executive and government-wide reporting

### 5.1 Exposure, MTTR and SLA rollups

- **Basis:** PSD 4.3.1 (departmental performance on IT and cyber security management); VMG metrics ("MTTR… SLA compliance").
- **Pipeline:** `services/summaries` computes daily per org and GC, with every measure split by finding category (`gc-compliance`, `threat-exposure`) and by reachability: full web and email compliance and roadmap step mix, open findings by severity, KEV count, MTTR by severity (from `firstSeen` → `resolvedAt`), SLA compliance %, and accepted-risk count.
- **Data:** extends the 1.5 rollup rows.
- **API:** `gcSummary` / `gcScorecards` / `Organization.exposureSummary` gain exposure fields and history.
- **FE Exec:** GC Overview exposure, MTTR and SLA KPIs and trends; scorecard columns.
- **FE Operator:** Overview exposure and SLA tiles; org trend.

### 5.2 Ranking, heatmap, peer benchmarking

- **Pipeline:** percentiles by department size band (number of in-scope domains). Peer bands are also normalized for criticality mix and onboarding completeness (from 1.5). There is no sector grouping; reports that need one use tags (1.10).
- **API:** peer percentile fields on `gcScorecards`.
- **FE Exec:** department × control heatmap with exposure, ranking by gap to full web and email compliance, and "vs. peers" indicators.
- **FE Operator (dept exec mode):** the org's percentile against peers.

### 5.3 Briefing packs and Risk and Compliance Process evidence

- **Basis:** PSD 4.3.1–4.3.2. The Management Accountability Framework was replaced in June 2025 by the Risk and Compliance Process (RCP), which covers "security" and "technology" among its areas of focus. RCP is attested by deputy heads, and organizations aren't required to send it to TBS, so Tracker supplies evidence that departments can use in their attestations.
- **Pipeline:** server-side rendering of PDF and CSV packs, plus a monthly snapshot job.
- **API:** `generateReport(type: BRIEFING|RCP_EVIDENCE|ORG, scope, period)` returns a download URL; audit-logged. RCP evidence for an org can be generated by that org's members; GC briefing packs by `gc:read` users.
- **FE Exec:** Reports screen with briefing pack previews, using the scroller layout (0.8).
- **FE Operator:** an org report pack and an RCP evidence pack in Reports.

### 5.4 Saved views, query language, dashboards, scheduled reports

- **Data:** `savedViews` (owner, scope, filter JSON, shared flag); `dashboards`; `reportSchedules`.
- **Pipeline:** a scheduled-report runner (Notify email with a link).
- **API:** CRUD for views, dashboards and schedules; a filter query language parsed server-side into the existing filter inputs.
- **Scoping campaigns:** a saved view may be marked as a campaign, which is a review or scan target defined by asset state, criticality and tags.
- **FE (both):** `SavedViews` in every table, charts and dashboards that split or filter by tag category (1.10), a query bar in `FilterBar`, the `CommandPalette`, custom dashboards built from `KpiTile` / `TrendChart` widgets, and report scheduling.

### 5.5 Asset graph explorer and attack-path analysis

- **Pipeline:** a graph job over `domainsToAssets` and `assetLinks` edges and findings identifies chokepoints, for example one IP or certificate shared by many exposed assets, or a takeover-prone CNAME target.
- **API:** `Domain.graph(depth)`; `chokepoints(scope)`.
- **FE Operator:** a graph explorer tab on assets, plus "Fix this to clear N exposures" suggestions in Exposures.
- **FE Exec:** a top GC-wide chokepoints widget.

---

## Quality bars (all work items)

- **Accessibility (WCAG 2.1 AA) in both themes.**

  - Contrast checked for every semantic token pair.
  - Visible focus rings.
  - Real `<table>` markup with sortable headers announced to screen readers.
  - Charts have a table alternative and a text summary.
  - View mode works in both modes: a real heading per section, a skip link to the section index, and `role=tablist` only in tabbed mode. Shortcuts (`j`/`k`, `x`, `e`, `/`) work in both and do not clash with tab navigation.

- **EN/FR.**

  - Every string goes through Lingui, including new guidance and Notify templates.
  - Layouts leave room for French text that runs about 30% longer.
  - Enum values are never translated; hard-coded English `aria-label`s are fixed.

- **Security and privacy.**

  - The API enforces every permission. `can()` only controls what the UI shows.
  - Sensitive finding types (2.9) are restricted and audit-logged.
  - Privacy Impact Assessments are complete before leaked-credential data (2.9) or HackerOne researcher data (4.5) is ingested.
  - Detection is passive except 2.13, 2.14 and 2.19, which follow their guardrails. Tracker sends no exploit payloads, makes no authentication attempts, does not store retrieved file contents or secret values, and does not read or list cloud storage contents.
  - API tokens and webhook secrets are hashed.

- **Performance.**

  - Server-side pagination and filtering for every table; virtualize tables over 200 rows.
  - Exec aggregates are precomputed in `services/summaries`.
  - Route-level code splitting stays (`lazyWithRetry`).
  - Scroller mode loads each section when it nears the viewport. Measure Asset detail (11 sections) in scroller mode before release.

- **Frontend dependencies.** Stay on Chakra 2.8 for this overhaul and defer Chakra 3. Replace react-table v7 with `@tanstack/react-table` v8 inside `DataTable`. Upgrade framer-motion.

## Open items to confirm during Phase 1 (non-blocking)

- **SLA defaults (4.2).** The published timelines disagree:

  - VMG Table C.6: 48h / 14d / 30d / 90d.
  - VMG checklist: 2 / 14 / 60 / 90 days.
  - Patch Management Guidance (CCCS ITSB-96): 48h / 2 weeks / 3 months / 1 year.

  Pick one as the GC-recommended baseline.

- **Risk and Compliance Process evidence format (5.3).** Which RCP "security" and "technology" questions Tracker can evidence.
- **Unclassified partner extracts (2.9, 2.11):** whether CCCS (ObservationDeck, threat-surface notifications, leaked-credential intelligence) or SSC (attack surface management, vulnerability scans) can release an unclassified extract. Nothing in the plan depends on it.
- **Port and service data (2.8):** Tracker's own scanner (2.13) or an unclassified commercial passive dataset.
- **Asset storage (1.1):** one `domainAssets` collection (recommended) or one collection per type.
- **Web roadmap (1.8):** the proposed web steps, and how the existing `mail` pass maps onto the DMARC phases.
- **Reachability rules (1.2):** how `internal` and `unknown` are detected, and whether internal domains count in public-facing compliance KPIs.
- **Tag categories (1.10):** the starting categories, which ones are reportable, and who can create tags.
- **Discovery schedule (2.1):** the day and time of the weekly run, and the on-demand limit.
- **Leaked credentials (2.9):** PIA or privacy protocol, the legal opinion on sourcing, and CCCS as the source.
- **HackerOne (4.5):** PIA and contract review for researcher data.
- **Central Domain Registry Service (2.1):** confirm who operates it and how Tracker gets read access.
- **CCCS referral channel (2.7):** agree how lookalike referrals reach CCCS.
- **`gc_viewer` (1.3):** whether it is a user-level flag or a TBS org affiliation.
- **Exec targets (1.6):** compliance targets shown on exec KPIs.
- **Authorization for active checks (2.13, 2.14, 2.19):** the basis for TBS to actively probe other departments' assets, department notification and opt-out, published source IPs, the port list, and rate limits.
- **SSO (4.7):** whether GC identity federation must replace Tracker's own login and TFA.
- **End-of-life and fix-availability data (3.1):** the source for each dataset.
- **CDN/WAF detection (3.2):** the detection method.
- **Employee-created repositories (2.12):** the privacy check before go-live.
- **Tag catalogue (B7):** who assigns new tag IDs and approves each tag's `requirementLevel`.
- **GC-approved CDN list (2.22):** where the list is published and who maintains it.
- **Primary email domains (2.21):** confirm each department's primary email domain, and whether the alias rule applies.
- **Deprecated-technology fingerprints (0.15):** who maintains the header-to-version mappings as the TBS list changes.
- **View mode (0.8):** which pages get the toggle, whether the default is tabbed (proposed) or follows a department setting, and whether sections default to expanded or collapsed in scroller mode.
- **Untrusted-CA list (2.25):** who maintains the list and its source, the exact matching rule (exact O= value vs contains; subject vs issuer), default severity and confidence, whether intermediate-only evidence counts, whether untrusted-CA use breaks a GC requirement (moves the finding to gc-compliance with an `ssl` tag), and whether departments are notified when a newly added CA matches an active certificate.

## Verification

- **Plan accuracy.**

  - Every Part A label cites code evidence. Re-check the suspended jobs (`k8s/apps/overlays/production/*suspend-patch.yaml`) and frontend orphans (`grep -r AdditionalFindings frontend/src`) before each phase starts.
  - Every work item cites its policy basis. Before each phase, re-check the cited clauses against the current canada.ca and tbs-sct.canada.ca text, since Appendix G pages and the Vulnerability Management Guideline are revised often.

- **Per work item, per layer:**

  - **Data:** migration up and down tested against a copy of production data (`database-migration/`).
  - **Pipeline:** Go tests in `scanners/findings-processor` (auto-resolve, events), Python and JS service tests (`services/*/tests`, e.g. H1 sync in `services/cvd-enrollment/tests`), and NATS subject contract tests.
  - **API:** Jest suites (`cd api && npm test`) for resolvers, permission checks (including `gc:read` being read-only and `org:sensitive`) and lifecycle transitions.
  - **FE:** Jest and Testing Library plus jest-axe in light and dark mode for every `components/ui` component and screen; tests of `can()` against role fixtures (`src/fixtures`). jest-axe also runs in tabbed and scroller mode for every page built on `SectionLayout`.

- **Visual review.** A Storybook (or `/dev/ui`) catalogue of components in both themes, EN and FR.
- **End-to-end.** Playwright against the docker-compose / skaffold stack:

  - an operator filters assets, triages and assigns an exposure, requests a rescan, and sees it auto-resolve;
  - an operator searches components for a product and version range and exports the patch list;
  - an operator follows a domain's next steps on the web roadmap and sees it move a step after the fix;
  - an exec drills down GC → department → domain in read-only mode;
  - a user switches to scroller mode, deep-links to a section, reloads, and the mode persists;
  - old URLs redirect correctly.

- **Rollout.** Soak in staging, then flags for inside users, then 2–3 pilot departments and TBS, then make the new views the default. Manual screen-reader passes (NVDA and VoiceOver) on Overview, Exposures and GC Overview before each production enablement.
- **Outcome metrics:**

  - % of domains fully web-compliant and fully email-compliant, and the spread across roadmap steps
  - % of assets with an owner and criticality
  - % of domains with a confirmed public/internal label
  - % of web domains with an identified component inventory
  - discovery coverage (CT names vs. inventory)
  - % of findings enriched with KEV/EPSS
  - MTTR by severity, and SLA compliance by department
  - exec and operator view adoption

---

# Appendix A: CTEM taxonomy mapping

This maps CTEM source IDs to v1 work items. It is documentation only; v1 finding types are unchanged.

- DOM-1 to DOM-4 → 2.7
- EXP-1 to EXP-5 → 2.3, 2.8, 2.10, 2.13, 2.14
- EXP-6 → 1.2 (vendor detail), 4.5
- SRC-1 to SRC-5 → 2.12 (inventory), 2.9 (secrets)
- CRD-1, CRD-2 → 2.9
- INF-1 to INF-7 and RAN-1, RAN-2 → not covered; partner feeds deferred
- BND-1, FIN-1, FIN-2 → not covered; low relevance to GC
