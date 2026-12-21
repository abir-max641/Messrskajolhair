// All database queries live here. Every query is parameterised.
import { q } from './db.js';
import { slugify } from './util.js';
import { CONTENT_FIELDS, DEFAULT_CONTENT } from './defaults.js';

const arr = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
};
const iso = (d) => (d instanceof Date ? d.toISOString() : d ? new Date(d).toISOString() : null);
const num = (v) => Number(v ?? 0);

export function mapProduct(r) {
  return {
    id: r.id,
    slug: r.slug,
    code: r.code,
    name: r.name,
    categoryId: r.category_id ?? null,
    category: r.category_name ?? '',
    categorySlug: r.category_slug ?? '',
    description: r.description,
    material: r.material,
    sizes: arr(r.sizes),
    colors: arr(r.colors),
    specs: arr(r.specs),
    customization: r.customization,
    status: r.status,
    featured: !!r.featured,
    active: !!r.active,
    images: arr(r.images),
    sort: num(r.sort),
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}

const escLike = (s) => String(s).replace(/[\\%_]/g, (m) => '\\' + m);
const PRODUCT_SELECT = `SELECT p.*, c.name AS category_name, c.slug AS category_slug
  FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

/* ---------------- products ---------------- */
export async function listProducts({ q: search, category, featured, limit = 100, includeInactive = false } = {}) {
  const where = [];
  const params = [];
  if (!includeInactive) where.push('p.active = true');
  if (featured) where.push('p.featured = true');
  if (category) {
    params.push(category);
    where.push(`c.slug = $${params.length}`);
  }
  if (search) {
    params.push(`%${escLike(search)}%`);
    const n = params.length;
    where.push(`(p.name ILIKE $${n} OR p.code ILIKE $${n} OR p.description ILIKE $${n} OR c.name ILIKE $${n})`);
  }
  params.push(Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500));
  const rows = await q(
    `${PRODUCT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY p.sort ASC, p.created_at DESC, p.id DESC LIMIT $${params.length}`,
    params
  );
  return rows.map(mapProduct);
}

export async function getProductBySlug(slug, { includeInactive = false } = {}) {
  const rows = await q(`${PRODUCT_SELECT} WHERE p.slug = $1 ${includeInactive ? '' : 'AND p.active = true'} LIMIT 1`, [slug]);
  return rows[0] ? mapProduct(rows[0]) : null;
}

export async function getProductById(id) {
  const rows = await q(`${PRODUCT_SELECT} WHERE p.id = $1 LIMIT 1`, [id]);
  return rows[0] ? mapProduct(rows[0]) : null;
}

export async function relatedProducts(product, limit = 4) {
  const rows = await q(
    `${PRODUCT_SELECT} WHERE p.active = true AND p.id <> $1
     ORDER BY (CASE WHEN p.category_id IS NOT NULL AND p.category_id = $2 THEN 0 ELSE 1 END), p.sort ASC, p.created_at DESC
     LIMIT $3`,
    [product.id, product.categoryId, limit]
  );
  return rows.map(mapProduct);
}

async function codeTaken(code, exceptId = 0) {
  const rows = await q('SELECT id FROM products WHERE lower(code) = lower($1) AND id <> $2 LIMIT 1', [code, exceptId]);
  return rows.length > 0;
}

export async function createProduct(p) {
  if (await codeTaken(p.code)) throw Object.assign(new Error('That product code is already used by another product.'), { status: 409 });
  const base = slugify(`${p.name}-${p.code}`);
  for (let i = 0; i < 6; i++) {
    const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      const rows = await q(
        `INSERT INTO products (slug, code, name, category_id, description, material, sizes, colors, specs, customization,
           status, featured, active, images, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14::jsonb,$15) RETURNING id`,
        [slug, p.code, p.name, p.categoryId, p.description, p.material, JSON.stringify(p.sizes), JSON.stringify(p.colors),
         JSON.stringify(p.specs), p.customization, p.status, p.featured, p.active, JSON.stringify(p.images), p.sort]
      );
      return getProductById(rows[0].id);
    } catch (e) {
      if (e?.code === '23505' && /slug/.test(String(e.message || e.detail || ''))) continue;
      throw e;
    }
  }
  throw new Error('Could not create a unique product URL.');
}

export async function updateProduct(id, p) {
  if (await codeTaken(p.code, id)) throw Object.assign(new Error('That product code is already used by another product.'), { status: 409 });
  const rows = await q(
    `UPDATE products SET code=$2, name=$3, category_id=$4, description=$5, material=$6, sizes=$7::jsonb, colors=$8::jsonb,
       specs=$9::jsonb, customization=$10, status=$11, featured=$12, active=$13, images=$14::jsonb, sort=$15, updated_at=now()
     WHERE id=$1 RETURNING id`,
    [id, p.code, p.name, p.categoryId, p.description, p.material, JSON.stringify(p.sizes), JSON.stringify(p.colors),
     JSON.stringify(p.specs), p.customization, p.status, p.featured, p.active, JSON.stringify(p.images), p.sort]
  );
  return rows[0] ? getProductById(rows[0].id) : null;
}

export async function deleteProduct(id) {
  const rows = await q('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}

/* ---------------- categories ---------------- */
const mapCat = (r) => ({ id: r.id, name: r.name, slug: r.slug, sort: num(r.sort), productCount: num(r.product_count) });

export async function listCategories({ onlyUsed = false } = {}) {
  const rows = await q(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id ${onlyUsed ? 'AND p.active = true' : ''}) AS product_count
     FROM categories c ORDER BY c.sort ASC, c.name ASC`
  );
  const list = rows.map(mapCat);
  return onlyUsed ? list.filter((c) => c.productCount > 0) : list;
}

