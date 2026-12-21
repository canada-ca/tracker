# Tracker CTEM: Development Roadmap

This roadmap orders the work items in [CTEM_PLAN_v2.md](CTEM_PLAN_v2.md) (updated 17 December 2026) into milestones a team of 2 to 3 developers can plan against. The plan says *what* each item does. This file says *when*, *in what order* and *what has to be true first*.

## How to read this

- **Milestones run one at a time.** Inside a milestone, work runs in up to three parallel **tracks**, one per developer. A track that finishes early moves on to the next item in its milestone, or helps another track.
- **Sizes are rough.** They are for sequencing, not commitments:

  | Size | Effort |
  | --- | --- |
  | S | up to 2 developer-weeks |
  | M | 2 to 6 developer-weeks |
  | L | 6 to 12 developer-weeks |
  | XL | more than 12 developer-weeks |

  Milestone durations assume 2 to 3 developers and include testing, staging soak and promotion.
- **Gates** are decisions or sign-offs that must land before a milestone, or an item, can start. Leads own them. Start each gate early, because most depend on people outside the team.
- **Work item numbers** are the plan's IDs (for example 1.9). Some items are split across milestones. Where that happens, the part each milestone delivers is named.

## Working rules for a small team

- **Staging first.** Every change lands in staging. Production moves by release: `vN.0.0` at the end of milestone MN, optional interim releases in between, and hotfixes at any time (0.16, `k8s/RELEASES.md`). That is why 0.16 is in M0.
- **Feature flags.** New screens ship behind flags and old routes keep working until the replacement is the default.
- **Hot items before the rebuild.** The three hot items ship in today's frontend and today's database, built in the plan's target shape. M2 moves them to PostgreSQL and M4 moves their screens into the new shell. This costs a little rework, and in return users get them months earlier.
- **One big platform change at a time.** The database move (1.12) and the new findings model (1.1) are the riskiest work. They happen in consecutive milestones, not together with feature work.
- **Gated items wait in their own lane** (see "Gated lane"). They start when their gate clears and a developer is free, not on a fixed date.

## Summary

| Milestone | What users get | Work items | Rough duration |
| --- | --- | --- | --- |
| **M0** Ready to ship safely | Nothing visible; safer releases | 0.16, 0.1, 0.2, 0.7 | 3 to 5 weeks |
| **M1** Hot items | Public or internal status on every domain; Tracker's own discovery with candidate review, and EASM gone; a web components view with a rollup chart and patch lists; mail transport encryption checks | 1.2 (reachability part), 2.1, 0.11, 2.2 (CT part), 0.4, 0.6, 1.9, 0.15, 2.26 | 12 to 16 weeks |
| **M2** Platform | Faster, simpler platform; new app shell behind a flag | 1.12, 0.10, 0.8, 1.7, 0.9 | 14 to 20 weeks |
| **M3** Findings and ownership | One findings model with a lifecycle; criticality and owners; teams; TBS read-only and review roles; shared tags | 1.1, 1.2 (rest), 1.3, 1.11, 1.10 | 12 to 16 weeks |
| **M4** Guided operator view | The new operator experience: next steps first, lean tables, compliance roadmap, new compliance checks | 1.4, 1.8, 0.12, 0.13, 0.14, 0.5 | 10 to 14 weeks |
| **M5** Exec view | TBS government-wide view on compliance, with a real policy verdict | 1.5, 1.6, 3.4, 3.5 | 6 to 9 weeks |
| **M6** Work the queue | SLAs and due dates, alerts, risk acceptance, validation evidence, full guidance | 4.2, 4.3, 4.1, 4.6 | 8 to 11 weeks |
| **M7** Network, certificates and change | IPs and ASNs, a certificate inventory with expiry, untrusted CAs, and "what changed" | 2.3, 2.4, 2.25, 2.5 | 8 to 10 weeks |
| **M8** DNS and email hygiene | Dangling records, the 24-hour purge rule, SRV, DNSSEC, DNS extras, unused registrations, alias domains, lookalikes | 2.15, 2.16, 2.17, 2.18, 2.6, 2.20, 2.21, 2.7, 2.2 (rest) | 8 to 11 weeks |
| **M9** Vulnerability context | CVE matching, KEV and EPSS, CCCS advisories as data, risk score | 3.1, 2.8, 3.3, 3.2 | 10 to 13 weeks |
| **M10** Exposed services | Cloud endpoints, management interfaces, high-availability protection, printers, remote-access portals | 2.10, 2.22, 2.23, 2.24 | 6 to 9 weeks |
| **M11** Integrations | API tokens, webhooks, Jira and ServiceNow, STIX/TAXII and SIEM | 4.4 | 8 to 10 weeks |
| **M12** Exec reporting and analysis | Exposure, MTTR and SLA trends; ranking and peers; department exec mode; briefing packs; saved views and dashboards; attack paths | 5.1, 5.2, 5.3, 5.4, 5.5 | 14 to 18 weeks |
| **Gated lane** | Leaked credentials, partner pipelines, public repositories, HackerOne reports, SSO | 2.9, 2.11, 2.12, 4.5, 4.7 | When each gate clears |

