# Tracker CTEM: proposed file architecture (frontend and API)

Proposal for organizing `frontend/src` and `api/src` to deliver **CTEM_PLAN_v2.md**. It follows the plan's constraints:

- Evolve the code rather than rewrite it.
- New code lives in feature folders.
- Every phase ships behind feature flags.
- Old URLs keep working.

Item numbers (`1.1`, `1.9`…) refer to plan v2 work items.

## Principles

1. **One folder per feature, in both apps.**

   - The frontend groups by screen area (`features/exposures`); the API groups by GraphQL domain (`finding/`).
   - A feature's queries, hooks, components and tests sit together, so a work item usually touches one frontend folder and one API module.

2. **Keep the API's module shape.** Today's modules already follow a good pattern: `data-source.js`, `loaders/`, `mutations/`, `objects/`, `queries/`, `unions/`, `inputs/`, `__tests__/`. New modules copy it exactly. Existing modules stay where they are, which avoids a repo-wide import churn.
3. **Cross-cutting code moves out of features.**

   - Authorization, NATS publishing, pagination and filter parsing become shared libraries (`api/src/lib/`).
   - The UI shell, design system and data hooks get the same treatment (`frontend/src/app/`, `components/ui/`, `lib/`).

4. **The API is the source of truth for permissions.**

   - `api/src/lib/authz/` owns every permission check.
   - `frontend/src/lib/permissions/can.js` only decides what to show.

5. **Retire by deleting.**

   - Code for retired features is removed in the work item that retires it, not left in `unused/`: EASM and `additional-findings` (0.11), org `sector`/`zone` (0.10), the summary tiers (1.8).
   - The current `frontend/src/unused/` folder is deleted in 0.8.

---

## Frontend (`frontend/src`)

### Target tree

