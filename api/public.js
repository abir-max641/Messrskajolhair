// Public JSON API used by the website pages.
//   GET  /api/public?r=products[&q=&category=&featured=1&limit=]
//   GET  /api/public?r=product&slug=
//   GET  /api/public?r=categories | content | gallery | testimonials
//   POST /api/public?r=inquiry
import {
  listProducts, getProductBySlug, relatedProducts, listCategories, getContent, listGallery, listTestimonials, createInquiry,
} from '../lib/store.js';
import { send, fail, clean, readJson, rateLimit, clientIp } from '../lib/util.js';
import { parseInquiry } from '../lib/validate.js';

const CACHE = { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' };

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const r = url.searchParams.get('r') || '';
  try {
    if (req.method === 'POST' && r === 'inquiry') return await inquiry(req, res);
    if (req.method !== 'GET') return fail(res, 405, 'Method not allowed.');

    switch (r) {
      case 'products': {
        const items = await listProducts({
          q: clean(url.searchParams.get('q'), 80),
          category: clean(url.searchParams.get('category'), 80),
          featured: url.searchParams.get('featured') === '1',
          limit: url.searchParams.get('limit') || 100,
        });
        return send(res, 200, { ok: true, items }, CACHE);
      }
      case 'product': {
        const product = await getProductBySlug(clean(url.searchParams.get('slug'), 120));
        if (!product) return fail(res, 404, 'Product not found.');
        const related = await relatedProducts(product);
        return send(res, 200, { ok: true, product, related }, CACHE);
      }
      case 'categories':
        return send(res, 200, { ok: true, items: await listCategories({ onlyUsed: true }) }, CACHE);
      case 'content':
        return send(res, 200, { ok: true, content: await getContent() }, CACHE);
      case 'gallery':
        return send(res, 200, { ok: true, items: await listGallery() }, CACHE);
      case 'testimonials':
        return send(res, 200, { ok: true, items: await listTestimonials({ activeOnly: true }) }, CACHE);
      default:
        return fail(res, 404, 'Unknown request.');
    }
  } catch (e) {
    console.error('[api/public]', r, e);
    return fail(res, e.status || 500, e.status && e.status < 500 ? e.message : 'Server error. Please try again.', e.fields ? { fields: e.fields } : {});
  }
}

async function inquiry(req, res) {
  const ip = clientIp(req);
  if (!rateLimit('inq:' + ip, 6, 60 * 60 * 1000)) return fail(res, 429, 'Too many inquiries from this connection. Please try again later or contact us on WhatsApp.');
  const body = await readJson(req, 50_000);
  // Honeypot: real visitors never fill this hidden field.
  if (clean(body.website, 100)) return send(res, 200, { ok: true });
  const data = parseInquiry(body);
  const id = await createInquiry(data);
  return send(res, 201, { ok: true, id });
}
