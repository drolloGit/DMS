/* Shared, in-memory demo state. No storage, network API or authentication. */
(() => {
'use strict';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),clone=v=>JSON.parse(JSON.stringify(v));
let categories=clone(window.DMS_DATA.categories),profiles=clone(window.DMS_DATA.profiles);
const roots=()=>Object.keys(categories).filter(id=>categories[id].root),children=id=>Object.keys(categories).filter(c=>categories[c].parent===id);
const groupsOf=d=>[...new Set(d.cats.map(id=>categories[id]?.parent))];
let groupCounter=0,documentCounter=0,cabinetCounter=0,viewCounter=0,categoryCounter=0,userCounter=0,profilesKey='';
const group=(...ids)=>({id:`g${++groupCounter}`,categories:ids});
function initial(){return {role:'anna',adminTab:'users',docs:window.DMS_DATA.documents(),cabinets:window.DMS_DATA.cabinets(group),page:'home',opened:[],viewId:null,filters:[],resultGroup:'',without:[],query:'',globalQuery:'',selected:null,arrival:null};}
let state=initial(),tour={running:true,step:0,timer:null},dialogAction=null,toastTimer,dragPayload=null;
const localUrls=new Set();
function readableCategory(id){return categories[id]?.root?children(id).some(readableCategory):(profiles[state.role]?.rights||[]).includes(id);}
function canRead(d){return groupsOf(d).every(g=>d.cats.some(id=>categories[id]?.parent===g&&readableCategory(id)));}
function matchesCategory(d,id){return categories[id]?.root?children(id).some(child=>readableCategory(child)&&d.cats.includes(child)):d.cats.includes(id);}
function activeGroups(filters){return filters.map(g=>g.categories.filter(readableCategory)).filter(ids=>ids.length);}
function fold(text){return String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ß/g,'ss').toLocaleLowerCase('de');}
function fileType(d){return d.pdf||d.fileUrl?'PDF':'HTML';}
function matchesText(d,query){const text=fold([d.title,d.ref,d.vendor,d.description,d.fileName,d.pdf,fileType(d),...d.cats.filter(readableCategory).map(id=>categories[id].name)].join(' '));return fold(query).trim().split(/\s+/).filter(Boolean).every(term=>text.includes(term));}
function results({filters=state.filters,without=state.without,query=state.query}={}){const groups=activeGroups(filters);return state.docs.filter(d=>canRead(d)&&without.every(r=>!d.cats.some(c=>categories[c]?.parent===r))&&groups.every(ids=>ids.some(id=>matchesCategory(d,id)))&&matchesText(d,query));}
function currentView(){return state.cabinets.flatMap(c=>c.views).find(v=>v.id===state.viewId);}
function pinCabinet(id){if(!state.opened.includes(id))state.opened.push(id);}
function openView(id){const c=state.cabinets.find(c=>c.views.some(v=>v.id===id)),v=c?.views.find(v=>v.id===id);if(!v)return;pinCabinet(c.id);Object.assign(state,{page:'archive',viewId:id,filters:clone(v.filters),resultGroup:v.resultGroup||'',without:[...(v.without||[])],query:v.query||''});$('#search').value=state.query;render();}
function goHome(){state.page='home';state.selected=null;$('#global-search').value=state.globalQuery;render();}
function switchRole(role){if(!profiles[role])return;state.role=role;render();if(state.arrival&&results().some(d=>d.id===state.arrival)){state.selected=state.arrival;render();}}
function setRight(granted){const p=profiles.anna;if(!p)return;p.rights=p.rights.filter(id=>id!=='vertraege');if(granted)p.rights.push('vertraege');render();}
function setCategories(id,ids){
  const d=state.docs.find(d=>d.id===id);if(!d||!canRead(d))return false;
  const valid=[...new Set(ids)].filter(c=>categories[c]&&!categories[c].root),removed=d.cats.filter(c=>!valid.includes(c));
  d.cats=valid;d.previous=[...new Set([...(d.previous||[]),...removed.map(c=>categories[c].name)])].filter(name=>!d.cats.some(c=>categories[c].name===name));state.arrival=id;render();return true;
}
function categorize(id,cat){const d=state.docs.find(d=>d.id===id);return Boolean(d&&categories[cat]&&setCategories(id,[...d.cats,cat]));}
function categoryChecklist(selected=[]){return `<fieldset class="category-checklist"><legend>Kategorien</legend>${roots().map(root=>{const items=children(root);return items.length?`<div class="checklist-group"><strong>${esc(categories[root].name)}</strong>${items.map(id=>`<label class="check-row"><input type="checkbox" name="cats" value="${id}" ${selected.includes(id)?'checked':''}> ${esc(categories[id].name)}</label>`).join('')}</div>`:'';}).join('')||'<p class="muted">Keine Kategorien vorhanden.</p>'}</fieldset>`;}function releaseFiles(){for(const url of localUrls)URL.revokeObjectURL(url);localUrls.clear();}
function addDocument(f){
  const cats=[...new Set(f.getAll('cats'))].filter(c=>categories[c]&&!categories[c].root);
  const file=f.get('file');let url=null,fallback=false;
  if(file?.size){if(file.size<=20*1024*1024&&/\.pdf$/i.test(file.name)&&(!file.type||file.type==='application/pdf')){try{url=URL.createObjectURL(file);localUrls.add(url);}catch{fallback=true;}}else fallback=true;}
  const id=`local-${++documentCounter}`;state.docs.unshift({id,title:f.get('name').trim(),ref:`DEMO-${String(documentCounter).padStart(4,'0')}`,date:new Date().toLocaleDateString('de-DE'),cats,description:f.get('description').trim(),vendor:'LOKALES DOKUMENT',fileUrl:url,fileName:url?file.name:null,local:true});
  Object.assign(state,{page:'archive',viewId:null,filters:[],resultGroup:'',without:[],query:''});$('#search').value='';state.selected=id;state.arrival=id;render();notify(fallback?'Als HTML-Dokument hinzugefügt. Der Anhang konnte nicht übernommen werden.':'Dokument lokal hinzugefügt. Beim Neustart wird es entfernt.');
}
function reset(run=false){clearTimeout(tour.timer);releaseFiles();groupCounter=0;documentCounter=0;cabinetCounter=0;viewCounter=0;categoryCounter=0;userCounter=0;categories=clone(window.DMS_DATA.categories);profiles=clone(window.DMS_DATA.profiles);state=initial();tour={running:run,step:0,timer:null};$('#search').value='';$('#global-search').value='';$('#modal').close();$('.category-picker').open=false;render();if(run)schedule();}
function notify(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);}
function pause(){tour.running=false;clearTimeout(tour.timer);renderTour();}
const scenes=[
  {number:'01',title:'Anna · 21 · Finanzen',text:'Willkommen im Archiv. Die Volltextsuche findet lesbare Dokumente. Ein geöffneter Aktenschrank bleibt links im Menü. Anna und Ben arbeiten mit demselben Datenstand.',action:()=>{}},
  {number:'01',title:'Eine Organisation UND eine ODER-Gruppe',text:'Anna sieht 21 · Finanzen UND (Rechnungen ODER Verträge). Die verbundenen Kategorien bilden eine ODER-Gruppe. Daneben steht die separate Organisationskategorie mit UND.',action:()=>openView('saved')},
  {number:'01',title:'Ein Recht entfällt. Die Ansicht bleibt verständlich.',text:'Annas Leserecht für Verträge wird entzogen. Der gespeicherte Filter bleibt mit Ausrufezeichen sichtbar und wird übersprungen. Lesbare Rechnungen bleiben in der Liste.',action:()=>setRight(false)},
  {number:'02',title:'Anna gibt ein Dokument weiter.',text:'Beschaffung · Neue Arbeitsplätze trägt die Kategorien 21 · Finanzen und Beschaffung. Anna ersetzt sie durch 10 · Zentrale Dienste. Dort fehlt noch eine Dokumentart, also landet es im Posteingang.',action:()=>{openView('purchasing');state.selected='move';render();}},
  {number:'02',title:'Ben · Posteingang',text:'Dasselbe Dokument, eine andere Perspektive: Ben sieht im Posteingang Dokumente seiner Einheit ohne Dokumentart. Der Hinweis auf die frühere Zuordnung Beschaffung bleibt direkt an der Zeile sichtbar.',action:()=>{setCategories('move',['org10']);switchRole('ben');openView('in10');state.selected='move';render();}},
  {number:'02',title:'Gesichtet, zugeordnet, nachvollziehbar.',text:'Ben ordnet das Dokument als Mitteilung der Kategorie Verwaltung zu. Es verlässt den Posteingang und bleibt unter Alle Dokumente · 10 auffindbar. Jetzt kannst du selbst ausprobieren.',action:()=>{categorize('move','mitteilungen');categorize('move','verwaltung');openView('all10');state.selected='move';render();}}
];
function schedule(){clearTimeout(tour.timer);if(!tour.running)return;tour.timer=setTimeout(()=>{if(tour.step<scenes.length-1){tour.step++;scenes[tour.step].action();if(tour.step===scenes.length-1)tour.running=false;render();schedule();}},tour.step===0?6500:7500);}
function renderTour(){const s=scenes[tour.step],finished=tour.step===scenes.length-1;document.body.classList.toggle('tour-running',tour.running);$('.tour').classList.toggle('paused',!tour.running);$('#tour-number').textContent=s.number;$('#tour-title').textContent=s.title;$('#tour-text').textContent=s.text;$('#tour-progress').textContent=tour.running?`${tour.step+1} / ${scenes.length} · Automatische Vorführung`:`${profiles[state.role].name} · ${profiles[state.role].label} · ${finished?'Vorführung abgeschlossen':'Selbst erkunden'}`;$('#tour-toggle').textContent=tour.running?'Ⅱ Anhalten':finished?'↻ Erneut ansehen':'▶ Fortsetzen';$('#progress-fill').style.width=`${(tour.step+1)/scenes.length*100}%`;}
const warning='Du hast keine Leserechte mehr für diese Kategorie. Die Suche überspringt dieses Kriterium.';
function criterionWarning(id){return warning;}
function filterChip(id,gid){const readable=readableCategory(id);return `<span class="filter-chip ${readable?'':'unreadable'}" draggable="${readable}" data-filter-category="${id}" data-source-group="${gid}"><span>${esc(categories[id].name)}</span>${readable?'':`<span class="warn-icon" tabindex="0" title="${criterionWarning(id)}" aria-label="${criterionWarning(id)}">!</span>`}<button type="button" data-action="remove-filter" data-category-id="${id}" data-group-id="${gid}" aria-label="Filter ${esc(categories[id].name)} entfernen">×</button></span>`;}
function expression(filters){return filters.map(g=>{const names=g.categories.map(id=>`${categories[id].name}${!readableCategory(id)?' (!)':''}`);return names.length>1?`(${names.join(' ODER ')})`:names[0];}).join(' UND ');}
function renderFilters(){
  $('#clear-grouping').hidden=!state.resultGroup;
  $('#criteria').innerHTML=state.filters.map(g=>`<div class="and-slot" data-insert-before="${g.id}" aria-label="Neue UND-Gruppe hier ablegen"><span>UND</span></div><div class="or-group ${g.categories.length>1?'connected':''}" data-filter-group="${g.id}" aria-label="${esc(g.categories.map(id=>categories[id].name).join(' ODER '))}">${g.categories.map((id,i)=>`${i?'<span class="or-word">ODER</span>':''}${filterChip(id,g.id)}`).join('')}<button class="group-add" type="button" data-action="choose-category" data-group-id="${g.id}" aria-label="ODER-Kategorie zu dieser Gruppe hinzufügen">＋<span> ODER</span></button></div>`).join('')+`<button type="button" class="and-drop" data-action="choose-category" data-insert-before="end">＋ ${state.filters.length?'UND-Gruppe':'Erste Kategorie'}</button>`;
  $('#filter-expression').textContent=(state.filters.length?expression(state.filters):'Ohne Filter: alle Dokumente, die du lesen darfst.')+(state.without.length?` · ohne Kategorie aus „${state.without.map(r=>categories[r]?.name).join(', ')}“`:'');$('#without').innerHTML='<option value="">Keine Einschränkung</option>'+roots().map(r=>`<option value="${r}" ${state.without.includes(r)?'selected':''}>${esc(categories[r].name)}</option>`).join('');
  const unreadable=state.filters.flatMap(g=>g.categories).filter(id=>!readableCategory(id));$('#rights-warning').hidden=!unreadable.length;$('#rights-warning').textContent=unreadable.length?`! ${warning}`:'';
  $('#available').innerHTML=roots().map(root=>`<section class="category-branch"><button type="button" class="root-category" draggable="${readableCategory(root)}" data-category="${root}" ${readableCategory(root)?'':'disabled'}><span>▧ ${categories[root].name}</span><span>＋</span></button><div class="category-leaves">${children(root).map(id=>`<button type="button" draggable="${readableCategory(id)}" data-category="${id}" ${readableCategory(id)?'':`disabled title="Keine Leserechte für ${esc(categories[id].name)}"`}>${readableCategory(id)?'＋':'⊘'} ${esc(categories[id].name)}</button>`).join('')}</div></section>`).join('');$('#result-group').value=state.resultGroup;
}
function addFilter(id,{targetGroup=null,before='end',sourceGroup=null}={}){
  if(!categories[id]||!readableCategory(id)||sourceGroup&&sourceGroup===targetGroup)return;
  if(sourceGroup){const source=state.filters.find(g=>g.id===sourceGroup);if(!source?.categories.includes(id))return;source.categories=source.categories.filter(c=>c!==id);state.filters=state.filters.filter(g=>g.categories.length);}
  const target=state.filters.find(g=>g.id===targetGroup);
  if(target){if(!target.categories.includes(id))target.categories.push(id);}else{const index=state.filters.findIndex(g=>g.id===before);state.filters.splice(index<0?state.filters.length:index,0,group(id));}render();
}
function removeFilter(gid,id){const g=state.filters.find(g=>g.id===gid);if(!g)return;g.categories=g.categories.filter(c=>c!==id);state.filters=state.filters.filter(g=>g.categories.length);render();}
function historyText(d){return (d.previous||[]).map(name=>`War vorher in der Kategorie ‚${name}‘.`).join(' ');}
function row(d){return `<div class="doc-row ${d.id===state.selected?'selected':''} ${d.id===state.arrival?'arrived':''}" role="row" data-row="${d.id}"><div class="document-cell" role="cell"><button class="document-title" type="button" data-action="details" data-id="${d.id}">${esc(d.title)}</button><small>${esc(d.ref)}${d.previous?.length?` <span class="row-history" title="${esc(historyText(d))}">↳ ${esc(historyText(d))}</span>`:''}</small></div><div class="category-cell" role="cell">${d.cats.filter(readableCategory).map(id=>`<span class="doc-category" title="${esc(categories[categories[id].parent]?.name)}">${esc(categories[id].name)}</span>`).join('')}${state.page==='archive'&&state.without.length?'<span class="inbox-tag">Posteingang</span>':''}</div><div role="cell"><span class="file-type ${fileType(d).toLowerCase()}">${fileType(d)}</span></div><time role="cell" class="doc-date">${d.date}</time><button type="button" class="row-menu" data-action="select-document" data-id="${d.id}" aria-label="Aktionen für ${esc(d.title)}">•••</button></div>`;}
function renderRows(docs){
  if(!docs.length)return '<p class="empty">Keine lesbaren Dokumente gefunden. Passe die Suche oder die Filter an.</p>';if(!state.resultGroup)return docs.map(row).join('');
  const buckets=new Map();docs.forEach(d=>{const label=d.cats.filter(id=>categories[id].parent===state.resultGroup&&readableCategory(id)).map(id=>categories[id].name).join(' · ')||'Ohne weitere Zuordnung';if(!buckets.has(label))buckets.set(label,[]);buckets.get(label).push(d);});return [...buckets].map(([label,items])=>`<h3 class="result-group-heading">${esc(label)} <span>${items.length}</span></h3>${items.map(row).join('')}`).join('');
}
function renderNavigation(){
  $('.home-nav').classList.toggle('selected',state.page==='home');$('#admin-nav').hidden=!profiles[state.role]?.admin;$('#admin-nav').classList.toggle('selected',state.page==='admin');
  $('#cabinets').innerHTML=state.opened.length?state.opened.map(id=>state.cabinets.find(c=>c.id===id)).filter(Boolean).map(c=>`<div class="cabinet ${c.views.some(v=>v.id===state.viewId)&&state.page==='archive'?'active':''}"><div class="cabinet-title"><button class="cabinet-head" type="button" data-cabinet="${c.id}">${c.icon} &nbsp;${esc(c.name)}</button><button class="unpin" type="button" data-action="unpin" data-cabinet-id="${c.id}" aria-label="${esc(c.name)} aus Menü entfernen">×</button></div><small>${esc(c.subtitle)}</small>${c.views.map(v=>`<button class="nav-view ${v.id===state.viewId&&state.page==='archive'?'selected':''}" type="button" data-view="${v.id}">${v.without?.length?'↳':'≡'} &nbsp;${esc(v.name)}</button>`).join('')}</div>`).join(''):'<p class="nav-empty">Öffne einen Aktenschrank<br>auf der Startseite.</p>';
}
function renderHome(){
  $('#cabinet-cards').innerHTML=state.cabinets.map(c=>{const ids=new Set(c.views.flatMap(v=>results({filters:v.filters,without:v.without||[],query:v.query||''}).map(d=>d.id)));return `<article class="cabinet-card"><div class="card-top"><span class="card-icon">${c.icon}</span><span class="card-count">${ids.size} lesbare Dokumente</span></div><button class="card-title" type="button" data-cabinet="${c.id}">${esc(c.name)} <span>↗</span></button><p>${esc(c.description)}</p><div class="card-views">${c.views.map(v=>`<button type="button" data-view="${v.id}">${esc(v.name)} <span>${results({filters:v.filters,without:v.without||[],query:v.query||''}).length}</span></button>`).join('')}</div></article>`;}).join('');
  const searching=!!state.globalQuery.trim();$('#home-results').hidden=!searching;if(searching){const docs=results({filters:[],without:[],query:state.globalQuery});$('#home-result-count').textContent=docs.length;$('#home-document-list').innerHTML=docs.map(row).join('')||'<p class="empty">Keine lesbaren Dokumente gefunden.</p>';}
}
function renderSelection(docs){const d=docs.find(d=>d.id===state.selected);$('#selection-bar').hidden=!d;$('#selection-bar').innerHTML=d?`<span><strong>${esc(d.title)}</strong>${d.previous?.length?`<small>↳ ${esc(historyText(d))}</small>`:''}</span><div><button type="button" data-action="details" data-id="${d.id}">Öffnen</button><button type="button" data-action="categorize" data-id="${d.id}">Kategorien ändern</button><button type="button" data-action="clear-selection" aria-label="Auswahl aufheben">×</button></div>`:'';}
function render(){
  if(state.page==='admin'&&!profiles[state.role]?.admin)state.page='home';
  document.body.dataset.role=state.role;$('#location-label').textContent=state.page==='home'?'Start':state.page==='admin'?'Verwaltung':'Archiv';renderProfiles();
  document.querySelectorAll('.profiles [data-role]').forEach(b=>{const active=b.dataset.role===state.role;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});
  $('#home-screen').hidden=state.page!=='home';$('#archive-screen').hidden=state.page!=='archive';$('#admin-screen').hidden=state.page!=='admin';$('#view-title').textContent=state.page==='home'?'Alles beginnt mit einem guten Überblick.':state.page==='admin'?'Benutzer, Rechte und Kategorien':currentView()?.name||'Freie Suche';$('#page-eyebrow').textContent=state.page==='home'?'DEIN DIGITALER ARBEITSPLATZ':state.page==='admin'?'VERWALTUNG':'DEINE PERSÖNLICHE ANSICHT';
  $('#view-description').textContent=state.page==='home'?`${state.docs.filter(canRead).length} Dokumente für ${profiles[state.role].name}. Finden, ordnen und gemeinsam weiterarbeiten.`:state.page==='admin'?'Lege Benutzer an, steuere Leserechte je Kategorie und pflege die Kategorienstruktur.':state.without.length?'Dokumente, denen noch eine Kategorie aus der gewählten Gruppe fehlt.':'Innerhalb der Gruppen ODER, zwischen den Gruppen UND. Deine Leserechte gelten immer.';
  renderNavigation();renderTour();if(state.page==='home')renderHome();else if(state.page==='admin')renderAdmin();else{renderFilters();const docs=results();if(!docs.some(d=>d.id===state.selected))state.selected=null;$('#result-count').textContent=docs.length;$('#document-list').innerHTML=renderRows(docs);renderSelection(docs);}$('#rights-button').hidden=!profiles.anna;$('#rights-button').textContent=`Demo-Recht „Verträge“ ${profiles.anna?.rights.includes('vertraege')?'entziehen':'wiederherstellen'}`;
}
const initialOf=n=>(String(n).trim()[0]||'?').toUpperCase(),countDocs=id=>state.docs.filter(d=>d.cats.includes(id)).length,adminCount=()=>Object.values(profiles).filter(p=>p.admin).length,adminTabs=[['users','Benutzer'],['rights','Rechte'],['categories','Kategorien']];
function renderProfiles(){
  const key=JSON.stringify([Object.entries(profiles).map(([id,p])=>[id,p.name,p.label])]);if(key===profilesKey)return;profilesKey=key;
  $('.profiles').innerHTML=Object.entries(profiles).map(([id,p])=>{return `<button data-role="${esc(id)}"><span class="avatar">${esc(initialOf(p.name))}</span><span>${esc(p.name)}<small>${esc(p.label)}</small></span><span class="active-mark">✓</span></button>`;}).join('');
}
function deleteBlocker(id){
  if(!categories[id])return 'Kategorie nicht gefunden.';if(children(id).length)return 'Die Kategorie enthält noch Unterkategorien.';
  const n=countDocs(id);if(n)return `${n} Dokument${n>1?'e verwenden':' verwendet'} diese Kategorie noch.`;
  return '';
}
function renderAdmin(){
  const tab=state.adminTab,entries=Object.entries(profiles);let body='';
  if(tab==='users')body=`<div class="section-heading"><div><p class="eyebrow">BENUTZERVERWALTUNG</p><h2>Benutzer <span class="count">${entries.length}</span></h2></div><button type="button" class="primary" data-action="user-add">＋ Benutzer anlegen</button></div><div class="table-shell admin-list">${entries.map(([id,p])=>{const blocked=id===state.role?'Du kannst dich nicht selbst löschen.':p.admin&&adminCount()<2?'Die letzte Administration kann nicht gelöscht werden.':'';return `<div class="admin-row user-row" data-user="${esc(id)}"><span class="avatar">${esc(initialOf(p.name))}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.label)}</small></div><span class="doc-category">${p.admin?'Administration':'Standard'}</span><span class="muted">${p.rights.filter(r=>categories[r]&&!categories[r].root).length} Leserechte</span><div class="admin-actions"><button type="button" data-action="user-edit" data-id="${esc(id)}">Bearbeiten</button><button type="button" data-action="user-delete" data-id="${esc(id)}" ${blocked?`disabled title="${blocked}"`:''}>Löschen</button></div></div>`;}).join('')}</div>`;
  else if(tab==='rights')body=`<div class="section-heading"><div><p class="eyebrow">RECHTEVERWALTUNG</p><h2>Leserechte je Kategorie</h2></div></div><p class="admin-hint">Ein Dokument ist lesbar, wenn der Benutzer in jeder Kategoriegruppe, in der das Dokument Kategorien hat, mindestens eine davon lesen darf. Dokumente ohne Kategorie (Posteingang) sehen alle.</p><div class="table-shell rights-wrap"><table class="rights-table"><thead><tr><th scope="col">Kategorie</th>${entries.map(([,p])=>`<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${roots().map(root=>`<tr class="rights-root"><th colspan="${entries.length+1}" scope="colgroup">${esc(categories[root].name)}</th></tr>${children(root).map(id=>`<tr><th scope="row">${esc(categories[id].name)}</th>${entries.map(([uid,p])=>`<td><input type="checkbox" data-right-user="${esc(uid)}" data-right-category="${id}" ${p.rights.includes(id)?'checked':''} aria-label="${esc(p.name)} darf ${esc(categories[id].name)} lesen"></td>`).join('')}</tr>`).join('')}`).join('')}</tbody></table></div>`;
  else body=`<div class="section-heading"><div><p class="eyebrow">KATEGORIENVERWALTUNG</p><h2>Kategorien</h2></div><button type="button" class="primary" data-action="cat-add" data-parent="">＋ Hauptkategorie anlegen</button></div><div class="category-admin">${roots().map(root=>{const b=deleteBlocker(root);return `<section class="table-shell admin-card"><div class="admin-row category-root"><strong>${esc(categories[root].name)}</strong><span class="muted">${children(root).length} Unterkategorien</span><div class="admin-actions"><button type="button" data-action="cat-add" data-parent="${root}">＋ Unterkategorie</button><button type="button" data-action="cat-rename" data-id="${root}">Umbenennen</button><button type="button" data-action="cat-delete" data-id="${root}" ${b?`disabled title="${esc(b)}"`:''}>Löschen</button></div></div>${children(root).map(id=>{const blocker=deleteBlocker(id);return `<div class="admin-row category-row"><span>${esc(categories[id].name)}</span><span class="muted">${countDocs(id)} Dokumente</span><div class="admin-actions"><button type="button" data-action="cat-rename" data-id="${id}">Umbenennen</button><button type="button" data-action="cat-merge" data-id="${id}">Zusammenführen</button><button type="button" data-action="cat-delete" data-id="${id}" ${blocker?`disabled title="${esc(blocker)}"`:''}>Löschen</button></div></div>`;}).join('')}</section>`;}).join('')}</div>`;
  $('#admin-screen').innerHTML=`<div class="admin-tabs" role="tablist" aria-label="Verwaltung">${adminTabs.map(([id,label])=>`<button type="button" role="tab" aria-selected="${tab===id}" class="${tab===id?'selected':''}" data-action="admin-tab" data-tab="${id}">${label}</button>`).join('')}</div>${body}`;
}
function userForm(uid){
  const p=uid?profiles[uid]:null;if(uid&&!p)return;
  showModal(`<h2>${p?'Benutzer bearbeiten':'Benutzer anlegen'}</h2><label>Name<input name="name" required maxlength="40" value="${esc(p?.name||'')}"></label><label>Funktion<input name="label" maxlength="40" value="${esc(p?.label||'')}" placeholder="Zum Beispiel: Sachbearbeitung"></label><label class="check-row"><input type="checkbox" name="admin" ${p?.admin?'checked':''}> Administration: verwaltet Benutzer, Rechte und Kategorien</label>`,f=>saveUser(uid,f),p?'Speichern':'Anlegen');
}
function saveUser(uid,f){
  const name=f.get('name').trim(),label=(f.get('label')||'').trim()||'Mitarbeit',admin=f.get('admin')==='on';
  if(Object.entries(profiles).some(([id,p])=>id!==uid&&fold(p.name)===fold(name))){notify('Dieser Name ist bereits vergeben.');return;}
  if(uid){const p=profiles[uid];if(!p)return;if(!admin&&p.admin&&adminCount()<2){notify('Mindestens eine Administration muss bestehen bleiben.');return;}Object.assign(p,{name,label,admin});notify('Benutzer gespeichert.');}
  else{profiles[`user-${++userCounter}`]={name,label,admin,rights:[]};notify('Benutzer angelegt. Vergib unter Rechte die passenden Leserechte.');}
  render();
}
function categoryForm(parent){
  if(parent&&!categories[parent]?.root)return;
  showModal(`<h2>${parent?`Unterkategorie in „${esc(categories[parent].name)}“`:'Hauptkategorie anlegen'}</h2><label>Name<input name="name" required maxlength="60"></label>`,f=>addCategory(f.get('name').trim(),parent),'Anlegen');
}
function sameLevelNameTaken(name,parent,except){return Object.entries(categories).some(([id,c])=>id!==except&&(parent?c.parent===parent:c.root)&&fold(c.name)===fold(name));}
function addCategory(name,parent){
  if(parent&&!categories[parent]?.root)return;
  if(sameLevelNameTaken(name,parent)){notify('Diese Kategorie existiert bereits.');return;}
  const id=`cat-${++categoryCounter}`;categories[id]=parent?{name,parent}:{name,root:true};
  const me=profiles[state.role];if(parent&&me)me.rights.push(id);
  render();notify(parent?'Kategorie angelegt. Dir wurde das Leserecht erteilt; weitere Rechte vergibst du unter Rechte.':'Hauptkategorie angelegt. Lege darin Unterkategorien an.');
}
function mergeCategories(from,to){
  if(from===to||!categories[from]||!categories[to]||categories[from].root||categories[to].root)return;
  const name=categories[from].name;
  state.docs.forEach(d=>{if(d.cats.includes(from)){d.cats=[...new Set(d.cats.map(c=>c===from?to:c))];}});
  Object.values(profiles).forEach(p=>{if(p.rights.includes(from)&&!p.rights.includes(to))p.rights.push(to);p.rights=p.rights.filter(r=>r!==from);});
  const swap=filters=>filters.map(g=>({...g,categories:[...new Set(g.categories.map(c=>c===from?to:c))]}));
  state.filters=swap(state.filters);state.cabinets.forEach(c=>c.views.forEach(v=>{v.filters=swap(v.filters);}));
  delete categories[from];render();notify(`„${name}“ wurde mit „${categories[to].name}“ zusammengeführt.`);
}
function renameCategory(id,name){const c=categories[id];if(!c)return;if(sameLevelNameTaken(name,c.parent,id)){notify('Diese Kategorie existiert bereits.');return;}c.name=name;render();notify('Kategorie umbenannt.');}
function deleteCategory(id){
  if(deleteBlocker(id))return;delete categories[id];Object.values(profiles).forEach(p=>{p.rights=p.rights.filter(r=>r!==id);});
  const clean=filters=>{filters.forEach(g=>{g.categories=g.categories.filter(c=>c!==id);});return filters.filter(g=>g.categories.length);};
  state.filters=clean(state.filters);state.cabinets.forEach(c=>c.views.forEach(v=>{v.filters=clean(v.filters);if(v.resultGroup===id)v.resultGroup='';}));if(state.resultGroup===id)state.resultGroup='';render();notify('Kategorie gelöscht.');
}
function showModal(html,action=null,label='Übernehmen'){$('#modal-content').innerHTML=html;dialogAction=action;$('#modal-submit').hidden=!action;$('#modal-submit').textContent=label;$('#modal-cancel').textContent=action?'Abbrechen':'Schließen';if(!$('#modal').open)$('#modal').showModal();}
function documentDetails(id){
  const d=state.docs.find(d=>d.id===id);if(!d||!canRead(d))return;state.selected=id;render();const href=d.pdf?`./assets/pdfs/${d.pdf}`:d.fileUrl;
  showModal(`<p class="eyebrow">${fileType(d)} · ${esc(d.ref)}</p><h2>${esc(d.title)}</h2><div class="detail-categories">${d.cats.filter(readableCategory).map(id=>`<span class="doc-category">${esc(categories[id].name)}</span>`).join('')}</div>${d.previous?.length?`<p class="history">↳ ${esc(historyText(d))}</p>`:''}<div class="document-content">${esc(d.description||'Für dieses Dokument wurde noch kein Inhalt hinterlegt.')}</div>${href?`<a class="pdf-link" href="${esc(href)}" target="_blank" rel="noopener">${d.local?'Lokales PDF':'Muster-PDF'} öffnen ↗</a>`:'<p class="muted">Virtuelles Dokument · Als HTML dargestellt.</p>'}<div class="detail-actions"><button type="button" data-action="categorize" data-id="${d.id}">Kategorien ändern</button></div><p class="detail-note">${d.local?'Nur in diesem Durchlauf vorhanden. Ein PDF-Anhang bleibt lokal; dieser Text ist die separat eingegebene Beschreibung.':'Fiktives Beispieldokument. Die Textansicht enthält den hinterlegten Dokumentinhalt.'}</p>`);
}

function chooseCategory(gid){showModal(`<h2>${gid?'ODER-Kategorie hinzufügen':'Neue UND-Gruppe'}</h2><p>${gid?'Mindestens eine Kategorie dieser Gruppe muss zutreffen.':'Diese Kategorie muss zusätzlich zu allen anderen Gruppen zutreffen.'}</p><label>Kategorie<select name="category">${roots().map(root=>`<optgroup label="${categories[root].name}">${[root,...children(root)].filter(readableCategory).map(id=>`<option value="${id}">${esc(categories[id].name)}${categories[id].root?' · Alle Unterkategorien':''}</option>`).join('')}</optgroup>`).join('')}</select></label>`,f=>addFilter(f.get('category'),{targetGroup:gid}),'Hinzufügen');}
function action(name,data){const d=state.docs.find(d=>d.id===data.id);switch(name){
  case 'home':goHome();break;
  case 'admin':if(profiles[state.role]?.admin){state.page='admin';state.selected=null;render();}break;
  case 'admin-tab':if(adminTabs.some(([id])=>id===data.tab)){state.adminTab=data.tab;render();}break;
  case 'user-add':userForm(null);break;
  case 'user-edit':userForm(data.id);break;
  case 'user-delete':{const p=profiles[data.id];if(!p||data.id===state.role||(p.admin&&adminCount()<2))return;showModal(`<h2>Benutzer löschen?</h2><p>${esc(p.name)} wird entfernt. Dokumente und Kategorien bleiben unverändert.</p>`,()=>{delete profiles[data.id];render();notify('Benutzer gelöscht.');},'Löschen');break;}
  case 'cat-add':categoryForm(data.parent);break;
  case 'cat-rename':{const c=categories[data.id];if(c)showModal(`<h2>Kategorie umbenennen</h2><label>Name<input name="name" required maxlength="60" value="${esc(c.name)}"></label>`,f=>renameCategory(data.id,f.get('name').trim()),'Speichern');break;}
  case 'cat-merge':{const c=categories[data.id];if(!c||c.root)return;const options=Object.keys(categories).filter(id=>id!==data.id&&!categories[id].root).map(id=>`<option value="${id}" ${fold(categories[id].name)===fold(c.name)?'selected':''}>${esc(categories[categories[id].parent]?.name)} · ${esc(categories[id].name)}</option>`).join('');showModal(`<h2>Kategorie zusammenführen</h2><p>„${esc(c.name)}“ (${countDocs(data.id)} Dokumente) geht in die Zielkategorie auf. Dokumente, Filter und Leserechte wechseln zum Ziel, danach entfällt „${esc(c.name)}“.</p><label>Zielkategorie<select name="target">${options}</select></label>`,f=>mergeCategories(data.id,f.get('target')),'Zusammenführen');break;}
  case 'cat-delete':{const c=categories[data.id];if(!c||deleteBlocker(data.id))return;showModal(`<h2>Kategorie löschen?</h2><p>${esc(c.name)} wird entfernt. Leserechte und Filterkriterien mit dieser Kategorie in gespeicherten Ansichten entfallen ebenfalls.</p>`,()=>deleteCategory(data.id),'Löschen');break;}
  case 'reset':reset(false);notify('Beispieldaten, Ansichten und Rechte wiederhergestellt.');break;
  case 'tour-restart':reset(true);break;
  case 'tour-toggle':if(tour.running)pause();else if(tour.step===scenes.length-1)reset(true);else{tour.running=true;renderTour();schedule();}break;
  case 'rights':setRight(!profiles.anna?.rights.includes('vertraege'));notify('Leserechte aktualisiert.');break;
  case 'unpin':state.opened=state.opened.filter(id=>id!==data.cabinetId);if(state.cabinets.find(c=>c.id===data.cabinetId)?.views.some(v=>v.id===state.viewId))goHome();else renderNavigation();break;
  case 'remove-filter':removeFilter(data.groupId,data.categoryId);break;
  case 'choose-category':chooseCategory(data.groupId);break;
  case 'select-document':if(d&&canRead(d)){state.selected=d.id;if(state.page==='home')documentDetails(d.id);else render();}break;
  case 'close-modal':$('#modal').close();break;
  case 'clear-grouping':state.resultGroup='';render();break;
  case 'clear-selection':state.selected=null;render();break;
  case 'details':documentDetails(data.id);break;
  case 'search-view':Object.assign(state,{page:'archive',viewId:null,filters:[],resultGroup:'',without:[],query:state.globalQuery});$('#search').value=state.query;render();break;
  case 'add-document':{showModal(`<h2>Dokument hinzufügen</h2><p>Ein lokales Dokument für deinen Durchlauf. Text wird als HTML dargestellt, ein PDF lässt sich optional anhängen.</p><label>Titel<input name="name" required maxlength="120" placeholder="Zum Beispiel: Rechnung Büromaterial"></label>${categoryChecklist()}<label>Dokumentinhalt<textarea name="description" rows="5" maxlength="12000" placeholder="Text oder Beschreibung – wird auch von der Volltextsuche gefunden"></textarea></label><label>Optionales PDF (bis 20 MB)<input type="file" name="file" accept=".pdf,application/pdf"></label><p class="detail-note">Es wird nichts hochgeladen. Neuladen oder Neustart entfernt das Dokument wieder.</p>`,addDocument,'Hinzufügen');break;}
  case 'new-cabinet':showModal('<h2>Dein neuer Aktenschrank</h2><p>Ein persönlicher Platz für mehrere gespeicherte Ansichten.</p><label>Name<input name="name" required maxlength="60" placeholder="Zum Beispiel: Mein Überblick"></label>',f=>{const id=`custom-${++cabinetCounter}`;state.cabinets.push({id,name:f.get('name').trim(),subtitle:'Persönlicher Aktenschrank',icon:'▤',description:'Deine selbst zusammengestellten Ansichten.',views:[]});pinCabinet(id);goHome();notify('Schrank angelegt. Speichere eine Suche darin als Ansicht.');},'Anlegen');break;
  case 'save-view':showModal(`<h2>Ansicht speichern</h2><p>ODER-Gruppen, UND-Verknüpfungen, Volltext und Treffergruppierung werden gemeinsam gespeichert.</p><label>Name<input name="name" required maxlength="60" value="${esc(currentView()?.name||'Meine Ansicht')}"></label><label>Aktenschrank<select name="cabinet">${state.cabinets.map(c=>`<option value="${c.id}" ${c.views.some(v=>v.id===state.viewId)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`,f=>{const c=state.cabinets.find(c=>c.id===f.get('cabinet'));if(!c)return;const name=f.get('name').trim();let v=c.views.find(v=>v.id===state.viewId&&v.name===name);if(!v){v={id:`custom-view-${++viewCounter}`};c.views.push(v);}Object.assign(v,{name,filters:clone(state.filters),resultGroup:state.resultGroup,without:[...state.without],query:state.query});state.viewId=v.id;pinCabinet(c.id);render();notify('Persönliche Ansicht gespeichert.');},'Speichern');break;

  case 'categorize':if(d&&canRead(d))showModal(`<h2>Kategorien ändern</h2><p>${esc(d.title)}</p>${categoryChecklist(d.cats)}<p class="detail-note">Ohne Kategorie landet das Dokument im Posteingang. Entfernte Kategorien bleiben nachvollziehbar.</p>`,f=>{setCategories(d.id,f.getAll('cats'));notify('Kategorien aktualisiert.');},'Speichern');break;
}}
document.addEventListener('click',event=>{const b=event.target.closest('button');if(!b||b.disabled)return;const data=b.dataset;if(!Object.keys(data).length)return;if(!['tour-toggle','tour-restart','reset'].includes(data.action))pause();if(data.role)switchRole(data.role);else if(data.view)openView(data.view);else if(data.cabinet){const c=state.cabinets.find(c=>c.id===data.cabinet);if(c?.views.length)openView(c.views[0].id);else notify('Speichere zuerst eine Ansicht in diesem Schrank.');}else if(data.category)addFilter(data.category);else if(data.action)action(data.action,data);});
$('#modal-form').addEventListener('submit',event=>{if(event.submitter?.value!=='confirm')return;const f=new FormData(event.target);if(f.has('name')&&!f.get('name').trim()){event.preventDefault();event.target.elements.name.setCustomValidity('Bitte einen Namen eingeben.');event.target.elements.name.reportValidity();return;}dialogAction?.(f);});
$('#modal-form').addEventListener('input',event=>event.target.setCustomValidity?.(''));
$('#search').addEventListener('input',event=>{pause();state.query=event.target.value;render();});
$('#admin-screen').addEventListener('change',event=>{const box=event.target.closest('input[data-right-user]');if(!box)return;const p=profiles[box.dataset.rightUser],id=box.dataset.rightCategory;if(!p||!categories[id])return;pause();p.rights=p.rights.filter(r=>r!==id);if(box.checked)p.rights.push(id);render();[...document.querySelectorAll('input[data-right-user]')].find(i=>i.dataset.rightUser===box.dataset.rightUser&&i.dataset.rightCategory===id)?.focus();});
$('#global-search').addEventListener('input',event=>{pause();state.globalQuery=event.target.value;render();});
$('#without').addEventListener('change',event=>{pause();state.without=event.target.value?[event.target.value]:[];render();});
$('#result-group').addEventListener('change',event=>{pause();state.resultGroup=event.target.value;render();});
document.addEventListener('dragstart',event=>{const chip=event.target.closest('[data-filter-category], [data-category]');if(!chip)return;const id=chip.dataset.filterCategory||chip.dataset.category;if(!readableCategory(id)){event.preventDefault();return;}pause();dragPayload={category:id,sourceGroup:chip.dataset.sourceGroup||null};event.dataTransfer.setData('application/x-registratur-category',JSON.stringify(dragPayload));event.dataTransfer.setData('text/plain',id);event.dataTransfer.effectAllowed=dragPayload.sourceGroup?'move':'copy';});
function clearDrag(){document.querySelectorAll('.drop-hover').forEach(el=>el.classList.remove('drop-hover'));}
$('#criteria').addEventListener('dragover',event=>{if(!dragPayload)return;event.preventDefault();clearDrag();(event.target.closest('[data-filter-group], [data-insert-before]')||$('#criteria')).classList.add('drop-hover');event.dataTransfer.dropEffect=dragPayload.sourceGroup?'move':'copy';});
$('#criteria').addEventListener('dragleave',event=>{if(!$('#criteria').contains(event.relatedTarget))clearDrag();});
$('#criteria').addEventListener('drop',event=>{event.preventDefault();clearDrag();let payload;try{payload=JSON.parse(event.dataTransfer.getData('application/x-registratur-category'));}catch{return;}const target=event.target.closest('[data-filter-group], [data-insert-before]');addFilter(payload.category,{sourceGroup:payload.sourceGroup,targetGroup:target?.dataset.filterGroup||null,before:target?.dataset.insertBefore||'end'});dragPayload=null;});
document.addEventListener('dragend',()=>{dragPayload=null;clearDrag();});
window.addEventListener('pagehide',event=>{if(!event.persisted)releaseFiles();});
render();schedule();
})();
