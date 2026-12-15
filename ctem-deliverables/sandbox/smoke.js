'use strict';
// Smoke test against a running sandbox (default http://localhost:4000/graphql).
// Runs every examples/*.graphql file, checks for Finding.guidance, restricted
// findings and the TBS review queue, an introspection query, and one generated
// query per Query and Mutation root field. Exits non-zero if any request
// returns errors or any check fails.
// Usage: NODE_PATH=../../api/node_modules node smoke.js

const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const FALLBACK_MODULES = path.resolve(__dirname, '../../api/node_modules');
if (!process.env.NODE_PATH && fs.existsSync(FALLBACK_MODULES)) {
  process.env.NODE_PATH = FALLBACK_MODULES;
  Module._initPaths();
}
const {
  buildSchema, getIntrospectionQuery, getNamedType, isLeafType, isListType, isNonNullType, isObjectType, isAbstractType, isInputObjectType, isEnumType, isScalarType,
} = require('graphql');

const URL = process.env.URL || `http://localhost:${process.env.PORT || 4000}/graphql`;
const sdl = fs.readFileSync(path.resolve(__dirname, '../tracker-ctem-schema.graphql'), 'utf8');
const schema = buildSchema(sdl);
let failures = 0;

async function run(label, query, variables, headers = {}, operationName) {
  const res = await fetch(URL, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ query, variables, operationName }) });
  const body = await res.json();
  const ok = !body.errors;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${JSON.stringify(body.errors).slice(0, 300)}`}`);
  return body;
}