At 2 to 3 developers, the full plan is roughly 2.5 to 3 years of work. M0 to M4 (about 12 to 16 months) deliver the hot items, the new platform and the new operator experience. Use the milestone boundaries to re-plan as the team or priorities change.

## Gates to start now

These take time outside the team. Start them during M0, so they don't block later milestones.

| Gate | Needed by | Owner |
| --- | --- | --- |
| Database hosting: managed PostgreSQL in a Canadian region, or CloudNativePG (1.12) | M2 | Leads, with platform and security |
| Central Domain Registry Service access, for registry reconciliation (2.1) | M1 (that part can follow later) | Leads |
| Outbound port 25 from the Azure clusters: confirm the subscription type allows it (Enterprise Agreement or MCA Enterprise), or pick another host for the check (2.26) | M1 | Leads, with platform |
| Notice to SSC of the SMTP checks and their source IP; routing of findings on shared mail gateways (2.26) | M1 | Leads, with SSC |
| Passive DNS and reverse WHOIS sources (2.2) | M8 | Leads |
| `gc_viewer` as a user flag or a TBS affiliation; who holds `gc:review` (1.3) | M3 | Leads, with TBS |
| Exec compliance targets (1.6) | M5 | TBS |
| SLA baseline (4.2) | M6 | Leads, with TBS |
| Commercial passive port and service dataset (2.8) | M9 | Leads, procurement |
| End-of-life and fix-availability data sources (3.1) | M9 | Leads |
| CCCS advisory parsing source (3.3) | M9 | Leads, with CCCS |
| GC-approved CDN list (2.22) | M10 | Leads, with SSC |
| PIAs, legal opinion and partner agreements | Gated lane | Leads, ATIP, legal, CCCS, SSC |

---

## M0: Ready to ship safely

**Goal:** make every later change land in staging first, and clear small debts that would get in the way.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **0.16** Staging as the dev deployment | M | Staging follows `master`. Production follows release tags, with hotfixes from `release/*` branches (done: `k8s/RELEASES.md`). Still to do: staging gets the full service set, its own seeded database and Notify test keys |
| B | **0.1** Frontend bug fixes | S | |
| B | **0.2** Resolve the `additionalFindings` collision | S | Keeps the interim findings view safe until 1.1 |
| B | **0.7** Retire log4shell / spring4shell | S | |

**Exit:** a merge reaches staging only. Production moves by release tag, and the promotion checks run before each release.

---

## M1: Hot items

**Goal:** the things users and leadership want first. They're built in today's database and frontend, in the plan's target shape, so M2 and M4 can move them without redesign.

### Track A: Reachability and email encryption

| Items | Size | Notes |
| --- | --- | --- |
| **1.2, reachability part only** | S to M | `dns-processor` writes the system value (public, internal, unknown) on each scan. Operators can override it with a reason. Add an API field and filter, and a Public/Internal column and filter in today's domain lists. Until the TBS review queue ships (M3), overrides show as "pending TBS review" and KPIs use the system value |
| **0.4** WHOIS / RDAP | S | Turn on RDAP and keep registrar and expiry. It feeds discovery attribution (2.2) and later unused-registration checks (2.20) |
| **0.6** Re-enable domain cleanup | S | Inventory hygiene as discovery starts adding candidates |
| **2.26** Mail transport encryption (STARTTLS, MTA-STS, TLS-RPT, DANE) | M | Requested by leadership. A daily SMTP check per unique MX host, reusing the web-scanner TLS scanner (sslyze supports STARTTLS), plus the MTA-STS, TLS-RPT and DANE records. Tags `email3`–`email8` (recommended) in today's tag pipeline, with a plain summary on the domain page. The tags gain their level fields when 0.12 ships (M4). If Track A runs long, 2.26 moves to M4 next to the other new checks |

### Track B: EASM out, Tracker's own discovery in