export async function createCategory(name) {
  const exists = await q('SELECT id FROM categories WHERE lower(name) = lower($1) LIMIT 1', [name]);
  if (exists.length) throw Object.assign(new Error('That category already exists.'), { status: 409 });
  let slug = slugify(name);
  const taken = await q('SELECT id FROM categories WHERE slug = $1', [slug]);
  if (taken.length) slug += '-' + Math.random().toString(36).slice(2, 5);
  const rows = await q('INSERT INTO categories (name, slug) VALUES ($1,$2) RETURNING *', [name, slug]);
  return mapCat(rows[0]);
}

export async function renameCategory(id, name) {
  const dup = await q('SELECT id FROM categories WHERE lower(name) = lower($1) AND id <> $2 LIMIT 1', [name, id]);
  if (dup.length) throw Object.assign(new Error('Another category already uses that name.'), { status: 409 });
  const rows = await q('UPDATE categories SET name = $2 WHERE id = $1 RETURNING *', [id, name]);
  return rows[0] ? mapCat(rows[0]) : null;
}

export async function deleteCategory(id) {
  const rows = await q('DELETE FROM categories WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}

/* ---------------- inquiries ---------------- */
const mapInq = (r) => ({
  id: r.id, createdAt: iso(r.created_at), name: r.name, company: r.company, country: r.country, email: r.email,
  whatsapp: r.whatsapp, productType: r.product_type, productCode: r.product_code, quantity: r.quantity,
  customRequirements: r.custom_requirements, message: r.message, status: r.status,
});

export async function createInquiry(i) {
  const rows = await q(
    `INSERT INTO inquiries (name, company, country, email, whatsapp, product_type, product_code, quantity, custom_requirements, message)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [i.name, i.company, i.country, i.email, i.whatsapp, i.productType, i.productCode, i.quantity, i.customRequirements, i.message]
  );
  return rows[0].id;
}

export async function listInquiries({ status, limit = 300 } = {}) {
  const params = [];
  let where = '';
  if (status) {
    params.push(status);
    where = 'WHERE status = $1';
  }
  params.push(limit);
  const rows = await q(`SELECT * FROM inquiries ${where} ORDER BY created_at DESC, id DESC LIMIT $${params.length}`, params);
  return rows.map(mapInq);
}

export async function setInquiryStatus(id, status) {
  const rows = await q('UPDATE inquiries SET status = $2 WHERE id = $1 RETURNING *', [id, status]);
  return rows[0] ? mapInq(rows[0]) : null;
}

export async function deleteInquiry(id) {
  const rows = await q('DELETE FROM inquiries WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}

/* ---------------- gallery ---------------- */
const mapGal = (r) => ({ id: r.id, url: r.url, caption: r.caption, category: r.category, sort: num(r.sort) });

export async function listGallery() {
  const rows = await q('SELECT * FROM gallery ORDER BY sort ASC, id DESC');
  return rows.map(mapGal);
}
export async function addGallery(g) {
  const rows = await q('INSERT INTO gallery (url, caption, category) VALUES ($1,$2,$3) RETURNING *', [g.url, g.caption, g.category]);
  return mapGal(rows[0]);
}
export async function updateGallery(id, g) {
  const rows = await q('UPDATE gallery SET caption=$2, category=$3 WHERE id=$1 RETURNING *', [id, g.caption, g.category]);
  return rows[0] ? mapGal(rows[0]) : null;
}
export async function deleteGallery(id) {
  const rows = await q('DELETE FROM gallery WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}

/* ---------------- testimonials ---------------- */
const mapTes = (r) => ({ id: r.id, name: r.name, company: r.company, country: r.country, text: r.text, active: !!r.active, createdAt: iso(r.created_at) });

export async function listTestimonials({ activeOnly = false } = {}) {
  const rows = await q(`SELECT * FROM testimonials ${activeOnly ? 'WHERE active = true' : ''} ORDER BY created_at DESC, id DESC`);
  return rows.map(mapTes);
}
export async function addTestimonial(t) {
  const rows = await q('INSERT INTO testimonials (name, company, country, text, active) VALUES ($1,$2,$3,$4,$5) RETURNING *', [t.name, t.company, t.country, t.text, t.active]);
  return mapTes(rows[0]);
}
export async function updateTestimonial(id, t) {
  const rows = await q('UPDATE testimonials SET name=$2, company=$3, country=$4, text=$5, active=$6 WHERE id=$1 RETURNING *', [id, t.name, t.company, t.country, t.text, t.active]);
  return rows[0] ? mapTes(rows[0]) : null;
}
export async function deleteTestimonial(id) {
  const rows = await q('DELETE FROM testimonials WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}

/* ---------------- site content ---------------- */
export async function getContent() {
  const rows = await q("SELECT value FROM settings WHERE key = 'content'");
  let stored = rows[0]?.value || {};
  if (typeof stored === 'string') {
    try { stored = JSON.parse(stored); } catch { stored = {}; }
  }
  const out = {};
  for (const f of CONTENT_FIELDS) {
    const s = stored[f.key];
    const d = DEFAULT_CONTENT[f.key] ?? '';
    out[f.key] = typeof s === 'string' && (s !== '' || d === '') ? s : d;
  }
  return out;
}

export async function saveContent(values) {
  await q(
    `INSERT INTO settings (key, value, updated_at) VALUES ('content', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = COALESCE(settings.value, '{}'::jsonb) || EXCLUDED.value, updated_at = now()`,
    [JSON.stringify(values)]
  );
  return getContent();
}

/* ---------------- dashboard ---------------- */
export async function stats() {
  const [p] = await q('SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE active) AS active, COUNT(*) FILTER (WHERE featured AND active) AS featured FROM products');
  const [i] = await q("SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status = 'pending') AS pending, COUNT(*) FILTER (WHERE status = 'contacted') AS contacted, COUNT(*) FILTER (WHERE status = 'completed') AS completed FROM inquiries");
  const [g] = await q('SELECT COUNT(*) AS total FROM gallery');
  const recent = await listInquiries({ limit: 5 });
  return {
    products: { total: num(p.total), active: num(p.active), featured: num(p.featured) },
    inquiries: { total: num(i.total), pending: num(i.pending), contacted: num(i.contacted), completed: num(i.completed) },
    gallery: num(g.total),
    recentInquiries: recent,
  };
}
