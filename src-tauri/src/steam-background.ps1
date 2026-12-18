$ErrorActionPreference = 'Stop'
if (Get-Process -Name steam -ErrorAction SilentlyContinue) { exit 10 }
$exe = (Get-ItemProperty -LiteralPath 'HKCU:\Software\Valve\Steam' -Name SteamExe).SteamExe
if ($exe -notmatch '^[A-Za-z]:[\\/]' -or [IO.Path]::GetFileName($exe) -ne 'steam.exe') { exit 11 }
$signature = Get-AuthenticodeSignature -LiteralPath $exe
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.GetNameInfo('SimpleName',$false) -notin @('Valve Corp.', 'Valve Corporation')) { exit 11 }
Start-Process -FilePath $exe -WorkingDirectory ([IO.Path]::GetDirectoryName($exe)) -ArgumentList '-silent'
exit 0
