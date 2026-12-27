#Requires -Version 7.0
param([Parameter(Mandatory)][string]$Apk, [string]$Architectures='arm64-v8a,x86_64',[switch]$OnlinePrices,[switch]$StagingAuth)
$ErrorActionPreference = 'Stop'
$env:ANDROID_HOME = $env:ANDROID_HOME ?? "$env:LOCALAPPDATA\Android\Sdk"
if (!(Test-Path "$env:JAVA_HOME\bin\java.exe")) { $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr' }
$tools = Join-Path $env:ANDROID_HOME 'build-tools\37.0.0'
& "$tools\apksigner.bat" verify --print-certs $Apk
if ($LASTEXITCODE) { throw 'Signature verification failed' }
$report = & "$tools\aapt.exe" dump badging $Apk
if ($LASTEXITCODE -or !($report -match "^package: name='com\.scoppergabbann\.noto\.internal'") -or !($report -match '^launchable-activity:')) {throw 'Unexpected internal package or entry point'}
if (!($report -cmatch "^application-label:'Noto'$")) {throw 'Unexpected Noto launcher label'}
if ($report -match 'application-debuggable') {throw 'Debuggable APK'}
$permissions = & "$tools\aapt.exe" dump permissions $Apk
if ([bool]($permissions -match "name='android\.permission\.INTERNET'") -ne ($OnlinePrices -or $StagingAuth)) { throw 'Unexpected network permission' }
if ($LASTEXITCODE -or $permissions -match 'android.permission.(ACCESS_LOCAL_NETWORK|READ_MEDIA_|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|RECORD_AUDIO|SYSTEM_ALERT_WINDOW)') {throw 'Review permissions'}
$permissions
$manifest = & "$tools\aapt.exe" dump xmltree $Apk AndroidManifest.xml
if ($LASTEXITCODE -or !($manifest -match 'allowBackup.*0x0$') -or !($manifest -match 'noto.NotoWidget') -or !($manifest -match 'noto.ReceiptScan')) {throw 'Unexpected manifest'}
$archive = [IO.Compression.ZipFile]::OpenRead($Apk)
try {
  $names = $archive.Entries.FullName
  if ($manifest -match 'usesCleartextTraffic.*0xffffffff$') { throw 'Cleartext traffic enabled' }
  $configEntry = $archive.GetEntry('assets/app.config')
  if (!$configEntry -or $configEntry.Length -gt 1048576) {throw 'Missing or oversized Expo configuration'}
  $reader = [IO.StreamReader]::new($configEntry.Open())
  try { $rawConfig = $reader.ReadToEnd() } finally { $reader.Dispose() }
  if ($rawConfig -match 'sb_secret_|-----BEGIN .*PRIVATE KEY|eyJ[A-Za-z0-9_-]+\.eyJ|"client_?secret"\s*:|"service_?role(_?key)?"\s*:') {
    throw 'Unexpected private credential in Expo configuration'
  }
  $config = $rawConfig | ConvertFrom-Json
  $auth = $config.extra.stagingAuth
  if ($config.android.package -cne 'com.scoppergabbann.noto.internal' -or $config.android.allowBackup -ne $false -or
      [bool]$auth -ne [bool]$StagingAuth -or ($config.extra.offlinePricesOnly -eq $false) -ne [bool]$OnlinePrices) {
    throw 'Unexpected Android configuration or feature flags'
  }
  if ($StagingAuth) {
    if (($auth.PSObject.Properties.Name | Sort-Object) -join ',' -cne 'publishableKey,url,webClientId' -or
        $auth.url -cne 'https://rpzsvxbyorbplyqlaudx.supabase.co' -or
        $auth.publishableKey -cnotmatch '^sb_publishable_[A-Za-z0-9_-]{25,80}$' -or
        $auth.webClientId -cnotmatch '^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$') {
      throw 'Unexpected staging identity'
    }
  }
  if ($names -match '(^|/)\.env($|\.)|\.(pem|jks|p12|keystore|key|map|sqlite|db|noto)$|google-services.json') {throw 'Unexpected file in APK'}
  foreach ($abi in $Architectures.Split(',')) {
    foreach ($lib in 'libexpo-sqlite.so','libhermesvm.so','libappmodules.so') {
      if (!($names -contains "lib/$abi/$lib")) {throw "Missing $lib for $abi"}
    }
  }
  $bundle = $archive.GetEntry('assets/index.android.bundle')
  if (!$bundle -or $bundle.Length -lt 100000) { throw 'Missing embedded bundle' }
  $memory = [IO.MemoryStream]::new()
  $stream = $bundle.Open()
  try {
    $stream.CopyTo($memory)
    $js = [Text.Encoding]::ASCII.GetString($memory.ToArray())
  } finally {
    $memory.Dispose()
    $stream.Dispose()
  }
  foreach ($tag in 'noto-encrypted-v1.db','NotoTools','NotoDemo/v1','com.scoppergabbann.noto.internal','Kopi Senja') {
    if (!$js.Contains($tag)) {throw "Missing internal feature marker $tag"}
  }
  if ($js -match '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|sb_secret_[a-zA-Z0-9_-]{16,}|eyJhbGciOiJIUzI1NiI[A-Za-z0-9_-]*\.eyJ|https://[a-z0-9-]+\.supabase\.co|AKIA[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{35}') {throw 'Sensitive marker detected'}
  Write-Output "Embedded JS verified ($($bundle.Length) bytes). Package, manifest, library and key-pattern checks passed."
} finally {
  $archive.Dispose()
}
