param([string]$Sdk = "$env:USERPROFILE\.nuget\packages\microsoft.web.webview2\1.0.2535.41", [string]$Out = "$PSScriptRoot\CourseHelper.exe", [switch]$OfflineTest)
$ErrorActionPreference = "Stop"
$framework="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
$lib = Join-Path $Sdk "lib\net462"
if (!(Test-Path "$lib\Microsoft.Web.WebView2.Core.dll")) { $lib=$Sdk }
$core = Join-Path $lib "Microsoft.Web.WebView2.Core.dll"
$forms = Join-Path $lib "Microsoft.Web.WebView2.WinForms.dll"
$loader = Join-Path $Sdk "runtimes\win-x64\native\WebView2Loader.dll"
foreach ($dll in @($core,$forms,$loader)) {
    $sig=Get-AuthenticodeSignature -LiteralPath $dll
    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*') { throw "Microsoft SDK signature check failed: $dll" }
}
$argsExtra=@()
if ($OfflineTest) { $argsExtra=@('/define:OFFLINE_TEST',"/resource:$PSScriptRoot\tests\fixture.html,fixture") }
& "$framework\csc.exe" /nologo /target:winexe /optimize+ /platform:x64 /codepage:65001 /win32manifest:"$PSScriptRoot\app.manifest" /win32icon:"$PSScriptRoot\app.ico" "/out:$Out" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$core" "/r:$forms" "/resource:$core,Microsoft.Web.WebView2.Core.dll" "/resource:$forms,Microsoft.Web.WebView2.WinForms.dll" "/resource:$loader,WebView2Loader.dll" "/resource:$PSScriptRoot\page.js,engine" "/resource:$PSScriptRoot\home.html,home" @argsExtra "$PSScriptRoot\Program.cs" "$PSScriptRoot\MainWindow.cs"
if ($LASTEXITCODE -ne 0) {throw 'Build failed'}
Get-Item -LiteralPath $Out | Select-Object Name,Length
