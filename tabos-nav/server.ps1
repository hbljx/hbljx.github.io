param(
  [int]$Port = 8680,
  [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$SiteRoot = Split-Path -Parent $Root

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".ico"  = "image/x-icon"
  ".mp3"  = "audio/mpeg"
  ".lrc"  = "text/plain; charset=utf-8"
  ".wav"  = "audio/wav"
}

$Listener = New-Object System.Net.HttpListener
$Prefix = "http://localhost:$Port/"
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " Mac OS Liquid Glass Navigation Server" -ForegroundColor Green
Write-Host " URL: $Prefix" -ForegroundColor Yellow
Write-Host " Root: $Root"
Write-Host " Press Ctrl+C to stop."
Write-Host "=====================================================" -ForegroundColor Cyan

if ($OpenBrowser) {
  Start-Process $Prefix
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Req = $Context.Request
    $Res = $Context.Response

    try {
      $RelPath = [System.Uri]::UnescapeDataString($Req.Url.AbsolutePath.TrimStart('/'))
      if (!$RelPath -and $Req.Url.Query) {
        # The desktop's system menu can return to the full website.
        $RelPath = "index.html"
        $Base = $SiteRoot
      } elseif (!$RelPath) {
        $RelPath = "index.html"
        $Base = $Root
      } elseif ($RelPath -match '^(navigation|music|assets|world|engine|tabos-nav|vendor/three)/|^(directory\.html|homecraft\.json|home\.config\.js)$') {
        $Base = $SiteRoot
      } else {
        $Base = $Root
      }
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Base $RelPath))

      if ($RelPath -notmatch '(^|[/\\])\.\.?([/\\]|$)' -and $FullPath.StartsWith("$Base\", [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
        $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
        $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Res.Headers.Add("Cache-Control", "no-cache")
        $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
        $Res.ContentLength64 = $Bytes.Length
        $Res.StatusCode = 200
        $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
      } else {
        $Res.StatusCode = 404
        $Msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RelPath")
        $Res.OutputStream.Write($Msg, 0, $Msg.Length)
      }
    } catch {
      $Res.StatusCode = 500
    } finally {
      $Res.OutputStream.Close()
    }
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
