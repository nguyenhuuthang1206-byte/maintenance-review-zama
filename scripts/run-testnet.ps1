$ErrorActionPreference = 'Stop'
$vault = Join-Path $env:LOCALAPPDATA 'MaintenanceReview-Testnet'
$reviewer = Get-Content -LiteralPath (Join-Path $vault 'reviewer.dpapi') | ConvertTo-SecureString
$supplier = Get-Content -LiteralPath (Join-Path $vault 'supplier.dpapi') | ConvertTo-SecureString
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
  $env:BSC_TESTNET_PRIVATE_KEY = [System.Net.NetworkCredential]::new('', $reviewer).Password
  $env:BSC_TESTNET_SUPPLIER_KEY = [System.Net.NetworkCredential]::new('', $supplier).Password
  & node scripts/verify-bsc-testnet.mjs @args
  exit $LASTEXITCODE
} finally {
  Remove-Item Env:BSC_TESTNET_PRIVATE_KEY,Env:BSC_TESTNET_SUPPLIER_KEY -ErrorAction SilentlyContinue
  Pop-Location
}
