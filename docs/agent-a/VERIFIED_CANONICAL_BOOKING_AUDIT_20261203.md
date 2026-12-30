# INSUREIT Agent A — verified intake canonical booking, read-only findings

Date: 2026-12-03 IST. Branch: `fix/ai-intake-verified-agent-a-20261203`.
Scope: **only the exact eight assigned intakes**. This document is not the coordinator release plan.
No production database writes, automatic booking, claim/retry invocation, feature-flag activation, reviewer reassignment, source overwrite, or release.

## Production cross-check
- GitHub `main` release charter read before inspection.
- Current Vercel `portal.insureit.in` is READY on `1492f4d0010c0c3cbb3b9325a1811d511bfa2c11` (#5455 included).
- All eight remain `in_review`, `final_policy_id IS NULL`, with a `verified` current-document queue, zero queue exceptions and a saved draft.
- The SQL audit in `infra/policy-learning/tests/agent-a-verified-booking-readonly.sql` has been executed successfully against the connected production PostgreSQL service as **SELECT only**. It emits only booleans/counts/classified ledger states, never customer identity or PDF contents.
- All eight have exactly one active intermediary matching their intake source type/code; existence alone does **not** establish a resolvable active Sales RM. All four automation drafts presently have blank `rmName`; the standard resolver may fill it during conversion if intermediary/RM master links validate.
- All four automation cases have terminal original `review_required` attempts. A repaired worker must **never replay these original rows**, even if a validation defect is corrected.

## Per-intake decision
| Intake | Source / ledger findings | Current decision and necessary action |
|---|---|---|
| PIR-261202-8E1C54 | ICICI 3005, 13/13, current PDF; original `vehicle_ownership`; one existing vehicle with matching chassis; no registered match by policy number | **Manual identity/ownership reconciliation required before any second, separately authorized claim**. Do not overwrite or reassign existing vehicle owner. |
| PIR-261202-797E39 | IFFCO CV, 18/18, current PDF; original `commercial_identity_review`; no registered policy/chassis match | **Held** until verified insurer commercial identity/premium-to-class/RTO evidence is reviewed. Strict IFFCO-specific rules remain intact. A new scoped claim, not replay of original, would be needed after proof. |
| PIR-261202-083DC5 | ICICI OD, 13/13; original + first canonical recovery `canonical_booking_review`, second-stage `extraction_review`; one later competing open intake by normalized policy number (see #5452 duplicate routing); no matching registered policy/chassis; current original PDF unchanged | **Do not retry** until coordinator approval and response-path health verification. PR #5455 migration `20261203094500_icici_od_083dc5_http502_once_retry.sql` is installed. `policy_intake_ai_icici_od_http502_recovery` currently contains **zero claims**. Its allowlisted retry is OFF. n8n workflow `0uGscm0WUegvxa6V` execution `4058` at 06:32:28–06:32:39 UTC reported success and executed `Return INSUREIT Review-Only JSON` without node error; Vercel recorded HTTP 502 on the calling path at 06:32:31 UTC. This proves successful internal processing, **not** healthy synchronous HTTP delivery. Never use a successful n8n execution as permission for an unapproved retry. |
| PIR-261201-8D0360 | Tata AIG private car SAOD, 18/18; original `canonical_booking_review`, saved draft revision 1 with issuance date and no persisted RM; no registered policy or chassis match | **Canonical failure details not yet proven.** Run read-only canonical-diagnostic/payload check and RM master resolution. Do not alter the signed issuance date or assume an arbitrary retry can pass. Any recovery needs new exact-case authorization after proving noncommit. |
| PIR-261127-863F68 | Assigned manual reviewer, ICICI 3005 13/13; terminal `vehicle_ownership`; existing chassis-matched vehicle | **Assigned reviewer only**, resolve insured/customer-vs-vehicle owner and existing policy history, preserving existing ownership evidence. No unattended claim/takeover. |
| PIR-261127-7222F7 | Assigned manual reviewer, ICICI 3005 13/13; terminal `vehicle_ownership`; existing chassis-matched vehicle | **Assigned reviewer only**, same individual ownership/identity review. No unattended claim/takeover. |
| PIR-261124-90C2DE | Assigned manual reviewer, ICICI 3005 13/13; no auto-attempt; active registered policy with the *same normalized policy number, chassis, insurer ID, policy product and issuance date* | **Already registered independently of this intake. Do not create another policy.** Assigned reviewer should inspect provenance and decide whether this is a duplicate intake or requires a link to the pre-existing canonical policy, using an authorized/audited workflow. Do not silently set `final_policy_id`. |
| PIR-261121-C4AE25 | Assigned manual reviewer, NIA CV 16/16; no auto-attempt; active registered policy with the *same normalized number, chassis, insurer ID, policy product and issuance date* | **Already registered independently of this intake. Do not create another policy.** Assigned reviewer reconciles intake-to-existing-policy provenance before any authorized link/closure; never change customer or financial records. |

## Release / engineering decisions
1. The highest immediate correction is **reconciliation visibility**, not an automatic-booking bypass: use the checked-in read-only audit to distinguish source-current verified intakes, terminal claims, registered duplicates, existing vehicle ownership, competing open intakes and reviewer assignment.
2. **Safe to auto-onboard now: zero of eight**. This follows actual terminal claims or human assignment/registered duplicates, not lack of extraction. A new scoped recovery for `797E39` or `8D0360` is only a future candidate if the unresolved canonical evidence is proved and the coordinator authorizes a fresh immutable attempt; `8E1C54` additionally needs ownership reconciliation.
3. Do **not** create a migration or modify `finalize_policy_intake_motor_v1` without a demonstrated failing predicate and a separately reviewed exact-intake authorization. If a future gate requires SQL changes, create a unique new migration and a disposable **real PostgreSQL** authorization fixture including negative actor, source drift, competing intake and duplicates.
4. Do not edit shared `handoff-actions.ts`, `ai-policy-auto-booking-server.ts`, common release Markdown, `verify-web-portal.yml`, n8n active parser, existing migrations or other agents' files. The standalone audit remains isolated from booking execution.
5. Coordinator release gate: verify production deployment/flag and operator credentials without exposing secrets; inspect canonical diagnostic results and assigned reviewers' reconciliation; insist on CI + real PG safety fixtures for any later claim/finalizer changes; approve each rollout separately. No merge/deploy has been performed here.

## Tests
- **PASS:** Production PostgreSQL executed the complete standalone read-only audit SQL and returned exactly eight scoped rows, each with current source, saved draft, ledger state, and conflict counts.
- **PASS:** Independent local n8n execution metadata for `4058` shows `success`, response-producing final code node executed once with no node error.
- **PASS:** Current production zero-claim retry-ledger count for `083DC5`.
- **NOT RUN:** Any booking/authorization mutation test, new PG claim fixture or HTTP replay; the branch proposes no such executable change, and production replay is prohibited.
- **NOT PROVEN:** Healthy live n8n HTTP response for new requests, the exact cause of Tata canonical rejection, final RM resolution, and human ownership/duplicate reconciliation.

Request to coordinator: review this read-only diagnostic PR. It is **not** a request to merge booking logic, activate the HTTP502 retry or deploy a database migration.


## Continuation — 3 December 2026, 12:xx IST (new exact-source diagnostics)

### Source/RM path: verified active, not a source-assignment defect
A second read-only query followed **all eight** active partner intermediaries through `intermediary_onboarding_applications.partner_record_id` and the newest `posp_misp_onboarding_profiles.associate_employee_id`. All eight identify a Sales employee with `employment_status=active`, a nonempty name and Sales department. The intermediary row's direct `associate_employee_id` is NULL in all eight, but the canonical `resolveRmName` function already supports the application→partner-associate fallback. Consequently, blank saved `rmName` in the four automation drafts is **not** evidence of an orphaned RM. Avoid any permanent manual RM override or source rebinding.

### Customer/ownership identity counters (no names or mobile values exported)
- `8E1C54` / `863F68` / `7222F7`: each matching chassis already belongs to a customer master whose contact name does **not** equal the draft's insured name. Each uses a shared phone appearing in 177 customer rows and has **zero** exact-name-plus-phone master matches. This supports retaining the existing `vehicle_ownership` hold; do not auto-create a customer then transfer the vehicle.
- `90C2DE`: 88 customers share its phone, zero exact name+phone matches, but the already-registered policy uses the **same chassis, insurer, product and issuance date** and the vehicle-owning customer has the draft insured name. Requires reviewer provenance reconciliation, not another policy.
- `C4AE25`: one exact-name-plus-phone match; matching vehicle owner and an active same-number policy. Reviewer reconcile only.
- `8D0360` and `797E39`: zero customer master entries share the supplied mobile in the bounded direct SQL equality snapshot. The canonical flow may safely *propose* creating a distinct customer, but its identity validation remains authoritative; no auto-booking is authorized by this observation.
- `083DC5`: 88 phone matches, zero exact-name-plus-phone matches; one **later** same-number intake already routed to Duplicate in the coordinated migration. No claim replay or retry authorization.

### IFFCO source-certified optional RTO logic defect — exact candidate found
`PIR-261202-797E39` is an unregistered IFFCO Miscellaneous Class D Package, 18/18, with no `vehicle_rto_name` source field. Its draft has `registrationMode=unregistered`, no RTO city, and no `IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:` note. Those absences are consistent with the separately certified `assessIffcoAutoOnboarding` rule in `policy-iffco-auto-eligibility.ts`, which declares both RTO location fields **optional** and explicitly prohibits guessing an authority from an insured address.

But `convertVerifiedAiIntakeCore` in shared `app/development/ai-policy-onboarding/actions.ts` (around the commercial draft consistency check) rejects every pending IFFCO handoff unless `forwarded.draft.remarks.includes("IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:")`. `prepareVerifiedN8nIntakeHandoff` only creates that marker if it actually received a `vehicle_rto_name` field with source evidence starting `IFFCO policyholder address city only;`. Since this case has **no** such field, the marker is intentionally absent. The downstream check therefore incorrectly fails **even when the source-verified vehicle/draft fields match**. The stored ledger reason is `commercial_identity_review`, consistent with this deterministic contradiction. This explains a sufficient failure condition, but does not prove that all other runtime predicates would pass after repair.

The saved draft's ICICI/Tata basic-premium compare method must **not** be transplanted into IFFCO: IFFCO source TP includes CPA while the canonical draft correctly splits CPA out of TP. A raw OCR TP-vs-canonical-TP mismatch alone is not a premium defect.

**Proposed precise integration** (coordinator-owned shared file; not modified on Agent A branch):
- Replace only the IFFCO RTO provenance subclause in the existing commercial draft consistency check with `verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft}).ok`.
- Import the new standalone module `apps/web-portal/lib/policy-iffco-handoff-rto-evidence.mjs` from that shared action during the serial integration window, only after reviewing TypeScript typing/CI and pre-existing IFFCO cases.
- If the PDF has no source-certified RTO city, do **not** require a provenance note or populate the unknown city. If there *is* source-certified provisional city or registered MP plate, strictly require matching city, marker and appropriate evidence; mismatches and invented notes remain blocked. Leave all other commercial guards, CPA reconciliation, source matching, duplicate/authorization/ownership and finalizer logic unchanged.
- This is **not** an automatic green light for `797E39`: original attempt is immutable terminal review, so a separate exact-case service-role recovery ledger and finalizer authorization would still require coordinator approval and real PostgreSQL positive/negative tests. Do not reset or reuse the original attempt.

### Tata AIG SAOD additional check
For `8D0360`, the existing draft's issuance date, chassis, engine, insured name, OD, TP, CPA and opt-in selection all agree with the stored source-backed OCR fields. The source/RM path resolves through an active Sales employee. The original terminal `canonical_booking_review` therefore remains a **downstream unresolved canonical transaction result**, not a proven OCR date/premium defect. No retry or date substitution is justified. A read-only actor/permission/date-approval and canonical business preflight is still required before any scoped recovery.

### Standalone code and tests
- New isolated helper: `apps/web-portal/lib/policy-iffco-handoff-rto-evidence.mjs`.
- New isolated regression: `apps/web-portal/scripts/ai-agent-a-iffco-rto-handoff-regression.mjs`.
- Twelve positive/negative tests were run against a local mirrored helper using Node.js 22 and **passed**: optional city missing; invented note/city rejected; qualified provisional geography present/missing/mismatched; exact registered MP-plate provenance; wrong plate; missing plate; untrusted or duplicate source rejected.
- The checked-in helper is **not currently imported** by shared production action and **no shared CI workflow was modified**. Full Web CI / exact checked-in artifact CI has not yet run, and no real PostgreSQL claim test has been created because no claim/finalizer change was proposed.
- No production changes, actor takeover, source/ledger rewrite, second-stage retry, feature flag, direct booking, merge or deploy.

Coordinator may integrate this narrowly scoped IFFCO validator and its test during Agent A's shared-file window. Independently reconcile all owner mismatches and existing policy duplicates before booking anyone.


### Independent HTTP502 transport correlation (no retry executed)
A fresh **read-only** Vercel runtime-log query, across the production project rather than assuming the latest deployment had the old error, returned the historic failure:
`2026-12-03T06:32:31.423Z`, `GET /api/internal/ai-policy-onboarding/auto-book`, deployment `dpl_2gvUXqdSpdcqLeNZCVCz29KmTFcn`, logged `[ai-policy] n8n re-extraction failed { code: 'n8n_bridge_http_failure_502' }`. Local n8n workflow execution `4058` for the same source started at `06:32:28.793Z`, finished successfully at `06:32:39.089Z` and executed the final response-producing code node. The HTTP error was logged **before** n8n processing finished, consistent with a gateway/transport timeout or connection failure. We cannot infer which proxy hop failed, nor infer that a subsequent request would complete; no live HTTP request or once-only retry was issued.


## Additional Agent A continuation — 3 December 2026

- Requeried the exact eight intakes and their production original ledger, PDF-currentness and normalized registered-policy counts. No status changed: all remain `in_review`, source-current and without linked `final_policy_id`; the two assigned existing-policy matches persist. Production READY alias remains SHA `1492f4d0010c0c3cbb3b9325a1811d511bfa2c11`. No production writes.
- Tightened the standalone IFFCO RTO validator: when the original PDF has **no** certified RTO-city field, it now rejects an invented city for **registered** as well as provisional vehicles. Only a truly absent city can pass without a source marker; printed plate/city provenance rules remain strict.
- Fetched the exact committed helper and 13-case regression from Agent A's GitHub branch, reproduced the files in a local Node.js 22 workspace, and ran the tests: **PASS, 13/13**. This is a standalone pure-helper regression, **not** full integration/Web CI or a real database authorization fixture. Coordinator still must wire and verify the shared action separately.
- Tata `PIR-261201-8D0360`: verified saved issuance `2026-11-30`, coverage `2026-12-16`–`2027-12-15`. The production `policy-date-rule.ts` accepts previous-month issuance through the **15th** of the next month without OTP; on 3 Dec, the current date-decision is `allowed`. Thus no reason to overwrite the original issuance date or request old-date OTP as a speculative fix.
- Original Tata claim at `2026-12-01 12:36:26.950454 UTC` finished `12:36:35.494717 UTC` with `review_required / canonical_booking_review`, no policy. The IFFCO original claim at `2026-12-02 09:44:26.549871 UTC` finished `09:44:31.565553 UTC` with `commercial_identity_review`. Both terminal rows remain immutable.
- Attempted read-only Vercel historical log lookup for the Tata failure window; API explicitly reports retention exceeded, **not** that no error occurred. A scoped historical PostgreSQL log lookup returned no matching events, which likewise does not identify the failed canonical predicate. The Tata root-cause **remains unresolved**, and it would be unsafe to invent an authorization patch or replay.
- Safety gate unchanged: No second-stage claim, original-ledger reset, feature activation, live booking, insurer parser edit, shared handoff/worker modification, migration, production schema alteration, merge or deploy. Before granting a new Tata recovery, obtain an authorized read-only canonical preflight with exact validation/transaction category and prove current PDF, approved date, customer/vehicle/duplicate checks and noncommit. A real PostgreSQL positive/negative fixture is mandatory **if** subsequent booking-authorization SQL is proposed.

### Coordinator-ready IFFCO integration replacement (do not apply in parallel)
During the approved single-owner integration window, import `verifyIffcoRtoHandoff` from `@/lib/policy-iffco-handoff-rto-evidence.mjs` into shared `actions.ts`; in its IFFCO-only commercial draft consistency condition, replace the unconditional provisional/registered RTO-marker expression with `!verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft}).ok`. Keep all the surrounding verified-money, RTO state, make/model, PDF, actor, date, customer/vehicle and finalizer predicates. Run the standalone Node regression, full Web typecheck/build/regression and prior certified IFFCO cases; do not treat successful validation as permission to replay `797E39`'s original terminal attempt.


## Authorized shared-file integration — coordinator review confirmed 3 December 2026

- PR #5460 received a GitHub `COMMENTED` coordinator review by `antnish1` at `2026-12-03T07:27:17Z` explicitly approving **integration only**, not merge, deployment or retry.
- The shared `apps/web-portal/app/development/ai-policy-onboarding/actions.ts` blob was verified identical on Agent A's branch and `main` (`f99cab288277ca84a8983d992b4e0b24f1230c2a`) before the write. No parallel edit conflict was observed at integration time.
- Exactly one helper import added and only the IFFCO RTO-marker ternary replaced with `!verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft}).ok`. Adjacent registration mode/number, PDF RTO state, source fuel, model/class/year, premium/CPA, issuance, ownership, duplicate and finalizer checks remain unchanged.
- New direct integration regression `apps/web-portal/scripts/ai-agent-a-iffco-handoff-integration-regression.mjs` asserts the import and invocation are unique, in the IFFCO conditional commercial guard, previous unconditional marker checks are absent, and ten known protected predicates remain.
- The checked-in helper plus its test were evaluated directly using a JavaScript runtime against the exact source fetched from Agent A's GitHub branch: **14/14 assertions passed** (including negative ambiguous/mixed markers). The integrated `actions.ts` was separately checked against the exact committed GitHub source and passed the import/scope/preserved-predicates checks. These targeted checks do **not** represent a Next.js production build, full CI, an executed canonical conversion, or authorization to retry the terminal IFFCO booking attempt.
- GitHub Actions lookups for PR-head `pull_request` and `push` workflow runs returned **no runs**, and commit combined-status lookup returned **no statuses** at this checkpoint. Full web typecheck, lint, build, existing cross-insurer regression and the committed Node-based integration test remain to be verified in the coordinator's CI runner. Do not infer green CI from absence of checks.
- No finalizer changes, SQL migrations, production policy writes, ledger claims, flags, retries, merge or deployment. `PIR-261202-797E39` remains terminal `review_required/commercial_identity_review` pending separate exact-once recovery authorization.

**Coordinator next gate:** review the six-file PR diff and run the CI workflow on the integrated branch, including both `node apps/web-portal/scripts/ai-agent-a-iffco-rto-handoff-regression.mjs` and `node apps/web-portal/scripts/ai-agent-a-iffco-handoff-integration-regression.mjs` as well as existing IFFCO eligibility/premium regressions, full TypeScript typecheck, lint and production build. Do not merge/deploy until checks are green and a second explicit coordinator review authorizes it.
