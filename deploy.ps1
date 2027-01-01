# Deploy 世界全図 3D to Cloudflare Pages (https://world-map-3d.pages.dev)
$ErrorActionPreference = "Stop"
$srcDir = $PSScriptRoot
$tempDist = Join-Path $env:TEMP "world_map_3d_pages_dist"
if (Test-Path $tempDist) { Remove-Item $tempDist -Recurse -Force }
New-Item -ItemType Directory -Path $tempDist | Out-Null

foreach ($f in @("index.html", "_headers", "manifest.webmanifest", "sw.js")) {
  $p = Join-Path $srcDir $f
  if (Test-Path $p) { Copy-Item $p (Join-Path $tempDist $f) }
}
foreach ($d in @("assets", "data", "js")) {
  $p = Join-Path $srcDir $d
  if (Test-Path $p) { Copy-Item $p (Join-Path $tempDist $d) -Recurse }
}

Push-Location $tempDist
try {
  npx wrangler pages deploy . --project-name="world-map-3d" --branch=main --commit-dirty=true
} finally {
  Pop-Location
  Remove-Item $tempDist -Recurse -Force -ErrorAction SilentlyContinue
}
