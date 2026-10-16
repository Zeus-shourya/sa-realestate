/* SA Real Estate — renders every page from the CMS data files:
     data/site.json      business details (Website settings in the CMS)
     data/listings.json  properties   (built from content/listings by tools/build-data.ps1)
     data/projects.json  projects     (built from content/projects)
   Each page sets <body data-page="..."> and gets its own render function below. */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const PAGE = document.body.dataset.page;
  const params = new URLSearchParams(location.search);

  // ───────────── helpers ─────────────
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^(https?:|mailto:|tel:)/i.test(String(u || '').trim()) ? String(u).trim() : '');
  // CMS writes "/images/uploads/x.jpg"; on a GitHub project site the site lives in a
  // sub-folder, so make it relative to the page.
  const src = (p) => { if (!p) return ''; p = String(p).trim(); if (/^https?:\/\//i.test(p)) return p; return p.replace(/^\/+/, ''); };
  const paras = (t) => String(t || '').trim().split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const list = (a) => (Array.isArray(a) ? a.filter((x) => x != null && String(x).trim() !== '') : []);

  const CAT = {
    plot: { label: 'Plot', plural: 'Plots', plate: 'plot' },
    flat: { label: 'Flat', plural: 'Flats', plate: 'flat' },
    house: { label: 'House / Kothi', plural: 'Houses & Kothis', plate: 'house' },
    commercial: { label: 'Commercial', plural: 'Commercial', plate: 'commercial' },
    agricultural: { label: 'Agricultural land', plural: 'Agricultural land', plate: 'agricultural' },
  };
  const UNIT = { sqft: 'sq ft', sqyd: 'sq yd', marla: 'Marla', kanal: 'Kanal', acre: 'Acre' };
  const FURN = { unfurnished: 'Unfurnished', semi: 'Semi-furnished', full: 'Fully furnished' };
  const STAGE = { upcoming: 'New launch', ongoing: 'Under construction', ready: 'Ready to move', completed: 'Completed' };

  const plate = (cat) => `assets/img/plates/${(CAT[cat] || {}).plate || 'project'}.svg`;
  const photos = (item, fallback) => { const p = list(item.photos).map(src).filter(Boolean); return p.length ? p : [fallback]; };
  const cover = (item) => photos(item, item.category ? plate(item.category) : plate('project'))[0];
  const hasPhotos = (item) => list(item.photos).length > 0;

  function inr(n) {
    n = Number(n);
    if (!n) return '';
    const trim = (x) => x.toFixed(2).replace(/\.?0+$/, '');
    if (n >= 1e7) return `₹${trim(n / 1e7)} Cr`;
    if (n >= 1e5) return `₹${trim(n / 1e5)} Lakh`;
    return '₹' + n.toLocaleString('en-IN');
  }
  function price(item) {
    if (item.priceLabel && String(item.priceLabel).trim()) return esc(item.priceLabel);
    const p = inr(item.price);
    if (!p) return 'Price on request';
    return item.purpose === 'rent' ? `${p} <small>/ month</small>` : p;
  }
  const priceText = (item) => price(item).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const area = (item) => (item.area ? `${Number(item.area).toLocaleString('en-IN')} ${UNIT[item.areaUnit] || ''}`.trim() : '');
  const place = (item, site) => [item.location, item.city || (site && site.city)].filter((x) => x && String(x).trim()).join(', ');
  const isLive = (it) => it.status !== 'hidden' && it.stage !== 'hidden';
  const isAvail = (it) => !it.status || it.status === 'available';

  function wa(site, text) {
    const n = String(site.whatsapp || '').replace(/\D/g, '');
    if (!n) return site.phone ? `tel:${tel(site.phone)}` : 'contact.html';
    return `https://wa.me/${n}${text ? '?text=' + encodeURIComponent(text) : ''}`;
  }
  const tel = (p) => String(p || '').replace(/[^\d+]/g, '');

  // ── SEO helpers ──
  // Absolute addresses come from "Website address" (baseUrl) in Website settings,
  // never from location, so a local preview can't leak into canonical / og:url.
  const DEFAULT_BASE = 'https://zeus-shourya.github.io/sa-realestate';
  const baseOf = (site) => String((site && site.baseUrl) || DEFAULT_BASE).trim().replace(/\/+$/, '') + '/';
  const absUrl = (site, p) => (/^https?:\/\//i.test(p) ? p : baseOf(site) + src(p));
  const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[\s,;:.|-]+$/, '') + '…');
  function headTag(tag, attr, key) {
    let el = document.head.querySelector(`${tag}[${attr}="${key}"]`);
    if (!el) { el = document.createElement(tag); el.setAttribute(attr, key); document.head.appendChild(el); }
    return el;
  }
  function addLD(obj) {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  }
  // Website settings still hold placeholders (+91 99999 99999, "Office address —
  // update in Website settings", empty city). Those must never reach search
  // engines, so each value is checked before it goes into structured data.
  const realText = (v) => { v = String(v == null ? '' : v).trim(); return /update in website settings|your city|example\.(com|in)|placeholder|\btodo\b/i.test(v) ? '' : v; };
  const realPhone = (v) => { const d = tel(v).replace(/^\+?91/, ''); return d.length >= 10 && !/^9+$/.test(d) ? String(v).trim() : ''; };

  function youtube(u) {
    const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
    return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : '';
  }

  // url / image must already be absolute. Without a url the page keeps the
  // canonical written into its shell by tools/make-pages.ps1.
  function setMeta(title, desc, url, image) {
    document.title = title;
    const meta = (attr, key, val) => { if (val) headTag('meta', attr, key).setAttribute('content', val); };
    meta('name', 'description', desc);
    meta('property', 'og:title', title);
    meta('property', 'og:description', desc);
    meta('name', 'twitter:title', title);
    meta('name', 'twitter:description', desc);
    if (url) {
      headTag('link', 'rel', 'canonical').setAttribute('href', url);
      meta('property', 'og:url', url);
    }
    if (image) { meta('property', 'og:image', image); meta('name', 'twitter:image', image); }
  }

  // Detail pages: the page + its breadcrumb trail, from the item's own data.
  // Deliberately no Product / Offer: listings carry sample data for now.
  function detailLD(site, url, name, crumbs) {
    const base = baseOf(site);
    addLD({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', '@id': url + '#webpage', url, name, inLanguage: 'en-IN',
          isPartOf: { '@id': base + '#website' }, about: { '@id': base + '#business' }, breadcrumb: { '@id': url + '#breadcrumb' } },
        { '@type': 'BreadcrumbList', '@id': url + '#breadcrumb',
          itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
      ],
    });
  }

  // Home: phone / address / city / social links join the business node that
  // index.html already declares (same @id), but only once they are real.
  function businessLD(site) {
    const phone = realPhone(site.phone), addr = realText(site.address), city = realText(site.city);
    const same = [site.social && site.social.facebook, site.social && site.social.instagram, site.social && site.social.youtube].map(safeUrl).filter(Boolean);
    if (!phone && !addr && !city && !same.length) return;
    const base = baseOf(site);
    const node = { '@context': 'https://schema.org', '@type': 'RealEstateAgent', '@id': base + '#business', name: site.name || 'SA Real Estate', url: base };
    if (phone) node.telephone = phone;
    if (addr || city) {
      node.address = { '@type': 'PostalAddress', addressCountry: 'IN' };
      if (addr) node.address.streetAddress = addr;
      if (city) node.address.addressLocality = city;
    }
    if (city) node.areaServed = city;
    if (same.length) node.sameAs = same;
    addLD(node);
  }

  // ───────────── icons ─────────────
  const I = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    area: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/></svg>',
    bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V6M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/></svg>',
    bath: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-3zM6 12V5a2 2 0 0 1 4 0"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12 9.8 9.8 0 0 1 12 2.2 9.8 9.8 0 0 1 21.8 12 9.8 9.8 0 0 1 12 21.8zM20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.6 4.1 1.6 5.9L0 24l6.3-1.7a11.9 11.9 0 0 0 5.7 1.5c6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.4-8.4z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    handshake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 17l2 2a1.4 1.4 0 0 0 2-2M14 14l2.5 2.5a1.4 1.4 0 0 0 2-2L15 11M3 11l4-4 5 1 3-2 6 5-3 3M3 11l7 7"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    fb: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H8v4h2v8h4v-8h3l1-4h-4V8z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    yt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3-5.8 3z"/></svg>',
  };

  // ───────────── data ─────────────
  const getJSON = (url, fallback) => fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : fallback)).catch(() => fallback);
  const load = Promise.all([
    getJSON('data/site.json', {}),
    getJSON('data/listings.json', []),
    getJSON('data/projects.json', []),
  ]).then(([site, listings, projects]) => ({
    site: site || {},
    listings: (Array.isArray(listings) ? listings : []).filter(isLive),
    projects: (Array.isArray(projects) ? projects : []).filter(isLive),
  }));

  // ───────────── chrome: header, footer, whatsapp ─────────────
  const NAV = [['index.html', 'Home', 'home'], ['properties.html', 'Properties', 'properties'], ['projects.html', 'Projects', 'projects'], ['about.html', 'About', 'about'], ['contact.html', 'Contact', 'contact']];
  const navKey = { property: 'properties', project: 'projects' }[PAGE] || PAGE;

  function brand(site) {
    return `<a class="brand" href="index.html" aria-label="${esc(site.name || 'SA Real Estate')} home">
      <img src="assets/img/favicon.svg" alt="" width="40" height="40">
      <span><b>${esc(site.name || 'SA Real Estate')}</b><small>${esc(site.tagline || '')}</small></span></a>`;
  }

  function renderChrome(site) {
    const header = $('#site-header');
    if (header) {
      header.innerHTML = `<div class="wrap">${brand(site)}
        <nav class="nav" id="nav" aria-label="Main">${NAV.map(([h, l, k]) => `<a href="${h}"${k === navKey ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
        <div class="header-cta">
          ${site.phone ? `<a class="btn btn--ghost btn--sm" href="tel:${esc(tel(site.phone))}">${I.phone}${esc(site.phone)}</a>` : ''}
          <a class="btn btn--wa btn--sm" href="${esc(wa(site, `Hi ${site.name || ''}, I'm looking for a property.`))}" target="_blank" rel="noopener">${I.wa}WhatsApp</a>
        </div>
        <button class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav">${I.menu}</button></div>`;
      const btn = $('.menu-btn', header), nav = $('#nav', header);
      btn.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        btn.setAttribute('aria-expanded', open);
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        btn.innerHTML = open ? I.x : I.menu;
      });
    }

    const footer = $('#site-footer');
    if (footer) {
      const s = site.social || {};
      const socials = [[s.facebook, I.fb, 'Facebook'], [s.instagram, I.ig, 'Instagram'], [s.youtube, I.yt, 'YouTube']].filter(([u]) => safeUrl(u));
      footer.innerHTML = `<div class="wrap"><div class="cols">
        <div>${brand(site)}<p>Buying, selling and renting property, with honest advice and complete paperwork support.</p>
          ${socials.length ? `<div class="socials">${socials.map(([u, ic, l]) => `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener" aria-label="${l}">${ic}</a>`).join('')}</div>` : ''}</div>
        <div><h4>Explore</h4><ul>
          <li><a href="properties.html?type=plot">Plots</a></li><li><a href="properties.html?type=flat">Flats</a></li>
          <li><a href="properties.html?type=commercial">Commercial</a></li><li><a href="properties.html?purpose=rent">Rentals</a></li>
          <li><a href="projects.html">Projects</a></li></ul></div>
        <div><h4>Company</h4><ul><li><a href="about.html">About us</a></li><li><a href="contact.html">Contact</a></li>
          <li><a href="contact.html?about=${encodeURIComponent('I want to sell / rent out my property')}">List your property</a></li></ul></div>
        <div><h4>Get in touch</h4><ul>
          ${site.phone ? `<li><a href="tel:${esc(tel(site.phone))}">${esc(site.phone)}</a></li>` : ''}
          ${site.email ? `<li><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : ''}
          ${site.address ? `<li class="footer-addr">${esc(site.address)}</li>` : ''}
          ${site.hours ? `<li>${esc(site.hours)}</li>` : ''}</ul></div>
      </div>
      <div class="bottom"><span>© ${new Date().getFullYear()} ${esc(site.name || 'SA Real Estate')}. All rights reserved.</span>
        ${site.rera ? `<span>RERA: ${esc(site.rera)}</span>` : ''}</div></div>`;
    }

    if (!$('.wa-float')) {
      const a = document.createElement('a');
      a.className = 'wa-float';
      a.href = wa(site, `Hi ${site.name || ''}, I'm looking for a property.`);
      a.target = '_blank'; a.rel = 'noopener';
      a.setAttribute('aria-label', 'Chat on WhatsApp');
      a.innerHTML = I.wa;
      document.body.appendChild(a);
    }
  }

  // ───────────── cards ─────────────
  function propertyCard(it, site) {
    const done = it.status === 'sold' || it.status === 'rented';
    const facts = [
      area(it) && `<span>${I.area}${esc(area(it))}</span>`,
      it.bedrooms ? `<span>${I.bed}${esc(it.bedrooms)} BHK</span>` : '',
      it.bathrooms ? `<span>${I.bath}${esc(it.bathrooms)} Bath</span>` : '',
      !it.bedrooms && it.facing ? `<span>${I.compass}${esc(it.facing)}</span>` : '',
    ].filter(Boolean).join('');
    const n = list(it.photos).length;
    return `<a class="card${done ? ' card--sold' : ''}" href="property.html?id=${encodeURIComponent(it.id)}">
      <div class="card__media"><img src="${esc(cover(it))}" alt="${esc(it.title)}" loading="lazy" decoding="async" width="800" height="600">
        <div class="card__tags">
          <span class="tag tag--${it.purpose === 'rent' ? 'rent' : 'sale'}">For ${it.purpose === 'rent' ? 'Rent' : 'Sale'}</span>
          <span class="tag">${esc((CAT[it.category] || {}).label || 'Property')}</span>
          ${done ? `<span class="tag tag--sold">${it.status === 'sold' ? 'Sold' : 'Rented'}</span>` : ''}
        </div>
        ${n > 1 ? `<span class="tag tag--photos">${n} photos</span>` : ''}
      </div>
      <div class="card__body">
        <div class="card__price">${price(it)}</div>
        <h3 class="card__title">${esc(it.title)}</h3>
        <div class="card__loc">${I.pin}${esc(place(it, site))}</div>
        ${facts ? `<div class="card__facts">${facts}</div>` : ''}
      </div></a>`;
  }

  function projectCard(p, site) {
    return `<a class="card pcard" href="project.html?id=${encodeURIComponent(p.id)}">
      <div class="card__media"><img src="${esc(cover(p))}" alt="${esc(p.title)}" loading="lazy" decoding="async" width="800" height="500">
        <div class="card__tags"><span class="tag">${esc(STAGE[p.stage] || 'Project')}</span></div></div>
      <div class="card__body">
        <span class="stage stage--${esc(p.stage)}">${esc(p.offering || STAGE[p.stage] || '')}</span>
        <h3 class="card__title" style="font-size:1.2rem">${esc(p.title)}</h3>
        <div class="card__loc">${I.pin}${esc(place(p, site))}</div>
        <div class="card__facts">
          ${p.priceFrom ? `<span><b>${esc(p.priceFrom)}</b></span>` : ''}
          ${p.possession ? `<span>Possession: ${esc(p.possession)}</span>` : ''}
        </div>
      </div></a>`;
  }

  const sortListings = (a, b) => (isAvail(b) - isAvail(a)) || String(b.date || '').localeCompare(String(a.date || ''));

  // ───────────── shared sections ─────────────
  function quotesHTML(site) {
    const t = list(site.testimonials).filter((q) => q && q.text);
    if (!t.length) return '';
    return `<section class="section"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Client stories</span><h2>What our clients say</h2></div></div>
      <div class="quotes">${t.map((q) => `<figure class="quote"><p>${esc(q.text)}</p><footer><b>${esc(q.name)}</b><span>${esc(q.place || '')}</span></footer></figure>`).join('')}</div>
    </div></section>`;
  }

  const WHY = [
    [I.shield, 'Verified listings', 'We visit every property and check its papers before it goes on this site.'],
    [I.eye, 'Honest advice', 'Clear guidance on price, location and resale value, with no pressure to buy.'],
    [I.doc, 'Paperwork handled', 'Registry, mutation, loan papers and rent agreements, all done for you.'],
    [I.handshake, 'Fair negotiation', 'We work to get you the right price, whether you are buying, selling or renting.'],
  ];
  const whyHTML = () => `<section class="section section--navy"><div class="wrap">
      <div class="section-head"><div><span class="eyebrow">Why SA Real Estate</span><h2>Property decisions, made simple</h2></div></div>
      <div class="why">${WHY.map(([ic, h, p]) => `<div><span class="ico">${ic}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
    </div></section>`;

  const ctaHTML = (site) => `<section class="section"><div class="wrap"><div class="cta">
      <div><h2>Want to sell or rent out your property?</h2><p>Share the details on WhatsApp. We'll visit, suggest the right price and find serious buyers or tenants.</p></div>
      <div class="btns"><a class="btn btn--primary" href="${esc(wa(site, 'Hi, I want to sell / rent out my property. Details:'))}" target="_blank" rel="noopener">${I.wa}List on WhatsApp</a>
      ${site.phone ? `<a class="btn btn--ghost" href="tel:${esc(tel(site.phone))}">${I.phone}Call us</a>` : ''}</div>
    </div></div></section>`;

  const statsHTML = (site, cls = '') => {
    const s = list(site.stats).filter((x) => x && x.value);
    return s.length ? `<div class="stats ${cls}">${s.map((x) => `<div class="stat"><b>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join('')}</div>` : '';
  };

  // ───────────── pages ─────────────
  const BUDGET = {
    sale: [[2500000, 'Up to ₹25 Lakh'], [5000000, 'Up to ₹50 Lakh'], [7500000, 'Up to ₹75 Lakh'], [10000000, 'Up to ₹1 Cr'], [20000000, 'Up to ₹2 Cr']],
    rent: [[10000, 'Up to ₹10,000'], [20000, 'Up to ₹20,000'], [35000, 'Up to ₹35,000'], [50000, 'Up to ₹50,000'], [100000, 'Up to ₹1 Lakh']],
  };
  const budgetOptions = (purpose, sel) => `<option value="">Any budget</option>` + (BUDGET[purpose] || BUDGET.sale).map(([v, l]) => `<option value="${v}"${String(sel) === String(v) ? ' selected' : ''}>${l}</option>`).join('');
  const typeOptions = (sel) => `<option value="">All types</option>` + Object.entries(CAT).map(([k, c]) => `<option value="${k}"${sel === k ? ' selected' : ''}>${c.plural}</option>`).join('');

  function pageHome({ site, listings, projects }) {
    const hero = $('#hero');
    const bg = src(site.heroImage);
    const localities = [...new Set(listings.map((l) => l.location).filter(Boolean))].sort();
    hero.innerHTML = `${bg ? `<div class="hero__bg" style="background-image:url('${esc(bg)}')"></div>` : ''}
      <div class="wrap">
        <div class="hero__badges"><span class="chip">${I.shield.replace('<svg', '<svg width="14" height="14"')}Verified properties</span><span class="chip">Plots · Flats · Commercial · Rentals</span></div>
        <h1>${esc(site.heroTitle || 'Find the right property')}</h1>
        <p class="lead">${esc(site.heroSubtitle || '')}</p>
        <form class="search" action="properties.html" role="search">
          <div class="search__tabs" role="group" aria-label="Buy or rent">
            <button type="button" aria-pressed="true" data-p="sale">Buy</button><button type="button" aria-pressed="false" data-p="rent">Rent</button></div>
          <input type="hidden" name="purpose" value="sale">
          <div class="search__row">
            <div class="field"><label for="s-type">Property type</label><select id="s-type" name="type">${typeOptions('')}</select></div>
            <div class="field field--wide"><label for="s-q">Locality</label><input id="s-q" name="q" list="s-locs" placeholder="Sector, colony or area" autocomplete="off">
              <datalist id="s-locs">${localities.map((l) => `<option value="${esc(l)}">`).join('')}</datalist></div>
            <div class="field"><label for="s-max">Budget</label><select id="s-max" name="max">${budgetOptions('sale')}</select></div>
            <button class="btn btn--aqua" type="submit">Search</button>
          </div>
        </form>
        ${statsHTML(site)}
      </div>`;
    const form = $('.search', hero);
    $$('.search__tabs button', hero).forEach((b) => b.addEventListener('click', () => {
      $$('.search__tabs button', hero).forEach((x) => x.setAttribute('aria-pressed', x === b));
      form.purpose.value = b.dataset.p;
      $('#s-max').innerHTML = budgetOptions(b.dataset.p);
    }));
    form.addEventListener('submit', () => { $$('select, input', form).forEach((el) => { if (!el.value) el.disabled = true; }); });

    // categories
    const count = (fn) => listings.filter((l) => isAvail(l) && fn(l)).length;
    const cats = [
      ['properties.html?type=plot&purpose=sale', 'Plots', count((l) => l.category === 'plot' && l.purpose !== 'rent'), 'plot'],
      ['properties.html?type=flat&purpose=sale', 'Flats & Houses', count((l) => (l.category === 'flat' || l.category === 'house') && l.purpose !== 'rent'), 'flat'],
      ['properties.html?type=commercial', 'Commercial', count((l) => l.category === 'commercial'), 'commercial'],
      ['properties.html?purpose=rent', 'Rentals', count((l) => l.purpose === 'rent'), 'house'],
    ];
    $('#cats').innerHTML = cats.map(([h, l, n, p]) => `<a class="cat" href="${h}"><div class="cat__img"><img src="assets/img/plates/${p}.svg" alt="" loading="lazy" decoding="async"></div>
      <div class="cat__txt"><div><h3>${l}</h3><span>${n} available</span></div><span class="cat__arrow">${I.right}</span></div></a>`).join('');

    // featured
    // featured first, topped up with the newest so the grid fills whole rows
    let feat = listings.filter((l) => l.featured && isAvail(l));
    feat = feat.concat(listings.filter((l) => !feat.includes(l) && isAvail(l))).slice(0, 6);
    if (feat.length > 3) feat = feat.slice(0, feat.length - (feat.length % 3));
    $('#featured').innerHTML = feat.map((l) => propertyCard(l, site)).join('') || `<div class="empty"><h3>New properties coming soon</h3><p>Call or WhatsApp us for current options.</p></div>`;

    const pr = projects.filter((p) => p.featured).concat(projects.filter((p) => !p.featured)).slice(0, 3);
    if (pr.length) $('#projects-grid').innerHTML = pr.map((p) => projectCard(p, site)).join('');
    else $('#projects-section').remove();

    $('#why').outerHTML = whyHTML();
    $('#quotes').outerHTML = quotesHTML(site) || '<span hidden></span>';
    $('#cta').outerHTML = ctaHTML(site);
    // Title and description stay as written in index.html (tools/make-pages.ps1).
    businessLD(site);
  }

  function pageProperties({ site, listings }) {
    const state = {
      purpose: params.get('purpose') || '',
      type: params.get('type') || '',
      q: params.get('q') || '',
      max: params.get('max') || '',
      bhk: params.get('bhk') || '',
      sort: params.get('sort') || 'new',
    };
    const localities = [...new Set(listings.map((l) => l.location).filter(Boolean))].sort();
    const f = $('#filters');
    f.innerHTML = `<div class="wrap"><form onsubmit="return false" aria-label="Filter properties">
      <div class="seg" role="group" aria-label="Purpose">${[['', 'All'], ['sale', 'Buy'], ['rent', 'Rent']].map(([v, l]) => `<button type="button" data-p="${v}" aria-pressed="${state.purpose === v}">${l}</button>`).join('')}</div>
      <div class="field field--search"><label for="f-q">Locality or keyword</label><input id="f-q" type="search" list="f-locs" value="${esc(state.q)}" placeholder="e.g. Sector 14, corner, SCO"><datalist id="f-locs">${localities.map((l) => `<option value="${esc(l)}">`).join('')}</datalist></div>
      <div class="field"><label for="f-type">Type</label><select id="f-type">${typeOptions(state.type)}</select></div>
      <div class="field"><label for="f-max">Budget</label><select id="f-max">${budgetOptions(state.purpose || 'sale', state.max)}</select></div>
      <div class="field"><label for="f-bhk">Bedrooms</label><select id="f-bhk"><option value="">Any</option>${[1, 2, 3, 4].map((n) => `<option value="${n}"${state.bhk == n ? ' selected' : ''}>${n}${n === 4 ? '+' : ''} BHK</option>`).join('')}</select></div>
      <div class="field"><label for="f-sort">Sort</label><select id="f-sort">${[['new', 'Newest first'], ['low', 'Price: low to high'], ['high', 'Price: high to low']].map(([v, l]) => `<option value="${v}"${state.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    </form></div>`;

    const titles = { rent: 'Properties for rent', sale: 'Properties for sale' };
    // The unfiltered page keeps the title / description from properties.html;
    // a filtered view gets its own. The canonical stays on properties.html.
    const shell = { title: document.title, desc: ($('meta[name="description"]') || {}).content || '' };
    function apply() {
      const q = state.q.trim().toLowerCase();
      let r = listings.filter((l) =>
        (!state.purpose || l.purpose === state.purpose) &&
        (!state.type || l.category === state.type) &&
        (!q || [l.title, l.location, l.city, l.description, ...list(l.amenities)].join(' ').toLowerCase().includes(q)) &&
        (!state.max || !Number(l.price) || Number(l.price) <= Number(state.max)) &&
        (!state.bhk || (state.bhk === '4' ? Number(l.bedrooms) >= 4 : Number(l.bedrooms) === Number(state.bhk))));
      const pv = (l) => Number(l.price) || (state.sort === 'low' ? Infinity : -1);
      r.sort(state.sort === 'low' ? (a, b) => (isAvail(b) - isAvail(a)) || pv(a) - pv(b)
        : state.sort === 'high' ? (a, b) => (isAvail(b) - isAvail(a)) || pv(b) - pv(a) : sortListings);

      const head = state.type ? `${CAT[state.type].plural}${state.purpose ? ` for ${state.purpose === 'rent' ? 'rent' : 'sale'}` : ''}` : (titles[state.purpose] || 'All properties');
      $('#ph-title').textContent = head;
      $('#count').innerHTML = `<b>${r.length}</b> ${r.length === 1 ? 'property' : 'properties'} found`;
      $('#results').innerHTML = r.length ? r.map((l) => propertyCard(l, site)).join('')
        : `<div class="empty" style="grid-column:1/-1"><h3>No exact matches right now</h3><p>New properties come in every week. Tell us what you need and we'll find it for you.</p>
           <a class="btn btn--wa" href="${esc(wa(site, `Hi, I'm looking for: ${head}${state.q ? ' in ' + state.q : ''}.`))}" target="_blank" rel="noopener">${I.wa}Ask on WhatsApp</a></div>`;
      const u = new URLSearchParams();
      Object.entries(state).forEach(([k, v]) => { if (v && !(k === 'sort' && v === 'new')) u.set(k, v); });
      history.replaceState(null, '', u.toString() ? `?${u}` : location.pathname);
      if (state.purpose || state.type || state.q || state.max || state.bhk) setMeta(`${head} | ${site.name || 'SA Real Estate'}`, `Browse ${head.toLowerCase()} listed by ${site.name || 'SA Real Estate'}.`);
      else setMeta(shell.title, shell.desc);
    }

    $$('.seg button', f).forEach((b) => b.addEventListener('click', () => {
      state.purpose = b.dataset.p; state.max = '';
      $$('.seg button', f).forEach((x) => x.setAttribute('aria-pressed', x === b));
      $('#f-max').innerHTML = budgetOptions(state.purpose || 'sale');
      apply();
    }));
    let t;
    $('#f-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; apply(); }, 150); });
    [['#f-type', 'type'], ['#f-max', 'max'], ['#f-bhk', 'bhk'], ['#f-sort', 'sort']].forEach(([s, k]) => $(s).addEventListener('change', (e) => { state[k] = e.target.value; apply(); }));
    apply();
  }

  function gallery(imgs, title) {
    const el = $('#gallery');
    el.innerHTML = `<button class="gallery__main" type="button" aria-label="Open photo viewer"><img src="${esc(imgs[0])}" alt="${esc(title)}" fetchpriority="high">
        ${imgs.length > 1 ? `<span class="tag tag--photos gallery__count">${I.camera.replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px;margin-right:4px"')}1 / ${imgs.length}</span>` : ''}</button>
      ${imgs.length > 1 ? `<div class="gallery__thumbs">${imgs.map((s, i) => `<button type="button" aria-label="Photo ${i + 1}"${i ? '' : ' aria-current="true"'} data-i="${i}"><img src="${esc(s)}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}`;
    let cur = 0;
    const show = (i) => {
      cur = (i + imgs.length) % imgs.length;
      $('.gallery__main img', el).src = imgs[cur];
      const c = $('.gallery__count', el); if (c) c.lastChild.textContent = `${cur + 1} / ${imgs.length}`;
      $$('.gallery__thumbs button', el).forEach((b, j) => b.setAttribute('aria-current', j === cur));
      const lb = $('.lightbox'); if (lb && lb.classList.contains('open')) { $('img', lb).src = imgs[cur]; $('.lb-count', lb).textContent = `${cur + 1} / ${imgs.length}`; }
    };
    $$('.gallery__thumbs button', el).forEach((b) => b.addEventListener('click', () => show(+b.dataset.i)));

    const lb = document.createElement('div');
    lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photos');
    lb.innerHTML = `<img alt="${esc(title)}"><button class="lb-close" aria-label="Close">${I.x}</button>
      ${imgs.length > 1 ? `<button class="lb-prev" aria-label="Previous photo">${I.left}</button><button class="lb-next" aria-label="Next photo">${I.right}</button>` : ''}<div class="lb-count"></div>`;
    document.body.appendChild(lb);
    const open = () => { lb.classList.add('open'); show(cur); $('.lb-close', lb).focus(); document.body.style.overflow = 'hidden'; };
    const close = () => { lb.classList.remove('open'); document.body.style.overflow = ''; $('.gallery__main', el).focus(); };
    $('.gallery__main', el).addEventListener('click', open);
    $('.lb-close', lb).addEventListener('click', close);
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    if (imgs.length > 1) { $('.lb-prev', lb).addEventListener('click', () => show(cur - 1)); $('.lb-next', lb).addEventListener('click', () => show(cur + 1)); }
    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
    let x0 = null;
    lb.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  function notFound(what, back, label) {
    $('#detail-root').innerHTML = `<div class="empty"><h3>This ${what} is no longer available</h3><p>It may have been sold or removed. Have a look at what's available now.</p><a class="btn btn--primary" href="${back}">${label}</a></div>`;
    $('#ph-title').textContent = `${what[0].toUpperCase()}${what.slice(1)} not found`;
    document.title = `Not found | SA Real Estate`;
    headTag('meta', 'name', 'robots').setAttribute('content', 'noindex, follow');
  }

  function enquiryHTML(site, title, url) {
    const msg = `Hi ${site.name || ''}, I'm interested in "${title}". Please share more details.\n${url}`;
    return `<aside class="enquire" aria-label="Enquire">
      <h3>Interested?</h3><p>Talk to us directly to book a site visit or ask about price and paperwork.</p>
      <a class="btn btn--wa btn--block" href="${esc(wa(site, msg))}" target="_blank" rel="noopener">${I.wa}Enquire on WhatsApp</a>
      ${site.phone ? `<a class="btn btn--primary btn--block" href="tel:${esc(tel(site.phone))}">${I.phone}Call ${esc(site.phone)}</a>` : ''}
      <div class="agent"><img src="assets/img/favicon.svg" alt=""><div><b>${esc(site.name || 'SA Real Estate')}</b><span>${esc(site.hours || 'Usually replies within an hour')}</span></div></div>
      <div class="share"><button class="btn btn--ghost btn--sm" type="button" id="share-btn">${I.share}Share</button></div>
    </aside>`;
  }

  function actionbar(site, title, url) {
    const msg = `Hi ${site.name || ''}, I'm interested in "${title}".\n${url}`;
    const bar = document.createElement('div');
    bar.className = 'actionbar';
    bar.innerHTML = `${site.phone ? `<a class="btn btn--primary" href="tel:${esc(tel(site.phone))}">${I.phone}Call</a>` : ''}<a class="btn btn--wa" href="${esc(wa(site, msg))}" target="_blank" rel="noopener"${site.phone ? '' : ' style="grid-column:1/-1"'}>${I.wa}WhatsApp</a>`;
    document.body.appendChild(bar);
    document.body.classList.add('has-actionbar');
  }

  function wireShare(title) {
    const b = $('#share-btn'); if (!b) return;
    b.addEventListener('click', async () => {
      const data = { title, url: location.href };
      try {
        if (navigator.share) await navigator.share(data);
        else { await navigator.clipboard.writeText(location.href); b.innerHTML = 'Link copied ✓'; }
      } catch (e) { /* user cancelled */ }
    });
  }

  const mediaBlocks = (it) => {
    const yt = youtube(it.videoUrl), map = safeUrl(it.mapLink);
    return `${yt ? `<div class="block"><h2>Video tour</h2><div class="video"><iframe src="${esc(yt)}" title="Video tour" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div></div>` : ''}
      ${map ? `<div class="block"><a class="btn btn--ghost" href="${esc(map)}" target="_blank" rel="noopener">${I.pin}View on Google Maps</a></div>` : ''}`;
  };

  function pageProperty({ site, listings }) {
    const it = listings.find((l) => l.id === params.get('id'));
    if (!it) return notFound('property', 'properties.html', 'Browse properties');
    const imgs = photos(it, plate(it.category));
    const done = it.status === 'sold' || it.status === 'rented';
    const loc = place(it, site);
    $('#ph-title').textContent = it.title;
    $('#ph-sub').textContent = loc;
    $('#crumb-cat').innerHTML = `<a href="properties.html?type=${encodeURIComponent(it.category)}">${esc((CAT[it.category] || {}).plural || 'Properties')}</a>`;

    const facts = [
      ['Type', (CAT[it.category] || {}).label], ['For', it.purpose === 'rent' ? 'Rent' : 'Sale'], ['Size', area(it)],
      ['Bedrooms', it.bedrooms ? `${it.bedrooms} BHK` : ''], ['Bathrooms', it.bathrooms], ['Furnishing', FURN[it.furnishing]],
      ['Facing', it.facing], ['Status', done ? (it.status === 'sold' ? 'Sold' : 'Rented') : 'Available'],
    ].filter(([, v]) => v);
    const am = list(it.amenities);

    $('#detail-root').innerHTML = `<div class="detail"><div>
        <div class="gallery" id="gallery"></div>
        ${!hasPhotos(it) ? '<p style="margin:10px 2px 0;color:var(--muted);font-size:.88rem">Photos available on request. Ask us on WhatsApp.</p>' : ''}
        <div class="d-head">
          <div class="card__tags"><span class="tag tag--${it.purpose === 'rent' ? 'rent' : 'sale'}">For ${it.purpose === 'rent' ? 'Rent' : 'Sale'}</span>
            ${done ? `<span class="tag tag--sold">${it.status === 'sold' ? 'Sold' : 'Rented'}</span>` : ''}</div>
          <div class="d-price">${price(it)}</div>
        </div>
        <div class="facts">${facts.map(([k, v]) => `<div class="fact"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
        ${it.description ? `<div class="block prose"><h2>About this property</h2>${paras(it.description)}</div>` : ''}
        ${am.length ? `<div class="block"><h2>Features</h2><ul class="ticks">${am.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
        ${mediaBlocks(it)}
      </div>
      ${enquiryHTML(site, it.title, location.href)}</div>`;
    gallery(imgs, it.title);
    wireShare(it.title);
    actionbar(site, it.title, location.href);

    const sim = listings.filter((l) => l.id !== it.id && isAvail(l) && l.category === it.category).concat(listings.filter((l) => l.id !== it.id && isAvail(l) && l.purpose === it.purpose && l.category !== it.category)).slice(0, 3);
    if (sim.length) $('#similar').innerHTML = `<div class="section-head"><h2>Similar properties</h2><a href="properties.html?type=${encodeURIComponent(it.category)}">View all →</a></div><div class="grid">${sim.map((l) => propertyCard(l, site)).join('')}</div>`;

    const name = site.name || 'SA Real Estate';
    const url = `${baseOf(site)}property.html?id=${encodeURIComponent(it.id)}`;
    const title = [`${it.title} | ${priceText(it)} | ${name}`, `${it.title} | ${name}`, `${it.title} | ${priceText(it)}`].find((t) => t.length <= 60) || it.title;
    setMeta(title,
      clip(`${(CAT[it.category] || {}).label || 'Property'} for ${it.purpose === 'rent' ? 'rent' : 'sale'}${loc ? ` in ${loc}` : ''}. ${area(it)} ${priceText(it)}. ${String(it.description || '')}`.replace(/\s+/g, ' ').trim(), 158),
      url, hasPhotos(it) ? absUrl(site, imgs[0]) : '');
    detailLD(site, url, it.title, [
      ['Home', baseOf(site)],
      ['Properties', `${baseOf(site)}properties.html`],
      [(CAT[it.category] || {}).plural || 'Properties', `${baseOf(site)}properties.html?type=${encodeURIComponent(it.category || '')}`],
      [it.title, url],
    ]);
  }

  function pageProjects({ site, projects }) {
    const order = { upcoming: 0, ongoing: 1, ready: 2, completed: 3 };
    const r = projects.slice().sort((a, b) => (order[a.stage] ?? 9) - (order[b.stage] ?? 9) || String(b.date || '').localeCompare(String(a.date || '')));
    $('#results').innerHTML = r.length ? r.map((p) => projectCard(p, site)).join('') : `<div class="empty" style="grid-column:1/-1"><h3>New projects coming soon</h3><p>Ask us about upcoming launches.</p></div>`;
    // Title and description stay as written in projects.html.
  }

  function pageProject({ site, projects }) {
    const p = projects.find((x) => x.id === params.get('id'));
    if (!p) return notFound('project', 'projects.html', 'All projects');
    const imgs = photos(p, plate('project'));
    const loc = place(p, site);
    $('#ph-title').textContent = p.title;
    $('#ph-sub').textContent = [loc, p.developer && `by ${p.developer}`].filter(Boolean).join(' · ');
    const facts = [['Stage', STAGE[p.stage]], ['On offer', p.offering], ['Starting price', p.priceFrom], ['Possession', p.possession], ['Developer', p.developer], ['RERA', p.rera]].filter(([, v]) => v);
    const hl = list(p.highlights), am = list(p.amenities);
    const brochure = src(p.brochure);
    $('#detail-root').innerHTML = `<div class="detail"><div>
        <div class="gallery" id="gallery"></div>
        <div class="facts">${facts.map(([k, v]) => `<div class="fact"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
        ${p.description ? `<div class="block prose"><h2>About the project</h2>${paras(p.description)}</div>` : ''}
        ${hl.length ? `<div class="block"><h2>Highlights</h2><ul class="ticks">${hl.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
        ${am.length ? `<div class="block"><h2>Amenities</h2><ul class="ticks">${am.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
        ${brochure ? `<div class="block"><a class="btn btn--aqua" href="${esc(brochure)}" target="_blank" rel="noopener">${I.doc}Download brochure</a></div>` : ''}
        ${mediaBlocks(p)}
      </div>${enquiryHTML(site, p.title, location.href)}</div>`;
    gallery(imgs, p.title);
    wireShare(p.title);
    actionbar(site, p.title, location.href);
    const name = site.name || 'SA Real Estate';
    const url = `${baseOf(site)}project.html?id=${encodeURIComponent(p.id)}`;
    setMeta(`${p.title} | ${name}`.length <= 60 ? `${p.title} | ${name}` : p.title,
      clip(`${p.title}${loc ? `, ${loc}` : ''}. ${p.offering || ''} ${p.priceFrom || ''}. ${String(p.description || '')}`.replace(/\s+/g, ' ').replace(/ \./g, '.').trim(), 158),
      url, hasPhotos(p) ? absUrl(site, imgs[0]) : '');
    detailLD(site, url, p.title, [
      ['Home', baseOf(site)],
      ['Projects', `${baseOf(site)}projects.html`],
      [p.title, url],
    ]);
  }

  function pageAbout({ site }) {
    const img = src(site.aboutImage) || 'assets/img/plates/project.svg';
    $('#about-root').innerHTML = `<section class="section"><div class="wrap split">
        <div><span class="eyebrow">Who we are</span><h2>${esc(site.name || 'SA Real Estate')}</h2><div class="prose">${paras(site.about)}</div>
          ${statsHTML(site, 'stats--light')}</div>
        <div class="split__media"><img src="${esc(img)}" alt="${src(site.aboutImage) ? esc(site.name || 'SA Real Estate') : ''}" loading="lazy" decoding="async"></div>
      </div></section>${whyHTML()}${quotesHTML(site)}${ctaHTML(site)}`;
    // Title and description stay as written in about.html.
  }

  function pageContact({ site }) {
    const embed = /^https:\/\/www\.google\.com\/maps\/embed\?/.test(String(site.mapEmbed || '')) ? site.mapEmbed : '';
    const items = [
      site.phone && [I.phone, 'Call us', `<a href="tel:${esc(tel(site.phone))}">${esc(site.phone)}</a>`],
      site.whatsapp && [I.wa, 'WhatsApp', `<a href="${esc(wa(site, 'Hi!'))}" target="_blank" rel="noopener">Chat with us</a>`],
      site.email && [I.mail, 'Email', `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`],
      site.address && [I.pin, 'Office', `<span>${esc(site.address)}</span>`],
      site.hours && [I.clock, 'Hours', `<span>${esc(site.hours)}</span>`],
    ].filter(Boolean);
    $('#contact-info').innerHTML = `<ul class="info-list">${items.map(([ic, h, v]) => `<li><span class="ico">${ic}</span><div><b>${h}</b>${v}</div></li>`).join('')}</ul>
      ${embed ? `<div class="map"><iframe src="${esc(embed)}" title="Office location" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>` : ''}`;
    const form = $('#contact-form');
    const about = params.get('about');
    if (about) form.message.value = about;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const d = Object.fromEntries(new FormData(form));
      const text = `Hi ${site.name || ''},\nName: ${d.name}\nPhone: ${d.phone}\nLooking for: ${d.interest}${d.budget ? `\nBudget: ${d.budget}` : ''}${d.message ? `\n\n${d.message}` : ''}`;
      window.open(wa(site, text), '_blank', 'noopener');
    });
    // Title and description stay as written in contact.html.
  }

  const PAGES = { home: pageHome, properties: pageProperties, property: pageProperty, projects: pageProjects, project: pageProject, about: pageAbout, contact: pageContact };

  load.then((data) => {
    renderChrome(data.site);
    if (PAGES[PAGE]) PAGES[PAGE](data);
  }).catch((err) => {
    console.error(err);
    const main = $('main');
    if (main) main.insertAdjacentHTML('afterbegin', '<div class="wrap" style="padding:24px 0"><p class="notice">Could not load listings. Please refresh the page.</p></div>');
  });
})();
