# INSUREIT GCV GVW source guard — safe rollout (12 Dec 2026)

**Status: candidate only.** No existing insurer parser, n8n workflow node, OCR contract, live booking, policy, vehicle or database record is changed by this PR.

## Existing GCV problem
The United India Signa GCV example contains a raw generic OCR `vehicle_capacity=6702` (engine CC), while the corresponding vehicle master was later corrected to `gvw_kg=35000`. The generic OCR draft uses the first numeric token; the canonical payload previously copied that same number into both `vehicle.capacity` and `vehicle.grossWeight`, potentially writing CC into `vehicles.gvw_kg` and `policy_party_snapshots.capacity_value`.

## Narrow implementation
- New **pure, read-only** `policy-gcv-gvw-source-evidence.mjs` source evaluator, using the *existing* allowed `vehicle_capacity` field and its **actual PDF-source evidence text**. Only exact labeled GVW in kg can certify weight.
- **One exact original-PDF adapter added:** `policy-gcv-gvw-original-pdf-server.ts` reads ONLY the same current private PDF already verified by n8n, for parser `united_india_gcv_native_pdf`, and ONLY when the GCV flag is enabled. It binds original policy number, chassis, engine CC, the printed HP/Cubic Capacity and GVW column headings, and one `Fully Built / Diesel [CC] [GVW] [seats] Public` row. The second value becomes source-certified GVW; the first stays engine CC. This code **does not modify n8n, persist PDF bytes or issue bookings**. Unsupported layouts/blank native text are review-only.
- Evidence supports exact `GVW: 35000`, `Engine Capacity (CC): 6702; GVW (KG): 35000`, or explicitly labeled `CC/GVW: 6702/50000`. It does NOT infer GVW from `6702`, vehicle model, make, master data, or an unlabeled `6702/50000`. Ambiguous, contradictory and invalid values require review.
- Integrated only within the existing n8n **automatic conversion** action immediately before canonical booking; non-GCV classes never enter this special branch. No changes to n8n parser code, insurer classification, premium/CPA math, issuance date, duplicate, ownership, financial, RLS or policy finalizer logic.
- On an **explicitly enforced, verified GCV source**, copy the certified weight into **both** booking `capacity` and `grossWeight` in kilograms; separately fill `engineCapacity` only if the original evidence explicitly certifies CC.
- Keep the original current-PDF extraction and draft unchanged for audit; do not rewrite as-issued snapshots or any existing vehicle master. The historic separate data repair must use an approved evidence manifest and last-update compare-and-swap.

## Safety switches (ALL default disabled)
| Configuration | Effect |
|---|---|
| Unset `INSUREIT_GCV_GVW_MODE` | **OFF** (no behavior change). |
| `INSUREIT_GCV_GVW_MODE=shadow` | For GCV only, logs parser ID plus reason/status; no blocking, no payload changes. Never logs policy number, chassis, customer or raw PDF text. |
| `INSUREIT_GCV_GVW_MODE=enforce` | Still **OFF** unless an authorized canary intake UUID is in `INSUREIT_GCV_GVW_CANARY_INTAKE_IDS` or `INSUREIT_GCV_GVW_ENFORCE_ALL=true`. |
| `...MODE=enforce` + exact canary UUID | Only that GCV intake is held if source lacks labeled GVW. Source-certified weight overrides that specific GCV booking payload. |
| `...MODE=enforce` + `...ENFORCE_ALL=true` | **Not approved for initial release.** All GCV automatic bookings without certified GVW would be sent to review. Other classes remain unchanged. |

**Important:** Existing current n8n outputs may say only generic `Native PDF policy schedule` with `6702`. This PR **does not manufacture GVW**; in shadow that case is reported as uncertified, and it cannot be automatically corrected in enforce mode. A *separate, insurer-layout-scoped extraction evidence enhancement* or certified VAHAN/RC input is needed before global enforcement. Do not enable `ENFORCE_ALL` based on this PR alone.

## Real, read-only United India GCV parser replay (12 Dec 2026)
- Retrieved the **already completed** local n8n original-PDF text extraction and 18/18 United India parser output, with **no retry, PDF mutation, database writes or new n8n execution**.
- Verified multiline Signa table: `OPEN BODY / Diesel 2026 6702 35000`, physically labeled `HP/Cubic Capacity` and `GVW`. The new pure verifier returned **engine CC = 6702** and **GVW kg = 35000** after matching exact source policy number, chassis, vehicle class, insured schedule and manufacturing year.
- Replayed a different successful 18/18 United India **ACE GOLD petrol** layout; the current Diesel-only verifier correctly returned **review** instead of guessing its GVW.
- Regression fixtures use **synthetic policy, chassis and engine identifiers only**; no original PDF bytes, personal data or source identifiers were committed to GitHub.
- Inspected the live canonical SQL booking function read-only. Its `{vehicle,grossWeight}` field maps into `vehicles.gvw_kg`, and `{vehicle,capacity}` maps into `policy_party_snapshots.capacity_value`. The new guard sets both to independently certified GVW only for enforced GCV intakes. No canonical SQL mutation is required.

**Limitations:** This validates the extracted native text and existing n8n checks, not a successful end-to-end Next.js signed-URL download on a currently open intake. That authenticated original-PDF path remains a pre-release canary requirement. The new source verifier does not support United India ACE GOLD petrol or all other GCV insurer layouts. Unsupported layouts are held only when GCV enforcement is *explicitly enabled*, and default behavior is unchanged.

## Required QA before production
1. Dedicated `policy-gcv-gvw-source-regression.mjs`: exact CC/GVW/GVW cases; wrong/inverted/contradictory/ambiguous values rejected; PCP/TWP/PCV/MISD/CPM unchanged; flags OFF and allowlist semantics.
2. Existing portal parser, insurer, premium, original Policy Register and booking worker regression workflows must pass.
3. One canary original PDF replay, source identity and fingerprint. Compare shadow outputs with source PDF; no retrospective data writes.
4. Review exact code diff and hold/bypass semantics. **Do not merge/deploy** until CI green and separate release signoff.

## Historical 60-policy review set
Previously detected **60 GCV policies** requiring source review (48 snapshot/master flags plus 12 silent CC-like master values), 19 vehicle-master candidates and 10 pending drafts. These counts are time-sensitive; use `INSUREIT_GCV_Reference_Readonly_Audit.sql` from the existing audit as your current snapshot. **None are automatically overwritten by this change.** Repair policy snapshots and vehicle masters only from original PDF/RC/VAHAN/manufacturer-variant evidence with a recorded before/after, approved operator, and compare-and-swap on current values. Special care: some users are concurrently correcting GVW.
