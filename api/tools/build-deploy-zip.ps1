<#
  Builds the Hostinger deploy zip for the Huniaja API and checks it before upload.

  Usage (from any folder):
    powershell -ExecutionPolicy Bypass -File api\tools\build-deploy-zip.ps1 -Label gabungan
    add -SkipTests to skip the test suites (not recommended)

  What it does, and stops on the first failure:
    1. Collects the files the server needs: package.json, server.js, plus every
       local file reached through require("./...") from server.js, plus JSON files
       those modules read with require. Test files, reports and .env are never included.
    2. Runs `node --check` on every .js file.
    3. Runs the test suites (test.js, test_academy.js, test_partners.js, test_backup.js, test_inquiry.js, test_authsec.js) unless -SkipTests.
    4. Writes the zip next to the api folder: api-<label>-<yyyy-MM-dd>.zip
    5. Extracts the zip into a fresh temp folder, compares every file hash with the
       source, and runs require('./app') there, so a missing module is caught here
       and not on the live server.
#>
param(
  [Parameter(Mandatory = $true)][string]$Label,
  [switch]$SkipTests
)
$ErrorActionPreference = "Stop"
$api = Split-Path -Parent $PSScriptRoot
$out = Split-Path -Parent $api

function Fail($msg) { Write-Host "GAGAL: $msg" -ForegroundColor Red; exit 1 }
if ($Label -notmatch '^[a-z0-9-]+$') { Fail "Label hanya boleh huruf kecil, angka, dan tanda minus" }

# 1. Collect files by following local require() calls from server.js.
$files = New-Object System.Collections.Generic.List[string]
$files.Add("package.json")
$queue = New-Object System.Collections.Generic.Queue[string]
$queue.Enqueue("server.js")
while ($queue.Count -gt 0) {
  $f = $queue.Dequeue()
  if ($files.Contains($f)) { continue }
  $full = Join-Path $api $f
  if (-not (Test-Path $full)) { Fail "$f dibutuhkan tetapi tidak ada di folder api" }
  $files.Add($f)
  if ($f -notlike "*.js") { continue }
  $src = [IO.File]::ReadAllText($full)
  foreach ($m in [regex]::Matches($src, 'require\(\s*"\./([^"]+)"\s*\)')) {
    $name = $m.Groups[1].Value
    if ($name -notmatch '\.(js|json)$') { $name += ".js" }
    if (-not $files.Contains($name)) { $queue.Enqueue($name) }
  }
  # Data files read from disk next to the code, e.g. path.join(__dirname, "greenpark_seed.json").
  foreach ($m in [regex]::Matches($src, '__dirname\s*,\s*"([^"/\\]+\.json)"')) {
    $name = $m.Groups[1].Value
    if (-not $files.Contains($name)) { $queue.Enqueue($name) }
  }
}
foreach ($f in $files) {
  if ($f -match '^(test|LAPORAN)|\.env') { Fail "$f tidak boleh ikut ke server" }
}
Write-Host ("Berkas ({0}): {1}" -f $files.Count, ($files -join ", "))

# 2. Syntax check.
foreach ($f in $files | Where-Object { $_ -like "*.js" }) {
  & node --check (Join-Path $api $f)
  if ($LASTEXITCODE -ne 0) { Fail "sintaks salah di $f" }
}
Write-Host "Cek sintaks: OK"

# 3. Tests.
if (-not $SkipTests) {
  Push-Location $api
  try {
    foreach ($t in "test.js", "test_academy.js", "test_partners.js", "test_backup.js", "test_inquiry.js", "test_authsec.js") {
      if (-not (Test-Path $t)) { continue }
      # Through cmd so test output on stderr does not count as a PowerShell error.
      $log = cmd /c "node $t 2>&1" | Out-String
      if ($LASTEXITCODE -ne 0) { Write-Host $log; Fail "$t tidak lulus" }
      $last = ($log.Trim() -split "`n")[-1]
      Write-Host "$t : $last"
    }
  } finally { Pop-Location }
}

# 4. Zip.
$zip = Join-Path $out ("api-{0}-{1}.zip" -f $Label, (Get-Date -Format "yyyy-MM-dd"))
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path ($files | ForEach-Object { Join-Path $api $_ }) -DestinationPath $zip -CompressionLevel Optimal

# 5. Verify the zip itself.
$check = Join-Path ([IO.Path]::GetTempPath()) ("huniaja-zipcheck-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $check | Out-Null
try {
  Expand-Archive -Path $zip -DestinationPath $check
  $inZip = @(Get-ChildItem $check -File | ForEach-Object Name)
  if ($inZip.Count -ne $files.Count) { Fail "isi zip $($inZip.Count) berkas, seharusnya $($files.Count)" }
  foreach ($f in $files) {
    $a = (Get-FileHash (Join-Path $api $f)).Hash
    $b = (Get-FileHash (Join-Path $check $f)).Hash
    if ($a -ne $b) { Fail "isi $f di zip berbeda dengan sumber" }
  }
  Push-Location $check
  try {
    & node -e "require('./app'); console.log('REQUIRE OK')"
    if ($LASTEXITCODE -ne 0) { Fail "server tidak bisa dimuat dari zip (ada modul yang hilang?)" }
  } finally { Pop-Location }
} finally { Remove-Item $check -Recurse -Force }

$size = (Get-Item $zip).Length
Write-Host ""
Write-Host "SIAP UNGGAH: $zip ($size byte)" -ForegroundColor Green
Write-Host "SHA-256: $((Get-FileHash $zip).Hash)"
