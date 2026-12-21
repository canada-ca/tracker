# Tracker → GC Continuous Threat Exposure Management (CTEM) Platform: Full-Stack Roadmap (v2)

> **v2, 2 December 2026.** Revises v1 with fifteen decisions on the data model, compliance focus, data classification, tags, discovery and EASM. **What changed in v2** lists each one and where it lands. **Updated 15 December 2026** with decisions on scope, metrics, the finding lifecycle and guidance tags, **16 December 2026** with teams, staging, partner pipelines, a guided experience and a database move, **17 December 2026** with mail transport encryption and a web component rollup, and **21 December 2026** with milestone releases to production. The **Decisions** sections record each.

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

Every gap in Part A and every screen in Part C points to the work item that delivers it. Work items cite their policy basis where one applies.

**Legend**

- **Status:** ✅ **Good** = exists and fit for purpose · 🟡 **Improve** = exists but partial, suspended, hidden or limited · ❌ **Missing** = not implemented.
- **Work item `n.m`.** A full-stack work item in Part D, where `n` is the phase.
- **Layers.**

  - **Data**: ArangoDB collections and migrations (`database-migration/`).
  - **Pipeline**: scanners, services, NATS, k8s jobs (`scanners/`, `services/`, `k8s/`).
  - **API**: GraphQL in `api/src`.
  - **FE**: `frontend/src`, split into **Exec** and **Operator** screens.

- **Basis.** The policy instrument a work item rests on. The codes are defined under **Mandate and authority**.

**Out of scope.** This roadmap covers external exposure management. These are out of scope or deferred:

- Internal identity / Active Directory exposure
- Web-app scanning (DAST)
- Mobile-app inventory
- Shadow-API discovery
- Mapping to control frameworks (ITSG-33 / NIST CSF)
- AI-generated remediation summaries

**Decisions (user)**

- Evolve the existing React/Chakra/Apollo frontend; don't rewrite it.
- Experience: a guided, plain-language product for operators and analysts who aren't security specialists. Every screen leads with what to do next, and technical detail is one click away but never the default. Chakra UI, with light and dark themes (B3).
- The "operator" is the department security operator: org users and org admins. Tracker super admins keep a separate Admin area.
- **EASM (v2).** The Microsoft Defender EASM integration is removed (0.11). Weekly discovery (2.1) and the CT monitor (2.2) replace it, with no side-by-side run.
- Tracker's own passive discovery is the primary source. An aggregated pipeline from CCCS ObservationDeck or SSC attack surface management is a realistic option. Tracker already hosts aggregated EASM CVE data and receives aggregated sensitive DMARC data from CCCS, so there is precedent. 2.11 scopes the pipeline, and no other item depends on it.
- HackerOne: push scope, ingest reports as findings, sync status both ways, in support of each department's own vulnerability disclosure program.
- Feeds: CCCS advisories, CISA KEV + EPSS, leaked credentials (plus the existing CCCS DMARC data). Leaked credentials come from CCCS first, or a commercial feed if legal approves, and go live only after privacy and legal sign-off.
- Exec view: full web and email compliance scorecards, exposure and mean time to remediate (MTTR), department ranking and drill-down, briefing packs, and evidence for the Risk and Compliance Process (which replaced the Management Accountability Framework in June 2025).
- Remediation workflow: native in Tracker, plus integration with departmental IT service management (ITSM) tools. Departments keep remediation and risk-acceptance decisions; Tracker records, tracks and reports them.
- **Data model (v2).** `domains` stays the central collection. Every other asset type (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories) is derived from a domain and stored in `domainAssets`.
- **Compliance first (v2).** Operators work toward complete web and email compliance. The tiered summaries are retired and become a step-by-step compliance roadmap, like the DMARC phases.
- **Organization fields (v2).** `sector` and `zone` on organization documents are deprecated. The plan doesn't use them and adds no sector taxonomy.
- Discovery and detection are passive: public data, DNS, commercial passive datasets, the HTTPS requests Tracker already makes to public web endpoints, and, from 2.26, a standard SMTP connection to each published mail server that stops after the TLS handshake, as any sending mail server does. Tracker doesn't actively test department systems.

**Production facts that drive priorities**

- The EASM CVE import is suspended (`k8s/apps/overlays/production/import-easm-additional-findings-suspend-patch.yaml`). EASM is otherwise used only for asset discovery.
- Flux syncs the staging and production clusters from `master`. Image tags live in the shared bases (`k8s/apps/bases/*`), and Flux image automation commits tag bumps there (the `[ci skip]` commits), so a merge reaches both environments at once. Staging runs fewer services than production (no `findings-processor` or `subdomain-takeover`), and its daily dispatcher is suspended.
- #7815 replaced the old Additional Findings UI with `guidance/AdditionalFindingsList.js`, a paginated list on the domain page (`GuidancePage.js`) that reads the `additionalFindings` collection `findings-processor` writes. It also removed the Top 25 reports and CVE detection. `ignoreCve` / `unignoreCve`, `domains.cveDetected` and `IgnoredCves.js` remain.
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
| 2 | **Two finding categories** | A failed check (a negative guidance tag) raises a `gc-compliance` finding that references the tag. Any finding that breaks an Appendix G or H requirement references that requirement's tag (takeovers `dns5`/`dns6`, lookalikes `dns2`/`dns3`) and is `gc-compliance` (B7). Everything else is `threat-exposure`. Positive and neutral tags stay on scan results. Rollups always report the two separately | B1, 1.1, 3.2, 5.1 |
| 3 | **No sector or zone** | The deprecated `orgDetails.sector` and `zone` fields are removed. The sector taxonomy, sector view and sector rollups are out of the plan, with no replacement grouping of departments | 0.10, 1.2, 1.5, 5.2 |
| 4 | **Complete compliance replaces tiers** | Tier 1–3 summaries are retired. Operators and execs see two headline measures, domains fully web-compliant and fully email-compliant, plus a compliance roadmap per domain. The web roadmap is new and modelled on the existing DMARC phases | 1.8, C1, C2, 1.5 |
| 5 | **Protected B partner data is optional** | CCCS ObservationDeck and SSC ASM data are Protected B; Tracker is unclassified. No work item depends on them. Revised 16 December 2026: an aggregated pipeline is a realistic option, scoped in 2.11 | Classification, Phase 2, 2.8, 2.11, 4.1 |
| 6 | **Public or internal, per domain** | Each domain carries a `reachability` label (public, internal, unknown), set by the system from DNS and overridable by operators | 1.2 |
| 7 | **Tags reworked** | One shared catalogue visible to every user, with categories. Tags are applied by system rules or by operators, and every list, chart and report can filter and group by them | 1.10 |
| 8 | **Component inventory and patch lists** | What each web asset visibly runs (product and version) is asset data, outside findings, so a new vulnerability can be turned into a patch list immediately | 1.9, 3.3 |
| 9 | **Weekly per-org discovery** | Discovery runs once a week per organization across all its apexes, instead of on request per domain | 2.1 |
| 10 | **EASM wound down** | Defender EASM is used only for discovery today. It is removed (0.11), with no side-by-side run, and no later item uses it: no EASM findings source, component data or CVE matching | 0.2, 0.11, 2.11 |
| 11 | **Requirement-based tag IDs** | Guidance tag IDs come from the requirement they test: the prefix names the Appendix G or H page (`dns`, `web`, `email`, `sys`, `ra`, `prn`, `atr`) and the number follows clause order. Existing `https`, `ssl`, `dmarc`, `spf` and `dkim` IDs stay | B7, 1.1, 2.1, 2.6, 2.7, 2.8, 2.10 |
| 12 | **More Appendix G checks** | Thirteen more requirements that can be checked passively: security headers, security.txt, certificate keys, deprecated GC technology, dangling A/PTR records, the 24-hour purge rule, stale SRV records, DNSSEC algorithms, unused registrations, bilingual alias domains, high-availability protection, exposed printers and remote-access portals | 0.12–0.15, 2.15–2.18, 2.20–2.24 |
| 13 | **Untrusted-CA certificates** | A list of untrusted certificate authorities, kept by super admins, is matched against every certificate in the chain a domain serves. A match raises a `threat-exposure` finding that resolves when the chain no longer matches | 2.4, 2.25, 3.2, 4.6 |
| 14 | **Tabbed and scroller views** | Data pages can render as tabs (default) or as one scrolling page. Each user sets the choice as a preference | 0.8, B3, B5, C1, C2, 1.6 |
| 15 | **Guidance tags are reference data** | A guidance tag (or, for threat exposures, a guidance entry per finding type) holds the repeatable content: name, guidance and next steps, links, EN/FR text, requirement, level and default severity. A finding references it by ID and holds the instance: evidence, first and last seen, lifecycle, assignment, acceptance and external links such as Jira tickets. Findings never copy tag content | B1, B7, 1.1, 4.4, 4.6 |

# Decisions, 15 December 2026

Answers to the plan review. Items still open are in **Open items**.