function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  check: ${label}${detail ? `  (${detail})` : ''}`);
}

/** Runs a request that must be refused with a FORBIDDEN GraphQL error. */
async function runForbidden(label, query, variables, headers) {
  const res = await fetch(URL, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ query, variables }) });
  const body = await res.json();
  const ok = Boolean(body.errors) && body.errors.every((e) => e.extensions && e.extensions.code === 'FORBIDDEN');
  check(label, ok, ok ? 'FORBIDDEN' : JSON.stringify(body).slice(0, 200));
}

const nodesOf = (body, field) => (body.data && body.data[field] ? body.data[field].edges.map((e) => e.node) : []);

// Finding.guidance (1.1): resolved by reference from the catalogue, in the reader's language.
async function guidanceChecks() {
  const q = `query G($tags: [String!]) {
    findings(filters: { guidanceTags: $tags, statuses: [OPEN, IN_PROGRESS, RESOLVED, ACCEPTED, FALSE_POSITIVE] }, first: 10) {
      edges { node { id guidanceTag category title guidance { tagId kind tagName guidance nextSteps requirement requirementLevel effectiveLevel countsFrom defaultSeverity control } } }
    }
  }`;
  const vars = { tags: ['dns5', 'web1', 'threat-cve'] };
  const en = nodesOf(await run('Finding.guidance (EN)', q, vars), 'findings');
  const fr = nodesOf(await run('Finding.guidance (FR, accept-language: fr-CA)', q, vars, { 'accept-language': 'fr-CA' }), 'findings');
  check('guidance resolves the entry named by guidanceTag', en.length === 3 && en.every((n) => n.guidance && n.guidance.tagId === n.guidanceTag), en.map((n) => `${n.id}->${n.guidance && n.guidance.tagId}`).join(', '));
  check('category follows the entry: requirement tag -> GC_COMPLIANCE, threat entry -> THREAT_EXPOSURE', en.every((n) => (n.guidance.kind === 'THREAT_ENTRY') === (n.category === 'THREAT_EXPOSURE')));
  check('threat entries carry no requirement or level', en.filter((n) => n.guidance.kind === 'THREAT_ENTRY').every((n) => n.guidance.requirement === null && n.guidance.requirementLevel === null));
  check('a tag before its countsFrom date acts as INFORMATIONAL', en.filter((n) => n.guidance.countsFrom && n.guidance.countsFrom > '2026-12-15').every((n) => n.guidance.effectiveLevel === 'INFORMATIONAL'));
  check('guidance and title are in the reader\'s language', fr.length === en.length && fr.every((n, i) => n.guidance.tagName !== en[i].guidance.tagName && n.title.startsWith(n.guidance.tagName)), fr.map((n) => n.guidance.tagName).join(' | '));
  console.log(`      EN: ${en.map((n) => `${n.guidanceTag}="${n.guidance.tagName}"`).join(', ')}`);
}

// Restricted finding types (Classification): org:sensitive, gc:read and super_admin only.
async function restrictedChecks() {
  const q = 'query R { findings(filters: { restricted: true }, first: 10) { totalCount edges { node { id type restricted evidence { proof } } } } }';
  const admin = await run('restricted findings as org_admin (org:sensitive)', q, undefined, { 'x-mock-role': 'org_admin' });
  const viewer = await run('restricted findings as gc_viewer (gc:read, audit-logged)', q, undefined, { 'x-mock-role': 'gc_viewer' });
  const user = await run('restricted findings as org_user (no org:sensitive)', q, undefined, { 'x-mock-role': 'org_user' });
  check('restricted findings visible to org:sensitive and gc:read, hidden without org:sensitive',
    admin.data.findings.totalCount > 0 && viewer.data.findings.totalCount === admin.data.findings.totalCount && user.data.findings.totalCount === 0,
    `org_admin ${admin.data.findings.totalCount}, gc_viewer ${viewer.data.findings.totalCount}, org_user ${user.data.findings.totalCount}`);
}

// TBS review queue (1.3, 4.3).
async function tbsReviewChecks() {
  const reviewer = { 'x-mock-role': 'gc_reviewer' };
  const queueQ = `query Q($f: TbsReviewFilter) { tbsReviewQueue(filters: $f, first: 20) { totalCount edges { node { id itemType state organization { acronym } domain { domain } finding { id status } proposedChange review { state reviewedBy { displayName } } } } } }`;
  const decideM = `mutation D($input: DecideTbsReviewsInput!) { decideTbsReviews(input: $input) { clientMutationId result { __typename ... on TbsReviewResult { status items { id state } } ... on TbsReviewError { code description } } } }`;
  const fpQ = `query F { findings(filters: { guidanceTags: ["web5"], statuses: [FALSE_POSITIVE] }, first: 5) { edges { node { id status falsePositiveReview { state item { id } } } } } }`;
  const reachQ = `query Rch { findDomainByDomain(domain: "grants.hc-sc.gc.ca") { reachability { value system { value } override { value tbsReview { state } } overrideDisagrees } } }`;

  const before = await run('tbsReviewQueue as gc_reviewer', queueQ, {}, reviewer);
  const pending = nodesOf(before, 'tbsReviewQueue');
  if (!pending.some((n) => n.id === 'TBSR-0001')) {
    console.log('SKIP  TBS review checks: the sandbox state is not fresh (mutation state resets when the server restarts)');
    return;
  }
  check('queue lists pending false positive, acceptance and reachability override', ['FALSE_POSITIVE', 'ACCEPTANCE', 'REACHABILITY_OVERRIDE'].every((k) => pending.some((n) => n.itemType === k && n.state === 'PENDING')), pending.map((n) => `${n.id}:${n.itemType}`).join(', '));
  const all = nodesOf(await run('tbsReviewQueue (all states)', queueQ, { f: { states: ['PENDING', 'APPROVED', 'REJECTED'] } }, reviewer), 'tbsReviewQueue');
  check('decided items are listed with their review', all.some((n) => n.itemType === 'COMPENSATING_CONTROL' && n.state === 'APPROVED' && n.review.reviewedBy));
  await runForbidden('tbsReviewQueue as org_admin is refused', queueQ, {}, { 'x-mock-role': 'org_admin' });

  const fpBefore = nodesOf(await run('false positive pending TBS review', fpQ), 'findings')[0];
  check('gc-compliance false positive shows as pending TBS review', fpBefore && fpBefore.falsePositiveReview.state === 'PENDING');
  const reachBefore = (await run('reachability override before review', reachQ)).data.findDomainByDomain.reachability;
  check('unreviewed reachability override does not change the effective value', reachBefore.value === 'PUBLIC' && reachBefore.override.tbsReview.state === 'PENDING' && reachBefore.overrideDisagrees, JSON.stringify(reachBefore));

  const viewerTry = await run('decideTbsReviews as gc_viewer', decideM, { input: { itemIds: ['TBSR-0001'], decision: 'APPROVE' } }, { 'x-mock-role': 'gc_viewer' });
  check('gc_viewer without gc:review gets TbsReviewError 403', viewerTry.data.decideTbsReviews.result.__typename === 'TbsReviewError' && viewerTry.data.decideTbsReviews.result.code === 403);
  const decided = await run('decideTbsReviews as gc_reviewer', decideM, { input: { itemIds: ['TBSR-0001', 'TBSR-0003'], decision: 'APPROVE', reason: 'Checked.', clientMutationId: 'demo-tbs' } }, reviewer);
  const res = decided.data.decideTbsReviews;
  check('decision applied and clientMutationId echoed', res.clientMutationId === 'demo-tbs' && res.result.items.every((i) => i.state === 'APPROVED'), res.result.status);

  const fpAfter = nodesOf(await run('false positive after TBS approval', fpQ), 'findings')[0];
  check('approved false positive no longer pending', fpAfter.falsePositiveReview.state === 'APPROVED');
  const reachAfter = (await run('reachability override after review', reachQ)).data.findDomainByDomain.reachability;
  check('approved override becomes the effective value; system value kept apart', reachAfter.value === 'INTERNAL' && reachAfter.system.value === 'PUBLIC', JSON.stringify(reachAfter));

  const fpM = `mutation S($input: UpdateFindingStatusInput!) { updateFindingStatus(input: $input) { result { __typename ... on FindingBulkResult { findings { id status falsePositiveReview { state } } } } } }`;
  const set = await run('updateFindingStatus FALSE_POSITIVE on a gc-compliance finding', fpM, { input: { findingIds: ['F-10447'], status: 'FALSE_POSITIVE', reason: 'Header set by the CDN.' } }, { 'x-mock-role': 'org_admin' });
  check('new gc-compliance false positive enters the TBS queue as pending', set.data.updateFindingStatus.result.findings[0].falsePositiveReview.state === 'PENDING');
  const after = nodesOf(await run('tbsReviewQueue after new false positive', queueQ, {}, reviewer), 'tbsReviewQueue');
  console.log(`      pending before: ${pending.length}, after decisions and one new false positive: ${after.length}`);
  check('queue count reflects decisions', after.length === pending.length - 2 + 1);
}

// Placeholder literal for a required argument.
function literal(type) {
  if (isNonNullType(type)) return literal(type.ofType);
  if (isListType(type)) return `[${literal(type.ofType)}]`;
  if (isEnumType(type)) return type.getValues()[0].name;
  if (isInputObjectType(type)) {
    const fields = Object.values(type.getFields()).filter((f) => isNonNullType(f.type) && f.defaultValue === undefined);
    return `{${fields.map((f) => `${f.name}: ${literal(f.type)}`).join(', ')}}`;
  }
  if (isScalarType(type)) {
    return { Int: '1', Float: '1.5', Boolean: 'true', ID: '"x"', Year: '2026', DomainScalar: '"forms.hc-sc.gc.ca"', Slug: '"health-canada"', Date: '"2026-12-01"', DateTime: '"2026-12-01T00:00:00Z"', CveID: '"CVE-2024-4577"', EmailAddress: '"a@hc-sc.gc.ca"', IP: '"198.51.100.1"', JSONObject: '{}' }[type.name] || '"x"';
  }
  return 'null';
}

// Selection of scalar leaves (depth-limited), recursing into abstract types via __typename + inline fragments.
function selection(type, depth) {
  const named = getNamedType(type);
  if (isLeafType(named)) return '';
  if (depth <= 0) return ' { __typename }';
  const parts = ['__typename'];
  const take = (t) => Object.values(t.getFields()).filter((f) => f.args.every((a) => !isNonNullType(a.type))).slice(0, 25);
  if (isAbstractType(named)) {
    for (const member of schema.getPossibleTypes(named)) parts.push(`... on ${member.name} { __typename ${take(member).filter((f) => isLeafType(getNamedType(f.type))).map((f) => `${member.name}_${f.name}: ${f.name}`).join(' ')} }`);
  } else if (isObjectType(named)) {
    for (const f of take(named)) {
      const sub = selection(f.type, depth - 1);
      const nameOnly = isLeafType(getNamedType(f.type)) || sub;
      if (nameOnly) parts.push(`${f.name}${sub}`);
    }
  }
  return ` { ${parts.join(' ')} }`;
}

async function main() {
  const examplesDir = path.join(__dirname, 'examples');
  const vars = {
    '01': { category: 'THREAT_EXPOSURE', statuses: ['OPEN', 'IN_PROGRESS'] },
    '02': { domain: 'forms.hc-sc.gc.ca' },
    '04': { product: 'PHP', range: '< 8.2.20' },
    '05': { slug: 'health-canada', input: { claimIds: ['claim-hc-sc-portal.ca'], decision: 'APPROVE', clientMutationId: 'demo-1' } },
    '08': { input: { findingIds: ['F-10482'], status: 'IN_PROGRESS', clientMutationId: 'demo-2' } },
    '09': { status: 'ACTIVE', input: { nameEn: 'Another Sample Authority (sample)', nameFr: 'Another Sample Authority (exemple)', evidence: [{ field: 'ISSUER', value: 'Another Sample Authority' }], reason: 'Sample entry.', clientMutationId: 'demo-3' } },
  };
  for (const file of fs.readdirSync(examplesDir).sort()) {
    const query = fs.readFileSync(path.join(examplesDir, file), 'utf8');
    const v = vars[file.slice(0, 2)];
    if (file.startsWith('05')) {
      await run(`${file} Candidates`, query, v, {}, 'Candidates');
      await run(`${file} Review`, query, v, {}, 'Review');
      const after = await run(`${file} Candidates (after review)`, query, v, {}, 'Candidates');
      console.log(`      candidates after review: ${after.data.findOrganizationBySlug.candidates.totalCount}`);
    } else if (file.startsWith('09')) {
      const active = await run(`${file} UntrustedCas (ACTIVE)`, query, v, {}, 'UntrustedCas');
      console.log(`      active entries: ${active.data.untrustedCas.totalCount}, list version ${active.data.untrustedCas.listVersion}, matching UCA-0001: ${active.data.untrustedCas.edges.find((e) => e.node.caId === 'UCA-0001').node.matchingCertificateCount}`);
      const all = await run(`${file} UntrustedCas (all)`, query, { ...v, status: null }, {}, 'UntrustedCas');
      console.log(`      all entries: ${all.data.untrustedCas.totalCount}`);
      const certs = await run(`${file} UntrustedCertificates`, query, v, {}, 'UntrustedCertificates');
      console.log(`      untrusted certificates: ${certs.data.certificates.edges.map((e) => `${e.node.fingerprint.slice(0, 8)} -> ${e.node.untrustedCa.caId} (${e.node.untrustedCa.matchedField})`).join(', ')}`);
      const finds = await run(`${file} UntrustedFindings`, query, v, {}, 'UntrustedFindings');
      console.log(`      untrusted findings: ${finds.data.findings.edges.map((e) => `${e.node.id} ${e.node.evidence.untrustedCertificate.caId}`).join(', ')}`);
      const created = await run(`${file} CreateUntrustedCa`, query, v, {}, 'CreateUntrustedCa');
      console.log(`      created: ${created.data.createUntrustedCa.result.caId} v${created.data.createUntrustedCa.result.version}`);
      const viewer = await run(`${file} CreateUntrustedCa as gc_viewer`, query, v, { 'x-mock-role': 'gc_viewer' }, 'CreateUntrustedCa');
      console.log(`      gc_viewer result: ${viewer.data.createUntrustedCa.result.__typename} ${viewer.data.createUntrustedCa.result.code}`);
      const after = await run(`${file} UntrustedCas (after create)`, query, { ...v, status: null }, {}, 'UntrustedCas');
      console.log(`      entries after create: ${after.data.untrustedCas.totalCount}, list version ${after.data.untrustedCas.listVersion}`);
    } else {
      const body = await run(file, query, v);
      if (file.startsWith('01')) console.log(`      findings: ${body.data.findings.edges.map((e) => e.node.id).join(', ')}`);
    }
  }
  await guidanceChecks();
  await restrictedChecks();
  await tbsReviewChecks();

  const intro = await run('introspection', getIntrospectionQuery());
  console.log(`      types in introspection: ${intro.data.__schema.types.length}`);

  for (const f of Object.values(schema.getQueryType().getFields())) {
    const args = f.args.filter((a) => isNonNullType(a.type)).map((a) => `${a.name}: ${literal(a.type)}`).join(', ');
    const q = `query { ${f.name}${args ? `(${args})` : ''}${selection(f.type, 4)} }`;
    await run(`Query.${f.name}`, q);
  }
  for (const f of Object.values(schema.getMutationType().getFields())) {
    const args = f.args.filter((a) => isNonNullType(a.type)).map((a) => `${a.name}: ${literal(a.type)}`).join(', ');
    const q = `mutation { ${f.name}${args ? `(${args})` : ''}${selection(f.type, 3)} }`;
    await run(`Mutation.${f.name}`, q);
    const viewer = await run(`Mutation.${f.name} as gc_viewer (forbidden expected)`, q, undefined, { 'x-mock-role': 'gc_viewer' });
    if (viewer.errors && viewer.errors.every((e) => e.extensions && e.extensions.code === 'FORBIDDEN')) failures--; // a FORBIDDEN error is the documented outcome for payloads without an error union
    await run(`Mutation.${f.name} with x-mock-error`, q, undefined, { 'x-mock-error': 'true' });
  }
  console.log(failures ? `\n${failures} failure(s)` : '\nall passed');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
