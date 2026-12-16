- **2026-12-15 — Customer App contact editing popup:** IMPLEMENTED on `ui/customer-profile-contact-popup-20261215`. Profile Contact Information stays read-only with Edit, existing phone/email/map actions retained; centered keyboard-aware native modal with four prefilled fields, Cancel discards draft, Save retains existing scoped customer/profile writes, duplicate-submit protection and in-modal retry error. Existing profile synchronization remains best-effort. Source checks passed; mobile CI and installed Android/iOS QA UNVERIFIED. No database, website, merge, OTA or native build authorized.

- **2026-12-12 — Customer App Raise a Support Ticket reference redesign:** IMPLEMENTED on `ui/customer-support-ticket-reference-20261212`. Shared report layout with six compact numbered progress steps for ordinary support, redesigned claim/category choices, reference priority/subject/description/upload/submit controls and local attachment preview/remove. Four-step app/fraud UI and metadata retained. Existing claim validation, assignment, category values, ticket creation and storage unchanged. CI and installed-device visual QA pending; existing platform PDF preview limitations apply. No merge, OTA, native build or DB changes authorized.

- **2026-12-12 — Customer App Report suspicious activity reference redesign:** IMPLEMENTED on `ui/customer-fraud-report-reference-20261212`. Fraud and app report modes share existing four-step progress, priority pills, icon headings, inline counters, privacy shield, wave upload, attachment preview/remove and gradient submit UI. Fraud title, fraud-specific description helper, `[Fraud report]` prefix and reportKind routing retained; ordinary support tickets and submission/storage unchanged. Existing platform attachment preview limitations retained. Regression extended; CI and installed-device visual QA pending. No merge, OTA, native build or DB changes authorized.

- **2026-12-11 — Customer App Add Policy dynamic artwork height:** IMPLEMENTED on `ui/customer-add-policy-dynamic-hero-20261211`. Default/loading/unavailable 100–130 dp, successfully loaded current model 180–220 dp; remove fixed 248 dp height, 24 dp outer spacing and 1.18 scale. Optional frame sizing in keyed CustomerVehicleArtwork leaves other consumers unchanged. Existing authenticated fitted image lookup, retries, selection, policy validation/save and pinned heading retained. Canonical mobile regression extended; CI and installed-device QA pending. No merge, OTA, native build or database changes authorized.

- **2026-12-11 — Customer App Add Vehicle dynamic artwork height:** IMPLEMENTED on `ui/customer-add-vehicle-dynamic-hero-20261211`. Compact 100–130 dp default/loading/unavailable frame, expanded 180–220 dp only for successfully loaded current model artwork; removed 20 dp outer vertical padding/margin. Keyed preview retains auth/retry/model-only rules, contain fitting and scrolling heading separation. Existing form/RC/save unchanged. Canonical mobile regression extended; CI and installed-device QA pending. No merge, OTA, native build or DB changes authorized.

- **2026-12-09 — Customer Fraud Protection hero scroll:** IMPLEMENTED on `fix/customer-fraud-hero-scroll-20261209`; narrowly opt the Fraud Protection route out of the default first-child pinned slot in the effective Customer Screen splitter so the existing navy "Stay protected" banner scrolls in the same ScrollView as all five safety tips, report/support/legal actions, and disclaimer. Top INSUREIT header and bottom customer tabs remain fixed; original banner styling, copy, navigation, auth, business data and other routes preserved. Added canonical mobile CI regression; CI and installed Android/iOS visual verification PENDING. No merge, OTA, native build or migration authorized.

- **2026-12-09 — Customer App Support remove chevrons and WhatsApp:** IMPLEMENTED on `ui/customer-support-remove-arrows-whatsapp-20261209`; remove right-arrow glyphs from policy assistance, all four quick-help tiles, live enquiry and legacy ticket cards, plus unused quick-chevron styling. Remove only WhatsApp action from urgent assistance; keep dialer Call, all Pressable navigation, customer scope, data and backend unchanged. Added mobile source regression. CI and installed-device QA UNVERIFIED; no merge/OTA/native build without approval.

- **2026-12-09 — Customer native Support, Help & FAQs and ticket/report compact headers:** IMPLEMENTED on `ui/customer-support-heading-compact-20261209`; four rendered screens reuse existing 8dp Customer Register header gap and 6dp heading-to-content margin, remove page-heading subtitles without changing title typography. Report a Problem preserves password/OTP/PIN/pattern and attachment safety guidance near the upload control. Shared Screen, form workflow, tickets, FAQ search, navigation, backend and permissions unchanged. New mobile CI regression; CI/device visual QA UNVERIFIED. No merge/OTA/native build/migration without approval.

- **2026-12-08 — Customer Exchange search navy header and Home tabs:** IMPLEMENTED on `ui/customer-exchange-search-navy-home-tabs-20261208`: navy #071D49 safe area/header, white back/filter icons and title, existing customer-context Home tab catalogue via in-flow UniversalBottomTabs (already navy); keyboard hide guard, compare bar above tabs and unchanged search/listing/filter/favourite/sort actions. Existing Home catalogue has no Exchange tab; no new global tab added. Active Exchange regression extended. CI and installed iOS/Android QA pending; no API/DB/native config, merge or OTA.

- **2026-12-05 — Partner model-specific vehicle artwork:** branch `feat/partner-model-vehicle-artwork-20261205` adds a Bearer-authenticated, permission and record-scoped Partner vehicle-image endpoint sharing existing master catalog and matching (customer API unchanged); model thumbnail/hero in Customer Vehicles, Policy Details, Claim Details and Claim vehicle selector. Claim hero retains manufacturer logo alongside artwork; category fallback, resized WebP, no persistent shared response caching; high-volume registers untouched. CI, authenticated scope smoke tests, web API deployment and Android/iOS visual verification pending. No DB migration, native build or OTA without authorization.

## 2026-10-09 — Customer OTA active-session navigation safeguard

**IMPLEMENTED on branch; NOT MERGED/PUBLISHED/DEVICE-VERIFIED.** Removed the root-layout automatic `Updates.reloadAsync()` on `isUpdatePending`. Expo can download OTA updates during an active session but activation is deferred to a subsequent app launch, preserving the current navigation stack and in-progress Start Claim interaction. The old behavior could restart JS and route a restored customer to Home; this is a confirmed risk, not confirmed as the sole cause of the observed redirect. Verify Expo next-launch activation, vehicle dropdown/claim progression, and explicit Home tab behavior on Android before merging. No database changes; no APK/AAB.

## 2026-09-25 — Customer external claim compact reference summary

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-external-claim-reference-summary`.

- Customer App external/self-tracked claim stages now share the compact reference-style blue identity section.
- Top row: compact stage icon + milestone name on the left, Control No. on the far right.
- Bottom row is a single compact two-column layout: vehicle block on the left and policy block on the right.
- Vehicle block uses the linked manufacturer catalog logo when available, then vehicle number as the primary line and make/model below it.
- Policy block uses the insurer catalog logo when available, then policy number as the primary line and insurer name below it.
- Removed the taller two-row-per-column presentation and Vehicle:/Policy: text labels from this external-claim identity section.
- Applies through the shared native external-claim identity card across Spot Intimation, Spot Status and remaining self-tracked external claim stages.
- Added a dedicated mobile CI regression and workflow hook for the compact reference contract.
- No Supabase/schema/RLS/API/native dependency/runtime/APK/AAB change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-25 — Customer My Claims compact card redesign

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-claims-card-compact-layout`.

- Customer App → My Claims claim cards now show the linked vehicle manufacturer logo immediately before the existing claim/status icon when a catalog logo is available.
- Removed manufacturer/model text from below the vehicle number.
- Replaced the far-right chevron with the current claim milestone/status text; External Claims continue deriving this from External Claim milestones.
- Consolidated the lower claim summary into one row: `Incident | Control No. | Claim No.`.
- Removed the previous second row that separately showed Current Milestone/Status and Incident.
- Existing claim navigation, filters, assistance state, expired-policy warning, and claim journey logic are unchanged.
- Updated the Customer External Claim regression script to cover the new card contract.
- No Supabase migration, API/RPC/RLS contract, native dependency/config, runtime-version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-25 — Customer Add Vehicle class-aware capacity validation

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-vehicle-capacity-validation`.

- Fixes Customer App Add Vehicle showing `Enter a valid GVW.` for vehicle classes where GVW is not applicable.
- Capacity validation is now class-aware: GCV/CPM → GVW, PCV → seating capacity, TWP/PCP/MISD → engine capacity.
- RC-fetched zero/non-positive capacity values (for example `GVW = 0`) are treated as unavailable and are not copied into hidden form state.
- RC-fetched capacity is applied only to the field appropriate for the fetched vehicle class.
- Changing vehicle class clears hidden/inapplicable capacity state so stale values cannot block Save Vehicle.
- RPC payload now naturally sends `null` for inapplicable capacity fields.
- No Supabase migration, API/RPC/RLS contract, native dependency/config, runtime-version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-25 — Customer Profile KYC visibility + default Individual KYC

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-kyc-default-individual`.

