'use strict';
// Invented Health Canada style sample data. Mirrors ctem-deliverables/src/mockup.app.js.
// Nothing here is real.

const WEB_PHASES = ['ASSESS', 'DEPLOY', 'ENFORCE', 'HARDEN'];
const MAIL_PHASES = ['ASSESS', 'DEPLOY', 'ENFORCE', 'MAINTAIN'];

const ORGS = [
  { id: 'org-hc', acronym: 'HC', name: 'Health Canada', slug: 'health-canada', primaryEmailDomain: 'hc-sc.gc.ca', verified: true, isAgentOfParliament: false, domainCount: 7, web: 71.4, email: 83.2 },
  { id: 'org-phac', acronym: 'PHAC', name: 'Public Health Agency of Canada', slug: 'public-health-agency-of-canada', verified: true, isAgentOfParliament: false, domainCount: 4, web: 64.9, email: 77.5 },
  { id: 'org-cihr', acronym: 'CIHR', name: 'Canadian Institutes of Health Research', slug: 'canadian-institutes-of-health-research', verified: true, isAgentOfParliament: false, domainCount: 3, web: 88.0, email: 91.3 },
  { id: 'org-cfia', acronym: 'CFIA', name: 'Canadian Food Inspection Agency', slug: 'canadian-food-inspection-agency', verified: true, isAgentOfParliament: false, domainCount: 5, web: 58.2, email: 69.0 },
  { id: 'org-oag', acronym: 'OAG', name: 'Office of the Auditor General', slug: 'office-of-the-auditor-general', verified: true, isAgentOfParliament: true, domainCount: 2, web: 95.1, email: 97.8 },
  { id: 'org-pcmltfc', acronym: 'PCH', name: 'Canadian Heritage', slug: 'canadian-heritage', verified: false, isAgentOfParliament: false, domainCount: 3, web: 49.7, email: 55.4 },
];

