(() => {
  // Tracker CTEM console mockup v2 (plan update 17 December 2026). Every page renders into #view from the sample data below.
  // v2 is the guided experience (B3): each screen leads with next steps, uses plain language first, keeps tables lean,
  // and shows three layers of detail: 1 summary and next step, 2 explanation in words, 3 technical (always one click away, never open by default).
  // Work-item badges (.wi) point at CTEM_PLAN_v2.md. Removed items leave ID gaps and are never referenced.

  // ───────── Roadmaps (1.8) ─────────
  const WEB_STEPS = ['Assess', 'Deploy', 'Enforce', 'Harden'];
  const MAIL_STEPS = ['Assess', 'Deploy', 'Enforce', 'Maintain'];
  const WEB_STEP_HELP = ['No working secure connection yet', 'Secure connection with a valid certificate', 'Secure connections are enforced', 'Only strong encryption is offered'];
  const MAIL_STEP_HELP = ['No email spoofing protection yet', 'Spoofing protection published, reports go to CCCS', 'Approved senders are listed and email is signed', 'Spoofed email is blocked'];
  const WEB_STEP_TECH = ['No HTTPS endpoint, or HTTPS fails', 'HTTPS with a valid certificate', 'HTTP redirects to HTTPS and HSTS is set', 'TLS 1.2+ only, approved ciphers, curves and certificate'];
  const MAIL_STEP_TECH = ['No DMARC policy with an RUA address yet', 'DMARC policy with an RUA address', 'Deploy, plus SPF and DKIM pass', 'p=quarantine or reject at pct=100'];
  const TAG_CATEGORIES = ['environment', 'service', 'hosting', 'technology', 'program', 'lifecycle', 'status'];
  const pl = (n, word, plural) => (n === 1 ? word : plural || word + 's');
  const fmt = (n) => Number(n).toLocaleString('en-CA');

  // ───────── Guidance catalogue (B1, B7, Appendix B) ─────────
  // Reference data a finding points at by ID (guidanceTag). Findings never copy it; Finding.guidance resolves it at read time.
  // plain + std: the label, plain name first and the standard name after (B3). what / next: layer 1. why / fix / saw: layer 2.
  // req, level, control, tech: layer 3. road + step: the roadmap step the tag blocks. group: the fix key for grouped next steps (1.8).
  // act(n, sample): the grouped action title. ev(host): evidence template for generated sample findings.
  const GUIDANCE = {
    ssl2: { plain: 'Secure connection', std: 'HTTPS', req: 'DSD-G Web 1.1', level: 'required', control: 'HTTPS', road: 'web', step: 1, noun: 'website',
      act: (n) => `Set up a secure connection (HTTPS) on ${n} ${pl(n, 'website')}`,
      what: 'This website has no working secure connection, so anything sent to it can be read or changed on the way.',
      next: 'Turn on HTTPS with a valid certificate.',
      why: 'Without a secure connection, people can\'t be sure they reached the real site, and anything they type can be intercepted.',
      fix: 'Turn on HTTPS with a certificate from an approved certificate authority. Then send all plain HTTP visits to the HTTPS address.',
      saw: (e) => `Tracker couldn't open a secure connection to ${e.asset}.`,
      tech: 'Serve HTTPS on 443 with a valid chain. ssl2: no certificate presented.',
      ev: (h) => ({ host: h + ':443', record: 'TLS handshake failed: no certificate presented', proof: 'negative guidance tag ssl2\nrequirementLevel: required' }) },
    https9: { plain: 'Secure connection enforced', std: 'HSTS', req: 'DSD-G Web 1.2', level: 'required', control: 'HSTS', road: 'web', step: 2, noun: 'website',
      act: (n) => `Enforce secure connections (HSTS) on ${n} ${pl(n, 'website')}`,
      what: 'This website doesn\'t tell browsers to always use a secure connection.',
      next: 'Turn on HSTS for this website.',
      why: 'Without it, a visitor\'s first visit can be sent to a fake copy of the site that isn\'t encrypted.',
      fix: 'Add the Strict-Transport-Security header with a max-age of at least one year. Your web team or hosting provider sets it on the web server or content delivery network.',
      saw: (e) => `On ${e.last || '30 Nov'}, ${e.asset} answered without the header that turns this on.`,
      tech: 'Send Strict-Transport-Security with max-age of at least 31536000.',
      ev: (h) => ({ host: h + ':443', record: 'response headers: no Strict-Transport-Security', proof: 'negative guidance tag https9\nrequirementLevel: required' }) },
    ssl24: { plain: 'Old encryption versions turned off', std: 'TLS 1.0 and 1.1', req: 'DSD-G Web 1.5', level: 'required', control: 'TLS protocols', road: 'web', step: 3, noun: 'website',
      act: (n) => `Turn off old encryption (TLS 1.0 and 1.1) on ${n} ${pl(n, 'website')}`,
      what: 'This website still accepts old encryption versions that are no longer safe.',
      next: 'Turn off TLS 1.0 and 1.1, and keep TLS 1.2 and 1.3.',
      why: 'Old versions have known weaknesses. An attacker can force a connection down to them and read the traffic.',
      fix: 'In the web server or load balancer settings, allow only TLS 1.2 and TLS 1.3. Most current browsers already use them.',
      saw: (e) => `${e.asset} still accepts TLS 1.0 and TLS 1.1.`,
      tech: 'Disable TLS 1.0 and 1.1. Offer TLS 1.2 and 1.3 only (ITSP.40.062).',
      ev: (h) => ({ host: h + ':443', record: 'protocols offered: TLSv1.0, TLSv1.1, TLSv1.2', proof: 'negative guidance tag ssl24 · ITSP.40.062\nrequirementLevel: required', fields: [['Cipher list (TLS 1.2)', 'ECDHE-RSA-AES256-GCM-SHA384, ECDHE-RSA-AES128-GCM-SHA256, ECDHE-RSA-AES128-SHA, AES128-SHA'], ['Cipher list (TLS 1.0 and 1.1)', 'ECDHE-RSA-AES128-SHA, AES128-SHA, DES-CBC3-SHA'], ['Curves', 'X25519, secp256r1']] }) },
    dmarc2: { plain: 'Email spoofing protection', std: 'DMARC', req: 'DSD-G Email 1.3.1 (CCCS A.2.3)', level: 'required', control: 'DMARC', road: 'mail', step: 1, noun: 'domain',
      act: (n) => `Set up email spoofing protection (DMARC) on ${n} ${pl(n, 'domain')}`,
      what: 'Anyone can send email that looks like it comes from this domain.',
      next: 'Publish a DMARC record that sends reports to CCCS.',
      why: 'Spoofed email from a government address is a common way to trick people into phishing.',
      fix: 'Publish a DMARC record, starting with p=none and reports sent to dmarc@cyber.gc.ca. Move to quarantine or reject once the reports look clean.',
      saw: (e) => `No DMARC record was found for ${e.asset}.`,
      tech: 'Publish DMARC with at least p=none and rua=mailto:dmarc@cyber.gc.ca.',
      ev: (h) => ({ host: '_dmarc.' + h, record: `TXT _dmarc.${h}: no record`, proof: 'negative guidance tag dmarc2\nrequirementLevel: required' }) },
    spf2: { plain: 'Approved email senders listed', std: 'SPF', req: 'DSD-G Email 1.3.3 (CCCS A.3.3)', level: 'required', control: 'SPF', road: 'mail', step: 2, noun: 'domain',
      act: (n) => `List approved email senders (SPF) for ${n} ${pl(n, 'domain')}`,
      what: 'This domain doesn\'t say which mail servers are allowed to send its email.',
      next: 'Publish an SPF record that lists your mail services.',
      why: 'Without the list, receiving mail servers can\'t tell real email from fake email.',
      fix: 'Publish an SPF record that lists every service that sends email for the domain and ends in -all. A domain that sends no email publishes "v=spf1 -all".',
      saw: (e) => `No SPF record was found for ${e.asset}.`,
      tech: 'Publish an SPF record that lists every authorized sender and ends in -all.',
      ev: (h) => ({ host: h, record: `TXT ${h}: no v=spf1 record`, proof: 'negative guidance tag spf2\nrequirementLevel: required' }) },
    dkim11: { plain: 'Email signed with a strong key', std: 'DKIM', req: 'DSD-G Email 1.3.5', level: 'required', control: 'DKIM', road: 'mail', step: 2, noun: 'domain',
      act: (n) => `Use a stronger email signing key (DKIM) on ${n} ${pl(n, 'domain')}`,
      what: 'Email from this domain is signed with a key that is too weak.',
      next: 'Replace the 1024-bit DKIM key with a 2048-bit key.',
      why: 'A weak key can be broken, so someone could sign fake email as you.',
      fix: 'Ask your email provider for a new 2048-bit signing key, publish it, then retire the old one.',
      saw: (e) => `${e.asset} signs email with a 1024-bit key.`,
      tech: 'DKIM selector key below 2048-bit RSA (dkim11: invalid crypto).',
      ev: (h) => ({ host: 'selector1._domainkey.' + h, record: 'selector1 · RSA 1024', proof: 'negative guidance tag dkim11\nrequirementLevel: required' }) },
    web1: { plain: 'Protection against injected scripts', std: 'Content-Security-Policy', req: 'DSD-G Web 2.4', level: 'required', control: 'Security headers', noun: 'website', countsFrom: '1 Dec 2026', wi: '0.12',
      act: (n) => `Add script protection (Content-Security-Policy) to ${n} ${pl(n, 'website')}`,
      what: 'This website doesn\'t limit where its pages can load scripts from.',
      next: 'Add a Content-Security-Policy header.',
      why: 'If someone finds a way to inject a script, the browser will run it. This header blocks scripts from places you didn\'t approve.',
      fix: 'Add a Content-Security-Policy header that lists where scripts, frames and plugins may come from. Start in report-only mode to find what breaks.',
      saw: (e) => `${e.asset} answered without a Content-Security-Policy header.`,
      tech: 'Send a Content-Security-Policy header that restricts script, frame and object sources.',
      ev: (h) => ({ host: h + ':443', record: 'response headers: no Content-Security-Policy', proof: 'negative guidance tag web1\nrequirementLevel: required · countsFrom 2026-12-01' }) },
    web5: { plain: 'Security contact published', std: 'security.txt', req: 'DSD-G Web 4.5', level: 'required', control: 'security.txt', noun: 'website', countsFrom: '1 Dec 2026', wi: '0.13',
      act: (n) => `Publish a security contact (security.txt) on ${n} ${pl(n, 'website')}`,
      what: 'This website doesn\'t say how to report a security problem.',
      next: 'Publish a security.txt file with a contact and an expiry date.',
      why: 'People who find a problem need a quick, safe way to tell you about it.',
      fix: 'Publish a small text file at /.well-known/security.txt with a Contact line and an Expires date. CVD enrollment gives you the reporting address.',
      saw: (e) => `${e.asset} has no file at /.well-known/security.txt.`,
      tech: 'Publish /.well-known/security.txt (RFC 9116) with Contact and Expires fields.',
      ev: (h) => ({ host: h, record: 'GET /.well-known/security.txt → 404', proof: 'negative guidance tag web5\nrequirementLevel: required · countsFrom 2026-12-01' }) },
    atr1: { plain: 'Supported GC technology', std: 'deprecated technology', req: 'DSD-H, DSD-G AppHost 2.1', level: 'required', control: 'Deprecated technology', noun: 'website', wi: '0.15',
      act: (n) => `Move ${n} ${pl(n, 'website')} off retired GC technology`,
      what: 'This website uses a GC technology that is being retired.',
      next: 'Plan the move off the retired technology.',
      why: 'Retired technology stops getting security fixes.',
      fix: 'Plan the move by the date on the TBS list of deprecated technology.',
      saw: () => 'The site loads files from WET 3, which is on the TBS list of deprecated technology.',
      tech: 'Plan the migration off the deprecated technology by the date on the TBS list.' },
    dns3: { plain: 'Lookalike domains referred', std: 'lookalike domain', req: 'DSD-G DNS 1.3', level: 'recommended', control: 'DNS hygiene', noun: 'lookalike domain', wi: '2.7',
      act: (n) => `Refer ${n} lookalike ${pl(n, 'domain')} to CCCS`,
      what: 'Someone else registered a domain that looks like yours, and it can receive email.',
      next: 'Refer it to CCCS for takedown.',
      why: 'Lookalike domains are used for phishing that appears to come from your department.',
      fix: 'Refer the domain to CCCS through the agreed reporting channel. CCCS works with registrars to take it down.',
      saw: () => 'hc-sc-gc.ca was registered on 12 Nov 2026 and has a working mail server.',
      tech: 'Refer the lookalike to CCCS for takedown through the agreed reporting channel.' },
    dns5: { plain: 'No dangling DNS records', std: 'dangling CNAME', req: 'DSD-G DNS 2.2', level: 'required', control: 'DNS hygiene', noun: 'record', group: 'dangling', wi: '1.1',
      what: 'A DNS record points to a cloud service that no longer exists.',
      next: 'Remove the DNS record, or point it at a service you run.',
      why: 'Anyone can claim the old cloud name and serve their own content on your address. This is called a subdomain takeover.',
      fix: 'Delete the record, or point it to an active GC service. Records for retired services must be removed within 24 hours.',
      saw: (e) => `${e.asset} points to a cloud name that no longer exists.`,
      tech: 'Remove or repoint the CNAME. Purge within 24 hours of decommissioning (DSD-G DNS 2.3).',
      ev: (h) => ({ host: h, record: 'CNAME → hc-promo-2019.azurewebsites.net', proof: 'NXDOMAIN on CNAME target\nconfidence: confirmed' }) },
    dns7: { plain: 'No dangling DNS records', std: 'dangling A record', req: 'DSD-G DNS 2.2', level: 'required', control: 'DNS hygiene', noun: 'record', group: 'dangling', wi: '2.15',
      what: 'A DNS record points to a cloud address you may no longer own.',
      next: 'Remove the DNS record, or reattach the address.',
      why: 'If the cloud provider gives that address to someone else, they receive your visitors.',
      fix: 'Delete the record, or reattach the address to an active GC resource. Remove records for retired services within 24 hours.',
      saw: (e) => `${e.asset} points to an address in a public cloud range, and nothing answers there.`,
      tech: 'Remove the A/AAAA record, or reattach the address. Purge within 24 hours (DSD-G DNS 2.3).' },
    sys1: { plain: 'Management services hidden from the Internet', std: 'exposed management interface', req: 'DSD-G Sys 4.1.2', level: 'required', control: 'System management', noun: 'service', wi: '2.10',
      act: (n) => `Take ${n} remote management ${pl(n, 'service')} off the Internet`,
      what: 'A remote management service is open to the whole Internet.',
      next: 'Close it to the Internet and reach it through GC remote access.',
      why: 'Attackers scan for these services constantly and try to guess passwords.',
      fix: 'Block the port at the firewall and use a GC remote-access service instead.',
      saw: () => 'A public data source shows remote desktop (port 3389) open on 198.51.100.24, the address jump01 uses. Tracker doesn\'t scan ports itself.',
      tech: 'Remove the management interface from direct exposure; reach it through a GC remote-access service.' },
    'threat-cve': { plain: 'Known security flaw', std: 'CVE', noun: 'website',
      act: (n, e) => `Patch ${e.product} on ${n} ${pl(n, 'website')} (known exploited flaw)`,
      what: 'This website runs a software version with a known security flaw.',
      next: 'Update to a fixed version.',
      why: 'This flaw is on the list of flaws attackers are known to use, so it should be fixed first.',
      fix: 'Update to the vendor\'s fixed version. Known exploited flaws use the KEV due date when it is earlier than your SLA.',
      saw: (e) => `${e.asset} reports ${e.sub}, which has this flaw.`,
      tech: 'Apply the vendor fix for the matched version. KEV-listed flaws use the KEV due date when earlier.' },
    'threat-hackerone': { plain: 'Researcher report', std: 'HackerOne', noun: 'report',
      act: (n) => `Review ${n} researcher ${pl(n, 'report')} (HackerOne)`,
      what: 'A security researcher reported a problem through your disclosure program.',
      next: 'Review the report within five business days.',
      why: 'The researcher showed the problem can be used. Quick answers keep researchers reporting to you.',
      fix: 'Confirm the problem, plan the fix, and update the report state. Tracker sends the state back to HackerOne.',
      saw: () => 'A researcher reported it on 22 Nov and confirmed they could reproduce it.',
      tech: 'Review the researcher report within five business days (VMG coordinated disclosure).' },
    'threat-untrusted-certificate': { plain: 'Certificate from a trusted authority', std: 'untrusted CA', noun: 'certificate',
      act: (n) => `Replace ${n} ${pl(n, 'certificate')} from an untrusted authority`,
      what: 'This website uses a certificate from an authority the GC doesn\'t trust.',
      next: 'Replace it with a certificate from a recommended authority.',
      why: 'Certificates from untrusted authorities may not meet GC rules and can be withdrawn at short notice.',
      fix: 'Get a new certificate from an authority that follows the GC recommendations for TLS server certificates, and install it.',
      saw: () => 'The certificate was issued by Example Untrusted Authority Ltd, which is on the GC list of untrusted authorities.',
      tech: 'Replace with a certificate from a CA that follows the GC TLS server certificate recommendations. Moves to gc-compliance if TBS confirms it breaks DSD-G Web 1.3.' },
    'threat-advisory': { plain: 'Software named in a CCCS alert', std: 'advisory', noun: 'website',
      act: (n) => `Update PHP on ${n} ${pl(n, 'website')} named in a CCCS alert`,
      what: 'This website runs a version named in a CCCS alert.',
      next: 'Apply the patch the alert names.',
      why: 'CCCS alerts cover flaws that matter to the GC right now.',
      fix: 'Apply the vendor patch named in the alert. The patch list shows every affected website.',
      saw: (e) => `${e.asset} runs ${e.sub}. Alert AL26-026 covers PHP before 8.2.20.`,
      tech: 'Apply the vendor patch the advisory names.' },
    'threat-cloud-storage-endpoint': { plain: 'Public cloud storage checked', std: 'cloud storage endpoint', noun: 'container',
      act: (n) => `Check ${n} public cloud storage ${pl(n, 'container')}`,
      what: 'A cloud storage container under a GC name can be read by anyone.',
      next: 'Confirm it is meant to be public.',
      why: 'Public containers sometimes hold files that were never meant to be shared.',
      fix: 'Check with the owner that everything in it is meant to be public. If not, make it private.',
      saw: () => 'static.hc-sc.gc.ca points to a storage container that allows anonymous access. Tracker never reads its contents.',
      tech: 'Confirm the container is meant to be public. Tracker records the endpoint only. Becomes dns7 if it dangles.' },
    'threat-leaked-credential': { plain: 'Accounts kept out of breach data', std: 'leaked credential', noun: 'account',
      act: (n) => `Reset ${n} GC ${pl(n, 'account')} found in breach data`,
      what: 'A GC account appeared in data stolen from another service.',
      next: 'Reset the password and check recent sign-ins.',
      why: 'People reuse passwords, so a leak elsewhere can open a GC account.',
      fix: 'Reset the password, check sign-in logs, and make sure multi-factor authentication is on.',
      saw: () => 'The account appeared in a breach list on 2 Nov 2026. Tracker keeps only a masked name and a hash.',
      tech: 'Reset the credential and check sign-in logs. Tracker holds the identifier, source, date and a hash only.' },
    'threat-certificate-expiring': { plain: 'Certificate renewed on time', std: 'certificate expiry', noun: 'certificate',
      act: (n) => `Renew ${n} ${pl(n, 'certificate')} that ${n === 1 ? 'expires' : 'expire'} soon`,
      what: 'The website\'s certificate expires soon.',
      next: 'Renew the certificate before it expires.',
      why: 'When it expires, browsers show a warning and most visitors leave.',
      fix: 'Renew with an authority that follows the GC recommendations, and install the new certificate before the expiry date.',
      saw: (e) => `The certificate on ${e.asset} expires on ${e.expires || '10 Dec 2026'}.`,
      tech: 'Renew with a CA that follows the GC TLS server certificate recommendations (2.4).',
      ev: (h) => ({ host: h + ':443', record: 'notAfter 2027-01-08T23:59:59Z · Issuer: Entrust OV TLS ISSUING RSA CA 1', proof: 'SHA-256 9A:41:…:0C', fields: [['Certificate chain', '1 leaf CN=' + h + ' · 2 Entrust OV TLS ISSUING RSA CA 1 · 3 Entrust Root Certification Authority G2']] }) },
    // Mail transport encryption (2.26): CCCS guidance, so recommended (B7). per: 'sub' counts mail servers (the finding's sub), not domains.
    email3: { plain: 'Email encryption offered', std: 'STARTTLS', req: 'CCCS ITSP.40.062', level: 'recommended', control: 'Email encryption in transit', noun: 'mail server', per: 'sub', wi: '2.26',
      title: 'A mail server doesn\'t offer encryption (STARTTLS)',
      act: (n) => `Turn on encryption (STARTTLS) on ${n} mail ${pl(n, 'server')}`,
      what: 'A mail server for this domain doesn\'t offer encryption, so email sent to it travels in plain text.',
      next: 'Turn on STARTTLS on the mail server.',
      why: 'Anyone who can see the traffic between mail servers can read email that isn\'t encrypted.',
      fix: 'Turn on STARTTLS with a valid certificate and TLS 1.2 or higher. If the server can\'t do it, move the domain\'s email to a gateway that can.',
      saw: (e) => `${e.sub} accepted a connection on port 25 but didn't offer STARTTLS.`,
      tech: 'Offer STARTTLS on port 25 with TLS 1.2 or 1.3 and ITSP.40.062 ciphers.' },
    email4: { plain: 'Only current email encryption', std: 'mail server TLS', req: 'CCCS ITSP.40.062', level: 'recommended', control: 'Email encryption in transit', noun: 'mail server', per: 'sub', wi: '2.26',
      title: 'A mail server still accepts old encryption (TLS 1.0 and 1.1)',
      act: (n) => `Turn off old encryption (TLS 1.0 and 1.1) on ${n} mail ${pl(n, 'server')}`,
      what: 'A mail server for this domain still accepts old encryption versions or weak encryption methods.',
      next: 'Allow only TLS 1.2 and 1.3 with approved encryption methods.',
      why: 'Old versions have known weaknesses. A sending server can be pushed down to them, and the email can be read.',
      fix: 'In the mail server or gateway settings, allow only TLS 1.2 and TLS 1.3 and the ciphers in ITSP.40.062. If the server is shared, ask the team that runs it.',
      saw: (e) => `${e.sub} offers TLS 1.0 and TLS 1.1, and a cipher outside ITSP.40.062 (3DES).`,
      tech: 'Offer TLS 1.2 and 1.3 only, with ITSP.40.062 cipher suites, on the SMTP STARTTLS service.' },
    email5: { plain: 'Valid mail server certificate', std: 'mail server certificate', req: 'CCCS ITSP.40.062', level: 'recommended', control: 'Email encryption in transit', noun: 'mail server', per: 'sub', wi: '2.26',
      title: 'A mail server\'s certificate has expired',
      act: (n) => `Replace the expired certificate on ${n} mail ${pl(n, 'server')}`,
      what: 'A mail server for this domain uses a certificate that has expired.',
      next: 'Install a valid certificate that matches the mail server\'s name.',
      why: 'Sending servers that check certificates, including those that follow MTA-STS or DANE, won\'t deliver email to it.',
      fix: 'Get a certificate for the mail server\'s name from a recommended authority and install it. Set a reminder to renew it.',
      saw: (e) => `The certificate on ${e.sub} expired on 20 Nov 2026.`,
      tech: 'Serve a certificate that is in date, chains to a trusted root and matches the MX host name.' },
    email6: { plain: 'Senders must encrypt', std: 'MTA-STS or DANE', req: 'CCCS ITSP.40.062, ITSP.40.065', level: 'recommended', control: 'Email encryption in transit', noun: 'email domain', wi: '2.26',
      title: 'Sending servers can\'t insist on encryption (no MTA-STS or DANE)',
      act: (n) => `Publish an MTA-STS policy for ${n} email ${pl(n, 'domain')}`,
      what: 'Email to this domain is encrypted, but sending servers can\'t insist on it.',
      next: 'Publish an MTA-STS policy in enforce mode.',
      why: 'Without a policy, an attacker on the network can remove the encryption and the sending server will still deliver the email.',
      fix: 'Publish a _mta-sts TXT record and a policy file at https://mta-sts.<domain>/.well-known/mta-sts.txt that lists your mail servers. Start in testing mode, then move to enforce. A DNSSEC-signed domain can use DANE instead.',
      saw: (e) => `${e.asset} has no _mta-sts record and no DANE record.`,
      tech: 'Publish MTA-STS (RFC 8461) in enforce mode, or DANE TLSA (RFC 7672) on a DNSSEC-signed zone.' },
    email7: { plain: 'Email encryption policy enforced', std: 'MTA-STS mode', req: 'CCCS ITSP.40.062', level: 'recommended', control: 'Email encryption in transit', noun: 'email domain', wi: '2.26',
      title: 'The email encryption policy is still in testing mode (MTA-STS)',
      act: (n) => `Move the MTA-STS policy to enforce on ${n} email ${pl(n, 'domain')}`,
      what: 'This domain\'s email encryption policy is in testing mode, so sending servers don\'t insist on encryption yet.',
      next: 'Change the MTA-STS policy from testing to enforce.',
      why: 'In testing mode, sending servers only report problems. They still deliver email that isn\'t encrypted.',
      fix: 'Check the TLS reports for failures, then change "mode: testing" to "mode: enforce" in the policy file and update the id in the _mta-sts record.',
      saw: (e) => `The MTA-STS policy for ${e.asset} says "mode: testing".`,
      tech: 'Set mode: enforce in the MTA-STS policy, list every MX host, and bump the _mta-sts id.' },
    email8: { plain: 'DANE record matches', std: 'DANE TLSA', req: 'CCCS ITSP.40.062, ITSP.40.065', level: 'recommended', control: 'Email encryption in transit', noun: 'mail server', per: 'sub', wi: '2.26',
      title: 'The DANE record doesn\'t match the mail server\'s certificate',
      act: (n) => `Update the DANE record for ${n} mail ${pl(n, 'server')}`,
      what: 'The DANE record for a mail server doesn\'t match the certificate it uses.',
      next: 'Publish a DANE record that matches the current certificate.',
      why: 'Sending servers that check DANE won\'t deliver email when the record doesn\'t match.',
      fix: 'Publish a TLSA record for the current certificate or its issuer, then remove the old one. Publish the new record before you change certificates next time.',
      saw: (e) => `The TLSA record at _25._tcp.${e.sub} matches an older certificate.`,
      tech: 'Publish a TLSA 3 1 1 or 2 1 1 record that matches the served chain. Valid only on a DNSSEC-signed zone (dns10).' },
  };
  // Fix groups that span more than one tag (1.8): one action, one count.
  const FIX_GROUPS = { dangling: { act: (n) => `Remove ${n} unused DNS ${pl(n, 'record')} (dangling records)`, noun: 'record' } };
  // Restricted finding types (Classification): visible to org:sensitive members, gc_viewer and super admins; every view is audit-logged.
  const isRestricted = (e) => ['leaked-credential', 'exposed-secret', 'hackerone-report'].includes(e.type) || (e.type === 'cve' && e.kev) || e.gtag === 'ra2';

  // ───────── Organizations, people and teams (1.11) ─────────
  // Health Canada is a large org that splits work into teams. PMPRB is a small org with no teams: team controls never appear there.
  const ORGS = {
    HC: { key: 'HC', name: 'Health Canada', apex: 'hc-sc.gc.ca', total: 1284, public: 1102, internal: 182, web: [41, 96, 212, 935], mail: [58, 141, 233, 852], webPrev: 71.7, mailPrev: 65.3, lastVisit: '2 days ago' },
    PMPRB: { key: 'PMPRB', name: 'Patented Medicine Prices Review Board', apex: 'pmprb-cepmb.gc.ca', lastVisit: '6 days ago', webPrev: 40, mailPrev: 80 },
  };
  const ALL_SCOPE = 'All my orgs (2)';
  const TEAMS = [
    { org: 'HC', name: 'Web platform', desc: 'Public websites and web applications', members: ['M. Tremblay', 'K. Nguyen', 'L. Chen'], contact: 'web-platform@hc-sc.gc.ca' },
    { org: 'HC', name: 'Email and DNS', desc: 'Email, DNS records and domain registrations', members: ['A. Singh', 'R. Okafor'], contact: 'email-dns@hc-sc.gc.ca' },
    { org: 'HC', name: 'Network', desc: 'Firewalls, remote access and internal hosts', members: ['L. Bouchard', 'P. Gagnon'], contact: '' },
  ];
  // Org users: [name, email, role, risk authority, last sign-in].
  const PEOPLE = {
    HC: [['A. Singh', 'a.singh@hc-sc.gc.ca', 'admin', true, 'Today'], ['K. Nguyen', 'k.nguyen@hc-sc.gc.ca', 'owner', true, '26 Nov'], ['M. Tremblay', 'm.tremblay@hc-sc.gc.ca', 'user', false, 'Today'],
      ['J. Roy', 'j.roy@hc-sc.gc.ca', 'user', false, 'Yesterday'], ['R. Okafor', 'r.okafor@hc-sc.gc.ca', 'user', false, 'Today'], ['L. Chen', 'l.chen@hc-sc.gc.ca', 'user', false, '28 Nov'],
      ['L. Bouchard', 'l.bouchard@hc-sc.gc.ca', 'user', false, '29 Nov'], ['P. Gagnon', 'p.gagnon@hc-sc.gc.ca', 'user', false, '24 Nov']],
    PMPRB: [['D. Martin', 'd.martin@pmprb-cepmb.gc.ca', 'owner', true, 'Today'], ['A. Singh', 'a.singh@hc-sc.gc.ca', 'admin', false, 'Today'], ['J. Roy', 'j.roy@hc-sc.gc.ca', 'user', false, 'Yesterday'], ['M. Tremblay', 'm.tremblay@hc-sc.gc.ca', 'user', false, '3 Dec']],
  };
  // Who is signed in for each preview role. Their affiliations cover both orgs; team membership comes from TEAMS.
  const PERSONAS = {
    orgadmin: { name: 'A. Singh', initials: 'AS', chip: 'ORG ADMIN', label: 'Org admin' },
    orguser: { name: 'J. Roy', initials: 'JR', chip: 'ORG USER', label: 'Org user' },
    team: { name: 'M. Tremblay', initials: 'MT', chip: 'TEAM MEMBER', label: 'Team member' },
    gc: { name: 'P. Leblanc', initials: 'PL', chip: 'GC VIEWER', label: 'gc_viewer' },
    super: { name: 'J. Lavoie', initials: 'JL', chip: 'SUPER ADMIN', label: 'Super admin' },
  };
  const W = { team: 'Web platform' }, E = { team: 'Email and DNS' }, N = { team: 'Network' };

  // ───────── Domains ─────────
  // owner {team, user}: the owning team or person (1.2, 1.11). Derived assets inherit it; new findings take it as their default assignee.
  // web / mail roadmap steps are computed from the domain's open gc-compliance findings (1.8); null web means no website answers.
  const t = (cat, label, sys = false) => ({ cat, label, sys });
  const dom = (name, o = {}) => ({ name, org: 'HC', reach: 'public', crit: 3, owner: null, state: ['confirmed', 'in-scope', 'self'], scan: '30 Nov 20:04', watched: false, tags: [], ctl: {}, ...o });
  const domains = [
    dom('www.hc-sc.gc.ca', { edge: 'Akamai', crit: 1, owner: W, watched: true, tags: [t('environment', 'production'), t('service', 'public website'), t('hosting', 'Akamai', true), t('technology', 'Drupal', true)], ctl: { dnssec: 'pass' } }),
    dom('booking.hc-sc.gc.ca', { crit: 1, owner: W, watched: true, scan: '30 Nov 20:06', tags: [t('environment', 'production'), t('service', 'web application'), t('hosting', 'Azure', true), t('program', 'CVD enrolled', true), t('technology', '.NET', true), t('technology', 'IIS', true)] }),
    dom('forms.hc-sc.gc.ca', { crit: 1, owner: { team: 'Web platform', user: 'M. Tremblay' }, watched: true, scan: '30 Nov 20:05', tags: [t('environment', 'production'), t('service', 'web application'), t('technology', 'PHP', true), t('technology', 'Apache httpd', true), t('hosting', 'on-premises')] }),
    dom('api.hc-sc.gc.ca', { crit: 1, owner: { team: 'Web platform', user: 'M. Tremblay' }, watched: true, scan: '30 Nov 20:07', tags: [t('environment', 'production'), t('service', 'API'), t('technology', 'nginx', true)] }),
    dom('grants.hc-sc.gc.ca', { owner: { user: 'J. Roy' }, scan: '30 Nov 20:03', tags: [t('environment', 'production'), t('service', 'public website')] }),
    dom('library.hc-sc.gc.ca', { owner: { user: 'J. Roy' }, scan: '30 Nov 20:02', tags: [t('environment', 'production'), t('lifecycle', 'legacy'), t('technology', 'Java', true)] }),
    dom('legacy-cms.hc-sc.gc.ca', { deprecated: 'WET 3 (sample)', crit: 4, owner: { user: 'K. Nguyen' }, state: ['confirmed', 'in-scope', 'vendor'], scan: '30 Nov 20:08', tags: [t('lifecycle', 'decommissioning'), t('technology', 'nginx', true)] }),
    dom('intranet.hc-sc.gc.ca', { reach: 'internal', crit: 2, owner: N, scan: '30 Nov 20:01', tags: [t('environment', 'production'), t('hosting', 'SSC data centre')], reachNote: 'Every address it resolves to is private', ctl: { dnssec: 'pass' } }),
    dom('jira.hc-sc.gc.ca', { reach: 'internal', owner: N, state: ['confirmed', 'monitor-only', 'third-party'], scan: '30 Nov 20:02', tags: [t('service', 'web application')], reachNote: 'Set by an operator: blocked to GC networks, although the name resolves publicly' }),
    dom('dev-portal.hc-sc.gc.ca', { tags: [t('environment', 'development'), t('technology', 'PHP', true)] }),
    dom('old-clinics.hc-sc.gc.ca', { crit: 2, state: ['requires-investigation', 'in-scope', 'self'], tags: [t('status', 'nxdomain', true), t('hosting', 'Azure', true)], web: null }),
    dom('news.hc-sc.gc.ca', { owner: W, scan: '30 Nov 20:03', tags: [t('environment', 'production'), t('technology', 'PHP', true)] }),
    dom('jump01.hc-sc.gc.ca', { crit: 2, owner: N, web: null, tags: [t('service', 'remote access')] }),
    dom('files.hc-sc.gc.ca', { web: null, tags: [t('hosting', 'AWS', true)] }),
    dom('static.hc-sc.gc.ca', { owner: W, web: null, tags: [t('hosting', 'Azure', true)] }),
    dom('hc-sc.gc.ca', { crit: 1, owner: E, watched: true, web: null, tags: [t('service', 'mail')], ctl: { dnssec: 'pass' } }),
    dom('covid-archive.hc-sc.gc.ca', { crit: 4, owner: W, tags: [t('lifecycle', 'legacy')] }),
    dom('careers.hc-sc.gc.ca', { owner: W, tags: [t('service', 'public website')] }),
    ...['recalls', 'nutrition', 'pesticides', 'cannabis', 'travelhealth', 'events', 'consult', 'opendata', 'kids', 'wellness', 'drugproducts', 'medeffect', 'radon', 'labels', 'beta-search']
      .map((h, i) => dom(`${h}.hc-sc.gc.ca`, { owner: W, scan: `30 Nov 20:${String(10 + i).padStart(2, '0')}`, tags: [t('service', 'public website')] })),
    ...['surveys', 'webinars', 'newsletters', 'alerts', 'subscribe'].map((h) => dom(`${h}.hc-sc.gc.ca`, { owner: E, tags: [t('service', 'mail')] })),
    dom('promo2019.hc-sc.gc.ca', { web: null, tags: [t('lifecycle', 'decommissioning')] }),
    dom('maps.hc-sc.gc.ca', { owner: W, tags: [t('service', 'public website')] }),
    // PMPRB: a small org. Every domain is listed, so its numbers are computed from this list.
    dom('pmprb-cepmb.gc.ca', { org: 'PMPRB', crit: 2, owner: { user: 'D. Martin' }, watched: true, tags: [t('service', 'public website')] }),
    dom('www.pmprb-cepmb.gc.ca', { org: 'PMPRB', crit: 2, owner: { user: 'D. Martin' }, watched: true, tags: [t('service', 'public website'), t('technology', 'WordPress', true)] }),
    dom('reports.pmprb-cepmb.gc.ca', { org: 'PMPRB', tags: [t('service', 'web application'), t('technology', '.NET', true), t('technology', 'IIS', true)] }),
    dom('secure.pmprb-cepmb.gc.ca', { org: 'PMPRB', crit: 2, owner: { user: 'J. Roy' }, tags: [t('service', 'web application'), t('technology', '.NET', true), t('technology', 'IIS', true)] }),
    dom('data.pmprb-cepmb.gc.ca', { org: 'PMPRB', tags: [t('service', 'public website'), t('technology', 'nginx', true)] }),
  ];
  const domainByName = Object.fromEntries(domains.map((d) => [d.name, d]));
  const ownerOf = (name) => { const d = domainByName[name]; return d && d.owner ? { ...d.owner } : null; };

  // ───────── Untrusted CAs (2.25) ─────────
  const UNTRUSTED_LIST_VERSION = 7;
  const untrustedCas = [
    { caId: 'UCA-0001', name: 'Example Untrusted Authority Ltd (sample)', nameFr: 'Example Untrusted Authority Ltd (exemple)', rules: [{ field: 'issuer', attribute: 'O', value: 'Example Untrusted Authority Ltd' }],
      reason: 'Sample entry: removed from the GC-recommended set of certificate authorities. Certificates it issues don\'t meet the TLS server certificate recommendations.', referenceUrl: 'https://example.org/guidance/uca-0001', status: 'active', version: 3, addedBy: 'J. Lavoie', addedAt: '12 Nov 2026', retiredAt: '',
      history: [[3, '24 Nov 2026', 'J. Lavoie', 'Reason text updated'], [2, '17 Nov 2026', 'J. Lavoie', 'Rule field changed from either to issuer'], [1, '12 Nov 2026', 'J. Lavoie', 'Created']] },
    { caId: 'UCA-0002', name: 'Sample Registry Trust Co (sample)', nameFr: 'Sample Registry Trust Co (exemple)', rules: [{ field: 'either', attribute: 'O', value: 'Sample Registry Trust Co' }],
      reason: 'Sample entry: checked in both issuer and subject, to catch intermediate authorities.', referenceUrl: 'https://example.org/guidance/uca-0002', status: 'active', version: 1, addedBy: 'J. Lavoie', addedAt: '1 Dec 2026', retiredAt: '',
      history: [[1, '1 Dec 2026', 'J. Lavoie', 'Created']] },
    { caId: 'UCA-0003', name: 'Demo Legacy Roots Inc (sample)', nameFr: 'Demo Legacy Roots Inc (exemple)', rules: [{ field: 'subject', attribute: 'O', value: 'Demo Legacy Roots Inc' }],
      reason: 'Sample entry: retired after the authority was added back to the recommended set.', referenceUrl: 'https://example.org/guidance/uca-0003', status: 'retired', version: 2, addedBy: 'J. Lavoie', addedAt: '3 Sep 2026', retiredAt: '2 Nov 2026',
      history: [[2, '2 Nov 2026', 'J. Lavoie', 'Retired'], [1, '3 Sep 2026', 'J. Lavoie', 'Created']] },
  ];
  const caById = Object.fromEntries(untrustedCas.map((c) => [c.caId, c]));
  // Distinguished-name O= values of each stored certificate: [fingerprint, domains, leafIssuerO, leafSubjectO].
  const certDn = [
    ['5E:2A:…:91', ['api.hc-sc.gc.ca'], 'Entrust, Inc.', 'Health Canada'],
    ['A1:07:…:3C', ['www.hc-sc.gc.ca', 'news.hc-sc.gc.ca'], 'DigiCert Inc', 'Health Canada'],
    ['77:B0:…:E4', ['intranet.hc-sc.gc.ca'], 'Government of Canada', 'Health Canada'],
    ['3C:9D:…:A2', ['booking.hc-sc.gc.ca'], 'Example Untrusted Authority Ltd', 'Health Canada'],
  ];
  const normalizeDn = (v) => String(v).trim().replace(/\s+/g, ' ').toLowerCase();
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
  const untrustedByDept = { 'Health Canada': 1, 'Public Health Agency of Canada': 2, 'Transport Canada': 4, 'Fisheries and Oceans Canada': 5, 'Global Affairs Canada': 3, 'Agriculture and Agri-Food Canada': 3, 'Natural Resources Canada': 2, 'Veterans Affairs Canada': 1 };
  const untrustedGcTotal = Object.values(untrustedByDept).reduce((a, b) => a + b, 0);

  // ───────── Derived assets (domainAssets, linked by domainsToAssets edges) ─────────
  // rows: [asset, plain description, status, [[domain, relation]], detector, first seen, last seen]
  const derived = {
    ip: { label: 'IP addresses', wi: '2.3', plainCol: 'Network', rows: [
      ['198.51.100.24', 'Shared Services Canada (AS 7279)', 'public', [['jump01.hc-sc.gc.ca', 'resolves_to'], ['forms.hc-sc.gc.ca', 'resolves_to']], 'dns-processor', '2 Mar', '30 Nov'],
      ['203.0.113.17', 'Akamai (AS 20940)', 'public', [['www.hc-sc.gc.ca', 'resolves_to'], ['news.hc-sc.gc.ca', 'resolves_to']], 'dns-processor', '11 Jan', '30 Nov'],
      ['10.40.12.8', 'Private address', 'internal', [['intranet.hc-sc.gc.ca', 'resolves_to']], 'dns-processor', '4 Feb', '30 Nov'],
    ] },
    certificate: { label: 'Certificates', wi: '2.4 · 2.25', plainCol: 'Issued by', rows: [
      ['5E:2A:…:91', 'Entrust, expires 10 Dec 2026', 'expiring', [['api.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '12 Dec 2025', '30 Nov'],
      ['A1:07:…:3C', 'DigiCert, expires 18 Aug 2027', 'valid', [['www.hc-sc.gc.ca', 'presents_certificate'], ['news.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '30 Nov', '30 Nov'],
      ['77:B0:…:E4', 'GC internal authority, expires 2 Jun 2027', 'valid', [['intranet.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '2 Jun', '30 Nov'],
      ['3C:9D:…:A2', 'Example Untrusted Authority Ltd (sample), expires 14 Mar 2027', 'untrusted', [['booking.hc-sc.gc.ca', 'presents_certificate']], 'web-processor', '21 Nov', '30 Nov'],
    ] },
    service: { label: 'Services', wi: '2.8', plainCol: 'What it is', rows: [
      ['198.51.100.24:3389', 'Remote desktop (RDP)', 'open', [['jump01.hc-sc.gc.ca', 'resolves_to → assetLinks']], 'passive dataset', '24 Nov', '30 Nov'],
      ['198.51.100.24:443', 'Web server (Apache httpd)', 'open', [['forms.hc-sc.gc.ca', 'resolves_to → assetLinks']], 'passive dataset', '2 Mar', '30 Nov'],
    ] },
    component: { label: 'Components', wi: '1.9', plainCol: 'Version', rows: [
      ['PHP', '8.1.12', 'cpe:2.3:a:php:php:8.1.12', [['forms.hc-sc.gc.ca', 'runs_component']], 'web-processor', '27 Nov', '30 Nov'],
      ['PHP', '8.2.7', 'cpe:2.3:a:php:php:8.2.7', [['news.hc-sc.gc.ca', 'runs_component'], ['dev-portal.hc-sc.gc.ca', 'runs_component']], 'web-processor', '14 Nov', '30 Nov'],
      ['nginx', '1.18.0', 'cpe:2.3:a:f5:nginx:1.18.0', [['legacy-cms.hc-sc.gc.ca', 'runs_component']], 'web-processor', '3 Sep', '30 Nov'],
      ['nginx', 'version unknown', 'cpe:2.3:a:f5:nginx:*', [['api.hc-sc.gc.ca', 'runs_component']], 'web-processor', '9 Oct', '30 Nov'],
      ['Drupal', '10.2', 'cpe:2.3:a:drupal:drupal:10.2', [['www.hc-sc.gc.ca', 'runs_component']], 'web-processor', '11 Jan', '30 Nov'],
      ['WordPress', '6.6', 'cpe:2.3:a:wordpress:wordpress:6.6', [['www.pmprb-cepmb.gc.ca', 'runs_component']], 'web-processor', '2 Feb', '30 Nov'],
      ['Apache httpd', '2.4.62', 'cpe:2.3:a:apache:http_server:2.4.62', [['forms.hc-sc.gc.ca', 'runs_component']], 'web-processor', '2 Mar', '30 Nov'],
      ['.NET', '4.8', 'cpe:2.3:a:microsoft:.net_framework:4.8', [['booking.hc-sc.gc.ca', 'runs_component']], 'web-processor', '21 Nov', '30 Nov'],
      ['IIS', '10.0', 'cpe:2.3:a:microsoft:internet_information_services:10.0', [['booking.hc-sc.gc.ca', 'runs_component']], 'web-processor', '21 Nov', '30 Nov'],
      ['Java', '11', 'cpe:2.3:a:oracle:jdk:11', [['library.hc-sc.gc.ca', 'runs_component']], 'web-processor', '6 Aug', '30 Nov'],
      ['IIS', '10.0', 'cpe:2.3:a:microsoft:internet_information_services:10.0', [['reports.pmprb-cepmb.gc.ca', 'runs_component'], ['secure.pmprb-cepmb.gc.ca', 'runs_component']], 'web-processor', '4 Apr', '30 Nov'],
      ['.NET', '4.8', 'cpe:2.3:a:microsoft:.net_framework:4.8', [['reports.pmprb-cepmb.gc.ca', 'runs_component']], 'web-processor', '4 Apr', '30 Nov'],
      ['.NET', '8.0', 'cpe:2.3:a:microsoft:.net:8.0', [['secure.pmprb-cepmb.gc.ca', 'runs_component']], 'web-processor', '9 Sep', '30 Nov'],
      ['nginx', '1.26.2', 'cpe:2.3:a:f5:nginx:1.26.2', [['data.pmprb-cepmb.gc.ca', 'runs_component']], 'web-processor', '17 Oct', '30 Nov'],
    ] },
    cloud_endpoint: { label: 'Cloud endpoints', wi: '2.10', plainCol: 'Provider', rows: [
      ['hcassets.blob.core.windows.net', 'Azure storage, anyone can read', 'public container', [['static.hc-sc.gc.ca', 'cname_to']], 'cloud-detector', '30 Oct', '30 Nov'],
      ['hc-clinics-legacy.azurewebsites.net', 'Azure web app, deleted', 'deprovisioned', [['old-clinics.hc-sc.gc.ca', 'cname_to']], 'subdomain-takeover', '28 Nov', '30 Nov'],
    ] },
    lookalike_domain: { label: 'Lookalike domains', wi: '2.7', plainCol: 'How it differs', rows: [
      ['hc-sc-gc.ca', 'Extra hyphen', 'receives email', [['hc-sc.gc.ca', 'impersonated_by']], 'lookalike-scanner', '18 Nov', '30 Nov'],
      ['hc-sc.gc.ca.co', 'Extra ending', 'parked', [['hc-sc.gc.ca', 'impersonated_by']], 'ct-monitor', '22 Nov', '29 Nov'],
    ] },
    repository: { label: 'Code repositories', wi: '2.12', plainCol: 'Where', rows: [
      ['hc-sc/booking-client', 'GitHub, public', 'official', [['booking.hc-sc.gc.ca', 'referenced_by']], 'repo-discovery', '6 Oct', '28 Nov'],
    ] },
  };
  // Candidates (2.1, 2.2): [name, org, how found (plain), technical evidence, found, is it live (plain), technical liveness].
  const candidates = [
    ['stats-beta.hc-sc.gc.ca', 'HC', 'Certificate log', 'CT log · Let\'s Encrypt · ct-monitor', '2 hours ago', 'Yes, a website answers', 'live · 200'],
    ['vaccine-api.hc-sc.gc.ca', 'HC', 'Weekly discovery', 'Findomain · run R-0412', '2 days ago', 'Yes, asks for a sign-in', 'live · 401'],
    ['test-forms.hc-sc.gc.ca', 'HC', 'Weekly discovery', 'Findomain · run R-0412', '2 days ago', 'No answer', 'no answer'],
    ['mail2.canada-health.gc.ca', 'HC', 'Weekly discovery', 'Findomain · run R-0412 · apex canada-health.gc.ca', '2 days ago', 'Yes, receives email', 'live · MX'],
    ['old-recalls.hc-sc.gc.ca', 'HC', 'Certificate log', 'CT log · Entrust · ct-monitor', '4 days ago', 'No, the name doesn\'t exist', 'NXDOMAIN'],
    ['198.51.100.90', 'HC', 'GC address range', 'AS 7279 · IP in a GC range that no claimed domain resolves to (2.3)', '3 days ago', 'Yes, a website answers', 'live · 443'],
    ['old.pmprb-cepmb.gc.ca', 'PMPRB', 'Certificate log', 'CT log · Let\'s Encrypt · ct-monitor', '5 days ago', 'Yes, a website answers', 'live · 200'],
  ];
  const ipInfo = {
    '198.51.100.24': { asn: 'AS 7279', provider: 'Shared Services Canada', country: 'Canada', reach: 'public' },
    '203.0.113.17': { asn: 'AS 20940', provider: 'Akamai', country: 'Canada (anycast)', reach: 'public' },
    '10.40.12.8': { asn: 'None', provider: 'Private address (RFC 1918)', country: 'Not applicable', reach: 'internal' },
  };

  // ───────── Findings ─────────
  // cat gc = gc-compliance (references a requirement tag), threat = threat-exposure (references a threat entry).
  // title is the plain-language title (layer 1); tech is the technical title (layer 3, or inline with technical labels on).
  // as {team, user}: the assignee (1.11). A new finding takes its domain's owning team; it can move to another team, a person, or a person in a team.
  // dueDays: days until due (negative is overdue), set by the system from the SLA policy (dueSrc). Status: Open | In progress | Resolved | Accepted | False positive.
  const exposures = [
    { id: 'F-10482', org: 'HC', cat: 'gc', gtag: 'dns5', risk: 94, sev: 'critical', title: 'A DNS record points to a cloud service that no longer exists', tech: 'Subdomain takeover: dangling CNAME to deprovisioned Azure App Service', asset: 'old-clinics.hc-sc.gc.ca', sub: 'hc-clinics-legacy.azurewebsites.net', type: 'subdomain-takeover', src: 'Tracker', det: 'subdomain-takeover', status: 'Open', as: null, dueDays: -1, dueSrc: 'SLA policy · Critical 48 h', first: '28 Nov', isNew: true, wi: '1.1', purgeOverdue: '29 Nov 06:12',
      saw: 'old-clinics.hc-sc.gc.ca points to hc-clinics-legacy.azurewebsites.net. That Azure web app was deleted, and Azure answers "Web site not found".',
      evidence: { host: 'old-clinics.hc-sc.gc.ca', record: 'CNAME → hc-clinics-legacy.azurewebsites.net', proof: 'NXDOMAIN on CNAME target\nAzure fingerprint: "404 Web Site not found"\nconfidence: confirmed' },
      factors: [['Severity', 0.95, '9.5'], ['Exploitability', 0.9, 'Trivial'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']] },
    { id: 'F-10477', org: 'HC', cat: 'threat', gtag: 'threat-cve', cve: 'CVE-2024-4577', product: 'PHP', cvss: 9.8, risk: 91, sev: 'critical', title: 'Known exploited flaw in PHP 8.1.12', tech: 'CVE-2024-4577: PHP-CGI argument injection', asset: 'forms.hc-sc.gc.ca', sub: 'PHP 8.1.12', type: 'cve', src: 'Tracker', det: 'cve-matcher', kev: true, epss: 0.94, status: 'In progress', as: { team: 'Web platform', user: 'M. Tremblay' }, dueDays: 1, dueSrc: 'KEV due date (earlier than the SLA)', first: '27 Nov', wi: '2.8',
      evidence: { host: 'forms.hc-sc.gc.ca', record: 'X-Powered-By: PHP/8.1.12 · port 443', proof: 'component cpe:2.3:a:php:php:8.1.12 (runs_component)\nmatch confidence: high (version banner)\nexploit detail: not stored (restricted type)' },
      factors: [['Severity', 0.98, '9.8'], ['Exploitability', 1, 'KEV · EPSS 0.94'], ['Criticality', 1, 'Tier 1'], ['Reachability', 0.8, 'Public · CDN detected']] },
    { id: 'F-10463', org: 'HC', cat: 'gc', gtag: 'sys1', risk: 86, sev: 'high', title: 'Remote desktop (RDP) is open to the Internet', tech: 'Exposed management interface: RDP (3389/tcp)', asset: 'jump01.hc-sc.gc.ca', sub: '198.51.100.24:3389', type: 'exposed-management-interface', src: 'Tracker', det: 'mgmt-interface-detector', status: 'Open', as: { team: 'Network' }, dueDays: 9, dueSrc: 'SLA policy · High 14 d', first: '24 Nov', wi: '2.10',
      evidence: { host: '198.51.100.24:3389', record: 'service 198.51.100.24:3389 · banner "Microsoft Terminal Services"', proof: 'jump01.hc-sc.gc.ca resolves_to 198.51.100.24\nopen-port record from the passive service dataset (2.8), 2026-11-24\nTracker does not scan ports' },
      factors: [['Severity', 0.8, '8.0'], ['Exploitability', 0.7, 'Brute-force'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']] },
    { id: 'F-10455', org: 'HC', cat: 'threat', gtag: 'threat-hackerone', risk: 82, sev: 'high', title: 'A researcher reported that one person can see another person\'s appointments', tech: 'HackerOne #2451903: IDOR in appointment booking API', asset: 'booking.hc-sc.gc.ca', type: 'hackerone-report', src: 'HackerOne', det: 'hackerone', status: 'Open', as: { user: 'A. Singh' }, dueDays: 12, dueSrc: 'SLA policy · High 14 d', first: '22 Nov', wi: '4.5', h1: '#2451903',
      evidence: { host: 'booking.hc-sc.gc.ca', record: 'GET /api/v2/appointments/{id}', proof: 'H1 state: triaged\nvalidated by researcher; awaiting department review (day 3 of 5)\nreproduction steps: [redacted]' },
      factors: [['Severity', 0.75, '7.5'], ['Exploitability', 0.8, 'Validated'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10501', org: 'HC', cat: 'threat', gtag: 'threat-untrusted-certificate', risk: 80, sev: 'high', title: 'The website uses a certificate from an untrusted authority', tech: 'Active certificate from an untrusted CA', asset: 'booking.hc-sc.gc.ca', sub: 'cert 3C:9D:…:A2', type: 'untrusted-certificate', src: 'Tracker', det: 'web-processor', status: 'Open', as: { team: 'Web platform' }, dueDays: 5, dueSrc: 'SLA policy · High 14 d', first: '21 Nov', wi: '2.25', caId: 'UCA-0001',
      evidence: { host: 'booking.hc-sc.gc.ca:443', record: 'Issuer O=Example Untrusted Authority Ltd (sample) on the served leaf certificate', proof: 'matched list entry UCA-0001 (list version 7)\nonly the fingerprint and the matched DN value are stored, never the full certificate\nconfidence: confirmed (issuer match)',
        fields: [['Certificate chain', '1 leaf CN=booking.hc-sc.gc.ca, issuer O=Example Untrusted Authority Ltd · 2 Example Untrusted Authority Root (sample)'], ['Fingerprint', '3C:9D:…:A2'], ['Chain position', 'leaf'], ['Matched field', 'issuer'], ['Matched value', 'O=Example Untrusted Authority Ltd'], ['CA ID', 'UCA-0001'], ['List version', '7'], ['Confidence', 'confirmed (proposed rule, to confirm)']] },
      factors: [['Severity', 0.75, '7.5 (proposed)'], ['Exploitability', 0.5, 'Trust'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10448', org: 'HC', cat: 'gc', gtag: 'dns7', risk: 76, sev: 'high', title: 'A DNS record points to a cloud address you may no longer own', tech: 'A record points to a released cloud IP', asset: 'files.hc-sc.gc.ca', sub: '203.0.113.88 (AWS range)', type: 'dangling-a-record', src: 'Tracker', det: 'dns-processor', status: 'Open', as: null, dueDays: 13, dueSrc: 'SLA policy · High 14 d', first: '29 Nov', isNew: true, wi: '2.15', purgeOverdue: '30 Nov 07:40',
      evidence: { host: 'files.hc-sc.gc.ca', record: 'A 203.0.113.88 · in the AWS published range · no web answer', proof: 'cloud ranges refreshed 30 Nov 04:00\nweb scan: connection refused on 443 and 80\nconfidence: suspected' },
      factors: [['Severity', 0.75, '7.5'], ['Exploitability', 0.8, 'IP re-allocation'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10431', org: 'HC', cat: 'gc', gtag: 'dns3', risk: 71, sev: 'high', title: 'Someone registered a lookalike domain that can receive email (hc-sc-gc.ca)', tech: 'Lookalike domain with live MX: hc-sc-gc.ca', asset: 'hc-sc.gc.ca', sub: 'hc-sc-gc.ca', type: 'lookalike', src: 'Tracker', det: 'lookalike-scanner', status: 'In progress', as: { team: 'Email and DNS', user: 'A. Singh' }, dueDays: 21, dueSrc: 'SLA policy · High 14 d', dueOverride: { reason: 'Waiting for the CCCS takedown', by: 'A. Singh' }, referral: 'Referred to CCCS on 19 Nov', first: '18 Nov', wi: '2.7',
      evidence: { host: 'hc-sc-gc.ca', record: 'MX mail.hc-sc-gc.ca · registered 2026-11-12', proof: 'impersonated_by edge from hc-sc.gc.ca\npermutation: hyphen insertion\nCCCS referral ref CCCS-REF-1142 (sample)' },
      factors: [['Severity', 0.7, '7.0'], ['Exploitability', 0.8, 'Phishing'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']] },
    { id: 'F-10420', org: 'HC', cat: 'threat', gtag: 'threat-certificate-expiring', risk: 64, sev: 'medium', title: 'The certificate expires in 9 days', tech: 'TLS certificate expires in 9 days', asset: 'api.hc-sc.gc.ca', sub: 'cert 5E:2A:…:91', expires: '10 Dec 2026', type: 'certificate-expiring', src: 'Tracker', det: 'web-processor', status: 'Open', as: { team: 'Web platform', user: 'M. Tremblay' }, dueDays: 9, dueSrc: 'SLA policy · Medium 45 d (capped at expiry)', first: '1 Dec', isNew: true, wi: '2.4',
      evidence: { host: 'api.hc-sc.gc.ca:443', record: 'notAfter 2026-12-10T23:59:59Z · Issuer: Entrust OV TLS ISSUING RSA CA 1', proof: 'SHA-256 5E:2A:…:91', fields: [['Certificate chain', '1 leaf CN=api.hc-sc.gc.ca · 2 Entrust OV TLS ISSUING RSA CA 1 · 3 Entrust Root Certification Authority G2']] },
      factors: [['Severity', 0.55, '5.5'], ['Exploitability', 0.4, 'Outage'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] },
    { id: 'F-10409', org: 'HC', cat: 'gc', gtag: 'atr1', risk: 55, sev: 'medium', title: 'Uses GC technology that is being retired (WET 3)', tech: 'Deprecated GC technology in use: WET 3 (sample)', asset: 'legacy-cms.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', status: 'Accepted', tbs: 'pending', as: { user: 'K. Nguyen' }, dueDays: null, first: '6 Oct', wi: '0.15',
      acceptance: { by: 'K. Nguyen (risk authority)', reason: 'The site is shut down in early 2027', expires: '30 Jun 2027', reviewAt: '30 Mar 2027' },
      evidence: { host: 'legacy-cms.hc-sc.gc.ca', record: 'page asset /wet-boew/js/wet-boew.min.js · version 3.1.12', proof: 'negative guidance tag atr1\nTBS deprecated-technology list dated 2026-09-01' },
      factors: [['Severity', 0.5, '5.0'], ['Exploitability', 0.4, 'Unsupported'], ['Criticality', 0.25, 'Tier 4'], ['Reachability', 1, 'Public']] },
    { id: 'F-10402', org: 'HC', cat: 'threat', gtag: 'threat-advisory', risk: 58, sev: 'medium', title: 'PHP version named in a CCCS alert (AL26-026)', tech: 'CCCS AL26-026: PHP version affected', asset: 'news.hc-sc.gc.ca', sub: 'PHP 8.2.7', type: 'advisory', src: 'Tracker', det: 'advisory-match', epss: 0.31, status: 'Open', as: { team: 'Web platform' }, dueDays: 24, dueSrc: 'SLA policy · Medium 45 d', first: '14 Nov', wi: '3.3',
      evidence: { host: 'news.hc-sc.gc.ca', record: 'PHP/8.2.7 (component inventory)', proof: 'public advisory AL26-026 affected: PHP < 8.2.20' },
      factors: [['Severity', 0.6, '6.0'], ['Exploitability', 0.5, 'EPSS 0.31'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10393', org: 'HC', cat: 'threat', gtag: 'threat-leaked-credential', risk: 54, sev: 'medium', title: 'A GC account appeared in breach data', tech: 'GC account found in breach data', asset: 'hc-sc.gc.ca', sub: 'account r•••••@hc-sc.gc.ca', type: 'leaked-credential', src: 'CCCS credential feed', det: 'credential-feed', status: 'Open', as: { team: 'Email and DNS' }, dueDays: 27, dueSrc: 'SLA policy · Medium 45 d', first: '18 Nov', wi: '2.9',
      evidence: { host: 'hc-sc.gc.ca', record: 'account identifier (masked) · breach source "sample-dump-2026" · 2026-11-02', proof: 'credential hash sha256:9f1c…[redacted]\nno plaintext stored' },
      factors: [['Severity', 0.55, '5.5'], ['Exploitability', 0.6, 'Reuse'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10388', org: 'HC', cat: 'gc', gtag: 'dmarc2', risk: 52, sev: 'medium', title: 'No email spoofing protection (DMARC)', tech: 'DMARC record missing', asset: 'grants.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'dns-processor', status: 'Open', as: { team: 'Email and DNS' }, dueDays: 27, dueSrc: 'SLA policy · Medium 45 d', first: '9 Nov', wi: '1.1',
      evidence: GUIDANCE.dmarc2.ev('grants.hc-sc.gc.ca'), factors: [['Severity', 0.5, '5.0'], ['Exploitability', 0.6, 'Spoofing'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10371', org: 'HC', cat: 'gc', gtag: 'ssl24', risk: 47, sev: 'medium', title: 'Old, weak encryption versions are still on (TLS 1.0 and 1.1)', tech: 'TLS 1.0 and 1.1 enabled', asset: 'library.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', status: 'In progress', as: { user: 'J. Roy' }, dueDays: 19, dueSrc: 'SLA policy · Medium 45 d', first: '2 Nov', wi: '1.1',
      validation: 'Marked fixed on 27 Nov. The first of two checks no longer sees it.',
      evidence: { host: 'library.hc-sc.gc.ca:443', record: 'protocols offered: TLSv1.0, TLSv1.1, TLSv1.2', fields: [['Cipher list (TLS 1.2)', 'ECDHE-RSA-AES256-GCM-SHA384, ECDHE-RSA-AES128-GCM-SHA256, ECDHE-RSA-AES128-SHA, AES128-SHA'], ['Cipher list (TLS 1.0 and 1.1)', 'ECDHE-RSA-AES128-SHA, AES128-SHA, DES-CBC3-SHA'], ['Curves', 'X25519, secp256r1']], proof: 'negative guidance tag ssl24 · ITSP.40.062\nrequirementLevel: required\nvalidation result "fixed" 27 Nov: rescan 1 of 2 no longer sees it' },
      factors: [['Severity', 0.5, '5.0'], ['Exploitability', 0.3, 'Downgrade'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10366', org: 'HC', cat: 'gc', gtag: 'https9', risk: 44, sev: 'medium', title: 'Secure connections aren\'t enforced (HSTS)', tech: 'HSTS missing', asset: 'grants.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', status: 'Open', as: { user: 'J. Roy' }, dueDays: 30, dueSrc: 'SLA policy · Medium 45 d', first: '9 Nov', wi: '1.1', regression: true,
      evidence: GUIDANCE.https9.ev('grants.hc-sc.gc.ca'), factors: [['Severity', 0.45, '4.5'], ['Exploitability', 0.4, 'Downgrade'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10350', org: 'HC', cat: 'threat', gtag: 'threat-cloud-storage-endpoint', risk: 33, sev: 'low', title: 'A cloud storage container under a GC name can be read by anyone', tech: 'Public cloud storage endpoint under GC name', asset: 'static.hc-sc.gc.ca', sub: 'hcassets.blob.core.windows.net', type: 'cloud-storage-endpoint', src: 'Tracker', det: 'cloud-detector', status: 'Open', as: { team: 'Web platform' }, dueDays: 60, dueSrc: 'SLA policy · Low 90 d', first: '30 Oct', wi: '2.10',
      evidence: { host: 'static.hc-sc.gc.ca', record: 'CNAME → hcassets.blob.core.windows.net · anonymous access: container', proof: 'endpoint recorded only; contents never listed or read' },
      factors: [['Severity', 0.3, '3.0'], ['Exploitability', 0.3, 'Unknown'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] },
    { id: 'F-10339', org: 'HC', cat: 'gc', gtag: 'spf2', risk: 30, sev: 'low', title: 'No list of approved email senders (SPF)', tech: 'SPF missing', asset: 'covid-archive.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'dns-processor', status: 'False positive', tbs: 'pending', as: { user: 'A. Singh' }, dueDays: null, first: '4 Oct', wi: '1.1',
      fp: { by: 'A. Singh (org admin)', reason: 'The parked domain publishes "v=spf1 -all" on the apex. The check read an old record.' },
      evidence: { host: 'covid-archive.hc-sc.gc.ca', record: 'TXT covid-archive.hc-sc.gc.ca: no v=spf1 record (scan 3 Oct)', proof: 'negative guidance tag spf2\nrequirementLevel: required' },
      factors: [['Severity', 0.3, '3.0'], ['Exploitability', 0.3, 'Spoofing'], ['Criticality', 0.25, 'Tier 4'], ['Reachability', 1, 'Public']] },
    { id: 'F-10297', org: 'HC', cat: 'threat', gtag: 'threat-cve', cve: 'CVE-2023-44487', product: 'nginx', cvss: 7.5, risk: 61, sev: 'high', title: 'Known exploited flaw in nginx 1.18.0', tech: 'CVE-2023-44487: HTTP/2 rapid reset', asset: 'legacy-cms.hc-sc.gc.ca', sub: 'nginx 1.18.0', type: 'cve', src: 'Tracker', det: 'cve-matcher', kev: true, epss: 0.82, status: 'Accepted', as: { user: 'K. Nguyen' }, dueDays: null, first: '3 Sep', wi: '4.3',
      acceptance: { by: 'K. Nguyen (risk authority)', reason: 'An upstream firewall limits request rates until the site is shut down', expires: '14 May 2027', reviewAt: '14 Feb 2027' },
      evidence: { host: 'legacy-cms.hc-sc.gc.ca', record: 'Server: nginx/1.18.0 (component inventory)', proof: 'risk accepted by K. Nguyen (risk authority)\ncompensating control: upstream WAF rate limit\nexpires 2027-05-14' },
      factors: [['Severity', 0.75, '7.5'], ['Exploitability', 0.9, 'KEV · EPSS 0.82'], ['Criticality', 0.25, 'Tier 4'], ['Reachability', 0.6, 'WAF declared']] },
  ];
  // Generated sample findings: one per (tag, domain), so grouped next steps add up exactly (1.8).
  // [tag, severity, risk, days to due, [[host, assignee override, extra]]]. The assignee defaults to the domain's owner.
  let fid = 20100;
  const SLA_SRC = { critical: 'SLA policy · Critical 48 h', high: 'SLA policy · High 14 d', medium: 'SLA policy · Medium 45 d', low: 'SLA policy · Low 90 d' };
  const GEN = [
    ['https9', 'medium', 44, 30, [['legacy-cms'], ['recalls', { team: 'Web platform', user: 'M. Tremblay' }], ['nutrition'], ['pesticides', { team: 'Web platform', user: 'L. Chen' }], ['cannabis'], ['travelhealth'], ['events'], ['consult'], ['opendata'], ['kids'], ['wellness']]],
    ['ssl24', 'medium', 47, 34, [['booking'], ['api'], ['legacy-cms'], ['intranet'], ['drugproducts'], ['medeffect', { team: 'Web platform', user: 'M. Tremblay' }], ['radon'], ['labels']]],
    ['dmarc2', 'medium', 52, 27, [['jira', E], ['dev-portal', null], ['surveys'], ['webinars', { team: 'Email and DNS', user: 'R. Okafor' }]]],
    ['spf2', 'low', 30, 60, [['forms', E], ['newsletters'], ['alerts', { team: 'Email and DNS', user: 'R. Okafor' }], ['subscribe']]],
    ['dkim11', 'medium', 45, 40, [['booking', E], ['legacy-cms', E]]],
    ['web1', 'medium', 50, 38, [['grants'], ['legacy-cms'], ['news'], ['careers']]],
    ['web5', 'low', 22, 74, [['www'], ['forms'], ['api'], ['grants'], ['news'], ['recalls']]],
    ['ssl2', 'high', 70, 12, [['dev-portal', null], ['beta-search']]],
    ['dns5', 'critical', 92, 2, [['promo2019', null, { sub: 'hc-promo-2019.azurewebsites.net', isNew: true }]]],
  ];
  GEN.forEach(([gtag, sev, risk, due, hosts]) => hosts.forEach(([h, as, extra], i) => {
    const asset = `${h}.hc-sc.gc.ca`, gd = GUIDANCE[gtag];
    exposures.push({ id: 'F-' + (++fid), org: 'HC', cat: 'gc', gtag, risk: risk - (i % 4), sev, title: gd.title || `${gd.plain} missing (${gd.std})`, tech: `${gd.std} check failed`, asset, type: 'guidance-tag', src: 'Tracker',
      det: gd.road === 'mail' ? 'dns-processor' : 'web-processor', status: i % 5 === 2 ? 'In progress' : 'Open', as: as === undefined ? ownerOf(asset) : as, dueDays: due - (i % 3) * 2, dueSrc: SLA_SRC[sev], first: ['9 Nov', '12 Nov', '18 Nov', '24 Nov'][i % 4], wi: gd.wi || '1.1',
      evidence: gd.ev(asset), factors: [['Severity', risk / 100, (risk / 10).toFixed(1)], ['Exploitability', 0.4, 'Moderate'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']], ...(extra || {}) });
  }));
  // The CSP finding on booking is a hand-written sample; add it after the generated ones so the IDs stay readable.
  exposures.push({ id: 'F-10414', org: 'HC', cat: 'gc', gtag: 'web1', risk: 60, sev: 'medium', title: 'No protection against injected scripts (Content-Security-Policy)', tech: 'Content-Security-Policy header missing', asset: 'booking.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', status: 'Open', as: { team: 'Web platform' }, dueDays: 38, dueSrc: 'SLA policy · Medium 45 d', first: '2 Dec', isNew: true, wi: '0.12',
    evidence: { host: 'booking.hc-sc.gc.ca:443', record: 'response headers: no Content-Security-Policy · X-Frame-Options: SAMEORIGIN', proof: 'negative guidance tag web1\nrequirementLevel: required · countsFrom 2026-12-01' },
    factors: [['Severity', 0.55, '5.5'], ['Exploitability', 0.5, 'XSS impact'], ['Criticality', 1, 'Tier 1'], ['Reachability', 1, 'Public']] });
  exposures.push({ id: 'F-10322', org: 'HC', cat: 'gc', gtag: 'web5', risk: 22, sev: 'low', title: 'No security contact file (security.txt)', tech: 'security.txt missing', asset: 'careers.hc-sc.gc.ca', type: 'guidance-tag', src: 'Tracker', det: 'web-processor', status: 'Open', as: { team: 'Web platform' }, dueDays: 74, dueSrc: 'SLA policy · Low 90 d', first: '12 Oct', wi: '0.13',
    evidence: GUIDANCE.web5.ev('careers.hc-sc.gc.ca'), factors: [['Severity', 0.2, '2.0'], ['Exploitability', 0.1, 'n/a'], ['Criticality', 0.5, 'Tier 3'], ['Reachability', 1, 'Public']] });
  // PMPRB (small org, no teams): every assignee is a person or nobody.
  [['https9', 'www', { user: 'D. Martin' }, 'medium', 44, 21], ['https9', 'reports', null, 'medium', 42, 25], ['dmarc2', 'reports', { user: 'A. Singh' }, 'medium', 50, 18],
    ['web5', 'www', { user: 'D. Martin' }, 'low', 22, 70], ['web5', 'reports', null, 'low', 21, 70], ['web5', 'secure', { user: 'J. Roy' }, 'low', 20, 66], ['web5', 'data', { user: 'M. Tremblay' }, 'low', 20, 66],
    ['threat-certificate-expiring', 'secure', { user: 'J. Roy' }, 'medium', 62, 6]].forEach(([gtag, h, as, sev, risk, due], i) => {
    const asset = `${h}.pmprb-cepmb.gc.ca`, gd = GUIDANCE[gtag], threat = gtag.startsWith('threat-');
    exposures.push({ id: 'F-' + (30100 + i), org: 'PMPRB', cat: threat ? 'threat' : 'gc', gtag, risk, sev, title: threat ? 'The certificate expires in 6 days' : gd.title || `${gd.plain} missing (${gd.std})`, tech: threat ? 'TLS certificate expires in 6 days' : `${gd.std} check failed`,
      asset, type: threat ? 'certificate-expiring' : 'guidance-tag', src: 'Tracker', det: 'web-processor', status: 'Open', as, dueDays: due, dueSrc: SLA_SRC[sev], first: '26 Nov', expires: '7 Dec 2026', sub: threat ? 'cert 9A:41:…:0C' : undefined, wi: gd.wi || '1.1',
      evidence: gd.ev(asset), factors: [['Severity', risk / 100, (risk / 10).toFixed(1)], ['Exploitability', 0.4, 'Moderate'], ['Criticality', 0.75, 'Tier 2'], ['Reachability', 1, 'Public']], isNew: i === 2 });
  });
  // ───────── Mail transport encryption (2.26) ─────────
  // One TLS check a day per unique MX host (EHLO, STARTTLS, handshake, QUIT; never MAIL FROM), linked to every domain that uses it.
  // Microsoft 365 hosts (*.mail.protection.outlook.com) are one shared gateway: checked once, shared by many domains.
  const M365 = { who: 'Microsoft 365', shared: 'Shared gateway: Microsoft 365, used by many domains', starttls: true, tls: ['TLS 1.2', 'TLS 1.3'], ciphers: 'Approved (ITSP.40.062)', cert: ['valid', 'Valid · CN=mail.protection.outlook.com · DigiCert · expires 12 Jun 2027'] };
  const MX_HOSTS = {
    'mx.gc-mail.ssc-spc.gc.ca': { who: 'SSC mail gateway', shared: 'Shared gateway: run by SSC for many GC domains', starttls: true, tls: ['TLS 1.0', 'TLS 1.1', 'TLS 1.2'], ciphers: 'Some outside ITSP.40.062 (3DES on TLS 1.0)', weak: true, cert: ['valid', 'Valid · CN=mx.gc-mail.ssc-spc.gc.ca · Entrust · expires 3 Sep 2027'] },
    'smtp-legacy.hc-sc.gc.ca': { who: 'Health Canada relay', starttls: false, tls: [], ciphers: 'None (no encryption offered)', cert: ['none', 'None (no encryption offered)'] },
    'bulk-mx.hc-sc.gc.ca': { who: 'Health Canada bulk mail', starttls: true, tls: ['TLS 1.2', 'TLS 1.3'], ciphers: 'Approved (ITSP.40.062)', cert: ['expired', 'Expired 20 Nov 2026 · CN=bulk-mx.hc-sc.gc.ca · Entrust'] },
    'mx-int.hc-sc.gc.ca': { who: 'Health Canada internal gateway', starttls: true, tls: ['TLS 1.2', 'TLS 1.3'], ciphers: 'Approved (ITSP.40.062)', cert: ['valid', 'Valid · CN=mx-int.hc-sc.gc.ca · GC internal authority · expires 2 Jun 2027'] },
  };
  const mxHost = (h) => MX_HOSTS[h] || (/\.mail\.protection\.outlook\.com$/.test(h) ? M365 : null);
  const m365 = (dn) => `${dn.replace(/\./g, '-')}.mail.protection.outlook.com`;
  // Email domains: [MX hosts, MTA-STS mode (enforce | testing | none), TLS-RPT published, DANE (match | mismatch | none)]. A domain not listed publishes no MX.
  const MAIL_TLS = {
    'hc-sc.gc.ca': [[m365('hc-sc.gc.ca')], 'enforce', true, 'none'], 'www.hc-sc.gc.ca': [[m365('www.hc-sc.gc.ca')], 'enforce', true, 'none'], 'news.hc-sc.gc.ca': [[m365('news.hc-sc.gc.ca')], 'enforce', false, 'none'],
    'booking.hc-sc.gc.ca': [[m365('booking.hc-sc.gc.ca')], 'none', false, 'none'], 'forms.hc-sc.gc.ca': [[m365('forms.hc-sc.gc.ca')], 'none', false, 'none'], 'grants.hc-sc.gc.ca': [[m365('grants.hc-sc.gc.ca')], 'none', false, 'none'],
    'surveys.hc-sc.gc.ca': [[m365('surveys.hc-sc.gc.ca')], 'none', false, 'none'], 'api.hc-sc.gc.ca': [[m365('api.hc-sc.gc.ca')], 'testing', true, 'none'], 'webinars.hc-sc.gc.ca': [[m365('webinars.hc-sc.gc.ca')], 'testing', true, 'none'],
    'library.hc-sc.gc.ca': [['mx.gc-mail.ssc-spc.gc.ca'], 'none', false, 'none'], 'alerts.hc-sc.gc.ca': [['mx.gc-mail.ssc-spc.gc.ca'], 'none', false, 'none'],
    'legacy-cms.hc-sc.gc.ca': [['smtp-legacy.hc-sc.gc.ca'], 'none', false, 'none'],
    'newsletters.hc-sc.gc.ca': [['bulk-mx.hc-sc.gc.ca'], 'none', false, 'none'], 'subscribe.hc-sc.gc.ca': [['bulk-mx.hc-sc.gc.ca'], 'none', false, 'none'],
    'intranet.hc-sc.gc.ca': [['mx-int.hc-sc.gc.ca'], 'none', false, 'mismatch'],
    'pmprb-cepmb.gc.ca': [[m365('pmprb-cepmb.gc.ca')], 'none', false, 'none'],
  };
  // The tags each email domain raises, worked out from the results above, so findings, next steps and the asset tab agree.
  function mailTags(dn) {
    const m = MAIL_TLS[dn]; if (!m) return [];
    const [hosts, sts, , dane] = m, out = [];
    hosts.forEach((h) => { const x = mxHost(h); if (!x.starttls) out.push(['email3', h]); else { if (x.weak) out.push(['email4', h]); if (x.cert[0] !== 'valid') out.push(['email5', h]); } });
    if (sts === 'none' && dane === 'none') out.push(['email6', hosts[0]]);
    if (sts === 'testing') out.push(['email7', hosts[0]]);
    if (dane === 'mismatch') out.push(['email8', hosts[0]]);
    return out;
  }
  const MAIL_SEV = { email3: ['medium', 48, 40, 'STARTTLS not offered on MX host'], email4: ['medium', 40, 42, 'MX host offers TLS below 1.2 and non-ITSP.40.062 ciphers'], email5: ['medium', 46, 30, 'MX host certificate expired'],
    email6: ['low', 24, 80, 'No MTA-STS or DANE for the mail domain'], email7: ['low', 22, 85, 'MTA-STS policy in testing mode'], email8: ['low', 30, 70, 'DANE TLSA record does not match the MX certificate'] };
  const mailEvidence = (tag, dn, h) => {
    const m = MAIL_TLS[dn], x = mxHost(h), proof = `negative guidance tag ${tag} · CCCS ITSP.40.062\nrequirementLevel: recommended`;
    const shared = x.shared ? [['Shared mail server', `${x.shared}. Checked once and linked to each domain that uses it.`]] : [];
    if (tag === 'email3') return { host: `${h}:25`, record: 'EHLO answered: 250-SIZE 52428800 · 250-8BITMIME · 250 HELP (no STARTTLS)', proof: `${proof}\nconnection ended with QUIT after EHLO; no message sent`, fields: [['MTA-STS', m[1]], ...shared] };
    if (tag === 'email4') return { host: `${h}:25`, record: `STARTTLS offered · protocols ${x.tls.join(', ')}`, proof, fields: [['Cipher list (TLS 1.2)', 'ECDHE-RSA-AES256-GCM-SHA384, ECDHE-RSA-AES128-GCM-SHA256'], ['Cipher list (TLS 1.0 and 1.1)', 'ECDHE-RSA-AES128-SHA, DES-CBC3-SHA'], ...shared] };
    if (tag === 'email5') return { host: `${h}:25`, record: `STARTTLS offered · notAfter 2026-11-20T23:59:59Z · CN=${h}`, proof, fields: [['Certificate chain', `1 leaf CN=${h} (expired) · 2 Entrust OV TLS ISSUING RSA CA 1 · 3 Entrust Root Certification Authority G2`]] };
    if (tag === 'email6') return { host: `_mta-sts.${dn}`, record: `TXT _mta-sts.${dn}: no record · TLSA _25._tcp.${h}: no record`, proof, fields: [['MX hosts', m[0].join(', ')]] };
    if (tag === 'email7') return { host: `mta-sts.${dn}`, record: 'GET /.well-known/mta-sts.txt → version: STSv1 · mode: testing · mx: *.mail.protection.outlook.com · max_age: 86400', proof, fields: [['TLS-RPT', m[2] ? `v=TLSRPTv1; rua=mailto:tls-reports@${ORGS.HC.apex}` : 'No _smtp._tls record']] };
    return { host: `_25._tcp.${h}`, record: 'TLSA 3 1 1 8f3a…c2 · served certificate SPKI SHA-256 41d0…7e (no match)', proof: `${proof}\nzone DNSSEC-signed (dns10 pass), so DANE applies`, fields: [['Certificate', x.cert[1]]] };
  };
  Object.keys(MAIL_TLS).forEach((dn) => mailTags(dn).forEach(([tag, h]) => {
    const d = domainByName[dn], [sev, risk, due, techTitle] = MAIL_SEV[tag], gd = GUIDANCE[tag];
    exposures.push({ id: 'F-' + (d.org === 'PMPRB' ? 30120 : ++fid), org: d.org, cat: 'gc', gtag: tag, risk, sev, title: gd.title, tech: techTitle, asset: dn, sub: h, type: 'guidance-tag', src: 'Tracker',
      det: ['email3', 'email4', 'email5'].includes(tag) ? 'mail-tls-check' : 'dns-processor', status: 'Open', as: ownerOf(dn), dueDays: due, dueSrc: SLA_SRC[sev], first: '29 Nov', wi: '2.26',
      evidence: mailEvidence(tag, dn, h), factors: [['Severity', risk / 100, (risk / 10).toFixed(1)], ['Exploitability', 0.3, 'Network position'], ['Criticality', d.crit <= 1 ? 1 : 0.5, `Tier ${d.crit}`], ['Reachability', 1, 'Public']] });
  }));
  // Plain titles for tags whose generated findings had none.
  const TAG_TITLES = { https9: 'Secure connections aren\'t enforced (HSTS)', ssl24: 'Old, weak encryption versions are still on (TLS 1.0 and 1.1)', dmarc2: 'No email spoofing protection (DMARC)', spf2: 'No list of approved email senders (SPF)',
    dkim11: 'Email is signed with a weak key (DKIM)', web1: 'No protection against injected scripts (Content-Security-Policy)', web5: 'No security contact file (security.txt)', ssl2: 'No working secure connection (HTTPS)', dns5: 'A DNS record points to a cloud service that no longer exists' };
  exposures.forEach((e) => { if (e.type === 'guidance-tag' && TAG_TITLES[e.gtag] && /missing \(/.test(e.title)) e.title = TAG_TITLES[e.gtag]; if (e.gtag === 'dns5' && e.id !== 'F-10482') { e.tech = 'Subdomain takeover: dangling CNAME'; e.type = 'subdomain-takeover'; e.det = 'subdomain-takeover'; } });
  const byId = (id) => exposures.find((x) => x.id === id);

  // Domain controls and roadmap steps come from open (or not yet TBS-reviewed) gc-compliance findings.
  const TAG_CTL = { ssl2: 'https', https9: 'hsts', ssl24: 'tls', dmarc2: 'dmarc', spf2: 'spf', dkim11: 'dkim', web1: 'hdr', web5: 'securityTxt', atr1: 'atr', dns5: 'hygiene', dns7: 'hygiene' };
  const counts = (e) => e.status === 'Open' || e.status === 'In progress' || e.tbs === 'pending';
  function deriveDomains() {
    domains.forEach((d) => {
      Object.keys(d.ctl).forEach((k) => { if (d.ctl[k] === 'fail' && k !== 'dnssec') delete d.ctl[k]; });
      exposures.filter((e) => e.asset === d.name && e.cat === 'gc' && counts(e) && TAG_CTL[e.gtag]).forEach((e) => { d.ctl[TAG_CTL[e.gtag]] = 'fail'; });
      if (d.name === 'old-clinics.hc-sc.gc.ca') d.ctl.https = 'fail';
      if (d.web !== null || d.ctl.https === 'fail') d.web = d.ctl.https === 'fail' ? 0 : d.ctl.hsts === 'fail' ? 1 : d.ctl.tls === 'fail' ? 2 : 3;
      if (d.name === 'old-clinics.hc-sc.gc.ca') d.web = null;
      d.mail = d.ctl.dmarc === 'fail' ? 0 : d.ctl.spf === 'fail' || d.ctl.dkim === 'fail' ? 1 : d.pnone ? 2 : 3;
      const open = exposures.filter((e) => e.asset === d.name && isOpenF(e));
      d.risk = open.length ? Math.max(...open.map((e) => e.risk)) : 12;
    });
  }
  const isOpenF = (e) => e.status === 'Open' || e.status === 'In progress';
  domainByName['www.pmprb-cepmb.gc.ca'].pnone = false;
  deriveDomains();
  // Small orgs list every domain, so their rollups are computed live from the list.
  (() => {
    const p = domains.filter((d) => d.org === 'PMPRB'), o = ORGS.PMPRB;
    o.total = p.length; o.public = p.filter((d) => d.reach === 'public').length; o.internal = o.total - o.public;
    o.web = [0, 1, 2, 3].map((i) => p.filter((d) => (d.web == null ? 3 : d.web) === i).length);
    o.mail = [0, 1, 2, 3].map((i) => p.filter((d) => d.mail === i).length);
  })();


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
    ['Email encryption in transit (STARTTLS, MTA-STS)', ['email3', 'email4', 'email5', 'email6', 'email7', 'email8'], 'CCCS ITSP.40.062, ITSP.40.065', 11.8, '2.26'],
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
  // Email encryption columns (2.26): [% of email domains whose mail servers all offer TLS 1.2 or higher, % protected by MTA-STS (enforce) or DANE].
  // Sample values derived from each row; the department mean stays between the GC MTA-STS and DANE adoption figures (cccsRecs).
  const mailEnc = (d) => [+(d[7] * 0.93 - 6).toFixed(1), +(d[2] * 0.3 - 5).toFixed(1)];
  const advisories = [
    ['AL26-026', 'PHP', '< 8.2.20', 19, 64, 58, '14 Nov 2026'],
    ['AV26-311 (sample)', 'Citrix NetScaler ADC', '< 14.1-29.72', 7, 12, 83, '21 Nov 2026'],
    ['AV26-298 (sample)', 'Microsoft Exchange Server', '2019 CU14', 4, 6, 33, '7 Nov 2026'],
    ['AV26-275 (sample)', 'Fortinet FortiOS', '< 7.4.3', 11, 19, 74, '29 Oct 2026'],
  ];
  // GC-wide component inventory sample: [department, domain, product, version, owner, criticality, reachability, last seen]
  const gcComponents = [
    ['Health Canada', 'forms.hc-sc.gc.ca', 'PHP', '8.1.12', 'M. Tremblay (Web platform)', 1, 'public', '30 Nov'],
    ['Health Canada', 'news.hc-sc.gc.ca', 'PHP', '8.2.7', 'Web platform team', 3, 'public', '30 Nov'],
    ['Health Canada', 'dev-portal.hc-sc.gc.ca', 'PHP', '8.2.7', '', 3, 'public', '30 Nov'],
    ['Transport Canada', 'permits.tc.gc.ca', 'PHP', '7.4.33', 'Digital Services', 2, 'public', '29 Nov'],
    ['Fisheries and Oceans Canada', 'charts.dfo-mpo.gc.ca', 'PHP', 'version unknown', '', 3, 'public', '30 Nov'],
    ['Global Affairs Canada', 'travel-intranet.international.gc.ca', 'PHP', '8.3.1', 'IM/IT', 2, 'internal', '30 Nov'],
    ['Statistics Canada', 'www150.statcan.gc.ca', 'nginx', '1.25.4', 'Web Ops', 1, 'public', '30 Nov'],
    ['Health Canada', 'legacy-cms.hc-sc.gc.ca', 'nginx', '1.18.0', 'K. Nguyen', 4, 'public', '30 Nov'],
    ['Health Canada', 'api.hc-sc.gc.ca', 'nginx', 'version unknown', 'M. Tremblay (Web platform)', 1, 'public', '30 Nov'],
    ['Natural Resources Canada', 'maps.nrcan.gc.ca', 'nginx', '1.22.1', 'GeoServices', 2, 'public', '28 Nov'],
    ['Canada Revenue Agency', 'apps.cra-arc.gc.ca', 'Apache httpd', '2.4.62', 'Web Ops', 1, 'public', '30 Nov'],
    ['Health Canada', 'www.hc-sc.gc.ca', 'Drupal', '10.2', 'Web platform team', 1, 'public', '30 Nov'],
    ['Patented Medicine Prices Review Board', 'www.pmprb-cepmb.gc.ca', 'WordPress', '6.6', 'D. Martin', 2, 'public', '30 Nov'],
    ['Health Canada', 'forms.hc-sc.gc.ca', 'Apache httpd', '2.4.62', 'M. Tremblay (Web platform)', 1, 'public', '30 Nov'],
    ['Health Canada', 'booking.hc-sc.gc.ca', '.NET', '4.8', 'Web platform team', 1, 'public', '30 Nov'],
    ['Health Canada', 'booking.hc-sc.gc.ca', 'IIS', '10.0', 'Web platform team', 1, 'public', '30 Nov'],
    ['Health Canada', 'library.hc-sc.gc.ca', 'Java', '11', 'J. Roy', 3, 'public', '30 Nov'],
    ['Patented Medicine Prices Review Board', 'reports.pmprb-cepmb.gc.ca', 'IIS', '10.0', '', 3, 'public', '30 Nov'],
    ['Patented Medicine Prices Review Board', 'reports.pmprb-cepmb.gc.ca', '.NET', '4.8', '', 3, 'public', '30 Nov'],
    ['Patented Medicine Prices Review Board', 'secure.pmprb-cepmb.gc.ca', 'IIS', '10.0', 'J. Roy', 2, 'public', '30 Nov'],
    ['Patented Medicine Prices Review Board', 'secure.pmprb-cepmb.gc.ca', '.NET', '8.0', 'J. Roy', 2, 'public', '30 Nov'],
    ['Patented Medicine Prices Review Board', 'data.pmprb-cepmb.gc.ca', 'nginx', '1.26.2', '', 3, 'public', '30 Nov'],
  ];
  // ───────── Web component rollup (1.9) ─────────
  // services/summaries writes a daily count of in-scope web domains running each product, per org and GC-wide, plus the
  // domains with no identified component. Shares use in-scope web domains as the denominator, so they can add to more than 100%.
  const PRODUCTS = [['PHP', 'platform'], ['.NET', 'platform'], ['Java', 'platform'], ['nginx', 'server'], ['Apache httpd', 'server'], ['IIS', 'server'], ['WordPress', 'cms'], ['Drupal', 'cms']];
  const PRODUCT_CATS = [['all', 'All'], ['platform', 'Platform'], ['server', 'Web server'], ['cms', 'Content management']];
  const catName = (c) => PRODUCT_CATS.find((x) => x[0] === c)[1];
  // Health Canada lists only a sample of its domains here, so its rollup is the stored daily count: in-scope web domains, domains with
  // nothing identified, and [version, websites] per product. Every sample domain in the component inventory is counted in its version.
  const ROLLUP_STORED = {
    HC: { web: 1046, none: 334, versions: {
      PHP: [['8.3.14', 175], ['8.2.26', 111], ['8.2.7', 2], ['8.1.12', 1], ['version unknown', 49]],
      '.NET': [['4.8', 97], ['8.0', 38], ['version unknown', 11]],
      Java: [['17', 30], ['11', 15], ['8', 7]],
      nginx: [['1.26.2', 17], ['1.24.0', 9], ['1.18.0', 1], ['version unknown', 4]],
      'Apache httpd': [['2.4.62', 198], ['2.4.58', 31], ['version unknown', 12]],
      IIS: [['10.0', 151], ['8.5', 7]],
      WordPress: [['6.6', 38], ['6.5', 19], ['version unknown', 7]],
      Drupal: [['10.3', 41], ['10.2', 64], ['7.98', 13]],
    } },
  };
  // Version status on a patch list (plain label first; icon and text, never colour alone).
  const VERSION_STATUS = { 'PHP 8.1.12': ['st-fail', 'i-warn', 'Known exploited flaw'], 'PHP 8.2.7': ['st-warn', 'i-warn', 'Named in a CCCS alert'], 'nginx 1.18.0': ['st-warn', 'i-warn', 'Out of support'],
    'Drupal 7.98': ['st-warn', 'i-warn', 'Out of support'], 'IIS 8.5': ['st-warn', 'i-warn', 'Out of support'], 'Java 8': ['st-unknown', 'i-info', 'Paid support only'] };
  const versionStatus = (p, v) => (v === 'version unknown' ? ['st-unknown', 'i-circle', 'Version hidden'] : VERSION_STATUS[`${p} ${v}`] || ['st-pass', 'i-check', 'No known issue']);
  // GC-wide: in-scope web domains per department (Health Canada's matches its own rollup). Other departments are grouped.
  const DEPT_WEB = { 'Health Canada': 1046, 'Public Health Agency of Canada': 361, 'Canada Revenue Agency': 802, 'Employment and Social Development Canada': 690, 'Immigration, Refugees and Citizenship Canada': 455,
    'Transport Canada': 471, 'Environment and Climate Change Canada': 713, 'Fisheries and Oceans Canada': 528, 'Natural Resources Canada': 640, 'Statistics Canada': 262, 'Innovation, Science and Economic Development Canada': 820,
    'Public Services and Procurement Canada': 588, 'Global Affairs Canada': 934, 'Agriculture and Agri-Food Canada': 377, 'Veterans Affairs Canada': 214, 'Office of the Privacy Commissioner of Canada': 19, 'Office of the Auditor General of Canada': 15 };
  const OTHER_DEPTS = ['Other departments (74)', 7230];
  const ROLL_BASE = { PHP: 0.27, '.NET': 0.16, Java: 0.07, nginx: 0.06, 'Apache httpd': 0.25, IIS: 0.17, WordPress: 0.08, Drupal: 0.10 };
  const seeded = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
  const scanners = [
    ['domain-dispatcher', 'cron 20:00', 'scans.requests', 'ok', '30 Nov 20:00', 0, 'none', ''],
    ['dns-scanner ×3', 'NATS', 'scans.dns_scanner_results', 'ok', 'live', 2, '412', ''],
    ['dns-processor', 'NATS', 'dns · domains · reachability · gc-compliance findings', 'ok', 'live', 0, '96', '1.2'],
    ['web-scanner ×10', 'NATS', 'scans.web_scanner_results', 'degraded', 'live', 27, '1,434', ''],
    ['web-processor', 'NATS', 'webScan · webPhase · domainAssets(component)', 'ok', 'live', 0, '0', '1.9'],
    ['subdomain-takeover', 'NATS', 'scans.findings.subdomain-takeover', 'ok', 'live', 0, '0', ''],
    ['findings-processor', 'NATS', 'findings · findings.events.*', 'ok', 'live', 0, '0', '1.1'],
    ['finding-enrichment', 'NATS + nightly', 'NVD · KEV · EPSS → riskScore', 'ok', '1 Dec 02:00', 0, '0', '3.1'],
    ['auto-tagger', 'NATS', 'system tags (tagRules)', 'ok', 'live', 0, '0', '1.10'],
    ['domain-discovery', 'cron Sun 02:00', 'scans.discovery (per org) → candidates', 'ok', '29 Nov 02:00', 0, 'none', '2.1'],
    ['ct-monitor', 'stream', 'candidates (CT logs)', 'ok', 'live', 0, 'none', '2.2'],
    ['summaries', 'cron 08:00', 'organizationSummaries · chartSummaries · phase mix', 'ok', '1 Dec 08:00', 0, 'none', '1.5'],
    ['detect-decay', 'cron 09:00', 'GC Notify · changes.*', 'ok', '1 Dec 09:00', 0, 'none', ''],
    ['dmarc-report', 'cron 19:40', 'dmarcSummaries', 'ok', '30 Nov 19:40', 0, 'none', ''],
    ['cvd-enrollment', 'cron 03:00', 'HackerOne scope + reports', 'ok', '1 Dec 03:00', 0, 'none', '4.5'],
    ['domain-cleanup', 'cron 19:30', 'removes NXDOMAIN / unclaimed', 'suspended', 'not running', 0, 'none', '0.6'],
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
    'pmprb-cepmb.gc.ca': [98.1, 98.9, 97.6, 6120, 'p=reject; pct=100'],
    'www.pmprb-cepmb.gc.ca': [97.4, 98.0, 96.9, 1204, 'p=reject; pct=100'],
    'reports.pmprb-cepmb.gc.ca': [null, null, null, 0, 'no record'],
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
    ['F-10448', 'M. Tremblay', 'Email and DNS team', '29 Nov', 'Awaiting department'],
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
  const cccsRecs = [['MTA-STS published', 'CCCS ITSP.40.065', 12.9, '2.26'], ['DANE/TLSA for mail', 'CCCS ITSP.40.062', 3.1, '2.26']];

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
    ['Patented Medicine Prices Review Board', 'PMPRB', true, 5, 'PSD · PGS', false],
    ['Canadian Dairy Commission', 'CDC', false, 6, 'Not set', false],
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
  ];
  // Partner aggregated pipelines (2.11): planned, not built. Nothing else depends on them. [partner, what it could bring, status, owner, next review].
  const partnerPipelines = [
    ['CCCS', 'ObservationDeck and threat-surface results, aggregated to a level Tracker can hold', 'Design work needed with CCCS', 'Not named yet', 'To set'],
    ['SSC', 'Attack surface management and vulnerability scan results, aggregated', 'Draft agreement under discussion (sample reference MOU-SSC-TBS-2026-04)', 'SSC ASM team (sample)', 'Mar 2027'],
  ];
  // Design questions still open for 2.11.
  const pipelineQuestions = [
    ['Aggregation level', 'Per-org counts are enough for exec views. Operators need per-asset records (hostname, type, severity, dates) to fix things.'],
    ['Classification', 'What the aggregate is classified as, and which fields stay out.'],
    ['Delivery', 'Pull or push, format and how often. Reuse the DMARC pattern where possible.'],
    ['Matching', 'Hostnames to domains, addresses to IP assets. Unknown names become candidates.'],
    ['Overlap', 'Which source wins when a partner and Tracker report the same issue.'],
    ['Lifecycle', 'Whether the partner says when something is fixed, or findings close when they drop out of the feed.'],
    ['Access', 'Which partner finding types are restricted, and who sees them.'],
    ['Agreement', 'An owner on each side, a review date, what Tracker may show to whom, and retention.'],
  ];
  // Admin · False positives (1.1): [detector, category, FPs 30 d, findings 30 d, sample evidence].
  const fpByDetector = [
    ['cve-matcher', 'threat', 31, 412, 'A known flaw matched to nginx when the version was hidden'],
    ['subdomain-takeover', 'threat', 4, 19, 'CNAME to Azure Front Door profile still provisioned'],
    ['web-processor', 'gc', 18, 2210, 'HSTS flagged on a name that only redirects (www to the main domain)'],
    ['dns-processor', 'gc', 9, 1804, 'SPF flagged on a parked domain that says it sends no email'],
    ['lookalike-scanner', 'threat', 12, 37, 'Registered by the department (defensive registration)'],
    ['mgmt-interface-detector', 'gc', 3, 58, 'Management service flagged on a login page that only GC networks can reach'],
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
    ['False positive', 'No list of approved email senders (SPF) on covid-archive.hc-sc.gc.ca|F-10339 · spf2', 'Health Canada', 'A. Singh (org admin)', 'The domain is parked and says it sends no email. The check read an old record.', '1 Dec', 'Leaves the email compliance count'],
    ['Risk acceptance', 'Uses GC technology that is being retired, on legacy-cms.hc-sc.gc.ca|F-10409 · atr1', 'Health Canada', 'K. Nguyen (risk authority)', 'Site is decommissioned in Q1 2027. Expires 30 Jun 2027.', '28 Nov', 'Counted in the accepted column, not as a gap'],
    ['Reachability override', 'Count jira.hc-sc.gc.ca as internal|reachability override: public → internal', 'Health Canada', 'A. Singh (org admin)', 'Resolves publicly but is firewalled to GC networks.', '26 Nov', 'Leaves public-only KPIs'],
    ['Compensating control', 'A web application firewall protects permits.tc.gc.ca|compensating control: WAF', 'Transport Canada', 'r.chen (org admin)', 'A cloud web application firewall sits in front of the PHP 7.4 application.', '25 Nov', 'Lowers the risk score'],
    ['False positive', 'Secure connections aren\'t enforced (HSTS) on redirect.dfo-mpo.gc.ca|F-20117 · https9', 'Fisheries and Oceans Canada', 'org admin', 'The name only redirects. The site it redirects to enforces secure connections.', '22 Nov', 'Leaves the web compliance count'],
  ];
  // Operator · Advisories (3.3): the org's view of each advisory. [advisory, product, range, affected domains here, remediated %].
  const orgAdvisories = [['AL26-026', 'PHP', '< 8.2.20', ['forms.hc-sc.gc.ca', 'news.hc-sc.gc.ca', 'dev-portal.hc-sc.gc.ca'], 33], ['AV26-311 (sample)', 'Citrix NetScaler ADC', '< 14.1-29.72', [], 100]];
  const banner = { sev: 'warn', en: 'CCCS alert AL26-026: PHP versions before 8.2.20 are affected. Check the patch list for your domains.', fr: 'Alerte AL26-026 du CCC : les versions de PHP antérieures à 8.2.20 sont touchées. Consultez la liste des correctifs pour vos domaines.', start: '2026-11-14', end: '2026-12-14', link: 'https://www.cyber.gc.ca/en/alerts-advisories/al26-026' };

  // ───────── Changes feed (2.5): plain sentences first, the raw change in the technical layer ─────────
  // kind: action | good | discovery | info
  const changes = [
    { org: 'HC', kind: 'discovery', text: 'A new name was found that may be yours', asset: 'stats-beta.hc-sc.gc.ca', tech: 'CT log · candidate', ago: '2 hours ago', wi: '2.2' },
    { org: 'HC', kind: 'action', text: 'Remote desktop was seen open to the Internet', asset: '198.51.100.24', tech: '3389/tcp RDP · passive service dataset', ago: '1 day ago', wi: '2.8' },
    { org: 'HC', kind: 'action', text: 'A DNS record now points to a cloud address you may not own', asset: 'files.hc-sc.gc.ca', tech: 'A 203.0.113.88 in a released cloud range · dns7', ago: '1 day ago', wi: '2.15' },
    { org: 'HC', kind: 'action', text: 'A website stopped enforcing secure connections', asset: 'grants.hc-sc.gc.ca', tech: 'Web: Enforce → Deploy · https9 regression', ago: '1 day ago', wi: '2.5' },
    { org: 'HC', kind: 'good', text: 'A website became fully web-compliant', asset: 'maps.hc-sc.gc.ca', tech: 'Web: Enforce → Harden', ago: '2 days ago', wi: '1.8' },
    { org: 'HC', kind: 'info', text: 'Weekly discovery finished and found 3 new names to review', asset: 'Health Canada', tech: '4 apexes · run R-0412', ago: '2 days ago', wi: '2.1' },
    { org: 'HC', kind: 'info', text: 'A new software version was detected', asset: 'forms.hc-sc.gc.ca', tech: 'PHP 8.1.12 detected (runs_component)', ago: '4 days ago', wi: '1.9' },
    { org: 'HC', kind: 'action', text: 'A certificate from an untrusted authority was found', asset: 'booking.hc-sc.gc.ca', tech: 'issuer O=Example Untrusted Authority Ltd · UCA-0001', ago: '9 days ago', wi: '2.25' },
    { org: 'PMPRB', kind: 'action', text: 'A certificate expires in 6 days', asset: 'secure.pmprb-cepmb.gc.ca', tech: 'notAfter 2026-12-07', ago: '1 day ago', wi: '2.4' },
    { org: 'PMPRB', kind: 'good', text: 'A website became fully web-compliant', asset: 'data.pmprb-cepmb.gc.ca', tech: 'Web: Enforce → Harden', ago: '3 days ago', wi: '1.8' },
    { org: 'PMPRB', kind: 'discovery', text: 'A new name was found that may be yours', asset: 'old.pmprb-cepmb.gc.ca', tech: 'CT log · candidate', ago: '5 days ago', wi: '2.2' },
  ];
  const CHANGE_KIND = { action: ['st-fail', 'i-warn', 'Needs action'], good: ['st-pass', 'i-check', 'Improvement'], discovery: ['st-info', 'i-search', 'New name'], info: ['st-unknown', 'i-info', 'For information'] };
  // Plain names for the compliance controls (B3: plain name first, standard name after).
  const CONTROL_PLAIN = { HTTPS: 'Secure connection (HTTPS)', HSTS: 'Secure connection enforced (HSTS)', 'TLS protocols': 'Only current encryption versions (TLS)', Ciphers: 'Approved encryption methods (ciphers)', Curves: 'Approved key exchange (curves)',
    'Certificates and keys': 'Valid certificates and strong keys', 'Security headers': 'Browser protections (security headers)', 'security.txt': 'Security contact published (security.txt)', 'Deprecated technology': 'No retired GC technology',
    SPF: 'Approved email senders listed (SPF)', DKIM: 'Email signed with a strong key (DKIM)', DMARC: 'Email spoofing protection (DMARC)', DNSSEC: 'Signed DNS answers (DNSSEC)', 'DNS hygiene': 'No unused DNS records (DNS hygiene)' };

  // ───────── Helpers ─────────
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wi = (id) => (id ? `<span class="wi">${id}</span>` : '');
  // Technical labels (B3): tag IDs, clauses, CVSS/EPSS and raw values show inline only when the showTechnical preference is on.
  const tech = (html) => (html ? `<span class="tech">${html}</span>` : '');
  const techMono = (s) => (s ? tech(`<span class="mono">${esc(s)}</span>`) : '');
  const SEV = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
  const SEV_ORDER = ['critical', 'high', 'medium', 'low'];
  const sevLabel = (s) => `<span class="sev sev-${s}">${SEV[s]}</span>`;
  const statusPill = (s) => {
    const m = { 'Open': ['st-fail', 'i-circle'], 'In progress': ['st-warn', 'i-clock'], 'Accepted': ['st-info', 'i-pause'], 'Resolved': ['st-pass', 'i-check'], 'False positive': ['st-unknown', 'i-x'] }[s] || ['st-unknown', 'i-circle'];
    return `<span class="pill ${m[0]}"><svg aria-hidden="true"><use href="#${m[1]}"/></svg>${esc(s)}</span>`;
  };
  const isOpen = isOpenF;
  // Accepted or false positive on a gc-compliance finding: compliance numbers change only after TBS review (1.3).
  const tbsPill = (e) => (e.tbs === 'pending' ? '<span class="pill st-warn" title="Compliance numbers change only after TBS review (1.3)"><svg aria-hidden="true"><use href="#i-clock"/></svg>Pending TBS review</span>' : '');
  const restrictedBadge = (e) => (isRestricted(e) ? '<span class="badge badge-restricted" title="Restricted type: only org:sensitive members, gc_viewer and super admins see the evidence. Every view is audit-logged."><svg aria-hidden="true"><use href="#i-lock"/></svg>Restricted</span>' : '');
  const purgeBadge = (e) => (e.purgeOverdue ? '<span class="pill st-fail" title="DSD-G DNS 2.3: remove within 24 hours. A flag on this finding (2.16), not a separate finding"><svg aria-hidden="true"><use href="#i-clock"/></svg>Past the 24-hour removal limit</span>' : '');
  const catBadge = (c) => (c === 'gc' ? '<span class="badge cat-comp">GC compliance</span>' : '<span class="badge cat-threat">Threat exposure</span>');
  const reachPill = (r) => `<span class="pill reach-${r === 'internal' ? 'internal' : 'public'}">${r === 'internal' ? 'Internal' : 'Public'}</span>`;
  const pill = (cls, icon, text) => `<span class="pill ${cls}"><svg aria-hidden="true"><use href="#${icon}"/></svg>${esc(text)}</span>`;
  const onOff = (on) => (on ? pill('st-pass', 'i-check', 'On') : pill('st-unknown', 'i-circle', 'Off'));
  const pct = (n, total) => (total ? (100 * n / total).toFixed(1) : '0.0');
  const tagChip = (tg) => `<span class="tag ${tg.sys ? 'sys' : ''}" title="${tg.sys ? 'Set by a system rule' : 'Set by an operator'}">${tg.sys ? '<svg aria-hidden="true"><use href="#i-cog"/></svg>' : ''}<i>${esc(tg.cat)}:</i>${esc(tg.label)}</span>`;
  const tagsGrouped = (tags) => TAG_CATEGORIES.filter((c) => tags.some((x) => x.cat === c)).map((c) => tags.filter((x) => x.cat === c).map(tagChip).join('')).join('') || '<span class="muted">No tags</span>';
  const riskCell = (r) => `<span class="risk num">${r}<span class="risk-bar" aria-hidden="true"><span style="width:${r}%"></span></span></span>`;
  const intel = (e) => [e.kev ? '<span class="badge badge-kev">KEV</span>' : '', e.epss != null ? `<span class="badge">EPSS ${e.epss.toFixed(2)}</span>` : ''].filter(Boolean).join(' ') || '<span class="muted">None</span>';
  const domainLink = (name) => (domainByName[name] ? `<a class="rowlink mono" href="#op-asset" data-asset="${esc(name)}">${esc(name)}</a>` : `<span class="mono">${esc(name)}</span>`);
  const stack = (mix, label, steps = WEB_STEPS) => `<div class="stack" role="img" aria-label="${esc(label)}: ${mix.map((v, i) => `${steps[i]} ${v}%`).join(', ')}">${mix.map((v, i) => `<span class="s${i + 1}" style="width:${v}%" title="${steps[i]} ${v}%"></span>`).join('')}</div>`;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
  const crumbs = (...parts) => `<div class="crumbs">${parts.map((p) => `<span>${p}</span>`).join('<span aria-hidden="true">›</span>')}</div>`;
  const pageHead = (title, lede, actions = '') => {
    const lay = LAYOUT_PAGES.has(current);
    return `<div class="page-head"><div><h1>${title}</h1>${lede ? `<p>${lede}</p>` : ''}</div>${actions || lay ? `<div class="actions">${actions}${lay ? viewToggle() : ''}</div>` : ''}</div>`;
  };
  const kpi = (label, value, unit, foot, target, w) => `<div class="kpi"><div class="kpi-label">${label} ${wi(w)}</div><div class="kpi-value">${value}<small>${unit}</small></div>${target ? `<div class="target"><span style="width:${value}%"></span><i style="left:${target}%"></i></div>` : ''}<div class="kpi-foot">${foot}</div></div>`;
  const panel = (title, body, { w = '', right = '', flush = false } = {}) => `<div class="panel"><div class="panel-head"><h2>${title}</h2>${w}${right ? `<div class="right">${right}</div>` : ''}</div>${flush ? body : `<div class="panel-body">${body}</div>`}</div>`;
  const table = (head, rows, empty = 'Nothing to show.') => `<div class="tbl-wrap"><table><thead><tr>${head.map((h) => { const r = h.startsWith('>'), tc = h.startsWith('~'); return `<th${r ? ' class="r"' : tc ? ' class="tech-col"' : ''}>${h.replace(/^[>~]/, '')}</th>`; }).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted empty-cell">${empty}</td></tr>`}</tbody></table></div>`;
  const toast = (msg) => { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 3600); };
  const shortHost = (h) => h.replace(/\.hc-sc\.gc\.ca$/, '').replace(/\.pmprb-cepmb\.gc\.ca$/, '') || h;
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  function dueInfo(e) {
    if (e.status === 'Accepted' && e.acceptance) return { text: `Accepted until ${e.acceptance.expires}`, cls: '' };
    if (e.status === 'False positive') return { text: 'Not due', cls: 'muted' };
    if (e.status === 'Resolved') return { text: 'Fixed', cls: 'muted' };
    const d = e.dueDays;
    if (d == null) return { text: 'Not set', cls: 'muted' };
    if (d < 0) return { text: `${-d} ${pl(-d, 'day')} overdue`, cls: 'due-breach', over: true };
    if (d === 0) return { text: 'Due today', cls: 'due-soon' };
    if (d === 1) return { text: 'Due tomorrow', cls: 'due-soon' };
    return { text: `In ${d} days`, cls: d <= 7 ? 'due-soon' : '' };
  }
  const dueHtml = (e) => { const x = dueInfo(e); return `<span class="${x.cls}">${x.over ? '<svg class="ic" aria-hidden="true"><use href="#i-warn"/></svg>' : ''}${esc(x.text)}</span>`; };
  // Owner and assignee (1.11): a team, a person, or a person within a team.
  const ownerText = (o) => (!o || (!o.team && !o.user) ? 'No owner yet' : o.team && o.user ? `${o.user} (${o.team})` : o.team ? `${o.team} team` : o.user);
  const ownerHtml = (o) => (!o || (!o.team && !o.user) ? '<span class="owner none"><svg aria-hidden="true"><use href="#i-circle"/></svg>No owner yet</span>'
    : `<span class="owner">${o.team ? '<svg aria-hidden="true"><use href="#i-users"/></svg>' : '<svg aria-hidden="true"><use href="#i-person"/></svg>'}${esc(ownerText(o))}</span>`);
  // Roadmap step in words: "Step 2 of 4: Deploy", or "Fully compliant".
  const stepText = (steps, i) => (i == null ? 'No website' : i === 3 ? 'Fully compliant' : `Step ${i + 1} of 4: ${steps[i]}`);
  const stepCell = (steps, i) => (i == null ? '<span class="muted">No website</span>' : i === 3 ? pill('st-pass', 'i-check', 'Fully compliant')
    : `<span class="stepcell"><span class="segs" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span>${esc(stepText(steps, i))}</span>`);

  // ───────── Context: role, scope, persona and teams ─────────
  const role = () => $('#preview').value;
  const persona = () => PERSONAS[role()];
  let ws = 'op', current = 'op-overview', drill = null;
  const scopeName = () => drill || $('#scope').value;
  const orgKeys = () => { const s = scopeName(); if (s === ALL_SCOPE) return ['HC', 'PMPRB']; const o = Object.values(ORGS).find((x) => x.name === s); return [o ? o.key : 'HC']; };
  const inScope = (x) => orgKeys().includes(x.org);
  const scopedFindings = () => exposures.filter(inScope);
  const scopedDomains = () => domains.filter(inScope);
  const candIn = (c) => orgKeys().includes(c[1]);
  const scopeTeams = () => TEAMS.filter(inScope);
  const teamsOn = () => scopeTeams().length > 0;
  const readOnly = () => role() === 'gc' || (!!drill && ws === 'op');
  const myName = () => (readOnly() ? null : persona().name);
  const myTeams = () => { const n = myName(); return n ? scopeTeams().filter((t) => t.members.includes(n)).map((t) => t.name) : []; };
  const canSeeRestricted = () => !['orguser', 'team'].includes(role());
  const subOf = (e) => (isRestricted(e) && !canSeeRestricted() && e.sub ? '[hidden: restricted]' : e.sub);
  function orgRoll() {
    const os = orgKeys().map((k) => ORGS[k]);
    const total = sum(os.map((o) => o.total));
    const r = { total, public: sum(os.map((o) => o.public)), internal: sum(os.map((o) => o.internal)), web: [0, 1, 2, 3].map((i) => sum(os.map((o) => o.web[i]))), mail: [0, 1, 2, 3].map((i) => sum(os.map((o) => o.mail[i]))) };
    r.webPrev = sum(os.map((o) => o.webPrev * o.total)) / total; r.mailPrev = sum(os.map((o) => o.mailPrev * o.total)) / total;
    r.webPct = +pct(r.web[3], total); r.mailPct = +pct(r.mail[3], total);
    r.sample = os.some((o) => o.key === 'HC');
    return r;
  }
  const delta = (now, prev, unit = 'point') => { const d = +(now - prev).toFixed(1); return d > 0 ? `Up ${d} ${pl(d, unit)} since last month` : d < 0 ? `Down ${-d} ${pl(-d, unit)} since last month` : 'No change since last month'; };
  const meter = (v, target, label) => `<div class="meter" role="img" aria-label="${esc(label)}: ${v}%. Target ${target}%."><span style="width:${v}%"></span><i style="left:${target}%" title="Target ${target}%"></i></div>`;

  // ───────── Grouped next steps (1.8) ─────────
  // Open findings grouped by fix, so one change across many domains is one action with a count, the domains and an owner.
  // Proposed order (open item on next-step ordering, 1.8): critical and known exploited (KEV) actions are pinned first, by risk.
  // Then Organization.nextSteps' IMPACT order: domains that become fully compliant (impact.complianceGain), then domains that
  // move up a step (impact.domainsAdvancingStep), then risk (riskScore), then finding count.
  const groupKey = (e) => (e.cve ? `cve:${e.cve}` : (GUIDANCE[e.gtag] || {}).group || e.gtag);
  const stepOf = (d, road) => (road === 'web' ? d.web : d.mail);
  function groupOwner(items) {
    const key = (o) => (!o || (!o.team && !o.user) ? '' : o.team ? `team:${o.team}` : `user:${o.user}`);
    const tally = new Map();
    items.forEach((e) => { const k = key(e.as); tally.set(k, (tally.get(k) || 0) + 1); });
    const unowned = tally.get('') || 0; tally.delete('');
    const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
    if (!ranked.length) return { none: true, unowned, html: ownerHtml(null), text: 'No owner yet' };
    const [k] = ranked[0], o = k.startsWith('team:') ? { team: k.slice(5) } : { user: k.slice(5) };
    const others = ranked.length - 1;
    const text = ownerText(o) + (others ? ` and ${others} ${pl(others, 'other')}` : '');
    return { none: false, unowned, text, html: ownerHtml(o) + (others ? ` <span class="muted">and ${others} ${pl(others, 'other')}</span>` : '') + (unowned ? ` <span class="muted">· ${unowned} without an owner</span>` : '') };
  }
  function groupActions(list) {
    const open = list.filter(isOpen), map = new Map();
    open.forEach((e) => { const k = groupKey(e); if (!map.has(k)) map.set(k, []); map.get(k).push(e); });
    return [...map.entries()].map(([key, items]) => {
      const g = GUIDANCE[items[0].gtag] || {}, fx = FIX_GROUPS[g.group] || g;
      const assets = [...new Set(items.map((e) => e.asset))], n = g.per === 'sub' ? new Set(items.map((e) => e.sub)).size : assets.length;
      let moves = 0;
      if (g.road) assets.forEach((a) => {
        const d = domainByName[a]; if (!d) return;
        const cur = stepOf(d, g.road); if (cur == null || cur + 1 !== g.step) return;
        const blockers = open.filter((x) => x.asset === a && GUIDANCE[x.gtag] && GUIDANCE[x.gtag].road === g.road && GUIDANCE[x.gtag].step === g.step);
        if (blockers.every((b) => groupKey(b) === key)) moves++;
      });
      const dues = items.map((e) => e.dueDays).filter((x) => x != null);
      const sev = SEV_ORDER.find((s) => items.some((e) => e.sev === s)), kev = items.some((e) => e.kev);
      const full = g.road && g.step === 3 ? moves : 0, advance = g.road && g.step < 3 ? moves : 0;
      const due = dues.length ? Math.min(...dues) : null;
      return { key, items, g, n, domains: assets.length, noun: fx.noun || g.noun || 'item', title: fx.act(n, items[0]), moves, full, advance, risk: Math.max(...items.map((e) => e.risk)),
        sev, due, overdue: items.filter((e) => e.dueDays < 0).length, pinned: sev === 'critical' || kev,
        sla: due == null ? null : due < 0 ? 'BREACHED' : due <= 7 ? 'DUE_SOON' : 'ON_TRACK',
        inProgress: items.filter((e) => e.status === 'In progress').length, owner: groupOwner(items), cat: items[0].cat, kev, tags: [...new Set(items.map((e) => e.gtag))] };
    }).sort((a, b) => (b.pinned - a.pinned) || (a.pinned && b.pinned ? b.risk - a.risk : 0) || b.full - a.full || b.advance - a.advance || b.risk - a.risk || b.items.length - a.items.length);
  }
  const ORDER_NOTE = 'Critical problems and flaws attackers are known to use always come first. Then the fixes that make the most domains fully compliant, then those that move domains up a step, then the highest risks. This order is still being decided.';
  const ORDER_NOTE_DOMAIN = 'Critical problems and flaws attackers are known to use come first. Then the fixes that make this domain fully compliant or move it up a step, then the highest risks. This order is still being decided.';
  const orderNote = (text = ORDER_NOTE) => `<p class="order-note"><span class="pill st-unknown"><svg aria-hidden="true"><use href="#i-info"/></svg>Proposed order</span><span>${text}</span>${wi('1.8')}</p>`;
  const pinLabel = (a) => (a.pinned ? `<span class="pin-flag"><svg aria-hidden="true"><use href="#i-warn"/></svg>${a.kev ? 'Known exploited: always first' : 'Critical: always first'}</span>` : '');
  // Which actions show before "Show more": every pinned action, then the best of the rest, up to the limit (at least 3 of the rest).
  const splitActs = (acts, limit) => { const pin = acts.filter((a) => a.pinned).length; const n = Math.max(limit, pin + 3); return [acts.slice(0, n), acts.slice(n)]; };
  function impactText(a) {
    const g = a.g, nn = (k) => `${k} ${pl(k, a.noun)}`;
    if (g.road) {
      const road = g.road === 'web' ? 'web' : 'email', steps = g.road === 'web' ? WEB_STEPS : MAIL_STEPS;
      if (!a.moves) return `Clears a ${road} roadmap check on ${nn(a.n)}. They need other fixes too before they move up a step.`;
      const left = a.n - a.moves, rest = left === 1 ? ' The other one needs more fixes first.' : left ? ` The other ${left} need more fixes first.` : '';
      return (g.step === 3 ? `${nn(a.moves)} ${a.moves === 1 ? 'becomes' : 'become'} fully ${road}-compliant.` : `Moves ${nn(a.moves)} up to the ${steps[g.step]} step of the ${road} roadmap.`) + rest;
    }
    if (a.pinned) return a.kev ? 'Attackers are known to use this flaw, so it comes first.' : `${g.why || 'This is a critical risk.'} Fix it first.`;
    if (a.cat === 'gc' && g.level === 'recommended' && a.domains > a.n) return `A recommended practice. One fix covers ${a.domains} domains. It doesn't change a roadmap step.`;
    if (a.cat === 'gc') return g.level === 'recommended' ? 'A recommended practice. It doesn\'t change a roadmap step.' : 'Required by GC policy. It doesn\'t change a roadmap step, but it closes a real risk.';
    return a.kev ? 'Lowers risk. Attackers are known to use this flaw.' : 'Lowers risk to your services and the people who use them.';
  }
  const groupDue = (a) => (a.overdue ? `<span class="due-breach"><svg class="ic" aria-hidden="true"><use href="#i-warn"/></svg>${a.overdue} overdue</span>`
    : a.due == null ? '<span class="muted">Not set</span>' : a.due === 0 ? '<span class="due-soon">Due today</span>' : a.due === 1 ? '<span class="due-soon">Due tomorrow</span>' : `<span class="${a.due <= 7 ? 'due-soon' : ''}">Due in ${a.due} days</span>`);
  const groupTech = (a) => tech(`<span class="mono">${a.tags.join(' · ')}</span>${a.g.req ? ` · ${esc(a.g.req)}` : ''}${a.sla ? ` · <span class="mono">slaState ${a.sla}</span>` : ''}`);
  function actionCard(a, i) {
    const ro = readOnly(), things = a.n === 1 ? a.noun : `${a.n} ${pl(a.n, a.noun)}`;
    const review = (cls) => `<a class="${cls}" href="#op-exposures" data-group="${esc(a.key)}">Review the ${esc(things)}</a>`;
    const needsOwner = a.owner.none && !ro;
    const primary = needsOwner ? `<button class="btn btn-primary" type="button" data-assign-group="${esc(a.key)}">Assign</button>` : review('btn btn-primary');
    const secondary = needsOwner ? review('quiet-link') : `<button class="linklike mutating" type="button" data-assign-group="${esc(a.key)}" ${a.owner.unowned ? 'data-rest="1"' : ''}>${a.owner.unowned ? 'Assign the rest' : 'Reassign'}</button>`;
    return `<li class="ns-item${a.pinned ? ' pinned' : ''}">
      <span class="ns-rank" aria-hidden="true">${i + 1}</span>
      <div class="ns-main">
        ${pinLabel(a)}<h3 class="ns-title">${esc(a.title)}</h3>
        <p class="ns-why">${esc(impactText(a))}</p>
        <dl class="ns-meta"><div><dt>Owner</dt><dd>${a.owner.html}</dd></div><div><dt>Due</dt><dd>${groupDue(a)}</dd></div><div><dt>Severity</dt><dd>${sevLabel(a.sev)}</dd></div>${a.inProgress ? `<div><dt>Progress</dt><dd>${a.inProgress} in progress</dd></div>` : ''}</dl>
        ${groupTech(a)}
      </div>
      <div class="ns-act">${primary}${secondary}</div>
    </li>`;
  }
  function nextStepsSection(acts, { limit = 5, id = 'ns', heading = 'Next steps', lede = 'Each action groups one fix across all the domains that need it, so one change can clear many problems.' } = {}) {
    if (!acts.length) return `<section class="block" aria-labelledby="${id}-h"><h2 id="${id}-h">${heading}</h2><p class="empty">Nothing to fix right now. Tracker checks again every day.</p></section>`;
    return `<section class="block" aria-labelledby="${id}-h"><div class="block-head"><h2 id="${id}-h">${heading}</h2><span class="count-pill">${acts.length}</span>${techMono('Organization.nextSteps(orderBy: IMPACT)')}</div><p class="block-lede">${lede}</p>
      ${orderNote()}${nsList(acts, { limit, id })}
    </section>`;
  }

  // ───────── Operator · Overview ─────────
  function viewOpOverview(scope) {
    const F = scopedFindings(), acts = groupActions(F), ro = readOnly(), me = myName(), teams = myTeams(), R = orgRoll();
    const open = F.filter(isOpen);
    const mine = me ? open.filter((e) => e.as && e.as.user === me).sort((a, b) => (a.dueDays ?? 999) - (b.dueDays ?? 999)) : [];
    const teamWork = teams.length ? open.filter((e) => e.as && teams.includes(e.as.team) && e.as.user !== me).sort((a, b) => (a.dueDays ?? 999) - (b.dueDays ?? 999)) : [];
    const soon = open.filter((e) => e.dueDays != null && e.dueDays <= 7).sort((a, b) => a.dueDays - b.dueDays);
    const urgent = open.filter((e) => e.dueDays < 0 && (e.sev === 'critical' || e.sev === 'high'));
    const orgName = scope.replace(/ \(\d+\)$/, '');
    const workRow = (e, who) => `<li><button type="button" class="linklike" data-open="${e.id}">${esc(e.title)}</button>
      <div class="worklist-meta"><span class="mono">${esc(shortHost(e.asset))}</span><span>${dueHtml(e)}</span>${who ? `<span>${e.as && e.as.user ? esc(e.as.user) : 'Not picked up yet'}</span>` : ''}</div></li>`;
    const workCard = (id, title, items, empty, quick, who, api) => `<section class="card work-card" aria-labelledby="${id}"><div class="card-head"><h2 id="${id}">${title}</h2>${items.length ? `<span class="count-pill">${items.length}</span>` : ''}${techMono(api)}</div>
      ${items.length ? `<ul class="worklist">${items.slice(0, 4).map((e) => workRow(e, who)).join('')}</ul><a class="card-link" href="#op-exposures" data-quick="${quick}">See all ${items.length}</a>` : `<p class="empty">${empty}</p>`}</section>`;
    const cards = [];
    if (!ro) cards.push(workCard('mw-h', 'My work', mine, role() === 'super' ? 'Nothing is assigned to you. Super admins rarely take findings; preview as an org user or team member to see a work list.' : 'Nothing is assigned to you right now.', 'mine', false, 'myQueue(scope: MINE)'));
    if (!ro && teams.length) cards.push(workCard('tw-h', `My team's work <span class="muted card-sub">${esc(teams.join(', '))}</span>`, teamWork, 'Your team has nothing waiting.', 'team', true, 'myQueue(scope: MY_TEAMS)'));
    cards.push(workCard('ds-h', 'Due soon', soon, 'Nothing is due in the next 7 days.', 'due7', true));
    const newF = F.filter((e) => e.isNew && isOpen(e)), crit = newF.filter((e) => e.sev === 'critical').length;
    const cands = candidates.filter(candIn).length, ch = changes.filter(inScope);
    const watched = scopedDomains().filter((d) => d.watched).length;
    const lastVisit = orgKeys().length > 1 ? '2 days ago' : ORGS[orgKeys()[0]].lastVisit;
    return crumbs('Operator', esc(scope), 'Overview') +
      pageHead('Overview', ro ? `What ${esc(orgName)} should do next. You're viewing it read-only.` : `Start here. These are the most useful things to do next for ${esc(orgName)}.`) +
      (urgent.length ? `<div class="urgent" role="note"><svg aria-hidden="true"><use href="#i-warn"/></svg><div><b>${urgent.length} urgent ${pl(urgent.length, 'item is', 'items are')} overdue.</b> ${esc(urgent[0].title)} on <span class="mono">${esc(urgent[0].asset)}</span>.</div><button class="btn btn-white btn-sm" type="button" data-open="${urgent[0].id}">Review it</button></div>` : '') +
      nextStepsSection(acts) +
      `<div class="work-grid cols-${cards.length}">${cards.join('')}</div>
      <section class="block" aria-labelledby="cp-h"><div class="block-head"><h2 id="cp-h">Compliance</h2>${wi('1.8')}</div>
        <div class="sentences">
          <div class="sentence"><p><b class="big">${R.webPct}%</b> of your ${fmt(R.total)} domains are fully web-compliant. ${delta(R.webPct, R.webPrev)}. The target is 90%.</p>${meter(R.webPct, 90, 'Fully web-compliant')}</div>
          <div class="sentence"><p><b class="big">${R.mailPct}%</b> are fully email-compliant. ${delta(R.mailPct, R.mailPrev)}. The target is 90%.</p>${meter(R.mailPct, 90, 'Fully email-compliant')}</div>
        </div><a class="card-link" href="#op-compliance">See the compliance roadmap</a></section>
      <section class="block" aria-labelledby="nw-h"><div class="block-head"><h2 id="nw-h">New since your last visit</h2><span class="muted">${esc(lastVisit)}</span></div>
        <ul class="news">
          ${newF.length ? `<li>${pill('st-fail', 'i-warn', 'New')}<span>${newF.length} new ${pl(newF.length, 'finding')}${crit ? `, including ${crit} critical` : ''}.</span><a href="#op-exposures" data-quick="new">See them</a></li>` : ''}
          ${cands ? `<li>${pill('st-info', 'i-search', 'Discovery')}<span>${cands} new ${pl(cands, 'name')} found that may belong to you.</span><a href="#op-assets?section=candidates">Review ${pl(cands, 'it', 'them')}</a></li>` : ''}
          ${ch.filter((c) => c.kind === 'action' || c.kind === 'good').slice(0, 2).map((c) => `<li>${pill(...CHANGE_KIND[c.kind])}<span>${esc(c.text)}: <span class="mono">${esc(c.asset)}</span>. ${techMono(c.tech)}</span></li>`).join('')}
        </ul></section>
      <nav class="links-row" aria-label="More about this department">
        <a href="#op-validation">Scan health: every scan ran on schedule. Last scan 30 Nov at 20:08. ${wi('0.9')}</a>
        <a href="#op-changes">Recent changes (${ch.length})</a>
        <a href="#op-assets" data-watched="1">Watched domains (${watched})</a>
      </nav>`;
  }

  // ───────── Operator · Exposures (the work list) ─────────
  // Quick views and built-in saved views (0.8). User-saved views come in 5.4.
  const QUICK = [['open', 'All open'], ['mine', 'Assigned to me'], ['team', 'My team'], ['none', 'No owner yet'], ['due7', 'Due within 7 days']];
  const PRESETS = [
    ['critkev', 'Critical or known exploited', (e) => (e.sev === 'critical' || e.kev) && isOpen(e), '3.1'],
    ['new', 'New since your last visit', (e) => e.isNew && isOpen(e), '1.1'],
    ['overdue', 'Overdue', (e) => isOpen(e) && e.dueDays < 0, '4.2'],
    ['dnshyg', 'DNS hygiene', (e) => ['dns5', 'dns6', 'dns7', 'dns8', 'dns9'].includes(e.gtag) && isOpen(e), '2.15'],
    ['purge', 'Past the 24-hour removal limit', (e) => !!e.purgeOverdue && isOpen(e), '2.16'],
    ['lookalike', 'Lookalike domains', (e) => ['dns2', 'dns3'].includes(e.gtag), '2.7'],
    ['mgmt', 'Exposed management services', (e) => e.gtag === 'sys1', '2.10'],
    ['deprecated', 'Retired GC technology', (e) => e.gtag === 'atr1', '0.15'],
    ['h1', 'Researcher reports (HackerOne)', (e) => e.src === 'HackerOne' && isOpen(e), '4.5'],
    ['restricted', 'Restricted types', isRestricted, '2.9'],
    ['accepted', 'Accepted risks', (e) => e.status === 'Accepted', '4.3'],
    ['tbs', 'Pending TBS review', (e) => e.tbs === 'pending', '1.3'],
    ['fp', 'False positives', (e) => e.status === 'False positive', '1.1'],
  ];
  // Lean columns (C2): finding, asset, severity, status, owner, due. The rest are optional, behind "Columns".
  const EXP_OPT = [['risk', 'Risk score'], ['cat', 'Category'], ['src', 'Source'], ['intel', 'KEV and EPSS'], ['first', 'First seen'], ['last', 'Last seen'], ['tag', 'Tag ID']];
  const COL_KEY = 'tracker-mock-v2-cols-';
  const loadCols = (k) => new Set((store.get(COL_KEY + k) || '').split(',').filter(Boolean));
  const colPrefs = { exp: loadCols('exp'), dom: loadCols('dom'), dept: loadCols('dept') };
  const saveCols = (k) => store.set(COL_KEY + k, [...colPrefs[k]].join(','));
  function columnsControl(k, opts, label = 'Columns') {
    return `<details class="colpick" data-cols="${k}"><summary class="btn btn-white btn-sm"><svg aria-hidden="true"><use href="#i-columns"/></svg>${label}${colPrefs[k].size ? ` <span class="count-pill">${colPrefs[k].size}</span>` : ''}</summary>
      <fieldset><legend>Show more columns</legend>${opts.map(([v, l]) => `<label><input type="checkbox" data-col="${v}" ${colPrefs[k].has(v) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}
      <p class="note">The default columns are what most people need to decide and act.</p></fieldset></details>`;
  }
  const xstate = { quick: 'open', preset: '', team: '', group: null, gtag: null, cat: 'all', sev: new Set(), src: '', reach: '', kev: false, sort: 'risk', q: '', selected: new Set(), cursor: -1 };
  function resetExposureFilters() { Object.assign(xstate, { quick: 'open', preset: '', team: '', group: null, gtag: null, cat: 'all', src: '', reach: '', kev: false, q: '', cursor: -1 }); xstate.sev = new Set(); xstate.selected = new Set(); }
  function visibleRows() {
    let rows = scopedFindings();
    const me = myName(), teams = myTeams(), pr = PRESETS.find((v) => v[0] === xstate.preset);
    if (pr) rows = rows.filter(pr[2]);
    else {
      if (xstate.quick === 'open' || xstate.quick === 'due7' || xstate.quick === 'none') rows = rows.filter(isOpen);
      if (xstate.quick === 'mine') rows = rows.filter((e) => isOpen(e) && e.as && e.as.user === me);
      if (xstate.quick === 'team') rows = rows.filter((e) => isOpen(e) && e.as && teams.includes(e.as.team));
      if (xstate.quick === 'none') rows = rows.filter((e) => !e.as || (!e.as.team && !e.as.user));
      if (xstate.quick === 'due7') rows = rows.filter((e) => e.dueDays != null && e.dueDays <= 7);
      if (xstate.quick === 'new') rows = rows.filter((e) => e.isNew && isOpen(e));
    }
    if (xstate.team) rows = rows.filter((e) => (xstate.team === '-' ? !(e.as && e.as.team) : e.as && e.as.team === xstate.team));
    if (xstate.group) rows = rows.filter((e) => groupKey(e) === xstate.group);
    if (xstate.gtag) rows = rows.filter((e) => e.gtag === xstate.gtag);
    if (xstate.cat !== 'all') rows = rows.filter((e) => e.cat === xstate.cat);
    if (xstate.sev.size) rows = rows.filter((e) => xstate.sev.has(e.sev));
    if (xstate.src) rows = rows.filter((e) => e.src === xstate.src);
    if (xstate.kev) rows = rows.filter((e) => e.kev);
    if (xstate.reach) rows = rows.filter((e) => (domainByName[e.asset] || { reach: 'public' }).reach === xstate.reach);
    const q = (xstate.q || '').toLowerCase();
    if (q) rows = rows.filter((e) => (e.title + e.tech + e.asset + e.id + (e.sub || '') + e.gtag + ownerText(e.as)).toLowerCase().includes(q));
    if (xstate.sort === 'risk') rows.sort((a, b) => b.risk - a.risk);
    if (xstate.sort === 'due') rows.sort((a, b) => (a.dueDays ?? 999) - (b.dueDays ?? 999) || b.risk - a.risk);
    if (xstate.sort === 'sev') rows.sort((a, b) => SEV_ORDER.indexOf(a.sev) - SEV_ORDER.indexOf(b.sev) || b.risk - a.risk);
    return rows;
  }
  function viewOpExposures(scope) {
    const F = scopedFindings(), open = F.filter(isOpen), teams = myTeams();
    const overdue = open.filter((e) => e.dueDays < 0).length, week = open.filter((e) => e.dueDays != null && e.dueDays >= 0 && e.dueDays <= 7).length, tbs = F.filter((e) => e.tbs === 'pending').length;
    const quick = QUICK.filter(([k]) => (k === 'team' ? teams.length > 0 : k === 'mine' ? !!myName() : true));
    const grp = xstate.group ? groupActions(F).find((a) => a.key === xstate.group) : null;
    return crumbs('Operator', esc(scope), 'Exposures') +
      pageHead('Exposures', `Everything that needs fixing on your domains, most urgent first. ${open.length} open: ${overdue} overdue and ${week} due this week.${tbs ? ` ${tbs} ${pl(tbs, 'decision is', 'decisions are')} waiting for TBS review.` : ''} ${wi('1.1')}`,
        `<button class="btn btn-white" type="button" data-toast="Exported this list to CSV. Restricted findings are left out unless the receiving system is approved (mockup).">Export</button>`) +
      `<div class="worklist-panel panel">
        <div class="toolbar">
          <div class="seg" role="group" aria-label="Show">${quick.map(([k, l]) => `<button type="button" data-quick="${k}" aria-pressed="${!xstate.preset && xstate.quick === k}">${l}</button>`).join('')}</div>
          <div class="toolbar-right">
            <label class="quiet-select"><span>View</span><select id="x-preset"><option value="">Choose a saved view</option>${PRESETS.map(([k, l]) => `<option value="${k}" ${xstate.preset === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>${wi('0.8')}
            ${columnsControl('exp', EXP_OPT)}
          </div>
        </div>
        <div class="toolbar toolbar-sub">
          <label class="field-inline"><span class="sr-only">Filter this list</span><svg aria-hidden="true"><use href="#i-search"/></svg><input id="x-q" type="search" placeholder="Filter by finding, domain or owner" value="${esc(xstate.q)}"></label>
          ${teamsOn() ? `<label class="quiet-select"><span>Team</span><select id="x-team"><option value="">Any team</option>${scopeTeams().map((tm) => `<option ${xstate.team === tm.name ? 'selected' : ''}>${esc(tm.name)}</option>`).join('')}<option value="-" ${xstate.team === '-' ? 'selected' : ''}>Not assigned to a team</option></select></label>${wi('1.11')}` : ''}
          <label class="quiet-select"><span>Type</span><select id="x-cat"><option value="all">All types</option><option value="gc" ${xstate.cat === 'gc' ? 'selected' : ''}>GC compliance</option><option value="threat" ${xstate.cat === 'threat' ? 'selected' : ''}>Threat exposure</option></select></label>
          <label class="quiet-select"><span>Sort</span><select id="x-sort"><option value="risk" ${xstate.sort === 'risk' ? 'selected' : ''}>Most urgent first</option><option value="due" ${xstate.sort === 'due' ? 'selected' : ''}>Due date</option><option value="sev" ${xstate.sort === 'sev' ? 'selected' : ''}>Severity</option></select></label>
          <details class="morefilters"><summary class="btn btn-white btn-sm">More filters</summary><div class="morefilters-body">
            <div class="chips" role="group" aria-label="Severity">${SEV_ORDER.map((s) => `<button class="chip" type="button" data-sev="${s}" aria-pressed="${xstate.sev.has(s)}">${SEV[s]}</button>`).join('')}</div>
            <label class="quiet-select"><span>Source</span><select id="x-src"><option value="">Any source</option>${[...new Set(F.map((e) => e.src))].map((s) => `<option ${xstate.src === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}<option disabled>Reported by CCCS or SSC (planned, needs an agreement)</option></select></label>${wi('2.11')}
            <label class="quiet-select"><span>Reach</span><select id="x-reach"><option value="">Public and internal</option><option value="public" ${xstate.reach === 'public' ? 'selected' : ''}>Public only</option><option value="internal" ${xstate.reach === 'internal' ? 'selected' : ''}>Internal only</option></select></label>${wi('1.2')}
            <label class="switch"><input type="checkbox" id="x-kev" ${xstate.kev ? 'checked' : ''}> Known exploited only (KEV)</label>
          </div></details>
        </div>
        ${grp || xstate.gtag ? `<div class="active-filter">Showing one fix: <b>${esc(grp ? grp.title : (GUIDANCE[xstate.gtag] || {}).plain || xstate.gtag)}</b> <button class="btn btn-white btn-sm" type="button" id="x-clear-group">Show everything</button></div>` : ''}
        <p class="list-summary" id="x-summary" aria-live="polite"></p>
        <div class="tbl-wrap"><table id="exp-table"><caption class="sr-only">Exposures</caption><thead id="exp-head"></thead><tbody id="exp-body"></tbody></table></div>
        <div class="bulkbar mutating" id="bulkbar" hidden>
          <strong id="bulk-count">0 selected</strong>
          <button class="btn btn-white btn-sm" type="button" data-bulk-assign>Assign</button><button class="btn btn-white btn-sm" type="button" data-toast="Change status: pick In progress, Accepted (needs a risk authority) or False positive (org admins). Mockup.">Change status</button>
          <details class="menu"><summary class="btn btn-white btn-sm">More</summary><div class="menu-body">
            <button type="button" data-toast="Acceptance request sent to a risk authority (mockup).">Request acceptance ${wi('4.3')}</button><button type="button" data-toast="Ticket opened in ServiceNow (mockup).">Open a ticket ${wi('4.4')}</button>
            <button type="button" data-toast="Rescan requested for the selected findings (mockup).">Ask Tracker to check again ${wi('0.5')}</button><button type="button" data-toast="Record validation opens the evidence form (mockup).">Record validation ${wi('4.1')}</button></div></details>
        </div>
      </div>
      <details class="shortcuts"><summary>Keyboard shortcuts for working through the list</summary><p><span class="kbd">j</span> and <span class="kbd">k</span> move between rows, <span class="kbd">x</span> selects, <span class="kbd">a</span> assigns, <span class="kbd">e</span> opens, <span class="kbd">/</span> filters.</p></details>
      <p class="note interim">Until the new findings model ships, ${wi('1.1')} each domain page keeps today's <span class="mono">AdditionalFindingsList</span> (#7815) from the <span class="mono">additional-findings</span> API. This list replaces it.</p>`;
  }
  function renderExposures() {
    const body = $('#exp-body'); if (!body) return;
    const rows = visibleRows(), cols = colPrefs.exp, has = (k) => cols.has(k);
    const opt = EXP_OPT.filter(([k]) => has(k));
    $('#exp-head').innerHTML = `<tr><th class="mutating sel-col"><input type="checkbox" id="sel-all" aria-label="Select all shown"></th><th>Finding</th><th>Asset</th><th>Severity</th><th>Status</th><th>Owner</th><th>Due</th>${opt.map(([, l]) => `<th>${l}</th>`).join('')}</tr>`;
    const cell = { risk: (e) => riskCell(e.risk), cat: (e) => catBadge(e.cat), src: (e) => esc(e.src), intel: (e) => intel(e), first: (e) => esc(e.first), last: (e) => esc(e.last || '30 Nov'), tag: (e) => `<span class="mono">${esc(e.gtag)}</span>` };
    body.innerHTML = rows.length ? rows.map((e, i) => `
      <tr class="clickable ${xstate.selected.has(e.id) ? 'selected-row' : ''} ${i === xstate.cursor ? 'kbd-row' : ''}" data-open="${e.id}">
        <td class="mutating sel-col"><input type="checkbox" data-sel="${e.id}" ${xstate.selected.has(e.id) ? 'checked' : ''} aria-label="Select: ${esc(e.title)}"></td>
        <td class="wrap finding-cell"><button type="button" class="linklike" data-open="${e.id}">${esc(e.title)}</button>
          <div class="finding-flags">${restrictedBadge(e)}${tbsPill(e)}${purgeBadge(e)}${techMono(e.gtag)}${tech(esc(e.tech))}</div></td>
        <td class="mono">${esc(e.asset)}</td><td>${sevLabel(e.sev)}</td><td>${statusPill(e.status)}</td><td>${ownerHtml(e.as)}</td><td>${dueHtml(e)}</td>
        ${opt.map(([k]) => `<td>${cell[k](e)}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${7 + opt.length}" class="empty-cell">Nothing matches. <button class="linklike" type="button" id="x-reset">Show all open findings</button></td></tr>`;
    const total = scopedFindings().filter(isOpen).length;
    $('#x-summary').textContent = `Showing ${rows.length} ${pl(rows.length, 'finding')}${rows.length !== total ? ` of ${total} open` : ''}.`;
    $('#bulkbar').hidden = xstate.selected.size === 0;
    $('#bulk-count').textContent = `${xstate.selected.size} selected`;
    const all = $('#sel-all'); if (all) all.checked = rows.length > 0 && rows.every((e) => xstate.selected.has(e.id));
  }
  function bindExposures() {
    const root = $('#view');
    const rer = () => { xstate.cursor = -1; renderExposures(); };
    $$('.seg [data-quick]', root).forEach((b) => b.addEventListener('click', () => { xstate.quick = b.dataset.quick; xstate.preset = ''; $('#x-preset').value = ''; $$('.seg [data-quick]', root).forEach((x) => x.setAttribute('aria-pressed', x === b)); rer(); }));
    $('#x-preset').addEventListener('change', (ev) => { xstate.preset = ev.target.value; $$('.seg [data-quick]', root).forEach((x) => x.setAttribute('aria-pressed', !xstate.preset && x.dataset.quick === xstate.quick)); rer(); });
    const sel = (id, key) => { const el = $(id); if (el) el.addEventListener('change', () => { xstate[key] = el.value; rer(); }); };
    sel('#x-team', 'team'); sel('#x-cat', 'cat'); sel('#x-sort', 'sort'); sel('#x-src', 'src'); sel('#x-reach', 'reach');
    $('#x-kev').addEventListener('change', (ev) => { xstate.kev = ev.target.checked; rer(); });
    $('#x-q').addEventListener('input', (ev) => { xstate.q = ev.target.value; rer(); });
    $$('[data-sev]', root).forEach((b) => b.addEventListener('click', () => { const on = !xstate.sev.has(b.dataset.sev); on ? xstate.sev.add(b.dataset.sev) : xstate.sev.delete(b.dataset.sev); b.setAttribute('aria-pressed', on); rer(); }));
    const clr = $('#x-clear-group'); if (clr) clr.addEventListener('click', () => { xstate.group = null; xstate.gtag = null; render(); });
    $('#exp-body').addEventListener('change', (ev) => { const id = ev.target.dataset.sel; if (!id) return; ev.target.checked ? xstate.selected.add(id) : xstate.selected.delete(id); renderExposures(); });
    $('#exp-head').addEventListener('change', (ev) => { if (ev.target.id !== 'sel-all') return; visibleRows().forEach((e) => (ev.target.checked ? xstate.selected.add(e.id) : xstate.selected.delete(e.id))); renderExposures(); });
    $('#exp-body').addEventListener('click', (ev) => { if (ev.target.id === 'x-reset') { resetExposureFilters(); render(); } });
    bindColumns('exp', renderExposures);
    renderExposures();
  }
  function bindColumns(k, rerender) {
    const box = $(`[data-cols="${k}"]`); if (!box) return;
    box.addEventListener('change', (ev) => {
      const c = ev.target.dataset.col; if (!c) return;
      ev.target.checked ? colPrefs[k].add(c) : colPrefs[k].delete(c); saveCols(k);
      const cnt = $('summary .count-pill', box); const n = colPrefs[k].size;
      if (cnt) { if (n) cnt.textContent = n; else cnt.remove(); } else if (n) $('summary', box).insertAdjacentHTML('beforeend', ` <span class="count-pill">${n}</span>`);
      rerender();
    });
  }


  // A chart only where it answers a question (B3): question as heading, a one-line reading, and a table alternative.
  function chartBlock(id, question, reading, chartHtml, tableHtml, { w = '', level = 'h2' } = {}) {
    return `<section class="qa" aria-labelledby="${id}-q"><div class="qa-head"><${level} id="${id}-q">${question}</${level}>${w}
      <button class="btn btn-white btn-sm" type="button" data-chart-toggle="${id}" aria-controls="${id}-chart ${id}-table">View as table</button></div>
      <p class="reading">${reading}</p><div id="${id}-chart" class="qa-chart">${chartHtml}</div><div id="${id}-table" class="qa-table" hidden>${tableHtml}</div></section>`;
  }
  function stepper(steps, help, techHelp, counts, total, cur) {
    return `<ol class="stepper">${steps.map((s, i) => `<li class="step ${i === steps.length - 1 ? 'final' : ''} ${cur != null && i < cur ? 'reached' : ''} ${cur === i ? 'current' : ''}">
      <span class="n">Step ${i + 1} · ${s}${cur === i ? ' <span class="you">You are here</span>' : ''}</span>
      ${counts ? `<span class="v">${pct(counts[i], total)}%</span><span class="d">${fmt(counts[i])} ${pl(counts[i], 'domain')}</span>` : ''}
      <span class="d">${help[i]}</span>${techMono(techHelp[i])}</li>`).join('')}</ol>`;
  }
  // Grouped actions as a list without its own heading (for pages that already have one).
  function nsList(acts, { limit = 5, id = 'nsl', card = actionCard } = {}) {
    if (!acts.length) return '<p class="empty">Nothing to fix here right now.</p>';
    const [shown, rest] = splitActs(acts, limit), more = rest.length;
    return `<ol class="ns-list">${shown.map(card).join('')}</ol>${more > 0 ? `<ol class="ns-list" id="${id}-more" start="${shown.length + 1}" hidden>${rest.map((a, i) => card(a, i + shown.length)).join('')}</ol>
      <button class="btn btn-white" type="button" data-more="${id}-more" aria-expanded="false" aria-controls="${id}-more">Show ${more} more ${pl(more, 'action')}</button>` : ''}`;
  }
  const sampleNote = (R) => (R.sample ? `<p class="note">Step counts cover all ${fmt(R.total)} domains. The fixes listed use this mockup's sample of Health Canada domains.</p>` : '');

  // ───────── Operator · Compliance ─────────
  const CTL_KEY = { HTTPS: 'https', HSTS: 'hsts', 'TLS protocols': 'tls', 'Security headers': 'hdr', 'security.txt': 'securityTxt', 'Deprecated technology': 'atr', SPF: 'spf', DKIM: 'dkim', DMARC: 'dmarc', DNSSEC: 'dnssec', 'DNS hygiene': 'hygiene' };
  function controlRates() {
    if (orgKeys().includes('HC')) return controls;
    const D = scopedDomains();
    return controls.map(([nm, , tags, w]) => { const k = CTL_KEY[nm]; const pass = k ? D.filter((d) => (k === 'dnssec' ? d.ctl.dnssec === 'pass' : d.ctl[k] !== 'fail')).length : D.length; return [nm, +pct(pass, D.length), tags, w]; });
  }
  function roadmapPane(road, R, acts) {
    const web = road === 'web', steps = web ? WEB_STEPS : MAIL_STEPS;
    const blockers = [1, 2, 3].map((k) => [k, acts.filter((a) => a.g.road === road && a.g.step === k)]);
    return stepper(steps, web ? WEB_STEP_HELP : MAIL_STEP_HELP, web ? WEB_STEP_TECH : MAIL_STEP_TECH, web ? R.web : R.mail, R.total) +
      `<h3 class="sub-h">What moves domains up a step</h3><ul class="reach-list">${blockers.map(([k, list]) => `<li><span class="badge">To reach ${steps[k]}</span><div>${list.length ? list.map((a) => `<div class="reach-row"><span>${esc(a.title)}</span> ${groupTech(a)} <a href="#op-exposures" data-group="${esc(a.key)}">Review</a></div>`).join('')
        : !web && k === 3 ? '<div class="reach-row"><span>Change the DMARC policy from monitoring (p=none) to quarantine or reject.</span> <span class="muted">This raises no finding; check the email report first.</span> <a href="#op-dmarc">Email report</a></div>' : '<div class="muted">Nothing blocks this step in the sample.</div>'}</div></li>`).join('')}</ul>${sampleNote(R)}`;
  }
  function nextFor(d) {
    const fs = exposures.filter((e) => e.asset === d.name && isOpen(e) && GUIDANCE[e.gtag] && GUIDANCE[e.gtag].road).sort((a, b) => (GUIDANCE[a.gtag].road === 'web' ? 0 : 4) + GUIDANCE[a.gtag].step - ((GUIDANCE[b.gtag].road === 'web' ? 0 : 4) + GUIDANCE[b.gtag].step));
    return fs.length ? fs : [];
  }
  function viewOpCompliance(scope) {
    const R = orgRoll(), F = scopedFindings(), acts = groupActions(F).filter((a) => a.cat === 'gc'), D = scopedDomains();
    return crumbs('Operator', esc(scope), 'Compliance') +
      pageHead('Compliance', `How close your domains are to full web and email compliance, and what moves them forward. ${wi('1.8')}`,
        `<label class="quiet-select"><span>Domains</span><select><option>Public and internal</option><option>Public only</option><option>Internal only</option></select></label>${wi('1.2')}`) +
      `<div class="sentences lead-sentences">
        <div class="sentence"><p><b class="big">${R.webPct}%</b> of domains are fully web-compliant. ${delta(R.webPct, R.webPrev)}. The target is 90%.</p>${meter(R.webPct, 90, 'Fully web-compliant')}</div>
        <div class="sentence"><p><b class="big">${R.mailPct}%</b> are fully email-compliant. ${delta(R.mailPct, R.mailPrev)}. The target is 90%.</p>${meter(R.mailPct, 90, 'Fully email-compliant')}</div>
      </div>
      <p class="note">Worked out from open GC compliance findings. A false positive or accepted risk changes these numbers only after TBS review. ${wi('1.3')}</p>` +
      sectionLayout('compliance', [
        { id: 'fix', title: 'What to fix first', count: acts.length, render: () => `<p class="block-lede">GC compliance fixes only, grouped by fix. Threat exposures are on the Overview and in Exposures.</p>${orderNote()}${nsList(acts, { limit: 5, id: 'cfix' })}` },
        { id: 'web', title: 'Web roadmap', wi: '1.8', render: () => roadmapPane('web', R, acts) },
        { id: 'email', title: 'Email roadmap', wi: '1.4', render: () => roadmapPane('mail', R, acts) },
        { id: 'furthest', title: 'Furthest from full compliance', wi: '1.8', render: () => table(['Domain', 'Web', 'Email', 'Next step', 'Owner'], D.filter((d) => (d.web != null && d.web < 3) || d.mail < 3).sort((a, b) => ((a.web ?? 3) + a.mail) - ((b.web ?? 3) + b.mail)).slice(0, 8).map((d) => {
          const n = nextFor(d)[0], g = n && GUIDANCE[n.gtag];
          return `<tr><td>${domainLink(d.name)}</td><td>${stepCell(WEB_STEPS, d.web)}</td><td>${stepCell(MAIL_STEPS, d.mail)}</td><td class="wrap">${g ? `${esc(g.plain)} (${esc(g.std)}) ${techMono(n.gtag)}` : '<span class="muted">Change the email policy from p=none</span>'}</td><td>${ownerHtml(d.owner)}</td></tr>`;
        })) },
        { id: 'controls', title: 'Check by check', wi: '1.4', render: () => table(['Check', '>Passing', '', '~Guidance tags (B7)'], controlRates().map(([nm, v, tags, w]) =>
          `<tr><td>${esc(CONTROL_PLAIN[nm] || nm)} ${wi(w)}</td><td class="r num">${v.toFixed(1)}%</td><td class="bar-cell"><span class="progress"><span style="width:${v}%"></span></span> <a href="#op-exposures" data-gtag="${tags[0]}">Failing domains</a></td><td class="tech-col mono mini wrap">${tags.join(' · ')}</td></tr>`)) +
          `<p class="note">These pass rates explain the two headline measures. Only required checks count toward the policy verdict. ${wi('3.4')} A new check counts from its start date.</p>` },
        { id: 'recommended', title: 'Recommended practices', wi: '1.8', render: () => table(['Practice', '>Passing', '~Tag', '~Clause'], recPractices.map(([nm, tags, clause, v, w]) =>
          `<tr><td>${esc(nm)} ${wi(w)}</td><td class="r num">${v.toFixed(1)}%</td><td class="tech-col mono mini">${tags.join(' · ')}</td><td class="tech-col mono mini">${esc(clause)}</td></tr>`)) +
          '<p class="note">Recommended practices show here but never fail a department\'s policy verdict. Informational checks (CAA, TLS-RPT, BIMI) raise no finding.</p>' },
      ]);
  }

  // ───────── Operator · Assets ─────────
  let assetTab = 'domains';
  const astate = { q: '', team: '', reach: '', show: 'all', selected: new Set() };
  const DOM_OPT = [['risk', 'Risk score'], ['state', 'Asset state'], ['tags', 'Tags'], ['crit', 'Criticality'], ['scan', 'Last scan']];
  const derivedIn = (k) => derived[k].rows.filter((r) => r[3].some(([dn]) => inScope(domainByName[dn] || { org: 'HC' })));
  function viewOpAssets(scope) {
    const D = scopedDomains(), C = candidates.filter(candIn);
    return crumbs('Operator', esc(scope), 'Assets') +
      pageHead('Assets', `Every domain Tracker checks for you, and new names that may be yours. Related assets, such as IP addresses and certificates, come from these domains. ${wi('1.1')}`,
        '<button class="btn btn-white" type="button" data-toast="Exported the domain list to CSV (mockup).">Export</button>') +
      sectionLayout('assets', [
        { id: 'domains', title: 'Domains', count: D.length, wi: '1.1', render: domainsPane, after: bindDomains },
        { id: 'candidates', title: 'New names to review', count: C.length, wi: '2.1', render: candidatesPane },
        ...Object.entries(derived).map(([k, v]) => ({ id: k, title: v.label, count: derivedIn(k).length, wi: v.wi, group: 'Related assets', render: () => derivedPane(k) })),
      ]);
  }
  function domainRows() {
    let rows = scopedDomains();
    if (astate.team) rows = rows.filter((d) => d.owner && d.owner.team === astate.team);
    if (astate.reach) rows = rows.filter((d) => d.reach === astate.reach);
    if (astate.show === 'gap') rows = rows.filter((d) => (d.web != null && d.web < 3) || d.mail < 3);
    if (astate.show === 'watched') rows = rows.filter((d) => d.watched);
    if (astate.show === 'none') rows = rows.filter((d) => !d.owner);
    const q = astate.q.toLowerCase();
    if (q) rows = rows.filter((d) => (d.name + ownerText(d.owner)).toLowerCase().includes(q));
    return rows;
  }
  function domainsPane() {
    return `<div class="worklist-panel panel">
      <div class="toolbar toolbar-sub">
        <label class="field-inline"><span class="sr-only">Filter domains</span><svg aria-hidden="true"><use href="#i-search"/></svg><input id="d-q" type="search" placeholder="Filter by domain or owner" value="${esc(astate.q)}"></label>
        <label class="quiet-select"><span>Show</span><select id="d-show"><option value="all">All domains</option><option value="gap" ${astate.show === 'gap' ? 'selected' : ''}>Not fully compliant</option><option value="watched" ${astate.show === 'watched' ? 'selected' : ''}>Watched</option><option value="none" ${astate.show === 'none' ? 'selected' : ''}>No owner yet</option></select></label>
        ${teamsOn() ? `<label class="quiet-select"><span>Team</span><select id="d-team"><option value="">Any team</option>${scopeTeams().map((tm) => `<option ${astate.team === tm.name ? 'selected' : ''}>${esc(tm.name)}</option>`).join('')}</select></label>${wi('1.11')}` : ''}
        <label class="quiet-select"><span>Reach</span><select id="d-reach"><option value="">Public and internal</option><option value="public" ${astate.reach === 'public' ? 'selected' : ''}>Public only</option><option value="internal" ${astate.reach === 'internal' ? 'selected' : ''}>Internal only</option></select></label>${wi('1.2')}
        <span class="toolbar-right">${columnsControl('dom', DOM_OPT)}</span>
      </div>
      <p class="list-summary" id="d-summary" aria-live="polite"></p>
      <div class="tbl-wrap"><table id="dom-table"><caption class="sr-only">Domains</caption><thead id="dom-head"></thead><tbody id="dom-body"></tbody></table></div>
      <div class="bulkbar mutating" id="dom-bulk" hidden><strong id="dom-count">0 selected</strong><button class="btn btn-white btn-sm" type="button" data-bulk-owner>Set owner</button>
        <details class="menu"><summary class="btn btn-white btn-sm">More</summary><div class="menu-body"><button type="button" data-toast="Set criticality for the selected domains (mockup).">Set criticality</button><button type="button" data-toast="Public or internal override sent for TBS review (mockup).">Set public or internal</button><button type="button" data-toast="Add a tag from the shared catalogue (mockup).">Add a tag</button><button type="button" data-toast="Change asset state (mockup).">Change asset state</button></div></details></div>
      ${orgKeys().includes('HC') ? '<p class="note">This mockup lists a sample of Health Canada\'s 1,284 domains.</p>' : ''}
    </div>`;
  }
  function renderDomains() {
    const body = $('#dom-body'); if (!body) return;
    const rows = domainRows(), opt = DOM_OPT.filter(([k]) => colPrefs.dom.has(k));
    const openCount = (d) => exposures.filter((e) => e.asset === d.name && isOpen(e)).length;
    const cell = { risk: (d) => riskCell(d.risk), state: (d) => `<span class="mini">${d.state.join(' · ')}</span>`, tags: (d) => `<div class="tagwrap">${tagsGrouped(d.tags)}</div>`, crit: (d) => `Tier ${d.crit}`, scan: (d) => `<span class="muted num">${d.scan}</span>` };
    $('#dom-head').innerHTML = `<tr><th class="mutating sel-col"><input type="checkbox" id="dom-all" aria-label="Select all shown"></th><th>Domain</th><th>Web compliance</th><th>Email compliance</th><th class="r">Open findings</th><th>Owner</th><th>Public or internal</th>${opt.map(([, l]) => `<th>${l}</th>`).join('')}</tr>`;
    body.innerHTML = rows.map((d) => { const n = openCount(d); return `<tr class="${astate.selected.has(d.name) ? 'selected-row' : ''}">
      <td class="mutating sel-col"><input type="checkbox" data-dsel="${esc(d.name)}" ${astate.selected.has(d.name) ? 'checked' : ''} aria-label="Select ${esc(d.name)}"></td><td>${domainLink(d.name)}</td>
      <td>${stepCell(WEB_STEPS, d.web)}</td><td>${stepCell(MAIL_STEPS, d.mail)}</td><td class="r num">${n ? `<a href="#op-asset" data-asset="${esc(d.name)}" data-tab="exposures">${n}</a>` : '<span class="muted">0</span>'}</td>
      <td>${ownerHtml(d.owner)}</td><td>${reachPill(d.reach)}</td>${opt.map(([k]) => `<td>${cell[k](d)}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${7 + opt.length}" class="empty-cell">No domains match.</td></tr>`;
    $('#d-summary').textContent = `Showing ${rows.length} of ${scopedDomains().length} domains.`;
    $('#dom-bulk').hidden = astate.selected.size === 0; $('#dom-count').textContent = `${astate.selected.size} selected`;
  }
  function bindDomains() {
    const on = (id, key) => { const el = $(id); if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', () => { astate[key] = el.value; renderDomains(); }); };
    on('#d-q', 'q'); on('#d-show', 'show'); on('#d-team', 'team'); on('#d-reach', 'reach');
    $('#dom-body').addEventListener('change', (ev) => { const n = ev.target.dataset.dsel; if (!n) return; ev.target.checked ? astate.selected.add(n) : astate.selected.delete(n); renderDomains(); });
    $('#dom-head').addEventListener('change', (ev) => { if (ev.target.id !== 'dom-all') return; domainRows().forEach((d) => (ev.target.checked ? astate.selected.add(d.name) : astate.selected.delete(d.name))); renderDomains(); });
    bindColumns('dom', renderDomains);
    renderDomains();
  }
  function candidatesPane() {
    const C = candidates.filter(candIn);
    return `<div class="panel"><div class="panel-head"><h2>New names to review</h2>${wi('2.1')}${wi('2.2')}<div class="right"><span class="muted mini">Weekly discovery last ran Sunday 29 Nov. Next run Sunday 6 Dec.</span>
        <button class="btn btn-white btn-sm orgadmin-only mutating" type="button" data-toast="Discovery queued. Each organization can run it once a week on demand (mockup).">Run discovery now</button></div></div>
      <p class="panel-body block-lede">Tracker found these names and thinks they may belong to you. Add the ones that are yours so Tracker checks them every day.</p>
      ${table(['Name', 'How Tracker found it', 'Is it live?', 'Found', '~Evidence', '<span class="mutating">Decision</span>'], C.map(([n, , how, ev, ago, live, liveTech]) =>
        `<tr><td class="mono">${esc(n)}</td><td>${esc(how)}</td><td>${esc(live)} ${techMono(liveTech)}</td><td class="muted">${esc(ago)}</td><td class="tech-col mini mono wrap">${esc(ev)}</td>
        <td class="mutating"><button class="btn btn-primary btn-sm" type="button" data-toast="${esc(n)} added. Tracker checks it from tonight (mockup).">It's ours</button> <button class="btn btn-white btn-sm" type="button" data-toast="Recorded as a supplier's service that you depend on (mockup).">A supplier's</button> <button class="btn btn-white btn-sm" type="button" data-toast="Rejected. Tracker won't suggest it again (mockup).">Not ours</button></td></tr>`), 'Nothing new to review.')}</div>`;
  }
  const DSTATUS = { public: null, internal: null, expiring: ['st-warn', 'i-warn', 'Expires soon'], valid: ['st-pass', 'i-check', 'Valid'], untrusted: ['st-fail', 'i-warn', 'Untrusted authority'], open: ['st-warn', 'i-warn', 'Open to the Internet'],
    'public container': ['st-warn', 'i-warn', 'Anyone can read it'], deprovisioned: ['st-fail', 'i-warn', 'Deleted, still linked'], 'receives email': ['st-fail', 'i-warn', 'Receives email'], parked: ['st-unknown', 'i-circle', 'Parked'], official: ['st-info', 'i-info', 'Official'] };
  const COMP_STATUS = { '8.1.12': ['st-fail', 'i-warn', 'Known exploited flaw'], '8.2.7': ['st-warn', 'i-warn', 'Named in a CCCS alert'], '1.18.0': ['st-warn', 'i-warn', 'Out of support'], 'version unknown': ['st-unknown', 'i-circle', 'Version hidden'] };
  const certPill = (s) => pill(...(DSTATUS[s] || ['st-pass', 'i-check', 'Valid']));
  function derivedStatus(k, r) {
    if (k === 'ip') return reachPill(r[2]);
    if (k === 'component') return pill(...(COMP_STATUS[r[1]] || ['st-pass', 'i-check', 'No known issue']));
    return DSTATUS[r[2]] ? pill(...DSTATUS[r[2]]) : esc(r[2]);
  }
  const linkedList = (src) => `${domainLink(src[0][0])}${src.length > 1 ? ` <span class="muted">and ${src.length - 1} more</span>` : ''}`;
  const ipLink = (ip) => (ipInfo[ip] ? `<a class="rowlink mono" href="#op-ip" data-ip="${esc(ip)}">${esc(ip)}</a>` : `<span class="mono">${esc(ip)}</span>`);
  function derivedPane(k) {
    const d = derived[k], rows = derivedIn(k);
    return `<div class="panel"><div class="panel-head"><h2>${d.label}</h2>${wi(d.wi)}<div class="right muted mini">Found through the domains in the last column ${techMono(`domainAssets(type=${k})`)}</div></div>
      ${table([{ component: 'Product', ip: 'Address', repository: 'Repository' }[k] || d.label.replace(/s$/, ''), d.plainCol, 'Status', 'Domains', '~Relation', '~Detector', '~First seen', '~Last seen'], rows.map(([a, b, , src, det, first, last], i) =>
        `<tr><td class="mono">${k === 'ip' ? ipLink(a) : esc(a)}</td><td>${esc(b)}</td><td>${derivedStatus(k, rows[i])}</td><td>${linkedList(src)}</td><td class="tech-col mono mini">${esc(src[0][1])}</td><td class="tech-col mono mini">${esc(det)}</td><td class="tech-col muted">${first}</td><td class="tech-col muted">${last}</td></tr>`), 'Nothing found yet.')}</div>`;
  }

  // ───────── Operator · Asset detail ─────────
  // Tabs: Overview, Exposures and Compliance roadmap first; the rest sit in a "Technical details" group (C2), closed by default.
  let assetName = 'forms.hc-sc.gc.ca', detailTab = 'overview';
  const DETAIL_TABS = [['overview', 'Overview'], ['exposures', 'Exposures'], ['roadmap', 'Compliance roadmap'],
    ['web', 'Web and TLS', 1], ['email', 'Email and DNS', 1], ['components', 'Components', 1], ['certificates', 'Certificates', 1], ['network', 'Network', 1], ['registration', 'Registration (WHOIS)', 1], ['dmarc', 'DMARC reports', 1], ['history', 'History', 1], ['graph', 'Graph', 1]];
  function assetStatus(d) {
    const open = exposures.filter((e) => e.asset === d.name && isOpen(e)).length, full = (d.web == null || d.web === 3) && d.mail === 3;
    if (!open) return full ? 'Fully compliant. Nothing to fix.' : 'Nothing to fix right now.';
    return `${full ? 'Fully compliant.' : 'Not fully compliant yet.'} ${open} ${pl(open, 'thing')} to fix${full ? ' that don\'t affect the roadmap' : ''}.`;
  }
  function viewOpAsset(scope) {
    const d = domainByName[assetName] || domains[0];
    return crumbs('Operator', esc(scope), '<a href="#op-assets">Assets</a>', `<span class="mono">${esc(d.name)}</span>`) +
      `<div class="page-head"><div><h1 class="mono">${esc(d.name)}</h1><p class="status-line">${esc(assetStatus(d))}</p>
        <div class="hdr-meta"><span>Owner ${ownerHtml(d.owner)} <button class="linklike mutating" type="button" data-assign-domain="${esc(d.name)}">Change</button></span><span>${reachPill(d.reach)} ${wi('1.2')}</span>${d.deprecated ? `<span>${pill('st-warn', 'i-warn', 'Uses retired GC technology')} ${wi('0.15')}</span>` : ''}</div></div>
        <div class="actions"><button class="btn btn-white mutating" type="button" data-toast="Rescan requested. Results usually arrive within 10 minutes (mockup).">Check again now</button><button class="btn btn-white" type="button" aria-pressed="${!!d.watched}" data-watch="${esc(d.name)}">${d.watched ? 'Watching' : 'Watch'}</button>${viewToggle()}</div></div>` +
      sectionLayout('asset', DETAIL_TABS.map(([k, l, grp]) => ({ id: k, title: l, group: grp ? 'Technical details' : undefined, render: () => detailPane(domainByName[assetName] || domains[0], k) })));
  }
  // Domain.nextSteps.actions: the same grouped actions and proposed order as the org list, for one domain.
  function domainImpact(a) {
    const g = a.g, road = g.road === 'web' ? 'web' : 'email';
    if (g.road && a.full) return `Makes this domain fully ${road}-compliant.`;
    if (g.road && a.advance) return `Moves this domain up to the ${(g.road === 'web' ? WEB_STEPS : MAIL_STEPS)[g.step]} step of the ${road} roadmap.`;
    if (g.road) return `Clears a ${road} roadmap check. Other fixes are needed before the domain moves up a step.`;
    return a.cat === 'gc' ? (g.level === 'recommended' ? 'A recommended practice. It doesn\'t change a roadmap step.' : 'Required by GC policy. It doesn\'t change a roadmap step.') : a.kev ? 'Attackers are known to use this flaw.' : 'Lowers risk to this service and the people who use it.';
  }
  function findingStep(a, i) {
    const e = a.items[0], g = GUIDANCE[e.gtag] || {}, ro = readOnly(), none = !e.as || (!e.as.team && !e.as.user);
    const primary = none && !ro ? `<button class="btn btn-primary" type="button" data-assign-finding="${e.id}">Assign</button>` : `<button class="btn btn-primary" type="button" data-open="${e.id}">See how to fix</button>`;
    const secondary = none && !ro ? `<button class="linklike" type="button" data-open="${e.id}">See how to fix</button>` : '';
    return `<li class="ns-item${a.pinned ? ' pinned' : ''}"><span class="ns-rank" aria-hidden="true">${i + 1}</span><div class="ns-main">${pinLabel(a)}<h3 class="ns-title">${esc(e.title)}</h3><p class="ns-why"><b>${esc(g.next || 'Review it.')}</b> ${esc(domainImpact(a))}</p>
      <dl class="ns-meta"><div><dt>Owner</dt><dd>${ownerHtml(e.as)}</dd></div><div><dt>Due</dt><dd>${dueHtml(e)}</dd></div><div><dt>Severity</dt><dd>${sevLabel(e.sev)}</dd></div><div><dt>Status</dt><dd>${statusPill(e.status)}</dd></div></dl>${techMono(e.gtag)}</div>
      <div class="ns-act">${primary}${secondary}</div></li>`;
  }
  function roadSentence(d, road) {
    const web = road === 'web', i = web ? d.web : d.mail, steps = web ? WEB_STEPS : MAIL_STEPS;
    if (i == null) return 'No website answers on this name, so the web roadmap doesn\'t apply.';
    if (i === 3) return `${web ? 'Web' : 'Email'}: fully compliant.`;
    const n = nextFor(d).find((e) => GUIDANCE[e.gtag].road === road && GUIDANCE[e.gtag].step === i + 1), g = n && GUIDANCE[n.gtag];
    return `${web ? 'Web' : 'Email'}: step ${i + 1} of 4 (${steps[i]}). Next: ${g ? `${g.plain.toLowerCase()} (${g.std})` : 'change the policy from monitoring to quarantine or reject'}.`;
  }
  // Mail transport encryption on one domain (2.26), from the same results that raise email3–email8.
  function mailTransport(d) {
    const m = MAIL_TLS[d.name]; if (!m) return null;
    const [hosts, sts, rpt, dane] = m, raised = mailTags(d.name), tags = [...new Set(raised.map(([tg]) => tg))], has = (tg) => tags.includes(tg);
    const summary = has('email3') ? 'Some email to this domain can travel without encryption, because a mail server doesn\'t offer it.'
      : has('email5') ? 'Email to this domain is encrypted, but a mail server\'s certificate has expired, so careful senders may not deliver to it.'
        : has('email4') ? 'Email to this domain is encrypted, but a mail server still accepts old, weak encryption.'
          : has('email8') ? 'Email to this domain is encrypted, but its DANE record doesn\'t match the mail server, so some senders may not deliver to it.'
            : has('email7') ? 'Email to this domain is encrypted, but its policy is still in testing mode, so sending servers don\'t insist on it yet.'
              : has('email6') ? 'Email to this domain is encrypted, but sending servers can\'t insist on it.'
                : 'Email to this domain is encrypted, and sending servers must use encryption.';
    const noTls = hosts.filter((h) => !mxHost(h).starttls).length;
    const observed = `${hosts.length} mail ${pl(hosts.length, 'server')} · STARTTLS ${noTls ? `missing on ${noTls}` : hosts.length === 1 ? 'offered' : 'on all'} · MTA-STS ${sts === 'none' ? 'not published' : sts}${dane !== 'none' ? ` · DANE ${dane === 'match' ? 'matches' : 'doesn\'t match'}` : ''}`;
    return { hosts, sts, rpt, dane, raised, tags, summary, observed, ok: !tags.length };
  }
  function mailTransportBlock(d) {
    const mt = mailTransport(d), head = (status) => `<div class="block-head"><h2 id="mt-h">Email encryption in transit</h2>${status}<span class="badge" title="A recommended practice: shown here, never part of the policy verdict">Recommended</span>${tech('CCCS ITSP.40.062, ITSP.40.065')}${wi('2.26')}</div>`;
    if (!mt) return `<section class="block mail-tls" aria-labelledby="mt-h">${head('')}<p class="reading">This domain doesn't receive email (no mail servers are published), so there's nothing to encrypt in transit.</p></section>`;
    const status = mt.ok ? pill('st-pass', 'i-check', 'Encrypted, senders must encrypt') : mt.tags.includes('email3') ? pill('st-fail', 'i-x', 'Not always encrypted') : pill('st-warn', 'i-warn', 'Encrypted, with gaps');
    const first = GUIDANCE[mt.tags[0]], F = exposures.filter((e) => e.asset === d.name && mt.tags.includes(e.gtag));
    const yes = (on, y, n) => (on ? pill('st-pass', 'i-check', y) : pill('st-fail', 'i-x', n));
    const certPill = (c) => (c[0] === 'valid' ? pill('st-pass', 'i-check', 'Valid') : c[0] === 'expired' ? pill('st-fail', 'i-x', 'Expired') : pill('st-unknown', 'i-circle', 'None'));
    const danePill = mt.dane === 'match' ? pill('st-pass', 'i-check', 'Matches') : mt.dane === 'mismatch' ? pill('st-fail', 'i-x', 'Doesn\'t match') : '<span class="muted">Not published</span>';
    const rows = mt.hosts.map((h) => { const x = mxHost(h), tg = mt.raised.filter(([, hh]) => hh === h).map(([t]) => t).filter((t) => ['email3', 'email4', 'email5', 'email8'].includes(t));
      return `<tr><td class="wrap"><span class="mono">${esc(h)}</span><div class="muted mini">${esc(x.who)}${x.shared ? ` · <b>${esc(x.shared)}</b>` : ''}</div></td><td>${yes(x.starttls, 'Yes', 'No')}</td>
        <td class="mini">${x.tls.length ? x.tls.map((v) => (/1\.[01]$/.test(v) ? `<b>${v} (old)</b>` : v)).join(', ') : '<span class="muted">None</span>'}</td><td class="mini wrap">${esc(x.ciphers)}</td>
        <td>${certPill(x.cert)}<div class="muted mini">${esc(x.cert[1])}</div></td><td>${danePill}</td><td class="mono mini">${tg.join(' · ') || '<span class="muted">None</span>'}</td></tr>`; });
    const stsText = { enforce: 'Enforce: sending servers must encrypt', testing: 'Testing: sending servers only report problems', none: 'Not published' }[mt.sts];
    return `<section class="block mail-tls" aria-labelledby="mt-h">${head(status)}
      <p class="reading">${esc(mt.summary)} ${techMono(mt.tags.join(' · '))}</p>
      ${mt.ok ? '' : `<div class="next-box"><span class="eyebrow">Next step</span><p>${esc(first.next)}</p></div>`}
      ${mt.ok ? '<p>Every mail server offers current encryption with a valid certificate, and a published policy tells sending servers to insist on it.</p>' : `<h3>Why it matters</h3><p>${esc(first.why)}</p>
      <h3>How to fix it</h3><ul class="plain-list">${mt.tags.map((tg) => { const g = GUIDANCE[tg], f = F.find((e) => e.gtag === tg); return `<li><b>${esc(g.plain)}.</b> ${esc(g.fix)} ${f ? `<button type="button" class="linklike" data-open="${f.id}">See the finding</button>` : ''} ${techMono(tg)}</li>`; }).join('')}</ul>`}
      ${mt.hosts.some((h) => mxHost(h).shared) ? '<p class="note">A shared mail server is run for many domains. Its owner fixes it once for all of them, so a finding on it may need to go to SSC or your email provider.</p>' : ''}
      <details class="disclosure"><summary>Mail server details (technical)</summary>
        ${table(['Mail server (MX)', 'Encryption offered (STARTTLS)', 'TLS versions', 'Cipher classes', 'Certificate', 'DANE', 'Tags'], rows)}
        <dl class="kv"><dt>MTA-STS</dt><dd>${esc(stsText)}${mt.sts !== 'none' ? ` <span class="mono mini">_mta-sts.${esc(d.name)} TXT "v=STSv1; id=20261101" · max_age 86400</span>` : ''}</dd>
          <dt>TLS reporting (TLS-RPT)</dt><dd>${mt.rpt ? `Published: reports go to <span class="mono">tls-reports@${esc(ORGS[d.org].apex)}</span>` : 'Not published'} <span class="muted">(for information, raises no finding)</span></dd>
          <dt>Basis</dt><dd>CCCS ITSP.40.062, ITSP.40.065 · recommended (B7)</dd></dl>
        <p class="note">Tracker opens a standard connection to each mail server on port 25 and stops after the encryption handshake. It never sends a message. Shared mail servers are checked once and the result is linked to every domain that uses them. ${techMono('DnsScan.mailTls · mtaSts · tlsRpt · dane')}</p>
      </details></section>`;
  }
  function detailPane(d, tab) {
    const comps = derived.component.rows.filter((r) => r[3].some(([dn]) => dn === d.name));
    const all = exposures.filter((e) => e.asset === d.name), open = all.filter(isOpen).sort((a, b) => (a.dueDays ?? 999) - (b.dueDays ?? 999) || b.risk - a.risk);
    if (tab === 'overview') {
      // One action per finding on a single domain (a fix group rarely has two findings on one name).
      const acts = groupActions(all).flatMap((a) => a.items.map((e) => ({ ...a, items: [e] })));
      return `<section class="block" aria-labelledby="ao-ns"><div class="block-head"><h2 id="ao-ns">Next steps for this domain</h2>${acts.length ? `<span class="count-pill">${acts.length}</span>` : ''}${techMono('Domain.nextSteps.actions')}</div>${acts.length ? `${acts.length > 1 ? orderNote(ORDER_NOTE_DOMAIN) : ''}${nsList(acts, { limit: 4, id: 'ao-more', card: findingStep })}` : '<p class="empty">Nothing to fix right now. Tracker checks again every day.</p>'}</section>
      <section class="block" aria-labelledby="ao-ws"><h2 id="ao-ws">Where it stands</h2><ul class="plain-list"><li>${esc(roadSentence(d, 'web'))}</li><li>${esc(roadSentence(d, 'mail'))}</li></ul></section>
      <section class="block" aria-labelledby="ao-ab"><h2 id="ao-ab">About this domain</h2><dl class="facts">
        <div><dt>Owner</dt><dd>${ownerHtml(d.owner)}</dd></div><div><dt>Public or internal</dt><dd>${reachPill(d.reach)} <span class="muted">${esc(d.reachNote || 'Set by Tracker from DNS')}</span></dd></div>
        <div><dt>Criticality</dt><dd>Tier ${d.crit} of 4</dd></div><div><dt>What it runs</dt><dd>${comps.length ? comps.map((r) => `${esc(r[0])} ${esc(r[1])}`).join(', ') : 'Nothing identified'}</dd></div>
        <div><dt>Last checked</dt><dd>${esc(d.scan)}</dd></div><div><dt>Tags</dt><dd><div class="tagwrap">${tagsGrouped(d.tags)}</div></dd></div></dl></section>`;
    }
    if (tab === 'exposures') return table(['Finding', 'Severity', 'Status', 'Owner', 'Due'], all.map((e) => `<tr class="clickable" data-open="${e.id}"><td class="wrap"><button type="button" class="linklike" data-open="${e.id}">${esc(e.title)}</button><div class="finding-flags">${restrictedBadge(e)}${tbsPill(e)}${purgeBadge(e)}${techMono(e.gtag)}</div></td><td>${sevLabel(e.sev)}</td><td>${statusPill(e.status)}</td><td>${ownerHtml(e.as)}</td><td>${dueHtml(e)}</td></tr>`), 'No findings on this domain.') +
      `<p class="note">Before the new findings model (1.1) ships, this tab is today's <span class="mono">AdditionalFindingsList</span> (#7815). ${wi('1.1')}</p>`;
    if (tab === 'roadmap') {
      const block = (road) => { const web = road === 'web', i = web ? d.web : d.mail, steps = web ? WEB_STEPS : MAIL_STEPS, bl = nextFor(d).filter((e) => GUIDANCE[e.gtag].road === road);
        return `<h2>${web ? 'Web roadmap' : 'Email roadmap'}</h2>${i == null ? '<p class="muted">No website answers on this name.</p>' : stepper(steps, web ? WEB_STEP_HELP : MAIL_STEP_HELP, web ? WEB_STEP_TECH : MAIL_STEP_TECH, null, 0, i)}
          ${i != null && i < 3 ? `<h3 class="sub-h">To move up</h3><ul class="plain-list">${bl.length ? bl.map((e) => `<li><button class="linklike" type="button" data-open="${e.id}">${esc(e.title)}</button> <span class="muted">blocks ${steps[GUIDANCE[e.gtag].step]}</span> ${techMono(e.gtag)}</li>`).join('') : '<li>Change the DMARC policy from monitoring (p=none) to quarantine or reject.</li>'}</ul>` : ''}`; };
      return `<div class="roadmap-pane">${block('web')}${block('mail')}</div>`;
    }
    if (tab === 'components') return table(['Product', 'Version', 'Status', '~CPE', '~First seen', '~Last seen'], comps.map((r) =>
      `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${derivedStatus('component', r)}</td><td class="tech-col mono mini">${esc(r[2])}</td><td class="tech-col muted">${r[5]}</td><td class="tech-col muted">${r[6]}</td></tr>`), 'No software identified. Tracker only sees what a website shows publicly.') +
      '<p class="note">Found from response headers and page files, without logging in. <a href="#op-components">Search every website by product and version</a></p>';
    const linked = (type) => derived[type].rows.filter((r) => r[3].some(([dn]) => dn === d.name));
    const ctl = (k) => d.ctl[k] || (k === 'dnssec' ? 'fail' : 'pass');
    const ctlPill = (s) => ({ pass: pill('st-pass', 'i-check', 'Pass'), fail: pill('st-fail', 'i-x', 'Fail'), warn: pill('st-warn', 'i-warn', 'Warning'), info: pill('st-info', 'i-info', 'Information') }[s] || '<span class="muted">Not checked</span>');
    // rows: [check (plain first), control key or literal result, observed value (evidence.observed), guidance tag]. A group row is [label].
    const checks = (rows) => table(['Check', 'Result', 'What Tracker saw', '~Tag'], rows.map(([c, k, obs, tag, w]) => {
      if (k === undefined) return `<tr><th colspan="4" class="group-row">${c}</th></tr>`;
      const r = ['info', 'pass', 'fail', 'warn'].includes(k) ? k : ctl(k);
      return `<tr><td>${c} ${wi(w)}</td><td>${ctlPill(r)}</td><td class="mono mini wrap">${esc(obs)}</td><td class="tech-col mono mini">${r === 'pass' || r === 'info' ? '' : tag}</td></tr>`;
    }));
    const ok = (k, yes, no) => (ctl(k) === 'pass' ? yes : no);
    if (tab === 'web') return d.web == null ? '<p class="empty">No website answers on this name, so there are no web checks.</p>' : checks([
      ['Secure connection (HTTPS)', 'https', ok('https', 'HTTPS on 443, valid chain', 'No HTTPS endpoint'), 'ssl2'],
      ['Secure connection enforced (HSTS)', 'hsts', ok('hsts', 'max-age=31536000; includeSubDomains', 'No Strict-Transport-Security header'), 'https9'],
      ['Only current encryption versions (TLS)', 'tls', ok('tls', 'TLSv1.2, TLSv1.3', 'TLSv1.0, TLSv1.1, TLSv1.2'), 'ssl24'],
      ['Approved encryption methods (ciphers)', 'tls', ok('tls', 'TLS_AES_256_GCM_SHA384, ECDHE-RSA-AES256-GCM-SHA384, ECDHE-RSA-AES128-GCM-SHA256', 'ECDHE-RSA-AES256-GCM-SHA384 … AES128-SHA, DES-CBC3-SHA (on TLS 1.0 and 1.1)'), 'ssl3'],
      ['Approved key exchange (curves)', 'pass', 'X25519, secp256r1, secp384r1', 'ssl17'],
      ['Valid certificate', 'cert', ok('cert', 'Valid, chain complete', 'No certificate presented'), 'ssl16'],
      ['Strong certificate keys', 'key', ok('key', 'RSA 3072 · SHA-256 throughout the chain', 'RSA 1024 leaf key (ITSP.40.111 minimum is 2048)'), 'ssl26', '0.14'],
      ['Browser protections (security headers)', 'hdr', ok('hdr', "Content-Security-Policy: default-src 'self' · frame-ancestors 'none'", 'No Content-Security-Policy header'), 'web1', '0.12'],
      ['Security contact (security.txt)', 'securityTxt', ok('securityTxt', 'Contact: mailto:security@hc-sc.gc.ca · Expires 2027-06-30', 'GET /.well-known/security.txt → 404'), 'web5', '0.13'],
      ['No retired GC technology', 'atr', ok('atr', 'None detected', d.deprecated ? `${d.deprecated} detected in page assets` : 'Detected'), 'atr1', '0.15'],
    ]) + `<p class="note">From the daily web scan on ${esc(d.scan)}. Re-hosts the existing <span class="mono">guidance/*</span> web components. ${wi('1.4')}</p>`;
    if (tab === 'email') return mailTransportBlock(d) + checks([
      ['Required'],
      ['Approved email senders listed (SPF)', 'spf', ok('spf', 'v=spf1 include:spf.protection.outlook.com include:amazonses.com -all', 'No v=spf1 record'), 'spf2'],
      ['Email signed with a strong key (DKIM)', 'dkim', ok('dkim', 'selector1 · RSA 2048', 'selector1 · RSA 1024 (invalid crypto)'), 'dkim11'],
      ['Email spoofing protection (DMARC)', 'dmarc', ok('dmarc', `v=DMARC1; ${(dmarcStats[d.name] || [0, 0, 0, 0, 'p=reject'])[4]}; rua=mailto:dmarc@cyber.gc.ca`, 'No _dmarc record'), 'dmarc2'],
      ['Signed DNS answers (DNSSEC)', 'dnssec', ok('dnssec', 'Signed · ECDSAP256SHA256 · DS SHA-256 · chain validates', 'Zone not signed'), 'dns10', '2.18'],
      ['Records point to active services', 'hygiene', ok('hygiene', 'All targets resolve and answer', 'Dangling record found (see Exposures)'), 'dns5', '2.15'],
      ['No stale service records (SRV)', 'pass', '_sip._tls → sip.hc-sc.gc.ca (resolves)', 'dns9', '2.17'],
      ['Recommended'],
      ['Reversed-acronym alias domain', 'pass', 'sc-hc.gc.ca exists with MX, SPF, DKIM and DMARC', 'email1', '2.21'],
      ...(() => { const mt = mailTransport(d); return [['Email encryption in transit (STARTTLS, MTA-STS)', mt ? (mt.ok ? 'pass' : 'warn') : 'info', mt ? mt.observed : 'No mail servers (MX) published', mt ? mt.tags.join(' · ') : '', '2.26'],
        ['For information only (raises no finding)'],
        ['Allowed certificate authorities (CAA)', 'info', '0 issue "entrust.net" · 0 issue "digicert.com"', '', '2.6'],
        ['TLS reporting (TLS-RPT)', 'info', mt && mt.rpt ? `v=TLSRPTv1; rua=mailto:tls-reports@${ORGS[d.org].apex}` : 'No _smtp._tls record', '', '2.26']]; })(),
    ]) + `<dl class="kv"><dt>Name servers</dt><dd class="mono">ns1.hc-sc.gc.ca · ns2.hc-sc.gc.ca</dd><dt>Mail servers</dt><dd class="mono">${MAIL_TLS[d.name] ? MAIL_TLS[d.name][0].map(esc).join(' · ') : 'none'}</dd></dl>`;
    if (tab === 'certificates') return table(['Certificate', 'Issued by', 'Status', '~First seen', '~Last seen'], linked('certificate').map((r) =>
      `<tr><td class="mono">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${certPill(r[2])}</td><td class="tech-col muted">${r[5]}</td><td class="tech-col muted">${r[6]}</td></tr>`),
      ctl('cert') === 'fail' ? 'No certificate presented.' : 'Seen in the web scan. Not yet in the certificate list.') +
      (ctl('cert') === 'fail' || d.web == null ? '' : `<details class="disclosure"><summary>Certificate chain this website serves</summary><ol class="chain mono mini">
        <li>Leaf: CN=${esc(d.name)} · ${d.name === 'booking.hc-sc.gc.ca' ? 'issuer O=Example Untrusted Authority Ltd (sample)' : 'RSA 3072 · SHA-256'}</li>
        <li>Intermediate: ${d.name === 'booking.hc-sc.gc.ca' ? 'Example Untrusted Authority Root (sample)' : 'Entrust OV TLS ISSUING RSA CA 1 · SHA-256'}</li>
        ${d.name === 'booking.hc-sc.gc.ca' ? '' : '<li>Root: Entrust Root Certification Authority G2</li>'}</ol>
        <p class="note">Every certificate in the chain is checked against the untrusted authorities list.</p></details>`) +
      `<p class="note">${wi('2.4')}${wi('2.25')} Only fingerprints and names are stored, never the full certificate.</p>`;
    if (tab === 'graph') return graphPane(d);
    if (tab === 'network') return `<h2>IP addresses</h2>${table(['Address', 'Network', 'Public or internal', '~Last seen'], linked('ip').map((r) => `<tr><td>${ipLink(r[0])}</td><td>${esc(r[1])}</td><td>${reachPill(r[2])}</td><td class="tech-col muted">${r[6]}</td></tr>`), 'No address recorded.')}
      <h2>Ports and services</h2>${table(['Address and port', 'What it is', '~Banner'], derived.service.rows.filter((r) => linked('ip').some((ip) => r[0].startsWith(ip[0] + ':'))).map((r) => `<tr><td class="mono">${r[0]}</td><td>${esc(r[1])}</td><td class="tech-col">Microsoft Terminal Services</td></tr>`), 'No open ports in the passive data.')}
      <p class="note">From a passive data source (2.8). Tracker doesn't scan ports. ${wi('2.3')}${wi('2.8')}</p>`;
    if (tab === 'registration') return `<dl class="kv"><dt>Registered domain</dt><dd class="mono">${esc(ORGS[d.org].apex)}</dd><dt>Registry</dt><dd>gc.ca (Government of Canada, run by SSC)</dd><dt>Registrant</dt><dd>${esc(ORGS[d.org].name)}</dd><dt>Created</dt><dd>12 Jun 1998</dd><dt>Name servers</dt><dd class="mono">ns1.hc-sc.gc.ca · ns2.hc-sc.gc.ca</dd><dt>Last lookup</dt><dd>${esc(d.scan)}</dd></dl>
      <p class="note">Subdomains share the registration of their gc.ca parent. ${wi('0.4')}</p>`;
    if (tab === 'dmarc') {
      const st = dmarcStats[d.name];
      if (!st || !st[3]) return `<p class="empty">No DMARC reports for this domain.${ctl('dmarc') === 'fail' ? ' Publish a DMARC record that sends reports to dmarc@cyber.gc.ca to start receiving them.' : ''}</p>`;
      return `<p class="reading">${st[0]}% of ${fmt(st[3])} messages passed DMARC in the last 30 days. Policy: <span class="mono">${esc(st[4])}</span>.</p>
        <dl class="kv"><dt>Senders listed (SPF)</dt><dd>${st[1]}% aligned</dd><dt>Signed (DKIM)</dt><dd>${st[2]}% aligned</dd></dl><p><a href="#op-dmarc" data-dmarc="${esc(d.name)}">Full email report</a> ${wi('1.4')}</p>`;
    }
    const history = [
      [d.scan, 'Daily check', 'No change'],
      ['24 Nov', 'Web check', ctl('tls') === 'fail' ? 'TLS 1.0 is still offered' : 'Only TLS 1.2 and later, confirmed'],
      ['18 Nov', 'Owner', `Owner set to ${ownerText(d.owner)}`],
      ['2 Nov', 'Roadmap', `Web ${stepText(WEB_STEPS, d.web)} · email ${stepText(MAIL_STEPS, d.mail)}`],
      ['12 Oct', 'Tags', d.tags.map((x) => `${x.cat}: ${x.label}`).join(', ') || 'No tags'],
    ];
    return `<ol class="timeline">${history.map(([when, kind, what]) => `<li><time>${esc(when)}</time><span><span class="badge">${kind}</span> ${esc(what)}</span></li>`).join('')}</ol><p class="note">Scan history and changes. ${wi('2.5')}</p>`;
  }

  // ───────── Asset graph (5.5), with a table view ─────────
  function graphPane(d) {
    const nodes = Object.entries(derived).flatMap(([k, v]) => v.rows.filter((r) => r[3].some(([dn]) => dn === d.name)).map((r) => ({ type: v.label.replace(/s$/, ''), label: r[0], rel: r[3].find(([dn]) => dn === d.name)[1], ip: k === 'ip' })));
    const finds = exposures.filter((e) => e.asset === d.name && isOpen(e));
    const Wd = 640, rowH = 34, H = Math.max(120, nodes.length * rowH + 30), cx = 120, cy = H / 2;
    const svg = `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(d.name)} links to ${nodes.length} related ${pl(nodes.length, 'asset')}. The table lists the same links." style="width:100%;max-width:${Wd}px;height:auto">
      ${nodes.map((n, i) => { const y = 24 + i * rowH; return `<line x1="${cx + 90}" y1="${cy}" x2="${Wd - 290}" y2="${y}" stroke="var(--border-strong)" stroke-width="1.4"/>
        <rect x="${Wd - 288}" y="${y - 12}" width="282" height="24" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)"/><text x="${Wd - 280}" y="${y + 4}" font-size="11.5" fill="var(--fg)"><tspan fill="var(--fg-muted)">${esc(n.type)}</tspan> ${esc(n.label.length > 28 ? n.label.slice(0, 27) + '…' : n.label)}</text>`; }).join('')}
      <rect x="${cx - 90}" y="${cy - 18}" width="180" height="36" rx="6" fill="var(--accent-soft)" stroke="var(--accent)"/><text x="${cx}" y="${cy + 4}" font-size="12" font-weight="700" fill="var(--fg)" text-anchor="middle">${esc(d.name.length > 26 ? d.name.slice(0, 25) + '…' : d.name)}</text></svg>`;
    const tbl = table(['Related asset', 'Type', 'Link'], nodes.map((n) => `<tr><td class="mono">${n.ip ? ipLink(n.label) : esc(n.label)}</td><td>${esc(n.type)}</td><td class="mono mini">${esc(n.rel)}</td></tr>`), 'No links.');
    return nodes.length ? chartBlock('graph', 'What is this domain connected to?', `${nodes.length} related ${pl(nodes.length, 'asset')}.${finds.length ? ` Fixing this domain clears ${finds.length} ${pl(finds.length, 'finding')}.` : ''}`, svg, tbl, { w: wi('5.5'), level: 'h3' }) : '<p class="empty">No related assets are linked to this domain.</p>';
  }

  // ───────── Components / patch list (operator and exec) ─────────
  function cmpVersion(a, b) {
    const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const df = (pa[i] || 0) - (pb[i] || 0); if (df) return df; }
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
      <div class="panel-head"><h2>Find every website that runs a version</h2>${wi('1.9')}<div class="right"><button class="btn btn-white btn-sm" type="button" data-csv="${id}">Export</button></div></div>
      <div class="panel-body"><div class="form-row">
        <div class="field"><label for="${id}-p">Product</label><input id="${id}-p" value="PHP" list="${id}-products"><datalist id="${id}-products"><option>PHP</option><option>nginx</option><option>Apache httpd</option><option>Drupal</option><option>WordPress</option></datalist></div>
        <div class="field"><label for="${id}-v">Versions</label><input id="${id}-v" value="< 8.2.20" placeholder="for example < 1.25.4 or 8.1.x"></div>
        ${gcWide ? `<div class="field"><label for="${id}-s">Scope</label><select id="${id}-s"><option>Government of Canada</option><option>PSD</option><option>PGS</option></select></div>` : ''}
        <div class="field"><label for="${id}-r">Public or internal</label><select id="${id}-r"><option value="">Both</option><option value="public">Public</option><option value="internal">Internal</option></select></div>
      </div><p class="reading" id="${id}-sum"></p></div>
      <div class="tbl-wrap"><table><thead><tr>${gcWide ? '<th>Department</th>' : ''}<th>Domain</th><th>Version</th><th>Owner</th><th>Public or internal</th><th class="tech-col">Criticality</th><th class="tech-col">Last seen</th></tr></thead><tbody id="${id}-body"></tbody></table></div>
    </div>`;
  }
  function bindComponentSearch(id, { gcWide }) {
    const run = () => {
      const p = $(`#${id}-p`).value.trim().toLowerCase(), v = $(`#${id}-v`).value, r = $(`#${id}-r`).value;
      const names = Object.values(ORGS).filter((o) => orgKeys().includes(o.key)).map((o) => o.name);
      const rows = gcComponents.filter((c) => (gcWide || names.includes(c[0])) && (!p || c[2].toLowerCase() === p) && versionMatches(c[3], v) && (!r || c[6] === r));
      const ds = new Set(rows.map((c) => c[0]));
      // Counts come from the daily rollup (every website); the rows below are this mockup's sample.
      const R = !gcWide && !r && p ? orgRollup() : null, prod = R && R.products.find((x) => x.name.toLowerCase() === p);
      const all = prod ? sum(prod.versions.filter(([ver]) => versionMatches(ver, v)).map(([, n]) => n)) : null;
      $(`#${id}-sum`).innerHTML = all != null ? `${fmt(all)} ${pl(all, 'website')} ${all === 1 ? 'matches' : 'match'}. Websites that hide their version are included, marked "version unknown".${!all ? '' : rows.length === all ? ' This mockup lists all of them.' : ` This mockup lists ${rows.length} of them, from its sample.`}`
        : `In this mockup's sample, ${rows.length} ${pl(rows.length, 'website')}${gcWide ? ` in ${ds.size} ${pl(ds.size, 'department')}` : ''} ${rows.length === 1 ? 'matches' : 'match'}. Websites that hide their version are included, marked "version unknown".`;
      $(`#${id}-body`).innerHTML = rows.map((c) => `<tr>${gcWide ? `<td>${esc(c[0])}</td>` : ''}<td>${domainLink(c[1])}</td><td>${esc(c[2])} <span class="mono">${esc(c[3])}</span></td><td>${c[4] ? esc(c[4]) : '<span class="owner none">No owner yet</span>'}</td><td>${reachPill(c[6])}</td><td class="tech-col">Tier ${c[5]}</td><td class="tech-col muted">${c[7]}</td></tr>`).join('')
        || `<tr><td colspan="${gcWide ? 7 : 6}" class="empty-cell">No website matches.</td></tr>`;
    };
    $$(`#${id} input, #${id} select`).forEach((el) => el.addEventListener('input', run));
    $(`#${id} [data-csv]`).addEventListener('click', () => toast(gcWide ? 'Patch list exported. GC-wide exports are audit-logged (mockup).' : 'Patch list exported (mockup).'));
    run();
  }
  // ───────── Web component rollup chart (1.9) ─────────
  // One org: Health Canada uses its stored daily count; a small org that lists every domain (PMPRB) is counted live from the inventory.
  function orgRollupOne(k) {
    if (ROLLUP_STORED[k]) { const st = ROLLUP_STORED[k]; return { web: st.web, none: st.none, versions: st.versions }; }
    const D = domains.filter((d) => d.org === k && d.web !== null && d.state.includes('in-scope')), names = new Set(D.map((d) => d.name)), versions = {};
    derived.component.rows.forEach(([prod, ver, , src]) => { const n = src.filter(([dn]) => names.has(dn)).length; if (!n) return; const vs = versions[prod] = versions[prod] || []; const row = vs.find((x) => x[0] === ver); if (row) row[1] += n; else vs.push([ver, n]); });
    const seen = new Set(derived.component.rows.flatMap(([, , , src]) => src.map(([dn]) => dn)).filter((dn) => names.has(dn)));
    return { web: D.length, none: D.length - seen.size, versions };
  }
  function orgRollup() {
    const parts = orgKeys().map(orgRollupOne);
    const products = PRODUCTS.map(([name, cat]) => {
      const versions = [];
      parts.forEach((pt) => (pt.versions[name] || []).forEach(([v, n]) => { const row = versions.find((x) => x[0] === v); if (row) row[1] += n; else versions.push([v, n]); }));
      versions.sort((a, b) => (a[0] === 'version unknown') - (b[0] === 'version unknown'));
      return { name, cat, n: sum(versions.map((x) => x[1])), versions };
    });
    return { gc: false, web: sum(parts.map((x) => x.web)), none: sum(parts.map((x) => x.none)), products };
  }
  // GC-wide: one row per department (Health Canada's is its own rollup), plus the other departments grouped.
  function gcRollup() {
    const hc = orgRollupOne('HC'), hcN = (p) => sum((hc.versions[p] || []).map((x) => x[1]));
    const deptRows = [...Object.entries(DEPT_WEB), OTHER_DEPTS].map(([name, web]) => ({ name, web, other: name === OTHER_DEPTS[0],
      none: name === 'Health Canada' ? hc.none : Math.round(web * (0.22 + 0.16 * seeded(name + '|none'))),
      n: Object.fromEntries(PRODUCTS.map(([p]) => [p, name === 'Health Canada' ? hcN(p) : Math.round(web * ROLL_BASE[p] * (0.6 + 0.8 * seeded(name + '|' + p)))])) }));
    const products = PRODUCTS.map(([name, cat]) => ({ name, cat, n: sum(deptRows.map((d) => d.n[name])), depts: deptRows.filter((d) => d.n[name] > 0).map((d) => ({ name: d.name, other: d.other, n: d.n[name], web: d.web })).sort((a, b) => b.n - a.n) }));
    return { gc: true, web: sum(deptRows.map((d) => d.web)), none: sum(deptRows.map((d) => d.none)), products, deptCount: deptRows.length - 1 };
  }
  const rstates = {};
  const rst = (id) => (rstates[id] = rstates[id] || { cat: 'all', scope: 'org', product: null });
  const compGc = () => role() === 'super' && rst('roll').scope === 'gc';
  const share = (n, d) => (d ? (100 * n) / d : 0);
  const pctText = (n, d) => `${Math.round(share(n, d))}%`;
  const aboutShare = (p) => { const r = [[50, 'about half'], [33.3, 'about a third'], [25, 'about a quarter'], [20, 'about one in five'], [10, 'about one in ten']].find(([v]) => Math.abs(p - v) <= (v >= 25 ? 3 : 1.5)); return r ? r[1] : `${Math.round(p)}%`; };
  function rollupView(id, gc) {
    const S = rst(id), R = gc ? gcRollup() : orgRollup();
    const rows = R.products.filter((x) => S.cat === 'all' || x.cat === S.cat).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    const marks = rows.map((x) => x.n).concat(S.cat === 'all' ? [R.none] : []);
    const top = Math.max(...marks.map((n) => share(n, R.web)), 1), step = top > 50 ? 20 : 10, axisMax = Math.ceil(top / step) * step;
    return { S, R, rows, axisMax, ticks: Array.from({ length: axisMax / step + 1 }, (_, i) => i * step) };
  }
  function rollupReading(V, gc) {
    const { R, rows, S } = V, whose = gc ? 'GC websites' : 'your websites', lead = rows[0];
    if (!lead || !lead.n) return S.cat === 'all' ? `Tracker hasn't identified the software on any of ${whose} yet.` : `None of ${whose} run a known ${catName(S.cat).toLowerCase()} product.`;
    const ties = rows.filter((x) => x.n === lead.n), names = ties.map((x) => x.name), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    const amount = R.web < 20 ? `${lead.n} of ${gc ? 'the' : 'your'} ${R.web} websites` : `${aboutShare(share(lead.n, R.web))} of ${whose}`;
    return `${list} ${ties.length > 1 ? 'each run' : 'runs'} on ${amount}${S.cat === 'all' && ties.length === 1 ? ', more than any other product' : ''}.`;
  }
  const rollLabel = (n, web) => `${pctText(n, web)} · ${fmt(n)} ${pl(n, 'site')}`;
  function rollupChart(id, V, gc) {
    const { R, rows, axisMax, ticks, S } = V, whose = gc ? 'GC websites' : 'your websites';
    const pos = (v) => `calc((100% - var(--roll-label)) * ${(v / axisMax).toFixed(4)})`;
    const grid = ticks.map((tk) => `<i class="roll-tick" style="left:${pos(tk)}"></i>`).join('');
    const bar = (x) => { const w = share(x.n, R.web) / axisMax;
      return `<li class="roll-row"><button type="button" class="roll-btn" data-rollup="${esc(x.name)}" data-roll-id="${id}" data-count="${x.n}" data-share="${share(x.n, R.web).toFixed(2)}" aria-label="${esc(x.name)}, ${esc(catName(x.cat).toLowerCase())}: ${pctText(x.n, R.web)} of ${whose}, ${fmt(x.n)} ${pl(x.n, 'site')}. Open its ${gc ? 'departments' : 'patch list'}." aria-expanded="${S.product === x.name}" aria-controls="${id}-detail">
        <span class="roll-name">${esc(x.name)}<span class="roll-cat">${esc(catName(x.cat))}</span></span>
        <span class="roll-track">${grid}<span class="roll-bar" data-w="${w.toFixed(4)}" style="width:${pos(share(x.n, R.web))}"></span><span class="roll-val">${rollLabel(x.n, R.web)}</span></span></button></li>`; };
    const none = S.cat === 'all' ? `<li class="roll-row roll-none-row"><div class="roll-static" aria-label="Not identified: Tracker couldn't tell what ${pctText(R.none, R.web)} of ${whose} run, ${fmt(R.none)} ${pl(R.none, 'site')}.">
        <span class="roll-name">Not identified<span class="roll-cat">No software seen</span></span>
        <span class="roll-track">${grid}<span class="roll-bar roll-none" data-w="${(share(R.none, R.web) / axisMax).toFixed(4)}" style="width:${pos(share(R.none, R.web))}"></span><span class="roll-val">${rollLabel(R.none, R.web)}</span></span></div></li>` : '';
    const axis = `<div class="roll-axis" aria-hidden="true"><span class="roll-name"></span><span class="roll-track">${ticks.map((tk) => `<span class="roll-tick-label" style="left:${pos(tk)}">${tk}%</span>`).join('')}</span></div>`;
    return `<div class="roll" style="--roll-label:132px" data-web="${R.web}" data-axis="${axisMax}"><ul class="roll-list" aria-label="Share of ${whose} running each product. Select a product to open its ${gc ? 'departments' : 'patch list'}.">${rows.map(bar).join('')}${none}</ul>${axis}<div class="tooltip roll-tip" hidden></div></div>`;
  }
  function rollupTable(id, V, gc) {
    const { R, rows, S } = V;
    return table(['Product', 'Category', '>Websites', '>Share of websites', gc ? '>Departments' : '>Versions seen'], rows.map((x) =>
      `<tr><td><button type="button" class="linklike" data-rollup="${esc(x.name)}" data-roll-id="${id}">${esc(x.name)}</button></td><td>${esc(catName(x.cat))}</td><td class="r num">${fmt(x.n)}</td><td class="r num">${pctText(x.n, R.web)}</td><td class="r num">${gc ? x.depts.filter((d) => !d.other).length + (x.depts.some((d) => d.other) ? ' and others' : '') : x.versions.length}</td></tr>`)
      .concat(S.cat === 'all' ? [`<tr><td><i>Not identified</i></td><td class="muted">No software seen</td><td class="r num">${fmt(R.none)}</td><td class="r num">${pctText(R.none, R.web)}</td><td class="r num muted">None</td></tr>`] : []))
      + `<p class="note">Out of ${fmt(R.web)} in-scope ${gc ? 'GC ' : ''}websites.</p>`;
  }
  function rollupDetail(id, V, gc) {
    const { R, S } = V, x = R.products.find((p) => p.name === S.product);
    if (!x) return '';
    const head = (title, right = '') => `<div class="panel-head"><h3 id="${id}-dh" tabindex="-1">${title}</h3>${wi('1.9')}<div class="right">${right}<button class="btn btn-white btn-sm" type="button" data-roll-close="${id}">Close</button></div></div>`;
    if (gc) {
      const named = x.depts.filter((d) => !d.other);
      return `<div class="panel roll-detail" data-count="${x.n}">${head(`Departments running ${esc(x.name)}`, `<button class="btn btn-white btn-sm" type="button" data-toast="Exported. GC-wide exports are audit-logged (mockup).">Export</button>`)}
        <p class="panel-body reading">${esc(x.name)} runs on ${fmt(x.n)} of ${fmt(R.web)} GC websites (${pctText(x.n, R.web)}). ${named.length} ${pl(named.length, 'department runs', 'departments run')} it among those listed by name${x.depts.some((d) => d.other) ? ', and the rest are grouped as other departments' : ''}.</p>
        ${table(['Department', `>Websites running ${esc(x.name)}`, '>Share of its websites', ''], x.depts.map((d) => `<tr><td>${d.other ? `<span class="muted">${esc(d.name)}</span>` : `<a href="#gc-department" data-dept="${esc(d.name)}">${esc(d.name)}</a>`}</td><td class="r num" data-n="${d.n}">${fmt(d.n)}</td><td class="r num">${pctText(d.n, d.web)}</td><td>${d.other ? '' : `<a href="#gc-department" data-dept="${esc(d.name)}">Open</a>`}</td></tr>`)
          .concat([`<tr class="total-row"><td><b>All departments</b></td><td class="r num"><b>${fmt(x.n)}</b></td><td class="r num">${pctText(x.n, R.web)}</td><td></td></tr>`]))}
        <p class="note">Search below by product and version to see which departments run an affected version. ${techMono(`componentRollup(scope: GC, category: ${x.cat.toUpperCase()})`)}</p></div>`;
    }
    const names = Object.values(ORGS).filter((o) => orgKeys().includes(o.key)).map((o) => o.name);
    const sample = gcComponents.filter((c) => names.includes(c[0]) && c[2] === x.name);
    const flagged = sum(x.versions.filter(([v]) => versionStatus(x.name, v)[2] !== 'No known issue' && v !== 'version unknown').map(([, n]) => n)), hidden = sum(x.versions.filter(([v]) => v === 'version unknown').map(([, n]) => n));
    const vTable = table(['Version', '>Websites', 'Status'], x.versions.map(([v, n]) => `<tr><td class="mono">${esc(v)}</td><td class="r num" data-n="${n}">${fmt(n)}</td><td>${pill(...versionStatus(x.name, v))}</td></tr>`)
      .concat([`<tr class="total-row"><td><b>All versions</b></td><td class="r num"><b>${fmt(x.n)}</b></td><td></td></tr>`]));
    return `<div class="panel roll-detail" data-count="${x.n}">${head(`${esc(x.name)} patch list`, `<button class="btn btn-white btn-sm" type="button" data-roll-search="${esc(x.name)}">Search ${esc(x.name)} versions</button><button class="btn btn-white btn-sm" type="button" data-toast="Patch list exported: ${fmt(x.n)} websites (mockup).">Export</button>`)}
      <div class="panel-body"><p class="reading">${esc(x.name)} runs on ${fmt(x.n)} of your ${fmt(R.web)} websites (${pctText(x.n, R.web)}).${flagged ? ` ${fmt(flagged)} ${pl(flagged, 'runs a version', 'run versions')} that need attention.` : ''}${hidden ? ` ${fmt(hidden)} hide their version.` : ''}</p>
      ${vTable}
      <h4 class="sub-h">Websites in this mockup's sample</h4>
      ${table(['Domain', 'Version', 'Owner', 'Public or internal'], sample.map((c) => `<tr><td>${domainLink(c[1])}</td><td><span class="mono">${esc(c[3])}</span></td><td>${c[4] ? esc(c[4]) : '<span class="owner none">No owner yet</span>'}</td><td>${reachPill(c[6])}</td></tr>`), 'None of the sample domains run it.')}
      <p class="note">This mockup lists ${sample.length} of the ${fmt(x.n)} websites. The export has all of them. ${techMono(`componentRollup(scope: ORG, category: ${x.cat.toUpperCase()})`)}</p></div></div>`;
  }
  function rollupInner(id, gc, canGc) {
    const V = rollupView(id, gc), S = V.S;
    return `<div class="qa-head"><h2 id="${id}-q">${gc ? 'Which products do GC websites run?' : 'Which products do your websites run?'}</h2>${wi('1.9')}
        <button class="btn btn-white btn-sm" type="button" data-chart-toggle="${id}" aria-controls="${id}-chart ${id}-table">View as table</button></div>
      <div class="roll-filters">
        <div class="seg seg-sm" role="group" aria-label="Category">${PRODUCT_CATS.map(([k, l]) => `<button type="button" data-roll-cat="${k}" data-roll-id="${id}" aria-pressed="${S.cat === k}">${l}</button>`).join('')}</div>
        ${canGc ? `<div class="seg seg-sm" role="group" aria-label="Scope"><button type="button" data-roll-scope="org" data-roll-id="${id}" aria-pressed="${!gc}">${esc(scopeName().replace(/ \(\d+\)$/, ''))}</button><button type="button" data-roll-scope="gc" data-roll-id="${id}" aria-pressed="${gc}">Government of Canada</button></div>${techMono('super admin')}` : ''}
      </div>
      <p class="reading" id="${id}-reading">${esc(rollupReading(V, gc))}</p>
      <div id="${id}-chart" class="qa-chart">${rollupChart(id, V, gc)}</div><div id="${id}-table" class="qa-table" hidden>${rollupTable(id, V, gc)}</div>
      <p class="note">A website can run more than one product, so the shares can add up to more than 100%.${gc ? '' : ' Select a product to see its versions and patch list.'}</p>
      <div id="${id}-detail" class="roll-detail-wrap">${rollupDetail(id, V, gc)}</div>`;
  }
  const rollupSection = (id, gc, canGc) => `<section class="qa roll-qa" aria-labelledby="${id}-q" id="${id}-sec" data-roll-gc="${gc ? 1 : 0}" data-roll-can="${canGc ? 1 : 0}">${rollupInner(id, gc, canGc)}</section>`;
  function rerenderRollup(id, focusSel) {
    const sec = $(`#${id}-sec`); if (!sec) return;
    const showTable = !$(`#${id}-table`).hidden;
    sec.innerHTML = rollupInner(id, sec.dataset.rollGc === '1', sec.dataset.rollCan === '1');
    if (showTable) { $(`#${id}-table`).hidden = false; $(`#${id}-chart`).hidden = true; $(`[data-chart-toggle="${id}"]`, sec).textContent = 'View as chart'; }
    applyRole();
    const f = focusSel && $(focusSel, sec); if (f) f.focus();
  }
  // Hover and keyboard focus show the same details; the labels and the table carry every value, so the tooltip never gates.
  function rollTip(btn, on) {
    const roll = btn.closest('.roll'), tip = roll && $('.roll-tip', roll); if (!tip) return;
    if (!on) { tip.hidden = true; return; }
    const id = btn.dataset.rollId, gc = $(`#${id}-sec`).dataset.rollGc === '1', R = gc ? gcRollup() : orgRollup(), x = R.products.find((p) => p.name === btn.dataset.rollup);
    tip.innerHTML = `<strong>${fmt(x.n)} ${pl(x.n, 'website')} · ${pctText(x.n, R.web)}</strong><div class="row"><span>${esc(x.name)}</span><span class="muted">${esc(catName(x.cat))}</span></div><div class="row"><span class="muted">${gc ? `${x.depts.filter((d) => !d.other).length} departments listed, and others` : `${x.versions.length} ${pl(x.versions.length, 'version')} seen`}</span></div><div class="muted mini">Select to open its ${gc ? 'departments' : 'patch list'}</div>`;
    tip.hidden = false;
    const bar = $('.roll-bar', btn), rr = roll.getBoundingClientRect(), br = (bar || btn).getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min((rr.width || 0) - 200, br.right - rr.left + 12)) + 'px'; tip.style.top = (br.top - rr.top - 6) + 'px';
  }
  document.addEventListener('pointerover', (ev) => { const b = ev.target.closest && ev.target.closest('.roll-btn'); if (b) rollTip(b, true); });
  document.addEventListener('pointerout', (ev) => { const b = ev.target.closest && ev.target.closest('.roll-btn'); if (b && !b.contains(ev.relatedTarget)) rollTip(b, false); });
  document.addEventListener('focusin', (ev) => { const b = ev.target.closest && ev.target.closest('.roll-btn'); if (b) rollTip(b, true); });
  document.addEventListener('focusout', (ev) => { const b = ev.target.closest && ev.target.closest('.roll-btn'); if (b) rollTip(b, false); });

  function viewOpComponents(scope) {
    const gcw = compGc(), R = gcw ? gcRollup() : orgRollup();
    const inv = R.products.slice().sort((a, b) => b.n - a.n).map((x) => `<li><strong class="grow">${esc(x.name)} <span class="muted mini">${fmt(x.n)} ${pl(x.n, 'site')}</span></strong><span class="muted mini">${gcw ? `${x.depts.filter((d) => !d.other).length} departments listed, and others` : x.versions.map(([v, n]) => `${esc(v)} on ${fmt(n)}`).join(' · ') || 'None'}</span></li>`).join('');
    return crumbs('Operator', esc(gcw ? 'Government of Canada' : scope), 'Components') +
      pageHead('Components and patch lists', `What your websites visibly run, found without logging in. When a flaw is announced, list every affected website straight away. ${wi('1.9')}`) +
      rollupSection('roll', gcw, role() === 'super') +
      `<div class="split">${componentSearch('cs-op', { gcWide: gcw })}
        ${panel(gcw ? 'What GC websites run' : 'What your websites run', `<p class="reading">Tracker identified the software on ${pctText(R.web - R.none, R.web)} of ${gcw ? 'GC' : 'your'} websites.</p><ul class="list">${inv || '<li class="muted">Nothing identified yet.</li>'}</ul>`, { w: wi('1.9') })}</div>`;
  }

  // ───────── Operator · IP detail (2.3) ─────────
  let ipName = '198.51.100.24';
  function viewOpIp(scope) {
    const info = ipInfo[ipName] || ipInfo['198.51.100.24'];
    const row = derived.ip.rows.find((r) => r[0] === ipName) || derived.ip.rows[0];
    const svcs = derived.service.rows.filter((r) => r[0].startsWith(ipName + ':'));
    const finds = exposures.filter((e) => (e.sub || '').startsWith(ipName) || row[3].some(([dn]) => dn === e.asset)).filter(isOpen);
    return crumbs('Operator', esc(scope), '<a href="#op-assets">Assets</a>', 'IP addresses', `<span class="mono">${esc(ipName)}</span>`) +
      pageHead(`<span class="mono">${esc(ipName)}</span>`, `${esc(info.provider)}, ${esc(info.country)}. ${row[3].length} ${pl(row[3].length, 'domain')} ${row[3].length === 1 ? 'uses' : 'use'} this address. ${wi('2.3')}`) +
      `<dl class="facts"><div><dt>Network</dt><dd>${esc(info.asn)}</dd></div><div><dt>Provider</dt><dd>${esc(info.provider)}</dd></div><div><dt>Country</dt><dd>${esc(info.country)}</dd></div><div><dt>Public or internal</dt><dd>${reachPill(info.reach)} <span class="muted">the most public of its domains</span></dd></div></dl>
      <div class="grid cols-2e" style="margin-top:16px">
        ${panel('Domains on this address', table(['Domain', '~Link', '~First seen', 'Last seen'], row[3].map(([dn, rel]) => `<tr><td>${domainLink(dn)}</td><td class="tech-col mono mini">${esc(rel)}</td><td class="tech-col muted">${row[5]}</td><td class="muted">${row[6]}</td></tr>`)), { w: wi('2.3'), flush: true })}
        ${panel('Services seen open', table(['Port', 'What it is'], svcs.map((r) => `<tr><td class="mono">${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`), 'Nothing open in the passive data.'), { w: wi('2.8'), flush: true })}
      </div>
      <div style="margin-top:16px">${panel('Findings on this address and its domains', table(['Finding', 'Severity', 'Status', 'Owner'], finds.map((e) => `<tr class="clickable" data-open="${e.id}"><td class="wrap"><button type="button" class="linklike" data-open="${e.id}">${esc(e.title)}</button></td><td>${sevLabel(e.sev)}</td><td>${statusPill(e.status)}</td><td>${ownerHtml(e.as)}</td></tr>`), 'No open findings.'), { w: wi('1.1'), flush: true })}</div>`;
  }

  // ───────── Operator · Advisories (3.3) ─────────
  function viewOpAdvisories(scope) {
    const names = Object.values(ORGS).filter((o) => orgKeys().includes(o.key)).map((o) => o.name);
    return crumbs('Operator', esc(scope), 'Advisories') +
      pageHead('Advisories', `CCCS alerts that affect your websites, and what is left to patch. ${wi('3.3')} ${wi('1.9')}`) +
      orgAdvisories.map(([id, prod, range, hitsAll, rem]) => {
        const hits = hitsAll.filter((dn) => names.includes((gcComponents.find((x) => x[1] === dn) || ['Health Canada'])[0]));
        return `<section class="block" aria-labelledby="adv-${esc(id).replace(/\W/g, '')}"><div class="block-head"><h2 id="adv-${esc(id).replace(/\W/g, '')}">${esc(prod)} ${esc(range)}</h2>${techMono(id)}</div>
        <p class="reading">${hits.length ? `${hits.length} of your websites run an affected version. ${rem}% are patched across the GC.` : 'None of your websites run an affected version.'}</p>
        ${hits.length ? table(['Domain', 'Version', 'Owner', 'Finding'], hits.map((dn) => { const c = gcComponents.find((x) => x[1] === dn) || []; const f = exposures.find((e) => e.asset === dn && (e.type === 'advisory' || e.type === 'cve')); return `<tr${f ? ` class="clickable" data-open="${f.id}"` : ''}><td>${domainLink(dn)}</td><td>${esc(c[2] || prod)} <span class="mono">${esc(c[3] || '')}</span></td><td>${ownerHtml(ownerOf(dn))}</td><td>${f ? statusPill(f.status) : '<span class="muted">Finding appears after the next match run</span>'}</td></tr>`; })) : ''}
        <a class="card-link" href="#op-components">Open the patch list</a></section>`;
      }).join('');
  }

  // ───────── Operator · Department exec mode (5.2) ─────────
  function viewOpExec(scope) {
    const name = scope.replace(/ \(\d+\)$/, '');
    const d = depts.find((x) => x[0] === name) || depts[0];
    const pctile = (i, higherBetter = true) => { const vals = depts.map((x) => x[i]); const below = vals.filter((v) => (higherBetter ? v < d[i] : v > d[i])).length; return Math.round((100 * below) / (vals.length - 1)); };
    const gcMedian = (i) => { const v = depts.map((x) => x[i]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    const mixTable = table(['Step', '>Web', '>Email'], WEB_STEPS.map((s, i) => `<tr><td>${i + 1} · ${s} / ${MAIL_STEPS[i]}</td><td class="r num">${d[3][i]}%</td><td class="r num">${d[4][i]}%</td></tr>`));
    return crumbs('Operator', esc(scope), 'Exec mode') +
      pageHead(`${esc(d[0])}: exec mode`, `The exec view for one department, for its CIO or DG. Read-only, compared with other departments. ${wi('5.2')}`, '<a class="btn btn-white" href="#op-reports">Org report pack</a>') +
      headline(d[1], d[2], d[15][d[15].length - 2], d[2] - 0.9) +
      `<div class="measures">
        ${measure('Open critical exposures', d[12], `GC median is ${gcMedian(12)}`, '5.1')}
        ${measure('Median time to fix', `${d[13].toFixed(1)} days`, `GC median is ${gcMedian(13).toFixed(1)} days`, '5.1')}
        ${measure('Fixed on time', `${d[14]}%`, 'Against this department\'s own SLA policy', '4.2')}
        ${measure('Ranking', `${pctile(1)}th percentile`, 'For full web compliance, compared with other departments', '5.2')}
      </div>
      <div class="grid cols-2" style="margin-top:20px">
        ${panel('How does each check compare?', table(['Check', '>This department', '>GC median', 'Compared with peers'], [['HTTPS', 5], ['HSTS', 6], ['TLS protocols', 7], ['SPF', 8], ['DKIM', 9], ['DMARC', 10]].map(([c, i]) => `<tr><td>${esc(CONTROL_PLAIN[c])}</td><td class="r num">${d[i].toFixed(1)}%</td><td class="r num">${gcMedian(i).toFixed(1)}%</td><td>${d[i] >= gcMedian(i) ? pill('st-pass', 'i-check', 'At or above the median') : pill('st-warn', 'i-warn', 'Below the median')}</td></tr>`)), { w: wi('5.2'), flush: true })}
        ${panel('Where are domains on the roadmap?', chartBlock('xmix', 'Roadmap mix', `${d[3][3]}% of web domains and ${d[4][3]}% of email domains are at the last step.`, `<div class="mini">Web</div>${stack(d[3], 'Web step mix')}<div class="mini" style="margin-top:12px">Email</div>${stack(d[4], 'Email step mix', MAIL_STEPS)}`, mixTable, { w: wi('1.8'), level: 'h3' }))}
      </div>
      <details class="disclosure"><summary>Finding counts by type ${wi('5.1')}</summary>${table(TYPE_COLS.map(([l]) => '>' + l), [`<tr>${typeCounts(d).map((v) => `<td class="r num">${v}</td>`).join('')}</tr>`])}</details>`;
  }

  // ───────── Operator · Email / DMARC ─────────
  let dmarcDomain = null;
  const mailDomains = () => scopedDomains().filter((d) => dmarcStats[d.name]);
  function viewOpDmarc(scope) {
    const rows = mailDomains();
    const total = rows.reduce((n, d) => n + dmarcStats[d.name][3], 0);
    const pass = total ? rows.reduce((n, d) => n + (dmarcStats[d.name][0] || 0) * dmarcStats[d.name][3], 0) / total : 0;
    const none = rows.filter((d) => dmarcStats[d.name][3] === 0);
    return crumbs('Operator', esc(scope), 'Email / DMARC') +
      pageHead('Email and DMARC reports', `What happens to email sent in your name. From the DMARC reports receiving mail servers send to CCCS, last 30 days. ${wi('1.4')}`,
        '<label class="quiet-select"><span>Period</span><select><option>Last 30 days</option><option>Last 90 days</option><option>Last 12 months</option></select></label>') +
      `<p class="reading lead-reading">${pass.toFixed(1)}% of ${fmt(total)} messages sent from your domains passed DMARC checks. ${none.length ? `${none.length} ${pl(none.length, 'domain has', 'domains have')} no DMARC record yet.` : 'Every domain here has a DMARC record.'}</p>
      ${table(['Domain', 'Email compliance', '>Passed', '>Messages', '~Policy', '~SPF aligned', '~DKIM aligned', ''], rows.map((d) => {
        const [p, spf, dkim, vol, pol] = dmarcStats[d.name];
        return `<tr class="${dmarcDomain === d.name ? 'selected-row' : ''}"><td>${domainLink(d.name)}</td><td>${stepCell(MAIL_STEPS, d.mail)}</td><td class="r num">${p == null ? '<span class="muted">No reports</span>' : p + '%'}</td><td class="r num">${fmt(vol)}</td>
          <td class="tech-col mono mini">${esc(pol)}</td><td class="tech-col r num">${spf == null ? '' : spf + '%'}</td><td class="tech-col r num">${dkim == null ? '' : dkim + '%'}</td>
          <td>${vol ? `<button class="btn btn-white btn-sm" type="button" data-dmarc="${esc(d.name)}">See report</button>` : '<a href="#op-exposures" data-gtag="dmarc2">Set it up</a>'}</td></tr>`;
      }))}
      <div id="dmarc-report" style="margin-top:20px">${dmarcReport()}</div>`;
  }
  function dmarcReport() {
    if (!dmarcDomain) return '<p class="note">Choose <b>See report</b> on a domain to see who sends email in its name, and why some of it fails.</p>';
    const [p, , , vol, pol] = dmarcStats[dmarcDomain], d = domainByName[dmarcDomain];
    const fails = Math.round(vol * (1 - p / 100)), top = dmarcFailReasons[0];
    const chart = `<div class="rank">${dmarcFailReasons.map(([r, share]) => `<div class="rank-row"><span class="name" title="${esc(r)}">${esc(r)}</span><span class="track"><span style="width:${share * 100}%;background:var(--chart-2)"></span></span><span class="num r">${Math.round(share * 100)}%</span></div>`).join('')}</div>`;
    const tbl = table(['Reason', '>Share of failing messages'], dmarcFailReasons.map(([r, s]) => `<tr><td>${esc(r)}</td><td class="r num">${Math.round(s * 100)}%</td></tr>`));
    const ok = (s) => (s === 'pass' ? pill('st-pass', 'i-check', 'Pass') : pill('st-fail', 'i-x', 'Fail'));
    return `<div class="grid cols-2">
      ${panel(`Who sends email as <span class="mono">${esc(dmarcDomain)}</span>`, `<p class="panel-body reading">${stepText(MAIL_STEPS, d.mail)}. ${p}% of ${fmt(vol)} messages passed. ${techMono(pol)}</p>` +
        table(['Sender', '>Messages', 'DMARC', '~Host', '~SPF', '~DKIM', '~Result'], dmarcSources.map(([s, host, share, spf, dkim, dm, disp]) =>
          `<tr><td>${esc(s)}</td><td class="r num">${fmt(Math.round(vol * share))}</td><td>${ok(dm)}</td><td class="tech-col mono mini">${esc(host)}</td><td class="tech-col">${ok(spf)}</td><td class="tech-col">${ok(dkim)}</td><td class="tech-col mono mini">${disp}</td></tr>`)), { w: wi('1.4'), flush: true })}
      ${panel('Why does email fail?', chartBlock('dmfail', 'Reasons for failure', `Most of the ${fmt(fails)} failing messages fail because the ${top[0].charAt(0).toLowerCase() + top[0].slice(1)} (${Math.round(top[1] * 100)}%). List real senders in SPF and sign them with DKIM before you block spoofed email.`, chart, tbl, { level: 'h3' }))}
    </div>`;
  }

  // ───────── Operator · Validation ─────────
  const scanStatus = { queued: ['st-unknown', 'i-clock', 'Waiting'], running: ['st-warn', 'i-pulse', 'Checking now'], done: ['st-pass', 'i-check', 'Done'] };
  const resultPill = { confirmed: ['st-fail', 'i-warn', 'Confirmed'], fixed: ['st-pass', 'i-check', 'Fixed'], 'not-reproducible': ['st-info', 'i-info', 'Could not reproduce'] };
  const findingCell = (id) => { const e = byId(id); return `<td class="wrap">${e ? `<button type="button" class="linklike" data-open="${id}">${esc(e.title)}</button>` : ''} ${techMono(id)}</td>`; };
  function viewOpValidation(scope) {
    return crumbs('Operator', esc(scope), 'Validation') +
      pageHead('Validation', `Check whether a problem is real, and confirm when it's fixed. ${wi('0.5')} ${wi('4.1')}`,
        '<button class="btn btn-white mutating" type="button" data-toast="Validation requested from the security lead (mockup).">Ask for validation</button><button class="btn btn-white mutating" type="button" data-toast="Record validation opens the evidence form (mockup).">Record a result</button>') +
      sectionLayout('validation', [
        { id: 'rescans', title: 'Check again', wi: '0.5', after: bindValidation, render: () => `<div class="mutating form-row" style="margin-bottom:12px">
          <div class="field"><label for="rs-domain">Domain</label><select id="rs-domain">${scopedDomains().map((d) => `<option>${esc(d.name)}</option>`).join('')}</select></div>
          <div class="field" style="flex:0 1 200px"><label for="rs-type">What to check</label><select id="rs-type"><option value="WEB">Website</option><option value="DNS">DNS and email</option></select></div>
          <button class="btn btn-primary" type="button" id="rs-go">Check again now</button></div>
          <p class="note">One request per domain and check every 30 minutes. ${techMono('scans.requests_priority · live status subscription')}</p>
          ${table(['Domain', 'What', 'Asked by', 'When', 'Status'], [], '')}`.replace('<tbody><tr><td colspan="5" class="muted empty-cell"></td></tr></tbody>', '<tbody id="rs-body"></tbody>') },
        { id: 'requests', title: 'Open validation requests', count: validationRequests.length, wi: '4.1', render: () => table(['Finding', 'Asked by', 'Sent to', 'When', 'State'], validationRequests.map(([id, by, to, when, st]) =>
          `<tr>${findingCell(id)}<td>${esc(by)}</td><td class="wrap mini">${esc(to)}</td><td class="muted">${when}</td><td>${pill('st-warn', 'i-clock', st)}</td></tr>`)) },
        { id: 'evidence', title: 'Recorded results', wi: '4.1', render: () => table(['Finding', 'Tested by', 'Result', 'Evidence', 'When'], validationEvidence.map(([id, src, res, ev, when, , ref]) =>
          `<tr>${findingCell(id)}<td>${esc({ department: 'Department', ssc: 'SSC', cccs: 'CCCS', hackerone: 'HackerOne researcher' }[src])}</td><td>${pill(...resultPill[res])}</td>
          <td class="wrap mini">${ref ? pill('st-info', 'i-info', 'Reference only') + ' ' : ''}${esc(ev)}</td><td class="muted">${when}</td></tr>`)) +
          '<p class="note"><b>Fixed</b> is a test result, not a status. It asks Tracker to check again, and the finding closes once two checks in a row no longer see it. For Protected B reports, Tracker keeps only the system, report ID and date.</p>' },
      ]);
  }
  function renderRescans() {
    const body = $('#rs-body'); if (!body) return;
    body.innerHTML = rescans.map(([dn, type, by, when, st]) => `<tr><td>${domainLink(dn)}</td><td>${type === 'WEB' ? 'Website' : 'DNS and email'}</td><td>${esc(by)}</td><td class="muted">${when}</td><td>${pill(...scanStatus[st])}</td></tr>`).join('');
  }
  let rescanTimer;
  function bindValidation() {
    renderRescans();
    const btn = $('#rs-go'); if (!btn) return;
    btn.addEventListener('click', () => { rescans.unshift([$('#rs-domain').value, $('#rs-type').value, persona().name, 'just now', 'queued']); renderRescans(); toast('Check requested. Results usually arrive within 10 minutes (mockup).'); });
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
      ['Org report', 'A short PDF for your CIO and CSO: compliance, what changed, risks and how fast things get fixed.', 'PDF', '5.3'],
      ['Domain list', 'Every domain with its checks, roadmap steps, owner and tags. The same export as today.', 'CSV', '1.4'],
      ['Risk and Compliance Process evidence', 'Evidence for your deputy head\'s attestation on security and technology. Not sent to TBS.', 'PDF and CSV', '5.3'],
      ['Findings export', 'Any saved view of the findings list, with owner, due date and validation.', 'CSV', '5.4'],
    ];
    return crumbs('Operator', esc(scope), 'Reports') +
      pageHead('Reports', `Make a report now, or have one sent on a schedule. Every report is audit-logged. ${wi('5.3')} ${wi('5.4')}`) +
      `<div class="cards">${packs.map(([n, d, f, w]) => `<div class="card"><h3>${n} ${wi(w)}</h3><p>${d}</p><div class="actions"><span class="badge">${f}</span><button class="btn btn-primary btn-sm" type="button" style="margin-left:auto" data-toast="${esc(n)} created for ${esc(scope)}. The download link works for 24 hours (mockup).">Create</button></div></div>`).join('')}</div>
      <div class="split" style="margin-top:20px">
        ${panel('Preview: split by tag', `<div class="toolbar toolbar-sub"><label class="quiet-select"><span>Split by</span><select id="rp-split">${Object.keys(tagSplit).map((c) => `<option ${c === reportSplit ? 'selected' : ''}>${c}</option>`).join('')}</select></label><span class="muted mini">Reports can split or filter by any tag category.</span></div><div id="rp-body">${reportSplitTable()}</div>`, { w: wi('1.10'), flush: true })}
        ${panel('Recent reports', `<ul class="list">${reportHistory.map(([n, per, by, when, f]) => `<li><div class="grow"><strong>${esc(n)}</strong><div class="muted mini">${esc(per)} · ${esc(by)} · ${when}</div></div><a href="#op-reports" data-toast="Download started (mockup).">Download ${f}</a></li>`).join('')}</ul>`, { w: wi('5.3') })}
      </div>
      <div style="margin-top:16px">${panel('Scheduled reports', table(['Report', 'What it covers', 'How often', 'Sent to', 'Next', '<span class="mutating">Change</span>'], reportSchedules.map(([n, sc, cad, to, next]) =>
        `<tr><td><strong>${esc(n)}</strong></td><td class="wrap mini">${esc(sc)}</td><td>${esc(cad)}</td><td>${esc(to)}</td><td class="muted">${next}</td><td class="mutating"><button class="btn btn-white btn-sm" type="button">Edit</button> <button class="btn btn-white btn-sm" type="button">Pause</button></td></tr>`)),
        { w: wi('5.4'), right: '<button class="btn btn-white btn-sm mutating" type="button" data-toast="New schedule form (mockup).">New schedule</button>', flush: true })}</div>`;
  }
  function reportSplitTable() {
    return table([`Tag (${reportSplit})`, '>Domains', '>Fully web-compliant', '>Fully email-compliant', '>Open threat exposures'], tagSplit[reportSplit].map(([v, n, w, m, x]) =>
      `<tr><td>${v === 'untagged' ? '<span class="muted">No tag</span>' : `<span class="tag"><i>${reportSplit}:</i>${esc(v)}</span>`}</td><td class="r num">${fmt(n)}</td><td class="r num">${w.toFixed(1)}%</td><td class="r num">${m.toFixed(1)}%</td><td class="r num">${x}</td></tr>`));
  }
  function bindReports() { $('#rp-split').addEventListener('change', (ev) => { reportSplit = ev.target.value; $('#rp-body').innerHTML = reportSplitTable(); }); }

  // ───────── Operator · Org settings (org admins only) ─────────
  let settingsTab = 'users';
  function viewOpSettings(scope) {
    const tabs = [['users', 'Users'], ['teams', 'Teams'], ['tags', 'Tags'], ['email', 'Primary email domain'], ['sla', 'Due dates (SLA)'], ['cvd', 'Disclosure program'], ['integrations', 'Integrations'], ['audit', 'Audit log']];
    return crumbs('Operator', esc(scope), 'Org settings') +
      pageHead('Org settings', `Settings for ${esc(scope.replace(/ \(\d+\)$/, ''))}. Only org admins and owners see this page. Every change is audit-logged. ${wi('1.4')}`) +
      sectionLayout('settings', tabs.map(([k, l]) => ({ id: k, title: l, wi: k === 'teams' ? '1.11' : '', render: () => settingsPane(scope, k) })));
  }
  function teamStats(tm) {
    const open = exposures.filter((e) => isOpen(e) && e.as && e.as.team === tm.name);
    return { open: open.length, overdue: open.filter((e) => e.dueDays < 0).length, owns: domains.filter((d) => d.owner && d.owner.team === tm.name).length, sla: { 'Web platform': 91, 'Email and DNS': 88, Network: 79 }[tm.name] || 90 };
  }
  function settingsPane(scope, tab) {
    const key = orgKeys()[0], people = PEOPLE[key], teams = TEAMS.filter((tm) => tm.org === key), me = persona().name;
    if (tab === 'users') return table(['Person', 'Role', ...(teams.length ? ['Teams'] : []), 'Can accept risk', 'Last sign-in', '~Email', ''], people.map(([n, em, r, ra, last]) => {
      const self = n === me, tms = teams.filter((tm) => tm.members.includes(n)).map((tm) => tm.name);
      return `<tr><td><strong>${esc(n)}</strong>${self ? ' <span class="muted mini">(you)</span>' : ''}</td><td>${esc({ admin: 'Admin', owner: 'Owner', user: 'User' }[r])}</td>${teams.length ? `<td>${tms.length ? tms.map(esc).join(', ') : '<span class="muted">No team</span>'}</td>` : ''}
        <td><label class="switch" ${self ? 'title="You can\'t grant or remove your own risk authority"' : ''}><input type="checkbox" ${ra ? 'checked' : ''} ${self ? 'disabled' : `data-toast="Risk authority ${ra ? 'removed from' : 'given to'} ${esc(n)}. Audit-logged (mockup)."`} aria-label="${esc(n)} can accept risk">${ra ? 'Yes' : 'No'}</label></td>
        <td class="muted">${last}</td><td class="tech-col mono mini">${esc(em)}</td><td><button class="btn btn-white btn-sm" type="button">Edit</button></td></tr>`;
    })) + `<p class="note">An owner or admin gives someone the authority to accept risk, never themselves. Only they can approve an accepted risk, and never their own request. ${wi('4.3')}</p><button class="btn btn-primary btn-sm" type="button" data-toast="Invitation sent (mockup).">Invite someone</button>`;
    if (tab === 'teams') {
      if (!teams.length) return `<div class="empty-state"><h2>You haven't set up teams</h2><p>Teams are optional. Smaller organizations usually assign work to people, and that's how this organization works today. If you split the work later, create a team and new findings go to the team that owns each domain.</p><button class="btn btn-primary" type="button" data-toast="New team form (mockup).">Create a team</button></div>`;
      return `<p class="block-lede">Teams own domains and receive their findings. When Tracker finds a new problem, it goes to the team that owns the domain. Assigning work to a team notifies its members, or its shared inbox if it has one.</p>
        ${table(['Team', 'Members', '>Domains owned', '>Open work', '>Fixed on time', 'Shared inbox', ''], teams.map((tm) => { const s = teamStats(tm);
          return `<tr><td><strong>${esc(tm.name)}</strong><div class="muted mini">${esc(tm.desc)}</div></td><td class="wrap">${tm.members.map(esc).join(', ')}</td><td class="r num">${s.owns}</td><td class="r num"><a href="#op-exposures" data-team="${esc(tm.name)}">${s.open}</a>${s.overdue ? ` <span class="due-breach">(${s.overdue} overdue)</span>` : ''}</td><td class="r num">${s.sla}%</td>
            <td>${tm.contact ? `<span class="mono mini">${esc(tm.contact)}</span>` : '<span class="muted">None, members are notified</span>'}</td><td><button class="btn btn-white btn-sm" type="button" data-toast="Edit ${esc(tm.name)}: name, description, inbox and members (mockup).">Edit</button></td></tr>`; }))}
        <button class="btn btn-primary btn-sm" type="button" data-toast="New team form (mockup).">Create a team</button>
        <p class="note">A person can be in more than one team. Teams never span organizations. Department and TBS exec views stay per organization. ${wi('1.11')} ${wi('5.1')} ${techMono('Organization.teams · Team.summary')}</p>
        <p class="callout"><svg aria-hidden="true"><use href="#i-info"/></svg><span><b>Still to decide.</b> Whether teams need a lead, and what happens to work when a team is deleted. The proposal: work held by a person stays with them, and work held only by the team goes back to "No owner yet".</span></p>`;
    }
    if (tab === 'tags') return table(['Category', 'Tag', '>Domains', ''], operatorTags.map(([c, l, n]) =>
      `<tr><td>${c}</td><td><span class="tag"><i>${c}:</i>${esc(l)}</span></td><td class="r num">${n}</td><td><button class="btn btn-white btn-sm" type="button">Rename</button> <button class="btn btn-white btn-sm" type="button">Remove</button></td></tr>`)) +
      `<p class="note">Add tags from the shared catalogue. Tags set by system rules (technology, status and some hosting) can't be edited here. ${wi('1.10')}</p>`;
    if (tab === 'sla') return `<p class="block-lede">Tracker sets each finding's due date from these values and its severity. A known exploited flaw uses the KEV date when it is earlier. People can change a date if they give a reason.</p>` +
      table(['Severity', 'GC baseline', 'Your policy', ''], slaPolicy.map(([c, base, mine]) =>
        `<tr><td>${sevLabel({ Critical: 'critical', High: 'high', Medium: 'medium', Low: 'low' }[c])}</td><td class="num">${base}</td><td><input class="savedview" style="width:80px" value="${mine}" aria-label="${c} due within"></td><td>${base === mine ? '<span class="muted">Same as the baseline</span>' : pill('st-warn', 'i-warn', 'Longer than the baseline')}</td></tr>`)) +
      `<p class="note">Set under your patch management plan (DSD 4.3.27). Due dates apply to both kinds of finding. ${wi('4.2')}</p><button class="btn btn-primary" type="button" data-toast="Policy saved. Audit-logged (mockup).">Save</button>`;
    if (tab === 'cvd') return `<p class="reading">The HackerOne connection is healthy. 3 reports are open, and 1 is past five business days.</p>
      <dl class="kv"><dt>Program</dt><dd class="mono">hackerone.com/health-canada (sample)</dd><dt>Joined</dt><dd>3 Mar 2026</dd><dt>Domains in scope</dt><dd>14</dd><dt>Two-way sync</dt><dd>Status changes in Tracker update HackerOne, and the other way round</dd><dt>Researcher data</dt><dd>Kept to a minimum: report ID, title, severity, state and link</dd><dt>Privacy</dt><dd>Privacy impact assessment approved 12 Feb 2026</dd></dl>
      <button class="btn btn-white btn-sm" type="button" data-toast="Sync requested (mockup).">Sync now</button> ${wi('4.5')}`;
    if (tab === 'integrations') return `<h2>Ticketing</h2><ul class="list">
        <li><strong class="grow">ServiceNow</strong>${pill('st-pass', 'i-check', 'Connected')}<span class="muted mini">23 open tickets</span><button class="btn btn-white btn-sm" type="button">Configure</button></li>
        <li><strong class="grow">Jira</strong>${pill('st-unknown', 'i-circle', 'Not set up')}<span class="muted mini">Needs a written arrangement (PGS 4.1.9)</span><button class="btn btn-white btn-sm" type="button">Set up</button></li></ul>
      <h2>API tokens</h2>${table(['Name', 'Created by', 'Expires', 'Last used', '~Scopes'], apiTokens.map(([n, sc, by, , exp, used]) => `<tr><td><strong>${esc(n)}</strong></td><td>${esc(by)}</td><td class="muted">${exp}</td><td class="muted">${used}</td><td class="tech-col mono mini">${esc(sc)}</td></tr>`))}
      <h2>Webhooks</h2>${table(['Address', 'Last delivery', '~Events'], webhooks.map(([u, ev, st, when]) => `<tr><td class="mono mini">${esc(u)}</td><td>${st === 'ok' ? pill('st-pass', 'i-check', when) : pill('st-fail', 'i-x', `Failing since ${when}`)}</td><td class="tech-col mono mini">${esc(ev)}</td></tr>`))}
      <p class="note">Tokens are stored hashed and shown once. Webhook payloads are signed and retried. ${wi('4.4')}</p>`;
    if (tab === 'email') return `<div class="form-row" style="margin-bottom:12px"><div class="field"><label for="pe-domain">Primary email domain</label><input id="pe-domain" value="${esc(ORGS[key].apex)}"></div>
        <div class="field"><label for="pe-alias">Reversed-acronym alias</label><input id="pe-alias" value="${key === 'HC' ? 'sc-hc.gc.ca' : 'cepmb-pmprb.gc.ca'}" readonly></div><button class="btn btn-primary" type="button" data-toast="Saved. Audit-logged (mockup).">Save</button></div>
      <p>${pill('st-pass', 'i-check', 'The alias exists and is set up for email')} ${techMono('email1 · email2')}</p>
      <p class="note">Suggested from the domain that sends the most email. This is a recommended practice (DSD-G Email 2.3 to 2.5), never a policy failure. Departments with one bilingual suffix don't need it. ${wi('2.21')}</p>`;
    return auditTable(auditLog.filter((r) => r[4] === ORGS[key].name)) + `<p class="note admin-only"><a href="#admin-audit">Platform audit log</a></p>`;
  }

  // ───────── Operator · Changes (2.5) ─────────
  let changeKind = 'all';
  function viewOpChanges(scope) {
    const list = changes.filter(inScope).filter((c) => changeKind === 'all' || c.kind === changeKind);
    return crumbs('Operator', esc(scope), 'Changes') +
      pageHead('Changes', `What changed on your domains: new names, things that got better or worse, and new software. ${wi('2.5')}`, '<button class="btn btn-white" type="button" data-toast="You\'ll get a daily email digest (mockup).">Email me a daily digest</button>') +
      `<div class="seg" role="group" aria-label="Show">${[['all', 'Everything'], ['action', 'Needs action'], ['good', 'Improvements'], ['discovery', 'New names'], ['info', 'For information']].map(([k, l]) => `<button type="button" data-change-kind="${k}" aria-pressed="${changeKind === k}">${l}</button>`).join('')}</div>
      <ul class="feed">${list.map((c) => `<li>${pill(...CHANGE_KIND[c.kind])}<div class="grow"><p>${esc(c.text)}: ${domainByName[c.asset] ? domainLink(c.asset) : c.asset.match(/^\d/) ? ipLink(c.asset) : esc(c.asset)}</p>${techMono(c.tech)} ${wi(c.wi)}</div><span class="muted num">${c.ago}</span></li>`).join('') || '<li class="empty">Nothing in this view.</li>'}</ul>`;
  }


  // ───────── Exec · shared ─────────
  // Two headline compliance measures (C1), each with a one-line reading.
  function headline(web, mail, webPrev, mailPrev) {
    const one = (label, v, prev, w) => `<div class="hl"><div class="hl-label">${label} ${wi(w)}</div><div class="hl-value">${v.toFixed(1)}<small>%</small></div><p class="hl-reading">${delta(v, prev)}. The target is 90%.</p>${meter(+v.toFixed(1), 90, label)}</div>`;
    return `<div class="headline">${one('Fully web-compliant', web, webPrev, '1.8')}${one('Fully email-compliant', mail, mailPrev, '1.6')}</div>`;
  }
  const measure = (label, value, reading, w) => `<div class="measure"><div class="m-label">${label} ${wi(w)}</div><div class="m-value">${value}</div><p class="m-reading">${reading}</p></div>`;
  function lineChart(el, series, labels, lo, hi) {
    if (!el) return;
    const Wd = 720, H = 270, L = 40, R = 170, T = 12, B = 28;
    const x = (i) => L + (i * (Wd - L - R)) / (labels.length - 1);
    const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const ticks = []; for (let v = lo; v <= hi; v += 10) ticks.push(v);
    let s = `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Full compliance, December 2025 to November 2026. ${series.map((sr) => `${sr.name} rose from ${sr.values[0]}% to ${sr.values[sr.values.length - 1]}%`).join('; ')}.">`;
    s += ticks.map((v) => `<line x1="${L}" x2="${Wd - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join('');
    s += labels.map((m, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${m}</text>`).join('');
    const ends = series.map((sr) => ({ sr, y: y(sr.values[sr.values.length - 1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
    series.forEach((sr) => {
      s += `<path d="${sr.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')}" fill="none" stroke="${sr.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      const li = sr.values.length - 1;
      s += `<circle cx="${x(li)}" cy="${y(sr.values[li])}" r="4" fill="${sr.color}" stroke="var(--bg-surface)" stroke-width="2"/>`;
    });
    ends.forEach(({ sr, y: ly }) => { s += `<text class="lbl" x="${Wd - R + 10}" y="${ly + 4}">${sr.name.replace('Fully ', '')} ${sr.values[sr.values.length - 1].toFixed(1)}%</text>`; });
    s += `<line class="xhair" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="var(--fg-muted)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>`;
    s += `<g class="xdots"></g><rect x="${L}" y="${T}" width="${Wd - L - R}" height="${H - T - B}" fill="transparent" class="hit"/></svg><div class="tooltip" hidden></div>`;
    el.innerHTML = s;
    const svg = el.querySelector('svg'), tip = el.querySelector('.tooltip'), xh = el.querySelector('.xhair'), dots = el.querySelector('.xdots'), hit = el.querySelector('.hit');
    hit.addEventListener('mousemove', (ev) => {
      const r = svg.getBoundingClientRect(), px = ((ev.clientX - r.left) / (r.width || 1)) * Wd;
      const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - L) / (Wd - L - R)) * (labels.length - 1))));
      xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
      dots.innerHTML = series.map((sr) => `<circle cx="${x(i)}" cy="${y(sr.values[i])}" r="4" fill="${sr.color}" stroke="var(--bg-surface)" stroke-width="2"/>`).join('');
      tip.innerHTML = `<strong>${labels[i]} ${i === 0 ? 2025 : 2026}</strong>` + series.map((sr) => `<div class="row"><span><i class="swatch" style="background:${sr.color}"></i> ${sr.name}</span><span class="num">${sr.values[i].toFixed(1)}%</span></div>`).join('');
      tip.hidden = false;
      tip.style.left = Math.min(r.width - 190, (x(i) / Wd) * r.width + 12) + 'px'; tip.style.top = '8px';
    });
    hit.addEventListener('mouseleave', () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); dots.innerHTML = ''; });
  }
  const rankList = (rows, max, fmtV) => `<div class="rank">${rows.map(([name, v]) => `<div class="rank-row"><span class="name"><a href="#gc-department" data-dept="${esc(name)}" title="${esc(name)}">${esc(name)}</a></span><span class="track"><span style="width:${(v / max) * 100}%"></span></span><span class="num r">${fmtV(v)}</span></div>`).join('')}</div>`;
  const gap = (d) => +(200 - d[1] - d[2]).toFixed(1);

  // ───────── Exec · GC overview ─────────
  let rankBy = 'gap';
  function rankParts() {
    const rows = depts.map((d) => [d[0], rankBy === 'gap' ? gap(d) : d[12]]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const top = rows.slice(0, 3).map((r) => r[0]);
    const reading = rankBy === 'gap' ? `${top[0]}, ${top[1]} and ${top[2]} are furthest from full compliance.` : `${top[0]} has the most open critical exposures (${rows[0][1]}), then ${top[1]} and ${top[2]}.`;
    const chart = rankList(rows, rows[0][1] || 1, (v) => (rankBy === 'gap' ? `${v.toFixed(1)} pts` : v));
    const tbl = table(['Department', '>Fully web-compliant', '>Fully email-compliant', rankBy === 'gap' ? '>Gap to full compliance' : '>Open critical exposures'], rows.map(([n, v]) => { const d = depts.find((x) => x[0] === n); return `<tr><td><a href="#gc-department" data-dept="${esc(n)}">${esc(n)}</a></td><td class="r num">${d[1].toFixed(1)}%</td><td class="r num">${d[2].toFixed(1)}%</td><td class="r num">${rankBy === 'gap' ? v.toFixed(1) + ' pts' : v}</td></tr>`; }));
    return { reading, chart, tbl };
  }
  function viewGcOverview() {
    const web = +pct(gc.web[3], gc.total), mail = +pct(gc.mail[3], gc.total), rk = rankParts();
    const tw = trend[0].values, tm = trend[1].values;
    const trendTable = table(['Month', '>Fully web-compliant', '>Fully email-compliant'], months.map((m, i) => `<tr><td>${m} ${i === 0 ? 2025 : 2026}</td><td class="r num">${tw[i].toFixed(1)}%</td><td class="r num">${tm[i].toFixed(1)}%</td></tr>`));
    const notFull = gc.web.slice(0, 3), mostAt = notFull.indexOf(Math.max(...notFull));
    const mixChart = `<div class="mini">Web</div>${stack(gc.web.map((v) => +pct(v, gc.total)), 'Web step mix')}<div class="mini" style="margin-top:12px">Email</div>${stack(gc.mail.map((v) => +pct(v, gc.total)), 'Email step mix', MAIL_STEPS)}<div class="legend-inline">${WEB_STEPS.map((s, i) => `<span><i class="swatch s${i + 1}"></i>Step ${i + 1}: ${s} / ${MAIL_STEPS[i]}</span>`).join('')}</div>`;
    const mixTable = table(['Step', '>Web domains', '>Email domains'], WEB_STEPS.map((s, i) => `<tr><td>${i + 1} · ${s} / ${MAIL_STEPS[i]}</td><td class="r num">${fmt(gc.web[i])} (${pct(gc.web[i], gc.total)}%)</td><td class="r num">${fmt(gc.mail[i])} (${pct(gc.mail[i], gc.total)}%)</td></tr>`));
    return crumbs('Exec', 'Government of Canada', 'Overview') +
      pageHead('Government of Canada overview', 'How close departments are to full web and email compliance, and where the biggest risks are. Every number opens the departments behind it.',
        '<label class="quiet-select"><span>Period</span><select><option>Last 12 months</option><option>Last 90 days</option><option>Fiscal year 2026 to 2027</option></select></label><a class="btn btn-white" href="#gc-reports">Briefing pack</a>') +
      headline(web, mail, tw[tw.length - 2], tm[tm.length - 2]) +
      `<h2 class="section-h">Threat exposure <span class="muted section-sub">Counted separately from compliance</span></h2>
      <div class="measures">
        ${measure('Open critical exposures', '142', 'Down 18 since October.', '5.1')}
        ${measure('Known exploited flaws still open', '37', 'Up 4 since October. These are fixed first.', '3.1')}
        ${measure('Median time to fix a critical', '3.4 days', 'The baseline is 2 days (48 hours).', '5.1')}
        ${measure('Fixed on time', '83%', 'Up 2 points since October. Measured against each department\'s policy.', '4.2')}
      </div>` +
      chartBlock('trend', 'Are we improving?', `Yes. Full web compliance rose ${(tw[tw.length - 1] - tw[0]).toFixed(1)} points and full email compliance rose ${(tm[tm.length - 1] - tm[0]).toFixed(1)} points in 12 months.`, '<div class="chart" id="trend"></div>', trendTable, { w: wi('1.6') }) +
      `<section class="qa" aria-labelledby="rank-q"><div class="qa-head"><h2 id="rank-q">Which departments need help most?</h2>${wi('1.8')}${wi('5.1')}
        <div class="seg seg-sm" role="group" aria-label="Rank by"><button type="button" data-rank-by="gap" aria-pressed="${rankBy === 'gap'}">Gap to full compliance</button><button type="button" data-rank-by="crit" aria-pressed="${rankBy === 'crit'}">Open critical exposures</button></div>
        <button class="btn btn-white btn-sm" type="button" data-chart-toggle="rank" aria-controls="rank-chart rank-table">View as table</button></div>
        <p class="reading" id="rank-reading">${esc(rk.reading)}</p><div id="rank-chart" class="qa-chart">${rk.chart}</div><div id="rank-table" class="qa-table" hidden>${rk.tbl}</div>
        <a class="card-link" href="#gc-departments">See every department</a></section>` +
      chartBlock('mix', 'Where are domains on the roadmap?', `${pct(gc.web[3], gc.total)}% of domains are at the last web step. Of the rest, most are at step ${mostAt + 1} (${WEB_STEPS[mostAt]}).`, mixChart, mixTable, { w: wi('1.8') }) +
      `<section class="block" aria-labelledby="aw-h"><h2 id="aw-h">Also worth knowing</h2><ul class="plain-list">
        <li>${untrustedGcTotal} certificates come from untrusted authorities, in ${Object.keys(untrustedByDept).length} departments. ${wi('2.25')}</li>
        <li>268 certificates expire in the next 30 days, across 61 departments. ${wi('2.4')}</li>
        <li>Tracker checks ${fmt(gc.total)} approved domains: ${fmt(gc.public)} public and ${fmt(gc.internal)} internal. ${wi('1.2')}</li>
        <li>412 new domains were found in the last 30 days, from weekly discovery and certificate logs. ${wi('2.5')}</li>
        <li>78.6% of assets have an owner and a criticality set. 9.4% of new names still need review. ${wi('1.5')}</li></ul></section>` +
      `<section class="block" aria-labelledby="adv-h"><div class="block-head"><h2 id="adv-h">Active CCCS alerts</h2>${wi('3.3')}</div>${advisoriesTable()}</section>`;
  }
  function advisoriesTable() {
    return table(['Alert', 'Affects', '>Departments', '>Domains', 'Patched', '', '~Issued'], advisories.map(([id, prod, range, dpt, a, rem, date]) =>
      `<tr><td><strong>${esc(prod)}</strong> ${techMono(id)}</td><td><span class="mono">${esc(range)}</span></td><td class="r num">${dpt}</td><td class="r num">${a}</td><td><span class="progress-wrap"><span class="progress"><span style="width:${rem}%"></span></span><span class="num">${rem}%</span></span></td><td><a href="#gc-advisories" data-patch="${esc(prod)}|${esc(range)}">Patch list</a></td><td class="tech-col muted">${date}</td></tr>`));
  }

  // ───────── Exec · Department scorecards ─────────
  // Default columns (C1): department, fully web-compliant, fully email-compliant, open critical exposures, trend. Optional column groups behind "Columns".
  const DEPT_OPT = [['mix', 'Roadmap step mix'], ['controls', 'Pass rate for each check'], ['mailenc', 'Email encryption'], ['exposure', 'Exposure score'], ['mttr', 'Median time to fix'], ['sla', 'Fixed on time'], ['types', 'Finding counts by type'], ['coverage', 'Coverage']];
  const dstate = { sort: 'web', tag: 'All', view: 'ranking' };
  function viewGcDepartments() {
    const tags = ['All', ...new Set(depts.flatMap((d) => d[16]))];
    const best = depts.slice().sort((a, b) => b[1] - a[1]).slice(0, 2).map((d) => d[0]), low = depts.filter((d) => d[1] < 60).length;
    return crumbs('Exec', 'Government of Canada', 'Departments') +
      pageHead('Department scorecards', `${best[0]} and ${best[1]} lead. ${low} ${pl(low, 'department is', 'departments are')} below 60% fully web-compliant. Choose a department to open it. ${wi('1.5')} ${wi('5.2')}`) +
      `<div class="worklist-panel panel">
        <div class="toolbar">
          <div class="seg" role="group" aria-label="View"><button type="button" data-dept-view="ranking" aria-pressed="${dstate.view === 'ranking'}">Ranking</button><button type="button" data-dept-view="heatmap" aria-pressed="${dstate.view === 'heatmap'}">Heatmap</button></div>${wi('1.6')}
          <div class="toolbar-right">${columnsControl('dept', DEPT_OPT, 'Columns')}</div>
        </div>
        <div class="toolbar toolbar-sub">
          <label class="quiet-select"><span>Policy scope</span><select id="d-scope"><option>All verified</option><option>PSD</option><option>PGS</option></select></label>
          <label class="quiet-select"><span>Reach</span><select id="d-reach2"><option>Public and internal</option><option>Public only</option><option>Internal only</option></select></label>${wi('1.2')}
          <span class="chips" role="group" aria-label="Tag">${tags.map((tg) => `<button class="chip" type="button" data-dtag="${esc(tg)}" aria-pressed="${dstate.tag === tg}">${tg === 'All' ? 'All tags' : esc(tg)}</button>`).join('')}</span>${wi('1.10')}
        </div>
        <div class="tbl-wrap" id="dept-wrap"></div>
        <p class="note dept-note">Counts cover approved domains only. Accepted findings have their own column. Agents of Parliament are included and labelled (PSD 6.4.3).</p>
      </div>`;
  }
  const heat = (v) => `<td class="r heat num" style="background:color-mix(in srgb, var(--heat) ${Math.min(70, Math.round((100 - v) * 2.6))}%, transparent)">${v.toFixed(1)}</td>`;
  const spark = (vals) => {
    const lo = Math.min(...vals) - 0.5, hi = Math.max(...vals) + 0.5;
    const pts = vals.map((v, i) => [2 + (i * 78) / (vals.length - 1), 21 - ((v - lo) / (hi - lo)) * 18]);
    return `<svg class="spark" viewBox="0 0 84 24" aria-hidden="true"><path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('')}" fill="none" stroke="var(--chart-1)" stroke-width="1.6"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.6" fill="var(--chart-1)"/></svg>`;
  };
  function renderDepts() {
    const wrap = $('#dept-wrap'); if (!wrap) return;
    const idx = { web: 1, mail: 2, crit: 12 };
    const rows = depts.filter((d) => dstate.tag === 'All' || d[16].includes(dstate.tag));
    rows.sort((a, b) => (dstate.sort === 'name' ? a[0].localeCompare(b[0]) : dstate.sort === 'crit' ? b[12] - a[12] : b[idx[dstate.sort]] - a[idx[dstate.sort]]));
    const sortBtn = (k, l) => `<button type="button" data-dsort="${k}" aria-sort="${dstate.sort === k ? (k === 'name' ? 'ascending' : 'descending') : 'none'}">${l}${dstate.sort === k ? ' <span aria-hidden="true">▾</span>' : ''}</button>`;
    const deptCell = (d) => `<td><a href="#gc-department" data-dept="${esc(d[0])}">${esc(d[0])}</a>${aopBadge(d)}</td>`;
    if (dstate.view === 'heatmap') {
      const ctl = [['HTTPS', 5], ['HSTS', 6], ['TLS', 7], ['SPF', 8], ['DKIM', 9], ['DMARC', 10]];
      wrap.innerHTML = `<p class="reading">Darker cells are further from 100%. Email signing (DKIM) is the weakest check in most departments.</p><table><caption class="sr-only">Department by check heatmap, pass rate in percent</caption><thead><tr><th>${sortBtn('name', 'Department')}</th><th class="r">${sortBtn('web', 'Web full')}</th><th class="r">${sortBtn('mail', 'Email full')}</th>${ctl.map(([c]) => `<th class="r">${c}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((d) => `<tr>${deptCell(d)}${heat(d[1])}${heat(d[2])}${ctl.map(([, i]) => heat(d[i])).join('')}</tr>`).join('')}</tbody></table>
        <p class="note">Shading shows the gap to 100%. Exposure is added to the heatmap in 5.2.</p>`;
      return;
    }
    const has = (k) => colPrefs.dept.has(k);
    const head = [`<th>${sortBtn('name', 'Department')}</th>`, `<th class="r">${sortBtn('web', 'Fully web-compliant')}</th>`, `<th class="r">${sortBtn('mail', 'Fully email-compliant')}</th>`, `<th class="r">${sortBtn('crit', 'Open critical exposures')}</th>`, '<th>Trend, 6 months</th>'];
    if (has('mix')) head.push(`<th>Web step mix ${wi('1.8')}</th><th>Email step mix</th>`);
    if (has('controls')) head.push(...['HTTPS', 'HSTS', 'TLS', 'SPF', 'DKIM', 'DMARC'].map((c) => `<th class="r">${c}</th>`));
    if (has('mailenc')) head.push(`<th class="r" title="Share of email domains whose mail servers all offer TLS 1.2 or higher">Email servers on TLS 1.2+ ${wi('2.26')}</th>`, '<th class="r" title="Share of email domains where sending servers must encrypt: MTA-STS in enforce mode, or DANE">Senders must encrypt (MTA-STS or DANE)</th>');
    if (has('exposure')) head.push(`<th class="r">Exposure score ${wi('3.2')}</th>`);
    if (has('mttr')) head.push('<th class="r">Median time to fix</th>');
    if (has('sla')) head.push('<th class="r">Fixed on time</th>');
    if (has('types')) head.push(...TYPE_COLS.map(([l, tg, w]) => `<th class="r" title="${esc(tg)}">${esc(l)} ${wi(w)}</th>`));
    if (has('coverage')) head.push('<th class="r">Owner set</th><th class="r">New names unreviewed</th>');
    wrap.innerHTML = `<table id="dept-table"><caption class="sr-only">Department scorecards</caption><thead><tr>${head.join('')}</tr></thead><tbody>${rows.map((d) => {
      const tr = d[15][d[15].length - 1] - d[15][0];
      return `<tr>${deptCell(d)}<td class="r num">${d[1].toFixed(1)}%</td><td class="r num">${d[2].toFixed(1)}%</td><td class="r num">${d[12] || '<span class="muted">0</span>'}</td>
        <td><span class="trend">${spark(d[15])}<span>${tr >= 0 ? 'Up' : 'Down'} ${Math.abs(tr).toFixed(1)}</span></span></td>
        ${has('mix') ? `<td style="min-width:110px">${stack(d[3], 'Web step mix')}</td><td style="min-width:110px">${stack(d[4], 'Email step mix', MAIL_STEPS)}</td>` : ''}
        ${has('controls') ? [5, 6, 7, 8, 9, 10].map((k) => `<td class="r num">${d[k].toFixed(1)}</td>`).join('') : ''}
        ${has('mailenc') ? mailEnc(d).map((v) => `<td class="r num">${v.toFixed(1)}%</td>`).join('') : ''}
        ${has('exposure') ? `<td class="r num">${d[11]}</td>` : ''}${has('mttr') ? `<td class="r num">${d[13].toFixed(1)} days</td>` : ''}${has('sla') ? `<td class="r num">${d[14]}%</td>` : ''}
        ${has('types') ? typeCounts(d).map((v) => `<td class="r num">${v || '<span class="muted">0</span>'}</td>`).join('') : ''}
        ${has('coverage') ? coverage(d).map((v) => `<td class="r num">${v}%</td>`).join('') : ''}</tr>`;
    }).join('')}</tbody></table>`;
  }
  let deptsBound = false;
  function bindDepts() {
    const root = $('#view');
    if (!deptsBound) root.addEventListener('click', (ev) => {
      if (current !== 'gc-departments') return;
      const s = ev.target.closest('[data-dsort]'); if (s) { dstate.sort = s.dataset.dsort; renderDepts(); return; }
      const tg = ev.target.closest('[data-dtag]'); if (tg) { dstate.tag = tg.dataset.dtag; $$('[data-dtag]').forEach((x) => x.setAttribute('aria-pressed', x === tg)); renderDepts(); return; }
      const v = ev.target.closest('[data-dept-view]'); if (v) { dstate.view = v.dataset.deptView; $$('[data-dept-view]').forEach((x) => x.setAttribute('aria-pressed', x === v)); renderDepts(); }
    });
    deptsBound = true;
    bindColumns('dept', renderDepts);
    renderDepts();
  }

  // ───────── Exec · Department detail ─────────
  let deptName = 'Health Canada';
  function deptActions(d) {
    if (d[0] === 'Health Canada') return groupActions(exposures.filter((e) => e.org === 'HC')).slice(0, 3).map((a) => [a.title, impactText(a)]);
    const ctl = [['HTTPS', 5, 'Set up secure connections (HTTPS)'], ['HSTS', 6, 'Enforce secure connections (HSTS)'], ['TLS', 7, 'Turn off old encryption (TLS 1.0 and 1.1)'], ['SPF', 8, 'List approved email senders (SPF)'], ['DKIM', 9, 'Use stronger email signing keys (DKIM)'], ['DMARC', 10, 'Set up email spoofing protection (DMARC)']];
    return ctl.sort((a, b) => d[a[1]] - d[b[1]]).slice(0, 3).map(([, i, txt]) => [`${txt}: ${(100 - d[i]).toFixed(1)}% of domains still fail`, 'The lowest pass rates in this department.']);
  }
  function viewGcDepartment() {
    const d = depts.find((x) => x[0] === deptName) || depts[0];
    const mixTable = table(['Step', '>Web', '>Email'], WEB_STEPS.map((s, i) => `<tr><td>${i + 1} · ${s} / ${MAIL_STEPS[i]}</td><td class="r num">${d[3][i]}%</td><td class="r num">${d[4][i]}%</td></tr>`));
    return crumbs('Exec', '<a href="#gc-departments">Departments</a>', esc(d[0])) +
      pageHead(esc(d[0]) + aopBadge(d), `The same measures as the GC overview, for one department. Read-only. ${wi('1.6')}`, `<a class="btn btn-primary" href="#op-overview" data-drill="${esc(d[0])}">Open its operator view (read-only)</a>`) +
      headline(d[1], d[2], d[15][d[15].length - 2], d[2] - 0.9) +
      `<div class="measures">
        ${measure('Open critical exposures', d[12], d[12] ? 'Threat exposure, counted separately.' : 'None open.', '5.1')}
        ${measure('Median time to fix', `${d[13].toFixed(1)} days`, 'For findings fixed in the last 90 days.', '5.1')}
        ${measure('Fixed on time', `${d[14]}%`, 'Against the department\'s own policy.', '4.2')}
        ${measure('Certificates from untrusted authorities', untrustedByDept[d[0]] || 0, 'Sample data.', '2.25')}
      </div>
      <section class="block" aria-labelledby="dd-ns"><h2 id="dd-ns">What would help this department most</h2><ol class="plain-list numbered">${deptActions(d).map(([a, why]) => `<li><b>${esc(a)}</b><br><span class="muted">${esc(why)}</span></li>`).join('')}</ol></section>
      <div class="grid cols-2">
        ${panel('Where are its domains on the roadmap?', chartBlock('dmix', 'Roadmap mix', `${d[3][3]}% of web domains and ${d[4][3]}% of email domains are at the last step.`, `<div class="mini">Web</div>${stack(d[3], 'Web step mix')}<div class="mini" style="margin-top:12px">Email</div>${stack(d[4], 'Email step mix', MAIL_STEPS)}`, mixTable, { w: wi('1.8'), level: 'h3' }))}
        ${panel('Furthest from full compliance', d[0] === 'Health Canada' ? `<ul class="list">${domains.filter((x) => x.org === 'HC' && ((x.web != null && x.web < 3) || x.mail < 3)).sort((a, b) => ((a.web ?? 3) + a.mail) - ((b.web ?? 3) + b.mail)).slice(0, 6).map((x) => `<li><span class="grow mono">${esc(x.name)}</span><span class="mini">Web ${esc(stepText(WEB_STEPS, x.web))} · Email ${esc(stepText(MAIL_STEPS, x.mail))}</span></li>`).join('')}</ul>` : '<p class="muted">Open the operator view to see this department\'s domains.</p>', { w: wi('3.2') })}
      </div>
      <details class="disclosure"><summary>Finding counts by type ${wi('5.1')}</summary>${table(TYPE_COLS.map(([l]) => '>' + l), [`<tr>${typeCounts(d).map((v) => `<td class="r num">${v}</td>`).join('')}</tr>`])}</details>`;
  }

  // ───────── Exec · Threat and advisory impact ─────────
  let patchPreset = null;
  function viewGcAdvisories() {
    return crumbs('Exec', 'Government of Canada', 'Advisories and patches') +
      pageHead('Alerts and patches', `For each CCCS alert or known exploited flaw: which departments and domains are affected, and how much is patched. ${wi('1.9')} ${wi('3.1')} ${wi('3.3')}`) +
      rollupSection('groll', true, false) +
      (() => { const low = [...advisories].sort((a, b) => a[5] - b[5])[0], wide = [...advisories].sort((a, b) => b[3] - a[3])[0];
        return `<p class="reading lead-reading">${esc(low[1])} is the least patched: ${low[5]}% of affected domains, in ${low[3]} departments. ${esc(wide[1])} affects the most departments (${wide[3]}).</p>`; })() + advisoriesTable() + `<div style="margin-top:20px">${componentSearch('cs-gc', { gcWide: true })}</div>`;
  }

  // ───────── Exec · Policy compliance (3.4) ─────────
  function viewGcPolicy() {
    const target = 90, at = policyReqs.filter((r) => r[3] >= target).length, worst = policyReqs.slice().sort((a, b) => a[3] - b[3]).slice(0, 2);
    return crumbs('Exec', 'Government of Canada', 'Policy compliance') +
      pageHead('Policy compliance', `${at} of ${policyReqs.length} requirements in DSD Appendix G are at the 90% target. The biggest gaps are ${worst.map((r) => `${r[2].charAt(0).toLowerCase() + r[2].slice(1)} (${r[3]}%)`).join(' and ')}. ${wi('3.4')}`,
        '<label class="quiet-select"><span>Policy scope</span><select><option>All verified</option><option>PSD</option><option>PGS</option></select></label>') +
      [['Web', 'Websites'], ['Email', 'Email'], ['DNS', 'DNS'], ['Sys', 'System management'], ['Other', 'Hosting, printers and remote access']].map(([area, label]) => `<section class="block" aria-labelledby="pol-${area}"><h2 id="pol-${area}">${label}</h2>
        ${table(['Requirement', '>Compliant', 'Gap to 90%', '~Clause', '~Guidance tags'], policyReqs.filter((r) => r[0] === area).map(([, clause, req, v, tags, w]) =>
          `<tr><td class="wrap">${esc(req)} ${wi(w)}</td><td class="r num">${v.toFixed(1)}%</td><td>${v >= target ? pill('st-pass', 'i-check', 'At target') : `<span class="progress-wrap"><span class="progress"><span style="width:${v}%"></span></span><span class="num">${(target - v).toFixed(1)} points short</span></span>`}</td>
          <td class="tech-col mono mini">${clause}</td><td class="tech-col mono mini">${tags.join(' · ')}</td></tr>`))}</section>`).join('') +
      `<section class="block" aria-labelledby="pol-rec"><h2 id="pol-rec">Recommended practices</h2><p class="block-lede">Scored separately, so they never change a department's policy verdict.</p>
        ${table(['Practice', '>Adopted', '~Tag or source', '~Clause'], recPractices.map(([r, tags, clause, v, w]) => `<tr><td class="wrap">${esc(r)} ${wi(w)}</td><td class="r num">${v.toFixed(1)}%</td><td class="tech-col mono mini">${tags.join(' · ')}</td><td class="tech-col mono mini">${esc(clause)}</td></tr>`).concat(cccsRecs.map(([r, src, v, w]) => `<tr><td class="wrap">${esc(r)} <span class="muted">(CCCS guidance only)</span> ${wi(w)}</td><td class="r num">${v.toFixed(1)}%</td><td class="tech-col mono mini">${esc(src)}</td><td class="tech-col muted mini">CCCS only</td></tr>`)))}</section>`;
  }

  // ───────── Exec · Reports ─────────
  function viewGcReports() {
    return crumbs('Exec', 'Government of Canada', 'Reports') +
      pageHead('Reports', `Briefing packs for PSD 4.3.1 and 4.3.2 monitoring, and Risk and Compliance Process evidence. A snapshot is taken every month. ${wi('5.3')} ${wi('5.4')}`,
        '<label class="quiet-select"><span>Group by</span><select><option>No grouping</option><option>program tag</option><option>Policy scope (PSD or PGS)</option></select></label><button class="btn btn-primary" type="button" data-toast="Briefing pack created. Audit-logged (mockup).">Create briefing pack</button>') +
      `<div class="grid cols-2e">
        ${panel('What is in the November 2026 briefing pack', `<ol class="timeline">
          <li><time>Page 1</time><span><b>Headline:</b> ${pct(gc.web[3], gc.total)}% fully web-compliant, ${pct(gc.mail[3], gc.total)}% fully email-compliant (target 90%)</span></li>
          <li><time>Page 2</time><span><b>Roadmap mix</b> and the 12-month trend</span></li>
          <li><time>Page 3</time><span><b>Threat exposure:</b> 142 open criticals, 37 known exploited, 3.4 days median time to fix, 83% fixed on time</span></li>
          <li><time>Page 4</time><span><b>Departments that need help</b>, by gap and by open criticals</span></li>
          <li><time>Page 5</time><span><b>CCCS alerts</b> and how much is patched</span></li>
          <li><time>Annex</time><span>Department scorecards (CSV), with finding counts by type. Agents of Parliament are labelled.</span></li></ol>`, { w: wi('5.3'), right: '<span class="badge">PDF and CSV</span>' })}
        ${panel('Risk and Compliance Process evidence', `<p class="mini" style="margin:0 0 8px">Departments create their own pack for the deputy head's attestation. TBS sees the same evidence, not the attestation.</p>
          <ul class="list"><li><span class="grow">Security: DSD Appendix G configuration status</span>${techMono('3.4')}</li><li><span class="grow">Security: flaws fixed within the department's SLA</span>${techMono('4.2')}</li><li><span class="grow">Security: accepted risks with a named authority and expiry</span>${techMono('4.3')}</li><li><span class="grow">Technology: domain inventory and discovery coverage</span>${techMono('2.1')}</li></ul>`, { w: wi('5.3') })}
      </div>
      <div class="grid cols-2" style="margin-top:16px">
        ${panel('Recent reports', table(['Report', 'Covers', 'Period', 'Created by', 'Download'], gcReportHistory.map(([n, sc, per, by, when, f]) =>
          `<tr><td><strong>${esc(n)}</strong></td><td class="wrap mini">${esc(sc)}</td><td>${esc(per)}</td><td>${esc(by)} <span class="muted mini">${when}</span></td><td><a href="#gc-reports" data-toast="Download started. Audit-logged (mockup).">${f}</a></td></tr>`)), { w: wi('5.3'), flush: true })}
        ${panel('Schedules', `<ul class="list"><li><div class="grow"><strong>Monthly snapshot</strong><div class="muted mini">1st of the month at 08:00 · briefing pack and scorecards</div></div>${pill('st-pass', 'i-check', 'On')}</li>
          <li><div class="grow"><strong>Quarterly briefing</strong><div class="muted mini">Grouped by program tag · OCIO distribution list</div></div>${pill('st-pass', 'i-check', 'On')}</li></ul>`, { w: wi('5.4') })}
      </div>`;
  }

  // ───────── Admin · TBS review queue (1.3, 4.3) ─────────
  function viewAdminReview() {
    return crumbs('Admin', 'Platform', 'TBS review queue') +
      pageHead('TBS review queue', `Department decisions waiting for TBS. Until you review one, it shows as "Pending TBS review" and the finding still counts. ${tbsQueue.length} are waiting; the oldest is 23 days old. ${wi('1.3')} ${wi('4.3')}`) +
      `<div class="chips" role="group" aria-label="Kind" style="margin-bottom:12px">${['False positive', 'Risk acceptance', 'Reachability override', 'Compensating control'].map((k) => `<button class="chip" type="button" aria-pressed="false">${k}</button>`).join('')}</div>` +
      table(['Request', 'Department', 'Reason', 'Submitted', 'Decision'], tbsQueue.map(([k, f, dept, by, why, when, eff]) =>
        `<tr><td class="wrap"><span class="badge">${esc(k)}</span><div>${esc(f.split('|')[0])} ${techMono(f.split('|')[1])}</div><div class="muted mini">If approved: ${esc(eff.charAt(0).toLowerCase() + eff.slice(1))}</div></td><td>${esc(dept)}<div class="muted mini">${esc(by)}</div></td><td class="wrap mini">${esc(why)}</td><td class="muted">${when}</td>
        <td><button class="btn btn-primary btn-sm" type="button" data-toast="Approved. Numbers update on the next daily rollup. Audit-logged (mockup).">Approve</button> <button class="btn btn-white btn-sm" type="button" data-toast="Rejected with a reason. The department is told (mockup).">Reject</button></td></tr>`)) +
      '<p class="note">Reviewers can\'t change findings or accept risk. They decide whether a department\'s decision changes GC compliance or exposure numbers. Every decision is audit-logged.</p>';
  }

  // ───────── Admin ─────────
  function viewAdminHealth() {
    const sPill = { ok: pill('st-pass', 'i-check', 'Healthy'), degraded: pill('st-warn', 'i-warn', 'Slow'), suspended: pill('st-unknown', 'i-pause', 'Paused') };
    return crumbs('Admin', 'Platform', 'Platform health') +
      pageHead('Platform health', `14 of 16 parts are healthy. The web scanner is slow: 27 scans failed in the last day and are waiting to be retried. ${wi('0.9')}`, '<button class="btn btn-white" type="button" data-toast="Retrying 27 failed scans (mockup).">Retry failed scans</button><button class="btn btn-white" type="button" data-toast="Dispatcher started (mockup).">Run scans now</button>') +
      table(['Part', 'Status', 'Last run', '>Failed, 24 h', '~Trigger', '~Output', '~Backlog', '~Plan'], scanners.map(([n, tr, sub, st, last, fail, back, w]) =>
        `<tr><td class="mono">${n}</td><td>${sPill[st]}</td><td class="num">${last}</td><td class="r num ${fail ? 'due-breach' : ''}">${fail}</td><td class="tech-col muted">${tr}</td><td class="tech-col mono muted mini">${sub}</td><td class="tech-col r num">${back}</td><td class="tech-col">${w ? wi(w) : 'today'}</td></tr>`)) +
      `<p class="note">The EASM integration is retired. ${wi('0.11')} Weekly discovery and the certificate log monitor replace it.</p>
      <nav class="links-row" aria-label="Related"><a href="#admin-flags">Feature flags (${flags.filter((f) => f[2]).length} on)</a><a href="#admin-audit">Audit log</a></nav>`;
  }
  function viewAdminTags() {
    return crumbs('Admin', 'Platform', 'Tags and rules') +
      pageHead('Tags and rules', `One shared tag catalogue for everyone. Each tag has a category, and is set by a system rule or by a person. ${wi('1.10')}`, '<button class="btn btn-white" type="button">Merge tags</button><button class="btn btn-primary" type="button">New rule</button>') +
      `<div class="split">
        ${panel('Categories', table(['Category', 'Examples', 'Set by', '>Uses'], tagCatalogue.map(([c, ex, by, , n]) => `<tr><td>${c}</td><td class="wrap mini">${esc(ex)}</td><td>${by}</td><td class="r num">${fmt(n)}</td></tr>`)), { flush: true })}
        ${panel('System rules', table(['When', 'Tag', '~Rule', '~Version'], tagRules.map(([r, w, tg, v]) => `<tr><td class="mini">${esc(w)}</td><td><span class="tag sys"><svg aria-hidden="true"><use href="#i-cog"/></svg>${esc(tg)}</span></td><td class="tech-col mono">${r}</td><td class="tech-col muted">${v}</td></tr>`)), { flush: true })}
      </div>`;
  }
  function viewAdminOrgs() {
    return crumbs('Admin', 'Platform', 'Organizations') +
      pageHead('Organizations', `Create, verify and archive organizations. Sector and zone are gone; reports group by tags instead. ${wi('0.10')} ${wi('1.4')}`, '<button class="btn btn-primary" type="button" data-toast="New organization form (mockup).">New organization</button>') +
      table(['Organization', 'Verified', '>Domains', 'Teams', '~Acronym', '~Policies', ''], orgs.map(([n, ac, v, dn, pol, aop]) =>
        `<tr><td><strong>${esc(n)}</strong>${aop ? ' <span class="badge">Agent of Parliament</span>' : ''}</td><td>${v ? pill('st-pass', 'i-check', 'Verified') : pill('st-warn', 'i-clock', 'Not verified')}</td><td class="r num">${fmt(dn)}</td><td>${ac === 'HC' ? '3 teams' : '<span class="muted">None</span>'}</td><td class="tech-col mono">${ac}</td><td class="tech-col">${pol}</td>
        <td>${v ? '<button class="btn btn-white btn-sm" type="button">Edit</button>' : '<button class="btn btn-primary btn-sm" type="button" data-toast="Organization verified (mockup).">Verify</button>'}</td></tr>`)) +
      '<p class="note">Agents of Parliament are outside PSD 4.3.1 monitoring (PSD 6.4.3). Tracker includes them and labels them on every scorecard and report.</p>';
  }
  function viewAdminUsers() {
    return crumbs('Admin', 'Platform', 'Users and roles') +
      pageHead('Users and roles', `1,846 people in 98 organizations. 6 hold gc_viewer and 112 can accept risk. Giving someone gc_viewer needs a super admin and is audit-logged. ${wi('1.3')} ${wi('4.3')} ${wi('4.7')}`, '<button class="btn btn-primary" type="button" data-toast="gc_viewer granted. Audit-logged (mockup).">Grant gc_viewer</button>') +
      `<div class="toolbar toolbar-sub"><label class="field-inline"><span class="sr-only">Search people</span><svg aria-hidden="true"><use href="#i-search"/></svg><input id="u-q" type="search" placeholder="Search by email or organization"></label><span class="chips"><button class="chip" type="button" aria-pressed="false">gc_viewer</button><button class="chip" type="button" aria-pressed="false">Can accept risk</button></span></div>` +
      table(['Person', 'Organizations', 'Role', 'Can accept risk', '~gc_viewer granted by', ''], platformUsers.map(([u, o, r, ra, g]) =>
        `<tr><td class="mono">${esc(u)}</td><td class="wrap">${esc(o)}</td><td>${esc(r)}</td><td>${ra ? 'Yes' : '<span class="muted">No</span>'}</td><td class="tech-col mini">${g ? esc(g) : ''}</td><td><button class="btn btn-white btn-sm" type="button">Manage</button></td></tr>`));
  }
  function viewAdminSources() {
    const st = { ok: pill('st-pass', 'i-check', 'Healthy') };
    return crumbs('Admin', 'Platform', 'Sources') +
      pageHead('Data sources', `The feeds Tracker reads, and when each last arrived. Partner pipelines from CCCS and SSC are planned and need agreements first. ${wi('2.11')} ${wi('3.1')}`) +
      table(['Source', 'What it provides', 'Last arrived', 'Status', '~Schedule', '~Volume'], sources.map(([n, k, sch, last, s, vol]) =>
        `<tr><td><strong>${esc(n)}</strong></td><td>${esc(k)}</td><td class="num">${last}</td><td>${st[s]}</td><td class="tech-col muted mono mini">${sch}</td><td class="tech-col">${esc(vol)}</td></tr>`)) +
      `<p class="note">The EASM integration is retired and isn't a source. ${wi('0.11')}</p>
      <section class="block" aria-labelledby="pp-h"><div class="block-head"><h2 id="pp-h">Partner pipelines</h2>${pill('st-unknown', 'i-clock', 'Planned')}${wi('2.11')}</div>
        <p class="block-lede">An aggregated pipeline from CCCS ObservationDeck or SSC attack surface management is a realistic option, like the EASM CVE data and CCCS DMARC data Tracker already holds. Nothing else in Tracker depends on it. It needs design work and an agreement with each partner before it can be built.</p>
        ${table(['Partner', 'What it could bring', 'Where it stands', 'Owner', 'Next review'], partnerPipelines.map(([p, what, stt, own, rev]) => `<tr><td><strong>${p}</strong></td><td class="wrap">${esc(what)}</td><td class="wrap">${pill('st-unknown', 'i-clock', stt.startsWith('Draft') ? 'Agreement pending' : 'Design needed')}<div class="muted mini">${esc(stt)}</div></td><td>${esc(own)}</td><td class="muted">${esc(rev)}</td></tr>`))}
        <h3 class="sub-h">Questions to settle with CCCS and SSC</h3><ul class="checklist">${pipelineQuestions.map(([q, a]) => `<li>${pill('st-unknown', 'i-circle', 'Open')}<div><b>${esc(q)}.</b> ${esc(a)}</div></li>`).join('')}</ul>
        <h3 class="sub-h">How partner findings will be labelled</h3>
        <div class="example"><span class="example-tag">Example only, not live</span><div class="example-row"><span class="badge partner">Reported by CCCS</span><span>A finding from the CCCS pipeline, with a link to the CCCS guidance. Findings from SSC say "Reported by SSC".</span></div></div>
        <p class="note">Until a pipeline is agreed, departments can record a reference to a CCCS or SSC result on a finding, without its content (Validation, 4.1).</p></section>`;
  }
  function viewAdminFlags() {
    return crumbs('Admin', 'Platform', 'Flags and banners') +
      pageHead('Flags and banners', `Turn features on for an audience, and schedule bilingual banners. These replace ABTestWrapper and the banners written into App.js. ${wi('1.7')}`) +
      panel('Feature flags', table(['Flag', 'Who sees it', 'State', ''], flags.map(([k, a, on]) =>
        `<tr><td class="mono">${k}</td><td><select class="savedview" aria-label="Audience for ${k}"><option>${esc(a)}</option><option>All signed-in users</option><option>Inside users</option><option>None</option></select></td><td>${onOff(on)}</td><td><label class="switch"><input type="checkbox" data-flag="${k}" ${on ? 'checked' : ''}>Enabled</label></td></tr>`)), { w: wi('1.7'), flush: true }) +
      `<div class="split" style="margin-top:16px">
        ${panel('Banner', `<div style="display:grid;gap:12px">
          <div class="field"><label for="bn-en">Text (English)</label><textarea id="bn-en" rows="2">${esc(banner.en)}</textarea></div>
          <div class="field"><label for="bn-fr">Texte (français)</label><textarea id="bn-fr" rows="2">${esc(banner.fr)}</textarea></div>
          <div class="form-row"><div class="field"><label for="bn-sev">Type</label><select id="bn-sev"><option value="info">Information</option><option value="warn" selected>Warning</option><option value="fail">Urgent</option></select></div>
            <div class="field"><label for="bn-start">Start</label><input id="bn-start" type="date" value="${banner.start}"></div><div class="field"><label for="bn-end">End</label><input id="bn-end" type="date" value="${banner.end}"></div></div>
          <div class="field"><label for="bn-link">Link</label><input id="bn-link" value="${esc(banner.link)}"></div>
          <div class="form-row"><div class="field"><label for="bn-aud">Who sees it</label><select id="bn-aud"><option>All signed-in users</option><option>Orgs with affected components</option></select></div><button class="btn btn-primary" type="button" data-toast="Banner scheduled (mockup).">Save banner</button></div></div>`, { w: wi('1.7') })}
        <div style="display:grid;gap:16px;align-content:start">
          ${panel('Preview', '<div id="bn-preview"></div>', { right: techMono('activeBanners') })}
          ${panel('Environment banner', `<div class="env-banner"><span class="phase-tag env">Development (staging)</span><span>Shown on staging only. Production shows no environment banner.</span></div><p class="note">Every change lands in staging first and moves to production after its checks pass. ${wi('0.16')}</p>
            <label class="switch"><input type="checkbox" id="env-toggle" ${$('#env-tag').hidden ? '' : 'checked'}> Show it at the top of this mockup</label><p class="note">Or open the mockup with <span class="mono">?env=staging</span>.</p>`)}
        </div>
      </div>`;
  }
  function renderBanner() {
    const sev = $('#bn-sev').value, icon = { info: 'i-info', warn: 'i-warn', fail: 'i-warn' }[sev];
    const one = (lang, text, more) => `<div class="banner-preview st-${sev}"><svg aria-hidden="true"><use href="#${icon}"/></svg><div><span class="badge">${lang}</span> ${esc(text)} <a href="#admin-flags">${more}</a></div></div>`;
    $('#bn-preview').innerHTML = one('EN', $('#bn-en').value, 'Read the alert') + one('FR', $('#bn-fr').value, 'Lire l\'alerte') + `<p class="note">Shown from ${esc($('#bn-start').value)} to ${esc($('#bn-end').value)} · ${esc($('#bn-aud').value)}</p>`;
  }
  function bindFlags() {
    $$('#view [data-flag]').forEach((b) => b.addEventListener('change', () => {
      const f = flags.find((x) => x[0] === b.dataset.flag); f[2] = b.checked;
      b.closest('tr').children[2].innerHTML = onOff(f[2]); toast(`${f[0]} turned ${f[2] ? 'on' : 'off'}. Audit-logged (mockup).`);
    }));
    $$('#view [id^="bn-"]').forEach((el) => el.addEventListener('input', renderBanner));
    $('#env-toggle').addEventListener('change', (ev) => { $('#env-tag').hidden = !ev.target.checked; });
    renderBanner();
  }

  // ───────── Admin · Untrusted CAs (2.25) ─────────
  const caState = { editing: 'UCA-0001' };
  const ruleText = (r) => `${r.field}: ${r.attribute}=${esc(r.value)}`;
  const rulePlain = (r) => `${{ issuer: 'Issuer', subject: 'Subject', either: 'Issuer or subject' }[r.field]} organization is "${esc(r.value)}"`;
  const caStatusPill = (st) => (st === 'active' ? pill('st-fail', 'i-warn', 'In force') : pill('st-unknown', 'i-circle', 'Retired'));
  function viewAdminUntrustedCas() {
    const active = untrustedCas.filter((c) => c.status === 'active');
    const domainsHit = [...new Set(active.flatMap((c) => caMatches(c).flatMap((m) => m.dn[1])))];
    return crumbs('Admin', 'Platform', 'Untrusted CAs') +
      pageHead('Untrusted certificate authorities', `${active.length} authorities are on the list (version ${UNTRUSTED_LIST_VERSION}). Their certificates appear on ${domainsHit.length} ${pl(domainsHit.length, 'domain')} in the sample. Every signed-in user can read this list, so departments can see why a certificate is flagged. ${wi('2.25')}`,
        '<button class="btn btn-primary" type="button" data-ca-new>Add an authority</button>') +
      table(['Authority', 'Matches when', 'Status', 'Domains affected', '~Rule', '~Version', '~Added', ''], untrustedCas.map((c) => {
        const m = caMatches(c);
        return `<tr><td class="wrap">${esc(c.name)} ${techMono(c.caId)}<div class="muted mini">${esc(c.reason)}</div></td><td class="wrap mini">${c.rules.map(rulePlain).join('<br>')}</td><td>${caStatusPill(c.status)}${c.retiredAt ? `<div class="muted mini">${esc(c.retiredAt)}</div>` : ''}</td>
          <td class="wrap">${[...new Set(m.flatMap((x) => x.dn[1]))].map(domainLink).join('<br>') || '<span class="muted">None</span>'}</td><td class="tech-col mono mini">${c.rules.map(ruleText).join('<br>')}</td><td class="tech-col r num">${c.version}</td><td class="tech-col mini">${esc(c.addedBy)} · ${esc(c.addedAt)}</td>
          <td><button class="btn btn-white btn-sm" type="button" data-ca-edit="${c.caId}">Edit</button></td></tr>`;
      })) +
      `<div class="split" style="margin-top:16px">
        ${panel('Add or edit an authority', `<div id="ca-form" style="display:grid;gap:12px">
          <div class="form-row"><div class="field"><label for="ca-name">Name (English)</label><input id="ca-name"></div><div class="field"><label for="ca-name-fr">Nom (français)</label><input id="ca-name-fr"></div></div>
          <div class="form-row"><div class="field"><label for="ca-field">Look in</label><select id="ca-field"><option value="issuer">Issuer</option><option value="subject">Subject</option><option value="either">Issuer or subject</option></select></div>
            <div class="field"><label for="ca-value">Organization name (<span class="mono">O=</span>)</label><input id="ca-value" placeholder="Example Untrusted Authority Ltd"></div></div>
          <div class="field"><label for="ca-reason">Reason</label><textarea id="ca-reason" rows="2"></textarea></div>
          <div class="field"><label for="ca-url">Reference link</label><input id="ca-url" placeholder="https://"></div>
          <div class="form-row"><button class="btn btn-primary" type="button" data-ca-save>Save</button><button class="btn btn-white" type="button" data-ca-retire>Retire</button></div>
          <p class="note">The match ignores case and extra spaces, and checks every certificate in the chain. Saving starts a new match over the stored certificates, so findings appear or close without waiting for the daily scan. Every change is audit-logged.</p>
        </div>`, { w: wi('2.25') })}
        <div style="display:grid;gap:16px;align-content:start">
          ${panel('Domains this would affect', '<div id="ca-preview"></div>', { right: '<span class="muted mini">From the stored certificates</span>' })}
          ${panel('History', '<div id="ca-history"></div>')}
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
      $('#ca-history').innerHTML = hist.length ? `<ol class="timeline">${hist.map(([v, when, who, what]) => `<li><time>${esc(when)}</time><span>${esc(what)} · ${esc(who)} ${techMono('v' + v)}</span></li>`).join('')}</ol>` : '<p class="muted" style="margin:0">New entry. Version 1 is created when you save.</p>';
      preview();
    };
    const preview = () => {
      const rule = { field: val('ca-field'), attribute: 'O', value: val('ca-value') };
      const hits = certMatches([rule]);
      $('#ca-preview').innerHTML = !rule.value.trim() ? '<p class="muted" style="margin:0">Enter an organization name to see which stored certificates match.</p>'
        : hits.length ? `<ul class="list">${hits.map(({ dn, field }) => `<li><span class="grow">${dn[1].map(domainLink).join(', ')}<div class="muted mini">Matched in the ${field} ${techMono(dn[0])}</div></span>${field === 'issuer' ? pill('st-fail', 'i-warn', 'Confirmed') : pill('st-warn', 'i-warn', 'Probable')}</li>`).join('')}</ul><p class="note">An issuer match is confirmed; a subject-only match is probable (proposed, to confirm).</p>`
          : '<p style="margin:0">No stored certificate matches. No finding would be raised.</p>';
    };
    $$('#ca-field, #ca-value').forEach((el) => el.addEventListener('input', preview));
    $('#view').onclick = (ev) => {
      if (current !== 'admin-untrusted-cas') return;
      const edit = ev.target.closest('[data-ca-edit]');
      if (edit) { fill(caById[edit.dataset.caEdit]); $('#ca-form').scrollIntoView({ block: 'nearest' }); return; }
      if (ev.target.closest('[data-ca-new]')) { fill(null); $('#ca-name').focus(); return; }
      if (ev.target.closest('[data-ca-save]')) { if (!val('ca-name').trim() || !val('ca-value').trim()) { toast('Add a name and an organization name first.'); return; } toast(`${caState.editing ? 'Updated ' + caState.editing : 'Created the entry'}. Matching has started. Audit-logged (mockup).`); return; }
      if (ev.target.closest('[data-ca-retire]')) toast(`Retired ${caState.editing}. Its findings close when matching finishes. Audit-logged (mockup).`);
    };
    fill(caById[caState.editing]);
  }

  // ───────── Admin · False positives (1.1) ─────────
  function viewAdminFp() {
    const rows = fpByDetector.slice().sort((a, b) => b[2] / b[3] - a[2] / a[3]), top = rows[0];
    return crumbs('Admin', 'Platform', 'False positives') +
      pageHead('False positives by detector', `Findings people marked as false positives in the last 30 days, for detector owners to review. ${top[0]} has the highest rate (${(100 * top[2] / top[3]).toFixed(1)}%). Tracker doesn't tune itself. ${wi('1.1')}`) +
      table(['Detector', '>False positives', '>Rate', 'Example', '~Category', ''], rows.map(([det, cat, fp, n, sample]) => {
        const rate = (100 * fp / n);
        return `<tr><td class="mono">${det}</td><td class="r num">${fp} of ${fmt(n)}</td><td class="r num ${rate > 10 ? 'due-breach' : ''}">${rate.toFixed(1)}%${rate > 10 ? ' (high)' : ''}</td><td class="wrap mini">${esc(sample)}</td><td class="tech-col">${catBadge(cat)}</td><td><a href="#admin-fp" data-toast="Opens the ${det} false positives (mockup).">Review</a></td></tr>`;
      })) + '<p class="note">Rate is false positives divided by findings the detector raised in the same 30 days. Rates above 10% are marked high.</p>';
  }

  // ───────── Admin · Audit log ─────────
  const AUDIT_PLAIN = { 'untrusted_ca.create': 'Added an untrusted authority', 'role.grant': 'Gave a role', 'export.patch_list': 'Exported a patch list', 'sla_policy.update': 'Changed due-date policy',
    'report.generate': 'Created a report', 'export.csv': 'Exported a list', 'acceptance.approve': 'Approved an accepted risk', 'tag.merge': 'Merged tags', 'finding.view_sensitive': 'Viewed a restricted finding', 'flag.update': 'Changed a feature flag' };
  const auditTable = (rows) => table(['When', 'Who', 'What', 'Organization', '~Action'], rows.map(([when, who, act, res, o]) =>
    `<tr><td class="muted num">${when}</td><td>${esc(who)}</td><td class="wrap">${esc(AUDIT_PLAIN[act] || act)}<div class="muted mini">${esc(res)}</div></td><td class="mini">${esc(o)}</td><td class="tech-col mono mini">${act}</td></tr>`), 'No events match.');
  function viewAdminAudit() {
    const actions = [...new Set(auditLog.map((r) => r[2]))].sort();
    return crumbs('Admin', 'Platform', 'Audit log') +
      pageHead('Audit log', `Every change, every view of a restricted finding, every report and export, and every role change. ${wi('1.4')} ${wi('1.9')} ${wi('5.3')}`, '<button class="btn btn-white" type="button" data-toast="Audit log exported. The export is audit-logged too (mockup).">Export</button>') +
      `<div class="toolbar toolbar-sub"><label class="field-inline"><span class="sr-only">Search</span><svg aria-hidden="true"><use href="#i-search"/></svg><input id="al-q" type="search" placeholder="Search by person or item"></label>
        <label class="quiet-select"><span>Action</span><select id="al-act"><option value="">All</option>${actions.map((a) => `<option value="${a}">${esc(AUDIT_PLAIN[a] || a)}</option>`).join('')}</select></label>
        <label class="quiet-select"><span>Who</span><select id="al-actor"><option value="">Anyone</option>${[...new Set(auditLog.map((r) => r[1]))].map((a) => `<option>${esc(a)}</option>`).join('')}</select></label></div><div id="al-body"></div>`;
  }
  function bindAudit() {
    const run = () => {
      const q = $('#al-q').value.toLowerCase(), act = $('#al-act').value, actor = $('#al-actor').value;
      $('#al-body').innerHTML = auditTable(auditLog.filter((r) => (!act || r[2] === act) && (!actor || r[1] === actor) && (!q || (r[1] + r[3] + r[4]).toLowerCase().includes(q))));
    };
    $$('#al-q, #al-act, #al-actor').forEach((el) => el.addEventListener('input', run));
    run();
  }


  // ───────── Finding drawer: three layers of detail (B3) ─────────
  // 1 Summary: what's wrong and the next step, with the owner and due date. 2 Explanation: why it matters, how to fix it, what Tracker saw.
  // 3 Technical: observed value, tag and clause, score, timeline, comments, tickets, HackerOne report, validation. Closed every time the drawer opens.
  let lastFocus = null, drawerId = null;
  function untrustedCaSection(ca) {
    return `<section><h4>Why is this authority untrusted? ${wi('2.25')}</h4>
      <dl class="kv"><dt>List entry</dt><dd><span class="mono">${esc(ca.caId)}</span> · ${esc(ca.name)}</dd><dt>Rule</dt><dd class="mono">${ca.rules.map(ruleText).join('; ')}</dd><dt>Status</dt><dd>${ca.status} · version ${ca.version}</dd><dt>Reference</dt><dd class="mono">${esc(ca.referenceUrl)}</dd></dl>
      <p>${esc(ca.reason)}</p><p class="note">Matched against every certificate in the chain the website serves. Only super admins can change the list.</p></section>`;
  }
  function openDrawer(id, { keepTech = false } = {}) {
    const e = byId(id); if (!e) return;
    const wasOpen = keepTech && drawerId === id && $('#dr-tech') && !$('#dr-tech').hidden;
    if (!keepTech || $('#drawer').hidden) lastFocus = document.activeElement;
    drawerId = id;
    const G = GUIDANCE[e.gtag] || {}, restricted = isRestricted(e), canSee = canSeeRestricted(), ro = readOnly();
    const hide = restricted && !canSee, none = !e.as || (!e.as.team && !e.as.user);
    $('#dr-tags').innerHTML = `${sevLabel(e.sev)} ${statusPill(e.status)} ${tbsPill(e)} ${restrictedBadge(e)} ${e.kev ? '<span class="badge badge-kev">Known exploited</span>' : ''}`;
    $('#dr-title').textContent = e.title;
    $('#dr-asset').innerHTML = `${domainLink(e.asset)}${subOf(e) ? ` <span class="muted">· ${esc(subOf(e))}</span>` : ''}`;
    const primary = ro ? '' : none ? `<button class="btn btn-primary" type="button" data-assign-finding="${e.id}">Assign</button>`
      : e.status === 'Open' ? `<button class="btn btn-primary" type="button" data-set-status="In progress" data-id="${e.id}">Start work on it</button>`
        : e.status === 'In progress' ? `<button class="btn btn-primary" type="button" data-fixed="${e.id}">It's fixed: check again</button>` : '';
    const more = ro ? '' : `<details class="menu"><summary class="btn btn-white">More actions</summary><div class="menu-body">
        ${none ? '' : `<button type="button" data-assign-finding="${e.id}">Reassign</button>`}
        ${e.status !== 'Open' ? `<button type="button" data-set-status="Open" data-id="${e.id}">Reopen</button>` : ''}
        <button type="button" data-toast="Acceptance request sent to someone who can accept risk (mockup).">Ask to accept the risk ${wi('4.3')}</button>
        ${e.cat === 'gc' && role() !== 'orguser' && role() !== 'team' ? `<button type="button" data-toast="Marked as a false positive. TBS reviews it before compliance numbers change (mockup).">Mark as a false positive</button>` : ''}
        <button type="button" ${restricted ? 'disabled title="Restricted: only to an approved ticketing system"' : 'data-toast="Ticket opened in ServiceNow (mockup)."'}>Open a ticket ${wi('4.4')}</button>
        <button type="button" data-toast="Rescan requested (mockup).">Ask Tracker to check again ${wi('0.5')}</button>
        <button type="button" data-toast="Record a test result: confirmed, could not reproduce or fixed (mockup).">Record a test result ${wi('4.1')}</button>
        ${e.type === 'lookalike' ? `<button type="button" data-toast="Referral sent to CCCS through the agreed channel (mockup).">Refer to CCCS ${wi('2.7')}</button>` : ''}
        ${e.gtag === 'sys1' || e.type === 'cloud-storage-endpoint' ? `<button type="button" data-toast="Validation requested from the department security lead (mockup).">Ask the department to confirm ${wi('2.10')}</button>` : ''}
      </div></details>`;
    const statusNote = e.status === 'Accepted' && e.acceptance ? `<p class="callout">${pill('st-info', 'i-pause', 'Accepted risk')} <span>${esc(e.acceptance.by)} accepted this risk until ${esc(e.acceptance.expires)}: ${esc(e.acceptance.reason)}.${e.tbs === 'pending' ? ' TBS hasn\'t reviewed it yet, so it still counts against compliance.' : ''}</span></p>`
      : e.status === 'False positive' && e.fp ? `<p class="callout">${pill('st-unknown', 'i-x', 'False positive')} <span>${esc(e.fp.by)}: ${esc(e.fp.reason)}${e.tbs === 'pending' ? ' TBS hasn\'t reviewed it yet, so it still counts against compliance.' : ''}</span></p>` : '';
    const saw = hide ? 'The details are hidden because this is a restricted type. Ask your org admin for access (org:sensitive).' : (e.saw || (typeof G.saw === 'function' ? G.saw(e) : ''));
    const valEv = validationEvidence.filter((v) => v[0] === e.id);
    const restrictedNote = !restricted ? '' : canSee
      ? `<p class="callout"><svg aria-hidden="true"><use href="#i-lock"/></svg><span><b>Restricted type.</b> ${role() === 'gc' ? 'gc_viewer sees restricted findings in full.' : 'Shown to org:sensitive members, gc_viewer and super admins.'} This view is audit-logged. It's left out of exports, webhooks and tickets unless the receiving system is approved. ${wi('2.9')}</span></p>`
      : `<p class="callout"><svg aria-hidden="true"><use href="#i-lock"/></svg><span><b>Restricted type.</b> The evidence is hidden. Ask your org admin for <span class="mono">org:sensitive</span>. ${wi('2.9')}</span></p>`;
    const kv = (rows) => `<dl class="kv">${rows.filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    $('#dr-body').innerHTML = `
      <section class="layer layer-1" aria-label="Summary">
        <p class="lead">${esc(G.what || e.title)}</p>
        <div class="next-box"><span class="eyebrow">Next step</span><p>${esc(G.next || 'Review it.')}</p></div>
        <dl class="facts facts-tight"><div><dt>Owner</dt><dd>${ownerHtml(e.as)}</dd></div><div><dt>Due</dt><dd>${dueHtml(e)}</dd></div>${e.src !== 'Tracker' ? `<div><dt>Reported by</dt><dd>${esc(e.src)} ${techMono('Finding.sourceLabel')}</dd></div>` : ''}</dl>
        ${statusNote}
        ${primary || more ? `<div class="drawer-actions mutating">${primary}${more}</div>` : ''}
      </section>
      <section class="layer layer-2" aria-label="Explanation">
        <h3>Why it matters</h3><p>${esc(G.why || '')}</p>
        <h3>How to fix it</h3><p>${esc(G.fix || '')}</p><p><a href="#" data-toast="Opens the ${e.cat === 'gc' ? 'canada.ca guidance' : 'CCCS guidance'} (mockup).">Read the ${e.cat === 'gc' ? 'guidance on canada.ca' : 'CCCS guidance'}</a></p>
        <h3>What Tracker saw</h3><p>${esc(saw)}</p>
        ${e.validation ? `<p class="callout">${pill('st-pass', 'i-check', 'Marked fixed')} <span>${esc(e.validation)} It closes after the second check.</span></p>` : ''}
        ${restricted && !canSee ? restrictedNote : ''}
      </section>
      <button class="tech-toggle" type="button" id="dr-tech-btn" aria-expanded="${wasOpen}" aria-controls="dr-tech"><svg aria-hidden="true"><use href="#i-chevron"/></svg><span>${wasOpen ? 'Hide technical details' : 'Show technical details'}</span></button>
      <div class="layer layer-3" id="dr-tech" ${wasOpen ? '' : 'hidden'}>
        ${restricted && canSee ? restrictedNote : ''}
        <section><h4>Finding</h4>${kv([['Technical title', esc(e.tech || e.title)], ['ID', `<span class="mono">${e.id}</span>`], ['Category', catBadge(e.cat)], ['Type', `<span class="mono">${esc(e.type)}</span>`], ['Source', esc(e.src)], ['Detector', `<span class="mono">${esc(e.det)}</span>`], ['First seen', esc(e.first)], ['Last seen', esc(e.last || '30 Nov')]])}</section>
        <section><h4>Guidance tag ${wi('1.1')} ${wi('4.6')}</h4>${kv(e.cat === 'gc'
          ? [['Tag', `<span class="mono">${esc(e.gtag)}</span> · ${esc(G.plain || '')} (${esc(G.std || '')})`], ['Clause', `${esc(G.req || '')} · ${esc(G.level || '')}`], ['Control', esc(G.control || '')], ['Blocks step', G.road ? `${G.road === 'web' ? 'Web' : 'Email'} · ${(G.road === 'web' ? WEB_STEPS : MAIL_STEPS)[G.step]}` : 'None'], G.countsFrom ? ['Counts from', `${esc(G.countsFrom)} ${wi(G.wi)}`] : null, ['Technical guidance', esc(G.tech || '')]]
          : [['Threat entry', `<span class="mono">${esc(e.gtag)}</span> · ${esc(G.plain || '')}`], ['Clause', 'None (threat exposure)'], ['Technical guidance', esc(G.tech || '')]])}
          <p class="note">Read from the guidance catalogue when you open the finding, in your language. The finding stores only the tag ID, so a change to the guidance shows everywhere at once.</p></section>
        <section><h4>What Tracker observed</h4>${hide ? '<p class="muted">[hidden: restricted type]</p>' : `${kv([['Host', `<span class="mono">${esc(e.evidence.host)}</span>`], ['Observed', `<span class="mono">${esc(e.evidence.record)}</span>`], ...(e.evidence.fields || []).map(([k, v]) => [esc(k), `<span class="mono">${esc(v)}</span>`])])}<div class="proof">${esc(e.evidence.proof)}</div>`}</section>
        ${e.caId ? untrustedCaSection(caById[e.caId]) : ''}
        ${e.cve || e.kev || e.epss != null ? `<section><h4>Threat intelligence ${wi('3.1')}</h4>${kv([e.cve ? ['CVE', `<span class="mono">${esc(e.cve)}</span>`] : null, e.cvss ? ['CVSS', String(e.cvss)] : null, ['Known exploited (KEV)', e.kev ? 'Yes' : 'No'], e.epss != null ? ['EPSS', e.epss.toFixed(2)] : null])}</section>` : ''}
        <section><h4>Risk score ${wi('3.2')}</h4><div class="score"><span class="kpi-value">${e.risk}</span><span class="muted">out of 100 · model v1.2</span></div>
          <div class="factors">${e.factors.map(([n, v, l]) => `<div class="factor"><span>${n}</span><span class="bar"><span style="width:${v * 100}%"></span></span><span class="muted mini">${esc(l)}</span></div>`).join('')}</div>
          <p class="note">Severity × exploitability (KEV, EPSS) × domain criticality × reachability. Internal domains are weighted lower, never dropped.</p></section>
        <section><h4>Due date ${wi('4.2')}</h4>${kv([['Due', dueHtml(e)], e.dueSrc ? ['Set by', esc(e.dueSrc)] : null, e.dueOverride ? ['Changed', `${esc(e.dueOverride.by)}: ${esc(e.dueOverride.reason)} (audit-logged)`] : null, e.purgeOverdue ? ['24-hour rule', `${purgeBadge(e)} <span class="mono mini">purgeOverdueAt ${esc(e.purgeOverdue)}</span> ${wi('2.16')}`] : null,
          e.acceptance ? ['Acceptance', `${esc(e.acceptance.by)} · expires ${esc(e.acceptance.expires)} · review ${esc(e.acceptance.reviewAt)} ${wi('4.3')}`] : null, e.tbs === 'pending' ? ['TBS review', `${tbsPill(e)} ${wi('1.3')}`] : null])}
          ${e.dueSrc && !ro ? '<button class="btn btn-white btn-sm mutating" type="button" data-toast="Change the due date: pick a date and give a reason. Audit-logged (mockup).">Change the due date</button>' : ''}</section>
        ${e.h1 ? `<section><h4>HackerOne report ${wi('4.5')}</h4>${kv([['Report', `<span class="mono">${esc(e.h1)}</span>`], ['State', 'Triaged'], ['Researcher', 'Validated, waiting for the department (day 3 of 5)']])}</section>` : ''}
        <section><h4>Tickets ${wi('4.4')}</h4><p class="muted">${restricted ? 'Restricted findings go only to an approved ticketing system.' : e.status === 'In progress' ? 'ServiceNow INC0049123 (sample), open.' : 'No ticket yet.'}</p></section>
        <section><h4>Validation ${wi('4.1')}</h4>${valEv.length ? valEv.map(([, src, res, ev, when, by]) => `<p>${pill(...resultPill[res])} ${esc(ev)} <span class="muted mini">${esc(src)} · ${esc(when)} · ${esc(by)}</span></p>`).join('') : '<p class="muted">No test results recorded.</p>'}</section>
        <section><h4>Timeline</h4><ol class="timeline">
          <li><time>${esc(e.first)}</time><span>First seen by <span class="mono">${esc(e.det)}</span></span></li>
          ${e.as ? `<li><time>${esc(e.first)}</time><span>Assigned to ${esc(ownerText(e.as))}</span></li>` : ''}
          ${e.referral ? `<li><time>19 Nov</time><span>${esc(e.referral)} ${wi('2.7')}</span></li>` : ''}
          ${e.dueOverride ? `<li><time>20 Nov</time><span>Due date changed by ${esc(e.dueOverride.by)}</span></li>` : ''}
          ${e.acceptance ? `<li><time>30 Nov</time><span>Risk accepted by ${esc(e.acceptance.by)}, until ${esc(e.acceptance.expires)}</span></li>` : ''}
          ${e.fp ? `<li><time>1 Dec</time><span>Marked as a false positive by ${esc(e.fp.by)}, sent to TBS and the detector owner</span></li>` : ''}
          <li><time>30 Nov</time><span>${isOpen(e) ? 'Still seen by the daily check' : 'Still seen by the daily check; not counted as open work'}</span></li></ol>
          <p class="note">A finding closes after two checks in a row no longer see it. If it comes back, the same finding reopens.</p></section>
        <section class="mutating"><h4>Comments</h4><label class="sr-only" for="dr-comment">Add a comment</label><textarea id="dr-comment" rows="2" placeholder="Add a comment for your team"></textarea></section>
      </div>`;
    $('#drawer').hidden = false; $('#scrim').hidden = false;
    $('#dr-tech-btn').addEventListener('click', (ev) => {
      const b = ev.currentTarget, open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open); $('span', b).textContent = open ? 'Hide technical details' : 'Show technical details'; $('#dr-tech').hidden = !open;
      if (open) $('#dr-tech').scrollIntoView({ block: 'nearest' });
    });
    if (!keepTech) $('#dr-close').focus();
  }
  function closeDrawer() { if ($('#drawer').hidden) return; $('#drawer').hidden = true; $('#scrim').hidden = true; drawerId = null; if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus(); }
  $('#dr-close').addEventListener('click', closeDrawer);
  $('#scrim').addEventListener('click', closeDrawer);
  // Re-render after a change, keeping the drawer (and its technical layer) where it was.
  function refresh() { const id = drawerId; render(); if (id) openDrawer(id, { keepTech: true }); }

  // ───────── Assign dialog (1.11): a team, a person, or a person within a team ─────────
  // Orgs without teams only ever see the person picker.
  let assignCtx = null;
  function openAssign(kind, ids) {
    if (readOnly() || !ids.length) return;
    const items = kind === 'domains' ? ids.map((n) => domainByName[n]) : ids.map(byId);
    const orgsIn = [...new Set(items.map((x) => x.org))];
    if (orgsIn.length > 1) { toast('Choose items from one organization at a time.'); return; }
    const org = orgsIn[0], teams = TEAMS.filter((tm) => tm.org === org), people = PEOPLE[org].map((p) => p[0]);
    const cur = (kind === 'domains' ? items[0].owner : items[0].as) || {};
    assignCtx = { kind, ids, org, ret: document.activeElement };
    const n = ids.length, what = kind === 'domains' ? `${n} ${pl(n, 'domain')}` : n === 1 ? 'this finding' : `${n} findings`;
    $('#as-title').textContent = kind === 'domains' ? `Set the owner of ${what}` : `Assign ${what}`;
    $('#as-desc').textContent = teams.length ? 'Give it to a team, a person, or a person in a team. A team assignment notifies everyone in the team.' : 'Choose who should fix it. They get an email.';
    const mode = teams.length ? (cur.team && cur.user ? 'both' : cur.user && !cur.team ? 'person' : 'team') : 'person';
    const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(l)}</option>`;
    $('#as-body').innerHTML = `${teams.length ? `<fieldset class="as-modes"><legend>Assign to</legend>
        ${[['team', 'A team'], ['person', 'A person'], ['both', 'A person in a team']].map(([v, l]) => `<label><input type="radio" name="as-mode" value="${v}" ${mode === v ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
      <div class="field" id="as-team-f"><label for="as-team">Team</label><select id="as-team">${teams.map((tm) => opt(tm.name, `${tm.name} (${tm.members.length} people)`, tm.name === cur.team)).join('')}</select></div>` : ''}
      <div class="field" id="as-person-f"><label for="as-person">Person</label><select id="as-person"></select></div>
      <p class="note" id="as-note"></p>`;
    const fillPeople = () => {
      const m = teams.length ? $('input[name="as-mode"]:checked').value : 'person';
      const tm = teams.length ? teams.find((x) => x.name === $('#as-team').value) : null;
      const list = m === 'both' && tm ? tm.members : people;
      const keep = $('#as-person').value || cur.user;
      $('#as-person').innerHTML = list.map((p) => opt(p, p, p === keep)).join('');
      if (teams.length) { $('#as-team-f').hidden = m === 'person'; $('#as-person-f').hidden = m === 'team'; }
      $('#as-note').textContent = m === 'team' && tm ? (tm.contact ? `Tracker emails the team inbox, ${tm.contact}.` : `Tracker emails the ${tm.members.length} people in the team.`) : m === 'both' && tm ? `It shows in ${tm.name}'s work, with this person named.` : '';
    };
    $('#as-body').onchange = fillPeople;
    fillPeople();
    $('#assign-dlg').hidden = false; $('#as-scrim').hidden = false;
    ($('#as-body input:checked') || $('#as-person')).focus();
  }
  function closeAssign(returnFocus = true) {
    if ($('#assign-dlg').hidden) return;
    $('#assign-dlg').hidden = true; $('#as-scrim').hidden = true;
    const r = assignCtx && assignCtx.ret; assignCtx = null;
    if (returnFocus && r && document.body.contains(r)) r.focus();
  }
  function confirmAssign() {
    const c = assignCtx; if (!c) return;
    const teams = TEAMS.filter((tm) => tm.org === c.org);
    const m = teams.length ? $('input[name="as-mode"]:checked').value : 'person';
    const v = m === 'team' ? { team: $('#as-team').value } : m === 'person' ? { user: $('#as-person').value } : { team: $('#as-team').value, user: $('#as-person').value };
    if (c.kind === 'domains') c.ids.forEach((nm) => { domainByName[nm].owner = { ...v }; });
    else c.ids.forEach((id) => { byId(id).as = { ...v }; });
    const tm = v.team && teams.find((x) => x.name === v.team), n = c.ids.length;
    const who = v.user ? `${v.user} is told by email.` : tm && tm.contact ? `The team inbox (${tm.contact}) is told.` : 'Everyone in the team is told.';
    closeAssign(false);
    xstate.selected.clear(); astate.selected.clear();
    refresh();
    toast(`${c.kind === 'domains' ? `Owner of ${n} ${pl(n, 'domain')} set to` : `${n} ${pl(n, 'finding')} assigned to`} ${ownerText(v)}. ${who}${c.kind === 'domains' ? ' New findings on these domains go to the new owner.' : ''}`);
  }
  $('#as-ok').addEventListener('click', confirmAssign);
  $('#as-cancel').addEventListener('click', () => closeAssign());
  $('#as-scrim').addEventListener('click', () => closeAssign());
  $('#assign-dlg').addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { ev.stopPropagation(); closeAssign(); return; }
    if (ev.key !== 'Tab') return;
    const f = $$('#assign-dlg input, #assign-dlg select, #assign-dlg button').filter((x) => !x.closest('[hidden]') && !x.disabled);
    if (!f.length) return;
    if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
    else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
  });

  // ───────── View mode (0.8): tabs or scroller, with grouped sections ─────────
  // Pages declare sections { id, title, render(), count?, wi?, after?, group? } and hand them to sectionLayout().
  // Sections with a group (for example "Technical details") sit behind one tab in tabbed mode, with a second row of tabs,
  // and start collapsed in scroll mode. Preference: viewMode = tabbed | scroll. ?view= overrides it for one visit.
  const VIEW_KEY = 'tracker-mock-v2-view';
  const LAYOUT_PAGES = new Set(['op-assets', 'op-asset', 'op-settings', 'op-compliance', 'op-validation']);
  const INDEX_PAGES = new Set(['gc-overview', 'gc-departments', 'gc-department', 'gc-policy', 'gc-advisories', 'gc-reports', 'op-exec']);
  const parseMode = (v) => (v === 'scroll' || v === 'tabbed' ? v : null);
  const hashParams = () => { const h = location.hash.slice(1), q = h.indexOf('?'); return new URLSearchParams(q >= 0 ? h.slice(q + 1) : ''); };
  const bootParams = new URLSearchParams(location.search);
  let savedMode = parseMode(store.get(VIEW_KEY)) || 'tabbed';
  let urlMode = parseMode(bootParams.get('view')) || parseMode(hashParams().get('view'));
  let bootSection = bootParams.get('section');
  // Staging (0.16): the environment banner names the deployment. ?env=staging shows it in this mockup.
  if (bootParams.get('env') === 'staging') $('#env-tag').hidden = false;
  let printing = false;
  const shownMode = () => urlMode || savedMode;
  const layoutMode = () => (printing ? 'scroll' : shownMode());
  const plainState = (init) => { let v = init; return { get: () => v, set: (x) => { v = x; } }; };
  const sectionState = {
    assets: { get: () => assetTab, set: (v) => { assetTab = v; } },
    asset: { get: () => detailTab, set: (v) => { detailTab = v; } },
    settings: { get: () => settingsTab, set: (v) => { settingsTab = v; } },
    compliance: plainState('fix'), validation: plainState('rescans'),
  };
  let activeLayout = null, pendingJump = null, slObservers = [], controlSnap = {};
  const collapsedSecs = new Set(), seenLayouts = new Set(), groupLast = {};
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const modeLabel = (m) => (m === 'scroll' ? 'Scroll' : 'Tabs');
  const viewToggle = () => `<span class="vm-wrap"><span class="vm" role="group" aria-label="View mode" title="Tabs show one section at a time. Scroll stacks every section on one page. Printing always uses Scroll.">
    ${['tabbed', 'scroll'].map((m) => `<button type="button" data-vm="${m}" aria-pressed="${shownMode() === m}"><svg aria-hidden="true"><use href="#i-${m === 'scroll' ? 'scroll' : 'tabs'}"/></svg>${modeLabel(m)}</button>`).join('')}
    </span>${wi('0.8')}</span>`;
  const demote = (html) => html.replace(/<h2(?=[\s>])/g, '<h3').replace(/<\/h2>/g, '</h3>');

  function sectionLayout(key, sections) {
    const st = sectionState[key];
    if (!seenLayouts.has(key)) { seenLayouts.add(key); sections.filter((s) => s.group).forEach((s) => collapsedSecs.add(`${key}/${s.id}`)); }
    if (pendingJump && sections.some((s) => s.id === pendingJump)) st.set(pendingJump);
    if (!sections.some((s) => s.id === st.get())) st.set(sections[0].id);
    const mode = layoutMode();
    activeLayout = { key, sections, mode };
    if (mode === 'tabbed') return `<div class="sl sl-tabbed" data-layout="${key}">${tabbedInner(activeLayout)}</div>`;
    let lastGroup = null;
    const idx = sections.map((s) => { const head = s.group && s.group !== lastGroup ? `<li class="sl-index-group">${esc(s.group)}</li>` : ''; lastGroup = s.group || null;
      return `${head}<li><a href="#${current}?section=${s.id}" data-sec-link="${s.id}">${esc(s.title)}${s.count != null ? ` <span class="count">${s.count}</span>` : ''}</a></li>`; }).join('');
    lastGroup = null;
    return `<div class="sl sl-scroll" data-layout="${key}">
      <a class="skip skip-sec" href="#" data-skip>Skip to sections</a>
      <nav class="sl-index" aria-label="On this page">
        <div class="sl-index-head">On this page ${wi('0.8')}</div><ol>${idx}</ol>
        <div class="sl-index-actions"><button class="btn btn-white btn-sm" type="button" data-collapse-all>Collapse all</button><button class="btn btn-white btn-sm" type="button" data-expand-all>Expand all</button></div>
      </nav>
      <div class="sl-sections" id="${key}-sections" tabindex="-1">${sections.map((s) => {
        const id = `${key}-sec-${s.id}`, open = !collapsedSecs.has(`${key}/${s.id}`);
        const head = s.group && s.group !== lastGroup ? `<div class="sl-group-label"><span>${esc(s.group)}</span><span class="muted">Raw results and records. Closed until you open them.</span></div>` : ''; lastGroup = s.group || null;
        return `${head}<section class="sl-sec ${s.group ? 'sl-sec-grouped' : ''}" id="${id}" data-sec="${s.id}" aria-labelledby="${id}-h">
          <div class="sl-sec-head"><h2 id="${id}-h" tabindex="-1">${esc(s.title)}</h2>${s.count != null ? `<span class="count">${s.count}</span>` : ''}${wi(s.wi)}
            <button type="button" class="btn btn-white btn-sm sl-toggle" data-toggle-sec="${s.id}" aria-expanded="${open}" aria-controls="${id}-body"><span aria-hidden="true">${open ? '▾' : '▸'}</span> <span data-toggle-text>${open ? 'Collapse' : 'Expand'}</span><span class="sr-only"> ${esc(s.title)}</span></button></div>
          <div class="sl-sec-body" id="${id}-body" data-body="${s.id}" data-state="pending" aria-busy="true" ${open ? '' : 'hidden'}><div class="sl-skel" aria-hidden="true"><i></i><i></i><i></i></div><span class="sr-only">Loading ${esc(s.title)}</span></div>
        </section>`;
      }).join('')}</div></div>`;
  }
  function tabbedInner(L) {
    const cur = L.sections.find((s) => s.id === sectionState[L.key].get());
    const top = [], groups = {};
    L.sections.forEach((s) => {
      if (!s.group) { top.push(s); return; }
      if (!groups[s.group]) { groups[s.group] = []; top.push({ id: 'grp-' + slug(s.group), title: s.group, isGroup: true }); }
      groups[s.group].push(s);
    });
    const curTop = cur.group ? 'grp-' + slug(cur.group) : cur.id;
    const tab = (t, sel) => `<button type="button" role="tab" id="${L.key}-tab-${t.id}" data-sec="${t.id}" aria-selected="${sel}" aria-controls="${L.key}-panel" tabindex="${sel ? 0 : -1}">${esc(t.title)}${t.isGroup ? ' <span aria-hidden="true" class="caret">▾</span>' : ''}${t.count != null ? `<span class="count">${t.count}</span>` : ''}</button>`;
    let html = `<div class="tabs" role="tablist" aria-label="Sections" data-tablist="top">${top.map((t) => tab(t, t.id === curTop)).join('')}</div>`;
    if (cur.group) html += `<div class="tabs subtabs" role="tablist" aria-label="${esc(cur.group)}" data-tablist="sub">${groups[cur.group].map((s) => tab(s, s.id === cur.id)).join('')}</div>`;
    html += `<div role="tabpanel" id="${L.key}-panel" aria-labelledby="${L.key}-tab-${cur.id}" tabindex="0"><h2 class="sr-only" data-sl-h>${esc(cur.group ? `${cur.group}: ${cur.title}` : cur.title)}</h2><div data-body="${cur.id}">${demote(cur.render())}</div></div>`;
    return html;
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
  function trackCurrent(targets, links, onChange) {
    if (typeof IntersectionObserver === 'undefined' || !targets.length) return;
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      const hit = targets.find((x) => visible.has(x.el)) || (targets[0].el.getBoundingClientRect().top > 0 ? targets[0] : null);
      if (!hit) return;
      links.forEach((l) => (l.id === hit.id ? l.el.setAttribute('aria-current', 'true') : l.el.removeAttribute('aria-current')));
      if (onChange) onChange(hit.id);
    }, { rootMargin: '-90px 0px -60% 0px' });
    targets.forEach((x) => io.observe(x.el));
    slObservers.push(io);
  }
  function selectTab(L, id, focus) {
    let target = id;
    if (id.startsWith('grp-')) { const grp = L.sections.find((s) => s.group && 'grp-' + slug(s.group) === id).group; target = groupLast[`${L.key}/${grp}`] || L.sections.find((s) => s.group === grp).id; }
    const s = L.sections.find((x) => x.id === target); if (!s) return;
    if (s.group) groupLast[`${L.key}/${s.group}`] = s.id;
    sectionState[L.key].set(target);
    const root = $(`[data-layout="${L.key}"]`);
    root.innerHTML = tabbedInner(L);
    if (s.after) s.after();
    applyRole();
    if (focus) { const b = $(`[role="tab"][data-sec="${id}"]`, root); if (b) b.focus(); }
  }
  function expandSection(L, id, open) {
    const btn = $(`[data-layout="${L.key}"] [data-toggle-sec="${id}"]`), body = $(`[data-layout="${L.key}"] [data-body="${id}"]`);
    if (!btn) return;
    btn.setAttribute('aria-expanded', open); body.hidden = !open;
    $('[aria-hidden]', btn).textContent = open ? '▾' : '▸'; $('[data-toggle-text]', btn).textContent = open ? 'Collapse' : 'Expand';
    open ? collapsedSecs.delete(`${L.key}/${id}`) : collapsedSecs.add(`${L.key}/${id}`);
    if (open) fillSection(L, L.sections.find((s) => s.id === id));
  }
  function goToSection(id, { instant = false } = {}) {
    const L = activeLayout; if (!L) return false;
    const idx = L.sections.findIndex((s) => s.id === id); if (idx < 0) return false;
    sectionState[L.key].set(id);
    if (L.mode === 'tabbed') { selectTab(L, id, false); return true; }
    L.sections.slice(0, idx + 1).forEach((s) => { if (!collapsedSecs.has(`${L.key}/${s.id}`)) fillSection(L, s); });
    expandSection(L, id, true);
    const sec = $(`#${L.key}-sec-${id}`);
    if (sec.scrollIntoView) sec.scrollIntoView({ block: 'start', behavior: instant ? 'instant' : 'auto' });
    $('h2', sec).focus({ preventScroll: true });
    return true;
  }
  function mountLayout() {
    const L = activeLayout, root = $(`[data-layout="${L.key}"]`);
    if (L.mode === 'tabbed') {
      const cur = L.sections.find((s) => s.id === sectionState[L.key].get());
      if (cur.group) groupLast[`${L.key}/${cur.group}`] = cur.id;
      restoreControls(L.key, cur.id, $('[data-body]', root));
      if (cur.after) cur.after();
      root.addEventListener('click', (ev) => { const b = ev.target.closest('[role="tab"]'); if (b && root.contains(b)) selectTab(L, b.dataset.sec, false); });
      root.addEventListener('keydown', (ev) => {
        const b = ev.target.closest('[role="tab"]'); if (!b) return;
        const list = b.closest('[role="tablist"]'), tabs = $$('[role="tab"]', list), i = tabs.indexOf(b);
        const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[ev.key];
        if (next == null) return;
        ev.preventDefault(); selectTab(L, tabs[next].dataset.sec, true);
      });
      return;
    }
    const cur = sectionState[L.key].get();
    const eager = printing ? L.sections : L.sections.filter((s) => (s.id === L.sections[0].id || s.id === cur) && !collapsedSecs.has(`${L.key}/${s.id}`));
    eager.forEach((s) => fillSection(L, s));
    if (printing) L.sections.forEach((s) => fillSection(L, s));
    $('[data-skip]', root).addEventListener('click', (ev) => { ev.preventDefault(); $('h2', $('.sl-sec', root)).focus(); });
    root.addEventListener('click', (ev) => {
      const tg = ev.target.closest('[data-toggle-sec]');
      if (tg) { expandSection(L, tg.dataset.toggleSec, tg.getAttribute('aria-expanded') !== 'true'); return; }
      if (ev.target.closest('[data-collapse-all]')) L.sections.forEach((s) => expandSection(L, s.id, false));
      if (ev.target.closest('[data-expand-all]')) L.sections.forEach((s) => expandSection(L, s.id, true));
    });
    if (typeof IntersectionObserver !== 'undefined') {
      const lazy = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting || e.target.hidden) return;
        lazy.unobserve(e.target);
        const s = L.sections.find((x) => x.id === e.target.dataset.body);
        setTimeout(() => { if (activeLayout === L) fillSection(L, s); }, 220);
      }), { rootMargin: '400px 0px' });
      $$('[data-body]', root).forEach((b) => { if (b.dataset.state === 'pending') lazy.observe(b); });
      slObservers.push(lazy);
    } else L.sections.forEach((s) => { if (!collapsedSecs.has(`${L.key}/${s.id}`)) fillSection(L, s); });
    trackCurrent(L.sections.map((s) => ({ id: s.id, el: $(`#${L.key}-sec-${s.id}`) })), $$('[data-sec-link]', root).map((el) => ({ id: el.dataset.secLink, el })), (id) => sectionState[L.key].set(id));
  }
  // Exec pages keep their layout and only get a compact "On this page" list built from their headings.
  function addPageIndex() {
    const heads = $$('#view h2').filter((h) => !h.closest('.drawer') && !h.closest('.sr-only'));
    if (heads.length < 2) return;
    const items = heads.map((h, i) => {
      const clone = h.cloneNode(true); $$('span', clone).forEach((x) => x.remove());
      const title = clone.textContent.trim() || h.textContent.trim(), id = h.id || `${current}-sec-${i + 1}`;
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
    const items = $$('#view h2.sec-target'), el = items[Number(id) - 1] || document.getElementById(id);
    if (!el || !$('#view').contains(el)) return false;
    if (el.scrollIntoView) el.scrollIntoView({ block: 'start' });
    el.focus({ preventScroll: true });
    return true;
  }
  function syncViewControls() { $$('[data-vm]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vm === shownMode())); }
  function stripViewParam() {
    const u = new URL(location.href); u.searchParams.delete('view');
    const hp = hashParams(); hp.delete('view');
    const base = u.hash.split('?')[0], q = hp.toString();
    try { history.replaceState(null, '', `${u.pathname}${u.search}${base}${q ? `?${q}` : ''}`); } catch (e) { /* file:// in some browsers */ }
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
  if (window.matchMedia) { const mq = matchMedia('print'); if (mq.addEventListener) mq.addEventListener('change', (ev) => setPrinting(ev.matches)); }
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-vm]'); if (b) setViewMode(b.dataset.vm); });

  // ───────── Profile preferences (0.8, B3): colour mode, view mode, density, technical labels ─────────
  // Saved per user (localStorage here; the API preferences field in the product).
  const PREF = { theme: 'tracker-mock-v2-theme', density: 'tracker-mock-v2-density', tech: 'tracker-mock-v2-tech', wi: 'tracker-mock-v2-wi' };
  const userBtn = $('#user-btn'), userMenu = $('#user-menu');
  function setUserMenu(open, returnFocus) {
    userMenu.hidden = !open; userBtn.setAttribute('aria-expanded', open);
    if (open) $('button', userMenu).focus(); else if (returnFocus) userBtn.focus();
  }
  userBtn.addEventListener('click', () => setUserMenu(userMenu.hidden));
  document.addEventListener('click', (ev) => { if (!userMenu.hidden && !ev.target.closest('.user-wrap')) setUserMenu(false); });
  const themeIsDark = () => (document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
  function setTheme(mode, save = true) {
    document.documentElement.dataset.theme = mode;
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeSet === mode));
    if (save) store.set(PREF.theme, mode);
  }
  function setDensity(d, save = true) {
    document.body.classList.toggle('compact', d === 'compact');
    $$('[data-density]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.density === d));
    if (save) store.set(PREF.density, d);
  }
  function setTechnical(on, save = true) {
    document.body.classList.toggle('show-tech', on);
    $('#tech-toggle').checked = on;
    if (save) store.set(PREF.tech, on ? '1' : '0');
  }
  $$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet)));
  $$('[data-density]').forEach((b) => b.addEventListener('click', () => setDensity(b.dataset.density)));
  $('#tech-toggle').addEventListener('change', (ev) => setTechnical(ev.target.checked));
  { const th = store.get(PREF.theme); if (th === 'light' || th === 'dark') setTheme(th, false); else $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeSet === (themeIsDark() ? 'dark' : 'light'))); }
  setDensity(store.get(PREF.density) === 'compact' ? 'compact' : 'comfortable', false);
  setTechnical(store.get(PREF.tech) === '1', false);

  // ───────── Router ─────────
  const views = {
    'op-overview': viewOpOverview, 'op-exposures': viewOpExposures, 'op-compliance': viewOpCompliance, 'op-assets': viewOpAssets, 'op-asset': viewOpAsset,
    'op-components': viewOpComponents, 'op-changes': viewOpChanges, 'op-ip': viewOpIp, 'op-advisories': viewOpAdvisories, 'op-exec': viewOpExec,
    'op-dmarc': viewOpDmarc, 'op-validation': viewOpValidation, 'op-reports': viewOpReports, 'op-settings': viewOpSettings,
    'gc-overview': viewGcOverview, 'gc-departments': viewGcDepartments, 'gc-department': viewGcDepartment, 'gc-advisories': viewGcAdvisories, 'gc-policy': viewGcPolicy, 'gc-reports': viewGcReports,
    'admin-health': viewAdminHealth, 'admin-tags': viewAdminTags, 'admin-orgs': viewAdminOrgs, 'admin-users': viewAdminUsers,
    'admin-sources': viewAdminSources, 'admin-review': viewAdminReview, 'admin-flags': viewAdminFlags, 'admin-untrusted-cas': viewAdminUntrustedCas, 'admin-fp': viewAdminFp, 'admin-audit': viewAdminAudit,
  };
  const afterRender = {
    'op-exposures': bindExposures,
    'op-components': () => bindComponentSearch('cs-op', { gcWide: compGc() }),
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
  const scopes = { op: [ORGS.HC.name, ORGS.PMPRB.name, ALL_SCOPE], gc: ['Government of Canada'], admin: ['Tracker platform'] };
  function setScopeOptions(w) {
    let list = scopes[w].slice();
    if (w === 'op' && drill && !list.includes(drill)) list = [drill, ...list];
    const keep = $('#scope').value;
    $('#scope').innerHTML = w === 'op' ? `<optgroup label="Your organizations">${list.map((s) => `<option>${esc(s)}</option>`).join('')}</optgroup>` : list.map((s) => `<option>${esc(s)}</option>`).join('');
    if (w === 'op' && drill) $('#scope').value = drill; else if (list.includes(keep)) $('#scope').value = keep;
    $('#op-scope-note').textContent = shortOrg(scopeName());
  }
  const shortOrg = (s) => (s === ORGS.PMPRB.name ? 'PMPRB' : s.replace(/ \(\d+\)$/, ''));
  $('#scope').addEventListener('change', () => { $('#op-scope-note').textContent = shortOrg(scopeName()); xstate.selected.clear(); astate.selected.clear(); xstate.team = ''; astate.team = ''; render(); });
  function applyRole() {
    const p = role(), me = persona();
    document.body.classList.remove('preview-gc', 'preview-orgadmin', 'preview-orguser', 'preview-team');
    if (p !== 'super') document.body.classList.add('preview-' + p);
    $('#role-chip').textContent = me.chip; $('#avatar').textContent = me.initials; $('#user-name').textContent = me.name;
    $('.ws-gc').hidden = !(p === 'super' || p === 'gc');
    $('.ws-admin').hidden = p !== 'super';
    $$('.gc-hide').forEach((n) => (n.hidden = p === 'gc'));
    $$('.gc-review-only').forEach((n) => (n.hidden = p !== 'gc'));
    const ro = readOnly();
    document.body.classList.toggle('readonly', !!ro);
    $('#ro-banner').hidden = !(ro && ws === 'op');
    $('#ro-text').textContent = p === 'gc' && !drill ? 'Read-only. gc_viewer can see every verified department, but can\'t change findings or accept risk.' : `Read-only. You opened ${drill || 'this department'} from the exec view, so actions are hidden.`;
    $('#ro-back').hidden = !drill;
    const n = scopedFindings().filter(isOpen).length, c = candidates.filter(candIn).length;
    $('#nav-exp-count').textContent = n; $('#nav-exp-count').title = `${n} open`;
    $('#nav-asset-count').textContent = c; $('#nav-asset-count').title = `${c} new names to review`;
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
    const p = role();
    if (!h || !views[h]) h = p === 'gc' ? 'gc-overview' : 'op-overview';
    // gc_viewer holders of gc:review reach the TBS review queue (C3); every other Admin screen is super admin only.
    if (h.startsWith('admin-') && p !== 'super' && !(p === 'gc' && h === 'admin-review')) h = p === 'gc' ? 'gc-overview' : 'op-overview';
    if (h === 'op-exec' && ['orguser', 'team', 'gc'].includes(p)) h = p === 'gc' ? 'gc-overview' : 'op-overview';
    if (h.startsWith('gc-') && p !== 'super' && p !== 'gc') h = 'op-overview';
    if (h === 'op-settings' && ['orguser', 'team', 'gc'].includes(p)) h = 'op-overview';
    if (fromHash === true && section && h === current && jumpToSection(section)) return;
    current = h;
    const newWs = h.split('-')[0];
    if (newWs !== 'op') drill = null;
    ws = newWs;
    setScopeOptions(ws);
    $$('.workspace button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ws === ws));
    $$('.nav-link').forEach((a) => a.removeAttribute('aria-current'));
    applyRole();
    const link = $$(`.nav-link[href="#${h}"]`).find((a) => !a.hidden && getComputedStyle(a.parentElement).display !== 'none') || $(`.nav-link[href="#${h}"]`) || $$('.nav-link[data-also]').find((a) => a.dataset.also.split(' ').includes(h));
    if (link) link.setAttribute('aria-current', 'page');
    closeDrawer(); closeAssign(false);
    pendingJump = section; controlSnap = {};
    render();
    if (!section && $('#main').scrollIntoView) $('#main').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  window.addEventListener('hashchange', () => route(true));

  { const r = bootParams.get('role'); if (r && PERSONAS[r]) $('#preview').value = r; }
  $('#preview').addEventListener('change', () => {
    const p = role(); drill = null; resetExposureFilters();
    if (['orgadmin', 'orguser', 'team'].includes(p) && !current.startsWith('op-')) location.hash = 'op-overview';
    else if (p === 'gc' && (current.startsWith('admin-') || current.startsWith('op-'))) location.hash = 'gc-overview';
    route();
  });
  $$('.workspace button').forEach((b) => b.addEventListener('click', () => {
    drill = null; location.hash = { op: 'op-overview', gc: 'gc-overview', admin: 'admin-health' }[b.dataset.ws];
  }));

  // Delegated clicks: drawer rows, grouped actions, assign, filters that carry over to the next page, toasts.
  document.addEventListener('click', (ev) => {
    const t = ev.target;
    const mo = t.closest('[data-more]');
    if (mo) { const list = document.getElementById(mo.dataset.more), open = list.hidden; list.hidden = !open; mo.setAttribute('aria-expanded', open); mo.textContent = open ? 'Show fewer' : `Show ${list.children.length} more ${pl(list.children.length, 'action')}`; return; }
    const rb0 = t.closest('[data-rollup]');
    if (rb0) { const id = rb0.dataset.rollId, S = rst(id); S.product = S.product === rb0.dataset.rollup && rb0.classList.contains('roll-btn') ? null : rb0.dataset.rollup; rerenderRollup(id, S.product ? `#${id}-dh` : `.roll-btn[data-rollup="${rb0.dataset.rollup}"]`); return; }
    const rc = t.closest('[data-roll-cat]');
    if (rc) { const S = rst(rc.dataset.rollId); S.cat = rc.dataset.rollCat; rerenderRollup(rc.dataset.rollId, `[data-roll-cat="${S.cat}"]`); return; }
    const rs = t.closest('[data-roll-scope]');
    if (rs) { const S = rst(rs.dataset.rollId); if (S.scope !== rs.dataset.rollScope) { S.scope = rs.dataset.rollScope; S.product = null; render(); const b = $(`[data-roll-scope="${S.scope}"]`); if (b) b.focus(); } return; }
    const rx = t.closest('[data-roll-close]');
    if (rx) { const id = rx.dataset.rollClose, S = rst(id), was = S.product; S.product = null; rerenderRollup(id, `.roll-btn[data-rollup="${was || ''}"]`); return; }
    const rq = t.closest('[data-roll-search]');
    if (rq) { const pi = $('#cs-op-p'), vi = $('#cs-op-v'); if (pi && vi) { pi.value = rq.dataset.rollSearch; vi.value = ''; pi.dispatchEvent(new Event('input', { bubbles: true })); if (pi.scrollIntoView) pi.scrollIntoView({ block: 'center' }); pi.focus(); } return; }
    const ct = t.closest('[data-chart-toggle]');
    if (ct) { const id = ct.dataset.chartToggle, tb = document.getElementById(`${id}-table`), ch = document.getElementById(`${id}-chart`), toTable = tb.hidden; tb.hidden = !toTable; ch.hidden = toTable; ct.textContent = toTable ? 'View as chart' : 'View as table'; return; }
    const rb = t.closest('[data-rank-by]');
    if (rb) { rankBy = rb.dataset.rankBy; const rk = rankParts(); $('#rank-reading').textContent = rk.reading; $('#rank-chart').innerHTML = rk.chart; $('#rank-table').innerHTML = rk.tbl; $$('[data-rank-by]').forEach((x) => x.setAttribute('aria-pressed', x === rb)); return; }
    const ag = t.closest('[data-assign-group]');
    if (ag) { const a = groupActions(scopedFindings()).find((x) => x.key === ag.dataset.assignGroup); if (a) openAssign('findings', a.items.filter((e) => (ag.dataset.rest ? !e.as || (!e.as.team && !e.as.user) : true)).map((e) => e.id)); return; }
    const af = t.closest('[data-assign-finding]'); if (af) { openAssign('findings', [af.dataset.assignFinding]); return; }
    const ad = t.closest('[data-assign-domain]'); if (ad) { openAssign('domains', [ad.dataset.assignDomain]); return; }
    if (t.closest('[data-bulk-assign]')) { openAssign('findings', [...xstate.selected]); return; }
    if (t.closest('[data-bulk-owner]')) { openAssign('domains', [...astate.selected]); return; }
    const ss = t.closest('[data-set-status]');
    if (ss) { const e = byId(ss.dataset.id); e.status = ss.dataset.setStatus; if (e.status === 'In progress' && !e.as) e.as = { user: persona().name }; refresh(); toast(e.status === 'In progress' ? 'Marked as in progress. Your team can see you\'re on it.' : 'Reopened.'); return; }
    const fx = t.closest('[data-fixed]');
    if (fx) { const e = byId(fx.dataset.fixed); e.validation = 'Marked fixed just now. Tracker is checking again.'; refresh(); toast('Thanks. Tracker is checking again, and the finding closes after two clean checks.'); return; }
    const ck = t.closest('[data-change-kind]'); if (ck) { changeKind = ck.dataset.changeKind; render(); return; }
    const wt = t.closest('[data-watch]'); if (wt) { const d = domainByName[wt.dataset.watch]; d.watched = !d.watched; render(); toast(d.watched ? 'Watching. You\'ll get an email when something changes.' : 'No longer watching.'); return; }
    const op = t.closest('button[data-open], a[data-open]'); if (op) { openDrawer(op.dataset.open); return; }
    const el = t.closest('[data-drill],[data-asset],[data-ip],[data-dept],[data-patch],[data-gtag],[data-group],[data-quick],[data-team],[data-watched],[data-dmarc],[data-toast]');
    if (el && !el.closest('#view .seg')) {
      if (el.dataset.drill) drill = el.dataset.drill;
      if (el.dataset.ip) { ipName = el.dataset.ip; if (current === 'op-ip') render(); }
      if (el.dataset.asset) { assetName = el.dataset.asset; detailTab = el.dataset.tab || 'overview'; if (current === 'op-asset') render(); }
      if (el.dataset.dept) { deptName = el.dataset.dept; if (current === 'gc-department') render(); }
      if (el.dataset.patch) { patchPreset = el.dataset.patch.split('|'); if (current === 'gc-advisories') render(); }
      if (el.dataset.gtag) { resetExposureFilters(); xstate.gtag = el.dataset.gtag; if (current === 'op-exposures') render(); }
      if (el.dataset.group) { resetExposureFilters(); xstate.group = el.dataset.group; if (current === 'op-exposures') render(); }
      if (el.dataset.quick) { const qk = el.dataset.quick; resetExposureFilters(); if (PRESETS.some((x) => x[0] === qk)) xstate.preset = qk; else xstate.quick = qk; if (current === 'op-exposures') render(); }
      if (el.dataset.team) { resetExposureFilters(); xstate.team = el.dataset.team; if (current === 'op-exposures') render(); }
      if (el.dataset.watched) { astate.show = 'watched'; assetTab = 'domains'; if (current === 'op-assets') render(); }
      if (el.dataset.dmarc) { dmarcDomain = el.dataset.dmarc; if (current === 'op-dmarc') { render(); const rp = $('#dmarc-report'); if (rp && rp.scrollIntoView) rp.scrollIntoView({ block: 'nearest' }); } }
      if (el.dataset.toast) toast(el.dataset.toast);
      return;
    }
    if (t.closest('input,button,a,select,label,summary,textarea')) return;
    const tr = t.closest('tr[data-open]'); if (tr) openDrawer(tr.dataset.open);
  });
  $('#cmdk').addEventListener('input', (ev) => {
    const v = ev.target.value; resetExposureFilters(); xstate.q = v;
    if (current !== 'op-exposures') location.hash = 'op-exposures'; else { render(); $('#cmdk').focus(); }
  });
  document.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); $('#cmdk').focus(); return; }
    if (ev.key === 'Escape') { if (!$('#assign-dlg').hidden) { closeAssign(); return; } if (!userMenu.hidden) { setUserMenu(false, true); return; } closeDrawer(); return; }
    if (current !== 'op-exposures' || ev.target.closest('input,select,textarea') || !$('#assign-dlg').hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const rows = visibleRows(), ro = document.body.classList.contains('readonly');
    if (ev.key === 'j') { xstate.cursor = Math.min(rows.length - 1, xstate.cursor + 1); renderExposures(); }
    else if (ev.key === 'k') { xstate.cursor = Math.max(0, xstate.cursor - 1); renderExposures(); }
    else if (ev.key === 'x' && rows[xstate.cursor] && !ro) { const id = rows[xstate.cursor].id; xstate.selected.has(id) ? xstate.selected.delete(id) : xstate.selected.add(id); renderExposures(); }
    else if (ev.key === 'a' && !ro && (xstate.selected.size || rows[xstate.cursor])) openAssign('findings', xstate.selected.size ? [...xstate.selected] : [rows[xstate.cursor].id]);
    else if (ev.key === 'e' && rows[xstate.cursor]) openDrawer(rows[xstate.cursor].id);
    else if (ev.key === '/') { ev.preventDefault(); const q = $('#x-q'); if (q) q.focus(); }
  });

  // Theme toggle, work-item toggle, locale (mock)
  $('#theme').addEventListener('click', () => setTheme(themeIsDark() ? 'light' : 'dark'));
  if (store.get(PREF.wi) === '1') $('#wi-toggle').checked = true;
  document.body.classList.toggle('hide-wi', !$('#wi-toggle').checked);
  $('#wi-toggle').addEventListener('change', (ev) => { document.body.classList.toggle('hide-wi', !ev.target.checked); store.set(PREF.wi, ev.target.checked ? '1' : '0'); });
  $('#locale').addEventListener('click', (ev) => { ev.currentTarget.textContent = ev.currentTarget.textContent === 'Français' ? 'English' : 'Français'; });

  route();
})();
