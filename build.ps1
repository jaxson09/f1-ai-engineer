$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$version = '1.0.4402.50'
$sdk = ".cache/webview-$version"
$out = "dist/Pitwall"
New-Item -ItemType Directory -Force -Path .cache,$out | Out-Null
if (!(Test-Path "$sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll")) {
    $package = "$sdk.zip"
    Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $package
    if ((Get-FileHash $package).Hash -ne 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B') {throw 'Unexpected SDK checksum'}
    Expand-Archive -Path $package -DestinationPath $sdk -Force
}
Copy-Item -Path "$sdk/lib/net462/Microsoft.Web.WebView2.Core.dll","$sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll","$sdk/runtimes/win-x64/native\WebView2Loader.dll" -Destination $out -Force
Copy-Item -Path "$sdk/LICENSE.txt" -Destination "$out/WebView2-LICENSE.txt"
Copy-Item -Path "$sdk/NOTICE.txt" -Destination "$out/WebView2-NOTICE.txt"
# Remove the obsolete static vehicle asset when upgrading a previous build.
if(Test-Path -LiteralPath "dist/Pitwall/app/car.svg"){Remove-Item -LiteralPath "dist/Pitwall/app/car.svg"}
Copy-Item -Path app,docs -Destination $out -Recurse -Force
Copy-Item -Path README.md,LICENSE -Destination $out -Force
foreach ($dep in @(
    @{name='SharpDX'; slug='dx'; sha='117126040200FAAA118F1312AD5A5B1E7D067C90ABF6E726F18B6D1635216FC3'},
    @{name='SharpDX.DirectInput'; slug='di'; sha='001AC97FF499DFB3A65F541A738349C8CB9A736449A12CA20DF044E58F2F5717'}
)) {
    $name=$dep.name.ToLowerInvariant()
    $depZip=".cache/$($dep.slug).zip"
    if(!(Test-Path $depZip)){Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/$name/4.2.0/$name.4.2.0.nupkg" -OutFile $depZip}
    if((Get-FileHash $depZip).Hash -ne $dep.sha){throw "Unexpected $name checksum"}
    Expand-Archive $depZip -DestinationPath ".cache/$($dep.slug)" -Force
    Copy-Item ".cache/$($dep.slug)/lib/net45/$($dep.name).dll" -Destination $out -Force
}
Copy-Item native/SharpDX-LICENSE.txt $out
& "$PSScriptRoot/tools/voices.ps1" -Destination "$out/Voices"
$speech = (Get-ChildItem "$env:windir\Microsoft.NET\assembly\GAC_MSIL\System.Speech" -Recurse -Filter System.Speech.dll | Select-Object -First 1).FullName
$csc = "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /optimize+ /win32manifest:native\app.manifest /win32icon:native\pitwall.ico "/out:$out/Pitwall.exe" "/r:$speech" "/r:$out/Microsoft.Web.WebView2.Core.dll" "/r:$out/Microsoft.Web.WebView2.WinForms.dll" /r:System.Web.Extensions.dll /r:System.IO.Compression.FileSystem.dll "/r:$out/SharpDX.dll" "/r:$out/SharpDX.DirectInput.dll" native\Pitwall.cs native\Model.cs native\Wheels.cs native\Voice.cs native\Pocket.cs
if ($LASTEXITCODE -ne 0) {throw "Build failed"}
Compress-Archive -Path $out -DestinationPath dist/Pitwall-Windows-x64.zip -Force
Get-FileHash dist/Pitwall-Windows-x64.zip
