// /sitemap.xml – static pages plus every active product.
import { listProducts } from '../lib/store.js';
import { escapeHtml as e, siteUrl } from '../lib/util.js';

const PAGES = ['/', '/products', '/about', '/factory', '/contact'];

export default async function handler(req, res) {
  const site = siteUrl(req);
  let products = [];
  try {
    products = await listProducts({ limit: 500 });
  } catch (err) {
    console.error('[sitemap] products unavailable', err);
  }
  const urls = [
    ...PAGES.map((p) => `<url><loc>${e(site + p)}</loc></url>`),
    ...products.map((p) => `<url><loc>${e(`${site}/product/${p.slug}`)}</loc>${p.updatedAt ? `<lastmod>${p.updatedAt.slice(0, 10)}</lastmod>` : ''}</url>`),
  ];
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
}
