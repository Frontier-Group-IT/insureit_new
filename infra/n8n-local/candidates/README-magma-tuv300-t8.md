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

## Verified 12 December 2026: runtime and downstream safety

- GitHub PR #5824: isolated Magma CI, motor-worker diagnostics, and complete web-portal CI (including typecheck, lint and production build) **passed** on commit `5a13b35cd920c2b89955cc03df7b1d4dc3485cb4` before this documentation commit.
- Inactive, manual-only n8n QA workflow: `peFQltQlBNfEoUti` in personal project `Nishant Mishra <it@insureit.in>`. No credentials, live intake webhook, database or policy writes. Execution `4647` passed candidate 18/18 on synthetic source.
- QA workflow was extended with the **exact published** `Return Commercial Review-Only JSON` node and fake identity-bound UUIDs. Manual execution `4648` passed: 18/18, zero failed checks, exact request/document/intake identity, TP 4266, CPA 450, unnamed PA 350 and `auto_finalize_allowed=false`. This proves source-to-envelope compatibility inside n8n, but **does not** test production signed/private PDF download or actual canonical booking.
- Active extraction workflow `0uGscm0WUegvxa6V` remains published at `06b5ce57-d752-49f2-937a-38ab06f5107f`, with different unpublished draft `80ef96c8-3e39-43ad-8600-ee1423d92965`. **Never directly publish that draft**; it may contain unrelated changes. Only apply candidate via an independently backed-up, controlled published-version patch.
- Exact historical recovery gate is staged in `apps/web-portal/app/development/ai-policy-onboarding/actions.ts`. It permits the old Magma `held_source_or_identity_unverified` exception only for the original `PIR-261210-B15DC7` intake, exact currently stored document UUID, no prior booking attempt or saved draft, successful new 18/18 PDF re-read and verified policy/chassis/registration identity. It is an **explicit, confirmed, single-intake** operation, not a bulk requeue or booking bypass.
- The held-insurer web admission changes are limited to this source-certified 2016/1493cc TUV300 T8 Diesel and printed ₹350 unnamed PA profile; prior Petrol Magma cases use their unchanged legacy evidence and TP formula.
- Production `INSUREIT_ENABLE_HELD_INSURER_CANDIDATES` is enabled; the candidate code and new recovery gate are **not deployed**. Approval and a current signed-source end-to-end test remain mandatory.

### Required rollback references

1. Record Git commit and production Vercel deployment before merge/deploy.
2. Export the full **published** n8n graph and credentials metadata only (no secrets), preserve workflow id, active version and exact currently published Magma node. Do not use the divergent draft as the backup.
3. Preserve current queue, document, draft and booking-ledger evidence before approved one-time processing.
4. If post-release parsing regresses, restore previous published Magma node/graph; do not roll back production database rows or overwrite already booked policies. Recovering the code is not a legal policy cancellation.

**Release status: test candidate only; production unchanged.**
