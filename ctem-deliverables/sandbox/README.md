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
- `accept-language`: `fr` or `fr-CA` returns French guidance text from `Finding.guidance` and `GuidanceTag`; anything else returns English.
- `x-mock-error: true`: every result union (`XResult = X | XError`) returns its error member instead of the success member.

## How the mocks work

1. Handwritten data (`data.js`, `mocks.js`) answers the key fields. Pagination, filters and ordering work on that data.
2. Anything else uses a generic mocker in `mocks.js`. It builds values from the return type with a seeded PRNG: lists of 3, enum values rotated, interfaces and unions pick a concrete type, scalars (`DateTime`, `Date`, `CveID`, `DomainScalar`, ...) get realistic strings, and Relay connections get 12 items with correct `pageInfo`, cursors and `totalCount`.
3. Unions pick the success member. They never pick an `*Error` member unless `x-mock-error: true` or the `gc_viewer` role applies.

Handwritten and filter-aware:

- `findings`, `myQueue`: `category`, `statuses`, `severities`, `types`, `sources`, `detectors`, `reachability`, `kev` and `orderBy`. Restricted findings follow the role rule above.
- `Finding.guidance` and `Finding.title`: resolved by reference from the guidance catalogue in `data.js` (requirement tags and threat entries), never copied onto the finding. `Finding.orgs` returns the per-org overlay.
- TBS review (plan 1.3, 4.3): `tbsReviewQueue` (`gc:review` only), `Organization.tbsReviews`, and the stateful `decideTbsReviews`. Setting a `gc-compliance` finding to false positive adds a pending review item.
- `Organization.ipCandidates` (plan 2.3, domainless IPs), `Organization.scorecard` (department exec mode, 5.2), `Organization.primaryEmailDomain`, and `Domain.reachability` in the plan 1.2 shape.
- `patchList`: `product` (substring), `versionRange` (comparators such as `< 8.2.20` or `>= 1.18.0, < 1.26.2`), `advisoryId`, and `scope` with `ORGANIZATION` plus `orgId`.
- `findDomainByDomain`, `findMyDomains`, `Domain` (`reachability`, `webPhase`, `dmarcPhase`, `nextSteps`, `assets`, `components`).
- Work item 2.25, untrusted-CA certificates: `untrustedCas` (`status`, `orderBy`, `listVersion`), `untrustedCa(caId)`, `certificates` (`untrusted`, `caId`, `issuer`, `expiresBefore`), `CertificateAsset.untrustedCa`, finding `F-10501` (type `UNTRUSTED_CERTIFICATE`) with typed evidence, and the `UntrustedCa` list entries (two active, one retired; the `matchingCertificates` counts are computed by matching the sample certificate chains, case-insensitive and exact on the `O=` value).
- `gcSummary`, `gcScorecards`, `advisories`, `activeBanners`, `platformHealth`, `findMe`, `findMyOrganizations`, `findOrganizationBySlug`, `Organization.candidates`.
- Stateful mutations (in memory, reset on restart): `updateFindingStatus` changes the finding, `overrideDueDate` sets the overlay's due date override, `setPrimaryEmailDomain` changes the org's primary email domain, `decideTbsReviews` approves or rejects review items, `reviewCandidates` removes reviewed candidates from `Organization.candidates`, and `createUntrustedCa`, `updateUntrustedCa` and `retireUntrustedCa` change the list (version and list version increase). An unknown `caId` returns a `PlatformError` with code 404. `gc_viewer` gets the `PlatformError` member (code 403), as for the other mutations. All mutations echo `clientMutationId`.

Seeded handwritten data includes `forms.hc-sc.gc.ca`, finding `F-10482`, `CVE-2024-4577`, `AL26-026`, PHP `8.1.12`, and (2.25) list entry `UCA-0001` with finding `F-10501` on `booking.hc-sc.gc.ca`. The sample CA names are invented.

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
| `09-untrusted-cas.graphql` | Untrusted-CA list, matching certificates, `UNTRUSTED_CERTIFICATE` findings and `createUntrustedCa` (four operations: set `operationName` to `UntrustedCas`, `UntrustedCertificates`, `UntrustedFindings` or `CreateUntrustedCa`) |

Variables for each file are in a comment at its end.

## Test

With the server running:

```sh
NODE_PATH=../../api/node_modules node smoke.js   # honours PORT or URL
```

It runs all examples, an introspection query, a generated query for every `Query` root field, and a generated mutation for every `Mutation` field (normal, `gc_viewer`, and `x-mock-error`). It also checks `Finding.guidance` in English and French, restricted-finding visibility by role, and the TBS review queue.

The TBS review checks change server state, so they print `SKIP` on a second run against the same server. Restart the server for a full run.

## Limitations

- Subscriptions (`Subscription.scanStatus`) are not supported. `ws` and `graphql-ws` are not in `api/node_modules`, and Apollo Server serves HTTP only.
- Permissions are only a simple check: `gc_viewer` cannot mutate, only `gc_reviewer` and `super_admin` can use the TBS review queue, and restricted findings are hidden from `org_user`. Other `org_admin` and `org_user` permissions are not checked, and no organization-scoped visibility is enforced.
- Only the key fields listed above are realistic. All other fields hold plausible generated placeholders (for example `String` fields are `fieldName-123` unless the field name matches a heuristic).
- Nested filters not listed above (for example `Domain.findings(filters)` or `tagFilter`) are ignored by the generic mocker.
- `before`/`last` pagination is treated like `first`; only `first` and `after` move the window.
- Generated connections always hold 12 items. Mutation state resets on restart.
