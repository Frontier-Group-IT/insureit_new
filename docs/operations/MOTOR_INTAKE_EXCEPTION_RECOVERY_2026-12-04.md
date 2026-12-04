# INSUREIT Motor Intake Exception Recovery — Living Handoff

> **Status:** Active / investigation and implementation. **Started:** 2026-12-04 IST. **Repository:** `Frontier-Group-IT/insureit_new`. **Working branch:** `fix/motor-intake-exception-backlog-20261204`. This document is the authoritative working handoff for the current Motor exception backlog; update it after each code change, test, recovery action, and production reconciliation. Do **not** confuse diagnostic n8n execution success with a verified extraction or booked policy.

## User-approved scope and hard exclusions

- Original displayed backlog: **23 nonduplicate, unfinalized automation intakes** submitted since December 1, 2026.
- **21 Motor intakes** remain in this recovery scope; **two Non-Motor intakes are expressly reassigned to manual onboarding**: `PIR-261202-9A7F7D` (Fire/Property) and `PIR-261202-41FF80` (Engineering). Read-only production SQL on Dec 4 confirms both `processing_lane='manual'` and `policy_type='non_motor'`; do not auto-retry, requeue, change lane, or book either.
- Do not alter successful parsers, bypass source/identity/duplicate/premium checks, synthesize source evidence, or write/merge/deploy/retry live intakes without explicit controlled release/operational authorization.
- Production is read-only during code review and diagnostics. The old A/B/C/D/E isolated integration PRs are **not** a prerequisite for fixing the live intake exceptions. Work on scoped Motor changes and verify regressions before deployment.
- Counts below are dated snapshots; refresh before recovery actions. No live finalized-policy success is claimed.

## Baseline evidence (Dec 4, 2026)

Evidence sources: read-only `policy_intake_requests`, `policy_intake_ai_processing_queue`, `policy_intake_ai_auto_booking_attempts`, selected native n8n workflow `0uGscm0WUegvxa6V` execution node outputs, and Vercel production runtime log around 04:20–05:00 UTC. The n8n workflow **returns HTTP success with JSON `ok:false` for many review-only outcomes**. Live runtime logged repeated `n8n_bridge_http_failure_530` and `n8n_nontata_http_530`, with verified n8n successes later that morning. Do not infer that a 530 caused each later failure without a request-level correlation.

### 21 Motor intake-by-intake list

| Intake suffix | Queue state | Latest reviewed n8n execution | Confirmed blocker / gate | Recovery family |
| --- | --- | --- | --- | --- |
| `4A0A08` | exception | 4176 | Tata AIG: vehicle_registration_status_verified failed | Tata verification |
| `8D0360` | verified | 3771 | `canonical_booking_review`; no linked final policy | Canonical booking |
| `C18AE5` | unsupported | not verified in this handoff | Oriental Misc Class D package layout untrained | Layout training |
| `075015` | exception | 4175 | Magma registration and fuel-source evidence | Magma |
| `90CD57` | exception | 4174 (parser `ok:true`) | App queue `missing_field`, no fuel source field in saved keys | IFFCO handoff |
| `D95E82` | unsupported | 4173 | ICICI unrecognized product code | ICICI layout |
| `083DC5` | verified | 4057 | `canonical_booking_review` | Canonical booking |
| `148AAF` | exception | 4186 | IFFCO CV checks failed on this source / classifier mismatch | IFFCO classification |
| `797E39` | verified | 3885 | `commercial_identity_review` | Canonical booking |
| `BC71C0` | exception | 4187 | United India GCV make/IDV/GST/tax/layout | United India |
| `0801B5` | exception | 4188 | United India GCV make/IDV/GST/tax/layout | United India |
| `EF9191` | exception | 4184 | United India GCV make/IDV/GST/tax/layout | United India |
| `A76C08` | exception | 4183 | United India GCV incl. dates and tax/layout | United India |
| `8E1C54` | verified | 4012 | `vehicle_ownership` | Canonical booking |
| `265C52` | exception | 4185 | United India make/model, net-gross-tax, stamp | United India |
| `323CB7` | exception | 4182 | SBI make/model, OD-plus-addons reconciliation | SBI |
| `D9D0E4` | exception | 4181 | Tata AIG liability components reconciliation | Tata verification |
| `870A0B` | exception | 4180 | Magma fuel source, TP/CPA/paid driver reconciliation | Magma |
| `2A31F2` | failed | 4179 (`ok:true` with review warnings) | `worker_retryable_failure`; n8n/worker correlation needed | Bridge / worker |
| `8D97D4` | failed | 4178 (`ok:true` with review warnings) | `worker_retryable_failure`; n8n/worker correlation needed | Bridge / worker |
| `53C0E4` | failed | 4177 (`ok:true` with review warnings) | `worker_retryable_failure`; n8n/worker correlation needed | Bridge / worker |