```text
frontend/src/
├── index.js                      # unchanged entry; renders <App/>
├── client.js → lib/apollo/client.js
├── app/                          # bootstrapping only: no feature code
│   ├── App.js                    # providers + <AppRoutes/> (today 457 lines → ~60)
│   ├── routes.js                 # route config: path, lazy page, requires: ['org:read'|'org:admin'|'gc:read'|'super_admin'], flag
│   ├── AppRoutes.js              # renders routes.js through <RequirePermission/> and <RequireFlag/>
│   ├── redirects.js              # every v1 URL → its new home (B6)
│   ├── layouts/
│   │   ├── PublicLayout.js       # landing, sign-in, guidance, terms: current Canada.ca look
│   │   └── ConsoleLayout.js      # AppShell + <Outlet/>
│   ├── shell/
│   │   ├── AppShell.js
│   │   ├── TopBar.js             # FIP signature, Tracker logo, phase banner (from TopBanner.js)
│   │   ├── SideNav.js            # OPERATOR / EXEC / ADMIN groups, gated by can()
│   │   ├── WorkspaceSwitch.js    # Operator · Exec · Admin for users with more than one
│   │   ├── ScopeSwitcher.js      # user's orgs, "All my orgs", "Government of Canada"
│   │   ├── CommandPalette.js     # ⌘K / Ctrl+K
│   │   ├── UserMenu.js           # profile, colour mode, EN/FR, sign out
│   │   ├── Footer.js
│   │   └── BannerStack.js        # renders activeBanners (1.7); replaces hardcoded banners in App.js
│   └── providers/
│       ├── ApolloProvider.js
│       ├── ThemeProvider.js      # colour mode from users.preferences
│       ├── I18nProvider.js
│       ├── PermissionsProvider.js# one current-user query: roles per org, gc:read, riskAuthority
│       └── FlagsProvider.js      # flags query (1.7)
│
├── lib/                          # framework-free helpers and hooks (merges utilities/ and helpers/)
│   ├── apollo/                   # client.js, links (auth, refresh, retry), cache type policies
│   ├── permissions/              # can.js, usePermissions.js, RequirePermission.js
│   ├── flags/                    # useFlag.js, RequireFlag.js (replaces ABTestWrapper)
│   ├── hooks/                    # useSearchParam, useApolloToast, useDebounce, useKeyboardNav (j/k/x/e)
│   ├── format/                   # numbers, percentages, dates, durations (MTTR), versions
│   ├── csv/                      # json2csv wrapper used by exports
│   └── lazyWithRetry.js
│
├── graphql/
│   ├── fragments/                # DomainStatusFields, DomainListFields, FindingFields, DomainAssetFields,
│   │                             # ComponentFields, TagFields, SummaryFields, RoadmapFields, PageInfoFields
│   └── legacy/                   # queries.js, mutations.js, subscriptions.js: shrink as features move out
│
├── components/
│   ├── ui/                       # design system (B3), one folder per component: Component.js, index.js, __tests__/
│   │   ├── DataTable/            # @tanstack/react-table v8, sorting, column visibility, selection, relay pagination
│   │   ├── FilterBar/            # chip filters, URL-synced; tag facets grouped by category (1.10)
│   │   ├── SavedViews/
│   │   ├── DetailDrawer/
│   │   ├── PageHeader/  Breadcrumbs/  Tabs/
│   │   ├── KpiTile/  TrendChart/  RankingBar/  Heatmap/  Sparkline/
│   │   ├── RoadmapStepper/       # web steps and DMARC phases (1.8); generalizes DmarcPhaseStepper
│   │   ├── StepMixBar/           # stacked step distribution for orgs and departments (1.8)
│   │   ├── SeverityBadge/  StatusPill/  RiskScore/
│   │   ├── CategoryBadge/        # GC compliance vs threat exposure (1.1)
│   │   ├── ReachabilityBadge/    # public / internal / unknown (1.2)
│   │   ├── TagChip/  TagPicker/  # system vs operator origin (1.10)
│   │   └── EmptyState/  ErrorState/  SkeletonTable/
│   └── legacy/                   # today's components/ (TrackerTable, ListOf, cards…) until replaced
│
├── features/                     # one folder per screen area; same internal shape everywhere (see below)
│   ├── overview/                 # Operator Overview
│   ├── exposures/                # findings queue, drawer, bulk actions, acceptance modal (1.1, 3.2, 4.2, 4.3)
│   ├── compliance/               # full web/email compliance, roadmaps, next steps, control breakdown (1.8, 3.4)
│   ├── assets/                   # domain inventory, candidates, derived assets, asset detail tabs (1.2, 2.x)
│   ├── software/                 # component inventory and patch lists (1.9)
│   ├── dmarc/                    # DmarcByDomainPage, DmarcReportPage split into hook + view
│   ├── changes/                  # what-changed feed, subscriptions (2.5)
│   ├── validation/               # rescan live status (revived ScanDomain.js), validation evidence (0.5, 4.1)
│   ├── reports/                  # org packs, RCP evidence, schedules (5.3, 5.4)
│   ├── org-settings/             # users + risk authority, tags, SLA, CVD, integrations, scan policy, audit (1.4, 4.x)
│   ├── exec/                     # GC overview, departments, department detail, policy, advisories, reports (1.6, 5.x)
│   ├── admin/                    # platform health, orgs, users, sources, tags & rules, flags & banners, FP review, audit
│   ├── profile/                  # from user/: profile, notification preferences, colour mode
│   ├── auth/                     # from auth/: sign in, TFA, reset, create account
│   ├── onboarding/               # from userOnboarding/
│   └── public/                   # landing, guidance pages, terms, contact (from landing/, termsConditions/, app/*Page.js)
│
├── theme/
│   ├── index.js                  # extendTheme({ config, semanticTokens, components })
│   ├── tokens/                   # colors.js (raw palette from canada.js), semantic.js (bg.*, fg.*, severity.*, status.*, chart.*)
│   ├── typography.js
│   └── components/               # existing Chakra overrides + density variants
│
├── locales/                      # unchanged (Lingui)
├── images/                       # unchanged
├── fixtures/                     # API mocks + role fixtures for can() tests
└── test/                         # renderWithProviders, axe helpers, mock Apollo builders (from setupTests.js)
```

### Inside a feature folder

Every `features/<name>/` has the same shape. TypeScript (`.tsx`) is allowed for new files (B5).

