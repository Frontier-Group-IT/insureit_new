# Agent D canonical integration handoff — 2026-12-03

## Current state
Draft-only, no activation. This branch adds the pure `evaluateAgentDCanonicalRoute` interface and negative tests; it does **not** claim that any of the eight eligible intake policies has booked in nonproduction. No SQL changes, parser changes, workflow edits, manual writer changes, policy creations, or production operations.

## Verified repository architecture
- Motor: `apps/web-portal/lib/ai-policy-auto-booking-server.ts` uses a protected worker, irreversible SQL claims and `convertVerifiedAiIntake`, which eventually uses the canonical Motor onboarding transaction. Never bypass its finalizer or exact-once ledger.
- Canonical Motor validation: `apps/web-portal/app/development/ai-policy-onboarding/actions.ts` maps the verified draft to `onboardPolicy` from `app/policies/policy-onboarding-actions.ts`. Partner/RM identity, customer match, vehicle, CPA, periods, money, duplicates and verified source must still pass independently.
- Non Motor: `apps/web-portal/lib/non-motor-policy-creation-engine.ts` is a manual verified-actor writer. It inserts policy, non_motor_policy_details, premiums, pay-in, bills, partner payout, documents, then intake completion using separate requests. Its catch block compensates with deletes. It is NOT a single atomic booking transaction; no unattended adapter may call it as-is. The new atomic adapter must re-use its schema, validations, source ownership checks and document links, but commit all rows and idempotent claim/complete transitions inside one privileged, RLS-protected PostgreSQL transaction. Preserve the manual writer without modifications.

## Agent E contract
Import `evaluateAgentDCanonicalRoute` and `AGENT_D_CASES` from `apps/web-portal/lib/agent-d-canonical-routing.mjs`. Test with:
`node --test apps/web-portal/scripts/agent-d-canonical-routing.test.mjs`.
The function is a **preflight route proposal**, not authorization. All attestations are server-derived and verified from current PDF bytes, the extraction fingerprint, the current intake document and draft, master keys, independently verified customer and ownership, exact-once claim, and money. Never accept client booleans, OCR claims or caller-supplied SHA as authoritative. Success only means invoke the existing Motor canonical route **after** the complete server-side gate and legitimate claim. Non Motor never returns `ok:true` until a distinct atomic finalizer is implemented/tested.

## Per-intake route / outstanding evidence
| Intake | Canonical route | Blocking release proof |
|---|---|---|
| EF9191 | Existing Motor / United India | Original-PDF certified extraction and master/owner/partner/financial tests |
| 0801B5 | Existing Motor / United India | Same, source product variation must resolve |
| BC71C0 | Existing Motor / United India | Same, source product variation must resolve |
| A76C08 | Existing Motor / United India | Same, source product variation must resolve |
| D95E82 | Existing Motor / Sompo Private Car | Original-byte proof, GST-head/approved total-tax mapping, ownership and canonical tests |
| C18AE5 | Existing Motor / Oriental Class D | Insurer product master class mapping approval, current PDF and canonical tests |
| 41FF80 | New atomic Non Motor / IFFCO CPM | Protected identity/product/partner; atomic DB finalizer, evidence/coverage tests |
| 9A7F7D | New atomic Non Motor / IFFCO Flexi | Protected identity/product/partner; atomic DB finalizer, evidence/coverage tests |
| 26A988 | Manual review only / Marine | Excluded from automated booking this release |

## Independent tests still required
1. Run this branch's Node negative suite.
2. Obtain current Agent B/C extracted source contracts, per-field trust/provenance, insurer product masters and current original-PDF hashes. Their PRs are not merged; do not import their mutable branches into this branch.
3. Agent E: disposable PostgreSQL with realistic schema/RLS/constraints, privileged actor and denied actor, source/identity conflicts, duplicate and concurrent claim attempts, policy + all dependent rows committed atomically, no partial rows on injected failures, original policy-document evidence linked correctly.
4. Compare each booked fixture to verified source financials, CPA handling, issuance/validity and original policy. Count zero bookings as **not passed**.
5. Coordinator must separately approve any new migration, PR merge, deploy, flag or actual policy booking.

## Explicit non-goals
No production SQL writes; no n8n activation; no edits to Agents A/B/C branches; no invented GST heads, dates, plates or customer associations; no rollout before independent real PostgreSQL positive and negative booking tests.
