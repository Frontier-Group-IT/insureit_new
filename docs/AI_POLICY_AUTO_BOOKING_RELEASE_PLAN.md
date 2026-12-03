# INSUREIT — guarded automatic policy onboarding (PR-only release plan)

## Approved behaviour (25 November 2026)
Once a Motor Intake has verified current-document n8n evidence, automatically attempt canonical registration without an interactive confirmation. Include **previously verified open** Intakes as well as future records. Never register an exception, duplicate, stale document, unapproved date, ambiguous customer, vehicle ownership conflict, or canonical booking failure.

## Architecture
- Vercel cron `/api/internal/ai-policy-onboarding/auto-book` runs each minute, separate from the extraction cron. It is disabled unless `INSUREIT_AI_AUTO_BOOKING_ENABLED=true`.
- GET authenticates using the existing high-entropy `CRON_SECRET`; optional POST uses separate `INSUREIT_AI_AUTO_BOOKING_WORKER_TOKEN`.
- The worker signs in as a **dedicated active IT-super-user or super-admin Supabase Auth user** via server-only `INSUREIT_AI_AUTO_BOOKING_OPERATOR_EMAIL` and `INSUREIT_AI_AUTO_BOOKING_OPERATOR_PASSWORD`. Configure this account with existing live manage-system approval, intake review/finalize, policy-create permissions; no anonymous impersonation or client-supplied operator.
- The verified request-scoped access token runs exactly `convertVerifiedAiIntake(id,true)`. Existing current-original-PDF, fingerprint, insurer checks, canonical draft CAS, customer and vehicle matching, date approvals, role checks, RTO rules, duplicate/overlap checks and `onboardPolicy` transaction stay authoritative.
- New service-role-only SQL claims up to 3 verified, nonexception, **unassigned**, open Motor Intakes with an unchanged current document. Intakes already assigned to a human reviewer stay outside unattended claims; automation never silently takes over their work. This is a safety restriction, not an extraction failure. Every claim records the verified dedicated operator's immutable profile ID. A unique intake claim row permits **at most one automatic booking attempt per Intake**, irrespective of worker overlap. A previous uncertain or failed attempt cannot be requeued merely because the extraction worker runs again.
- Outcomes in `policy_intake_ai_auto_booking_attempts`: `claimed` (may be midflight or unknown after crash), `booked`, `review_required`, `uncertain`. Never interpret an old `claimed` row as failed; reconcile Policy Register and Intake before any human-supervised recovery. The ledger deliberately does not have a retry endpoint.
- Studio shows automatic mode and aggregate outcome counters. The manual bulk-convert affordance is hidden while automatic mode is configured. Current queue extraction-verified counts remain extraction counters, not guarantees of booking eligibility.
- No n8n parser nodes, signed-date business rules, existing booking engine, insurer premiums, manual policies or live policy records are altered in the PR.

## Production release order (requires separate approval)
1. Review and merge code only after full Web CI and static auto-booking regression pass.
2. Apply reviewed `20261125123144_ai_policy_auto_booking_attempts.sql` to the correct production database; verify RLS, service-role-only RPC privileges, no old rows modified and zero auto-attempts.
3. Provision dedicated least-privilege-in-practice IT actor with the **existing** required capabilities and secure server-only credentials. Never reuse a personal account. Store credentials only in Vercel encrypted environment variables; do not commit secrets.
4. Deploy the compatible website with `INSUREIT_AI_AUTO_BOOKING_ENABLED=false`; confirm unauthorized scheduler 401 and disabled scheduler 503, and that normal manual conversion still works.
5. Run a controlled non-production/sandbox verification using synthetic or approved test PDFs: valid signed source, duplicate, conflicting customer/ownership, OTP approval, stale document, concurrent cron, crash/uncertain, same-mobile/different-name, and backlog. Compare canonical policy ID and ledger state.
6. Enable the server flag only with release approval. Monitor first three real eligible records one by one, reconcile the Policy Register and ledger, then allow scheduled backlog draining. Stop immediately on unknown outcomes and keep flag off until reconciled.
7. Rollback: disable `INSUREIT_AI_AUTO_BOOKING_ENABLED`; never delete/recycle claimed rows or manually reset PDFs without case-level review. The other extraction cron continues independently.

## Remaining verification
This PR adds static/contract regression tests and requests normal Web CI. It is **not evidence** of signed-PDF end-to-end test, database migration application, eligible production totals, or booking success. All are release gates. No automated booking should occur merely by merging code.

## Security / scope
`policy_intake_ai_auto_booking_attempts` is RLS-enabled with service-role-only access. Every mutation requires service-role and stable immutable attempt identity. Service-role access is used only to acquire/finish a claim, not to bypass human-equivalent canonical booking authorization. No webhook accepts customer IDs, PDF fields, source URLs, policy payload or arbitrary Intake IDs from untrusted callers.


## Continuation checkpoint — 3 December 2026 (IST), after PR #5442

