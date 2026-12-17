# Tracker CTEM mock GraphQL sandbox

A mock server for `../tracker-ctem-schema.graphql`. Every field resolves without a hand-written resolver. All data is invented (Health Canada style) and nothing is persisted to disk.

## Run

### Without installing anything (uses `api/node_modules`)

```sh
cd ctem-deliverables/sandbox
NODE_PATH=../../api/node_modules node server.js
```

`server.js` is CommonJS. If `NODE_PATH` is not set, it falls back to `../../api/node_modules` on its own, so `node server.js` also works from this directory inside the repo.

### With npm

```sh
cd ctem-deliverables/sandbox
npm install
npm start
```

### Endpoints

| Path | Purpose |
| --- | --- |
| `http://localhost:4000/graphql` | GraphQL endpoint. A browser GET opens the Apollo Sandbox page. |
| `http://localhost:4000/schema` | The SDL as plain text (`/schema.graphql` is an alias). |

### Environment variables

- `PORT`: listen port (default `4000`).
- `SEED`: seed for generated values (default `tracker`). The same seed and query always give the same data.

### Request headers

- `x-mock-role`: `super_admin` (default), `gc_viewer`, `gc_reviewer`, `org_admin` or `org_user`. Changes the result of `findMe`/`isUserSuperAdmin`. An unknown role is rejected.
  - `gc_viewer` is read-only: every mutation returns the schema's error union member (for example `FindingError` with `code: 403`). Mutations whose payload has no error union fail with a GraphQL error with code `FORBIDDEN`.
  - `gc_reviewer` is a `gc_viewer` who also holds `gc:review` (plan 1.3). It can read and decide the TBS review queue; its other mutations behave like `gc_viewer`.
  - Restricted findings (plan, Classification) are returned to `super_admin`, `gc_viewer`, `gc_reviewer` and `org_admin` (who stands in for an `org:sensitive` holder), and hidden from `org_user`.
  - `componentRollup` at `GC` scope needs `gc:read` or super admin: `super_admin`, `gc_viewer` and `gc_reviewer` get it; `org_admin` and `org_user` get a GraphQL error with code `FORBIDDEN`. Organization scope is open to every role.
  - Team mutations (`createTeam`, `updateTeam`, `deleteTeam`, `setTeamMembers`) and `assignFindings` need `org:admin`: `org_user` gets the error member (code 403) as well as `gc_viewer`.
  - `updateUserPreferences` is open to every signed-in role, including `gc_viewer`. Preferences are kept per role.
  - The signed-in user (`findMe`, id `user-1001`, "Mock Tester") is a member of Health Canada's "Web platform" team for `super_admin`, `org_admin` and `org_user`. `gc_viewer` and `gc_reviewer` have no affiliations, so no queue.
- `accept-language`: `fr` or `fr-CA` returns French text from `Finding.guidance`, `Finding.title`, `GuidanceTag` (including `plainName`, `standardName`, `action`), next-step titles, `DomainNextSteps.summary`, `ControlPassRate.plainName`, `Finding.sourceLabel`, `ComponentRollup.reading` and `MailTransportSummary.summary`; anything else returns English.
- `x-mock-error: true`: every result union (`XResult = X | XError`) returns its error member instead of the success member.

## How the mocks work

1. Handwritten data (`data.js`, `mocks.js`) answers the key fields. Pagination, filters and ordering work on that data.
2. Anything else uses a generic mocker in `mocks.js`. It builds values from the return type with a seeded PRNG: lists of 3, enum values rotated, interfaces and unions pick a concrete type, scalars (`DateTime`, `Date`, `CveID`, `DomainScalar`, ...) get realistic strings, and Relay connections get 12 items with correct `pageInfo`, cursors and `totalCount`.
3. Unions pick the success member. They never pick an `*Error` member unless `x-mock-error: true` or the `gc_viewer` role applies.

Handwritten and filter-aware:

