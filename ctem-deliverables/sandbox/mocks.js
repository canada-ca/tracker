'use strict';
// Mock layer over graphql-js. No hand-written resolver is needed for any field:
//   1. handwritten data (source property or FIELD_MOCKS entry) wins,
//   2. otherwise a generic, seeded generator builds a value from the return type.
// Output is deterministic for a given SEED and query.

const {
  GraphQLError, getNamedType, isAbstractType, isEnumType, isInterfaceType, isIntrospectionType,
  isListType, isNonNullType, isObjectType, isScalarType, isUnionType,
} = require('graphql');
const D = require('./data');

const BASE_TIME = Date.parse('2026-12-03T14:00:00.000Z');
const DAY = 86400000;
const LIST_LENGTH = 3;
const CONNECTION_TOTAL = 12;
const DEFAULT_PAGE = 5;

// ───────── seeded randomness ─────────
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
const mix = (h, i) => Math.imul(h ^ (i + 0x9e3779b9), 2654435761) >>> 0;
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── pagination ─────────
const encodeCursor = (i) => Buffer.from(`cursor:${i}`).toString('base64');
function decodeCursor(cursor) {
  const m = /^cursor:(\d+)$/.exec(Buffer.from(String(cursor), 'base64').toString());
  return m ? Number(m[1]) : -1;
}

/** Builds a Relay connection over `items`, honouring `first`/`last` and `after`. */
function connection(items, args = {}) {
  const size = Math.max(0, args.first ?? args.last ?? DEFAULT_PAGE);
  const start = args.after ? decodeCursor(args.after) + 1 : 0;
  const edges = items.slice(start, start + size).map((node, i) => ({ cursor: encodeCursor(start + i), node }));
  return {
    totalCount: items.length,
    edges,
    pageInfo: {
      hasNextPage: start + size < items.length,
      hasPreviousPage: start > 0,
      startCursor: edges.length ? edges[0].cursor : null,
      endCursor: edges.length ? edges[edges.length - 1].cursor : null,
    },
  };
}

// ───────── handwritten objects ─────────
const orgOfDomain = (name) => (name.endsWith('canada.ca') && !name.includes('hc-sc') ? D.ORGS[1] : D.ORGS[0]);
const isoDaysAgo = (days) => new Date(BASE_TIME - days * DAY).toISOString();
const claimId = (domain) => `claim-${domain}`;
const reviewedClaims = new Set();
const findingState = new Map(D.FINDINGS.map((f) => [f.id, { ...f }]));

function componentObject(c) {
  const key = `${c.product}@${c.version}`;
  return {
    __typename: 'ComponentAsset', id: `component-${key.replace(/\s+/g, '-').toLowerCase()}`, assetType: 'COMPONENT', key,
    vendor: c.vendor, product: c.product, version: c.version, cpe: `cpe:2.3:a:${c.vendor.toLowerCase().replace(/\s+/g, '_')}:${c.product.toLowerCase().replace(/\s+/g, '_')}:${c.version}`,
    domainCount: D.COMPONENTS.filter((x) => x.product === c.product && x.version === c.version).length, endOfLife: false,
  };
}

function domainObject(d) {
  const spec = typeof d === 'string' ? D.DOMAINS.find((x) => x.domain === d) || { domain: d, reach: 'PUBLIC', web: 1, mail: 1, risk: 50 } : d;
  const comps = () => D.COMPONENTS.filter((c) => c.domain === spec.domain).map(componentObject);
  const step = (phases, i) => ({ currentStep: phases[i], nextStep: phases[Math.min(i + 1, phases.length - 1)], fullyCompliant: i === phases.length - 1 });
  return {
    __typename: 'Domain', id: `domain-${spec.domain}`, domain: spec.domain, archived: false, lastRan: isoDaysAgo(0.1),
    webPhase: D.WEB_PHASES[spec.web], dmarcPhase: D.MAIL_PHASES[spec.mail], recommendedPracticesScore: Math.round((spec.web + spec.mail) / 6 * 1000) / 10,
    reachability: { value: spec.reach, systemValue: spec.reach, reason: spec.reach === 'PUBLIC' ? 'Resolves on the public internet' : 'Only resolves on the GC network' },
    nextSteps: { web: step(D.WEB_PHASES, spec.web), email: step(D.MAIL_PHASES, spec.mail) },
    assets: (args) => connection(comps(), args),
    components: (args) => connection(comps(), args),
    riskScore: spec.risk,
  };
}

