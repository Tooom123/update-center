$ErrorActionPreference = 'Stop'
function New-Object($ComObject) {
    if ($ComObject -ne 'Microsoft.Update.Session') { throw 'Unexpected COM object' }
    $session = [pscustomobject]@{}
    $session | Add-Member ScriptMethod CreateUpdateSearcher {
        $searcher = [pscustomobject]@{}
        $searcher | Add-Member ScriptMethod Search {
            param($criteria)
            if ($criteria -ne 'IsInstalled=0 and IsHidden=0') { throw 'Unexpected search' }
            return @{ ResultCode=$global:fixtureCode; Updates=@(@{ Title='Test update' },@{ Title='Patch'; MsrcSeverity='Important' }) }
        }
        return $searcher
    }
    return $session
}
$global:fixtureCode = 2
$json = & "$PSScriptRoot/../src-tauri/src/windows-update.ps1"
if ($json -ne '["Test update","[Security / Important] Patch"]') { throw 'Unexpected update list' }
$global:fixtureCode = 3
try {
    & "$PSScriptRoot/../src-tauri/src/windows-update.ps1"
    throw 'Partial scan treated as complete'
} catch {
    if ($_.Exception.Message -ne 'Incomplete Windows Update response') { throw }
}
