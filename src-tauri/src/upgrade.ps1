# The CLI suppresses progress on redirected stdout. Read WinGet's PowerShell
# progress stream asynchronously and expose only bounded numeric records.
$ErrorActionPreference = 'Stop'
$worker = [PowerShell]::Create()
$started = $false
try {
    $null = $worker.AddCommand('Import-Module').AddParameter('Name', $env:PULSE_WINGET_MANIFEST).AddParameter('ErrorAction', 'Stop').Invoke()
    if ($worker.HadErrors) { exit 21 }
    $worker.Commands.Clear()
    $null = $worker.AddCommand('Update-WinGetPackage')
    $parameters = @{
        Id = $env:PULSE_ID
        Version = $env:PULSE_TARGET
        Source = 'winget'
        MatchOption = 'Equals'
        Mode = 'Silent'
        ErrorAction = 'Stop'
    }
    # Keep the existing safety exception for catalog flags that accept terms.
    if ($env:PULSE_ID -eq 'Docker.DockerDesktop') { $parameters.Override = 'install --quiet' }
    $null = $worker.AddParameters($parameters)
    $pending = $worker.BeginInvoke()
    $started = $true
    $stream = $worker.Streams.Progress
    $index = 0
    do {
        $finished = $pending.AsyncWaitHandle.WaitOne(120)
        $latest = $null
        while ($index -lt $stream.Count) {
            $record = $stream[$index++]
            if ($record.RecordType -eq 'Completed') { continue }
            if ($record.StatusDescription -match '^([0-9]+[.,]?[0-9]*) MB / ([0-9]+[.,]?[0-9]*) MB$') {
                $done = [long]([double]$Matches[1].Replace(',', '.') * 1MB)
                $total = [long]([double]$Matches[2].Replace(',', '.') * 1MB)
                if ($total -gt 0 -and $done -le $total) { $latest = 'bytes {0} {1}' -f $done, $total }
            } elseif ($record.StatusDescription -eq 'Installing') {
                $latest = 'install {0}' -f $record.PercentComplete
            } elseif ($record.PercentComplete -ge 0) {
                $latest = 'percent {0}' -f $record.PercentComplete
            }
        }
        if ($latest) { [Console]::WriteLine($latest); [Console]::Out.Flush() }
    } until ($finished)
    $results = @($worker.EndInvoke($pending))
    if ($worker.HadErrors -or $results.Count -eq 0) { exit 23 }
    if ($results.Count -ne 1 -or $results[0].Id -cne $env:PULSE_ID) { exit 27 }
    $result = $results[0]
    if ($result.Status -ne 'Ok') {
        if ($result.RebootRequired -or $result.InstallerErrorCode -in @(1641,3010)) { exit 24 }
        if ($result.InstallerErrorCode -in @(1603,1618,1730)) { exit $result.InstallerErrorCode }
        exit 23
    }
    if ($result.RebootRequired) { exit 3010 }
} catch {
    if (!$started) { exit 21 }
    exit 23
} finally {
    $worker.Dispose()
}
exit 0