function orgObject(o) {
  return {
    __typename: 'Organization', id: o.id, acronym: o.acronym, name: o.name, slug: o.slug, verified: o.verified,
    isAgentOfParliament: o.isAgentOfParliament, domainCount: o.domainCount,
    candidates: (args) => {
      const f = args.filters || {};
      const rows = D.CANDIDATES.filter((c) => !reviewedClaims.has(claimId(c.domain))
        && (f.minConfidence == null || c.confidence >= f.minConfidence)
        && (!f.search || c.domain.includes(f.search.toLowerCase()))
        && (!f.source || c.source === f.source));
      return connection(rows.map((c) => claimObject(c, o)), args);
    },
  };
}

// ───────── untrusted-CA list (work item 2.25) ─────────
const caState = new Map(D.UNTRUSTED_CAS.map((c) => [c.caId, { ...c, evidence: c.evidence.map((r) => ({ ...r })) }]));
let listVersion = D.UNTRUSTED_LIST_VERSION;
const normalizeDn = (v) => String(v).trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Matches one stored certificate chain against the active list entries. Case-insensitive, whitespace-normalised,
 * exact on the O= value, over every certificate in the chain. An issuer match wins over a subject-only match.
 */
function matchUntrustedCa(cert) {
  const hits = [];
  for (const ca of caState.values()) {
    if (ca.status !== 'ACTIVE') continue;
    for (const [position, issuerO, subjectO] of cert.chain) {
      for (const rule of ca.evidence) {
        const want = normalizeDn(rule.value);
        if (rule.field !== 'SUBJECT' && normalizeDn(issuerO) === want) hits.push({ ca, field: 'ISSUER', value: issuerO, position });
        else if (rule.field !== 'ISSUER' && normalizeDn(subjectO) === want) hits.push({ ca, field: 'SUBJECT', value: subjectO, position });
      }
    }
  }
  return hits.find((h) => h.field === 'ISSUER') || hits[0] || null;
}

function untrustedCaObject(ca) {
  const matching = () => D.CERTIFICATES.filter((c) => { const m = matchUntrustedCa(c); return m && m.ca.caId === ca.caId; });
  return {
    __typename: 'UntrustedCa', id: `untrusted-ca-${ca.caId}`, caId: ca.caId, name: ca.nameEn, nameEn: ca.nameEn, nameFr: ca.nameFr,
    evidence: ca.evidence.map((r) => ({ __typename: 'UntrustedCaEvidenceRule', ...r })), reason: ca.reason, referenceUrl: ca.referenceUrl,
    status: ca.status, version: ca.version, addedBy: ca.addedBy, addedAt: ca.addedAt, retiredAt: ca.retiredAt,
    matchingCertificates: (args) => connection(matching().map(certificateObject), args),
    matchingCertificateCount: () => matching().length,
    affectedDomainCount: () => new Set(matching().flatMap((c) => c.domains)).size,
  };
}

function untrustedMatchObject(cert) {
  const m = matchUntrustedCa(cert);
  return m && {
    __typename: 'UntrustedCaMatch', caId: m.ca.caId, ca: untrustedCaObject(m.ca), matchedField: m.field, matchedValue: m.value, chainPosition: m.position, listVersion,
  };
}

function certificateObject(c) {
  return {
    __typename: 'CertificateAsset', id: `certificate-${c.fingerprint.slice(0, 8)}`, assetType: 'CERTIFICATE', key: c.fingerprint, fingerprint: c.fingerprint,
    issuer: `O=${c.chain[0][1]}`, subject: `O=${c.chain[0][2]}`, notAfter: c.notAfter, sans: c.domains,
    domains: (args) => connection(c.domains.map(domainObject), args),
    untrustedCa: () => untrustedMatchObject(c),
  };
}

