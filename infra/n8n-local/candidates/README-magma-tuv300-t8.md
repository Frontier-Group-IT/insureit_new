# Magma TUV300 T8 source-certified n8n candidate (NOT PUBLISHED)

Prepared 11 December 2026 against *published* workflow `0uGscm0WUegvxa6V`, active version `06b5ce57-d752-49f2-937a-38ab06f5107f`. The n8n draft differs from the active version: this candidate is intentionally copied from the actual published code.

## Current production problem

Intake `PIR-261210-B15DC7`, n8n execution `4644`: the existing Magma Private Car Package parser passed 16/18 and held `vehicle_fuel_source_verified` and `tp_cpa_paid_driver_reconciled`. No policy was booked. The original printed premium has Basic TP 3416, owner-driver PA 450, unnamed PA 350 and paid-driver liability 50 = 4266. The tested native text excludes checkbox selection marks, so do **not** infer Diesel from the checkbox list. Instead, require the exact government-approved 2016 TUV300 T8 model and source-printed 1493cc profile.

Official evidence: https://transport.uk.gov.in/files/Approved%20Models/Approval_Letters_2015-16.pdf (approved model entry 206, Mahindra TUV300 T8 Diesel).

## Narrow delta

- Existing code and all prior model recovery branches are preserved; only add a source-bound TUV300 T8 diesel proof with exact 2016/1493cc identity.
- In its liability section alone, independently parse printed Unnamed PA amount (350 in the observed PDF), rather than dropping it from the 4266 TP reconciliation.
- Incorrect/missing extra PA, other model names, corrupt source and mismatched totals still fail closed.
- PDF has **no embedded cryptographic PDF signature** despite the printed signatory line. Preserve separately printed 09/12/2026 issue date unless actual verified signature evidence is available. Never infer a signed timestamp from text.

## Tests

`node --test infra/n8n-local/candidates/magma-tuv300-t8.test.mjs`

Fixture is synthetic and contains no real customer or policy data. A private offline replay against the original n8n execution's extracted PDF text showed 18/18; wrong model, missing unnamed PA and incorrect PA all rejected. This test is **not** equivalent to live Docker/webhook or canonical policy-booking verification.

## Hard release gate

Never publish or overwrite the live workflow from this branch without an approved export/backup, a clone replay across other active insurers and working Magma families, signed-source verification, canonical handoff test, and user approval. Do not reprocess either intake, edit production queue/DB, merge or deploy from this candidate alone. Go Digit B50EE3 requires separate historical booking-hold reconciliation, not a parser change.
