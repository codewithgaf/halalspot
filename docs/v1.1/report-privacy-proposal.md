# Report privacy and retention proposal — HS-REPORTS-001-v1

Approved by the founder on 2026-12-05 after implementation and targeted verification. This is distinct from the business-evidence document policy. The versioned collection gate is HS-REPORTS-001-v1; operational legal-hold, erasure and backup execution remain release gates.

Public notice: Reports are reviewed privately by authorized staff. Do not include names, contact details, identity documents or other personal information. An unreviewed report is not proof of a halal violation and does not automatically change a restaurant's classification.

Collect only restaurant ID, a bounded concern category and 20–2,000 characters describing the concern. No reporter account ID, name, email, phone, IP address or attachment is stored in the report. Technical rate-limit counters use hashed IP keys and short cache expiration; ordinary web-server security logs remain subject to the application's separate logging policy and must not include report bodies.

Access: active MFA-assured administrators with reports.moderate may investigate and resolve. Report decisions have actor, reason, timestamp and concurrency-safe history. Resolving a report does not authorize certification approval or revocation; those require separate certifications.verify permission and evidence decisions. No reports, allegations, histories, counts or reporter information are publicly listed.

Abuse controls: CSRF, validated eligible destination, 3 submissions/minute and 10/hour per hashed IP rate key, honeypot validation and duplicate-content suppression per restaurant/category/day. These measures do not guarantee the absence of abuse. Staff investigate rather than treating unverified allegations as proof.

Proposed retention: retain open/investigating reports while necessary, then retain report text and resolution audit for 12 months after resolution/dismissal, subject to the approved legal-hold/erasure and backup procedure. Reopening resets the resolution point. No automatic destructive purge is implemented without that operational procedure. Staff should redact unsolicited personal information through a separately approved, audited correction process; this interface does not invite such data or provide arbitrary report-text editing.

Approval requested: this minimal-data notice, private staff access and 12-month post-resolution retention rule. This is a proposed product privacy policy, not a legal compliance determination. After approval, configure the versioned policy gate and preserve the operational release gates for holds, erasure and backups.
