# Tracker CTEM: proposed file architecture

Updated 17 December 2026.

Proposal for organizing `frontend/src`, `api/src`, the pipeline changes and data-access code of the scanners and services, and `k8s/`, to deliver **CTEM_PLAN_v2.md** (v2, updated 17 December 2026). It follows the plan's constraints:

- Evolve the code rather than rewrite it.
- New code lives in feature folders.
- Every phase ships behind feature flags.
- Old URLs keep working.
- Every change lands in staging first and reaches production by promotion (0.16).
- Tracker runs no active checks. The work items for port and service scanning, sensitive-artifact probing and zone-transfer checks were dropped on 15 December 2026, so no folder, module or screen here serves them. The one new connection is the 2.26 mail TLS check: a standard SMTP connection to each published mail server that stops after the TLS handshake, which the plan's passive rule now includes.

Item numbers (`1.1`, `1.9`…) refer to plan work items. Tables are described in DATA_MODEL.md: the model is built in PostgreSQL (1.12). API names follow `tracker-ctem-schema.graphql`. The screens are drawn in the v2 mockup (`tracker-ctem-console-mockup-v2.html`, built from `src/mockup.v2.*` with `scripts/build_mockup_template.py v2`).

## Principles

1. **One folder per feature, in both apps.**

   - The frontend groups by screen area (`features/exposures`); the API groups by GraphQL domain (`finding/`).
   - A feature's queries, hooks, components and tests sit together, so a work item usually touches one frontend folder and one API module.

2. **Keep the API's module shape.** Today's modules already follow a good pattern: `data-source.js`, `loaders/`, `mutations/`, `objects/`, `queries/`, `unions/`, `inputs/`, `__tests__/`. New modules copy it exactly. Existing modules stay where they are, which avoids a repo-wide import churn. Only the code inside `loaders/` and `data-source.js` changes when the module moves to PostgreSQL.
3. **Cross-cutting code moves out of features.**

   - Authorization, the restricted-type rule, NATS publishing, pagination and filter parsing become shared libraries (`api/src/lib/`).
   - Database access gets one home in the API (`api/src/db/`).
   - The UI shell, design system and data hooks get the same treatment (`frontend/src/app/`, `components/ui/`, `lib/`).

4. **The API is the source of truth for permissions.**

   - `api/src/lib/authz/` owns every permission check.
   - Row-level security in PostgreSQL is defence in depth only (DATA_MODEL.md, Row-level security).
   - `frontend/src/lib/permissions/can.js` only decides what to show.