```text
features/exposures/
├── index.js              # route entries exported to app/routes.js (lazy pages)
├── graphql.js            # this feature's queries and mutations, built from graphql/fragments
├── hooks/                # useFindings(filters), useFinding(id), useFindingMutations(), useBulkSelection()
├── pages/                # ExposuresPage.js: composition only, no data fetching beyond hooks
├── components/           # ExposureTable, ExposureDrawer, RiskBreakdown, BulkActionBar, AcceptanceModal
└── __tests__/            # Testing Library + jest-axe (light and dark), keyed to fixtures/
```

Rules:

- A feature imports from `components/ui`, `lib/` and `graphql/fragments`. It never imports from another feature; shared pieces move up to `components/ui`.
- Pages don't call `useQuery` directly; hooks do, and hooks always use `useApolloToast` (replacing ~160 inline toast copies).
- Every route declares `requires` and `flag` in `app/routes.js`; no inline `isSuperAdmin` checks.

### Feature contents and v2 mapping

| Feature | Pages | Key components | Hooks | Work items |
| ------- | ----- | -------------- | ----- | ---------- |
| `overview` | OverviewPage | MyQueue, RoadmapSummary, RecentChanges, WatchedDomains, ScanHealthTile | useOrgOverview | 1.4, 1.8, 2.5, 4.2 |
| `exposures` | ExposuresPage | ExposureTable (category facet), ExposureDrawer, RiskBreakdown, BulkActionBar, AcceptanceModal, ValidationModal | useFindings, useFinding, useFindingMutations | 1.1, 3.1, 3.2, 4.1–4.4 |
| `compliance` | CompliancePage | ComplianceHeadline (web + email), WebRoadmap, EmailRoadmap, NextStepsTable, ControlBreakdown, GuidanceTagDetails | useComplianceSummary, useNextSteps, useHistoricalSummaries | 1.8, 3.4 |
| `assets` | AssetsPage (tabs: Domains, Candidates, IPs, Certificates, Services, Cloud, Lookalikes, Repositories), AssetDetailPage | DomainTable, CandidateReview, DerivedAssetTable, asset tabs (below) | useDomains, useDomain, useDomainAssets, useCandidates | 1.2, 1.4, 2.1–2.4, 2.7, 2.10, 2.12 |
| `software` | ComponentsPage | ComponentInventory, PatchListSearch, PatchListTable | useComponents, usePatchList | 1.9, 3.3 |
| `dmarc` | DmarcSummaryPage, DmarcReportPage | DmarcSummaryTable, DmarcReportView | useDmarcSummaries, useDmarcReport | 1.4 |
| `changes` | ChangesPage | ChangeFeed, ChangeFilters, SubscribeButton | useChanges | 2.5 |
| `validation` | ValidationPage | RescanQueue (live status), ValidationRequests, ValidationResults | useScanStatus, useValidations | 0.5, 4.1 |
| `reports` | ReportsPage | ReportCards, ReportSchedules, ReportHistory | useReports | 5.3, 5.4 |
| `org-settings` | OrgSettingsPage (tabs) | UsersTab (risk authority), TagsTab, SlaPolicyTab, CvdTab, IntegrationsTab, ScanPolicyTab, AuditTab | useOrgSettings, useSlaPolicy, useIntegrations | 1.4, 1.10, 2.1, 2.13, 4.2–4.5 |
| `exec` | GcOverviewPage, DepartmentsPage, DepartmentDetailPage, PolicyPage, AdvisoriesPage, ExecReportsPage | ScorecardTable, ComplianceHeatmap, StepMixBar, GcPatchSearch, AdvisoryImpact | useGcSummary, useGcScorecards, useAdvisories | 1.5, 1.6, 3.3, 5.1–5.3 |
| `admin` | PlatformHealthPage, OrganizationsPage, UsersPage, DataSourcesPage, TagsRulesPage, FlagsBannersPage, FalsePositivesPage, AuditLogPage | ScannerTable, SourceAgreementTable, TagRuleEditor, TagMergeTool, BannerEditor | usePlatformHealth, useTagRules, useFlagsAdmin | 0.9, 1.1, 1.3, 1.7, 1.10, 2.11 |

