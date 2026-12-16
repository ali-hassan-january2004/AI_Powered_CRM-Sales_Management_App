param(
  [string]$BaseUrl = 'http://localhost:5000/api',
  [string]$Email = 'admin@crm.test',
  [string]$Password = $(if ($env:SEED_ADMIN_PASSWORD) { $env:SEED_ADMIN_PASSWORD } else { 'ChangeMe@123' })
)

$ErrorActionPreference = 'Stop'
$session = [Microsoft.PowerShell.Commands.WebRequestSession]::new()

Write-Host 'Checking API health...'
$health = Invoke-RestMethod -Method Get -Uri "$BaseUrl/health"
Write-Host "API response: $($health | ConvertTo-Json -Compress)"

Write-Host "Logging in as $Email..."
$loginBody = @{ email = $Email; password = $Password } | ConvertTo-Json
$null = Invoke-RestMethod -Method Post -Uri "$BaseUrl/auth/login" `
  -ContentType 'application/json' -Body $loginBody -WebSession $session

$suffix = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$leadBody = @{
  name = "Phase 7 Demo $suffix"
  email = "phase7-demo-$suffix@example.test"
  source = 'WEBSITE'
  status = 'NEW'
  priority = 'MEDIUM'
} | ConvertTo-Json

Write-Host 'Creating a lead...'
$created = Invoke-RestMethod -Method Post -Uri "$BaseUrl/leads" `
  -ContentType 'application/json' -Body $leadBody -WebSession $session
$leadId = $created.data.id
if (-not $leadId) { throw 'Lead creation did not return data.id.' }
Write-Host "Created lead $leadId"

Write-Host 'Qualifying the lead to trigger the follow-up automation...'
$qualifyBody = @{ status = 'QUALIFIED' } | ConvertTo-Json
$null = Invoke-RestMethod -Method Patch -Uri "$BaseUrl/leads/$leadId" `
  -ContentType 'application/json' -Body $qualifyBody -WebSession $session

$tasksResponse = Invoke-RestMethod -Method Get -Uri "$BaseUrl/tasks?leadId=$leadId&limit=100" `
  -WebSession $session
$taskCount = @($tasksResponse.data).Count
if ($taskCount -ne 1) { throw "Expected one follow-up task for lead $leadId; found $taskCount." }

Write-Host 'Demo complete. One follow-up task was created:'
$tasksResponse.data | Select-Object title, status, dueDate | Format-Table -AutoSize
