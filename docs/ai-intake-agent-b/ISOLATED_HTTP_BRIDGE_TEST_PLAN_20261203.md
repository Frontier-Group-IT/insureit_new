# Agent B — Prepared isolated HTTP contract test and coordinator handoff
**Date:** 3 December 2026 (IST) · **Draft PR:** https://github.com/Frontier-Group-IT/insureit_new/pull/5461
**Ownership:** Agent B, strict exception parser branch only, no shared web/n8n/booking changes.

## What was implemented and actually executed

Two new source files committed **only** on Agent B's branch:

- `scripts/ai-intake-agent-b/uiic-isolated-http-bridge.cjs`: an entirely **in-process injected-transport contract emulator**. It never calls `fetch`, opens a socket, loads secrets, reads Supabase, requests the production webhook, changes parser admission or persists records. It represents the logical POST boundary for a **non-routable, reserved** address `https://agent-b-preview.invalid/__agent_b__/review_only`. The address is intentionally not a real service. The only accepted test endpoint string is an **exact literal**; anything else, including real production addresses, is blocked. The `headerToken` requirement validates a synthetic local secret length but never transmits the value. The injected callback receives synthetic-only request identifiers, byte count and a fixed non-sensitive test marker.
- `scripts/ai-intake-agent-b/uiic-isolated-http-bridge.test.cjs`: 31 passing async test assertions. It exercises accepted review-only response shape and explicit denial of any booking/persistence. Negative tests cover production webhook destination, host confusion, URL query or path mutation, wrong method, absent/short test token, mismatched/invalid UUIDs, signed source URL injection, wrong MIME/size/PDF header, booking/persistence intent, missing/throwing transport, simulated HTTP 403/502, non-JSON responses, forged `ok:true`/`auto_finalize_allowed:true`, altered response IDs, missing fields, changed premium gross and incorrect parser ID. **All test response data is synthetic**.

**Executed:** Ten Agent B standalone branch suites, **210/210 assertions passed**, including the new 31/31 HTTP-contract tests. These tests run the actual committed JavaScript functions in isolation, not a browser deployment and not actual HTTP sockets.

## Previous genuine n8n original PDF results still valid

Inactive n8n `Oum88IdV3q25yJwW` (six nodes, manual only, never published) reprocessed original filesystem-backed PDF binaries with source-preserving extraction; original 4047→4102 bundled and 4048→4103 / 4051→4104 / 4052→4105 TP liability each had **23/23** source checks and passed the inert web-shaped review-only compatibility candidate. Known-good IFFCO original 4037→4106 had **18/18** with the unchanged reference parser. UIIC endorsement original 4049→4107 was correctly outside this new product scope. Earlier ten original-binary replays matched historical extraction text and page counts exactly.

**Do not confuse the independent in-process simulated transport with a real HTTP integration.** No HTTP call to a live or isolated n8n webhook was made during this stage. The active website's actual TypeScript `validate()` still rejects the new parser IDs; it has not been modified here.

## Read-only HTTP bridge spec for coordinator

Once the coordinator authorizes staging an **entirely distinct non-production** endpoint and web-side integration branch:

1. Transport shall be an authenticated **POST**, JSON or multipart original PDF according to the existing bridge, exactly identity-bound to current `intake_id`/`document_id`/`request_id` UUIDs; keep PDF bytes below web 4 MiB upload cap, reject non-PDF and `%PDF-` header mismatch; never pass original signed URLs/client credentials into logs.
2. Actual HTTP receiver shall enforce authentication/short timeout and have **no production booking credentials**, no production policy/customer write capability, no connection to active intake webhook or auto-finalize. It should publish a dedicated internal test-only URL only after explicit coordinator approval.
3. Return exact United India **variant** 23-check evidence bound to the same document, with review flags and source distinctions. The currently staged candidate intentionally has `ok:false`, `validation_passed:false`, `review_required:true`, `auto_finalize_allowed:false`. This is a **held proposal** and should never be accepted by production `validate()` as a verified source merely by allowlisting parser IDs.
4. Actual website `policy-nontata-commercial-n8n.ts` / `policy-intake-n8n-bridge.ts` must be staged and tested separately by coordinator. The two current exact parser IDs are `united_india_two_wheeler_tp_native_pdf` and `united_india_private_car_bundled_native_pdf`. Do not route United GCV, commercial endorsements, IFFCO or Tata to them.
5. Preserve the two genuine **booking holds**: no independently certified CPA waiver/charge on the three TP-only originals (cannot invent CPA `0`); the bundled original prints `NEW` unregistered vehicle (cannot invent registered plate). Canonical product mapping and mandated agent-A booking protections remain separate from extraction and bridge approval.
6. Test success + bad auth + malformed PDF + mismatched identity + timeout/non-2xx/non-JSON + bad source + duplicate + stale-doc + existing working GCV/IFFCO/Tata regression, in coordinator's isolated window. Require no-write SQL proof and manual release gate.

## Current status and decisions

**Completed:** branch-only transport shape emulator and negative regression suite; exact design for a non-production HTTP bridge; prior original-PDF native n8n replays and held web-shaped response tests. All 210 branch assertions passed.

**Not performed / not approved:** A real HTTP server or webhook, an end-to-end website-to-n8n request, actual web TypeScript validator update, production merge, deploy, publish, production data change, schema migration, new customer/policy, retry or booking. The staged transport host is intentionally non-routable.

**Remaining approval dependency:** coordinator must authorize a new non-production isolated HTTP service and serialized shared web/n8n integration only after verifying working insurer routes and resolving CPA and NEW vehicle handling. Draft PR #5461 stays draft.
