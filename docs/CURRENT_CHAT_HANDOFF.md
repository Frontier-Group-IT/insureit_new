- **2026-12-16 — Customer Fraud Protection compact banner:** IMPLEMENTED on `ui/customer-fraud-compact-hero-20261216`. Mobile Customer Fraud Protection Centre removes only the secondary hero paragraph, aligns `Stay Protected` immediately right of the shield icon, reduces hero title 18→16 px and compact hero minimum height 116→94. Existing hero artwork, five safety cards and full text, sticky/floating navigation and report/support/legal actions unchanged. Updated existing route regression to assert new heading layout; CI, visual QA, merge and deployment pending. No database, web portal or auth changes.
- **2026-12-16 — Customer Support artwork synchronization:** IMPLEMENTED on `ui/customer-support-3d-artwork-20261216` (PR #5965). Prior Mobile CI #49790735473 and Web CI #49790735476 passed. Preserve nine concurrent main commits, including profile and shared customer layout refinements; fresh CI and installed-device QA UNVERIFIED. Merge and Customer production OTA authorized; no database or native build changes.

- **2026-12-16 — Reference-matched workspace login:** IMPLEMENTED on `ui/login-reference-composition-20261216`. Full-bleed banner composition with existing exact approved artwork, original brand twice, exact reference promotional text, embedded category labels and compact real sign-in card. Reuses secure CAPTCHA/session/role handlers; Remember me opt-in stores email only, visibly labelled; no password/token or session-lifetime change. Recovery pages unchanged. Initial CI #49777121163 failed the shared AuthPortalShell layout assertion. Restored actual shared-shell use via a reference-only variant, preserved all existing auth/recovery assertions and extended layout regression. Corrected CI #49779196738 passed; synchronized with 6 additional main commits while preserving all concurrent changes. Fresh synchronized CI and real-browser visual match UNVERIFIED. No database, merge or deployment authorized.

- **2026-12-16 — Web login insurance artwork:** IMPLEMENTED on `ui/login-insurance-background-20261216`. Exact supplied 1600×900 WebP, desktop left artwork/right unchanged sign-in card, minimal headline/tagline and four category labels, muted mobile backdrop and reduced-motion-safe fade. Login-only opt-in; Forgot/Reset Password and existing CAPTCHA/session/role routing untouched. Canonical source regression added; Prior Web CI #49726180176 passed; synchronized with 24 concurrent main commits, fresh CI and browser QA UNVERIFIED. No database, merge or production deployment authorized.

- **2026-12-16 — PR #5952 synchronization:** Reconciled 24 newer main commits preserving completed Operations 1–9 layout/activity/footer, Customer completed n/9 heading, Customer policy-copy scoped link, and explicit Save/Cancel, Stage 1 correction and permission boundaries. New Web Portal and RLS CI and authenticated browser QA required. No merge/deployment/migration authorized.

- **2026-12-16 — PR #5952 synchronization:** Rebased logically onto latest main preserving external Customer Stage 1–9 and Operations dirty-gated inline Save/Cancel, corrected nine-stage motion assertion, authorized Stage 1 correction and PR #5954 completed insurer claim number. Integrated concurrent Customer completed Policy Copy field, scoped filename/open route and regression tests without modifying those new permissions; CI and authenticated Save/Cancel persistence/stage transition QA pending. No DB migration, merge or deployment authorized.

- **2026-12-15 — PR #5952 follow-up:** Completed external Customer Stage 1 inline correction already exists on the draft branch; reinforced account-scoped/self-managed save, dirty-gated Save and Cancel regression evidence. Fixed canonical nine-stage motion assertion to recognize stage key plus explicit Cancel reset version without removing entrance or reduced-motion contracts. Reconciled with current main preserving PR #5954 completed external Add Claim No. UI and regression. Fresh Web and RLS CI required; authenticated browser Save/Cancel/persistence/stage transitions pending due unavailable signed-in session. No DB, merge or deployment authorized.

- **2026-12-15 — PR #5952 external Stage 1 corrective path:** Implemented customer-scoped self-managed External Spot Intimation inline editing with dirty-gated Save/Cancel. Authorized claim field correction retains existing status/milestones and audit, validates IST dates, phone, and injury, and updates claim-owned driver/location values. Operations stage display prioritizes latest customer-owned claim details over old snapshots. Stage 2–9 and Operations explicit-save changes preserved, with stage-one security/visual-regression assertions. Reconciled against main `d93bbb01` including concurrent claim header animation. CI and authenticated browser QA pending. No schema/data migration or deployment authorized.

- **2026-12-16 — Customer completed Claim Journey inline stage count — IMPLEMENTED:** Completed internal and external customer claim stage headers show `Spot Intimation 1/9` (and n/9 for the other stages) next to the title, replacing the right-side `Stage n of 9 · Completed` badge. Preserve green check, date, optional external edit, sidebar, partial journeys and all claim evidence/actions. Regression extended; PR CI and authenticated browser QA pending. No DB, native, merge or deployment authorized.

- **2026-12-15 — Customer completed external Claim No. button:** Completed 9/9 external Customer Claim Journey passes the existing scoped insurer claim-number action into its Claim No. summary cell only for eligible self-managed claims with completed/not-applicable Claim Intimation and no saved number. Unchanged existing popup/save authorization, no overwrites, internal/Operations/Partner unaffected. Canonical customer completed-header regression extended; fresh CI and authenticated QA pending. No database, merge or deployment authorized.

- **2026-12-15 — Operations Billing document card and header refinements:** Operations-only compact Billing uses Stage 1 category visual tokens, existing bill artwork, icon upload, status-aware rows and authorized delete/replacement/re-upload actions; existing customer branch, bill date/amount and per-document verification remain unchanged. Completed financial summary displays stored policy filename with existing authorized link. Operations Add Claim No. uses blue default and bounded blue pulse; Customer styling unchanged. Regression extended; CI and authenticated visual QA pending. No database, merge or deployment authorized.

- **2026-12-15 — Customer Fraud Protection compact layout:** IMPLEMENTED on `ui/customer-fraud-protection-compact-20261215`. Route-only customer-register header spacing, 116dp minimum gradient hero, 38% artwork, 18dp heading, 76dp minimum pastel cards, 20% artwork, no divider or decorative accent; smaller gaps and action padding with full 12dp body copy, natural wrapping, five original SVG illustrations and all report/support/legal actions and disclaimer intact. Scroll and fixed navigation unchanged. Canonical mobile regression extended; Initial Mobile and Web CI passed; synchronized with latest main; fresh CI and installed-device QA UNVERIFIED. No DB/native changes, merge or OTA authorized.

- **2026-12-15 — PR #5938 vehicle heading synchronization:** Reapplied the approved 82px Make / Model heading inset on latest main `8a122027` without changing body artwork, mobile, or column widths. Prior Web CI 49504865884 failed on stale Make / Model header assertion in partner-web-core-regression; updated only that UI assertion and extended artwork regression. All security checks retained. Fresh CI required before authorized merge; live authenticated QA pending. No DB or manual deployment changes.

- **2026-12-15 — PR #5940 resynchronization:** Verify web portal run 49514890569 passed on previous head. Preserve nine concurrent main commits including Customer App Add Vehicle keyboard/preview changes and mobile handoff, together with single-page PDF layout and long-content checks. Fresh CI required before authorized merge; rendered visual QA pending. No database, native build or deployment changes.

- **2026-12-15 — PR #5940 synchronization:** Prior Verify web portal run 49513238799 passed. Preserve concurrent Customer App Spot Intimation injury visibility and regression, alongside compact single-page claim PDF and long-content continuation checks. Fresh CI required before authorized merge; rendered visual QA pending. No database, native build or deployment changes.

- **2026-12-15 — Completed claim PDF single-page layout:** Compact shared Customer/Operations A4 renderer uses 22pt margins, 38pt shield, 14pt minimum rows, 13pt bands, reduced footer and section spacing, and measured body-height with a bounded 8pt secondary density profile. Ordinary claim regression requires exactly one page; genuinely oversized content continues without clipping or the previous 1400-character cap. Existing source fields, logo, navy styling, authorized routes and formatting retained. CI and rendered visual QA pending. No database or native changes; merge authorized, deployment not authorized.

- **2026-12-15 — PR #5943 synchronization:** Preserve concurrent Operations summary and completed external claim layout changes; Customer App Spot Intimation injury display unchanged. Prior Web/Mobile CI passed; fresh CI pending, merge authorized. No DB, native build, OTA or production deployment.

- **2026-12-15 — Customer App Spot Intimation driver injury visibility:** Active tracker previously omitted Driver Injured/Death although start-claim and legacy screens support it. Restore shared read-only DriverInjuryFields after Location, prioritize newest saved spot-intimation injury detail then claim.customer_driver_injury fallback. Preserve document controls and claim data. Mobile CI and installed Android visual verification pending; no DB, merge, APK or OTA requested.

- **2026-12-15 — Completed external Operations claim layout parity — IMPLEMENTED:** Both internal and external claims with all nine persisted completed stages now share the existing compact completed header, blue seven-field financial summary, nine-stage left sidebar and stage content layout. External policy badge, saved details, scoped PDF and unrestricted external stage editing remain intact; incomplete journeys unchanged. Regression extended; fresh Web Portal CI and authenticated visual QA pending. No database changes, merge or deployment authorized.

- **2026-12-15 — Operations Claim Journey summary and activity refinement:** IMPLEMENTED on `ui/claim-summary-hover-activity-20261215`. Restore original blue claim-number hover without gold glow; retain normal pulse. Remove duplicate View history trigger, keep Activity Status popup and Remarks. Move completed-layout 100% ring to leading independent track, use existing renewal, policy-booked and claim-assessment artwork on first three metrics, preserve values and other icons. Regression coverage extended; fresh CI and authenticated visual QA pending. No database, merge or deployment authorized.

- **2026-12-15 — PR #5930 reconciliation with exact-document supersession:** Prior head `3f493a48` passed Web CI (49498756842). Preserve main's active-document filtering and supersession workflow while retaining approved Stage 3 activity slot, all other activity changes, claim-number highlight and category headings. Fresh CI required before authorized merge; no migration or deployment performed by this PR. Authenticated visual QA pending.

- **2026-12-15 — PR #5930 resynchronization:** Prior Verify web portal run 49495195442 passed. Preserve concurrent Customer App tractor/missing-model artwork and regression changes from main, alongside Operations activity placement/popup, claim-number pulse and category headings. Fresh CI required before authorized merge; authenticated browser QA pending. No database, native build or deployment changes.

- **2026-12-15 — PR #5930 synchronization for authorized merge:** previous combined head `0ec080f8` passed Verify web portal (49491057056). Reconciled with main `f9ab59af`, preserving newer completed-claim PDF code and CI additions; all approved activity placement/popup, claim-number pulse and document heading changes retained. Fresh CI on synchronized head required. Merge approved; no separate deployment authorized. Authenticated visual QA pending.

- **2026-12-15 — PR #5930 document category heading:** Operations Stage 1 and Stage 3 multi-file cards display category name before count, no title +/− glyph, preserving native expansion controls and upload/status actions. Stage 1 non-Operations appearance retained. Extended existing regression; latest CI and authenticated QA pending. No deployment authorized.

- **2026-12-15 — Customer Web claim document full-card click:** IMPLEMENTED on `fix/customer-claim-document-full-card-click-20261215`. Shared Stage 1/3 document category card background, icon and title activate single-file authorized preview or multiple-file expand/collapse. Native Uploaded button supports keyboard activation and expansion state; individual links, upload, delete, reuse, re-upload, empty cards and portaled dialogs remain independent. Existing layout and access scope retained; canonical regression extended. CI and authenticated browser interaction QA pending. No database or native changes; merge authorized, deployment not authorized.

- **2026-12-15 — PR #5937 synchronization after concurrent mobile changes:** Exact document supersession migration is applied. Keep updated RLS and UI tests, preserve mobile vehicle updates and full latest main docs. Fresh CI required before merge; no deployment.

- **2026-12-15 — Customer App tractor and missing-model artwork:** IMPLEMENTED on `fix/customer-tractor-and-preview-fallback-20261215`. Shared artwork classifier distinguishes agricultural tractors (including TAFE), road tractor trucks, construction and unknown miscellaneous vehicles; existing web tractor illustration reused via installed native SVG support. Tractor/neutral fallback overrides legacy JCB caller image, exact authenticated model artwork remains preferred. Add Vehicle shows default/category illustration during lookup, image loading and unavailable artwork; disabled stale identity uses generic default. Existing RC hero, save, account scope and database unchanged. Canonical regressions extended; initial Web CI passed, Mobile CI guard assertion repaired; synchronized with latest main, fresh CI and installed-device QA UNVERIFIED. No merge, OTA or native build authorized.

- **2026-12-15 — PR #5933 synchronization:** Previous Web Portal CI passed. Preserve concurrent claim subtitle removal, compact Verified X/Y badge and their regression coverage; retain formal A4 PDF and runtime regression. Fresh CI required before authorized merge; authenticated visual/print QA pending. No database, native or deployment changes.

- **2026-12-15 — Completed claim PDF formal print layout:** IMPLEMENTED on `fix/completed-claim-pdf-layout-20261215`. Shared authorized Customer/Operations renderer embeds user-supplied shield PNG (optimized navy/white), fixed A4 grid, white header/navy headings, grouped saved particulars with unknown-field fallback, DD/MM/YYYY and saved-clock AM/PM presentation, Indian amount grouping with vector rupee glyph and INR footer, repeated continuation headers and total-page footer. Date-like contact values remain intact and are marked verify; read-only lookup of EXT/1102 in connected Insureit_Web returned no matching record, so source mapping remains unverified. Existing access, nine-stage guards, field exclusions, and preview/download headers retained. No DB/native/deployment changes. New canonical runtime PDF regression added; CI and authenticated visual PDF/print QA pending. Standard-font unsupported glyphs visibly replaced rather than silently removed; full multilingual font coverage not introduced. Merge authorized; fresh synchronized CI required before merge.

- **2026-12-15 — PR #5931 synchronization:** Prior Web Portal CI passed. Preserve concurrent claim changes; compact Spot Survey verification badge uses existing counts and colors. Fresh CI and authenticated visual QA pending; merge authorized. No database or deployment changes.

- **2026-12-15 — Customer App contact editing popup:** IMPLEMENTED on `ui/customer-profile-contact-popup-20261215`. Profile Contact Information stays read-only with Edit, existing phone/email/map actions retained; centered keyboard-aware native modal with four prefilled fields, Cancel discards draft, Save retains existing scoped customer/profile writes, duplicate-submit protection and in-modal retry error. Existing profile synchronization remains best-effort. Source checks passed; mobile CI and installed Android/iOS QA UNVERIFIED. No database, website, merge, OTA or native build authorized.

- **2026-12-15 — PR #5928 synchronization after #5929:** Prior Web Portal and claim effective permission RLS CI passed; preserve completed internal injury styling and financial header refinements, including regression coverage for both. Fresh CI and authenticated visual QA pending. Merge authorized; no database or deployment changes.

- **2026-12-15 — PR #5928 synchronization after #5924:** Both prior CI checks passed. Preserve the merged Customer Claim Journey natural-height changes and Operations financial header refinement. Fresh CI and authenticated visual QA pending. Merge authorized; no deployment or database changes.

- **2026-12-15 — PR #5928 synchronization:** Preserve concurrent insurance verification and mobile changes; fresh Web Portal CI and authenticated visual QA required. Merge authorized; no deployment or database changes.

- **2026-12-15 — Completed Operations internal claim financial header refinement — IMPLEMENTED:** seven blue banner fields in approved order (Cover Dates, Premium / IDV, Estimate Amount, Bill Amount, Delivery Order, Amount Received, Policy Copy); retain authorized policy-copy link, remove duplicate metadata strip only in completed mode, stage title gets dynamic n/9 and policy source badge. CI and authenticated visual QA pending. No DB or deployment changes.

- **2026-12-15 — PR #5924 synchronization:** Prior Web Portal CI passed; preserve concurrent insurance verification and mobile changes. Fresh CI and authenticated viewport QA pending. Merge authorized; no deployment or database changes.

- **2026-12-15 — PR #5924 CI repair:** Update outdated completed-journey regression that required the removed viewport lock and nested scroll. Assert natural-height behavior and retain all other coverage. Synchronize concurrent mobile Add Vehicle changes. Fresh CI and authenticated viewport QA pending; no database or deployment changes.

- **2026-12-15 — Completed Customer Claim Journey natural height — IMPLEMENTED:** removed viewport height lock and nested stage/nav vertical scroll containers; use shared outer-page scrolling and natural stage height, preserving widths, nine-stage navigation and existing content. CSS-only change plus regression; CI and authenticated visual verification pending. No database or deployment changes.

- **2026-12-15 — PR #5927 insurance verification synchronization:** prior Web Portal and claim effective permission RLS CI passed; Codex review had no findings. Preserve editable calendar dates, shield icon, single status, compact layout, strict server date validation and concurrent Customer App changes. Fresh CI required before authorized merge; authenticated QA pending. No database or production deployment authorized.

- **2026-12-15 — Insurance Copy Verification compact date picker:** IMPLEMENTED on `fix/insurance-verification-compact-dates-20261215`. Shared active insurance verification modal uses editable ISO native calendar inputs with DD/MM/YYYY display, existing prefill, blue ShieldCheck, one contextual status, 620px responsive layout and 34px controls. Existing claim authorization, accident date checks, capacity, NCB and document audit retained; server rejects malformed calendar dates, registered policy dates untouched. Canonical Indian date regression extended; CI and authenticated browser/save QA UNVERIFIED. No DB migration, native, merge or deployment authorized.

- **2026-12-15 — Customer App Add Vehicle top-right RC hero:** IMPLEMENTED on `ui/customer-add-vehicle-rc-hero-20261215`. Existing RC field moved once into scrolling hero, image left and top-aligned RC Number, icon-free input and green Fetch right. No divider or static description; dynamic validation/status retained. Multi-account selector precedes lookup so account scope remains clear. Existing lookup, artwork, form/save and keyboard behavior unchanged. Canonical mobile regression extended; CI and installed-device QA UNVERIFIED. No DB, merge, OTA or native build authorized.

- **2026-12-15 — PR #5923 customer onboarding width:** IMPLEMENTED; prior Web Portal CI passed and Codex review completed without findings. Synchronize with current main, preserving concurrent changes; fresh CI required before authorized merge. Authenticated zoom/viewport QA pending. No DB/native changes or production deployment authorized.

- **2026-12-15 — PR #5920 synchronization after #5919:** Previous Web Portal CI passed. Preserve Loss Date on all shared header callers, the approved Policy Source prefix rule, and both documentation histories. Fresh CI and authenticated visual QA pending; merge authorized, deployment not authorized.

- **2026-12-15 — PR #5920 CI repair:** Align all Customer shared claim headers with approved prefix precedence and preserve legacy fallback, update canonical policy source/driver regression, synchronize latest main. No claim classification, permission, database or deployment changes. Fresh CI and authenticated visual QA pending; merge authorized.

- **2026-12-15 — Customer Claim Journey Policy Source prefix:** Display SIBL-prefixed control numbers as Sankalp Policy and EX-prefixed as External Policy, case-insensitive and whitespace-trimmed, overriding link metadata only for the header label. Unknown prefixes retain existing source/link fallback. Applies to both stage header paths including completed claims; no workflow, authorization, database, native or policy-number changes. Existing regression extended; isolated expression checks passed, canonical CI and authenticated visual QA pending. No merge or deployment authorized.

- **2026-12-15 — PR #5919 CI repair:** Supply saved accident_at to Spot Intimation shared header caller and extend regression; preserve concurrent main changes. Previous CI failed TS2353; fresh CI and authenticated visual QA pending. Merge authorized; no database or deployment changes.

- **2026-12-15 — Customer App Fleet Summary permanent placeholder:** IMPLEMENTED on `fix/customer-fleet-summary-placeholder-20261215`. Standard Customer Home FleetSnapshot always uses existing bundled `dashboard-fleet-hero.png`, regardless of vehicle count; My Vehicles retains fitted model artwork, count/coverage/status/navigation and layout unchanged. Existing canonical vehicle auto-fit regression updated for the approved behavior. CI and installed-device QA pending. No DB, native dependency, merge, deployment or OTA authorized.

- **2026-12-14 — PR #5917 second synchronization:** Prior Web Portal CI passed; preserve concurrent Operations Vehicle Register insurance changes and both Claim Journey fixes. Fresh CI required; authenticated visual QA pending. Merge authorized, deployment not authorized.

- **2026-12-14 — PR #5917 synchronization:** Preserve completed Claim Journey white background from PR #5914 and Delivery Order artwork correction; fresh CI and authenticated visual QA pending. Merge authorized; no deployment or database changes.

- **2026-12-14 — Completed Customer Claim Delivery Order icon:** replace the blank-rendering fleet artwork in the financial banner only with existing claim-intimation document artwork, verified present in repository and visible in the supplied header screenshot. Preserve all values, card dimensions and other icons. CI and authenticated visual QA pending; no DB, merge or deployment changes.

- **2026-12-14 — Operations Vehicle Register insurance columns — IMPLEMENTED (branch `ui/vehicle-register-insurance-validity-20261214`):** seven desktop columns (Vehicle, Customer, Make / model, Registration, Insurance Status, Insurance Valid Until, Next action); existing artwork, width, row sizing, filters and pagination retained. Server summarizes scoped linked motor policy dates, separates OD/TP expiry, excludes cancelled/superseded policies, and evaluates open claims first for Next Action. Uninsured means no usable started coverage recorded, not independent legal verification; generic external records do not establish an OD/TP renewal. Mobile cards show the summary; specialized backoffice register unchanged. Regression coverage added; CI and authenticated visual QA UNVERIFIED. No database mutation, migration, merge or deployment.

- **2026-12-14 — PR #5914 synchronization:** preserve pure white completed Claim Journey background, blue financial banner and concurrent driver-injury artwork and customer register changes. Fresh CI required before authorized merge; authenticated browser QA pending. No deployment authorized.

- **2026-12-14 — Completed Customer Claim Journey white header section:** Replace the completed journey outer background gradient with pure white (#fff), preserve blue financial strip, existing cards, PDF controls and incomplete journey styling. Source regression extended; CI and authenticated visual QA pending. No database/native changes, merge or deployment authorized.

- **2026-12-14 — Driver injury artwork correction (PR #5915):** replace generic Claim Journey artwork in shared injury strip with the user-supplied accident car/red warning triangle crop (67×51 WebP). Reuse across all existing affected web read/edit paths, maintain layout and controls; CI and authenticated visual QA pending. No database, native, merge or deployment changes.

- **2026-12-14 — Driver injury reference strip:** shared pale-blue compact strip with existing claim artwork, Yes/No badges, separators and saved description for both Customer Web read-only Spot Intimation render paths. Editable Customer and shared Operations/Partner Stage 1 injury controls adopt same artwork/background/separators while retaining original controls, conditional requirements, save/draft behavior and Operations Description label. Native screens unchanged; CI and authenticated browser QA pending. No DB, merge or deployment changes.

- **2026-12-14 — Vehicle Transfer complete client-side customer search:** replace fixed 1,000-customer preload with existing paginated fetchAllPages helper and deterministic company/contact/ID ordering; fetch only active destinations in existing vehicle capability scope excluding current owner. Preserve instant local search and match both contact and company names, code and phone. Clear stale selection on search edits; distinguish zero matches and eligible-customer count. Existing transfer authorization, atomic RPC and confirmation unchanged. Canonical regression extended; CI and authenticated search QA pending. No DB, merge or deployment changes.

- **2026-12-14 — Completed Internal Customer Claim Journey reference redesign:** existing artwork and manufacturer/insurer logos retained; seven inline icon-left two-line cards including read-only saved insurer Claim No., pale blue title/track subtitle, white Open PDF and blue Download PDF, four financial amounts from actual milestones with compact 100% ring. Compact sidebar and completion pill, bold five-column fields and INR amounts; full-height layout and existing document workflows preserved. Partial/internal and external shared strip behavior unchanged. Financial banner uses existing claim-stage artwork (no new icons). CI and authenticated visual/data QA pending. No DB, merge or deployment changes.

- **2026-12-14 — PR #5909 synchronization:** preserve both customer registers' new columns and concurrent Operations full-height register and intake changes. Fresh CI and authenticated QA required; merge authorized, deployment not authorized.

- **2026-12-14 — Internal and External Customer register parity:** extend PR #5909 eight-column layout to both standard Operations registers. Internal next renewal uses earliest non-superseded, non-cancelled/non-rejected/non-void internal policy end_date today or later in IST; external uses external policy dates. Scope, policy counts, existing CSV, More actions and specialized Backoffice register unchanged. Mobile web cards show next renewal instead of claims on both. CI/live QA pending; no migration, merge or deployment.

- **2026-12-14 — External Customer register columns:** Standard Operations external register replaces redundant Customer Type with City and adds Next Renewal (earliest external policy end_date on or after current IST date, DD/MM/YY; dash if none). Fetch one scoped upcoming policy date per customer via limited relationship embed; retain actual counts, existing width, search, pagination, More actions, internal register, backoffice-specific view, and existing CSV export. Mobile web external cards replace claim count with renewal date. Canonical regression extended; CI/authenticated visual QA pending. No DB, merge or deployment changes.

- **2026-12-14 — Customer register full-height follow-up (PR #5907):** Internal and External Customer register wrappers fill available desktop height; optional super-user panel remains in normal flow, shared register flex sizing is customer-segment-only, compact rows and pagination preserved. Backoffice register also fills the wrapper; mobile unchanged. Source regression extended; CI and authenticated visual QA pending. No DB, merge or deploy.

- **2026-12-14 — Operations Claim Portfolio full available height:** Both internal and external claim tabs extend the existing flex section to the desktop viewport minus the shell header (67px) and padding (16px), removing the unnecessary bottom gap without changing width, row sizing, search, filters, pagination or artwork. Mobile sizing retained. Shared empty-state regression extended. CI and authenticated viewport QA pending; no DB/native changes, merge or deployment authorized.

- **2026-12-14 — PR #5904 second synchronization:** Web Portal CI passed on prior head; preserve compact Description implementation and latest main Customer changes. Fresh CI and authenticated browser QA pending; merge authorized.

- **2026-12-14 — PR #5904 synchronization:** Preserve compact Description implementation and regression changes, reconcile documentation with latest main. Fresh CI and browser QA pending; merge authorized. No deployment or database changes performed.

- **2026-12-14 — Operations compact Description:** branch `fix/operations-description-compact-20261214` renames the Stage 1 injury Remarks / Description label to Description for Operations only, matches Driver Name label and 34px input typography, sizes to text with bounded width and native single-line horizontal scrolling. Original saved payload and authorization preserved; existing multiline values are flattened only for display until explicitly edited. Partner layout unchanged. Regression added; merge authorized, CI and authenticated visual QA pending. No database or deployment changes.

- **2026-12-14 — PR #5903 second synchronization:** Prior Web Portal CI passed; retain five-column/full-height completed Customer Claim Journey and concurrent exact-document replacement changes on main. Fresh CI required before authorized merge. Authenticated visual QA pending; no production deployment authorized.

- **2026-12-14 — PR #5903 synchronization:** Prior Web Portal CI passed. Preserve five-column and full-height completed Customer Claim Journey changes alongside concurrent audio improvements on main; fresh CI required before authorized merge. Authenticated browser QA pending; production deployment not authorized.

- **2026-12-14 — Completed Customer Claim Journey full-height panel:** PR #5903 extends the five-column completed internal layout to the available desktop viewport using the existing customer shell flex sizing, with independent scroll for long stage content and navigation. Header, alerts, field rows and mobile document scrolling remain natural; partial and external journeys unchanged. Regression extended; CI and authenticated visual QA pending. No database, merge or deployment changes.

- **2026-12-14 — Customer completed Claim Journey five-column details:** all-nine-completed internal Customer Web stage details now use one column on narrow screens, two at small widths and five at extra-large desktop widths. Partial claims, header, stage navigation, documents and permissions unchanged. Existing regression extended; CI and authenticated visual QA pending. No DB, merge or deployment changes.

- **2026-12-14 — PR #5901 migration status:** Authorized production migration applied successfully; column and RPC permissions verified (service role only). Existing records untouched; end-to-end QA pending. Fresh CI required; no deployment authorized.

- **2026-12-14 — Customer Web exact requested claim replacement (PR #5901):** Normal and signed-video request uploads now use a service-role-only transactional RPC to update the exact rejected ID, reset Pending, preserve original object and audit, and resolve the selected request. Stage 1/3 active verification history excludes earlier file versions; local upload state replaces by ID. No historical duplicate cleanup, mobile replacement rewrite, production migration or deployment. Canonical source regression extended; isolated SQL and authenticated QA/CI pending. Migration must be applied before web release.

- **2026-12-14 — Customer Web claim replacement notice:** IMPLEMENTED on `ui/hide-customer-claim-replacement-awaiting-notice-20261214`. Hide the entire Replacement submitted / awaiting verification section when no actionable requests remain, and omit awaiting rows from mixed notices. Preserve yellow action-required alert, exact reason, Replace now link, resolver, upload/verification/security workflow. Existing canonical portal parity regression extended; CI and authenticated visual QA pending. No DB, mobile, merge or deployment authorized.

- **2026-12-14 — Operations saved Audio compact row:** branch `fix/operations-audio-single-row-20261214` removes outer card and heading for one saved Operations Audio file, appends existing microphone and Verify/Reverify controls after the three file actions, keeps playback underneath and recording draft/footer available. Multiple-file category grouping and empty uploader unchanged, actions wrap on narrow screens. Applies to Internal/External Operations only; no database changes. CI and authenticated browser QA pending.

- **2026-12-14 — PR #5900 synchronization:** Preserve latest main claim header changes and all Operations full-width/stacked Audio changes; reconcile documentation histories. Merge authorized; fresh CI and authenticated browser QA pending.

- **2026-12-14 — Operations Stage 1 document layout repair:** branch `fix/operations-document-full-width-20261214` removes the embedded Operations workspace 1440px cap only, restores stacked Audio header/file/player layout, preserves three desktop category columns and equal Multi Document/Audio columns. Operations category artwork uses direct static URLs with a glyph fallback on load error; actual production image failure cause and header artwork not verified. Existing upload, verification, audio metadata and Customer/Partner layouts unchanged. Regression extended; CI and browser QA pending. No database or deployment changes.

- **2026-12-14 — PR #5899 second synchronization:** Both CI gates passed on prior head; preserve claim-number header changes and concurrent Operations Stage 3 popup fix. Fresh CI required before authorized merge. Authenticated QA pending; no production deployment authorized.

- **2026-12-14 — PR #5899 synchronization:** Web Portal and claim effective permission RLS CI passed on prior head. Preserve all claim-number implementation and regression changes and concurrent main history; fresh CI required before authorized merge. Authenticated UI/save QA pending; production deployment not authorized.

- **2026-12-14 — Claim number header recovery:** IMPLEMENTED on `fix/claim-number-header-20261214`. Operations internal/external all-nine-completed claims show in-cell Add Claim No. only to scoped manage-claims editors; server rechecks completion, rejects Partner header writes and preserves existing number with compare-and-set. Customer self-managed external Stage 4–9 after persisted Stage 3 show the same compact action until saved; recorded reference appears in external header. Existing Stage 3 optional prompt, PDF actions, status and milestones unchanged; canonical regressions extended. CI and authenticated visual/save QA pending; no migration, merge, production or native changes.

- **2026-12-14 — Operations internal Stage 3 Claim Number popup:** IMPLEMENTED on `fix/operations-stage3-claim-number-popup-20261214`. After a successful explicit Save Details on non-advancing claims, open existing insurer-number prompt when eligible; Add/Not Now stay on Stage 3. Save remains enabled for missing-number claims even with unchanged details. Existing advancing flow, external/existing-number exclusions, server access and status unchanged. Existing canonical Stage 3 source regression extended; CI and authenticated QA pending. No merge, deploy or DB migration authorized.

- **2026-12-14 — PR #5896 synchronization:** Web Portal CI passed on prior head. Preserve all four Remarks implementation/regression blobs and latest main customer changes; reconcile both documentation histories. Fresh CI required before authorized merge; authenticated browser QA pending.

- **2026-12-14 — Operations Remarks on all nine stages:** branch `fix/operations-remarks-all-stages-20261214` enables the existing Activity Status / Remarks tabs across both Internal and External Operations claims, including empty states. Show saved Spot Intimation remark as fallback or alongside distinct stage-specific shared remarks; existing authorized edit action targets the corresponding saved remark, not a new customer-visible remark. Partner and Customer defaults unchanged; no schema, claim progression, deployment or mobile changes. Existing regression extended; CI and authenticated browser QA pending.

- **2026-12-14 — PR #5895 synchronization:** Prior Web Portal CI passed; preserve all four implementation/regression blobs and concurrent main changes; fresh CI required before authorized merge. Authenticated visual QA pending; no production deployment authorized.

- **2026-12-14 — Customer completed internal Claim Journey dashboard:** IMPLEMENTED on `ui/customer-completed-claim-journey-20261214`. All nine completed stages only: existing gradient header and scoped PDF actions retained, milestone bill/DO/received amounts and 100% summary added; accessible scoped stage links show one stage at a time with responsive layout and plain read-only values. Existing evidence/re-upload components retained; partial internal and external editable journeys unchanged. Existing regression extended; canonical CI and authenticated visual/re-upload QA UNVERIFIED. No DB, merge, deploy or native changes.

- **2026-12-14 — Operations completed claim PDF and save controls:** branch `fix/operations-claim-completed-pdf-save-cancel-20261214`. SIBL/1164 verified read-only: terminal Claim Complete, all nine stage keys in history, only spot_status milestone. Header and authorized PDF endpoint share strict legacy fallback (terminal status + all stages evidenced + no contradictory milestone); legacy PDF particulars allowlisted. Cancel beside save returns to register, completed/save-only forms gate save on changed values, active advancement remains available, completed Stage 3 no longer autosaves; active Stage 3 autosave retained. No DB mutations, native builds or deployments. CI and authenticated interaction QA pending.

- **2026-12-14 — PR #5891 second synchronization:** Both CI checks green on prior head; six new main commits preserved, documentation histories reconciled; fresh CI required before authorized merge. No live latency QA yet.

- **2026-12-14 — PR #5891 synchronization:** Web Portal and claim permission RLS CI passed before synchronization; preserve all seven implementation/regression blobs and both documentation histories. Fresh CI required; authenticated latency QA pending. Merge authorized.

- **2026-12-14 — Claim classification fast feedback:** branch `fix/claim-classification-fast-feedback-20261214` confirms scoped conditional category update via returned row, retains claim authorization and audit insert, surfaces independent audit failure without falsely reporting an uncommitted category, uses one locked client submission shared across popup and bulk list, applies confirmed category to document cards/counters and closes empty popup before scheduling one current-route refresh. Legacy action retains five-route invalidation; fast workspace avoids it. No schema or storage changes. Existing regression extended; canonical CI and authenticated latency/concurrency QA pending. User approved implementation and merge; production deployment not performed.

- **2026-12-14 — Customer claim re-upload warning border:** branch `fix/customer-claim-reupload-yellow-border-20261214` gives action-required notice a uniform 1px yellow `#EAB308` border on all sides, retaining white background and rounded corners. Awaiting-verification blue border and replacement workflow unchanged. Visual QA and CI pending; no database, native, merge or deployment changes.

- **2026-12-14 — Compact paired claim evidence (PR #5889):** Saved audio is inline beside Incident Voice Note on paired Customer/read-only cards and single-file Operations audio group, wrapping at narrow widths; paired Multi Document minimum height reduced to 64px. Existing permissions, upload/delete/playback and multi-file expansion preserved; Customer saved audio also preloads metadata with indefinite WebM fallback. Source regression extended. CI and authenticated viewport/audio QA pending; no database, native, merge or deployment changes.

- **2026-12-14 — Claims uploaded voice note duration (PR #5889):** IMPLEMENTED on `fix/claim-activity-full-row-toggle-20261214`; saved Operations audio players preload metadata and attempt duration discovery for indefinite WebM while paused, restoring position to zero when finite duration becomes available. Existing signed URLs, native controls and delete/upload logic unchanged. Regression extended; Web CI and actual browser/audio verification pending. No DB, merge or deployment.

- **2026-12-14 — Claim Activity Status full-row toggle:** IMPLEMENTED on `fix/claim-activity-full-row-toggle-20261214`. Existing claim activity/remarks header has full-width native toggle, active tab toggles and inactive tab selects/opens; decorative arrow preserves appearance. Activity and remark data/save behavior unchanged. Existing regression extended; Web CI and authenticated browser interaction QA pending. No DB, native build, merge or deployment.

- **2026-12-14 — PR #5888 merge synchronization:** Reconcile latest main; update obsolete customer Start Claim regression requiring the removed Activity Status slot while retaining evidence and original save/cancel targets. Merge authorized; fresh CI and browser QA pending. No production deployment authorized.

- **2026-12-14 — PR #5888 Operations Audio header refinement:** User approved hiding only the blue Choose audio upload control when savedVoiceCount is nonzero. Empty Audio retains Choose audio; microphone/recording preview, per-file red re-upload request, yellow replacement, delete, playback and Verify remain unchanged. Existing Operations media regression extended. CI and authenticated browser QA pending; no merge, deploy or database changes authorized.

- **2026-12-14 — Customer claim Activity Status removal:** branch `fix/customer-hide-claim-activity-status-20261214` removes reintroduced StandardActivityStatusCard from Customer Web Spot Intimation and claim-stage routes and removes unused form slot. Keeps evidence, save controls, injury fields, milestone logic and Operations/Partner UI. Reviewed existing mobile internal/self-managed claim screens and Stage 1 component: no Activity Status rendered, so no mobile runtime changes. Web regression updated; CI, authenticated browser and installed-device verification pending. No merge, deploy, OTA or database changes authorized.

- **2026-12-14 — Operations Policy Intake always-table layout:** IMPLEMENTED on `fix/policy-intake-always-table-20261214`. Remove responsive stacked-card duplicate and retain existing ten-column table at all viewport widths/zoom levels, with width-constrained horizontal scrolling. Preserve original table sizing, row styling, actions, filters, counts, pagination and illustrated empty state; update existing regressions to enforce the single table. No business logic, DB, mobile, merge or deployment changes. Canonical Web CI and authenticated browser zoom QA pending.

- **2026-12-12 — Partner Customer Details selected tab seam correction:** IMPLEMENTED on `fix/partner-customer-tab-contour-seam-20261212` after installed screenshot showed an extra vertical stroke at the lower corner in PR #5880. Crown side strokes stop at the shared 8dp curve tangent; borderless white base and positioned symmetric corner cutouts preserve tab dimensions and label dash. Use existing native Views (Partner app does not declare react-native-svg), no new dependencies, API, DB or native build. Overview/Vehicles/Policies selection, counts, content and routes unchanged. Source regression extended; Partner/Web CI and installed iOS/Android visual QA pending. No merge or OTA authorized.

- **2026-12-12 — PR #5884 synchronization:** Previous Web Portal and claim effective permission RLS CI passed. Preserve all seven implementation/regression blobs and both documentation histories. Merge authorized; fresh CI and browser QA pending. Production deployment not authorized.

- **2026-12-12 — Customer Web Claims empty artwork:** reuse the Operations Claims prominent empty-state variant (180px small screens, 210px desktop, 4px gap); retain current centered layout, white background, controls and pagination. Browser QA and CI pending.

- **2026-12-12 — Operations Web Claim Portfolio empty-state centering:** Both internal and external claim modes now show the existing approved PNG at 180/210px with slightly larger copy and increased artwork-to-heading spacing. Empty body uses remaining flex height beneath table headings and above unchanged pagination, separate from populated table rows. Shared prominent option is opt-in only. CI and browser visual QA pending; no schema changes or release without approval.

- **2026-12-12 — Customer Vehicles always-visible search:** IMPLEMENTED on `fix/customer-vehicles-always-search-20261212`; remove the vehicle-count condition around existing search panel so it stays pinned above the empty state and populated list. Preserve query, suggestions, clear action, artwork, count, navigation and authorization. Existing mobile register regression extended; canonical CI and installed-device QA pending. No merge, OTA, native build or DB changes authorized.

- **2026-12-12 — Operations Stage 1 single Audio section:** IMPLEMENTED on `ui/operations-stage-one-single-audio-20261212`. After saved voice upload, the existing Audio verification card is the direct second desktop grid item (no enclosing Incident Voice Note card); existing recording and audio picker icons precede Verify/Verified in the same header, draft preview/status stay inside the card. Empty voice uploader, multi-document column, six category counters, verification gates, file actions, permissions and signed upload logic retained. Existing audio MIME validation untouched; screenshot PNG anomaly not investigated. Source regression extended; Web CI and authenticated browser QA pending. No merge/deploy/database/mobile changes authorized.

- **2026-12-12 — Operations Policy Register spacing and Life artwork:** IMPLEMENTED on `ui/operations-policy-columns-life-icon-20261212`. Center Policy No./Risk Asset header; redistribute nine desktop widths to 140/155/180/75/160/115/115/115/138 (1193px total unchanged, 1190px table minimum unchanged). Use 44px transparent crop of user-supplied blue/gold family-protection Life artwork only in main register RiskAssetCell; canonical Motor/Health/Non-Motor and external artwork unchanged. Existing mobile layout, data, permissions, filters and pagination unchanged. Canonical regression extended; Web CI and authenticated visual QA pending. No DB, merge or deployment authorized.

- **2026-12-12 — Web Policy Intake queue artwork:** both desktop and mobile empty queues opt into the approved policy PNG via shared RegisterEmptyState kind; preserve all existing copy, filters, sizing, pagination and no-reset-button behavior. Regression updated; CI and publishing pending.

- **2026-12-12 — Approved transparent register artwork replacement:** supersede prior policy/claim PNGs with exact uploaded `Glossy Insurance Shield and Protection Icons (1).png` and `Glossy 3D Insurance Claims Centre.png` blobs on Customer App, Partner App (including Policy Intake), and Customer/Operations Web existing kind-specific empty states. Vehicle artwork and white background refinement retained. No change to generic search artwork, business logic, database or native dependencies. CI/device QA pending; no merge or publishing without approval.

- **2026-12-12 — Customer App register white backgrounds:** Policies, Vehicles and Claims main page surfaces (including pinned controls and scroll body) are pure white in both empty and populated states; remove empty-state blue waves; retain exact approved PNGs, full-height positioning, navy navigation and existing controls/cards. Other routes unchanged. CI and installed-device visual QA pending; no schema/native changes, merge or publish without approval.

- **2026-12-12 — Partner Customer Details selected tabs:** Browser-style open-bottom selected tab contour with rounded upper corners, outward-curved lower corners and short blue dash immediately below label; applies only to Overview/Vehicles/Policies. Existing counts, routes, selection state, content and expanded vehicle manufacturer artwork preserved. Native View styling only; no new dependencies, backend or database changes. CI and device visual verification pending. No merge or OTA without approval.

- **2026-12-12 — Exact empty-state artwork:** Customer mobile Policies/Vehicles/Claims use exact uploaded PNG blobs; Customer and Operations Web corresponding registers use explicit artwork kinds; Partner Policies and Policy Intake share the new policy asset, Partner Claims uses the claim asset. Existing generic/search artwork elsewhere unchanged. No schema/native dependency changes; CI and device/browser QA pending; no merge/deploy/OTA authorized.

- **2026-12-12 — Customer App full-height register empty states:** Policies, Vehicles and Claims use a shared full-remaining-height centered illustrated empty section, in-flow existing bottom tabs only for these empty states and no duplicate Add Policy/Add Vehicle buttons; Claims retains Start Claim via canonical route. Original pinned header/search/filter controls, populated lists and no-match states remain unchanged. Original gradient SVG artwork approximates reference 3D aesthetic using existing react-native-svg; no new native dependencies. Canonical mobile regression extended. CI and installed iOS/Android geometry and navigation QA pending; no merge, OTA, native builds or database changes authorized.

- **2026-12-12 — Operations Stage 1 saved Remarks tab:** branch `fix/operations-stage-one-remarks-tab-20261212` opts staff Stage 1 into the existing activity panel only for nonempty saved driver injury remarks. Far-right accessible pencil, existing save action, synchronized Stage 1 form and full-save state; no customer/partner UI opt-in, migration or production changes. Source regression extended; CI and authenticated browser QA pending. Merge authorized; production deployment not authorized.

- **2026-12-12 — PR #5874 synchronization:** Previous Web Portal CI passed; preserve both documentation histories and all three implementation/regression blobs. Fresh CI and authenticated browser QA pending.

- **2026-12-12 — Stage 1 Customer/Operations document layout parity:** Branch `ui/stage-one-document-verification-parity-20261212` sorts original six evidence categories uploaded-first, pairs Multi Document and Incident Voice Note in equal desktop columns, uses compact mic/upload icons after saved audio, embeds Operations signed uploader and existing audio verification/playback in Document Verification, relocates existing save controls below Activity, and pairs completed Customer read-only evidence. Customer activity displays authorized completed Spot Intimation milestone only; no Operations activity internals exposed. Existing upload/verification/classification/role rules preserved, including existing verification gate for uploaded audio; no DB migration. CI and authenticated browser QA pending. No merge or deployment authorized.

- **2026-12-12 — Partner Customer Details expanded vehicle header:** IMPLEMENTED on `ui/partner-customer-expanded-manufacturer-20261212`. Only expanded Customer Vehicles cards show the existing catalogue manufacturer logo using `vehicle.make`, in the same 78×48 header slot. Collapsed cards and unknown/missing manufacturers retain existing PartnerVehicleArtwork; expanded model-specific hero, vehicle details, toggle, permissions and other screens unchanged. Existing Partner artwork regression updated for this explicit exception. No DB, API, native dependencies, build, merge or OTA changes. Partner/Web CI and device visual verification pending.

- **2026-12-12 — Customer Policy Grid explicit theme parity:** IMPLEMENTED on `fix/customer-policy-grid-theme-20261212`. Remove OS-dependent Tailwind dark variants from grid and layout toggle; use existing customer theme scope and dark surface/text/border/status tokens, white insurer logo tile in both themes. Light grid matches list white surface; existing layout, links, scope, search, filters, counts, persistence and list unchanged. Existing regression extended; canonical Web CI and authenticated light/dark/system visual QA pending. No DB, API, mobile, merge or deployment authorized.

- **2026-12-12 — Operations re-upload compact row:** Remove redundant Invalid document · Awaiting re-upload text from Spot Intimation and Claim Intimation, including its divider and extra height when collapsed; retain red styling, category status, far-right chevron and actual reason on expansion. No database changes; CI/browser QA pending.

- **2026-12-12 — Customer Web Policy Register compact Grid/List:** IMPLEMENTED on `ui/customer-policy-compact-grid-20261212`. List default and existing desktop table/mobile rows retained; accessible adjacent toggle remembers layout with policy-specific localStorage; grid uses same filtered authorized rows, leading existing insurer catalog logo/document fallback, policy/vehicle identity, status, validity and source, full-card scoped detail link. Responsive 1/2/3/4 columns with dark styles; no new API, database, mobile or business logic changes. Existing regression extended; canonical Web CI and authenticated visual QA pending. No merge or deployment authorized.

- **2026-12-12 — Surveyor contact validation:** Validate supplied surveyor phone (10 digits, starts 6–9) and email (domain extension required) in Operations stage forms and server save/deputation actions. Preserve optional external fields and existing records; regression coverage added. No DB or native changes. CI required before merge.

- **2026-12-12 — Operations Spot Intimation remarks (PR #5860):** IMPLEMENTED inline Save Remarks then pencil edit, read-only after success, explicit independent authorized stage-history event containing remarks and required injury/death context only; no claim status, other accident details or verification writes. Reader overlays newer injury event on existing full details. Partner UI unchanged. Regression extended; CI and authenticated persistence/visual QA UNVERIFIED. No migration, merge or deployment authorized.
- **2026-12-12 — Operations Unclassified Documents dialog alignment:** IMPLEMENTED on `fix/operations-unclassified-dialog-alignment-20261212`. Mount modal in document.body to avoid transformed workspace positioning, center in viewport with responsive height cap and internal scrolling, align filename/category/classify/delete columns and wrap on mobile. Preserve forms, permissions, nested confirmation and scroll/focus cleanup when final file disappears. Source regression extended; CI and authenticated visual QA UNVERIFIED. No DB changes, merge or deploy authorized.
- **2026-12-12 — PR #5860:** Customer web/mobile hide all general remarks/activity, retain Stage 1 injury controls; Operations shared activity/remarks and unclassified dialog fixes retained. Main voice/document changes preserved. CI and device verification pending; no production release.

- **2026-12-12 — Customer App Raise a Support Ticket reference redesign:** IMPLEMENTED on `ui/customer-support-ticket-reference-20261212`. Shared report layout with six compact numbered progress steps for ordinary support, redesigned claim/category choices, reference priority/subject/description/upload/submit controls and local attachment preview/remove. Four-step app/fraud UI and metadata retained. Existing claim validation, assignment, category values, ticket creation and storage unchanged. CI and installed-device visual QA pending; existing platform PDF preview limitations apply. No merge, OTA, native build or DB changes authorized.

- **2026-12-12 — Re-upload reason icon refinement:** Replace textual reason disclosure with an accessible chevron at the far right of the existing file action row, collapsed initially; only the actual reason expands below. Preserve visible invalid status, all actions and data. CI/browser QA pending.

- **2026-12-12 — Re-upload status refinement:** On the same Operations re-upload PR, keep invalid status visible and collapse the rejection reason by default using per-file keyboard-accessible disclosure, including Billing. No workflow or database changes; CI and browser QA pending.

- **2026-12-12 — Operations claim document re-upload visibility:** Stage 1 and Stage 3 show red invalid file treatment, persisted reason, Re-upload Requested category indicator, separate rejected-file count and header counter; rejected-only cards suppress Verify; Stage 1 counts ignore old successful verifications on rejected files. Billing marks rejected files and hides Verify. Existing customer notifications, uploads, legacy compatibility and authorization preserved. No schema/data changes. Historical rejected files remain visible; replacement lifecycle reconciliation is not changed. CI and authenticated visual QA pending; no merge/deploy authorized.

- **2026-12-12 — Operations Life/Health Edit Policy compact header:** IMPLEMENTED on `ui/life-health-edit-policy-header-20261212`. Reference-inspired blue gradient/diagonal decoration, document icon, horizontal policy number/customer/type/issued status, responsive wrapping, existing gated endorsement action and rightmost Back link to `/policies` (same destination as Cancel). Existing conditional heading and form data bindings preserved; no change to save, permissions, history, Motor or database. Canonical endorsement regression extended; Web CI and authenticated visual QA pending. No merge or deployment authorized.

- **2026-12-12 — Customer Web Add Policy compact refinements:** IMPLEMENTED on `ui/customer-web-add-policy-refinements-20261212`. Removed visual two-link timeline; reused existing dimensional blue clipboard/shield SVG in compact header; page title 20–22 px, section headings 12 px. Shared fixed portal placement chooses downward if preferred height fits, otherwise roomier side, upward bottom anchor, bounded viewport and hidden offscreen; vehicle/insurer/product native named selects and validations retained. Desktop upload and insurance fields stretch in same grid row with no independent desktop minimum dropzone height; narrow screens stack with 110 px minimum. Vehicle artwork, widths, upload/save/server actions unchanged. Source/geometry regression extended; canonical CI and authenticated visual QA pending. No merge, production deploy, DB or mobile changes authorized.
- **2026-12-12 — Customer Web Spot Intimation driver injury:** Compact injury checkbox with conditional Death and required remarks (2,000 characters), desktop row and mobile stacking; draft restoration and server validation. Broker-managed submission/correction persists customer-reported JSONB without changing stage progression; self-managed external uses additive invoker RPC wrapping existing finalization and canonical milestone update atomically. Operations and customer completed view read saved values. Migration, CI, authenticated visual and isolated SQL QA pending; no production writes, merge or deployment authorized.

- **2026-12-12 — Customer Fraud Protection reference redesign:** IMPLEMENTED on `ui/customer-fraud-protection-reference-20261212`. Light blue gradient hero with navy Stay Protected, shield/lock, car and verified insurance document; five compact pastel cards with shaded SVG artwork and vertical separators (blue, peach, mint, lavender and blue). All five existing tip descriptions, fraud report/support/legal navigation, safety disclaimer and existing page scrolling/fixed header and bottom tabs retained. Uses existing react-native-svg, no new native dependencies; artwork is original gradient vector approximation, not pixel-identical reference raster. Canonical regression updated; CI and installed Android/iOS visual QA pending. No merge, OTA, native build or database changes authorized.

- **2026-12-12 — Web portal microphone policy:** IMPLEMENTED on `fix/portal-wide-microphone-policy-20261212` per explicit user approval of portal-wide access. Default Permissions-Policy permits microphone=(self) on all routes; redundant route exceptions removed. Browser consent and camera/geolocation/payment/USB restrictions, CSP, authentication and recording code unchanged. This widens same-origin microphone eligibility, not automatic recording or cross-origin access. Source and header regressions updated; CI, live response headers and recording QA UNVERIFIED. No DB changes, merge or deploy authorized.

- **2026-12-12 — Operations Service Enquiries hide customer app feedback:** IMPLEMENTED on `fix/operations-hide-customer-feedback-20261212`. Exclude support_ticket records marked details.feedback=true from server-side register and exact counts, retaining null/absent/false markers, genuine tickets, quote/challan requests, search, pagination and RM scope. Feedback submissions and stored records unchanged for future reporting. Existing regression extended; CI and authenticated visual QA UNVERIFIED. No DB changes, merge or deploy authorized.

- **2026-12-12 — Customer Web Spot Intimation compact evidence/footer:** IMPLEMENTED on `ui/customer-spot-compact-evidence-footer-20261212`. Move existing Cancel/Save Changes after independent Claim Documents forms; retain external form association, validation, autosave, uploads and recording. Editor-only opt-in reduces paired panels to 64px minimum height, 8px gap, natural heights and 40/60 desktop split; mobile stacks. Other claim stages unchanged. Source regression extended; canonical CI and authenticated visual QA UNVERIFIED. No DB changes, merge or deploy authorized.

- **2026-12-12 — Customer App Report suspicious activity reference redesign:** IMPLEMENTED on `ui/customer-fraud-report-reference-20261212`. Fraud and app report modes share existing four-step progress, priority pills, icon headings, inline counters, privacy shield, wave upload, attachment preview/remove and gradient submit UI. Fraud title, fraud-specific description helper, `[Fraud report]` prefix and reportKind routing retained; ordinary support tickets and submission/storage unchanged. Existing platform attachment preview limitations retained. Regression extended; CI and installed-device visual QA pending. No merge, OTA, native build or DB changes authorized.

- **2026-12-12 — Customer Web Home quick-action transparent icons:** IMPLEMENTED on `ui/customer-home-transparent-quick-icons-20261212`. Remove all seven icon backing colors in light/dark themes and square hover shadow; retain original 44px artwork, card layout, hover motion, renewal badge and navigation. Existing source regression extended. Canonical CI and authenticated browser QA UNVERIFIED; no merge, deploy, DB or native changes authorized.

- **2026-12-11 — Customer Add Vehicle scrollable floating dropdowns:** IMPLEMENTED on `fix/customer-add-vehicle-scrollable-overlay-main2-20261211`. Five existing searchable fields retain original input positions and one active selector; a page-local clipped sibling overlay replaces the blocking native Modal on Add Vehicle only. Scroll offset remeasures the anchor; page gestures outside the menu remain available and do not dismiss on drag; options scroll independently. Actual in-flow bottom tabs bound the overlay; menu hides temporarily when its anchor is outside the visible body or there is insufficient below-field room, retaining open state until scrolling restores room. Existing Add Policy/legacy modal behavior, RC, save and validation preserved. Source regression extended; canonical CI and installed iOS/Android gesture, keyboard and geometry QA UNVERIFIED. No merge, OTA, native build or DB changes authorized.

- **2026-12-11 — PR #5830 CI synchronization:** Updated Fraud Protection source regression to assert scroll tracking is scoped to Add Policy and Add Vehicle; all existing fraud hero/navigation checks retained. Reconcile latest main with both documentation histories. Fresh CI/device QA pending.

- **2026-12-11 — Customer Web Add Vehicle dropdown automatic direction:** IMPLEMENTED on `fix/customer-vehicle-dropdown-auto-placement-20261211`. Shared class/manufacturer/year/fuel portal prefers below when 300px fits, otherwise chooses roomier side, anchors upward via CSS bottom and bounds height to viewport; preserves overlap, input positions, independent scrolling, RC prefill, validation and save. Placement regression added; Previous CI passed; synchronized main CI and authenticated visual QA UNVERIFIED. No DB changes, merge or deployment authorized.

- **2026-12-11 — Customer App Add Policy dynamic artwork height:** IMPLEMENTED on `ui/customer-add-policy-dynamic-hero-20261211`. Default/loading/unavailable 100–130 dp, successfully loaded current model 180–220 dp; remove fixed 248 dp height, 24 dp outer spacing and 1.18 scale. Optional frame sizing in keyed CustomerVehicleArtwork leaves other consumers unchanged. Existing authenticated fitted image lookup, retries, selection, policy validation/save and pinned heading retained. Canonical mobile regression extended; CI and installed-device QA pending. No merge, OTA, native build or database changes authorized.

- **2026-12-11 — Customer App Add Vehicle dynamic artwork height:** IMPLEMENTED on `ui/customer-add-vehicle-dynamic-hero-20261211`. Compact 100–130 dp default/loading/unavailable frame, expanded 180–220 dp only for successfully loaded current model artwork; removed 20 dp outer vertical padding/margin. Keyed preview retains auth/retry/model-only rules, contain fitting and scrolling heading separation. Existing form/RC/save unchanged. Canonical mobile regression extended; CI and installed-device QA pending. No merge, OTA, native build or DB changes authorized.

- **2026-12-11 — Customer App Report a Problem attachment controls:** IMPLEMENTED on `fix/customer-report-attachment-controls-20261211`. Preserve wave upload control with select/replace label, show selected filename as separate open action and trash icon clearing draft selection only; disable attachment actions during submission. Local JPG/PNG/WEBP image modal with close/error handling; PDF uses best-effort existing Android content URI/Linking and iOS native Share sheet (not guaranteed direct PDF viewer), no upload for preview. Existing ticket submission, 5 MB/type filters, privacy copy and other ticket modes unchanged. Mobile regression extended. CI and installed iOS/Android PDF/image QA pending; direct PDF viewing may require native viewer integration and separate native build approval. No merge, OTA, native build or DB changes authorized.

- **2026-12-11 — Customer App Report a Problem reference redesign:** IMPLEMENTED on `ui/customer-report-problem-reference-20261211`. App report mode only: connected four-step focus indicator, icon headings and helper text, compact gradient priority pills with selected check, inside-field counters, shield safety reminder, dashed wave upload and gradient submit pill. Uses existing react-native-svg dependency and shared handlers/state; fraud and ordinary ticket layouts, header/tabs, auth, service enquiry insert, validation, upload limits and navigation unchanged. Reference gradients/waves recreated as vector artwork; exact device match UNVERIFIED. Canonical mobile support regression extended; CI and installed Android/iOS visual QA pending. No merge, OTA, native build or DB changes authorized.

- **2026-12-11 — Customer App Add Vehicle floating dropdowns (branch-only):** Manufacturer, manufacturing year, vehicle class, fuel and insurer opt into shared below-field modal overlay with original input visible, independent option scrolling, one active selector, outside dismissal and no automatic keyboard focus. Keep the underlying form in stable keyboard mode only while a selector is open; ordinary inputs retain aware mode. Strictly below-field placement; if insufficient space, close and manually scroll to reveal more room. Existing RC prefill, selection, logos, save and validation unchanged. Existing mobile source regressions updated, including Add Policy compatibility; canonical CI and installed iOS/Android QA UNVERIFIED. No merge, OTA, native build or database changes authorized.

- **2026-12-11 — Staff Fleet Summary model artwork:** IMPLEMENTED on `ui/fleet-summary-model-artwork-20261211`. Collapsed model thumbnail, expanded manufacturer logo and left artwork/right three-column details with bottom-right View Policy; existing customer authorization, policy toggles and data contracts preserved. Reuses scoped server catalogue and fitted artwork with category fallback. Signed URLs have existing five-minute lifetime; authenticated visual QA and canonical CI pending. No migration, merge or deployment authorized.

- **2026-12-11 — Customer Web Add Vehicle floating searchable fields (PR #5810):** IMPLEMENTED on existing ownership-layout branch. Class, manufacturer (active brand names/logos and custom entry with existing server validation), manufacturing year and fuel use fixed body-portaled below-field overlays with independent scrolling; no grid expansion or programmatic page scrolling. Native named fields remain RC-prefill targets; model and other inputs, account scope and save RPC unchanged. CI and authenticated browser/mobile QA UNVERIFIED; no merge, deployment or DB change authorized.

- **2026-12-11 — Customer Web Vehicle Ownership two-row layout:** IMPLEMENTED on `ui/customer-vehicle-ownership-two-rows-20261211`. Registration date/Class first row (equal halves), Manufacturer/MFG Year/Model second row (equal thirds), single-column narrow workspace fallback; all field attributes, RC prefill, save, scope and other sections unchanged. Source regression extended; CI and authenticated visual QA UNVERIFIED. No merge, deployment or DB changes authorized.

- **2026-12-10 — Customer Web Add Vehicle balanced layout:** Branch `ui/customer-add-vehicle-balanced-layout-20261210`. Full-width RC search, fetched model name inside image top-left, artwork centered in a right-column-height-driven panel, two renumbered timeline links (ownership form retained), equal desktop specification/compliance cards with three-column fields and responsive stacking. Existing five compliance dates retained (no invented sixth field). RC lookup, account scope, validation, all form fields and save RPC unchanged. CI and authenticated visual QA pending; no merge, deployment or DB changes authorized.

- **2026-12-10 — Customer Web Add Vehicle unified card:** IMPLEMENTED on `ui/customer-add-vehicle-unified-card-20261210`. One bordered white outer surface now contains the existing Vehicle Onboarding heading, RC lookup, dynamic vehicle image, progress links, all three form groups and Cancel/Save Vehicle actions. Inner three section groups use subtle inset styling, keep responsive grids and dark theme. All names, input types, client RC fetch behavior, secure account scope, server RPC and original action controls preserved. Updated customer web compact-hero regression. CI and authenticated visual QA pending. No production deployment authorized.

- **2026-12-09 — Customer Web Add Policy balanced four-row cards:** IMPLEMENTED on `ui/customer-web-add-policy-four-row-cards-20261209`. Render four read-only vehicle field rows with inline icons; move required Product Type beside optional IDV on row three of four insurance form rows, retain insurer/policy number and dates, place optional Premium on row four. Stretch cards to equal height at desktop widths; maintain responsive stacking and the existing manufacturer/insurer catalog logos with semantic fallbacks. Let Policy Copy upload fill only the four-row form height without extra bottom whitespace. Preserve fields, form names, account scope, file validation, server save, and database contracts; no migration or production deployment authorized. CI and visual QA pending.

- **2026-12-09 — PR #5747 merge synchronization:** previous Web Portal CI 48294130770 passed. Reconcile latest main while retaining all four Add Policy source/regression blobs, both documentation histories and Add Vehicle refinements. Fresh synchronized CI required before approved merge; authenticated visual QA pending. Production deployment not authorized.

- **2026-12-09 — Customer Web Add Policy floating vehicle dropdown / compact copy upload:** IMPLEMENTED on `ui/customer-web-add-policy-compact-upload-portal-picker-20261209`. Vehicle results now use an anchored fixed viewport portal outside the hero/other cards, with bounded height, scroll/resize repositioning, keyboard focus and outside-dismiss; existing scoped search/blocked choices/submitted native select retained. Policy copy dropzone min-height 142→104px with tighter padding and 24px icon, original drag/drop/click/5 MB validations intact. Reference regression extended. Web CI and authenticated desktop/mobile visual QA UNVERIFIED; no merge, production deployment or database changes authorized.

- **2026-12-09 — Customer Fraud Protection hero scroll:** IMPLEMENTED on `fix/customer-fraud-hero-scroll-20261209`; narrowly opt the Fraud Protection route out of the default first-child pinned slot in the effective Customer Screen splitter so the existing navy "Stay protected" banner scrolls in the same ScrollView as all five safety tips, report/support/legal actions, and disclaimer. Top INSUREIT header and bottom customer tabs remain fixed; original banner styling, copy, navigation, auth, business data and other routes preserved. Added canonical mobile CI regression; CI and installed Android/iOS visual verification PENDING. No merge, OTA, native build or migration authorized.

- **2026-12-09 — Customer Web Add Vehicle top-aligned hero:** branch `ui/customer-add-vehicle-hero-top-align-20261209` aligns the RC lookup and dynamic vehicle artwork to the top of their shared hero row directly beneath Vehicle Onboarding, trims redundant hero/image vertical space and moves the fetched make/model label above the image aligned left. Search, lookup, image fallback, vehicle data/save and responsive forms unchanged. Extends canonical web compact hero regression; CI and authenticated browser visual QA pending, no merge/deploy authorized.

- **2026-12-09 — Customer App Support remove chevrons and WhatsApp:** IMPLEMENTED on `ui/customer-support-remove-arrows-whatsapp-20261209`; remove right-arrow glyphs from policy assistance, all four quick-help tiles, live enquiry and legacy ticket cards, plus unused quick-chevron styling. Remove only WhatsApp action from urgent assistance; keep dialer Call, all Pressable navigation, customer scope, data and backend unchanged. Added mobile source regression. CI and installed-device QA UNVERIFIED; no merge/OTA/native build without approval.

- **2026-12-09 — PR #5742 merge synchronization:** previous Web Portal CI 48280978436 passed; synchronize latest main while preserving all five Add Vehicle source and regression blobs and both documentation histories. Fresh synchronized CI required before approved merge; authenticated visual QA pending. Production deployment not authorized.

- **2026-12-09 — Add Vehicle PR #5742 regression repair:** CI run 48278950367 failed at Customer Web foundation isolation because the legacy assertion required the superseded blue RC search background. Update the assertion to approved white, retain/strengthen border and keyboard focus checks and verify navy Fetch RC button; no UI or runtime changes. Fresh CI and authenticated visual QA pending; no merge or deployment authorized.

- **2026-12-09 — Customer Web Add Vehicle clean mint layout (PR only):** remove ADD VEHICLE eyebrow, align Vehicle Onboarding and Back in a shared responsive header row, remove hero gradient/decorative shapes, white RC search card in light theme (existing dark theme retained), keep navy Fetch RC button and all lookup/prefill/artwork behavior. Remove read-only Customer display and bottom Compliance & Permit note only; preserve hidden account, authorized save and all registration/specification/permit inputs. Reference-inspired mint/teal ownership card and active step, purple/blue cards unchanged; save button unchanged. Existing compact-hero regression extended; fresh CI and authenticated visual QA pending. No DB changes, merge or production publish without approval.

- **2026-12-09 — Policy Intake Review right-aligned dual status (PR #5739):** IMPLEMENTED on same branch: two adjacent compact far-right pills display workflow status (e.g. In review) and actual OCR status (Fetched Policy & Vehicle Details only when completed; queued, processing and error remain distinct). Preserve submission line, permissions and review logic. Regression aligned with submitted-by text. CI pending; no deployment.

- **2026-12-09 — Policy Intake Review submitted-by line (PR #5739):** IMPLEMENTED on same branch; slim header now shows actual submitted-by display name and full local IST date/time to seconds (e.g. Submitted by PAYAL KUMARI · 2/12/2026, 11:38:24 am) instead of date-only, preserving state badges and live workflow indicators. No data or workflow changes; CI/visual QA pending.

- **2026-12-09 — Policy Intake Review slim header follow-up (PR #5739):** IMPLEMENTED on same branch; Insurance Record document icon/PIR, inline date/calendar and status, shield and live fetching pill arranged compactly in a single desktop row with mobile wrapping. No data, authorization, OCR, action or workflow changes; CI and visual verification pending.

- **2026-12-09 — Operations Policy Intake Review revised reference layout:** IMPLEMENTED on PR #5739; full-width Insurance Record navy hero with actual submission date and live status, three independent Customer/Lead Source/Intermediary cards, Advance Note, numbered default-open collapsible sections with blue/mint/violet accents, centered state-aware loading placeholders, and compact right-side Policy Copy and Review Status cards. Existing source data, original document button, role gates, duplicate handling, action permissions, AI workbench, rejection/onboarding unchanged. UI-only; CI and authenticated responsive QA pending. No deployment or database change.

- **2026-12-09 — Customer Web Vehicles save success popup (PR #5734):** IMPLEMENTED on `ui/customer-vehicle-added-success-dialog-20261209`; replace the `added=1` inline banner with a compact centered green-check success dialog, purple OK, 1000ms auto-dismiss and one-time flag consumption while retaining account/query parameters. Preserve save and Vehicles register; no database changes. Merged-base Web CI and authenticated production visual QA pending; publish only after successful gate.

- **2026-12-09 — Customer native Add Vehicle heading and scrolling artwork:** IMPLEMENTED on `ui/customer-add-vehicle-scrollable-artwork-20261209`; first child is the accessible Add Vehicle heading with compact Customer header spacing, so the effective Customer wrapper pins only the heading and scrolls the transparent vehicle image with the form. Existing image lookup, RC fetch, validation, save, navigation and keyboard configuration unchanged. Mobile regressions updated; CI and device visual QA UNVERIFIED. No merge, OTA, native build or migration authorized.

- **2026-12-09 — PR #5736 merge synchronization:** prior Web Portal CI passed; reconciled current main with the existing Add Policy branch, retaining both documentation histories and the identical reference JPEG. All four Add Policy source/regression blobs preserved unchanged. Fresh merged-base CI and authenticated visual QA pending; no merge/deployment authorized.

- **2026-12-09 — Customer Web Add Policy reference JPEG / compact banner (PR #5736 follow-up):** use existing main-branch `bannervehicle.jpeg` Git blob as page-scoped background; remove generated diagonal and separate clipboard SVG layer; place fitted dynamic/default vehicle immediately left of embedded shield on desktop, with responsive positioning. Reduce hero to 190px and compact page/card/field spacing; remove only standalone external-policy explanatory footer. Preserve existing PR mint accents, product placement, authorized save, vehicle scope, active-policy checks and upload. Source regression updated; CI and authenticated desktop/mobile visual QA pending. No database changes, merge or deployment authorized.

- **2026-12-09 — Customer Web Add Policy compact mint refinement (PR only):** remove inner vehicle search input border/shadow with scoped override and retain outer focus ring; decorative red/pink progress and vehicle accents changed to mint/teal, blue hero unchanged. Transparent Vehicle/Insurance/Upload heading strips, existing icons/logos preserved; remove only duplicate read-only Customer and Registration number fields. Place canonical Policy Type above Upload in right insurance column aligned with Insurer and Policy Number on desktop; responsive stacking retained. No changes to server validation, ownership, product values, upload, artwork or save. CI and authenticated browser QA pending; merge/deploy only with approval.

- **2026-12-09 — Customer native Support, Help & FAQs and ticket/report compact headers:** IMPLEMENTED on `ui/customer-support-heading-compact-20261209`; four rendered screens reuse existing 8dp Customer Register header gap and 6dp heading-to-content margin, remove page-heading subtitles without changing title typography. Report a Problem preserves password/OTP/PIN/pattern and attachment safety guidance near the upload control. Shared Screen, form workflow, tickets, FAQ search, navigation, backend and permissions unchanged. New mobile CI regression; CI/device visual QA UNVERIFIED. No merge/OTA/native build/migration without approval.

- **2026-12-09 — Customer Web Add Policy blue reference redesign (PR only):** blue 220px hero, compact vertical 290px searchable account-scoped vehicle selector inside the save form (no Fetch RC), enlarged 58%/95% dynamic fitted model artwork with new blue clipboard/shield SVG, read-only actual vehicle/customer detail card, lavender Insurance Details with nested upload panel, compact product/date/optional amounts. Existing authorized save, active-policy block, upload, account scope and product values preserved; duplicate Coverage Plan tiles removed, canonical product select retained. Original reference image not reused as exact background; CSS/SVG approximation. CI and authenticated browser QA pending; no merge/deploy without approval.

- **2026-12-09 — Customer Add Policy Policy Type floating menu:** IMPLEMENTED on `fix/customer-add-policy-type-dropdown-overlay-20261209`: absolutely position product choices immediately below the original selector, elevate active selector row above Policy Validity, keep subsequent inputs fixed in normal layout; original vehicle-specific choices, selection/close and save logic untouched. Existing Add Policy regression extended. CI and real-device overlay/touch verification UNVERIFIED; no merge/OTA/native build authorized.

- **2026-12-09 — Customer Web Add Vehicle compact hero:** IMPLEMENTED on `ui/customer-web-add-vehicle-compact-hero-20261209`; remove main heading description and three benefit cards, reduce heading to 22–30px, scope compact Fetch RC horizontal padding to Add Vehicle, reduce hero and artwork height/top spacing while retaining model-specific and fallback images. RC request, prefill, validation, account scope, save and form cards unchanged. Source regression added to Verify web portal; CI and authenticated visual QA UNVERIFIED. No merge/deploy or database changes.

- **2026-12-08 — Customer Profile section artwork:** branch `ui/customer-profile-3d-section-artwork-20261208` replaces only Device Security and Help & Support heading glyphs with bundled PNGs at 27dp in the existing 32dp slot. Device uses newly drawn transparent shaded shield/lock; Help uses byte-identical existing web `customer-3d-icons/help_and_support.png`. Existing row icons, layout and behavior unchanged. Regression assertions cover image usage and PNG signatures. CI/device QA pending; no merge/OTA without approval.

- **2026-12-08 — Daily Report policy edit field labels:** IMPLEMENTED on `fix/daily-report-policy-edit-field-labels-20261208`; correct escaped hidden-value suffix parser and derive report label allowlist from canonical policy audit fields; show all recognized names (up to writer's 30-entry limit), never raw values. Production read-only investigation confirmed existing audit entries retained; no backfill, database, permission or editing workflow changes. Executable regression added; CI and authenticated live verification pending.

- **2026-12-08 — All endorsed policy display copies:** supersedes latest-only copy-management restriction on explicit user instruction. Original, every numbered endorsement, policy history/detail and existing-history processing views use shared delete/replace controls for already authorized editors. Delete hides active display; replacement creates append-only revision; historical snapshots and source files unchanged. PDF replacements up to 15 MB; no changes to normal policy editing or role permissions. First-ever unbooked intake source/original workflow remains separate. Production migration applied and verified as `20261208121616`; monotonic revision ordering fix included; fresh merged-base CI required before merge/deployment.

- **2026-12-08 — Customer Exchange search navy header and Home tabs:** IMPLEMENTED on `ui/customer-exchange-search-navy-home-tabs-20261208`: navy #071D49 safe area/header, white back/filter icons and title, existing customer-context Home tab catalogue via in-flow UniversalBottomTabs (already navy); keyboard hide guard, compare bar above tabs and unchanged search/listing/filter/favourite/sort actions. Existing Home catalogue has no Exchange tab; no new global tab added. Active Exchange regression extended. CI and installed iOS/Android QA pending; no API/DB/native config, merge or OTA.

- **2026-12-08 — Customer Exchange marketplace header refinement:** IMPLEMENTED on `ui/customer-exchange-heading-vehicle-style-20261208`: add “Buy, sell and exchange vehicles” secondary text with Vehicles slate typography, top-align heading and navy Sell Commercial Vehicle action with 8px radius, 40px minimum height, 13px padding, bounded width and existing icons/callback. Other Exchange content and logic unchanged; regression extended. CI and device visual QA UNVERIFIED; no merge or OTA without approval.

- **2026-12-08 — Customer Web Add Policy banner artwork:** IMPLEMENTED on `ui/customer-web-add-policy-banner-artwork-20261208`: use uploaded `BANNERCA2.jpeg` as CSS background, remove old SVG layer, top-align copy with 52px maximum heading, enlarge selected model/fallback frame to 45% width and 95% height on desktop; responsive mobile sizing retained. Existing policy form, account-scoped image lookup and save logic unchanged. Source regression extended; CI and authenticated visual QA UNVERIFIED; no merge/deployment or DB changes.

- **2026-12-08 — Customer Profile compact security/support cards:** IMPLEMENTED on `ui/customer-profile-compact-section-cards-20261208`; Device Security and Help & Support headings and relevant shield/headset vector icons inside matching Account & Privacy cards; 19dp navy row glyphs, 27dp transparent icon slots, 48dp minimum rows, compact update card. Embedded Help menu opt-in only; existing security toggles, pattern, support, feedback and update handlers preserved. Existing mobile regression extended; CI and installed-device QA pending. No DB/native changes or merge/OTA without approval.

- **2026-12-08 — Customer Exchange Sell selected vehicle artwork:** IMPLEMENTED on `fix/customer-exchange-selected-vehicle-artwork-20261208`: shared Details/Photos/Review summary now uses existing authenticated CustomerVehicleArtwork with selected account and vehicle IDs, category artwork fallback, compact 82×52 contain frame; identity, tick, banner and seller workflow unchanged. Existing Exchange regression extended; CI and installed-device QA UNVERIFIED; no merge/OTA/native build or DB change.

- **2026-12-08 — Customer Web Add Policy dynamic hero refinement:** IMPLEMENTED on `ui/customer-web-add-policy-dynamic-hero-20261208`: remove separate Back row, place Back inside 210px hero, full-width three-stage navigation, remove embedded generic car, reuse Add Vehicle default and scoped model preview endpoint with keyed fallback; manufacturer and insurer header logos use canonical resolvers. Four-card layout, compact coverage, original server action and validations retained. CI and authenticated visual QA pending; no migration, merge or deployment.

- **2026-12-08 — Individual Customer KYC header, left-alignment and tabs:** **IMPLEMENTED on branch** `ui/customer-individual-kyc-navy-header-tabs-left-align-20261208` (PR pending). `apps/mobile-app/app/customer/kyc/individual.tsx` now shows navy status/header with inverse white INSUREIT brand grouped to the left of the header and white Back arrow; all numbered section headings and subtitles align left. Reuses five-tab in-flow Customer `UniversalBottomTabs` below existing fixed Review & Submit footer, with shared keyboard-hide behavior. Existing KYC validation, OTP/session, uploads, submission and modal unchanged; Corporate/Group/Dealership untouched. No DB/native config changes. CI and Android/iOS device visual QA pending; no merge or OTA without separate approval.

- **2026-12-08 — Customer Web Add Policy reference redesign:** IMPLEMENTED on feature branch `ui/customer-web-add-policy-reference-20261208`: pastel illustrated hero (local SVG approximation), section anchors, four-card responsive layout, vehicle number only, existing product values synchronized with three coverage choices, optional amounts and drag/drop policy copy. Existing save action, account scope, active-policy guard, RPC and server upload validation retained. CI and authenticated visual QA UNVERIFIED; no migration, merge or deployment. Compact coverage follow-up: descriptions and radio marks removed, 18px centered icons and 11px labels, 61px option body target, desktop coverage-only stretch for alignment; Vehicle Information unchanged. Exact browser height and responsive visual QA pending. Fixed CI script location under apps/web-portal/scripts after MODULE_NOT_FOUND; reconciled latest main without overwriting unrelated ledger entries.

- **2026-12-08 — Customer My Exchange banner contrast:** IMPLEMENTED on `fix/customer-my-exchange-banner-contrast-20261208`: white title, off-white subtitle and light lavender benefits with subtle dark text shadow over unchanged activity artwork; keep badge, dimensions, typography, navigation and transaction logic unchanged. Existing Exchange regression extended. CI and installed-device visual QA UNVERIFIED; no merge/OTA authorized.

- **2026-12-08 — Customer Pay Challan navy header and bottom tabs:** **IMPLEMENTED on branch** `ui/customer-challan-navy-header-tabs-20261208` (PR pending). Align `e-challan.tsx` with the Customer Get Insurance Quote layout: navy safe-area/status/header, white inverse BrandLogo and Back icon, existing in-flow `UniversalBottomTabs` for signed-in customers only. Tabs hide via shared keyboard listener and do not obscure the submit button. Guest OTP/login/signup, registered vehicles, challan/reference input, consent, request submission and success flow unchanged. No schema/backend/native changes. CI and device visual verification pending; do not merge or publish without separate authorization.

- **2026-12-08 — Customer Get Insurance Quote navy header and bottom tabs:** **IMPLEMENTED on branch** `ui/customer-quote-navy-header-tabs-20261208` (PR pending). Screen uses navy safe-area/status/header, white inverse BrandLogo and white Back icon; existing shared Customer five-tab `UniversalBottomTabs` mounts in-flow only when signed in (keyboard hides it); guest quote/login/signup remain without tabs. Quote form, validation, consent, OTP, submission and support navigation unchanged. No native dependency, schema or backend change. CI and Android/iOS visual QA **UNVERIFIED**; no merge or Expo OTA without approval.

## 2026-12-08 — Customer Exchange Sell reference redesign

**2026-12-08 — Customer App Exchange Sell reference redesign (branch-only):** compact navy/orange Sell tabs (Sell only), responsive truck hero using existing bundled category artwork, four-step horizontal progress, compact fleet cards using existing authenticated CustomerVehicleArtwork with selected account and vehicle IDs, real active-listing lock and functional local All/Available/Listed filter. Preserve draft, photo, review, Add Vehicle, refresh and submission contracts; no schema/API/native changes. Reference-specific standalone photo unavailable, and promotional copy avoids unsupported buyer/value guarantees. Mobile CI and installed iOS/Android visual/authenticated QA UNVERIFIED; no merge/OTA/native build without approval.

- **2026-12-08 — Customer Profile Feedback and typography:** **IMPLEMENTED on feature branch** `fix/customer-profile-feedback-typography-20261208` (PR #5686). Feedback moves immediately below Privacy & Legal Center in the existing Account & Privacy card using its ActionRow and existing settings-owned popup handler; remove standalone ACCOUNT section. Shared canonical row/heading typography covers Device Security, Help & Support (Profile-only opt-in), updates and sign-out (retains red); subtitles, modal styles and all actions preserved. Document & KYC upload button now has a transparent background and navy glyph, retaining its 44×44 touch target and existing upload dialog. No database/native changes. Prior CI passed before the upload-icon amendment; amended CI and Android/iOS visual QA **UNVERIFIED**; no merge or OTA without approval.

- **2026-12-07 — Customer Add Vehicle compact hero and catalog logos:** remove MY VEHICLES eyebrow, use existing customer-register spacing, center hero, increase artwork to 54%/116dp contain, reduce banner padding. Model-only preview opt-in suppresses fallback during RC lookup and when model identity exists; existing authenticated request/retry retained, disabled stale RC image stays hidden. Optional selectedLogo on shared selector defaults to legacy icon for existing callers; Add Vehicle manufacturer and insurer options use native catalog and section headers retain logos; fetched insurer input masking unchanged. Extend existing mobile preview regression; align the error-popup regression with customer-register spacing while retaining aware keyboard mode. No RC API, save, keyboard, native config, DB, merge or OTA changes. Device visual checks and CI pending.

- **2026-12-07 — Customer Settings cleanup:** IMPLEMENTED on `fix/customer-settings-remove-support-info-20261207`: hide Customer Support only in Settings, remove App Information display, retain other support actions, manual/automatic updates, feedback version metadata, security and navigation. Updated existing Settings regression contracts. CI and installed-device QA UNVERIFIED; no merge or OTA authorized.

## 2026-12-07 — Customer Exchange banner artwork alignment

- **2026-12-07 — Customer Exchange banner artwork alignment:** replace edge-only absolute cover image with explicit 100% width/height absolute image using contain in shared IntentCard. Preserve 16:9 card, original four local JPEGs, copy overlay, carousel gestures/cycling and all other UI. Regression added to existing Exchange contract. Native visual QA pending; no backend/native dependencies changed.

- **2026-12-07 — Customer native Mahindra manufacturer logo:** branch `fix/customer-mahindra-native-logo-20261207` copies the existing Partner Mahindra PNG blob into the Customer asset catalog and registers `mahindra` in the native resolver; preserves existing aliases and web SVG mapping. Restores Add Policy vehicle selector and other native resolver consumers without changing vehicle data, layout, permissions or booking. Regression checks native mapping, PNG identity and existing SVG route; wired into Verify mobile app. CI and device QA pending; no native build, merge or OTA without separate approval.

## 2026-12-07 — Customer Exchange reference banners

- **2026-12-07 — Customer Exchange reference banners:** bundle original supplied 16:9 artwork from commit 160aa70 (cpc2 Buy, cpc Sell, cpc3 My Exchange, cc Check Value) as local JPEGs, overlay white copy and circular arrow, preserve carousel and callbacks, tighten heading and navy sell button, opt-in bare Save/Share only for Vehicles for you. Original web assets and other actions unchanged. Existing Check Value callback still opens sell flow. Remove visible carousel dots and unused styles; retain automatic cycling and swipe index tracking, reduce Featured Vehicles top margin to 12 dp. CI/device QA pending; no backend/native changes.

- **2026-12-07 — Customer Add Policy cross-platform selector parity (PR #5658 follow-up):** both selectors now opt into the same persistent 48dp input shell on Android/iOS; active search uses matching typography, same row and separate in-flow results. Results are bounded by measured field position, viewport, keyboard boundary and safe area; parent scroll remeasures; explicit close and keyboard-hide/scroll hint for insufficient space. Actual Customer wrapper honors stable mode only on Add Policy, avoids double iOS keyboard adjustment and adds Android scroll room without changing global native pan. Existing selection, blocking and save rules retained. Banner changes retained. Static regression updated; native keyboard pan and real-device parity still require verification. No DB/API/native config/OTA/merge.

- **2026-12-07 — Customer Add Policy header and Android selector positioning:** branch `fix/customer-add-policy-inline-android-20261207` uses tighter Customer header spacing, centered larger title/subtitle and enlarged existing artwork. Both Add Policy selectors opt into Android-only in-flow search and bounded scrollable results, avoiding the detached modal coordinate and keyboard-pan mismatch; iOS and other callers retain existing modal. Only one selector opens at a time; existing eligibility, filtering, booking, dates, copy upload and navigation retained. Static regression updated; CI and physical Android/iOS keyboard/visual verification pending. No DB/API/native configuration changes; no merge or OTA without approval.

## 2026-12-07 — Customer Web Claims dropdown removal

- **2026-12-07 — Customer Web My Claims dropdown removal:** remove the entire status dropdown and status-based register visibility, show all authorized claims by default (ignore legacy filter URLs), search all authorized claims, strip stale filter on search and omit on pagination. Keep existing action badge classification, claim cards, artwork, account scope, tracking, grid/list and start claim. Update active regression contracts. Branch only; CI and visual QA pending.

## 2026-12-07 — Customer Documents & KYC popup

- **2026-12-07 — Customer Documents & KYC popup layout:** set a 380 dp list card capped at 82% screen height, flexible scrolling body sized for three standard rows on normal displays, centered full empty state, remove header cross, retain bottom Close, add sibling outside-tap dismiss target only for list state with busy guard. Keep upload/delete confirmation and document access unchanged. Extend existing CI regression. Branch only; native visual QA and release pending.

## 2026-12-05 — Customer web Policy Register row navigation

- **2026-12-05 — Customer web Policy Register full-row navigation:** replace unreliable table-row pseudo-element overlay with scoped client row click handler, retaining native first-cell Link for keyboard and standard link behavior. Preserve account/source URL, text selection, interactive descendants, hover styling, responsive mobile cards and data scope. Add source regression to existing register segmentation script. Branch only; CI/browser QA and merge/deployment pending.

## 2026-12-05 — Effective Customer register spacing correction

- **2026-12-05 — Effective Customer register header gap correction:** PR #5605 merged and production OTA succeeded, but screenshots still showed the original gap. Babel/TypeScript resolve `@/components/ui` to `customer-aware-ui.tsx`; its independent `topPaddingFor` lacked the `customer-register` case and fell through to 90 dp. Add 66 dp in the effective wrapper, leaving the 58 dp header plus 8 dp gap and preserving all existing spacing presets, sticky/body layout, safe area and screen behavior. Add CI regression for alias, effective spacing and three opt-in routes. Branch only; CI, merge, production OTA and installed-device visual verification pending.

## 2026-12-05 — Customer register header spacing

- **2026-12-05 — Customer Policies/Vehicles/Claims compact header spacing (branch only):** Add an explicit `customer-register` Screen top-spacing option (66 dp including 58 dp fixed customer header, yielding 8 dp content gap plus safe-area offset). Opt in only on the three register screens, leaving loading states, all existing spacing presets, header, cards, actions, search, filters, bottom tabs, data and permissions unchanged. No backend/native/runtime change. CI and device verification pending; no merge or OTA without separate authorization.

## 2026-12-04 — Add Vehicle keyboard CI repair

- **2026-12-04 — PR #5483 CI repair:** correct React Native NativeMethods-to-findNodeHandle TypeScript type boundary using explicit parameter type cast (runtime unchanged); run new keyboard regression under existing mobile CI Add Vehicle popup regression step. Original verification failed typecheck, fresh CI required before merge and production OTA.

## 2026-12-04 — Native Add Vehicle keyboard handling

- **2026-12-04 — Customer native Add Vehicle keyboard visibility:** opt-in `Screen` keyboardLayout=aware moves focused input into visible scroll area after keyboardDidShow, uses native ScrollView keyboard insets on iOS and Android window resize, adds temporary bottom scroll space, allows on-drag dismissal; preserves fixed branded header. Other screens retain previous layout behavior. No changes to RC fetch, form validation, save, or fields. Native iPhone/Android manual QA, CI and merge pending.

## 2026-12-01 — Customer Vehicles dark theme

- **2026-12-01 — Customer Vehicles dark theme:** dedicated Customer-only, Vehicles-only CSS for register panel, card and image frame, readable grid details, filters/search, list headers/rows, controls and status badges. Original images and logos remain unchanged. Light mode and all search/filter/pagination/links untouched. Regression added; CI/merge/deploy/live verification pending.

## 2026-12-01 — Customer Home dark theme

- **2026-12-01 — Customer Home dark theme:** targeted semantic styles for home panels, quick actions, vehicle artwork frames and readable details, alert rows, policy/claim entries, status badges and logo chips. Light theme untouched; opaque uploaded vehicle image pixels remain unchanged and require separate background cleanup. Regression added, CI/merge/deploy/live QA pending.

## 2026-12-01 — Vehicle image background cleanup

- **2026-12-01 — Vehicle artwork white background cleanup (PR branch):** automatic server-side conservative edge-connected uniform-white removal on new image uploads; editor-initiated sequential bulk cleanup of existing active mappings with progress and stop, skip ambiguous/non-white/photos/transparent originals, retain immutable prior storage files, CAS version update, no customer/policy data mutation. Complex photographic backgrounds require separate segmentation/manual upload. CI, merge, deploy and production bulk run pending.

## 2026-12-01 — Hero Splendor PR conflict resolution

- **2026-12-01 — PR #5417 conflict resolution:** integrate Hero Splendor common image family and search aliases with latest main, retaining Bajaj Chetak specific-override logic, vehicle count sorting, delete confirmation and all existing regression assertions. Add original Splendor regression block alongside new main tests. CI/merge/deploy pending.

## 2026-12-01 — Vehicle image delete popup

- **2026-12-01 — Vehicle Image Master delete confirmation:** replace browser window.confirm with centered native alertdialog matching approved gold warning, rounded white panel, dynamic model, divider, Cancel and purple Delete. Cancel/Escape does not delete; explicit confirmation uses unchanged locked PATCH loop and refresh behavior. No API/DB changes or live deletion. CI/merge/deploy/browser QA pending.

## 2026-12-01 — Customer vehicle save popup

- **2026-12-01 — Customer Add Vehicle save error popup:** replace inline save alert with native centered alertdialog, golden icon, white rounded body, short error copy, divider and purple OK. Manual action dispatch prevents automatic form reset on returned errors; repeat errors reopen modal. Existing server save/validation and RC lookup unchanged. Narrow screens may wrap. CI/merge/deploy/browser QA pending.

## 2026-11-30 — Single-row model register

- **2026-11-30 — Explicit single-row model grouping (PR #5405 follow-up):** register now canonicalizes observed rows and merges counts by manufacturer and base model, attaches legacy variant mappings to the same row, and groups recognized legacy-only rows without deleting images. Resolver also tries verified manufacturer display name for aliases. Regression explicitly asserts six Scorpio descriptions produce exactly two rows, image reuse and conflict review. CI/merge/deploy pending.

## 2026-11-30 — Vehicle model family expansion

- **2026-11-30 — Vehicle Image Master family expansion:** explicit Scorpio Classic/N/original families and 100 additional observed/common family entries across multiple manufacturers; preserve distinct models and all stored mappings, no database writes. Read-only observed descriptions reviewed; ambiguous or unrecognized names remain exact. Existing canonical artwork preference and conflict review retained. CI/merge/deploy pending.

## 2026-11-30 — Renewal category selection

- **2026-11-30 — Customer Renewals selected category clarity:** selected card uses light purple fill, strong inset purple outline, subtle shadow and bold purple title; unselected cards remain white. No checkmark or added text, no dimension change; retain existing category toggling, icons, badge counts, search, filters and table. Reduced-motion-aware selection transition. CI/merge/deploy/visual QA pending.

## 2026-11-30 — Customer welcome banner

- **2026-11-30 — Customer welcome banner:** use supplied `public/assets/customerdash.jpeg` as full-cover responsive Home hero background; preserve greeting, subtitle, existing minimum height and rounded corners; remove prior separate art and cyan decorative shape. Added subtle left-side white readability overlay; source JPEG visual content could not be inspected via connector. CI/merge/deploy/visual QA pending.

## 2026-11-30 — Home attention and artwork containment

- **2026-11-30 — Customer Home attention and artwork containment:** fixed-size clipped Home artwork slot with absolute contain fit, shared image/canvas max dimensions, conditional light amber attention card with white rows and count badge, CSS bell ringing every 3 seconds only for nonzero alerts and disabled for reduced motion. Existing card alignment, data and navigation retained. CI/merge/deploy/visual QA pending.

## 2026-11-30 — Customer Home polish

- **2026-11-30 — Customer Home polish and Maxx pickup alias:** policy rows reuse static insurer logos with accessible fallback and no visible insurer name; white stretch-aligned attention panel and centered claims empty state. Explicit BOL MAXX PUP alias resolves to existing active Mahindra bolero pickup artwork, not standalone Maxx. Read-only production catalogue verified; no database edits. CI/merge/deploy/visual QA pending.

## 2026-11-30 — Shared model artwork auto-fit

- **2026-11-30 — Shared model artwork auto-fit:** Customer Exchange Sell, redesigned Home model artwork and Operations Vehicle Image Master preview use a shared display-only canvas renderer to trim near-white/transparent outer margins with protective padding and preserve aspect ratio; uncertain backgrounds/CORS failures keep original. Logos, listing photos, model mappings, uploads and authorization unchanged. **IMPLEMENTED ON BRANCH; CI/merge/deploy/visual QA pending.**

## 2026-11-30 — Exchange Sell uniform artwork

- **2026-11-30 — Customer Exchange Sell uniform artwork:** use responsive full-width 16:9 white image frames, centered uncropped model and fallback artwork, equal grid card heights and bottom-aligned actions; retain existing status, search, filtering, scoped artwork API and selling behavior. No image storage/data/backend changes. **IMPLEMENTED ON BRANCH; CI/merge/deploy/visual QA pending.**

## 2026-11-30 — Vehicle Image Master family coverage

- **2026-11-30 — Vehicle Image Master family coverage:** expand explicit observed-model aliases, including separate Alto, Alto 800, Alto K10 and Wagon R; preserve uploads, exact fallback and ambiguous-image review. Use shared family matching for register and Exchange Sell; no vehicle data edits or migrations. **IMPLEMENTED ON BRANCH; CI/merge/deploy/live QA pending.**

## 2026-11-30 — Customer web manufacturer-only identification

- **2026-11-30 — Customer web manufacturer-only identification:** Home My Vehicles, Vehicle Register Make column and Vehicle Details header render the existing manufacturer mark directly, with initials fallback; preserve vehicle image catalog/API/storage, exchange photos and functional artwork. Exchange Sell is now the explicitly approved model-image location: reuse the customer-scoped artwork API and existing family mapping with category illustration fallback; Buy, Activity and listing details unchanged. Other model images return only at explicitly approved redesigned locations. **IMPLEMENTED ON BRANCH; CI, merge, deployment and authenticated visual verification pending.**

## 2026-10-12 — Customer Web fixed +91 login field + new-customer signup

- Branch: `feature/customer-web-signup-phone-prefix-2026-10-12`.
- Customer Login mobile entry now uses a fixed visible `+91` prefix and a local 10-digit input with placeholder **Enter 10 digit number**; `+91` is no longer embedded in the placeholder.
- Login security semantics remain unchanged: OTP login still uses `shouldCreateUser: false`, so the Login page cannot accidentally create a new authentication user.
- Added `/customer/signup` with the requested new-customer path modeled on the existing Customer App flow: Full name, fixed +91 mobile, optional email, Get OTP, OTP verification, legal acknowledgement, and **Already registered? Login with your mobile number.**
- Signup explicitly uses `shouldCreateUser: true` with customer metadata, then reuses the established production RPCs rather than creating a parallel customer model:
  - `get_existing_customer_accounts_for_signup` to detect matching customer masters by verified mobile;
  - `link_existing_customer_account` when the user selects an existing master;
  - `ensure_customer_signup_profile` for idempotent profile/customer-master setup.
- Successful signup creates the same secure Customer Web server session through `/api/customer/auth/session` and routes to `/customer/home`.
- If the verified mobile already matches one or more customer masters, the page shows an account-selection screen including customer code, city/state and vehicle/policy/claim counts; this preserves existing business data and avoids duplicate empty customer masters.
- Added shared `CustomerPhoneField` for login/signup country-code presentation and `customer-web-auth-entry-regression.mjs` to canonical web CI.
- No database/schema/RLS migration is required because the signup/linking RPCs already exist in production.
- **IMPLEMENTED; PR/CI/MERGE/DEPLOYMENT PENDING.**

---

## 2026-10-12 — Collapsed sidebar direct-link cleanup

- Branch: `fix/collapsed-sidebar-direct-links-2026-10-12`.
- Exact cause: collapsed CSS covered Dashboard and expandable workspace buttons, but not direct workspace links nested as `nav > div > a`; therefore **Service Enquiries** kept its text visible outside the 64px rail.
- **Settings** had a separate mismatch: its label span did not carry the `flex-1` class used by the existing collapsed text-hiding selector.
- Fix extends the collapsed direct-link selectors for sizing, hover, icon tile, text hiding and trailing-icon handling; Settings label now participates in the existing hide rule.
- Existing `data-sidebar-label` tooltips remain intact for both Service Enquiries and Settings.
- Added `collapsed-sidebar-direct-links-regression.mjs` to canonical web CI.
- Frontend CSS/markup only; no routing, permission, sidebar state, database, schema, RLS, or business-logic change.
- **IMPLEMENTED; PR/CI/MERGE/DEPLOYMENT PENDING.**

---

## 2026-10-10 — Nikhil Awadhwal commercial dashboard parity

- Account: employee code `6666`, profile `8c4ec4a2-d940-4394-b484-698e9ab70a69`, role `it_super_user`.
- Nikhil already had the same core effective permission role and organization-wide scope as Nishant Mishra and Ragini Gupta.
- Exact cause of the visible dashboard mismatch: commercial visibility is controlled by an additional hard-coded server-side allowlist in `apps/web-portal/lib/policy-commercial-access.ts`, separate from the normal role/capability system. Nishant and Ragini were present; Nikhil was not.
- Because `canAccessPolicyCommercials(profile)` returned false, the dashboard suppressed both the **Commercial operations** card and the **Commercial review** item inside **Needs attention**, even though Nikhil was an active IT Super User.
- Fix adds Nikhil's profile ID to the approved commercial profile allowlist. No employment metadata, general permissions, customer/vehicle/policy scope, database records, schema or RLS are changed.
- Added `it-super-user-commercial-dashboard-parity-regression.mjs` to canonical web CI to keep Nishant, Ragini and Nikhil aligned for commercial dashboard visibility.
- **IMPLEMENTED; PR/CI/MERGE/DEPLOYMENT PENDING.**

---

## 2026-10-09 — Customer App HDFC ERGO policy-card logo visibility fix v2

- Branch: `fix/customer-hdfc-ergo-logo-visibility-v2`.
- Production insurer rows for `HDFC ERGO` / `HDFC ERGO General Insurance Company Limited` currently have `logo_path = null`; the red logo visible in Insurance Company Master is the website built-in fallback, not an uploaded managed-logo object.
- The first Customer fix copied the Partner HDFC asset, but that asset is white `HDFC ERGO` text on transparency. Because Customer policy cards render logos on a white tile, the image loaded successfully but appeared blank; `Image.onError` could not help because no load error occurred.
- Customer App `assets/catalog/insurers/hdfc-ergo.png` now uses the exact website asset `apps/web-portal/public/assets/insurers/hdfc-ergo.png`, which has the visible red background.
- Existing `HDFC ERGO -> hdfcergo` resolver mapping stays unchanged.
- Existing runtime `Image.onError` fallback remains in place for genuine asset-load failures.
- `customer-catalog-logo-regression.mjs` now locks Customer HDFC to the website HDFC asset bytes so a transparent/invisible variant cannot silently return.
- JavaScript/assets-only Customer App change. **NO APK/AAB CREATED OR AUTHORIZED.**
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/PRODUCTION OTA/INSTALLED-DEVICE VERIFICATION PENDING.**
---

## 2026-10-09 — Customer Individual KYC filesystem-safe document reader

- Branch: `fix/customer-kyc-filesystem-document-reader-2026-10-09`.
- Exact failure addressed: Individual KYC previously read Android picker URIs with `fetch(file.uri)`; the global fallback converted local `file://` / `content://` reads to React Native XHR, which can fail with `Local document could not be read` before Supabase Storage is reached.
- Individual KYC now keeps `DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true })`, then immediately wraps the returned picker asset with Expo FileSystem `File`, copies it into a dedicated app cache directory, verifies non-empty readable bytes, and only then marks the document as selected.
- Submission reads the prepared cache file through Expo FileSystem `File.bytes()`; it no longer uses network `fetch()` for local document URIs. Successful uploads clean the prepared cache file; failed uploads retain it for retry.
- User-facing errors now identify whether the selected document could not be prepared/read and ask the user to choose it again, instead of surfacing the low-level XHR message.
- Added `customer-kyc-document-reader-regression.mjs` and wired it into `Verify mobile app`.
- Dependency is intentionally pinned to `expo-file-system@19.0.23` to match the Customer 0.3.0/versionCode 9 native baseline evidence. The source/lockfile used for the canonical 0.3.0 baseline already contained `node_modules/expo/node_modules/expo-file-system@19.0.23`, so the required native Expo module belongs to that installed native era; no new native capability is being introduced.
- **NO APK/AAB BUILD IS AUTHORIZED OR CREATED.**
- **IMPLEMENTED ON BRANCH; lockfile synchronization / CI / merge / OTA pending.**

---

## 2026-10-08 — Customer Web claim/create/9-stage parity implementation (PR #2970)

- Branch: `feature/customer-web-start-claim-phase1-2026-10-08`; draft PR #2970; **implemented on branch, NOT MERGED, NOT DEPLOYED, RUNTIME UNVERIFIED**.
- Customer-only protected routes: `/customer/start-claim`, `/customer/add-vehicle`, `/customer/add-policy`, `/customer/spot-intimation`, `/customer/claims/[id]/stage/[stage]`.
- Vehicle creation uses `create_customer_vehicle_v2` via authenticated Customer RPC with customer-account validation; RC lookup reuses the existing authenticated `/api/customer/rc-lookup` AuthBridge route.
- External policy creation uses existing `create_customer_external_policy` RPC, class-aware product selection, active-policy prevention, 5 MB copy upload and customer document metadata.
- Internal managed claim creation prepares a Draft then Spot Intimation advances to `Initial Documents Pending`; external self-tracked claim uses `ensure_self_managed_external_claim_draft` and `finalize_self_managed_external_claim_draft`. No Operations-owned status is editable by later stage forms.
- Nine-stage customer drilldowns use `INTERNAL_JOURNEY_STAGES`; permitted external self-managed updates use `save_self_managed_milestone` or mobile-matched direct customer milestone upsert for Spot Status/Vehicle Delivery. Stage date, sequencing, role, and ownership validation are enforced.
- Customer evidence upload to `claim-documents` and `claim_documents` has format/size checks and storage cleanup; no verified document deletion.
- Exact mobile Start Claim hero/footer and 9 stage icons copied from original blobs; web catalog manufacturer/insurer logos reused.
- Known gaps to verify before considering release: complete UI parity and all mobile form details, internal/external real-account end-to-end tests, RC errors/registration edge cases, upload RLS/runtime behavior, and customer authorization regressions. GitHub verification must pass latest head. No APK/AAB.
- Detailed continuity: `docs/CUSTOMER_WEB_START_CLAIM_IMPLEMENTATION_2026_10_08.md`.

---

## 2026-10-07 — Life/Health issued-policy PayIn/Payout edit popup parity

- Branch: `ui/life-health-edit-commercial-modals-v2-2026-10-07`.
- Scope: Life/Health issued-policy Edit UI only.
- Root cause: onboarding uses dedicated modal editors for Projected Insurer Pay-in and Partner Payout, while issued-policy Edit had a separate inline `Edit / Done` expansion inside the summary rail.
- Fix: the Edit screen now keeps a compact Payin–Payout summary and opens onboarding-matched modal popups for Insurer Pay-in and Partner Payout.
- Modal behavior matches onboarding: Net Premium % / Fixed Amount basis, insurer scheme/incentive, calculated base/total pay-in, TDS @ 10%, Pay-in after TDS, total agreed payout, projected retention, explanatory copy, Escape/close handling and `Save & Close`.
- Existing Life/Health commercial state is still submitted only by the normal `Save Policy Changes` flow through the existing issued-policy edit server action; no independent database write is introduced by closing a popup.
- Existing TDS/retention formula is unchanged: retention = Pay-in after 10% TDS − Partner Payout.
- Canonical Life/Health regression updated so the old inline editor cannot silently return.
- No schema, RLS, permissions, APIs, Motor/Non-Motor edit behavior, onboarding persistence, or mobile runtime change.
- **IMPLEMENTED; PR/CI/MERGE/DEPLOYMENT PENDING.**

---

## 2026-10-07 — Partner Policy Intake Details compact identity redesign

- Release branch: `release/partner-policy-intake-detail-redesign-2026-10-07`, reconciled from approved PR #2936 onto latest `main`.
- Partner App → Policy Intake Details uses a simple `Policy Intake` page title; intake number is the primary summary identity.
- Status summary uses OCR insurer logo with fallback, semantic red/green/orange status badge, timestamp, and preserved four-step progress.
- Extracted Policy details carries insurer identity; Vehicle details uses reusable manufacturer identity with catalog fallback.
- Replacement upload, OCR/manual review, Operations attention, final-policy navigation, API/backend behavior remain unchanged.
- Phase 5 and visual-system regression contracts were updated only where they still asserted the intentionally removed legacy artwork/text.
- No schema/RLS/API/native dependency/runtime change. **No APK/AAB created.**
- Replacement PR #2941 passed **Verify Partner app #591** and **Verify web portal #5610**, then merged as `04a73f7a8d67d6436279b20fadaa4e91e986a524`.
- Original PR #2936 is superseded by that current-main reconciliation and must not be merged separately.
- Production OTA release PR #2946 passed **Verify Partner app #593** and **Verify web portal #5618**, then merged as `58723c96d0d6b5ad9bf72bd93e8b0539a7aa05c6`.
- **Publish Partner production OTA #91** completed successfully from current `main` to channel `production`, runtime `0.2.0`.
- Original PR #2936 was closed as superseded after the reconciled replacement/release path completed, preventing a stale duplicate merge.
- **MERGED + OTA PUBLISHED; installed-device verification pending. No APK/AAB created.**

---

## 2026-10-07 — Partner App Policy Details professional icon system

- Branch: `ui/partner-policy-detail-professional-icons-2026-10-07`.
- Partner App → Policy Details now replaces the remaining generic raw Ionicons across the page with a dedicated professional semantic icon system aligned with the newer Business/Profile visual language.
- Covered surfaces: Policy Period, Quick Actions header, Policy Document, Renew Policy, Raise Claim, Customer Details, Policy Overview header, Category, Product, Business Type, Issuance Date, Insurer, IDV, Premium header, Premium breakup, Customer & Vehicle header, Commercial Attribution header, and Sales ownership.
- Quick Actions retain their existing blue/green/orange/purple semantic card backgrounds while using matching professional icon tiles; overview/detail icons use compact neutral/brand treatments.
- Existing insurer/manufacturer/customer artwork, policy data, premium calculations, renewal/claim/customer navigation, permissions and backend calls remain unchanged.
- Added visual regression coverage in `verify-visual-system-completion.mjs`.
- No database/schema/RLS/native dependency change. **No APK/AAB created.**
- PR #2933 passed **Verify Partner app #586** and **Verify web portal #5601**, then merged as `0e984e0ce63bea6ea92afa8ce483cf95fe0fbb1e`.
- Production OTA release PR #2934 passed **Verify Partner app #587** and **Verify web portal #5602**, then merged as `bd3ce03545077dedbc33e351377c19b9d1072507`.
- **Publish Partner production OTA #90** completed successfully from current `main` to channel `production`, runtime `0.2.0`.
- **MERGED + OTA PUBLISHED; installed-device verification pending. No APK/AAB created.**

---

## 2026-10-07 — Firebase OTP tester reCAPTCHA CSP fix

- Cloudflare runtime evidence showed the same-origin Firebase SDK proxy was working, but the portal CSP blocked `https://www.google.com/recaptcha/api.js` because global `script-src` was limited to `'self' 'unsafe-inline'` in production.
- A route-specific CSP is added only for `/firebase-otp-test/:path*`, allowing Google reCAPTCHA / Firebase Auth dependencies: Google, gstatic, recaptcha.net, Firebase authDomain iframe, Identity Toolkit and Secure Token endpoints.
- Global INSUREIT CSP remains unchanged for all normal portal routes.
- The tester's `RecaptchaVerifier` lifecycle now uses one ref and clears at most once per replacement/unmount, avoiding the secondary Firebase `auth/internal-error` caused by duplicate cleanup after CSP failure.
- No Supabase/customer/profile/session integration, schema/RLS change, Customer App/native change, OTA, APK or AAB.
- PR #2931 merged as `04d2c70440d307f6085851335b04c240aaf287f4` after `Verify web portal` run #5599 passed all regressions, typecheck, lint and production build.
- **MERGED; CLOUDFLARE RUNTIME RETEST PENDING.**

---

## 2026-10-07 — Partner App Profile/More professional menu icons

- Branch: `ui/partner-profile-professional-icons-2026-10-07`.
- Partner App → Profile/More page replaces the mixed legacy menu artwork with one professional icon system that matches the Business Overview KPI visual language.
- All menu rows are covered: Search all business, Policy Intake, Renewals, Customers, Your Week, My Impact, My Journey, Activity, 60-Second Learn, Recognition, INSUREIT Stories, Profile & registration, Support, Settings & app info.
- Icons use a consistent soft-blue tile, branded blue glyph, subtle highlight, border, depth, and compact semantic badge. Each row keeps its existing label, helper text, route and accessibility label.
- Existing profile hero, identity card, section structure, permissions, navigation, session behavior and backend calls are unchanged.
- Added visual regression guards in `verify-visual-system-completion.mjs`.
- No database/schema/RLS/native dependency change. **No APK/AAB created.**
- Initial Partner visual regression guard failed because the hyphenated `policy-intake` config key was matched without its quoted object-key syntax; the guard was corrected without changing app runtime behavior.
- PR #2925 then passed **Verify Partner app #583** and **Verify web portal #5593**, and merged as `1ae7a74d1dd3792399bd1b58c4b812f98964c900`.
- Production OTA release PR #2927 passed **Verify Partner app #584** and **Verify web portal #5595**, then merged as `a846340f19d91b32886c94911b0d8d2bd78cdcf1`.
- **Publish Partner production OTA #89** completed successfully from current `main` to channel `production`, runtime `0.2.0`.
- **MERGED + OTA PUBLISHED; installed-device verification pending. No APK/AAB created.**

---

## 2026-10-07 — Firebase OTP tester Cloudflare SDK-load fix

- Observed on `insureit-new.shahdolho.workers.dev/firebase-otp-test`: the page rendered but browser-direct loading of `https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js` failed before Firebase/reCAPTCHA initialized.
- Fix branch: `fix/firebase-otp-sdk-proxy-v2-2026-10-07`.
- Tester now loads Firebase app/auth compat SDK through same-origin routes `/firebase-otp-test/sdk/firebase-app-compat.js` and `/firebase-otp-test/sdk/firebase-auth-compat.js`.
- The server route has a strict fixed allowlist for only those two Firebase 10.14.1 assets, returns JavaScript with cache headers, and cannot proxy arbitrary URLs.
- No Supabase Auth/session/customer/profile/data integration, schema/RLS mutation, Customer App/native change, OTA, APK or AAB.
- PR #2921 merged as `35a1d12fac46150b898ffe137dd1f813abbcbda3` after `Verify web portal` run #5586 passed all regressions, typecheck, lint and production build.
- **MERGED; CLOUDFLARE RUNTIME RETEST PENDING.**

---

## 2026-10-07 — Partner Business custom range toggle behavior

- Branch: `fix/partner-business-custom-range-toggle-2026-10-07`.
- Business Overview and Month-wise Trend now keep custom-range panel visibility separate from the selected period value.
- Selecting `Custom` the first time opens the corresponding custom range panel.
- Selecting `Custom` again toggles/closes that panel.
- Selecting MTD, Last Month, or Last 6 Months closes the custom range panel automatically while preserving the existing period selection/fetch behavior.
- Existing date-range component, Apply range behavior, business RPCs, calculations, backend, database, schema, RLS, and native dependencies are unchanged.
- Added visual regression checks covering both Overview and Trend custom-panel open/close behavior.
- No APK/AAB created.
- **REBASING PR #2913 ONTO CURRENT MAIN FOR CI/SAFE MERGE.**

---

## 2026-10-07 — Partner App Business Overview professional KPI icons

- Branch: `ui/partner-business-overview-professional-icons-rebased-2026-10-07`.
- Partner App → Business → Business Overview now uses a dedicated professional icon system for all four KPI cards instead of small generic outline glyphs.
- Icon mapping follows the approved visual reference: Premium Generated = finance/cash + rupee badge; Policies Sold = policy document + verified badge; Commission Earned = wallet + rupee badge; Customers = people group.
- Icons share one soft-blue tile, border, glow, shadow and visual weight so the four KPI cards read as one professional system.
- KPI values, labels, comparison logic, navigation, business data, permissions and backend calls are unchanged.
- Added visual regression coverage in `verify-visual-system-completion.mjs`.
- No schema/RLS/database/native dependency change. **No APK/AAB created.**
- PR #2914 passed **Verify Partner app #568** and **Verify web portal #5572**, then merged as `530e009f511b36606a5f8292ad7d8c2d72a298c8`.
- Production OTA release PR #2915 merged as `338b6105fdff23feb25a06c1e2d4f635c95edbaa` after **Verify Partner app #569** passed.
- **Publish Partner production OTA #86** completed successfully from current `main` to channel `production`, runtime `0.2.0`.
- **MERGED + OTA PUBLISHED; installed-device verification pending. No APK/AAB created.**

---

## 2026-10-07 — Life/Health issued-policy commercial edit + retention fix (rebased)

- Original PR #2909 became stale because `main` advanced; replacement branch `fix/life-health-commercial-edit-retention-rebased` carries the same verified functional change on current main.
- Root cause: issued Life/Health edit UI showed Pay-in from `projected_commission_amount` while stale `total_projected_payin`, TDS, `payin_after_tds`, and payout `retention_amount` were not synchronized.
- Edit Policy now provides an **Edit** control for insurer Pay-in and Partner Payout, with live 10% TDS, after-TDS Pay-in, and retention preview.
- Save synchronizes Pay-in basis/value, insurer scheme, `total_projected_payin`, TDS, `payin_after_tds`, payout basis/value, and latest payout `retention_amount` while preserving payout settlement state.
- Regression guard covers editable controls and synchronized calculation fields.
- Production data repair already applied to the investigated policy only: ₹21,00,000 Pay-in → ₹2,10,000 TDS → ₹18,90,000 after TDS; ₹19,50,000 payout → **-₹60,000 retention**. Payout remains `Pending` / `needs_review`.
- No schema/RLS/native/mobile change.
- **IMPLEMENTED + PRODUCTION DATA REPAIR APPLIED; REPLACEMENT PR/CI/MERGE/WEB DEPLOYMENT PENDING.**

---

## 2026-10-07 — Partner Home/Search shared query synchronization

- Branch: `fix/partner-shared-search-state-2026-10-07`.
- Added `PartnerSearchProvider` as a lightweight app-wide client state for the universal Partner search query.
- Partner Home hero search now reads/writes the shared query instead of private local state.
- When Home search contains non-whitespace text, the Search label and chevron turn blue; the empty state remains muted grey.
- Submitting Home search still routes to `/search?q=...` with the typed query.
- Universal Search now consumes the exact same shared query state.
- Clearing the Search-page field clears the shared query, so returning Home shows an empty Home search box too.
- Route query handoff is applied once per incoming query using `appliedIncomingQueryRef`, so later edits/clearing on Search are not overwritten by the original route parameter.
- Existing customer/policy/claim search services, debouncing, result rendering, backend, database, schema, RLS, and native dependencies are unchanged.
- Added Phase 5 regression checks for provider wiring, Home blue active state, Home → Search query routing, shared Search state, and cross-screen clear behavior.
- No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-07 — Isolated Firebase Phone OTP Cloudflare tester

- Branch: `test/firebase-phone-otp-cloudflare-2026-10-07`.
- Added `/firebase-otp-test` as a deliberately isolated Firebase Web Phone Auth delivery test.
- Tester defaults to Firebase project `insureit-customer-auth`, accepts only the Firebase Web API key at runtime, loads Firebase compat Auth in the browser, renders visible reCAPTCHA, sends a real +91 OTP, and verifies the returned 6-digit code.
- The Web API key is stored only in browser `sessionStorage` for the current tab/session; no service-account/private key is required or accepted.
- Explicit isolation boundary: no Supabase Auth session, customer/profile creation, customer master linking, schema/RLS/database mutation, Customer App runtime change, APK/AAB, or OTA.
- Intended test host is the user-authorized Cloudflare tester domain `insureit-new.shahdolho.workers.dev`.
- PR #2904 merged as `def9cba89b20726f8390b22a00cd373da15a051d` after `Verify web portal` run #5552 passed all regressions, typecheck, lint and production build.
- **MERGED; CLOUDFLARE DEPLOYMENT / REAL SMS RUNTIME VERIFICATION PENDING.**

---

## 2026-10-07 — Partner Home generated metric icons

- Branch: `ui/partner-home-generated-metric-icons-2026-10-07`.
- Replaced the Home business-card metric artwork for `Policies Sold` and `Commission Earned` with dedicated generated React Native icon components.
- New file: `apps/partner-app/components/ui/partner-home-metric-icons.tsx`.
- Policies Sold icon uses a blue policy/document treatment with a verified check badge.
- Commission Earned icon uses a blue stacked-coins treatment.
- Both use the same circular soft-blue Partner tile style and scale from a shared `size` prop.
- Home metric values, labels, divider, MTD/business logic, commission logic, navigation, backend, database, schema, RLS, and native dependencies are unchanged.
- Added visual regression checks requiring both generated icons and their defining visual treatments.
- No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-07 — Internal production security boundary remediation (first audit pass)

- Working branch: `security/remediate-live-audit-2026-10-07-v5`.
- Confirmed first-pass findings addressed on branch:
  - 34 over-broad `staff_delete_reserved_for_it_super_user` policies restricted to authenticated IT Super User only.
  - `current_app_role()` now fails closed instead of mapping unauthenticated/no-profile requests to customer.
  - 2 owner-privileged audit/cleanup views changed to security-invoker and browser access removed.
  - confirmed server-only policy/report/partner/accounts RPCs restricted to service-role execution.
  - legacy `posp-documents` anonymous read/upload removed; 10 MB and PDF/JPEG/PNG limits added.
  - SECURITY DEFINER trigger/event-trigger functions removed from direct browser execution.
  - 20 advisor-flagged mutable function search paths pinned.
  - implicit anonymous execution removed from all public SECURITY DEFINER functions; future function defaults hardened.
  - signed-in actor/viewer helper functions now bind ordinary callers to `auth.uid()` while preserving service-role server workflows.
  - internal identity/synchronization primitives made server-only.
  - associated Corporate/group onboarding helper authorization hardened.
  - all current RLS-enabled/no-policy tables additionally lose anon/authenticated table privileges, preserving deny-all semantics.
  - `pg_trgm` relocates from exposed `public` to `extensions` while preserving trigram behavior.
  - internal external-claim completed-stage helper made server-only.
  - Web and Partner password reset policy raised to 12+ characters with uppercase/lowercase/number/symbol. Customer App remains phone-OTP based.
- Validation evidence:
  - all nine migrations compiled and executed against the current production schema inside one `BEGIN … ROLLBACK` transaction;
  - projected anonymous SECURITY DEFINER execution count: 0;
  - projected direct browser execution of SECURITY DEFINER trigger/event-trigger functions: 0;
  - projected over-broad delete-policy count: 0;
  - projected mutable-search-path findings for the 20 flagged functions: 0;
  - projected browser privileges on RLS/no-policy deny-all tables: 0;
  - legacy POSP anonymous storage policies absent after simulated migration;
  - privileged audit views not browser-readable after simulated migration;
  - `pg_trgm` relocation preserved `similarity()` behavior; sample result `similarity('policy','policies') = 0.454545`.
- Supabase project remains unchanged because validation was rollback-only.
- No APK/AAB created.
- **STATE: IMPLEMENTED + ROLLBACK-VALIDATED ON CURRENT-MAIN-BASED BRANCH. PR/CI, merge, migration application, and post-apply production advisor/retest remain pending.**

---

## 2026-10-07 — Partner Settings account icons + two-line Device Security rows

- Branch: `ui/partner-settings-account-icons-security-layout-2026-10-07`.
- Settings → Account:
  - Profile & registration now uses a clean `person-outline` icon.
  - Support now uses a clean `headset-outline` icon.
  - Both reuse the existing soft brand icon tile treatment for a more consistent professional Settings UI.
- Settings → Device security:
  - fixed the visible spacing issue by separating the row title style from the generic flexing link title style.
  - Biometric re-entry title now sits directly above its helper text.
  - Partner notifications title now sits directly above its current helper/status text.
  - rows remain separate joined records with the divider preserved.
  - tightened row height/padding without changing switch/action behavior.
- Biometric logic, notification permission logic, app settings behavior, navigation, backend, database, schema, RLS, and native dependencies are unchanged.
- Updated visual regression checks for the new Account icons and compact two-line Device Security layout.
- No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-07 — Partner Home metric icon reference refinement

- Branch: `ui/partner-home-metric-icon-reference-2026-10-07`.
- Partner Home first business card keeps the existing correct metric assets:
  - Policies Sold → `PartnerAssets.actions.policyChecklist`
  - Commission Earned → `PartnerAssets.actions.payoutGrowth`
- Updated only the metric icon presentation to match the supplied reference more closely:
  - 36×36 circular soft-blue icon container
  - subtle light-blue border
  - 29×29 artwork for stronger visual weight
  - slightly improved spacing and divider height
- Counts, commission values, labels, business logic, MTD logic, navigation, backend, database, schema, RLS, and native dependencies are unchanged.
- Added visual regression checks covering both asset bindings and the reference-style icon treatment.
- No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-07 — Operations desktop sidebar state stability

- Branch: `fix/sidebar-state-stability-v3-2026-10-07` (rebased on latest main before merge).
- Root cause: shared Operations sidebar route-derived `openSection` state could overwrite manual clicks during unrelated renders; a separate desktop-sidebar event also cleared nested `openGroups`.
- Fix: synchronize route-to-sidebar state only when pathname actually changes; preserve manual top-level toggles on the same route; restore only the active nested group after real navigation; remove the unrelated nested-group reset event.
- Added `sidebar-state-stability-regression.mjs` to canonical web CI.
- Frontend navigation-state only; no routes, permissions, auth, API, database, schema, RLS, policy/claim/accounting, or mobile runtime changes.
- **IMPLEMENTED ON LATEST MAIN; PR/CI/MERGE/DEPLOYMENT PENDING.**

---

## 2026-10-07 — Partner shared business growth icon refinement

- Branch: `ui/partner-business-growth-shared-icon-2026-10-07`.
- Replaced the generic Home business-card `stats-chart + arrow-up` treatment with a dedicated shared `PartnerBusinessGrowthIcon`.
- The shared icon follows the supplied reference: four blue growth bars, rising trend line, top-right arrow, and soft light-blue rounded tile.
- Reused the exact same shared icon on More → `Your Week`, so both surfaces stay visually identical.
- No business logic, MTD calculations, navigation, backend, database, schema, RLS, or native dependency changes.
- Added visual regression checks requiring the shared icon on Home and More → Your Week and guarding the four-bar/trend/arrow treatment.
- No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-07 — Isolated Customer Web foundation

- Branch: `feature/customer-web-foundation-2026-10-07`.
- Customer Web is being added as an isolated Next.js surface under `apps/web-portal/app/customer`; Customer App remains the behavior source of truth.
- Added customer-only server session guard, active customer/direct-membership account resolution, dedicated phone-OTP Customer login + `/customer/auth/session`, responsive Customer shell/navigation, protected Home foundation page, and `customer-web:foundation-regression`.
- Partner/Operations authorization definitions and routing behavior remain unchanged. Shared middleware has only an additive Customer-specific session state plus `/customer` refresh coverage required by the repository session-coverage regression. Existing `/auth/session`, Supabase schema/RLS/data, Customer App runtime, Vercel production, and APK/AAB/OTA behavior are unchanged.
- Safety rule: do not modify Partner or Operations functionality merely to support Customer Web until foundation isolation + repository regression checks pass.
- Detailed handoff: `docs/CUSTOMER_WEB_HANDOFF.md`.
- **IMPLEMENTED ON BRANCH; PR #2882 OPEN. Verify web portal run #5399 passed on the functional foundation head (including Customer isolation, Partner security, session coverage, typecheck, lint and production build). Final documentation/regression-hardening head CI pending. MERGE/DEPLOYMENT PENDING. NO APK/AAB CREATED.**

---

## 2026-10-07 — Partner Portal Pay-in UI removal

- Branch: `ui/partner-portal-hide-payin-2026-10-07`.
- Scope is UI-only. No Pay-in database records, backend calculations, accounting logic, schema, migration, or RLS are changed.
- Partner Policy Details onboarding summary no longer shows the `Insurer Pay-in` action.
- The combined `PayIn-PayOut` heading is replaced by `Partner Payout`, and the Pay-in-specific helper copy is removed.
- Partner Payout remains visible and unchanged.
- Added Partner web regression guards preventing the Pay-in UI from reappearing while requiring Partner Payout to remain.
- No APK/AAB involved.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/DEPLOYMENT NOT YET DONE.**

---

## 2026-10-07 — Production schema parity repair for Partner customer status filter

- PR #2866 merged as `b6ec856a5e51d79477d81db407315b64e883e18c`; Service Enquiries schema run #1 and Customer production OTA run #160 succeeded.
- Automatic Vercel production deployment run #2670 stopped at schema parity because production was missing already-committed migration version `20261007103000`.
- Repair branch: `fix/apply-partner-customer-status-filter-schema-v2-2026-10-07`.
- `apply-partner-customer-filters.yml` now idempotently applies/repairs both `20260916154500` and `20261007103000`, then verifies both Partner customer RPC contracts.
- `deploy-production.yml` waits for this schema-repair workflow when the workflow itself changes, preventing parity from racing ahead of migration application.
- **IMPLEMENTED; PR/CI/merge/schema repair/Vercel deployment pending.**

---

## 2026-10-07 — Partner App Business header matches Claims / Policies

- Branch: `ui/partner-business-header-match-claims-rebased`.
- User reference confirmed Business should use the same header background treatment already used by Claims and Policies.
- Business header now uses `assets/partner/banners/claims-header-reference.jpg` instead of `business-growth-11.png`.
- Header visual contract now matches Claims/Policies: 162px height, `#0752A2` fallback blue, full-bleed cover backdrop at 0.92 opacity, and `rgba(1,42,95,0.10)` shade overlay.
- Existing Business logo, notification/profile controls, Business title, search/filter row, data, navigation and calculations are unchanged.
- Added visual-system regression guards for shared asset, height, opacity and shade.
- No backend/schema/RLS/native dependency changes. No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA PENDING.**

---

## 2026-10-07 — Customer Support Ticket → Service Enquiries unification

- Branch: `fix/unify-support-tickets-service-enquiries-v2-2026-10-07`.
- Operations navigation removes the expandable **Tasks** section and **All Tasks** child; **Service Enquiries** is exposed directly in the sidebar. Mobile quick navigation points directly to Enquiries.
- New Customer App **Raise Support Ticket** submissions now create `service_enquiries` rows with `service_type='support_ticket'` instead of writing new rows to legacy `support_tickets`.
- Support request metadata is normalized into `service_enquiries.claim_id`, `category`, and `priority`; subject/description/status/customer/assignee remain on the unified enquiry row.
- Support conversation and attachment continuity uses new `service_enquiry_messages` and `service_enquiry_attachments` tables. Existing private `support-ticket-files` storage is reused; no native dependency is introduced.
- Customer Support Ticket Detail now reads the unified service-enquiry record and unified message thread.
- Operations `/service-enquiries` now recognizes and labels **Support Ticket** rows and shows category/priority in the same queue as Insurance Quote and Challan Assistance.
- Legacy `support_tickets`, `support_ticket_messages`, and `support_ticket_attachments` are intentionally left untouched for historical data; this change only moves new ticket creation to the unified model.
- Migration: `20261007111500_unify_support_tickets_with_service_enquiries.sql`; dedicated schema workflow `apply-service-enquiry-support-ticket-unification.yml`; production deployment gate updated.
- Added canonical web and mobile regression guards for navigation and Customer Support → Service Enquiries routing.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/SCHEMA APPLICATION/WEB DEPLOY/CUSTOMER OTA/DEVICE VERIFICATION PENDING. NO APK/AAB CREATED.**

---

## 2026-10-07 — Partner Customers clickable KPI filters + compact records

- Branch: `ui/partner-customers-kpi-filters-2026-10-07`.
- Partner App Customers top KPI strip is now interactive:
  - Customers → all scoped customers
  - Active → only status `active`
  - Inactive → all scoped customers whose status is not `active`, matching the existing summary count semantics.
- KPI cards now use clear professional Ionicons: people, check-circle, remove-circle, with accessible selected-state semantics.
- Customer list records no longer render city/state or the location pin row.
- Search still supports city as an input criterion; only the visible record location line was removed.
- Added `partner_app_list_customers_v2` as a new scoped RPC instead of changing the existing RPC signature, preserving compatibility with older clients.
- The v2 RPC keeps the same Partner commercial-scope enforcement, server-side pagination/search, and adds validated `active`/`inactive` filtering so KPI filters work across the full scoped dataset rather than only the current page.
- Partner customer client service now accepts `all | active | inactive` and calls the v2 RPC.
- Added Phase 5 regression guards for KPI filtering, icons, accessibility state, v2 RPC usage, and location-row removal.
- Migration added: `supabase/migrations/20261007103000_partner_app_customer_status_filter.sql`.
- No native dependency changes and no APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/MIGRATION APPLY/OTA NOT YET DONE.**

---

## 2026-10-07 — Policy Onboarding MISD Category / CC persistence

- Branch: `fix/policy-onboarding-misd-capacity-rebased`.
- Root cause: Motor Policy Onboarding stored the visible `form.capacity` into `vehicle.engineCapacity` only for PCP/TWP, so MISD manual `Category / CC` values were dropped before the existing RPC persisted the vehicle.
- Fix: MISD now follows the engine-capacity path for create payload, reviewed RC application, and existing-vehicle reload.
- Existing database contract already persists `vehicle.engineCapacity` to `vehicles.engine_capacity_cc`; no migration/schema/RLS change is required.
- Added regression guards in `vehicle-policy-intake-resume-regression.mjs` for the MISD create/reload/backend mapping chain.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/DEPLOYMENT PENDING.**

---

## 2026-10-07 — Partner Home business trend interaction cleanup

- Primary branch: `ui/partner-home-trend-tooltip-2026-10-07`; PR #2859 merged as `e7ef6f8a9a11a443bf6890ebe0660c5fd4fac084` after canonical **Verify web portal #5372** passed.
- Partner Portal Home removes the **Business highlights** card completely and lets **M/M Business Trend** use the full row width.
- The policy-series connecting line is removed from the trend chart; policy totals remain available in the per-period detail.
- Hover, keyboard focus, or click/tap on a trend period shows a compact reference-style detail popup with the period, Net Premium and Policies. Click/Enter/Space can pin or unpin the detail.
- Follow-up PR #2865 (`fix/partner-home-trend-responsive-accessibility-2026-10-07`) merged as `23e4490dd3d1cf1a46e3c48f3d65a03c4b3b876e` after canonical **Verify web portal #5376** passed. It corrects the existing responsive adapter to bind through the stable chart data hook with matching 30/570 plot boundaries and changes the interactive SVG from `role="img"` to `role="group"` so point controls remain exposed to assistive technology.
- Existing trend period filters, business data sources, policy totals, CTA navigation and calculations remain unchanged. The highlights-only period-summary RPC call remains removed.
- Because subsequent main/OTA commits advanced `main` before the guarded production run could become the current release, deployment marker branch `chore/deploy-partner-home-trend-2026-10-07` establishes a fresh verified web-release provenance point on latest main.
- No database/schema/RLS/accounting/native/mobile/APK/AAB change.
- **PRIMARY + FOLLOW-UP MERGED; deployment-marker PR/CI/merge/production deployment pending.**

---

## 2026-10-07 — Partner Home MTD vs previous-month MTD comparison

- Branch: `fix/partner-home-mtd-previous-month-2026-10-07`.
- Partner Home MTD no longer uses the generic immediately-preceding equal-day range as its comparison.
- MTD now compares the current month-to-date against the same date span in the previous month. Example on 6 Oct: 1–6 Oct vs 1–6 Sep.
- The comparison uses `net_premium` on both sides so the percentage matches the Net Premium value displayed in the Home business card.
- The helper copy now explicitly says `above previous month` / `below previous month`.
- If the previous month has fewer calendar days, the comparison end date is capped to that month's final day.
- Other Home business-period comparison behavior is unchanged.
- Uses the existing scoped `partner_app_business_range_v2` service; no DB migration/RLS/native dependency change.
- Added Partner Phase 5 regression checks for previous-month MTD range, scoped fetch, net-premium comparison, and explicit comparison wording.
- No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-06 — Partner Your Week `This Week` pill clipping fix

- Branch: `fix/partner-week-pill-clipping-2026-10-06`.
- Root cause confirmed as responsive horizontal compression of the white `This Week` pill on compact widths; the text value itself was correct.
- Added `minWidth: 92`, `flexShrink: 0`, centered content, and slightly tighter internal spacing so the full `This Week` label remains visible.
- Added a visual regression contract protecting the non-shrinking pill behavior.
- No business logic, backend, schema, RLS, native dependency, APK, or AAB change.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-06 — Partner Your Week controls and card surface refinement

- Branch: `ui/partner-weekly-story-controls-2026-10-06`.
- Partner App → Your Week top `This Week` pill now uses a white background with blue icon/text for clearer contrast on the blue hero.
- Weekly Reflection card now uses a white surface with a restrained mint accent/glow instead of a full mint background.
- The comparison-period control is now a real accessible dropdown instead of a static view.
- Comparison options: Last 7 days, Last 14 days, Last 30 days.
- Last 7 days preserves the existing weekly-story values. Last 14/30 days use the existing scoped `partner_app_business_range_v2` service through `getPartnerBusinessRange`, so no new DB migration is required.
- Added loading/error states and dynamic comparison copy for the selected range.
- Updated Partner visual-system regression checks for the white pill, white reflection surface, accessible dropdown, allowed ranges, and scoped range data load.
- No schema/RLS/native dependency change. No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-06 — Partner Home All-period caption + business metric icons

- Branch: `ui/partner-home-all-period-metric-icons-2026-10-06`.
- Partner Home business card now suppresses the `First recorded comparison period` helper when the selected business-period dropdown is `All` and no previous comparison period exists.
- Policies Sold keeps its existing document/shield `policyChecklist` artwork because it already matches the supplied reference.
- Commission Earned now uses the dedicated `payoutGrowth` artwork to match the supplied stacked-commission visual more closely.
- No other Quick Action, Pending Task, navigation, story, or business-card icons were changed.
- No database/schema/RLS/native dependency change. No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-06 — Partner Claim Details compact summary cards + icon cleanup

- Branch: `ui/partner-claim-detail-icons-summary-2026-10-06`.
- Partner App → Claim Details summary footer now keeps insurer text separate and renders service mode plus vehicle number as two equal 1/2-width compact cards.
- Each summary mini-card uses a small clean contextual icon and preserves the existing service-mode/vehicle values.
- Insured Person row now uses a clean `person-outline` icon instead of the illustrated customer artwork.
- Claim Journey event cards now use clear Ionicons selected by event meaning: claim recorded, surveyor/assignment, document upload, approval/verification, settlement/completion, payment, survey/inspection, stage update, and generic status update.
- Updated Partner Phase 5 regression checks to protect the equal summary cards and event-specific icon mapping.
- No database/schema/RLS/native dependency change. No APK/AAB created.
- **IMPLEMENTED ON BRANCH; PR/CI/MERGE/OTA NOT YET DONE.**

---

## 2026-10-06 — Partner Claim Details header/status/footer refinement

- Removed the small `SERVICE` eyebrow above `Claim Details` in the Partner App claim-detail header.
- Completed claim statuses now use a green success badge; non-completed statuses retain the existing blue treatment.
- The canonical claim control number (`claims.claim_no`) now renders directly below the customer name as `Control No.`.
- Summary footer ordering is now insurer → service mode → vertical divider → vehicle number, placing Self Managed/Broker Managed to the left of the vehicle number.
- Updated Partner Phase 5 regression checks for the new header, control-number, green-complete-badge and footer-order contract.
- **IMPLEMENTED ON main; NOT PUBLISHED IN THIS STEP. NO APK/AAB CREATED.**

---

## 2026-10-06 — Intake policy-copy registration guard

- Branch: `fix/intake-policy-copy-registration-guard-2026-10-06`.
- Motor policies finalized from Policy Intake now perform an explicit server-side current-copy check before invoking the transactional intake finalizer. Missing/stale intake policy copy blocks registration with a clear validation error before policy booking is attempted.
- The legacy post-book Intake completion fallback is also hardened: it requires the current Intake document, verifies its lineage/storage identity, and verifies the resulting `policy_documents.policy_copy` row before marking the Intake completed.
- Existing transactional RPC `finalize_policy_intake_motor_v1` remains the canonical finalization path and already inserts the policy copy + closes the Intake atomically.
- No schema/RLS/native/mobile change. Existing policies are not auto-mutated.
- Production exception investigated: policy `e9cfc6e9-2b65-470c-a16a-154875e16244` is currently active with no `policy_documents` rows and has no `policy_intake_requests.final_policy_id` lineage, so it cannot be safely auto-backfilled from the current Intake linkage. It requires its actual policy copy/source Intake to be identified before data repair.
- **IMPLEMENTED; PR/CI/merge/deployment pending.**

---

## 2026-10-06 — Partner Policy Intake Life/Health parity

- Branch: `feature/partner-policy-intake-life-health-2026-10-06`; PR #2784.
- Partner New Policy Intake now matches the web portal policy-type contract: Motor / Non-Motor / Life / Health.
- Life/Health uses optional Proposal Form instead of Policy Copy and bypasses OCR; no-proposal Life/Health submissions go directly to `ready_for_review`.
- Partner draft state preserves policy type, and Partner intake detail reflects proposal/manual-review semantics.
- Existing authorization/scope remains unchanged. No schema/native/runtime/APK/AAB change.
- **MERGED + DEPLOYED:** PR #2784 as `8f38408afdb76990b7f7f0581522c67b10f3ad5c`; Partner + web CI passed. Production runtime `0.2.0` OTA published successfully via run #45 from main `d7f6a99652b095497883be1b91f07f26d4f15c8b`, update group `606e7dbb-0f65-4439-9d1a-02cb9abc2266`. Installed-device verification pending.

---

## 2026-10-06 — Partner claim-detail summary refinement

- Partner App → Claim Details top summary now uses the customer name as the heading, removes the `CURRENT STATUS` eyebrow, and shows the live claim status in the right badge.
- Vehicle number moved out of the heading metadata and now sits beside the service-mode text in the summary footer.
- Top-left artwork now resolves the linked vehicle manufacturer logo through the existing Partner catalog, with the existing claim artwork retained as fallback.
- Manufacturer data is enriched through the existing scoped `partner_app_customer_detail` RPC, avoiding a new database migration or schema dependency.
- Insured Person row now uses a clear profile/person icon.
- Claim Overview `View All` is now a real accessible press target that expands/collapses additional claim details inline.
- Partner Phase 5 contract verification now protects these presentation rules.
- Changes were committed directly to `main` per the current repository working agreement.
- **IMPLEMENTED IN SOURCE; CI/OTA/runtime verification pending. NO SCHEMA CHANGE. NO APK/AAB CREATED.**

---

## 2026-10-01 — Life/Health document-set refinement

- Branch: `feature/life-health-document-actions-2026-10-01`; PR #2634.
- Add Policy: Proposal Form, Illustration Form, Payment Receipt, Other Form.
- Case detail + issued-policy edit: Policy Copy, Proposal Form, Illustration Form, Payment Receipt, Other Form.
- `Mark Policy Issued` highlighted light purple/lavender.
- No database/schema/RLS/mobile/native change.
- **IMPLEMENTED; CI/merge/deployment pending.**

---

## 2026-09-25 — Large voice campaign XLSX export fix

- Branch: `fix/voice-campaign-large-export`.
- Production evidence: campaign export route returned HTTP 500 with runtime error `Could not load campaign call failures for export.`; affected campaign had 612 members, 1,298 call attempts and 1,294 attempt-event rows.
- Root cause: report loader still used `.limit(100)` for members and sent the full attempt-ID list in one event `.in(...)` query; call-attempt reads also relied on the default Supabase row cap.
- Fix: page campaign members and attempts at 500 rows, chunk opportunity/event UUID filters at 100 IDs, page event rows inside each chunk, and retain deterministic ordering.
- Privacy/access boundary unchanged: IT Super User + `manage_system:approve`, masked mobile numbers, no transcript/raw provider payload export.
- Added `voice-campaign-export:regression` to canonical web verification.
- **IMPLEMENTED; PR/CI/merge/deployment/runtime re-test pending.**

---

## 2026-09-25 — Customer Start Claim manufacturer logo

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-start-claim-manufacturer-logo`.

- Customer App → Start a Claim → Vehicle number selector now shows the selected vehicle's manufacturer logo on the left.
- Uses the existing shared `getVehicleBrandLogoSource(vehicle.make)` catalog, so Tata, Toyota, Suzuki, Hero, Bajaj and other mapped makes reuse the same app-wide manufacturer assets.
- If a manufacturer has no mapped asset, the existing linked-vehicle icon remains the fallback.
- The selector's vehicle number and make/model text layout and selector behavior are otherwise unchanged.
- Added `customer-start-claim-manufacturer-logo-regression.mjs` to mobile verification.
- No database/schema/RLS/native dependency/runtime/APK/AAB change.

---

## 2026-09-25 — Operations continuation prefill handoff fix

**IMPLEMENTED, NOT MERGED/DEPLOYED:** branch `fix/operations-continuation-prefill-handoff`.

- Customer → Add Vehicle now explicitly reloads the `customer_id` handoff record, guarantees it is present at the top of the customer options, and preselects that saved customer even if the general customer list is stale or reordered.
- Vehicle → Add Policy now treats `customer_id + vehicle_id` as authoritative handoff state.
- The saved customer and vehicle are loaded server-side and passed as initial policy values together with the existing vehicle ID.
- Policy handoff mode clears/bypasses the normal sessionStorage policy draft so stale/blank draft values cannot overwrite the freshly fetched vehicle/customer values.
- Policy onboarding now starts with the handed-off saved vehicle selected, avoiding accidental duplicate-vehicle resolution during the continuation flow.
- Existing normal policy draft-resume behavior remains unchanged when the page is opened without the vehicle handoff parameters.
- Regression coverage added to `vehicle-policy-intake-resume-regression.mjs`.
- No schema, migration, RLS, API contract, or mobile/native change.
- Branch refreshed with latest `main` before final PR verification/merge.

## 2026-09-25 — Customer App catalog logo fix

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-catalog-logo-mapping`.

- Root cause: Customer Policies already calls the shared catalog resolver, but the mobile catalog did not actually bundle Tata or Toyota vehicle-brand assets even though canonical Tata/Toyota logos existed elsewhere in the repo under the web portal assets. That forced the generic car fallback icon.
- Added mobile-bundled Tata and Toyota PNGs derived directly from those existing repo assets.
- Added canonical mappings for `Tata`, `Tata Motors`, `Toyota`, and Toyota Kirloskar naming variants.
- HDFC ERGO's PNG already existed in the mobile bundle; hardened aliases for common legal-name variants including HDFC ERGO General Insurance Company Limited / Co. Ltd.
- Production database inspection confirmed the marked policies resolve to make values `Tata` and `Toyota`, while HDFC ERGO rows use both `HDFC ERGO` and `HDFC ERGO General Insurance Company Limited`.
- Added `customer-catalog-logo-regression.mjs` to mobile verification.
- No database/schema/RLS/native dependency/runtime/APK/AAB change.

---

## 2026-09-25 — Customer My Claims card cleanup

- Branch: `ui/customer-claims-remove-second-icon`.
- Removed the secondary claim/status icon rendered after the vehicle manufacturer logo on Customer App → My Claims cards.
- External/self-tracked claim milestone text on the far right, including **Spot Status**, now renders in red.
- Managed/internal claim milestone text keeps its existing navy color.
- Added `customer-claims-card-icon-status-regression.mjs` and wired it into `Verify mobile app`.
- No schema, RLS, API/RPC, native runtime, APK/AAB, or data change.
- **IMPLEMENTED; PR/CI/merge/OTA pending.**

---

## 2026-09-25 — Hide Non-Motor policy product subline in Policy Register

- Branch: `fix/non-motor-hide-policy-product-subline`.
- PR: #2407 (replacement for #2405 after rebasing onto latest main).
- In `apps/web-portal/app/policies/policy-workspace.tsx`, `PolicyTypeLink()` now suppresses the secondary `policy_product` line when `businessLine === "Non Motor"`.
- Non-Motor rows now show only **Non Motor • <category>** in the Policy / Product column.
- Motor rows keep the existing secondary product-line behavior.
- The stored `policy_product` value is unchanged and remains available elsewhere.
- Search/filter logic, insurer data/logo column, policy details, calculations, schema, migration, RLS, permissions, mobile app, Partner app, APK/AAB, and native runtime are unchanged.
- PR #2407 passed canonical `Verify web portal` workflow #4658, including regressions, typecheck, lint, and production build.\n- Merge commit: `4957d91520dd4e59d00bc1a485f83fa6972adb89`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-25 — Customer App secure multi-account switching (final security hardening)

**IMPLEMENTED, REVERSIBLE, NOT YET MERGED/PUBLISHED:** rebuilt from current `main`.

- Saved secondary Supabase access/refresh tokens remain only in existing `expo-secure-store` with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`; AsyncStorage holds bounded non-secret account metadata only.
- Every target switch verifies exact Supabase user identity.
- Failed Add Account flows restore the previous customer session, or locally sign out the candidate when restoration is impossible.
- New P1 fix: if the target session activates successfully but later routing/profile/membership/customer loading fails, the switcher restores the exact previous authenticated session before leaving the prior screen usable; if that restoration itself fails, it closes the switcher and returns to Login rather than allowing stale-screen/cross-account requests.
- Normal/offline sign-out and inactive-account startup remove only the affected remembered account/context. Full reset remains the only all-account wipe.
- Selected customer/group context remains keyed per authenticated user across cold start.
- Switcher is present in standard Customer Home, portfolio Home, and shared Customer headers.
- No schema/RLS migration, no new native package, no runtime-version change, and no APK/AAB.
- Evidence state: **IMPLEMENTED; final CI pending.**

---

## 2026-09-25 — Reports All Business neutral custom dropdown

- Branch: `fix/reports-business-neutral-custom-dropdown`.
- Replaced the native top-level **All Business** `<select>` in `ReportCompactFilters` with a custom dropdown/menu so Chrome/Windows can no longer paint the selected item with the native blue background.
- The closed control remains white/neutral.
- The selected open-menu row uses neutral light gray; hover and keyboard focus also use neutral styling.
- Choices remain exactly **All Business | Motor | Non Motor**.
- Existing `applyBusiness()` behavior is preserved: URL query updates, category reset outside Non Motor, and report page reset behavior are unchanged.
- Because Business and Portfolio use the shared `ReportCompactFilters` top-level business selector, the visual correction is shared across those report pages.
- No report data, calculations, export, schema, migration, RLS, permissions, mobile app, Partner app, APK/AAB, or native runtime changes.
- Replacement PR #2400 passed canonical `Verify web portal` workflow #4645, including regressions, typecheck, lint, and production build.\n- Merge commit: `daaa59a840b94b56490952b02759e15e32677e5b`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-25 — Reports dropdown neutral selected/focus state

- Branch: `fix/reports-neutral-dropdown-selection`.
- PR: #2397 (replacement for #2395 after rebase onto latest main).
- Operations header dropdowns now use a report-scoped neutral select class so the global purple `select:focus` treatment does not create a blue/purple highlight around **All vehicles** or the Horizon selector.
- Shared report period/horizon dropdowns use the same neutral focus treatment.
- Native selected options are styled white/light gray where supported by the browser.
- Reports Overview custom Period and Business dropdown menus now use a neutral light-gray selected row instead of the previous pale-blue selected row.
- Active Reports navigation tab underlines remain blue; navigation state styling is unchanged.
- Dropdown choices, query parameters, routing, filtering, calculations, export behavior, report data, schema, migration, RLS, permissions, mobile app, Partner app, APK/AAB, and native runtime are unchanged.
- PR #2397 passed canonical `Verify web portal` workflow #4642, including regressions, typecheck, lint, and production build.\n- Merge commit: `b7da00d17f02c776d17050d59afabd76c5fb4628`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-25 — Customer App default initials avatar

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-profile-initials-avatar`.

- Customer App → Profile now shows a navy circular initials avatar when the customer has not uploaded a profile photo.
- Initials use the first character of the first name and the first character of the last name, so `Ragini Gupta` displays `RG`.
- The existing lower-right camera action remains unchanged and an uploaded profile photo still replaces the initials avatar.
- No schema, migration, RLS, native dependency/config, runtime-version, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

---

## 2026-09-25 — Customer App profile photo picker

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `feature/customer-profile-photo-picker`.

- Customer App → Profile adds a small camera action over the lower-right edge of the circular profile avatar.
- Tapping the camera action opens the Expo image-library picker with square crop/edit behavior and accepts image files only.
- The selected photo uploads to the existing private `customer-documents` bucket under the authenticated customer's folder and persists as document type `Profile Photo`.
- Profile photos are intentionally excluded from the visible Documents & KYC count/list so the avatar upload does not inflate KYC documents.
- The latest stored profile photo is loaded through a signed URL on subsequent profile opens; replacing it performs best-effort cleanup of the previous profile-photo record/object after the new photo is safely saved.
- Existing profile/contact/KYC behavior is unchanged. No schema, migration, RLS, native dependency/config, runtime-version, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

---

## 2026-09-25 — Customer signup creates customer master; KYC has no review stage

- Branch: `feature/customer-signup-direct-master-kyc-submit`.
- New Customer App signup creates the canonical `customers` row plus active primary `customer_memberships` row immediately after OTP signup profile synchronization.
- Customer Register therefore includes the user immediately; Add Vehicle no longer depends on KYC completion because the normal customer context exists from signup.
- KYC may be Not started, In progress, or Submitted without blocking vehicle creation.
- Standalone Customer App KYC submission updates the same existing customer and completes the onboarding application automatically; no Operations review/verify action is required for the new path.
- Existing Group-associated child onboarding is intentionally excluded from auto-finalization.
- Existing profile-only mobile signups with an active standalone onboarding shell are safely backfilled to a customer master + membership by migration `20260925103000_customer_signup_direct_master_kyc_submit.sql`.
- Dedicated schema workflow and production deployment gate are included. No APK/AAB or native/runtime change.
- **IMPLEMENTED; PR/CI/merge/migration application/OTA pending.**

---

## 2026-09-24 — Operations report compact header controls

- Branch: `refine/reports-operations-compact-header`.
- PR: #2373.
- Removed the visible **Horizon** and **Exception** headings above the Operations report dropdowns.
- Both controls are compact 34px inline selectors matching the Reports Overview header language.
- Horizon keeps the existing 30 / 60 / 90 / 180 / 365 day choices.
- Exception keeps the existing All vehicles / Missing / Expired / Due / AuthBridge-unverified choices.
- Existing URL query behavior and page reset behavior are unchanged.
- No Operations report cards, tables, KPIs, calculations, export, schema, migration, RLS, permission, mobile app, Partner app, APK/AAB, or native runtime changes.
- PR #2373 passed canonical `Verify web portal` workflow #4613, including regressions, typecheck, lint, and production build.\n- Merge commit: `65182afaf7c8aa366ba437f789cef15ae5a5aca7`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-24 — Reports navigation scrollbar override cleanup

- Branch: `fix/reports-nav-remove-scroll-override`.
- Root cause: `reporting-v2.css` contained later duplicate definitions for `.reports-reference-tabs` and `.reports-reference-subtabs` using `overflow-x: auto`, which overrode the earlier `overflow: visible` rules.
- Both later rules now also use `overflow: visible`.
- Result: the shared Reports navigation no longer creates internal scrollbar controls for **Overview | Business | Portfolio | Operations**, and the same applies to secondary report tabs that use the shared subtab class.
- No report data, page content, calculations, filters, export behavior, schema, migration, RLS, permissions, mobile app, Partner app, APK/AAB, or native runtime changes.
- PR #2366 passed canonical `Verify web portal` workflow #4598, including regressions, typecheck, lint, and production build.\n- Merge commit: `7d45d95ed7081a542b9a05874e42398501432ef2`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-24 — Business report navigation/table scroll cleanup

- Branch: `fix/business-report-remove-internal-scrolls`.
- PR: #2357.
- Shared Reports primary navigation no longer uses horizontal scrolling; **Overview | Business | Portfolio | Operations** remain directly visible.
- Report Business subnavigation no longer uses horizontal scrolling; **Performance | Distribution | Finance** remain directly visible.
- `RM Performance` no longer has a fixed-height vertical scroll container and expands to show all RM rows already aggregated by the report dataset.
- `Intermediaries Business` no longer has a fixed-height vertical scroll container and expands to show all intermediary rows already aggregated by the report dataset.
- `Business Mix` and `Insurer` cards keep their existing internal scroll behavior.
- No report formulas, commercial calculations, query/filter behavior, schema, migration, RLS, permission, mobile app, Partner app, APK/AAB, or native runtime changes.
- `Verify web portal` workflow #4588 passed, including regressions, typecheck, lint, and production build.\n- Merge commit: `06d0cbf4ed9497fc3cf66a2aece0422b503eb224`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-24 — Full vehicle customer transfer workflow

- Branch: `feature/vehicle-full-customer-transfer-final`.
- Vehicle Details adds **Transfer Vehicle** for Manager/Admin/Super Admin/IT Super User.
- Vehicle-only transfer is intentionally forbidden. The confirmation explicitly states that all associated customer-scoped dependencies move together.
- New migration `20260924163000_vehicle_full_customer_transfer.sql` adds service-role-only `transfer_vehicle_customer_v1`, which runs atomically and moves the vehicle, managed/external policies, claims and claim documents, claim notifications/support references, customer activity/documents, policy-linked commission/referral rows, service enquiries and dormant vehicle-customer link state to the destination customer.
- The RPC checks actor role, source/destination customer scope, destination active state, effective date and reason; it writes `vehicle_ownership_history` and a detailed `audit_logs` event.
- Policy snapshots/documents and claim/status history remain attached through their policy/claim IDs and are not recreated or deleted.
- Existing Policy Onboarding ownership conflicts no longer allow the older partial transfer path; authorized users are sent to the full Vehicle Transfer page.
- Added rollback, migration workflow and `vehicle-transfer:regression` wired into canonical web verification.
- **IMPLEMENTED; final PR/CI/merge/migration application/deployment pending.**

---

## 2026-09-24 — Reports exact-reference production deployment request

- Deployment marker branch: `chore/deploy-reports-exact-header`.
- Purpose: establish a fresh verified merged-PR provenance point so the repository's guarded production deployment workflow can deploy the already-merged Reports exact-reference header changes.
- Runtime/report logic unchanged; this is documentation-only.
- No schema, migration, RLS, permission, mobile app, Partner app, APK/AAB, or native runtime changes.
- **DEPLOYMENT REQUEST CREATED; PR/verification/merge/deployment pending.**

---

## 2026-09-24 — Reports header exact-reference correction

- Branch: `fix/reports-reference-header-exact`.
- PR: #2345 (replacement for #2344 after rebase onto latest main).
- Root cause fixed: the app shell was still injecting legacy `ReportNavigation` on report routes while child report pages also rendered the new shared report header, causing the duplicate white boxed navigation seen on Business.
- The legacy report navigation injection is removed from `ClaimManagerShell`; report pages now own their single header/navigation system.
- Shared child-page header matches the approved Overview structure: **Reports + Updated time** on the left, compact controls/actions on the right, flat **Overview | Business | Portfolio | Operations** tabs below, and flat **Performance | Distribution | Finance** subtabs only for Business pages.
- The extra child-page context row is removed.
- Period/horizon shortcuts are compact dropdowns; existing query/filter behavior is retained.
- Export uses the blue primary action treatment from the approved Overview reference.
- Business report cards and all other report content/data logic remain unchanged.
- No schema, migration, RLS, permission, mobile app, Partner app, APK/AAB, or native runtime changes.
- `Verify web portal` workflow #4566 passed, including regressions, typecheck, lint, and production build.\n- Merge commit: `47453542b8e104347595f150a8f01268d7fdcf74`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-24 — Reports shared reference header

- Branch: `ui/reports-shared-reference-header`.
- Shared `ReportPageShell` now uses the same plain header language as the approved Reports Overview reference: **Reports + Updated time**, flat primary tabs, and compact filters/actions without the previous large boxed header card.
- Primary tabs are **Overview | Business | Portfolio | Operations**.
- Business-family pages show compact secondary tabs **Performance | Distribution | Finance**.
- Accounts Reports was migrated onto the shared report shell so its header also follows the same pattern.
- The existing `/reports` Overview page already used the approved reference header and remains unchanged.
- No report formulas/data logic, schema, migration, RLS, mobile app, Partner app, APK/AAB, or native runtime changes.
- PR #2340 passed canonical `Verify web portal` workflow #4562, including regressions, typecheck, lint, and production build.\n- Merge commit: `665d0a94022bf607cdd3f51cc4a76666368719db`.\n- **MERGED; production deployment not verified in this step.**

---

## 2026-09-24 — Business report reference-layout redesign

- Branch: `redesign/business-report-reference-layout`.
- `/reports/business` is redesigned as one compact commercial dashboard based on the approved mockup.
- Removed from the Business page: the original summary KPI row, Net Premium production trend, and Policy Business Register.
- Commercial Flow is now the first content row and shows Net Premium, Expected Pay-in, Partner Payout, and Retention in a segmented summary-style card.
- Business Mix defaults to **Business Type**, keeps Business Type / Insurer / RM selectors, is vertically scrollable, and renders every aggregated row returned from the bounded report register instead of a top-N slice.
- Insurer is paired with Business Mix in the same row and shows Insurer Name, Policies, Net Premium, Pay-in, and amount-first Retention.
- RM Performance is full width and shows RM Name, Policies, Net Premium, Pay-in, Payout, and amount-first Retention.
- Intermediaries Business is full width and shows only the intermediary name in the first column plus Type, RM, Policies, Net Premium, Pay-in, Payout, and amount-first Retention.
- Insurer, RM, and intermediary commercial rows are aggregated from the canonical finance register; business type rows are aggregated from the canonical policy-business register. Both are requested with a bounded 5,000-row page size solely to support the requested all-record scroll views.
- `FinanceQuery` now accepts an optional bounded `pageSize` parameter; existing callers keep the 25-row default.
- No schema, migration, RLS, accounting formula, mobile app, Partner app, APK/AAB, or native runtime change.
- PR #2338 passed canonical `Verify web portal` workflow #4558 after the policy-register regression was aligned with the approved removal of Avg. net / policy and capitalization of Net Premium.\n- Merge commit: `dc827094e14ba5801f5aacd905cfca3689a13c57`.\n- **MERGED; not deployed; production deployment not verified.**

---
## 2026-09-23 — External managed claims unrestricted Operations stage editing

- Branch: `feat/external-claims-unlocked-editing`.
- Scope: Operations web claim detail only for claims where `policy_service_source='external'` and `claim_service_mode='broker_managed'`.
- All 9 Operations journey stages are now always clickable for these managed External Claims; lock icons are not used for future stages.
- Stage fields remain editable before/after the official stage and after `Claim Complete`, `Settled`, or `Closed`.
- Safety rule: a non-current stage saves details only. It cannot advance, reopen, regress, or otherwise change `claims.current_status`.
- The actual current stage retains the normal progression behavior and may advance through the existing workflow contract.
- Claim Intimation's dedicated workspace follows the same rule: save details from any stage position, but only advance when Claim Intimation is the actual active stage.
- Server validation now allows save-only future-stage detail writes for managed External Claims without requiring the corresponding customer milestone to already be completed.
- Internal/SIBL claims retain sequential stage locking. Self-managed External Claims remain customer-controlled and still enter Operations through the existing assistance/takeover flow.
- No database schema, migration, RLS, permission, mobile app, Partner app, APK/AAB, or native-runtime change.
- **IMPLEMENTED; no PR created; not merged; not deployed.**

## 2026-09-23 — Employee invite/reset auth reliability + shared auth layout

- Branch: `fix/sales-executive-auth-invite-reset`.
- Scope is employee portal authentication UX/session handling only; no Sales Executive role/capability, RLS, schema, employee/profile row, password hash/storage, or login authorization rule changed.
- Login, employee Invite, Forgot Password and Reset Password use shared `components/auth-portal-shell.tsx` so branding/card dimensions/background treatment are consistent.
- `/invite` now reads Supabase `error` / `error_description` query parameters server-side and immediately renders the expired/invalid invitation state. This avoids the previous case where an expired invite URL could remain visually stuck on “Opening invitation” when client hydration did not complete.
- `/reset-password` now:
  - surfaces redirect errors before showing the password form;
  - listens for Supabase `PASSWORD_RECOVERY`;
  - exchanges a PKCE `code` with `exchangeCodeForSession` when present;
  - verifies an authenticated recovery session with `getSession()`;
  - refuses `updateUser({ password })` until recovery state is ready;
  - removes auth parameters from the visible URL after recovery is established;
  - shows a completed state linking back to sign-in after password update.
- Forgot Password continues to use Supabase `resetPasswordForEmail` and routes recovery links to `/reset-password`.
- Added `portal-auth-email-flow-regression.mjs` and wired it into canonical `Verify web portal`.
- **IMPLEMENTED; PR/CI/merge/deployment pending.**

## 2026-09-22 — Customer Add Vehicle fetched-policy lock correction v2

- Branch: `fix/customer-fetched-policy-lock-v2`.
- Root cause after PR #2260: `insurerFetchedLocked` existed and was set on confident RC insurer match, but the rendered `SearchInsurer` call did not pass `locked={insurerFetchedLocked}`; therefore the component always defaulted to editable and its 10% opacity state never activated.
- Policy No. also still rendered through normal `InputField`, so it was neither masked nor lockable.
- Fix now passes the insurer lock into `SearchInsurer`.
- Adds `policyNumberFetchedLocked`, set only when RC/API actually returns a policy number; fetched Policy No. is masked and non-editable, while manually entered Policy No. keeps the same alternate-character mask as chassis/engine when unfocused and remains editable on focus.
- Both fetched locks reset when RC number/account changes or before a new fetch.
- No API, RPC, Supabase table/schema/RLS, save payload, permission, native dependency/configuration, runtime version, or business rule changed.
- **IMPLEMENTED; PR/CI/merge/OTA pending. NO APK/AAB BUILD AUTHORIZED.**

## 2026-09-22 — Customer Add Vehicle fetched-policy UX

- Branch: `ui/customer-vehicle-fetched-policy-lock`.
- Customer App → Add Vehicle RC success copy `Vehicle and policy details found. Please review the filled information.` is now presented as a compact modal popup and auto-dismisses after 2.5 seconds instead of remaining inline.
- Confirmation/error/loading messages remain inline so unresolved manufacturer/insurer matches and actual failures are not hidden.
- Policy No. now uses the existing alternate-character masking behavior used by Chassis Number / Engine Number when unfocused, revealing the real value while focused/editing.
- The insurer search no longer renders the redundant `Selected: <insurer>` row.
- When RC fetch confidently resolves an insurer, that insurer field becomes non-editable and renders at 10% opacity. If the provider insurer cannot be resolved confidently, the field remains editable for manual correction.
- No mobile save payload, RC API, Supabase RPC/table/schema/RLS, business rule, native dependency/configuration, runtime version, or permission changed.
- **IMPLEMENTED; PR/CI/merge/OTA pending. NO APK/AAB BUILD AUTHORIZED.**

## 2026-09-22 — Partner Portal low-risk loading/prefetch Phase 1

- Branch: `perf/partner-low-risk-loading-prefetch`; PR #2251.
- Adds `apps/web-portal/app/partner/loading.tsx` so intra-Partner route transitions show an immediate shell/skeleton instead of appearing frozen while Server Components resolve.
- Keeps the mobile bottom navigation in the persistent Partner layout (rather than the page shell), so users retain a navigation/cancellation path while a slow Partner page is loading.
- Desktop sidebar, mobile drawer and bottom navigation keep `prefetch={false}` globally but call `router.prefetch(...)` only after user intent (hover, focus or pointer down) for common read-only Partner routes: Home, My Business, Customers, Vehicles, Policies, Internal/External Renewals, Claims, Payout, Network and Activity.
- Policy Intake, Search, Account and Support intentionally remain non-prefetched in this phase.
- No Partner RPC, Supabase table, RLS, migration, permission, auth rule, scope calculation, policy/claim/payout/business calculation, or database behavior was changed.
- My Business sequential portfolio aggregation and Partner Home multi-RPC architecture are intentionally deferred to later measured phases.
- **IMPLEMENTED; CI/merge/deployment pending.**

## 2026-09-21 — AuthBridge Daimler → Bharat Benz manufacturer normalization

- Branch: `fix/normalize-daimler-to-bharatbenz`.
- API-derived vehicle manufacturer values matching Daimler/DICV variants are normalized to the user-facing value **Bharat Benz**.
- Applied consistently to internal Vehicle RC lookup, Customer RC lookup/cache repair, Policy RC review, and External Renewal AuthBridge enrichment.
- Raw AuthBridge provider payloads remain unchanged in cache/audit storage; only normalized application/display fields are changed.
- Vehicle Onboarding select matching now ignores punctuation/spacing so `Bharat Benz` matches the existing `BharatBenz` master option without a schema/master-data migration.
- Mercedes-Benz values are explicitly not rewritten by the Daimler rule.
- **IMPLEMENTED; APP-ONLY, NO DB MIGRATION. NOT MERGED, NOT DEPLOYED.**

## 2026-09-21 — Sales Executive Policy Intake role

- Branch: `feat/sales-executive-policy-intake`; PR #2189.
- Adds new internal portal role `sales_executive` / **Sales Executive**.
- Sidebar is intentionally restricted to **Fleet & Policies** only, containing **Policy Register**, **Policy Intakes**, and **New Policy Intake**. Direct **Add Policy**, External Policies, Vehicles and unrelated workspaces are not exposed.
- Role permissions are limited to `view_policies`, `view_policy_intakes`, and `create_policy_intakes`; Policy Intake review/finalize permissions are not granted.
- Policy Intake list/detail remain owner-scoped for non-reviewers. Eligible lead-source lookup uses the Policy Intake creation scope so Sales Executive can use assigned Partner/POSP/MISP sources without receiving Intermediaries workspace access.
- Sales Executive Policy Register uses Policy Intake lineage: `policy_intake_requests.submitted_by_profile_id = current profile` + `status='completed'` + `final_policy_id`. The register uses the existing read-only policy view and detail authorization enforces the same lineage.
- Migration: `supabase/migrations/20260921131500_add_sales_executive_app_role.sql`; rollback guard and dedicated schema/deploy workflow included. PostgreSQL enum rollback intentionally leaves the unused enum label dormant rather than destructively rebuilding the enum.
- **IMPLEMENTED; REVERSIBLE APPLICATION/ACCESS ROLLOUT. NOT APPLIED, NOT MERGED, NOT DEPLOYED.**

---

## 2026-09-21 — Motor Partner Payout FLAT basis

- Branch: `feat/motor-flat-partner-payout`.
- Motor Policy Partner Payout modal now offers `NET`, `OD`, and `FLAT` basis options.
- In `FLAT` mode, Payout OD % and Payout TP/CPA % are disabled and ignored; Total Agreed Payout becomes a direct editable amount. Switching back to NET/OD restores the existing percentage-driven behavior without deleting the user's prior percentage inputs.
- The form adds `flatPayoutAmount` to create/edit and Policy Intake draft state. Direct onboarding and Policy Intake finalization both continue through the existing Motor commercial wrapper path.
- Persistence reuses existing `policy_intermediary_payouts.payout_basis='FIXED_AMOUNT'` and `partner_payout_amount`; no new columns are introduced. The wrapper migration overrides only FLAT payout rows after the legacy NET/OD calculation completes, leaving mature NET/OD formulas untouched.
- Restricted-commercial edits preserve existing FLAT amounts rather than zeroing them.
- Migration: `supabase/migrations/20260921103000_motor_flat_partner_payout.sql`; rollback and verification SQL included. Dedicated workflow: `.github/workflows/apply-motor-flat-partner-payout.yml`; production deploy schema gate mapped.
- **IMPLEMENTED; NOT APPLIED, NOT MERGED, NOT DEPLOYED.**

---

## 2026-09-19 — Non-Motor onboarding Net Premium restoration

- Branch: `fix/non-motor-net-premium-entry`.
- User requested Section 04 `Cover, premium & validity` to remove OD Premium and TP Premium for Non-Motor and restore Net Premium as an enabled editable field.
- UI now shows Sum insured / limit, Deductible / excess, Net Premium, GST, Gross Premium, Policy Start, and Policy Expiry.
- Submit payload no longer depends on OD Premium; it sends OD/TP as zero and the user-entered Net Premium separately.
- Server create/update logic now treats `payload.policy.netPremium` as canonical for Non-Motor, persists `od_premium=0`, `tp_premium=0`, and uses Net Premium for GST fallback and commercial pay-in/payout calculations.
- No schema/RLS/database migration is required.
- **IMPLEMENTED; REVERSIBLE APP-ONLY CHANGE. NOT MERGED, NOT DEPLOYED.**

---

## 2026-09-19 — Business MIS commercial export columns

- Branch: `fix/business-mis-commercial-columns`.
- User requested the Business report Excel export to match the supplied reference commercial block.
- Added/exported columns in order: Base, Insurance Scheme / Incentive, Pay-in after TDS, Payout Basis; renamed Pay-in OD and Payout OD headers to explicitly carry Non-Motor net % semantics.
- Export now reads existing Motor and Non-Motor commercial fields: Motor pay-in basis/OD/TP splits; Non-Motor `commercial_basis`, `projected_commission_percent`, `projected_commission_amount`, `payout_basis`, `partner_payout_percent`, and `partner_payout_amount`.
- Basis codes are display-mapped only in the Excel output: `NET` / `NET_PREMIUM_PERCENT` -> `Net Premium %`, `OD` -> `OD Premium %`, `FIXED_AMOUNT` -> `Fixed Amount`.
- Motor Payout Basis falls back to the stored Motor pay-in basis where the payout row has no dedicated basis, matching the current shared Motor commercial-basis UI behavior.
- Workbook ranges/styles/totals were expanded from AR to AV. Existing report filters, row limit and access scope remain unchanged.
- **IMPLEMENTED; REVERSIBLE APP-ONLY CHANGE. NOT MERGED, NOT DEPLOYED, NO DATABASE CHANGE.**

---

# Active continuation — Partner claim source parity (2026-09-19)

- Branch: `fix/partner-claim-source-classification`.
- Root cause: Partner `partner_app_list_claims` omitted `claims.policy_service_source`; the Partner claims page treated a missing value as External, so scoped internal claims could appear under External Claims.
- Fix: migration `20260919103000_partner_claim_source_classification.sql` extends the scoped RPC with canonical `policy_service_source`; Partner web typing consumes it; UI classification now treats only explicit `external` as External and all other/legacy-null values as Internal, matching Operations behavior.
- Rollback: `supabase/rollbacks/20260919103000_partner_claim_source_classification.sql`.
- Regression guard added to `apps/web-portal/scripts/partner-web-core-regression.mjs`.
- Evidence state: **IMPLEMENTED; PR/CI/schema application/merge/deployment pending.**

---

# Active continuation — Sarvam Voice Agent controlled live verification (2026-09-18)

- Single-opportunity INSUREIT -> Sarvam -> PSTN -> webhook -> CRM -> Partner UI closed loop is **VERIFIED** in production through two authorized internal External Renewal test opportunities.
- Trial 1 proved API cohort creation and live calling but failed callback projection because the campaign webhook URL was not present; its stale queued attempt was later reconciled through the existing `apply_external_renewal_voice_result(...)` contract using provider-export evidence.
- Trial 2, after the rotated webhook URL was saved, completed successfully: connected/completed provider event, normalized `already_renewed` result, CRM projection to `renewed_elsewhere`, and Partner UI closure.
- Actual dispatch auth is `X-API-Key`; PR #1978 merged as `229a597a405c285c218d2bd94ee6bf623a741671` and production deployment succeeded.
- Bulk calling/autonomous campaign control remains disabled. Next work is operational hardening, stale-attempt reconciliation visibility, campaign lifecycle automation, calling-hours/DND/retry policy, then tightly capped controlled batches.
- Detailed durable evidence and trial log: `docs/SARVAM_CONTROLLED_LIVE_TEST_2026_09_18.md`.
- Mandatory process: every material Voice Agent trial, success or failure, must update the relevant Markdown evidence/handoff before closure; never store phone numbers, secrets, raw transcripts, or full webhook payloads.

---

# Active continuation — Partner Portal multi-login (2026-09-18)

- Branch: `feat/partner-multi-login-access`, PR #1999.
- Requirement: one existing Partner Portal may be accessed by multiple independent email/password accounts, all resolving to the same Partner family/business scope.
- Implementation is additive: the original `intermediary_portal_accounts` row remains the protected Primary login; extra users live in `partner_portal_additional_users`.
- New route: `/intermediaries/portal-users/[intermediaryId]` lists Primary + Additional logins and supports Add Login, resend invitation, password reset, disable and enable for Additional users.
- Identity/activation RPCs are wrapped to resolve Additional logins before delegating to the preserved pre-feature implementation; Group/Branch and legacy Partner paths remain fallback behavior.
- Migration: `20260918114500_partner_multi_login_access.sql`; rollback: same version under `supabase/rollbacks`. Rollback restores the prior RPCs and leaves additional-user records inert/non-authorizing rather than deleting them.
- Dedicated schema workflow: `apply-partner-multi-login-access.yml`; production deploy gate mapping added.
- State: **IMPLEMENTED on refreshed PR branch only**. Migration is **NOT APPLIED**, PR **NOT MERGED**, feature **NOT DEPLOYED**.

---

## 2026-09-18 — Partner Web External Renewal Opportunity redesign
- **IMPLEMENTED** on branch `ui/partner-external-renewal-opportunity-redesign`.
- Redesigned `/partner/renewals/external/[id]` to the approved compact dashboard reference while preserving existing interactions, AI call, Policy Intake and closed-state contracts.
- No schema/database changes. No PR, merge, CI or deployment yet.

# Current Chat Handoff

> **Consolidated:** 2026-08-24 (IST)
>
> Read with `docs/INSUREIT_PROJECT_CONTEXT.md` and `docs/POLICY_OCR_GOOGLE_DOCUMENT_AI_HANDOFF.md`. Never store secrets, raw OCR text, policyholder PII, or complete policy documents here.

## Active track

## Claim workflow alignment boundary — user-approved 2026-09-03

**APPROVED SCOPE:** Align the customer-facing presentation and read model for internal claims with the existing external claim experience, but do not change the external claim workflow.

- External/self-managed claims remain customer-controlled exactly as they are today. Customers may enter milestone details, upload documents, and progress those claims at their discretion.
- Operations must not process or alter an external claim unless the customer explicitly requests assistance.
- An accepted assistance request is the deliberate conversion boundary: the claim becomes broker/internal-managed and then follows the Operations-controlled workflow.
- Do not backfill external claims into internal milestones, change their status semantics, restrict their existing customer actions, or replace their existing screens/storage behavior as part of internal alignment.
- Internal claims may reuse compatible customer-facing journey components, but all internal verification, rejection/reupload requests, surveyor deputation, insurer actions, approval, repair, delivery, settlement, and closure remain Operations-authoritative.
- `claim_service_mode`, `assistance_status`, and `current_status` remain separate concepts. Assistance acceptance may change service mode; ordinary internal workflow progress must not.

**DEPLOYED / VERIFIED:** the first safe alignment tranche added `packages/claim-journey` as the shared web/mobile internal projection for all 40 known claim statuses. Mobile internal claim detail/list distinguish customer action from Operations waiting, use document evidence and legacy aliases, and no longer update `claims.current_status` after customer uploads. External `claim_milestones`, screens and `save_self_managed_milestone` behavior are unchanged. PR #1153 merged at `b10801ece825c10af1eefc4a5507080b27986fdc`; migration workflow `33745731871` and production deployment workflow `33745812103` succeeded; Vercel deployment `Cna1HCuYtJ5FvceeApBhqdc2Xoip` reached success.

**DEPLOYED / VERIFIED:** Operations claim rows show projected customer stage/next owner, and accepted external assistance uses an explicit reviewed internal entry stage. Migration `20260903151000_reviewed_claim_assistance_intake.sql` validates and locks the request, preserves external source/milestones, and atomically records the decision, stage, history and activity.

**DEPLOYED / EXPO PUBLISHED:** all nine internal mobile journey stages are now clickable through a dedicated read-only route. Operations-owned fields render as locked/faded values; the route never writes milestones or claim status. Spot Intimation links to the existing initial-document uploader, while Claim Intimation embeds the existing five-section upload experience in broker-managed mode. The redundant generic internal Upload Documents action was removed from claim detail. External/self-managed route selection, fields and `save_self_managed_milestone` remain unchanged. PR #1161 merged as `c38a72e09483a592af93087c74bed9d5d1d70bde`; the exact released `main` snapshot was `afc533f9f629032cb6d2be6ebb01b30eb448cf9f`.

**APPLIED / DEPLOYED:** `@insureit/claim-journey` now owns the canonical 26-document Claim Intimation catalogue and legacy-name matcher. Mobile uploads, Operations request tasks and the web five-tab verification workspace consume the same Vehicle Docs, Driver Docs, Permit / Tax, KYC / Other and Forms groups. The web list now includes Spot Report and Estimate Copy. Migration `20260903170000_protect_verified_managed_claim_documents.sql` prevents customer deletion of Operations-verified broker-managed rows/storage objects while preserving self-managed deletion and replacement of pending/rejected managed files. Protected migration run `33751488467` applied and directly verified both policies after the verification-query correction in PR #1164.

**DEPLOYED / PUBLISHED EVIDENCE:** canonical web verification run `33749542027` and mobile verification run `33749541992` passed for the feature commit. Production workflow `33751553270` deployed `afc533f9f629032cb6d2be6ebb01b30eb448cf9f`; GitHub deployment `6243218301` reports success. Expo workflow `33751628079` published the same source to `preview`, runtime `0.2.0`, group `144f2c6a-e0e8-42b5-b7b6-af427b25d49e`.

**IMPLEMENTED / UNAPPLIED:** the active Operations `Survey Done` action now calls migration-backed RPC `complete_spot_survey` instead of separate direct writes that could report success without advancing the claim. Migration `20260903193000_complete_spot_survey_atomically.sql` locks an accessible broker-managed claim at `Surveyor Appointed`, advances it to `Final Documents Awaited`, and writes valid stage/history evidence in one transaction. The action verifies the returned status before redirecting, so the existing internal mobile Claim Intimation gate opens only after a confirmed transition. External/self-managed claims and milestone mutations are unchanged. The migration is not **APPLIED**, the code is not **DEPLOYED**, and no OTA is required because the mobile gate already recognizes `Final Documents Awaited`.

**UNVERIFIED ON DEVICE:** no Android device was connected through ADB during publication, so cold-launch and changed-screen verification remain blocked. Do not infer installed-app success from OTA publication alone. The implementation does not connect the pre-existing Operations “Submit Claim Intimation” button or invent a new status transition. Customer DO acceptance, payment-receipt semantics, rejection/reopen authority and SLA escalation still require approved contracts.

**DEPLOYED / VERIFIED:** production evidence exposed a false-success reconciliation case for an all-verified claim still at `Initial Documents Pending`. The fix makes all initial pending/submitted legacy variants eligible only after six-category verification, requires a confirmed RPC advancement before success, restricts the reconciliation button to those states, and renders success/error feedback with the correct tone. Migration `20260903160000_fix_initial_document_finalization.sql` was applied in workflow `33745731871` and included in the production deployment above.

## External policy claim linking

**IMPLEMENTED / APPLIED / DEPLOYED:** Operations claim details now resolve the claim's direct `external_policy_id` alongside ordinary `policy_id`, showing policy number, coverage dates, premium/IDV when present, and an authorized policy-copy link. New mobile external-policy uploads persist `customer_documents.external_policy_id`; older rows remain supported through `external_policies.document_storage_path`. Migration `202609030001_external_policy_document_link.sql` adds the nullable relationship and index. The isolated migration workflow applied and verified the relationship/index. Production deployment was completed for the merged queue release; latest GitHub deployment `6222655881` reports success at `https://insureit-fyg7hg0l8-insureit.vercel.app`.

Policy Onboarding OCR hardening remains an active workstream. Production portal is `https://portal.insureit.in`. Ordinary commits do not intentionally deploy production. After explicit `deploy now` or `finish and deploy` approval, dispatch the protected production workflow with the already-successful feature-PR verification run ID and verified commit; do not create a deployment-trigger commit/PR or repeat the full gate.

**IMPLEMENTED / NOT DEPLOYED:** Policy Onboarding OCR now treats Layout Parser network/transport exceptions as a structured-extraction fallback instead of failing the entire primary OCR request. Existing insurer refiners continue withholding table-dependent financial fields when structured evidence is unavailable. The onboarding OCR regression covers this fallback; live production behavior remains unverified until deployment and an authenticated upload.

**IMPLEMENTED, NOT DEPLOYED:** Policy Onboarding post-save policy-copy persistence was hardened in commit `c4d04cf8`. The save confirmation now carries the transactional policy UUID (`policy_id`) to the server upload action instead of resolving by policy code, and refreshes the policy register after upload/retry success so the stored `policy_documents` row is visible when the entry is reopened. Typecheck, lint (existing warnings only), and `git diff --check` passed; production build compiled but could not prerender `/invite` without configured Supabase environment variables.


- **2026-12-16 — Customer App Profile white surface and actionable KYC pulse:** Profile-only white safe-area, fixed heading, sticky stack and scroll surface; retain navy navigation and card styling. Native opacity-only blue border/glow pulse (2.4s cycle) on actionable KYC, stops on blur, review/approval, loading or reduced motion; noninteractive overlays, existing navigation/contact/document behavior retained. Source checks and 16 predicate cases passed; canonical regression extended. CI and device QA pending; no DB/API, merge, OTA or native build authorized.

## Claim process redesign — first slice implemented

**IMPLEMENTED, NOT DEPLOYED:** Sankalp-managed customers remain limited to Spot Intimation input; post-Spot operational handling remains unchanged. The web Spot Documents Verification checklist now aligns to the mobile Spot Intimation document contract: Accident Photo, RC Copy, Insurance Copy, Driver Licence, GR / Load Bill, and Accident Video. Legacy document labels remain recognized. Missing documents can be uploaded by operations through an **Upload** action; replacement remains available for existing files. Portal upload limits are 5 MB for documents and 50 MB for video.

This is intentionally a narrow step. No claim ownership, status-transition, RLS, migration, customer post-Spot permissions, or deployment behavior was changed.

**DEPLOYED / VERIFIED:** The follow-up visibility/recovery slice is merged and deployed. Operations renders every matched Accident Photo/Video/document row with its own preview and actions, recognizes legacy bulk attachment labels for classification, and removes the reupload action's stuck `Sending...` state by resetting explicit submission state on success or failure. Reupload writes surface stage/history/activity persistence errors instead of returning success-shaped responses. The mobile claim detail reads reupload activity and shows the affected document, reason, and an Upload replacement action. PR #1043 and deployment workflow `33603275421` delivered this slice.

**DEPLOYED / VERIFIED:** Claim-detail server rendering was hardened in PR #1045 and follow-up PR #1050. The remaining production crash was caused by interactive client forms using the React `form action` prop with inline callback functions; these were changed to explicit `onSubmit` handlers while preserving server-action calls. PR #1050 merged as `f51d367e48df35d122b86884fa00d12ee8498412`, canonical verification run `33609915719`, and production deployment workflow `33610213675`. Authenticated browser verification now successfully renders `/claims/8864a09a-d5b0-424f-8cd4-3b7deb877583` with multi-file accident photos and unclassified bulk attachments visible.

**DEPLOYED / VERIFIED:** Internal and external claims are now available through top-level Operations queue tabs, with only the selected type visible. Internal claims remain the default; external claims prioritize assistance requests. Search, status filtering, counts, and pagination are preserved. PR #1077 merged as `24c199a1863060add555f305fb59fdbf0b241d25`; canonical verification run `33631214420`; production workflow `33631556961`; GitHub deployment `6222655881` reports a completed production deployment.

**APPLIED / VERIFIED 2026-09-03:** The `claim-documents` Supabase Storage bucket now accepts the supported claim video MIME types (`video/mp4`, QuickTime, WebM, Matroska and AVI) while retaining the 50 MB limit. Migration `202609030002_allow_claim_video_uploads.sql` was applied and verified by protected workflow `33718163048`; the workflow was added in PR #1092 and merged as `0e4fc4675102e29d149a5a2f2e1c35483dd916ac`.

**IMPLEMENTED, NOT APPLIED:** Spot surveyor deputation now calls an atomic `depute_spot_surveyor` RPC. It locks and validates eligible claim stages, persists stage details/status/history/activity together, verifies the status transition, and exposes errors instead of returning success after an RLS-filtered or partial write. Migration `20260903120000_atomic_spot_surveyor_deputation.sql` also registers the `spot_surveyor_deputed` activity event. The migration still requires protected application and canonical web verification before merge/deployment.

**IMPLEMENTED, NOT DEPLOYED:** The active Spot Survey document-verification action was not advancing the claim after the final document was verified; it only marked the document and wrote verification records. It now checks all required initial documents and advances `Initial Documents Verification Pending`/submitted states to `Initial Documents Verified`, verifying the affected row and surfacing transition failures.

**DEPLOYED / VERIFIED:** The operations claim detail now includes a web-only nine-stage journey panel aligned to the existing mobile external-claim field contract. It preserves historical claim statuses, renames the final-document presentation to Claim Intimation, stores operations-entered stage values in `claim_stage_details`, updates insurer claim number on `claims`, enforces mobile-matching mandatory fields, and leaves customer document upload/replacement behavior unchanged. No mobile files, mobile workflow, migration, or production configuration changed. PR #1221 merged as `3da966bb011050501fcaa9373b332803c086f162`; canonical verification run `33839297746` passed for the feature commit `082baccc13bb23eaa9aeff729805c69921af861a`; protected production workflow `33842743911` completed successfully and Vercel accepted the deploy hook with HTTP 201. Final Vercel Ready status and live end-to-end claim testing remain unverified.

**IMPLEMENTED, NOT DEPLOYED:** Spot Intimation now contains editable Accident Date/Time and Spot Intimation Date/Time fields while retaining the original claim overview above the stage menu. Saved accident time updates `claims.accident_at`, saved Spot Intimation time is read from `claim_stage_details`, and the unexplained raw bottom stage-detail panel was removed. The existing Spot Intimation Document Verification layout was not changed.

**IMPLEMENTED, NOT DEPLOYED:** Internal Operations Spot Intimation parity now uses a normalized `claim_stage_details` contract (`incident_at`, `spot_intimation_at`, `driver_name`, `driver_phone`, `location`) with legacy fallbacks. The selected stage now controls the rendered form, preventing Claim Intimation fields from appearing under Spot Intimation. Managed-only saves enforce the mobile chronology rules and synchronize the overview; external/self-managed claims and `claim_milestones` remain unchanged. Focused typecheck and claim-journey regression checks pass.

**IMPLEMENTED, NOT DEPLOYED:** The internal Spot Intimation editor now keeps all five inputs on one desktop row, places its save action below Document Verification, removes the duplicate driver/location strip from the stage view, uses a compact success dialog, expires browser-location errors after three seconds, and preserves India-local date/time values during save to prevent clock shifts.

**IMPLEMENTED, NOT DEPLOYED:** The Spot Intimation success dialog now has independent dismissal state. The OK action closes the dialog before refreshing, and a new save resets the dismissal state so the confirmation remains usable across repeated saves.


- **2026-12-15 — Customer App Add Vehicle red required markers:** RC Number now has a red asterisk; Manufacturer, Model, Manufacturing year and Vehicle class markers use #DC2626 without changing label styling. Shared selector opts in only on Add Vehicle; optional fields, existing validation, fetch/save and layout unchanged. Regression coverage updated; Prior mobile and web CI passed; fresh CI and installed-device QA pending. Merge and production OTA authorized; no database or native build changes.

## Active performance remediation

**IMPLEMENTED, NOT DEPLOYED:** feature branch `perf/safe-remediation-foundation` adds Vercel Speed Insights, replaces the 224 KB remote GitHub brand mark with a local 14.5 KB WebP, and adds hover/focus prefetch only for common read routes. Typecheck, lint (zero errors; existing warnings), production build, and `git diff --check` passed locally. No production data, Supabase schema/RLS/storage, Vercel region, environment, permission, or business workflow was changed.

The current audit baseline, staged fix order, safety gates, and deferred region/database/upload/query work are in `docs/PERFORMANCE_REMEDIATION_PLAN_2026_08_24.md`. The short user actions are in `docs/PERFORMANCE_OWNER_TODO_2026_08_24.md`. Do not deploy without the canonical feature-PR verification gate and explicit user instruction.

## Mobile Expo preview

**DEPLOYED / DEVICE-VERIFIED:** External claim contrast was corrected and published. Dark external-claim headers now use a generated white variant of the existing INSUREIT shield asset, `STEP X OF 9`/stage title/subtitle use light colors, and the decorative diagonal backdrop is disabled only for these stages so the header text is not obscured.

```text
Source commit: 671aa9b1a7d4a8e075375913ede95f210206d1f6
Update group ID: 2bd4c38e-651d-4950-89a9-a60dbda9bf6f
Android update ID: 01a01a03-06b5-7406-94fb-74802dbb5455
iOS update ID: 01a01a03-06b5-7ca9-803c-29d6a7404d3f
Runtime version: 0.2.0
GitHub Actions run: 32253021080
```

Android device `00078344S000834` completed two cold launches with no matched fatal/runtime errors. Captures were saved as session artifacts `insureit-external-claim-current.png`, `insureit-external-claim-contrast.png`, and `insureit-external-claim-stage-contrast.png`; the last reached the stage route but showed an unavailable milestone because the test deep-link claim ID was not valid.

**DEPLOYED / DEVICE VERIFICATION BLOCKED:** The external claim stage UI refinement was published to Expo `preview` runtime `0.2.0`. The shared stage header now supports the navy reference treatment, claim-update context is a navy banner, and the same visual hierarchy is applied across the nine stages and document vault without changing claim persistence or navigation.

```text
Source commit: 5a29351fef7ec68bb9c6b25797fe88f8aadd2ac7
Message: Refine external claim stage visual hierarchy
Update group ID: 1de9d0d4-e1c9-44c1-b9d3-f3c4afd2e086
Android update ID: 01a019f6-141d-7dd3-8bd2-b423a1292389
iOS update ID: 01a019f6-141d-74d5-9fa0-273aee6901e3
Runtime version: 0.2.0
GitHub Actions run: 32251824563
```

Typecheck, focused ESLint, web export, and `git diff --check` passed. Device verification is pending because `adb devices -l` currently reports no connected Android device.

**DEPLOYED / DEVICE-VERIFIED:** Start Claim artwork was wired into the live route and published to Expo `preview` runtime `0.2.0`.

```text
Source commit: 4aedc96e4c9dee6f6beb270ae993e25d06c25a66
Message: Render Start Claim artwork
Update group ID: e1cad678-a328-44cd-ba9f-b147fb1657d8
GitHub Actions run: 32247962686
```

The previously present `start-claim-hero.png` and `start-claim-footer-scene.png` assets were not referenced by `app/customer/start-claim.tsx`; the route now renders both. Typecheck, focused ESLint, web export, and diff checks passed. Android device `00078344S000834` displayed the Start Claim hero artwork after the OTA and reached Claim Intimation without matched fatal/runtime errors. The temporary publish workflow was removed after use.

**DEPLOYED / DEVICE-VERIFIED:** The current `main` mobile source was republished to Expo `preview` to ensure the refined Start Claim, Spot Intimation, Spot Status, Claim Intimation/Claim Detail, and supplied artwork are in the active update bundle.

```text
Source commit: 5335457b155f66e0a9176616628daa20a469a8de
Message: Republish current main claim workflow refinements
Update group ID: e3bb930a-e969-436e-9558-f74fa57f8f25
Android update ID: 01a019c5-5f37-79d8-a5ce-7553b6f6b54a
iOS update ID: 01a019c5-5f37-7899-93a9-e1c99c80a7f4
Runtime version: 0.2.0
GitHub Actions run: 32247346118
```

The external workspace comparison found no separate page or artwork hashes missing from committed `main`; the republish ensured the current source is the active preview bundle. Android device `00078344S000834` completed two cold launches without matched fatal/runtime or missing-environment errors and rendered the restored dashboard with custom artwork. Claim-screen navigation was not re-run after this cold launch.

**DEPLOYED / DEVICE-VERIFIED:** The committed mobile preview state was restored and published to Expo `preview` from runtime-compatible source commit `8816aad97cde2e839980dd943e7757c0ce86c636`.

```text
Message: Restore mobile preview app state
Update group ID: 22f4d8ae-3416-44e1-a406-aec9d412d00a
Android update ID: 01a019b8-b75b-79b4-a874-25b5b9a438f2
iOS update ID: 01a019b8-b75b-7b78-b08a-c8de53f3b653
Runtime version: 0.2.0
GitHub Actions run: 32246220731
```

The protected GitHub Actions publish used the EAS `preview` environment. Connected Android device `00078344S000834` completed two cold launches without matched fatal/runtime or missing-environment errors, and a fresh screenshot verified the restored external Claim Journey at Claim Intimation with the shared navy customer bottom navigation.

**DEPLOYED / ADB VERIFICATION BLOCKED:** The external-claim Spot Status/Claim Tracker action row was refined as the next OTA after the accident-time-picker baseline.

```text
Source branch: mobile/timepicker-spot-actions
Source commit: 2a442b90a7ed9c14d496ff432e698ccef9b64edc
Base commit: 82780eb19151fc8acda6525489bd4bd18ea04687
Message: Refine external claim spot status actions
Update group ID: 7e49b25d-f0f6-4993-b630-6d072d29b192
Android update ID: 01a00e9b-4074-7469-b4f3-1b94da589f4f
iOS update ID: 01a00e9b-4074-7335-838a-c3b8be8e28a0
Runtime version: 0.2.0
```

Included change: for external/self-tracked claim detail, the `Get Help` quick action was removed and `Update Current Stage` plus `Request Assistance` now render as two equal side-by-side columns. Sankalp-managed claim actions are unchanged.

Verification:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/claim-detail.tsx app/customer/self-managed-spot-status.tsx app/customer/request-claim-assistance.tsx --quiet
npx eas-cli update:list --branch preview --limit 2 --json --non-interactive
```

Expo publish succeeded and loaded mobile `.env`. ADB device verification is still pending because `adb devices` showed no connected device immediately after publish.

**DEPLOYED / VERIFIED:** At the user's explicit request, Expo preview was rolled back to the exact accident-time-picker OTA state. Later hero-fix groups are superseded for now.

```text
Source commit shown by EAS: 82780eb19151fc8acda6525489bd4bd18ea04687
Original source group republished: 662027d5-685b-4032-a1ab-7adca9b43ec1
Message: Rollback preview to accident time picker state
Update group ID: 41f252be-a386-4107-99a1-3078d283003a
Android update ID: 01a00e5c-f990-7740-82a6-e4eb0042ba9f
iOS update ID: 01a00e5c-f990-7a0b-9cef-dd9ac1a44579
Runtime version: 0.2.0
EAS metadata: `isGitWorkingTreeDirty: true` because this is an exact republish of the prior dirty OTA bundle.
```

Verification:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/policy-detail.tsx app/customer/self-managed-claim.tsx --quiet
npx eas-cli update:list --branch preview --limit 2 --non-interactive
ADB two cold launches on Android device 00078344S000834
```

ADB verification confirmed the installed app starts cleanly and renders the recovered time-picker-era dashboard. Superseded groups `4e75c429-aa00-4477-bf78-7099897d13ce` and `720ee831-f0ee-4a64-a266-bdd267cffad3` were later hero-fix attempts; do not treat them as current unless the user explicitly asks to move forward again.

**BUILT / DOWNLOAD VERIFIED:** An Android internal APK baseline was built from the time-picker source point so future preview OTA updates can continue from this runtime/channel baseline.

```text
EAS build ID: 2a32890c-3ffe-464c-8efa-5452937cd675
Build profile: preview
Distribution: internal
Artifact type: APK
Source commit: 82780eb19151fc8acda6525489bd4bd18ea04687
Channel: preview
Runtime version: 0.2.0
Android build versionCode: 6
Artifact URL: https://expo.dev/artifacts/eas/R20RhbUSXx3qWoUpWlc6IdSqMtX5hZqH1WSt98lMik8.apk
Local artifact: apps/mobile-app/insureit-timepicker-preview-v6.apk
```

The APK artifact was downloaded locally. ADB install verification was blocked because the connected Android device disconnected after the download; reconnect USB debugging before installing/verifying this APK on-device.

**DEPLOYED / VERIFIED:** After failed rebuild-style rollbacks, the `preview` channel was recovered to the user-identified intended mobile state: external claim Spot Intimation/Incident Report refinement with accident time picker. This was restored by republishing the exact prior dirty OTA bundle, preserving dirty-only mobile changes that are not reconstructible from the displayed Git commit alone.

```text
Source commit shown by EAS: 82780eb19151fc8acda6525489bd4bd18ea04687
Original source group republished: 662027d5-685b-4032-a1ab-7adca9b43ec1
Message: Restore working external claim time picker state
Update group ID: 5a9329d3-536f-4cba-b8b4-90fb9f41446f
Android update ID: 01a00e24-411a-7e2b-916f-661d370bef09
iOS update ID: 01a00e24-411a-72e3-bc14-ce4fd40a95ee
Runtime version: 0.2.0
EAS metadata: `isGitWorkingTreeDirty: true` because this is an exact republish of a prior dirty OTA bundle.
```

Verification:

```text
npx eas-cli channel:view preview --json
ADB cold launches on Android device 00078344S000834
```

ADB two-launch verification completed without `Missing mobile app environment configuration`; dashboard rendered; external claim tracker opened and showed the current Spot Status stage. Rebuilt/exact groups tied to `e68ed658-b0a0-4b3a-a6a5-2b66e42f67a5` showed `Missing mobile app environment configuration`; do not use that group as the stable recovery point even though it appears later in Expo history than `662027d5`.

**SUPERSEDED BY ROLLBACK ABOVE:** Policy Detail hero-height fix was committed and published to Expo preview on 2026-08-17 (IST), branch/channel `preview`, runtime `0.2.0`.

```text
Source commit: 15d87986e1264a1ab8b7e5a58b9d9723823c53c4
Message: Hotfix policy detail hero env publish
Update group ID: 8739257d-7689-48f3-aae7-bf0537a438fb
Android update ID: 01a00e0e-c852-72df-a9d1-3dd5cf893bae
iOS update ID: 01a00e0e-c852-739b-99fc-b92ee521668a
Runtime version: 0.2.0
EAS metadata: `isGitWorkingTreeDirty: false`
```

Included changes:

- Policy Detail content is wrapped in a non-flex content stack so the hero card no longer inherits spare ScrollView height.
- The hero action row is content-sized and full-width without stretching the card.
- The latest external-claim refinement from commit `82780eb19151fc8acda6525489bd4bd18ea04687` remains in history before this fix.

Verification:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/policy-detail.tsx --quiet
npm --workspace apps/mobile-app run build:web
npx eas-cli channel:view preview --json
ADB two cold launches on Android device 00078344S000834
```

ADB screenshots confirmed the current dashboard, policies list, and Policy Detail screen render on the installed preview app. The Policy Detail hero now renders compactly without the prior large blank expanded area.

**LEARNING:** bad update group `252d828a-aa21-43af-ad3d-25a209e84955` was published from the same source commit before the ignored mobile `.env` was present in the clean worktree. It crashed with `Missing mobile app environment configuration` and caused the device to recover through cached/older bundles until a second cold-launch cycle applied the superseding group `8739257d-7689-48f3-aae7-bf0537a438fb`. Future clean worktree publishes must ensure Expo CLI logs `env: load .env` / `env: export EXPO_PUBLIC_*` before bundling.

**DEPLOYED / VERIFIED:** Expo preview OTA was restored on 2026-08-17 (IST) to the latest `main` mobile state for project `antnish/insureit-mobile`, branch `preview`, runtime version `0.2.0`. This supersedes the temporary hotfix group `eb212c22-3ab5-4c40-9703-49c3c33934e1`, which was valid for crash recovery but was behind later mobile UI work.

**DEPLOYED / PARTLY DEVICE-VERIFIED:** The external claim step/header/time-picker refinement was committed and republished from a clean worktree on 2026-08-17 (IST), superseding dirty update group `6e438b8d-e179-4729-97a6-47005efa298a`.

```text
Source commit: 82780eb19151fc8acda6525489bd4bd18ea04687
Message: Clean worktree: external claim steps and time picker
Update group ID: e68ed658-b0a0-4b3a-a6a5-2b66e42f67a5
Android update ID: 01a00c6d-e57a-7ce3-9d97-9ba72f1e69cb
iOS update ID: 01a00c6d-e57a-7532-9394-aaa12c76b1aa
Runtime version: 0.2.0
EAS metadata: `isGitWorkingTreeDirty: false`
```

Included changes:

- Removed the duplicate Start Claim `Vehicle` section label below `Select the vehicle`.
- Removed `EXTERNAL CLAIM` from self-managed claim step headers.
- Shortened Spot Intimation copy and changed the policy context label to `EXTERNAL POLICY`.
- Replaced manual `HH:MM` accident-time entry with a modal hour/minute picker while preserving stored `HH:MM`.

Verification before publish:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/start-claim.tsx app/customer/self-managed-claim.tsx app/customer/self-managed-milestone.tsx app/customer/self-managed-spot-status.tsx --quiet
git status --short
```

ADB verification before the clean re-publish confirmed the dirty OTA had applied the visible Start Claim label removal on the connected device. Final ADB verification after clean group `e68ed658-b0a0-4b3a-a6a5-2b66e42f67a5` was blocked because the Android device disconnected from ADB during the two-launch verification step. Reconnect USB debugging and run the required two cold launches before claiming on-device verification for the clean group.

```text
Source commit: 7395d226db77790da26746e9b0d958379a2d7946
Message: Restore preview to latest mobile main
Update group ID: ac47a84f-fd32-4c6e-9010-aebcac01e21e
Android update ID: 01a00c3d-db88-7936-83d4-41543d8a72f8
iOS update ID: 01a00c3d-db88-721f-9d6c-5069b6a90c07
EAS Dashboard: https://expo.dev/accounts/antnish/projects/insureit-mobile/updates/ac47a84f-fd32-4c6e-9010-aebcac01e21e
```

Included changes:

- Latest committed mobile dashboard, vehicle art, My Vehicles, empty-policy CTA, and claims/policy flow refinements from `main`.
- Policy Detail mobile hero layout no longer expands into a tall blank card below its filled content.
- External Start Claim vehicle/policy selection refinement is present in the installed preview app, including the newer dropdown vehicle selector, Add Policy action, no-policy state, and disabled continue action.

Verification:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/add-policy.tsx app/customer/add-vehicle.tsx app/customer/claim-detail.tsx app/customer/home.tsx app/customer/policies.tsx app/customer/policy-detail.tsx app/customer/request-claim-assistance.tsx app/customer/self-managed-claim.tsx app/customer/self-managed-documents.tsx app/customer/self-managed-milestone.tsx app/customer/self-managed-spot-status.tsx app/customer/start-claim.tsx app/customer/vehicle-detail.tsx app/customer/vehicles.tsx --quiet
npm --workspace apps/mobile-app run build:web
npx eas-cli update:list --branch preview --limit 1 --json
adb shell monkey -p com.insureit.mobile -c android.intent.category.LAUNCHER 1
```

ADB verification on connected Android device `00078344S000834` confirmed the installed app opens after the restored OTA, two fresh launches log `Running "main"` without `Missing mobile app environment configuration` or `AndroidRuntime` fatal exceptions, the later dashboard renders with fleet summary/coverage ring/quick actions/claims card, and the refined Start Claim screen renders with dropdown vehicle selector, Add Policy action, no-policy state, and disabled continue action.

**LEARNING:** publishing a clean Expo OTA from an isolated worktree without injecting the mobile `EXPO_PUBLIC_*` environment produced bad update group `a72bd2f4-83ee-4a50-840e-55196b419296`, which crashed on first launch with `Missing mobile app environment configuration`. The follow-up crash hotfix group `eb212c22-3ab5-4c40-9703-49c3c33934e1` restored environment config but was behind later mobile UI work. When publishing from a clean/temporary worktree, load the same mobile public environment used by the normal `apps/mobile-app` workspace and publish from the intended latest source state. Do not commit or record the actual values.

**LEARNING / REQUIRED MOBILE OTA VERIFICATION:** An Expo dashboard update with Android `Downloads > 0` and `Known launches: None` means the installed app has fetched the update but has not launched that bundle yet. Do not tell the user a preview OTA is reflected on-device based only on the dashboard, `eas update:list`, or a download count. After publishing to `preview`, verify the latest group, then force-stop and relaunch the installed package twice over ADB (`com.insureit.mobile`) and inspect the affected screen or logs. Expo Updates commonly downloads a bundle on one cold start and applies it on the next cold start. Prefer publishing from a committed mobile source state so EAS shows `isGitWorkingTreeDirty: false`; if a dirty publish is unavoidable, record exactly which local files were dirty and verify the device UI directly.

**DEPLOYED:** Expo preview OTA update published on 2026-08-15 for project `antnish/insureit-mobile`, branch `preview`, runtime version `0.1.0`.

```text
Source commit: ec286da421c3062d9faad8caf3c270c3b8aa5906
Message: Unified bottom tabs and compact detail screens
Update group ID: 0d4cdae8-3cc2-43f9-9d76-661bb0c2fb58
Android update ID: 01a003f4-89f9-741a-a116-22c8ec1b1e52
iOS update ID: 01a003f4-89f9-747b-a2a8-804a11bb6171
EAS Dashboard: https://expo.dev/accounts/antnish/projects/insureit-mobile/updates/0d4cdae8-3cc2-43f9-9d76-661bb0c2fb58
```

Included changes:

- Vehicle Detail and Policy Detail were redesigned into compact app-style pages.
- Customer bottom navigation now uses one shared `UniversalBottomTabs` component across shared `Screen`, customer Home, group Home, and group page shell.
- Individual customer bottom tabs are `Home / Policies / Vehicles / Support / Profile`.
- The universal bottom bar hides while the keyboard is open to avoid the previous lifted/stuck bottom-menu behavior.
- External policy flows remained intact: `external_policies`, `externalPolicyId`, and `create_self_managed_external_claim` references were verified after the change.

Verification before publish:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint components/ui.tsx app/customer/home.tsx components/group/group-home-screen.tsx components/group/group-page-shell.tsx components/customer-dashboard/index.tsx app/customer/vehicle-detail.tsx app/customer/policy-detail.tsx --quiet
npm --workspace apps/mobile-app run build:web
```

**DEPLOYED:** A follow-up Expo preview OTA update published on 2026-08-15 redesigned My Policies to match the current Claims page visual pattern.

```text
Source commit: 8b423a7eb6c9be60589f6b67c8c594d1f0c03cd8
Message: Redesign My Policies like Claims
Update group ID: 44cd3fd2-0898-4776-ab20-ac69cb277915
Android update ID: 01a00401-60c1-7ba2-b46a-842b384896b8
iOS update ID: 01a00401-60c1-7507-81ee-46d80fe8f995
EAS Dashboard: https://expo.dev/accounts/antnish/projects/insureit-mobile/updates/44cd3fd2-0898-4776-ab20-ac69cb277915
```

Included changes:

- `apps/mobile-app/app/customer/policies.tsx` now uses the Claims-style search section, counted filter chips, tone-colored cards, accent bar, status icon, status badge, number boxes, info rows, warning strip, and footer CTA.
- The policy data flow was preserved: SIBL policies and `external_policies` are still merged, sorted by `end_date`, and detail navigation still passes `{ id, source }`.

Verification before publish:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/policies.tsx --quiet
npm --workspace apps/mobile-app run build:web
```

**DEPLOYED:** A follow-up Expo preview OTA update published on 2026-08-15 normalized the global customer screen top spacing.

```text
Source commit: a448b38268a216fd2c780d894f0cd8caec268a37
Message: Normalize mobile top spacing
Update group ID: 54587825-98d0-44d4-bb78-a57238f6bfa0
Android update ID: 01a0043d-6ae0-7c26-89a5-3224cf208123
iOS update ID: 01a0043d-6ae0-79d2-8a11-189ac0c4e24d
EAS Dashboard: https://expo.dev/accounts/antnish/projects/insureit-mobile/updates/54587825-98d0-44d4-bb78-a57238f6bfa0
```

Included changes:

- Shared `Screen` now supports global `topSpacing` variants (`default`, `compact`, `tight`, `legacy`) and the default branded-header gap was reduced.
- Manual first-section negative top margins were removed from major customer pages, including Policies, Claims, Vehicles, Vehicle Detail, Policy Detail, Support, Add Vehicle, Add Policy, Renewals, Profile, support-ticket pages, and self-managed claim pages.
- Tiny internal negative offsets for suggestion/helper panels were intentionally left unchanged because they are not header-gap compensation.

Verification before publish:

```text
npm --workspace apps/mobile-app run typecheck
npx eslint components/ui.tsx app/customer/claims.tsx app/customer/policies.tsx app/customer/support.tsx app/customer/vehicle-detail.tsx app/customer/policy-detail.tsx app/customer/vehicles.tsx app/customer/help-faqs.tsx app/customer/raise-support-ticket.tsx app/customer/support-ticket-detail.tsx app/customer/add-policy.tsx app/customer/add-vehicle.tsx app/customer/renewals.tsx app/customer/profile.tsx app/customer/request-claim-assistance.tsx app/customer/report-accident.tsx app/customer/upload-documents.tsx app/customer/start-claim.tsx app/customer/self-managed-documents.tsx app/customer/self-managed-milestone.tsx app/customer/self-managed-spot-status.tsx --quiet
npm --workspace apps/mobile-app run build:web
```

**DEPLOYED:** An Expo preview OTA update published on 2026-08-16 refined the mobile app's external/self-managed claims UI only. Sankalp-managed claim rendering and all claim workflow logic, statuses, and RPCs were left unchanged.

```text
Source commit: 00c1069cd0a4936e94c7efe94778e0e3ac7d0285
Message: External claims UI: consistent self-tracked identity, reduced Sankalp comparisons, simplified document vault
Update group ID: d11876b5-c137-452e-97c5-dce068619f51
Android update ID: 01a00be1-921f-7c59-aff7-9223943999af
iOS update ID: 01a00be1-921f-7048-bac5-0b01ce056f4a
Runtime version: 0.2.0
EAS Dashboard: https://expo.dev/accounts/antnish/projects/insureit-mobile/updates/d11876b5-c137-452e-97c5-dce068619f51
```

Included changes (external/self-managed claims screens only):

- `apps/mobile-app/app/customer/self-managed-claim.tsx` — restructured Spot Intimation header (`External Claim · Step 1 of 9`), policy-context card, and form section styled through `AppBadge`/`Card` instead of inline hex styles.
- `apps/mobile-app/app/customer/claim-detail.tsx` — added an external-claim-only visual branch (`selfManaged` flag) with its own tone/badge/copy; Sankalp-managed rendering path is unchanged.
- `apps/mobile-app/app/customer/self-managed-milestone.tsx`, `self-managed-spot-status.tsx` — replaced repeated "Sankalp Managed" comparison copy with milestone-focused guidance; standardized the Self Tracked badge via `AppBadge`.
- `apps/mobile-app/app/customer/request-claim-assistance.tsx` — header now reads "External Claim" with an `AppBadge`.
- `apps/mobile-app/app/customer/self-managed-documents.tsx` — Document Vault now renders only milestones that accept documents (removed empty stage cards) and visibly locks uploads once claim assistance is accepted.

Because the working tree also contained unrelated in-progress policy/vehicle edits, this release was built from an isolated detached `git worktree` (`../InsureIT-claims-release`, based on commit `00c1069c`) containing only the six files above, with its own clean `npm ci` install, so the OTA published exactly the reviewed external-claims scope and nothing else. That temporary worktree has been removed after publishing; the main workspace's other in-progress changes were not touched, committed, or reverted.

Verification before publish (isolated release worktree):

```text
npm --workspace apps/mobile-app run typecheck
npx eslint app/customer/self-managed-claim.tsx app/customer/claim-detail.tsx app/customer/self-managed-milestone.tsx app/customer/self-managed-spot-status.tsx app/customer/request-claim-assistance.tsx app/customer/self-managed-documents.tsx --quiet
npm --workspace apps/mobile-app run build:web
npx eas-cli update:list --branch preview --limit 1 --json
```

A separate master-data administration change was added on 2026-08-12: protected deletion controls for existing customers, vehicles, policies, and claims are available only to the `it_super_user` role in the Customers, Vehicles, Policies, and Claims registries. Customer/vehicle/policy deletion and the later claim-delete extension are both deployed to production.

Insurance Company master-data navigation was added and deployed on 2026-08-12. The canonical insurer master route is now under Master Data at `/master-data/insurance-companies`, with the create route at `/master-data/insurance-companies/new`; legacy `/insurance-companies` routes still exist for compatibility.

Production evidence:

```text
Feature commit: d57a8c65ad82e902ef6e79d4b9b264f30b37cdbd
Production trigger commit: 5f84ad14368cbaa9d70c2990d1794499d4aa609b
GitHub Actions production run: 31588015641
Verification gate: success
Deploy hook job: success
Vercel deployment: dpl_CWAT5kA1msyNUkhjguAHPcUPkq17
Vercel state: READY
Vercel URL: insureit-5ro2cs638-antnish1s-projects.vercel.app
Production alias: portal.insureit.in
Production smoke: unauthenticated GET /master-data/insurance-companies and /master-data/insurance-companies/new returned 307, expected auth redirect.
Runtime errors: no route-scoped Vercel runtime errors found in the selected post-deploy window.
```

Live Supabase readiness was verified before deployment: `insurance_companies` and `insurance_company_aliases` exist with RLS policies and indexes, with 37 companies, 35 active companies and 50 aliases. No database migration was required for this feature.

Policy Onboarding registration-pending vehicle support was implemented and deployed on 2026-08-12. Section 02 now has a compact `Registered / Unregistered` toggle in the top-right header, defaulting to `Registered`. In `Unregistered` mode, the registration field is disabled/optional, AuthBridge lookup is disabled, and chassis plus engine numbers are required.

Supabase project `ilzhsfqqjyppzzvfscmh` has the backend RPC support applied:

```text
20260812170500_policy_onboarding_unregistered_vehicle_mode.sql
20260812171500_fix_unregistered_vehicle_chassis_lookup.sql
20260812173500_fix_unregistered_vehicle_validation.sql
```

Live function verification confirmed `onboard_motor_policy(jsonb)` reads `vehicle.registrationMode`, stores `REGISTRATION PENDING` in the non-null policy snapshot registration field, preserves registered lookup by `vehicle_no_normalized`, uses chassis lookup for unregistered vehicles, and no longer contains the old `Insured name, valid 10 digit phone and registration number are required.` validation message. The Supabase connector rejected a longer cleanup-in-same-statement smoke query, so no live create/delete data smoke was completed.

Production deployment evidence:

```text
Feature commit: d2b52254a54b780e4f94c9f0d625013014101137
Supabase validation hotfix commit: 38468e18be13d2b5f7e6e395bc49b708ab7175ab
Production trigger commit: 0aa17920483cb37ec6794d0109ad2a9c1a00b7dc
GitHub Actions production run: 31595290043
Verification gate: success
Deploy hook job: success
Vercel deployment: dpl_ELqa7BwMfx7ccYuC4rHkK9VjMrso
Vercel state: READY
Vercel URL: insureit-9827schml-antnish1s-projects.vercel.app
Production alias: portal.insureit.in
Production smoke: unauthenticated GET /policies/new returned 307 to /login?next=%2Fpolicies%2Fnew.
Runtime errors: no /policies/new route-scoped Vercel runtime errors found in the selected post-deploy window.
```

## Sales hierarchy portfolio visibility

**IMPLEMENTED / VERIFIED:** reporting-hierarchy access now resolves business through assigned intermediaries instead of stopping at employee-owned customers.

Required business rule:

```text
employee reporting hierarchy
  -> intermediary/Partner assigned to any employee in scope
  -> intermediary-linked customers OR customers on policies carrying that intermediary code
  -> related vehicles, policies and claims
```

This means a Sales Head can see portfolio records generated by a Partner assigned to an RM anywhere below the Sales Head in the employee reporting tree. The RM can see the same Partner portfolio within the RM's own scope. Organization-wide access is not granted by this rule.

Implementation:

- `apps/web-portal/lib/employee-access-scope.ts`
  - hierarchy employees are still resolved recursively from `employees.reporting_manager_id`;
  - accessible intermediaries are resolved from both direct intermediary assignments and `posp_misp_onboarding_profiles` associate assignments;
  - accessible customers are the union of employee-owned/assigned customers, `intermediary_customer_links`, and policy customers whose `policies.intermediary_code` belongs to an accessible intermediary.
- Customers already consume this common customer resolver.
- Vehicles now filter by accessible `customer_id` using capability `view_vehicles`.
- Policies now filter by accessible `customer_id` using capability `view_policies`.
- Claims register now filters by accessible `customer_id` using capability `view_claims`.
- Claim detail and claim-document open routes independently re-check the same hierarchy scope server-side before using the admin client.
- Relationship Manager role defaults now include `view_vehicles`, `view_policies`, and `view_claims` so an RM can open the portfolio pages without separate manual grants. Custom access overrides can still narrow scope/capability.

Feature commits:

```text
89b0dd5d454a5d87c254942444f7f6905901a098  resolver
69595a39aaf19d4fd37456d826766b10628175b7  RM view capabilities
4db02f78b13dea2bcfc9b063707415902604e3f2  vehicles scope
4a427f8f74d3b95ee6ee75e2e2d3f2e2da6dd001  policies scope
48f6a5f51b877266e2d5ce2b7aaaac3c030f21a8  claims register scope
969565b5131f8ff766a1c4b4be0e7e181ea6f93c  claim detail authorization
838d283eefe2c52c4b35f54b13e11437ed79e200  claim-document authorization
```

Live Supabase validation of the user-provided hierarchy example confirmed:

- Sales Head Jatin -> RM Parsottam through `employees.reporting_manager_id`.
- Anmol Wadhwa's onboarding profile is assigned to Parsottam.
- Anmol's intermediary/partner code is present on four policies.
- Jatin hierarchy resolution: Anmol in scope, 4 portfolio customers, 4 Anmol-linked policies, 4 vehicles, 0 current claims.
- Parsottam self resolution: Anmol in scope, the same 4 portfolio customers, 4 Anmol-linked policies, 4 vehicles, 0 current claims.
- There is currently no Anmol-linked claim to use as a positive live claim-row example; claim authorization uses the same customer-scope resolver.

Final verification for complete feature head `838d283eefe2c52c4b35f54b13e11437ed79e200`:

```text
GitHub Actions: Verify web portal
Run: 31593047827
Result: SUCCESS
Access Control V2 catalogue regression: passed
Access Control V2 scope/compatibility regression: passed
Access Control V2 portal lifecycle regression: passed
Employee portal governance regression: passed
IFFCO structured regression: passed
IFFCO regression: passed
Digit regression: passed
New India regression: passed
Typecheck: passed
Lint: passed
Production build: passed
```

Production concurrency note:

- No hierarchy-specific production trigger was intentionally created in this work.
- While the feature was being implemented, another already-approved production release created trigger commit `024e4dfcf06c013d1d0ae60d1cb072e06d995057` as a child of hierarchy commit `48f6a5f51b877266e2d5ce2b7aaaac3c030f21a8`.
- That unrelated production workflow `31592731421` passed and Vercel deployment `dpl_7tJswnmWByGdtqRZ327VsLxtfaCV` reached READY on `portal.insureit.in`.
- Therefore production currently includes the hierarchy resolver, RM role capabilities, and scoped Customers/Vehicles/Policies/Claims-register behavior through `48f6a5f...`.
- Production does **not** yet include the later claim-detail and claim-document authorization commits `969565...` and `838d283...` unless a subsequent deployment includes them.
- Do not trigger another production release for these final two commits without a new explicit user `deploy now` / `finish and deploy` instruction.

## IT Super User master-record and claim deletion controls

Implemented on `main` on 2026-08-12.

Files:

```text
apps/web-portal/app/master-record-delete-actions.ts
apps/web-portal/components/it-super-user-delete-panel.tsx
apps/web-portal/app/customers/page.tsx
apps/web-portal/app/vehicles/page.tsx
apps/web-portal/app/policies/page.tsx
apps/web-portal/app/claims/page.tsx
```

Security and behavior rules:

- The deletion panel renders only when the authenticated server profile role is exactly `it_super_user`.
- The server action independently re-authenticates and rejects every role except exact `it_super_user`; UI visibility is not the security boundary.
- Deletion uses the server-only Supabase admin client only after this exact role check.
- The UI requires selecting the exact record and typing `DELETE` before permanent deletion.
- Customer deletion is blocked while linked vehicles, policies, or claims exist.
- Vehicle deletion is blocked while linked policies or claims exist.
- Policy deletion is blocked while linked claims exist.
- Claims can be explicitly deleted by `it_super_user` so the dependency chain can be cleared before deleting a policy, vehicle, or customer.
- Claim deletion deletes only the selected claim as the root record. Existing database `ON DELETE CASCADE` relationships remove linked claim metadata rows; linked policy, vehicle, and customer remain intact.
- Before claim deletion, claim-document storage bucket/path metadata is collected. After database delete succeeds, the server makes a best-effort cleanup of corresponding stored files.
- Successful deletion writes an `audit_logs` entry with actor, table, record id, and deletion source.
- Customer Auth/profile identities are intentionally not deleted by this feature; Auth identity removal remains a separate explicit operation.
- Do not weaken customer/vehicle/policy dependency checks or convert them to broad cascade deletion without explicit product approval.

Original customer/vehicle/policy implementation commits:

```text
f928a951fbca0504499ebcfb2903203a94b2c19c
e23f0a98cb2b2f2af52823cf6c5b15aab89d9cba
bd0a8d6e57503552f14d5813b003acf683eac0de
2e1e7f907fbaac888941e5ffe0a1ecbb441163df
87e59f659c050d8d447d4f8a44a0dace8a5fac15
```

Original feature verification: GitHub Actions run `31571721254`, SUCCESS.

Production deployment of original customer/vehicle/policy controls:

```text
Deployment trigger commit: 0b74c06dbeb678a55299c0ec3031645ba4a4412c
GitHub Actions production run: 31572246538
Vercel deployment: dpl_CaJm81BXrJ4FXpMUnya74ti33A6m
Production state: READY
Alias: portal.insureit.in
```

Claim-delete extension commits:

```text
a104a5ebf1d7bb93bedb42339fe02ff38c87c103
ed9549d35a46d43c2a36cd62a5686629804a3770
ae67335110df70884d4724005bcd39551b1bc7ce
```

Claim-delete feature verification: GitHub Actions run `31573206603`, SUCCESS.

Claim-delete production deployment:

```text
Deployment trigger commit: 2b8852469fcb1fe5232a1ce5f18686c2b08e9c7b
GitHub Actions production run: 31573488279
Vercel deployment: dpl_5w8MUsVTEZK4wEubL4TtJMybofWM
Production state: READY
Alias: portal.insureit.in
```

## Customer deletion cascade hotfix

On 2026-08-12, live production testing showed a dependency-free customer could still fail deletion with a generic foreign-key message.

Root cause found in the live Supabase Postgres log:

- deleting a customer cascades deletion into `customer_documents`;
- `trg_capture_customer_document_delete_activity` is an `AFTER DELETE` trigger on `customer_documents`;
- its function attempted to insert a `customer_activity_events` row using `old.customer_id` even though the parent customer was being deleted;
- PostgreSQL rejected that insert on `customer_activity_events_customer_id_fkey`, rolling back the customer deletion.

Production database fix applied through Supabase migration:

```text
20260812073421_fix_customer_document_delete_activity_on_customer_cascade.sql
```

The function `capture_customer_document_delete_activity()` now first checks whether the customer still exists. If the customer row no longer exists because the document deletion is part of a parent-customer cascade, it skips creation of the activity event. Explicit individual customer-document deletion still creates the activity event while the customer exists.

The same migration is committed to the repository in:

```text
supabase/migrations/20260812073421_fix_customer_document_delete_activity_on_customer_cascade.sql
```

Validation performed against the affected live customer inside a transaction:

```text
BEGIN;
DELETE customer;
confirmed delete_would_succeed = true;
ROLLBACK;
```

The rollback preserved the live customer while proving the exact deletion now succeeds at database level. No portal code deployment is required for this database-only hotfix.

## Existing Intermediary Migration Fix

**IMPLEMENTED / APPLIED / DEPLOYED:** the partial-save risk in `apps/web-portal/app/intermediaries/applications/[id]/existing-intermediary-migration-actions.ts` was removed. The action now calls the Supabase RPC `sync_existing_intermediary_migration(...)` instead of updating application draft JSON, profiles, assignments and registers through separate unchecked Supabase calls.

New migration:

```text
supabase/migrations/20260812120000_atomic_existing_intermediary_migration_sync.sql
```

Supabase project `ilzhsfqqjyppzzvfscmh` confirmed the function was applied on 2026-08-12 with signature:

```text
sync_existing_intermediary_migration(p_application_id uuid, p_actor_id uuid, p_migration jsonb, p_registration_status text)
```

The RPC updates, in one transaction:

- application `draft_data` and linked account `registration_status`
- `posp_misp_onboarding_profiles` Partner/POSP/MISP identifiers and raw migration data
- `partners.partner_code`
- `intermediaries.intermediary_code` / `onboarding_id`
- `intermediary_registrations.registration_code` and historical statuses
- `intermediary_training_exam_assignments` historical statuses

The RPC temporarily moves family intermediary/registration codes to generated `SYNC-*` values inside the transaction before writing final IDs. This is required so a correction can safely swap Partner and POSP/MISP IDs under unique indexes.

Affected live-family diagnosis for application `8cfae297-39d6-4f6a-aa09-5267177d6ed1` showed the draft migration values already differed from canonical Partner/profile/register rows. No direct data repair was run because the intended Partner ID vs POSP ID needs explicit confirmation from the user; re-saving the Existing Intermediary Migration section after confirming the visible values should invoke the new atomic sync.

Verification run:

```text
npm run typecheck  # passed
npm run lint       # passed with existing warnings only
npm run build      # passed after rerun with elevated spawn permission
```

Production deployment evidence:

```text
Fix commit: 33109ffd2ed089d56600cc09e7a7d435810a21ba
Production trigger commit: 0d48d1c750ec7d1e26697391e370eaecb36b5fed
GitHub Actions production run: 31581565649
Verification gate: success
Deploy hook job: success
Vercel deployment: dpl_6eBut6oTAU4r4KZJPrAtftMYmB96
Vercel state: READY
Vercel project: insureit
Production target: production
```

Supabase rollback-only RPC smoke test could not be completed because the SQL tool rejected the multi-statement transaction wrapper with `INVALID_ARGUMENT`; function installation was verified by querying `pg_proc`.

### Existing Intermediary Migration profile-ID swap hotfix

**APPLIED 2026-08-12:** live production retry for application `8cfae297-39d6-4f6a-aa09-5267177d6ed1` still failed when correcting the visible IDs to Partner `PT00003` and POSP `SIB/2026/05/0010`.

Root cause: the previous RPC temporarily moved `intermediaries.intermediary_code` and `intermediary_registrations.registration_code`, but did not temporarily move `posp_misp_onboarding_profiles.external_onboarding_id`. The profile table has a row-level duplicate trigger, so a valid parent/child family ID swap could still fail while a sibling profile retained the old target ID during the statement.

New migration:

```text
supabase/migrations/20260812153000_fix_existing_intermediary_profile_id_swap.sql
```

Supabase project `ilzhsfqqjyppzzvfscmh` recorded the migration as `20260812094322_fix_existing_intermediary_profile_id_swap`. Verification query confirmed the live function now includes:

- profile duplicate guard for Partner/POSP/MISP IDs outside the current family
- temporary `SYNC-*` move for `posp_misp_onboarding_profiles.external_onboarding_id`

No direct data repair was run. The deployed portal already calls the RPC, so the user should retry `Save & Exit` from the Existing Intermediary Migration section.

## Previous OCR Track

## Verified pre-change parser baseline

User-local baseline before the latest structured-table architecture work:

```text
IFFCO regression:    10/10 passed
Digit regression:     5/5 passed
New India regression: 5/5 passed
Typecheck:             passed
Lint:                  0 errors
Build:                 passed
```

Do not reuse this as proof that newer structured-table commits pass.

## Live production findings

Repeated live tests with IFFCO policy `N8109328` established:

- insurer detection fixed: IFFCO-TOKIO
- product fixed: Package
- policy number fixed
- IDV fixed
- valid from/upto fixed and apply correctly
- CPA later read correctly as 330
- flattened OCR premium interpretation remained unsafe, producing OD `1` and TP values such as `997134`/`22409`

Durable learning: flattened table reading order must not be used as the sole financial evidence.

Known correct accounting target:

```text
Basic TP 7267 + Legal Liability 100 = TP 7367
CPA = 330
Printed net = 22739
OD = 22739 - 7367 - 330 = 15042
```

## Current implementation

A second IFFCO financial pass consumes Google Document AI table cell anchors (`pages[].tables[]`) instead of relying only on flattened page text.

New file:

```text
apps/web-portal/lib/policy-ocr-iffco-structured-refiner.ts
```

Server action extracts structured table rows and runs the structured IFFCO refiner after the existing text refiner. The structured pass rebuilds OD/TP/CPA from labeled premium rows and only returns them when the complete financial equation reconciles to printed net. If evidence is incomplete, financial fields are withheld rather than guessed.

Regression:

```text
npm run policy-ocr:iffco-structured-regression
```

Relevant commits:

```text
a63604a773f5c2cdd5eaba08ada83cb0f125daec
6e3b37af37b254de367707f5d99cad96816c997b
f16058c0c159ec90f46d4b28a718d3205ab82a7b
1b5a19e8a31e7a2c7acf62510e3dcb7de94fbbf2
22d62f0387368ff8d0f1725321e0a286b2b9f5df
```

## Immediate next step

For sales hierarchy visibility, the core portfolio lists are already included in production because of the concurrent unrelated deployment described above. The final claim-detail and claim-document hierarchy authorization is verified on `main` but requires a future explicit production deployment request before it can be claimed live.

For deletion administration, use the dependency order claim -> policy -> vehicle -> customer when those linked records actually exist. If a dependency-free customer still fails deletion, inspect current Postgres logs before altering dependency rules. The customer-document activity cascade bug described above has already been fixed in production.

For OCR deployment, continue to follow the regression and explicit-deploy gate in `AGENTS.md`.

United India remains deferred.

## Mobile Expo Preview Recovery

**APPLIED:** on 2026-08-14 the Android Expo `preview` channel was rolled back to the last known good external-policy preview commit `d4fe10f42c42180fc7365b42107a94d35cb7bb8c` with EAS update group `47e3613e-916e-4992-b9a6-54402ff76d66`.

**APPLIED:** after rollback, a corrected Android Expo `preview` update was published from local repair branch `repair/corrected-mobile-preview-20260814`, commit `14386b6e1845cd69db01be4f273acd97f295e06f`, EAS update group `3df274ee-c06b-4688-ab2e-f2b8dd8b82be`, message `Safe mobile UI fixes after rollback 2026-08-14`.

The corrected update intentionally keeps the last-good preview claim and external-policy logic intact: `external_policies` remains the customer-added policy source, Start Claim still routes external policies with `externalPolicyId`, and self-managed claim creation still uses `create_self_managed_external_claim`. It reapplies only the approved mobile UI/UX changes: Add Policy redesign with locked vehicle from vehicle-card entry, insurer search-first behavior, web-aligned policy type dropdown, auto end-date calculation, optional premium/IDV, active-policy duplicate guard, Policy Wallet redesign with external policies included, shared pressed/loading/search-clear states, Android keyboard/bottom-tab behavior fixes, KYC local keyboard behavior fixes, Metro/ESLint generated-output exclusions, and `android.softwareKeyboardLayoutMode: pan`.

Verification before corrected publish: mobile typecheck passed, focused ESLint passed for the touched mobile files, and `npm --workspace apps/mobile-app run build:web` passed. The native Android keyboard mode still requires a fresh APK build to affect installed binaries; the JS/tab hiding portion is available through OTA.

## Policy OCR training corpus — corrected continuation handoff

**USER-OBSERVED:** production `/policies/ocr-training` displays “Showing 281 policy copies linked to policy records” but the tabs display `All · 9` and every row is exhausted with “Not proposed”. This is not a Storage-count problem. The page intentionally renders only `policy_documents` rows that have a related `policy_ocr_training_labels` row.

### Intended architecture

```text
private Storage object
  -> policy_documents (policy_copy, policy_id)
  -> policy_ocr_training_labels (one queue row per document)
  -> leased server worker
  -> Google Document AI + INSUREIT parser/refiner
  -> Section 03 proposal only
  -> compare to existing policies/policy_premium_details
  -> operator comparison review -> one-click sanitized candidate approval
```

Google is only the reading layer. Parser “training” means human-approved, sanitized Section 03 regression cases; production must never self-modify parser source. OCR must not extract customer, insured, vehicle, PAN, address, chassis or engine identity fields.

### The precise failure

The original queue requires three database layers, in order:

1. `202608210001_policy_ocr_training_labels.sql` creates the label table only.
2. `20260821153000_premium_ocr_training_workflow.sql` adds processing columns, triggers, worker functions, **and backfills one label for every existing `policy_documents.document_type = 'policy_copy'` row**.
3. `20260821220000_link_legacy_policy_copies_to_ocr.sql` links only unambiguous legacy `customer_documents` uploads into `policy_documents`.

The migration workflow previously applied layer 1 and layer 3 but skipped layer 2. Therefore the production database could have 281 `policy_documents` rows but only the nine labels created by earlier upload events. Layer 3 cannot repair this by itself: it only creates/updates `policy_documents`; the queue label trigger is defined in layer 2. The earlier claim that the backlog migration alone was sufficient was incorrect.

### Corrective action

PR #523 was merged as `70e09081d6bef2a8cc45d6bc7156d5e409bdbdcf`. PR #524 was then merged as `44f9fb9644d941a999c33059a1ec93ff70ee2f4e` to apply and record all three layers, including `20260821153000`. Its first production rerun failed because that migration also contained unrelated OCR permission inserts referencing the absent remote table `public.access_permissions_v2`. PR #525 removed that unrelated block; it merged as `894d5be010e18c2a3e9d8ed4e638e96a5ab8a4a6`. **APPLIED / VERIFIED:** Supabase workflow `32513044974` completed the queue backfill, and the idempotent verification run `32513396428` reported `policy_copy_documents=286`, `queue_labels=286`, `pending_jobs=286`, `ready_jobs=0`, `exhausted_jobs=0`. The database queue is no longer limited to nine. Refresh the deployed page; if it still shows nine, the remaining issue is stale deployment/session caching or a different production project, not missing queue labels.

### Easier and safer operating model

Do not make the web page responsible for queue creation and do not rely on page visits to process a large backlog. Use one idempotent Supabase SQL/RPC operation that:

- links eligible legacy copies;
- inserts missing queue labels with `on conflict do nothing`;
- resets only explicitly requeued/exhausted jobs;
- returns counts for `policy_documents`, queue labels, pending, processing, ready and exhausted.

Run that operation once through the protected migration workflow, then use a protected cron/worker with a batch size such as 5–10. The reviewer page should only read the queue and show a diagnostic banner when `policy_documents > queue_labels`, with a “sync backlog” action restricted to authorized operators. Keep the three-attempt safety limit, but never claim a job until Google/OIDC preflight succeeds. This is simpler than trying to infer Storage contents during page rendering.

### Required next verification

1. Publish the follow-up that removes the unrelated `access_permissions_v2` dependency, rerun the corrected workflow from `main`, and inspect the live SQL result: count policy-copy `policy_documents` and count `policy_ocr_training_labels`.
2. Confirm the counts differ only for intentionally unlinked/ambiguous records.
3. Confirm the worker secret, Google Document AI variables, and Vercel OIDC subject token are configured.
4. Run one controlled job and verify `processing_status` changes to `ready` with a proposal or to an explicit parser/OCR failure; it must not silently remain `exhausted`.
5. Only then ask a reviewer to use the queue. A synthetic regression or Vercel `READY` deployment is not proof of live OCR.

### Automated comparison continuation — 2026-08-22

**HISTORICAL IMPLEMENTATION, SUPERSEDED BY THE SINGLE-OPERATOR DECISION BELOW:** successful queue jobs copy the linked policy's saved Section 03 reference into the training-label row and calculate a normalized OCR-vs-database comparison. The UI uses the same comparator, shows exact-match/mismatch/missing totals and adds an `Exact match` filter. Policy data and parser source are never changed automatically.

The production cron definition follows the latest `main` decision: hourly with a maximum batch of three and server-only OIDC fallbacks. This requires a Vercel plan that permits hourly cron plus a valid private worker secret and runtime OIDC. Do not deploy until the plan is confirmed and the user explicitly requests deployment. After deployment, verify cron logs and live queue movement from the previously verified `286 pending / 0 ready / 0 exhausted` baseline.

Local verification on the feature branch:

```text
Policy OCR regressions: passed (IFFCO structured 5/5, IFFCO 12/12, Digit 5/5, New India 9/9, additional insurers 6/6, training workflow passed)
Typecheck: passed
Lint: passed with 72 existing warnings and 0 errors
Production build: passed with CI placeholder public Supabase values
```

### 2026-08-22 worker-scheduling finding

**VERIFIED:** after the queue backfill, the live count report showed all 286 jobs as `pending`, with `processing_attempts=0`, `ready=0`, and `exhausted=0`. This means the worker had not claimed any job; it is not evidence that Google or the parser failed.

The worker route was configured for one daily cron (`0 2 * * *`) and passed only `x-vercel-oidc-token` to the processor. The processor requires a Google subject token before claiming a job. The route now falls back to server-only `VERCEL_OIDC_TOKEN` and `GOOGLE_WORKLOAD_IDENTITY_SUBJECT_TOKEN`, and the cron is hourly (`0 * * * *`). Each run still claims at most three jobs because OCR calls can take up to two minutes and automatic attempts remain capped at three.

This worker fix is **IMPLEMENTED but not yet production-deployed**. After the protected deployment, verify one cron/authorized request changes jobs from `pending` to `processing` and then `ready` or an explicit failure. With three jobs per hour, 286 copies are intentionally processed over multiple hours; do not expect all rows to become ready immediately.

### Phase 1 decision for draft PR #530 — 2026-08-22

**LATEST DECISION; SUPERSEDES THE CRON NOTES ABOVE:** OCR training execution is operator-controlled. No upload, edit, reviewer-page visit or Vercel cron should send a policy copy to Google. An authorized training reviewer/owner chooses one row and clicks **Run with Google Cloud**. The selected-run action independently enforces the reviewer/owner capability, preflights Google configuration/OIDC, claims exactly the selected label with an optimistic row-state guard, and processes only its linked private policy copy. Re-run is also explicit. The first production version incorrectly retained a retired cron/worker-secret prerequisite; production digest `3201635344` verified that this missing secret caused the generic application-error screen before Google was called. The follow-up implementation removes only that obsolete prerequisite, preserves operator authorization and Google/OIDC preflight, and returns operational results inline. Deployment and live Google execution remain pending.

Section 02 vehicle extraction has deliberately not been added. The exact current form-to-payload-to-database mapping is in `docs/POLICY_OCR_SECTION_02_FIELD_MAP.md`. It establishes policy snapshot precedence, class-aware CC/GVW/seating handling, identity masking and the current server requirement for chassis/engine in both registration modes.

### Canonical NEW vehicle identity — 2026-08-22

**IMPLEMENTED IN PR #530 / PRODUCTION APPLICATION PENDING:** `NEW-<normalized chassis>` is the chosen internal identity for registration-pending vehicles. The forward migration `20260821194052_canonical_new_vehicle_prefix.sql` supersedes the later conflicting `PENDING-` trigger, checks missing and duplicate chassis values plus target collisions, updates the onboarding RPC, repairs temporary vehicle rows and asserts zero legacy `PENDING-` vehicle prefixes. Vehicle/fleet displays, ownership-conflict masking and MIS export recognize both prefixes during transition. The policy snapshot remains `REGISTRATION PENDING`; `vehicle_no_normalized` remains null.

### Single-operator OCR training confirmation — 2026-08-22

**LATEST DECISION / IMPLEMENTED LOCALLY / NOT APPLIED OR DEPLOYED:** the OCR training queue no longer uses separate reviewer and owner identities. The operator still inspects the Google OCR versus saved Section 03 comparison, but one **Confirm comparison & approve training** click now performs the database-reference confirmation and sanitized-candidate approval atomically. The same authenticated profile is recorded in the existing review/approval audit columns for schema compatibility. The self-approval UI block, different-owner message and separate approval form are removed. Expected confirmation errors return inline instead of causing a route-level application-error page.

Forward migration: `20260822000100_single_operator_policy_ocr_training.sql`. It drops `policy_ocr_training_labels_separate_approval_check`, removes the self-approval exception from candidate approval and adds the service-role-only atomic RPC `approve_policy_ocr_database_comparison(uuid, uuid, jsonb, jsonb)`. Apply this migration before deploying the matching application commit; otherwise the new button cannot complete.

### Combined Section 02 + Section 03 OCR training — 2026-08-22

**IMPLEMENTED LOCALLY / NOT MERGED / NOT APPLIED / NOT DEPLOYED:** one operator-selected Google Cloud run now extracts the approved visible Section 02 vehicle fields alongside Section 03. The training queue loads policy-time `policy_party_snapshots` first, falls back to the linked `vehicles` row where required, and renders two grouped field-by-field comparisons with one confirmation button. The confirmation creates `policy_ocr_training_candidate_v2` with nested `section_02` and `section_03` ground truth. Real policy, registration, chassis and engine identifiers are replaced with deterministic synthetic values in the candidate.

Migration `20260822093000_policy_ocr_section_02_training.sql` adds service-role-only `section_02_reference` storage and replaces the atomic approval validators for the combined contract. `.github/workflows/apply-supabase-migrations.yml` applies and verifies it explicitly. The Policy Onboarding OCR review modal can also copy selected Section 02 values into the unsaved form; insured name and phone remain excluded. No training action overwrites a saved policy, vehicle or snapshot.

**MIGRATION RERUN FIX:** after PR #535 merged, Supabase run `32527822191` stopped while rerunning `20260821153000_premium_ocr_training_workflow.sql` because that historical script re-added the retired different-operator constraint against already-approved single-operator rows. The rerunnable migration must continue dropping the legacy constraint but must never re-add it. The newer single-operator migration remains authoritative.

The rerunnable queue migration now downgrades only legacy `approved` rows that have no approval actor. It no longer resets already-approved candidates to `reviewed` when the protected migration workflow is rerun.

### Six approved-policy parser training — 2026-08-22

**IMPLEMENTED LOCALLY / NOT MERGED OR DEPLOYED:** six approved Section 02 + Section 03 comparisons were converted into a privacy-safe structured-layout regression corpus. The production PDFs were inspected only from a temporary local directory; no PDF, raw OCR text or real identifier is in the branch.

The parser now recognizes HDFC ERGO and Royal Sundaram directly, runs Google Layout Parser once for every manually selected PDF, and uses structured table alignment to extract vehicle and reconciled premium fields for the approved United India, HDFC ERGO, New India, National and Royal Sundaram shapes. The six sanitized cases pass with 24–25 comparable fields each; the complete OCR regression suite, TypeScript check and focused lint pass.

This is parser training through reviewed code and regression evidence, not an automatically self-modifying model. The six live queue rows must be manually rerun after this branch is merged and explicitly deployed; their existing approvals alone do not reprocess them with the new parser.

### IT Super User-only OCR Training navigation — 2026-08-22

**IMPLEMENTED / NOT YET MERGED OR DEPLOYED:** `/policies/ocr-training` is now listed under the Development menu, and that section remains visible only to `it_super_user` with approve-level `manage_system` access. The route and training Server Actions also reject every non-`it_super_user` role, so hiding the menu is not the only protection. The OCR workflow and database behavior are unchanged.

### Operator review workflow hardening — 2026-09-07

**IMPLEMENTED LOCALLY / NOT MERGED OR DEPLOYED:** an authorized IT Super User can now open an existing review task, start it, submit field-level PDF-grounded decisions and enqueue the sanitized refinement job without being blocked by the retired separate-reviewer workflow. The selected queue row renders the checklist even when the assignment panel is present, and assignment instructions are generic rather than encoding sample-specific IFFCO values. The refinement worker detects stale evidence labels and rebuilds the candidate through the protected sanitizer/RPC before returning it. Focused and complete OCR regressions, typecheck, lint and whitespace validation pass. The production build compiled but could not prerender `/auth/callback` because local Supabase public environment variables were unavailable; CI must provide the configured build environment.

### Compact OCR review status refinement — 2026-09-07

**MERGED / DEPLOYMENT TRIGGERED:** the OCR training queue now maps a completed reviewer task on a `needs_review` policy to an effective `Reviewed` state. Queue filters, counts and the status badge use that effective state; approved, rejected, failed, exhausted and exact-match handling remain unchanged. The queue and single-policy review headers were reduced to compact status-oriented copy, parser warnings use a disclosure, and redundant reviewer instructions/footer text was removed. No schema, OCR parser, training-candidate or business-rule changes were made.

PR `#1453` merged as `3e046bf3922e1a4ce2279e8a82ebb02dfe0b8d59`. Canonical verification run `34123830811` passed regressions, typecheck, lint and build for verified head `7d80d252686d7974db5042ce9e90849f21208b2c`. Protected production workflow `34124169592` validated the merged provenance and accepted the Vercel deploy hook with HTTP 201. Final Vercel `READY` state and live browser verification remain **UNVERIFIED**.

### Reviewer batch notification and direct training — 2026-09-08

**IMPLEMENTED LOCALLY / NOT MERGED OR DEPLOYED:** orchestrator-generated comparison tasks now suppress per-policy emails and use one idempotent batch notification per completed run. The email lists every selected policy-copy label with its comparison/review state and links once to `/policies/ocr-training`. A new service-role-only batch-notification table and migration gate preserve retry/idempotency without storing email content or raw policy data.

Reviewer submission no longer exposes the separate comparison-confirmation or pending IT candidate-approval phase. After field answers are saved, the server resolves the selected database/OCR/corrected/withhold values, rechecks financial reconciliation, creates the sanitized training candidate through the protected RPC, and marks parser training as started. Google/provider data remains server-side; raw OCR, policy identifiers and PII are not placed in the candidate. Full OCR regressions, targeted lint and the training/orchestrator regressions pass. Typecheck remains blocked only by the pre-existing generated spot-surveyor references under `.next/types`.

### Self-healing refinement candidate automation — 2026-09-09

**IMPLEMENTED LOCALLY / NOT MERGED OR DEPLOYED:** the protected refinement-job worker now detects stored candidates whose evidence labels no longer satisfy the current field-specific semantic evidence rules. Before returning a claimed job to GitHub Actions, it rebuilds the sanitized candidate from the protected training label and current sanitizer, persists it through the existing approval RPC, and returns only the refreshed sanitized payload. This automatically repairs legacy candidates such as stale date/TP evidence without exposing PDFs, raw OCR, PII or provider data. The focused training-workflow regression, typecheck and lint pass; production behavior remains **UNVERIFIED** until the change is merged, deployed and a queued legacy candidate is observed being refreshed.

### IFFCO MISD live training sample — 2026-09-09

**LIVE VERIFIED:** the reviewed IFFCO commercial-vehicle sample completed the single-operator PDF-grounded review, and an explicit Google rerun completed afterward. The rerun still showed the pre-refinement result shape: TP missing, owner-driver CPA misread as `No/0`, printed GST misread, and the same vehicle-field omissions. The PDF-grounded review remains the authoritative training reference; no parser improvement is claimed from the rerun.

**IMPLEMENTED LOCALLY / NOT MERGED OR DEPLOYED:** the sanitized Production Round 2 regression now covers the live sample's IFFCO MISD shape with Basic TP, explicit owner-driver CPA, and header-column vehicle evidence. The regression, complete OCR suite, typecheck, lint and whitespace checks pass. No raw OCR, PDF, policy number, customer data or vehicle identifiers were added. A fresh production rerun remains required after the next parser release.

**IMPLEMENTED LOCALLY / NOT MERGED OR DEPLOYED:** IFFCO flattened and Layout Parser refiners now recognize only the explicit owner-driver CPA label aliases `Compulsory PA Premium for Owner Driver` and `Personal Accident Premium for Owner Driver` in addition to the existing `P.A. Owner Driver` wording. A sanitized fresh sibling proves Basic TP, explicit CPA, printed net/GST/gross and reconciliation without discarding financial fields. The targeted IFFCO regressions, complete OCR suite, typecheck, lint (existing warnings only) and `git diff --check` pass. No deployment or merge was performed.


## 2026-08-25 phased mobile merge and main-only Expo preview plan

**USER-APPROVED OPERATING DECISION:** the shared Expo `preview` channel must now be sourced only from the exact current `main` commit. Isolated feature/recovery/PR branches must no longer publish directly to `preview`.

**LEARNING:** Expo `preview` is a moving channel, not a stack of branch updates. Publishing #588, #593, #595, #603, #607, #612, or any other branch directly to the same channel can replace the cumulative snapshot and make earlier work appear reverted even when Git history is intact.

### Phased merge plan

1. **Phase 0 — deployment guard.** Merge the main-only Expo preview workflow/documentation PR first. It must reject non-`main` refs and verify checked-out HEAD equals `origin/main` before `eas update --channel preview`.
2. **Phase 1 — refresh cumulative recovery.** Refresh PR #612 (`recovery/mobile-today-cumulative`) against the then-current `main`, resolve overlaps with later merges, and rerun required mobile/web CI. Do not merge #588/#593/#595/#603/#607 separately.
3. **Phase 2 — merge cumulative recovery.** Merge #612 only when refreshed, green and mergeable; verify the exact resulting `main` commit.
4. **Phase 3 — authoritative OTA.** Publish the exact verified `main` commit to Expo `preview`. OTA only for JS/assets changes; no APK. Confirm Expo publish success/channel mapping before claiming the installed preview is restored.
5. **Phase 4 — close superseded PRs.** Close #588, #593, #595, #603 and #607 as superseded by #612 after Phase 3 verification.
6. **Phase 5 — independent remaining work.** Handle unrelated PRs separately, refreshed against current `main` with their own CI. Web-only merges need no mobile OTA; mobile-affecting merges follow the same main-only preview rule.

At this handoff update, `main` had advanced beyond the original #612 base, so #612 must be refreshed before any merge. No direct production-data, Supabase schema/RLS/auth, Expo runtime/version/build-profile, or APK change is part of this plan.


## IT Super User financial deletion controls — 2026-08-28

**IMPLEMENTED, NOT MERGED / NOT DEPLOYED:** PR #750 (`feat/it-super-user-financial-delete-control`) adds a separate, dependency-aware financial deletion path for IT Super User cleanup.

- Reconciliation History exposes an IT Super User-only cycle delete control. It previews line/event cascades and blocks deletion whenever an Accounts invoice directly references the cycle or an Accounts invoice line uses one of its reconciliation lines.
- Accounts > Billing exposes an IT Super User-only invoice delete control. Only unchanged Draft invoices are deletable; receipt allocations, TDS entries, receivable ledger entries, and all non-Draft statuses block deletion.
- Deletion is rechecked server-side immediately before the destructive operation and successful deletes write an `audit_logs` entry with `deletion_source = it_super_user_financial_data_control`.
- Existing database foreign keys and cascade rules are unchanged. Reconciliation lines/events and draft invoice lines/events are the only intended child cascades. Posted accounting history is never silently removed.
- Receipt, TDS, partner-payment, partner-payable and posted-invoice cleanup remains outside this first phase because those flows require reversal-aware accounting semantics rather than generic deletion.


## INSUREIT Partner Zerodha-style refinement handoff — 2026-08-31

**CURRENT INSTALLED/PREVIEW BASELINE**

- Partner app: `INSUREIT Partner`
- Android package: `com.insureit.partner`
- Runtime/app version: `0.1.0`
- Current installed native baseline: Android versionCode 3, originally built from merge commit `71cc1d03b43d8526e02d06a6f7b59798ef458470`.
- No new APK/AAB has been approved after that icon build.
- Current preview OTA source immediately before this documentation slice: `d64a69b10e082e189dee86b85c13764266c5161c`.
- Current successful preview update group immediately before this documentation slice: `c2e71b42-703f-464e-b205-6c9d7d503811`.

### Critical OTA/native compatibility learning

A native date-picker dependency was introduced after the versionCode 3 APK without a matching new native build. Later OTAs bundled code importing that module and the installed Android app auto-closed. Republishing another post-build OTA did not recover the app because it still contained the incompatible native code.

Recovery and permanent rule:
- rollback-to-embedded recovered the installed app and the user verified it opened correctly;
- `@react-native-community/datetimepicker` was removed from Partner runtime `0.1.0` source/dependencies;
- date-picker functionality is deferred until a future explicitly approved APK build;
- Partner CI blocks that module from runtime `0.1.0` OTA source;
- never publish a Partner OTA that introduces/imports a native module not embedded in the installed runtime;
- no native build may be created without explicit user approval for that exact build.

### UI/UX benchmark decision

User approved **Zerodha Kite as the primary UX interaction benchmark** for INSUREIT Partner.

Use Zerodha principles:
- serious business-app density;
- clean flat lists;
- predictable action placement;
- bottom-reachable/contextual actions;
- bottom sheets instead of unnecessary full pages/modals;
- progressive disclosure;
- compact top/watchlist-style selectors;
- semantic color;
- minimal instructional copy;
- preserved navigation/search/filter context;
- restrained motion.

MyJio/Airtel remain secondary references for selective dashboard polish/content treatment only.

### Refinement foundation already merged

Shared OTA-safe primitives exist for:
- bottom sheet;
- compact top tabs;
- bottom action bar;
- filter sheet;
- overflow/context menu;
- flat operational list row;
- divider;
- semantic status indicator;
- compact stat block;
- lightweight entrance animation.

### Home refinement history/current rules

Home is now a working-console layout rather than a card-heavy dashboard.

Current composition:
1. greeting / role / freshness;
2. My Business;
3. Quick Actions;
4. Your Impact;
5. INSUREIT Stories.

Home change approved 2026-08-31:
- the My Work section is removed from the dashboard;
- Your Impact is restored above INSUREIT Stories;
- INSUREIT Stories is the final Home section;
- the Stories `See all` control is removed;
- story icons share the available row width evenly.

Quick Actions use stronger filled icons with differentiated semantic surfaces:
- Policy Intake;
- Renewals;
- Claims;
- Customers.

Motion:
- subtle staggered Home section entrance;
- subtle Quick Action scale/lift on press;
- React Native Animated only;
- no looping/promotional motion.

Typography:
- Home section labels are smaller ALL CAPS, lighter weight, refined tracking;
- Gross Premium uses lighter weight;
- decimal/fraction digits are visually smaller where present;
- Active Motor IDV Protected is intentionally not heavily bold.

Money-format rule:
- default Partner rule is full Indian financial formatting: `₹32,600`, `₹8,42,000`, `₹1,25,00,000`;
- do not abbreviate normal Partner money as K/L/Cr;
- **Home-only visual exception:** Active Motor IDV Protected uses compact Indian notation such as `₹32.6K`, `₹20L`, `₹2.4Cr`.

Home duplication decision:
- the standalone Business Pulse / “A few things need you” block remains removed from Home;
- My Work is also removed from Home by explicit user direction;
- dedicated operational destinations remain available through Quick Actions, bottom navigation and secondary routes;
- the dedicated Pulse route can remain for deeper insight.

### Compactness rule

User preference is explicit:
- remove unnecessary instructional/marketing copy;
- arrange options horizontally where sensible;
- minimize wasted padding;
- preserve at least 48px interactive targets;
- reduce visual footprint and surrounding whitespace, not tappable area;
- retain only essential error, warning, offline, recovery, confirmation and destructive-action guidance.

### Next authorized refinement work

Start **R3 list UX refinement** on a separate branch for:
- Customers;
- Policies;
- Claims;
- Renewals;
- Policy Intake history.

R3 goals:
- one consistent list language;
- less card chrome;
- compact top filters/tabs;
- clean flat rows;
- stronger scan hierarchy;
- contextual status/actions;
- preserve current server-authorized scope;
- preserve existing cache/offline/refresh behavior;
- no backend/schema/RLS/auth change unless separately justified and approved;
- no native dependency;
- no APK/AAB.

After R3, continue the agreed sequence:
- R4 detail screens;
- R5 transactional journeys;
- R6 Business/Payout/Network;
- R7 Account/Profile/Settings/Support;
- R8 universal search/cross-navigation/preserved context.



### R3 list refinement completed — 2026-08-31

**VERIFIED / DEPLOYED TO PARTNER PREVIEW**

PR #928 merged as `db84cd97b03b7e5317e1414751c179c8808511d6`.

Final R3 behavior:
- **Customers:** one-line summary strip; flat customer rows; name/status first; customer/location/intermediary metadata reduced to scan lines; compact Call/WhatsApp actions retained.
- **Policies:** full premium remains full Indian formatted and gets its own readable summary line; counts sit below in the shared summary strip; All/In force/Expiring/Expired/Upcoming use shared top tabs; each row prioritizes policy number/status, customer/insurer, risk/category, premium and expiry.
- **Claims:** summary strip; All/Active/Completed top tabs; flat rows prioritize claim/status, customer/insurer, vehicle/policy, amount and date.
- **Renewals:** dark hero removed in favor of a compact white 30-day summary; full Indian premium remains readable; Upcoming/Overdue use top tabs; 0–7d/8–15d/16–30d secondary windows remain; rows keep the customer shortcut.
- **Policy Intake history:** dark pipeline hero removed; compact Active/Need you/In progress/Completed strip; top tabs; flatter submission rows retain lightweight progress state and attention warning only when required.

Shared components:
- `components/ui/partner-list-summary-strip.tsx`
- refined `components/ui/partner-top-tabs.tsx`

Preserved:
- existing Partner backend/RPC behavior;
- authorization/scope;
- Customers/Policies/Claims/Renewals pagination where already present;
- saved search/filter state where already present;
- debounce/search;
- cache/offline banners;
- pull-to-refresh;
- existing navigation/detail routes;
- full Indian money-format rule, except the previously documented Home-only Active Motor IDV compact exception.

Verification:
- final R3 PR head: `a50de86f138230330cdcf6a95ed0e451bac488c1`
- Partner Verify #93 / run `33421460050`: SUCCESS
- Web Verify #2471 / run `33421460104`: SUCCESS
- OTA trigger PR #929 source: `91c5caabc668d64838a8d11b80763eb539290573`
- Partner preview OTA run `33421816823`: SUCCESS
- runtime: `0.1.0`
- update group: `07f4cb1f-15bd-40a5-aed6-f93f540936ba`
- Android update: `01a058f4-451c-7d98-96df-163050dcb02c`
- no APK/AAB and no native dependency/config change.

Next planned slice: **R4 detail screens** — Customer Detail, Policy Detail, Claim Detail and Policy Intake Detail. Use installed-device review of R3 first if any density/hierarchy adjustment is needed before R4.


## INSUREIT Partner Home simplification OTA — 2026-08-31

**VERIFIED / DEPLOYED TO PARTNER PREVIEW**

- Feature PR #932 merged as `ebdefc672602181ee5270622afdcaddc8e34cad3`.
- Partner Verify #95 / run `33423691651`: SUCCESS.
- Web Verify #2475 / run `33423691560`: SUCCESS.
- OTA trigger PR #933 merged as `a45be762890f5612778420c2f76a9661baafd02d`.
- Partner preview OTA run `33424089808`: SUCCESS.
- Runtime: `0.1.0`.
- Update group: `7fc15d46-84a9-4664-a073-4c60288f6e05`.
- Android update: `01a0590b-87f2-7bbd-9352-8c4491f5829b`.
- iOS update: `01a0590b-87f2-7944-abd7-cb7c8faf44d8`.

Deployed Home composition:
1. greeting / role / freshness;
2. My Business;
3. Quick Actions;
4. Your Impact;
5. INSUREIT Stories.

The My Work section is removed. INSUREIT Stories is the final Home section, has no See all action, and evenly distributes its visible story icons across the available width. Individual story icons remain tappable. No APK/AAB, native dependency/config, backend, schema, RLS or auth change was introduced.


## Partner UX refinement R4 / R5 — 2026-09-01

### R4 detail screens — VERIFIED / MERGED

PR #940 merged as `57c9764874e489a5e3304b93480538ec27e0725f`.

Delivered:
- Customer Detail: duplicate phone/email rows removed from Relationship while contact actions remain; long Policies/Vehicles/Claims sections default to two items with accessible Show all / Show less.
- Policy Detail: generic shortcut row removed; premium breakup and commercial attribution use progressive disclosure; gross premium remains visible with lighter weight.
- Claim Detail: always-on explanatory guidance removed; Partner attention appears only when applicable; customer navigation stays contextual; latest five journey events show by default with full-history expansion.
- Policy Intake Detail: extracted policy and vehicle OCR details are progressively disclosed under one Extracted details section while workflow status, attention response, replacement upload and final-policy navigation remain intact.

Final R4 head:
- `b072feb627694f0c7bfae58c0567cd8d475c5d9a`
- Partner Verify #103 / run `33469840016`: SUCCESS
- Web Verify #2488 / run `33469840019`: SUCCESS

R4 OTA publication evidence:
- OTA trigger PR #941 merged as `ef32a563d5b85d57d16f4e8da5fcd21b99d88b3c`.
- A second explicit marker push was committed directly to current main as `8f2f0c949a35769c3f610c3713da008c9ebd8b41`.
- Marker: `partner-r4-detail-screens-retrigger-2026-09-01`.
- Push-triggered OTA run status is **UNVERIFIED from the currently available GitHub connector**, because its commit-workflow helper only returns pull-request-triggered runs. Do not label the R4 OTA DEPLOYED until direct push-run / EAS evidence is obtained.
- No APK/AAB, native dependency/config, backend, schema, RLS or auth change.

### R5 Policy Intake transactional journey — VERIFIED / MERGED

PR #943 merged as `b6f35d5d048f06625e6ede8152c8f83f89834e7d`.

Delivered:
- synchronous duplicate-submit guard on New Policy Intake;
- compact Ready to submit review summary for lead source, customer mobile and selected policy copy;
- existing persisted draft, validation, upload progress, retry and selected-file error recovery preserved;
- synchronous duplicate-action guard on replacement uploads in Policy Intake Detail;
- existing Operations review/attention workflow remains authoritative; no direct booking or invented persistent workflow state.

Final R5 head:
- `35d0e09dbba3f94a4052321a3f0462fb3b54e17c`
- Partner Verify #105 / run `33470314551`: SUCCESS
- Web Verify #2491 / run `33470314526`: SUCCESS

R5 OTA publication:
- current-main marker push commit: `35fad7d32a8b9aabce209f750467050f6e5987d6`
- marker: `partner-r5-policy-intake-journey-2026-09-01`
- push-triggered OTA result remains **UNVERIFIED from the current connector** until direct Actions/EAS run evidence is available.
- Runtime remains `0.1.0`; no APK/AAB or native dependency/config change.

### Next refinement slice

Proceed with **R6 Business / Payout / Network** using the same compact, progressive, role-authorized Partner UX language. Preserve all server-side commercial authorization boundaries and do not expose internal accounting/reconciliation data.


## Partner UX refinement R4–R8 closeout — 2026-09-01

This section supersedes the earlier R4/R5 OTA entries that were marked TRIGGERED / UNVERIFIED. Direct GitHub Actions push-run evidence is now available and confirms the actual deployment state.

### R4 — Detail screens — VERIFIED / DEPLOYED

- PR #940 merged as `57c9764874e489a5e3304b93480538ec27e0725f`.
- Final feature head: `b072feb627694f0c7bfae58c0567cd8d475c5d9a`.
- Partner Verify #103 / run `33469840016`: SUCCESS.
- Web Verify #2488 / run `33469840019`: SUCCESS.
- OTA marker commit: `8f2f0c949a35769c3f610c3713da008c9ebd8b41`.
- Publish Partner preview OTA #24 / run `33470126679`: SUCCESS.
- No APK/AAB or native dependency/config change.

### R5 — Policy Intake transactional journey — VERIFIED / DEPLOYED

- PR #943 merged as `b6f35d5d048f06625e6ede8152c8f83f89834e7d`.
- Final feature head: `35d0e09dbba3f94a4052321a3f0462fb3b54e17c`.
- Partner Verify #105 / run `33470314551`: SUCCESS.
- Web Verify #2491 / run `33470314526`: SUCCESS.
- OTA marker commit: `35fad7d32a8b9aabce209f750467050f6e5987d6`.
- Publish Partner preview OTA #25 / run `33470533523`: SUCCESS.
- No APK/AAB or native dependency/config change.

### R6 — Business / Payout / Network — VERIFIED / DEPLOYED

- PR #946 merged as `83b0fb441695d6a5aa7fe41109902e723204d776`.
- Final feature head: `dc279ff3787660e31f9bc8c5584cd9facec5055e`.
- Partner Verify #106 / run `33470725076`: SUCCESS.
- Web Verify #2494 / run `33470725068`: SUCCESS.
- Delivered:
  - compact Payout summary using shared list-summary language;
  - recent payout records moved behind progressive disclosure;
  - server-driven restricted payout visibility preserved exactly;
  - Network moved to shared Partner loading/error/summary patterns;
  - tiny legacy Network text replaced by shared readable typography;
  - hierarchy, Partner metrics, owner data and POSP/MISP children preserved.
- OTA marker commit: `f77545cad058ee65448114f98527f0e3db18228a`.
- Publish Partner preview OTA #26 / run `33470938811`: SUCCESS.
- No payout calculation/RPC, hierarchy, backend/schema/RLS/auth, APK/AAB or native dependency/config change.

### R7 — Account / Profile / Settings / Support — VERIFIED / DEPLOYED

- PR #947 merged as `df54fec4d8fe9b9bdef71a562192195a29cb6610`.
- Final feature head: `352e66b2b8ce47b292f11ff7f9ea9c919d872bbc`.
- Partner Verify #107 / run `33471069531`: SUCCESS.
- Web Verify #2495 / run `33471069539`: SUCCESS.
- Delivered:
  - Profile moved to shared readable typography and section hierarchy;
  - new OTA-safe `Settings & app info` route with Profile/Support shortcuts;
  - Settings shows app version/runtime/update behavior only and does not create backend preferences or scope-changing controls;
  - Support prioritizes Need your attention above in-progress Policy Intakes.
- OTA marker commit: `d869008a2514e036d2b4f85673cdd2ed5e606969`.
- Publish Partner preview OTA #27 / run `33471283749`: SUCCESS.
- No backend/schema/RLS/auth, APK/AAB or native dependency/config change.

### R8 — Universal search / cross-navigation / preserved context — VERIFIED / DEPLOYED

- PR #949 merged as `cf800ffce3fa4bcb1cf4dfc7faf7c26b571d18e7`.
- Final feature head: `cf880102e880ebc5dce6ed4a63b072c6c3ecd35c`.
- Partner Verify #108 / run `33471596329`: SUCCESS.
- Web Verify #2498 / run `33471596333`: SUCCESS.
- Delivered:
  - dedicated universal Search route under More > Work;
  - Customer, Policy and Claim search composed only from existing Partner-scoped RPC search functions;
  - no new backend search endpoint or expanded data surface;
  - six compact results per section with direct detail navigation;
  - debounced search, stale-response protection and partial-failure tolerance;
  - universal query preserved when navigating to a detail and back;
  - existing Customers/Policies/Claims saved list search/filter state remains untouched.
- OTA marker commit: `3a11b4754de7c919b17fbf2cdcd4139efae6d2bf`.
- Publish Partner preview OTA #28 / run `33471796783`: SUCCESS.
- No backend/schema/RLS/auth, APK/AAB or native dependency/config change.

### Refinement sequence status

R3 through R8 are now complete. There is no planned R9 in this OTA-safe refinement sequence.

**NEXT SAFE STEP:** installed-device UAT and release-readiness review across the refined Partner app, followed by any OTA-safe defects discovered during UAT. Keep all work that genuinely requires a new APK/AAB/native dependency or native configuration for the explicitly approved final native-build stage.


## Partner Google Play release-readiness continuation — 2026-09-01

The OTA-safe R3–R8 refinement track is complete. Continue from:
`docs/INSUREIT_PARTNER_PLAY_RELEASE_READINESS_2026_09_01.md`.

Current device-UAT baseline:
- main OTA marker/source commit: `c48e5803aec3f455100cefcdc146cd4cc32d3692`;
- Partner preview OTA #29 / run `33472570374`: SUCCESS;
- runtime: `0.1.0`;
- Expo update group: `f5ab58ca-176c-4c22-82d7-ce24432ae6fd`;
- Android update: `01a05b62-8253-7f5d-a5c2-18e105f44a19`.

Play privacy readiness:
- PR #954 merged as `0a09d2d9cc2d7923244009fd4edb9f591f045d23`;
- Partner Verify #109 / `33472394033`: SUCCESS;
- Web Verify #2504 / `33472394139`: SUCCESS;
- Partner Settings now links to the live public privacy policy;
- `https://portal.insureit.in/privacy-policy` returned HTTP 200 through Vercel verification.

Production UAT identity check:
- one active intermediary portal account exists;
- it is a Partner identity;
- its family is standalone with zero active POSP and zero active MISP children;
- use it only for authorized internal UAT; do not expose a real production user's credentials to Google Play reviewers;
- child-family UAT and a dedicated reusable Play reviewer/demo identity remain separate explicit setup items.

Google Play technical readiness:
- Expo SDK 54 targets Android API 36, satisfying the Google Play target requirement effective 31 August 2026;
- final Play artifact must be an AAB;
- EAS uses remote app versioning with autoIncrement, so do not treat `app.json` versionCode 1 as the final Play version code;
- store-listing assets still need preparation: 512x512 PNG store icon, feature graphic, at least two final-UI phone screenshots, listing copy and Play Console declarations.

**NEXT:** execute installed-device UAT against the current preview OTA and record PASS/FAIL evidence in the release-readiness document. Fix only OTA-safe defects now. No Partner APK/AAB/native build without explicit authorization for that exact build.


## Policy existing-vehicle / replacement flow — 2026-09-01

**IMPLEMENTED, NOT APPLIED/DEPLOYED:** branch `feat/policy-existing-vehicle-replacement-flow` adds:
- canonical "Use Existing Vehicle" hydration from vehicle ID;
- server-side re-verification of the selected vehicle/customer;
- active, expired and overlap policy-history warnings across managed + external policy records;
- explicit Edit Existing Policy / Change New Policy Details paths;
- privileged, audited managed-policy replacement that preserves the old record and creates a separate new policy;
- migration `20260901154500_policy_existing_vehicle_replacement.sql` with atomic `replace_active_motor_policy_v1` and `policy_replacement_audit`;
- static regression guard `policy-existing-vehicle-replacement-regression.mjs`.

No migration has been applied and no production deployment has been triggered. The active-policy replacement path must remain unavailable until the migration is applied through the normal approved workflow.


## INSUREIT Partner Brand Experience direction locked — 2026-09-02

The user has completed reference review across **Zerodha Kite, RenewBuy and Naukri** and locked the next Partner visual direction.

### Locked benchmark mix

- **Kite:** information discipline, compact operational rows, predictable navigation, restrained chrome, progressive disclosure.
- **RenewBuy:** branded business personality, running ticker/announcement rail, product-family modules, custom iconography, promotional/informative banners, more varied dashboard rhythm.
- **Naukri:** premium consumer-app polish, stronger screen hierarchy, contextual banners, illustrated empty states, grouped settings/navigation, lifecycle/status presentation, richer profile/notification treatment.

Final product principle:

> **INSUREIT Partner = Kite-level clarity + RenewBuy-style business personality + Naukri-level consumer polish and lifecycle UX.**

Do not copy these products' artwork or exact layouts. INSUREIT must retain its own brand identity and keep operational screens cleaner than the references.

### New phase name

**INSUREIT Partner Brand Experience Phase**

Planned workstreams:
1. dashboard information architecture;
2. custom INSUREIT icon system;
3. live ticker / insight rail;
4. branded banner framework;
5. empty-state illustration system;
6. Profile / More / Settings redesign;
7. notification redesign;
8. product-family visual language;
9. smart insight cards;
10. final motion / interaction polish.

### Dashboard target composition

Current target structure:
1. Header / Partner identity
2. Live ticker / insight rail
3. Business Snapshot
4. Branded Quick Actions
5. Priority / Opportunity layer
6. Business by Product
7. Smart Insights
8. One branded INSUREIT update/banner
9. Your Impact
10. Stories / Learning / Campaign

Operational Policies/Claims/Customers/Renewals lists should remain primarily Kite-like and restrained; brand expression should be strongest in Home, More/Profile, Settings, Notifications, Empty States, Support and lifecycle surfaces.

### Asset-production brief

The detailed production brief is now canonical at:

`docs/INSUREIT_PARTNER_BRAND_EXPERIENCE_ASSET_BRIEF_2026_09_02.md`

It defines:
- 32-icon custom INSUREIT Partner icon family;
- 8 dashboard quick-action assets;
- 5+ product-family tiles;
- ticker micro-icon pack;
- reusable branded banner system;
- 8–12 initial branded banners;
- 12 empty-state illustrations;
- notification/alert visual pack;
- profile/settings/support assets;
- Policy Intake transactional illustrations;
- analytics micro-graphics;
- campaign artwork;
- optional later motion/Lottie assets;
- naming/export rules and generation order.

Documentation commit that introduced the asset brief:
- `92d5ea6bdc7ef3b91d805fc07ec51096819f1341`

### Continuity requirement from user

The user explicitly requested that the process be continuously written into repo documentation so a new chat/agent can resume with full context.

For every material Partner Brand Experience step, record:
- date;
- branch / PR;
- exact feature head;
- merge commit;
- files/components/assets changed;
- CI evidence;
- Partner OTA trigger and exact run;
- real-device validation state;
- whether any native APK/AAB/build occurred;
- next planned step;
- any pending asset-generation/approval requirement.

Do not claim generated/integrated/deployed/device-validated status without direct evidence.

### Native-build rule remains unchanged

The Brand Experience phase is **OTA-first**. No Partner APK/AAB/native dependency/native configuration change is authorized unless the user explicitly approves that exact native build. The previously approved Partner logo/icon remains the target for the next native build; do not replace its basic logo design without a new explicit decision.

### Immediate next step

Begin **Asset Batch 1** before large dashboard restructuring:
1. custom 32-icon INSUREIT Partner master pack;
2. 8 Quick Action visuals;
3. 5 Product Family visuals;
4. ticker micro-icon pack;
5. banner visual template system.

After Batch 1 is approved, integrate it into a controlled OTA-safe dashboard Brand Experience slice and validate on the installed Partner app before expanding to empty states/profile/notifications.


## Partner Web Portal goal locked — 2026-09-03

**USER-APPROVED GOAL:** build a full Partner-facing web portal inside the existing web application on `portal.insureit.in`.

Controlling plan:
`docs/PARTNER_WEB_PORTAL_IMPLEMENTATION_PLAN_2026_09_03.md`

Locked product decisions:
- keep the same public domain and login surface;
- authenticated intermediary/Partner identities should route to the Partner Web experience, while Operations users continue to the existing Operations portal;
- use `/partner` as the canonical Partner Web route family, preserving `/intermediary-portal` as a compatibility redirect during migration;
- expose the important Partner App workflows/data on web, without requiring complete mobile feature parity;
- Partner Web design/layout must follow the existing Operations portal visual system exactly in shell language, spacing, navigation geometry, header treatment, cards and responsive behavior;
- use a Partner-only navigation surface; never expose Operations menus/actions merely through frontend hiding;
- reuse existing Partner identity, commercial-scope and `partner_app_*` RPC contracts rather than creating a second Partner authorization/business model;
- normal Partner Web business reads must not expand the existing static intermediary page's service-role/admin-read pattern;
- retain the useful onboarding/training/exam/agreement/IIB capability from the current static `/intermediary-portal` as an Account/Registration area inside Partner Web;
- core first-release modules are Home, My Business, Customers, Policies, Renewals, Claims, Policy Intake, Payout, Network, Search, Activity, Account/Registration/Training, Profile and Support;
- mobile engagement modules such as Impact, Journey, Learn, Stories and Recognition are secondary and should be added only if they provide useful web value.

No implementation beyond documentation was performed in this decision-lock step.

## Secure initial-document stage reconciliation — 2026-09-03

**DEPLOYED:** PR #1133 merged as `702cb22815705f986994f5f3b07f654492c61bc8`; canonical web verification run `33728720766` passed for feature head `2ae55267792d915908283f51c6168a2ea0ed34b9`. The protected `advance_initial_documents_verified` RPC migration was applied and verified by run `33729021865`.

**DEPLOYED:** The production deployment workflow completed successfully in run `33730265587`; `https://portal.insureit.in` returned HTTP 200 afterward. PR #1134 (`b312239d92c4b056b9ca19f72b67895b8b15375d`) fixed the deploy gate to recognize manually dispatched schema workflow runs before deployment.

Remaining operator verification: refresh the affected Spot Survey claim, click **Finalize verification**, confirm `Initial Documents Verified`, then verify surveyor deputation can be opened and saved.

## Controlled policy OCR training orchestrator — 2026-09-07

**IMPLEMENTED / NOT APPLIED / NOT DEPLOYED:** the prior broad worker path is now guarded by `POLICY_OCR_ORCHESTRATOR_ENABLED` and the protected endpoint requires a configured `POLICY_OCR_ORCHESTRATOR_ID`. The scheduled workflow submits a bounded batch (maximum 25) only for a durable running orchestrator iteration; it does not process the entire OCR backlog.

Migration `20260907170000_policy_ocr_training_orchestrator.sql` adds durable iteration state, top-ten insurer-volume sampling, product/layout strata, train/holdout/fresh-sibling sample kinds, leases, retry counters, structured reviewer questions/feedback, sanitized change proposals, satisfaction task fields and service-role claim RPC `claim_policy_ocr_orchestrator_samples`. Fresh-sibling and acceptance rules are represented in `apps/web-portal/lib/policy-ocr-orchestrator.ts`; no parser source is modified, merged or deployed by the worker.

Automated non-exact comparisons create/reuse Anju tasks with field-level questions; notification text remains metadata-only and BCCs `it@insureit.in`. Reviewer answers are sanitized before feedback persistence. Candidate proposal and IT Super User approval actions are explicit and separate from training approval. The workflow remains **BLOCKED** until the migration is applied, a running orchestrator UUID is created, `POLICY_OCR_WORKER_SECRET`, `POLICY_OCR_ORCHESTRATOR_ID`, `POLICY_OCR_ORCHESTRATOR_ENABLED=true`, Google OIDC/WIF configuration and Resend configuration are intentionally configured. No production deployment or real email was performed.

**FOLLOW-UP IMPLEMENTED / NOT APPLIED / NOT DEPLOYED:** IT Super Users can create planned iterations and explicitly start/stop them from the protected OCR workspace. Completed structured reviewer feedback generates a sanitized proposal; optional GitHub Actions dispatch uses only explicitly configured `POLICY_OCR_GITHUB_APP_TOKEN` and repository values, otherwise the proposal remains portal-visible for approval. Satisfaction tasks render with a dedicated form only after server-side acceptance gates. Migration application is wired into the controlled OCR schema workflow and production provenance gate.

---

## 2026-09-19 — External Claim Proceed takeover trigger fix

- Production symptom: External Claim `Proceed` can fail with `Managed claim not found.` for self-managed External Claims that already contain later customer milestones.
- Root cause: `begin_external_claim_operations_workflow(...)` preserves customer milestones into `claim_stage_details` before switching `claim_service_mode` to `broker_managed`; the managed-stage trigger treats those preservation inserts as live Operations writes and requires `broker_managed`, causing transaction rollback.
- Fix branch: `fix/external-claim-takeover-snapshot-trigger`.
- Migration `20260919103000_fix_external_claim_takeover_snapshot_trigger.sql` makes `persist_managed_claim_stage_transition_from_details()` return early for authenticated/authorized preservation rows with `external_customer_snapshot=true`, before the broker-managed lookup. Normal Operations stage writes remain unchanged.
- Dedicated External Claim schema workflow, production deploy gate, and canonical regression were updated for the new migration.
- State: **IMPLEMENTED only**. Migration is **NOT APPLIED**, PR/merge/deployment/live Proceed verification pending.


## 2026-09-21 — Partner Business clean header deployment provenance

PR #2170 merged as `ae609cfa573becf29ea1715096f595fb1c150047`. The first automatic production deploy run was blocked by the canonical provenance gate because PR #2170 had no completed `Verify web portal` pull-request run before merge. This follow-up PR exists only to establish canonical verification provenance on top of the already-merged Business header change; it does not alter runtime behavior. Canonical PR verification is required before the production deploy hook may run.

### 2026-11-24 — Operations Dashboard full-height Partner QR
The dashboard compact QR is 80×80 CSS px, anchored in the original 44px desktop header slot with 12px bottom extension into existing padding. No change to the full-size promo, QR matrix, download destination, permissions or data. Branch `ui/dashboard-full-height-partner-qr-20261124`; CI, browser scan/layout review, merge and manual production deployment pending.


### 2026-11-24 — Commercial Review compact filter focus
Six primary dropdowns now share page-local CSS removing the global purple border/glow on pointer focus and hover, with an inset navy keyboard-focus indicator. Both tabs use the same controls. Existing global CSS, financial calculations and filter handlers are unchanged. Branch `ui/commercial-review-filter-focus-20261124`; CI, authenticated visual review, merge and manual deploy pending.


### 2026-11-24 — Operations Life/Health Case Details history layout
Activity descriptions and actor details remain left; timestamps use a right-aligned column at all widths. Remarks use the existing bracketed timestamp/blank-line append format for display-only separation, preserve untimestamped legacy content and multiline remarks, and retain stored history untouched. Branch `ui/life-health-history-right-timestamps-20261124`; CI, authenticated visual review, merge and manual production deployment pending.


### 2026-11-24 — Operations Dashboard left-aligned Partner promo
The visible Operations Overview title is replaced by the left-aligned app banner, with date above, existing 80px QR adjacent and bottom-to-top vertical Scan to download label on its right. Semantic heading, breadcrumb, download destinations, right-side actions and original desktop QR slot/padding preserved. Branch `ui/dashboard-left-app-promo-20261124`; CI, browser layout and scan verification, merge and manual deployment pending.

- **2026-12-15 — Customer App Add Vehicle compact RC and single-search layout:** IMPLEMENTED on `ui/customer-add-vehicle-compact-single-search-20261215`. Move artwork up/left, keep default and fetched model in identical 76–110dp responsive frame, align RC input and fixed-width Fetch horizontally, and opt five selectors into existing inline search (one input, results below). Existing lookup, model artwork retry/auth, save, insurer lock and custom manufacturer preserved. Prior mobile and web CI passed; fresh CI required after synchronization. Merge and production OTA authorized; installed-device QA pending. No database or native build changes.

- **2026-12-15 — Customer Web completed external claim parity:** IMPLEMENTED on `ui/customer-external-completed-claim-parity-20261215`. All nine persisted completed external stages reuse the Internal completed dashboard, financial banner, PDF actions, sidebar and evidence layout; register opens Spot Intimation read-only, explicit edit and requested replacements retain existing workflow. Billing document preview retained. Merge authorized; no database, native or deployment authorized. Previous CI #49518321235 passed; synchronized with concurrent policy-copy changes; fresh CI and authenticated visual QA pending.

- **2026-12-15 — Customer App Support white single-column redesign:** IMPLEMENTED on `ui/customer-support-white-single-column-20261215`. Compact Help & Support heading with native headset/shield icon artwork, accurate activity search, white compact contact cards, white full-width Explore Support rows without arrows, navy single Raise Ticket banner, local All/Open/In progress/Resolved filters (Resolved includes closed). Email Help and Message Us retain existing ticket routing; no direct email or live chat introduced. Existing customer scope, call, FAQ, enquiry/ticket routes, claim hint and loading/error states preserved. Source checks and 16 status filter cases passed; canonical regression assertions updated; CI and installed-device QA pending. No database, merge, OTA or native build authorized.

- **2026-12-15 — Completed Operations claim motion:** IMPLEMENTED on `ui/operations-completed-claim-motion-20261215`. Scoped one-time financial count-up, completion ring and sheen, sequential checks, stage transitions, PDF/icon hover, verified shield and playback-linked decorative voice waveform. Existing document-card animations and upload controls retained. No layout, claim data, permission, database or native changes. Audio markup regression corrected; concurrent policy-copy and billing supersession changes retained. Fresh CI and visual QA pending; merge authorized, deployment not authorized.

- **2026-12-15 — Completed Customer Claim Journey Policy Copy:** IMPLEMENTED on `ui/customer-completed-policy-copy-20261215`. Add fifth financial banner column after Amount Received for both internal/external completed claims, showing the actual uploaded filename as the clickable link, with truncation and full filename tooltip. Prefer exact customer/vehicle linked policy; otherwise use newest active non-rejected same-claim Insurance Copy. Scoped open route reauthorizes account and claim and signs only resolved storage for 60 seconds; unavailable fallback has no link. Previous CI #49539646245 passed. Synchronized with completed external claim number action; fresh CI and visual QA pending. Merge authorized; no database, native or deployment authorized.

- **2026-12-16 — Completed Operations stages 1–9 layout parity:** IMPLEMENTED on `ui/operations-nine-stage-layout-parity-20261216`. Stage 1 unchanged as reference; stages 2–9 use compact white detail cards, responsive aligned fields, consistent activity/remarks and bottom-right actions. Stage 3 retains document and draft controls. Existing form ownership, validation, permissions, save actions and data unchanged by design. Both activity regression ordering assertions updated; synchronized with concurrent Customer Portal and Claims Register changes. Fresh CI and authenticated visual QA pending; merge authorized, no deployment/database changes authorized.

- **2026-12-16 — Customer View Existing Claim route:** Non-draft claims now open `/customer/claims/[id]/stage/spot_intimation` with the authorized account, both from the duplicate dialog and server recovery. Existing draft resume and stage page's own edit-mode normalization/permissions remain unchanged. Regression extended; CI and authenticated browser QA pending. No database, merge or deploy authorized.
