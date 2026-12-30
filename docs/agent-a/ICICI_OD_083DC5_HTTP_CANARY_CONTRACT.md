# Agent A nonbooking HTTP502 response-path canary — proposed contract

**Exact case:** `PIR-261202-083DC5`, **no intake identifiers used in the canary request**. The old HTTP502 retry flag and once-only ledger must remain untouched.

## Controlled path and Agent B handshake

Proxy host: `https://n8n.nishant.uk` (same approved self-hosted public origin used by the real web portal). Proposed distinct, **not-yet-installed** endpoint:

`POST https://n8n.nishant.uk/webhook/insureit-agent-a-http-canary-v1`

**Never call** the active production PDF extraction webhook `/webhook/insureit-policy-intake-icici-v1`, the `/api/internal/ai-policy-onboarding/auto-book` endpoint, or any Supabase function. No live request may be made until Agent B attests that the test endpoint is a dedicated echo-only route on the same ingress/proxy, with the same HTTP response and auth hops, and contains **no SQL, Supabase, storage, PDF, trigger, policy, ledger, workflow-activation or booking nodes**. An HTTP call to a different echo route only diagnoses the shared proxy path; it does not prove the active parsing workflow's final response is healthy.

Agent A requested Agent B's confirmation on PR #5461 (conversation comment 7372264589). No shared active or inactive n8n workflow is modified by Agent A.

## Synthetic request, expected response, and metrics

Client sends only:
```json
{"kind":"insureit_http_canary_v1","request_id":"<fresh-random-v4-UUID>","test_only":true,"value":"synthetic-echo"}
```

Header: `x-insureit-policy-intake-secret` (read from the existing local/controlled credential, never printed); `content-type: application/json`. Expected status **200** with canonical JSON containing `kind`, `request_id` echoed exactly, `test_only:true`, `completed:true`, and `payload_sha256` SHA256 of the exact transmitted UTF-8 body. Host and path are allowlisted in code. Different response, 502, incomplete JSON, slow/aborted response or oversized body all **fail closed**. Log only status, total response duration (includes reading body), and this synthetic verified JSON; never logs secret, customer, policy, intake, source URL or real PDF bytes.

## Execution gates

Default `node apps/web-portal/scripts/agent-a-083dc5-response-path-canary.mjs` is a **dry run** (zero network calls). Automated tests use an in-memory mocked fetch. Only `--execute` permits network; execution additionally requires **both** `INSUREIT_AGENT_A_CANARY_B_APPROVED=1` and `INSUREIT_AGENT_A_CANARY_COORDINATOR_APPROVED=1`, and a configured 32+ char header secret. This is an operational interlock, **not a substitute** for the coordinator's documented explicit route approval. No production canary has been executed.

The test script asserts no Supabase client, database tables, finalizer, auto-book endpoint, claim/finish RPC or retry flag is referenced. Because Agent A cannot inspect an endpoint that Agent B has not yet approved/created, **absence of remote production writes remains unproven** until Agent B provides a node-graph readout and a controlled test demonstrates zero write nodes. The canary code itself has no write capability.

## Distinct release gates

1. Agent B certifies exact echo route and read-only node graph, avoiding any modifications to active workflow.
2. Coordinator authorizes one controlled synthetic call; run, record status+latency+body+request ID and no production write.
3. Independent HTTP response-health evidence from a canary is **not** approval to activate `INSUREIT_ENABLE_ICICI_OD_083DC5_HTTP502_RETRY` or consume the dedicated ledger; subsequent policy recovery requires its own authorization.

No deployment/feature flag/production data changes are part of this proposal.