Asset detail tabs (`features/assets/components/tabs/`):

| Tab | Source today | Work item |
| --- | ------------ | --------- |
| OverviewTab | new | 1.4 |
| RoadmapTab | new | 1.8 |
| ExposuresTab | `guidance/AdditionalFindingsList.js`, `FindingCard.js` (reworked on `findings`) | 1.1 |
| WebTlsTab | `guidance/WebTLSResults.js`, `WebConnectionResults.js`, `WebPqcResults.js`, `SecurityTxt.js` | 1.4 |
| EmailDnsTab | `guidance/EmailGuidance.js` | 1.4, 2.6 |
| ComponentsTab | new | 1.9 |
| CertificatesTab | new | 2.4 |
| NetworkTab | new | 2.3, 2.8 |
| RegistrationTab | new | 0.4 |
| DmarcTab | `dmarc/DmarcReportPage.js` (view part) | 1.4 |
| HistoryTab | new | 2.5 |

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
| `guidance/IgnoredCves.js`, `AdditionalFindingsList.js` | deleted | 0.11 |
| `landing/`, `termsConditions/`, `app/ContactUsPage.js`, `app/ReadGuidancePage.js` | `features/public/` | |
| `organizationDetails/` | `features/exec/` (DepartmentDetail) and `features/overview/` | |
| `organizations/` | `features/exec/` and the scope switcher | |
| `summaries/TieredSummaries.js`, `TierOneSummaries.js`, `TierTwoSummaries.js`, `TierThreeSummaries.js` | deleted | Replaced by roadmaps (1.8) |
| `summaries/HistoricalSummariesGraph.js`, `Doughnut.js`, `RadialBarChart.js` | `components/ui/TrendChart` | Responsive, themeable, table alternative |
| `user/` | `features/profile/` | `MyTrackerPage.js` → Overview "Watched domains" |
| `userOnboarding/` | `features/onboarding/` | |
| `utilities/`, `helpers/` | `lib/` | |
| `unused/` | deleted | |
| `graphql/queries.js` (1,427 lines) | split into each `features/*/graphql.js` | Remainder in `graphql/legacy/` until empty |

---

## API (`api/src`)

### Target tree

Existing module folders stay at the top level. New modules are added beside them with the same internal shape. Cross-cutting code moves into `lib/`.

