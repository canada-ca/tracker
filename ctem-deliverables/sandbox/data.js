'use strict';
// Invented Health Canada style sample data. Mirrors ctem-deliverables/src/mockup.app.js.
// Nothing here is real.

const WEB_PHASES = ['ASSESS', 'DEPLOY', 'ENFORCE', 'HARDEN'];
const MAIL_PHASES = ['ASSESS', 'DEPLOY', 'ENFORCE', 'MAINTAIN'];

const ORGS = [
  { id: 'org-hc', acronym: 'HC', name: 'Health Canada', slug: 'health-canada', verified: true, isAgentOfParliament: false, domainCount: 7, web: 71.4, email: 83.2 },
  { id: 'org-phac', acronym: 'PHAC', name: 'Public Health Agency of Canada', slug: 'public-health-agency-of-canada', verified: true, isAgentOfParliament: false, domainCount: 4, web: 64.9, email: 77.5 },
  { id: 'org-cihr', acronym: 'CIHR', name: 'Canadian Institutes of Health Research', slug: 'canadian-institutes-of-health-research', verified: true, isAgentOfParliament: false, domainCount: 3, web: 88.0, email: 91.3 },
  { id: 'org-cfia', acronym: 'CFIA', name: 'Canadian Food Inspection Agency', slug: 'canadian-food-inspection-agency', verified: true, isAgentOfParliament: false, domainCount: 5, web: 58.2, email: 69.0 },
  { id: 'org-oag', acronym: 'OAG', name: 'Office of the Auditor General', slug: 'office-of-the-auditor-general', verified: true, isAgentOfParliament: true, domainCount: 2, web: 95.1, email: 97.8 },
  { id: 'org-pcmltfc', acronym: 'PCH', name: 'Canadian Heritage', slug: 'canadian-heritage', verified: false, isAgentOfParliament: false, domainCount: 3, web: 49.7, email: 55.4 },
];