- `findings`, `Organization.findings`, `myQueue`: `category`, `statuses`, `severities`, `types`, `sources`, `detectors`, `reachability`, `kev`, `teamId`, `assigneeId`, `assignedToMe`, `assignedToMyTeams`, `unassigned` and `orderBy`. Restricted findings follow the role rule above. `Organization.findings` defaults to open and in-progress findings.
- `myQueue` (4.2, 1.11): `scope` `MINE` (assigned to the signed-in user), `MY_TEAMS` (assigned to a team they belong to) or `ALL` (default, both).
- `Finding.guidance` and `Finding.title`: resolved by reference from the guidance catalogue in `data.js` (requirement tags and threat entries), never copied onto the finding. `Finding.title` uses the entry's plain-language `plainName` (B3). `Finding.orgs` returns the per-org overlay, whose `assignee` is `{user, team, source}`. `Finding.sourceLabel` is "Reported by CCCS" or "Reported by SSC" for partner findings (2.11).
- Teams (1.11): `Organization.teams` (`search`, `orderBy`), `Organization.teamSummaries` (per-team open counts and SLA %, plus a no-team row; empty for organizations without teams), `Team` (`members`, `memberCount`, `domainCount`, `openFindingCount`, `nextSteps`, `summary`), `Affiliation.teams`, `OrgRole.teams`, and `Claim.owner.team` on `Domain.claims` and `Domain.claim`. Health Canada has "Web platform", "Email and DNS" and "Network"; K. Nguyen is in two. CIHR, OAG and the other organizations have no teams.
- Team filter on domains: `findMyDomains` and `Organization.domains` honour a `DomainFilter` with `filterCategory: TEAM` and `filterValue` set to a team ID or `none` (`EQUAL` or `NOT_EQUAL`), and `MAIL_TRANSPORT` (below). Other domain filter categories are ignored.
- Grouped next steps (1.8, B3): `Organization.nextSteps` (`teamId`, `category`, `reachability`, `orderBy`) and `Team.nextSteps` group open findings by guidance entry (and subject, for threat entries) into actions with a plain-language title ("Add a content security policy to 4 websites"), counts, domains, owner or owners, earliest due date and impact. The default order is compliance gain, then domains advancing a step, then risk. The mock impact is approximate: a domain becomes fully compliant when it sits one step short and the action's tag is its only open blocker on that roadmap. `Domain.nextSteps` adds `summary` and per-domain `actions`.
- Preferences (0.8, B3): `findMe.preferences` (`colorMode`, `viewMode`, `density`, `showTechnical`; defaults `SYSTEM`, `TABBED`, `COMFORTABLE`, `false`) and `updateUserPreferences` round trip.
- `gcSummary.controls` and scorecard controls carry `plainName` and `standardName` (for example "Email spoofing protection" and "DMARC").
- TBS review (plan 1.3, 4.3): `tbsReviewQueue` (`gc:review` only), `Organization.tbsReviews`, and the stateful `decideTbsReviews`. Setting a `gc-compliance` finding to false positive adds a pending review item.
- `Organization.ipCandidates` (plan 2.3, domainless IPs), `Organization.scorecard` (department exec mode, 5.2), `Organization.primaryEmailDomain`, and `Domain.reachability` in the plan 1.2 shape.
- `patchList`: `product` (substring), `versionRange` (comparators such as `< 8.2.20` or `>= 1.18.0, < 1.26.2`), `advisoryId`, and `scope` with `ORGANIZATION` plus `orgId`.
- Web component rollup (1.9): `componentRollup` (`scope` `ORGANIZATION` with `orgId`, `GC` or `MY_ORGANIZATIONS`; `category`; `top`, default 10) is computed from the same component rows as `patchList`, so each product's `domainCount` equals `patchList(product: <product>, scope: <same scope>)` `totalCount`. The denominator is the in-scope web domains: the sample domains that answered a web scan in the last 180 days (Health Canada has 9; `old-clinics` and `print` are left out) plus a few web domains of CIHR, CFIA and OAG that exist only for the rollup and patch lists (not in `findMyDomains`). PCH is unverified and left out of GC rollups. Health Canada has 8 products (PHP, Apache, .NET, Drupal, IIS, Java, nginx, WordPress) and 1 "not identified" domain (`vpn`); GC-wide has 20 web domains across 5 organizations. Shares add up to more than 100%. At `GC` scope each product has `organizationCount` and `byOrganization`, whose rows sum to the product's count. `ComponentAsset.category` is set for every product.
- Mail transport encryption (2.26): `Domain.mailTransport` (status, plain summary, host counts, `protectedBy`, tags), `Domain.status.mailTransport` (`PASS` when `ENFORCED`, `INFO` otherwise, null without mail), and `Domain.dnsScan` with one scan whose `mailTls` (per MX host), `mtaSts`, `tlsRpt` and `dane` come from `MAIL_HOSTS` and `MAIL` in `data.js`. `Domain.assets` includes each MX host as a `ServiceAsset` keyed `host:25` on an `MX_FOR` edge, with `ServiceAsset.mailTls`. Samples: `www` (shared Microsoft 365 gateway, MTA-STS enforce, TLS-RPT: `ENFORCED`), `api` (same gateway, no policy: `email6`), `library` (DANE record that does not match: `email8`), `news` (MTA-STS testing: `email7`), `booking` (`mx1.hc-sc.gc.ca` with TLS 1.0 and an expired certificate: `email4`, `email5`, `email6`), `forms` (no STARTTLS: `email3`, `email6`), `vaccines.canada.ca` (shared SSC-run gateway with matching DANE on a signed zone: `ENFORCED`); the others publish no MX. Findings `F-10520` to `F-10527` carry the email tags, and the guidance catalogue has `email3` to `email8` (RECOMMENDED, CCCS ITSP.40.062/.065) and the neutral TLS-RPT tag `email9` (Proposed ID), with plain names in EN and FR. `findMyDomains` and `Organization.domains` honour `filterCategory: MAIL_TRANSPORT` with a `MailTransportStatusEnum` value. `gcSummary` and each scorecard carry `emailTls12Percentage` and `emailMtaStsOrDanePercentage` (null for organizations without sample mail domains).
- `findDomainByDomain`, `findMyDomains`, `Domain` (`reachability`, `webPhase`, `dmarcPhase`, `nextSteps`, `assets`, `components`).
- Work item 2.25, untrusted-CA certificates: `untrustedCas` (`status`, `orderBy`, `listVersion`), `untrustedCa(caId)`, `certificates` (`untrusted`, `caId`, `issuer`, `expiresBefore`), `CertificateAsset.untrustedCa`, finding `F-10501` (type `UNTRUSTED_CERTIFICATE`) with typed evidence, and the `UntrustedCa` list entries (two active, one retired; the `matchingCertificates` counts are computed by matching the sample certificate chains, case-insensitive and exact on the `O=` value).
- `gcSummary`, `gcScorecards`, `advisories`, `activeBanners`, `platformHealth`, `findMe`, `findMyOrganizations`, `findOrganizationBySlug`, `Organization.candidates`.
- Stateful mutations (in memory, reset on restart): `createTeam`, `updateTeam`, `deleteTeam` and `setTeamMembers` change the teams (a duplicate name gives `TeamError` 409, a member from another organization 400; deleting a team clears it from findings and domains), `assignFindings` assigns to a user, a team or a user within a team (`FindingError` 400 when the team is from another organization or the user is not a member), `updateDomainsByDomainIds` and `updateDomainsByFilters` apply `changes.ownerTeamId`, `updateUserPreferences` stores the preferences, `updateFindingStatus` changes the finding, `overrideDueDate` sets the overlay's due date override, `setPrimaryEmailDomain` changes the org's primary email domain, `decideTbsReviews` approves or rejects review items, `reviewCandidates` removes reviewed candidates from `Organization.candidates`, and `createUntrustedCa`, `updateUntrustedCa` and `retireUntrustedCa` change the list (version and list version increase). An unknown `caId` returns a `PlatformError` with code 404. `gc_viewer` gets the `PlatformError` member (code 403), as for the other mutations. All mutations echo `clientMutationId`.

