<#
.SYNOPSIS
  End-to-end smoke test: starts Antigravity through the launcher in a throwaway profile with its
  window hidden, waits until the themed composer reports ready, then shuts everything down.
.NOTES
  The throwaway profile still shares Antigravity's global sign-in and conversation store, so nothing
  is typed or sent. Run .\build.ps1 first.
#>
param([switch]$WithOpening)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'dist\IneffaAntigravity.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw "Build first: $exe not found" }
$log = Join-Path $env:LOCALAPPDATA 'IneffaAntigravity\logs\launcher.log'
$profile = Join-Path $env:TEMP ('ineffa-smoke-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $profile | Out-Null
$before = if (Test-Path $log) { (Get-Content $log -Encoding UTF8).Count } else { 0 }

$launchArgs = @('--profile', "`"$profile`"", '--hidden-client', '--exit-when-ready')
if (-not $WithOpening) { $launchArgs += '--no-opening' }
$clock = [Diagnostics.Stopwatch]::StartNew()
$proc = Start-Process -FilePath $exe -ArgumentList $launchArgs -PassThru
if (-not $proc.WaitForExit(120000)) { $proc.Kill(); throw 'Launcher did not finish within 120 s' }

$events = @(Get-Content $log -Encoding UTF8 | Select-Object -Skip $before | ForEach-Object { $_ | ConvertFrom-Json })
$names = $events | ForEach-Object { $_.event }
Start-Sleep -Milliseconds 800
# The client, its renderers and the agent sidecar (started through <profile>\bin\agy-node.cmd) must all be gone.
$leftover = @(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($profile, [StringComparison]::OrdinalIgnoreCase) -ge 0 })
$leftover | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

$checks = [ordered]@{
  'launcher exit code 0'     = $proc.ExitCode -eq 0
  'devtools listener proven' = $names -contains 'devtools-verified'
  'page themed'              = $names -contains 'target-themed'
  'composer ready'           = $names -contains 'theme-ready'
  'no leftover client'       = $leftover.Count -eq 0
}
if ($WithOpening) {
  $checks['opening played'] = $names -contains 'opening-playing'
  $checks['opening handed over'] = @($events | Where-Object { $_.event -eq 'opening-closed' -and $_.reason -eq 'ready' }).Count -gt 0
}
$failed = 0
foreach ($k in $checks.Keys) {
  if ($checks[$k]) { Write-Host "PASS  $k" -ForegroundColor Green } else { Write-Host "FAIL  $k" -ForegroundColor Red; $failed++ }
}
$ready = $events | Where-Object { $_.event -eq 'theme-ready' } | Select-Object -First 1
Write-Host ("total {0:n1}s, theme ready after {1:n1}s" -f ($clock.ElapsedMilliseconds / 1000), ($(if ($ready) { $ready.elapsedMs } else { 0 }) / 1000))
Remove-Item -LiteralPath $profile -Recurse -Force -ErrorAction SilentlyContinue
exit $failed
