# Agent B — Original PDF binary replay & coordinator integration handoff

**Date:** 3 December 2026 (Asia/Kolkata)
**Owner:** Agent B only, scope exact 10 assigned existing-insurer exceptions
**Branch:** `fix/ai-intake-exceptions-agent-b-20261203`
**Draft PR:** https://github.com/Frontier-Group-IT/insureit_new/pull/5461
**Isolated local n8n:** `Oum88IdV3q25yJwW` — https://mcp.nishant.uk/workflow/Oum88IdV3q25yJwW
**Active shared production n8n (NOT changed):** `0uGscm0WUegvxa6V`, published version `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`

## What was tested — genuine original PDF binaries

The original PDFs were taken as filesystem-backed `application/pdf` binary references from saved successful executions of the active n8n workflow (original `Download Current Private PDF` or `Validate Policy Intake Request` node). A manual test pin was passed into the **separate inactive** workflow's `Manual Only - No Production` trigger; an actual `Extract From File` PDF node re-extracted the original binary. Neither the raw PDFs nor the extracted customer text was copied to GitHub, displayed in these reports or sent through a production intake/booking path.

The candidate has a six-node graph: manual test trigger; original synthetic regression Code; native PDF extraction; UIIC full-source validator plus held review-only adapter; unchanged **reference copy** of the live IFFCO Tokio parser; sanitized IFFCO summary. No HTTP, webhook, credentials, database writes, production policy creation or workflow publication.

**Text parity:** For each original execution in this table, new native PDF extraction was compared in memory against its original saved `Read Policy PDF Text` output. All **10/10** replay cases matched **exactly**, including page count; no PII, PDF blobs, or signed URLs are committed here.

| Source original execution | Isolated PDF replay | PDF pages | Source identity / route | Result |
|---|---:|---:|---|---|
| 4047 | 4067 | 3 | United India 1-year OD + 3-year TP bundled | **23/23** full source checks, review-only adapter pass, no auto-book |
| 4048 | 4068 | 4 | United India two-wheeler TP-only | **23/23**, review-only adapter pass, IDV 0, OD 0 |
| 4051 | 4069 | 4 | United India two-wheeler TP-only | **23/23**, review-only adapter pass, IDV 0, OD 0 |
| 4052 | 4070 | 4 | United India two-wheeler TP-only | **23/23**, review-only adapter pass, IDV 0, OD 0 |
| 4037 | 4078 | 4 | Previously working IFFCO commercial certificate | Copied unmodified IFFCO parser **18/18**, 0 warnings, 24 fields, review-only; UIIC adapter rejected |
| 4053 | 4079 | 4 | Previously working IFFCO commercial certificate | Copied unmodified IFFCO parser **18/18**, 0 warnings, 24 fields, review-only; UIIC adapter rejected |
| 4050 | 4080 | 2 | IFFCO commercial endorsement (Agent B exception) | IFFCO generic CV reference parser **3/18**, review held; UIIC adapter rejected |
| 4049 | 4081 | 7 | United India commercial endorsement (Agent B exception) | UIIC TP/bundled adapter correctly rejected; IFFCO reference rejected |
| 4055 | 4082 | 12 | Magma private-car package (Agent B exception) | UIIC TP/bundled adapter correctly rejected; IFFCO reference rejected |
| 4056 | 4083 | 13 | Tata AIG BH-series SAOD (Agent B exception) | UIIC TP/bundled adapter correctly rejected; IFFCO reference rejected |

**Important:** The exact-text parity checks do **not** prove document digital-signature validity, source authenticity beyond the stored original intake PDF, web-to-n8n HTTP reliability, or canonical booking compatibility. Do not represent them as production booking tests.

## Code and regression evidence

Seven isolated, branch-only test suites passed **130/130** deterministic JavaScript assertions. n8n synthetic regression run **4066** passed **38/38** after source and adapter premium reconciliation. Files:

- `scripts/ai-intake-agent-b/uiic-layout-guard.cjs`
- `scripts/ai-intake-agent-b/uiic-product-premium-guards.cjs`
- `scripts/ai-intake-agent-b/uiic-product-full-source-validator.cjs`
- `scripts/ai-intake-agent-b/uiic-review-only-integration-contract.cjs`
- `scripts/ai-intake-agent-b/endorsement-source-guards.cjs`
- `scripts/ai-intake-agent-b/magma-registration-evidence.cjs`
- `scripts/ai-intake-agent-b/tata-bh-registration-guard.cjs`

