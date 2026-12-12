$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$assetDir = Join-Path $PSScriptRoot "..\assets"
New-Item -ItemType Directory -Force -Path $assetDir | Out-Null
$outPath = Join-Path $assetDir "pams.ico"
$size = 256
$bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)
$navy = [System.Drawing.Color]::FromArgb(255, 18, 42, 68)
$navyLight = [System.Drawing.Color]::FromArgb(255, 28, 68, 104)
$gold = [System.Drawing.Color]::FromArgb(255, 220, 190, 112)
$teal = [System.Drawing.Color]::FromArgb(255, 55, 190, 174)
$shield = New-Object System.Drawing.Drawing2D.GraphicsPath
$points = [System.Drawing.Point[]]@(
  (New-Object System.Drawing.Point(128, 12)),
  (New-Object System.Drawing.Point(224, 48)),
  (New-Object System.Drawing.Point(216, 145)),
  (New-Object System.Drawing.Point(128, 240)),
  (New-Object System.Drawing.Point(40, 145)),
  (New-Object System.Drawing.Point(32, 48))
)
$shield.AddPolygon($points)
$gradient = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.Rectangle(30, 10, 196, 232)), $navyLight, $navy,
  [System.Drawing.Drawing2D.LinearGradientMode]::ForwardDiagonal
)
$graphics.FillPath($gradient, $shield)
$outline = New-Object System.Drawing.Pen($gold, 5)
$graphics.DrawPath($outline, $shield)
$eye = New-Object System.Drawing.Drawing2D.GraphicsPath
$eye.AddBezier(54, 120, 82, 78, 174, 78, 202, 120)
$eye.AddBezier(202, 120, 174, 162, 82, 162, 54, 120)
$eyePen = New-Object System.Drawing.Pen($teal, 11)
$eyePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$graphics.DrawPath($eyePen, $eye)
$graphics.FillEllipse([System.Drawing.Brushes]::White, 101, 93, 54, 54)
$graphics.FillEllipse((New-Object System.Drawing.SolidBrush($teal)), 115, 107, 26, 26)
$goldPen = New-Object System.Drawing.Pen($gold, 8)
$goldPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$goldPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawLine($goldPen, 83, 184, 173, 184)
$graphics.DrawLine($goldPen, 96, 202, 160, 202)
$memory = New-Object System.IO.MemoryStream
$bitmap.Save($memory, [System.Drawing.Imaging.ImageFormat]::Png)
$png = $memory.ToArray()
$stream = [System.IO.File]::Create($outPath)
$writer = New-Object System.IO.BinaryWriter($stream)
$writer.Write([UInt16]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]1)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]32)
$writer.Write([UInt32]$png.Length)
$writer.Write([UInt32]22)
$writer.Write($png)
$writer.Dispose()
$stream.Dispose()
$memory.Dispose()
$graphics.Dispose()
$bitmap.Dispose()
$gradient.Dispose()
$shield.Dispose()
$outline.Dispose()
$eye.Dispose()
$eyePen.Dispose()
$goldPen.Dispose()
Write-Output "Created $outPath"
