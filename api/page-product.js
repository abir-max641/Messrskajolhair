// Server-rendered product page (/product/<slug>) so search engines and link previews see real content.
import { getProductBySlug, relatedProducts, getContent } from '../lib/store.js';
import { escapeHtml as e, siteUrl, clean } from '../lib/util.js';
import { headTags, page, ICONS, waHref } from '../lib/layout.js';
import { DEFAULT_CONTENT } from '../lib/defaults.js';

const STATUS = { available: 'Available', made_to_order: 'Made to order', unavailable: 'Currently unavailable' };

const paragraphs = (text) =>
  String(text || '')
    .split(/\n{1,}/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<p>${e(s)}</p>`)
    .join('');

export function cardHtml(p) {
  const img = p.images[0]
    ? `<img src="${e(p.images[0])}" alt="${e(p.name)}" loading="lazy" width="640" height="480">`
    : `<div class="card-noimg"><img src="/img/emblem.png" alt="" width="64" height="64"><span>Photo coming soon</span></div>`;
  return `<article class="card product-card">
  <a class="card-media" href="/product/${e(p.slug)}" aria-label="${e(p.name)}">${img}<span class="badge badge-${e(p.status)}">${e(STATUS[p.status] || p.status)}</span></a>
  <div class="card-body">
    <p class="card-meta">${e(p.category || 'Hair caps')} · ${e(p.code)}</p>
    <h3><a href="/product/${e(p.slug)}">${e(p.name)}</a></h3>
    <a class="link-arrow" href="/product/${e(p.slug)}">View details ${ICONS.arrow}</a>
  </div>
</article>`;
}

function chips(items) {
  return items.length ? `<ul class="chip-list">${items.map((i) => `<li>${e(i)}</li>`).join('')}</ul>` : '<p class="muted">Ask us for available options.</p>';
}

function notFound(site, content) {
  const body = `<section class="section"><div class="container narrow center">
  <h1>Product not found</h1>
  <p>This product is not available or the link is outdated.</p>
  <p><a class="btn btn-primary" href="/products">Browse all products</a></p>
</div></section>`;
  return page({
    head: headTags({ title: 'Product not found | Messrs Kajol Hair', description: 'This product page could not be found.', path: '/products', site, noindex: true, content }),
    active: 'products', body, pageKey: 'product-missing', content,
  });
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const slug = clean(url.searchParams.get('slug'), 120);
  const site = siteUrl(req);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    const [product, content] = await Promise.all([getProductBySlug(slug), getContent()]);
    if (!product) {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'public, s-maxage=30');
      return res.end(notFound(site, content));
    }
    const related = await relatedProducts(product, 4);
    const desc = (product.description || `${product.name} (${product.code}) by Messrs Kajol Hair – hair cap manufacturer.`).replace(/\s+/g, ' ').slice(0, 155);
    const title = `${product.name} (${product.code}) | Messrs Kajol Hair`;
    const path = `/product/${product.slug}`;
    const absImg = (u) => (/^https?:\/\//.test(u) ? u : site + u);
    const quote = `/contact?product=${encodeURIComponent(product.code)}&name=${encodeURIComponent(product.name)}#inquiry`;
    const waText = `Hello Messrs Kajol Hair, I am interested in: ${product.name} (Code: ${product.code}). Quantity: `;

    const gallery = product.images.length
      ? `<button class="pd-main" type="button" data-lightbox aria-label="Zoom image"><img id="pd-main-img" src="${e(product.images[0])}" alt="${e(product.name)}" width="800" height="600"></button>
         ${product.images.length > 1 ? `<div class="pd-thumbs" role="list">${product.images
           .map((u, i) => `<button type="button" class="pd-thumb${i === 0 ? ' is-active' : ''}" data-full="${e(u)}" aria-label="Show image ${i + 1}"><img src="${e(u)}" alt="" loading="lazy" width="120" height="90"></button>`)
           .join('')}</div>` : ''}`
      : `<div class="pd-main pd-noimg"><img src="/img/emblem.png" alt="" width="96" height="96"><span>Photo coming soon</span></div>`;

    const specRows = product.specs.length
      ? `<h2 class="pd-h">Specifications</h2><table class="spec-table"><tbody>${product.specs.map((s) => `<tr><th scope="row">${e(s.label)}</th><td>${e(s.value)}</td></tr>`).join('')}</tbody></table>`
      : '';

    const body = `<div class="container"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/products">Products</a><span>/</span><span aria-current="page">${e(product.name)}</span></nav></div>
<section class="section section-tight"><div class="container pd">
  <div class="pd-gallery" data-gallery>${gallery}</div>
  <div class="pd-info">
    <span class="badge badge-${e(product.status)}">${e(STATUS[product.status] || product.status)}</span>
    <h1>${e(product.name)}</h1>
    <p class="pd-code">Product code: <strong>${e(product.code)}</strong>${product.category ? ` · Category: <strong>${e(product.category)}</strong>` : ''}</p>
    <div class="pd-desc">${paragraphs(product.description) || '<p class="muted">Contact us for details about this product.</p>'}</div>
    <dl class="pd-facts">
      <div><dt>Material</dt><dd>${product.material ? e(product.material) : '<span class="muted">Ask us for details</span>'}</dd></div>
      <div><dt>Available sizes</dt><dd>${chips(product.sizes)}</dd></div>
      <div><dt>Available colors</dt><dd>${chips(product.colors)}</dd></div>
      <div><dt>Customization options</dt><dd>${product.customization ? paragraphs(product.customization) : '<span class="muted">Contact us to discuss custom requirements.</span>'}</dd></div>
    </dl>
    ${specRows}
    <div class="pd-actions">
      <a class="btn btn-primary" href="${e(quote)}">Request a Quote</a>
      <a class="btn btn-wa" data-c-wa data-wa-text="${e(waText)}" href="${e(waHref(content, waText))}" target="_blank" rel="noopener"${content.whatsapp ? '' : ' hidden'}>${ICONS.wa} WhatsApp Inquiry</a>
    </div>
  </div>
</div></section>
${related.length ? `<section class="section section-alt"><div class="container"><div class="section-head"><h2>Related products</h2></div><div class="grid grid-4">${related.map(cardHtml).join('')}</div></div></section>` : ''}`;

    const jsonld = [
      {
        '@context': 'https://schema.org', '@type': 'Product', name: product.name, sku: product.code,
        description: product.description || undefined, category: product.category || undefined,
        image: product.images.length ? product.images.map(absImg) : undefined,
        brand: { '@type': 'Brand', name: 'Messrs Kajol Hair' },
        material: product.material || undefined,
        url: site + path,
      },
      {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: site + '/' },
          { '@type': 'ListItem', position: 2, name: 'Products', item: site + '/products' },
          { '@type': 'ListItem', position: 3, name: product.name, item: site + path },
        ],
      },
    ];

    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
    return res.end(page({
      head: headTags({ title, description: desc, path, image: product.images[0] || '/img/logo-full.png', type: 'product', jsonld, site, content }),
      active: 'products', body, pageKey: 'product', content,
    }));
  } catch (err) {
    console.error('[page-product]', err);
    res.statusCode = 500;
    res.setHeader('Cache-Control', 'no-store');
    return res.end(page({
      head: headTags({ title: 'Something went wrong | Messrs Kajol Hair', description: 'The product could not be loaded.', path: '/products', site, noindex: true }),
      active: 'products',
      body: `<section class="section"><div class="container narrow center"><h1>We could not load this product</h1><p>Please refresh the page or try again in a few minutes. You can also contact us on WhatsApp.</p><p><a class="btn btn-primary" href="/products">Back to products</a></p></div></section>`,
      pageKey: 'error', content: DEFAULT_CONTENT,
    }));
  }
}
