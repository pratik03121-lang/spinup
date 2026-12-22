$ErrorActionPreference = 'Stop'
$proj = 'D:\spinup-product\spinup-location-platform'
$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH
& 'C:\Program Files\nodejs\npm.cmd' 'run' 'dev' --workingDir $proj