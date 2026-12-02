# Tracker → GC Continuous Threat Exposure Management (CTEM) Platform: Full-Stack Roadmap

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
- Reduce the dependency on Microsoft Defender EASM. Following the Enterprise Cyber Security Strategy ("leveraging existing tools where possible"), build on CCCS and SSC attack-surface data first, and fill the gaps with Tracker's own passive discovery.
- HackerOne: push scope, ingest reports as findings, sync status both ways, in support of each department's own vulnerability disclosure program.
- Feeds: CCCS advisories, CISA KEV + EPSS, leaked credentials (plus the existing CCCS DMARC data). Leaked credentials go live only after privacy and legal sign-off.
- Exec view: compliance scorecards, exposure and mean time to remediate (MTTR), department ranking and drill-down, briefing packs, and evidence for the Risk and Compliance Process (which replaced the Management Accountability Framework in June 2025).
- Remediation workflow: native in Tracker, plus integration with departmental IT service management (ITSM) tools. Departments keep remediation and risk-acceptance decisions; Tracker records, tracks and reports them.
- Discovery and detection are passive by default: public data, DNS, and the HTTPS requests Tracker already makes to public web endpoints. Two limited active checks are allowed, port and service scanning (2.13) and sensitive-artifact probing (2.14), under the guardrails stated in those items.

**Production facts that drive priorities**

