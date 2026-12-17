# Exercise the exact embedded script with local doubles. No source or installer access.
$ErrorActionPreference = 'Stop'
$env:RELEVE_WINGET_MANIFEST = 'fixture/Microsoft.WinGet.Client.psd1'
function Import-Module($Name) {
    if ($Name -ne 'fixture/Microsoft.WinGet.Client.psd1') { throw 'Unexpected module' }
}
function Get-WinGetSource {
    @{ Name='winget'; Argument=$global:fixtureOrigin }
}
function Get-WinGetPackage($Source) {
    if ($Source -ne 'winget') { throw 'Missing source constraint' }
    foreach ($case in @(
        @('Update', '1', '2', $true, 'winget'),
        @('Current', '1', '1', $false, 'winget'),
        @('Unmatched', '1', '2', $true, ''),
        @('Unknown', 'Unknown', '2', $true, 'winget'),
        @('Mismatch', '3', '2', $false, 'winget'),
        @('Missing', '1', '', $false, 'winget')
    )) {
        [pscustomobject]@{
            Name='Éditeur 日本語'; Id=$case[0]; InstalledVersion=$case[1]
            AvailableVersions=@($case[2], '0'); IsUpdateAvailable=$case[3]; Source=$case[4]
        }
    }
}
$global:fixtureOrigin = 'https://cdn.winget.microsoft.com/cache'
$rows = & "$PSScriptRoot/../src-tauri/src/scan.ps1" | ConvertFrom-Json
if ($rows.Count -ne 6 -or $rows[0].target -ne '2' -or !$rows[1].current) { throw 'Incorrect classification' }
if (@($rows | Where-Object target).Count -ne 1 -or @($rows | Where-Object current).Count -ne 1) {
    throw 'Uncertain packages must remain unknown'
}
$global:fixtureOrigin = 'https://example.invalid'
& "$PSScriptRoot/../src-tauri/src/scan.ps1"
if ($LASTEXITCODE -ne 22) { throw 'Unexpected source accepted' }
function Import-Module { throw 'Fixture load failure' }
& "$PSScriptRoot/../src-tauri/src/scan.ps1"
if ($LASTEXITCODE -ne 21) { throw 'Failed module import not reported' }
exit 0
