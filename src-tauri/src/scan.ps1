$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Import-Module Microsoft.WinGet.Client
$catalog = @(Get-WinGetSource | Where-Object Name -eq winget)
if ($catalog.Count -ne 1 -or $catalog[0].Argument.TrimEnd('/') -ne 'https://cdn.winget.microsoft.com/cache') {
    throw 'Unexpected WinGet source'
}
$rows = @(Get-WinGetPackage -Source winget | ForEach-Object {
    $package = $_
    $installed = [string]$package.InstalledVersion
    $target = ''
    $current = $false
    $versions = @($package.AvailableVersions)
    if ($package.Source -eq 'winget' -and $versions.Count -gt 0 -and $installed -and $installed -ne 'Unknown') {
        $latest = [string]$versions[0]
        if ($latest -and $latest -notin 'Unknown','Latest') {
            if ($package.IsUpdateAvailable -eq $true) {
                $target = $latest
            } elseif ($package.IsUpdateAvailable -eq $false -and $installed -ceq $latest) {
                $current = $true
            }
        }
    }
    @{id=[string]$package.Id; name=[string]$package.Name; version=$installed; target=$target; current=$current}
})
ConvertTo-Json -InputObject $rows -Compress
