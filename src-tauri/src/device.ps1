$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$hasher = [Security.Cryptography.SHA256]::Create()
$rows = [Collections.Generic.List[object]]::new()
$warnings = [Collections.Generic.List[string]]::new()
function Add-Entry($source, $id, $name, $version) {
    if ($name) {
        $rows.Add(@{source=$source; id=[string]$id; name=[string]$name; version=[string]$version})
    }
}
foreach ($class in 'Win32_OperatingSystem','Win32_VideoController','Win32_Processor','Win32_BIOS') {
    try {
        $index = 0
        foreach ($device in Get-CimInstance -ClassName $class -OperationTimeoutSec 10) {
            $index++
            switch ($class) {
                Win32_OperatingSystem { Add-Entry 'Windows' $index $device.Caption $device.Version }
                Win32_VideoController { Add-Entry 'GPU' $index $device.Name $device.DriverVersion }
                Win32_Processor { Add-Entry 'CPU' $index $device.Name '' }
                Win32_BIOS { Add-Entry 'BIOS' $index $device.Manufacturer $device.SMBIOSBIOSVersion }
            }
        }
    } catch { $warnings.Add("Could not read $class") }
}
foreach ($hive in 'LocalMachine','CurrentUser') {
    foreach ($view in 'Registry64','Registry32') {
        $base = $root = $null
        try {
            $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey($hive, $view)
            $root = $base.OpenSubKey('SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall')
            if (!$root) { continue }
            foreach ($key in $root.GetSubKeyNames()) {
                $entry = $null
                try {
                    $entry = $root.OpenSubKey($key)
                    if (!$entry -or $entry.GetValue('SystemComponent') -eq 1) { continue }
                    $name = $entry.GetValue('DisplayName')
                    $version = $entry.GetValue('DisplayVersion')
                    if ($name -is [string] -and $name.Trim()) {
                        $hash = $hasher.ComputeHash([Text.Encoding]::UTF8.GetBytes("$hive/$key"))
                        Add-Entry "$hive/$view" ([BitConverter]::ToString($hash)) $name.Trim() $version
                    }
                } finally { if ($entry) { $entry.Dispose() } }
            }
        } catch { $warnings.Add("Partial registry scan ($hive/$view)") }
        finally {
            if ($root) { $root.Dispose() }
            if ($base) { $base.Dispose() }
        }
    }
}
$hasher.Dispose()
ConvertTo-Json -InputObject @{rows=$rows; warnings=$warnings} -Depth 4 -Compress
