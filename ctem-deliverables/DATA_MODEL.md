# Tracker CTEM: PostgreSQL data model

Updated 17 December 2026.

The target data model for **CTEM_PLAN_v2.md** (v2, updated 17 December 2026), as PostgreSQL tables. The plan moves Tracker off ArangoDB to PostgreSQL as part of the model change (1.12). Each document collection becomes a table and each edge collection becomes a join table. Existing columns come from today's collections; new columns come from the plan. Item numbers (`1.1`, `2.3`…) are plan work items.

- **B1 is the schema of record** for assets and findings. Where this file and B1 differ, B1 wins. This file sets the table names, as 1.12 asks.
- **API names** (types, fields and enum values) follow `tracker-ctem-schema.graphql`. The API maps snake_case columns to its camelCase fields, so the GraphQL shape doesn't change with the database.
- **No active checks.** The work items for port and service scanning, sensitive-artifact probing and zone-transfer checks were dropped on 15 December 2026. Nothing in this file depends on them.
- **Migration.** [Migration from ArangoDB](#migration-from-arangodb-112) maps every collection to its tables and sets out the ETL, the parity checks and the cutover order. It is the only section that describes ArangoDB in detail; elsewhere ArangoDB is named only as what a table replaces.

## Conventions

- **Engine.** PostgreSQL, as agreed on 16 December 2026 (1.12). Version 16 or later *(proposed)*. Extensions: `pg_trgm`, `unaccent` and `pg_stat_statements`. `gen_random_uuid()` is built in. Hosting is Open (see [Hosting](#hosting)).
- **Table names.**
  - Each table takes its collection's name in snake_case: `domainAssets` → `domain_assets`, `domainsToAssets` → `domains_to_assets`. Edge collections become join tables under the same rule (`claims`, `affiliations`, `favourites`).
  - Three scan tables are renamed for clarity *(proposed)*: `dns` → `dns_scans`, `web` → `web_scans`, `webScan` → `web_scan_results`.
  - New tables the plan doesn't name follow the same pattern and are marked *(proposed name)*.
- **Column names** are snake_case: `firstSeen` → `first_seen`. A foreign key column ends in `_id`: `guidanceTag` → `guidance_tag_id`.
- **Keys.**
  - Entity tables have `id uuid primary key default gen_random_uuid()`.
  - Reference data keeps its natural `text` key: `guidance_tags.id` (`https9`), `tags.tag_id`, `cve_catalog.cve_id`, `advisories.advisory_id`, `feature_flags.key`, `untrusted_cas.ca_id`.
  - A join table with no identity of its own has a composite primary key. Join tables the API exposes as nodes (`affiliations`, `claims`, `org_claims_asset`) have an `id` and a unique constraint on the pair.
  - Migrated tables keep a `legacy_key text unique` column (the ArangoDB `_key`) until the last service cuts over. The ETL and the parity checks use it. GraphQL global IDs move to the new `id` *(proposed)*; links that use a domain name or org slug keep working.
- **One-to-many edges become a foreign key column**, not a join table *(proposed)*: `domainsDNS`, `domainsWeb`, `webToWebScans` and `domainsToDmarcSummaries`. Each scan or summary has exactly one parent, so a join table would only add a join.
- **Types.** Standard PostgreSQL types, with this shorthand in the tables:
  - `enum(a, b)`: `text` with `CHECK (col IN ('a', 'b'))`. Check constraints rather than `CREATE TYPE … AS ENUM`, because several value sets are still Open and a check constraint changes in one migration *(proposed)*.
  - `→ table`: a foreign key to that table's primary key (`uuid`, or `text` for reference data).
  - `i18n`: `jsonb` `{en, fr}`. Text that search or sorting uses gets its own `_en` and `_fr` columns instead.
  - Times are `timestamptz`. Rollup days and reporting months are `date`. Durations are `interval`. IP addresses are `inet`.
- **JSON.** Raw scan payloads, evidence, and objects that are read whole and never filtered (counter blocks, configuration) are `jsonb`. Anything queried, joined, sorted or constrained is a column. A `jsonb` column that is filtered has a GIN index.
- **Enum values** are stored in the plan's spelling (`gc-compliance`, `in_progress`, `false_positive`). The API exposes them as upper-case enum values (`GC_COMPLIANCE`, `IN_PROGRESS`, `FALSE_POSITIVE`).
- **Every table** also has `created_at` and `updated_at` (`timestamptz not null default now()`). They aren't repeated below.
- **Change** column:

  | Value | Meaning |
  | ----- | ------- |
  | Kept | Exists in today's collection; same meaning, now a column |
  | **New** | Added by plan v2 |
  | **Changed** | Exists today; shape or meaning changes |
  | **Removed** | Deleted by plan v2; not created in PostgreSQL |
  | **Deprecated** | Kept for now, superseded |

- **Names marked *(proposed)*** aren't fixed by the plan; agree them in Phase 1.
- **Open** marks a choice the plan leaves open. The plan's **Open items** section tracks each one, named here in parentheses, for example (Database hosting).
- **Retention.** 7 years for findings, comments, scan history, rollups and asset history, to back Risk and Compliance Process evidence. Exceptions: `change_events` (13 months), `scan_runs` (90 days, proposed) and data whose PIA sets a shorter period (2.9). See [Partitioning and retention](#partitioning-and-retention).
- **Schema changes** are numbered SQL migrations in `database-migration` (FILE_ARCHITECTURE.md). They run in staging first and in production on promotion (0.16). They replace `database-migration/database.json`, `api/database.json` and `api/src/collection-names.js`.

## Tables at a glance

| Group | Table | Kind | Change | Work items |
| ----- | ----- | ---- | ------ | ---------- |
| Identity and tenancy | [users](#users) | table | Changed | 0.8, 1.1, 1.3, 4.2 |
| | [user_identity_links](#user_identity_links) *(proposed name)* | join table | **New** | 4.7 |
| | [organizations](#organizations) | table | Changed | 0.10, 1.5, 2.21 |
| | [affiliations](#affiliations) | join table | Changed | 1.3, 4.3, 5.2 |
| | [teams](#teams) | table | **New** | 1.11 |
| | [team_memberships](#team_memberships) | join table | **New** | 1.11 |
| | [favourites](#favourites) | join table | Changed | 1.4, 2.5 |
| Domains and claims | [domains](#domains) | table | Changed | 0.4, 0.11–0.13, 1.2, 1.8, 1.9, 1.10, 2.20, 2.22, 2.26, 3.2, 3.4 |
| | [domain_system_tags](#domain_system_tags) *(proposed name)* | join table | **New** | 1.10 |
| | [claims](#claims) | join table | Changed | 1.2, 1.10, 1.11, 2.1, 2.2 |
| | [claim_tags](#claim_tags) *(proposed name)* | join table | Changed | 1.10 |
| Scan results | [dns_scans](#dns_scans) | partitioned table | Changed | 0.4, 2.6, 2.17, 2.18, 2.26 |
| | [web_scans](#web_scans) | partitioned table | Kept | |
| | [web_scan_results](#web_scan_results) | partitioned table | Changed | 0.12–0.15, 1.9 |
| | [mail_tls_scans](#mail_tls_scans) *(proposed name)* | partitioned table | **New** | 2.26 |
| | [selectors, domains_to_selectors](#selectors-and-domains_to_selectors) | table, join table | Kept | |
| Derived assets | [domain_assets](#domain_assets) | table | **New** | 1.1, 1.9, 2.3, 2.4, 2.7, 2.8, 2.10, 2.12, 2.23–2.26 |
| | [domains_to_assets](#domains_to_assets) | join table | **New** | 1.1, 1.9, 2.26 |
| | [asset_links](#asset_links) | join table | **New** | 2.3, 2.8 |
| | [org_claims_asset](#org_claims_asset) | join table | **New** | 2.3 |
| | [asset_org_scope](#asset_org_scope) *(proposed name)* | view | **New** | 1.2, 2.3 |
| | [asset_chokepoints](#graph-traversals) *(proposed name)* | table | **New** | 5.5 |
| Findings and workflow | [findings](#findings) | table | **New** | 1.1, 1.3, 2.16, 3.1, 3.2, 4.1–4.5 |
| | [finding_org_overlays](#finding_org_overlays) | table | **New** | 1.1, 1.11, 3.2, 4.2 |
| | [finding_status_intervals](#finding_status_intervals) *(proposed name)* | table | **New** | 1.1, 5.1 |
| | [finding_acceptances](#finding_acceptances) *(proposed name)* | table | **New** | 4.3 |
| | [finding_comments](#finding_comments) | table | **New** | 4.2 |
| | [tbs_reviews](#tbs_reviews) *(proposed name)* | table | **New** | 1.3, 4.3 |
| | [sla_policies](#sla_policies) | table | **New** | 4.2 |
| | [cve_catalog, cve_cpe_matches](#cve_catalog-and-cve_cpe_matches) | table | **New** | 2.8, 3.1 |
| | [advisories, advisory_products](#advisories-and-advisory_products) | table | **New** | 3.3 |
| | [advisory_findings](#advisory_findings) | join table | **New** | 3.3 |
| | [change_events](#change_events) | partitioned table | **New** | 2.5 |
| | [change_subscriptions](#change_subscriptions) | table | **New** | 2.5 |
| Compliance and rollups | [guidance_tags](#guidance_tags) | table | Changed | 0.12, 1.1, 2.6, 2.26, 4.6 |
| | [scan_summary_criteria, chart_summary_criteria](#criteria) | table | Kept | |
| | [chart_summaries](#chart_summaries) | partitioned table | Changed | 1.5, 1.8, 5.1 |
| | [organization_summaries](#organization_summaries) | partitioned table | Changed | 1.5, 1.8, 1.10 |
| | [org_scorecards](#org_scorecards) | partitioned table | **New** | 1.5, 5.1, 5.2 |
| | [team_summaries](#team_summaries) *(proposed name)* | partitioned table | **New** | 1.11, 5.1 |
| | [component_rollups](#component_rollups) *(proposed name)* | partitioned table | **New** | 1.9 |
| | [Grouped next steps](#grouped-next-steps) | query | **New** | 1.8, 1.11 |
| | [scan_summaries](#scan_summaries) | table | Kept | |
| DMARC | [dmarc_summaries](#dmarc_summaries) | table | Kept | |
| | [ownership](#ownership) | join table | Kept | |
| Tags | [tags](#tags) | table | Changed | 1.10 |
| | [tag_rules](#tag_rules) | table | **New** | 1.10 |
| Platform | [audit_logs](#audit_logs) | partitioned table | Changed | 1.1, 1.3, 1.9, 4.2–4.4, 5.3 |
| | [scan_runs](#scan_runs) | table | **New** | 0.9, 1.1, 2.1 |
| | [feature_flags](#feature_flags) | table | **New** | 1.7 |
| | [banners](#banners) | table | **New** | 1.7, 3.3 |
| | [source_agreements](#source_agreements) | table | **New** | 2.11 |
| | [untrusted_cas](#untrusted_cas) | table | **New** | 2.25 |
| Integrations | [api_tokens](#api_tokens) | table | **New** | 4.4 |
| | [webhooks](#webhooks) | table | **New** | 4.4 |
| | [integrations](#integrations) | table | **New** | 4.4 |
| | [identity_providers](#identity_providers) | table | **New** | 4.7 |
| Reporting | [saved_views](#saved_views) | table | **New** | 5.4 |
| | [dashboards](#dashboards) | table | **New** | 5.4 |
| | [report_schedules](#report_schedules) | table | **New** | 5.4 |
| | [reports](#reports) | table | **New** | 5.3 |

Not created in PostgreSQL:

- `additionalFindings` stays in ArangoDB as the interim findings store until 1.1, which moves its takeover findings into `findings` (see [additionalFindings](#additionalfindings)).
- The six legacy guidance tag collections (see [Legacy guidance tag collections](#legacy-guidance-tag-collections)).
- The `scanPolicies` collection from earlier drafts of this file (opt-in for the dropped active checks). Its discovery schedule fields are covered by `scan_runs`.

### Reference data outside the database

| Data | Location | Work item |
| ---- | -------- | --------- |
| Guidance catalogue: guidance tags and threat guidance entries | `services/guidance/guidance.json`, loaded into [guidance_tags](#guidance_tags) by `services/guidance/guidance.py` | 0.12, 1.1, 4.6 |
| Deprecated GC technologies list | `guidance/deprecated-technologies.json`, checked monthly | 0.15 |
| Cloud provider IP ranges | Refreshed daily; storage not fixed by the plan | 2.15 |
| GC-approved CDN list | Configuration. Open: where it is published and who maintains it (GC-approved CDN list) | 2.22 |
| TLS criteria | `scanners/web-processor/web_processor/tls-guidance.json`, synced by CI. The mail TLS scoring uses the same file (2.26) | 3.5, 2.26 |

---

## Database-wide design

### Partitioning and retention

Tables that grow with every scan or every day are partitioned by time, so retention is a partition drop rather than a mass delete.

| Table | Partition key | Partitions | Retention |
| ----- | ------------- | ---------- | --------- |
| `dns_scans`, `web_scans`, `web_scan_results`, `mail_tls_scans` | `scanned_at` | Range, monthly | 7 years: the oldest monthly partition is dropped once it is 84 months old |
| `change_events` | `at` | Range, monthly | 13 months |
| `audit_logs` | `logged_at` | Range, monthly | The plan sets no period. Partitioning makes a period, once set, a partition drop |
| `chart_summaries`, `organization_summaries`, `org_scorecards`, `team_summaries`, `component_rollups` | `date` | Range, yearly | 7 years |

- **Not partitioned.** `findings` and its child tables are state tables with one row per issue, not per scan. A monthly purge job deletes findings resolved more than 7 years ago, and the delete cascades to overlays, intervals, acceptances and comments. `domain_assets` and the edge tables keep history through `current = false` and `last_seen`; the same job removes edges not seen for 7 years. `scan_runs` is small and pruned daily.
- **Keys.** A partitioned table's primary key includes its partition key, for example `(id, scanned_at)`. A foreign key into a partitioned table uses both columns.
- **Maintenance.** A monthly job creates partitions three months ahead and drops expired ones *(proposed)*. `pg_partman` can do this where the hosting offers it, but the design doesn't depend on it. Each partitioned table has a default partition, and an alarm fires if it holds rows.
- **Reads.** History queries carry a time bound so the planner reads only the partitions it needs. The History tab (2.5) reads the last 13 months by default *(proposed)*. The latest scan of each domain stays on `domains.latest_dns_scan` and `domains.latest_web_scan`, so list screens never read scan partitions.
- **Volume.** 1.12 calls for load tests on the findings queue and the rollups at 7-year volume. The partition sizes above are checked in those tests.

### Search

The four ArangoSearch views from today become indexes on named columns.

| Replaces | Columns | Index | Typical query |
| -------- | ------- | ----- | ------------- |
| `domainSearch` | `domains.domain` | GIN `gin_trgm_ops` | `domain ILIKE '%' \|\| $1 \|\| '%'`, ranked by `similarity(domain, $1)` |
| `organizationSearch` | `organizations.name_en`, `acronym_en`; `name_fr`, `acronym_fr` | Generated `search_en tsvector` (config `english`) and `search_fr tsvector` (config `french_unaccent`), GIN on each; GIN `gin_trgm_ops` on both acronyms for short partial matches | `search_en @@ websearch_to_tsquery('english', $1)` in the reader's language |
| `userSearch` | `users.user_name`, `users.display_name` | GIN `gin_trgm_ops` on each | `ILIKE` on either column |
| `auditLogSearch` | `audit_logs.initiated_by_user_name`, `audit_logs.target_resource` | GIN `gin_trgm_ops` on each, created on every partition | `ILIKE`, bounded by a date range |
| `componentSearch` *(proposed, 1.9)* | `domain_assets.vendor`, `domain_assets.product` where `type = 'component'` | Partial GIN `gin_trgm_ops` | Patch-list search ("nginx", "PHP") |

- Email addresses and domain names don't tokenise well as words, so they use trigram indexes, not full-text search.
- `french_unaccent` *(proposed name)* is a text search configuration that runs `unaccent` before the French stemmer, so "Defense" finds "Défense".
- The `space-delimiter-analyzer` is no longer needed.

### Graph traversals

Asset detail, the Network tab and the graph explorer (5.5) walk short paths: domain → IP → service, or domain → certificate. These are recursive common table expressions over `domains_to_assets` and `asset_links`, with a depth limit and a cycle guard.

Every asset reachable from one domain, to a given depth:

```sql
WITH RECURSIVE reach (asset_id, depth, path) AS (
  SELECT dta.asset_id, 1, ARRAY[dta.asset_id]
  FROM domains_to_assets dta
  WHERE dta.domain_id = $1 AND dta.current
  UNION ALL
  SELECT al.to_asset_id, r.depth + 1, r.path || al.to_asset_id
  FROM reach r
  JOIN asset_links al ON al.from_asset_id = r.asset_id AND al.current
  WHERE r.depth < $2                      -- Domain.graph(depth)
    AND NOT al.to_asset_id = ANY (r.path) -- no cycles
)
SELECT a.id, a.type, a.natural_key, min(r.depth) AS depth
FROM reach r
JOIN domain_assets a ON a.id = r.asset_id
GROUP BY a.id, a.type, a.natural_key;
```

- **Chokepoints (5.5).** The graph job runs the reverse walk: for each shared asset (an IP, certificate or CNAME target), count the distinct domains that link to it and their open findings, through `domains_to_assets` and `findings`. Assets linked from many exposed domains rank first. The job writes its results for `chokepoints(scope)` to a table *(proposed: `asset_chokepoints`, rebuilt nightly)*.
- **Indexes.** `domains_to_assets (domain_id) WHERE current`, `domains_to_assets (asset_id) WHERE current`, and `asset_links (to_asset_id)` beside the `asset_links` primary key. Paths are two or three hops, so no graph extension is needed.

### Row-level security

Row-level security keyed on org is defence in depth. The API still enforces every permission in `lib/authz`; the policies only stop a query bug from returning another org's rows.

- **Settings.** At the start of each transaction, the API sets the caller's scope with `set_config(name, value, true)`, which lasts only for that transaction and is safe behind a transaction-mode connection pool:
  - `tracker.org_ids`: the orgs the user is affiliated with, comma-separated;
  - `tracker.read_all`: `on` for `gc_viewer` and super admins;
  - `tracker.write_all`: `on` for super admins only.

  An unset value matches nothing, so a missing setting fails closed.
- **Tables.** Every table with an `org_id` column has policies. `findings` and `domains` have no `org_id`; their policies use `EXISTS` against `finding_org_overlays` and `claims`. Reference data (`guidance_tags`, `tags`, `cve_catalog`, `advisories`, `untrusted_cas`) has none. Public queries (verified domains and organizations) are allowed by a separate policy on rows of verified organizations.
- **Restricted types** (Classification) stay an API rule (`lib/classification`), because they depend on a permission (`org:sensitive`), not only on the org.

Example policies on the per-org finding overlay:

```sql
ALTER TABLE finding_org_overlays ENABLE ROW LEVEL SECURITY;

CREATE POLICY overlay_read ON finding_org_overlays
  FOR SELECT TO tracker_api
  USING (
    org_id = ANY (string_to_array(current_setting('tracker.org_ids', true), ',')::uuid[])
    OR current_setting('tracker.read_all', true) = 'on'
  );

CREATE POLICY overlay_write ON finding_org_overlays
  FOR UPDATE TO tracker_api
  USING (
    org_id = ANY (string_to_array(current_setting('tracker.org_ids', true), ',')::uuid[])
    OR current_setting('tracker.write_all', true) = 'on'
  );
```

**Database roles** *(proposed)*:

| Role | Used by | Row-level security |
| ---- | ------- | ------------------ |
| `tracker_api` | API | Subject to every policy |
| `tracker_pipeline` | Scanners, processors, services and jobs | `BYPASSRLS`: they work across all orgs, as today |
| `tracker_migrator` | `database-migration` | Owns the schema; not used at runtime |
| `tracker_readonly` | Parity checks and support queries | `BYPASSRLS`, read-only; production use is logged |

Table owners and `BYPASSRLS` roles skip the policies, so service roles never set the scope settings.

### Environments

Staging is the dev deployment (0.16). Every change lands there first.

- **Separate databases.** Staging has its own database, never a copy of production. A seed script fills it with synthetic orgs and users and a bounded set of real public domains, for example Tracker's own and TBS domains. Open: which domains (Staging).
- **Migrations.** The same SQL migrations run in staging when a new `database-migration` image reaches it, and in production when the promotion pull request moves production's pinned tag forward. "Migrations succeed" is one of the promotion checks.
- **Expand, then contract** *(proposed)*. A migration only adds tables and columns, or changes them compatibly. Removals come in a later release. The running API works with both the old and the new schema during a rollout.
- **The ETL** (1.12) runs in staging first, against staging's ArangoDB, and in production only after its parity checks pass in staging.

### Hosting

PostgreSQL is agreed; the hosting is Open (Database hosting, a Gate before 1.1 starts). The design above works on either option. These points differ:

| Point | Managed service in a Canadian region (Cloud SQL or AlloyDB on GCP, Azure Database for PostgreSQL) | CloudNativePG on Tracker's own clusters |
| ----- | ----- | ----- |
| Extensions | `pg_trgm`, `unaccent` and `pg_stat_statements` are on each provider's allow-list and are enabled through its settings. `pg_partman` is offered, but check the version | Anything in the image. The standard images include `pg_trgm` and `unaccent`; `pg_partman` needs a custom image |
| Backups and point-in-time recovery | Automated backups and point-in-time recovery are built in, within the provider's retention window | Base backups and the WAL archive go to object storage (GCS or Azure Blob, like today's `rclone` target), with point-in-time recovery by bootstrapping a new cluster. Tracker owns restore drills |
| High availability | The provider's standby in another zone | Three instances across zones with one synchronous replica *(proposed)* |
| Connection pooling | Azure has PgBouncer built in. On GCP, run a PgBouncer Deployment in the cluster, or the provider's pooling where it is offered | The operator's `Pooler` resource (PgBouncer) |
| Network and credentials | Private IP or private endpoint. Provider IAM or Entra database login is possible | An in-cluster service behind a NetworkPolicy, like today's `db` namespace |
| Portability | Ties the database to one provider | Keeps today's run-anywhere model |

In both cases:

- Pools run in transaction mode, so nothing relies on session state. Scope settings use `set_config(…, true)`, and drivers are configured for transaction pooling (no session-level prepared statements).
- Staging uses the same kind of hosting as production, so migrations are tested on the same engine and extensions.
- The 7-year retention is data kept in the database, not backups. Backups keep their own shorter retention *(proposed)*.

---
## Identity and tenancy

### users

People who sign in.

| | |
| - | - |
| Kind | table |
| Primary key | `id uuid` |
| Written by | API (`user`), `services/super-admin` |
| Read by | API, `detect-decay`, `org-footprint`, `progress-report` |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `user_name` | `text` | Kept | Email address. Unique on `lower(user_name)` |
| `display_name` | `text` | Kept | |
| `password` | `text` | Kept | bcrypt hash |
| `email_validated`, `phone_validated` | `boolean` | Kept | |
| `phone_details` | `jsonb` | Kept | Encrypted phone number for SMS TFA |
| `tfa_send_method` | enum(email, phone, none) | Kept | |
| `tfa_code` | `integer` | Kept | Short-lived TFA code |
| `failed_login_attempts`, `tfa_failed_attempts` | `integer` | Kept | Lockout counters |
| `refresh_info` | `jsonb` `{refreshId, rememberMe, expiresAt}` | Kept | Refresh-token rotation |
| `last_login` | `timestamptz` | Kept | |
| `inside_user` | `boolean` | Deprecated | Becomes the `beta-features` flag audience (1.7) |
| `email_update_options` | `jsonb` (booleans) | Changed | Adds `changesDigest` (2.5) |
| `dismissed_messages` | `jsonb` array of `{messageId, dismissedAt}` | Kept | Banner dismissal |
| `completed_tours` | `jsonb` | Kept | Onboarding |
| `color_mode` | enum(system, light, dark), default `system` | **New** | 0.8. API: `UserPreferences.colorMode` |
| `view_mode` | enum(tabbed, scroll), default `tabbed` | **New** | 0.8. `?view=` overrides it for one link. The default is proposed; Open (View mode) |
| `density` | enum(comfortable, compact), default `comfortable` | **New** | B3, 0.8. `compact` (32px table rows) is an opt-in for heavy users |
| `show_technical` | `boolean`, default `false` | **New** | B3, 0.8. Shows tag IDs, clauses and raw values inline |
| `notification_preferences` | `jsonb` `{newCritical, assignedToMe, slaBreach}` | **New** | 4.2 |
| `last_visit_at` *(proposed name)* | `timestamptz` | **New** | Per-user last-visit marker for Overview "new since last visit" (1.1) |
| `gc_viewer` | `boolean` | **New** | Only if 1.3 picks a user-level flag over a TBS affiliation. Open (`gc_viewer`) |
| `gc_review` *(proposed name)* | `boolean` | **New** | The `gc:review` permission for TBS compliance reviewers, granted by super admins and audit-logged (1.3). Moves to the TBS affiliation if 1.3 picks one. API: `isGcReviewer` |

- **Preferences are columns,** not one `jsonb` object. Each is a closed set with a default, and the API reads them with the user. The API keeps one `preferences { colorMode, viewMode, density, showTechnical }` field (0.8), and the update-preferences mutation accepts all four.
- **Indexes:** unique `lower(user_name)`; trigram indexes for search (see [Search](#search)).

### user_identity_links

SSO account linking (4.7). Replaces the `identityLinks` array on users, because sign-in looks a user up by provider and subject.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `provider_id` | `→ identity_providers` | |
| `subject` | `text` | The provider's subject identifier |
| `user_id` | `→ users`, on delete cascade | |

Primary key `(provider_id, subject)`; index `(user_id)`. Kind: join table **New** *(proposed name)*. Depends on the SSO open item.

### organizations

Departments and agencies.

| | |
| - | - |
| Kind | table |
| Primary key | `id uuid` |
| Written by | API (`organization`), `services/super-admin` |
| Read by | Almost every component |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `name_en`, `name_fr` | `text` | Changed | From `orgDetails.{en,fr}.name`. Columns, because search and sorting use them |
| `acronym_en`, `acronym_fr` | `text` | Changed | From `orgDetails.{en,fr}.acronym` |
| `slug_en`, `slug_fr` | `text` | Changed | Each unique; existing lookups |
| `details` | `jsonb` `{en: {…}, fr: {…}}` | Changed | The remaining `orgDetails` location fields (city, province, country…) |
| `sector`, `zone` | | **Removed** | Deprecated; removed in 0.10 and not created. No replacement taxonomy and no grouping of departments |
| `verified` | `boolean` | Kept | Verified orgs appear in public summaries and exec views |
| `externally_managed` | `boolean` | Kept | |
| `external_id` | `text` | Kept | |
| `policy_psd`, `policy_pgs` | `boolean` | Changed | From `policies {psd, pgs}`. Columns, because rollups filter by policy scope |
| `agent_of_parliament` | `boolean` | **New** | Agents of Parliament are outside PSD 4.3.1 monitoring (PSD 6.4.3). Tracker includes them in every view and labels them on every scorecard and report; they're never excluded (1.5). API: `isAgentOfParliament` |
| `primary_email_domain` | `text` | **New** | Set by org admins, pre-filled from the domain with the most MX traffic in DMARC data. `dns-processor` builds the reversed bilingual alias from it (2.21) |
| `search_en`, `search_fr` | generated `tsvector` | **New** | Replace `organizationSearch` (see [Search](#search)) |

Indexes: unique `slug_en`, unique `slug_fr`; GIN on `search_en` and `search_fr`; trigram on both acronyms.

### affiliations

Membership and role of a user in an organization.

| | |
| - | - |
| Kind | join table `organizations` ↔ `users` |
| Primary key | `id uuid`; unique `(org_id, user_id)` |
| Written by | API (`affiliation`), `services/super-admin` |
| Read by | API, `detect-decay`, `org-footprint` |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `org_id` | `→ organizations`, on delete cascade | Kept | Was `_from` |
| `user_id` | `→ users`, on delete cascade | Kept | Was `_to` |
| `permission` | enum(pending, user, admin, owner, super_admin) | Changed | Adds `gc_viewer` if 1.3 uses a TBS affiliation instead of a user flag (Open, `gc_viewer`). It must not count as org membership |
| `risk_authority` | `boolean` | **New** | Holds delegated authority to accept residual risk in this org (DSM B.2.6.4). Granted by an org owner or admin, never to themselves; audit-logged (4.3) |
| `risk_authority_granted_by` | `→ users` | **New** | `CHECK (risk_authority_granted_by <> user_id)` |
| `risk_authority_granted_at` | `timestamptz` | **New** | |
| `exec_access` | `boolean` | **New** | Department exec mode (`/o/:org/exec`) for department CIOs and DGs (5.2). Open: who grants it (Department exec access) |

Indexes: `(user_id)`. Team membership is in [team_memberships](#team_memberships).

### teams

Teams inside one org (1.11). Larger orgs split work by team; smaller orgs assign to people. Teams are optional, with no size threshold. An org with no teams works exactly as before.

| | |
| - | - |
| Kind | table **New** |
| Primary key | `id uuid`; also unique `(id, org_id)` as the target of the composite foreign keys below |
| Written by | API (`team`: `createTeam`, `updateTeam`, `deleteTeam`, org admins) |
| Read by | API, findings lifecycle job (default team), Notify (assignment alerts), SLA job (4.2), `summaries` (team rollups) |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id` | `→ organizations`, on delete cascade | A team belongs to exactly one org |
| `name` | `text` | Unique per org: `(org_id, lower(name))` |
| `description` | `text` | |
| `contact_email` | `text` | Optional. Assignment notices go here instead of to each member when set (1.11) |
| `created_by` | `→ users` | |

- **Teams never span orgs.** Every table that points at a team does so with a composite foreign key `(team_id, org_id) → teams (id, org_id)`, so a team can only be used inside its own org.
- **Deleting a team** clears it from claims and overlays (`ON DELETE SET NULL (owner_team_id)` and `(assignee_team_id)`, PostgreSQL 15 or later), so those items fall back to unassigned *(proposed)*. The API warns the admin first.
- Open: whether teams need a lead role, and whether a team can be the risk authority's scope (Teams).

### team_memberships

Which users are in which teams (1.11). The plan describes membership as `teamIds[]` on the affiliation; a join table holds the same thing and lets a user be in several teams of one org.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `team_id` | `uuid` | |
| `user_id` | `uuid` | |
| `org_id` | `uuid` | The team's org |

- Primary key `(team_id, user_id)`.
- `(team_id, org_id) → teams (id, org_id)`, on delete cascade.
- `(org_id, user_id) → affiliations (org_id, user_id)`, on delete cascade. Only a member of the org can join its teams, and leaving the org removes the user's team memberships.
- Index `(user_id, org_id)`, for `myQueue` ("my team's work").
- Written by API (`setTeamMembers`, org admins). Kind: join table **New**.

### favourites

A user's watched domains.

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `user_id` | `→ users`, on delete cascade | Kept | Was `_from` |
| `domain_id` | `→ domains`, on delete cascade | Kept | Was `_to`. Shown as the Overview "Watched assets" list (B6, 1.4) |
| `notify` | `boolean` | **New** | Include this domain in the user's changes digest (2.5) |

Primary key `(user_id, domain_id)`. Kind: join table `users` ↔ `domains`. Written and read by API (`domain`).

---

## Domains and claims

### domains

The anchor of the model. Every derived asset, finding and scan hangs off a domain (v2 decision 1). There is no `domains` → `assets` migration.

| | |
| - | - |
| Kind | table |
| Primary key | `id uuid` |
| Written by | API (`domain`), `dns-processor`, `web-processor`, findings lifecycle job (1.1, 1.8), `domain-discovery`, `ct-monitor` (2.2), auto-tagging (1.10), `services/summaries` (2.20) |
| Read by | All |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `domain` | `text` | Kept | Lower-case FQDN; unique. `CHECK (domain = lower(domain))` |
| `hash` | `text` | Kept | Salted hash |
| `last_ran` | `timestamptz` | Kept | Last scan |
| `status` | `jsonb` | Changed | Flat map `{https, hsts, ssl, protocols, ciphers, curves, certificates, spf, dkim, dmarc, policy}`, each `pass`, `fail` or `info`. Adds `securityHeaders` (0.12), `securityTxt` (0.13), `dnssec` (2.6) and `mailTransport` (2.26). `mailTransport` is `fail` when any of `email3`–`email8` is open on the domain, and `info` for a domain with no MX record. It backs the API's mail transport status and its filter. Stays `jsonb` so a new control needs no migration; GIN `jsonb_path_ops` serves the domain-list filters (`status @> '{"https": "fail"}'`) |
| `status.policy` | key in `status` | Changed | Computed only from `required` guidance tags (3.4); always `info` today |
| `phase` | enum(assess, deploy, enforce, maintain) | Changed | DMARC phase, which is the email roadmap (1.8). `maintain` = fully email-compliant. From 1.8 the findings lifecycle job computes it from open `gc-compliance` findings, so a TBS-reviewed false positive or acceptance no longer blocks a step |
| `web_phase` | enum(assess, deploy, enforce, harden) | **New** | Web roadmap step (1.8), computed the same way. `harden` = fully web-compliant. The web steps are proposed (Open, Web roadmap) |
| `negative_tags_dns`, `negative_tags_web` | `text[]` | Kept | Guidance tag IDs, from `negativeTags {dns, web}`. They stay for the compliance screens. Each negative tag whose level in force is `required` or `recommended` also raises a `gc-compliance` finding (1.1) |
| `rcode` | `text` | Kept | DNS response code (NOERROR, NXDOMAIN…) |
| `latest_dns_scan`, `latest_web_scan` | `jsonb` | Kept | Summary of the latest scans, so list screens never read scan partitions |
| `dmarc_location` | `text` | Kept | |
| `has_cyber_rua` | `boolean` | Kept | `dmarc@cyber.gc.ca` in RUA |
| `sends_email` | `boolean` | Kept | From DMARC aggregates |
| `wildcard_sibling`, `wildcard_entry` | `boolean` | Kept | |
| `blocked` | `boolean` | Kept | Scanner blocked |
| `web_scan_pending` | `boolean` | Kept | |
| `archived` | `boolean` | Kept | Super-admin only |
| `ignore_rua` | `boolean` | Kept | Super-admin only |
| `high_availability` | `boolean` | Kept | Super-admin only; feeds the uptime config. 2.22 checks these domains (or those whose criticality implies it) for DoS mitigation and a GC-approved CDN |
| `cvd_enrollment` | `jsonb` `{status, description, reference}` | Kept | HackerOne enrollment. Its GraphQL type moves from the `additional-findings` module to `domain` when that module is removed (1.1) |
| `reachability` … | see [Reachability](#reachability) | **New** | 1.2. Columns, because rollups split by it, filters use it, and the override links to a TBS review |
| `business_service` | `text` | **New** | Business service the domain supports (1.2) |
| `data_classification` | enum(unclassified, protected-a, protected-b) | **New** | Of the service behind the domain, not of data in Tracker (1.2) |
| `compensating_control` | `jsonb` `{kind: waf \| cdn \| other, description, setBy, setAt}` | **New** | Department-declared (1.2) |
| `compensating_control_review_id` | `→ tbs_reviews` | **New** | The risk score (3.2) uses the control as an override of passive CDN/WAF detection only once this review is approved (1.3) |
| `registration` | `jsonb` | **New** | Copied from the latest DNS scan: `{registrar, createdAt, expiresAt, statusCodes, nameservers, checkedAt}` (0.4) |
| `last_active_at` | `timestamptz` | **New** | Last web response, MX or subdomain in use. Registered apexes with none for 180 days are `dns4` candidates unless tagged `defensive-registration` (2.20). Open: whether that tag is a system or operator tag (`defensive-registration`) |
| `edge_provider` | `jsonb` `{name, evidence}` | **New** | Detected from the CNAME chain, ASN (2.3) and response headers, then compared with the GC-approved CDN list (2.22). Open: detection method and list (CDN/WAF detection) |
| `risk_score` | `numeric` | **New** | Asset-level risk from the domain's open findings (3.2). Open: max or combined (Risk score) |
| `php_result` | `jsonb` | Deprecated | Replaced by `component` assets (1.9); dropped once the inventory covers PHP |
| `ignored_cves` | | **Removed** | EASM CVE ignores; archived to the audit log and deleted (0.11). Not migrated into acceptance (4.3) |
| `cve_detected` | | **Removed** | EASM-only (0.11) |

System tags (1.10) are rows in [domain_system_tags](#domain_system_tags), not a column.

Indexes: unique `domain`; trigram on `domain` (search); GIN on `status`; `(reachability)`, `(web_phase)`, `(phase)`.

#### Reachability

Columns in the 1.2 shape. The system value and the operator override stay apart.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `reachability` | enum(public, internal, unknown) | The effective value: the override when it counts, otherwise the system value. Kept up to date in the same transaction as any change below |
| `reachability_system` | enum(public, internal, unknown) | Set by `dns-processor` on each scan; keeps updating under an override |
| `reachability_system_reason`, `reachability_system_set_at` | `text`, `timestamptz` | |
| `reachability_override` | enum(public, internal, unknown) | Null when there is no override |
| `reachability_override_reason`, `reachability_override_set_by`, `reachability_override_set_at` | `text`, `→ users`, `timestamptz` | |
| `reachability_override_review_id` | `→ tbs_reviews` | An override that takes a domain out of public KPIs counts only once this review is approved (1.3) |
| `reachability_disagrees` | generated `boolean` | `reachability_override IS NOT NULL AND reachability_override <> reachability_system`. Flags a disagreement |

- `public`: the domain resolves in public DNS to at least one public IP. `internal`: every resolved IP is private (`all_ips_private`). `unknown`: the name doesn't resolve publicly.
- An operator sets an override with a reason, for example a name that resolves publicly but is firewalled to GC networks.
- It lives on the domain, not the claim, because it describes the name. Derived assets take the most-public reachability of their domains (see [asset_org_scope](#asset_org_scope)).
- The API keeps the 1.2 shape: `reachability {value, system {value, reason, setAt}, override {value, reason, setBy, setAt, tbsReview}}`.
- Open: how `internal` and `unknown` are detected, and whether internal domains count in public-facing compliance KPIs (Reachability rules).

### domain_system_tags

Tags applied to a domain by rules (1.10). Replaces `domains.systemTags`. Operator tags are on [claim_tags](#claim_tags).

| Column | Type | Notes |
| ------ | ---- | ----- |
| `domain_id` | `→ domains`, on delete cascade | |
| `tag_id` | `→ tags` | |
| `rule_id` | `→ tag_rules` | The rule that applied it |
| `set_at` | `timestamptz` | |

Primary key `(domain_id, tag_id)`; index `(tag_id)`. Written by auto-tagging. Kind: join table **New** *(proposed name)*.

### claims

An organization's claim on a domain, and everything the department decides about it.

| | |
| - | - |
| Kind | join table `organizations` ↔ `domains` |
| Primary key | `id uuid`; unique `(org_id, domain_id)` |
| Written by | API (`domain`, `discovery`), `domain-discovery`, `ct-monitor`, `dns-processor` (monitor-only rule) |
| Read by | API, `summaries`, `detect-decay`, findings lifecycle job (per-org overlay) |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `org_id`, `domain_id` | `→ organizations`, `→ domains` | Kept | Were `_from` and `_to` |
| `asset_state` | | **Removed** | Split into the three columns below (1.2). The ETL applies the mapping below |
| `confirmation` | enum(confirmed, candidate, requires-investigation, rejected) | **New** | New discovered names default to `candidate` |
| `scope` | enum(in-scope, monitor-only, out-of-scope) | **New** | Drives the shared scope policy (1.2). Rollups count only `confirmed` + `in-scope` domains |
| `owner_type` | enum(self, third-party, vendor, shared) | **New** | |
| `reviewer_id` | `→ users` | **New** | Who set the current state |
| `reason` | `text` | **New** | |
| `state_changed_at` | `timestamptz` | **New** | |
| `criticality` | `smallint`, `CHECK (criticality BETWEEN 1 AND 4)` | **New** | Tier (1.2). Copied into each finding's per-org overlay. The schema's `CriticalityEnum` treats tier 1 as most critical; the direction is Open (Risk score) |
| `owner_user_id` | `→ users` | **New** | The owning person (1.2) |
| `owner_team_id` | `uuid`; `(owner_team_id, org_id) → teams (id, org_id)` | **New** | The owning team (1.11). Derived assets inherit it, and new findings take it as their default assignee team |
| `owner_contact` | `jsonb` `{name, email}` | **New** | For an owner outside Tracker. `CHECK (owner_contact IS NULL OR owner_user_id IS NULL)` |
| `vendor` | `jsonb` `{name, contact, contractRef}` | **New** | For third-party and vendor domains; linked to CVD (4.5) |
| `first_seen` | `timestamptz` | Kept | |
| `discovery` | `jsonb` | **New** | `{origin: department-declared \| tbs-discovered \| partner, firstSeen, evidence, runId, confidence, reasons: [{signal, source, weight, detail}]}` (2.1, 2.2) |
| `discovery_source` | `text` | **New** | Promoted from `discovery` for filters: `findomain`, `ct-monitor`, `passive-dns`, `reverse-whois`, `operator`, `cccs` or `ssc`. EASM-added domains keep `origin = tbs-discovered` and source `easm` for history (0.11) |
| `registry_listed`, `registry_checked_at` | `boolean`, `timestamptz` | **New** | Central Domain Registry Service reconciliation (2.1). Open: registry access (Central Domain Registry Service) |

The API keeps `owner {user, team, contact}` (1.2, 1.11). A person within a team sets both `owner_user_id` and `owner_team_id`.

Indexes: `(org_id, confirmation)`, `(org_id, scope)`, `(domain_id)`, `(owner_team_id) WHERE owner_team_id IS NOT NULL`.

Mapping from `assetState` (1.2):

| assetState | confirmation | scope | owner_type |
| ---------- | ------------ | ----- | ---------- |
| approved | confirmed | in-scope | self |
| dependency | confirmed | in-scope | third-party |
| monitor-only | confirmed | monitor-only | self |
| candidate | candidate | in-scope | self |
| requires-investigation | requires-investigation | in-scope | self |

Candidate review (`reviewCandidates`, 2.1): approve → `confirmed` + `in-scope` + `self`; reject → `rejected`; dependency → `confirmed` + `in-scope` + `third-party`.

### claim_tags

Operator tags, per org (1.10). Replaces the `claims.tags` array of tag IDs.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `claim_id` | `→ claims`, on delete cascade | |
| `tag_id` | `→ tags` | |
| `set_by` | `→ users` | |
| `set_at` | `timestamptz` | |

Primary key `(claim_id, tag_id)`; index `(tag_id)`. Written by API (`tags`, bulk tagging). Kind: join table, Changed *(proposed name)*.

---

## Scan results

Raw scan payloads stay `jsonb`. Only what is queried or joined is a column.

### dns_scans

One row per DNS scan of a domain. Replaces the `dns` collection and the `domainsDNS` edge.

| | |
| - | - |
| Kind | partitioned table, monthly on `scanned_at` |
| Primary key | `(id, scanned_at)` |
| Written by | `dns-processor` |
| Read by | API (`dns-scan`), `summaries`, `detect-decay` |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `domain_id` | `→ domains` | Changed | Replaces the `domainsDNS` edge |
| `domain` | `text` | Kept | FQDN as scanned |
| `scanned_at` | `timestamptz` | Kept | Was `timestamp` |
| `duration_seconds` | `numeric` | Kept | |
| `base_domain`, `zone_apex` | `text` | Kept | |
| `record_exists` | `boolean` | Kept | |
| `rcode` | `text` | Kept | |
| `resolve_chain` | `jsonb` | Kept | CNAME chain |
| `resolve_ips` | `inet[]` | Kept | Source for `ip` assets (2.3) and the system reachability value (1.2) |
| `cname_record` | `text` | Kept | |
| `mx_records`, `ns_records` | `jsonb` | Kept | `mx_records` includes the diff used for MX-change alerts |
| `zone_dnssec_enabled` | `boolean` | Deprecated | Relies on a resolver's AD flag (`minimal_dnssec_check`). Replaced by `dnssec` (2.6, 2.18) |
| `dnssec` | `jsonb` | **New** | `{signed, validated, algorithms[], keySizes[], dsDigestTypes[], rrsigExpiry}`. Tracker's own validation: DS at the parent, then DNSKEY, then RRSIG. Tags `dns10` (2.6), `dns11`–`dns13` (2.18) |
| `dmarc` | `jsonb` | Kept | `status`, `record`, `phase`, `pPolicy`, `spPolicy`, `pct`, `rua`, plus `positiveTags`, `neutralTags`, `negativeTags` |
| `spf`, `dkim` | `jsonb` | Kept | Status, record, selectors and tags as above |
| `registration` | `jsonb` | **New** | RDAP result: `{registrar, createdAt, expiresAt, statusCodes, nameservers}` (0.4) |
| `caa`, `bimi` | `jsonb` | **New** | DNS extras (2.6), each with neutral (`informational`) tags that raise no findings |
| `mta_sts` | `jsonb` | **New** | 2.26. `{record, mode: enforce \| testing \| none, maxAge, mxPatterns[], fetchedAt, fetchError}`. `record` is the `_mta-sts` TXT record. The rest comes from the policy file fetched over HTTPS from `mta-sts.<domain>`. Tags `email6`, `email7` |
| `tls_rpt` | `jsonb` | **New** | 2.26. `{record, rua[]}` from the `_smtp._tls` TXT record. A neutral tag only; no finding |
| `dane` | `jsonb` | **New** | 2.26. `{tlsa: [{mxHost, usage, selector, matchingType, data}], dnssecSigned, matches: [{mxHost, match}]}`. TLSA records come from `_25._tcp.<mx host>`. A match counts only when the zone holding the TLSA records is DNSSEC-signed. Tags `email6`, `email8` |
| `mail_tls` | `jsonb` | **New** (interim) | 2.26, until 1.1. One entry per MX host: `{mxHost, ip, scannedAt, starttlsOffered, protocols[], cipherClasses, curves[], certificateChain, positiveTags, negativeTags}`. See [Mail transport before 1.1](#mail-transport-before-11) |
| `srv_records` | `jsonb` | **New** | Common SRV names per apex and mail domain (2.17). A target that doesn't resolve, or resolves to a released cloud IP, raises `dns9`. Directory-service SRV records get a neutral tag |

Index: `(domain_id, scanned_at DESC)`. History and diffs (2.5) read it with a time bound.

`mta_sts`, `tls_rpt` and `dane` stay `jsonb`. Nothing filters on them directly: the domain-list filter uses `domains.status.mailTransport`, and `summaries` reads the latest scan of each domain once a day for the exec columns. If a screen later filters by MTA-STS mode, `mta_sts_mode` becomes a column then.

The `email3`–`email8` tags for a mail domain go in this row's negative tags, before and after 1.1, so the compliance screens read them as they read the other email tags.

Positive and neutral tags stay here as evidence. Only negative tags at `required` or `recommended` level raise findings (v2 decision 2). A level is in force only from the tag's `counts_from` date.

### web_scans

One row per web scan of a domain; parent of one `web_scan_results` row per resolved IP. Replaces the `web` collection and the `domainsWeb` edge.

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `domain_id` | `→ domains` | Changed | Replaces the `domainsWeb` edge |
| `domain` | `text` | Kept | |
| `scanned_at` | `timestamptz` | Kept | Was `timestamp` |

Kind: partitioned table, monthly on `scanned_at`; primary key `(id, scanned_at)`; index `(domain_id, scanned_at DESC)`. Written by `dns-processor`; read by API (`web-scan`) and `summaries`.

### web_scan_results

Web scan results for one IP of a domain. Replaces the `webScan` collection and the `webToWebScans` edge.

| | |
| - | - |
| Kind | partitioned table, monthly on `scanned_at` |
| Primary key | `(id, scanned_at)` |
| Written by | `dns-processor` (creates), `web-processor` (completes) |
| Read by | API, `summaries`, `detect-decay` |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `web_scan_id`, `scanned_at` | `(web_scan_id, scanned_at) → web_scans (id, scanned_at)` | Changed | Replaces the `webToWebScans` edge. `scanned_at` is the parent's, so both rows sit in the same month |
| `domain_id` | `→ domains` | **New** | Copied from the parent so per-domain reads skip a join *(proposed)* |
| `status` | enum(pending, complete) | Kept | |
| `ip_address` | `inet` | Kept | |
| `is_private_ip` | `boolean` | Kept | Feeds the system reachability value (1.2) |
| `tls_result` | `jsonb` | Changed | Protocols, ciphers, curves, certificate chain, CRLite revocation, PQC, plus positive, neutral and negative tags. Each chain entry gains `publicKey {type, size, curve}` (0.14). `ssl26` and `ssl27` cover keys and signatures; the chain also feeds the untrusted-CA match (2.25) |
| `connection_results` | `jsonb` | Changed | HTTP chain, HSTS, redirects, security.txt, plus tags. Adds `securityHeaders {csp, frameAncestors, xFrameOptions}` (0.12, `web1`, `web2`); security.txt is scored as `web5`/`web6` (0.13) |
| `support_status` | `jsonb` `{deprecatedOn, source}` | **New** | Deprecated GC technology from headers (0.15, `atr1`). Moves to `component` assets when 1.9 ships |
| `components` | `jsonb` array of `{product, version, cpe, evidence}` | **New** | Raw fingerprint matches before they're upserted as `component` assets (1.9) |

Indexes: `(web_scan_id, scanned_at)`, `(domain_id, scanned_at DESC)`.

### mail_tls_scans

One row per mail TLS check of one MX host address (2.26) *(proposed name)*. It follows the `web_scan_results` pattern: the values that are queried are columns, and the full result with its tags is `jsonb`.

| | |
| - | - |
| Kind | partitioned table **New**, monthly on `scanned_at` |
| Primary key | `(id, scanned_at)` |
| Written by | `dns-processor` (the mail TLS results consumer), from 1.1 |
| Read by | API (`dns-scan`: `DnsScan.mailTls`), `dns-processor` (DANE match and tags), `summaries` |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `domain_asset_id` | `→ domain_assets` | The `service` asset of the MX host (see [domain_assets](#domain_assets)) |
| `mx_host` | `text` | Lower-case host name, as published in MX records |
| `ip`, `port` | `inet`, `integer` | The address checked; `port` is 25 |
| `scanned_at` | `timestamptz` | Partition key |
| `reachable` | `boolean` | False when the connection failed or timed out. An unreachable host raises no tag, because "no answer" isn't "no encryption" |
| `starttls_offered` | `boolean` | STARTTLS in the EHLO reply. False raises `email3` |
| `protocols` | `text[]` | Accepted TLS versions, for example `{TLSv1.2, TLSv1.3}` |
| `cipher_classes` | `jsonb` | Accepted cipher suites grouped by their ITSP.40.062 class from `tls-guidance.json`, the same classes as web TLS |
| `curves` | `text[]` | Accepted key exchange groups |
| `certificate_chain` | `jsonb` | Summary: `{leafFingerprintSha256, subject, sans, issuer, notBefore, notAfter, trusted, hostnameMatch, publicKey {type, size, curve}}` |
| `certificate_valid` | `boolean` | Trusted, in date and matching the host. False raises `email5` |
| `tls_result` | `jsonb` | The full result with its positive, neutral and negative tags (`email3`–`email5`) |

- **One check per host, many domains.** A shared gateway is one asset, so it is checked once a day and its rows serve every domain linked to it by `mx_for`.
- **Latest result.** The latest summary per host is copied to `domain_assets.attributes.latestMailTls` *(proposed)*, so domain screens never read scan partitions, as with `domains.latest_dns_scan`.
- **`DnsScan.mailTls`** resolves through the domain's current `mx_for` rows to the latest `mail_tls_scans` row of each host at or before the DNS scan's `scanned_at`.
- Indexes: `(domain_asset_id, scanned_at DESC)`, `(mx_host, scanned_at DESC)`.

#### Mail transport before 1.1

`domain_assets` and `mail_tls_scans` arrive with 1.1. Until then, the interim storage is on the DNS scan result.

- `dns-processor` copies the latest result for each of the domain's MX hosts into the DNS result's `mailTls` list. It raises `email3`–`email8` in that result's `negativeTags`. Before the move these are fields of the ArangoDB `dns` document. The ETL copies them into `dns_scans.mail_tls`.
- From 1.1, new results go to `mail_tls_scans`, and `dns_scans.mail_tls` stays null on new rows. The API reads either source behind the same `DnsScan.mailTls` field.
- The latest result per host waits between the check and the next DNS scan in a NATS key-value bucket (FILE_ARCHITECTURE.md, Pipeline). That bucket is a cache, not the record.

### selectors and domains_to_selectors

DKIM selectors per domain.

| Table | Kind | Columns | Written by |
| ----- | ---- | ------- | ---------- |
| `selectors` | table | `id uuid`, `selector text` (unique) | `update-selectors` |
| `domains_to_selectors` | join table, primary key `(domain_id, selector_id)` | `domain_id → domains`, `selector_id → selectors`, `first_seen`, `last_seen` | `update-selectors` (prunes rows older than a year in production) |

Unchanged in meaning.

---

## Derived assets

### domain_assets

Everything Tracker learns about a domain that isn't the domain itself (v2 decision 1).

**Storage.** This file uses one table with a `type` column, which the plan recommends (B1). Asset detail, the graph explorer (5.5) and finding lookups are then one join from the domain, and `findings` and the edge tables have one foreign key target.

- The alternative is one table per type (`ips`, `certificates`, `services`, `components`…), each with its own columns, join table and loaders.
- PostgreSQL also allows a middle way: a thin `domain_assets` parent (`id`, `type`, `natural_key`) with a one-to-one detail table per type. It keeps one foreign key target and gives each type its own columns.
- The choice is Open until 1.1 decides it, before Phase 2 starts (Asset storage). The API shape is the same either way.

| | |
| - | - |
| Kind | table **New** |
| Primary key | `id uuid`; unique `(type, natural_key)`, so a shared asset (an IP or certificate used by many domains) is one row |
| Written by | `dns-processor` (ip; service for MX hosts, 2.26), `web-processor` (certificate, component, cloud_endpoint), the passive service data connector (service, 2.8), `lookalike-scanner` (2.7), repository discovery (2.12) |
| Read by | API (`domain-asset`, `software`), `finding-enrichment`, `summaries`, the graph job (5.5) |

Common columns:

| Column | Type | Notes |
| ------ | ---- | ----- |
| `type` | enum(ip, certificate, service, component, cloud_endpoint, lookalike_domain, repository) | |
| `natural_key` | `text` | `ip`, certificate SHA-256, `ip:port` (or `mx-host:25` for an MX host, 2.26), CPE (or `product@version`), endpoint host, lookalike FQDN, repository URL |
| `first_seen`, `last_seen` | `timestamptz` | Across all linking domains |
| `sources` | `text[]` | Detectors that have seen it |
| `risk_score` | `numeric` | Asset-level risk from its open findings (3.2). Open: max or combined (Risk score) |
| `ip` | `inet` | `ip` and `service` |
| `port` | `integer` | `service` |
| `host` | `text` | `service` named by host rather than IP: MX hosts (2.26). Lower-case |
| `vendor`, `product`, `version`, `cpe` | `text` | `component` and `service`. Patch lists (1.9) and the CPE → CVE matcher (2.8) join on them |
| `not_after` | `timestamptz` | `certificate`. Expiry (2.4) |
| `untrusted_ca_id` | `→ untrusted_cas` | `certificate`. Null when nothing matches (2.25) |
| `attributes` | `jsonb` | Every other per-type field (below) |

Check constraints keep each type's required columns set, for example `CHECK (type <> 'service' OR (port IS NOT NULL AND (ip IS NOT NULL OR host IS NOT NULL)))`. An MX host has a `host` and port 25 but no single IP, because it can resolve to several.

A derived asset has no claims. Its org, scope, criticality, owner and reachability aren't stored; they come from the domains that link to it (see [asset_org_scope](#asset_org_scope)). When those domains disagree, it takes the highest criticality and the most-public reachability (B1). The one exception is a domainless IP with an [org_claims_asset](#org_claims_asset) row.

Fields by type (promoted columns in **bold**, the rest in `attributes`):

| Type | Fields | Work item |
| ---- | ------ | --------- |
| `ip` | **`ip`**, `version` (4/6), `asn`, `asnOrg`, `provider`, `country`, `isPrivate`. ASN, provider and country come from a local MaxMind / IP-to-ASN database | 2.3 |
| `certificate` | **`not_after`**, **`untrusted_ca_id`**, `fingerprintSha256`, `subject`, `issuer`, `issuerOrg`, `serial`, `notBefore`, `sans`, `publicKey {type, size, curve}`, `signatureHashAlgorithm`, `untrustedCa {matchedField, matchedValue, listVersion}`. Tracker stores only the fingerprint and the matched DN attribute values from the untrusted-CA check, never more of the certificate | 0.14, 2.4, 2.25 |
| `service` | **`ip`**, **`port`**, **`host`**, **`vendor`**, **`product`**, **`version`**, **`cpe`**, `protocol`, `banner`, `role: printer \| remote-access \| mx`, `source` (the passive dataset name, `cccs`/`ssc` from the partner pipeline, 2.11, or `dns-scanner` for MX hosts). Tracker doesn't scan ports. Open: which passive dataset (Port and service data). MX hosts (`role: mx`, 2.26) also carry `latestMailTls {starttlsOffered, protocols, certificateValid, scannedAt}`. Their checks are in [mail_tls_scans](#mail_tls_scans) | 2.8, 2.23, 2.24, 2.26 |
| `component` | **`vendor`**, **`product`**, **`version`** (null when hidden), **`cpe`**, `versionKnown`, `category: web-server \| language-runtime \| framework \| cms \| library \| app-server \| other`, `endOfLife`, `eolDate`, `supportStatus {deprecatedOn, source}` (from 0.15) | 0.15, 1.9, 2.24, 3.1 |
| `cloud_endpoint` | `provider`, `serviceKind` (blob, s3, gcs, app hosting…), `endpoint`. Tracker records the endpoint only and never reads or lists its contents | 2.10 |
| `lookalike_domain` | `fqdn`, `permutation` (hyphen, homoglyph, TLD swap…), `registered`, `registrar`, `registeredAt`, `hasMx`, `hasWeb`. The CCCS referral is on the finding (`external_refs.cccsReferral`), not the asset | 2.7 |
| `repository` | `url`, `host` (GitHub…), `ownerAccount`, `classification: sanctioned \| employee-created \| vendor-owned \| unrelated-third-party`, `classifiedBy`, `classifiedAt`. An asset, not a finding. The employee-created class needs a privacy check before go-live (Employee-created repositories) | 2.12 |

Indexes: unique `(type, natural_key)`; `(vendor, product, version) WHERE type = 'component'` (patch lists); `(host) WHERE host IS NOT NULL` (MX hosts); `(not_after) WHERE type = 'certificate'` (expiry); `(untrusted_ca_id) WHERE untrusted_ca_id IS NOT NULL` (re-match job); GiST `inet_ops` on `ip` (GC-attributed ranges, 2.3); trigram on `vendor` and `product` for components (see [Search](#search)).

### domains_to_assets

Links each domain to the derived assets that come from it. Org, scope and reachability flow along these rows.

| | |
| - | - |
| Kind | join table `domains` ↔ `domain_assets` **New** |
| Primary key | `id bigint` identity; unique `NULLS NOT DISTINCT (domain_id, asset_id, relation, ip, port)` |
| Written by | The same detectors as `domain_assets` |
| Read by | API, `summaries`, enrichment, graph job |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `domain_id` | `→ domains`, on delete cascade | |
| `asset_id` | `→ domain_assets`, on delete cascade | |
| `relation` | enum(resolves_to, presents_certificate, runs_component, cname_to, impersonated_by, referenced_by, mx_for) | `mx_for` (2.26): the asset is a mail server for the domain. `dns-processor` writes one row per MX host of the domain, with the MX preference in `evidence` |
| `source` | `text` | Detector. Passive service banners (2.8) write `runs_component` rows with their own source |
| `first_seen`, `last_seen` | `timestamptz` | Per domain |
| `current` | `boolean` | False once the next covering scan no longer sees it; history is kept |
| `ip`, `port` | `inet`, `integer` | For `runs_component` and `presents_certificate`: which endpoint |
| `evidence` | `jsonb` | For example the header or banner a component was read from (1.9) |

Indexes: `(domain_id, relation) WHERE current`; `(asset_id) WHERE current`.

- **Shared mail gateways** (2.26). An MX host used by many domains, for example an SSC-run gateway or a Microsoft 365 host, is one `service` asset with one `mx_for` row per domain. It is checked once and its result serves every linked domain. An `mx_for` row goes to `current = false` when the MX record is removed. How findings on a shared gateway are routed is Open (SSC-run mail gateways).
- **Component rollup** (1.9). `services/summaries` reads the current `runs_component` rows each day (see [component_rollups](#component_rollups)).

### asset_links

Links between derived assets.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `from_asset_id`, `to_asset_id` | `→ domain_assets`, on delete cascade | |
| `relation` | enum(exposes_service) *(proposed)* | ip → service. The plan doesn't name `assetLinks` relations |
| `first_seen`, `last_seen` | `timestamptz` | |
| `current` | `boolean` | *(proposed)*, as on `domains_to_assets` |

Primary key `(from_asset_id, to_asset_id, relation)`; index `(to_asset_id)`. Kind: join table **New** (2.3, 2.8). Written by `dns-processor` and the passive service data connector.

### org_claims_asset

An organization's claim on a derived asset that no claimed domain links to. Today that means only a domainless IP: an IP in a GC-attributed range (by ASN or registry record) that no claimed domain resolves to (B1, 2.3).

| | |
| - | - |
| Kind | join table `organizations` ↔ `domain_assets` **New** |
| Primary key | `id uuid`; unique `(org_id, asset_id)` |
| Written by | The IP enrichment step (2.3) creates candidates; API (`discovery`, `reviewCandidates`) records decisions |
| Read by | API, `summaries`, findings lifecycle job |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id`, `asset_id` | `→ organizations`, `→ domain_assets` | The API accepts only `type = 'ip'` assets |
| `confirmation`, `scope`, `owner_type` | enum | Same values as [claims](#claims). Created as `candidate` and reviewed like a candidate domain |
| `reviewer_id`, `reason`, `state_changed_at` | `→ users`, `text`, `timestamptz` | |
| `criticality` | `smallint` (1–4) | As on claims |
| `owner_user_id`, `owner_team_id`, `owner_contact` | as on claims | Same composite team key (1.11) |
| `discovery` | `jsonb` `{source, evidence, firstSeen, confidence, reasons}` | For example the ASN or registry record of the range |

Once approved it gives the IP an org, scope and owner. API: `AssetClaim`, `IpAsset.claims`.

### asset_org_scope

A view that gives each derived asset its orgs *(proposed name)*. It unions current `domains_to_assets` rows joined to `claims` with approved `org_claims_asset` rows, and returns per asset and org: the scope, the highest criticality, the most-public reachability and the owner. The API, `summaries` and the findings lifecycle job read it instead of repeating the rule. If load tests show it is slow, it becomes a materialized view refreshed after each lifecycle run *(proposed)*.

---
## Findings and workflow

### findings

One model for every issue on a domain or derived asset, in two categories (v2 decisions 2 and 15). B1 is the schema of record.

| | |
| - | - |
| Kind | table **New** (replaces `additionalFindings` in 1.1) |
| Primary key | `id uuid`; unique `finding_key` (the dedupe key, see [Dedupe key](#dedupe-key)) |
| Written by | `findings-processor` and the findings lifecycle job (create, `last_seen`, `consecutive_misses`, auto-resolve, reopen, `purge_overdue_at`), `finding-enrichment` (enrichment, CVE columns, overlay risk), API (status, assignee, due-date override, acceptance, validation, external refs), SLA job (due dates), expiry job (acceptances), ITSM connectors (ticket status), `cvd-enrollment` (HackerOne reports) |
| Read by | API, `summaries`, `webhook-dispatcher`, ITSM and SIEM connectors, `cvd-enrollment` |
| Retention | 7 years after `resolved_at` |

**Identity**

| Column | Type | Notes |
| ------ | ---- | ----- |
| `finding_key` | `text` | SHA-256 of the dedupe key. Unique |
| `category` | enum(gc-compliance, threat-exposure) | Follows the guidance entry (see [Category](#category)). Reported separately in every rollup |
| `domain_id` | `→ domains`, not null | Always set |
| `domain_asset_id` | `→ domain_assets` | When the finding is on a derived asset |
| `type` | `text` | See [Finding types](#finding-types) |
| `guidance_tag_id` | `→ guidance_tags`, not null | A requirement tag for `gc-compliance` (for example `dns5`, `web1`, `ssl26`) or a threat guidance entry for `threat-exposure` (for example `threat-cve`) |
| `source` | enum(tracker, hackerone, cccs, ssc) | `cccs` and `ssc` are partner findings from the aggregated pipeline (2.11), once it is agreed. No `easm` |
| `detector` | `text` | `dns-processor`, `web-processor`, `subdomain-takeover`, `lookalike-scanner`, the CVE matcher… Carried on `findings.events.false_positive` events for detector-owner review |
| `endpoint_host`, `endpoint_ip`, `endpoint_port` | `text`, `inet`, `integer` | B1 `endpoint {host, ip, port}`. Part of the dedupe key |
| `subject` | `text` | `threat-exposure` dedupe subject, for example a CVE ID or a credential hash. For `gc-compliance`, the endpoint, as `findings-processor` uses it today |

**Instance**

| Column | Type | Notes |
| ------ | ---- | ----- |
| `evidence` | `jsonb` `{host, url, port, observed, proof}` | `observed` is the value the check saw: the DMARC record, the header, the cipher list or the certificate fingerprint. Processors publish it with the finding event; it never carries tag text. `proof` is short and redacted; never secrets, file contents or plaintext passwords. `untrusted-certificate` findings add `{fingerprint, chainPosition: leaf \| intermediate, matchedField, matchedValue, caId, listVersion}` (2.25) |
| `confidence` | enum(suspected, probable, confirmed) | Raised by a confirmed validation (4.1) |
| `severity` | enum(critical, high, medium, low, info) | |
| `severity_source` | enum(tag-default, detector, enrichment) | Tag default is the entry's `default_severity` |
| `first_seen`, `last_seen` | `timestamptz` | `first_seen` is kept when a resolved finding reopens |
| `occurrence_count` | `integer` | |
| `raw` | `jsonb` | Original event, as today. Restricted types keep minimal evidence here too |

**Lifecycle**

| Column | Type | Notes |
| ------ | ---- | ----- |
| `status` | enum(open, in_progress, resolved, accepted, false_positive) | See [Status and transitions](#status-and-transitions) |
| `resolved_at` | `timestamptz` | When the last open interval resolved |
| `resolution` | enum(rescan, feed, manual, tag-retired) | How it resolved. `tag-retired` findings are left out of MTTR |
| `consecutive_misses` | `smallint` | Covering scans in a row that didn't see it. Two resolve it |
| `last_covered_run_id` | `→ scan_runs`, on delete set null | Run that last covered this check; used by auto-resolve (1.1) |
| `backfilled` | `boolean` | True for findings backfilled in 1.1 (see [Backfill](#backfill-11)) |
| `false_positive_review_id` | `→ tbs_reviews` | TBS review of a false positive on a `gc-compliance` finding (1.3). Null on `threat-exposure` findings, where none is needed |

`statusHistory` is the child table [finding_status_intervals](#finding_status_intervals).

**Context**

| Column | Type | Notes |
| ------ | ---- | ----- |
| `validation` | `jsonb` | `{source: department \| ssc \| cccs \| hackerone, result: confirmed \| not-reproducible \| fixed, evidence, testedAt, recordedBy}` (4.1). Evidence must be unclassified; for Protected B reports, a reference only (system, report ID, date). `jsonb` while the shape is Open (Validation shape); a history would become a child table |
| `validation_requested` | `boolean` | Set by `requestValidation` (4.1) |
| `kev`, `kev_due_date` | `boolean`, `date` | Enrichment (3.1). Columns, because filters, the risk score and the due date use them |
| `epss`, `epss_percentile` | `numeric` | Enrichment (3.1) |
| `exploit_available`, `fix_available` | `boolean` | Enrichment (3.1). Re-computed when the mirrored feeds change |
| `cve_id`, `cvss`, `cwe`, `match_confidence` | `text`, `numeric`, `text[]`, `text` | On `cve` findings (2.8, 3.1). API: `Finding.cve` (`CveDetails`). No foreign key to `cve_catalog`, because the mirror can lag a match |
| `purge_overdue_at` | `timestamptz` | 2.16. Set by the lifecycle job once an open `dns5`–`dns8` finding has been open 24 hours from `first_seen` (DSD-G DNS 2.3). A flag on the dangling finding, not a separate finding or tag |
| `external_refs` | `jsonb` | `{hackerone: {reportId, state, url, receivedAt}, itsm: [{system, ticketId, url, state}], cccsReferral: {status, referredAt, reference}}` (2.7, 4.4, 4.5) |
| `restricted` | `boolean` | True for restricted types (see [Restricted types](#restricted-types)) |

No tag content is stored on a finding. The name, guidance, next steps, links, requirement, level, control, roadmap step and default severity all come from the guidance entry.

Indexes: unique `finding_key`; `(domain_id, status)`; `(domain_asset_id, status) WHERE domain_asset_id IS NOT NULL`; `(category, status)`; `(guidance_tag_id, status)` (tag retirement, re-pointing and grouped next steps); `(kev) WHERE kev`; `(purge_overdue_at) WHERE purge_overdue_at IS NOT NULL`; GIN `jsonb_path_ops` on `external_refs` (ticket and report lookups by connectors).

#### Guidance tag versus finding

B1 splits the repeatable part from the occurrence.

- **The guidance tag is reference data.** It lives in [guidance_tags](#guidance_tags), loaded from the catalogue. It holds the name, guidance and next steps, links, EN/FR text, requirement, level, `counts_from`, control, roadmap step and default severity.
- **The finding is instance data plus a `guidance_tag_id`.** It holds evidence, first and last seen, lifecycle, the per-org overlay, validation and external references.
- **`Finding.guidance` resolves at read time,** from the catalogue, in the reader's language (1.1). An edit to a tag's text or links shows on every finding at once. The finding's display title also resolves from the entry's name.
- Ticket content (4.4) follows the same split: title, guidance, next steps and links come from the entry in the integration's language; evidence, first seen, due date and a link back come from the finding.

#### Category

The category follows the guidance entry the finding references.

- A negative tag whose level in force is `required` or `recommended` raises a `gc-compliance` finding. This covers the processors' tags and any detector whose result breaks an Appendix G or H requirement, for example takeovers (`dns5`/`dns6`), lookalikes (`dns2`/`dns3`) and exposed printers (`prn1`).
- Positive tags, and neutral tags (`informational`), stay on scan results. They never raise findings. A new tag acts as `informational` until its `counts_from` date.
- Every other finding is `threat-exposure` and references a threat guidance entry.
- `untrusted-certificate` (2.25) stays `threat-exposure` until a GC requirement is confirmed.

#### Dedupe key

- `gc-compliance`: (domain or derived asset, `guidance_tag_id`, endpoint). In `findings-processor` terms, `findingType` is the finding type, `reasonCode` is the guidance tag ID and `subject` is the endpoint.
- `threat-exposure`: (asset, type, subject, endpoint). The subject is, for example, a CVE ID or a credential hash.
- `finding_key` is the SHA-256 of these parts plus `source`, joined as `findings-processor` joins them today, so a partner report and Tracker's own detection of the same issue stay separate rows (2.11). How the two merge is Open (Partner aggregated pipeline).
- **Asset part** *(proposed)*: the domain's FQDN, or the derived asset's `type` and `natural_key`, instead of today's ArangoDB `_key`. Keys then survive the move and never depend on surrogate IDs. The ETL recomputes the keys of migrated takeover findings the same way.
- `findings-processor` upserts with `INSERT … ON CONFLICT (finding_key) DO UPDATE`.

#### Status and transitions

- **Auto:**
  - `open` or `in_progress` becomes `resolved` (resolution `rescan`) after two consecutive scans that covered the check no longer see it. Every scan run records the checks it ran (`scan_runs.checks_covered`).
  - A resolved finding that reappears reopens the same row. It keeps `first_seen` and starts a new interval in `finding_status_intervals`.
  - An expired acceptance returns to `open` with a fresh SLA from the reopen date.
- **Manual:**
  - Org members move a finding to `in_progress`.
  - Risk authorities move it to `accepted` (4.3); an approver can't approve their own request, and `gc_viewer` and super admins can't approve.
  - Org admins move it to `false_positive`.
  - On `gc-compliance` findings, `accepted` and `false_positive` change compliance numbers only after TBS review (1.3). Until then the change shows as "pending TBS review" and the finding still counts.
- `fixed` is a validation result (4.1), not a status. It triggers a rescan, and the finding resolves when the rescans confirm the fix. Accepted findings still auto-resolve when fixed.
- Each status change is one transaction: it updates `findings.status`, appends to the current interval's `changes` (or closes it), writes the audit log, and publishes `findings.events.*` after commit.
- Open: what resolves findings that no scan covers (HackerOne, feeds, advisories, partner findings), and findings on domains that become internal (Resolution without scans). The `feed` and `manual` resolutions wait on it.

#### Several orgs, one finding

A domain or asset claimed by several orgs has one finding, with one [finding_org_overlays](#finding_org_overlays) row per org. Each org's rollups count it once, with that org's criticality, SLA, assignee and acceptance.

#### Tag changes

- Text and link edits show on every finding immediately, because findings hold only the reference.
- A level change takes effect from its `counts_from` date. Rollups record the level in force each day.
- Retiring a tag resolves its open findings with resolution `tag-retired`, excluded from MTTR. If the tag names a replacement in `replaced_by`, its findings move to that tag instead.

#### Backfill (1.1)

- `gc-compliance` findings are backfilled from each domain's current negative tags (latest DNS and web scan results), one per domain, guidance tag and endpoint. `first_seen` comes from scan history where it's available.
- Backfilled findings have `backfilled = true`. They fire no Notify or webhook events, start their SLA on the migration date and are left out of MTTR.
- Takeover findings migrate from `additionalFindings` (still in ArangoDB) as `gc-compliance` findings referencing `dns5` (CNAME) or `dns6` (NS), with their confidence unchanged.

#### Restricted types

From the plan's Classification section. Until a classification assessment decides (Open, Classification assessment), these types are restricted: `leaked-credential`, `exposed-secret`, `hackerone-report`, `cve` findings with a KEV match or confirmed exploitability, and findings referencing `ra2`.

- `restricted` is set when the finding is written, and re-set when enrichment adds a KEV match or exploit.
- Restricted findings keep minimal evidence: no exploit detail, and redacted proofs.
- They're visible to org members with `org:sensitive`, `gc_viewer` and super admins. Every view is audit-logged (`view-restricted`).
- They're left out of exports, webhooks and tickets unless the receiving system is approved for them (`integrations.restricted_approved`).
- A type the assessment rates Protected B isn't stored in Tracker. Departments record a reference instead, as in 4.1.

#### Finding types

Proposed identifiers; the plan names most types in prose and Appendix B is the catalogue. The API exposes them as `FindingTypeEnum`.

| `type` | Category | Guidance entry | Work item |
| ------ | -------- | -------------- | --------- |
| `compliance` | gc-compliance | The processors' negative tags (`https*`, `ssl*`, `spf*`, `dkim*`, `dmarc*`, `web1`–`web6`, `ssl26`, `ssl27`, `atr1`, `dns1`, `dns4`, `dns9`–`dns13`, `email1`–`email8`) | 1.1, 0.12–0.15, 2.1, 2.6, 2.17, 2.18, 2.20–2.22, 2.26 |
| `subdomain-takeover` | gc-compliance | `dns5`, `dns6` | 1.1 |
| `dangling-record` | gc-compliance | `dns7`, `dns8`; carries `purge_overdue_at` | 2.15, 2.16 |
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
| `partner-finding` | threat-exposure | `threat-partner`; source `cccs` or `ssc` (2.11). Which partner types are restricted is one of the 2.11 design questions | 2.11 |

Mail transport findings (2.26) are raised for each mail domain, as the plan asks. `email3`–`email5` describe an MX host, so they set `domain_asset_id` to the host's `service` asset and the endpoint to the MX host and IP. The asset part of the dedupe key stays the domain *(proposed)*, so a shared gateway gives each domain its own finding and each claiming org its own overlay. `email6`–`email8` are on the domain alone.

Open: one flaw can appear as `cve`, `advisory` and `ra2`, and `atr1` overlaps `sys2`. Whether to link them parent and child and count once, or keep them separate, is still to decide (Cross-type overlap). Parent and child would be a nullable `parent_finding_id → findings`.

### finding_org_overlays

The per-org overlay (B1 `orgs[]`), one row per claiming org.

| | |
| - | - |
| Kind | table **New** |
| Primary key | `(finding_id, org_id)` |
| Written by | Findings lifecycle job (creates a row per claiming org, sets the default team), SLA job, `finding-enrichment` (risk), API (assignee, due-date override) |
| Read by | API (every finding list), `summaries`, SLA job, Notify |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `finding_id` | `→ findings`, on delete cascade | |
| `org_id` | `→ organizations` | |
| `criticality` | `smallint` (1–4) | From this org's claim (1.2) |
| `assignee_user_id` | `uuid`; `(org_id, assignee_user_id) → affiliations (org_id, user_id)`, `ON DELETE SET NULL (assignee_user_id)` | A person in this org (4.2) |
| `assignee_team_id` | `uuid`; `(assignee_team_id, org_id) → teams (id, org_id)`, `ON DELETE SET NULL (assignee_team_id)` | A team in this org (1.11). A new finding takes its domain's owning team (`claims.owner_team_id`) by default |
| | `(assignee_team_id, assignee_user_id) → team_memberships (team_id, user_id)`, `ON DELETE SET NULL (assignee_user_id)` | When both are set, the person is in that team: "a person within a team" (1.11). Only checked when both are set |
| `due_date` | `timestamptz` | Set by the system from the org's SLA policy and the finding's severity (4.2). A KEV due date (3.1) wins when earlier. The SLA starts when the interval opens; for backfilled findings, on the migration date; after an expired acceptance, on the reopen date |
| `due_date_override_date`, `due_date_override_reason`, `due_date_override_set_by`, `due_date_override_set_at` | `timestamptz`, `text`, `→ users`, `timestamptz` | Operator override with a reason, audit-logged |
| `effective_due_date` | generated `timestamptz` | `coalesce(due_date_override_date, due_date)`. The SLA job, sorting and SLA % use it |
| `sla_class` | enum(critical, high, medium, low) | From severity and the SLA policy. SLAs apply to both categories |
| `risk_score` | `numeric` | Versioned model (3.2): severity × exploitability (KEV/EPSS) × criticality × reachability. Open: factor values, defaults, scale and recompute triggers (Risk score) |
| `risk_factors` | `jsonb` array of `{name, value, explanation}` | "Why this score" (3.2). Includes the reachability factor and any TBS-reviewed compensating control |
| `risk_model_version` | `text` | |

- The API keeps `assignee {user, team}` (B1, 1.11) and `FindingOrgOverlay.acceptance`, read from [finding_acceptances](#finding_acceptances).
- `Finding.riskScore` is the highest overlay value the reader can read, and the default sort. It isn't stored on `findings`.
- `myQueue` reads overlays where `assignee_user_id` is the user, or `assignee_team_id` is one of the user's teams in that org (`team_memberships`).
- Assigning to a team notifies its members, or the team's contact email if set. SLA alerts go to the assigned person, otherwise to the team (1.11).

Indexes: `(org_id, risk_score DESC)` (default queue sort); `(org_id, effective_due_date)` (SLA job); `(assignee_user_id) WHERE assignee_user_id IS NOT NULL`; `(assignee_team_id) WHERE assignee_team_id IS NOT NULL`.

### finding_status_intervals

The finding's `statusHistory`: one row per open interval *(proposed name)*.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `finding_id` | `→ findings`, on delete cascade | |
| `interval_no` | `smallint` | 1 for the first interval; a recurrence adds the next |
| `opened_at` | `timestamptz` | |
| `closed_at` | `timestamptz` | Null while the interval is open |
| `resolution` | enum(rescan, feed, manual, tag-retired) | How this interval closed |
| `changes` | `jsonb` array of `{from, to, by, at, reason}` | Status changes inside the interval, for the timeline |

Primary key `(finding_id, interval_no)`; partial unique index `(finding_id) WHERE closed_at IS NULL` (one open interval at most); index `(closed_at) WHERE closed_at IS NOT NULL`. API: `FindingStatusInterval`.

**A child table, not `jsonb`.** MTTR and SLA % read `opened_at` and `closed_at` across every finding resolved in a period, by org and severity. As rows, that is one indexed query with `percentile_cont(0.5)` for the median. As a `jsonb` array, every finding's history would have to be unpacked. The changes inside an interval are only shown on the timeline, so they stay `jsonb`.

### finding_acceptances

Risk acceptances (4.3), one row per request *(proposed name)*. B1 places `acceptance` in the per-org overlay; a child table of the overlay keeps the same meaning and also keeps declined and expired requests.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `id` | `uuid` | Primary key |
| `finding_id`, `org_id` | `(finding_id, org_id) → finding_org_overlays`, on delete cascade | |
| `state` | enum(requested, approved, declined, expired) | `declined` is proposed (the plan defines request, approval and expiry) |
| `reason`, `compensating_controls` | `text` | |
| `requested_by`, `requested_at` | `→ users`, `timestamptz` | |
| `approved_by`, `approver_authority`, `approved_at` | `→ users`, `text`, `timestamptz` | `CHECK (approved_by <> requested_by)`. The API also checks that the approver holds `risk_authority` in this org and isn't `gc_viewer` or a super admin |
| `expires_at` | `timestamptz` | `CHECK (expires_at <= approved_at + interval '12 months')` |
| `review_at` | `timestamptz` | Triggers a reminder before expiry |
| `tbs_review_id` | `→ tbs_reviews` | On `gc-compliance` findings, the acceptance changes compliance numbers only once this review is approved |

Partial unique index `(finding_id, org_id) WHERE state IN ('requested', 'approved')` (one live acceptance per overlay); `(expires_at) WHERE state = 'approved'` and `(review_at) WHERE state = 'approved'` (expiry job). Written by API (`risk-acceptance`) and the expiry job.

### finding_comments

| Column | Type | Notes |
| ------ | ---- | ----- |
| `finding_id` | `→ findings`, on delete cascade | |
| `org_id` | `→ organizations` | The commenter's org, so a shared finding's comments stay with each org *(proposed)* |
| `author_id` | `→ users` | |
| `body` | `text` | |
| `edited_at` | `timestamptz` | |

Index `(finding_id, created_at)`. Kind: table **New** (4.2). Written by API (`finding-comment`). Retention 7 years.

### tbs_reviews

The TBS review queue (1.3, 4.3; Admin screen in C3). A department change that would change compliance or exposure numbers waits here for a `gc:review` holder.

| | |
| - | - |
| Kind | table **New** *(proposed name)* |
| Written by | API: the department mutation creates the item in the same transaction as the change; `decideTbsReviews` (gc:review holders) records the decision |
| Read by | API (TBS review queue), `summaries`, findings lifecycle job (roadmap steps), `finding-enrichment` (compensating controls) |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `item_type` | enum(false_positive, acceptance, reachability-override, compensating-control) | False positives and acceptances on `gc-compliance` findings; reachability overrides that take a domain out of public KPIs; department-declared compensating controls |
| `state` | enum(pending, approved, rejected, not-required) | `not-required` when the change doesn't affect the numbers |
| `org_id` | `→ organizations` | |
| `domain_id` | `→ domains` | |
| `finding_id` | `→ findings` | For `false_positive` and `acceptance` items |
| `submitted_by`, `submitted_at` | `→ users`, `timestamptz` | |
| `department_reason` | `text` | |
| `proposed_change` | `text` | For example "reachability public to internal" |
| `reviewed_by`, `reviewed_at` | `→ users`, `timestamptz` | |
| `reason` | `text` | The reviewer's reason, shown to the department |

- The item is referenced, not copied: `findings.false_positive_review_id`, `finding_acceptances.tbs_review_id`, `domains.reachability_override_review_id` and `domains.compensating_control_review_id`. The API builds the `tbsReview {state, item, submittedAt, reviewedBy, reviewedAt, reason}` object from the join.
- Until `state` is `approved`, the change shows as "pending TBS review" and the finding or domain still counts as before.
- Indexes: `(state, submitted_at)` (queue), `(org_id)`.
- Open: who holds `gc:review`, the target turnaround, and what happens to an item left unreviewed (TBS review).

### sla_policies

One per org.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id` | `→ organizations` | Primary key |
| `target_critical`, `target_high`, `target_medium`, `target_low` | `interval` | For example `48 hours`, `14 days`, `30 days`, `90 days` |
| `baseline_critical`, `baseline_high`, `baseline_medium`, `baseline_low` | `interval` | The GC-recommended baseline for comparison. Seeded provisionally from VMG Table C.6; Open (SLA baseline) |
| `updated_by` | `→ users` | |

Kind: table **New** (4.2). Written by API (org admin); read by API, SLA job, `summaries`. SLAs apply to both `gc-compliance` and `threat-exposure` findings.

### cve_catalog and cve_cpe_matches

Local mirror for enrichment (3.1).

`cve_catalog`:

| Column | Type | Notes |
| ------ | ---- | ----- |
| `cve_id` | `text` | Primary key |
| `cvss_version`, `cvss_base_score`, `cvss_vector` | `text`, `numeric(3,1)`, `text` | NVD |
| `cwe` | `text[]` | |
| `kev_listed`, `kev_date_added`, `kev_due_date` | `boolean`, `date`, `date` | CISA KEV |
| `epss_score`, `epss_percentile`, `epss_date` | `numeric`, `numeric`, `date` | |
| `exploit_available`, `fix_available` | `boolean` | |

`cve_cpe_matches` *(proposed name)*: the CPE match rules, as rows so the CPE → CVE matcher (2.8) can join on vendor and product.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `cve_id` | `→ cve_catalog`, on delete cascade | |
| `vendor`, `product`, `cpe` | `text` | |
| `version_start_including`, `version_start_excluding`, `version_end_including`, `version_end_excluding` | `text` | |

Index `(vendor, product)`. Kind: tables **New** (3.1). Written by nightly mirrors; read by `finding-enrichment` and the matcher. 3.1 also mirrors an end-of-life dataset; its source and storage are Open (End-of-life and fix-availability data).

### advisories and advisory_products

`advisories`:

| Column | Type | Notes |
| ------ | ---- | ----- |
| `advisory_id` | `text` | For example `AL26-026`; primary key |
| `title` | `i18n` | |
| `issued` | `date` | |
| `link` | `i18n` | canada.ca / cyber.gc.ca URL |
| `active` | `boolean` | |
| `banner_id` | `→ banners` | Optional (1.7) |

`advisory_products` *(proposed name)*: `advisory_id → advisories`, `vendor`, `product`, `version_range`, `cpe`. Rows, because they are matched against `component` assets (1.9). Open: where structured product data comes from (CCCS advisory parsing).

Kind: tables **New** (3.3). Written by advisory ingest; read by API (exec Threat & advisory impact, operator Advisories, patch lists).

### advisory_findings

| Column | Type | Notes |
| ------ | ---- | ----- |
| `advisory_id`, `finding_id` | `→ advisories`, `→ findings` | Primary key `(advisory_id, finding_id)` |
| `matched_on` | `jsonb` `{product, version}` | |
| `matched_at` | `timestamptz` | |

Kind: join table **New** *(proposed name)* (3.3).

### change_events

The "what changed" feed.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `id` | `bigint` identity | Primary key `(id, at)` |
| `at` | `timestamptz` | Partition key |
| `domain_id` | `→ domains` | |
| `domain_asset_id` | `→ domain_assets` | When the change is on a derived asset |
| `type` | enum(new-asset, ip-change, port-change, cert-rotated, component-change, phase-change, regression) *(proposed)* | API: `ChangeTypeEnum`. Port changes come from the passive service data (2.8). 2.25 may add a certificate trust change (optional) |
| `before`, `after` | `jsonb` | |

Kind: partitioned table **New** (2.5), monthly on `at`. Retention 13 months: the oldest partition is dropped (this replaces a TTL index). Indexes `(domain_id, at DESC)`, `(type, at DESC)`. Written by processors and `detect-decay`; read by API and the Notify digest.

### change_subscriptions

| Column | Type | Notes |
| ------ | ---- | ----- |
| `user_id` | `→ users`, on delete cascade | |
| `org_id` | `→ organizations` | Scope |
| `domain_ids` | `uuid[]` | Scope: specific domains |
| `saved_view_id` | `→ saved_views` | Scope: a saved view |
| `types` | `text[]` | `change_events.type` values |
| `frequency` | enum(daily, weekly) | |

Kind: table **New** *(proposed name)* (2.5). Written by API (`subscribeToChanges`).

---
## Compliance and rollups

### guidance_tags

The guidance catalogue: reference data that findings reference by ID and never copy (B1, B7). It holds both kinds of entry: guidance tags and threat guidance entries.

| | |
| - | - |
| Kind | table |
| Primary key | `id text`: the entry ID (`https9`, `ssl6`, `dns5`, `threat-cve`…). IDs are never reused; a retired tag keeps its ID |
| Written by | `services/guidance`: `guidance.py` loads `services/guidance/guidance.json` and upserts every entry. Today it copies only `en` and `fr`, so it must also copy the new fields. The copies under `guidance/tags_*.json` are out of date (they miss `ssl17`–`ssl25` and `dkim15`–`dkim19`) and aren't used |
| Read by | API (`guidance-tag`, `Finding.guidance`), processors, findings lifecycle job, `summaries` |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `en`, `fr` | `jsonb` | Changed | `tagName`, `guidance`, `refLinksGuide: [{description, ref_link}]`, `refLinksTechnical`. Adds `nextSteps: [string]` (1.1; 4.6 writes the full text). Read whole in the reader's language, never filtered |
| `kind` | enum(guidance-tag, threat-entry) | **New** | 1.1 |
| `polarity` | enum(positive, neutral, negative) | **New** | 0.12. Made explicit; today implied by which list a processor puts it in |
| `requirement` | `text` | **New** | 0.12. The clause the tag tests, for example `DSD-G DNS 2.2` or `DSD-G Email 1.3.3 (CCCS B.1.1)`. Null for threat entries |
| `requirement_level` | enum(required, recommended, informational) | **New** | 0.12. Null for threat entries. See [Levels](#levels) |
| `counts_from` | `date` | **New** | 0.12. Before this date the tag acts as `informational`. A level change also takes effect from it |
| `default_severity` | enum(critical, high, medium, low, info) | **New** | 0.12. Default severity of findings that reference the entry |
| `control` | `text` | **New** | 0.12. https, hsts, ssl, security-headers, security-txt, deprecated-technology, spf, dkim, dmarc, dnssec, dns-hygiene, mail-transport (2.26)… |
| `roadmap`, `roadmap_step` | enum(web, email), `text` | **New** | 0.12. The roadmap step a negative tag blocks (1.8). Columns, because grouped next steps rank by them. `email3`–`email8` block no step while they are `recommended`. Open: whether TBS makes them required, which could add an email roadmap step (Mail transport encryption level) |
| `replaced_by` | `→ guidance_tags` | **New** | 0.12. On retirement, open findings move to this tag instead of resolving |
| `retired_at` | `timestamptz` | **New** | 0.12. Open findings resolve with `tag-retired` unless `replaced_by` is set |
| `finding_type` | `text` | **New** | 1.1. For threat entries: the finding type the entry is keyed by. Unique where `kind = 'threat-entry'` |

The 0.12 columns are added for the new tags and filled in for the existing `https`, `ssl`, `dmarc`, `spf` and `dkim` tags. The new tags go in `guidance.json` as new sections (for example a `tags_web.json` section in 0.12).

Indexes: `(control)`; unique `(finding_type) WHERE kind = 'threat-entry'`.

#### Levels

- `required` tags are negative and fail the policy verdict (3.4).
- `recommended` tags are negative and show in compliance views, but don't fail the verdict. They cover Appendix G "should" clauses and recommendations that appear only in CCCS guidance.
- `informational` tags are neutral and raise no finding.
- A new tag ships with a `counts_from` date one monthly cycle out and counts automatically from that date.

#### Catalogue contents (Appendix B)

- **Live tags (37):** `https3`, `https6`–`https9`, `https14`, `ssl2`–`ssl4`, `ssl6`–`ssl8`, `ssl10`–`ssl12`, `ssl15`–`ssl17`, `ssl24`, `ssl25`, `spf2`–`spf6`, `spf10`, `spf11`, `spf13`, `dkim11`–`dkim13`, `dkim16`, `dmarc2`, `dmarc3`, `dmarc9`, `dmarc12`, `dmarc24`. They keep their IDs and gain the 0.12 columns.
- **Planned tags (35):**
  - DNS: `dns1`–`dns13` (2.1, 2.6, 2.7, 2.15, 2.17, 2.18, 2.20, and 1.1 for `dns5`/`dns6`).
  - Web: `web1`–`web6` (0.12, 0.13, 2.22).
  - Certificates: `ssl26`, `ssl27` (0.14), the next free IDs after `ssl25`; confirm against the guidance table before assigning.
  - Email: `email1`, `email2` (2.21); `email3`–`email8` (2.26), all `recommended`, with basis CCCS ITSP.40.062 (and ITSP.40.065 for `email6` and `email8`). Open: whether TBS makes them required (Mail transport encryption level).
  - System management: `sys1` (2.10), `sys2` (2.8).
  - At-risk IT: `atr1` (0.15).
  - Remote access: `ra1`, `ra2` (2.24).
  - Printers: `prn1` (2.23).
- **Threat guidance entries (9):** `threat-cve`, `threat-advisory`, `threat-certificate-expiring`, `threat-cloud-storage-endpoint`, `threat-leaked-credential`, `threat-exposed-secret`, `threat-untrusted-certificate`, `threat-hackerone`, `threat-partner`. Same reference content as a tag, with no requirement or level.
- **Neutral tags (2.26):** TLS-RPT presence gets a neutral (`informational`) tag that raises no finding. It isn't counted in the planned tags, like the 2.6 neutral tags for CAA and BIMI. Its ID is still to assign (Tag catalogue).
- **No tag:**
  - The 24-hour purge rule (2.16) is the `purge_overdue_at` flag on `dns5`–`dns8` findings, not a tag. Their guidance cites DNS 2.3.
  - Untrusted-CA certificates (2.25) have no tag. `ssl28` would apply only if TBS confirms a GC requirement, and isn't assigned now.

Each entry ships with placeholder text in the item that introduces its finding type; 4.6 writes the full bilingual content. Open: who assigns new tag IDs and approves each tag's `requirement_level` and `counts_from` (Tag catalogue).

### Criteria

`scan_summary_criteria` and `chart_summary_criteria`: rules that `summaries` uses to count pass and fail. Each row is a chart key (`id text`) and its rule (`jsonb`). Loaded by `services/guidance` from the same `guidance.json`. Unchanged in meaning. With the tiers gone, the chart keys (`https`, `dmarc`, `web_connections`, `ssl`, `spf`, `dkim`, `web`, `mail`) remain the per-control breakdown (1.8).

### chart_summaries

GC-wide daily summary.

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `date` | `date` | Kept | Partition key |
| `scope` | enum(all, verified, psd, pgs) | Kept | |
| `https`, `dmarc`, `web_connections`, `ssl`, `spf`, `dkim` | `jsonb` `{pass, fail, total}` | Kept | Per-control breakdown |
| `web`, `mail` | `jsonb` `{pass, fail, total}` | Changed | Become the two headline measures: fully web-compliant (`harden`) and fully email-compliant (`maintain`) (1.8) |
| `dmarc_phase` | `jsonb` `{assess, deploy, enforce, maintain, total}` | Kept | Email roadmap mix |
| `web_phase` | `jsonb` `{assess, deploy, enforce, harden, total}` | **New** | Web roadmap mix (1.8) |
| `reachability` | `jsonb` `{public, internal, unknown}` | **New** | Domain counts (1.2) |

Kind: partitioned table, yearly on `date`; primary key `(date, scope)`. Counter blocks stay `jsonb` because charts read them whole. From 1.5 these counts follow the [counting rules](#counting-rules): confirmed, in-scope domains only, computed from findings.

### organization_summaries

Per org per day. Same counters as `chart_summaries`, plus:

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `org_id` | `→ organizations` | Kept | |
| `date` | `date` | Kept | Partition key |
| `negative_tags` | `jsonb` | Kept | Counts per guidance tag; feeds "most common blockers" (1.8) |
| `web_phase`, `reachability` | `jsonb` | **New** | As above |
| `tags` | `jsonb` | **New** | Counts per reportable tag (1.10). Tags group domains, not departments: there is no grouping of departments by tag |

Kind: partitioned table, yearly on `date`; primary key `(org_id, date)`. Read by API and `progress-report`.

### org_scorecards

Exec rollup, one row per org per day. It may instead be an extension of `organization_summaries`; 1.5 decides. The scorecard's default columns (B3, C1) are columns here so the ranking sorts in the database; the breakdowns are `jsonb`.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id` | `→ organizations` | |
| `date` | `date` | Partition key |
| `web_compliant_pct`, `email_compliant_pct` | `numeric` | Headline measures: at `harden` and at `maintain` (1.8) |
| `open_critical_exposures` | `integer` | Default scorecard column (C1) |
| `controls` | `jsonb` | Pass % per control (heatmap, 1.6) |
| `web_phase_mix`, `email_phase_mix` | `jsonb` | |
| `domain_counts` | `jsonb` `{total, inScope, public, internal, unknown, byConfirmation}` | |
| `coverage` | `jsonb` `{candidatesUnreviewedPct, ownerSetPct, criticalitySetPct, componentInventoryPct, registryReconciled}` | 1.5, 1.9. The first version may show asset counts only. `componentInventoryPct` is the share of in-scope web domains with an identified component, from that day's [component_rollups](#component_rollups) |
| `exposure` | `jsonb` `{gcCompliance, threatExposure, exposureScore}` | 5.1. Each category: `{openBySeverity, kev, accepted, overdueAcceptances, purgeOverdue, mttrBySeverity, slaCompliancePct, slaBaselinePct}`. The `exposureScore` formula is Open (Exposure score) |
| `by_reachability` | `jsonb` | 5.1. The same measures split by reachability |
| `finding_counts` | `jsonb` | 5.1. Per-department counts named under "FE Exec": `deprecatedTechnology`, `liveLookalikesWithMx`, `danglingPurgeOverdue`, `highAvailabilityUnprotected`, `exposedPrinters`, `remoteAccessPortalsWithKev`, `untrustedCertificates`, `acceptedRisk`, `acceptancesOverdueForReview`, `hackerOne`, `leakedCredentialsAndSecrets`, `nonSanctionedRepositories`. Restricted types are aggregate counts |
| `finding_counts_by_type` | `jsonb` array of `{type, category, open, accepted}` | 5.1 |
| `tag_levels` *(proposed name)* | `jsonb` | The level in force for each tag that day, so rollups follow `counts_from` and level changes (B1) |
| `peer_percentile` | `numeric` | Within the size band (number of in-scope domains), normalized for criticality mix and onboarding completeness (5.2). No sector grouping. Also feeds department exec mode |
| `tags` | `jsonb` | Counts per reportable tag (1.10) |
| `cvd_participating`, `security_txt_coverage_pct` | `boolean`, `numeric` | 4.5 |
| `mail_transport` *(proposed name)* | `jsonb` `{emailDomains, mxTls12Pct, mtaStsOrDanePct}` | 2.26. Optional scorecard columns: the share of email domains whose MX hosts all offer TLS 1.2 or higher, and the share protected by MTA-STS in enforce mode or a matching DANE record |
| `agent_of_parliament` | `boolean` | So scorecards and reports label it. Agents of Parliament are included, never excluded |

Kind: partitioned table **New**, yearly on `date`; primary key `(org_id, date)`. Written by `summaries`; read by API (`scorecard`) and the report renderer. Retention 7 years.

### team_summaries

Per-team rollup for the org's own views (1.11, 5.1) *(proposed name)*. Exec views stay per org.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `team_id` | `uuid` | `(team_id, org_id) → teams (id, org_id)`, on delete cascade |
| `org_id` | `→ organizations` | |
| `date` | `date` | Partition key |
| `open_by_severity` | `jsonb` | Per category (`gc-compliance`, `threat-exposure`) |
| `overdue` | `integer` | |
| `sla_compliance_pct` | `numeric` | Against the org's own policy |

Kind: partitioned table **New**, yearly on `date`; primary key `(team_id, date)`. Written by `summaries`; read by API.

#### Counting rules

These follow B1 (Rollups) and apply to `chart_summaries`, `organization_summaries`, `org_scorecards` and `team_summaries`. `component_rollups` follows the "What counts" and "Several orgs" rules.

- **Separate categories.** `gc-compliance` and `threat-exposure` are always counted separately.
- **Source.** Compliance KPIs are computed from findings, not from scan tags. A TBS-reviewed false positive or acceptance doesn't count against a domain; a pending one still does.
- **What counts.** Only approved domains (confirmed and in-scope under the 1.2 scope policy) and their derived assets. Accepted findings are counted in their own column, so accepted risk stays visible.
- **Several orgs.** Each org counts a shared finding once, with its own overlay.
- **MTTR.** The median, over findings resolved in the period, of the time from opening to resolution for the last open interval (`finding_status_intervals`). False positives, backfilled findings and `tag-retired` resolutions are excluded.
- **SLA %.** The share of findings resolved in the period that closed by their due date (`effective_due_date`, which is the override when one is set). It is measured against the department's own policy, with the GC-recommended baseline alongside.
- **Agents of Parliament** are included and labelled.
- **Exposure score.** Open.

### component_rollups

The daily web component rollup (1.9) *(proposed name)*: how many in-scope web domains run each product, per org and GC-wide. It feeds the Components chart and the exec Threat & advisory impact chart.

| | |
| - | - |
| Kind | partitioned table **New**, yearly on `date` |
| Primary key | `(id, date)`, `id bigint` identity; unique `NULLS NOT DISTINCT (date, scope, org_id, category, vendor, product)` |
| Written by | `services/summaries`, once a day |
| Read by | API (`software`: `componentRollup`; `scorecard`: component coverage) |

| Column | Type | Notes |
| ------ | ---- | ----- |
| `date` | `date` | Partition key |
| `scope` | enum(org, gc) | `CHECK ((scope = 'org') = (org_id IS NOT NULL))` |
| `org_id` | `→ organizations` | Null on GC-wide rows |
| `category` | enum(platform, web-server, content-management, other, all) | The rollup category, mapped from the component's `category` (below). `all` is used only on the overall "not identified" row |
| `vendor`, `product` | `text` | As on `domain_assets`. Both null on a "not identified" row |
| `domain_count` | `integer` | Distinct in-scope web domains running the product. On a "not identified" row: the domains with no identified component in that category, or in any category for `all` |
| `denominator` | `integer` | In-scope web domains in this scope that day. The same on every row of one scope and day |
| `versions_seen` | `integer` | Distinct known versions. Hidden versions aren't counted; those domains still count in `domain_count` |

**Category mapping** *(proposed)*: `language-runtime`, `framework` and `app-server` map to `platform` (PHP, .NET, Java); `web-server` maps to `web-server` (nginx, Apache, IIS); `cms` maps to `content-management` (WordPress, Drupal); `library` and `other` map to `other`.

**How it is computed.** Each day, `summaries` runs one query per scope:

- **Denominator.** Domains with a `confirmed` and `in-scope` claim (the [counting rules](#counting-rules)), not archived, whose latest web scan reached the site over HTTP or HTTPS *(proposed definition of a web domain)*. Per org, that org's claims. GC-wide, each domain counts once, however many orgs claim it.
- **Numerator.** Those domains joined to `domains_to_assets` where `relation = 'runs_component'` and `current`, with `last_seen` in the last 7 days *(proposed)*, then to `domain_assets` where `type = 'component'`. Count distinct domains per product.
- **Not identified.** Domains in the denominator with no such row, overall (`category = 'all'`) and per category.

```sql
WITH web_domains AS (            -- per org; GC-wide drops org_id and takes DISTINCT domain_id
  SELECT c.org_id, c.domain_id
  FROM claims c
  JOIN domains d ON d.id = c.domain_id
  WHERE c.confirmation = 'confirmed' AND c.scope = 'in-scope'
    AND NOT d.archived
    AND is_web_domain(d)         -- latest web scan reached HTTP or HTTPS (proposed)
),
running AS (
  SELECT wd.org_id, wd.domain_id, rollup_category(a.attributes->>'category') AS category,
         a.vendor, a.product, a.version
  FROM web_domains wd
  JOIN domains_to_assets dta ON dta.domain_id = wd.domain_id
   AND dta.relation = 'runs_component' AND dta.current
   AND dta.last_seen > $1::date - interval '7 days'
  JOIN domain_assets a ON a.id = dta.asset_id AND a.type = 'component'
)
SELECT $1::date, 'org', r.org_id, r.category, r.vendor, r.product,
       count(DISTINCT r.domain_id)  AS domain_count,
       (SELECT count(*) FROM web_domains w WHERE w.org_id = r.org_id) AS denominator,
       count(DISTINCT r.version)    AS versions_seen   -- null (hidden) versions aren't counted
FROM running r
GROUP BY r.org_id, r.category, r.vendor, r.product;
-- plus the "not identified" rows: web_domains with no row in running
```

- **Shares are derived at read time:** `domain_count / denominator`. They aren't stored. A site that runs several products counts once for each, so the shares can add up to more than 100%. The chart and its table alternative say so.
- **Reads.** `componentRollup(scope, orgId, category, top)` reads the latest `date`: the `top` products by `domain_count` in the category, plus the "not identified" row. The GC-wide drill-down by department reads the `org` rows of the same day for one product.
- **Access.** Row-level security applies through `org_id`. GC-wide rows have no `org_id`, so their policy allows them only when `tracker.read_all` is on (`gc_viewer` and super admins).
- **Coverage.** `org_scorecards.coverage.componentInventoryPct` is `1 − (not identified, all) / denominator`.
- **Volume.** One row per org, product and day, plus the GC-wide rows. The 1.12 load tests check it with the other rollups.
- Indexes: `(org_id, date DESC)`; `(date, category, product) WHERE scope = 'org'` (drill-down).

### Grouped next steps

At org and team level, next steps group open findings by guidance tag, so one fix across many domains is one action with a count, the domains and an owner (1.8). The Overview leads with them (C2).

- **Computed at read time** *(proposed)*, by one query in the API (`compliance` module). The list must change as soon as a finding resolves or a TBS review is decided, and the input is one org's open findings, which the indexes cover. API: `Organization.nextSteps(teamId, category…)`.
- **From:** `findings` (open or in progress; both categories, filterable), `finding_org_overlays` (the org, the assignee team or person), `claims` (confirmed and in-scope only), `guidance_tags` (control, `roadmap`, `roadmap_step` and the level in force) and `domains` (`web_phase`, `phase`).
- **Grouping:** by `guidance_tag_id` (with `subject` for threat entries) within the org, or within one team for the team's list (overlays whose `assignee_team_id` is that team). Accepted and false-positive findings are left out. Each action carries the domain count, the domains, and the owner: the team or person when every finding in the group shares one, otherwise "several owners".
- **Order:** first by how much the action moves the department toward full compliance, measured as the number of its domains whose next roadmap step this tag alone blocks *(proposed measure)*; then by the highest overlay risk score.
- **Fallback:** if the 1.12 load tests show the query is too slow, it becomes a materialized view (`org_next_steps`, proposed name) refreshed by the findings lifecycle job after each run.
- Per-domain next steps (`Domain.nextSteps`) come from the same tables, filtered to one domain.

### scan_summaries

In the schema and read by `summaries`; no writer found in the code. Confirm before 1.5. It is migrated only if a reader still needs it then.

---

## DMARC

### dmarc_summaries

One row per domain per reporting month. Replaces the `dmarcSummaries` collection and the `domainsToDmarcSummaries` edge.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `domain_id` | `→ domains`, on delete cascade | Replaces the edge |
| `start_date` | `date` | Reporting month; was on the edge. Unique `(domain_id, start_date)` |
| `category_totals` | `jsonb` `{pass, fail, passDkimOnly, passSpfOnly}` | |
| `category_percentages` | `jsonb` | Same keys |
| `total_messages` | `bigint` | |
| `detail_tables` | `jsonb` `{dkimFailure, dmarcFailure, fullPass, spfFailure}` | |

Kind: table. Written by `dmarc-report` (aggregates from Azure Cosmos DB); read by API. Unchanged in meaning.

### ownership

Which org owns a domain for DMARC reporting, from the GitHub ownership file. Kind: join table `organizations` ↔ `domains`, primary key `(org_id, domain_id)`, no other columns. Written by `dmarc-report`. Unchanged in meaning.

---

## Tags

### tags

One shared catalogue that every user can see (v2 decision 7). These are domain tags, not guidance tags.

| | |
| - | - |
| Kind | table |
| Primary key | `tag_id text` (slug) |
| Written by | API (`tags`: org admins create in non-system categories, as 1.10 proposes; super admins update and merge). Open: who can create tags (Tag creation) |
| Read by | API, auto-tagging, `summaries` |

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `label` | `i18n` | Kept | |
| `description` | `i18n` | Kept | |
| `visible` | `boolean` | Kept | |
| `ownership` | | **Removed** | All tags are visible to all users |
| `organizations` | | **Removed** | Replaced by `created_by_org_id` |
| `category` | enum(environment, service, hosting, technology, program, lifecycle, status) | **New** | Proposed starting set. Open: the categories and which are reportable (Tag categories) |
| `system_only` | `boolean` | **New** | `technology` and `status` tags are applied by rules only |
| `reportable` | `boolean` | **New** | `summaries` keeps counts for reportable tags |
| `created_by`, `created_by_org_id` | `→ users`, `→ organizations` | **New** | Provenance |
| `merged_into` | `→ tags` | **New** | Set when a duplicate is merged |

Assignments aren't stored here: system tags are in `domain_system_tags`, operator tags in `claim_tags`. The `DomainTagLabel` enum values (archived, nxdomain, blocked, wildcard-sibling, wildcard-entry, scan-pending, cvd-enrolled, cvd-deny, powered-by-php, php-*) become system tags in the `status`, `program` and `technology` categories. `defensive-registration` (2.20) is Open: system or operator tag, and its category (`defensive-registration`).

### tag_rules

Auto-tagging rules (1.10).

| Column | Type | Notes |
| ------ | ---- | ----- |
| `name` | `text` | |
| `tag_id` | `→ tags` | Tag applied when the rule matches |
| `condition` | `jsonb` | Declarative match on domain fields, scan results, components or derived assets. Example: `{cnameEndsWith: ".azurewebsites.net"}` → `hosting: Azure` |
| `enabled` | `boolean` | |
| `version` | `integer` | Bumped on every change |
| `updated_by` | `→ users` | |
| `match_count` | `integer` | Last evaluation |

Kind: table **New**. Written by API (super admin); read by the auto-tagging step.

---

## Platform

### audit_logs

| Column | Type | Change | Notes |
| ------ | ---- | ------ | ----- |
| `id` | `bigint` identity | Changed | Primary key `(id, logged_at)` |
| `logged_at` | `timestamptz` | Kept | Was `timestamp`. Partition key |
| `initiated_by_user_id`, `initiated_by_user_name`, `initiated_by_role` | `uuid`, `text`, `text` | Kept | From `initiatedBy {id, userName, role}`. No foreign key, so the log outlives the user |
| `target_resource`, `target_resource_type`, `target_org_id` | `text`, `text`, `uuid` | Kept | From `target`. Columns, because search and filters use them |
| `updated_properties` | `jsonb` array of `{name, oldValue, newValue}` | Kept | From `target.updatedProperties` |
| `action` | `text` | Changed | create, delete, add, update, remove, scan, export… Adds *(proposed values)* `view-restricted` (every view of a restricted finding, Classification), `update-finding-status` (1.1), `grant-role` (`gc_viewer` and `gc:review`, 1.3), `tbs-review` (1.3), `export-patch-list` (GC-wide lists, 1.9), `override-due-date` (4.2), `set-risk-authority` and `approve-acceptance` (4.3), `token-issued` (4.4), `generate-report` (5.3), and team changes (1.11) |
| `reason` | `text` | Kept | |

Kind: partitioned table, monthly on `logged_at`. Indexes: `(target_org_id, logged_at DESC)`, `(action, logged_at DESC)`, trigram on `initiated_by_user_name` and `target_resource` (see [Search](#search)). Written by API, `dns-processor`, `domain-cleanup` (one entry per removal, 0.6). EASM writers are removed in 0.11.

### scan_runs

Per-run metrics for every scanner and job (0.9), including weekly per-org discovery (2.1).

| Column | Type | Notes |
| ------ | ---- | ----- |
| `scanner` | `text` | `dns-scanner`, `domain-discovery`, `mail-tls-scanner` (2.26)… |
| `org_id` | `→ organizations` | Discovery runs only |
| `trigger` *(proposed name)* | enum(scheduled, on-demand) | Discovery runs. The on-demand limit (one per org per week) is checked against the last `on-demand` run |
| `started_at`, `finished_at` | `timestamptz` | |
| `status` | enum(running, ok, failed, partial) | |
| `items_processed`, `failure_count`, `dead_lettered` | `integer` | |
| `queue_depth` | `integer` | At start |
| `checks_covered` | `text[]` | The checks the run covered; used by auto-resolve (1.1). A mail TLS run covers `email3`–`email5` for the hosts it reached (2.26) |
| `discovery` | `jsonb` `{apexes, namesFound, newCandidates}` | Discovery runs only |

Kind: table **New**. Indexes `(scanner, started_at DESC)`, `(org_id, trigger, started_at DESC)`. A daily job deletes runs older than 90 days *(proposed)*; `findings.last_covered_run_id` is set to null when its run goes.

The weekly discovery schedule is a CronJob, not data. Proposed time: Sunday 02:00 America/Toronto; Open (Discovery schedule). The last run, next run and on-demand availability come from `scan_runs` (API: `DiscoveryStatus`).

### feature_flags

| Column | Type | Notes |
| ------ | ---- | ----- |
| `key` | `text` | Primary key, for example `exposures-v1` |
| `description` | `text` | |
| `audience` | `jsonb` `{all, insideUsers, organizations, roles}` | |
| `enabled` | `boolean` | |

Kind: table **New** (1.7). In staging, flags for features under test are on (0.16).

### banners

| Column | Type | Notes |
| ------ | ---- | ----- |
| `text` | `i18n` | |
| `severity` | enum(info, warning, error) | |
| `audience` | `jsonb` | Same shape as flags |
| `starts_at`, `ends_at` | `timestamptz` | |
| `advisory_id` | `→ advisories` | Optional |
| `dismissible` | `boolean` | |

Kind: table **New** (1.7). Replaces the banners hardcoded in `App.js`.

### source_agreements

One row per partner data-sharing agreement (2.11).

| Column | Type | Notes |
| ------ | ---- | ----- |
| `partner` | enum(cccs, ssc, hackerone, other) | |
| `agreement_ref` | `text` | |
| `classification` | enum(unclassified, protected-a, protected-b) | Of the data as the partner releases it. Tracker is unclassified and holds only data released at a level it can hold (Classification) |
| `aggregation_level` | enum(org-counts, asset-records) | **New** (2.11). Per-org counts by finding type and severity serve exec views only. Per-asset records (hostname or IP, finding type, severity, first and last seen, no exploit detail) are what operators need to fix things |
| `data_scope` | `text` | |
| `status` | enum(proposed, agreed, active, expired) | |
| `review_date` | `date` | |
| `last_ingest_at` | `timestamptz` | |

Kind: table **New** (2.11). The partner pipeline still needs design work with CCCS and SSC: aggregation level, classification, delivery, matching, overlap, lifecycle, access and the agreement itself. Open (Partner aggregated pipeline). EASM has no agreement row; it is retired (0.11).

### untrusted_cas

The list of untrusted certificate authorities (2.25).

| Column | Type | Notes |
| ------ | ---- | ----- |
| `ca_id` | `text` | Primary key |
| `name` | `i18n` | |
| `evidence` | `jsonb` array of `{field: issuer \| subject \| either, attribute: O, value}` | Matches the `O=` value, case-insensitive and whitespace-normalised, over every certificate in the served chain |
| `reason` | `text` | |
| `reference_url` | `text` | |
| `status` | enum(active, retired) | |
| `version` | `integer` | Recorded in finding evidence and on each certificate match |
| `added_by`, `added_at`, `retired_at` | `→ users`, `timestamptz`, `timestamptz` | |

Kind: table **New** (2.25). Written by API (super admins; versioned and audit-logged). Read by every signed-in user, `web-processor` (cached with a short TTL) and the re-match job, which runs over the certificate inventory on every list change. Open: who maintains the list, the exact matching rule, default severity and confidence (Untrusted-CA list).

---

## Integrations

### api_tokens

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id` | `→ organizations` | |
| `name` | `text` | |
| `token_hash` | `text` | Shown once, stored hashed. Unique |
| `scopes` | `text[]` | For example `findings:read`, `findings:write` |
| `created_by`, `expires_at`, `last_used_at` | `→ users`, `timestamptz`, `timestamptz` | |
| `revoked_at` | `timestamptz` | |

Kind: table **New** (4.4).

### webhooks

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id` | `→ organizations` | |
| `url` | `text` | HTTPS only: `CHECK (url LIKE 'https://%')` |
| `secret_hash` | `text` | HMAC secret, stored hashed |
| `events` | `text[]` | `findings.events.*`, `changes.*` subjects. Backfilled findings fire no events. Restricted types are left out |
| `enabled` | `boolean` | |
| `last_delivery` | `jsonb` `{at, status, attempts}` | |

Kind: table **New** (4.4).

### integrations

| Column | Type | Notes |
| ------ | ---- | ----- |
| `org_id` | `→ organizations` | |
| `kind` | enum(servicenow, jira, stix-taxii, syslog-cef, sentinel, splunk) | ITSM tickets, a STIX/TAXII feed or a SIEM export (4.4). API: `IntegrationTypeEnum` |
| `config` | `jsonb` | Instance URL, project or assignment group, field mapping, TAXII collection or collector endpoint |
| `language` | enum(en, fr) | Language of ticket and event content, taken from the guidance entry |
| `restricted_approved` | `boolean` | Whether the receiving system is approved for restricted types. When false, restricted findings are left out |
| `credential_ref` | `text` | Pointer to a secret store; no credentials in the database |
| `agreement_ref` | `text` | Written arrangement (PGS 4.1.9) |
| `status` | enum(configured, active, failing, disabled) | |
| `last_sync_at` | `timestamptz` | |

Kind: table **New** (4.4). In staging, connectors point at sandboxes (0.16).

### identity_providers

| Column | Type | Notes |
| ------ | ---- | ----- |
| `name` | `text` | |
| `protocol` | enum(oidc, saml) | |
| `config` | `jsonb` | Issuer, client ID, metadata URL |
| `secret_ref` | `text` | |
| `enabled` | `boolean` | |

Kind: table **New** (4.7). Account links are in [user_identity_links](#user_identity_links). Depends on the SSO open item.

---

## Reporting

### saved_views

Built-in presets ship with 0.8 as URL-encoded filter views (for example "Critical + KEV" and "DNS hygiene"). This table holds the views users save and share, from 5.4.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `owner_id` | `→ users` | |
| `org_id` | `→ organizations` | Null for GC views |
| `screen` | enum(exposures, assets, components, changes, departments…) | |
| `name` | `i18n` | |
| `filter` | `jsonb` | Serialized filter input, including tag, category and team filters |
| `shared` | `boolean` | |
| `campaign` | `boolean` | Marks a scoping campaign (5.4) |

Kind: table **New** (5.4).

### dashboards

| Column | Type | Notes |
| ------ | ---- | ----- |
| `owner_id` | `→ users` | |
| `name` | `i18n` | |
| `widgets` | `jsonb` array of `{kind: kpi \| trend \| ranking \| heatmap \| table, savedView, groupByTagCategory, position}` | |
| `shared` | `boolean` | |

Kind: table **New** (5.4).

### report_schedules

| Column | Type | Notes |
| ------ | ---- | ----- |
| `owner_id` | `→ users` | |
| `type` | enum(BRIEFING, RCP_EVIDENCE, ORG, PATCH_LIST) | |
| `org_id`, `gc`, `saved_view_id` | `→ organizations`, `boolean`, `→ saved_views` | Scope |
| `cadence` | enum(weekly, monthly, quarterly) | |
| `recipients` | `text[]` | |
| `next_run_at` | `timestamptz` | |

Kind: table **New** (5.4).

### reports

Generated report metadata.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `type` | enum(BRIEFING, RCP_EVIDENCE, ORG, PATCH_LIST) | |
| `scope` | `jsonb` | |
| `period` | `daterange` | |
| `requested_by` | `→ users` | |
| `generated_at` | `timestamptz` | |
| `files` | `jsonb` array of `{format: pdf \| csv, location, sizeBytes}` | Storage location to be chosen |
| `expires_at` | `timestamptz` | |

Kind: table **New** *(proposed name)* (5.3). Agents of Parliament are labelled in every report.

---

## Interim and retired

### additionalFindings

**Deprecated; removed in 1.1. Never created in PostgreSQL.** It is the interim findings store in ArangoDB until `findings` replaces it.

Today it holds two shapes in one collection:

| Shape | Writer | Upsert key | Fields |
| ----- | ------ | ---------- | ------ |
| Takeover finding | `findings-processor` | `findingKey` | `domain`, `domainKey`, `source`, `findingType`, `subject`, `confidence`, `severity`, `reasonCode`, `firstSeen`, `lastSeen`, `evidence`, `attributes`, `occurrenceCount`, `raw`, `status` |
| EASM import | `import-easm-additional-findings` (suspended) | `{domain}` | `domain`, `timestamp`, `webComponents`, `locations`, `ports`, `headers` |

- **0.2:** the EASM import is retired (0.11), so `findings-processor` becomes the only writer. The EASM-shaped documents, which have no `findingKey`, are archived and deleted.
- **Until 1.1:** the collection stays the store behind the interim `AdditionalFindingsList` view on the domain page (#7815) and the `additional-findings` API module.
- **1.1:** takeover findings move into `findings` as `gc-compliance` findings referencing `dns5` or `dns6` (see [Backfill](#backfill-11)), with their keys recomputed (see [Dedupe key](#dedupe-key)). `findings-processor` then writes `findings` in PostgreSQL. The collection and the `additional-findings` API module are removed.

### Legacy guidance tag collections

`dkimGuidanceTags`, `dmarcGuidanceTags`, `spfGuidanceTags`, `httpsGuidanceTags`, `sslGuidanceTags`, `aggregateGuidanceTags`: **Deprecated. Not migrated.**

- They predate `guidanceTags`. Only `dkimGuidanceTags` is still clearly read (`api/src/dns-scan/objects/dkim-selector-result.js`).
- Move that read to `guidanceTags` before the API's `dns-scan` module cuts over, then drop all six with ArangoDB.

---
## Migration from ArangoDB (1.12)

This section describes today's ArangoDB setup and how Tracker leaves it. Everything above is the target.

**Why now (1.12):** the data is already relational; 1.1 rebuilds most of the model anyway; Tracker runs ArangoDB 3.12.3, whose Community Edition binaries are under the ArangoDB Community License (a 100 GB data cap and no hosted use); and SQL skills are common across Node, Python and Go. Check today's database size against the cap first, because it sets how much time the move has.

**Sequencing:** choose the hosting before 1.1 starts (Database hosting). 1.1 then creates its tables in PostgreSQL from the start. Existing collections move by ETL, one service at a time.

### Components that use ArangoDB today

From `grep -rl arango` over `api`, `scanners`, `services`, `azure-defender-easm` and `database-migration`, without `node_modules` and tests, plus `k8s/` and `scripts/`.

| Component | Language | Driver today | Target | Notes |
| --------- | -------- | ------------ | ------ | ----- |
| `api` | Node | `arangojs` 10, `arango-tools` | One SQL query library *(proposed: Kysely on `pg`)* | About 36 files in `api/src` hold AQL, mostly loaders and data sources. `api/database.json` and `api/src/collection-names.js` go |
| `database-migration` | Node | `arangojs` 9, `arango-tools` (`ensure` over `database.json`) | A SQL migration tool *(proposed: dbmate)* | Runs today as an init container of the API. See FILE_ARCHITECTURE.md |
| `scanners/findings-processor` | Go | `arangodb/go-driver/v2` | `pgx` | Upserts on `finding_key`; writes `findings` from 1.1 |
| `scanners/dns-processor`, `dns-scanner`, `web-processor`, `domain-discovery` | Python | `python-arango` | `psycopg` 3 | |
| `scanners/domain-dispatcher` | Node | `arangojs` | Same library as the API | |
| `services/summaries`, `guidance`, `cvd-enrollment`, `detect-decay`, `update-selectors`, `uptime` | Python | `python-arango` | `psycopg` 3 | |
| `services/dmarc-report`, `domain-cleanup`, `org-footprint`, `progress-report`, `super-admin` | Node | `arango-tools`, `arangojs` | Same library as the API *(proposed)* | `dmarc-report` has the most ArangoDB code of the services |
| `scripts/domain-loader`, `scripts/db/*` | Node | `arangojs` | Rewritten only if still needed | One-off tools |
| `azure-defender-easm/*` | Python | `python-arango` | Not migrated | Retired in 0.11, before the move |
| Tests | Node, Python, Go | A test ArangoDB | A disposable PostgreSQL per test run *(proposed)* | |
| `k8s/infrastructure/bases/arangodb/` | | `kube-arangodb` operator 1.2.43, `ArangoDeployment` (3.12.3, Single), NetworkPolicy | Removed after cutover | Plus the `arangodb-*` patches in the `gke`, `staging`, `production` and `minikube` overlays |
| Backups | | `backup-cronjob.yaml` in the infrastructure overlays (`arangodump`, then `rclone` to Azure Blob); `k8s/jobs/bases/backup` and `restore-backup` | Replaced by the hosting's backups | See [Hosting](#hosting) |

### Collection to table mapping

| ArangoDB collection | Kind | PostgreSQL | Notes |
| ------------------- | ---- | ---------- | ----- |
| `users` | document | `users`, `user_identity_links` | `preferences` become columns |
| `organizations` | document | `organizations` | `orgDetails` split into columns; `sector` and `zone` dropped (0.10) |
| `affiliations` | edge | `affiliations` | `_from`/`_to` become `org_id`/`user_id` |
| `favourites` | edge | `favourites` | |
| `domains` | document | `domains`, `domain_system_tags` | `reachability` becomes columns; `ignoredCves` and `cveDetected` not migrated (0.11) |
| `claims` | edge | `claims`, `claim_tags` | `assetState` mapped to three columns (1.2); `tags` array becomes rows |
| `dns` + `domainsDNS` | document + edge | `dns_scans` | The edge becomes `domain_id`. The interim `mailTls` list (2.26) goes to `mail_tls` |
| `web` + `domainsWeb` | document + edge | `web_scans` | The edge becomes `domain_id` |
| `webScan` + `webToWebScans` | document + edge | `web_scan_results` | The edge becomes `web_scan_id` |
| `selectors`, `domainsToSelectors` | document, edge | `selectors`, `domains_to_selectors` | |
| `guidanceTags` | document | `guidance_tags` | Reloaded from `guidance.json` by `services/guidance`, not copied |
| `scanSummaryCriteria`, `chartSummaryCriteria` | document | `scan_summary_criteria`, `chart_summary_criteria` | Reloaded, as above |
| `chartSummaries` | document | `chart_summaries` | |
| `organizationSummaries` | document | `organization_summaries` | |
| `scanSummaries` | document | `scan_summaries` | Only if a reader still needs it (see [scan_summaries](#scan_summaries)) |
| `dmarcSummaries` + `domainsToDmarcSummaries` | document + edge | `dmarc_summaries` | The edge becomes `domain_id` and `start_date` |
| `ownership` | edge | `ownership` | |
| `tags` | document | `tags` | `ownership` and `organizations` dropped (1.10) |
| `auditLogs` | document | `audit_logs` | `initiatedBy` and `target` split into columns |
| `additionalFindings` | document | `findings` | Takeover documents only, in the 1.1 backfill. EASM documents are archived in 0.2 |
| `dkimGuidanceTags`, `dmarcGuidanceTags`, `spfGuidanceTags`, `httpsGuidanceTags`, `sslGuidanceTags`, `aggregateGuidanceTags` | document | none | Not migrated |
| Search views `domainSearch`, `organizationSearch`, `userSearch`, `auditLogSearch`; `space-delimiter-analyzer` | view, analyzer | Indexes | See [Search](#search) |

Every other table in this file is new and is created in PostgreSQL from the start.

### ETL and parity checks

- **One-off ETL per collection** *(proposed: Python, reading with `python-arango` cursors and writing with `psycopg` `COPY` into a load schema, then `INSERT … SELECT` into the target tables)*. It lives in `database-migration/etl/` *(proposed)*.
- **Keys.** Each document gets a new `uuid`, and its `_key` goes in `legacy_key`. Edges resolve `_from` and `_to` through `legacy_key`. An edge whose target is missing is logged and skipped, and the count is reported.
- **Transforms.** camelCase to snake_case; objects to columns where this file says so; arrays to child rows (`claim_tags`, `domain_system_tags`); ISO date strings to `timestamptz`; the 1.2 `assetState` mapping; finding keys recomputed on the FQDN (see [Dedupe key](#dedupe-key)).
- **Large collections** (`dns`, `web`, `webScan`, `auditLogs`) load month by month, oldest first, straight into their partitions.
- **Repeatable.** Every run upserts on `legacy_key`, so the ETL can run again until a collection's writer cuts over. Incremental runs pick up changed documents by `_rev` (small collections) or by `timestamp` (scan results and logs).
- **Parity checks per collection** *(proposed)*:
  - row counts, less the logged orphans;
  - a hash of a canonical projection of each row, for every row of small tables and a random sample of large ones;
  - aggregates: domains per org, claims by state, latest scan per domain, summary totals for the last 90 days;
  - a fixed set of GraphQL queries run against both backends, with the results compared.
- **Staging first** (0.16). The ETL and the checks run in staging against staging's ArangoDB. Production runs only after staging passes.

### Cutover order

One service at a time behind a flag (1.12), with readers before writers *(proposed)*.

- **Flag.** Each service reads a `DB_BACKEND` setting (`arango` or `postgres`) from its overlay *(proposed name)*. It flips in staging first and reaches production by promotion (0.16).
- **Readers first.** While a collection's writer is still on ArangoDB, the incremental ETL keeps PostgreSQL current, so services can read from PostgreSQL early.
- **Several writers.** For tables with several writers (`domains`, `claims`), the incremental ETL copies only the columns whose writer is still on ArangoDB, so a moved writer's changes are never overwritten.
- **Writer moves.** A final ETL run, then the writer switches. The ArangoDB collection becomes read-only and stays as a fallback until the last service moves.

Order *(proposed)*:

1. **Platform.** Hosting chosen (Gate). Staging and production databases, roles, row-level security, the migration tool and the schema. Staging (0.16) in place.
2. **New 1.1 tables, in PostgreSQL from the start.** `findings-processor` (on `pgx`) writes `findings`. The findings lifecycle job, `finding-enrichment` and the API's `finding` and `domain-asset` modules are built on PostgreSQL. A finding for a domain the ETL hasn't copied yet waits in NATS and retries.
3. **Reference data.** `services/guidance` loads both databases during the move.
4. **Readers.** `progress-report`, `org-footprint`, `detect-decay`, `uptime`, then the API's read loaders module by module.
5. **Scan pipeline.** `domain-dispatcher`, `dns-scanner`, `dns-processor`, `web-processor`, `update-selectors`, `domain-discovery`, `dmarc-report`, `cvd-enrollment`, and `services/summaries` (which also writes the rollups).
6. **API writes,** module by module, ending with users and affiliations (sign-in). Then `super-admin` and `domain-cleanup`.
7. **Decommission.** Final parity checks. Archive a last `arangodump`. Remove the `kube-arangodb` operator, the `ArangoDeployment`, its NetworkPolicy and patches, the backup CronJobs and the backup and restore jobs. Remove `arangojs`, `arango-tools`, `python-arango` and the Go driver, and drop `legacy_key` columns.

**Verification (1.12):** the parity checks per collection, and load tests on the findings queue and the rollups at 7-year volume.
