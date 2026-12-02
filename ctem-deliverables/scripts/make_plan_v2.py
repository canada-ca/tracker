"""Apply the v2 decisions to CTEM_PLAN_v2.md (a copy of v1). Every edit asserts its anchor exists exactly once."""
import pathlib, re, sys

P = pathlib.Path(sys.argv[1])
s = P.read_text()


def sub(old, new):
    global s
    n = s.count(old)
    assert n == 1, f"expected 1 match, found {n}: {old[:80]!r}"
    s = s.replace(old, new)


def line(prefix, new):
    """Replace the single line that starts with prefix."""
    global s
    lines = s.split("\n")
    hits = [i for i, l in enumerate(lines) if l.startswith(prefix)]
    assert len(hits) == 1, f"line prefix {prefix!r}: {len(hits)} hits"
    lines[hits[0]] = new
    s = "\n".join(lines)


def after_line(prefix, new):
    global s
    lines = s.split("\n")
    hits = [i for i, l in enumerate(lines) if l.startswith(prefix)]
    assert len(hits) == 1, f"line prefix {prefix!r}: {len(hits)} hits"
    lines[hits[0] + 1:hits[0] + 1] = new.split("\n")
    s = "\n".join(lines)


def drop_line(prefix):
    global s
    lines = s.split("\n")
    hits = [i for i, l in enumerate(lines) if l.startswith(prefix)]
    assert len(hits) == 1, f"line prefix {prefix!r}: {len(hits)} hits"
    del lines[hits[0]]
    s = "\n".join(lines)


def section(heading, body, any_heading=False):
    """Replace a heading and everything up to the next heading of the same or higher level."""
    global s
    lines = s.split("\n")
    level = len(heading) - len(heading.lstrip("#"))
    hits = [i for i, l in enumerate(lines) if l == heading]
    assert len(hits) == 1, f"heading {heading!r}: {len(hits)} hits"
    start = hits[0]
    end = len(lines)
    in_code = False
    for j in range(start + 1, len(lines)):
        if lines[j].startswith("```"):
            in_code = not in_code
        m = re.match(r"^(#+) ", lines[j])
        if m and not in_code and (any_heading or len(m.group(1)) <= level):
            end = j
            break
    lines[start:end] = body.strip("\n").split("\n") + [""]
    s = "\n".join(lines)


def before_heading(heading, body):
    global s
    lines = s.split("\n")
    hits = [i for i, l in enumerate(lines) if l == heading]
    assert len(hits) == 1, f"heading {heading!r}: {len(hits)} hits"
    lines[hits[0]:hits[0]] = body.strip("\n").split("\n") + [""]
    s = "\n".join(lines)


# ───────────── Title, decisions, production facts ─────────────
sub("# Tracker → GC Continuous Threat Exposure Management (CTEM) Platform: Full-Stack Roadmap\n",
    "# Tracker → GC Continuous Threat Exposure Management (CTEM) Platform: Full-Stack Roadmap (v2)\n\n"
    "> **v2, 2 December 2026.** Revises v1 with ten decisions on the data model, compliance focus, data classification, tags, discovery and EASM. **What changed in v2** lists each one and where it lands.\n")

sub('- Reduce the dependency on Microsoft Defender EASM. Following the Enterprise Cyber Security Strategy ("leveraging existing tools where possible"), build on CCCS and SSC attack-surface data first, and fill the gaps with Tracker\'s own passive discovery.',
    '- Reduce the dependency on Microsoft Defender EASM. Tracker\'s own passive discovery is the primary source. CCCS and SSC attack-surface data is Protected B and Tracker is unclassified, so that data is used only if an unclassified extract is agreed (ECSS 2.3.1, "leveraging existing tools where possible").')
sub("- Exec view: compliance scorecards,", "- Exec view: full web and email compliance scorecards,")
sub("- Discovery and detection are passive by default:",
    "- **Data model (v2).** `domains` stays the central collection. Every other asset type (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories) is derived from a domain and stored in `domainAssets`.\n"
    "- **Compliance first (v2).** Operators work toward complete web and email compliance. The tiered summaries are retired and become a step-by-step compliance roadmap, like the DMARC phases.\n"
    "- **Organization fields (v2).** `sector` and `zone` on organization documents are deprecated. The plan doesn't use them and adds no sector taxonomy.\n"
    "- Discovery and detection are passive by default:")

sub("- `findings-processor` and the EASM import both write to `additionalFindings` with different upsert keys, so they will collide.",
    "- `findings-processor` and the EASM import both write to `additionalFindings` with different upsert keys, so they will collide.\n"
    "- Summaries are presented as three tiers (`frontend/src/summaries/Tier{One,Two,Three}Summaries.js`; the `CHARTS` map in `services/summaries/summaries.py`).\n"
    "- `orgDetails.sector` and `orgDetails.zone` are deprecated but still exposed and sortable in the API (for example `api/src/organization/loaders/load-organization-connections-by-user-id.js`).\n"
    "- Domain discovery runs per domain on request (`scans.discovery {domain, orgId}`), not on a schedule.")

