$ErrorActionPreference = 'Stop'
# Inert provider and executable fixture. Never launch a real package manager.
function Get-AppxPackage {
    param($Name)
    if ($Name -ne 'Microsoft.DesktopAppInstaller') { throw 'Unexpected app' }
    @{PackageFamilyName='Microsoft.DesktopAppInstaller_8wekyb3d8bbwe'; Status='Ok'; SignatureKind='Store'; InstallLocation='C:\Fixture'}
}
function Get-AuthenticodeSignature {
    param($LiteralPath)
    if ($LiteralPath -ne 'C:\Fixture\winget.exe') { throw 'Unexpected executable' }
    $cert = [pscustomobject]@{}
    $cert | Add-Member ScriptMethod GetNameInfo { 'Microsoft Corporation' }
    @{Status='Valid';SignerCertificate=$cert}
}
function Start-Process {
    param($FilePath,$WorkingDirectory,$ArgumentList,$Verb,[switch]$PassThru,[switch]$Wait)
    if ($FilePath -ne 'C:\Fixture\winget.exe' -or $Verb -ne 'RunAs' -or !$PassThru -or !$Wait) {throw 'Unexpected request'}
    if (($ArgumentList -join ' ') -ne 'upgrade --id Example.App --exact --version 1.2 --source winget --silent --disable-interactivity') { throw 'Unexpected arguments' }
    $global:called = $true
    @{ExitCode=3010}
}
$env:PULSE_ID='Example.App'
$env:PULSE_TARGET='1.2'
$global:called=$false
& "$PSScriptRoot/../src-tauri/src/elevated-upgrade.ps1"
if (!$global:called -or $LASTEXITCODE -ne 3010) {throw 'Incorrect elevated request'}
$env:PULSE_ID='--all'
$global:called=$false
& "$PSScriptRoot/../src-tauri/src/elevated-upgrade.ps1"
if ($global:called -or $LASTEXITCODE -ne 25) {throw 'Unsafe arguments accepted'}
exit 0
