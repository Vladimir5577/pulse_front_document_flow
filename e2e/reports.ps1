param(
    [string]$BaseUrl = "http://127.0.0.1:8089",
    [string]$DateFrom = "",
    [string]$DateTo = ""
)

# E2E-проверка отчётов go_weighing_service по API.
# Запуск: powershell -ExecutionPolicy Bypass -File e2e/reports.ps1
# Требует запущенный сервис (dev: AUTH_MODE=dev, без токена).

$ErrorActionPreference = "Stop"
$api = "$BaseUrl/spa/api/weighing"
$failures = 0

if ([string]::IsNullOrWhiteSpace($DateFrom)) {
    $DateFrom = (Get-Date).AddDays(-365).ToString("yyyy-MM-dd")
}
if ([string]::IsNullOrWhiteSpace($DateTo)) {
    $DateTo = (Get-Date).ToString("yyyy-MM-dd")
}

function Pass([string]$name, [string]$details = "") {
    Write-Host "PASS  $name $details" -ForegroundColor Green
}

function Fail([string]$name, [string]$details) {
    $script:failures++
    Write-Host "FAIL  $name $details" -ForegroundColor Red
}

function Get-Bytes([string]$url) {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30
    return @{ Status = $response.StatusCode; Bytes = $response.Content; Headers = $response.Headers }
}

function Check-Html([string]$name, [string]$url) {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30
        if ($response.StatusCode -ne 200) {
            Fail $name "status $($response.StatusCode)"
            return
        }
        if ($response.Content -notmatch "<(html|table)") {
            Fail $name "no HTML markup in response"
            return
        }
        Pass $name "200, $([math]::Round($response.RawContentLength / 1KB, 1)) KB"
    }
    catch {
        Fail $name $_.Exception.Message
    }
}

function Check-Xlsx([string]$name, [string]$url) {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30
        if ($response.StatusCode -ne 200) {
            Fail $name "status $($response.StatusCode)"
            return
        }
        $bytes = $response.Content
        if ($bytes.Length -lt 2 -or $bytes[0] -ne 0x50 -or $bytes[1] -ne 0x4B) {
            Fail $name "not an XLSX (zip) payload"
            return
        }
        Pass $name "200, $([math]::Round($bytes.Length / 1KB, 1)) KB"
    }
    catch {
        Fail $name $_.Exception.Message
    }
}

Write-Host "Reports E2E: $api ($DateFrom .. $DateTo)"

try {
    $health = Invoke-RestMethod -Uri "$BaseUrl/healthz" -TimeoutSec 15
    if ($health.status -eq "ok" -and $health.db -eq "ok") {
        Pass "healthz" "status=ok db=ok"
    }
    else {
        Fail "healthz" ($health | ConvertTo-Json -Compress)
    }
}
catch {
    Fail "healthz" $_.Exception.Message
}

try {
    $catalog = Invoke-RestMethod -Uri "$api/reports" -TimeoutSec 20
    if ($catalog.items.Count -ge 20) {
        Pass "catalog" "$($catalog.items.Count) отчётов"
    }
    else {
        Fail "catalog" "only $($catalog.items.Count) reports"
    }
}
catch {
    Fail "catalog" $_.Exception.Message
}

$period = "dateFrom=$DateFrom&dateTo=$DateTo"
Check-Html "journal html" "$api/reports/journal/run?format=html&$period"
Check-Xlsx "journal xlsx" "$api/reports/journal/run?format=xlsx&$period"
Check-Html "cargo-summary html" "$api/reports/cargo-summary/run?format=html&$period"
Check-Xlsx "cargo-summary xlsx" "$api/reports/cargo-summary/run?format=xlsx&$period"

$sessionId = 0
try {
    $sessions = Invoke-RestMethod -Uri "$api/sessions?page=1&pageSize=1&status=all" -TimeoutSec 20
    if ($sessions.items.Count -gt 0) {
        $sessionId = [int]$sessions.items[0].id
        Pass "sessions" "sessionId=$sessionId"
    }
    else {
        Write-Host "SKIP  documents: нет рейсов для проверки бланков" -ForegroundColor Yellow
    }
}
catch {
    Fail "sessions" $_.Exception.Message
}

if ($sessionId -gt 0) {
    foreach ($code in @("ts-card", "talon", "session-pack", "ttn", "torg12", "invoice")) {
        Check-Html "$code html" "$api/reports/$code/run?format=html&sessionId=$sessionId"
    }
}

try {
    Add-Type -AssemblyName System.Net.Http | Out-Null
    $client = New-Object System.Net.Http.HttpClient
    $client.Timeout = [TimeSpan]::FromSeconds(20)
    try {
        $response = $client.GetAsync("$api/reports/unknown-code/run?format=html&$period").Result
        $status = [int]$response.StatusCode
        if ($status -ge 400 -and $status -lt 500) {
            Pass "unknown report" "$status"
        }
        else {
            Fail "unknown report" "expected 4xx, got $status"
        }
    }
    finally {
        $client.Dispose()
    }
}
catch {
    Fail "unknown report" $_.Exception.Message
}

try {
    $before = Invoke-RestMethod -Uri "$api/reports/favorites" -TimeoutSec 20
    $body = @{ favorite = $true } | ConvertTo-Json
    Invoke-RestMethod -Uri "$api/reports/journal/favorite" -Method Put `
        -ContentType "application/json" -Body $body -TimeoutSec 20 | Out-Null
    $after = Invoke-RestMethod -Uri "$api/reports/favorites" -TimeoutSec 20
    if ($after.items -contains "journal") {
        Pass "favorites" "journal добавлен"
    }
    else {
        Fail "favorites" "journal missing after set"
    }

    $hadJournal = $before.items -contains "journal"
    if (-not $hadJournal) {
        $body = @{ favorite = $false } | ConvertTo-Json
        Invoke-RestMethod -Uri "$api/reports/journal/favorite" -Method Put `
            -ContentType "application/json" -Body $body -TimeoutSec 20 | Out-Null
        Pass "favorites cleanup" "исходное состояние восстановлено"
    }
}
catch {
    Fail "favorites" $_.Exception.Message
}

Write-Host ""
if ($failures -gt 0) {
    Write-Host "FAILED: $failures проверок" -ForegroundColor Red
    exit 1
}

Write-Host "ALL CHECKS PASSED" -ForegroundColor Green
