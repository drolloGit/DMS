/* Shared, in-memory demo state. No storage, network API or authentication. */
(() => {
'use strict';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),clone=v=>JSON.parse(JSON.stringify(v));
let categories=clone(window.DMS_DATA.categories),profiles=clone(window.DMS_DATA.profiles);
const roots=()=>Object.keys(categories).filter(id=>categories[id].root),children=id=>Object.keys(categories).filter(c=>categories[c].parent===id);
const groupsOf=d=>[...new Set(d.cats.map(id=>categories[id]?.parent))];
let groupCounter=0,documentCounter=0,cabinetCounter=0,viewCounter=0,categoryCounter=0,userCounter=0,profilesKey='';
const group=(...ids)=>({id:`g${++groupCounter}`,categories:ids});
function initial(){return {role:'anna',adminTab:'users',docs:window.DMS_DATA.documents(),cabinets:window.DMS_DATA.cabinets(group),page:'home',opened:[],menuOpen:[],menu:false,panel:false,tab:'filter',collapsed:[],searchOpen:false,viewId:null,filters:[],resultGroup:'',without:[],exact:false,query:'',globalQuery:'',selected:null,arrival:null};}
const demo=new URLSearchParams(location.search).has('demo');document.body.classList.toggle('demo',demo);let state=initial(),tour={running:demo,step:0,timer:null},dialogAction=null,toastTimer,dragPayload=null;
const localUrls=new Set();
function readableCategory(id){return categories[id]?.root?children(id).some(readableCategory):(profiles[state.role]?.rights||[]).includes(id);}
function canRead(d){return groupsOf(d).every(g=>d.cats.some(id=>categories[id]?.parent===g&&readableCategory(id)));}
function matchesCategory(d,id){return categories[id]?.root?children(id).some(child=>readableCategory(child)&&d.cats.includes(child)):d.cats.includes(id);}
function activeGroups(filters){return filters.map(g=>g.categories.filter(readableCategory)).filter(ids=>ids.length);}
function fold(text){return String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ß/g,'ss').toLocaleLowerCase('de');}
function fileType(d){return d.pdf||d.fileUrl?'PDF':'HTML';}
function matchesText(d,query){const text=fold([d.title,d.ref,d.vendor,d.description,d.fileName,d.pdf,fileType(d),...d.cats.filter(readableCategory).map(id=>categories[id].name)].join(' '));return fold(query).trim().split(/\s+/).filter(Boolean).every(term=>text.includes(term));}
function results({filters=state.filters,without=state.without,exact=state.exact,query=state.query}={}){const groups=activeGroups(filters),allowed=new Set(groups.flat().flatMap(id=>categories[id]?.root?children(id):[id]));return state.docs.filter(d=>canRead(d)&&(!exact||!groups.length||d.cats.filter(readableCategory).every(c=>allowed.has(c)))&&without.every(r=>!d.cats.some(c=>categories[c]?.parent===r))&&groups.every(ids=>ids.some(id=>matchesCategory(d,id)))&&matchesText(d,query));}
function currentView(){return state.cabinets.flatMap(c=>c.views).find(v=>v.id===state.viewId);}
function applyCatSearch(){const q=fold($('#cat-search').value.trim());document.querySelectorAll('#available .category-branch').forEach(b=>{let any=false;b.querySelectorAll('.category-leaves button').forEach(x=>{const m=!q||fold(x.textContent).includes(q);x.hidden=!m;any=any||m;});const rootMatch=fold(b.querySelector('.root-category').textContent).includes(q);if(q&&rootMatch&&!any)b.querySelectorAll('.category-leaves button').forEach(x=>{x.hidden=false;});b.hidden=!!q&&!any&&!rootMatch;if(q)b.querySelector('.category-leaves').hidden=false;});document.querySelectorAll('#group-options button').forEach(x=>{x.hidden=!!q&&!fold(x.textContent).includes(q);});}
function keepFocus(box,fn){const a=document.activeElement,k=a&&box.contains(a)?['data-category','data-root','data-group','data-cab'].map(n=>[n,a.getAttribute(n)]).find(([,v])=>v!==null):null;fn();if(k)box.querySelector(`[${k[0]}="${k[1]}"]`)?.focus();}
const narrow=()=>matchMedia('(max-width:950px)').matches;
function ensureArchive(){if(state.page==='archive')return;const q=state.page==='home'?state.globalQuery:'';Object.assign(state,{page:'archive',viewId:null,filters:[],resultGroup:'',without:[],exact:false,query:q,selected:null});$('#search').value=q;state.searchOpen=!!q;}
function pinCabinet(id){state.opened=[id,...state.opened.filter(c=>c!==id)];if(!state.menuOpen.includes(id))state.menuOpen.push(id);}
function openView(id){const c=state.cabinets.find(c=>c.views.some(v=>v.id===id)),v=c?.views.find(v=>v.id===id);if(!v)return;pinCabinet(c.id);Object.assign(state,{page:'archive',viewId:id,filters:clone(v.filters),resultGroup:v.resultGroup||'',without:[...(v.without||[])],exact:!!v.exact,query:v.query||''});$('#search').value=state.query;state.searchOpen=!!state.query;render();}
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
  Object.assign(state,{page:'archive',viewId:null,filters:[],resultGroup:'',without:[],exact:false,query:''});$('#search').value='';state.selected=id;state.arrival=id;render();notify(fallback?'Als HTML-Dokument hinzugefügt. Der Anhang konnte nicht übernommen werden.':'Dokument lokal hinzugefügt. Beim Neustart wird es entfernt.');
}
function reset(run=false){clearTimeout(tour.timer);releaseFiles();groupCounter=0;documentCounter=0;cabinetCounter=0;viewCounter=0;categoryCounter=0;userCounter=0;categories=clone(window.DMS_DATA.categories);profiles=clone(window.DMS_DATA.profiles);state=initial();tour={running:run,step:0,timer:null};$('#search').value='';$('#global-search').value='';$('#modal').close();$('#cat-search').value='';render();if(run)schedule();}
function notify(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);}
function pause(){tour.running=false;clearTimeout(tour.timer);renderTour();}
const scenes=[
  {number:'01',title:'Anna · 21 · Finanzen',text:'Willkommen im Archiv. Die Volltextsuche findet lesbare Dokumente. Anna und Ben arbeiten mit demselben Datenstand.',action:()=>{}},
  {number:'01',title:'Eine Kategorie UND eine ODER-Gruppe',text:'Anna sieht 21 · Finanzen UND (Rechnungen ODER Verträge). Die verbundenen Kategorien bilden eine ODER-Gruppe. Die Kategorie davor ist mit UND verknüpft.',action:()=>openView('saved')},
  {number:'01',title:'Ein Recht entfällt. Die Ansicht bleibt verständlich.',text:'Annas Leserecht für Verträge wird entzogen. Der gespeicherte Filter bleibt mit Ausrufezeichen sichtbar und wird übersprungen. Lesbare Rechnungen bleiben in der Liste.',action:()=>setRight(false)},
  {number:'02',title:'Anna gibt ein Dokument weiter.',text:'Beschaffung · Neue Arbeitsplätze trägt die Kategorien 21 · Finanzen und Beschaffung. Anna ersetzt sie durch 10 · Zentrale Dienste. Dort fehlt noch eine Dokumentart, also landet es im Posteingang.',action:()=>{openView('purchasing');state.selected='move';render();}},
  {number:'02',title:'Ben · Posteingang',text:'Dasselbe Dokument, eine andere Perspektive: Ben sieht im Posteingang Dokumente seiner Einheit ohne Dokumentart. Der Hinweis auf die frühere Zuordnung Beschaffung bleibt direkt an der Zeile sichtbar.',action:()=>{setCategories('move',['org10']);switchRole('ben');openView('in10');state.selected='move';render();}},
  {number:'02',title:'Gesichtet, zugeordnet, nachvollziehbar.',text:'Ben ordnet das Dokument als Mitteilung der Kategorie Verwaltung zu. Es verlässt den Posteingang und bleibt unter Alle Dokumente · 10 auffindbar. Jetzt kannst du selbst ausprobieren.',action:()=>{categorize('move','mitteilungen');categorize('move','verwaltung');openView('all10');state.selected='move';render();}}
];
function schedule(){clearTimeout(tour.timer);if(!tour.running)return;tour.timer=setTimeout(()=>{if(tour.step<scenes.length-1){tour.step++;scenes[tour.step].action();if(tour.step===scenes.length-1)tour.running=false;render();if(demo)schedule();}},tour.step===0?6500:7500);}
function renderTour(){const s=scenes[tour.step],finished=tour.step===scenes.length-1;document.body.classList.toggle('tour-running',tour.running);$('.tour').classList.toggle('paused',!tour.running);$('#tour-number').textContent=s.number;$('#tour-title').textContent=s.title;$('#tour-text').textContent=s.text;$('#tour-progress').textContent=tour.running?`${tour.step+1} / ${scenes.length} · Automatische Vorführung`:`${profiles[state.role].name} · ${profiles[state.role].label} · ${finished?'Vorführung abgeschlossen':'Selbst erkunden'}`;$('#tour-toggle').textContent=tour.running?'Ⅱ Anhalten':finished?'↻ Erneut ansehen':'▶ Fortsetzen';$('#progress-fill').style.width=`${(tour.step+1)/scenes.length*100}%`;}
const warning='Du hast keine Leserechte mehr für diese Kategorie. Die Suche überspringt dieses Kriterium.';
function criterionWarning(id){return warning;}
function filterChip(id,gid){const readable=readableCategory(id);return `<span class="filter-chip ${readable?'':'unreadable'}" draggable="${readable}" data-filter-category="${id}" data-source-group="${gid}"><span>${esc(categories[id].name)}</span>${readable?'':`<span class="warn-icon" tabindex="0" title="${criterionWarning(id)}" aria-label="${criterionWarning(id)}">!</span>`}<button type="button" data-action="remove-filter" data-category-id="${id}" data-group-id="${gid}" aria-label="Filter ${esc(categories[id].name)} entfernen">×</button></span>`;}
function expression(filters){return filters.map(g=>{const names=g.categories.map(id=>`${categories[id].name}${!readableCategory(id)?' (!)':''}`);return names.length>1?`(${names.join(' ODER ')})`:names[0];}).join(' UND ');}
const groupLabel=g=>g==='date:year'?'Datum · Jahr':g==='date:month'?'Datum · Monat':g==='date:day'?'Datum · Tag':categories[g]?.name||'';
const sentenceChoiceList = new Intl.ListFormat('de', {type:'disjunction'});
const sentenceOrder = ['dokumentart','organisation','themen'];

