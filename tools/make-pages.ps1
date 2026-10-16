<#
  Generates the page shells (index.html, properties.html, ...) from one template.
  The pages hold only layout; all text, listings and contact details come from
  data/*.json at runtime (assets/js/site.js), so the client never edits HTML.
  Re-run after changing the template:  powershell -File tools\make-pages.ps1

  SEO: every shell gets its title, description, robots, canonical, Open Graph /
  Twitter tags and JSON-LD here. Absolute URLs are written with the default
  GitHub Pages address below; at deploy time tools/build-data.ps1 swaps in the
  "Website address" (baseUrl) from data/site.json, so a custom domain needs no
  edit here. Property / project detail pages get their canonical, social tags
  and JSON-LD from assets/js/site.js, built from the listing itself.
  Contact details (phone, address, city) are deliberately NOT written here:
  they are CMS-editable, and site.js adds them to the structured data only
  once they are real values rather than placeholders.
#>
$Root = Split-Path $PSScriptRoot -Parent
$utf8 = New-Object System.Text.UTF8Encoding $false

$base    = 'https://zeus-shourya.github.io/sa-realestate'
$ogImage = "$base/assets/img/og-image.png"

# JSON-LD for an inner page: the page itself plus a two-step breadcrumb.
function LdPage([string]$type, [string]$path, [string]$name, [string]$crumb) {
  $url = "$base/$path"
  return @"

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "$type",
        "@id": "$url#webpage",
        "url": "$url",
        "name": "$name",
        "inLanguage": "en-IN",
        "isPartOf": { "@id": "$base/#website" },
        "about": { "@id": "$base/#business" },
        "breadcrumb": { "@id": "$url#breadcrumb" }
      },
      {
        "@type": "BreadcrumbList",
        "@id": "$url#breadcrumb",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": "$base/" },
          { "@type": "ListItem", "position": 2, "name": "$crumb", "item": "$url" }
        ]
      }
    ]
  }
  </script>
"@
}

# $path: canonical path ('' = home). $null = no static canonical (detail
# pages, where site.js sets it per listing; 404).
function Page($file, $page, $title, $desc, $main, $path = $null, [switch]$noindex, $ld = '') {
  $robots = if ($noindex) { 'noindex, follow' } else { 'index, follow, max-image-preview:large' }
  $canon  = if ($null -ne $path) { "`n  <link rel=`"canonical`" href=`"$base/$path`">" } else { '' }
  $ogUrl  = if ($null -ne $path) { "`n  <meta property=`"og:url`" content=`"$base/$path`">" } else { '' }
  $html = @"
<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>$title</title>
  <meta name="description" content="$desc">
  <meta name="robots" content="$robots">
  <meta name="theme-color" content="#111D4A">$canon
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="SA Real Estate">
  <meta property="og:locale" content="en_IN">
  <meta property="og:title" content="$title">
  <meta property="og:description" content="$desc">$ogUrl
  <meta property="og:image" content="$ogImage">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="SA Real Estate: plots, flats, commercial property and rentals">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="$title">
  <meta name="twitter:description" content="$desc">
  <meta name="twitter:image" content="$ogImage">
  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Sora:wght@600;700&display=swap">
  <link rel="stylesheet" href="assets/css/site.css">$ld
</head>
<body data-page="$page">
  <a class="skip" href="#main">Skip to content</a>
  <header class="site-header" id="site-header"><div class="wrap"><a class="brand" href="index.html"><img src="assets/img/favicon.svg" alt="" width="40" height="40"><span><b>SA Real Estate</b><small>Plots · Flats · Commercial · Rentals</small></span></a></div></header>
  <main id="main">
$main
  </main>
  <footer class="site-footer" id="site-footer"></footer>
  <script src="assets/js/site.js"></script>
</body>
</html>
"@
  [System.IO.File]::WriteAllText((Join-Path $Root $file), $html, $utf8)
}

$skel = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'

# Home: the business + the website. No telephone / address / logo here on
# purpose: they are still placeholders (99999 99999, temporary monogram).
$homeLd = @"

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "RealEstateAgent",
        "@id": "$base/#business",
        "name": "SA Real Estate",
        "url": "$base/",
        "image": "$ogImage",
        "description": "Buy, sell or rent plots, flats, houses, shops and commercial property. Every listing is visited and verified, with full paperwork support.",
        "knowsAbout": ["Residential plots", "Flats and apartments", "Houses and kothis", "Commercial property", "Agricultural land", "Rental property", "Property registry and paperwork"]
      },
      {
        "@type": "WebSite",
        "@id": "$base/#website",
        "url": "$base/",
        "name": "SA Real Estate",
        "inLanguage": "en-IN",
        "publisher": { "@id": "$base/#business" }
      },
      {
        "@type": "WebPage",
        "@id": "$base/#webpage",
        "url": "$base/",
        "name": "Plots, Flats & Shops for Sale and Rent | SA Real Estate",
        "inLanguage": "en-IN",
        "isPartOf": { "@id": "$base/#website" },
        "about": { "@id": "$base/#business" }
      }
    ]
  }
  </script>
"@

Page 'index.html' 'home' 'Plots, Flats &amp; Shops for Sale and Rent | SA Real Estate' 'Buy, sell or rent plots, flats, houses, shops and commercial property with SA Real Estate. Every listing is visited and verified, with full paperwork support.' -path '' -ld $homeLd @"
    <section class="hero" id="hero"><div class="wrap"><h1>Find the right property</h1></div></section>

    <section class="section"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Browse by type</span><h2>What are you looking for?</h2></div></div>
      <div class="cats" id="cats"></div>
    </div></section>

    <section class="section section--tint"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Handpicked</span><h2>Featured properties for sale &amp; rent</h2><p>Fresh listings our team has visited and verified.</p></div>
        <a class="btn btn--primary" href="properties.html">View all properties</a></div>
      <div class="grid" id="featured">$skel</div>
    </div></section>

    <section class="section" id="projects-section"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Projects</span><h2>New launches &amp; ongoing projects</h2></div>
        <a class="btn btn--ghost" href="projects.html">All projects</a></div>
      <div class="grid" id="projects-grid">$skel</div>
    </div></section>

    <div id="why"></div>
    <div id="quotes"></div>
    <div id="cta"></div>
"@

Page 'properties.html' 'properties' 'Properties for Sale &amp; Rent | SA Real Estate' 'Browse plots, flats, houses, shops and commercial property for sale or rent. Every listing is visited and verified by SA Real Estate. Call or WhatsApp to visit.' -path 'properties.html' -ld (LdPage 'CollectionPage' 'properties.html' 'Properties for Sale & Rent | SA Real Estate' 'Properties') @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / Properties</div>
      <h1 id="ph-title">All properties</h1><p>Plots, flats, houses, shops and commercial property for sale and rent. Every listing is visited and verified by our team.</p>
    </div></section>
    <div class="filters" id="filters"></div>
    <section class="wrap" style="padding-bottom:80px">
      <div class="results-bar"><p id="count" aria-live="polite">Loading…</p></div>
      <div class="grid" id="results">$skel</div>
    </section>
"@

Page 'property.html' 'property' 'Property Details | SA Real Estate' 'Property details, price, size, photos and location from SA Real Estate. Every listing is visited and verified by our team before it goes on the website.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / <a href="properties.html">Properties</a> / <span id="crumb-cat"></span></div>
      <h1 id="ph-title">Loading…</h1><p id="ph-sub"></p>
    </div></section>
    <section class="section" style="padding-top:32px"><div class="wrap" id="detail-root"><div class="skel" style="min-height:420px"></div></div></section>
    <section class="section section--tint" style="padding-top:56px"><div class="wrap" id="similar"></div></section>
"@

Page 'projects.html' 'projects' 'New Launch &amp; Ready-to-Move Projects | SA Real Estate' 'New launches, under-construction and ready-to-move projects marketed by SA Real Estate: plotted townships, apartments and commercial spaces. Ask for details.' -path 'projects.html' -ld (LdPage 'CollectionPage' 'projects.html' 'New Launch & Ready-to-Move Projects | SA Real Estate' 'Projects') @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / Projects</div>
      <h1>Projects</h1><p>Plotted townships, apartments and commercial projects we market, from new launches to ready-to-move.</p>
    </div></section>
    <section class="section"><div class="wrap"><div class="grid" id="results">$skel</div></div></section>
"@

Page 'project.html' 'project' 'Project Details | SA Real Estate' 'Project details, starting price, possession, highlights and amenities from SA Real Estate. Call or WhatsApp to book a site visit or ask for the brochure.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / <a href="projects.html">Projects</a></div>
      <h1 id="ph-title">Loading…</h1><p id="ph-sub"></p>
    </div></section>
    <section class="section" style="padding-top:32px"><div class="wrap" id="detail-root"><div class="skel" style="min-height:420px"></div></div></section>
"@

Page 'about.html' 'about' 'About Us | SA Real Estate, Property Dealers' 'SA Real Estate helps families and investors buy, sell and rent property, visiting every listing, checking its papers and handling the registry and paperwork.' -path 'about.html' -ld (LdPage 'AboutPage' 'about.html' 'About Us | SA Real Estate, Property Dealers' 'About') @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / About</div>
      <h1>About us</h1><p>A real estate agency helping families and investors buy, sell and rent plots, flats and commercial property with confidence.</p>
    </div></section>
    <div id="about-root"></div>
"@

Page 'contact.html' 'contact' 'Contact SA Real Estate | Buy, Sell or Rent Property' 'Call or WhatsApp SA Real Estate to buy, sell or rent a plot, flat, house or shop. Share your budget and locality and we will shortlist options for you.' -path 'contact.html' -ld (LdPage 'ContactPage' 'contact.html' 'Contact SA Real Estate | Buy, Sell or Rent Property' 'Contact') @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / Contact</div>
      <h1>Contact us</h1><p>Tell us what you need to buy, sell or rent. We usually reply within the hour.</p>
    </div></section>
    <section class="section"><div class="wrap contact">
      <div id="contact-info"></div>
      <form class="form" id="contact-form" novalidate>
        <h2 style="font-size:1.4rem;margin:0">Send an enquiry</h2>
        <div class="row">
          <label>Your name<input name="name" required autocomplete="name"></label>
          <label>Phone<input name="phone" type="tel" required autocomplete="tel" pattern="[0-9+ ]{10,15}"></label>
        </div>
        <div class="row">
          <label>I'm looking to<select name="interest">
            <option>Buy a plot</option><option>Buy a flat / house</option><option>Buy commercial property</option>
            <option>Rent a property</option><option>Sell my property</option><option>Rent out my property</option><option>Something else</option>
          </select></label>
          <label>Budget (optional)<input name="budget" placeholder="e.g. 50 Lakh"></label>
        </div>
        <label>Message<textarea name="message" placeholder="Preferred locality, size, timeline…"></textarea></label>
        <button class="btn btn--wa" type="submit">Send on WhatsApp</button>
        <small>This opens WhatsApp with your details filled in. Nothing is stored on this website.</small>
      </form>
    </div></section>
"@

Page '404.html' 'notfound' 'Page not found | SA Real Estate' 'Page not found.' @"
    <section class="section"><div class="wrap"><div class="empty"><h3>Page not found</h3><p>The page you're looking for has moved.</p><a class="btn btn--primary" href="properties.html">Browse properties</a></div></div></section>
"@ -noindex

Write-Host 'pages written'
