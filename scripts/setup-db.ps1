# Creates the local "foodtaste" database and user, and writes DATABASE_URL to .env.
# Safe to run again: it keeps the data and only sets a new password.
$ErrorActionPreference = 'Stop'

$found = Get-Command psql -ErrorAction SilentlyContinue
$psql = if ($found) { $found.Source } else { 'C:\Program Files\PostgreSQL\16\bin\psql.exe' }

$password = [guid]::NewGuid().ToString('N')
$sqlFile = Join-Path $env:TEMP "foodtaste-setup-$([guid]::NewGuid().ToString('N')).sql"

$sql = @"
SELECT 'CREATE ROLE foodtaste' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'foodtaste')\gexec
ALTER ROLE foodtaste LOGIN CREATEDB PASSWORD '$password';
SELECT 'CREATE DATABASE foodtaste OWNER foodtaste' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'foodtaste')\gexec
"@

try {
    [IO.File]::WriteAllText($sqlFile, $sql)
    Write-Host 'Type the password of the "postgres" user when asked.'
    & $psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -q -f $sqlFile
    if ($LASTEXITCODE -ne 0) { throw 'psql failed. Nothing was written to .env.' }
}
finally {
    Remove-Item $sqlFile -ErrorAction SilentlyContinue
}

$envFile = Join-Path (Split-Path $PSScriptRoot -Parent) '.env'
$lines = @()
if (Test-Path $envFile) { $lines = @(Get-Content $envFile | Where-Object { $_ -notmatch '^DATABASE_URL=' }) }
$lines += "DATABASE_URL=postgres://foodtaste:$password@localhost:5432/foodtaste"
if (-not ($lines -match '^AUTH_SECRET=.{43,}')) {
    $lines = @($lines | Where-Object { $_ -notmatch '^AUTH_SECRET=' })
    $bytes = New-Object byte[] 48
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $lines += 'AUTH_SECRET=' + [Convert]::ToBase64String($bytes)
}
[IO.File]::WriteAllLines($envFile, [string[]]$lines)

Write-Host 'Done. The database is ready and .env is written.'
