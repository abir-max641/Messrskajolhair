// Admin JSON API. Every route except login requires a valid signed session cookie, checked on the server.
//   POST /api/admin?r=login | logout        GET /api/admin?r=me | stats
//   products | categories | inquiries | gallery | testimonials | content : GET, POST, PUT?id=, DELETE?id=
//   POST /api/admin?r=upload&name=photo.jpg  (raw image bytes)
import { put } from '@vercel/blob';
import * as store from '../lib/store.js';
import { send, fail, readJson, readBody, rateLimit, clientIp, clean, cleanText } from '../lib/util.js';
import { passwordOk, setSessionCookie, clearSessionCookie, isAdmin, requireAdmin, csrfOk } from '../lib/auth.js';
import {
  parseId, parseProduct, parseGallery, parseTestimonial, parseInquiryStatus, parseCategoryName,
} from '../lib/validate.js';
import { CONTENT_FIELDS, GALLERY_CATEGORIES, PRODUCT_STATUSES, INQUIRY_STATUSES, DEFAULT_CONTENT } from '../lib/defaults.js';

const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel functions accept bodies up to ~4.5 MB

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const r = url.searchParams.get('r') || '';
  const idParam = url.searchParams.get('id');
  try {
    if (r === 'login' && req.method === 'POST') return await login(req, res);
    if (r === 'me') return send(res, 200, { ok: true, admin: isAdmin(req) });
    if (r === 'logout' && req.method === 'POST') {
      if (!csrfOk(req)) return fail(res, 403, 'Blocked: invalid request origin.');
      clearSessionCookie(req, res);
      return send(res, 200, { ok: true });
    }
    if (!requireAdmin(req, res)) return;

    switch (r) {
      case 'stats':
        return send(res, 200, { ok: true, ...(await store.stats()) });
      case 'meta':
        return send(res, 200, { ok: true, statuses: PRODUCT_STATUSES, inquiryStatuses: INQUIRY_STATUSES, galleryCategories: GALLERY_CATEGORIES });
      case 'products':
        return await products(req, res, idParam);
      case 'categories':
        return await categories(req, res, idParam);
      case 'inquiries':
        return await inquiries(req, res, idParam, url);
      case 'gallery':
        return await gallery(req, res, idParam);
      case 'testimonials':
        return await testimonials(req, res, idParam);
      case 'content':
        return await content(req, res);
      case 'upload':
        return await upload(req, res, url);
      default:
        return fail(res, 404, 'Unknown request.');
    }
  } catch (e) {
    console.error('[api/admin]', r, e);
    const status = e.status || (e.code === '23503' ? 400 : 500);
    const msg = e.code === '23503' ? 'A related item does not exist (for example the selected category).' : status < 500 ? e.message : e.message?.includes('configured') ? e.message : 'Server error.';
    return fail(res, status, msg);
  }
}

async function login(req, res) {
  const ip = clientIp(req);
  if (!rateLimit('login:' + ip, 8, 15 * 60 * 1000)) return fail(res, 429, 'Too many attempts. Please wait 15 minutes.');
  if (!csrfOk(req)) return fail(res, 403, 'Blocked: invalid request origin.');
  const body = await readJson(req, 5_000);
  if (!passwordOk(String(body.password ?? ''))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return fail(res, 401, 'Wrong password.');
  }
  setSessionCookie(req, res);
  return send(res, 200, { ok: true });
}

async function products(req, res, idParam) {
  if (req.method === 'GET') {
    if (idParam) {
      const p = await store.getProductById(parseId(idParam));
      return p ? send(res, 200, { ok: true, product: p }) : fail(res, 404, 'Product not found.');
    }
    return send(res, 200, { ok: true, items: await store.listProducts({ includeInactive: true, limit: 500 }) });
  }
  if (req.method === 'POST') {
    const p = await store.createProduct(parseProduct(await readJson(req)));
    return send(res, 201, { ok: true, product: p });
  }
  if (req.method === 'PUT') {
    const p = await store.updateProduct(parseId(idParam), parseProduct(await readJson(req)));
    return p ? send(res, 200, { ok: true, product: p }) : fail(res, 404, 'Product not found.');
  }
  if (req.method === 'DELETE') {
    return (await store.deleteProduct(parseId(idParam))) ? send(res, 200, { ok: true }) : fail(res, 404, 'Product not found.');
  }
  return fail(res, 405, 'Method not allowed.');
}

async function categories(req, res, idParam) {
  if (req.method === 'GET') return send(res, 200, { ok: true, items: await store.listCategories() });
  if (req.method === 'POST') {
    const c = await store.createCategory(parseCategoryName((await readJson(req)).name));
    return send(res, 201, { ok: true, category: c });
  }
  if (req.method === 'PUT') {
    const c = await store.renameCategory(parseId(idParam), parseCategoryName((await readJson(req)).name));
    return c ? send(res, 200, { ok: true, category: c }) : fail(res, 404, 'Category not found.');
  }
  if (req.method === 'DELETE') {
    return (await store.deleteCategory(parseId(idParam))) ? send(res, 200, { ok: true }) : fail(res, 404, 'Category not found.');
  }
  return fail(res, 405, 'Method not allowed.');
}

