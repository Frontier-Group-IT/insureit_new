# INSUREIT Production Intake Auto-Onboarding — Live 2 Dec 2026 Triage

**Status:** Read-only production Supabase and n8n execution evidence plus **saved, unpublished n8n draft routing/model changes**. No canonical policy booking, production database mutation, workflow publication or Vercel deployment was performed by this investigation.

**Goal:** Make every genuinely valid, non-duplicate pending intake automatically onboardable without bypassing source PDF validation, existing insurer-specific premium/date checks, customer identity, registration, KYC, ownership, duplicate and transaction safeguards.

**Production Supabase:** project `ilzhsfqqjyppzzvfscmh`, tables `policy_intake_requests`, `policy_intake_ai_processing_queue`, `policy_intake_ai_auto_booking_attempts`, `policy_intake_onboarding_drafts`; **do not copy insured names, phone numbers, VINs, policy numbers or raw PDF text into Git**.

**Production n8n:** workflow `0uGscm0WUegvxa6V`, source read-only. Published and saved draft versions are **not identical**. All n8n output routes set `review_required:true` and `auto_finalize_allowed:false`. Extraction success is not canonical booking success.

## Live queue inventory — 13 non-duplicate, unbooked intakes dated 1–2 Dec

At query time there were **3 verified**, **7 exceptions**, **3 unsupported**, plus **2 separately marked duplicates** (not in 13), excluding rejected rows.

| Intake suffix | Queue state | Evidence-backed current blocker | Next stage |
|---|---|---|---|
| `62A411` | verified; ICICI 13/13 | Auto booking attempt: `canonical_booking_review`; historical dealership shared-phone cohort requires exact insured identity | Current-PDF/canonical booking preflight, not parser training |
| `0FC191` | verified; ICICI 13/13 | Same booking hold; current phone matches 79 customer rows but **0 exact normalized insured-name+phone matches** | Independent customer identity + canonical preflight |
| `8D0360` | verified; Tata SAOD 18/18 | `canonical_booking_review`; OCR carries source-valid complete BH-series plate, but saved draft `registrationMode=registered` with empty registration | Reparse current source and refresh draft with existing BH normalization, then canonical preflight, no SQL manual patch |
| `797E39` | exception; IFFCO 18/18 | `booking_review_required` / `commercial_identity_review`; unregistered MISD provisional vehicle, company source & current vehicle identity need separate verification | Source-to-draft matching + identity/booking preflight |
| `90CD57` | exception; IFFCO 18/18 | `missing_field`; `vehicle_fuel_type` absent from verified fields; PDF text does not explicitly print fuel | Independent exact model/year fuel evidence; do not infer |
| `C5CCC9` | exception; ICICI OD | `vehicle_details_present` check failed only; real PDF model `Chetak Blue 2901` is missing from hardcoded known-electric-model list | Model allowlist candidate, 13-check live reparse |
| `083DC5` | exception; ICICI OD | Same `Chetak Blue 2901` source variation | Same reusable fix |
| `15C491` | exception; ICICI OD | `vehicle_details_present` check failed only; real PDF model `Chetak 2443 Urbane` missing from model list | Same reusable fix |
| `075015` | exception; Magma | `vehicle_registration_verified` (Delhi one-digit class-C) and `vehicle_fuel_source_verified` failed | Saved isolated Delhi plate candidate; certify vehicle-specific historical fuel first |
| `4A0A08` | exception; Tata AIG | `tata_aig_not_fully_verified`; BH year/registration-date chronology requires source review | Do not invent dates or plate |
| `148AAF` | unsupported | Real PDF is SBI General Private Car Package, but exact expected SBI company/title strings fail routing -> ICICI fallback | Train current SBI layout; do not broadly relax booking |
| `D95E82` | unsupported | Real PDF is IFFCO Tokio commercial package but insurer marker spacing differs from exact hyphenated gate -> ICICI fallback | Insurer router normalization, then full IFFCO parser and booking checks |
| `C18AE5` | unsupported | Oriental Miscellaneous Class D Package layout untrained | New source-certified parser/layout variant with negative fixtures |

**Duplicates:** `PIR-261202-7F266E` and `PIR-261202-7D5BF4` have the queue state `duplicate` despite ICICI 13-check extraction. Do **not** create another canonical policy; link/report existing only after verified duplicate identity check. Older duplicates from 30 Nov also exist, outside this 13-case cohort.

### Additional booking evidence