```text
api/src/
├── server.js  create-context.js  initialize-loaders.js  query.js  mutation.js  node.js   # unchanged roles
├── collection-names.js           # + every new collection (transactions need them)
├── lib/                          # NEW: shared, no GraphQL types of its own
│   ├── authz/                    # was access-control.js + auth/ guards
│   │   ├── access-control.js     # AccessControl grants, + gc_viewer, + org:sensitive (2.9)
│   │   ├── permissions.js        # can(user, action, resource): org:read, org:admin, org:sensitive, gc:read, super_admin
│   │   ├── risk-authority.js     # riskAuthority checks for approveAcceptance (4.3)
│   │   └── guards/               # userRequired, verifiedRequired, tfaRequired, superAdminRequired…
│   ├── nats/                     # publish.js + subjects.js (one list of subject names)
│   ├── pagination/               # relay connection builders now duplicated in every loader
│   ├── filters/                  # shared FilterInput → AQL builder; query language parser (5.4)
│   ├── scope-policy/             # one shared scope policy: scanned? scored? counted? by scope, owner type, reachability (1.2)
│   └── audit/                    # logActivity helper used by every mutation
├── auth/                         # authentication only: tokens, TFA, refresh (guards move to lib/authz)
├── enums/  scalars/  validators/  locale/  notify/      # unchanged
│
│   # ── existing modules (kept, extended) ─────────────────────────────
├── user/                         # + preferences (0.8), notification subscriptions (4.2)
├── affiliation/                  # + riskAuthority (4.3); gc_viewer grant (1.3)
├── organization/                 # − sector, zone (0.10); + scorecard fields
├── domain/                       # + reachability (1.2), webPhase/nextSteps (1.8), systemTags (1.10), registration (0.4),
│                                 #   criticality/owner/scoping on claims (1.2); cvdEnrollment moved in from additional-findings
├── dns-scan/  web-scan/          # + history(limit), scanDiff(from, to) (2.5); DNS extras (2.6)
├── guidance-tag/                 # + requirementLevel, source clause (2.6), CTEM guidance entries (4.6)
├── summaries/                    # chart + org summaries; full web/email compliance; roadmap mix (1.8)
├── dmarc-summaries/  audit-logs/  tags/  verified-domains/  verified-organizations/
│
│   # ── new modules ────────────────────────────────────────────────────
├── domain-asset/                 # DomainAsset interface + IpAsset, CertificateAsset, ServiceAsset, ComponentAsset,
│                                 #   CloudEndpointAsset, LookalikeDomainAsset, RepositoryAsset (1.1, 2.x)
├── software/                     # components(filter), patchList(...) (1.9)
├── finding/                      # Finding type (category), findings(filters), updateFindingStatus, assign, due dates (1.1, 4.2)
├── finding-comment/              # addFindingComment (4.2)
├── risk-acceptance/              # requestAcceptance, approveAcceptance (4.3)
├── validation/                   # recordValidation, requestValidation (4.1)
├── compliance/                   # Domain.nextSteps, roadmap step definitions, policy verdict per requirement (1.8, 3.4)
├── discovery/                    # candidates, reviewCandidates, requestDiscovery(orgId) (2.1, 2.2)
├── change-event/                 # changes(filters), subscribeToChanges (2.5)
├── advisory/                     # advisories(active), Advisory.affectedDomains (3.3)
├── cve-catalog/                  # enrichment read model (3.1)
├── sla-policy/                   # updateSlaPolicy, SLA fields (4.2)
├── scorecard/                    # gcSummary, gcScorecards, peer percentiles (1.5, 5.1, 5.2)
├── integration/                  # apiTokens, webhooks, ITSM connectors; token auth path (4.4)
├── report/                       # generateReport, reportSchedules (5.3, 5.4)
├── saved-view/                   # savedViews, dashboards (5.4)
├── tag-rule/                     # tagRules CRUD, mergeTags (1.10)
├── feature-flag/  banner/        # flags, activeBanners + admin mutations (1.7)
├── platform-health/              # scanRuns, per-org scan health (0.9)
├── source-agreement/             # partner agreements and classification (2.11)
├── scan-policy/                  # active-check opt-in, port list (2.13)
└── identity-provider/            # OIDC/SAML config (4.7)

    # ── removed ────────────────────────────────────────────────────────
    additional-findings/          # deleted in 0.11; cvdEnrollment fields move to domain/
```

### Inside a module

Copy the existing shape exactly. Example for the keystone module:

```text
finding/
├── index.js                      # export * from each folder + data source
├── data-source.js                # FindingDataSource: loaders + write methods (transactions, audit, NATS events)
├── loaders/
│   ├── load-finding-by-key.js
│   ├── load-finding-connections-by-org-id.js
│   ├── load-finding-connections-by-domain-id.js
│   └── load-finding-counts-by-detector.js      # super-admin false-positive review
├── inputs/
│   ├── finding-filter.js          # category, severity, status, source, type, kev, epssAbove, tags, reachability…
│   └── finding-order.js           # riskScore (default), dueDate, firstSeen…
├── objects/
│   ├── finding.js                 # implements Node; category, guidanceTag, control, roadmapStep, evidence…
│   ├── finding-connection.js
│   ├── evidence.js  enrichment.js  external-refs.js
│   └── finding-error.js
├── queries/                       # findings (root, super admin)
├── mutations/                     # update-finding-status, assign-findings, set-due-date
├── unions/                        # update-finding-status-union…
└── __tests__/                     # resolver, permission (gc:read read-only, org:sensitive) and lifecycle tests
```

Rules:

- Resolvers call data sources; data sources call loaders and `lib/`. No AQL in resolvers.
- Every mutation calls `lib/audit` and checks `lib/authz/permissions.js` before writing.
- Every list query takes the module's `*Filter` input, built by `lib/filters`, so tag (1.10), reachability (1.2) and category (1.1) filters work the same everywhere.
- Every mutation that changes a finding publishes `findings.events.*` through `lib/nats`. Subject names come from `lib/nats/subjects.js` only.

