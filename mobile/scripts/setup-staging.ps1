#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
$mobile = Split-Path $PSScriptRoot -Parent
$ref = 'rpzsvxbyorbplyqlaudx'
Push-Location "$mobile\..\cloud"
try {
  if ((Get-Content supabase/.temp/project-ref -Raw).Trim() -ne $ref) { throw 'Wrong project' }
  $list = npx.cmd --yes supabase@3.8.0 projects api-keys --remote=$ref -o json | ConvertFrom-Json
  if ($LASTEXITCODE) { throw 'Cannot read publishable key' }
  $keys = @($list | Where-Object { $_.api_key -cmatch '^sb_publishable_[A-Za-z0-9_-]{25,80}$' })
  if ($keys.Count -ne 1) { throw 'Expected one staging publishable key' }
  $base = "https://$ref.supabase.co"
  $response = Invoke-WebRequest "$base/auth/v1/authorize?provider=google" -MaximumRedirection 0 -SkipHttpErrorCheck -ErrorAction SilentlyContinue
  $url = [uri]($response.Headers.Location | Select-Object -First 1)
  $q = [System.Web.HttpUtility]::ParseQueryString($url.Query)
  if ($url.Host -ne 'accounts.google.com' -or $q['redirect_uri'] -cne "$base/auth/v1/callback" -or
      $q['client_id'] -cnotmatch '^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$') { throw 'Check Google provider' }
  @{ url=$base; publishableKey=$keys[0].api_key; webClientId=$q['client_id'] } |
    ConvertTo-Json | Set-Content "$mobile\.env.staging.json" -Encoding utf8NoBOM
  Write-Output 'Staging public configuration ready.'
} finally {
  Pop-Location
}
