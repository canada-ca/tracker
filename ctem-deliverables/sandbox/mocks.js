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

const BASE_TIME = Date.parse('2026-12-15T14:00:00.000Z');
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
// Other organizations' web domains (component rollup, 1.9) map explicitly; the rest follow the HC / PHAC rule.
const DOMAIN_ORGS = new Map(D.OTHER_WEB_DOMAINS.map((x) => [x.domain, x.org]));
const orgOfDomain = (name) => (DOMAIN_ORGS.has(name) ? D.ORGS.find((o) => o.id === DOMAIN_ORGS.get(name))
  : name.endsWith('canada.ca') && !name.includes('hc-sc') ? D.ORGS[1] : D.ORGS[0]);
const isoDaysAgo = (days) => new Date(BASE_TIME - days * DAY).toISOString();
const claimId = (domain) => `claim-${domain}`;
const reviewedClaims = new Set();
const findingState = new Map(D.FINDINGS.map((f) => [f.id, { ...f }]));
const tbsState = new Map(D.TBS_REVIEWS.map((r) => [r.id, { ...r }]));
const dueOverrides = new Map();
const primaryEmailDomains = new Map(D.ORGS.map((o) => [o.id, o.primaryEmailDomain || null]));
const TODAY = new Date(BASE_TIME).toISOString().slice(0, 10);
const HOUR = 3600000;
// Provisional VMG Table C.6 targets (4.2): Critical 48 hours, High 14 days, Medium 30 days, Low 90 days.
const SLA_HOURS = { CRITICAL: 48, HIGH: 14 * 24, MEDIUM: 30 * 24, LOW: 90 * 24, INFO: 90 * 24 };
// Roles that hold org:sensitive in the mock. org_user does not, so restricted findings are hidden from it.
const SENSITIVE_ROLES = new Set(['super_admin', 'gc_viewer', 'gc_reviewer', 'org_admin']);
const REVIEW_ROLES = new Set(['super_admin', 'gc_reviewer']);

const OPEN = ['OPEN', 'IN_PROGRESS'];
// The signed-in mock user (findMe) for every role that has organizations.
const ME = 'user-1001';
const ME_NAME = 'Mock Tester';
const GC_ROLES = new Set(['gc_viewer', 'gc_reviewer']);
// Mutations that need org:admin (1.11 teams, 4.2 assignment): org_user is refused as well as gc_viewer.
const ORG_ADMIN_MUTATIONS = new Set(['createTeam', 'updateTeam', 'deleteTeam', 'setTeamMembers', 'assignFindings']);
// Mutations every signed-in user may call, including gc_viewer.
const SELF_SERVICE_MUTATIONS = new Set(['updateUserPreferences']);

const userById = (id) => D.USERS.find((u) => u.id === id);
const userByName = (name) => D.USERS.find((u) => u.name === name);
function sharedUser(name) {
  const u = userByName(name);
  if (u) return { __typename: 'SharedUser', id: u.id, displayName: u.name, userName: u.email };
  return { __typename: 'SharedUser', id: `user-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`, displayName: name, userName: `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@hc-sc.gc.ca` };
}
const guidanceEntry = (tagId) => D.GUIDANCE.find((g) => g.tagId === tagId);
const isFrench = (ctx) => Boolean(ctx && ctx.language === 'FRENCH');

// ───────── teams (1.11) and preferences (0.8) ─────────
const teamState = new Map(D.TEAMS.map((t) => [t.id, { ...t, members: [...t.members] }]));
const domainTeams = new Map(D.DOMAINS.map((d) => [d.domain, d.team]));
const DEFAULT_PREFS = { colorMode: 'SYSTEM', viewMode: 'TABBED', density: 'COMFORTABLE', showTechnical: false, newCritical: true, assignedToMe: true, slaBreach: true, changesDigest: false };
const prefsState = new Map();
const prefsFor = (role) => { if (!prefsState.has(role)) prefsState.set(role, { ...DEFAULT_PREFS }); return prefsState.get(role); };
const prefsObject = (p) => ({
  __typename: 'UserPreferences', colorMode: p.colorMode, viewMode: p.viewMode, density: p.density, showTechnical: p.showTechnical,
  notifications: { __typename: 'NotificationPreferences', newCritical: p.newCritical, assignedToMe: p.assignedToMe, slaBreach: p.slaBreach },
});
/** Team IDs the signed-in mock user belongs to. gc_viewer and gc_reviewer hold no affiliations, so none. */
const myTeamIds = (ctx) => (ctx && !GC_ROLES.has(ctx.role) ? [...teamState.values()].filter((t) => t.members.includes(ME)).map((t) => t.id) : []);
const teamOf = (id) => (id && teamState.has(id) ? teamObject(teamState.get(id)) : null);

function teamObject(t) {
  const org = D.ORGS.find((o) => o.id === t.org);
  return {
    __typename: 'Team', id: t.id, organization: () => orgObject(org), name: t.name, description: t.description, contactEmail: t.contactEmail,
    members: (args) => connection(t.members.map(userById).filter((u) => u && (!args.search || u.name.toLowerCase().includes(args.search.toLowerCase()) || u.email.includes(args.search.toLowerCase()))).map((u) => affiliationObject(u, org)), args),
    memberCount: () => t.members.length,
    domainCount: () => [...domainTeams.values()].filter((x) => x === t.id).length,
    openFindingCount: () => [...findingState.values()].filter((f) => f.team === t.id && OPEN.includes(f.status)).length,
    nextSteps: (args, ctx) => nextStepConnection(org, { ...args, teamId: t.id }, ctx),
    summary: () => teamSummaryObject(org, t.id),
    createdBy: sharedUser(t.createdBy), createdAt: isoDaysAgo(t.createdDays),
  };
}

function affiliationObject(u, org) {
  return {
    __typename: 'Affiliation', id: `affiliation-${u.id}-${org.id}`, permission: u.id === 'user-p-leblanc' ? 'ADMIN' : 'USER', riskAuthority: u.id === 'user-p-leblanc', execAccess: false,
    user: sharedUser(u.name), organization: () => orgObject(org),
    teams: () => [...teamState.values()].filter((t) => t.org === org.id && t.members.includes(u.id)).map(teamObject),
  };
}

/** Assignee {user, team, source}. Null when nothing is assigned. */
function assigneeObject(f, { withSource = true } = {}) {
  if (!f.team && !f.assignee) return null;
  const operator = withSource && f.assignSource === 'OPERATOR';
  return {
    __typename: 'Assignee', user: f.assignee ? sharedUser(f.assignee) : null, team: teamOf(f.team), source: withSource ? f.assignSource || null : null,
    assignedBy: operator ? sharedUser(f.assignedBy || 'P. Leblanc') : null, assignedAt: withSource ? (f.assignedAt || isoDaysAgo(f.assignSource === 'SYSTEM' ? (f.firstSeenDays ?? 10) : 2)) : null,
  };
}

/** Due date and SLA state of a finding in one organization's overlay (4.2). */
function slaOf(f, org = orgOfDomain(f.domain)) {
  const firstSeen = isoDaysAgo(f.firstSeenDays ?? 10);
  const slaDue = new Date(Date.parse(firstSeen) + SLA_HOURS[f.sev] * HOUR).toISOString();
  const override = dueOverrides.get(`${f.id}:${org.id}`) || null;
  const due = override ? override.date : slaDue;
  const left = Date.parse(due) - BASE_TIME;
  return { due, override, state: left < 0 ? 'BREACHED' : left < 3 * 24 * HOUR ? 'DUE_SOON' : 'ON_TRACK' };
}

function teamSummaryObject(org, teamId) {
  const rows = [...findingState.values()].filter((f) => orgOfDomain(f.domain).id === org.id && (f.team || null) === teamId);
  const open = rows.filter((f) => OPEN.includes(f.status));
  const breached = open.filter((f) => slaOf(f, org).state === 'BREACHED').length;
  return {
    __typename: 'TeamSummary', team: teamOf(teamId), openCount: open.length,
    gcComplianceOpenCount: open.filter((f) => f.category === 'GC_COMPLIANCE').length, threatExposureOpenCount: open.filter((f) => f.category === 'THREAT_EXPOSURE').length,
    openBySeverity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((severity) => ({ severity, count: open.filter((f) => f.sev === severity).length })),
    breachedCount: breached,
    // Mock approximation: the share of open findings not past due. The real SLA % is over findings resolved in the period (5.1).
    slaCompliancePercentage: open.length ? Math.round((1 - breached / open.length) * 1000) / 10 : 100,
  };
}

// ───────── grouped next steps (1.8, B3) ─────────
const SLA_RANK = { ON_TRACK: 0, DUE_SOON: 1, BREACHED: 2 };
const roadmapPhases = (roadmap) => (roadmap === 'WEB' ? D.WEB_PHASES : D.MAIL_PHASES);
const blockersOn = (domain, roadmap) => [...findingState.values()].filter((f) => f.domain === domain && OPEN.includes(f.status) && f.category === 'GC_COMPLIANCE' && ((guidanceEntry(f.guidanceTag) || {}).roadmap || [])[0] === roadmap);

