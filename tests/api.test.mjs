// End-to-end API test. Run against a running server: BASE=http://localhost:3111 ADMIN_PASSWORD=... node tests/api.test.mjs
const BASE = process.env.BASE || 'http://localhost:3111';
const PW = process.env.ADMIN_PASSWORD;
let pass = 0, failN = 0, cookie = '';
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  ✔', name); } else { failN++; console.log('  ✘ FAIL:', name, extra); } };
async function call(method, path, { json, raw, headers = {}, auth = true, csrf = true } = {}) {
  const h = { connection: 'close', ...headers };
  if (auth && cookie) h.cookie = cookie;
  if (method !== 'GET' && csrf) h['x-requested-with'] = 'kajol-admin';
  let body;
  if (json !== undefined) { h['content-type'] = 'application/json'; body = JSON.stringify(json); }
  if (raw) body = raw;
  const r = await fetch(BASE + path, { method, headers: h, body, redirect: 'manual' });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const text = await r.text(); let data = {}; try { data = JSON.parse(text); } catch {}
  return { status: r.status, data, text, headers: r.headers };
}
const A = (r) => '/api/admin?r=' + r;
const P = (r) => '/api/public?r=' + r;

console.log('Auth');
let r = await call('GET', A('products'), { auth: false }); ok(r.status === 401, 'admin API without session → 401', r.status);
r = await call('GET', A('me'), { auth: false }); ok(r.data.admin === false, 'me → admin:false when logged out');
r = await call('POST', A('login'), { json: { password: 'wrong' } }); ok(r.status === 401, 'wrong password → 401', r.status);
r = await call('POST', A('login'), { json: { password: PW }, csrf: false }); ok(r.status === 403, 'login without CSRF header → 403', r.status);
r = await call('POST', A('login'), { json: { password: PW } }); ok(r.status === 200 && cookie.startsWith('kh_session='), 'correct password → 200 + cookie', r.status);
ok(/HttpOnly/i.test(r.headers.get('set-cookie')) && /SameSite=Strict/i.test(r.headers.get('set-cookie')), 'cookie is HttpOnly + SameSite=Strict');
r = await call('GET', A('me')); ok(r.data.admin === true, 'me → admin:true with cookie');
const good = cookie; cookie = 'kh_session=' + good.split('=')[1].slice(0, -3) + 'abc';
r = await call('GET', A('products')); ok(r.status === 401, 'tampered cookie → 401', r.status);
cookie = good;
r = await call('POST', A('categories'), { json: { name: 'X' }, csrf: false }); ok(r.status === 403, 'write without CSRF header → 403', r.status);

console.log('Categories');
r = await call('POST', A('categories'), { json: { name: 'Lace Caps' } }); ok(r.status === 201, 'create category', r.status + r.text);
const cat = r.data.category;
r = await call('POST', A('categories'), { json: { name: 'Lace Caps' } }); ok(r.status >= 400 && r.status < 500, 'duplicate category rejected', r.status);
r = await call('PUT', A('categories') + '&id=' + cat.id, { json: { name: 'Lace Caps Renamed' } }); ok(r.status === 200 && r.data.category.name === 'Lace Caps Renamed', 'rename category');
r = await call('POST', A('categories'), { json: { name: 'Mono Caps' } }); const cat2 = r.data.category;

console.log('Products CRUD');
r = await call('POST', A('products'), { json: { name: '', code: '' } }); ok(r.status === 400, 'product without name/code → 400', r.status);
r = await call('POST', A('products'), { json: { name: 'X', code: 'A<b>' } }); ok(r.status === 400, 'bad code characters → 400');
r = await call('POST', A('products'), { json: { name: 'X', code: 'A1', images: ['javascript:alert(1)'] } }); ok(r.status === 400, 'javascript: image URL rejected');
const body = { name: 'Lace Front Cap', code: 'LF-01', categoryId: cat.id, description: 'Soft lace front.\nSecond line.', material: 'Swiss lace', sizes: 'S, M, L', colors: ['Black', 'Brown'], specs: [{ label: 'Density', value: '130%' }], customization: 'Custom sizes', status: 'available', featured: true, active: true, images: ['https://localhost.test/uploads/a.jpg', '/img/cap-lace.jpg'] };
r = await call('POST', A('products'), { json: body }); ok(r.status === 201 && r.data.product.id, 'create product', r.status + r.text);
const p1 = r.data.product;
ok(p1.slug && p1.sizes.length === 3 && p1.images.length === 2 && p1.category === 'Lace Caps Renamed', 'product fields round-trip (slug, sizes, images, category)', JSON.stringify(p1));
r = await call('POST', A('products'), { json: body }); ok(r.status >= 400 && r.status < 500, 'duplicate product code rejected', r.status);
r = await call('POST', A('products'), { json: { ...body, name: 'Mono Cap <script>', code: 'MN-02', categoryId: cat2.id, featured: false, status: 'made_to_order', images: [] } }); ok(r.status === 201, 'create 2nd product'); const p2 = r.data.product;
r = await call('POST', A('products'), { json: { ...body, name: 'Hidden Cap', code: 'HD-03', active: false } }); const p3 = r.data.product; ok(r.status === 201, 'create inactive product');
r = await call('PUT', A('products') + '&id=' + p1.id, { json: { ...body, name: 'Lace Front Cap v2' } }); ok(r.status === 200 && r.data.product.name === 'Lace Front Cap v2', 'update product');
r = await call('GET', A('products')); ok(r.data.items.length === 3, 'admin list includes inactive (3)', r.data.items?.length);