- Fixes Customer App Profile so KYC visibility is based on onboarding status instead of whether a customer master exists.
- Profile now loads the latest onboarding record including terminal states; `approved` shows `Verified account`, while incomplete KYC shows `KYC pending` / `Continue KYC` as appropriate.
- Removes the Customer App Partner Type selection stage from the self-signup KYC journey.
- New Customer App signups default their onboarding shell to `individual_proprietor` without changing the existing `not_started` status.
- Profile KYC action always opens the Individual KYC route directly.
- The old `/customer/kyc/partner-type` route remains as a compatibility redirect to Individual KYC so old links/bookmarks cannot reopen the removed selector.
- Individual KYC no longer shows the Partner Type summary and its stepper is now `Details → Documents → Review`; back navigation returns to Profile.
- Group/Corporate/Dealership screens are not deleted and remain available for non-self-signup/admin-managed flows.
- No Supabase migration, API/RPC contract, RLS, native dependency/config, runtime-version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-25 — Customer Policies external policy-number masking

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-external-policy-number-mask`.

- Customer App → Policies now masks the displayed policy number only for `EXTERNAL POLICY` cards using the existing alternate-character pattern: every second character is replaced with `•` (for example, `PTAS376326` → `P•A•3•6•2•`).
- Internal/SIBL policy numbers remain unchanged.
- The stored policy number, search matching, policy detail routing, database records, API/RPC/schema/RLS, and business logic are unchanged.
- JavaScript/React Native presentation-only change; no native/runtime/app configuration, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer Bajaj insurer icon render fix

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-bajaj-insurer-icon`.

- Verified production insurer master contains `Bajaj General Insurance Limited`; existing aliases already resolve that name to the Bajaj insurer key.
- Switched that key from the catalog Bajaj PNG to the existing mobile-safe Bajaj PNG under `apps/mobile-app/assets/vehicles/bajaj-allianz.png`.
- This fixes the missing Bajaj insurer icon anywhere the shared `getInsurerLogoSource()` resolver is used, including My Policies and Policy Detail.
- No API/RPC/schema/RLS, native dependency/config, runtime version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer Policy Detail renewed-action green pill

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-renew-action-green-pill`.

- The `Add renewed policy` action in the Policy Detail page header now uses green text and a green refresh icon.
- It uses a soft green background matching the status-pill visual language and has no border.
- Navigation and renewal eligibility logic are unchanged.
- No API/RPC/schema/RLS, native dependency/config, runtime version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer My Policies renewed-policy dedupe

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-policy-renewal-dedupe`.

- Customer App → My Policies no longer shows an old expired policy beside its renewed replacement for the same vehicle.
- Internal policies now load `status` and `superseded_by_policy_id`; explicitly superseded/cancelled/canceled/rejected/void records are excluded from the visible list.
- Remaining internal + external policies are collapsed to one latest policy per vehicle using newest coverage start date, then end date, with SIBL preferred on an exact tie.
- The All / Active / Renewal Due / Expired counts, search, and rendered cards all use the same deduplicated visible-policy set.
- Historical policy rows remain in the database and policy audit/history is untouched.
- No API/RPC/schema/RLS, native dependency/config, runtime version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer Policy Detail header action + compact linked vehicle

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-policy-detail-linked-vehicle`.

- Moves the existing renewal action from the bottom of the policy summary card to the far right of the `Policy details` page header.
- The action remains conditional on the existing renewal-state logic and routes to the same Add Policy flow.
- Linked Vehicle becomes one compact, fully clickable card.
- The card shows the resolved manufacturer catalog logo on the left (existing linked-vehicle artwork remains fallback), `Linked vehicle` as the title, and the vehicle number beneath it.
- Removes manufacturer/model subtitle, separate Vehicle Number row, Vehicle Type row, and the separate `View vehicle details` row.
- Clicking anywhere on the Linked Vehicle card opens the existing vehicle detail route.
- No API/RPC/schema/RLS, native dependency/config, runtime-version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer Policy Detail status pill parity

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-policy-detail-status-pill`.

- Removes the colored dot immediately left of the Policy Detail status text.
- Restores the rounded soft-background pill treatment to match the approved Policies reference: red for expired, amber for renewal due, green for active, neutral grey fallback.
- Status wording and expiry-day calculation are unchanged: `ACTIVE`, `DUE IN Nd`, `EXPIRED Nd ago`.
- No API/RPC/schema/RLS, native dependency/config, runtime-version, permission, APK/AAB, or OTA publication change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer Policy Detail compact redesign

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `redesign/customer-policy-detail-compact`.