function claimObject(c, org) {
  return {
    __typename: 'Claim', id: claimId(c.domain), organization: orgObject(org), domain: domainObject(c.domain),
    confirmation: 'CANDIDATE', scope: 'IN_SCOPE', discovery: { source: c.source, confidence: c.confidence, firstSeen: isoDaysAgo(3) },
  };
}

function findingObject(f) {
  const d = D.DOMAINS.find((x) => x.domain === f.domain);
  return {
    __typename: 'Finding', id: f.id, findingKey: `${f.domain}:${f.type.toLowerCase()}`, category: f.category, source: f.source, detector: f.detector,
    type: f.type, title: f.title, severity: f.sev, confidence: f.conf, status: f.status, riskScore: f.risk,
    domain: domainObject(d || f.domain), evidence: { host: f.domain, proof: f.proof, untrustedCertificate: f.untrustedCertificate ? { __typename: 'UntrustedCertificateEvidence', ...f.untrustedCertificate, ca: untrustedCaObject(caState.get(f.untrustedCertificate.caId)) } : null }, cve: f.cve || null,
    enrichment: { kev: Boolean(f.kev), epss: f.epss ?? 0.02 },
  };
}

function scorecardObject(o) {
  const pct = (x) => Math.round(x * 10) / 10;
  return {
    __typename: 'OrgScorecard', organization: orgObject(o), date: '2026-12-01', webCompliantPercentage: o.web, emailCompliantPercentage: o.email,
    controls: ['HTTPS', 'HSTS', 'TLS', 'Certificates', 'SPF', 'DKIM', 'DMARC'].map((control, i) => ({ control, passPercentage: pct(Math.min(99.9, o.web + ((i * 7) % 15) - 6)) })),
    webPhaseMix: D.WEB_PHASES.map((step, i) => ({ step, count: [3, 4, 6, 8][i], percentage: [14.3, 19.0, 28.6, 38.1][i] })),
    domainsByReachability: [{ reachability: 'PUBLIC', count: Math.max(1, o.domainCount - 1) }, { reachability: 'INTERNAL', count: 1 }],
  };
}

const ROLE_MAP = { super_admin: 'SUPER_ADMIN', gc_viewer: 'GC_VIEWER', org_admin: 'ADMIN', org_user: 'USER' };
function personalUser(role) {
  const orgs = role === 'super_admin' ? D.ORGS : role === 'gc_viewer' ? [] : D.ORGS.slice(0, 2);
  return {
    __typename: 'PersonalUser', id: 'user-1001', userName: `${role.replace('_', '.')}@hc-sc.gc.ca`, displayName: 'Mock Tester', insideUser: true,
    isSuperAdmin: role === 'super_admin', isGcViewer: role === 'gc_viewer',
    orgRoles: orgs.map((o, i) => ({ organization: orgObject(o), role: role === 'super_admin' ? 'OWNER' : ROLE_MAP[role], riskAuthority: i === 0 && role === 'org_admin' })),
  };
}