// web / mail are indexes into WEB_PHASES / MAIL_PHASES.
const DOMAINS = [
  { domain: 'www.hc-sc.gc.ca', reach: 'PUBLIC', web: 3, mail: 3, owner: 'Web Services', risk: 38, tech: ['Drupal'] },
  { domain: 'booking.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 2, owner: 'A. Singh', risk: 82, tech: ['ASP.NET'], edge: 'Sample CDN', control: { kind: 'WAF', tbs: 'APPROVED' } },
  { domain: 'forms.hc-sc.gc.ca', reach: 'PUBLIC', web: 3, mail: 1, owner: 'M. Tremblay', risk: 91, tech: ['PHP 8.1.12'] },
  { domain: 'api.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 3, owner: 'M. Tremblay', risk: 64, tech: ['nginx 1.22.1'] },
  { domain: 'grants.hc-sc.gc.ca', reach: 'PUBLIC', web: 1, mail: 0, owner: 'J. Roy', risk: 52, tech: ['Apache HTTP Server 2.4.54'], override: { value: 'INTERNAL', reason: 'Firewalled to GC networks', tbs: 'PENDING' } },
  { domain: 'library.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 3, owner: 'J. Roy', risk: 47, tech: ['PHP 8.2.7'] },
  { domain: 'news.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 2, owner: 'Web Services', risk: 58, tech: ['PHP 8.2.7'] },
  { domain: 'intranet.hc-sc.gc.ca', reach: 'INTERNAL', web: 1, mail: 1, owner: 'IT Operations', risk: 33, tech: ['Apache HTTP Server 2.4.62'] },
  { domain: 'old-clinics.hc-sc.gc.ca', reach: 'PUBLIC', web: 0, mail: 0, owner: 'K. Nguyen', risk: 94, tech: [] },
  { domain: 'vaccines.canada.ca', reach: 'PUBLIC', web: 3, mail: 3, owner: 'PHAC Web', risk: 21, tech: ['nginx 1.26.2'] },
  { domain: 'vpn.hc-sc.gc.ca', reach: 'PUBLIC', web: 2, mail: 0, owner: 'IT Operations', risk: 88, tech: [] },
  { domain: 'print.hc-sc.gc.ca', reach: 'PUBLIC', web: 0, mail: 0, owner: 'IT Operations', risk: 60, tech: [] },
];

// Findings hold instance data only. guidanceTag references an entry in GUIDANCE (B1); title and guidance text are resolved from it at read time.
// restricted marks the Classification types. orgs is the per-org overlay (B1 orgs[]).
const FINDINGS = [
  { id: 'F-10482', category: 'GC_COMPLIANCE', guidanceTag: 'dns5', risk: 94, sev: 'CRITICAL', sevSource: 'DETECTOR', domain: 'old-clinics.hc-sc.gc.ca', type: 'SUBDOMAIN_TAKEOVER', source: 'TRACKER', detector: 'subdomain-takeover', status: 'OPEN', conf: 'CONFIRMED', observed: 'CNAME hc-clinics-legacy.azurewebsites.net', proof: 'CNAME hc-clinics-legacy.azurewebsites.net returns NXDOMAIN', firstSeenDays: 3, purgeOverdueDays: 2 },
  { id: 'F-10477', category: 'THREAT_EXPOSURE', guidanceTag: 'threat-cve', subject: 'CVE-2024-4577', risk: 91, sev: 'CRITICAL', sevSource: 'ENRICHMENT', domain: 'forms.hc-sc.gc.ca', type: 'CVE', source: 'TRACKER', detector: 'cve-matcher', status: 'IN_PROGRESS', conf: 'PROBABLE', cve: { cveId: 'CVE-2024-4577', cvss: 9.8, cwe: 'CWE-78' }, kev: true, epss: 0.94, restricted: true, observed: 'PHP 8.1.12', proof: 'PHP 8.1.12 (component inventory)', assignee: 'M. Tremblay' },
  { id: 'F-10463', category: 'GC_COMPLIANCE', guidanceTag: 'sys1', risk: 78, sev: 'HIGH', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'EXPOSED_MANAGEMENT_INTERFACE', source: 'TRACKER', detector: 'mgmt-interface', status: 'OPEN', conf: 'PROBABLE', port: 8443, observed: 'service banner: management console on 8443', proof: 'Passive service data lists a management console on 8443' },
  { id: 'F-10451', category: 'GC_COMPLIANCE', guidanceTag: 'ssl24', risk: 66, sev: 'HIGH', sevSource: 'TAG_DEFAULT', domain: 'api.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: 'TLSv1.0, TLSv1.1 accepted', proof: 'Server accepted TLSv1.1 handshake', backfilled: true },
  { id: 'F-10447', category: 'GC_COMPLIANCE', guidanceTag: 'https9', risk: 52, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'grants.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no Strict-Transport-Security header)', proof: 'No Strict-Transport-Security header', backfilled: true },
  { id: 'F-10444', category: 'GC_COMPLIANCE', guidanceTag: 'web1', risk: 41, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'news.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no Content-Security-Policy header)', proof: 'Final HTTPS response has no Content-Security-Policy header' },
  { id: 'F-10439', category: 'GC_COMPLIANCE', guidanceTag: 'spf2', risk: 49, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'forms.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'IN_PROGRESS', conf: 'CONFIRMED', observed: '(no v=spf1 TXT record)', proof: 'No v=spf1 TXT record', assignee: 'J. Roy' },
  { id: 'F-10431', category: 'GC_COMPLIANCE', guidanceTag: 'dkim16', risk: 44, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'ACCEPTED', conf: 'PROBABLE', observed: 'no selector found', proof: 'No DKIM selectors given to Tracker', acceptance: { tbs: 'PENDING' } },
  { id: 'F-10420', category: 'GC_COMPLIANCE', guidanceTag: 'dns3', risk: 71, sev: 'HIGH', sevSource: 'DETECTOR', domain: 'hc-sc-portal.ca', type: 'LOOKALIKE', source: 'TRACKER', detector: 'lookalike-scanner', status: 'OPEN', conf: 'PROBABLE', observed: 'MX mail.hc-sc-portal.ca', proof: 'MX mail.hc-sc-portal.ca registered 6 days ago' },
  { id: 'F-10414', category: 'GC_COMPLIANCE', guidanceTag: 'dns7', risk: 69, sev: 'HIGH', sevSource: 'TAG_DEFAULT', domain: 'old-clinics.hc-sc.gc.ca', type: 'DANGLING_RECORD', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'SUSPECTED', observed: 'A 20.48.0.17 (Azure range, no web answer)', proof: 'A record in a published Azure range does not answer the web scan', firstSeenDays: 5, purgeOverdueDays: 4 },
  { id: 'F-10409', category: 'GC_COMPLIANCE', guidanceTag: 'ra2', risk: 88, sev: 'CRITICAL', sevSource: 'ENRICHMENT', domain: 'vpn.hc-sc.gc.ca', type: 'REMOTE_ACCESS_PORTAL', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'PROBABLE', kev: true, restricted: true, observed: 'Sample VPN gateway 7.2 (login page)', proof: '[redacted: restricted type]' },
  { id: 'F-10405', category: 'GC_COMPLIANCE', guidanceTag: 'prn1', risk: 60, sev: 'HIGH', sevSource: 'TAG_DEFAULT', domain: 'print.hc-sc.gc.ca', type: 'EXPOSED_PRINTER', source: 'TRACKER', detector: 'service-classifier', status: 'OPEN', conf: 'PROBABLE', port: 631, observed: 'IPP on 198.51.100.40:631', proof: 'Passive service data lists IPP on 631' },
  { id: 'F-10402', category: 'THREAT_EXPOSURE', guidanceTag: 'threat-advisory', subject: 'AL26-026', risk: 58, sev: 'MEDIUM', sevSource: 'ENRICHMENT', domain: 'news.hc-sc.gc.ca', type: 'ADVISORY', source: 'TRACKER', detector: 'advisory-match', status: 'OPEN', conf: 'PROBABLE', epss: 0.31, observed: 'PHP 8.2.7', proof: 'public advisory AL26-026 affected: PHP < 8.2.20' },
  { id: 'F-10400', category: 'THREAT_EXPOSURE', guidanceTag: 'threat-leaked-credential', subject: 'sha256:9f2c...e41a', risk: 62, sev: 'HIGH', sevSource: 'TAG_DEFAULT', domain: 'www.hc-sc.gc.ca', type: 'LEAKED_CREDENTIAL', source: 'TRACKER', detector: 'credential-feed', status: 'OPEN', conf: 'PROBABLE', restricted: true, observed: '[redacted]', proof: '[redacted: identifier, source, date and hash only]' },
  { id: 'F-10398', category: 'GC_COMPLIANCE', guidanceTag: 'sys2', risk: 40, sev: 'LOW', sevSource: 'TAG_DEFAULT', domain: 'grants.hc-sc.gc.ca', type: 'END_OF_LIFE', source: 'TRACKER', detector: 'eol', status: 'RESOLVED', resolution: 'RESCAN', conf: 'CONFIRMED', observed: 'Server: Apache/2.4.54', proof: 'Server: Apache/2.4.54' },
  { id: 'F-10390', category: 'GC_COMPLIANCE', guidanceTag: 'web5', risk: 30, sev: 'LOW', sevSource: 'TAG_DEFAULT', domain: 'library.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'FALSE_POSITIVE', conf: 'CONFIRMED', observed: '404 /.well-known/security.txt', proof: 'GET /.well-known/security.txt returned 404', falsePositive: { tbs: 'PENDING' } },
  // Added for grouped next steps (1.8): the same guidance tag on several domains becomes one action.
  { id: 'F-10446', category: 'GC_COMPLIANCE', guidanceTag: 'web1', risk: 43, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'api.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no Content-Security-Policy header)', proof: 'Final HTTPS response has no Content-Security-Policy header' },
  { id: 'F-10445', category: 'GC_COMPLIANCE', guidanceTag: 'web1', risk: 39, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'library.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no Content-Security-Policy header)', proof: 'Final HTTPS response has no Content-Security-Policy header' },
  { id: 'F-10443', category: 'GC_COMPLIANCE', guidanceTag: 'web1', risk: 45, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no Content-Security-Policy header)', proof: 'Final HTTPS response has no Content-Security-Policy header' },
  { id: 'F-10449', category: 'GC_COMPLIANCE', guidanceTag: 'https9', risk: 35, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'intranet.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no Strict-Transport-Security header)', proof: 'No Strict-Transport-Security header' },
  { id: 'F-10436', category: 'GC_COMPLIANCE', guidanceTag: 'dmarc2', risk: 48, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'grants.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no _dmarc TXT record)', proof: 'No v=DMARC1 TXT record at _dmarc.grants.hc-sc.gc.ca' },
  { id: 'F-10435', category: 'GC_COMPLIANCE', guidanceTag: 'dmarc2', risk: 46, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'old-clinics.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no _dmarc TXT record)', proof: 'No v=DMARC1 TXT record at _dmarc.old-clinics.hc-sc.gc.ca' },
  { id: 'F-10434', category: 'GC_COMPLIANCE', guidanceTag: 'dmarc2', risk: 40, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'print.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', observed: '(no _dmarc TXT record)', proof: 'No v=DMARC1 TXT record at _dmarc.print.hc-sc.gc.ca' },
  // A partner finding (2.11): a per-asset record from an aggregated pipeline, once agreed. Invented sample.
  // Mail transport encryption (2.26): raised per mail domain from the MAIL data below. Tags are RECOMMENDED (B7).
  { id: 'F-10527', category: 'GC_COMPLIANCE', guidanceTag: 'email3', risk: 50, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'forms.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'mail-tls', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: 'smtp-legacy.hc-sc.gc.ca: EHLO lists no STARTTLS', proof: 'EHLO response from smtp-legacy.hc-sc.gc.ca does not offer STARTTLS', firstSeenDays: 1 },
  { id: 'F-10526', category: 'GC_COMPLIANCE', guidanceTag: 'email4', risk: 47, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'mail-tls', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: 'mx1.hc-sc.gc.ca: TLSv1.0, TLSv1.1 accepted; TLS_RSA_WITH_RC4_128_SHA', proof: 'mx1.hc-sc.gc.ca accepted a TLSv1.0 handshake after STARTTLS', firstSeenDays: 1 },
  { id: 'F-10525', category: 'GC_COMPLIANCE', guidanceTag: 'email5', risk: 45, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'mail-tls', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: 'mx1.hc-sc.gc.ca: certificate expired 2026-11-30', proof: 'Leaf certificate on mx1.hc-sc.gc.ca expired on 2026-11-30', firstSeenDays: 1 },
  { id: 'F-10524', category: 'GC_COMPLIANCE', guidanceTag: 'email6', risk: 32, sev: 'LOW', sevSource: 'TAG_DEFAULT', domain: 'api.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: '(no _mta-sts TXT record, no TLSA records)', proof: 'No _mta-sts.api.hc-sc.gc.ca TXT record and no _25._tcp TLSA records for its MX hosts', firstSeenDays: 1 },
  { id: 'F-10523', category: 'GC_COMPLIANCE', guidanceTag: 'email6', risk: 34, sev: 'LOW', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: '(no _mta-sts TXT record, no TLSA records)', proof: 'No _mta-sts.booking.hc-sc.gc.ca TXT record and no _25._tcp TLSA records for its MX hosts', firstSeenDays: 1 },
  { id: 'F-10522', category: 'GC_COMPLIANCE', guidanceTag: 'email6', risk: 36, sev: 'LOW', sevSource: 'TAG_DEFAULT', domain: 'forms.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: '(no _mta-sts TXT record, no TLSA records)', proof: 'No _mta-sts.forms.hc-sc.gc.ca TXT record and no _25._tcp TLSA records for its MX hosts', firstSeenDays: 1 },
  { id: 'F-10521', category: 'GC_COMPLIANCE', guidanceTag: 'email7', risk: 30, sev: 'LOW', sevSource: 'TAG_DEFAULT', domain: 'news.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: 'mode: testing', proof: 'MTA-STS policy at https://mta-sts.news.hc-sc.gc.ca/.well-known/mta-sts.txt is in testing mode', firstSeenDays: 1 },
  { id: 'F-10520', category: 'GC_COMPLIANCE', guidanceTag: 'email8', risk: 42, sev: 'MEDIUM', sevSource: 'TAG_DEFAULT', domain: 'library.hc-sc.gc.ca', type: 'COMPLIANCE', source: 'TRACKER', detector: 'dns-processor', status: 'OPEN', conf: 'CONFIRMED', port: 25, observed: 'TLSA 3 1 1 4f2a...91c0 does not match', proof: 'The TLSA record for the MX host does not match the certificate it presents', firstSeenDays: 1 },
  { id: 'F-10388', category: 'THREAT_EXPOSURE', guidanceTag: 'threat-partner', risk: 63, sev: 'HIGH', sevSource: 'DETECTOR', domain: 'api.hc-sc.gc.ca', type: 'PARTNER_FINDING', source: 'CCCS', detector: 'cccs-pipeline', status: 'OPEN', conf: 'PROBABLE', observed: 'partner record: weak remote service, severity high', proof: 'Aggregated partner record: hostname, finding type, severity, first and last seen (no exploit detail)' },
];

// Finding F-10501 (work item 2.25) mirrors the console mockup. Evidence is typed in `untrustedCertificate`.
const UNTRUSTED_CERTIFICATE_FINDING = {
  id: 'F-10501', category: 'THREAT_EXPOSURE', guidanceTag: 'threat-untrusted-certificate', risk: 80, sev: 'HIGH', sevSource: 'TAG_DEFAULT', domain: 'booking.hc-sc.gc.ca', type: 'UNTRUSTED_CERTIFICATE', source: 'TRACKER', detector: 'web-processor', status: 'OPEN', conf: 'CONFIRMED', observed: 'issuer O=Example Untrusted Authority Ltd',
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

// Users (invented). orgs lists the organizations each user is affiliated with; teams never span organizations (1.11).
// user-1001 is the signed-in mock user (findMe) for every role that has organizations.
const USERS = [
  { id: 'user-1001', name: 'Mock Tester', email: 'mock.tester@hc-sc.gc.ca', orgs: ['org-hc', 'org-phac'] },
  { id: 'user-a-singh', name: 'A. Singh', email: 'a.singh@hc-sc.gc.ca', orgs: ['org-hc'] },
  { id: 'user-m-tremblay', name: 'M. Tremblay', email: 'm.tremblay@hc-sc.gc.ca', orgs: ['org-hc'] },
  { id: 'user-j-roy', name: 'J. Roy', email: 'j.roy@hc-sc.gc.ca', orgs: ['org-hc'] },
  { id: 'user-k-nguyen', name: 'K. Nguyen', email: 'k.nguyen@hc-sc.gc.ca', orgs: ['org-hc'] },
  { id: 'user-p-leblanc', name: 'P. Leblanc', email: 'p.leblanc@hc-sc.gc.ca', orgs: ['org-hc'] },
  { id: 'user-r-martin', name: 'R. Martin', email: 'r.martin@phac-aspc.gc.ca', orgs: ['org-phac'] },
];

// Teams (1.11). Health Canada splits work by team; the smaller organizations (for example CIHR and OAG) have none.
// K. Nguyen is in two teams. Membership lives on affiliations (teamIds[]); members lists user IDs.
const TEAMS = [
  { id: 'team-hc-web', org: 'org-hc', name: 'Web platform', description: 'Public websites and web applications', contactEmail: null, members: ['user-1001', 'user-a-singh', 'user-m-tremblay'], createdBy: 'P. Leblanc', createdDays: 40 },
  { id: 'team-hc-email', org: 'org-hc', name: 'Email and DNS', description: 'Mail domains, DNS zones and records', contactEmail: 'dns-email@hc-sc.gc.ca', members: ['user-j-roy', 'user-k-nguyen'], createdBy: 'P. Leblanc', createdDays: 40 },
  { id: 'team-hc-network', org: 'org-hc', name: 'Network', description: 'Perimeter, remote access, printers and internal hosts', contactEmail: null, members: ['user-p-leblanc', 'user-k-nguyen'], createdBy: 'P. Leblanc', createdDays: 38 },
];

// Owning team on each claim (Claim.owner.team, 1.11). New findings default to it. Domains not listed have no owning team.
const DOMAIN_TEAMS = {
  'www.hc-sc.gc.ca': 'team-hc-web', 'booking.hc-sc.gc.ca': 'team-hc-web', 'forms.hc-sc.gc.ca': 'team-hc-web', 'api.hc-sc.gc.ca': 'team-hc-web',
  'grants.hc-sc.gc.ca': 'team-hc-web', 'library.hc-sc.gc.ca': 'team-hc-web', 'news.hc-sc.gc.ca': 'team-hc-web',
  'old-clinics.hc-sc.gc.ca': 'team-hc-email',
  'intranet.hc-sc.gc.ca': 'team-hc-network', 'vpn.hc-sc.gc.ca': 'team-hc-network', 'print.hc-sc.gc.ca': 'team-hc-network',
};
for (const d of DOMAINS) d.team = DOMAIN_TEAMS[d.domain] || null;

// Operator assignments that differ from the default (the domain's owning team, source SYSTEM).
// team: null means no team; assignee is a person (by name), alone or within the team.
const ASSIGNMENTS = {
  'F-10439': { team: 'team-hc-email', assignee: 'J. Roy' },
  'F-10463': { team: 'team-hc-network' },
  'F-10431': { team: 'team-hc-email' },
  'F-10436': { team: 'team-hc-email' },
  'F-10434': { team: 'team-hc-email' },
  'F-10420': { team: null, assignee: 'Mock Tester' },
  'F-10400': { team: null },
};
for (const f of FINDINGS) {
  const a = ASSIGNMENTS[f.id];
  const d = DOMAINS.find((x) => x.domain === f.domain);
  f.team = a && 'team' in a ? a.team : (d ? d.team : null);
  if (a && a.assignee) f.assignee = a.assignee;
  f.assignSource = !f.team && !f.assignee ? null : a || f.assignee ? 'OPERATOR' : 'SYSTEM';
}

// Plain labels for the scorecard and summary controls (B3): [plain name EN, plain name FR, standard name].
const CONTROL_LABELS = {
  HTTPS: ['Secure connections', 'Connexions sécurisées', 'HTTPS'],
  HSTS: ['Secure connections only', 'Connexions sécurisées seulement', 'HSTS'],
  TLS: ['Up-to-date encryption', 'Chiffrement à jour', 'TLS'],
  Certificates: ['Valid certificates', 'Certificats valides', 'TLS certificates'],
  SPF: ['Approved mail senders', 'Expéditeurs de courriel autorisés', 'SPF'],
  DKIM: ['Email signing', 'Signature des courriels', 'DKIM'],
  DMARC: ['Email spoofing protection', 'Protection contre l\'usurpation de courriel', 'DMARC'],
  'Mail transport': ['Email encryption in transit', 'Chiffrement des courriels en transit', 'STARTTLS, MTA-STS, DANE'],
};

// Guidance catalogue (B1, B7): reference data. Findings reference entries by ID and never copy their text.
// Names and guidance are short invented samples in EN and FR.
const GUIDANCE = [
  { tagId: 'dns3', kind: 'GUIDANCE_TAG', requirement: 'DSD-G DNS 1.3', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'HIGH', control: 'dns-hygiene', findingType: null,
    en: ['Lookalike registered by a third party with live MX or web', 'A third party holds a name close to a department domain and runs mail or web on it.', ['Refer the domain to CCCS from the finding.']],
    fr: ['Domaine semblable enregistré par un tiers, avec MX ou Web actif', 'Un tiers détient un nom proche d\'un domaine du ministère et y exploite du courriel ou un site Web.', ['Signaler le domaine au CCC à partir de la constatation.']] },
  { tagId: 'dns5', kind: 'GUIDANCE_TAG', requirement: 'DSD-G DNS 2.2', level: 'REQUIRED', countsFrom: '2027-02-01', defaultSeverity: 'CRITICAL', control: 'dns-hygiene', findingType: null,
    en: ['Dangling CNAME: subdomain takeover risk', 'The CNAME points to a resource that no longer exists. Purge it within 24 hours (DSD-G DNS 2.3).', ['Remove the CNAME, or reclaim the target resource.']],
    fr: ['CNAME orphelin : risque de prise de contrôle du sous-domaine', 'Le CNAME pointe vers une ressource qui n\'existe plus. Le purger dans les 24 heures (DSD-G DNS 2.3).', ['Supprimer le CNAME ou récupérer la ressource cible.']] },
  { tagId: 'dns7', kind: 'GUIDANCE_TAG', requirement: 'DSD-G DNS 2.2', level: 'REQUIRED', countsFrom: '2027-04-01', defaultSeverity: 'HIGH', control: 'dns-hygiene', findingType: null,
    en: ['A/AAAA record points to a released cloud IP', 'The address is in a cloud provider range and no longer answers for this name.', ['Remove the record within 24 hours of decommissioning.']],
    fr: ['Enregistrement A/AAAA vers une adresse infonuagique libérée', 'L\'adresse appartient à un fournisseur infonuagique et ne répond plus pour ce nom.', ['Supprimer l\'enregistrement dans les 24 heures suivant la mise hors service.']] },
  { tagId: 'web1', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Web 2.4', level: 'REQUIRED', countsFrom: '2027-02-01', defaultSeverity: 'MEDIUM', control: 'security-headers', roadmap: ['WEB', 'HARDEN'], findingType: null,
    en: ['Content-Security-Policy header missing', 'Web applications implement a Content-Security-Policy response header.', ['Add a Content-Security-Policy with a default-src directive.']],
    fr: ['En-tête Content-Security-Policy absent', 'Les applications Web mettent en œuvre l\'en-tête de réponse Content-Security-Policy.', ['Ajouter une politique Content-Security-Policy avec une directive default-src.']] },
  { tagId: 'web5', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Web 4.5', level: 'REQUIRED', countsFrom: '2027-02-01', defaultSeverity: 'LOW', control: 'security-txt', findingType: null,
    en: ['security.txt missing', 'Publish a security.txt (RFC 9116) at /.well-known/security.txt.', ['Publish the file with a Contact and an Expires field.']],
    fr: ['Fichier security.txt absent', 'Publier un fichier security.txt (RFC 9116) à /.well-known/security.txt.', ['Publier le fichier avec les champs Contact et Expires.']] },
  { tagId: 'sys1', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Sys 4.1.2', level: 'REQUIRED', countsFrom: '2027-05-01', defaultSeverity: 'HIGH', control: 'system-management', findingType: null,
    en: ['Management interface exposed to the Internet', 'Remove the management interface from direct exposure to the Internet.', ['Restrict the interface to GC networks or a bastion.']],
    fr: ['Interface de gestion exposée à Internet', 'Retirer l\'interface de gestion de toute exposition directe à Internet.', ['Limiter l\'interface aux réseaux du GC ou à un bastion.']] },
  { tagId: 'sys2', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Sys 1.2', level: 'REQUIRED', countsFrom: '2027-06-01', defaultSeverity: 'MEDIUM', control: 'system-management', findingType: null,
    en: ['End-of-life software visible', 'The software version is no longer supported by its vendor.', ['Upgrade to a supported version.']],
    fr: ['Logiciel en fin de vie visible', 'La version du logiciel n\'est plus prise en charge par le fournisseur.', ['Passer à une version prise en charge.']] },
  { tagId: 'ra2', kind: 'GUIDANCE_TAG', requirement: 'DSD-G RA 2.1, 3.3', level: 'REQUIRED', countsFrom: '2027-06-01', defaultSeverity: 'CRITICAL', control: 'remote-access', findingType: null,
    en: ['Remote-access product with a KEV-listed flaw or out of support', 'Patch remote-access devices per the Patch Management Guidance.', ['Apply the vendor fix and confirm the version.']],
    fr: ['Produit d\'accès à distance avec une faille KEV ou non pris en charge', 'Corriger les appareils d\'accès à distance selon les directives de gestion des correctifs.', ['Appliquer le correctif du fournisseur et confirmer la version.']] },
  { tagId: 'prn1', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Print 4.1.8', level: 'REQUIRED', countsFrom: '2027-05-01', defaultSeverity: 'HIGH', control: 'printing', findingType: null,
    en: ['Printer or multi-function device reachable from the Internet', 'Disable external network access to the multi-function device.', ['Block printing ports at the perimeter.']],
    fr: ['Imprimante ou appareil multifonction joignable depuis Internet', 'Désactiver l\'accès réseau externe à l\'appareil multifonction.', ['Bloquer les ports d\'impression au périmètre.']] },
  { tagId: 'ssl24', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Web 1.5', level: 'REQUIRED', countsFrom: '2025-01-01', defaultSeverity: 'HIGH', control: 'protocols', roadmap: ['WEB', 'HARDEN'], findingType: null,
    en: ['Weak TLS protocol enabled', 'Only TLS 1.2 or later may be enabled.', ['Disable TLS 1.0 and TLS 1.1.']],
    fr: ['Protocole TLS faible activé', 'Seul TLS 1.2 ou une version ultérieure peut être activé.', ['Désactiver TLS 1.0 et TLS 1.1.']] },
  { tagId: 'https9', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Web 1.2', level: 'REQUIRED', countsFrom: '2025-01-01', defaultSeverity: 'MEDIUM', control: 'hsts', roadmap: ['WEB', 'ENFORCE'], findingType: null,
    en: ['HSTS missing', 'Set a Strict-Transport-Security header.', ['Add HSTS with a max-age of at least one year.']],
    fr: ['HSTS absent', 'Définir un en-tête Strict-Transport-Security.', ['Ajouter HSTS avec un max-age d\'au moins un an.']] },
  { tagId: 'spf2', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Email 1.3.3 (CCCS A.3.3)', level: 'REQUIRED', countsFrom: '2025-01-01', defaultSeverity: 'MEDIUM', control: 'spf', roadmap: ['EMAIL', 'ENFORCE'], findingType: null,
    en: ['SPF missing', 'Publish an SPF record.', ['Publish v=spf1 with -all.']],
    fr: ['SPF absent', 'Publier un enregistrement SPF.', ['Publier v=spf1 avec -all.']] },
  { tagId: 'dkim16', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Email 1.3.5 (CCCS B.2.1)', level: 'REQUIRED', countsFrom: '2025-01-01', defaultSeverity: 'MEDIUM', control: 'dkim', roadmap: ['EMAIL', 'ENFORCE'], findingType: null,
    en: ['DKIM selectors not given to Tracker', 'Tracker needs the DKIM selectors in use to check them.', ['Add the selectors in Org settings.']],
    fr: ['Sélecteurs DKIM non fournis à Suivi', 'Suivi a besoin des sélecteurs DKIM utilisés pour les vérifier.', ['Ajouter les sélecteurs dans les paramètres de l\'organisation.']] },
  { tagId: 'threat-cve', kind: 'THREAT_ENTRY', defaultSeverity: 'HIGH', findingType: 'CVE',
    en: ['Known vulnerability', 'A known vulnerability matches the product and version this asset visibly runs.', ['Apply the vendor fix.', 'Record validation when fixed.']],
    fr: ['Vulnérabilité connue', 'Une vulnérabilité connue correspond au produit et à la version visibles sur cet actif.', ['Appliquer le correctif du fournisseur.', 'Consigner la validation une fois corrigé.']] },
  { tagId: 'threat-advisory', kind: 'THREAT_ENTRY', defaultSeverity: 'MEDIUM', findingType: 'ADVISORY',
    en: ['CCCS advisory match', 'A CCCS advisory names the product and version this asset runs.', ['Follow the advisory and its patch list.']],
    fr: ['Correspondance avec un avis du CCC', 'Un avis du CCC vise le produit et la version de cet actif.', ['Suivre l\'avis et sa liste de correctifs.']] },
  { tagId: 'threat-leaked-credential', kind: 'THREAT_ENTRY', defaultSeverity: 'HIGH', findingType: 'LEAKED_CREDENTIAL',
    en: ['Leaked credential', 'A GC account appears in breach data.', ['Reset the credential and review sign-ins.']],
    fr: ['Identifiant divulgué', 'Un compte du GC figure dans des données de violation.', ['Réinitialiser l\'identifiant et examiner les connexions.']] },
  { tagId: 'threat-untrusted-certificate', kind: 'THREAT_ENTRY', defaultSeverity: 'HIGH', findingType: 'UNTRUSTED_CERTIFICATE',
    en: ['Certificate from an untrusted CA', 'The served chain includes a certificate from a CA on the untrusted list.', ['Replace the certificate with one from a CA that follows the GC recommendations for TLS server certificates (DSD-G Web 1.3).']],
    fr: ['Certificat d\'une AC non fiable', 'La chaîne servie comprend un certificat d\'une AC de la liste des AC non fiables.', ['Remplacer le certificat par un certificat d\'une AC conforme aux recommandations du GC (DSD-G Web 1.3).']] },
  { tagId: 'dmarc2', kind: 'GUIDANCE_TAG', requirement: 'DSD-G Email 1.3.6 (CCCS B.3.1)', level: 'REQUIRED', countsFrom: '2025-01-01', defaultSeverity: 'MEDIUM', control: 'dmarc', roadmap: ['EMAIL', 'DEPLOY'], findingType: null,
    en: ['DMARC missing', 'Publish a DMARC policy with an RUA address so receivers can reject mail that spoofs the domain.', ['Publish v=DMARC1 with p=none and an RUA address, then move to p=reject.']],
    fr: ['DMARC absent', 'Publier une politique DMARC avec une adresse RUA pour que les destinataires puissent rejeter les courriels qui usurpent le domaine.', ['Publier v=DMARC1 avec p=none et une adresse RUA, puis passer à p=reject.']] },
  // Mail transport encryption (2.26). Basis CCCS ITSP.40.062 and ITSP.40.065, so RECOMMENDED (B7). email9 (TLS-RPT) is neutral; its ID is Proposed.
  { tagId: 'email3', kind: 'GUIDANCE_TAG', requirement: 'CCCS ITSP.40.062', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'MEDIUM', control: 'mail-transport', findingType: null,
    en: ['Mail server doesn\'t offer encryption (no STARTTLS)', 'A mail server for this domain accepts mail without offering STARTTLS, so email can travel unencrypted.', ['Turn on STARTTLS with TLS 1.2 or later on every MX host.']],
    fr: ['Le serveur de courriel n\'offre pas de chiffrement (pas de STARTTLS)', 'Un serveur de courriel de ce domaine accepte les courriels sans offrir STARTTLS; les courriels peuvent donc circuler sans chiffrement.', ['Activer STARTTLS avec TLS 1.2 ou une version ultérieure sur chaque hôte MX.']] },
  { tagId: 'email4', kind: 'GUIDANCE_TAG', requirement: 'CCCS ITSP.40.062', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'MEDIUM', control: 'mail-transport', findingType: null,
    en: ['Mail server offers TLS below 1.2, or ciphers outside ITSP.40.062', 'A mail server accepts old TLS versions or cipher suites that ITSP.40.062 does not approve.', ['Disable TLS 1.0 and 1.1 and remove ciphers outside ITSP.40.062.']],
    fr: ['Le serveur de courriel offre TLS inférieur à 1.2 ou des chiffrements hors ITSP.40.062', 'Un serveur de courriel accepte d\'anciennes versions de TLS ou des suites de chiffrement que l\'ITSP.40.062 n\'approuve pas.', ['Désactiver TLS 1.0 et 1.1 et retirer les chiffrements hors ITSP.40.062.']] },
  { tagId: 'email5', kind: 'GUIDANCE_TAG', requirement: 'CCCS ITSP.40.062', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'MEDIUM', control: 'mail-transport', findingType: null,
    en: ['Mail server certificate is expired, untrusted or doesn\'t match the host', 'Sending servers that check certificates will refuse or downgrade the connection.', ['Install a valid certificate that names the MX host.']],
    fr: ['Le certificat du serveur de courriel est expiré, non fiable ou ne correspond pas à l\'hôte', 'Les serveurs d\'envoi qui vérifient les certificats refuseront ou dégraderont la connexion.', ['Installer un certificat valide qui nomme l\'hôte MX.']] },
  { tagId: 'email6', kind: 'GUIDANCE_TAG', requirement: 'CCCS ITSP.40.062, ITSP.40.065', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'LOW', control: 'mail-transport', findingType: null,
    en: ['No MTA-STS or DANE, so sending servers can\'t insist on encryption', 'Without MTA-STS in enforce mode or DANE, an attacker on the path can strip STARTTLS.', ['Publish an MTA-STS policy in enforce mode, or DANE TLSA records on a DNSSEC-signed zone.']],
    fr: ['Pas de MTA-STS ni de DANE : les serveurs d\'envoi ne peuvent pas exiger le chiffrement', 'Sans MTA-STS en mode application ou DANE, un attaquant sur le trajet peut retirer STARTTLS.', ['Publier une politique MTA-STS en mode application, ou des enregistrements TLSA DANE sur une zone signée DNSSEC.']] },
  { tagId: 'email7', kind: 'GUIDANCE_TAG', requirement: 'CCCS ITSP.40.062', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'LOW', control: 'mail-transport', findingType: null,
    en: ['MTA-STS policy is in testing mode, unreachable, or doesn\'t list the MX hosts', 'Sending servers do not enforce the policy.', ['Move the policy to mode: enforce and list every MX host.']],
    fr: ['La politique MTA-STS est en mode test, inaccessible ou ne liste pas les hôtes MX', 'Les serveurs d\'envoi n\'appliquent pas la politique.', ['Passer la politique en mode: enforce et lister chaque hôte MX.']] },
  { tagId: 'email8', kind: 'GUIDANCE_TAG', requirement: 'CCCS ITSP.40.062, ITSP.40.065', level: 'RECOMMENDED', countsFrom: '2027-03-01', defaultSeverity: 'MEDIUM', control: 'mail-transport', findingType: null,
    en: ['DANE record doesn\'t match the mail server\'s certificate', 'Sending servers that use DANE will refuse to deliver mail.', ['Update the TLSA records after each certificate change.']],
    fr: ['L\'enregistrement DANE ne correspond pas au certificat du serveur de courriel', 'Les serveurs d\'envoi qui utilisent DANE refuseront de livrer les courriels.', ['Mettre à jour les enregistrements TLSA après chaque changement de certificat.']] },
  { tagId: 'email9', kind: 'GUIDANCE_TAG', requirement: null, level: 'INFORMATIONAL', polarity: 'NEUTRAL', countsFrom: null, defaultSeverity: 'INFO', control: 'mail-transport', findingType: null,
    en: ['TLS-RPT record published', 'The domain asks sending servers to report TLS failures. Information only.', []],
    fr: ['Enregistrement TLS-RPT publié', 'Le domaine demande aux serveurs d\'envoi de signaler les échecs TLS. Information seulement.', []] },
  { tagId: 'threat-partner', kind: 'THREAT_ENTRY', defaultSeverity: 'HIGH', findingType: 'PARTNER_FINDING',
    en: ['Partner finding', 'A partner reported an issue on this asset through an aggregated pipeline (2.11).', ['Follow the partner\'s guidance, then record validation.']],
    fr: ['Constatation d\'un partenaire', 'Un partenaire a signalé un problème sur cet actif par un pipeline agrégé (2.11).', ['Suivre les directives du partenaire, puis consigner la validation.']] },
];

// Plain labels (B3), by entry ID: [plain name, standard name, action, title for 1, title for n]. {n} is the count, {subject} the CVE or advisory ID.
// countBy 'findings' counts findings instead of domains in next-step titles.
const PLAIN = {
  dns3: { en: ['Lookalike domain run by someone else', null, 'Report lookalike domains to CCCS', 'Report {n} lookalike domain to CCCS', 'Report {n} lookalike domains to CCCS'],
    fr: ['Domaine semblable exploité par un tiers', null, 'Signaler les domaines semblables au CCC', 'Signaler {n} domaine semblable au CCC', 'Signaler {n} domaines semblables au CCC'] },
  dns5: { en: ['Subdomain takeover risk', 'Dangling CNAME', 'Remove dangling DNS records', 'Remove {n} dangling DNS record', 'Remove {n} dangling DNS records'],
    fr: ['Risque de prise de contrôle de sous-domaine', 'CNAME orphelin', 'Supprimer les enregistrements DNS orphelins', 'Supprimer {n} enregistrement DNS orphelin', 'Supprimer {n} enregistrements DNS orphelins'] },
  dns7: { en: ['DNS record pointing to a released address', 'A/AAAA', 'Remove records for released cloud addresses', 'Remove {n} record for a released cloud address', 'Remove {n} records for released cloud addresses'],
    fr: ['Enregistrement DNS vers une adresse libérée', 'A/AAAA', 'Supprimer les enregistrements vers des adresses infonuagiques libérées', 'Supprimer {n} enregistrement vers une adresse infonuagique libérée', 'Supprimer {n} enregistrements vers des adresses infonuagiques libérées'] },
  web1: { en: ['Protection against injected content', 'Content-Security-Policy', 'Add a content security policy', 'Add a content security policy to {n} website', 'Add a content security policy to {n} websites'],
    fr: ['Protection contre le contenu injecté', 'Content-Security-Policy', 'Ajouter une politique de sécurité du contenu', 'Ajouter une politique de sécurité du contenu à {n} site Web', 'Ajouter une politique de sécurité du contenu à {n} sites Web'] },
  web5: { en: ['Security contact file', 'security.txt', 'Publish a security contact file', 'Publish a security contact file on {n} website', 'Publish a security contact file on {n} websites'],
    fr: ['Fichier de contact de sécurité', 'security.txt', 'Publier un fichier de contact de sécurité', 'Publier un fichier de contact de sécurité sur {n} site Web', 'Publier un fichier de contact de sécurité sur {n} sites Web'] },
  sys1: { en: ['Admin console open to the internet', null, 'Close admin consoles to the internet', 'Close {n} admin console to the internet', 'Close {n} admin consoles to the internet'],
    fr: ['Console d\'administration ouverte sur Internet', null, 'Fermer les consoles d\'administration à Internet', 'Fermer {n} console d\'administration à Internet', 'Fermer {n} consoles d\'administration à Internet'] },
  sys2: { en: ['Unsupported software', null, 'Upgrade unsupported software', 'Upgrade unsupported software on {n} website', 'Upgrade unsupported software on {n} websites'],
    fr: ['Logiciel non pris en charge', null, 'Mettre à niveau les logiciels non pris en charge', 'Mettre à niveau les logiciels non pris en charge sur {n} site Web', 'Mettre à niveau les logiciels non pris en charge sur {n} sites Web'] },
  ra2: { en: ['Remote access gateway needs an urgent patch', 'VPN', 'Patch remote access gateways', 'Patch {n} remote access gateway', 'Patch {n} remote access gateways'],
    fr: ['Passerelle d\'accès à distance à corriger d\'urgence', 'RPV', 'Corriger les passerelles d\'accès à distance', 'Corriger {n} passerelle d\'accès à distance', 'Corriger {n} passerelles d\'accès à distance'] },
  prn1: { en: ['Printer reachable from the internet', null, 'Block internet access to printers', 'Block internet access to {n} printer', 'Block internet access to {n} printers'],
    fr: ['Imprimante joignable depuis Internet', null, 'Bloquer l\'accès Internet aux imprimantes', 'Bloquer l\'accès Internet à {n} imprimante', 'Bloquer l\'accès Internet à {n} imprimantes'] },
  ssl24: { en: ['Old encryption versions turned on', 'TLS 1.0 and 1.1', 'Turn off old encryption versions', 'Turn off old encryption versions on {n} website', 'Turn off old encryption versions on {n} websites'],
    fr: ['Anciennes versions du chiffrement activées', 'TLS 1.0 et 1.1', 'Désactiver les anciennes versions du chiffrement', 'Désactiver les anciennes versions du chiffrement sur {n} site Web', 'Désactiver les anciennes versions du chiffrement sur {n} sites Web'] },
  https9: { en: ['Secure connections only', 'HSTS', 'Turn on HSTS', 'Turn on HSTS on {n} website', 'Turn on HSTS on {n} websites'],
    fr: ['Connexions sécurisées seulement', 'HSTS', 'Activer HSTS', 'Activer HSTS sur {n} site Web', 'Activer HSTS sur {n} sites Web'] },
  spf2: { en: ['Approved mail senders', 'SPF', 'Publish an SPF record', 'Publish an SPF record for {n} domain', 'Publish an SPF record for {n} domains'],
    fr: ['Expéditeurs de courriel autorisés', 'SPF', 'Publier un enregistrement SPF', 'Publier un enregistrement SPF pour {n} domaine', 'Publier un enregistrement SPF pour {n} domaines'] },
  dkim16: { en: ['Email signing', 'DKIM', 'Give Tracker your DKIM selectors', 'Give Tracker the DKIM selectors for {n} domain', 'Give Tracker the DKIM selectors for {n} domains'],
    fr: ['Signature des courriels', 'DKIM', 'Fournir les sélecteurs DKIM à Suivi', 'Fournir à Suivi les sélecteurs DKIM de {n} domaine', 'Fournir à Suivi les sélecteurs DKIM de {n} domaines'] },
  dmarc2: { en: ['Email spoofing protection', 'DMARC', 'Turn on email spoofing protection', 'Turn on email spoofing protection for {n} domain', 'Turn on email spoofing protection for {n} domains'],
    fr: ['Protection contre l\'usurpation de courriel', 'DMARC', 'Activer la protection contre l\'usurpation de courriel', 'Activer la protection contre l\'usurpation de courriel pour {n} domaine', 'Activer la protection contre l\'usurpation de courriel pour {n} domaines'] },
  email3: { en: ['Email not encrypted in transit', 'STARTTLS', 'Turn on encryption on mail servers', 'Turn on mail server encryption for {n} email domain', 'Turn on mail server encryption for {n} email domains'],
    fr: ['Courriel non chiffré en transit', 'STARTTLS', 'Activer le chiffrement sur les serveurs de courriel', 'Activer le chiffrement des serveurs de courriel pour {n} domaine de courriel', 'Activer le chiffrement des serveurs de courriel pour {n} domaines de courriel'] },
  email4: { en: ['Outdated email encryption', 'TLS 1.2', 'Update mail server encryption', 'Update mail server encryption for {n} email domain', 'Update mail server encryption for {n} email domains'],
    fr: ['Chiffrement des courriels désuet', 'TLS 1.2', 'Mettre à jour le chiffrement des serveurs de courriel', 'Mettre à jour le chiffrement des serveurs de courriel pour {n} domaine de courriel', 'Mettre à jour le chiffrement des serveurs de courriel pour {n} domaines de courriel'] },
  email5: { en: ['Mail server certificate problem', 'TLS certificate', 'Replace mail server certificates', 'Replace the mail server certificate for {n} email domain', 'Replace the mail server certificates for {n} email domains'],
    fr: ['Problème de certificat du serveur de courriel', 'Certificat TLS', 'Remplacer les certificats des serveurs de courriel', 'Remplacer le certificat du serveur de courriel pour {n} domaine de courriel', 'Remplacer les certificats des serveurs de courriel pour {n} domaines de courriel'] },
  email6: { en: ['Senders can\'t insist on encryption', 'MTA-STS or DANE', 'Publish an MTA-STS policy', 'Publish an MTA-STS policy for {n} email domain', 'Publish an MTA-STS policy for {n} email domains'],
    fr: ['Les expéditeurs ne peuvent pas exiger le chiffrement', 'MTA-STS ou DANE', 'Publier une politique MTA-STS', 'Publier une politique MTA-STS pour {n} domaine de courriel', 'Publier une politique MTA-STS pour {n} domaines de courriel'] },
  email7: { en: ['Email encryption policy not enforced', 'MTA-STS', 'Fix the MTA-STS policy', 'Fix the MTA-STS policy for {n} email domain', 'Fix the MTA-STS policies for {n} email domains'],
    fr: ['Politique de chiffrement des courriels non appliquée', 'MTA-STS', 'Corriger la politique MTA-STS', 'Corriger la politique MTA-STS de {n} domaine de courriel', 'Corriger les politiques MTA-STS de {n} domaines de courriel'] },
  email8: { en: ['Mail server certificate record out of date', 'DANE', 'Update DANE records', 'Update the DANE record for {n} email domain', 'Update the DANE records for {n} email domains'],
    fr: ['Enregistrement de certificat du serveur de courriel périmé', 'DANE', 'Mettre à jour les enregistrements DANE', 'Mettre à jour l\'enregistrement DANE de {n} domaine de courriel', 'Mettre à jour les enregistrements DANE de {n} domaines de courriel'] },
  email9: { en: ['Email encryption reports turned on', 'TLS-RPT', null, null, null],
    fr: ['Rapports de chiffrement des courriels activés', 'TLS-RPT', null, null, null] },
  'threat-cve': { en: ['Known security flaw', 'CVE', 'Patch a known flaw', 'Patch {subject} on {n} website', 'Patch {subject} on {n} websites'],
    fr: ['Faille de sécurité connue', 'CVE', 'Corriger une faille connue', 'Corriger {subject} sur {n} site Web', 'Corriger {subject} sur {n} sites Web'] },
  'threat-advisory': { en: ['Cyber Centre alert that affects you', 'CCCS advisory', 'Follow the Cyber Centre alert', 'Follow alert {subject} on {n} website', 'Follow alert {subject} on {n} websites'],
    fr: ['Alerte du Centre pour la cybersécurité qui vous touche', 'Avis du CCC', 'Suivre l\'alerte du Centre pour la cybersécurité', 'Suivre l\'alerte {subject} sur {n} site Web', 'Suivre l\'alerte {subject} sur {n} sites Web'] },
  'threat-leaked-credential': { countBy: 'findings', en: ['Leaked password or account', null, 'Reset leaked accounts', 'Reset {n} leaked account', 'Reset {n} leaked accounts'],
    fr: ['Mot de passe ou compte divulgué', null, 'Réinitialiser les comptes divulgués', 'Réinitialiser {n} compte divulgué', 'Réinitialiser {n} comptes divulgués'] },
  'threat-untrusted-certificate': { en: ['Certificate from an untrusted issuer', 'CA', 'Replace untrusted certificates', 'Replace the untrusted certificate on {n} website', 'Replace the untrusted certificates on {n} websites'],
    fr: ['Certificat d\'un émetteur non fiable', 'AC', 'Remplacer les certificats non fiables', 'Remplacer le certificat non fiable sur {n} site Web', 'Remplacer les certificats non fiables sur {n} sites Web'] },
  'threat-partner': { countBy: 'findings', en: ['Issue reported by a partner', null, 'Fix issues reported by partners', 'Fix {n} issue reported by a partner', 'Fix {n} issues reported by partners'],
    fr: ['Problème signalé par un partenaire', null, 'Corriger les problèmes signalés par les partenaires', 'Corriger {n} problème signalé par un partenaire', 'Corriger {n} problèmes signalés par les partenaires'] },
};
for (const g of GUIDANCE) g.plain = PLAIN[g.tagId];

// TBS review queue (1.3, 4.3). tbs states mirror the finding and domain flags above.
const TBS_REVIEWS = [
  { id: 'TBSR-0001', itemType: 'FALSE_POSITIVE', state: 'PENDING', org: 'org-hc', domain: 'library.hc-sc.gc.ca', finding: 'F-10390', submittedBy: 'J. Roy', submittedDays: 2, reason: 'security.txt is served from the parent domain by redirect.', change: 'web5 finding marked false positive' },
  { id: 'TBSR-0002', itemType: 'ACCEPTANCE', state: 'PENDING', org: 'org-hc', domain: 'booking.hc-sc.gc.ca', finding: 'F-10431', submittedBy: 'A. Singh', submittedDays: 1, reason: 'Domain sends no mail; DKIM not applicable until migration.', change: 'dkim16 accepted for 6 months' },
  { id: 'TBSR-0003', itemType: 'REACHABILITY_OVERRIDE', state: 'PENDING', org: 'org-hc', domain: 'grants.hc-sc.gc.ca', finding: null, submittedBy: 'J. Roy', submittedDays: 4, reason: 'Firewalled to GC networks.', change: 'reachability PUBLIC to INTERNAL' },
  { id: 'TBSR-0004', itemType: 'COMPENSATING_CONTROL', state: 'APPROVED', org: 'org-hc', domain: 'booking.hc-sc.gc.ca', finding: null, submittedBy: 'A. Singh', submittedDays: 20, reason: 'WAF in front of the booking application.', change: 'compensating control: WAF', reviewedBy: 'J. Lavoie', reviewedDays: 15 },
];

// Domainless IP candidates in GC-attributed ranges (2.3), reviewed like candidate domains.
const IP_CANDIDATES = [
  { ip: '198.51.100.40', asn: 64500, reason: 'In a range registered to the organization (sample ASN 64500)', confidence: 0.83 },
  { ip: '198.51.100.77', asn: 64500, reason: 'In a range registered to the organization (sample ASN 64500)', confidence: 0.71 },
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
  // Added for the component rollup (1.9).
  { domain: 'booking.hc-sc.gc.ca', vendor: 'Microsoft', product: 'Microsoft IIS', version: '10.0' },
  { domain: 'news.hc-sc.gc.ca', vendor: 'WordPress Foundation', product: 'WordPress', version: '6.4.3' },
  { domain: 'grants.hc-sc.gc.ca', vendor: 'Oracle', product: 'Java', version: '17.0.9' },
  // Other organizations' web domains (OTHER_WEB_DOMAINS), so the GC-wide rollup has a drill-down by department.
  { domain: 'cihr-irsc.gc.ca', vendor: 'Drupal', product: 'Drupal', version: '10.2.5' },
  { domain: 'cihr-irsc.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.2.21' },
  { domain: 'grants.cihr-irsc.gc.ca', vendor: 'Oracle', product: 'Java', version: '17.0.9' },
  { domain: 'grants.cihr-irsc.gc.ca', vendor: 'Apache', product: 'Apache HTTP Server', version: '2.4.62' },
  { domain: 'inspection.canada.ca', vendor: 'Microsoft', product: 'ASP.NET', version: '4.8.1' },
  { domain: 'inspection.canada.ca', vendor: 'Microsoft', product: 'Microsoft IIS', version: '10.0' },
  { domain: 'active.inspection.gc.ca', vendor: 'Oracle', product: 'Java', version: '11.0.21' },
  { domain: 'active.inspection.gc.ca', vendor: 'F5', product: 'nginx', version: '1.24.0' },
  { domain: 'food-guide.inspection.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.1.27' },
  { domain: 'food-guide.inspection.gc.ca', vendor: 'WordPress Foundation', product: 'WordPress', version: '6.4.3' },
  { domain: 'labs.inspection.gc.ca', vendor: 'Microsoft', product: 'Microsoft IIS', version: '8.5' },
  { domain: 'oag-bvg.gc.ca', vendor: 'Drupal', product: 'Drupal', version: '10.1.8' },
  { domain: 'oag-bvg.gc.ca', vendor: 'PHP Group', product: 'PHP', version: '8.2.21' },
  { domain: 'reports.oag-bvg.gc.ca', vendor: 'F5', product: 'nginx', version: '1.26.2' },
];

// Component rollup (1.9): the bar label and category of each product. product is the patchList(product:) value.
const COMPONENT_PRODUCTS = {
  PHP: { name: 'PHP', category: 'PLATFORM' },
  'ASP.NET': { name: '.NET', category: 'PLATFORM' },
  Java: { name: 'Java', category: 'PLATFORM' },
  nginx: { name: 'nginx', category: 'WEB_SERVER' },
  'Apache HTTP Server': { name: 'Apache', category: 'WEB_SERVER' },
  'Microsoft IIS': { name: 'IIS', category: 'WEB_SERVER' },
  WordPress: { name: 'WordPress', category: 'CONTENT_MANAGEMENT' },
  Drupal: { name: 'Drupal', category: 'CONTENT_MANAGEMENT' },
};

// In-scope web domains of other verified organizations, used only by the component rollup and patch lists (not by
// findMyDomains or Organization.domains). Those without a COMPONENTS row are "not identified". PCH is unverified, so
// it is left out of GC rollups.
const OTHER_WEB_DOMAINS = [
  { domain: 'cihr-irsc.gc.ca', org: 'org-cihr' },
  { domain: 'grants.cihr-irsc.gc.ca', org: 'org-cihr' },
  { domain: 'funding.cihr-irsc.gc.ca', org: 'org-cihr' },
  { domain: 'inspection.canada.ca', org: 'org-cfia' },
  { domain: 'active.inspection.gc.ca', org: 'org-cfia' },
  { domain: 'food-guide.inspection.gc.ca', org: 'org-cfia' },
  { domain: 'labs.inspection.gc.ca', org: 'org-cfia' },
  { domain: 'import.inspection.gc.ca', org: 'org-cfia' },
  { domain: 'oag-bvg.gc.ca', org: 'org-oag' },
  { domain: 'reports.oag-bvg.gc.ca', org: 'org-oag' },
];

// Mail transport encryption (2.26). One mail TLS result per MX host, linked to every domain that uses it.
// ciphers: [name, protocol, ITSP.40.062 class]; curves: [name, class]. Addresses are documentation ranges.
const M365 = 'hcsc-gc-ca.mail.protection.outlook.com';
const SSC_GW = 'gw1.mail.ssc-spc.gc.ca';
const MAIL_HOSTS = {
  [M365]: { ips: ['192.0.2.25', '192.0.2.26'], provider: 'Microsoft 365', shared: true, startTls: true, protocols: ['TLSv1.2', 'TLSv1.3'],
    ciphers: [['TLS_AES_256_GCM_SHA384', 'TLSv1.3', 'RECOMMENDED'], ['TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384', 'TLSv1.2', 'RECOMMENDED'], ['TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256', 'TLSv1.2', 'SUFFICIENT']],
    curves: [['secp256r1', 'RECOMMENDED'], ['secp384r1', 'RECOMMENDED']],
    cert: { issuer: 'DigiCert Inc', subject: 'mail.protection.outlook.com', notAfter: '2027-07-31T23:59:59.000Z', problems: [] } },
  'mx1.hc-sc.gc.ca': { ips: ['198.51.100.25'], provider: null, shared: false, startTls: true, protocols: ['TLSv1.0', 'TLSv1.1', 'TLSv1.2'],
    ciphers: [['TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384', 'TLSv1.2', 'RECOMMENDED'], ['TLS_RSA_WITH_AES_128_CBC_SHA', 'TLSv1.0', 'PHASE_OUT'], ['TLS_RSA_WITH_RC4_128_SHA', 'TLSv1.0', 'NOT_APPROVED']],
    curves: [['secp256r1', 'RECOMMENDED'], ['secp224r1', 'PHASE_OUT']],
    cert: { issuer: 'Entrust, Inc.', subject: 'mx1.hc-sc.gc.ca', notAfter: '2026-11-30T23:59:59.000Z', problems: ['EXPIRED'] } },
  'smtp-legacy.hc-sc.gc.ca': { ips: ['198.51.100.26'], provider: null, shared: false, startTls: false, protocols: [], ciphers: [], curves: [], cert: null },
  [SSC_GW]: { ips: ['203.0.113.25'], provider: 'SSC', shared: true, startTls: true, protocols: ['TLSv1.2', 'TLSv1.3'],
    ciphers: [['TLS_AES_128_GCM_SHA256', 'TLSv1.3', 'RECOMMENDED'], ['TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256', 'TLSv1.2', 'RECOMMENDED']],
    curves: [['secp384r1', 'RECOMMENDED']],
    cert: { issuer: 'Government of Canada', subject: SSC_GW, notAfter: '2027-05-15T23:59:59.000Z', problems: [] } },
};
// Per mail domain: MX hosts, MTA-STS policy, TLS-RPT rua and DANE TLSA records ([host, usage, selector, matchingType, data, matches]).
// Domains not listed publish no MX (NO_MAIL). The findings above follow from this data.
const MAIL = {
  'www.hc-sc.gc.ca': { mx: [M365], mtaSts: { mode: 'ENFORCE', maxAge: 604800, mxPatterns: ['*.mail.protection.outlook.com'], id: '20261101T000000Z' }, tlsRpt: ['mailto:tlsrpt@hc-sc.gc.ca'] },
  'api.hc-sc.gc.ca': { mx: [M365] },
  'library.hc-sc.gc.ca': { mx: [M365], dnssecSigned: true, tlsa: [[M365, 3, 1, 1, '4f2a6c0e9b17d3a85e20c4f1b9d7a3e6c58f02d4a1b7e9c3f6d0a2b5c8e191c0', false]] },
  'news.hc-sc.gc.ca': { mx: [M365], mtaSts: { mode: 'TESTING', maxAge: 86400, mxPatterns: ['*.mail.protection.outlook.com'], id: '20261210T000000Z' }, tlsRpt: ['mailto:tlsrpt@hc-sc.gc.ca'] },
  'booking.hc-sc.gc.ca': { mx: ['mx1.hc-sc.gc.ca'] },
  'forms.hc-sc.gc.ca': { mx: ['smtp-legacy.hc-sc.gc.ca'] },
  'vaccines.canada.ca': { mx: [SSC_GW], dnssecSigned: true, tlsa: [[SSC_GW, 3, 1, 1, '9c1e7b3a05d2f8e46a1c9b0d7e3f5a28c4b6d0e1f2a3b4c5d6e7f8091a2b3c4d', true]], tlsRpt: ['mailto:tls-reports@ssc-spc.gc.ca'] },
};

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

module.exports = {
  WEB_PHASES, MAIL_PHASES, ORGS, DOMAINS, FINDINGS, GUIDANCE, USERS, TEAMS, CONTROL_LABELS, TBS_REVIEWS, IP_CANDIDATES, COMPONENTS, ADVISORIES, CANDIDATES, SCANNERS,
  UNTRUSTED_LIST_VERSION, UNTRUSTED_CAS, CERTIFICATES, COMPONENT_PRODUCTS, OTHER_WEB_DOMAINS, MAIL_HOSTS, MAIL,
};