### Schema wiring

| File | Change |
| ---- | ------ |
| `query.js` | Spread each new module's `queries` |
| `mutation.js` | Spread each new module's `mutations`; remove `additional-findings` (0.11) |
| `create-context.js` | Instantiate each new data source; drop `AdditionalFindingsDataSource` |
| `initialize-loaders.js` | Register the new loaders (today 134 lines; consider letting each module register its own) |
| `collection-names.js` | Add every new collection (see DATA_MODEL.md) so transactions can write them |
| `enums/` | + `finding-category`, `finding-status`, `reachability`, `web-phase`, `confirmation`, `scope`, `owner-type`, `tag-category`, `tag-source`, `domain-asset-type`, `asset-relation`; − `tag-ownership`, `asset-state` (after migration), sector/zone order fields |

### Module ↔ collection ownership

Each collection has exactly one owning module that writes it through its data source.

| Module | Owns (writes) | Reads |
| ------ | ------------- | ----- |
| `user` | `users` | `affiliations` |
| `affiliation` | `affiliations` | `users`, `organizations` |
| `organization` | `organizations` | `claims`, `orgScorecards` |
| `domain` | `domains`, `claims`, `favourites` | `dns`, `web`, `tags` |
| `domain-asset` | — (pipeline writes `domainAssets`, `domainsToAssets`, `assetLinks`) | those three |
| `software` | — | `domainAssets(type=component)`, `domainsToAssets` |
| `finding` | `findings` (status, assignee, due date) | `domains`, `domainAssets`, `cveCatalog` |
| `finding-comment` | `findingComments` | `findings` |
| `risk-acceptance` | `findings.acceptance` | `affiliations` |
| `validation` | `findings.validation` | `findings` |
| `discovery` | `claims.discovery` (review decisions) | `claims`, `scanRuns` |
| `change-event` | `changeSubscriptions` | `changeEvents` |
| `advisory` | — | `advisories`, `advisoryFindings` |
| `sla-policy` | `slaPolicies` | `findings` |
| `scorecard` | — | `orgScorecards`, `chartSummaries` |
| `integration` | `apiTokens`, `webhooks`, `integrations` | — |
| `report` | `reportSchedules`, `reports` | `orgScorecards` |
| `saved-view` | `savedViews`, `dashboards` | — |
| `tags`, `tag-rule` | `tags`, `tagRules` | `claims`, `domains` |
| `feature-flag`, `banner` | `featureFlags`, `banners` | — |
| `platform-health` | — | `scanRuns` |
| `source-agreement` | `sourceAgreements` | — |
| `scan-policy` | `scanPolicies` | — |
| `audit-logs` | `auditLogs` (through `lib/audit`) | `auditLogs` |

Pipeline services (not covered here) write `domainAssets`, the asset edges, `findings` (detection, enrichment, auto-resolve), `changeEvents`, `scanRuns`, `orgScorecards`, `cveCatalog` and `advisories`.

### Migration order

1. **0.8:**

   - Frontend: `app/` shell, `lib/`, `components/ui/`, `theme/tokens`.
   - API: `lib/authz`, `lib/nats`, `lib/audit`. Existing modules switch imports.

2. **0.10, 0.11:**

   - Delete the `additional-findings/` module and its frontend views.
   - Move `cvdEnrollment` into `domain/`.
   - Drop `sector` and `zone`.

3. **1.1–1.4:**

   - API: `finding/`, `domain-asset/`, `compliance/`, domain and claim field changes.
   - Frontend: `features/exposures`, `assets`, `compliance`, `overview`, `org-settings`.

4. **1.5–1.10:**

   - API: `scorecard/`, `feature-flag/`, `banner/`, `software/`, `tag-rule/`, and the `tags/` rework.
   - Frontend: `features/exec`, `software`, `admin`.

5. **Phases 2–5:** one new API module and one feature folder (or tab) per work item, as listed above.