5. **One data-access layer per language.** SQL lives in loaders and data sources, never in resolvers. The API and the Node services share one query library; Python services use `psycopg`; Go uses `pgx`. Schema changes are SQL migrations in `database-migration`, nowhere else.
6. **Retire by deleting.**

   - Code for retired features is removed in the work item that retires it, not left in `unused/`: EASM and `ignoreCve`/`unignoreCve` (0.11), org `sector`/`zone` (0.10), the summary tiers (1.8), and ArangoDB access once each component cuts over (1.12).
   - The `additional-findings` module and `AdditionalFindingsList.js` stay as the interim findings view (#7815) until `findings` replaces them in 1.1. They are deleted then.
   - The current `frontend/src/unused/` folder is deleted in 0.8.

7. **Guidance content is referenced, never copied.** Findings hold a `guidance_tag_id`. The API resolves `Finding.guidance` from the catalogue at read time, and the frontend renders it. No feature keeps its own copy of tag text.
8. **Guided by default (B3).** Every screen leads with plain-language next steps. Detail comes in three layers (summary, explanation, technical), and the technical layer is one click away but never the default. The guidance components in `components/ui/` carry this, so features don't each invent it.

---

## Frontend (`frontend/src`)

### Target tree

```text
frontend/src/
├── index.js                      # unchanged entry; renders <App/>
├── client.js → lib/apollo/client.js
├── app/                          # bootstrapping only: no feature code
│   ├── App.js                    # providers + <AppRoutes/> (today 457 lines → ~60)
│   ├── routes.js                 # route config: path, lazy page, requires: ['org:read'|'org:admin'|'gc:read'|'gc:review'|'super_admin'], flag
│   ├── AppRoutes.js              # renders routes.js through <RequirePermission/> and <RequireFlag/>
│   ├── redirects.js              # every v1 URL → its new home (B6)
│   ├── layouts/
│   │   ├── PublicLayout.js       # landing, sign-in, guidance, terms: current Canada.ca look
│   │   └── ConsoleLayout.js      # AppShell + <Outlet/>
│   ├── shell/
│   │   ├── AppShell.js
│   │   ├── TopBar.js             # FIP signature, Tracker logo, phase banner (from TopBanner.js); names the
│   │   │                         #   environment "Development (staging)" in staging (0.16)
│   │   ├── SideNav.js            # OPERATOR / EXEC / ADMIN groups, gated by can()
│   │   ├── WorkspaceSwitch.js    # Operator · Exec · Admin for users with more than one
│   │   ├── ScopeSwitcher.js      # user's orgs, "All my orgs", "Government of Canada"
│   │   ├── CommandPalette.js     # ⌘K / Ctrl+K
│   │   ├── UserMenu.js           # profile, colour mode, view mode, density, technical labels, EN/FR, sign out
│   │   ├── Footer.js
│   │   └── BannerStack.js        # renders activeBanners (1.7); replaces hardcoded banners in App.js
│   └── providers/
│       ├── ApolloProvider.js
│       ├── ThemeProvider.js      # colour mode and density from preferences
│       ├── I18nProvider.js
│       ├── PermissionsProvider.js# one current-user query: roles per org, riskAuthority, execAccess, gc:read, gc:review, teams
│       ├── PreferencesProvider.js# preferences {colorMode, viewMode, density, showTechnical} (0.8, B3); ?view= overrides viewMode
│       └── FlagsProvider.js      # flags query (1.7)
│
├── lib/                          # framework-free helpers and hooks (merges utilities/ and helpers/)
│   ├── apollo/                   # client.js, links (auth, refresh, retry), cache type policies
│   ├── permissions/              # can.js, usePermissions.js, RequirePermission.js
│   ├── flags/                    # useFlag.js, RequireFlag.js (replaces ABTestWrapper)
│   ├── preferences/              # usePreferences.js, useShowTechnical.js (B3)
│   ├── hooks/                    # useSearchParam, useApolloToast, useDebounce, useKeyboardNav (j/k, x, a, e, /)
│   ├── format/                   # numbers, percentages, dates, durations (MTTR), versions
│   ├── csv/                      # json2csv wrapper used by exports
│   └── lazyWithRetry.js
│
├── graphql/
│   ├── fragments/                # DomainStatusFields, DomainListFields, FindingFields, GuidanceFields, DomainAssetFields,
│   │                             # ComponentFields, ComponentRollupFields, TagFields, SummaryFields, RoadmapFields,
│   │                             # NextStepFields, TeamFields, OwnerFields, TbsReviewFields, PreferencesFields,
│   │                             # MailTransportFields, PageInfoFields
│   └── legacy/                   # queries.js, mutations.js, subscriptions.js: shrink as features move out
│
├── components/
│   ├── ui/                       # design system (B3), one folder per component: Component.js, index.js, __tests__/
│   │   ├── DataTable/            # @tanstack/react-table v8, sorting, column visibility, selection, relay pagination;
│   │   │                         #   lean default columns, the rest as optional columns (B3)
│   │   ├── FilterBar/            # chip filters, URL-synced; tag facets grouped by category (1.10); team filter (1.11)
│   │   ├── SavedViews/           # built-in presets (0.8); user-saved and shared views (5.4)
│   │   ├── SectionLayout/        # tabs or scroll, section index, lazy sections (0.8)
│   │   ├── ViewModeToggle/       # in the page header and in Profile (0.8)
│   │   ├── DetailDrawer/
│   │   ├── PageHeader/  Breadcrumbs/
│   │   ├── NextStepsList/        # grouped actions with counts and owners (B3, 1.8)
│   │   ├── LayeredDetail/        # summary, explanation, technical (B3); used by the drawer and asset detail
│   │   ├── PlainLabel/           # plain name with the standard name after it, e.g. "Email spoofing protection (DMARC)"
│   │   ├── TechnicalToggle/      # shows tag IDs, clauses and raw values inline; writes showTechnical (B3)
│   │   ├── OwnerLabel/  TeamPicker/  # owner as a team or a person; assign to a team, a person or a person in a team (1.11)
│   │   ├── KpiTile/  TrendChart/  RankingBar/  Heatmap/  Sparkline/   # each chart carries a one-line reading (C1)
│   │   ├── ComponentRollupChart/ # horizontal bars: share of web domains running each product, one-line reading,
│   │   │                         #   category filter, "not identified" bar, table alternative; onSelect(product) (1.9)
│   │   ├── RoadmapStepper/       # web steps and DMARC phases (1.8); generalizes DmarcPhaseStepper
│   │   ├── StepMixBar/           # stacked step distribution for orgs and departments (1.8)
│   │   ├── SeverityBadge/  StatusPill/  RiskScore/
│   │   ├── CategoryBadge/        # GC compliance vs threat exposure (1.1)
│   │   ├── ReachabilityBadge/    # public / internal / unknown, system vs override (1.2)
│   │   ├── TbsReviewBadge/       # "pending TBS review" on findings, overrides and controls (1.3)
│   │   ├── RestrictedValue/      # redacted display of restricted finding types (Classification, 2.9)
│   │   ├── AgentOfParliamentLabel/ # label on every scorecard and report (1.5)
│   │   ├── TagChip/  TagPicker/  # system vs operator origin (1.10)
│   │   └── EmptyState/  ErrorState/  SkeletonTable/
│   └── legacy/                   # today's components/ (TrackerTable, ListOf, cards…) until replaced
│
├── features/                     # one folder per screen area; same internal shape everywhere (see below)
│   ├── overview/                 # Operator Overview: next steps first, my work, my team's work (1.8, 1.11)
│   ├── exposures/                # findings work list, layered drawer, bulk actions, acceptance modal (1.1, 3.2, 4.2, 4.3)
│   ├── compliance/               # full web/email compliance, roadmaps, grouped next steps, control breakdown (1.8, 3.4)
│   ├── assets/                   # domain list, candidates, derived assets, IP detail, asset detail tabs (1.2, 2.x)
│   ├── software/                 # Components screen: component rollup chart, inventory and patch lists (1.9)
│   ├── advisories/               # operator Advisories: the org's view of each CCCS advisory (3.3)
│   ├── dmarc/                    # DmarcByDomainPage, DmarcReportPage split into hook + view
│   ├── changes/                  # what-changed feed, subscriptions (2.5)
│   ├── validation/               # rescan live status (revived ScanDomain.js), validation evidence (0.5, 4.1)
│   ├── reports/                  # org packs, RCP evidence, schedules (5.3, 5.4)
│   ├── org-settings/             # users + risk authority, teams, tags, primary email domain, SLA, CVD, integrations, audit
│   │                             #   (1.4, 1.11, 2.21, 4.x)
│   ├── exec/                     # GC overview, departments, department detail, policy, threat & advisory impact
│   │                             #   (led by the GC-wide component rollup), reports, department exec mode (1.6, 1.9, 3.3, 5.x)
│   ├── admin/                    # platform health, FP review, TBS review queue, flags & banners, tags & rules,
│   │                             #   source agreements, untrusted CAs, orgs, users, audit (C3)
│   ├── profile/                  # from user/: profile, notification preferences, colour mode, view mode, density,
│   │                             #   technical labels (0.8, B3)
│   ├── auth/                     # from auth/: sign in, TFA, reset, create account
│   ├── onboarding/               # from userOnboarding/
│   └── public/                   # landing, guidance pages (+ CTEM topics, 4.6), terms, contact (from landing/, termsConditions/, app/*Page.js)
│
├── theme/
│   ├── index.js                  # extendTheme({ config, semanticTokens, components })
│   ├── tokens/                   # colors.js (raw palette from canada.js), semantic.js (bg.*, fg.*, severity.*, status.*, chart.*)
│   ├── typography.js
│   └── components/               # existing Chakra overrides + density variants (comfortable by default, compact opt-in)
│
├── locales/                      # unchanged (Lingui); plain-language labels in EN and FR
├── images/                       # unchanged
├── fixtures/                     # API mocks + role fixtures for can() tests, with and without teams
└── test/                         # renderWithProviders, axe helpers, mock Apollo builders (from setupTests.js)
```

`gc:review` in `routes.js` is the 1.3 permission for TBS compliance reviewers. Plan B4 lists the other four.

### Inside a feature folder

Every `features/<name>/` has the same shape. TypeScript (`.tsx`) is allowed for new files (B5).

```text
features/exposures/
├── index.js              # route entries exported to app/routes.js (lazy pages)
├── graphql.js            # this feature's queries and mutations, built from graphql/fragments
├── presets.js            # built-in saved views for this screen (0.8), for example "Critical + KEV"
├── sections.js           # sections list {id, title, component} for SectionLayout (0.8)
├── columns.js            # default and optional columns (B3): finding, asset, severity, status, owner, due by default
├── hooks/                # useFindings(filters), useFinding(id), useFindingMutations(), useBulkSelection()
├── pages/                # ExposuresPage.js: composition only, no data fetching beyond hooks
├── components/           # ExposureTable, ExposureDrawer (on LayeredDetail), GuidancePanel, RiskBreakdown, BulkActionBar,
│                         #   AssignMenu (team or person), AcceptanceModal
└── __tests__/            # Testing Library + jest-axe (light and dark, tabbed and scroller), keyed to fixtures/
```

Rules:

- A feature imports from `components/ui`, `lib/` and `graphql/fragments`. It never imports from another feature; shared pieces move up to `components/ui`.
- Pages don't call `useQuery` directly; hooks do, and hooks always use `useApolloToast` (replacing ~160 inline toast copies).
- Every route declares `requires` and `flag` in `app/routes.js`; no inline `isSuperAdmin` checks.
- Every page with tabs is built on `SectionLayout` (0.8).
- Labels use `PlainLabel`; tag IDs and clauses render only in the technical layer, or inline when `showTechnical` is on (B3).
- Team controls render only when the org has teams (1.11).

### Feature contents and v2 mapping

| Feature | Pages | Key components | Hooks | Work items |
| ------- | ----- | -------------- | ----- | ---------- |
| `overview` | OverviewPage | NextStepsPanel (on `NextStepsList`), MyWork, MyTeamWork, DueSoon, ComplianceSentences (web and email, one sentence each), NewSinceLastVisit; links to scan health, recent changes and watched domains | useOrgOverview, useNextSteps | 0.9, 1.1, 1.4, 1.8, 1.11, 2.5, 4.2, 5.1 |
| `exposures` | ExposuresPage | ExposureTable (lean default columns, category facet, team filter), ExposureDrawer (three layers on `LayeredDetail`), GuidancePanel (from `Finding.guidance`), LifecycleTimeline, RiskBreakdown, BulkActionBar, AssignMenu, AcceptanceModal, ValidationModal, TicketLinks, ReferToCccsAction, HackerOnePanel, PartnerSourceLabel ("Reported by CCCS" or "Reported by SSC"), PurgeOverdueBadge | useFindings, useFinding, useFindingMutations | 1.1, 1.11, 2.7, 2.9, 2.11, 2.16, 3.1, 3.2, 4.1–4.6 |
| `compliance` | CompliancePage | ComplianceHeadline (web + email), WebRoadmap, EmailRoadmap, GroupedNextSteps (on `NextStepsList`), ControlBreakdown (plain names first), RecommendedPractices (with the "Email encryption in transit" control, 2.26), GuidanceTagDetails | useComplianceSummary, useNextSteps, useHistoricalSummaries | 0.12–0.15, 1.8, 2.6, 2.18, 2.26, 3.4, 3.5 |
| `assets` | AssetsPage (tabs: Domains, Candidates, IPs, Certificates, Services, Components, Cloud, Lookalikes, Repositories), AssetDetailPage, IpDetailPage | DomainTable (lean default columns, owner as team or person, team filter), CandidateReview (domains and domainless IPs), DerivedAssetTable, CertificateInventory (expiry calendar, issuer mix), UntrustedCaPanel, asset tabs (below) | useDomains, useDomain, useDomainAssets, useIpAsset, useCandidates | 1.2, 1.4, 1.11, 2.1–2.4, 2.7, 2.8, 2.10, 2.12, 2.25 |
| `software` | ComponentsPage (top-level screen; also the Assets → Components sub-view) | ComponentRollupChart (leads the page, org scope; each bar opens PatchListTable for that product with its versions; super admins see the GC-wide rollup here until 1.6 ships), ComponentInventory, PatchListSearch, PatchListTable | useComponentRollup, useComponents, usePatchList | 1.9, 2.8, 3.3 |
| `advisories` | AdvisoriesPage, AdvisoryDetailPage | AdvisoryList, AdvisoryAffectedDomains, AdvisoryBanner (links to the patch list) | useOrgAdvisories | 3.3 |
| `dmarc` | DmarcSummaryPage, DmarcReportPage | DmarcSummaryTable, DmarcReportView | useDmarcSummaries, useDmarcReport | 1.4 |
| `changes` | ChangesPage | ChangeFeed, ChangeFilters, SubscribeButton | useChanges | 2.5 |
| `validation` | ValidationPage | RescanQueue (live status), ValidationRequests, ValidationResults | useScanStatus, useValidations | 0.5, 4.1 |
| `reports` | ReportsPage | ReportCards, ReportSchedules, ReportHistory | useReports | 1.4, 5.3, 5.4 |
| `org-settings` | OrgSettingsPage (tabs) | UsersTab (risk authority), TeamsTab (create, rename, delete, contact email), TeamMembersEditor, TagsTab, EmailDomainTab (primary email domain), SlaPolicyTab, CvdTab (HackerOne sync health), IntegrationsTab, AuditTab | useOrgSettings, useTeams, useTeamMutations, useSlaPolicy, useIntegrations | 1.4, 1.10, 1.11, 2.21, 4.2–4.5 |
| `profile` | ProfilePage | PreferencesForm (colour mode, view mode, density, technical labels), NotificationSettings | usePreferences | 0.8, 4.2 |
| `exec` | GcOverviewPage, DepartmentsPage, DepartmentDetailPage, PolicyPage, ThreatAdvisoryImpactPage, ExecReportsPage; DepartmentExecRoutes (`/o/:org/exec`) | ScorecardTable (default columns, optional column groups, including mail transport columns, 2.26), ComplianceHeatmap (optional view; exposure added in 5.2), StepMixBar, FindingCountColumns, PeerIndicator, ComponentRollupChart (leads ThreatAdvisoryImpactPage, GC-wide), ComponentDepartmentDrilldown (the departments running one product), GcPatchSearch, AdvisoryImpact | useGcSummary, useGcScorecards, useOrgScorecard, useGcComponentRollup, useAdvisories | 1.5, 1.6, 1.9, 2.26, 3.3, 5.1–5.3 |
| `admin` | PlatformHealthPage, FalsePositivesPage, TbsReviewQueuePage, FlagsBannersPage, TagsRulesPage, SourceAgreementsPage, UntrustedCasPage, OrganizationsPage, UsersPage, AuditLogPage | ScannerTable, TbsReviewTable, SourceAgreementTable (classification and aggregation level), UntrustedCaEditor (rules, version history, affected-domain preview), TagRuleEditor, TagMergeTool, BannerEditor | usePlatformHealth, useTbsReviews, useUntrustedCas, useTagRules, useFlagsAdmin | 0.9, 1.1, 1.3, 1.7, 1.10, 2.11, 2.25, 4.3 |

Notes:

- **Next steps** (1.8) come from one API field, `Organization.nextSteps` (with `teamId` for a team's list), rendered by `NextStepsList` on Overview and Compliance. Each action shows its count, its domains and its owner.
- **Teams** (1.11) are optional. The Owner column, the team filter, "My team's work" and Org settings → Teams appear only for orgs that have teams.
- **Department exec mode** (`/o/:org/exec`, 5.2) reuses the `exec` pages scoped to one org, for affiliations with `execAccess`. It adds the org's percentile against peers.
- **TBS review queue** (C3) is in `admin` but gated by `can('gc:review')`, not `super_admin`, because TBS reviewers hold `gc_viewer` with `gc:review` (B2).
- **Per-department counts** on exec screens come from the 5.1 rollup, never from browser aggregation.
- **Component rollup chart** (1.9) lives in `components/ui/` because two features use it: `software` (one org, each bar opens the patch list) and `exec` (GC-wide, each bar opens the department drill-down). Each feature fetches its own data. Shares come from the API as counts and a denominator, and the chart notes that they can add up to more than 100%.
- **Restricted finding types** (Classification) show through `RestrictedValue` with redacted values, and only to `org:sensitive`, `gc_viewer` and super admins. The API enforces this; the UI only reflects it.

Asset detail tabs (`features/assets/components/tabs/`). The first three lead; the rest sit in a **Technical details** group (C2):

| Tab | Group | Source today | Work item |
| --- | ----- | ------------ | --------- |
| OverviewTab | Main: summary and next steps for this domain | new | 1.4, 1.8 |
| ExposuresTab | Main | `guidance/AdditionalFindingsList.js`, `FindingCard.js` (interim, #7815), reworked on `findings` | 1.1 |
| RoadmapTab | Main | new | 1.8 |
| WebTlsTab | Technical details | `guidance/WebTLSResults.js`, `WebConnectionResults.js`, `WebPqcResults.js`, `SecurityTxt.js` | 0.12–0.14, 1.4 |
| EmailDnsTab | Technical details | `guidance/EmailGuidance.js`, plus a new MailTransportSection (2.26): a plain summary ("Email to this domain is encrypted, but sending servers can't insist on it"), with each MX host's STARTTLS, protocols, ciphers and certificate, and the MTA-STS, TLS-RPT and DANE records, in the technical layer | 1.4, 2.6, 2.17, 2.18, 2.21, 2.26 |
| ComponentsTab | Technical details | new | 1.9 |
| CertificatesTab | Technical details | new | 2.4, 2.25 |
| NetworkTab | Technical details | new | 2.3, 2.8 |
| RegistrationTab | Technical details | new | 0.4 |
| DmarcTab | Technical details | `dmarc/DmarcReportPage.js` (view part) | 1.4 |
| HistoryTab | Technical details | new | 2.5 |
| GraphTab | Technical details | new | 5.5 |

### Where today's folders go

| Today | Moves to | Notes |
| ----- | -------- | ----- |
| `app/App.js`, `Navigation.js`, `FloatingMenu*.js`, `TopBanner.js`, `PhaseBanner.js`, `Footer.js` | `app/shell/`, `app/layouts/` | Routes move to `app/routes.js` |
| `app/PrivatePage.js`, `withSuperAdmin.js` | `lib/permissions/RequirePermission.js` | `can()` replaces inline guards |
| `app/ABTestWrapper.js` | `lib/flags/` | Becomes `useFlag()` (1.7) |
| `app/NotificationBanner.js` | `app/shell/BannerStack.js` | Keeps dismissal |
| `app/RequestScanNotificationHandler.js` | `features/validation/` | Revived (0.5) |
| `admin/` | `features/admin/` and `features/org-settings/` | Org tabs go to org settings (1.4) |
| `auth/` | `features/auth/` | |
| `components/` | `components/legacy/`, then replaced by `components/ui/` | |
| `createOrganization/` | `features/admin/` | |
| `dmarc/` | `features/dmarc/` | |
| `domains/` | `features/assets/` | `DomainListFilters.js`, `FilterList.js` → `components/ui/FilterBar` |
| `domains/ScanDomain*.js` | `features/validation/` | |
| `domains/SubdomainDiscoveryButton.js` | `features/assets/` (org-level "Run discovery now") | 2.1 |
| `guidance/` | `features/assets/components/tabs/` and `features/compliance/` | `DmarcPhaseStepper.js` → `components/ui/RoadmapStepper` |
| `guidance/IgnoredCves.js` | deleted | 0.11 |
| `guidance/AdditionalFindingsList.js`, `FindingCard.js` | `features/assets/components/tabs/ExposuresTab` (interim), then deleted | Kept as the findings view until 1.1 replaces it with the `findings` query |
| `landing/`, `termsConditions/`, `app/ContactUsPage.js`, `app/ReadGuidancePage.js` | `features/public/` | |
| `organizationDetails/` | `features/exec/` (DepartmentDetail) and `features/overview/` | |
| `organizations/` | `features/exec/` and the scope switcher | |
| `summaries/TieredSummaries.js`, `TierOneSummaries.js`, `TierTwoSummaries.js`, `TierThreeSummaries.js` | deleted | Replaced by roadmaps (1.8) |
| `summaries/HistoricalSummariesGraph.js`, `Doughnut.js`, `RadialBarChart.js` | `components/ui/TrendChart` | Responsive, themeable, table alternative |
| `user/` | `features/profile/` | `MyTrackerPage.js` → Overview "Watched assets" link |
| `userOnboarding/` | `features/onboarding/` | |
| `utilities/`, `helpers/` | `lib/` | |
| `unused/` | deleted | |
| `graphql/queries.js` (1,417 lines) | split into each `features/*/graphql.js` | Remainder in `graphql/legacy/` until empty |

---

## API (`api/src`)

### Target tree

Existing module folders stay at the top level. New modules are added beside them with the same internal shape. Cross-cutting code moves into `lib/`, and database access into `db/`.

```text
api/
├── index.js                      # builds the pg pool and query library instead of arangojs Database + aql
└── src/
    ├── server.js  create-context.js  initialize-loaders.js  query.js  mutation.js  node.js   # unchanged roles
    ├── db/                       # NEW (1.12): the only place that talks to PostgreSQL
    │   ├── pool.js               # node-postgres (pg) Pool; settings for transaction-mode pooling (PgBouncer)
    │   ├── db.js                 # query library instance (proposed: Kysely on pg); raw `sql` tag for recursive CTEs
    │   ├── types.js              # table types generated from the schema (proposed: kysely-codegen)
    │   ├── with-scope.js         # runs a unit of work in a transaction and sets tracker.org_ids / read_all / write_all
    │   │                         #   with set_config(…, true) for row-level security
    │   ├── backend.js            # DB_BACKEND flag per module during the cutover (1.12); deleted afterwards
    │   └── legacy-arango/        # today's arangojs query/transaction helpers, until the last module moves; then deleted
    ├── lib/                      # shared, no GraphQL types of its own
    │   ├── authz/                # was access-control.js + auth/ guards
    │   │   ├── access-control.js # AccessControl grants, + gc_viewer (gc:read), + gc:review, + org:sensitive
    │   │   ├── permissions.js    # can(user, action, resource): org:read, org:admin, org:sensitive, riskAuthority,
    │   │   │                     #   gc:read, gc:review, super_admin
    │   │   ├── risk-authority.js # approveAcceptance checks; grants by owner or admin, never to oneself (4.3)
    │   │   └── guards/           # userRequired, verifiedRequired, tfaRequired, superAdminRequired…
    │   ├── classification/       # restricted finding types: which types, minimal evidence, audit every view,
    │   │                         #   exclude from exports, webhooks and tickets unless approved (Classification)
    │   ├── nats/                 # publish.js + subjects.js (one list of subject names); publish after commit
    │   ├── pagination/           # relay connection builders now duplicated in every loader; keyset (cursor) SQL
    │   ├── filters/              # shared FilterInput → SQL WHERE builder (was AQL); query language parser (5.4)
    │   ├── scope-policy/         # one shared scope policy: scanned? scored? counted? by scope, owner type, reachability (1.2)
    │   └── audit/                # logActivity helper used by every mutation, in the same transaction
    ├── auth/                     # authentication only: tokens, TFA, refresh (guards move to lib/authz)
    ├── enums/  scalars/  validators/  locale/  notify/      # unchanged
    │
    │   # ── existing modules (kept, extended, moved to db/) ──────────────
    ├── user/                     # + preferences {colorMode, viewMode, density, showTechnical} (0.8, B3),
    │                             #   notification preferences (4.2), last-visit marker (1.1)
    ├── affiliation/              # + riskAuthority (4.3), execAccess (5.2); gc_viewer and gc:review grants (1.3)
    ├── organization/             # − sector, zone (0.10); + Agents of Parliament label (1.5), primaryEmailDomain (2.21),
    │                             #   scorecard fields; Organization.teams (1.11)
    ├── domain/                   # + reachability {system, override} (1.2), compensatingControl (1.2), webPhase (1.8),
    │                             #   systemTags (1.10), registration (0.4), securityHeaders/securityTxt status (0.12, 0.13),
    │                             #   lastActiveAt (2.20), edgeProvider (2.22); criticality, owner {user, team, contact}
    │                             #   and scoping on claims (1.2, 1.11); team filter; cvdEnrollment moved in from
    │                             #   additional-findings (1.1); mail transport status and filter (status.mailTransport, 2.26)
    ├── dns-scan/  web-scan/      # + history(limit), scanDiff(from, to) (2.5); DNS extras (2.6), srvRecords (2.17),
    │                             #   dnssec (2.18); securityHeaders (0.12), publicKey (0.14), supportStatus (0.15);
    │                             #   DnsScan.mailTls, mtaSts, tlsRpt, dane (2.26): load-mail-tls-by-dns-scan.js reads
    │                             #   dns_scans.mail_tls before 1.1, then mail_tls_scans through mx_for
    ├── guidance-tag/             # + requirement, requirementLevel, countsFrom, defaultSeverity, control, roadmapStep,
    │                             #   replacedBy (0.12); threat guidance entries (1.1, 4.6); serves Finding.guidance
    ├── summaries/                # chart + org summaries; full web/email compliance; roadmap mix (1.8)
    ├── additional-findings/      # kept on ArangoDB: interim findings view (#7815) until 1.1; − ignoreCve/unignoreCve (0.11)
    ├── dmarc-summaries/  audit-logs/  tags/  verified-domains/  verified-organizations/
    │
    │   # ── new modules ────────────────────────────────────────────────────
    ├── team/                     # Team type; teams, createTeam, updateTeam, deleteTeam, setTeamMembers (org admins) (1.11)
    ├── domain-asset/             # DomainAsset interface + IpAsset, CertificateAsset, ServiceAsset, ComponentAsset,
    │                             #   CloudEndpointAsset, LookalikeDomainAsset, RepositoryAsset; Domain.graph (1.1, 2.x, 5.5)
    ├── software/                 # components(filter), patchList(...), componentRollup(scope, orgId, category, top) (1.9);
    │                             #   load-component-rollup.js reads the latest day of component_rollups; scope gc needs
    │                             #   gc:read or super_admin; returns counts and the denominator, and the share per product
    ├── finding/                  # Finding type (category, guidanceTag, orgs[] overlay with assignee {user, team}),
    │                             #   findings(filters), myQueue (own and team work), updateFindingStatus, assignFindings
    │                             #   (user or team), overrideDueDate, referToCccs (1.1, 1.11, 2.7, 4.2)
    ├── finding-comment/          # addFindingComment (4.2)
    ├── risk-acceptance/          # requestAcceptance, approveAcceptance (4.3)
    ├── validation/               # recordValidation, requestValidation (4.1)
    ├── tbs-review/               # tbsReviews queue, decideTbsReviews; gc:review only (1.3, 4.3)
    ├── compliance/               # Domain.nextSteps, grouped next steps (Organization.nextSteps, teamId for a team),
    │                             #   roadmap step definitions, policy verdict per requirement (1.8, 1.11, 3.4)
    ├── discovery/                # candidates (domains and domainless IPs), reviewCandidates, requestDiscovery(orgId) (2.1–2.3)
    ├── change-event/             # changes(filters), subscribeToChanges (2.5)
    ├── advisory/                 # advisories(active), Advisory.affectedAssets (3.3)
    ├── cve-catalog/              # enrichment read model (3.1)
    ├── sla-policy/               # updateSlaPolicy, SLA fields (4.2)
    ├── scorecard/                # gcSummary, gcScorecards, exposureSummary, team rollups, department exec mode row,
    │                             #   peer percentiles (1.5, 1.11, 5.1, 5.2)
    ├── graph/                    # chokepoints(scope) (5.5)
    ├── integration/              # apiTokens, webhooks, ITSM / STIX-TAXII / SIEM connectors; token auth path (4.4)
    ├── report/                   # generateReport, reportSchedules (5.3, 5.4)
    ├── saved-view/               # savedViews, dashboards (5.4)
    ├── tag-rule/                 # tagRules CRUD, mergeTags (1.10)
    ├── feature-flag/  banner/    # flags, activeBanners + admin mutations (1.7)
    ├── platform-health/          # scanRuns, per-org scan health (0.9)
    ├── source-agreement/         # partner agreements: classification and aggregation level (2.11)
    ├── untrusted-ca/             # untrustedCas query; create, update, retire (super admins) (2.25)
    └── identity-provider/        # OIDC/SAML config (4.7)

        # ── removed ────────────────────────────────────────────────────────
        additional-findings/      # deleted in 1.1, once findings replace it; cvdEnrollment fields move to domain/
        collection-names.js       # deleted with ArangoDB (1.12); tables are named in db/types.js
        api/database.json         # deleted with ArangoDB (1.12); the schema lives in database-migration
```

**Query library (proposed): Kysely on node-postgres (`pg`).** It builds dynamic `WHERE` clauses safely, which `lib/filters` needs for every list screen, and its raw `sql` tag covers recursive queries and other hand-written SQL. It keeps the tagged-template style of today's `aql` loaders. The alternative is plain `pg` with a thin layer of `sql` template helpers; it has fewer dependencies but gives up the typed builder. Either way, the same library serves the Node services (see [Data access outside the API](#data-access-outside-the-api)).

### Inside a module

Copy the existing shape exactly. Example for the keystone module:

```text
finding/
├── index.js                      # export * from each folder + data source
├── data-source.js                # FindingDataSource: loaders + write methods (one db/with-scope transaction per mutation:
│                                 #   rows, audit entry, TBS review item; NATS events after commit)
├── loaders/                      # DataLoader + SQL through db/db.js; no SQL anywhere else in the module
│   ├── load-finding-by-id.js
│   ├── load-finding-by-key.js
│   ├── load-finding-connections-by-org-id.js     # joins finding_org_overlays; keyset pagination on risk_score
│   ├── load-finding-connections-by-domain-id.js
│   ├── load-my-queue.js                          # assignee_user_id = me, or assignee_team_id in my teams (1.11)
│   ├── load-status-intervals-by-finding-id.js    # finding_status_intervals
│   └── load-finding-counts-by-detector.js        # super-admin false positive review
├── inputs/
│   ├── finding-filter.js          # category, severity, status, source, type, kev, epssAbove, fixAvailable, endOfLife,
│   │                              #   purgeOverdue, tags, reachability, team, assignee…
│   ├── finding-assignee.js        # {user, team}: a user, a team, or a user within a team (1.11)
│   └── finding-order.js           # riskScore (default), dueDate, firstSeen…
├── objects/
│   ├── finding.js                 # implements Node; category, guidanceTag, guidance (resolved through the guidance-tag
│   │                              #   loader at read time, in the reader's language), evidence, statusHistory, orgs…
│   ├── finding-org-overlay.js     # criticality, assignee {user, team}, dueDate, dueDateOverride, slaClass, acceptance,
│   │                              #   riskScore
│   ├── finding-connection.js
│   ├── evidence.js  enrichment.js  cve-details.js  external-refs.js
│   └── finding-error.js
├── queries/                       # findings (root, super admin), myQueue
├── mutations/                     # update-finding-status (in_progress, false_positive), assign-findings,
│                                  #   override-due-date, refer-to-cccs
├── unions/                        # update-finding-status-union…
└── __tests__/                     # resolver, permission (gc:read read-only and reads restricted, org:sensitive,
                                   #   only org admins set false positive on gc-compliance, team assignment within the org),
                                   #   lifecycle and row-level security tests against a disposable PostgreSQL
```

Rules:

- Resolvers call data sources; data sources call loaders and `lib/`. No SQL in resolvers.
- Every request's database work runs through `db/with-scope.js`, so row-level security always sees the caller's orgs.
- Every mutation calls `lib/audit` and checks `lib/authz/permissions.js` before writing, in the same transaction as the write.
- Every read of a restricted finding goes through `lib/classification`, which audit-logs the view.
- Every list query takes the module's `*Filter` input, built by `lib/filters`, so tag (1.10), team (1.11), reachability (1.2) and category (1.1) filters work the same everywhere.
- Every mutation that changes a finding publishes `findings.events.*` through `lib/nats` after the transaction commits. Subject names come from `lib/nats/subjects.js` only.
- A department change that waits for TBS review (false positive or acceptance on a `gc-compliance` finding, reachability override, compensating control) creates a `tbs_reviews` row in the same transaction.

### Schema wiring

| File | Change |
| ---- | ------ |
| `api/index.js` | Build the `pg` pool and the query library from `db/`; drop `arangojs` `Database`, `aql` and `beginTransaction` once the last module moves (1.12) |
| `query.js` | Spread each new module's `queries` |
| `mutation.js` | Spread each new module's `mutations`; remove `ignoreCve`/`unignoreCve` (0.11) and the `additional-findings` module (1.1) |
| `create-context.js` | Pass `db` and `withScope` instead of `query`, `transaction` and `collections`; instantiate each new data source; drop `AdditionalFindingsDataSource` (1.1) |
| `initialize-loaders.js` | Register the new loaders (today 134 lines; consider letting each module register its own) |
| `collection-names.js` | Deleted (1.12). Until then, it lists only the collections still on ArangoDB |
| `enums/` | + `finding-category`, `finding-status`, `finding-resolution`, `severity-source`, `requirement-level`, `guidance-entry-kind`, `tbs-review-state`, `tbs-review-item-type`, `reachability`, `web-phase`, `view-mode`, `density`, `confirmation`, `scope`, `owner-type`, `tag-category`, `tag-source`, `domain-asset-type`, `asset-relation` (with `mx_for`, 2.26), `component-rollup-scope`, `component-rollup-category` (1.9), `integration-type`, `aggregation-level`; − `tag-ownership`, `asset-state` (after migration), sector/zone order fields |

### Module ↔ table ownership

Each table has exactly one owning module that writes it through its data source.

| Module | Owns (writes) | Reads |
| ------ | ------------- | ----- |
| `user` | `users` (including preferences) | `affiliations`, `team_memberships` |
| `affiliation` | `affiliations` | `users`, `organizations` |
| `team` | `teams`, `team_memberships` | `affiliations`, `users` |
| `organization` | `organizations` | `claims`, `org_scorecards`, `teams` |
| `domain` | `domains`, `claims`, `favourites` | `dns_scans`, `web_scans`, `tags`, `teams` |
| `domain-asset` | none (the pipeline writes `domain_assets`, `domains_to_assets`, `asset_links`) | those three, `org_claims_asset`, `asset_org_scope` |
| `software` | none | `domain_assets` (type component), `domains_to_assets`, `component_rollups` |
| `dns-scan`, `web-scan` | none (the pipeline writes the scan tables) | `dns_scans`, `web_scans`, `web_scan_results`, `mail_tls_scans`; `domain_assets` (MX hosts) and `domains_to_assets` (`mx_for`) for `DnsScan.mailTls` (2.26) |
| `finding` | `findings` (status, external refs), `finding_org_overlays` (assignee, due-date override) | `domains`, `domain_assets`, `guidance_tags`, `cve_catalog`, `finding_status_intervals`, `team_memberships` |
| `finding-comment` | `finding_comments` | `findings` |
| `risk-acceptance` | `finding_acceptances` | `affiliations`, `finding_org_overlays` |
| `validation` | `findings.validation` | `findings` |
| `tbs-review` | `tbs_reviews` | `findings`, `domains` |
| `compliance` | none | `findings`, `finding_org_overlays`, `claims`, `guidance_tags`, `domains` (grouped next steps, computed at read time) |
| `discovery` | `claims.discovery` and `org_claims_asset` (review decisions) | `claims`, `scan_runs` |
| `change-event` | `change_subscriptions` | `change_events` |
| `advisory` | none | `advisories`, `advisory_products`, `advisory_findings` |
| `guidance-tag` | none (`services/guidance` loads `guidance_tags`) | `guidance_tags` |
| `sla-policy` | `sla_policies` | `finding_org_overlays` |
| `scorecard` | none | `org_scorecards`, `team_summaries`, `chart_summaries` |
| `graph` | none | `asset_chokepoints` (written by the graph job, 5.5), `domains_to_assets`, `asset_links` |
| `integration` | `api_tokens`, `webhooks`, `integrations` | none |
| `report` | `report_schedules`, `reports` | `org_scorecards` |
| `saved-view` | `saved_views`, `dashboards` | none |
| `tags`, `tag-rule` | `tags`, `tag_rules`, `claim_tags` | `claims`, `domains`, `domain_system_tags` |
| `feature-flag`, `banner` | `feature_flags`, `banners` | none |
| `platform-health` | none | `scan_runs` |
| `source-agreement` | `source_agreements` | none |
| `untrusted-ca` | `untrusted_cas` | `domain_assets` (type certificate; affected-domain preview) |
| `additional-findings` | none (until 1.1) | `additionalFindings` (still in ArangoDB) |
| `audit-logs` | `audit_logs` (through `lib/audit`) | `audit_logs` |

Pipeline services (see [Pipeline](#pipeline-scanners-and-services)) write `domain_assets`, the asset join tables, `findings` and `finding_org_overlays` (detection, default team, enrichment, auto-resolve), `finding_status_intervals`, `change_events`, `scan_runs`, the rollup tables (including `component_rollups`), `mail_tls_scans`, `cve_catalog` and `advisories`.

### Outside the two apps

Files that both apps depend on but that live elsewhere:

| File | Holds | Work item |
| ---- | ----- | --------- |
| `services/guidance/guidance.json` | The guidance catalogue: every guidance tag (`https*`, `ssl*`, `dmarc*`, `spf*`, `dkim*`, `dns1`–`dns13`, `web1`–`web6`, `email1`–`email8`, `sys1`, `sys2`, `atr1`, `ra1`, `ra2`, `prn1`) and every threat guidance entry (`threat-cve`, `threat-advisory`, `threat-certificate-expiring`, `threat-cloud-storage-endpoint`, `threat-leaked-credential`, `threat-exposed-secret`, `threat-untrusted-certificate`, `threat-hackerone`, `threat-partner`). New tags go in new sections, for example `tags_web.json`. 2.26 adds `email3`–`email8` and a neutral TLS-RPT tag, whose ID is still to assign (Tag catalogue) | 0.12, 1.1, 2.26, 4.6 |
| `services/guidance/guidance.py` | Loads the catalogue into `guidance_tags` with `psycopg`. It must copy the 0.12 fields as well as `en` and `fr`. During the cutover it loads both databases (1.12) | 0.12, 1.12 |
| `guidance/deprecated-technologies.json` | Copy of the TBS deprecated technologies list, checked monthly | 0.15 |
| `scanners/web-processor/web_processor/tls-guidance.json` | TLS criteria, synced with CCCS by a CI job. The same job writes a copy into `dns-processor` for mail TLS scoring *(proposed)*, so web and mail use one set of ITSP.40.062 classes | 3.5, 2.26 |

The copies under `guidance/tags_*.json` are out of date and aren't used; nothing in either app reads them.

---

## Pipeline (scanners and services)

New pipeline code for the component rollup (1.9) and mail transport encryption (2.26). Database access in these services follows [Data access outside the API](#data-access-outside-the-api). Tables are in DATA_MODEL.md.

### Mail TLS check (2.26)

**Choice *(proposed)*: a module in `web-scanner`, run as its own Deployment.**

```text
scanners/web-scanner/
├── scan/
│   ├── tls_scanner/              # shared by web and mail checks; tls_scanner.py takes two optional arguments:
│   │                             #   a network configuration (SMTP STARTTLS) and the scan commands to run.
│   │                             #   Web calls keep today's defaults
│   ├── endpoint_chain_scanner/   # unchanged
│   ├── web_scanner.py            # unchanged
│   └── mail_tls_scanner/         # NEW (2.26)
│       ├── starttls_probe.py     # smtplib: read the greeting, EHLO, look for STARTTLS in the reply, QUIT
│       ├── mail_tls_scanner.py   # sslyze with tls_opportunistic_encryption=SMTP and smtp_ehlo_hostname;
│       │                         #   cipher suites per TLS version, curves and certificate info only
│       └── host_slots.py         # per-host slots in the MAIL_SCANNER_HOSTS bucket (the WEB_SCANNER_IPS pattern)
├── service.py                    # unchanged: web checks
├── mail_service.py               # NEW: consumes scans.mail_tls_requests, publishes scans.mail_tls_results
└── tests/mail_tls/               # NEW: three test MX hosts (STARTTLS offered, no STARTTLS, TLS 1.0 only)
k8s/apps/bases/scanners/mail-tls-scanner/   # NEW: Deployment from the web-scanner image, running mail_service.py
```

**Why this choice:**

- **One TLS code path.** The check reuses `tls_scanner` and sslyze 6.3.1, already pinned in `requirements.txt`. Web and mail results have the same shape, so the ITSP.40.062 scoring can't drift between them.
- **No new image.** One Dockerfile and one build, as today.
- **Its own Deployment.** Mail servers can be slow to answer, so mail checks never hold web-scanner threads. The Deployment has its own egress and source IP, scales on its own, and can be turned off alone.
- **The alternative** is a separate `scanners/mail-tls-scanner/` service. It would have to copy or package `tls_scanner`, so it is worth it only if the mail check ever needs a different sslyze version.

**How it runs:**

- **Requests.** `dns-processor` publishes one `scans.mail_tls_requests` message per MX host in each DNS result. The service skips a host it has already checked that day (key-value bucket `MAIL_TLS_CHECKED`, keyed by host, 24-hour TTL). A shared gateway is checked once a day however many domains use it.
- **Addresses.** Each IPv4 and IPv6 address of the host is checked, up to 4 per host per day *(proposed)*.
- **Connection.** EHLO, STARTTLS and the TLS handshake, then QUIT. It never sends MAIL FROM or a message. The scan commands are limited to cipher suites, curves and certificate info. The vulnerability checks the web scan runs (Heartbleed, ROBOT and others) aren't sent to mail servers *(proposed)*, which keeps the number of connections per host low.
- **Unreachable hosts.** A refused or timed-out connection is recorded as `reachable = false` and raises no tag.
- **Rate limits.** One check at a time per host through `MAIL_SCANNER_HOSTS` (`MAX_SLOTS_PER_HOST=1`, *proposed*), and sslyze's `per_server_concurrent_connections_limit=1`. A connect and greeting timeout of 60 seconds *(proposed)*.
- **Identity.** A published static source IP for the Deployment's egress, and an EHLO name (`MAIL_SCANNER_EHLO_NAME`) whose forward and reverse DNS match that IP. Open: whether SSC wants advance notice of the checks and their source IP (SSC-run mail gateways).
- **Outbound port 25.** To confirm before the build: the hosting allows outbound TCP 25 from this Deployment. Cloud providers often block or restrict it by default, and production runs on Azure (its storage classes use `azure-disk`).
- **Output.** `scans.mail_tls_results`: `{mxHost, ip, scannedAt, reachable, starttlsOffered, tlsResult}`. Each run writes a `scan_runs` row (`mail-tls-scanner`) whose `checks_covered` lists `email3`–`email5` for the hosts it reached, for auto-resolve (1.1).

### DNS scanner (2.26)

| File in `scanners/dns-scanner/dns_scanner/` | Change |
| ---- | ------ |
| `email_scanners.py` | + `MtaStsScanner`: the `_mta-sts.<domain>` TXT record (`v=STSv1`, `id`). + `TlsRptScanner`: the `_smtp._tls.<domain>` TXT record and its `rua`. + `DaneScanner`: TLSA records at `_25._tcp.<mx host>` for each MX host from `check_mx_records`, with the DNSSEC status of the zone that holds them |
| `mta_sts_policy.py` (new) | Fetches `https://mta-sts.<domain>/.well-known/mta-sts.txt`, only when the TXT record exists. It needs a valid certificate and follows no redirects (RFC 8461), with a size cap and a short timeout *(proposed)*. It parses `mode`, `max_age` and the `mx` patterns. This is an HTTPS request to a public web endpoint, which the passive rule already allows |
| `dns_scanner.py` | `DNSScanResult` gains `mta_sts`, `tls_rpt` and `dane` |

Results go out on `scans.dns_scanner_results` as today. CAA, BIMI and DNSSEC signing detection stay with 2.6.

### Processors

**`dns-processor` (2.26).** One processor raises every mail transport tag for a mail domain.

| File in `scanners/dns-processor/` | Change |
| ---- | ------ |
| `dns_processor/mail_tls_results.py` (new) | Consumes `scans.mail_tls_results`. Before 1.1, it keeps the latest result per host in the `MAIL_TLS_LATEST` key-value bucket *(proposed)*. From 1.1, it upserts the MX host's `service` asset (`mx-host:25`), inserts a `mail_tls_scans` row and updates `latestMailTls` on the asset |
| `dns_processor/mail_transport.py` (new) | Scores each domain with MX records. `email3`–`email5` come from each MX host's latest result, scored with `tls-guidance.json`. `email6` is raised when there is neither MTA-STS in enforce mode nor a matching DANE record. `email7` is raised when the policy is in testing mode, can't be fetched, or doesn't list every MX host. `email8` is raised when a TLSA record doesn't match the certificate in the latest result; it is checked only when the zone holding the TLSA records is DNSSEC-signed. TLS-RPT gets a neutral tag. It also sets `status.mailTransport` |
| `dns_processor/dns_processor.py` | For each DNS result: write the `mx_for` links (from 1.1), publish `scans.mail_tls_requests`, attach the latest result per MX host (the interim `mailTls` list before 1.1), call `mail_transport.py` and add its tags to `negativeTags` |
| `dns_processor/dns-guidance.json` | + `email3`–`email8` and the TLS-RPT neutral tag |
| `tls-guidance.json` (copy) | Written by the CI sync job (3.5) from the `web-processor` file *(proposed)* |

A DNS result carries the latest mail TLS result available when it is processed. The first DNS scan after a new MX host appears shows "not checked yet" and raises no `email3`–`email5` tag. The next day's scan catches up.

**`web-processor` (1.9).** The fingerprint library sets each component's `category` (`web-server`, `language-runtime`, `cms`…), which the rollup maps to its chart categories.

### Component rollup job (1.9)

| File in `services/summaries/` | Change |
| ---- | ------ |
| `component_rollups.py` (new) | Writes the day's `component_rollups` rows, per org and GC-wide, with the "not identified" rows. It holds the category mapping (platform, web server, content management, other) in one place. DATA_MODEL.md (component_rollups) has the query |
| `summaries.py` | Calls it in the daily run, after the org summaries, and fills `coverage.componentInventoryPct` on the scorecard from it |
| `tests/test_component_rollups.py` (new) | A site running several products (shares add up to more than 100%), a hidden version, a domain with no component, and a domain claimed by two orgs (counted once GC-wide) |

The job's schedule (`summaries-job.yaml`) doesn't change.

---

## Data access outside the API

Every component that touches ArangoDB today moves to PostgreSQL (1.12). DATA_MODEL.md (Migration from ArangoDB) lists them and sets the cutover order.

| Component | Today | Target | Layout |
| --------- | ----- | ------ | ------ |
| Python services and scanners: `dns-processor`, `dns-scanner`, `web-processor`, `domain-discovery`, `summaries`, `guidance`, `cvd-enrollment`, `detect-decay`, `update-selectors`, `uptime` | `python-arango` | `psycopg` 3, with `psycopg_pool` in long-running services | One `db.py` per service (connection, transaction helper, `DB_BACKEND` switch during cutover); SQL in that service's query module, not inline in handlers |
| `scanners/findings-processor` (Go) | `arangodb/go-driver/v2` (`internal/database/client.go`, `upsert.go`) | `pgx` v5 with `pgxpool` | `internal/database/` keeps its shape: `client.go` opens the pool, `upsert.go` becomes `INSERT … ON CONFLICT (finding_key) DO UPDATE` |
| Node services: `domain-dispatcher`, `dmarc-report`, `domain-cleanup`, `org-footprint`, `progress-report`, `super-admin` | `arangojs`, `arango-tools` | The API's query library *(proposed)* | A small `db/` folder per service, the same shape as `api/src/db/` without row-level security settings (they use the pipeline role) |
| `database-migration` | `arangojs` + `arango-tools` `ensure` over `database.json` | A SQL migration tool *(proposed: dbmate)* | See below |
| `scripts/domain-loader`, `scripts/db/*` | `arangojs` | Rewritten only if still needed | |
| `azure-defender-easm/*` | `python-arango` | Not migrated | Deleted in 0.11 |

Pipeline services connect as the `tracker_pipeline` role, which bypasses row-level security, as they work across all orgs today.

### `database-migration`

```text
database-migration/
├── Dockerfile                    # migration tool image (proposed: dbmate, a single binary with plain-SQL up/down files)
├── migrations/                   # numbered plain-SQL files, one per change: tables, indexes, partitions, policies, roles
│   ├── 0001_extensions.sql       # pg_trgm, unaccent, pg_stat_statements; french_unaccent text search config
│   ├── 0002_roles_and_rls.sql    # tracker_api, tracker_pipeline, tracker_readonly; policies (DATA_MODEL.md)
│   ├── 0003_identity.sql         # users, organizations, affiliations, teams, team_memberships, favourites…
│   └── …                         # one file per work item's schema change, in plan order
├── partitions/
│   └── maintain.sql              # creates partitions three months ahead, drops expired ones (monthly job)
├── seeds/
│   └── staging/                  # synthetic orgs and users, the bounded public-domain set (0.16); never production
├── etl/                          # one-off ArangoDB → PostgreSQL ETL and parity checks (1.12; proposed Python + psycopg COPY)
│   ├── collections/              # one module per collection: read, transform, load
│   └── parity/                   # counts, row hashes, aggregates, GraphQL comparison queries
└── README.md
```

- Plain SQL keeps the schema reviewable in pull requests and usable from all three languages. The alternatives are the query library's own migrator (JavaScript files) or Sqitch.
- Migrations run as a Kubernetes Job once per release, not as an init container in every API replica as today *(proposed)*. They follow expand, then contract (DATA_MODEL.md, Environments).
- `database.json` is deleted with ArangoDB.

---

## Platform and deployment (`k8s/`)

### Database: removed

Once the last service cuts over (1.12):

| Path | Holds today |
| ---- | ----------- |
| `k8s/infrastructure/bases/arangodb/` | `ArangoDeployment` (3.12.3, Single), NetworkPolicy, credentials, and `platform/` with the `kube-arangodb` operator (1.2.43) |
| `k8s/infrastructure/overlays/{gke,staging,production}/arangodb-*.yaml`, `overlays/minikube/arangodb-set-single-mode-patch.yaml` | Memory, storage-retention and toleration patches |
| `k8s/infrastructure/overlays/{gke,staging,production,test}/backup-cronjob.yaml` | `arangodump`, then `rclone` to Azure Blob |
| `k8s/jobs/bases/backup/`, `k8s/jobs/bases/restore-backup/` | Backup and restore jobs, with their overlays |

### Database: added

Hosting is Open (Database hosting), so both shapes are shown. Only one is built.

**Option A: CloudNativePG on Tracker's clusters**

```text
k8s/infrastructure/bases/postgres/
├── platform/kustomization.yaml   # CloudNativePG operator (pinned release) and CRDs
├── kustomization.yaml
├── cluster.yaml                  # Cluster: 3 instances across zones, one synchronous replica (proposed), extensions
├── pooler.yaml                   # Pooler: PgBouncer, transaction mode
├── scheduled-backup.yaml         # base backups; WAL archive to object storage for point-in-time recovery
├── object-store-creds/           # object storage credentials (GCS or Azure Blob)
└── network-policy.yaml           # only tracker namespaces reach the database, as today's db namespace
k8s/infrastructure/overlays/<env>/postgres-*.yaml   # instance size, storage class, retention per environment;
                                                    #   minikube: one instance
```

**Option B: managed service in a Canadian region**

```text
k8s/infrastructure/bases/postgres-managed/
├── kustomization.yaml
├── connection-secret.yaml        # host, database, roles (from the secret store; no credentials in git)
├── pgbouncer/                    # Deployment + Service, transaction mode; not needed where the provider has PgBouncer
├── auth-proxy/                   # provider connector or IAM auth sidecar config, if the provider needs one
├── network-policy.yaml           # egress to the database's private address only
└── README.md                     # instance settings kept outside k8s: region, version, HA, extension allow-list,
                                  #   backups and point-in-time recovery window, maintenance window
```

Both add a `database-migration` Job to the app bases (`k8s/apps/bases/database-migration/`), and a monthly partition-maintenance CronJob.

### Staging and production split (0.16)

Today Flux syncs both clusters from `master`, the image setters live in the shared bases (`k8s/apps/bases/*`), and image automation commits tag bumps there (the `[ci skip]` commits). A merge reaches both environments at once.

Target:

```text
k8s/clusters/auto-image-update/
├── bases/
│   ├── image-repo-policies/      # unchanged: one ImagePolicy per image (newest master build)
│   └── image-update-automation.yaml   # update.path: ./k8s/apps/overlays/staging (was ".")
k8s/apps/
├── bases/*                       # no image setters and no pinned tags: images are set by the overlays
├── overlays/staging/
│   ├── kustomization.yaml        # the full production service set, plus new services as they're built
│   ├── images.yaml               # image tags with {"$imagepolicy": …} setters: staging follows master automatically
│   ├── feature-flags-patch.yaml  # flags under test on (1.7)
│   ├── integrations-sandbox-patch.yaml # GC Notify test keys, no HackerOne writes, ITSM connectors to sandboxes
│   └── domain-dispatcher-*.yaml  # runs on the bounded staging domain set (replaces the suspend patch)
└── overlays/production/
    ├── kustomization.yaml
    └── images.yaml               # pinned image tags, no setters; changed only by a promotion pull request
.github/workflows/promote.yaml    # opens the promotion pull request with the tags currently in staging, on a schedule
                                  #   or by hand (proposed); the promotion checks run on it
```

- Promotion checks *(proposed, 0.16)*: API and frontend end-to-end smoke tests pass, migrations succeed, and there is no new error-rate alarm for one business day. Open: who approves a promotion (Staging).
- The `database-migration` image is promoted like any other, so migrations run in staging first and in production on promotion.
- During the database cutover, each service's `DB_BACKEND` setting lives in the overlays, so a flip reaches production only by promotion.

---

## Migration order

1. **0.8:**

   - Frontend: `app/` shell, `lib/`, `components/ui/` (including `SectionLayout`, `ViewModeToggle`, `SavedViews` with built-in presets, and the guidance components `NextStepsList`, `LayeredDetail`, `PlainLabel` and `TechnicalToggle`), `theme/tokens`.
   - API: `lib/authz`, `lib/nats`, `lib/audit`; `user` preferences (`colorMode`, `viewMode`, `density`, `showTechnical`). Existing modules switch imports.

2. **0.10, 0.11, 0.16:**

   - Remove `ignoreCve`/`unignoreCve` and `IgnoredCves.js`. Keep the `additional-findings` module and `AdditionalFindingsList.js`.
   - Drop `sector` and `zone`.
   - Split staging and production in `k8s/` (0.16), so every later step lands in staging first.

3. **1.12, before 1.1 starts:**

   - Choose the hosting (Gate) and add its `k8s/` files.
   - `api/src/db/`, the SQL migration tool, the first migrations, roles and row-level security; staging seeds.
   - `database-migration/etl/` and its parity checks, run in staging first.

4. **1.1–1.4 (with 1.12 continuing):**

   - API: `finding/`, `domain-asset/`, `compliance/`, `tbs-review/`, `lib/classification`, domain and claim field changes, the `gc_viewer` role and `gc:review`, all on PostgreSQL. `findings-processor` moves to `pgx`.
   - Frontend: `features/exposures`, `assets`, `compliance`, `overview`, `org-settings`; the admin false positives by detector view and the TBS review queue.
   - Once `findings` replaces the interim view: delete the `additional-findings/` module and `AdditionalFindingsList.js`, and move `cvdEnrollment` into `domain/`.
   - Existing modules and services cut over one at a time, readers before writers (DATA_MODEL.md, Cutover order).

5. **1.5–1.11:**

   - API: `scorecard/`, `feature-flag/`, `banner/`, `software/`, `tag-rule/`, the `tags/` rework, and `team/` (1.11).
   - Frontend: `features/exec`, `software`, `admin`; Org settings → Teams, the Owner column and team filter, and "My team's work" (1.11).
   - Component rollup (1.9): `component_rollups.py` in `services/summaries`, `componentRollup` in `software/`, and `ComponentRollupChart` in `components/ui/`.

6. **End of 1.12:** delete `api/src/db/legacy-arango/`, `collection-names.js`, `api/database.json`, `database-migration/database.json`, every ArangoDB driver dependency, and the ArangoDB `k8s/` files listed above.

7. **Phases 2–5:** one new API module and one feature folder (or tab) per work item, as listed above. For example `untrusted-ca/` and the Untrusted CAs admin screen (2.25), `advisory/` and `features/advisories` (3.3), `graph/` and the Graph tab (5.5), and department exec mode in `features/exec` (5.2).

   2.26 is scheduled early (ROADMAP M1). Its pipeline changes (the mail TLS module and Deployment, the DNS scanner and `dns-processor` changes), the `dns-scan` fields and the EmailDnsTab section can ship before 1.1 on the interim DNS scan storage. The MX host assets, the `mx_for` links and `mail_tls_scans` follow 1.1.