/**
 * Mock impact: a domain becomes fully compliant when it sits one step short and this tag is its only open blocker on
 * that roadmap; it advances a step when the tag blocks its next step and every other blocker is for a later step.
 */
function roadmapImpact(entry, domains, total) {
  const out = { __typename: 'NextStepImpact', complianceGain: 0, webCompliantDomains: 0, emailCompliantDomains: 0, domainsAdvancingStep: 0 };
  if (!entry || !entry.roadmap) return out;
  const [roadmap, step] = entry.roadmap;
  const phases = roadmapPhases(roadmap);
  const stepIdx = phases.indexOf(step);
  const last = phases.length - 1;
  for (const name of domains) {
    const spec = D.DOMAINS.find((d) => d.domain === name);
    if (!spec) continue;
    const idx = roadmap === 'WEB' ? spec.web : spec.mail;
    if (idx >= last) continue;
    const others = blockersOn(name, roadmap).filter((f) => f.guidanceTag !== entry.tagId);
    if (others.length === 0 && stepIdx === last && idx === last - 1) out[roadmap === 'WEB' ? 'webCompliantDomains' : 'emailCompliantDomains'] += 1;
    else if (stepIdx === idx + 1 && others.every((f) => phases.indexOf(guidanceEntry(f.guidanceTag).roadmap[1]) > stepIdx)) out.domainsAdvancingStep += 1;
  }
  out.complianceGain = Math.round(((out.webCompliantDomains + out.emailCompliantDomains) / total) * 1000) / 10;
  return out;
}

/** Groups open findings by guidance entry (and subject, for threat entries) and orders the actions. */
function nextStepList(org, args = {}, ctx) {
  const flt = { statuses: OPEN, category: args.category, reachability: args.reachability, teamId: args.teamId };
  const rows = [...findingState.values()].filter((f) => orgOfDomain(f.domain).id === org.id && (!args.domain || f.domain === args.domain) && matchesFindingFilter(f, flt, ctx));
  const groups = new Map();
  for (const f of rows) {
    const key = `${f.guidanceTag}|${f.category === 'THREAT_EXPOSURE' ? f.subject || '' : ''}`;
    groups.set(key, [...(groups.get(key) || []), f]);
  }
  const total = D.DOMAINS.filter((d) => orgOfDomain(d.domain).id === org.id).length || 1;
  const steps = [...groups.entries()].map(([key, fs]) => {
    const entry = guidanceEntry(fs[0].guidanceTag);
    const domains = [...new Set(fs.map((f) => f.domain))];
    const owners = new Map();
    for (const f of fs) { const k = `${f.assignee || ''}|${f.team || ''}`; owners.set(k, [...(owners.get(k) || []), f]); }
    const slas = fs.map((f) => slaOf(f, org));
    return {
      key: `${org.id}|${args.teamId || ''}|${key}`, entry, fs, domains, owners, impact: roadmapImpact(entry, domains, total),
      subject: fs[0].category === 'THREAT_EXPOSURE' ? fs[0].subject || null : null,
      due: slas.map((x) => x.due).sort()[0], sla: slas.map((x) => x.state).sort((a, b) => SLA_RANK[b] - SLA_RANK[a])[0],
      risk: Math.max(...fs.map((f) => f.risk)), sev: fs.map((f) => f.sev).sort((a, b) => SEVERITY_RANK[b] - SEVERITY_RANK[a])[0],
    };
  });
  const { field = 'IMPACT', direction = 'DESC' } = args.orderBy || {};
  const keys = {
    IMPACT: (x) => [x.impact.complianceGain, x.impact.domainsAdvancingStep, x.risk, x.fs.length],
    RISK_SCORE: (x) => [x.risk], FINDING_COUNT: (x) => [x.fs.length], DUE_DATE: (x) => [Date.parse(x.due)],
  }[field] || ((x) => [x.risk]);
  const sign = direction === 'ASC' ? 1 : -1;
  steps.sort((a, b) => {
    const [ka, kb] = [keys(a), keys(b)];
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] > kb[i] ? sign : -sign;
    return a.key < b.key ? -1 : 1;
  });
  return steps;
}

function nextStepTitle(st, ctx) {
  const plain = st.entry && st.entry.plain && st.entry.plain[isFrench(ctx) ? 'fr' : 'en'];
  const n = st.entry && st.entry.plain && st.entry.plain.countBy === 'findings' ? st.fs.length : st.domains.length;
  if (!plain) return `${st.entry ? st.entry.tagId : 'unknown'} (${n})`;
  return plain[n === 1 ? 3 : 4].replace('{n}', n).replace('{subject}', st.subject || '');
}

function nextStepObject(st, rank) {
  const first = st.fs[0];
  const sole = st.owners.size === 1 ? assigneeObject(first, { withSource: false }) : null;
  return {
    __typename: 'NextStep', key: st.key, rank, guidanceTag: (_a, ctx) => guidanceObject(st.entry, ctx), subject: st.subject,
    title: (_a, ctx) => nextStepTitle(st, ctx), category: first.category, severity: st.sev,
    findingCount: st.fs.length, domainCount: st.domains.length,
    domains: (a) => connection(st.domains.map(domainObject), a),
    findings: (a) => connection(sortFindings(st.fs, a.orderBy).map(findingObject), a),
    owner: sole,
    owners: [...st.owners.values()].map((list) => ({ __typename: 'NextStepOwnerCount', owner: assigneeObject(list[0], { withSource: false }) || { __typename: 'Assignee', user: null, team: null, source: null, assignedBy: null, assignedAt: null }, findingCount: list.length })),
    dueDate: st.due, slaState: st.sla, impact: st.impact, riskScore: st.risk,
  };
}

function nextStepConnection(org, args, ctx) {
  const steps = nextStepList(org, args, ctx);
  return { ...connection(steps.map((st, i) => nextStepObject(st, i + 1)), args), findingCount: steps.reduce((n, st) => n + st.fs.length, 0) };
}

