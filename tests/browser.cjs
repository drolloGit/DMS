/* Optional development checks: requires Playwright and an installed Edge browser. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
fs.mkdirSync(path.join(root,'tmp'),{recursive:true});

(async()=>{
  const server=http.createServer((req,res)=>{
    const relative=decodeURIComponent(req.url.split('?')[0]).replace(/^\/dms\//,'');
    const file=path.resolve(root,relative);
    if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.pdf':'application/pdf'})[path.extname(file)]||'application/octet-stream');res.end(data);});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`,errors=[];
  let browser;
  const shot=(page,name)=>page.screenshot({path:path.join(root,`tmp/${name}.png`),fullPage:true});
  const count=async(page,n)=>assert.equal(await page.locator('#document-list .doc-row').count(),n);
  const clearFilters=async page=>{while(await page.locator('[data-action=remove-filter]').count())await page.locator('[data-action=remove-filter]').first().click();};
  try{
    browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
    for(const viewport of [{width:1920,height:1080},{width:1366,height:768}]){
      const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
      await page.goto(pathToFileURL(path.join(root,'index.html')).href+'?demo');
      assert.equal(await page.locator('.cabinet-card').count(),4);assert.equal(await page.locator('#cabinets .cabinet').count(),0);assert.match(await page.locator('#view-description').innerText(),/23 Dokumente/);await shot(page,`home-${viewport.width}`);
      await page.clock.runFor(6500);await count(page,16);assert.equal(await page.locator('#criteria .or-group').count(),2);assert.equal(await page.locator('#criteria .connected').count(),1);
      await page.clock.runFor(7500);await count(page,8);assert.equal(await page.locator('.unreadable').count(),1);await shot(page,`rights-${viewport.width}`);
      await page.clock.runFor(15000);assert.equal(await page.locator('button[data-role=ben]').getAttribute('aria-pressed'),'true');await count(page,2);assert.match(await page.locator('[data-row=move] .row-history').innerText(),/Beschaffung/);await shot(page,`inbox-${viewport.width}`);
      await page.clock.runFor(7500);assert.match(await page.locator('#tour-progress').innerText(),/abgeschlossen/);assert.match(await page.locator('[data-row=move] .category-cell').innerText(),/Verwaltung/);await page.locator('#cabinets [data-view=in10]').click();await count(page,1);
      await page.locator('[data-action=reset]').click();await page.locator('#cabinet-cards [data-cabinet=finance]').click();assert.equal(await page.locator('#cabinets .cabinet').count(),1);await count(page,16);
      // Move an existing OR member alongside its former group: becomes AND.
      await page.locator('[data-filter-category=vertraege]').dragTo(page.locator('.and-drop'));assert.equal(await page.locator('#criteria .or-group').count(),3);await count(page,1);
      // Merge it back by dropping on another criterion.
      await page.locator('[data-filter-category=vertraege]').dragTo(page.locator('[data-filter-category=rechnungen]'));assert.equal(await page.locator('#criteria .or-group').count(),2);await count(page,16);
      // A second independent OR group: (invoices OR contracts) AND (IT OR rooms).
      await page.locator('#available [data-category=it]').dragTo(page.locator('.and-drop'));
      await page.locator('#available [data-category=gebaeude]').dragTo(page.locator('[data-filter-category=it]'));
      assert.equal(await page.locator('#criteria .connected').count(),2);await count(page,13);assert.match(await page.locator('#filter-expression').innerText(),/UND \(IT & Digitalisierung ODER Gebäude & Räume\)/);
      // Duplicate within a group is ignored. Moving the first member into a new group is supported.
      await page.locator('#available [data-category=it]').dragTo(page.locator('[data-filter-category=gebaeude]'));assert.equal(await page.locator('[data-filter-category=it]').count(),1);
      await shot(page,`filters-${viewport.width}`);
      const rowHeight=await page.locator('#document-list .doc-row').first().evaluate(el=>el.getBoundingClientRect().height);assert.ok(rowHeight<=65,`compact row height: ${rowHeight}`);
      assert.equal(await page.locator('#preview').count(),0);assert.equal(await page.locator('#document-list .file-type.html').count()>0,true);assert.equal(await page.locator('#document-list .file-type.pdf').count()>0,true);
      // Persist the logical expression and result grouping, then reopen.
      await page.locator('#result-group').selectOption('dokumentart');await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Meine zwei ODER-Gruppen');await page.locator('#modal-submit').click();
      await page.locator('#cabinets [data-view=all21]').click();await page.getByRole('button',{name:'≡ Meine zwei ODER-Gruppen'}).click();await count(page,13);assert.equal(await page.locator('#criteria .connected').count(),2);assert.equal(await page.locator('#result-group').inputValue(),'dokumentart');
      // Keyboard/button alternative to dragging. Empty groups disappear without changing document tags.
      await clearFilters(page);await count(page,23);await page.locator('#clear-grouping').click();assert.equal(await page.locator('#result-group').inputValue(),'');assert.equal(await page.locator('#document-list .result-group-heading').count(),0);
      await page.locator('.and-drop').click();await page.locator('[name=category]').selectOption('rechnungen');await page.locator('#modal-submit').click();await count(page,8);
      await page.locator('.group-add').click();await page.locator('[name=category]').selectOption('vertraege');await page.locator('#modal-submit').click();await count(page,16);
      await clearFilters(page);await page.locator('#available [data-category=organisation]').click();await count(page,23);await page.locator('#search').fill('höhenverstellbare');await count(page,1);await page.locator('#document-list [data-action=details][data-id=r1]').click();assert.match(await page.locator('.detail-categories').innerText(),/Rechnungen.*Verträge/s);await page.locator('#modal-cancel').click();
      // Homepage body search, cabinet pin/unpin and permissions in global search.
      await page.locator('[data-action=home]').click();await page.locator('#global-search').fill('sicheren Gastzugangs');assert.equal(await page.locator('#home-document-list .doc-row').count(),2);
      await page.locator('#global-search').fill('FI-2026');assert.equal(await page.locator('#home-document-list .doc-row').count(),18);await page.locator('button[data-role=ben]').click();assert.equal(await page.locator('#home-document-list .doc-row').count(),0);
      await page.locator('#global-search').fill('2026');assert.equal(await page.locator('#home-document-list .doc-row').count(),13);await page.locator('button[data-role=anna]').click();assert.equal(await page.locator('#home-document-list .doc-row').count(),23);
      await page.locator('#global-search').fill('');await page.locator('#cabinet-cards [data-cabinet=digital]').click();assert.equal(await page.locator('#cabinets .cabinet').count(),2);await page.locator('[data-action=unpin][data-cabinet-id=digital]').click();assert.equal(await page.locator('#cabinets .cabinet').count(),1);assert.equal(await page.locator('#home-screen').isVisible(),true);
      // Virtual HTML document remains searchable and can be handed to the other role.
      await page.locator('[data-action=add-document]').click();await page.locator('[name=name]').fill('Neuer Vorgang');await page.locator('[name=cats][value=org21]').check();await page.locator('[name=cats][value=beschaffung]').check();await page.locator('[name=description]').fill('Einzigartiger Volltextfund <script>window.injected=true</script>');await page.locator('#modal-submit').click();
      await page.locator('#search').fill('Volltextfund');await count(page,1);assert.equal(await page.locator('[data-row=local-1] .file-type').innerText(),'HTML');await page.locator('#document-list [data-action=details][data-id=local-1]').click();assert.match(await page.locator('.document-content').innerText(),/<script>/);assert.equal(await page.evaluate(()=>window.injected),undefined);
      await page.locator('#modal-content [data-action=categorize]').click();await page.locator('[name=cats][value=org21]').uncheck();await page.locator('[name=cats][value=beschaffung]').uncheck();await page.locator('[name=cats][value=org10]').check();await page.locator('#modal-submit').click();await page.locator('button[data-role=ben]').click();await page.locator('[data-action=home]').click();await page.locator('#cabinet-cards [data-cabinet=inbox]').click();await page.locator('#cabinets [data-view=in10]').click();await count(page,2);await page.locator('#document-list [data-action=details][data-id=local-1]').click();assert.match(await page.locator('.history').innerText(),/Beschaffung/);await page.locator('#modal-content [data-action=categorize]').click();await page.locator('[name=cats][value=mitteilungen]').check();await page.locator('[name=cats][value=verwaltung]').check();await page.locator('#modal-submit').click();await count(page,1);await page.locator('#cabinets [data-view=all10]').click();assert.equal(await page.locator('[data-row=local-1]').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.reload();assert.match(await page.locator('#view-description').innerText(),/23 Dokumente/);assert.equal(await page.locator('#cabinets .cabinet').count(),0);
      console.log(`${viewport.width}x${viewport.height}: home, fulltext, cabinets, OR/AND drag and buttons, save, rights, tour, dense rows, local documents and reset PASS`);await page.close();
    }
    // Same application under a GitHub Pages-style project prefix; no runtime external services.
    const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'}),external=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{if(route.request().url().startsWith(origin))return route.continue();external.push(route.request().url());return route.abort();});
    await page.clock.install();await page.goto(`${origin}/dms/index.html?demo`);await page.clock.runFor(29000);assert.equal(await page.locator('[data-row=move]').evaluate(el=>getComputedStyle(el).animationName),'none');assert.match(await page.locator('[data-row=move] .row-history').innerText(),/Beschaffung/);
    await page.locator('[data-action=reset]').click();await page.locator('[data-action=add-document]').click();await page.locator('[name=name]').fill('Lokales PDF');await page.locator('[name=file]').setInputFiles(path.join(root,'assets/pdfs/rechnung-buero.pdf'));await page.locator('#modal-submit').click();assert.equal(await page.locator('[data-row=local-1] .file-type').innerText(),'PDF');await page.locator('#document-list [data-action=details][data-id=local-1]').click();const blob=await page.locator('.pdf-link').getAttribute('href');assert.ok(blob.startsWith('blob:'));assert.equal(await page.evaluate(async url=>(await fetch(url)).status,blob),200);await page.locator('#modal-cancel').click();
    await page.locator('[data-action=add-document]').click();await page.locator('[name=name]').fill('Virtueller Ersatz');await page.locator('[name=file]').setInputFiles({name:'ungeeignet.txt',mimeType:'text/plain',buffer:Buffer.from('test')});await page.locator('#modal-submit').click();assert.equal(await page.locator('[data-row=local-2] .file-type').innerText(),'HTML');assert.match(await page.locator('#toast').innerText(),/Anhang konnte nicht/);
    await page.locator('[data-action=new-cabinet]').click();await page.locator('[name=name]').fill('Mein Archiv');await page.locator('#modal-submit').click();await page.locator('#global-search').fill('Volltextfund');await page.locator('[data-action=search-view]').click();await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Meine Suche');await page.locator('[name=cabinet]').selectOption({label:'Mein Archiv'});await page.locator('#modal-submit').click();assert.match(await page.locator('#cabinets').innerText(),/Meine Suche/);await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Neue Suche');await page.locator('[name=cabinet]').selectOption('__new');await page.locator('[name=newcabinet]').fill('Frischer Schrank');await page.locator('#modal-submit').click();assert.match(await page.locator('#cabinets').innerText(),/Frischer Schrank[\s\S]*Neue Suche/);await page.locator('#cat-search').fill('digital');assert.equal(await page.locator('#available [data-category=it]:visible').count(),1);assert.equal(await page.locator('#available [data-category=beschaffung]:visible').count(),0);await page.locator('#cat-search').fill('');
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log('Static /dms/ hosting, reduced motion, PDF blob, virtual fallback, custom cabinet and no runtime/external requests PASS');
    await page.close();
    const admin=await browser.newPage({viewport:{width:1366,height:768}});admin.on('pageerror',e=>errors.push(e.message));await admin.clock.install();await admin.goto(pathToFileURL(path.join(root,'index.html')).href+'?demo');
    await admin.locator('#admin-nav').click();await admin.locator('[data-action=user-add]').click();await admin.locator('[name=name]').fill('Clara');await admin.locator('[name=label]').fill('Prüfung');await admin.locator('#modal-submit').click();
    assert.equal(await admin.locator('.profiles [data-role]').count(),3);assert.equal(await admin.locator('[data-user="user-1"]').count(),1);
    await admin.locator('[data-action=admin-tab][data-tab=rights]').click();await admin.locator('input[data-right-user=user-1][data-right-category=rechnungen]').check();await admin.locator('input[data-right-user=user-1][data-right-category=org21]').check();
    await admin.locator('[data-role=user-1]').click();assert.equal(await admin.locator('#admin-nav').isHidden(),true);await admin.locator('[data-action=home]').click();assert.match(await admin.locator('#view-description').innerText(),/^\d+ Dokumente für Clara/);assert.notEqual(await admin.locator('#view-description').innerText(),'0 Dokumente für Clara. Finden, ordnen und gemeinsam weiterarbeiten.');
    await admin.locator('[data-role=anna]').click();await admin.locator('#admin-nav').click();await admin.locator('[data-action=admin-tab][data-tab=categories]').click();
    assert.equal(await admin.locator('[data-action=cat-delete][data-id=vertraege]').isDisabled(),true);
    await admin.locator('[data-action=cat-add][data-parent=themen]').click();await admin.locator('[name=name]').fill('Personal');await admin.locator('#modal-submit').click();assert.match(await admin.locator('.category-admin').innerText(),/Personal/);
    await admin.locator('[data-action=cat-delete][data-id=cat-1]').click();await admin.locator('#modal-submit').click();assert.doesNotMatch(await admin.locator('.category-admin').innerText(),/Personal/);
    await admin.locator('[data-action=cat-add][data-parent=themen]').click();await admin.locator('[name=name]').fill('Rechnung');await admin.locator('#modal-submit').click();
    await admin.locator('[data-action=cat-merge][data-id=cat-2]').click();await admin.locator('[name=target]').selectOption('rechnungen');await admin.locator('#modal-submit').click();assert.equal(await admin.locator('[data-action=cat-merge][data-id=cat-2]').count(),0);
    await admin.locator('[data-action=cat-merge][data-id=beschaffung]').click();await admin.locator('[name=target]').selectOption('it');await admin.locator('#modal-submit').click();
    await admin.locator('[data-action=home]').click();await admin.locator('#global-search').fill('Arbeitsplätze');assert.equal(await admin.locator('[data-row=move] .doc-category').allInnerTexts().then(a=>a.includes('IT & Digitalisierung')),true);
    await admin.locator('#admin-nav').click();
    await admin.locator('[data-action=admin-tab][data-tab=users]').click();assert.equal(await admin.locator('[data-user=anna] [data-action=user-delete]').isDisabled(),true);await admin.locator('[data-user=user-1] [data-action=user-delete]').click();await admin.locator('#modal-submit').click();assert.equal(await admin.locator('.profiles [data-role]').count(),2);
    await admin.locator('[data-action=reset]').click();assert.equal(await admin.locator('.profiles [data-role]').count(),2);
    assert.deepEqual(errors,[]);console.log('Admin: users, rights and categories PASS');await admin.close();
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exit(1);});