Seeded handwritten data includes the teams above, the partner finding `F-10388` (source `CCCS`, invented), grouped next steps such as `web1` on four websites and `dmarc2` on three domains, `forms.hc-sc.gc.ca`, finding `F-10482`, `CVE-2024-4577`, `AL26-026`, PHP `8.1.12`, and (2.25) list entry `UCA-0001` with finding `F-10501` on `booking.hc-sc.gc.ca`. The sample CA names are invented.

## Examples

Files are in `examples/`. Paste one into Apollo Sandbox, or send it with curl:

```sh
curl -s localhost:4000/graphql -H 'content-type: application/json' \
  -d '{"query":"{ findings(filters:{category:THREAT_EXPOSURE}, first:3){ edges{ node{ id title severity } } } }"}'
```

| File | Shows |
| --- | --- |
| `01-exposures-by-category.graphql` | Findings list with `category` and `status` filters |
| `02-domain-roadmap-assets.graphql` | Domain reachability, `nextSteps`, assets |
| `03-gc-scorecards.graphql` | `gcSummary` and `gcScorecards` |
| `04-patch-list.graphql` | `patchList` by product and version range, plus advisories |
| `05-candidates-review.graphql` | Candidates query and `reviewCandidates` mutation (two operations: set `operationName` to `Candidates` or `Review`) |
| `06-find-me.graphql` | `findMe` (change `x-mock-role`) |
| `07-platform-health.graphql` | Scanner and source health |
| `08-update-finding-status.graphql` | Stateful `updateFindingStatus` |
| `10-teams-and-next-steps.graphql` | Teams, team rollups and the team domain filter, grouped next steps (org, team and domain level), `myQueue` by scope, `assignFindings` to a person within a team, `createTeam` and `updateUserPreferences` (six operations: set `operationName` to `Teams`, `NextSteps`, `MyQueue`, `AssignToTeam`, `CreateTeam` or `Preferences`; send `x-mock-role: org_admin`) |
| `11-component-rollup-and-mail-tls.graphql` | Web component rollup for Health Canada and GC-wide with the drill-down by department, the patch list behind a bar, a domain's mail transport status with `mailTls`, `mtaSts`, `tlsRpt` and `dane`, the `MAIL_TRANSPORT` filter, and the `email3`–`email8` findings (six operations: set `operationName` to `ComponentRollup`, `GcComponentRollup`, `RollupPatchList`, `MailTransport`, `MailTransportFilter` or `EmailFindings`) |
| `09-untrusted-cas.graphql` | Untrusted-CA list, matching certificates, `UNTRUSTED_CERTIFICATE` findings and `createUntrustedCa` (four operations: set `operationName` to `UntrustedCas`, `UntrustedCertificates`, `UntrustedFindings` or `CreateUntrustedCa`) |