// web / mail are indexes into WEB_PHASES / MAIL_PHASES.
const DOMAINS = [
  { domain: 'www.hc-sc.gc.ca', reach: 'PUBLIC', web: 3, mail: 3, owner: 'Web Services', risk: 38, tech: ['Drupal'] },
  { domain: 'booking.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 2, owner: 'A. Singh', risk: 82, tech: ['ASP.NET'] },
  { domain: 'forms.hc-sc.gc.ca', reach: 'PUBLIC', web: 3, mail: 1, owner: 'M. Tremblay', risk: 91, tech: ['PHP 8.1.12'] },
  { domain: 'api.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 3, owner: 'M. Tremblay', risk: 64, tech: ['nginx 1.22.1'] },
  { domain: 'grants.hc-sc.gc.ca', reach: 'PUBLIC', web: 1, mail: 0, owner: 'J. Roy', risk: 52, tech: ['Apache HTTP Server 2.4.54'] },
  { domain: 'library.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 3, owner: 'J. Roy', risk: 47, tech: ['PHP 8.2.7'] },
  { domain: 'news.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 2, owner: 'Web Services', risk: 58, tech: ['PHP 8.2.7'] },
  { domain: 'intranet.hc-sc.gc.ca', reach: 'INTERNAL', web: 1, mail: 1, owner: 'IT Operations', risk: 33, tech: ['Apache HTTP Server 2.4.62'] },
  { domain: 'old-clinics.hc-sc.gc.ca', reach: 'PUBLIC', web: 0, mail: 0, owner: 'K. Nguyen', risk: 94, tech: [] },
  { domain: 'vaccines.canada.ca', reach: 'PUBLIC', web: 3, mail: 3, owner: 'PHAC Web', risk: 21, tech: ['nginx 1.26.2'] },
];

const FINDINGS = [
  { id: 'F-10482', category: 'THREAT_EXPOSURE', risk: 94, sev: 'CRITICAL', title: 'Subdomain takeover: dangling CNAME to deprovisioned Azure App Service', domain: 'old-clinics.hc-sc.gc.ca', type: 'SUBDOMAIN_TAKEOVER', source: 'TRACKER', detector: 'subdomain-takeover', status: 'OPEN', conf: 'CONFIRMED', proof: 'CNAME hc-clinics-legacy.azurewebsites.net returns NXDOMAIN' },
  { id: 'F-10477', category: 'THREAT_EXPOSURE', risk: 91, sev: 'CRITICAL', title: 'CVE-2024-4577: PHP-CGI argument injection', domain: 'forms.hc-sc.gc.ca', type: 'CVE', source: 'TRACKER', detector: 'cve-matcher', status: 'IN_PROGRESS', conf: 'PROBABLE', cve: { cveId: 'CVE-2024-4577', cvss: 9.8, cwe: 'CWE-78' }, kev: true, epss: 0.94, proof: 'PHP 8.1.12 (component inventory)' },
  { id: 'F-10463', category: 'THREAT_EXPOSURE', risk: 78, sev: 'HIGH', title: 'Admin interface exposed to the internet', domain: 'booking.hc-sc.gc.ca', type: 'EXPOSED_MANAGEMENT_INTERFACE', source: 'TRACKER', detector: 'mgmt-interface', status: 'OPEN', conf: 'CONFIRMED', proof: 'GET /admin returned 200 with login form' },
  { id: 'F-10451', category: 'GC_COMPLIANCE', risk: 66, sev: 'HIGH', title: 'TLS 1.0 and 1.1 still enabled', domain: 'api.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'tls-protocols', status: 'OPEN', conf: 'CONFIRMED', proof: 'Server accepted TLSv1.1 handshake' },
  { id: 'F-10447', category: 'GC_COMPLIANCE', risk: 52, sev: 'MEDIUM', title: 'HSTS header missing', domain: 'grants.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'hsts', status: 'OPEN', conf: 'CONFIRMED', proof: 'No Strict-Transport-Security header' },
  { id: 'F-10439', category: 'GC_COMPLIANCE', risk: 49, sev: 'MEDIUM', title: 'SPF record missing', domain: 'forms.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'spf', status: 'IN_PROGRESS', conf: 'CONFIRMED', proof: 'No v=spf1 TXT record' },
  { id: 'F-10431', category: 'GC_COMPLIANCE', risk: 44, sev: 'MEDIUM', title: 'DKIM selector not found', domain: 'booking.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dkim', status: 'ACCEPTED', conf: 'PROBABLE', proof: 'Tried 24 common selectors' },
  { id: 'F-10420', category: 'THREAT_EXPOSURE', risk: 71, sev: 'HIGH', title: 'Lookalike domain with live MX record', domain: 'hc-sc-portal.ca', type: 'LOOKALIKE', source: 'TRACKER', detector: 'lookalike', status: 'OPEN', conf: 'PROBABLE', proof: 'MX mail.hc-sc-portal.ca registered 6 days ago' },
  { id: 'F-10402', category: 'THREAT_EXPOSURE', risk: 58, sev: 'MEDIUM', title: 'CCCS AL26-026: PHP version affected', domain: 'news.hc-sc.gc.ca', type: 'ADVISORY', source: 'CCCS', detector: 'advisory-match', status: 'OPEN', conf: 'PROBABLE', epss: 0.31, proof: 'public advisory AL26-026 affected: PHP < 8.2.20' },
  { id: 'F-10398', category: 'THREAT_EXPOSURE', risk: 40, sev: 'LOW', title: 'Apache HTTP Server 2.4.54 is end of life', domain: 'grants.hc-sc.gc.ca', type: 'END_OF_LIFE', source: 'TRACKER', detector: 'eol', status: 'RESOLVED', conf: 'CONFIRMED', proof: 'Server: Apache/2.4.54' },
  { id: 'F-10390', category: 'GC_COMPLIANCE', risk: 30, sev: 'LOW', title: 'Certificate expires in 21 days', domain: 'library.hc-sc.gc.ca', type: 'CERTIFICATE_EXPIRING', source: 'TRACKER', detector: 'cert-expiry', status: 'FALSE_POSITIVE', conf: 'CONFIRMED', proof: 'notAfter 2026-12-24' },
];

// Finding F-10501 (work item 2.25) mirrors the console mockup. Evidence is typed in `untrustedCertificate`.
const UNTRUSTED_CERTIFICATE_FINDING = {
  id: 'F-10501', category: 'THREAT_EXPOSURE', risk: 80, sev: 'HIGH', title: 'Active certificate from an untrusted CA', domain: 'booking.hc-sc.gc.ca', type: 'UNTRUSTED_CERTIFICATE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED',
  proof: 'Issuer O=Example Untrusted Authority Ltd (sample) on the served leaf certificate',
  untrustedCertificate: { fingerprint: '3C:9D:7A:51:E0:B8:42:6F:19:AC:03:D4:8E:75:2B:C1:90:5F:E3:66:A8:14:7D:0B:92:CE:31:F8:44:AA:1B:A2', chainPosition: 'LEAF', matchedField: 'ISSUER', matchedValue: 'Example Untrusted Authority Ltd', caId: 'UCA-0001', listVersion: 7 },
};
FINDINGS.splice(3, 0, UNTRUSTED_CERTIFICATE_FINDING);

// Super-admin managed list (work item 2.25). All names are invented samples. field is an UntrustedCaFieldEnum value.
const UNTRUSTED_LIST_VERSION = 7;
const UNTRUSTED_CAS = [
  { caId: 'UCA-0001', nameEn: 'Example Untrusted Authority Ltd (sample)', nameFr: 'Example Untrusted Authority Ltd (exemple)', evidence: [{ field: 'ISSUER', attribute: 'O', value: 'Example Untrusted Authority Ltd' }],
    reason: 'Sample entry: removed from the GC-recommended CA set.', referenceUrl: 'https://example.org/guidance/uca-0001', status: 'ACTIVE', version: 3, addedBy: 'J. Lavoie', addedAt: '2026-11-12T14:00:00.000Z', retiredAt: null },
  { caId: 'UCA-0002', nameEn: 'Sample Registry Trust Co (sample)', nameFr: 'Sample Registry Trust Co (exemple)', evidence: [{ field: 'EITHER', attribute: 'O', value: 'Sample Registry Trust Co' }],
    reason: 'Sample entry: sub-CA evidence is checked in issuer and subject.', referenceUrl: 'https://example.org/guidance/uca-0002', status: 'ACTIVE', version: 1, addedBy: 'J. Lavoie', addedAt: '2026-12-01T09:31:00.000Z', retiredAt: null },
  { caId: 'UCA-0003', nameEn: 'Demo Legacy Roots Inc (sample)', nameFr: 'Demo Legacy Roots Inc (exemple)', evidence: [{ field: 'SUBJECT', attribute: 'O', value: 'Demo Legacy Roots Inc' }],
    reason: 'Sample entry: retired after the CA was re-admitted to the recommended set.', referenceUrl: 'https://example.org/guidance/uca-0003', status: 'RETIRED', version: 2, addedBy: 'J. Lavoie', addedAt: '2026-09-03T14:00:00.000Z', retiredAt: '2026-11-02T14:00:00.000Z' },
];

// Stored certificate inventory (2.4). chain lists the O= values of every certificate the endpoint served: [position, issuer O, subject O].
const CERTIFICATES = [
  { fingerprint: '5E:2A:10:C4:7B:93:E8:21:0D:66:A9:F2:3B:80:5C:17:D4:E9:72:AB:36:0F:C8:91:5D:23:B7:6E:48:F0:19:91', domains: ['api.hc-sc.gc.ca'], notAfter: '2026-12-10T23:59:59.000Z', chain: [['LEAF', 'Entrust, Inc.', 'Health Canada']] },
  { fingerprint: 'A1:07:6C:3E:92:F5:08:B4:D1:7A:2E:63:C9:80:15:EB:4F:A2:97:30:DD:5B:68:0C:F1:84:2A:E6:93:7D:B0:3C', domains: ['www.hc-sc.gc.ca', 'news.hc-sc.gc.ca'], notAfter: '2027-08-18T23:59:59.000Z', chain: [['LEAF', 'DigiCert Inc', 'Health Canada']] },
  { fingerprint: '77:B0:5A:E1:3D:98:C2:46:0F:B3:7E:29:D5:8A:61:F4:1C:E7:30:9B:A8:52:0D:C6:7F:14:E9:83:2B:D0:6A:E4', domains: ['intranet.hc-sc.gc.ca'], notAfter: '2027-06-02T23:59:59.000Z', chain: [['LEAF', 'Government of Canada', 'Health Canada']] },
  { fingerprint: UNTRUSTED_CERTIFICATE_FINDING.untrustedCertificate.fingerprint, domains: ['booking.hc-sc.gc.ca'], notAfter: '2027-03-14T23:59:59.000Z', chain: [['LEAF', 'Example Untrusted Authority Ltd', 'Health Canada']] },
];

const COMPONENTS = [
  { domain: 'forms.hc-sc.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.1.12' },
  { domain: 'library.hc-sc.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.2.7' },
  { domain: 'news.hc-sc.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.2.7' },
  { domain: 'www.hc-sc.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.2.21' },
  { domain: 'api.hc-sc.gc.ca', vendor: 'F5', product: 'nginx', version: '1.22.1' },
  { domain: 'vaccines.canada.ca', vendor: 'F5', product: 'nginx', version: '1.26.2' },
  { domain: 'grants.hc-sc.gc.ca', vendor: 'Apache', product: 'Apache HTTP Server', version: '2.4.54' },
  { domain: 'intranet.hc-sc.gc.ca', vendor: 'Apache', product: 'Apache HTTP Server', version: '2.4.62' },
  { domain: 'www.hc-sc.gc.ca', vendor: 'Drupal', product: 'Drupal', version: '10.2.5' },
  { domain: 'booking.hc-sc.gc.ca', vendor: 'Microsoft', product: 'ASP.NET', version: '4.8.1' },
];

const ADVISORIES = [
  { advisoryId: 'AL26-026', title: 'PHP vulnerabilities affecting versions before 8.2.20', issuedAt: '2026-11-14T13:00:00.000Z', products: [{ vendor: 'PHP Group', product: 'PHP', versionRange: '< 8.2.20' }], cves: ['CVE-2024-4577'], link: 'https://www.cyber.gc.ca/en/alerts-advisories/al26-026', active: true, affectedAssetCount: 19, affectedDepartmentCount: 6 },
  { advisoryId: 'AL26-031', title: 'nginx security update', issuedAt: '2026-11-21T15:30:00.000Z', products: [{ vendor: 'F5', product: 'nginx', versionRange: '>= 1.18.0, < 1.26.2' }], cves: ['CVE-2024-7347'], link: 'https://www.cyber.gc.ca/en/alerts-advisories/al26-031', active: true, affectedAssetCount: 11, affectedDepartmentCount: 4 },
  { advisoryId: 'AL26-019', title: 'Apache HTTP Server vulnerabilities', issuedAt: '2026-10-30T12:00:00.000Z', products: [{ vendor: 'Apache', product: 'Apache HTTP Server', versionRange: '< 2.4.62' }], cves: ['CVE-2024-38475'], link: 'https://www.cyber.gc.ca/en/alerts-advisories/al26-019', active: true, affectedAssetCount: 8, affectedDepartmentCount: 3 },
  { advisoryId: 'AL26-004', title: 'Drupal core security release', issuedAt: '2026-09-08T14:00:00.000Z', products: [{ vendor: 'Drupal', product: 'Drupal', versionRange: '< 10.2.2' }], cves: ['CVE-2024-22362'], link: 'https://www.cyber.gc.ca/en/alerts-advisories/al26-004', active: false, affectedAssetCount: 0, affectedDepartmentCount: 0 },
];

const CANDIDATES = [
  { domain: 'hc-sc-portal.ca', source: 'certificate-transparency', confidence: 0.92 },
  { domain: 'healthcanada-grants.ca', source: 'lookalike-scan', confidence: 0.81 },
  { domain: 'santecanada-clinics.ca', source: 'whois-registrant', confidence: 0.76 },
  { domain: 'hc-vaccines.ca', source: 'certificate-transparency', confidence: 0.64 },
  { domain: 'pharmacare-hc.ca', source: 'dns-passive', confidence: 0.55 },
  { domain: 'hc-sc-booking.azurewebsites.net', source: 'cloud-endpoint', confidence: 0.47 },
];

const SCANNERS = [
  { scanner: 'dns', failureCount24h: 0, queueDepth: 12, deadLetterCount: 0 },
  { scanner: 'web', failureCount24h: 3, queueDepth: 148, deadLetterCount: 2 },
  { scanner: 'tls', failureCount24h: 1, queueDepth: 40, deadLetterCount: 0 },
  { scanner: 'component-fingerprint', failureCount24h: 9, queueDepth: 301, deadLetterCount: 11 },
  { scanner: 'subdomain-takeover', failureCount24h: 0, queueDepth: 5, deadLetterCount: 0 },
];

module.exports = { WEB_PHASES, MAIL_PHASES, ORGS, DOMAINS, FINDINGS, COMPONENTS, ADVISORIES, CANDIDATES, SCANNERS, UNTRUSTED_LIST_VERSION, UNTRUSTED_CAS, CERTIFICATES };
