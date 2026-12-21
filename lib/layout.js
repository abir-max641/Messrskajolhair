// Shared page shell (head, header, footer). Used by scripts/build-pages.mjs for the static pages
// and by api/page-product.js for the server-rendered product pages, so both stay identical.
import { escapeHtml as e } from './util.js';
import { DEFAULT_CONTENT } from './defaults.js';

export const ICONS = {
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.66.15-.2.3-.76.96-.93 1.16-.17.2-.34.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.6.13-.13.3-.34.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.66-1.6-.9-2.18-.24-.57-.48-.5-.66-.5h-.56c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.7.3 1.26.48 1.7.62.72.23 1.37.2 1.88.12.57-.08 1.75-.72 2-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35zM12 2a10 10 0 0 0-8.6 15.1L2 22l5.04-1.32A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3 .78.8-2.92-.2-.31A8.2 8.2 0 1 1 12 20.2z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
};

const NAV = [
  ['/', 'Home', 'home'],
  ['/products', 'Products', 'products'],
  ['/about', 'About Us', 'about'],
  ['/factory', 'Factory & Gallery', 'factory'],
  ['/contact', 'Contact', 'contact'],
];

const waHref = (c, text = 'Hello Messrs Kajol Hair, I would like to make an inquiry.') =>
  c.whatsapp ? `https://wa.me/${c.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : '#';

export function headTags({ title, description, path = '/', image = '/img/logo-full.png', type = 'website', jsonld = [], noindex = false, site, content = DEFAULT_CONTENT }) {
  const url = site + path;
  const img = /^https?:\/\//.test(image) ? image : site + image;
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Messrs Kajol Hair',
    url: site + '/',
    logo: site + '/img/logo-full.png',
    description: 'Hair cap manufacturer supplying domestic and international buyers.',
  };
  if (content.phone) org.telephone = content.phone;
  if (content.email) org.email = content.email;
  if (content.address) org.address = { '@type': 'PostalAddress', streetAddress: content.address };
  const ld = [org, ...jsonld].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<link rel="canonical" href="${e(url)}">
<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow'}">
<meta name="theme-color" content="#14264b">
<meta property="og:site_name" content="Messrs Kajol Hair">
<meta property="og:type" content="${e(type)}">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(img)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/img/favicon.png">
<link rel="stylesheet" href="/css/site.css">
${ld}`;
}

export function header(active = '') {
  const links = NAV.map(([href, label, key]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${e(label)}</a>`).join('');
  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container nav-wrap">
    <a class="brand" href="/" aria-label="Messrs Kajol Hair – home">
      <img src="/img/emblem.png" alt="" width="44" height="44">
      <span class="brand-text"><small>Messrs</small><strong>Kajol Hair</strong></span>
    </a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Open menu"><span></span></button>
    <nav id="site-nav" class="site-nav" aria-label="Main">
      ${links}
      <a class="btn btn-primary btn-sm nav-cta" href="/contact">Request a Quote</a>
    </nav>
  </div>
</header>`;
}

export function footer(c = DEFAULT_CONTENT) {
  const row = (key, icon, inner, show) => `<li data-c-row="${key}"${show ? '' : ' hidden'}>${icon}<span>${inner}</span></li>`;
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div>
      <a class="brand brand-light" href="/"><img src="/img/emblem.png" alt="" width="44" height="44"><span class="brand-text"><small>Messrs</small><strong>Kajol Hair</strong></span></a>
      <p class="footer-about">Hair cap manufacturer for domestic and international buyers. Retail-ready caps, wholesale supply and customized orders.</p>
    </div>
    <div>
      <h2 class="footer-h">Explore</h2>
      <ul class="footer-links">
        <li><a href="/products">Products</a></li><li><a href="/about">About Us</a></li><li><a href="/factory">Factory &amp; Gallery</a></li><li><a href="/contact">Contact &amp; Inquiry</a></li>
      </ul>
    </div>
    <div>
      <h2 class="footer-h">Contact</h2>
      <ul class="footer-contact">
        ${row('phone', ICONS.phone, `<a data-c-tel href="tel:${e((c.phone || '').replace(/[^+\d]/g, ''))}"><span data-c="phone">${e(c.phone)}</span></a>`, !!c.phone)}
        ${row('whatsapp', ICONS.wa, `<a data-c-wa href="${e(waHref(c))}" target="_blank" rel="noopener">WhatsApp <span data-c="whatsappDisplay">${e(c.whatsapp ? '+' + c.whatsapp : '')}</span></a>`, !!c.whatsapp)}
        ${row('email', ICONS.mail, `<a data-c-mail href="mailto:${e(c.email)}"><span data-c="email">${e(c.email)}</span></a>`, !!c.email)}
        ${row('address', ICONS.pin, `<span data-c="address">${e(c.address)}</span>`, !!c.address)}
      </ul>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>© <span data-year>${new Date().getFullYear()}</span> Messrs Kajol Hair. All rights reserved.</span>
  </div>
</footer>
<a class="wa-float" data-c-wa href="${e(waHref(c))}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp"${c.whatsapp ? '' : ' hidden'}>${ICONS.wa}</a>`;
}

export function page({ head, active, body, pageKey, content = DEFAULT_CONTENT }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
${head}
</head>
<body data-page="${e(pageKey)}">
${header(active)}
<main id="main">
${body}
</main>
${footer(content)}
<script src="/js/site.js" defer></script>
</body>
</html>
`;
}

export { waHref };