Variables for each file are in a comment at its end.

## Test

With the server running:

```sh
NODE_PATH=../../api/node_modules node smoke.js   # honours PORT or URL
```

It runs all examples, an introspection query, a generated query for every `Query` root field, and a generated mutation for every `Mutation` field (normal, `gc_viewer`, and `x-mock-error`). It also checks:

- teams CRUD as `org_admin`, refused for `gc_viewer` and `org_user`, and organizations without teams;
- assigning a finding to a team and to a person within a team, the team filter on findings and domains, and the owning team in the bulk domain update;
- `myQueue` with `MINE`, `MY_TEAMS` and `ALL`;
- grouped next steps: ordering, counts, owners, team level, domain level and French titles;
- the preferences round trip (`density`, `showTechnical`);
- partner findings and their "Reported by" label;
- the component rollup at organization and GC scope: shares that match the counts and the denominator, each bar matching its patch list, the GC drill-down summing to the product count, the category filter and `top`, GC scope refused for `org_user` and `org_admin`, and the French reading;
- mail transport: `mailTls` per MX host (STARTTLS, protocols, cipher classes, curves, certificate, shared host, `ServiceAsset` on `MX_FOR`), `mtaSts`, `tlsRpt` (neutral tag), `dane`, the status and tags per domain, the `MAIL_TRANSPORT` filter, the `email3`–`email8` entries in the catalogue in EN and FR, the grouped "Publish an MTA-STS policy" next step and the exec shares;
- `Finding.guidance` in English and French, restricted-finding visibility by role, and the TBS review queue.

The team, assignment and preference checks restore what they change. The TBS review checks change server state, so they print `SKIP` on a second run against the same server, and example 10 leaves `F-10444` with A. Singh and the "Incident response" team in place. Restart the server for a full run.

## Limitations

- Subscriptions (`Subscription.scanStatus`) are not supported. `ws` and `graphql-ws` are not in `api/node_modules`, and Apollo Server serves HTTP only.
- Permissions are only a simple check: `gc_viewer` cannot mutate (except `updateUserPreferences`), only `gc_reviewer` and `super_admin` can use the TBS review queue, team mutations and `assignFindings` refuse `org_user`, `componentRollup` at GC scope refuses `org_admin` and `org_user`, and restricted findings are hidden from `org_user`. Other `org_admin` and `org_user` permissions are not checked, and no organization-scoped visibility is enforced.
- Only the key fields listed above are realistic. All other fields hold plausible generated placeholders (for example `String` fields are `fieldName-123` unless the field name matches a heuristic).
- Nested filters not listed above (for example `Domain.findings(filters)` or `tagFilter`) are ignored by the generic mocker. `teamSummaries` ignores `period`, and its SLA % is the share of open findings not past due, not the 5.1 measure over resolved findings.
- `before`/`last` pagination is treated like `first`; only `first` and `after` move the window.
- Generated connections always hold 12 items. Mutation state resets on restart.
- GC-wide numbers from `componentRollup` cover only the sample domains (20 web domains), so they are far smaller than `gcSummary`'s static domain counts. `Domain.dnsScan` returns one scan; its fields other than the mail ones are generated.
