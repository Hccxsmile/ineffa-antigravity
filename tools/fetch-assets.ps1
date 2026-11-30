<#
.SYNOPSIS
  Downloads the optional official artwork from HoYoverse's public CDN into .\assets for personal use.
.DESCRIPTION
  The artwork is © COGNOSPHERE / HoYoverse and is NOT part of this repository or its releases.
  This script only fetches it onto your own machine; please do not redistribute the files.
  Every file is checked against the SHA-256 recorded below. Files that already exist are kept.
#>
param([string]$AssetsDir)

$ErrorActionPreference = 'Stop'
if (-not $AssetsDir) {
  # Release layout: next to IneffaAntigravity.exe. Source layout: tools\ under the repo root.
  $base = $PSScriptRoot
  if (-not (Test-Path -LiteralPath (Join-Path $base 'web\runtime.js'))) { $base = Split-Path -Parent $base }
  $AssetsDir = Join-Path $base 'assets'
}
New-Item -ItemType Directory -Force -Path $AssetsDir | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$files = @(
  @{ Name = 'ineffa-splash.png'; Use = '歼灭模式立绘「机械梦」'
     Url = 'https://act-webstatic.hoyoverse.com/event-static-hoyowiki-admin/2025/07/28/3832623f9134b8895b7ed11db856b96c_7565203282963736106.png'
     Sha = '293610E9EF551C10DF2A69156BD02CB08C7F273EFF313808C0004689AAA223E2' },
  @{ Name = 'ineffa-icon.png'; Use = '输入框徽章头像'
     Url = 'https://act-webstatic.hoyoverse.com/event-static-hoyowiki-admin/2025/07/28/7c221918444852e9a3c2ad609ccacea2_8687518447126752117.png'
     Sha = '4FC924B7A1852C4A96486F8792ECBED8B903D6067DCB070637926B621B71C38B' },
  @{ Name = 'ineffa-thinking.png'; Use = '思考与失败状态贴纸（派蒙的画作第 43 弹）'
     Url = 'https://upload-os-bbs.hoyolab.com/upload/2025/08/06/2e90e2cab5a27c512a933c0c90be5545_7814284401187269121.png'
     Sha = '961749BA5C80AC5BE8B81A7CE974C1C6573A6649F6984BD45C6D64444952FC86' },
  @{ Name = 'ineffa-search.png'; Use = '检索状态贴纸（派蒙的画作第 43 弹）'
     Url = 'https://upload-os-bbs.hoyolab.com/upload/2025/08/06/e54e236334628c232a36f0bd5cd3caae_2939483312697311895.png'
     Sha = '02788B914699AE06FC9F997251D1EC6EA32B8FB7CAE4DC7B4B4ED8109542B9DA' }
)

Write-Host '以下美术素材版权归 COGNOSPHERE / HoYoverse 所有，仅下载到本机供个人使用，请勿二次分发。' -ForegroundColor Yellow
foreach ($f in $files) {
  $dest = Join-Path $AssetsDir $f.Name
  if (Test-Path -LiteralPath $dest) { Write-Host "跳过（已存在）  $($f.Name)"; continue }
  $tmp = "$dest.download"
  try {
    Invoke-WebRequest -UseBasicParsing -TimeoutSec 60 -Uri $f.Url -OutFile $tmp
    $hash = (Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash
    if ($hash -ne $f.Sha) { throw "校验失败：$($f.Name) 的 SHA-256 与记录不一致，已丢弃。" }
    Move-Item -LiteralPath $tmp -Destination $dest
    Write-Host "已下载  $($f.Name)  — $($f.Use)" -ForegroundColor Green
  } catch {
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force }
    Write-Warning "$($f.Name)：$($_.Exception.Message)"
  }
}
Write-Host ''
Write-Host '还需手动准备（见 assets\README.md）：'
Write-Host '  ineffa-daily.jpg       2026 生日贺图（芳辰模式首页）'
Write-Host '  ineffa-awakening.mp4   《机芯之礼》睁眼片段（开幕）'