function renderFilterSentence(filters, without, exact){
  const active = filters.map(filter => {
    const ids = filter.categories.filter(readableCategory);
    const root = categories[ids[0]]?.parent;
    return {id:filter.id, ids, root:ids.every(id=>categories[id].parent===root) ? root : null};
  }).filter(filter=>filter.ids.length);
  const activeRoots = active.map(filter=>filter.root);
  const useSentence = activeRoots.every(root=>sentenceOrder.includes(root))
    && new Set(activeRoots).size===activeRoots.length;
  const button = ({id, ids, root}) => {
    const names = ids.map(id=>categories[id].root ? categories[id].name+' (Unterkategorien)' : categories[id].name);
    const label = sentenceChoiceList.format(names);
    return `<button type="button" id="sentence-choice-${id}" class="sentence-choice" data-action="sentence-edit" data-group-id="${id}" data-filter-group="${id}" aria-haspopup="dialog" aria-label="${esc((categories[root]?.name||'Bedingung')+' bearbeiten: '+label)}">${esc(label)} <span aria-hidden="true">▾</span></button>`;
  };
  const phrase = (prefix, content) => `<span class="sentence-phrase">${prefix} ${content}</span>`;
  const wording = ['','aus','zum Thema'];
  let summary;
  if(useSentence){
    const parts = sentenceOrder.map((root, index)=>{
      const filter = active.find(filter=>filter.root===root);
      if(index===0) return phrase('<strong>Zeige</strong>',filter ? button(filter) : '<span>alle lesbaren Dokumente</span>');
      return filter ? phrase(wording[index],button(filter)) : '';
    });
    summary = parts.join('');
  }else{
    summary = '<strong>Jede Bedingung muss passen</strong>'
      + active.map(filter=>`<span class="sentence-rule">${button(filter)}</span>`).join('');
  }
  if(without.length){
    const names = sentenceChoiceList.format(without.map(root=>categories[root].name));
    summary += `<span class="sentence-note">Ohne Kategorie aus ${esc(names)}</span>`;
  }
  if(exact && active.length) summary += '<span class="sentence-note">Keine weiteren Kategorien</span>';
  $('#filter-sentence').innerHTML = summary;
}