Each candidate module has matching `.test.cjs` fixtures. The original 4 source cases also passed strict review-only adapter output with 22 source-supported field entries each. For three TP-only samples: OD 0, TP 714, net 714, CGST+SGST 128, gross 842, separate stamp 1; **no CPA is invented**. Bundled sample: OD 26701, TP 11115, net 37816, IGST 6807, gross 44623, source CPA 325, separate stamp 1.

## Actual web-side compatibility: NOT YET APPROVED

Inspected **current** repository `apps/web-portal/lib/policy-nontata-commercial-n8n.ts`, `apps/web-portal/lib/policy-intake-n8n-validation.ts` and n8n `Return Commercial Review-Only JSON`. Neither `united_india_two_wheeler_tp_native_pdf` nor `united_india_private_car_bundled_native_pdf` is in the existing permitted parser-ID check/field-evidence contract. Current UIIC GCV check schema requires positive vehicle IDV; TP-only product has **printed IDV 0**. These are distinct products, not an exception to relax existing GCV verification.

The candidate response adapter therefore deliberately emits:
`ok:false`, `validation_passed:false`, `review_required:true`,
`auto_finalize_allowed:false`, `error_code:agent_b_parser_admission_pending`.
Even source-complete PDFs **cannot** auto-onboard via this candidate.

### Coordinator-only integration order (requires explicit authorization)

1. **Review branch safety and all fixture results**; rerun baseline tests/CI in a safe integration branch. Preserve the established insurer parser routes, response contracts and current 53-node active production workflow.
2. Add exact, dedicated variant handling to a **separate inactive candidate n8n workflow** (or approved serialized integration branch), only after comparing existing UIIC GCV, IFFCO and Tata routes. Do not mutate shared active workflow in parallel with another agent's work.
3. Add the two **explicit exact parser IDs**, strict 23-check schemas, expected field evidence, proper identities and premium treatment on the web side. Keep TP-only `idv='0'` and `od_premium='0'` as source-verified *for this TP-only variant only*; positive IDV is still mandatory for bundled package/GCV; require independent CPA evidence for bundled.
4. Define canonical product mapping, third-party-period semantics (bundled TP expiry is 3 years), insured/RM/duplicate/registration rules and mandatory-field treatment **together with Agent A coordinator**, never bypassing source conflicts, duplicates, assignment restrictions or required permissions.
5. Execute another **full website → n8n bridge → response validator → review queue** non-booking E2E test using approved isolated sources. Prove existing insurer regressions and healthy HTTP response path. Only coordinator may approve production merge, deploy, shared workflow publication and any safe per-intake re-evaluation/retry.

### Remaining Agent B exact-intake blockers

- `PIR-261202-265C52`: United India commercial endorsement — separated zero-premium endorsement from underlying original policy amounts; base schedule and vehicle make/model still need independent source verification.
- `PIR-261202-A76C08`, `PIR-261202-EF9191`, `PIR-261202-0801B5`, `PIR-261202-BC71C0`: original PDF binary extraction and 23/23 independent checks now verified in inactive candidate; not admitted to shared n8n/web contract, **still unbooked**.
- `PIR-261201-4A0A08`: Tata BH plate series year 2026 versus printed registration date year 2025 contradiction; holds, no guessing.
- `PIR-261202-148AAF`: IFFCO commercial endorsement requires separate underlying-endorsement accounting and explicit review.
- `PIR-261202-90CD57`: IFFCO normal commercial policy — missing source-certified vehicle fuel; do not infer fuel from model.
- `PIR-261202-075015`: Magma registration independently matches across source, fuel remains unselected/unknown; hold.
- `PIR-261027-81042D`: NIA historical CPA/manufacturer/date/draft conflict; manually assigned. No automated claim, replay or override. Original binary for this case was not retrieved in this stage.

## Final safety read (3 December 2026)

Read-only Supabase count of the exact Agent B scope: **10 intakes, all 10 without `final_policy_id`, one manually assigned**. Shared active workflow version remains **`a5c25ba9-4634-46a2-bf1a-1d0187df62b4`**; inactive candidate `Oum88IdV3q25yJwW` remains **unpublished/active=false**. PR #5461 remains **draft**. No production booking, intake replay or release was performed.

**Coordinator gate:** Original PDF binary regression is complete for these 10 execution fixtures, but **production admission and booking is not approved or implemented**. Next technical action belongs to Agent B/coordinator integration preparation; next approval belongs to the coordinator/user before production changes.