# ───────────── What changed in v2 ─────────────
before_heading("# Mandate and authority", r"""
# What changed in v2

| # | Decision | What it means for the plan | Where |
| - | -------- | -------------------------- | ----- |
| 1 | **Domains stay the anchor** | `domains` keeps its role, keys and edges. IPs, certificates, services, components, cloud endpoints, lookalikes and repositories are derived from domains and stored in one `domainAssets` collection, linked by edges. There is no `domains` → `assets` migration | B1, 1.1, 2.3, 2.4, 2.7, 2.10, 2.12 |
| 2 | **Two finding categories** | Negative guidance tags become `gc-compliance` findings. Everything else is `threat-exposure`. Positive and neutral tags stay on scan results. Rollups always report the two separately | B1, 1.1, 3.2, 5.1 |
| 3 | **No sector or zone** | The deprecated `orgDetails.sector` and `zone` fields are removed. The sector taxonomy, sector view and sector rollups are out of the plan. Grouping for reports uses tags | 0.10, 1.2, 1.5, 5.2 |
| 4 | **Complete compliance replaces tiers** | Tier 1–3 summaries are retired. Operators and execs see two headline measures, domains fully web-compliant and fully email-compliant, plus a compliance roadmap per domain. The web roadmap is new and modelled on the existing DMARC phases | 1.8, C1, C2, 1.5 |
| 5 | **Protected B partner data is optional** | CCCS ObservationDeck and SSC ASM data are Protected B; Tracker is unclassified. No work item depends on them. They're used only if an unclassified extract is agreed | Classification, Phase 2, 2.8, 2.11, 4.1 |
| 6 | **Public or internal, per domain** | Each domain carries a `reachability` label (public, internal, unknown), set by the system from DNS and overridable by operators | 1.2 |
| 7 | **Tags reworked** | One shared catalogue visible to every user, with categories. Tags are applied by system rules or by operators, and every list, chart and report can filter and group by them | 1.10 |
| 8 | **Component inventory and patch lists** | What each web asset visibly runs (product and version) is asset data, outside findings, so a new vulnerability can be turned into a patch list immediately | 1.9, 3.3 |
| 9 | **Weekly per-org discovery** | Discovery runs once a week per organization across all its apexes, instead of on request per domain | 2.1 |
""")

# ───────────── Partners, classification ─────────────
sub("Consume CCCS advisories and data, under a data-sharing agreement where needed. Refer active impersonation domains to CCCS. Don't duplicate CCCS services",
    "Consume public CCCS advisories and the DMARC data already shared. ObservationDeck and threat-surface data are Protected B and stay out of Tracker unless CCCS releases an unclassified extract. Refer active impersonation domains to CCCS. Don't duplicate CCCS services")
sub("Take in SSC scan and ASM results as a findings source, under a data-sharing agreement",
    "SSC ASM and scan results are Protected B. Take them in only as an unclassified extract under a data-sharing agreement (2.11); otherwise departments record a reference to the SSC result on the finding (4.1)")
before_heading("## Exclusions", r"""
## Classification

Tracker is an unclassified system. It holds public DNS, web and certificate data, plus departmental metadata about those assets. It must not store Protected B information. This affects the plan in three places:

- **Partner data.** CCCS ObservationDeck and threat-surface notifications, and SSC attack surface management and vulnerability scan results, are Protected B. They are nice to have, not dependencies. 2.11 takes them in only if an unclassified extract is agreed.
- **Validation evidence.** For Protected B test reports, Tracker records a reference (system, report ID, date), not the content (4.1).
- **Feeds.** Leaked-credential intelligence (2.9) comes from CCCS only if it can be released at the unclassified level.
""")

# ───────────── Part A ─────────────
line("| Custom and system tags, bulk tagging",
     "| Tags: shared catalogue, categories, system and operator tagging, reporting by tag | 🟡 Improve | `api/src/tags/` scopes tags by `ownership` (global / org / pending), so orgs can't see each other's tags; tags have no categories; system labels are a separate enum (`enums/domain-tag-label.js`: nxdomain, blocked, wildcard, powered-by-php…); auto-tagging is hardcoded in processors; charts and reports can't group by tag | 1.10 |")
after_line("| Per-asset technical owner / contact",
     "| Public vs internal reachability per domain | 🟡 Improve | `dns-processor/service.py` computes `isPrivateIp` per resolved IP and skips the web scan when every IP is private, but nothing is stored on the domain or shown | 1.2 |\n"
     "| Deprecated organization `sector` and `zone` fields | 🟡 Improve | Still in `orgDetails` and exposed, sortable and editable through the API; not to be used | 0.10 |")
line("| EASM seeding, import and labelling",
     "| EASM seeding, import and labelling | 🟡 Improve | Works today. Demote it to one optional source behind a source-agnostic ingest interface | 0.2, 2.11 |")
line("| Subdomain enumeration",
     "| Subdomain enumeration | 🟡 Improve | Findomain runs on request per domain (`scans.discovery {domain, orgId}`), for super admins only (\"beta\"); the frontend button is orphaned. Move to a weekly run per organization | 2.1 |")
line("| Software inventory → CPE → CVE matching",
     "| Web component inventory (product and version per web asset) and patch lists | 🟡 Improve | PHP only (`web-processor/php_detection.py`, `php-*` domain tags). EASM web components sit inside `additionalFindings` (suspended), so there's no quick answer to \"which of our sites run nginx 1.18?\" | 1.9 |\n"
     "| CPE → CVE matching | 🟡 Improve | Exists only in the suspended EASM import (`import-easm-additional-findings/clients/kusto_client.py`) | 1.9, 2.8 |")
line("| Unified asset relationship graph",
     "| Domain-centred asset graph (domain → IP → service, domain → certificate, component, cloud endpoint, lookalike) with a graph explorer view | ❌ Missing | Only domains are assets; everything else hangs off scan results | 1.1, 2.3, 5.5 |")
