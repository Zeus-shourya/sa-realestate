<#
  Bundles the CMS content into the files the website reads.

    content/listings/*.json  ->  data/listings.json
    content/projects/*.json  ->  data/projects.json
                             ->  sitemap.xml

  Pages CMS saves one JSON file per property; a static site can't list a folder,
  so this joins them into one array (newest first) and adds an "id" taken from
  the filename. A file with broken JSON is skipped with a warning instead of
  taking the whole site down.

  Runs on Windows PowerShell 5.1 (local preview — serve.ps1 calls it) and on
  pwsh 7 in GitHub Actions (deploy.yml).
#>
param([string]$Root = (Split-Path $PSScriptRoot -Parent))

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false

function Read-Collection([string]$name) {
  $dir = Join-Path (Join-Path $Root 'content') $name
  $items = @()
  if (-not (Test-Path $dir)) { return ,$items }
  foreach ($f in Get-ChildItem -Path $dir -Filter '*.json' -File) {
    $raw = [System.IO.File]::ReadAllText($f.FullName, $utf8).Trim()
    try { $obj = $raw | ConvertFrom-Json } catch {
      Write-Warning "skipped $name/$($f.Name): invalid JSON"; continue
    }
    if ($null -eq $obj -or -not $raw.StartsWith('{')) { Write-Warning "skipped $name/$($f.Name): not an object"; continue }
    # Splice the id into the original text rather than re-serialising, so
    # 5.1's ConvertTo-Json quirks (depth, \u escaping, dates) can't creep in.
    $id   = [System.IO.Path]::GetFileNameWithoutExtension($f.Name)
    $rest = $raw.Substring(1).TrimStart()
    $sep  = if ($rest.StartsWith('}')) { '' } else { ',' }
    $items += [pscustomobject]@{
      id   = $id
      date = [string]$obj.date
      json = '{"id":' + (ConvertTo-Json $id) + $sep + $rest
      hidden = ([string]$obj.status -eq 'hidden' -or [string]$obj.stage -eq 'hidden')
    }
  }
  return ,$items
}

function Write-Bundle([string]$name, $items) {
  $sorted = @($items | Sort-Object -Property @{Expression = 'date'; Descending = $true}, @{Expression = 'id'})
  $body = '[' + "`n" + (($sorted | ForEach-Object { $_.json }) -join ",`n") + "`n" + ']' + "`n"
  [System.IO.File]::WriteAllText((Join-Path (Join-Path $Root 'data') "$name.json"), $body, $utf8)
  return $sorted
}

$listings = Write-Bundle 'listings' (Read-Collection 'listings')
$projects = Write-Bundle 'projects' (Read-Collection 'projects')

# ── sitemap ──
$base = 'https://zeus-shourya.github.io/sa-realestate'
try {
  $site = [System.IO.File]::ReadAllText((Join-Path $Root 'data/site.json'), $utf8) | ConvertFrom-Json
  if ($site.baseUrl) { $base = ([string]$site.baseUrl).TrimEnd('/') }
} catch { Write-Warning 'data/site.json unreadable; using default baseUrl' }

$urls = @('', 'properties.html', 'projects.html', 'about.html', 'contact.html' | ForEach-Object { "$base/$_" })
$urls += $listings | Where-Object { -not $_.hidden } | ForEach-Object { "$base/property.html?id=$($_.id)" }
$urls += $projects | Where-Object { -not $_.hidden } | ForEach-Object { "$base/project.html?id=$($_.id)" }
$xml = '<?xml version="1.0" encoding="UTF-8"?>' + "`n" +
       '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "`n" +
       (($urls | ForEach-Object { '  <url><loc>' + [System.Security.SecurityElement]::Escape($_) + '</loc></url>' }) -join "`n") +
       "`n</urlset>`n"
[System.IO.File]::WriteAllText((Join-Path $Root 'sitemap.xml'), $xml, $utf8)
[System.IO.File]::WriteAllText((Join-Path $Root 'robots.txt'), "User-agent: *`nAllow: /`nDisallow: /admin.html`nSitemap: $base/sitemap.xml`n", $utf8)

Write-Host ("built: {0} properties, {1} projects" -f $listings.Count, $projects.Count)