console.log('Public catalog (real DB data)');
r = await call('GET', P('products'), { auth: false }); ok(r.data.items.length === 2 && !r.data.items.some((x) => x.code === 'HD-03'), 'public list hides inactive products', JSON.stringify(r.data.items?.map(x=>x.code)));
r = await call('GET', P('products') + '&q=v2', { auth: false }); ok(r.data.items.length === 1 && r.data.items[0].code === 'LF-01', 'search by name');
r = await call('GET', P('products') + '&q=MN-02', { auth: false }); ok(r.data.items.length === 1, 'search by code');
r = await call('GET', P('products') + '&q=%25', { auth: false }); ok(r.data.items.length === 0, 'search wildcard is escaped');
r = await call('GET', P('products') + '&category=' + cat.slug, { auth: false }); ok(r.data.items.length === 1 && r.data.items[0].code === 'LF-01', 'category filter');
r = await call('GET', P('products') + '&featured=1', { auth: false }); ok(r.data.items.length === 1, 'featured filter');
r = await call('GET', P('categories'), { auth: false }); ok(r.data.items.length === 2, 'categories list');
r = await call('GET', P('product') + '&slug=' + p1.slug, { auth: false }); ok(r.data.product?.code === 'LF-01', 'single product by slug');
r = await call('GET', P('product') + '&slug=nope', { auth: false }); ok(r.status === 404, 'unknown slug → 404');
r = await call('GET', P('products') + "&q=' OR 1=1 --", { auth: false }); ok(r.status === 200 && r.data.items.length === 0, 'SQL injection attempt is harmless');

console.log('Product pages / SEO');
r = await call('GET', '/product/' + p1.slug, { auth: false }); ok(r.status === 200 && r.text.includes('Lace Front Cap v2') && r.text.includes('application/ld+json') && r.text.includes('rel="canonical"'), 'SSR product page (title, JSON-LD, canonical)');
ok(r.text.includes('LF-01') && r.text.includes('Swiss lace') && r.text.includes('Density') && r.text.includes('wa.me/'), 'product page shows code, material, specs, WhatsApp link');
r = await call('GET', '/product/' + p2.slug, { auth: false }); ok(r.status === 200 && !r.text.includes('<script>alert') && !/<script>\s*$/.test(r.text) && r.text.includes('Mono Cap &lt;script&gt;'), 'product name is HTML-escaped (no XSS)');
r = await call('GET', '/product/does-not-exist', { auth: false }); ok(r.status === 404 && /noindex/.test(r.text), 'missing product page → 404 noindex');
r = await call('GET', '/product/' + p3.slug, { auth: false }); ok(r.status === 404, 'inactive product page → 404');
r = await call('GET', '/sitemap.xml', { auth: false }); ok(r.text.includes('/product/' + p1.slug) && !r.text.includes(p3.slug) && r.text.includes('<urlset'), 'sitemap lists active products only');