- The EASM CVE import is suspended (`k8s/apps/overlays/production/import-easm-additional-findings-suspend-patch.yaml`), and the "Additional Findings" UI was removed (#7528).
- `domain-cleanup` is suspended in production.
- log4shell and spring4shell are not deployed.
- `findings-processor` never resolves findings.
- `findings-processor` and the EASM import both write to `additionalFindings` with different upsert keys, so they will collide.

---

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
| **CCCS (CSE)**                                             | Lead technical authority for IT security. Sensors; ObservationDeck, which summarizes "departmental IT assets and their vulnerabilities"; external threat-surface notifications; alerts and advisories; DMARC aggregate reports; domain takedowns with industry partners | Consume CCCS advisories and data, under a data-sharing agreement where needed. Refer active impersonation domains to CCCS. Don't duplicate CCCS services |
| **SSC**                                                    | Enterprise perimeter, email and network services; vulnerability scanning across SSC-managed assets; attack surface management (2026–27 plan); penetration testing; Cloud Guardrails validation                                                                          | Take in SSC scan and ASM results as a findings source, under a data-sharing agreement                                                                    |
| **Departmental privacy (ATIP) offices and legal services** | Privacy Impact Assessments (Directive on Privacy Practices 4.1.12), privacy protocols, legal opinions                                                                                                                                                                   | Required before leaked-credential data (2.9) and HackerOne researcher data (4.5) go live                                                                 |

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
| Custom and system tags, bulk tagging                                                                                                  | ✅ Good    | `api/src/tags/`, `updateDomainsByFilters`                                                                                                                                                                                   | —        |
| Role-based access control (RBAC): user / admin / owner / super_admin                                                                  | ✅ Good    | `api/src/access-control.js`                                                                                                                                                                                                 | —        |
| Government-wide read-only role for TBS execs                                                                                          | 🟡 Improve | Only super_admin sees everything                                                                                                                                                                                            | 1.3      |
| Unclaimed-asset attribution and inventory hygiene                                                                                     | 🟡 Improve | The "Unclaimed" org exists; `domain-cleanup` is suspended in prod                                                                                                                                                           | 0.6, 2.1 |
| Crown jewels / business context: criticality, service tier, mapping assets to the business services they support, data classification | ❌ Missing | Only the `highAvailability` hint exists; nothing feeds prioritization                                                                                                                                                       | 1.2      |
| Per-asset technical owner / contact                                                                                                   | ❌ Missing | Ownership is org-level only                                                                                                                                                                                                 | 1.2      |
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
| EASM seeding, import and labelling                                                                                                         | 🟡 Improve | Works today. Demote it to one optional source behind a source-agnostic ingest interface, next to CCCS and SSC data                                             | 0.2, 2.11     |
| Subdomain enumeration                                                                                                                      | 🟡 Improve | Findomain runs on demand for super admins only ("beta"); the frontend button is orphaned; move from running per-domain to per-org                              | 2.1           |
| WHOIS / RDAP                                                                                                                               | 🟡 Improve | `dns-scanner/ns_registrar.py` exists but `ENABLE_RDAP_LOOKUP=false` everywhere; no registrant/expiry fields; no UI                                             | 0.4           |
| DNS extras: CAA, MTA-STS, TLS-RPT, BIMI, DANE, full DNSSEC validation                                                                      | 🟡 Improve | DNSSEC is minimal, though it's a DSD-G DNS requirement. MTA-STS and DANE are CCCS recommendations. CAA, TLS-RPT and BIMI have no GC requirement                | 2.6           |
| Certificate inventory as assets (expiry calendar, issuer/CA mix, Entrust-style distrust events)                                            | 🟡 Improve | Collected per scan only; `hasEntrustCertificate` is a one-off flag                                                                                             | 2.4           |
| Software inventory → CPE → CVE matching (product/version per asset)                                                                        | 🟡 Improve | PHP only (`web-processor/php_detection.py`); CPE matching exists only in the suspended EASM import (`import-easm-additional-findings/clients/kusto_client.py`) | 2.8           |
| Scan history / change timeline per asset                                                                                                   | 🟡 Improve | Scans are stored, but the UI fetches only the latest (`limit: 1`)                                                                                              | 2.5           |
| Unified asset relationship graph (domain↔IP↔service↔cert↔cloud↔org) with a graph explorer view                                             | ❌ Missing | Only domains are assets; everything else hangs off scan results                                                                                                | 1.1, 2.3, 5.5 |
| IPs, ASN and geolocation as first-class assets                                                                                             | ❌ Missing | IPs are attributes of scans; ASN and geolocation come only from the suspended EASM data                                                                        | 2.3           |
| Continuous discovery with attribution confidence: passive DNS, reverse WHOIS, ASN/IP-range attribution, "why we think this is yours"       | ❌ Missing | Findomain on demand plus EASM; no confidence score or explanation. CCCS and SSC hold complementary attack-surface data                                         | 2.2, 2.11     |
| Internet-wide port/service fingerprinting from passive data (banner → product/version)                                                     | ❌ Missing | EASM only (suspended)                                                                                                                                          | 2.8, 2.13     |
| Native certificate transparency (CT) log monitoring                                                                                        | ❌ Missing | Only indirectly via Findomain                                                                                                                                  | 2.2           |
| Lookalike / typosquat domains: detection, defensive-registration recommendations (DSD-G DNS 1.3), referral of active impersonation to CCCS | ❌ Missing | —                                                                                                                                                              | 2.7           |
| Cloud-hosted assets: storage and hosting endpoints under GC names (S3 / Azure Blob / GCS / app hosting), found from DNS                    | ❌ Missing | Only takeover fingerprints mention cloud providers                                                                                                             | 2.10          |
| Exposed management interfaces (admin/login panels, RDP/SSH/DB) and dev/staging sites, from passive data (DSD-G Sys 4.1.2)                  | ❌ Missing | —                                                                                                                                                              | 2.10, 2.14    |
| Leaked credentials and secrets in public code repos                                                                                        | ❌ Missing | No feeds or secrets scanning anywhere in the repo                                                                                                              | 2.9           |
| End-of-life software detection                                                                                                             | ❌ Missing | No end-of-life data or finding type                                                                                                                            | 2.8, 3.1      |
| Public repository inventory by ownership (sanctioned, employee, vendor, unrelated)                                                         | ❌ Missing | No repository assets or classification                                                                                                                         | 2.12          |
| Active port and service scanning of approved assets                                                                                        | ❌ Missing | No Tracker-run port scanner                                                                                                                                    | 2.13          |
| Sensitive artifact and admin-panel probing (.env, API docs, backups, directory listings)                                                   | ❌ Missing | No path checks against web assets                                                                                                                              | 2.14          |

## Stage 3 — Prioritization (what to fix first)

| Capability                                                                                                                   | Label      | Evidence / gap                                                                                                                      | Work     |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------- |
| HTTPS/HSTS/TLS pass/fail per DSD-G Web and ITSP.40.062                                                                       | ✅ Good    | `web-processor`, `guidance/tags_*.json`, `scanSummaryCriteria.json`                                                                 | —        |
| DMARC/SPF/DKIM pass/fail and DMARC phases per DSD-G Email and ITSP.40.065                                                    | ✅ Good    | `dns-processor`                                                                                                                     | —        |
| Bilingual guidance tags with policy and technical links                                                                      | ✅ Good    | `guidance/`, `api/src/guidance-tag`                                                                                                 | —        |
| Regression detection                                                                                                         | ✅ Good    | `services/detect-decay`                                                                                                             | —        |
| Overall GC policy compliance verdict                                                                                         | 🟡 Improve | `status.policy` is vestigial (always `info`, set in `dns-processor/service.py`). It should be computed from DSD-G requirements only | 3.4      |
| ITSP.40.062 freshness                                                                                                        | 🟡 Improve | `tls-guidance.json` is a vendored copy with no sync                                                                                 | 3.5      |
| CVE severity (CVSS)                                                                                                          | 🟡 Improve | EASM-only, restricted to a "top 25" list, suspended in production                                                                   | 2.8, 3.1 |
| CCCS advisory → affected-asset mapping                                                                                       | 🟡 Improve | AL26-026 is hardcoded (`php_detection.py`, banner in `App.js`)                                                                      | 3.3      |
| Subdomain-takeover confidence                                                                                                | 🟡 Improve | Produced in prod, has no severity. Maps to the DSD-G DNS 2.2–2.3 rules on dangling records                                          | 0.3, 3.2 |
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
| Passive takeover validation                                                                                                                                | ✅ Good    | Gives confidence levels                                                                                                                                        | 0.3  |
| On-demand rescan                                                                                                                                           | 🟡 Improve | `requestScan` is web-only (no DNS/email); the live-results UI (`ScanDomain.js`, subscriptions) is orphaned; the only rate limit is the 30-minute pending guard | 0.5  |
| Risk acceptance and exception governance: reason, approver with delegated authority, expiry within 12 months, scheduled re-review; false-positive handling | 🟡 Improve | `ignoreCve` is super-admin only, per domain, with no reason, expiry or approver. Acceptance belongs to the department (DSM B.2.6.4)                            | 4.3  |
| Automatic fix verification and closure, with time-to-close evidence                                                                                        | ❌ Missing | `findings-processor` sets `status="active"` forever; EASM data is just overwritten                                                                             | 1.1  |
| Validation evidence from departmental, SSC and CCCS testing (penetration tests, SSC vulnerability scans) recorded against findings                         | ❌ Missing | No way to attach test results to a finding                                                                                                                     | 4.1  |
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
| Theme         | `theme/canada.js` raw colours, Noto Sans, 9 component overrides                                                                                                                 | No colour mode or semantic tokens; ~215 hard-coded `white`/`black`/`gray.N` props and 20 hex literals break dark mode | 0.8           |
| Roles         | Inline guards in `App.js`, `withSuperAdmin` per component; `IS_USER_SUPER_ADMIN` queried in 5 places                                                                            | No permission model to switch views by persona                                                                        | 0.8, 1.3      |
| Feature flags | `ABTestWrapper` ("inside user" sees variant B)                                                                                                                                  | A flag system in disguise                                                                                             | 1.7           |
| Dead code     | `AdditionalFindings.js`, `CveIgnorer.js`, `IgnoredCves.js`, `ScanDomain.js`, `SubdomainDiscoveryButton.js`, `graphql/subscriptions.js`                                          | Reusable for Exposures, Validation and Candidates                                                                     | 0.3, 0.5, 2.1 |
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

## B1. Unified Asset + Finding model (the keystone)

Most Missing items depend on this model. It is built in work item 1.1 and extended in Phase 2.

- **`assets`**

  - Typed documents: `domain`, `ip`, `certificate`, `service` (ip:port), `repository` (used by 2.12), `cloud_resource`, `lookalike_domain`.
  - Edges between assets (domain→ip, ip→service, domain→certificate) and from orgs to assets.
  - Today's `domains` become `type=domain` through `database-migration/`.
  - Criticality, owner and sector live on assets and claims.

- **`findings`**

  - One model for compliance failures, CVEs, takeovers, lookalikes, cloud endpoints, exposed management interfaces, leaked credentials, HackerOne reports, and CCCS/SSC findings.
  - Fields: `source`, `type`, `severity`, `confidence` (suspected, probable, confirmed), `evidence {host, url, port, proof}`, `riskScore`, `status` lifecycle, `assignee`, `dueDate`, `slaClass`, `acceptance {reason, approver, approverAuthority, expiry}`, `validation {source, result, evidence, at}`, `firstSeen` / `lastSeen` / `resolvedAt`, `externalRefs` (H1 report ID, ITSM ticket, CCCS referral).

- **Findings bus**

  - `scanners/findings-processor` stays the generic `scans.findings.*` sink. It already deduplicates and tracks `firstSeen` / `lastSeen` / `occurrenceCount`.
  - Every new detector and feed publishes there, including the CCCS, SSC and EASM ingest connectors.

- **Enrichment stage** (a new NATS service): adds NVD, KEV, EPSS and CCCS advisory data, then computes the risk score.
- **Event stream**: lifecycle changes publish `findings.events.*`. Notify alerts, webhooks, ITSM connectors and the "what changed" feed all subscribe to it.
- **Rollups**: `services/summaries` extends `organizationSummaries` / `chartSummaries` with exposure, MTTR and SLA metrics. Exec screens read these precomputed rollups and never aggregate in the browser.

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
| Shell    | `AppShell`, `SideNav`, `TopBar`, `ScopeSwitcher`, `CommandPalette` (Ctrl+K / ⌘K), `PageHeader`, `Breadcrumbs`                                                                                                                                       |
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
│ ▸ GC overview · Departments · Sectors · Policy · Advisories · Reports    │
│ ─────────  │                                                             │
│ ▸ Admin (super admin)                                                    │
└────────────┴─────────────────────────────────────────────────────────────┘
```

- **Scope switcher.** Lists the user's orgs and "All my orgs". Exec roles also get "Government of Canada" and sectors.
- **Scope in the URL** (`/o/:orgSlug/...`, `/gc/...`) so links can be shared.
- **Exec and operator are separate route trees.** Users with both roles move between them through the sidebar.
- **Permissions.** `app/routes.js` route config with `requires: ['org:read'|'org:admin'|'gc:read'|'super_admin']`, plus a `usePermissions()` / `can()` hook backed by one current-user query that returns roles per org.

  - This replaces the inline guards in `App.js`, the `PrivatePage` conditions and `withSuperAdmin`.
  - The API stays the source of truth: every resolver still checks permissions in `api/src/access-control.js`, and `can()` only decides what the UI shows.

## B5. Frontend code organization

- **Feature folders.** `src/features/{exposures,assets,compliance,dmarc,changes,validation,reports,exec,org-settings,admin}/`, each with `pages/`, `components/`, `hooks/` and `graphql.js`.

  - Shared UI goes in `src/components/ui/`.
  - `guidance/` moves into `features/assets/` (the asset detail page) and `features/compliance/` (guidance tag content).

- **Data hooks.** `useAssets(filters)`, `useAsset(id)`, `useFindings(filters)`, `useOrgSummary(org, range)`, `useGcScorecards()` and so on, wrapping `useQuery` and `useApolloToast`.

  - Queries are split by feature and built from shared fragments (`DomainStatusFields`, `SummaryFields`, `FindingFields`).
  - The history logic duplicated in `LandingPageSummaries.js` and `OrganizationDetails.js` becomes `useHistoricalSummaries()`.

- **Feature flags.** `useFlag('exposures-v1')` replaces `ABTestWrapper`. Flags come from API config, and the "inside user" setting becomes the beta-features flag. Every new screen ships behind a flag.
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

---

# Part C — Screens and the work that feeds them

## C1. Exec view (`/gc/*`): government-wide, read-only

**Design:**

- Comfortable density, large numbers, few colours.
- Every chart has a "view as table" option.
- Print and PDF styles for briefings.
- Every number drills down: GC → sector → department → asset.

| Screen                       | Content                                                                                                                                                                                                                                        | Available on existing data                                                                    | Full version needs                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **GC Overview**              | KPI row: HTTPS / TLS / DMARC-enforce compliance vs. targets, open criticals, MTTR, SLA %, assets monitored, new assets (30 days). Compliance trend. Top 10 departments by open criticals. Active advisories with affected-department counts    | Compliance KPIs and trends (`LANDING_PAGE_SUMMARIES`, `GET_HISTORICAL_CHART_SUMMARIES`) — 1.6 | Exposure, MTTR, SLA — 5.1; advisories — 3.3; new assets — 2.5 |
| **Department scorecards**    | Sortable ranking (compliance per control, exposure score, criticals, MTTR, SLA %, trend sparkline); department × control heatmap; filter by sector or PSD/PGS scope                                                                            | Compliance columns via the server-side aggregate — 1.5                                        | Exposure / MTTR / SLA columns — 5.1, 5.2                      |
| **Department detail**        | Same KPIs for one department, trends, its 10 worst assets, link to its operator view (read-only)                                                                                                                                               | `ORG_DETAILS_PAGE`, `GET_HISTORICAL_ORG_SUMMARIES` — 1.6                                      | Worst assets by risk — 3.2                                    |
| **Sector view**              | Rollups by sector or portfolio                                                                                                                                                                                                                 | —                                                                                             | Sector taxonomy 1.2 → 5.2                                     |
| **Policy compliance**        | DSD Appendix G common configurations (web sites, email, DNS, system management) and the CCCS guidance they cite: % compliant per requirement, gap to target, most common failing guidance tags. CCCS-only recommendations are shown separately | `ORG_NEGATIVE_FINDINGS`, `chartSummaries` — 1.6                                               | Real policy verdict — 3.4                                     |
| **Threat & advisory impact** | Per CCCS advisory, KEV entry or major CVE: affected departments and assets, remediation progress over time (CSEMP government-wide impact assessment)                                                                                           | —                                                                                             | 3.1, 3.3                                                      |
| **Reports**                  | Briefing packs and Risk and Compliance Process evidence (PDF/CSV), scheduled monthly snapshot                                                                                                                                                  | Existing super-admin CSVs                                                                     | 5.3, 5.4                                                      |

## C2. Operator view (`/o/:orgSlug/*`): department security operators

**Design:**

- Compact density, tables first.
- Keyboard triage: `j`/`k` to move between rows, `x` to select, `a` to assign, `e` to open, `/` to filter.
- The detail drawer opens beside the table so operators keep their place.
- Dark mode is first-class.
- Admin-only actions are gated with `can('org:admin')`.

| Screen                   | Content                                                                                                                                                                                                                                                                                                                                | Available on existing data                                                                            | Full version needs                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**             | My queue, SLA breaches this week, new exposures since last visit, compliance KPI tiles, recent changes, scan health, watched assets                                                                                                                                                                                                    | Compliance tiles from `TieredSummaries` data — 1.4                                                    | Queue — 1.1; SLA — 4.2; changes — 2.5; scan health — 0.9                                                                        |
| **Exposures**            | Ranked table: risk, severity, type, asset, source (scanner, CCCS, SSC, EASM, HackerOne, feed), KEV/EPSS badges, status, assignee, due date, first and last seen. Saved views. Bulk assign / status / request acceptance / ticket / rescan. Drawer with evidence, guidance, timeline, comments, tickets, H1 report, validation evidence | Takeover findings — 0.3                                                                               | Lifecycle 1.1 · risk 3.2 · KEV/EPSS 3.1 · workflow 4.2 · acceptance 4.3 · tickets 4.4 · H1 4.5 · guidance 4.6 · saved views 5.4 |
| **Assets**               | Inventory table with an asset-type facet; columns for per-control status, risk, asset state, tags, criticality, owner, last scan; bulk edit. Candidates sub-view                                                                                                                                                                       | Domains via `PAGINATED_ORG_DOMAINS`, `UPDATE_DOMAINS_BY_FILTERS` — 1.4                                | Criticality/owner 1.2 · candidates 2.1/2.2 · IP 2.3 · certs 2.4 · lookalikes 2.7 · cloud 2.10                                   |
| **Asset detail**         | Header: risk, criticality, owner, asset state, rescan, watch. Tabs: Overview · Exposures · Web/TLS · Email/DNS · Certificates · Network · Registration (WHOIS) · DMARC · History                                                                                                                                                       | Web/TLS, Email/DNS and DMARC tabs re-host existing `guidance/*` components — 1.4                      | Exposures 0.3/1.1 · Registration 0.4 · Certificates 2.4 · Network 2.3/2.8 · History 2.5 · DNS extras 2.6                        |
| **Compliance**           | Control-by-control view (HTTPS, HSTS, TLS protocols, ciphers, curves, certificates, SPF, DKIM, DMARC phase): pass/fail counts, failing assets, guidance, trend                                                                                                                                                                         | `TieredSummaries`, `HistoricalSummariesGraph`, `AggregatedGuidanceSummary`, `DmarcPhaseStepper` — 1.4 | Policy verdict — 3.4                                                                                                            |
| **Email / DMARC**        | Domain summary table and per-domain report                                                                                                                                                                                                                                                                                             | `DmarcByDomainPage.js`, `DmarcReportPage.js` (split into hook + presentational parts) — 1.4           | —                                                                                                                               |
| **Changes**              | Feed of new assets, ports, certificate and technology changes, regressions, new CVEs; filterable and subscribable                                                                                                                                                                                                                      | —                                                                                                     | 2.5                                                                                                                             |
| **Validation**           | Rescan requests with live status; validation evidence attached from departmental, SSC and CCCS testing; results history                                                                                                                                                                                                                | Revived `ScanDomain.js`, `subscriptions.js` — 0.5                                                     | 4.1                                                                                                                             |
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
| 0.2  | Resolve `additionalFindings` collision / EASM decision                     | —                                     |  ✓   |    ✓     |     |      |          |
| 0.4  | WHOIS / RDAP                                                               | DSD-G DNS 1.1–1.4                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 0.5  | DNS/email on-demand rescan with live status                                | PSD 4.3.1                             |      |    ✓     |  ✓  |      |    ✓     |
| 0.6  | Re-enable domain cleanup                                                   | —                                     |      |    ✓     |     |      |          |
| 0.7  | Retire log4shell / spring4shell                                            | —                                     |      |    ✓     |     |      |          |
| 0.8  | UI foundations: tokens, dark mode, components, shell, `can()`              | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 0.9  | Scanner platform health                                                    | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 1.1  | Asset + Finding model, lifecycle, auto-resolve                             | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 1.2  | Criticality, owner, sector taxonomy                                        | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 1.3  | `gc_viewer` role                                                           | PSD 4.3.1–4.3.2                       |  ✓   |          |  ✓  |  ✓   |          |
| 1.4  | Operator view on existing data                                             | PSD 4.3.1                             |      |          |  ✓  |      |    ✓     |
| 1.5  | Server-side GC/department compliance aggregates                            | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |          |
| 1.6  | Exec view on existing data                                                 | PSD 4.3.1–4.3.2                       |      |          |     |  ✓   |          |
| 1.7  | Feature flags and data-driven banners                                      | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |
| 2.1  | Scheduled subdomain enumeration, candidate review, registry reconciliation | ECSS 2.3.1, DSD-G DNS 1.1             |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.2  | CT log monitor + attribution confidence                                    | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.3  | IP / ASN / geolocation assets                                              | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.4  | Certificate inventory                                                      | DSD-G Web                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.5  | Scan history, diffs and "what changed"                                     | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.6  | DNS extras (DNSSEC; CCCS-recommended and informational records)            | DSD-G DNS 3.1, CCCS guidance          |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.7  | Lookalike / typosquat detection and CCCS referral                          | DSD-G DNS 1.3                         |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.8  | Passive ports, service and technology fingerprints → CVE                   | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.9  | Leaked credentials and secrets feed (after PIA and legal sign-off)         | ECSS 2.3.1, Privacy Act               |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.10 | Passive cloud-endpoint and management-interface detection                  | DSD-G Sys 4.1.2, DSD-G DNS 2.2        |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.11 | CCCS, SSC and EASM as findings sources                                     | ECSS 2.3.1                            |      |    ✓     |     |      |    ✓     |
| 2.12 | Public repository inventory                                                | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
| 2.13 | Active port and service scanning                                           | To confirm                            |  ✓   |    ✓     |  ✓  |      |    ✓     |
| 2.14 | Sensitive artifact and admin-panel probing                                 | DSD-G Sys 4.1.2; otherwise to confirm |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |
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
| 5.2  | Ranking, sector view, heatmap, peer benchmarking                           | PSD 4.3.1                             |      |    ✓     |  ✓  |  ✓   |          |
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

### 0.2 Resolve the `additionalFindings` collision; decide EASM's future

- **Data:** stop the EASM import (upsert on `{domain}`) and `findings-processor` (upsert on a hash key) from overwriting each other. Interim fix: give each its own collection or document type. Final home: `findings` (1.1).
- **Pipeline:** decide whether the EASM import stays suspended or resumes on a separate document type until 2.11. Record the decision.

### 0.4 WHOIS / RDAP

- **Basis:** DSD-G DNS 1.1–1.4 (register domains, de-register those no longer needed). Expiring and orphaned registrations are the signal.
- **Pipeline:** set `ENABLE_RDAP_LOOKUP` in the staging, then production, overlays. Extend `dns-scanner/ns_registrar.py` to keep registrar, creation/expiry dates, status codes and nameservers.
- **Data:** a `registration` sub-document on the DNS scan result. It moves to the asset in 2.3.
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
  - Route config with `can()`; `useApolloToast`.
  - jest-axe in CI.
  - Start the feature-folder move (B5).

- **API:** the current-user query returns roles per affiliated org and a `preferences { colorMode }` field.
- **Data:** `users.preferences`.

### 0.9 Scanner platform health

- **Basis:** —
- **Pipeline:**

  - Retries and dead-letter handling for the scanner NATS subjects.
  - Per-scanner run metrics: last run, failures and queue depth.

- **Data:** scan-run records.
- **API:** a platform health query for super admins, and a per-org scan-health field.
- **FE Operator:** feeds the "scan health" tile on Overview.
- **FE Admin:** a platform health screen.

## Phase 1 — Foundations: model, roles, and both views on existing data

### 1.1 Asset + Finding model, lifecycle and auto-resolve

- **Data:**

  - New `assets` and `findings` collections plus asset-to-asset edges (B1).
  - Each finding keeps its detector, evidence and asset reference, so a false-positive event can carry them.
  - Migrate `domains` → `assets(type=domain)`, keeping `_key` values so existing claims and edges still resolve.
  - Migrate takeover findings and the active `ignoredCves`.

- **Pipeline:**

  - `findings-processor` writes to `findings`.
  - Every scan run publishes the set of checks it ran. Findings not reproduced by a run that covered them move to `resolved` with `resolvedAt`, which gives fix verification.
  - Publishes `findings.events.*`.
  - When a user sets a finding to false positive, publishes a `findings.events.false_positive` event carrying detector, evidence and asset.

- **API:**

  - `Finding` type; `findings(filters, orderBy)` on Org, Asset and the root (super admin).
  - `updateFindingStatus` (open, in progress, false positive), audit-logged.
  - `FindingFilter` input reused by every screen.
  - A super-admin query that counts false positives by detector.

- **FE Operator:**

  - Exposures table on `findings`.
  - Status column and a lifecycle timeline in `DetailDrawer`.
  - Asset detail Exposures tab switches to the new query.
  - Overview "My queue" shell.

- **FE Admin:** a super-admin "False positives by detector" view for detector review. Tracker does no automatic detector tuning; detector owners review the counts and decide.

### 1.2 Criticality, owner and sector taxonomy

- **Data:**

  - `criticality` (tier 1–4) and `owner` (user or contact) on claims.
  - `businessService` and `dataClassification` on assets.
  - A controlled `sectors` collection with portfolio and sector levels, and an org → sector edge that replaces the free-text `sector`.

- **Pipeline:** `services/summaries` adds sector to `organizationSummaries` keys.
- **API:**

  - Fields and filters.
  - Bulk mutations extend `updateDomainsByFilters` / `updateDomainsByDomainIds`.
  - Super-admin sector management.

- **FE Operator:** Criticality and Owner columns, bulk edit, and asset header fields; Org settings shows the org's sector.
- **FE Exec:** sector filter on Department scorecards.
- **FE Admin:** sector taxonomy editor.
- **Asset scoping model:** a rework of `assetState` on the claim edge (`api/src/enums/asset-state.js`).

  - Split the single enum into three fields:

    - Confirmation: `confirmed`, `candidate`, `requires-investigation`, `rejected`.
    - Scope: `in-scope`, `monitor-only`, `out-of-scope`.
    - Owner type: `self`, `third-party`, `vendor`, `shared`.

  - Store reviewer, reason and state-changed-at.
  - Add `vendor {name, contact, contractRef}` for third-party and vendor assets, linked to the CVD enrollment in 4.5.
  - Define one shared scope policy. For each scope and owner type, it states whether an asset is scanned, risk-scored, and counted in department and GC rollups. Apply it in one shared place (the loaders and `services/summaries`). It lands before 1.5.
  - Add a department-declared compensating-control field per asset (WAF/CDN or other). 3.2 uses it as an override.
  - Default new discovered assets to `candidate`.
  - Migrate existing values:

    - `approved` → `confirmed` + `in-scope` + `self`.
    - `dependency` → `confirmed` + `in-scope` + `third-party`.
    - `monitor-only` → `confirmed` + `monitor-only`.
    - `candidate` → `candidate`.
    - `requires-investigation` → `requires-investigation`.

  - Sequence this with the 1.1 `domains` → `assets` migration, because state lives on the claim edge.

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
  - Compliance; Email/DMARC (split `DmarcReportPage.js`); Reports.
  - Org settings moved from `admin/AdminPanel.js` (users, tags, CVD, audit log).
  - Old-URL redirects (B6).

### 1.5 Server-side GC / department compliance aggregates

- **Pipeline:** `services/summaries` writes a per-day, per-org rollup row: each control's pass %, DMARC phase mix, domain count and sector. It also writes per-org coverage columns: asset counts by confirmation state, percent of candidates unreviewed, percent of assets with criticality or owner set, and the registry reconciliation result (from 2.1, empty until then). The first version may show asset counts only.
- **Data:** an `organizationSummaries` extension, or a new `orgScorecards` collection.
- **API:**

  - `gcScorecards(scope: all|verified|psd|pgs, sector, orderBy, period)`, for `gc:read` users.
  - `gcSummary(period)` wraps today's `findChartSummaries`.
  - Agents of Parliament are labelled and can be excluded, because PSD 4.3.1 monitoring doesn't apply to them (PSD 6.4.3).

- **FE Exec:** the coverage columns on Department scorecards, and a coverage KPI on GC Overview.

### 1.6 Exec view on existing data

- **FE Exec:**

  - GC Overview with compliance KPIs and trends.
  - Department scorecards with ranking and heatmap (from 1.5).
  - Department detail; Policy compliance (from `ORG_NEGATIVE_FINDINGS` and `chartSummaries`).
  - Print/PDF styles.
  - Exposure widgets show an "available later" empty state until 5.1.

### 1.7 Feature flags and data-driven banners

- **Data:** `featureFlags` (key, audience: all / inside users / orgs / roles) and `banners` (bilingual text, severity, audience, start and end dates, optional advisory link) collections.
- **API:** `flags` and `activeBanners` queries; super-admin mutations to manage both.
- **FE:** `useFlag()` replaces `ABTestWrapper`; banners in `App.js` (including AL26-026) render from `activeBanners`; an Admin screen to manage both.

## Phase 2 — Discovery: build on CCCS and SSC data, fill the gaps

Following ECSS 2.3.1 ("leveraging existing tools where possible"), each discovery item first checks what CCCS (ObservationDeck, threat-surface notifications) and SSC (attack surface management, vulnerability scanning) can share through 2.11. Tracker's own passive collection fills the gaps. Every method in this phase is passive except 2.13 and 2.14, which follow their own guardrails. Passive methods use public data, DNS, and the HTTPS requests Tracker already makes to public web endpoints.

### 2.1 Scheduled subdomain enumeration, candidate review and registry reconciliation

- **Basis:** ECSS 2.3.1; DSD-G DNS 1.1 (register all GC domains and subdomains in the Central Domain Registry Service).
- **Pipeline:**

  - A cronjob runs `scanners/domain-discovery` (Findomain) for verified orgs' apexes. New names are claimed as `assetState=candidate` instead of `approved`.
  - A reconciliation job compares Tracker's inventory with the Central Domain Registry Service, once access is agreed (see open items), and flags names missing from either side.

- **Data:** `discovery {source, firstSeen, evidence, origin}` on the claim, where `origin` is department-declared, tbs-discovered or partner; `registry {listed, checkedAt}`. This only adds the flag; it adds no new central enumeration job.
- **API:** `candidates` connection; `reviewCandidates(ids, decision: approve|reject|dependency)`; `requestDiscovery` opened to org admins; a "not in registry" filter.
- **FE Operator:** Assets → Candidates sub-view with bulk approve/reject (reviving `SubdomainDiscoveryButton.js`), a badge count in the nav, and a "Not in registry" saved view. The Assets view also gets an "origin" filter.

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

- **Data:** `assets(type=ip)` and edges.
- **API:** an `Asset` interface with `DomainAsset` and `IpAsset`; `Asset.related(types)`; an asset-type filter.
- **FE Operator:** asset-type facet on Assets; Network tab (IPs, ASN, provider, geolocation); an IP detail page listing the domains on it.

### 2.4 Certificate inventory

- **Basis:** DSD-G Web 1.3 (certificates follow the GC recommendations for TLS server certificates) and ITSP.40.111 algorithms.
- **Pipeline:** `web-processor` upserts `certificate` assets (fingerprint key) and domain→certificate edges, and emits findings for expiring, weak or distrusted certificates. This generalizes `hasEntrustCertificate`.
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

- **Pipeline:** `dns-scanner` adds CAA, MTA-STS, TLS-RPT, BIMI, DANE/TLSA and full DNSSEC validation; `dns-processor` maps them to guidance tags with a `requirementLevel` (required / recommended / informational).
- **Data:** new fields on DNS results; new `guidance/tags_*.json` entries carrying the requirement level and source clause.
- **API:** fields on `DnsScan`; `requirementLevel` on guidance tags.
- **FE Operator:** extra rows in the Email/DNS tab, grouped by requirement level. DNSSEC becomes a Compliance control.

### 2.7 Lookalike / typosquat detection and CCCS referral

- **Basis:** DSD-G DNS 1.3 ("Review adjacent domain names and register them as appropriate to reduce the risk of phishing or domain squatting"). CCCS handles takedowns of impersonating domains with its industry partners.
- **Pipeline:**

  - A new `lookalike-scanner` generates permutations of department apexes (dnstwist-style) and checks them passively for registration, DNS, MX and web activity.
  - It also matches CT names (from 2.2).
  - It publishes `lookalike` findings with two outcomes: "unregistered: consider defensive registration" and "registered by a third party with live MX or web: refer to CCCS".

- **Data:** `assets(type=lookalike_domain)`, linked to the impersonated asset, with a `cccsReferral {status, referredAt, reference}` field.
- **API:** lookalike fields and a `referToCccs` mutation, which records the referral and sends it through the agreed CCCS reporting channel.
- **FE Operator:** lookalike asset type, a "Lookalike domains" saved view, a Refer-to-CCCS action, and referral status in the drawer.
- **FE Exec:** a "live lookalikes with MX" count per department.

### 2.8 Passive ports, service and technology fingerprints → CVE

- **Basis:** ECSS 2.3.1. Ports and services come from CCCS or SSC data (through 2.11), a commercial passive dataset, or Tracker's own active scanner (2.13).
- **Pipeline:**

  - A data ingest (CCCS or SSC data through 2.11, a commercial passive dataset, or the 2.13 scanner; source to be chosen, see open items) produces `service` assets (ip:port, banner, product, version, CPE).
  - `web-processor`'s technology detection generalizes from PHP to a fingerprint library.
  - CPE → CVE matching moves out of the suspended EASM `kusto_client.py` into a shared matcher.
  - It publishes `cve` findings, and passes open-port data to 2.10 for `exposed-management-interface` findings.
  - It also publishes `end-of-life` findings, fed by the end-of-life data in 3.1.

- **API:** `ServiceAsset`; `Asset.technologies`; CVE finding fields (CVSS, CWE, match confidence).
- **FE Operator:** Network tab ports and services; a Technologies section in asset Overview; CVE findings in Exposures (replacing the "SPIN Top 25" tag).

### 2.9 Leaked credentials and secrets feed

- **Basis:** ECSS 2.3.1. Credentials tied to named employees are personal information under the Privacy Act (s.3), and collecting them must relate directly to an operating program (s.4).
- **Gates before go-live:**

  - A Privacy Impact Assessment, or a privacy protocol for non-administrative use (Directive on Privacy Practices 4.1.12–4.1.13), with the personal information bank updated.
  - A legal opinion on sourcing, in particular whether acquiring breach data raises Criminal Code s.342.1(1)(d).
  - CCCS as the preferred source, so that Tracker relays CCCS threat intelligence rather than buying dark-web data.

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

  - Identify cloud-hosted resources from CNAMEs and IPs (S3, Azure Blob, GCS, app hosting) as `cloud_resource` assets. Tracker records the endpoint only and never reads or lists its contents.
  - Passive data from 2.8, and the pages Tracker already fetches over HTTPS, flag management interfaces (admin/login panels, RDP/SSH/database ports) and dev/staging hostnames.
  - Exposed management interface data can also come from 2.13 and 2.14.

- **API:** `CloudResourceAsset`, plus `cloud-storage-endpoint` and `exposed-management-interface` finding types.
- **FE Operator:** cloud asset type, an "Exposed management interfaces" saved view, and a "Request validation" action that asks the department to confirm through its own testing (4.1).

### 2.11 CCCS, SSC and EASM as findings sources

- **Basis:** ECSS 2.3.1 ("leveraging existing tools where possible").
- **Pipeline:**

  - Ingest connectors for CCCS data (for example ObservationDeck and threat-surface notifications) and SSC results (attack surface management, vulnerability scans), under data-sharing agreements. Each publishes onto `scans.findings.*` and discovery candidates with its own `source`.
  - `import-easm-additional-findings` and `add-easm-assets-to-tracker` do the same with source `easm`, instead of writing to the database directly. Unsuspend behind a config flag.

- **Data:** `findings.source` values `cccs`, `ssc` and `easm`; `sourceAgreements` (partner, agreement reference, data scope, review date).
- **FE Operator:** the source facet shows CCCS, SSC and EASM alongside Tracker's own detections.
- **FE Admin:** source agreement status and last successful ingest per source.

### 2.12 Public repository inventory

- **Basis:** ECSS 2.3.1.
- **Pipeline:** find public code repositories that reference GC domains or org names. Classify each as sanctioned, employee-created, vendor-owned or unrelated third party. Secrets found in these repositories stay in 2.9.
- **Data:** `assets(type=repository)` with a classification and a linked org.
- **API:** repository asset fields and a classification filter.
- **FE Operator:** a Repositories saved view with a classification facet.
- **FE Exec:** count of non-sanctioned public repositories per department.
- **Privacy:** the employee-created class may involve personal information. It needs a privacy check before go-live (see open items). The 2.9 PIA does not gate this item, because it covers secrets and leaked credentials only.

### 2.13 Active port and service scanning

- **Basis:** to confirm. This reverses the passive-only rule for this item only.
- **Pipeline:**

  - A new `port-scanner` service does TCP connect checks and banner grabs on a defined port list. It scans claimed assets in state approved (`confirmed` and `in-scope` after 1.2).
  - Proposed guardrails: rate limits, published source IPs, an identifying user agent or banner request, no authentication attempts, no exploit payloads, and department notification and opt-out (see open items).
  - It publishes `service` assets (ip:port, banner, product, version, CPE), and passes open-port data to 2.8 and 2.10.

- **Data:** `assets(type=service)`; a `scanPolicy` per org.
- **API:** `ServiceAsset` fields; scan policy settings for org admins.
- **FE Operator:** Network tab ports and services; Org settings shows the scan policy and opt-out.

### 2.14 Sensitive artifact and admin-panel probing

- **Basis:** DSD-G Sys 4.1.2 for management interfaces; otherwise to confirm. This reverses the passive-only rule for this item only.
- **Pipeline:**

  - A new `artifact-prober` service sends limited GET/HEAD requests to a fixed list of well-known paths on approved web assets: `.env`, `.git`, config and backup files, Swagger/OpenAPI docs, debug endpoints, directory listings, and admin or login panels.
  - It follows the same guardrails as 2.13.
  - It is evidence-first: record host, URL, status and a short redacted proof. Never store full file contents or any secret value found.
  - It publishes `exposed-artifact` and `exposed-management-interface` findings.
  - This is path checking, not DAST: no crawling, no input fuzzing, no authentication.

- **Data:** the new finding types, with evidence and confidence.
- **API:** finding fields.
- **FE Operator:** an "Exposed artifacts" saved view, and evidence in the drawer.
- **FE Exec:** count of exposed artifacts per department.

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

  - Enrichment computes `riskScore`: severity × exploitability (KEV/EPSS) × criticality (1.2) × reachability.
  - The model is versioned and documented in EN and FR.
  - Scores recompute when the criticality of an asset changes.
  - Compliance failures become scored findings too, so there is one queue.
  - Reachability includes a passive CDN/WAF detection factor (from CNAMEs and response headers). The department-declared compensating-control field from 1.2 overrides it. Detection may only lower the weight of a finding, never suppress it, because passive detection can miss controls.

- **Data:** `findings.riskScore`, `findings.riskFactors[]`, and an asset-level `riskScore` (max or aggregate of its findings).
- **API:** order by `riskScore`; `riskFactors` explanation; `Asset.riskScore`.
- **FE Operator:** `RiskScore` column (default sort), a "why this score" breakdown in the drawer that shows the reachability factor, asset header risk, and an Assets risk column.
- **FE Exec:** department exposure score; worst assets per department.

### 3.3 CCCS advisories as data

- **Basis:** CSEMP, under which TBS OCIO assesses the government-wide impact of vulnerabilities, and PSD 4.4.17 for any resulting CIO direction. CCCS issues the advisories; Tracker maps them to affected assets.
- **Pipeline:** an advisory ingest (CCCS advisories and alerts) parses affected products and versions and matches them against the technology inventory (2.8). This generalizes the hardcoded AL26-026 logic in `php_detection.py`. It publishes `advisory` findings and can create a banner (1.7).
- **Data:** `advisories` collection (bilingual title, ID, date, products, link) with advisory→finding edges.
- **API:** `advisories(active)` with affected-asset and department counts; `Advisory.affectedAssets` (scoped by permission).
- **FE Exec:** Threat & advisory impact screen and Overview widget.
- **FE Operator:** advisory badge on findings, plus an org-scoped advisory banner and page.

### 3.4 Real policy compliance verdict

- **Basis:** DSD Appendix G requirements, monitored under PSD 4.3.1.
- **Pipeline:** `services/summaries` (or the processors) compute `status.policy` only from guidance tags whose `requirementLevel` is `required` (from 2.6), i.e. the DSD-G Web, Email, DNS and Sys clauses. This replaces the vestigial `info` set in `dns-processor/service.py`. CCCS-only recommendations count toward a separate "recommended practices" score, never the policy verdict.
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

  - SSC and CCCS results arrive through the 2.11 connectors and attach to matching findings.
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

  - `findings.acceptance {reason, compensatingControls, requestedBy, approvedBy, approverAuthority, expiresAt}`, with `expiresAt` at most 12 months out. Migrate `ignoredCves` into it.
  - A `riskAuthority` flag on affiliations, set by the org owner to record who holds delegated authority.

- **Pipeline:** an expiry job reopens expired acceptances and notifies owners.
- **API:**

  - `requestAcceptance` (org members) and `approveAcceptance` (only users with `riskAuthority` in that org; an approver can't approve their own request).
  - `gc_viewer` and super admins can't approve.
  - Retire `ignoreCve` / `unignoreCve` after migration.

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
- **Data / Pipeline:** new bilingual guidance entries in `guidance/` for each finding type (takeover, lookalike, exposed management interface, cloud storage endpoint, CVE, leaked credential, expiring certificate), loaded by `services/guidance/guidance.py`.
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
- **Pipeline:** `services/summaries` computes daily per org, sector and GC: open findings by severity, KEV count, MTTR by severity (from `firstSeen` → `resolvedAt`), SLA compliance %, and accepted-risk count.
- **Data:** extends the 1.5 rollup rows.
- **API:** `gcSummary` / `gcScorecards` / `Organization.exposureSummary` gain exposure fields and history.
- **FE Exec:** GC Overview exposure, MTTR and SLA KPIs and trends; scorecard columns.
- **FE Operator:** Overview exposure and SLA tiles; org trend.

### 5.2 Ranking, sector view, heatmap, peer benchmarking

- **Pipeline:** sector-level rollups and percentiles by department size band. Peer bands are also normalized for criticality mix and onboarding completeness (from 1.5).
- **API:** `sectorScorecards`; peer percentile fields.
- **FE Exec:** Sector view, department × control heatmap with exposure, "vs. peers" indicators.
- **FE Operator (dept exec mode):** the org's percentile against peers.

### 5.3 Briefing packs and Risk and Compliance Process evidence

- **Basis:** PSD 4.3.1–4.3.2. The Management Accountability Framework was replaced in June 2025 by the Risk and Compliance Process (RCP), which covers "security" and "technology" among its areas of focus. RCP is attested by deputy heads, and organizations aren't required to send it to TBS, so Tracker supplies evidence that departments can use in their attestations.
- **Pipeline:** server-side rendering of PDF and CSV packs, plus a monthly snapshot job.
- **API:** `generateReport(type: BRIEFING|RCP_EVIDENCE|ORG, scope, period)` returns a download URL; audit-logged. RCP evidence for an org can be generated by that org's members; GC briefing packs by `gc:read` users.
- **FE Exec:** Reports screen with briefing pack previews.
- **FE Operator:** an org report pack and an RCP evidence pack in Reports.

### 5.4 Saved views, query language, dashboards, scheduled reports

- **Data:** `savedViews` (owner, scope, filter JSON, shared flag); `dashboards`; `reportSchedules`.
- **Pipeline:** a scheduled-report runner (Notify email with a link).
- **API:** CRUD for views, dashboards and schedules; a filter query language parsed server-side into the existing filter inputs.
- **Scoping campaigns:** a saved view may be marked as a campaign, which is a review or scan target defined by asset state, criticality and tags.
- **FE (both):** `SavedViews` in every table, a query bar in `FilterBar`, the `CommandPalette`, custom dashboards built from `KpiTile` / `TrendChart` widgets, and report scheduling.

### 5.5 Asset graph explorer and attack-path analysis

- **Pipeline:** a graph job over asset edges and findings identifies chokepoints, for example one IP or certificate shared by many exposed assets, or a takeover-prone CNAME target.
- **API:** `Asset.graph(depth)`; `chokepoints(scope)`.
- **FE Operator:** a graph explorer tab on assets, plus "Fix this to clear N exposures" suggestions in Exposures.
- **FE Exec:** a top GC-wide chokepoints widget.

---

## Quality bars (all work items)

- **Accessibility (WCAG 2.1 AA) in both themes.**

  - Contrast checked for every semantic token pair.
  - Visible focus rings.
  - Real `<table>` markup with sortable headers announced to screen readers.
  - Charts have a table alternative and a text summary.

- **EN/FR.**

  - Every string goes through Lingui, including new guidance and Notify templates.
  - Layouts leave room for French text that runs about 30% longer.
  - Enum values are never translated; hard-coded English `aria-label`s are fixed.

- **Security and privacy.**

  - The API enforces every permission. `can()` only controls what the UI shows.
  - Sensitive finding types (2.9) are restricted and audit-logged.
  - Privacy Impact Assessments are complete before leaked-credential data (2.9) or HackerOne researcher data (4.5) is ingested.
  - Detection is passive except 2.13 and 2.14, which follow their guardrails. Tracker sends no exploit payloads, makes no authentication attempts, does not store retrieved file contents or secret values, and does not read or list cloud storage contents.
  - API tokens and webhook secrets are hashed.

- **Performance.**

  - Server-side pagination and filtering for every table; virtualize tables over 200 rows.
  - Exec aggregates are precomputed in `services/summaries`.
  - Route-level code splitting stays (`lazyWithRetry`).

- **Frontend dependencies.** Stay on Chakra 2.8 for this overhaul and defer Chakra 3. Replace react-table v7 with `@tanstack/react-table` v8 inside `DataTable`. Upgrade framer-motion.

## Open items to confirm during Phase 1 (non-blocking)

- **SLA defaults (4.2).** The published timelines disagree:

  - VMG Table C.6: 48h / 14d / 30d / 90d.
  - VMG checklist: 2 / 14 / 60 / 90 days.
  - Patch Management Guidance (CCCS ITSB-96): 48h / 2 weeks / 3 months / 1 year.

  Pick one as the GC-recommended baseline.

- **Risk and Compliance Process evidence format (5.3).** Which RCP "security" and "technology" questions Tracker can evidence.
- **Data-sharing agreements (2.8, 2.11):** CCCS (ObservationDeck, threat-surface notifications, advisories, leaked-credential intelligence) and SSC (attack surface management, vulnerability scans).
- **Passive port and service data (2.8):** CCCS/SSC data, or a commercial passive dataset where they can't share.
- **Leaked credentials (2.9):** PIA or privacy protocol, the legal opinion on sourcing, and CCCS as the source.
- **HackerOne (4.5):** PIA and contract review for researcher data.
- **Central Domain Registry Service (2.1):** confirm who operates it and how Tracker gets read access.
- **CCCS referral channel (2.7):** agree how lookalike referrals reach CCCS.
- **`gc_viewer` (1.3):** whether it is a user-level flag or a TBS org affiliation.
- **Exec targets (1.6):** compliance targets shown on exec KPIs.
- **Authorization for active checks (2.13, 2.14):** the basis for TBS to actively probe other departments' assets, department notification and opt-out, published source IPs, the port list, and rate limits.
- **SSO (4.7):** whether GC identity federation must replace Tracker's own login and TFA.
- **End-of-life and fix-availability data (3.1):** the source for each dataset.
- **CDN/WAF detection (3.2):** the detection method.
- **Employee-created repositories (2.12):** the privacy check before go-live.

## Verification

- **Plan accuracy.**

  - Every Part A label cites code evidence. Re-check the suspended jobs (`k8s/apps/overlays/production/*suspend-patch.yaml`) and frontend orphans (`grep -r AdditionalFindings frontend/src`) before each phase starts.
  - Every work item cites its policy basis. Before each phase, re-check the cited clauses against the current canada.ca and tbs-sct.canada.ca text, since Appendix G pages and the Vulnerability Management Guideline are revised often.

- **Per work item, per layer:**

  - **Data:** migration up and down tested against a copy of production data (`database-migration/`).
  - **Pipeline:** Go tests in `scanners/findings-processor` (auto-resolve, events), Python and JS service tests (`services/*/tests`, e.g. H1 sync in `services/cvd-enrollment/tests`), and NATS subject contract tests.
  - **API:** Jest suites (`cd api && npm test`) for resolvers, permission checks (including `gc:read` being read-only and `org:sensitive`) and lifecycle transitions.
  - **FE:** Jest and Testing Library plus jest-axe in light and dark mode for every `components/ui` component and screen; tests of `can()` against role fixtures (`src/fixtures`).

- **Visual review.** A Storybook (or `/dev/ui`) catalogue of components in both themes, EN and FR.
- **End-to-end.** Playwright against the docker-compose / skaffold stack:

  - an operator filters assets, triages and assigns an exposure, requests a rescan, and sees it auto-resolve;
  - an exec drills down GC → department → asset in read-only mode;
  - old URLs redirect correctly.

- **Rollout.** Soak in staging, then flags for inside users, then 2–3 pilot departments and TBS, then make the new views the default. Manual screen-reader passes (NVDA and VoiceOver) on Overview, Exposures and GC Overview before each production enablement.
- **Outcome metrics:**

  - % of assets with an owner and criticality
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
