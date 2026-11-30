# INSUREIT local n8n Cloudflare Tunnel watchdog (Windows PowerShell 5+).
# Run this script as a Scheduled Task every five minutes under SYSTEM.
# Does not access PDF data, modify Supabase, restart Docker, or retry bookings.
$ErrorActionPreference = "Stop"
$LogDir = Join-Path $env:ProgramData "INSUREIT"
$LogFile = Join-Path $LogDir "n8n-tunnel-health.log"
New-Item -Path $LogDir -ItemType Directory -Force | Out-Null
function Log([string]$Message) {
    $line = "$(Get-Date -Format o) $Message"
    Add-Content -Path $LogFile -Value $line
}
$service = Get-Service -Name "cloudflared" -ErrorAction SilentlyContinue
if (-not $service) {
    Log "ERROR cloudflared Windows service missing. Install the official Cloudflare Tunnel service."
    exit 2
}
if ($service.Status -ne 'Running') {
    try { Start-Service -Name cloudflared; Start-Sleep -Seconds 5 }
    catch { Log "ERROR unable to start cloudflared service"; exit 2 }
}
# Check the actual upstream service, not the POST-only webhook's 404.
# Proxy-origin outages must be reported separately and must not trigger
# endless cloudflared restarts.
$localOrigin = Test-NetConnection -ComputerName 127.0.0.1 -Port 8787 -InformationLevel Quiet -WarningAction SilentlyContinue
if (-not $localOrigin) {
    Log "ERROR local n8n webhook proxy 127.0.0.1:8787 is unreachable; check Docker/proxy, not cloudflared"
    exit 2
}
$uri = "https://n8n.nishant.uk/healthz"
$healthy = $false
try {
    $response = Invoke-RestMethod -Uri $uri -Method GET -TimeoutSec 10
    $healthy = $null -ne $response -and $response.status -ceq 'ok'
} catch { $healthy = $false }
if ($healthy) { exit 0 }
Log "WARN public /healthz unavailable while local proxy reachable; restarting cloudflared once"
try { Restart-Service -Name "cloudflared" -Force; Log "INFO cloudflared service restarted" }
catch { Log "ERROR cloudflared restart failed"; exit 2 }
exit 1
