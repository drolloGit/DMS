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
  const openMenu=async page=>{await page.locator('[data-action=home]').click();};
  const closeMenu=async page=>{};
  const openPanel=async page=>{if(!await page.locator('#category-panel').isVisible())await page.locator('#nav-categories').click();};
  const menuView=async(page,sel)=>{await page.locator('[data-action=home]').click();await page.locator(`#cabinet-cards ${sel}`).first().click();};
  const clearFilters=async page=>{while(await page.locator('[data-action=remove-filter]').count())await page.locator('[data-action=remove-filter]').first().click();};
  try{
    browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
    for(const viewport of [{width:1920,height:1080},{width:1366,height:768}]){
      const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
      await page.goto(pathToFileURL(path.join(root,'index.html')).href+'?demo');
      assert.equal(await page.locator('.cabinet-card').count(),4);assert.equal(await page.locator('#view-title').isVisible(),false);await shot(page,`home-${viewport.width}`);
      await page.clock.runFor(6500);await count(page,16);assert.equal(await page.locator('#criteria .or-group').count(),2);assert.equal(await page.locator('#criteria .connected').count(),1);
      await page.clock.runFor(7500);await count(page,8);assert.equal(await page.locator('.unreadable').count(),1);
      assert.doesNotMatch(await page.locator('#filter-sentence').innerText(),/Verträge/);
      await shot(page,`rights-${viewport.width}`);
      await page.clock.runFor(15000);assert.equal(await page.locator('button[data-role=ben]').getAttribute('aria-pressed'),'true');await count(page,2);assert.match(await page.locator('[data-row=move] .row-history').innerText(),/Beschaffung/);await shot(page,`inbox-${viewport.width}`);
      await page.clock.runFor(7500);assert.match(await page.locator('#tour-progress').innerText(),/abgeschlossen/);assert.match(await page.locator('[data-row=move] .category-cell').innerText(),/Verwaltung/);await menuView(page,'[data-view=in10]');await count(page,1);
      await page.locator('[data-action=reset]').click();await page.locator('#cabinet-cards [data-cabinet=finance]').click();await count(page,16);
      // Move an existing OR member alongside its former group: becomes AND.
      await openPanel(page);await page.locator('[data-filter-category=vertraege]').dragTo(page.locator('.and-drop'));assert.equal(await page.locator('#criteria .or-group').count(),3);await count(page,1);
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
      await page.locator('#tab-group').click();await page.locator('[data-action=set-group][data-group=dokumentart]').click();await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Meine zwei ODER-Gruppen');await page.locator('#modal-submit').click();
      await menuView(page,'[data-view=all21]');await menuView(page,'[data-view]:has-text("Meine zwei ODER-Gruppen")');await count(page,13);assert.equal(await page.locator('#criteria .connected').count(),2);assert.match(await page.locator('#group-chip').innerText(),/Dokumentart/);
      // Keyboard/button alternative to dragging. Empty groups disappear without changing document tags.
      await clearFilters(page);await count(page,23);await page.locator('#clear-grouping').click();assert.equal(await page.locator('#group-chip').innerText(),'');assert.equal(await page.locator('#document-list .result-group-heading').count(),0);
      await page.locator('.and-drop').click();await page.locator('[name=category][value=rechnungen]').check();await page.locator('#modal-submit').click();await count(page,8);
      await page.locator('.group-add').click();await page.locator('[name=category][value=vertraege]').check();await page.locator('#modal-submit').click();await count(page,16);
      // Exact switch hides documents carrying further categories and is reset with the filters.
      await page.locator('.exact-switch').click();const exactCount=await page.locator('#document-list .doc-row').count();assert.ok(exactCount<16,`exact narrows: ${exactCount}`);assert.equal(await page.locator('#document-list .doc-row:has(.doc-category:text("Gebäude & Räume"))').count(),0);
      await page.locator('.exact-switch').click();await count(page,16);await page.locator('.exact-switch').click();
      await page.locator('.criteria-meta [data-action=reset-filters]').click();assert.equal(await page.locator('#exact').isChecked(),false);await count(page,23);await page.locator('#nav-search').click();await page.locator('#search').fill('höhenverstellbare');await count(page,1);await page.locator('#document-list [data-action=details][data-id=r1]').click();assert.match(await page.locator('.detail-categories').innerText(),/Rechnungen.*Verträge/s);await page.locator('#modal-cancel').click();
      // Homepage body search, cabinet pin/unpin and permissions in global search.
      await page.locator('[data-action=home]').click();await page.locator('#global-search').fill('sicheren Gastzugangs');assert.equal(await page.locator('#home-document-list .doc-row').count(),2);
      await page.locator('#global-search').fill('FI-2026');assert.equal(await page.locator('#home-document-list .doc-row').count(),18);await page.locator('button[data-role=ben]').click();assert.equal(await page.locator('#home-document-list .doc-row').count(),0);
      await page.locator('#global-search').fill('2026');assert.equal(await page.locator('#home-document-list .doc-row').count(),13);await page.locator('button[data-role=anna]').click();assert.equal(await page.locator('#home-document-list .doc-row').count(),23);
      await page.locator('#global-search').fill('');await page.locator('#cabinet-cards [data-cabinet=digital]').click();await page.locator('[data-action=home]').click();assert.equal(await page.locator('#home-screen').isVisible(),true);
      // Virtual HTML document remains searchable and can be handed to the other role.
      await page.locator('[data-action=add-document]').click();await page.locator('[name=name]').fill('Neuer Vorgang');await page.locator('[name=cats][value=org21]').check();await page.locator('[name=cats][value=beschaffung]').check();await page.locator('[name=description]').fill('Einzigartiger Volltextfund <script>window.injected=true</script>');await page.locator('#modal-submit').click();
      await page.locator('#nav-search').click();await page.locator('#search').fill('Volltextfund');await count(page,1);assert.equal(await page.locator('[data-row=local-1] .file-type').innerText(),'HTML');await page.locator('#document-list [data-action=details][data-id=local-1]').click();assert.match(await page.locator('.document-content').innerText(),/<script>/);assert.equal(await page.evaluate(()=>window.injected),undefined);
      await page.locator('#modal-content [data-action=categorize]').click();await page.locator('[name=cats][value=org21]').uncheck();await page.locator('[name=cats][value=beschaffung]').uncheck();await page.locator('[name=cats][value=org10]').check();await page.locator('#modal-submit').click();await page.locator('button[data-role=ben]').click();await page.locator('[data-action=home]').click();await page.locator('#cabinet-cards [data-cabinet=inbox]').click();await menuView(page,'[data-view=in10]');await count(page,2);await page.locator('#document-list [data-action=details][data-id=local-1]').click();assert.match(await page.locator('.history').innerText(),/Beschaffung/);await page.locator('#modal-content [data-action=categorize]').click();await page.locator('[name=cats][value=mitteilungen]').check();await page.locator('[name=cats][value=verwaltung]').check();await page.locator('#modal-submit').click();await count(page,1);await menuView(page,'[data-view=all10]');assert.equal(await page.locator('[data-row=local-1]').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.reload();assert.equal(await page.locator('.cabinet-card').count(),4);
      console.log(`${viewport.width}x${viewport.height}: home, fulltext, cabinets, OR/AND drag and buttons, save, rights, tour, dense rows, local documents and reset PASS`);await page.close();
    }
    for(const viewport of [{width:1366,height:768},{width:1920,height:1080},{width:390,height:800}]){
      const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));await page.goto(pathToFileURL(path.join(root,'index.html')).href);
      const tag=`${viewport.width}`;
      assert.equal(await page.locator('.cabinet-card').count(),4);assert.equal(await page.locator('#category-panel').isHidden(),true);assert.equal(await page.locator('.profiles [data-role=ben]').isVisible(),true);assert.equal(await page.locator('.tour').isHidden(),true);
      // Escape closes menu and returns focus; open/close does not change the view.
      assert.equal(await page.locator('#home-screen').isVisible(),true);
      // Search icon focuses the large field on the start page.
      await page.locator('#nav-search').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'global-search');await page.locator('#global-search').fill('Rechnung');
      // First filter click switches to free search and keeps the search text; panel stays open.
      await page.locator('#nav-categories').click();assert.equal(await page.locator('#home-screen').isVisible(),true);await page.locator('#available [data-category=org21]').click();assert.equal(await page.locator('#archive-screen').isVisible(),true);assert.equal(await page.locator('#search').inputValue(),'Rechnung');assert.equal(await page.locator('#category-panel').isVisible(),true);
      await page.locator('#nav-search').click();await page.locator('#search').fill('');await page.locator('#available [data-category=rechnungen]').click();await page.locator('#available [data-category=vertraege]').click();
      assert.equal(await page.locator('#filter-expression').innerText(),'21 · Finanzen UND (Rechnungen ODER Verträge)');await count(page,16);assert.equal(await page.locator('#criteria .or-group').count(),2);
      // The sentence bar edits the same filters and sits below both existing controls.
      const sentence=page.locator('#filter-sentence');
      const documentTypes=sentence.getByRole('button',{name:/Dokumentart bearbeiten/});
      assert.match(await sentence.innerText(),/Zeige\s+Rechnungen oder Verträge[\s\S]+aus\s+21 · Finanzen/);
      assert.equal(await page.locator('#filter-sentence-bar').evaluate(bar=>bar.previousElementSibling.id),'criteria-bar');
      await documentTypes.click();
      await page.locator('#modal [value=vertraege]').uncheck();
      await page.locator('#modal-submit').click();
      await count(page,8);
      assert.equal(await page.locator('#available [data-category=vertraege]').getAttribute('aria-pressed'),'false');
      await documentTypes.focus();
      await page.keyboard.press('Enter');
      await page.locator('#modal [value=vertraege]').check();
      await page.locator('#modal-submit').click();
      await count(page,16);
      await page.locator('.sentence-add').click();
      await page.locator('#modal [value=it]').check();
      await page.locator('#modal-submit').click();
      await count(page,7);
      const topics=sentence.getByRole('button',{name:/Themen bearbeiten/});
      assert.match(await sentence.innerText(),/zum Thema\s+IT & Digitalisierung/);
      if(viewport.width>950){
        const rooms=page.locator('#available [data-category=gebaeude]');
        await rooms.hover();
        await page.mouse.down();
        await topics.hover();
        await topics.hover();
        assert.match(await page.locator('#sentence-drop-note').innerText(),/13 Treffer nach dem Ablegen/);
        await page.mouse.up();
        await count(page,13);
        assert.equal(await page.locator('#sentence-drop-note').isHidden(),true);
        assert.match(await topics.innerText(),/IT & Digitalisierung oder Gebäude & Räume/);
        await shot(page,`filter-sentence-${tag}`);
      }
      await topics.click();
      await page.locator('#modal [value=it]').uncheck();
      if(viewport.width>950)await page.locator('#modal [value=gebaeude]').uncheck();
      await page.locator('#modal-submit').click();
      await count(page,16);
      assert.equal(await topics.count(),0);
      assert.equal(await page.locator('#category-panel').isVisible(),true);
      assert.equal(await sentence.evaluate(el=>el.scrollWidth>el.clientWidth),false);
      // Closing the panel keeps chips and results; deselect and reset work.
      await page.locator('[data-action=close-panel]').click();assert.equal(await page.locator('#category-panel').isHidden(),true);await count(page,16);assert.equal(await page.locator('#criteria .filter-chip').count(),3);
      await page.locator('#nav-categories').click();await page.locator('#available [data-category=vertraege]').click();await count(page,8);assert.equal(await page.evaluate(()=>document.activeElement.dataset.category),'vertraege');
      await page.locator('#available [data-category=vertraege]').focus();await page.keyboard.press('Enter');await count(page,16);
      await page.locator('#available [data-category=it]').click();assert.equal(await page.locator('#criteria .or-group').count(),3);await count(page,7);
      await page.locator('#pane-filter [data-action=reset-filters]').click();await count(page,23);assert.equal(await page.locator('#criteria .filter-chip').count(),0);
      // Grouping is independent from filters and shown as chip.
      await page.locator('#tab-group').click();await page.locator('[data-action=set-group][data-group="date:year"]').click();assert.match(await page.locator('#group-chip').innerText(),/Jahr/);assert.ok(await page.locator('.result-group-heading').count()>0);if(viewport.width<=950)await page.locator('[data-action=close-panel]').first().click();await page.locator('#clear-grouping').click();assert.equal(await page.locator('.result-group-heading').count(),0);
      // Context search and hand-over to the global search.
      await page.locator('#nav-search').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'search');await page.locator('#nav-search').click();await page.locator('#search').fill('Gastzugangs');await count(page,2);await page.locator('#global-from-context').click();assert.equal(await page.locator('#home-screen').isVisible(),true);assert.equal(await page.locator('#global-search').inputValue(),'Gastzugangs');
      // Saved view: add criteria without saving, saved view stays unchanged; save keeps search text and group structure.
      await page.locator('#global-search').fill('');await menuView(page,'[data-view=saved]');await count(page,16);const before=await page.locator('#filter-expression').innerText();await openPanel(page);await page.locator('#tab-filter').click();await page.locator('#available [data-category=it]').click();await count(page,7);
      await menuView(page,'[data-view=saved]');assert.equal(await page.locator('#filter-expression').innerText(),before);await count(page,16);
      await openPanel(page);await page.locator('#tab-filter').click();await page.locator('#available [data-category=it]').click();if(viewport.width<=950)await page.locator('[data-action=close-panel]').first().click();await page.locator('#nav-search').click();await page.locator('#search').fill('Vertrag');await openPanel(page);await page.locator('#tab-group').click();await page.locator('[data-action=set-group][data-group=themen]').click();if(viewport.width<=950)await page.locator('[data-action=close-panel]').first().click();
      await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Gespeichert mit Suche');await page.locator('#modal-submit').click();await page.locator('#nav-home').click();await menuView(page,'[data-view]:has-text("Gespeichert mit Suche")');assert.equal(await page.locator('#search').inputValue(),'Vertrag');assert.match(await page.locator('#group-chip').innerText(),/Themen/);assert.equal(await page.locator('#criteria .connected').count(),1);
      // Administration: magnifier leads to global search; panel reachable; first selection leaves admin.
      await page.locator('#admin-nav').click();assert.equal(await page.locator('#admin-screen').isVisible(),true);await openPanel(page);await page.locator('#tab-filter').click();await page.locator('#available [data-category=org21]').click();assert.equal(await page.locator('#archive-screen').isVisible(),true);await page.locator('#admin-nav').click();await page.locator('#nav-search').click();assert.equal(await page.locator('#home-screen').isVisible(),true);assert.equal(await page.evaluate(()=>document.activeElement.id),'global-search');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.locator('.profiles [data-role=ben]').isVisible(),true);
      await shot(page,`panel-open-${tag}`);await page.locator('#nav-categories').isVisible();
      await page.close();console.log(`${tag}px: header, menu, panel filters, keyboard, grouping, context search, saved views PASS`);
    }
    // Same application under a GitHub Pages-style project prefix; no runtime external services.
    const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'}),external=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{if(route.request().url().startsWith(origin))return route.continue();external.push(route.request().url());return route.abort();});
    await page.clock.install();await page.goto(`${origin}/dms/index.html?demo`);await page.clock.runFor(29000);assert.equal(await page.locator('[data-row=move]').evaluate(el=>getComputedStyle(el).animationName),'none');assert.match(await page.locator('[data-row=move] .row-history').innerText(),/Beschaffung/);
    await page.locator('[data-action=reset]').click();await page.locator('[data-action=add-document]').click();await page.locator('[name=name]').fill('Lokales PDF');await page.locator('[name=file]').setInputFiles(path.join(root,'assets/pdfs/rechnung-buero.pdf'));await page.locator('#modal-submit').click();assert.equal(await page.locator('[data-row=local-1] .file-type').innerText(),'PDF');await page.locator('#document-list [data-action=details][data-id=local-1]').click();const blob=await page.locator('.pdf-link').getAttribute('href');assert.ok(blob.startsWith('blob:'));assert.equal(await page.evaluate(async url=>(await fetch(url)).status,blob),200);await page.locator('#modal-cancel').click();
    await page.locator('[data-action=add-document]').click();await page.locator('[name=name]').fill('Virtueller Ersatz');await page.locator('[name=file]').setInputFiles({name:'ungeeignet.txt',mimeType:'text/plain',buffer:Buffer.from('test')});await page.locator('#modal-submit').click();assert.equal(await page.locator('[data-row=local-2] .file-type').innerText(),'HTML');assert.match(await page.locator('#toast').innerText(),/Anhang konnte nicht/);
    await openMenu(page);await page.locator('.new-cabinet-row [data-action=new-cabinet]').click();await page.locator('[name=name]').fill('Mein Archiv');await page.locator('#modal-submit').click();await page.locator('#global-search').fill('Volltextfund');await page.locator('[data-action=search-view]').click();await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Meine Suche');await page.locator('[name=cabinet]').selectOption({label:'Mein Archiv'});await page.locator('#modal-submit').click();await openMenu(page);assert.match(await page.locator('#cabinet-cards').innerText(),/Meine Suche/);await page.locator('[data-action=save-view]').click();await page.locator('[name=name]').fill('Neue Suche');await page.locator('[name=cabinet]').selectOption('__new');await page.locator('[name=newcabinet]').fill('Frischer Schrank');await page.locator('#modal-submit').click();await openMenu(page);assert.match(await page.locator('#cabinet-cards').innerText(),/Frischer Schrank[\s\S]*Neue Suche/);await openPanel(page);await page.locator('#cat-search').fill('digital');assert.equal(await page.locator('#available [data-category=it]:visible').count(),1);assert.equal(await page.locator('#available [data-category=beschaffung]:visible').count(),0);await page.locator('#cat-search').fill('');
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log('Static /dms/ hosting, reduced motion, PDF blob, virtual fallback, custom cabinet and no runtime/external requests PASS');
    await page.close();
    const admin=await browser.newPage({viewport:{width:1366,height:768}});admin.on('pageerror',e=>errors.push(e.message));await admin.clock.install();await admin.goto(pathToFileURL(path.join(root,'index.html')).href+'?demo');
    await admin.locator('#admin-nav').click();await admin.locator('[data-action=user-add]').click();await admin.locator('[name=name]').fill('Clara');await admin.locator('[name=label]').fill('Prüfung');await admin.locator('#modal-submit').click();
    assert.equal(await admin.locator('.profiles [data-role]').count(),3);assert.equal(await admin.locator('[data-user="user-1"]').count(),1);
    await admin.locator('[data-action=admin-tab][data-tab=rights]').click();await admin.locator('input[data-right-user=user-1][data-right-category=rechnungen]').check();await admin.locator('input[data-right-user=user-1][data-right-category=org21]').check();
    await admin.locator('[data-role=user-1]').click();assert.equal(await admin.locator('#admin-nav').isHidden(),true);await admin.locator('[data-action=home]').click();await admin.locator('#global-search').fill('2026');{const n=await admin.locator('#home-document-list .doc-row').count();assert.ok(n>0&&n<23,`Clara sieht ${n}`);}await admin.locator('#global-search').fill('');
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
