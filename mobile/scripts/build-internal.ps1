#Requires -Version 7.0
[CmdletBinding()]
param([ValidateSet('arm64-v8a','x86_64','arm64-v8a,x86_64')][string]$Architectures='arm64-v8a,x86_64',[switch]$OnlinePrices,[switch]$StagingAuth,[switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$mobile = Split-Path $PSScriptRoot -Parent
$root = Split-Path $mobile -Parent
$stage = Join-Path ([IO.Path]::GetTempPath()) ('nt' + [guid]::NewGuid().ToString('N').Substring(0,8))
$app = Join-Path $stage 'mobile'
$id = 'com.scoppergabbann.noto.internal'
$original = 'com.scoppergabbann.noto.demo'
$env:ANDROID_HOME = $env:ANDROID_HOME ?? "$env:LOCALAPPDATA\Android\Sdk"
if (!(Test-Path "$env:JAVA_HOME\bin\java.exe")) { $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr' }
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$env:EXPO_NO_TELEMETRY='1'
$env:EXPO_NO_DOTENV='1'
$env:EXPO_OFFLINE='1'
$env:CI='1'
$env:NODE_ENV='production'
Write-Output "Staging $stage"
New-Item -ItemType Directory -Path $stage | Out-Null
New-Item -ItemType Directory -Path $app | Out-Null
# Only the mobile application and pure finance code enter this workspace.
foreach ($part in 'app','src','assets','plugins','app.json','metro.config.js','tsconfig.json','package.json','package-lock.json') {
  Copy-Item -LiteralPath (Join-Path $mobile $part) -Destination $app -Recurse
}
New-Item -ItemType Directory -Path "$stage\shared\finance" | Out-Null
Copy-Item "$root\shared\finance\*.ts" "$stage\shared\finance"
$config = Get-Content "$app\app.json" -Raw | ConvertFrom-Json
if ($config.expo.android.package -ne $original) { throw 'Unexpected source package' }
$config.expo.name = 'Noto'
$config.expo.slug = 'noto-internal'
$config.expo.scheme = 'noto-internal'
$config.expo.android.package = $id
$config.expo | Add-Member -NotePropertyName extra -NotePropertyValue @{offlinePricesOnly = !$OnlinePrices} -Force
if ($StagingAuth) {
  $auth = Get-Content "$mobile\.env.staging.json" -Raw | ConvertFrom-Json
  if ($auth.url -cne 'https://rpzsvxbyorbplyqlaudx.supabase.co' -or
      $auth.publishableKey -cnotmatch '^sb_publishable_[A-Za-z0-9_-]{25,80}$' -or
      $auth.webClientId -cnotmatch '^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$') {
    throw 'Invalid staging configuration'
  }
  $config.expo.extra.stagingAuth = @{url=$auth.url; publishableKey=$auth.publishableKey; webClientId=$auth.webClientId}
}
if ($OnlinePrices -or $StagingAuth) {
  $config.expo.android | Add-Member -NotePropertyName permissions -NotePropertyValue @('android.permission.INTERNET') -Force
} else {
  $config.expo.android.blockedPermissions += @('android.permission.INTERNET')
}
$config.expo.android.blockedPermissions += @('android.permission.ACCESS_NETWORK_STATE','android.permission.ACCESS_LOCAL_NETWORK','android.permission.SYSTEM_ALERT_WINDOW','com.google.android.gms.permission.AD_ID')
$config | ConvertTo-Json -Depth 16 | Set-Content "$app\app.json" -Encoding utf8NoBOM
# Allow the synthetic adapter only under this exact native ID in the isolated copy.
foreach ($path in 'data/native.ts','features/Gate.tsx','features/Panels.tsx','features/QuickAdd.tsx','features/Home.tsx') {
  $file = Join-Path "$app\src" $path
  $source = [IO.File]::ReadAllText($file)
  if (!$source.Contains('__DEV__')) {throw "Review demo boundary in $path"}
  [IO.File]::WriteAllText($file,$source.Replace('__DEV__','(require("expo-application").applicationId === "' + $id + '")'))
}
$module = "$mobile\modules\noto-tools"
$dest = "$app\modules\noto-tools"
New-Item -ItemType Directory -Path "$dest\android\src" | Out-Null
Copy-Item "$module\*.json" $dest
Copy-Item "$module\android\src\main" "$dest\android\src\main" -Recurse
Copy-Item "$module\android\src\debug" "$dest\android\src\release" -Recurse
(Get-Content "$module\android\build.gradle" -Raw).Replace('debugImplementation','releaseImplementation') | Set-Content "$dest\android\build.gradle"
foreach($part in 'AndroidManifest.xml','res\xml\noto_shortcuts.xml'){
  $file = "$dest\android\src\release\$part"
  [IO.File]::WriteAllText($file,[IO.File]::ReadAllText($file).Replace($original,$id))
}
Push-Location $app
try {
  npm.cmd ci --include=dev --ignore-scripts --no-audit --no-fund --prefer-offline
  if ($LASTEXITCODE) {throw 'npm ci failed'}
  .\node_modules\.bin\expo.cmd prebuild --no-install --platform android
  if ($LASTEXITCODE) {throw 'Expo prebuild failed'}
  if (!(Select-String -LiteralPath android\gradle.properties -SimpleMatch 'expo.sqlite.useSQLCipher=true')) {throw 'Missing SQLCipher'}
  if (!(Select-String -LiteralPath android\app\build.gradle -SimpleMatch "applicationId '$id'")) {throw 'Wrong application ID'}
  # Android Gradle defaults to 1024 for library modules. Ninja on Windows needs shorter paths.
  @'
subprojects { mod ->
  mod.plugins.withId("com.android.library") {
    if (System.getProperty("os.name").startsWith("Windows")) {
      mod.android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=240"
    }
  }
}
'@ | Add-Content android\build.gradle
  $appGradle = 'android\app\build.gradle'
  $gradle = [IO.File]::ReadAllText((Resolve-Path $appGradle))
  $gradle = $gradle.Replace('CMAKE_OBJECT_PATH_MAX=240','CMAKE_OBJECT_PATH_MAX=252')
  $gradle += '
android.externalNativeBuild.cmake.buildStagingDirectory = new File(rootDir, "../../c")
'
  [IO.File]::WriteAllText((Resolve-Path $appGradle),$gradle)
  Set-Location android
  if ($CheckOnly) {
    .\gradlew.bat :noto-tools:compileReleaseKotlin :app:createBundleReleaseJsAndAssets --max-workers=2 --no-parallel --console=plain
    if ($LASTEXITCODE) {throw 'Native or JavaScript check failed'}
    Write-Output 'Kotlin and JavaScript checked. No APK requested.'
    return
  }
  .\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=$Architectures" --max-workers=2 --no-parallel --console=plain
  if ($LASTEXITCODE) {throw 'Android assembly failed'}
  $apk = Resolve-Path 'app\build\outputs\apk\release\app-release.apk'
  & "$PSScriptRoot\verify-internal.ps1" -Apk $apk -Architectures $Architectures -OnlinePrices:$OnlinePrices -StagingAuth:$StagingAuth
  $output = Join-Path $mobile 'dist\internal'
  New-Item -ItemType Directory -Force -Path $output | Out-Null
  $filename = if ($StagingAuth) { 'Noto-Staging.apk' } elseif ($OnlinePrices) { 'Noto-Internal-Prices.apk' } else { 'Noto-Internal.apk' }
  $file = Join-Path $output $filename
  Copy-Item -LiteralPath $apk -Destination $file
  $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash
  "$hash  $filename" | Set-Content "$file.sha256" -Encoding ascii
  Write-Output "$file  $((Get-Item $file).Length) bytes  $hash"
} finally {
  Pop-Location
}
Write-Output "Temporary build directory retained at $stage"