line("| Continuous discovery with attribution confidence",
     "| Continuous discovery with attribution confidence: passive DNS, CT logs, reverse WHOIS, ASN/IP-range attribution, \"why we think this is yours\" | ❌ Missing | Findomain on request plus EASM; no confidence score or explanation. CCCS and SSC hold complementary data, but it is Protected B, so Tracker's own passive collection has to carry this | 2.1, 2.2 |")
after_line("| DMARC/SPF/DKIM pass/fail and DMARC phases",
     "| Tiered summaries (Tier 1 minimum requirements, Tier 2 improved posture, Tier 3 compliance) | 🟡 Improve | `summaries/TieredSummaries.js`, `CHARTS` in `services/summaries/summaries.py`. Tiers split attention across partial measures; the goal is complete web and email compliance. Only email has a step-by-step path (the DMARC phases in `dns-processor`) | 1.8 |\n"
     "| Guidance tags as compliance findings | 🟡 Improve | Scan results carry positive, neutral and negative tags; negative tags roll up to `domains.negativeTags`. They have no lifecycle, owner or due date, and aren't in the same queue as other findings | 1.1 |")
line("| CCCS advisory → affected-asset mapping",
     "| CCCS advisory → affected-asset mapping | 🟡 Improve | AL26-026 is hardcoded (`php_detection.py`, banner in `App.js`) | 1.9, 3.3 |")
line("| Validation evidence from departmental, SSC and CCCS testing",
     "| Validation evidence from departmental, SSC and CCCS testing (penetration tests, SSC vulnerability scans) recorded against findings | ❌ Missing | No way to attach test results to a finding. Protected B reports can only be referenced, not stored | 4.1 |")
after_line("| Charts        |",
     "| Summaries     | `summaries/TieredSummaries.js` with `TierOneSummaries`, `TierTwoSummaries`, `TierThreeSummaries`; also used on the landing page and My Tracker | Tiers are replaced by complete web and email compliance and a compliance roadmap | 1.8 |")

# ───────────── B1 ─────────────
section("## B1. Unified Asset + Finding model (the keystone)", r"""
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
    - Positive and neutral tags stay on the scan results, as evidence of a pass or as information. They don't become findings.
    - Every other source produces `threat-exposure` findings.

  - Fields: `domain` (always set), `domainAsset` (when the finding is on a derived asset), `category`, `source`, `type`, `severity`, `confidence` (suspected, probable, confirmed), `evidence {host, url, port, proof}`, `riskScore`, `status` lifecycle, `assignee`, `dueDate`, `slaClass`, `acceptance {reason, approver, approverAuthority, expiry}`, `validation {source, result, evidence, at}`, `firstSeen` / `lastSeen` / `resolvedAt`, `externalRefs` (H1 report ID, ITSM ticket, CCCS referral).

- **Component inventory** (1.9) is asset data, not findings. `component` assets and `runs_component` edges record what each web asset visibly runs, so a new vulnerability can be matched to a patch list before any CVE, advisory or finding exists.

- **Findings bus**

  - `scanners/findings-processor` stays the generic `scans.findings.*` sink. It already deduplicates and tracks `firstSeen` / `lastSeen` / `occurrenceCount`.
  - Every detector and feed publishes there, including the processors' `gc-compliance` findings and the EASM ingest connector.

- **Enrichment stage** (a new NATS service): adds NVD, KEV, EPSS and CCCS advisory data, then computes the risk score.
- **Event stream**: lifecycle changes publish `findings.events.*`. Notify alerts, webhooks, ITSM connectors and the "what changed" feed all subscribe to it.
- **Rollups**: `services/summaries` extends `organizationSummaries` / `chartSummaries` with full web and email compliance, the compliance roadmap step mix, exposure, MTTR and SLA metrics. `gc-compliance` and `threat-exposure` are always counted separately. Exec screens read these precomputed rollups and never aggregate in the browser.
""")

# ───────────── B4, B5 ─────────────
sub("│ ▸ GC overview · Departments · Sectors · Policy · Advisories · Reports    │",
    "│ ▸ GC overview · Departments · Policy · Advisories · Reports              │")
sub('- **Scope switcher.** Lists the user\'s orgs and "All my orgs". Exec roles also get "Government of Canada" and sectors.',
    '- **Scope switcher.** Lists the user\'s orgs and "All my orgs". Exec roles also get "Government of Canada".')
sub("`useAssets(filters)`, `useAsset(id)`,", "`useDomains(filters)`, `useDomain(id)`, `useDomainAssets(domain, types)`, `useComponents(filter)`,")

# ───────────── C1 Exec ─────────────
sub("- Every number drills down: GC → sector → department → asset.", "- Every number drills down: GC → department → domain → derived asset.")
line("| **GC Overview**",
     "| **GC Overview** | Two headline KPIs against targets: % of domains fully web-compliant and % fully email-compliant. Compliance roadmap mix (how many domains sit at each web step and DMARC phase). Threat exposure shown separately: open criticals, KEV, MTTR, SLA %. Domains monitored, split public and internal; new domains (30 days). Compliance trend. Top 10 departments by gap to full compliance, and by open criticals. Active advisories with affected-department counts | Web and email compliance and trends from the existing `web` and `mail` summaries (`LANDING_PAGE_SUMMARIES`, `GET_HISTORICAL_CHART_SUMMARIES`); DMARC phase mix — 1.6 | Web roadmap mix — 1.8; public/internal — 1.2; exposure, MTTR, SLA — 5.1; advisories — 3.3; new domains — 2.5 |")