// ───────── filters ─────────
const SEVERITY_RANK = { INFO: 0, LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
function matchesFindingFilter(f, flt) {
  if (!flt) return true;
  const inList = (list, v) => !list || list.length === 0 || list.includes(v);
  const reach = (D.DOMAINS.find((d) => d.domain === f.domain) || { reach: 'PUBLIC' }).reach;
  return (!flt.category || f.category === flt.category)
    && inList(flt.statuses, f.status) && inList(flt.severities, f.sev) && inList(flt.types, f.type)
    && inList(flt.sources, f.source) && inList(flt.detectors, f.detector)
    && (!flt.reachability || reach === flt.reachability)
    && (flt.kev == null || Boolean(f.kev) === flt.kev);
}

function sortFindings(rows, orderBy) {
  const { field = 'RISK_SCORE', direction = 'DESC' } = orderBy || {};
  const key = { RISK_SCORE: (f) => f.risk, SEVERITY: (f) => SEVERITY_RANK[f.sev], DOMAIN: (f) => f.domain, STATUS: (f) => f.status, EPSS: (f) => f.epss ?? 0 }[field];
  if (!key) return rows;
  const sign = direction === 'ASC' ? 1 : -1;
  return [...rows].sort((a, b) => (key(a) > key(b) ? sign : key(a) < key(b) ? -sign : 0));
}

const parseVersion = (v) => v.split('.').map(Number);
function compareVersions(a, b) {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}
/** True when `version` satisfies every comparator in `range`, e.g. "< 8.2.20" or ">= 1.18.0, < 1.26.2". */
function satisfiesRange(version, range) {
  const checks = [...String(range).matchAll(/(<=|>=|<|>|=)\s*(\d+(?:\.\d+)*)/g)];
  if (checks.length === 0) return true;
  return checks.every(([, op, v]) => {
    const c = compareVersions(version, v);
    return { '<': c < 0, '<=': c <= 0, '>': c > 0, '>=': c >= 0, '=': c === 0 }[op];
  });
}

// ───────── field-level mocks: "Parent.field" → (source, args, ctx, info) ─────────
const FIELD_MOCKS = {
  'Query.findMe': (_s, _a, ctx) => personalUser(ctx.role),
  'Query.isUserSuperAdmin': (_s, _a, ctx) => ctx.role === 'super_admin',
  'Query.findDomainByDomain': (_s, a) => domainObject(a.domain),
  'Query.findMyDomains': (_s, a) => connection(D.DOMAINS.filter((d) => !a.search || d.domain.includes(a.search.toLowerCase())).map(domainObject), a),
  'Query.findMyOrganizations': (_s, a) => connection(D.ORGS
    .filter((o) => (!a.search || o.name.toLowerCase().includes(a.search.toLowerCase()) || o.acronym.toLowerCase() === a.search.toLowerCase()) && (a.isVerified == null || o.verified === a.isVerified))
    .map(orgObject), a),
  'Query.findOrganizationBySlug': (_s, a) => { const o = D.ORGS.find((x) => x.slug === a.orgSlug); return o ? orgObject(o) : null; },
  'Query.findings': (_s, a) => connection(sortFindings([...findingState.values()].filter((f) => matchesFindingFilter(f, a.filters)), a.orderBy).map(findingObject), a),
  'Query.myQueue': (_s, a) => connection(sortFindings([...findingState.values()].filter((f) => ['OPEN', 'IN_PROGRESS'].includes(f.status) && matchesFindingFilter(f, a.filters)), a.orderBy).map(findingObject), a),
  'Query.untrustedCas': (_s, a) => {
    const rows = [...caState.values()].filter((c) => !a.status || c.status === a.status);
    const { field = 'ADDED_AT', direction = 'DESC' } = a.orderBy || {};
    const key = { NAME: (c) => c.nameEn, ADDED_AT: (c) => c.addedAt, STATUS: (c) => c.status }[field];
    const sign = direction === 'ASC' ? 1 : -1;
    rows.sort((x, y) => (key(x) > key(y) ? sign : key(x) < key(y) ? -sign : 0));
    return { ...connection(rows.map(untrustedCaObject), a), listVersion };
  },
  'Query.untrustedCa': (_s, a) => { const ca = caState.get(a.caId); return ca ? untrustedCaObject(ca) : null; },
  'Query.certificates': (_s, a) => connection(D.CERTIFICATES.filter((c) => {
    const match = matchUntrustedCa(c);
    return (a.untrusted == null || Boolean(match) === a.untrusted)
      && (!a.caId || (match && match.ca.caId === a.caId))
      && (!a.issuer || c.chain[0][1].toLowerCase().includes(a.issuer.toLowerCase()))
      && (!a.expiresBefore || c.notAfter < a.expiresBefore);
  }).map(certificateObject), a),
  'Query.components': (_s, a) => connection(D.COMPONENTS.map(componentObject), a),
  'Query.patchList': (_s, a) => {
    const advisory = a.advisoryId ? D.ADVISORIES.find((x) => x.advisoryId === a.advisoryId) : null;
    const rows = D.COMPONENTS.filter((c) => {
      const org = orgOfDomain(c.domain);
      if (a.scope && a.scope.level === 'ORGANIZATION' && a.scope.orgId && org.id !== a.scope.orgId) return false;
      if (a.product && !c.product.toLowerCase().includes(a.product.toLowerCase())) return false;
      if (a.versionRange && !satisfiesRange(c.version, a.versionRange)) return false;
      if (a.advisoryId) return Boolean(advisory) && advisory.products.some((p) => p.product === c.product && satisfiesRange(c.version, p.versionRange));
      return true;
    });
    return connection(rows.map((c, i) => {
      const d = D.DOMAINS.find((x) => x.domain === c.domain);
      return {
        __typename: 'PatchListEntry', domain: domainObject(c.domain), organization: orgObject(orgOfDomain(c.domain)),
        owner: { contactName: d ? d.owner : 'Web Services', contactEmail: `${(d ? d.owner : 'web.services').toLowerCase().replace(/[^a-z]+/g, '.')}@hc-sc.gc.ca` },
        criticality: `TIER_${(i % 3) + 1}`, reachability: d ? d.reach : 'PUBLIC', component: componentObject(c), lastSeen: isoDaysAgo(i * 0.5),
      };
    }), a);
  },
  'Query.advisories': (_s, a) => D.ADVISORIES.filter((x) => a.active == null || x.active === a.active).map((x) => ({ __typename: 'Advisory', id: `advisory-${x.advisoryId}`, ...x })),
  'Query.activeBanners': () => [{ __typename: 'Banner', id: 'banner-1', message: 'CCCS alert AL26-026: PHP versions before 8.2.20 are affected.', messageEn: 'CCCS alert AL26-026: PHP versions before 8.2.20 are affected. Check the patch list for your domains.', messageFr: 'Alerte AL26-026 du CCC : les versions de PHP antérieures à 8.2.20 sont touchées.', startsAt: '2026-11-14T00:00:00.000Z', endsAt: '2026-12-14T00:00:00.000Z' }],
  'Query.gcSummary': () => ({
    __typename: 'GcSummary', date: '2026-12-01', webCompliantPercentage: 71.4, emailCompliantPercentage: 83.2,
    controls: [['HTTPS', 96.2], ['HSTS', 81.5], ['TLS', 74.9], ['Certificates', 93.0], ['SPF', 88.7], ['DKIM', 79.4], ['DMARC', 85.1]].map(([control, passPercentage]) => ({ control, passPercentage })),
    webPhaseMix: D.WEB_PHASES.map((step, i) => ({ step, count: [41, 128, 212, 97][i], percentage: [8.6, 26.8, 44.4, 20.3][i] })),
    domainsByReachability: [{ reachability: 'PUBLIC', count: 389 }, { reachability: 'INTERNAL', count: 89 }],
  }),
  'Query.gcScorecards': (_s, a) => connection(D.ORGS.filter((o) => !(a.excludeAgentsOfParliament && o.isAgentOfParliament)).map(scorecardObject), a),
  'Query.platformHealth': () => ({
    __typename: 'PlatformHealth', generatedAt: new Date(BASE_TIME).toISOString(),
    scanners: D.SCANNERS.map((s, i) => ({ ...s, lastRunAt: isoDaysAgo(0.01 * (i + 1)), lastSuccessAt: isoDaysAgo(0.02 * (i + 1) + (s.failureCount24h > 5 ? 0.5 : 0)) })),
    sourceIngests: [{ partner: 'CCCS', lastSuccessAt: isoDaysAgo(0.2) }, { partner: 'SSC', lastSuccessAt: isoDaysAgo(1.1) }],
  }),
};

// Stateful mutations. Each returns the *success* member of the result union.
const MUTATION_MOCKS = {
  updateFindingStatus: (input) => {
    const updated = input.findingIds.map((id) => { const f = findingState.get(id); if (f) f.status = input.status; return f; }).filter(Boolean);
    return { result: { __typename: 'FindingBulkResult', status: `UPDATED_${updated.length}`, findings: updated.map(findingObject) } };
  },
  createUntrustedCa: (input) => {
    const caId = `UCA-${String(caState.size + 1).padStart(4, '0')}`;
    const ca = {
      caId, nameEn: input.nameEn, nameFr: input.nameFr, evidence: input.evidence.map((r) => ({ field: r.field, attribute: r.attribute || 'O', value: r.value })),
      reason: input.reason, referenceUrl: input.referenceUrl || null, status: 'ACTIVE', version: 1, addedBy: 'Mock Tester', addedAt: new Date(BASE_TIME).toISOString(), retiredAt: null,
    };
    caState.set(caId, ca); listVersion += 1;
    return { result: untrustedCaObject(ca) };
  },
  updateUntrustedCa: (input) => {
    const ca = caState.get(input.caId);
    if (!ca) return { result: { __typename: 'PlatformError', code: 404, description: `No untrusted CA ${input.caId}` } };
    for (const key of ['nameEn', 'nameFr', 'reason', 'referenceUrl']) if (input[key] != null) ca[key] = input[key];
    if (input.evidence) ca.evidence = input.evidence.map((r) => ({ field: r.field, attribute: r.attribute || 'O', value: r.value }));
    ca.version += 1; listVersion += 1;
    return { result: untrustedCaObject(ca) };
  },
  retireUntrustedCa: (input) => {
    const ca = caState.get(input.caId);
    if (!ca) return { result: { __typename: 'PlatformError', code: 404, description: `No untrusted CA ${input.caId}` } };
    Object.assign(ca, { status: 'RETIRED', retiredAt: new Date(BASE_TIME).toISOString(), version: ca.version + 1 }); listVersion += 1;
    return { result: untrustedCaObject(ca) };
  },
  reviewCandidates: (input) => {
    input.claimIds.forEach((id) => reviewedClaims.add(id));
    const rows = input.claimIds.map((id) => D.CANDIDATES.find((c) => claimId(c.domain) === id)).filter(Boolean);
    return { result: { __typename: 'CandidateReviewResult', status: input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', claims: rows.map((c) => ({ ...claimObject(c, D.ORGS[0]), confirmation: input.decision === 'APPROVE' ? 'CONFIRMED' : 'REJECTED' })) } };
  },
};

// ───────── type-level mocks: used wherever the generic mocker builds that type ─────────
const pick = (list, i) => list[i % list.length];
const TYPE_MOCKS = {
  Organization: (i) => orgObject(pick(D.ORGS, i)),
  Domain: (i) => domainObject(pick(D.DOMAINS, i)),
  Finding: (i) => findingObject(pick([...findingState.values()], i)),
  ComponentAsset: (i) => componentObject(pick(D.COMPONENTS, i)),
  CertificateAsset: (i) => certificateObject(pick(D.CERTIFICATES, i)),
  UntrustedCa: (i) => untrustedCaObject(pick([...caState.values()], i)),
  Advisory: (i) => { const x = pick(D.ADVISORIES, i); return { id: `advisory-${x.advisoryId}`, ...x }; },
  SharedUser: (i) => ({ id: `user-${1001 + (i % 5)}`, displayName: pick(['A. Singh', 'M. Tremblay', 'J. Roy', 'K. Nguyen', 'P. Leblanc'], i), userName: `${pick(['a.singh', 'm.tremblay', 'j.roy', 'k.nguyen', 'p.leblanc'], i)}@hc-sc.gc.ca` }),
  Claim: (i) => claimObject(pick(D.CANDIDATES, i), D.ORGS[0]),
  PageInfo: () => ({ hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null }),
};

// ───────── generic generation ─────────
const PEOPLE = ['A. Singh', 'M. Tremblay', 'J. Roy', 'K. Nguyen', 'P. Leblanc'];
const STRING_RULES = [
  [/email|username/, (g) => `${pick(['a.singh', 'm.tremblay', 'j.roy', 'k.nguyen'], g.h)}@hc-sc.gc.ca`],
  [/^(display)?name$|owner|contactname|reviewedby/, (g) => pick(PEOPLE, g.h)],
  [/url|link|endpoint/, (g) => `https://${pick(D.DOMAINS, g.h).domain}/`],
  [/domain|host/, (g) => pick(D.DOMAINS, g.h).domain],
  [/title|message|description|reason|summary|proof|evidence/, (g) => `Mock ${g.fieldName} ${g.h % 1000}`],
  [/status/, () => 'OK'],
  [/cursor/, (g) => encodeCursor(g.h % 100)],
];

function genScalar(name, g) {
  const r = prng(g.h);
  const f = (g.fieldName || '').toLowerCase();
  switch (name) {
    case 'ID': return `${g.fieldName || 'id'}-${g.h % 100000}`;
    case 'String': {
      const rule = STRING_RULES.find(([re]) => re.test(f));
      return rule ? rule[1](g) : `${g.fieldName || 'value'}-${g.h % 1000}`;
    }
    case 'Int': return /port/.test(f) ? 443 : Math.floor(r() * (/count|total|depth|queue/.test(f) ? 50 : 100));
    case 'Float': {
      if (/epss|confidence|percentile|ratio/.test(f)) return Math.round(r() * 100) / 100;
      if (/percent|score/.test(f)) return Math.round((40 + r() * 59.9) * 10) / 10;
      return Math.round(r() * 1000) / 10;
    }
    case 'Boolean': return r() < 0.5;
    case 'DateTime': return isoDaysAgo(r() * 30);
    case 'Date': return isoDaysAgo(r() * 30).slice(0, 10);
    case 'Year': return 2026;
    case 'DomainScalar': return pick(D.DOMAINS, g.h).domain;
    case 'Slug': return pick(D.ORGS, g.h).slug;
    case 'Acronym': return pick(D.ORGS, g.h).acronym;
    case 'CveID': return g.idx === 0 ? 'CVE-2024-4577' : `CVE-2024-${3000 + (g.h % 6000)}`;
    case 'EmailAddress': return `${pick(['a.singh', 'm.tremblay', 'j.roy'], g.h)}@hc-sc.gc.ca`;
    case 'IP': return `198.51.100.${g.h % 254 + 1}`;
    case 'JSONObject': return { mock: true, seed: g.h % 1000 };
    case 'FilterValue': return 'mock';
    default: return `${name}-${g.h % 1000}`;
  }
}

function makeGenerator(schema) {
  const isConnection = (type) => isObjectType(type) && type.name.endsWith('Connection') && type.getFields().edges && type.getFields().pageInfo;

  function pickConcrete(type, g) {
    const all = schema.getPossibleTypes(type);
    const wantError = g.ctx.mockError || g.ctx.forbidden;
    const isErr = (t) => t.name.endsWith('Error');
    const success = all.filter((t) => !isErr(t));
    const errors = all.filter(isErr);
    const pool = wantError && errors.length ? errors : success.length ? success : all;
    return pool[(g.h + g.idx) % pool.length];
  }

  function genObject(type, g) {
    const base = { __typename: type.name };
    if (TYPE_MOCKS[type.name]) return { ...base, ...TYPE_MOCKS[type.name](g.idx, g) };
    if (type.name.endsWith('Error')) return { ...base, code: g.ctx.forbidden ? 403 : 400, description: g.ctx.forbidden ? `Forbidden for role ${g.ctx.role}` : 'Mock error (x-mock-error: true)' };
    return base;
  }

  function genValue(type, g) {
    if (isNonNullType(type)) return genValue(type.ofType, g);
    if (isListType(type)) return Array.from({ length: LIST_LENGTH }, (_, i) => genValue(type.ofType, { ...g, idx: i, h: mix(g.h, i + 1) }));
    if (isScalarType(type)) return genScalar(type.name, g);
    if (isEnumType(type)) { const v = type.getValues(); return v[(g.h + g.idx) % v.length].name; }
    if (isAbstractType(type)) return genObject(pickConcrete(type, g), g);
    if (isConnection(type)) return genConnection(type, g, {});
    return genObject(type, g);
  }

  function genConnection(type, g, args) {
    const nodeType = getNamedType(type.getFields().edges.type).getFields().node.type;
    const items = Array.from({ length: CONNECTION_TOTAL }, (_, i) => genValue(nodeType, { ...g, idx: i, h: mix(g.h, i + 100), fieldName: 'node' }));
    return connection(items, args);
  }

  return { genValue, genConnection, isConnection };
}

// ───────── wiring ─────────
const isError = (t) => t.name.endsWith('Error');

/** Returns a payload for a mutation field, enforcing the simple role check. */
function mockMutation(schema, info, args, ctx) {
  const payloadType = getNamedType(info.returnType);
  const input = args.input || {};
  if (ctx.role === 'gc_viewer') {
    const hasErrorUnion = Object.values(payloadType.getFields()).some((f) => isUnionType(getNamedType(f.type)) && schema.getPossibleTypes(getNamedType(f.type)).some(isError));
    if (!hasErrorUnion) throw new GraphQLError('Forbidden: role gc_viewer is read-only', { extensions: { code: 'FORBIDDEN' } });
    ctx.forbidden = true;
  }
  const payload = { __typename: payloadType.name };
  for (const name of Object.keys(payloadType.getFields())) {
    if (name === 'clientMutationId') payload.clientMutationId = input.clientMutationId ?? null;
    else if (name in input && isScalarType(getNamedType(payloadType.getFields()[name].type))) payload[name] = input[name];
  }
  const custom = MUTATION_MOCKS[info.fieldName];
  return custom && !ctx.forbidden && !ctx.mockError ? { ...payload, ...custom(input) } : payload;
}

/** Installs the mock resolvers on `schema` in place and returns it. */
function applyMocks(schema, { seed = 'tracker' } = {}) {
  const gen = makeGenerator(schema);

  function resolve(source, args, ctx, info) {
    const parent = info.parentType.name;
    const field = info.fieldName;
    if (source && Object.prototype.hasOwnProperty.call(source, field)) {
      const v = source[field];
      return typeof v === 'function' ? v(args, ctx, info) : v;
    }
    if (parent === 'Mutation') return mockMutation(schema, info, args, ctx);
    const fieldMock = FIELD_MOCKS[`${parent}.${field}`];
    if (fieldMock) return fieldMock(source, args, ctx, info);
    const path = [];
    for (let p = info.path; p; p = p.prev) path.unshift(p.key);
    const g = { h: hash(`${seed}:${path.join('.')}`), idx: typeof path[path.length - 2] === 'number' ? path[path.length - 2] : 0, ctx, fieldName: field };
    const named = getNamedType(info.returnType);
    if (gen.isConnection(named) && !isListType(info.returnType)) return gen.genConnection(named, g, args);
    return gen.genValue(info.returnType, g);
  }

  const typeMap = schema.getTypeMap();
  for (const type of Object.values(typeMap)) {
    if (isIntrospectionType(type)) continue;
    if (isObjectType(type) && type.name !== 'Subscription') {
      for (const f of Object.values(type.getFields())) f.resolve = resolve;
    }
    if (isInterfaceType(type) || isUnionType(type)) {
      type.resolveType = (value, ctx) => {
        if (!value || !value.__typename) throw new GraphQLError(`Mock value for ${type.name} has no __typename`);
        return value.__typename;
      };
    }
  }
  return schema;
}

module.exports = { applyMocks, connection, satisfiesRange };