- Removes the `POLICY DETAIL` eyebrow, leading policy icon, and the duplicate policy-type text under the policy number.
- Reduces the policy-number font and places the timing state immediately to its right as plain colored inline text: `ACTIVE`, `DUE IN Nd`, or `EXPIRED Nd ago`, with no badge background/border.
- Replaces Cover Left with Policy Product.
- Insurer now resolves the real insurer artwork through the shared mobile catalog-logo resolver, retaining the existing insurer artwork only as a fallback.
- Removes the standalone Financial Summary card.
- Premium is shown directly below Start Date and IDV directly below End Date, with the existing Premium/IDV icons on the left.
- Existing renewal action and linked-vehicle section remain unchanged.
- No API/RPC/schema/RLS, native dependency/config, runtime-version, permission, app identifier, APK/AAB, or OTA publish change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-24 — Customer Vehicles policy status dot and model emphasis

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-vehicle-policy-dot-model-style`.

- Customer App → Vehicles now colors the Policy Number status dot by policy state: green for active policies, amber for policies due within 45 days, red for expired policies, and grey for future/upcoming coverage so a not-yet-started policy is never shown as active.
- Date-only expiry comparisons now use local calendar dates so status does not drift around midnight because of UTC parsing.
- Vehicle model text now uses the same normal navy emphasis as the manufacturer instead of faded grey.
- No API/RPC/schema/RLS, native dependency, runtime version, permission, app config, APK/AAB, or package identifier change.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-22 — Customer Add Vehicle fetched-policy lock correction v2

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `fix/customer-fetched-policy-lock-v2`.

- Corrects the incomplete PR #2260 wiring: the fetched insurer lock is now actually passed into `SearchInsurer`, so a confidently matched RC insurer is read-only/non-editable and rendered at 10% opacity. Unresolved insurer values remain editable.
- Policy No. now renders through the shared masked identifier field. A new fetched-policy lock keeps an API-provided Policy No. masked and non-editable; manually entered Policy No. remains editable and reveals the real value only while focused, matching chassis/engine behavior.
- Lock state resets on RC/account changes and at the start of a new RC fetch.
- No native/runtime/app configuration, API/RPC/schema/RLS, save contract, permission, or business-rule change.
- User explicitly prohibited APK/AAB creation. Do not trigger any APK/AAB workflow. OTA publication is not authorized until separately requested.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

## 2026-09-22 — Customer Add Vehicle fetched-policy UX

**IMPLEMENTED, NOT MERGED/PUBLISHED:** branch `ui/customer-vehicle-fetched-policy-lock`.

- Successful normal RC fetch feedback is now a 2.5-second popup instead of a persistent inline success banner.
- Policy No. adopts the existing chassis/engine alternate-character mask when unfocused.
- The insurer selected-status line is removed.
- A confidently fetched insurer is locked read-only and visually reduced to 10% opacity; unresolved insurer matches stay editable.
- This is JavaScript/React Native UI behavior only. No `app.json`, native dependency, permission, package ID, runtime version, API/RPC/schema/RLS, or save-contract change is included.
- User explicitly prohibited APK/AAB creation for this work. Do not trigger any APK workflow. OTA publication is also not authorized until separately requested.
- Evidence state: **IMPLEMENTED; PR/CI/merge/OTA pending; NO APK/AAB CREATED.**

# Mobile Expo Preview Handoff

> **Created:** 2026-08-17 (IST)
>
> Mandatory read before any agent modifies `apps/mobile-app`, publishes to Expo, builds an APK/AAB, changes mobile runtime/native config, or verifies the installed mobile preview app.
>
> Never store secrets, Supabase anon key values, tokens, credentials, complete customer data, policyholder PII, private vehicle identifiers beyond already visible test labels, or `.env` values in this file.

## 1. Current Preview Contract

The customer mobile app is under:

```text
apps/mobile-app
```

Current Expo project:

```text
Account/project: antnish/insureit-mobile
Branch/channel: preview
Runtime version: 0.2.0
Android package: com.insureit.mobile
Installed preview APK version: versionName 0.2.0, versionCode 4
```

The installed preview app follows Expo Updates for branch/channel `preview` and runtime `0.2.0`. Ordinary JavaScript/layout changes can ship as OTA updates when they do not require native/runtime changes.

Do not change `app.json`, native dependencies, permissions, package/bundle identifiers, runtime version, SDK version, splash/native assets, or Expo plugins and then claim OTA is enough. Those changes can require a new preview build.

## 2. Mandatory Source-State Rule

Before publishing to Expo preview:

1. Inspect the current mobile diff.
2. Run focused validation for the changed files.
3. Commit the intended mobile source changes to `main`, unless the user explicitly asks for a temporary dirty publish.
4. Publish from the intended committed source state.
5. Confirm EAS metadata shows the expected commit and `isGitWorkingTreeDirty: false`.

Dirty publishes are discouraged because Expo shows the commit with `*` in the dashboard and future agents cannot reproduce the exact bundle from Git. If a dirty publish is unavoidable, record the exact dirty files and verify the phone UI directly before claiming success.

Use commands like:

```powershell
git status --short apps/mobile-app
npm --workspace apps/mobile-app run typecheck
npx eslint <changed-mobile-files> --quiet
npm --workspace apps/mobile-app run build:web
```

`npm audit` warnings from existing dependency state are not proof that the mobile change failed. Do not run broad dependency repairs during an OTA publish unless dependency work is the actual task.

## 3. Environment Rule

Expo public mobile environment values must be present when publishing. Missing `EXPO_PUBLIC_*` values can produce a bundle that crashes at startup with:

```text
Missing mobile app environment configuration.
```

When publishing from a temporary or clean worktree, ensure the existing mobile `.env` from the normal workspace is available to the publish command before `eas update`. Prefer copying the ignored `.env` file into the temporary worktree's `apps/mobile-app/.env` so Expo CLI logs `env: load .env` and exports the expected `EXPO_PUBLIC_*` names. Do not print, paste, commit, or document the values.

Safe pattern:

```powershell
$envFile = 'C:\Users\HP\Desktop\Codex-Projects\InsureIT\apps\mobile-app\.env'
Get-Content -LiteralPath $envFile | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
    $name = $matches[1].Trim()
    $value = $matches[2].Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    [Environment]::SetEnvironmentVariable($name, $value, 'Process')
  }
}
```

Then run `eas update` from `apps/mobile-app`. If Expo CLI does not show `env: load .env` / `env: export EXPO_PUBLIC_*` before bundling, stop and fix the publish environment before creating an update.

## 4. Publish Command

Use the existing preview branch/channel and keep runtime `0.2.0` unless a reviewed native/runtime change intentionally requires a new runtime/build.

```powershell
npx eas-cli update --branch preview --message "<clear release message>" --non-interactive --json
```

After publishing, verify the latest group:

```powershell
npx eas-cli channel:view preview --json
npx eas-cli update:list --branch preview --limit 1 --json
```

The expected fields are:

```text
branch: preview
runtimeVersion: 0.2.0
platforms: android, ios
gitCommitHash: expected committed source commit
isGitWorkingTreeDirty: false
```

## 5. Device Verification Is Mandatory

An Expo dashboard update with Android `Downloads > 0` and `Known launches: None` means the phone has fetched the update but has not launched that bundle yet.

Do not claim the change is reflected on the installed app based only on:

- Expo dashboard publish success
- `eas update:list`
- update group ID
- Android download count
- successful web export/build

Expo Updates commonly downloads a bundle on one cold start and applies it on the next cold start. After every preview publish, force-stop and relaunch the installed package twice over ADB, then inspect the affected screen and logs.

Required ADB flow:

```powershell
adb devices -l
adb logcat -c
adb shell am force-stop com.insureit.mobile
adb shell monkey -p com.insureit.mobile -c android.intent.category.LAUNCHER 1
Start-Sleep -Seconds 15
adb shell am force-stop com.insureit.mobile
adb shell monkey -p com.insureit.mobile -c android.intent.category.LAUNCHER 1
Start-Sleep -Seconds 10
adb shell pidof com.insureit.mobile
adb logcat -d -v time -s ReactNativeJS:V AndroidRuntime:E ExpoUpdates:V Expo:V
```

Then navigate to the actual changed screen and capture a screenshot:

```powershell
adb shell screencap -p /sdcard/insureit-mobile-verify.png
adb pull /sdcard/insureit-mobile-verify.png insureit-mobile-verify.png
```

Use visual inspection for the changed UI. If the relevant screen is blocked by data state, say that clearly and verify the closest reachable changed screen. Do not claim an unreachable downstream screen was verified.

## 6. Common Failure Modes

**Dirty update published but not reproducible**

- Symptom: Expo dashboard shows commit with `*` or `isGitWorkingTreeDirty: true`.
- Fix: commit the intended source changes, publish again from a clean source state, verify `isGitWorkingTreeDirty: false`.

**Downloaded but not applied**

- Symptom: Expo dashboard Android downloads increase, but known launches are missing or the UI still looks old.
- Fix: force-stop and relaunch the installed app twice. Confirm logs and screenshot.

**Wrong source state published**

- Symptom: app appears to go backwards or misses recent UI work.
- Fix: identify the latest intended mobile commit, publish from that state, and verify on-device.

**Missing environment**

- Symptom: startup crash with `Missing mobile app environment configuration`.
- Fix: republish from the intended source with mobile `.env` available to Expo CLI; verify Expo logs `env: load .env`, then verify two cold launches.

**Native/runtime mismatch**

- Symptom: app closes before OTA JavaScript can run, native module error, runtime mismatch, or changed native config is not reflected.
- Fix: OTA is insufficient. Build a new preview APK/AAB only after user approval.

## 7. Current Recent Preview Evidence

Latest published preview OTA for internal claim stage/document alignment:

```text
Source commit: afc533f9f629032cb6d2be6ebb01b30eb448cf9f
Message: Expo preview from main afc533f9f629032cb6d2be6ebb01b30eb448cf9f
Update group ID: 144f2c6a-e0e8-42b5-b7b6-af427b25d49e
Android update ID: 01a0671a-f487-79b7-a73c-0c64cb33ff73
iOS update ID: 01a0671a-f487-7f52-86ce-b55d244ef6d2
Runtime version: 0.2.0
GitHub Actions run: 33751628079
```

The protected publisher verified exact current `main`, the compatible runtime, and completed successfully for Android and iOS. No APK/native build ran. No Android device was connected through ADB, so the installed app and changed internal claim screens remain **UNVERIFIED ON DEVICE**.

Latest verified preview OTA for the refined customer Start Claim screen:

```text
Source commit: cb3a5aa1de9c134f62f5fa5ff5f035af21e0c183
Message: Merge mobile Start Claim refinement
Update group ID: 3ba0c189-d6ac-4efc-8d30-d10d84c56d79
Android update ID: 01a01d3c-c4fb-799e-be08-e8dd10386091
iOS update ID: 01a01d3c-c4fb-7089-8b71-a07bed8a84c9
Runtime version: 0.2.0
GitHub Actions run: 32328604314
```

The OTA publisher checked out the exact merged source commit and completed successfully for both Android and iOS on the existing `preview` branch/runtime. Installed-device cold-launch and screenshot verification remained blocked because no Android device was connected through ADB in the publishing session.

Latest verified preview OTA wiring the previously unused Start Claim artwork into the live route:

```text
Source commit: 4aedc96e4c9dee6f6beb270ae993e25d06c25a66
Message: Render Start Claim artwork
Update group ID: e1cad678-a328-44cd-ba9f-b147fb1657d8
Runtime version: 0.2.0
GitHub Actions run: 32247962686
```

The route now imports and renders `assets/brand/start-claim/start-claim-hero.png` and `assets/brand/start-claim/start-claim-footer-scene.png`. Typecheck, focused ESLint, web export, and `git diff --check` passed. Android device `00078344S000834` completed a cold launch and displayed the Start Claim screen with the supplied hero artwork; the downstream claim-intimation flow also opened without matched fatal/runtime errors. The temporary authenticated publisher workflow was removed after publication.

Latest republished preview OTA for the current `main` claim workflow source:

```text
Source commit: 5335457b155f66e0a9176616628daa20a469a8de
Message: Republish current main claim workflow refinements
Update group ID: e3bb930a-e969-436e-9558-f74fa57f8f25
Android update ID: 01a019c5-5f37-79d8-a5ce-7553b6f6b54a
iOS update ID: 01a019c5-5f37-7899-93a9-e1c99c80a7f4
Runtime version: 0.2.0
GitHub Actions run: 32247346118
```

The external workspace supplied for comparison contained the same hashes as the committed `main` files for Start Claim, Spot Intimation, Spot Status, Claim Intimation/Claim Detail, and the supplied `spot-intimation` / `start-claim` artwork. The current OTA was republished from `main` to ensure those screens and assets are included in a fresh bundle. Android device `00078344S000834` completed two cold launches, logged `Running "main"` both times, remained alive, and showed no matched fatal/runtime or missing-environment errors. The fresh device screenshot rendered the restored fleet dashboard with the custom fleet and quick-action artwork; downstream claim-screen navigation was not re-run after the cold launch.

Latest verified preview OTA restoring the committed mobile preview source:

```text
Source commit: 8816aad97cde2e839980dd943e7757c0ce86c636
Message: Restore mobile preview app state
Update group ID: 22f4d8ae-3416-44e1-a406-aec9d412d00a
Android update ID: 01a019b8-b75b-79b4-a874-25b5b9a438f2
iOS update ID: 01a019b8-b75b-7b78-b08a-c8de53f3b653
Runtime version: 0.2.0
GitHub Actions run: 32246220731
```

The update was published from the exact clean source commit through the protected GitHub Actions Expo credential and EAS `preview` environment. Android device `00078344S000834` completed two cold launches, logged `Running "main"` both times, remained alive, and showed no matched fatal/runtime or missing-environment errors. A fresh screenshot verified the restored external Claim Journey at Claim Intimation with the shared navy customer bottom navigation.

Latest preview OTA continuing from the accident-time-picker baseline:

```text
Source branch: mobile/timepicker-spot-actions
Source commit: 2a442b90a7ed9c14d496ff432e698ccef9b64edc
Base commit: 82780eb19151fc8acda6525489bd4bd18ea04687
Message: Refine external claim spot status actions
Update group ID: 7e49b25d-f0f6-4993-b630-6d072d29b192
Android update ID: 01a00e9b-4074-7469-b4f3-1b94da589f4f
iOS update ID: 01a00e9b-4074-7335-838a-c3b8be8e28a0
Runtime version: 0.2.0
EAS metadata: isRollBackToEmbedded false
Verification before publish: `npm --workspace apps/mobile-app run typecheck` passed; focused ESLint for `claim-detail.tsx`, `self-managed-spot-status.tsx`, and `request-claim-assistance.tsx` passed.
Publish environment: Expo CLI logged `env: load .env` and exported the expected `EXPO_PUBLIC_*` names.
Device verification: blocked because `adb devices` showed no connected device immediately after publish.
```

Included change:

- External/self-tracked claim detail now removes the `Get Help` quick action and lays out `Update Current Stage` plus `Request Assistance` as two equal side-by-side columns. Sankalp-managed claim actions are unchanged.

Latest approved preview OTA rollback to the user-requested accident-time-picker state:

```text
Source commit shown by EAS: 82780eb19151fc8acda6525489bd4bd18ea04687
Original source group republished: 662027d5-685b-4032-a1ab-7adca9b43ec1
Message: Rollback preview to accident time picker state
Update group ID: 41f252be-a386-4107-99a1-3078d283003a
Android update ID: 01a00e5c-f990-7740-82a6-e4eb0042ba9f
iOS update ID: 01a00e5c-f990-7a0b-9cef-dd9ac1a44579
Runtime version: 0.2.0
EAS metadata: isGitWorkingTreeDirty true because this is an exact republish of the prior dirty OTA bundle.
Device verification: ADB two cold launches on Android device 00078344S000834 completed without a React Native startup crash; the installed app rendered the recovered time-picker-era dashboard.
```

**LEARNING:** after the user explicitly requested rollback to the accident-time-picker state, update groups `4e75c429-aa00-4477-bf78-7099897d13ce` and `720ee831-f0ee-4a64-a266-bdd267cffad3` are superseded. Do not republish them unless the user explicitly asks to move forward again.

Latest APK baseline build for this rollback point:

```text
Build type/profile: Android internal APK, EAS profile `preview`
Build ID: 2a32890c-3ffe-464c-8efa-5452937cd675
Source commit: 82780eb19151fc8acda6525489bd4bd18ea04687
Git message: Refine external claim steps and time picker
Channel: preview
Runtime version: 0.2.0
App version: 0.2.0
Android build versionCode: 6
Artifact URL: https://expo.dev/artifacts/eas/R20RhbUSXx3qWoUpWlc6IdSqMtX5hZqH1WSt98lMik8.apk
Local artifact: apps/mobile-app/insureit-timepicker-preview-v6.apk
Build completed: 2026-08-17T06:43:04Z
```

This APK follows the `preview` channel, whose current latest OTA group is `41f252be-a386-4107-99a1-3078d283003a`. Build submission loaded EAS preview environment variables and used remote Android credentials. Device install verification was not completed in the same session because ADB disconnected after the artifact download.

Superseded preview OTA republished from current `main` after the policy-detail hero fix:

```text
Source commit: 5ee08148681f649a14e1844e74a9b9a2e6a4d1a2
Message: Republish current main with policy hero fix
Update group ID: 4e75c429-aa00-4477-bf78-7099897d13ce
Android update ID: 01a00e58-10b9-7cf2-bb4c-a3fca32464fe
iOS update ID: 01a00e58-10b9-7824-99d6-f2a69bca8022
Runtime version: 0.2.0
EAS metadata: isGitWorkingTreeDirty false
Device verification: ADB two cold launches on Android device 00078344S000834 completed without a React Native startup crash; current dashboard rendered from the installed app. Source-state verification confirmed this publish includes the Policy Detail hero cap and the external-claim Spot Intimation accident time picker.
```

**LEARNING:** update group `720ee831-f0ee-4a64-a266-bdd267cffad3` was published from commit `00ab7309`, which fixed the hero but missed later `origin/main` work that arrived while publishing. It was superseded by `4e75c429-aa00-4477-bf78-7099897d13ce`, published from current commit `5ee08148`. Do not use `720ee831` as the current recovery target.

Superseded preview OTA with policy-detail hero fix reapplied on top of the time-picker/mobile UI state:

```text
Source commit: 00ab7309e26cead1d46b4c7d2967e31c98c5e247
Message: Fix policy detail hero on approved time picker state
Update group ID: 720ee831-f0ee-4a64-a266-bdd267cffad3
Android update ID: 01a00e4a-58de-7f51-b7bf-f33598088760
iOS update ID: 01a00e4a-58de-7aac-a1c7-984463678fc5
Runtime version: 0.2.0
EAS metadata: isGitWorkingTreeDirty false
Device verification: ADB two cold launches on Android device 00078344S000834 completed without a React Native startup crash; the newer external-policy list UI rendered; Policy Detail for policy `4578` rendered with the hero content capped to the filled area and without the prior large blank expanded section.
Source-state verification: `apps/mobile-app/app/customer/self-managed-claim.tsx` still contains the external-claim Spot Intimation accident time picker (`TimePickerField`, `TimePickerModal`, `timePickerOpen`).
```

**LEARNING:** the earlier `Apply policy detail hero fix on time picker state` update group `2db69525-5f5d-4bc5-a08f-b9c2ae1b3c5b` did not fix the real blank-space issue on device. The actual working fix caps the Policy Detail hero layout height in `apps/mobile-app/app/customer/policy-detail.tsx` while preserving the restored time-picker state. Do not republish `2db69525` as a fixed point.

Latest user-intended external claim time-picker recovery publish:

```text
Source commit shown by EAS: 82780eb19151fc8acda6525489bd4bd18ea04687
Original source group republished: 662027d5-685b-4032-a1ab-7adca9b43ec1
Message: Restore working external claim time picker state
Update group ID: 5a9329d3-536f-4cba-b8b4-90fb9f41446f
Android update ID: 01a00e24-411a-7e2b-916f-661d370bef09
iOS update ID: 01a00e24-411a-72e3-bc14-ce4fd40a95ee
Runtime version: 0.2.0
EAS metadata: isGitWorkingTreeDirty true because this is an exact republish of the prior dirty OTA bundle.
Device verification: ADB two cold launches on Android device 00078344S000834 completed without `Missing mobile app environment configuration`; dashboard rendered; external claim tracker opened and showed the current Spot Status stage.
```

**LEARNING:** when the user says the mobile app had later UI updates that were erased, do not rebuild only from the commit shown beside a dirty Expo update. Use `eas update:republish --group <original-group>` to preserve the exact OTA bundle. Group `e68ed658-b0a0-4b3a-a6a5-2b66e42f67a5` and rebuilt group `6dd3e7da-86e4-4bf0-8287-a372f6233ec4` led to `Missing mobile app environment configuration` on the connected Android device. Exact republish group `f88a9bef-e9e3-40a1-b907-9e34994c5449` restored an earlier external-claim refinement, but the user identified the intended final working state as the later time-picker update. The current recovery point is `5a9329d3-536f-4cba-b8b4-90fb9f41446f`, exact republish of original group `662027d5-685b-4032-a1ab-7adca9b43ec1`.

Previous policy-detail hero-height recovery publish, superseded by the rollback above:

```text
Source commit: 15d87986e1264a1ab8b7e5a58b9d9723823c53c4
Message: Hotfix policy detail hero env publish
Update group ID: 8739257d-7689-48f3-aae7-bf0537a438fb
Android update ID: 01a00e0e-c852-72df-a9d1-3dd5cf893bae
iOS update ID: 01a00e0e-c852-739b-99fc-b92ee521668a
Runtime version: 0.2.0
EAS metadata: isGitWorkingTreeDirty false
Device verification: ADB two cold launches on Android device 00078344S000834, app remained alive, current dashboard/policies UI rendered, and Policy Detail hero card rendered compact without the prior blank expanded area.
```

**LEARNING:** update group `252d828a-aa21-43af-ad3d-25a209e84955` was published from the same source commit but without the clean worktree `.env` file being loaded by Expo CLI. It crashed with `Missing mobile app environment configuration` and was superseded by `8739257d-7689-48f3-aae7-bf0537a438fb`. If a device launches the bad cached update once, force-stop and relaunch twice so Expo Updates can recover and apply the superseding group.

Previous clean external-claim refinement publish:

```text
Source commit: 82780eb19151fc8acda6525489bd4bd18ea04687
Message: Clean worktree: external claim steps and time picker
Update group ID: e68ed658-b0a0-4b3a-a6a5-2b66e42f67a5
Android update ID: 01a00c6d-e57a-7ce3-9d97-9ba72f1e69cb
iOS update ID: 01a00c6d-e57a-7532-9394-aaa12c76b1aa
Runtime version: 0.2.0
EAS metadata: isGitWorkingTreeDirty false
```

The first Start Claim screen was verified to show the duplicate `Vehicle` section label removed. The deeper Spot Intimation/time-picker screen requires selecting a vehicle with an external policy; if the selected vehicle shows `No policy recorded for this vehicle`, the downstream time-picker screen is not reachable from that data state.


- **2026-12-15 — Customer App Add Vehicle red required markers:** RC Number now has a red asterisk; Manufacturer, Model, Manufacturing year and Vehicle class markers use #DC2626 without changing label styling. Shared selector opts in only on Add Vehicle; optional fields, existing validation, fetch/save and layout unchanged. Regression coverage updated; Prior mobile and web CI passed; fresh CI and installed-device QA pending. Merge and production OTA authorized; no database or native build changes.


- **2026-12-16 — Customer App Profile white surface and actionable KYC pulse:** Profile-only white safe-area, fixed heading, sticky stack and scroll surface; retain navy navigation and card styling. Native opacity-only blue border/glow pulse (2.4s cycle) on actionable KYC, stops on blur, review/approval, loading or reduced motion; noninteractive overlays, existing navigation/contact/document behavior retained. Source checks and 16 predicate cases passed; canonical regression extended. CI and device QA pending; no DB/API, merge, OTA or native build authorized.

## 8. Handoff Updates

Latest verified self-managed claim tracker UX OTA:

```text
Source commit: b594c3ba479af19ecf155031fa83a6d269ab1dc8
Message: Publish self-managed claim tracker UX
Update group ID: 7fa30f15-623e-49a7-a25a-b1ffa9b36d28
Android update ID: 01a0196d-f2c4-7e2d-a097-86328d71382f
iOS update ID: 01a0196d-f2c4-7bbb-894f-f6ee2d29d1ab
Runtime version: 0.2.0
EAS metadata: gitCommitHash matched the clean current-main source commit
Publish note: EAS reported ECONNRESET while uploading asset metadata and the runtime fingerprint; both platform bundles uploaded and the update was published.
Device verification: ADB device 00078344S000834 completed two cold launches; package com.insureit.mobile remained alive and emitted no ReactNativeJS, AndroidRuntime, ExpoUpdates or Expo errors.
```

Update this file after material changes to:

- Expo runtime/channel/branch/build profile
- preview APK version/runtime compatibility
- mobile publish or verification protocol
- durable OTA failure lessons
- current clean preview update evidence

Latest external claim stage visual hierarchy OTA:

```text
Source commit: 5a29351fef7ec68bb9c6b25797fe88f8aadd2ac7
Message: Refine external claim stage visual hierarchy
Update group ID: 1de9d0d4-e1c9-44c1-b9d3-f3c4afd2e086
Android update ID: 01a019f6-141d-7dd3-8bd2-b423a1292389
iOS update ID: 01a019f6-141d-74d5-9fa0-273aee6901e3
Runtime version: 0.2.0
GitHub Actions run: 32251824563
EAS metadata: gitCommitHash matched the committed source; workflow checkout was clean.
Device verification: BLOCKED; `adb devices -l` returned no connected device after publication. Perform two cold launches and visual verification when the Android device reconnects.
```

Latest external claim contrast correction OTA:

```text
Source commit: 671aa9b1a7d4a8e075375913ede95f210206d1f6
Message: Improve contrast for external claim stages
Update group ID: 2bd4c38e-651d-4950-89a9-a60dbda9bf6f
Android update ID: 01a01a03-06b5-7406-94fb-74802dbb5455
iOS update ID: 01a01a03-06b5-7ca9-803c-29d6a7404d3f
Runtime version: 0.2.0
GitHub Actions run: 32253021080
Device verification: two cold launches completed on Android device 00078344S000834; app remained alive and emitted only normal `Running "main"` startup entries. A fresh stage-route capture verified the white shield logo and navy header treatment. The requested real milestone form was unavailable for the supplied deep link ID, so field-level stage content was not claimed verified.
```

Use `docs/CURRENT_CHAT_HANDOFF.md` only for short active continuation status. Keep the durable mobile publishing rules here.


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


## 2026-09-21 — Partner Business reference-layout redesign

**IMPLEMENTED / NOT YET DEPLOYED:** branch `ui/partner-business-reference-layout-v3` rebases the approved Business redesign onto the latest `main`. It reuses the Home hero background asset and Home typography scale, adds the full-width branded hero with logo/actions and floating search/filter surface, and enlarges/refines the Business Overview, trend, product, insurer placeholder, Quick Actions and Network surfaces. No backend, RPC, schema, RLS, authorization, native dependency, runtime-version or APK/AAB change is included. Top Insurers remains evidence-safe because the current Business payload does not supply insurer-wise totals.


## 2026-09-21 — Partner Business header reference parity

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `ui/partner-business-header-reference-v2` refines the Partner Business hero/header to the approved compact reference while keeping INSUREIT branding. The current Partner source and the runtime-0.1.0 compatibility Business source both use the existing Home `hero-banner.jpg` background, INSUREIT app icon + wordmark treatment, compact bell/profile actions, left-side Business/greeting copy, right-side stacked growth copy, and the overlapping search/filter shell. No backend, schema, RLS, auth, native dependency or runtime-version change is included.


## 2026-09-21 — Partner Business clean reference header

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `ui/partner-business-clean-reference-header` keeps the approved skyline/up-arrow `assets/figma-dashboard/hero-banner.jpg` background and tightens its crop/hero height to the latest reference. The Business hero now contains only INSUREIT branding, the Business title, notification/profile controls, and the overlapping search/filter shell. Removed from both current Partner and runtime-0.1.0 compatibility source: `Track, Analyse, Grow.`, the `Good Morning, Partner` greeting, and the `MORE / POLICIES / STRONGER / RELATIONSHIPS / BRIGHTER / TOMORROW` stack. No backend, schema, RLS, auth, native dependency or runtime-version change.


## 2026-09-21 — Partner Business uploaded-background + Home-header parity

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `ui/business-header-home-parity-reference-bg` updates the Business hero to use the user-approved blue skyline + glowing growth bars + white upward-arrow artwork as `apps/partner-app/assets/business-header-reference.jpg`. The header now reuses the Home INSUREIT Partner logo asset, Home-style bell control, Home-style initials profile control, and positions the `Business` title directly above the overlapping Search/Filter shell. The same source is mirrored into `scripts/partner/compat/partner-business-reference-0-1.tsx`, and both 0.1 compatibility workflows copy the new background asset into the locked runtime-0.1.0 checkout before typecheck/publish/build. No backend, schema, RLS, auth, native dependency or runtime-version change is included.


## 2026-09-21 — Partner Business visible banner/Home-size fix

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `fix/business-header-home-size-visible-banner` replaces `apps/partner-app/assets/business-header-reference.jpg` with the exact user-approved uploaded blue skyline/growth-arrow artwork (mobile-optimized 600px derivative), changes the Business hero to the same runtime-0.1.0 Home hero size/framing (`height: 158`, backdrop `left: -6%`, `top: -8`, `width: 112%`, `height: 182`, `opacity: 0.70`, `scale: 0.92`), restores the Home brand lockup treatment, and matches the Home search overlap/height (`-10`, `49`). The same source is mirrored to the 0.1 compatibility Business file. No backend/schema/RLS/auth/native/runtime change.


## 2026-09-21 — Partner 0.1.0 Policies banner delivery correction

**IMPLEMENTED; PR #2191; CI/merge/OTA verification pending.**

- Branch: `fix/partner-policies-home-size-banner-0-1`.
- The Partner Policies compatibility screen uses `apps/partner-app/assets/partner/banners/policies-header-reference.jpg`, the user-supplied Policies banner.
- Policies hero geometry now matches the approved Home hero: height `158`, backdrop `left: -6%`, `top: -8`, `width: 112%`, `height: 182`, opacity `0.70`, scale `0.92`, and search overlap `-10`.
- Root cause of the prior installed-app mismatch: `.github/workflows/publish-partner-0-1-home-hero-reference-once.yml` was still installing the Policies screen from pinned commit `9c2379b1bafc3189b6027f536e113f0b1f9ec46b`, so later Policies banner changes in current tooling were not included in runtime 0.1.0 OTA bundles.
- The workflow now copies the current `scripts/partner/compat/partner-policies-reference-0-1.tsx` and the current Policies banner into the approved 0.1 compatibility checkout, with guards for the banner path and Home geometry.
- No native/runtime configuration change and no APK/AAB is required. After merge, publish through the existing runtime `0.1.0` preview OTA workflow and perform two cold launches before claiming installed-device verification.


### 2026-09-21 — Policies banner binary repair follow-up

The first runtime-0.1.0 OTA attempt after PR #2191 failed during Expo bundling because `policies-header-reference.jpg` was not a valid JPEG blob even though the path/extension were correct. Branch `fix/partner-policies-banner-valid-jpeg` replaces only that asset with a valid JPEG derived from the user-supplied banner. **IMPLEMENTED; PR #2198; CI/merge/OTA verification pending.**


## 2026-09-21 — Partner 0.1.0 Policies JPEG normalization follow-up

**IMPLEMENTED; PR/CI/merge/OTA verification pending.**

- The Policies banner repository object is a real binary JPEG, not base64 text.
- The earlier runtime-0.1 OTA repair incorrectly attempted `base64 --decode` on that binary file and failed with `base64: invalid input`.
- The prior direct copy reached Expo/Metro but the supplied progressive JPEG produced `unsupported file type: undefined` in the legacy runtime-0.1 export path.
- The workflow now copies the binary banner directly, verifies it as JPEG, then uses ffmpeg to normalize only the temporary compatibility copy to a baseline JPEG before Expo export.
- The committed user-supplied banner is not replaced; only the OTA staging copy is normalized for legacy bundler compatibility.
- No APK/AAB, runtime-version, native-config, schema, RLS, or policy business-logic change.


## 2026-09-21 — Partner Business banner Android decode fix

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `fix/partner-business-banner-baseline-jpeg` addresses the live Business hero showing only its blue fallback despite correct layout metrics. The root cause is the shipped `business-header-reference.jpg` being a progressive JPEG; the runtime-0.1.0 Expo/Android path can fail to render it reliably. The 0.1 OTA workflow, 0.1 APK workflow, and current Partner preview OTA now transcode the Business banner to a baseline 1664x936 JPEG before export and assert baseline JPEG + exact output dimensions. Business geometry remains unchanged: hero 158; image -6%/-8/112%/182/0.70/0.92; search -10/49.

## 2026-09-21 — Partner 0.1.0 Policies baseline-JPEG repair

**IMPLEMENTED; CI/merge/OTA verification pending.**

- Branch: `hotfix/partner-0-1-policies-baseline-jpeg-final`.
- Root cause after PR #2191 merge: the runtime-0.1.0 Expo/Metro export rejected `policies-header-reference.jpg` as an invalid JPEG despite repository-level file checks.
- Replaced the asset with a validated baseline JFIF JPEG derived from the same user-supplied banner artwork (480×270, baseline JPEG) so the legacy Metro asset parser can read dimensions reliably.
- No native/runtime configuration, APK/AAB, schema, or policy business logic change.

## 2026-09-21 — Partner 0.1 shared OTA Business-banner unblock

**IMPLEMENTED; PR/CI/merge/OTA verification pending.**

- Branch: `hotfix/partner-0-1-business-banner-ota-unblock`.
- The Policies baseline-JPEG repair merged, but the shared runtime-0.1 compatibility workflow then stopped earlier in the Business install step because ffmpeg could not decode the newer `business-header-reference.jpg` bytes.
- To avoid changing Business layout or semantics while unblocking the requested Policies OTA, the Business header asset is restored to blob `6b5346c0669beaf94e4e4c64b4714ae51f4445dd`, from commit `475128f9cb620d995caf80cbd86c8a462b22e2a6`, where the Partner verification workflow (including Expo web review build) completed successfully.
- No native/runtime configuration, APK/AAB, schema, database, policy logic, or Business layout change.

## 2026-09-21 — Partner 0.1 Business ffmpeg blocker removal

**IMPLEMENTED; PR/CI/merge/OTA verification pending.**

- Branch: `hotfix/partner-0-1-skip-business-ffmpeg`.
- After restoring the last Partner-verify-passing Business banner bytes, the shared runtime-0.1 workflow still failed because it unnecessarily re-decoded that JPEG with ffmpeg, which exited 69 before the Policies step.
- The Business compatibility step now copies and validates the JPEG directly. The asset itself previously passed the Partner Expo web review build, so this removes the failing transcoder without changing Business layout or behavior.
- No native/runtime configuration, APK/AAB, database/schema, Business logic, or Policies logic change.


## 2026-09-21 — Partner 0.1 Policies Home-header parity

**IMPLEMENTED; PR/CI/merge/OTA verification pending.**

- Branch: `ui/partner-policies-home-header-parity`.
- Policies keeps the approved Policies banner and locked Home geometry, but reduces banner opacity from `0.70` to `0.55` for a slightly more faded background.
- The left brand area now uses the exact Home treatment: `insureit-partner-official.png` plus the `insureit / Partner` brand text, with the same Home sizes.
- The right-side activity control now uses Home's `Feather clock` icon/button treatment, and the profile avatar uses the exact Home dimensions, white fill, border and shadow.
- Policies title font size is reduced from `20` to Home's `14` scale; subtitle is reduced proportionally.
- The runtime-0.1 OTA workflow now guards the `0.55` opacity, Home logo asset, Home clock icon and 14px Policies title before publishing.
- No APK/AAB, native/runtime configuration, schema/database, or policy business-logic change.


## 2026-09-21 — Partner Business panoramic banner visibility fix

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `fix/business-banner-visible-panorama` addresses the live Business header still appearing flat blue. The approved skyline/growth-arrow artwork is now pre-cropped to a **1664x487 baseline JPEG panorama**, which puts the city/arrow inside the actual short mobile hero instead of leaving most of the visible crop as blue sky. The hero remains **158dp** high, but the image now fills it edge-to-edge (`left: 0`, `top: 0`, `width: 100%`, `height: 100%`, `opacity: 0.96`). Search remains `marginTop: -10` and `height: 49`. The 0.1 OTA/APK and current preview OTA workflows now verify and preserve the 1664x487 baseline JPEG instead of stretching it back to 1664x936.


## 2026-09-21 — Partner 0.1 Business uploaded header banner

**IMPLEMENTED; PR/CI/merge/OTA verification pending.**

- Branch: `ui/partner-business-uploaded-header-banner`.
- Replaces `apps/partner-app/assets/business-header-reference.jpg` with the user-supplied blue city / growth-chart / upward-arrow artwork for the Partner Business page hero.
- The compatibility screen already references this asset path, so no Business data or layout logic changes are required.
- The uploaded artwork was normalized to a baseline JPEG for the legacy runtime-0.1 Expo/Metro pipeline; the OTA workflow now verifies the new asset dimensions before publish.
- No APK/AAB, native/runtime configuration, database/schema, or Business reporting logic change.


## 2026-09-21 — Customer OTP login bounce fix

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `fix/customer-otp-post-login-routing` changes only the post-OTP customer routing guard in `apps/mobile-app/lib/auth.ts`. A freshly authenticated customer with an **active** profile is no longer signed out and redirected to `/login` solely because both `getCustomerForUser()` and `getOnboardingApplicationForUser()` return null. The session is preserved and routing continues to Customer Home, which already supports a missing customer record and can route the user into onboarding. Explicitly inactive customer profiles still revoke the local session and return to Login exactly as before. No database/schema/RLS/RPC/native/runtime-version changes.


## 2026-09-23 — Partner Claims runtime 0.1.0 delivery correction

**IMPLEMENTED / NOT MERGED / NOT PUBLISHED:** branch `fix/partner-0-1-claims-header-runtime`.

The user confirmed that all Partner App changes must reach the latest installed Partner APK `0.1.0 (5)` through runtime OTA. The current-source Claims hero change had been published only to runtime `0.2.0`, so it could not reach that installed binary.

This correction:
- synchronizes `scripts/partner/compat/partner-claims-reference-0-1.tsx` with the current approved Claims screen;
- uses `assets/partner/banners/claims-header-reference.jpg` as the Claims hero background;
- removes the legacy extra Claims foreground artwork overlay;
- preserves the current official Partner logo, Home-scale header treatment, compact KPI/tabs/cards, search/filter/sort/pagination and existing claims data/RPC semantics;
- updates `.github/workflows/publish-partner-0-1-home-hero-reference-once.yml` to copy and validate the Claims header image into the approved runtime-0.1 compatibility checkout before Expo publish;
- adds the Claims header asset to the workflow path trigger so later changes can reach runtime 0.1.0.

Target delivery:
- Installed APK: `0.1.0 (5)`
- Runtime: `0.1.0`
- Channel: `preview`
- Delivery: existing runtime-0.1 OTA compatibility workflow

Safety:
- no APK/AAB build
- no native EAS build
- no runtime-version change
- no native dependency/config change
- no database/schema/RPC/RLS change


---

## 2026-10-06 — Customer Exchange marketplace first visual draft

- Branch: `feature/customer-exchange-marketplace-draft-2026-10-06`.
- Customer App runtime remains **0.3.0**; no native package/config/runtime-version change.
- Replaced `apps/mobile-app/app/customer/exchange.tsx` Coming Soon placeholder with an isolated first-draft marketplace screen for visual approval.
- Buy tab: local sample commercial-vehicle inventory, search, category filtering, favorites, verification states, vehicle detail, controlled seller-contact messaging and interactive demo bid increments.
- Sell tab: first-draft listing form, vehicle type selection, guided-photo placeholders, expected price, Open Bidding presentation, seller privacy explanation and listing preview.
- My Activity: locally reflects saved vehicles, demo bids and the current-session draft listing.
- **Safety boundary:** sample vehicles are presentation data only. Demo bids and sell drafts live only in React screen state; nothing is persisted to Supabase and no seller/buyer personal data is exposed.
- Existing Customer Home quick action route remains unchanged; only the Exchange destination implementation is replaced.
- No schema, migration, RLS, API/RPC, payment, call-masking, APK/AAB or native-runtime change.
- PR #2846 merged as `926cc07465b5313b25f323c0a9433017fdabbb92` after **Verify mobile app #952** and **Verify web portal #5352** passed.
- Production runtime **0.3.0 OTA DEPLOYED** successfully via `Publish customer 0.3.0 production OTA` run **#156** from merge commit `926cc07465b5313b25f323c0a9433017fdabbb92`.
- Installed-device verification remains pending. **NO APK/AAB CREATED.**


---

## 2026-10-06 — Customer Exchange premium V2 visual system

- Branch: `redesign/customer-exchange-premium-v2-2026-10-06`.
- Customer runtime remains **0.3.0** with no native package/config/runtime-version change.
- Research direction applied from leading used-vehicle/auction marketplace patterns: immersive discovery, high-confidence inventory cards, live bidding emphasis, verification/inspection trust, private managed contact, strong sell funnel and consolidated buyer/seller activity.
- Reworked Exchange visual language beyond the default Customer App theme with dark graphite/navy surfaces, electric indigo, mint success accents, warm vehicle-specific accents, larger visual hierarchy and stronger use of bundled commercial-vehicle artwork.
- Buy/Explore: premium discovery hero, live-market signal, integrated search, trust strip, category rail, featured inventory carousel, seller acquisition card, denser all-vehicle list and InsureIT trust promise.
- Vehicle detail: visual hero, verification/inspection score, live bid vs asking price, confidence grid, commercial-vehicle overview, private connection explanation and bid controls.
- Sell: premium seller hero, benefit strip, progress pattern, refined vehicle form, guided-photo grid, pricing/bidding strategy and privacy protection.
- My Exchange: polished buyer/seller activity dashboard for saved vehicles, active bids and listings.
- Removed visible draft/testing explanatory language from the Exchange UI so the screen reads as production-grade.
- Existing sample inventory and local-only bid/favourite/draft state remain unchanged internally; no Supabase marketplace persistence has been introduced.
- No schema, migration, RLS, API/RPC, payment, call-masking, APK/AAB or native-runtime change.
- **IMPLEMENTED; PR/CI/merge/production OTA/installed-device verification pending.**


---

## 2026-10-06 — Customer Exchange backend foundation

- Premium V2 PR #2847 merged as `65d263aa723f25c89f10eed4d4a9c1da693a4e86`.
- Customer production runtime **0.3.0 OTA #157 completed successfully**; no APK/AAB was created.
- Backend branch: `feature/customer-exchange-marketplace-backend-2026-10-06`.
- Added migration `20261006183000_customer_exchange_marketplace_backend.sql`.
- Core tables: `exchange_listings`, `exchange_listing_media`, `exchange_bids`, `exchange_favorites`, `exchange_contact_requests`, `exchange_deals`, `exchange_events`.
- Direct authenticated table access is revoked and RLS remains enabled; customer/staff behavior goes through explicit SECURITY DEFINER RPCs with customer-scope validation.
- Listing lifecycle: draft → pending_review → live → deal_in_progress → sold, with pause/reject/withdraw/expire paths.
- Buyer workflow: marketplace feed → favourite → bid → managed contact request → buyer deal confirmation.
- Seller workflow: own fleet → draft listing → submit for review → bid book → accept leading bid → managed deal.
- Staff workflow: approve/reject listing, resolve controlled contact, progress inspection/payment/handover/RC-transfer/completion.
- Seller/buyer phone numbers are not exposed by marketplace feed or bid-book RPCs.
- Added private `exchange-media` bucket and seller/live-listing scoped storage policies.
- Added mobile service layer `apps/mobile-app/lib/exchange.ts` for feed, listing drafts, bidding, favourites, contact, deals and media.
- Added controlled migration workflow `.github/workflows/apply-customer-exchange-marketplace-backend.yml`.
- The complete migration was executed against production inside a transaction and **rolled back successfully** to validate SQL syntax/dependencies; follow-up check confirmed `public.exchange_listings` did not remain.
- Backend PR #2848 merged as `768c69af29c8c1229cfa63a3f1ec595a4e45f6d3`; migration `20261006183000` was **APPLIED + VERIFIED** by the dedicated Exchange migration workflow run #1.


---

## 2026-10-06 — Customer Exchange live backend wiring

- Branch: `feature/customer-exchange-live-backend-2026-10-06`.
- Replaces Customer Exchange local/sample marketplace state with the applied Exchange backend and the existing premium V2 presentation.
- Startup resolves the current selected customer context, then loads live marketplace feed, owned/sellable fleet vehicles and My Exchange activity through the Exchange service/RPC layer.
- Explore uses only approved/live backend listings. No hard-coded marketplace seed vehicles remain.
- Saved vehicles now call `exchange_toggle_favorite`; bids call `exchange_place_bid`; managed callbacks call `exchange_request_contact`.
- Seller flow now requires an owned fleet vehicle from `exchange_my_sellable_vehicles`, writes drafts through `exchange_upsert_listing_draft`, uploads private photos to `exchange-media`, and submits through `exchange_submit_listing`.
- My Exchange now uses `exchange_my_activity` and exposes real seller bid review/acceptance, seller contact-request accept/decline, and buyer accepted-deal confirmation.
- Seller/buyer direct contact information remains hidden; UI continues to route contact through InsureIT.
- Pull-to-refresh reloads authoritative Exchange state after writes.
- Added `customer-exchange-live-backend-regression.mjs` and wired it into canonical mobile verification to prevent sample-data regressions or RPC/service bypass.
- Customer runtime remains **0.3.0**; no native dependency/runtime/APK/AAB change.
- Added follow-up migration `20261006184500_customer_exchange_backend_hardening.sql`: one editable draft per vehicle is enforced at the database index/RPC layer, cross-customer listing/vehicle swaps are rejected, and draft saves reuse the existing editable listing after app restarts.
- The hardening migration was executed against production inside `BEGIN … ROLLBACK` successfully; follow-up inspection confirmed migration version `20261006184500` remains unapplied and the live index/function stayed unchanged after rollback.
- **IMPLEMENTED; PR/CI/merge/production OTA/installed-device verification pending.**


- **2026-12-05 — Customer Vehicle Details white surface and scrolling:** branch `fix/customer-vehicle-detail-white-scroll-20261205` splits the registration/make/model/action identity row from model artwork so only the identity row stays fixed below the branded header; image, alerts and details scroll. Route-only white screen and white details card, preserve navigation, image resolution, data, authorization and existing actions. Source regression extended; CI and iOS/Android visual QA pending. No merge, OTA, native build or production changes authorized.


- **2026-12-05 — Customer Vehicle Details policy action highlight:** branch `fix/customer-vehicle-policy-action-pulse-20261205` styles the existing Add policy action solid navy with white icon/text and subtle shadow; active policies show a green animated status ring with a static reduced-motion fallback. Preserve policy eligibility, routes, expired indicators, sticky row, scrollable artwork, white surfaces and all backend behavior. Regression extended; CI/device QA pending. No merge, OTA or native build without separate authorization.


- **2026-12-05 — Customer model artwork manufacturer resolution:** branch `fix/customer-vehicle-image-category-resolution-20261205` includes authorized vehicle_type in `/api/customer/vehicle-image` and uses the existing shared category-aware catalog resolver. Production-observed Tata Intra V10/V30/V50 mappings and storage objects exist; duplicated Tata brand across commercial/passenger masters caused type-less lookup failure. Covers Tata/Honda ambiguity, preserves verified family matching, year-specific exact lookup, customer/account authorization, storage and display fitting. Regression fixtures added; CI, merge, manual Vercel deploy and authenticated device QA pending. No database writes or native app changes.

- **2026-12-05 — Customer Settings popup button containment:** branch `fix/customer-settings-popup-button-contained-20261205` separates horizontal sign-out button flex sizing from single-action Language/Feedback success buttons; intrinsic vertical sizing, 20dp bottom padding and 24dp card radius. Preserves text, colors, actions, and data. IMPLEMENTED on branch; initial Mobile and Web CI passed; main reconciliation requires fresh CI; merge and OTA authorized, installed Android/iOS visual QA pending; no native build authorized.


- **2026-12-05 — Customer Home manual vehicle carousel:** branch `fix/customer-home-manual-vehicle-carousel-20261205` replaces animation-only marquee with native horizontal ScrollView, preserving six-card limit, original card UI and routing; auto moves at 28pt/s when idle, pauses for touch/drag/momentum and resumes after 3s, uses repeated cycles and idle recenter, disables motion when reduced-motion or unfocused/backgrounded. Source regression added; CI, merge, OTA and iOS/Android gesture QA pending. No backend/native changes.

- **2026-12-05 — Customer Settings scroll and fixed navigation:** Settings-only opt-in in-flow bottom tabs reserve their actual layout height including safe-area inset; the bounded flex ScrollView keeps account, security, app information, update action and status fully reachable while header and tabs remain fixed. Shared tabs default remains absolute for all other routes. No visual redesign, data, security, native dependency or backend change. IMPLEMENTED on branch `fix/customer-settings-scroll-bottom-nav-20261205`; CI, merge, OTA and installed-device QA pending.


- **2026-12-05 — Customer Home carousel speed (iOS only):** PR #5599 increases idle auto-scroll speed to 65 logical pixels/s on iOS, keeps Android and other platforms at 28, preserves manual swipe, three-second resume, loop, accessibility and lifecycle. Reconciled against latest main; source regression updated; CI, merge, OTA and device QA pending. No backend/native changes.

- **2026-12-05 — Customer legal sticky document heading:** branch `fix/customer-legal-sticky-heading-20261205` renders the original authenticated legal title as the first native ScrollView sticky child, removes unused fixed-header gap, and pins only the title while document/support scroll. No duplicate heading, no content or auth legal screen changes; all six authenticated legal document routes use their own existing title. Merge and OTA authorized; CI and native visual verification pending.


- **2026-12-05 — iOS Customer Home auto-scroll recovery:** iOS-only Reanimated UI-thread frame callback and synchronous native scrollTo at 65 logical pixels/s using existing dependencies, native gesture offset tracking and 3-second scroll-event-extended cooldown (no permanent momentum-end latch); preserve triple-cycle looping, reduced-motion and foreground/focus gating, manual scrolling, original cards and six-item limit. Legacy Android/non-iOS implementation unchanged at 28. Source regression added; CI, merge, OTA and physical iOS QA pending. Runtime trigger not independently confirmed; no native build or backend changes.


- **2026-12-05 — Customer Home iOS carousel speed parity:** reduce iOS UI-thread auto-scroll velocity from 65 to 28 logical pixels/s to match existing Android reference; Android implementation, native iOS engine, manual gestures, three-second idle resume, looping, accessibility and card layout unchanged. Regression updated; CI, merge, OTA and physical iPhone visual parity verification pending. No backend/native changes.


- **2026-12-05 — iOS Customer Home carousel startup hardening:** keep 28 logical pixels/s and Android unchanged; accept unknown initial AppState until native event, retry reduced-motion lookup (fail closed), use actual usable native scroll range instead of exact three-copy width, prevent programmatic momentum from renewing manual pause, recover lost touch release after inactivity, add bounded local eligibility/startup logs with commanded and observed offsets (no IDs/PII). Actual iPhone blocking gate remains unverified; CI and device QA pending. Branch only; no native/backend changes.

- **2026-12-05 — Customer Profile Documents & KYC popup:** branch `fix/customer-profile-document-popup-20261205` moves the only upload icon into the heading with independent expand/collapse; compact Cancel/Upload and Cancel/Delete modals, filename-only signed URL opening, immediate authorized list updates, empty state and upload/delete errors. Onboarding PAN/Aadhaar files remain view-only (existing KYC workflow); ordinary customer document deletion retains RLS and requires confirmed scoped metadata deletion. No database changes or native build. CI, device and live permission checks pending.

- **2026-12-05 — Customer Profile document list modal:** branch `fix/customer-document-list-popup-20261205` replaces inline expansion with row-triggered scrollable document modal; upload is a sibling independent action; one native modal switches between list, upload, delete confirmation; existing signed links, upload/delete permissions and empty state preserved. Successful upload returns to list; delete returns to list. CI and device verification pending. No database changes in this UI PR.

- **2026-12-07 — Customer Home iOS touch isolation:** branch `fix/customer-home-ios-touch-isolation-20261207` removes iOS per-frame programmatic carousel scrolling as a conservative mitigation for reported unresponsive Home actions. Keeps manual native swipe and vehicle cards, Android legacy carousel and 28px/s unchanged; iOS automatic motion temporarily suspended pending real-device UAT. Quick Action icons/badge do not capture taps, noninteractive badge animation, closed KYC modal unmounted; all destination handlers unchanged. Static regression added. Root cause not proven without device traces. No native build or DB change.

- **2026-12-07 — Customer Add Policy reference layout and vehicle hero:** branch `feat/customer-add-policy-reference-artwork-20261207` replaces large grouped panels with compact reference cards, blue illustrated header, dynamic authenticated `CustomerVehicleArtwork` fitHero from selected/route vehicle, bundled default car fallback, red selector icons, blue validity, green optional amounts with one rupee marker, compact copy upload and SVG red gradient Save Policy. Preserves original selection, validation, RPC, upload and date logic; shared insurer icon opt-out defaults unchanged for other screens. CI/device visual parity pending; no DB or native build.

- **2026-12-07 — Add Policy alignment and fixed selectors:** branch `fix/customer-add-policy-alignment-selectors-20261207` reduces header to content height, bottom-aligns text and artwork frame, removes lower padding, displays existing manufacturer and insurer logos (fallback when absent), selected vehicle make/model and insurer branch where available. Both selectors opt into same-position search using frozen pre-keyboard anchor and keyboard-limited results; vehicle blocking retained in option and selection guard. Other selector callers retain default behavior. Static regression extended; physical iOS/Android layout and keyboard testing pending.

- **2026-12-07 — Add Policy action row (PR #5651):** equal-width white outlined Cancel and navy #071D49 Save Policy, disabled while saving; Cancel returns to previous route or scoped policies fallback and confirms unsaved details before discarding. Removed SVG gradient; existing save logic retained. Updated reference regression and idle-search regression to verify shared animated selector delegation rather than removed inline component. Fresh CI and native visual testing pending.

- **2026-12-07 — Customer Add Vehicle preview (PR #5655):** compact blue hero, existing bundled private-car fallback, authenticated pre-save model artwork keyed by account/make/model/year/type with debounce and fallback, compact white form sections, navy Save and discard-confirmed Cancel. Existing RC fetch, validation, masked fields, compliance, policy upload and save unchanged. Existing default car reused pending exact blue SUV asset visual approval. CI and authenticated native QA pending; deploy backend before OTA.

- **2026-12-15 — Customer App Add Vehicle compact RC and single-search layout:** IMPLEMENTED on `ui/customer-add-vehicle-compact-single-search-20261215`. Move artwork up/left, keep default and fetched model in identical 76–110dp responsive frame, align RC input and fixed-width Fetch horizontally, and opt five selectors into existing inline search (one input, results below). Existing lookup, model artwork retry/auth, save, insurer lock and custom manufacturer preserved. Prior mobile and web CI passed; fresh CI required after synchronization. Merge and production OTA authorized; installed-device QA pending. No database or native build changes.

- **2026-12-15 — Customer App Support white single-column redesign:** IMPLEMENTED on `ui/customer-support-white-single-column-20261215`. Compact Help & Support heading with native headset/shield icon artwork, accurate activity search, white compact contact cards, white full-width Explore Support rows without arrows, navy single Raise Ticket banner, local All/Open/In progress/Resolved filters (Resolved includes closed). Email Help and Message Us retain existing ticket routing; no direct email or live chat introduced. Existing customer scope, call, FAQ, enquiry/ticket routes, claim hint and loading/error states preserved. Source checks and 16 status filter cases passed; canonical regression assertions updated; CI and installed-device QA pending. No database, merge, OTA or native build authorized.