function renderFilters(){
  const inArchive=state.page==='archive',group=inArchive?state.resultGroup:'';
  const filters=inArchive?state.filters:[], without=inArchive?state.without:[], exact=inArchive&&state.exact;
  const selected=new Set(filters.flatMap(g=>g.categories));
  $('#group-chip').innerHTML=group?`<span class="filter-chip group-chip"><span>Gruppiert nach ${esc(groupLabel(group))}</span><button type="button" id="clear-grouping" data-action="clear-grouping" aria-label="Gruppierung entfernen">×</button></span>`:'';
  $('#criteria').innerHTML=filters.map(g=>`<div class="and-slot" data-insert-before="${g.id}" aria-label="Neue UND-Gruppe hier ablegen"><span>UND</span></div><div class="or-group ${g.categories.length>1?'connected':''}" data-filter-group="${g.id}" aria-label="${esc(g.categories.map(id=>categories[id].name).join(' ODER '))}">${g.categories.map((id,i)=>`${i?'<span class="or-word">ODER</span>':''}${filterChip(id,g.id)}`).join('')}<button class="group-add" type="button" data-action="choose-category" data-group-id="${g.id}" aria-label="ODER-Kategorie zu dieser Gruppe hinzufügen">＋<span> ODER</span></button></div>`).join('')+`<button type="button" class="and-drop" data-action="choose-category" data-insert-before="end">＋ ${filters.length?'UND-Gruppe':'Erste Kategorie'}</button>`;
  $('#filter-expression').textContent=(filters.length?expression(filters):'')+(without.length?`${filters.length?' · ':''}ohne Kategorie aus „${without.map(r=>categories[r]?.name).join(', ')}“`:'');$('#filter-expression').hidden=!$('#filter-expression').textContent;$('#exact').checked=exact;
  const unreadable=[...selected].filter(id=>!readableCategory(id));$('#rights-warning').hidden=!unreadable.length;$('#rights-warning').textContent=unreadable.length?`! ${warning}`:'';
  $('#filter-sentence-bar').hidden = state.page==='admin';
  renderFilterSentence(filters, without, exact);
  keepFocus($('#available'),()=>{$('#available').innerHTML=roots().map(root=>{const closed=state.collapsed.includes(root);return `<section class="category-branch"><button type="button" class="root-category" data-action="toggle-root" data-root="${root}" aria-expanded="${!closed}"><span>${esc(categories[root].name)}</span><span aria-hidden="true">${closed?'▸':'▾'}</span></button><div class="category-leaves" ${closed?'hidden':''}>${children(root).map(id=>{const ok=readableCategory(id),on=selected.has(id);return `<button type="button" class="leaf ${on?'selected':''}" draggable="${ok}" data-category="${id}" aria-pressed="${on}" ${ok?'':`disabled title="Keine Leserechte für ${esc(categories[id].name)}"`}><span class="mark" aria-hidden="true">${ok?(on?'✓':''):'⊘'}</span>${esc(categories[id].name)}</button>`;}).join('')}</div></section>`;}).join('');});
  keepFocus($('#group-options'),()=>{const opt=(v,label)=>`<button type="button" class="leaf ${group===v?'selected':''}" data-action="set-group" data-group="${v}" aria-pressed="${group===v}"><span class="mark" aria-hidden="true">${group===v?'✓':''}</span>${esc(label)}</button>`;$('#group-options').innerHTML=`<section class="category-branch"><p class="root-category static">Kategorien</p><div class="category-leaves">${opt('','Keine Gruppierung')}${roots().map(r=>opt(r,categories[r].name)).join('')}</div></section><section class="category-branch"><p class="root-category static">Datum</p><div class="category-leaves">${opt('date:year','Jahr')}${opt('date:month','Monat')}${opt('date:day','Tag')}</div></section>`;});
  applyCatSearch();
}
function addFilter(id,{targetGroup=null,before='end',sourceGroup=null,auto=false}={}){
  if(!categories[id]||!readableCategory(id)||sourceGroup&&sourceGroup===targetGroup)return;
  if(auto&&state.page==='archive'){const hit=state.filters.find(g=>g.categories.includes(id));if(hit){removeFilter(hit.id,id);return;}}
  ensureArchive();
  if(auto&&!targetGroup){const root=categories[id].parent,same=state.filters.filter(g=>g.categories.every(c=>categories[c]?.parent===root));if(same.length===1)targetGroup=same[0].id;}
  state.filters = insertFilter(state.filters,id,{sourceGroup,targetGroup,before},()=>group(id));
  render();
}
function insertFilter(filters,id,{sourceGroup,targetGroup,before},newGroup){
  if(sourceGroup){
    const source = filters.find(entry=>entry.id===sourceGroup);
    if(sourceGroup===targetGroup || !source?.categories.includes(id))return filters;
    filters = filters.map(entry=>entry===source ? {...entry,categories:entry.categories.filter(category=>category!==id)} : entry)
      .filter(entry=>entry.categories.length);
  }
  const target = filters.find(entry=>entry.id===targetGroup);
  if(target){
    if(target.categories.includes(id))return filters;
    return filters.map(entry=>entry===target ? {...entry,categories:[...entry.categories,id]} : entry);
  }
  const index = filters.findIndex(entry=>entry.id===before);
  const next = [...filters];
  next.splice(index<0?next.length:index,0,newGroup());
  return next;
}
function setGrouping(value){ensureArchive();state.resultGroup=value;render();}
function removeFilter(gid,id){const g=state.filters.find(g=>g.id===gid);if(!g)return;g.categories=g.categories.filter(c=>c!==id);state.filters=state.filters.filter(g=>g.categories.length);render();}
function historyText(d){return (d.previous||[]).map(name=>`War vorher in der Kategorie ‚${name}‘.`).join(' ');}
function row(d){return `<div class="doc-row ${d.id===state.selected?'selected':''} ${d.id===state.arrival?'arrived':''}" role="row" data-row="${d.id}"><div class="document-cell" role="cell"><button class="document-title" type="button" data-action="details" data-id="${d.id}">${esc(d.title)}</button><small>${esc(d.ref)}${d.previous?.length?` <span class="row-history" title="${esc(historyText(d))}">↳ ${esc(historyText(d))}</span>`:''}</small></div><div class="category-cell" role="cell">${d.cats.filter(readableCategory).map(id=>`<span class="doc-category" title="${esc(categories[categories[id].parent]?.name)}">${esc(categories[id].name)}</span>`).join('')}${state.page==='archive'&&state.without.length?'<span class="inbox-tag">Posteingang</span>':''}</div><div role="cell"><span class="file-type ${fileType(d).toLowerCase()}">${fileType(d)}</span></div><time role="cell" class="doc-date">${d.date}</time><button type="button" class="row-menu" data-action="select-document" data-id="${d.id}" aria-label="Aktionen für ${esc(d.title)}">•••</button></div>`;}
function renderRows(docs){
  if(!docs.length)return '<p class="empty">Keine lesbaren Dokumente gefunden. Passe die Suche oder die Filter an.</p>';if(!state.resultGroup)return docs.map(row).join('');
  const g=state.resultGroup,isDate=g.startsWith('date:'),mon=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],dkey=d=>{const[dd,mm,yy]=d.date.split('.');return g==='date:year'?yy:g==='date:month'?yy+'-'+mm:yy+'-'+mm+'-'+dd;},dlabel=k=>{const[yy,mm,dd]=k.split('-');return g==='date:year'?yy:g==='date:month'?mon[+mm-1]+' '+yy:dd+'.'+mm+'.'+yy;};const buckets=new Map();(isDate?[...docs].sort((a,b)=>dkey(b).localeCompare(dkey(a))):docs).forEach(d=>{const label=isDate?dlabel(dkey(d)):d.cats.filter(id=>categories[id].parent===g&&readableCategory(id)).map(id=>categories[id].name).join(' · ')||'Ohne weitere Zuordnung';if(!buckets.has(label))buckets.set(label,[]);buckets.get(label).push(d);});return [...buckets].map(([label,items])=>`<h3 class="result-group-heading">${esc(label)} <span>${items.length}</span></h3>${items.map(row).join('')}`).join('');
}
function renderMenu(){}
function renderChrome(){
  $('#nav-home').classList.toggle('selected',state.page==='home');$('#admin-nav').hidden=!profiles[state.role]?.admin;$('#admin-nav').classList.toggle('selected',state.page==='admin');
  $('#nav-categories').setAttribute('aria-expanded',state.panel);$('#nav-categories').classList.toggle('selected',state.panel);
  $('#category-panel').hidden=!state.panel;$('#backdrop').hidden=!state.menu;
  for(const t of ['filter','group']){$(`#tab-${t}`).setAttribute('aria-selected',state.tab===t);$(`#tab-${t}`).classList.toggle('selected',state.tab===t);$(`#pane-${t}`).hidden=state.tab!==t;}
  $('#context-search').hidden=$('#global-from-context').hidden=!(state.searchOpen||state.query);renderMenu();
}
function renderHome(){
  $('#cabinet-cards').innerHTML=state.cabinets.map(c=>{const ids=new Set(c.views.flatMap(v=>results({filters:v.filters,without:v.without||[],exact:!!v.exact,query:v.query||''}).map(d=>d.id)));return `<article class="cabinet-card"><div class="card-top"><button class="card-title" type="button" data-cabinet="${c.id}">${esc(c.name)}</button><span class="card-count" title="Lesbare Dokumente">${ids.size}</span></div><div class="card-views">${c.views.map(v=>`<button type="button" data-view="${v.id}">${esc(v.name)} <span>${results({filters:v.filters,without:v.without||[],exact:!!v.exact,query:v.query||''}).length}</span></button>`).join('')}</div></article>`;}).join('');
  const searching=!!state.globalQuery.trim();$('#home-results').hidden=!searching;if(searching){const docs=results({filters:[],without:[],query:state.globalQuery});$('#home-result-count').textContent=docs.length;$('#home-document-list').innerHTML=docs.map(row).join('')||'<p class="empty">Keine lesbaren Dokumente gefunden.</p>';}
}
function renderSelection(docs){const d=docs.find(d=>d.id===state.selected);$('#selection-bar').hidden=!d;$('#selection-bar').innerHTML=d?`<span><strong>${esc(d.title)}</strong>${d.previous?.length?`<small>↳ ${esc(historyText(d))}</small>`:''}</span><div><button type="button" data-action="details" data-id="${d.id}">Öffnen</button><button type="button" data-action="categorize" data-id="${d.id}">Kategorien ändern</button><button type="button" data-action="clear-selection" aria-label="Auswahl aufheben">×</button></div>`:'';}
function render(){
  if(state.page==='admin'&&!profiles[state.role]?.admin)state.page='home';
  document.body.dataset.role=state.role;renderProfiles();
  document.querySelectorAll('.profiles [data-role]').forEach(b=>{const active=b.dataset.role===state.role;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});
  $('#home-screen').hidden=state.page!=='home';$('#archive-screen').hidden=state.page!=='archive';$('#admin-screen').hidden=state.page!=='admin';$('#criteria-bar').hidden=state.page==='admin';$('#view-title').parentElement.hidden=state.page==='home';
  $('#view-title').textContent=state.page==='admin'?'Benutzer, Rechte und Kategorien':currentView()?.name||'Freie Suche';
  $('#view-description').textContent=state.page==='admin'?'Lege Benutzer an, steuere Leserechte je Kategorie und pflege die Kategorienstruktur.':'';
  renderChrome();renderTour();renderFilters();
  if(state.page==='home')renderHome();else if(state.page==='admin')renderAdmin();else{const docs=results();if(!docs.some(d=>d.id===state.selected))state.selected=null;$('#result-count').textContent=docs.length;$('#document-list').innerHTML=renderRows(docs);renderSelection(docs);}
  $('#rights-button').hidden=!profiles.anna;$('#rights-button').textContent=`Demo-Recht „Verträge“ ${profiles.anna?.rights.includes('vertraege')?'entziehen':'wiederherstellen'}`;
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

function filterCategoryPicker(groups, type, selected){
  if(!groups.length) return '<p>Für dieses Profil sind keine Kategorien auswählbar.</p>';
  const options = groups.map(({root, ids})=>`
    <div class="checklist-group">
      <strong>${esc(categories[root].name)}</strong>
      ${ids.map(id=>`<label class="check-row"><input type="${type}" name="category" value="${id}" ${selected.includes(id)?'checked':''}> ${esc(categories[id].name)}${categories[id].root?' · Alle Unterkategorien':''}</label>`).join('')}
    </div>`).join('');
  return `<fieldset class="category-checklist pick-categories"><legend>Kategorien</legend>${options}</fieldset>`;
}

function chooseCategory(gid, inSentence=false){
  const filter = inSentence && state.filters.find(entry=>entry.id===gid);
  const options = roots().map(root=>({root, ids:[root,...children(root)].filter(readableCategory)}))
    .filter(option=>option.ids.length);
  const first = options[0]?.ids[0];
  const selected = filter ? filter.categories : first ? [first] : [];
  const title = inSentence ? (filter?'Bedingung bearbeiten':'Kategorie hinzufügen')
    : gid ? 'ODER-Kategorie hinzufügen' : 'Neue UND-Gruppe';
  const help = filter ? 'Eine der ausgewählten Kategorien genügt. Entferne Häkchen, um die Bedingung anzupassen.'
    : gid ? 'Mindestens eine Kategorie dieser Gruppe muss zutreffen.'
    : inSentence ? (state.filters.length&&state.page==='archive'?'Diese Kategorie muss zusätzlich passen.':'Wähle die erste Kategorie für deine Suche.')
    : 'Diese Kategorie muss zusätzlich zu allen anderen Gruppen zutreffen.';
  showModal(`<h2>${title}</h2><p>${help}</p>${filterCategoryPicker(options,filter?'checkbox':'radio',selected)}`,
    first ? form=>{
      if(!filter){
        addFilter(form.get('category'),{targetGroup:gid});
        return;
      }
      const checked = form.getAll('category').filter(readableCategory);
      const retained = filter.categories.filter(id=>!readableCategory(id)||checked.includes(id));
      filter.categories = [...new Set([...retained,...checked])];
      state.filters = state.filters.filter(entry=>entry.categories.length);
      render();
    } : null,
    filter?'Übernehmen':'Hinzufügen');
  if(inSentence){
    $('#modal').addEventListener('close',()=>{
      const edited = gid ? document.getElementById('sentence-choice-'+gid) : null;
      (edited || $('.sentence-add')).focus();
    },{once:true});
  }
}
function action(name,data){const d=state.docs.find(d=>d.id===data.id);switch(name){
  case 'home':goHome();break;
  case 'toggle-menu':state.menu=!state.menu;if(state.menu&&narrow())state.panel=false;render();break;
  case 'toggle-panel':state.panel=!state.panel;if(state.panel&&narrow())state.menu=false;render();break;
  case 'close-panel':state.panel=false;render();$('#nav-categories').focus();break;
  case 'panel-tab':if(['filter','group'].includes(data.tab)){state.tab=data.tab;render();}break;
  case 'toggle-root':state.collapsed=state.collapsed.includes(data.root)?state.collapsed.filter(r=>r!==data.root):[...state.collapsed,data.root];render();break;
  case 'toggle-cabinet':state.menuOpen=state.menuOpen.includes(data.cab)?state.menuOpen.filter(c=>c!==data.cab):[...state.menuOpen,data.cab];render();break;
  case 'set-group':setGrouping(data.group);break;
  case 'reset-filters':if(state.page==='archive'){state.filters=[];state.without=[];state.exact=false;state.resultGroup='';render();}break;
  case 'search-focus':if(state.page==='archive'){state.searchOpen=true;state.menu=false;render();$('#search').focus();}else{if(state.page!=='home')goHome();state.menu=false;render();$('#global-search').focus();}break;
  case 'global-from-context':state.globalQuery=state.query;state.menu=false;goHome();$('#global-search').focus();break;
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
  case 'unpin':state.opened=state.opened.filter(id=>id!==data.cabinetId);if(state.cabinets.find(c=>c.id===data.cabinetId)?.views.some(v=>v.id===state.viewId))goHome();else render();break;
  case 'remove-filter':removeFilter(data.groupId,data.categoryId);break;
  case 'choose-category':chooseCategory(data.groupId);break;
  case 'sentence-edit':chooseCategory(data.groupId,true);break;
  case 'sentence-add':chooseCategory(null,true);break;
  case 'select-document':if(d&&canRead(d)){state.selected=d.id;if(state.page==='home')documentDetails(d.id);else render();}break;
  case 'close-modal':$('#modal').close();break;
  case 'clear-grouping':state.resultGroup='';render();break;
  case 'clear-selection':state.selected=null;render();break;
  case 'details':documentDetails(data.id);break;
  case 'search-view':Object.assign(state,{page:'archive',viewId:null,filters:[],resultGroup:'',without:[],exact:false,query:state.globalQuery});$('#search').value=state.query;state.searchOpen=!!state.query;render();break;
  case 'add-document':{showModal(`<h2>Dokument hinzufügen</h2><p>Ein lokales Dokument für deinen Durchlauf. Text wird als HTML dargestellt, ein PDF lässt sich optional anhängen.</p><label>Titel<input name="name" required maxlength="120" placeholder="Zum Beispiel: Rechnung Büromaterial"></label>${categoryChecklist()}<label>Dokumentinhalt<textarea name="description" rows="5" maxlength="12000" placeholder="Text oder Beschreibung – wird auch von der Volltextsuche gefunden"></textarea></label><label>Optionales PDF (bis 20 MB)<input type="file" name="file" accept=".pdf,application/pdf"></label><p class="detail-note">Es wird nichts hochgeladen. Neuladen oder Neustart entfernt das Dokument wieder.</p>`,addDocument,'Hinzufügen');break;}
  case 'new-cabinet':state.menu=false;render();showModal('<h2>Dein neuer Aktenschrank</h2><p>Ein persönlicher Platz für mehrere gespeicherte Ansichten.</p><label>Name<input name="name" required maxlength="60" placeholder="Zum Beispiel: Mein Überblick"></label>',f=>{const id=`custom-${++cabinetCounter}`;state.cabinets.push({id,name:f.get('name').trim(),subtitle:'Persönlicher Aktenschrank',icon:'▤',description:'Deine selbst zusammengestellten Ansichten.',views:[]});pinCabinet(id);goHome();notify('Schrank angelegt. Speichere eine Suche darin als Ansicht.');},'Anlegen');break;
  case 'save-view':showModal(`<h2>Ansicht speichern</h2><p>ODER-Gruppen, UND-Verknüpfungen, Volltext und Treffergruppierung werden gemeinsam gespeichert.</p><label>Name<input name="name" required maxlength="60" value="${esc(currentView()?.name||'Meine Ansicht')}"></label><label>Aktenschrank<select name="cabinet">${state.cabinets.map(c=>`<option value="${c.id}" ${c.views.some(v=>v.id===state.viewId)?'selected':''}>${esc(c.name)}</option>`).join('')}<option value="__new">＋ Neuer Aktenschrank …</option></select></label><label>Name des neuen Aktenschranks (nur bei „Neuer Aktenschrank“)<input name="newcabinet" maxlength="60" placeholder="Zum Beispiel: Mein Überblick"></label>`,f=>{let c=state.cabinets.find(c=>c.id===f.get('cabinet'));if(f.get('cabinet')==='__new'){const cn=f.get('newcabinet').trim();if(!cn){notify('Bitte einen Namen für den neuen Aktenschrank angeben.');return;}c={id:`custom-${++cabinetCounter}`,name:cn,subtitle:'Persönlicher Aktenschrank',icon:'▤',description:'Deine selbst zusammengestellten Ansichten.',views:[]};state.cabinets.push(c);}if(!c)return;const name=f.get('name').trim();let v=c.views.find(v=>v.id===state.viewId&&v.name===name);if(!v){v={id:`custom-view-${++viewCounter}`};c.views.push(v);}Object.assign(v,{name,filters:clone(state.filters),resultGroup:state.resultGroup,without:[...state.without],exact:state.exact,query:state.query});state.viewId=v.id;pinCabinet(c.id);render();notify('Persönliche Ansicht gespeichert.');},'Speichern');break;

  case 'categorize':if(d&&canRead(d))showModal(`<h2>Kategorien ändern</h2><p>${esc(d.title)}</p>${categoryChecklist(d.cats)}<p class="detail-note">Ohne Kategorie landet das Dokument im Posteingang. Entfernte Kategorien bleiben nachvollziehbar.</p>`,f=>{setCategories(d.id,f.getAll('cats'));notify('Kategorien aktualisiert.');},'Speichern');break;
}}
document.addEventListener('click',event=>{const b=event.target.closest('button');if(!b||b.disabled)return;const data=b.dataset;if(!Object.keys(data).length)return;if(!['tour-toggle','tour-restart','reset'].includes(data.action))pause();if(data.role)switchRole(data.role);else if(data.view){state.menu=false;openView(data.view);}else if(data.cabinet){state.menu=false;const c=state.cabinets.find(c=>c.id===data.cabinet);if(c?.views.length)openView(c.views[0].id);else notify('Speichere zuerst eine Ansicht in diesem Schrank.');}else if(data.category)addFilter(data.category,{auto:true});else if(data.action)action(data.action,data);});
$('#modal-form').addEventListener('submit',event=>{if(event.submitter?.value!=='confirm')return;const f=new FormData(event.target);if(f.has('name')&&!f.get('name').trim()){event.preventDefault();event.target.elements.name.setCustomValidity('Bitte einen Namen eingeben.');event.target.elements.name.reportValidity();return;}dialogAction?.(f);});
$('#modal-form').addEventListener('input',event=>event.target.setCustomValidity?.(''));
$('#search').addEventListener('input',event=>{pause();state.query=event.target.value;render();});
$('#admin-screen').addEventListener('change',event=>{const box=event.target.closest('input[data-right-user]');if(!box)return;const p=profiles[box.dataset.rightUser],id=box.dataset.rightCategory;if(!p||!categories[id])return;pause();p.rights=p.rights.filter(r=>r!==id);if(box.checked)p.rights.push(id);render();[...document.querySelectorAll('input[data-right-user]')].find(i=>i.dataset.rightUser===box.dataset.rightUser&&i.dataset.rightCategory===id)?.focus();});
$('#global-search').addEventListener('input',event=>{pause();state.globalQuery=event.target.value;if(state.page!=='home'){state.page='home';state.selected=null;state.menu=false;}render();});
$('#exact').addEventListener('change',event=>{pause();state.exact=event.target.checked;render();});
$('#cat-search').addEventListener('input',applyCatSearch);
document.addEventListener('keydown',event=>{if(event.key!=='Escape'||$('#modal').open)return;if(state.panel){state.panel=false;render();$('#nav-categories').focus();}});
$('#backdrop').addEventListener('click',()=>{state.menu=false;state.panel=false;render();});
addEventListener('resize',()=>renderChrome());
document.addEventListener('dragstart',event=>{const chip=event.target.closest('[data-filter-category], [data-category]');if(!chip)return;const id=chip.dataset.filterCategory||chip.dataset.category;if(!readableCategory(id)){event.preventDefault();return;}pause();dragPayload={category:id,sourceGroup:chip.dataset.sourceGroup||null};event.dataTransfer.setData('application/x-registratur-category',JSON.stringify(dragPayload));event.dataTransfer.setData('text/plain',id);event.dataTransfer.effectAllowed=dragPayload.sourceGroup?'move':'copy';});
function clearDrag(){
  document.querySelectorAll('.drop-hover').forEach(el=>el.classList.remove('drop-hover'));
  $('#sentence-drop-note').hidden=true;
}
const dropTarget = event=>event.target.closest('[data-filter-group], [data-insert-before]');
function dropPlacement(target,sourceGroup){
  return {sourceGroup,targetGroup:target?.dataset.filterGroup,before:target?.dataset.insertBefore};
}
function showDropPreview(target){
  const {category,sourceGroup} = dragPayload;
  const inArchive = state.page==='archive', current = inArchive ? state.filters : [];
  const placement = dropPlacement(target,sourceGroup);
  const filters = insertFilter(current,category,placement,()=>({categories:[category]}));
  const query = inArchive ? state.query : state.globalQuery;
  const count = results({filters, query, without:inArchive?state.without:[], exact:inArchive&&state.exact}).length;
  const note = $('#sentence-drop-note');
  const label = filters===current ? 'Bereits ausgewählt' : placement.targetGroup ? 'Alternative hinzufügen' : 'Zusätzliche Bedingung';
  note.textContent = `${label} · ${count} Treffer nach dem Ablegen`;
  note.hidden=false;
}
for(const bar of [$('#criteria'), $('.filter-sentence')]){
  bar.addEventListener('dragover',event=>{
    if(!dragPayload)return;
    event.preventDefault();
    const target = dropTarget(event), highlighted = target || bar;
    if(!highlighted.classList.contains('drop-hover')){
      clearDrag();
      highlighted.classList.add('drop-hover');
      if(bar.classList.contains('filter-sentence'))showDropPreview(target);
    }
    event.dataTransfer.dropEffect=dragPayload.sourceGroup?'move':'copy';
  });
  bar.addEventListener('dragleave',event=>{if(!bar.contains(event.relatedTarget))clearDrag();});
  bar.addEventListener('drop',event=>{
    if(!dragPayload)return;
    event.preventDefault();
    clearDrag();
    const {category,sourceGroup} = dragPayload;
    dragPayload=null;
    addFilter(category,dropPlacement(dropTarget(event),sourceGroup));
  });
}
document.addEventListener('dragend',()=>{dragPayload=null;clearDrag();});
window.addEventListener('pagehide',event=>{if(!event.persisted)releaseFiles();});
render();if(demo)schedule();
})();
