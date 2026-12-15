# Tracker CTEM: proposed file architecture (frontend and API)

Updated 15 December 2026.

Proposal for organizing `frontend/src` and `api/src` to deliver **CTEM_PLAN_v2.md** (v2, updated 15 December 2026). It follows the plan's constraints:

- Evolve the code rather than rewrite it.
- New code lives in feature folders.
- Every phase ships behind feature flags.
- Old URLs keep working.
- Tracker runs no active checks. Work items 2.13, 2.14 and 2.19 were dropped on 15 December 2026, so no folder, module or screen here serves them.

Item numbers (`1.1`, `1.9`…) refer to plan work items. Collections are described in DATA_MODEL.md; API names follow `tracker-ctem-schema.graphql`.

## Principles

1. **One folder per feature, in both apps.**

   - The frontend groups by screen area (`features/exposures`); the API groups by GraphQL domain (`finding/`).
   - A feature's queries, hooks, components and tests sit together, so a work item usually touches one frontend folder and one API module.

2. **Keep the API's module shape.** Today's modules already follow a good pattern: `data-source.js`, `loaders/`, `mutations/`, `objects/`, `queries/`, `unions/`, `inputs/`, `__tests__/`. New modules copy it exactly. Existing modules stay where they are, which avoids a repo-wide import churn.
3. **Cross-cutting code moves out of features.**

   - Authorization, the restricted-type rule, NATS publishing, pagination and filter parsing become shared libraries (`api/src/lib/`).
   - The UI shell, design system and data hooks get the same treatment (`frontend/src/app/`, `components/ui/`, `lib/`).

4. **The API is the source of truth for permissions.**

   - `api/src/lib/authz/` owns every permission check.
   - `frontend/src/lib/permissions/can.js` only decides what to show.