- Auto booking attempts already show `canonical_booking_review` for 62A411, 0FC191 and 8D0360 and `commercial_identity_review` for 797E39. These attempts are **irreversible/idempotent claim ledgers**, not safe unrestricted retry tickets. Do not delete or reset those ledgers.
- All four have saved onboarding drafts but `matched_customer_id` is not populated. Their `rmName` draft property is empty; whether it is a blocker has **not** been established.
- Two ICICI OD intakes share a phone with 79 distinct customer records, **none** matching the printed insured name exactly. Never select a customer by telephone alone, even if phone matches dozens. New-customer creation must pass canonical rules and avoid duplicates.
- 8D0360's printed Bharat Series registration passes the existing strict BH syntax but the saved draft plate is blank; **do not edit via direct SQL**. Reparse current document and compare its source-driven mapped draft.
- IFFCO 797E39 carries an unregistered provisional reference, not a canonical registered plate. A parser's 18/18 checks do not certify ownership or a new-vehicle identity.

## Saved n8n draft changes — NOT published

1. Updated `Is IFFCO Tokio?` from exact `IFFCO-TOKIO GENERAL INSURANCE` to normalized spacing/hyphen detection using `String($json.text || '').replace(/[\\s-]+/g, ' ').toUpperCase()` then contains `IFFCO TOKIO GENERAL INSURANCE`. **Live PDF matcher checks:** D95E82 previously failed and now matches; two already-successful IFFCO PDFs continue matching; known SBI/ICICI negatives remain non-matches.
2. Updated the **model-specific allowlist only** inside `ICICI Product 3005 Parser` with `2443\\s+URBANE` and `CHETAK\\s+BLUE\\s+2901`. Live PDF source checks: three previously failing policy models now match; previously successful Chetak Blue 2903 still matches. No premium, NCB, tax, issuance date, policy identity or other checks were weakened.
3. Historical independent model confirmation: official Bajaj press release for Chetak 2901: https://www.bajajauto.com/news-media/press-releases/electric-chetak-expands-its-portfolio-now-starting-at-inr-95-998 ; government EV list for Chetak 2443 Urbane: https://emps.heavyindustries.gov.in/model .
4. **No end-to-end rerun of all 13 parser checks for those documents has yet been completed using the edited n8n saved draft.** The matching test verifies the specific failed predicate, not a booked policy.

**Publishing safeguard:** Before publication the draft already differed from the active workflow for other, unrelated nodes (`Return Commercial Review-Only JSON`, `Oriental GCCV Parser`). Reconcile the full diff and independently test the entire published candidate; do **not** hit Publish just to deliver the two routing/model changes, or accidentally ship unrelated edits. No workflow has been published in this investigation.

## Production-data-first next actions

1. Re-run the saved n8n draft **read-only against the 13 exact original current PDFs**, with source fingerprints and full field/check/financial/date evidence. For ICICI 15C491, 083DC5 and C5CCC9, demand 13/13 and unchanged printed issue-date and premiums. For IFFCO D95E82, confirm all 18 named checks, no guesses. For SBI 148AAF, train a distinct actual layout, not a generic matching alias.
2. For all verified cases, independently run the canonical preflight and capture its classified field-level errors using privacy-safe codes, without creating a policy. Validate saved draft against the current document; reparse stale drafts only through the audited existing application logic.
3. For 8D0360 refresh the BH plate in draft through the existing reparse/overwrite path. For 62A411 and 0FC191 do *not* auto-link any of the 79 phone-sharing customer records; require exact source identity and safe creation/association.
4. For IFFCO 90CD57 and Magma 075015, certify the vehicle-specific fuel from printed PDF or independently verified manufacturer variant/year evidence; do not infer fuel merely from brand/make.
5. Resolve Oriental Misc Class D source/field/reconciliation training and Tata 4A0A08 date conflict with original evidence.
6. If and only if individual preflight, current fingerprint, duplicate/ownership and financial verification all pass, use the **existing idempotent canonical booking service** to make the record. Never directly mark queue rows `booked`, manually insert a canonical policy, override claims or re-trigger an uncertain booking ledger.
7. Confirm `final_policy_id` points to an actual canonical policy, queue becomes booked, and no duplicate created. Track exact success counts per intake. Recheck full CI and deployment before claiming an implementation is live.

**Why not mark all 13 booked now?** Several are genuinely unsupported or lack independently verified source facts. A review-only extraction workflow cannot authorize booking by itself, and production auto-booking ledgers already contain terminal review holds. **Zero new canonical bookings are claimed in this audit.**

**Reference:** `docs/INSUREIT_PERMANENT_PARSER_LEARNING_HANDOFF.md` and draft PR https://github.com/Frontier-Group-IT/insureit_new/pull/5430 .
