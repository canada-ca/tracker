'use strict';
// Smoke test against a running sandbox (default http://localhost:4000/graphql).
// Runs every examples/*.graphql file, checks for Finding.guidance, restricted
// findings, teams, grouped next steps, myQueue, preferences and the TBS review
// queue, an introspection query, and one generated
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
      edges { node { id guidanceTag category title guidance { tagId kind tagName plainName standardName guidance nextSteps requirement requirementLevel effectiveLevel countsFrom defaultSeverity control } } }
    }
  }`;
  const vars = { tags: ['dns5', 'web1', 'threat-cve'] };
  const en = nodesOf(await run('Finding.guidance (EN)', q, vars), 'findings');
  const fr = nodesOf(await run('Finding.guidance (FR, accept-language: fr-CA)', q, vars, { 'accept-language': 'fr-CA' }), 'findings');
  check('guidance resolves the entry named by guidanceTag', new Set(en.map((n) => n.guidanceTag)).size === 3 && en.every((n) => n.guidance && n.guidance.tagId === n.guidanceTag), en.map((n) => `${n.id}->${n.guidance && n.guidance.tagId}`).join(', '));
  check('category follows the entry: requirement tag -> GC_COMPLIANCE, threat entry -> THREAT_EXPOSURE', en.every((n) => (n.guidance.kind === 'THREAT_ENTRY') === (n.category === 'THREAT_EXPOSURE')));
  check('threat entries carry no requirement or level', en.filter((n) => n.guidance.kind === 'THREAT_ENTRY').every((n) => n.guidance.requirement === null && n.guidance.requirementLevel === null));
  check('a tag before its countsFrom date acts as INFORMATIONAL', en.filter((n) => n.guidance.countsFrom && n.guidance.countsFrom > '2026-12-15').every((n) => n.guidance.effectiveLevel === 'INFORMATIONAL'));
  check('guidance and title are in the reader\'s language', fr.length === en.length && fr.every((n, i) => n.guidance.tagName !== en[i].guidance.tagName && n.title.startsWith(n.guidance.plainName)), fr.map((n) => n.guidance.tagName).join(' | '));
  check('title is the plain-language name, with the standard name kept apart (B3)', en.every((n) => n.guidance.plainName && n.title.startsWith(n.guidance.plainName)), [...new Set(en.map((n) => `${n.guidance.plainName} / ${n.guidance.standardName}`))].join(' | '));
  console.log(`      EN: ${[...new Set(en.map((n) => `${n.guidanceTag}="${n.guidance.tagName}"`))].join(', ')}`);
}

const ADMIN = { 'x-mock-role': 'org_admin' };
const HC = 'org-hc';

// Teams (1.11): CRUD as org_admin, refused for gc_viewer and org_user; organizations without teams. Leaves no state behind.
async function teamCrudChecks() {
  const listQ = `query T($slug: Slug!) { findOrganizationBySlug(orgSlug: $slug) { teams(first: 20) { totalCount edges { node { id name memberCount members(first: 10) { edges { node { user { id } teams { id } } } } } } } teamSummaries(period: LAST30DAYS) { team { name } openCount slaCompliancePercentage } } }`;
  const hc = (await run('Organization.teams (Health Canada)', listQ, { slug: 'health-canada' }, ADMIN)).data.findOrganizationBySlug;
  const names = hc.teams.edges.map((e) => e.node.name);
  check('Health Canada has the three seeded teams', ['Web platform', 'Email and DNS', 'Network'].every((n) => names.includes(n)), names.join(', '));
  const kn = hc.teams.edges.flatMap((e) => e.node.members.edges).find((e) => e.node.user.id === 'user-k-nguyen');
  check('membership lives on affiliations; a user can be in several teams', kn && kn.node.teams.length >= 2);
  check('per-team open counts and SLA % in the org rollup, plus a no-team row', hc.teamSummaries.length === names.length + 1 && hc.teamSummaries.every((r) => r.openCount != null && r.slaCompliancePercentage != null) && hc.teamSummaries.some((r) => r.team === null));
  const cihr = (await run('Organization.teams (CIHR, no teams)', listQ, { slug: 'canadian-institutes-of-health-research' }, ADMIN)).data.findOrganizationBySlug;
  check('a small organization can have no teams', cihr.teams.totalCount === 0 && cihr.teamSummaries.length === 0);

  const teamSel = '__typename ... on Team { id name description contactEmail memberCount organization { id } } ... on TeamError { code description }';
  const createM = `mutation C($input: CreateTeamInput!) { createTeam(input: $input) { clientMutationId result { ${teamSel} } } }`;
  const updateM = `mutation U($input: UpdateTeamInput!) { updateTeam(input: $input) { result { ${teamSel} } } }`;
  const membersM = `mutation M($input: SetTeamMembersInput!) { setTeamMembers(input: $input) { result { ${teamSel} } } }`;
  const deleteM = `mutation D($input: DeleteTeamInput!) { deleteTeam(input: $input) { result { __typename ... on StatusResult { status } ... on TeamError { code description } } } }`;
  const input = { orgId: HC, name: 'Smoke test team', description: 'Created by smoke.js', memberIds: ['user-a-singh'], clientMutationId: 'smoke-team' };

  const viewer = (await run('createTeam as gc_viewer', createM, { input }, { 'x-mock-role': 'gc_viewer' })).data.createTeam.result;
  check('gc_viewer cannot create teams (TeamError 403)', viewer.__typename === 'TeamError' && viewer.code === 403);
  const user = (await run('createTeam as org_user', createM, { input }, { 'x-mock-role': 'org_user' })).data.createTeam.result;
  check('org_user cannot create teams (org:admin only)', user.__typename === 'TeamError' && user.code === 403);

  const created = (await run('createTeam as org_admin', createM, { input }, ADMIN)).data.createTeam;
  check('org_admin creates a team in its organization', created.result.__typename === 'Team' && created.result.organization.id === HC && created.result.memberCount === 1 && created.clientMutationId === 'smoke-team', JSON.stringify(created.result));
  if (created.result.__typename !== 'Team') return;
  const id = created.result.id;
  const dup = (await run('createTeam with a duplicate name', createM, { input }, ADMIN)).data.createTeam.result;
  check('duplicate team name in the organization is refused', dup.__typename === 'TeamError' && dup.code === 409);
  const cross = (await run('createTeam with a member from another organization', createM, { input: { ...input, name: 'Cross-org team', memberIds: ['user-r-martin'] } }, ADMIN)).data.createTeam.result;
  check('teams never span organizations', cross.__typename === 'TeamError' && cross.code === 400, cross.description);
  const updated = (await run('updateTeam', updateM, { input: { teamId: id, name: 'Smoke test team (renamed)', contactEmail: 'smoke@hc-sc.gc.ca' } }, ADMIN)).data.updateTeam.result;
  check('updateTeam renames and sets the contact email', updated.name === 'Smoke test team (renamed)' && updated.contactEmail === 'smoke@hc-sc.gc.ca');
  const members = (await run('setTeamMembers', membersM, { input: { teamId: id, memberIds: ['user-a-singh', 'user-j-roy', 'user-1001'] } }, ADMIN)).data.setTeamMembers.result;
  check('setTeamMembers replaces the member list', members.memberCount === 3);
  const badMembers = (await run('setTeamMembers with a member from another organization', membersM, { input: { teamId: id, memberIds: ['user-r-martin'] } }, ADMIN)).data.setTeamMembers.result;
  check('setTeamMembers refuses users from another organization', badMembers.__typename === 'TeamError');
  const deleted = (await run('deleteTeam', deleteM, { input: { teamId: id } }, ADMIN)).data.deleteTeam.result;
  check('deleteTeam removes the team', deleted.__typename === 'StatusResult');
  const after = (await run('Organization.teams after delete', listQ, { slug: 'health-canada' }, ADMIN)).data.findOrganizationBySlug;
  check('deleted team is gone', !after.teams.edges.some((e) => e.node.id === id));
}

// Assignment to a team (4.2, 1.11), the team filter on findings and domains, and the bulk domain owner. Restores state.
async function teamAssignmentChecks() {
  const assignM = `mutation A($input: AssignFindingsInput!) { assignFindings(input: $input) { result { __typename ... on FindingBulkResult { status findings { id orgs { assignee { user { id } team { id name } source } } } } ... on FindingError { code description } } } }`;
  const byTeamQ = `query F($team: ID!) { findOrganizationBySlug(orgSlug: "health-canada") { findings(filters: { teamId: $team }, first: 50) { totalCount edges { node { id orgs { assignee { team { id } } } } } } } }`;
  const ids = (body) => body.data.findOrganizationBySlug.findings.edges.map((e) => e.node.id);

  const network = await run('findings with team filter (Network)', byTeamQ, { team: 'team-hc-network' }, ADMIN);
  check('team filter returns only that team\'s findings', ids(network).length > 0 && network.data.findOrganizationBySlug.findings.edges.every((e) => e.node.orgs[0].assignee.team.id === 'team-hc-network'), ids(network).join(', '));

  const toWeb = (await run('assignFindings to a team', assignM, { input: { findingIds: ['F-10405'], orgId: HC, teamId: 'team-hc-web' } }, ADMIN)).data.assignFindings.result;
  const a = toWeb.findings && toWeb.findings[0].orgs[0].assignee;
  check('a finding can be assigned to a team', a && a.team.name === 'Web platform' && a.user === null && a.source === 'OPERATOR', JSON.stringify(a));
  check('team filter follows the new assignment', ids(await run('team filter after assignment (Web platform)', byTeamQ, { team: 'team-hc-web' }, ADMIN)).includes('F-10405')
    && !ids(await run('team filter after assignment (Network)', byTeamQ, { team: 'team-hc-network' }, ADMIN)).includes('F-10405'));
  const person = (await run('assignFindings to a person within a team', assignM, { input: { findingIds: ['F-10405'], orgId: HC, teamId: 'team-hc-network', assigneeId: 'user-p-leblanc' } }, ADMIN)).data.assignFindings.result;
  const pa = person.findings && person.findings[0].orgs[0].assignee;
  check('a person within a team: both user and team set', pa && pa.user.id === 'user-p-leblanc' && pa.team.id === 'team-hc-network');
  const notMember = (await run('assignFindings to a non-member within a team', assignM, { input: { findingIds: ['F-10405'], orgId: HC, teamId: 'team-hc-web', assigneeId: 'user-j-roy' } }, ADMIN)).data.assignFindings.result;
  check('a person within a team must be a member', notMember.__typename === 'FindingError' && notMember.code === 400, notMember.description);
  const otherOrg = (await run('assignFindings with another organization\'s team', assignM, { input: { findingIds: ['F-10405'], orgId: 'org-phac', teamId: 'team-hc-web' } }, ADMIN)).data.assignFindings.result;
  check('a team from another organization is refused', otherOrg.__typename === 'FindingError');
  const userTry = (await run('assignFindings as org_user', assignM, { input: { findingIds: ['F-10405'], orgId: HC, teamId: 'team-hc-web' } }, { 'x-mock-role': 'org_user' })).data.assignFindings.result;
  check('assignFindings needs org:admin', userTry.__typename === 'FindingError' && userTry.code === 403);
  await run('assignFindings back to the Network team', assignM, { input: { findingIds: ['F-10405'], orgId: HC, teamId: 'team-hc-network' } }, ADMIN);

  const domQ = `query D($v: FilterValue) { findMyDomains(filters: [{ filterCategory: TEAM, comparison: EQUAL, filterValue: $v }], first: 50) { totalCount edges { node { domain claims { owner { team { id } } } } } } }`;
  const net = (await run('domains with team filter (Network)', domQ, { v: 'team-hc-network' }, ADMIN)).data.findMyDomains;
  check('team filter on domains uses the claim owner', net.totalCount === 3 && net.edges.every((e) => e.node.claims[0].owner.team.id === 'team-hc-network'), net.edges.map((e) => e.node.domain).join(', '));
  const none = (await run('domains with no owning team', domQ, { v: 'none' }, ADMIN)).data.findMyDomains;
  check('filterValue none lists domains with no owning team', none.edges.map((e) => e.node.domain).join() === 'vaccines.canada.ca');
  const bulkM = `mutation B($input: UpdateDomainsByDomainIdsInput!) { updateDomainsByDomainIds(input: $input) { result { __typename ... on DomainBulkResult { updatedCount } ... on DomainError { code } } } }`;
  const bulk = (await run('bulk domain update sets the owning team', bulkM, { input: { orgId: HC, domainIds: ['domain-print.hc-sc.gc.ca'], changes: { ownerTeamId: 'team-hc-email' } } }, ADMIN)).data.updateDomainsByDomainIds.result;
  const moved = (await run('domains with team filter (Email and DNS)', domQ, { v: 'team-hc-email' }, ADMIN)).data.findMyDomains;
  check('bulk domain update accepts a team', bulk.updatedCount === 1 && moved.edges.some((e) => e.node.domain === 'print.hc-sc.gc.ca'));
  await run('bulk domain update restores the owning team', bulkM, { input: { orgId: HC, domainIds: ['domain-print.hc-sc.gc.ca'], changes: { ownerTeamId: 'team-hc-network' } } }, ADMIN);
}

// myQueue (4.2, 1.11): my work plus my team's work.
async function myQueueChecks() {
  const q = `query Q { mine: myQueue(scope: MINE, first: 50) { totalCount edges { node { id orgs { assignee { user { id } team { id } } } } } }
    teams: myQueue(scope: MY_TEAMS, first: 50) { totalCount edges { node { id orgs { assignee { user { id } team { id } } } } } }
    all: myQueue(first: 50) { totalCount edges { node { id } } }
    findMe { orgRoles { organization { id } teams { id name } } } }`;
  const d = (await run('myQueue (MINE, MY_TEAMS, ALL) as org_admin', q, undefined, ADMIN)).data;
  const myTeams = d.findMe.orgRoles.flatMap((r) => r.teams.map((t) => t.id));
  const nodes = (c) => c.edges.map((e) => e.node);
  check('findMe lists the user\'s teams per organization', myTeams.join() === 'team-hc-web', myTeams.join());
  check('MINE holds findings assigned to the user', d.mine.totalCount > 0 && nodes(d.mine).every((n) => n.orgs[0].assignee.user && n.orgs[0].assignee.user.id === 'user-1001'));
  check('MY_TEAMS holds findings assigned to the user\'s teams', d.teams.totalCount > 0 && nodes(d.teams).every((n) => myTeams.includes(n.orgs[0].assignee.team.id)));
  const union = new Set([...nodes(d.mine), ...nodes(d.teams)].map((n) => n.id));
  check('myQueue includes team items by default (ALL = mine + my teams)', d.all.totalCount === union.size && d.all.totalCount > d.mine.totalCount, `mine ${d.mine.totalCount}, teams ${d.teams.totalCount}, all ${d.all.totalCount}`);
  const viewer = (await run('myQueue as gc_viewer', 'query { myQueue { totalCount } }', undefined, { 'x-mock-role': 'gc_viewer' })).data;
  check('gc_viewer has no queue (no affiliations)', viewer.myQueue.totalCount === 0);
}

// Grouped next steps (1.8, B3): one action per guidance entry, ordered by compliance impact then risk.
async function nextStepChecks() {
  const sel = 'totalCount findingCount edges { node { key rank title category findingCount domainCount guidanceTag { tagId plainName standardName } owner { user { id } team { id } } owners { owner { user { id } team { id } } findingCount } dueDate impact { complianceGain domainsAdvancingStep webCompliantDomains emailCompliantDomains } riskScore } }';
  const q = `query N($team: ID) { findOrganizationBySlug(orgSlug: "health-canada") { all: nextSteps(first: 50) { ${sel} } team: nextSteps(teamId: $team, first: 50) { ${sel} } byRisk: nextSteps(first: 50, orderBy: { field: RISK_SCORE, direction: DESC }) { edges { node { riskScore } } } }
    team: node(id: "team-hc-web") { __typename } findDomainByDomain(domain: "booking.hc-sc.gc.ca") { nextSteps { summary actions { rank title findingCount domainCount } } } }`;
  const d = (await run('Organization.nextSteps (org, team, by risk) and Domain.nextSteps', q, { team: 'team-hc-web' }, ADMIN)).data;
  const steps = d.findOrganizationBySlug.all.edges.map((e) => e.node);
  const ordered = steps.every((s, i) => {
    if (i === 0) return s.rank === 1;
    const p = steps[i - 1];
    const ka = [p.impact.complianceGain, p.impact.domainsAdvancingStep, p.riskScore];
    const kb = [s.impact.complianceGain, s.impact.domainsAdvancingStep, s.riskScore];
    for (let j = 0; j < ka.length; j++) if (ka[j] !== kb[j]) return ka[j] > kb[j] && s.rank === i + 1;
    return s.rank === i + 1;
  });
  check('ordered by compliance gain, then steps advanced, then risk', ordered, steps.slice(0, 5).map((s) => `${s.rank}. ${s.title} [${s.impact.complianceGain}/${s.impact.domainsAdvancingStep}/${s.riskScore}]`).join(' | '));
  check('one guidance tag across many domains is one action with a count', steps[0].guidanceTag.tagId === 'web1' && steps[0].title === 'Add a content security policy to 4 websites' && steps[0].domainCount === 4 && steps[0].impact.webCompliantDomains === 3);
  check('plain-language titles, plain and standard names on every action', steps.every((s) => s.title && s.guidanceTag.plainName) && steps.some((s) => s.guidanceTag.plainName === 'Email spoofing protection' && s.guidanceTag.standardName === 'DMARC'));
  check('owner is set exactly when every finding has the same owner', steps.every((s) => (s.owners.length === 1 && Boolean(s.owners[0].owner.team || s.owners[0].owner.user)) === Boolean(s.owner)));
  check('each action has a due date and the findingCount totals match', steps.every((s) => s.dueDate) && d.findOrganizationBySlug.all.findingCount === steps.reduce((n, s) => n + s.findingCount, 0));
  const team = d.findOrganizationBySlug.team.edges.map((e) => e.node);
  check('team-level next steps hold only that team\'s findings', team.length > 0 && team.length < steps.length && team.every((s) => s.owners.every((o) => o.owner.team && o.owner.team.id === 'team-hc-web')));
  const risks = d.findOrganizationBySlug.byRisk.edges.map((e) => e.node.riskScore);
  check('orderBy RISK_SCORE sorts by risk', risks.every((r, i) => i === 0 || risks[i - 1] >= r));
  const dom = d.findDomainByDomain.nextSteps;
  check('Domain.nextSteps has a plain summary and per-domain actions', Boolean(dom.summary) && dom.actions.length > 0 && dom.actions.every((s) => s.domainCount === 1), dom.summary);
  const fr = (await run('Organization.nextSteps (FR)', 'query { findOrganizationBySlug(orgSlug: "health-canada") { nextSteps(first: 1) { edges { node { title guidanceTag { plainName } } } } } }', undefined, { ...ADMIN, 'accept-language': 'fr' })).data;
  check('next-step titles follow the reader\'s language', fr.findOrganizationBySlug.nextSteps.edges[0].node.title.startsWith('Ajouter'), fr.findOrganizationBySlug.nextSteps.edges[0].node.title);
}

// Preferences (0.8, B3): density and showTechnical round trip. Restores the defaults.
async function preferenceChecks() {
  const meQ = 'query { findMe { preferences { colorMode viewMode density showTechnical } } }';
  const updM = `mutation P($input: UpdateUserPreferencesInput!) { updateUserPreferences(input: $input) { clientMutationId result { __typename ... on UserPreferences { colorMode viewMode density showTechnical } ... on PlatformError { code } } } }`;
  const role = { 'x-mock-role': 'org_user' };
  const before = (await run('findMe.preferences (defaults)', meQ, undefined, role)).data.findMe.preferences;
  check('density defaults to COMFORTABLE and showTechnical to false', before.density === 'COMFORTABLE' && before.showTechnical === false, JSON.stringify(before));
  const upd = (await run('updateUserPreferences (density, showTechnical)', updM, { input: { density: 'COMPACT', showTechnical: true, viewMode: 'SCROLL', clientMutationId: 'smoke-prefs' } }, role)).data.updateUserPreferences;
  const after = (await run('findMe.preferences after update', meQ, undefined, role)).data.findMe.preferences;
  check('preferences round trip through findMe', upd.result.density === 'COMPACT' && after.density === 'COMPACT' && after.showTechnical === true && after.viewMode === 'SCROLL' && after.colorMode === before.colorMode && upd.clientMutationId === 'smoke-prefs', JSON.stringify(after));
  await run('updateUserPreferences (restore defaults)', updM, { input: { density: 'COMFORTABLE', showTechnical: false, viewMode: before.viewMode } }, role);
}

// Partner pipelines (2.11): source CCCS or SSC, with the "Reported by" label.
async function partnerChecks() {
  const q = 'query { findings(filters: { sources: [CCCS, SSC] }, first: 10) { edges { node { id type source sourceLabel title } } } }';
  const en = (await run('partner findings (sourceLabel)', q)).data.findings.edges.map((e) => e.node);
  check('partner findings carry source CCCS or SSC and a "Reported by" label', en.length > 0 && en.every((n) => n.type === 'PARTNER_FINDING' && n.sourceLabel === `Reported by ${n.source}`), en.map((n) => `${n.id} ${n.sourceLabel}`).join(', '));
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
    '10': { slug: 'health-canada', teamId: 'team-hc-network', teamFilter: 'team-hc-network',
      assign: { findingIds: ['F-10444'], orgId: 'org-hc', teamId: 'team-hc-web', assigneeId: 'user-a-singh', clientMutationId: 'demo-assign' },
      team: { orgId: 'org-hc', name: 'Incident response', description: 'Urgent CCCS and SSC notifications', contactEmail: 'ir@hc-sc.gc.ca', memberIds: ['user-a-singh', 'user-k-nguyen'], clientMutationId: 'demo-team' },
      prefs: { density: 'COMPACT', showTechnical: true, clientMutationId: 'demo-prefs' } },
    '09': { status: 'ACTIVE', input: { nameEn: 'Another Sample Authority (sample)', nameFr: 'Another Sample Authority (exemple)', evidence: [{ field: 'ISSUER', value: 'Another Sample Authority' }], reason: 'Sample entry.', clientMutationId: 'demo-3' } },
  };
  // Team, next-step, queue and preference checks run before the examples, which change assignments (example 10).
  await teamCrudChecks();
  await teamAssignmentChecks();
  await myQueueChecks();
  await nextStepChecks();
  await preferenceChecks();
  await partnerChecks();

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
    } else if (file.startsWith('10')) {
      for (const op of ['Teams', 'NextSteps', 'MyQueue']) await run(`${file} ${op}`, query, v, ADMIN, op);
      const assigned = await run(`${file} AssignToTeam`, query, v, ADMIN, 'AssignToTeam');
      const a = assigned.data.assignFindings.result.findings[0].orgs[0].assignee;
      console.log(`      F-10444 assigned to ${a.user.displayName} within ${a.team.name}`);
      const team = await run(`${file} CreateTeam`, query, v, ADMIN, 'CreateTeam');
      console.log(`      createTeam: ${team.data.createTeam.result.__typename} ${team.data.createTeam.result.name || team.data.createTeam.result.code}`);
      const viewer = await run(`${file} CreateTeam as gc_viewer`, query, v, { 'x-mock-role': 'gc_viewer' }, 'CreateTeam');
      console.log(`      gc_viewer createTeam: ${viewer.data.createTeam.result.__typename} ${viewer.data.createTeam.result.code}`);
      const prefs = await run(`${file} Preferences`, query, v, { 'x-mock-role': 'gc_reviewer' }, 'Preferences');
      console.log(`      preferences: ${JSON.stringify(prefs.data.updateUserPreferences.result)}`);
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
