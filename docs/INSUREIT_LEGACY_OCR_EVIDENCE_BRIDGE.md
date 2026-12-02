# INSUREIT Legacy OCR evidence bridge — native-PDF learning

## Verified read-only production inventory (2 Dec 2026)

Existing OCR training system is already populated with **973 training samples**, **43 feedback records**, **19 candidates** and **2 benchmark runs**. The benchmark contains **40 operator-verified items** with both reviewer and verification timestamp, divided into **20 training** and **20 blind-holdout** items.

This is **legacy OCR evidence**, not proof that the current native-PDF n8n parsers meet their insurer-specific 13/16/17/18/20-check contracts. In particular, do not treat the 20 blind holdouts as training examples, and do not copy policy values into new parser rules.

Read-only aggregate results show 20 legacy training items across five Package policy insurer families, plus 20 holdout items across several families. The Oriental legacy benchmark has one Package holdout and zero Package training items; this does not certify the new Oriental **Misc Class D Package** layout.

## Existing schemas considered

- `public.policy_ocr_training_samples` — legacy OCR sample jobs
- `public.policy_ocr_training_feedback` — operator feedback
- `public.policy_ocr_training_candidates` — legacy candidate JSON
- `public.policy_ocr_training_change_proposals` — legacy proposed patches (0 rows observed)
- `public.policy_ocr_benchmark_items` — baseline/post-training metrics and operator-verified truth, including blind holdout

Reuse their verification provenance as **reference metadata**, not as a new native PDF production parser registry. Avoid changing legacy tables and their current consumers. A future migration, if needed, must have independent RLS, audit controls and versioned approvals for native-PDF rules.

## Safe metadata-only report procedure

Use `packages/policy-learning/legacy-metadata-query.sql` as an authorized **read-only** query. Its output is a single JSON array of metadata records, with reviewer and timestamp represented as booleans. Keep output local and private.

Feed that JSON array into:

`node packages/policy-learning/policy-learning-legacy-report.mjs < private-legacy-metadata.json`

The script has no database connection and prints cohort counts plus insurer/product-family names. It excludes PDF text, insured names, policy numbers, VINs, customer identities, full truth fields, and raw baseline proposals, even if unexpectedly present in the supplied input. It enforces a 1 MB input limit and uses non-disclosing errors.

The report explicitly returns `eligible:false` for native parser promotion. New native-PDF candidate training still requires source-certified layout PDFs, full field reconciliation and negative fixtures. Independent canonical booking checks remain unchanged.

## Next implementation gates

1. Test the read-only bridge against authorized real metadata without exporting PII.
2. Establish a private evidence map: verified benchmark source -> insurer/product candidate, with separate blind holdout test rows.
3. Add current native-PDF parser metadata, source provenance and a dry-run comparison; do not reuse a legacy OCR result as proof of native validation.
4. Train a real layout from two distinct private PDF examples, demonstrate transfer to a third unseen variation, and run the holdout only after freezing the rule.
5. Only after that add persistent native rule approval storage and carefully gated runtime consumption.