**Not all listed n8n executions are necessarily the latest attempt across all workflows.** IDs are the most recent correlated and inspected executions from the initial incident investigation. Before any retry, match the actual current `intake_id`, `document_id`, current Storage PDF and parser revision. The four verified queue rows are *not* bookings. A parser pass is *not* an approval to override canonical review.

## Planned phases and acceptance criteria

- [ ] **P0 — Bridge and worker observability:** classify network 530, timeout, upstream response invalid, canonical lookup, OCR-sync RPC, duplicate lookup, lease-stale and other internal failures into allowlisted diagnostic categories (never raw errors/tokens/PII). Keep existing retry bounds and lease/document compare-and-set. Add regression tests proving no raw exception leaks and no booking gate changes. Check origin/tunnel health separately: `/healthz` can pass while webhook requests fail.
- [ ] **P0 — Trace new three failures:** correlate `2A31F2`, `8D97D4`, `53C0E4` to exact n8n run and application stage. Confirm human-review warnings and correct follow-up state, not an invented auto-bookable result.
- [ ] **P1 — United India (5):** compare current original PDFs with field source text; fix only trained layout recognition, vehicle identity/make/IDV and invoice IGST/stamp reconciliation under regression fixtures. Do not default missing charges.
- [ ] **P1 — Magma (2), Tata AIG (2), SBI (1), IFFCO (2):** handle each layout’s failed checks with current PDF evidence; preserve negative fixtures. IFFCO `90CD57` needs application missing-field reconciliation despite n8n passing.
- [ ] **P2 — Unsupported Motor formats:** Oriental Misc Class D `C18AE5`, ICICI unrecognized `D95E82`; add targeted classifier/parser contract with samples and negative tests. **No Non-Motor work in this milestone.**
- [ ] **P3 — Verified canonical review:** `8D0360`, `083DC5`, `797E39`, `8E1C54` — inspect exact ownership, customer, intermediary and booking preflight records individually, correct mapping defects, keep real conflicts on hold.
- [ ] **P4 — Safe deployment/recovery:** reviewed PR + passing CI; explicit production approval; controlled one-at-a-time re-extraction only for eligible Motor cases with current document identity, no duplicates, verified source and accounting/ledger postconditions.
- [ ] **P5 — AI Studio UI:** show separate parser/queue/booking statuses; exact allowlisted blocker, latest execution ID where available, last attempt and action; avoid generic ‘Processing’ for unsupported/review cases.

## Implementation ledger

| Time (IST) | Action / commit / CI | Outcome | Next step |
| --- | --- | --- | --- |
| 2026-12-04 | Created dedicated scoped Motor branch and this living handoff. | Baseline frozen. 21 Motor cases in scope; two Non-Motor confirmed manual. | Implement P0 allowlisted worker-stage diagnostics with tests; then check CI. |

## Required handoff at every fresh-agent switch

1. Read this file and the latest commits on `fix/motor-intake-exception-backlog-20261204`; check exact CI results before claiming any fix succeeded.
2. Requery current `policy_intake_requests` and queue/booking rows; distinguish `verified`, `exception`, `unsupported`, `failed`, `duplicate`, `finalized`.
3. Fetch latest n8n execution and failing node by `intake_id` **and current `document_id`**, plus Vercel worker logs. n8n `success` alone is not semantic validation success.
4. Reconfirm `9A7F7D` and `41FF80` remain manual and excluded.
5. Work only on narrow Motor fixes; always update this ledger and the remaining-count snapshot.
6. Never assert live policy booking unless its actual finalized policy, finance rows, current policy copy and ledger are independently verified.
