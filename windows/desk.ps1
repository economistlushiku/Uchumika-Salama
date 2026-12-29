# Uchumika Salama for Windows - tray icon and pop-ups. Started hidden by launcher.js; reads desk.json.
param([string]$Data, [string]$Port, [string]$Icon, [string]$Dir, [int]$Parent, [double]$Since)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class SalamaWin {
  delegate bool P(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(P f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  public static int Each(bool close) {
    int n = 0;
    EnumWindows((h, l) => {
      var s = new StringBuilder(200); GetWindowText(h, s, 200);
      if (s.ToString().StartsWith("Uchumika Salama background")) { n++; if (close) PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); else if (IsWindowVisible(h)) ShowWindow(h, 0); }
      else if (close && s.ToString() == "Uchumika Salama") { var c = new StringBuilder(100); GetClassName(h, c, 100); if (c.ToString().StartsWith("Chrome_WidgetWin")) PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); }
      return true;
    }, IntPtr.Zero);
    return n;
  }
}
'@
$base = "http://localhost:$Port"
function Post([string]$p) { try { Invoke-WebRequest -UseBasicParsing -Method Post -Uri ($base + $p) -TimeoutSec 5 | Out-Null } catch {} }
$ni = New-Object System.Windows.Forms.NotifyIcon
try { $ni.Icon = New-Object System.Drawing.Icon($Icon) } catch { $ni.Icon = [System.Drawing.SystemIcons]::Information }
$ni.Text = 'Uchumika Salama'
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$miOpen = New-Object System.Windows.Forms.ToolStripMenuItem('Open Uchumika Salama')
$miQuit = New-Object System.Windows.Forms.ToolStripMenuItem('Quit')
[void]$menu.Items.Add($miOpen); [void]$menu.Items.Add($miQuit)
$ni.ContextMenuStrip = $menu
$ni.Visible = $true
$miOpen.add_Click({ Post '/api/open' })
$ni.add_MouseDoubleClick({ Post '/api/open' })
$ni.add_BalloonTipClicked({ Post '/api/open' })
$miQuit.add_Click({ $ni.Visible = $false; [SalamaWin]::Each($true) | Out-Null; Post '/api/quit'; [System.Windows.Forms.Application]::Exit() })
$script:last = $Since
$script:stamp = [datetime]::MinValue
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 700
$timer.add_Tick({
  [SalamaWin]::Each($false) | Out-Null
  if ($Parent -gt 0 -and -not (Get-Process -Id $Parent -ErrorAction SilentlyContinue)) { $ni.Visible = $false; [System.Windows.Forms.Application]::Exit() }
  if (-not (Test-Path $Data)) { return }
  $st = (Get-Item $Data).LastWriteTimeUtc
  if ($st -eq $script:stamp) { return }
  $script:stamp = $st
  try { $j = [IO.File]::ReadAllText($Data, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { return }
  foreach ($x in @($j.instant)) {
    if ($x -and ([double]$x.id) -gt $script:last) {
      $script:last = [double]$x.id
      $b = [string]$x.body; if (-not $b) { $b = ' ' }
      $ni.ShowBalloonTip(15000, [string]$x.title, $b, $(if ($x.ring -eq 'loud') { [System.Windows.Forms.ToolTipIcon]::Warning } else { [System.Windows.Forms.ToolTipIcon]::Info }))
      if ($x.ring -eq 'loud') { [System.Media.SystemSounds]::Exclamation.Play() }
      try { [IO.File]::AppendAllText((Join-Path $Dir 'log.txt'), 'Notification shown' + [Environment]::NewLine) } catch {}
    }
  }
})
$timer.Start()
[System.Windows.Forms.Application]::Run()
$ni.Visible = $false
$ni.Dispose()
