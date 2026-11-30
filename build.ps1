<#
.SYNOPSIS
  Builds dist\IneffaAntigravity.exe with the C# compiler that ships with Windows (.NET Framework 4.x).
.DESCRIPTION
  No Visual Studio, .NET SDK or Node.js needed. The WebView2 SDK is downloaded once from NuGet and
  checked against a pinned SHA-256. Use -Package to also produce a release zip.
#>
param([switch]$Package)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$build = Join-Path $root 'build'
$dist = Join-Path $root 'dist'
$deps = Join-Path $build 'dependencies'
New-Item -ItemType Directory -Force -Path $build, $dist, $deps | Out-Null

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $csc)) { throw "csc.exe not found: $csc (.NET Framework 4.x is required)" }

# ---- WebView2 SDK (pinned) ----
$sdkVersion = '1.0.2365.46'
$sdkHash = '1B0146D842344B8462520FB38AD8EFF46E52031C19B955376C227BEC619FAEFD'
$sdkName = "microsoft.web.webview2.$sdkVersion.nupkg"
$sdk = Join-Path $deps $sdkName
if (-not (Test-Path -LiteralPath $sdk) -or (Get-FileHash -LiteralPath $sdk -Algorithm SHA256).Hash -ne $sdkHash) {
  $tmp = "$sdk.download"
  Write-Host "Downloading WebView2 SDK $sdkVersion from NuGet..."
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing -TimeoutSec 60 -OutFile $tmp `
    -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/$sdkName"
  if ((Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash -ne $sdkHash) {
    Remove-Item -LiteralPath $tmp -Force
    throw "WebView2 SDK checksum mismatch."
  }
  Move-Item -LiteralPath $tmp -Destination $sdk -Force
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$members = [ordered]@{
  'Microsoft.Web.WebView2.Core.dll'     = 'lib/net45/Microsoft.Web.WebView2.Core.dll'
  'Microsoft.Web.WebView2.WinForms.dll' = 'lib/net45/Microsoft.Web.WebView2.WinForms.dll'
  'WebView2Loader.dll'                  = 'runtimes/win-x64/native/WebView2Loader.dll'
}
$zip = [IO.Compression.ZipFile]::OpenRead($sdk)
try {
  foreach ($name in $members.Keys) {
    $entry = $zip.GetEntry($members[$name])
    if (-not $entry) { throw "WebView2 SDK is missing $($members[$name])" }
    $target = Join-Path $dist $name
    # Unchanged DLLs are left alone, so building works while the theme is running.
    if ((Test-Path -LiteralPath $target) -and (Get-Item -LiteralPath $target).Length -eq $entry.Length) { continue }
    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $target, $true)
  }
} finally { $zip.Dispose() }

# ---- compile ----
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$sources = Get-ChildItem -LiteralPath (Join-Path $root 'src') -Filter *.cs | ForEach-Object FullName
$exe = Join-Path $dist 'IneffaAntigravity.exe'
$fresh = Join-Path $build 'IneffaAntigravity.exe'
Get-ChildItem -LiteralPath $dist -Filter 'IneffaAntigravity.*.old' -ErrorAction SilentlyContinue |
  ForEach-Object { try { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction Stop } catch {} }
$cscArgs = @(
  '/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+', '/warn:4',
  "/out:$fresh",
  "/win32icon:$(Join-Path $root 'src\app.ico')",
  "/win32manifest:$(Join-Path $root 'src\app.manifest')",
  "/reference:$(Join-Path $dist 'Microsoft.Web.WebView2.Core.dll')",
  "/reference:$(Join-Path $dist 'Microsoft.Web.WebView2.WinForms.dll')",
  '/reference:System.dll', '/reference:System.Core.dll', '/reference:System.Drawing.dll',
  '/reference:System.Windows.Forms.dll', '/reference:System.Management.dll',
  '/reference:System.Runtime.Serialization.dll', '/reference:System.Xml.dll',
  "/reference:$(Join-Path $fw 'System.Web.Extensions.dll')"
) + $sources
& $csc @cscArgs
if ($LASTEXITCODE -ne 0) { throw "csc.exe failed ($LASTEXITCODE)" }
# A running launcher cannot be overwritten, but it can be renamed out of the way.
if (Test-Path -LiteralPath $exe) {
  try { Remove-Item -LiteralPath $exe -Force -ErrorAction Stop }
  catch { Rename-Item -LiteralPath $exe -NewName ('IneffaAntigravity.' + [DateTime]::Now.ToString('yyyyMMddHHmmss') + '.old') }
}
Move-Item -LiteralPath $fresh -Destination $exe
Write-Host "Built $exe"

if ($Package) {
  $version = (Select-String -LiteralPath (Join-Path $root 'src\Program.cs') -Pattern 'Version = "([^"]+)"').Matches[0].Groups[1].Value
  $stage = Join-Path $build "IneffaAntigravity-$version"
  if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
  New-Item -ItemType Directory -Path $stage, (Join-Path $stage 'assets') | Out-Null
  Copy-Item -LiteralPath $exe, (Join-Path $dist 'Microsoft.Web.WebView2.Core.dll'),
    (Join-Path $dist 'Microsoft.Web.WebView2.WinForms.dll'), (Join-Path $dist 'WebView2Loader.dll') -Destination $stage
  Copy-Item -LiteralPath (Join-Path $root 'web') -Destination $stage -Recurse
  # The release is exactly what the author runs: every file in assets\ ships, official artwork included.
  Get-ChildItem -LiteralPath (Join-Path $root 'assets') -File | Where-Object Extension -ne '.py' |
    Copy-Item -Destination (Join-Path $stage 'assets')
  Copy-Item -LiteralPath (Join-Path $root 'tools\fetch-assets.ps1') -Destination $stage
  foreach ($f in 'README.md', 'LICENSE', 'NOTICE.md') { Copy-Item -LiteralPath (Join-Path $root $f) -Destination $stage }
  $out = Join-Path $dist "IneffaAntigravity-$version.zip"
  if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out -Force }
  [IO.Compression.ZipFile]::CreateFromDirectory($stage, $out, [IO.Compression.CompressionLevel]::Optimal, $true)
  Write-Host "Packaged $out"
}
