$ErrorActionPreference = 'Stop'
$module = Join-Path ([IO.Path]::GetTempPath()) ("fixture-" + [guid]::NewGuid() + ".psm1")
try {
    @'
function Update-WinGetPackage {
    [CmdletBinding()]
    param($Id, $Version, $Source, $MatchOption, $Mode)
    if ($Id -cne 'Example.JDK' -or $Version -ne '21.1' -or $Source -ne 'winget' -or $MatchOption -ne 'Equals' -or $Mode -ne 'Silent') { throw 'Incorrect arguments' }
    Write-Progress -Activity Download -Status '12,5 MB / 25,0 MB' -PercentComplete 50
    Start-Sleep -Milliseconds 450
    Write-Progress -Activity Update -Status Installing -PercentComplete 34
    [pscustomobject]@{Id=$Id;Status='Ok';RebootRequired=$true}
}
'@ | Set-Content -LiteralPath $module
    $env:RELEVE_WINGET_MANIFEST = $module
    $env:RELEVE_ID = 'Example.JDK'
    $env:RELEVE_TARGET = '21.1'
    $lines = @(powershell.exe -NoProfile -NonInteractive -Command (Get-Content -Raw "$PSScriptRoot/../src-tauri/src/upgrade.ps1"))
    if ($LASTEXITCODE -ne 3010 -or $lines -notcontains 'bytes 13107200 26214400' -or $lines -notcontains 'install 34') {
        throw "Unexpected progress or status $LASTEXITCODE $lines"
    }
} finally {
    Remove-Item -LiteralPath $module
}
exit 0
