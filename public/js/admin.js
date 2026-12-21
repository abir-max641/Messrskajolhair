(function () {
  'use strict';
  var app = document.getElementById('app');
  var meta = { statuses: ['available', 'made_to_order', 'unavailable'], inquiryStatuses: ['pending', 'contacted', 'completed'], galleryCategories: [] };
  var SL = { available: 'Available', made_to_order: 'Made to order', unavailable: 'Unavailable' };
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c != null && c !== false) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function call(method, route, opts) {
    opts = opts || {};
    var qs = new URLSearchParams(Object.assign({ r: route }, opts.params || {}));
    var headers = { Accept: 'application/json' };
    var init = { method: method, headers: headers, credentials: 'same-origin' };
    if (method !== 'GET') headers['X-Requested-With'] = 'kajol-admin';
    if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
    if (opts.raw) init.body = opts.raw;
    return fetch('/api/admin?' + qs, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (res.status === 401 && route !== 'login') { showLogin(); throw new Error('Session expired. Please log in again.'); }
        if (!res.ok || d.ok === false) throw new Error(d.error || 'Request failed (' + res.status + ')');
        return d;
      });
    });
  }
  function date(s) { try { return new Date(s).toLocaleString(); } catch (e) { return s; } }
  function flash(host, text, err) { var m = h('div', { class: 'msg' + (err ? ' err' : ''), role: 'status', text: text }); host.prepend(m); setTimeout(function () { m.remove(); }, 6000); }

  /* ---------- login ---------- */
  function showLogin(note) {
    app.textContent = '';
    var pw = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password', required: true });
    var msg = h('p', { class: 'msg err', hidden: !note, text: note || '' });
    var btn = h('button', { class: 'btn', type: 'submit', text: 'Log in' });
    var form = h('form', { class: 'login' }, [h('img', { src: '/img/emblem.png', alt: '' }), h('h1', { text: 'Admin login' }), msg,
      h('div', { class: 'field' }, [h('label', { for: 'pw', text: 'Password' }), pw]), btn]);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); btn.disabled = true; msg.hidden = true;
      call('POST', 'login', { json: { password: pw.value } }).then(start).catch(function (er) { msg.textContent = er.message; msg.hidden = false; btn.disabled = false; });
    });
    app.appendChild(form); pw.focus();
  }

  /* ---------- shell ---------- */
  var TABS = [['dashboard', 'Dashboard'], ['products', 'Products'], ['categories', 'Categories'], ['inquiries', 'Inquiries'], ['gallery', 'Gallery'], ['testimonials', 'Testimonials'], ['content', 'Site content']];
  var host;
  function start() {
    call('GET', 'meta').then(function (m) { meta = m; shell(); }).catch(function (e) { showLogin(e.message); });
  }
  function shell() {
    app.textContent = '';
    var tabs = h('div', { class: 'tabs', role: 'tablist' });
    host = h('main');
    TABS.forEach(function (t) {
      var b = h('button', { type: 'button', role: 'tab', text: t[1], onclick: function () { go(t[0]); } });
      b.dataset.tab = t[0]; tabs.appendChild(b);
    });
    app.appendChild(h('div', { class: 'bar' }, [h('strong', { text: 'Messrs Kajol Hair – Admin' }), h('span', {}, [h('a', { href: '/', target: '_blank', rel: 'noopener', text: 'View site' }), ' · ',
      h('a', { href: '#', text: 'Log out', onclick: function (e) { e.preventDefault(); call('POST', 'logout').then(function () { showLogin(); }); } })])]));
    app.appendChild(tabs); app.appendChild(host);
    go((location.hash || '#dashboard').slice(1));
  }
  function go(tab) {
    if (!views[tab]) tab = 'dashboard';
    location.hash = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
    host.textContent = ''; host.appendChild(h('p', { class: 'boot', text: 'Loading…' }));
    views[tab]().catch(function (e) { host.textContent = ''; host.appendChild(h('div', { class: 'msg err', text: e.message })); });
  }
  function mount(nodes) { host.textContent = ''; nodes.forEach(function (n) { host.appendChild(n); }); }

  var views = {};

  /* ---------- dashboard ---------- */
  views.dashboard = function () {
    return call('GET', 'stats').then(function (s) {
      var stat = function (n, l) { return h('div', { class: 'stat' }, [h('b', { text: String(n) }), h('span', { text: l })]); };
      var rows = s.recentInquiries.map(function (i) {
        return h('tr', {}, [h('td', { text: date(i.createdAt) }), h('td', { text: i.name + (i.company ? ' (' + i.company + ')' : '') }), h('td', { text: i.productType + (i.productCode ? ' · ' + i.productCode : '') }), h('td', { text: i.quantity }), h('td', {}, [h('span', { class: 'pill ' + i.status, text: i.status })])]);
      });
      mount([h('h2', { text: 'Dashboard' }), h('div', { class: 'stats' }, [stat(s.products.total, 'Total products'), stat(s.products.active, 'Active products'), stat(s.products.featured, 'Featured products'), stat(s.inquiries.total, 'Total inquiries'), stat(s.inquiries.pending, 'Pending inquiries'), stat(s.gallery, 'Gallery photos')]),
        h('div', { class: 'card' }, [h('h3', { text: 'Recent inquiries' }), rows.length ? h('div', { class: 'tw' }, [h('table', {}, [h('thead', {}, [h('tr', {}, ['Date', 'Customer', 'Product', 'Quantity', 'Status'].map(function (x) { return h('th', { text: x }); }))]), h('tbody', {}, rows)])]) : h('p', { class: 'hint', text: 'No inquiries yet.' })])]);
    });
  };

  /* ---------- products ---------- */
  views.products = function () {
    return call('GET', 'products').then(function (d) {
      var rows = d.items.map(function (p) {
        return h('tr', {}, [h('td', {}, [p.images[0] ? h('img', { class: 'thumb', src: p.images[0], alt: '' }) : h('div', { class: 'thumb' })]),
          h('td', {}, [h('strong', { text: p.name }), h('div', { class: 'hint', text: p.code + (p.category ? ' · ' + p.category : '') })]),
          h('td', {}, [h('span', { class: 'pill ' + p.status, text: SL[p.status] || p.status }), p.featured ? h('span', { class: 'pill', text: ' ★ Featured' }) : null, !p.active ? h('span', { class: 'pill unavailable', text: 'Hidden' }) : null]),
          h('td', {}, [h('button', { class: 'btn sec sm', type: 'button', text: 'Edit', onclick: function () { productForm(p); } }), ' ',
            h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete product "' + p.name + '"? This cannot be undone.')) call('DELETE', 'products', { params: { id: p.id } }).then(function () { go('products'); }).catch(function (e) { alert(e.message); }); } })])]);
      });
      mount([h('div', { class: 'row' }, [h('h2', { text: 'Products (' + d.items.length + ')' }), h('button', { class: 'btn', type: 'button', text: '+ Add product', onclick: function () { productForm(null); } })]),
        h('div', { class: 'card tw' }, [rows.length ? h('table', {}, [h('thead', {}, [h('tr', {}, [h('th', { text: '' }), h('th', { text: 'Product' }), h('th', { text: 'Status' }), h('th', { text: '' })])]), h('tbody', {}, rows)]) : h('p', { class: 'hint', text: 'No products yet. Click “Add product”.' })])]);
    });
  };

  function resizeImage(file) {
    return new Promise(function (resolve, reject) {
      if (file.size <= 900 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Could not process the image.')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('This file is not a supported image.')); };
      img.src = url;
    });
  }
  function uploadFile(file) {
    return resizeImage(file).then(function (blob) {
      if (blob.size > 4 * 1024 * 1024) throw new Error('Image is too large even after resizing.');
      return call('POST', 'upload', { params: { name: file.name || 'photo' }, raw: blob });
    }).then(function (d) { return d.url; });
  }

  function productForm(p) {
    call('GET', 'categories').then(function (cd) {
      var imgs = p ? p.images.slice() : [];
      var f = {};
      function inp(name, label, val, type, hint) { var el = h(type === 'textarea' ? 'textarea' : 'input', { id: 'pf-' + name, value: val || '' }); if (type === 'textarea') el.textContent = val || ''; else el.value = val || ''; f[name] = el; return h('div', { class: 'field' }, [h('label', { for: 'pf-' + name, text: label }), el, hint ? h('p', { class: 'hint', text: hint }) : null]); }
      var catSel = h('select', { id: 'pf-cat' }, [h('option', { value: '', text: '— No category —' })].concat(cd.items.map(function (c) { return h('option', { value: c.id, text: c.name }); })));
      if (p && p.categoryId) catSel.value = p.categoryId;
      var statSel = h('select', { id: 'pf-status' }, meta.statuses.map(function (s) { return h('option', { value: s, text: SL[s] || s }); })); if (p) statSel.value = p.status;
      var feat = h('input', { type: 'checkbox', id: 'pf-feat' }); feat.checked = p ? p.featured : false;
      var act = h('input', { type: 'checkbox', id: 'pf-act' }); act.checked = p ? p.active : true;
      var imgBox = h('div', { class: 'imgs' });
      var fileIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true });
      var status = h('div');
      function renderImgs() {
        imgBox.textContent = '';
        imgs.forEach(function (u, i) {
          imgBox.appendChild(h('div', { class: 'im' + (i === 0 ? ' main' : '') }, [h('img', { src: u, alt: '' }), h('div', { text: i === 0 ? 'Main image' : '' }),
            i > 0 ? h('button', { type: 'button', class: 'btn sec sm', text: 'Make main', onclick: function () { imgs.unshift(imgs.splice(i, 1)[0]); renderImgs(); } }) : null,
            h('button', { type: 'button', class: 'btn danger sm', text: 'Remove', onclick: function () { imgs.splice(i, 1); renderImgs(); } })]));
        });
        if (!imgs.length) imgBox.appendChild(h('p', { class: 'hint', text: 'No images yet.' }));
      }
      fileIn.addEventListener('change', function () {
        var files = Array.prototype.slice.call(fileIn.files); if (!files.length) return;
        flash(status, 'Uploading ' + files.length + ' image(s)…', false);
        files.reduce(function (pr, file) { return pr.then(function () { return uploadFile(file).then(function (u) { imgs.push(u); renderImgs(); }); }); }, Promise.resolve())
          .then(function () { flash(status, 'Upload finished.', false); }).catch(function (e) { flash(status, 'Upload failed: ' + e.message, true); }).then(function () { fileIn.value = ''; });
      });
      renderImgs();
      var specText = p ? p.specs.map(function (s) { return s.label + ': ' + s.value; }).join('\n') : '';
      var form = h('form', { class: 'card' }, [h('h3', { text: p ? 'Edit product' : 'Add product' }), status,
        h('div', { class: 'grid2' }, [inp('name', 'Product name *', p && p.name), inp('code', 'Product code / SKU *', p && p.code)]),
        h('div', { class: 'grid2' }, [h('div', { class: 'field' }, [h('label', { for: 'pf-cat', text: 'Category' }), catSel, h('p', { class: 'hint', text: 'Add categories in the Categories tab.' })]), h('div', { class: 'field' }, [h('label', { for: 'pf-status', text: 'Availability' }), statSel])]),
        inp('description', 'Description', p && p.description, 'textarea'), inp('material', 'Material', p && p.material),
        h('div', { class: 'grid2' }, [inp('sizes', 'Available sizes', p && p.sizes.join(', '), 'text', 'Separate with commas'), inp('colors', 'Available colors', p && p.colors.join(', '), 'text', 'Separate with commas')]),
        inp('specs', 'Specifications', specText, 'textarea', 'One per line: Label: Value'), inp('customization', 'Customization options', p && p.customization, 'textarea'),
        h('fieldset', {}, [h('legend', { text: 'Images (first image is the main image)' }), imgBox, h('div', { class: 'field' }, [h('label', { text: 'Upload images (JPEG, PNG, WebP – large photos are resized automatically)' }), fileIn])]),
        h('div', { class: 'row start' }, [h('label', {}, [feat, ' Featured product']), h('label', {}, [act, ' Visible on website'])]),
        h('div', { class: 'row start' }, [h('button', { class: 'btn', type: 'submit', text: 'Save product' }), h('button', { class: 'btn sec', type: 'button', text: 'Cancel', onclick: function () { go('products'); } })])]);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var specs = f.specs.value.split('\n').map(function (l) { var i = l.indexOf(':'); return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : null; }).filter(Boolean);
        var body = { name: f.name.value, code: f.code.value, categoryId: catSel.value || null, status: statSel.value, description: f.description.value, material: f.material.value, sizes: f.sizes.value, colors: f.colors.value, specs: specs, customization: f.customization.value, images: imgs, featured: feat.checked, active: act.checked };
        var btn = form.querySelector('button[type=submit]'); btn.disabled = true;
        call(p ? 'PUT' : 'POST', 'products', { params: p ? { id: p.id } : {}, json: body }).then(function () { go('products'); }).catch(function (er) { flash(status, er.message, true); btn.disabled = false; window.scrollTo(0, 0); });
      });
      mount([form]);
    }).catch(function (e) { alert(e.message); });
  }

  /* ---------- categories ---------- */
  views.categories = function () {
    return call('GET', 'categories').then(function (d) {
      var nm = h('input', { type: 'text', placeholder: 'New category name', maxlength: '60', 'aria-label': 'New category name' });
      var box = h('div');
      var add = h('form', { class: 'row' }, [h('div', { style: 'flex:1;min-width:200px' }, [nm]), h('button', { class: 'btn', type: 'submit', text: 'Add category' })]);
      add.addEventListener('submit', function (e) { e.preventDefault(); call('POST', 'categories', { json: { name: nm.value } }).then(function () { go('categories'); }).catch(function (er) { flash(box, er.message, true); }); });
      var rows = d.items.map(function (c) {
        return h('tr', {}, [h('td', { text: c.name }), h('td', { text: String(c.productCount) }), h('td', {}, [
          h('button', { class: 'btn sec sm', type: 'button', text: 'Rename', onclick: function () { var n = prompt('New name', c.name); if (n) call('PUT', 'categories', { params: { id: c.id }, json: { name: n } }).then(function () { go('categories'); }).catch(function (er) { alert(er.message); }); } }), ' ',
          h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete category "' + c.name + '"? Its products stay but become uncategorised.')) call('DELETE', 'categories', { params: { id: c.id } }).then(function () { go('categories'); }).catch(function (er) { alert(er.message); }); } })])]);
      });
      mount([h('h2', { text: 'Categories' }), box, h('div', { class: 'card' }, [add]), h('div', { class: 'card tw' }, [rows.length ? h('table', {}, [h('thead', {}, [h('tr', {}, [h('th', { text: 'Name' }), h('th', { text: 'Products' }), h('th', { text: '' })])]), h('tbody', {}, rows)]) : h('p', { class: 'hint', text: 'No categories yet.' })])]);
    });
  };

  /* ---------- inquiries ---------- */
  views.inquiries = function () {
    var filter = '';
    var wrap = h('div');
    function load() {
      return call('GET', 'inquiries', { params: filter ? { status: filter } : {} }).then(function (d) {
        wrap.textContent = '';
        var sel = h('select', { 'aria-label': 'Filter by status', style: 'width:auto' }, [h('option', { value: '', text: 'All statuses' })].concat(meta.inquiryStatuses.map(function (s) { return h('option', { value: s, text: s }); })));
        sel.value = filter; sel.addEventListener('change', function () { filter = sel.value; load(); });
        wrap.appendChild(h('div', { class: 'row' }, [h('h2', { text: 'Inquiries (' + d.items.length + ')' }), sel]));
        if (!d.items.length) wrap.appendChild(h('div', { class: 'card' }, [h('p', { class: 'hint', text: 'No inquiries found.' })]));
        d.items.forEach(function (i) {
          var det = h('div', { class: 'det', hidden: true }, [
            h('p', { text: 'Email: ' + i.email }), i.whatsapp ? h('p', { text: 'WhatsApp: ' + i.whatsapp }) : null, h('p', { text: 'Country: ' + i.country }),
            h('p', { text: 'Product: ' + i.productType + (i.productCode ? ' (' + i.productCode + ')' : '') }), h('p', { text: 'Quantity: ' + i.quantity }),
            i.customRequirements ? h('p', { text: 'Custom requirements: ' + i.customRequirements }) : null, i.message ? h('p', { text: 'Message: ' + i.message }) : null,
            h('p', {}, [h('a', { href: 'mailto:' + i.email, text: 'Email customer' }), i.whatsapp && /\d{6,}/.test(i.whatsapp) ? ' · ' : null, i.whatsapp && /\d{6,}/.test(i.whatsapp) ? h('a', { href: 'https://wa.me/' + i.whatsapp.replace(/\D/g, ''), target: '_blank', rel: 'noopener', text: 'WhatsApp customer' }) : null])]);
          var stBtns = meta.inquiryStatuses.map(function (s) { return h('button', { class: 'btn sm ' + (i.status === s ? '' : 'sec'), type: 'button', disabled: i.status === s, text: 'Mark ' + s, onclick: function () { call('PUT', 'inquiries', { params: { id: i.id }, json: { status: s } }).then(load).catch(function (e) { alert(e.message); }); } }); });
          wrap.appendChild(h('div', { class: 'card' }, [h('div', { class: 'row' }, [h('div', {}, [h('strong', { text: i.name + (i.company ? ' · ' + i.company : '') }), h('div', { class: 'hint', text: date(i.createdAt) + ' · ' + i.productType + (i.productCode ? ' · ' + i.productCode : '') + ' · Qty: ' + i.quantity })]), h('span', { class: 'pill ' + i.status, text: i.status })]),
            h('div', { class: 'row start', style: 'margin-top:8px' }, [h('button', { class: 'btn sec sm', type: 'button', text: 'Details', onclick: function () { det.hidden = !det.hidden; } })].concat(stBtns, [h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete this inquiry permanently?')) call('DELETE', 'inquiries', { params: { id: i.id } }).then(load).catch(function (e) { alert(e.message); }); } })])), det]));
        });
      });
    }
    mount([wrap]); return load();
  };

  /* ---------- gallery ---------- */
  views.gallery = function () {
    return call('GET', 'gallery').then(function (d) {
      var box = h('div'); var cat = h('select', { 'aria-label': 'Category' }, meta.galleryCategories.map(function (c) { return h('option', { value: c, text: c }); }));
      var cap = h('input', { type: 'text', maxlength: '200', placeholder: 'Caption (optional)', 'aria-label': 'Caption' }); var file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true });
      var form = h('form', { class: 'card' }, [h('h3', { text: 'Add photos' }), box, h('div', { class: 'grid2' }, [h('div', { class: 'field' }, [h('label', { text: 'Category' }), cat]), h('div', { class: 'field' }, [h('label', { text: 'Caption' }), cap])]), h('div', { class: 'field' }, [h('label', { text: 'Photos' }), file]), h('button', { class: 'btn', type: 'submit', text: 'Upload' })]);
      form.addEventListener('submit', function (e) {
        e.preventDefault(); var files = Array.prototype.slice.call(file.files); if (!files.length) return flash(box, 'Choose at least one photo.', true);
        flash(box, 'Uploading…', false);
        files.reduce(function (pr, f) { return pr.then(function () { return uploadFile(f).then(function (u) { return call('POST', 'gallery', { json: { url: u, caption: cap.value, category: cat.value } }); }); }); }, Promise.resolve()).then(function () { go('gallery'); }).catch(function (er) { flash(box, er.message, true); });
      });
      var items = d.items.map(function (g) {
        return h('div', { class: 'im' }, [h('img', { src: g.url, alt: g.caption || '' }), h('div', { text: g.category }), h('div', { class: 'hint', text: g.caption }), h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete this photo?')) call('DELETE', 'gallery', { params: { id: g.id } }).then(function () { go('gallery'); }).catch(function (er) { alert(er.message); }); } })]);
      });
      mount([h('h2', { text: 'Factory gallery' }), form, h('div', { class: 'card' }, [items.length ? h('div', { class: 'imgs' }, items) : h('p', { class: 'hint', text: 'No gallery photos yet. The website shows clearly marked placeholders until you add some.' })])]);
    });
  };

  /* ---------- testimonials ---------- */
  views.testimonials = function () {
    return call('GET', 'testimonials').then(function (d) {
      var box = h('div'), f = {};
      function inp(n, l, t) { var el = h(t === 'ta' ? 'textarea' : 'input', { maxlength: t === 'ta' ? '1200' : '120' }); f[n] = el; return h('div', { class: 'field' }, [h('label', { text: l }), el]); }
      var form = h('form', { class: 'card' }, [h('h3', { text: 'Add a real customer testimonial' }), h('p', { class: 'hint', text: 'Only add testimonials that real customers have given you. The section stays hidden on the website until at least one active testimonial exists.' }), box,
        h('div', { class: 'grid2' }, [inp('name', 'Customer name *'), inp('company', 'Company')]), inp('country', 'Country'), inp('text', 'Testimonial *', 'ta'), h('button', { class: 'btn', type: 'submit', text: 'Add testimonial' })]);
      form.addEventListener('submit', function (e) { e.preventDefault(); call('POST', 'testimonials', { json: { name: f.name.value, company: f.company.value, country: f.country.value, text: f.text.value } }).then(function () { go('testimonials'); }).catch(function (er) { flash(box, er.message, true); }); });
      var items = d.items.map(function (t) {
        return h('div', { class: 'card' }, [h('p', { text: t.text }), h('div', { class: 'hint', text: '— ' + t.name + (t.company ? ', ' + t.company : '') + (t.country ? ' (' + t.country + ')' : '') }),
          h('div', { class: 'row start' }, [h('button', { class: 'btn sec sm', type: 'button', text: t.active ? 'Hide' : 'Show', onclick: function () { call('PUT', 'testimonials', { params: { id: t.id }, json: Object.assign({}, t, { active: !t.active }) }).then(function () { go('testimonials'); }).catch(function (er) { alert(er.message); }); } }),
            h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete this testimonial?')) call('DELETE', 'testimonials', { params: { id: t.id } }).then(function () { go('testimonials'); }).catch(function (er) { alert(er.message); }); } })])]);
      });
      mount([h('h2', { text: 'Testimonials' }), form].concat(items));
    });
  };

  /* ---------- site content ---------- */
  views.content = function () {
    return call('GET', 'content').then(function (d) {
      var box = h('div'), inputs = {}, groups = {}, order = [];
      d.fields.forEach(function (fd) { if (!groups[fd.group]) { groups[fd.group] = []; order.push(fd.group); } groups[fd.group].push(fd); });
      var form = h('form', {}, [box]);
      order.forEach(function (g) {
        var fs = h('fieldset', {}, [h('legend', { text: g })]);
        groups[g].forEach(function (fd) {
          var el = h(fd.type === 'textarea' ? 'textarea' : 'input', { id: 'c-' + fd.key, maxlength: String(fd.max) }); el.value = d.content[fd.key] || ''; inputs[fd.key] = el;
          fs.appendChild(h('div', { class: 'field' }, [h('label', { for: 'c-' + fd.key, text: fd.label }), el, fd.key === 'mapUrl' ? h('p', { class: 'hint', text: 'Google Maps → Share → Embed a map → copy only the src="…" link (starts with https://www.google.com/maps/embed?). Leave empty to hide the map.' }) : (fd.key === 'email' || fd.key === 'address') ? h('p', { class: 'hint', text: 'Hidden on the website while empty.' }) : null]));
        });
        form.appendChild(fs);
      });
      form.appendChild(h('button', { class: 'btn', type: 'submit', text: 'Save content' }));
      form.addEventListener('submit', function (e) {
        e.preventDefault(); var body = {}; Object.keys(inputs).forEach(function (k) { body[k] = inputs[k].value; });
        call('PUT', 'content', { json: body }).then(function () { flash(box, 'Saved. The website now shows the new content.', false); window.scrollTo(0, 0); }).catch(function (er) { flash(box, er.message, true); window.scrollTo(0, 0); });
      });
      mount([h('h2', { text: 'Site content & contact information' }), h('p', { class: 'hint', text: 'Only enter verified information. Empty email, address and map are not shown to visitors.' }), form]);
    });
  };

  window.addEventListener('hashchange', function () { if (host && document.body.contains(host)) { var t = location.hash.slice(1); var on = document.querySelector('.tabs button.on'); if (!on || on.dataset.tab !== t) go(t); } });
  fetch('/api/admin?r=me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) { d.admin ? start() : showLogin(); }).catch(function () { showLogin('Cannot reach the server. Please refresh.'); });
})();
