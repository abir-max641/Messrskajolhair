// Input validation for admin and public forms. Every function returns clean data or throws an
// Error with status 400 and a message that is safe to show to the user.
import { clean, cleanText, isEmail, isImageUrl } from './util.js';
import { GALLERY_CATEGORIES, INQUIRY_STATUSES, PRODUCT_STATUSES } from './defaults.js';

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

function list(v, maxItems, maxLen) {
  const items = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
  const out = [];
  for (const it of items) {
    const s = clean(it, maxLen);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function parseId(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2_147_483_647) throw bad('Invalid id.');
  return n;
}

export function parseProduct(b = {}) {
  const name = clean(b.name, 140);
  const code = clean(b.code, 40);
  if (!name) throw bad('Product name is required.');
  if (!code) throw bad('Product code / SKU is required.');
  if (!/^[A-Za-z0-9._\-\/ ]+$/.test(code)) throw bad('Product code may only contain letters, numbers, spaces and . _ - /');
  const status = clean(b.status, 20) || 'available';
  if (!PRODUCT_STATUSES.includes(status)) throw bad('Invalid availability status.');

  const specs = [];
  for (const s of Array.isArray(b.specs) ? b.specs : []) {
    const label = clean(s?.label, 80);
    const value = clean(s?.value, 240);
    if (label && value) specs.push({ label, value });
    if (specs.length >= 40) break;
  }
  const images = [];
  for (const u of Array.isArray(b.images) ? b.images : []) {
    if (!isImageUrl(u)) throw bad('One of the image URLs is not valid.');
    if (!images.includes(u)) images.push(u);
    if (images.length >= 12) break;
  }
  let categoryId = null;
  if (b.categoryId !== null && b.categoryId !== undefined && b.categoryId !== '') categoryId = parseId(b.categoryId);

  return {
    name,
    code,
    categoryId,
    description: cleanText(b.description, 4000),
    material: clean(b.material, 200),
    sizes: list(b.sizes, 40, 40),
    colors: list(b.colors, 40, 40),
    specs,
    customization: cleanText(b.customization, 1500),
    status,
    featured: !!b.featured,
    active: b.active === undefined ? true : !!b.active,
    images,
    sort: Number.isInteger(b.sort) ? Math.max(-9999, Math.min(9999, b.sort)) : 0,
  };
}

export function parseInquiry(b = {}) {
  const v = {
    name: clean(b.name, 120),
    company: clean(b.company, 160),
    country: clean(b.country, 80),
    email: clean(b.email, 160),
    whatsapp: clean(b.whatsapp, 40),
    productType: clean(b.productType, 140),
    productCode: clean(b.productCode, 60),
    quantity: clean(b.quantity, 60),
    customRequirements: cleanText(b.customRequirements, 2000),
    message: cleanText(b.message, 3000),
  };
  const errors = {};
  if (!v.name) errors.name = 'Please enter your full name.';
  if (!v.country) errors.country = 'Please enter your country.';
  if (!v.email) errors.email = 'Please enter your email address.';
  else if (!isEmail(v.email)) errors.email = 'Please enter a valid email address.';
  if (v.whatsapp && !/^[0-9+()\-\s]{5,40}$/.test(v.whatsapp)) errors.whatsapp = 'WhatsApp number may only contain digits, spaces, + ( ) -';
  if (!v.productType) errors.productType = 'Please tell us which product you are interested in.';
  if (!v.quantity) errors.quantity = 'Please enter the quantity you need.';
  if (Object.keys(errors).length) throw Object.assign(bad('Please check the highlighted fields.'), { fields: errors });
  return v;
}

export function parseGallery(b = {}, { needUrl = false } = {}) {
  const category = clean(b.category, 40) || 'Factory';
  if (!GALLERY_CATEGORIES.includes(category)) throw bad('Invalid gallery category.');
  const out = { caption: clean(b.caption, 200), category };
  if (needUrl) {
    if (!isImageUrl(b.url)) throw bad('Image URL is not valid.');
    out.url = b.url;
  }
  return out;
}

export function parseTestimonial(b = {}) {
  const name = clean(b.name, 120);
  const text = cleanText(b.text, 1200);
  if (!name) throw bad('Customer name is required.');
  if (!text) throw bad('Testimonial text is required.');
  return { name, company: clean(b.company, 160), country: clean(b.country, 80), text, active: b.active === undefined ? true : !!b.active };
}

export function parseInquiryStatus(v) {
  const s = clean(v, 20);
  if (!INQUIRY_STATUSES.includes(s)) throw bad('Invalid inquiry status.');
  return s;
}

export function parseCategoryName(v) {
  const n = clean(v, 60);
  if (!n) throw bad('Category name is required.');
  return n;
}
