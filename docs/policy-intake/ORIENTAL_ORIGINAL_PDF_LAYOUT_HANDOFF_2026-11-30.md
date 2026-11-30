# INSUREIT Oriental original-PDF parser handoff — 2026-11-30

## Source evidence (private PDFs, NOT committed)

Two user-provided original Oriental Insurance PDF samples were inspected offline:
- Motorised Two-Wheelers Package Policy — Zone B (seven PDF pages).
- Oriental Bharat Sookshma Udyam Suraksha — non-motor property insurance (four PDF pages, three schedule pages).

Both contain actual embedded PDF `/Sig`, `/ByteRange`, and detached CMS signatures. The complete byte ranges cover the PDFs, and offline `openssl cms -verify -binary -noverify` succeeded for both. This establishes content/signature integrity but **not** independent certificate trust/revocation.

Two-wheeler printed financial reconciliation:
- Motor OD 224 + Roadside Assistance 50 = OD 274.
- TP 1,866 (including printed PA for owner driver and unnamed passenger).
- Net 2,140, CGST 193, SGST 193, total payable 2,526.
- The printed stamp duty is 0.50 and must not be silently added again to the rounded total.

Property/non-motor printed financial reconciliation:
- Sum insured 7,500,000; two source schedule amounts sum to that value.
- Net premium 9,184, CGST 827, SGST 827, total payable 10,838.
- Printed stamp duty 0.50 is separate from reconciled rounded total.

## Implemented in PR #5381

The product classifier now identifies this exact Oriental property schedule from insurer, product title, risk-details heading and location-of-risk evidence and returns `n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha`. The commercial motor gate raises this diagnostic and does not substitute GCCV/2W details. Positive and negative synthetic classifier fixtures have been added.

## Offline parser candidate (not yet installed in n8n)

A separate source-specific **review-only** parser candidate was written and tested against both original PDFs, using text extracted independently with PyMuPDF and pypdf. All source-evidence checks were satisfied (two-wheeler 14/14, property 12/12) in both extraction formats. Thirteen additional local positive/negative assertions passed, including tampered premiums, wrong issuer, missing risk evidence, and non-motor rejection.

The candidate is deliberately not integrated/published yet. It returns `ok:false`, `validation_passed:false`, `auto_finalize_allowed:false`, so extraction evidence alone cannot authorize saving a policy. No customer PDF/text/PII, exact policy identifiers, or raw signature bytes are committed to this repository.

## Remaining release requirements

1. Bring candidate code into version-controlled n8n parser fixture with synthetic non-PII tests; review differing extraction orders and unsupported future variants.
2. Integrate explicit 2W and non-motor routing (never classify property documents as motor).
3. Introduce the correct website contract for non-motor policies, separate from motor IDV and vehicle identity.
4. Carry verified issuance date from a separate PDF CMS verification step, not visible signature text or `/M` alone.
5. Run full signed-PDF-to-n8n-to-website handoff in read-only/shadow mode, with actual original files through authorized private channels; compare all fields and financial amounts.
6. Preserve duplicate protections, existing successful insurers, draft ownership, and review/booking permissions. Do not auto-retry booked/duplicate/uncertain intakes.
7. GitHub CI green and explicit review before publishing or merging.
