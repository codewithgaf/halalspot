# HAL-01 verification SOP draft

Original draft v1; founder decisions approving and extending DEP-02/03 are recorded in founder-decision-dep02-dep03.md and take precedence. Qualified advisory review remains required before production. No real issuer is accepted by this document. HalalSpot reviews evidence and never issues certificates.

## Proposed procedure

1. Intake only a redacted PDF/JPEG/PNG/WebP (maximum 5 MiB) concerning the actual establishment. No identity-document uploads. Record source/provenance, establishment/branch scope and explicit validity dates. Declarations also record signatory name, authority/capacity and declaration date. Do not collect unnecessary personal contact details.
2. Submit a new immutable record for corrections/renewals; preserve earlier evidence and decisions. Scope binds current establishment name, street/locality/province/country and coordinates. A location/identity change requires fresh assessment; cosmetic description/photo/category changes do not.
3. A separately authorized reviewer checks source provenance, restaurant/branch coverage, authenticity through an independently located issuer contact or official register, validity and suspension/revocation status. A certificate logo/file or matching company name alone is insufficient.
4. For certification, select only a founder-approved issuer key in server configuration. Document the authoritative register/contact source, check date, result and scope. Approvals must use the active approved SOP version. No default role receives certifications.verify.
5. For declarations, establish that the source is the owner or authorized representative, that the signed statement covers this branch and scope and that required supporting documentation is complete. This does not independently verify religious compliance. Accept only once the declaration procedure is explicitly approved.
6. Record an approval, rejection or correction request with private reason, source reference, actor and timestamp. Later suspension/revocation/withdrawal/invalidation appends a decision; never overwrite an earlier decision. Reassessment uses a new submission.
7. A valid accepted certification takes priority. A separately valid accepted declaration may provide self-declared status when certification becomes ineligible. Otherwise effective status is Unknown. Suspended/revoked evidence cannot be reapproved; obtain new evidence and retain history.
8. Dates are inclusive civil dates in Asia/Manila: a valid-until date remains valid through 23:59:59 Manila and is ineligible at next midnight. Audit instants are UTC. Do not infer a validity period when absent; manual follow-up is necessary. Proposed maximum declaration period and reassessment frequency require founder decision.

## Source policy still unresolved

The [official NCMF PDF](https://ncmf.gov.ph/wp-content/uploads/2022/08/Final-HCB.pdf) identifies itself as a March 2022 list and contains accreditation expiry dates in 2023/2024. It cannot establish current acceptance. The [DTI/PAB advisory](https://dtiwebfiles.s3-ap-southeast-1.amazonaws.com/PAB%20Microsite/Advisories/2021/30%20July%202021_PAB%20Ad%202021-09_Accreditation%20of%20Halal%20Certification%20Bodies.pdf) describes accreditation responsibilities but does not authenticate a particular restaurant certificate. Consult current authoritative registries and verify issuer/branch scope separately. These are research inputs, not a legal opinion or an approved allowlist.

Simplest recommendation: manual review using a small explicitly approved issuer/source list, recorded as stable keys with an approved SOP version. Alternative: provider verification integration only after coverage, licensing and authenticity guarantees are established. No automatic certificate authentication is implemented.

## Privacy and retention proposal (DEP-03)

Propose business evidence only, redact personal identifiers before intake, limit access to active MFA-assured restaurant managers and explicitly authorized verifiers, keep internal notes private, and never publish original evidence. Proposed retention: retain active evidence and decisions, then retain superseded/withdrawn documents for 12 months for disputes, subject to an approved erasure/legal-hold process and backup retention alignment. This duration is a proposal, not an implemented deletion policy or legal conclusion. Reports need a separate minimal-data notice and retention decision before implementation.

Original approval checklist (policy approval now recorded; operational execution remains pending): intake notice/consent basis, operational owner, exact retention/erasure/hold policy, declaration acceptance and reassessment period, current accepted issuer/source list and verifier appointments. Until approval, intake and approvals remain closed by default. Tests may configure clearly fictional policy/issuer fixtures in isolated storage.

Implementation uses the database issuer registry rather than the originally proposed configuration allowlist. No real issuer is active. Declaration acceptance remains disabled until qualified advisory review; current accepted certificates and issuers require reassessment within 180 calendar days. See the approved decision record for full declaration criteria and retention approval.
