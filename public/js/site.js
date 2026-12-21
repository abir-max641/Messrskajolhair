(function () {
  'use strict';
  var API = '/api/public';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'class') el.className = attrs[k];
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function api(route, params) {
    var qs = new URLSearchParams(Object.assign({ r: route }, params || {}));
    return fetch(API + '?' + qs.toString(), { headers: { Accept: 'application/json' } }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || data.ok === false) throw new Error(data.error || 'Request failed (' + res.status + ')');
        return data;
      });
    });
  }
  var STATUS = { available: 'Available', made_to_order: 'Made to order', unavailable: 'Currently unavailable' };
  var content = null;

  /* ---------- nav ---------- */
  var toggle = $('.nav-toggle'), nav = $('#site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }); });
  }
  $$('.site-nav a[aria-current="page"]').forEach(function (a) { a.classList.add('is-active'); });

  /* ---------- content (contact info, editable text) ---------- */
  function waLink(text) {
    var n = content && content.whatsapp ? String(content.whatsapp).replace(/\D/g, '') : '';
    if (!n) return '';
    return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function applyContent(c) {
    content = c;
    $$('[data-c]').forEach(function (el) {
      var k = el.getAttribute('data-c');
      if (k === 'whatsappDisplay') { if (c.whatsapp) el.textContent = '+' + String(c.whatsapp).replace(/\D/g, ''); return; }
      if (c[k] != null && c[k] !== '') el.textContent = c[k];
    });
    $$('[data-c-list]').forEach(function (el) {
      var v = c[el.getAttribute('data-c-list')];
      if (!v) return;
      el.textContent = '';
      String(v).split('\n').filter(Boolean).forEach(function (l) { el.appendChild(h('li', { text: l })); });
    });
    var tel = String(c.phone || '').replace(/[^\d+]/g, '');
    $$('[data-c-tel]').forEach(function (a) { if (tel) a.setAttribute('href', 'tel:' + tel); });
    $$('[data-c-wa]').forEach(function (a) {
      var base = a.getAttribute('data-wa-text') || '';
      var l = waLink(base);
      if (l) { a.setAttribute('href', l); a.hidden = false; } else a.hidden = true;
    });
    $$('[data-c-mail]').forEach(function (a) { if (c.email) a.setAttribute('href', 'mailto:' + c.email); });
    $$('[data-c-row]').forEach(function (li) {
      var k = li.getAttribute('data-c-row');
      var v = k === 'whatsapp' ? c.whatsapp : c[k];
      li.hidden = !v;
    });
    var box = $('#map-box');
    if (box && c.mapUrl && /^https:\/\/www\.google\.com\/maps\/embed\?/.test(c.mapUrl)) {
      box.textContent = '';
      box.appendChild(h('iframe', { src: c.mapUrl, title: 'Factory location map', loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: '' }));
      box.hidden = false;
    }
  }
  var contentReady = api('content').then(function (d) { applyContent(d.content); }).catch(function () { /* defaults stay in the HTML */ });

  /* ---------- lightbox ---------- */
  function lightbox(src, alt) {
    var prev = document.activeElement;
    var box = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Image preview' }, [
      h('img', { src: src, alt: alt || '' }), h('button', { type: 'button', 'aria-label': 'Close', text: '×' })]);
    function close() { box.remove(); document.removeEventListener('keydown', key); if (prev && prev.focus) prev.focus(); }
    function key(e) { if (e.key === 'Escape') close(); }
    box.addEventListener('click', function (e) { if (e.target !== $('img', box)) close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(box);
    $('button', box).focus();
  }

  /* ---------- product cards ---------- */
  function card(p) {
    var media = h('a', { class: 'card-media', href: '/product/' + encodeURIComponent(p.slug), 'aria-label': p.name });
    if (p.images && p.images[0]) media.appendChild(h('img', { src: p.images[0], alt: p.name, loading: 'lazy', width: '640', height: '640' }));
    else media.appendChild(h('div', { class: 'card-noimg' }, [h('img', { src: '/img/emblem.png', alt: '', width: '48', height: '48' }), h('span', { text: 'Photo coming soon' })]));
    media.appendChild(h('span', { class: 'badge badge-' + p.status, text: STATUS[p.status] || p.status }));
    return h('article', { class: 'card product-card' }, [media, h('div', { class: 'card-body' }, [
      h('p', { class: 'card-meta', text: (p.category || 'Hair caps') + ' · ' + p.code }),
      h('h3', {}, [h('a', { href: '/product/' + encodeURIComponent(p.slug), text: p.name })]),
      h('a', { class: 'link-arrow', href: '/product/' + encodeURIComponent(p.slug), text: 'View details →' })])]);
  }
  function fillGrid(grid, items, emptyMsg) {
    grid.textContent = '';
    if (!items.length) { grid.appendChild(h('p', { class: 'state-msg', text: emptyMsg })); return; }
    items.forEach(function (p) { grid.appendChild(card(p)); });
  }
  function gridError(grid, err) {
    grid.textContent = '';
    var p = h('p', { class: 'state-msg is-error' }, [document.createTextNode('Products could not be loaded. Please refresh the page or contact us. '), h('button', { type: 'button', class: 'btn btn-outline btn-sm', text: 'Try again' })]);
    $('button', p).addEventListener('click', function () { location.reload(); });
    grid.appendChild(p);
    if (window.console) console.error('Products failed to load:', err);
  }

  /* ---------- pages ---------- */
  var pages = {};
  pages.home = function () {
    var grid = $('#featured-grid');
    api('products', { featured: '1', limit: '8' }).then(function (d) {
      if (d.items.length) return d.items;
      return api('products', { limit: '8' }).then(function (d2) { return d2.items; });
    }).then(function (items) { fillGrid(grid, items, 'Our product catalog is being updated. Please contact us for available products.'); }).catch(function (e) { gridError(grid, e); });
    galleryPreview();
    api('testimonials').then(function (d) {
      if (!d.items.length) return;
      var list = $('#testimonial-list');
      d.items.forEach(function (t) {
        list.appendChild(h('blockquote', { class: 'panel' }, [h('p', { text: t.text }), h('footer', { class: 'muted', text: '— ' + t.name + (t.company ? ', ' + t.company : '') + (t.country ? ' (' + t.country + ')' : '') })]));
      });
      $('#testimonials').hidden = false;
    }).catch(function () {});
  };
  function galleryItem(g) {
    var b = h('button', { type: 'button', 'aria-label': 'Open image: ' + (g.caption || g.category) }, [h('img', { src: g.url, alt: g.caption || g.category + ' photo', loading: 'lazy', width: '640', height: '480' })]);
    b.addEventListener('click', function () { lightbox(g.url, g.caption); });
    return h('figure', { class: 'gal-item' }, [b, g.caption ? h('figcaption', { text: g.caption }) : null]);
  }
  function galleryPreview() {
    var grid = $('#gallery-preview'); if (!grid) return;
    api('gallery').then(function (d) {
      grid.textContent = '';
      var items = d.items.slice(0, 6);
      items.forEach(function (g) { grid.appendChild(galleryItem(g)); });
      if (!items.length) {
        grid.appendChild(galleryItem({ url: '/img/factory-team.jpg', caption: 'Our production team at work', category: 'Factory' }));
        for (var i = 0; i < 2; i++) grid.appendChild(h('div', { class: 'gal-ph', role: 'img', 'aria-label': 'Image placeholder' }, [h('strong', { text: 'Image placeholder' }), h('span', { text: 'Factory photo to be added' })]));
      }
    }).catch(function () { grid.textContent = ''; grid.appendChild(h('p', { class: 'state-msg is-error', text: 'Gallery could not be loaded.' })); });
  }

  pages.products = function () {
    var grid = $('#products-grid'), count = $('#result-count'), search = $('#product-search'), filters = $('#category-filters');
    var state = { q: '', category: '' }, timer, seq = 0;
    var pre = new URLSearchParams(location.search);
    if (pre.get('q')) { state.q = pre.get('q'); search.value = state.q; }
    if (pre.get('category')) state.category = pre.get('category');
    function load() {
      var my = ++seq;
      grid.textContent = ''; grid.appendChild(h('p', { class: 'state-msg', text: 'Loading products…' }));
      var params = {}; if (state.q) params.q = state.q; if (state.category) params.category = state.category;
      api('products', params).then(function (d) {
        if (my !== seq) return;
        var empty = state.q || state.category ? 'No products match your search. Try a different word or category.' : 'No products have been added yet. Please contact us for available products.';
        fillGrid(grid, d.items, empty);
        count.textContent = d.items.length ? d.items.length + (d.items.length === 1 ? ' product' : ' products') : '';
      }).catch(function (e) { if (my === seq) { gridError(grid, e); count.textContent = ''; } });
    }
    function renderFilters(cats) {
      filters.textContent = '';
      var all = [{ name: 'All', slug: '' }].concat(cats);
      all.forEach(function (c) {
        var b = h('button', { type: 'button', text: c.name, 'aria-pressed': state.category === c.slug ? 'true' : 'false', class: state.category === c.slug ? 'is-active' : '' });
        b.addEventListener('click', function () { state.category = c.slug; renderFilters(cats); load(); });
        filters.appendChild(b);
      });
    }
    api('categories').then(function (d) { if (d.items.length) renderFilters(d.items); }).catch(function () {});
    search.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { state.q = search.value.trim(); load(); }, 250); });
    load();
  };

  pages.factory = function () {
    var grid = $('#gallery-grid'), filters = $('#gallery-filters'), all = [], cur = '';
    function render() {
      grid.textContent = '';
      var items = all.filter(function (g) { return !cur || g.category === cur; });
      if (!all.length) {
        grid.appendChild(galleryItem({ url: '/img/factory-team.jpg', caption: 'Our production team at work', category: 'Factory' }));
        for (var i = 0; i < 3; i++) grid.appendChild(h('div', { class: 'gal-ph', role: 'img', 'aria-label': 'Image placeholder' }, [h('strong', { text: 'Image placeholder' }), h('span', { text: 'Factory photo to be added in the admin panel' })]));
        return;
      }
      if (!items.length) grid.appendChild(h('p', { class: 'state-msg', text: 'No photos in this category yet.' }));
      items.forEach(function (g) { grid.appendChild(galleryItem(g)); });
    }
    function chips() {
      filters.textContent = '';
      var cats = ['']; all.forEach(function (g) { if (cats.indexOf(g.category) < 0) cats.push(g.category); });
      if (cats.length < 3) return;
      cats.forEach(function (c) {
        var b = h('button', { type: 'button', text: c || 'All', class: cur === c ? 'is-active' : '' });
        b.addEventListener('click', function () { cur = c; chips(); render(); });
        filters.appendChild(b);
      });
    }
    api('gallery').then(function (d) { all = d.items; chips(); render(); }).catch(function () { grid.appendChild(h('p', { class: 'state-msg is-error', text: 'Gallery could not be loaded. Please refresh.' })); });
  };

  pages.product = function () {
    var main = $('#pd-main-img');
    $$('.pd-thumb').forEach(function (t) {
      t.addEventListener('click', function () {
        if (main) main.src = t.getAttribute('data-full');
        $$('.pd-thumb').forEach(function (x) { x.classList.remove('is-active'); });
        t.classList.add('is-active');
      });
    });
    var zoom = $('[data-lightbox]');
    if (zoom && main) zoom.addEventListener('click', function () { lightbox(main.src, main.alt); });
  };

  /* ---------- inquiry form ---------- */
  function initForm(form) {
    var select = $('[name=productType]', form), code = $('[name=productCode]', form), status = $('[data-status]', form), submit = $('[data-submit]', form);
    var products = [];
    var pre = new URLSearchParams(location.search);
    function fillSelect() {
      select.textContent = '';
      select.appendChild(h('option', { value: '', text: 'Select a product' }));
      products.forEach(function (p) { select.appendChild(h('option', { value: p.name, 'data-code': p.code, text: p.name + ' (' + p.code + ')' })); });
      select.appendChild(h('option', { value: 'Wholesale / bulk order', text: 'Wholesale / bulk order' }));
      select.appendChild(h('option', { value: 'Custom product', text: 'Custom product' }));
      select.appendChild(h('option', { value: 'Other', text: 'Other' }));
      var want = pre.get('name'), type = pre.get('type');
      if (want) { var o = $$('option', select).filter(function (x) { return x.value === want; })[0]; if (!o) { o = h('option', { value: want, text: want }); select.appendChild(o); } select.value = want; }
      else if (type === 'wholesale') select.value = 'Wholesale / bulk order';
      if (pre.get('product') && !code.value) code.value = pre.get('product');
    }
    api('products').then(function (d) { products = d.items; fillSelect(); }).catch(function () { products = []; fillSelect(); });
    select.addEventListener('change', function () { var o = select.options[select.selectedIndex]; if (o && o.getAttribute('data-code')) code.value = o.getAttribute('data-code'); });

    function data() {
      var o = {}; $$('input,select,textarea', form).forEach(function (el) { if (el.name) o[el.name] = el.value.trim(); }); return o;
    }
    function showErrors(errs) {
      $$('.field', form).forEach(function (f) { f.classList.remove('has-error'); });
      $$('[data-error-for]', form).forEach(function (p) { p.textContent = ''; });
      var first = null;
      Object.keys(errs).forEach(function (k) {
        var p = $('[data-error-for="' + k + '"]', form); if (p) { p.textContent = errs[k]; p.parentNode.classList.add('has-error'); }
        var el = $('[name="' + k + '"]', form); if (el && !first) first = el;
      });
      if (first) first.focus();
    }
    function validate(d) {
      var e = {};
      if (!d.name) e.name = 'Please enter your name.';
      if (!d.country) e.country = 'Please enter your country.';
      if (!d.email) e.email = 'Please enter your email address.'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) e.email = 'Please enter a valid email address.';
      if (!d.quantity) e.quantity = 'Please enter the quantity you need.';
      if (!d.productType) e.productType = 'Please choose a product type.';
      if (d.whatsapp && !/^[+\d][\d\s\-()]{5,}$/.test(d.whatsapp)) e.whatsapp = 'Use digits with country code, e.g. +8801XXXXXXXXX.';
      return e;
    }
    function setStatus(msg, err) { status.textContent = msg; status.classList.toggle('is-error', !!err); }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var d = data(), errs = validate(d); showErrors(errs);
      if (Object.keys(errs).length) { setStatus('Please correct the highlighted fields.', true); return; }
      submit.disabled = true; setStatus('Sending…', false);
      fetch(API + '?r=inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (b) { return { res: res, b: b }; }); })
        .then(function (o) {
          if (o.res.ok && o.b.ok) { form.reset(); fillSelect(); setStatus('Thank you. Your inquiry has been received and saved. We will contact you soon.', false); return; }
          if (o.b.fields) { showErrors(o.b.fields); setStatus('Please correct the highlighted fields.', true); return; }
          setStatus(o.res.status === 429 ? 'Too many inquiries from your connection. Please try again later or use WhatsApp.' : 'Your inquiry could not be sent. Please try again, or contact us by phone or WhatsApp.', true);
        })
        .catch(function () { setStatus('Network problem: your inquiry was NOT sent. Please check your connection and try again, or use WhatsApp.', true); })
        .then(function () { submit.disabled = false; });
    });
    $('[data-whatsapp-send]', form).addEventListener('click', function () {
      var d = data(), errs = {};
      if (!d.productType) errs.productType = 'Please choose a product type.';
      if (!d.quantity) errs.quantity = 'Please enter the quantity you need.';
      showErrors(errs);
      if (Object.keys(errs).length) { setStatus('Please choose a product and quantity first.', true); return; }
      var lines = ['Hello Messrs Kajol Hair, I would like to make an inquiry.', 'Product: ' + d.productType, 'Product code: ' + (d.productCode || '-'), 'Quantity: ' + d.quantity];
      if (d.customRequirements) lines.push('Custom requirements: ' + d.customRequirements);
      if (d.message) lines.push('Message: ' + d.message);
      if (d.name) lines.push('Name: ' + d.name + (d.company ? ' (' + d.company + ')' : '') + (d.country ? ', ' + d.country : ''));
      var link = waLink(lines.join('\n'));
      if (!link) { setStatus('WhatsApp number is not available right now. Please use the form.', true); return; }
      setStatus('', false);
      window.open(link, '_blank', 'noopener');
    });
  }

  var page = document.body.getAttribute('data-page');
  if (pages[page]) pages[page]();
  $$('form[data-inquiry]').forEach(initForm);
})();