5. **Retire by deleting.**

   - Code for retired features is removed in the work item that retires it, not left in `unused/`: EASM and `ignoreCve`/`unignoreCve` (0.11), org `sector`/`zone` (0.10), the summary tiers (1.8).
   - The `additional-findings` module and `AdditionalFindingsList.js` stay as the interim findings view (#7815) until `findings` replaces them in 1.1. They are deleted then.
   - The current `frontend/src/unused/` folder is deleted in 0.8.

6. **Guidance content is referenced, never copied.** Findings hold a `guidanceTag` ID. The API resolves `Finding.guidance` from the catalogue at read time, and the frontend renders it. No feature keeps its own copy of tag text.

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
│   │   ├── TopBar.js             # FIP signature, Tracker logo, phase banner (from TopBanner.js)
│   │   ├── SideNav.js            # OPERATOR / EXEC / ADMIN groups, gated by can()
│   │   ├── WorkspaceSwitch.js    # Operator · Exec · Admin for users with more than one
│   │   ├── ScopeSwitcher.js      # user's orgs, "All my orgs", "Government of Canada"
│   │   ├── CommandPalette.js     # ⌘K / Ctrl+K
│   │   ├── UserMenu.js           # profile, colour mode, view mode, EN/FR, sign out
│   │   ├── Footer.js
│   │   └── BannerStack.js        # renders activeBanners (1.7); replaces hardcoded banners in App.js
│   └── providers/
│       ├── ApolloProvider.js
│       ├── ThemeProvider.js      # colour mode from users.preferences
│       ├── I18nProvider.js
│       ├── PermissionsProvider.js# one current-user query: roles per org, riskAuthority, execAccess, gc:read, gc:review
│       ├── PreferencesProvider.js# viewMode (tabbed | scroll) from users.preferences; ?view= overrides it (0.8)
│       └── FlagsProvider.js      # flags query (1.7)
│
├── lib/                          # framework-free helpers and hooks (merges utilities/ and helpers/)
│   ├── apollo/                   # client.js, links (auth, refresh, retry), cache type policies
│   ├── permissions/              # can.js, usePermissions.js, RequirePermission.js
│   ├── flags/                    # useFlag.js, RequireFlag.js (replaces ABTestWrapper)
│   ├── hooks/                    # useSearchParam, useApolloToast, useDebounce, useKeyboardNav (j/k, x, a, e, /)
│   ├── format/                   # numbers, percentages, dates, durations (MTTR), versions
│   ├── csv/                      # json2csv wrapper used by exports
│   └── lazyWithRetry.js
│
├── graphql/
│   ├── fragments/                # DomainStatusFields, DomainListFields, FindingFields, GuidanceFields, DomainAssetFields,
│   │                             # ComponentFields, TagFields, SummaryFields, RoadmapFields, TbsReviewFields, PageInfoFields
│   └── legacy/                   # queries.js, mutations.js, subscriptions.js: shrink as features move out
│
├── components/
│   ├── ui/                       # design system (B3), one folder per component: Component.js, index.js, __tests__/
│   │   ├── DataTable/            # @tanstack/react-table v8, sorting, column visibility, selection, relay pagination
│   │   ├── FilterBar/            # chip filters, URL-synced; tag facets grouped by category (1.10)
│   │   ├── SavedViews/           # built-in presets (0.8); user-saved and shared views (5.4)
│   │   ├── SectionLayout/        # tabs or scroll, section index, lazy sections (0.8)
│   │   ├── ViewModeToggle/       # in the page header and in Profile (0.8)
│   │   ├── DetailDrawer/
│   │   ├── PageHeader/  Breadcrumbs/
│   │   ├── KpiTile/  TrendChart/  RankingBar/  Heatmap/  Sparkline/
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
│   ├── overview/                 # Operator Overview
│   ├── exposures/                # findings queue, drawer, bulk actions, acceptance modal (1.1, 3.2, 4.2, 4.3)
│   ├── compliance/               # full web/email compliance, roadmaps, next steps, control breakdown (1.8, 3.4)
│   ├── assets/                   # domain inventory, candidates, derived assets, IP detail, asset detail tabs (1.2, 2.x)
│   ├── software/                 # Components screen: component inventory and patch lists (1.9)
│   ├── advisories/               # operator Advisories: the org's view of each CCCS advisory (3.3)
│   ├── dmarc/                    # DmarcByDomainPage, DmarcReportPage split into hook + view
│   ├── changes/                  # what-changed feed, subscriptions (2.5)
│   ├── validation/               # rescan live status (revived ScanDomain.js), validation evidence (0.5, 4.1)
│   ├── reports/                  # org packs, RCP evidence, schedules (5.3, 5.4)
│   ├── org-settings/             # users + risk authority, tags, primary email domain, SLA, CVD, integrations, audit (1.4, 2.21, 4.x)
│   ├── exec/                     # GC overview, departments, department detail, policy, threat & advisory impact,
│   │                             #   reports, department exec mode (1.6, 3.3, 5.x)
│   ├── admin/                    # platform health, FP review, TBS review queue, flags & banners, tags & rules,
│   │                             #   source agreements, untrusted CAs, orgs, users, audit (C3)
│   ├── profile/                  # from user/: profile, notification preferences, colour mode, view mode
│   ├── auth/                     # from auth/: sign in, TFA, reset, create account
│   ├── onboarding/               # from userOnboarding/
│   └── public/                   # landing, guidance pages (+ CTEM topics, 4.6), terms, contact (from landing/, termsConditions/, app/*Page.js)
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

`gc:review` in `routes.js` is the 1.3 permission for TBS compliance reviewers. Plan B4 lists the other four.

### Inside a feature folder

Every `features/<name>/` has the same shape. TypeScript (`.tsx`) is allowed for new files (B5).

```text
features/exposures/
├── index.js              # route entries exported to app/routes.js (lazy pages)
├── graphql.js            # this feature's queries and mutations, built from graphql/fragments
├── presets.js            # built-in saved views for this screen (0.8), for example "Critical + KEV"
├── sections.js           # sections list {id, title, component} for SectionLayout (0.8)
├── hooks/                # useFindings(filters), useFinding(id), useFindingMutations(), useBulkSelection()
├── pages/                # ExposuresPage.js: composition only, no data fetching beyond hooks
├── components/           # ExposureTable, ExposureDrawer, GuidancePanel, RiskBreakdown, BulkActionBar, AcceptanceModal
└── __tests__/            # Testing Library + jest-axe (light and dark, tabbed and scroller), keyed to fixtures/
```

Rules:

- A feature imports from `components/ui`, `lib/` and `graphql/fragments`. It never imports from another feature; shared pieces move up to `components/ui`.
- Pages don't call `useQuery` directly; hooks do, and hooks always use `useApolloToast` (replacing ~160 inline toast copies).
- Every route declares `requires` and `flag` in `app/routes.js`; no inline `isSuperAdmin` checks.
- Every page with tabs is built on `SectionLayout` (0.8).

### Feature contents and v2 mapping

| Feature | Pages | Key components | Hooks | Work items |
| ------- | ----- | -------------- | ----- | ---------- |
| `overview` | OverviewPage | MyQueue, NewSinceLastVisit, SlaBreaches, RoadmapSummary, RecentChanges, WatchedDomains, ScanHealthTile | useOrgOverview | 0.9, 1.1, 1.4, 1.8, 2.5, 4.2, 5.1 |
| `exposures` | ExposuresPage | ExposureTable (category facet), ExposureDrawer, GuidancePanel (from `Finding.guidance`), LifecycleTimeline, RiskBreakdown, BulkActionBar, AcceptanceModal, ValidationModal, TicketLinks, ReferToCccsAction, HackerOnePanel, PurgeOverdueBadge | useFindings, useFinding, useFindingMutations | 1.1, 2.7, 2.9, 2.16, 3.1, 3.2, 4.1–4.6 |
| `compliance` | CompliancePage | ComplianceHeadline (web + email), WebRoadmap, EmailRoadmap, NextStepsTable, ControlBreakdown, RecommendedPractices, GuidanceTagDetails | useComplianceSummary, useNextSteps, useHistoricalSummaries | 0.12–0.15, 1.8, 2.6, 2.18, 3.4, 3.5 |
| `assets` | AssetsPage (tabs: Domains, Candidates, IPs, Certificates, Services, Components, Cloud, Lookalikes, Repositories), AssetDetailPage, IpDetailPage | DomainTable, CandidateReview (domains and domainless IPs), DerivedAssetTable, CertificateInventory (expiry calendar, issuer mix), UntrustedCaPanel, asset tabs (below) | useDomains, useDomain, useDomainAssets, useIpAsset, useCandidates | 1.2, 1.4, 2.1–2.4, 2.7, 2.8, 2.10, 2.12, 2.25 |
| `software` | ComponentsPage (top-level screen; also the Assets → Components sub-view) | ComponentInventory, PatchListSearch, PatchListTable | useComponents, usePatchList | 1.9, 2.8, 3.3 |
| `advisories` | AdvisoriesPage, AdvisoryDetailPage | AdvisoryList, AdvisoryAffectedDomains, AdvisoryBanner (links to the patch list) | useOrgAdvisories | 3.3 |
| `dmarc` | DmarcSummaryPage, DmarcReportPage | DmarcSummaryTable, DmarcReportView | useDmarcSummaries, useDmarcReport | 1.4 |
| `changes` | ChangesPage | ChangeFeed, ChangeFilters, SubscribeButton | useChanges | 2.5 |
| `validation` | ValidationPage | RescanQueue (live status), ValidationRequests, ValidationResults | useScanStatus, useValidations | 0.5, 4.1 |
| `reports` | ReportsPage | ReportCards, ReportSchedules, ReportHistory | useReports | 1.4, 5.3, 5.4 |
| `org-settings` | OrgSettingsPage (tabs) | UsersTab (risk authority), TagsTab, EmailDomainTab (primary email domain), SlaPolicyTab, CvdTab (HackerOne sync health), IntegrationsTab, AuditTab | useOrgSettings, useSlaPolicy, useIntegrations | 1.4, 1.10, 2.21, 4.2–4.5 |
| `exec` | GcOverviewPage, DepartmentsPage, DepartmentDetailPage, PolicyPage, ThreatAdvisoryImpactPage, ExecReportsPage; DepartmentExecRoutes (`/o/:org/exec`) | ScorecardTable, ComplianceHeatmap (exposure added in 5.2), StepMixBar, FindingCountColumns, PeerIndicator, GcPatchSearch, AdvisoryImpact | useGcSummary, useGcScorecards, useOrgScorecard, useAdvisories | 1.5, 1.6, 1.9, 3.3, 5.1–5.3 |
| `admin` | PlatformHealthPage, FalsePositivesPage, TbsReviewQueuePage, FlagsBannersPage, TagsRulesPage, SourceAgreementsPage, UntrustedCasPage, OrganizationsPage, UsersPage, AuditLogPage | ScannerTable, TbsReviewTable, SourceAgreementTable, UntrustedCaEditor (rules, version history, affected-domain preview), TagRuleEditor, TagMergeTool, BannerEditor | usePlatformHealth, useTbsReviews, useUntrustedCas, useTagRules, useFlagsAdmin | 0.9, 1.1, 1.3, 1.7, 1.10, 2.11, 2.25, 4.3 |

Notes:

- **Department exec mode** (`/o/:org/exec`, 5.2) reuses the `exec` pages scoped to one org, for affiliations with `execAccess`. It adds the org's percentile against peers.
- **TBS review queue** (C3) is in `admin` but gated by `can('gc:review')`, not `super_admin`, because TBS reviewers hold `gc_viewer` with `gc:review` (B2).
- **Per-department counts** on exec screens come from the 5.1 rollup, never from browser aggregation.
- **Restricted finding types** (Classification) show through `RestrictedValue` with redacted values, and only to `org:sensitive`, `gc_viewer` and super admins. The API enforces this; the UI only reflects it.

Asset detail tabs (`features/assets/components/tabs/`):

| Tab | Source today | Work item |
| --- | ------------ | --------- |
| OverviewTab | new | 1.4 |
| RoadmapTab | new | 1.8 |
| ExposuresTab | `guidance/AdditionalFindingsList.js`, `FindingCard.js` (interim, #7815), reworked on `findings` | 1.1 |
| WebTlsTab | `guidance/WebTLSResults.js`, `WebConnectionResults.js`, `WebPqcResults.js`, `SecurityTxt.js` | 0.12–0.14, 1.4 |
| EmailDnsTab | `guidance/EmailGuidance.js` | 1.4, 2.6, 2.17, 2.18, 2.21 |
| ComponentsTab | new | 1.9 |
| CertificatesTab | new | 2.4, 2.25 |
| NetworkTab | new | 2.3, 2.8 |
| RegistrationTab | new | 0.4 |
| DmarcTab | `dmarc/DmarcReportPage.js` (view part) | 1.4 |
| HistoryTab | new | 2.5 |
| GraphTab | new | 5.5 |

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
| `user/` | `features/profile/` | `MyTrackerPage.js` → Overview "Watched assets" |
| `userOnboarding/` | `features/onboarding/` | |
| `utilities/`, `helpers/` | `lib/` | |
| `unused/` | deleted | |
| `graphql/queries.js` (1,417 lines) | split into each `features/*/graphql.js` | Remainder in `graphql/legacy/` until empty |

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
│   │   ├── access-control.js     # AccessControl grants, + gc_viewer (gc:read), + gc:review, + org:sensitive
│   │   ├── permissions.js        # can(user, action, resource): org:read, org:admin, org:sensitive, riskAuthority,
│   │   │                         #   gc:read, gc:review, super_admin
│   │   ├── risk-authority.js     # approveAcceptance checks; grants by owner or admin, never to oneself (4.3)
│   │   └── guards/               # userRequired, verifiedRequired, tfaRequired, superAdminRequired…
│   ├── classification/           # restricted finding types: which types, minimal evidence, audit every view,
│   │                             #   exclude from exports, webhooks and tickets unless approved (Classification)
│   ├── nats/                     # publish.js + subjects.js (one list of subject names)
│   ├── pagination/               # relay connection builders now duplicated in every loader
│   ├── filters/                  # shared FilterInput → AQL builder; query language parser (5.4)
│   ├── scope-policy/             # one shared scope policy: scanned? scored? counted? by scope, owner type, reachability (1.2)
│   └── audit/                    # logActivity helper used by every mutation
├── auth/                         # authentication only: tokens, TFA, refresh (guards move to lib/authz)
├── enums/  scalars/  validators/  locale/  notify/      # unchanged
│
│   # ── existing modules (kept, extended) ─────────────────────────────
├── user/                         # + preferences {colorMode, viewMode} (0.8), notification preferences (4.2),
│                                 #   last-visit marker (1.1)
├── affiliation/                  # + riskAuthority (4.3), execAccess (5.2); gc_viewer and gc:review grants (1.3)
├── organization/                 # − sector, zone (0.10); + Agents of Parliament label (1.5), primaryEmailDomain (2.21),
│                                 #   scorecard fields
├── domain/                       # + reachability {system, override} (1.2), compensatingControl (1.2), webPhase/nextSteps (1.8),
│                                 #   systemTags (1.10), registration (0.4), securityHeaders/securityTxt status (0.12, 0.13),
│                                 #   lastActiveAt (2.20), edgeProvider (2.22); criticality/owner/scoping on claims (1.2);
│                                 #   cvdEnrollment moved in from additional-findings (1.1)
├── dns-scan/  web-scan/          # + history(limit), scanDiff(from, to) (2.5); DNS extras (2.6), srvRecords (2.17),
│                                 #   dnssec (2.18); securityHeaders (0.12), publicKey (0.14), supportStatus (0.15)
├── guidance-tag/                 # + requirement, requirementLevel, countsFrom, defaultSeverity, control, roadmapStep,
│                                 #   replacedBy (0.12); threat guidance entries (1.1, 4.6); serves Finding.guidance
├── summaries/                    # chart + org summaries; full web/email compliance; roadmap mix (1.8)
├── additional-findings/          # kept: interim findings view (#7815) until 1.1; − ignoreCve/unignoreCve (0.11)
├── dmarc-summaries/  audit-logs/  tags/  verified-domains/  verified-organizations/
│
│   # ── new modules ────────────────────────────────────────────────────
├── domain-asset/                 # DomainAsset interface + IpAsset, CertificateAsset, ServiceAsset, ComponentAsset,
│                                 #   CloudEndpointAsset, LookalikeDomainAsset, RepositoryAsset (1.1, 2.x)
├── software/                     # components(filter), patchList(...) (1.9)
├── finding/                      # Finding type (category, guidanceTag, orgs[] overlay), findings(filters),
│                                 #   updateFindingStatus, assignFindings, overrideDueDate, referToCccs (1.1, 2.7, 4.2)
├── finding-comment/              # addFindingComment (4.2)
├── risk-acceptance/              # requestAcceptance, approveAcceptance (4.3)
├── validation/                   # recordValidation, requestValidation (4.1)
├── tbs-review/                   # tbsReviews queue, decideTbsReviews; gc:review only (1.3, 4.3)
├── compliance/                   # Domain.nextSteps, roadmap step definitions, policy verdict per requirement (1.8, 3.4)
├── discovery/                    # candidates (domains and domainless IPs), reviewCandidates, requestDiscovery(orgId) (2.1–2.3)
├── change-event/                 # changes(filters), subscribeToChanges (2.5)
├── advisory/                     # advisories(active), Advisory.affectedAssets (3.3)
├── cve-catalog/                  # enrichment read model (3.1)
├── sla-policy/                   # updateSlaPolicy, SLA fields (4.2)
├── scorecard/                    # gcSummary, gcScorecards, exposureSummary, department exec mode row,
│                                 #   peer percentiles (1.5, 5.1, 5.2)
├── integration/                  # apiTokens, webhooks, ITSM / STIX-TAXII / SIEM connectors; token auth path (4.4)
├── report/                       # generateReport, reportSchedules (5.3, 5.4)
├── saved-view/                   # savedViews, dashboards (5.4)
├── tag-rule/                     # tagRules CRUD, mergeTags (1.10)
├── feature-flag/  banner/        # flags, activeBanners + admin mutations (1.7)
├── platform-health/              # scanRuns, per-org scan health (0.9)
├── source-agreement/             # partner agreements and classification (2.11)
├── untrusted-ca/                 # untrustedCas query; create, update, retire (super admins) (2.25)
└── identity-provider/            # OIDC/SAML config (4.7)

    # ── removed ────────────────────────────────────────────────────────
    additional-findings/          # deleted in 1.1, once findings replace it; cvdEnrollment fields move to domain/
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
│   └── load-finding-counts-by-detector.js      # super-admin false positive review
├── inputs/
│   ├── finding-filter.js          # category, severity, status, source, type, kev, epssAbove, fixAvailable, endOfLife,
│   │                              #   purgeOverdue, tags, reachability…
│   └── finding-order.js           # riskScore (default), dueDate, firstSeen…
├── objects/
│   ├── finding.js                 # implements Node; category, guidanceTag, guidance (resolved through the guidance-tag
│   │                              #   loader at read time, in the reader's language), evidence, statusHistory, orgs…
│   ├── finding-org-overlay.js     # criticality, assignee, dueDate, dueDateOverride, slaClass, acceptance, riskScore
│   ├── finding-connection.js
│   ├── evidence.js  enrichment.js  cve-details.js  external-refs.js
│   └── finding-error.js
├── queries/                       # findings (root, super admin)
├── mutations/                     # update-finding-status (in_progress, false_positive), assign-findings,
│                                  #   override-due-date, refer-to-cccs
├── unions/                        # update-finding-status-union…
└── __tests__/                     # resolver, permission (gc:read read-only and reads restricted, org:sensitive,
                                   #   only org admins set false positive on gc-compliance) and lifecycle tests
```

Rules:

- Resolvers call data sources; data sources call loaders and `lib/`. No AQL in resolvers.
- Every mutation calls `lib/audit` and checks `lib/authz/permissions.js` before writing.
- Every read of a restricted finding goes through `lib/classification`, which audit-logs the view.
- Every list query takes the module's `*Filter` input, built by `lib/filters`, so tag (1.10), reachability (1.2) and category (1.1) filters work the same everywhere.
- Every mutation that changes a finding publishes `findings.events.*` through `lib/nats`. Subject names come from `lib/nats/subjects.js` only.
- A department change that waits for TBS review (false positive or acceptance on a `gc-compliance` finding, reachability override, compensating control) creates a `tbs-review` item in the same transaction.

### Schema wiring

| File | Change |
| ---- | ------ |
| `query.js` | Spread each new module's `queries` |
| `mutation.js` | Spread each new module's `mutations`; remove `ignoreCve`/`unignoreCve` (0.11) and the `additional-findings` module (1.1) |
| `create-context.js` | Instantiate each new data source; drop `AdditionalFindingsDataSource` (1.1) |
| `initialize-loaders.js` | Register the new loaders (today 134 lines; consider letting each module register its own) |
| `collection-names.js` | Add every new collection (see DATA_MODEL.md) so transactions can write them |
| `enums/` | + `finding-category`, `finding-status`, `finding-resolution`, `severity-source`, `requirement-level`, `guidance-entry-kind`, `tbs-review-state`, `tbs-review-item-type`, `reachability`, `web-phase`, `view-mode`, `confirmation`, `scope`, `owner-type`, `tag-category`, `tag-source`, `domain-asset-type`, `asset-relation`, `integration-type`; − `tag-ownership`, `asset-state` (after migration), sector/zone order fields |

### Module ↔ collection ownership

Each collection has exactly one owning module that writes it through its data source.

| Module | Owns (writes) | Reads |
| ------ | ------------- | ----- |
| `user` | `users` | `affiliations` |
| `affiliation` | `affiliations` | `users`, `organizations` |
| `organization` | `organizations` | `claims`, `orgScorecards` |
| `domain` | `domains`, `claims`, `favourites` | `dns`, `web`, `tags` |
| `domain-asset` | — (pipeline writes `domainAssets`, `domainsToAssets`, `assetLinks`) | those three, `orgClaimsAsset` |
| `software` | — | `domainAssets(type=component)`, `domainsToAssets` |
| `finding` | `findings` (status, overlay assignee and due-date override, external refs) | `domains`, `domainAssets`, `guidanceTags`, `cveCatalog` |
| `finding-comment` | `findingComments` | `findings` |
| `risk-acceptance` | `findings.orgs[].acceptance` | `affiliations` |
| `validation` | `findings.validation` | `findings` |
| `tbs-review` | `tbsReviews` and the `tbsReview` state it mirrors on findings and domains | `findings`, `domains` |
| `discovery` | `claims.discovery` and `orgClaimsAsset` (review decisions) | `claims`, `scanRuns` |
| `change-event` | `changeSubscriptions` | `changeEvents` |
| `advisory` | — | `advisories`, `advisoryFindings` |
| `guidance-tag` | — (`services/guidance` loads `guidanceTags`) | `guidanceTags` |
| `sla-policy` | `slaPolicies` | `findings` |
| `scorecard` | — | `orgScorecards`, `chartSummaries` |
| `integration` | `apiTokens`, `webhooks`, `integrations` | — |
| `report` | `reportSchedules`, `reports` | `orgScorecards` |
| `saved-view` | `savedViews`, `dashboards` | — |
| `tags`, `tag-rule` | `tags`, `tagRules` | `claims`, `domains` |
| `feature-flag`, `banner` | `featureFlags`, `banners` | — |
| `platform-health` | — | `scanRuns` |
| `source-agreement` | `sourceAgreements` | — |
| `untrusted-ca` | `untrustedCas` | `domainAssets(type=certificate)` (affected-domain preview) |
| `additional-findings` | — (until 1.1) | `additionalFindings` |
| `audit-logs` | `auditLogs` (through `lib/audit`) | `auditLogs` |

Pipeline services (not covered here) write `domainAssets`, the asset edges, `findings` (detection, enrichment, auto-resolve), `changeEvents`, `scanRuns`, `orgScorecards`, `cveCatalog` and `advisories`.

### Outside the two apps

Files that both apps depend on but that live elsewhere:

| File | Holds | Work item |
| ---- | ----- | --------- |
| `services/guidance/guidance.json` | The guidance catalogue: every guidance tag (`https*`, `ssl*`, `dmarc*`, `spf*`, `dkim*`, `dns1`–`dns13`, `web1`–`web6`, `email1`, `email2`, `sys1`, `sys2`, `atr1`, `ra1`, `ra2`, `prn1`) and every threat guidance entry (`threat-cve`, `threat-advisory`, `threat-certificate-expiring`, `threat-cloud-storage-endpoint`, `threat-leaked-credential`, `threat-exposed-secret`, `threat-untrusted-certificate`, `threat-hackerone`, `threat-partner`). New tags go in new sections, for example `tags_web.json` | 0.12, 1.1, 4.6 |
| `services/guidance/guidance.py` | Loads the catalogue into `guidanceTags`. It must copy the 0.12 fields as well as `en` and `fr` | 0.12 |
| `guidance/deprecated-technologies.json` | Copy of the TBS deprecated technologies list, checked monthly | 0.15 |
| `scanners/web-processor/web_processor/tls-guidance.json` | TLS criteria, synced with CCCS by a CI job | 3.5 |

The copies under `guidance/tags_*.json` are out of date and aren't used; nothing in either app reads them.

### Migration order

1. **0.8:**

   - Frontend: `app/` shell, `lib/`, `components/ui/` (including `SectionLayout`, `ViewModeToggle` and `SavedViews` with built-in presets), `theme/tokens`.
   - API: `lib/authz`, `lib/nats`, `lib/audit`; `user` preferences. Existing modules switch imports.

2. **0.10, 0.11:**

   - Remove `ignoreCve`/`unignoreCve` and `IgnoredCves.js`. Keep the `additional-findings` module and `AdditionalFindingsList.js`.
   - Drop `sector` and `zone`.

3. **1.1–1.4:**

   - API: `finding/`, `domain-asset/`, `compliance/`, `tbs-review/`, `lib/classification`, domain and claim field changes, the `gc_viewer` role and `gc:review`.
   - Frontend: `features/exposures`, `assets`, `compliance`, `overview`, `org-settings`; the admin false positives by detector view and the TBS review queue.
   - Once `findings` replaces the interim view: delete the `additional-findings/` module and `AdditionalFindingsList.js`, and move `cvdEnrollment` into `domain/`.

4. **1.5–1.10:**

   - API: `scorecard/`, `feature-flag/`, `banner/`, `software/`, `tag-rule/`, and the `tags/` rework.
   - Frontend: `features/exec`, `software`, `admin`.

5. **Phases 2–5:** one new API module and one feature folder (or tab) per work item, as listed above. For example `untrusted-ca/` and the Untrusted CAs admin screen (2.25), `advisory/` and `features/advisories` (3.3), and department exec mode in `features/exec` (5.2).
