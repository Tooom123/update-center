$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$session = New-Object -ComObject Microsoft.Update.Session
$searcher = $session.CreateUpdateSearcher()
$result = $searcher.Search('IsInstalled=0 and IsHidden=0')
# WUA operationResultCode 2 means the search completed without errors.
if ($result.ResultCode -ne 2) { throw 'Incomplete Windows Update response' }
$titles = @(foreach ($update in $result.Updates) {
    if (!$update.Title) { throw 'Missing update title' }
    $severity = [string]$update.MsrcSeverity
    if ($severity -in @('Critical','Important','Moderate','Low')) {
        "[Security / $severity] $($update.Title)"
    } else { [string]$update.Title }
})
ConvertTo-Json -InputObject $titles -Compress
