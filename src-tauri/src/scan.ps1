$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Import-Module Microsoft.WinGet.Client
$rows = @(Get-WinGetPackage -Source winget | ForEach-Object {
    $target = ''
    if ($_.IsUpdateAvailable -eq $true) {
        $target = [string]($_.AvailableVersions | Select-Object -First 1)
    }
    @{id=[string]$_.Id; name=[string]$_.Name; version=[string]$_.InstalledVersion; target=$target}
})
ConvertTo-Json -InputObject $rows -Compress
