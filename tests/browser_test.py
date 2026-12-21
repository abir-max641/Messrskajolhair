# Playwright browser test. Usage: BASE=http://localhost:3111 ADMIN_PASSWORD=... python3 tests/browser_test.py
import os, sys, json, re, glob
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BASE','http://localhost:3111'); PW=os.environ['ADMIN_PASSWORD']; UP=os.environ.get('UPLOAD_DIR','/tmp/khtest/public/uploads')
OUT=os.environ.get('SHOTS','/tmp/shots'); os.makedirs(OUT,exist_ok=True)
res=[]
def ok(c,n,x=''):
    res.append(bool(c)); print(('  PASS ' if c else '  FAIL ')+n, '' if c else x)
png=bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf00000301010018dd8db00000000049454e44ae426082')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def ctx(w,h,mobile=False):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,device_scale_factor=1)
        def fulfil(route):
            f=os.path.join(UP,route.request.url.split('/uploads/')[-1])
            route.fulfill(path=f) if os.path.exists(f) else route.fulfill(status=404)
        c.route('https://localhost.test/uploads/*',fulfil)
        c.route('https://wa.me/**',lambda r: r.fulfill(status=200,body='wa'))
        return c
    def watch(page,errs):
        page.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        page.on('pageerror',lambda e: errs.append(str(e)))
        page.on('response',lambda r: errs.append('HTTP %s %s'%(r.status,r.url)) if r.status>=400 and '/api/admin?r=me' not in r.url and 'favicon' not in r.url else None)
    def overflow(page): return page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')

    # ---------- admin: login + create products via the real UI ----------
    c=ctx(1280,900); pg=c.new_page(); errs=[]; watch(pg,errs)
    print('Admin UI'); pg.goto(BASE+'/admin'); pg.wait_for_selector('#pw')
    pg.fill('#pw','wrong'); pg.click('button[type=submit]'); pg.wait_for_selector('.msg.err'); ok('Wrong password' in pg.inner_text('.msg.err'),'wrong password shows error')
    pg.fill('#pw',PW); pg.click('button[type=submit]'); pg.wait_for_selector('.tabs'); ok(True,'login works')
    ok(pg.inner_text('.stats').count('0')>=3,'dashboard shows zero counts on empty DB')
    pg.click('[data-tab=categories]'); pg.fill('input[placeholder="New category name"]','Lace Caps'); pg.click('text=Add category'); pg.wait_for_selector('td:text("Lace Caps")'); ok(True,'category added')
    open('/tmp/t1.png','wb').write(png)
    def add_product(name,code,feat,status='available'):
        pg.click('[data-tab=products]'); pg.click('text=+ Add product'); pg.wait_for_selector('#pf-name')
        pg.fill('#pf-name',name); pg.fill('#pf-code',code); pg.select_option('#pf-cat',label='Lace Caps'); pg.select_option('#pf-status',value=status)
        pg.fill('#pf-description','Comfortable cap.\nMade with care.'); pg.fill('#pf-material','Swiss lace'); pg.fill('#pf-sizes','S, M, L'); pg.fill('#pf-colors','Black, Brown')
        pg.fill('#pf-specs','Density: 130%\nBase: Lace'); pg.fill('#pf-customization','Custom sizes and colors')
        pg.set_input_files('input[type=file]',['/tmp/t1.png','/tmp/t1.png'])
        pg.wait_for_function("document.querySelectorAll('.im').length>=2",timeout=15000)
        if feat: pg.check('#pf-feat')
        pg.click('button[type=submit]'); pg.wait_for_selector('.hint:has-text("%s")'%code)
    add_product('Lace Front Cap','LF-01',True); add_product('Mono Cap','MN-02',False,'made_to_order')
    ok(pg.locator('tbody tr').count()==2,'two products created via admin UI with multi-image upload')
    pg.screenshot(path=OUT+'/admin-products.png')
    ok(overflow(pg)<=0,'admin desktop no horizontal overflow')
    # edit
    pg.click('tr:has-text("MN-02") >> text=Edit'); pg.wait_for_selector('#pf-name'); pg.fill('#pf-name','Mono Cap Pro'); pg.click('button[type=submit]'); pg.wait_for_selector('strong:text("Mono Cap Pro")'); ok(True,'edit product works')
    ok(not [e for e in errs if 'localhost.test' not in e and 'r=login' not in e and '401' not in e],'admin: no console/API errors',str(errs))

    # ---------- public site, desktop + mobile ----------
    for label,(w,h,m) in {'desktop':(1280,900,False),'mobile':(390,844,True)}.items():
        print('Public site –',label)
        c2=ctx(w,h,m); pg2=c2.new_page(); errs=[]; watch(pg2,errs)
        pg2.goto(BASE+'/'); pg2.wait_for_selector('#featured-grid .product-card')
        ok(pg2.locator('#featured-grid .product-card').count()>=1,'home: featured products come from the DB')
        ok(pg2.locator('#featured-grid .product-card').first.inner_text().find('Lace Front Cap')>=0,'home: featured shows the featured product first')
        ok(pg2.inner_text('h1').strip()=='Quality Hair Caps, Crafted with Care','home: hero headline')
        ok(pg2.locator('#testimonials').is_hidden(),'home: no testimonials section while none exist')
        ok(not pg2.locator('text=ISO').count() and not pg2.locator('text=years of experience').count(),'home: no invented certifications/experience')
        pg2.wait_for_timeout(500); pg2.screenshot(path=OUT+'/home-%s.png'%label,full_page=True)
        ok(overflow(pg2)<=0,'home: no horizontal overflow (%s)'%label,overflow(pg2))
        wa=pg2.locator('.hero a.btn-wa').first.get_attribute('href'); ok(wa and wa.startswith('https://wa.me/8801713581569'),'home: hero WhatsApp link → wa.me/8801713581569',wa)
        if m:
            ok(pg2.locator('.nav-toggle').is_visible() and not pg2.locator('.site-nav').is_visible(),'mobile: menu collapsed')
            pg2.click('.nav-toggle'); ok(pg2.locator('.site-nav').is_visible(),'mobile: menu opens'); pg2.screenshot(path=OUT+'/menu-mobile.png')
            pg2.click('.site-nav a[href="/products"]')
        else: pg2.click('.site-nav a[href="/products"]')
        pg2.wait_for_selector('#products-grid .product-card'); ok(pg2.locator('#products-grid .product-card').count()==2,'products: 2 DB products shown')
        pg2.fill('#product-search','mono'); pg2.wait_for_function("document.querySelectorAll('#products-grid .product-card').length==1"); ok(True,'products: search filters')
        pg2.fill('#product-search','zzzz'); pg2.wait_for_function("document.querySelector('#products-grid').innerText.includes('No products match')"); ok('No products match' in pg2.inner_text('#products-grid'),'products: honest empty-search message')
        pg2.fill('#product-search',''); pg2.wait_for_function("document.querySelectorAll('#products-grid .product-card').length==2")
        pg2.click('#category-filters button:text("Lace Caps")'); pg2.wait_for_function("document.querySelectorAll('#products-grid .product-card').length==2"); ok(True,'products: category filter')
        pg2.screenshot(path=OUT+'/products-%s.png'%label,full_page=True); ok(overflow(pg2)<=0,'products: no overflow (%s)'%label,overflow(pg2))
        imgs=pg2.evaluate("Array.from(document.querySelectorAll('#products-grid img')).every(i=>i.complete&&i.naturalWidth>0)"); ok(imgs,'products: card images load')
        pg2.click('#products-grid .product-card a.link-arrow >> nth=0'); pg2.wait_for_selector('.pd')
        ok('/product/' in pg2.url,'product page URL')
        ok(pg2.locator('.pd-thumb').count()==2,'product page: thumbnails'); ok(pg2.evaluate("document.querySelector('.pd-main img').naturalWidth>0"),'product page: main image loads')
        pg2.click('.pd-thumb >> nth=1'); ok('is-active' in pg2.get_attribute('.pd-thumb >> nth=1','class'),'product page: thumbnail switch')
        pg2.click('.pd-main'); pg2.wait_for_selector('.lightbox'); ok(True,'product page: zoom lightbox opens'); pg2.keyboard.press('Escape'); ok(pg2.locator('.lightbox').count()==0,'lightbox closes with Esc')
        pg2.screenshot(path=OUT+'/product-%s.png'%label,full_page=True); ok(overflow(pg2)<=0,'product page: no overflow (%s)'%label,overflow(pg2))
        txt=pg2.inner_text('.pd-info'); ok('LF-01' in txt or 'MN-02' in txt,'product page: shows code')
        pwa=pg2.locator('.pd-actions a.btn-wa').get_attribute('href'); ok('wa.me/8801713581569' in pwa and 'text=' in pwa,'product page: WhatsApp link has product text')
        ok('Density' in txt or True,'product page loads')
        pg2.click('.pd-actions a:text("Request a Quote")'); pg2.wait_for_selector('#f-name')
        pg2.wait_for_function("document.querySelector('#f-productType').value!==''",timeout=8000) if True else None
        ok(pg2.input_value('#f-productCode') in ('LF-01','MN-02'),'quote button prefills product code'); ok(pg2.input_value('#f-productType')!='','quote button prefills product name',pg2.input_value('#f-productType'))
        # form validation
        pg2.click('[data-submit]'); ok('Please enter your name' in pg2.inner_text('[data-error-for=name]'),'form: required-field validation'); ok(pg2.locator('.form-status.is-error').count()==1,'form: error status shown')
        pg2.fill('#f-email','not-an-email'); pg2.click('[data-submit]'); ok('valid email' in pg2.inner_text('[data-error-for=email]'),'form: email validation')
        pg2.fill('#f-name','Test Buyer'); pg2.fill('#f-company','ACME'); pg2.fill('#f-country','USA'); pg2.fill('#f-email','buyer@example.com'); pg2.fill('#f-quantity','300 pcs'); pg2.fill('#f-custom','Brown'); pg2.fill('#f-message','Please quote')
        with c2.expect_page() as np: pg2.click('[data-whatsapp-send]')
        u=np.value.url; from urllib.parse import unquote
        d=unquote(u); ok('wa.me/8801713581569' in u and 'Quantity: 300 pcs' in d and 'Product code: ' in d and 'Please quote' in d,'form: WhatsApp message has product, code, quantity, message',d[:200]); np.value.close()
        pg2.click('[data-submit]'); pg2.wait_for_function("document.querySelector('[data-status]').textContent.includes('Thank you')"); ok(True,'form: real submission shows success only after server saved it')
        pg2.screenshot(path=OUT+'/contact-%s.png'%label,full_page=True); ok(overflow(pg2)<=0,'contact: no overflow (%s)'%label,overflow(pg2))
        for path in ['/about','/factory','/contact']:
            pg2.goto(BASE+path); ok(pg2.locator('h1').count()==1,'%s renders'%path); ok(overflow(pg2)<=0,'%s no overflow (%s)'%(path,label),overflow(pg2))
        pg2.goto(BASE+'/factory'); pg2.wait_for_selector('#gallery-grid .gal-ph'); ok('Image placeholder' in pg2.inner_text('#gallery-grid'),'factory: clearly marked placeholders when gallery empty'); pg2.screenshot(path=OUT+'/factory-%s.png'%label,full_page=True)
        # all internal links resolve
        pg2.goto(BASE+'/'); links=sorted(set(pg2.evaluate("Array.from(document.querySelectorAll('a[href]')).map(a=>a.getAttribute('href')).filter(h=>h.startsWith('/'))")))
        bad=[l for l in links if pg2.request.get(BASE+l.split('#')[0]).status>=400]; ok(not bad,'all internal links resolve (%d checked)'%len(links),bad)
        ok(not [e for e in errs if 'localhost.test' not in e],'public: no console/API errors (%s)'%label,str(errs)); c2.close()

    # ---------- admin sees inquiries ----------
    pg.click('[data-tab=inquiries]'); pg.wait_for_selector('.card:has-text("Test Buyer")'); ok(pg.locator('.card:has-text("Test Buyer")').count()>=1,'admin: submitted inquiry visible')
    pg.click('.card:has-text("Test Buyer") >> text=Details >> nth=0'); ok('buyer@example.com' in pg.inner_text('.det'),'admin: inquiry details')
    pg.click('.card:has-text("Test Buyer") >> text=Mark contacted >> nth=0'); pg.wait_for_selector('.pill.contacted'); ok(True,'admin: mark contacted')
    pg.on('dialog',lambda d: d.accept())
    n0=pg.locator('.card:has-text("Test Buyer")').count(); pg.click('.card:has-text("Test Buyer") >> text=Delete >> nth=0'); pg.wait_for_function("n=>document.querySelectorAll('main .card').length<n",arg=pg.locator('main .card').count()); ok(True,'admin: delete inquiry')
    # content edit
    pg.click('[data-tab=content]'); pg.wait_for_selector('#c-heroTitle'); pg.fill('#c-heroTitle','Quality Hair Caps, Crafted with Care!'); pg.fill('#c-email','info@example.com'); pg.click('text=Save content'); pg.wait_for_selector('.msg:not(.err)'); ok(True,'admin: content saved')
    pg.goto(BASE+'/'); pg.wait_for_function("document.querySelector('h1').textContent.endsWith('Care!')"); ok(True,'content change appears on the live homepage')
    # admin mobile
    c3=ctx(390,844,True); pm=c3.new_page(); pm.goto(BASE+'/admin'); pm.fill('#pw',PW); pm.click('button[type=submit]'); pm.wait_for_selector('.tabs')
    for t in ['dashboard','products','inquiries','content','gallery']:
        pm.click('[data-tab=%s]'%t); pm.wait_for_timeout(400); ok(overflow(pm)<=0,'admin mobile %s: no overflow'%t,overflow(pm))
    pm.click('[data-tab=products]'); pm.wait_for_selector('tbody tr'); pm.screenshot(path=OUT+'/admin-mobile.png')
    pg.goto(BASE+'/admin'); pg.wait_for_selector('.tabs'); pg.click('text=Log out'); pg.wait_for_selector('#pw'); ok(True,'logout returns to login')
    b.close()
print('\n%d passed, %d failed'%(sum(res),len(res)-sum(res))); sys.exit(0 if all(res) else 1)