### Proven implementation
- Deep read-only canonical booking diagnostics PR #5441 was merged (per prior handoff).
- Five-case ICICI OD one-time recovery PR [#5442](https://github.com/Frontier-Group-IT/insureit_new/pull/5442) is **merged**, merge commit `88c42c42d14e9b572ed17f05ee6b7605856bcb74`. Its SQL function `claim_ai_auto_booking_icici_od_once_v1` is restricted to the exactly five 2026-12-02 cases; worker activation uses `INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY=1`, batch limit 2, `canonicalRecovery:true`, current source and existing canonical safeguards. Merge is not deployment.
- Earlier continuation reported production SQL migration installed and the Vercel flag configured; **this continuation did not independently re-check flag or migration presence**.

### New read-only verification in production, 3 December 2026
Supabase project `Insureit_Web`, ref `ilzhsfqqjyppzzvfscmh`, reports ACTIVE_HEALTHY. Direct read-only joined queries confirm for **all five**:

| Intake | Current status | Extraction | Original booking | Recovery attempt | Final policy |
|---|---|---|---|---|---|
| PIR-261202-C5CCC9 | in_review | verified, 13/13, ICICI OD | review_required / canonical_booking_review | none | none |
| PIR-261202-083DC5 | in_review | verified, 13/13, ICICI OD | review_required / canonical_booking_review | none | none |
| PIR-261202-15C491 | in_review | verified, 13/13, ICICI OD | review_required / canonical_booking_review | none | none |
| PIR-261202-62A411 | in_review | verified, 13/13, ICICI OD | review_required / canonical_booking_review | none | none |
| PIR-261202-0FC191 | in_review | verified, 13/13, ICICI OD | review_required / canonical_booking_review | none | none |

For Intakes created since Dec 1 with no final policy, processing queue grouping: 8 verified (in_review), 9 exception (processing), 5 unsupported (processing), 12 duplicates (11 ready_for_review + 1 processing), plus 1 rejected/failed. Therefore **22 open unbooked non-duplicate processing candidates** (8+9+5), with the rejected/failed case tracked separately; do not confuse these queue categories with successful booking.

Vercel connected project `insureit_new` returned latest visible READY production deployment `dpl_zpNwX2hHXvd67cKv7CQzWgxYihiQ` at commit `808631f94d5f353c6be5d8c104a34dbbd41e224f`, older than PR #5442's `88c42c4`. Thus **this connection does not demonstrate that the recovery code is deployed**; do not claim activation or booking success. A second Vercel connection did not have this project.

### Priority next actions (no unsafe retries)
1. Check the actual production alias/deployment and any manually triggered release pipeline against `88c42c4` or a descendant. If still serving `808631f`, deploy using the existing authorized production release process, then verify its alias and SHA; do not conflate GitHub main merge with live code.
2. Read-only confirm the five recovery rows are still source-current and permitted; confirm the service-role RPC exists, the feature flag's effective production environment and cron execution success. Check scheduler invocation and server logs for the specific scoped-claim outcome, without exposing secrets.
3. Once code is verifiably active, watch the maximum-two-per-batch controlled attempt ledger; reconcile every resulting canonical policy ID and exact failure code against the original five intake numbers. Never reset terminal attempts or claim rows, bypass assignment rules, force an intake status, or retry uncertain outcomes.
4. Investigate remaining 3 verified non-OD cases, 9 exceptions, 5 unsupported layouts separately. Preserve successful parser behavior and source-certified insurer-specific rules.
5. Maintain dated evidence, PR numbers, production SHA, individual ledger results and outstanding blockers in this Markdown document on each continuation.

**No code change, policy booking, retry, or production data mutation was performed in this 3 Dec continuation.**


### Follow-up verification — 3 Dec 2026, 10:xx IST
- Verified that **the latest main SHA** is `976c54a43183e3a834083f06a68717108c0c5460`; PR #5442 recovery merge `88c42c4` is older than current main and must be included by the normal release history check.
- Vercel production deployment listing (15 recent entries) still has latest READY deployment `dpl_zpNwX2hHXvd67cKv7CQzWgxYihiQ`, commit `808631f94d5f353c6be5d8c104a34dbbd41e224f` — **no confirmed deployment of the recovery worker**. The INSUREIT project is `prj_OLXA2UB1LwMd0UidP8MNa1O9MLuq`, domain `portal.insureit.in`.
- Vercel production variable `INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY` **exists** (encrypted); variable presence alone does not prove value `1` or current deployment inclusion. The primary automation flag, dedicated operator variables and `CRON_SECRET` also exist. No secret values were retrieved.
- Database function `public.claim_ai_auto_booking_icici_od_once_v1(uuid, integer)` exists, service_role execute is allowed, authenticated execute denied. Five intake ledger records rechecked: 13/13 verified, old `canonical_booking_review`, no new recovery claim, no final policy.
- **Release mechanism is explicitly manual-only**: `.github/workflows/deploy-vercel-manual.yml` uses `workflow_dispatch` on `main` with required input `confirmation=DEPLOY`, validates Vercel project `prj_OLXA2UB1LwMd0UidP8MNa1O9MLuq` and team `team_DsOUqnF8Pbd7YGNt8RCE8NgA`, then `vercel pull --environment=production`, `vercel build --prod`, `vercel deploy --prebuilt --prod`. Git-triggered deployments are deliberately disabled. The separate legacy `deploy-production.yml` is also dispatch-only and performs release provenance checks.
- **Operational next action:** Run the existing GitHub Actions **Deploy INSUREIT to Vercel (Manual Only)** workflow against `main` with `confirmation=DEPLOY`; verify it publishes a READY production deployment for `976c54a` (or newer verified main) and the production domain resolves to it. Do **not** assume deployment succeeded from a GitHub merge or from the encrypted flag's existence.
- This continuation has not dispatched the deployment because the accessible GitHub connector provides repository reads and PR writes but no `workflow_dispatch` action. Do not replace this release workflow with a direct Vercel Git build, because the project deliberately uses its prebuilt manual process.
- Following verified deployment, watch cron / worker logs and read-only recovery ledger before taking further actions. Never manually reset original terminal attempts.


## Post-deployment execution and incident — 3 December 2026, ~10:50 IST

### Live deployment confirmed
- Vercel production deployment `dpl_G2g3SMoPYaD3CWhHK3MkVfu4zwBH` is READY on merge commit `914fca9eaedccf1ddbdcf70fcde800b457cd1fb9`, containing PR #5442.
- Deployment alias lookup confirms `portal.insureit.in` is attached to this new deployment. Early traffic on old `808631f` was during alias/cron transition. Later runtime logs explicitly show GET `/api/internal/ai-policy-onboarding/auto-book` on the new deployment.
- Production variables `INSUREIT_AI_AUTO_BOOKING_ENABLED=true` and `INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY=1` were verified via exact Boolean comparisons without printing secret values.
- `public.claim_ai_auto_booking_icici_od_once_v1` is present and service-role-only.

### Five-case recovery ledger after controlled batches (LIVE / read-only)
| Intake | Recovery ledger state | Failure code | Intake policy booked? | Queue |
|---|---|---|---|---|
| PIR-261202-C5CCC9 | review_required | canonical_booking_review | No | exception / booking_review_required |
| PIR-261202-083DC5 | review_required | canonical_booking_review | No | exception / booking_review_required |
| PIR-261202-15C491 | review_required | canonical_booking_review | No | exception / booking_review_required |
| PIR-261202-62A411 | review_required | canonical_booking_review | No | exception / booking_review_required |
| PIR-261202-0FC191 | review_required | canonical_booking_review | No | exception / booking_review_required |

All five were claimed only once and reached terminal review; no new policy ID. **Never reset or replay these records** while authorization/transaction evidence is unresolved.

### Confirmed database rejection
Supabase production PostgreSQL logs at 05:20:41 and 05:20:51 UTC explicitly state:

> Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.

This is emitted by `public.finalize_policy_intake_motor_v1`, not the n8n PDF parser. The failure happens before the final policy-write transaction. The existing function checks a `claimed` canonical recovery row, reason `canonical_claim_authorization_fix`, operator equality to `p_payload.meta.requestedBy`, verified queue, exact document ID/fingerprint and current policy PDF. This path *exists*, but the database rejected the live call. We cannot yet tell which predicate was false inside the transaction. Do not imply that current terminal evidence proves a previous in-transaction state.

Read-only checks after execution show the five ledger rows reference the same current PDF/fingerprint and operator as their original attempts, reason `canonical_claim_authorization_fix`, no conflicting registered policy number, and no final policy; after the failed attempts their queue is now `exception` (updated by the existing review-hold path), so current data cannot be used as if it were the pre-failure verified snapshot.

### Safe repair required before any new recovery
1. Add a **read-only, structured, source-safe finalizer authorization preflight** inside the same transaction or a strictly equivalent security-definer read-only function, returning booleans/category only for operator equality, recovery ledger state/reason, queue state, document/fingerprint and current source. Do not emit customer/policy identifying data or raw exception text in logs.
2. Inspect the verified actor profile path, `meta.requestedBy` construction, and the effects of `prepareVerifiedN8nIntakeHandoff` on the queue state before finalization. Establish the exact failed predicate using evidence, not guesses.
3. Apply any code/SQL correction only to this five-ID OD cohort; preserve all existing reviewer, signed-PDF, duplicate, policy coverage, and canonical finance guards. Require CI with a real PostgreSQL authorization fixture and a known-negative operator mismatch test.
4. Because all five immutable once-only claims are now terminal, any future reattempt needs a **new separately controlled, distinct exact-case recovery authorization** after proven noncommit and current-source/duplicate checks. Do not mutate or reuse terminal rows.
5. Record post-fix deployment commit and per-policy final policy IDs only once actually verified in the Policy Register.

**No production database or policy writes performed during this investigation.** This handoff records the observed automatic recovery attempts, which were executed by the already configured worker after the user's deployment.


### Root cause isolated and patch staged — 3 Dec 2026

Inspection of `apps/web-portal/app/policy-intakes/handoff-actions.ts` identified a **specific verified-to-exception regression** in `prepareVerifiedN8nIntakeHandoff`: its `verifiedIcici3005` branch admitted `icici_3005_n8n_native_pdf` but omitted the already-trained `icici_3005_od_n8n_native_pdf`. After the automatic recovery claim was acquired, `convertVerifiedAiIntakeCore` re-read the current PDF and called this handoff with draft replacement; the handoff then marked OD queue rows `exception / booking_review_required`. The SQL finalizer accepts canonical recovery claims **only while the queue remains `verified` with no exceptions**, so the recovery authorization became invalid before policy save. This matches the observed PostgreSQL rejection and the exception updates, but is not yet an end-to-end replay proof.

Fix branch `fix/icici-od-verified-handoff-20261203` adds the OD parser to the standard ICICI verified handoff eligibility while retaining `hasVerifiedN8nParserEvidence`, premium presence, all seven source-identifying fields, accepted issuance date, exact PDF identity, and the downstream canonical review checks. A new `icici-od-handoff-verification-regression.mjs` asserts both parser families and the existing preconditions; `verify-web-portal.yml` runs it. No production writes or ledger changes are included.

**Recovery caveat:** all five 2026-12-02 OD one-time attempts are already terminal `review_required`; deploying the handoff correction alone will not rebook them. A separately designed **new exact-five second-stage authorization**, independently proving zero finalized policies, exact current source, no duplicates, and no other outstanding uncertain claims, is required before a new attempt. Do not reset these terminal rows or enable a broad replay.


### Confirmed deployment of PR #5448 — 3 Dec 2026 (follow-up)

- User confirmed manual deploy. Vercel production deployment `dpl_6crAU5iayw7mBRVHZguNom43b9d3` is **READY** on `df5ae528506167a3a3c13963337657850cd3bca9` (PR #5448); the deployment's aliases include `portal.insureit.in`. At the time of this checkpoint GitHub main has advanced to `38ea2f3f6840c218f820001f79e4da8bc4cb1c87`, but this is not a claim that those subsequent unrelated commits are live.
- Fresh production read-only SQL confirms **0/5 booked**; each of `PIR-261202-C5CCC9`, `PIR-261202-083DC5`, `PIR-261202-15C491`, `PIR-261202-62A411`, `PIR-261202-0FC191` remains `in_review`, with 13-check `icici_3005_od_n8n_native_pdf`, queue `exception / booking_review_required`, original attempt `review_required`, canonical recovery attempt `review_required / canonical_booking_review`, and no `final_policy_id`. No new claims occurred merely by deploying the handoff eligibility fix.
- The existing `policy_intake_ai_canonical_recovery_attempts` table has one immutable per-intake primary key, `state`, `finished_at`, `policy_id` and `failure_code`. The previous `claim_ai_auto_booking_icici_od_once_v1` expressly excludes an intake with any existing canonical recovery attempt. Therefore **do not clear those rows, re-verify queue state by hand, or force the old claim RPC**.
- Next implementation must introduce **separate, exactly-once, exact-five second-stage ledger and claim**; prove no finished/uncertain/claimed competing recovery, original and first recovery are finished deterministic reviews, unchanged original/current signed PDF ID/fingerprint and current insurer parser evidence, draft revision/source compatibility, current unassigned automation intake, no registered policy number or conflicting policy/vehicle history, and same verified IT operator. A safe read-only preflight should enumerate which conditions currently hold. Only the new ledger's active `claimed` entry can qualify for the narrowly scoped finalizer authorization. Never relax existing canonical financial, customer identity, date, or coverage rules.
- Follow the existing migration+tests+PR review process before any production schema change, with a new explicitly disabled-by-default worker flag and bounded batches. The source fix is deployed, **not equivalent to successful onboarding**. Do not describe the five as booked until verified in Policy Register.


### Second-stage ICICI OD implementation (branch `fix/icici-od-second-stage-20261203`)

- Read-only production preflight on 3 Dec confirms the exact five allowlisted rows retain a matching unchanged current document/fingerprint, verified `icici_3005_od_n8n_native_pdf` 13/13 queue, a fresh saved draft and unassigned `in_review` Motor automation Intake, with `final_policy_id` still NULL. Both original and first canonical-recovery attempts are `review_required / canonical_booking_review` with finished timestamps, no policy IDs and matching operator/current PDF. No matching registered policy number was found.
- New migration `20261203070000_ai_icici_od_second_stage_safe_recovery.sql` defines a distinct PK-per-intake `policy_intake_ai_icici_od_second_stage_attempts` ledger, RLS enabled, service-role-only permissions, a one-per-batch allowlisted claim RPC and an exactly-once terminal finish RPC. It does **not** reset first-stage history.
- The migration includes a checksum guard against the currently deployed `finalize_policy_intake_motor_v1` definition (`a3a664c5a40c846882895836af5dd1ee`) and replaces it only with one added exact-five active second-stage claim authorization branch. It retains all other original finalizer checks, draft CAS, current document, policy onboarding and canonical financial/customer/coverage transaction.
- Server worker attempts this recovery only when the new flag `INSUREIT_ENABLE_ICICI_OD_SECOND_STAGE_RECOVERY=1` is explicitly set; absent/other values leave it inert. Each call claims **at most one** row. The existing authenticated IT operator and `convertVerifiedAiIntake` pipeline remain the sole booking path. Any transport uncertainty is terminal, not replayed.
- New CI regression `ai-icici-od-second-stage-recovery-regression.mjs` verifies five-case allowlist, PDF/fingerprint/actor matches, strict terminal first-stage evidence, duplicate preflight, isolated ledger, service-only RPCs, exact SQL finalizer clause, and worker flag. The standard web-portal CI runs it.
- **Not yet approved for production recovery:** merge and deploy worker only after CI; apply migration separately with the current finalizer checksum and verify schema/perms/RPC signatures; recheck the five Policy Register identities. Only then enable the new flag in production and deploy that env change. Do not switch it on or invoke the claim before those checks. No bookings or schema writes were made as part of drafting this PR.


#### Duplicate-intake discovery and safety decision

A further production **read-only** lookup of saved policy numbers found that `PIR-261202-C5CCC9` and `PIR-261202-083DC5` are *competing open intakes for the same normalized policy number*. None of the other three exact-case intakes shares its policy number with another open intake in the inspected draft set. All five had zero matching existing vehicle masters (by normalized chassis) and no active coverage overlap found in that read-only comparison.

The second-stage SQL claim now **rejects both conflicting cases** while both competing open intakes remain. It does not randomly choose one to book, reassign a customer, mark either duplicate, or alter their drafts. Only three distinct, noncompeting candidates may be claimed if every other guard still passes. The two conflicting cases need explicit source-backed identity reconciliation and selection of the canonical intake before either can be booked.

Synthetic PostgreSQL regression now tests that a second open Intake with the same normalized policy number blocks the claim; the disposable fixture also models Supabase service-role `BYPASSRLS` without granting it to ordinary roles. No production security permissions were relaxed.


### Second-stage recovery merged and database installed — 3 Dec 2026 (post-CI release checkpoint)

- PR #5450 merged as `d5a390e94805a216525a5c674e614c265e17111e`. Both GitHub Actions checks passed on its final head `619900b0d92bdd874d8d2f547618afa4d3d145a6`: full web portal regressions/typecheck/lint/production build and synthetic PostgreSQL 16 old/new claim-safety, roles, first-stage immutability, competing-open-intake exclusion, idempotency and terminal finisher.
- Supabase production migration `ai_icici_od_second_stage_safe_recovery` applied successfully, behind the pinned original-finalizer definition checksum `a3a664c5a40c846882895836af5dd1ee`. A second read-only verification confirms the isolated ledger exists and has **zero claims**, RLS enabled, `anon` and `authenticated` cannot execute claim/finish, `service_role` can, and the finalizer recognizes the new ledger's active claim gate.
- Current live status remains **0/5 booked**, all five `in_review` with verified queue, original and first recovery both terminal `review_required`. The duplicate-open-intake conflict remains: `C5CCC9` and `083DC5` compete for the same policy number and are *excluded* by the new SQL; `15C491`, `62A411`, `0FC191` are the three distinct potential candidates, still subject to real-time canonical checks.
- The latest Vercel READY production deployment checked at this checkpoint is `dpl_Cww4uKwrjZMKZeSdLzVSQWRKZEK8` on `4882ceaa467351341cd51d7c95ad124870d43d75`, **not** PR #5450. No new worker code is live yet. The new flag `INSUREIT_ENABLE_ICICI_OD_SECOND_STAGE_RECOVERY` is disabled by default and has not been enabled.
- **Next release gate:** run the existing *Deploy INSUREIT to Vercel (Manual Only)* GitHub Actions workflow on main, explicitly approve with `DEPLOY`, verify the deployed commit includes `d5a390e` and `portal.insureit.in` alias. Then, after another read-only source/Policy Register/competing-intake check, explicitly enable `INSUREIT_ENABLE_ICICI_OD_SECOND_STAGE_RECOVERY=1` in Vercel production and trigger a fresh deployment to adopt it. Monitor exact three candidate claim/final policy outcomes and leave the duplicate pair held. No broad claims, DB retries or terminal-row resets.


---

## Production continuation + parallel-work charter — 3 December 2026 (post PRs #5450–#5455)

**This section is the current status; earlier dated notes are historical and must not be mistaken for the latest live result.** The owner/coordinator of this document is the present chat. Child chats must *read* this plan, but must not edit this file concurrently.

### Verified completed work and production policy registration

- PR #5450, merge `d5a390e94805a216525a5c674e614c265e17111e`: exact-five ICICI OD second-stage ledger/worker/finalizer gate, with PostgreSQL safety and full web CI. Production migration `20261203070000_ai_icici_od_second_stage_safe_recovery.sql` installed.
- All **three distinct eligible ICICI OD cases** are truly booked in `public.policies`, each `status=active`, with matching intake `final_policy_id` and second-stage ledger `booked`. Verified Policy Register identifiers:
  - `PIR-261202-15C491` → `3f132a65-9136-4c88-b19b-99ce02e6b3f1`, policy `3005/O/463471633/00/B00`, issuance **2026-11-20**;
  - `PIR-261202-0FC191` → `3d40cf85-e4fc-46eb-8a55-140fa3f5473c`, policy `3005/O/464092257/00/000`, issuance **2026-11-25**;
  - `PIR-261202-62A411` → `4f59bff3-fd76-4d79-b080-47610804f1e8`, policy `3005/O/464105561/00/B00`, issuance **2026-11-25**.
- The above records were created on **2026-12-03** but the operations Policy Register's default MTD date filter uses **issuance_date** (November), not created_at. Use **All** plus clear source/RM/search filters to see them; the correct November issuance dates must **not** be rewritten. Authorization/hierarchy restrictions still apply per login.
- PR #5452, merge `0c861730ed72528b448cc9a51459152109b17b3c`: duplicate intake routing. Migration `20261203091000_ai_parsed_policy_number_duplicate_routing.sql` installed. Original `PIR-261202-083DC5` stays verified; later `PIR-261202-C5CCC9` is in the **Duplicate** AI queue with `duplicate_policy` and original PDFs/history untouched. Three production triggers enabled. Future same normalized policy numbers route *later* intake to Duplicate, including concurrently processed/late OCR and draft cases. Never alter first intake or create a second policy.
- PR #5453, merge `d3104db4c64d9b70dad3386f2b2f584bfc1b0321`: repairs AI Studio **Auto Onboarded** counter and per-row latest state to include `policy_intake_ai_icici_od_second_stage_attempts`; old original `review_required` outcomes superseded for display only. The earlier **302** did not reflect these 3 successful bookings; under otherwise unchanged source ledger counts, expected counter **305** after web release. This is a display correction, not a booking operation.
- `PIR-261202-083DC5` made one second-stage attempt at **2026-12-03 06:32 UTC**: terminal `review_required / extraction_review` with no policy. Vercel error `n8n_bridge_http_failure_502` at **06:32:31 UTC**. Connected local n8n execution **4058**, workflow `0uGscm0WUegvxa6V`, for that exact intake/document, succeeded ~06:32:39 UTC with 26 fields, 13 passed checks, zero warnings. The evidence indicates a failure/timeout on the website↔n8n response path, not an invalid saved policy; it is not evidence that future HTTP responses will succeed.
- PR #5455, merge `1492f4d0010c0c3cbb3b9325a1811d511bfa2c11`: distinct **once-only, exact-083DC5 HTTP502 retry** with immutable ledger, current-PDF/fingerprint/actor and duplicate protection. Migration `20261203094500_icici_od_083dc5_http502_once_retry.sql` applied successfully. New retry ledger has **zero claims** at last verification. RLS on; service_role-only RPCs; finalizer scoped gate present. Retry flag `INSUREIT_ENABLE_ICICI_OD_083DC5_HTTP502_RETRY` **not configured** and therefore **disabled**. Do not enable until n8n response health is proven and coordinator explicitly approves.
- Latest manual-only production deploy run `47054065749` succeeded. Vercel deployment **`dpl_E1fcdRMfG2gsn7pFNCNzVEr1BTZo` READY** on SHA **`1492f4d0010c0c3cbb3b9325a1811d511bfa2c11`**, with `portal.insureit.in` alias confirmed. It contains #5453 and #5455 code but the exact-083DC5 retry remains OFF. Reconfirm status live for any subsequent report; never claim background monitoring.

### Fresh production inventory — 3 December 2026, read-only Supabase audit

Scope: `policy_intake_requests.final_policy_id IS NULL` and stored intake status **not** `completed` or `rejected`; join `policy_intake_ai_processing_queue` in project `ilzhsfqqjyppzzvfscmh`. This is a snapshot, not a promise about any later intake arrivals:

| Queue group | Count | Treatment |
|---|---:|---|
| Duplicate | **207** | Preserve; do not auto-onboard known duplicate policy numbers. Separate evidence-based false-positive review only. |
| Verified, no booking | **8** | **4 automation / unassigned; 4 manual / assigned.** Agent A. |
| Exception | **10** | **9 automation and 1 manual / assigned.** Agent B. |
| Unsupported | **5** | **5 automation; 3 non-motor and 2 motor.** Agent C. |
| **Total open unbooked** | **230** | 207 duplicates + 23 nonduplicate actionable/research cases. |

#### Agent A — verified / booked-but-held / authorized recovery: EXACT 8

`PIR-261202-8E1C54` (ICICI 3005, automation, 13/13),
`PIR-261202-797E39` (IFFCO CV, automation, 18/18),
`PIR-261202-083DC5` (ICICI OD, automation, 13/13; HTTP502 retry already implemented but **OFF**),
`PIR-261201-8D0360` (Tata AIG private-car SAOD, automation, 18/18);
`PIR-261127-863F68`, `PIR-261127-7222F7`, `PIR-261124-90C2DE` (ICICI 3005, **manual assigned**, 13/13);
`PIR-261121-C4AE25` (NIA CV, **manual assigned**, 16/16).

**Ownership:** verified-to-canonical handoff, finalizer/safe booking authorization, ledger/source/Policy Register reconciliation, worker response-path proof for `083DC5`. Do NOT change original PDF source, policy issuance, insurer parsers or n8n active shared workflow. Manual assigned rows require explicit assignment-owner approval; no automatic reassignment or bypass. Any terminal attempt requires separate exact-intake recoverability proof, not ledger reset.

#### Agent B — exception/failed source verification: EXACT 10

`PIR-261202-265C52` (failed make/model, gross/net/tax and stamp reconciliation),
`PIR-261202-A76C08`, `PIR-261202-EF9191`, `PIR-261202-0801B5`, `PIR-261202-BC71C0`, `PIR-261201-4A0A08` (n8n review-required / parser absent),
`PIR-261202-148AAF` (commercial classifier missed layout),
`PIR-261202-90CD57` (IFFCO CV 18 checks but missing_field),
`PIR-261202-075015` (held_source_or_identity_unverified),
`PIR-261027-81042D` (NIA CV, **manual assigned**, manufacturer/date/draft/conflict/CPA premium exceptions).

**Ownership:** n8n exception diagnostics, existing-insurer parser validation and source-trace/strict field evidence. This agent is the **only** child authorized to propose changes to the currently active shared n8n policy parsing workflow `0uGscm0WUegvxa6V` (and only after reading n8n user preferences, preserving working routes, testing isolated candidates and coordinator review). Do not touch booking finalizer/counter/worker or auto-claim in Agent A's group. Never invent missing source values or release assignment without approval.

#### Agent C — unsupported layouts / new product coverage: EXACT 5

`PIR-261202-41FF80`, `PIR-261202-9A7F7D`, `PIR-261202-26A988` (**three non-motor** `unsupported_layout`);
`PIR-261202-D95E82` (**motor** `n8n_untrained_layout`);
`PIR-261202-C18AE5` (**motor** `n8n_layout_untrained_oriental_misc_class_d_package`).

**Ownership:** source-document product/layout classification, independent source-certified extraction test fixtures and new insurer/product variant modules; especially safe non-motor admission and canonical product-specific onboarding. **Do not edit or activate** the shared production n8n workflow while Agent B owns it. Prototype new candidate workflow(s) or isolated code and bring a tested integration proposal to coordinator. Do not force non-motor documents into Motor booking, bypass policy-type approval, or claim unsupported items without actual source proof.

### Multi-chat isolation and integration contract

1. **One coordinator** (this chat) maintains this document, entire 23-intake inventory, releases, production deployment and ownership map. Child chats do not edit this Markdown, release workflows, Vercel flags, current production data, or GitHub `main`.
2. Each child creates a **unique branch** from latest `main`: `fix/ai-intake-verified-agent-a-20261203`, `fix/ai-intake-exceptions-agent-b-20261203`, `fix/ai-intake-unsupported-agent-c-20261203`. Never write to another child's branch. Each uses a **unique new migration filename** and does not alter already applied SQL migrations or shared database finalizer without coordinator integration approval.
3. **Agent A owns** worker/canonical booking and verification changes; **B owns** fixes to existing active n8n parser routing/diagnostics; **C owns** new unsupported insurer/non-motor product-specific modules. Shared files such as `verify-web-portal.yml`, `ai-policy-auto-booking-server.ts`, `handoff-actions.ts`, `docs/AI_POLICY_AUTO_BOOKING_RELEASE_PLAN.md`, and the current active n8n workflow cannot be concurrently edited. Child PRs should stage their *separate test script* and ask coordinator to integrate shared CI file after rebasing.
4. No child directly merges, deploys, runs/changes production flags, applies production migrations, manipulates a customer's policy/vehicle/customer, resets attempt ledger states, or executes booking as a test. Coordinator checks PR SHA, web/typecheck/lint/build, real PG safety fixture, exact-candidate audit, live state and release order. The existing Vercel deploy remains **GitHub Actions manual-only**. No blind broad replay.
5. Child handoff must include per-ID outcome categories: source evidence found, root cause, exact proposed fix, file paths and migration names, test results, PR URL and commit, safety/conflict/duplicate checks, required rollout, **open user action/consent**, and which cases remain manual or unsupported. No unsupported success claims. Every child rechecks live state read-only before patching because this roster is time-bound.
6. Release order: coordinator reviews A/B/C PRs and migrates/tests in separate integration windows; B's active workflow update and C's new workflow integration are serial, **not simultaneous**. Each new layout must pass source-preserving regression against previously working insurer variants. Count actual active policies using policy IDs and immutable ledger; never infer success from 13/13 extraction or a UI label alone.
7. The goal is to make every **eligible** nonduplicate Intake safely auto-onboardable. Some may legitimately remain manual because assigned, ambiguous, missing insurer evidence, non-motor/product support, or unresolved coverage; document explicit blockers rather than lowering guards. Existing 207 Duplicate rows remain outside the 23-case booking target.

### Child-chat bootstrapping instruction

Each new chat should first open `docs/AI_POLICY_AUTO_BOOKING_RELEASE_PLAN.md` on GitHub `main`, read this **Production continuation + parallel-work charter** section, read exact live source and SQL, requery the assigned intake IDs **read-only**, create its private branch, and refrain from touching other agents' files, workflows or production. The coordinator will accept evidence-backed PRs only, merge sequentially and update this Markdown with resulting deployment and policy IDs.


### Agent C parallel-work checkpoint — 3 December 2026 (coordinator review #5459)

- Agent C's draft PR [#5459](https://github.com/Frontier-Group-IT/insureit_new/pull/5459) contains five independent source-specific candidate extractors: IFFCO CPM `41FF80`, IFFCO Flexi Property `9A7F7D`, IFFCO Marine Specific Voyage `26A988`, Universal Sompo Private Car `D95E82`, and Oriental Miscellaneous Class D `C18AE5`. Agent C's uploaded source-text replay was reported as 5/5 and synthetic 18/18, **not** an active n8n/current-production-PDF end-to-end success.
- Coordinator's **read-only** production reconciliation confirmed all five intake queue/document references point to current objects in `storage.objects` with unchanged matching recorded **file size**, latest object version, bucket/path and queued document ID. All remain `unsupported`, `processing`, with no final policy; their queued extraction fingerprints are NULL. **No byte-for-byte SHA-256 comparison** against Agent C's uploaded sample PDFs was possible from the available read-only Storage metadata. Do not treat a same-size PDF as byte identity.
- Original source admission gate was found **incorrectly admitting an unrelated Oriental property layout** for each of the three IFFCO non-motor intake IDs, and excluding genuine Universal Sompo. This is a blocking cross-insurer hazard. Coordinator-created sub-PR [#5462](https://github.com/Frontier-Group-IT/insureit_new/pull/5462) corrected exact intake→business line→insurer/product/layout admission, Marine end-of-voyage rules, stamp/rounding equations, and added a standalone Node 22 CI workflow plus negative product-mismatch tests.
- On the coordinator integration head, dedicated GitHub Actions **both succeeded**: actual Node candidate test suites and adversarial admission-integrity tests. PR #5462 merged only **into Agent C's isolated development branch** at `3f4dd944fcfae1befee91be67de7ebb4637a2b80`, **not into main**. Root #5459 stays a **draft** pending its full web CI, evidence integration and separate booking approval.
- Coordinator posted serial handoff requirements in [Agent B PR #5461](https://github.com/Frontier-Group-IT/insureit_new/pull/5461) and [Agent A PR #5460](https://github.com/Frontier-Group-IT/insureit_new/pull/5460). **B alone owns** inactive local n8n candidate integration and existing active workflow protection; **A/coordinator own** Motor and distinct Non-Motor canonical booking/financial/duplicate/identity authorization. Never overlap shared workflow edits. Three non-motor products must not go through the Motor finalizer. Marine requires an explicit voyage-event expiry contract or stays manually held.
- **No approval to run production auto claims, book five intakes, activate n8n workflows, change Supabase schemas, merge the root PR or deploy.** Before any release: independent current-byte PDF proof (including signatures under applicable source rules), inactive signed-PDF n8n round trips, regression of working insurer branches, product-specific canonical onboarding/negative authorization tests and sequential coordinator release gates.


---

## Master Coordinator continuity checkpoint — 3 December 2026 (five-agent handoff)

> **Append-only checkpoint.** Historical sections above describe their own earlier verification times and may be outdated. On restart, re-read the latest \`main\`, all open PR heads, CI and production state read-only before acting. This document is the authoritative coordination index, **not** proof that any intake was booked.

### Permanent objective and completion test

**Make all 23 assigned intakes (Agent A 8, Agent B 10, Agent C 5) safely and reliably auto-onboardable wherever the authentic policy evidence, product/legal rules and canonical identity permit.** The objective is end-to-end canonical processing, not additional PRs, synthetic assertions, extracted fields, or green CI alone. An assigned human/ownership-conflict intake must remain subject to audited human approval. An already existing policy must be reconciled/linked, **never booked twice**. Endorsements require verified amendments to their existing base policies, not new policy creation. Source-contradictory or missing mandatory evidence must be held rather than fabricated. IFFCO Marine Specific Voyage \`PIR-261202-26A988\` is **manual-review-only for this release**; voyage-event expiry must not be replaced with an invented calendar date.

**Completion criteria per eligible case:** (1) independently certified **current original PDF bytes**, document and extraction fingerprint; (2) correct original-PDF inactive-n8n parser and web response, no regression of working insurers; (3) trusted server-side insurer/product, customer/partner/RM, vehicle/owner, source date and premium/CPA/tax verification; (4) authorized immutable claim and real *canonical* Motor/Non-Motor database transaction succeeds in a disposable faithful PostgreSQL environment, including dependent policy/finance/document records; (5) negative tests for duplicate, wrong owner/actor, source drift, stale revision, forged fields and concurrency; (6) separate, explicit coordinator release authorization for migration, merge, deploy, flags, retries, active workflow and actual production booking. None of the 23 is currently **verified in this checkpoint** as having passed the full chain or been newly booked.

### Five-agent ownership (keep reminding each agent in every instruction)

| Agent | Scope / owner | Current primary obligation |
|---|---|---|
| **A** | Eight verified intakes; immutable recovery and canonical safety; [#5460](https://github.com/Frontier-Group-IT/insureit_new/pull/5460), [#5464](https://github.com/Frontier-Group-IT/insureit_new/pull/5464), [#5465](https://github.com/Frontier-Group-IT/insureit_new/pull/5465), [#5466](https://github.com/Frontier-Group-IT/insureit_new/pull/5466), [#5467](https://github.com/Frontier-Group-IT/insureit_new/pull/5467) | Finish authorized **nonproduction end-to-end** recovery of IFFCO \`797E39\`, stale-BH Tata \`8D0360\`, and HTTP-response-dependent ICICI OD \`083DC5\`, preserving old terminal attempts; 3 ownership conflicts to human, 2 existing-policy duplicates to reconciliation. Partner with D/E on canonical gates, but original 8 stay assigned to A. |
| **B** | Ten extraction exceptions; existing-insurer parsing and owner of existing inactive n8n integration, [#5461](https://github.com/Frontier-Group-IT/insureit_new/pull/5461) | Four United India candidates \`EF9191\`, \`0801B5\`, \`BC71C0\`, \`A76C08\` now have reported original-PDF inactive n8n runs and web source contract; **not booked**. Drive actual canonical integration with D/E; source-backed CPA removal, bundled CPA split and NEW/chassis. Two endorsements need verified base-policy amendments. Tata BH conflict, IFFCO/Magma missing fuel, and assigned New India without original PDF stay held. Run C's five originals in existing inactive workflow, not a new HTTP test environment. |
| **C** | Five unsupported insurer/product layouts and source admission, [#5459](https://github.com/Frontier-Group-IT/insureit_new/pull/5459) | Fix owned extraction/admission defects (Motor IDV vs Non-Motor sum insured, source rebinding), provide executable adapter to B, resolve failures exposed by actual 5-PDF inactive-n8n replay and D/A canonical payload tests; four Motor/Non-Motor candidates; Marine manual only. Production current-object **byte** identity unproven; same-size PDFs do not count. Sompo tax-head placeholders are not real amounts. |
| **D** | Eight candidate B/C policies' **canonical integration**, [#5472](https://github.com/Frontier-Group-IT/insureit_new/pull/5472) | Initial fail-closed route proposal is **not a booking adapter**. Implement real authenticated server gates and link six Motor cases to existing protected finalizer; build new **atomic Non-Motor** booking transaction for IFFCO CPM \`41FF80\` and Flexi \`9A7F7D\` using the schema of the existing non-atomic manual writer without altering the manual workflow. No client-supplied booleans count as trusted evidence. |
| **E** | Independent all-23 verification, [#5473](https://github.com/Frontier-Group-IT/insureit_new/pull/5473) | 23-ID registry and real PG16 recovery-claim/CAS checks are useful **but 0 full canonical bookings proven**. Build faithful disposable PG16 + actual Motor finalizer/schema/authorization and demonstrate real commits, rollback and concurrency; independently verify D's future Non-Motor atomic finalizer and publish a per-intake gate ledger. E tests, not competing implementation ownership. |

### PR snapshots — read-only GitHub checks at checkpoint

All listed PRs were **open, draft, unmerged** at last check. Head SHA may change; never cite old CI as current-head proof.

| PR | Last observed exact head | Verified CI / qualification |
|---|---|---|
| A #5460 (IFFCO RTO) | \`29554742d5e2d63f16acddfbe31814e427996642\` | Full Web \`47063302533\` SUCCESS; coordinator code review \`6165929243\`; **no merge authorization**. |
| A #5464 (recovery report/read-only SQL) | \`5a0254aa714162e36603acf7780f7d0ef947c5cb\` | Read-only 13-intake audit reported; full CI earlier reported SUCCESS. |
| A #5465 (IFFCO claim preflight) | \`048c7c2ebfff4cf5998b3b14528894f1b804d3a9\` | Dedicated PG \`47068411967\` and Web \`47068412017\` SUCCESS; claim **does not call finalizer**. |
| A #5466 (Tata BH CAS/claim) | \`df972e1389b21f01aa1e49438a022f6f6063d3af\` | Dedicated PG \`47067917702\` and Web \`47067917856\` SUCCESS; no canonical policy committed. |
| A #5467 (ICICI echo canary) | \`e4e2ee9aedaedf2777428ff735446e130dc5d686\` | Dedicated canary \`47067327134\` and Web \`47067326877\` SUCCESS; *synthetic*, no live HTTP echo or retry. |
| B #5461 | \`f643a2a291820ac6abe68676309396fcfabee29f\` | Latest-head Web \`47080212926\` **PENDING** at check; earlier commit \`7cd4cd0e\` Web \`47077360723\` SUCCESS. New head's diff/claims need fresh review. |
| C #5459 | \`1ab1390c9a79733d228ca9ed2f44d6cfb825dfc7\` | Latest-head dedicated Node \`47079301687\` and Web \`47079301438\` SUCCESS. Latest-head contents should be inspected before asserting new integrations passed. |
| D #5472 | \`4c766c3a685054ef45e162de5e55101c9fba8b32\` | Dedicated route negative CI \`47079378340\` SUCCESS; Web \`47079378144\` in progress at prior check. Only routing + handoff; no atomic Non-Motor adapter. |
| E #5473 | \`ea35c6f6dc2a901894b9b4fb87d3994281746281\` | Dedicated PG \`47079702912\` SUCCESS; Web \`47079703111\` in progress at prior check; 23/23 registry is **not** 23 bookings. |

### Exact priority queue for next coordinator

1. **B ↔ C source integration:** Have B execute C's original five PDFs in inactive local n8n \`Oum88IdV3q25yJwW\` using C's trusted adapter and report real execution IDs plus page/evidence discrepancies. Do not modify active shared workflow \`0uGscm0WUegvxa6V\`. Confirm current production original bytes with independent SHA-256 where available, without publicizing private source/hash data.
2. **D + E canonical transaction:** D implements authenticated source→canonical binding and actual atomic Non-Motor SQL transaction (CPM/Flexi), plus existing Motor finalizer integration for six B/C candidates. E proves real policy and dependent rows committed/rolled back in **disposable PG16 with faithful schema**, not a simulated DB or boolean-only route preflight. Share failed predicates back to owner.
3. **A + E recoveries:** A wires IFFCO RTO and Tata BH source-backed CAS/exact-once claims to protected finalizer and demonstrates safe **nonproduction** complete policy commit; ICICI OD \`083DC5\` needs verified nonbooking proxy/HTTP health before **any** distinct retry authorization. Never replay original terminal ledger or turn retry flag ON without explicit approval.
4. **Disposition correctness:** Never force 3 A ownership conflicts into auto-booking, 2 A already-booked duplicates into new policies, 2 B endorsements into new-policy booking, source-conflicting/missing-evidence B cases into invented facts, or C Marine into a fictitious fixed expiry. They must have valid documented human/amendment/reconciliation paths, even though they are among the 23.
5. **Progress scoreboard after every report:** \`23 assigned | source certified | inactive n8n passed | canonical payload accepted | real full-PG booking succeeded | genuinely manual/amendment/duplicate | released | booked\`; always distinguish counts, per-ID exceptions and **actual production policy IDs** if later authorized. Green CI is engineering progress, not a finished policy.
6. **No billable sandbox by default:** B requested a Supabase branch priced at \`$0.01344/hour\` but coordinator **did not approve** provisioning. Use disposable PG16 GitHub Actions/local Supabase first. A full cloud sandbox requires separate cost approval on a demonstrated missing dependency.
7. **Review live state before any release:** Main has advanced since earlier branch bases; rebase/CI each PR against current \`main\` sequentially. Coordinator grants distinct approvals for code merges, production migration, deploy, flags, n8n publication, recovery claims and actual booking. Do not conflate these gates.

### Coordinator comments and continuity

Recorded goal-alignment GitHub comments (public, no confidential source): A [#5465 comment 7373552736](https://github.com/Frontier-Group-IT/insureit_new/pull/5465#issuecomment-7373552736), B [#5461 comment 7374009718](https://github.com/Frontier-Group-IT/insureit_new/pull/5461#issuecomment-7374009718), C [#5459 comment 7373961341](https://github.com/Frontier-Group-IT/insureit_new/pull/5459#issuecomment-7373961341), D [#5472 comment 7374256139](https://github.com/Frontier-Group-IT/insureit_new/pull/5472#issuecomment-7374256139), E [#5473 comment 7374332389](https://github.com/Frontier-Group-IT/insureit_new/pull/5473#issuecomment-7374332389).

**New coordinator chat bootstrap prompt:**

> You are the INSUREIT Master Coordinator. Open the latest \`Frontier-Group-IT/insureit_new\` repository's \`docs/AI_POLICY_AUTO_BOOKING_RELEASE_PLAN.md\` on \`main\`, especially its last five-agent continuity checkpoint. Independently recheck all Agent A–E draft PR heads, latest exact-head GitHub Actions, production policy/intake ledger **read-only**, and the exact 23 IDs. Your permanent goal is **actual safe automatic onboarding of every eligible case with correct amendment, duplicate, manual-review and Marine exceptions**, not CI/test/report output. Keep owner boundaries; issue each agent concrete implement-and-test instructions and finish agent-directed replies with paste-ready text for that same agent. Append verified milestones and pending gates to this Markdown after each substantial review/decision, preserving all historical content; do not overwrite prior checkpoints. No production booking, merges, deploys, migrations, flags, retries, active n8n edits or paid cloud resources without separate explicit user authorization. Make measurable nonproduction transaction progress with disposable PG16 and inspect the real canonical finalizers. Continue from the latest verified evidence; do not trust older SHA/run claims without recheck.

**Important operation:** Editing this documentation alone is authorized by the user's request to maintain continuity; it is **not** authorization to merge engineering PRs or perform operational production changes.


### Agent C source-to-review contract checkpoint — 3 December 2026 (verified by coordinator)

- **Draft PR [#5459](https://github.com/Frontier-Group-IT/insureit_new/pull/5459)** head \`1ab1390c9a79733d228ca9ed2f44d6cfb825dfc7\` (**still open/draft/unmerged** at check); dedicated Node22 CI \`47079301687\` **SUCCESS**, full web CI \`47079301438\` **SUCCESS**. This supersedes the earlier checkpoint's in-progress Web CI status at the same head.
- Verified new modules: \`infra/n8n-local/extensions/agent-c-web-review-candidate.mjs\` (typed insurer/product-specific **review-only** output; booking disabled) and \`infra/n8n-local/extensions/agent-c-non-motor-manual-contract.mjs\` (source-backed proposal matching existing manual Non-Motor creator fields, **not** an atomic booking adapter). Existing parser interface preserved.
- Agent C reports 5/5 replay against *uploaded source PDF page texts*, with CPM \`41FF80\` 15 source-backed risks, Flexi \`9A7F7D\` 10 source-backed risks and −₹0.46 gross adjustment, Sompo \`D95E82\` ₹1,820 printed **total** GST (tax heads unprinted), Oriental \`C18AE5\` Motor review proposal and unresolved Class D master, Marine \`26A988\` review-only event expiry. These reported source-to-contract results are **not** independently run by the coordinator and are **not** live original-binary n8n proof.
- Read code: the Non-Motor mapper deliberately leaves protected IDs (source intake, customer, insurer/master, intermediary, actor/contact) unset. This is a sound fail-closed preview and an **open canonical authorization blocker**, not completion. The new web adapter has \`autoBookAllowed:false\` and \`canonicalAutoBookingTestAllowed:false\`; it does not register itself into the deployed dispatcher.
- **Unfinished cross-agent execution:** B must test five **actual original binaries** using existing inactive n8n \`Oum88IdV3q25yJwW\` while preserving individual page attribution and provide genuine IDs. C must repair any extraction/admission defects found. D owns trusted server-side mapping + new atomic IFFCO CPM/Flexi Non-Motor transaction and protected Motor route; E independently verifies real faithful PostgreSQL booking success/rollback/negative cases. Current production PDF byte SHA-256 identity and five n8n execution IDs remain **unproven in this checkpoint**.
- Coordinator reiterated the permanent goal directly on [Agent C PR #5459 comment 7374430849](https://github.com/Frontier-Group-IT/insureit_new/pull/5459#issuecomment-7374430849). Four candidates must advance toward end-to-end nonproduction automatic booking; Marine manual only. No production release, migration, merge, flag, active n8n change or booking authorized.


### Agent E Phase 2 actual-Motor verification & UIIC finance blocker — 3 December 2026

- Draft Agent E [#5473](https://github.com/Frontier-Group-IT/insureit_new/pull/5473), exact head **\`4ce739d7f210e67795aff2bb0ca7bf3286e775a4\`**, introduced a real PostgreSQL16 Motor SQL test matrix referring to Agent A's newer draft actual-finalizer PRs [#5470](https://github.com/Frontier-Group-IT/insureit_new/pull/5470) (IFFCO, last checked head \`b9d05f942f3334e2e8f3676c86fe94d71b1fd3a9\`) and [#5471](https://github.com/Frontier-Group-IT/insureit_new/pull/5471) (Tata, last checked head \`25ad06eab88e18beced480b3338db847fa4ca4fc\`). Both remain draft/unmerged; verify exact new heads and CI before use.
- **CRITICAL: latest Agent E actual-Motor run [47080387998](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080387998) concluded FAILURE**, despite some successful jobs. Job \`route-preflight\`: SUCCESS. IFFCO actual Motor SQL job: **SUCCESS**, log explicitly \`PASS: EXACT production Motor commercial/payout/customer/vehicle functions + real finalizer; synthetic auth and source\`; persisted isolated IFFCO canonical fixture with adversarial identity/role/duplicate/rollback tests. This is substantive **isolated real-engine proof**, NOT full authenticated original-PDF→policy production-parity onboarding. Tata actual-Motor job **FAILED**: \`agent-a-tata-real-motor-engine-regression.sql:88\` references \`policy_intake_ai_tata_8d0360_bh_recovery.finished_at\` but fixture schema lacks that column. Resolve fixture/migration parity; do not skip failure or claim Tata passed.
- Agent E original PG recovery-only workflow \`47080387939\` SUCCESS at same head. Full Web run \`47080387992\` was IN PROGRESS at prior check, while previous run \`47079703111\` was CANCELLED, not SUCCESS. Verify latest conclusion.
- **New concrete source-financial mismatch:** In the IFFCO successful job, actual commercial SQL diagnostic reports for United India TP-only intakes **EF9191, 0801B5, BC71C0**: original PDF net **₹714.00**, printed GST **₹128.00**, printed gross **₹842.00**, but generic non-GCV \`net × 18%\` Motor SQL yields GST **₹128.52**, gross **₹842.52**. The difference is **₹0.52** and prevents exact source-faithful canonical booking. This is a **real canonical money-path blocker**; do not round/alter source values, assume GST heads or loosen blanket financial guards. D must implement a tightly insurer/product-scoped and server-original-PDF-certified financial rule, B must provide printed-source reconciliation, E must independently test real SQL persistence/negatives, and A must protect recovery/booking finalizers.
- **Permanent goal reminder**: successfully automatically onboard every eligible assigned intake via actual authenticated canonical pipeline, not merely pass CI. Preserve genuine manual/duplicate/amendment outcomes. Commented on E [#5473 comment 7374473415](https://github.com/Frontier-Group-IT/insureit_new/pull/5473#issuecomment-7374473415), D [#5472 comment 7374474770](https://github.com/Frontier-Group-IT/insureit_new/pull/5472#issuecomment-7374474770), B [#5461 comment 7374475854](https://github.com/Frontier-Group-IT/insureit_new/pull/5461#issuecomment-7374475854). No releases, merges, production changes or paid infra approved.


### Agent E live parallel-work status — 3 December 2026 (coordinator read-only check)

Agent E continues working concurrently; **do not overwrite Agent E branch**. At first check, draft PR [#5473](https://github.com/Frontier-Group-IT/insureit_new/pull/5473) advanced to \`d42226dcc65ff86fe4b2676a0740f71730bb3430\`, triggering actual Motor PG run \`47081061359\`, recovery PG \`47081061348\`, full Web \`47081061389\`. During review the head advanced again to **\`00803783b71351eaf619a91b6d2f1216d4208d34\`**, with **new independent atomic Non-Motor verification** run \`47081154866\`, actual Motor \`47081154707\`, recovery PG \`47081154751\`, Web \`47081154681\` all **in progress/queued at time checked**. Do not claim these latest jobs succeeded without rechecking exact SHA and conclusions.

Earlier Motor IFFCO independent SQL passed with **synthetic auth/source fixtures**, while Tata previous failure was missing fixture \`finished_at\` field. The \`₹0.52\` source GST versus generic SQL mismatch for three UIIC TP intakes remains open pending an independently verified fix. The user's latest instruction to Agent E was to repair Tata fixture parity, rerun real canonical tests, test D's UIIC correction and future Non-Motor atomic adapter, and track every one of the 23; **permanent objective is complete safe auto-onboarding, not isolated CI**. No production mutation/merge/deploy/booking authorized.


### Agent D atomic Non-Motor implementation — 3 December 2026 coordinator verification

- Independently verified new draft [#5474](https://github.com/Frontier-Group-IT/insureit_new/pull/5474) at head \`32308c6bc1a49ce9cc8ceec7729026b51678f322\`, **unmerged**, with dedicated PG16 CI [47080347888](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080347888) **SUCCESS** and full web CI [47080347895](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080347895) **SUCCESS**.
- Substantive new candidate \`infra/policy-learning/agent-d/atomic-nonmotor-candidate.sql\`, deliberately outside auto-migrations: inserts a Non-Motor policy, risk details, premium, pay-in/bills, intermediary payout, original document lineage, immutable attempt and intake completion within one PostgreSQL function transaction. Existing manual writer untouched. Synthetic PG16 fixtures assert two products, unauthorized service access, wrong source/customer, late document insertion failure rollback and concurrent/repeated claim safeguards.
- **CRITICAL actual Flexi finance mismatch:** Original \`PIR-261202-9A7F7D\` has **net ₹816.49, IGST ₹146.97, rounding −₹0.46, payable gross ₹963.00**. Candidate evidence table currently CHECKs \`gross_paise = net_paise + igst_paise\` and lacks \`rounding_paise\`; its **zero-rounding synthetic success cannot book the actual Flexi amount**. D instructed to implement explicitly sourced bounded signed rounding and exact paise equation/persistence, with real-source positive and adversarial tests. Never falsify premium.
- **Unbuilt external source attestation:** \`agent_d_nonmotor_certified_source\` only has synthetic fixture insertions; no production-compatible trusted server producer from current private PDF bytes, signature/fingerprint, verified actor/customer/master has been implemented. Book function does **not** take arbitrary client fields (good), but this is still a major prerequisite. D must implement/coordinate narrowly scoped privileged producer, preserve source and exact-once boundaries, and have E independently test against faithful PG schema. Conservative current-month/no-onboarding-draft checks must be evaluated against both actual cases rather than assumed always satisfied.
- D also owns six candidate Motor canonical dispatch improvements, and source-backed 3×UIIC TP-only **₹0.52 GST** mismatch flagged by E. C/B own original-PDF extraction/inactive n8n, E independently validates **actual end-to-end** nonproduction transactions. Marine manual-only. Coordinator recorded goal/directive on [#5474 comment 7374554545](https://github.com/Frontier-Group-IT/insureit_new/pull/5474#issuecomment-7374554545).
- **Standing goal:** safe, complete auto-onboarding of every eligible assigned intake; PR/SQL/green CI alone is not completion. No merge, production migrations, writes, live booking or workflow activation authorized.


### Agent A latest actual Motor SQL integration review — 3 December 2026

- Independently verified two open, draft, unmerged Agent A integration PRs: [#5470 IFFCO](https://github.com/Frontier-Group-IT/insureit_new/pull/5470) head \`b9d05f942f3334e2e8f3676c86fe94d71b1fd3a9\`, and [#5471 Tata](https://github.com/Frontier-Group-IT/insureit_new/pull/5471) head \`25ad06eab88e18beced480b3338db847fa4ca4fc\`. Each contains server scheduler/current-PDF attestation and SQL finalizer integration, separate synthetic finalizer fixtures and deeper real production **Motor SQL** PG16 regression tests.
- **IFFCO 797E39** actual Motor commercial rehearsal dedicated workflow passed, including [#5470 run 47080367056](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080367056). Full web [47080367123](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080367123) **SUCCESS**. Source/auth fixtures still synthetic; authentic current PDF→n8n→authenticated web→finalizer unverified.
- **Tata BH 8D0360** actual Motor commercial rehearsal dedicated workflow [47080760954](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080760954) **SUCCESS**; full Web [47080761079](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47080761079) remained **IN PROGRESS** at coordinator recheck. Signed issuance, BH CAS and two prior immutable terminal ledgers are preserved in candidate tests, but source/auth staging remains unproven.
- **CRITICAL RELEASE-BLOCKING INTEGRATION COLLISION:** Both PRs separately define complete \`CREATE OR REPLACE FUNCTION public.finalize_policy_intake_motor_v1(uuid,jsonb,integer)\`. Applying them sequentially could lose the other's new exact-intake branch. **A must consolidate into ONE finalizer** starting from current production function definition, retain both IFFCO/Tata paths plus all prior modes, drift-check exact definition, and run both case flows and negative regressions **against the same combined function in one disposable real PG16 schema**. Ask Agent E to verify. Neither separate SQL is ready for production migration.
- A 8-intake snapshot: \`797E39\`, \`8D0360\` deeper real-Motor synthetic-fixture database rehearsal PASS; \`083DC5\` authentic same-proxy HTTP response canary pending, retry disabled; \`8E1C54\`, \`863F68\`, \`7222F7\` genuine vehicle-owner conflicts held for audited human resolution; \`90C2DE\` and \`C4AE25\` matching active policies require evidence-backed reconciliation, **not fresh policies**. No original live intake actually booked by these candidate PRs.
- Permanent goal and exact same-finalizer integration requirement posted to [Agent A PR #5464 coordinator comment 7374600717](https://github.com/Frontier-Group-IT/insureit_new/pull/5464#issuecomment-7374600717). All production merges, migrations, flags, retries, booking and active workflow actions require **separate user authorization**.


### Agent E Phase 2 corrected actual SQL verification — 3 December 2026

- Independently verified Agent E open draft [#5473](https://github.com/Frontier-Group-IT/insureit_new/pull/5473), latest head \`9aee935c152d0859220cecf940155e3714a4235f\`. Latest-head dedicated checks are **SUCCESS**: [actual Motor SQL 47081478641](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47081478641), [atomic Non-Motor PG16 47081478761](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47081478761), [recovery PG16 47081478602](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47081478602). Full web [47081478585](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47081478585) **IN PROGRESS** at verification; do not claim full green before exact conclusion.
- Corrected prior Tata CI failure by loading \`agent-a-tata-8d0360-terminal-finish.sql\` before finalizer integration, adding \`finished_at\` and \`failure_code\` in the synthetic disposable schema; previous corrected Motor matrix [47081061359](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47081061359) verified **IFFCO + Tata PASS**, and independent Non-Motor [47081154866](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47081154866) PASS.
- **Four successful synthetic-source/actor disposable database fixture policy transactions** reported and supported by CI jobs: IFFCO Motor \`797E39\`, Tata BH Motor \`8D0360\`, IFFCO CPM Non-Motor \`41FF80\`, IFFCO Flexi Non-Motor \`9A7F7D\`. Real production Motor SQL finalizer/commercial chain used for A's two fixtures; D's **candidate** atomic Non-Motor SQL used for C's two fixtures. These are **NOT** full original-PDF-to-authenticated-website-to-canonical booking proofs, count remains **0/23** full integrated demonstrations, and 0 new production bookings authorized/performed.
- **Crucial financial caveat**: D's Non-Motor certified source table currently enforces \`gross = net + IGST\` with no signed rounding, while real Flexi \`9A7F7D\` is ₹816.49 + ₹146.97 − ₹0.46 = **₹963.00**; E's successful Non-Motor case uses **synthetic zero rounding** and does NOT prove real amount acceptance. Three B UIIC TP cases \`EF9191/0801B5/BC71C0\` still differ ₹0.52 (printed GST ₹128/gross ₹842 vs commercial SQL ₹128.52/₹842.52). D owns actual source-evidenced fixes, E owns independent full-schema real-money positive/negative tests, B/C own authentic PDF evidence and inactive n8n source verification.
- **Another release-blocker:** A's separate #5470 and #5471 both \`CREATE OR REPLACE\` the same full \`finalize_policy_intake_motor_v1\` function; cannot independently apply in production. A must consolidate and E test combined IFFCO and Tata in one SQL definition with both execution orders, original-path regressions, and immutable legacy attempt ledgers.
- Source/actor parity still synthetic; no final original-binary PDF identity, signed timestamp, partner/customer ownership, authorization, realistic production database schema constraints or end-to-end live-equivalent n8n→app transaction proof. Preserve manual ownership conflicts, two existing-policy reconciliations, two endorsements as amendments, missing source evidence holds and Marine voyage-expiry manual-only.
- Coordinator reiterated permanent objective and specific evidence gaps in [Agent E PR #5473 comment 7374650261](https://github.com/Frontier-Group-IT/insureit_new/pull/5473#issuecomment-7374650261). All production changes, merges, migrations, deployment, flags, retries and booking remain separately gated.
