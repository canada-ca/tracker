(() => {
  // Tracker CTEM console mockup, plan v2 (15 December 2026 update). Every page renders into #view from the sample data below.
  // Work-item badges (.wi) point at CTEM_PLAN_v2.md. Removed items leave ID gaps and are never referenced.

  // ───────── Sample data (invented for the mockup) ─────────
  const WEB_STEPS = ['Assess', 'Deploy', 'Enforce', 'Harden'];
  const MAIL_STEPS = ['Assess', 'Deploy', 'Enforce', 'Maintain'];
  const WEB_STEP_HELP = ['No HTTPS endpoint, or HTTPS fails', 'HTTPS with a valid certificate', 'HTTP redirects to HTTPS and HSTS is set', 'TLS 1.2+ only, approved ciphers, curves and certificate'];
  const MAIL_STEP_HELP = ['No DMARC policy with an RUA address yet', 'DMARC policy with an RUA address', 'Deploy, plus SPF and DKIM pass', 'p=quarantine or reject at pct=100'];
  const TAG_CATEGORIES = ['environment', 'service', 'hosting', 'technology', 'program', 'lifecycle', 'status'];

  // Guidance catalogue (B1, B7, Appendix B): reference data a finding points at by ID (guidanceTag). Findings never copy it;
  // Finding.guidance resolves it at read time. Requirement tags carry requirement, level and the control; threat entries have none.
  const g = (name, req, level, control, blocks, text, extra = {}) => ({ name, req, level, control, blocks, text, ...extra });
  const GUIDANCE = {
    https9: g('HSTS missing', 'DSD-G Web 1.2', 'required', 'HSTS', 'Web · Enforce', 'Send Strict-Transport-Security with a max-age of at least one year.'),
    ssl24: g('Weak TLS protocol enabled', 'DSD-G Web 1.5', 'required', 'TLS protocols', 'Web · Harden', 'Disable TLS 1.0 and 1.1. Offer TLS 1.2 and 1.3 only (ITSP.40.062).'),
    dmarc2: g('DMARC missing', 'DSD-G Email 1.3.1 (CCCS A.2.3)', 'required', 'DMARC', 'Email · Deploy', 'Publish DMARC with at least p=none and rua=mailto:dmarc@cyber.gc.ca.'),
    spf2: g('SPF missing', 'DSD-G Email 1.3.3 (CCCS A.3.3)', 'required', 'SPF', 'Email · Enforce', 'Publish an SPF record that lists every authorized sender and ends in -all. A domain that sends no mail publishes "v=spf1 -all".'),
    web1: g('Content-Security-Policy header missing', 'DSD-G Web 2.4', 'required', 'Security headers', '—', 'Send a Content-Security-Policy header that restricts script, frame and object sources.', { countsFrom: '1 Dec 2026', wi: '0.12' }),
    web5: g('security.txt missing', 'DSD-G Web 4.5', 'required', 'security.txt', '—', 'Publish /.well-known/security.txt (RFC 9116) with a Contact and an Expires field. CVD enrollment (4.5) supplies the reporting address.', { countsFrom: '1 Dec 2026', wi: '0.13' }),
    atr1: g('Deprecated GC technology in use', 'DSD-H, DSD-G AppHost 2.1', 'required', 'Deprecated technology', '—', 'Plan the migration off the deprecated technology by the date on the TBS list.', { wi: '0.15' }),
    dns3: g('Lookalike registered by a third party with live MX or web: refer to CCCS', 'DSD-G DNS 1.3', 'recommended', 'DNS hygiene', '—', 'Refer the lookalike to CCCS for takedown through the agreed reporting channel.', { wi: '2.7' }),
    dns5: g('Dangling CNAME: subdomain takeover risk', 'DSD-G DNS 2.2', 'required', 'DNS hygiene', '—', 'Remove or repoint the CNAME. Static records for decommissioned services are purged within 24 hours (DSD-G DNS 2.3).', { wi: '1.1' }),
    dns7: g('A/AAAA record points to a released cloud IP', 'DSD-G DNS 2.2', 'required', 'DNS hygiene', '—', 'Remove the A/AAAA record, or reattach the address to an active GC resource. Purge within 24 hours of decommissioning (DSD-G DNS 2.3).', { wi: '2.15' }),
    sys1: g('Management interface exposed to the Internet', 'DSD-G Sys 4.1.2', 'required', 'System management', '—', 'Remove the management interface from direct exposure to the Internet; reach it through a GC remote-access service.', { wi: '2.10' }),
    'threat-cve': g('CVE matched to a component or service', '', '', '', '', 'Apply the vendor fix for the matched version. KEV-listed flaws use the KEV due date when it is earlier than the SLA.'),
    'threat-hackerone': g('HackerOne report', '', '', '', '', 'Review the researcher report within five business days (VMG coordinated disclosure) and update its state.'),
    'threat-untrusted-certificate': g('Certificate from an untrusted CA in the served chain', '', '', '', '', 'Replace the certificate with one from a CA that follows the GC recommendations for TLS server certificates. The finding resolves when a later scan no longer sees the match. Moves to gc-compliance if TBS confirms it breaks DSD-G Web 1.3.'),
    'threat-advisory': g('CCCS advisory matched to the component inventory', '', '', '', '', 'Apply the vendor patch the advisory names. The patch list shows every affected domain.'),
    'threat-cloud-storage-endpoint': g('Cloud storage endpoint under a GC name', '', '', '', '', 'Confirm the container is meant to be public. Tracker records the endpoint only and never reads its contents. Becomes dns7 if it dangles.'),
    'threat-leaked-credential': g('GC account in breach data', '', '', '', '', 'Reset the credential and check sign-in logs for the account. Tracker holds the identifier, source, date and a hash only.'),
    'threat-certificate-expiring': g('Certificate expiring soon', '', '', '', '', 'Renew with a CA that follows the GC TLS server certificate recommendations before the certificate expires (2.4).'),
  };
  // Restricted finding types (Classification): visible to org:sensitive members, gc_viewer and super admins; every view is audit-logged.
  const isRestricted = (e) => ['leaked-credential', 'exposed-secret', 'hackerone-report'].includes(e.type) || (e.type === 'cve' && e.kev) || e.gtag === 'ra2';

  const t = (cat, label, sys = false) => ({ cat, label, sys });
  const domains = [
    { name: 'www.hc-sc.gc.ca', edge: 'Akamai', reach: 'public', web: 3, mail: 3, crit: 1, owner: 'Web Services', state: ['confirmed', 'in-scope', 'self'], risk: 38, scan: '30 Nov 20:04', watched: true,
      ctl: { https: 'pass', hsts: 'pass', tls: 'pass', cert: 'pass', spf: 'pass', dkim: 'pass', dmarc: 'pass', dnssec: 'pass' }, tags: [t('environment', 'production'), t('service', 'public website'), t('hosting', 'Akamai', true), t('technology', 'Drupal', true)] },
    { name: 'booking.hc-sc.gc.ca', reach: 'public', web: 2, mail: 2, crit: 1, owner: 'A. Singh', state: ['confirmed', 'in-scope', 'self'], risk: 82, scan: '30 Nov 20:06', watched: true,
      ctl: { https: 'pass', hsts: 'pass', tls: 'fail', cert: 'pass', spf: 'pass', dkim: 'fail', dmarc: 'pass', hdr: 'fail' }, tags: [t('environment', 'production'), t('service', 'web application'), t('hosting', 'Azure', true), t('program', 'CVD enrolled', true)] },
    { name: 'forms.hc-sc.gc.ca', reach: 'public', web: 3, mail: 1, crit: 1, owner: 'M. Tremblay', state: ['confirmed', 'in-scope', 'self'], risk: 91, scan: '30 Nov 20:05', watched: true,
      ctl: { https: 'pass', hsts: 'pass', tls: 'pass', cert: 'pass', spf: 'fail', dkim: 'fail', dmarc: 'pass' }, tags: [t('environment', 'production'), t('service', 'web application'), t('technology', 'PHP', true), t('hosting', 'on-premises')] },
    { name: 'api.hc-sc.gc.ca', reach: 'public', web: 2, mail: 3, crit: 1, owner: 'M. Tremblay', state: ['confirmed', 'in-scope', 'self'], risk: 64, scan: '30 Nov 20:07', watched: true,
      ctl: { https: 'pass', hsts: 'pass', tls: 'fail', cert: 'warn', spf: 'pass', dkim: 'pass', dmarc: 'pass', key: 'fail' }, tags: [t('environment', 'production'), t('service', 'API'), t('technology', 'nginx', true)] },
    { name: 'grants.hc-sc.gc.ca', reach: 'public', web: 1, mail: 0, crit: 3, owner: 'J. Roy', state: ['confirmed', 'in-scope', 'self'], risk: 52, scan: '30 Nov 20:03', watched: false,
      ctl: { https: 'pass', hsts: 'fail', tls: 'pass', cert: 'pass', spf: 'fail', dkim: 'fail', dmarc: 'fail', securityTxt: 'fail', hdr: 'fail' }, tags: [t('environment', 'production'), t('service', 'public website')] },
    { name: 'library.hc-sc.gc.ca', reach: 'public', web: 2, mail: 3, crit: 3, owner: 'J. Roy', state: ['confirmed', 'in-scope', 'self'], risk: 47, scan: '30 Nov 20:02', watched: false,
      ctl: { https: 'pass', hsts: 'pass', tls: 'fail', cert: 'pass', spf: 'pass', dkim: 'pass', dmarc: 'pass' }, tags: [t('environment', 'production'), t('lifecycle', 'legacy')] },
    { name: 'legacy-cms.hc-sc.gc.ca', deprecated: 'WET 3 (sample)', reach: 'public', web: 1, mail: 2, crit: 4, owner: 'K. Nguyen', state: ['confirmed', 'in-scope', 'vendor'], risk: 61, scan: '30 Nov 20:08', watched: false,
      ctl: { https: 'pass', hsts: 'fail', tls: 'fail', cert: 'pass', spf: 'pass', dkim: 'fail', dmarc: 'pass', hdr: 'fail', atr: 'fail' }, tags: [t('lifecycle', 'decommissioning'), t('technology', 'nginx', true)] },
    { name: 'intranet.hc-sc.gc.ca', reach: 'internal', web: 2, mail: 3, crit: 2, owner: 'IM/IT', state: ['confirmed', 'in-scope', 'self'], risk: 21, scan: '30 Nov 20:01', watched: false,
      ctl: { https: 'pass', hsts: 'pass', tls: 'fail', cert: 'pass', spf: 'pass', dkim: 'pass', dmarc: 'pass', dnssec: 'pass' }, tags: [t('environment', 'production'), t('hosting', 'SSC data centre')], reachNote: 'All resolved IPs are private (dns-processor)' },
    { name: 'jira.hc-sc.gc.ca', reach: 'internal', web: 3, mail: 0, crit: 3, owner: 'IM/IT', state: ['confirmed', 'monitor-only', 'third-party'], risk: 18, scan: '30 Nov 20:02', watched: false,
      ctl: { https: 'pass', hsts: 'pass', tls: 'pass', cert: 'pass', spf: 'fail', dkim: 'fail', dmarc: 'fail' }, tags: [t('service', 'web application')], reachNote: 'Operator override: firewalled to GC networks (resolves publicly)' },
    { name: 'dev-portal.hc-sc.gc.ca', reach: 'public', hygiene: 'fail', web: 0, mail: 0, crit: 3, owner: '', state: ['confirmed', 'in-scope', 'self'], risk: 77, scan: '30 Nov 20:04', watched: false,
      ctl: { https: 'fail', hsts: 'fail', tls: 'fail', cert: 'fail', spf: 'fail', dkim: 'fail', dmarc: 'fail' }, tags: [t('environment', 'development'), t('technology', 'PHP', true)] },
    { name: 'old-clinics.hc-sc.gc.ca', reach: 'public', hygiene: 'fail', web: 0, mail: 0, crit: 2, owner: '', state: ['requires-investigation', 'in-scope', 'self'], risk: 94, scan: '30 Nov 20:04', watched: false,
      ctl: { https: 'fail', hsts: 'fail', tls: 'fail', cert: 'fail', spf: 'fail', dkim: 'fail', dmarc: 'fail' }, tags: [t('status', 'nxdomain', true), t('hosting', 'Azure', true)] },
    { name: 'news.hc-sc.gc.ca', reach: 'public', web: 3, mail: 3, crit: 3, owner: 'Web Services', state: ['confirmed', 'in-scope', 'self'], risk: 58, scan: '30 Nov 20:03', watched: false,
      ctl: { https: 'pass', hsts: 'pass', tls: 'pass', cert: 'pass', spf: 'pass', dkim: 'pass', dmarc: 'pass' }, tags: [t('environment', 'production'), t('technology', 'PHP', true)] },
  ];
  const domainByName = Object.fromEntries(domains.map((d) => [d.name, d]));

  // untrustedCas (2.25): super-admin managed list, readable by every signed-in user. All names are invented samples.
  // rules: [{ field: issuer | subject | either, attribute: 'O', value }]. History rows: [version, when, who, change].
  const UNTRUSTED_LIST_VERSION = 7;
  const untrustedCas = [
    { caId: 'UCA-0001', name: 'Example Untrusted Authority Ltd (sample)', nameFr: 'Example Untrusted Authority Ltd (exemple)', rules: [{ field: 'issuer', attribute: 'O', value: 'Example Untrusted Authority Ltd' }],
      reason: 'Sample entry: removed from the GC-recommended CA set. Certificates it issues do not meet the TLS server certificate recommendations.', referenceUrl: 'https://example.org/guidance/uca-0001', status: 'active', version: 3, addedBy: 'J. Lavoie', addedAt: '12 Nov 2026', retiredAt: '',
      history: [[3, '24 Nov 2026', 'J. Lavoie', 'Reason text updated'], [2, '17 Nov 2026', 'J. Lavoie', 'Rule field changed from either to issuer'], [1, '12 Nov 2026', 'J. Lavoie', 'Created']] },
    { caId: 'UCA-0002', name: 'Sample Registry Trust Co (sample)', nameFr: 'Sample Registry Trust Co (exemple)', rules: [{ field: 'either', attribute: 'O', value: 'Sample Registry Trust Co' }],
      reason: 'Sample entry: sub-CA evidence is checked in issuer and subject.', referenceUrl: 'https://example.org/guidance/uca-0002', status: 'active', version: 1, addedBy: 'J. Lavoie', addedAt: '1 Dec 2026', retiredAt: '',
      history: [[1, '1 Dec 2026', 'J. Lavoie', 'Created']] },
    { caId: 'UCA-0003', name: 'Demo Legacy Roots Inc (sample)', nameFr: 'Demo Legacy Roots Inc (exemple)', rules: [{ field: 'subject', attribute: 'O', value: 'Demo Legacy Roots Inc' }],
      reason: 'Sample entry: retired after the CA was re-admitted to the recommended set.', referenceUrl: 'https://example.org/guidance/uca-0003', status: 'retired', version: 2, addedBy: 'J. Lavoie', addedAt: '3 Sep 2026', retiredAt: '2 Nov 2026',
      history: [[2, '2 Nov 2026', 'J. Lavoie', 'Retired'], [1, '3 Sep 2026', 'J. Lavoie', 'Created']] },
  ];
  const caById = Object.fromEntries(untrustedCas.map((c) => [c.caId, c]));
  // Distinguished-name O= values of each stored certificate: the only chain data the match uses. [fingerprint, domains, leafIssuerO, leafSubjectO].
  const certDn = [
    ['5E:2A:…:91', ['api.hc-sc.gc.ca'], 'Entrust, Inc.', 'Health Canada'],
    ['A1:07:…:3C', ['www.hc-sc.gc.ca', 'news.hc-sc.gc.ca'], 'DigiCert Inc', 'Health Canada'],
    ['77:B0:…:E4', ['intranet.hc-sc.gc.ca'], 'Government of Canada', 'Health Canada'],
    ['3C:9D:…:A2', ['booking.hc-sc.gc.ca'], 'Example Untrusted Authority Ltd', 'Health Canada'],
  ];
  const normalizeDn = (v) => String(v).trim().replace(/\s+/g, ' ').toLowerCase();
  // Pure match: which certificates a rule hits, and in which field (issuer wins, so confidence is confirmed).
  function matchRule(rule, dn) {
    const want = normalizeDn(rule.value);
    if (!want) return null;
    if (rule.field !== 'subject' && normalizeDn(dn[2]) === want) return 'issuer';
    if (rule.field !== 'issuer' && normalizeDn(dn[3]) === want) return 'subject';
    return null;
  }
  const certMatches = (rules) => certDn.flatMap((dn) => {
    const fields = rules.map((r) => matchRule(r, dn)).filter(Boolean);
    return fields.length ? [{ dn, field: fields.includes('issuer') ? 'issuer' : 'subject' }] : [];
  });
  const caMatches = (ca) => (ca.status === 'active' ? certMatches(ca.rules) : []);
  // Sample per-department counts of certificates from untrusted CAs (Health Canada is the one derived above).
  const untrustedByDept = { 'Health Canada': 1, 'Public Health Agency of Canada': 2, 'Transport Canada': 4, 'Fisheries and Oceans Canada': 5, 'Global Affairs Canada': 3, 'Agriculture and Agri-Food Canada': 3, 'Natural Resources Canada': 2, 'Veterans Affairs Canada': 1 };
  const untrustedGcTotal = Object.values(untrustedByDept).reduce((a, b) => a + b, 0);

  // domainAssets: each derived asset lists the domains it comes from (domainsToAssets edges).
  const derived = {
    ip: { label: 'IPs', wi: '2.3', cols: ['IP', 'ASN / network', 'Reachability'], rows: [
      ['198.51.100.24', 'AS 7279 · SSC', 'public', [['jump01.hc-sc.gc.ca', 'resolves_to'], ['forms.hc-sc.gc.ca', 'resolves_to']], 'dns-processor', '2 Mar', '30 Nov'],
      ['203.0.113.17', 'AS 20940 · Akamai', 'public', [['www.hc-sc.gc.ca', 'resolves_to'], ['news.hc-sc.gc.ca', 'resolves_to']], 'dns-processor', '11 Jan', '30 Nov'],
      ['10.40.12.8', 'private (RFC 1918)', 'internal', [['intranet.hc-sc.gc.ca', 'resolves_to']], 'dns-processor', '4 Feb', '30 Nov'],
    ] },
    certificate: { label: 'Certificates', wi: '2.4 · 2.25', cols: ['SHA-256', 'Issuer · expires', 'Status'], rows: [
      ['5E:2A:…:91', 'Entrust OV · 10 Dec 2026', 'expiring', [['api.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '12 Dec 2025', '30 Nov'],
      ['A1:07:…:3C', 'DigiCert G2 · 18 Aug 2027', 'valid', [['www.hc-sc.gc.ca', 'presents_certificate'], ['news.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '30 Nov', '30 Nov'],
      ['77:B0:…:E4', 'GC internal CA · 2 Jun 2027', 'valid', [['intranet.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '2 Jun', '30 Nov'],
      ['3C:9D:…:A2', 'O=Example Untrusted Authority Ltd (sample) · 14 Mar 2027', 'untrusted', [['booking.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '21 Nov', '30 Nov'],
    ] },
    service: { label: 'Services', wi: '2.8', cols: ['ip:port', 'Banner', 'Product'], rows: [
      ['198.51.100.24:3389', 'Microsoft Terminal Services', 'RDP', [['jump01.hc-sc.gc.ca', 'resolves_to → assetLinks']], 'passive dataset', '24 Nov', '30 Nov'],
      ['198.51.100.24:443', 'Apache', 'Apache httpd', [['forms.hc-sc.gc.ca', 'resolves_to → assetLinks']], 'passive dataset', '2 Mar', '30 Nov'],
    ] },
    component: { label: 'Components', wi: '1.9', cols: ['Product', 'Version', 'CPE'], rows: [
      ['PHP', '8.1.12', 'cpe:2.3:a:php:php:8.1.12', [['forms.hc-sc.gc.ca', 'runs_component']], 'web-processor', '27 Nov', '30 Nov'],
      ['PHP', '8.2.7', 'cpe:2.3:a:php:php:8.2.7', [['news.hc-sc.gc.ca', 'runs_component'], ['dev-portal.hc-sc.gc.ca', 'runs_component']], 'web-processor', '14 Nov', '30 Nov'],
      ['nginx', '1.18.0', 'cpe:2.3:a:f5:nginx:1.18.0', [['legacy-cms.hc-sc.gc.ca', 'runs_component']], 'web-processor', '3 Sep', '30 Nov'],
      ['nginx', 'version unknown', 'cpe:2.3:a:f5:nginx:*', [['api.hc-sc.gc.ca', 'runs_component']], 'web-processor', '9 Oct', '30 Nov'],
      ['Drupal', '10.2', 'cpe:2.3:a:drupal:drupal:10.2', [['www.hc-sc.gc.ca', 'runs_component']], 'web-processor', '11 Jan', '30 Nov'],
    ] },
    cloud_endpoint: { label: 'Cloud endpoints', wi: '2.10', cols: ['Endpoint', 'Provider', 'Exposure'], rows: [
      ['hcassets.blob.core.windows.net', 'Azure Blob', 'public container', [['static.hc-sc.gc.ca', 'cname_to']], 'cloud-detector', '30 Oct', '30 Nov'],
      ['hc-clinics-legacy.azurewebsites.net', 'Azure App Service', 'deprovisioned', [['old-clinics.hc-sc.gc.ca', 'cname_to']], 'subdomain-takeover', '28 Nov', '30 Nov'],
    ] },
    lookalike_domain: { label: 'Lookalikes', wi: '2.7', cols: ['Lookalike', 'Permutation', 'MX / web'], rows: [
      ['hc-sc-gc.ca', 'hyphen insertion', 'MX live', [['hc-sc.gc.ca', 'impersonated_by']], 'lookalike-scanner', '18 Nov', '30 Nov'],
      ['hc-sc.gc.ca.co', 'TLD append', 'parked', [['hc-sc.gc.ca', 'impersonated_by']], 'ct-monitor', '22 Nov', '29 Nov'],
    ] },
    repository: { label: 'Repositories', wi: '2.12', cols: ['Repository', 'Host', 'Classification'], rows: [
      ['hc-sc/booking-client', 'github.com', 'public · official', [['booking.hc-sc.gc.ca', 'referenced_by']], 'repo-discovery', '6 Oct', '28 Nov'],
    ] },
  };

  const candidates = [
    ['stats-beta.hc-sc.gc.ca', 'ct-monitor', 'CT log · Let\'s Encrypt', '2 h', 'live · 200'],
    ['vaccine-api.hc-sc.gc.ca', 'weekly discovery (Findomain)', 'run R-0412', '2 d', 'live · 401'],
    ['test-forms.hc-sc.gc.ca', 'weekly discovery (Findomain)', 'run R-0412', '2 d', 'no answer'],
    ['mail2.canada-health.gc.ca', 'weekly discovery (Findomain)', 'run R-0412 · apex canada-health.gc.ca', '2 d', 'live · MX'],
    ['old-recalls.hc-sc.gc.ca', 'ct-monitor', 'CT log · Entrust', '4 d', 'NXDOMAIN'],
    ['198.51.100.90', 'GC-attributed range (AS 7279)', 'IP in a GC range that no claimed domain resolves to (2.3)', '3 d', 'live · 443'],
  ];
  // IP detail (2.3): ASN, provider and country from the local IP-to-ASN database.
  const ipInfo = {
    '198.51.100.24': { asn: 'AS 7279', provider: 'Shared Services Canada', country: 'Canada', reach: 'public' },
    '203.0.113.17': { asn: 'AS 20940', provider: 'Akamai', country: 'Canada (anycast)', reach: 'public' },
    '10.40.12.8': { asn: '—', provider: 'Private address (RFC 1918)', country: '—', reach: 'internal' },
  };

  // Findings: category gc = gc-compliance (references a requirement tag), threat = threat-exposure (references a threat entry).
  // gtag is the guidanceTag; the drawer resolves its text from GUIDANCE. evidence.record is evidence.observed, the value the check saw.
  // Status: Open | In progress | Resolved | Accepted | False positive. Due dates come from the SLA policy (dueSrc); an override is shown when set.
  const exposures = [
    { id: 'F-10482', cat: 'gc', gtag: 'dns5', risk: 94, sev: 'critical', title: 'Subdomain takeover: dangling CNAME to deprovisioned Azure App Service', asset: 'old-clinics.hc-sc.gc.ca', sub: 'hc-clinics-legacy.azurewebsites.net', type: 'subdomain-takeover', src: 'Tracker', det: 'subdomain-takeover', kev: false, epss: null, status: 'Open', who: '', due: '1 d', dueSrc: 'SLA policy · Critical 48 h', dueBreach: true, first: '28 Nov', wi: '1.1', purgeOverdue: '29 Nov 06:12',
      evidence: { host: 'old-clinics.hc-sc.gc.ca', record: 'CNAME → hc-clinics-legacy.azurewebsites.net', proof: 'NXDOMAIN on CNAME target\nAzure fingerprint: "404 Web Site not found"\nconfidence: confirmed' },
      factors: [['Severity', 0.95, '9.5'], ['Exploitability', 0.9, 'Trivial'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']] },
    { id: 'F-10477', cat: 'threat', gtag: 'threat-cve', risk: 91, sev: 'critical', title: 'CVE-2024-4577: PHP-CGI argument injection', asset: 'forms.hc-sc.gc.ca', sub: 'PHP 8.1.12', type: 'cve', src: 'Tracker', det: 'cve-matcher', kev: true, epss: 0.94, status: 'In progress', who: 'M. Tremblay', due: '1 d', dueSrc: 'KEV due date (earlier than the SLA)', dueBreach: false, first: '27 Nov', wi: '2.8',
      evidence: { host: 'forms.hc-sc.gc.ca', record: 'X-Powered-By: PHP/8.1.12 · port 443', proof: 'component cpe:2.3:a:php:php:8.1.12 (runs_component)\nmatch confidence: high (version banner)\nexploit detail: not stored (restricted type)' },
      factors: [['Severity', 0.98, '9.8'], ['Exploitability', 1, 'KEV · EPSS 0.94'], ['Criticality', 1, 'Tier 1'], ['Reachability', 0.8, 'Public · CDN detected']] },
    { id: 'F-10463', cat: 'gc', gtag: 'sys1', risk: 86, sev: 'high', title: 'Exposed management interface: RDP (3389/tcp)', asset: 'jump01.hc-sc.gc.ca', sub: '198.51.100.24:3389', type: 'exposed-management-interface', src: 'Tracker', det: 'mgmt-interface-detector', kev: false, epss: null, status: 'Open', who: '', due: '9 d', dueSrc: 'SLA policy · High 14 d', dueBreach: false, first: '24 Nov', wi: '2.10',
      evidence: { host: '198.51.100.24:3389', record: 'service 198.51.100.24:3389 · banner "Microsoft Terminal Services"', proof: 'jump01.hc-sc.gc.ca resolves_to 198.51.100.24\nopen-port record from the passive service dataset (2.8), 2026-11-24\nTracker does not scan ports' },
      factors: [['Severity', 0.8, '8.0'], ['Exploitability', 0.7, 'Brute-force'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']] },
    { id: 'F-10455', cat: 'threat', gtag: 'threat-hackerone', risk: 82, sev: 'high', title: 'HackerOne #2451903: IDOR in appointment booking API', asset: 'booking.hc-sc.gc.ca', type: 'hackerone-report', src: 'HackerOne', det: 'hackerone', kev: false, epss: null, status: 'Open', who: 'A. Singh', due: '12 d', dueSrc: 'SLA policy · High 14 d', dueBreach: false, first: '22 Nov', wi: '4.5',
      evidence: { host: 'booking.hc-sc.gc.ca', record: 'GET /api/v2/appointments/{id}', proof: 'H1 state: triaged\nvalidated by researcher; awaiting department review (day 3 of 5)\nreproduction steps: [redacted]' },
      factors: [['Severity', 0.75, '7.5'], ['Exploitability', 0.8, 'Validated'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10501', cat: 'threat', gtag: 'threat-untrusted-certificate', risk: 80, sev: 'high', title: 'Active certificate from an untrusted CA', asset: 'booking.hc-sc.gc.ca', sub: 'cert 3C:9D:…:A2', type: 'untrusted-certificate', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'Open', who: '', due: '5 d', dueSrc: 'SLA policy · High 14 d', dueBreach: false, first: '21 Nov', wi: '2.25', caId: 'UCA-0001',
      evidence: { host: 'booking.hc-sc.gc.ca:443', record: 'Issuer O=Example Untrusted Authority Ltd (sample) on the served leaf certificate', proof: 'matched list entry UCA-0001 (list version 7)\nonly the fingerprint and the matched DN value are stored, never the full certificate\nconfidence: confirmed (issuer match)',
        fields: [['Fingerprint', '3C:9D:…:A2'], ['Chain position', 'leaf'], ['Matched field', 'issuer'], ['Matched value', 'O=Example Untrusted Authority Ltd'], ['CA ID', 'UCA-0001'], ['List version', '7'], ['Confidence', 'confirmed (proposed rule, to confirm)']] },
      factors: [['Severity', 0.75, '7.5 (proposed)'], ['Exploitability', 0.5, 'Trust'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10448', cat: 'gc', gtag: 'dns7', risk: 76, sev: 'high', title: 'A record points to a released cloud IP', asset: 'files.hc-sc.gc.ca', sub: '203.0.113.88 (AWS range)', type: 'dangling-a-record', src: 'Tracker', det: 'dns-processor', kev: false, epss: null, status: 'Open', who: '', due: '13 d', dueSrc: 'SLA policy · High 14 d', dueBreach: false, first: '29 Nov', wi: '2.15', purgeOverdue: '30 Nov 07:40',
      evidence: { host: 'files.hc-sc.gc.ca', record: 'A 203.0.113.88 · in the AWS published range · no web answer', proof: 'cloud ranges refreshed 30 Nov 04:00\nweb scan: connection refused on 443 and 80\nconfidence: suspected' },
      factors: [['Severity', 0.75, '7.5'], ['Exploitability', 0.8, 'IP re-allocation'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10431', cat: 'gc', gtag: 'dns3', risk: 71, sev: 'high', title: 'Lookalike domain with live MX: hc-sc-gc.ca', asset: 'hc-sc.gc.ca', sub: 'hc-sc-gc.ca', type: 'lookalike', src: 'Tracker', det: 'lookalike-scanner', kev: false, epss: null, status: 'In progress', who: 'A. Singh', due: '21 d', dueSrc: 'SLA policy · High 14 d', dueOverride: { date: '21 d', reason: 'Awaiting CCCS takedown', by: 'A. Singh' }, referral: 'Referred to CCCS 19 Nov', dueBreach: false, first: '18 Nov', wi: '2.7',
      evidence: { host: 'hc-sc-gc.ca', record: 'MX mail.hc-sc-gc.ca · registered 2026-11-12', proof: 'impersonated_by edge from hc-sc.gc.ca\npermutation: hyphen insertion\nCCCS referral ref CCCS-REF-1142 (sample)' },
      factors: [['Severity', 0.7, '7.0'], ['Exploitability', 0.8, 'Phishing'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']] },
    { id: 'F-10420', cat: 'threat', gtag: 'threat-certificate-expiring', risk: 64, sev: 'medium', title: 'TLS certificate expires in 9 days', asset: 'api.hc-sc.gc.ca', sub: 'cert 5E:2A:…:91', type: 'certificate-expiring', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'Open', who: 'M. Tremblay', due: '9 d', dueSrc: 'SLA policy · Medium 45 d (capped at expiry)', dueBreach: false, first: '1 Dec', wi: '2.4',
      evidence: { host: 'api.hc-sc.gc.ca:443', record: 'notAfter 2026-12-10T23:59:59Z · Issuer: Entrust OV TLS ISSUING RSA CA 1', proof: 'SHA-256 5E:2A:…:91' },
      factors: [['Severity', 0.55, '5.5'], ['Exploitability', 0.4, 'Outage'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10414', cat: 'gc', gtag: 'web1', risk: 60, sev: 'medium', title: 'Content-Security-Policy header missing', asset: 'booking.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'Open', who: '', due: '38 d', dueSrc: 'SLA policy · Medium 45 d', dueBreach: false, first: '2 Dec', wi: '0.12',
      evidence: { host: 'booking.hc-sc.gc.ca:443', record: 'response headers: no Content-Security-Policy · X-Frame-Options: SAMEORIGIN', proof: 'negative guidance tag web1\nrequirementLevel: required · countsFrom 2026-12-01' },
      factors: [['Severity', 0.55, '5.5'], ['Exploitability', 0.5, 'XSS impact'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10409', cat: 'gc', gtag: 'atr1', risk: 55, sev: 'medium', title: 'Deprecated GC technology in use: WET 3 (sample)', asset: 'legacy-cms.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'Accepted', tbs: 'pending', who: 'K. Nguyen', due: 'Exp. 30 Jun 2027', dueBreach: false, first: '6 Oct', wi: '0.15',
      acceptance: { by: 'K. Nguyen (risk authority)', reason: 'Site is decommissioned in Q1 2027', expires: '30 Jun 2027', reviewAt: '30 Mar 2027' },
      evidence: { host: 'legacy-cms.hc-sc.gc.ca', record: 'page asset /wet-boew/js/wet-boew.min.js · version 3.1.12', proof: 'negative guidance tag atr1\nTBS deprecated-technology list dated 2026-09-01' },
      factors: [['Severity', 0.5, '5.0'], ['Exploitability', 0.4, 'Unsupported'], ['Criticality', 0.25, 'Tier 4'], ['Reachability', 1, 'Public']] },
    { id: 'F-10402', cat: 'threat', gtag: 'threat-advisory', risk: 58, sev: 'medium', title: 'CCCS AL26-026: PHP version affected', asset: 'news.hc-sc.gc.ca', sub: 'PHP 8.2.7', type: 'advisory', src: 'Tracker', det: 'advisory-match', kev: false, epss: 0.31, status: 'Open', who: '', due: '24 d', dueSrc: 'SLA policy · Medium 45 d', dueBreach: false, first: '14 Nov', wi: '3.3',
      evidence: { host: 'news.hc-sc.gc.ca', record: 'PHP/8.2.7 (component inventory)', proof: 'public advisory AL26-026 affected: PHP < 8.2.20' },
      factors: [['Severity', 0.6, '6.0'], ['Exploitability', 0.5, 'EPSS 0.31'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10393', cat: 'threat', gtag: 'threat-leaked-credential', risk: 54, sev: 'medium', title: 'GC account found in breach data', asset: 'hc-sc.gc.ca', sub: 'account r•••••@hc-sc.gc.ca', type: 'leaked-credential', src: 'CCCS feed', det: 'credential-feed', kev: false, epss: null, status: 'Open', who: '', due: '27 d', dueSrc: 'SLA policy · Medium 45 d', dueBreach: false, first: '18 Nov', wi: '2.9',
      evidence: { host: 'hc-sc.gc.ca', record: 'account identifier (masked) · breach source "sample-dump-2026" · 2026-11-02', proof: 'credential hash sha256:9f1c…[redacted]\nno plaintext stored' },
      factors: [['Severity', 0.55, '5.5'], ['Exploitability', 0.6, 'Reuse'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10388', cat: 'gc', gtag: 'dmarc2', risk: 52, sev: 'medium', title: 'DMARC record missing', asset: 'grants.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'dns-processor', kev: false, epss: null, status: 'Open', who: 'J. Roy', due: '27 d', dueSrc: 'SLA policy · Medium 45 d', dueBreach: false, first: '9 Nov', wi: '1.1',
      evidence: { host: '_dmarc.grants.hc-sc.gc.ca', record: 'TXT _dmarc.grants.hc-sc.gc.ca: no record', proof: 'negative guidance tag dmarc2\nrequirementLevel: required' },
      factors: [['Severity', 0.5, '5.0'], ['Exploitability', 0.6, 'Spoofing'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10371', cat: 'gc', gtag: 'ssl24', risk: 47, sev: 'medium', title: 'TLS 1.0 and 1.1 enabled', asset: 'library.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'In progress', who: 'J. Roy', due: '19 d', dueSrc: 'SLA policy · Medium 45 d', dueBreach: false, first: '2 Nov', wi: '1.1',
      evidence: { host: 'library.hc-sc.gc.ca:443', record: 'protocols offered: TLSv1.0, TLSv1.1, TLSv1.2', proof: 'negative guidance tag ssl24 · ITSP.40.062\nrequirementLevel: required\nvalidation result "fixed" 27 Nov: rescan 1 of 2 no longer sees it' },
      factors: [['Severity', 0.5, '5.0'], ['Exploitability', 0.3, 'Downgrade'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10366', cat: 'gc', gtag: 'https9', risk: 44, sev: 'medium', title: 'HSTS missing', asset: 'grants.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'Open', who: '', due: '30 d', dueSrc: 'SLA policy · Medium 45 d', dueBreach: false, first: '9 Nov', wi: '1.1',
      evidence: { host: 'grants.hc-sc.gc.ca:443', record: 'response headers: no Strict-Transport-Security', proof: 'negative guidance tag https9\nrequirementLevel: required' },
      factors: [['Severity', 0.45, '4.5'], ['Exploitability', 0.4, 'Downgrade'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10350', cat: 'threat', gtag: 'threat-cloud-storage-endpoint', risk: 33, sev: 'low', title: 'Public cloud storage endpoint under GC name', asset: 'static.hc-sc.gc.ca', sub: 'hcassets.blob.core.windows.net', type: 'cloud-storage-endpoint', src: 'Tracker', det: 'cloud-detector', kev: false, epss: null, status: 'Open', who: '', due: '60 d', dueSrc: 'SLA policy · Low 90 d', dueBreach: false, first: '30 Oct', wi: '2.10',
      evidence: { host: 'static.hc-sc.gc.ca', record: 'CNAME → hcassets.blob.core.windows.net · anonymous access: container', proof: 'endpoint recorded only; contents never listed or read' },
      factors: [['Severity', 0.3, '3.0'], ['Exploitability', 0.3, 'Unknown'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10339', cat: 'gc', gtag: 'spf2', risk: 30, sev: 'low', title: 'SPF missing', asset: 'covid-archive.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'dns-processor', kev: false, epss: null, status: 'False positive', tbs: 'pending', who: 'A. Singh', due: '—', dueBreach: false, first: '4 Oct', wi: '1.1',
      fp: { by: 'A. Singh (org admin)', reason: 'Parked domain publishes "v=spf1 -all" on the apex; the check read a stale record.' },
      evidence: { host: 'covid-archive.hc-sc.gc.ca', record: 'TXT covid-archive.hc-sc.gc.ca: no v=spf1 record (scan 3 Oct)', proof: 'negative guidance tag spf2\nrequirementLevel: required' },
      factors: [['Severity', 0.3, '3.0'], ['Exploitability', 0.3, 'Spoofing'], ['Criticality', 0.25, 'Tier 4'], ['Reachability', 1, 'Public']] },
    { id: 'F-10322', cat: 'gc', gtag: 'web5', risk: 22, sev: 'low', title: 'security.txt missing', asset: 'careers.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', kev: false, epss: null, status: 'Open', who: '', due: '74 d', dueSrc: 'SLA policy · Low 90 d', dueBreach: false, first: '12 Oct', wi: '0.13',
      evidence: { host: 'careers.hc-sc.gc.ca', record: 'GET /.well-known/security.txt → 404', proof: 'negative guidance tag web5\nrequirementLevel: required · countsFrom 2026-12-01' },
      factors: [['Severity', 0.2, '2.0'], ['Exploitability', 0.1, 'n/a'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10297', cat: 'threat', gtag: 'threat-cve', risk: 61, sev: 'high', title: 'CVE-2023-44487: HTTP/2 rapid reset', asset: 'legacy-cms.hc-sc.gc.ca', sub: 'nginx 1.18.0', type: 'cve', src: 'Tracker', det: 'cve-matcher', kev: true, epss: 0.82, status: 'Accepted', who: 'K. Nguyen', due: 'Exp. 14 May 2027', dueBreach: false, first: '3 Sep', wi: '4.3',
      acceptance: { by: 'K. Nguyen (risk authority)', reason: 'Upstream WAF rate limit until the CMS is decommissioned', expires: '14 May 2027', reviewAt: '14 Feb 2027' },
      evidence: { host: 'legacy-cms.hc-sc.gc.ca', record: 'Server: nginx/1.18.0 (component inventory)', proof: 'risk accepted by K. Nguyen (risk authority)\ncompensating control: upstream WAF rate limit\nexpires 2027-05-14' },
      factors: [['Severity', 0.75, '7.5'], ['Exploitability', 0.9, 'KEV · EPSS 0.82'], ['Criticality', 0.25, 'Tier 4'], ['Reachability', 0.6, 'WAF declared']] },
  ];

  // Operator org (Health Canada) roadmap counts and blocking guidance tags.
  const org = {
    total: 1284, public: 1102, internal: 182,
    web: [41, 96, 212, 935], mail: [58, 141, 233, 852],
    // [step, guidance tag, finding, domains]. A null tag is a phase condition with no negative tag behind it (no finding to open).
    webNext: [
      ['Deploy', 'ssl2', 'TLS certificate missing', 29], ['Deploy', 'ssl16', 'Certificate failed validation', 12],
      ['Enforce', 'https9', 'HSTS missing', 141], ['Enforce', 'https6', 'HTTPS not enforced', 55], ['Enforce', 'https14', 'HTTP doesn\'t redirect to the same host', 16],
      ['Harden', 'ssl24', 'Weak TLS protocol enabled', 118], ['Harden', 'ssl6', 'Invalid cipher', 61], ['Harden', 'ssl17', 'Invalid curve', 23],
    ],
    mailNext: [
      ['Deploy', 'dmarc2', 'DMARC missing', 44], ['Deploy', 'dmarc12', 'No RUA address', 14], ['Deploy', 'dmarc24', 'RUA doesn\'t include dmarc@cyber.gc.ca', 9],
      ['Enforce', 'spf2', 'SPF missing', 87], ['Enforce', 'dkim11', 'DKIM key uses invalid crypto', 54],
      ['Maintain', null, 'Policy p=none (phase condition, raises no finding)', 198], ['Maintain', 'dmarc9', 'DMARC pct invalid', 35],
    ],
  };
  const pct = (n, total) => (100 * n / total).toFixed(1);

  // Compliance controls (C2): [control, pass %, guidance tags, work item]. Recommended practices are listed separately (recPractices).
  const controls = [
    ['HTTPS', 94.1, ['https3', 'https6', 'https7', 'https8'], '1.4'], ['HSTS', 89.3, ['https9', 'https14'], '1.4'], ['TLS protocols', 91.7, ['ssl24'], '1.4'],
    ['Ciphers', 87.2, ['ssl3', 'ssl4', 'ssl6'], '1.4'], ['Curves', 93.0, ['ssl17'], '1.4'], ['Certificates and keys', 95.2, ['ssl2', 'ssl10', 'ssl11', 'ssl12', 'ssl15', 'ssl16', 'ssl25', 'ssl26', 'ssl27'], '0.14'],
    ['Security headers', 41.2, ['web1', 'web2'], '0.12'], ['security.txt', 46.3, ['web5'], '0.13'], ['Deprecated technology', 97.8, ['atr1'], '0.15'],
    ['SPF', 92.4, ['spf2', 'spf3', 'spf4', 'spf5', 'spf6', 'spf10', 'spf11', 'spf13'], '1.4'], ['DKIM', 81.5, ['dkim11', 'dkim12', 'dkim13', 'dkim16'], '1.4'],
    ['DMARC', 88.0, ['dmarc2', 'dmarc3', 'dmarc12', 'dmarc9', 'dmarc24'], '1.4'], ['DNSSEC', 21.4, ['dns10', 'dns11', 'dns12', 'dns13'], '2.6'],
    ['DNS hygiene', 98.6, ['dns1', 'dns5', 'dns6', 'dns7', 'dns8', 'dns9'], '2.15'],
  ];
  // Recommended practices (level recommended): shown in compliance views, never part of the policy verdict. [practice, tags, clause, % passing, work item].
  const recPractices = [
    ['Lookalikes defensively registered', ['dns2'], 'DSD-G DNS 1.3', 34.0, '2.7'], ['Live third-party lookalikes referred to CCCS', ['dns3'], 'DSD-G DNS 1.3', 88.9, '2.7'],
    ['Unused registrations reviewed', ['dns4'], 'DSD-G DNS 1.4', 72.5, '2.20'], ['security.txt valid and in date', ['web6'], 'DSD-G Web 4.5', 81.0, '0.13'],
    ['Reversed-acronym alias domain', ['email1'], 'DSD-G Email 2.5', 50.0, '2.21'], ['Alias domains with MX, SPF, DKIM and DMARC', ['email2'], 'DSD-G Email 2.5, 1.3', 0, '2.21'],
  ];
  const changes = [
    ['New candidate', 'stats-beta.hc-sc.gc.ca', 'CT log · candidate', '2 h', 'st-info', 'i-info', '2.2'],
    ['Weekly discovery finished', 'Health Canada · 4 apexes', '3 new candidates · run R-0412', '2 d', 'st-info', 'i-info', '2.1'],
    ['Roadmap step reached', 'maps.hc-sc.gc.ca', 'Web: Enforce → Harden', '2 d', 'st-pass', 'i-check', '1.8'],
    ['Port seen open', '198.51.100.24', '3389/tcp RDP · passive service dataset', '1 d', 'st-fail', 'i-warn', '2.8'],
    ['Dangling A record', 'files.hc-sc.gc.ca', 'A 203.0.113.88 in a released cloud range · dns7', '1 d', 'st-fail', 'i-warn', '2.15'],
    ['Regression: HSTS removed', 'grants.hc-sc.gc.ca', 'Web: Enforce → Deploy', '1 d', 'st-fail', 'i-warn', '2.5'],
    ['Component change', 'forms.hc-sc.gc.ca', 'PHP 8.1.12 detected (runs_component)', '4 d', 'st-unknown', 'i-circle', '1.9'],
    ['Untrusted-CA certificate', 'booking.hc-sc.gc.ca', 'issuer O=Example Untrusted Authority Ltd · UCA-0001', '9 d', 'st-fail', 'i-warn', '2.25'],
  ];

  const months = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const trend = [
    { name: 'Fully web-compliant', color: 'var(--chart-1)', values: [66.2, 67.0, 67.9, 69.1, 70.0, 71.3, 72.4, 73.6, 74.9, 76.0, 77.3, 78.4] },
    { name: 'Fully email-compliant', color: 'var(--chart-3)', values: [58.0, 59.1, 60.4, 61.2, 62.8, 64.1, 65.3, 66.6, 67.9, 69.0, 70.2, 71.2] },
  ];
  const gc = { total: 21486, public: 18902, internal: 2584, web: [1203, 1688, 1749, 16846], mail: [1611, 2390, 2187, 15298] };

  // [name, web%, email%, webMix[4], mailMix[4], https, hsts, tls, spf, dkim, dmarc, exposure, crit, mttr (median), sla, trend(web%), tags, agentOfParliament?]
  const depts = [
    ['Health Canada', 72.8, 66.4, [3, 8, 16, 73], [5, 11, 18, 66], 94.1, 89.3, 91.7, 92.4, 81.5, 88.0, 62, 3, 2.1, 91, [68, 69, 70, 71, 72, 72.8], ['CVD enrolled']],
    ['Public Health Agency of Canada', 70.1, 61.0, [4, 9, 17, 70], [6, 13, 20, 61], 92.0, 85.4, 90.2, 88.8, 77.0, 82.1, 58, 2, 2.8, 88, [65, 66, 67, 68, 69, 70.1], []],
    ['Canada Revenue Agency', 91.6, 88.2, [1, 2, 5, 92], [2, 4, 6, 88], 97.8, 96.2, 95.9, 98.1, 92.4, 95.0, 31, 1, 1.4, 97, [89, 90, 90.5, 91, 91.3, 91.6], ['CVD enrolled']],
    ['Employment and Social Development Canada', 79.4, 74.0, [3, 6, 12, 79], [4, 9, 13, 74], 93.5, 90.1, 92.6, 94.0, 84.2, 86.7, 49, 4, 3.0, 86, [75, 76, 77, 78, 79, 79.4], ['CVD enrolled']],
    ['Immigration, Refugees and Citizenship Canada', 66.3, 58.7, [5, 10, 19, 66], [7, 14, 20, 59], 89.7, 84.0, 87.5, 90.3, 75.9, 79.4, 71, 9, 4.6, 78, [61, 62, 63, 64.5, 65.5, 66.3], []],
    ['Transport Canada', 58.9, 49.5, [7, 13, 21, 59], [10, 17, 24, 49], 86.2, 78.8, 83.4, 85.0, 70.1, 72.5, 77, 14, 5.2, 74, [54, 55, 56, 57, 58, 58.9], ['onboarding']],
    ['Environment and Climate Change Canada', 69.0, 60.2, [4, 10, 17, 69], [6, 14, 20, 60], 90.8, 86.7, 88.9, 91.2, 79.3, 80.6, 56, 6, 3.7, 82, [64, 65, 66, 67, 68, 69], []],
    ['Fisheries and Oceans Canada', 55.4, 47.1, [8, 14, 23, 55], [11, 18, 24, 47], 84.5, 76.3, 80.1, 83.9, 68.0, 70.2, 81, 17, 6.1, 69, [51, 52, 53, 54, 55, 55.4], ['onboarding']],
    ['Natural Resources Canada', 63.2, 56.0, [6, 11, 20, 63], [8, 15, 21, 56], 88.1, 82.0, 85.6, 87.7, 74.4, 76.9, 66, 11, 4.4, 79, [59, 60, 61, 62, 62.7, 63.2], []],
    ['Statistics Canada', 89.9, 86.5, [1, 3, 6, 90], [2, 4, 8, 86], 96.4, 94.8, 95.1, 96.0, 90.7, 93.3, 28, 0, 1.2, 98, [87, 88, 88.6, 89, 89.5, 89.9], ['CVD enrolled']],
    ['Innovation, Science and Economic Development Canada', 74.5, 67.8, [3, 8, 14, 75], [5, 11, 16, 68], 91.9, 87.5, 90.0, 92.8, 80.2, 84.4, 54, 8, 3.3, 84, [70, 71, 72, 73, 74, 74.5], []],
    ['Public Services and Procurement Canada', 77.0, 71.3, [3, 7, 13, 77], [4, 10, 15, 71], 93.0, 88.6, 91.4, 93.9, 83.0, 87.2, 47, 7, 2.9, 87, [73, 74, 75, 76, 76.5, 77], ['CVD enrolled']],
    ['Global Affairs Canada', 60.8, 52.4, [6, 12, 21, 61], [9, 16, 23, 52], 87.4, 80.9, 84.7, 86.6, 72.8, 75.1, 74, 13, 5.0, 73, [56, 57, 58, 59, 60, 60.8], []],
    ['Agriculture and Agri-Food Canada', 57.7, 48.8, [7, 13, 22, 58], [10, 17, 24, 49], 85.9, 79.2, 82.3, 84.1, 69.5, 71.8, 79, 15, 5.8, 71, [53, 54, 55, 56, 57, 57.7], ['onboarding']],
    ['Veterans Affairs Canada', 76.2, 70.0, [3, 7, 14, 76], [5, 10, 15, 70], 92.7, 88.1, 90.9, 93.4, 82.6, 85.9, 51, 5, 3.1, 85, [72, 73, 74, 75, 75.7, 76.2], []],
    // Agents of Parliament (index 17 = true): included and labelled on every scorecard and report (PSD 6.4.3).
    ['Office of the Privacy Commissioner of Canada', 84.0, 79.1, [2, 5, 9, 84], [3, 7, 11, 79], 95.0, 91.2, 93.0, 94.4, 86.0, 89.0, 34, 0, 1.9, 92, [80, 81, 82, 83, 83.5, 84], [], true],
    ['Office of the Auditor General of Canada', 87.5, 81.3, [1, 4, 8, 87], [3, 6, 10, 81], 96.1, 92.8, 94.0, 95.2, 87.3, 90.5, 29, 1, 1.6, 94, [84, 85, 86, 86.5, 87, 87.5], [], true],
  ];
  const aopBadge = (d) => (d[17] ? ' <span class="badge" title="Agent of Parliament: outside PSD 4.3.1 monitoring (PSD 6.4.3); included and labelled">Agent of Parliament</span>' : '');
  // Finding counts by type per department, from the 5.1 rollup (sample values derived from each row so they stay consistent).
  const TYPE_COLS = [['Takeovers', 'dns5/dns6', '1.1'], ['Dangling >24 h', '2.16', '2.16'], ['Lookalikes, live MX', 'dns3', '2.7'], ['Mgmt interfaces', 'sys1', '2.10'], ['Printers', 'prn1', '2.23'], ['RA portals, KEV', 'ra2', '2.24'], ['Untrusted CA', '2.25', '2.25'], ['Leaked credentials', '2.9*', '2.9'], ['Deprecated tech', 'atr1', '0.15'], ['Accepted', 'own column', '4.3']];
  const typeCounts = (d) => { const c = d[12], x = d[11]; return [Math.round(c / 4), Math.round(c / 5), Math.round(x / 30), Math.round(c / 3), Math.round(c / 7), Math.round(c / 6), untrustedByDept[d[0]] || 0, Math.round(x / 9), Math.round(x / 20), Math.round(x / 6)]; };
  // Coverage columns (1.5): [% owner and criticality set, % candidates unreviewed].
  const coverage = (d) => [Math.round(d[1] * 0.9 + 8), Math.max(2, Math.round((100 - d[1]) / 3))];
  const advisories = [
    ['AL26-026', 'PHP', '< 8.2.20', 19, 64, 58, '14 Nov 2026'],
    ['AV26-311 (sample)', 'Citrix NetScaler ADC', '< 14.1-29.72', 7, 12, 83, '21 Nov 2026'],
    ['AV26-298 (sample)', 'Microsoft Exchange Server', '2019 CU14', 4, 6, 33, '7 Nov 2026'],
    ['AV26-275 (sample)', 'Fortinet FortiOS', '< 7.4.3', 11, 19, 74, '29 Oct 2026'],
  ];
  // GC-wide component inventory sample: [department, domain, product, version, owner, criticality, reachability, last seen]
  const gcComponents = [
    ['Health Canada', 'forms.hc-sc.gc.ca', 'PHP', '8.1.12', 'M. Tremblay', 1, 'public', '30 Nov'],
    ['Health Canada', 'news.hc-sc.gc.ca', 'PHP', '8.2.7', 'Web Services', 3, 'public', '30 Nov'],
    ['Health Canada', 'dev-portal.hc-sc.gc.ca', 'PHP', '8.2.7', '', 3, 'public', '30 Nov'],
    ['Transport Canada', 'permits.tc.gc.ca', 'PHP', '7.4.33', 'Digital Services', 2, 'public', '29 Nov'],
    ['Fisheries and Oceans Canada', 'charts.dfo-mpo.gc.ca', 'PHP', 'version unknown', '', 3, 'public', '30 Nov'],
    ['Global Affairs Canada', 'travel-intranet.international.gc.ca', 'PHP', '8.3.1', 'IM/IT', 2, 'internal', '30 Nov'],
    ['Statistics Canada', 'www150.statcan.gc.ca', 'nginx', '1.25.4', 'Web Ops', 1, 'public', '30 Nov'],
    ['Health Canada', 'legacy-cms.hc-sc.gc.ca', 'nginx', '1.18.0', 'K. Nguyen', 4, 'public', '30 Nov'],
    ['Health Canada', 'api.hc-sc.gc.ca', 'nginx', 'version unknown', 'M. Tremblay', 1, 'public', '30 Nov'],
    ['Natural Resources Canada', 'maps.nrcan.gc.ca', 'nginx', '1.22.1', 'GeoServices', 2, 'public', '28 Nov'],
    ['Canada Revenue Agency', 'apps.cra-arc.gc.ca', 'Apache httpd', '2.4.62', 'Web Ops', 1, 'public', '30 Nov'],
    ['Health Canada', 'www.hc-sc.gc.ca', 'Drupal', '10.2', 'Web Services', 1, 'public', '30 Nov'],
  ];
  const scanners = [
    ['domain-dispatcher', 'cron 20:00', 'scans.requests', 'ok', '30 Nov 20:00', 0, '—', ''],
    ['dns-scanner ×3', 'NATS', 'scans.dns_scanner_results', 'ok', 'live', 2, '412', ''],
    ['dns-processor', 'NATS', 'dns · domains · reachability · gc-compliance findings', 'ok', 'live', 0, '96', '1.2'],
    ['web-scanner ×10', 'NATS', 'scans.web_scanner_results', 'degraded', 'live', 27, '1,434', ''],
    ['web-processor', 'NATS', 'webScan · webPhase · domainAssets(component)', 'ok', 'live', 0, '0', '1.9'],
    ['subdomain-takeover', 'NATS', 'scans.findings.subdomain-takeover', 'ok', 'live', 0, '0', ''],
    ['findings-processor', 'NATS', 'findings · findings.events.*', 'ok', 'live', 0, '0', '1.1'],
    ['finding-enrichment', 'NATS + nightly', 'NVD · KEV · EPSS → riskScore', 'ok', '1 Dec 02:00', 0, '0', '3.1'],
    ['auto-tagger', 'NATS', 'system tags (tagRules)', 'ok', 'live', 0, '0', '1.10'],
    ['domain-discovery', 'cron Sun 02:00', 'scans.discovery (per org) → candidates', 'ok', '29 Nov 02:00', 0, '—', '2.1'],
    ['ct-monitor', 'stream', 'candidates (CT logs)', 'ok', 'live', 0, '—', '2.2'],
    ['summaries', 'cron 08:00', 'organizationSummaries · chartSummaries · phase mix', 'ok', '1 Dec 08:00', 0, '—', '1.5'],
    ['detect-decay', 'cron 09:00', 'GC Notify · changes.*', 'ok', '1 Dec 09:00', 0, '—', ''],
    ['dmarc-report', 'cron 19:40', 'dmarcSummaries', 'ok', '30 Nov 19:40', 0, '—', ''],
    ['cvd-enrollment', 'cron 03:00', 'HackerOne scope + reports', 'ok', '1 Dec 03:00', 0, '—', '4.5'],
    ['domain-cleanup', 'cron 19:30', 'removes NXDOMAIN / unclaimed', 'suspended', '—', 0, '—', '0.6'],
  ];
  const flags = [
    ['exposures-v1', 'Inside users + 3 pilot orgs', true],
    ['exec-view', 'gc_viewer, super_admin', true],
    ['compliance-roadmap', 'All signed-in users', true],
    ['component-inventory', 'Inside users + 3 pilot orgs', true],
    ['department-exec-mode', 'Affiliations with an exec flag', false],
    ['leaked-credentials', 'None (awaiting PIA)', false],
  ];
  const audit = [
    ['Added untrusted CA', 'UCA-0002 · list v7', 'by J. Lavoie', '09:31'],
    ['Granted gc_viewer', 'p.leblanc@tbs-sct.gc.ca', 'by J. Lavoie', '09:12'],
    ['Exported patch list', 'PHP < 8.2.20 · GC-wide', 'by p.leblanc', '08:55'],
    ['Updated SLA policy', 'Transport Canada', 'by org admin', '08:47'],
    ['Merged tags', '"prod", "Production" → environment: production', 'by J. Lavoie', 'Yesterday'],
  ];
  const tagCatalogue = [
    ['environment', 'production, staging, development', 'operator', true, 4210],
    ['service', 'public website, web application, API, mail, DNS only', 'operator', true, 3876],
    ['hosting', 'Azure, AWS, Akamai, on-premises, SSC data centre', 'system + operator', true, 9120],
    ['technology', 'PHP, nginx, Drupal, IIS… (from component inventory)', 'system only', false, 11402],
    ['program', 'CVD enrolled, onboarding', 'system + operator', true, 1290],
    ['lifecycle', 'new, decommissioning, legacy', 'operator', true, 812],
    ['status', 'nxdomain, blocked, wildcard, scan pending', 'system only', false, 1544],
  ];
  const tagRules = [
    ['cname-azure', 'CNAME matches *.azurewebsites.net', 'hosting: Azure', 'v3'],
    ['php-header', 'X-Powered-By contains PHP', 'technology: PHP', 'v2'],
    ['nxdomain', 'DNS rcode NXDOMAIN', 'status: nxdomain', 'v1'],
    ['cvd', 'Domain in HackerOne scope', 'program: CVD enrolled', 'v1'],
  ];

  // DMARC aggregate data per domain (dmarcSummaries, 30 days): [pass %, SPF aligned %, DKIM aligned %, messages, published policy].
  const dmarcStats = {
    'www.hc-sc.gc.ca': [99.2, 99.4, 98.8, 412880, 'p=reject; pct=100'],
    'booking.hc-sc.gc.ca': [91.6, 97.1, 83.9, 58210, 'p=none'],
    'forms.hc-sc.gc.ca': [72.4, 70.8, 61.2, 21940, 'p=none'],
    'api.hc-sc.gc.ca': [98.7, 99.0, 98.1, 9312, 'p=quarantine; pct=100'],
    'library.hc-sc.gc.ca': [97.9, 98.6, 97.0, 3104, 'p=reject; pct=100'],
    'legacy-cms.hc-sc.gc.ca': [84.0, 93.5, 71.2, 1876, 'p=none'],
    'intranet.hc-sc.gc.ca': [99.6, 99.8, 99.5, 120544, 'p=reject; pct=100'],
    'news.hc-sc.gc.ca': [98.9, 99.1, 98.4, 64022, 'p=reject; pct=100'],
    'grants.hc-sc.gc.ca': [null, null, null, 0, 'no record'],
  };
  // Sending sources for the per-domain report: [source, host / IP, share of volume, SPF, DKIM, DMARC, disposition].
  const dmarcSources = [
    ['Microsoft 365', 'protection.outlook.com', 0.71, 'pass', 'pass', 'pass', 'none'],
    ['GC Notify', 'amazonses.com', 0.18, 'pass', 'pass', 'pass', 'none'],
    ['SSC mail relay', '198.51.100.40', 0.08, 'pass', 'fail', 'pass', 'none'],
    ['Marketing platform (unregistered)', 'mta-out.sendgrid.net', 0.02, 'fail', 'pass', 'fail', 'quarantine'],
    ['Unknown sender', '185.220.101.7', 0.01, 'fail', 'fail', 'fail', 'reject'],
  ];
  const dmarcFailReasons = [['SPF not aligned (envelope domain differs)', 0.44], ['DKIM signature missing', 0.31], ['DKIM key uses invalid crypto (dkim11)', 0.15], ['Both fail, unknown sender', 0.10]];

  // Validation (0.5 rescans, 4.1 evidence): rescans = [domain, scanType, requested by, requested, status].
  const rescans = [
    ['forms.hc-sc.gc.ca', 'WEB', 'M. Tremblay', '2 min ago', 'running'],
    ['forms.hc-sc.gc.ca', 'DNS', 'M. Tremblay', '2 min ago', 'queued'],
    ['grants.hc-sc.gc.ca', 'DNS', 'J. Roy', '14 min ago', 'done'],
    ['api.hc-sc.gc.ca', 'WEB', 'M. Tremblay', '1 h ago', 'done'],
    ['library.hc-sc.gc.ca', 'WEB', 'J. Roy', 'Yesterday', 'done'],
  ];
  // [finding, requested by, sent to, requested, state]
  const validationRequests = [
    ['F-10350', 'A. Singh', 'Security lead (Health Canada)', '28 Nov', 'Awaiting department'],
    ['F-10463', 'Tracker (new exposure)', 'Security lead (Health Canada)', '24 Nov', 'SSC scan scheduled'],
    ['F-10448', 'M. Tremblay', 'Web Services', '29 Nov', 'Awaiting department'],
  ];
  // [finding, source, result, evidence, tested, recorded by, Protected B reference only]
  const validationEvidence = [
    ['F-10477', 'department', 'confirmed', 'Retest notes (attached, unclassified)', '28 Nov', 'M. Tremblay', false],
    ['F-10463', 'ssc', 'confirmed', 'SSC VA scan · report SSC-VA-2026-1187 · 25 Nov', '25 Nov', 'A. Singh', true],
    ['F-10455', 'hackerone', 'confirmed', 'H1 #2451903 (triaged)', '22 Nov', 'cvd-enrollment', false],
    ['F-10371', 'department', 'fixed', 'Load balancer config change CHG0041827', '27 Nov', 'J. Roy', false],
    ['F-10388', 'cccs', 'not-reproducible', 'CCCS assessment · report CCCS-TA-26-0419 · 12 Nov', '12 Nov', 'J. Roy', true],
  ];

  // Reports (5.3, 5.4): schedules = [report, scope / split, cadence, recipients, next run]; history = [report, period, by, generated, format].
  const reportSchedules = [
    ['Org report pack', 'Health Canada · split by environment', 'Monthly, 1st 08:00', 'IT security team (4)', '1 Jan 2027'],
    ['Exposure CSV', 'Saved view: Critical + KEV', 'Weekly, Mon 07:00', 'M. Tremblay', '7 Dec 2026'],
    ['RCP evidence pack', 'Health Canada · fiscal year', 'Quarterly', 'CSO office', '1 Jan 2027'],
  ];
  const reportHistory = [
    ['Org report pack (PDF)', 'November 2026', 'Scheduled', '1 Dec 08:02', 'PDF'],
    ['Domain statuses (CSV)', 'Snapshot', 'J. Roy', '30 Nov 16:40', 'CSV'],
    ['RCP evidence pack', 'Q2 2026–27', 'A. Singh', '3 Oct 10:15', 'PDF + CSV'],
  ];
  // Org report preview split by a tag category: [tag value, domains, web full %, email full %, open threat exposures].
  const tagSplit = {
    environment: [['production', 961, 74.1, 68.0, 27], ['staging', 88, 52.3, 40.9, 6], ['development', 53, 31.8, 22.6, 5], ['untagged', 182, 61.0, 57.1, 9]],
    service: [['public website', 512, 81.4, 74.2, 11], ['web application', 287, 63.1, 55.4, 21], ['API', 96, 70.8, 66.7, 6], ['mail', 44, 0, 79.5, 1], ['untagged', 345, 66.4, 60.3, 8]],
    hosting: [['Akamai', 402, 88.6, 80.1, 4], ['Azure', 311, 69.2, 61.4, 15], ['on-premises', 266, 57.9, 52.6, 19], ['SSC data centre', 182, 71.4, 69.2, 5], ['untagged', 123, 49.6, 44.7, 4]],
    lifecycle: [['legacy', 74, 41.9, 37.8, 9], ['decommissioning', 31, 22.6, 29.0, 6], ['new', 58, 60.3, 46.6, 3], ['untagged', 1121, 76.2, 70.1, 29]],
  };

  // Org settings (op-settings): users = [name, email, role, risk authority, last login].
  const orgUsers = [
    ['A. Singh', 'a.singh@hc-sc.gc.ca', 'admin', true, 'Today'],
    ['M. Tremblay', 'm.tremblay@hc-sc.gc.ca', 'user', false, 'Today'],
    ['J. Roy', 'j.roy@hc-sc.gc.ca', 'user', false, 'Yesterday'],
    ['K. Nguyen', 'k.nguyen@hc-sc.gc.ca', 'owner', true, '26 Nov'],
    ['Web Services (shared)', 'web-services@hc-sc.gc.ca', 'user', false, '12 Nov'],
  ];
  const operatorTags = [['environment', 'production', 961], ['environment', 'staging', 88], ['environment', 'development', 53], ['service', 'public website', 512], ['service', 'web application', 287], ['hosting', 'on-premises', 266], ['lifecycle', 'legacy', 74], ['lifecycle', 'decommissioning', 31]];
  // [class, GC baseline, department value]
  const slaPolicy = [['Critical', '48 h', '48 h'], ['High', '14 d', '14 d'], ['Medium', '30 d', '45 d'], ['Low', '90 d', '90 d']];
  const apiTokens = [['ServiceNow sync', 'findings:read, findings:write', 'A. Singh', '2 Sep 2026', '2 Mar 2027', 'Today'], ['SIEM export', 'findings:read', 'K. Nguyen', '14 Jun 2026', '14 Dec 2026', '1 h ago']];
  const webhooks = [['https://hooks.hc-sc.gc.ca/tracker', 'findings.events.created, findings.events.sla_breach', 'ok', '2 h ago'], ['https://teams.hc-sc.gc.ca/webhook/…', 'changes.*', 'failing', '3 d ago']];

  // Exec · Policy compliance (3.4): [area, clause, requirement, % compliant, guidance tags (required level only), work item].
  const policyReqs = [
    ['Web', 'DSD-G Web 1.1', 'HTTPS only, enforced', 94.4, ['https3', 'https6', 'https7', 'https8'], '1.6'],
    ['Web', 'DSD-G Web 1.2', 'HSTS set; HTTP redirects to the same host', 88.1, ['https9', 'https14'], '1.6'],
    ['Web', 'DSD-G Web 1.3', 'Valid certificate that follows the GC recommendations', 95.6, ['ssl2', 'ssl10', 'ssl11', 'ssl16', 'ssl25'], '1.6'],
    ['Web', 'DSD-G Web 1.4–1.6', 'TLS 1.2+ with approved ciphers and curves (ITSP.40.062)', 81.6, ['ssl24', 'ssl6', 'ssl17', 'ssl3', 'ssl4'], '1.6'],
    ['Web', 'DSD-G Web 1.4.2, PKI 4.1', 'Certificate keys and chain signatures meet ITSP.40.111', 97.0, ['ssl26', 'ssl27'], '0.14'],
    ['Web', 'DSD-G Web 2.4', 'Security response headers (CSP, frame protection)', 41.2, ['web1', 'web2'], '0.12'],
    ['Web', 'DSD-G Web 3.1.2–3.1.3', 'High-availability services behind approved DoS protection', 86.4, ['web3', 'web4'], '2.22'],
    ['Web', 'DSD-G Web 4.5', 'security.txt names where to report vulnerabilities', 46.3, ['web5'], '0.13'],
    ['Email', 'DSD-G Email 1.3.1', 'DMARC published with an RUA address', 90.8, ['dmarc2', 'dmarc3', 'dmarc12'], '1.6'],
    ['Email', 'DSD-G Email 1.3.3', 'SPF published and valid', 92.0, ['spf2', 'spf4', 'spf5', 'spf11', 'spf13'], '1.6'],
    ['Email', 'DSD-G Email 1.3.4', 'RUA includes dmarc@cyber.gc.ca', 89.5, ['dmarc24'], '1.6'],
    ['Email', 'DSD-G Email 1.3.5', 'DKIM keys and records valid', 84.7, ['dkim11', 'dkim12', 'dkim13', 'dkim16'], '1.6'],
    ['DNS', 'DSD-G DNS 1.1', 'Names recorded in the Central Domain Registry Service', 93.8, ['dns1'], '2.1'],
    ['DNS', 'DSD-G DNS 2.2', 'Records point to valid, active GC resources', 99.1, ['dns5', 'dns6', 'dns7', 'dns8'], '1.1'],
    ['DNS', 'DSD-G DNS 2.5', 'No stale SRV records', 98.2, ['dns9'], '2.17'],
    ['DNS', 'DSD-G DNS 3.1.3, 3.1.7, 4.3', 'Zones DNSSEC-signed with approved algorithms', 21.4, ['dns10', 'dns11', 'dns12', 'dns13'], '2.18'],
    ['Sys', 'DSD-G Sys 4.1.2', 'No management interfaces exposed to the Internet', 97.4, ['sys1'], '2.10'],
    ['Sys', 'DSD-G Sys 1.2', 'No end-of-life software visible', 91.3, ['sys2'], '2.8'],
    ['Other', 'DSD-H, DSD-G AppHost 2.1', 'No deprecated GC technology', 97.8, ['atr1'], '0.15'],
    ['Other', 'DSD-G Print 4.1.8', 'No printers reachable from the Internet', 99.7, ['prn1'], '2.23'],
    ['Other', 'DSD-G RA 1.1, 2.1, 3.3', 'Remote-access portals patched, TLS per ITSP.40.062', 88.0, ['ra1', 'ra2'], '2.24'],
  ];
  // CCCS-only recommendations (2.6): recommended level, never the policy verdict. [guidance, source, % adopted].
  const cccsRecs = [['MTA-STS published', 'CCCS ITSP.40.065', 12.9], ['DANE/TLSA for mail', 'CCCS ITSP.40.062', 3.1]];

  // Exec · Reports: [pack, scope / grouping, period, generated by, generated, format].
  const gcReportHistory = [
    ['Briefing pack', 'Government of Canada · grouped by program tag', 'November 2026', 'Monthly snapshot', '1 Dec 08:10', 'PDF'],
    ['Briefing pack', 'PSD departments', 'Q2 2026–27', 'p.leblanc', '6 Oct 14:22', 'PDF + CSV'],
    ['Department scorecards', 'All verified', 'November 2026', 'Monthly snapshot', '1 Dec 08:10', 'CSV'],
    ['Advisory impact', 'AL26-026 · PHP < 8.2.20', 'As of 20 Nov', 'p.leblanc', '20 Nov 09:03', 'PDF'],
  ];

  // Admin · Organizations (0.10: no sector or zone): [name, acronym, verified, domains, policies, Agent of Parliament].
  const orgs = [
    ['Health Canada', 'HC', true, 1284, 'PSD · PGS', false],
    ['Public Health Agency of Canada', 'PHAC', true, 412, 'PSD · PGS', false],
    ['Canada Revenue Agency', 'CRA', true, 966, 'PSD · PGS', false],
    ['Transport Canada', 'TC', true, 538, 'PSD · PGS', false],
    ['Statistics Canada', 'StatCan', true, 301, 'PSD · PGS', false],
    ['Office of the Privacy Commissioner of Canada', 'OPC', true, 22, 'PGS', true],
    ['Office of the Auditor General of Canada', 'OAG', true, 17, 'PGS', true],
    ['Canadian Dairy Commission', 'CDC', false, 6, '—', false],
  ];
  // Admin · Users & roles: [user, organization, role, risk authority, gc_viewer granted by].
  const platformUsers = [
    ['p.leblanc@tbs-sct.gc.ca', 'Treasury Board of Canada Secretariat', 'gc_viewer', false, 'J. Lavoie · 1 Dec 09:12'],
    ['j.lavoie@tbs-sct.gc.ca', 'Tracker platform', 'super_admin', false, ''],
    ['a.singh@hc-sc.gc.ca', 'Health Canada', 'admin', true, ''],
    ['k.nguyen@hc-sc.gc.ca', 'Health Canada', 'owner', true, ''],
    ['m.tremblay@hc-sc.gc.ca', 'Health Canada · Public Health Agency of Canada', 'user', false, ''],
    ['r.chen@tc.gc.ca', 'Transport Canada', 'admin', false, ''],
  ];
  // Admin · Data sources (2.11, 3.1, 4.5): [source, kind, schedule, last ingest, status, records].
  const sources = [
    ['HackerOne', 'CVD reports (enrolled orgs)', 'cron 03:00', '1 Dec 03:00', 'ok', '41 open reports'],
    ['NVD', 'CVE records', 'nightly 02:00', '1 Dec 02:04', 'ok', '268,114 CVEs'],
    ['CISA KEV', 'Known exploited vulnerabilities', 'nightly 02:00', '1 Dec 02:01', 'ok', '1,402 entries'],
    ['EPSS', 'Exploit prediction scores', 'nightly 02:00', '1 Dec 02:06', 'ok', 'scores dated 30 Nov'],
    ['CCCS public advisories', 'Alerts and advisories (cyber.gc.ca)', 'hourly', '1 Dec 09:00', 'ok', '4 active'],
    ['CCCS findings', 'Partner extract', '—', '—', 'none', 'No agreement'],
    ['SSC findings', 'Partner extract', '—', '—', 'none', 'Extract not agreed'],
  ];
  // sourceAgreements: [partner, agreement reference, classification allowed, data scope, review date, status].
  const sourceAgreements = [
    ['CCCS', '—', 'Unclassified only', 'Hostname, finding type, severity, date (proposed)', '—', 'No agreement'],
    ['SSC', 'Draft MOU-SSC-TBS-2026-04 (sample)', 'Unclassified only', 'Hostname, finding type, severity, date', 'Mar 2027', 'Extract not agreed'],
  ];
  // Admin · False positives (1.1): [detector, category, FPs 30 d, findings 30 d, sample evidence].
  const fpByDetector = [
    ['cve-matcher', 'threat', 31, 412, 'nginx "version unknown" matched to CVE-2021-23017'],
    ['subdomain-takeover', 'threat', 4, 19, 'CNAME to Azure Front Door profile still provisioned'],
    ['web-processor', 'gc', 18, 2210, 'https9 on redirect-only host (www → apex)'],
    ['dns-processor', 'gc', 9, 1804, 'spf2 on parked domain with "v=spf1 -all"'],
    ['lookalike-scanner', 'threat', 12, 37, 'Registered by the department (defensive registration)'],
    ['mgmt-interface-detector', 'gc', 3, 58, 'sys1 on a login page that only GC networks can reach'],
  ];
  // Admin · Audit log: [time, actor, action, resource, org].
  const auditLog = [
    ['1 Dec 09:31', 'J. Lavoie', 'untrusted_ca.create', 'UCA-0002 · Sample Registry Trust Co (sample) · list v7 · re-match job queued', 'GC'],
    ['1 Dec 09:12', 'J. Lavoie', 'role.grant', 'gc_viewer → p.leblanc@tbs-sct.gc.ca', 'TBS'],
    ['1 Dec 08:55', 'p.leblanc', 'export.patch_list', 'PHP < 8.2.20 · GC-wide · 19 departments', 'GC'],
    ['1 Dec 08:47', 'r.chen', 'sla_policy.update', 'Medium 30 d → 45 d', 'Transport Canada'],
    ['1 Dec 08:10', 'system', 'report.generate', 'Briefing pack · November 2026', 'GC'],
    ['30 Nov 16:40', 'J. Roy', 'export.csv', 'Domain statuses', 'Health Canada'],
    ['30 Nov 15:02', 'K. Nguyen', 'acceptance.approve', 'F-10297 · expires 14 May 2027', 'Health Canada'],
    ['30 Nov 11:31', 'J. Lavoie', 'tag.merge', '"prod", "Production" → environment: production', 'GC'],
    ['29 Nov 10:05', 'A. Singh', 'finding.view_sensitive', 'F-10455 (HackerOne report)', 'Health Canada'],
    ['28 Nov 14:20', 'K. Nguyen', 'role.grant', 'riskAuthority → a.singh@hc-sc.gc.ca (granted by owner)', 'Health Canada'],
    ['27 Nov 09:44', 'J. Lavoie', 'flag.update', 'component-inventory: + 3 pilot orgs', 'GC'],
  ];
  // Admin · TBS review queue (1.3, 4.3): [kind, finding or domain, department, requested by, reason, submitted, effect once approved].
  const tbsQueue = [
    ['False positive', 'F-10339 · spf2 · covid-archive.hc-sc.gc.ca', 'Health Canada', 'A. Singh (org admin)', 'Parked domain publishes "v=spf1 -all"; the check read a stale record.', '1 Dec', 'Leaves the email compliance count'],
    ['Risk acceptance', 'F-10409 · atr1 · legacy-cms.hc-sc.gc.ca', 'Health Canada', 'K. Nguyen (risk authority)', 'Site is decommissioned in Q1 2027. Expires 30 Jun 2027.', '28 Nov', 'Counted in the accepted column, not as a gap'],
    ['Reachability override', 'jira.hc-sc.gc.ca → internal', 'Health Canada', 'A. Singh (org admin)', 'Resolves publicly but is firewalled to GC networks.', '26 Nov', 'Leaves public-only KPIs'],
    ['Compensating control', 'permits.tc.gc.ca · WAF', 'Transport Canada', 'r.chen (org admin)', 'Cloud WAF in front of the PHP 7.4 application.', '25 Nov', 'Lowers the risk score (3.2)'],
    ['False positive', 'F-20117 · https9 · redirect.dfo-mpo.gc.ca', 'Fisheries and Oceans Canada', 'org admin', 'Redirect-only host; HSTS set on the target.', '22 Nov', 'Leaves the web compliance count'],
  ];
  // Operator · Advisories (3.3): the org's view of each advisory. [advisory, product, range, affected domains here, remediated %].
  const orgAdvisories = [['AL26-026', 'PHP', '< 8.2.20', ['forms.hc-sc.gc.ca', 'news.hc-sc.gc.ca', 'dev-portal.hc-sc.gc.ca'], 33], ['AV26-311 (sample)', 'Citrix NetScaler ADC', '< 14.1-29.72', [], 100]];
  const banner = { sev: 'warn', en: 'CCCS alert AL26-026: PHP versions before 8.2.20 are affected. Check the patch list for your domains.', fr: 'Alerte AL26-026 du CCC : les versions de PHP antérieures à 8.2.20 sont touchées. Consultez la liste des correctifs pour vos domaines.', start: '2026-11-14', end: '2026-12-14', link: 'https://www.cyber.gc.ca/en/alerts-advisories/al26-026' };
  // ───────── Helpers ─────────
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wi = (id) => id ? `<span class="wi">${id}</span>` : '';
  const sevBadge = (s) => `<span class="sev sev-${s}">${{ critical: 'CRIT', high: 'HIGH', medium: 'MED', low: 'LOW' }[s]}</span>`;
  const statusPill = (s) => {
    const m = { 'Open': ['st-fail', 'i-circle'], 'In progress': ['st-warn', 'i-clock'], 'Accepted': ['st-info', 'i-pause'], 'Resolved': ['st-pass', 'i-check'], 'False positive': ['st-unknown', 'i-x'] }[s] || ['st-unknown', 'i-circle'];
    return `<span class="pill ${m[0]}"><svg><use href="#${m[1]}"/></svg>${esc(s)}</span>`;
  };
  // Lifecycle (B1): only these count as open work; accepted and false positive leave the queue but stay visible.
  const isOpen = (e) => e.status === 'Open' || e.status === 'In progress';
  // Accepted or false positive on a gc-compliance finding: compliance numbers change only after TBS review (1.3).
  const tbsPill = (e) => e.tbs === 'pending' ? '<span class="pill st-warn" title="Compliance numbers change only after TBS review (1.3)"><svg><use href="#i-clock"/></svg>Pending TBS review</span>' : '';
  const restrictedBadge = (e) => isRestricted(e) ? '<span class="badge badge-restricted" title="Restricted type (Classification): org:sensitive, gc_viewer and super admins only; every view is audit-logged"><svg aria-hidden="true"><use href="#i-lock"/></svg>Restricted</span>' : '';
  const purgeBadge = (e) => e.purgeOverdue ? `<span class="pill st-fail" title="DSD-G DNS 2.3: purge within 24 hours. A flag on this finding (2.16), not a separate finding"><svg><use href="#i-clock"/></svg>Overdue: purge within 24 h</span>` : '';
  const gref = (e) => `<span class="mono muted mini" title="${esc((GUIDANCE[e.gtag] || {}).name || '')}">${esc(e.gtag)}</span>`;
  const ctlPill = (s) => ({ pass: '<span class="pill st-pass" title="Pass"><svg><use href="#i-check"/></svg><span class="sr-only">Pass</span></span>', fail: '<span class="pill st-fail" title="Fail"><svg><use href="#i-x"/></svg><span class="sr-only">Fail</span></span>', warn: '<span class="pill st-warn" title="Warning"><svg><use href="#i-warn"/></svg><span class="sr-only">Warning</span></span>', info: '<span class="pill st-info" title="Informational: neutral tag, raises no finding"><svg><use href="#i-info"/></svg>Info</span>' }[s] || '<span class="muted">—</span>');
  // Per-domain control value; keys not stored on a sample domain default to pass (DNSSEC defaults to not signed).
  const ctlOf = (d, k) => d.ctl[k] || d[k] || (k === 'dnssec' ? 'fail' : 'pass');
  const catBadge = (c) => c === 'gc' ? '<span class="badge cat-comp">GC compliance</span>' : '<span class="badge cat-threat">Threat exposure</span>';
  const reachPill = (r) => `<span class="pill reach-${r === 'internal' ? 'internal' : 'public'}">${r === 'internal' ? 'Internal' : 'Public'}</span>`;
  const stepBadge = (steps, i) => `<span class="badge" title="Step ${i + 1} of 4">${i + 1}/4 ${steps[i]}</span>`;
  const tagChip = (tg) => `<span class="tag ${tg.sys ? 'sys' : ''}" title="${tg.sys ? 'System tag (rule)' : 'Operator tag'}">${tg.sys ? '<svg><use href="#i-cog"/></svg>' : ''}<i>${esc(tg.cat)}:</i>${esc(tg.label)}</span>`;
  const tagsGrouped = (tags) => TAG_CATEGORIES.filter((c) => tags.some((x) => x.cat === c)).map((c) => tags.filter((x) => x.cat === c).map(tagChip).join('')).join('');
  const riskCell = (r) => `<span class="risk num">${r}<span class="risk-bar" aria-hidden="true"><span style="width:${r}%"></span></span></span>`;
  const intel = (e) => [e.kev ? '<span class="badge badge-kev">KEV</span>' : '', e.epss != null ? `<span class="badge">EPSS ${e.epss.toFixed(2)}</span>` : ''].filter(Boolean).join(' ') || '<span class="muted">—</span>';
  const domainLink = (name) => domainByName[name] ? `<a class="rowlink mono" href="#op-asset" data-asset="${esc(name)}">${esc(name)}</a>` : `<span class="mono">${esc(name)}</span>`;
  const stack = (mix, label) => `<div class="stack" role="img" aria-label="${esc(label)}: ${mix.map((v, i) => `${['Step 1', 'Step 2', 'Step 3', 'Step 4'][i]} ${v}%`).join(', ')}">${mix.map((v, i) => `<span class="s${i + 1}" style="width:${v}%" title="${v}%"></span>`).join('')}</div>`;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const crumbs = (...parts) => `<div class="crumbs">${parts.map((p) => `<span>${p}</span>`).join('›')}</div>`;
  const pageHead = (title, lede, actions = '') => {
    const lay = LAYOUT_PAGES.has(current);
    return `<div class="page-head"><div><h1>${title}</h1>${lay ? viewBadge() : ''}<p>${lede}</p></div>${actions || lay ? `<div class="actions">${actions}${lay ? viewToggle() : ''}</div>` : ''}</div>`;
  };
  const kpi = (label, value, unit, foot, target, w) => `<div class="kpi"><div class="kpi-label">${label} ${wi(w)}</div><div class="kpi-value">${value}<small>${unit}</small></div>${target ? `<div class="target"><span style="width:${value}%"></span><i style="left:${target}%"></i></div>` : ''}<div class="kpi-foot">${foot}</div></div>`;
  const panel = (title, body, { w = '', right = '', flush = false } = {}) => `<div class="panel"><div class="panel-head"><h2>${title}</h2>${w}${right ? `<div class="right">${right}</div>` : ''}</div>${flush ? body : `<div class="panel-body">${body}</div>`}</div>`;
  const toast = (msg) => { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 3200); };

  function stepper(steps, help, counts, total, current) {
    return `<div class="stepper">${steps.map((s, i) => `<div class="step ${i === steps.length - 1 ? 'final' : ''} ${current != null && i < current ? 'reached' : ''} ${current === i ? 'current' : ''}">
      <span class="n">${i + 1} · ${s}</span>
      ${counts ? `<span class="v">${counts[i].toLocaleString('en-CA')}</span><span class="d">${pct(counts[i], total)}% of domains</span>` : ''}
      <span class="d">${help[i]}</span></div>`).join('')}</div>`;
  }
  function nextStepsTable(rows) {
    return `<div class="tbl-wrap"><table><thead><tr><th>To reach</th><th>Blocking guidance tag</th><th class="r">Domains</th><th></th></tr></thead><tbody>${rows.map(([step, tag, text, n]) =>
      `<tr><td><span class="badge">${step}</span></td><td>${tag ? `<span class="mono">${tag}</span> ` : '<span class="muted mini">no tag</span> '}${esc(text)}</td><td class="r num">${n}</td><td>${tag ? `<a href="#op-exposures" data-gtag="${tag}">View findings</a>` : '<span class="muted mini">Domain list</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // ───────── Operator · Overview ─────────
  function viewOpOverview(scope) {
    const mine = exposures.filter((e) => ['M. Tremblay', 'A. Singh', 'J. Roy'].includes(e.who) && isOpen(e)).slice(0, 5);
    const openThreat = exposures.filter((e) => e.cat === 'threat' && isOpen(e)).length;
    const openGc = exposures.filter((e) => e.cat === 'gc' && isOpen(e)).length;
    return crumbs('Operator', esc(scope), 'Overview') +
      pageHead('Overview', 'Your queue, what changed since your last visit, and how close this department is to full web and email compliance.',
        '<button class="btn btn-white mutating" type="button" data-toast="Rescan requested for 5 watched domains (mockup).">Rescan watched domains</button><a class="btn btn-primary" href="#op-exposures">Open exposures</a>') +
      `<div class="kpis">
        ${kpi('Fully web-compliant', pct(org.web[3], org.total), '%', `${org.web[3]} of ${org.total.toLocaleString('en-CA')} domains at Harden · target 90%`, 90, '1.8')}
        ${kpi('Fully email-compliant', pct(org.mail[3], org.total), '%', `${org.mail[3]} of ${org.total.toLocaleString('en-CA')} domains at Maintain · target 90%`, 90, '1.8')}
        ${kpi('My queue', 9, '', '<span class="sev sev-critical">CRIT</span> 1 · <span class="sev sev-high">HIGH</span> 3', null, '4.2')}
        ${kpi('SLA breaches this week', '<span style="color:var(--fail)">2</span>', '', 'Critical SLA is 48 h', null, '4.2')}
        ${kpi('Threat exposures open', 31 + openThreat, '', `<span class="delta-good">▼ 8</span> vs. 30 days ago`, null, '1.1')}
        ${kpi('GC compliance findings', 412 + openGc, '', 'Required and recommended tags, counted separately', null, '1.1')}
        ${kpi('Scan health', '<span class="pill st-pass" style="font-size:.9rem"><svg><use href="#i-check"/></svg>Healthy</span>', '', `${org.total.toLocaleString('en-CA')} domains · ${org.public} public · ${org.internal} internal`, null, '0.9')}
      </div>
      <div class="grid cols-2">
        ${panel('Next roadmap steps', `<p class="note" style="margin:0 0 10px">Most common guidance tags blocking the next step. Fix these to move the most domains forward.</p>
          ${nextStepsTable([...org.webNext].sort((a, b) => b[3] - a[3]).slice(0, 3).map((r) => ['Web · ' + r[0], r[1], r[2], r[3]]).concat([...org.mailNext].sort((a, b) => b[3] - a[3]).slice(0, 2).map((r) => ['Email · ' + r[0], r[1], r[2], r[3]])))}`,
          { w: wi('1.8'), right: '<a href="#op-compliance" class="muted">Compliance roadmap</a>' })}
        ${panel('My queue', `<div class="tbl-wrap"><table><thead><tr><th>Risk</th><th>Category</th><th>Finding</th><th>Domain</th><th>Due</th></tr></thead><tbody>${mine.map((e) =>
          `<tr class="clickable" data-open="${e.id}"><td>${riskCell(e.risk)}</td><td>${catBadge(e.cat)}</td><td class="wrap">${esc(e.title)}</td><td class="mono">${esc(e.asset)}</td><td class="${e.dueBreach ? 'due-breach' : ''}">${esc(e.due)}</td></tr>`).join('')}</tbody></table></div>`,
          { w: wi('4.2'), right: '<a href="#op-exposures" class="muted">View all 9</a>', flush: true })}
      </div>
      <div class="grid cols-2e" style="margin-top:16px">
        ${panel('Recent changes', `<ul class="list">${changes.map(([tt, a, d, ago, cls, ic, w]) =>
          `<li><span class="pill ${cls}" style="padding:2px 6px"><svg><use href="#${ic}"/></svg><span class="sr-only">${esc(tt)}</span></span><div class="grow"><strong>${esc(tt)}</strong> ${wi(w)}<div class="mono muted">${esc(a)} · ${esc(d)}</div></div><span class="muted num">${ago}</span></li>`).join('')}</ul>`, { w: wi('2.5') })}
        ${panel('Watched domains', `<ul class="list">${domains.filter((d) => d.watched).map((d) =>
          `<li><span class="grow">${domainLink(d.name)}</span>${reachPill(d.reach)}<span class="badge">Web ${WEB_STEPS[d.web]}</span><span class="badge">Email ${MAIL_STEPS[d.mail]}</span></li>`).join('')}</ul>`, { w: wi('1.4') })}
      </div>`;
  }

  // ───────── Operator · Exposures ─────────
  // Built-in saved views (0.8): URL-encoded filter presets named in the work items. User-saved and shared views come in 5.4.
  const SAVED_VIEWS = [
    ['open', 'All open', isOpen, '1.1'],
    ['critkev', 'Critical + KEV', (e) => (e.sev === 'critical' || e.kev) && isOpen(e), '3.1'],
    ['mine', 'My queue', (e) => e.who === 'M. Tremblay' && isOpen(e), '4.2'],
    ['breach', 'SLA breached', (e) => e.dueBreach, '4.2'],
    ['dnshyg', 'DNS hygiene', (e) => ['dns5', 'dns6', 'dns7', 'dns8', 'dns9'].includes(e.gtag) && isOpen(e), '2.15'],
    ['purge', 'Overdue: purge within 24 hours', (e) => !!e.purgeOverdue && isOpen(e), '2.16'],
    ['lookalike', 'Lookalike domains', (e) => ['dns2', 'dns3'].includes(e.gtag), '2.7'],
    ['mgmt', 'Exposed management interfaces', (e) => e.gtag === 'sys1', '2.10'],
    ['deprecated', 'Deprecated technology', (e) => e.gtag === 'atr1', '0.15'],
    ['h1', 'Awaiting review (HackerOne)', (e) => e.src === 'HackerOne' && isOpen(e), '4.5'],
    ['restricted', 'Restricted (redacted values)', isRestricted, '2.9'],
    ['accepted', 'Exceptions', (e) => e.status === 'Accepted', '4.3'],
    ['tbs', 'Pending TBS review', (e) => e.tbs === 'pending', '1.3'],
    ['fp', 'False positives', (e) => e.status === 'False positive', '1.1'],
  ];
  const canSeeRestricted = () => preview() !== 'orguser';
  const subOf = (e) => (isRestricted(e) && !canSeeRestricted() && e.sub ? '[redacted]' : e.sub);
  const xstate = { filters: {}, view: 'open', sort: 'risk', cat: 'all', gtag: null, selected: new Set(), cursor: -1 };
  function visibleRows() {
    let rows = exposures.slice();
    const pv = SAVED_VIEWS.find((v) => v[0] === xstate.view);
    if (pv) rows = rows.filter(pv[2]);
    if (xstate.cat !== 'all') rows = rows.filter((e) => e.cat === xstate.cat);
    if (xstate.gtag) rows = rows.filter((e) => e.gtag === xstate.gtag);
    const f = xstate.filters;
    if (f.sev && f.sev.size) rows = rows.filter((e) => f.sev.has(e.sev));
    if (f.src && f.src.size) rows = rows.filter((e) => f.src.has(e.src));
    if (f.kev && f.kev.size) rows = rows.filter((e) => e.kev);
    if (f.reach && f.reach.size) rows = rows.filter((e) => f.reach.has((domainByName[e.asset] || { reach: 'public' }).reach));
    const q = ($('#cmdk').value || '').toLowerCase();
    if (q) rows = rows.filter((e) => (e.title + e.asset + e.id + (e.sub || '')).toLowerCase().includes(q));
    if (xstate.sort === 'risk') rows.sort((a, b) => b.risk - a.risk);
    if (xstate.sort === 'due') rows.sort((a, b) => (parseInt(a.due) || 999) - (parseInt(b.due) || 999));
    return rows;
  }
  function viewOpExposures(scope) {
    const n = (c) => exposures.filter((e) => isOpen(e) && (c === 'all' || e.cat === c)).length;
    return crumbs('Operator', esc(scope), 'Exposures') +
      pageHead('Exposures', `One ranked queue for every finding on this department's domains and derived assets. GC compliance findings (they reference a requirement tag) and threat exposures (they reference a threat entry) share the queue but are always counted separately. ${wi('1.1')} ${wi('3.2')}`,
        `<label><span class="sr-only">Saved view</span><select class="savedview" id="savedview" aria-label="Saved view">
          <optgroup label="Built-in views (0.8)">${SAVED_VIEWS.map(([k, l]) => `<option value="${k}">Saved: ${esc(l)}</option>`).join('')}</optgroup></select></label>
          ${wi('0.8')}<button class="btn btn-white" type="button" disabled title="User-saved and shared views arrive in 5.4">Save view</button>${wi('5.4')}<button class="btn btn-white" type="button" data-toast="Exported 14 rows to CSV. Restricted findings are left out unless the receiving system is approved (mockup).">Export CSV</button>`) +
      `<div class="callout" style="margin-bottom:14px"><svg><use href="#i-info"/></svg><span>Until <b>1.1</b> ships, the findings view is the interim <span class="mono">AdditionalFindingsList</span> (#7815) on each domain page, from the <span class="mono">additional-findings</span> API. This queue replaces it when <span class="mono">findings</span> lands. ${wi('1.1')}</span></div>` +
      `<div class="kpis">
        ${kpi('Threat exposure, open', n('threat'), '', 'Rollup: threat-exposure only', null, '5.1')}
        ${kpi('GC compliance, open', n('gc'), '', 'Rollup: gc-compliance only', null, '1.1')}
        ${kpi('Pending TBS review', exposures.filter((e) => e.tbs === 'pending').length, '', 'Still counted until TBS reviews', null, '1.3')}
      </div>
      <div class="panel">
        <div class="tabs" role="tablist" id="cat-tabs" style="padding:0 14px">
          ${[['all', 'All'], ['threat', 'Threat exposure'], ['gc', 'GC compliance']].map(([k, l]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="${xstate.cat === k}">${l}<span class="count">${n(k)}</span></button>`).join('')}
        </div>
        <div class="filterbar" id="filterbar">
          <button class="chip" type="button" data-f="sev" data-v="critical" aria-pressed="false">Severity: <b>Critical</b></button>
          <button class="chip" type="button" data-f="sev" data-v="high" aria-pressed="false">Severity: <b>High</b></button>
          <button class="chip" type="button" data-f="kev" data-v="1" aria-pressed="false">KEV only</button>
          <button class="chip" type="button" data-f="reach" data-v="public" aria-pressed="false">Reachability: <b>Public</b> ${wi('1.2')}</button>
          <button class="chip" type="button" data-f="reach" data-v="internal" aria-pressed="false">Reachability: <b>Internal</b></button>
          <button class="chip" type="button" data-f="src" data-v="Tracker" aria-pressed="false">Source: <b>Tracker</b></button>
          <button class="chip" type="button" data-f="src" data-v="HackerOne" aria-pressed="false">Source: <b>HackerOne</b></button>
          <button class="chip" type="button" disabled title="Only if CCCS or SSC agree an unclassified extract (2.11)">Source: <b>CCCS / SSC</b> <span class="muted">if extract agreed</span> ${wi('2.11')}</button>
          ${xstate.gtag ? `<button class="chip" type="button" id="gtag-clear" aria-pressed="true">Guidance tag: <b>${esc(xstate.gtag)}</b> ✕</button>` : ''}
          <span class="muted" style="margin-left:auto;font-size:12px"><span class="kbd">j</span>/<span class="kbd">k</span> move · <span class="kbd">x</span> select · <span class="kbd">a</span> assign · <span class="kbd">e</span> open · <span class="kbd">/</span> search</span>
        </div>
        <div class="tbl-wrap"><table id="exp-table"><caption class="sr-only">Exposures, sorted by risk score</caption><thead><tr>
          <th class="mutating"><input type="checkbox" id="sel-all" aria-label="Select all"></th>
          <th><button type="button" data-sort="risk" aria-sort="descending">Risk ▾</button></th>
          <th>Sev</th><th>Category</th><th>Finding</th><th>Domain · derived asset</th><th>Source</th><th>Intel ${wi('3.1')}</th>
          <th>Status</th><th>Assignee ${wi('4.2')}</th><th><button type="button" data-sort="due">Due</button> <span class="muted mini">(SLA)</span></th><th>First seen</th>
        </tr></thead><tbody id="exp-body"></tbody></table></div>
        <div class="bulkbar mutating" id="bulkbar" hidden>
          <strong id="bulk-count">0 selected</strong>
          <button class="btn btn-white btn-sm" type="button">Assign</button><button class="btn btn-white btn-sm" type="button">Status</button>
          <button class="btn btn-white btn-sm" type="button">Request acceptance ${wi('4.3')}</button><button class="btn btn-white btn-sm" type="button">Open ticket ${wi('4.4')}</button>
          <button class="btn btn-white btn-sm" type="button">Rescan ${wi('0.5')}</button><button class="btn btn-white btn-sm" type="button">Record validation ${wi('4.1')}</button>
        </div>
      </div>`;
  }
  function renderExposures() {
    const body = $('#exp-body'); if (!body) return;
    const rows = visibleRows();
    body.innerHTML = rows.length ? rows.map((e, i) => `
      <tr class="clickable ${xstate.selected.has(e.id) ? 'selected-row' : ''} ${i === xstate.cursor ? 'kbd-row' : ''}" data-open="${e.id}">
        <td class="mutating"><input type="checkbox" data-sel="${e.id}" ${xstate.selected.has(e.id) ? 'checked' : ''} aria-label="Select ${esc(e.id)}"></td>
        <td>${riskCell(e.risk)}</td><td>${sevBadge(e.sev)}</td><td>${catBadge(e.cat)}</td>
        <td class="wrap" style="min-width:240px">${esc(e.title)} ${gref(e)} ${restrictedBadge(e)} ${purgeBadge(e)} ${wi(e.wi)}</td>
        <td><span class="mono">${esc(e.asset)}</span>${e.sub ? `<div class="mono muted mini">${esc(subOf(e))}</div>` : ''}</td>
        <td class="src">${esc(e.src)}</td><td>${intel(e)}</td>
        <td>${statusPill(e.status)}${e.tbs ? `<div style="margin-top:3px">${tbsPill(e)}</div>` : ''}</td><td>${e.who ? esc(e.who) : '<span class="muted">Unassigned</span>'}</td>
        <td class="${e.dueBreach ? 'due-breach' : ''}">${e.dueBreach ? '<svg width="12" height="12" aria-label="SLA breach"><use href="#i-warn"/></svg> ' : ''}${esc(e.due)}${e.dueOverride ? '<div class="muted mini" title="Due date overridden by an operator, with a reason (audit-logged)">overridden</div>' : ''}</td>
        <td class="muted">${esc(e.first)}</td></tr>`).join('')
      : '<tr><td colspan="12" class="wrap muted" style="padding:24px;text-align:center">No exposures match these filters.</td></tr>';
    $('#bulkbar').hidden = xstate.selected.size === 0;
    $('#bulk-count').textContent = `${xstate.selected.size} selected`;
  }
  function bindExposures() {
    $('#savedview').value = xstate.view;
    $$('#filterbar .chip[data-f]').forEach((b) => b.setAttribute('aria-pressed', !!(xstate.filters[b.dataset.f] && xstate.filters[b.dataset.f].has(b.dataset.v))));
    $('#filterbar').addEventListener('click', (ev) => {
      if (ev.target.closest('#gtag-clear')) { xstate.gtag = null; render(); return; }
      const b = ev.target.closest('.chip[data-f]'); if (!b) return;
      const set = xstate.filters[b.dataset.f] || (xstate.filters[b.dataset.f] = new Set());
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); on ? set.add(b.dataset.v) : set.delete(b.dataset.v);
      renderExposures();
    });
    $('#cat-tabs').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-cat]'); if (!b) return;
      xstate.cat = b.dataset.cat; $$('#cat-tabs [data-cat]').forEach((x) => x.setAttribute('aria-selected', x === b)); renderExposures();
    });
    $('#savedview').addEventListener('change', (ev) => { xstate.view = ev.target.value; renderExposures(); });
    $$('#exp-table [data-sort]').forEach((b) => b.addEventListener('click', () => {
      xstate.sort = b.dataset.sort;
      $$('#exp-table [data-sort]').forEach((x) => { x.removeAttribute('aria-sort'); x.textContent = x.textContent.replace(' ▾', ''); });
      b.setAttribute('aria-sort', xstate.sort === 'risk' ? 'descending' : 'ascending'); b.textContent += ' ▾'; renderExposures();
    }));
    $('#exp-body').addEventListener('change', (ev) => {
      const id = ev.target.dataset.sel; if (!id) return;
      ev.target.checked ? xstate.selected.add(id) : xstate.selected.delete(id); renderExposures();
    });
    $('#sel-all').addEventListener('change', (ev) => { visibleRows().forEach((e) => ev.target.checked ? xstate.selected.add(e.id) : xstate.selected.delete(e.id)); renderExposures(); });
    renderExposures();
  }

  // ───────── Operator · Compliance ─────────
  function viewOpCompliance(scope) {
    return crumbs('Operator', esc(scope), 'Compliance') +
      pageHead('Compliance', `Work toward complete web and email compliance for every domain. Each roadmap shows how many domains sit at each step and which guidance tags block the next one. The tiered summaries are retired. ${wi('1.8')}`,
        `<label class="muted" style="font-size:12.5px;display:inline-flex;gap:6px;align-items:center">Reachability <select class="savedview"><option>All domains</option><option>Public only</option><option>Internal only</option></select></label>${wi('1.2')}`) +
      `<div class="kpis">
        ${kpi('Fully web-compliant', pct(org.web[3], org.total), '%', `${org.web[3]} of ${org.total.toLocaleString('en-CA')} domains at the Harden step · target 90%`, 90, '1.8')}
        ${kpi('Fully email-compliant', pct(org.mail[3], org.total), '%', `${org.mail[3]} of ${org.total.toLocaleString('en-CA')} domains at the Maintain phase · target 90%`, 90, '1.4')}
      </div>
      <p class="note" style="margin:-6px 0 14px">Computed from open gc-compliance findings. A false positive or acceptance changes these numbers only after TBS review ${wi('1.3')}.</p>` +
      sectionLayout('compliance', [
        { id: 'web', title: 'Web roadmap', wi: '1.8', render: () => `${panel('Web roadmap', stepper(WEB_STEPS, WEB_STEP_HELP, org.web, org.total) + '<h3 style="margin:16px 0 8px;font-size:.95rem">Next steps</h3>' + nextStepsTable(org.webNext),
        { w: wi('1.8'), right: '<span class="muted mini">domains.webPhase · proposed steps, to confirm</span>' })}` },
        { id: 'email', title: 'Email roadmap (DMARC phases)', wi: '1.4', render: () => `${panel('Email roadmap (DMARC phases)', stepper(MAIL_STEPS, MAIL_STEP_HELP, org.mail, org.total) + '<h3 style="margin:16px 0 8px;font-size:.95rem">Next steps</h3>' + nextStepsTable(org.mailNext),
        { w: wi('1.4'), right: '<span class="muted mini">DmarcPhaseStepper · domains.phase</span>' })}` },
        { id: 'furthest', title: 'Domains furthest from full compliance', wi: '1.8', render: () => `${panel('Domains furthest from full compliance', `<div class="tbl-wrap"><table><thead><tr><th>Domain</th><th>Web step</th><th>Email step</th><th>Next step blocked by</th></tr></thead><tbody>${domains.filter((d) => d.web < 3 || d.mail < 3).sort((a, b) => (a.web + a.mail) - (b.web + b.mail)).slice(0, 6).map((d) =>
          `<tr><td>${domainLink(d.name)}</td><td>${stepBadge(WEB_STEPS, d.web)}</td><td>${stepBadge(MAIL_STEPS, d.mail)}</td><td class="mono mini">${nextTagsFor(d).join(' · ')}</td></tr>`).join('')}</tbody></table></div>`, { w: wi('1.8'), flush: true })}` },
        { id: 'controls', title: 'Control-by-control breakdown', wi: '1.4', render: () => `${panel('Control-by-control breakdown', table(['Control', 'Guidance tags (B7)', '>Pass %', ''], controls.map(([nm, v, tags, w]) =>
          `<tr><td><strong>${esc(nm)}</strong> ${wi(w)}</td><td class="mono mini wrap">${tags.join(' · ')}</td>${heat(v)}<td><a href="#op-exposures" data-gtag="${tags[0]}">Failing domains</a></td></tr>`)) +
          '<div class="panel-body note">Per-control pass rates stay as the breakdown under the two headline measures. Only required tags fail the policy verdict (3.4). A new tag counts from its <span class="mono">countsFrom</span> date.</div>', { w: wi('1.4'), flush: true })}` },
        { id: 'recommended', title: 'Recommended practices', wi: '1.8', render: () => `${panel('Recommended practices (not part of the policy verdict)', table(['Practice', 'Tag', 'Clause', '>Passing %'], recPractices.map(([nm, tags, clause, v, w]) =>
          `<tr><td>${esc(nm)} ${wi(w)}</td><td class="mono mini">${tags.join(' · ')}</td><td class="mono mini">${esc(clause)}</td>${heat(v)}</tr>`)) +
          '<div class="panel-body note">Recommended tags raise gc-compliance findings and show here, but never fail a department\'s policy verdict. Informational tags (CAA, TLS-RPT, BIMI) raise no finding.</div>', { w: wi('1.8'), flush: true })}` },
      ]);
  }
  function nextTagsFor(d) {
    const out = [];
    if (d.web === 0) out.push(d.ctl.https === 'fail' ? 'ssl2' : 'ssl16');
    if (d.web === 1) out.push('https9');
    if (d.web === 2) out.push('ssl24');
    if (d.mail === 0) out.push('dmarc2');
    if (d.mail === 1) out.push('spf2', 'dkim11');
    if (d.mail === 2) out.push('p=none'); // phase condition, no negative tag
    return out;
  }

  // ───────── Operator · Assets ─────────
  let assetTab = 'domains';
  function viewOpAssets(scope) {
    const tabs = [['domains', 'Domains', domains.length], ...Object.entries(derived).map(([k, v]) => [k, v.label, v.rows.length]), ['candidates', 'Candidates', 12]];
    return crumbs('Operator', esc(scope), 'Assets') +
      pageHead('Assets', `Every asset starts from a GC domain. Derived assets (IPs, certificates, services, components, cloud endpoints, lookalikes, repositories) inherit org, scope and reachability from the domains that link to them. ${wi('1.1')}`,
        '<button class="btn btn-white" type="button" data-toast="Exported domain inventory to CSV (mockup).">Export CSV</button>') +
      sectionLayout('assets', tabs.map(([k, l, c]) => ({ id: k, title: l, count: c, wi: k === 'domains' ? '1.1' : k === 'candidates' ? '2.1' : derived[k].wi, render: () => assetPane(k) })));
  }
  function assetPane(tab) {
    if (tab === 'domains') return domainsTable();
    if (tab === 'candidates') return candidatesPane();
    const d = derived[tab];
    return `<div class="panel"><div class="panel-head"><h2>${d.label}</h2>${wi(d.wi)}<div class="right muted mini">domainAssets(type=${tab}) · each row lists its source domains</div></div>
      <div class="tbl-wrap"><table><thead><tr>${d.cols.map((c) => `<th>${c}</th>`).join('')}<th>Source domains (relation)</th><th>Source</th><th>First seen</th><th>Last seen</th></tr></thead><tbody>${d.rows.map(([a, b, c, src, det, first, last]) =>
        `<tr><td class="mono">${tab === 'ip' ? ipLink(a) : esc(a)}</td><td>${esc(b)}</td><td>${c === 'public' || c === 'internal' ? reachPill(c) : tab === 'certificate' ? certPill(c) : esc(c)}</td>
        <td class="wrap">${src.map(([dn, rel]) => `${domainLink(dn)} <span class="muted mini">${esc(rel)}</span>`).join('<br>')}</td><td class="mono muted">${esc(det)}</td><td class="muted">${first}</td><td class="muted">${last}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  const ipLink = (ip) => ipInfo[ip] ? `<a class="rowlink mono" href="#op-ip" data-ip="${esc(ip)}">${esc(ip)}</a>` : `<span class="mono">${esc(ip)}</span>`;
  // Certificate status pill: icon and text, never colour alone.
  function certPill(status) {
    if (status === 'untrusted') return pill('st-fail', 'i-warn', 'Untrusted CA');
    return status === 'expiring' ? pill('st-warn', 'i-warn', 'Expiring') : pill('st-pass', 'i-check', 'Valid');
  }
  function domainsTable() {
    return `<div class="panel">
      <div class="filterbar">
        <button class="chip" type="button" aria-pressed="false">Reachability: <b>Public</b> ${wi('1.2')}</button>
        <button class="chip" type="button" aria-pressed="false">Reachability: <b>Internal</b></button>
        <button class="chip" type="button" aria-pressed="false">Web step: <b>below Harden</b> ${wi('1.8')}</button>
        <button class="chip" type="button" aria-pressed="false">Scope: <b>in-scope</b></button>
        <label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Tag ${wi('1.10')} <select class="savedview">${TAG_CATEGORIES.map((c) => `<optgroup label="${c}"><option>${c}: any</option></optgroup>`).join('')}</select></label>
      </div>
      <div class="tbl-wrap"><table><thead><tr>
        <th class="mutating"><input type="checkbox" aria-label="Select all"></th><th>Domain</th><th>Reachability ${wi('1.2')}</th><th>Roadmap step ${wi('1.8')}</th>
        <th>HTTPS</th><th>HSTS</th><th>TLS</th><th>SPF</th><th>DKIM</th><th>DMARC</th><th>Risk</th><th>Asset state ${wi('1.2')}</th><th>Tags ${wi('1.10')}</th><th>Crit.</th><th>Owner</th><th>Last scan</th>
      </tr></thead><tbody>${domains.map((d) => `<tr>
        <td class="mutating"><input type="checkbox" aria-label="Select ${esc(d.name)}"></td><td>${domainLink(d.name)}</td>
        <td>${reachPill(d.reach)}${d.reachNote ? `<div class="muted mini">${esc(d.reachNote)}</div>` : ''}</td>
        <td><div class="mini">Web ${stepBadge(WEB_STEPS, d.web)}</div><div class="mini">Email ${stepBadge(MAIL_STEPS, d.mail)}</div></td>
        ${['https', 'hsts', 'tls', 'spf', 'dkim', 'dmarc'].map((k) => `<td>${ctlPill(d.ctl[k])}</td>`).join('')}
        <td>${riskCell(d.risk)}</td><td class="mini">${d.state.join(' · ')}</td><td class="wrap" style="min-width:220px">${tagsGrouped(d.tags)}</td>
        <td><span class="badge">T${d.crit}</span></td><td>${d.owner ? esc(d.owner) : '<span class="muted">Unset</span>'}</td><td class="muted num">${d.scan}</td></tr>`).join('')}</tbody></table></div>
      <div class="bulkbar mutating"><strong>Bulk edit</strong><button class="btn btn-white btn-sm" type="button">Criticality</button><button class="btn btn-white btn-sm" type="button">Owner</button><button class="btn btn-white btn-sm" type="button">Public / internal override</button><button class="btn btn-white btn-sm" type="button">Add operator tag</button><button class="btn btn-white btn-sm" type="button">Asset state</button></div>
      <div class="legend-inline" style="padding:8px 14px"><span><span class="tag sys"><svg><use href="#i-cog"/></svg><i>hosting:</i>Azure</span> System tag (rule, cannot be removed)</span><span><span class="tag"><i>environment:</i>production</span> Operator tag</span></div>
    </div>`;
  }
  function candidatesPane() {
    return `<div class="panel">
      <div class="panel-head"><h2>Candidates to review</h2>${wi('2.1')}${wi('2.2')}<div class="right hdr-meta"><span>Weekly discovery: last run <b>Sun 29 Nov 02:00</b></span><span>Next run <b>Sun 6 Dec 02:00</b></span><span>4 apexes</span>
        <button class="btn btn-catchy btn-sm orgadmin-only mutating" type="button" data-toast="Discovery queued for Health Canada. One on-demand run per org per week.">Run discovery now</button></div></div>
      <div class="filterbar"><button class="chip" type="button" aria-pressed="false">Origin: <b>tbs-discovered</b></button><button class="chip" type="button" aria-pressed="false">Origin: <b>department-declared</b></button><button class="chip" type="button" aria-pressed="false">Not in registry</button></div>
      <div class="tbl-wrap"><table><thead><tr><th class="mutating"><input type="checkbox" aria-label="Select all"></th><th>Candidate</th><th>Discovered by</th><th>Evidence</th><th>Found</th><th>Liveness</th><th class="mutating">Decision</th></tr></thead><tbody>${candidates.map(([n, by, ev, ago, live]) =>
        `<tr><td class="mutating"><input type="checkbox" aria-label="Select ${esc(n)}"></td><td class="mono">${esc(n)}</td><td>${esc(by)}</td><td class="muted mini">${esc(ev)}</td><td class="muted">${ago}</td><td>${esc(live)}</td>
        <td class="mutating"><button class="btn btn-white btn-sm" type="button">Approve</button> <button class="btn btn-white btn-sm" type="button">Dependency</button> <button class="btn btn-white btn-sm" type="button">Reject</button></td></tr>`).join('')}</tbody></table></div>
      <div class="panel-body note">Discovery runs once a week per organization across all its apexes (Findomain + liveness), plus the CT-log monitor. New names are claimed as <span class="mono">candidate</span>, not approved.</div>
    </div>`;
  }

  // ───────── Operator · Asset detail ─────────
  let assetName = 'forms.hc-sc.gc.ca', detailTab = 'overview';
  const DETAIL_TABS = [['overview', 'Overview'], ['roadmap', 'Compliance roadmap'], ['exposures', 'Exposures'], ['web', 'Web/TLS'], ['email', 'Email/DNS'], ['components', 'Components'], ['certificates', 'Certificates'], ['network', 'Network'], ['registration', 'Registration (WHOIS)'], ['dmarc', 'DMARC'], ['history', 'History'], ['graph', 'Graph']];
  function viewOpAsset(scope) {
    const d = domainByName[assetName];
    return crumbs('Operator', esc(scope), '<a href="#op-assets">Assets</a>', `<span class="mono">${esc(d.name)}</span>`) +
      `<div class="page-head"><div><h1 class="mono">${esc(d.name)}</h1>${viewBadge()}
        <div class="hdr-meta"><span>Risk ${riskCell(d.risk)}</span><span>Criticality <b>Tier ${d.crit}</b></span><span>Owner <b>${d.owner ? esc(d.owner) : 'Unset'}</b></span><span>Asset state <b>${d.state.join(' · ')}</b></span><span>${reachPill(d.reach)} ${wi('1.2')}</span>${d.edge ? `<span>Edge <b>${esc(d.edge)}</b> ${wi('2.22')}</span>` : ''}${d.deprecated ? `<span><span class="pill st-warn" title="atr1: deprecated GC technology (DSD-H)"><svg><use href="#i-warn"/></svg>Deprecated technology: ${esc(d.deprecated)}</span> ${wi('0.15')}</span>` : ''}<span>${tagsGrouped(d.tags)}</span></div></div>
        <div class="actions"><button class="btn btn-white mutating" type="button" data-toast="Rescan requested (mockup).">Rescan</button><button class="btn btn-white" type="button">${d.watched ? 'Watching' : 'Watch'}</button>${viewToggle()}</div></div>` +
      sectionLayout('asset', DETAIL_TABS.map(([k, l]) => ({ id: k, title: l, render: () => detailPane(domainByName[assetName], k) })));
  }
  function detailPane(d, tab) {
    const comps = derived.component.rows.filter((r) => r[3].some(([dn]) => dn === d.name));
    const finds = exposures.filter((e) => e.asset === d.name);
    if (tab === 'overview') return `<div class="grid cols-2">
      ${panel('Summary', `<div class="kv-grid"><div><span>Web roadmap</span>${stepBadge(WEB_STEPS, d.web)}</div><div><span>Email roadmap</span>${stepBadge(MAIL_STEPS, d.mail)}</div><div><span>Open findings</span>${finds.length}</div><div><span>Components</span>${comps.length}</div><div><span>Last scan</span>${d.scan}</div><div><span>Reachability source</span>${d.reachNote ? esc(d.reachNote) : 'system (dns-processor)'}</div></div>`)}
      ${panel('Derived assets', `<ul class="list">${Object.entries(derived).flatMap(([k, v]) => v.rows.filter((r) => r[3].some(([dn]) => dn === d.name)).map((r) => `<li><span class="badge">${k}</span><span class="grow mono">${esc(r[0])}</span><span class="muted mini">${esc(r[3].find(([dn]) => dn === d.name)[1])}</span></li>`)).join('') || '<li class="muted">None recorded</li>'}</ul>`, { w: wi('1.1') })}
    </div>`;
    if (tab === 'roadmap') return panel('Web roadmap', stepper(WEB_STEPS, WEB_STEP_HELP, null, 0, d.web), { w: wi('1.8') }) +
      `<div style="margin-top:16px">${panel('Email roadmap (DMARC phases)', stepper(MAIL_STEPS, MAIL_STEP_HELP, null, 0, d.mail), { w: wi('1.4') })}</div>
      <div style="margin-top:16px">${panel('Next steps for this domain', nextTagsFor(d).length ? `<ul class="list">${nextTagsFor(d).map((g) => {
        const hit = [...org.webNext, ...org.mailNext].find((r) => r[1] === g || (g === 'p=none' && r[1] === null));
        return `<li><span class="badge">${hit ? hit[0] : ''}</span><span class="grow"><span class="mono">${g}</span> ${hit ? esc(hit[2]) : ''}</span><a href="#">Guidance (canada.ca)</a></li>`;
      }).join('')}</ul>` : '<p class="muted" style="margin:0">Fully web- and email-compliant.</p>', { w: wi('1.8') })}</div>`;
    if (tab === 'exposures') return panel('Findings on this domain and its derived assets', `<div class="tbl-wrap"><table><thead><tr><th>Risk</th><th>Category</th><th>Finding</th><th>Derived asset</th><th>Status</th></tr></thead><tbody>${finds.map((e) =>
      `<tr class="clickable" data-open="${e.id}"><td>${riskCell(e.risk)}</td><td>${catBadge(e.cat)}</td><td class="wrap">${esc(e.title)} ${gref(e)} ${restrictedBadge(e)} ${purgeBadge(e)}</td><td class="mono muted">${esc(subOf(e) || '—')}</td><td>${statusPill(e.status)} ${tbsPill(e)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No open findings.</td></tr>'}</tbody></table></div>
      <div class="panel-body note">Before 1.1, this tab is today's interim <span class="mono">AdditionalFindingsList</span> (#7815). With 1.1 it reads <span class="mono">findings</span>, and <span class="mono">additionalFindings</span> documents move there.</div>`, { w: wi('1.1'), flush: true });
    if (tab === 'components') return panel('Components (runs_component)', `<div class="tbl-wrap"><table><thead><tr><th>Product</th><th>Version</th><th>CPE</th><th>Evidence</th><th>First seen</th><th>Last seen</th></tr></thead><tbody>${comps.map((r) =>
      `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td class="mono mini">${esc(r[2])}</td><td class="muted mini">response header (passive)</td><td class="muted">${r[5]}</td><td class="muted">${r[6]}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No component identified. Coverage is reported per org.</td></tr>'}</tbody></table></div>`, { w: wi('1.9'), right: '<a href="#op-components">Patch-list search</a>', flush: true });
    const linked = (type) => derived[type].rows.filter((r) => r[3].some(([dn]) => dn === d.name));
    // rows: [check, control key or literal result, observed value (evidence.observed), guidance tag, work item]. A group row is [label].
    const checks = (rows) => table(['Check', 'Result', 'Observed', 'Guidance tag'], rows.map(([c, k, obs, tag, w]) => {
      if (k === undefined) return `<tr><th colspan="4" class="mini" style="text-align:left;background:var(--bg-subtle)">${c}</th></tr>`;
      const r = ['info', 'pass', 'fail', 'warn'].includes(k) ? k : ctlOf(d, k);
      return `<tr><td>${c} ${wi(w)}</td><td>${ctlPill(r)}</td><td class="mono mini wrap">${esc(obs)}</td><td class="mono mini">${r === 'pass' || r === 'info' ? '<span class="muted">—</span>' : tag}</td></tr>`;
    }));
    const ok = (k, yes, no) => ctlOf(d, k) === 'pass' ? yes : no;
    if (tab === 'web') return panel('Web and TLS', checks([
      ['HTTPS', 'https', ok('https', 'HTTPS on 443, valid chain', 'No HTTPS endpoint'), 'ssl2'],
      ['HSTS', 'hsts', ok('hsts', 'max-age=31536000; includeSubDomains', 'No Strict-Transport-Security header'), 'https9'],
      ['TLS protocols', 'tls', ok('tls', 'TLSv1.2, TLSv1.3', 'TLSv1.0, TLSv1.1, TLSv1.2'), 'ssl24'],
      ['Certificate', 'cert', d.ctl.cert === 'warn' ? 'Valid, expires in 9 days' : ok('cert', 'Valid, chain complete', 'No certificate presented'), 'ssl16'],
      ['Certificate key and chain signatures', 'key', ok('key', 'RSA 3072 · SHA-256 throughout the chain', 'RSA 1024 leaf key (ITSP.40.111 minimum is 2048)'), 'ssl26', '0.14'],
      ['Security headers', 'hdr', ok('hdr', "Content-Security-Policy: default-src 'self' · frame-ancestors 'none'", 'No Content-Security-Policy header'), 'web1', '0.12'],
      ['security.txt', 'securityTxt', ok('securityTxt', 'Contact: mailto:security@hc-sc.gc.ca · Expires 2027-06-30', 'GET /.well-known/security.txt → 404'), 'web5', '0.13'],
      ['Deprecated GC technology', 'atr', ok('atr', 'None detected', d.deprecated ? `${d.deprecated} detected in page assets` : 'Detected'), 'atr1', '0.15'],
    ]) + `<div class="panel-body note">From the daily web scan ${esc(d.scan)}. Re-hosts the existing <span class="mono">guidance/*</span> web components.</div>`, { w: wi('1.4'), right: '<span class="muted mini">webScan</span>', flush: true });
    if (tab === 'email') return panel('Email and DNS', checks([
      ['Required'],
      ['SPF', 'spf', ok('spf', 'v=spf1 include:spf.protection.outlook.com include:amazonses.com -all', 'v=spf1 ?all (neutral)'), 'spf6'],
      ['DKIM', 'dkim', ok('dkim', 'selector1 · RSA 2048', 'selector1 · RSA 1024 (invalid crypto)'), 'dkim11'],
      ['DMARC', 'dmarc', ok('dmarc', `v=DMARC1; ${(dmarcStats[d.name] || [, , , , 'p=none'])[4]}; rua=mailto:dmarc@cyber.gc.ca`, 'No _dmarc record'), 'dmarc2'],
      ['DNSSEC signing and chain', 'dnssec', ok('dnssec', 'Signed · ECDSAP256SHA256 · DS SHA-256 · chain validates', 'Zone not signed'), 'dns10', '2.18'],
      ['Records point to active resources (CNAME, A, PTR)', 'hygiene', ok('hygiene', 'All targets resolve and answer', 'Dangling record found (see Exposures)'), 'dns5', '2.15'],
      ['SRV records', 'pass', '_sip._tls → sip.hc-sc.gc.ca (resolves)', 'dns9', '2.17'],
      ['Recommended'],
      ['Reversed-acronym alias domain', 'pass', 'sc-hc.gc.ca exists with MX, SPF, DKIM and DMARC (primary email domain hc-sc.gc.ca)', 'email1', '2.21'],
      ['MTA-STS', 'warn', 'No _mta-sts record', '—', '2.6'],
      ['Informational (neutral tags, no findings)'],
      ['CAA', 'info', '0 issue "entrust.net" · 0 issue "digicert.com"', '', '2.6'],
      ['TLS-RPT', 'info', 'No _smtp._tls record', '', '2.6'],
    ]) + `<div class="panel-body"><dl class="kv"><dt>NS</dt><dd class="mono">ns1.hc-sc.gc.ca · ns2.hc-sc.gc.ca</dd><dt>MX</dt><dd class="mono">${d.ctl.spf === 'pass' ? 'hcsc-gc-ca.mail.protection.outlook.com' : 'none'}</dd></dl></div>`, { w: wi('1.4') + wi('2.6'), right: '<span class="muted mini">dnsScan · grouped by requirement level</span>', flush: true });
    if (tab === 'certificates') return panel('Certificates (presents_certificate)', table(['SHA-256', 'Issuer · expires', 'Status', 'First seen', 'Last seen'], linked('certificate').map((r) =>
      `<tr><td class="mono">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${certPill(r[2])}</td><td class="muted">${r[5]}</td><td class="muted">${r[6]}</td></tr>`),
      d.ctl.cert === 'fail' ? 'No certificate presented.' : 'Certificate seen in the web scan; not yet in the certificate inventory.'), { w: wi('2.4'), flush: true });
    if (tab === 'graph') return graphPane(d);
    if (tab === 'network') return panel('IPs (resolves_to)', table(['IP', 'ASN / network', 'Reachability', 'Last seen'], linked('ip').map((r) => `<tr><td>${ipLink(r[0])}</td><td>${esc(r[1])}</td><td>${reachPill(r[2])}</td><td class="muted">${r[6]}</td></tr>`), 'No resolved IP recorded.'), { w: wi('2.3'), flush: true }) +
      `<div style="margin-top:16px">${panel('Ports and services', table(['ip:port', 'Banner', 'Product', 'Last seen'], derived.service.rows.filter((r) => linked('ip').some((ip) => r[0].startsWith(ip[0] + ':'))).map((r) => `<tr><td class="mono">${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="muted">${r[6]}</td></tr>`), 'No open ports in the passive service dataset.') +
        '<div class="panel-body note">From a passive service dataset (2.8). Tracker does not scan ports.</div>', { w: wi('2.8'), flush: true })}</div>`;
    if (tab === 'registration') return panel('Registration (RDAP)', `<dl class="kv"><dt>Registered domain</dt><dd class="mono">hc-sc.gc.ca</dd><dt>Registry</dt><dd>gc.ca (Government of Canada, administered by SSC)</dd><dt>Registrant</dt><dd>Health Canada</dd><dt>Created</dt><dd>12 Jun 1998</dd><dt>Name servers</dt><dd class="mono">ns1.hc-sc.gc.ca · ns2.hc-sc.gc.ca</dd><dt>Last lookup</dt><dd>${esc(d.scan)}</dd></dl>
      <p class="note" style="margin:10px 0 0">Subdomains inherit the registration of their gc.ca parent.</p>`, { w: wi('0.4') });
    if (tab === 'dmarc') {
      const st = dmarcStats[d.name];
      if (!st || !st[3]) return panel('DMARC', `<p style="margin:0">No DMARC aggregate reports for this domain.${d.ctl.dmarc === 'fail' ? ' Publish a DMARC record with rua=mailto:dmarc@cyber.gc.ca to start receiving them.' : ''}</p>`, { w: wi('1.4') });
      return `<div class="kpis">${kpi('DMARC pass', st[0], '%', '30 days')}${kpi('SPF aligned', st[1], '%', '30 days')}${kpi('DKIM aligned', st[2], '%', '30 days')}${kpi('Messages', st[3].toLocaleString('en-CA'), '', st[4])}</div>` +
        panel('DMARC phase', stepper(MAIL_STEPS, MAIL_STEP_HELP, null, 0, d.mail), { w: wi('1.4'), right: `<a href="#op-dmarc" data-dmarc="${esc(d.name)}">Full DMARC report</a>` });
    }
    const history = [
      [d.scan, 'Daily scan', 'No change'],
      ['24 Nov', 'Web scan', d.ctl.tls === 'fail' ? 'TLS 1.0 still offered' : 'TLS 1.2+ only confirmed'],
      ['18 Nov', 'Ownership', `Owner set to ${d.owner || 'unset'}`],
      ['2 Nov', 'Roadmap', `Web step ${WEB_STEPS[d.web]} · email step ${MAIL_STEPS[d.mail]}`],
      ['12 Oct', 'Tags', d.tags.map((x) => `${x.cat}: ${x.label}`).join(', ') || 'No tags'],
    ];
    return panel('History', `<ol class="timeline">${history.map(([when, kind, what]) => `<li><time>${esc(when)}</time><span><span class="badge">${kind}</span> ${esc(what)}</span></li>`).join('')}</ol>`, { w: wi('2.5'), right: '<span class="muted mini">scan history and diffs</span>' });
  }

  // ───────── Components / patch list (operator and exec) ─────────
  function cmpVersion(a, b) {
    const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
    return 0;
  }
  function versionMatches(version, range) {
    const r = range.trim();
    if (!r) return true;
    if (!/^\d/.test(version)) return true; // "version unknown" stays on the patch list
    const wild = r.match(/^(\d+(?:\.\d+)*)\.x$/);
    if (wild) return version === wild[1] || version.startsWith(wild[1] + '.');
    const m = r.match(/^(<=|>=|<|>|=)?\s*(\d+(?:\.\d+)*)$/);
    if (!m) return false;
    const c = cmpVersion(version, m[2]);
    return { '<': c < 0, '<=': c <= 0, '>': c > 0, '>=': c >= 0, '=': c === 0, undefined: c === 0 }[m[1]];
  }
  function componentSearch(id, { gcWide }) {
    return `<div class="panel" id="${id}">
      <div class="panel-head"><h2>Patch-list search</h2>${wi('1.9')}<div class="right"><button class="btn btn-white btn-sm" type="button" data-csv="${id}">Export CSV</button></div></div>
      <div class="panel-body"><div class="form-row">
        <div class="field"><label for="${id}-p">Product</label><input id="${id}-p" value="PHP" list="${id}-products"><datalist id="${id}-products"><option>PHP</option><option>nginx</option><option>Apache httpd</option><option>Drupal</option></datalist></div>
        <div class="field"><label for="${id}-v">Version range</label><input id="${id}-v" value="< 8.2.20" placeholder="< 1.25.4, 8.1.x, >= 2.4"></div>
        ${gcWide ? `<div class="field"><label for="${id}-s">Scope</label><select id="${id}-s"><option>Government of Canada</option><option>PSD</option><option>PGS</option></select></div>` : ''}
        <div class="field"><label for="${id}-r">Reachability</label><select id="${id}-r"><option value="">All</option><option value="public">Public</option><option value="internal">Internal</option></select></div>
      </div><p class="note" id="${id}-sum" style="margin:10px 0 0"></p></div>
      <div class="tbl-wrap"><table><thead><tr>${gcWide ? '<th>Department</th>' : ''}<th>Domain</th><th>Component</th><th>Owner</th><th>Criticality</th><th>Reachability</th><th>Last seen</th></tr></thead><tbody id="${id}-body"></tbody></table></div>
    </div>`;
  }
  function bindComponentSearch(id, { gcWide }) {
    const run = () => {
      const p = $(`#${id}-p`).value.trim().toLowerCase(), v = $(`#${id}-v`).value, r = $(`#${id}-r`).value;
      const rows = gcComponents.filter((c) => (gcWide || c[0] === 'Health Canada') && (!p || c[2].toLowerCase() === p) && versionMatches(c[3], v) && (!r || c[6] === r));
      const depts = new Set(rows.map((c) => c[0]));
      $(`#${id}-sum`).innerHTML = `<b>${rows.length}</b> matching domains${gcWide ? ` in <b>${depts.size}</b> departments` : ''}. Sites that hide their version are listed as "version unknown".`;
      $(`#${id}-body`).innerHTML = rows.map((c) => `<tr>${gcWide ? `<td>${esc(c[0])}</td>` : ''}<td>${domainLink(c[1])}</td><td>${esc(c[2])} <span class="mono">${esc(c[3])}</span></td><td>${c[4] ? esc(c[4]) : '<span class="muted">Unset</span>'}</td><td><span class="badge">T${c[5]}</span></td><td>${reachPill(c[6])}</td><td class="muted">${c[7]}</td></tr>`).join('')
        || `<tr><td colspan="${gcWide ? 7 : 6}" class="muted">No matching domains.</td></tr>`;
    };
    $$(`#${id} input, #${id} select`).forEach((el) => el.addEventListener('input', run));
    $(`#${id} [data-csv]`).addEventListener('click', () => toast(gcWide ? 'Patch list exported to CSV. GC-wide exports are audit-logged.' : 'Patch list exported to CSV (mockup).'));
    run();
  }
  function viewOpComponents(scope) {
    const byProduct = {};
    derived.component.rows.forEach((r) => { (byProduct[r[0]] = byProduct[r[0]] || []).push([r[1], r[3].length]); });
    return crumbs('Operator', esc(scope), 'Components') +
      pageHead('Components / patch list', `What each web domain visibly runs, from passive fingerprints (headers, cookies, generator tags, TLS). When a vulnerability is announced, list every affected domain before any CVE or advisory mapping exists. ${wi('1.9')}`) +
      `<div class="kpis">${kpi('Web domains with an identified component', '68.4', '%', 'Coverage, passive detection only', null, '1.9')}${kpi('Distinct products', Object.keys(byProduct).length, '', 'Across 1,102 public domains', null, '1.9')}</div>
      <div class="split">${componentSearch('cs-op', { gcWide: false })}
        ${panel('Inventory by product', `<ul class="list">${Object.entries(byProduct).map(([prod, vs]) => `<li><strong class="grow">${esc(prod)}</strong><span class="muted mini">${vs.map(([v, n]) => `${esc(v)} (${n})`).join(' · ')}</span></li>`).join('')}</ul>`, { w: wi('1.9') })}</div>`;
  }

  // ───────── Operator · Asset detail · Graph (5.5) ─────────
  function graphPane(d) {
    const nodes = Object.entries(derived).flatMap(([k, v]) => v.rows.filter((r) => r[3].some(([dn]) => dn === d.name)).map((r) => ({ type: k, label: r[0], rel: r[3].find(([dn]) => dn === d.name)[1] })));
    const finds = exposures.filter((e) => e.asset === d.name && isOpen(e));
    const W = 640, rowH = 34, H = Math.max(120, nodes.length * rowH + 30), cx = 120, cy = H / 2;
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Asset graph for ${esc(d.name)}: ${nodes.length} derived assets. The table below lists the same links." style="width:100%;max-width:${W}px;height:auto">
      ${nodes.map((n, i) => { const y = 24 + i * rowH; return `<line x1="${cx + 90}" y1="${cy}" x2="${W - 290}" y2="${y}" stroke="var(--border-strong)" stroke-width="1.4"/><text x="${(cx + 90 + W - 290) / 2}" y="${(cy + y) / 2 - 4}" font-size="10" fill="var(--fg-muted)" text-anchor="middle">${esc(n.rel)}</text>
        <rect x="${W - 288}" y="${y - 12}" width="282" height="24" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)"/><text x="${W - 280}" y="${y + 4}" font-size="11.5" fill="var(--fg)"><tspan fill="var(--fg-muted)">${esc(n.type)}</tspan> ${esc(n.label.length > 30 ? n.label.slice(0, 29) + '…' : n.label)}</text>`; }).join('')}
      <rect x="${cx - 90}" y="${cy - 18}" width="180" height="36" rx="6" fill="var(--accent-soft)" stroke="var(--accent)"/><text x="${cx}" y="${cy + 4}" font-size="12" font-weight="700" fill="var(--fg)" text-anchor="middle">${esc(d.name)}</text></svg>`;
    return panel('Asset graph', (nodes.length ? svg : '<p class="muted" style="margin:0">No derived assets linked to this domain.</p>') +
      (finds.length ? `<div class="callout" style="margin-top:12px"><svg><use href="#i-info"/></svg><span><b>Fix this to clear ${finds.length} exposure${finds.length > 1 ? 's' : ''}:</b> ${finds.map((e) => `<span class="mono">${esc(e.gtag)}</span> ${esc(e.title)}`).join('; ')}</span></div>` : ''), { w: wi('5.5'), right: '<span class="muted mini">domainsToAssets · assetLinks</span>' }) +
      `<div style="margin-top:16px">${panel('Links (table view)', table(['Derived asset', 'Type', 'Relation'], nodes.map((n) => `<tr><td class="mono">${n.type === 'ip' ? ipLink(n.label) : esc(n.label)}</td><td><span class="badge">${n.type}</span></td><td class="mono mini">${esc(n.rel)}</td></tr>`), 'No links.'), { flush: true })}</div>`;
  }

  // ───────── Operator · IP detail (2.3) ─────────
  let ipName = '198.51.100.24';
  function viewOpIp(scope) {
    const info = ipInfo[ipName] || ipInfo['198.51.100.24'];
    const row = derived.ip.rows.find((r) => r[0] === ipName) || derived.ip.rows[0];
    const svcs = derived.service.rows.filter((r) => r[0].startsWith(ipName + ':'));
    const finds = exposures.filter((e) => (e.sub || '').startsWith(ipName) || row[3].some(([dn]) => dn === e.asset));
    return crumbs('Operator', esc(scope), '<a href="#op-assets">Assets</a>', 'IPs', `<span class="mono">${esc(ipName)}</span>`) +
      pageHead(`<span class="mono">${esc(ipName)}</span>`, `An IP asset with its ASN, provider and country, and every domain that resolves to it. It inherits org, scope and reachability from those domains. ${wi('2.3')}`) +
      `<div class="kpis">${kpi('ASN', esc(info.asn), '', 'Local IP-to-ASN database', null, '2.3')}${kpi('Provider', `<span style="font-size:1.1rem">${esc(info.provider)}</span>`, '', 'From the ASN', null, '2.3')}${kpi('Country', `<span style="font-size:1.1rem">${esc(info.country)}</span>`, '', 'Geolocation', null, '2.3')}${kpi('Reachability', reachPill(info.reach), '', 'Most public of its domains', null, '1.2')}</div>
      <div class="grid cols-2">
        ${panel('Domains on this IP', table(['Domain', 'Relation', 'First seen', 'Last seen'], row[3].map(([dn, rel]) => `<tr><td>${domainLink(dn)}</td><td class="mono mini">${esc(rel)}</td><td class="muted">${row[5]}</td><td class="muted">${row[6]}</td></tr>`)), { w: wi('2.3'), flush: true })}
        ${panel('Services (passive dataset)', table(['ip:port', 'Banner', 'Product'], svcs.map((r) => `<tr><td class="mono">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`), 'No services in the passive dataset.'), { w: wi('2.8'), flush: true })}
      </div>
      <div style="margin-top:16px">${panel('Findings on this IP and its domains', table(['Risk', 'Category', 'Finding', 'Status'], finds.map((e) => `<tr class="clickable" data-open="${e.id}"><td>${riskCell(e.risk)}</td><td>${catBadge(e.cat)}</td><td class="wrap">${esc(e.title)} ${gref(e)}</td><td>${statusPill(e.status)}</td></tr>`), 'No findings.'), { w: wi('1.1'), flush: true })}</div>`;
  }

  // ───────── Operator · Advisories (3.3) ─────────
  function viewOpAdvisories(scope) {
    return crumbs('Operator', esc(scope), 'Advisories') +
      pageHead('Advisories', `This department's view of each CCCS advisory: the domains it affects here and the patch list. ${wi('3.3')} ${wi('1.9')}`) +
      `<div class="banner-preview st-warn" style="margin-bottom:16px"><svg><use href="#i-warn"/></svg><div><b>AL26-026</b>: PHP before 8.2.20 is affected. ${orgAdvisories[0][3].length} of your domains are on the patch list. ${wi('1.7')}</div></div>` +
      orgAdvisories.map(([id, prod, range, hits, rem]) => `<div style="margin-bottom:16px">${panel(`${esc(id)} · ${esc(prod)} <span class="mono">${esc(range)}</span>`,
        `<div class="hdr-meta" style="padding:10px 14px"><span>Affected domains here <b>${hits.length}</b></span><span>Remediated <b>${rem}%</b></span><a href="#op-components" data-toast="Patch list opened with ${esc(prod)} ${esc(range)} (mockup).">Patch list</a></div>` +
        table(['Domain', 'Component', 'Owner', 'Finding'], hits.map((dn) => { const c = gcComponents.find((x) => x[1] === dn) || []; const f = exposures.find((e) => e.asset === dn && (e.type === 'advisory' || e.type === 'cve')); return `<tr${f ? ` class="clickable" data-open="${f.id}"` : ''}><td>${domainLink(dn)}</td><td>${esc(c[2] || prod)} <span class="mono">${esc(c[3] || '')}</span></td><td>${c[4] ? esc(c[4]) : '<span class="muted">Unset</span>'}</td><td>${f ? `<span class="mono">${esc(f.id)}</span> ${statusPill(f.status)}` : '<span class="muted">No finding yet (next match run)</span>'}</td></tr>`; }), 'No affected domains in this department.'),
        { w: wi('3.3'), flush: true })}</div>`).join('');
  }

  // ───────── Operator · Department exec mode (5.2) ─────────
  function viewOpExec(scope) {
    const name = scope.replace(/ \(\d+\)$/, '');
    const d = depts.find((x) => x[0] === name) || depts[0];
    const pctile = (i, higherBetter = true) => { const vals = depts.map((x) => x[i]); const below = vals.filter((v) => (higherBetter ? v < d[i] : v > d[i])).length; return Math.round((100 * below) / (vals.length - 1)); };
    const gcMedian = (i) => { const v = depts.map((x) => x[i]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    return crumbs('Operator', esc(scope), 'Exec mode') +
      pageHead(`${esc(d[0])}: exec mode`, `The exec screens scoped to one department, for its CIO or DG (an exec flag on the affiliation). Read-only, with this department's percentile against peers. ${wi('5.2')}`, '<a class="btn btn-white" href="#op-reports">Org report pack</a>') +
      `<div class="kpis">
        ${kpi('Fully web-compliant', d[1].toFixed(1), '%', `At Harden · ${pctile(1)}th percentile vs. peers`, 90, '5.2')}
        ${kpi('Fully email-compliant', d[2].toFixed(1), '%', `At Maintain · ${pctile(2)}th percentile vs. peers`, 90, '5.2')}
        ${kpi('Open criticals', d[12], '', `Threat exposure · GC median ${gcMedian(12)}`, null, '5.1')}
        ${kpi('MTTR (median)', d[13].toFixed(1), ' d', `GC median ${gcMedian(13).toFixed(1)} d`, null, '5.1')}
        ${kpi('SLA compliance', d[14], '%', 'Against this department\'s policy', null, '4.2')}
      </div>
      <div class="grid cols-2">
        ${panel('Controls vs. peers', table(['Control', '>This department', '>GC median', 'vs. peers'], [['HTTPS', 5], ['HSTS', 6], ['TLS', 7], ['SPF', 8], ['DKIM', 9], ['DMARC', 10]].map(([c, i]) => `<tr><td>${c}</td>${heat(d[i])}<td class="r num">${gcMedian(i).toFixed(1)}</td><td>${d[i] >= gcMedian(i) ? pill('st-pass', 'i-check', 'At or above median') : pill('st-warn', 'i-warn', 'Below median')}</td></tr>`)), { w: wi('5.2'), flush: true })}
        ${panel('Roadmap mix', `<div class="mini" style="margin-bottom:6px">Web</div>${stack(d[3], 'Web step mix')}<div class="mini" style="margin:12px 0 6px">Email (DMARC phases)</div>${stack(d[4], 'DMARC phase mix')}`, { w: wi('1.8') })}
      </div>
      <div style="margin-top:16px">${panel('Finding counts by type', table(TYPE_COLS.map(([l]) => '>' + l), [`<tr>${typeCounts(d).map((v) => `<td class="r num">${v}</td>`).join('')}</tr>`]), { w: wi('5.1'), flush: true })}</div>`;
  }

  // ───────── Admin · TBS review queue (1.3, 4.3) ─────────
  function viewAdminReview() {
    return crumbs('Admin', 'Platform', 'TBS review queue') +
      pageHead('TBS review queue', `Department false positives, risk acceptances, reachability overrides and compensating controls awaiting TBS review. Until reviewed, each shows as "Pending TBS review" and the finding still counts. For <span class="mono">gc_viewer</span> users with <span class="mono">gc:review</span>. ${wi('1.3')} ${wi('4.3')}`) +
      `<div class="kpis">${kpi('Awaiting review', tbsQueue.length, '', `${new Set(tbsQueue.map((r) => r[2])).size} departments`, null, '1.3')}${kpi('Oldest item', '23', ' d', 'Submitted 22 Nov', null, '1.3')}${kpi('Reviewed, 30 days', 41, '', '34 approved · 7 rejected', null, '1.3')}</div>` +
      panel('Pending items', `<div class="filterbar">${['False positive', 'Risk acceptance', 'Reachability override', 'Compensating control'].map((k) => `<button class="chip" type="button" aria-pressed="false">${k}</button>`).join('')}</div>` +
        table(['Kind', 'Finding or domain', 'Department', 'Requested by', 'Reason', 'Submitted', 'Effect once approved', ''], tbsQueue.map(([k, f, dept, by, why, when, eff]) =>
          `<tr><td><span class="badge">${esc(k)}</span></td><td class="mono mini wrap">${esc(f)}</td><td>${esc(dept)}</td><td class="mini">${esc(by)}</td><td class="wrap mini">${esc(why)}</td><td class="muted">${when}</td><td class="wrap mini">${esc(eff)}</td>
          <td><button class="btn btn-primary btn-sm" type="button" data-toast="Approved. Compliance numbers update on the next rollup; audit-logged (mockup).">Approve</button> <button class="btn btn-white btn-sm" type="button" data-toast="Rejected with a reason; the department is notified (mockup).">Reject</button></td></tr>`)) +
        '<div class="panel-body note">Reviewers can\'t change findings or accept risk; they decide whether a department decision changes GC compliance or exposure numbers. Every decision is audit-logged.</div>', { flush: true });
  }

  // ───────── Exec · GC overview ─────────
  function lineChart(el, series, labels, lo, hi) {
    const W = 720, H = 270, L = 40, R = 170, T = 12, B = 28;
    const x = (i) => L + (i * (W - L - R)) / (labels.length - 1);
    const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const ticks = []; for (let v = lo; v <= hi; v += 10) ticks.push(v);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Full compliance trend, December 2025 to November 2026. ${series.map((sr) => `${sr.name} rose from ${sr.values[0]}% to ${sr.values[sr.values.length - 1]}%`).join('; ')}.">`;
    s += ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join('');
    s += labels.map((m, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${m}</text>`).join('');
    const ends = series.map((sr) => ({ sr, y: y(sr.values[sr.values.length - 1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
    series.forEach((sr) => {
      s += `<path d="${sr.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')}" fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const li = sr.values.length - 1;
      s += `<circle cx="${x(li)}" cy="${y(sr.values[li])}" r="4" fill="${sr.color}" stroke="var(--bg-surface)" stroke-width="2"/>`;
    });
    ends.forEach(({ sr, y: ly }) => { s += `<text class="lbl" x="${W - R + 10}" y="${ly + 4}">${sr.name.replace('Fully ', '')} ${sr.values[sr.values.length - 1].toFixed(1)}%</text>`; });
    s += `<line class="xhair" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="var(--fg-muted)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>`;
    s += `<g class="xdots"></g><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" class="hit"/></svg><div class="tooltip" hidden></div>`;
    el.innerHTML = s;
    const svg = el.querySelector('svg'), tip = el.querySelector('.tooltip'), xh = el.querySelector('.xhair'), dots = el.querySelector('.xdots'), hit = el.querySelector('.hit');
    hit.addEventListener('mousemove', (ev) => {
      const r = svg.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - L) / (W - L - R)) * (labels.length - 1))));
      xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
      dots.innerHTML = series.map((sr) => `<circle cx="${x(i)}" cy="${y(sr.values[i])}" r="4" fill="${sr.color}" stroke="var(--bg-surface)" stroke-width="2"/>`).join('');
      tip.innerHTML = `<strong>${labels[i]} ${i === 0 ? 2025 : 2026}</strong>` + series.map((sr) => `<div class="row"><span><i class="swatch" style="background:${sr.color}"></i> ${sr.name}</span><span class="num">${sr.values[i].toFixed(1)}%</span></div>`).join('');
      tip.hidden = false;
      tip.style.left = Math.min(r.width - 190, (x(i) / W) * r.width + 12) + 'px'; tip.style.top = '8px';
    });
    hit.addEventListener('mouseleave', () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); dots.innerHTML = ''; });
  }
  const rankList = (rows, max, fmt) => `<div class="rank">${rows.map(([name, v]) => `<div class="rank-row"><span class="name"><a href="#gc-department" data-dept="${esc(name)}" title="${esc(name)}">${esc(name)}</a></span><span class="track"><span style="width:${(v / max) * 100}%"></span></span><span class="num r">${fmt(v)}</span></div>`).join('')}</div>`;
  function viewGcOverview() {
    const gap = depts.map((d) => [d[0], +(200 - d[1] - d[2]).toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const crit = depts.map((d) => [d[0], d[12]]).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return crumbs('Exec', 'Government of Canada', 'Overview') +
      pageHead('Government of Canada overview', 'Monitoring under PSD 4.3.1. Headline measures are full web and full email compliance. Threat exposure is reported separately. Every number drills down GC → department → domain → derived asset.',
        '<select class="savedview" aria-label="Period"><option>Last 12 months</option><option>Last 90 days</option><option>Fiscal year 2026–27</option></select><label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Reachability <select class="savedview"><option>All domains</option><option>Public only</option></select></label><a class="btn btn-primary" href="#gc-reports">Briefing pack</a>') +
      `<div class="kpis">
        ${kpi('Fully web-compliant', pct(gc.web[3], gc.total), '%', 'Domains at Harden · target 90% · <span class="delta-good">▲ 12.2</span> in 12 months', 90, '1.8')}
        ${kpi('Fully email-compliant', pct(gc.mail[3], gc.total), '%', 'Domains at Maintain · target 90% · <span class="delta-good">▲ 13.2</span> in 12 months', 90, '1.6')}
        ${kpi('Domains monitored', gc.total.toLocaleString('en-CA'), '', `${gc.public.toLocaleString('en-CA')} public · ${gc.internal.toLocaleString('en-CA')} internal ${wi('1.2')} · approved domains only`, null, '1.6')}
        ${kpi('Coverage', '78.6', '%', 'Assets with owner and criticality set · 9.4% of candidates unreviewed', null, '1.5')}
        ${kpi('New domains, 30 days', 412, '', 'From weekly discovery and CT logs', null, '2.5')}
      </div>
      <div class="grid cols-2">
        ${panel('Compliance roadmap mix', `<h3 class="mini" style="margin:0 0 6px">Web: ${WEB_STEPS.join(' → ')}</h3>${stepper(WEB_STEPS, WEB_STEP_HELP.map(() => ''), gc.web, gc.total)}
          <h3 class="mini" style="margin:16px 0 6px">Email (DMARC phases): ${MAIL_STEPS.join(' → ')}</h3>${stepper(MAIL_STEPS, MAIL_STEP_HELP.map(() => ''), gc.mail, gc.total)}`, { w: wi('1.8') })}
        ${panel('Full compliance trend', '<div class="chart" id="trend"></div>', { w: wi('1.6'), right: `<div class="legend">${trend.map((s) => `<span><i class="swatch" style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` })}
      </div>
      <h2 style="margin:24px 0 10px;font-size:1.05rem">Threat exposure <span class="muted mini" style="font-weight:400">counted separately from GC compliance</span></h2>
      <div class="kpis">
        ${kpi('Open criticals', 142, '', '<span class="delta-good">▼ 18</span> vs. October', null, '5.1')}
        ${kpi('Open KEV exposures', 37, '', '<span class="delta-bad">▲ 4</span> vs. October', null, '3.1')}
        ${kpi('Certificates from untrusted CAs', untrustedGcTotal, '', `Sample data · ${Object.keys(untrustedByDept).length} departments · list v${UNTRUSTED_LIST_VERSION}`, null, '2.25')}
        ${kpi('Certificates expiring in 30 days', 268, '', 'Across 61 departments', null, '2.4')}
        ${kpi('MTTR (median), critical', '3.4', ' d', 'Baseline 48 h · backfilled and false positives excluded', null, '5.1')}
        ${kpi('SLA compliance', 83, '%', 'Closed by due date · against each department policy', null, '4.2')}
      </div>
      <div class="grid cols-2">
        ${panel('Top 10 by gap to full compliance', rankList(gap, gap[0][1], (v) => v.toFixed(1)) + '<p class="note" style="margin:8px 0 0">Gap = (100 − web %) + (100 − email %).</p>', { w: wi('1.8') })}
        ${panel('Top 10 by open criticals', rankList(crit, crit[0][1], (v) => v), { w: wi('5.1') })}
      </div>
      <div style="margin-top:16px">${advisoriesPanel()}</div>`;
  }
  function advisoriesPanel() {
    return panel('Active advisories', `<div class="tbl-wrap"><table><thead><tr><th>Advisory</th><th>Affected product</th><th class="r">Departments</th><th class="r">Domains</th><th>Remediated</th><th>Issued</th><th></th></tr></thead><tbody>${advisories.map(([id, prod, range, dpt, a, rem, date]) =>
      `<tr><td><strong>${id}</strong></td><td>${esc(prod)} <span class="mono">${esc(range)}</span></td><td class="r">${dpt}</td><td class="r">${a}</td><td><div style="display:flex;gap:8px;align-items:center"><span class="progress" style="width:90px"><span style="width:${rem}%"></span></span><span class="num">${rem}%</span></div></td><td class="muted">${date}</td><td><a href="#gc-advisories" data-patch="${esc(prod)}|${esc(range)}">Patch list</a></td></tr>`).join('')}</tbody></table></div>`,
      { w: wi('3.3'), right: '<span class="muted mini">CSEMP government-wide impact</span>', flush: true });
  }

  // ───────── Exec · Department scorecards ─────────
  const dstate = { sort: 'web', scope: 'All verified', reach: 'All', tag: 'All' };
  function viewGcDepartments() {
    const tags = ['All', ...new Set(depts.flatMap((d) => d[16]))];
    return crumbs('Exec', 'Government of Canada', 'Departments') +
      pageHead('Department scorecards', `Ranked by full web and email compliance, with roadmap step mix and per-control pass rates as the breakdown. Threat exposure columns are separate. Select a department to open it. ${wi('1.5')} ${wi('5.2')}`) +
      `<div class="panel">
        <div class="filterbar">
          <label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Policy scope <select class="savedview" id="d-scope"><option>All verified</option><option>PSD</option><option>PGS</option></select></label>
          <label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Reachability ${wi('1.2')} <select class="savedview" id="d-reach"><option>All</option><option>Public</option><option>Internal</option></select></label>
          <span class="muted mini">Tag ${wi('1.10')}</span>${tags.map((tg) => `<button class="chip" type="button" data-dtag="${esc(tg)}" aria-pressed="${dstate.tag === tg}">${esc(tg)}</button>`).join('')}
        </div>
        <div class="tbl-wrap"><table id="dept-table"><caption class="sr-only">Department scorecards</caption><thead><tr>
          <th scope="colgroup" colspan="12" class="colgroup">GC compliance ${wi('1.5')} <span class="muted mini">(heatmap: compliance only; exposure added in 5.2)</span></th>
          <th scope="colgroup" colspan="2" class="colgroup">Coverage ${wi('1.5')}</th>
          <th scope="colgroup" colspan="4" class="colgroup">Threat exposure ${wi('5.1')}</th>
          <th scope="colgroup" colspan="${TYPE_COLS.length}" class="colgroup">Finding counts by type ${wi('5.1')}</th>
          <th></th>
        </tr><tr>
          <th><button type="button" data-dsort="name">Department</button></th>
          <th class="r"><button type="button" data-dsort="web" aria-sort="ascending">Web full % ▾</button></th>
          <th class="r"><button type="button" data-dsort="mail">Email full %</button></th>
          <th>Web step mix ${wi('1.8')}</th><th>DMARC phase mix</th>
          <th class="r">HTTPS</th><th class="r">HSTS</th><th class="r">TLS</th><th class="r">SPF</th><th class="r">DKIM</th><th class="r">DMARC</th><th>Web full, 6 mo</th>
          <th class="r">Owner set %</th><th class="r">Candidates unreviewed %</th>
          <th class="r"><button type="button" data-dsort="exposure">Exposure</button> ${wi('3.2')}</th>
          <th class="r"><button type="button" data-dsort="crit">Criticals</button></th>
          <th class="r">MTTR (median)</th><th class="r">SLA %</th>
          ${TYPE_COLS.map(([l, tg, w]) => `<th class="r" title="${esc(tg)}">${esc(l)} ${wi(w)}</th>`).join('')}<th></th>
        </tr></thead><tbody id="dept-body"></tbody></table></div>
        <div class="legend-inline" style="padding:8px 14px"><span><span class="stack" style="width:60px"><span class="s1" style="width:25%"></span><span class="s2" style="width:25%"></span><span class="s3" style="width:25%"></span><span class="s4" style="width:25%"></span></span> Step 1 → 4 (darker = further along)</span><span>Heat shading on compliance columns shows the gap to 100% (1.6); exposure is not shaded until 5.2.</span><span>Agents of Parliament are included and labelled (PSD 6.4.3).</span><span>Counts are approved domains only; accepted findings have their own column.</span></div>
      </div>`;
  }
  const heat = (v) => `<td class="r heat num" style="background:color-mix(in srgb, var(--heat) ${Math.min(70, Math.round((100 - v) * 2.6))}%, transparent)">${v.toFixed(1)}</td>`;
  const spark = (vals) => {
    const lo = Math.min(...vals) - 0.5, hi = Math.max(...vals) + 0.5;
    const pts = vals.map((v, i) => [2 + (i * 78) / (vals.length - 1), 21 - ((v - lo) / (hi - lo)) * 18]);
    return `<svg class="spark" viewBox="0 0 84 24" aria-hidden="true"><path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('')}" fill="none" stroke="var(--chart-1)" stroke-width="1.6"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.6" fill="var(--chart-1)"/></svg>`;
  };
  function renderDepts() {
    const idx = { web: 1, mail: 2, exposure: 11, crit: 12 };
    const rows = depts.filter((d) => dstate.tag === 'All' || d[16].includes(dstate.tag));
    rows.sort((a, b) => dstate.sort === 'name' ? a[0].localeCompare(b[0]) : (dstate.sort === 'web' || dstate.sort === 'mail') ? a[idx[dstate.sort]] - b[idx[dstate.sort]] : b[idx[dstate.sort]] - a[idx[dstate.sort]]);
    $('#dept-body').innerHTML = rows.map((d) => `<tr>
      <td><a href="#gc-department" data-dept="${esc(d[0])}">${esc(d[0])}</a>${aopBadge(d)}</td>${heat(d[1])}${heat(d[2])}
      <td style="min-width:110px">${stack(d[3], 'Web step mix')}</td><td style="min-width:110px">${stack(d[4], 'DMARC phase mix')}</td>
      ${[5, 6, 7, 8, 9, 10].map((k) => heat(d[k])).join('')}<td>${spark(d[15])}</td>
      ${coverage(d).map((v) => `<td class="r num">${v}%</td>`).join('')}
      <td class="r num"><strong>${d[11]}</strong></td><td class="r num">${d[12] || '<span class="muted">0</span>'}</td>
      <td class="r num">${d[13].toFixed(1)} d</td><td class="r num">${d[14]}%</td>
      ${typeCounts(d).map((v) => `<td class="r num">${v || '<span class="muted">0</span>'}</td>`).join('')}<td></td></tr>`).join('');
  }
  function bindDepts() {
    $$('#dept-table [data-dsort]').forEach((b) => b.addEventListener('click', () => {
      dstate.sort = b.dataset.dsort;
      $$('#dept-table [data-dsort]').forEach((x) => { x.removeAttribute('aria-sort'); x.textContent = x.textContent.replace(' ▾', ''); });
      b.setAttribute('aria-sort', 'descending'); b.textContent += ' ▾'; renderDepts();
    }));
    $$('[data-dtag]').forEach((b) => b.addEventListener('click', () => { dstate.tag = b.dataset.dtag; $$('[data-dtag]').forEach((x) => x.setAttribute('aria-pressed', x === b)); renderDepts(); }));
    renderDepts();
  }

  // ───────── Exec · Department detail ─────────
  let deptName = 'Health Canada';
  function viewGcDepartment() {
    const d = depts.find((x) => x[0] === deptName) || depts[0];
    return crumbs('Exec', '<a href="#gc-departments">Departments</a>', esc(d[0])) +
      pageHead(esc(d[0]) + aopBadge(d), `Same measures as the GC overview for one department, read-only. ${wi('1.6')}`, `<a class="btn btn-primary" href="#op-overview" data-drill="${esc(d[0])}">Open operator view (read-only)</a>`) +
      `<div class="kpis">${kpi('Fully web-compliant', d[1].toFixed(1), '%', 'At Harden · target 90%', 90, '1.8')}${kpi('Fully email-compliant', d[2].toFixed(1), '%', 'At Maintain · target 90%', 90, '1.6')}${kpi('Open criticals', d[12], '', 'Threat exposure', null, '5.1')}${kpi('MTTR (median)', d[13].toFixed(1), ' d', 'Threat exposure', null, '5.1')}${kpi('Untrusted-CA certificates', untrustedByDept[d[0]] || 0, '', 'Sample data', null, '2.25')}${kpi('SLA compliance', d[14], '%', 'Department policy', null, '4.2')}</div>
      <div style="margin-bottom:16px">${panel('Finding counts by type', table(TYPE_COLS.map(([l]) => '>' + l), [`<tr>${typeCounts(d).map((v) => `<td class="r num">${v}</td>`).join('')}</tr>`]), { w: wi('5.1'), flush: true })}</div>
      <div class="grid cols-2">
        ${panel('Roadmap mix', `<div class="mini" style="margin-bottom:6px">Web</div>${stack(d[3], 'Web step mix')}<div class="mini" style="margin:12px 0 6px">Email (DMARC phases)</div>${stack(d[4], 'DMARC phase mix')}
          <div class="legend-inline">${WEB_STEPS.map((s, i) => `<span>${i + 1} ${s} / ${MAIL_STEPS[i]}: ${d[3][i]}% / ${d[4][i]}%</span>`).join('')}</div>`, { w: wi('1.8') })}
        ${panel('Domains furthest from full compliance', `<ul class="list">${domains.filter((x) => x.web < 3 || x.mail < 3).slice(0, 6).map((x) => `<li><span class="grow mono">${esc(x.name)}</span><span class="badge">Web ${WEB_STEPS[x.web]}</span><span class="badge">Email ${MAIL_STEPS[x.mail]}</span></li>`).join('')}</ul>`, { w: wi('3.2') })}
      </div>`;
  }

  // ───────── Exec · Threat & advisory impact ─────────
  let patchPreset = null;
  function viewGcAdvisories() {
    return crumbs('Exec', 'Government of Canada', 'Advisories & patches') +
      pageHead('Threat & advisory impact', `Per CCCS advisory, KEV entry, major CVE or component search: affected departments and domains, and remediation progress over time (CSEMP government-wide impact assessment). ${wi('1.9')} ${wi('3.1')} ${wi('3.3')}`) +
      advisoriesPanel() + `<div style="margin-top:16px">${componentSearch('cs-gc', { gcWide: true })}</div>`;
  }

  // ───────── Admin ─────────
  function viewAdminHealth() {
    const sPill = { ok: '<span class="pill st-pass"><svg><use href="#i-check"/></svg>Healthy</span>', degraded: '<span class="pill st-warn"><svg><use href="#i-warn"/></svg>Degraded</span>', suspended: '<span class="pill st-unknown"><svg><use href="#i-pause"/></svg>Suspended</span>' };
    return crumbs('Admin', 'Platform', 'Platform health') +
      pageHead('Platform health', `Scanner runs, NATS queue depth, dead-letter messages and weekly discovery runs. ${wi('0.9')}`, '<button class="btn btn-white" type="button">Replay dead letters</button><button class="btn btn-catchy" type="button">Run dispatcher now</button>') +
      `<div class="kpis">
        ${kpi('Pipeline components', 15, ' / 16', 'healthy · 1 degraded · 1 suspended')}
        ${kpi('SCANS queue depth', '1,942', '', 'Draining at about 160 per minute')}
        ${kpi('Dead-letter messages', '<span style="color:var(--fail)">27</span>', '', 'web-scanner timeouts (24 h)')}
        ${kpi('Weekly discovery', '96', ' / 98 orgs', 'Sun 29 Nov 02:00 · 2 failed', null, '2.1')}
        ${kpi('Findings ingested, 24 h', '8,311', '', '212 new · 1,047 auto-resolved', null, '1.1')}
      </div>
      ${panel('Scanners and services', `<div class="tbl-wrap"><table><thead><tr><th>Component</th><th>Trigger</th><th>Subject / output</th><th>Status</th><th>Last run</th><th class="r">Failures 24 h</th><th class="r">Backlog</th><th>Plan</th></tr></thead><tbody>${scanners.map(([n, tr, sub, st, last, fail, back, w]) =>
        `<tr><td class="mono">${n}</td><td class="muted">${tr}</td><td class="mono muted">${sub}</td><td>${sPill[st]}</td><td class="num">${last}</td><td class="r num ${fail ? 'due-breach' : ''}">${fail}</td><td class="r num">${back}</td><td>${w ? wi(w) : '<span class="muted">today</span>'}</td></tr>`).join('')}</tbody></table></div>
        <div class="panel-body note">The EASM integration (seeding, labelling, CVE import) is retired ${wi('0.11')}; weekly discovery and the CT monitor replace it.</div>`, { right: '<span class="muted mini">America/Toronto</span>', flush: true })}
      <div class="grid cols-2e" style="margin-top:16px">
        ${panel('Feature flags', `<div class="tbl-wrap"><table><thead><tr><th>Flag</th><th>Audience</th><th>State</th></tr></thead><tbody>${flags.map(([k, a, on]) => `<tr><td class="mono">${k}</td><td class="muted">${a}</td><td>${on ? '<span class="pill st-pass"><svg><use href="#i-check"/></svg>On</span>' : '<span class="pill st-unknown"><svg><use href="#i-circle"/></svg>Off</span>'}</td></tr>`).join('')}</tbody></table></div>`, { w: wi('1.7'), right: '<a href="#admin-flags" class="muted">Manage</a>', flush: true })}
        ${panel('Recent audit events', `<ul class="list">${audit.map(([a, tt, by, when]) => `<li><div class="grow"><strong>${a}</strong><div class="muted"><span class="mono">${esc(tt)}</span> · ${by}</div></div><span class="muted">${when}</span></li>`).join('')}</ul>`, { right: '<a href="#admin-audit" class="muted">Audit log</a>' })}
      </div>`;
  }
  function viewAdminTags() {
    return crumbs('Admin', 'Platform', 'Tags & rules') +
      pageHead('Tags & rules', `One shared tag catalogue for every user. Each tag has a category; each assignment is applied by the system (a versioned rule) or by an operator. ${wi('1.10')}`, '<button class="btn btn-white" type="button">Merge tags</button><button class="btn btn-primary" type="button">New rule</button>') +
      `<div class="split">
        ${panel('Categories', `<div class="tbl-wrap"><table><thead><tr><th>Category</th><th>Examples</th><th>Applied by</th><th>Reportable</th><th class="r">Assignments</th></tr></thead><tbody>${tagCatalogue.map(([c, ex, by, rep, n]) =>
          `<tr><td class="mono">${c}</td><td class="wrap mini">${esc(ex)}</td><td>${by}</td><td>${rep ? 'Yes' : '<span class="muted">No</span>'}</td><td class="r num">${n.toLocaleString('en-CA')}</td></tr>`).join('')}</tbody></table></div>`, { flush: true })}
        ${panel('System tag rules', `<div class="tbl-wrap"><table><thead><tr><th>Rule</th><th>When</th><th>Tag</th><th>Version</th></tr></thead><tbody>${tagRules.map(([r, w, tg, v]) =>
          `<tr><td class="mono">${r}</td><td class="mini">${esc(w)}</td><td><span class="tag sys"><svg><use href="#i-cog"/></svg>${esc(tg)}</span></td><td class="muted">${v}</td></tr>`).join('')}</tbody></table></div>`, { flush: true })}
      </div>`;
  }
  // Shared by the screens below.
  const pill = (cls, icon, text) => `<span class="pill ${cls}"><svg><use href="#${icon}"/></svg>${esc(text)}</span>`;
  const onOff = (on) => on ? pill('st-pass', 'i-check', 'On') : pill('st-unknown', 'i-circle', 'Off');
  const table = (head, rows, empty = 'Nothing to show.') => `<div class="tbl-wrap"><table><thead><tr>${head.map((h) => `<th${h.startsWith('>') ? ' class="r"' : ''}>${h.replace(/^>/, '')}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">${empty}</td></tr>`}</tbody></table></div>`;
  const findingCell = (id) => { const e = exposures.find((x) => x.id === id); return `<td class="wrap"><span class="mono">${id}</span>${e ? `<div class="muted mini">${esc(e.title)}</div>` : ''}</td>`; };

  // ───────── Operator · Email / DMARC ─────────
  let dmarcDomain = null;
  const mailDomains = () => domains.filter((d) => dmarcStats[d.name]);
  const passCell = (v) => v == null ? '<td class="r muted">—</td>' : heat(v);
  function viewOpDmarc(scope) {
    const rows = mailDomains();
    const total = rows.reduce((n, d) => n + dmarcStats[d.name][3], 0);
    const pass = rows.reduce((n, d) => n + (dmarcStats[d.name][0] || 0) * dmarcStats[d.name][3], 0) / total;
    return crumbs('Operator', esc(scope), 'Email / DMARC') +
      pageHead('Email / DMARC', `Aggregate DMARC reports (RUA) per domain for the last 30 days. Each domain's DMARC phase is the same step as on the email roadmap. ${wi('1.4')}`,
        '<select class="savedview" aria-label="Period"><option>Last 30 days</option><option>Last 90 days</option><option>Last 12 months</option></select><button class="btn btn-white" type="button" data-toast="Exported DMARC summary to CSV (mockup).">Export CSV</button>') +
      `<div class="kpis">
        ${kpi('DMARC pass rate', pass.toFixed(1), '%', `${total.toLocaleString('en-CA')} messages, 30 days`, null, '1.4')}
        ${kpi('At Maintain (reject / quarantine)', rows.filter((d) => d.mail === 3).length, ` / ${rows.length}`, 'Sample domains on this page', null, '1.8')}
        ${kpi('Domains with no DMARC record', rows.filter((d) => dmarcStats[d.name][3] === 0).length, '', 'Blocking tag dmarc2', null, '1.8')}
        ${kpi('Unknown senders failing DMARC', '1,204', '', 'Messages from unlisted sources')}
      </div>
      ${panel('Domain summary', table(['Domain', 'DMARC phase', 'Policy', '>Pass %', '>SPF aligned %', '>DKIM aligned %', '>Messages', ''], rows.map((d) => {
        const [p, spf, dkim, vol, pol] = dmarcStats[d.name];
        return `<tr class="${dmarcDomain === d.name ? 'selected-row' : ''}"><td>${domainLink(d.name)}</td><td>${stepBadge(MAIL_STEPS, d.mail)}</td><td class="mono mini">${esc(pol)}</td>${passCell(p)}${passCell(spf)}${passCell(dkim)}<td class="r num">${vol.toLocaleString('en-CA')}</td>
          <td>${vol ? `<button class="btn btn-white btn-sm" type="button" data-dmarc="${esc(d.name)}">Report</button>` : '<a href="#op-exposures" data-gtag="dmarc2">View finding</a>'}</td></tr>`;
      })), { w: wi('1.4'), right: '<span class="muted mini">dmarcSummaries · DmarcByDomainPage</span>', flush: true })}
      <div id="dmarc-report" style="margin-top:16px">${dmarcReport()}</div>`;
  }
  function dmarcReport() {
    if (!dmarcDomain) return '<p class="note">Select <b>Report</b> on a domain to see its sending sources and failure breakdown.</p>';
    const [p, , , vol, pol] = dmarcStats[dmarcDomain];
    const d = domainByName[dmarcDomain];
    return `<div class="grid cols-2">
      ${panel(`DMARC report: <span class="mono">${esc(dmarcDomain)}</span>`, `<div class="hdr-meta" style="padding:10px 14px">Phase ${stepBadge(MAIL_STEPS, d.mail)}<span>Policy <b class="mono">${esc(pol)}</b></span><span>Pass <b>${p}%</b></span><span>${vol.toLocaleString('en-CA')} messages</span></div>` +
        table(['Sending source', 'Host / IP', '>Messages', 'SPF', 'DKIM', 'DMARC', 'Disposition'], dmarcSources.map(([s, host, share, spf, dkim, dm, disp]) =>
          `<tr><td>${esc(s)}</td><td class="mono mini">${esc(host)}</td><td class="r num">${Math.round(vol * share).toLocaleString('en-CA')}</td><td>${ctlPill(spf)}</td><td>${ctlPill(dkim)}</td><td>${ctlPill(dm)}</td><td class="mono mini">${disp}</td></tr>`)),
        { w: wi('1.4'), right: '<span class="muted mini">DmarcReportPage</span>', flush: true })}
      ${panel('Failure breakdown', `<div class="rank">${dmarcFailReasons.map(([r, share]) => `<div class="rank-row"><span class="name" title="${esc(r)}">${esc(r)}</span><span class="track"><span style="width:${share * 100}%;background:var(--chart-2)"></span></span><span class="num r">${Math.round(share * 100)}%</span></div>`).join('')}</div>
        <p class="note" style="margin:10px 0 0">Share of the ${Math.round(vol * (1 - p / 100)).toLocaleString('en-CA')} failing messages. Register legitimate senders in SPF and sign them with DKIM before moving to p=reject.</p>`)}
    </div>`;
  }

  // ───────── Operator · Validation ─────────
  const scanStatus = { queued: ['st-unknown', 'i-clock', 'Queued'], running: ['st-warn', 'i-pulse', 'Running'], done: ['st-pass', 'i-check', 'Done'] };
  const resultPill = { confirmed: ['st-fail', 'i-warn', 'Confirmed'], fixed: ['st-pass', 'i-check', 'Fixed'], 'not-reproducible': ['st-info', 'i-info', 'Not reproducible'] };
  function viewOpValidation(scope) {
    return crumbs('Operator', esc(scope), 'Validation') +
      pageHead('Validation', `Is it real, and is it fixed? On-demand rescans with live status, open validation requests, and evidence recorded from departmental, SSC, CCCS and HackerOne testing. ${wi('0.5')} ${wi('4.1')}`,
        '<button class="btn btn-white mutating" type="button" data-toast="Validation requested from the Health Canada security lead (mockup).">Request validation</button><button class="btn btn-primary mutating" type="button" data-toast="Record validation opens the evidence form (mockup).">Record validation</button>') +
      sectionLayout('validation', [
        { id: 'rescans', title: 'Rescan requests', wi: '0.5', after: bindValidation, render: () => `${panel('Rescan requests', `<div class="filterbar mutating"><div class="form-row" style="flex:1">
          <div class="field"><label for="rs-domain">Domain</label><select id="rs-domain">${domains.map((d) => `<option>${esc(d.name)}</option>`).join('')}</select></div>
          <div class="field" style="flex:0 1 140px"><label for="rs-type">scanType</label><select id="rs-type"><option>WEB</option><option>DNS</option></select></div>
          <button class="btn btn-primary" type="button" id="rs-go">Request rescan</button></div>
          <span class="muted mini">One pending request per domain and scan type (30-minute guard) · per-user and per-org rate limits</span></div>
        <div class="tbl-wrap"><table><thead><tr><th>Domain</th><th>scanType</th><th>Requested by</th><th>Requested</th><th>Status</th></tr></thead><tbody id="rs-body"></tbody></table></div>`, { w: wi('0.5'), right: '<span class="muted mini">scans.requests_priority · live status subscription</span>', flush: true })}` },
        { id: 'requests', title: 'Open validation requests', wi: '4.1', render: () => `${panel('Open validation requests', table(['Finding', 'Requested by', 'Sent to', 'Requested', 'State'], validationRequests.map(([id, by, to, when, st]) =>
          `<tr class="clickable" data-open="${id}">${findingCell(id)}<td>${esc(by)}</td><td class="wrap mini">${esc(to)}</td><td class="muted">${when}</td><td>${pill('st-warn', 'i-clock', st)}</td></tr>`)), { w: wi('4.1'), flush: true })}` },
        { id: 'sources', title: 'Evidence sources', wi: '4.1', render: () => `${panel('Evidence sources', `<ul class="list">
          <li><span class="badge">department</span><span class="grow">Retests and internal assessments. Unclassified attachments allowed.</span></li>
          <li><span class="badge">ssc</span><span class="grow">Vulnerability scans and penetration tests. Protected B: reference only.</span></li>
          <li><span class="badge">cccs</span><span class="grow">Assessments and advisories. Protected B: reference only.</span></li>
          <li><span class="badge">hackerone</span><span class="grow">Researcher-validated reports, linked by report ID. ${wi('4.5')}</span></li></ul>
          <p class="note" style="margin:8px 0 0"><b>Fixed</b> is a validation result, not a status. It triggers a Tracker rescan, and the finding moves to Resolved once two covering scans no longer see it.</p>`, { w: wi('4.1') })}` },
        { id: 'evidence', title: 'Recorded validation evidence', wi: '4.1', render: () => `${panel('Recorded validation evidence', table(['Finding', 'Source', 'Result', 'Evidence', 'Tested', 'Recorded by'], validationEvidence.map(([id, src, res, ev, when, by, ref]) =>
        `<tr class="clickable" data-open="${id}">${findingCell(id)}<td><span class="badge">${src}</span></td><td>${pill(...resultPill[res])}</td>
        <td class="wrap mini">${ref ? '<span class="pill st-info" title="Protected B report: Tracker stores the system, report ID and date only"><svg><use href="#i-info"/></svg>Reference only</span> ' : ''}${esc(ev)}</td><td class="muted">${when}</td><td>${esc(by)}</td></tr>`)), { w: wi('4.1'), right: '<span class="muted mini">findings.validation · audit-logged</span>', flush: true })}` },
      ]);
  }
  function renderRescans() {
    const body = $('#rs-body'); if (!body) return;
    body.innerHTML = rescans.map(([dn, type, by, when, st]) => `<tr><td>${domainLink(dn)}</td><td><span class="badge">${type}</span></td><td>${esc(by)}</td><td class="muted">${when}</td><td>${pill(...scanStatus[st])}</td></tr>`).join('');
  }
  let rescanTimer;
  function bindValidation() {
    renderRescans();
    const btn = $('#rs-go');
    btn.addEventListener('click', () => {
      rescans.unshift([$('#rs-domain').value, $('#rs-type').value, 'You', 'just now', 'queued']);
      renderRescans(); toast('Rescan queued on scans.requests_priority (mockup).');
    });
    // Simulated live status: advance one request per tick while this page is open.
    const tick = () => {
      if (current !== 'op-validation' || !document.body.contains(btn)) return;
      const next = rescans.find((r) => r[4] === 'running') || rescans.find((r) => r[4] === 'queued');
      if (next) { next[4] = next[4] === 'queued' ? 'running' : 'done'; renderRescans(); }
      rescanTimer = setTimeout(tick, 2500);
    };
    clearTimeout(rescanTimer);
    rescanTimer = setTimeout(tick, 2500);
  }

  // ───────── Operator · Reports ─────────
  let reportSplit = 'environment';
  function viewOpReports(scope) {
    const packs = [
      ['Org report pack', 'PDF summary for the CIO and CSO: full web and email compliance, roadmap mix, threat exposure, SLA performance and top risks.', 'PDF', '5.3'],
      ['Domain statuses', 'Every domain with its controls, roadmap steps, reachability, owner and tags. Same export as today.', 'CSV', '1.4'],
      ['RCP evidence pack', 'Evidence for the deputy head\'s Risk and Compliance Process attestation (security and technology areas). Not sent to TBS.', 'PDF + CSV', '5.3'],
      ['Exposure export', 'Any saved view of the exposure queue, with risk factors, assignee, due date and validation.', 'CSV', '5.4'],
    ];
    return crumbs('Operator', esc(scope), 'Reports') +
      pageHead('Reports', `Generate org and Risk and Compliance Process (RCP) evidence packs, and schedule recurring reports. Generation is audit-logged. ${wi('5.3')} ${wi('5.4')}`) +
      `<div class="kpis" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${packs.map(([n, d, f, w]) => `<div class="kpi"><div class="kpi-label">${n} ${wi(w)}</div><p class="mini" style="margin:4px 0 8px;flex:1">${d}</p>
        <div class="kpi-foot"><span class="badge">${f}</span><button class="btn btn-white btn-sm" type="button" style="margin-left:auto" data-toast="${esc(n)} generated for ${esc(scope)}. Download link expires in 24 hours (mockup).">Generate</button></div></div>`).join('')}</div>
      <div class="split">
        ${panel('Report preview: split by tag', `<div class="filterbar"><label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Split by category <select class="savedview" id="rp-split">${Object.keys(tagSplit).map((c) => `<option ${c === reportSplit ? 'selected' : ''}>${c}</option>`).join('')}</select></label><span class="muted mini">Charts and tables split or filter by tag category. No sector grouping.</span></div><div id="rp-body">${reportSplitTable()}</div>`, { w: wi('1.10'), flush: true })}
        ${panel('Generation history', `<ul class="list">${reportHistory.map(([n, per, by, when, f]) => `<li><div class="grow"><strong>${esc(n)}</strong><div class="muted mini">${esc(per)} · ${esc(by)}</div></div><span class="badge">${f}</span><span class="muted num mini">${when}</span><a href="#op-reports" data-toast="Download started (mockup).">Download</a></li>`).join('')}</ul>`, { w: wi('5.3') })}
      </div>
      <div style="margin-top:16px">${panel('Scheduled reports', table(['Report', 'Scope / split', 'Cadence', 'Recipients', 'Next run', '<span class="mutating">Actions</span>'], reportSchedules.map(([n, sc, cad, to, next]) =>
        `<tr><td><strong>${esc(n)}</strong></td><td class="wrap mini">${esc(sc)}</td><td>${esc(cad)}</td><td>${esc(to)}</td><td class="muted">${next}</td><td class="mutating"><button class="btn btn-white btn-sm" type="button">Edit</button> <button class="btn btn-white btn-sm" type="button">Pause</button></td></tr>`)),
        { w: wi('5.4'), right: '<button class="btn btn-primary btn-sm mutating" type="button" data-toast="New schedule form (mockup).">New schedule</button>', flush: true })}</div>`;
  }
  function reportSplitTable() {
    return table([`Tag (${reportSplit})`, '>Domains', '>Web full %', '>Email full %', '>Open threat exposures'], tagSplit[reportSplit].map(([v, n, w, m, x]) =>
      `<tr><td>${v === 'untagged' ? '<span class="muted">untagged</span>' : `<span class="tag"><i>${reportSplit}:</i>${esc(v)}</span>`}</td><td class="r num">${n.toLocaleString('en-CA')}</td>${heat(w)}${heat(m)}<td class="r num">${x}</td></tr>`));
  }
  function bindReports() {
    $('#rp-split').addEventListener('change', (ev) => { reportSplit = ev.target.value; $('#rp-body').innerHTML = reportSplitTable(); });
  }

  // ───────── Operator · Org settings (org admins only) ─────────
  let settingsTab = 'users';
  const SETTINGS_TABS = [['users', 'Users'], ['tags', 'Tags'], ['email', 'Primary email domain'], ['sla', 'SLA policy'], ['cvd', 'CVD / HackerOne'], ['integrations', 'Integrations'], ['audit', 'Audit log']];
  function viewOpSettings(scope) {
    return crumbs('Operator', esc(scope), 'Org settings') +
      pageHead('Org settings', `Settings for ${esc(scope)}. Only org admins and owners see this page; every change is audit-logged. ${wi('1.4')}`) +
      sectionLayout('settings', SETTINGS_TABS.map(([k, l]) => ({ id: k, title: l, render: () => settingsPane(scope, k) })));
  }
  function settingsPane(scope, tab) {
    if (tab === 'users') return panel('Users and risk authority', table(['User', 'Email', 'Role', 'Risk authority', 'Last sign-in', ''], orgUsers.map(([n, em, role, ra, last]) => {
      const self = n === 'A. Singh'; // the signed-in org admin in this preview
      return `<tr><td><strong>${esc(n)}</strong>${self ? ' <span class="muted mini">(you)</span>' : ''}</td><td class="mono mini">${esc(em)}</td><td><span class="badge">${role}</span></td><td><label class="toggle" ${self ? 'title="You can\'t grant or remove your own risk authority"' : ''}><input type="checkbox" ${ra ? 'checked' : ''} ${self ? 'disabled' : `data-toast="Risk authority ${ra ? 'removed from' : 'granted to'} ${esc(n)} by you. Audit-logged (mockup)."`}>${ra ? 'Holds authority' : '<span class="muted">No</span>'}</label>${self ? '<div class="muted mini">Granted by K. Nguyen (owner)</div>' : ''}</td><td class="muted">${last}</td><td><button class="btn btn-white btn-sm" type="button">Edit role</button></td></tr>`;
    })) +
      '<div class="panel-body note">Risk authority (riskAuthority) is granted by an org owner or admin, never to themselves. Only holders can approve risk acceptances, and never their own request. gc_viewer and super admins cannot approve.</div>',
      { w: `${wi('1.4')}${wi('4.3')}`, right: '<button class="btn btn-primary btn-sm" type="button" data-toast="Invitation sent (mockup).">Invite user</button>', flush: true });
    if (tab === 'tags') return panel('Operator tags', table(['Category', 'Tag', '>Domains', ''], operatorTags.map(([c, l, n]) =>
      `<tr><td class="mono">${c}</td><td><span class="tag"><i>${c}:</i>${esc(l)}</span></td><td class="r num">${n}</td><td><button class="btn btn-white btn-sm" type="button">Rename</button> <button class="btn btn-white btn-sm" type="button">Remove</button></td></tr>`)) +
      '<div class="panel-body note">Operators add tags from the shared catalogue. System tags (technology, status, some hosting) come from versioned rules and cannot be edited here. <a href="#op-assets">Tag domains in Assets</a>.</div>',
      { w: wi('1.10'), right: '<button class="btn btn-primary btn-sm" type="button">New tag</button>', flush: true });
    if (tab === 'sla') return panel('SLA policy', table(['Severity', 'GC-recommended baseline (VMG)', 'Department value', 'Difference'], slaPolicy.map(([c, base, mine]) =>
      `<tr><td>${sevBadge({ Critical: 'critical', High: 'high', Medium: 'medium', Low: 'low' }[c])}</td><td class="num">${base}</td><td><input class="savedview" style="width:80px" value="${mine}" aria-label="${c} SLA"></td><td>${base === mine ? '<span class="muted">Matches baseline</span>' : pill('st-warn', 'i-warn', 'Longer than baseline')}</td></tr>`)) +
      '<div class="panel-body form-row"><div class="note" style="flex:1">Set under the departmental patch management plan (DSD 4.3.27). Tracker sets each finding\'s due date from these values and its severity (a KEV due date wins when earlier); operators can override a date with a reason. SLAs apply to both categories. Exec SLA compliance is measured against these values, with the GC baseline shown alongside.</div><button class="btn btn-primary" type="button" data-toast="SLA policy saved. Audit-logged (mockup).">Save policy</button></div>',
      { w: wi('4.2'), flush: true });
    if (tab === 'cvd') return `<div class="kpis">${kpi('Sync health', '<span class="pill st-pass" style="font-size:.9rem"><svg><use href="#i-check"/></svg>Healthy</span>', '', 'Last pull 1 Dec 03:00 · last push 30 Nov 17:12', null, '4.5')}${kpi('Assets in scope', 14, '', 'Synced to HackerOne scope', null, '4.5')}${kpi('Open reports', 3, '', '1 past five business days', null, '4.5')}${kpi('security.txt coverage', 71, '%', 'DSD-G Web 4.5 · web5', null, '0.13')}</div>` +
      panel('HackerOne program', `<dl class="kv"><dt>Program</dt><dd class="mono">hackerone.com/health-canada (sample)</dd><dt>Enrolled</dt><dd>3 Mar 2026 · cvd-enrollment</dd><dt>Two-way sync</dt><dd>Tracker status → H1 state; H1 state → Tracker</dd><dt>Researcher data</dt><dd>Minimised: report ID, title, severity, state, URL</dd><dt>Privacy</dt><dd>PIA approved 12 Feb 2026 · privacy notice published</dd></dl>`,
        { w: wi('4.5'), right: `<button class="btn btn-white btn-sm" type="button" data-toast="Sync requested (mockup).">Sync now</button>` });
    if (tab === 'integrations') return `<div class="grid cols-2e">
      ${panel('API tokens', table(['Name', 'Scopes', 'Created by', 'Expires', 'Last used'], apiTokens.map(([n, sc, by, , exp, used]) => `<tr><td><strong>${esc(n)}</strong></td><td class="mono mini wrap">${esc(sc)}</td><td>${esc(by)}</td><td class="muted">${exp}</td><td class="muted">${used}</td></tr>`)) +
        '<div class="panel-body note">Tokens are hashed. The value is shown once, when it is created.</div>', { w: wi('4.4'), right: '<button class="btn btn-primary btn-sm" type="button" data-toast="Token created: trk_live_8f2c…e91a. Copy it now; it will not be shown again (mockup).">New token</button>', flush: true })}
      ${panel('Webhooks', table(['URL', 'Events', 'Last delivery'], webhooks.map(([u, ev, st, when]) => `<tr><td class="mono mini">${esc(u)}</td><td class="mono mini wrap">${esc(ev)}</td><td>${st === 'ok' ? pill('st-pass', 'i-check', when) : pill('st-fail', 'i-x', `Failing · ${when}`)}</td></tr>`)) +
        '<div class="panel-body note">Payloads are signed with HMAC and retried with backoff. <a href="#op-settings" data-toast="Test delivery sent (mockup).">Send test delivery</a></div>', { w: wi('4.4'), right: '<button class="btn btn-white btn-sm" type="button">Add webhook</button>', flush: true })}
      </div><div style="margin-top:16px">${panel('Ticketing connectors', `<ul class="list">
        <li><strong class="grow">ServiceNow</strong>${pill('st-pass', 'i-check', 'Connected')}<span class="muted mini">hc.service-now.com · agreement ref HC-TBS-ITSM-01 · 23 open tickets</span><button class="btn btn-white btn-sm" type="button">Configure</button></li>
        <li><strong class="grow">Jira</strong>${pill('st-unknown', 'i-circle', 'Not configured')}<span class="muted mini">Needs a written arrangement (PGS 4.1.9)</span><button class="btn btn-white btn-sm" type="button">Set up</button></li></ul>`, { w: wi('4.4') })}</div>`;
    if (tab === 'email') return panel('Primary email domain', `<div class="form-row" style="margin-bottom:12px"><div class="field"><label for="pe-domain">Primary email domain</label><input id="pe-domain" value="hc-sc.gc.ca"></div>
        <div class="field"><label for="pe-alias">Reversed-acronym alias (built by dns-processor)</label><input id="pe-alias" value="sc-hc.gc.ca" readonly></div><button class="btn btn-primary" type="button" data-toast="Primary email domain saved. Audit-logged (mockup).">Save</button></div>
      <dl class="kv"><dt>Pre-filled from</dt><dd>The domain with the most MX traffic in DMARC data (30 days)</dd><dt>Alias check</dt><dd>${pill('st-pass', 'i-check', 'sc-hc.gc.ca exists with MX, SPF, DKIM and DMARC')} <span class="mono mini">email1 · email2</span></dd><dt>Level</dt><dd>Recommended (DSD-G Email 2.3–2.5): shown in compliance views, never a policy failure</dd></dl>
      <p class="note" style="margin:10px 0 0">Departments with a single bilingual suffix are exempt (DSD-G Email 2.5).</p>`, { w: wi('2.21') });
    return panel('Audit log', auditTable(auditLog.filter((r) => r[4] === 'Health Canada')), { w: wi('1.4'), right: '<a href="#admin-audit" class="muted admin-only">Platform audit log</a>', flush: true });
  }

  // ───────── Exec · Policy compliance ─────────
  function viewGcPolicy() {
    const target = 90;
    return crumbs('Exec', 'Government of Canada', 'Policy compliance') +
      pageHead('Policy compliance', `DSD Appendix G common configurations and the CCCS guidance they cite. Only required tags count toward the policy verdict; recommended practices are scored separately. ${wi('3.4')}`,
        '<label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Policy scope <select class="savedview"><option>All verified</option><option>PSD</option><option>PGS</option></select></label>') +
      `<div class="kpis">
        ${kpi('Policy-compliant domains', '71.8', '%', 'All required clauses pass · target 90%', 90, '3.4')}
        ${kpi('Requirements at target', policyReqs.filter((r) => r[3] >= target).length, ` / ${policyReqs.length}`, 'Target 90% per requirement', null, '3.4')}
        ${(() => { const worst = policyReqs.reduce((a, b) => (b[3] < a[3] ? b : a)); return kpi('Largest gap', (target - worst[3]).toFixed(1), ' pts', `${worst[1]} (${worst[4].join(', ')})`, null, '1.6'); })()}
      </div>
      ${[['Web', 'Web sites'], ['Email', 'Email'], ['DNS', 'DNS'], ['Sys', 'System management'], ['Other', 'Application hosting, printers and remote access']].map(([area, label]) => `<div style="margin-bottom:16px">${panel(`${label} requirements`, table(['Clause', 'Requirement', '>% compliant', 'Gap to 90%', 'Guidance tags (required)', ''], policyReqs.filter((r) => r[0] === area).map(([, clause, req, v, tags, w]) =>
        `<tr><td class="mono mini">${clause}</td><td class="wrap">${esc(req)} ${wi(w)}</td>${heat(v)}<td>${v >= target ? pill('st-pass', 'i-check', 'At target') : `<span class="num">${(target - v).toFixed(1)} pts</span> <span class="progress" style="display:inline-block;width:70px;vertical-align:middle"><span style="width:${v}%"></span></span>`}</td>
        <td class="mono mini">${tags.join(' · ')}</td><td><a href="#gc-policy" data-toast="Opens the clause on canada.ca (mockup).">Clause</a></td></tr>`)), { w: wi('3.4'), right: '<span class="muted mini">requirementLevel: required</span>', flush: true })}</div>`).join('')}
      ${panel('Recommended practices (not part of the policy verdict)', table(['Recommendation', 'Tag or source', 'Clause', '>% adopted'], recPractices.map(([r, tags, clause, v, w]) => `<tr><td class="wrap">${esc(r)} ${wi(w)}</td><td class="mono mini">${tags.join(' · ')}</td><td class="mono mini">${esc(clause)}</td>${heat(v)}</tr>`).concat(cccsRecs.map(([r, src, v]) => `<tr><td class="wrap">${esc(r)} ${wi('2.6')}</td><td class="mono mini">${esc(src)}</td><td class="muted mini">CCCS only</td>${heat(v)}</tr>`))) +
        '<div class="panel-body note">Recommended tags (Appendix G "should" clauses and CCCS-only guidance) get their own score, so they never change a department\'s policy verdict.</div>', { w: wi('3.4'), flush: true })}`;
  }

  // ───────── Exec · Reports ─────────
  function viewGcReports() {
    return crumbs('Exec', 'Government of Canada', 'Reports') +
      pageHead('Reports', `Briefing packs for PSD 4.3.1–4.3.2 monitoring and Risk and Compliance Process evidence, with a monthly snapshot. Groupings use tags; there is no sector grouping. ${wi('5.3')} ${wi('5.4')}`,
        '<label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Group by <select class="savedview"><option>No grouping</option><option>program tag</option><option>Policy scope (PSD / PGS)</option></select></label><button class="btn btn-primary" type="button" data-toast="Briefing pack generated. Audit-logged (mockup).">Generate briefing pack</button>') +
      `<div class="grid cols-2e">
        ${panel('Briefing pack preview · November 2026', `<ol class="timeline">
          <li><time>Page 1</time><span><b>Headline:</b> fully web-compliant ${pct(gc.web[3], gc.total)}%, fully email-compliant ${pct(gc.mail[3], gc.total)}% (target 90%)</span></li>
          <li><time>Page 2</time><span><b>Roadmap mix</b> and 12-month trend</span></li>
          <li><time>Page 3</time><span><b>Threat exposure:</b> 142 open criticals, 37 KEV, median MTTR 3.4 d, SLA 83%</span></li>
          <li><time>Page 4</time><span><b>Ranking:</b> top 10 departments by gap and by open criticals</span></li>
          <li><time>Page 5</time><span><b>Advisories:</b> AL26-026 and 3 others, remediation progress</span></li>
          <li><time>Annex</time><span>Department scorecards (CSV), with finding counts by type; Agents of Parliament labelled</span></li></ol>`, { w: wi('5.3'), right: '<span class="badge">PDF + CSV</span>' })}
        ${panel('RCP evidence preview', `<p class="mini" style="margin:0 0 8px">Departments generate their own pack for the deputy head's attestation. TBS sees the same evidence, not the attestation.</p>
          <ul class="list"><li><span class="grow">Security · DSD Appendix G configuration status</span><span class="badge">3.4</span></li><li><span class="grow">Security · vulnerability remediation within the department SLA</span><span class="badge">4.2</span></li><li><span class="grow">Security · risk acceptances with named authority and expiry</span><span class="badge">4.3</span></li><li><span class="grow">Technology · domain inventory and discovery coverage</span><span class="badge">2.1</span></li></ul>`, { w: wi('5.3') })}
      </div>
      <div class="grid cols-2" style="margin-top:16px">
        ${panel('Generation history', table(['Report', 'Scope / grouping', 'Period', 'Generated by', 'Generated', 'Format'], gcReportHistory.map(([n, sc, per, by, when, f]) =>
          `<tr><td><strong>${esc(n)}</strong></td><td class="wrap mini">${esc(sc)}</td><td>${esc(per)}</td><td>${esc(by)}</td><td class="muted">${when}</td><td><a href="#gc-reports" data-toast="Download started. Audit-logged (mockup).">${f}</a></td></tr>`)), { w: wi('5.3'), flush: true })}
        ${panel('Schedules', `<ul class="list"><li><div class="grow"><strong>Monthly snapshot</strong><div class="muted mini">1st of the month 08:00 · briefing pack + scorecards</div></div>${pill('st-pass', 'i-check', 'Active')}</li>
          <li><div class="grow"><strong>Quarterly briefing</strong><div class="muted mini">grouped by program tag · OCIO distribution list</div></div>${pill('st-pass', 'i-check', 'Active')}</li></ul>`, { w: wi('5.4') })}
      </div>`;
  }

  // ───────── Admin · Organizations ─────────
  function viewAdminOrgs() {
    return crumbs('Admin', 'Platform', 'Organizations') +
      pageHead('Organizations', `Create, verify and archive organizations. Sector and zone are removed; reports group by tags instead. ${wi('0.10')} ${wi('1.4')}`, '<button class="btn btn-primary" type="button" data-toast="New organization form (mockup).">New organization</button>') +
      panel('All organizations', `<div class="filterbar"><button class="chip" type="button" aria-pressed="false">Verified</button><button class="chip" type="button" aria-pressed="false">Unverified</button><button class="chip" type="button" aria-pressed="false">Agent of Parliament</button></div>` +
        table(['Organization', 'Acronym', 'Verified', '>Domains', 'Policies', 'Label', ''], orgs.map(([n, ac, v, dn, pol, aop]) =>
          `<tr><td><strong>${esc(n)}</strong></td><td class="mono">${ac}</td><td>${v ? pill('st-pass', 'i-check', 'Verified') : pill('st-warn', 'i-clock', 'Unverified')}</td><td class="r num">${dn.toLocaleString('en-CA')}</td><td>${pol}</td><td>${aop ? '<span class="badge">Agent of Parliament</span>' : ''}</td>
          <td>${v ? '<button class="btn btn-white btn-sm" type="button">Edit</button> <button class="btn btn-white btn-sm" type="button">Archive</button>' : '<button class="btn btn-catchy btn-sm" type="button" data-toast="Organization verified (mockup).">Verify</button>'}</td></tr>`)) +
        '<div class="panel-body note">Agents of Parliament are outside PSD 4.3.1 monitoring (PSD 6.4.3). Tracker includes them and labels them on every scorecard and report.</div>', { flush: true });
  }

  // ───────── Admin · Users & roles ─────────
  function viewAdminUsers() {
    return crumbs('Admin', 'Platform', 'Users & roles') +
      pageHead('Users & roles', `Roles per organization, gc_viewer grants and risk authority. Granting gc_viewer needs a super admin and is audit-logged. ${wi('1.3')} ${wi('4.3')} ${wi('4.7')}`, '<button class="btn btn-primary" type="button" data-toast="gc_viewer granted. Audit-logged (mockup).">Grant gc_viewer</button>') +
      `<div class="kpis">${kpi('Users', '1,846', '', 'Across 98 organizations')}${kpi('gc_viewer', 6, '', 'TBS OCIO', null, '1.3')}${kpi('Risk authorities', 112, '', 'Granted by org owners or admins, never to themselves', null, '4.3')}${kpi('Signed in with SSO', 0, '%', 'GCKey / federated login', null, '4.7')}</div>` +
      panel('Users', `<div class="filterbar"><label class="sr-only" for="u-q">Search users</label><input id="u-q" class="savedview" placeholder="Search email or organization" style="min-width:240px"><button class="chip" type="button" aria-pressed="false">Role: <b>gc_viewer</b></button><button class="chip" type="button" aria-pressed="false">Risk authority</button></div>` +
        table(['User', 'Organizations', 'Role', 'Risk authority', 'gc_viewer grant', ''], platformUsers.map(([u, o, r, ra, g]) =>
          `<tr><td class="mono">${esc(u)}</td><td class="wrap">${esc(o)}</td><td><span class="badge">${r}</span></td><td>${ra ? pill('st-info', 'i-check', 'Yes') : '<span class="muted">—</span>'}</td><td class="mini">${g ? esc(g) : '<span class="muted">—</span>'}</td><td><button class="btn btn-white btn-sm" type="button">Manage</button></td></tr>`)), { flush: true });
  }

  // ───────── Admin · Data sources ─────────
  function viewAdminSources() {
    const st = { ok: pill('st-pass', 'i-check', 'Healthy'), none: pill('st-unknown', 'i-circle', 'Not connected') };
    return crumbs('Admin', 'Platform', 'Source agreements') +
      pageHead('Data sources and source agreements', `External feeds and their last successful ingest. CCCS and SSC findings appear only if an unclassified extract is agreed. ${wi('2.11')} ${wi('3.1')}`) +
      panel('Sources', table(['Source', 'Data', 'Schedule', 'Last ingest', 'Status', 'Volume'], sources.map(([n, k, sch, last, s, vol]) =>
        `<tr><td><strong>${esc(n)}</strong></td><td>${esc(k)}</td><td class="muted mono mini">${sch}</td><td class="num">${last}</td><td>${st[s]}</td><td class="${s === 'none' ? 'muted' : ''}">${esc(vol)}</td></tr>`)) +
        `<div class="panel-body note">The EASM integration is retired and is not a source ${wi('0.11')}. Discovery now comes from weekly enumeration and the CT monitor.</div>`, { w: wi('3.1'), flush: true }) +
      `<div style="margin-top:16px">${panel('Source agreements', table(['Partner', 'Agreement reference', 'Classification allowed', 'Data scope', 'Review date', 'Status'], sourceAgreements.map(([p, ref, cl, scope, rev, s]) =>
        `<tr><td><strong>${p}</strong></td><td class="mono mini">${esc(ref)}</td><td>${cl}</td><td class="wrap mini">${esc(scope)}</td><td class="muted">${rev}</td><td>${pill('st-unknown', 'i-circle', s)}</td></tr>`)) +
        '<div class="panel-body note">Tracker is unclassified. Protected B partner data is never ingested; departments record a reference on the finding instead (Validation).</div>', { w: wi('2.11'), right: '<span class="muted mini">sourceAgreements</span>', flush: true })}</div>`;
  }

  // ───────── Admin · Flags & banners ─────────
  function viewAdminFlags() {
    return crumbs('Admin', 'Platform', 'Flags & banners') +
      pageHead('Flags & banners', `Feature flags by audience, and bilingual banners with start and end dates. These replace ABTestWrapper and the banners hardcoded in App.js. ${wi('1.7')}`) +
      panel('Feature flags', table(['Flag', 'Audience', 'State', ''], flags.map(([k, a, on]) =>
        `<tr><td class="mono">${k}</td><td><select class="savedview" aria-label="Audience for ${k}"><option>${esc(a)}</option><option>All signed-in users</option><option>Inside users</option><option>None</option></select></td><td>${onOff(on)}</td><td><label class="toggle"><input type="checkbox" data-flag="${k}" ${on ? 'checked' : ''}>Enabled</label></td></tr>`)), { w: wi('1.7'), flush: true }) +
      `<div class="split" style="margin-top:16px">
        ${panel('Banner editor', `<div style="display:grid;gap:12px">
          <div class="field"><label for="bn-en">Text (English)</label><textarea id="bn-en" rows="2">${esc(banner.en)}</textarea></div>
          <div class="field"><label for="bn-fr">Texte (français)</label><textarea id="bn-fr" rows="2">${esc(banner.fr)}</textarea></div>
          <div class="form-row"><div class="field"><label for="bn-sev">Severity</label><select id="bn-sev"><option value="info">Information</option><option value="warn" selected>Warning</option><option value="fail">Critical</option></select></div>
            <div class="field"><label for="bn-start">Start</label><input id="bn-start" type="date" value="${banner.start}"></div><div class="field"><label for="bn-end">End</label><input id="bn-end" type="date" value="${banner.end}"></div></div>
          <div class="field"><label for="bn-link">Advisory link</label><input id="bn-link" value="${esc(banner.link)}"></div>
          <div class="form-row"><div class="field"><label for="bn-aud">Audience</label><select id="bn-aud"><option>All signed-in users</option><option>Orgs with affected components</option></select></div><button class="btn btn-primary" type="button" data-toast="Banner scheduled (mockup).">Save banner</button></div></div>`, { w: wi('1.7') })}
        ${panel('Preview', '<div id="bn-preview"></div>', { right: '<span class="muted mini">activeBanners</span>' })}
      </div>`;
  }
  function renderBanner() {
    const sev = $('#bn-sev').value, icon = { info: 'i-info', warn: 'i-warn', fail: 'i-warn' }[sev];
    const one = (lang, text, more) => `<div class="banner-preview st-${sev}"><svg><use href="#${icon}"/></svg><div><span class="badge">${lang}</span> ${esc(text)} <a href="#admin-flags">${more}</a></div></div>`;
    $('#bn-preview').innerHTML = one('EN', $('#bn-en').value, 'Read the alert') + one('FR', $('#bn-fr').value, 'Lire l\'alerte') +
      `<p class="note" style="margin:8px 0 0">Shown ${esc($('#bn-start').value)} to ${esc($('#bn-end').value)} · ${esc($('#bn-aud').value)}</p>`;
  }
  function bindFlags() {
    $$('#view [data-flag]').forEach((b) => b.addEventListener('change', () => {
      const f = flags.find((x) => x[0] === b.dataset.flag); f[2] = b.checked;
      b.closest('tr').children[2].innerHTML = onOff(f[2]); toast(`${f[0]} turned ${f[2] ? 'on' : 'off'}. Audit-logged (mockup).`);
    }));
    $$('#view [id^="bn-"]').forEach((el) => el.addEventListener('input', renderBanner));
    renderBanner();
  }

  // ───────── Admin · Untrusted CAs (2.25) ─────────
  const caState = { editing: 'UCA-0001' };
  const ruleText = (r) => `${r.field}: ${r.attribute}=${esc(r.value)}`;
  const caStatusPill = (st) => st === 'active' ? pill('st-fail', 'i-warn', 'Active') : pill('st-unknown', 'i-circle', 'Retired');
  function viewAdminUntrustedCas() {
    const active = untrustedCas.filter((c) => c.status === 'active');
    const matched = [...new Set(active.flatMap((c) => caMatches(c).map((m) => m.dn[0])))];
    const domainsHit = [...new Set(active.flatMap((c) => caMatches(c).flatMap((m) => m.dn[1])))];
    return crumbs('Admin', 'Platform', 'Untrusted CAs') +
      pageHead('Untrusted CAs', `The list of certificate authorities Tracker treats as untrusted. The web scanner matches the <span class="mono">O=</span> value in the issuer or subject of every certificate in the chain a domain serves. Super admins manage the list; every signed-in user can read it, so departments can see why a certificate is flagged. ${wi('2.25')}`,
        '<button class="btn btn-primary" type="button" data-ca-new>Add untrusted CA</button>') +
      `<div class="kpis">
        ${kpi('Active entries', active.length, '', `${untrustedCas.length - active.length} retired`, null, '2.25')}
        ${kpi('List version', 'v' + UNTRUSTED_LIST_VERSION, '', 'Recorded in each finding', null, '2.25')}
        ${kpi('Certificates matching', matched.length, '', 'In the stored certificate inventory', null, '2.25')}
        ${kpi('Domains affected', domainsHit.length, '', 'Sample data', null, '2.25')}
      </div>` +
      panel('List entries', `<div class="tbl-wrap"><table><thead><tr><th>CA</th><th>Evidence rules</th><th>Reason</th><th>Status</th><th class="r">Version</th><th>Added</th><th class="r">Certificates</th><th>Domains affected</th><th></th></tr></thead><tbody>${untrustedCas.map((c) => {
        const m = caMatches(c);
        return `<tr><td class="wrap"><span class="mono">${esc(c.caId)}</span><div>${esc(c.name)}</div><div class="muted mini">${esc(c.nameFr)}</div></td><td class="wrap mini mono">${c.rules.map(ruleText).join('<br>')}</td><td class="wrap mini">${esc(c.reason)}</td>
          <td>${caStatusPill(c.status)}${c.retiredAt ? `<div class="muted mini">${esc(c.retiredAt)}</div>` : ''}</td><td class="r num">${c.version}</td><td class="mini">${esc(c.addedBy)}<div class="muted">${esc(c.addedAt)}</div></td><td class="r num">${m.length}</td>
          <td class="wrap">${[...new Set(m.flatMap((x) => x.dn[1]))].map(domainLink).join('<br>') || '<span class="muted">None</span>'}</td>
          <td><button class="btn btn-white btn-sm" type="button" data-ca-edit="${c.caId}">Edit</button></td></tr>`;
      }).join('')}</tbody></table></div>`, { w: wi('2.25'), right: `<span class="muted mini">untrustedCas · versioned · audit-logged</span>`, flush: true }) +
      `<div class="split" style="margin-top:16px">
        ${panel('Add or edit an entry', `<div id="ca-form" style="display:grid;gap:12px">
          <div class="form-row"><div class="field"><label for="ca-name">Name (English)</label><input id="ca-name"></div><div class="field"><label for="ca-name-fr">Nom (français)</label><input id="ca-name-fr"></div></div>
          <div class="form-row"><div class="field"><label for="ca-field">Match in</label><select id="ca-field"><option value="issuer">Issuer</option><option value="subject">Subject</option><option value="either">Issuer or subject</option></select></div>
            <div class="field"><label for="ca-value">Organization value (<span class="mono">O=</span>)</label><input id="ca-value" placeholder="Example Untrusted Authority Ltd"></div></div>
          <div class="field"><label for="ca-reason">Reason</label><textarea id="ca-reason" rows="2"></textarea></div>
          <div class="field"><label for="ca-url">Reference URL</label><input id="ca-url" placeholder="https://"></div>
          <div class="form-row"><button class="btn btn-primary" type="button" data-ca-save>Save entry</button><button class="btn btn-white" type="button" data-ca-retire>Retire entry</button></div>
          <p class="note" style="margin:0">Match is case-insensitive and whitespace-normalised, exact on the <span class="mono">O=</span> value. It covers every certificate in the chain, leaf and intermediates. Saving, editing or retiring starts the re-match job over the certificate inventory, so findings appear or resolve without waiting for the next daily scan. Each change is audit-logged.</p>
        </div>`, { w: wi('2.25') })}
        <div style="display:grid;gap:16px;align-content:start">
          ${panel('Affected domains (preview)', '<div id="ca-preview"></div>', { right: '<span class="muted mini">uses the stored certificate inventory</span>' })}
          ${panel('Version history', '<div id="ca-history"></div>', { right: '<span class="muted mini">entry version</span>' })}
        </div>
      </div>`;
  }
  function bindUntrustedCas() {
    const val = (id) => $(`#${id}`).value;
    const fill = (ca) => {
      caState.editing = ca ? ca.caId : null;
      $('#ca-name').value = ca ? ca.name : ''; $('#ca-name-fr').value = ca ? ca.nameFr : '';
      $('#ca-field').value = ca ? ca.rules[0].field : 'issuer'; $('#ca-value').value = ca ? ca.rules[0].value : '';
      $('#ca-reason').value = ca ? ca.reason : ''; $('#ca-url').value = ca ? ca.referenceUrl : '';
      $('[data-ca-retire]').disabled = !ca || ca.status === 'retired';
      const hist = ca ? ca.history : [];
      $('#ca-history').innerHTML = hist.length ? `<ol class="timeline">${hist.map(([v, when, who, what]) => `<li><time>${esc(when)}</time><span><span class="badge">v${v}</span> ${esc(what)} · ${esc(who)}</span></li>`).join('')}</ol>` : '<p class="muted" style="margin:0">New entry. Version 1 is created on save.</p>';
      preview();
    };
    const preview = () => {
      const rule = { field: val('ca-field'), attribute: 'O', value: val('ca-value') };
      const hits = certMatches([rule]);
      $('#ca-preview').innerHTML = !rule.value.trim() ? '<p class="muted" style="margin:0">Enter an organization value to see which stored certificates match.</p>' :
        hits.length ? `<ul class="list">${hits.map(({ dn, field }) => `<li><span class="grow">${dn[1].map(domainLink).join(', ')}<div class="muted mini mono">${esc(dn[0])} · matched ${field}</div></span>${field === 'issuer' ? pill('st-fail', 'i-warn', 'Confirmed') : pill('st-warn', 'i-warn', 'Probable')}</li>`).join('')}</ul><p class="note" style="margin:8px 0 0">Issuer match gives confirmed confidence; subject-only gives probable (proposed, to confirm).</p>` :
        '<p style="margin:0">No stored certificate matches this rule. No finding would be raised.</p>';
    };
    $$('#ca-field, #ca-value').forEach((el) => el.addEventListener('input', preview));
    $('#view').onclick = (ev) => {
      const edit = ev.target.closest('[data-ca-edit]');
      if (edit) { fill(caById[edit.dataset.caEdit]); $('#ca-form').scrollIntoView({ block: 'nearest' }); return; }
      if (ev.target.closest('[data-ca-new]')) { fill(null); $('#ca-name').focus(); return; }
      if (ev.target.closest('[data-ca-save]')) {
        if (!val('ca-name').trim() || !val('ca-value').trim()) { toast('Name and organization value are required.'); return; }
        toast(`${caState.editing ? 'Updated ' + caState.editing : 'Created entry'}. Re-match job queued; audit-logged (mockup).`); return;
      }
      if (ev.target.closest('[data-ca-retire]')) toast(`Retired ${caState.editing}. Its findings resolve when the re-match job finishes; audit-logged (mockup).`);
   };
    fill(caById[caState.editing]);
  }

  // ───────── Admin · False positives ─────────
  function viewAdminFp() {
    return crumbs('Admin', 'Platform', 'False positives') +
      pageHead('False positives by detector', `Findings marked false positive in the last 30 days, grouped by detector for detector-owner review. Tracker does no automatic tuning. A gc-compliance false positive needs an org admin and changes compliance numbers only after TBS review. ${wi('1.1')}`) +
      panel('Detectors', table(['Detector', 'Category', '>False positives, 30 d', '>Rate', 'Sample evidence', ''], fpByDetector.slice().sort((a, b) => b[2] / b[3] - a[2] / a[3]).map(([det, cat, fp, n, sample]) => {
        const rate = (100 * fp / n);
        return `<tr><td class="mono">${det}</td><td>${catBadge(cat)}</td><td class="r num">${fp}</td><td class="r num ${rate > 10 ? 'due-breach' : ''}">${rate.toFixed(1)}%</td><td class="wrap mini">${esc(sample)}</td><td><a href="#admin-fp" data-toast="Opens the ${det} false positives (mockup).">Review</a></td></tr>`;
      })) + '<div class="panel-body note">Rate = false positives ÷ findings raised by the detector in the same 30 days. Rates above 10% are highlighted.</div>', { w: wi('1.1'), flush: true });
  }

  // ───────── Admin · Audit log ─────────
  const auditTable = (rows) => table(['Time', 'Actor', 'Action', 'Resource', 'Organization'], rows.map(([when, who, act, res, o]) =>
    `<tr><td class="muted num">${when}</td><td>${esc(who)}</td><td class="mono mini">${act}</td><td class="wrap">${esc(res)}</td><td class="mini">${esc(o)}</td></tr>`), 'No events match.');
  function viewAdminAudit() {
    const actions = [...new Set(auditLog.map((r) => r[2]))].sort();
    return crumbs('Admin', 'Platform', 'Audit log') +
      pageHead('Audit log', `Every mutation, view of a sensitive finding, report and patch-list export, and role grant. ${wi('1.4')} ${wi('1.9')} ${wi('5.3')}`, '<button class="btn btn-white" type="button" data-toast="Audit log exported. The export itself is audit-logged (mockup).">Export CSV</button>') +
      panel('Events', `<div class="filterbar"><label class="sr-only" for="al-q">Search</label><input id="al-q" class="savedview" placeholder="Search actor or resource" style="min-width:220px">
        <label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Action <select class="savedview" id="al-act"><option value="">All</option>${actions.map((a) => `<option>${a}</option>`).join('')}</select></label>
        <label class="muted mini" style="display:inline-flex;gap:6px;align-items:center">Actor <select class="savedview" id="al-actor"><option value="">All</option>${[...new Set(auditLog.map((r) => r[1]))].map((a) => `<option>${esc(a)}</option>`).join('')}</select></label></div><div id="al-body"></div>`, { flush: true });
  }
  function bindAudit() {
    const run = () => {
      const q = $('#al-q').value.toLowerCase(), act = $('#al-act').value, actor = $('#al-actor').value;
      $('#al-body').innerHTML = auditTable(auditLog.filter((r) => (!act || r[2] === act) && (!actor || r[1] === actor) && (!q || (r[1] + r[3] + r[4]).toLowerCase().includes(q))));
    };
    $$('#al-q, #al-act, #al-actor').forEach((el) => el.addEventListener('input', run));
    run();
  }

  function viewOpChanges(scope) {
    return crumbs('Operator', esc(scope), 'Changes') +
      pageHead('Changes', `New candidates, roadmap moves, component and certificate changes, regressions, and port changes from the passive service dataset. ${wi('2.5')}`, '<button class="btn btn-white" type="button">Subscribe (Notify digest)</button>') +
      panel('Feed', `<ul class="list">${changes.map(([tt, a, d, ago, cls, ic, w]) =>
        `<li><span class="pill ${cls}" style="padding:2px 6px"><svg><use href="#${ic}"/></svg><span class="sr-only">${esc(tt)}</span></span><div class="grow"><strong>${esc(tt)}</strong> ${wi(w)}<div class="mono muted">${esc(a)} · ${esc(d)}</div></div><span class="muted num">${ago}</span></li>`).join('')}</ul>`);
  }

  // ───────── Drawer ─────────
  // Read-only "Why is this untrusted?" panel. Every signed-in user can read the untrustedCas list.
  function untrustedCaSection(ca) {
    return `<section><h3>Why is this untrusted? ${wi('2.25')}</h3>
      <dl class="kv"><dt>List entry</dt><dd><span class="mono">${esc(ca.caId)}</span> · ${esc(ca.name)}</dd><dt>Rule</dt><dd class="mono">${ca.rules.map((r) => `${r.field}: ${r.attribute}=${esc(r.value)}`).join('; ')}</dd><dt>Status</dt><dd>${ca.status} · version ${ca.version}</dd><dt>Reference</dt><dd class="mono">${esc(ca.referenceUrl)}</dd></dl>
      <p style="margin:8px 0 0">${esc(ca.reason)}</p>
      <p class="note" style="margin:8px 0 0">Matched against every certificate in the served chain, not the client trust store. Only super admins can change the list; every change is audit-logged.</p></section>`;
  }
  let lastFocus = null;
  function openDrawer(id) {
    const e = exposures.find((x) => x.id === id); if (!e) return;
    lastFocus = document.activeElement;
    const G = GUIDANCE[e.gtag] || {};
    const restricted = isRestricted(e), canSee = canSeeRestricted();
    $('#dr-tags').innerHTML = `${sevBadge(e.sev)} ${catBadge(e.cat)} ${statusPill(e.status)} ${tbsPill(e)} ${restrictedBadge(e)} <span class="badge">${esc(e.src)}</span> ${e.kev ? '<span class="badge badge-kev">KEV</span>' : ''} <span class="mono muted">${e.id}</span>`;
    $('#dr-title').textContent = e.title;
    $('#dr-asset').textContent = subOf(e) ? `${e.asset} · ${subOf(e)}` : e.asset;
    const restrictedNote = !restricted ? '' : canSee
      ? `<div class="callout" role="note"><svg><use href="#i-lock"/></svg><span><b>Restricted finding type.</b> ${preview() === 'gc' ? 'gc_viewer sees restricted findings in full.' : 'Shown in full to org:sensitive members, gc_viewer and super admins.'} This view is audit-logged (<span class="mono">finding.view_sensitive</span>). Proofs are stored redacted, and the finding is left out of exports, webhooks and tickets unless the receiving system is approved. ${wi('2.9')}</span></div>`
      : `<div class="callout" role="note"><svg><use href="#i-lock"/></svg><span><b>Restricted finding type.</b> Evidence is hidden. Ask your org admin for <span class="mono">org:sensitive</span>. ${wi('2.9')}</span></div>`;
    const guidanceSec = `<section><h3>Guidance ${wi('1.1')} ${wi('4.6')}</h3>
      <dl class="kv">${e.cat === 'gc'
        ? `<dt>Requirement tag</dt><dd><span class="mono">${esc(e.gtag)}</span> · ${esc(G.name || '')}</dd><dt>Requirement</dt><dd>${esc(G.req || '')} · ${esc(G.level || '')}</dd><dt>Control</dt><dd>${esc(G.control || '')}</dd><dt>Blocks step</dt><dd>${esc(G.blocks || '—')}</dd>${G.countsFrom ? `<dt>Counts from</dt><dd>${esc(G.countsFrom)} ${wi(G.wi)}</dd>` : ''}`
        : `<dt>Threat entry</dt><dd><span class="mono">${esc(e.gtag)}</span> · ${esc(G.name || '')}</dd><dt>Requirement</dt><dd class="muted">None (threat exposure)</dd>`}</dl>
      <p style="margin:8px 0 0">${esc(G.text || '')}</p>
      <p class="note" style="margin:8px 0 0">Resolved from the guidance catalogue at read time (<span class="mono">Finding.guidance</span>), in your language. The finding stores only the tag ID, so an edit to the tag shows on every finding at once. <a href="#" data-toast="Opens the ${e.cat === 'gc' ? 'canada.ca clause' : 'CCCS guidance'} (mockup).">${e.cat === 'gc' ? 'canada.ca clause' : 'CCCS guidance'}</a></p></section>`;
    const lifecycle = `<section><h3>Lifecycle ${wi('1.1')} ${wi('4.2')}</h3><dl class="kv">
        <dt>Status</dt><dd>${statusPill(e.status)} <span class="muted mini">Open · In progress · Resolved · Accepted · False positive</span></dd>
        ${e.tbs === 'pending' ? `<dt>TBS review</dt><dd>${tbsPill(e)} <span class="muted mini">compliance numbers still count this finding ${wi('1.3')}</span></dd>` : ''}
        ${e.fp ? `<dt>False positive</dt><dd>${esc(e.fp.by)}: ${esc(e.fp.reason)}</dd>` : ''}
        ${e.acceptance ? `<dt>Acceptance</dt><dd>${esc(e.acceptance.by)} · ${esc(e.acceptance.reason)} · expires ${esc(e.acceptance.expires)} · review ${esc(e.acceptance.reviewAt)} ${wi('4.3')}</dd>` : ''}
        <dt>Due date</dt><dd>${esc(e.due)}${e.dueSrc ? ` <span class="muted mini">set by the system: ${esc(e.dueSrc)}</span>` : ''}${e.dueOverride ? `<div class="mini">Overridden by ${esc(e.dueOverride.by)}: ${esc(e.dueOverride.reason)} (audit-logged)</div>` : ''}
          ${e.dueSrc ? ' <button class="btn btn-white btn-sm mutating" type="button" data-toast="Override due date: pick a date and give a reason. Audit-logged (mockup).">Override</button>' : ''}</dd>
        ${e.purgeOverdue ? `<dt>Purge flag</dt><dd>${purgeBadge(e)} <span class="muted mini">purgeOverdueAt ${esc(e.purgeOverdue)} · DSD-G DNS 2.3 · a flag on this finding, not a separate finding ${wi('2.16')}</span></dd>` : ''}
      </dl><p class="note" style="margin:8px 0 0">Resolves after two consecutive covering scans miss it; a recurrence reopens this finding. "Fixed" is a validation result (4.1) that triggers the rescans, not a status.${e.cat === 'gc' ? ' Only org admins can mark it a false positive.' : ''}</p></section>`;
    $('#dr-body').innerHTML = `
      <div class="drawer-actions mutating">
        <button class="btn btn-primary btn-sm" type="button" data-toast="Assign: pick an assignee (mockup). Shortcut: a">Assign</button><button class="btn btn-white btn-sm" type="button">Change status</button>
        <button class="btn btn-white btn-sm" type="button">Request acceptance</button><button class="btn btn-white btn-sm" type="button" ${restricted ? 'disabled title="Restricted: only to an approved ticketing system"' : ''}>Open ticket</button>
        <button class="btn btn-white btn-sm" type="button">Rescan</button><button class="btn btn-white btn-sm" type="button">Record validation</button>
        ${e.type === 'lookalike' ? `<button class="btn btn-white btn-sm" type="button" data-toast="Referral sent to CCCS through the agreed channel (mockup).">Refer to CCCS ${wi('2.7')}</button>` : ''}
        ${e.gtag === 'sys1' || e.type === 'cloud-storage-endpoint' ? `<button class="btn btn-white btn-sm" type="button" data-toast="Validation requested from the department security lead (mockup).">Request validation ${wi('2.10')}</button>` : ''}
      </div>
      ${restrictedNote}
      ${guidanceSec}
      ${lifecycle}
      <section><h3>Why this score ${wi('3.2')}</h3>
        <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:10px"><span class="kpi-value">${e.risk}</span><span class="muted">/ 100 · model v1.2</span></div>
        <div style="display:grid;gap:8px">${e.factors.map(([n, v, l]) => `<div class="factor"><span>${n}</span><span class="bar"><span style="width:${v * 100}%"></span></span><span class="muted" style="font-size:12px">${esc(l)}</span></div>`).join('')}</div>
        <p class="muted" style="font-size:12px;margin:8px 0 0">Severity × exploitability (KEV, EPSS) × domain criticality × reachability. Internal domains are weighted lower, never dropped.</p>
      </section>
      <section><h3>Evidence</h3>${restricted && !canSee ? '<p class="muted" style="margin:0">[redacted: restricted finding type]</p>' : `
        <dl class="kv"><dt>Host</dt><dd class="mono">${esc(e.evidence.host)}</dd><dt>Observed</dt><dd class="mono">${esc(e.evidence.record)}</dd><dt>Detector</dt><dd class="mono">${esc(e.det)}</dd><dt>Type</dt><dd class="mono">${esc(e.type)}</dd>${(e.evidence.fields || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd class="mono">${esc(v)}</dd>`).join('')}</dl>
        <div class="proof" style="margin-top:8px">${esc(e.evidence.proof)}</div>`}
      </section>
      ${e.caId ? untrustedCaSection(caById[e.caId]) : ''}
      <section><h3>Timeline</h3><ol class="timeline">
        <li><time>${esc(e.first)}</time><span>First seen by <span class="mono">${esc(e.det)}</span></span></li>
        ${e.who ? `<li><time>${esc(e.first)}</time><span>Assigned to ${esc(e.who)} ${wi('4.2')}</span></li>` : ''}
        ${e.referral ? `<li><time>19 Nov</time><span>${esc(e.referral)} ${wi('2.7')}</span></li>` : ''}
        ${e.dueOverride ? `<li><time>20 Nov</time><span>Due date overridden by ${esc(e.dueOverride.by)} ${wi('4.2')}</span></li>` : ''}
        ${e.acceptance ? `<li><time>30 Nov</time><span>Risk accepted by ${esc(e.acceptance.by)}, expires ${esc(e.acceptance.expires)} ${wi('4.3')}</span></li>` : ''}
        ${e.fp ? `<li><time>1 Dec</time><span>Marked false positive by ${esc(e.fp.by)}; sent to TBS review and detector-owner review ${wi('1.3')}</span></li>` : ''}
        <li><time>30 Nov</time><span>${isOpen(e) ? 'Reproduced by daily scan; still open' : 'Still seen by the daily scan; not counted as open work'}</span></li>
      </ol></section>
      <section class="mutating"><h3>Comment</h3><label class="sr-only" for="dr-comment">Add a comment</label><textarea id="dr-comment" rows="2" style="width:100%;border:1px solid var(--border-strong);border-radius:6px;padding:8px;background:var(--bg-surface);font:inherit;color:inherit" placeholder="Add a comment for your team…"></textarea></section>`;
    $('#drawer').hidden = false; $('#scrim').hidden = false; $('#dr-close').focus();
  }
  function closeDrawer() { if ($('#drawer').hidden) return; $('#drawer').hidden = true; $('#scrim').hidden = true; if (lastFocus) lastFocus.focus(); }
  $('#dr-close').addEventListener('click', closeDrawer);
  $('#scrim').addEventListener('click', closeDrawer);

  // ───────── View mode (0.8): tabs or scroller ─────────
  // Pages declare sections { id, title, render(), count?, wi?, after? } and hand them to sectionLayout().
  // Preference: viewMode = 'tabbed' (default) | 'scroll', saved in localStorage 'tracker-mock-view'.
  // URL override for one load only (never saved): ?view=scroll|tabbed in location.search or in the hash query (#op-asset?view=scroll).
  // Deep link: ?section=<id> in location.search (first load) or in the hash query (#op-asset?section=certificates), or a bare #<section id> on the current page.
  const VIEW_KEY = 'tracker-mock-view';
  const LAYOUT_PAGES = new Set(['op-assets', 'op-asset', 'op-settings', 'op-compliance', 'op-validation']);
  const INDEX_PAGES = new Set(['gc-overview', 'gc-departments', 'gc-department', 'gc-policy', 'gc-advisories', 'gc-reports', 'op-exec']);
  const parseMode = (v) => (v === 'scroll' || v === 'tabbed' ? v : null);
  const hashParams = () => { const h = location.hash.slice(1), q = h.indexOf('?'); return new URLSearchParams(q >= 0 ? h.slice(q + 1) : ''); };
  const bootParams = new URLSearchParams(location.search);
  let savedMode = parseMode(store.get(VIEW_KEY)) || 'tabbed';
  let urlMode = parseMode(bootParams.get('view')) || parseMode(hashParams().get('view'));
  let bootSection = bootParams.get('section');
  let printing = false;
  const shownMode = () => urlMode || savedMode;
  const layoutMode = () => (printing ? 'scroll' : shownMode());
  const plainState = (init) => { let v = init; return { get: () => v, set: (x) => { v = x; } }; };
  const sectionState = {
    assets: { get: () => assetTab, set: (v) => { assetTab = v; } },
    asset: { get: () => detailTab, set: (v) => { detailTab = v; } },
    settings: { get: () => settingsTab, set: (v) => { settingsTab = v; } },
    compliance: plainState('web'), validation: plainState('rescans'),
  };
  let activeLayout = null, pendingJump = null, slObservers = [], controlSnap = {};
  const collapsedSecs = new Set();
  const modeLabel = (m) => (m === 'scroll' ? 'Scroll' : 'Tabs');
  const viewToggle = () => `<span class="vm-wrap"><span class="vm" role="group" aria-label="View mode" title="Tabs show one section at a time. Scroll stacks every section on one page. Printing always uses the scroll layout.">
    ${['tabbed', 'scroll'].map((m) => `<button type="button" data-vm="${m}" aria-pressed="${shownMode() === m}"><svg aria-hidden="true"><use href="#i-${m === 'scroll' ? 'scroll' : 'tabs'}"/></svg>${modeLabel(m)}</button>`).join('')}
    </span>${wi('0.8')}${wi('1.6')}</span>`;
  const viewBadge = () => `<span class="vm-badge" data-vm-badge>View mode: <b>${modeLabel(shownMode())}</b>${urlMode ? ' (set by URL, not saved)' : ''}</span>`;
  const demote = (html) => html.replace(/<h2(?=[\s>])/g, '<h3').replace(/<\/h2>/g, '</h3>');

  function sectionLayout(key, sections) {
    const st = sectionState[key];
    if (pendingJump && sections.some((s) => s.id === pendingJump)) st.set(pendingJump);
    if (!sections.some((s) => s.id === st.get())) st.set(sections[0].id);
    const mode = layoutMode();
    activeLayout = { key, sections, mode };
    if (mode === 'tabbed') {
      const cur = sections.find((s) => s.id === st.get());
      return `<div class="sl sl-tabbed" data-layout="${key}">
        <div class="tabs" role="tablist" aria-label="Sections" id="${key}-tabs">${sections.map((s) => `<button type="button" role="tab" id="${key}-tab-${s.id}" data-sec="${s.id}" aria-selected="${s.id === cur.id}" aria-controls="${key}-panel" tabindex="${s.id === cur.id ? 0 : -1}">${esc(s.title)}${s.count != null ? `<span class="count">${s.count}</span>` : ''}</button>`).join('')}</div>
        <div role="tabpanel" id="${key}-panel" aria-labelledby="${key}-tab-${cur.id}" tabindex="0"><h2 class="sr-only" data-sl-h>${esc(cur.title)}</h2><div data-body="${cur.id}">${demote(cur.render())}</div></div></div>`;
    }
    return `<div class="sl sl-scroll" data-layout="${key}">
      <a class="skip skip-sec" href="#" data-skip>Skip to sections</a>
      <nav class="sl-index" aria-label="On this page">
        <div class="sl-index-head">On this page ${wi('0.8')}</div>
        <ol>${sections.map((s) => `<li><a href="#${current}?section=${s.id}" data-sec-link="${s.id}">${esc(s.title)}${s.count != null ? ` <span class="count">${s.count}</span>` : ''}</a></li>`).join('')}</ol>
        <div class="sl-index-actions"><button class="btn btn-white btn-sm" type="button" data-collapse-all>Collapse all</button><button class="btn btn-white btn-sm" type="button" data-expand-all>Expand all</button></div>
        <p class="note">Print uses this layout. ${wi('1.6')}</p>
      </nav>
      <div class="sl-sections" id="${key}-sections" tabindex="-1">${sections.map((s) => {
        const id = `${key}-sec-${s.id}`, open = !collapsedSecs.has(`${key}/${s.id}`);
        return `<section class="sl-sec" id="${id}" data-sec="${s.id}" aria-labelledby="${id}-h">
          <div class="sl-sec-head"><h2 id="${id}-h" tabindex="-1">${esc(s.title)}</h2>${s.count != null ? `<span class="count">${s.count}</span>` : ''}${wi(s.wi)}
            <button type="button" class="btn btn-white btn-sm sl-toggle" data-toggle-sec="${s.id}" aria-expanded="${open}" aria-controls="${id}-body"><span aria-hidden="true">${open ? '▾' : '▸'}</span> <span data-toggle-text>${open ? 'Collapse' : 'Expand'}</span><span class="sr-only"> ${esc(s.title)}</span></button></div>
          <div class="sl-sec-body" id="${id}-body" data-body="${s.id}" data-state="pending" aria-busy="true" ${open ? '' : 'hidden'}><div class="sl-skel" aria-hidden="true"><i></i><i></i><i></i></div><span class="sr-only">Loading ${esc(s.title)}</span></div>
        </section>`;
      }).join('')}</div></div>`;
  }

  function snapshotControls() {
    controlSnap = {};
    if (!activeLayout) return;
    $$('[data-layout] [data-body]').forEach((b) => {
      if (b.dataset.state === 'pending') return;
      controlSnap[`${activeLayout.key}/${b.dataset.body}`] = $$('input,select,textarea', b).map((el) => (el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value));
    });
  }
  function restoreControls(key, sid, body) {
    const saved = controlSnap[`${key}/${sid}`], els = $$('input,select,textarea', body);
    if (!saved || saved.length !== els.length) return;
    els.forEach((el, i) => { if (el.type === 'checkbox' || el.type === 'radio') el.checked = saved[i]; else el.value = saved[i]; });
  }
  function fillSection(L, s) {
    const body = $(`[data-layout="${L.key}"] [data-body="${s.id}"]`);
    if (!body || body.dataset.state === 'ready') return;
    body.innerHTML = demote(s.render());
    body.dataset.state = 'ready'; body.removeAttribute('aria-busy');
    restoreControls(L.key, s.id, body);
    if (s.after) s.after();
    applyRole();
  }
  function teardownObservers() { slObservers.forEach((o) => o.disconnect()); slObservers = []; }

  // Highlights the entry whose target is in view. targets: [{ id, el }], links: [{ id, el }].
  function trackCurrent(targets, links, onChange) {
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      // Above the first section nothing is in the band: highlight the first entry.
      const hit = targets.find((t) => visible.has(t.el)) || (targets[0].el.getBoundingClientRect().top > 0 ? targets[0] : null);
      if (!hit) return;
      links.forEach((l) => (l.id === hit.id ? l.el.setAttribute('aria-current', 'true') : l.el.removeAttribute('aria-current')));
      if (onChange) onChange(hit.id);
    }, { rootMargin: '-90px 0px -60% 0px' });
    targets.forEach((t) => io.observe(t.el));
    slObservers.push(io);
  }

  function selectTab(L, id, focus) {
    const s = L.sections.find((x) => x.id === id); if (!s) return;
    sectionState[L.key].set(id);
    $$(`#${L.key}-tabs [role="tab"]`).forEach((b) => { const on = b.dataset.sec === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    const panel = $(`#${L.key}-panel`);
    panel.setAttribute('aria-labelledby', `${L.key}-tab-${id}`);
    $('[data-sl-h]', panel).textContent = s.title;
    const body = $('[data-body]', panel);
    body.dataset.body = id; body.innerHTML = demote(s.render());
    if (s.after) s.after();
    applyRole();
  }
  function expandSection(L, id, open) {
    const btn = $(`[data-layout="${L.key}"] [data-toggle-sec="${id}"]`), body = $(`[data-layout="${L.key}"] [data-body="${id}"]`);
    if (!btn) return;
    btn.setAttribute('aria-expanded', open); body.hidden = !open;
    $('[aria-hidden]', btn).textContent = open ? '▾' : '▸'; $('[data-toggle-text]', btn).textContent = open ? 'Collapse' : 'Expand';
    open ? collapsedSecs.delete(`${L.key}/${id}`) : collapsedSecs.add(`${L.key}/${id}`);
  }
  function goToSection(id, { instant = false } = {}) {
    const L = activeLayout; if (!L) return false;
    const idx = L.sections.findIndex((s) => s.id === id); if (idx < 0) return false;
    sectionState[L.key].set(id);
    if (L.mode === 'tabbed') { selectTab(L, id, false); return true; }
    L.sections.slice(0, idx + 1).forEach((s) => fillSection(L, s)); // render everything above first so the target does not jump
    expandSection(L, id, true);
    const sec = $(`#${L.key}-sec-${id}`);
    sec.scrollIntoView({ block: 'start', behavior: instant ? 'instant' : 'auto' });
    $('h2', sec).focus({ preventScroll: true });
    return true;
  }
  function mountLayout() {
    const L = activeLayout, root = $(`[data-layout="${L.key}"]`);
    if (L.mode === 'tabbed') {
      const cur = L.sections.find((s) => s.id === sectionState[L.key].get());
      restoreControls(L.key, cur.id, $('[data-body]', root));
      if (cur.after) cur.after();
      const list = $('[role="tablist"]', root);
      list.addEventListener('click', (ev) => { const b = ev.target.closest('[role="tab"]'); if (b) selectTab(L, b.dataset.sec, false); });
      list.addEventListener('keydown', (ev) => {
        const tabs = $$('[role="tab"]', list), i = tabs.findIndex((b) => b.getAttribute('aria-selected') === 'true');
        const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[ev.key];
        if (next == null) return;
        ev.preventDefault(); selectTab(L, tabs[next].dataset.sec, true);
      });
      return;
    }
    const cur = sectionState[L.key].get();
    const eager = printing ? L.sections : L.sections.filter((s) => s.id === L.sections[0].id || s.id === cur);
    eager.forEach((s) => fillSection(L, s));
    $('[data-skip]', root).addEventListener('click', (ev) => { ev.preventDefault(); $('h2', $('.sl-sec', root)).focus(); });
    root.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-toggle-sec]');
      if (t) { expandSection(L, t.dataset.toggleSec, t.getAttribute('aria-expanded') !== 'true'); return; }
      if (ev.target.closest('[data-collapse-all]')) L.sections.forEach((s) => expandSection(L, s.id, false));
      if (ev.target.closest('[data-expand-all]')) L.sections.forEach((s) => expandSection(L, s.id, true));
    });
    // Lazy render: a section fills in a moment after it nears the viewport; the skeleton shows meanwhile.
    const lazy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      lazy.unobserve(e.target);
      const s = L.sections.find((x) => x.id === e.target.dataset.body);
      setTimeout(() => { if (activeLayout === L) fillSection(L, s); }, 220);
    }), { rootMargin: '400px 0px' });
    $$('[data-body]', root).forEach((b) => { if (b.dataset.state === 'pending') lazy.observe(b); });
    slObservers.push(lazy);
    trackCurrent(L.sections.map((s) => ({ id: s.id, el: $(`#${L.key}-sec-${s.id}`) })), $$('[data-sec-link]', root).map((el) => ({ id: el.dataset.secLink, el })), (id) => sectionState[L.key].set(id));
  }
  // Exec pages keep their layout and only get a compact "On this page" list built from their headings.
  function addPageIndex() {
    const heads = $$('#view h2').filter((h) => !h.closest('.drawer'));
    if (heads.length < 2) return;
    const items = heads.map((h, i) => {
      const clone = h.cloneNode(true); $$('span', clone).forEach((x) => x.remove());
      const title = clone.textContent.trim() || h.textContent.trim(), id = `${current}-sec-${i + 1}`;
      h.id = id; h.tabIndex = -1; h.classList.add('sec-target');
      return { id: String(i + 1), title, el: h };
    });
    const nav = document.createElement('nav');
    nav.className = 'sl-index-compact'; nav.setAttribute('aria-label', 'On this page');
    nav.innerHTML = `<span class="sl-index-head">On this page ${wi('0.8')}</span><ol>${items.map((x) => `<li><a href="#${current}?section=${x.id}" data-sec-link="${x.id}">${esc(x.title)}</a></li>`).join('')}</ol>`;
    $('#view .page-head').after(nav);
    trackCurrent(items, $$('[data-sec-link]', nav).map((el) => ({ id: el.dataset.secLink, el })));
  }
  function jumpToSection(id) {
    if (activeLayout) return goToSection(id);
    const items = $$('#view h2.sec-target'), el = items[Number(id) - 1] || $(`#${CSS.escape(id)}`);
    if (!el) return false;
    el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true });
    return true;
  }
  function syncViewControls() {
    $$('[data-vm]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vm === shownMode()));
    $$('[data-vm-badge]').forEach((b) => { b.innerHTML = `View mode: <b>${modeLabel(shownMode())}</b>${urlMode ? ' (set by URL, not saved)' : ''}`; });
  }
  function stripViewParam() {
    const u = new URL(location.href); u.searchParams.delete('view');
    const hp = hashParams(); hp.delete('view');
    const base = u.hash.split('?')[0], q = hp.toString();
    history.replaceState(null, '', `${u.pathname}${u.search}${base}${q ? `?${q}` : ''}`);
  }
  function setViewMode(mode) {
    if (!parseMode(mode)) return;
    savedMode = mode; urlMode = null; store.set(VIEW_KEY, mode); stripViewParam();
    syncViewControls();
    if (!activeLayout) return;
    snapshotControls();
    pendingJump = sectionState[activeLayout.key].get();
    render();
    const again = $(`#view [data-vm="${mode}"]`); if (again) again.focus({ preventScroll: true });
  }
  // Printing always uses the scroller layout: swap to it for the print job, then swap back.
  function setPrinting(on) {
    if (printing === on) return;
    printing = on;
    if (!activeLayout) return;
    if (on && activeLayout.mode === 'scroll') { activeLayout.sections.forEach((s) => fillSection(activeLayout, s)); return; }
    if (!on && shownMode() === 'scroll') return;
    snapshotControls(); pendingJump = sectionState[activeLayout.key].get(); render();
  }
  window.addEventListener('beforeprint', () => setPrinting(true));
  window.addEventListener('afterprint', () => setPrinting(false));
  matchMedia('print').addEventListener('change', (ev) => setPrinting(ev.matches));
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-vm]'); if (b) setViewMode(b.dataset.vm); });

  // Profile menu on the user chip: colour mode and view mode, kept in sync with the page header controls.
  const userBtn = $('#user-btn'), userMenu = $('#user-menu');
  function setUserMenu(open, returnFocus) {
    userMenu.hidden = !open; userBtn.setAttribute('aria-expanded', open);
    if (open) $('button', userMenu).focus(); else if (returnFocus) userBtn.focus();
  }
  userBtn.addEventListener('click', () => setUserMenu(userMenu.hidden));
  document.addEventListener('click', (ev) => { if (!userMenu.hidden && !ev.target.closest('.user-wrap')) setUserMenu(false); });
  const themeIsDark = () => (document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  function setTheme(mode) {
    document.documentElement.dataset.theme = mode;
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeSet === mode));
  }
  $$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet)));
  $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeSet === (themeIsDark() ? 'dark' : 'light')));

  // ───────── Router ─────────
  const views = {
    'op-overview': viewOpOverview, 'op-exposures': viewOpExposures, 'op-compliance': viewOpCompliance, 'op-assets': viewOpAssets, 'op-asset': viewOpAsset,
    'op-components': viewOpComponents, 'op-changes': viewOpChanges, 'op-ip': viewOpIp, 'op-advisories': viewOpAdvisories, 'op-exec': viewOpExec,
    'gc-overview': viewGcOverview, 'gc-departments': viewGcDepartments, 'gc-department': viewGcDepartment, 'gc-advisories': viewGcAdvisories,
    'op-dmarc': viewOpDmarc, 'op-validation': viewOpValidation, 'op-reports': viewOpReports, 'op-settings': viewOpSettings,
    'gc-policy': viewGcPolicy, 'gc-reports': viewGcReports,
    'admin-health': viewAdminHealth, 'admin-tags': viewAdminTags, 'admin-orgs': viewAdminOrgs, 'admin-users': viewAdminUsers,
    'admin-sources': viewAdminSources, 'admin-review': viewAdminReview, 'admin-flags': viewAdminFlags, 'admin-untrusted-cas': viewAdminUntrustedCas, 'admin-fp': viewAdminFp, 'admin-audit': viewAdminAudit,
  };
  const afterRender = {
    'op-exposures': bindExposures,
    'op-components': () => bindComponentSearch('cs-op', { gcWide: false }),
    'gc-overview': () => lineChart($('#trend'), trend, months, 50, 100),
    'gc-departments': bindDepts,
    'op-reports': bindReports,
    'admin-flags': bindFlags,
    'admin-untrusted-cas': bindUntrustedCas,
    'admin-audit': bindAudit,
    'gc-advisories': () => {
      if (patchPreset) { $('#cs-gc-p').value = patchPreset[0]; $('#cs-gc-v').value = patchPreset[1]; patchPreset = null; }
      bindComponentSearch('cs-gc', { gcWide: true });
    },
  };

  const scopes = { op: ['Health Canada', 'Public Health Agency of Canada', 'All my orgs (2)'], gc: ['Government of Canada'], admin: ['Tracker platform'] };
  let ws = 'op', current = 'op-overview', drill = null;
  const scopeName = () => drill || $('#scope').value;
  function setScopeOptions(w) {
    let list = scopes[w].slice();
    if (w === 'op' && drill && !list.includes(drill)) list = [drill, ...list];
    const keep = $('#scope').value;
    $('#scope').innerHTML = list.map((s) => `<option>${esc(s)}</option>`).join('');
    if (w === 'op' && drill) $('#scope').value = drill; else if (list.includes(keep)) $('#scope').value = keep;
    $('#op-scope-note').textContent = scopeName().replace(/ \(\d+\)$/, '');
  }
  $('#scope').addEventListener('change', () => { $('#op-scope-note').textContent = scopeName(); render(); });
  const preview = () => $('#preview').value;
  function applyRole() {
    const p = preview();
    document.body.classList.remove('preview-gc', 'preview-orgadmin', 'preview-orguser');
    if (p !== 'super') document.body.classList.add('preview-' + p);
    $('#role-chip').textContent = { super: 'SUPER ADMIN', gc: 'GC VIEWER', orgadmin: 'ORG ADMIN', orguser: 'ORG USER' }[p];
    $('.ws-gc').hidden = !(p === 'super' || p === 'gc');
    $('.ws-admin').hidden = p !== 'super';
    $$('.gc-hide').forEach((n) => (n.hidden = p === 'gc'));
    $$('.gc-review-only').forEach((n) => (n.hidden = p !== 'gc'));
    const ro = p === 'gc' || (drill && ws === 'op');
    document.body.classList.toggle('readonly', !!ro);
    $('#ro-banner').hidden = !(ro && ws === 'op');
    $('#ro-text').textContent = p === 'gc' && !drill ? 'Read-only. gc_viewer can see every verified department but cannot change findings or accept risk.' : `Read-only. You opened ${drill || 'this department'} from the Exec view; actions are hidden.`;
    $('#ro-back').hidden = !drill;
  }
  function render() {
    const h = current;
    teardownObservers(); activeLayout = null;
    $('#view').innerHTML = views[h](scopeName());
    if (afterRender[h]) afterRender[h]();
    if (activeLayout) mountLayout(); else if (INDEX_PAGES.has(h)) addPageIndex();
    applyRole(); syncViewControls();
    if (pendingJump) { const id = pendingJump; pendingJump = null; if (activeLayout && activeLayout.mode === 'scroll') goToSection(id, { instant: true }); else if (!activeLayout) jumpToSection(id); }
  }
  function route(fromHash) {
    const raw = (location.hash || '').slice(1), q = raw.indexOf('?');
    let h = q >= 0 ? raw.slice(0, q) : raw;
    const hp = hashParams(), viewParam = parseMode(hp.get('view'));
    if (viewParam) urlMode = viewParam;
    const section = hp.get('section') || bootSection; bootSection = null;
    if (fromHash === true && h && !views[h] && jumpToSection(h)) return;
    if (!h || !views[h]) h = 'op-overview';
    const p = preview();
    // gc_viewer holders of gc:review reach the TBS review queue (C3); every other Admin screen is super admin only.
    if (h.startsWith('admin-') && p !== 'super' && !(p === 'gc' && h === 'admin-review')) h = p === 'gc' ? 'gc-overview' : 'op-overview';
    if (h === 'op-exec' && (p === 'orguser' || p === 'gc')) h = p === 'gc' ? 'gc-overview' : 'op-overview';
    if (h.startsWith('gc-') && p !== 'super' && p !== 'gc') h = 'op-overview';
    if (h === 'op-settings' && (p === 'orguser' || p === 'gc')) h = 'op-overview';
    if (fromHash === true && section && h === current && jumpToSection(section)) return;
    current = h;
    const newWs = h.split('-')[0];
    if (newWs !== 'op') drill = null;
    if (newWs !== ws) ws = newWs;
    setScopeOptions(ws);
    $$('.workspace button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ws === ws));
    $$('.nav-link').forEach((a) => a.removeAttribute('aria-current'));
    applyRole(); // so hidden duplicates (the gc_viewer TBS review link) are skipped below
    const link = $$(`.nav-link[href="#${h}"]`).find((a) => !a.hidden && getComputedStyle(a.parentElement).display !== 'none') || $(`.nav-link[href="#${h}"]`) || $$('.nav-link[data-also]').find((a) => a.dataset.also.split(' ').includes(h));
    if (link) link.setAttribute('aria-current', 'page');
    closeDrawer();
    pendingJump = section; controlSnap = {};
    render();
    if (!section) $('#main').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  window.addEventListener('hashchange', () => route(true));

  $('#preview').addEventListener('change', () => {
    const p = preview(); drill = null;
    if ((p === 'orgadmin' || p === 'orguser') && !current.startsWith('op-')) location.hash = 'op-overview';
    else if (p === 'gc' && current.startsWith('admin-')) location.hash = 'gc-overview';
    route();
  });
  $$('.workspace button').forEach((b) => b.addEventListener('click', () => {
    drill = null; location.hash = { op: 'op-overview', gc: 'gc-overview', admin: 'admin-health' }[b.dataset.ws];
  }));

  // Delegated clicks: drill-down, asset links, department links, patch-list presets, guidance-tag filter, toasts, drawer rows.
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-drill],[data-asset],[data-ip],[data-dept],[data-patch],[data-gtag],[data-dmarc],[data-toast]');
    if (el) {
      if (el.dataset.drill) drill = el.dataset.drill;
      if (el.dataset.ip) { ipName = el.dataset.ip; if (current === 'op-ip') render(); }
      if (el.dataset.asset) { assetName = el.dataset.asset; detailTab = 'overview'; if (current === 'op-asset') render(); }
      if (el.dataset.dept) { deptName = el.dataset.dept; if (current === 'gc-department') render(); }
      if (el.dataset.patch) { patchPreset = el.dataset.patch.split('|'); if (current === 'gc-advisories') render(); }
      if (el.dataset.gtag) { xstate.gtag = el.dataset.gtag; xstate.cat = el.dataset.gtag.startsWith('threat-') ? 'threat' : 'gc'; xstate.view = 'open'; if (current === 'op-exposures') render(); }
      if (el.dataset.dmarc) { dmarcDomain = el.dataset.dmarc; render(); $('#dmarc-report').scrollIntoView({ block: 'nearest' }); }
      if (el.dataset.toast) toast(el.dataset.toast);
      return;
    }
    if (ev.target.closest('input,button,a,select,label')) return;
    const tr = ev.target.closest('[data-open]'); if (tr) openDrawer(tr.dataset.open);
  });
  $('#cmdk').addEventListener('input', () => { if (current !== 'op-exposures') location.hash = 'op-exposures'; else renderExposures(); });
  document.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); $('#cmdk').focus(); return; }
    if (ev.key === 'Escape') { if (!userMenu.hidden) { setUserMenu(false, true); return; } closeDrawer(); return; }
    if (current !== 'op-exposures' || ev.target.closest('input,select,textarea')) return;
    const rows = visibleRows();
    if (ev.key === 'j') { xstate.cursor = Math.min(rows.length - 1, xstate.cursor + 1); renderExposures(); }
    else if (ev.key === 'k') { xstate.cursor = Math.max(0, xstate.cursor - 1); renderExposures(); }
    else if (ev.key === 'x' && rows[xstate.cursor] && !document.body.classList.contains('readonly')) { const id = rows[xstate.cursor].id; xstate.selected.has(id) ? xstate.selected.delete(id) : xstate.selected.add(id); renderExposures(); }
    else if (ev.key === 'a' && !document.body.classList.contains('readonly') && (xstate.selected.size || rows[xstate.cursor])) toast(`Assign ${xstate.selected.size ? `${xstate.selected.size} selected findings` : rows[xstate.cursor].id}: pick an assignee (mockup).`);
    else if (ev.key === 'e' && rows[xstate.cursor]) openDrawer(rows[xstate.cursor].id);
    else if (ev.key === '/') { ev.preventDefault(); $('#cmdk').focus(); }
  });

  // Theme toggle, work-item toggle, locale (mock)
  $('#theme').addEventListener('click', () => setTheme(themeIsDark() ? 'light' : 'dark'));
  const wiPref = store.get('tracker-mock-wi');
  if (wiPref === '0') { $('#wi-toggle').checked = false; document.body.classList.add('hide-wi'); }
  $('#wi-toggle').addEventListener('change', (ev) => { document.body.classList.toggle('hide-wi', !ev.target.checked); store.set('tracker-mock-wi', ev.target.checked ? '1' : '0'); });
  $('#locale').addEventListener('click', (ev) => { ev.currentTarget.textContent = ev.currentTarget.textContent === 'Français' ? 'English' : 'Français'; });

  route();
})();
