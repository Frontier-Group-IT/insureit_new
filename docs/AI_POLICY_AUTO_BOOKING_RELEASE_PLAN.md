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
