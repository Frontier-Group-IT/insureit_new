# INSUREIT Production Intake Auto-Onboarding — Live 2 Dec 2026 Triage

**Status (updated):** Read-only production Supabase evidence, real-policy historical PDF-text replay tests, and **two narrowly scoped fixes published to the active, read-only extraction n8n workflow**. No canonical policy booking, production database write or Vercel deployment was performed by this investigation. Historical signed PDF URLs expired: the successful replay uses the PDF text output from previously completed production executions, not a freshly downloaded document.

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

## Narrow, tested n8n changes — published to read-only extraction workflow

1. Updated `Is IFFCO Tokio?` from exact `IFFCO-TOKIO GENERAL INSURANCE` to normalized spacing/hyphen detection using `String($json.text || '').replace(/[\\s-]+/g, ' ').toUpperCase()` then contains `IFFCO TOKIO GENERAL INSURANCE`. **Live PDF matcher checks:** D95E82 previously failed and now matches; two already-successful IFFCO PDFs continue matching; known SBI/ICICI negatives remain non-matches.
2. Updated the **model-specific allowlist only** inside `ICICI Product 3005 Parser` with `2443\\s+URBANE` and `CHETAK\\s+BLUE\\s+2901`. Live PDF source checks: three previously failing policy models now match; previously successful Chetak Blue 2903 still matches. No premium, NCB, tax, issuance date, policy identity or other checks were weakened.
3. Historical independent model confirmation: official Bajaj press release for Chetak 2901: https://www.bajajauto.com/news-media/press-releases/electric-chetak-expands-its-portfolio-now-starting-at-inr-95-998 ; government EV list for Chetak 2443 Urbane: https://emps.heavyindustries.gov.in/model .
4. **Completed full real-policy PDF-text replay** using original `Read Policy PDF Text` results from past production n8n executions, pinned into read-only n8n tests after publication. `15C491` → test execution `3874`, `083DC5` → `3875`, `C5CCC9` → `3876`: all ICICI native OD **13/13**, 26 extracted fields, zero failed checks and `ok:true`. Existing successful ICICI Blue 2903 control → test `3878`, still 13/13. `D95E82` → test `3877`, correctly IFFCO routed but existing IFFCO parser passes only **3/18** checks on this different layout; training remains necessary. SBI `148AAF` → test `3879`, still unsupported. All test responses have `auto_finalize_allowed:false`; NO policy booked or queue manually advanced. Source PDFs were originally live policy documents; tests used prior extracted PDF text rather than freshly downloaded bytes because archived signed URL had expired.

**Publishing safeguard completed:** Before publishing, the draft differed from the active version in two unrelated nodes (`Return Commercial Review-Only JSON`, `Oriental GCCV Parser`). Those edits were temporarily reverted to original published parameters, the exact intended two-node diff was verified with unchanged connections, and only these two changes were published in active version `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`. The unrelated edits were then restored as **unpublished draft changes**. The active workflow still returns review-only responses; publication does **not** imply canonical booking.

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

## Source and release limits

The 3 ICICI source replays establish native extraction correctness for those exact archived document versions; their production queue states and saved drafts do not auto-update from a test. Reprocess each **current** document using the lease-safe existing server worker, compare current document ID and original bytes to archive fingerprint, and only then consider canonical booking. Never re-run an irreversible terminal auto-booking ledger simply because extraction now passes. Additional commercial-response and Oriental parser draft changes are still unpublished.