/** One plain-language sentence for the asset header (B3 layer 1). */
function domainSummary(spec, ctx) {
  const fr = isFrench(ctx);
  const part = (roadmap, idx) => {
    const phases = roadmapPhases(roadmap);
    const web = roadmap === 'WEB';
    if (idx >= phases.length - 1) return fr ? (web ? 'le Web est entièrement conforme' : 'le courriel est entièrement conforme') : `${web ? 'web' : 'email'} is fully compliant`;
    const n = phases.length - 1 - idx;
    return fr ? `${n} étape${n > 1 ? 's' : ''} avant la pleine conformité ${web ? 'Web' : 'du courriel'}` : `${n} step${n === 1 ? '' : 's'} to full ${web ? 'web' : 'email'} compliance`;
  };
  const text = `${part('WEB', spec.web)}; ${part('EMAIL', spec.mail)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Domain filters: TEAM (filterValue a team ID, or none) and MAIL_TRANSPORT (filterValue a MailTransportStatusEnum
 * value, 2.26). Other categories are ignored.
 */
function matchesDomainFilters(spec, filters) {
  return (filters || []).every((flt) => {
    if (!flt) return true;
    let eq;
    if (flt.filterCategory === 'TEAM') eq = (domainTeams.get(spec.domain) || 'none') === String(flt.filterValue || 'none');
    else if (flt.filterCategory === 'MAIL_TRANSPORT') eq = mailEval(spec.domain).status === String(flt.filterValue);
    else return true;
    return flt.comparison === 'NOT_EQUAL' ? !eq : eq;
  });
}

function domainClaimObject(spec) {
  const org = orgOfDomain(spec.domain);
  const person = spec.owner ? userByName(spec.owner) : null;
  return {
    __typename: 'Claim', id: `claim-${org.id}-${spec.domain}`, organization: orgObject(org), domain: () => domainObject(spec),
    confirmation: 'CONFIRMED', scope: 'IN_SCOPE', ownerType: 'SELF', criticality: spec.risk >= 80 ? 'TIER_1' : spec.risk >= 50 ? 'TIER_2' : 'TIER_3',
    owner: () => ({
      __typename: 'ClaimOwner', user: person ? sharedUser(person.name) : null, team: teamOf(domainTeams.get(spec.domain)),
      contactName: person ? null : spec.owner || null, contactEmail: person || !spec.owner ? null : `${spec.owner.toLowerCase().replace(/[^a-z]+/g, '.')}@hc-sc.gc.ca`,
    }),
  };
}

/** Resolves a guidance catalogue entry in the reader's language (B1: by reference, at read time). */
function guidanceObject(entry, ctx) {
  if (!entry) return null;
  const lang = isFrench(ctx) ? 'fr' : 'en';
  const [tagName, guidance, nextSteps] = entry[lang];
  const [plainName, standardName, action] = entry.plain ? entry.plain[lang] : [tagName, null, null];
  const level = entry.level || null;
  return {
    __typename: 'GuidanceTag', id: `guidance-${entry.tagId}`, tagId: entry.tagId, kind: entry.kind, tagName, plainName, standardName, action, guidance, nextSteps,
    refLinks: [], refLinksTech: [], polarity: entry.polarity || (entry.kind === 'GUIDANCE_TAG' ? 'NEGATIVE' : null),
    requirement: entry.requirement || null, requirementLevel: level, effectiveLevel: level && entry.countsFrom > TODAY ? 'INFORMATIONAL' : level,
    countsFrom: entry.countsFrom || null, defaultSeverity: entry.defaultSeverity, control: entry.control || null,
    roadmapStep: entry.roadmap ? { roadmap: entry.roadmap[0], webStep: entry.roadmap[0] === 'WEB' ? entry.roadmap[1] : null, emailStep: entry.roadmap[0] === 'EMAIL' ? entry.roadmap[1] : null } : null,
    replacedBy: null, retiredAt: null, findingType: entry.findingType,
  };
}

// ───────── TBS review queue (1.3, 4.3) ─────────
const tbsFor = (pred) => [...tbsState.values()].find(pred) || null;
function tbsReviewObject(item) {
  if (!item) return null;
  return {
    __typename: 'TbsReview', state: item.state, item: () => tbsItemObject(item), submittedAt: isoDaysAgo(item.submittedDays),
    reviewedBy: item.reviewedBy ? sharedUser(item.reviewedBy) : null, reviewedAt: item.reviewedDays != null ? isoDaysAgo(item.reviewedDays) : null, reason: item.reviewReason || null,
  };
}
function tbsItemObject(item) {
  const org = D.ORGS.find((o) => o.id === item.org);
  return {
    __typename: 'TbsReviewItem', id: item.id, itemType: item.itemType, state: item.state, organization: orgObject(org), domain: domainObject(item.domain),
    finding: item.finding ? () => findingObject(findingState.get(item.finding)) : null, submittedBy: sharedUser(item.submittedBy), submittedAt: isoDaysAgo(item.submittedDays),
    departmentReason: item.reason, proposedChange: item.change, review: () => tbsReviewObject(item),
  };
}
function matchesTbsFilter(item, f = {}) {
  const states = f.states && f.states.length ? f.states : ['PENDING'];
  return states.includes(item.state) && (!f.itemTypes || !f.itemTypes.length || f.itemTypes.includes(item.itemType)) && (!f.orgId || item.org === f.orgId);
}

function componentObject(c) {
  const key = `${c.product}@${c.version}`;
  return {
    __typename: 'ComponentAsset', id: `component-${key.replace(/\s+/g, '-').toLowerCase()}`, assetType: 'COMPONENT', key,
    vendor: c.vendor, product: c.product, version: c.version, cpe: `cpe:2.3:a:${c.vendor.toLowerCase().replace(/\s+/g, '_')}:${c.product.toLowerCase().replace(/\s+/g, '_')}:${c.version}`,
    domainCount: D.COMPONENTS.filter((x) => x.product === c.product && x.version === c.version).length, endOfLife: c.product === 'Apache HTTP Server' && c.version === '2.4.54',
    category: (D.COMPONENT_PRODUCTS[c.product] || {}).category || null,
    supportStatus: null,
  };
}

// ───────── component rollup (1.9) ─────────
// In-scope web domains: the sample domains that answered a web scan in the last 180 days (old-clinics and print did
// not; see lastActiveAt), plus the other organizations' web domains. Only verified organizations count.
const isWebDomain = (spec) => !(spec.web === 0 && spec.mail === 0);
const rollupWebDomains = () => [
  ...D.DOMAINS.filter(isWebDomain).map((d) => ({ domain: d.domain, org: orgOfDomain(d.domain).id })),
  ...D.OTHER_WEB_DOMAINS,
].filter((w) => D.ORGS.find((o) => o.id === w.org).verified);
const pct1 = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0);

function rollupReading(top, gc, ctx) {
  if (!top) return null;
  const p = top.percentage;
  const [en, fr] = p >= 60 ? ['most', 'la plupart'] : p >= 47 ? ['about half', 'environ la moitié'] : p >= 40 ? ['almost half', 'près de la moitié'] : p >= 30 ? ['about a third', 'environ un tiers'] : p >= 20 ? ['about a quarter', 'environ un quart'] : p >= 10 ? ['about one in ten', 'environ un sur dix'] : ['a few', 'quelques-uns'];
  if (isFrench(ctx)) return `${top.name} est utilisé sur ${fr} ${gc ? 'des sites Web du GC' : 'de vos sites Web'}`;
  return `${top.name} runs on ${en} of ${gc ? 'GC websites' : 'your websites'}`;
}

/** The rollup over the given organizations. byOrganization is filled at GC scope only. */
function componentRollupObject(orgIds, scope, args) {
  const web = rollupWebDomains().filter((w) => orgIds.includes(w.org));
  const webSet = new Set(web.map((w) => w.domain));
  const comps = D.COMPONENTS.filter((c) => webSet.has(c.domain));
  const identified = new Set(comps.map((c) => c.domain));
  const gc = scope.level === 'GC';
  const groups = new Map();
  for (const c of comps) {
    const meta = D.COMPONENT_PRODUCTS[c.product] || { name: c.product, category: null };
    if (args.category && meta.category !== args.category) continue;
    if (!groups.has(c.product)) groups.set(c.product, { meta, vendor: c.vendor, rows: [] });
    groups.get(c.product).rows.push(c);
  }
  const products = [...groups.entries()].map(([product, g]) => {
    const domains = [...new Set(g.rows.map((c) => c.domain))];
    const versions = new Map();
    for (const c of g.rows) versions.set(c.version || null, new Set([...(versions.get(c.version || null) || []), c.domain]));
    const orgCounts = orgIds.map((id) => {
      const own = web.filter((w) => w.org === id).length;
      const n = domains.filter((d) => orgOfDomain(d).id === id).length;
      return { id, n, own };
    }).filter((x) => x.n > 0).sort((x, y) => y.n - x.n || x.id.localeCompare(y.id));
    return {
      __typename: 'ComponentRollupProduct', product, name: g.meta.name, vendor: g.vendor, category: g.meta.category,
      domainCount: domains.length, percentage: pct1(domains.length, web.length), versionsSeen: versions.size,
      versions: [...versions.entries()].sort((x, y) => (x[0] === null ? 1 : y[0] === null ? -1 : compareVersions(y[0], x[0]))).map(([version, set]) => ({ __typename: 'ComponentVersionCount', version, domainCount: set.size })),
      organizationCount: gc ? orgCounts.length : null,
      byOrganization: gc ? orgCounts.map((x) => ({ __typename: 'ComponentRollupOrgCount', organization: orgObject(D.ORGS.find((o) => o.id === x.id)), domainCount: x.n, webDomainCount: x.own, percentage: pct1(x.n, x.own) })) : null,
    };
  }).sort((x, y) => y.domainCount - x.domainCount || x.name.localeCompare(y.name));
  const top = args.top == null ? 10 : Math.max(0, args.top);
  const notIdentified = web.filter((w) => !identified.has(w.domain)).length;
  const org = scope.level === 'ORGANIZATION' ? D.ORGS.find((o) => o.id === scope.orgId) : null;
  return {
    __typename: 'ComponentRollup', scope: { __typename: 'Scope', level: scope.level, organization: org ? orgObject(org) : null }, asOf: TODAY, category: args.category || null,
    webDomainCount: web.length, notIdentifiedCount: notIdentified, notIdentifiedPercentage: pct1(notIdentified, web.length),
    productCount: products.length, products: products.slice(0, top),
    reading: (_a, ctx) => rollupReading(products[0], gc, ctx),
  };
}

// ───────── mail transport encryption (2.26) ─────────
const M_HOSTS = D.MAIL_HOSTS;
const mailDomainsOf = (host) => Object.keys(D.MAIL).filter((d) => D.MAIL[d].mx.includes(host));
const tagList = (ids, ctx) => ids.map((id) => guidanceObject(guidanceEntry(id), ctx)).filter(Boolean);
const tls12Only = (h) => h.startTls && h.protocols.length > 0 && h.protocols.every((p) => ['TLSv1.2', 'TLSv1.3'].includes(p));
/** Host-level negative tags: email3 (no STARTTLS), email4 (TLS < 1.2 or non-approved cipher), email5 (certificate). */
function hostTags(h) {
  if (!h.startTls) return ['email3'];
  const out = [];
  if (!tls12Only(h) || h.ciphers.some((c) => c[2] === 'NOT_APPROVED')) out.push('email4');
  if (h.cert && h.cert.problems.length) out.push('email5');
  return out;
}

/** The domain-level evaluation: status, tags (email3 to email8) and protection. */
function mailEval(domain) {
  const m = D.MAIL[domain];
  if (!m) return { status: 'NO_MAIL', tags: [], protectedBy: [], hosts: [], covers: null };
  const hosts = m.mx.map((name) => ({ name, ...M_HOSTS[name] }));
  const tags = [...new Set(hosts.flatMap(hostTags))];
  const covers = Boolean(m.mtaSts) && hosts.every((h) => m.mtaSts.mxPatterns.some((p) => (p.startsWith('*.') ? h.name.endsWith(p.slice(1)) : h.name === p)));
  const mtaStsOn = Boolean(m.mtaSts) && m.mtaSts.mode === 'ENFORCE' && covers;
  const daneOn = Boolean(m.tlsa && m.tlsa.length) && m.dnssecSigned && m.tlsa.every((t) => t[5]);
  if (m.mtaSts && (m.mtaSts.mode === 'TESTING' || !covers)) tags.push('email7');
  if (m.tlsa && m.tlsa.some((t) => !t[5])) tags.push('email8');
  if ((!m.mtaSts || m.mtaSts.mode === 'NONE') && !(m.tlsa && m.tlsa.length)) tags.push('email6');
  const protectedBy = [mtaStsOn && 'MTA_STS', daneOn && 'DANE'].filter(Boolean);
  const status = tags.includes('email3') ? 'NOT_ENCRYPTED' : tags.includes('email4') || tags.includes('email5') ? 'WEAK_ENCRYPTION' : protectedBy.length ? 'ENFORCED' : 'ENCRYPTED';
  return { status, tags, protectedBy, hosts, m, covers };
}

const MAIL_SUMMARY = {
  NO_MAIL: ['This domain doesn\'t receive email', 'Ce domaine ne reçoit pas de courriel'],
  NOT_CHECKED: ['Email encryption hasn\'t been checked yet', 'Le chiffrement des courriels n\'a pas encore été vérifié'],
  NOT_ENCRYPTED: ['Email to this domain can travel unencrypted', 'Les courriels destinés à ce domaine peuvent circuler sans chiffrement'],
  WEAK_ENCRYPTION: ['Email to this domain is encrypted, but with outdated settings', 'Les courriels destinés à ce domaine sont chiffrés, mais avec des paramètres désuets'],
  ENCRYPTED: ['Email to this domain is encrypted, but sending servers can\'t insist on it', 'Les courriels destinés à ce domaine sont chiffrés, mais les serveurs d\'envoi ne peuvent pas l\'exiger'],
  ENFORCED: ['Email to this domain is encrypted, and sending servers must use encryption', 'Les courriels destinés à ce domaine sont chiffrés, et les serveurs d\'envoi doivent utiliser le chiffrement'],
};

function mailTransportObject(domain) {
  const e = mailEval(domain);
  return {
    __typename: 'MailTransportSummary', status: e.status, summary: (_a, ctx) => MAIL_SUMMARY[e.status][isFrench(ctx) ? 1 : 0],
    mxHostCount: e.hosts.length, startTlsHostCount: e.hosts.filter((h) => h.startTls).length, tls12HostCount: e.hosts.filter(tls12Only).length,
    sharedHostCount: e.hosts.filter((h) => h.shared).length, protectedBy: e.protectedBy, checkedAt: e.hosts.length ? isoDaysAgo(0.2) : null,
    guidanceTags: (_a, ctx) => tagList(e.tags, ctx),
  };
}

/** DomainStatus.mailTransport: PASS when ENFORCED, INFO otherwise (the tags are RECOMMENDED), null without mail. */
const mailControlStatus = (status) => (status === 'ENFORCED' ? 'PASS' : ['NO_MAIL', 'NOT_CHECKED'].includes(status) ? null : 'INFO');

function mxServiceObject(host) {
  const h = M_HOSTS[host];
  const domains = mailDomainsOf(host);
  return {
    __typename: 'ServiceAsset', id: `service-${host}-25`, assetType: 'SERVICE', key: `${host}:25`, firstSeen: isoDaysAgo(30), lastSeen: isoDaysAgo(0.2),
    ip: h.ips[0], port: 25, protocol: 'tcp', banner: `220 ${host} ESMTP`, product: null, version: null, cpe: null, role: 'MAIL_SERVER', source: 'tracker-mail-tls', reachability: 'PUBLIC',
    domains: (a) => connection(domains.map(domainObject), a),
    mailTls: () => mailTlsObject(host, domains[0]),
  };
}

function mailTlsObject(host, domain) {
  const h = M_HOSTS[host];
  const m = D.MAIL[domain] || { mx: [] };
  const tlsa = (m.tlsa || []).find((t) => t[0] === host);
  const cert = h.cert;
  return {
    __typename: 'MailTlsResult', host, preference: 10 * (m.mx.indexOf(host) + 1), ipAddresses: h.ips, checkedAt: isoDaysAgo(0.2), reachable: true,
    startTlsOffered: h.startTls, protocols: h.protocols, tls12OrHigher: h.startTls ? tls12Only(h) : null,
    cipherClasses: [...new Set(h.ciphers.map((c) => c[2]))],
    ciphers: h.ciphers.map(([name, protocol, cls]) => ({ __typename: 'TlsParameterResult', name, protocol, parameterClass: cls })),
    curves: h.curves.map(([name, cls]) => ({ __typename: 'TlsParameterResult', name, protocol: null, parameterClass: cls })),
    certificateValid: cert ? cert.problems.length === 0 : null, certificateProblems: cert ? cert.problems : [],
    certificateChainInfo: cert ? {
      __typename: 'CertificateChainInfo', passedValidation: cert.problems.length === 0, hasEntrustCertificate: cert.issuer.startsWith('Entrust'),
      certificateChain: [{ __typename: 'Certificate', issuer: `O=${cert.issuer}`, subject: `CN=${cert.subject}`, notValidBefore: '2025-12-01T00:00:00.000Z', notValidAfter: cert.notAfter, signatureHashAlgorithm: 'sha256',
        publicKey: { __typename: 'CertificatePublicKey', type: 'RSA', size: 2048, curve: null, meetsMinimum: true, phaseOut: true } }],
    } : null,
    shared: h.shared, sharedDomainCount: mailDomainsOf(host).length, provider: h.provider,
    daneMatches: tlsa ? tlsa[5] : null,
    mtaStsListed: m.mtaSts ? m.mtaSts.mxPatterns.some((p) => (p.startsWith('*.') ? host.endsWith(p.slice(1)) : host === p)) : null,
    serviceAsset: () => mxServiceObject(host),
    positiveTags: (_a, ctx) => [], neutralTags: (_a, ctx) => [],
    negativeTags: (_a, ctx) => tagList(hostTags(h), ctx),
  };
}

function dnsScanObject(spec) {
  const e = mailEval(spec.domain);
  const m = D.MAIL[spec.domain];
  const domainTags = (ids) => (_a, ctx) => tagList(e.tags.filter((t) => ids.includes(t)), ctx);
  return {
    __typename: 'DNSScan', id: `dns-scan-${spec.domain}`, domain: spec.domain, timestamp: isoDaysAgo(0.1),
    mailTls: m ? m.mx.map((host) => mailTlsObject(host, spec.domain)) : [],
    mtaSts: m ? {
      __typename: 'MtaStsResult', recordExists: Boolean(m.mtaSts), record: m.mtaSts ? `v=STSv1; id=${m.mtaSts.id}` : null,
      mode: m.mtaSts ? m.mtaSts.mode : null, maxAge: m.mtaSts ? m.mtaSts.maxAge : null, mxPatterns: m.mtaSts ? m.mtaSts.mxPatterns : [],
      fetchedAt: m.mtaSts ? isoDaysAgo(0.2) : null, policyReachable: m.mtaSts ? true : null, fetchError: null,
      coversAllMxHosts: m.mtaSts ? e.covers : null, requirementLevel: 'RECOMMENDED',
      guidanceTags: domainTags(['email6', 'email7']),
    } : null,
    tlsRpt: m ? {
      __typename: 'TlsRptResult', recordExists: Boolean(m.tlsRpt), record: m.tlsRpt ? `v=TLSRPTv1; rua=${m.tlsRpt.join(',')}` : null, rua: m.tlsRpt || [],
      requirementLevel: 'INFORMATIONAL', guidanceTags: (_a, ctx) => (m.tlsRpt ? tagList(['email9'], ctx) : []),
    } : null,
    dane: m ? {
      __typename: 'DaneResult', dnssecSigned: Boolean(m.dnssecSigned), requirementLevel: 'RECOMMENDED',
      matches: m.tlsa && m.tlsa.length ? m.tlsa.every((t) => t[5]) : null,
      tlsa: (m.tlsa || []).map(([host, usage, selector, matchingType, data, matches]) => ({ __typename: 'TlsaRecord', host, name: `_25._tcp.${host}`, usage, selector, matchingType, data, matches })),
      guidanceTags: domainTags(['email6', 'email8']),
    } : null,
  };
}

/** Exec shares (2.26) over the given mail domains; null when there are none. */
function mailShares(domains) {
  const evals = domains.filter((d) => D.MAIL[d]).map(mailEval);
  if (!evals.length) return { tls12: null, protectedShare: null };
  return { tls12: pct1(evals.filter((e) => e.hosts.every(tls12Only)).length, evals.length), protectedShare: pct1(evals.filter((e) => e.protectedBy.length).length, evals.length) };
}

function domainObject(d) {
  const spec = typeof d === 'string' ? D.DOMAINS.find((x) => x.domain === d) || { domain: d, reach: 'PUBLIC', web: 1, mail: 1, risk: 50 } : d;
  const comps = () => D.COMPONENTS.filter((c) => c.domain === spec.domain).map(componentObject);
  // Derived assets with their edge relation: components (RUNS_COMPONENT) and, from 2.26, MX hosts (MX_FOR).
  const assetEdges = (args) => {
    const mx = (D.MAIL[spec.domain] || { mx: [] }).mx.map(mxServiceObject);
    const rows = [...comps(), ...mx].filter((n) => !args.types || !args.types.length || args.types.includes(n.assetType));
    const c = connection(rows, args);
    c.edges = c.edges.map((e) => ({ ...e, relation: e.node.assetType === 'SERVICE' ? 'MX_FOR' : 'RUNS_COMPONENT', source: e.node.assetType === 'SERVICE' ? 'dns-processor' : 'web-processor', firstSeen: isoDaysAgo(30), lastSeen: isoDaysAgo(0.2) }));
    return c;
  };
  const step = (phases, i) => ({ currentStep: phases[i], nextStep: phases[Math.min(i + 1, phases.length - 1)], fullyCompliant: i === phases.length - 1 });
  return {
    __typename: 'Domain', id: `domain-${spec.domain}`, domain: spec.domain, archived: false, lastRan: isoDaysAgo(0.1),
    webPhase: D.WEB_PHASES[spec.web], dmarcPhase: D.MAIL_PHASES[spec.mail], recommendedPracticesScore: Math.round((spec.web + spec.mail) / 6 * 1000) / 10,
    reachability: () => reachabilityObject(spec),
    compensatingControl: spec.control ? () => ({ kind: spec.control.kind, description: `${spec.control.kind} in front of the application`, setBy: sharedUser(spec.owner || 'A. Singh'), setAt: isoDaysAgo(20), tbsReview: tbsReviewObject(tbsFor((r) => r.domain === spec.domain && r.itemType === 'COMPENSATING_CONTROL')) }) : null,
    edgeProvider: spec.edge ? { name: spec.edge, evidence: ['CNAME booking.hc-sc.gc.ca.cdn.example.net', 'X-Cache: HIT'], approved: true, detectedAt: isoDaysAgo(0.1) } : null,
    lastActiveAt: isoDaysAgo(spec.web === 0 && spec.mail === 0 ? 200 : 0.1),
    nextSteps: {
      web: step(D.WEB_PHASES, spec.web), email: step(D.MAIL_PHASES, spec.mail),
      summary: (_a, ctx) => domainSummary(spec, ctx),
      actions: (a, ctx) => nextStepList(orgOfDomain(spec.domain), { ...a, domain: spec.domain }, ctx).slice(0, a.first ?? undefined).map((st, i) => nextStepObject(st, i + 1)),
    },
    claims: () => (D.DOMAINS.includes(spec) ? [domainClaimObject(spec)] : []),
    claim: (a) => (D.DOMAINS.includes(spec) && orgOfDomain(spec.domain).slug === a.orgSlug ? domainClaimObject(spec) : null),
    assets: (args) => assetEdges(args),
    mailTransport: () => mailTransportObject(spec.domain),
    status: () => ({ __typename: 'DomainStatus', mailTransport: mailControlStatus(mailEval(spec.domain).status) }),
    dnsScan: (args) => connection([dnsScanObject(spec)], args),
    components: (args) => connection(comps(), args),
    riskScore: spec.risk,
  };
}

function reachabilityObject(spec) {
  const review = spec.override ? tbsFor((r) => r.domain === spec.domain && r.itemType === 'REACHABILITY_OVERRIDE') : null;
  const approved = spec.override && (!review || review.state === 'APPROVED');
  return {
    value: approved ? spec.override.value : spec.reach,
    system: { value: spec.reach, reason: spec.reach === 'PUBLIC' ? 'Resolves in public DNS to a public IP' : 'Every resolved IP is private', setAt: isoDaysAgo(0.1) },
    override: spec.override ? { value: spec.override.value, reason: spec.override.reason, setBy: sharedUser(spec.owner || 'J. Roy'), setAt: isoDaysAgo(4), tbsReview: tbsReviewObject(review) } : null,
    overrideDisagrees: Boolean(spec.override && spec.override.value !== spec.reach),
  };
}

function orgObject(o) {
  return {
    __typename: 'Organization', id: o.id, acronym: o.acronym, name: o.name, slug: o.slug, verified: o.verified,
    isAgentOfParliament: o.isAgentOfParliament, domainCount: o.domainCount,
    primaryEmailDomain: () => primaryEmailDomains.get(o.id), suggestedPrimaryEmailDomain: o.primaryEmailDomain || null,
    ipCandidates: (args) => connection(o.id === 'org-hc' ? D.IP_CANDIDATES.filter((c) => !reviewedClaims.has(assetClaimId(c.ip))).map((c) => assetClaimObject(c, o)) : [], args),
    tbsReviews: (args) => connection([...tbsState.values()].filter((r) => r.org === o.id && matchesTbsFilter(r, { states: ['PENDING', 'APPROVED', 'REJECTED'], ...(args.filters || {}), orgId: null })).map(tbsItemObject), args),
    scorecard: () => scorecardObject(o),
    // Teams (1.11). Organizations other than Health Canada have none.
    teams: (args) => {
      const { field = 'NAME', direction = 'ASC' } = args.orderBy || {};
      const rows = [...teamState.values()].filter((t) => t.org === o.id && (!args.search || t.name.toLowerCase().includes(args.search.toLowerCase())));
      const key = { NAME: (t) => t.name, MEMBER_COUNT: (t) => t.members.length, OPEN_FINDING_COUNT: (t) => [...findingState.values()].filter((f) => f.team === t.id && OPEN.includes(f.status)).length }[field] || ((t) => t.name);
      const sign = direction === 'DESC' ? -1 : 1;
      rows.sort((x, y) => (key(x) > key(y) ? sign : key(x) < key(y) ? -sign : 0));
      return connection(rows.map(teamObject), args);
    },
    teamSummaries: () => {
      const teams = [...teamState.values()].filter((t) => t.org === o.id).sort((x, y) => x.name.localeCompare(y.name));
      return teams.length ? [...teams.map((t) => teamSummaryObject(o, t.id)), teamSummaryObject(o, null)] : [];
    },
    nextSteps: (args, ctx) => nextStepConnection(o, args, ctx),
    findings: (args, ctx) => connection(sortFindings([...findingState.values()].filter((f) => orgOfDomain(f.domain).id === o.id && matchesFindingFilter(f, { ...(args.filters || {}), statuses: (args.filters && args.filters.statuses) || OPEN }, ctx)), args.orderBy).map(findingObject), args),
    domains: (args) => connection(D.DOMAINS.filter((d) => orgOfDomain(d.domain).id === o.id && (!args.search || d.domain.includes(args.search.toLowerCase())) && matchesDomainFilters(d, args.filters)).map(domainObject), args),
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

const assetClaimId = (ip) => `asset-claim-${ip}`;
function assetClaimObject(c, org, confirmation = 'CANDIDATE') {
  return {
    __typename: 'AssetClaim', id: assetClaimId(c.ip), organization: orgObject(org), confirmation, scope: 'IN_SCOPE', ownerType: 'SELF',
    asset: { __typename: 'IpAsset', id: `ip-${c.ip}`, assetType: 'IP', key: c.ip, ip: c.ip, asn: c.asn, isPrivate: false, domainless: true, reachability: 'PUBLIC', domains: (args) => connection([], args) },
    discovery: { source: 'gc-ip-range', origin: 'TBS_DISCOVERED', confidence: c.confidence, firstSeen: isoDaysAgo(6), evidence: c.reason, reasons: [{ signal: 'GC_IP_RANGE', source: 'registry', weight: c.confidence, detail: c.reason }] },
  };
}

function findingObject(f) {
  const d = D.DOMAINS.find((x) => x.domain === f.domain);
  const org = orgOfDomain(f.domain);
  const firstSeen = isoDaysAgo(f.firstSeenDays ?? 10);
  const fpItem = f.falsePositive ? tbsFor((r) => r.finding === f.id && r.itemType === 'FALSE_POSITIVE') : null;
  const accItem = tbsFor((r) => r.finding === f.id && r.itemType === 'ACCEPTANCE');
  const overlay = () => {
    const { due, override, state } = slaOf(f, org);
    return {
      __typename: 'FindingOrgOverlay', organization: orgObject(org), criticality: f.risk >= 80 ? 'TIER_1' : f.risk >= 50 ? 'TIER_2' : 'TIER_3',
      assignee: assigneeObject(f), dueDate: due, dueDateOverride: override && { ...override, setBy: sharedUser(override.setBy) }, slaClass: f.sev,
      slaState: state,
      acceptance: f.status === 'ACCEPTED' ? {
        state: 'APPROVED', reason: 'Mail migration under way', compensatingControls: 'Domain sends no mail', requestedBy: sharedUser('A. Singh'), requestedAt: isoDaysAgo(3),
        approvedBy: sharedUser('P. Leblanc'), approverAuthority: 'Delegated by the deputy head (sample)', approvedAt: isoDaysAgo(2), expiresAt: isoDaysAgo(2 - 182), reviewAt: isoDaysAgo(2 - 152),
        tbsReview: f.category === 'GC_COMPLIANCE' ? tbsReviewObject(accItem) : { state: 'NOT_REQUIRED' },
      } : null,
      riskScore: f.risk, riskModelVersion: 'proposed-0.1',
      riskFactors: [{ name: 'severity', value: SEVERITY_RANK[f.sev] / 4, explanation: `Severity ${f.sev}` }, { name: 'reachability', value: (d ? d.reach : 'PUBLIC') === 'PUBLIC' ? 1 : 0.5, explanation: 'Internal domains weigh lower, never zero' }],
    };
  };
  return {
    __typename: 'Finding', id: f.id, findingKey: `${f.domain}:${f.guidanceTag}:${f.port || 443}`, category: f.category, source: f.source, detector: f.detector,
    type: f.type, guidanceTag: f.guidanceTag, subject: f.subject || null,
    guidance: (_a, ctx) => guidanceObject(guidanceEntry(f.guidanceTag), ctx),
    // Plain-language title (B3) from the entry's plainName, with the subject for threat types.
    title: (_a, ctx) => { const g = guidanceObject(guidanceEntry(f.guidanceTag), ctx); return g ? (f.subject ? `${g.plainName}: ${f.subject}` : g.plainName) : f.type; },
    sourceLabel: (_a, ctx) => ({ CCCS: isFrench(ctx) ? 'Signalé par le CCC' : 'Reported by CCCS', SSC: isFrench(ctx) ? 'Signalé par SPC' : 'Reported by SSC' }[f.source] || null),
    severity: f.sev, severitySource: f.sevSource || 'TAG_DEFAULT', confidence: f.conf, status: f.status, riskScore: f.risk,
    endpoint: { host: f.domain, ip: null, port: f.port || 443 },
    domain: domainObject(d || f.domain),
    evidence: { host: f.domain, port: f.port || 443, observed: f.observed || null, proof: f.proof, untrustedCertificate: f.untrustedCertificate ? { __typename: 'UntrustedCertificateEvidence', ...f.untrustedCertificate, ca: untrustedCaObject(caState.get(f.untrustedCertificate.caId)) } : null },
    cve: f.cve || null,
    enrichment: { kev: Boolean(f.kev), epss: f.epss ?? 0.02 },
    firstSeen, lastSeen: isoDaysAgo(0.1), occurrenceCount: (f.firstSeenDays ?? 10) + 1,
    statusHistory: [{ openedAt: firstSeen, closedAt: f.status === 'RESOLVED' ? isoDaysAgo(1) : null, resolution: f.status === 'RESOLVED' ? (f.resolution || 'RESCAN') : null, changes: [] }],
    resolvedAt: f.status === 'RESOLVED' ? isoDaysAgo(1) : null, resolution: f.status === 'RESOLVED' ? (f.resolution || 'RESCAN') : null,
    consecutiveMisses: f.status === 'RESOLVED' ? 2 : 0, backfilled: Boolean(f.backfilled),
    falsePositiveReview: f.status === 'FALSE_POSITIVE' ? (f.category === 'GC_COMPLIANCE' ? tbsReviewObject(fpItem) : { state: 'NOT_REQUIRED' }) : null,
    purgeOverdueAt: f.purgeOverdueDays != null ? isoDaysAgo(f.purgeOverdueDays) : null,
    restricted: Boolean(f.restricted),
    externalRefs: { hackerone: null, itsm: [], cccsReferral: f.type === 'LOOKALIKE' ? { status: 'NOT_REFERRED', referredAt: null, reference: null, referredBy: null } : null },
    orgs: (args) => (args.orgId && args.orgId !== org.id ? [] : [overlay()]),
  };
}

/** A control pass rate with its plain-language name first and the standard name after it (B3). */
function controlRate(control, passPercentage) {
  const [en, fr, standardName] = D.CONTROL_LABELS[control] || [control, control, null];
  return { __typename: 'ControlPassRate', control, plainName: (_a, ctx) => (isFrench(ctx) ? fr : en), standardName, passPercentage };
}

function scorecardObject(o) {
  const pct = (x) => Math.round(x * 10) / 10;
  return {
    __typename: 'OrgScorecard', organization: orgObject(o), date: '2026-12-01', webCompliantPercentage: o.web, emailCompliantPercentage: o.email,
    controls: ['HTTPS', 'HSTS', 'TLS', 'Certificates', 'SPF', 'DKIM', 'DMARC'].map((control, i) => controlRate(control, pct(Math.min(99.9, o.web + ((i * 7) % 15) - 6)))),
    // Optional exec columns (2.26), from the sample mail domains; null for organizations without any.
    emailTls12Percentage: () => mailShares(Object.keys(D.MAIL).filter((d) => orgOfDomain(d).id === o.id)).tls12,
    emailMtaStsOrDanePercentage: () => mailShares(Object.keys(D.MAIL).filter((d) => orgOfDomain(d).id === o.id)).protectedShare,
    webPhaseMix: D.WEB_PHASES.map((step, i) => ({ step, count: [3, 4, 6, 8][i], percentage: [14.3, 19.0, 28.6, 38.1][i] })),
    domainsByReachability: [{ reachability: 'PUBLIC', count: Math.max(1, o.domainCount - 1) }, { reachability: 'INTERNAL', count: 1 }],
    findingCounts: () => {
      const open = [...findingState.values()].filter((f) => orgOfDomain(f.domain).id === o.id && ['OPEN', 'IN_PROGRESS'].includes(f.status));
      const n = (pred) => open.filter(pred).length;
      return {
        deprecatedTechnology: n((f) => f.guidanceTag === 'atr1'), liveLookalikesWithMx: n((f) => f.guidanceTag === 'dns3'), danglingPurgeOverdue: n((f) => f.purgeOverdueDays != null),
        highAvailabilityUnprotected: n((f) => ['web3', 'web4'].includes(f.guidanceTag)), exposedPrinters: n((f) => f.type === 'EXPOSED_PRINTER'), remoteAccessPortalsWithKev: n((f) => f.guidanceTag === 'ra2' && f.kev),
        untrustedCertificates: n((f) => f.type === 'UNTRUSTED_CERTIFICATE'), acceptedRisk: [...findingState.values()].filter((f) => orgOfDomain(f.domain).id === o.id && f.status === 'ACCEPTED').length,
        acceptancesOverdueForReview: 0, hackerOne: n((f) => f.type === 'HACKERONE_REPORT'), leakedCredentialsAndSecrets: n((f) => ['LEAKED_CREDENTIAL', 'EXPOSED_SECRET'].includes(f.type)), nonSanctionedRepositories: 0,
      };
    },
  };
}

const ROLE_MAP = { super_admin: 'SUPER_ADMIN', gc_viewer: 'GC_VIEWER', gc_reviewer: 'GC_VIEWER', org_admin: 'ADMIN', org_user: 'USER' };
function personalUser(role) {
  const orgs = role === 'super_admin' ? D.ORGS : role === 'gc_viewer' || role === 'gc_reviewer' ? [] : D.ORGS.slice(0, 2);
  return {
    __typename: 'PersonalUser', id: 'user-1001', userName: `${role.replace('_', '.')}@hc-sc.gc.ca`, displayName: 'Mock Tester', insideUser: true,
    isSuperAdmin: role === 'super_admin', isGcViewer: role === 'gc_viewer' || role === 'gc_reviewer', isGcReviewer: role === 'gc_reviewer',
    orgRoles: orgs.map((o, i) => ({
      organization: orgObject(o), role: role === 'super_admin' ? 'OWNER' : ROLE_MAP[role], riskAuthority: i === 0 && role === 'org_admin', execAccess: i === 0 && role === 'org_admin',
      teams: () => [...teamState.values()].filter((t) => t.org === o.id && t.members.includes(ME)).map(teamObject),
    })),
    preferences: () => prefsObject(prefsFor(role)),
  };
}

// ───────── filters ─────────
const SEVERITY_RANK = { INFO: 0, LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
function matchesFindingFilter(f, flt, ctx) {
  if (f.restricted && ctx && !SENSITIVE_ROLES.has(ctx.role)) return false; // restricted types need org:sensitive (Classification)
  if (!flt) return true;
  const inList = (list, v) => !list || list.length === 0 || list.includes(v);
  const reach = (D.DOMAINS.find((d) => d.domain === f.domain) || { reach: 'PUBLIC' }).reach;
  return (!flt.category || f.category === flt.category)
    && inList(flt.statuses, f.status) && inList(flt.severities, f.sev) && inList(flt.types, f.type)
    && inList(flt.sources, f.source) && inList(flt.detectors, f.detector)
    && (!flt.reachability || reach === flt.reachability)
    && (flt.kev == null || Boolean(f.kev) === flt.kev)
    && inList(flt.guidanceTags, f.guidanceTag)
    && (!flt.requirementLevels || !flt.requirementLevels.length || flt.requirementLevels.includes((guidanceEntry(f.guidanceTag) || {}).level))
    && (flt.restricted == null || Boolean(f.restricted) === flt.restricted)
    && (flt.purgeOverdue == null || (f.purgeOverdueDays != null) === flt.purgeOverdue)
    && (flt.backfilled == null || Boolean(f.backfilled) === flt.backfilled)
    && (!flt.tbsReviewState || [...tbsState.values()].some((r) => r.finding === f.id && r.state === flt.tbsReviewState))
    // Assignment (4.2) and teams (1.11).
    && (!flt.teamId || f.team === flt.teamId)
    && (!flt.assigneeId || (Boolean(f.assignee) && sharedUser(f.assignee).id === flt.assigneeId))
    && (!flt.assignedToMe || (f.assignee === ME_NAME && !GC_ROLES.has(ctx && ctx.role)))
    && (!flt.assignedToMyTeams || myTeamIds(ctx).includes(f.team))
    && (flt.unassigned == null || (!f.team && !f.assignee) === flt.unassigned);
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
  'Query.findMyDomains': (_s, a) => connection(D.DOMAINS.filter((d) => (!a.search || d.domain.includes(a.search.toLowerCase())) && matchesDomainFilters(d, a.filters)).map(domainObject), a),
  'Query.findMyOrganizations': (_s, a) => connection(D.ORGS
    .filter((o) => (!a.search || o.name.toLowerCase().includes(a.search.toLowerCase()) || o.acronym.toLowerCase() === a.search.toLowerCase()) && (a.isVerified == null || o.verified === a.isVerified))
    .map(orgObject), a),
  'Query.findOrganizationBySlug': (_s, a) => { const o = D.ORGS.find((x) => x.slug === a.orgSlug); return o ? orgObject(o) : null; },
  'Query.findings': (_s, a, ctx) => connection(sortFindings([...findingState.values()].filter((f) => matchesFindingFilter(f, a.filters, ctx)), a.orderBy).map(findingObject), a),
  // My work (assigned to the signed-in user) and my team's work (assigned to a team they belong to), 4.2 and 1.11.
  'Query.myQueue': (_s, a, ctx) => {
    const scope = a.scope || 'ALL';
    const teams = myTeamIds(ctx);
    const mine = (f) => f.assignee === ME_NAME && !GC_ROLES.has(ctx.role);
    const rows = [...findingState.values()].filter((f) => OPEN.includes(f.status) && matchesFindingFilter(f, a.filters, ctx)
      && ((scope !== 'MY_TEAMS' && mine(f)) || (scope !== 'MINE' && teams.includes(f.team))));
    return connection(sortFindings(rows, a.orderBy).map(findingObject), a);
  },
  'Query.tbsReviewQueue': (_s, a, ctx) => {
    if (!REVIEW_ROLES.has(ctx.role)) throw new GraphQLError(`Forbidden: tbsReviewQueue needs gc:review (role ${ctx.role})`, { extensions: { code: 'FORBIDDEN' } });
    return connection([...tbsState.values()].filter((r) => matchesTbsFilter(r, a.filters || {})).sort((x, y) => y.submittedDays - x.submittedDays).map(tbsItemObject), a);
  },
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
  // Component rollup (1.9). GC scope needs gc:read or super_admin; organization scope needs org:read (not checked).
  'Query.componentRollup': (_s, a, ctx) => {
    const scope = a.scope || {};
    if (scope.level === 'GC' && !['super_admin', 'gc_viewer', 'gc_reviewer'].includes(ctx.role)) {
      throw new GraphQLError(`Forbidden: componentRollup at GC scope needs gc:read or super_admin (role ${ctx.role})`, { extensions: { code: 'FORBIDDEN' } });
    }
    if (scope.level === 'ORGANIZATION' && !scope.orgId) throw new GraphQLError('scope.orgId is required when level is ORGANIZATION', { extensions: { code: 'BAD_USER_INPUT' } });
    const verified = D.ORGS.filter((o) => o.verified).map((o) => o.id);
    const orgIds = scope.level === 'GC' ? verified
      : scope.level === 'ORGANIZATION' ? (D.ORGS.some((o) => o.id === scope.orgId) ? [scope.orgId] : null)
        : ctx.role === 'super_admin' ? verified : GC_ROLES.has(ctx.role) ? [] : D.ORGS.slice(0, 2).map((o) => o.id);
    return orgIds ? componentRollupObject(orgIds, scope, a) : null;
  },
  'Query.advisories': (_s, a) => D.ADVISORIES.filter((x) => a.active == null || x.active === a.active).map((x) => ({ __typename: 'Advisory', id: `advisory-${x.advisoryId}`, ...x })),
  'Query.activeBanners': () => [{ __typename: 'Banner', id: 'banner-1', message: 'CCCS alert AL26-026: PHP versions before 8.2.20 are affected.', messageEn: 'CCCS alert AL26-026: PHP versions before 8.2.20 are affected. Check the patch list for your domains.', messageFr: 'Alerte AL26-026 du CCC : les versions de PHP antérieures à 8.2.20 sont touchées.', startsAt: '2026-11-14T00:00:00.000Z', endsAt: '2026-12-14T00:00:00.000Z' }],
  'Query.gcSummary': () => ({
    __typename: 'GcSummary', date: '2026-12-01', webCompliantPercentage: 71.4, emailCompliantPercentage: 83.2,
    controls: [['HTTPS', 96.2], ['HSTS', 81.5], ['TLS', 74.9], ['Certificates', 93.0], ['SPF', 88.7], ['DKIM', 79.4], ['DMARC', 85.1]].map(([control, passPercentage]) => controlRate(control, passPercentage)),
    webPhaseMix: D.WEB_PHASES.map((step, i) => ({ step, count: [41, 128, 212, 97][i], percentage: [8.6, 26.8, 44.4, 20.3][i] })),
    domainsByReachability: [{ reachability: 'PUBLIC', count: 389 }, { reachability: 'INTERNAL', count: 89 }],
    emailTls12Percentage: mailShares(Object.keys(D.MAIL)).tls12, emailMtaStsOrDanePercentage: mailShares(Object.keys(D.MAIL)).protectedShare,
  }),
  // Agents of Parliament are included and labelled (organization.isAgentOfParliament); there is no exclude argument.
  'Query.gcScorecards': (_s, a) => connection(D.ORGS.map(scorecardObject), a),
  'Query.platformHealth': () => ({
    __typename: 'PlatformHealth', generatedAt: new Date(BASE_TIME).toISOString(),
    scanners: D.SCANNERS.map((s, i) => ({ ...s, lastRunAt: isoDaysAgo(0.01 * (i + 1)), lastSuccessAt: isoDaysAgo(0.02 * (i + 1) + (s.failureCount24h > 5 ? 0.5 : 0)) })),
    sourceIngests: [{ partner: 'CCCS', lastSuccessAt: isoDaysAgo(0.2) }, { partner: 'SSC', lastSuccessAt: isoDaysAgo(1.1) }],
  }),
};

// Stateful mutations. Each returns the *success* member of the result union.
const MUTATION_MOCKS = {
  updateFindingStatus: (input) => {
    const updated = input.findingIds.map((id) => {
      const f = findingState.get(id);
      if (!f) return null;
      f.status = input.status;
      if (input.status === 'FALSE_POSITIVE' && f.category === 'GC_COMPLIANCE' && !tbsFor((r) => r.finding === f.id && r.itemType === 'FALSE_POSITIVE' && r.state === 'PENDING')) {
        // A false positive on a gc-compliance finding waits for TBS review before it changes compliance numbers (1.3).
        const id2 = `TBSR-${String(tbsState.size + 1).padStart(4, '0')}`;
        tbsState.set(id2, { id: id2, itemType: 'FALSE_POSITIVE', state: 'PENDING', org: orgOfDomain(f.domain).id, domain: f.domain, finding: f.id, submittedBy: 'Mock Tester', submittedDays: 0, reason: input.reason || null, change: `${f.guidanceTag} finding marked false positive` });
        f.falsePositive = { tbs: 'PENDING' };
      }
      return f;
    }).filter(Boolean);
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
    // Decision mapping (2.1): APPROVE -> CONFIRMED + IN_SCOPE + SELF; REJECT -> REJECTED; DEPENDENCY -> CONFIRMED + IN_SCOPE + THIRD_PARTY.
    const decided = { APPROVE: ['CONFIRMED', 'SELF'], REJECT: ['REJECTED', 'SELF'], DEPENDENCY: ['CONFIRMED', 'THIRD_PARTY'] }[input.decision];
    const claimIds = input.claimIds || [];
    const assetClaimIds = input.assetClaimIds || [];
    [...claimIds, ...assetClaimIds].forEach((id) => reviewedClaims.add(id));
    const rows = claimIds.map((id) => D.CANDIDATES.find((c) => claimId(c.domain) === id)).filter(Boolean);
    const ips = assetClaimIds.map((id) => D.IP_CANDIDATES.find((c) => assetClaimId(c.ip) === id)).filter(Boolean);
    return { result: { __typename: 'CandidateReviewResult', status: input.decision === 'REJECT' ? 'REJECTED' : 'APPROVED',
      claims: rows.map((c) => ({ ...claimObject(c, D.ORGS[0]), confirmation: decided[0], ownerType: decided[1] })),
      assetClaims: ips.map((c) => ({ ...assetClaimObject(c, D.ORGS[0], decided[0]), ownerType: decided[1] })) } };
  },
  decideTbsReviews: (input) => {
    const items = input.itemIds.map((id) => tbsState.get(id)).filter(Boolean);
    for (const item of items) {
      Object.assign(item, { state: input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', reviewedBy: 'J. Lavoie', reviewedDays: 0, reviewReason: input.reason || null });
      const f = item.finding && findingState.get(item.finding);
      if (f && item.itemType === 'FALSE_POSITIVE') f.falsePositive = { tbs: item.state };
    }
    return { result: { __typename: 'TbsReviewResult', status: `DECIDED_${items.length}`, items: items.map(tbsItemObject) } };
  },
  overrideDueDate: (input) => {
    const updated = input.findingIds.map((id) => findingState.get(id)).filter(Boolean);
    for (const f of updated) {
      const key = `${f.id}:${input.orgId}`;
      if (input.dueDate) dueOverrides.set(key, { date: input.dueDate, reason: input.reason || null, setBy: 'Mock Tester', setAt: new Date(BASE_TIME).toISOString() });
      else dueOverrides.delete(key);
    }
    return { result: { __typename: 'FindingBulkResult', status: `UPDATED_${updated.length}`, findings: updated.map(findingObject) } };
  },
  // Teams (1.11). Teams never span organizations: every member must be affiliated with the team's organization.
  createTeam: (input) => {
    const org = D.ORGS.find((o) => o.id === input.orgId);
    if (!org) return { result: teamError(404, `No organization ${input.orgId}`) };
    if ([...teamState.values()].some((t) => t.org === org.id && t.name.toLowerCase() === String(input.name).toLowerCase())) return { result: teamError(409, `A team named "${input.name}" already exists in ${org.acronym}`) };
    const bad = memberProblem(input.memberIds || [], org.id);
    if (bad) return { result: bad };
    const id = `team-${org.acronym.toLowerCase()}-${String(input.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    const t = { id: teamState.has(id) ? `${id}-${teamState.size + 1}` : id, org: org.id, name: input.name, description: input.description || null, contactEmail: input.contactEmail || null, members: [...new Set(input.memberIds || [])], createdBy: ME_NAME, createdDays: 0 };
    teamState.set(t.id, t);
    return { result: teamObject(t) };
  },
  updateTeam: (input) => {
    const t = teamState.get(input.teamId);
    if (!t) return { result: teamError(404, `No team ${input.teamId}`) };
    if (input.name != null && [...teamState.values()].some((x) => x !== t && x.org === t.org && x.name.toLowerCase() === input.name.toLowerCase())) return { result: teamError(409, `A team named "${input.name}" already exists`) };
    for (const key of ['name', 'description', 'contactEmail']) if (input[key] != null) t[key] = input[key];
    if (input.clearContactEmail) t.contactEmail = null;
    return { result: teamObject(t) };
  },
  deleteTeam: (input) => {
    const t = teamState.get(input.teamId);
    if (!t) return { result: teamError(404, `No team ${input.teamId}`) };
    teamState.delete(t.id);
    // Proposed: findings keep any person assignee and otherwise become unassigned; domains lose their owning team.
    for (const f of findingState.values()) if (f.team === t.id) { f.team = null; if (!f.assignee) f.assignSource = null; }
    for (const [d, team] of domainTeams) if (team === t.id) domainTeams.set(d, null);
    return { result: { __typename: 'StatusResult', status: `Deleted team ${t.name}` } };
  },
  setTeamMembers: (input) => {
    const t = teamState.get(input.teamId);
    if (!t) return { result: teamError(404, `No team ${input.teamId}`) };
    const bad = memberProblem(input.memberIds, t.org);
    if (bad) return { result: bad };
    t.members = [...new Set(input.memberIds)];
    return { result: teamObject(t) };
  },
  // Assignment to a user, a team, or a user within a team (4.2, 1.11).
  assignFindings: (input) => {
    const err = (code, description) => ({ result: { __typename: 'FindingError', code, description } });
    const team = input.teamId ? teamState.get(input.teamId) : null;
    if (input.teamId && (!team || team.org !== input.orgId)) return err(400, `Team ${input.teamId} is not a team of organization ${input.orgId}`);
    const user = input.assigneeId ? userById(input.assigneeId) : null;
    if (input.assigneeId && !user) return err(404, `No user ${input.assigneeId}`);
    if (user && !user.orgs.includes(input.orgId)) return err(400, `${user.name} is not affiliated with organization ${input.orgId}`);
    if (user && team && !team.members.includes(user.id)) return err(400, `${user.name} is not a member of ${team.name}`);
    const updated = input.findingIds.map((id) => findingState.get(id)).filter((f) => f && orgOfDomain(f.domain).id === input.orgId);
    for (const f of updated) Object.assign(f, { team: team ? team.id : null, assignee: user ? user.name : null, assignSource: team || user ? 'OPERATOR' : null, assignedBy: ME_NAME, assignedAt: new Date(BASE_TIME).toISOString() });
    return { result: { __typename: 'FindingBulkResult', status: `UPDATED_${updated.length}`, findings: updated.map(findingObject) } };
  },
  // Owning team in the bulk domain update (1.11). Other change fields are accepted and ignored.
  updateDomainsByDomainIds: (input) => bulkDomainUpdate(input, D.DOMAINS.filter((d) => (input.domainIds || []).includes(`domain-${d.domain}`))),
  updateDomainsByFilters: (input) => bulkDomainUpdate(input, D.DOMAINS.filter((d) => orgOfDomain(d.domain).id === input.orgId && (!input.search || d.domain.includes(input.search.toLowerCase())) && matchesDomainFilters(d, input.filters))),
  updateUserPreferences: (input, ctx) => {
    const p = prefsFor(ctx.role);
    for (const key of Object.keys(DEFAULT_PREFS)) if (input[key] != null) p[key] = input[key];
    return { result: prefsObject(p) };
  },
  setPrimaryEmailDomain: (input) => {
    const o = D.ORGS.find((x) => x.id === input.orgId);
    if (!o) return { result: { __typename: 'OrganizationError', code: 404, description: `No organization ${input.orgId}` } };
    primaryEmailDomains.set(o.id, input.domain || null);
    return { result: orgObject(o) };
  },
};

function teamError(code, description) { return { __typename: 'TeamError', code, description }; }
function memberProblem(ids, orgId) {
  for (const id of ids) {
    const u = userById(id);
    if (!u) return teamError(404, `No user ${id}`);
    if (!u.orgs.includes(orgId)) return teamError(400, `${u.name} is not affiliated with organization ${orgId}; teams never span organizations`);
  }
  return null;
}
function bulkDomainUpdate(input, domains) {
  const changes = input.changes || {};
  if (changes.ownerTeamId) {
    const team = teamState.get(changes.ownerTeamId);
    if (!team || team.org !== input.orgId) return { result: { __typename: 'DomainError', code: 400, description: `Team ${changes.ownerTeamId} is not a team of organization ${input.orgId}` } };
  }
  const rows = domains.filter((d) => orgOfDomain(d.domain).id === input.orgId);
  if (changes.ownerTeamId) for (const d of rows) domainTeams.set(d.domain, changes.ownerTeamId);
  return { result: { __typename: 'DomainBulkResult', status: `UPDATED_${rows.length}`, updatedCount: rows.length } };
}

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
  AssetClaim: (i) => assetClaimObject(pick(D.IP_CANDIDATES, i), D.ORGS[0]),
  GuidanceTag: (i, g) => guidanceObject(pick(D.GUIDANCE, i), g.ctx),
  TbsReviewItem: (i) => tbsItemObject(pick([...tbsState.values()], i)),
  Team: (i) => (teamState.size ? teamObject(pick([...teamState.values()], i)) : {}),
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
  // gc_viewer and gc_reviewer are read-only, except that gc_reviewer (gc:review) may decide TBS reviews.
  // decideTbsReviews needs gc:review: only gc_reviewer and super_admin may call it.
  // Team and assignment mutations need org:admin, so org_user is refused too. updateUserPreferences is open to every signed-in user.
  const reviewCall = info.fieldName === 'decideTbsReviews';
  const forbidden = SELF_SERVICE_MUTATIONS.has(info.fieldName) ? false
    : reviewCall ? !REVIEW_ROLES.has(ctx.role)
      : GC_ROLES.has(ctx.role) || (ORG_ADMIN_MUTATIONS.has(info.fieldName) && ctx.role === 'org_user');
  if (forbidden) {
    const hasErrorUnion = Object.values(payloadType.getFields()).some((f) => isUnionType(getNamedType(f.type)) && schema.getPossibleTypes(getNamedType(f.type)).some(isError));
    if (!hasErrorUnion) throw new GraphQLError(`Forbidden: role ${ctx.role} cannot call ${info.fieldName}`, { extensions: { code: 'FORBIDDEN' } });
    ctx.forbidden = true;
  }
  const payload = { __typename: payloadType.name };
  for (const name of Object.keys(payloadType.getFields())) {
    if (name === 'clientMutationId') payload.clientMutationId = input.clientMutationId ?? null;
    else if (name in input && isScalarType(getNamedType(payloadType.getFields()[name].type))) payload[name] = input[name];
  }
  const custom = MUTATION_MOCKS[info.fieldName];
  return custom && !ctx.forbidden && !ctx.mockError ? { ...payload, ...custom(input, ctx) } : payload;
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
