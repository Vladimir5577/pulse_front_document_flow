# E2E-проверка весовой: health, сессия, справочник, настройки, отчёты, очередь и аудит входов.
# Требует запущенный Go-сервис (по умолчанию http://127.0.0.1:8089) и AUTH_MODE=dev.
# Созданный тестовый рейс отменяется в конце; запись остаётся в журнале как cancelled.

param(
    [string]$BaseUrl = 'http://127.0.0.1:8089'
)

$ErrorActionPreference = 'Stop'
$api = "$BaseUrl/spa/api/weighing"
$script:failures = 0

function Write-Pass([string]$message) {
    Write-Host "PASS  $message" -ForegroundColor Green
}

function Write-Fail([string]$message) {
    Write-Host "FAIL  $message" -ForegroundColor Red
    $script:failures++
}

function Assert-True([bool]$condition, [string]$message) {
    if ($condition) { Write-Pass $message } else { Write-Fail $message }
}

function Get-Json([string]$url) {
    return Invoke-RestMethod -Uri $url -Method Get -TimeoutSec 30
}

function Post-Json([string]$url, [string]$json) {
    return Invoke-RestMethod -Uri $url -Method Post `
        -ContentType 'application/json; charset=utf-8' `
        -Body ([System.Text.Encoding]::UTF8.GetBytes($json)) -TimeoutSec 60
}

function Put-Json([string]$url, [string]$json) {
    return Invoke-RestMethod -Uri $url -Method Put `
        -ContentType 'application/json; charset=utf-8' `
        -Body ([System.Text.Encoding]::UTF8.GetBytes($json)) -TimeoutSec 60
}

Write-Host "Weighing e2e: $BaseUrl" -ForegroundColor Cyan
$health = Get-Json "$BaseUrl/healthz"
Assert-True ($health.status -eq 'ok' -and $health.db -eq 'ok') 'healthz: service and database are ok'

$permissions = Get-Json "$api/permissions"
Assert-True ($permissions.isRoot -or ($permissions.permissions -contains 'W001')) 'permissions: first weighing is allowed'

$cargo = Get-Json "$api/dictionaries/cargo?page=1&pageSize=1"
Assert-True ($null -ne $cargo.items) 'dictionary: cargo list is available'

$transport = 'e2e-' + (Get-Date -Format 'MMddHHmmss')
$sessionBody = '{"manualWeightKg":42000,"transportNumber":"' + $transport + '","driverName":"E2E Test"}'
$session = Post-Json "$api/sessions" $sessionBody
Assert-True ($session.id -gt 0 -and $session.status -eq 'open') "session: created #$($session.id) as open"

$card = Get-Json "$api/sessions/$($session.id)"
Assert-True ($card.transportNumber -eq $transport) 'session: card returns the transport number'

$journal = Get-Json "$api/reports/journal/run?format=html&status=all&nocache=1"
Assert-True ($null -ne $journal) 'report: journal HTML is generated'

$talonVariants = @('base', 'vzrm', 'tula-prihod', 'tula-prodazha', 'tula-second', 'tula-defect')
foreach ($variant in $talonVariants) {
    try {
        $talon = Invoke-WebRequest "$api/reports/talon/run?sessionId=$($session.id)&variant=$variant&barcode=1" -UseBasicParsing -TimeoutSec 30
        Assert-True ($talon.Content.Contains('<svg') -and $talon.Content.Contains('barcode')) "report: talon $variant contains a Code128 SVG"
    } catch {
        Write-Fail "report: talon $variant request failed: $($_.Exception.Message)"
    }
}

$job = (Post-Json "$api/reports/journal/jobs?format=html&status=all" '').job
Assert-True ($job.id -gt 0 -and $job.status -eq 'pending') 'jobs: report job enqueued'

$jobStatus = $job.status
for ($i = 0; $i -lt 20 -and $jobStatus -ne 'done' -and $jobStatus -ne 'error'; $i++) {
    Start-Sleep -Milliseconds 500
    $jobStatus = (Get-Json "$api/reports/jobs/$($job.id)").status
}
Assert-True ($jobStatus -eq 'done') "jobs: job #$($job.id) finished with status $jobStatus"

try {
    $download = Invoke-WebRequest "$api/reports/jobs/$($job.id)/download" -UseBasicParsing -TimeoutSec 30
    Assert-True ($download.RawContentLength -gt 0) 'jobs: completed report is downloadable'
} catch {
    Write-Fail "jobs: download failed: $($_.Exception.Message)"
}

$profiles = Get-Json "$api/settings/profiles"
Assert-True ($profiles.items.Count -eq 8) 'settings: eight versioned profiles are returned'
$kfkh = $profiles.items | Where-Object { $_.scope -eq 'kfkh' }
Assert-True ($null -ne $kfkh) 'settings: KFKH profile is present'

$agentConfig = Get-Json "$api/settings/agent-config"
Assert-True ($null -ne $agentConfig.scopes) 'settings: agent config is readable'

$loginAudit = Get-Json "$api/login-audit?pageSize=5"
Assert-True ($null -ne $loginAudit.items) 'audit: login journal is readable'

$cancelled = Post-Json "$api/sessions/$($session.id)/cancel" ''
$afterCancel = Get-Json "$api/sessions/$($session.id)"
Assert-True ($afterCancel.status -eq 'cancelled') 'session: test session cancelled'

if ($script:failures -gt 0) {
    Write-Host "E2E FAILED: $($script:failures) check(s)" -ForegroundColor Red
    exit 1
}

Write-Host 'E2E PASSED' -ForegroundColor Green