| Items | Size | Notes |
| --- | --- | --- |
| **2.1** Weekly per-org subdomain enumeration and candidate review | M | A weekly per-org Findomain run, with new names claimed as `candidate`. Today's asset-state enum already has `candidate`. Candidate review goes in today's frontend. Registry reconciliation follows when access is agreed |
| **0.11** Retire the EASM integration | M | Once 2.1 runs in production, remove the EASM jobs, the subject, the credentials, `ignoreCve` and `cveDetected`, and update `progress-report`. There is no side-by-side run. Keep the interim `additionalFindings` view |
| **2.2, certificate transparency part** | M | A CT monitor for `*.gc.ca`, `*.canada.ca` and department apexes, publishing scored candidates. Passive DNS and reverse WHOIS follow in M8, once their sources are chosen |

### Track C: Web components and patch lists

| Items | Size | Notes |
| --- | --- | --- |
| **1.9** Web component inventory and patch lists | L | Generalize PHP detection into a fingerprint library, and store `component` assets and `runs_component` edges in the target shape. Add `components`, `patchList` and `componentRollup` in the API, and a Components view in today's frontend. The view leads with the rollup chart (share of web domains per product, each bar opening its patch list), then a product-and-version search with CSV export. Super admins see the GC-wide rollup until the exec view ships (M5) |
| **0.15** Deprecated GC technology detection | S | Uses the same header fingerprinting (IIS → Windows Server, SharePoint builds). Show it as a badge and filter in the Components view |

**Gates:** database hosting decided by the end of M1, so M2 can start.

**Exit:**
- Every domain shows public or internal.
- Weekly discovery replaces EASM, and EASM code is deleted.
- Users can list every domain running a given product and version, and export it, starting from the component rollup chart.
- Each mail domain shows whether email to it is encrypted in transit.

---

## M2: Platform

**Goal:** move to PostgreSQL before the new data model is built, and build the new app shell in parallel.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A + B (2 developers) | **1.12** Move from ArangoDB to PostgreSQL | XL | <ul><li>Stand up PostgreSQL in staging, then production.</li><li>Add the data access layer.</li><li>Run one ETL per collection with parity checks, including the M1 tables.</li><li>Cut over service by service behind a flag.</li><li>Keep ArangoDB read-only until the last service moves, then remove it.</li></ul> |
| A | **0.10** Remove deprecated `sector` and `zone` | S | Simplest done by not carrying them over in 1.12 |
| A | **0.9** Scanner platform health | M | Retries, dead-letter handling and run metrics. Useful for watching the cutover |
| C | **0.8** UI foundations | L | Tokens and dark mode, the shell, `can()`, the shared components (including `NextStepsList`, `LayeredDetail`, `PlainLabel`, `TechnicalToggle`), view mode, density, technical labels and built-in saved-view presets. Base it on mockup v2 |
| C | **1.7** Feature flags and data-driven banners | S | Needed to ship M3 and M4 screens behind flags |

**Exit:** all services read and write PostgreSQL, and ArangoDB is removed. The new shell runs behind a flag.

---

## M3: Findings and ownership

**Goal:** the core model everything else builds on.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **1.1** Domain-centred asset model, finding categories, lifecycle and auto-resolve | L | <ul><li>`findings` with guidance references and the per-org overlay.</li><li>Auto-resolve after two covered misses.</li><li>`Finding.guidance`.</li><li>Backfill without events.</li><li>Move `additionalFindings` in, then retire the interim view.</li></ul> |
| B | **1.2, the rest** | M | Criticality, owner, the asset-state split, the scope policy and compensating controls |
| B | **1.3** `gc_viewer` role | M | Includes `gc:review` and the TBS review queue. Reachability overrides from M1 start counting once reviewed |
| C | **1.11** Teams | M | Teams, membership, team owner on claims, team assignee, team filter, "My team's work" |
| C | **1.10** Tags | M | Shared catalogue, categories, system rules |

**Gates:** the `gc_viewer` shape and who holds `gc:review`.

**Exit:**
- One findings model with a lifecycle.
- Teams and people can own and be assigned work.
- TBS can read everything and review department changes.

---

## M4: Guided operator view

**Goal:** the new operator experience becomes the default, with next steps first.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **1.4** Operator view on existing data | L | Overview, lean Assets and Exposures tables, asset detail with "Technical details", Compliance, Email/DMARC, Reports and Org settings. Re-host the M1 screens: reachability, candidates, components |
| B | **1.8** Compliance roadmap and grouped next steps | M | Web steps up to Harden and email phases up to Maintain. Grouped next steps computed at read time |
| B | **0.12** Security response headers | S | Also adds the tag entry fields (`requirementLevel`, `countsFrom`, `defaultSeverity`) for every tag |
| B | **0.13** security.txt scoring | S | |
| B | **0.14** Certificate key strength and full-chain signatures | S | |
| C | **0.5** DNS/email on-demand rescan with live status | S | Revives the live-results screen as Validation |
| C | Usability testing (Verification) | — | Task-based tests with 5 to 8 non-specialist operators before 1.4 becomes the default |

