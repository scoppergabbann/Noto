param([Parameter(Mandatory)][string]$Library,[Parameter(Mandatory)][string]$WorkDirectory)
$ErrorActionPreference = 'Stop'
$dll = (Resolve-Path -LiteralPath $Library).Path
$path = Join-Path (Resolve-Path -LiteralPath $WorkDirectory).Path ("probe-" + [guid]::NewGuid().ToString('N') + ".db")
if ($dll -match '"') { throw 'Invalid DLL path' }
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class NotoCipherProbe {
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern int sqlite3_open([MarshalAs(UnmanagedType.LPUTF8Str)] string file, out IntPtr db);
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern int sqlite3_close(IntPtr db);
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern int sqlite3_exec(IntPtr db,string sql,IntPtr callback,IntPtr arg,IntPtr error);
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern int sqlite3_prepare_v2(IntPtr db,string sql,int length,out IntPtr statement,IntPtr tail);
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern int sqlite3_step(IntPtr statement);
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern IntPtr sqlite3_column_text(IntPtr statement,int index);
 [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)]
 public static extern int sqlite3_finalize(IntPtr statement);
 public static string Scalar(IntPtr db,string sql){
   IntPtr statement;
   if(sqlite3_prepare_v2(db,sql,-1,out statement,IntPtr.Zero)!=0)throw new Exception("Prepare failed");
   try{if(sqlite3_step(statement)!=100)throw new Exception("No row");
     return Marshal.PtrToStringAnsi(sqlite3_column_text(statement,0));
   }finally{sqlite3_finalize(statement);}
 }
}
"@
function New-NotoProbeKey {
 $key = New-Object byte[] 32
 [Security.Cryptography.RandomNumberGenerator]::Fill($key)
 [Convert]::ToHexString($key)
}
function Invoke-NotoProbe([string]$key,[string]$stage) {
 $db=[IntPtr]::Zero
 try {
   if ([NotoCipherProbe]::sqlite3_open($path,[ref]$db)) {throw "Open failed"}
   $zero=[IntPtr]::Zero
   if ([NotoCipherProbe]::sqlite3_exec($db,"PRAGMA key = `"x'$key'`";",$zero,$zero,$zero)) {throw "Key setup failed"}
   if ($stage -eq "create") {
     $version=[NotoCipherProbe]::Scalar($db,"PRAGMA cipher_version")
     if (!$version) {throw "SQLCipher missing"}
     Write-Output "SQLCipher $version"
     if ([NotoCipherProbe]::sqlite3_exec($db,"CREATE TABLE proof(value TEXT); INSERT INTO proof VALUES('noto-synthetic');",$zero,$zero,$zero)) {throw "Write failed"}
   } elseif ($stage -eq "wrong") {
     $result=[NotoCipherProbe]::sqlite3_exec($db,"SELECT count(*) FROM sqlite_master",$zero,$zero,$zero)
     if ($result -ne 26) {throw "Expected SQLITE_NOTADB"}
     Write-Output "Wrong key rejected (SQLITE_NOTADB)"
   } else {
     if ([NotoCipherProbe]::Scalar($db,"SELECT value FROM proof") -ne "noto-synthetic") {throw "Read failed"}
     if ([NotoCipherProbe]::Scalar($db,"PRAGMA integrity_check") -ne "ok") {throw "Integrity check failed"}
     Write-Output "Reopen and integrity check passed"
   }
 } finally {if ($db -ne [IntPtr]::Zero) {[void][NotoCipherProbe]::sqlite3_close($db)}}
}
$key=New-NotoProbeKey
try {
 Invoke-NotoProbe $key create
 if ([Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($path)) -match 'SQLite format 3|noto-synthetic') {throw 'Unexpected plaintext'}
 Invoke-NotoProbe (New-NotoProbeKey) wrong
 Invoke-NotoProbe $key read
} finally {if (Test-Path -LiteralPath $path) {Remove-Item -LiteralPath $path}}
