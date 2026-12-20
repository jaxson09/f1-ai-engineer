# Run by build.ps1. Keep large model files outside git.
param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
$cache = '.cache/voice-lab'
New-Item -ItemType Directory -Force -Path $Destination,$cache | Out-Null
function Get-VerifiedSpeechFile([string]$Url, [string]$Path, [string]$Expected) {
    if (!(Test-Path -LiteralPath $Path) -or (Get-FileHash -LiteralPath $Path).Hash -ne $Expected) {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Path
    }
    if ((Get-FileHash -LiteralPath $Path).Hash -ne $Expected) { throw "Unexpected checksum for $Path" }
}
$archive = 'pocket-tts-3.3.0-x86_64-pc-windows-msvc'
Get-VerifiedSpeechFile "https://github.com/kyutai-labs/pocket-tts/releases/download/v4.0.1/$archive.zip" '.cache/ptts.zip' '98753041f2e65744b989776f87bccb93f1f574a08afe1890c5427ec94cd6309c'
Expand-Archive .cache/ptts.zip -DestinationPath .cache/ptts -Force
Copy-Item -LiteralPath ".cache/ptts/$archive/pocket-tts.exe" -Destination $Destination
Copy-Item -LiteralPath ".cache/ptts/$archive/LICENSE" -Destination "$Destination/Pocket-LICENSE.txt"
Copy-Item -LiteralPath native/pocket.yaml,native/Voice-credits.md -Destination $Destination
$base='https://huggingface.co/kyutai/pocket-tts-without-voice-cloning/resolve/0fc18535ef60b43603130f82832a2b6dbbe6b04b/languages/english_2026-10'
$assets = @{
    'model.safetensors'='4C56CBD171C63E8A26EA61F5D48B8A0CD8F3C51F4652C0AB9A19BFCCED8C931D'
    'tokenizer.json'='F498428E1EAFEE50492F7BE13DC9BFAFCFC12E508CD0EB1B01C92ECD5D8C6687'
    'embeddings/charles.safetensors'='007C66F069AA3A564139974E5D4E1E1902AE95D91E76963BEE64F4309A75CF8F'
    'embeddings/mary.safetensors'='FC75F7C7CEFA8C0B1957AC564037DFAAC053DD067CEEFFFF27982F87314B5A35'
    'embeddings/alba.safetensors'='5850F417028FB2BF6DE31E5E395E56EE7A21AC0E52EF31AEBD4A6A2847D72E9C'
}
foreach ($file in $assets.Keys) {
    $path = Join-Path $cache ([IO.Path]::GetFileName($file))
    Get-VerifiedSpeechFile "$base/$file" $path $assets[$file]
    Copy-Item -LiteralPath $path -Destination $Destination
}
