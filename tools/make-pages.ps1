<#
  Generates the page shells (index.html, properties.html, ...) from one template.
  The pages hold only layout; all text, listings and contact details come from
  data/*.json at runtime (assets/js/site.js), so the client never edits HTML.
  Re-run after changing the template:  powershell -File tools\make-pages.ps1
#>
$Root = Split-Path $PSScriptRoot -Parent
$utf8 = New-Object System.Text.UTF8Encoding $false

function Page($file, $page, $title, $desc, $main, $noindex = $false) {
  $robots = if ($noindex) { "`n  <meta name=`"robots`" content=`"noindex`">" } else { '' }
  $html = @"
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>$title</title>
  <meta name="description" content="$desc">$robots
  <meta name="theme-color" content="#111D4A">
  <meta property="og:type" content="website">
  <meta property="og:title" content="$title">
  <meta property="og:description" content="$desc">
  <meta property="og:image" content="assets/img/plates/project.svg">
  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Sora:wght@600;700&display=swap">
  <link rel="stylesheet" href="assets/css/site.css">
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

Page 'index.html' 'home' 'SA Real Estate | Plots, Flats, Commercial &amp; Rentals' 'Buy, sell or rent plots, flats, houses, shops and commercial property with SA Real Estate. Verified listings and complete paperwork support.' @"
    <section class="hero" id="hero"><div class="wrap"><h1>Find the right property</h1></div></section>

    <section class="section"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Browse by type</span><h2>What are you looking for?</h2></div></div>
      <div class="cats" id="cats"></div>
    </div></section>

    <section class="section section--tint"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Handpicked</span><h2>Featured properties</h2><p>Fresh listings our team has visited and verified.</p></div>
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

Page 'properties.html' 'properties' 'Properties | SA Real Estate' 'Browse plots, flats, houses, commercial property and rentals listed by SA Real Estate.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / Properties</div>
      <h1 id="ph-title">All properties</h1><p>Every listing is visited and verified by our team.</p>
    </div></section>
    <div class="filters" id="filters"></div>
    <section class="wrap" style="padding-bottom:80px">
      <div class="results-bar"><p id="count" aria-live="polite">Loading…</p></div>
      <div class="grid" id="results">$skel</div>
    </section>
"@

Page 'property.html' 'property' 'Property | SA Real Estate' 'Property details from SA Real Estate.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / <a href="properties.html">Properties</a> / <span id="crumb-cat"></span></div>
      <h1 id="ph-title">Loading…</h1><p id="ph-sub"></p>
    </div></section>
    <section class="section" style="padding-top:32px"><div class="wrap" id="detail-root"><div class="skel" style="min-height:420px"></div></div></section>
    <section class="section section--tint" style="padding-top:56px"><div class="wrap" id="similar"></div></section>
"@

Page 'projects.html' 'projects' 'Projects | SA Real Estate' 'New launches, under-construction and ready-to-move projects from SA Real Estate.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / Projects</div>
      <h1>Projects</h1><p>Plotted townships, apartments and commercial projects we market, from new launches to ready-to-move.</p>
    </div></section>
    <section class="section"><div class="wrap"><div class="grid" id="results">$skel</div></div></section>
"@

Page 'project.html' 'project' 'Project | SA Real Estate' 'Project details from SA Real Estate.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / <a href="projects.html">Projects</a></div>
      <h1 id="ph-title">Loading…</h1><p id="ph-sub"></p>
    </div></section>
    <section class="section" style="padding-top:32px"><div class="wrap" id="detail-root"><div class="skel" style="min-height:420px"></div></div></section>
"@

Page 'about.html' 'about' 'About us | SA Real Estate' 'About SA Real Estate: honest advice and verified properties for buying, selling and renting.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / About</div>
      <h1>About us</h1><p>Helping families and investors buy, sell and rent with confidence.</p>
    </div></section>
    <div id="about-root"></div>
"@

Page 'contact.html' 'contact' 'Contact | SA Real Estate' 'Call or WhatsApp SA Real Estate to buy, sell or rent property.' @"
    <section class="page-head"><div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a> / Contact</div>
      <h1>Contact us</h1><p>Tell us what you need. We usually reply within the hour.</p>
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
"@ $true

Write-Host 'pages written'