line("| **Department scorecards**",
     "| **Department scorecards** | Sortable ranking: % fully web-compliant, % fully email-compliant, roadmap step mix, per-control pass rates as the breakdown, exposure score, criticals, MTTR, SLA %, trend sparkline; department × control heatmap; filter by PSD/PGS scope, reachability and tag | Compliance columns via the server-side aggregate — 1.5 | Roadmap mix — 1.8; tag filter — 1.10; exposure / MTTR / SLA columns — 5.1, 5.2 |")
line("| **Department detail**",
     "| **Department detail** | Same KPIs for one department, its roadmap mix and trends, its 10 domains furthest from full compliance and its 10 worst by risk, and a link to its operator view (read-only) | `ORG_DETAILS_PAGE`, `GET_HISTORICAL_ORG_SUMMARIES` — 1.6 | Roadmap 1.8; worst domains by risk — 3.2 |")
drop_line("| **Sector view**")
line("| **Threat & advisory impact**",
     "| **Threat & advisory impact** | Per CCCS advisory, KEV entry, major CVE or component search (product and version range): affected departments and domains, remediation progress over time (CSEMP government-wide impact assessment) | — | 1.9, 3.1, 3.3 |")

# ───────────── C2 Operator ─────────────
line("| **Overview**             |",
     "| **Overview** | My queue, SLA breaches this week, new exposures since last visit, full web and email compliance with this department's next roadmap steps, recent changes, scan health, watched domains | Compliance tiles from the existing `web` and `mail` summaries and DMARC phases — 1.4 | Roadmap next steps — 1.8; queue — 1.1; SLA — 4.2; changes — 2.5; scan health — 0.9 |")
sub("Ranked table: risk, severity, type, asset,", "Ranked table with a category facet (GC compliance or threat exposure): risk, severity, type, domain and derived asset,")
line("| **Assets**               |",
     "| **Assets** | Domain inventory table: per-control status, roadmap step, risk, public/internal, asset state, tags grouped by category, criticality, owner, last scan; bulk edit. Derived-asset sub-views (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories), each listing the domains it comes from. Candidates sub-view | Domains via `PAGINATED_ORG_DOMAINS`, `UPDATE_DOMAINS_BY_FILTERS` — 1.4 | Criticality/owner/reachability 1.2 · tags 1.10 · components 1.9 · candidates 2.1/2.2 · IP 2.3 · certs 2.4 · lookalikes 2.7 · cloud 2.10 |\n"
     "| **Components / patch list** | Search by product and version range (\"nginx < 1.25.4\", \"PHP 8.1.x\"); matching domains with owner, criticality, public/internal and last seen; CSV export; linked from each advisory | PHP detection results (`phpResult`, `php-*` tags) — 1.9 | Fingerprint library 1.9 · advisory match 3.3 · CVE match 2.8 |")
sub("Header: risk, criticality, owner, asset state, rescan, watch. Tabs: Overview · Exposures · Web/TLS · Email/DNS · Certificates · Network · Registration (WHOIS) · DMARC · History",
    "Header: risk, criticality, owner, asset state, public/internal, rescan, watch. Tabs: Overview · Compliance roadmap · Exposures · Web/TLS · Email/DNS · Components · Certificates · Network · Registration (WHOIS) · DMARC · History")
sub("Exposures 0.3/1.1 · Registration 0.4 ·", "Roadmap 1.8 · Exposures 0.3/1.1 · Components 1.9 · Registration 0.4 ·")
line("| **Compliance**           |",
     "| **Compliance** | Headline: % of domains fully web-compliant and fully email-compliant. Compliance roadmap: domains at each web step (1.8) and each DMARC phase, and for each domain its next step with the guidance tags that block it. Control-by-control breakdown (HTTPS, HSTS, TLS protocols, ciphers, curves, certificates, SPF, DKIM, DMARC): pass/fail counts, failing domains, guidance, trend | `HistoricalSummariesGraph`, `AggregatedGuidanceSummary`, `DmarcPhaseStepper` — 1.4 (`TieredSummaries` retired) | Web roadmap 1.8 · policy verdict 3.4 |")
sub("validation evidence attached from departmental, SSC and CCCS testing; results history",
    "validation evidence attached from departmental, SSC and CCCS testing (a reference only for Protected B reports); results history")

# ───────────── Work item index ─────────────
line("| 0.9  |", "| 0.9  | Scanner platform health                                                    | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |\n"
     "| 0.10 | Remove deprecated organization `sector` and `zone`                         | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |")
line("| 1.1  |", "| 1.1  | Domain-centred asset model, finding categories, lifecycle, auto-resolve    | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |")
line("| 1.2  |", "| 1.2  | Criticality, owner, scoping, public/internal reachability                  | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |")
line("| 1.7  |", "| 1.7  | Feature flags and data-driven banners                                      | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |\n"
     "| 1.8  | Compliance roadmap replaces tiered summaries                               | DSD-G Web / Email, PSD 4.3.1          |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |\n"
     "| 1.9  | Web component inventory and patch lists                                    | ECSS 2.3.1, CSEMP                     |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |\n"
     "| 1.10 | Tags: shared, categorised, system or operator applied                      | PSD 4.3.1                             |  ✓   |    ✓     |  ✓  |  ✓   |    ✓     |")
