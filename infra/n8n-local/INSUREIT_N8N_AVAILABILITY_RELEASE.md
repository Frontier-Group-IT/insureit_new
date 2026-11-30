# INSUREIT n8n availability — Windows host deployment order

This change does **not** permit or initiate policy booking. It prevents cloudflared/Windows outages from consuming extraction retry budgets and reports connection problems independently of PDF validity.

## 1. Windows origin

Use an elevated PowerShell session on the machine hosting `infra/n8n-local`:

```powershell
cd C:\Users\HP\insureit_new\infra\n8n-local
docker compose -f compose.yaml -f compose.proxy.yaml up -d
Get-Service cloudflared | Set-Service -StartupType Automatic
sc.exe failure cloudflared reset= 3600 actions= restart/60000/restart/60000/restart/60000
```

After pulling the reviewed proxy config, re-create the proxy service as needed. Verify public GET `https://n8n.nishant.uk/healthz` returns HTTP 200 and `{"status":"ok"}`. The endpoint returns only health, never private PDFs or editor access. Check 127.0.0.1 ports 8787 and 8788 separately. **Do not enable website health preflight until the local proxy config is deployed.**

For an optional five-minute watchdog:
```powershell
New-Item -Path C:\ProgramData\INSUREIT -ItemType Directory -Force | Out-Null
Copy-Item .\insureit-n8n-tunnel-watchdog.ps1 C:\ProgramData\INSUREIT\insureit-n8n-tunnel-watchdog.ps1 -Force
schtasks.exe /Create /F /SC MINUTE /MO 5 /TN "INSUREIT-n8n-cloudflared-watchdog" /RU SYSTEM /RL HIGHEST /TR 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "C:\ProgramData\INSUREIT\insureit-n8n-tunnel-watchdog.ps1"'
```
Review the file before registering it. The watchdog checks the GET-only `/healthz` response for `status=ok` and independently tests the local proxy port. A failed local proxy test is reported as a Docker/origin failure **without restarting cloudflared**. If the local proxy is reachable but public health fails, it restarts cloudflared once. It cannot fix Windows power-off, PC sleep or DNS failures. For persistent reliability, migrate the n8n service to an always-on machine.

## 2. Vercel website

Deploy the reviewed code, then set server-only `INSUREIT_AI_N8N_HEALTH_GUARD=true` in the intended production environment (and redeploy to apply). The existing `INSUREIT_N8N_OCR_WEBHOOK_URL` must be a permitted HTTPS signed-webhook URL.

A 530, 502, invalid/missing health response, or timeout will cause the cron to return `claimed:0` without touching retry counters or booking states. This is an availability gate, **not** an extraction success/booking authorization check.

## 3. Release checks

1. Confirm the n8n webhook and health route are reachable from the deployed Vercel runtime.
2. Confirm a simulated 530 leaves the database queue's `attempts`, `lease_id`, and `retry_after` unchanged.
3. Re-run only eligible `pending/failed` requests via the existing bounded cron.
4. Do not reset `uncertain` booking ledgers or batch-retry `unsupported` layouts.
5. Monitor n8n process, Cloudflare tunnel, Vercel 5xx and queue state; treat every failure family independently.

## Non-goals

The repair does not train Oriental products, establish Shriram issuance evidence, or resolve a Go Digit uncertain booking. Those require insurer-specific source validation and controlled reconciliation.
