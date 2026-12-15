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
];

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

module.exports = { WEB_PHASES, MAIL_PHASES, ORGS, DOMAINS, FINDINGS, GUIDANCE, TBS_REVIEWS, IP_CANDIDATES, COMPONENTS, ADVISORIES, CANDIDATES, SCANNERS, UNTRUSTED_LIST_VERSION, UNTRUSTED_CAS, CERTIFICATES };
