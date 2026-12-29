# On a real Windows computer: installs, opens, pops up a notification, quits, uninstalls; then the portable version.
$ErrorActionPreference = 'Continue'; $script:bad = 0; $B = 'http://localhost:8147'
function Ok($n, $v) { if ($v) { "PASS $n" } else { "FAIL $n"; $script:bad = 1 } }
function Status { try { Invoke-RestMethod "$B/api/status" -TimeoutSec 3 } catch { $null } }
function WaitFor($f, $s = 60) { for ($i = 0; $i -lt $s; $i++) { if (& $f) { return $true }; Start-Sleep 1 }; $false }
function Post($p, $d) { try { Invoke-WebRequest -UseBasicParsing -Method Post "$B/api/$p" -Body $d -TimeoutSec 5 | Out-Null } catch { "post $p $_" } }
function Shot($f) { Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $r = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $m = New-Object Drawing.Bitmap $r.Width, $r.Height; [Drawing.Graphics]::FromImage($m).CopyFromScreen(0, 0, 0, 0, $m.Size); $s = New-Object Drawing.Bitmap $m, 800, ([int](800 * $r.Height / $r.Width)); $s.Save("$PWD\$f.jpg", [Drawing.Imaging.ImageFormat]::Jpeg); "SHOT $f " + [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\$f.jpg")) }
function Titles { (Get-Process msedge, chrome -ErrorAction SilentlyContinue | Where-Object MainWindowTitle).MainWindowTitle }
$I = "$env:LOCALAPPDATA\Programs\UchumikaSalama"; $L = "$env:APPDATA\UchumikaSalama\log.txt"
Start-Process dist\Uchumika-Salama-Setup.exe -ArgumentList '/S' -Wait
Ok 'installed' ((Test-Path "$I\Uchumika Salama.exe") -and (Test-Path "$I\node\node.exe") -and (Test-Path "$([Environment]::GetFolderPath('Desktop'))\Uchumika Salama.lnk"))
Ok 'listed in Windows apps' (Test-Path HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama)
Start-Process "$([Environment]::GetFolderPath('Desktop'))\Uchumika Salama.lnk"
Ok 'starts from the desktop icon' (WaitFor { Status })
Ok 'its window opens' (WaitFor { (Titles) -contains 'Uchumika Salama' }); Start-Sleep 12; Shot 'installed'
$web = 0; try { Invoke-WebRequest -UseBasicParsing "$B/api/status" -Headers @{ Origin = 'https://example.com' } | Out-Null } catch { $web = [int]$_.Exception.Response.StatusCode }; Ok 'other websites cannot reach it' ($web -eq 403)
Post 'bg' '{"on":true}'; Ok 'hidden window is watching' (WaitFor { (Status).watching -and (Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object CommandLine -like '*background.html*') }); Start-Sleep 14; Ok 'it keeps watching' ((Status).watching)
Get-Process msedge | Where-Object MainWindowTitle -eq 'Uchumika Salama' | ForEach-Object { $_.CloseMainWindow() | Out-Null }; Start-Sleep 14
Ok 'still watching after the window is closed' ((Status).watching)
Post 'notify' '{"title":"Test school","body":"Test alert","ring":"loud"}'; Ok 'a notification pops up' (WaitFor { (Get-Content $L -Raw) -match 'Notification shown' } 30); Shot 'notification'
Start-Process "$I\Uchumika Salama.exe"; Ok 'a second start opens the window again' (WaitFor { (Titles) -contains 'Uchumika Salama' }); Ok 'only one copy runs' (@(Get-Process node -ErrorAction SilentlyContinue | Where-Object Path -like "$I*").Count -eq 1)
Post 'quit' ''; Ok 'quits' (WaitFor { -not (Status) } 20); Ok 'nothing left running' (WaitFor { -not (Get-Process node, 'Uchumika Salama' -ErrorAction SilentlyContinue | Where-Object Path -like "$I*") } 20)
Ok 'the hidden window closes itself' (WaitFor { -not (Get-Process msedge -ErrorAction SilentlyContinue | Where-Object MainWindowTitle -like '*background*') } 30)
Start-Process "$I\uninstall.exe" -ArgumentList '/S' -Wait; Ok 'uninstalled' (WaitFor { -not (Test-Path "$I\Uchumika Salama.exe") } 30)
Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2; Remove-Item "$env:APPDATA\UchumikaSalama" -Recurse -Force -ErrorAction SilentlyContinue
Start-Process dist\Uchumika-Salama-Portable.exe
Ok 'portable starts without installing' (WaitFor { Status }); Ok 'portable window opens' (WaitFor { (Titles) -contains 'Uchumika Salama' }); Start-Sleep 10; Shot 'portable'
Ok 'portable installs nothing' (-not (Test-Path $I))
Post 'quit' ''; Ok 'portable quits' (WaitFor { -not (Status) } 20); Ok 'portable leaves nothing running' (WaitFor { -not (Get-Process 'Uchumika-Salama-Portable' -ErrorAction SilentlyContinue) } 30)
Get-Content $L; exit $script:bad
