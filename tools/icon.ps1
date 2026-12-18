Add-Type -AssemblyName System.Drawing
$bmp=New-Object Drawing.Bitmap 128,128
$g=[Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode="AntiAlias"
$g.Clear([Drawing.ColorTranslator]::FromHtml('#101217'))
$brush=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#ff6435'))
foreach($x in 12,41,70){
    $g.FillPolygon($brush,[Drawing.Point[]]@([Drawing.Point]::new($x,97),[Drawing.Point]::new(($x+25),31),[Drawing.Point]::new(($x+46),31),[Drawing.Point]::new(($x+21),97)))
}
$stream=[IO.File]::Create("$PWD\native\pitwall.ico")
[Drawing.Icon]::FromHandle($bmp.GetHicon()).Save($stream)
$stream.Close()
$g.Dispose()
$bmp.Dispose()
