param([switch]$WithAI,[switch]$WithVoice)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
./build.ps1
$out='dist/Pitwall'
$csc="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$speech=(Get-ChildItem "$env:windir\Microsoft.NET\assembly\GAC_MSIL\System.Speech" -Recurse -Filter System.Speech.dll | Select-Object -First 1).FullName
New-Item -ItemType Directory .cache/smoke -Force | Out-Null
Copy-Item "$out/*" .cache/smoke -Recurse -Force
& $csc /nologo /define:SIMULATED_SPEECH /target:exe /main:Smoke /platform:x64 /out:.cache/smoke/Test.exe "/r:$speech" "/r:$out/Microsoft.Web.WebView2.Core.dll" "/r:$out/Microsoft.Web.WebView2.WinForms.dll" /r:System.Web.Extensions.dll /r:System.IO.Compression.FileSystem.dll "/r:$out/SharpDX.dll" "/r:$out/SharpDX.DirectInput.dll" native\Pitwall.cs native\Model.cs native\Wheels.cs native\Voice.cs native\Pocket.cs tests\Desktop.cs
if($LASTEXITCODE -ne 0){throw 'Could not compile tests'}
$env:WEBVIEW2_USER_DATA_FOLDER="$PWD\.cache\profile-$([Guid]::NewGuid().ToString('N'))"
$env:PITWALL_TEST_VOICE=if($WithVoice){'yes'}else{'no'}
$env:PITWALL_TEST_AI=if($WithAI){'yes'}else{'no'}
try { & .\.cache\smoke\Test.exe; if($LASTEXITCODE -ne 0){throw "Desktop test failed"} }
finally {Remove-Item Env:WEBVIEW2_USER_DATA_FOLDER,Env:PITWALL_TEST_AI,Env:PITWALL_TEST_VOICE}