line("| 2.1  |", "| 2.1  | Weekly per-org subdomain enumeration, candidate review, registry reconciliation | ECSS 2.3.1, DSD-G DNS 1.1        |  ✓   |    ✓     |  ✓  |      |    ✓     |")
line("| 2.8  |", "| 2.8  | Ports and services → CVE                                                   | ECSS 2.3.1                            |  ✓   |    ✓     |  ✓  |      |    ✓     |")
line("| 2.11 |", "| 2.11 | Optional partner and EASM findings sources                                 | ECSS 2.3.1                            |  ✓   |    ✓     |     |      |    ✓     |")
line("| 5.2  |", "| 5.2  | Ranking, heatmap, peer benchmarking                                        | PSD 4.3.1                             |      |    ✓     |  ✓  |  ✓   |          |")

# ───────────── Phase 0 ─────────────
sub("- **Data:** a `registration` sub-document on the DNS scan result. It moves to the asset in 2.3.",
    "- **Data:** a `registration` sub-document on the DNS scan result, copied to the domain so it can be filtered.")
before_heading("## Phase 1 — Foundations: model, roles, and both views on existing data", r"""
### 0.10 Remove deprecated organization `sector` and `zone`

- **Basis:** —
- **Data:** stop reading and writing `orgDetails.{en,fr}.sector` and `zone`. A migration removes the fields once nothing reads them (`database-migration/`).
- **API:** drop `sector` and `zone` from the `Organization` and `VerifiedOrganization` types, the create and update organization mutations, and the organization, affiliation and verified-organization order-field enums. Remove the sort branches in the organization and verified-organization loaders. If external API clients read the fields, mark them `@deprecated` for one release first.
- **Services:** remove the fields from `services/super-admin` and `services/org-footprint`.
- **FE:** remove sector and zone from `graphql/queries.js`, `graphql/mutations.js`, organization forms and sort options.
- There is no replacement taxonomy. Reports and charts that need a grouping use tags (1.10).
""")

# ───────────── Phase 1 ─────────────
section("### 1.1 Asset + Finding model, lifecycle and auto-resolve", r"""
### 1.1 Domain-centred asset model, finding categories, lifecycle and auto-resolve

- **Basis:** ECSS 2.3.1.
- **Data:**

  - `domains` stays as it is. Add the `domainAssets` collection, the `domainsToAssets` and `assetLinks` edge collections (B1), and a `findings` collection.
  - Decide between one `domainAssets` collection (recommended) and one collection per type (see B1) before Phase 2 starts.
  - `findings.category` is `gc-compliance` or `threat-exposure`. Each finding keeps its detector, evidence, domain and (when set) derived asset, so a false-positive event can carry them.
  - Backfill `gc-compliance` findings from each domain's current negative tags (latest DNS and web scan results), one per domain, guidance tag and endpoint, with `firstSeen` taken from scan history where it's available.
  - Migrate takeover findings and the active `ignoredCves`. `domains.status` and `negativeTags` stay in place for the compliance screens.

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
""")

section("### 1.2 Criticality, owner and sector taxonomy", r"""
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
""")

sub("  - Compliance; Email/DMARC (split `DmarcReportPage.js`); Reports.",
    "  - Compliance, led by full web and email compliance (`TieredSummaries` is retired, see 1.8); Email/DMARC (split `DmarcReportPage.js`); Reports.")
sub("each control's pass %, DMARC phase mix, domain count and sector.",
    "the % of domains fully web-compliant and fully email-compliant, each control's pass %, the DMARC phase and web roadmap step mix (1.8), and domain counts by reachability.")
sub("`gcScorecards(scope: all|verified|psd|pgs, sector, orderBy, period)`",
    "`gcScorecards(scope: all|verified|psd|pgs, reachability, tags, orderBy, period)`")
sub("  - GC Overview with compliance KPIs and trends.", "  - GC Overview with full web and email compliance KPIs and trends.")

before_heading("## Phase 2 — Discovery: build on CCCS and SSC data, fill the gaps", r"""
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
  - EASM web components (if 2.11 resumes the import) and port-scanner banners (2.13) write the same edges with their own `source`.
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
""")

# ───────────── Phase 2 ─────────────
section("## Phase 2 — Discovery: build on CCCS and SSC data, fill the gaps", r"""
## Phase 2 — Discovery: Tracker's own passive collection first

Tracker is unclassified, so its discovery can't depend on Protected B partner data such as CCCS ObservationDeck or SSC attack surface management. Every item in this phase works on Tracker's own collection: public data, DNS, CT logs, and the HTTPS requests Tracker already makes to public web endpoints. If CCCS or SSC later agree an unclassified extract, 2.11 adds it as one more source. Every method in this phase is passive except 2.13 and 2.14, which follow their own guardrails. Every derived asset is stored in `domainAssets` and linked to the domain it came from (B1).
""", any_heading=True)