**Exit:** operators use the new view by default and work from grouped next steps. Usability tests pass.

---

## M5: Exec view

**Goal:** TBS gets its government-wide compliance view.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **1.5** Server-side GC and department compliance aggregates | M | Per-day, per-org rollup rows, with confirmed and in-scope domains only |
| B | **1.6** Exec view on existing data | M | GC Overview with few numbers, lean scorecards, department detail, policy compliance. Moves the GC-wide component rollup chart (1.9) into the exec view, with a drill-down by department |
| A | **3.4** Real policy compliance verdict | M | From `required` tags only; recommended practices separate |
| A | **3.5** ITSP.40.062 sync | S | |

**Gates:** exec compliance targets.

**Exit:** TBS executives use the exec view for full web and email compliance and the policy verdict.

---

## M6: Work the queue

**Goal:** findings get due dates, owners get alerts, and departments can accept risk properly.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **4.2** Triage workflow: assignment, comments, SLAs, alerts | M | System-set due dates with overrides, SLA policy per org, Notify alerts to the person or the team |
| B | **4.3** Risk acceptance and exceptions | M | Risk authority granted by an owner or admin, `reviewAt`, TBS review for `gc-compliance` |
| B | **4.1** Validation evidence | M | References only for Protected B reports |
| C | **4.6** CTEM remediation guidance content | M | Mostly writing. Pair a developer with a content writer for EN and FR plain language |

**Gates:** SLA baseline.

**Exit:** each finding has a due date and an owner, alerts work, and acceptances expire and come back.

---

## M7: Network, certificates and change

**Goal:** the derived assets most other checks need.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **2.3** IP, ASN and geolocation assets | M | Includes domainless IP candidates through review |
| B | **2.4** Certificate inventory | M | Includes the `certificate-expiring` finding |
| B | **2.25** Untrusted-CA certificate detection | M | Reuses 0.14 chain data and 2.4 assets |
| C | **2.5** Scan history, diffs and "what changed" | M | Changes feed and digest |

**Exit:** the Network and Certificates tabs are live, and the Changes feed shows real changes.

---

## M8: DNS and email hygiene

**Goal:** the Appendix G DNS and email checks.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **2.15** Dangling A/AAAA and PTR records | S | Needs 2.3 |
| A | **2.16** 24-hour purge flag | S | |
| A | **2.17** Stale SRV records | S | |
| B | **2.18** DNSSEC algorithms and chain validation | M | |
| B | **2.6** DNS extras | M | CAA, BIMI and DNSSEC signing. MTA-STS, TLS-RPT and DANE ship earlier with 2.26 (M1) |
| C | **2.20** Unused domain registrations | S | Needs 0.4 |
| C | **2.21** Bilingual alias email domains | S | |
| C | **2.7** Lookalike / typosquat detection and CCCS referral | M | Needs the CCCS referral channel agreed |
| A | **2.2, the rest** | S to M | Passive DNS and reverse WHOIS, once sources are chosen |

**Exit:** `dns1` to `dns13`, `email1` and `email2` all raise findings in production.

---

## M9: Vulnerability context

**Goal:** know which components are exploitable, and rank work by real risk.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **3.1** Enrichment service: NVD, KEV, EPSS | M | Also adds end-of-life and fix-availability data, which turns on `sys2` |
| B | **2.8** Ports and services → CVE | L | Commercial passive dataset; shared CPE → CVE matcher over services and components |
| C | **3.3** CCCS advisories as data | M | Generalizes the AL26-026 handling; each advisory links to its patch list (1.9) |
| A | **3.2** Risk score and ranked queue | M | Formula decisions are open items |

**Gates:** passive dataset, end-of-life source, advisory parsing source, and the risk score decisions.

**Exit:** the patch list from M1 shows which matches are KEV-listed, and the queue can sort by risk.

---

## M10: Exposed services

**Goal:** the remaining passive exposure checks.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **2.10** Passive cloud-endpoint and management-interface detection | M | |
| B | **2.24** Remote-access portal inventory and patch status | M | Needs 2.8 and 3.1 |
| C | **2.22** High-availability service protection | S | Needs the GC-approved CDN list |
| C | **2.23** Internet-exposed printers | S | Needs 2.8 |

**Exit:** `sys1`, `ra1`, `ra2`, `prn1`, `web3` and `web4` raise findings.

---