console.log('Upload');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
r = await call('POST', A('upload') + '&name=My%20Photo.png', { raw: png }); ok(r.status === 201 && /^https:\/\//.test(r.data.url), 'valid PNG upload → blob URL', r.status + r.text);
r = await call('POST', A('upload') + '&name=x.png', { raw: Buffer.from('<html>not an image</html>') }); ok(r.status === 400, 'non-image upload rejected');
r = await call('POST', A('upload') + '&name=x.png', { raw: Buffer.alloc(4.6 * 1024 * 1024, 1) }); ok(r.status === 413 || r.status === 400, 'oversize upload rejected', r.status);
r = await call('POST', A('upload') + '&name=x.png', { raw: png, auth: false }); ok(r.status === 401, 'upload without session → 401');

console.log('Inquiries');
const inq = { name: 'John Buyer', company: 'ACME', country: 'USA', email: 'john@example.com', whatsapp: '+15551234567', productType: 'Lace Front Cap v2', productCode: 'LF-01', quantity: '200 pcs', customRequirements: 'Brown', message: 'Hi' };
r = await call('POST', P('inquiry'), { json: { ...inq, email: 'bad' }, auth: false }); ok(r.status === 400 && r.data.fields?.email, 'invalid email → 400 with field error', r.text);
r = await call('POST', P('inquiry'), { json: { name: '' }, auth: false }); ok(r.status === 400 && Object.keys(r.data.fields || {}).length >= 4, 'missing required fields → 400', r.text);
r = await call('POST', P('inquiry'), { json: inq, auth: false }); ok(r.status === 201 && r.data.ok, 'valid inquiry saved', r.status + r.text);
r = await call('POST', P('inquiry'), { json: { ...inq, website: 'http://spam' }, auth: false }); ok(r.status === 200, 'honeypot returns 200 silently');
r = await call('GET', A('inquiries')); ok(r.data.items.length === 1 && r.data.items[0].name === 'John Buyer' && r.data.items[0].status === 'pending', 'admin sees exactly 1 inquiry (honeypot not stored), status pending', r.data.items?.length);
const iid = r.data.items[0].id;
for (const s of ['contacted', 'completed', 'pending']) { r = await call('PUT', A('inquiries') + '&id=' + iid, { json: { status: s } }); ok(r.status === 200 && r.data.inquiry.status === s, 'set inquiry ' + s); }
r = await call('PUT', A('inquiries') + '&id=' + iid, { json: { status: 'bogus' } }); ok(r.status === 400, 'invalid status rejected');
r = await call('GET', A('inquiries') + '&status=pending'); ok(r.data.items.length === 1, 'filter inquiries by status');
r = await call('GET', A('stats')); ok(r.data.products.total === 3 && r.data.products.active === 2 && r.data.inquiries.total === 1 && r.data.recentInquiries.length === 1, 'dashboard stats correct', JSON.stringify(r.data));
r = await call('DELETE', A('inquiries') + '&id=' + iid); ok(r.status === 200, 'delete inquiry');
r = await call('GET', A('inquiries')); ok(r.data.items.length === 0, 'inquiry gone');

console.log('Rate limit (inquiry spam)');
let last; for (let i = 0; i < 8; i++) last = await call('POST', P('inquiry'), { json: inq, auth: false }); ok(last.status === 429, 'inquiry flood → 429', last.status);

console.log('Gallery / testimonials / content');
r = await call('POST', A('gallery'), { json: { url: 'https://localhost.test/uploads/g.jpg', caption: 'Floor', category: 'Factory' } }); ok(r.status === 201, 'add gallery photo'); const g = r.data.item;
r = await call('POST', A('gallery'), { json: { url: 'https://x/y.jpg', category: 'Nope' } }); ok(r.status === 400, 'bad gallery category rejected');
r = await call('GET', P('gallery'), { auth: false }); ok(r.data.items.length === 1, 'public gallery');
r = await call('DELETE', A('gallery') + '&id=' + g.id); ok(r.status === 200, 'delete gallery photo');
r = await call('GET', P('testimonials'), { auth: false }); ok(r.data.items.length === 0, 'no testimonials by default (none invented)');
r = await call('POST', A('testimonials'), { json: { name: 'Real Buyer', text: 'Good.' } }); ok(r.status === 201, 'add testimonial'); const t = r.data.item;
r = await call('GET', P('testimonials'), { auth: false }); ok(r.data.items.length === 1, 'active testimonial public');
r = await call('DELETE', A('testimonials') + '&id=' + t.id); ok(r.status === 200, 'delete testimonial');
r = await call('GET', P('content'), { auth: false }); ok(r.data.content.email === '' && r.data.content.address === '' && r.data.content.phone === '+8801713581569', 'default content: only supplied contact details, no invented email/address');
r = await call('PUT', A('content'), { json: { heroTitle: 'New Title', email: 'info@example.com', whatsapp: '+880 1713-581569' } }); ok(r.status === 200 && r.data.content.heroTitle === 'New Title' && r.data.content.whatsapp === '8801713581569', 'save content (whatsapp normalised)');
r = await call('PUT', A('content'), { json: { email: 'nope' } }); ok(r.status === 400, 'invalid email in content rejected');
r = await call('PUT', A('content'), { json: { mapUrl: 'https://evil.example/x' } }); ok(r.status === 400, 'non-Google map URL rejected');
r = await call('PUT', A('content'), { json: { mapUrl: 'https://www.google.com/maps/embed?pb=!1m18' } }); ok(r.status === 200, 'Google embed URL accepted');
r = await call('GET', P('content'), { auth: false }); ok(r.data.content.heroTitle === 'New Title', 'public content reflects admin change');

console.log('Delete');
r = await call('DELETE', A('categories') + '&id=' + cat.id); ok(r.status === 200, 'delete category');
r = await call('GET', P('product') + '&slug=' + p1.slug, { auth: false }); ok(r.data.product && r.data.product.category === '', 'product survives category deletion (uncategorised)');
for (const p of [p1, p2, p3]) { r = await call('DELETE', A('products') + '&id=' + p.id); ok(r.status === 200, 'delete product ' + p.code); }
r = await call('GET', P('products'), { auth: false }); ok(r.data.items.length === 0, 'catalog empty again (real empty state)');
r = await call('POST', A('logout')); ok(r.status === 200, 'logout');

console.log('Login rate limit');
let lr; for (let i = 0; i < 10; i++) lr = await call('POST', A('login'), { json: { password: 'bad' + i }, auth: false }); ok(lr.status === 429, 'login brute force → 429', lr.status);

console.log(`\n${pass} passed, ${failN} failed`); process.exit(failN ? 1 : 0);