section("### 2.1 Scheduled subdomain enumeration, candidate review and registry reconciliation", r"""
### 2.1 Weekly per-org subdomain enumeration, candidate review and registry reconciliation

- **Basis:** ECSS 2.3.1; DSD-G DNS 1.1 (register all GC domains and subdomains in the Central Domain Registry Service).
- **Pipeline:**

  - Discovery runs per organization, not per domain. A weekly CronJob publishes one `scans.discovery` message per verified org, carrying all its apexes. Proposed time: Sunday 02:00 America/Toronto, clear of the 20:00 daily scan. Today each message carries one domain (`{domain, orgId}`).
  - `domain-discovery` runs Findomain for each apex in the org and checks liveness. It deduplicates results across the org's apexes and against names any org already claims, then claims new names as `candidate` (today it claims them as `approved`).
  - Each per-org run is recorded in `scanRuns` (0.9): start, apexes, names found and new candidates.
  - A reconciliation job compares Tracker's inventory with the Central Domain Registry Service, once access is agreed (see open items), and flags names missing from either side.

- **Data:** `discovery {source, firstSeen, evidence, origin, runId}` on the claim, where `origin` is department-declared, tbs-discovered or partner; `registry {listed, checkedAt}`. This only adds the flag; it adds no new central enumeration job.
- **API:** `candidates` connection; `reviewCandidates(ids, decision: approve|reject|dependency)`; `requestDiscovery(orgId)` becomes org-scoped and is opened to org admins, limited to one on-demand run per org per week on top of the schedule; a "not in registry" filter.
- **FE Operator:** Assets → Candidates sub-view with bulk approve/reject; an org-level "Run discovery now" button (reviving `SubdomainDiscoveryButton.js`) with the last and next run dates; a badge count in the nav; a "Not in registry" saved view; and an "origin" filter.
""")

sub("- **Data:** `assets(type=ip)` and edges.",
    "- **Data:** `domainAssets(type=ip)` and `domainsToAssets(relation=resolves_to)` edges.")
sub("- **API:** an `Asset` interface with `DomainAsset` and `IpAsset`; `Asset.related(types)`; an asset-type filter.",
    "- **API:** `IpAsset` on the `DomainAsset` interface; `Domain.assets(types)` and `IpAsset.domains`; an asset-type filter.")
sub("`web-processor` upserts `certificate` assets (fingerprint key) and domain→certificate edges,",
    "`web-processor` upserts `domainAssets(type=certificate)` (fingerprint key) and `presents_certificate` edges,")
sub("- **Data:** `assets(type=lookalike_domain)`, linked to the impersonated asset,",
    "- **Data:** `domainAssets(type=lookalike_domain)`, linked to the impersonated domain by an `impersonated_by` edge,")

section("### 2.8 Passive ports, service and technology fingerprints → CVE", r"""
### 2.8 Ports and services → CVE

- **Basis:** ECSS 2.3.1.
- **Pipeline:**

  - Port and service data comes from Tracker's own scanner (2.13) or an unclassified commercial passive dataset (source to be chosen, see open items). CCCS or SSC data is used only if an unclassified extract is agreed (2.11).
  - It produces `domainAssets(type=service)` (ip:port, banner, product, version, CPE), linked from the IP. Banners also feed the component inventory (1.9).
  - CPE → CVE matching moves out of the suspended EASM `kusto_client.py` into a shared matcher that runs over services and the whole component inventory (1.9).
  - It publishes `cve` findings (`threat-exposure`), and passes open-port data to 2.10 for `exposed-management-interface` findings.
  - It also publishes `end-of-life` findings, fed by the end-of-life data in 3.1.

- **API:** `ServiceAsset`; CVE finding fields (CVSS, CWE, match confidence).
- **FE Operator:** Network tab ports and services; CVE findings in Exposures (replacing the "SPIN Top 25" tag).
""")

sub("  - CCCS as the preferred source, so that Tracker relays CCCS threat intelligence rather than buying dark-web data.",
    "  - CCCS as the preferred source, so that Tracker relays CCCS threat intelligence rather than buying dark-web data, provided CCCS can release it at the unclassified level. Otherwise the item waits.")
sub("as `cloud_resource` assets.", "as `domainAssets(type=cloud_endpoint)`, linked by `cname_to` edges.")
sub("- **API:** `CloudResourceAsset`,", "- **API:** `CloudEndpointAsset`,")

section("### 2.11 CCCS, SSC and EASM as findings sources", r"""
### 2.11 Optional partner and EASM findings sources

- **Basis:** ECSS 2.3.1 ("leveraging existing tools where possible").
- **Classification:** Tracker is unclassified. CCCS ObservationDeck and threat-surface data, and SSC attack surface management and vulnerability scan results, are Protected B. Tracker can't ingest them as they are, and no other work item depends on them.
- **Pipeline:**

  - `import-easm-additional-findings` and `add-easm-assets-to-tracker` publish onto `scans.findings.*` and discovery candidates with source `easm`, instead of writing to the database directly. EASM web components go to the component inventory (1.9), not to findings. Unsuspend behind a config flag.
  - If CCCS or SSC release an unclassified extract (for example hostname, finding type, severity and date, without Protected B detail), a connector publishes it with source `cccs` or `ssc`. Until then, departments can record a reference to a CCCS or SSC result on a finding (4.1), without its content.

- **Data:** `findings.source` values `cccs`, `ssc` and `easm`; `sourceAgreements` (partner, agreement reference, classification of the released data, data scope, review date).
- **FE Operator:** the source facet shows any partner source alongside Tracker's own detections.
- **FE Admin:** each source agreement's status, the classification it allows, and the last successful ingest per source.
""")

sub("- **Data:** `assets(type=repository)` with a classification and a linked org.",
    "- **Data:** `domainAssets(type=repository)` with a classification, linked by `referenced_by` edges to the domains it references, so it inherits their org.")