- **Scope.** Tracker runs no active checks. Port and service scanning (2.13), sensitive-artifact probing (2.14) and zone-transfer checks (2.19) are dropped, because no instrument authorizes TBS to probe other departments' systems. Their IDs stay unused.
- **Interim findings view.** The `additional-findings` API and `AdditionalFindingsList` (#7815) stay as the findings view until `findings` (1.1) replaces them.
- **Classification.** Some finding types are treated as restricted until a classification assessment says otherwise (Classification).
- **Leaked credentials.** CCCS first; a commercial feed if legal approves (2.9).
- **Exclusions.** Agents of Parliament are included and labelled. The national security systems exclusion is a policy statement, with no technical block.
- **Domainless assets.** IPs in GC-attributed ranges can be added through candidate review (2.3).
- **Sign-offs.** An asterisk (*) marks any item that needs a privacy, legal or partner sign-off before go-live: 2.9, 2.11, 2.12, 4.5.
- **Compliance measures.** "Fully web-compliant" means the Harden step; "fully email-compliant" means the Maintain phase (1.8). Compliance KPIs are computed from findings. A false positive or acceptance on a `gc-compliance` finding changes compliance numbers only after TBS review.
- **Tag levels.** `required` and `recommended` tags are negative and raise findings; `informational` tags are neutral and raise none. Tag entries carry `requirementLevel` from 0.12, and a new tag starts counting automatically on its `countsFrom` date.
- **Metrics.** MTTR is the median. SLA % is the share closed by the due date. Due dates are set by the system from SLA policy, operators can override them, and SLAs apply to both categories. Rollups count only approved (confirmed, in-scope) domains, and count accepted findings in their own column.
- **Lifecycle.** Status is `open`, `in_progress`, `resolved`, `accepted` or `false_positive`. A finding resolves after two consecutive covering scans miss it, and a recurrence reopens the same finding. One finding per domain or asset, with an overlay per claiming org. A derived asset takes the highest criticality and the most-public reachability of its domains.
- **Data model.** B1 is the schema of record. Backfilled findings don't fire events, start their SLA on the migration date and are left out of MTTR. Acceptance runs from approval and gets a `reviewAt`. The 24-hour purge rule is a flag on the dangling finding. Reachability keeps the system value and the override apart. Retention is 7 years.
- **Roles.** `gc_viewer` and super admins see restricted findings in full, audit-logged. Owners or admins grant risk authority. Department exec mode is built in 5.2.
- **Grouping.** There is no grouping of departments by tag.
- **Frontend.** Per-department counts come from the 5.1 rollup. Built-in saved views ship with 0.8. Phase 0 frontend work lands in the 1.4 and 1.6 screens. 2.25 is in Phase 2. Passive DNS, reverse WHOIS and SIEM/STIX are delivered (2.2, 4.4). Components is a top-level screen and an Assets sub-view. The compliance heatmap is 1.6, and 5.2 adds exposure.

# Decisions, 21 December 2026

- **Milestone releases.** Staging keeps deploying every merge to `master`. Production deploys release tags only: `vN.0.0` completes milestone MN, `vN.I.0` is an interim release cut from `master` between milestones, and `vN.I.H` is a hotfix. Hotfixes merge to `master` first, then are cherry-picked onto a `release/vN.I` branch, so they reach every environment without releasing the other work waiting on `master`. `master` stays the single source of truth (0.16, `k8s/RELEASES.md`).

# Decisions, 17 December 2026

- **Mail transport encryption.** Tracker starts checking how mail servers protect email in transit: STARTTLS on each published MX host with ITSP.40.062 protocols, ciphers and certificates, plus MTA-STS, TLS-RPT and DANE (2.26). This needs a standard SMTP connection to port 25 that stops after the TLS handshake, so the passive rule now includes it. It is scheduled early (ROADMAP M1).
- **Web component rollup.** The Components view leads with a horizontal bar chart of the share of web domains running each product (for example PHP, .NET, nginx). Each bar opens that product's patch list. Departments see their own domains; the exec view and super admins see the GC-wide rollup with a drill-down by department (1.9).

# Decisions, 16 December 2026

- **Teams.** Larger orgs can split into teams and assign assets and findings to a team. Smaller orgs assign to people. Teams are optional, with no size threshold (1.11).
- **Staging is the dev deployment.** Every change lands in staging first and is promoted to production after its checks pass (0.16).
- **Partner pipelines.** An aggregated pipeline from CCCS ObservationDeck or SSC attack surface management is a realistic option, following the EASM CVE and CCCS DMARC precedents. 2.11 lists the design work still needed.
- **Guided experience.** Tracker must not look or behave like an interface onto a data lake. Screens lead with plain-language next steps and keep tables and charts to what helps people act. Technical detail stays available one click deeper (B3, Part C).
- **Database.** Move off ArangoDB to PostgreSQL as part of the data model change. The direction is agreed; the hosting is still open (1.12).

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
- **Security testing of their own systems.** Departments, SSC and CCCS run this. Tracker takes in the results (work item 4.1) and doesn't test department systems itself.
- **Vulnerability disclosure programs.** These are per organization (VMG). Tracker supports enrolled departments.

## Partners

| Partner                                                    | What they already provide                                                                                                                                                                                                                                               | How Tracker works with it                                                                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CCCS (CSE)** | Lead technical authority for IT security. Sensors; ObservationDeck, which summarizes "departmental IT assets and their vulnerabilities"; external threat-surface notifications; alerts and advisories; DMARC aggregate reports; domain takedowns with industry partners | Consume public CCCS advisories and the DMARC data already shared. ObservationDeck and threat-surface data are Protected B in detail; an aggregated pipeline is a realistic option (2.11). Refer active impersonation domains to CCCS. Don't duplicate CCCS services |
| **SSC** | Enterprise perimeter, email and network services; vulnerability scanning across SSC-managed assets; attack surface management (2026–27 plan); penetration testing; Cloud Guardrails validation | SSC ASM and scan results are Protected B in detail. Take them in through an aggregated pipeline under a data-sharing agreement (2.11); otherwise departments record a reference to the SSC result on the finding (4.1) |
| **Departmental privacy (ATIP) offices and legal services** | Privacy Impact Assessments (Directive on Privacy Practices 4.1.12), privacy protocols, legal opinions | Required before leaked-credential data (2.9), HackerOne researcher data (4.5) and employee-created repository data (2.12) go live |

## Classification

Tracker is an unclassified system. It holds public DNS, web and certificate data, plus departmental metadata about those assets. It must not store Protected B information. This affects the plan in three places:

- **Partner data.** CCCS ObservationDeck and threat-surface notifications, and SSC attack surface management and vulnerability scan results, are Protected B in their detailed form. An aggregated pipeline that releases data at a level Tracker can hold is a realistic option. Tracker was allowed to host aggregated EASM CVE data, and CCCS already sends aggregated DMARC data (`services/dmarc-report`). 2.11 scopes the pipeline; nothing else depends on it.
- **Validation evidence.** For Protected B test reports, Tracker records a reference (system, report ID, date), not the content (4.1).
- **Feeds.** Leaked-credential intelligence (2.9) comes from CCCS where it can be released at the unclassified level, otherwise from a commercial feed once legal approves.
- **Restricted finding types.** Aggregated, some findings describe unfixed, exploitable weaknesses in named departmental systems, which is what makes ObservationDeck Protected B. Until a classification assessment decides (see open items), these types are restricted: `leaked-credential`, `exposed-secret`, HackerOne reports, `cve` findings with a KEV match or confirmed exploitability, and `ra2`.
  - Restricted findings keep minimal evidence: no exploit detail, and redacted proofs.
  - They're visible to org members with `org:sensitive`, `gc_viewer` and super admins, and every view is audit-logged.
  - They're left out of exports, webhooks and tickets unless the receiving system is approved for them.
  - A type the assessment rates Protected B isn't stored in Tracker. Departments record a reference instead, as in 4.1.

## Exclusions

- National security systems (PSD 6.3). This is a policy statement; Tracker has no technical block.
- Agents of Parliament are outside PSD 4.3.1 monitoring (PSD 6.4.3). Tracker includes them and labels them on every scorecard and report.

---

# Part A — Gap analysis by CTEM stage

## Stage 1 — Scoping (what matters, and who owns it)

| Capability                                                                                                                            | Label      | Evidence / gap                                                                                                                                                                                                              | Work     |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Org tenancy, domain claims, verified orgs                                                                                             | ✅ Good    | `claims` edges, `verify-organization`                                                                                                                                                                                       | —        |
| Asset state (approved / dependency / monitor-only / candidate / requires-investigation)                                               | 🟡 Improve | `api/src/enums/asset-state.js`; CNAMEs on a monitor-only list are set to monitor-only automatically in `dns-processor`. Mixes confirmation, scope and owner type; no rejected state, review metadata or shared scope policy | 1.2      |
| Policy scopes (Policy on Service and Digital `psd`, Policy on Government Security `pgs`)                                              | ✅ Good    | `organization.policies`, `enums/chart-summary-scope.js`                                                                                                                                                                     | —        |
| Tags: shared catalogue, categories, system and operator tagging, reporting by tag | 🟡 Improve | `api/src/tags/` scopes tags by `ownership` (global / org / pending), so orgs can't see each other's tags; tags have no categories; system labels are a separate enum (`enums/domain-tag-label.js`: nxdomain, blocked, wildcard-sibling, wildcard-entry, powered-by-php…); auto-tagging is hardcoded in processors; charts and reports can't group by tag | 1.10 |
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
| Mail transport encryption: STARTTLS on MX hosts with ITSP.40.062 protocols, ciphers and certificates; MTA-STS, TLS-RPT, DANE | ❌ Missing | No SMTP connection or mail-server TLS check; MTA-STS, TLS-RPT and DANE aren't queried | 2.26 |
| TLS and certificate detail per scan (chain, SANs, revocation via CRLite, PQC)                                                              | ✅ Good    | `scanners/web-scanner/scan/tls_scanner`                                                                                                                        | —             |
| HTTP redirect chain, headers, security.txt                                                                                                 | ✅ Good    | `endpoint_chain_scanner`, `security_txt_check.py`                                                                                                              | —             |
| Microsoft Defender EASM (seeding, labelling, CVE import) | 🟡 Improve | Used today only for asset discovery (`add-domain-to-easm`, `label-known-easm-assets`, `add-easm-assets-to-tracker`); the CVE import is suspended. Removed in 0.11; weekly discovery (2.1) and the CT monitor (2.2) replace it | 0.11 |
| Subdomain enumeration | 🟡 Improve | Findomain runs on request per domain (`scans.discovery {domain, orgId}`), for super admins only ("beta"); the frontend button is orphaned. Move to a weekly run per organization | 2.1 |
| WHOIS / RDAP                                                                                                                               | 🟡 Improve | `dns-scanner/ns_registrar.py` exists but `ENABLE_RDAP_LOOKUP=false` everywhere; no registrant/expiry fields; no UI                                             | 0.4           |
| DNS extras: CAA, BIMI, full DNSSEC validation (MTA-STS, TLS-RPT and DANE move to 2.26) | 🟡 Improve | DNSSEC is minimal, though it's a DSD-G DNS requirement. CAA and BIMI have no GC requirement | 2.6 |
| Certificate inventory as assets (expiry calendar, issuer/CA mix, Entrust-style distrust events)                                            | 🟡 Improve | Collected per scan only; `hasEntrustCertificate` is a one-off flag                                                                                             | 2.4, 2.25 |
| Certificates from untrusted CAs (list-based chain check) | ❌ Missing | Only `hasEntrustCertificate` flags one CA; no list or chain check | 2.25 |
| Web component inventory (product and version per web asset) and patch lists | 🟡 Improve | PHP only (`web-processor/php_detection.py`, `php-*` domain tags). EASM web components sit inside `additionalFindings` (suspended), so there's no quick answer to "which of our sites run nginx 1.18?" | 1.9 |
| CPE → CVE matching | 🟡 Improve | Exists only in the suspended EASM import (`import-easm-additional-findings/clients/kusto_client.py`) | 1.9, 2.8 |
| Scan history / change timeline per asset                                                                                                   | 🟡 Improve | Scans are stored, but the UI fetches only the latest (`limit: 1`)                                                                                              | 2.5           |
| Domain-centred asset graph (domain → IP → service, domain → certificate, component, cloud endpoint, lookalike) with a graph explorer view | ❌ Missing | Only domains are assets; everything else hangs off scan results | 1.1, 2.3, 5.5 |
| IPs, ASN and geolocation as first-class assets                                                                                             | ❌ Missing | IPs are attributes of scans; ASN and geolocation come only from the suspended EASM data                                                                        | 2.3           |
| Continuous discovery with attribution confidence: passive DNS, CT logs, reverse WHOIS, ASN/IP-range attribution, "why we think this is yours" | ❌ Missing | Findomain on request plus EASM; no confidence score or explanation. CCCS and SSC hold complementary data, but it is Protected B, so Tracker's own passive collection has to carry this | 2.1, 2.2 |
| Internet-wide port/service fingerprinting from passive data (banner → product/version) | ❌ Missing | EASM only (suspended) | 2.8 |
| Native certificate transparency (CT) log monitoring                                                                                        | ❌ Missing | Only indirectly via Findomain                                                                                                                                  | 2.2           |
| Lookalike / typosquat domains: detection, defensive-registration recommendations (DSD-G DNS 1.3), referral of active impersonation to CCCS | ❌ Missing | —                                                                                                                                                              | 2.7           |
| Cloud-hosted assets: storage and hosting endpoints under GC names (S3 / Azure Blob / GCS / app hosting), found from DNS                    | ❌ Missing | Only takeover fingerprints mention cloud providers                                                                                                             | 2.10          |
| Exposed management interfaces (admin/login panels, RDP/SSH/DB) and dev/staging sites, from passive data (DSD-G Sys 4.1.2) | ❌ Missing | — | 2.10 |
| Leaked credentials and secrets in public code repos                                                                                        | ❌ Missing | No feeds or secrets scanning anywhere in the repo                                                                                                              | 2.9           |
| Dangling A/AAAA and PTR records (DSD-G DNS 2.2) | ❌ Missing | The takeover scanner checks only CNAME and NS records | 2.15 |
| Stale SRV records (DSD-G DNS 2.5) | ❌ Missing | No SRV queries | 2.17 |
| Registered domains no longer in use (DSD-G DNS 1.4) | ❌ Missing | NXDOMAIN subdomains are handled by `domain-cleanup`; unused registered apexes aren't flagged | 2.20 |
| Reversed-acronym bilingual email alias domains (DSD-G Email 2.5) | ❌ Missing | — | 2.21 |
| Internet-exposed printers and multi-function devices (DSD-G Print 4.1.8) | ❌ Missing | Needs service data (2.8) | 2.23 |
| Internet-facing remote-access portals (VPN, VDI gateways), with product and version (DSD-G RA 1.1, 2.1, 3.3) | ❌ Missing | Scanned like any other host, with no role or product recorded | 2.24 |
| End-of-life software detection                                                                                                             | ❌ Missing | No end-of-life data or finding type                                                                                                                            | 2.8, 3.1      |
| Public repository inventory by ownership (sanctioned, employee, vendor, unrelated)                                                         | ❌ Missing | No repository assets or classification                                                                                                                         | 2.12          |

## Stage 3 — Prioritization (what to fix first)

| Capability                                                                                                                   | Label      | Evidence / gap                                                                                                                      | Work     |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------- |
| HTTPS/HSTS/TLS pass/fail per DSD-G Web and ITSP.40.062 | ✅ Good | `web-processor`, `services/guidance/guidance.json`, `scanSummaryCriteria.json` | — |
| DMARC/SPF/DKIM pass/fail and DMARC phases per DSD-G Email and ITSP.40.065                                                    | ✅ Good    | `dns-processor`                                                                                                                     | —        |
| Tiered summaries (Tier 1 minimum requirements, Tier 2 improved posture, Tier 3 compliance) | 🟡 Improve | `summaries/TieredSummaries.js`, `CHARTS` in `services/summaries/summaries.py`. Tiers split attention across partial measures; the goal is complete web and email compliance. Only email has a step-by-step path (the DMARC phases in `dns-processor`) | 1.8 |
| Guidance tags as compliance findings | 🟡 Improve | Scan results carry positive, neutral and negative tags; negative tags roll up to `domains.negativeTags`. They have no lifecycle, owner or due date, and aren't in the same queue as other findings | 1.1 |
| Bilingual guidance tags with policy and technical links                                                                      | ✅ Good    | `guidance/`, `api/src/guidance-tag`                                                                                                 | —        |
| Guidance tag IDs that name the requirement they test | 🟡 Improve | Tags are grouped by technology (`https`, `ssl`, `dmarc`, `spf`, `dkim`); takeover and other findings have no tag | 0.12, 1.1 |
| Web application security headers: Content-Security-Policy and X-Frame-Options (DSD-G Web 2.4) | ❌ Missing | All response headers are stored, but only HSTS is scored | 0.12 |
| security.txt published and valid (DSD-G Web 4.5) | 🟡 Improve | `security_txt_check.py` fetches it, but nothing scores it, and the UI (`SecurityTxt.js`) shows it to inside users only | 0.13 |
| Certificate key strength and full-chain signature hashes (DSD-G Web 1.4.2, PKI 4.1) | 🟡 Improve | Only the leaf certificate's signature hash is checked (`certificate_chain[0]`); key size isn't recorded | 0.14 |
| Deprecated GC technologies (DSD-H, DSD-G AppHost 2.1) | ❌ Missing | Only PHP versions are detected (`php_detection.py`); IIS and SharePoint version headers are ignored | 0.15 |
| DNSSEC algorithms and chain validation (DSD-G DNS 3.1.3, 3.1.7, 4.3) | ❌ Missing | `minimal_dnssec_check` relies on a resolver's AD flag and records no algorithms | 2.18 |
| High-availability services behind DoS protection and a GC-approved CDN (DSD-G Web 3.1.2–3.1.3) | ❌ Missing | The `highAvailability` flag drives only uptime checks | 2.22 |
| Regression detection                                                                                                         | ✅ Good    | `services/detect-decay`                                                                                                             | —        |
| Overall GC policy compliance verdict                                                                                         | 🟡 Improve | `status.policy` is vestigial (always `info`, set in `dns-processor/service.py`). It should be computed from DSD-G requirements only | 3.4      |
| ITSP.40.062 freshness                                                                                                        | 🟡 Improve | `tls-guidance.json` is a vendored copy with no sync                                                                                 | 3.5      |
| CVE severity (CVSS) | 🟡 Improve | No CVE source today: #7815 removed the Top 25 reports and CVE detection, and the EASM CVE import is suspended | 2.8, 3.1 |
| CCCS advisory → affected-asset mapping | 🟡 Improve | AL26-026 is hardcoded (`php_detection.py`, banner in `App.js`) | 1.9, 3.3 |
| Subdomain-takeover confidence                                                                                                | 🟡 Improve | Produced in prod, has no severity. Maps to the DSD-G DNS 2.2–2.3 rules on dangling records                                          | 3.2 |
| Threat-intel context per finding: CISA KEV, EPSS, public exploit code, matching CCCS advisory                                | ❌ Missing | No KEV/EPSS/threat-intel sources in the repo. VMG recommends all of them                                                            | 3.1, 3.3 |
| Contextual risk score: severity × exploitability (KEV, EPSS, exploit code) × asset criticality × internet reachability       | ❌ Missing | No scoring anywhere; CVSS buckets only (suspended)                                                                                  | 3.2      |
| Exposure workqueue: one deduplicated, ranked queue across all sources (compliance and threat findings) with status lifecycle | ❌ Missing | Compliance and CVEs live in separate, partial models; findings are never resolved                                                   | 1.1, 3.2 |
| Attack-path / chokepoint analysis: which single fix removes the most risk                                                    | ❌ Missing | Needs the unified asset graph                                                                                                       | 5.5      |
| Department and government ranking by exposure | ❌ Missing | No exposure ranking; #7815 removed the Top 25 report | 1.5, 5.2 |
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
| Findings lifecycle (open → in progress → resolved, plus accepted and false positive) | ❌ Missing | — | 1.1 |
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
| Data | `graphql/queries.js` (1,417 lines, about 38 page-shaped queries); `useQuery` is called directly with about 160 copies of the toast error handling | No hooks layer | 0.8 |
| Lists         | Card lists (`DomainCard`, `OrganizationCard`, `AdminDomainCard`); the filter builder is duplicated in `DomainsPage.js` and `OrganizationDomains.js`                             | Low density; no bulk actions                                                                                          | 0.8, 1.4      |
| Tables        | `components/TrackerTable.js` (react-table v7)                                                                                                                                   | v7 is unmaintained and has no column visibility, pinning or virtualization                                            | 0.8           |
| Charts        | d3 `Doughnut`/`RadialBarChart`, visx `HistoricalSummariesGraph` (fixed 1200×600); history logic duplicated in `LandingPageSummaries.js` and `OrganizationDetails.js`            | Not responsive or themeable; no KPI tiles, sparklines or rankings                                                     | 0.8           |
| Summaries     | `summaries/TieredSummaries.js` with `TierOneSummaries`, `TierTwoSummaries`, `TierThreeSummaries`; also used on the landing page and My Tracker | Tiers are replaced by complete web and email compliance and a compliance roadmap | 1.8 |
| Theme         | `theme/canada.js` raw colours, Noto Sans, 9 component overrides                                                                                                                 | No colour mode or semantic tokens; ~215 hard-coded `white`/`black`/`gray.N` props and 20 hex literals break dark mode | 0.8           |
| Roles         | Inline guards in `App.js`, `withSuperAdmin` per component; `IS_USER_SUPER_ADMIN` queried in 5 places                                                                            | No permission model to switch views by persona                                                                        | 0.8, 1.3      |
| Feature flags | `ABTestWrapper` ("inside user" sees variant B)                                                                                                                                  | A flag system in disguise                                                                                             | 1.7           |
| Dead code | `IgnoredCves.js`, `ScanDomain.js`, `SubdomainDiscoveryButton.js`, `graphql/subscriptions.js` | `ScanDomain.js`, `SubdomainDiscoveryButton.js` and the subscriptions are reusable for Validation and Candidates; `IgnoredCves.js` is removed in 0.11 | 0.5, 0.11, 2.1 |
| Findings | `guidance/AdditionalFindingsList.js` (#7815) lists `additionalFindings` on the domain page | Interim view until `findings` (1.1) replaces it | 1.1 |
| Bugs | 404 route has no `path`; `loginRequired` never passed to `OrganizationDetails`; asset-state filter values wrapped in `t` | — | 0.1 |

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

Most Missing items depend on this model. It is built in work item 1.1 and extended in Phase 2. It is built in PostgreSQL (1.12): "collection" below means a table, and "edge" means a join table.

- **`domains` stays the anchor**

  - Every asset Tracker knows about starts from a GC domain. Ownership, scope, criticality and reachability are decided at the domain and its `claims` edge, and every derived asset inherits them. One exception: an IP in a GC-attributed range that no claimed domain resolves to can be added through candidate review (2.3). Once approved, an `orgClaimsAsset` edge gives it an org, scope and owner.
  - `domains` keeps its keys, documents and edges (`claims`, `domainsDNS`, `domainsWeb`, `favourites`, `ownership`). There is no `domains` → `assets` migration.

- **`domainAssets`** (recommended: one collection with a `type` field)

  - Types: `ip`, `certificate`, `service` (ip:port), `component` (product and version, 1.9), `cloud_endpoint`, `lookalike_domain`, `repository` (2.12).
  - Natural keys make shared assets one document: an IP, a certificate fingerprint or a component CPE used by many domains is stored once.
  - **`domainsToAssets`** edges link a domain to each derived asset. Each edge carries a `relation` (`resolves_to`, `presents_certificate`, `runs_component`, `cname_to`, `impersonated_by`, `referenced_by`, `mx_for`), plus `source`, `firstSeen` and `lastSeen`. **`assetLinks`** edges link derived assets to each other (ip → service).
  - Derived assets have no `claims`. Their org, scope and reachability come from the domains that link to them, so an IP linked from two departments' domains shows in both. When those domains disagree, the derived asset takes the highest criticality and the most-public reachability.
  - Alternative: one collection per type (`ips`, `certificates`, `services`, `components`…). That gives per-type schemas and indexes, but each new type adds a collection, an edge collection and loaders. The single collection is recommended because asset detail, the graph explorer (5.5) and finding lookups are then one traversal from the domain. Decide in 1.1.

- **`findings`**

  - One model for compliance failures, CVEs, takeovers, lookalikes, cloud endpoints, exposed management interfaces, leaked credentials, HackerOne reports and partner findings.

- **Guidance tags hold reference data; findings hold instance data.**

  - A **guidance tag** (B7) is the repeatable part. It holds the name, the guidance and next steps, external links, EN/FR text, `requirement`, `requirementLevel`, `countsFrom`, the control, the roadmap step it blocks, and the default severity. It lives in the guidance catalogue (`services/guidance/guidance.json`, loaded by `services/guidance/guidance.py`).
  - `threat-exposure` types have no GC requirement, so they have no requirement tag. Each type has a **threat guidance entry** in the same catalogue, keyed by type (for example `threat-cve`, `threat-leaked-credential`), with the same reference content and no requirement or level.
  - A **finding** is one occurrence on one domain or derived asset. It references its tag or entry by ID (`guidanceTag`) and holds only what is specific to the occurrence: evidence, first and last seen, lifecycle, assignment, due date, acceptance, validation, and external references such as a Jira ticket.
  - Findings never copy tag content. The API resolves `Finding.guidance` from the catalogue at read time, in the reader's language (1.1). An edit to a tag's text or links shows on every finding at once.

- **Category** follows the guidance entry:

  - A negative tag whose level is `required` or `recommended` raises a `gc-compliance` finding that references the tag. This covers the processors' tags and any other detector whose result breaks an Appendix G or H requirement, for example takeovers (`dns5`/`dns6`), lookalikes (`dns2`/`dns3`) and exposed printers (`prn1`).
  - Positive tags, and neutral tags (level `informational`), stay on scan results as evidence of a pass or as information. They never raise findings.
  - Every other finding is `threat-exposure` and references a threat guidance entry.
  - A certificate from an untrusted CA (2.25) stays `threat-exposure` until a GC requirement is confirmed.

- **Fields.** B1 is the schema of record; work items add their fields here.

  - Identity: `domain` (always set), `domainAsset` (when the finding is on a derived asset), `category`, `type`, `guidanceTag`, `source`, `detector`, `endpoint {host, ip, port}`, and the dedupe key.
  - Instance:
    - `evidence {host, url, port, observed, proof}`. `observed` is the value the check saw, such as the DMARC record, the header, the cipher list or the certificate fingerprint.
    - `confidence` (suspected, probable, confirmed).
    - `severity` with `severitySource` (tag default, detector or enrichment).
    - `firstSeen`, `lastSeen`, `occurrenceCount`.
  - Lifecycle: `status`, `statusHistory[]` (one entry per open interval), `resolvedAt`, `resolution` (`rescan`, `feed`, `manual`, `tag-retired`), `consecutiveMisses`, `backfilled`.
  - Per-org overlay `orgs[]`, one entry per claiming org:
    - `org`, `criticality`, `assignee {user, team}` (1.11), `dueDate`, `dueDateOverride {date, reason, setBy}`, `slaClass`;
    - `acceptance {reason, compensatingControls, requestedBy, approvedBy, approverAuthority, approvedAt, expiresAt, reviewAt, tbsReview}`;
    - `riskScore`, `riskFactors[]`.
  - Context:
    - `validation {source, result, evidence, testedAt, recordedBy}`. Whether this is one object or a history is still open (see open items).
    - `enrichment {kev, kevDueDate, epss, epssPercentile, exploitAvailable, fixAvailable}`.
    - CVE fields `{cveId, cvss, cwe, matchConfidence}`.
    - `purgeOverdueAt` (2.16).
    - `externalRefs {hackerone, itsm[], cccsReferral}`.

- **Dedupe key.**

  - `gc-compliance`: (domain or derived asset, `guidanceTag`, endpoint). In `findings-processor` terms, `findingType` is the finding type, `reasonCode` is the guidance tag ID and `subject` is the endpoint.
  - `threat-exposure`: (asset, type, subject, endpoint). The subject is, for example, a CVE ID or a credential hash.

- **Status and transitions.** `open`, `in_progress`, `resolved`, `accepted`, `false_positive`.

  - **Auto:**
    - `open` or `in_progress` becomes `resolved` after two consecutive scans that covered the check no longer see it.
    - A resolved finding that reappears reopens the same document. It keeps `firstSeen` and starts a new `statusHistory` interval.
    - An expired acceptance returns to `open` with a fresh SLA.
  - **Manual:**
    - Org members move a finding to `in_progress`.
    - Risk authorities move it to `accepted` (4.3).
    - Org admins move it to `false_positive`.
    - On `gc-compliance` findings, `accepted` and `false_positive` change compliance numbers only after TBS review (1.3).
  - `fixed` is a validation result (4.1), not a status. It triggers a rescan, and the finding resolves when the rescans confirm the fix. Accepted findings still auto-resolve when fixed.
  - What resolves findings that no scan covers (HackerOne, feeds, advisories, partner findings), and findings on domains that become internal, is still open (see open items).

- **Several orgs, one finding.** A domain or asset claimed by several orgs has one finding, with an overlay per org. Each org's rollups count it once, with that org's criticality, SLA, assignee and acceptance.

- **Tag changes.**

  - Text and link edits show immediately.
  - A level change takes effect from its `countsFrom` date, and rollups record the level in force each day.
  - Retiring a tag resolves its open findings with resolution `tag-retired`, excluded from MTTR. If the tag names a replacement in `replacedBy`, its findings move to that tag instead.

- **Component inventory** (1.9) is asset data, not findings. `component` assets and `runs_component` edges record what each web asset visibly runs, so a new vulnerability can be matched to a patch list before any CVE, advisory or finding exists.

- **Findings bus**

  - `scanners/findings-processor` stays the generic `scans.findings.*` sink. It already deduplicates and tracks `firstSeen` / `lastSeen` / `occurrenceCount`.
  - Every detector and feed publishes there, including the processors' `gc-compliance` findings and any partner connector (2.11).

- **Enrichment stage** (a new NATS service): adds NVD, KEV, EPSS and CCCS advisory data, then computes the risk score.
- **Event stream**: lifecycle changes publish `findings.events.*`. Notify alerts, webhooks, ITSM connectors and the "what changed" feed all subscribe to it.
- **Rollups**: `services/summaries` extends `organizationSummaries` / `chartSummaries` with full web and email compliance, the compliance roadmap step mix, exposure, MTTR and SLA metrics. Exec screens read these precomputed rollups and never aggregate in the browser.

  - **Separate categories.** `gc-compliance` and `threat-exposure` are always counted separately.
  - **Source.** Compliance KPIs are computed from findings, not from scan tags. A TBS-reviewed false positive or acceptance doesn't count against a domain.
  - **What counts.** Rollups count only approved domains (confirmed and in-scope under the 1.2 scope policy) and their derived assets. Accepted findings are counted in their own column, so accepted risk stays visible.
  - **MTTR.** The median, over findings resolved in the period, of the time from opening to resolution for the last open interval. False positives and backfilled findings are excluded.
  - **SLA %.** The share of findings resolved in the period that closed by their due date.
  - **Exposure score.** The formula is still open (see open items).

## B2. Personas and views

| Persona                              | Role                                   | View                                                                                                                 |
| ------------------------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Department analyst / sysadmin        | org `user`                             | **Operator** (read, triage own queue, rescan)                                                                        |
| Department security lead | org `admin` / `owner` | **Operator** + Org settings (assign, integrations, CVD, grant risk authority) |
| Team member | org `user` in one or more teams (1.11) | **Operator**, with their own and their team's work |
| Department risk-acceptance authority | org role with the `riskAuthority` flag, granted by an org owner or admin, never to themselves | **Operator**; approves risk acceptances (DSM B.2.6.4) |
| TBS executive | new `gc_viewer` | **Exec** (`/gc/*`, read-only); asset drill-down opens operator pages read-only. Can't change findings or accept risk. Sees restricted findings in full, audit-logged |
| TBS compliance reviewer | `gc_viewer` with `gc:review` | Reviews department false positives, acceptances, reachability overrides and compensating controls before they change compliance or exposure numbers (1.3) |
| Department CIO / DG | org role + exec flag | Department-scoped exec mode (`/o/:org/exec`, 5.2) |
| Tracker operator                     | `super_admin`                          | Admin (`/admin/*`) plus both views                                                                                   |
| Public                               | —                                      | Public landing with verified summaries                                                                               |

## B3. Experience and visual direction: guided, plain language, Chakra

**Principles:**

- **Guided, not a data lake.** Each screen answers "what should I do next?" first. No screen exists only to display data.
- **Three layers of detail.**
  1. **Summary:** plain-language status and the next step, for example "Turn on HSTS for 12 websites".
  2. **Explanation:** why it matters, how to fix it, and what Tracker saw, in words.
  3. **Technical:** the raw record, such as headers, cipher lists, DNS records, the certificate chain, and the tag ID and clause.

  Layer 3 is always one click away and never the default.
- **Plain language first.** Labels describe the outcome ("Email spoofing protection") with the standard name after it ("DMARC"). Tag IDs and clause numbers appear in layer 3, or inline for users who turn on technical labels.
- **Fewer, leaner tables.** Use tables only where people work through a list: Assets, Exposures and admin lists. Default columns are limited to what helps people decide and act. Other fields live in the drawer or as optional columns.
- **Charts only to answer a question.** A chart appears only where it answers a question people ask ("Are we improving?", "Which departments need help?"). It always comes with a sentence that states the answer, and a table alternative.
- **Grouped actions.** Next steps group findings by fix: one guidance tag across many domains becomes one action with a count (1.8).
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
- **Density.** `comfortable` by default everywhere. `compact` (32px table rows) is an opt-in for heavy users.
- **Technical labels.** A per-user preference (`showTechnical`) shows tag IDs, clauses and raw values inline. It is off by default.
- **Migration.** A codemod in `scripts/` maps `bg="white"` → `bg.surface`, `color="black"` → `fg.default`, `gray.50/100` → `bg.subtle`, and so on. A lint rule then bans raw colour literals outside `theme/`.

**Shared components (`components/ui/`):**

| Group    | Components                                                                                                                                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell    | `AppShell`, `SideNav`, `TopBar`, `ScopeSwitcher`, `CommandPalette` (Ctrl+K / ⌘K), `PageHeader`, `Breadcrumbs`, `SectionLayout` (tabs or scroll, section index, lazy sections), `ViewModeToggle`                                                                                                                                    |
| Data     | `DataTable` on `@tanstack/react-table` v8 (sorting, column visibility, row selection, sticky header, relay-cursor server pagination), `FilterBar` (chip-style, URL-synced; replaces `DomainListFilters`/`FilterList`), `SavedViews`, `DetailDrawer` |
| Metrics  | `KpiTile` (value, delta, sparkline, target), `TrendChart` (responsive visx with a table alternative), `RankingBar`, `Heatmap`, `SeverityBadge`, `StatusPill`, `RiskScore`                                                                           |
| Guidance | `NextStepsList` (grouped actions with counts and owners), `LayeredDetail` (summary, explanation, technical), `PlainLabel` (plain name with the standard name), `TechnicalToggle` |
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
│ ▸ Components                                                             │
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

Every finding that breaks a GC requirement references a guidance tag whose ID comes from that requirement. The tag holds the reference content and the finding holds the instance (B1). The prefix names the Appendix G (or H) page, and the number orders tags by clause within the page. A takeover is `dns5` because it breaks DNS 2.2, whichever detector found it.

**Rules:**

- **Prefixes for new families:** `dns` (DNS), `web` (Web sites, beyond HTTPS and TLS), `email` (Email, beyond SPF, DKIM and DMARC), `sys` (System management), `ra` (Remote access), `prn` (Printer), `atr` (Appendix H at-risk IT).
- **Existing families stay.** Scan results, `negativeTags` and summaries already store `https` and `ssl` (Web 1.1–1.6) and `dmarc`, `spf` and `dkim` (Email 1.3). New TLS and certificate checks extend `ssl`.
- **Numbering.** Numbers follow clause order within the page and are never reused. A retired tag keeps its ID.
- **Tag entries.**
  - Entries live in `services/guidance/guidance.json`, the file `services/guidance/guidance.py` loads. The copies under `guidance/tags_*.json` are out of date and aren't used.
  - From 0.12, each entry records `requirement` (for example `DSD-G DNS 2.2`), `requirementLevel`, `countsFrom`, `defaultSeverity`, the control, the roadmap step it blocks (1.8), optional `replacedBy`, and EN/FR name, guidance and links.
- **Levels.**
  - `required` tags are negative and fail the policy verdict (3.4).
  - `recommended` tags are negative and show in compliance views, but don't fail the verdict. They cover Appendix G "should" clauses and recommendations that appear only in CCCS guidance.
  - `informational` tags are neutral and raise no finding.
- **Category.** A finding that references a `required` or `recommended` tag is `gc-compliance` (B1). Threat detail (takeover confidence, KEV, EPSS) still feeds the risk score (3.2).
- **Threat guidance entries.** Findings with no GC requirement behind them (a CVE with no matching rule, a leaked credential) are `threat-exposure`. They reference a threat guidance entry keyed by finding type (`threat-cve` and so on), not a requirement tag.
- **Rollout.** A new tag ships with a `countsFrom` date one monthly cycle out. Before that date it acts as `informational` and raises no findings. From that date it counts automatically. Once 1.7 is live, a banner announces it; before that, the release notes do.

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
| `dns9` | SRV record whose target no longer resolves | DSD-G DNS 2.5 | Required | 2.17 |
| `dns10` | Zone not DNSSEC-signed | DSD-G DNS 3.1.7 | Required | 2.6 |
| `dns11` | DNSSEC chain doesn't validate | DSD-G DNS 3.1.3, 3.1.7 | Required | 2.18 |
| `dns12` | DNSSEC key uses an unapproved algorithm or size | DSD-G DNS 3.1.7, 4.3 | Required | 2.18 |
| `dns13` | DS record uses a SHA-1 digest | DSD-G DNS 4.3 | Required | 2.18 |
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
| `email3` | Mail server doesn't offer encryption (no STARTTLS) | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email4` | Mail server offers TLS below 1.2, or ciphers outside ITSP.40.062 | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email5` | Mail server certificate is expired, untrusted or doesn't match the host | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email6` | No MTA-STS or DANE, so sending servers can't insist on encryption | CCCS ITSP.40.062, ITSP.40.065 | Recommended | 2.26 |
| `email7` | MTA-STS policy is in testing mode, unreachable, or doesn't list the MX hosts | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email8` | DANE record doesn't match the mail server's certificate | CCCS ITSP.40.062, ITSP.40.065 | Recommended | 2.26 |
| `sys1` | Management interface exposed to the Internet | DSD-G Sys 4.1.2 | Required | 2.10 |
| `sys2` | End-of-life software visible | DSD-G Sys 1.2 | Required | 2.8 (live with 3.1) |
| `atr1` | Deprecated GC technology in use | DSD-H, DSD-G AppHost 2.1 | Required | 0.15 |
| `ra1` | Remote-access portal TLS below ITSP.40.062 | DSD-G RA 1.1 | Required | 2.24 |
| `ra2` | Remote-access product version with a KEV-listed flaw or out of support | DSD-G RA 2.1, 3.3 | Required | 2.24 (live with 3.1) |
| `prn1` | Printer or multi-function device reachable from the Internet | DSD-G Print 4.1.8 | Required | 2.23 |

Appendix B lists every finding type: live tags, planned tags and threat exposures.

The mail transport tags `email3`–`email8` follow `email2` because the Email page has no clause for transport encryption. Their basis is CCCS guidance, so they are `recommended` unless TBS decides otherwise (see open items). TLS-RPT is recorded with a neutral tag (proposed `email9`) and raises no finding.

`ssl26` and `ssl27` are the next free `ssl` IDs after `ssl25`, the highest used in `web-processor` today; confirm against the guidance collection before assigning.

---

# Part C — Screens and the work that feeds them

## C1. Exec view (`/gc/*`): government-wide, read-only

**Design:**

- Comfortable density, large numbers, few colours.
- Every chart has a "view as table" option.
- Print and PDF styles for briefings.
- Few numbers. GC Overview shows the two headline compliance measures and at most four exposure measures. Each KPI and chart carries a one-line reading, for example "Up 4 points since last month".
- Data pages offer a tabbed view and a scroller view (0.8). The choice is a per-user preference. Exec pages already read as scrolling pages, so they get the section index only, in both modes.
- Every number drills down: GC → department → domain → derived asset.

| Screen                       | Content                                                                                                                                                                                                                                        | Available on existing data                                                                    | Full version needs                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **GC Overview** | Two headline KPIs against targets: % of domains fully web-compliant and % fully email-compliant. Compliance roadmap mix (how many domains sit at each web step and DMARC phase). Threat exposure shown separately: open criticals, KEV, MTTR, SLA %, untrusted-CA certificate count (2.25), certificates expiring in 30 days (2.4). Coverage KPI (1.5). Domains monitored, split public and internal; new domains (30 days). Compliance trend. Top 10 departments by gap to full compliance, and by open criticals. Active advisories with affected-department counts | Web and email compliance and trends from the existing `web` and `mail` summaries (`LANDING_PAGE_SUMMARIES`, `GET_HISTORICAL_CHART_SUMMARIES`); DMARC phase mix — 1.6 | Web roadmap mix — 1.8; public/internal — 1.2; exposure, MTTR, SLA — 5.1; KEV — 3.1; untrusted CAs — 2.25; certificate expiry — 2.4; coverage — 1.5; advisories — 3.3; new domains — 2.5 |
| **Department scorecards** | Sortable ranking. Default columns: department, % fully web-compliant, % fully email-compliant, open critical exposures, trend. Optional column groups: roadmap step mix, per-control pass rates, exposure score, MTTR, SLA %, finding counts by type (5.1). The department × control heatmap is an optional view (compliance in 1.6, exposure added in 5.2). Filter by PSD/PGS scope, reachability and tag | Compliance columns via the server-side aggregate — 1.5 | Roadmap mix — 1.8; reachability filter — 1.2; tag filter — 1.10; exposure score — 3.2; exposure / MTTR / SLA columns and finding counts — 5.1, 5.2 |
| **Department detail** | Same KPIs for one department, its roadmap mix and trends, its 10 domains furthest from full compliance and its 10 worst by risk, and a link to its operator view (read-only) | `ORG_DETAILS_PAGE`, `GET_HISTORICAL_ORG_SUMMARIES` — 1.6 | Roadmap 1.8; worst domains by risk — 3.2 |
| **Policy compliance**        | DSD Appendix G common configurations (web sites, email, DNS, system management) and the CCCS guidance they cite: % compliant per requirement, gap to target, most common failing guidance tags. CCCS-only recommendations are shown separately | `ORG_NEGATIVE_FINDINGS`, `chartSummaries` — 1.6                                               | Real policy verdict — 3.4                                     |
| **Threat & advisory impact** | Per CCCS advisory, KEV entry, major CVE or component search (product and version range), led by the GC-wide web component rollup (share of web domains running each product, with a drill-down by department, 1.9): affected departments and domains, remediation progress over time (CSEMP government-wide impact assessment) | — | 1.9, 3.1, 3.3 |
| **Reports**                  | Briefing packs and Risk and Compliance Process evidence (PDF/CSV), scheduled monthly snapshot                                                                                                                                                  | Existing super-admin CSVs                                                                     | 5.3, 5.4                                                      |
| **Department exec mode** (`/o/:org/exec`) | The exec screens scoped to one department, for department CIOs and DGs, with the department's percentile against peers | — | 5.2 |

## C2. Operator view (`/o/:orgSlug/*`): department security operators

**Design:**

- Next steps first. The Overview and each asset lead with a short list of plain-language actions; tables are for working through lists.
- Data pages offer a tabbed view and a scroller view (0.8). The choice is a per-user preference.
- Keyboard triage for power users: `j`/`k` to move between rows, `x` to select, `a` to assign, `e` to open, `/` to filter.
- The detail drawer opens beside the table so operators keep their place.
- Dark mode is first-class.
- Admin-only actions are gated with `can('org:admin')`.

| Screen                   | Content                                                                                                                                                                                                                                                                                                                                | Available on existing data                                                                            | Full version needs                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Overview** | **Next steps:** the few actions that would most improve this department's compliance and exposure, grouped by fix ("Turn on HSTS on 12 websites", "Remove 3 dangling DNS records"), each showing who owns it. Then my work and my team's work, items due soon, full web and email compliance as one sentence each, and what's new since the last visit. Scan health, recent changes and watched domains are links, not panels | Compliance tiles from the existing `web` and `mail` summaries and DMARC phases — 1.4 | Roadmap next steps — 1.8; queue and new since last visit — 1.1; SLA — 4.2; changes — 2.5; scan health — 0.9 |
| **Exposures** | Work list of findings. Default columns: finding (plain-language title), asset, severity, status, owner (team or person), due. Optional columns: risk score, category, source, KEV/EPSS, first and last seen, tag ID. Saved views. Bulk assign / status / request acceptance / ticket / rescan. The drawer has three layers (B3): what's wrong and what to do; why it matters and the evidence in words; then technical detail (observed value, tag and clause, timeline, comments, tickets, H1 report, validation evidence) | Interim: `AdditionalFindingsList` on the domain page (#7815) | Lifecycle and guidance 1.1 · rescan 0.5 · partner source 2.11 · risk 3.2 · KEV/EPSS 3.1 · validation 4.1 · workflow 4.2 · acceptance 4.3 · tickets 4.4 · H1 4.5 · guidance content 4.6 · built-in views 0.8, user-saved views 5.4 |
| **Assets** | Domain list. Default columns: domain, web and email compliance step, open findings, owner (team or person), public or internal. Optional columns: risk, asset state, tags, criticality, last scan. Bulk edit. Derived-asset sub-views (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories) and a Candidates sub-view, each lean in the same way | Domains via `PAGINATED_ORG_DOMAINS`, `UPDATE_DOMAINS_BY_FILTERS` — 1.4 | Criticality/owner/reachability 1.2 · roadmap step 1.8 · risk 3.2 · services 2.8 · repositories 2.12 · tags 1.10 · components 1.9 · candidates 2.1/2.2 · IP 2.3 · certs 2.4, 2.25 · lookalikes 2.7 · cloud 2.10 |
| **Components / patch list** (top-level screen; also an Assets sub-view) | Leads with the web component rollup: a horizontal bar chart of the share of this department's web domains running each product (for example PHP 32%, .NET 14%, nginx 3%), with a one-line reading, a category filter (platform, web server, content management), a "not identified" bar and a table alternative. Each bar opens that product's patch list. Then search by product and version range ("nginx < 1.25.4", "PHP 8.1.x"); matching domains with owner, criticality, public/internal and last seen; CSV export; linked from each advisory | PHP detection results (`phpResult`, `php-*` tags) — 1.9 | Fingerprint library 1.9 · advisory match 3.3 · CVE match 2.8 |
| **Asset detail** | Header: plain-language status, owner (team or person), rescan, watch. Tabs: Overview (summary and next steps for this domain) · Exposures · Compliance roadmap, then a **Technical details** group: Web/TLS · Email/DNS · Components · Certificates · Network · Registration (WHOIS) · DMARC · History · Graph | Web/TLS, Email/DNS and DMARC tabs re-host existing `guidance/*` components — 1.4 | Roadmap 1.8 · Exposures 1.1 · Components 1.9 · Registration 0.4 · Certificates 2.4, 2.25 · Network 2.3/2.8 · History 2.5 · DNS extras 2.6 · Graph 5.5 |
| **Compliance** | Headline: % of domains fully web-compliant and fully email-compliant. Compliance roadmap: domains at each web step (1.8) and each DMARC phase, and for each domain its next step with the guidance tags that block it. Control-by-control breakdown, with plain names first and tag IDs in the technical layer (HTTPS, HSTS, TLS protocols, ciphers, curves, certificates and keys, security headers, security.txt, deprecated technology, SPF, DKIM, DMARC, DNSSEC, DNS hygiene, mail transport encryption), each labelled with its tag IDs (B7); recommended practices shown separately: pass/fail counts, failing domains, guidance, trend | `HistoricalSummariesGraph`, `AggregatedGuidanceSummary`, `DmarcPhaseStepper` — 1.4 (`TieredSummaries` retired) | Web roadmap 1.8 · new controls 0.12–0.15, 2.6, 2.18, 2.26 · policy verdict 3.4 |
| **Email / DMARC**        | Domain summary table and per-domain report                                                                                                                                                                                                                                                                                             | `DmarcByDomainPage.js`, `DmarcReportPage.js` (split into hook + presentational parts) — 1.4           | —                                                                                                                               |
| **Changes**              | Feed of new assets, ports, certificate and technology changes, regressions, new CVEs; filterable and subscribable                                                                                                                                                                                                                      | —                                                                                                     | 2.5                                                                                                                             |
| **Validation**           | Rescan requests with live status; validation evidence attached from departmental, SSC and CCCS testing (a reference only for Protected B reports); results history                                                                                                                                                                                                                | Revived `ScanDomain.js`, `subscriptions.js` — 0.5                                                     | 4.1                                                                                                                             |
| **Reports**              | Org CSV/PDF, Risk and Compliance Process evidence, scheduled reports                                                                                                                                                                                                                                                                   | `GET_ORGANIZATION_DOMAINS_STATUSES_CSV` — 1.4                                                         | 5.3, 5.4                                                                                                                        |
| **Org settings** (admin) | Users and risk-acceptance authorities, teams, tags, primary email domain, SLA policy, CVD/HackerOne, integrations, audit log | `AdminPanel.js` tabs moved here — 1.4 | Teams 1.11 · tags 1.10 · primary email domain 2.21 · SLA policy 4.2 · risk authority 4.3 · integrations 4.4 · H1 4.5 |
| **IP detail** | An IP with its ASN, provider, country and the domains on it | — | 2.3 |
| **Advisories** | The org's view of each CCCS advisory, with its affected domains and patch list | — | 3.3 |

## C3. Admin (`/admin/*`): super admins and TBS reviewers

| Screen | Content | Work item |
| --- | --- | --- |
| **Platform health** | Scanner runs, failures and queue depth | 0.9 |
| **False positives by detector** | Counts for detector-owner review | 1.1 |
| **TBS review queue** | Department false positives, acceptances, reachability overrides and compensating controls awaiting TBS review | 1.3, 4.3 |
| **Flags and banners** | Feature flags and data-driven banners | 1.7 |
| **Tags** | Categories, rules and merge tool | 1.10 |
| **Source agreements** | Partner source status and last ingest | 2.11 |
| **Untrusted CAs** | List, rules, version history and affected-domain preview | 2.25 |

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

- **Stable IDs.** Removed items leave gaps (0.3, 2.13, 2.14, 2.19), so references in other deliverables stay valid.
- **Asterisk.** An asterisk (*) marks an item that needs a privacy, legal or partner sign-off before go-live.
- **Exec counts.** Every per-department count named under "FE Exec" comes from the 5.1 rollup and shows on Department scorecards.
- **Saved views.** Saved views named in items before Phase 5 are built-in presets that ship with 0.8. 5.4 adds user-saved and shared views.

## Work item index

| ID   | Work item                                                                  | Basis                                 | Data | Pipeline | API | Exec | Operator |
| ---- | -------------------------------------------------------------------------- | ------------------------------------- | :--: | :------: | :-: | :--: | :------: |
| 0.1 | Frontend bug fixes | — |  |  |  |  | ✓ |
| 0.2  | Resolve the `additionalFindings` collision                                 | —                                     |  ✓   |    ✓     |     |      |          |
| 0.4  | WHOIS / RDAP                                                               | DSD-G DNS 1.1–1.4                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.5  | DNS/email on-demand rescan with live status                                | PSD 4.3.1                             |      |    ✓     |  ✓  |      |    ✓     |
| 0.6  | Re-enable domain cleanup                                                   | —                                     |      |    ✓     |     |      |          |
| 0.7  | Retire log4shell / spring4shell                                            | —                                     |      |    ✓     |     |      |          |
| 0.8 | UI foundations | — | ✓ |  | ✓ | ✓ | ✓ |
| 0.9  | Scanner platform health                                                    | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.10 | Remove deprecated organization `sector` and `zone` | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| 0.11 | Retire the EASM integration                                                | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.12 | Security response headers (CSP, X-Frame-Options)                          | DSD-G Web 2.4                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 0.13 | security.txt scoring                                                       | DSD-G Web 4.5                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 0.14 | Certificate key strength and full-chain signature hashes                   | DSD-G Web 1.4.2, PKI 4.1              |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.15 | Deprecated GC technology detection                                         | DSD-H, DSD-G AppHost 2.1              |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 0.16 | Staging as the dev deployment | — |  | ✓ |  |  |  |
| 1.1 | Domain-centred asset model, finding categories, lifecycle and auto-resolve | ECSS 2.3.1 | ✓ | ✓ | ✓ |  | ✓ |
| 1.2 | Criticality, owner, scoping and public/internal reachability | PSD 4.3.1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 1.3 | `gc_viewer` role | PSD 4.3.1–4.3.2 | ✓ |  | ✓ | ✓ | ✓ |
| 1.4  | Operator view on existing data                                             | PSD 4.3.1                             |      |          |  ✓  |      |    ✓     |
| 1.5 | Server-side GC / department compliance aggregates | PSD 4.3.1 | ✓ | ✓ | ✓ | ✓ |  |
| 1.6  | Exec view on existing data                                                 | PSD 4.3.1–4.3.2                       |      |          |     |  ✓   |          |
| 1.7  | Feature flags and data-driven banners                                      | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 1.8  | Compliance roadmap replaces tiered summaries                               | DSD-G Web / Email, PSD 4.3.1          |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.9  | Web component inventory and patch lists                                    | ECSS 2.3.1, CSEMP                     |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.10 | Tags: shared, categorised, applied by system or operator | PSD 4.3.1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 1.11 | Teams | — | ✓ | ✓ | ✓ |  | ✓ |
| 1.12 | Move from ArangoDB to PostgreSQL | — | ✓ | ✓ | ✓ |  |  |
| 2.1 | Weekly per-org subdomain enumeration, candidate review and registry reconciliation | ECSS 2.3.1, DSD-G DNS 1.1 | ✓ | ✓ | ✓ |  | ✓ |
| 2.2 | Certificate transparency, passive DNS and reverse WHOIS, with attribution confidence | ECSS 2.3.1 | ✓ | ✓ | ✓ |  | ✓ |
| 2.3 | IP, ASN and geolocation assets | ECSS 2.3.1 | ✓ | ✓ | ✓ |  | ✓ |
| 2.4 | Certificate inventory | DSD-G Web 1.3, ITSP.40.111 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2.5  | Scan history, diffs and "what changed"                                     | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.6 | DNS extras | DSD-G DNS 3.1, CCCS guidance | ✓ | ✓ | ✓ |  | ✓ |
| 2.7  | Lookalike / typosquat detection and CCCS referral                          | DSD-G DNS 1.3                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.8  | Ports and services → CVE                                                   | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.9 | Leaked credentials and secrets feed* | ECSS 2.3.1, Privacy Act | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2.10 | Passive cloud-endpoint and management-interface detection                  | DSD-G Sys 4.1.2, DSD-G DNS 2.2        |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.11 | Partner aggregated pipelines (CCCS ObservationDeck, SSC ASM)* | ECSS 2.3.1 | ✓ | ✓ | ✓ |  | ✓ |
| 2.12 | Public repository inventory* | ECSS 2.3.1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2.15 | Dangling A/AAAA and PTR records                                            | DSD-G DNS 2.2                         |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.16 | 24-hour purge flag on dangling records | DSD-G DNS 2.3 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2.17 | Stale SRV records                                                          | DSD-G DNS 2.5                         |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.18 | DNSSEC algorithms and chain validation                                     | DSD-G DNS 3.1.3, 3.1.7, 4.3           |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.20 | Unused domain registrations                                                | DSD-G DNS 1.4                         |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.21 | Bilingual alias email domains                                              | DSD-G Email 2.3–2.5                   |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.22 | High-availability service protection | DSD-G Web 3.1.2–3.1.3 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2.23 | Internet-exposed printers and multi-function devices                       | DSD-G Print 4.1.8                     |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.24 | Remote-access portal inventory and patch status                            | DSD-G RA 1.1, 2.1, 3.3                |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.25 | Untrusted-CA certificate detection                                         | DSD-G Web 1.3; to confirm             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.26 | Mail transport encryption (STARTTLS, MTA-STS, TLS-RPT, DANE) | CCCS ITSP.40.062, ITSP.40.065 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 3.1 | Enrichment service: NVD, KEV, EPSS | VMG | ✓ | ✓ | ✓ | ✓ | ✓ |
| 3.2  | Risk score and ranked queue                                                | VMG                                   |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.3 | CCCS advisories as data | CSEMP, PSD 4.4.17 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 3.4  | Real policy compliance verdict                                             | DSD-G, PSD 4.3.1                      |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 3.5  | ITSP.40.062 sync                                                           | DSD-G Web 1.4                         |      |    ✓     |     |      |    ✓     |
| 4.1  | Validation evidence from departmental, SSC and CCCS testing                | DSM B.2.3.7                           |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.2 | Triage workflow: assignment, comments, SLAs, alerts | VMG, DSD 4.3.27 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 4.3  | Risk acceptance and exceptions                                             | DSM B.2.6.4, PGS 4.1.2, VMG           |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 4.4  | API tokens, webhooks, ITSM / SIEM connectors                               | PGS 4.1.9                             |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.5 | HackerOne reports and two-way status sync* | VMG (CVD), DSD-G Web 4.5 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 4.6  | CTEM remediation guidance content                                          | PSD 4.3.1 ("providing guidance")      |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 4.7  | SSO / federated login                                                      | To confirm                            |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 5.1  | Exposure, MTTR and SLA rollups                                             | PSD 4.3.1, VMG                        |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 5.2 | Ranking, heatmap, peer benchmarking | PSD 4.3.1 |  | ✓ | ✓ | ✓ | ✓ |
| 5.3  | Briefing packs and Risk and Compliance Process evidence                    | PSD 4.3.1–4.3.2                       |      |    ✓     |  ✓  |  ✓   |    ✓     |
| 5.4  | Saved views, query language, dashboards, scheduled reports                 | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 5.5  | Asset graph explorer and attack-path analysis                              | ECSS 2.3.1                            |      |    ✓     |  ✓  |  ✓   |    ✓     |

## Phase 0 — Stabilize and foundations

Phase 0 ships backend and pipeline work first. Its frontend bullets land in the new screens when 1.4 (operator) and 1.6 (exec) ship.

### 0.1 Frontend bug fixes

- **FE:**

  - Add `path="*"` to the 404 route (`frontend/src/app/App.js` ~L412).
  - Pass or remove the `loginRequired` prop in `OrganizationDetails`.
  - Stop wrapping asset-state enum values in `t` (`OrganizationDomains.js`).

### 0.2 Resolve the `additionalFindings` collision

- **Data:** the EASM import (upsert on `{domain}`) and `findings-processor` (upsert on a hash key) can overwrite each other. The EASM import is retired (0.11), so `findings-processor` becomes the only writer. Archive and delete the EASM-shaped documents, which have no `findingKey`. `additionalFindings` stays the store behind the interim `AdditionalFindingsList` view (#7815) until 1.1 moves it into `findings`.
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
  - `SavedViews` with built-in presets: the URL-encoded filter views named in later items (for example "Critical + KEV" and "DNS hygiene"). User-saved views come in 5.4.

- **API:** the current-user query returns roles per affiliated org and a `preferences { colorMode, viewMode, density, showTechnical }` field. The update-preferences mutation accepts them all.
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
- There is no replacement taxonomy and no grouping of departments.

### 0.11 Retire the EASM integration

- **Basis:** — (decision: EASM is removed).
- **Pipeline:**

  - Delete `azure-defender-easm/import-easm-additional-findings` (suspended in production), its CronJob and its suspend patch.
  - Delete `add-domain-to-easm`, `label-known-easm-assets` and `add-easm-assets-to-tracker`, the `scans.add_domain_to_easm` subject, the `createDomain` publish to it, their k8s manifests, and the EASM and Kusto credentials. There is no side-by-side run with 2.1.

- **Data:**

  - Archive `domains.ignoredCves` and `domains.cveDetected` to the audit log, then remove them. They apply only to EASM CVE data, so they aren't migrated into `findings.acceptance` (4.3). Update `services/progress-report`, which still reads `cveDetected`.
  - Domains that EASM added stay claimed. Their claims get `discovery.origin = tbs-discovered` and `discovery.source = easm` for history (2.1).

- **API:** remove `ignoreCve` / `unignoreCve`. Keep the `additional-findings` API module; it serves the interim findings view until 1.1.
- **FE:** delete `IgnoredCves.js` and any EASM labels. Keep `AdditionalFindingsList.js` until 1.1 replaces it.

### 0.12 Security response headers (CSP, X-Frame-Options)

- **Basis:** DSD-G Web 2.4: "Web applications implement Content-Security-Policy, HSTS and X-Frame-Options response headers". HSTS is already scored.
- **Tags:** `web1` (CSP missing), `web2` (X-Frame-Options missing and no CSP `frame-ancestors`) (B7).
- **Pipeline:** no new requests. `web-processor` reads the headers `endpoint_chain_scanner` already stores for the final HTTPS response. A CSP `frame-ancestors` directive satisfies the framing check. A CSP that allows `unsafe-inline` scripts, or has no `default-src`, gets a neutral (informational) tag and raises no finding.
- **Data:**

  - The new tags go in `services/guidance/guidance.json`, as a `tags_web.json` section, and in the web criteria.
  - Tag entries gain `requirement`, `requirementLevel`, `countsFrom`, `defaultSeverity`, the control and the roadmap step (B7). These fields are added for the new tags and filled in for the existing `https`, `ssl`, `dmarc`, `spf` and `dkim` tags. `web1` and `web2` count from their `countsFrom` date, not immediately.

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

- **Data:** the tag; `supportStatus {deprecatedOn, source}` on the web scan result, moving to component assets when 1.9 ships.
- **API:** deprecated-technology fields and a filter.
- **FE Operator:** a badge in the asset header, a "Deprecated technology" saved view, and the TBS list date in the drawer.
- **FE Exec:** deprecated-technology count per department, by technology.

### 0.16 Staging as the dev deployment

- **Basis:** —
- **Goal:** every change lands in staging first. Production moves forward only through a release: at each roadmap milestone, at interim points between milestones, or with a hotfix, always after staging checks pass.
- **Today:** Flux syncs both clusters from `master`. Image tags live in the shared bases, and image automation commits tag bumps there, so a merge deploys to staging and production together. Staging runs fewer services, and its daily dispatcher is suspended (`k8s/apps/overlays/staging/domain-dispatcher-suspend-patch.yaml`).
- **Pipeline (k8s and Flux):**

  - Staging follows `master`, unchanged: image automation keeps writing `master-*` tags into the shared bases.
  - Production follows the highest `vX.Y.Z` git tag through its own GitRepository (`tracker-release`, `ref.semver`). A tag freezes manifests, images, infrastructure and migrations at a commit staging has run. `vN.0.0` completes milestone MN, `vN.I.0` is an interim release and `vN.I.H` is a hotfix.
  - Hotfixes merge to `master` first, then are cherry-picked onto `release/vN.I`. Cloud Build pushes `release-*` images from release branches, and the hotfix tag pins them. A release from `master` is refused if it would drop a hotfix that production already has.
  - `scripts/release/release.sh` cuts releases, hotfixes and rollbacks, and `k8s/RELEASES.md` is the runbook. The maintenance-page workflow ships production toggles as hotfix releases.
  - Staging runs the full production service set, plus new services as they're built, with feature flags (1.7) on for testing.
  - Staging has its own database, seeded with synthetic orgs and users and a bounded set of real public domains (for example Tracker's own and TBS domains). Its dispatcher runs on that set only.
  - Staging never reaches real people or partners: GC Notify test keys, no HackerOne writes, and ITSM connectors pointed at sandboxes.
  - Database migrations run in staging first, and in production on promotion.

- **Promotion checks (proposed):** API and frontend end-to-end smoke tests pass, migrations succeed, and there is no new error-rate alarm for one business day.
- **FE:** the existing staging banner names the environment as "Development (staging)".

## Phase 1 — Foundations: model, roles, and both views on existing data

### 1.1 Domain-centred asset model, finding categories, lifecycle and auto-resolve

- **Basis:** ECSS 2.3.1.
- **Data:**

  - `domains` keeps its role and keys. Add the `domainAssets` collection, the `domainsToAssets` and `assetLinks` edge collections (B1), and a `findings` collection.
  - Decide between one `domainAssets` collection (recommended) and one collection per type (see B1) before Phase 2 starts.
  - `findings` follows the B1 schema. `findings.category` is `gc-compliance` or `threat-exposure`. Each finding references its guidance tag or threat entry (`guidanceTag`) and keeps its detector, evidence, domain and (when set) derived asset, so a false-positive event can carry them.
  - Backfill `gc-compliance` findings from each domain's current negative tags (latest DNS and web scan results), one per domain, guidance tag and endpoint, with `firstSeen` taken from scan history where it's available. Backfilled findings are marked `backfilled`, fire no Notify or webhook events, start their SLA on the migration date, and are left out of MTTR.
  - Migrate takeover findings from `additionalFindings` as `gc-compliance` findings referencing `dns5` (CNAME) or `dns6` (NS). Their confidence carries over unchanged, because `subdomain-takeover` already emits suspected, probable or confirmed. `ignoredCves` is archived in 0.11, not migrated. `domains.status` and `negativeTags` stay in place for the compliance screens.

- **Pipeline:**

  - `dns-processor` and `web-processor` publish each negative tag whose level is `required` or `recommended` as a `gc-compliance` finding event on `scans.findings.*` (for example `scans.findings.compliance`). The event carries the guidance tag ID, the endpoint and `evidence.observed`, the value the check saw (for example the DMARC record or the header). It never carries tag text.
  - `findings-processor` writes to `findings`.
  - Every scan run publishes the set of checks it ran. Findings missed by two consecutive runs that covered them move to `resolved` with `resolvedAt`, which gives fix verification. A recurrence reopens the same finding (B1). For a `gc-compliance` finding, that means its negative tag no longer appears.
  - Publishes `findings.events.*`.
  - When a user sets a finding to false positive, publishes a `findings.events.false_positive` event carrying detector, evidence and domain.

- **API:**

  - `Finding` type with `category`; `findings(filters, orderBy)` on Org, Domain and the root (super admin).
  - A `DomainAsset` interface and `Domain.assets(types)`.
  - `Finding.guidance` resolves the referenced tag or threat entry from the catalogue at read time, in the reader's language: name, guidance, next steps, links, requirement and level.
  - `updateFindingStatus` (`in_progress`, `false_positive`), audit-logged. On `gc-compliance` findings, only org admins can set false positive, and it changes the department's compliance numbers only after TBS review (1.3). Every false positive also reaches the detector-owner review.
  - `FindingFilter` input with `category`, reused by every screen.
  - A super-admin query that counts false positives by detector.

- **FE Operator:**

  - Exposures table on `findings`, with a category facet (GC compliance or threat exposure).
  - Status column and a lifecycle timeline in `DetailDrawer`.
  - Asset detail Exposures tab switches to the new query, replacing the interim `AdditionalFindingsList` (#7815). `additionalFindings` documents move into `findings`, and the `additional-findings` API module is then removed.
  - Overview "My queue" shell, and "new since last visit" from a per-user last-visit marker.
  - The drawer shows each finding's guidance from `Finding.guidance`.

- **FE Admin:** a super-admin "False positives by detector" view for detector review. Tracker does no automatic detector tuning; detector owners review the counts and decide.

### 1.2 Criticality, owner, scoping and public/internal reachability

- **Basis:** PSD 4.3.1.
- **Data:**

  - `criticality` (tier 1–4) and `owner` (user, team or contact; teams in 1.11) on claims, so each claiming org sets its own. Findings carry them in their per-org overlay (B1).
  - `businessService` and `dataClassification` on domains.
  - **Reachability** on each domain: `reachability {value, system {value: public | internal | unknown, reason, setAt}, override {value, reason, setBy, setAt, tbsReview}}`. `value` is the effective label: the override when one is approved, otherwise the system value.

    - The system value is set by `dns-processor` on each scan. `public`: the domain resolves in public DNS to at least one public IP. `internal`: every resolved IP is private (the `all_ips_private` check already in `dns-processor/service.py`). `unknown`: the name doesn't resolve publicly.
    - Operators can override it with a reason, for example a name that resolves publicly but is firewalled to GC networks. An override that takes a domain out of public KPIs counts only after TBS review (1.3). The system value keeps updating underneath, and a disagreement is flagged.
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
  - Define one shared scope policy. For each scope, owner type and reachability value, it states whether a domain is scanned, risk-scored, and counted in department and GC rollups. Rollups count only confirmed, in-scope domains (B1). Apply it in one shared place (the loaders and `services/summaries`). It lands before 1.5.
  - Add a department-declared compensating-control field per domain (WAF/CDN or other). 3.2 uses it as an override once TBS has reviewed it (1.3).
  - Default new discovered domains to `candidate`.
  - Migrate existing values:

    - `approved` → `confirmed` + `in-scope` + `self`.
    - `dependency` → `confirmed` + `in-scope` + `third-party`.
    - `monitor-only` → `confirmed` + `monitor-only` + `self`.
    - `candidate` → `candidate` + `in-scope` + `self`.
    - `requires-investigation` → `requires-investigation` + `in-scope` + `self`.

  - Sequence this with 1.1, because the scope policy decides which findings count.

### 1.3 `gc_viewer` role

- **Basis:** PSD 4.3.1–4.3.2 (TBS monitoring and advice to deputy heads). The role is read-only because remediation and risk decisions stay with departments.
- **Data:** a role on a "TBS" affiliation, or a user-level flag; must not be mistaken for org membership.
- **API:**

  - Add the role to `enums/roles.js`.
  - `access-control.js`: `gc:read` grants read on every verified org, domain, finding and summary, with no mutations. That includes restricted findings (Classification), every view of which is audit-logged.
  - A `gc:review` permission, granted by super admins, for TBS compliance reviewers. Reviewers approve or reject department false positives, reachability overrides and compensating controls (and acceptances, from 4.3) before those change compliance or exposure numbers. Until a change is reviewed, it shows as "pending TBS review" and the finding still counts.
  - Domain permission loaders honour it. Granting it requires super admin and is audit-logged.

- **FE:** `can('gc:read')` shows the EXEC nav section and the GC scope option. Asset pages open read-only (actions hidden).
- **FE Admin:** the TBS review queue (C3), for `gc:review` holders.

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
  - Agents of Parliament are included and labelled, because PSD 4.3.1 monitoring doesn't apply to them (PSD 6.4.3).

- **FE Exec:** the coverage columns on Department scorecards, and a coverage KPI on GC Overview.

### 1.6 Exec view on existing data

- **FE Exec:**

  - GC Overview with full web and email compliance KPIs and trends.
  - Department scorecards with ranking and the compliance heatmap (from 1.5). 5.2 adds exposure to the heatmap.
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

  A domain at Maintain is fully email-compliant. Maintain replaces the existing `mail` measure as the email KPI.

- **Web roadmap (new, proposed):** the same idea for web, built from the checks the tiers group today:

| Step    | Reached when                                                                  | Today's check (tier)          |
| ------- | ----------------------------------------------------------------------------- | ----------------------------- |
| Assess  | No HTTPS endpoint, or HTTPS fails                                             | `https` fails                 |
| Deploy  | HTTPS is available with a valid certificate                                   | `https` (Tier 1)              |
| Enforce | Deploy, plus HTTP redirects to HTTPS and HSTS is set                          | `web_connections` (Tier 2)    |
| Harden  | Enforce, plus TLS 1.2+ only and approved ciphers, curves and certificate (ITSP.40.062). The domain is fully web-compliant | `ssl` (Tier 2); `web` (Tier 3) |

  A domain's step is the last one whose conditions it meets in order. Its next-steps list names every failing check, not only the next one.

- **Grouped next steps:** at org and team level, next steps group open findings by guidance tag, so one fix across many domains is one action with a count, the domains and an owner. The list is ordered by how much each action moves the department toward full compliance, then by risk. The API computes them at read time from findings, overlays, claims and guidance tags; a materialized view is the fallback if load tests show the query is slow (see open items on ordering).

- **Next steps per domain:** the first unmet step on each roadmap and the guidance tags that block it, taken from the domain's open `gc-compliance` findings (1.1). Each finding's guidance text and canada.ca or CCCS link come from its tag (B1). At org level: domains at each step, and the most common blocking tags.
- **Data:** `domains.webPhase` beside the existing `domains.phase` (DMARC). Phase mixes on the rollups.
- **Pipeline:** the findings lifecycle job (1.1) computes `webPhase` and the DMARC `phase` from the domain's open `gc-compliance` findings, so a TBS-reviewed false positive or acceptance no longer blocks a step. The processors' existing phase logic supplies the step conditions. `services/summaries` adds the web and email phase mix to `organizationSummaries` and `chartSummaries`. The `CHARTS` keys stay as the per-control breakdown; the tier grouping goes.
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
  - Passive service banners (2.8) write the same edges with their own `source`.
  - The `powered-by-php` and `php-*` domain labels become system tags derived from the inventory (1.10).

- **Rollup:** `services/summaries` writes a daily count of in-scope web domains running each product, per org and GC-wide. Each product carries a category: platform (PHP, .NET, Java), web server (nginx, Apache, IIS) or content management (WordPress, Drupal). The rollup also counts domains with no identified component. Shares use in-scope web domains as the denominator, so they can add up to more than 100% when a site runs several products.
- **Data:** `domainAssets(type=component)` and `domainsToAssets(relation=runs_component)`. Components are inventory, not findings. A finding is raised only when a component matches a known vulnerability (2.8, 3.1, 3.3).
- **API:**

  - `components(filter: {product, vendor, versionRange})` with the matching domains; `Domain.components`.
  - `patchList(product + versionRange, or advisoryId, scope)` returns the matching domains with org, owner, criticality, reachability and last seen, scoped by permission. CSV export; GC-wide lists are audit-logged.
  - `componentRollup(scope, orgId, category, top)` returns, per product, the domain count, the share of in-scope web domains and the number of versions seen, plus the "not identified" count.

- **FE Operator:** the Components screen leads with the rollup chart. It shows horizontal bars for the share of the department's web domains running each product, a one-line reading ("PHP runs on about a third of your websites"), a category filter and a table alternative. Each bar opens the patch list for that product, with its versions. Below come the inventory with counts by product and version, the patch-list search with CSV export, and a Components tab on asset detail.
- **FE Exec:** the GC-wide rollup chart, with a drill-down from each product to the departments running it, and a GC-wide patch-list search showing affected departments and domain counts. Until the exec view ships (1.6), super admins see the GC-wide rollup on the Components screen.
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

  - `tags(category)` for every signed-in user; `createTag` for org admins (non-system categories; who can create tags is still open, see open items); `updateTag` and `mergeTags` for super admins; `tagRules` CRUD for super admins.
  - Tag filters (`tags`, `tagCategory`, match any or all) on every list, report and rollup query.
  - `services/summaries` keeps per-org counts by tag for categories marked reportable, so charts and exec views group by tag without aggregating in the browser.

- **FE (both views):** tag facets grouped by category in `FilterBar`; chips that show whether a tag came from the system or an operator; bulk tagging; chart and report builders can split or filter by tag category (5.4).
- **FE Admin:** category and rule editor; merge tool.

### 1.11 Teams

- **Basis:** —
- **Goal:** larger orgs split work by team; smaller orgs assign to people. Teams are optional and there is no size threshold. An org with no teams works exactly as before and never sees team controls.
- **Data:**

  - A `teams` collection: org, name, description, optional contact email, `createdBy`.
  - Team membership on affiliations (`teamIds[]`). A user can belong to several teams in the same org. Teams never span orgs.
  - Claims: `owner {user, team, contact}` names the domain's owning team (1.2). Derived assets inherit it.
  - Findings: the per-org overlay's `assignee` is `{user, team}` (B1). A new finding takes its domain's owning team by default, and can be reassigned to another team, a person, or a person within a team.

- **Pipeline:**

  - The findings lifecycle job (1.1) sets the default team from the claim's owner.
  - Assigning to a team notifies its members, or the team's contact email if one is set.
  - SLA alerts (4.2) go to the assigned person, otherwise to the team.

- **API:** `teams`, `createTeam`, `updateTeam`, `deleteTeam` and `setTeamMembers` (org admins); `assignFindings` and the bulk domain update take a user or a team; `team` filters on findings and domains; `myQueue` includes findings assigned to the user's teams.
- **FE Operator:**

  - Org settings → Teams.
  - The Owner column on Assets and Exposures shows a team or a person, with a team filter.
  - Overview shows "My work" and "My team's work".

- **Rollups:** per-team open counts and SLA % appear in the org's own views (5.1). Exec views stay per org.

### 1.12 Move from ArangoDB to PostgreSQL

- **Basis:** —
- **Why now:**

  - The data is already relational: orgs, claims, domains, findings with per-org overlays, and derived assets with edges.
  - 1.1 rebuilds most of the model anyway, so it is cheaper to build it once in the target database than to build it in ArangoDB and move it later.
  - Tracker runs ArangoDB 3.12.3. From 3.12, the Community Edition binaries are under the ArangoDB Community License, which caps a deployment at 100 GB of data and rules out hosted use. Check today's database size against that cap.
  - AQL skills are rare; SQL skills are common across the API (Node), the services (Python) and the scanners (Go).

- **Requirements (from this plan):**

  - Relational integrity across orgs, claims, domains, findings and overlays, with transactions.
  - JSON documents for raw scan results and evidence.
  - Shallow graph traversals (domain → IP → service; chokepoints in 5.5).
  - Text search, replacing the `domainSearch`, `organizationSearch`, `userSearch` and `auditLogSearch` views.
  - Daily rollups and history kept for 7 years.
  - Multi-org access rules.
  - Drivers for Node, Python and Go.
  - Hosting in Canada.
  - Open source first, and cloud mobility (the Directive on Service and Digital, as the README cites).

- **Approach:**

  - Model B1 and `DATA_MODEL.md` as tables:
    - JSONB for scan payloads and evidence;
    - partitioned tables for scan results, rollups and change events;
    - recursive queries for graph traversals;
    - full-text search and `pg_trgm` for search;
    - row-level security keyed on org as defence in depth (the API still enforces every permission).
  - Build the new 1.1 tables in PostgreSQL from the start.
  - Move each existing ArangoDB collection with a one-off ETL. Verify with row counts and spot checks, in staging first (0.16).
  - Replace data access in every component:
    - the API's AQL loaders (`arangojs`, about 36 files) with SQL through one query library (proposed: Kysely on `pg`). The Node services and jobs (`domain-dispatcher`, `dmarc-report` and the others) use the same library;
    - the Python services (`python-arango`) with `psycopg`;
    - the Go `findings-processor` with `pgx`;
    - the `database-migration` service with plain-SQL migrations (proposed: dbmate), run as a Job.
  - Cut over one service at a time behind a flag. Keep ArangoDB read-only until the last service moves, then remove the `kube-arangodb` operator and backups.

- **Hosting:** a managed PostgreSQL service in a Canadian region (Cloud SQL or AlloyDB on GCP, Azure Database for PostgreSQL), or the CloudNativePG operator on Tracker's own clusters, which keeps today's run-anywhere model. See open items.
- **Sequencing:** choose the hosting before 1.1 starts. 1.1 then creates its tables in PostgreSQL.
- **Naming:** each document collection in this plan becomes a table, and each edge collection becomes a join table (for example `claims`, `domains_to_assets`). Names stay as written in the plan until `DATA_MODEL.md` sets the table names.
- **Verification:** data-parity checks per collection; load tests on the findings queue and rollups at 7-year volume.

## Phase 2 — Discovery: Tracker's own passive collection first

Tracker's discovery doesn't depend on partner data. An aggregated pipeline from CCCS ObservationDeck or SSC attack surface management (2.11) may add to it later. Every item in this phase works on passive sources: public data, DNS, CT logs, commercial passive datasets, and the HTTPS requests Tracker already makes to public web endpoints. 2.11 scopes that pipeline. 2.26 adds a standard SMTP connection to each published mail server that stops after the TLS handshake. Every derived asset is stored in `domainAssets` and linked to the domain it came from (B1).

### 2.1 Weekly per-org subdomain enumeration, candidate review and registry reconciliation

- **Basis:** ECSS 2.3.1; DSD-G DNS 1.1 (register all GC domains and subdomains in the Central Domain Registry Service).
- **Tag:** `dns1` for names not in the Central Domain Registry Service (B7).
- **Pipeline:**

  - Discovery runs per organization, not per domain. A weekly CronJob publishes one `scans.discovery` message per verified org, carrying all its apexes. Proposed time: Sunday 02:00 America/Toronto, clear of the 20:00 daily scan. Today each message carries one domain (`{domain, orgId}`).
  - `domain-discovery` runs Findomain for each apex in the org and checks liveness. It deduplicates results across the org's apexes and against names any org already claims, then claims new names as `candidate` (today it claims them as `approved`).
  - Each per-org run is recorded in `scanRuns` (0.9): start, apexes, names found and new candidates.
  - A reconciliation job compares Tracker's inventory with the Central Domain Registry Service, once access is agreed (see open items), and flags names missing from either side.

- **Data:** `discovery {source, firstSeen, evidence, origin, runId}` on the claim, where `origin` is department-declared, tbs-discovered or partner; `registry {listed, checkedAt}`. This only adds the flag; it adds no new central enumeration job.
- **API:** `candidates` connection; `reviewCandidates(ids, decision: approve|reject|dependency)` (approve → `confirmed` + `in-scope` + `self`; reject → `rejected`; dependency → `confirmed` + `in-scope` + `third-party`); `requestDiscovery(orgId)` becomes org-scoped and is opened to org admins, limited to one on-demand run per org per week on top of the schedule; a "not in registry" filter.
- **FE Operator:** Assets → Candidates sub-view with bulk approve/reject; an org-level "Run discovery now" button (reviving `SubdomainDiscoveryButton.js`) with the last and next run dates; a badge count in the nav; a "Not in registry" saved view; and an "origin" filter.

### 2.2 Certificate transparency, passive DNS and reverse WHOIS, with attribution confidence

- **Basis:** ECSS 2.3.1.
- **Pipeline:**

  - A new `ct-monitor` service tails CT logs (or a CT search API) for `*.gc.ca`, `*.canada.ca` and the registered department apexes.
  - It also queries a passive DNS dataset and reverse WHOIS (registrant organization and contact) for each department apex. The source for each is still open (see open items).
  - It publishes candidates, scored by an attribution score from apex match, certificate org, registrant, shared IP/ASN and DNS linkage.

- **Data:** `discovery.confidence` and `discovery.reasons[]`.
- **API:** expose the confidence and reasons; filter candidates by confidence.
- **FE Operator:** confidence column and a "Why we think this is yours" panel in the candidate drawer.

### 2.3 IP, ASN and geolocation assets

- **Pipeline:**

  - `dns-processor` upserts `ip` assets and domain→ip edges from `resolve_ips`.
  - A new enrichment step adds ASN, provider and country, using a local MaxMind / IP-to-ASN database rather than a per-lookup external API.
  - IPs in GC-attributed ranges (by ASN or registry record) that no claimed domain resolves to are offered as candidates to the org that holds the range, and reviewed like candidate domains (2.1). Approved IPs get an `orgClaimsAsset` edge (B1).

- **Data:** `domainAssets(type=ip)` and `domainsToAssets(relation=resolves_to)` edges.
- **API:** `IpAsset` on the `DomainAsset` interface; `Domain.assets(types)` and `IpAsset.domains`; an asset-type filter.
- **FE Operator:** asset-type facet on Assets; Network tab (IPs, ASN, provider, geolocation); an IP detail page listing the domains on it.

### 2.4 Certificate inventory

- **Basis:** DSD-G Web 1.3 (certificates follow the GC recommendations for TLS server certificates) and ITSP.40.111 algorithms.
- **Pipeline:** `web-processor` upserts `domainAssets(type=certificate)` (fingerprint key) and `presents_certificate` edges, and emits findings for expiring, weak or distrusted certificates. This generalizes `hasEntrustCertificate`. The untrusted-CA check lives in 2.25.
- **Findings:**

  - A certificate expiring within 30 days raises a `certificate-expiring` finding (`threat-exposure`, threat entry `threat-certificate-expiring`, default severity low, or medium within 7 days). It resolves when a renewed certificate is served.
  - Once a certificate has expired, the existing `ssl10` tag raises a `gc-compliance` finding instead (DSD-G Web 1.3).
  - Weak keys and signatures are `ssl26` and `ssl27` (0.14). Distrusted CAs are `untrusted-certificate` (2.25).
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
| CAA, BIMI | No GC requirement | Informational: neutral tags, no findings |

- **Mail records:** MTA-STS, TLS-RPT and DANE/TLSA moved to 2.26, which checks them together with the mail servers' encryption.
- **Pipeline:** `dns-scanner` adds CAA, BIMI and DNSSEC signing detection (`dns10`; validation and algorithms are in 2.18); `dns-processor` maps them to guidance tags with a `requirementLevel` (required, recommended or informational; the field arrives in 0.12).
- **Data:** new fields on DNS results; new entries in `services/guidance/guidance.json` carrying the requirement level and source clause (fields from 0.12).
- **API:** fields on `DnsScan`; `requirementLevel` on guidance tags.
- **FE Operator:** extra rows in the Email/DNS tab, grouped by requirement level. DNSSEC becomes a Compliance control.

### 2.7 Lookalike / typosquat detection and CCCS referral

- **Basis:** DSD-G DNS 1.3 ("Review adjacent domain names and register them as appropriate to reduce the risk of phishing or domain squatting"). CCCS handles takedowns of impersonating domains with its industry partners.
- **Tags:** `dns2` (unregistered: consider defensive registration) and `dns3` (registered by a third party with live MX or web: refer to CCCS). Both are recommended, so they show in compliance views without failing the policy verdict (B7).
- **Pipeline:**

  - A new `lookalike-scanner` generates permutations of department apexes (dnstwist-style) and checks them passively for registration, DNS, MX and web activity.
  - It also matches CT names (from 2.2).
  - It publishes `lookalike` findings with two outcomes: "unregistered: consider defensive registration" and "registered by a third party with live MX or web: refer to CCCS".

- **Data:** `domainAssets(type=lookalike_domain)`, linked to the impersonated domain by an `impersonated_by` edge, The referral is recorded on the finding as `externalRefs.cccsReferral {status, referredAt, reference}` (B1).
- **API:** lookalike fields and a `referToCccs` mutation, which records the referral and sends it through the agreed CCCS reporting channel.
- **FE Operator:** lookalike asset type, a "Lookalike domains" saved view, a Refer-to-CCCS action, and referral status in the drawer.
- **FE Exec:** a "live lookalikes with MX" count per department.

### 2.8 Ports and services → CVE

- **Basis:** ECSS 2.3.1.
- **Pipeline:**

  - Port and service data comes from an unclassified commercial passive dataset (source to be chosen, see open items), or from the partner pipeline once it is agreed (2.11). Tracker doesn't scan ports.
  - It produces `domainAssets(type=service)` (ip:port, banner, product, version, CPE), linked from the IP. Banners also feed the component inventory (1.9).
  - A shared CPE → CVE matcher runs over services and the whole component inventory (1.9). It replaces the matching in the EASM import's `kusto_client.py`, which 0.11 deletes.
  - It publishes `cve` findings (`threat-exposure`), and passes open-port data to 2.10 for `exposed-management-interface` findings.
  - It also publishes `end-of-life` findings, referencing `sys2` (DSD-G Sys 1.2, B7). These go live once 3.1 supplies end-of-life data.

- **API:** `ServiceAsset`; CVE finding fields (CVSS, CWE, match confidence).
- **FE Operator:** Network tab ports and services; CVE findings in Exposures.

### 2.9 Leaked credentials and secrets feed*

- **Basis:** ECSS 2.3.1. Credentials tied to named employees are personal information under the Privacy Act (s.3), and collecting them must relate directly to an operating program (s.4).
- **Gates before go-live:**

  - A Privacy Impact Assessment, or a privacy protocol for non-administrative use (Directive on Privacy Practices 4.1.12–4.1.13), with the personal information bank updated.
  - A legal opinion on sourcing, in particular whether acquiring breach data raises Criminal Code s.342.1(1)(d).
  - CCCS is the first source, where it can release the data at the unclassified level. Otherwise a commercial feed is used, once the legal opinion approves that source.

- **Pipeline:** a feed connector for breach data from the agreed source, and a public code-repo secret search scoped to GC domains. It publishes `leaked-credential` and `exposed-secret` findings.
- **Data:** store only the account identifier, source, date and a hash. **Never store plaintext secrets or passwords.** Retention follows the PIA.
- **API:** these are restricted finding types (Classification). They're visible to org members with the new `org:sensitive` permission, `gc_viewer` and super admins, and every view is audit-logged.
- **FE Operator:** a restricted saved view with redacted values.
- **FE Exec:** counts on scorecards (5.1), and full detail for `gc_viewer`, audit-logged.

### 2.10 Passive cloud-endpoint and management-interface detection

- **Basis:**

  - DSD-G Sys 4.1.2: remove "the management interface from direct exposure to the Internet".
  - DSD-G DNS 2.2: records must point to valid and active GC resources.
  - Cloud Guardrails compliance stays with SSC, which validates it.

- **Pipeline:**

  - Identify cloud-hosted resources from CNAMEs and IPs (S3, Azure Blob, GCS, app hosting) as `domainAssets(type=cloud_endpoint)`, linked by `cname_to` edges. Tracker records the endpoint only and never reads or lists its contents.
  - Passive data from 2.8, and the pages Tracker already fetches over HTTPS, flag management interfaces (admin/login panels, RDP/SSH/database ports) and dev/staging hostnames.

- **API:** `CloudEndpointAsset`, plus `cloud-storage-endpoint` and `exposed-management-interface` finding types. `exposed-management-interface` findings carry `sys1` (B7). Cloud endpoints carry no tag unless they dangle (`dns7`, 2.15).
- **FE Operator:** cloud asset type, an "Exposed management interfaces" saved view, and a "Request validation" action that asks the department to confirm through its own testing. The action goes live with 4.1.

### 2.11 Partner aggregated pipelines (CCCS ObservationDeck, SSC ASM)*

- **Basis:** ECSS 2.3.1 ("leveraging existing tools where possible").
- **Status:** needs design work with CCCS and SSC before it can be built. Nothing else in the plan depends on it.
- **Precedent:** Tracker was allowed to host aggregated EASM CVE data, and CCCS already sends aggregated sensitive DMARC data through a pipeline (`services/dmarc-report` reads the pre-aggregated summaries).
- **Goal:** bring partner attack-surface results into Tracker at an aggregation level Tracker can hold. Departments then see one work list and TBS one picture, without Tracker duplicating CCCS or SSC scanning.
- **To work out with CCCS and SSC:**

  - **Aggregation level.**
    - Per-org counts by finding type and severity are enough for exec views only.
    - Per-asset records (hostname or IP, finding type, severity, first and last seen, no exploit detail) are what operators need to fix things. Confirm they can be released at Tracker's level.
  - **Classification.** The classification of the aggregate, and which fields stay out.
  - **Delivery.** Pull or push, format and frequency. Reuse the DMARC pattern where possible.
  - **Matching.** Hostnames to domains and IPs to `ip` assets (2.3). Unknown names become discovery candidates (2.1).
  - **Overlap.** When a partner and Tracker report the same issue, which source wins and how the two merge (the B1 dedupe key includes `source`).
  - **Lifecycle.** Whether the partner says when something is fixed, or findings resolve when they drop out of the feed (open item in B1).
  - **Access.** Which partner finding types are restricted, and who sees them (Classification).
  - **Agreement.** An owner on each side, a review date, what Tracker may show to whom, and retention.

- **Pipeline (once agreed):** a connector publishes partner findings onto `scans.findings.*` with source `cccs` or `ssc`, and unknown names onto discovery candidates. Until then, departments can record a reference to a CCCS or SSC result on a finding (4.1).
- **Data:** `findings.source` values `cccs` and `ssc`; `sourceAgreements` (partner, agreement reference, classification of the released data, aggregation level, data scope, review date).
- **FE Operator:** partner findings show "Reported by CCCS" or "Reported by SSC", with the partner's guidance link.
- **FE Admin:** each agreement's status, the classification and aggregation level it allows, and the last successful ingest.

### 2.12 Public repository inventory*

- **Basis:** ECSS 2.3.1.
- **Pipeline:** find public code repositories that reference GC domains or org names. Classify each as sanctioned, employee-created, vendor-owned or unrelated third party. Secrets found in these repositories stay in 2.9.
- **Data:** `domainAssets(type=repository)` with a classification, linked by `referenced_by` edges to the domains it references, so it inherits their org.
- **API:** repository asset fields and a classification filter.
- **FE Operator:** a Repositories saved view with a classification facet.
- **FE Exec:** count of non-sanctioned public repositories per department.
- **Privacy:** the employee-created class may involve personal information. It needs a privacy check before go-live (see open items). The 2.9 PIA does not gate this item, because it covers secrets and leaked credentials only.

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

### 2.16 24-hour purge flag on dangling records

- **Basis:** DSD-G DNS 2.3 ("Disable or purge static DNS records for assets and services within 24 hours of decommissioning").
- **Tag:** none. This is a flag on the dangling finding, not a separate finding. The guidance for `dns5`–`dns8` cites DNS 2.3.
- **Pipeline:**

  - For open `dns5`–`dns8` findings, the lifecycle job (1.1) sets `purgeOverdueAt` once the finding has been open for 24 hours, and publishes an event.
  - The clock starts at `firstSeen`, when Tracker first saw the dangling record, not at decommissioning. With daily scans it is accurate to about a day.

- **Data:** `purgeOverdueAt` on the finding (B1).
- **API:** a `purgeOverdue` filter; a count in org rollups (5.1).
- **FE Operator:** an "Overdue: purge within 24 hours" badge and saved view.
- **FE Exec:** count of dangling records open more than 24 hours, per department.

### 2.17 Stale SRV records

- **Basis:** DSD-G DNS 2.5 ("Remove service records within 30 days of their expiration or public release").
- **Tag:** `dns9` (B7).
- **Pipeline:** `dns-scanner` queries a fixed list of common SRV names for each apex and mail domain, such as `_autodiscover._tcp`, `_sip._tls`, `_sipfederationtls._tcp` and `_xmpp-server._tcp`. It flags records whose target doesn't resolve, or resolves to a released cloud IP (2.15). Publicly published SRV records for directory services (`_ldap`, `_kerberos`) get a neutral tag and raise no finding.
- **Data:** SRV records on the DNS result.
- **API:** `srvRecords` on `DnsScan`.
- **FE Operator:** an SRV section in the Email/DNS tab; findings in "DNS hygiene".

### 2.18 DNSSEC algorithms and chain validation

- **Basis:** DSD-G DNS 3.1.3 and 3.1.7 (validation and signing with approved algorithms), and 4.3 (ITSP.40.111).
- **Tags:** `dns11` (chain doesn't validate), `dns12` (unapproved algorithm or key size), `dns13` (SHA-1 DS digest) (B7). Signing itself is `dns10` (2.6).
- **Pipeline:**

  - `dns-scanner` replaces `minimal_dnssec_check`, which relies on a resolver's AD flag, with its own validation: DS at the parent, then DNSKEY, then RRSIG.
  - It records DNSKEY algorithms and key sizes, DS digest types, and RRSIG expiry.
  - It flags RSAMD5, DSA and RSASHA1 (algorithms 1, 3, 5, 6 and 7), RSA keys below 2048 bits, SHA-1 DS digests, bogus chains, and signatures expiring within 7 days (neutral tag, no finding).

- **Data:** `dnssec {signed, validated, algorithms[], keySizes[], dsDigestTypes[], rrsigExpiry}` on the DNS result.
- **API:** the `dnssec` object on `DnsScan`.
- **FE Operator:** a DNSSEC section in the Email/DNS tab; DNSSEC is a Compliance control (2.6).

### 2.20 Unused domain registrations

- **Basis:** DSD-G DNS 1.4 ("Ensure that domains are de-registered when no longer required").
- **Tag:** `dns4`, recommended (B7). Tracker can't know whether a domain is still required, so the department decides.
- **Pipeline:** a `services/summaries` step flags registered apexes (RDAP, 0.4) that have no web response, no MX and no subdomains in use for 180 days. Domains tagged `defensive-registration` are excluded, since DNS 1.3 asks departments to hold them. How that tag is set (system or operator) is still open (see open items).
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
  - Apply the existing TLS checks as `ra1`, and match versions against KEV and end-of-life data for `ra2`. `ra2` goes live once 3.1 supplies that data.
  - Remote-access portals with KEV matches weigh heavily in the risk score (3.2).

- **Data:** `role`, `product` and `version` on the asset.
- **API:** role filter; finding fields.
- **FE Operator:** a "Remote-access portals" saved view, with product, version and KEV status.
- **FE Exec:** count of remote-access portals with open KEV-listed flaws, per department.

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
  - The finding auto-resolves when two consecutive scans that covered the check no longer see a match (1.1 coverage message, B1).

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

### 2.26 Mail transport encryption (STARTTLS, MTA-STS, TLS-RPT, DANE)

- **Basis:** CCCS ITSP.40.062 (TLS for mail; MTA-STS in enforce mode, or DANE) and ITSP.40.065. The Email common configuration page has no clause on transport encryption, so these tags are `recommended` (B7) unless TBS makes them required (see open items).
- **Tags:** `email3`–`email8` (B7). TLS-RPT presence gets a neutral tag and raises no finding.
- **What it answers:** "Is email to this department encrypted in transit, and can sending servers insist on it?"
- **Pipeline:**

  - **Mail servers.** For each unique MX host found by `dns-scanner`, a mail TLS check runs once a day, reusing the `web-scanner` TLS scanner. sslyze 6.3.1, already in `scanners/web-scanner/requirements.txt`, supports SMTP STARTTLS.
    - The connection sends EHLO, STARTTLS and the TLS handshake, then QUIT. It never sends MAIL FROM or a message.
    - It records protocols, ciphers, curves and the certificate chain.
    - It uses a published source IP, an identifying EHLO name, and a per-host rate limit (the `WEB_SCANNER_IPS` pattern).
  - **Shared hosts.** MX hosts shared by many domains (for example Microsoft 365 or SSC-run gateways) are checked once, and the result is linked to every domain that uses them.
  - **DNS policies.** `dns-scanner` queries the `_mta-sts` and `_smtp._tls` TXT records and DANE TLSA records (`_25._tcp.<mx>`). It fetches the MTA-STS policy file over HTTPS from `mta-sts.<domain>`.
  - **Scoring.** `dns-processor` scores the results, using the same ITSP.40.062 classes as web TLS (it reads `tls-guidance.json` from `web-processor`). It raises `email3`–`email8` for each mail domain, and checks the MTA-STS policy mode and MX list against the MX records. A DANE result is valid only when the zone is DNSSEC-signed. Until 2.6 adds `dns10`, 2.26 uses the existing `minimal_dnssec_check` in `dns-scanner`.
  - **Subjects.** The scan request and result subjects are proposed as `scans.mail_tls_requests` and `scans.mail_tls_results`.

- **Data:**

  - Until 1.1: a `mailTls` result per MX host on the DNS scan result, with the tags in `negativeTags`.
  - From 1.1: `domainAssets(type=service)` for each `mx-host:25`, linked to the domain by an `mx_for` relation, with the TLS result as scan data.
  - On the DNS result: `mtaSts {mode, maxAge, mxPatterns, fetchedAt}`, `tlsRpt {rua}` and `dane {tlsa[], matches}`.

- **API:** `DnsScan.mailTls` (per MX host: STARTTLS offered, protocols, cipher classes, certificate validity), `mtaSts`, `tlsRpt` and `dane`; a mail transport status on the domain, with a filter.
- **FE Operator:**

  - An "Email encryption in transit" control on Compliance, under recommended practices.
  - A plain summary on the asset's Email/DNS tab, such as "Email to this domain is encrypted, but sending servers can't insist on it". Each MX host's details sit in the technical layer.
  - Grouped next steps such as "Publish an MTA-STS policy for 9 email domains".

- **FE Exec:** optional scorecard columns for the share of email domains whose mail servers all offer TLS 1.2 or higher, and the share protected by MTA-STS or DANE.
- **Partners:** SSC runs many GC mail servers. Share results with SSC, and agree how a finding on a shared gateway is routed (see open items).

## Phase 3 — Prioritization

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

  - Enrichment computes `riskScore` per org overlay (B1): severity × exploitability (KEV/EPSS) × criticality (1.2) × reachability. The factor values, defaults, scale and recompute triggers are still open (see open items).
  - The model is versioned and documented in EN and FR.
  - Scores recompute when the criticality of an asset changes.
  - `gc-compliance` findings are scored too, so operators have one queue. Rollups and exec views still report the two categories separately.
  - `untrusted-certificate` findings (2.25) score like other threat exposures.
  - Reachability (1.2) feeds the reachability factor: findings on `internal` domains are weighted lower, never dropped.
  - Reachability includes a passive CDN/WAF detection factor (from CNAMEs and response headers). The department-declared compensating-control field from 1.2 overrides it once TBS has reviewed it. Detection may only lower the weight of a finding, never suppress it, because passive detection can miss controls.

- **Data:** `riskScore` and `riskFactors[]` in each finding's per-org overlay (B1), and an asset-level `riskScore` (max or aggregate of its findings; see open items).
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
- **Pipeline:** `services/summaries` (or the processors) compute `status.policy` only from guidance tags whose `requirementLevel` is `required` (B7; the field arrives in 0.12), i.e. the DSD-G Web, Email, DNS and Sys clauses. This replaces the vestigial `info` set in `dns-processor/service.py`. `recommended` tags (Appendix G "should" clauses and CCCS-only recommendations) count toward a separate recommended-practices score, never the verdict. Harden and Maintain (1.8) are the fully web- and email-compliant steps. The verdict is wider: it also needs every other `required` tag to pass, including security headers, security.txt, DNS, Sys and deprecated technology.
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

  - Once the partner pipeline is agreed (2.11), SSC and CCCS results arrive through it and attach to matching findings.
  - Evidence stored in Tracker must be unclassified. For Protected B reports (penetration tests, SSC scans), record a reference only: system, report ID and date.
  - A confirmed result raises the finding's confidence and feeds the risk score (3.2).
  - A "fixed" result triggers a Tracker rescan (0.5) so the passive checks confirm closure.

- **API:** `recordValidation(findingIds, result, evidence)` (org members; audit-logged); `requestValidation(findingIds)` notifies the department's security lead; validation fields on findings.
- **FE Operator:** a Record-validation action in the drawer and bulk bar; validation badges and evidence in the drawer; the Validation screen lists open validation requests and recent results.

### 4.2 Triage workflow: assignment, comments, SLAs, alerts

- **Basis:** VMG (recommended remediation timelines and SLA metrics); DSD 4.3.27 (departments patch "according to the departmental patch management plan"). Each department sets its own SLA policy; Tracker suggests the VMG timelines as defaults.
- **Data:**

  - `assignee` (a user, a team, or a user within a team; 1.11), `dueDate`, `dueDateOverride` and `slaClass` in each finding's per-org overlay (B1), and a `findingComments` collection.
  - An `slaPolicies` document per org, seeded provisionally from VMG Table C.6 (Critical 48 hours, High 14 days, Medium 30 days, Low 90 days) and editable by the org admin. It also stores the GC-recommended baseline for comparison.
  - SLAs apply to both `gc-compliance` and `threat-exposure` findings.
  - `dueDate` is set by the system from the org's SLA policy and the finding's severity. A KEV due date (3.1) wins when it is earlier. An operator can override the date with a reason, audit-logged.

- **Pipeline:**

  - An SLA job flags findings due soon or breached and publishes events.
  - Notify templates for "new critical", "assigned to you" and "SLA breach" (extending the `services/detect-decay` Notify pattern).
  - Per-user subscriptions.

- **API:** `assignFindings`, `addFindingComment`, `overrideDueDate`; `updateSlaPolicy` (org admin); SLA fields; `myQueue`; notification preferences.
- **FE Operator:** assignee and due-date columns, bulk assign, comments in the drawer, keyboard triage, Overview "My queue" and "SLA breaches", notification settings in Profile, and Org settings → SLA policy (showing the GC-recommended baseline next to the department's values).
- **FE Exec:** SLA compliance is measured against each department's own policy, with the GC-recommended baseline shown alongside.

### 4.3 Risk acceptance and exceptions

- **Basis:** acceptance needs "an individual who has the required authority" (DSM B.2.6.4), under authorities the deputy head sets (PGS 4.1.2). VMG recommends that acceptances expire within 12 months.
- **Data:**

  - `acceptance {reason, compensatingControls, requestedBy, approvedBy, approverAuthority, approvedAt, expiresAt, reviewAt, tbsReview}` in each finding's per-org overlay (B1). `expiresAt` is at most 12 months after approval.
  - A `riskAuthority` flag on affiliations, granted by an org owner or admin to record who holds delegated authority. Nobody can grant it to themselves.

- **Pipeline:**

  - An expiry job reopens expired acceptances as `open` with a fresh SLA from the reopen date, and notifies owners.
  - A `reviewAt` reminder goes out before expiry.
  - An accepted finding still auto-resolves when it is fixed.

- **API:**

  - `requestAcceptance` (org members) and `approveAcceptance` (only users with `riskAuthority` in that org; an approver can't approve their own request).
  - `gc_viewer` and super admins can't approve.
  - On `gc-compliance` findings, an approved acceptance changes compliance numbers only after TBS review (1.3).
  - `ignoreCve` / `unignoreCve` are already removed in 0.11.

- **FE Operator:** a Request-acceptance modal, approval queue for risk authorities, an Exceptions saved view, and expiry warnings. Org settings → Users marks who holds risk authority.
- **FE Exec:** accepted-risk counts per department, with any acceptance overdue for re-review flagged.

### 4.4 API tokens, webhooks, ITSM / SIEM connectors

- **Basis:** the department sets up and controls every connector into its own systems, under a written arrangement as PGS 4.1.9 requires for security arrangements with other organizations.
- **Data:** `apiTokens` (hashed, scoped, expiring, per org); `webhooks` (URL, secret, event filter); `integrations` (ServiceNow / Jira configuration, credential references, agreement reference).
- **Pipeline:**

  - A `webhook-dispatcher` service subscribes to `findings.events.*` and `changes.*`, signs payloads (HMAC) and retries.
  - ServiceNow and Jira connectors create and update tickets and pull ticket status back.
  - A STIX/TAXII feed and a SIEM export (a syslog/CEF stream, or Sentinel and Splunk connectors) publish the same events.
  - **Ticket content.** Title, guidance, next steps and links come from the finding's guidance entry, in the language set on the integration (EN or FR). Evidence, first seen, due date and a link back to Tracker come from the finding. Restricted types (Classification) are left out unless the integration is approved for them.

- **API:**

  - A token auth path alongside JWT, with rate limits and audit logs.
  - Mutations to manage tokens, webhooks and integrations.
  - `findings.externalRefs` for ticket links.

- **FE Operator:**

  - Org settings → Integrations: tokens (shown once), webhooks with test delivery, connector setup.
  - "Open ticket" bulk action, and ticket links and status in the drawer.

### 4.5 HackerOne reports and two-way status sync*

- **Basis:** VMG places coordinated vulnerability disclosure with each organization (review reports "within five business days"); DSD-G Web 4.5 requires a security.txt that says where to report vulnerabilities. Tracker supports departments that enroll; it doesn't run a GC-wide disclosure program.
- **Gate before go-live:** a Privacy Impact Assessment covering researcher data held on a US platform, a privacy notice, and a review of the HackerOne contract terms.
- **Pipeline:** `services/cvd-enrollment` adds a report pull: H1 reports for enrolled assets become `source=hackerone` findings, already marked validated. Lifecycle changes in Tracker push back to H1, and H1 state changes pull in. Store only the report details needed for triage; minimize researcher personal information.
- **Data:** `externalRefs.hackerone {reportId, state, url, receivedAt}`.
- **API:** H1 fields on findings; a sync status per org; "unreviewed after five business days" flag.
- **FE Operator:** HackerOne source badge, report link and state in the drawer; an "Awaiting review" saved view; Org settings → CVD shows sync health. The asset page links the security.txt check (`security_txt_check.py`) to CVD enrollment.
- **FE Exec:** CVD participation, security.txt coverage and HackerOne findings count per department.

### 4.6 CTEM remediation guidance content

- **Basis:** PSD 4.3.1 ("providing guidance"). Each entry cites the DSD-G clause or CCCS publication it rests on.
- **Data:** the entries themselves, with placeholder text, ship with the item that introduces each finding type. This item writes their full bilingual content in `services/guidance/guidance.json`:

  - **Threat guidance entries:** `threat-cve`, `threat-advisory`, `threat-certificate-expiring`, `threat-cloud-storage-endpoint`, `threat-leaked-credential`, `threat-exposed-secret`, `threat-untrusted-certificate`, `threat-hackerone`, `threat-partner`.
  - **CTEM requirement tags:** remediation guidance for the tags added in 0.12–0.15 and Phase 2, for example takeover, lookalike, management interface and expiring certificate.

- **Untrusted certificate entry:** it tells the department to replace the certificate with one from a CA that follows the GC recommendations for TLS server certificates (DSD-G Web 1.3).
- **API:** none. `Finding.guidance` (1.1) already serves the content.
- **FE Operator:** the drawer shows the fuller guidance; `/guidance` gains CTEM topics.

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
- **Pipeline:**

  - `services/summaries` computes these daily per org and GC: full web and email compliance and roadmap step mix, open findings by severity, KEV count, MTTR by severity, SLA compliance %, and accepted-risk count.
  - Every measure is split by finding category (`gc-compliance`, `threat-exposure`) and by reachability.
  - It follows the counting and metric rules in B1 (Rollups).
  - It also computes the per-department finding counts by type that items list under "FE Exec": deprecated technology, lookalikes, dangling records past 24 hours, exposed printers, remote-access portals with KEV flaws, untrusted-CA certificates, accepted risk, and HackerOne findings. These show as a column group on Department scorecards.

- **Data:** extends the 1.5 rollup rows.
- **API:** `gcSummary` / `gcScorecards` / `Organization.exposureSummary` gain exposure fields and history.
- **FE Exec:** GC Overview exposure, MTTR and SLA KPIs and trends; scorecard columns.
- **FE Operator:** Overview exposure and SLA tiles; org trend.

### 5.2 Ranking, heatmap, peer benchmarking

- **Pipeline:** percentiles by department size band (number of in-scope domains). Peer bands are also normalized for criticality mix and onboarding completeness (from 1.5). There is no sector grouping.
- **API:** peer percentile fields on `gcScorecards`.
- **FE Exec:** adds exposure to the 1.6 department × control heatmap;  ranking by gap to full web and email compliance, and "vs. peers" indicators.
- **FE Operator, department exec mode (`/o/:org/exec`):** the exec screens scoped to one org, for department CIOs and DGs who have an exec flag on their affiliation. It includes the org's percentile against peers.

### 5.3 Briefing packs and Risk and Compliance Process evidence

- **Basis:** PSD 4.3.1–4.3.2. The Management Accountability Framework was replaced in June 2025 by the Risk and Compliance Process (RCP), which covers "security" and "technology" among its areas of focus. RCP is attested by deputy heads, and organizations aren't required to send it to TBS, so Tracker supplies evidence that departments can use in their attestations.
- **Pipeline:** server-side rendering of PDF and CSV packs, plus a monthly snapshot job.
- **API:** `generateReport(type: BRIEFING|RCP_EVIDENCE|ORG, scope, period)` returns a download URL; audit-logged. RCP evidence for an org can be generated by that org's members; GC briefing packs by `gc:read` users.
- **FE Exec:** Reports screen with briefing pack previews, using the scroller layout (0.8).
- **FE Operator:** an org report pack and an RCP evidence pack in Reports.

### 5.4 Saved views, query language, dashboards, scheduled reports

- **Data:** `savedViews` (owner, scope, filter JSON, shared flag); `dashboards`; `reportSchedules`. Built-in presets already ship with 0.8; this item adds views that users save and share.
- **Pipeline:** a scheduled-report runner (Notify email with a link).
- **API:** CRUD for views, dashboards and schedules; a filter query language parsed server-side into the existing filter inputs.
- **Scoping campaigns:** a saved view may be marked as a campaign, which is a review or scan target defined by asset state, criticality and tags.
- **FE (both):** `SavedViews` in every table, charts and dashboards that split or filter by tag category (1.10), a query bar in `FilterBar`, the `CommandPalette`, custom dashboards built from `KpiTile` / `TrendChart` widgets, and report scheduling.

### 5.5 Asset graph explorer and attack-path analysis

- **Pipeline:** a graph job over `domainsToAssets` and `assetLinks` edges and findings identifies chokepoints, for example one IP or certificate shared by many exposed assets, or a takeover-prone CNAME target.
- **API:** `Domain.graph(depth)`; `chokepoints(scope)`.
- **FE Operator:** a Graph tab on asset detail, plus "Fix this to clear N exposures" suggestions in Exposures.
- **FE Exec:** a top GC-wide chokepoints widget.

---

## Quality bars (all work items)

- **Accessibility (WCAG 2.1 AA) in both themes.**

  - Contrast checked for every semantic token pair.
  - Visible focus rings.
  - Real `<table>` markup with sortable headers announced to screen readers.
  - Charts have a table alternative and a text summary.
  - View mode works in both modes: a real heading per section, a skip link to the section index, and `role=tablist` only in tabbed mode. Shortcuts (`j`/`k`, `x`, `a`, `e`, `/`) work in both and do not clash with tab navigation.

- **Plain language.** Labels, next steps and guidance follow Canada.ca plain-language style in EN and FR. Standard names (DMARC, HSTS) follow a plain name. Tag IDs appear only in the technical layer or with technical labels on.
- **EN/FR.**

  - Every string goes through Lingui, including new guidance and Notify templates.
  - Layouts leave room for French text that runs about 30% longer.
  - Enum values are never translated; hard-coded English `aria-label`s are fixed.

- **Security and privacy.**

  - The API enforces every permission. `can()` only controls what the UI shows.
  - Restricted finding types (Classification) keep minimal evidence, and every view is audit-logged.
  - Privacy Impact Assessments are complete before leaked-credential data (2.9), HackerOne researcher data (4.5) or employee-created repository data (2.12) is ingested.
  - Detection is passive. The only connections Tracker opens are HTTPS requests to public web endpoints and, from 2.26, SMTP connections to published mail servers that stop after the TLS handshake. Tracker sends no exploit payloads, makes no authentication attempts, does not store retrieved file contents or secret values, and does not read or list cloud storage contents.
  - API tokens and webhook secrets are hashed.
  - Retention is 7 years for findings, comments, rollups and asset history, to back Risk and Compliance Process evidence. Exceptions: `changeEvents` (13 months) and data whose PIA sets a shorter period (2.9).

- **Performance.**

  - Server-side pagination and filtering for every table; virtualize tables over 200 rows.
  - Exec aggregates are precomputed in `services/summaries`.
  - Route-level code splitting stays (`lazyWithRetry`).
  - Scroller mode loads each section when it nears the viewport. Measure Asset detail (12 sections) in scroller mode before release.

- **Frontend dependencies.** Stay on Chakra 2.8 for this overhaul and defer Chakra 3. Replace react-table v7 with `@tanstack/react-table` v8 inside `DataTable`. Upgrade framer-motion.

## Open items

Items marked **Gate** block that item's go-live. The rest are to confirm during Phase 1.

**Platform**

- **Gate: Outbound port 25 (2.26).** Staging and production run on Azure (AKS). Azure allows outbound TCP port 25 only for Enterprise Agreement and Microsoft Customer Agreement Enterprise subscriptions; Enterprise Dev/Test can request removal, and every other type is blocked with no exception. Confirm the subscription type for both clusters, or run the mail TLS check from a host that allows port 25, before 2.26 starts.
- **Gate: Database hosting (1.12).** PostgreSQL is agreed. Choose the hosting before 1.1 starts: a managed service in a Canadian region (Cloud SQL or AlloyDB on GCP, Azure Database for PostgreSQL), or CloudNativePG on Tracker's clusters.
- **Staging (0.16).** The bounded domain set staging scans, the promotion checks, and who approves a promotion.
- **Teams (1.11).** Whether teams need a lead role; whether a team can be the risk authority's scope; and what happens to assignments when a team is deleted or a domain's owning team changes (the schema proposes: person assignees stay, team-only assignments become unassigned, open findings keep their current assignee).
- **Next-step ordering (1.8).** Compliance gain first puts critical threat fixes outside the roadmaps (for example a `dns5` takeover) below small roadmap fixes. Decide whether critical and KEV findings always rank first.

**Policy, privacy and partners**

- **Gate: Classification assessment (Classification).** Which finding types are Protected B once aggregated. Until it's done, the restricted types are handled as stated in Classification.
- **Gate: Leaked credentials (2.9).** PIA or privacy protocol; the legal opinion on sourcing; CCCS as first source, and which commercial feed if not.
- **Gate: HackerOne (4.5).** PIA and contract review for researcher data.
- **Gate: Employee-created repositories (2.12).** The privacy check.
- **Gate: Partner aggregated pipeline (2.11).** The design questions in 2.11, agreed with CCCS (ObservationDeck, threat-surface notifications, leaked-credential intelligence) and SSC (attack surface management, vulnerability scans). 2.9 can use a commercial feed instead.
- **TBS review (1.3).** Who holds `gc:review`, the target turnaround, and what happens to an item left unreviewed.
- **Risk and Compliance Process evidence format (5.3).** Which RCP "security" and "technology" questions Tracker can evidence.
- **SSO (4.7).** Whether GC identity federation must replace Tracker's own login and TFA.
- **Central Domain Registry Service (2.1).** Who operates it, and how Tracker gets read access.
- **CCCS referral channel (2.7).** How lookalike referrals reach CCCS.

**Metrics and scoring**

- **Exposure score (B1, 3.2, 5.1).** The formula.
- **Risk score (3.2).** Exploitability for non-CVE findings, the direction of criticality tiers, the default when a factor is unset, the scale, the asset-level aggregate (max or combined), and the full list of recompute triggers.
- **Outcome KPIs (Verification).** Owner **and** criticality, or **or**. What a "confirmed" public/internal label means. What "onboarding completeness" (5.2) includes.
- **SLA baseline (4.2).** 4.2 seeds VMG Table C.6 provisionally (48h / 14d / 30d / 90d). The published timelines disagree: the VMG checklist says 2 / 14 / 60 / 90 days, and the Patch Management Guidance (CCCS ITSB-96) says 48h / 2 weeks / 3 months / 1 year. Confirm C.6 or pick another.
- **Exec targets (1.6).** Compliance targets shown on exec KPIs.

**Finding model**

- **Resolution without scans (B1).** What resolves findings that no scan covers (HackerOne, feeds, advisories, partner findings), and findings on domains that become internal and are no longer scanned.
- **Validation shape (B1, 4.1).** One `validation` object, or a history of results.
- **Cross-type overlap (B1).** One flaw can appear as `cve`, `advisory` and `ra2`, and `atr1` overlaps `sys2`. Link them parent and child and count once, or keep them separate.
- **Tag catalogue (B7).** Who assigns new tag IDs and approves each tag's `requirementLevel` and `countsFrom` date.

**Ownership of lists and tags**

- **Untrusted-CA list (2.25).** Who maintains the list and its source; the exact matching rule (exact `O=` value or contains; subject or issuer); default severity and confidence; whether intermediate-only evidence counts; whether untrusted-CA use breaks a GC requirement (which would move the finding to `gc-compliance` with an `ssl` tag); and whether departments are notified when a newly added CA matches an active certificate. 2.25 currently says super admins maintain it.
- **Tag creation (1.10).** Who can create tags. 1.10 currently proposes org admins.
- **`defensive-registration` (2.20).** Whether it is a system tag set by a rule or an operator tag, and which category it belongs to.
- **Tag categories (1.10).** The starting categories, and which ones are reportable.

**Sources and data**

- **Port and service data (2.8).** Which commercial passive dataset to use, or the partner pipeline (2.11).
- **Passive DNS and reverse WHOIS (2.2).** The source for each.
- **End-of-life and fix-availability data (3.1).** The source for each dataset.
- **CCCS advisory parsing (3.3).** Where structured product and version data comes from, since CCCS advisories are prose, and how matches are confirmed.
- **CDN/WAF detection (2.22, 3.2).** Confirm the detection method in 2.22; 3.2 reuses it.
- **GC-approved CDN list (2.22).** Where the list is published and who maintains it.
- **Mail transport encryption level (2.26).** Whether TBS makes STARTTLS with TLS 1.2 or higher (and MTA-STS or DANE) required for GC email. That would move `email3`–`email8` from recommended to required, and could add a step to the email roadmap.
- **SSC-run mail gateways (2.26).** How findings on shared SSC or Microsoft 365 gateways are routed, and whether SSC wants advance notice of the SMTP checks and their source IP.
- **Primary email domains (2.21).** Each department's primary email domain, and whether the alias rule applies.
- **Deprecated-technology fingerprints (0.15).** Who maintains the header-to-version mappings as the TBS list changes.

**Product and design**

- **Asset storage (1.1).** One `domainAssets` collection (recommended) or one collection per type.
- **Web roadmap (1.8).** The proposed web steps.
- **Reachability rules (1.2).** How `internal` and `unknown` are detected, and whether internal domains count in public-facing compliance KPIs.
- **Discovery schedule (2.1).** The day and time of the weekly run, and the on-demand limit.
- **`gc_viewer` (1.3).** Whether it is a user-level flag or a TBS org affiliation.
- **Department exec access (5.2).** Who grants the exec flag on an affiliation (proposed: org owners).
- **View mode (0.8).** Which pages get the toggle; whether the default is tabbed (proposed) or follows a department setting; whether sections default to expanded or collapsed in scroller mode.

## Verification

- **Plan accuracy.**

  - Every Part A label cites code evidence. Re-check the suspended jobs (`k8s/apps/overlays/production/*suspend-patch.yaml`) and frontend orphans (`grep -r IgnoredCves frontend/src`) before each phase starts.
  - Work items cite their policy basis where one applies. Before each phase, re-check the cited clauses against the current canada.ca and tbs-sct.canada.ca text, since Appendix G pages and the Vulnerability Management Guideline are revised often.

- **Per work item, per layer:**

  - **Data:** migration up and down tested against a copy of production data (`database-migration/`).
  - **Pipeline:** Go tests in `scanners/findings-processor` (auto-resolve, events), Python and JS service tests (`services/*/tests`, e.g. H1 sync in `services/cvd-enrollment/tests`), and NATS subject contract tests.
  - **API:** Jest suites (`cd api && npm test`) for resolvers and lifecycle transitions, plus permission checks:
    - `gc:read` is read-only and can read restricted findings, audit-logged;
    - `org:sensitive`;
    - `gc:review` gates false positives, acceptances, reachability overrides and compensating controls;
    - only org admins set false positive on `gc-compliance` findings;
    - `riskAuthority` is granted by an owner or admin and never to oneself, and approvers can't approve their own request;
    - token auth (4.4);
    - external clients after the `sector`/`zone` removal (0.10).
  - **Finding model:**
    - `Finding.guidance` resolves by reference, so a tag text edit shows on existing findings;
    - a finding resolves after two covered misses and reopens on recurrence;
    - per-org overlays;
    - backfilled findings fire no events and are left out of MTTR;
    - `dueDate` is computed from SLA policy, an override is audited, and the KEV date wins;
    - tag retirement and `replacedBy`;
    - `countsFrom`.
  - **Data rules:**
    - the asset-state split migration and `reviewCandidates` mapping (1.2, 2.1);
    - shared tag visibility after the 1.10 migration;
    - 2.9 never stores plaintext secrets;
    - restricted types are left out of exports, webhooks and tickets.
  - **Interim view:** `AdditionalFindingsList` keeps working until 1.1 replaces it.
  - **FE:** Jest and Testing Library plus jest-axe in light and dark mode for every `components/ui` component and screen; tests of `can()` against role fixtures (`src/fixtures`). jest-axe also runs in tabbed and scroller mode for every page built on `SectionLayout`.

- **Usability.** Before a screen becomes the default, run task-based tests with 5 to 8 operators and analysts who aren't security specialists. Tasks: find what to fix next, assign it to a team or person, confirm it's fixed, and find the technical detail. Fix what blocks them first.
- **Visual review.** A Storybook (or `/dev/ui`) catalogue of components in both themes, EN and FR.
- **End-to-end.** Playwright against the docker-compose / skaffold stack:

  - an operator filters assets, triages and assigns an exposure, requests a rescan, and sees it auto-resolve;
  - an operator searches components for a product and version range and exports the patch list;
  - an operator opens the component rollup, picks a bar and lands on that product's patch list;
  - mail TLS checks against three test MX hosts (STARTTLS offered, no STARTTLS, TLS 1.0 only) raise the right `email` tags;
  - an operator follows a domain's next steps on the web roadmap and sees it move a step after the fix;
  - an exec drills down GC → department → domain in read-only mode;
  - a user switches to scroller mode, deep-links to a section, reloads, and the mode persists;
  - old URLs redirect correctly.

- **Rollout.** Every change lands in staging (0.16) and is promoted to production after its checks pass. New views then go to inside users by flag, then 2–3 pilot departments and TBS, then make the new views the default. Manual screen-reader passes (NVDA and VoiceOver) on Overview, Exposures and GC Overview before each production enablement.
- **Outcome metrics:**

  - % of domains fully web-compliant and fully email-compliant, and the spread across roadmap steps
  - % of assets with an owner and criticality (definition to confirm, see open items)
  - % of domains with a confirmed public/internal label (definition to confirm)
  - % of web domains with an identified component inventory
  - discovery coverage (CT names vs. inventory)
  - % of findings enriched with KEV/EPSS
  - MTTR by severity, and SLA compliance by department
  - exec and operator view adoption

---

# Appendix A: CTEM taxonomy mapping

This maps CTEM taxonomy source IDs to v2 work items. It is documentation only. The taxonomy's definitions aren't in this repository, so items added in v2 are listed by theme rather than against individual IDs.

- DOM-1 to DOM-4 → 2.7 (lookalikes); related DNS hygiene in 2.15–2.18 and 2.20
- EXP-1 to EXP-5 → 2.3, 2.8, 2.10, plus 2.22–2.24 (high-availability protection, printers, remote-access portals)
- EXP-6 → 1.2 (vendor detail), 4.5
- SRC-1 to SRC-5 → 2.12 (inventory), 2.9 (secrets)
- CRD-1, CRD-2 → 2.9
- INF-1 to INF-7 and RAN-1, RAN-2 → 2.11 (once the partner pipeline is agreed); otherwise not covered
- BND-1, FIN-1, FIN-2 → not covered; low relevance to GC
- Added in v2, no taxonomy ID yet: GC compliance checks 0.12–0.15, 2.6, 2.18; component inventory 1.9; untrusted-CA certificates 2.25

# Appendix B: Finding catalogue

Every finding type in the plan, by category (B1). A `gc-compliance` finding references a requirement tag (B7). A `threat-exposure` finding has no GC requirement behind it, so it references a threat guidance entry for its type instead.

Sources: `services/guidance/guidance.json` for tag names and cited clauses, and the fail lists in `web-processor` and `dns-processor/dns-guidance.json`. The copies under `guidance/tags_*.json` are out of date: they miss `ssl17`–`ssl25` and `dkim15`–`dkim19`.

An asterisk (*) marks a work item that needs a privacy, legal or partner sign-off before go-live.

## GC compliance: live tags (37)

| Tag | Finding | Requirement |
|---|---|---|
| `https3` | HTTPS downgraded | DSD-G Web 1.1 |
| `https6` | HTTPS not enforced | DSD-G Web 1.1 |
| `https7` | HTTPS weakly enforced | DSD-G Web 1.1 |
| `https8` | HTTPS moderately enforced | DSD-G Web 1.1 |
| `https9` | HSTS missing | DSD-G Web 1.2 |
| `https14` | HTTP doesn't redirect to the same host | DSD-G Web 1.1–1.2 |
| `ssl2` | TLS certificate missing | DSD-G Web 1.3 |
| `ssl10` | Certificate expired | DSD-G Web 1.3 |
| `ssl11` | Certificate self-signed | DSD-G Web 1.3 |
| `ssl12` | Certificate revoked | DSD-G Web 1.3 |
| `ssl15` | Bad hostname | DSD-G Web 1.3 |
| `ssl16` | Certificate failed validation | DSD-G Web 1.3 |
| `ssl25` | Invalid chain order | DSD-G Web 1.3 |
| `ssl6` | Invalid cipher | DSD-G Web 1.4–1.6 |
| `ssl17` | Invalid curve | DSD-G Web 1.4 |
| `ssl7` | Heartbleed | DSD-G Web 1.4–1.5 |
| `ssl8` | CCS injection | DSD-G Web 1.4–1.5 |
| `ssl24` | Weak TLS protocol enabled | DSD-G Web 1.5 |
| `ssl3` | RC4 enabled | DSD-G Web 1.6 |
| `ssl4` | 3DES enabled | DSD-G Web 1.6 |
| `spf2` | SPF missing | DSD-G Email 1.3.3 (CCCS A.3.3) |
| `spf3` | SPF bad path | DSD-G Email 1.3.3 (CCCS B.1.1) |
| `spf4` | SPF has no `all` mechanism | DSD-G Email 1.3.3 (CCCS B.1.1) |
| `spf5` | SPF `+all` (allow all) | DSD-G Email 1.3.3 (CCCS B.1.1) |
| `spf6` | SPF `?all` (neutral) | DSD-G Email 1.3.3 (CCCS B.1.1) |
| `spf10` | SPF `a` with `all` | DSD-G Email 1.3.3 (CCCS B.1.1) |
| `spf11` | SPF over the DNS lookup limit | DSD-G Email 1.3.3 (CCCS B.1.3) |
| `spf13` | SPF record invalid | DSD-G Email 1.3.3 (CCCS ITSP.40.065) |
| `dkim11` | DKIM key uses invalid crypto | DSD-G Email 1.3.5 (CCCS B.2.2) |
| `dkim12` | DKIM record value invalid | DSD-G Email 1.3.5 (CCCS B.2.1) |
| `dkim13` | DKIM test mode (`t=y`) enabled | DSD-G Email 1.3.5 (CCCS B.2.1) |
| `dkim16` | DKIM selectors not given to Tracker | DSD-G Email 1.3.5 (CCCS B.2.1) |
| `dmarc2` | DMARC missing | DSD-G Email 1.3.1 (CCCS A.2.3) |
| `dmarc3` | DMARC policy missing | DSD-G Email 1.3.1 (CCCS A.2.3) |
| `dmarc12` | No RUA address | DSD-G Email 1.3.1 (CCCS A.2.3) |
| `dmarc9` | DMARC `pct` invalid | DSD-G Email 1.3 (CCCS B.3.1) |
| `dmarc24` | RUA doesn't include `dmarc@cyber.gc.ca` | DSD-G Email 1.3.4 (CCCS B.3.1) |

## GC compliance: planned tags (35)

"Recommended" tags show in compliance views but don't fail a department's policy verdict (3.4).

| Tag | Finding | Requirement | Level | Work item |
|---|---|---|---|---|
| `dns1` | Name not in the Central Domain Registry Service | DSD-G DNS 1.1 | Required | 2.1 |
| `dns2` | Unregistered lookalike: consider defensive registration | DSD-G DNS 1.3 | Recommended | 2.7 |
| `dns3` | Lookalike registered by a third party with live MX or web: refer to CCCS | DSD-G DNS 1.3 | Recommended | 2.7 |
| `dns4` | Registered domain unused for 180 days | DSD-G DNS 1.4 | Recommended | 2.20 |
| `dns5` | Dangling CNAME (subdomain takeover) | DSD-G DNS 2.2 | Required | 1.1 |
| `dns6` | Lame or exploitable NS delegation (takeover) | DSD-G DNS 2.2 | Required | 1.1 |
| `dns7` | A/AAAA record points to a released cloud IP | DSD-G DNS 2.2 | Required | 2.15 |
| `dns8` | PTR record isn't forward-confirmed | DSD-G DNS 2.2 | Required | 2.15 |
| `dns9` | Stale SRV record | DSD-G DNS 2.5 | Required | 2.17 |
| `dns10` | Zone not DNSSEC-signed | DSD-G DNS 3.1.7 | Required | 2.6 |
| `dns11` | DNSSEC chain doesn't validate | DSD-G DNS 3.1.3, 3.1.7 | Required | 2.18 |
| `dns12` | DNSSEC key uses an unapproved algorithm or size | DSD-G DNS 3.1.7, 4.3 | Required | 2.18 |
| `dns13` | DS record uses a SHA-1 digest | DSD-G DNS 4.3 | Required | 2.18 |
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
| `email3` | Mail server doesn't offer encryption (no STARTTLS) | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email4` | Mail server offers TLS below 1.2, or ciphers outside ITSP.40.062 | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email5` | Mail server certificate is expired, untrusted or doesn't match the host | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email6` | No MTA-STS or DANE, so sending servers can't insist on encryption | CCCS ITSP.40.062, ITSP.40.065 | Recommended | 2.26 |
| `email7` | MTA-STS policy is in testing mode, unreachable, or doesn't list the MX hosts | CCCS ITSP.40.062 | Recommended | 2.26 |
| `email8` | DANE record doesn't match the mail server's certificate | CCCS ITSP.40.062, ITSP.40.065 | Recommended | 2.26 |
| `sys1` | Management interface exposed to the Internet | DSD-G Sys 4.1.2 | Required | 2.10 |
| `sys2` | End-of-life software visible | DSD-G Sys 1.2 | Required | 2.8 (live with 3.1) |
| `atr1` | Deprecated GC technology in use | DSD-H, DSD-G AppHost 2.1 | Required | 0.15 |
| `ra1` | Remote-access portal TLS below ITSP.40.062 | DSD-G RA 1.1 | Required | 2.24 |
| `ra2` | Remote-access product with a KEV-listed flaw or out of support | DSD-G RA 2.1, 3.3 | Required | 2.24 (live with 3.1) |
| `prn1` | Printer or multi-function device reachable from the Internet | DSD-G Print 4.1.8 | Required | 2.23 |

## Threat exposure

| Finding type | What it is | Source | Guidance entry | Work item |
|---|---|---|---|---|
| `cve` | A CVE matched to a service or web component's product and version | Port and service data, component inventory | `threat-cve` | 2.8 (enriched in 3.1) |
| `advisory` | A CCCS advisory or alert matched to the component inventory | CCCS advisory feed | `threat-advisory` | 3.3 |
| `cloud-storage-endpoint` | A cloud storage or hosting endpoint under a GC name (contents never read). It becomes `dns7` if it dangles | DNS (CNAME, IP) | `threat-cloud-storage-endpoint` | 2.10 |
| `certificate-expiring` | A served certificate that expires within 30 days. Once it has expired, `ssl10` (GC compliance) applies instead | `web-processor` (certificate inventory) | `threat-certificate-expiring` | 2.4 |
| `leaked-credential` | A GC account in breach data (identifier, source, date and hash only) | CCCS or an approved feed, after a PIA and legal opinion | `threat-leaked-credential` | 2.9* |
| `exposed-secret` | A secret in a public code repository that references GC domains | Public repository search | `threat-exposed-secret` | 2.9* |
| `untrusted-certificate` | A served chain containing a certificate from an untrusted CA (matched on issuer or subject `O=`). It moves to `gc-compliance` with the next `ssl` ID if TBS confirms it breaks Web 1.3 | `web-processor` | `threat-untrusted-certificate` | 2.25 |
| HackerOne report (`source=hackerone`) | A researcher report for an enrolled asset, already validated | HackerOne sync | `threat-hackerone` | 4.5 |
| Partner finding (`source=cccs` / `ssc`) | A finding from an unclassified CCCS or SSC extract | Partner connector | `threat-partner` | 2.11* |

Public repositories (2.12) are assets with an ownership classification, not findings.
