# SA Real Estate website

Static site (no framework) + **Pages CMS** so the client can add properties, projects
and photos without touching code. Palette from `bl.pdf`: navy `#111D4A`, blue `#4F86C6`,
aqua `#4FB0C6`, ink `#161925`, blush `#FFF9FB`.

## How it fits together

```
client clicks Save in app.pagescms.org
        │  (commit to GitHub)
        ▼
content/listings/*.json   content/projects/*.json   data/site.json   images/uploads/*
        │
        ▼  GitHub Action  .github/workflows/deploy.yml
tools/build-data.ps1  → data/listings.json, data/projects.json, sitemap.xml, robots.txt
tools/optimize-images.mjs → resizes/compresses photos (published copy only)
        │
        ▼
GitHub Pages (live ~1–2 min after Save)
```

| File | What it is |
|---|---|
| `.pages.yml` | CMS forms the client sees: Properties, Projects, Website settings |
| `content/listings/` | one JSON file per property (written by the CMS) |
| `content/projects/` | one JSON file per project |
| `data/site.json` | phone, WhatsApp, address, hero text, stats, reviews, socials |
| `assets/js/site.js` | renders every page from the data files |
| `tools/make-pages.ps1` | regenerates the HTML page shells from one template |
| `admin.html` | client's bookmarkable "how to edit" page with the editor link |

`data/listings.json`, `data/projects.json`, `sitemap.xml` and `robots.txt` are generated and are in `.gitignore`.

## Local preview

`preview_start sa-realestate`, or run:

```
powershell -ExecutionPolicy Bypass -File serve.ps1
```

then open http://localhost:4391/. The server rebuilds the data bundles whenever they are requested,
so edits to `content/*.json` show up when you refresh the page.

## Going live (one-time)

1. Push to `github.com/Zeus-shourya/sa-realestate` (branch `main`).
2. Repo → **Settings → Pages → Source: GitHub Actions** (not "Deploy from a branch").
3. Go to https://app.pagescms.org, sign in with GitHub, and add the repo (install the Pages CMS GitHub app on it).
4. In Pages CMS, open the repo's collaborators and **invite the client's email**. They don't need a GitHub account.
5. Give the client `https://zeus-shourya.github.io/sa-realestate/admin.html`.

Custom domain later: add it under Settings → Pages and change **Website address** (`baseUrl`) in Website settings.

## Before handover: replace placeholders

- [ ] Phone, WhatsApp, email, address, hours (**Website settings**). Currently `99999 99999`.
- [ ] Numbers on the home page (500+ families, 12+ years…): confirm with the client or remove.
- [ ] Reviews: currently empty, and the section stays hidden until real ones are added.
- [ ] Delete the 8 sample properties and 3 sample projects ("Sample Developers"), or set them to Hidden.
- [ ] Logo: `assets/img/favicon.svg` is a temporary "SA" monogram.