sub("It scans claimed assets in state approved (`confirmed` and `in-scope` after 1.2).",
    "It scans claimed domains in state approved (`confirmed` and `in-scope` after 1.2) whose reachability is `public`, and the IPs they resolve to.")
sub("  - It publishes `service` assets (ip:port, banner, product, version, CPE), and passes open-port data to 2.8 and 2.10.",
    "  - It publishes `domainAssets(type=service)` (ip:port, banner, product, version, CPE), passes banners to the component inventory (1.9), and passes open-port data to 2.8 and 2.10.")
sub("- **Data:** `assets(type=service)`; a `scanPolicy` per org.", "- **Data:** `domainAssets(type=service)`; a `scanPolicy` per org.")
sub("on approved web assets:", "on approved, public web assets:")

# ───────────── Phase 3 ─────────────
sub("  - Compliance failures become scored findings too, so there is one queue.",
    "  - `gc-compliance` findings are scored too, so operators have one queue. Rollups and exec views still report the two categories separately.\n"
    "  - Reachability (1.2) feeds the reachability factor: findings on `internal` domains are weighted lower, never dropped.")
sub("matches them against the technology inventory (2.8).", "matches them against the component inventory (1.9).")
sub("- **FE Operator:** advisory badge on findings, plus an org-scoped advisory banner and page.",
    "- **FE Operator:** advisory badge on findings, plus an org-scoped advisory banner and page. Each advisory links to its patch list (1.9).")
sub("CCCS-only recommendations count toward a separate \"recommended practices\" score, never the policy verdict.",
    "CCCS-only recommendations count toward a separate \"recommended practices\" score, never the policy verdict. The verdict and the compliance roadmap (1.8) use the same required checks, so a domain at the last web and email steps is policy-compliant.")

# ───────────── Phase 4 ─────────────
sub("  - SSC and CCCS results arrive through the 2.11 connectors and attach to matching findings.",
    "  - If an unclassified extract is agreed (2.11), SSC and CCCS results arrive through its connectors and attach to matching findings.\n"
    "  - Evidence stored in Tracker must be unclassified. For Protected B reports (penetration tests, SSC scans), record a reference only: system, report ID and date.")

# ───────────── Phase 5 ─────────────
sub("computes daily per org, sector and GC:",
    "computes daily per org and GC, with every measure split by finding category (`gc-compliance`, `threat-exposure`) and by reachability:")
sub("open findings by severity,", "full web and email compliance and roadmap step mix, open findings by severity,")
section("### 5.2 Ranking, sector view, heatmap, peer benchmarking", r"""
### 5.2 Ranking, heatmap, peer benchmarking

- **Pipeline:** percentiles by department size band (number of in-scope domains). Peer bands are also normalized for criticality mix and onboarding completeness (from 1.5). There is no sector grouping; reports that need one use tags (1.10).
- **API:** peer percentile fields on `gcScorecards`.
- **FE Exec:** department × control heatmap with exposure, ranking by gap to full web and email compliance, and "vs. peers" indicators.
- **FE Operator (dept exec mode):** the org's percentile against peers.
""")
sub("- **FE (both):** `SavedViews` in every table,", "- **FE (both):** `SavedViews` in every table, charts and dashboards that split or filter by tag category (1.10),")
sub("a graph job over asset edges and findings", "a graph job over `domainsToAssets` and `assetLinks` edges and findings")
sub("`Asset.graph(depth)`", "`Domain.graph(depth)`")

# ───────────── Open items, verification ─────────────
sub("- **Data-sharing agreements (2.8, 2.11):** CCCS (ObservationDeck, threat-surface notifications, advisories, leaked-credential intelligence) and SSC (attack surface management, vulnerability scans).",
    "- **Unclassified partner extracts (2.9, 2.11):** whether CCCS (ObservationDeck, threat-surface notifications, leaked-credential intelligence) or SSC (attack surface management, vulnerability scans) can release an unclassified extract. Nothing in the plan depends on it.")
sub("- **Passive port and service data (2.8):** CCCS/SSC data, or a commercial passive dataset where they can't share.",
    "- **Port and service data (2.8):** Tracker's own scanner (2.13) or an unclassified commercial passive dataset.\n"
    "- **Asset storage (1.1):** one `domainAssets` collection (recommended) or one collection per type.\n"
    "- **Web roadmap (1.8):** the proposed web steps, and how the existing `mail` pass maps onto the DMARC phases.\n"
    "- **Reachability rules (1.2):** how `internal` and `unknown` are detected, and whether internal domains count in public-facing compliance KPIs.\n"
    "- **Tag categories (1.10):** the starting categories, which ones are reportable, and who can create tags.\n"
    "- **Discovery schedule (2.1):** the day and time of the weekly run, and the on-demand limit.")
sub("  - an operator filters assets, triages and assigns an exposure, requests a rescan, and sees it auto-resolve;",
    "  - an operator filters assets, triages and assigns an exposure, requests a rescan, and sees it auto-resolve;\n"
    "  - an operator searches components for a product and version range and exports the patch list;\n"
    "  - an operator follows a domain's next steps on the web roadmap and sees it move a step after the fix;")
sub("  - an exec drills down GC → department → asset in read-only mode;", "  - an exec drills down GC → department → domain in read-only mode;")
sub("  - % of assets with an owner and criticality",
    "  - % of domains fully web-compliant and fully email-compliant, and the spread across roadmap steps\n"
    "  - % of assets with an owner and criticality\n"
    "  - % of domains with a confirmed public/internal label\n"
    "  - % of web domains with an identified component inventory")