## M11: Integrations

**Goal:** departments connect Tracker to their own tools.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A + B | **4.4** API tokens, webhooks, ITSM / SIEM connectors | L | Tokens, webhooks, Jira and ServiceNow both ways, STIX/TAXII and SIEM export, ticket content from guidance |

**Exit:** at least one pilot department creates and closes tickets from Tracker.

---

## M12: Exec reporting and analysis

**Goal:** the full exec picture and power-user tools.

| Track | Items | Size | Notes |
| --- | --- | --- | --- |
| A | **5.1** Exposure, MTTR and SLA rollups | M | Includes the per-department finding counts by type, and per-team counts |
| A | **5.2** Ranking, heatmap, peer benchmarking | M | Includes department exec mode |
| B | **5.3** Briefing packs and RCP evidence | M | |
| C | **5.4** Saved views, query language, dashboards, scheduled reports | L | User-saved views on top of the 0.8 presets |
| B + C | **5.5** Asset graph explorer and attack-path analysis | L | |

**Exit:** TBS briefing packs come from Tracker, and departments can save and share views.

---

## Gated lane

These start when their gate clears and a developer is free. The earliest point each can start is listed.

| Item | Gate | Earliest start | Size |
| --- | --- | --- | --- |
| **2.11** Partner aggregated pipelines (CCCS ObservationDeck, SSC ASM)* | Design questions in 2.11 agreed with CCCS and SSC; data-sharing agreement | After M3 (needs `findings`) | M to L |
| **2.9** Leaked credentials and secrets feed* | PIA; legal opinion; CCCS or commercial source | After M3 | M |
| **4.5** HackerOne reports and two-way status sync* | PIA; contract review | After M3 | M |
| **2.12** Public repository inventory* | Privacy check | After M7 | M |
| **4.7** SSO / federated login | Whether GC identity federation is required | Any time after M2 | M |

---

## Item lookup

| Item | Milestone | Item | Milestone | Item | Milestone |
| --- | --- | --- | --- | --- | --- |
| 0.1 | M0 | 1.6 | M5 | 2.17 | M8 |
| 0.2 | M0 | 1.7 | M2 | 2.18 | M8 |
| 0.4 | M1 | 1.8 | M4 | 2.20 | M8 |
| 0.5 | M4 | 1.9 | M1 | 2.21 | M8 |
| 0.6 | M1 | 1.10 | M3 | 2.22 | M10 |
| 0.7 | M0 | 1.11 | M3 | 2.23 | M10 |
| 0.8 | M2 | 1.12 | M2 | 2.24 | M10 |
| 0.9 | M2 | 2.1 | M1 | 2.25 | M7 |
| | | | | 2.26 | M1 |
| 0.10 | M2 | 2.2 | M1 (CT), M8 (rest) | 3.1 | M9 |
| 0.11 | M1 | 2.3 | M7 | 3.2 | M9 |
| 0.12 | M4 | 2.4 | M7 | 3.3 | M9 |
| 0.13 | M4 | 2.5 | M7 | 3.4 | M5 |
| 0.14 | M4 | 2.6 | M8 | 3.5 | M5 |
| 0.15 | M1 | 2.7 | M8 | 4.1 | M6 |
| 0.16 | M0 | 2.8 | M9 | 4.2 | M6 |
| 1.1 | M3 | 2.9 | Gated | 4.3 | M6 |
| 1.2 | M1 (reachability), M3 (rest) | 2.10 | M10 | 4.4 | M11 |
| 1.3 | M3 | 2.11 | Gated | 4.5 | Gated |
| 1.4 | M4 | 2.12 | Gated | 4.6 | M6 |
| 1.5 | M5 | 2.15 | M8 | 4.7 | Gated |
| | | 2.16 | M8 | 5.1 to 5.5 | M12 |

Item IDs 0.3, 2.13, 2.14 and 2.19 are unused (removed from the plan).

## Risks to the schedule

- **The database move (M2) is the biggest single item.** It touches the API, about 25 services and jobs, and every deployment. Keep its scope to moving what exists, with no new features in the same milestone. If it slips, M3 slips with it.
- **Hot items are built twice in part.** M1 screens move into the new shell in M4, and M1 tables move in M2. Keep M1 UI thin and the M1 data in the target shape to limit the rework.
- **Gates outside the team.** Several later milestones wait on data sources, partners or TBS decisions. Track them from M0.
- **Content work.** Plain-language guidance (4.6, and labels throughout) needs a writer as well as developers, in EN and FR.
- **Staffing.** With 2 developers instead of 3, drop to two tracks and expect milestones to take about 1.5 times as long.
