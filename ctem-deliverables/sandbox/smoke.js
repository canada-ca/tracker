'use strict';
// Smoke test against a running sandbox (default http://localhost:4000/graphql).
// Runs every examples/*.graphql file, an introspection query, and one generated
// query per Query root field. Exits non-zero if any request returns errors.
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