# ───────────── v2 decision 10: wind down EASM ─────────────
sub('- Reduce the dependency on Microsoft Defender EASM. Tracker\'s own passive discovery is the primary source.',
    '- **EASM (v2).** The Microsoft Defender EASM integration is used only for asset discovery and is being wound down. It is not part of future plans: weekly discovery (2.1) and the CT monitor (2.2) replace it, and 0.11 removes it.\n'
    '- Tracker\'s own passive discovery is the primary source.')
sub("and the \"Additional Findings\" UI was removed (#7528).",
    "and the \"Additional Findings\" UI was removed (#7528). EASM is otherwise used only for asset discovery, and the integration is being wound down.")
sub("| 9 | **Weekly per-org discovery** | Discovery runs once a week per organization across all its apexes, instead of on request per domain | 2.1 |",
    "| 9 | **Weekly per-org discovery** | Discovery runs once a week per organization across all its apexes, instead of on request per domain | 2.1 |\n"
    "| 10 | **EASM wound down** | Defender EASM is used only for discovery today. It is removed (0.11) once weekly discovery is live, and no later item uses it: no EASM findings source, component data or CVE matching | 0.2, 0.11, 2.11 |")
line("| EASM seeding, import and labelling",
     "| Microsoft Defender EASM (seeding, labelling, CVE import) | 🟡 Improve | Used today only for asset discovery (`add-domain-to-easm`, `label-known-easm-assets`, `add-easm-assets-to-tracker`); the CVE import is suspended. Being wound down: weekly discovery (2.1) and the CT monitor (2.2) replace it, then it is removed | 0.11 |")
sub("including the processors' `gc-compliance` findings and the EASM ingest connector.",
    "including the processors' `gc-compliance` findings and any partner connector (2.11).")
sub("source (scanner, CCCS, SSC, EASM, HackerOne, feed)", "source (scanner, HackerOne, feed, and CCCS or SSC if an extract is agreed)")
line("| 0.2  |", "| 0.2  | Resolve the `additionalFindings` collision                                 | —                                     |  ✓   |    ✓     |     |      |          |")
line("| 0.10 |", "| 0.10 | Remove deprecated organization `sector` and `zone`                         | —                                     |  ✓   |          |  ✓  |  ✓   |    ✓     |\n"
     "| 0.11 | Retire the EASM integration                                                | —                                     |  ✓   |    ✓     |  ✓  |      |    ✓     |")
line("| 2.11 |", "| 2.11 | Optional partner findings sources (CCCS, SSC)                              | ECSS 2.3.1                            |  ✓   |    ✓     |     |      |    ✓     |")
section("### 0.2 Resolve the `additionalFindings` collision; decide EASM's future", r"""
### 0.2 Resolve the `additionalFindings` collision

- **Data:** the EASM import (upsert on `{domain}`) and `findings-processor` (upsert on a hash key) can overwrite each other. The EASM import is retired (0.11), so `findings-processor` becomes the only writer. Archive and delete the EASM-shaped documents, which have no `findingKey`. Final home: `findings` (1.1).
- **Pipeline:** keep `import-easm-additional-findings` suspended until 0.11 deletes it.
""")
before_heading("## Phase 1 — Foundations: model, roles, and both views on existing data", r"""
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
""")
sub("  - Migrate takeover findings and the active `ignoredCves`.", "  - Migrate takeover findings (`ignoredCves` is archived in 0.11, not migrated).")
sub("  - EASM web components (if 2.11 resumes the import) and port-scanner banners (2.13) write the same edges with their own `source`.",
    "  - Port-scanner banners (2.13) write the same edges with their own `source`.")
sub("  - CPE → CVE matching moves out of the suspended EASM `kusto_client.py` into a shared matcher that runs over services and the whole component inventory (1.9).",
    "  - A shared CPE → CVE matcher runs over services and the whole component inventory (1.9). It replaces the matching in the EASM import's `kusto_client.py`, which 0.11 deletes.")
section("### 2.11 Optional partner and EASM findings sources", r"""
### 2.11 Optional partner findings sources (CCCS, SSC)

- **Basis:** ECSS 2.3.1 ("leveraging existing tools where possible").
- **Classification:** Tracker is unclassified. CCCS ObservationDeck and threat-surface data, and SSC attack surface management and vulnerability scan results, are Protected B. Tracker can't ingest them as they are, and no other work item depends on them.
- **Pipeline:** if CCCS or SSC release an unclassified extract (for example hostname, finding type, severity and date, without Protected B detail), a connector publishes it onto `scans.findings.*`, and any names onto discovery candidates, with source `cccs` or `ssc`. Until then, departments can record a reference to a CCCS or SSC result on a finding (4.1), without its content.
- **Data:** `findings.source` values `cccs` and `ssc`; `sourceAgreements` (partner, agreement reference, classification of the released data, data scope, review date).
- **FE Operator:** the source facet shows any partner source alongside Tracker's own detections.
- **FE Admin:** each source agreement's status, the classification it allows, and the last successful ingest per source.
- EASM is not a source; it is retired in 0.11.
""")
sub("with `expiresAt` at most 12 months out. Migrate `ignoredCves` into it.", "with `expiresAt` at most 12 months out.")
sub("  - Retire `ignoreCve` / `unignoreCve` after migration.", "  - `ignoreCve` / `unignoreCve` are already removed in 0.11.")

P.write_text(s)
print("ok", len(s.splitlines()), "lines")