async function inquiries(req, res, idParam, url) {
  if (req.method === 'GET') {
    const status = clean(url.searchParams.get('status'), 20);
    if (status) parseInquiryStatus(status);
    return send(res, 200, { ok: true, items: await store.listInquiries({ status: status || undefined }) });
  }
  if (req.method === 'PUT') {
    const inq = await store.setInquiryStatus(parseId(idParam), parseInquiryStatus((await readJson(req)).status));
    return inq ? send(res, 200, { ok: true, inquiry: inq }) : fail(res, 404, 'Inquiry not found.');
  }
  if (req.method === 'DELETE') {
    return (await store.deleteInquiry(parseId(idParam))) ? send(res, 200, { ok: true }) : fail(res, 404, 'Inquiry not found.');
  }
  return fail(res, 405, 'Method not allowed.');
}

async function gallery(req, res, idParam) {
  if (req.method === 'GET') return send(res, 200, { ok: true, items: await store.listGallery() });
  if (req.method === 'POST') {
    const g = await store.addGallery(parseGallery(await readJson(req), { needUrl: true }));
    return send(res, 201, { ok: true, item: g });
  }
  if (req.method === 'PUT') {
    const g = await store.updateGallery(parseId(idParam), parseGallery(await readJson(req)));
    return g ? send(res, 200, { ok: true, item: g }) : fail(res, 404, 'Image not found.');
  }
  if (req.method === 'DELETE') {
    return (await store.deleteGallery(parseId(idParam))) ? send(res, 200, { ok: true }) : fail(res, 404, 'Image not found.');
  }
  return fail(res, 405, 'Method not allowed.');
}

async function testimonials(req, res, idParam) {
  if (req.method === 'GET') return send(res, 200, { ok: true, items: await store.listTestimonials() });
  if (req.method === 'POST') {
    const t = await store.addTestimonial(parseTestimonial(await readJson(req)));
    return send(res, 201, { ok: true, item: t });
  }
  if (req.method === 'PUT') {
    const t = await store.updateTestimonial(parseId(idParam), parseTestimonial(await readJson(req)));
    return t ? send(res, 200, { ok: true, item: t }) : fail(res, 404, 'Testimonial not found.');
  }
  if (req.method === 'DELETE') {
    return (await store.deleteTestimonial(parseId(idParam))) ? send(res, 200, { ok: true }) : fail(res, 404, 'Testimonial not found.');
  }
  return fail(res, 405, 'Method not allowed.');
}

async function content(req, res) {
  if (req.method === 'GET') return send(res, 200, { ok: true, content: await store.getContent(), fields: CONTENT_FIELDS, defaults: DEFAULT_CONTENT });
  if (req.method === 'PUT') {
    const body = await readJson(req, 100_000);
    const values = {};
    for (const f of CONTENT_FIELDS) {
      if (typeof body[f.key] !== 'string') continue;
      let v = f.type === 'textarea' ? cleanText(body[f.key], f.max) : clean(body[f.key], f.max);
      if (f.key === 'whatsapp') v = v.replace(/\D/g, '');
      if (f.key === 'email' && v && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(v)) return fail(res, 400, 'Email address is not valid.');
      if (f.key === 'mapUrl' && v && !/^https:\/\/www\.google\.com\/maps\/embed\?[^\s"'<>]+$/.test(v)) {
        return fail(res, 400, 'Map URL must be a Google Maps embed link that starts with https://www.google.com/maps/embed?');
      }
      values[f.key] = v;
    }
    return send(res, 200, { ok: true, content: await store.saveContent(values) });
  }
  return fail(res, 405, 'Method not allowed.');
}

function sniffImage(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: 'image/png', ext: 'png' };
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

async function upload(req, res, url) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  if (!process.env.BLOB_READ_WRITE_TOKEN) return fail(res, 500, 'Image storage is not configured (BLOB_READ_WRITE_TOKEN is missing).');
  let buf;
  try {
    buf = await readBody(req, MAX_UPLOAD);
  } catch (e) {
    return fail(res, e.status || 400, e.status === 413 ? 'Image is too large (max 4 MB).' : 'Could not read the image.');
  }
  const kind = sniffImage(buf);
  if (!kind) return fail(res, 400, 'Only JPEG, PNG or WebP images are allowed.');
  const base = clean(url.searchParams.get('name'), 80).replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'photo';
  const blob = await put(`uploads/${base}.${kind.ext}`, buf, { access: 'public', contentType: kind.type, addRandomSuffix: true });
  return send(res, 201, { ok: true, url: blob.url });
}
