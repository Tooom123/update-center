# Single confirmed package only. Elevate the signed package manager, never
# the desktop app, a PowerShell command or a path supplied by the UI.
$ErrorActionPreference = 'Stop'
$id = $env:PULSE_ID
$version = $env:PULSE_TARGET
foreach ($value in @($id, $version)) {
    if ($value -cnotmatch '\A[A-Za-z0-9][A-Za-z0-9._+-]{0,199}\z') { exit 25 }
}
$app = Get-AppxPackage -Name Microsoft.DesktopAppInstaller
if ($app.PackageFamilyName -ne 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe' -or
    $app.Status -ne 'Ok' -or $app.SignatureKind -ne 'Store') { exit 25 }
$exe = Join-Path $app.InstallLocation 'winget.exe'
$signature = Get-AuthenticodeSignature -LiteralPath $exe
if ($signature.Status -ne 'Valid' -or
    $signature.SignerCertificate.GetNameInfo('SimpleName',$false) -ne 'Microsoft Corporation') { exit 25 }
$arguments = @('upgrade','--id',$id,'--exact','--version',$version,'--source','winget','--silent','--disable-interactivity')
if ($id -eq 'Docker.DockerDesktop') {
    $arguments += @('--override',([char]34 + 'install --quiet' + [char]34))
}
try {
    $process = Start-Process -FilePath $exe -WorkingDirectory $app.InstallLocation -ArgumentList $arguments -Verb RunAs -PassThru -Wait
    if ($null -eq $process.ExitCode) { exit 27 }
    exit $process.ExitCode
} catch {
    exit 26
}
