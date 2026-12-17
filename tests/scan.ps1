# Exercise the exact embedded script with local doubles. No source or installer access.
$ErrorActionPreference = 'Stop'
function Import-Module($Name) {
    if ($Name -ne 'Microsoft.WinGet.Client') { throw 'Unexpected module' }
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
try {
    & "$PSScriptRoot/../src-tauri/src/scan.ps1"
    throw 'Unexpected source accepted'
} catch {
    if ($_.Exception.Message -ne 'Unexpected WinGet source') { throw }
}
