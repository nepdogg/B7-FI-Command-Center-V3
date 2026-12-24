(()=>{
 const store=window.localStorage, pref='fi.workspace.v15', url=new URL(location.href);
 const building=url.searchParams.get('building')||store.getItem(pref);
 const b5=building==='B5', site=b5?'B5':'B7';
 const prefix=b5?'fi:B5:':'';
 function scope(s){
   if(!b5)return s;
   return Object.freeze({getItem:k=>s.getItem(prefix+k),setItem:(k,v)=>s.setItem(prefix+k,v),removeItem:k=>s.removeItem(prefix+k)});
 }
 document.documentElement.dataset.building=site;
 let switching=false;
 for(const btn of document.querySelectorAll('#stickyShell button.fi-building')){
   btn.setAttribute('aria-pressed',String(btn.value===site));
   btn.title=btn.value===site?site+' selected':'Switch to '+btn.value;
   btn.addEventListener('click',async e=>{
     e.stopPropagation();
     if(btn.value===site||switching)return;
     if(window.B7HasUnsavedChanges?.()||window.fiSetupDirty){
       alert('Save or cancel your edits before switching buildings.');return;
     }
     switching=true;
     try{
       if(window.B7Shared?.flushSharedSaves && !await window.B7Shared.flushSharedSaves())throw Error('B7 still has pending changes. Check Microsoft List sync and try again.');
       if(window.B7HasUnsavedChanges?.()||window.fiSetupDirty)throw Error('Finish editing before switching buildings.');
       store.setItem(pref,btn.value);
       url.searchParams.set('building',btn.value);url.hash='';
       location.replace(url.href);
     }catch(err){switching=false;alert(err.message)}
   })
 }
 if(b5){
   document.getElementById('headerModeLabel').textContent='B5 LOCAL MODE';
   document.getElementById('headerConnectionLabel').textContent='THIS BROWSER ONLY';
   window.B7Shared={isActive:()=>false,activity:msg=>{document.getElementById('footerActivity').textContent='B5 · '+msg}};
 }
 (function(localStorage,sessionStorage,FI_SITE,FI_B5,FI_PREFIX){
// The Windows launcher receives diagnostics only from its own localhost page.
(() => {
  if (location.origin !== 'http://localhost:5500') return;
  const session = window.crypto?.randomUUID?.() || Date.now().toString(36);
  let send = Promise.resolve();
  window.B7Log = (event, detail = {}) => {
    const body = JSON.stringify({event, session, building:FI_SITE, ...detail});
    send = send.then(() => fetch('/_cc_event', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body, keepalive: true,
    })).then(response => {
      if (!response.ok) throw new Error('Launcher log HTTP ' + response.status);
    }).catch(error => console.warn('Launcher activity log:', error.message));
  };
  document.addEventListener('click', event => {
    const target=event.target.closest?.('button,[role="button"]');
    if(!target)return;
    const attrs=Object.keys(target.dataset);
    const operation=attrs.find(key=>/^(save|delete|archive|restore|export|import|sharedAction)/.test(key));
    const action=target.dataset.act;
    if(operation||['save','archive','delete','export'].includes(action)||target.id==='headerModeCenter'||target.id.startsWith('mu-')){
      window.B7Log('ACTION_ATTEMPT',{action:operation||action||target.id,
        result:operation==='sharedAction'?target.dataset.sharedAction:undefined});
    }
  },true);
  const seen12=new Map();
  function report12(code){
    const now=Date.now(),prior=seen12.get(code);
    if(prior&&now-prior.time<60000){prior.count++;return}
    const record={time:now,count:0};seen12.set(code,record);
    window.B7Log('APP_ERROR',{result:code});
    setTimeout(()=>{if(seen12.get(code)===record)seen12.delete(code);if(record.count)window.B7Log('APP_ERROR',{result:code+' · repeated '+record.count+' times in 60s'})},60000)
  }
  window.addEventListener('error',event=>{
    const file=String(event.filename||'').split(/[?#]/)[0].split('/').pop().replace(/[^a-z0-9._-]/gi,'').slice(-60);
    const type=/ResizeObserver/.test(event.message||'')?'ResizeObserver':event.error?.name||'Error';
    report12(type+' '+(file||'browser')+' '+(event.lineno||0)+':'+(event.colno||0))
  });
  window.addEventListener('unhandledrejection',event=>report12('Promise '+(event.reason?.name||'Error')));
  window.B7Log('APP_START');
})();
(()=>{
const id=localStorage.getItem('station43')||crypto.randomUUID?.()||Math.random().toString(36).slice(2);
localStorage.setItem('station43',id);
const name=()=>localStorage.getItem('stationName43')||'Station '+id.slice(0,5);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const time=x=>x?new Date(x).toLocaleString():'—', info=()=>window.sync43?.info()||{label:'Local mode',queue:[],devices:[]};
let logs=[],db,storageError='',showing=false,filter='All',prior=window.B7Log,noticeTimer,selected=null;
const labels={LIST_COMBINED:'Merged · latest version verified',LOCAL_SAVE:'Saved locally',LIST_SAVE_START:'Uploading',LIST_SAVE_PENDING:'Queued',LIST_SAVE_VERIFIED:'List verified',LIST_SAVE_PAUSED:'Save paused',LIST_CHANGES_RECEIVED:'Update received',LIST_CONFLICT:'Conflict',LIST_DELETE_VERIFIED:'Delete verified',LIST_SAVE_ACCEPTED:'List accepted',LIST_SUPERSEDED:'Replaced by newer edit'};
const label=x=>labels[x.event]||x.event.replaceAll('_',' ');
function write(row){
 if(!db)return;
 try{const tx=db.transaction('events','readwrite');tx.objectStore('events').put(row);tx.onabort=()=>storageError='Activity history storage failed'}catch{storageError='History unavailable'}
}
try{
 const request=indexedDB.open('FI-activity-'+FI_SITE,1);
 request.onupgradeneeded=()=>request.result.createObjectStore('events',{keyPath:'id'});
 request.onerror=()=>storageError='Local history unavailable';
 request.onsuccess=()=>{
  db=request.result;logs.forEach(write);
  const read=db.transaction('events').objectStore('events').getAll();
  read.onsuccess=()=>{logs=[...new Map([...read.result,...logs].map(x=>[x.id,x])).values()].sort((a,b)=>b.at-a.at);if(showing)render()}
 }
}catch{storageError='Session history only'}
const host=document.createElement('div'),root=host.attachShadow({mode:'open'});
document.body.append(host);
root.innerHTML=`<style>
:host{all:initial}*{box-sizing:border-box}dialog{color:#fff;background:#050505;border:1px solid #bbb;border-radius:7px;padding:6px;width:96vw;max-width:1500px;max-height:94vh;font:700 14px Arial;text-transform:uppercase;overflow:auto;color-scheme:dark}
dialog::backdrop{background:#000b}h1,h2,th,button:hover,button:focus-visible,button.on{background:linear-gradient(105deg,#aaa,#eee,#aaa);color:#050505}h1,h2{margin:0;text-align:center;font:900 18px Arial;padding:6px}h2{font-size:13px}button,input,select{color:white;background:linear-gradient(#222,#050505);border:1px solid #aaa;border-radius:4px;font:inherit;padding:8px;text-transform:uppercase;cursor:pointer}input{min-width:150px;flex:1;cursor:text}option{background:#111}
section,nav{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0;align-items:center}section article{flex:1;min-width:125px;text-align:center;border:1px solid #999;border-radius:4px;overflow:hidden}strong{display:block;font-size:22px;padding:6px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{padding:8px;text-align:left;border-bottom:1px solid #555;overflow-wrap:anywhere}th{position:sticky;top:0}tr:nth-child(even){background:#171717}tr[data-id]:hover{background:#343434;cursor:pointer}.ok{color:#81ebac}.bad{color:#ff8989}.wait{color:#ffd06a}#rows{max-height:46vh;overflow:auto}#detail{white-space:pre-wrap;overflow-wrap:anywhere;max-height:25vh;overflow:auto;text-transform:none;line-height:1.45}#notice{position:fixed;bottom:7vh;left:50%;transform:translateX(-50%);padding:12px 18px;border:1px solid #aaa;background:#101010;color:#fff;z-index:2147483647;font:bold 15px Arial;text-transform:uppercase;border-radius:6px;pointer-events:none}#notice:empty{display:none}#msg{color:#ffd06a}#health{padding:7px;line-height:1.5}#close{float:right;padding:3px 10px}
:host([data-page]){display:block;width:100%;min-width:0}:host([data-page]) dialog{display:block;position:static;margin:0;width:100%;max-width:none;max-height:none;padding:0;border:0;font-size:clamp(12px,1vw,19px)}:host([data-page]) #rows{max-height:55vh}:host([data-page]) table{font-size:inherit}:host([data-page]) h1{font-size:1.5em}:host([data-page]) nav button{flex-grow:1}
</style><div id="notice"  role="status"></div><dialog aria-label="Activity Center"><h1><button id="close">Close ×</button>${FI_SITE} · Activity Center</h1>
<div id="health"></div><nav id="actions"></nav><div id="msg" role="status"></div><section id="stats"></section>
<nav id="tabs"></nav><nav><input placeholder="Search tool, user, value or device" id="q"><input type="date" id="date" aria-label="Filter by date"><button id="export">Export filtered log</button><button id="station">Name workstation</button></nav>
<button id="undo" hidden>Restore previous value</button><div id="detail"></div><div id="rows"></div><nav><button id="prev">◀ Previous</button><span id="count"></span><button id="next">Next ▶</button></nav></dialog>`;
const get=k=>root.getElementById(k),dlg=get('close').closest('dialog');
let page=0,filtered=[],sequence=0;
const bad=/FAIL|ERROR|PAUSED|CONFLICT|TIMEOUT|REQUIRED|MISMATCH/;
function record(event,detail={}){
 const v=info(),row={...detail,event,id:id+'-'+Date.now()+'-'+(++sequence)+'-'+Math.random(),at:Date.now(),user:v.user||'Local',device:name(),building:FI_SITE};
 logs.unshift(row);write(row);
 if(labels[event]||bad.test(event)||event==='LIST_CONNECTED'){
  const saved=row.changes?row:row.save?logs.find(x=>x.save===row.save&&x.event==='LOCAL_SAVE'):null;
  const change=saved?.changes?.find(x=>Object.keys(x.badges||{}).length),key=Object.keys(change?.badges||{})[0];
  const msg=label(row)+' · '+(key?change.tool+' · '+key+' → '+Object.values(change.badges[key].after).join(' / '):row.action||row.result||v.label);
  queueMicrotask(()=>{
   const footer=document.getElementById('footerActivity');
   if(footer){footer.textContent='✦ '+msg+' · '+new Date().toLocaleTimeString();footer.title=msg+' · Open Activity Center'}
   if(!['LIST_SAVE_START','LIST_SAVE_PENDING','LIST_SAVE_ACCEPTED'].includes(event)){
    get('notice').textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>get('notice').textContent='',3200)
   }
  })
 }
 if(showing)render()
}
window.B7Log=(e,d={})=>{
 try{record(e,d)}catch(err){console.warn('Activity Center',err)}
 try{prior?.(e,{...d,changes:d.changes?.map(({tool,fields})=>({tool,fields}))})}catch(err){console.warn(err)}
};
window.journal43={id,name,recent:()=>logs.filter(x=>x.event==='LIST_SAVE_VERIFIED'&&x.user===info().user&&x.device===name()).slice(0,12).map(x=>({at:x.at,save:x.save,action:String(x.action||'').slice(0,110),event:x.event}))};
const tabs=['All','Alerts','Tool updates','Saves','Sync','Login','Pending','Failed','Conflicts','Devices','Shared','Connection'];
let mounted45=false;
window.activity45=(tab)=>{
 const zone=document.getElementById('activity45');if(!zone)return;
 if(tab||!mounted45){filter=tab||'All';page=0;selected=null;get('q').value=get('date').value=get('detail').textContent=''}
 mounted45=true;host.setAttribute('data-page','');zone.append(host);dlg.setAttribute('open','');get('close').textContent='Back';showing=true;render()
};
window.unmount45=center=>{
 if(!mounted45||center==='activity')return;
 mounted45=false;showing=false;dlg.removeAttribute('open');host.removeAttribute('data-page');document.body.append(host);get('close').textContent='Close ×'
};
function open(t='All'){
 if(mounted45)return window.activity45(t);
 filter=t;page=0;selected=null;get('detail').textContent='';get('date').value=get('q').value=get('msg').textContent='';
 if(!dlg.open){(document.fullscreenElement||document.body).append(host);dlg.showModal()}
 showing=true;render()
}
function render(){
 const v=info(),queue=v.queue,devices=v.devices;
 get('health').textContent=[name(),v.user,v.label,'Last successful sync '+time(v.last),v.ms!=null?'Last check '+v.ms+' ms':'',v.error,storageError].filter(Boolean).join('  ·  ');
 const buttons=(arr,attr)=>arr.map(x=>`<button data-${attr}="${x}" class="${filter===x?'on':''}">${x}</button>`).join('');
 if(!get('actions').children.length&&window.sync43)get('actions').innerHTML=buttons(['Force sync','Force reconnect','Sign in again','Retry pending','Compare pending','Review conflict','Diagnostics'],'action');
 get('tabs').innerHTML=buttons(tabs,'tab');
 const tests={'All':()=>true,'Alerts':x=>x.event.startsWith('ALERT_'),'Tool updates':x=>x.changes?.length,'Saves':x=>/SAVE|DELETE|SUPERSEDED/.test(x.event),'Sync':x=>x.event.startsWith('LIST'),'Login':x=>/AUTH|CONNECT/.test(x.event),'Failed':x=>bad.test(x.event),'Conflicts':x=>/CONFLICT/.test(x.event),'Connection':x=>/AUTH|LIST/.test(x.event)};
 const counts=[['Local saves',logs.filter(x=>x.event==='LOCAL_SAVE').length],['Verified saves',logs.filter(x=>x.event==='LIST_SAVE_VERIFIED').length],['Pending edits',queue.length],['Error events',logs.filter(tests.Failed).length],['Conflicts',logs.filter(tests.Conflicts).length],['Devices seen · 5 min',devices.length]];
 get('stats').innerHTML=counts.map(([k,n])=>`<article><h2>${k}</h2><strong>${n}</strong></article>`).join('');
 const sources={Pending:queue,Devices:devices.map(x=>({event:'DEVICE',device:x.device||'Legacy',user:x.user,at:Date.parse(x.lastSeen),action:'Last sync '+time(x.sync)})),Shared:v.recent||[]};
 const q=get('q').value.trim().toLowerCase(),date=get('date').value;
 filtered=(sources[filter]||logs).filter(x=>(!tests[filter]||tests[filter](x))&&(!q||JSON.stringify(x).toLowerCase().includes(q))&&(!date||new Date(x.at).toDateString()===new Date(date+'T00:00').toDateString()));
 const slice=filtered.slice(page*60,page*60+60);
 get('count').textContent=filtered.length+' entries · Page '+(page+1)+(filter==='Shared'?' · Recent verified saves from workstation heartbeats':'');
 get('rows').innerHTML='<table><thead><tr><th>Time</th><th>Workstation / user</th><th>Source</th><th>Update</th><th>Status</th><th>Time taken</th></tr></thead><tbody>'+slice.map((x,i)=>`<tr data-id="${i}" tabindex="0"><td>${esc(time(x.at))}</td><td>${esc(x.device||name())} · ${esc(x.user||v.user)}</td><td>${esc(x.source||'—')}</td><td>${esc(x.action||x.result||x.changes?.map(c=>c.tool).join(', ')||'—')}</td><td class="${bad.test(x.event)?'bad':/VERIFIED|CONNECTED|LOCAL_SAVE/.test(x.event)?'ok':'wait'}">${esc(label(x))}</td><td>${x.elapsedMs!=null?Number(x.elapsedMs)+' ms':'—'}</td></tr>`).join('')+'</tbody></table>'+(slice.length?'':'<p>No matching activity</p>');
 const linked=selected?.save?logs.filter(x=>x.save===selected.save).reverse():[];
 const saved=linked.find(x=>x.event==='LOCAL_SAVE');
 get('undo').hidden=!saved;
 if(!selected)get('detail').textContent='';
 else if(linked.length){
 const a=linked.map(x=>[time(x.at),label(x),x.action,x.result,x.elapsedMs!=null?x.elapsedMs+' ms':''].filter(Boolean).join(' · '));
 for(const x of saved?.changes||[]){
  for(const [k,w] of Object.entries(x.badges||{}))a.push(x.tool+' · '+k.toUpperCase()+' · '+Object.values(w.before).join(' / ')+' → '+Object.values(w.after).join(' / '));
  for(const [k,w] of Object.entries(x.values||{}))a.push(x.tool+' · '+k+' · '+w.before+' → '+w.after)
 }
 get('detail').textContent=a.join('\n')
 }else get('detail').textContent=JSON.stringify(selected,null,2);
}
root.addEventListener('click',async e=>{
 const t=e.target.closest('button,tr');if(!t)return;
 if(t.id==='close'){if(mounted45)window.exitActivity45();else dlg.close();return}
 if(t.dataset.tab){filter=t.dataset.tab;page=0;selected=null;get('detail').textContent=''}
 if(t.id==='next'&&filtered.length>(page+1)*60)page++;
 if(t.id==='prev'&&page)page--;
 if(t.dataset.id!=null){const x=filtered[page*60+Number(t.dataset.id)];selected=selected===x?null:x;get('detail').textContent=''}
 if(t.id==='undo'){
  try{get('msg').textContent=await window.restore43(logs.find(x=>x.save===selected?.save&&x.event==='LOCAL_SAVE'))||'Cancelled'}catch(err){get('msg').textContent=err.message}
 }
 if(t.id==='station'){const v=prompt('Workstation name',name());if(v?.trim())localStorage.setItem('stationName43',v.trim().slice(0,40))}
 if(t.id==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(filtered,null,2)],{type:'application/json'}));a.download=FI_SITE+'-activity-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 if(t.dataset.action){
  get('msg').textContent=t.dataset.action+' requested…';t.disabled=true;
  try{const res=await window.sync43.run(t.dataset.action);get('msg').textContent=res||'';if(typeof res==='object'){get('msg').textContent='Pending comparison';selected=res}if(t.dataset.action==='Diagnostics'&&!mounted45)dlg.close()}
  catch(err){get('msg').textContent=err.message}finally{t.disabled=false}
 }
 render()
});
root.addEventListener('input',()=>{page=0;render()});
root.addEventListener('keydown',e=>{if(e.key==='Enter')e.target.closest('tr')?.click()});
dlg.onclose=()=>{showing=false;get('detail').textContent=''};
const footer=document.querySelector('.footer-activity');
footer.tabIndex=0;footer.setAttribute('role','button');footer.title='Open Activity Center';
function route43(e){
 const f=e.target.closest?.('.footer-activity'),h=e.target.closest?.('#headerModeCenter');
 if(!f&&!h)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(f&&!document.body.classList.contains('presentation-mode'))return window.openActivity45();open(f?'All':e.target.closest('#klaUsersRight')?'Devices':'Connection')
}
window.addEventListener('click',route43,true);
window.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))route43(e)},true);
setInterval(()=>{if(showing)render();const v=info();footer.dataset.pending=v.queue.length?String(v.queue.length):'';footer.dataset.problem=v.error?'true':'false'},2000);
record('APP_START')
})();

/* Bundled source: js/app.js */
(()=>{'use strict';
const VERSION='15.0.45', BUILD='20261214-V15.0.45-SILVER';
const ACTIVE_DATASET_KEY='b7fi-command-center-active-dataset-v1216';
const KEY='b7fi-command-center-v3-scenario-test-v6617'; const PROD_KEY='b7fi-command-center-v3'; const ROUTE_KEY='b7fi-command-center-last-route-scenario-test-v6617'; const V2KEY='b7fi-command-center-v2'; const V1KEY='b7fi-v0210-state';
const FI200='FI_200';
const EQUIPMENT_COMPUTERS=[['SS','Subswath Server'],['GPU','GPU Servers'],['DBB','Global Storage Server'],['RTAT','RTAT Server'],['SCC','SCC Computer'],['DAS','DAS Server'],['Host','Host Server'],['Dart','Dart Server']];
const EQUIPMENT_COMPONENT_DEFAULT=[['FWA','Filter Wheel Assembly'],['LCA','Lamp Cooling Assembly']];
const STATUS=['OPI','OI','FI','Engineering','Powered Down','Packing','Shipped','Archived'];
const FAMILIES=['Targa','Panamera','Vanquish','Zephyr','Macan','Boxster','Regera','Celestiq','Taycan'];
const MYSTERY_MEDIA=['raiders.jpg','raiders-win.gif','celebration-raiders-white-team.png','celebration-raiders-black-team.png','celebration-raiders-24.png'];
const PRODUCT_CATALOG={Regera:['D10H','D10L','D10M','R900','R900M','R905','R905i','R905iSens','R905t'],Celestiq:['D11H','D11L','D11M','R910','R910M','R915','R915i','R915t'],Panamera:['2935','2935i','2935Lite','2935Lite_TI','2935LiteS','2935LiteSE','2935t'],Targa:['2955','2955i','2955t','D8L','D8H','D8M'],Macan:['2930XR','2935iXR','2935tXR','2935XR','D7XR'],Boxster:['2915S2'],Vanquish:[],Zephyr:['C200','C205','C300','C305'],Taycan:[]};
const ROUTES={
standard:[['FI_130_010','Calibrations Prep'],['FI_130_025','IR Screening and Imaging'],['FI_130_030','Reference Calibrations'],['FI_130_050','DBB/Global Storage Config & Verifications'],['FI_140_010','Noise Prep'],['FI_140_020','Noise Floor Testing'],['FI_140_030','Stage Accuracy Testing'],['FI_150_010','Reference Matching & Focus curve Check'],['FI_150_020','Focus Cals for Rest of BFBB'],['FI_150_030','Clipping check and Core IP calibrations'],['FI_150_040','200x BF Colors Matching'],['FI_150_050','200x BF Colors Polarized Matching'],['FI_160_010','BFBB Non-Polarized Matching'],['FI_160_020','BFBB Polarized Matching'],['FI_160_030','Non BFBB Matching'],['FI_160_040','Flex Aperture Matching'],['FI_160_045','Sensitivity & A/R-Full Conformance'],['FI_160_050','Pinpoint'],['FI_170_010','290x Superset Optics Fingerprint Data'],['FI_180_010','TDI Contour Metrics for Brightfield Broadband'],['FI_180_030','Fingerprint & MHC Prep'],['FI_180_040','Matching Health Check Data'],['FI_180_050','Fingerprint and Noise Data'],['FI_180_060','Conformance Data Collection'],['FI_190_010','System Verification'],['FI_190_020','Options'],['FI_190_030','Documentation Verification'],['FI_190_040','Final Preps and Checks'],['FI_190_045','Pre-source requirements'],['FI_190_050','Prepack prep and power down'],[FI200,'Final QA and PrePack']],
Regera:[['R9xx_130_10','Tool Config & Verifications'],['R9xx_130_20','IR Screening & Imaging'],['R9xx_130_30','System HC & Calibrations'],['R9xx_130_40','GS Configuration & Verifications'],['R9xx_140_10','Noise Prep'],['R9xx_140_20','Noise Floor Testing'],['R9xx_140_30','Stage Accuracy Test'],['R9xx_150_10','REF Matching'],['R9xx_150_20','Clipping check and Core IP calibrations'],['R9xx_150_30','BFBB Matching'],['R9xx_150_40','BFColors Matching'],['R9xx_150_50','Non-BF & DF Matching'],['R9xx_150_60','Flex Matching'],['R9xx_160_10','Sensitivity DEF Inspections'],['R9xx_160_20','Stage Conformance Inspections'],['R9xx_160_30','System CTD Inspections'],['R9xx_160_40','Design Based Inspections'],['R9xx_170_10','Stage HC'],['R9xx_170_20','AutoFocus & Image Acq'],['R9xx_170_30','Illuminator'],['R9xx_170_40','Image Path'],['R9xx_180_10','System Verifications'],['R9xx_180_20','Options Install & Testing'],['R9xx_180_30','Final Verifications'],['R9xx_180_40','PreSource'],['R9xx_190_10','Data Back up & Clean up'],['R9xx_190_20','Prepack Prep & Power down'],[FI200,'Final QA and PrePack']],
Celestiq:[['R91x_130_10','Tool Config & Verifications'],['R91x_130_20','IR Screening & Imaging'],['R91x_130_30','System HC & Calibrations'],['R91x_130_40','GS Configuration & Verifications'],['R91x_140_10','Noise Prep'],['R91x_140_20','Noise Floor Testing'],['R91x_140_30','Stage Accuracy Test'],['R91x_150_10','REF Matching'],['R91x_150_20','Clipping check and Core IP calibrations'],['R91x_150_30','BFBB Matching'],['R91x_150_40','BFColors Matching'],['R91x_150_50','Non-BF & DF Matching'],['R91x_150_60','Flex Matching'],['R91x_160_10','Sensitivity DEF Inspections'],['R91x_160_20','Stage Conformance Inspections'],['R91x_160_30','System CTD Inspections'],['R91x_160_40','Design Based Inspections'],['R91x_170_10','Stage HC'],['R91x_170_20','AutoFocus & Image Acq'],['R91x_170_30','Illuminator'],['R91x_170_40','Image Path'],['R91x_180_10','System Verifications'],['R91x_180_20','Options Install & Testing'],['R91x_180_30','Final Verifications'],['R91x_180_40','PreSource'],['R91x_190_10','Data Back up & Clean up'],['R91x_190_20','Prepack Prep & Power down'],[FI200,'Final QA and PrePack']]};
function validateB5Catalog(items){
 if(!Array.isArray(items)||items.some(x=>!x||typeof x.type!=='string'||!/^[a-z0-9][a-z0-9 ._()+/-]*$/i.test(x.type)||Object.hasOwn(Object.prototype,x.type)||x.type.toLowerCase()==='standard'||!Array.isArray(x.models)||!x.models.length||x.models.some(m=>typeof m!=='string'||!/^[a-z0-9 ._()+/-]+$/i.test(m))||!Array.isArray(x.steps)||x.steps.length<2||x.steps.at(-1)[0]!==FI200||x.steps.some(r=>!Array.isArray(r)||r.length!==2||typeof r[0]!=='string'||!/^[a-z0-9][a-z0-9_.-]*$/i.test(r[0])||typeof r[1]!=='string'||/[<>]/.test(r[1]))))throw Error('Invalid B5 catalog');
 return items;
}
let b5Catalog=[];
if(FI_B5){
 b5Catalog=validateB5Catalog(JSON.parse(localStorage.getItem(PROD_KEY)||'{}').b5Catalog||[]);
 FAMILIES.length=0;
 for(const k of Object.keys(PRODUCT_CATALOG))delete PRODUCT_CATALOG[k];
 for(const k of Object.keys(ROUTES))if(k!=='standard')delete ROUTES[k];
 for(const entry of b5Catalog){
   FAMILIES.push(entry.type);
   PRODUCT_CATALOG[entry.type]=entry.models;
   ROUTES[entry.type]=entry.steps;
 }
}
function b5Setup(){
 return `<section id="b7-admin-mode" class="panel"><h2>B5 · BUILDING SETUP</h2>
 <div class="b5setup"><p>Local to this browser. Microsoft List is disconnected. B7 process rules are provisional until reviewed for B5.</p>
 <label>Tool type to edit<select id="b5pick"><option value="">Add a tool type</option>${b5Catalog.map((x,i)=>`<option value="${i}">${esc(x.type)}</option>`).join('')}</select></label>
 <label>Tool type<input id="b5type" maxlength="50" placeholder="Enter a B5 tool type"></label>
 <label>Models, separated by commas<input id="b5models" placeholder="Enter model numbers"></label>
 <label>FI and micro schedule checklist · one code | description per line<textarea rows="7" id="b5steps" placeholder="FI_130_010 | First step"></textarea></label>
 <p>Leave the checklist empty to copy the standard FI checklist. FI_200 is added at the end. Use Tool Photos to upload a photo after saving.</p>
 <div><button type="button" id="b5save">Save tool type</button> <button type="button" id="b5clear">Cancel</button> <button type="button" id="b5add">Add tool</button></div><div><button type="button" data-act="export">Export B5 backup</button> <button type="button" id="importJson">Restore B5 backup</button><input id="importFile" type="file" accept="application/json" hidden></div></div></section>`;
}
if(FI_B5){
 const el=id=>document.getElementById('b5'+id);
 function fill(){
   const item=b5Catalog[el('pick').value];
   el('type').value=item?.type||'';el('type').readOnly=!!item;
   el('models').value=item?.models.join(', ')||'';
   el('steps').value=item?.steps.map(row=>row.join(' | ')).join('\n')||'';
   window.fiSetupDirty=false;
 }
 document.addEventListener('input',e=>{if(e.target.matches('#b5type,#b5models,#b5steps'))window.fiSetupDirty=true},true);
 document.addEventListener('change',e=>{if(e.target.id==='b5pick')fill()},true);
 document.addEventListener('click',e=>{
   const id=e.target.id;
   if(id==='b5go'){adminSectionKey='system';go('admin','data');return}
   if(id==='b5clear'){el('pick').value='';fill();return}
   if(id==='b5add'){if(window.fiSetupDirty)return alert('Save the tool type first.');addTool();return}
   if(id!=='b5save')return;
   const type=el('type').value.trim(),models=[...new Set(el('models').value.split(',').map(x=>x.trim()).filter(Boolean))];
   const idx=el('pick').value,rows=el('steps').value.trim();
   if(!/^[a-z0-9][a-z0-9 ._()+/-]*$/i.test(type)||Object.hasOwn(Object.prototype,type)||type.toLowerCase()==='standard'||!models.length||models.some(m=>!/^[a-z0-9 ._()+/-]+$/i.test(m)))return alert('Enter a tool type and at least one model using letters, numbers or common model punctuation.');
   if(idx===''&&b5Catalog.some(x=>x.type.toLowerCase()===type.toLowerCase()))return alert('Select the existing tool type to edit it.');
   let steps=rows?rows.split(/\r?\n/).filter(x=>x.trim()).map(line=>line.split('|').map(v=>v.trim())):clone(ROUTES.standard);
   if(steps.some(row=>row.length!==2||!/^[a-z0-9][a-z0-9_.-]*$/i.test(row[0])||!row[1]||/[<>]/.test(row[1]))||new Set(steps.map(x=>x[0].toUpperCase())).size!==steps.length)return alert('Use one unique code | description per line.');
   if(!steps.some(x=>x[0]===FI200))steps.push([FI200,'Final QA and PrePack']);
   if(steps.length<2||steps.at(-1)[0]!==FI200)return alert('Include a working step and put FI_200 last.');
   if(state.tools.some(t=>t.codename===type&&((t.model&&!models.includes(t.model))||[t.currentChecklist,t.microSchedule,...Object.keys(t.fiChecklistStates||{})].some(c=>c&&!steps.some(r=>r[0]===c)))))return alert('Keep all models and checklist codes used by existing tools.');
   const next=clone(b5Catalog);next[idx===''?next.length:Number(idx)]={type,models,steps};
   const previous=state.b5Catalog;state.b5Catalog=next;if(!saveState('B5 CATALOG SAVED')){state.b5Catalog=previous;return alert('Unable to save B5 catalog. Check available browser storage.')}
   window.fiSetupDirty=false;location.reload();
 },true);
 window.addEventListener('beforeunload',e=>{if(window.fiSetupDirty){e.preventDefault();e.returnValue=''}});
}

const LEAD_TASKS=['Issued system wafers','Notified planning team to transact wafers','Updated wafer log sheet','Requested lamp','Create tool team chat','Request cal chips','Request DSW65F wafers','Create MFG options file','Does system require customer source','Request options','Does system have correct loader','Is CTD data complete','Notify CA team to review CTD data','Has CA team scheduled ship meeting','Is ship meeting completed','Request ship kit','Request POD','Create ship schedule','Notify shipping team about the ship schedule','Antivirus data complete','Ironman complete','System powered down','Options received','POD received','Ship kit received','Sent AV data to CA team','Customer source started','Customer source completed','System OK to power down','Pre-source checklist completed','Options testing completed','CCL completed','FACTD completed','CCL sent to CA team','Sent customer options files to CA team','Sent FACTD files to CA team','Sent system serial label to CA team','Created customer options files','Created IMPACT options files','Created RC options files','Created Install upgrade options files','Create options DVDs','Print out system serial labels','Print out QA checklist','Print out prepack labels'];
const LEAD_STATUSES=['Not Started','In Progress','Complete','N/A','Requirement TBD'];
// V6.6.09 — Lead/Admin checklist is now an authoritative workflow source for badge automation.
// Simple tasks retain the standard statuses. Workflow tasks expose the same meaningful states
// already defined by their corresponding Universal Tool Card badge.
// Keep persisted values compatible with saved tools and linked Lead/Admin tasks.
// First entry in each list is the default. Labels are shared by cards and editors.
function automaticBadge20(t,key){
 const family=String(t.codename||t.family||'').trim().toUpperCase();
 if(key==='postmag'&&!['VANQUISH','ZEPHYR'].includes(family))return 'REQUIRES POSTMAG';
 if(key==='ccl'&&!/\bintel\b/i.test(String(t.customer||'')))return 'N/A';
 if(key==='calChips'&&!['REGERA','CELESTIQ'].includes(family))return 'N/A';
 return '';
}
function skipLead20(t,name){
 return name==='Request cal chips'&&!!automaticBadge20(t,'calChips')||name==='CCL completed'&&!!automaticBadge20(t,'ccl')
}
function progressColor20(t){
 if(localStorage.getItem('fi.progress.color20')!=='tower')return '';
 const tone=b1217Signal(t).tone;
 const color=window.B7LightingSettings?.colorForTone(tone)||towerCustomColor(tone,'lampColor');
 return /^#[0-9a-f]{6}$/i.test(color)?';--progress20:'+color:'';
}
document.addEventListener('change',e=>{
 if(e.target.id==='progressColor20')localStorage.setItem('fi.progress.color20',e.target.value==='tower'?'tower':'silver')
});

const badgeRules={
 pod:{'Need to Request POD':'Need to request','POD Requested':'Requested','POD Received':'Received','POD Started':'Started'},
 externalCables:{'Verify Shipping':'Confirm if shipping','Not Shipping':'Not shipping','Shipping Cables':'Shipping cables'},
 ironman:{'Not Run':'Need to run',Failed:'Failed',Passed:'Passed'},
 sccCleanup:{'Not Started':'Need to cleanup','In Progress':'In progress',Completed:'Completed'},
 backup:{'Not Started':'Need to backup','In Progress':'In progress',Completed:'Completed'},
 ctd:{'Need CTD Data':'Need to complete','CTD Sent to CA':'Sent to CA','CA Reviewing CTD':'CA reviewing','CTD Complete':'CTD complete','Waiting for Customer Approval':'Waiting for customer approval','CTD Approved':'Approved'},
 loader:{'Verify Loader':'Confirm Loader required','Hybrid Loader':'Hybrid Loader','Phoenix 2 Loader':'PHX 2 loader','Phoenix 2 N2 Loader':'PHX 2 N2 Loader','29XX PHX 6 Loader':'29XX PHX 6 Loader','RG/CQ PHX 6 Loader':'RG/CQ PHX 6 Loader','29XX PHX 6 N2 Loader':'29XX PHX 6 N2 Loader','RG/CQ PHX 6 N2 Loader':'RG/CQ PHX 6 N2 Loader'},
 postmag:{'Confirm Postmag Required':'Confirm postmag required','Postmag Required':'Requires postmag','Remove Postmag':'Remove postmag'},
 opk:{'Confirm OPK Required':'Confirm OPK required','OPK Not Required':'Not required','OPK Requested':'Requested','OPK Received':'Received','OPK Installed':'Installed','OPK Testing':'Testing','OPK Installed and Tested':'Installed and tested'},
 optionsTesting:{'Need to Complete Options Testing':'Need to complete','Options Requested':'Requested','Options Received':'Received','Installing Options':'Installing options','Options Installed':'Installed','Testing Options':'Testing options','Options Testing Completed':'Tested and completed'},
 thermalRack:{'Verify Thermal Rack':'Confirm thermal rack','Gen 2 Thermal Rack':'Gen 2 thermal rack','Gen 3 Thermal Rack':'Gen 3 thermal rack'},
 laser:{'Verify Laser':'Confirm laser','V2 Laser':'V2 laser','V3 Laser':'V3 laser'},
 avData:{'Not Run':'Need to complete','AV Scans In Progress':'AV scans in progress','Sent to CA':'Sent to CA','Completed & Approved':'Complete'},
 ccl:{'Confirm CCL Required':'Confirm required','CCL Not Required':'Not required','CCL Required':'Required','CCL In Progress':'In progress','CCL Sent to CA':'Sent to CA','CCL Reviewing':'CA reviewing','CCL Approved':'Approved'},
 wwc:{Required:'Confirm required','Not Required':'Not required',WWC:'WWC','WWC 1':'WWC 1','WWC 2':'WWC 2','WWC 3':'WWC 3'},
 imc:{'Verify IMC Config':'Confirm IMC config','Non Foresight':'Non foresight','Foresight Config':'Foresight','Foresight 2':'Foresight 2','3 Column':'3 column','4 Column':'4 column'},
 factd:{'Need to Test':'Need to test','Testing':'Testing','Completed':'Completed','FACTD Files Sent to CA':'FACTD files sent to CA'},
 poweredDown:{'Confirm System Power':'Confirm system power','System Powered On':'Powered up','System Powered Down':'Powered down'},
 shipMeeting:{'Need Ship Meeting':'Required','Ship Meeting Scheduled':'Scheduled','Ship Meeting Completed':'Completed'},
 calChips:{'Need to Request Cal Chips':'Need to request','Cal Chips Requested':'Requested','Cal Chips Received':'Received','Cal Chips Replaced':'Replaced'},
 ncClose:{'Need to Close All NCs':'Need to close',Reviewing:'Reviewing','All NCs Closed':'All closed'},
 eqChecklists:{'Need to Complete All EQ Checklists':'Need to complete',Reviewing:'Reviewing','All EQ Checklists Completed':'All complete'},
 chiller:{'Verify Chiller':'Confirm if shipping','Not Shipping':'Not shipping',Shipping:'Shipping'},
 optionFiles:{'Need to Create Option Files':'Need to create','MFG File Created':'MFG file created','Impact File Created':'Impact file created','RC File Created':'RC file created','Install File Created':'Install file created','Customer File Created':'Customer file created','DVDs Created':'DVDs created'}
};
const taskBadgeKey={'CCL completed':'ccl','System powered down':'poweredDown','Does system have correct loader':'loader','Is CTD data complete':'ctd','Ironman complete':'ironman','Options testing completed':'optionsTesting'};
function badgeChoice(t,key){
 const rules=badgeRules[key];
 let v=storedBadgeValue(t,key);
 if(!rules)return v;
 const st=t.indicatorStates||{};
 if(key==='loader'&&['Phoenix 6 Loader','Phoenix 6 N2 Loader'].includes(v))
   v=(requiresMST(t)?'RG/CQ ':'29XX ')+v.replace('Phoenix','PHX');
 if(key==='externalCables'&&['Needed','Requested','Received','Missing','Complete'].includes(v))v='Shipping Cables';
 if(key==='ctd'&&v==='CA Completed CTD')v='CA Reviewing CTD';
 if(key==='sccCleanup'||key==='backup'){if(v==='Under Way')v='In Progress'}
 if(key==='optionsTesting'&&v==='Installing and Testing Options')v='Testing Options';
 if(key==='postmag'&&automaticBadge20(t,key))return 'Postmag Required';
 if(key==='optionFiles')v=({'Create Impact Option File':'MFG File Created','Create RC Option File':'Impact File Created','Create Customer Option File':'RC File Created','Option Files Created':'Customer File Created'})[v]||v;
 if(key==='ccl'&&v==='CCL Completed')v='CCL Sent to CA';
 if(key==='poweredDown'&&fi200Started(t))v='System Powered Down';
 return Object.hasOwn(rules,v)?v:Object.keys(rules)[0];
}
function indicatorControlCurrentValue(t,key){return badgeRules[key]?badgeChoice(t,key):storedBadgeValue(t,key)}
function badgeField(t,key,id,label){
 const fixed=automaticBadge20(t,key);
 if(fixed)return `<div class="field single-control-field"><label>${esc(label)}</label><strong>${fixed}</strong></div>`;
 const selected=badgeChoice(t,key);
 if(key==='poweredDown'&&fi200Started(t))return '<div class="field single-control-field"><label>System Power</label><input id="'+id+'" type="hidden" value="System Powered Down"><strong>POWERED DOWN · FI 200</strong></div>';
 return '<div class="field single-control-field"><label for="'+id+'">'+esc(label)+'</label><select id="'+id+'">'+badgeSelectOptions(key,Object.keys(badgeRules[key]),selected)+'</select></div>';
}
function definedBadge(t,key,label){
 const fixed=automaticBadge20(t,key);
 if(fixed)return {label,state:fixed,active:false,tone:fixed==='N/A'?'idle':'complete'};
 const choice=badgeChoice(t,key);
 const complete=key==='poweredDown'?choice==='System Powered Down':item27(t,key).stage==='done';
 return {label,state:badgeRules[key][choice].toUpperCase(),active:true,tone:complete?'complete':key==='externalCables'?'idle':choice==='Failed'?'critical':'attention'};
}

const LEAD_TASK_WORKFLOWS={
  'Does system require customer source':['Requirement TBD','Customer Source Required','Customer Source Not Required'],
  'Does system have correct loader':['Verify Loader','Hybrid Loader','Phoenix 2 Loader','Phoenix 2 N2 Loader','Phoenix 6 Loader','Phoenix 6 N2 Loader'],
  'Is CTD data complete':['Need CTD Data','CTD Sent to CA','CA Completed CTD','CTD Approved'],
  'Antivirus data complete':['Need to Complete AV Data','AV Data Complete'],
  'Ironman complete':['Not Run','Passed','Failed'],
  'System powered down':['System Powered On','System Powered Down'],
  'Options testing completed':['Need to Complete Options Testing','Installing and Testing Options','Testing FACTD','Options Testing Completed'],
  'CCL completed':['CCL Required','CCL Completed','CCL Approved','CCL Not Required']
};
for(const [name,key] of Object.entries(taskBadgeKey))LEAD_TASK_WORKFLOWS[name]=Object.keys(badgeRules[key]);
const LEAD_AUTOMATIC_BADGE_KEYS=new Set(['options','shipKit','ironman','ctd','source','str','loader','optionsTesting','ccl','poweredDown','shipMeeting','calChips','systemWafers','optionFiles','pod']);
function leadTaskStatusOptions(name){return LEAD_TASK_WORKFLOWS[name]||LEAD_STATUSES}
function leadTaskByName(t,name){return ensureLeadTasks(t).find(x=>x.name===name)}
function leadTaskStatus(t,name){return String(leadTaskByName(t,name)?.status||'Not Started')}
function leadTaskDisposition(x){
  let s=String(x?.status||'Not Started'),name=String(x?.name||'');
  if(s==='N/A')return 'na';
  if(s==='Requirement TBD')return 'tbd';
  if(!LEAD_TASK_WORKFLOWS[name])return s==='Complete'?'complete':'open';
  if(name==='Does system require customer source')return s==='Requirement TBD'?'tbd':'complete';
  if(name==='Does system have correct loader')return s==='Verify Loader'?'open':'complete';
  if(name==='Is CTD data complete')return s==='CTD Approved'?'complete':'open';
  if(name==='Antivirus data complete')return s==='AV Data Complete'?'complete':'open';
  if(name==='Ironman complete')return s==='Passed'?'complete':'open';
  if(name==='System powered down')return s==='System Powered Down'?'complete':'open';
  if(name==='Options testing completed')return s==='Options Testing Completed'?'complete':'open';
  if(name==='CCL completed')return ['CCL Approved','CCL Not Required'].includes(s)?'complete':'open';
  return 'open';
}
function leadTaskComplete(t,name){let x=leadTaskByName(t,name);return !!x&&leadTaskDisposition(x)==='complete'}
function bootstrapLeadTasksFromCurrentSources(t){
  let tasks=ensureLeadTasks(t),by=new Map(tasks.map(x=>[x.name,x])),set=(name,status,onlyDefault=true)=>{let x=by.get(name);if(!x)return;if(onlyDefault&&!['Not Started','Requirement TBD','In Progress','Complete'].includes(String(x.status||'')))return;x.status=status};
  let st=t.indicatorStates||{},kt=t.keyTests||{};
  // Preserve already-entered badge/source information when the checklist automation is first adopted.
  if(st.options==='Requested Options')set('Request options','Complete');
  if(st.shipKit==='Requested Ship Kit')set('Request ship kit','Complete');
  if(['Cal Chips Requested','Cal Chips Received','Cal Chips Replaced'].includes(st.calChips))set('Request cal chips','Complete');
  if(['POD Requested','POD Received','POD Started'].includes(st.pod))set('Request POD','Complete');if(['POD Received','POD Started'].includes(st.pod))set('POD received','Complete');
  if(['Need to Update System Wafer Log','Need to Update Wafer Log'].includes(st.systemWafers)){set('Issued system wafers','Complete')}else if(['Need to Notify Planners to Transact System Wafer Kit','Need to Transact System Wafer Kit'].includes(st.systemWafers)){set('Issued system wafers','Complete');set('Updated wafer log sheet','Complete')}else if(st.systemWafers==='System Wafer Kit Issued'){set('Issued system wafers','Complete');set('Updated wafer log sheet','Complete');set('Notified planning team to transact wafers','Complete')}
  if(st.shipMeeting==='Ship Meeting Scheduled')set('Has CA team scheduled ship meeting','Complete');else if(st.shipMeeting==='Ship Meeting Completed'){set('Has CA team scheduled ship meeting','Complete');set('Is ship meeting completed','Complete')}
  let workflow={
    'Does system have correct loader':st.loader||'Verify Loader',
    'Is CTD data complete':t.ctdStatus||'Need CTD Data',
    'Ironman complete':kt.ironman||'Not Run',
    'System powered down':st.poweredDown||'Confirm System Power',
    'Options testing completed':st.completeOptions||'Need to Complete Options Testing',
    'CCL completed':t.cclStatus||'Confirm CCL Required'
  };
  let sr=String(t.sourceRequired||'TBD').toUpperCase();workflow['Does system require customer source']=sr==='YES'?'Customer Source Required':sr==='NO'?'Customer Source Not Required':'Requirement TBD';
  for(const [name,key] of Object.entries(taskBadgeKey)){if(key!=='optionsTesting'||st.completeOptions!=='Need to Complete Options Testing')workflow[name]=badgeChoice(t,key)}
  Object.entries(workflow).forEach(([name,val])=>{let x=by.get(name),opts=leadTaskStatusOptions(name);if(x&&opts.includes(val)&&!opts.includes(String(x.status||'')))x.status=val;else if(x&&opts.includes(val)&&['Not Started','In Progress','Complete'].includes(String(x.status||'')))x.status=val});
  if(['Source In Progress','Source Complete','Returned to FI'].includes(String(t.sourceStatus||'')))set('Customer source started','Complete');
  if(['Source Complete','Returned to FI'].includes(String(t.sourceStatus||'')))set('Customer source completed','Complete');
  if(Object.hasOwn(badgeRules.optionFiles,st.optionFiles)&&st.optionFiles!=='Need to Create Option Files')applyBadgeToLinkedLeadTasks(t,'optionFiles',st.optionFiles);
  if(st.optionFiles==='Create Impact Option File')set('Create MFG options file','Complete');
  if(st.optionFiles==='Create RC Option File'){set('Create MFG options file','Complete');set('Created IMPACT options files','Complete')}
  if(st.optionFiles==='Create Customer Option File'){set('Create MFG options file','Complete');set('Created IMPACT options files','Complete');set('Created RC options files','Complete')}
  if(st.optionFiles==='Option Files Created'){set('Create MFG options file','Complete');set('Created IMPACT options files','Complete');set('Created RC options files','Complete');set('Created customer options files','Complete')}
  return tasks;
}
function leadTaskActionText(x){
  let s=String(x?.status||''),name=String(x?.name||'');
  if(name==='Does system have correct loader'&&s==='Verify Loader')return 'Verify loader';
  if(name==='Is CTD data complete')return s==='CTD Sent to CA'?'CTD — CA review in progress':s==='CA Completed CTD'?'Complete CTD approval':'Complete / advance CTD data';
  if(name==='Options testing completed')return badgeRules.optionsTesting[s]?'Options testing · '+badgeRules.optionsTesting[s]:'Complete options testing';
  if(name==='CCL completed')return 'Verify / advance CCL requirement';
  if(name==='Does system require customer source')return 'Determine customer source requirement';
  return name;
}
function syncLeadAdminAutomation(t){
  ensureLeadTasks(t);t.indicatorStates=t.indicatorStates||{};t.keyTests=t.keyTests||{};
  // Simple request/checklist completions automatically drive their matching dashboard lights.
  t.indicatorStates.options=leadTaskComplete(t,'Request options')?'Requested Options':'Need to Request Options';
  t.indicatorStates.shipKit=leadTaskComplete(t,'Request ship kit')?'Requested Ship Kit':'Need to Request Ship Kit';
  if(!automaticBadge20(t,'calChips')&&!['Cal Chips Received','Cal Chips Replaced'].includes(t.indicatorStates.calChips))t.indicatorStates.calChips=leadTaskComplete(t,'Request cal chips')?'Cal Chips Requested':'Need to Request Cal Chips';
  if(t.indicatorStates.pod!=='POD Started')t.indicatorStates.pod=leadTaskComplete(t,'POD received')?'POD Received':leadTaskComplete(t,'Request POD')?'POD Requested':'Need to Request POD';
  let issued=leadTaskComplete(t,'Issued system wafers'),transact=leadTaskComplete(t,'Notified planning team to transact wafers'),waferLog=leadTaskComplete(t,'Updated wafer log sheet');
  t.indicatorStates.systemWafers=!issued?'Need to Issue System Wafer Kit':!waferLog?'Need to Update System Wafer Log':!transact?'Need to Notify Planners to Transact System Wafer Kit':'System Wafer Kit Issued';
  let scheduled=leadTaskComplete(t,'Has CA team scheduled ship meeting'),meetingDone=leadTaskComplete(t,'Is ship meeting completed');
  t.indicatorStates.shipMeeting=meetingDone?'Ship Meeting Completed':scheduled?'Ship Meeting Scheduled':'Need Ship Meeting';
  let loader=leadTaskStatus(t,'Does system have correct loader');if(LEAD_TASK_WORKFLOWS['Does system have correct loader'].includes(loader))t.indicatorStates.loader=loader;
  let opt=leadTaskStatus(t,'Options testing completed');if(LEAD_TASK_WORKFLOWS['Options testing completed'].includes(opt))t.indicatorStates.completeOptions=opt;
  let ctd=leadTaskStatus(t,'Is CTD data complete');if(LEAD_TASK_WORKFLOWS['Is CTD data complete'].includes(ctd))t.ctdStatus=ctd;
  let ccl=leadTaskStatus(t,'CCL completed');if(!automaticBadge20(t,'ccl')&&LEAD_TASK_WORKFLOWS['CCL completed'].includes(ccl))t.cclStatus=ccl;
  let iron=leadTaskStatus(t,'Ironman complete');if(['Not Run','Passed','Failed'].includes(iron))t.keyTests.ironman=iron;
  let power=leadTaskStatus(t,'System powered down');if(!fi200Started(t)&&Object.hasOwn(badgeRules.poweredDown,power))t.indicatorStates.poweredDown=power;if(fi200Started(t)&&t.indicatorStates.poweredDown!=='System Powered On')t.indicatorStates.poweredDown='System Powered Down';
  // Customer Source is authoritative from the dedicated Customer Source section in Tool Edit.
  // Lead/Admin items may document the work, but they do not overwrite sourceRequired/sourceStatus.
  // Option-file badge follows the real sequence of file creation tasks.
  let mfg=leadTaskComplete(t,'Create MFG options file'),impact=leadTaskComplete(t,'Created IMPACT options files'),rc=leadTaskComplete(t,'Created RC options files'),cust=leadTaskComplete(t,'Created customer options files');
  const priorFiles=badgeChoice(t,'optionFiles');
  t.indicatorStates.optionFiles=!mfg?'Need to Create Option Files':!impact?'MFG File Created':!rc?'Impact File Created':!cust?(priorFiles==='Install File Created'?priorFiles:'RC File Created'):(priorFiles==='DVDs Created'?priorFiles:'Customer File Created');
  t.leadProgress=leadProgress(t);
  let rem=leadRemaining(t);t.currentLeadTask=rem.length?rem[0].name:'';
  return t;
}
const FI_VISUAL_STATUSES=['Not Started','Open','In Progress','Complete','N/A'];
function ensureFiChecklistStates(t){let route=routeFor(t),old=t.fiChecklistStates||{};t.fiChecklistStates={};route.forEach(([code,name])=>{let v=old[code];t.fiChecklistStates[code]=FI_VISUAL_STATUSES.includes(v)?v:'Not Started'});return t.fiChecklistStates}
function fiChecklistSummary(t){let st=ensureFiChecklistStates(t),route=routeFor(t),app=route.filter(([c])=>st[c]!=='N/A'),done=app.filter(([c])=>st[c]==='Complete'),active=route.filter(([c])=>['Open','In Progress'].includes(st[c]));return{total:app.length,done:done.length,incomplete:app.length-done.length,active}}
function fiChecklistRows(t){let st=ensureFiChecklistStates(t);return `<div class="fi-checklist-list">${routeFor(t).map(([code,name],i)=>`<div class="fi-checklist-row"><div class="fi-check-order">${i+1}</div><div><b>${esc(code)}</b><small>${esc(name)}</small></div><select data-fi-visual="${esc(code)}">${selectOptions(FI_VISUAL_STATUSES,st[code])}</select></div>`).join('')}</div>`}
function fiChecklistModal(id){let t=state.tools.find(x=>x.id===id);if(!t)return;let q=fiChecklistSummary(t);modal(`<div class="modal-form lead-modal"><h2>FI CHECKLIST STATUS — ${esc(t.id)}</h2><p class="helper"><b>OFFICIAL: ${esc(t.currentChecklist||'NOT SET')} · ${q.done}/${q.total} COMPLETE · ${q.incomplete} INCOMPLETE</b><br>Choose the official FI checklist below to update FI progress. Individual checklist entries track separate working statuses.</p><label>Official FI checklist <select id="official45">${[...new Set([t.currentChecklist,...routeFor(t).map(r=>r[0])])].map(code=>`<option value="${esc(code)}" ${code===t.currentChecklist?'selected':''}>${esc(code)} · ${esc(checklistLabel(t,code))}</option>`).join('')}</select></label><p></p>${fiChecklistRows(t)}<div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-fi-checklists="${esc(t.id)}">SAVE CHECKLISTS</button></div></div>`) }
function defaultLeadTasks(){return LEAD_TASKS.map((name,i)=>({name,status:/customer source/i.test(name)?'Requirement TBD':'Not Started',order:i+1,notes:''}))}
function ensureLeadTasks(t){if(!Array.isArray(t.leadTasks)||!t.leadTasks.length){t.leadTasks=defaultLeadTasks()}else{let by=new Map(t.leadTasks.map(x=>[x.name,x]));t.leadTasks=LEAD_TASKS.map((name,i)=>Object.assign({name,status:/customer source/i.test(name)?'Requirement TBD':'Not Started',order:i+1,notes:''},by.get(name)||{}))}return t.leadTasks}
function applyLeadBaseline(t,taskName){ensureLeadTasks(t);let idx=LEAD_TASKS.indexOf(taskName);t.currentLeadTask=taskName||'';if(idx<0){t.leadProgress=leadProgress(t);return}for(let i=0;i<t.leadTasks.length;i++){let x=t.leadTasks[i];if(x.status==='N/A'||x.status==='Requirement TBD'||LEAD_TASK_WORKFLOWS[x.name])continue;if(i<idx)x.status='Complete';else if(i===idx)x.status='In Progress';else x.status='Not Started'}syncLeadAdminAutomation(t)}
function leadRemaining(t){return ensureLeadTasks(t).filter(x=>!skipLead20(t,x.name)&&!['complete','na'].includes(leadTaskDisposition(x)))}
function leadProgress(t){let tasks=ensureLeadTasks(t),app=tasks.filter(x=>!skipLead20(t,x.name)&&leadTaskDisposition(x)!=='na'),done=app.filter(x=>leadTaskDisposition(x)==='complete');return app.length?Math.round(done.length/app.length*100):100}
function nextLeadTasks(t,n=5){let r=leadRemaining(t),rank=x=>x.status==='In Progress'?0:leadTaskDisposition(x)==='tbd'?1:2;return [...r].sort((a,b)=>rank(a)-rank(b)||a.order-b.order).slice(0,n)}
function leadTaskRows(t){let tasks=ensureLeadTasks(t);return `<div class="lead-task-list">${tasks.map((x,i)=>skipLead20(t,x.name)?'':`<div class="lead-task-row"><div class="lead-order">${i+1}</div><div class="lead-name">${esc(x.name)}${LEAD_TASK_WORKFLOWS[x.name]?'<small>AUTOMATIC BADGE SOURCE</small>':''}</div><select data-lead-status="${i}">${taskBadgeKey[x.name]?badgeSelectOptions(taskBadgeKey[x.name],leadTaskStatusOptions(x.name),x.status):selectOptions(leadTaskStatusOptions(x.name),x.status)}</select><input data-lead-notes="${i}" value="${esc(x.notes||'')}" placeholder="Task notes / date / owner"></div>`).join('')}</div>`}
const BADGE_PANEL_LABELS={externalCables:"EXTERNAL CABLES",options:'OPTIONS REQUESTED',shipKit:'SHIP KIT',ironman:'IRONMAN',sccCleanup:'SCC CLEANUP',backup:'SCC BACKUP',ctd:'CTD DATA',source:'CUSTOMER SOURCE',loader:'LOADER',postmag:'POSTMAG',opk:'OPK',optionsTesting:'OPTIONS TESTING',thermalRack:'THERMAL RACK',laser:'LASER',lamp:'LAMP',avData:'ANTIVIRUS',ccl:'CCL',str:'STR',wwc:'WWC',imc:'IMC CONFIG',factd:'FACTD',shipMeeting:'SHIP MEETING',calChips:'CAL CHIPS',systemWafers:'SYSTEM WAFERS',ncClose:'NCS',eqChecklists:'EQ CHECKLISTS',chiller:'CHILLER',optionFiles:'OPTION FILES',pod:'POD'};
function badgePanelRow(t,key){const fixed=automaticBadge20(t,key);if(fixed)return `<div class="lead-badge-row source-readonly" data-badge-row="${key}"><div class="lead-badge-name">${esc(BADGE_PANEL_LABELS[key])}</div><div class="lead-badge-current">${fixed}</div></div>`;if(key==='shipKit')return optBadge(t,true,true);if(key==='options')return optBadge(t);let label=esc(customBadgeLabel(key,BADGE_PANEL_LABELS[key]||key.toUpperCase())),current=indicatorControlCurrentValue(t,key),opts=badgeFieldOptions(key);if(key==='source')return `<div class="lead-badge-row" data-badge-row="source"><div class="lead-badge-name">${label}<small>AUTHORITATIVE SOURCE · CUSTOMER SOURCE WORKFLOW</small></div><select data-badge-source-required>${badgeSelectOptions('source',CUSTOMER_SOURCE_REQUIRED_OPTIONS,t.sourceRequired||'TBD')}</select><select data-badge-source-status>${badgeSelectOptions('source',CUSTOMER_SOURCE_STATUS_OPTIONS,t.sourceStatus||'Not Started')}</select></div>`;if(key==='str')return `<div class="lead-badge-row" data-badge-row="str"><div class="lead-badge-name">${label}<small>AUTHORITATIVE SOURCE · STR WORKFLOW</small></div><select data-badge-str-required>${badgeSelectOptions('str',STR_REQUIRED_OPTIONS,t.strRequired||'TBD')}</select><select data-badge-str-status>${badgeSelectOptions('str',STR_STATUS_OPTIONS,t.strStatus||'Not Started')}</select></div>`;if(key==='lamp'){let x=indicatorStateForSlot(t,key);return `<div class="lead-badge-row source-readonly" data-badge-row="lamp"><div class="lead-badge-name">${label}<small>AUTOMATIC · LAMP STATE / HOURS</small></div><div class="lead-badge-current">${esc(x.label)} · ${esc(x.state||'')}</div></div>`}if(key==='poweredDown'&&fi200Started(t)){return `<div class="lead-badge-row source-readonly" data-badge-row="poweredDown"><div class="lead-badge-name">${label}<small>AUTOMATIC · FI 200 STARTED</small></div><div class="lead-badge-current">SYSTEM POWERED DOWN</div></div>`}return `<div class="lead-badge-row" data-badge-row="${esc(key)}"><div class="lead-badge-name">${label}${LEAD_AUTOMATIC_BADGE_KEYS.has(key)?'<small>LINKED TO LEAD / ADMIN TASK</small>':'<small>TOOL BADGE / SYSTEM VERIFICATION</small>'}</div><select data-badge-status="${esc(key)}">${badgeSelectOptions(key,opts,current)}</select></div>`}
function leadBadgeRows(t){return `<div class="lead-badge-list">${INDICATOR_KEYS.map(k=>badgePanelRow(t,k)).join('')}</div>`}
function setLeadTaskStatus(t,name,status){let x=leadTaskByName(t,name);if(x)x.status=status}
function applyBadgeToLinkedLeadTasks(t,k,v){if(automaticBadge20(t,k))return;
  ensureLeadTasks(t);
  const complete=(name,yes)=>setLeadTaskStatus(t,name,yes?'Complete':'Not Started');
  if(k==='options')complete('Request options',v==='Requested Options');
  else if(k==='shipKit')complete('Request ship kit',v==='Requested Ship Kit');
  else if(k==='calChips')complete('Request cal chips',v!=='Need to Request Cal Chips');
  else if(k==='pod'){complete('Request POD',v!=='Need to Request POD');complete('POD received',['POD Received','POD Started'].includes(v))}
  else if(k==='poweredDown')setLeadTaskStatus(t,'System powered down',v);
  else if(k==='ironman')setLeadTaskStatus(t,'Ironman complete',v);
  else if(k==='loader')setLeadTaskStatus(t,'Does system have correct loader',v);
  else if(k==='ctd')setLeadTaskStatus(t,'Is CTD data complete',v);
  else if(k==='optionsTesting')setLeadTaskStatus(t,'Options testing completed',v);
  else if(k==='ccl')setLeadTaskStatus(t,'CCL completed',v);
  else if(k==='shipMeeting'){
    complete('Has CA team scheduled ship meeting',v!=='Need Ship Meeting');
    complete('Is ship meeting completed',v==='Ship Meeting Completed');
  }
  else if(k==='systemWafers'){
    complete('Issued system wafers',v!=='Need to Issue System Wafer Kit');
    complete('Updated wafer log sheet',['Need to Notify Planners to Transact System Wafer Kit','System Wafer Kit Issued'].includes(v));
    complete('Notified planning team to transact wafers',v==='System Wafer Kit Issued');
  }
  else if(k==='optionFiles'){
    const step=Object.keys(badgeRules.optionFiles).indexOf(v);
    if(step>=0){
      complete('Create MFG options file',step>=1);
      complete('Created IMPACT options files',step>=2);
      complete('Created RC options files',step>=3);
      complete('Created customer options files',step>=5);
    }
  }
}
function applyBadgePanelControls(t){
  let val=k=>document.querySelector(`[data-badge-status="${k}"]`)?.value;
  document.querySelectorAll('[data-badge-status]').forEach(el=>{let k=el.dataset.badgeStatus,v=el.value;if(!v)return;
    setIndicatorState(t,k,v);applyBadgeToLinkedLeadTasks(t,k,v);
  });
  let sr=document.querySelector('[data-badge-source-required]'),ss=document.querySelector('[data-badge-source-status]');if(sr)t.sourceRequired=sr.value;if(ss)t.sourceStatus=ss.value;
  let rr=document.querySelector('[data-badge-str-required]'),rs=document.querySelector('[data-badge-str-status]');if(rr)t.strRequired=rr.value;if(rs)t.strStatus=rs.value;
}
document.addEventListener('change',e=>{if(e.target.matches('[data-badge-status]'))e.target.dataset.badgeEdited='1';if(e.target.matches('[data-lead-status]'))e.target.dataset.leadEdited='1';});
function leadTaskModal(id,focusBadge=''){
  let t=state.tools.find(x=>x.id===id);
  if(!t)return;
  bootstrapLeadTasksFromCurrentSources(t);
  let rem=leadRemaining(t);
  let html=`<div class="modal-form lead-modal"><div class="lead-modal-topbar"><h2>LEAD / ADMIN CHECKLIST — ${esc(t.id)}</h2><div class="lead-modal-top-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-lead-tasks="${esc(t.id)}">SAVE CHECKLIST + BADGES</button></div></div><p class="helper"><b>${leadProgress(t)}% COMPLETE · ${rem.length} TASKS REMAINING</b><br>Lead/Admin tasks remain independently selectable and may be completed out of order. The Tool Badges / System Verification section below includes all 28 badge slots and their established controls. Linked controls update the same authoritative tool data.</p><h3 class="lead-section-title">LEAD / ADMIN TASKS</h3>${leadTaskRows(t)}<h3 class="lead-section-title badge-section-title">TOOL BADGES / SYSTEM VERIFICATION — 28 BADGES</h3><p class="helper badge-section-helper">Use this section as the consolidated morning-update control panel. FACTD is tracked separately from power down. Customer and tool type determine which badges can be edited.</p>${leadBadgeRows(t)}</div>`;
  modal(html);
  requestAnimationFrame(()=>{
    let card=document.querySelector('.modal-card:has(.lead-modal)');
    let body=document.querySelector('.modal-card:has(.lead-modal) #modalBody');
    if(card)card.scrollTop=0;
    if(body)body.scrollTop=0;
    if(focusBadge){
      let row=document.querySelector(`[data-badge-row="${CSS.escape(focusBadge)}"]`);
      if(row){row.scrollIntoView({block:'center'});row.classList.add('badge-focus-flash')}
    }
  });
}
function operationalFocus(){let e=commandCenterEngine();let list=(items,level,empty)=>items.length?items.map(x=>`<div class="focus-item ${level}"><b>${esc(x.tool.id)}</b><span>${esc((x.reasons||[]).join(' · ')||'ON TRACK')}</span></div>`).join(''):`<div class="focus-empty">${empty}</div>`;return `<section class="panel focus-panel"><div class="focus-columns"><div class="focus-column critical"><div class="focus-column-head"><b>${e.critical.length}</b><span>CRITICAL</span></div><div class="focus-column-list">${list(e.critical,'critical','NO CRITICAL SYSTEMS')}</div></div><div class="focus-column attention"><div class="focus-column-head"><b>${e.attention.length}</b><span>ATTENTION</span></div><div class="focus-column-list">${list(e.attention,'attention','NO ATTENTION SYSTEMS')}</div></div><div class="focus-column ontrack"><div class="focus-column-head"><b>${e.onTrack.length}</b><span>ON TRACK</span></div><div class="focus-column-list">${list(e.onTrack,'ontrack','NO SYSTEMS ON TRACK')}</div></div></div></section>`}
const THEMES={shipkit:['SHIP KIT CENTER','#bcbcbc','188,188,188'],options:['OPTIONS CENTER','#bcbcbc','188,188,188'],intelligence:['INTELLIGENCE CENTER','#B8BEC8','184,190,200'],operations:['OPERATIONS CENTER','#176FA8','23,111,168'],update:['UPDATE CENTER','#8E5AE8','142,90,232'],shipping:['SHIPPING CENTER','#27AE60','39,174,96'],priority:['PRIORITY CENTER','#D4A72C','212,167,44'],status:['STATUS CENTER','#F28C28','242,140,40'],meeting:['MEETING CENTER','#19B9D1','25,185,209'],action:['ACTION CENTER','#E54848','229,72,72'],reference:['REFERENCE CENTER','#E94A9A','233,74,154'],archive:['ARCHIVE CENTER','#8B73D6','139,115,214'],search:['SEARCH CENTER','#536DFE','83,109,254'],cycle:['CYCLE TIME CENTER','#00B8D4','0,184,212'],admin:['ADMINISTRATION CENTER','#A6AFBC','166,175,188']};
const MAIN=[['shipkit','SHIP KIT CENTER'],['options','OPTIONS CENTER'],['intelligence','INTELLIGENCE CENTER'],['operations','OPERATIONS CENTER'],['shipping','SHIPPING CENTER'],['priority','PRIORITY CENTER'],['status','STATUS CENTER'],['cycle','CYCLE TIME CENTER'],['meeting','MEETING CENTER'],['action','ACTION CENTER'],['reference','REFERENCE CENTER'],['search','SEARCH CENTER'],['archive','ARCHIVE CENTER']];
const SUB={activity:[['home','ACTIVITY CENTER']],shipkit:[['home','SHIP KIT CENTER']],options:[['home','OPTIONS CENTER']],intelligence:[['home','BRAIN OVERVIEW'],['swap','TOOL SWAP'],['forecast','FI FORECASTING'],['scenario','WHAT-IF'],['history','FORECAST HISTORY']],operations:[['live','LIVE OPERATIONS'],['summary','QUARTER SUMMARY'],['tools','TOOLS'],['archive','TOOL ARCHIVE']],shipping:[],priority:[['weekday','WEEKDAY PRIORITIES'],['weekend','WEEKEND PRIORITIES']],status:[['weekday','WEEKDAY MORNING STATUS'],['weekend','WEEKEND MORNING STATUS'],['history','STATUS HISTORY']],meeting:[['history','MEETING HISTORY'],['leads','LEADS'],['orb','ORB'],['cell','CELL'],['escalation','ESCALATION']],action:[['open','ALL OPEN'],['critical','CRITICAL'],['attention','ATTENTION'],['reminder','REMINDERS'],['information','INFORMATION'],['history','ACTION HISTORY']],reference:[['home','REFERENCE LIBRARY']],cycle:[['home','FI CYCLE TIME STATUS']],search:[['home','SEARCH']],archive:[['quarters','QUARTER ARCHIVES'],['tools','TOOL ARCHIVES'],['search','ARCHIVE SEARCH']],admin:[['data','DATA MANAGER'],['audit','DATA INTEGRITY']]};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o)); const nowISO=()=>new Date().toISOString(); const localDateISO=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; const today=()=>localDateISO(); const uid=(p='id')=>p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
function blank(){return {schema:5,version:VERSION,environment:'PRODUCTION',quarter:'CY26Q3',tools:[],priorities:{weekday:[],weekend:[]},priorityMeta:{weekday:{anchor:'',volunteers:[]},weekend:{anchor:'',saturday:[],sunday:[],manager:'',lead:''}},statusRecords:[],meetings:[],actions:[],references:[],alerts:[],config:{completion:{},dailyOrder:[],mystery:{},toolPhotos:{},plannedCount:0,cycleAverages:{},toolViewQuarter:'CY26Q3',priorityBadgeSource:'lead',activePriorityKind:'',quarterArchives:{},brain:{awarenessDays:15,attentionDays:10,urgentDays:5,criticalDays:2,listUtidsAt:5,carryoverEscalation:true,carryoverBadge:true,overallFiWeight:50,overallPackingWeight:30}},audit:[]}}
function routeFor(t){const route=ROUTES[t.codename||t.family];return Array.isArray(route)?route:ROUTES.standard}
function firstChecklist(t){return routeFor(t)[0][0]}
function defaultTool(){let t={id:'',family:'29XX',codename:'Panamera',model:'2935',quarter:'CY26Q3',originalQuarter:'CY26Q3',customer:'',customerAvailability:'Not Available',salesOrder:'',salesOrderAvailability:'Not Available',shipDate:'',toolStatus:'OI',cleanroom:'CR1',bay:'',driver:'Unassigned',sw:'',process:'Full Process',reducedProcess:false,conditionFlags:{wwc:false,postmag:false,foresight:false,opk:false,options:false,shipKit:false,ncEscalation:false,poweredDown:false},keyTests:{ironman:'Not Run',avData:'Not Run',sccCleanup:'Not Started',backup:'Not Started'},lamp:0,lampState:'ON',lampRequestLatched:false,waferTracking:{additional:{shiny:0,haze:0,dsw65:0,dsw65f:0},accounted:false},latestStatus:'',notes:'',nextSystemTasksMode:'AUTO',nextSystemTasksManual:['','','','',''],currentChecklist:'',microSchedule:'',microStart:'',microComplete:'',nextForecastDate:'',forecastChecklist:'',fiHandoffDate:'',fiPoweredDownDate:'',poweredDownDate:'',engineeringHandoffDate:'',engineeringReturnDate:'',leadProgress:0,currentLeadTask:'',leadTasks:defaultLeadTasks(),fiChecklistStates:{},alias:'',toolPhoto:'',sourceRequired:'TBD',sourceStatus:'Not Started',sourceHandoff:'',sourceStart:'',sourceComplete:'',sourceNotes:'',strRequired:'TBD',strStatus:'Not Started',strDue:'',strNotes:'',ctdStatus:'Need CTD Data',cclStatus:'Confirm CCL Required',indicatorStates:{options:'Need to Request Options',shipKit:'Need to Request Ship Kit',wwcType:'Required',wwc1:'Off',wwc2:'Off',wwc3:'Off',postmag:'Confirm Postmag Required',foresight:'Foresight Config',imcConfig:'Verify IMC Config',packingSystem:'Packing the System',completeOptions:'Need to Complete Options Testing',shipMeeting:'Need Ship Meeting',laser:'Verify Laser',calChips:'Need to Request Cal Chips',thermalRack:'Verify Thermal Rack',systemWafers:'Need to Issue System Wafer Kit',opk:'Confirm OPK Required',ncClose:'Need to Close All NCs',loader:'Verify Loader',eqChecklists:'Need to Complete All EQ Checklists',chiller:'Verify Chiller',optionFiles:'Need to Create Option Files',pod:'Need to Request POD',poweredDown:'Confirm System Power'},ncs:[],shipping:{plannedPowerDown:'',scheduleStatus:'Not Started',scheduleSent:false,subsystems:'',accessories:'',cables:'',mat:'',is:'',completed:{subsystems:'',accessories:'',cables:'',mat:'',is:''},notes:''},createdAt:nowISO(),archivedAt:'',shippedAt:''};if(FI_B5){t.family='B5';t.codename=FAMILIES[0]||'B5';t.model=b5Catalog[0]?.models[0]||''}
 t.currentChecklist=firstChecklist(t);t.microSchedule=firstChecklist(t);return t}
function canonicalChecklistCode(v){let x=String(v||'').trim();if(['FI 200 Final Pre-Pack and QA','FI_200 Final QA and PrePack','FI 200 Final QA and PrePack','FI_200 — Final QA and PrePack'].includes(x))return FI200;return x}
function canonicalToolStatus(value){
  const raw=String(value??'').trim();
  const key=raw.toLowerCase().replace(/[\s_/-]+/g,' ').trim();
  const statuses={
    opi:'OPI',oi:'OI','not in fi':'OI','waiting for fi':'OI','waiting fi':'OI',fi:'FI','in fi':'FI','fi testing':'FI',
    engineering:'Engineering','powered down':'Powered Down',packing:'Packing',
    'packing and shipping':'Packing','packing shipping':'Packing',shipped:'Shipped',
    archive:'Archived',archived:'Archived'
  };
  return Object.hasOwn(statuses,key)?statuses[key]:raw;
}
function toolRecordStatus(t){
  return canonicalToolStatus(t.toolStatus||t.quarterStatus||t.status||'OI');
}
function normalizeTool(t){let n=Object.assign(defaultTool(),t||{});n.id=String(n.id||n.utid||'');n.codename=n.codename||n.family||'Panamera';n.family=n.family||'29XX';n.quarter=String(t?.quarter||t?.currentQuarter||n.quarter).trim().toUpperCase();n.originalQuarter=String(t?.originalQuarter||n.quarter).trim().toUpperCase();n.customer=n.customer||'';n.salesOrder=t?.salesOrder??n.so??'';n.shipDate=t?.shipDate??n.ship??'';n.customerAvailability=n.customerAvailability||(missingValue(n.customer)?'Not Available':'Available');n.salesOrderAvailability=n.salesOrderAvailability||(missingValue(n.salesOrder)?'Not Available':'Available');n.toolStatus=toolRecordStatus(t||{});n.cleanroom=n.cleanroom||n.room||'CR1';n.latestStatus=t?.latestStatus??n.activity??'';n.notes=n.notes||'';if(['FI HOLD','ENGINEERING HOLD'].includes(String(n.fiStatusOverride||'').toUpperCase()))n.fiStatusOverride='SYSTEM LINE DOWN';n.nextSystemTasksMode=String(n.nextSystemTasksMode||'AUTO').toUpperCase()==='MANUAL'?'MANUAL':'AUTO';n.nextSystemTasksManual=Array.isArray(n.nextSystemTasksManual)?n.nextSystemTasksManual.slice(0,5).map(x=>String(x||'')):['','',''];while(n.nextSystemTasksManual.length<5)n.nextSystemTasksManual.push('');n.toolPhoto=n.toolPhoto||'';n.lampState=n.lampState||'ON';n.lampRequestLatched=!!n.lampRequestLatched;n.waferTracking=n.waferTracking||{};n.waferTracking.additional=Object.assign({shiny:0,haze:0,dsw65:0,dsw65f:0},n.waferTracking.additional||{});Object.keys(n.waferTracking.additional).forEach(k=>n.waferTracking.additional[k]=Math.max(0,Number(n.waferTracking.additional[k])||0));n.waferTracking.accounted=typeof n.waferTracking.accounted==='boolean'?n.waferTracking.accounted:String(n.waferTracking.transactionStatus||'').toLowerCase()==='complete';delete n.waferTracking.baseOverride;delete n.waferTracking.transactionStatus;n.reducedProcess=(typeof n.reducedProcess==='boolean')?n.reducedProcess:false;n.process=n.reducedProcess?'Reduced Process':'Full Process';n.conditionFlags=Object.assign({wwc:false,postmag:false,foresight:false,opk:false,options:false,shipKit:false,ncEscalation:false,poweredDown:false},n.conditionFlags||{});n.keyTests=Object.assign({ironman:'Not Run',avData:'Not Run',sccCleanup:'Not Started',backup:'Not Started'},n.keyTests||{});if(n.keyTests.sccCleanup==='Under Way')n.keyTests.sccCleanup='In Progress';if(n.keyTests.backup==='Under Way')n.keyTests.backup='In Progress';n.currentChecklist=canonicalChecklistCode(n.currentChecklist||n.checklist||firstChecklist(n));n.microSchedule=canonicalChecklistCode(n.microSchedule||n.microTargetChecklist||firstChecklist(n));n.forecastChecklist=canonicalChecklistCode(n.forecastChecklist||'');n.leadProgress=Number(n.leadProgress??(n.admin?.pct||0))||0;ensureLeadTasks(n);ensureFiChecklistStates(n);n.leadProgress=leadProgress(n);n.sourceRequired=n.sourceRequired||'TBD';n.sourceStatus=n.sourceStatus||'Not Started';n.sourceNotes=n.sourceNotes||'';n.strRequired=n.strRequired||'TBD';n.strStatus=n.strStatus||'Not Started';n.ctdStatus=n.ctdStatus||'Need CTD Data';n.cclStatus=n.cclStatus||'Confirm CCL Required';n.indicatorStates=Object.assign({options:n.conditionFlags?.options?'Requested Options':'Need to Request Options',shipKit:n.conditionFlags?.shipKit?'Requested Ship Kit':'Need to Request Ship Kit',wwc1:n.conditionFlags?.wwc?'Active':'Off',wwc2:n.conditionFlags?.wwc?'Active':'Off',wwc3:n.conditionFlags?.wwc?'Active':'Off',postmag:n.conditionFlags?.postmag?'Remove Postmag':'Confirm Postmag Required',foresight:n.conditionFlags?.foresight?'Foresight Config':'Off',imcConfig:'Verify IMC Config',packingSystem:'Packing the System',completeOptions:'Need to Complete Options Testing',shipMeeting:'Need Ship Meeting',laser:'Verify Laser',calChips:'Need to Request Cal Chips',thermalRack:'Verify Thermal Rack',systemWafers:'Need to Issue System Wafer Kit',opk:'Confirm OPK Required',ncClose:'Need to Close All NCs',loader:'Verify Loader',chiller:'Verify Chiller',optionFiles:'Need to Create Option Files',pod:'Need to Request POD',poweredDown:n.conditionFlags?.poweredDown?'System Powered Down':'Confirm System Power'},n.indicatorStates||{});
// Backward-compatible normalization of older badge values into the V6.4.2 indicator vocabulary.
if(n.indicatorStates.options==='Need Options')n.indicatorStates.options='Need to Request Options';if(['Options Requested','Options Complete'].includes(n.indicatorStates.options))n.indicatorStates.options='Requested Options';
if(n.indicatorStates.shipKit==='Need Ship Kit')n.indicatorStates.shipKit='Need to Request Ship Kit';if(['Ship Kit Requested','Ship Kit Complete'].includes(n.indicatorStates.shipKit))n.indicatorStates.shipKit='Requested Ship Kit';
if(n.indicatorStates.wwc&&!('wwc1' in n.indicatorStates)){let on=['Required','Complete','Active'].includes(n.indicatorStates.wwc);n.indicatorStates.wwc1=on?'Active':'Off';n.indicatorStates.wwc2=on?'Active':'Off';n.indicatorStates.wwc3=on?'Active':'Off'}
if(!n.indicatorStates.wwcType||n.indicatorStates.wwcType==='Off'){if(n.indicatorStates.wwc1==='Active')n.indicatorStates.wwcType='WWC 1';else if(n.indicatorStates.wwc2==='Active')n.indicatorStates.wwcType='WWC 2';else if(n.indicatorStates.wwc3==='Active')n.indicatorStates.wwcType='WWC 3';else n.indicatorStates.wwcType='Off'}
if(n.indicatorStates.postmag==='Required'||n.indicatorStates.postmag==='Complete')n.indicatorStates.postmag='Active';
if(n.indicatorStates.foresight==='Required'||n.indicatorStates.foresight==='Complete')n.indicatorStates.foresight='Foresight Config';
if(n.indicatorStates.opk==='Required'||n.indicatorStates.opk==='Complete'||n.indicatorStates.opk==='Active')n.indicatorStates.opk='Requires OPK';if(['IMC Config Required','Non Foresight Config'].includes(n.indicatorStates.imcConfig))n.indicatorStates.imcConfig='Verify IMC Config';if(n.indicatorStates.imcConfig==='3 to 4 Column Config')n.indicatorStates.imcConfig='4 Column';if(n.indicatorStates.imcConfig==='4 to 3 Column Config')n.indicatorStates.imcConfig='3 Column';if(n.indicatorStates.completeOptions==='Testing FACTD'&&!n.indicatorStates.factd)n.indicatorStates.factd='Testing';if(n.indicatorStates.completeOptions==='Options Completed')n.indicatorStates.completeOptions='Options Testing Completed';if(['Need to Complete Options','Missing Options'].includes(n.indicatorStates.completeOptions))n.indicatorStates.completeOptions='Need to Complete Options Testing';if(n.indicatorStates.completeOptions==='Need to Complete FACTD')n.indicatorStates.completeOptions='Testing FACTD';if(n.indicatorStates.shipMeeting==='Needs Ship Meeting')n.indicatorStates.shipMeeting='Need Ship Meeting';if(n.indicatorStates.calChips==='Request Cal Chips')n.indicatorStates.calChips='Need to Request Cal Chips';if(n.indicatorStates.poweredDown==='Off'||n.indicatorStates.poweredDown==='Active')n.indicatorStates.poweredDown=n.conditionFlags?.poweredDown?'System Powered Down':'System Powered On';if(n.indicatorStates.wwcType==='WWC 1 Required')n.indicatorStates.wwcType='WWC 1';if(n.indicatorStates.wwcType==='WWC 2 Required')n.indicatorStates.wwcType='WWC 2';if(n.indicatorStates.wwcType==='WWC 3 Required')n.indicatorStates.wwcType='WWC 3';if(n.indicatorStates.wwcType==='WWC Not Required')n.indicatorStates.wwcType='Not Required';if(n.indicatorStates.laser==='V3 Laser Connected')n.indicatorStates.laser='V3 Laser';if(n.indicatorStates.laser==='Need V3 Laser')n.indicatorStates.laser='Verify Laser';let legacyNcEscalation=String(n.indicatorStates.ncEscalation||'').toLowerCase()==='active'||!!n.conditionFlags?.ncEscalation;if(n.indicatorStates.ncClose==='All NCs Closed')n.indicatorStates.ncClose='All NCs Closed';else if(legacyNcEscalation)n.indicatorStates.ncClose='NC Escalation';else if(!['Need to Close All NCs','NC Escalation','All NCs Closed'].includes(n.indicatorStates.ncClose))n.indicatorStates.ncClose='Need to Close All NCs';n.indicatorStates.loader=n.indicatorStates.loader||'Verify Loader';delete n.indicatorStates.ncEscalation;n.conditionFlags.ncEscalation=n.indicatorStates.ncClose==='NC Escalation';if(n.ctdStatus==='Need to Complete CTD Data')n.ctdStatus='Need CTD Data';if(n.ctdStatus==='CA Reviewed CTD')n.ctdStatus='CA Completed CTD';if(n.ctdStatus==='CTD Data Approved')n.ctdStatus='CTD Approved';if(n.cclStatus==='Verify CCL Required')n.cclStatus='Confirm CCL Required';if(n.cclStatus==='CCL Completed and Approved')n.cclStatus='CCL Approved';if(n.strStatus==='Complete and Approved')n.strStatus='Complete';if(n.strStatus==='Sent to CA')n.strStatus='Submitted to CA';if(n.fiChecklistStates&&n.fiChecklistStates['FI 200 Final Pre-Pack and QA']&&!n.fiChecklistStates[FI200])n.fiChecklistStates[FI200]=n.fiChecklistStates['FI 200 Final Pre-Pack and QA'];n.ncs=Array.isArray(n.ncs)?n.ncs.map(x=>({id:x.id||'',description:x.description||x.desc||'',state:x.state||x.status||'Open',days:Number(x.days)||0,blocking:x.blocking===true,poa:x.poa||'',owner:x.owner||'',opened:shippingPlanDate(x.opened)||((Number(x.days)||0)>0?isoDate(addDays(dateOnly(today()),1-Math.max(1,Number(x.days)))):''),escalatedOn:shippingPlanDate(x.escalatedOn)||''})):[];let sch=n.shipping||n.schedule||{};let comp=sch.completed||{};n.shipping={plannedPowerDown:sch.plannedPowerDown||'',actualShipDate:confirmedShipDate(n),scheduleStatus:sch.scheduleStatus||sch.status||sch.publish||'Not Started',scheduleSent:!!(sch.scheduleSent||sch.publish==='Published'||sch.publish==='Complete'),subsystems:sch.subsystems||'',accessories:sch.accessories||'',cables:sch.cables||'',mat:sch.mat||sch.mst||'',is:sch.is||'',completed:{subsystems:comp.subsystems||'',accessories:comp.accessories||'',cables:comp.cables||'',mat:comp.mat||comp.mst||'',is:comp.is||''},notes:sch.notes||''};return n}
function migrateV1(raw){let s=blank();if(!raw)return s;s.environment='IMPORTED V1 DATA';s.quarter=raw.quarter||raw.config?.quarter||'CY26Q3';s.tools=(raw.tools||[]).map(normalizeTool);if(raw.meetings)s.meetings=clone(raw.meetings);if(raw.actions)s.actions=clone(raw.actions);if(raw.references)s.references=clone(raw.references);return normalize(s)}
function normalize(s){let b=blank();s=Object.assign(b,s||{});for(let k of ['tools','statusRecords','meetings','actions','references','alerts','audit'])if(!Array.isArray(s[k]))s[k]=[];// V11.17.7: physical-tool-only view. Preserve suspect records in the List and backups.
const originalToolCount=s.tools.length;
s.tools=s.tools.filter(t=>t&&typeof t==='object'&&!t._recordType&&
  !/^(?:A-|P-|B7ACTIVITY:|B7PRESENCE:)/i.test(String(t.id||t.utid||''))&&
  String(t.id||t.utid||'').trim());
window.B7QuarantinedRecordCount=originalToolCount-s.tools.length;
s.tools=s.tools.map(normalizeTool);s.priorities=Object.assign({weekday:[],weekend:[]},s.priorities||{});for(let k of ['weekday','weekend'])if(!Array.isArray(s.priorities[k]))s.priorities[k]=[];s.priorityMeta=Object.assign({weekday:{anchor:'',volunteers:[]},weekend:{anchor:'',saturday:[],sunday:[],manager:'',lead:''}},s.priorityMeta||{});s.priorityMeta.weekday=Object.assign({anchor:'',volunteers:[]},s.priorityMeta.weekday||{});s.priorityMeta.weekend=Object.assign({anchor:'',saturday:[],sunday:[]},s.priorityMeta.weekend||{});for(let k of ['saturday','sunday'])if(!Array.isArray(s.priorityMeta.weekend[k]))s.priorityMeta.weekend[k]=[];s.config=Object.assign({completion:{},dailyOrder:[],mystery:{},toolPhotos:{},plannedCount:0,cycleAverages:{},toolViewQuarter:s.quarter||'CY26Q3',priorityBadgeSource:'lead',activePriorityKind:'',quarterArchives:{},brain:{awarenessDays:15,attentionDays:10,urgentDays:5,criticalDays:2,listUtidsAt:5,carryoverEscalation:true,carryoverBadge:true,overallFiWeight:50,overallPackingWeight:30}},s.config||{});s.config.brain=Object.assign({awarenessDays:15,attentionDays:10,urgentDays:5,criticalDays:2,listUtidsAt:5,carryoverEscalation:true,carryoverBadge:true,overallFiWeight:50,overallPackingWeight:30},s.config.brain||{});if(!Array.isArray(s.config.dailyOrder))s.config.dailyOrder=[];if(!s.config.mystery||typeof s.config.mystery!=='object')s.config.mystery={};if(!s.config.toolPhotos||typeof s.config.toolPhotos!=='object')s.config.toolPhotos={};if(!s.config.cycleAverages||typeof s.config.cycleAverages!=='object')s.config.cycleAverages={};if(!s.config.quarterArchives||typeof s.config.quarterArchives!=='object')s.config.quarterArchives={};if(!s.config.toolViewQuarter)s.config.toolViewQuarter=s.quarter;if(!['lead','commandCenter'].includes(s.config.priorityBadgeSource))s.config.priorityBadgeSource='lead';return s}
function scenario(){
  let s=blank();s.environment='SCENARIO TEST';
  const rows=[
    ['TEST-TARGA','Targa','2955t','TSMC','FI','FI_150_010','FI_160_010','2026-09-28'],
    ['TEST-PANAMERA','Panamera','2935','Intel','FI','FI_170_010','FI_160_010','2026-09-25'],
    ['TEST-VANQUISH','Vanquish','2950','Samsung','OI','FI_130_010','FI_150_010','2026-10-05'],
    ['TEST-ZEPHYR','Zephyr','2950XR','Micron','Engineering','FI_160_010','FI_170_010','2026-10-08'],
    ['TEST-MACAN','Macan','2935XR','SK Hynix','Powered Down',FI200,'FI_190_050','2026-09-24'],
    ['TEST-BOXSTER','Boxster','2915S2','Kioxia','Packing',FI200,FI200,'2026-09-23'],
    ['TEST-REGERA','Regera','R900','Intel','FI','R9xx_170_10','R9xx_150_10','2026-09-26'],
    ['TEST-CELESTIQ','Celestiq','R915t','TSMC','FI','R91x_160_30','R91x_170_10','2026-09-22'],
    ['TEST-TAYCAN','Taycan','2955','Test Customer','Shipped',FI200,FI200,'2026-09-18']
  ];
  // Diagnostic data deliberately spans the prior and current calendar quarters.
  // Never infer the test quarter from the original hard-coded ship dates.
  const now=new Date(), currentQ=Math.floor(now.getMonth()/3)+1;
  const currentQuarter=`CY${String(now.getFullYear()).slice(-2)}Q${currentQ}`;
  const previousDate=new Date(now.getFullYear(),(currentQ-1)*3-1,1);
  const previousQuarter=`CY${String(previousDate.getFullYear()).slice(-2)}Q${Math.floor(previousDate.getMonth()/3)+1}`;
  const dateForQuarter=(q,day)=>{let m=/^CY(\d{2})Q([1-4])$/.exec(q),y=2000+Number(m[1]),month=(Number(m[2])-1)*3+1;return `${y}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`};
  s.quarter=currentQuarter;
  s.tools=rows.map((d,i)=>{let t=defaultTool();Object.assign(t,{id:d[0],codename:d[1],family:d[1],model:d[2],customer:d[3],salesOrder:i===2?'':('TEST-SO-'+String(i+1).padStart(2,'0')),toolStatus:d[4],currentChecklist:d[5],microSchedule:d[6],shipDate:dateForQuarter(i<4?previousQuarter:currentQuarter,10+i),quarter:i<4?previousQuarter:currentQuarter,originalQuarter:i<4?previousQuarter:currentQuarter,driver:i%3===0?'Unassigned':['Neptune','Tony N','Hao'][i%3],latestStatus:'9 Tool Test — '+(i<4?previousQuarter:currentQuarter)+' — '+d[1]+' representative state.',lamp:40+(i*55),reducedProcess:i===4});let rr=routeFor(t),oi=checklistIndex(t,t.currentChecklist);ensureFiChecklistStates(t);rr.forEach(([c],j)=>{if(j<oi)t.fiChecklistStates[c]='Complete';else if(j===oi)t.fiChecklistStates[c]=d[4]==='Shipped'?'Complete':'In Progress'});t.nextSystemTasksMode=i%2?'MANUAL':'AUTO';if(t.nextSystemTasksMode==='MANUAL')t.nextSystemTasksManual=['Verify next checklist','Review open requirements','Confirm schedule','',''];if(i===1){t.indicatorStates.laser='Need V3 Laser';t.indicatorStates.systemWafers='Request System Wafers'}if(i===3)t.ncs=[{id:'TEST-NC-1',description:'9 Tool Test blocking NC',state:'Escalated',days:1,blocking:true,poa:'Test POA',owner:'Engineering',opened:today()}];if(i===5){t.shipping.scheduleStatus='Active';t.shipping.scheduleSent=true;t.shipping.completed.subsystems=today();t.shipping.completed.accessories=today()}if(d[4]==='Shipped'){t.shipping.scheduleStatus='Complete';rr.forEach(([c])=>t.fiChecklistStates[c]='Complete')}return normalizeTool(t)});
  s.priorities.weekday=s.tools.filter(t=>t.toolStatus!=='Shipped').map((t,i)=>({tool:t.id,priority:i+1,assignment:t.driver,notes:'9 Tool Test priority'}));
  return s;
}
function load(){
  if(FI_B5){const raw=localStorage.getItem(PROD_KEY);if(raw)return normalize(JSON.parse(raw));const x=blank();x.quarter=x.config.toolViewQuarter=calendarQuarter();return x}
  // Explicitly selected operating mode wins; never silently replace test data with production.
  let selected='';
  try{selected=localStorage.getItem(ACTIVE_DATASET_KEY)||''}catch(e){}
  const keys=selected==='test'?[KEY]:selected==='production'?[PROD_KEY]:[KEY,PROD_KEY];
  for(const key of keys){
    try{const raw=localStorage.getItem(key);if(!raw)continue;const x=JSON.parse(raw);if(x&&typeof x==='object'&&Array.isArray(x.tools))return normalize(x)}
    catch(e){console.error('B7 data load failed for '+key,e)}
  }
  // A missing selected dataset must never cause an accidental production/test switch.
  const initial=selected==='production'?blank():scenario();
  if(selected!=='production')initial.environment='9 TOOL TEST';
  try{localStorage.setItem(selected==='production'?PROD_KEY:KEY,JSON.stringify(initial));localStorage.setItem(ACTIVE_DATASET_KEY,selected==='production'?'production':'test')}catch(e){console.error('B7 initial save failed',e)}
  return initial;
}
function loadSavedRoute(){
  try{
    const saved=JSON.parse(localStorage.getItem(ROUTE_KEY)||'null');
    if(saved&&typeof saved.center==='string'&&typeof saved.sub==='string'){
      if(saved.center==='operations'&&['hybrid','intelligenceEdit'].includes(saved.sub))return {center:'operations',sub:'live'};
      return saved;
    }
  }catch(e){}
  return {center:'operations',sub:'live'};
}
function persistRoute(){
  if(presentationActive||route.sub==='intelligenceEdit'||route.center==='operations'&&route.sub==='tool')return;
  try{localStorage.setItem(ROUTE_KEY,JSON.stringify({center:route.center,sub:route.sub,toolId:route.toolId||''}))}catch(e){}
}
let state=load();let route=loadSavedRoute(), mode='view', toolEditorMode='view', draft=null, selected=null, dirty=false, meetingDraft=null, dailyContext='weekday', returnRoute=null, liveIndex=0, livePaused=false, snapshotIndex=0, snapshotPaused=false;
let screenshotRestore=null, presentationRestore=null, presentationActive=false, presentationEditorActive=false, presentationToolOverlayActive=false, presentationToolOverlayId='';
let statusRotationIndex=0;
function auditChanges(previous, next) {
  const diff=(before,after,omit=[])=>[...new Set([...Object.keys(before||{}),...Object.keys(after||{})])]
    .filter(key=>!omit.includes(key)&&JSON.stringify(before?.[key])!==JSON.stringify(after?.[key]));
  const before=new Map((previous?.tools||[]).map(t=>[t.id,t]));
  const after=new Map((next.tools||[]).map(t=>[t.id,t]));
  const result=[];
  function values(a,b,fields){
    const trim=v=>v===undefined?'(unset)':typeof v==='string'?v.slice(0,1200):JSON.stringify(v).slice(0,1200);
    return Object.fromEntries(fields.filter(k=>!/password|secret|token|photo|image/i.test(k)).map(k=>[k,['lampHours','leadNotes','latestStatus','driver'].includes(k)&&[a?.[k],b?.[k]].every(v=>['number','string'].includes(typeof v)&&String(v).length<=4000)?{before:a[k],after:b[k],simple:true}:{before:trim(a?.[k]),after:trim(b?.[k])}]))
  }
  for(const id of new Set([...before.keys(),...after.keys()])){
    const fields=!before.has(id)?['added']:!after.has(id)?['removed']:diff(before.get(id),after.get(id),['_sharedRowId','_sharedRevision']);
    if(fields.length){
      const badges={};
      if(before.has(id)&&after.has(id))for(const k of groups27.flatMap(g=>g[1])){
       const a=fields27(before.get(id),k),b=fields27(after.get(id),k);
       if(JSON.stringify(a)!==JSON.stringify(b))badges[k]={before:a,after:b}
      }
      result.push({tool:id,fields,badges,values:values(before.get(id),after.get(id),fields)})
    };
  }
  const settings=diff(previous,next,['tools','version','audit']);
  if(settings.length)result.push({tool:'Command Center',fields:settings,values:values(previous,next,settings)});
  return result;
}
window.B7AuditChanges=auditChanges;
window.restore43=async function(row){
 if(!row||row.event!=='LOCAL_SAVE'||row.environment!==state.environment)throw Error('Choose a local save from this dataset.');
 if(window.B7HasUnsavedChanges()||dashboard37)throw Error('Finish editing before restoring.');
 const shared=window.B7Shared?.isActive?.();
 if(!!row.shared!==!!shared||row.scope!==window.sync43?.scope?.())throw Error('Use the original account and dataset.');
 if(shared){
  if(window.sync43.info().queue.length)throw Error('Verify pending changes first.');
  const start=Date.now();await window.sync43.run('Force sync');
  if(window.sync43.info().last<start||window.sync43.info().error)throw Error('Current List values unavailable.');
 }
 const choices=[];
 for(const x of row.changes||[]){
  const index=state.tools.findIndex(t=>t.id===x.tool);if(index<0)continue;
  const t=state.tools[index];
  for(const [k,val] of Object.entries(x.badges||{})){
   if(JSON.stringify(fields27(t,k))!==JSON.stringify(val.after))continue;
   choices.push({index,label:x.tool+' · '+k+' → '+Object.values(val.before).join(' / '),apply:()=>finish27(merge37(t,t,{[k]:val.before}))})
  }
  for(const [k,val] of Object.entries(x.values||{})){
   if(!['lampHours','leadNotes','latestStatus','driver'].includes(k)||!val.simple||t[k]!==val.after)continue;
   choices.push({index,label:x.tool+' · '+k+' → '+String(val.before).slice(0,90),apply:()=>({...t,[k]:val.before})})
  }
 }
 if(!choices.length)throw Error('No restorable field still matches this edit. Review the history and use the tool editor.');
 const n=prompt('Choose a previous value by number. This creates a new save.\n'+choices.map((c,i)=>(i+1)+' · '+c.label).join('\n'),'1');
 if(!n)return;
 const c=choices[Number(n)-1];if(!c||!confirm('Restore '+c.label+'?'))return;
 const old=state.tools[c.index];state.tools[c.index]=c.apply();
 if(!saveState('RESTORE · '+old.id)){state.tools[c.index]=old;throw Error('Restore failed')}
 render();return shared?'Restore queued':'Restored locally'
};

let modalBase45=null;
function saveState(msg='CHANGES SAVED'){
 const source45=dashboard37?'Tool Badge Dashboard':route.sub==='daily'?'Update Command Center':route.sub==='live'?'Live Operations':route.sub==='intelligenceEdit'?'System Intelligence':route.center+' / '+route.sub;
 const previousDirty45=dirty;
 let previous45,active45,wrote45=false;
 if(FI_B5){state.environment='PRODUCTION';state.building='B5'}
  // Commit local data first. Never report success on a storage exception.
  const key=state.environment==='PRODUCTION'?PROD_KEY:KEY;
  const previousAudit=Array.isArray(state.audit)?state.audit.slice():[];
  const save=window.crypto?.randomUUID?.()||Date.now().toString(36);
  try{
    if(!FI_B5&&state.environment==='SCENARIO TEST'&&localStorage.getItem('b7fi-shared-mode-active-v6643')==='1'&&!window.B7Shared?.isActive?.())throw Error('Reconnect to the original List before saving. Keep this editor open.');
    state.version=VERSION;
    previous45=localStorage.getItem(key);active45=localStorage.getItem(ACTIVE_DATASET_KEY);state.audit=[{at:nowISO(),message:msg,source:source45},...previousAudit].slice(0,150);
    const serialized=JSON.stringify(state);
    let changes=[];
    if(window.B7Log){
      try{changes=auditChanges(JSON.parse(localStorage.getItem(key)||'null'),state)}
      catch(error){console.warn('Activity change summary:',error)}
    }
    localStorage.setItem(key,serialized);wrote45=true;
    localStorage.setItem(ACTIVE_DATASET_KEY,key===PROD_KEY?'production':'test');
    // Read-back confirms that the browser accepted this specific snapshot.
    const check=localStorage.getItem(key);
    if(check!==serialized)throw new Error('Browser storage read-back did not match');
    dirty=false;
    const shared=state.environment==='SCENARIO TEST'&&window.B7Shared?.isActive?.();
    if(shared)window.B7Shared.queueStateSync(serialized,msg,save,source45);
    try{
    window.B7Log?.('LOCAL_SAVE',{save,action:msg,source:source45,changes,environment:state.environment,shared:!!shared,scope:window.sync43?.scope?.()});
    if(shared){toast('SAVED LOCALLY · MICROSOFT LIST SYNC PENDING');}
    else toast('SAVED LOCALLY · '+msg);
    window.B7Shared?.activity?.((shared?'LOCAL SAVE · SYNC PENDING · ':'LOCAL SAVE · ')+msg,'ok');
    }catch(noticeError){console.warn('Save notification',noticeError)}
    if(modalBase45)modalBase45=clone(state);
    return true;
  }catch(err){
    state.audit=previousAudit;dirty=previousDirty45;
    if(wrote45)try{for(const [k,v] of [[key,previous45],[ACTIVE_DATASET_KEY,active45]])if(v==null)localStorage.removeItem(k);else if(localStorage.getItem(k)!==v)localStorage.setItem(k,v)}catch(e){console.error(e)}
    if(modalBase45&&document.querySelector('#modal:not(.hidden)'))state=clone(modalBase45);
    window.B7Log?.('LOCAL_SAVE_FAILED',{save,action:msg,source:source45,result:err.name});
    window.B7Shared?.activity?.('SAVE FAILED · '+err.message,'err');
    alert('SAVE FAILED — YOUR CHANGE IS NOT CONFIRMED.\n\n'+err.message+'\n\nExport a backup before changing more data.');
    return false;
  }
}
function toast(t){let e=document.querySelector('#toast');e.textContent=t;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),2400)}
function fi200Started(t){
  if(['Powered Down','Packing','Shipped'].includes(String(t.toolStatus||'')))return true;
  if(String(t.currentChecklist||'')===FI200)return true;
  let st=String(t.fiChecklistStates?.[FI200]||'Not Started');
  return ['Open','In Progress','Complete'].includes(st);
}
function fiPhaseActive(t){return ['FI','Engineering','Powered Down','Packing','Shipped'].includes(String(t.toolStatus||''))}
function automaticNcState(t){
  let all=Array.isArray(t.ncs)?t.ncs:[];
  if(!fiPhaseActive(t))return {active:false,state:'OFF',tone:'idle',stored:''};
  if(!all.length)return {active:false,state:'OFF',tone:'idle',stored:''};
  let open=all.filter(n=>String(n.state||'Open')!=='Closed');
  if(!open.length)return {active:true,state:'ALL NCS CLOSED',tone:'complete',stored:'All NCs Closed'};
  if(open.some(n=>String(n.state||n.status||'').toLowerCase()==='escalated'||n.blocking))return {active:true,state:'SYSTEM IN NC ESCALATION',tone:'critical',stored:'NC Escalation'};
  return {active:true,state:'NEED TO CLOSE ALL NCS',tone:'critical',stored:'Need to Close All NCs'};
}
function syncDedicatedWorkflowsToLeadTasks(t){
  ensureLeadTasks(t);
  let req=String(t.sourceRequired||'TBD').toUpperCase(),status=String(t.sourceStatus||'Not Started');
  let reqTask=leadTaskByName(t,'Does system require customer source'),startTask=leadTaskByName(t,'Customer source started'),doneTask=leadTaskByName(t,'Customer source completed');
  if(reqTask)reqTask.status=req==='YES'?'Customer Source Required':req==='NO'?'Customer Source Not Required':'Requirement TBD';
  if(req==='NO'){if(startTask)startTask.status='N/A';if(doneTask)doneTask.status='N/A';}
  else if(req==='YES'){
    let started=!['','Not Started'].includes(status),complete=['Source Complete','Returned to FI'].includes(status);
    if(startTask)startTask.status=started||complete?'Complete':(startTask.status==='N/A'?'Not Started':startTask.status);
    if(doneTask)doneTask.status=complete?'Complete':(doneTask.status==='N/A'?'Not Started':doneTask.status);
  }else{if(startTask&&startTask.status==='N/A')startTask.status='Not Started';if(doneTask&&doneTask.status==='N/A')doneTask.status='Not Started';}
  if(fi200Started(t)){let p=leadTaskByName(t,'System powered down');if(p)p.status='System Powered Down';}
  t.leadProgress=leadProgress(t);
}
function applyRules(t){
  if(t.toolStatus==='Packing'&&['Not Started','Complete'].includes(t.shipping.scheduleStatus))t.shipping.scheduleStatus='Active';
  if(t.toolStatus==='Shipped')t.shipping.scheduleStatus='Complete';
  if(['OPI','OI','FI','Powered Down'].includes(t.toolStatus)&&t.shipping.scheduleStatus==='Complete')t.shipping.scheduleStatus=t.shipping.scheduleSent?'Sent':'Not Started';
  t.indicatorStates=t.indicatorStates||{};t.conditionFlags=t.conditionFlags||{};
  syncDedicatedWorkflowsToLeadTasks(t);
  // FI 200 is a hard process gate: once FI 200 starts, the system is already powered down.
  if(fi200Started(t)&&t.indicatorStates.poweredDown!=='System Powered On'){t.indicatorStates.poweredDown='System Powered Down';t.conditionFlags.poweredDown=true;}
  // NC badge is fully derived from actual NC records and is not a manual badge state.
  let nc=automaticNcState(t);
  if(nc.stored)t.indicatorStates.ncClose=nc.stored;
  t.conditionFlags.ncEscalation=nc.stored==='NC Escalation';
}
function allRules(){state.tools.forEach(applyRules)}
function calendarQuarter(d=new Date()){let y=String(d.getFullYear()).slice(-2),q=Math.floor(d.getMonth()/3)+1;return `CY${y}Q${q}`}
function syncQuarterLifecycle(){let cq=calendarQuarter();if(state.quarter!==cq){state.quarter=cq;state.config=state.config||{};state.config.toolViewQuarter=cq;state.config.summaryViewQuarter=cq;try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}}
function activeTools(q=state.quarter){return state.tools.filter(t=>t.toolStatus!=='Archived'&&(t.quarter||state.quarter)===q)}
function quarterOrdinal(q){let m=String(q||'').match(/^CY(\d{2})Q([1-4])$/i);return m?((2000+Number(m[1]))*4+Number(m[2])):-1}
// The baseline measures schedule changes. A missed shipment belongs to the commitment at close.
function toolHomeQuarter(t){return t.quarter||t.currentQuarter||t.originalQuarter||state.quarter}
function pushedFrom(t,q){return t.originalQuarter===q&&quarterOrdinal(toolHomeQuarter(t))>quarterOrdinal(q)}
function pulledInto(t,q){return t.toolStatus!=='Archived'&&toolHomeQuarter(t)===q&&quarterOrdinal(t.originalQuarter)>quarterOrdinal(q)}
function activeAcrossQuarters(t){
 if(['Archived','Shipped'].includes(t.toolStatus)||quarterOrdinal(toolHomeQuarter(t))<=quarterOrdinal(state.quarter))return false;
 return ['FI','Engineering','Powered Down','Packing'].includes(t.toolStatus)||
   (!!t.fiHandoffDate&&t.fiHandoffDate<=today())||
   (pushedFrom(t,t.originalQuarter)&&quarterOrdinal(t.originalQuarter)>=0&&quarterOrdinal(t.originalQuarter)<=quarterOrdinal(state.quarter));
}
function missedAtQuarterClose(t){let q=toolHomeQuarter(t),a=state.config?.quarterArchives?.[q];if(!a)return t.toolStatus!=='Shipped';let snap=(a.tools||[]).find(x=>String(x.id)===String(t.id));return snap?fiSummaryStatus(snap)!=='Shipped':t.toolStatus!=='Shipped'}
function isCarryoverTool(t){return !!t&&t.toolStatus!=='Archived'&&quarterOrdinal(toolHomeQuarter(t))<quarterOrdinal(state.quarter)&&missedAtQuarterClose(t)}
function carryoverTools(){return state.tools.filter(isCarryoverTool)}
function operationalFleetTools(){let ids=new Set(),out=[];for(const t of state.tools){if(t.toolStatus==='Archived')continue;let active=(t.quarter||state.quarter)===state.quarter;if(active||activeAcrossQuarters(t)||isCarryoverTool(t)){if(!ids.has(String(t.id))){ids.add(String(t.id));out.push(t)}}}return out}
function summaryQuarters(){let qs=[...new Set([...nonArchivedTools().map(t=>t.quarter||t.originalQuarter||state.quarter),state.quarter].filter(Boolean))].sort();return qs.length?qs:[state.quarter]}
function summaryViewQuarter(){let qs=summaryQuarters(),q=state.config?.summaryViewQuarter;return q&&qs.includes(q)?q:(qs.includes(state.quarter)?state.quarter:(qs[0]||state.quarter))}
function summaryTools(q=summaryViewQuarter()){
  const assigned=t=>String(t.quarter||t.currentQuarter||t.originalQuarter||state.quarter).trim().toUpperCase();
  return state.tools.filter(t=>assigned(t)===q&&(toolRecordStatus(t)!=='Archived'||fiSummaryStatus(t)==='Shipped'));
}
function operationalTools(){return operationalFleetTools().filter(t=>t.toolStatus!=='Shipped')}
function workInProgressTools(){return operationalFleetTools().filter(t=>t.toolStatus!=='Shipped')}
function workloadTools(){return operationalFleetTools().filter(t=>t.toolStatus!=='Shipped'&&(['FI','Engineering','Powered Down','Packing'].includes(t.toolStatus)||!!t.fiHandoffDate))}
function priorityEligibleTools(){return operationalFleetTools().filter(t=>t.toolStatus!=='Shipped'&&['FI','Engineering','Powered Down','Packing'].includes(t.toolStatus))}
function morningSortGroup(t){let c=String(t.codename||'').trim().toLowerCase();return(c==='regera'||c==='celestiq')?1:0}
function morningSortTools(list){return [...list].sort((a,b)=>{let g=morningSortGroup(a)-morningSortGroup(b);if(g)return g;return String(a.id||'').localeCompare(String(b.id||''),undefined,{numeric:true,sensitivity:'base'})})}
function nonArchivedTools(){return state.tools.filter(t=>t.toolStatus!=='Archived')}
function activeQuarters(){let q=[...new Set(nonArchivedTools().map(t=>t.quarter||state.quarter).filter(Boolean))];if(!q.includes(state.quarter))q.push(state.quarter);return q.sort()}
function lifecycleQuarters(){return [...new Set([...nonArchivedTools().map(t=>t.quarter||t.originalQuarter||state.quarter),...Object.keys(state.config?.quarterArchives||{}),state.quarter].filter(Boolean))].sort()}
function centerQuarter(center){let qs=lifecycleQuarters(),key=center==='shipping'?'shippingViewQuarter':'cycleViewQuarter',saved=state.config[key];if(saved&&qs.includes(saved))return saved;if(qs.includes(state.quarter))return state.quarter;return qs[0]||state.quarter}
function quarterLifecycleTools(center){let q=centerQuarter(center),base=q===state.quarter?operationalFleetTools():nonArchivedTools().filter(t=>(t.quarter||t.originalQuarter||state.quarter)===q);return morningSortTools(base.filter(t=>t.toolStatus==='Shipped'||['FI','Engineering','Powered Down','Packing'].includes(t.toolStatus)||t.fiHandoffDate))}
function toolViewQuarter(){return state.config?.toolViewQuarter||state.quarter}
function toolsForQuarter(q=toolViewQuarter()){return nonArchivedTools().filter(t=>(t.quarter||state.quarter)===q)}
function checklistIndex(t,code){return routeFor(t).findIndex(x=>x[0]===code)}
function fiProgress(t){if(!t.currentChecklist)return 0;if(t.currentChecklist===FI200)return 100;let r=routeFor(t),i=checklistIndex(t,t.currentChecklist);return i<0||r.length<2?0:Math.round(i/(r.length-1)*100)}
function microProgress(t){let r=routeFor(t),i=checklistIndex(t,t.microSchedule);return i<0||r.length<2?0:Math.round(i/(r.length-1)*100)}
function performance(t){let d=fiProgress(t)-microProgress(t);return d>5?['AHEAD','purple','ahead']:d<-5?['BEHIND','red','behind']:['ON SCHEDULE','green','on']}
/* V5.6.0 — CENTRAL AUTOMATION ENGINE
   Tool Editor / Daily Update fields are the source of truth. Everything below is derived at render time.
   The engine never overwrites historical FI, Lead/Admin, NC, Source, STR, or Shipping facts. */
function engineDaysToShip(t){if(!shippingPlanDate(t.shipDate))return null;return Math.round((dateOnly(t.shipDate)-dateOnly(today()))/86400000)}
function ncActiveDays(n,from=n.opened){
  const start=shippingPlanDate(from);
  if(!start)return 0;
  return Math.max(0,Math.round((dateOnly(today())-dateOnly(start))/86400000)+1);
}
function automaticPriorityScore(t,open){
  const window=packingWindow(t);
  const pending=t.toolStatus==='Packing'?pendingShippingHandoffs(t,window?.plan.dates):[];
  const nextDate=window?(t.toolStatus==='Packing'?
    window.plan.dates[pending[0]?.[0]]||window.plan.ship:isoDate(window.start)):'';
  const days=nextDate?Math.round((dateOnly(nextDate)-dateOnly(today()))/86400000):null;
  const urgency=days===null?0:days<=0?40:days<=2?38:days<=5?30:days<=10?20:days<=15?10:0;
  const nc=open.some(n=>n.blocking)?30:open.some(isCriticalToolNc)?25:open.length?10:0;
  const delay=t.toolStatus==='FI'&&checklistIndex(t,t.currentChecklist)>=0&&checklistIndex(t,t.microSchedule)>=0?
    Math.max(0,microProgress(t)-fiProgress(t)):0;
  const missedDeadline=window&&(window.today>window.ship||
    (t.toolStatus!=='Packing'&&window.today>window.start)||
    (t.toolStatus!=='Packing'&&!fi200Started(t)&&window.today>=addDays(window.ship,-5)&&
      Number(String(t.currentChecklist||'').match(/^[a-z0-9]+_(\d{3})(?:_|$)/i)?.[1]||0)<190)||
    (t.toolStatus==='Packing'&&pending.some(([key])=>window.plan.dates[key]<today())));
  const estimate=window&&t.toolStatus==='FI'?estimateFiCompletion(t).date:'';
  const lateForecast=estimate?Math.max(0,Math.round((dateOnly(estimate)-window.start)/86400000)):0;
  const schedule=missedDeadline?20:Math.min(20,Math.max(Math.round(delay/2),lateForecast*2));
  const duration=Math.min(10,Math.max(0,...open.map(n=>ncActiveDays(n)))*2);
  return {score:urgency+nc+schedule+duration,urgency,nc,schedule,duration,days,delay};
}
function deriveToolState(t){
  const days=engineDaysToShip(t),reasons=[];
  const workload=t.toolStatus!=='Shipped'&&t.toolStatus!=='Archived';
  const open=openToolNcs(t),critical=open.find(isCriticalToolNc);
  const outlook=toolShipOutlook(t);
  const breakdown=workload?automaticPriorityScore(t,open):{score:0,urgency:0,nc:0,schedule:0,duration:0};
  const signal=phaseSignal14(t);
  let severity='normal';
  if(workload){
    if(critical){
      severity='critical';
      reasons.push(`${toolNcLabel(critical)} · ${critical.blocking?'BLOCKING':'CRITICAL OR ESCALATED'}`);
    }else if(open.length){
      severity='attention';
      reasons.push(`${open.length} OPEN NC${open.length===1?'':'S'}`);
    }
    const oldest=Math.max(0,...open.map(n=>ncActiveDays(n)));
    if(oldest)reasons.push(`OLDEST OPEN NC · DAY ${oldest}`);
    if(outlook.level==='risk'||outlook.level==='unknown'){
      if(outlook.label==='OVERDUE')severity='critical';
      else if(severity==='normal')severity='attention';
      reasons.push(`${outlook.label} · ${outlook.reason}`);
    }else if(days!==null&&days<=5)reasons.push(outlook.headline);
    if(breakdown.delay>5){
      if(severity==='normal')severity='attention';
      reasons.push(`${breakdown.delay} POINTS BEHIND MICRO SCHEDULE`);
    }
    if(signal.tone==='yellow'&&severity==='normal'){severity='attention';reasons.push(signal.reason)}
  }
  return {tool:t,days,severity,reasons,score:breakdown.score,breakdown,workload,outlook};
}
function compareIntelligenceTools(a,b){
  return b.score-a.score||
    (a.breakdown.days??Infinity)-(b.breakdown.days??Infinity)||
    (a.days??Infinity)-(b.days??Infinity)||
    String(a.tool.id).localeCompare(String(b.tool.id),undefined,{numeric:true,sensitivity:'base'});
}
function commandCenterEngine(){
  // Cross-quarter workload engine: all non-archived, non-shipped tools can feed automatic workload logic.
  // Quarter-specific shipping totals remain quarter-scoped elsewhere.
  let derived=workInProgressTools().map(deriveToolState),workload=derived.filter(x=>x.workload);
  const priority=[...workload].sort(compareIntelligenceTools);
  const critical=priority.filter(x=>x.severity==='critical');
  const attention=priority.filter(x=>x.severity==='attention');
  const onTrack=priority.filter(x=>x.severity==='normal');
  return {derived,workload,critical,attention,onTrack,priority,byId:new Map(derived.map(x=>[x.tool.id,x]))}
}
function morningCompare(a,b){let rank=t=>['Regera','Celestiq'].includes(t.codename)?(t.codename==='Regera'?1:2):0,ra=rank(a),rb=rank(b);if(ra!==rb)return ra-rb;return String(a.id||'').localeCompare(String(b.id||''),undefined,{numeric:true})}
function currentPriorityKind(){let d=new Date(today()+'T12:00:00').getDay();return(d===0||d===6)?'weekend':'weekday'}
function activeLeadPriorityKind(){let k=state.config?.activePriorityKind;return ['weekday','weekend'].includes(k)?k:currentPriorityKind()}
function commandCenterPriorityList(){let eligible=new Set(priorityEligibleTools().map(t=>String(t.id)));return commandCenterEngine().priority.filter(x=>eligible.has(String(x.tool.id)))}
function commandCenterPriorityRanks(){let m=new Map();commandCenterPriorityList().forEach((x,i)=>m.set(String(x.tool.id),i+1));return m}
function leadPriorityRanks(kind=activeLeadPriorityKind()){
  let eligible=priorityEligibleTools(),eligibleIds=new Set(eligible.map(t=>String(t.id))),m=new Map(),seen=new Set(),rank=1,
      rows=[...(state.priorities?.[kind]||[])].filter(p=>eligibleIds.has(String(p.tool))).sort((a,b)=>(Number(a.priority)||9999)-(Number(b.priority)||9999));
  rows.forEach(p=>{if(!seen.has(String(p.tool))){seen.add(String(p.tool));m.set(String(p.tool),rank++)}});
  morningSortTools(eligible.filter(t=>!seen.has(String(t.id)))).forEach(t=>m.set(String(t.id),rank++));
  return m;
}
// V11.17.78: Lead rankings are stored inside each tool's shared Tool Data row.
// This avoids treating browser-only priority arrays as authoritative in multi-user mode.
function stampSharedLeadPriorities(kind){
  const rows=state.priorities?.[kind]||[];
  const byId=new Map(rows.map(p=>[String(p.tool),p]));
  for(const t of state.tools){
    const p=byId.get(String(t.id));
    if(!p){if(t.sharedLeadPriorities)delete t.sharedLeadPriorities[kind];continue;}
    t.sharedLeadPriorities=t.sharedLeadPriorities||{};
    t.sharedLeadPriorities[kind]={priority:Number(p.priority)||0,assignment:p.assignment||'',notes:p.notes||'',updatedAt:nowISO()};
  }
}
function restoreSharedLeadPriorities(){
  for(const kind of ['weekday','weekend']){
    const rows=state.tools.filter(t=>t.sharedLeadPriorities?.[kind]?.priority>0)
      .map(t=>({tool:t.id,...t.sharedLeadPriorities[kind]}));
    if(rows.length){
      const existing=new Map((state.priorities?.[kind]||[]).map(p=>[String(p.tool),p]));
      for(const r of rows)existing.set(String(r.tool),r);
      state.priorities[kind]=[...existing.values()].sort((a,b)=>(Number(a.priority)||9999)-(Number(b.priority)||9999));
    }
  }
}
function priorityTier(rank,total){
  rank=Number(rank)||0;total=Math.max(0,Number(total)||0);
  if(!rank||!total)return 'PRIORITY';
  if(rank===1)return 'TOP PRIORITY';
  if(total<=2)return 'LOW PRIORITY';
  let pct=(rank-1)/Math.max(1,total-1);
  if(pct<=.30)return 'HIGH PRIORITY';
  if(pct>=.75)return 'LOW PRIORITY';
  return 'PRIORITY';
}
function priorityBadgeInfo(t){let source=state.config?.priorityBadgeSource||'lead',ranks=source==='commandCenter'?commandCenterPriorityRanks():leadPriorityRanks(),rank=ranks.get(String(t.id))||0,total=ranks.size;return{rank,total,tier:priorityTier(rank,total),source,label:source==='commandCenter'?'COMMAND CENTER':'LEADS / MANAGERS'}}
function carryoverBanner(t){let placeholder=()=>`<div class="utc-carryover-banner utc-carryover-placeholder" aria-hidden="true"><strong>QUARTER LIFECYCLE</strong><small>RESERVED</small></div>`;if(!state.config?.brain?.carryoverBadge)return placeholder();let q=toolHomeQuarter(t),shipped=fiSummaryStatus(t)==='Shipped';if(isCarryoverTool(t)){let b=quarterBounds(q),days=b?Math.max(1,daysBetween(localDateISO(addDays(b.end,1)),today())+1):1;return `<div class="utc-carryover-banner ${shipped?'carryover-shipped':'carryover-active'}" title="${esc(q)} tool carried into ${esc(state.quarter)}"><strong>${shipped?'✓ '+q+' CARRYOVER SHIPPED':'⚠ QUARTER CARRYOVER — SHIP ASAP ⚠'}</strong><small>${shipped?'READY TO ARCHIVE':`${esc(q)} → ${esc(state.quarter)} · DAY ${days} INTO NEW QUARTER`}</small></div>`}let qt=quarterTimeProgress(q);if(q===state.quarter&&qt.finalDay&&!shipped&&t.toolStatus!=='Archived')return `<div class="utc-carryover-banner quarter-close-active" title="${esc(q)} final-day shipping escalation"><strong>⚠ QUARTER CLOSE — MUST SHIP TODAY ⚠</strong><small>${esc(q)} · FINAL DAY · ${esc(t.id)}</small></div>`;return placeholder()}
function priorityRibbon(t){if(!t)return'';if(t.toolStatus==='Shipped')return `<div class="utc-priority-ribbon priority-complete priority-placeholder priority-ineligible" title="Priority workflow complete — tool shipped"><span>PRIORITY COMPLETE</span><small>SHIPPED</small></div>`;let eligible=priorityEligibleTools().some(x=>String(x.id)===String(t.id));if(!eligible)return `<div class="utc-priority-ribbon priority-tbd priority-placeholder priority-ineligible" title="Priority becomes active when the tool enters FI"><span>PRIORITY N/A</span><small>NOT IN FI</small></div>`;let p=priorityBadgeInfo(t),rank=Number(p.rank)||0,label=rank?`#${rank} ${p.tier}`:'PRIORITY TBD',src=p.source==='commandCenter'?'COMMAND CENTER':'LEAD',tierClass=!rank?'priority-tbd':p.tier==='TOP PRIORITY'?'priority-top':p.tier==='HIGH PRIORITY'?'priority-high':p.tier==='LOW PRIORITY'?'priority-low':'priority-medium';return `<div class="utc-priority-ribbon ${tierClass} ${rank===1?'top-priority':''} ${rank?'':'priority-placeholder'} direct-editable" data-direct-priority="${esc(t.id)}" role="button" tabindex="0" title="${rank?esc(p.label)+' · #'+rank+' '+esc(p.tier):'No priority rank assigned'} — click to update Lead priority/source"><span>${esc(label)}</span><small>${esc(src)}</small></div>`}

function directPriorityModal(id){
  let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;
  if(!priorityEligibleTools().some(x=>String(x.id)===String(t.id))){toast('PRIORITY NOT ACTIVE — TOOL IS NOT IN FI');return;}
  let kind=activeLeadPriorityKind(),eligible=priorityEligibleTools(),total=eligible.length,
      source=state.config?.priorityBadgeSource||'lead',leadRank=leadPriorityRanks(kind).get(String(t.id))||0,
      ccRank=commandCenterPriorityRanks().get(String(t.id))||0;
  let rankOptions=Array.from({length:Math.max(1,total)},(_,i)=>`<option value="${i+1}" ${(leadRank||1)===i+1?'selected':''}>#${i+1} — ${esc(priorityTier(i+1,total))}</option>`).join('');
  modal(`<div class="modal-form direct-priority-modal"><h2>PRIORITY — ${esc(t.id)}</h2><p class="helper">Edit the priority source used by every Universal Tool Card. LEADS / MANAGERS lets you set this tool's rank directly. COMMAND CENTER keeps the calculated rank from the Priority Center.</p><div class="form-grid"><div class="field span4"><label>PRIORITY SOURCE</label><select id="direct-priority-source"><option value="lead" ${source==='lead'?'selected':''}>LEADS / MANAGERS</option><option value="commandCenter" ${source==='commandCenter'?'selected':''}>COMMAND CENTER · AUTO</option></select></div><div class="field span4"><label>LEAD PRIORITY RANK</label><select id="direct-priority-rank">${rankOptions}</select></div><div class="field span4"><div class="helper">Current Lead rank: <b>${leadRank?`#${leadRank} ${esc(priorityTier(leadRank,total))}`:'PRIORITY TBD'}</b> · Command Center rank: <b>${ccRank?`#${ccRank} ${esc(priorityTier(ccRank,total))}`:'PRIORITY TBD'}</b></div></div></div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-direct-priority="${esc(t.id)}">SAVE PRIORITY</button></div></div>`);
}
function saveDirectPriority(id){
  let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;
  if(!priorityEligibleTools().some(x=>String(x.id)===String(t.id))){closeModal();toast('PRIORITY NOT ACTIVE — TOOL IS NOT IN FI');render();return;}
  let source=document.querySelector('#direct-priority-source')?.value==='commandCenter'?'commandCenter':'lead';
  state.config=state.config||{};state.config.priorityBadgeSource=source;
  if(source==='lead'){
    let kind=activeLeadPriorityKind(),list=syncPriorityList(kind),rank=Math.max(1,Number(document.querySelector('#direct-priority-rank')?.value)||1),
        target=list.find(p=>String(p.tool)===String(id));
    if(!target){target={tool:t.id,priority:rank,assignment:t.driver||'Unassigned',notes:'',autoScore:0};list.push(target)}
    let others=list.filter(p=>String(p.tool)!==String(id)).sort((a,b)=>(Number(a.priority)||9999)-(Number(b.priority)||9999));
    rank=Math.min(rank,others.length+1);others.splice(rank-1,0,target);others.forEach((p,i)=>p.priority=i+1);state.priorities[kind]=others;
  }
  if(source==='lead')stampSharedLeadPriorities(activeLeadPriorityKind());
  if(!saveState(`PRIORITY UPDATED — ${source==='lead'?'LEADS / MANAGERS':'COMMAND CENTER AUTO'}`))return;closeModal();render();
  if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));
}
function driverRibbon(t){let d=String(t.driver||'').trim();if(!d||/^unassigned$/i.test(d))return `<div class="utc-driver-ribbon unassigned direct-editable" data-direct-indicator="driver" data-indicator-tool="${esc(t.id)}" role="button" tabindex="0" title="DRIVER NOT ASSIGNED — click to update"><span>DRIVER: UNASSIGNED</span></div>`;let multi=d.split('/').map(x=>x.trim()).filter(Boolean).length>1,label=multi?'DRIVERS':'DRIVER';return `<div class="utc-driver-ribbon direct-editable" data-direct-indicator="driver" data-indicator-tool="${esc(t.id)}" role="button" tabindex="0" title="${label}: ${esc(d)} — click to update"><span>${label}: ${esc(d.toUpperCase())}</span></div>`}
function identityRibbon(t,key,label,value){let missing=['customer','salesOrder'].includes(key)&&(!String(key==='customer'?t.customer:t.salesOrder).trim());let shown=missing?(key==='customer'?'NO CUSTOMER':'NO SALES ORDER'):value;return `<div class="utc-identity-ribbon ${missing?'missing':''} direct-editable" data-direct-identity="${esc(key)}" data-identity-tool="${esc(t.id)}" role="button" tabindex="0" title="${esc(label)} — click to update"><small>${esc(label)}</small><span>${esc(String(shown||'N/A').toUpperCase())}</span></div>`}
function catalogModelsForType(type){
  type=String(type||'').trim();
  if(Object.prototype.hasOwnProperty.call(PRODUCT_CATALOG,type)&&PRODUCT_CATALOG[type].length)return [...PRODUCT_CATALOG[type]];
  return [...new Set(state.tools.filter(x=>String(x.codename||'').trim()===type).map(x=>String(x.model||'').trim()).filter(Boolean))];
}
function hasStrictModelCatalog(type){
  type=String(type||'').trim();
  return Object.prototype.hasOwnProperty.call(PRODUCT_CATALOG,type)&&Array.isArray(PRODUCT_CATALOG[type])&&PRODUCT_CATALOG[type].length>0;
}
function identityChoices(key,t){
  let vals=[];
  if(key==='toolType')vals=[...FAMILIES];
  else if(key==='model')vals=catalogModelsForType(t?.codename);
  else if(key==='customer')vals=state.tools.map(x=>x.customer);
  else if(key==='salesOrder')vals=state.tools.map(x=>x.salesOrder);
  return [...new Set(vals.map(v=>String(v||'').trim()).filter(Boolean))];
}
function universalComboMarkup(id,value,choices=[],opts={}){
  const all=[...new Set((choices||[]).map(v=>String(v??'').trim()).filter(Boolean))];
  const role=opts.role?` data-tool-field="${esc(opts.role)}"`:'';
  const dataF=opts.dataF?` data-f="${esc(opts.dataF)}"`:'';
  const placeholder=opts.placeholder?` placeholder="${esc(opts.placeholder)}"`:'';
  // V6.5.82: one reliable field = editable value + full-width native predefined list.
  // Nothing is overlaid or portaled, so Live, Presentation, and Tool Edit use the same DOM.
  const options=all.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  return `<div class="universal-combo native-combo" data-universal-combo-root="${esc(id)}"><input id="${esc(id)}" type="text" value="${esc(value??'')}" autocomplete="off" data-universal-combo-input="${esc(id)}"${role}${dataF}${placeholder}><select class="universal-combo-select" data-universal-combo-select="${esc(id)}" aria-label="Predefined selections"><option value="" selected>SELECT PREDEFINED ▼</option>${options}</select></div>`;
}
function updateUniversalComboChoices(input,choices){
  if(!input)return;
  const root=input.closest('[data-universal-combo-root]');
  const select=root?.querySelector('[data-universal-combo-select]');
  if(!select)return;
  const vals=[...new Set((choices||[]).map(v=>String(v??'').trim()).filter(Boolean))];
  select.innerHTML=`<option value="" selected>SELECT PREDEFINED ▼</option>`+vals.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  select.value='';
}
function modelInputForToolTypeInput(typeInput){
  const root=typeInput?.closest('.tool-editor,.modal-form')||document;
  return root.querySelector('[data-tool-field="model"]')||root.querySelector('#tf-model')||root.querySelector('#direct-identity-value[data-tool-field="model"]');
}
function refreshModelChoicesForType(typeInput,{clearInvalid=false}={}){
  if(!typeInput)return;
  const model=modelInputForToolTypeInput(typeInput);if(!model)return;
  const type=String(typeInput.value||'').trim(),allowed=catalogModelsForType(type);
  updateUniversalComboChoices(model,allowed);
  if(clearInvalid&&hasStrictModelCatalog(type)&&model.value&&!allowed.includes(String(model.value).trim())){
    model.value='';
    model.dispatchEvent(new Event('input',{bubbles:true}));
  }
}
function simpleDatalistField(label,id,value,choices=[],special=[]){return `<div class="field span4 quick-single-field"><label>${esc(label)}</label>${universalComboMarkup(id,value,[...(special||[]),...(choices||[])])}</div>`}
function singleSelectNewField(label,id,value,choices=[],special=[],allowNew=true,role=''){
  let all=[...new Set([...(special||[]),...(choices||[])].map(v=>String(v||'').trim()).filter(Boolean))];
  if(!allowNew)return `<div class="field span4 quick-single-field"><label>${esc(label)}</label><select id="${esc(id)}">${all.map(v=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(v)}</option>`).join('')}</select></div>`;
  return `<div class="field span4 quick-single-field single-control-field"><label>${esc(label)}</label>${universalComboMarkup(id,value,all,{role})}<small class="field-choice-hint">Type a value or open the list and select one.</small></div>`;
}
function identityEditModal(id,key){
  let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;
  let map={utid:['UTID','id'],toolType:['TOOL TYPE','codename'],model:['MODEL','model'],customer:['CUSTOMER','customer'],salesOrder:['SALES ORDER','salesOrder']},m=map[key];if(!m)return;
  let [label,prop]=m,val=t[prop]||'',body='';
  if(key==='utid')body=`<div class="field span4 quick-single-field"><label>UTID</label><input id="direct-identity-value" type="text" value="${esc(val)}" autocomplete="off"></div>`;
  else if(key==='customer')body=singleSelectNewField('CUSTOMER','direct-identity-value',val||'NO CUSTOMER',identityChoices(key,t),['NO CUSTOMER'],true);
  else if(key==='salesOrder')body=singleSelectNewField('SALES ORDER','direct-identity-value',val||'NO SALES ORDER',identityChoices(key,t),['NO SALES ORDER'],true);
  else if(key==='toolType')body=singleSelectNewField(label,'direct-identity-value',val,identityChoices(key,t),[],true,'toolType');
  else if(key==='model')body=singleSelectNewField(label,'direct-identity-value',val,identityChoices(key,t),[],true,'model');
  modal(`<div class="modal-form identity-direct-modal quick-single-modal" data-direct-identity-editor="${esc(key)}" data-direct-tool="${esc(t.id)}"><h2>${esc(label)} — ${esc(t.id)}</h2>${body}<div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-direct-identity="${esc(t.id)}" data-identity-key="${esc(key)}">SAVE UPDATE</button></div></div>`)
}
function saveDirectIdentity(id,key){
  let i=state.tools.findIndex(x=>String(x.id)===String(id));if(i<0)return;
  let t=state.tools[i],v=String(document.querySelector('#direct-identity-value')?.value||'').trim(),map={utid:'id',toolType:'codename',model:'model',customer:'customer',salesOrder:'salesOrder'},prop=map[key];if(!prop)return;
  if(key==='model'){
    const allowed=catalogModelsForType(t.codename);
    if(hasStrictModelCatalog(t.codename)&&v&&!allowed.includes(v))return alert(`MODEL ${v} is not valid for ${t.codename}. Select one of: ${allowed.join(', ')||'no predefined models'}.`);
  }
  if(key==='utid'){
    if(!v)return alert('UTID / Serial is required.');
    let dup=state.tools.find((x,j)=>j!==i&&String(x.id).toLowerCase()===v.toLowerCase());if(dup)return alert(`DUPLICATE TOOL — ${v} already exists.`);
    let old=t.id;t.id=v;state.priorities&&Object.values(state.priorities).forEach(list=>(list||[]).forEach(p=>{if(String(p.tool)===String(old))p.tool=v}));if(Array.isArray(state.config?.dailyOrder))state.config.dailyOrder=state.config.dailyOrder.map(x=>String(x)===String(old)?v:x)
  }else{
    let clearCustomer=key==='customer'&&/^NO CUSTOMER$/i.test(v),clearSO=key==='salesOrder'&&/^NO SALES ORDER$/i.test(v);
    t[prop]=(clearCustomer||clearSO||v==='N/A')?'':v;
    if(key==='toolType'){
      const allowed=catalogModelsForType(t.codename);
      if(hasStrictModelCatalog(t.codename)&&t.model&&!allowed.includes(String(t.model).trim()))t.model='';
    }
    if(key==='customer')t.customerAvailability=t.customer?'Available':'Not Available';if(key==='salesOrder')t.salesOrderAvailability=t.salesOrder?'Available':'Not Available';
  }
  state.tools[i]=normalizeTool(t);if(!saveState(`${String(key).toUpperCase()} UPDATED · ${t.id}`))return;focusSavedLiveTool(t.id);closeModal();render();if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation))
}
function carouselTools(forClock=false){
  if(document.body.classList.contains('presentation-mode') && route.center==='operations' && (route.sub==='live'||(forClock===true&&route.sub==='summary'))) {
    const q=toolViewQuarter();
    if(q!=='ALL'&&q!==state.quarter) return summaryTools(q).slice().sort(morningCompare);
  }
  // Carousel visibility is broader than workload eligibility. Every non-archived tool stays visible
  // across quarter changes. Order: active FI/WIP by priority, then not-yet-FI, then shipped.
  // Preserve the full rotation and keep operational records first if a UTID is repeated.
  const fleet=operationalFleetTools(),seen=new Set(fleet.map(t=>String(t.id)));
  let a=fleet.concat(nonArchivedTools().filter(t=>!seen.has(String(t.id)))),ranks=(state.config?.priorityBadgeSource||'lead')==='commandCenter'?commandCenterPriorityRanks():leadPriorityRanks();
  let group=t=>t.toolStatus==='Shipped'?2:((['FI','Engineering','Powered Down','Packing'].includes(t.toolStatus))?0:1);
  return [...a].sort((x,y)=>{
    let gx=group(x),gy=group(y);if(gx!==gy)return gx-gy;
    if(gx===0){let rx=ranks.get(String(x.id))||9999,ry=ranks.get(String(y.id))||9999;if(rx!==ry)return rx-ry}
    return morningCompare(x,y);
  });
}

function requiresMST(t){return ['regera','celestiq'].includes(String(t.codename||'').toLowerCase())}
function shippingPlanSource(){return state.config?.shippingPlanSource==='lead'?'lead':'commandCenter'}
function shippingPlanDate(value){
  return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&isoDate(dateOnly(value))===value?value:'';
}
function shippingPlan(t,source=shippingPlanSource()){
  const ship=shippingPlanDate(t.shipDate);
  const long=requiresMST(t);
  const days=long?5:3;
  const offsets={plannedPowerDown:-days,cables:long?-3:-2,accessories:long?-3:-2,subsystems:long?-2:-1,mat:-1,is:0};
  const keys=['plannedPowerDown','cables','accessories','subsystems',...(long?['mat']:[]),'is'];
  const dates={};
  for(const key of keys){
    const automatic=ship?isoDate(addDays(dateOnly(ship),offsets[key])):'';
    const manual=source==='lead'&&key!=='is'?shippingPlanDate(t.shipping?.[key]):'';
    dates[key]=manual||automatic;
  }
  return {dates,days,ship,source};
}
function shippingPlanSourceControl(){
  const source=shippingPlanSource();
  return `<div class="priority-source-control"><div><b>SHIPPING PLAN SOURCE</b><small> · ${source==='lead'?'SAVED LEAD DATES · EMPTY DATES USE AUTO':'AUTOMATIC BACKWARD PLAN FROM SHIP DATE'}</small></div><div class="priority-source-buttons"><button type="button" class="btn ${source==='commandCenter'?'active':''}" data-shipping-plan-source="commandCenter">SYSTEM INTELLIGENCE</button><button type="button" class="btn ${source==='lead'?'active':''}" data-shipping-plan-source="lead">LEADS / MANAGEMENT</button></div></div>`;
}
function shippingPlanFields(t){
  const plan=shippingPlan(t);
  const readOnly=plan.source==='commandCenter'||fiSummaryStatus(t)==='Shipped';
  return `<label>PLANNED POWER OFF <input type="date" data-ms-plan="plannedPowerDown" value="${esc((readOnly?plan.dates.plannedPowerDown:t.shipping?.plannedPowerDown)||'')}" ${readOnly?'readonly':''}>${!readOnly?`<small>AUTO: ${esc(fmtDate(shippingPlan(t,'commandCenter').dates.plannedPowerDown))}</small>`:''}</label>`;
}
function shippingPlanTable(tools){
  const columns=[['plannedPowerDown','POWER OFF'],['cables','CABLES'],['accessories','ACCS'],['subsystems','SUBS'],['mat','MST'],['is','IS / SHIP']];
  const active=tools.filter(t=>fiSummaryStatus(t)!=='Shipped'&&t.toolStatus!=='Archived');
  return `<section class="panel shipping-frame shipping-plan-panel"><h2 class="fleet-type-divider">SHIPPING PLAN SCHEDULE</h2>
    ${shippingPlanSourceControl()}
    <div class="shipping-plan-wrap"><table class="data-table shipping-plan-table"><thead><tr><th>TOOL</th>${columns.map(([,label])=>`<th>${label}</th>`).join('')}<th>SHIP KIT</th><th>SHIP OUTLOOK</th></tr></thead>
      <tbody>${[...active].sort((a,b)=>(a.shipDate||'9999').localeCompare(b.shipDate||'9999')||morningCompare(a,b)).map(t=>{
        const plan=shippingPlan(t),outlook=toolShipOutlook(t);
        return `<tr><td><button type="button" class="btn" data-handoffs="${esc(t.id)}">${esc(t.id)} · ${esc(t.codename)}</button></td>${columns.map(([key])=>{
          if(key==='mat'&&!requiresMST(t))return '<td>N/A</td>';
          const actual=key==='plannedPowerDown'?(t.fiPoweredDownDate||t.poweredDownDate):t.shipping?.completed?.[key];
          const date=plan.dates[key];
          const late=date&&!actual&&(key!=='plannedPowerDown'||!fi200Started(t))&&date<today();
          return `<td class="${late?'shipping-plan-late':''}"><b>${esc(date?fmtDate(date):'TBD')}</b>${actual?`<small>✓ ${esc(fmtDate(actual))}</small>`:''}</td>`;
        }).join('')}<td><button class="kit-link" data-kit-open="${esc(t.id)}">${esc(optSummary(t,true).label)} ↗</button></td><td title="${esc(outlook.reason)}"><b>${esc(outlook.label)}</b><small>${esc(outlook.reason)}</small></td></tr>`;
      }).join('')||'<tr><td colspan="9">NO ACTIVE TOOLS</td></tr>'}</tbody></table></div></section>`;
}
function shippingKeys(t){return requiresMST(t)?[['subsystems','Subsystems'],['accessories','Accessories'],['cables','Cables'],['mat','MST Installation'],['is','IS']]:[['subsystems','Subsystems'],['accessories','Accessories'],['cables','Cables'],['is','IS']]}
function confirmedShipDate(t){
  const date=String(t.shipping?.actualShipDate??t.actualShipDate??t.shippedDate??'').slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))?date:'';
}
function setToolStatus(t,value){
  if(t.toolStatus!=='Shipped'&&value==='Shipped'){
    t.shipping=t.shipping||{};
    t.shipping.actualShipDate=confirmedShipDate(t);
    t.shippedAt=t.shipping.actualShipDate;
  }
  t.toolStatus=value;
}
function shippingProgress(t){if(t.toolStatus==='Shipped')return 100;if(t.toolStatus!=='Packing')return 0;let c=t.shipping?.completed||{},steps=shippingKeys(t).map(x=>x[0]),done=steps.filter(k=>!!c[k]).length;return steps.length?Math.round(done/steps.length*100):0}
function pendingShippingHandoffs(t,dates=shippingPlan(t).dates){
  return Object.keys(dates).filter(key=>key!=='plannedPowerDown'&&!t.shipping?.completed?.[key])
    .map(key=>shippingKeys(t).find(([k])=>k===key))
    .filter(Boolean)
    .sort(([a],[b])=>(dates[a]||'9999').localeCompare(dates[b]||'9999'));
}
function shippingStep(t){if(t.toolStatus==='Shipped')return 'SHIPPED';if(['OPI','OI','FI','Engineering'].includes(t.toolStatus))return 'PACKING NOT STARTED';if(t.toolStatus==='Powered Down')return 'READY TO START PACKING';const next=pendingShippingHandoffs(t)[0];if(next)return next[1];return t.toolStatus==='Packing'?'FINAL PACKING':'PACKING NOT STARTED'}
function shippingLabel(t){if(t.toolStatus==='Shipped')return{label:'SHIPPED',css:'shipped'};if(t.toolStatus==='Packing')return{label:'PACKING ACTIVE',css:'active'};if(t.toolStatus==='Powered Down')return{label:'POWERED DOWN',css:'testing'};if(['OPI','OI'].includes(t.toolStatus))return{label:'NOT IN FI',css:'waiting'};return{label:'IN FI',css:'testing'}}
function toolTone(t,pf){if(t.toolStatus==='Shipped')return 'shipped';if(t.toolStatus==='Packing')return 'packing';if(t.toolStatus==='Powered Down')return 'infi';if(['OPI','OI'].includes(t.toolStatus))return 'waiting';if(t.ncs.some(n=>String(n.state||n.status||'').toLowerCase()==='escalated'&&n.blocking))return 'critical';if(pf==='BEHIND')return 'behind';if(pf==='AHEAD')return 'ahead';return 'infi'}
function cardProgress(name,p,color,step){return `<div class="card-progress"><label><span>${name}</span></label><div class="track labeled-track"><div class="fill ${color}" style="width:${p}%"></div><span>${p}% COMPLETE</span></div><small class="card-step">${esc(step)}</small></div>`}
function quarterChoices(){let m=String(state.quarter).match(/^CY(\d{2})Q([1-4])$/);if(!m)return[state.quarter];let y=Number(m[1]),q=Number(m[2]),arr=[];for(let d=-2;d<=2;d++){let nq=q+d,ny=y;while(nq<1){nq+=4;ny--}while(nq>4){nq-=4;ny++}arr.push(`CY${String(ny).padStart(2,'0')}Q${nq}`)}return[...new Set(arr)]}
function dailyOrderedTools(){return morningSortTools(workloadTools())}
function updateCommandCenterTools(){return morningSortTools(workInProgressTools())}
function escAge(n){if(n.state!=='Escalated')return'';const days=ncActiveDays(n,n.escalatedOn||n.opened);return days?`DAY ${days}`:''}
function displayNcId(id){let m=String(id||'').match(/(\d+)/);return m?`NC #${m[1]}`:'NC #—'}
function shipToggle(t,k,label){let on=!!(t.shipping?.completed||{})[k],enabled=t.toolStatus==='Packing';return `<button type="button" class="ship-toggle ${on?'done':''}" data-daily-ship="${esc(k)}" data-tool-id="${esc(t.id)}" ${enabled?'':'disabled'}>${label} ${on?'✓':'○'}</button>`}
function dailyLeadProgress(t){let p=leadProgress(t);return `<div class="daily-progress-readonly"><div class="daily-progress-label"><span>Lead / Admin Progress</span></div><div class="track labeled-track"><div class="fill purple" style="width:${p}%"></div><span>${p}% COMPLETE</span></div><small>Calculated from the actual Lead / Admin checklist completion states</small></div>`}
function dailyReadonly(label,value){return `<div class="field daily-readonly"><label>${label}</label><div class="readonly-value">${esc(value||'—')}</div></div>`}
function dailySelect(label,f,html,cls=''){return `<label class="field ${cls}">${label}<select data-f="${esc(f)}">${html}</select></label>`}
function dailyInput(label,f,value,type='text',cls=''){
  if(type==='text'){
    let id=`daily-${String(f).replace(/[^a-z0-9]+/gi,'-')}-${Math.random().toString(36).slice(2,8)}`;
    let vals=[...new Set(state.tools.map(t=>t?.[f]).concat([value]).map(v=>String(v??'').trim()).filter(Boolean))].slice(0,40);
    return `<label class="field ${cls}">${label}${universalComboMarkup(id,value,vals,{dataF:f})}<small class="field-choice-hint">Type a value or use the pull-down list.</small></label>`;
  }
  return `<label class="field ${cls}">${label}<input data-f="${esc(f)}" type="${type}" value="${esc(value??'')}"></label>`;
}
function scopedToolForm(t,i){
  let prefix=`tfu-${i}`,h=toolForm(t,false);
  h=h.replace(/id="tf-/g,`id="${prefix}-`);
  h=h.replace(/for="tf-/g,`for="${prefix}-`);
  h=h.replace(/(id|for)="tool-specific-photo-upload"/g,(_,key)=>`${key}="${prefix}-photo-upload"`);
  h=h.replace(/data-universal-combo-(root|input|select|toggle|menu|choice)="tf-/g,(m,k)=>`data-universal-combo-${k}="${prefix}-`);
  h=h.replace(/data-collapse-target="fi-checklist-full"/g,`data-collapse-target="fi-checklist-full-${i}"`);
  h=h.replace(/id="fi-checklist-full"/g,`id="fi-checklist-full-${i}"`);
  h=h.replace(/data-collapse-target="lead-checklist-full"/g,`data-collapse-target="lead-checklist-full-${i}"`);
  h=h.replace(/id="lead-checklist-full"/g,`id="lead-checklist-full-${i}"`);
  h=h.replace(/id="addNc"/g,`data-add-nc-tool="${esc(t.id)}"`);
  h=h.replace(/id="ncList"/g,`id="ncList-${i}"`);
  h=h.replace('class="panel tool-editor"',`class="panel tool-editor universal-all-tool-editor" data-tool-prefix="${prefix}"`);
  return `<article id="daily-tool-${String(t.id||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}" class="daily-card universal-editor-card" data-daily="${esc(t.id)}" data-prefix="${prefix}"><div class="daily-order auto-order"><b>${i+1}</b><small>AUTO</small></div><div class="daily-editor-body">${h}</div></article>`;
}
function dailyCard(t,i,total){return scopedToolForm(t,i)}

function defaultFamilyImageName(f){if(FI_B5)return 'b5-placeholder.svg';if(f==='Celestiq')return 'fit17-r915.svg';if(f==='Zephyr')return 'fit17-zephyr.svg';return ['Regera','Celestiq'].includes(f)?'fit17-regera-celestiq.svg':'fit17-29xx-family.svg'}
function familyImage(t){
  const f=String(t.codename||t.family||'Panamera');
  const custom=state.config?.toolPhotos?.[f];
  if(custom)return custom;
  if(FI_B5)return 'assets/b5-placeholder.svg';
  // Exact model-based photo defaults; individual tool photo still takes precedence.
  const model=String(t.model||'').trim().toUpperCase().replace(/\s+/g,'');
  const images={
    '2965':'fit17-2965.svg',
    '2915S2':'fit17-2915s2.svg',
    'R915':'fit17-r915.svg',
    '2950':'fit17-295x.svg',
    '295X':'fit17-295x.svg'
  };
  if(/^2965/.test(model))return 'assets/fit17-2965.svg';
  if(images[model])return 'assets/'+images[model];
  if(/^R915/.test(model))return 'assets/fit17-r915.svg';
  if(/^R900/.test(model))return 'assets/fit17-regera-celestiq.svg';
  if(/^295/.test(model))return 'assets/fit17-295x.svg';
  if(/^293[0-9A-Z]*$/.test(model))return 'assets/fit17-293x.svg';
  return 'assets/'+defaultFamilyImageName(f);
}
function individualToolPhoto(t){return String(t?.toolPhoto||'').trim()}
function normalizeConsolidatedRoute(){if(route.center==='update'){route.center='operations';if(!['tools','tool','daily'].includes(route.sub))route.sub='tools'}if(route.center==='operations'&&(!route.sub||(route.sub==='hybrid'&&!document.body.classList.contains('presentation-mode'))))route.sub='live'}
function cc42SetPageTitle(centerName){
  const quarter = document.getElementById('headerQuarter');
  const page = document.querySelector('#pageTitle .b1241-quarter-title');
  const operationsPages = {
    live: 'LIVE OPERATIONS', summary: 'QUARTER SUMMARY', tools: 'ALL TOOLS',
    hybrid: 'HYBRID PRESENTATION', daily: 'UPDATE COMMAND CENTER', archive: 'TOOL ARCHIVE',
  };
  if (quarter) quarter.textContent = state.quarter;
  if (!page) return;
  const sub = route.sub || 'live';
  let title = route.center === 'operations' ? operationsPages[sub] : SUB[route.center]?.find(([key]) => key === sub)?.[1];
  if(route.center==='operations'&&sub==='intelligenceEdit')title='UPDATE SYSTEM INTELLIGENCE';
  if (route.center === 'operations' && sub === 'tool') title = route.toolId === 'new' ? 'ADD TOOL' : `TOOL STATUS · ${route.toolId}`;
  page.textContent = customTitle(title || centerName);
  const appTitle=document.querySelector('.prototype-header-left>.header-section-title');
  if(appTitle)appTitle.textContent='FI COMMAND CENTER';
}
function isSingleToolVisualEditor(){return route.center==='operations'&&route.sub==='tool'&&route.toolId!=='new'&&!!(route.toolId||selected)}
function setTheme(){document.body.toggleAttribute('data-visual-tool-editor',isSingleToolVisualEditor());let [name,color,rgb]=THEMES[route.center]||THEMES.operations;
  const live=route.center==='operations'&&(!route.sub||route.sub==='live');
  const raiders=!live&&!document.body.classList.contains('presentation-mode');
  if(raiders){color='#bcbcbc';rgb='188,188,188'}
  document.body.toggleAttribute('data-raiders-center',raiders);
  document.body.dataset.center=route.center;document.body.dataset.sub=route.sub||'';document.documentElement.style.setProperty('--accent',color);document.documentElement.style.setProperty('--accent-rgb',rgb);cc42SetPageTitle(name);document.title=`${FI_SITE} FI Command Center V${VERSION}`;{let versionLabel=document.querySelector('#versionLabel');if(versionLabel)versionLabel.textContent=`V${VERSION}`;}let envLabel=document.querySelector('#environmentLabel');if(envLabel)envLabel.textContent=`DATA: ${state.environment==='SCENARIO TEST'?'SHARED SCENARIO TEST':String(state.environment||'PRODUCTION').toUpperCase()}`;window.B7Shared?.updateFooter?.(state.environment)}
function toolTypeName(tool){return String(tool.codename||tool.family||'').trim()||'Unknown'}
function toolTypeAnchor(name){return 'tool-family-'+encodeURIComponent(name.toLowerCase()).replace(/%/g,'_')}
function toolTypeFamiliesForCurrentView(){
  let q=toolViewQuarter(),visible=q==='ALL'?nonArchivedTools():toolsForQuarter(q);
  return [...new Set(visible.map(t=>toolTypeName(t).toUpperCase()))].sort((a,b)=>a.localeCompare(b));
}
function toolTypeMenu(){
  if(route.center!=='operations'||route.sub!=='tools'||mode!=='view')return'';
  let fams=toolTypeFamiliesForCurrentView();
  if(!fams.length)return'';
  return `<div class="tool-type-menu nav69-tool-type" data-tool-type-menu><button type="button" class="tool-type-menu-button" data-tool-type-toggle aria-haspopup="true" aria-expanded="false">TOOL TYPE <span class="tool-type-chevron">▼</span></button><div class="tool-type-dropdown" role="menu">${fams.map(f=>{let id=toolTypeAnchor(f);return `<button type="button" role="menuitem" data-tool-type-target="${esc(id)}">${esc(f).toUpperCase()}</button>`}).join('')}</div></div>`;
}
function positionToolTypeMenu(menu){let btn=menu?.querySelector('[data-tool-type-toggle]'),drop=menu?.querySelector('.tool-type-dropdown');if(!btn||!drop)return;let r=btn.getBoundingClientRect(),w=Math.max(190,Math.ceil(r.width));drop.style.setProperty('--tool-menu-left',Math.max(6,Math.min(window.innerWidth-w-6,r.left))+'px');drop.style.setProperty('--tool-menu-top',Math.min(window.innerHeight-40,r.bottom+1)+'px');drop.style.setProperty('--tool-menu-width',w+'px');}
function nav(){
  let centerChoices=[['operations','OPERATIONS CENTER','⚙'],['activity','ACTIVITY CENTER','✦'],['management','MANAGEMENT CENTER','▥'],['intelligence','INTELLIGENCE CENTER','◈'],['status','STATUS CENTER','⌁'],['priority','PRIORITY CENTER','★'],['archive','ARCHIVE CENTER','▤'],['admin','ADMINISTRATION CENTER','⚙'],['options','OPTIONS CENTER','☑'],['shipkit','SHIP KIT CENTER','▣'],['shipping','SHIPPING CENTER','▣'],['cycle','CYCLE TIME CENTER','◷'],['meeting','MEETING CENTER','☷'],['presentation','PRESENTATION MODE','▣']];
  let centerLabel=centerChoices.find(x=>x[0]===route.center)?.[1]||'OPERATIONS CENTER';
  let main=`<div class="b138-center-picker"><button type="button" class="b138-center-trigger" data-b138-toggle aria-haspopup="menu" aria-expanded="false">${esc(centerLabel)} <span aria-hidden="true">⌄</span></button><div class="b138-center-menu" role="menu" aria-label="Command Center centers" hidden>${centerChoices.map(x=>`<button type="button" role="menuitem" class="b138-center-option ${route.center===x[0]?'is-current':''}" data-b138-center="${esc(x[0])}"><span class="b138-center-icon" aria-hidden="true">${x[2]}</span><span>${esc(x[1])}</span></button>`).join('')}</div></div>`;
  document.querySelector('#b797CenterSlot').innerHTML=main;
  let html='';
  if(route.center==='activity'){html='<button data-b138-center="operations">LIVE OPERATIONS</button><button data-b138-center="management">MANAGEMENT CENTER</button>'}else if(route.center==='operations'){
    html+=`<button class="${route.sub==='live'?'active':''}" data-sub="live">LIVE OPERATIONS</button>`;
    if(route.sub!=='summary')html+='<button type="button" data-sub="summary">QUARTER SUMMARY</button>';
    if(route.sub==='summary')html+=summaryQuarters().map(q=>`<button class="quarter-nav ${route.sub==='summary'&&summaryViewQuarter()===q?'active':''} ${q===state.quarter?'current-quarter':''}" data-summary-quarter="${esc(q)}">${esc(q)} SUMMARY${q===state.quarter?' · ACTIVE':''}</button>`).join('');
    if(route.sub==="summary"||route.sub==="tools"||route.sub==="tool")html+=activeQuarters().map(q=>`<button class="quarter-nav ${(route.sub==='tools'||route.sub==='tool')&&toolViewQuarter()===q?'active':''} ${q===state.quarter?'current-quarter':''}" data-tool-quarter="${esc(q)}">${esc(q)} TOOLS${q===state.quarter?' · ACTIVE':''}</button>`).join('');
  }else if(route.center==='shipping'||route.center==='cycle'){
    let qs=lifecycleQuarters(),selected=centerQuarter(route.center),label=route.center==='shipping'?'SHIPPING':'CYCLE TIME';
    html=qs.map(q=>`<button class="quarter-nav ${selected===q?'active':''} ${q===state.quarter?'current-quarter':''}" data-center-quarter="${esc(route.center)}" data-quarter="${esc(q)}">${esc(q)} ${label}${q===state.quarter?' · ACTIVE':''}</button>`).join('');
  }else{
    let ss=SUB[route.center]||[];
    html=ss.map(x=>`<button class="${route.sub===x[0]?'active':''}" data-sub="${x[0]}">${x[1]}</button>`).join('');
  }
  document.querySelector('#subnav').innerHTML=html;
  // Other pages use a tab count matching their actual navigation items.
  // Deliberately do not modify the working Live Operations navigation.
  if(!(route.center==='operations'&&route.sub==='live')){
    const tabs=document.querySelector('#subnav');
    tabs.style.setProperty('--b7-other-tab-count',String(Math.max(1,tabs.children.length)));
  }
}
/* V13.0.8: custom Raiders center selector; no native OS-white popup. */
function b138CloseMenu(){const m=document.querySelector('.b138-center-menu'),b=document.querySelector('.b138-center-trigger');if(m)m.hidden=true;if(b)b.setAttribute('aria-expanded','false');}
document.addEventListener('click',e=>{
 const toggle=e.target.closest('[data-b138-toggle]');
 if(toggle){e.preventDefault();e.stopImmediatePropagation();const menu=toggle.parentElement.querySelector('.b138-center-menu');const opening=menu.hidden;b138CloseMenu();menu.hidden=!opening;toggle.setAttribute('aria-expanded',String(opening));if(opening)menu.querySelector('.is-current')?.focus();return;}
 const choice=e.target.closest('[data-b138-center]');
 if(choice){e.preventDefault();e.stopImmediatePropagation();const center=choice.dataset.b138Center;b138CloseMenu();if(center==='management'){document.getElementById('management44').click();return}if(center==='presentation'){document.getElementById('footerPresentationButton')?.click();return;}if(center==='update'){go('operations','daily');return;}go(center);return;}
 if(!e.target.closest('.b138-center-picker'))b138CloseMenu();
},{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape')b138CloseMenu();if(e.key==='ArrowDown'&&document.activeElement?.matches('.b138-center-trigger')){e.preventDefault();document.activeElement.click();}});
document.addEventListener('change',e=>{if(e.target?.id==='b796-center-select')go(e.target.value);});
function openIssueCount(){let manual=state.actions.filter(a=>a.status!=='Complete').length,escalated=state.tools.reduce((n,t)=>n+t.ncs.filter(x=>String(x.state||x.status||'').toLowerCase()==='escalated').length,0),e=commandCenterEngine(),auto=e.critical.length+e.attention.length;return manual+escalated+auto}
function quarterCloseBrain(){let cfg=state.config?.brain||{},q=state.quarter,qt=quarterTimeProgress(q),a=activeTools(q),left=a.filter(t=>fiSummaryStatus(t)!=='Shipped'),limit=Math.max(1,Number(cfg.listUtidsAt)||5),ids=left.length&&left.length<=limit?left.map(t=>t.id):[],carry=carryoverTools(),msg='',level='normal',label='READY';if(carry.length&&cfg.carryoverEscalation!==false){let ids2=carry.slice(0,limit).map(t=>t.id);level='critical';label='CARRYOVER';msg=`${q} ACTIVE · ${carry.length} PRIOR-QUARTER CARRYOVER TOOL${carry.length===1?'':'S'} · SHIP ASAP${ids2.length?' · '+ids2.join(' · '):''}`;return{level,label,msg,tools:carry}}if(qt.finalDay){level=left.length?'critical':'complete';label='FINAL DAY';msg=left.length?`LAST DAY OF ${q} · ${left.length} TOOL${left.length===1?'':'S'} STILL NEED${left.length===1?'S':''} TO SHIP${ids.length?' · '+ids.join(' · '):''}`:`LAST DAY OF ${q} · ALL ${a.length} TOOLS SHIPPED`;return{level,label,msg,tools:left}}if(!qt.notStarted&&!qt.ended&&qt.remaining<=Number(cfg.awarenessDays||15)){level=qt.remaining<=Number(cfg.criticalDays||2)?'critical':qt.remaining<=Number(cfg.urgentDays||5)?'critical':qt.remaining<=Number(cfg.attentionDays||10)?'attention':'normal';label=qt.remaining<=Number(cfg.urgentDays||5)?'QUARTER CLOSE URGENT':'QUARTER CLOSE';msg=`${q} QUARTER CLOSE · ${qt.remaining} DAY${qt.remaining===1?'':'S'} LEFT · ${left.length} TOOL${left.length===1?'':'S'} STILL NEED TO SHIP${ids.length?' · '+ids.join(' · '):''}`;return{level,label,msg,tools:left}}return{level,label,msg:'',tools:[]}}
function actionsFor(){if(route.center==='activity')return [['LIVE OPERATIONS','optLive']];if(['options','shipkit'].includes(route.center))return [['LIVE OPERATIONS','optLive'],['SCREENSHOT','shot']];let a=[];const shot=['SCREENSHOT','shot'];if(mode==='edit'){let saveLabel=(route.center==='operations'&&['daily','intelligenceEdit'].includes(route.sub))?'SAVE UPDATES':'SAVE CHANGES';a.push(['CANCEL','cancel'],[saveLabel,'save','save']);if(route.center==='operations'&&route.sub==='tool'&&selected)a.push(['ARCHIVE TOOL','archiveTool','danger'],['DELETE TOOL','deleteTool','danger']);a.push(shot);return a}if(mode==='create'){a.push(['CANCEL','cancel'],[route.center==='operations'?'SAVE TOOL':'CREATE','save','save'],shot);return a}if(mode==='morningMeeting'){a.push(['CANCEL','cancel'],['SAVE MEETING','save','save'],['COMPLETE MEETING','completeMorning','primary'],shot);return a}if(mode==='meeting'){a.push(['CANCEL','cancel'],['SAVE MEETING','save','save'],['END MEETING','endMeeting','primary'],shot);return a}
 if(route.center==='operations'){if(route.sub==='tools')a.push(['VERIFY TOOLS','verifyTools','primary']);if(route.sub==='live'||route.sub==='tools')a.push(['UPDATE COMMAND CENTER','updateAll','primary']);if(route.sub==='tools')a.push(['ADD TOOL','addTool','primary']);if(route.sub==='archive')a.push(['ADD TOOL TO ARCHIVE','archiveAdd','primary']);if(route.sub==='summary')a.push(['QUARTER SUMMARY REPORT','quarterReport','primary']);if(route.sub!=='live')a.push(shot)}
 else if(route.center==='shipping'){a.push(['EDIT SHIPPING','edit','primary'],shot)}
 else if(route.center==='priority'){a.push(['EDIT PRIORITIES','edit','primary'],shot)}
 else if(route.center==='status'){if(route.sub==='weekday'||route.sub==='weekend'){let mt=route.sub==='weekend'?'Weekend Morning Meeting':'Weekday Morning Meeting';a.push(['UPDATE MORNING STATUS','edit','primary'],[findMorningDraft(mt)?'RESUME MORNING MEETING':'START MORNING MEETING','startMorning','primary'])}a.push(shot)}
 else if(route.center==='meeting'){a.push(['START MEETING','startMeeting','primary'],shot)}
 else if(route.center==='action'){a.push(['ADD ACTION','createAction','primary'],shot)}
 else if(route.center==='reference'){a.push(['ADD REFERENCE','createReference','primary'],shot)}
 else if(route.center==='archive'){if(route.sub==='tools')a.push(['ADD TOOL TO ARCHIVE','archiveAdd','primary']);a.push(shot)}
 else a.push(shot);return a}
function actionButtonHtml(x){
  let act=x[1],cls=x[2]||'';
  let nav69=(route.center==='operations'&&mode==='view'&&['verifyTools','updateAll','addTool','shot'].includes(act))?` data-nav69-action="${act}"`:'';
  let onclick='';
  if(!nav69){
    if(act==='addTool')onclick=` onclick="event.stopPropagation();window.B7Core.addTool();return false"`;
    else if(act==='save'&&route.center==='operations'&&['tool','intelligenceEdit'].includes(route.sub))onclick=` onclick="event.stopPropagation();window.B7Core.saveTool();return false"`;
    else if(act==='cancel'&&route.center==='operations'&&['tool','intelligenceEdit'].includes(route.sub))onclick=` onclick="event.stopPropagation();window.B7Core.cancelTool();return false"`;
  }
  return `<button type="button" data-act="${act}" class="${cls}"${nav69}${onclick}>${x[0]}</button>`;
}
function renderActions(){
  let host=document.querySelector('#pageActions');
  let normal=actionsFor().map(actionButtonHtml).join('');
  if(route.center==='operations'&&route.sub==='tools'&&mode==='view'){
    let fams=toolTypeFamiliesForCurrentView();
    let toolMenu=fams.length?`<div class="tool-type-menu nav69-tool-type nav767-tool-type" data-tool-type-menu><button type="button" class="tool-type-menu-button" data-tool-type-toggle aria-haspopup="true" aria-expanded="false">TOOL TYPE <span class="tool-type-chevron">▼</span></button><div class="tool-type-dropdown" role="menu">${fams.map(f=>{let id=toolTypeAnchor(f);return `<button type="button" role="menuitem" data-tool-type-target="${esc(id)}">${esc(f).toUpperCase()}</button>`}).join('')}</div></div>`:'';
    host.innerHTML=`${toolMenu}<button type="button" class="nav70-action" onclick="return window.B7Nav70.action(event,'verifyTools')">VERIFY TOOLS</button><button type="button" class="primary nav70-action" onclick="return window.B7Nav70.action(event,'updateAll')">UPDATE COMMAND CENTER</button><button type="button" class="primary nav70-action" onclick="return window.B7Nav70.action(event,'addTool')">ADD TOOL</button><button type="button" class="nav70-action" onclick="return window.B7Nav70.action(event,'shot')">SCREENSHOT</button>`;
    return;
  }
  if(route.center==='operations'&&route.sub==='live'&&mode==='view'){
    let n=carouselTools().length;
    if(document.body.classList.contains('presentation-mode')){host.innerHTML='';return}
    host.innerHTML=`<div class="nav69-live-controls v1002-tool-carousel"><div class="nav69-control-group"><button type="button" class="nav69-mini" data-carousel="prev" ${n?'':'disabled'} aria-label="Previous tool">◀</button><button type="button" class="nav69-pause compact-carousel-pause" data-carousel="${livePaused?'play':'pause'}" ${n?'':'disabled'}><b>TOOL ${n?liveIndex+1:0} OF ${n}</b><small>${livePaused?'PLAY':'PAUSE'}</small></button><button type="button" class="nav69-mini" data-carousel="next" ${n?'':'disabled'} aria-label="Next tool">▶</button></div></div><div class="nav69-live-actions"><button type="button" class="primary nav70-action" onclick="return window.B7Nav70.action(event,'updateAll')">UPDATE COMMAND CENTER</button></div>`;
    return;
  }
  host.innerHTML=normal;
}
function quarterReportDocument(quarter, tools, stamp, dateKey, baseUrl){
  const value = input => esc(String(input ?? '').trim() || 'Not recorded');
  const statusNames = {'Waiting':'NOT IN FI','Not in FI':'NOT IN FI','In FI':'IN FI','Packing':'PACKING','Shipped':'SHIPPED'};
  const headings = ['NOT IN FI','IN FI','PACKING','SHIPPED'];
  const counts = Object.fromEntries(headings.map(heading=>[heading,0]));
  const ordered = [...tools].sort((a,b)=>toolTypeName(a).localeCompare(toolTypeName(b)) || String(a.alias||a.id).localeCompare(String(b.alias||b.id),undefined,{numeric:true}) || String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));
  const section = (heading,content)=>`<section class="detail"><h3>${heading}</h3>${content}</section>`;
  const list = (items,empty)=>items.length?`<ul>${items.map(item=>`<li>${value(item)}</li>`).join('')}</ul>`:`<p>${value(empty)}</p>`;
  const rows = [];
  const pages = ordered.map((tool,index)=>{
    const status = fiSummaryStatus(tool);
    const phase = statusNames[status] || String(status).toUpperCase();
    if(Object.hasOwn(counts,phase))counts[phase]++;
    const family = toolTypeName(tool), alias = String(tool.alias||'').trim()||tool.id;
    const shipped = status==='Shipped', outlook = toolShipOutlook(tool);
    const rank = priorityBadgeInfo(tool).rank;
    const packingStart = packingWindow(tool)?.start;
    const details = [
      ['Model',tool.model],['Priority',rank?'#'+rank:(shipped?'Complete':'Unranked')],
      ['Ship date',fmtDate(tool.shipDate)],['Packing start',packingStart?fmtDate(localDateISO(packingStart)):''],
      ['Customer',tool.customer]
    ];
    const notes = String(tool.notes||'').trim();
    const open = (tool.ncs||[]).filter(n=>!['closed','complete','completed','resolved'].includes(String(n.state||n.status||'open').toLowerCase()));
    const photo = individualToolPhoto(tool)||familyImage(tool);
    const image = photo?new URL(photo,baseUrl).href:'';
    rows.push(`<tr><td>${value(family)}</td><td><a href="#tool-${index+1}">${value(alias)}</a> / ${value(tool.id)}</td><td>${value(phase)}</td><td>${index+1}</td></tr>`);
    return `<article class="sheet tool" id="tool-${index+1}">
      <header>${FI_SITE} FI COMMAND CENTER / ${value(quarter)} / TOOL ${index+1} OF ${ordered.length}</header>
      <h2>${value(alias)}</h2><p class="identity">${value(family)} / ${value(tool.id)}</p>
      <div class="tool-card">
        <div class="photo">${image?`<img src="${esc(image)}" alt="${value(family)} tool photo">`:'Photo unavailable'}</div>
        <div><strong class="phase ${esc(outlook.level)}">${value(phase)} / ${value(outlook.label)}</strong>
          <dl>${details.map(([key,data])=>`<dt>${key}</dt><dd>${value(data)}</dd>`).join('')}</dl></div>
      </div>
      <div class="meters"><b>FI ${fiProgress(tool)}%</b><b>MICRO SCHEDULE ${microProgress(tool)}%</b><b>PACKING ${shipped?100:shippingProgress(tool)}%</b></div>
      ${section('Latest system status',`<p>${value(tool.latestStatus)}</p>`)}
      ${section('Open NCs / escalations',list(open.map(n=>[n.id,n.state||n.status,n.description||n.title].filter(Boolean).join(' · ')),'No open NCs recorded.'))}
      ${section('Next milestone and ship outlook',`<p><strong>${value(shipped?outlook.label:outlook.headline)}</strong> · ${value(outlook.reason)}</p>${shipped?'':list(nextSystemTasksRows(tool).map(task=>task.text),'No next tasks recorded.')}`)}
      ${section('Packing and shipping',list(shippingKeys(tool).map(([key,name])=>`${name}: ${tool.shipping?.completed?.[key]?'Complete':shipped?'Completion not recorded':'Pending'}`),'No milestones recorded.'))}
      ${notes?section('Lead notes',`<p>${value(notes)}</p>`):''}
      <footer>As of ${value(stamp)}</footer>
    </article>`;
  });
  const title=`${quarter}-Tool-Status-${dateKey}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
  <style>
  :root{font-family:Arial,sans-serif;color:#161b22;background:#e8ebee}
  *{box-sizing:border-box}body{margin:0}a{color:#005873}h1,h2,h3,p,dl,ul{margin:0}
  .controls{position:sticky;top:0;background:#161b22;color:white;padding:12px;text-align:center;z-index:1}
  .controls button{font:inherit;font-weight:bold;padding:8px 14px;margin:0 5px;cursor:pointer}
  .sheet{max-width:8.5in;min-height:10in;margin:16px auto;padding:.55in;background:white;overflow-wrap:anywhere}
  header,footer{font-size:10px;font-weight:bold;color:#485563;padding:10px 0;border-bottom:1px solid #b7c2cb}
  footer{margin-top:20px;border-bottom:0;border-top:1px solid #b7c2cb}
  .cover h1{font-size:44px;max-width:570px;margin:32px 0 12px}.quarter{display:block;color:#005873;font-size:52px;margin-bottom:8px}
  .asof,.identity{color:#43515d;margin:0 0 18px}
  .counts{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin:30px 0 22px}
  .stat,.meters,thead{background:#e9edf0}.stat{padding:10px}.stat span{display:block;font-size:10px;font-weight:bold}.stat b{display:block;font-size:25px;margin-top:6px}
  h2{font-size:32px;margin:14px 0 6px}table{width:100%;border-collapse:collapse;margin-top:20px}thead{display:table-header-group}
  th,td{text-align:left;padding:10px 7px;border-bottom:1px solid #dce2e6}th{font-size:10px}td{font-size:12px}tr{break-inside:avoid}
  .tool-card{display:grid;grid-template-columns:42% 1fr;gap:15px;padding:10px;background:#e9edf0;break-inside:avoid}
  .photo{height:145px;background:#000;color:white;display:grid;place-items:center}.photo img{width:100%;height:100%;object-fit:contain;min-height:0}
  .phase{font-size:14px;color:#005873}.phase.shipped{color:#63358b}.phase.risk,.phase.critical{color:#8e4e09}
  dl{display:grid;grid-template-columns:6.5em 1fr;gap:5px;font-size:12px;margin-top:10px}dt{font-weight:bold}dd{margin:0}
  .meters{display:flex;flex-wrap:wrap;gap:10px 24px;margin:12px 0;padding:10px;font-size:12px}
  .detail{border-top:1px solid #cfd6dc;padding:9px 0;font-size:12px;line-height:1.45}
  .detail h3{font-size:13px;margin-bottom:4px;break-after:avoid}.detail p,.detail li{white-space:pre-wrap}.detail ul{padding-left:18px}
  @page{size:letter;margin:.55in}
  @media print{html,body{background:white} .controls{display:none}.sheet{max-width:none;min-height:0;margin:0;padding:0;break-before:page;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet:first-of-type{break-before:auto}}
  @media screen and (max-width:560px){.sheet{padding:20px}.tool-card{grid-template-columns:1fr}.counts{grid-template-columns:repeat(auto-fit,minmax(70px,1fr))}}
  </style></head><body><div class="controls"><button id="print-report" type="button">Print / Save as PDF</button></div>
  <article class="sheet cover"><header>${FI_SITE} FI COMMAND CENTER / QUARTER REPORT</header><h1><span class="quarter">${value(quarter)}</span>Quarter Tool Status Report</h1>
  <p class="asof">As of ${value(stamp)}</p><div class="counts">${[['TOTAL',ordered.length],...Object.entries(counts)].map(([key,count])=>`<div class="stat"><span>${key}</span><b>${count}</b></div>`).join('')}</div>
  <p>Selected-quarter tool status, including shipped systems.</p></article>
  <article class="sheet"><header>${FI_SITE} FI COMMAND CENTER / ${value(quarter)}</header><h2>Contents</h2>
  ${rows.length?`<table><thead><tr><th>TOOL TYPE</th><th>ALIAS / UTID</th><th>STATUS</th><th>SECTION</th></tr></thead><tbody>${rows.join('')}</tbody></table>`:'<p>No tools are recorded for this quarter.</p>'}</article>
  ${pages.join('')}</body></html>`;
}

function openQuarterReport(){
  const quarter = route.sub==='summary'?summaryViewQuarter():state.quarter;
  const now = new Date();
  const stamp = new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeStyle:'short'}).format(now);
  const dateKey = localDateISO(now);
  const preview = window.open('','_blank');
  if(!preview){
    toast('ALLOW POP-UPS FOR THE COMMAND CENTER TO OPEN THE QUARTER REPORT.');
    return;
  }
  try{
    preview.opener=null;
    const html = quarterReportDocument(quarter,summaryTools(quarter),stamp,dateKey,document.baseURI);
    preview.document.open();
    preview.document.write(html);
    preview.document.close();
    const button=preview.document.querySelector('#print-report');
    const photos=[...preview.document.images];
    button.disabled=true;
    button.addEventListener('click',()=>preview.print());
    Promise.allSettled(photos.map(img=>img.decode())).then(()=>{button.disabled=false;});
  }catch(error){
    preview.close();
    console.error('Quarter report generation failed',error);
    toast('QUARTER REPORT COULD NOT BE GENERATED.');
  }
}
document.addEventListener('click',event=>{
  if(!event.target.closest('#pageActions button[data-act="quarterReport"]'))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  openQuarterReport();
},true);


function shell(){normalizeConsolidatedRoute();setTheme();document.body.dataset.build=BUILD;nav();renderActions();balancePageNavigation();
 document.getElementById('adminButton')?.setAttribute('aria-pressed',String(route.center==='admin'));
 document.querySelectorAll('#mainNav button.active,#mainNav .is-current').forEach(b=>b.setAttribute('aria-current','page'))}
function fitSingleLineText(el,minPx=7,maxPx=27){
  if(!el)return;
  el.style.fontSize=maxPx+'px';
  let px=maxPx, guard=60;
  while(px>minPx && el.scrollWidth>el.clientWidth && guard--){px-=.5;el.style.fontSize=px+'px'}
}
// All visible top-row controls share a single flexible width budget.
function cc148NavSizing(label,arrow=false){
  const words=String(label||'').trim().split(/\s+/).filter(Boolean);
  const length=words.join(' ').length,longest=Math.max(1,...words.map(w=>w.length));
  return arrow?{weight:34,min:32}:{weight:Math.max(48,18+length*6.3),min:Math.min(160,Math.max(48,16+longest*6.7))};
}
function balancePageNavigation(){
  const bar=document.getElementById('mainNav');
  if(!bar)return;
  bar.classList.add('cc148-dynamic-nav');
  const items=bar.querySelectorAll('#b797CenterSlot,#subnav>button,#pageActions>button,#pageActions>.tool-type-menu,#pageActions .nav69-control-group>button,#pageActions .nav69-live-actions>button');
  items.forEach(item=>{
    const trigger=item.matches('#b797CenterSlot,.tool-type-menu')?item.querySelector('button'):item;
    const arrow=trigger?.matches('.nav69-mini');
    const {weight,min}=cc148NavSizing(trigger?.textContent,arrow);
    item.classList.add('cc148-flex-item');
    item.style.setProperty('--cc148-weight',String(weight));
    item.style.setProperty('--cc148-min',min+'px');
  });
}
function fitHeaderGeometry(){
  if(document.body.classList.contains('presentation-mode')||document.body.classList.contains('screenshot-mode'))return;
  /* V14.0.90: b7-header-fit measures the title span with logo width excluded. */
}
let toolEditorSectionKey='system-intelligence',adminSectionKey='system';
function showWorkspace32(body,nav,key,kind){
 const data=kind+'Section';
 const buttons=[...nav.querySelectorAll('button')];
 const items=[...body.querySelectorAll('[data-'+kind+'-section]')];
 if(!items.some(el=>el.dataset[data]===key))return false;
 for(const el of items){
  const visible=el.dataset[data]===key;
  el.hidden=!visible;
  if(!visible)el.style.setProperty('display','none','important');
  else if(el.style.getPropertyValue('display')==='none')el.style.removeProperty('display');
 }
 for(const b of buttons){
  const active=b.dataset[data+'Button']===key;
  b.classList.toggle('active',active);
  if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 body.scrollTop=0;
 return true
}
function stepMenu32(event){
 const delta={ArrowUp:-1,ArrowDown:1,Home:0,End:0};
 if(!Object.hasOwn(delta,event.key)||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 const button=event.target.closest?.('[data-admin-section-button],[data-editor-section-button],button[data-daily-section]');
 if(!button)return;
 const host=button.closest('.section-workspace-nav');
 if(!host)return;
 const peers=[...host.querySelectorAll('[data-admin-section-button],[data-editor-section-button],button[data-daily-section]')].filter(b=>!b.disabled&&!b.hidden);
 const index=peers.indexOf(button);
 if(index<0)return;
 event.preventDefault();event.stopPropagation();
 const target=event.key==='Home'?0:event.key==='End'?peers.length-1:(index+delta[event.key]+peers.length)%peers.length;
 peers[target].focus()
}
document.addEventListener('keydown',stepMenu32,true);
document.addEventListener('click',event=>{
 const cell=event.target.closest?.('#commandCenterFooter .footer-admin,#commandCenterFooter .footer-presentation');
 if(cell&&!event.target.closest('button'))cell.querySelector('button')?.click()
});

function adminKey32(panel){
 const keys={'b7-admin-mode':'system','b7-admin-quarter':'quarter','b7-admin-cycle':'quarter','b7-admin-brain':'rules','b7-admin-mystery':'mystery','b7-admin-photos':'photos','b7-admin-integrity':'diagnostics','b7-admin-customize':'customize','b7-admin-presentation':'presentation','b7-admin-equipment':'equipment','cc187-admin-light':'lighting',master11:'catalogs',theme157:'themes',badgePanel32:'badges'};
 return keys[panel.id]||(panel.classList.contains('b7-admin-index')?'directory':'other')
}
function statusHistory32(t){
 const rows=(state.statusRecords||[]).flatMap(record=>{
  const tool=Array.isArray(record.tools)&&record.tools.find(entry=>String(entry.id)===String(t.id));
  return tool?[{tool,record}]:[]
 }).sort((a,b)=>String(b.record.savedAt||b.record.date||'').localeCompare(String(a.record.savedAt||a.record.date||'')));
 const entry=(x,label)=>`<article><h3>${esc(label)}</h3><p>${esc(x.latestStatus||'No status entered.')}</p>${(x.ncs||[]).filter(n=>n.state!=='Closed').map(n=>`<p>${esc(n.id)} · ${esc(n.description||'')}${n.poa?' — '+esc(n.poa):''}</p>`).join('')}</article>`;
 const stamp=at=>Number.isFinite(Date.parse(at))?new Date(at).toLocaleString('en-US'):'';
 return `<div class="review32"><h2>${esc(t.id)} · STATUS HISTORY</h2><button type="button" class="btn" id="statusEdit32">EDIT LATEST STATUS</button><button class="btn" id="center35">Status Center</button>
 ${entry(t,['CURRENT',stamp(t.statusStamp11?.at),t.statusStamp11?.by].filter(Boolean).join(' · '))}
 <h3>SAVED STATUS REPORTS · ${rows.length}</h3>${rows.map(({tool,record})=>entry(tool,[record.kind,stamp(record.savedAt)||record.date,tool.statusStamp11?.by].filter(Boolean).join(' · '))).join('')||'<p>No saved status reports for this tool.</p>'}</div>`
}
function openReadout32(id,photo){
 const t=state.tools.find(item=>String(item.id)===String(id));
 if(!t)return;
 if(!photo){
  modal(statusHistory32(t));
  document.getElementById('center35').onclick=()=>{closeModal();if(document.body.classList.contains('presentation-mode'))exitPresentation();go('status','weekday')};
  document.getElementById('statusEdit32').onclick=()=>{closeModal();quickCardFieldModal(id,'latestStatus')};
  return
 }
 modal(`<div class="photo32"><h2>${esc([t.id,t.model,t.codename].filter(Boolean).join(' · '))}</h2>
 <img src="${esc(individualToolPhoto(t)||familyImage(t))}" alt="${esc(t.codename||t.id)}">
 <div class="modal-actions"><button class="btn" id="editTool32">EDIT TOOL</button><button class="btn" id="check32">FI CHECKLIST</button><button class="btn" id="badges32">TOOL BADGES</button></div></div>`);
 for(const [key,fn] of [['editTool32',openTool],['check32',fiChecklistModal],['badges32',leadTaskModal]]){
  document.getElementById(key).onclick=()=>{closeModal();fn(id)}
 }
}
function handoffTiming32(date,done,shipped){
 if(done||shipped||!date)return '';
 const now=today();
 return date===now?'DUE TODAY':date<now?'OVERDUE':''
}


function enhanceSectionWorkspaces(){
  if(route.center==='operations'&&route.sub==='tool'&&!isSingleToolVisualEditor()){
    const editor=document.querySelector('#app .tool-editor'); if(editor&&!editor.dataset.sectionNavReady){
      const sections=[...editor.querySelectorAll(':scope > .subsection')];
      if(sections.length){
        const classify=h=>{h=(h||'').toUpperCase();if(h==='SYSTEM INTELLIGENCE')return'system-intelligence';if(h.includes('KEY PROCESS')||h.includes('INDICATOR'))return'badges';if(h.includes('TOOL INFORMATION')||h.includes('PHOTO')||h.includes('NEXT SYSTEM'))return'tool-info';if(h.includes('WAFER'))return'wafers';if(h.includes('FI TEST')||h.includes('KEY PROCESS')||h.includes('CHECKLIST'))return'fi';if(h.includes('LEAD')||h.includes('ADMIN'))return'lead';if(h.includes('CYCLE'))return'cycle';if(h.includes('SHIPPING')||h.includes('PACKING'))return'shipping';if(h.includes('CUSTOMER SOURCE'))return'source';if(h.includes('STR'))return'str';return'other'};
        sections.forEach(x=>x.dataset.editorSection=classify(x.querySelector('h3')?.textContent));
        const badgeSection=sections.find(x=>x.dataset.editorSection==='badges');
        if(badgeSection&&!badgeSection.querySelector('.v1222-badge-preview')){const preview=document.createElement('div');preview.className='v1222-badge-preview';preview.innerHTML=`<h4>LIVE TOOL BADGES · ${esc((draft||{}).id||'NEW TOOL')}</h4><div class="c11-badges v1222-badge-grid">${canonicalToolBadges(draft||{})}</div><p class="helper">Edit the badge states using the original controls below. Changes are saved with SAVE UPDATES.</p>`;badgeSection.querySelector('h3')?.after(preview);}

        const defs=[['system-intelligence','SYSTEM INTELLIGENCE'],['tool-info','TOOL INFO'],['fi','FI PROGRESS'],['lead','LEAD / ADMIN'],['cycle','CYCLE TIME'],['shipping','SHIPPING'],['source','CUSTOMER SOURCE'],['str','STR'],['wafers','SYSTEM WAFERS'],['badges','TOOL BADGES'],['other','OTHER']].filter(([k])=>sections.some(x=>x.dataset.editorSection===k));
        if(!defs.some(x=>x[0]===toolEditorSectionKey))toolEditorSectionKey=defs[0]?.[0]||'system-intelligence';
        const head=editor.querySelector(':scope > .panel-head'); const shell=document.createElement('div');shell.className='section-workspace tool-section-workspace';
        const nav=document.createElement('aside');nav.className='section-workspace-nav';nav.innerHTML=defs.map(([k,l])=>`<button type="button" data-editor-section-button="${k}" class="${k===toolEditorSectionKey?'active':''}">${l}</button>`).join('');
        const body=document.createElement('div');body.className='section-workspace-body';sections.forEach(x=>body.appendChild(x));shell.append(nav,body);head.after(shell);editor.dataset.sectionNavReady='1';
        const show=k=>{if(showWorkspace32(body,nav,k,'editor'))toolEditorSectionKey=k};show(toolEditorSectionKey);
        nav.addEventListener('click',e=>{const b=e.target.closest('[data-editor-section-button]');if(b)show(b.dataset.editorSectionButton)});
      }
    }
  }
  if(route.center==='admin'&&route.sub!=='audit'){
    const panels=[...document.querySelectorAll('#app > section.panel')]; if(panels.length&&!document.querySelector('#app>.admin-section-workspace')){
      const keyFor=adminKey32;
      panels.forEach((x,i)=>x.dataset.adminSection=keyFor(x,i));const defs=[['system',FI_B5?'B5 SETUP':'SYSTEM / DATA'],['quarter','QUARTER / CYCLE'],['rules','BRAIN / RULES'],['mystery','MYSTERY BOXES'],['catalogs','MASTER CATALOGS'],['themes','TEAM THEME'],['presentation','ROTATION / PRESENTATION'],['equipment','EQUIPMENT TRACKING'],['badges','TOOL BADGES'],['lighting','SIGNAL TOWER LIGHTING'],['photos','TOOL PHOTOS'],['diagnostics','DIAGNOSTICS'],['customize','CUSTOMIZE'],['directory','DIRECTORY'],['other','OTHER']].filter(([k])=>panels.some(x=>x.dataset.adminSection===k));if(!defs.some(x=>x[0]===adminSectionKey))adminSectionKey=defs[0]?.[0]||'system';
      const shell=document.createElement('div');shell.className='admin-section-workspace section-workspace';const nav=document.createElement('aside');nav.className='section-workspace-nav';nav.innerHTML=defs.map(([k,l])=>`<button type="button" data-admin-section-button="${k}" class="${k===adminSectionKey?'active':''}">${l}</button>`).join('');const body=document.createElement('div');body.className='section-workspace-body';panels.forEach(x=>body.appendChild(x));shell.append(nav,body);document.querySelector('#app').appendChild(shell);
      nav.setAttribute('aria-label','Administration sections');
      const show=k=>{if(showWorkspace32(body,nav,k,'admin'))adminSectionKey=k};show(adminSectionKey);
      nav.addEventListener('click',e=>{const b=e.target.closest('[data-admin-section-button]');if(b){show(b.dataset.adminSectionButton);window.B7LightingSettings?.refresh();if(b.dataset.adminSectionButton==='lighting')window.B7LightingSettings?.previewAdmin()}});
      body.addEventListener('click', event=>{
        const link=event.target.closest('.b7-admin-index-grid a[href^="#"]');
        if(!link)return;
        const panel=document.getElementById(link.hash.slice(1));
        if(!panel?.dataset.adminSection)return;
        event.preventDefault();
        show(panel.dataset.adminSection);
        if(panel.dataset.adminSection==='lighting'){window.B7LightingSettings?.refresh();window.B7LightingSettings?.previewAdmin()}
        const heading=panel.querySelector('h2')||panel;
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
        panel.scrollIntoView({block:'nearest'});
      });
    }
  }
}
// V11.8: one in-place multi-tool workspace; all forms remain mounted for save/capture.
let dailyWorkspaceToolId='',dailyWorkspaceSection='visual';
// This editor consumes the existing scoped form controls. The card never
// receives normal production quick-edit attributes or save handlers.
function dailyVisualDraft(card){
 if(!card)return null;
 const original=isSingleToolVisualEditor()&&draft&&selected===card.dataset.daily?draft:state.tools.find(t=>t.id===card.dataset.daily);
 if(!original)return null;
 const preview=clone(original);
 collectScopedToolForm(preview,card,card.dataset.prefix);
 if(Object.prototype.hasOwnProperty.call(card,'visualPhotoDraft'))preview.toolPhoto=card.visualPhotoDraft;
 return preview;
}
function dailyVisualTargets(template){
 template.querySelectorAll('.cc59-badges').forEach(el=>el.classList.remove('viewACTIVE','viewPENDING','viewCOMPLETED'));
 template.querySelectorAll('.explain26').forEach(el=>el.remove());
 template.querySelectorAll('.badges14 .filter26').forEach(el=>el.textContent='EDIT BADGES');
 const mark=(selector,section,field='')=>template.querySelectorAll(selector).forEach(el=>{
   el.dataset.visualEditSection=section;if(field)el.dataset.visualEditField=field;
 });
 // Entire cards are actionable; specific inputs take precedence over their parent.
 mark('.meter14,.signal154,.live-signal-tower,.c11-status-card.ship,.live-unified-intelligence,.live-packing-card','system-intelligence');
 mark('.cc58-information','tool-info');
 mark('.cc59-badges','badges');
 mark('[data-group27]','badges');mark('[data-equipment-open]','badges');
 mark('[data-opt-open]','options');mark('[data-kit-open]','shipkit');
 mark('.cc44-daily-status','fi','latest');
 mark('.c11-column>.c11-bottom-card','fi','notes');
 mark('.live-fi-comparison','system-intelligence');
 mark('.cycle154,.live-metric-card','tool-info','fi-handoff');
 mark('[data-quick-field="currentLeadTask"]','fi','leadtask');
 mark('[data-quick-field="currentChecklist"]','system-intelligence','check');
 mark('[data-quick-field="microSchedule"]','system-intelligence','micro');
 mark('[data-quick-field="toolStatus"]','system-intelligence','status');
 mark('[data-quick-field="shipDate"]','system-intelligence','ship');
 mark('[data-quick-field="sourceWorkflow"]','workflow','source-required');
 mark('[data-quick-field="strWorkflow"]','workflow','str-required');
 mark('[data-quick-field="latestStatus"]','fi','latest');
 mark('[data-quick-field="leadNotes"]','fi','notes');
 mark('[data-direct-identity="toolType"]','system-intelligence','code');
 mark('[data-direct-identity="utid"]','tool-info','id');
 mark('[data-direct-identity="model"]','tool-info','model');
 mark('[data-direct-identity="customer"]','tool-info','customer');
 mark('[data-direct-identity="salesOrder"]','tool-info','so');
 mark('[data-direct-indicator="driver"]','tool-info','driver');
 mark('[data-direct-indicator="reduced"]','tool-info','process-mode');
 mark('.b133-alias-badge,.alias1510','tool-info','alias');
 mark('[data-fi-milestone="fiHandoffDate"]','tool-info','fi-handoff');
 mark('[data-fi-milestone="fiPoweredDownDate"]','tool-info','fi-powered-down');
 mark('[data-direct-indicator="lamp"]','tool-info','lamp');
 mark('[data-direct-indicator="systemWafers"]','wafers','wafer-shiny');
 
 const badgeFields=toolBadgeFields;
 Object.entries(badgeFields).forEach(([key,field])=>mark(`[data-direct-indicator="${key}"]`,'badges',field));
 template.querySelectorAll('[data-direct-priority],.reserved-tool-badge,.live-packing-step[disabled]').forEach(el=>{
   el.dataset.visualReadonly='1';el.title=el.hasAttribute('data-direct-priority')?'Priority is managed in Priority Center':el.hasAttribute('data-equipment-open')?'Equipment tracking is managed from the normal tool card':el.matches('.live-packing-step')?'Milestone not editable in this state':'Reserved badge — no input';
 });
 // Each button gets an explicit visual-edit route inherited from its card.
 template.querySelectorAll('button,[role="button"],[tabindex]').forEach(el=>{
   if(el.hasAttribute('data-visual-readonly')){el.setAttribute('aria-disabled','true');el.tabIndex=-1;return}
   const section=el.closest('[data-visual-edit-section]');
   if(section&&!el.dataset.visualEditSection){el.dataset.visualEditSection=section.dataset.visualEditSection;if(section.dataset.visualEditField)el.dataset.visualEditField=section.dataset.visualEditField;}
   if(section)el.removeAttribute('disabled');
 });
 template.querySelectorAll('*').forEach(el=>{
   for(const attr of [...el.attributes]){
     if(attr.name.startsWith('on')||(attr.name.startsWith('data-')&&!['data-visual-edit-section','data-visual-edit-field','data-visual-readonly','data-daily-visual-root','data-opt-open','data-lamp','data-slot','data-outlook'].includes(attr.name)))el.removeAttribute(attr.name);
   }
 });
 template.querySelectorAll('[data-visual-edit-section]').forEach(el=>{
   if(!el.matches('button,[role="button"]')){el.setAttribute('role','button');el.tabIndex=0}
   el.title='Open '+el.dataset.visualEditSection.replace(/-/g,' ')+' editor';
 });
 return template;
}
// One editor per workspace, backed by the selected tool's unsaved form.
function badgeBoard36(t){
 const groups=groups27.map(([name,keys],i)=>`<section class="group36"><h3>${esc(name)} <small data-total36="${i}"></small></h3>${keys.map(k=>row27(t,k)).join('')}</section>`).join('');
 const tracker=(name,key,info)=>`<button class="btn" type="button" data-jump36="${key}">${name}<small>${esc(info)}</small></button>`;
 const equip=(key,name)=>tracker(name,key,equipmentStats(t,key).rows+' events');
 return `<h2>${esc(t.id)} · Tool badges</h2><div class="track36">${tracker('Options','options',optSummary(t,false).label)}${tracker('Ship kit','shipkit',optSummary(t,true).label)}${tracker('System wafers','wafers','Wafer counts')}${equip('computers','Computer tracking')}${equip('components','Component tracking')}</div>
 <div class="groups36">${groups}</div><div class="extra36"></div>`
}
function badgeDraft36(t,card){
 for(const [key,value] of Object.entries(card.badgeChanges36||{})){
  if(automaticBadge20(t,key))continue;
  setIndicatorState(t,key,value);applyBadgeToLinkedLeadTasks(t,key,value)
 }
 if(card.equipment36)t.equipmentTracking={...t.equipmentTracking,...clone(card.equipment36)}
}
function mount36(panel,card,open){
 const base=dailyVisualDraft(card);if(!base)return;
 const original=s=>card.querySelector('#'+card.dataset.prefix+'-'+s);
 panel.innerHTML=badgeBoard36(base);
 const rows=[...panel.querySelectorAll('[data-key27]')];
 const refresh=()=>{
  const t=dailyVisualDraft(card);
  for(const row of rows){
   const x=item27(t,row.dataset.key27);
   row.dataset.stage27=x.stage;
   const state=x.note&&!x.fixed?x.note:({done:'✓ Complete',active:'In progress',na:'Not applicable',attention:'Review',pending:'Outstanding'})[x.stage];
   row.querySelector('small').textContent=x.fixed?state+' · '+({ccl:'Intel only',calChips:'Regera / Celestiq only',postmag:'Fixed for this tool type'})[x.k]:state;
  }
  groups27.forEach(([,keys],i)=>{
   const r=summary27(keys.map(k=>item27(t,k)));
   panel.querySelector('[data-total36="'+i+'"]').textContent=r.done+' / '+r.total+' complete'
  })
 };
 for(const [name,key] of [['Packing the system','ind-packingSystem'],['System wafers','ind-systemWafers']]){
  const src=original(key);if(!src)continue;
  const select=src.cloneNode(true);select.removeAttribute('id');select.value=src.value;select.dataset.extra36=key;
  const label=document.createElement('label');label.textContent=name;label.append(select);panel.querySelector('.extra36').append(label)
 }
 panel.onchange=e=>{
  const select=e.target;if(!select.matches('select'))return;
  const key=select.closest('[data-key27]')?.dataset.key27;
  if(select.dataset.extra36)original(select.dataset.extra36).value=select.value;
  else if(key==='source'||key==='str')original(key+'-'+select.dataset.field27).value=select.value;
  else if(key){
   card.badgeChanges36??={};card.badgeChanges36[key]=select.value;
   
  }
  dirty=true;refresh()
 };
 panel.onclick=e=>{
  const k=e.target.closest('[data-jump36]')?.dataset.jump36;if(!k)return;
  if(k==='computers'||k==='components')equipmentModal(card.dataset.daily,k,card,()=>mount36(panel,card,open));
  else open(k)
 };
 refresh();
}


function enhanceDailyWorkspace(){
 if(!(route.center==='operations'&&mode==='edit'&&(route.sub==='daily'||isSingleToolVisualEditor())))return;
 const single=isSingleToolVisualEditor();
 const list=document.querySelector('#app .daily-list');if(!list||list.dataset.workspaceReady)return;
 const cards=[...list.querySelectorAll(':scope > [data-daily]')];
 const classify=h=>{h=(h||'').toUpperCase();if(h==='SYSTEM INTELLIGENCE')return'system-intelligence';if(h.includes('KEY PROCESS')||h.includes('INDICATOR'))return'badges';if(h.includes('WAFER'))return'wafers';if(h.includes('FI TEST')||h.includes('CHECKLIST'))return'fi';if(h.includes('LEAD')||h.includes('ADMIN'))return'lead';if(h.includes('CYCLE'))return'cycle';if(h.includes('SHIPPING')||h.includes('PACKING'))return'shipping';if(h.includes('CUSTOMER REQUIREMENTS')||h.includes('CUSTOMER SOURCE')||h.includes('STR'))return'workflow';if(h.includes('TOOL INFORMATION')||h.includes('PHOTO')||h.includes('NEXT SYSTEM'))return'tool-info';return'other'};
 const defs=[['visual','VISUAL EDITOR'],['system-intelligence','SYSTEM INTELLIGENCE'],['tool-info','TOOL INFO'],['fi','FI PROGRESS / STATUS'],['lead','LEAD / ADMIN'],['cycle','CYCLE TIME'],['options','OPTIONS'],['shipkit','SHIP KIT'],['shipping','SHIPPING'],['workflow','CUSTOMER SOURCE / STR'],['wafers','SYSTEM WAFERS'],['badges','TOOL BADGES'],['other','OTHER'],['lighting','SIGNAL TOWER LIGHTING']];
 const holder=document.createElement('div');holder.className='daily-workspace section-workspace';
 const sidebar=document.createElement('aside');sidebar.className='section-workspace-nav daily-workspace-sidebar';
 const picker=document.createElement('select');picker.className='daily-workspace-picker';picker.setAttribute('aria-label','Select tool UTID');picker.disabled=single||!cards.length;
 cards.forEach(card=>{
  const opt=document.createElement('option');opt.value=card.dataset.daily;opt.textContent=card.dataset.daily;picker.appendChild(opt);
 });
 const hydrate=card=>{
  if(!card||card.dataset.lazyIndex===undefined)return;
  const source=single?draft:state.tools.find(t=>t.id===card.dataset.daily);
  if(!source)return;
  const template=document.createElement('template');
  template.innerHTML=dailyCard(clone(source),Number(card.dataset.lazyIndex),cards.length);
  const form=template.content.firstElementChild;
  card.id=form.id;card.dataset.prefix=form.dataset.prefix;
  card.replaceChildren(...form.childNodes);delete card.dataset.lazyIndex;
  bindEditableComboControls(card);bindToolIntelligenceInputs(card);
  card.addEventListener('input',()=>{dirty=true});
  const editor=card.querySelector('.tool-editor');if(!editor)return;
  [...editor.querySelectorAll(':scope > .subsection')].forEach(section=>{section.dataset.dailySection=classify(section.querySelector('h3')?.textContent)});
  // Each selected tool keeps its own unsaved photo; no rerender or shared save.
  const photo=card.querySelector('[data-tool-specific-photo-upload]');
  const clear=card.querySelector('[data-tool-specific-photo-clear]');
  const setPhoto=value=>{card.visualPhotoDraft=value;dirty=true;const el=card.querySelector('.tool-specific-photo-preview');if(el)el.innerHTML=value?`<img src="${esc(value)}" alt="Tool photo">`:'<div class="tool-photo-empty">NO TOOL PHOTO ASSIGNED</div>'};
  if(photo)photo.onchange=()=>{const f=photo.files?.[0];if(!f)return;if(f.size>1200000){alert('Please use a tool photo smaller than 1.2 MB.');photo.value='';return}const reader=new FileReader();reader.onload=()=>setPhoto(String(reader.result||''));reader.readAsDataURL(f)};
  if(clear)clear.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();if(photo)photo.value='';setPhoto('')};
 };
 sidebar.innerHTML='<div class="daily-workspace-caption">SELECT TOOL UTID</div>';
 sidebar.appendChild(picker);
 const paging=document.createElement('div');paging.className='cc144-tool-paging';
 paging.innerHTML='<button type="button" data-visual-prev aria-label="Previous tool">◀ PREV</button><span aria-live="polite"></span><button type="button" data-visual-next aria-label="Next tool">NEXT ▶</button>';
 sidebar.appendChild(paging);
 const nav=document.createElement('div');nav.className='daily-workspace-section-buttons';nav.innerHTML=defs.map(([k,label])=>`<button type="button" data-daily-section="${k}">${label}</button>`).join('');sidebar.appendChild(nav);
 const content=document.createElement('div');content.className='section-workspace-body daily-workspace-content';
 const preview=document.createElement('section');preview.className='cc144-visual-workspace';preview.dataset.dailyVisualRoot='';
 const visualHeader=document.createElement('div');visualHeader.className='cc144-visual-heading';
 visualHeader.innerHTML=`<b>VISUAL EDITOR · DRAFT PREVIEW</b><small>CLICK ANY SECTION TO UPDATE · SAVE ${single?'CHANGES COMMITS THIS TOOL ONLY':'UPDATES COMMITS ALL TOOLS'}</small>`;
 const board=document.createElement('div');board.className='cc144-visual-card';
 preview.append(visualHeader,board);
 const lighting=document.createElement('section');lighting.className='cc144-lighting-workspace';lighting.hidden=true;
 lighting.innerHTML='<h3 class="cc144-visual-heading">SIGNAL TOWER LIGHTING · BROWSER SETTINGS</h3><div class="cc144-lighting-layout"><div class="cc144-lighting-tower"></div><div id="cc144-lighting-host"></div></div><p class="cc144-lighting-note">LIGHT SETTINGS ARE SAVED ON THIS BROWSER. THEY DO NOT CHANGE TOOL STATUS OR THE MICROSOFT LIST.</p>';
 const back=document.createElement('div');back.className='cc144-editor-return';back.innerHTML='<button type="button">◀ BACK TO VISUAL EDITOR</button><small>EDIT VALUES, THEN SAVE UPDATES WHEN FINISHED.</small>';
 const tracker=document.createElement('div');tracker.className='opt-root editor-tracker';
 const badges=document.createElement('div');badges.className='badges36';
 content.append(back,preview,lighting,tracker,badges);
 cards.forEach(card=>content.appendChild(card));holder.append(sidebar,content);list.appendChild(holder);list.dataset.workspaceReady='1';
 const currentCard=()=>{const card=single?cards[0]:cards.find(x=>x.dataset.daily===dailyWorkspaceToolId)||cards[0];hydrate(card);return card};
 const available=()=>new Set(['visual','lighting','options','shipkit',...[...(currentCard()?.querySelectorAll('.tool-editor > [data-daily-section]')||[])].map(x=>x.dataset.dailySection)]);
 const renderPreview=()=>{
   const card=currentCard();
   if(!card){board.textContent='NO TOOLS AVAILABLE TO UPDATE';return null}
   let t;
   try{t=dailyVisualDraft(card);if(!t)throw Error('Tool not found');}
   catch(error){console.warn('Draft preview:',error);t=clone(state.tools.find(x=>x.id===card.dataset.daily));}
   if(!t)return null;
   const template=document.createElement('template');template.innerHTML=v11ToolCard(true,t);
   dailyVisualTargets(template.content);
   // No original data-* edit hooks survive insertion into the draft navigation.
   board.replaceChildren(template.content);
   return t;
 };
 const show=(field='')=>{
   const card=currentCard();if(!single)dailyWorkspaceToolId=card?.dataset.daily||'';
   const allowed=available();if(!allowed.has(dailyWorkspaceSection))dailyWorkspaceSection='visual';
   picker.value=single?(card?.dataset.daily||''):dailyWorkspaceToolId;
   const visual=dailyWorkspaceSection==='visual',lights=dailyWorkspaceSection==='lighting';
   const tracking=['options','shipkit'].includes(dailyWorkspaceSection);
   const editingBadges=dailyWorkspaceSection==='badges'&&!!card;
   badges.hidden=!editingBadges;
   if(editingBadges)mount36(badges,card,open);else badges.replaceChildren();
   tracker.hidden=!tracking;tracker.innerHTML='';
   if(tracking&&card){
     tracker.trackerCard=card;
     tracker.refresh=()=>{tracker.innerHTML=optDetail(dailyVisualDraft(card),true)};
     tracker.refresh();
   }
   preview.hidden=!visual;lighting.hidden=!lights;back.hidden=visual;
   if(!lights)window.B7LightingSettings?.leavePreview();
   cards.forEach(row=>{
     const active=row===card&&!visual&&!lights&&!tracking&&!editingBadges;
     row.hidden=!active;row.style.display=active?'':'none';
     row.querySelectorAll('.tool-editor > [data-daily-section]').forEach(section=>{const visible=active&&section.dataset.dailySection===dailyWorkspaceSection;section.hidden=!visible;section.style.display=visible?'':'none'});
   });
   nav.querySelectorAll('button').forEach(b=>{const exists=allowed.has(b.dataset.dailySection);b.hidden=!exists;b.classList.toggle('active',b.dataset.dailySection===dailyWorkspaceSection);if(b.dataset.dailySection===dailyWorkspaceSection)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
   const i=cards.indexOf(card);paging.querySelector('span').textContent=cards.length?`${i+1} / ${cards.length}`:'0 / 0';paging.querySelector('[data-visual-prev]').disabled=i<=0;paging.querySelector('[data-visual-next]').disabled=i<0||i>=cards.length-1;
   if(visual)renderPreview();
   if(lights){
     let t;try{t=dailyVisualDraft(card)}catch(error){console.warn('Lighting preview:',error)}
     const tower=lighting.querySelector('.cc144-lighting-tower');
     tower.innerHTML=t?window.B7TowerPreview.render(t,window.B7LightingSettings?.previewSpec(t)):'<p>SELECT A TOOL TO PREVIEW THE LIGHTING</p>';
   }
   window.B7LightingSettings?.refresh();
   if(field&&card){const el=card.querySelector('#'+card.dataset.prefix+'-'+field);if(el&&!el.closest('[hidden]'))el.focus({preventScroll:true})}
 };
 const open=(section,field='')=>{
   dailyWorkspaceSection=available().has(section)?section:'visual';show(field);
   requestAnimationFrame(()=>{
     if(field&&dailyWorkspaceSection!=='visual'){
       const card=currentCard(),el=card?.querySelector('#'+card.dataset.prefix+'-'+field);
       if(el&&!el.closest('[hidden]')){el.scrollIntoView({block:'center',inline:'nearest'});return}
     }
     window.scrollTo({top:0,behavior:'auto'});
   });
 };
 picker.addEventListener('change',()=>{dailyWorkspaceToolId=picker.value;show()});
 paging.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const i=cards.indexOf(currentCard())+(b.hasAttribute('data-visual-prev')?-1:1);if(cards[i]){dailyWorkspaceToolId=cards[i].dataset.daily;show()}});
 nav.addEventListener('click',e=>{const b=e.target.closest('[data-daily-section]');if(b)open(b.dataset.dailySection)});
 back.querySelector('button').onclick=()=>open('visual');
 board.addEventListener('click',e=>{if(e.target.closest('[data-visual-readonly]')){e.preventDefault();e.stopImmediatePropagation();return}const target=e.target.closest('[data-visual-edit-section]');if(target){e.preventDefault();e.stopImmediatePropagation();open(target.dataset.visualEditSection,target.dataset.visualEditField||'')}});
 board.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key)||e.target.closest('[data-visual-readonly]'))return;const target=e.target.closest('[data-visual-edit-section]');if(target){e.preventDefault();e.stopImmediatePropagation();open(target.dataset.visualEditSection,target.dataset.visualEditField||'')}});
 show();
}

/* V11.17.48: Reports use the existing saved shipping milestones and priority rows.
   Copy is a user-initiated action; no emails are sent and no production data is modified. */
function b7ReportHtml(){
 const shipping=route.center==='shipping',kind=route.sub==='weekend'?'weekend':'weekday';
 const title=shipping?`${centerQuarter('shipping')} SHIPPING PLAN`:priorityTitle(kind);
 const td=(v)=>`<td style="border:1px solid #b8c4cf;padding:7px 9px;vertical-align:top;white-space:pre-line">${esc(String(v??'—'))}</td>`;
 const th=(v)=>`<th style="background:#113e58;color:white;border:1px solid #829eaf;padding:8px;text-align:left">${esc(v)}</th>`;
 let headers=[],rows=[];
 if(shipping){
  headers=['UTID / TOOL','MODEL','SHIP DATE','FI STATUS','SUBSYSTEMS','CABLE KIT','ACCESSORIES','MST INSTALL','IS','NOTES'];
  rows=shippingCenterTools().map(t=>{
   const val=k=>{if(k==='mat'&&!requiresMST(t))return 'N/A';let date=t.shipping?.[k]||'',actual=t.shipping?.completed?.[k]||'';return `${date?fmtDate(date):'Not planned'}${actual?' | Actual: '+fmtDate(actual):''}`};
   return [t.id+' / '+(t.codename||''),t.model||'',fmtDate(t.shipDate||''),t.toolStatus||'',val('subsystems'),val('cables'),val('accessories'),val('mat'),val('is'),t.shipping?.notes||''];
  });
 }else{
  headers=['LEAD PRIORITY','UTID','MODEL','SALES ORDER','CUSTOMER','SHIP DATE','ASSIGNMENT','NOTES'];
  const map=new Map(nonArchivedTools().map(t=>[String(t.id),t]));
  rows=[...syncPriorityList(kind)].sort((a,b)=>(Number(a.priority)||999)-(Number(b.priority)||999)).map(x=>{let t=map.get(String(x.tool))||{};return ['#'+(x.priority||'—'),x.tool,t.model||'',t.salesOrder||'',t.customer||'',fmtDate(t.shipDate||''),x.assignment||t.driver||'',x.notes||'']});
 }
 const html=`<div style="font-family:Arial,Helvetica,sans-serif;color:#17212b"><h2>${esc(title)}</h2><table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr>${headers.map(th).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(td).join('')+'</tr>').join('')}</tbody></table><p style="font-size:11px;color:#526372">Generated from ${FI_SITE} FI Command Center. Review dates and notes before sending.</p></div>`;
 const plain=[title,headers.join('\t'),...rows.map(r=>r.map(v=>String(v??'').replace(/[\t\r\n]+/g,' ')).join('\t'))].join('\n');
 return {html,plain,rows:rows.length};
}
function b7EnhanceReports(){
 if(!['shipping','priority'].includes(route.center)||mode==='edit')return;
 const host=document.querySelector('#app');if(!host||host.querySelector('.b7-report-actions'))return;
 const bar=document.createElement('div');bar.className='b7-report-actions';
 bar.innerHTML='<strong>EMAIL REPORT</strong><span>Save edits first, then copy a formatted table into Outlook.</span><button type="button" class="btn primary" id="b7-copy-email-report">COPY EMAIL REPORT</button><button type="button" class="btn" id="b7-preview-email-report">PREVIEW REPORT</button>';
 host.prepend(bar);
 bar.querySelector('#b7-preview-email-report').addEventListener('click',()=>{let r=b7ReportHtml();modal(`<div class="b7-report-preview"><h2>EMAIL REPORT PREVIEW</h2><p>${r.rows} tools. No email has been sent.</p>${r.html}<div class="modal-actions"><button class="btn" data-modal-cancel>CLOSE</button></div></div>`)});
 bar.querySelector('#b7-copy-email-report').addEventListener('click',async()=>{
  let r=b7ReportHtml();try{
   if(navigator.clipboard?.write&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([r.html],{type:'text/html'}),'text/plain':new Blob([r.plain],{type:'text/plain'})})]);toast('✓ FORMATTED EMAIL TABLE COPIED · '+r.rows+' TOOLS');return}
   throw new Error('Rich clipboard API unavailable');
  }catch(err){
   try{let el=document.createElement('div');el.contentEditable='true';el.innerHTML=r.html;el.style.cssText='position:fixed;left:-99999px;top:0';document.body.append(el);let range=document.createRange();range.selectNodeContents(el);let sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);let ok=document.execCommand('copy');sel.removeAllRanges();el.remove();if(ok){toast('✓ EMAIL TABLE COPIED · '+r.rows+' TOOLS');return}}catch(_){}
   modal(`<div class="b7-report-preview"><h2>COPY EMAIL REPORT</h2><p>Automatic clipboard access was blocked. Select and copy the report below into Outlook.</p>${r.html}<div class="modal-actions"><button class="btn" data-modal-cancel>CLOSE</button></div></div>`);
  }
 });
}


const CUSTOM_SECTION_TITLES = ["ACTION CENTER", "ACTION HISTORY", "ACTIVE QUARTER / CYCLE TIME MANAGEMENT", "ADD ACTION", "ADD REFERENCE", "ADD TOOL TO ARCHIVE", "ADDITIONAL WAFERS ISSUED DURING FI", "ADMINISTRATION CENTER", "ALL OPEN", "ALL TOOLS", "ARCHIVE CENTER", "ARCHIVE SEARCH", "ARCHIVE TOOLS \u00b7", "ARCHIVED TOOL", "ARCHIVED TOOL CAROUSEL \u00b7 READ ONLY", "ARCHIVED TOOLS", "ATTENTION", "AUTOMATED NEXT ACTIONS", "B7 FI COMMAND CENTER \u2014 MULTI-USER CONNECTION TEST", "BEFORE / AFTER \u00b7 ASSIGNMENT SWAP PREVIEW", "BRAIN / RULES", "BRAIN OVERVIEW", "CELL", "COMMAND CENTER BRAIN SETTINGS", "COMMAND CENTER MODE", "COMMAND CENTER SEARCH", "COMPONENT TYPE CATALOG", "COPY EMAIL REPORT", "CRITICAL", "CURRENT TOOLS \u00b7", "CUSTOMER SOURCE", "CUSTOMIZE COMMAND CENTER", "CYCLE TIME CENTER", "CYCLE TIME \u00b7 TOOL-BY-TOOL STATUS", "Customer Requirements", "DATA INTEGRITY", "DATA INTEGRITY \u00b7 VERIFY TOOLS", "DATA MANAGER", "DAYS REMAINING", "DIAGNOSTICS", "EMAIL REPORT PREVIEW", "EQUIPMENT TRACKING CATALOG", "ESCALATION", "FI CHECKLIST STATUS \u2014", "FI COMMAND CENTER", "FI CYCLE TIME", "FI CYCLE TIME STATUS", "FI FORECAST TARGET \u2014", "FI FORECASTING", "FI PROGRESS", "FI TOOL PROGRESS", "FI Testing / Micro Schedule", "FINAL QUARTER SUMMARIES", "FINDINGS", "FORECAST BASIS", "FORECAST HISTORY", "GENERAL ACTIONS", "GENERAL NOTES", "HYBRID PRESENTATION", "INDIVIDUAL TOOL SHIPPING TIMELINE", "INFORMATION", "INTELLIGENCE CENTER", "Key Process / Test Status", "LATEST SYSTEM STATUS", "LEAD / ADMIN", "LEAD / ADMIN CHECKLIST \u2014", "LEAD / ADMIN TASKS", "LEAD NOTES / REMINDERS", "LEADS", "LIVE OPERATIONS", "LIVE TOOL BADGES \u00b7", "LOCAL COMMAND CENTER", "MANAGEMENT AVERAGE FI CYCLE TIME BY TOOL TYPE", "MEETING CENTER", "MEETING HISTORY", "MICRO SCHEDULE", "MONTHLY PLANNED VS ACTUAL", "MYSTERY BOX SETTINGS", "MYSTERY BOXES", "NC / ESCALATIONS / POA", "NEXT SYSTEM TASKS \u2014", "Next System Tasks", "OPERATIONS CENTER", "OTHER", "OTHER RECORDS \u00b7", "OVERALL PROGRESS", "PACKING / SHIPPING", "PACKING / SHIPPING MILESTONES \u2014", "PRESENTATION MODE SETTINGS", "PRIORITY CENTER", "PRIORITY \u2014", "PROGRESS EVIDENCE", "PROS & CONS \u00b7", "QUARTER / CYCLE", "QUARTER ARCHIVES", "QUARTER PLANNING STATUS", "QUARTER SUMMARY", "READ-ONLY STATUS HISTORY", "RECENTLY USED \u00b7", "REFERENCE CENTER", "REFERENCE DETAIL", "REFERENCE LIBRARY", "REMINDERS", "SEARCH", "SEARCH CENTER", "SHARED MULTI-USER COMMAND CENTER", "SHIP COUNTDOWN", "SHIPPING CENTER", "SHIPPING CONTROL \u00b7 TOOL STATUS", "STATUS CENTER", "STATUS HISTORY", "STR", "SYSTEM / DATA", "SYSTEM INTELLIGENCE", "SYSTEM STATUS", "SYSTEM WAFERS \u2014", "Shipping / Packing", "System Wafers", "TOOL ARCHIVE", "TOOL ARCHIVES", "TOOL BADGES", "TOOL BADGES / SYSTEM VERIFICATION \u2014 28 BADGES", "TOOL CENTER", "TOOL EDITOR ERROR", "TOOL INFORMATION", "TOOL NOT FOUND", "TOOL PHOTO MANAGEMENT", "TOOL PHOTOS", "TOOL SWAP", "TOOLS", "TOOLS LEFT TO SHIP", "Tool Information / Plan", "Tool Photo", "UPDATE COMMAND CENTER", "VERIFY TOOLS", "WEEKDAY MORNING STATUS", "WEEKDAY PRIORITIES", "WEEKEND MORNING STATUS", "WEEKEND PRIORITIES", "WHAT-IF", "\u25c8 COMMAND CENTER BRAIN", "\u2699 ADMINISTRATION DIRECTORY"];
const CUSTOM_BADGE_MESSAGES = {"options": ["NEED TO REQUEST OPTIONS", "OPTIONS REQUESTED"], "shipKit": ["NEED TO REQUEST SHIP KIT", "SHIP KIT REQUESTED"], "ironman": ["IRONMAN FAILED", "IRONMAN PASSED", "NEED TO RUN IRONMAN"], "sccCleanup": ["NEED TO CLEANUP SCC", "SCC CLEANED UP"], "backup": ["NEED TO BACKUP SCC", "SCC BACKUP COMPLETE"], "ctd": ["CA COMPLETED CTD DATA", "CA REVIEWING CTD", "CTD COMPLETE/APPROVED", "NEED CTD DATA"], "source": ["CUSTOMER SOURCE COMPLETED", "CUSTOMER SOURCE REQUIRED", "NO", "NO CUSTOMER SOURCE", "SOURCE IN PROGRESS", "TBD"], "postmag": ["NEED TO REMOVE POSTMAG", "POSTMAG REQUIRED"], "opk": ["OPK INSTALLED AND TESTED", "OPK NOT REQUIRED", "OPK REQUIRED"], "optionsTesting": ["INSTALLING AND TESTING OPTIONS", "NEED TO COMPLETE OPTIONS TESTING", "OPTIONS TESTING COMPLETED", "TESTING FACTD"], "thermalRack": ["VERIFY THERMAL RACK"], "laser": ["V2 LASER", "V3 LASER", "VERIFY LASER"], "avData": ["AV DATA COMPLETED AND APPROVED", "AV DATA SENT TO CA", "NEED TO COMPLETE AV DATA"], "ccl": ["CCL APPROVED", "CCL COMPLETED", "CCL NOT REQUIRED", "CCL REQUIRED"], "str": ["NO", "STR COMPLETE", "STR NOT REQUIRED", "STR REQUIRED", "STR SUBMITTED TO CA", "VERIFY STR REQUIRED", "YES"], "wwc": ["VERIFY WWC REQUIRED", "WWC 1", "WWC 2", "WWC 3", "WWC NOT REQUIRED"], "imc": ["FORESIGHT CONFIG", "VERIFY IMC CONFIG"], "poweredDown": ["SYSTEM POWERED DOWN", "SYSTEM POWERED UP"], "shipMeeting": ["NEED SHIP MEETING", "SHIP MEETING COMPLETED", "SHIP MEETING SCHEDULED"], "calChips": ["CAL CHIPS REQUESTED", "NEED TO REQUEST CAL CHIPS"], "systemWafers": ["NEED TO ISSUE SYSTEM WAFER KIT", "NEED TO NOTIFY PLANNERS TO TRANSACT SYSTEM WAFER KIT", "NEED TO UPDATE SYSTEM WAFER LOG", "SYSTEM WAFER KIT ISSUED"], "ncClose": ["NC", "SYSTEM IN NC ESCALATION"], "loader": ["HYBRID LOADER", "PHOENIX 2 LOADER", "PHOENIX 2 N2 LOADER", "PHOENIX 6 LOADER", "PHOENIX 6 N2 LOADER", "VERIFY LOADER"], "eqChecklists": ["ALL EQ CHECKLISTS COMPLETED", "NEED TO COMPLETE ALL EQ CHECKLISTS"], "chiller": ["CELESTIQ CHILLER", "REGERA CHILLER", "VERIFY CHILLER"], "optionFiles": ["CREATE CUSTOMER OPTION FILE", "CREATE IMPACT OPTION FILE", "CREATE MFG OPTION FILE", "CREATE RC OPTION FILE", "NEED TO CREATE OPTION FILES", "OPTION FILES CREATED"], "pod": ["NEED TO REQUEST POD", "POD REQUESTED"], "lamp": ["LAMP OFF"], "packing": ["\u2713 Complete", "Pending", "N/A"], "future1": ["Reserved"], "future2": ["Reserved"]};
for(const [k,rules] of Object.entries(badgeRules))CUSTOM_BADGE_MESSAGES[k]=Object.values(rules).map(m=>m.toUpperCase());
const TOWER_STYLES = {
  red:['CRITICAL','#ff1616'],yellow:['ATTENTION','#ffdc28'],green:['PROGRESSING','#24ed68'],
  cyan:['AHEAD OF SCHEDULE','#20e2ef'],blue:['PACKING','#3284ff'],purple:['SHIPPED','#df38ff'],
  unknown:['NOT IN FI','#ffffff'],off:['POWERED OFF','#b9b9b9'],
};
const EXTRA_CUSTOM_BADGES = {
  priority:'Priority',alias:'Alias',utid:'UTID',toolType:'Tool Type',model:'Model',customer:'Customer',
  salesOrder:'Sales Order',driver:'Driver',quarter:'Quarter',shipDate:'Ship Date',
  fiHandoffDate:'FI Handoff Date',fiPoweredDownDate:'Powered Down Date',reduced:'FI Process',
  computers:'Computer Tracking',components:'Component Tracking',externalCables:'External Cables',
  is:'IS',subsystems:'Subsystems',cables:'Cables',accessories:'Accessories',mat:'MST',
};
function customization(){return state.config?.customization||{}}
function customText(value,fallback){return typeof value==='string'&&value.trim()?value.trim():fallback}
function customTitle(label){return customText(customization().titles?.[label],label)}
function customBadgeLabel(key,label){return customText(customization().badges?.[key]?.label,label)}
function customBadgeValue(key,type,value){return customText(customization().badges?.[key]?.[type]?.[value],value)}
function badgeSelectOptions(key,values,selected){
  if(badgeRules[key])return Object.entries(badgeRules[key]).map(([value,label])=>option(value,label,selected)).join('');
  return values.map(value=>option(value,customBadgeValue(key,'choices',value),selected)).join('');
}
function towerDisplayMessage(signal){
  const saved=customization().tower?.[signal.tone]?.message;
  if(signal.tone==='green'&&String(saved||'').trim().toUpperCase()==='IN FI')return 'PROGRESSING';
  return customText(saved,signal.tone==='off'?'POWERED OFF':signal.text);
}
function towerCustomColor(tone,property){
  const value=customization().tower?.[tone]?.[property];
  return /^#[0-9a-f]{6}$/i.test(value||'')?value:(TOWER_STYLES[tone]||TOWER_STYLES.unknown)[1];
}
function applyCustomHeadings(root=document){
  const rules=Object.entries(customization().titles||{}).filter(([key,value])=>key&&typeof value==='string'&&value.trim());
  if(!rules.length)return;
  const seen=new Set();
  const elements=root.querySelectorAll('.prototype-header-left>.header-section-title,#mainNav button,#app .section-workspace-nav button,#app :is(h1,h2,h3,h4,summary,.center-page-title,.c11-progress-head>b,.c11-status-card>.label,.quarter-hero-metric>small),h2');
  for(const element of elements){
    if(element.closest('#b7-admin-customize'))continue;
    // Change a heading's text nodes in place, leaving counts, controls and event handlers intact.
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    for(const node of nodes){
      if(seen.has(node))continue;
      seen.add(node);
      const original=node.textContent.trim();
      const match=rules.find(([key])=>original===key||original.startsWith(key+' ·')||original.startsWith(key+' —')||original.endsWith(' '+key)&&/^CY\d{2}Q[1-4] /.test(original));
      if(match)node.textContent=node.textContent.replace(match[0],()=>match[1]);
    }
  }
}
function customizationPanel(){
  const cfg=customization();
  const field=(group,key,label,value,property='',original='')=>`<label>${esc(label)}<input type="text" maxlength="96" data-custom-group="${group}" data-custom-key="${esc(key)}" data-custom-property="${property}" data-custom-original="${esc(original)}" placeholder="${esc(original||label)}" value="${esc(value||'')}"></label>`;
  const badges={...BADGE_PANEL_LABELS,...EXTRA_CUSTOM_BADGES};
  const titleKeys=[...new Set([...CUSTOM_SECTION_TITLES,...MAIN.map(pair=>pair[1])])].sort();
  const badgeEditors=Object.entries(badges).map(([key,label])=>{
    const rule=cfg.badges?.[key]||{};
    const choices=key==='source'?[...CUSTOMER_SOURCE_REQUIRED_OPTIONS,...CUSTOMER_SOURCE_STATUS_OPTIONS]:
      key==='str'?[...STR_REQUIRED_OPTIONS,...STR_STATUS_OPTIONS]:badgeFieldOptions(key);
    const messages=[...new Set([...(CUSTOM_BADGE_MESSAGES[key]||[]),...(['is','subsystems','cables','accessories','mat'].includes(key)?CUSTOM_BADGE_MESSAGES.packing:[])])];
    return `<details><summary>${esc(label)}</summary><div class="customization-fields">
      ${field('badges',key,'Badge name',rule.label,'label')}
      ${choices.map(choice=>field('badges',key,'Selection · '+choice,rule.choices?.[choice],'choices',choice)).join('')}
      ${messages.map(message=>field('badges',key,'Badge display · '+message,rule.messages?.[message],'messages',message)).join('')}
    </div></details>`;
  }).join('');
  return `<section class="panel" id="b7-admin-customize"><h2>CUSTOMIZE COMMAND CENTER</h2>
    <p class="helper">Leave a field blank to use its default. Selection labels keep their existing workflow behavior.</p>
    <form id="cc-customization-form">
      <details><summary>PAGE &amp; SECTION TITLES</summary><div class="customization-fields">${titleKeys.map(title=>field('titles',title,title,cfg.titles?.[title])).join('')}</div></details>
      <details><summary>TOOL BADGES &amp; SELECTIONS</summary>${badgeEditors}</details>
      <details><summary>SIGNAL TOWER</summary><div class="customization-fields">${Object.entries(TOWER_STYLES).map(([tone,[message,color]])=>`<fieldset><legend>${message}</legend>
        ${field('tower',tone,'Message',cfg.tower?.[tone]?.message,'message')}
        ${tone==='off'?'':field('tower',tone,'Lamp color (#RRGGBB)',cfg.tower?.[tone]?.lampColor,'lampColor',color)}
        ${field('tower',tone,'Text color (#RRGGBB)',cfg.tower?.[tone]?.textColor,'textColor',color)}
      </fieldset>`).join('')}</div></details>
      <div class="admin-actions"><button type="submit" class="btn save">SAVE CUSTOMIZATION</button></div>
    </form></section>`;
}
function saveCustomization(form){
  const next={titles:{},badges:{},tower:{}};
  for(const input of form.querySelectorAll('[data-custom-group]')){
    const value=input.value.trim();
    if(!value)continue;
    const {customGroup:group,customKey:key,customProperty:property,customOriginal:original}=input.dataset;
    if(group==='titles'){next.titles[key]=value;continue}
    if(property.endsWith('Color')&&!/^#[0-9a-f]{6}$/i.test(value)){
      input.setCustomValidity('Enter a hex color such as #24ED68.');
      input.closest('details').open=true;
      input.reportValidity();
      return;
    }
    const rule=next[group][key]||={};
    if(original&&['choices','messages'].includes(property))(rule[property]||={})[original]=value;
    else rule[property]=value;
  }
  const before=state.config.customization;
  state.config.customization=next;
  if(saveState('COMMAND CENTER CUSTOMIZATION SAVED'))render();
  else state.config.customization=before;
}
document.addEventListener('submit',event=>{
  if(event.target.id!=='cc-customization-form')return;
  event.preventDefault();
  saveCustomization(event.target);
});
document.addEventListener('input',event=>{
  if(!event.target.matches('#cc-customization-form input'))return;
  event.target.setCustomValidity('');
  event.target.form.dataset.customEdited='1';
});

function render(){window.recheck44?.();window.B7LightingSettings?.beforeRender();syncQuarterLifecycle();allRules();ensureQuarterArchives();if(isSingleToolVisualEditor()&&(!draft||selected!==route.toolId||mode!=='edit')){const t=state.tools.find(x=>x.id===(route.toolId||selected));if(t){draft=clone(t);selected=t.id;mode='edit';toolEditorMode='edit';dailyWorkspaceSection='visual'}}shell();syncLiveStyles();let titleMode=document.body.classList.contains('screenshot-mode')||document.body.classList.contains('presentation-mode');let summaryWallboard=document.body.classList.contains('presentation-mode')&&route.center==='operations'&&route.sub==='summary';let title=(document.body.classList.contains('presentation-mode')&&!summaryWallboard)?`<div id="screenshotReportTitle" class="screenshot-report-title">${esc(screenshotReportTitle())}</div>`:'';window.unmount45?.(route.center);document.querySelector('#app').innerHTML=title+(VIEWS[route.center]||VIEWS.operations)();if(route.center==='activity')window.activity45?.();bindInputs();bindCoreInteractions();enhanceSectionWorkspaces();enhanceDailyWorkspace();b7EnhanceReports();applyCustomHeadings();persistRoute();schedule38();requestAnimationFrame(()=>{syncStickyShellHeight();enforceV115ShellGeometry();fitHeaderGeometry();balancePageNavigation();fitQuarterSummaryMasters()});requestAnimationFrame(()=>{syncLiveCardGeometry()});if(document.body.classList.contains('presentation-mode'))requestAnimationFrame(()=>requestAnimationFrame(fitPresentation))}
function go(center,sub){if(dirty&&!confirm('Discard unsaved changes?'))return;mode='view';toolEditorMode='view';draft=null;meetingDraft=null;dirty=false;selected=null;returnRoute=null;let first=(SUB[center]&&SUB[center][0])?SUB[center][0][0]:'home';route={center,sub:sub||first};let app=document.querySelector('#app');if(app)app.innerHTML='';render()}
function fmtDate(x){if(!x)return'—';let p=String(x).slice(0,10).split('-');return p.length===3?`${p[1]}/${p[2]}/${p[0]}`:x}
function fmtDayDate(x){if(!x)return'—';let p=String(x).slice(0,10).split('-');if(p.length!==3)return x;let y=Number(p[0]),m=Number(p[1]),d=Number(p[2]),day=['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'][new Date(y,m-1,d).getDay()];return `${day} · ${p[1]}/${p[2]}/${p[0]}`}
function centerPageTitle(label){if(document.body.classList.contains('screenshot-mode')||document.body.classList.contains('presentation-mode'))return'';return `<div class="report-title center-page-title">${esc(label)} · ${esc(fmtDate(today()))}</div>`}
function option(v,label,sel){return `<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(label||v)}</option>`}
function selectOptions(arr,sel){return arr.map(x=>option(x,x,sel)).join('')}
const DRIVER_ROSTER=['Vinh','Hao','Daniel','Doan','Quoc','Joseph','Phillip','Tony N','Tony F','Hailey','Gonzalo','Neptune','Cymon','Nevin','Lihua','Allan','Jeryl','Gabin','Remfil','Ramil','Bryan','Kenny','Benson','Henry','Tuan','Truman','Randy','Stefan','Creed'];
function driverChoices(current=''){let vals=['Unassigned',...DRIVER_ROSTER,...state.tools.flatMap(t=>String(t.driver||'').split('/').map(x=>x.trim())).filter(x=>x&&!/^unassigned$/i.test(x))];if(current&&!vals.includes(current))vals.push(current);return [...new Set(vals)].sort((a,b)=>a==='Unassigned'?-1:b==='Unassigned'?1:a.localeCompare(b));}
function driverOptions(current=''){return selectOptions(driverChoices(current),current||'Unassigned')}
function routeOptions(t,sel){return routeFor(t).map(([c,n])=>option(c,`${c} — ${n}`,sel)).join('')}
function checklistLabel(t,code){if(!code)return'NOT SET';let r=routeFor(t).find(x=>x[0]===code);return r?`${r[0]} — ${r[1]}`:String(code)}
function fiWorkingRows(t,n=4){let st=ensureFiChecklistStates(t),route=routeFor(t),out=[];route.filter(([c])=>['In Progress','Open'].includes(st[c])).forEach(x=>out.push(x));let idx=Math.max(0,checklistIndex(t,t.currentChecklist));for(let i=idx;i<route.length&&out.length<n;i++){let x=route[i];if(st[x[0]]==='Not Started'&&!out.some(y=>y[0]===x[0]))out.push(x)}return out.slice(0,n)}
function shipDayDate(v){if(!v)return'';let d=new Date(v+'T12:00:00');if(Number.isNaN(d.getTime()))return fmtDate(v);return d.toLocaleDateString('en-US',{weekday:'long'}).toUpperCase()+' · '+fmtDate(v)}
function shipCountdown(t){
 let dd=shipDayDate(t.shipDate);
 if(t.toolStatus==='Shipped')return{big:'SHIPPED',small:dd,tone:'shipped'};
 if(!t.shipDate)return{big:'NO SHIP DATE',small:'SET MFG SHIP DATE',tone:'neutral'};
 let a=dateOnly(today()),b=dateOnly(t.shipDate),d=Math.round((b-a)/86400000),tone='normal';
 if(d<0)return{big:`${Math.abs(d)} DAY${Math.abs(d)===1?'':'S'} OVERDUE`,small:dd,tone:'critical'};
 if(d===0)return{big:'SHIPS TODAY',small:dd,tone:'critical'};
 if(d===1)return{big:'SHIPS TOMORROW',small:dd,tone:'critical'};
 if(d<=2)tone='critical';
 else if(d<=5)tone='urgent';
 else if(d<=7)tone='warning';
 else if(d<=14)tone='attention';
 return{big:`${d} DAYS TO SHIP`,small:dd,tone};
}
function nextFiMilestone(t){let r=routeFor(t),i=checklistIndex(t,t.currentChecklist);if(!r.length)return'NOT SET';if(i<0)return checklistLabel(t,r[0][0]);if(i>=r.length-1)return'FINAL FI CHECKLIST';return checklistLabel(t,r[i+1][0])}
function snapshotDisplay(html){return String(html).replace(/\sdata-alert-tool="[^"]*"/g,'').replace(/\sdata-search-tool="[^"]*"/g,'')}
function toolTypeOptions(sel){let arr=FAMILIES.slice();if(sel&&!arr.includes(sel))arr.push(sel);return selectOptions(arr,sel)}
function modelOptions(t,sel){let arr=catalogModelsForType(t.codename);if(!arr.length)arr=['TBD'];let chosen=arr.includes(sel)?sel:arr[0];return arr.map(x=>option(x,x,chosen)).join('')}
function quarterBounds(q){let m=String(q||'').match(/^CY(\d{2})Q([1-4])$/i);if(!m)return null;let y=2000+Number(m[1]),qn=Number(m[2]),sm=(qn-1)*3;return{start:new Date(y,sm,1,12),end:new Date(y,sm+3,0,12)}}
function quarterTimeProgress(q=state.quarter){let b=quarterBounds(q);if(!b)return{pct:0,remainingPct:0,remaining:0,elapsed:0,total:0,text:'QUARTER DATES NOT SET',tone:'normal',ended:false,finalDay:false,notStarted:false};let now=dateOnly(today()),total=Math.max(1,Math.round((b.end-b.start)/86400000)+1),notStarted=now<b.start,ended=now>b.end,finalDay=+now===+b.end,elapsed=notStarted?0:(ended?total:Math.min(total,Math.max(0,Math.round((now-b.start)/86400000)+1))),remaining=notStarted?total:(ended?0:Math.max(0,Math.round((b.end-now)/86400000))),pct=ended?100:(notStarted?0:Math.max(0,Math.min(100,Math.round(elapsed/total*100)))),remainingPct=ended?0:(notStarted?100:Math.max(0,Math.min(100,100-pct))),text=ended?'QUARTER ENDED':notStarted?'QUARTER NOT STARTED':finalDay?'LAST DAY OF THE QUARTER':`${remaining} DAY${remaining===1?'':'S'} REMAINING`,cfg=state.config?.brain||{},tone=ended?'complete':finalDay?'critical':remaining<=Number(cfg.criticalDays||2)?'critical':remaining<=Number(cfg.urgentDays||5)?'urgent':remaining<=Number(cfg.attentionDays||10)?'attention':remaining<=Number(cfg.awarenessDays||15)?'awareness':'normal';return{pct,remainingPct,remaining,elapsed,total,text,tone,ended,finalDay,notStarted}}
function quarterArchiveSnapshot(q){let tools=summaryTools(q).map(t=>clone(t)),qt=quarterTimeProgress(q),sh=tools.filter(t=>fiSummaryStatus(t)==='Shipped').length;let missed=tools.filter(t=>fiSummaryStatus(t)!=='Shipped').map(t=>String(t.id));return{quarter:q,createdAt:nowISO(),quarterEnded:true,total:tools.length,shipped:sh,left:Math.max(0,tools.length-sh),missedUtids:missed,result:tools.length&&sh===tools.length?'ALL TOOLS SHIPPED':`${missed.length} TOOL${missed.length===1?'':'S'} DID NOT SHIP`,tools}}
function ensureQuarterArchives(){state.config=state.config||{};state.config.quarterArchives=state.config.quarterArchives||{};let changed=false;let qs=[...new Set(state.tools.flatMap(t=>[t.quarter,t.originalQuarter]).filter(Boolean))];qs.forEach(q=>{let b=quarterBounds(q);if(!b)return;let archiveDay=new Date(b.end);archiveDay.setDate(archiveDay.getDate()+1);if(dateOnly(today())>=dateOnly(archiveDay)&&!state.config.quarterArchives[q]){state.config.quarterArchives[q]=quarterArchiveSnapshot(q);changed=true}});if(changed){let storageKey=state.environment==='PRODUCTION'?PROD_KEY:KEY;localStorage.setItem(storageKey,JSON.stringify(state));if(window.B7Shared?.activity)window.B7Shared.activity('QUARTER CLOSE SNAPSHOT CREATED','ok')}}
function quarterArchiveCard(a){let uncertain=(a.tools||[]).some(t=>t.toolStatus==='Archived'&&!t.quarterCloseStatus&&!t.preArchiveStatus&&!t.finalStatus);let fam={};(a.tools||[]).forEach(t=>{let f=t.codename||'UNKNOWN';fam[f]=fam[f]||{total:0,shipped:0,left:0};fam[f].total++;if(fiSummaryStatus(t)==='Shipped')fam[f].shipped++;else fam[f].left++});return `<section class="panel quarter-archive-card"><h2>${esc(a.quarter)} QUARTER CLOSE SUMMARY</h2>${uncertain?`<div class="b752-archive-warning">HISTORICAL DATA NEEDS VERIFICATION: Archived tool records do not retain a confirmed pre-archive shipping status. The shipped totals below may be incorrect. Restore from a verified quarter-close backup; no records were changed.</div>`:''}<div class="quarter-archive-head"><div><b class="quarter-archive-result ${a.left===0?'complete':'incomplete'}">${a.left===0?'MISSION COMPLETE — ALL TOOLS SHIPPED':`QUARTER ENDED — ${a.left} TOOL${a.left===1?'':'S'} DID NOT SHIP${a.missedUtids?.length?' · '+a.missedUtids.join(' · '):''}`}</b></div><div><strong>${a.shipped} / ${a.total}</strong><small>TOOLS SHIPPED</small></div></div><div class="quarter-archive-families">${Object.entries(fam).sort().map(([f,x])=>`<div><b>${esc(f).toUpperCase()}</b><span>${x.shipped} OF ${x.total} SHIPPED</span></div>`).join('')}</div><div class="quarter-archive-actions"><button class="btn" data-quarter-archive="${esc(a.quarter)}">OPEN FINAL TOOL LIST</button><small>AUTOMATIC SNAPSHOT · ${esc(fmtDate(String(a.createdAt||'').slice(0,10)))}</small></div></section>`}
function fiSummaryStatus(t){
  const status=toolRecordStatus(t);
  if(status==='Shipped'||(status==='Archived'&&
      ([t.preArchiveStatus,t.quarterCloseStatus,t.finalStatus].some(value=>canonicalToolStatus(value)==='Shipped')||!!t.shippedAt)))return 'Shipped';
  if(status==='Packing')return 'Packing';
  if(['FI','Powered Down'].includes(status))return 'In FI';
  return 'Waiting';
}
function quarterPanel(q=summaryViewQuarter(),gridOnly=false){
  let a=summaryTools(q),
      c=s=>a.filter(t=>fiSummaryStatus(t)===s).length,
      sh=c('Shipped'),
      base=Number(state.config?.plannedCount)||0,
      pulled=state.tools.filter(t=>pulledInto(t,q)).length,
      pushed=state.tools.filter(t=>pushedFrom(t,q)).length,
      updated=base>0?Math.max(0,base+pulled-pushed):0;

  let box=(cls,label,val,active=true,key='')=>`<button type="button" class="summary-box quarter-status-badge ${cls} ${active?'':'summary-disabled'} live-status-drilldown" data-status-drilldown="${esc(key)}" data-status-quarter="${esc(q)}" title="Open ${esc(label)} tool list"><span>${label}</span><b>${active?val:0}</b></button>`;

  const grid=`<div class="summary-grid">
      ${box('summary-quarter',`${q} TOOLS`,a.length,true,'quarter')}
      ${box('summary-pulled',`PULLED INTO ${q}`,pulled,pulled>0,'pulled')}
      ${box('summary-pushed','PUSHED OUT',pushed,pushed>0,'pushed')}
      ${box('summary-planned',`UPDATED ${q} TOOLS`,updated,base>0,'planned')}
      ${box('status-waiting','NOT IN FI',c('Waiting'),true,'waiting')}
      ${box('status-infi','IN FI',a.filter(t=>fiSummaryStatus(t)==='In FI').length,true,'infi')}
      ${box('status-packing','PACKING',c('Packing'),true,'packing')}
      ${box('status-shipped','SHIPPED',sh,true,'shipped')}
    </div>`;
  if(gridOnly)return grid;

  let mystery=familyNames(q).map(f=>{
    let fam=a.filter(t=>String(t.codename||'').toLowerCase()===f.toLowerCase()),
        shipped=fam.filter(t=>fiSummaryStatus(t)==='Shipped').length,
        unlocked=fam.length>0&&shipped===fam.length;
    return `<button class="quarter-mystery-box ${unlocked?'unlocked':'locked'}" data-reveal="${esc(f)}" type="button" title="${unlocked?'Open celebration':'Ships all '+f+' tools to unlock'}">
      <b>${esc(f).toUpperCase()}</b>
      <small>${unlocked?'🎁 UNLOCKED':'🔒 '+shipped+'/'+fam.length+' SHIPPED'}</small>
    </button>`;
  }).join('');

  return `<section class="panel quarter-live-panel">
    ${grid}
    <div class="quarter-mystery-strip">
      <div class="quarter-mystery-grid">${mystery||'<span class="muted">No active tool families.</span>'}</div>
    </div>
  </section>`;
}

function quarterStatusToolSet(key,q=summaryViewQuarter()){
  let a=summaryTools(q);
  if(key==='quarter')return a;
  if(key==='pulled')return state.tools.filter(t=>pulledInto(t,q));
  if(key==='pushed')return state.tools.filter(t=>pushedFrom(t,q));
  if(key==='planned')return a;
  if(key==='waiting')return a.filter(t=>fiSummaryStatus(t)==='Waiting');
  if(key==='infi')return a.filter(t=>fiSummaryStatus(t)==='In FI');
  if(key==='packing')return a.filter(t=>fiSummaryStatus(t)==='Packing');
  if(key==='shipped')return a.filter(t=>fiSummaryStatus(t)==='Shipped');
  return [];
}
function quarterStatusDrilldownTitle(key,q=summaryViewQuarter()){let m={quarter:`${q} TOOLS`,pulled:`PULLED INTO ${q}`,pushed:'PUSHED OUT',planned:`UPDATED ${q} TOOLS`,waiting:'NOT IN FI',infi:'IN FI',packing:'PACKING',shipped:'SHIPPED'};return m[key]||'TOOLS'}
function quarterStatusDrilldown(key,q=summaryViewQuarter()){
  let tools=quarterStatusToolSet(key,q),title=quarterStatusDrilldownTitle(key,q),base=Number(state.config?.plannedCount)||0,pulled=quarterStatusToolSet('pulled',q).length,pushed=quarterStatusToolSet('pushed',q).length,updated=base>0?Math.max(0,base+pulled-pushed):0;
  let note=key==='planned'&&base>0&&updated!==tools.length?`<div class="status-drilldown-note">UPDATED PLAN COUNT: <b>${updated}</b> · CURRENT ${q} TOOL RECORDS: <b>${tools.length}</b></div>`:'';
  let rows=tools.map(t=>{let p=priorityBadgeInfo(t),rank=p.rank||0,latest=String(t.latestStatus||'No latest status entered.').split(/\n/).filter(Boolean)[0]||'No latest status entered.';return `<button type="button" class="status-drilldown-row" data-carousel-jump="${esc(t.id)}"><span class="status-drilldown-id">${esc(t.id)}</span><span>${rank?`#${rank} ${esc(p.tier)}`:'NOT RANKED'}</span><span>${esc(t.codename||'—')} · ${esc(t.model||'—')}</span><span>${esc(t.customer||'NO CUSTOMER')}</span><span>${esc(fmtDate(t.shipDate))}</span><span>${esc(fiSummaryStatus(t))}</span><small>${esc(latest)}</small></button>`}).join('');
  modal(`<div class="status-drilldown-modal"><h2>${esc(title)} · ${tools.length} TOOL${tools.length===1?'':'S'}</h2>${note}<div class="status-drilldown-head"><b>UTID</b><b>PRIORITY</b><b>TYPE / MODEL</b><b>CUSTOMER</b><b>SHIP DATE</b><b>STATE</b></div><div class="status-drilldown-list">${rows||`<div class="status-drilldown-empty">NO TOOLS CURRENTLY IN THIS STATUS</div>`}</div><div class="modal-actions"><button class="btn" data-modal-cancel>CLOSE</button></div></div>`);
}
function presentationQuarterPanel(){
  const q=summaryViewQuarter();
  let a=summaryTools(q),
      c=st=>a.filter(t=>fiSummaryStatus(t)===st).length,
      sh=c('Shipped'),
      pct=a.length?Math.round(sh/a.length*100):0,
      base=Number(state.config?.plannedCount)||0,
      pulled=state.tools.filter(t=>pulledInto(t,q)).length,
      pushed=state.tools.filter(t=>pushedFrom(t,q)).length,
      updated=base>0?Math.max(0,base+pulled-pushed):0,
      qt=quarterTimeProgress(),
      n=carouselTools().length||0;
  let box=(cls,label,val,active=true,key='')=>`<button type="button" class="summary-box quarter-status-badge ${cls} ${active?'':'summary-disabled'} live-status-drilldown" data-status-drilldown="${esc(key)}" title="Open ${esc(label)} tool list"><span>${label}</span><b>${active?val:0}</b></button>`;
  return `<section class="panel quarter-live-panel presentation-quarter-panel">
    <div class="summary-grid">
      ${box('summary-quarter',`${state.quarter} TOOLS`,a.length,true,'quarter')}
      ${box('summary-pulled',`PULLED INTO ${state.quarter}`,pulled,pulled>0,'pulled')}
      ${box('summary-pushed','PUSHED OUT',pushed,pushed>0,'pushed')}
      ${box('summary-planned',`UPDATED ${state.quarter} TOOLS`,updated,base>0,'planned')}
      ${box('status-waiting','NOT IN FI',c('Waiting'),true,'waiting')}
      ${box('status-infi','IN FI',a.filter(t=>fiSummaryStatus(t)==='In FI').length,true,'infi')}
      ${box('status-packing','PACKING',c('Packing'),true,'packing')}
      ${box('status-shipped','SHIPPED',sh,true,'shipped')}
    </div>
    <nav class="presentation-inline-nav presentation-tool-nav" aria-label="Presentation tool controls">
      <button class="presentation-nav-cell" data-carousel="prev" type="button" ${n?'':'disabled'}>◀ PREVIOUS TOOL</button>
      <span class="presentation-nav-cell presentation-nav-count">${n?liveIndex+1:0} / ${n}</span>
      <button class="presentation-nav-cell presentation-tool-playpause" data-carousel="${livePaused?'play':'pause'}" type="button" ${n?'':'disabled'}><span>${esc(state.quarter)} TOOLS ${livePaused?'PLAY':'PAUSE'}</span></button>
      <button class="presentation-nav-cell" data-carousel="next" type="button" ${n?'':'disabled'}>NEXT TOOL ▶</button>
      <button class="presentation-nav-cell b1217-hybrid-button" data-presentation-view="hybrid" type="button">HYBRID MODE</button><button class="presentation-nav-cell" type="button" data-presentation-exit="1">EXIT PRESENTATION</button>
    </nav>
  </section>`;
}
function toolPresentationNav(){
  let n=carouselTools().length||0;
  return `<nav class="presentation-inline-nav presentation-tool-nav presentation-mode-switchbar" aria-label="Tool presentation controls">
    <button class="presentation-nav-cell" data-carousel="prev" type="button" ${n?'':'disabled'}>◀ PREVIOUS TOOL</button>
    <span class="presentation-nav-cell presentation-nav-count">${n?liveIndex+1:0} / ${n}</span>
    <button class="presentation-nav-cell presentation-tool-playpause" data-carousel="${livePaused?'play':'pause'}" type="button" ${n?'':'disabled'}><span>${esc(state.quarter)} TOOLS ${livePaused?'PLAY':'PAUSE'}</span></button>
    <button class="presentation-nav-cell" data-carousel="next" type="button" ${n?'':'disabled'}>NEXT TOOL ▶</button>
    <button class="presentation-nav-cell presentation-switch-view" data-presentation-view="summary" type="button">${esc(state.quarter)} SUMMARY</button>
    <button class="presentation-nav-cell b1217-hybrid-button" data-presentation-view="hybrid" type="button">HYBRID MODE</button><button class="presentation-nav-cell" type="button" data-presentation-exit="1">EXIT PRESENTATION</button>
  </nav>`;
}
function quarterDayUrgency(days){days=Number(days)||0;if(days<=7)return'critical';if(days<=14)return'warning';if(days<=30)return'caution';return'good'}
function quarterToolUrgency(left,days){left=Number(left)||0;days=Math.max(0,Number(days)||0);if(left<=0)return'complete';let pace=days/left;if(days<=7||pace<2)return'critical';if(days<=14||pace<4)return'warning';if(days<=30||pace<7)return'caution';return'good'}
function cc48QuarterHero(q,a,sh,left,qt,withCountdownWell=false){const shippedPct=a.length?Math.round(sh/a.length*100):0;const openWell=withCountdownWell?'<div class="cc82-countdown-well">':'';
  const closeWell=withCountdownWell?'</div>':'';
  return `<section class="quarter-summary-hero ${qt.ended?'quarter-ended':''} ${qt.finalDay?'quarter-final-day':''}">
      <div class="quarter-hero-metric tools-left urgency-${qt.ended?(left===0?'complete':'critical'):quarterToolUrgency(left,qt.remaining)}"><small>${qt.ended?(left===0?esc(q)+' MISSION COMPLETE':esc(q)+' QUARTER CLOSE'):esc(q)+' TOOLS LEFT TO SHIP'}</small>${openWell}<strong>${qt.ended&&left===0?'✓':left}</strong><div class="hero-progress"><div class="track"><div class="fill hero-tools-fill" style="width:${shippedPct}%"></div><span class="bar-value"><span>${sh} OF ${a.length} TOOLS SHIPPED</span><i aria-hidden="true"></i><span>${qt.ended?(left===0?'ALL TOOLS SHIPPED':left+' TOOL'+(left===1?'':'S')+' DID NOT SHIP'):(left+' TOOL'+(left===1?'':'S')+' LEFT TO SHIP')}</span></span></div></div>${closeWell}</div>
      <div class="quarter-hero-metric days-left urgency-${qt.ended?'complete':qt.finalDay?'critical':quarterDayUrgency(qt.remaining)}"><small>${qt.ended?esc(q)+' QUARTER ENDED':qt.notStarted?esc(q)+' STARTS SOON':qt.finalDay?esc(q)+' LAST DAY OF THE QUARTER':esc(q)+' DAYS REMAINING'}</small>${openWell}<strong>${qt.ended?'ENDED':qt.finalDay?'FINAL DAY':esc(String(qt.remaining))}</strong><div class="hero-progress"><div class="track"><div class="fill quarter-days" style="width:${qt.pct}%"></div><span class="bar-value"><span>DAY ${qt.elapsed} OF ${qt.total}</span><i aria-hidden="true"></i><span>${qt.ended?'QUARTER ENDED':qt.notStarted?'QUARTER NOT STARTED':qt.finalDay?'QUARTER ENDS TODAY':(qt.remaining+' DAY'+(qt.remaining===1?'':'S')+' LEFT')}</span></span></div></div>${closeWell}</div>
    </section>`;}
function presentationQuarterOverview(q,tools,shipped,left,time){
  return `<div class="cc48-quarter-top">${cc48QuarterHero(q,tools,shipped,left,time,true)}${banner44(group44(q))}${quarterPanel(q,true)}</div>`;
}
function quarterSummaryView(presentation=false,q=summaryViewQuarter()){
  let a=summaryTools(q),sh=a.filter(t=>fiSummaryStatus(t)==='Shipped').length,left=Math.max(0,a.length-sh),qt=quarterTimeProgress(q);
  let familyCount=Math.max(1,familyNames(q).length),
      heroHeight=familyCount<=3?285:familyCount===4?270:familyCount===5?250:familyCount===6?230:familyCount===7?215:200,
      familyFont=familyCount<=3?30:familyCount<=4?27:familyCount<=6?24:familyCount<=7?21:familyCount<=9?18:16,
      familyNumber=familyCount<=3?29:familyCount<=4?26:familyCount<=6?23:familyCount<=7?21:familyCount<=9?19:17,
      familyImage=familyCount<=3?72:familyCount<=4?64:familyCount<=6?54:familyCount<=7?48:familyCount<=9?40:34,
      revealSize=familyCount<=3?34:familyCount<=4?31:familyCount<=6?28:familyCount<=7?25:familyCount<=9?22:20,
      heroNumber=familyCount<=3?166:familyCount<=4?158:familyCount<=6?148:familyCount<=7?136:familyCount<=9?122:108,
      maxFamilyTools=Math.max(1,...familyNames(q).map(f=>summaryTools(q).filter(t=>String(t.codename||'').toLowerCase()===f.toLowerCase()).length)),
      systemPct=Math.min(50,30+Math.max(0,maxFamilyTools-6)*3),
      otherPct=100-systemPct,
      otherWeight=.82+1+1+1+1+1.75+.68,
      colPct=w=>(otherPct*w/otherWeight).toFixed(3)+'%',
      vars=`--family-count:${familyCount};--max-family-tools:${maxFamilyTools};--summary-system-col:${systemPct}%;--summary-total-col:${colPct(.82)};--summary-waiting-col:${colPct(1)};--summary-infi-col:${colPct(1)};--summary-packing-col:${colPct(1)};--summary-shipped-col:${colPct(1)};--summary-progress-col:${colPct(1.75)};--summary-reveal-col:${colPct(.68)};--summary-hero-height:${heroHeight}px;--family-name-size:${familyFont}px;--family-number-size:${familyNumber}px;--family-image-height:${familyImage}px;--family-reveal-size:${revealSize}px;--summary-hero-number:${heroNumber}px`;
  let shippedPct=a.length?Math.round(sh/a.length*100):0,remainingIds=a.filter(t=>fiSummaryStatus(t)!=='Shipped').map(t=>String(t.id)),idLimit=Math.max(1,Number(state.config?.brain?.listUtidsAt)||5),idLine=remainingIds.length&&remainingIds.length<=idLimit?` · ${remainingIds.join(' · ')}`:'';
  const sharedOverview=presentation||(route.center==='operations'&&route.sub==='summary');
  const overview=sharedOverview?presentationQuarterOverview(q,a,sh,left,qt):cc48QuarterHero(q,a,sh,left,qt)+banner44(group44(q))+quarterPanel(q);
  const core=`${overview}<section class="quarter-summary-family-wrap">${familyPanel(q)}</section>`;
  if(!presentation){
    return `<div class="quarter-summary-master-viewport"><div class="quarter-summary-presentation quarter-summary-master${sharedOverview?' cc88-quarter-summary cc84-presentation-overview':''}" style="${vars}">${core}</div></div>`;
  }
  return `<div class="quarter-summary-presentation quarter-summary-master cc84-quarter-summary cc84-presentation-overview" style="${vars}">
    ${core}
    <nav class="presentation-inline-nav quarter-summary-switchbar" aria-label="Quarter summary presentation controls">
      ${lifecycleQuarters().map(sq=>`<button class="presentation-nav-cell" data-presentation-tool-quarter="${esc(sq)}" type="button">${esc(sq)} TOOLS</button><button class="presentation-nav-cell presentation-quarter-link ${sq===q?'active':''}" data-summary-quarter="${esc(sq)}" type="button">${esc(sq)} SUMMARY</button>`).join('')}
      <button class="presentation-nav-cell b1217-hybrid-button" data-presentation-view="hybrid" type="button">HYBRID MODE</button><button class="presentation-nav-cell" type="button" data-presentation-exit="1">EXIT PRESENTATION</button>
    </nav>
  </div>`;
}
function familyNames(q=summaryViewQuarter()){let names=[];summaryTools(q).forEach(t=>{let n=String(t.codename||'UNKNOWN').trim();if(n&&!names.some(x=>x.toLowerCase()===n.toLowerCase()))names.push(n)});return names.sort((a,b)=>a.localeCompare(b))}
function toolPhotoIcon(t,detail=''){
  const status=fiSummaryStatus(t),shipped=status==='Shipped',img=individualToolPhoto(t)||familyImage(t);
  const alias=String(t.alias||'').trim()||String(t.id||'');
  const label=`${alias}${alias!==t.id?' · '+t.id:''} · ${status}${detail&&detail.toUpperCase()!==status.toUpperCase()?' · '+detail:''}`;
  const attrs=t.toolStatus==='Archived'?'data-archived-tool':'data-tool';
  return `<button type="button" class="family-tool-icon mini-tool-photo ${shipped?'is-shipped':''}" ${attrs}="${esc(t.id)}" title="${esc(label)}" aria-label="Open ${esc(label)}">
    <span class="mini-tool-alias">${esc(alias)}</span>
    <span class="mini-tool-image"><img src="${esc(img)}" alt="">${shipped?'<span class="family-tool-x" aria-hidden="true">×</span>':''}</span>
  </button>`;
}
function familyPanel(q=summaryViewQuarter()){let rows=familyNames(q).map(f=>{let a=summaryTools(q).filter(t=>String(t.codename||'').toLowerCase()===f.toLowerCase()),c=s=>a.filter(t=>fiSummaryStatus(t)===s).length,p=a.length?Math.round(c('Shipped')/a.length*100):0,ok=a.length&&p===100;let fleet=a.map(t=>toolPhotoIcon(t)).join('');return `<div class="family-matrix"><div class="family-cell name"><span>${esc(f).toUpperCase()}</span><div class="family-tool-fleet" style="--fleet-count:${a.length}">${fleet}</div></div><div class="family-cell family-total">${a.length}</div><div class="family-cell status-waiting">${c('Waiting')}</div><div class="family-cell status-infi">${a.filter(t=>fiSummaryStatus(t)==='In FI').length}</div><div class="family-cell status-packing">${c('Packing')}</div><div class="family-cell status-shipped">${c('Shipped')}</div><div class="family-cell family-progress"><div class="track labeled-track"><div class="fill green" style="width:${p}%"></div><span>${c('Shipped')} OF ${a.length} SHIPPED</span></div></div><button type="button" class="reveal-btn ${ok?'unlocked':'locked'}" data-reveal="${esc(f)}" data-reveal-quarter="${esc(q)}" title="${ok?'Open '+esc(f)+' Mystery Box':esc(f)+' reveal locked'}" aria-label="${ok?'Open '+esc(f)+' Mystery Box':esc(f)+' reveal locked'}">${ok?'🎁':'🔒'}</button></div>`}).join('');return `<section class="panel family-panel-v526"><div class="family-matrix header"><b>SYSTEM</b><b>TOTAL</b><b>NOT IN FI</b><b>IN FI</b><b>PACKING</b><b>SHIPPED</b><b>SHIPPING PROGRESS</b><b>REVEAL</b></div><div class="family-rows-scroll">${rows||'<p class="muted">No active tool families.</p>'}</div></section>`}
function statusSnapshot(){let d=fmtDate(today()),views=[{name:`SYSTEM STATUS · ${d}`,source:['status','weekday'],html:`<div class="snapshot-scroll snapshot-status">${snapshotDisplay(statusEmail('Weekday'))}</div>`},{name:`SYSTEM PRIORITIES · ${d}`,source:['priority','weekday'],html:`<div class="snapshot-scroll">${snapshotDisplay(priorityView('weekday',false))}</div>`},{name:`SYSTEM SHIPPING SCHEDULE · ${d}`,source:['shipping','home'],html:`<div class="snapshot-scroll">${snapshotDisplay(shippingView(true))}</div>`},{name:`SYSTEMS REQUIRING ATTENTION · ${d}`,source:['action','open'],html:`<div class="snapshot-scroll snapshot-focus">${snapshotDisplay(operationalFocus())}</div>`},{name:'',hideTitle:true,source:['operations','summary'],html:`<div class="snapshot-scroll snapshot-quarter-summary">${snapshotDisplay(quarterSummaryView(false,state.quarter))}</div>`},{name:`FI CYCLE TIME STATUS · ${d}`,source:['cycle','home'],html:`<div class="snapshot-scroll snapshot-cycle">${cycleTimeView()}</div>`}];snapshotIndex=((snapshotIndex%views.length)+views.length)%views.length;let v=views[snapshotIndex],clickable=Array.isArray(v.source);return `<section class="panel snapshot-panel ${clickable?'snapshot-source':'snapshot-static'}">${clickable?`<button class="snapshot-source-button" data-source-center="${v.source[0]}" data-source-sub="${v.source[1]}" title="Open source center">↗</button>`:''}${v.hideTitle?'':`<div class="snapshot-title">${esc(v.name)}</div>`}<div class="snapshot-body ${v.hideTitle?'snapshot-body-no-title':''}">${v.html}</div></section>`}
function cycleAverageDays(t){return Math.max(0,Number(state.config?.cycleAverages?.[t.codename])||0)}
function daysBetween(a,b=today()){if(!a)return 0;let x=new Date(a+'T12:00:00'),y=new Date((b||today())+'T12:00:00');if(isNaN(x)||isNaN(y))return 0;return Math.max(0,Math.floor((y-x)/86400000))}
function actualCycleDays(t){const start=shippingPlanDate(t.fiHandoffDate),end=shippingPlanDate(t.fiPoweredDownDate)||shippingPlanDate(t.poweredDownDate);return !start||!end&&['Packing','Powered Down','Shipped'].includes(t.toolStatus)?0:Math.max(0,dayDiff11(start,end||today()))}
function cycleHealth(t){let avg=cycleAverageDays(t),actual=actualCycleDays(t);if(['Packing','Powered Down','Shipped'].includes(t.toolStatus)&&!/DAY/.test(lifecycle11(t).cycle))return ['CHECK DATES','neutral'];if(!t.fiHandoffDate)return['NOT STARTED','neutral'];if(!avg)return['TARGET TBD','neutral'];let r=actual/avg;if(r>1)return['OVER AVERAGE','behind'];if(r>=.85)return['APPROACHING AVERAGE','on'];return['WITHIN AVERAGE','ahead']}
function nextStepLabel(t){if(t.toolStatus==='OPI')return'OI HANDOFF';if(t.toolStatus==='OI')return'FI HANDOFF';if(t.toolStatus==='Engineering')return'RETURN TO FI';if(t.toolStatus==='FI')return nextFiMilestone(t);if(t.toolStatus==='Powered Down')return'START PACKING';if(t.toolStatus==='Packing')return shippingStep(t);if(t.toolStatus==='Shipped')return'SHIPPING COMPLETE';return'TBD'}
function forecastNextDate(t){if(t.nextForecastDate)return t.nextForecastDate;if(t.toolStatus==='OI'&&t.microStart)return t.microStart;if(t.toolStatus==='FI'&&t.microComplete){let d=dateOnly(t.microComplete);return isoDate(addDays(d,1))}return''}
function forecastTargetCode(t){
  let route=routeFor(t),saved=String(t.forecastChecklist||'').trim();
  if(saved&&route.some(([c])=>c===saved))return saved;
  if(t.toolStatus==='FI'){
    let idx=Math.max(0,checklistIndex(t,t.currentChecklist));
    return (route[Math.min(route.length-1,idx+1)]||route[idx]||route[0]||[])[0]||'';
  }
  return t.currentChecklist||((route[0]||[])[0]||'');
}
function forecastTargetLabel(t){let c=forecastTargetCode(t);return checklistLabel(t,c)}
function calculatedForecastDate(t,targetCode=forecastTargetCode(t)){
  const route=routeFor(t),cur=checklistIndex(t,t.currentChecklist),target=checklistIndex(t,targetCode);
  if(!targetCode||target<0||cur<0)return '';
  if(target<=cur)return today();
  const steps=target-cur,avg=cycleAverageDays(t),now=dateOnly(today());
  if(avg>0&&route.length>1)return isoDate(addDays(now,Math.max(1,Math.ceil(avg*steps/(route.length-1)))));
  if(t.shipDate){const available=Math.ceil((dateOnly(t.shipDate)-now)/86400000);if(available>0)return isoDate(addDays(now,Math.max(1,Math.ceil(available*steps/Math.max(1,route.length-1-cur)))));}
  if(t.microSchedule&&t.microComplete){const micro=checklistIndex(t,t.microSchedule),end=dateOnly(t.microComplete);if(micro>=target&&micro>cur&&end>now){const total=Math.ceil((end-now)/86400000);return isoDate(addDays(now,Math.max(1,Math.ceil(total*steps/(micro-cur)))));}}
  return '';
}
function forecastTargetProgress(t){const r=routeFor(t),idx=checklistIndex(t,forecastTargetCode(t));return idx<0?0:Math.round(100*(idx+1)/Math.max(1,r.length));}
function forecastTargetStatus(t){const target=forecastTargetCode(t),date=calculatedForecastDate(t,target);return {date,progress:forecastTargetProgress(t),description:'TARGET: '+checklistLabel(t,target)+' · '+(date?'EXPECTED '+fmtDate(date):'DATE TBD — SET CYCLE TARGET OR FUTURE SHIP DATE')};}

function forecastChecklistModal(id){
  let t=state.tools.find(x=>x.id===id);if(!t)return;
  let selected=forecastTargetCode(t),route=routeFor(t);
  modal(`<div class="modal-form forecast-picker-modal"><h2>FI FORECAST TARGET — ${esc(t.id)}</h2><p class="helper"><b>CURRENT FI CHECKLIST: ${esc(checklistLabel(t,t.currentChecklist))}</b><br>Select any FI checklist to calculate when this tool is expected to reach that checklist. This changes the forecast target only; it does not change Official FI status or progress.</p><div class="forecast-picker-list">${route.map(([code,name],i)=>`<button class="forecast-picker-row ${code===selected?'selected':''}" data-select-forecast-checklist="${esc(code)}" data-forecast-tool="${esc(t.id)}"><span class="forecast-picker-order">${i+1}</span><span><b>${esc(code)}</b><small>${esc(name)}</small></span>${code===selected?'<em>CURRENT TARGET</em>':'<em>SELECT</em>'}</button>`).join('')}</div></div>`)
}
function cycleTimeView(){let a=quarterLifecycleTools('cycle');let rows=a.map(t=>{let actual=actualCycleDays(t),avg=cycleAverageDays(t),pct=avg?Math.round(actual/avg*100):0,[health,cls]=cycleHealth(t),shipped=t.toolStatus==='Shipped',over=avg?Math.max(0,actual-avg):0,label=avg?`${actual} / ${avg} DAYS · ${pct}%${over?` · +${over} OVER`:''}`:'TARGET TBD';return `<tr><td><b>${esc(t.id)}</b>${isCarryoverTool(t)?'<small class="cycle-carryover">CARRYOVER</small>':''}</td><td>${esc(t.codename||t.family||'')}</td><td>${esc(fmtDate(t.fiHandoffDate)||'—')}</td><td>${t.fiHandoffDate?`${shipped?'FINAL':'DAY'} ${actual}`:'NOT STARTED'}</td><td>${avg?avg+' DAYS':'TBD'}</td><td><div class="track labeled-track cycle-progress-track"><div class="fill ${shipped?(pct<=100?'green':'red'):(pct>100?'red':pct>=85?'amber':'green')}" style="width:${Math.min(100,pct)}%"></div><span>${esc(label)}</span></div></td><td class="cycle-health ${shipped?'complete':cls}">${shipped?'SHIPPED · FINAL LOCKED':esc(health)}</td><td>${esc(nextStepLabel(t))}${shipped&&confirmedShipDate(t)?`<small>SHIPPED ${esc(fmtDate(confirmedShipDate(t)))}</small>`:forecastNextDate(t)?`<small>FORECAST ${esc(fmtDate(forecastNextDate(t)))}</small>`:''}</td></tr>`});let ahead=a.filter(t=>cycleHealth(t)[1]==='ahead').length, behind=a.filter(t=>cycleHealth(t)[1]==='behind').length, on=a.length-ahead-behind;let summary=`<div class="b7-center-kpis"><div class="b7-kpi"><span>ACTIVE CYCLE TOOLS</span><strong>${a.length}</strong></div><div class="b7-kpi"><span>AHEAD OF TARGET</span><strong>${ahead}</strong></div><div class="b7-kpi"><span>ON TARGET / OTHER</span><strong>${on}</strong></div><div class="b7-kpi"><span>BEHIND TARGET</span><strong>${behind}</strong></div></div><div class="b7-center-heading"><h2>CYCLE TIME · TOOL-BY-TOOL STATUS</h2><p>Elapsed FI days compared with management targets. Select a tool from the Tool Center to edit its record.</p></div>`;return summary+`<section class="panel cycle-time-frame"><table class="data-table cycle-time-table"><thead><tr><th>TOOL</th><th>TYPE</th><th>FI HANDOFF</th><th>CURRENT CYCLE</th><th>AVG CYCLE</th><th>CYCLE PROGRESS</th><th>STATUS</th><th>NEXT STEP / FORECAST</th></tr></thead><tbody>${rows.join('')||'<tr><td colspan="8">No active FI workload tools.</td></tr>'}</tbody></table></section>`}
function liveTone(t,pf){if(t.toolStatus==='Shipped')return 'perf-green';if(t.toolStatus==='Packing')return 'perf-cyan';if(t.toolStatus==='Powered Down')return 'perf-green';if(['OPI','OI','Engineering'].includes(t.toolStatus))return t.toolStatus==='Engineering'?'perf-orange':'perf-neutral';if(t.toolStatus==='FI')return pf==='BEHIND'?'perf-red':pf==='AHEAD'?'perf-purple':'perf-green';return 'perf-neutral'}
function missingValue(v){let x=String(v||'').trim().toUpperCase();return !x||['N/A','NA','TBD','UNKNOWN','—','-'].includes(x)}
function availabilityActive(status,value){return String(status||'Not Available')!=='Available'||missingValue(value)}
/* V6.5.0 — BRAIN V1 / CENTRAL TOOL STATE ENGINE
   User-entered facts stay authoritative in localStorage. The brain derives display state at render time.
   No derived badge/attention values are written back to production data. */
function lampLimitFor(t){
  let c=String(t.codename||'').trim().toLowerCase();
  if(['regera','celestiq','targa','taycan','boxster','macan'].includes(c))return 672;
  if(['zephyr','vanquish','panamera'].includes(c))return 1000;
  return 0;
}
function lampBrainState(t){
  let hours=Math.max(0,Number(t.lamp)||0),limit=lampLimitFor(t),remaining=limit?limit-hours:null;
  if(String(t.lampState||'ON').toUpperCase()==='OFF')return {label:'LAMP',state:'LAMP OFF',active:true,tone:'critical',hours,limit,remaining};
  if(!limit)return {label:'LAMP',state:`LAMP ${hours} HRS`,active:true,tone:'complete',hours,limit:0,remaining:null};
  if(remaining<=5)return {label:'LAMP',state:`SWAP LAMP · ${hours} HRS`,active:true,tone:'critical',hours,limit,remaining};
  if(remaining<=50)return {label:'LAMP',state:`SWAP LAMP SOON · ${hours} HRS`,active:true,tone:'attention',hours,limit,remaining};
  return {label:'LAMP',state:`LAMP ${hours} HRS`,active:true,tone:'complete',hours,limit,remaining};
}
function lampRequestBrainState(t){
  let lamp=lampBrainState(t),hours=Math.max(0,Number(t.lamp)||0);
  let warningNow=!!lamp.limit&&lamp.remaining<=50;
  let active=hours>0&&(!!t.lampRequestLatched||warningNow);
  return {label:'REQUEST LAMP',state:active?'REQUEST LAMP':'REQUEST LAMP',active,tone:active?'critical':'idle',hours,limit:lamp.limit,remaining:lamp.remaining};
}
function updateLampRequestLatch(t,previousHours){
  let hours=Math.max(0,Number(t.lamp)||0),limit=lampLimitFor(t),remaining=limit?limit-hours:null;
  let oldHours=Math.max(0,Number(previousHours)||0),oldRemaining=limit?limit-oldHours:null;
  let previouslyTriggered=!!t.lampRequestLatched||(!!limit&&oldHours>0&&oldRemaining<=50);
  if(hours===0){t.lampRequestLatched=false;return}
  if(limit&&remaining<=50){t.lampRequestLatched=true;return}
  t.lampRequestLatched=previouslyTriggered;
}
function evaluateBadgeStates(t){
  let st=t.indicatorStates||{}, iron=String(t.keyTests?.ironman||'Not Run'), av=String(t.keyTests?.avData||'Not Run'), cleanup=String(t.keyTests?.sccCleanup||'Not Started'), backup=String(t.keyTests?.backup||'Not Started');
  let ctd=String(t.ctdStatus||'Need to Complete CTD Data'),ccl=String(t.cclStatus||'Verify CCL Required'),sourceRequired=String(t.sourceRequired||'TBD').toUpperCase(),sourceStatus=String(t.sourceStatus||'Not Started'),strRequired=String(t.strRequired||'TBD').toUpperCase(),strStatus=String(t.strStatus||'Not Started');
  let post=String(st.postmag||'Need to Remove Postmag'),imc=String(st.imcConfig||'Verify IMC Config'),optTest=String(st.completeOptions||'Need to Complete Options Testing'),ship=String(st.shipMeeting||'Need Ship Meeting'),laser=String(st.laser||'Verify Laser'),cal=String(st.calChips||'Need to Request Cal Chips'),thermal=String(st.thermalRack||'Verify Thermal Rack'),wafers=String(st.systemWafers||'Need to Issue System Wafer Kit'),power=String(st.poweredDown||'Confirm System Power'),ncClose=String(st.ncClose||'Need to Close All NCs'),loader=String(st.loader||'Verify Loader'),eq=String(st.eqChecklists||'Need to Complete All EQ Checklists'),chiller=String(st.chiller||'Verify Chiller'),optionFiles=String(st.optionFiles||'Need to Create Option Files'),pod=String(st.pod||'Need to Request POD');
  let postApplicable=['ZEPHYR','VANQUISH'].includes(String(t.codename||'').toUpperCase());
  if(fi200Started(t))power='System Powered Down';
  let ncAuto=automaticNcState(t);
  let result={
    options:{label:'OPTIONS',state:optSummary(t).label,active:true,tone:optSummary(t).open?'idle':'complete'},
    shipKit:{label:'SHIP KIT',state:optSummary(t,true).label,active:true,tone:optSummary(t,true).open?'idle':'complete'},
    ironman:definedBadge(t,'ironman','IRONMAN'),
    sccCleanup:definedBadge(t,'sccCleanup','SCC CLEANUP'),
    backup:definedBadge(t,'backup','SCC BACKUP'),
    ctd:definedBadge(t,'ctd','CTD DATA'),
    source:{label:'CUSTOMER SOURCE',state:sourceRequired==='NO'?'NO CUSTOMER SOURCE':(['Source Complete','Returned to FI'].includes(sourceStatus)?'CUSTOMER SOURCE COMPLETED':sourceStatus==='Not Started'||sourceRequired==='TBD'?'CUSTOMER SOURCE REQUIRED':'SOURCE IN PROGRESS'),active:sourceRequired!=='NO',tone:['Source Complete','Returned to FI'].includes(sourceStatus)?'complete':sourceRequired==='NO'?'idle':sourceStatus==='Not Started'||sourceRequired==='TBD'?'critical':'attention'},
    postmag:definedBadge(t,'postmag','POSTMAG'),
    opk:definedBadge(t,'opk','OPK'),
    optionsTesting:definedBadge(t,'optionsTesting','OPTIONS TESTING'),
    thermalRack:definedBadge(t,'thermalRack','THERMAL RACK'),
    laser:definedBadge(t,'laser','LASER'),
    lamp:lampBrainState(t),requestLamp:lampRequestBrainState(t),
    avData:definedBadge(t,'avData','ANTIVIRUS'),
    ccl:definedBadge(t,'ccl','CCL'),
    str:{label:'STR',state:strRequired==='NO'?'STR NOT REQUIRED':strStatus==='Complete'?'STR COMPLETE':strStatus==='Submitted to CA'?'STR SUBMITTED TO CA':strRequired==='YES'?'STR REQUIRED':'VERIFY STR REQUIRED',active:true,tone:strRequired==='NO'?'complete':strStatus==='Complete'?'complete':['Submitted to CA','Customer Approval Pending','Testing','Requirements Received'].includes(strStatus)?'attention':'critical'},
    wwc:definedBadge(t,'wwc','WWC'),
    imc:definedBadge(t,'imc','IMC CONFIG'),
    factd:definedBadge(t,'factd','FACTD'),
    shipMeeting:definedBadge(t,'shipMeeting','SHIP MEETING'),
    calChips:definedBadge(t,'calChips','CAL CHIPS'),
    systemWafers:{label:'SYSTEM WAFERS',state:wafers==='System Wafer Kit Issued'?'SYSTEM WAFER KIT ISSUED':['Need to Notify Planners to Transact System Wafer Kit','Need to Transact System Wafer Kit'].includes(wafers)?'NEED TO NOTIFY PLANNERS TO TRANSACT SYSTEM WAFER KIT':['Need to Update System Wafer Log','Need to Update Wafer Log'].includes(wafers)?'NEED TO UPDATE SYSTEM WAFER LOG':'NEED TO ISSUE SYSTEM WAFER KIT',active:true,tone:wafers==='System Wafer Kit Issued'?'complete':['Need to Notify Planners to Transact System Wafer Kit','Need to Transact System Wafer Kit','Need to Update System Wafer Log','Need to Update Wafer Log'].includes(wafers)?'attention':'critical'},
    ncClose:definedBadge(t,'ncClose','NCS'),
    loader:definedBadge(t,'loader','LOADER'),
    eqChecklists:definedBadge(t,'eqChecklists','EQ CHECKLISTS'),
    chiller:definedBadge(t,'chiller','CHILLER'),
    optionFiles:definedBadge(t,'optionFiles','OPTION FILES'),
    externalCables:definedBadge(t,'externalCables','EXTERNAL CABLES'),
    pod:definedBadge(t,'pod','POD'),
   };
  for(const k of ['source','str']){
   const stage=item27(t,k).stage;
   result[k].tone=stage==='done'?'complete':stage==='na'?'idle':'attention'
  }
  // Master applicability gate: before FI handoff/ownership, every operational badge is visually OFF.
  if(!fiPhaseActive(t)){
    Object.keys(result).forEach(k=>{result[k]={...result[k],active:false,tone:'idle'};});
  }
  return result;
}
function evaluateTool(t){let badges=evaluateBadgeStates(t),badgeList=Object.entries(badges).map(([key,value])=>({key,...value}));let activeBadges=badgeList.filter(x=>x.active),criticalBadges=activeBadges.filter(x=>x.tone==='critical'),attentionBadges=activeBadges.filter(x=>x.tone==='attention'||x.tone==='purple');return {tool:t,badges,badgeList,activeBadges,criticalBadges,attentionBadges,attentionCount:criticalBadges.length+attentionBadges.length}}
function indicatorState(t,key){if(key==='poweredDown')return definedBadge(t,key,'SYSTEM POWER');return evaluateTool(t).badges[key]||{label:key,state:String(key).toUpperCase(),active:false,tone:'idle'}}
const INDICATOR_KEYS=['options','shipKit','externalCables','ironman','sccCleanup','backup','ctd','source','loader','postmag','opk','optionsTesting','thermalRack','laser','lamp','avData','ccl','str','wwc','imc','factd','shipMeeting','calChips','systemWafers','ncClose','eqChecklists','chiller','optionFiles','pod'];
const INDICATOR_SLOT_KEYS=[...INDICATOR_KEYS];
const INDICATOR_CONTROL_KEYS=['driver','reduced',...INDICATOR_KEYS.filter(k=>!['lamp'].includes(k))];
function indicatorStateForSlot(t,key){return indicatorState(t,key)}
function badgeFace(x,label){return `<span class="badge-face-label">${esc(label)}</span><small class="badge-face-state">${esc(x.state||'NOT SET')}</small>`;}

function waferAdditional(t){return Object.assign({shiny:0,haze:0,dsw65:0,dsw65f:0},t?.waferTracking?.additional||{})}
function waferAdditionalTotal(t){let a=waferAdditional(t);return a.shiny+a.haze+a.dsw65+a.dsw65f}
function waferTally(t){let a=waferAdditional(t);return `S=${a.shiny} | H=${a.haze} | D65=${a.dsw65} | D65F=${a.dsw65f}`}
function waferAdditionalAccounted(t){return waferAdditionalTotal(t)>0&&!!t?.waferTracking?.accounted}
function indicatorMessage(t,key){let state=indicatorStateForSlot(t,key).state;return key==='systemWafers'?state+'\n'+waferTally(t):state}
function indicatorLamp(t,key){if(key==='shipKit')return optBadge(t,true,true);if(key==='options')return optBadge(t);let x=indicatorStateForSlot(t,key),editable=true;if(key==='lamp'){editable=true;let req=lampRequestBrainState(t);if(req.active&&x.tone==='complete')x={...x,state:`${x.state} · REQUEST LAMP`,tone:'critical'};}let attrs=key==='lamp'?` data-quick-field="lampHours" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" aria-label="Update lamp status and hours"`:editable?` data-direct-indicator="${esc(key)}" data-indicator-tool="${esc(t.id)}" role="button" tabindex="0" aria-label="Update ${esc(x.label)}"`:` aria-label="${esc(x.label)} automatic status"`;if(key==='systemWafers'){let total=waferAdditionalTotal(t),lower=total===0?'clear':waferAdditionalAccounted(t)?'accounted':'outstanding';return `<div class="fi-indicator-lamp wafer-dual ${x.active?'on':'off'} direct-editable" title="SYSTEM WAFERS — click to update additional wafer counters"${attrs}><span class="wafer-kit-half ${x.tone}"><span class="fi-indicator-message">${esc(x.state)}</span></span><span class="wafer-extra-half ${lower}"><span class="fi-indicator-message">${esc(waferTally(t))}${lower==='accounted'?' ✓':''}</span></span></div>`;}return `<div class="fi-indicator-lamp ${x.active?'on':'off'} ${x.tone} ${editable?'direct-editable':'automatic-badge'}" title="${esc(x.label)}${editable?' — click to open source / badge control':''}"${attrs}><span class="fi-indicator-message">${esc(indicatorMessage(t,key))}</span></div>`}
function fiMilestoneBadge(t,key,label){let date=key==='fiHandoffDate'?t.fiHandoffDate:t.fiPoweredDownDate;return `<div class="fi-indicator-lamp fi-milestone-badge ${date?'complete':'idle'} direct-editable" data-fi-milestone="${key}" data-fi-milestone-tool="${esc(t.id)}" role="button" tabindex="0" title="Edit ${label} in Tool Editor"><span class="fi-indicator-message"><b>${label}</b><small>${date?esc(date):'NOT RECORDED'}</small></span></div>`}
function fiDateBadgeRow(t,live=false){return `<div class="b783-date-row" aria-label="FI milestone dates">${[['fiHandoffDate','FI HANDOFF DATE'],['fiPoweredDownDate',live?'POWERED DOWN DATE':'FI POWERED DOWN DATE']].map(([key,label])=>{const value=key==='fiHandoffDate'?t.fiHandoffDate:(t.fiPoweredDownDate||t.poweredDownDate);return `<button type="button" class="b783-date-badge b761-uniform-badge ${value?'recorded':'pending'}" data-fi-milestone="${key}" data-fi-milestone-tool="${esc(t.id)}" title="Edit ${label} in Tool Editor" ${live?'':'style="display:grid!important;grid-template-columns:minmax(0,44%) minmax(0,56%)!important;align-items:center!important;justify-items:stretch!important;gap:5px!important;text-align:left!important;flex-direction:row!important;"'}><span ${live?'':'style="display:block!important;grid-column:1!important;justify-self:start!important;text-align:left!important;width:auto!important;max-width:100%!important;margin:0!important;"'}>${esc(customBadgeLabel(key,label))}</span><strong ${live?'':'style="display:block!important;grid-column:2!important;justify-self:end!important;text-align:right!important;width:auto!important;max-width:100%!important;margin:0!important;overflow-wrap:anywhere!important;"'}>${value?esc(fmtDate(value)):'NOT RECORDED'}</strong></button>`}).join('')}</div>`}
function indicatorDisplayPanel(t){return `<section class="utc-indicator-display"><div class="utc-indicator-grid">${INDICATOR_SLOT_KEYS.map(k=>indicatorLamp(t,k)).join('')}${equipmentBadges(t,'utc')}</div></section>`}
function nextSystemTasksAuto(t){
  if(t.toolStatus==='Shipped'||t.toolStatus==='Archived')return [];
  const rows=openToolNcs(t).sort((a,b)=>Number(isCriticalToolNc(b))-Number(isCriticalToolNc(a))||ncActiveDays(b)-ncActiveDays(a))
    .map(n=>({key:`nc:${n.id}`,tone:isCriticalToolNc(n)?'critical':'attention',text:`${toolNcLabel(n)} · ${n.description||'Review NC'}${n.poa?' · '+n.poa:''}`,source:'nc'}));
  if(t.toolStatus==='Packing'){
    for(const [key,label] of pendingShippingHandoffs(t))rows.push({key,tone:'fi',text:`HANDOFF · ${label}`,source:'shipping'});
  }else{
    const text=t.toolStatus==='FI'&&t.currentChecklist?checklistLabel(t,t.currentChecklist):nextStepLabel(t);
    if(text&&text!=='TBD')rows.push({key:'fi',tone:'fi',text,source:'fi'});
  }
  return rows.slice(0,5);
}
function nextSystemTasksMode(t){return String(t.nextSystemTasksMode||'AUTO').toUpperCase()==='MANUAL'?'MANUAL':'AUTO'}
function nextSystemTasksRows(t){
  if(nextSystemTasksMode(t)==='MANUAL'){
    return (Array.isArray(t.nextSystemTasksManual)?t.nextSystemTasksManual:[]).map(x=>String(x||'').trim()).filter(Boolean).slice(0,5).map(text=>({tone:'manual',text}));
  }
  return nextSystemTasksAuto(t);
}
function nextSystemTasksHtml(t){
  let rows=nextSystemTasksRows(t),mode=nextSystemTasksMode(t);
  if(!rows.length)return `<div class="utc-next-actions-empty">${mode==='MANUAL'?'NO MANUAL TASKS SET':'✓ NO OPEN SYSTEM TASKS'}</div>`;
  return rows.map(x=>`<div class="utc-next-action ${x.tone}"><span class="utc-next-action-dot"></span><span>${esc(x.text)}</span></div>`).join('');
}
function nextSystemTasksModal(id){
  let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;
  let mode=nextSystemTasksMode(t),manual=Array.isArray(t.nextSystemTasksManual)?t.nextSystemTasksManual:['','','','',''];
  while(manual.length<3)manual.push('');
  modal(`<div class="modal-form next-system-tasks-modal"><h2>NEXT SYSTEM TASKS — ${esc(t.id)}</h2><p class="helper">AUTO uses recorded NCs, the official FI checklist, operational phase and packing handoffs. MANUAL overrides only these five card lines.</p><div class="form-grid"><div class="field span4"><label>DISPLAY MODE</label><select id="nexttasks-direct-mode"><option value="AUTO" ${mode==='AUTO'?'selected':''}>AUTO</option><option value="MANUAL" ${mode==='MANUAL'?'selected':''}>MANUAL</option></select></div><div class="field span4"><label>MANUAL TASK 1</label><input id="nexttasks-direct-1" value="${esc(manual[0]||'')}" placeholder="Enter first system task"></div><div class="field span4"><label>MANUAL TASK 2</label><input id="nexttasks-direct-2" value="${esc(manual[1]||'')}" placeholder="Enter second system task"></div><div class="field span4"><label>MANUAL TASK 3</label><input id="nexttasks-direct-3" value="${esc(manual[2]||'')}" placeholder="Enter third system task"></div><div class="field span4"><label>MANUAL TASK 4</label><input id="nexttasks-direct-4" value="${esc(manual[3]||'')}" placeholder="Enter fourth system task"></div><div class="field span4"><label>MANUAL TASK 5</label><input id="nexttasks-direct-5" value="${esc(manual[4]||'')}" placeholder="Enter fifth system task"></div></div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-next-system-tasks="${esc(t.id)}">SAVE TASKS</button></div></div>`);
}
function saveNextSystemTasks(id){
  let i=state.tools.findIndex(x=>String(x.id)===String(id));if(i<0)return;let t=state.tools[i];
  t.nextSystemTasksMode=(document.querySelector('#nexttasks-direct-mode')?.value||'AUTO').toUpperCase()==='MANUAL'?'MANUAL':'AUTO';
  t.nextSystemTasksManual=[1,2,3,4,5].map(n=>document.querySelector(`#nexttasks-direct-${n}`)?.value.trim()||'');
  state.tools[i]=normalizeTool(t);if(!saveState(`NEXT SYSTEM TASKS ${t.nextSystemTasksMode}`))return;closeModal();render();
  if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));
}

function indicatorControlLabel(t,key){if(key==='driver')return 'DRIVER';if(key==='reduced')return 'REDUCED PROCESS';return customBadgeLabel(key,indicatorStateForSlot(t,key).label)}
function indicatorPanel(t){return `<section class="utc-indicator-panel"><div class="utc-indicator-control-title">TOOL BADGE CONTROL</div><div class="utc-indicator-control"><div class="utc-indicator-control-row"><select data-indicator-picker="${esc(t.id)}"><option value="">Select badge...</option>${INDICATOR_CONTROL_KEYS.map(k=>`<option value="${k}">${esc(indicatorControlLabel(t,k))}</option>`).join('')}</select><button class="btn" type="button" data-indicator-control="${esc(t.id)}">UPDATE</button></div></div></section>`}
const CUSTOMER_SOURCE_REQUIRED_OPTIONS=['TBD','Yes','No'];
const CUSTOMER_SOURCE_STATUS_OPTIONS=['Not Started','Preparing','Pre-Source In Progress','Ready for CA','With CA Team','Source Complete','Returned to FI'];
const STR_REQUIRED_OPTIONS=['TBD','Yes','No'];
const STR_STATUS_OPTIONS=['Not Started','Requirements Pending','Requirements Received','Testing','Submitted to CA','Customer Approval Pending','Complete'];
const BADGE_FIELD_OPTIONS={externalCables:['Verify','Needed','Requested','Received','Missing','Complete','Not Required'],
  reduced:['Full Process','Reduced Process'],options:['Need to Request Options','Requested Options'],shipKit:['Need to Request Ship Kit','Requested Ship Kit'],ironman:['Not Run','Passed','Failed'],sccCleanup:['Not Started','Completed'],backup:['Not Started','Completed'],ctd:['Need CTD Data','CTD Sent to CA','CA Completed CTD','CTD Approved'],postmag:['Remove Postmag','Postmag Required'],opk:['Requires OPK','OPK Not Required','OPK Installed and Tested'],optionsTesting:['Need to Complete Options Testing','Installing and Testing Options','Testing FACTD','Options Testing Completed'],thermalRack:['Verify Thermal Rack','Gen 2 Thermal Rack','Gen 3 Thermal Rack'],laser:['Verify Laser','V2 Laser','V3 Laser'],avData:['Not Run','Sent to CA','Completed & Approved'],ccl:['CCL Required','CCL Not Required','CCL Completed','CCL Approved'],wwc:['Required','Not Required','WWC 1','WWC 2','WWC 3'],imc:['Verify IMC Config','Foresight Config','3 Column','4 Column'],poweredDown:['System Powered On','System Powered Down'],shipMeeting:['Need Ship Meeting','Ship Meeting Scheduled','Ship Meeting Completed'],calChips:['Need to Request Cal Chips','Cal Chips Requested'],systemWafers:['Need to Issue System Wafer Kit','Need to Update System Wafer Log','Need to Notify Planners to Transact System Wafer Kit','System Wafer Kit Issued'],ncClose:['Need to Close All NCs','NC Escalation','All NCs Closed'],loader:['Verify Loader','Hybrid Loader','Phoenix 2 Loader','Phoenix 2 N2 Loader','Phoenix 6 Loader','Phoenix 6 N2 Loader'],eqChecklists:['Need to Complete All EQ Checklists','All EQ Checklists Completed'],chiller:['Verify Chiller','50Hz Chiller','29xx Chiller','Regera Chiller','Celestiq Chiller'],optionFiles:['Need to Create Option Files','Create MFG Option File','Create Impact Option File','Create RC Option File','Create Customer Option File','Option Files Created'],pod:['Need to Request POD','POD Requested']
};
Object.keys(badgeRules).forEach(k=>BADGE_FIELD_OPTIONS[k]=Object.keys(badgeRules[k]));
function badgeFieldOptions(key){return BADGE_FIELD_OPTIONS[key]||[]}
function storedBadgeValue(t,key){let st=t.indicatorStates||{};if(key==='driver')return t.driver||'Unassigned';if(key==='reduced')return t.reducedProcess?'Reduced Process':'Full Process';if(key==='options')return st.options||'Need to Request Options';if(key==='shipKit')return st.shipKit||'Need to Request Ship Kit';if(key==='ironman')return t.keyTests?.ironman||'Not Run';if(key==='sccCleanup')return t.keyTests?.sccCleanup||'Not Started';if(key==='backup')return t.keyTests?.backup||'Not Started';if(key==='ctd')return t.ctdStatus||'Need CTD Data';if(key==='source'||key==='str')return '';if(key==='postmag')return st.postmag||'Confirm Postmag Required';if(key==='opk')return st.opk||'Confirm OPK Required';if(key==='factd')return st.factd||'Need to Test';if(key==='optionsTesting')return st.completeOptions||'Need to Complete Options Testing';if(key==='thermalRack')return st.thermalRack||'Verify Thermal Rack';if(key==='laser')return st.laser||'Verify Laser';if(key==='avData')return t.keyTests?.avData||'Not Run';if(key==='ccl')return t.cclStatus||'Confirm CCL Required';if(key==='wwc')return st.wwcType||'Required';if(key==='imc')return st.imcConfig||'Verify IMC Config';if(key==='poweredDown')return st.poweredDown||'Confirm System Power';if(key==='shipMeeting')return st.shipMeeting||'Need Ship Meeting';if(key==='calChips')return st.calChips||'Need to Request Cal Chips';if(key==='systemWafers')return st.systemWafers||'Need to Issue System Wafer Kit';if(key==='ncClose')return st.ncBadge||'Need to Close All NCs';if(key==='loader')return st.loader||'Verify Loader';if(key==='eqChecklists')return st.eqChecklists||'Need to Complete All EQ Checklists';if(key==='chiller')return st.chiller||'Verify Chiller';if(key==='optionFiles')return st.optionFiles||'Need to Create Option Files';if(key==='externalCables')return st.externalCables||'Verify Shipping';if(key==='pod')return st.pod||'Need to Request POD';return ''}
function indicatorControlModal(id,key){
  id=String(id);key=String(key||'');
  if(key==='systemWafers')return systemWaferModal(id);
  const t=state.tools.find(x=>String(x.id)===id);if(!t)return;
  if(automaticBadge20(t,key))return;
  if(key==='lamp'||(key==='poweredDown'&&fi200Started(t))){return leadTaskModal(id,key)}
  const label=customBadgeLabel(key,BADGE_PANEL_LABELS[key]||key.toUpperCase());
  const options=badgeFieldOptions(key);
  let controls='';
  if(key==='driver')controls=`<label>DRIVER / TOOL ASSIGNMENT${universalComboMarkup('indicator-driver',t.driver||'Unassigned',driverChoices(t.driver||'Unassigned'))}</label><small class="field-choice-hint">Select a driver or type a name. Multiple drivers may be separated by /.</small>`;
   else if(key==='source')controls=`<label>Required<select id="indicator-source-required">${badgeSelectOptions(key,CUSTOMER_SOURCE_REQUIRED_OPTIONS,t.sourceRequired||'TBD')}</select></label><label>Current status<select id="indicator-source-status">${badgeSelectOptions(key,CUSTOMER_SOURCE_STATUS_OPTIONS,t.sourceStatus||'Not Started')}</select></label>`;
  else if(key==='str')controls=`<label>Required<select id="indicator-str-required">${badgeSelectOptions(key,STR_REQUIRED_OPTIONS,t.strRequired||'TBD')}</select></label><label>Current status<select id="indicator-str-status">${badgeSelectOptions(key,STR_STATUS_OPTIONS,t.strStatus||'Not Started')}</select></label>`;
  else if(options.length)controls=`<label>Badge status<select id="indicator-state">${badgeSelectOptions(key,options,indicatorControlCurrentValue(t,key))}</select></label>`;
  else return leadTaskModal(id,key);
  modal(`<div class="modal-form badge-quick-edit"><h2>${esc(label)} — ${esc(id)}</h2><p class="helper">${key==='ncClose'?'This reminder does not change NC records or escalation alerts.':'Update this badge only. The saved value will be reflected in all tool views.'}</p>${controls}<div class="modal-actions"><button type="button" class="btn" data-modal-cancel>CANCEL</button><button type="button" class="btn save" data-save-indicator="${esc(id)}" data-indicator-key="${esc(key)}">SAVE BADGE</button></div></div>`);
}
function systemWaferModal(id){let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;let a=waferAdditional(t),status=String(t.indicatorStates?.systemWafers||'Need to Issue System Wafer Kit'),accounted=waferAdditionalAccounted(t);let num=(k,label,v)=>`<div class="wafer-count-row"><b>${label}</b><button type="button" class="btn wafer-step" data-wafer-step="${k}" data-delta="-1">−</button><input id="wafer-${k}" type="number" min="0" step="1" value="${v}"><button type="button" class="btn wafer-step" data-wafer-step="${k}" data-delta="1">+</button></div>`;modal(`<div class="modal-form wafer-modal"><h2>SYSTEM WAFERS — ${esc(t.id)}</h2><div class="wafer-auto-status"><span>AUTOMATIC KIT STATUS — LEAD/ADMIN CHECKLIST</span><strong>${esc(status)}</strong></div><h3>ADDITIONAL WAFERS ISSUED DURING FI</h3><p class="helper">Manual counters only. These are wafers issued in addition to the normal System Wafer Kit.</p>${num('shiny','SHINY',a.shiny)}${num('haze','HAZE',a.haze)}${num('dsw65','DSW65',a.dsw65)}${num('dsw65f','DSW65F',a.dsw65f)}<label class="wafer-accounted-toggle"><input id="wafer-accounted" type="checkbox" ${accounted?'checked':''}> ADDITIONAL WAFERS ACCOUNTED FOR / TRANSACTED</label><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" id="save-wafer-tracker">SAVE ADDITIONAL WAFERS</button></div></div>`);requestAnimationFrame(()=>{document.querySelectorAll('.wafer-step').forEach(b=>b.onclick=()=>{let i=document.querySelector('#wafer-'+b.dataset.waferStep);i.value=Math.max(0,(Number(i.value)||0)+Number(b.dataset.delta||0));document.querySelector('#wafer-accounted').checked=false});let save=document.querySelector('#save-wafer-tracker');if(save)save.onclick=()=>saveSystemWaferTracker(id)})}
function saveSystemWaferTracker(id){let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;t.waferTracking=t.waferTracking||{};let old=waferAdditional(t),n=k=>Math.max(0,Number(document.querySelector('#wafer-'+k)?.value)||0),next={shiny:n('shiny'),haze:n('haze'),dsw65:n('dsw65'),dsw65f:n('dsw65f')};let increased=Object.keys(next).some(k=>next[k]>(Number(old[k])||0));t.waferTracking.additional=next;t.waferTracking.accounted=waferAdditionalTotal(t)>0&&!increased&&!!document.querySelector('#wafer-accounted')?.checked;if(!saveState('ADDITIONAL SYSTEM WAFERS SAVED'))return;closeModal();render()}
function saveIndicatorUpdate(id,key){let i=state.tools.findIndex(x=>String(x.id)===String(id)),t=i>=0?state.tools[i]:null;if(!t)return;let v=key==='driver'?(document.querySelector('#indicator-driver')?.value||'Unassigned'):(document.querySelector('#indicator-state')?.value||'');setIndicatorState(t,key,v);
  applyBadgeToLinkedLeadTasks(t,key,v);
  applyRules(t);
  t.conditionFlags=t.conditionFlags||{};t.conditionFlags.options=t.indicatorStates?.options==='Requested Options';t.conditionFlags.shipKit=t.indicatorStates?.shipKit==='Requested Ship Kit';t.conditionFlags.wwc=['WWC','WWC 1','WWC 2','WWC 3'].includes(t.indicatorStates?.wwcType);t.conditionFlags.postmag=t.indicatorStates?.postmag==='Remove Postmag';t.conditionFlags.foresight=['Foresight Config','Foresight 2'].includes(t.indicatorStates?.imcConfig);t.conditionFlags.opk=['Requires OPK','OPK Requested','OPK Received','OPK Installed','OPK Testing','OPK Installed and Tested'].includes(t.indicatorStates?.opk);t.conditionFlags.ncEscalation=automaticNcState(t).stored==='NC Escalation';t.conditionFlags.poweredDown=t.indicatorStates?.poweredDown==='System Powered Down';state.tools[i]=normalizeTool(t);if(!saveState('TOOL BADGE UPDATED · '+id))return;focusSavedLiveTool(id);closeModal();render();if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation))}
function setIndicatorState(t,key,v){if(automaticBadge20(t,key))return;t.indicatorStates=t.indicatorStates||{};if(key==='optionsTesting')t.indicatorStates.testingManual=v==='Need to Complete Options Testing'&&badgeChoice(t,key)!==v;t.keyTests=t.keyTests||{};if(key==='driver'){t.driver=document.querySelector('#indicator-driver')?.value||'Unassigned';return}if(key==='reduced'){t.reducedProcess=v==='Reduced Process';t.process=t.reducedProcess?'Reduced Process':'Full Process';return}if(key==='source'){t.sourceRequired=document.querySelector('#indicator-source-required')?.value||'TBD';t.sourceStatus=document.querySelector('#indicator-source-status')?.value||'Not Started';return}if(key==='str'){t.strRequired=document.querySelector('#indicator-str-required')?.value||'TBD';t.strStatus=document.querySelector('#indicator-str-status')?.value||'Not Started';return}if(key==='ironman'){t.keyTests.ironman=v||'Not Run';return}if(key==='sccCleanup'){t.keyTests.sccCleanup=v||'Not Started';return}if(key==='backup'){t.keyTests.backup=v||'Not Started';return}if(key==='avData'){t.keyTests.avData=v||'Not Run';return}if(key==='ctd'){t.ctdStatus=v;return}if(key==='ccl'){t.cclStatus=v;return}let map={factd:'factd',options:'options',shipKit:'shipKit',postmag:'postmag',opk:'opk',optionsTesting:'completeOptions',thermalRack:'thermalRack',laser:'laser',wwc:'wwcType',imc:'imcConfig',poweredDown:'poweredDown',shipMeeting:'shipMeeting',calChips:'calChips',systemWafers:'systemWafers',ncClose:'ncBadge',loader:'loader',eqChecklists:'eqChecklists',chiller:'chiller',optionFiles:'optionFiles',externalCables:'externalCables',pod:'pod'};if(map[key])t.indicatorStates[map[key]]=v}
function toolDataHealth(t){let missing=[];if(!String(t.id||'').trim())missing.push('UTID');if(!String(t.codename||'').trim())missing.push('Tool Type');if(!String(t.model||'').trim())missing.push('Model');if(!String(t.customer||'').trim())missing.push('Customer');if(!String(t.salesOrder||'').trim())missing.push('Sales Order');if(!String(t.driver||'').trim()||/^unassigned$/i.test(String(t.driver)))missing.push('Driver');return {missing,complete:missing.length===0}}
function toolStatusButton(t){let h=toolDataHealth(t);return `<button class="utc-edit-tool-bar utc-edit-tool-bar-bottom direct-editable ${h.complete?'data-complete':'data-missing'}" type="button" data-open-tool="${esc(t.id)}" title="${h.complete?'Required tool data complete':esc(h.missing.join(', ')+' missing')} — open tool editor"><span>UPDATE TOOL STATUS</span><b>›</b></button>`}
function status153Label(value,menu=false){
 const status=canonicalToolStatus(value);
 if(status==='OI'||status==='OPI')return menu?'NOT IN FI ('+status+')':'NOT IN FI';
 return String(status||'NOT SET').toUpperCase();
}
function processStatusRow(t,compact=false,interactive=true){
 const id=esc(t.id),status=toolRecordStatus(t);
 const cell=(label,value,attributes)=> {
   const tag=interactive?'button':'div';
   const head=compact?'span':'small';
   return `<${tag} class="${compact?'compact-tool-badge':'c11-id-badge b761-uniform-badge'}" ${interactive?'type="button" '+attributes:''} title="${esc(label)} — ${esc(value)}${interactive?' · Click to update':''}"><${head}>${esc(label)}</${head}><strong>${esc(value)}</strong></${tag}>`;
 };
 return `<div class="fi-process-status${compact?' cc47-mini-process':''}">${cell(customBadgeLabel('reduced','FI PROCESS'),t.reducedProcess?'REDUCED PROCESS':'NORMAL PROCESS',`data-direct-indicator="reduced" data-indicator-tool="${id}"`)}${cell('LAMP HOURS',(Number(t.lamp)||0)+' HRS'+(String(t.lampState).toUpperCase()==='OFF'?' · OFF':''),`data-quick-field="lampHours" data-quick-tool="${id}"`)}</div>`;
}

function quickCardFieldModal(id,key){
 const alias=state.tools.find(x=>String(x.id)===String(id))?.alias||id;
  let t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;
  let title='',body='';
  const strictSelect=(label,value,values,inputId='quick-field-value')=>`<div class="field"><label>${esc(label)}</label><select id="${inputId}">${[...new Set(values)].map(v=>`<option value="${esc(v)}" ${String(value)===String(v)?'selected':''}>${esc(v)}</option>`).join('')}</select><small class="field-choice-hint">Choose a value from the pull-down menu.</small></div>`;
  const hybridQuick=(label,value,values,inputId='quick-field-value')=>hybridField(label,inputId,value,[...new Set(values)]);
  if(key==='shipDate'){title='SHIP DATE';body=`<div class="field"><label>SHIP DATE</label><input id="quick-field-value" type="date" value="${esc(t.shipDate||'')}"></div>`}
  else if(key==='toolStatus'){title='TOOL STATUS';body=intelligenceSelect(title,'quick-field-value',STATUS.filter(v=>v!=='Archived').map(v=>[v,status153Label(v,true)]),toolRecordStatus(t))}
  else if(key==='currentChecklist'){title='CURRENT FI CHECKLIST';body=strictSelect(title,t.currentChecklist,routeFor(t).map(x=>x[0]))}
  else if(key==='microSchedule'){title='CURRENT MICRO SCHEDULE';body=strictSelect(title,t.microSchedule,routeFor(t).map(x=>x[0]))}
  else if(key==='currentLeadTask'){title='CURRENT LEAD / ADMIN TASK';body=strictSelect(title,t.currentLeadTask||'', ['',...LEAD_TASKS])}
  else if(key==='fiHandoffDate'){title='FI HANDOFF / CYCLE START';body=`<div class="field"><label>${title}</label><input id="quick-field-value" type="date" value="${esc(t.fiHandoffDate||'')}"></div>`}
  else if(key==='forecastDate'){title='FI FORECAST DATE';body=`<div class="field"><label>${title}</label><input id="quick-field-value" type="date" value="${esc(t.nextForecastDate||calculatedForecastDate(t)||'')}"></div>`}
  else if(key==='fiStatus'){title='FI STATUS';let auto=(t.toolStatus==='FI'?(performance(t)[0]==='AHEAD'?'AHEAD OF SCHEDULE':performance(t)[0]==='BEHIND'?'BEHIND SCHEDULE':'ON SCHEDULE'):(t.toolStatus==='Engineering'?'ENGINEERING':t.toolStatus==='Powered Down'?'FI COMPLETE':t.toolStatus==='Packing'?'PACKING':t.toolStatus==='Shipped'?'COMPLETE':'NOT IN FI'));body=`<div class="field span4 quick-single-field"><label>FI STATUS</label><select id="quick-field-value"><option value="AUTO" ${!t.fiStatusOverride?'selected':''}>AUTO — ${esc(auto)}</option>${['AHEAD OF SCHEDULE','ON SCHEDULE','BEHIND SCHEDULE','AT RISK','SYSTEM LINE DOWN','WAITING FOR PARTS'].map(v=>`<option value="${esc(v)}" ${t.fiStatusOverride===v?'selected':''}>${esc(v)}</option>`).join('')}</select><small class="field-choice-hint">AUTO calculates schedule position from FI progress vs. micro schedule. SYSTEM LINE DOWN, AT RISK, and WAITING FOR PARTS are lead-entered overrides.</small></div>`}
  else if(key==='latestStatus'){title='LIVE SYSTEM STATUS';let open=(t.ncs||[]).filter(n=>!['closed','complete','completed','resolved'].includes(String(n.state||n.status||'open').toLowerCase()));body=`<div class="field"><label>${esc(alias)} LATEST SYSTEM STATUS</label><textarea id="quick-field-value" rows="5">${esc(t.latestStatus||'')}</textarea></div><div class="field"><label>OPEN NC / ESCALATIONS</label><div class="quick-readonly-value">${open.length?open.map(n=>`${esc(displayNcId(n.id))} — ${esc(n.description||n.state||n.status||'OPEN')}`).join('<br>'):'NO OPEN NC / ESCALATION'}</div><small class="field-choice-hint">Use UPDATE TOOL STATUS for full NC / escalation editing.</small></div>`}
  else if(key==='leadNotes'){title='LEAD NOTES';body=`<div class="field"><label>${esc(alias)} LEAD NOTES / REMINDERS</label><textarea id="quick-field-value" rows="7">${esc(t.notes||'')}</textarea><small class="field-choice-hint">Lead-only reminders and context. This is separate from Latest System Status.</small></div>`}
  else if(key==='targetCycle'){title='FI CYCLE TIME';body=`<p>FI handoff · ${t.fiHandoffDate?fmtDate(t.fiHandoffDate):'Not recorded'}<br>Power down · ${t.fiPoweredDownDate?fmtDate(t.fiPoweredDownDate):'Not recorded'}<br>Elapsed · ${esc(lifecycle11(t).cycle)}</p><div class="field"><label>TARGET CYCLE TIME — ${esc(t.codename)}</label><input id="quick-field-value" type="number" min="0" step="1" value="${cycleAverageDays(t)||''}"></div><small class="field-choice-hint">Updates the current target cycle time for this tool type.</small>`}
  else if(key==='sourceWorkflow'){title='CUSTOMER SOURCE';body=`${strictSelect('CUSTOMER SOURCE REQUIRED',t.sourceRequired,CUSTOMER_SOURCE_REQUIRED_OPTIONS,'quick-source-required')}${strictSelect('CUSTOMER SOURCE STATUS',t.sourceStatus,CUSTOMER_SOURCE_STATUS_OPTIONS,'quick-source-status')}<div class="form-grid"><div class="field"><label>CA HANDOFF</label><input id="quick-source-handoff" type="date" value="${esc(t.sourceHandoff||'')}"></div><div class="field"><label>SOURCE START</label><input id="quick-source-start" type="date" value="${esc(t.sourceStart||'')}"></div><div class="field"><label>SOURCE COMPLETE</label><input id="quick-source-complete" type="date" value="${esc(t.sourceComplete||'')}"></div></div>`}
  else if(key==='strWorkflow'){title='STR';body=`${strictSelect('STR REQUIRED',t.strRequired,STR_REQUIRED_OPTIONS,'quick-str-required')}${strictSelect('STR STATUS',t.strStatus,STR_STATUS_OPTIONS,'quick-str-status')}<div class="field"><label>STR DUE</label><input id="quick-str-due" type="date" value="${esc(t.strDue||'')}"></div>`}
  else if(key==='lampHours'){title='LAMP STATUS';body=`<div class="field"><label>LAMP HOURS</label><input id="quick-field-value" type="number" min="0" step="1" value="${Number(t.lamp)||0}"></div><div class="field"><label>LAMP STATE</label><select id="quick-lamp-state"><option value="ON" ${String(t.lampState||'ON').toUpperCase()==='ON'?'selected':''}>LAMP ON</option><option value="OFF" ${String(t.lampState||'ON').toUpperCase()==='OFF'?'selected':''}>LAMP OFF</option></select></div>`}
  else return;
  modal(`<div class="modal-form quick-card-field-modal"><h2>${esc(title)} — ${esc(t.id)}</h2>${body}<div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-quick-field="${esc(t.id)}" data-quick-key="${esc(key)}">SAVE UPDATE</button></div></div>`);requestAnimationFrame(()=>{let saveBtn=document.querySelector(`[data-save-quick-field="${CSS.escape(String(t.id))}"][data-quick-key="${CSS.escape(String(key))}"]`);if(saveBtn)saveBtn.onclick=e=>{e.preventDefault();e.stopPropagation();saveQuickCardField(t.id,key)}})
}
function saveQuickCardField(id,key){
  let i=state.tools.findIndex(x=>String(x.id)===String(id));if(i<0)return;let t=clone(state.tools[i]),field=document.querySelector('#quick-field-value');
  if(!field&&!['sourceWorkflow','strWorkflow'].includes(key))return alert('Field unavailable. Reopen this tool.');
  if(field?.reportValidity&&!field.reportValidity())return;
  let v=field?.value??'';
  if(key==='shipDate')t.shipDate=v;
  else if(key==='toolStatus'){
    if(!STATUS.includes(v)||v==='Archived'||t.toolStatus==='Archived')return;
    if(v===t.toolStatus){closeModal();return}
    const updated=mergeIntelligenceInputs(t,{...t,toolStatus:v});
    state.tools[i]=normalizeTool(updated);
    if(!saveState('TOOL STATUS UPDATED · '+t.id+' · '+status153Label(v,true))){state.tools[i]=t;return}
    if(route.center==='operations'&&['live','hybrid'].includes(route.sub)){
      const at=carouselTools().findIndex(x=>String(x.id)===String(id));if(at>=0)liveIndex=at;
    }
    closeModal();render();if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));return
  }
  else if(key==='currentChecklist')t.currentChecklist=v||t.currentChecklist;
  else if(key==='microSchedule')t.microSchedule=v||t.microSchedule;
  else if(key==='currentLeadTask')applyLeadBaseline(t,v);
  else if(key==='fiHandoffDate')t.fiHandoffDate=v;
  else if(key==='forecastDate'){t.nextForecastDate=v;if(!t.forecastChecklist)t.forecastChecklist=routeFor(t)[checklistIndex(t,t.currentChecklist)+1]?.[0]||''}
  else if(key==='fiStatus')t.fiStatusOverride=v==='AUTO'?'':v;
  else if(key==='latestStatus')note11(t,v);
  else if(key==='leadNotes')t.notes=v;
  else if(key==='targetCycle'){state.config.cycleAverages=state.config.cycleAverages||{};state.config.cycleAverages[t.codename]=Math.max(0,Number(v)||0)}
  else if(key==='sourceWorkflow'){t.sourceRequired=document.querySelector('#quick-source-required')?.value||'TBD';t.sourceStatus=document.querySelector('#quick-source-status')?.value||'Not Started';t.sourceHandoff=document.querySelector('#quick-source-handoff')?.value||'';t.sourceStart=document.querySelector('#quick-source-start')?.value||'';t.sourceComplete=document.querySelector('#quick-source-complete')?.value||''}
  else if(key==='strWorkflow'){t.strRequired=document.querySelector('#quick-str-required')?.value||'TBD';t.strStatus=document.querySelector('#quick-str-status')?.value||'Not Started';t.strDue=document.querySelector('#quick-str-due')?.value||''}
  else if(key==='lampHours'){t.lamp=Math.max(0,Number(v)||0);t.lampState=document.querySelector('#quick-lamp-state')?.value||t.lampState||'ON';if(t.lamp===0)t.lampRequestLatched=false;else if(String(t.lampState).toUpperCase()!=='OFF'&&lampBrainState(t).tone!=='complete')t.lampRequestLatched=true}
  else return alert('Unknown tool field. No changes made.');
  applyRules(t);const old45=state.tools[i];state.tools[i]=normalizeTool(t);
  if(!saveState('TOOL CARD QUICK UPDATE SAVED · '+id+' · '+key)){state.tools[i]=old45;return}
  focusSavedLiveTool(id);closeModal();render();if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));
}
function liveToolCard(tool=null){
  let a=carouselTools();
  if(!a.length&&!tool)return `<section class="panel"><p>No active tools.</p></section>`;
  let t;
  if(tool){t=tool}else{liveIndex=((liveIndex%a.length)+a.length)%a.length;t=a[liveIndex]}

  let [pf,col,cls]=performance(t),
      actualFi=fiProgress(t),
      actualMi=microProgress(t),
      actualLead=leadProgress(t),
      ship=shippingProgress(t),
      isShipped=t.toolStatus==='Shipped',
      fi=isShipped?100:actualFi,
      mi=isShipped?100:actualMi,
      leadPct=isShipped?100:actualLead,
      tone=liveTone(t,pf),
      rem=leadRemaining(t),
      next=nextLeadTasks(t,1),
      fq=fiChecklistSummary(t),
      working=fiWorkingRows(t,1),
      count=shipCountdown(t),
      alias=(t.alias||t.id||'TOOL').toUpperCase();

  let process='NOT IN FI',processClass='neutral',system=t.toolStatus.toUpperCase(),nextLine='';
  if(t.toolStatus==='OPI'){nextLine='NEXT: OI HANDOFF'}
  else if(t.toolStatus==='OI'){nextLine='NEXT: FI HANDOFF'}
  else if(t.toolStatus==='Engineering'){process='ENGINEERING';processClass='attention';system='ENGINEERING';nextLine='NEXT: RETURN TO FI'}
  else if(t.toolStatus==='FI'){process=pf==='AHEAD'?'AHEAD OF SCHEDULE':pf==='BEHIND'?'BEHIND SCHEDULE':'ON SCHEDULE';processClass=cls;system='FI TESTING';nextLine=nextFiMilestone(t)}
  else if(t.toolStatus==='Powered Down'){process='FI COMPLETE';processClass='complete';system='POWERED DOWN';nextLine='START PACKING'}
  else if(t.toolStatus==='Packing'){process='PACKING';processClass='packing';system='PACKING';nextLine=shippingStep(t)}
  else if(t.toolStatus==='Shipped'){process='COMPLETE';processClass='complete';system='SHIPPED';nextLine='SHIPPING COMPLETE'}
  if(t.fiStatusOverride){process=t.fiStatusOverride;let u=String(process).toUpperCase();processClass=['AHEAD OF SCHEDULE','ON SCHEDULE','FI COMPLETE','COMPLETE','SHIPPED'].includes(u)?'complete':['BEHIND SCHEDULE','SYSTEM LINE DOWN','AT RISK'].includes(u)?'critical':u==='PACKING'?'packing':['WAITING FOR PARTS'].includes(u)?'warning':'attention'}

  let forecast=calculatedForecastDate(t),
      cyc=actualCycleDays(t),
      avgCycle=cycleAverageDays(t),
      cyclePct=avgCycle?Math.round(cyc/avgCycle*100):0,
      cycleColor=cyclePct>100?'red':cyclePct>=85?'amber':'green',
      toolSub=[t.codename,t.model].filter(Boolean).join(' · ');

  let checklistBody=isShipped
    ? `<div class="utc-state-message">✓ ALL FI CHECKLISTS COMPLETE</div>`
    : working.length
      ? working.map(([c,n])=>`<div class="utc-task-row active-fi"><span>${esc(c)} — ${esc(n)}</span><em>${esc(t.fiChecklistStates[c]||'NEXT').toUpperCase()}</em></div>`).join('')
      : `<div class="utc-state-message ${fq.incomplete?'pending':''}">${fq.incomplete?`${fq.incomplete} INCOMPLETE · NO ACTIVE CHECKLISTS`:'✓ ALL FI CHECKLISTS COMPLETE'}</div>`;

  let adminBody=isShipped
    ? `<div class="utc-state-message">✓ ALL LEAD / ADMIN TASKS COMPLETE</div>`
    : next.length
      ? next.map((x,i)=>`<div class="utc-task-row next-task ${x.status==='In Progress'?'progress':x.status==='Requirement TBD'?'tbd':''}"><b>${i+1}</b><span>${esc(x.name)}</span><em>${esc(x.status).toUpperCase()}</em></div>`).join('')
      : `<div class="utc-state-message">✓ ALL LEAD / ADMIN TASKS COMPLETE</div>`;

  return `<section class="panel live-panel universal-card-host utc-host" data-universal-tool-card="${esc(t.id)}">
    <div class="utc-card utc-v6538 ${tone} b1224-universal-card">${b1224Tower(t)}
      <section class="utc-column utc-info">
        ${priorityRibbon(t)}
        <div class="utc-identity-badges" aria-label="Tool identity controls">
          ${identityRibbon(t,'utid','UTID',t.id||'N/A')}
          ${identityRibbon(t,'toolType','TOOL TYPE',t.codename||'N/A')}
          ${identityRibbon(t,'model','MODEL',t.model||'N/A')}
          ${identityRibbon(t,'customer','CUSTOMER',t.customer||'N/A')}
          ${identityRibbon(t,'salesOrder','SALES ORDER',t.salesOrder||'N/A')}
        </div>
        ${driverRibbon(t)}
        ${carryoverBanner(t)}
        ${fiDateBadgeRow(t)}
        <div class="utc-reduced ${t.reducedProcess?'active':'idle'} direct-editable" data-direct-indicator="reduced" data-indicator-tool="${esc(t.id)}" role="button" tabindex="0" title="REDUCED PROCESS — click to update">${t.reducedProcess?'REDUCED PROCESS':'NORMAL PROCESS'}</div>
        ${indicatorDisplayPanel(t)}
        ${toolStatusButton(t)}
      </section>

      <section class="utc-column utc-status">
        <div class="utc-status-section utc-countdown utc-quick-edit direct-editable" data-quick-field="shipDate" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" title="Click to update ship date">
          <div class="utc-kicker">${esc(alias)} SHIP COUNTDOWN</div>
          <div class="utc-countdown-big ${count.tone}">${esc(count.big)}</div>
          <div class="utc-countdown-date ${count.tone}"><span>MFG SHIP DATE</span><b>${esc(t.shipDate?shipDayDate(t.shipDate):'NOT SET')}</b></div>
        </div>

        <div class="utc-status-section utc-fi-status utc-quick-edit direct-editable" data-quick-field="fiStatus" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" title="Click to use Brain AUTO status or set an operational override">
          <div class="utc-kicker">FI STATUS${t.fiStatusOverride?' · MANUAL OVERRIDE':' · AUTO'}</div>
          <div class="utc-process-big ${processClass}">${esc(process)}</div>
        </div>

        <div class="utc-status-section utc-system-status utc-quick-edit direct-editable" data-quick-field="toolStatus" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" title="Click to update system status">
          <div class="utc-kicker">${esc(alias)} CURRENT SYSTEM STATUS</div>
          <div class="utc-phase-big">${esc(system)}</div>
        </div>

        <div class="utc-status-section utc-next-actions-blockers direct-editable" data-next-system-tasks="${esc(t.id)}" role="button" tabindex="0" aria-label="Next system tasks" title="Click to edit Next System Tasks or switch AUTO / MANUAL">
          <div class="utc-kicker">NEXT SYSTEM TASKS · ${nextSystemTasksMode(t)}</div>
          <div class="utc-next-actions-list">${nextSystemTasksHtml(t)}</div>
        </div>

        <div class="utc-status-section utc-live-system-status utc-quick-edit direct-editable" data-quick-field="latestStatus" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" title="Click to update the official Latest Status field">
          <div class="utc-kicker">LIVE SYSTEM STATUS</div>
          <div class="utc-live-status-text utc-daily-status-block">${(()=>{let latest=esc(t.latestStatus||'').replace(/\n/g,'<br>');let n=(t.ncs||[]).filter(x=>!['closed','complete','completed','resolved'].includes(String(x.state||x.status||'open').toLowerCase()));let lines=n.map(x=>`<div class="utc-daily-nc-line">- ${esc(displayNcId(x.id))}: ${esc(x.description||'No NC description entered.')}</div>${x.poa?`<div class="utc-daily-poa-line">- POA: ${esc(x.poa)}</div>`:''}`).join('');return `${latest}${lines?`<div class="utc-daily-nc-lines">${lines}</div>`:''}`})()}</div>
        </div>

        <div class="utc-status-section utc-lead-notes utc-quick-edit direct-editable" data-quick-field="leadNotes" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" title="Click to update lead notes / reminders">
          <div class="utc-kicker">${esc(alias)} LEAD NOTES / REMINDERS</div>
          <div class="utc-lead-notes-text">${esc(t.notes||'')}</div>
        </div>

      </section>

      <section class="utc-column utc-progress">
        <div class="utc-progress-list">
          <div class="utc-progress-quick direct-editable" data-quick-field="currentChecklist" data-quick-tool="${esc(t.id)}" role="button" tabindex="0">${progressItem(`${alias} FI PROGRESS`,fi,t.toolStatus==='FI'?col:isShipped?'green':(['Powered Down','Packing'].includes(t.toolStatus)?'green':'blue'),'',checklistLabel(t,t.currentChecklist))}</div>
          <div class="utc-progress-quick direct-editable" data-quick-field="microSchedule" data-quick-tool="${esc(t.id)}" role="button" tabindex="0">${progressItem('MICRO SCHEDULE',mi,isShipped?'green':'cyan','',checklistLabel(t,t.microSchedule))}</div>
          <div class="utc-progress-quick utc-forecast-progress direct-editable" data-forecast-checklist="${esc(t.id)}" role="button" tabindex="0" title="Click to update FI forecast checklist">${forecastProgressItem(t,forecast)}</div>
          <div class="utc-progress-quick direct-editable" data-quick-field="fiHandoffDate" data-quick-tool="${esc(t.id)}" role="button" tabindex="0">${cycleStatusItem(t,avgCycle,cycleColor,`${alias} CYCLE TIME`)}</div>
          <div class="utc-progress-quick direct-editable" data-quick-field="targetCycle" data-quick-tool="${esc(t.id)}" role="button" tabindex="0">${cycleDayItem('TARGET CYCLE TIME',avgCycle||null,avgCycle,'cyan',avgCycle?`TARGET SET TO ${avgCycle} DAYS`:'TARGET TBD · CLICK TO SET')}</div>
          <div class="utc-progress-quick direct-editable" data-lead-tasks="${esc(t.id)}" role="button" tabindex="0">${progressItem('LEAD / ADMIN PROGRESS',leadPct,isShipped?'green':'amber','',(t.currentLeadTask||'NOT SET')+' · '+leadPct+'% COMPLETE')}</div>
          <div class="utc-progress-quick direct-editable" data-quick-field="sourceWorkflow" data-quick-tool="${esc(t.id)}" role="button" tabindex="0">${workflowProgressItem(`${alias} CUSTOMER SOURCE`,t.sourceRequired,t.sourceStatus,'source')}</div>
          <div class="utc-progress-quick direct-editable" data-quick-field="strWorkflow" data-quick-tool="${esc(t.id)}" role="button" tabindex="0">${workflowProgressItem(`${alias} STR`,t.strRequired,t.strStatus,'str')}</div>
          <div class="utc-progress-quick direct-editable" data-handoffs="${esc(t.id)}" role="button" tabindex="0">${progressItem(`${alias} PACKING / SHIPPING`,isShipped?100:ship,isShipped?'green':'cyan','',shippingStep(t))}</div>
        </div>

      </section>
    </div>
  </section>`;
}
function progressItem(name,p,color,extra='',step=''){return `<div class="progress-item"><div class="progress-head"><span>${name}${extra?' — '+extra:''}</span></div><div class="track labeled-track"><div class="fill ${color==='cyan'?'':color}" style="width:${p}%"></div><span>${p}% COMPLETE</span></div>${step?`<div class="progress-step">${esc(step)}</div>`:''}</div>`}
function fmtForecastHeaderDate(x){if(!x)return'FORECAST DATE TBD';let p=String(x).slice(0,10).split('-');if(p.length!==3)return String(x);let y=Number(p[0]),m=Number(p[1]),d=Number(p[2]),day=['SUN','MON','TUE','WED','THU','FRI','SAT'][new Date(y,m-1,d).getDay()];return `${day} · ${p[1]}/${p[2]}/${p[0].slice(-2)}`}
function forecastProgressItem(t,forecast){let p=Math.max(0,Math.min(100,Math.round(((checklistIndex(t,t.forecastChecklist||t.currentChecklist)+1)/Math.max(1,routeFor(t).length))*100))),date=forecast?fmtForecastHeaderDate(forecast):'FORECAST DATE TBD',fullDate=forecast?fmtDayDate(forecast):'FORECAST DATE TBD';return `<div class="progress-item forecast-progress-item"><div class="progress-head forecast-progress-head"><span class="forecast-progress-title" title="FI FORECAST — ${esc(fullDate)}">FI FORECAST — ${esc(date)}</span></div><div class="track labeled-track"><div class="fill purple" style="width:${p}%"></div><span>${p}% COMPLETE</span></div><div class="progress-step">${esc(forecastTargetLabel(t))}</div></div>`}
function workflowProgress(required,status,type){
  let r=String(required||'TBD').toUpperCase(),v=String(status||'').trim();
  if(r==='NO')return{pct:0,label:'N/A',step:'NOT REQUIRED',color:'blue',na:true};
  if(r==='TBD')return{pct:0,label:'TBD',step:'REQUIREMENT TBD',color:'blue'};
  let source={'Not Started':0,'Preparing':20,'Pre-Source In Progress':40,'Ready for CA':60,'With CA Team':80,'Source Complete':100,'Returned to FI':100};
  let str={'Not Started':0,'Requirements Pending':17,'Requirements Received':33,'Testing':50,'Submitted to CA':67,'Customer Approval Pending':83,'Complete':85,'Approved':100};
  let map=type==='source'?source:str,pct=Math.max(0,Math.min(100,Number(map[v]??0)));
  return{pct,label:`${pct}%`,step:v||'NOT STARTED',color:pct>=100?'green':pct>0?'amber':'blue'};
}
function workflowProgressItem(name,required,status,type){let w=workflowProgress(required,status,type);return `<div class="progress-item workflow-progress-item ${w.na?'workflow-na':''}"><div class="progress-head"><span>${name}</span></div><div class="track labeled-track ${w.na?'na-track':''}"><div class="fill ${w.color==='cyan'?'':w.color}" style="width:${w.na?0:w.pct}%"></div><span>${esc(w.label==='N/A'?'N/A':w.label==='TBD'?'TBD':w.label+' COMPLETE')}</span></div><div class="progress-step">${esc(w.step)}</div></div>`}
function cycleDayItem(name,days,target,color,step=''){let p=(days!=null&&target)?Math.min(100,Math.round(days/target*100)):0,label=days==null?'TARGET TBD':`${days} DAY${Number(days)===1?'':'S'} TARGET`;return `<div class="progress-item cycle-day-item"><div class="progress-head"><span>${name}</span></div><div class="track labeled-track"><div class="fill ${color==='cyan'?'':color}" style="width:${p}%"></div><span>${esc(label)}</span></div>${step?`<div class="progress-step">${esc(step)}</div>`:''}</div>`}
function cycleStatusItem(t,target,color,name='CYCLE TIME'){let days=t.fiHandoffDate?actualCycleDays(t):null,p=(days!=null&&target)?Math.min(100,Math.round(days/target*100)):0,[health]=cycleHealth(t),status=String(health||'').replace('WITHIN AVERAGE','ON TARGET').replace('APPROACHING AVERAGE','APPROACHING TARGET').replace('OVER AVERAGE','FALLING BEHIND'),complete=['Powered Down','Packing','Shipped'].includes(t.toolStatus)||!!t.microComplete,label=days==null?'NOT STARTED':`${days} DAY${Number(days)===1?'':'S'} · ${complete?'COMPLETE':status}`,step=complete?`✓ CYCLE TIME COMPLETE · ${days??0} DAYS`:t.fiHandoffDate?`START ${fmtDate(t.fiHandoffDate)} · ${status}`:'SET FI HANDOFF · NOT STARTED';if(complete)p=100;return `<div class="progress-item cycle-day-item"><div class="progress-head"><span>${esc(name)}</span></div><div class="track labeled-track"><div class="fill ${color==='cyan'?'':color}" style="width:${p}%"></div><span>${esc(label)}</span></div><div class="progress-step">${esc(step)}</div></div>`}
function keyTestBadge(name,status){let v=String(status||'').toUpperCase(),tone=(v==='PASSED'||v==='COMPLETED & APPROVED'||v==='COMPLETED')?'done':(v==='FAILED'?'failed':(v==='RUNNING'||v==='UNDER WAY'||v==='IN PROGRESS'?'active':'idle'));return `<div class="key-test-badge ${tone}"><b>${esc(name)}</b><span>${esc(v||'NOT STARTED')}</span></div>`}
function conditionChip(name,on,tone='active'){return `<div class="utc-condition-chip ${on?'on '+tone:'off'}">${esc(name)}</div>`}
function workflowBadge(name,required,status){let r=String(required||'TBD').toUpperCase(),v=String(status||'NOT STARTED').toUpperCase(),tone='idle',label=v;if(r==='NO'){label='NOT REQUIRED';tone='idle'}else if(r==='TBD'){label='REQUIREMENT TBD';tone='idle'}else if(v.includes('COMPLETE')||v.includes('APPROV')||v.includes('RETURNED TO FI'))tone='done';else{tone='active';label=v||'NOT STARTED'}return `<div class="key-test-badge workflow-badge ${tone}"><b>${esc(name)}</b><span>${esc(label)}</span></div>`}
/* V11.17.42: one canonical 30-badge renderer for full, compact and presentation cards. */
function liveBadgeStatus(key, state) {
  if(badgeRules[key])return state;
  if (key === 'ncClose' && state === 'NC') return 'No open NC';
  return String(state || 'Not set')
    .replace(/^NEED TO .+|^NEED SHIP MEETING$/, 'Needed')
    .replace(/^VERIFY .+$/, 'Verify')
    .replace(/^(?:POSTMAG|OPK|CCL) (NOT REQUIRED|REQUIRED)$/, '$1')
    .replace(/^SYSTEM POWERED /, 'POWERED ')
    .replace(/^LAMP (\d+ HRS)$/, '$1');
}

function canonicalToolBadges(t,showWorkflowIndicators=true,live=false){
  const liveLabels={options:'Options',shipKit:'Ship Kit',ironman:'Ironman',sccCleanup:'SCC Cleanup',backup:'SCC Backup',ctd:'CTD DATA',loader:'Loader',postmag:'Postmag',optionsTesting:'Options Testing',thermalRack:'Thermal Rack',laser:'Laser',lamp:'Lamp',avData:'Antivirus',imc:'IMC Config',factd:'FACTD',shipMeeting:'Ship Meeting',calChips:'Cal Chips',eqChecklists:'EQ Checklists',chiller:'Chiller',optionFiles:'Option Files'};
  const ordinary=['pod',...INDICATOR_SLOT_KEYS.filter(k=>!['options','pod','externalCables'].includes(k))].filter(k=>k!=='systemWafers'&&(showWorkflowIndicators||!['source','str'].includes(k))).map(k=>{
    if(k==='shipKit')k='externalCables';
    const x=indicatorState(t,k);
    const label=live?(liveLabels[k]||x.label):x.label;
    const display=badgeRules[k]?x.state:customBadgeValue(k,'messages',x.state);
    const recorded=live&&fiSummaryStatus(t)==='Shipped';
    const fixed=automaticBadge20(t,k);
    if(fixed)return `<button type="button" disabled data-fixed20 class="c11-badge v10-badge b761-uniform-badge" data-stage11="${mark11(t,k)}" title="${esc(label)} · ${fixed}">${badgeFace(x,customBadgeLabel(k,label))}</button>`;
    const visible=k==='poweredDown' &&mark11(t,k)==='attention'?'VERIFY POWER RECORD':recorded&&badgeRules[k]&&badgeChoice(t,k)===Object.keys(badgeRules[k])[0]&&/^(need|verify|confirm|not started)/i.test(display)?'NO FINAL RECORD':live&&display===x.state?liveBadgeStatus(k,x.state):display;
    return `<button type="button" class="c11-badge v10-badge b761-uniform-badge ${esc(x.tone||'idle')}"  data-stage11="${mark11(t,k)}" data-direct-indicator="${esc(k)}" data-indicator-tool="${esc(t.id)}" title="${esc(x.state||x.label||'')} — click to update">${badgeFace({...x,state:visible},customBadgeLabel(k,label||BADGE_PANEL_LABELS[k]||k))}</button>`;
  }).join('');
  const wafer=indicatorState(t,'systemWafers');
  const waferHtml=`<button type="button" class="c11-badge v10-badge b761-uniform-badge c11-wafer-badge v10-wafer-badge ${esc(wafer.tone||'idle')}"  data-direct-indicator="systemWafers" data-indicator-tool="${esc(t.id)}" title="${esc(wafer.state||'SYSTEM WAFERS')} — click to update"><span>${esc(customBadgeLabel('systemWafers','SYSTEM WAFERS'))}</span><small class="badge-face-state">${esc(customBadgeValue('systemWafers','messages',wafer.state)||'KIT STATUS NOT SET')}</small><small>${esc(waferTally(t))}</small></button>`;
  return ordinary+optBadge(t,!live)+optBadge(t,!live,true)+waferHtml+equipmentBadges(t,'c11');
}
function toolCard(t){return liveToolCard(t)}
function toolsDashboard(){
  const q=toolViewQuarter(),visible=q==='ALL'?nonArchivedTools():toolsForQuarter(q);
  const rank=commandCenterPriorityRanks();
  const phases=[['Waiting','NOT IN FI'],['In FI','IN FI'],['Packing','PACKING'],['Shipped','SHIPPED']];
  const totals=new Map(phases.map(([phase])=>[phase,0]));
  const groups=new Map();
  for(const tool of visible){
    const name=toolTypeName(tool);
    const key=name.toUpperCase();
    if(!groups.has(key))groups.set(key,{name,tools:[],counts:new Map(phases.map(([phase])=>[phase,0]))});
    const group=groups.get(key),phase=fiSummaryStatus(tool);
    group.tools.push(tool);
    group.counts.set(phase,group.counts.get(phase)+1);
    totals.set(phase,totals.get(phase)+1);
  }
  const familyOrder=new Map(FAMILIES.map((name,index)=>[name.toUpperCase(),index]));
  const orderedGroups=[...groups.entries()].sort(([a],[b])=>
    (familyOrder.get(a)??Infinity)-(familyOrder.get(b)??Infinity)||a.localeCompare(b));
  const sections=orderedGroups.map(([key,group])=>({...group,key,id:toolTypeAnchor(key)}));
  const cardsByType=sections.map(({name,key,id,tools,counts})=>{
    const cards=tools.sort((a,b)=>(rank.get(String(a.id))||999)-(rank.get(String(b.id))||999)||morningCompare(a,b))
      .map(t=>b1217CompactCard(t,{hybrid:true})).join('');
    return `<section class="fleet-type-section" id="${id}" aria-labelledby="${id}-heading">
      <header class="fleet-type-divider">
        <h2 id="${id}-heading">${esc(key)}</h2>
        <dl class="fleet-type-counts" aria-label="${esc(name)} total and live tool status">
          <div class="fleet-count-badge"><dt>TOTAL TOOLS</dt><dd>${tools.length}</dd></div>
          ${phases.map(([phase,label])=>`<div class="fleet-count-badge"><dt>${label}</dt><dd>${counts.get(phase)}</dd></div>`).join('')}
        </dl>
      </header>
      <div class="fleet-compact-grid">${cards}</div>
    </section>`;
  }).join('');
  const topStats=[['ALL TOOLS',visible.length],['NOT IN FI',totals.get('Waiting')],['IN FI',totals.get('In FI')],
    ['PACKING',totals.get('Packing')],['SHIPPED',totals.get('Shipped')],['CARRYOVER',visible.filter(isCarryoverTool).length]];
  return `${centerPageTitle(`${q==='ALL'?'ALL':q} TOOL CENTER`)}<section class="v1014-tools-page b71805-quarter-groups">
    <div class="v10-fleet-kpis">${topStats.map(([label,count])=>`<div class="fleet-count-badge"><span>${label}</span><b>${count}</b></div>`).join('')}</div>
    ${cardsByType||'<div class="v9-empty">NO TOOLS IN THIS QUARTER</div>'}
  </section>`;
}
function cc45DailyEmailRow(t,interactive=true){let ncs=(t.ncs||[]).filter(n=>n.state!=='Closed'),escs=ncs.filter(n=>n.state==='Escalated'),route=routeFor(t),desc=(route.find(x=>x[0]===t.currentChecklist)||[])[1]||'',lampOff=String(t.lampState||'ON').toUpperCase()==='OFF',process=String(t.process||'Full Process').toLowerCase().includes('reduced');let escText=escs.length?` <span class="email-escalated-head">(${escs.map(n=>`Escalated ${displayNcId(n.id)} – Day ${ncActiveDays(n,n.escalatedOn||n.opened)||'—'}`).join(' / ')})</span>`:'';return `<div class="email-row ${interactive?'clickrow':''}" ${interactive?`data-tool="${esc(t.id)}"`:''}><div><div class="email-main">${esc(t.id)} (${esc(t.cleanroom)}${t.bay?' / '+esc(t.bay):''}) (${esc(t.model)} - ${esc(t.codename)}) (SW.${esc(t.sw||'—')}) ${esc(checklistLabel(t,t.currentChecklist))} (${esc(t.customer)}, ${esc(fmtDate(t.shipDate))}) <span class="lamp-hours">(Lamp Hours: ${Number(t.lamp)||0}${lampOff?' - OFF':''})</span>${process?' <span class="reduced-process">(Reduced Process)</span>':''}${escText}</div><div class="email-subline email-latest">${esc(t.latestStatus||'No latest status entered.').replace(/\n/g,'<br>')}</div>${ncs.map(n=>`<div class="email-subline email-nc">- ${displayNcId(n.id)}: ${esc(n.description||'No NC description entered.')}</div>${n.poa?`<div class="email-subline email-poa">- POA: ${esc(n.poa)}</div>`:''}`).join('')}</div></div>`}
function statusEmail(kind='Weekday'){let a=kind.toUpperCase()==='CURRENT'?updateCommandCenterTools():dailyOrderedTools();return `<div class="email-status email-match"><div class="email-meta">${kind.toUpperCase()==='CURRENT'?'UPDATE COMMAND CENTER':kind.toUpperCase()+' MORNING STATUS'} · ${fmtDate(today())}</div>${a.map(t=>cc45DailyEmailRow(t)).join('')}</div>`}
function visualToolWorkspace(tools,label){return `${centerPageTitle(label)}<section class="panel daily-update-frame"><div class="daily-list">${tools.map((t,i)=>`<article class="daily-card universal-editor-card" data-daily="${esc(t.id)}" data-lazy-index="${i}" hidden></article>`).join('')}</div></section>`}
function dailyForm(){return visualToolWorkspace(updateCommandCenterTools(),'UPDATE COMMAND CENTER')}
function singleToolVisualForm(t){return presentationToolEditActionBar()+visualToolWorkspace([t],`UPDATE TOOL STATUS · ${t.id}`)}
function fieldSuggestionValues(id,val){
  const key=String(id||'').replace(/^tf-/,'');
  const map={alias:'alias',so:'salesOrder',customer:'customer',room:'cleanroom',bay:'bay',sw:'sw',lamp:'lamp'};
  let prop=map[key],vals=['N/A'];
  if(prop) vals=vals.concat(state.tools.map(t=>t?.[prop]));
  if(val!==undefined&&val!==null&&String(val).trim()!=='') vals.push(val);
  return [...new Set(vals.map(v=>String(v??'').trim()).filter(Boolean))].slice(0,40);
}
function hybridSelectOptionsFromHtml(opts,val){
  let box=document.createElement('select');box.innerHTML=String(opts||'');let vals=[...box.options].map(o=>({value:o.value,label:o.textContent||o.value})).filter(o=>o.value!==''),seen=new Set(),out=[];
  [{value:'N/A',label:'N/A'},...vals].forEach(o=>{let k=String(o.value);if(!seen.has(k)){seen.add(k);out.push(o)}});
  if(val!==undefined&&val!==null&&String(val).trim()&&!seen.has(String(val)))out.push({value:String(val),label:String(val)});
  return out;
}
function hybridField(label,id,val,choices,span=''){
  const role=id==='tf-code'?'toolType':id==='tf-model'?'model':'';
  let opts=[...new Set((choices||[]).map(v=>String(v??'').trim()).filter(Boolean))];
  return `<div class="field single-control-field ${span}"><label>${label}</label>${universalComboMarkup(id,val,opts,{role})}</div>`;
}
function field(label,id,val,type='text',span=''){
  if(type==='text'){let structured=['tf-customer','tf-so','tf-room','tf-bay','tf-sw'];if(structured.includes(id)){let vals=fieldSuggestionValues(id,val),special=id==='tf-customer'?['NO CUSTOMER']:id==='tf-so'?['NO SALES ORDER']:[];return hybridField(label,id,val,[...special,...vals],span)}return `<div class="field single-control-field ${span}"><label>${label}</label><input id="${id}" type="text" value="${esc(val??'')}" autocomplete="off"></div>`}
  return `<div class="field single-control-field ${span}"><label>${label}</label><input id="${id}" type="${type}" value="${esc(val??'')}"></div>`;
}
function selField(label,id,opts,val,span=''){
  let parsed=hybridSelectOptionsFromHtml(opts,val);
  let seen=new Set(), options=[];
  parsed.forEach(o=>{if(!seen.has(String(o.value))){seen.add(String(o.value));options.push(o)}});
  if(val!==undefined&&val!==null&&String(val)!==''&&!seen.has(String(val)))options.push({value:String(val),label:String(val)});
  return `<div class="field single-control-field ${span}"><label>${label}</label><select id="${id}">${options.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(val)?'selected':''}>${esc(o.label||o.value)}</option>`).join('')}</select></div>`
}

function ncFormRows(t){
  const rows=Array.isArray(t.ncs)?t.ncs:[];
  if(!rows.length)return '<div class="nc-empty">No NCs / escalations recorded. Use + ADD NC to add one.</div>';
  return rows.map((n,i)=>`<div class="nc-edit-row" data-nc="${i}" data-prior-state="${esc(n.state||'Open')}" data-prior-escalation="${esc(n.escalatedOn||'')}">
    <div class="nc-edit-order">${i+1}</div>
    <label>NC #<input data-nf="id" value="${esc(String(n.id||'').replace(/^NC\s*#?\s*/i,''))}" placeholder="73"></label>
    <label class="nc-desc">Description<input data-nf="description" value="${esc(n.description||'')}" placeholder="NC description"></label>
    <label>Status<select data-nf="state">${selectOptions(['Open','Escalated','Closed'],n.state||'Open')}</select></label>
    <label>Date opened<input data-nf="opened" type="date" value="${esc(n.opened||'')}"></label>
    <label>Escalation date<input data-nf="escalatedOn" type="date" value="${esc(n.escalatedOn||'')}"></label>
    <label>NC age (auto)<input value="${ncActiveDays(n)||'—'}" readonly></label>
    <label>Blocking FI<select data-nf="blocking">${selectOptions(['No','Yes'],n.blocking?'Yes':'No')}</select></label>
    <label>Owner<input data-nf="owner" value="${esc(n.owner||'')}"></label>
    <label class="nc-poa">POA<input data-nf="poa" value="${esc(n.poa||'')}" placeholder="Approved POA / next action"></label>
    <button class="btn danger" type="button" data-remove-nc="${i}">REMOVE</button>
  </div>`).join('');
}
function readNcFormRow(r){
  const g=key=>r.querySelector(`[data-nf="${key}"]`)?.value||'';
  const state=g('state');
  const opened=shippingPlanDate(g('opened'));
  const newEscalation=state==='Escalated'&&r.dataset.priorState!=='Escalated';
  const enteredEscalation=shippingPlanDate(g('escalatedOn'));
  const escalatedOn=newEscalation&&(!enteredEscalation||enteredEscalation===r.dataset.priorEscalation)?today():enteredEscalation;
  const record={id:g('id'),description:g('description'),state,poa:g('poa'),owner:g('owner'),opened,escalatedOn,blocking:g('blocking')==='Yes'};
  record.days=ncActiveDays(record);
  return record;
}
function toolIntelligenceSection(t){
  const checklistOptions=[['','NOT SET'],...routeFor(t).map(([code,label])=>[code,`${code} — ${label}`])];
  const statuses=[...new Set([...STATUS.filter(status=>status!=='Archived'),t.toolStatus])];
  return `<div class="subsection tool-intelligence-inputs"><h3>SYSTEM INTELLIGENCE</h3>
    <div class="form-grid tool-intelligence-identity">
      ${hybridField('Tool Type','tf-code',t.codename,[...FAMILIES,...state.tools.map(x=>x.codename)])}
      ${intelligenceSelect('Tool Status','tf-status',statuses.map(status=>[status,status153Label(status,true)]),t.toolStatus)}
      ${field('Ship Date','tf-ship',t.shipDate,'date')}
    </div>
    <div class="form-grid tool-intelligence-checklists">
      ${intelligenceSelect('Current FI Checklist','tf-check',checklistOptions,t.currentChecklist)}
      ${intelligenceSelect('Micro Schedule Checklist','tf-micro',checklistOptions,t.microSchedule)}
    </div>
    <div class="tool-intelligence-block">
      <div class="intelligence-editor-section-head"><h4>NC RECORDS / ESCALATIONS / POA</h4><button class="btn" type="button" id="addNc">+ ADD NC</button></div>
      <div class="tool-intelligence-ncs" id="ncList">${ncFormRows(t)}</div>
    </div>
    <div class="tool-intelligence-block"><h4>PACKING / SHIPPING MILESTONES</h4>
      <div class="shipping-milestone-editor tool-milestones">${shippingPlanFields(t)}${shippingKeys(t).map(([key,label])=>milestoneEditor(t,key,label,true)).join('')}</div>
      <div class="form-grid"><div class="field" data-intelligence-shipped-field ${t.toolStatus==='Shipped'?'':'hidden'}><label for="tf-actual-ship">Actual Ship Date</label><input id="tf-actual-ship" type="date" value="${esc(confirmedShipDate(t))}"></div></div>
    </div>
  </div>`;
}
function toolForm(t,isNew=false){return `<section class="panel tool-editor" tabindex="-1"><div class="panel-head"><h2>${isNew?'ADD TOOL':`${esc(t.id)} — EDIT`}</h2><span class="state-chip ${['OPI','OI'].includes(t.toolStatus)?'waiting':t.toolStatus==='FI'?'infi':t.toolStatus.toLowerCase().replace(/\s+/g,'-')}">${esc(t.toolStatus)}</span></div>${toolIntelligenceSection(t)}<div class="subsection"><h3>Tool Information / Plan</h3><div class="form-grid">${field('UTID / Serial *','tf-id',t.id)}${field('Alias','tf-alias',t.alias||'')}${hybridField('Model','tf-model',t.model,catalogModelsForType(t.codename))}${selField('Build Quarter','tf-original-quarter',selectOptions(quarterChoices(),t.originalQuarter||t.quarter),t.originalQuarter||t.quarter)}${selField('Ship Quarter','tf-quarter',selectOptions(quarterChoices(),t.quarter),t.quarter)}<div class="field quarter-movement-readout"><label>Ship Quarter Movement</label><div class="readonly-value">${(t.originalQuarter||t.quarter)===t.quarter?'ORIGINAL PLAN':((t.originalQuarter||t.quarter)<t.quarter?'PUSHED OUT':'PULLED IN')}</div></div>${field('Sales Order','tf-so',t.salesOrder)}${field('Customer','tf-customer',t.customer)}${field('Cleanroom','tf-room',t.cleanroom)}${field('Cleanroom Bay','tf-bay',t.bay)}${hybridField('Tool Assignment / Driver(s)','tf-driver',t.driver||'Unassigned',driverChoices(t.driver||'Unassigned'))}<div class="field-helper-inline">Multiple drivers: separate names with /</div>${field('FI Handoff Date','tf-fi-handoff',t.fiHandoffDate||'','date')}${field('FI Powered Down Date','tf-fi-powered-down',t.fiPoweredDownDate||'','date')}${field('Engineering Handoff Date','tf-eng-handoff',t.engineeringHandoffDate||'','date')}${field('Engineering Return to FI','tf-eng-return',t.engineeringReturnDate||'','date')}${field('Next Step Forecast Start','tf-next-forecast',t.nextForecastDate||'','date')}${field('SW Version','tf-sw',t.sw)}${field('Lamp Hours','tf-lamp',t.lamp,'number')}${selField('Lamp State','tf-lamp-state',selectOptions(['ON','OFF','TBD'],t.lampState||'ON'),t.lampState||'ON')}${selField('Special FI Process','tf-process-mode',selectOptions(['Full Process','Reduced Process'],t.reducedProcess?'Reduced Process':'Full Process'),t.reducedProcess?'Reduced Process':'Full Process')}</div></div><div class="subsection next-system-tasks-editor"><h3>Next System Tasks</h3><p class="helper">AUTO displays the five highest-priority open system tasks from FI status, the official checklist, NC records and packing handoffs. MANUAL overrides only the card display and does not change badge states. Select AUTO to return to automatic task calculation.</p><div class="form-grid">${selField('Next System Tasks Mode','tf-nexttasks-mode',selectOptions(['AUTO','MANUAL'],nextSystemTasksMode(t)),nextSystemTasksMode(t))}${field('Manual Task 1','tf-nexttask-1',(t.nextSystemTasksManual||[])[0]||'')}${field('Manual Task 2','tf-nexttask-2',(t.nextSystemTasksManual||[])[1]||'')}${field('Manual Task 3','tf-nexttask-3',(t.nextSystemTasksManual||[])[2]||'')}${field('Manual Task 4','tf-nexttask-4',(t.nextSystemTasksManual||[])[3]||'')}${field('Manual Task 5','tf-nexttask-5',(t.nextSystemTasksManual||[])[4]||'')}</div></div><div class="subsection tool-photo-subsection"><h3>Tool Photo</h3><div class="tool-specific-photo-editor"><div class="tool-specific-photo-preview">${individualToolPhoto(t)?`<img src="${esc(individualToolPhoto(t))}" alt="Tool ${esc(t.id)} photo">`:`<div class="tool-photo-empty">NO TOOL PHOTO ASSIGNED</div>`}</div><div class="tool-specific-photo-actions"><label class="btn" for="tool-specific-photo-upload">SELECT TOOL PHOTO</label><input id="tool-specific-photo-upload" data-tool-specific-photo-upload type="file" accept="image/*" class="hidden"><button class="btn" type="button" data-tool-specific-photo-clear>CLEAR PHOTO</button></div><small>Photo is stored with this individual tool record and appears only on this tool's Universal Tool Card.</small></div></div><div class="subsection tool-wafer-editor"><h3>System Wafers</h3><p class="helper">System Wafer Kit status is automatic from the Lead/Admin checklist. Update only additional wafers issued during FI.</p><div class="wafer-auto-status"><span>AUTOMATIC KIT STATUS</span><strong>${esc(t.indicatorStates?.systemWafers||'Need to Issue System Wafer Kit')}</strong></div><div class="tool-wafer-grid">${field('Additional Shiny','tf-wafer-shiny',waferAdditional(t).shiny,'number')}${field('Additional Haze','tf-wafer-haze',waferAdditional(t).haze,'number')}${field('Additional DSW65','tf-wafer-dsw65',waferAdditional(t).dsw65,'number')}${field('Additional DSW65F','tf-wafer-dsw65f',waferAdditional(t).dsw65f,'number')}<label class="wafer-accounted-toggle tool-wafer-accounted"><input id="tf-wafer-accounted" type="checkbox" ${waferAdditionalAccounted(t)?'checked':''}> ADDITIONAL WAFERS ACCOUNTED FOR / TRANSACTED</label></div></div><div class="subsection"><h3>Key Process / Test Status</h3><div class="form-grid">${badgeField(t,'ironman','tf-ironman','Ironman')}${badgeField(t,'avData','tf-avdata','Antivirus')}${badgeField(t,'sccCleanup','tf-scc','SCC Cleanup')}${badgeField(t,'backup','tf-backup','SCC Backup')}${badgeField(t,'ctd','tf-ctd-status','CTD Data')}${badgeField(t,'ccl','tf-ccl-status','CCL')}<div class="field span4 condition-editor-field"><label>FI INDICATOR STATUS</label><div class="condition-editor-grid indicator-status-editor"><div class="field tracker-auto187"><label>OPTIONS · AUTOMATIC</label><strong>${esc(optSummary(t,false).label)}</strong></div><div class="field tracker-auto187"><label>SHIP KIT · AUTOMATIC</label><strong>${esc(optSummary(t,true).label)}</strong></div>${badgeField(t,'wwc','tf-ind-wwc','WWC')}${badgeField(t,'postmag','tf-ind-postmag','Postmag')}${badgeField(t,'imc','tf-ind-imc','IMC Config')}${selField('Packing the System','tf-ind-packingSystem',selectOptions(['Packing the System','Started Packing'],t.indicatorStates?.packingSystem||'Packing the System'),t.indicatorStates?.packingSystem||'Packing the System')}${badgeField(t,'optionsTesting','tf-ind-completeOptions','Options Testing')}${badgeField(t,'shipMeeting','tf-ind-shipMeeting','Ship Meeting')}${badgeField(t,'laser','tf-ind-laser','Laser')}${badgeField(t,'calChips','tf-ind-calChips','Cal Chips')}${badgeField(t,'thermalRack','tf-ind-thermalRack','Thermal Rack')}${badgeField(t,'opk','tf-ind-opk','OPK')}${badgeField(t,'factd','tf-ind-factd','FACTD')}${badgeField(t,'chiller','tf-ind-chiller','Chiller')}${badgeField(t,'optionFiles','tf-ind-optionFiles','Option Files')}${badgeField(t,'externalCables','tf-ind-externalCables','External Cables')}${badgeField(t,'pod','tf-ind-pod','POD')}${selField('System Wafers','tf-ind-systemWafers',badgeSelectOptions('systemWafers',BADGE_FIELD_OPTIONS.systemWafers,t.indicatorStates?.systemWafers||'Need to Issue System Wafer Kit'),t.indicatorStates?.systemWafers||'Need to Issue System Wafer Kit')}${badgeField(t,'ncClose','tf-ind-ncClose','NCs')}${badgeField(t,'loader','tf-ind-loader','Loader')}${badgeField(t,'eqChecklists','tf-ind-eqChecklists','EQ Checklists')}</div></div></div></div><div class="subsection"><h3>FI Testing / Micro Schedule</h3>
<div class="tool-fi-micro-layout">
  <div class="tool-fi-column">
    
    ${selField('Current Lead / Admin Task','tf-leadtask',`<option value="">Not Set</option>${selectOptions(LEAD_TASKS,t.currentLeadTask)}`,t.currentLeadTask)}
  </div>
  <div class="tool-fi-column">
    
    <div class="tool-micro-dates">
      ${field('Micro Scheduled Start','tf-micro-start',t.microStart||'','date')}
      ${field('Micro Scheduled Complete','tf-micro-complete',t.microComplete||'','date')}
    </div>
  </div>
</div>
<div class="checklist-workspace tool-checklist-workspace">
  <div class="checklist-panel fi-editor">
    <div class="panel-head checklist-collapse-head">
      <label>Complete FI Checklist Status</label>
      <div class="checklist-head-actions">
        <b>VISUAL WORKING AID · OFFICIAL FI PROGRESS REMAINS SUMMARY-DRIVEN</b>
        <button type="button" class="btn collapse-toggle" data-collapse-target="fi-checklist-full">EXPAND</button>
      </div>
    </div>
    <div class="collapsible-body collapsed" id="fi-checklist-full">${fiChecklistRows(t)}</div>
  </div>
  <div class="checklist-panel lead-editor">
    <div class="panel-head checklist-collapse-head">
      <label>Complete Lead / Admin Checklist</label>
      <div class="checklist-head-actions">
        <b>VISUAL WORKING AID · OFFICIAL LEAD/ADMIN PROGRESS REMAINS SUMMARY-DRIVEN</b>
        <button type="button" class="btn collapse-toggle" data-collapse-target="lead-checklist-full">EXPAND</button>
      </div>
    </div>
    <div class="collapsible-body collapsed" id="lead-checklist-full">${leadTaskRows(t)}</div>
  </div>
</div>
<div class="form-grid tool-edit-status-notes">
  <div class="field span4"><label>Latest Status</label><textarea id="tf-latest">${esc(t.latestStatus)}</textarea></div>
</div><div class="form-grid tool-edit-status-notes">
  <div class="field span4"><label>Notes</label><textarea id="tf-notes">${esc(t.notes||'')}</textarea></div>
</div></div><div class="subsection customer-requirements-section"><h3>Customer Requirements</h3><div class="customer-workflow-grid"><div class="customer-workflow-block source-workflow"><h4>CUSTOMER SOURCE</h4><div class="form-grid">${selField('Customer Source Required','tf-source-required',badgeSelectOptions('source',CUSTOMER_SOURCE_REQUIRED_OPTIONS,t.sourceRequired),t.sourceRequired)}${selField('Customer Source Status','tf-source-status',badgeSelectOptions('source',CUSTOMER_SOURCE_STATUS_OPTIONS,t.sourceStatus),t.sourceStatus)}${field('CA Handoff','tf-source-handoff',t.sourceHandoff,'date')}${field('Source Start','tf-source-start',t.sourceStart,'date')}${field('Source Complete','tf-source-complete',t.sourceComplete,'date')}<div class="field span4"><label>Source Notes</label><textarea id="tf-source-notes">${esc(t.sourceNotes||'')}</textarea></div></div></div><div class="customer-workflow-block str-workflow"><h4>STR</h4><div class="form-grid">${selField('STR Required','tf-str-required',badgeSelectOptions('str',STR_REQUIRED_OPTIONS,t.strRequired),t.strRequired)}${selField('STR Status','tf-str-status',badgeSelectOptions('str',STR_STATUS_OPTIONS,t.strStatus),t.strStatus)}${field('STR Due','tf-str-due',t.strDue,'date')}<div class="field span4"><label>STR Notes</label><textarea id="tf-str-notes">${esc(t.strNotes)}</textarea></div></div></div></div></div><div class="subsection"><h3>Shipping / Packing</h3><div class="form-grid">${selField('Shipping Schedule Status','tf-sch-status',selectOptions(['Not Started','Created','Sent','Active','Complete'],t.shipping.scheduleStatus),t.shipping.scheduleStatus)}${selField('Schedule Sent','tf-sch-sent',selectOptions(['No','Yes'],t.shipping.scheduleSent?'Yes':'No'),t.shipping.scheduleSent?'Yes':'No')}<div class="field span4"><label>Shipping Notes</label><textarea id="tf-sch-notes">${esc(t.shipping.notes)}</textarea></div></div></div></section>`}
function collectWaferToolEdit(t,doc=document,prefix=''){let q=id=>doc.querySelector('#'+prefix+id),old=waferAdditional(t),num=id=>Math.max(0,Number(q(id)?.value)||0),next={shiny:num('tf-wafer-shiny'),haze:num('tf-wafer-haze'),dsw65:num('tf-wafer-dsw65'),dsw65f:num('tf-wafer-dsw65f')};if(!q('tf-wafer-shiny'))return;t.waferTracking=t.waferTracking||{};let increased=Object.keys(next).some(k=>next[k]>(Number(old[k])||0));t.waferTracking.additional=next;t.waferTracking.accounted=waferAdditionalTotal(t)>0&&!increased&&!!q('tf-wafer-accounted')?.checked;}
const toolBadgeFields={options:'ind-options',shipKit:'ind-shipKit',ironman:'ironman',sccCleanup:'scc',backup:'backup',ctd:'ctd-status',loader:'ind-loader',postmag:'ind-postmag',opk:'ind-opk',optionsTesting:'ind-completeOptions',thermalRack:'ind-thermalRack',laser:'ind-laser',avData:'avdata',ccl:'ccl-status',wwc:'ind-wwc',imc:'ind-imc',factd:'ind-factd',shipMeeting:'ind-shipMeeting',calChips:'ind-calChips',ncClose:'ind-ncClose',eqChecklists:'ind-eqChecklists',chiller:'ind-chiller',optionFiles:'ind-optionFiles',pod:'ind-pod',externalCables:'ind-externalCables'};
function linkEditorBadges(t,doc){
 for(const [key,suffix] of Object.entries({...toolBadgeFields,systemWafers:'ind-systemWafers'})){
  const input=doc.querySelector('#tf-'+suffix);
  if(automaticBadge20(t,key)||!input||!input.value||input.value===input.querySelector?.('option[selected]')?.value)continue;
  setIndicatorState(t,key,input.value);
  applyBadgeToLinkedLeadTasks(t,key,input.value);
 }
}
function collectToolForm(t){let v=id=>document.querySelector(id)?.value??'',oldLead=t.currentLeadTask||'',oldId=t.id,previousLamp=t.lamp;t.id=v('#tf-id').trim();t.alias=v('#tf-alias');t.codename=v('#tf-code');t.model=v('#tf-model');setToolStatus(t,v('#tf-status'));t.originalQuarter=v('#tf-original-quarter')||t.originalQuarter||state.quarter;t.quarter=v('#tf-quarter')||state.quarter;t.salesOrder=v('#tf-so');t.salesOrderAvailability=missingValue(t.salesOrder)?'Not Available':'Available';t.customer=v('#tf-customer');t.customerAvailability=missingValue(t.customer)?'Not Available':'Available';t.cleanroom=v('#tf-room');t.bay=v('#tf-bay');t.driver=v('#tf-driver');t.shipDate=v('#tf-ship');t.fiHandoffDate=v('#tf-fi-handoff');t.fiPoweredDownDate=v('#tf-fi-powered-down');t.engineeringHandoffDate=v('#tf-eng-handoff');t.engineeringReturnDate=v('#tf-eng-return');t.nextForecastDate=v('#tf-next-forecast');t.sw=v('#tf-sw');t.lamp=Number(v('#tf-lamp'))||0;t.lampState=v('#tf-lamp-state')||'ON';updateLampRequestLatch(t,previousLamp);t.reducedProcess=v('#tf-process-mode')==='Reduced Process';t.process=t.reducedProcess?'Reduced Process':'Full Process';t.indicatorStates=Object.assign({},t.indicatorStates||{},{wwcType:v('#tf-ind-wwc')||'Required',postmag:t.indicatorStates?.postmag,imcConfig:v('#tf-ind-imc')||'Verify IMC Config',packingSystem:v('#tf-ind-packingSystem')||'Packing the System',completeOptions:t.indicatorStates?.completeOptions||'Need to Complete Options Testing',shipMeeting:v('#tf-ind-shipMeeting')||'Need Ship Meeting',laser:v('#tf-ind-laser')||'Verify Laser',calChips:t.indicatorStates?.calChips||'Need to Request Cal Chips',thermalRack:v('#tf-ind-thermalRack')||'Verify Thermal Rack',opk:t.indicatorStates?.opk,poweredDown:t.indicatorStates?.poweredDown||'Confirm System Power',chiller:v('#tf-ind-chiller')||'Verify Chiller',optionFiles:v('#tf-ind-optionFiles')||'Need to Create Option Files',externalCables:t.indicatorStates?.externalCables,pod:t.indicatorStates?.pod,systemWafers:v('#tf-ind-systemWafers')||'Need to Issue System Wafer Kit',ncClose:t.indicatorStates?.ncClose||'Need to Close All NCs',loader:t.indicatorStates?.loader,eqChecklists:v('#tf-ind-eqChecklists')||'Need to Complete All EQ Checklists'});t.conditionFlags=Object.assign({},t.conditionFlags||{},{wwc:['WWC','WWC 1','WWC 2','WWC 3'].includes(t.indicatorStates.wwcType),postmag:t.indicatorStates.postmag==='Remove Postmag',foresight:['Foresight Config','Foresight 2'].includes(t.indicatorStates.imcConfig),opk:['Requires OPK','OPK Requested','OPK Received','OPK Installed','OPK Testing','OPK Installed and Tested'].includes(t.indicatorStates.opk),options:t.indicatorStates.options==='Requested Options',shipKit:t.indicatorStates.shipKit==='Requested Ship Kit',ncEscalation:t.indicatorStates.ncClose==='NC Escalation',poweredDown:t.indicatorStates.poweredDown==='System Powered Down'});t.keyTests={...t.keyTests,avData:v('#tf-avdata')||t.keyTests?.avData||'Not Run'};t.cclStatus=v('#tf-ccl-status')||t.cclStatus||'Confirm CCL Required';t.notes=v('#tf-notes');t.nextSystemTasksMode=(v('#tf-nexttasks-mode')||'AUTO').toUpperCase()==='MANUAL'?'MANUAL':'AUTO';t.nextSystemTasksManual=[v('#tf-nexttask-1'),v('#tf-nexttask-2'),v('#tf-nexttask-3'),v('#tf-nexttask-4'),v('#tf-nexttask-5')];t.currentChecklist=v('#tf-check');t.microSchedule=v('#tf-micro');t.microStart=v('#tf-micro-start');t.microComplete=v('#tf-micro-complete');let newLead=v('#tf-leadtask');ensureFiChecklistStates(t);document.querySelectorAll('[data-fi-visual]').forEach(el=>{t.fiChecklistStates[el.dataset.fiVisual]=el.value});ensureLeadTasks(t);document.querySelectorAll('[data-lead-status]').forEach(el=>{let i=Number(el.dataset.leadStatus);if(t.leadTasks[i])t.leadTasks[i].status=el.value});document.querySelectorAll('[data-lead-notes]').forEach(el=>{let i=Number(el.dataset.leadNotes);if(t.leadTasks[i])t.leadTasks[i].notes=el.value});if(newLead!==oldLead)applyLeadBaseline(t,newLead);else t.currentLeadTask=newLead;t.leadProgress=leadProgress(t);note11(t,v('#tf-latest'));t.sourceRequired=v('#tf-source-required');t.sourceStatus=v('#tf-source-status');t.sourceHandoff=v('#tf-source-handoff');t.sourceStart=v('#tf-source-start');t.sourceComplete=v('#tf-source-complete');t.sourceNotes=v('#tf-source-notes');t.strRequired=v('#tf-str-required');t.strStatus=v('#tf-str-status');t.strDue=v('#tf-str-due');t.strNotes=v('#tf-str-notes');t.shipping.scheduleStatus=v('#tf-sch-status');t.shipping.scheduleSent=v('#tf-sch-sent')==='Yes';t.shipping.completed=t.shipping.completed||{};document.querySelectorAll('.tool-milestones [data-ms-plan]:not([readonly])').forEach(el=>t.shipping[el.dataset.msPlan]=el.value||'');document.querySelectorAll('.tool-milestones [data-ms-actual]').forEach(el=>t.shipping.completed[el.dataset.msActual]=el.value||'');document.querySelectorAll('.tool-milestones [data-ms-complete]').forEach(el=>{let k=el.dataset.msComplete;if(!el.checked)t.shipping.completed[k]='';else if(!t.shipping.completed[k])t.shipping.completed[k]=today()});t.shipping.notes=v('#tf-sch-notes');if(t.toolStatus==='Shipped'&&v('#tf-actual-ship')){t.shipping.actualShipDate=v('#tf-actual-ship');t.shippedAt=t.shipping.actualShipDate}let rows=[...document.querySelectorAll('[data-nc]')];t.ncs=rows.map(readNcFormRow);if(t.toolStatus==='Engineering'&&!t.engineeringHandoffDate)t.engineeringHandoffDate=today();if(t.toolStatus==='Powered Down'&&!t.poweredDownDate)t.poweredDownDate=today();collectWaferToolEdit(t,document);linkEditorBadges(t,document);t.conditionFlags.postmag=t.indicatorStates.postmag==='Remove Postmag';t.conditionFlags.opk=['Requires OPK','OPK Requested','OPK Received','OPK Installed','OPK Testing','OPK Installed and Tested'].includes(t.indicatorStates.opk);applyRules(t);return oldId}
function collectScopedToolForm(t,root,prefix){if(root.trackerDrafts)Object.assign(t,clone(root.trackerDrafts));let document={querySelector:(sel)=>root.querySelector(sel.startsWith('#tf-')?'#'+prefix+sel.slice(3):sel),querySelectorAll:(sel)=>root.querySelectorAll(sel)};let v=id=>document.querySelector(id)?.value??'',oldLead=t.currentLeadTask||'',oldId=t.id,previousLamp=t.lamp;t.id=v('#tf-id').trim();t.alias=v('#tf-alias');t.codename=v('#tf-code');t.model=v('#tf-model');setToolStatus(t,v('#tf-status'));t.originalQuarter=v('#tf-original-quarter')||t.originalQuarter||state.quarter;t.quarter=v('#tf-quarter')||state.quarter;t.salesOrder=v('#tf-so');t.salesOrderAvailability=missingValue(t.salesOrder)?'Not Available':'Available';t.customer=v('#tf-customer');t.customerAvailability=missingValue(t.customer)?'Not Available':'Available';t.cleanroom=v('#tf-room');t.bay=v('#tf-bay');t.driver=v('#tf-driver');t.shipDate=v('#tf-ship');t.fiHandoffDate=v('#tf-fi-handoff');t.fiPoweredDownDate=v('#tf-fi-powered-down');t.engineeringHandoffDate=v('#tf-eng-handoff');t.engineeringReturnDate=v('#tf-eng-return');t.nextForecastDate=v('#tf-next-forecast');t.sw=v('#tf-sw');t.lamp=Number(v('#tf-lamp'))||0;t.lampState=v('#tf-lamp-state')||'ON';updateLampRequestLatch(t,previousLamp);t.reducedProcess=v('#tf-process-mode')==='Reduced Process';t.process=t.reducedProcess?'Reduced Process':'Full Process';t.indicatorStates=Object.assign({},t.indicatorStates||{},{wwcType:v('#tf-ind-wwc')||'Required',postmag:t.indicatorStates?.postmag,imcConfig:v('#tf-ind-imc')||'Verify IMC Config',packingSystem:v('#tf-ind-packingSystem')||'Packing the System',completeOptions:t.indicatorStates?.completeOptions||'Need to Complete Options Testing',shipMeeting:v('#tf-ind-shipMeeting')||'Need Ship Meeting',laser:v('#tf-ind-laser')||'Verify Laser',calChips:t.indicatorStates?.calChips||'Need to Request Cal Chips',thermalRack:v('#tf-ind-thermalRack')||'Verify Thermal Rack',opk:t.indicatorStates?.opk,poweredDown:t.indicatorStates?.poweredDown||'Confirm System Power',chiller:v('#tf-ind-chiller')||'Verify Chiller',optionFiles:v('#tf-ind-optionFiles')||'Need to Create Option Files',externalCables:t.indicatorStates?.externalCables,pod:t.indicatorStates?.pod,systemWafers:v('#tf-ind-systemWafers')||'Need to Issue System Wafer Kit',ncClose:t.indicatorStates?.ncClose||'Need to Close All NCs',loader:t.indicatorStates?.loader,eqChecklists:v('#tf-ind-eqChecklists')||'Need to Complete All EQ Checklists'});t.conditionFlags=Object.assign({},t.conditionFlags||{},{wwc:['WWC','WWC 1','WWC 2','WWC 3'].includes(t.indicatorStates.wwcType),postmag:t.indicatorStates.postmag==='Remove Postmag',foresight:['Foresight Config','Foresight 2'].includes(t.indicatorStates.imcConfig),opk:['Requires OPK','OPK Requested','OPK Received','OPK Installed','OPK Testing','OPK Installed and Tested'].includes(t.indicatorStates.opk),options:t.indicatorStates.options==='Requested Options',shipKit:t.indicatorStates.shipKit==='Requested Ship Kit',ncEscalation:t.indicatorStates.ncClose==='NC Escalation',poweredDown:t.indicatorStates.poweredDown==='System Powered Down'});t.keyTests={...t.keyTests,avData:v('#tf-avdata')||t.keyTests?.avData||'Not Run'};t.cclStatus=v('#tf-ccl-status')||t.cclStatus||'Confirm CCL Required';t.notes=v('#tf-notes');t.nextSystemTasksMode=(v('#tf-nexttasks-mode')||'AUTO').toUpperCase()==='MANUAL'?'MANUAL':'AUTO';t.nextSystemTasksManual=[v('#tf-nexttask-1'),v('#tf-nexttask-2'),v('#tf-nexttask-3'),v('#tf-nexttask-4'),v('#tf-nexttask-5')];t.currentChecklist=v('#tf-check');t.microSchedule=v('#tf-micro');t.microStart=v('#tf-micro-start');t.microComplete=v('#tf-micro-complete');let newLead=v('#tf-leadtask');ensureFiChecklistStates(t);document.querySelectorAll('[data-fi-visual]').forEach(el=>{t.fiChecklistStates[el.dataset.fiVisual]=el.value});ensureLeadTasks(t);document.querySelectorAll('[data-lead-status]').forEach(el=>{let i=Number(el.dataset.leadStatus);if(t.leadTasks[i])t.leadTasks[i].status=el.value});document.querySelectorAll('[data-lead-notes]').forEach(el=>{let i=Number(el.dataset.leadNotes);if(t.leadTasks[i])t.leadTasks[i].notes=el.value});if(newLead!==oldLead)applyLeadBaseline(t,newLead);else t.currentLeadTask=newLead;t.leadProgress=leadProgress(t);note11(t,v('#tf-latest'));t.sourceRequired=v('#tf-source-required');t.sourceStatus=v('#tf-source-status');t.sourceHandoff=v('#tf-source-handoff');t.sourceStart=v('#tf-source-start');t.sourceComplete=v('#tf-source-complete');t.sourceNotes=v('#tf-source-notes');t.strRequired=v('#tf-str-required');t.strStatus=v('#tf-str-status');t.strDue=v('#tf-str-due');t.strNotes=v('#tf-str-notes');t.shipping.scheduleStatus=v('#tf-sch-status');t.shipping.scheduleSent=v('#tf-sch-sent')==='Yes';t.shipping.completed=t.shipping.completed||{};document.querySelectorAll('.tool-milestones [data-ms-plan]:not([readonly])').forEach(el=>t.shipping[el.dataset.msPlan]=el.value||'');document.querySelectorAll('.tool-milestones [data-ms-actual]').forEach(el=>t.shipping.completed[el.dataset.msActual]=el.value||'');document.querySelectorAll('.tool-milestones [data-ms-complete]').forEach(el=>{let k=el.dataset.msComplete;if(!el.checked)t.shipping.completed[k]='';else if(!t.shipping.completed[k])t.shipping.completed[k]=today()});t.shipping.notes=v('#tf-sch-notes');if(t.toolStatus==='Shipped'&&v('#tf-actual-ship')){t.shipping.actualShipDate=v('#tf-actual-ship');t.shippedAt=t.shipping.actualShipDate}let rows=[...document.querySelectorAll('[data-nc]')];t.ncs=rows.map(readNcFormRow);if(t.toolStatus==='Engineering'&&!t.engineeringHandoffDate)t.engineeringHandoffDate=today();if(t.toolStatus==='Powered Down'&&!t.poweredDownDate)t.poweredDownDate=today();collectWaferToolEdit(t,document);linkEditorBadges(t,document);badgeDraft36(t,root);t.conditionFlags.postmag=t.indicatorStates.postmag==='Remove Postmag';t.conditionFlags.opk=['Requires OPK','OPK Requested','OPK Received','OPK Installed','OPK Testing','OPK Installed and Tested'].includes(t.indicatorStates.opk);applyRules(t);return oldId}

function dateOnly(d){let x=d?new Date(d+'T12:00:00'):new Date();return isNaN(x)?new Date():x}
function isoDate(d){let y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`}
function addDays(d,n){let x=new Date(d);x.setDate(x.getDate()+n);return x}
function weekRange(kind,anchor){let d=dateOnly(anchor||today()),day=d.getDay();if(kind==='weekday'){let delta=day===0?-6:1-day,start=addDays(d,delta),end=addDays(start,4);return[start,end]}let delta=day===0?-1:6-day,start=addDays(d,delta),end=addDays(start,1);return[start,end]}
function priorityTitle(kind){let meta=state.priorityMeta[kind]||{},[a,b]=weekRange(kind,meta.anchor||today());return `${kind==='weekend'?'WEEKEND':'WEEKDAY'} PRIORITIES — ${fmtDate(isoDate(a))} – ${fmtDate(isoDate(b))}`}
function syncPriorityList(kind){let existing=new Map((state.priorities[kind]||[]).map(p=>[p.tool,p])),tools=morningSortTools(priorityEligibleTools());let rows=tools.map((t,i)=>{let p=existing.get(t.id)||{};return{tool:t.id,priority:p.priority||i+1,assignment:p.assignment||t.driver||'Unassigned',notes:p.notes||'',autoScore:p.autoScore||0}});state.priorities[kind]=rows;return rows}
let priorityDraftBackup=null;
function capturePriorityDraft(){const kind=route.sub==='weekend'?'weekend':'weekday';state.priorities[kind]=[...document.querySelectorAll('[data-priority]')].map(row=>{const get=k=>row.querySelector('[data-pf="'+k+'"]')?.value||'';const t=state.tools.find(t=>t.id===row.dataset.priority);if(t)for(const k of ['salesOrder','customer','shipDate','cleanroom'])t[k]=get(k);return {tool:row.dataset.priority,priority:Number(get('priority'))||0,assignment:get('assignment'),notes:get('notes')}});const meta=state.priorityMeta[kind];for(const [id,key] of [['priorityAnchor','anchor'],['weekendManager','manager'],['weekendLead','lead']]){const el=document.getElementById(id);if(el)meta[key]=el.value}}
function volunteerTable(day,arr){return `<div class="volunteer-panel"><div class="volunteer-head"><b>${day.toUpperCase()} VOLUNTEERS</b><button class="btn" type="button" data-add-volunteer="${day.toLowerCase()}">+ ADD ${day.toUpperCase()} VOLUNTEER</button></div>${arr.map((v,i)=>`<div class="volunteer-row" data-volunteer="${day.toLowerCase()}-${i}"><input data-vf="name" placeholder="Name" value="${esc(v.name||'')}"><input data-vf="hours" placeholder="Hours" value="${esc(v.hours||'')}"><textarea data-vf="notes" placeholder="Notes">${esc(v.notes||'')}</textarea><button type="button" class="btn danger-mini" data-remove-volunteer="${day.toLowerCase()}" data-volunteer-index="${i}">×</button></div>`).join('')||'<p class="muted">No volunteers entered.</p>'}</div>`}
function volunteerDisplay(day,arr){return `<div class="volunteer-panel"><div class="volunteer-head"><b>${day.toUpperCase()} VOLUNTEERS</b></div>${arr.map(v=>`<div class="volunteer-display-row"><b>${esc(v.name||'—')}</b><span>${esc(v.hours||'')}</span><span>${esc(v.notes||'')}</span></div>`).join('')||'<p class="muted">No volunteers entered.</p>'}</div>`}
function prioritySourceControl(){let s=state.config?.priorityBadgeSource||'lead';return `<div class="priority-source-control"><div><b>TOOL CARD PRIORITY BADGE SOURCE</b></div><div class="priority-source-buttons"><button class="btn ${s==='commandCenter'?'active':''}" data-priority-source="commandCenter">COMMAND CENTER</button><button class="btn ${s==='lead'?'active':''}" data-priority-source="lead">LEADS / MANAGERS</button></div></div>`}
function priorityView(kind,heading=true){
  let list=syncPriorityList(kind),map=new Map(nonArchivedTools().map(t=>[t.id,t])),meta=state.priorityMeta[kind]||{},ccRanks=commandCenterPriorityRanks(),ccById=new Map(commandCenterPriorityList().map(x=>[x.tool.id,x])),source=state.config?.priorityBadgeSource||'lead';
  let rows=[...list].sort((a,b)=>source==='commandCenter'?((ccRanks.get(String(a.tool))||9999)-(ccRanks.get(String(b.tool))||9999)||Number(a.priority||9999)-Number(b.priority||9999)):(Number(a.priority||9999)-Number(b.priority||9999)));
  let vols=kind==='weekend'?`<div class="weekend-leadership-view"><b>WEEKEND MANAGER:</b> ${esc(meta.manager||'NOT ASSIGNED')} &nbsp; <b>WEEKEND FI LEAD:</b> ${esc(meta.lead||'NOT ASSIGNED')}</div><div class="volunteer-display">${volunteerDisplay('Saturday',meta.saturday||[])}${volunteerDisplay('Sunday',meta.sunday||[])}</div>`:'';
  return `${heading?centerPageTitle((kind==='weekend'?'WEEKEND':'WEEKDAY')+' PRIORITIES'):''}<section class="panel priority-frame">${prioritySourceControl()}${vols}${list.length?`<table class="data-table priority-compare-table"><thead><tr><th>Lead Priority</th><th>Command Center Priority</th><th>Difference</th><th>UTID</th><th>Model</th><th>Sales Order</th><th>Customer</th><th>MFG Ship Date</th><th>Tool Assignment</th><th>Why Command Center?</th></tr></thead><tbody>${rows.map(p=>{let t=map.get(p.tool)||{},cc=ccRanks.get(String(p.tool))||'—',diff=typeof cc==='number'?Number(p.priority)-cc:0,intel=ccById.get(String(p.tool)),why=(intel?.reasons||[]).join(' · ')||'NO HIGH-RISK CONDITIONS';return `<tr class="clickrow" data-tool="${esc(p.tool)}"><td><b>#${p.priority}</b></td><td><b>${typeof cc==='number'?`#${cc} ${esc(priorityTier(cc,ccRanks.size))}`:'#—'}</b></td><td class="priority-diff ${diff===0?'match':Math.abs(diff)>=3?'large':''}">${diff===0?'MATCH':diff>0?`CC ${diff} HIGHER`:`CC ${Math.abs(diff)} LOWER`}</td><td><b>${esc(p.tool)}</b></td><td>${esc(t.model||'')}</td><td>${esc(t.salesOrder||'')}</td><td>${esc(t.customer||'')}</td><td>${esc(fmtDate(t.shipDate||''))}</td><td>${esc(p.assignment||t.driver||'')}</td><td class="multiline-cell priority-why">${intel?`<b>SCORE ${intel.score}/100</b><small> · URGENCY ${intel.breakdown.urgency}/40 · NC ${intel.breakdown.nc}/30 · SCHEDULE ${intel.breakdown.schedule}/20 · NC AGE ${intel.breakdown.duration}/10</small> · `:''}${esc(why)}</td></tr>`}).join('')}</tbody></table>`:'<p>No active FI workload tools.</p>'}</section>`
}
function priorityEdit(kind){if(!priorityDraftBackup)priorityDraftBackup=clone({tools:state.tools,priorities:state.priorities,priorityMeta:state.priorityMeta});let list=syncPriorityList(kind),current=new Map(list.map(p=>[p.tool,p])),toolMap=new Map(priorityEligibleTools().map(t=>[String(t.id),t])),ccRanks=commandCenterPriorityRanks(),source=state.config?.priorityBadgeSource||'lead',ordered=[...list].sort((a,b)=>source==='commandCenter'?((ccRanks.get(String(a.tool))||9999)-(ccRanks.get(String(b.tool))||9999)||Number(a.priority||9999)-Number(b.priority||9999)):((Number(a.priority)||9999)-(Number(b.priority)||9999)||morningCompare(toolMap.get(String(a.tool))||{},toolMap.get(String(b.tool))||{}))).map(p=>toolMap.get(String(p.tool))).filter(Boolean),meta=state.priorityMeta[kind]||{};let weekend=kind==='weekend'?`<div class="weekend-leadership"><label>WEEKEND MANAGER<select id="weekendManager"><option value="">SELECT MANAGER</option>${['Saidomar Temor','Miguel Lopez'].map(n=>option(n,n,meta.manager||'')).join('')}</select></label><label>WEEKEND FI LEAD<select id="weekendLead"><option value="">SELECT FI LEAD</option>${['Kenny Esan','Benson Tam','Tony Ferrer'].map(n=>option(n,n,meta.lead||'')).join('')}</select></label></div><div class="volunteer-editor">${volunteerTable('Saturday',meta.saturday||[])}${volunteerTable('Sunday',meta.sunday||[])}</div>`:'';return `<section class="panel priority-frame">${prioritySourceControl()}<div class="priority-datebar"><label>${kind==='weekend'?'Weekend Date':'Week Date'}<input id="priorityAnchor" type="date" value="${esc(meta.anchor||today())}"></label><b id="priorityRangeTitle">${esc(priorityTitle(kind))}</b></div>${weekend}<datalist id="priorityDriverRoster">${driverChoices().map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist><div class="priority-edit-wrap"><table class="data-table priority-edit priority-edit-full"><thead><tr><th>UTID / Tool</th><th>Priority</th><th>Model</th><th>Sales Order</th><th>Customer</th><th>MFG Ship Date</th><th>Cleanroom</th><th>Tool Assignment</th><th>Notes</th></tr></thead><tbody>${ordered.map(t=>{let p=current.get(t.id)||{};return `<tr data-priority="${esc(t.id)}"><td><b>${esc(t.id)}</b><small>${esc(String(t.codename||'').toUpperCase())}</small></td><td><select data-pf="priority" class="priority-rank-select">${Array.from({length:ordered.length},(_,i)=>`<option value="${i+1}" ${(Number(p.priority)||0)===i+1?'selected':''}>#${i+1}</option>`).join('')}</select></td><td><input data-pf="model" value="${esc(t.model||'')}" readonly></td><td><input data-pf="salesOrder" value="${esc(t.salesOrder||'')}"></td><td><input data-pf="customer" value="${esc(t.customer||'')}"></td><td><input data-pf="shipDate" type="date" value="${esc(t.shipDate||'')}"></td><td><input data-pf="cleanroom" value="${esc(t.cleanroom||'')}"></td><td><input data-pf="assignment" list="priorityDriverRoster" value="${esc(p.assignment||t.driver||'')}" title="Select a driver or enter multiple names separated by /"></td><td><textarea data-pf="notes" rows="3" placeholder="Enter multiple lines of notes...">${esc(p.notes||'')}</textarea></td></tr>`}).join('')}</tbody></table></div></section>`}
function packingMilestoneSummary(t){let c=t.shipping?.completed||{},force=t.toolStatus==='Shipped',short={subsystems:'SUBS',accessories:'ACC',cables:'CABLES',mat:'MST',is:'IS'};return shippingKeys(t).map(([k])=>{let done=force||!!c[k];return `<span class="milestone-pill ${done?'done':''}">${done?'✓':'○'} ${short[k]||k.toUpperCase()}</span>`}).join('')}
function shippingCenterTools(){
  const q=centerQuarter('shipping'),tools=summaryTools(q);
  if(q!==state.quarter)return tools;
  const byId=new Map(tools.map(t=>[t.id,t]));
  for(const t of operationalFleetTools())if(!byId.has(t.id))byId.set(t.id,t);
  return morningSortTools([...byId.values()]);
}
function shippingView(operationsMode=false){
  let a=operationsMode?dailyOrderedTools():shippingCenterTools(),waiting=a.filter(t=>['Waiting','In FI'].includes(fiSummaryStatus(t))),packing=a.filter(t=>fiSummaryStatus(t)==='Packing'),shipped=a.filter(t=>fiSummaryStatus(t)==='Shipped');
  const flow=operationsMode?'':`<div class="v10-shipping-flow">${[['BEFORE PACKING',waiting],['PACKING',packing],['SHIPPED',shipped]].map(([label,tools],index)=>`${index?'<i aria-hidden="true">→</i>':''}<section><header>${label} <b>${tools.length}</b></header><div class="shipping-tool-fleet">${tools.map(t=>toolPhotoIcon(t,shipCountdown(t).big)).join('')||'<p>None</p>'}</div></section>`).join('')}</div>`;
  return `${operationsMode?'':centerPageTitle(centerQuarter('shipping')+' FI SHIPPING CENTER')}${operationsMode?'':b752ShippingGraphs(a)+shippingPlanTable(a)}${flow}<div class="b7-center-heading"><h2>SHIPPING CONTROL · TOOL STATUS</h2><p>Tool status, packing handoffs and next shipping action. Select a tool to inspect or update its record.</p></div><section class="panel shipping-frame"><table class="data-table shipping-overview"><thead><tr><th>Tool</th><th>Model</th><th>FI Status</th><th>Ship Date</th><th>Shipping Status</th><th>Shipping Progress</th><th>Packing Progress</th>${operationsMode?'':'<th>Notes</th><th>Update</th>'}</tr></thead><tbody>${a.map(t=>{const displayed=fiSummaryStatus(t)==='Shipped'?{...t,toolStatus:'Shipped'}:t;let p=shippingProgress(displayed),ss=shippingLabel(displayed),enabled=t.toolStatus==='Packing';return `<tr class="clickrow" ${t.toolStatus==='Archived'?'data-archived-tool':'data-tool'}="${esc(t.id)}"><td><b>${esc(t.id)}</b></td><td>${esc(t.model)}</td><td>${esc(t.toolStatus)}</td><td>${esc(shipDayDate(t.shipDate)||'—')}</td><td><span class="shipping-state ${ss.css}">${ss.label}</span></td><td>${['NOT IN FI','IN FI','POWERED DOWN'].includes(ss.label)?(t.toolStatus==='Powered Down'?'0%':'—'):`<div class="track"><div class="fill green" style="width:${p}%"></div><span class="bar-value">${p}% COMPLETE</span></div>`}</td><td><div class="milestone-strip">${packingMilestoneSummary(t)}</div></td>${operationsMode?'':`<td class="shipping-notes-cell" title="${esc(t.shipping?.notes||'')}">${esc(t.shipping?.notes||'—')}</td><td>${enabled?`<button class="btn handoff-open" data-handoffs="${esc(t.id)}">UPDATE PROGRESS</button>`:`<span class="muted">${esc(shippingStep(t))}</span>`}</td>`}</tr>`}).join('')}</tbody></table></section>`;
}
function shippingEdit(){let a=shippingCenterTools().filter(t=>t.toolStatus!=='Archived');return `<section class="panel shipping-frame"><h2>${shippingPlanSource()==='lead'?'LEADS / MANAGEMENT SHIPPING PLAN':'SYSTEM INTELLIGENCE SHIPPING PLAN'}</h2><p class="helper">${shippingPlanSource()==='lead'?'EDIT PLANNED DATES · IS FOLLOWS SHIP DATE':'PLANNED DATES FOLLOW SHIP DATE · ACTUAL HANDOFFS ARE EDITABLE'}</p><table class="data-table shipping-edit-table"><thead><tr><th>Tool</th><th>Schedule Status</th><th>Sent</th><th>Actual Ship Date</th><th>Planned Power Off</th><th>Milestones</th><th>Notes</th></tr></thead><tbody>${a.map(t=>`<tr data-shipping="${esc(t.id)}"><td><b>${esc(t.id)}</b><br><small>${esc(t.toolStatus)}</small></td><td><select data-sf="scheduleStatus">${selectOptions(['Not Started','Created','Sent','Active','Complete'],t.shipping.scheduleStatus)}</select></td><td><select data-sf="scheduleSent">${selectOptions(['No','Yes'],t.shipping.scheduleSent?'Yes':'No')}</select></td><td><input type="date" data-sf="actualShipDate" aria-label="Actual ship date for ${esc(t.id)}" value="${esc(confirmedShipDate(t))}"></td><td>${shippingPlanFields(t)}</td><td><div class="shipping-milestone-editor">${shippingKeys(t).map(([k,l])=>milestoneEditor(t,k,l,true)).join('')}</div></td><td><textarea data-sf="notes">${esc(t.shipping.notes||'')}</textarea></td></tr>`).join('')}</tbody></table></section>`}
function milestoneEditor(t,k,label,usePlan=false){
  const actual=t.shipping?.completed?.[k]||'';
  const readOnly=usePlan&&(shippingPlanSource()!=='lead'||k==='is'||fiSummaryStatus(t)==='Shipped');
  const planned=readOnly?shippingPlan(t).dates[k]||'':t.shipping?.[k]||'';
  return `<div class="milestone-edit-row"><label class="milestone-check"><input type="checkbox" data-ms-complete="${k}" ${actual?'checked':''}> ${esc(label)}</label><label>Planned <input type="date" data-ms-plan="${k}" value="${esc(planned)}" ${readOnly?'readonly':''}>${usePlan&&!readOnly?`<small>AUTO: ${esc(fmtDate(shippingPlan(t,'commandCenter').dates[k]))}</small>`:''}</label><label>Actual <input type="date" data-ms-actual="${k}" value="${esc(actual)}"></label></div>`;
}
function meetingHistory(filter=''){let rows=state.meetings.filter(m=>!filter||m.type===filter);return `${centerPageTitle(filter?filter.toUpperCase():'MEETINGS')}<section class="panel meeting-history">${rows.map(m=>`<div class="ref-row clickrow" data-search-meeting="${esc(m.id)}"><b>${esc(m.type)}</b><span>${esc(fmtDate(m.date))} · ${esc(m.tool||m.status||'')}</span></div>`).join('')||'<p>No meetings found in the currently loaded dataset. Check the browser origin and the Local/Shared data mode before assuming records were deleted.</p>'}</section>`}
function meetingHome(){return meetingHistory()}

function morningDraftId(type,date=today()){return `draft-${type}-${date}`}
function findMorningDraft(type){let id=morningDraftId(type,today());return state.meetings.find(x=>x.id===id&&x.status==='Draft')||null}
function normalizeMorningAction(a){if(!a)return {id:uid('ma'),type:'Action',text:'',owner:'',due:''};return {id:a.id||uid('ma'),type:a.type||'Action',text:a.text||'',owner:a.owner||'',due:a.due||''}}
function normalizeMorningDraft(m,tools){m=clone(m||{});m.toolOrder=Array.isArray(m.toolOrder)&&m.toolOrder.length?m.toolOrder:tools.map(t=>t.id);m.toolNotes=m.toolNotes||{};m.toolActions=m.toolActions||{};tools.forEach(t=>{let a=m.toolActions[t.id];if(!Array.isArray(a))a=a&&typeof a==='object'?[a]:[];m.toolActions[t.id]=a.map(normalizeMorningAction)});let ga=m.generalActions;if(!Array.isArray(ga))ga=m.generalAction&&m.generalAction.text?[m.generalAction]:[];m.generalActions=ga.map(normalizeMorningAction);return m}
function morningMeetingTools(m){return dailyOrderedTools()}
function startMorningMeeting(){let type=route.sub==='weekend'?'Weekend Morning Meeting':'Weekday Morning Meeting',tools=dailyOrderedTools(),saved=findMorningDraft(type);mode='morningMeeting';meetingDraft=normalizeMorningDraft(saved||{type,date:today(),startedAt:nowISO(),onCallManager:'',onCallMDE:'',onCallPlanner:'',generalNotes:'',toolNotes:Object.fromEntries(tools.map(t=>[t.id,''])),toolActions:{},generalActions:[],toolOrder:tools.map(t=>t.id)},tools);dirty=false;render()}
function morningActionRows(actions,scope){actions=Array.isArray(actions)?actions:[];return `<div class="morning-action-list">${actions.map((a,i)=>`<div class="morning-action-row" data-mm-task-scope="${esc(scope)}" data-mm-task-index="${i}"><select data-mm-task-field="type">${selectOptions(['Action','Reminder','Alert'],a.type||'Action')}</select><input data-mm-task-field="text" placeholder="Task / reminder / alert" value="${esc(a.text||'')}"><input data-mm-task-field="owner" placeholder="Owner" value="${esc(a.owner||'')}"><input data-mm-task-field="due" type="date" value="${esc(a.due||'')}"><button type="button" class="btn danger-mini" data-mm-remove-task="${i}" data-mm-scope="${esc(scope)}">×</button></div>`).join('')}</div>`}
function morningMeetingForm(m){let weekend=m.type.startsWith('Weekend'),tools=morningMeetingTools(m);m=normalizeMorningDraft(m,tools);meetingDraft=m;let oncall=weekend?`<div class="oncall-grid"><label>On-Call Manager<input id="mm-manager" value="${esc(m.onCallManager||'')}"></label><label>On-Call MDE<input id="mm-mde" value="${esc(m.onCallMDE||'')}"></label><label>On-Call Planner<input id="mm-planner" value="${esc(m.onCallPlanner||'')}"></label></div>`:'';return `<section class="panel morning-meeting"><div class="meeting-title">${esc(m.type.toUpperCase())} · ${esc(fmtDate(m.date))}${findMorningDraft(m.type)?' · SAVED DRAFT':''}</div>${oncall}${tools.map((t,i)=>{let actions=m.toolActions?.[t.id]||[];return `<article class="meeting-tool"><div class="meeting-tool-head"><b>${i+1}. ${esc(t.id)} · ${esc(String(t.codename||'').toUpperCase())} · ${esc(t.model)}</b><span>${esc(t.toolStatus)} · ${esc(performance(t)[0])}</span></div><div class="meeting-snapshot"><span>Checklist: <b>${esc(t.currentChecklist)}</b></span><span>Customer: <b>${esc(t.customer)}</b></span><span>Ship: <b>${esc(fmtDate(t.shipDate))}</b></span><span>Driver: <b>${esc(t.driver)}</b></span><span>Lamp: <b>${Number(t.lamp)||0}</b></span></div><label>Tool Meeting Notes<textarea data-mm-note="${esc(t.id)}">${esc(m.toolNotes?.[t.id]||'')}</textarea></label><div class="morning-actions-head"><b>TASKS / REMINDERS / ALERTS</b><button type="button" class="btn" data-mm-add-task data-mm-scope="${esc(t.id)}">+ ADD TASK</button></div>${morningActionRows(actions,t.id)}</article>`}).join('')}<div class="general-meeting"><label>GENERAL MEETING NOTES<textarea id="mm-general">${esc(m.generalNotes||'')}</textarea></label><div class="morning-actions-head"><b>GENERAL TASKS / REMINDERS / ALERTS</b><button type="button" class="btn" data-mm-add-task data-mm-scope="general">+ ADD TASK</button></div>${morningActionRows(m.generalActions||[],'general')}</div></section>`}
function collectMorningMeeting(){let m=meetingDraft;if(!m)return;let tools=morningMeetingTools(m);m.date=m.date||today();m.onCallManager=document.querySelector('#mm-manager')?.value||m.onCallManager||'';m.onCallMDE=document.querySelector('#mm-mde')?.value||m.onCallMDE||'';m.onCallPlanner=document.querySelector('#mm-planner')?.value||m.onCallPlanner||'';m.generalNotes=document.querySelector('#mm-general')?.value||'';m.toolNotes=m.toolNotes||{};document.querySelectorAll('[data-mm-note]').forEach(x=>m.toolNotes[x.dataset.mmNote]=x.value);m.toolActions=m.toolActions||{};tools.forEach(t=>{m.toolActions[t.id]=[...document.querySelectorAll(`[data-mm-task-scope="${CSS.escape(t.id)}"]`)].map(r=>({id:m.toolActions?.[t.id]?.[Number(r.dataset.mmTaskIndex)]?.id||uid('ma'),type:r.querySelector('[data-mm-task-field="type"]')?.value||'Action',text:r.querySelector('[data-mm-task-field="text"]')?.value||'',owner:r.querySelector('[data-mm-task-field="owner"]')?.value||'',due:r.querySelector('[data-mm-task-field="due"]')?.value||''})).filter(a=>a.text||a.owner||a.due)});m.generalActions=[...document.querySelectorAll('[data-mm-task-scope="general"]')].map(r=>({id:m.generalActions?.[Number(r.dataset.mmTaskIndex)]?.id||uid('ma'),type:r.querySelector('[data-mm-task-field="type"]')?.value||'Action',text:r.querySelector('[data-mm-task-field="text"]')?.value||'',owner:r.querySelector('[data-mm-task-field="owner"]')?.value||'',due:r.querySelector('[data-mm-task-field="due"]')?.value||''})).filter(a=>a.text||a.owner||a.due);m.toolOrder=Array.isArray(m.toolOrder)&&m.toolOrder.length?m.toolOrder:tools.map(t=>t.id)}
function saveMorningMeeting(complete=false){collectMorningMeeting();let m=meetingDraft;if(!m)return;let actions=[],severityFor=type=>type==='Alert'?'Critical':type==='Reminder'?'Reminder':'Attention';Object.entries(m.toolActions||{}).forEach(([tool,list])=>(Array.isArray(list)?list:[]).forEach(a=>{if(a.text)actions.push({id:uid('act'),severity:severityFor(a.type),tool,text:a.text,owner:a.owner,due:a.due,status:'Open',createdAt:nowISO(),sourceMeeting:m.type,sourceTaskId:a.id})}));(m.generalActions||[]).forEach(a=>{if(a.text)actions.push({id:uid('act'),severity:severityFor(a.type),tool:'',text:a.text,owner:a.owner,due:a.due,status:'Open',createdAt:nowISO(),sourceMeeting:m.type,sourceTaskId:a.id})});let draftId=morningDraftId(m.type,m.date||today());if(complete){state.meetings=state.meetings.filter(x=>x.id!==draftId);let completedId=`morning-${m.type?.toLowerCase().includes('weekend')?'weekend':'weekday'}-${m.date||today()}`;state.meetings=state.meetings.filter(x=>x.id!==completedId);let existingActionKeys=new Set(state.actions.map(a=>`${a.sourceMeeting||''}|${a.sourceTaskId||''}`));state.actions.unshift(...actions.filter(a=>!existingActionKeys.has(`${a.sourceMeeting||''}|${a.sourceTaskId||''}`)));let mt=clone(morningMeetingTools(m));state.meetings.unshift({...clone(m),id:completedId,endedAt:nowISO(),status:'Complete',toolSnapshots:mt});let sid=`${m.type?.toLowerCase().includes('weekend')?'weekend':'weekday'}-${m.date||today()}`;state.statusRecords=state.statusRecords.filter(x=>x.id!==sid);state.statusRecords.unshift({id:sid,kind:m.type?.toLowerCase().includes('weekend')?'Weekend Morning Status':'Weekday Morning Status',date:m.date||today(),savedAt:nowISO(),tools:mt});if(!saveState('MORNING MEETING COMPLETED'))return;mode='view';meetingDraft=null;render()}else{let rec={...clone(m),id:draftId,savedAt:nowISO(),status:'Draft'};let i=state.meetings.findIndex(x=>x.id===draftId);if(i>=0)state.meetings[i]=rec;else state.meetings.unshift(rec);saveState('MORNING MEETING SAVED');toast('✓ MORNING MEETING SAVED — RESUME AVAILABLE')}}
function meetingTaskRows(m){m.tasks=Array.isArray(m.tasks)?m.tasks:[];return `<div class="meeting-task-list">${m.tasks.map((x,i)=>`<div class="meeting-task-row" data-meeting-task="${i}"><b>TASK ${i+1}</b><input data-mtf="text" value="${esc(x.text||'')}" placeholder="Action / task"><input data-mtf="owner" value="${esc(x.owner||'')}" placeholder="Owner"><input data-mtf="due" type="date" value="${esc(x.due||'')}"><button class="btn" data-remove-meeting-task="${i}">×</button></div>`).join('')}</div>`}
function captureMeetingForm(){if(!meetingDraft)return;let v=id=>document.querySelector(id)?.value||'';meetingDraft.tool=v('#mf-tool');meetingDraft.nc=v('#mf-nc');meetingDraft.date=v('#mf-date')||today();meetingDraft.owner=v('#mf-owner');meetingDraft.notes=v('#mf-notes');meetingDraft.poa=v('#mf-poa');meetingDraft.disposition=v('#mf-disposition');meetingDraft.tasks=[...document.querySelectorAll('[data-meeting-task]')].map(r=>({id:r.dataset.taskId||uid('task'),text:r.querySelector('[data-mtf="text"]')?.value||'',owner:r.querySelector('[data-mtf="owner"]')?.value||'',due:r.querySelector('[data-mtf="due"]')?.value||''})).filter(x=>x.text||x.owner||x.due)}
function meetingForm(m){let escMode=m.type==='Escalation Meeting';m.tasks=Array.isArray(m.tasks)?m.tasks:[];return `<section class="panel"><h2>${esc(m.type).toUpperCase()}</h2><div class="form-grid">${escMode?selField('Tool','mf-tool',activeTools().map(t=>option(t.id,`${t.id} · ${t.codename}`,m.tool)).join(''),m.tool):''}${escMode?field('NC','mf-nc',m.nc):''}${field('Date','mf-date',m.date||today(),'date')}${field('Meeting Lead / Facilitator','mf-owner',m.owner||'')}<div class="field span4"><label>Meeting Notes</label><textarea id="mf-notes">${esc(m.notes||'')}</textarea></div>${escMode?`<div class="field span4"><label>POA / Decision</label><textarea id="mf-poa">${esc(m.poa||'')}</textarea></div>${selField('FI Disposition','mf-disposition',selectOptions(['Continue FI','Continue with Restrictions','FI Blocked','TBD'],m.disposition||'TBD'),m.disposition||'TBD')}`:''}<div class="field span4"><div class="panel-head"><label>ACTION TASKS</label><button class="btn" type="button" data-add-meeting-task>+ ADD TASK</button></div>${meetingTaskRows(m)}</div></div></section>`}

function actionView(){let manual=state.actions||[],manualOpen=manual.filter(a=>a.status!=='Complete'),norm=x=>String(x||'Attention').toLowerCase(),e=commandCenterEngine(),system=[...e.critical.map(x=>({system:true,severity:'Critical',tool:x.tool.id,text:(x.reasons||[]).join(' · ')})),...e.attention.map(x=>({system:true,severity:'Attention',tool:x.tool.id,text:(x.reasons||[]).join(' · ')}))],open=[...system,...manualOpen],all=[...system,...manual],counts={critical:open.filter(a=>norm(a.severity)==='critical').length,attention:open.filter(a=>norm(a.severity)==='attention').length,reminder:open.filter(a=>norm(a.severity)==='reminder').length,information:open.filter(a=>norm(a.severity)==='information').length};let list=route.sub==='history'?manual.filter(a=>a.status==='Complete'):route.sub==='open'?open:open.filter(a=>norm(a.severity)===String(route.sub||'').toLowerCase());let card=a=>a.system?`<div class="action-card ${norm(a.severity)} system-action-card clickrow" data-alert-tool="${esc(a.tool)}"><div class="panel-head"><b>${esc(String(a.severity||'Attention').toUpperCase())} · ${esc(a.tool)} <span class="system-action-chip">AUTO / SYSTEM</span></b><span>ACTIVE</span></div><div>${esc(a.text||'')}</div><small>Source: COMMAND CENTER BRAIN · Clears automatically when the underlying condition clears.</small><button class="btn" data-alert-tool="${esc(a.tool)}">OPEN TOOL</button></div>`:`<div class="action-card ${norm(a.severity)} clickrow" data-edit-action="${esc(a.id)}"><div class="panel-head"><b>${esc(String(a.severity||'Attention').toUpperCase())}${a.tool?' · '+esc(a.tool):''}</b><span>${a.status==='Complete'?'HISTORY':'OPEN'}</span></div><div>${esc(a.text||'')}</div><small>Owner: ${esc(a.owner||'Unassigned')} · Due: ${esc(fmtDate(a.due||''))}${a.sourceMeeting?' · '+esc(a.sourceMeeting):''}${a.completedAt?' · Cleared '+esc(fmtDate(String(a.completedAt).slice(0,10))):''}</small>${a.status!=='Complete'?`<button class="btn" data-actiondone="${esc(a.id)}">CLEAR / COMPLETE</button>`:''}</div>`;return `${centerPageTitle('ACTION CENTER')}<section class="panel action-frame"><div class="summary-grid action-summary"><div class="summary-box critical-box"><span>CRITICAL</span><b>${counts.critical}</b></div><div class="summary-box attention-box"><span>ATTENTION</span><b>${counts.attention}</b></div><div class="summary-box reminder-box"><span>REMINDERS</span><b>${counts.reminder}</b></div><div class="summary-box information-box"><span>INFORMATION</span><b>${counts.information}</b></div></div><p class="helper action-system-helper"><b>AUTO / SYSTEM</b> Critical and Attention items are generated live from Systems Requiring Attention and clear automatically when the tool condition clears. On Track tools are not actions.</p><div class="action-history-tools"><input id="actionHistorySearch" class="search-box" placeholder="Search actions, tool, owner or text..."></div><div class="action-list">${list.map(card).join('')||'<p>No actions in this view.</p>'}</div></section>`}
function editAction(id){let a=state.actions.find(x=>x.id===id);if(!a)return;modal(`<div class="modal-form"><h2>${a.status==='Complete'?'ACTION HISTORY':'EDIT ACTION'}</h2><div class="form-grid">${selField('Type','ea-severity',selectOptions(['Critical','Attention','Reminder','Information'],a.severity||'Attention'),a.severity||'Attention')}${selField('Related Tool','ea-tool',`<option value="">None</option>${selectOptions(nonArchivedTools().map(t=>t.id),a.tool||'')}`,a.tool||'')}${field('Assigned To','ea-owner',a.owner||'')}${field('Due Date','ea-due',a.due||'','date')}<div class="field span4"><label>Action / Reminder</label><textarea id="ea-text">${esc(a.text||'')}</textarea></div><div class="field span4"><label>Resolution / History Notes</label><textarea id="ea-resolution">${esc(a.resolution||'')}</textarea></div></div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button>${a.status==='Complete'?`<button class="btn" data-reopen-action="${esc(a.id)}">REOPEN</button><button class="btn danger" data-delete-action="${esc(a.id)}">DELETE PERMANENTLY</button>`:`<button class="btn primary" data-actiondone="${esc(a.id)}">CLEAR / COMPLETE</button>`}<button class="btn save" data-save-action-edit="${esc(a.id)}">SAVE CHANGES</button></div></div>`)}
function referenceDetail(r){modal(`<div class="modal-form reference-detail"><h2>REFERENCE DETAIL</h2><div class="form-grid">${field('Title','er-title',r.title||'')}${selField('Category','er-category',selectOptions(['Troubleshooting','Part Number','Procedure','Shortcut','Options','Checklist','Software','Shipping','Contact','General'],r.category||'General'),r.category||'General')}${field('Part Number','er-part',r.partNumber||'')}${field('Tags','er-tags',r.tags||'')}<div class="field span4"><label>Notes / Reference</label><textarea id="er-notes">${esc(r.notes||'')}</textarea></div><div class="field span4"><label>URL / Network File</label><input id="er-url" value="${esc(r.url||'')}"></div>${selField('Favorite','er-favorite',selectOptions(['No','Yes'],r.favorite?'Yes':'No'),r.favorite?'Yes':'No')}</div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn danger" data-delete-reference="${esc(r.id)}">DELETE REFERENCE</button><button class="btn save" data-save-reference-edit="${esc(r.id)}">SAVE CHANGES</button></div></div>`)}
function referenceView(){let fav=state.references.filter(r=>r.favorite),recent=state.references.slice(-5).reverse(),groups={};state.references.forEach(r=>(groups[r.category||'General']??=[]).push(r));return `${centerPageTitle('REFERENCE LIBRARY')}<section class="panel"><input id="refSearch" class="search-box" placeholder="Search title, part number, notes or tags..."></section><section class="panel"><div class="reference-group"><h3>★ FAVORITES · ${fav.length}</h3>${fav.map(refRow).join('')||'<p class="muted">No favorites.</p>'}</div><div class="reference-group"><h3>RECENTLY USED · ${recent.length}</h3>${recent.map(refRow).join('')||'<p class="muted">None.</p>'}</div>${Object.entries(groups).map(([g,a])=>`<div class="reference-group"><h3>${esc(g)} · ${a.length} NOTE${a.length===1?'':'S'}</h3>${a.map(refRow).join('')}</div>`).join('')}</section>`}
function refRow(r){return `<div class="ref-row clickrow" data-search-ref="${esc(r.id)}"><b>${r.favorite?'★ ':''}${esc(r.title)}</b><span>${esc(r.tags||'')} ${r.updated?`· Updated ${fmtDate(r.updated)}`:''}</span></div>`}
function archiveView(){
  let showQuarters=route.center!=='archive'||route.sub==='quarters',showTools=route.center!=='archive'||route.sub==='tools';
  let a=state.tools.filter(t=>t.toolStatus==='Archived'),groups={};
  a.forEach(t=>{let q=t.quarter||t.originalQuarter||'UNKNOWN';(groups[q]??=[]).push(t)});
  let qa=Object.values(state.config?.quarterArchives||{}).sort((x,y)=>String(y.quarter).localeCompare(String(x.quarter)));
  let title=route.center==='archive'?(route.sub==='tools'?'TOOL ARCHIVES':'QUARTER ARCHIVES'):'ARCHIVE';
  let qhtml=showQuarters?(qa.length?`<section class="quarter-final-archive"><h2>FINAL QUARTER SUMMARIES</h2><p class="helper">Created automatically the day after each quarter ends. These snapshots stay frozen even when later tool records change.</p>${qa.map(quarterArchiveCard).join('')}</section>`:`<section class="panel"><h2>FINAL QUARTER SUMMARIES</h2><p>No quarter-close snapshots yet. They are created automatically the day after a quarter ends.</p></section>`):'';
  let thtml=showTools?`<section class="panel"><h2>ARCHIVED TOOLS</h2>${Object.keys(groups).sort().reverse().map(q=>`<details class="archive-quarter" open><summary>${esc(q)} · ${groups[q].length} TOOLS</summary><table class="data-table"><thead><tr><th>UTID</th><th>Code Name</th><th>Alias</th><th>Checklist</th><th>Ship</th><th>Customer</th><th>Driver</th></tr></thead><tbody>${groups[q].map(t=>`<tr class="clickrow" data-archived-tool="${esc(t.id)}"><td><b>${esc(t.id)}</b></td><td>${esc(t.codename)}</td><td>${esc(t.alias||'')}</td><td>${esc(checklistLabel(t,t.currentChecklist))}</td><td>${esc(fmtDate(t.shipDate))}</td><td>${esc(t.customer)}</td><td>${esc(t.driver)}</td></tr>`).join('')}</tbody></table></details>`).join('')||'<p>No individually archived tools yet.</p>'}</section>`:'';
  return `${centerPageTitle(title)}${qhtml}${thtml}`;
}

function searchView(){return `${centerPageTitle('SEARCH')}<section class="panel search-frame smart-search search-center-locked"><h2>COMMAND CENTER SEARCH</h2><div class="search-entry"><input id="globalSearch" class="search-box" placeholder="Type a Command Center query..."><button type="button" id="globalSearchButton" class="btn primary search-submit">SEARCH</button></div><div id="searchResults" class="search-results-bottom"></div></section>`}
function mysteryCfg(f){let base={title:'MISSION COMPLETE!',headline:'RAAAIDERS!',line1:`ALL ${f.toUpperCase()} SYSTEMS SHIPPED`,line2:'GREAT JOB TEAM!',media:'raiders.jpg',showCount:true};return Object.assign(base,state.config.mystery?.[f]||{})}

const clocks38=[
 ['liveSeconds','live','Live Operations',8],
 ['toolSeconds','tool','Presentation · Tool Card',20],
 ['summarySeconds','summary','Presentation · Quarter Summary',15],
 ['hybridSeconds','hybrid','Presentation · Hybrid',8]
];
function seconds38(value,fallback){
 const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=3600?n:fallback
}
function b718PresentationConfig(){
 const c={rotation:'alternate',sort:'priority',includeShipped:false,alerts:'overlay',statusPanels:true,autoRefresh:true,hideControls:true,...state.config?.presentation};
 for(const [key,,,d] of clocks38)c[key]=seconds38(c[key],d);
 if(!Array.isArray(c.liveOverrides))c.liveOverrides=[];
 return c
}
function liveDuration38(c,id){
 return seconds38(c.liveOverrides.find(r=>r?.id===id)?.seconds,c.liveSeconds)
}
function fields38(c){
 const tools=carouselTools();
 return `<p class="helper">Enter whole seconds from 1 to 3600. Play and Pause remain available on the tool card. The rotation sequence below applies to Tool Card and Quarter Summary.</p>
 <div class="form-grid clock38">${clocks38.map(([key,name,label])=>`<label>${label}<input type="number" required min="1" max="3600" step="1" id="b718-${name}-time" value="${c[key]}" data-time38="${key}"><small>Seconds per ${name==='summary'?'summary':'card'}</small></label>`).join('')}</div>
 <details class="override38"><summary>Live Operations · Individual tool times (${tools.length})</summary>
 <p>Leave blank to use the Live Operations interval. Overrides apply only to the listed UTID.</p>
 <div class="form-grid clock38">${tools.map(t=>{
 const n=seconds38(c.liveOverrides.find(r=>r?.id===t.id)?.seconds,'');
 return `<label>${esc(t.id)}<input type="number" min="1" max="3600" step="1" placeholder="Default" data-override38="${esc(t.id)}" value="${n}"></label>`
 }).join('')||'No tools available.'}</div></details>
 <p role="alert" id="clockError38"></p>`
}
function b718SavePresentationSettings(reset=false){
 const val=id=>document.getElementById(id)?.value,checked=id=>!!document.getElementById(id)?.checked;
 const previous=state.config?.presentation;
 const config=b718PresentationConfig();
 if(reset){
  if(!confirm('Reset all display times, individual overrides and presentation settings to defaults?'))return;
 }else{
  const changes=new Map(config.liveOverrides.filter(r=>r?.id).map(r=>[r.id,r.seconds]));
  for(const input of document.querySelectorAll('#b7-admin-presentation :is([data-time38],[data-override38])')){
   const key=input.dataset.time38,id=input.dataset.override38,n=seconds38(input.value,null);
   if(!n&&(key||input.value!==''||input.validity.badInput)){
    const parent=input.closest('details');if(parent)parent.open=true;
    document.getElementById('clockError38').textContent='Enter a whole number from 1 to 3600 seconds.';
    input.focus();input.reportValidity();return
   }
   if(key)config[key]=n;else if(n)changes.set(id,n);else changes.delete(id)
  }
  config.liveOverrides=Array.from(changes,([id,seconds])=>({id,seconds}));
  Object.assign(config,{rotation:val('b718-rotation')||'alternate',sort:val('b718-sort')||'priority',includeShipped:checked('b718-shipped'),alerts:val('b718-alerts')||'overlay',statusPanels:checked('b718-panels'),autoRefresh:checked('b718-refresh'),hideControls:checked('b718-controls')})
 }
 state.config??={};state.config.presentation=reset?{}:config;
 if(!saveState(reset?'ROTATION DEFAULTS RESTORED':'ROTATION SETTINGS SAVED')){
  state.config.presentation=previous;document.getElementById('clockError38').textContent='Save failed. Previous settings retained.';return
 }
 render()
}
// Keep the same deadline through unrelated data and status refreshes.
let timer38=null,screen38='';
function stop38(){
 if(timer38!==null)clearTimeout(timer38);
 timer38=null;screen38=''
}
function current38(){
 if(livePaused||dashboard37||presentationEditorActive||presentationToolOverlayActive||mode!=='view'||route.center!=='operations'||document.body.classList.contains('screenshot-mode')||document.querySelector('#modal:not(.hidden)'))return null;
 const type=presentationActive?({live:'tool',hybrid:'hybrid',summary:'summary'})[route.sub]:route.sub==='live'?'live':'';
 if(!type)return null;
 const c=b718PresentationConfig(),a=carouselTools(true),n=a.length;
 if(!n||n===1&&(type==='live'||type==='hybrid'||type==='tool'&&c.rotation==='tools'))return null;
 const index=((liveIndex%n)+n)%n,id=a[index].id;
 const seconds=type==='live'?liveDuration38(c,id):c[type+'Seconds'];
 return {key:JSON.stringify([type,id,index,seconds,c.rotation,state.quarter,state.config?.toolViewQuarter,state.config?.summaryViewQuarter]),seconds,type,index,n,sequence:c.rotation}
}
function advance38({type,index,n,sequence}){
 if(type==='live'||type==='hybrid'){liveIndex=(index+1)%n;return}
 if(type==='summary'){
  route.sub='live';
  if(sequence==='alternate')liveIndex=(index+1)%n;
  else if(sequence==='cycle')liveIndex=0;
  return
 }
 if(sequence==='alternate'||sequence==='cycle'&&index===n-1){route.sub='summary';return}
 liveIndex=(index+1)%n
}
function schedule38(){
 const screen=current38();
 if(!screen)return stop38();
 if(screen.key===screen38&&timer38!==null)return;
 stop38();screen38=screen.key;
 timer38=setTimeout(()=>{
  const now=current38();stop38();
  if(now?.key!==screen.key)return schedule38();
  advance38(now);render()
 },screen.seconds*1000)
}

function b718PresentationSettingsPanel(){let c=b718PresentationConfig();return `<section id="b7-admin-presentation" class="panel b718-presentation-admin"><h2>LIVE OPERATIONS &amp; PRESENTATION TIMING</h2>${fields38(c)}<div class="form-grid"><label>Rotation sequence<select id="b718-rotation"><option value="alternate" ${c.rotation==='alternate'?'selected':''}>QUARTER SUMMARY → TOOL → QUARTER SUMMARY → NEXT TOOL</option><option value="cycle" ${c.rotation==='cycle'?'selected':''}>QUARTER SUMMARY → ALL TOOLS → REPEAT</option><option value="tools" ${c.rotation==='tools'?'selected':''}>TOOLS ONLY</option></select></label><label>Tool order<select id="b718-sort"><option value="priority" ${c.sort==='priority'?'selected':''}>PRIORITY</option><option value="ship" ${c.sort==='ship'?'selected':''}>SHIP DATE</option><option value="type" ${c.sort==='type'?'selected':''}>TOOL TYPE</option></select></label><label>Critical alerts<select id="b718-alerts"><option value="overlay" ${c.alerts==='overlay'?'selected':''}>DISPLAY ALERT AND CONTINUE</option><option value="pause" ${c.alerts==='pause'?'selected':''}>PAUSE ON CRITICAL ALERT</option><option value="normal" ${c.alerts==='normal'?'selected':''}>STATUS PANELS ONLY</option></select></label></div><div class="b718-setting-checks"><label><input type="checkbox" id="b718-shipped" ${c.includeShipped?'checked':''}> Include shipped tools</label><label><input type="checkbox" id="b718-panels" ${c.statusPanels?'checked':''}> Keep status panels visible</label><label><input type="checkbox" id="b718-refresh" ${c.autoRefresh?'checked':''}> Refresh when shared data changes</label><label><input type="checkbox" id="b718-controls" ${c.hideControls?'checked':''}> Auto-hide controls</label></div><div class="admin-actions"><button type="button" class="btn save" data-b718-presentation-save>SAVE ROTATION SETTINGS</button><button type="button" class="btn" data-b718-presentation-reset>RESET TO DEFAULTS</button></div></section>`;}
document.addEventListener('click',e=>{if(e.target.closest('[data-b718-presentation-save]')){e.preventDefault();b718SavePresentationSettings(false)}else if(e.target.closest('[data-b718-presentation-reset]')){e.preventDefault();b718SavePresentationSettings(true)}},true);

window.cc187AdminTool=()=>document.getElementById('cc187-admin-light')?(state.tools.find(t=>t.toolStatus!=='Archived')||{...defaultTool(),id:'PREVIEW'}):null;
/* Browser appearance is independent of site records and the List. */
const teamKey157='fi.browser.team.v1';
const teams157=[
 ['raiders','Raiders','Silver & black','#101010','#141414','#c4c8cb','#ffffff','#898f96'],
 ['lakers','Lakers','Purple & gold','#18082d','#552583','#fdb927','#ffe492','#b48bdf'],
 ['dodgers','Dodgers','Dodger blue, white & red','#031831','#005a9c','#e9f5ff','#ffffff','#ef4056'],
 ['galaxy','LA Galaxy','Navy, gold & sky blue','#00162e','#003456','#ffd200','#ffe973','#38bdf2']
];
const teamStore157=window.localStorage||localStorage;
let team157='raiders';
function master11(){
 return `<section class="panel" id="master11"><h2>MASTER CATALOGS · ${FI_SITE}</h2>
 <p>Paste Excel rows in this order — Part Number, Description, Quantity, Tool Type. Use All, a family, a model or a tool type. Separate multiple types with commas. Quantity and Tool Type are optional.</p>
 <p>These lists are specific to this browser, building and dataset. Save a spreadsheet copy for other computers. Removing a catalog entry does not change tool records or their history.</p>
 ${['optionsTracker','shipKitTracker'].map((k,i)=>`<article data-master11="${k}"><h3>${i?'SHIP KIT':'OPTIONS'}</h3>
 <textarea rows="9" aria-label="${i?'Ship kit':'Options'} master catalog" placeholder="Paste rows from Excel">${esc(catalogText11(k))}</textarea>
 <button class="btn" type="button" data-action11="save">SAVE LIST</button> <button class="btn" type="button" data-action11="reset">RELOAD SAVED</button>
 <strong role="status">${savedParts(k).length} SAVED</strong></article>`).join('')}</section>`
}
function catalogText11(k){return savedParts(k).map(x=>[x.partNumber,x.name,x.qty,x.types||'All'].join('\t')).join('\n')}
function matches11(t,x){
 if(!x.types)return true;
 const values=[t.codename,t.model,requiresMST(t)?'RG/CQ':t.family,'ALL','*'].filter(Boolean).map(v=>String(v).trim().toUpperCase());
 return x.types.toUpperCase().split(/[,;]/).some(v=>values.includes(v.trim()))
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action11]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 const panel=b.closest('[data-master11]'),k=panel.dataset.master11,area=panel.querySelector('textarea');
 if(b.dataset.action11==='save'){
  try{
   const rows=area.value.trim()?parseParts(area.value):[];
   const removed=savedParts(k).filter(x=>!rows.some(y=>partID(y)===partID(x)));
   if(removed.length&&!confirm('Remove '+removed.length+' entries from this catalog? Existing tool records stay unchanged.'))return;
   localStorage.setItem(partStorage(k),JSON.stringify(rows))
  }catch(err){return alert(err.message)}
 }else if(!confirm('Discard edits and reload this list?'))return;
 area.value=catalogText11(k);area.defaultValue=area.value;
 panel.querySelector('strong').textContent=savedParts(k).length+' SAVED'
},true)

function teamPanel157(){
 return `<section class="panel" id="theme157"><h2>TEAM THEME</h2>
 <p>Select a logo to change the colors for B7 and B5 on this browser. Signal tower lights and tool records stay the same.</p>
 <div class="choices157">${teams157.map(([id,name,colors,base,main,accent,light,edge],i)=>`
 <button type="button" data-team-choice="${id}" aria-pressed="${id===team157}" style="--base157:${base};--main157:${main};--accent157:${accent};--edge157:${edge};--pos157:${(i-1)*50}%">
 <span class="art157" aria-hidden="true"></span><strong>${name}</strong><span>${colors}</span>
 <span class="swatches157" aria-hidden="true"></span><span class="choice157">${id===team157?'✓ ACTIVE':'SELECT'}</span></button>`).join('')}</div>
 <p role="status" id="notice157">CURRENT THEME · ${teams157.find(t=>t[0]===team157)[1]}</p></section>`;
}
function applyTeam157(value,persist=false){
 const i=Math.max(0,teams157.findIndex(t=>t[0]===value));
 const [id,name,,base,main,accent,light,edge]=teams157[i];
 team157=id;
 const root=document.documentElement;
 root.dataset.fiTeam=id;
 for(const [token,color] of Object.entries({base,main,accent,light,edge}))root.style.setProperty('--'+token+'157',color);
 const logoSrc=i?'assets/team-logos157.png':'assets/raiders-header-logo.webp';
 for(const logo of document.querySelectorAll('header .b1239-raiders-logo,header .b1241-right-logo')){
  logo.src=logoSrc;logo.alt=name+' logo';
 }
 document.querySelectorAll('[data-team-choice]').forEach(button=>{
   const on=button.dataset.teamChoice===id;
   button.setAttribute('aria-pressed',String(on));
   button.querySelector('.choice157').textContent=on?'✓ ACTIVE':'SELECT';
 });
 let message='CURRENT THEME · '+name;
 if(persist){
  try{teamStore157.setItem(teamKey157,id);message=name+' · SAVED FOR THIS BROWSER'}
  catch(e){message=name+' · APPLIED FOR THIS SESSION ONLY. BROWSER STORAGE UNAVAILABLE.'}
 }
 const notice=document.querySelector('#notice157');if(notice)notice.textContent=message;
}
function pickTeam157(e){
 const button=e.target.closest?.('button[data-team-choice]');
 if(!button)return;
 e.preventDefault();e.stopImmediatePropagation();
 applyTeam157(button.dataset.teamChoice,true);
}
document.addEventListener('click',pickTeam157,true);
window.addEventListener('storage',e=>{if(e.key===teamKey157)applyTeam157(e.newValue)});
let initialTeam157;try{initialTeam157=teamStore157.getItem(teamKey157)}catch(e){}
applyTeam157(initialTeam157);

function adminView(){return `${teamPanel157()}${badgeSettings14()}${master11()}<section class="panel cc144-lighting-workspace" id="cc187-admin-light"><h2>SIGNAL TOWER LIGHTING</h2>${layoutPicker()}<div class="cc144-lighting-layout"><div class="cc144-lighting-tower"></div><div id="cc144-lighting-host"></div></div></section><section class="panel b7-admin-index"><h2>⚙ ADMINISTRATION DIRECTORY</h2><p class="helper">Select an administration category to jump to its existing controls. No production records are changed by navigation.</p><div class="b7-admin-index-grid"><a href="#theme157">TEAM THEME</a><a href="#badgePanel32">TOOL BADGES</a><a href="#master11">MASTER CATALOGS</a><a href="#cc187-admin-light">SIGNAL TOWER LIGHTING</a><a href="#b7-admin-presentation">📺 ROTATION / PRESENTATION</a><a href="#b7-admin-equipment">🧩 EQUIPMENT & COMPONENTS</a><a href="#b7-admin-mode">${FI_B5?'B5 SETUP':'🔐 DATA & MULTI-USER'}</a><a href="#b7-admin-quarter">📅 QUARTER PLANNING</a><a href="#b7-admin-cycle">⏱ CYCLE TIME</a><a href="#b7-admin-brain">🧠 BRAIN SETTINGS</a><a href="#b7-admin-mystery">🎁 MYSTERY BOXES</a><a href="#b7-admin-photos">🖼 TOOL PHOTOS</a><a href="#b7-admin-integrity">🛡 DATA INTEGRITY</a><a href="#b7-admin-customize">CUSTOMIZE COMMAND CENTER</a></div></section>${b718PresentationSettingsPanel()}${customizationPanel()}<section id="b7-admin-equipment" class="panel equipment-admin-panel"><h2>EQUIPMENT TRACKING CATALOG</h2><p class="helper">Computer types: SS, GPU, DBB, RTAT, SCC, DAS, Host, Dart. Component types: FWA, LCA and custom additions. Changes to the catalog are stored with the Command Center state.</p><div class="admin-actions"><button class="btn" type="button" data-equipment-catalog>MANAGE COMPONENT TYPES</button></div></section>${FI_B5?b5Setup():`<section id="b7-admin-mode" class="panel admin-mode-panel"><h2>COMMAND CENTER MODE</h2><div class="mode-banner ${state.environment==='PRODUCTION'?'production':'test'}">CURRENT MODE: <b>${esc(state.environment==='SCENARIO TEST'?'SHARED SCENARIO TEST':state.environment)}</b></div><div class="admin-mode-split"><div class="admin-mode-box local-mode-box"><h3>LOCAL COMMAND CENTER</h3><p class="helper">Local test controls affect browser data only. They never delete or overwrite Microsoft List records.</p><div class="admin-actions"><button class="btn primary" data-admin-mode="production" aria-pressed="${state.environment==='PRODUCTION'}">START / RETURN TO PRODUCTION</button><button class="btn" data-dataset="empty" aria-pressed="${state.environment==='EMPTY TEST'}">0 TOOL TEST</button><button class="btn" data-dataset="one" aria-pressed="${state.environment==='SINGLE TOOL TEST'}">1 TOOL TEST</button><button class="btn" data-dataset="nine" aria-pressed="${state.environment==='9 TOOL TEST'}">9 TOOL TEST</button><button class="btn danger" data-master-reset>MASTER RESET</button><button class="btn" data-act="export">EXPORT BACKUP</button><button class="btn" id="importJson">RESTORE BACKUP</button><input id="importFile" type="file" accept="application/json" class="hidden"></div><p class="helper"><b>LOCAL MASTER RESET</b> clears local/browser Command Center data only.</p></div><div class="admin-mode-box shared-mode-box"><h3>SHARED MULTI-USER COMMAND CENTER</h3><p class="helper">Shared test controls use the Microsoft List so Local and Shared test scenarios can be exercised the same way.</p><div class="admin-actions"><button class="btn save" data-shared-action="publish-production">IMPORT LOCAL PRODUCTION TO MULTI-USER</button><button class="btn save" data-shared-action="scenario-full">START SHARED SCENARIO</button><button class="btn" data-shared-action="scenario-empty">0 TOOL TEST</button><button class="btn" data-shared-action="scenario-one">1 TOOL TEST</button><button class="btn" data-shared-action="scenario-nine">9 TOOL TEST</button><button class="btn danger" data-shared-action="master-reset">MASTER RESET</button><button class="btn" data-shared-action="export-backup">EXPORT SHARED BACKUP</button><button class="btn" id="importSharedJson">RESTORE SHARED BACKUP</button><input id="importSharedFile" type="file" accept="application/json" class="hidden"><button class="btn" data-shared-action="refresh">REFRESH SHARED DATA</button><button class="btn" data-shared-action="users">ACTIVE USERS</button><button class="btn" data-shared-action="diagnostics">MULTI-USER DIAGNOSTICS</button></div><p class="helper"><b>IMPORT LOCAL PRODUCTION TO MULTI-USER</b> publishes the saved Local Production fleet to the Microsoft List using one row per tool. Before replacing shared rows it downloads one combined safety backup containing both Local Production and the current Microsoft List. <b>SHARED MASTER RESET</b> deletes every List row but leaves the List/schema intact. <b>EXPORT / RESTORE SHARED BACKUP</b> backs up and restores Microsoft List rows.</p></div></div></section>`}<section id="b7-admin-quarter" class="panel"><h2>QUARTER PLANNING STATUS</h2><p class="helper">The PLANNED box remains disabled at 0 until a planned tool count is entered. Pulled In / Pushed Out activate automatically from quarter movement.</p><div class="form-grid"><div class="field"><label>Planned ${esc(state.quarter)} Tool Count</label><input id="admin-planned-count" type="number" min="0" value="${Number(state.config?.plannedCount)||0}"></div></div><div class="admin-actions"><button class="btn save" data-save-planned-count>SAVE PLANNED COUNT</button></div></section><section id="b7-admin-cycle" class="panel"><h2>ACTIVE QUARTER / CYCLE TIME MANAGEMENT</h2><p class="helper">The Active Quarter drives Live Operations totals, statuses, calculations and progress bars. Other quarters with active tools remain available in Tool Center until every tool in that quarter is archived.</p><div class="form-grid"><div class="field span2"><label>Current Active Quarter</label><select id="admin-active-quarter">${selectOptions([...new Set([...quarterChoices(),...activeQuarters()])],state.quarter)}</select></div></div><div class="admin-actions"><button class="btn save" data-save-active-quarter>SAVE ACTIVE QUARTER</button></div><h3>MANAGEMENT AVERAGE FI CYCLE TIME BY TOOL TYPE</h3><div class="cycle-average-grid">${FAMILIES.map(f=>`<label>${esc(f)}<input type="number" min="0" data-cycle-average="${esc(f)}" value="${Number(state.config?.cycleAverages?.[f])||0}" placeholder="Days"></label>`).join('')}</div><div class="admin-actions"><button class="btn save" data-save-cycle-averages>SAVE CYCLE TARGETS</button></div></section><section id="b7-admin-brain" class="panel brain-settings-panel"><h2>COMMAND CENTER BRAIN SETTINGS</h2><p class="helper">Controls how the Command Center interprets quarter-close urgency, carryover tools and automatic messaging. Recommended defaults are 15 / 10 / 5 / 2 days.</p><div class="form-grid brain-settings-grid"><div class="field"><label>Quarter Close Awareness (days)</label><input id="brain-awareness" type="number" min="1" value="${Number(state.config?.brain?.awarenessDays)||15}"></div><div class="field"><label>Attention (days)</label><input id="brain-attention" type="number" min="1" value="${Number(state.config?.brain?.attentionDays)||10}"></div><div class="field"><label>Urgent (days)</label><input id="brain-urgent" type="number" min="1" value="${Number(state.config?.brain?.urgentDays)||5}"></div><div class="field"><label>Critical (days)</label><input id="brain-critical" type="number" min="1" value="${Number(state.config?.brain?.criticalDays)||2}"></div><div class="field"><label>List UTIDs when tools remaining ≤</label><input id="brain-utids" type="number" min="1" max="10" value="${Number(state.config?.brain?.listUtidsAt)||5}"></div><div class="field"><label>Carryover Escalation</label><select id="brain-carryover">${selectOptions(['Enabled','Disabled'],state.config?.brain?.carryoverEscalation===false?'Disabled':'Enabled')}</select></div><div class="field"><label>Overall Progress · FI Weight</label><input id="brain-overall-fi" type="number" min="0" max="85" value="${state.config.brain.progress43?state.config.brain.overallFiWeight:75}" oninput="this.max=85;document.getElementById('brain-overall-packing').value=85-Math.min(85,Math.max(0,+this.value))"></div><div class="field"><label>Packing weight · automatic</label><input id="brain-overall-packing" readonly value="${85-(state.config.brain.progress43?state.config.brain.overallFiWeight:75)}"></div></div><p class="helper">Handoff 5 · FI testing and packing share 85 · Power down 5 · Shipment 5. Default split 75 / 10.</p><div class="brain-diagnostic"><b>BRAIN CURRENT DECISION</b><span>ACTIVE QUARTER: ${esc(state.quarter)}</span><span>OPERATIONAL FLEET: ${operationalFleetTools().length}</span><span>CARRYOVER: ${carryoverTools().length}${carryoverTools().length?' · '+carryoverTools().map(t=>esc(t.id)).join(' · '):''}</span><span>QUARTER STATE: ${esc(quarterTimeProgress(state.quarter).text)}</span><span>MESSAGE: ${esc(quarterCloseBrain().msg||'NORMAL OPERATIONS')}</span></div><div class="admin-actions"><button class="btn save" data-save-brain-settings>SAVE BRAIN SETTINGS</button></div></section><section id="b7-admin-mystery" class="panel"><h2>MYSTERY BOX SETTINGS</h2><div class="mystery-admin-grid">${FAMILIES.map(f=>{let c=mysteryCfg(f);return `<div class="mystery-admin-card" data-mystery-family="${esc(f)}"><h3>${esc(f)}</h3><label>Popup Title<input data-mystery-field="title" value="${esc(c.title)}"></label><label>Headline<input data-mystery-field="headline" value="${esc(c.headline)}"></label><label>Message Line 1<input data-mystery-field="line1" value="${esc(c.line1)}"></label><label>Message Line 2<input data-mystery-field="line2" value="${esc(c.line2)}"></label><label>Media<select data-mystery-field="media">${selectOptions(MYSTERY_MEDIA,c.media)}</select></label><label>Show Count<select data-mystery-field="showCount">${selectOptions(['Yes','No'],c.showCount?'Yes':'No')}</select></label></div>`}).join('')}</div><div class="admin-actions"><button class="btn save" data-save-mystery>SAVE MYSTERY SETTINGS</button></div></section><section id="b7-admin-photos" class="panel"><h2>TOOL PHOTO MANAGEMENT</h2><p class="helper">Replace the image used for a tool code name everywhere in the Command Center. Images are stored with this browser backup data.</p><div class="tool-photo-admin-grid">${FAMILIES.map(f=>{let custom=!!state.config?.toolPhotos?.[f],src=state.config?.toolPhotos?.[f]||('assets/'+defaultFamilyImageName(f));return `<div class="tool-photo-admin-card"><h3>${esc(f).toUpperCase()}</h3><div class="tool-photo-preview"><img src="${src}" alt="${esc(f)} preview"></div><div class="tool-photo-actions"><label class="btn photo-upload-btn">${custom?'REPLACE PHOTO':'CHOOSE PHOTO'}<input type="file" accept="image/png,image/jpeg,image/webp" data-tool-photo-upload="${esc(f)}" hidden></label><button class="btn" data-tool-photo-reset="${esc(f)}" ${custom?'':'disabled'}>RESTORE DEFAULT</button></div><small>${custom?'CUSTOM PHOTO ACTIVE':'DEFAULT PHOTO'}</small></div>`}).join('')}</div></section><section id="b7-admin-integrity" class="panel"><h2>DATA INTEGRITY</h2>${integrityHtml()}</section>`}
function toolValidationIssues(t){
  let issues=[],req=(label,val)=>{if(val===undefined||val===null||String(val).trim()===''||String(val).trim()==='TBD'||String(val).trim()==='Not Set')issues.push(label)};
  req('UTID / Serial',t.id);req('Code Name',t.codename);req('Model',t.model);req('Ship Quarter',t.quarter);req('Tool Status',t.toolStatus);
  if(['FI','Engineering','Powered Down','Packing'].includes(t.toolStatus)){
    req('Customer',t.customer);req('MFG Ship Date',t.shipDate);req('Cleanroom',t.cleanroom);req('Tool Assignment / Driver',t.driver);
    req('Current FI Checklist',t.currentChecklist);req('Micro Schedule Target',t.microSchedule);req('Current Lead / Admin Task',t.currentLeadTask);
    req('Customer Source Required',t.sourceRequired);req('STR Required',t.strRequired);
    if(t.sourceRequired==='Yes')req('Customer Source Status',t.sourceStatus);
    if(t.strRequired==='Yes')req('STR Status',t.strStatus);
  }
  if(t.toolStatus==='Packing')req('Shipping Schedule Status',t.shipping?.scheduleStatus);
  return [...new Set([...issues,...lifecycle11(t).issues])]
}
function integrityHtml(){
  let ids={};state.tools.forEach(t=>(ids[t.id]??=[]).push(t));
  let dup=Object.entries(ids).filter(([k,a])=>k&&a.length>1);
  let checked=operationalFleetTools(),rows=checked.map(t=>({t,issues:toolValidationIssues(t)})),bad=rows.filter(x=>x.issues.length),missing=bad.reduce((n,x)=>n+x.issues.length,0);
  return `<div class="verify-summary"><div><b>${checked.length}</b><span>TOOLS CHECKED</span></div><div class="${bad.length?'verify-warn':'verify-pass'}"><b>${checked.length-bad.length}</b><span>COMPLETE</span></div><div class="${bad.length?'verify-warn':''}"><b>${bad.length}</b><span>NEED ATTENTION</span></div><div class="${missing?'verify-warn':''}"><b>${missing}</b><span>MISSING / TBD</span></div></div>${dup.length?dup.map(([id,a])=>`<div class="action-card critical"><b>DUPLICATE UTID ${esc(id)}</b> — ${a.length} records</div>`).join(''):'<p class="verify-ok">✓ No duplicate UTIDs detected.</p>'}<div class="verify-tool-list">${bad.map(({t,issues})=>`<div class="verify-tool-card"><div><b>${esc(t.id)} · ${esc(t.codename)} · ${esc(t.model)}</b><span>${issues.length} ITEM${issues.length===1?'':'S'} NEED ATTENTION</span></div><div class="verify-fields">${issues.map(x=>`<span>${esc(x)}</span>`).join('')}</div><button class="btn" data-search-tool="${esc(t.id)}">OPEN TOOL</button></div>`).join('')||'<div class="verify-all-pass">✓ ALL ACTIVE TOOLS PASS THE CURRENT COMPLETENESS CHECK</div>'}</div>`
}
function morningMeetingReady(kind){let weekend=kind==='Weekend';let tools=dailyOrderedTools();return `<section class="panel morning-meeting-ready"><div class="panel-head"><h2>${weekend?'WEEKEND':'WEEKDAY'} MORNING MEETING WORKSPACE</h2><button class="btn primary" data-start-embedded-morning>${findMorningDraft(weekend?'Weekend Morning Meeting':'Weekday Morning Meeting')?'RESUME MORNING MEETING':'START MORNING MEETING'}</button></div>${weekend?`<div class="oncall-preview">ON-CALL MANAGER · MDE · PLANNER fields become active when the meeting starts.</div>`:''}<div class="meeting-ready-list">${tools.map((t,i)=>`<div class="meeting-ready-tool"><b>${i+1}. ${esc(t.id)} · ${esc(t.codename)} · ${esc(t.model)}</b><span>${esc(checklistLabel(t,t.currentChecklist))} · ${esc(t.toolStatus)} · ${esc(fmtDate(t.shipDate))}</span><div class="meeting-placeholder">Tool Meeting Notes · Action Tasks</div></div>`).join('')||'<p>No active tools.</p>'}</div><div class="meeting-placeholder general">GENERAL MEETING NOTES · GENERAL ACTION TASKS</div></section>`}
function intelligenceSelect(label,id,options,value){
  return `<div class="field single-control-field"><label for="${id}">${esc(label)}</label><select id="${id}">${options.map(([code,text])=>option(code,text,value)).join('')}</select></div>`;
}
function intelligenceEditorView(){
  const t=draft;
  if(!t)return '<section class="panel"><h2>TOOL NOT FOUND</h2><p>Return to Live Operations to select a tool.</p></section>';
  const types=[...new Set([...FAMILIES,t.codename])].filter(Boolean);
  const statuses=[...new Set([...STATUS.filter(v=>v!=='Archived'),t.toolStatus])];
  const plan=shippingPlan(t);
  return `<section class="panel intelligence-editor" id="intelligenceEditor" aria-label="Update System Intelligence">
    <div class="panel-head"><h2>UPDATE SYSTEM INTELLIGENCE · ${esc(t.id)}</h2><span class="state-chip">${esc(t.codename)} · ${esc(t.model||'—')}</span></div>
    <div class="subsection"><h3>TOOL STATUS &amp; SHIP COMMITMENT</h3><div class="form-grid intelligence-fields">
      ${intelligenceSelect('Tool Type','ie-type',types.map(type=>[type,type]),t.codename)}
      ${intelligenceSelect('Tool Status','ie-status',statuses.map(status=>[status,status153Label(status,true)]),t.toolStatus)}
      ${field('Ship Date','ie-ship',t.shipDate,'date')}
      ${field('FI Handoff Date','ie-start11',t.fiHandoffDate||'','date')}
      ${field('Powered Down Date','ie-down11',t.fiPoweredDownDate||t.poweredDownDate||'','date')}
      ${lifecycle11(t).issues.some(x=>x.includes('powered up'))?'<label><input id="ie-verify11" type="checkbox"> Confirm power down and correct the powered up record</label>':''}
    </div></div>
    <div class="subsection"><h3>FI / MICRO SCHEDULE</h3><div class="form-grid intelligence-checklists">
      ${intelligenceSelect('Current FI Checklist','ie-fi',[['','NOT SET'],...routeFor(t).map(([code,label])=>[code,`${code} — ${label}`])],t.currentChecklist)}
      ${intelligenceSelect('Micro Schedule Checklist','ie-micro',[['','NOT SET'],...routeFor(t).map(([code,label])=>[code,`${code} — ${label}`])],t.microSchedule)}
    </div></div>
    <div class="subsection"><div class="intelligence-editor-section-head"><h3>NC RECORDS</h3><button type="button" class="btn" data-ie-add-nc>+ ADD NC</button></div><div class="intelligence-nc-list">${ncFormRows(t)}</div></div>
    <div class="subsection"><h3>PACKING / SHIPPING MILESTONES</h3>
      <div class="intelligence-editor-plan"><b>POWER OFF PLAN · ${esc(fmtDate(plan.dates.plannedPowerDown))}</b><span>${plan.source==='lead'?'LEADS / MANAGEMENT':'SYSTEM INTELLIGENCE'}</span></div>
      <div class="intelligence-handoffs">${shippingKeys(t).map(([key,label])=>{
        const actual=t.shipping?.completed?.[key]||'';
        return `<div class="intelligence-handoff"><label><input type="checkbox" data-ie-complete="${key}" ${actual?'checked':''}> ${esc(label)}</label><small>PLANNED · ${esc(fmtDate(plan.dates[key]))}</small><label>Actual handoff date<input type="date" data-ie-actual="${key}" value="${esc(actual)}"></label></div>`;
      }).join('')}</div>
      ${t.toolStatus==='Shipped'?`<div class="form-grid intelligence-fields">${field('Actual Ship Date','ie-actual-ship',confirmedShipDate(t),'date')}</div>`:''}
    </div>
    <div class="intelligence-editor-actions"><button type="button" class="btn" data-ie-cancel>CANCEL</button><button type="button" class="btn save" data-ie-save>SAVE UPDATES</button></div>
  </section>`;
}
function collectIntelligenceEditor(t,root=document.querySelector('#intelligenceEditor')){
  if(!root||!t)return;
  const read=id=>root.querySelector('#'+id)?.value||'';
  const type=read('ie-type'),status=read('ie-status');
  const typeChanged=t.codename!==type;
  t.codename=type;
  t.toolStatus=status;
  t.shipDate=read('ie-ship');
  if(root.querySelector('#ie-start11'))t.fiHandoffDate=read('ie-start11');
  if(root.querySelector('#ie-down11'))t.fiPoweredDownDate=read('ie-down11');
  if(root.querySelector('#ie-verify11')?.checked)t.indicatorStates.poweredDown='System Powered Down';
  t.currentChecklist=read('ie-fi');
  t.microSchedule=read('ie-micro');
  if(typeChanged){
    if(checklistIndex(t,t.currentChecklist)<0)t.currentChecklist='';
    if(checklistIndex(t,t.microSchedule)<0)t.microSchedule='';
  }
  t.ncs=[...root.querySelectorAll('[data-nc]')].map(readNcFormRow);
  t.shipping=t.shipping||{};
  t.shipping.completed=t.shipping.completed||{};
  root.querySelectorAll('[data-ie-complete]').forEach(el=>{
    const key=el.dataset.ieComplete;
    const actual=root.querySelector(`[data-ie-actual="${key}"]`)?.value||'';
    t.shipping.completed[key]=el.checked?(actual||t.shipping.completed[key]||''):'';
  });
  if(root.querySelector('#ie-actual-ship'))t.shipping.actualShipDate=read('ie-actual-ship');
}
function mergeIntelligenceInputs(current,edited){
  const updated=clone(current);
  updated.codename=edited.codename;
  updated.shipDate=edited.shipDate;
  updated.currentChecklist=edited.currentChecklist;
  updated.microSchedule=edited.microSchedule;
  updated.ncs=clone(edited.ncs);
  updated.shipping=updated.shipping||{};
  updated.shipping.completed={...(updated.shipping.completed||{}),...(edited.shipping?.completed||{})};
  setToolStatus(updated,edited.toolStatus);
  if(updated.toolStatus==='Shipped'&&edited.shipping?.actualShipDate!=null){
    updated.shipping.actualShipDate=edited.shipping.actualShipDate;
    updated.shippedAt=edited.shipping.actualShipDate;
  }
  updated.fiHandoffDate=edited.fiHandoffDate||'';
  updated.fiPoweredDownDate=edited.fiPoweredDownDate||'';
  if(updated.poweredDownDate)updated.poweredDownDate=updated.fiPoweredDownDate;
  if(edited.indicatorStates?.poweredDown==='System Powered Down'&&updated.indicatorStates?.poweredDown==='System Powered On')updated.indicatorStates.poweredDown='System Powered Down';
  applyRules(updated);
  return updated;
}
function openIntelligenceEditor(id){
  const t=state.tools.find(x=>x.id===String(id));
  if(!t)return toast('TOOL NOT FOUND');
  if(dirty&&!confirm('Discard unsaved changes?'))return;
  const origin=clone(route);
  returnRoute=origin;
  selected=t.id;draft=clone(t);mode='edit';toolEditorMode='intelligence';dirty=false;
  route={center:'operations',sub:'intelligenceEdit',toolId:t.id};
  if(presentationActive||document.body.classList.contains('presentation-mode'))enterPresentationToolEditor();
  render();
  window.scrollTo(0,0);
}
function saveIntelligenceEditor(){
  if(!draft||!selected||!document.querySelector('#intelligenceEditor'))return;
  collectIntelligenceEditor(draft);
  if([...document.querySelectorAll('#intelligenceEditor [data-ie-complete]')].some(el=>el.checked&&!shippingPlanDate(draft.shipping.completed[el.dataset.ieComplete])))return alert('Enter an actual date for each checked handoff or leave it unchecked.');
  if(!draft.codename||!STATUS.includes(draft.toolStatus))return alert('SELECT TOOL TYPE AND TOOL STATUS.');
  if((draft.currentChecklist&&checklistIndex(draft,draft.currentChecklist)<0)||(draft.microSchedule&&checklistIndex(draft,draft.microSchedule)<0))return alert('SELECT A CHECKLIST FROM THE CURRENT TOOL TYPE.');
  const index=state.tools.findIndex(t=>t.id===selected);
  if(index<0)return alert('THE SELECTED TOOL COULD NOT BE FOUND.');
  const previous=state.tools[index];
  state.tools[index]=mergeIntelligenceInputs(previous,draft);
  if(!saveState(`SYSTEM INTELLIGENCE · ${selected} UPDATED`)){state.tools[index]=previous;return}
  const dest=returnRoute;
  mode='view';toolEditorMode='view';draft=null;selected=null;dirty=false;returnRoute=null;
  route=dest||{center:'operations',sub:'live'};
  if(presentationEditorActive)restorePresentationFromToolEditor();
  render();
}
function readOnlyShip11(root){return root.querySelector('#ie-status')?.value==='Shipped'}
function bindIntelligenceEditor(){
  const root=document.querySelector('#intelligenceEditor');
  if(!root)return;
  root.querySelectorAll('#ie-type,#ie-status,#ie-ship').forEach(el=>el.addEventListener('change',()=>{
    collectIntelligenceEditor(draft,root);dirty=true;render();
  }));
  root.querySelector('[data-ie-add-nc]')?.addEventListener('click',()=>{
    collectIntelligenceEditor(draft,root);
    draft.ncs.push({id:'',description:'',state:'Open',opened:today(),escalatedOn:'',blocking:false,poa:'',owner:''});
    dirty=true;render();
  });
  root.querySelectorAll('[data-remove-nc]').forEach(el=>el.addEventListener('click',()=>{
    if(!confirm('Remove this NC?'))return;
    el.closest('.nc-edit-row')?.remove();dirty=true;
  }));
  root.querySelectorAll('[data-ie-complete]').forEach(el=>el.addEventListener('change',()=>{
    const actual=root.querySelector(`[data-ie-actual="${el.dataset.ieComplete}"]`);
    if(actual)actual.value=el.checked?(actual.value||(readOnlyShip11(root)?'':today())):'';
  }));
  root.querySelectorAll('[data-ie-actual]').forEach(el=>el.addEventListener('change',()=>{
    const checkbox=root.querySelector(`[data-ie-complete="${el.dataset.ieActual}"]`);
    if(checkbox)checkbox.checked=!!el.value;
  }));
  root.querySelector('[data-ie-save]')?.addEventListener('click',saveIntelligenceEditor);
  root.querySelector('[data-ie-cancel]')?.addEventListener('click',cancelEdit);
}

function updateView(){
  // Tool Editor is a first-class route. Do not infer it from generic Update Center mode.
  if(route.sub==='tool'){
    const isNew=route.toolId==='new';
    if(isNew){
      if(!draft || toolEditorMode!=='create'){
        draft=normalizeTool(defaultTool());
        draft.id='';
        draft.quarter=state.quarter;
        draft.originalQuarter=state.quarter;
        mode='create';
        toolEditorMode='create';
        selected=null;
      }
      return toolForm(draft,true);
    }
    const id=String(route.toolId||selected||'');
    let source=state.tools.find(x=>x.id===id);
    if(!source) return `<section class="panel tool-editor"><h2>TOOL NOT FOUND</h2><p>The selected tool could not be loaded.</p></section>`;
    if(!draft || selected!==id || toolEditorMode!=='edit'){
      draft=clone(source);
      selected=id;
      mode='edit';
      toolEditorMode='edit';
    }
    return singleToolVisualForm(draft);
  }
  if(route.sub==='tools') return toolsDashboard();
  if(route.sub==='daily') return mode==='edit'?dailyForm():`${centerPageTitle('UPDATE COMMAND CENTER')}<section class="panel">${statusEmail('Current')}</section>`;
  return toolsDashboard();
}
function historicalStatusHtml(r){let tools=Array.isArray(r.tools)?r.tools:[];return `<div class="historical-status"><div class="email-meta">${esc(String(r.kind||'MORNING STATUS').toUpperCase())} · ${esc(fmtDate(r.date))} · ${tools.length} SYSTEMS</div>${tools.map(t=>{let ncs=(t.ncs||[]).filter(n=>n.state!=='Closed');return `<div class="email-row"><div class="email-main">${esc(t.id)} (${esc(t.cleanroom||'')}${t.bay?' / '+esc(t.bay):''}) (${esc(t.model||'')} - ${esc(t.codename||'')}) ${esc(checklistLabel(t,t.currentChecklist||''))} (${esc(t.customer||'')}, ${esc(fmtDate(t.shipDate||''))}) <span class="lamp-hours">(Lamp Hours: ${Number(t.lamp)||0}${String(t.lampState||'').toUpperCase()==='OFF'?' - OFF':''})</span></div><div class="email-subline">- ${esc(t.latestStatus||'No latest status entered.')}</div>${ncs.map(n=>`<div class="email-subline">- ${displayNcId(n.id)}: ${esc(n.description||'')}</div>${n.poa?`<div class="email-subline">- POA: ${esc(n.poa)}</div>`:''}`).join('')}</div>`}).join('')}</div>`}
function openStatusRecord(id){let r=state.statusRecords.find(x=>x.id===id);if(!r)return;modal(`<div class="historical-status-modal"><h2>READ-ONLY STATUS HISTORY</h2>${historicalStatusHtml(r)}<div class="modal-actions"><button class="btn" data-modal-cancel>BACK TO HISTORY</button></div></div>`)}
function modernFleetIntelligence(){
  let fleet=operationalFleetTools(), total=fleet.length, shipped=fleet.filter(t=>t.toolStatus==='Shipped').length,
      waiting=fleet.filter(t=>fiSummaryStatus(t)==='Waiting').length,
      inFi=fleet.filter(t=>fiSummaryStatus(t)==='In FI').length,
      packing=fleet.filter(t=>t.toolStatus==='Packing').length, carry=carryoverTools().length,
      pct=total?Math.round(shipped/total*100):0;
  let cyc=fleet.filter(t=>t.fiHandoffDate), on=0, near=0, over=0;cyc.forEach(t=>{let a=actualCycleDays(t),g=cycleAverageDays(t)||25;if(a>g)over++;else if(a>=g*.85)near++;else on++});
  let priorities=commandCenterPriorityList().slice(0,3).map(x=>x.tool);
  let ships=[...fleet].filter(t=>t.shipDate&&t.toolStatus!=='Shipped').sort((a,b)=>String(a.shipDate).localeCompare(String(b.shipDate))).slice(0,3);
  return `<aside class="modern-fleet-intel">
    <div class="mfi-title"><b>FLEET INTELLIGENCE</b><span>${esc(state.quarter)}</span></div>
    <section class="mfi-widget quarter-pulse"><div class="mfi-widget-title">QUARTER PULSE</div><div class="pulse-row"><div class="pulse-ring" style="--p:${pct}"><strong>${pct}%</strong></div><div class="pulse-copy"><b>${shipped} / ${total} SHIPPED</b><span>${carry} CARRYOVER</span><span>${Math.max(0,total-shipped)} ACTIVE / REMAINING</span><span>${esc(quarterTimeProgress(state.quarter).text)}</span></div></div></section>
    <section class="mfi-widget"><div class="mfi-widget-title">FI PIPELINE · ALL TOOLS</div><div class="pipeline-grid"><div><b>${waiting}</b><span>NOT IN FI</span></div><div><b>${inFi}</b><span>IN FI</span></div><div><b>${packing}</b><span>PACKING</span></div><div><b>${shipped}</b><span>SHIPPED</span></div></div></section>
    <section class="mfi-widget"><div class="mfi-widget-title">CYCLE TIME HEALTH</div><div class="cycle-health-mini"><div><i class="good"></i>${on} On Target</div><div><i class="warn"></i>${near} Approaching</div><div><i class="bad"></i>${over} Over Target</div><strong>${cyc.length?Math.round(cyc.reduce((n,t)=>n+actualCycleDays(t),0)/cyc.length):0}<small> AVG DAYS</small></strong></div></section>
    <section class="mfi-widget"><div class="mfi-widget-title">TOP PRIORITIES <button data-go-center="priority">VIEW ALL →</button></div>${priorities.map((t,i)=>`<button type="button" class="intel-row" data-tool="${esc(t.id)}"><b>#${i+1}</b><span>${esc(t.codename||'TOOL')} · ${esc(t.model||'')}</span><em>${esc(shipCountdown(t).big)}</em></button>`).join('')||'<div class="intel-empty">No active priorities</div>'}</section>
    <section class="mfi-widget"><div class="mfi-widget-title">UPCOMING SHIPS <button data-go-center="shipping">VIEW ALL →</button></div>${ships.map(t=>`<button type="button" class="intel-row" data-tool="${esc(t.id)}"><b>${esc(t.codename||'TOOL')}</b><span>${esc(t.model||t.id)}</span><em>${esc(fmtDate(t.shipDate))}</em></button>`).join('')||'<div class="intel-empty">No upcoming ship dates</div>'}</section>
  </aside>`;
}
function modernActiveFleetStrip(){let a=carouselTools();return `<div class="modern-active-fleet"><div class="fleet-strip-head"><b>ACTIVE FLEET</b><span>${a.length} TOOLS</span><button data-live="prev">‹</button><button data-live="play">${livePlaying?'Ⅱ':'▶'}</button><button data-live="next">›</button></div><div class="fleet-strip-items">${a.map((t,i)=>`<button class="fleet-chip ${i===liveIndex?'selected':''}" data-live-index="${i}"><b>#${esc(t.priority||i+1)}</b><span>${esc(t.codename||'TOOL')}<small>${esc(t.model||t.id)}</small></span><em class="${shipCountdown(t).tone}">${esc(shipCountdown(t).big)}</em></button>`).join('')}</div></div>`}
function v10WorkflowProgress(required,status,kind='generic'){
 const req=String(required||'TBD').trim().toUpperCase(), st=String(status||'Not Started').trim().toLowerCase();
 if(req!=='YES'||st==='not started'||st==='not required'||!st)return 0;
 if(/complete|approved|returned to fi/.test(st))return 100;
 if(/testing|active|in progress|started/.test(st))return 60;
 if(/received|submitted|handoff|requirements/.test(st))return 35;
 return 0;
}
function v111807WorkflowDisplay(required,status){
 const req=String(required||'TBD').trim().toUpperCase();
 if(['NO','NOT REQUIRED','N/A'].includes(req))return {pct:0,tone:'neutral',label:'NOT REQUIRED',sub:'NOT REQUIRED'};
 if(req!=='YES')return {pct:0,tone:'neutral',label:'TBD',sub:'REQUIREMENT NOT DETERMINED'};
 const pct=v10WorkflowProgress(required,status);
 return {pct,tone:pct===100?'green':pct>0?'yellow':'cyan',label:pct+'%',sub:'YES · '+String(status||'NOT STARTED').toUpperCase()};
}

function v10ForecastProgress(t){return forecastTargetProgress(t);}

function v10ShipmentProgress(t){
  if(t.toolStatus==='Shipped')return 100;
  if(t.toolStatus==='Packing')return Math.min(99,75+Math.round(shippingProgress(t)*.24));
  if(t.toolStatus==='Powered Down')return 75;
  if(['FI','Engineering'].includes(t.toolStatus))return Math.round(fiProgress(t)*.72);
  return Math.round(fiProgress(t)*.45);
}
function overallToolProgress(t){
  const shipped=fiSummaryStatus(t)==='Shipped';
  const fi=shipped?100:fiProgress(t);
  const packing=shipped?100:shippingProgress(t);
  const cfg=state.config?.brain||{},r=lifecycle11(t);
  const ratio=cfg.progress43===true?Math.max(0,Math.min(85,Number(cfg.overallFiWeight)||0)):75;
  const weights={handoff:5,fi:ratio,power:5,packing:85-ratio,shipped:5};
  const down=!!(shipped||r.power||r.packing||['Powered Down','Packing'].includes(toolRecordStatus(t)));
  const handoff=!!(down||r.start||toolRecordStatus(t)==='FI'||fi>0);
  const total=(handoff?5:0)+fi*ratio/100+(down?5:0)+packing*weights.packing/100+(shipped?5:0);
  return {pct:shipped?100:Math.min(95,Math.round(total)),fi,packing,complete:shipped,weights,handoff,down,total};
}
function v10OverallProgressCard(alias,t,fi,lead,packing){return connectedBrainCard(t)}
function v10IdentityButton(t,key,label,value,missing=false){return `<button type="button" class="v10-id-badge ${missing?'missing':''}" data-direct-identity="${esc(key)}" data-identity-tool="${esc(t.id)}" title="${esc(label)} — click to update" style="display:grid!important;grid-template-columns:minmax(0,44%) minmax(0,56%)!important;align-items:center!important;justify-items:stretch!important;gap:5px!important;text-align:left!important;flex-direction:row!important;"><small style="display:block!important;grid-column:1!important;justify-self:start!important;text-align:left!important;width:auto!important;max-width:100%!important;margin:0!important;">${esc(label)}</small><strong style="display:block!important;grid-column:2!important;justify-self:end!important;text-align:right!important;width:auto!important;max-width:100%!important;margin:0!important;overflow-wrap:anywhere!important;">${esc(String(value||'—').toUpperCase())}</strong></button>`}
function v10ProgressRow(label,pct,tone,sub,tool,key='',display=''){
  let p=Math.max(0,Math.min(100,Number(pct)||0)),attrs=key==='forecastChecklist'?` data-forecast-checklist="${esc(tool.id)}" role="button" tabindex="0"`:key==='shippingWorkflow'?` data-handoffs="${esc(tool.id)}" role="button" tabindex="0"`:key?` data-quick-field="${esc(key)}" data-quick-tool="${esc(tool.id)}" role="button" tabindex="0"`:'';
  return `<div class="v10-progress-row ${key?'clickable':''}"${attrs}><div class="v10-progress-head"><b>${esc(label)}</b><strong>${esc(display||Math.round(Number(pct)||0)+'%')}</strong></div><div class="v10-progress-track"><i class="${esc(tone||'cyan')}" style="width:${p}%"></i></div><small>${esc(sub||'')}</small></div>`
}

function c11IdentityButton(t,key,label,value,missing=false,live=false){label=customBadgeLabel(key,label);return `<button type="button" class="c11-id-badge ${missing?'missing':''}" data-direct-identity="${esc(key)}" data-identity-tool="${esc(t.id)}" title="${esc(label)} — click to update" ${live?'':'style="display:grid!important;grid-template-columns:minmax(0,44%) minmax(0,56%)!important;align-items:center!important;justify-items:stretch!important;gap:5px!important;text-align:left!important;flex-direction:row!important;"'}><small ${live?'':'style="display:block!important;grid-column:1!important;justify-self:start!important;text-align:left!important;width:auto!important;max-width:100%!important;margin:0!important;"'}>${esc(label)}</small><strong ${live?'':'style="display:block!important;grid-column:2!important;justify-self:end!important;text-align:right!important;width:auto!important;max-width:100%!important;margin:0!important;overflow-wrap:anywhere!important;"'}>${esc(String(value||'—').toUpperCase())}</strong></button>`}
function c11ProgressRow(label,pct,tone,sub,tool,key='',display='',styled=false){
  let p=Math.max(0,Math.min(100,Number(pct)||0)),attrs=key==='forecastChecklist'?` data-forecast-checklist="${esc(tool.id)}" role="button" tabindex="0"`:key==='shippingWorkflow'?` data-handoffs="${esc(tool.id)}" role="button" tabindex="0"`:key?` data-quick-field="${esc(key)}" data-quick-tool="${esc(tool.id)}" role="button" tabindex="0"`:'';
  return `<div class="c11-progress-row b7-section-tone-${esc(tone||'cyan')} ${key?'clickable':''}"${attrs}${sub?` title="${esc(sub)}"`:''}><div class="c11-progress-head"><b>${esc(label)}</b><strong>${esc(display||Math.round(Number(pct)||0)+'%')}</strong></div>${styled?'<div class="cc54-meter-well">':''}<div class="c11-progress-track"><i class="${esc(tone||'cyan')}" style="width:${p}%"></i></div><small>${esc(sub||'')}</small>${styled?'</div>':''}</div>`
}
function c11ForecastRow(t,alias,compact=false){
  const target=forecastTargetCode(t),eta=calculatedForecastDate(t,target),label=checklistLabel(t,target);
  const code=String(target||'NO TARGET SELECTED');
  const dateLabel=eta?'FORECAST DATE: '+fmtDate(eta):'FORECAST DATE: TBD';
  const position=forecastTargetProgress(t);
  return `<div class="c11-progress-row c11-forecast-target-row b7-section-tone-purple clickable" data-forecast-checklist="${esc(t.id)}" role="button" tabindex="0" title="Select forecast checklist"><div class="c11-progress-head"><b>${compact?'FORECAST (SHIP READINESS)':esc(alias)+' FI FORECAST PROGRESS'}</b><strong>${compact?position+'%':esc(dateLabel)}</strong></div>${compact?'<div class="cc54-meter-well">':''}<div class="c11-progress-track"><i class="purple" style="width:${position}%"></i></div><div class="v1213-forecast-details"><span>${esc(code)} — ${esc(label)}</span>${compact?`<span>${esc(dateLabel)}</span>`:''}</div>${compact?'</div>':''}</div>`;
}
function c11OverallProgressCard(alias,t,fi,lead,packing){return connectedBrainCard(t)}
const dayDiff11=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
function lifecycle11(t){
 const status=toolRecordStatus(t),done=fiSummaryStatus(t)==='Shipped',packing=!done&&['Packing','Powered Down'].includes(status);
 const date=shippingPlanDate,actual=date(confirmedShipDate(t)),plan=date(t.shipDate),power=date(t.fiPoweredDownDate)||date(t.poweredDownDate),start=date(t.fiHandoffDate);
 const issues=[],pending=pendingShippingHandoffs(t),all=shippingKeys(t).length;
 const gap=plan&&actual?dayDiff11(plan,actual):null;
 const result=!actual?'ACTUAL DATE NEEDED':!plan?'PLAN DATE NEEDED':gap===0?'ON TIME':Math.abs(gap)+' DAY'+(Math.abs(gap)===1?'':'S')+(gap>0?' LATE':' EARLY');
 const duration=(a,b)=>!a||!b?'TBD':b<a?'CHECK DATES':dayDiff11(a,b)+' DAY'+(dayDiff11(a,b)===1?'':'S');
 if(done&&!actual)issues.push('Record actual ship date');
 if(!plan)issues.push('Record scheduled ship date');
 if(plan&&t.quarter&&calendarQuarter(dateOnly(plan))!==t.quarter)issues.push('Ship date belongs to '+calendarQuarter(dateOnly(plan))+' · check assigned quarter');
 if((done||packing||status==='FI')&&!start)issues.push('Record FI handoff date');
 if((done||packing||fi200Started(t))&&!power)issues.push('Record power down date');
 if((power||fi200Started(t))&&t.indicatorStates?.poweredDown==='System Powered On')issues.push('Verify system power · recorded as powered up');
 if(start&&power&&start>power)issues.push('FI handoff after power down');
 if(done&&actual){
  if(actual>today())issues.push('Actual shipment is in the future');
  if(power>actual||start>actual)issues.push('Shipment precedes a recorded milestone');
 }
 if(done){
  for(const [key,label] of shippingKeys(t)){
   const d=date(t.shipping?.completed?.[key]);
   if(!d)issues.push('Confirm '+label+' handoff date');
   else if(actual&&d>actual)issues.push(label+' handoff after shipment');
  }
  if(openToolNcs(t).length)issues.push('Review open NC records');
  for(const kit of [false,true]){
   const o=optSummary(t,kit);
   if(!o.exempt&&(!o.n||o.v<o.n||o.missing))issues.push('Verify '+(kit?'ship kit':'options')+' record');
  }
 }
 return {done,packing,actual,plan,power,start,pending,all,result,issues,cycle:duration(start,power),pack:duration(power,actual)}
}
function summary11(t){
 const s=lifecycle11(t);
 return `<button type="button" class="c11-status-card ship complete shipped11" data-intelligence-edit="${esc(t.id)}"><span class="label">SHIPMENT SUMMARY</span><span class="body11"><strong>${s.actual?esc(fmtDate(s.actual)):'DATE NEEDED'}</strong><span>SCHEDULED · ${s.plan?esc(fmtDate(s.plan)):'TBD'}</span><b>${s.actual?'SHIPMENT COMPLETE':'ENTER ACTUAL SHIP DATE →'}</b></span></button>`
}
function addChecks31(t,o,s,tasks){
 const now=today(),date=shippingPlanDate;
 const add=(name,d='REVIEW')=>{
   if(!s.issues.includes(name))s.issues.push(name);
   if(!tasks.some(([x])=>x===name))tasks.push([name,d])
 };
 if(!s.done){
  const stamp=Date.parse(t.statusStamp11?.at);
  if(s.plan&&s.plan<now)add('Review overdue shipment','PLAN · '+fmtDate(s.plan));
  if(t.statusStamp11?.at&&!Number.isFinite(stamp))add('Check status timestamp');
  if(Number.isFinite(stamp)&&Date.now()-stamp>48*3600000)add('Refresh status · over 48 hours old');
  if(stamp>Date.now()+300000)add('Check future status timestamp');
  if(date(t.nextForecastDate)&&t.nextForecastDate<now&&!s.power&&!s.packing&&
    (!t.forecastChecklist||checklistIndex(t,t.forecastChecklist)>checklistIndex(t,t.currentChecklist)))
    add('Update expired checklist forecast','EST · '+fmtDate(t.nextForecastDate));
  if(s.start&&s.start<=now&&!s.power&&!s.packing&&actualCycleDays(t)>(cycleAverageDays(t)||25))add('Confirm FI completion date');
  if(s.power&&!s.packing&&toolRecordStatus(t)==='FI')add('Verify phase after power down');
  for(const [k,label] of shippingKeys(t)){
   const v=t.shipping?.completed?.[k];
   if(v&&!date(v))add('Confirm '+label+' handoff date');
   if(date(v)>now)add('Check future '+label+' handoff')
  }
 }
 if(s.start>now)add('Check future FI handoff');
 if(s.power>now)add('Check future power down');
 const priority=([name,when])=>{
  if(/^Resolve |^Return to FI|^Record actual ship date/i.test(name))return 0;
  if(/^Review overdue|^Check future|^Confirm FI completion|^Record |^Assign driver/.test(name))return 1;
  if(s.issues.includes(name)||/^PAST DUE/.test(when))return 2;
  return 3;
 };
 const key=([,when])=>{
  const m=when.match(/(\d\d)\/(\d\d)\/(\d{4})/);
  return m?Number(m[3]+m[1]+m[2]):99999999
 };
 tasks.sort((a,b)=>priority(a)-priority(b)||(priority(a)>=2?key(a)-key(b):0));
}
function actions31(r,status){
 const labels=[];
 for(const [name,date] of r.tasks){
  let action=({'Review overdue shipment':'REVIEW OVERDUE SHIPMENT','Confirm FI completion date':'CONFIRM FI FINISH DATE','Verify handoffs recorded before packing':'VERIFY EARLY HANDOFFS','FI handoff after scheduled shipment':'CHECK HANDOFF VS SHIP PLAN','Refresh status · over 48 hours old':'REFRESH LATEST STATUS','Confirm latest status update':'UPDATE LATEST STATUS','Assign driver':'DRIVER NOT ASSIGNED','Record FI handoff date':'RECORD FI HANDOFF','Record power down date':'RECORD POWER DOWN','Update expired checklist forecast':'UPDATE FORECAST','Return to FI':'RESOLVE ENGINEERING HOLD'})[name]||name.toUpperCase();
  if(/^START /.test(action))action='CONFIRM NEXT CHECKLIST';
  if(/^RESOLVE .*NC/.test(action))action='REVIEW OPEN NCS';
  if(/^PAST DUE/.test(date)&&/HANDOFF|INSTALLATION/.test(action))action='REVIEW PACKING PLAN';
  if(action.length>31)action=action.slice(0,29).trim()+'…';
  if(action!==status&&!labels.includes(action))labels.push(action);
  if(labels.length===2)break
 }
 return labels;
}

function review11(t,o){
 const s=lifecycle11(t);
 const tasks=s.done?[]:o.tasks.slice();
 if(!s.done){
  if(s.start&&s.plan&&s.start>s.plan)s.issues.push('FI handoff after scheduled shipment');
  if(!s.packing&&!s.power&&s.pending.length<s.all)s.issues.push('Verify handoffs recorded before packing');
  if(o.shipDate14&&t.quarter&&calendarQuarter(dateOnly(o.shipDate14))!==t.quarter)s.issues.push('Review forecast quarter · '+calendarQuarter(dateOnly(o.shipDate14)));
  if(!t.driver||/^unassigned$/i.test(t.driver))s.issues.push('Assign driver');
  if(!t.statusStamp11?.at)s.issues.push('Confirm latest status update');
 }
 for(const x of s.issues)if(!tasks.some(([name])=>name.toLowerCase()===x.toLowerCase()))tasks.push([x,'REVIEW']);
 addChecks31(t,o,s,tasks);
 const base=s.done?(s.actual?'SHIPPED · '+s.result:'SHIPMENT RECORDED'):o.assessment;
 const assessment=base+(s.issues.length?' • '+s.issues[0]+(s.issues.length>1?' + '+(s.issues.length-1)+' MORE':''):'');
 return {...s,tasks,assessment}
}
function note11(t,value){
 if(String(t.latestStatus||'')===String(value||''))return;
 t.latestStatus=value;
 t.statusStamp11={at:nowISO(),by:window.B7Shared?.optionsUser?.()||'LOCAL USER'}
}
function heading12(t){
 const stamp=t.statusStamp11,d=new Date(stamp?.at||'');
 const text=Number.isFinite(d.getTime())?d.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'2-digit'})+' · '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'—';
 const stale=fiSummaryStatus(t)!=='Shipped'&&Number.isFinite(d.getTime())&&Date.now()-d.getTime()>48*3600000;
 return `<span class="label heading12" ${edit13('history32',t.id,'status history')} data-stale32="${stale}"><b>LATEST SYSTEM STATUS</b><small title="${esc(stamp?.by||'No update recorded')}">${stale?'⚠ ':''}${text==='—'?'':esc(text)}</small></span>`
}
function cc44DailySystemStatus(t){
 // Keep the parent quick editor as the only click target.
 return '<div class="email-match status19">'+cc45DailyEmailRow(t,false)+'</div>'
}
const finish11={
 source:['Source Complete','Returned to FI'],str:['Complete','Approved'],
 externalCables:['Shipping Cables','Not Shipping'],chiller:['Shipping','Not Shipping'],
 postmag:['Remove Postmag','Postmag Required'],laser:['V2 Laser','V3 Laser'],
 thermalRack:['Gen 2 Thermal Rack','Gen 3 Thermal Rack'],
 wwc:['WWC','WWC 1','WWC 2','WWC 3'],
 imc:['Non Foresight','Foresight Config','Foresight 2','3 Column','4 Column'],
 loader:['Hybrid Loader','Phoenix 2 Loader','Phoenix 2 N2 Loader','29XX PHX 6 Loader','RG/CQ PHX 6 Loader','29XX PHX 6 N2 Loader','RG/CQ PHX 6 N2 Loader'],
 factd:['FACTD Files Sent to CA'],pod:['POD Started'],ironman:['Passed'],sccCleanup:['Completed'],backup:['Completed'],ctd:['CTD Approved'],opk:['OPK Installed and Tested'],optionsTesting:['Options Testing Completed'],avData:['Completed & Approved'],ccl:['CCL Approved'],shipMeeting:['Ship Meeting Completed'],calChips:['Cal Chips Replaced'],ncClose:['All NCs Closed'],eqChecklists:['All EQ Checklists Completed'],optionFiles:['DVDs Created']};
// Explicit final choices. Missing rules never award credit.
const badgeKey35='fi.completion.v35.'+FI_SITE;
function choices35(k){
 if(k==='source'||k==='str')return Object.fromEntries((k==='source'?CUSTOMER_SOURCE_STATUS_OPTIONS:STR_STATUS_OPTIONS).map(x=>[x,x]));
 return badgeRules[k]
}
function allowed35(k,v){
 return Object.keys(choices35(k)).indexOf(v)>0&&v!=='Failed'&&!/Not Required/i.test(v)
}
function finals35(k){
 try{
  const saved=JSON.parse(localStorage.getItem(badgeKey35)||'{}')?.[k];
  if(Array.isArray(saved))return saved.filter(v=>allowed35(k,v))
 }catch{}
 return finish11[k]||[]
}
function rules35(){
 return `<details class="rules35"><summary>Tool badge completion settings</summary>
 <p>Check every selection that finishes a badge. Other selections earn no credit. Defaults, failed checks and exemptions are locked. Automatic tool requirements and open NCs take precedence. Settings apply to ${FI_SITE} in this browser only.</p>
 ${groups27.map(([label,keys])=>`<h3>${esc(label)}</h3><div class="grid35">${keys.map(k=>`<fieldset><legend>${esc(customBadgeLabel(k,names27[k]||BADGE_PANEL_LABELS[k]||k))}</legend>${Object.entries(choices35(k)).map(([v,name])=>`<label><input type="checkbox" data-rule35="${k}" value="${esc(v)}" ${allowed35(k,v)?finals35(k).includes(v)?'checked':'':'disabled'}> ${esc(name)}</label>`).join('')}</fieldset>`).join('')}</div>`).join('')}
 <div class="admin-actions"><button type="button" class="btn" data-save35="save">Save completion rules</button><button type="button" class="btn" data-save35="reset">Restore default rules</button></div><p role="status"></p></details>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-save35]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 const root=b.closest('.rules35'),reset=b.dataset.save35==='reset',rules={};
 if(reset&&!confirm('Restore default badge completion rules for '+FI_SITE+' on this browser?'))return;
 const inputs=[...root.querySelectorAll('[data-rule35]')];
 for(const input of inputs){
  const k=input.dataset.rule35;
  rules[k]??=[];
  if(input.checked&&allowed35(k,input.value))rules[k].push(input.value)
 }
 const feedback=root.querySelector('[role=status]');
 if(!reset&&Object.values(rules).some(a=>!a.length)){feedback.textContent='Select at least one final choice per badge.';return}
 try{
  if(reset)localStorage.removeItem(badgeKey35);else localStorage.setItem(badgeKey35,JSON.stringify(rules));
  for(const input of inputs)input.checked=finals35(input.dataset.rule35).includes(input.value);
  feedback.textContent=reset?'Defaults restored.':'Completion rules saved.'
 }catch{feedback.textContent='Unable to save. Check browser storage.'}
},true);


function mark11(t,k){
 if(Object.hasOwn(finish11,k))return item27(t,k).stage;
 if(automaticBadge20(t,k))return k==='postmag'?'done':'na';
 if(k==='options'||k==='shipKit'){
  const x=optSummary(t,k==='shipKit');
  return x.exempt?'na':x.missing?'attention':x.n&&x.v===x.n?'done':x.q||x.r||x.label.endsWith(' REQUESTED')?'active':'pending'
 }
 if(!badgeRules[k]||!fiPhaseActive(t))return 'info';
 const v=badgeChoice(t,k);
 if(k==='ncClose'&&t.ncs?.length&&!openToolNcs(t).length)return 'done';
 if(/Not Required|Not Shipping/i.test(v))return 'na';
 if(k==='ncClose'&&openToolNcs(t).length||v==='Failed'||k==='poweredDown'&&lifecycle11(t).issues.some(x=>x.startsWith('Verify system power')))return 'attention';
 if(!finish11[k])return 'info';
 if(finish11[k].includes(v))return 'done';
 return v===Object.keys(badgeRules[k])[0]?'pending':'active'
}
const modes14=['ALL','PENDING','COMPLETED','ACTIVE'];
const labels26={ALL:'All badges',PENDING:'Outstanding',COMPLETED:'Completed',ACTIVE:'Applicable only'};
function badgeMode14(){
 const m=localStorage.getItem('fi.badges.view14');
 return modes14.includes(m)?m:'ALL'
}
function options26(){return modes14.map(m=>option(m,labels26[m],badgeMode14())).join('')}
function badgeSettings14(){
 return `<section class="panel" id="badgePanel32"><h2>TOOL BADGES</h2><label>LIVE OPERATIONS AND PRESENTATION <select id="badgeFilter14">${options26()}</select></label><p>The badge count menu filters the details shown when hovering over a group. Totals include all applicable items. Every group opens with all its sub-badges. Use Save &amp; Close to apply changes together.</p>${rules35()}</section>`
}
document.addEventListener('change',e=>{
 const el=e.target;
 if(!(el.id==='badgeFilter14'||el.matches?.('[data-cycle14]'))||!modes14.includes(el.value))return;
 localStorage.setItem('fi.badges.view14',el.value);
 if(el.id!=='badgeFilter14'){e.stopImmediatePropagation();render()}
},true);
// Live card summaries and group editors share the authoritative badge fields.
const groups27=[
 ['Hardware & Configuration',['pod','externalCables','loader','postmag','opk','thermalRack','laser','chiller','calChips','imc','wwc']],
 ['Data & Approvals',['ctd','source','str','ccl','backup','avData','optionFiles']],
 ['Testing & Readiness',['ironman','sccCleanup','optionsTesting','factd','ncClose','eqChecklists','shipMeeting']]
];
const names27={source:'CA SOURCE',pod:'POD',imc:'IMC CONFIG',str:'STR'};
function fields27(t,k){
 if(k==='source'||k==='str'){
  const req=String(t[k+'Required']||'TBD').toUpperCase();
  return {required:req==='YES'?'Yes':req==='NO'?'No':'TBD',status:t[k+'Status']||'Not Started'}
 }
 return {value:badgeChoice(t,k)}
}
function item27(t,k){
 const name=customBadgeLabel(k,names27[k]||BADGE_PANEL_LABELS[k]||k);
 const fixed=automaticBadge20(t,k),v=fields27(t,k);
 let stage='pending',note=fixed;
 if(fixed)stage=k==='postmag'?'done':'na';
 else if(v.required){
  stage=v.required==='No'?'na':v.required!=='Yes'?'pending':
   finals35(k).includes(v.status)?'done':v.status==='Not Started'?'pending':'active';
 }else if(k==='ncClose'&&openToolNcs(t).length){
  stage='attention';note='Open NCs override manual closure';
 }else if(k==='ncClose'&&t.ncs?.length){stage=finals35(k).includes('All NCs Closed')?'done':'active';note='All NCs closed'}
 else if(k==='ironman'&&v.value==='Failed'){stage='attention';note='Failed'}
 else if(/Not Required/i.test(v.value))stage='na';
 else stage=finals35(k).includes(v.value)?'done':v.value===Object.keys(badgeRules[k])[0]?'pending':'active';
 return {k,name,stage,note,fixed,v}
}
function summary27(items){
 const applicable=items.filter(x=>x.stage!=='na'),total=applicable.length;
 const done=applicable.filter(x=>x.stage==='done').length;
 const pending=applicable.filter(x=>x.stage!=='done').sort((a,b)=>Number(b.stage==='attention')-Number(a.stage==='attention'));
 return {done,total,pending,pct:total?Math.round(done*100/total):0};
}
function count27(t){
 const {done,total}=summary27(groups27.flatMap(([,keys])=>keys.map(k=>item27(t,k))));
 return done+' OF '+total+' COMPLETE';
}
function group27(t,i){
 const [label,keys]=groups27[i],items=keys.map(k=>item27(t,k)),{done,total,pending,pct}=summary27(items);
 const mode=badgeMode14();
 const matches=mode==='COMPLETED'?items.filter(x=>x.stage==='done'):mode==='ACTIVE'?items.filter(x=>x.stage!=='na'):mode==='PENDING'?pending:items;
 const warnings=items.filter(x=>x.stage==='attention').map(x=>x.k==='ironman'?'Ironman failed':x.k==='ncClose'?(openToolNcs(t).some(isCriticalToolNc)?'Critical NC open':'Open NCs'):x.name);
 const alert=warnings.join(' · ');
 const details=matches.map(x=>x.name+' — '+(x.fixed||badgeRules[x.k]?.[x.v.value]||x.v.status)).join(' · ').toUpperCase()||'NO MATCHING ITEMS';
 const title=[label,alert,details].filter(Boolean).join(' · ');
 return `<button type="button" class="cluster27" data-group27="${i}" data-unit27="${esc(t.id)}" data-state27="${!total?'na':!pending.length?'done':pending[0].stage}" title="${esc(title)}">
 <span>${alert?`<em class="warning28" role="img" aria-label="${esc(alert)}">⚠︎</em>`:''}${esc(label)}<i aria-hidden="true">›</i></span>
 <strong>${total?done+' / '+total+' · '+pct+'%':'N/A'}</strong>
 <b class="track27"><i style="width:${pct}%"></i></b>
</button>`
}
function board27(t){
 const id=esc(t.id);
 const tracker=(title,value,attrs)=>`<button type="button" class="special27" ${attrs} title="${esc(title+' · '+value)}"><span>${esc(title)} ↗</span><strong>${esc(value)}</strong></button>`;
 const kit=flag=>{
  const x=optSummary(t,flag),title=flag?'SHIP KIT':'OPTIONS';
  const value=x.exempt?'NOT REQUIRED':x.missing?x.label:x.n&&x.v===x.n?'✓ COMPLETE':x.n?x.r+' OF '+x.n+' RECEIVED':x.label;
  return tracker(title,value,`data-${flag?'kit':'opt'}-open="${id}"`)
 };
 const equipment=kind=>{
  const x=equipmentStats(t,kind);
  return tracker(kind==='computers'?'COMPUTER TRACKING':'COMPONENT TRACKING',x.unique+' DISTINCT UNITS · '+x.rows+' EVENTS · '+x.swaps+' SWAPS',`data-equipment-open="${kind}" data-equipment-tool="${id}"`);
 };
 const wafers=indicatorStateForSlot(t,'systemWafers').state||'KIT STATUS NOT SET';
 return `<div class="board27">${groups27.map((_,i)=>group27(t,i)).join('')}<div class="pair27">${kit(false)}${kit(true)}</div>${tracker('SYSTEM WAFERS',wafers+(waferAdditionalTotal(t)?' · '+waferAdditionalTotal(t)+' EXTRA':''),`data-direct-indicator="systemWafers" data-indicator-tool="${id}"`)}${equipment('computers')}${equipment('components')}</div>`
}
function row27(t,k){
 const x=item27(t,k);
 const select=(field,choices,current,title)=>{
  const list=choices.includes(current)?choices:[...choices,current];
  return `<label>${title}<select data-field27="${field}" aria-label="${esc(x.name+' '+title)}">${badgeSelectOptions(k,list,current)}</select></label>`
 };
 const field=x.fixed?`<strong>${esc(x.fixed)} · AUTOMATIC</strong>`:x.v.required?
 select('required',k==='source'?CUSTOMER_SOURCE_REQUIRED_OPTIONS:STR_REQUIRED_OPTIONS,x.v.required,'Required')+select('status',k==='source'?CUSTOMER_SOURCE_STATUS_OPTIONS:STR_STATUS_OPTIONS,x.v.status,'Status'):
 select('value',Object.keys(badgeRules[k]),x.v.value,'Selection');
 return `<div class="line27" data-key27="${k}"><div><b>${esc(x.name)}</b><small></small></div>${field}</div>`
}
function editor27(t,i){
 const [title,keys]=groups27[i];
 return `<div id="editor27"><h2>${esc(title)} · ${esc(t.id)}</h2>
 <div class="tools27"><b aria-live="polite"></b><select aria-label="Show sub-badges" id="view27"><option value="ALL">All sub-badges</option><option value="PENDING">Outstanding</option><option value="COMPLETED">Completed</option><option value="ACTIVE">Applicable only</option></select></div>
 <div class="list27">${keys.map(k=>row27(t,k)).join('')}<p hidden>No matching sub-badges.</p></div>
 <div role="alert"></div><div class="actions27"><button type="button" class="btn" data-modal-cancel>Cancel</button><button type="button" class="btn save" id="save27">Save &amp; Close</button></div></div>`
}

// Work on a copy. Merge edits into the latest version, rejecting conflicting changes.
function patch27(current,original,i,changes){
 const t=clone(current);
 for(const [key,v] of Object.entries(changes)){
  if(!groups27[i][1].includes(key)||automaticBadge20(current,key)||automaticBadge20(original,key))throw Error('Tool requirements changed. Reopen this group.');
  const now=fields27(current,key),was=fields27(original,key);
  if(JSON.stringify(now)!==JSON.stringify(was)&&JSON.stringify(now)!==JSON.stringify(v))throw Error('Another update changed '+item27(current,key).name+'. Reopen this group.');
  if(key==='source'||key==='str'){
   if(!['Yes','No','TBD'].includes(v.required)||(!(key==='source'?CUSTOMER_SOURCE_STATUS_OPTIONS:STR_STATUS_OPTIONS).includes(v.status)&&v.status!==was.status))throw Error('Invalid workflow selection.');
   t[key+'Required']=v.required;t[key+'Status']=v.status;
  }else{
   if(!Object.hasOwn(badgeRules[key],v.value))throw Error('Invalid badge selection.');
   setIndicatorState(t,key,v.value);applyBadgeToLinkedLeadTasks(t,key,v.value);
  }
 }
 return t;
}
function open27(id,i){
 const t=state.tools.find(x=>String(x.id)===id);if(!t||!groups27[i])return;
 const original=clone(t);
 modal(editor27(original,i));
 const root=document.getElementById('editor27'),list=root.querySelector('.list27'),rows=[...list.querySelectorAll('[data-key27]')],view=root.querySelector('#view27'),error=root.querySelector('[role=alert]');
 const read=()=>{
  const changes={};
  for(const row of rows){
   const key=row.dataset.key27,v=fields27(original,key);
   for(const el of row.querySelectorAll('select'))v[el.dataset.field27]=el.value;
   if(JSON.stringify(v)!==JSON.stringify(fields27(original,key)))changes[key]=v
  }
  return changes
 };
 function refresh(){
  const draft=patch27(original,original,i,read()),items=rows.map(row=>item27(draft,row.dataset.key27));
  const stats=summary27(items);
  root.querySelector('.tools27 b').textContent=stats.done+' OF '+stats.total+' COMPLETE';
  rows.forEach((row,index)=>{
   const {stage,note,fixed}=items[index];
   row.dataset.stage27=stage;
   const choice=items[index].v;
   const selection=fixed?'':choice.required?(choice.required==='Yes'?choice.status:choice.required):badgeRules[items[index].k]?.[choice.value];
   row.querySelector('small').textContent=(selection?selection+' · ':'')+((!fixed&&note)||({done:'✓ Complete',pending:'Outstanding',na:'Not applicable',active:'In progress',attention:'Review'})[stage]);
   row.hidden=view.value==='COMPLETED'?stage!=='done':view.value==='ACTIVE'?stage==='na':view.value==='PENDING'?['na','done'].includes(stage):false;
  });
  list.querySelector('p').hidden=rows.some(row=>!row.hidden)
 }
 root.addEventListener('change',refresh);refresh();
 root.querySelector('#save27').onclick=e=>{
  e.preventDefault();e.stopPropagation();
  const idx=state.tools.findIndex(x=>String(x.id)===id),current=state.tools[idx],changes=read();
  if(!Object.keys(changes).length){closeModal();return}
  if(!current){error.textContent='Tool no longer available.';return}
  try{
   const next=finish27(patch27(current,original,i,changes));
   state.tools[idx]=next;
   if(!saveState(groups27[i][0].toUpperCase()+' UPDATED · '+id)){
    state.tools[idx]=current;error.textContent='Unable to save. Your selections are still open.';return
   }
  }catch(err){state.tools[idx]=current;error.textContent=err.message;return}
  closeModal();render();if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation))
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-group27]');if(!b||b.closest('.cc144-visual-card'))return;
 e.preventDefault();e.stopImmediatePropagation();open27(b.dataset.unit27,Number(b.dataset.group27))
},true);


function finish27(t){
  applyRules(t);
  t.conditionFlags=t.conditionFlags||{};t.conditionFlags.options=t.indicatorStates?.options==='Requested Options';t.conditionFlags.shipKit=t.indicatorStates?.shipKit==='Requested Ship Kit';t.conditionFlags.wwc=['WWC','WWC 1','WWC 2','WWC 3'].includes(t.indicatorStates?.wwcType);t.conditionFlags.postmag=t.indicatorStates?.postmag==='Remove Postmag';t.conditionFlags.foresight=['Foresight Config','Foresight 2'].includes(t.indicatorStates?.imcConfig);t.conditionFlags.opk=['Requires OPK','OPK Requested','OPK Received','OPK Installed','OPK Testing','OPK Installed and Tested'].includes(t.indicatorStates?.opk);t.conditionFlags.ncEscalation=automaticNcState(t).stored==='NC Escalation';t.conditionFlags.poweredDown=t.indicatorStates?.poweredDown==='System Powered Down';
 t.leadProgress=leadProgress(t);return normalizeTool(t);
}
function badgeHeading14(t){
 const mode=badgeMode14(),count=count27(t);
 const {done,total,pct}=summary27(groups27.flatMap(([,keys])=>keys.map(k=>item27(t,k))));
 return `<h3 class="cc55-title badges14"><span ${edit13("badges",t.id,"tool badges")}>TOOL BADGES</span><span class="filter26" title="${esc(count)} · Filter hover details">${mode==='ALL'?(total?done+'/'+total+' · '+pct+'%':'N/A'):labels26[mode].toUpperCase()} ▾<select data-cycle14 aria-label="Filter badge hover details · ${esc(count)}">${options26()}</select></span></h3>`
}

function badgeTitle11(t){
 if(!fiPhaseActive(t))return 'TOOL BADGES · PRE-FI';
 const keys=[...Object.keys(finish11),'options','shipKit'];
 const stats=keys.map(k=>mark11(t,k)).filter(x=>x!=='na');
 return 'TOOL BADGES · '+stats.filter(x=>x==='done').length+' OF '+stats.length+' COMPLETE'
}


function liveCycleCard(t, elapsed, target) {
  const display = t.fiHandoffDate ? elapsed + (elapsed === 1 ? ' day' : ' days') : 'Not started';
  let detail = 'FI handoff not recorded';
  if (t.fiHandoffDate) {
    const remaining = target - elapsed;
    const difference = Math.abs(remaining);
    const duration = difference + (difference === 1 ? ' day' : ' days');
    const comparison = remaining < 0 ? duration + ' over target'
      : remaining === 0 ? 'On target'
      : duration + (t.toolStatus === 'Shipped' ? ' under target' : ' to target');
    detail = comparison;
  }
  return liveMetricCard(t, 'FI CYCLE TIME', 'targetCycle', display, detail, 'TARGET ' + target + (target === 1 ? ' DAY' : ' DAYS'));
}

function liveMetricCard(t, label, key, display, detail = '', headerValue = '') {
  return `<button type="button" class="c11-progress-row live-metric-card live-cycle-card clickable" data-quick-field="${esc(key)}" data-quick-tool="${esc(t.id)}">
    <span class="c11-progress-head"><b>${esc(label)}</b></span>
    <span class="cc54-meter-well live-metric-body">${headerValue ? `<span class="live-cycle-target">${esc(headerValue)}</span>` : ''}<strong>${esc(display)}</strong>${detail ? `<span class="live-cycle-detail">${esc(detail)}</span>` : ''}</span>
  </button>`;
}

const layoutKey='fi.live.banner.v155',showKey='fi.presentation.banner.v156';
const bannerChoices=[['single','A · FULL WIDTH — SINGLE ROW'],['stacked','B · FULL WIDTH — STACKED'],['modern','COMPACT HORIZONTAL'],['classic','CLASSIC VERTICAL']];
function bannerLayout(show=false){
 const stored=localStorage.getItem(show?showKey:layoutKey);
 return bannerChoices.some(([id])=>id===stored)?stored:'single';
}
function layoutPicker(){
 const picker=(show,label)=>`<label>${label}<select id="${show?'show155':'live155'}">${bannerChoices.map(([id,text])=>option(id,text,bannerLayout(show))).join('')}</select></label>`;
 return `<label>OVERALL PROGRESS FILL<select id="progressColor20">${option('silver','SILVER',localStorage.getItem('fi.progress.color20')||'silver')}${option('tower','MATCH SIGNAL TOWER',localStorage.getItem('fi.progress.color20')||'silver')}</select></label><div class="picker155">${picker(false,'LIVE OPERATIONS')}${picker(true,'TOOL CARD PRESENTATION')}<small role="status" id="note155">${FI_SITE} · SAVES ON THIS BROWSER · PREVIEWING LIVE OPERATIONS</small></div>`;
}
function selectBanner155(e){
 if(!['show155','live155'].includes(e.target.id))return;
 const show=e.target.id==='show155',note=document.getElementById('note155');
 if(!bannerChoices.some(([value])=>value===e.target.value))return;
 try{localStorage.setItem(show?showKey:layoutKey,e.target.value)}
 catch(err){e.target.value=bannerLayout(show);note.textContent='LAYOUT COULD NOT BE SAVED';return}
 note.dataset.show=show?'yes':'no';
 note.textContent=FI_SITE+' · SAVED ON THIS BROWSER · PREVIEWING '+(show?'TOOL CARD PRESENTATION':'LIVE OPERATIONS');
 window.B7LightingSettings?.refresh();
}
document.addEventListener('change',selectBanner155);
function preview155(t,spec){
 const layout=bannerLayout(document.querySelector('#cc187-admin-light:not([hidden]) #note155')?.dataset?.show==='yes');
 return layout==='classic'?b1224Tower(t,false,true,spec):horizontalSignal(t,spec,layout);
}
function horizontalSignal(t,preview,layout='modern'){
 const sig=preview?.signal||b1217Signal(t),tone=TOWER_STYLES[sig.tone]?sig.tone:'unknown';
 const color=preview?.color||window.B7LightingSettings?.colorForTone(tone)||towerCustomColor(tone,'lampColor');
 const message=towerDisplayMessage(sig).toUpperCase();
 const rank=priorityBadgeInfo(t).rank;
 const alias=String(t.alias||'').trim().toUpperCase()||String(t.id||'TOOL').toUpperCase();
 const hasRank=Number.isSafeInteger(rank)&&rank>0;
 function glyph(text,x,w,h){
   return `<text x="${x}" y="50" dominant-baseline="central" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="${h}" font-weight="900" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text>`;
 }
 const stacked=layout==='stacked', wide=stacked||layout==='single';
 const width=stacked?1900:600,aliasWidth=Math.min(stacked?1500:hasRank?405:550,alias.length*(stacked?95:70));
 const split=stacked?(width-aliasWidth+110)/2:144;
 const rankX=split-72;
 const aliasX=!hasRank?width/2:stacked?split+24+aliasWidth/2:372;
 const lamp25=/^#[0-9a-f]{6}$/i.test(color)?color:TOWER_STYLES[tone][1];
 const white25=/^#(?:f[0-9a-f]){3}$/i.test(lamp25);
 return `<section class="signal154 ${layout}155" data-tone="${tone}"${white25?' data-white25="true"':''} aria-label="Signal Tower · ${esc(alias)} · ${esc(message)}" title="${esc(sig.reason||message)}" style="--lamp154:${lamp25}">
 <div class="plate154"><svg viewBox="0 0 ${width} 100" preserveAspectRatio="none" aria-hidden="true">${hasRank?glyph('#'+rank,rankX,104,94)+`<path d="M${split} 16V84" stroke="#aaa" stroke-width="2"/>`:''}${glyph(alias,aliasX,aliasWidth,94)}</svg>${preview?'':`
 ${hasRank?`<button type="button" class="hit1510" style="left:0;width:${100*split/width}%" data-direct-priority="${esc(t.id)}" aria-label="Update priority" title="Update priority"></button>`:''}
 <button type="button" class="hit1510 alias1510" style="left:${hasRank?100*split/width:0}%;right:0;width:${hasRank?100-100*split/width:100}%" data-tool="${esc(t.id)}" title="Open tool to edit alias" aria-label="Open tool to edit alias"></button>`}</div>
 <div class="lens154" ${preview?'':`role="button" tabindex="0" aria-label="Update System Intelligence" data-quick-field="toolStatus" data-quick-tool="${esc(t.id)}"`}><svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">${glyph(message,300,Math.min(556,message.length*(stacked?42:wide?55:80)),101)}</svg></div></section>`;
}
function cycle154(t,days,target){
 const stopped=['Shipped','Powered Down','Packing'].includes(t.toolStatus)||!!t.fiPoweredDownDate;
 const started=!!t.fiHandoffDate&&(!stopped||lifecycle11(t).cycle!=='TBD'&&lifecycle11(t).cycle!=='CHECK DATES'),diff=target-days;
 const pct=started?Math.round(100*days/target):0;
 const color=started&&days>target?'#ff5555':started&&!stopped&&days>=target*.85?'#ffc149':'#dedede';
 const unit=Math.abs(diff)===1?' DAY':' DAYS';
 const detail=stopped&&!started?'CHECK FI HANDOFF AND POWER DOWN DATES':!started?'FI HANDOFF NOT RECORDED · TARGET '+target+' DAYS':diff===0?'ON TARGET':Math.abs(diff)+unit+(diff<0?' OVER TARGET':stopped?' UNDER TARGET':' REMAINING');
 const value=started?days+(days===1?' DAY':' DAYS'):stopped?'DATES NEEDED':'NOT STARTED';
 return `<button type="button" class="live-fi-metric clickable cycle154" data-quick-field="targetCycle" data-quick-tool="${esc(t.id)}" title="Cycle details and target · ${value} · ${detail}" style="--cycle154:${color}">
 <span class="live-fi-metric-heading"><b>FI CYCLE TIME</b><strong>${value}${started?' · TARGET '+target+' DAYS':''}</strong></span>
 <span class="live-fi-track" role="progressbar" aria-label="FI cycle time used" aria-valuenow="${Math.min(100,pct)}" aria-valuetext="${value} · ${detail}"><i style="width:${Math.min(100,pct)}%"></i></span>
 <small>${t.fiHandoffDate?"FI HANDOFF "+esc(fmtDate(t.fiHandoffDate))+" · ":""}${detail}</small></button>`;
}

function liveFiScheduleCard(t,fi,micro,lead,cycle=""){
  const applicable=ensureLeadTasks(t).some(task=>leadTaskDisposition(task)!=='na');
  const leadDetail=applicable?(t.currentLeadTask||(lead>=100?'Lead / Admin complete':'Not started')):'Not applicable';
  const final=fiSummaryStatus(t)==='Shipped';
  const metrics=[
    [(final?'FINAL FI RECORD':'FI PROGRESS'),fi,checklistLabel(t,t.currentChecklist),'currentChecklist',true],
    [(final?'FINAL MICRO RECORD':'MICRO SCHEDULE'),micro,checklistLabel(t,t.microSchedule),'microSchedule',true],
    [(final?'ADMIN RECORD':'LEAD / ADMIN'),lead,leadDetail,'currentLeadTask',applicable]
  ];
  return `<section class="c11-progress-row live-fi-comparison live-tool-progress" aria-label="FI tool progress">
    <div class="c11-progress-head" ${edit13("fi",t.id,"FI TOOL PROGRESS")}><b>FI TOOL PROGRESS</b></div>
    <div class="cc54-meter-well live-fi-comparison-body">
      ${metrics.map(([label,pct,detail,key,active])=>`<button type="button" class="live-fi-metric clickable" title="${key==='microSchedule'?'Update micro schedule':'Open checklist · Click title for quick edit'}" data-quick-field="${key}" data-quick-tool="${esc(t.id)}">
        <span class="live-fi-metric-heading"><b>${label}</b><strong>${active?pct+'%':'N/A'}</strong></span>
        ${active?`<span class="live-fi-track" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></span>`:'<span class="live-fi-track live-fi-track-na" aria-hidden="true"></span>'}
        <small title="${esc(detail)}">${esc(detail)}</small>
      </button>`).join('')}${cycle}
    </div>
  </section>`;
}

// Larger milestone checkboxes are the packing display; the existing
// completion dates remain the sole source of truth for packing progress.
function livePackingCard(t) {
  const required = new Set(shippingKeys(t).map(([key]) => key));
  const shipped = t.toolStatus === 'Shipped';
  const active = t.toolStatus === 'Packing';
  const completed = t.shipping?.completed || {};
  const plan=shippingPlan(t);
  const milestones=[['subsystems','SUBSYSTEMS'],['cables','CABLE KIT'],['accessories','ACCESSORIES'],['mat','MST INSTALL'],['is','IS']].filter(([k])=>required.has(k));
  const buttons = milestones.map(([key,label]) => {
    const applicable=required.has(key);
    const actual=shippingPlanDate(completed[key]),date=actual||plan.dates[key], weekday=date?dateOnly(date).toLocaleDateString('en-US',{weekday:'long'}).toUpperCase():'';
    const when=date?date.slice(5).replace('-','/'):'TBD';
    const done=applicable&&!!completed[key];
    const timing32=handoffTiming32(date,done,shipped);
    const checked=done?'true':'false';
    const stateText=!applicable?'NOT APPLICABLE':done?'COMPLETE':timing32||'PENDING';
    // A packing-phase click is a real checkbox action. Before packing starts,
    // the existing full milestone editor allows the lead to set status/dates.
    const action=!applicable||shipped?'disabled':active?
      `data-packing-toggle="${esc(t.id)}" data-handoff-step="${key}"`:
      `data-handoffs="${esc(t.id)}" data-handoff-step="${key}"`;
    const title=!applicable?'MST applies to Regera and Celestiq':shipped?'Shipment recorded':done?
      'Completed '+(completed[key]||'')+' — click to undo':'Click to '+(active?'mark complete':'open packing milestones');
    return `<button type="button" class="live-packing-step ${done?'done':''} ${applicable?'':'not-applicable'}" role="checkbox" data-due32="${timing32}" aria-checked="${checked}" aria-label="${esc(label+' · '+weekday+' '+when+' · '+stateText)}" title="${esc(title)}" ${action}><b>${esc(label)}</b><span class="plan187"><small>${actual?"ACTUAL":timing32||weekday||"PLAN"}</small><strong>${when}</strong></span><span class="live-packing-check-cell">${applicable?`<span class="live-packing-checkbox" aria-hidden="true">${done?'<svg viewBox="0 0 24 24" focusable="false"><path d="M3 12L9 18L21 5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>':''}</span>`:'<span class="live-packing-na">N/A</span>'}</span></button>`;
  }).join('');
  return `<section class="c11-progress-row live-packing-card" aria-label="Packing and shipping">
    <div class="c11-progress-head" ${edit13("packing",t.id,"PACKING / SHIPPING")}><b>PACKING / SHIPPING <small class="count29">· ${milestones.filter(([k])=>completed[k]).length} OF ${milestones.length} ${!active&&!shipped&&milestones.some(([k])=>completed[k])?'EARLY':'COMPLETE'}</small></b></div>
    <div class="cc54-meter-well live-packing-body"><div class="live-packing-steps" style="--steps:${milestones.length}">${buttons}</div></div>
  </section>`;
}
function toggleLivePackingStep(id,key){
  const i=state.tools.findIndex(t=>t.id===id),t=state.tools[i];
  if(!t||t.toolStatus==='Shipped'||t.toolStatus==='Archived')return false;
  const milestone=shippingKeys(t).find(([k])=>k===key);
  if(!milestone)return false;
  if(t.toolStatus!=='Packing'){handoffModal(id,key);return false}
  const previous=clone(t),done=!!t.shipping?.completed?.[key];
  if(done&&!confirm(`REMOVE COMPLETION FOR ${milestone[1].toUpperCase()}? This clears its recorded actual date for ${id}.`))return false;
  t.shipping=t.shipping||{};t.shipping.completed=t.shipping.completed||{};
  t.shipping.completed[key]=done?'':today();
  applyRules(t);
  if(!saveState(`PACKING · ${id} · ${milestone[1].toUpperCase()} ${done?'REOPENED':'COMPLETE'}`)){
    state.tools[i]=previous;render();return false;
  }
  render();return true;
}

function liveBrainContent(t,signal,next){
  const open=signal.tone==='purple'?[]:openToolNcs(t);
  const selected=open.find(isCriticalToolNc)||open[0];
  const additional=open.filter(n=>n!==selected);
  const current=[signal.reason,...additional.map(n=>`${toolNcLabel(n)} · ${isCriticalToolNc(n)?'CRITICAL':'OPEN'} · ${n.description||'Review NC'}`)].join(' · ');
  return `<div class="live-intelligence-detail">
    <div><b>CURRENT CONDITION · ${esc(towerDisplayMessage(signal))}</b><p>${esc(current)}</p></div>
    <div><b>RECOMMENDED ACTION</b><p>${esc(signal.action||next)}${additional.filter(n=>n.poa).map(n=>` · ${esc(toolNcLabel(n))}: ${esc(n.poa)}`).join('')}</p></div>
  </div>`;
}

document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-tasks159]');if(!btn)return;
 e.preventDefault();e.stopImmediatePropagation();
 const t=state.tools.find(x=>String(x.id)===btn.dataset.tasks159);if(!t)return;
 const calc=outlook159(t),o=review11(t,calc);
 modal(`<h2>${esc(t.id)} · ${o.done?"SHIPMENT RECORD CHECKS":"REMAINING ACTIVITIES"}</h2><p>${esc(o.done?(o.actual?o.result:"SHIPMENT RECORDED"):calc.assessment)}</p><p>TOOL DRIVER · ${esc(t.driver||'UNASSIGNED')} · ${o.tasks.length} OPEN ITEMS</p><div class="tasks159">${o.tasks.map(([name,date])=>`<p><b>${esc(name)}</b><strong>${esc(date)}</strong></p>`).join('')||'ALL COMPLETE'}</div>
 <p>Use Update System Intelligence to correct dates and handoffs. Check Options and Ship Kit in their centers.</p><p>EST uses the FI cycle target (${cycleAverageDays(t)||25} calendar days), equal time per checklist step and ${shippingPlan(t).days} packing days. PLAN shows scheduled handoffs. TBD means a date is unavailable. Estimates do not change the ship plan.</p>`)
},true);
function day44(a,b){return Math.round((dateOnly(b)-dateOnly(a))/86400000)}
function fresh44(t){
 const ms=Date.parse(t.statusStamp11?.at),h=(Date.now()-ms)/3600000;
 return !String(t.latestStatus||'').trim()||!Number.isFinite(ms)||h<-.1?'NO CURRENT RECORD':h>=48?'STATUS OVERDUE':h>=24?'UPDATE NEEDED':'CURRENT'
}
function risk44(t,q=t.quarter||state.quarter,o=outlook159(t)){
 const now=today(),plan=shippingPlan(t),ship=plan.ship,status=fiSummaryStatus(t),done=status==='Shipped',fi=fiProgress(t);
 const win=packingWindow(t),cut=win?isoDate(win.start):'',left=cut?day44(now,cut):null;
 const due=ship?day44(now,ship):null,actual=shippingPlanDate(t.fiPoweredDownDate)||shippingPlanDate(t.poweredDownDate);
 const packing=status==='Packing',down=!!actual||packing||toolRecordStatus(t)==='Powered Down';
 const end=quarterBounds(q),close=end?isoDate(end.end):'',fresh=fresh44(t);
 const forecast=shippingPlanDate(o.shipDate14),risks=[];
 function add(level,title,action){risks.push({level,title,action})}
 if(!done){
  if(ship&&due<0)add(3,'SHIP DATE MISSED · '+(-due)+' DAYS OVERDUE','Confirm shipment or revise the ship plan');
  for(const nc of openToolNcs(t).filter(isCriticalToolNc))add(3,toolNcLabel(nc)+' BLOCKS SHIPMENT','Escalate the NC and confirm a recovery date');
  if(toolRecordStatus(t)==='Engineering')add(3,'ENGINEERING HOLD','Confirm release and revised FI finish');
  if(!down&&cut){
   if(left<0)add(3,'POWER DOWN OVERDUE BY '+(-left)+'D','Confirm power down and packing handoff');
   else if(left===0)add(3,'POWER DOWN DUE TODAY',fi<100?'Escalate unfinished FI testing':'Confirm power down today');
   else if(left<=2&&fi<100)add(fi<80?2:1,'POWER DOWN DUE IN '+left+'D','Confirm FI completion by '+fmtDate(cut));
   else if(left<=5&&fi<60)add(1,'LIMITED TESTING TIME','Review the remaining FI checklist');
   if(due>=0&&due<plan.days)add(3,'PACKING WINDOW TOO SHORT',plan.days+' days needed · '+due+' days to ship');
  }
  if(!ship)add(1,'SHIP DATE MISSING','Confirm the scheduled shipment date');
  if(ship&&due===0)add(3,'SHIPMENT DUE TODAY','Verify final shipment handoffs');
  if(close&&forecast&&forecast>close)add(3,'QUARTER SHIPMENT AT RISK','Forecast '+fmtDate(forecast)+' exceeds quarter close');
  if(close&&ship&&ship>close)add(2,'SHIP DATE AFTER QUARTER END','Review quarter assignment');
  if(ship&&forecast&&forecast>ship)add(2,'FORECAST '+day44(ship,forecast)+'D LATE','Review the shipment recovery plan');
  if(down&&ship){
   const late=pendingShippingHandoffs(t).filter(([k])=>plan.dates[k]&&plan.dates[k]<now);
   if(late.length)add(due<=1?3:2,'PACKING HANDOFF OVERDUE','Confirm '+late.map(x=>x[1]).join(', '));
   if(!packing&&due<=plan.days)add(2,'PACKING NOT STARTED','Confirm the packing start');
   if(!actual)add(1,'POWER DOWN DATE NEEDED','Verify the actual power down date');
  }
  if(!forecast&&ship&&due<=plan.days+2)add(2,'SHIP FORECAST NEEDED','Confirm the remaining FI and packing dates');
 }
 risks.sort((a,b)=>b.level-a.level);
 const first=risks[0]||{},level=first.level||0;
 const title=first.title||(done?'SHIPPED':fresh!=='CURRENT'?fresh:!forecast?'FORECAST NEEDED':packing?'PACKING':'ON PLAN');
 const action=first.action||(done?'Review actual shipment':fresh!=='CURRENT'?'Confirm current tool status':!forecast?'Confirm forecast inputs':'Continue planned work');
 const note=(!down&&cut?'Power down '+fmtDate(cut)+' · ':'')+'Ship '+(ship?fmtDate(ship):'TBD')+' · Forecast '+(forecast?fmtDate(forecast):'TBD');
 return {t,level,title,action,risks,note,ship,forecast,cut,fi,left,down,packing,done,days:plan.days,fresh,o}
}
function group44(q){
 const qt=quarterTimeProgress(q),all=summaryTools(q).map(t=>risk44(t,q)).sort((a,b)=>b.level-a.level||(a.ship||'Z').localeCompare(b.ship||'Z'));
 const open=all.filter(x=>!x.done),n=open.length,sh=all.length-n,pack=open.filter(x=>x.packing).length,testing=open.filter(x=>fiSummaryStatus(x.t)==='In FI').length;
 const end=quarterBounds(q),close=end?isoDate(end.end):'',unknown=open.filter(x=>!x.forecast).length,spill=open.filter(x=>x.forecast&&x.forecast>close).length;
 const projected=all.length-spill-unknown,critical=open.filter(x=>x.level===3).length,days=qt.remaining;
 let level=0,title='',action='';
 if(all.length&&!qt.notStarted&&!qt.ended){
  if(!n){level=4;title='MISSION ACCOMPLISHED';action=sh+' OF '+sh+' TOOLS SHIPPED'}
  else{
   const tight=days<=8&&n>=3&&testing===n&&!pack;
   const short=open.some(x=>!x.down&&days<x.days);
   level=days<=2||tight||short||critical&&days<=8?3:spill||critical||days<=5?2:days<=14||open.some(x=>x.level===2)?1:0;
   title=days<=2?'QUARTER CLOSE · '+(days===0?'FINAL DAY':days+' DAYS LEFT'):level===3?'QUARTER CLOSE AT RISK':spill?'PROJECTED CARRYOVER':level===2?'QUARTER SHIPMENT RISK':'QUARTER CLOSE WATCH';
   action=testing+' IN FI · '+pack+' PACKING · '+(spill?spill+' FORECAST PAST CLOSE · ':'')+(testing?'REVIEW POWER DOWN DATES':'VERIFY SHIPMENT HANDOFFS')
  }
 }
 return {q,qt,all,open,n,sh,pack,testing,unknown,spill,projected,critical,days,level,title,action}
}
function level44(n){return ['ON PLAN','WARNING','HIGH RISK','CRITICAL','COMPLETE'][n]}
function banner44(a,tool=false){
 if(!a.level)return '';
 const sub=a.action;
 return `<button type="button" class="risk44 r44-${a.level}" ${tool?'data-risktool':'data-riskgroup'}="${esc(tool?a.t.id:a.q)}"><b>${a.level===4?'✓ QUARTER COMPLETE':'SYSTEM ALERT · '+level44(a.level)}</b><span><strong>${esc(a.title)}</strong><small>${esc(sub)}</small></span><i>${tool?'DETAILS':a.n?'REVIEW '+a.n+' TOOLS':'SUMMARY'} ›</i></button>`
}
function install44(){
 const log=new Map();
 function check(){
  if(mode!=='view'||draft&&dirty||!window.B7Log)return;
  const now=new Map();
  for(const q of new Set([state.quarter,...state.tools.map(t=>t.quarter).filter(Boolean)])){
   const g=group44(q);if(g.qt.ended||g.qt.notStarted)continue;
   if(g.level)now.set(q,g);
   for(const x of g.open)if(x.level)now.set(q+' · '+x.t.id,x);
  }
  for(const [id,a] of now){
   const old=log.get(id);if(!old||old.level!==a.level||old.title!==a.title)window.B7Log(old?'ALERT_CHANGED':'ALERT_OPENED',{action:id+' · '+a.title,result:level44(a.level)});
  }
  for(const id of log.keys())if(!now.has(id))window.B7Log('ALERT_CLEARED',{action:id+' · Removed from active alerts'});
  log.clear();for(const [id,a] of now)log.set(id,{level:a.level,title:a.title})
 }
 let timer;window.recheck44=()=>{clearTimeout(timer);timer=setTimeout(check,350)};
 let day=today();setInterval(()=>{if(day!==today()&&mode==='view'&&!window.B7HasUnsavedChanges?.()&&!dashboard37&&!document.querySelector('#modal:not(.hidden)')){day=today();render()}},30000);
 window.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-risktool],[data-riskgroup],#management44');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(b.id==='management44'){
   const shared=!FI_B5&&(window.B7Shared?.isActive?.()||localStorage.getItem('b7fi-shared-mode-active-v6643')==='1'&&location.protocol!=='file:');
   const source=shared?'list':state.environment==='PRODUCTION'?'local':'test';
   window.open('management.html?building='+FI_SITE+'&source='+source+'&q='+encodeURIComponent(route.sub==='summary'?summaryViewQuarter():state.quarter),'_blank','noopener');return
  }
  const id=b.dataset.risktool,group=b.dataset.riskgroup,g=group?group44(group):null,t=state.tools.find(x=>x.id===id);
  const rows=g?(g.n?g.open:g.all):t?[risk44(t)]:[];
  const dialog=document.createElement('dialog');dialog.className='review44';
  dialog.innerHTML='<button type="button">CLOSE ×</button><h2>'+esc(group||id)+' · SYSTEM INTELLIGENCE</h2>'+(g?'<p>Projected '+g.projected+' / '+g.all.length+' · '+g.spill+' beyond quarter · '+g.unknown+' TBD</p>':'')+rows.map(x=>'<article><b>'+esc((x.t.alias||x.t.id)+' · '+x.title)+'</b><p>'+esc(x.note+' · FI '+x.fi+'% · '+x.fresh)+'</p>'+x.risks.map(y=>'<p>'+esc(level44(y.level)+' · '+y.title+' — '+y.action)+'</p>').join('')+'</article>').join('');
  (document.fullscreenElement||document.body).append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal()
 },true)
}

function outlook159(t){
 const now=today(),status=toolRecordStatus(t),done=fiSummaryStatus(t)==='Shipped',plan=shippingPlan(t);
 const actual=shippingPlanDate(t.fiPoweredDownDate)||shippingPlanDate(t.poweredDownDate);
 const packed=!!actual||['Packing','Powered Down'].includes(status);
 const issue=openToolNcs(t),critical=issue.some(isCriticalToolNc);
 const hold=critical||status==='Engineering';
 const route=routeFor(t),idx=checklistIndex(t,t.currentChecklist),waiting=['OI','OPI'].includes(status);
 const cycle=cycleAverageDays(t)||25,plus=(date,n)=>date?isoDate(addDays(dateOnly(date),n)):'';
 const later=(...dates)=>dates.filter(Boolean).sort().pop()||'';
 const display=d=>d?fmtDate(d):'TBD';
 const tasks=[],messages=[];
 const push=(name,date='',basis='EST')=>tasks.push([name,date?(date<now?'PAST DUE':basis)+' · '+display(date):'TBD']);
 const completed=fi200Started(t)||packed||done;
 const next=completed?null:route[waiting?0:idx+1];
 const start=shippingPlanDate(t.microStart);
 const nextDate=!next||hold?'':waiting?(start>=now?start:''):idx<0?'':plus(now,Math.max(1,Math.ceil(cycle/Math.max(1,route.length-1))));
 const assigned=shippingPlanDate(t.nextForecastDate);
 const nextStart=next&&assigned&&assigned>=now&&!hold&&t.forecastChecklist===next[0]?assigned:nextDate;
 let finish=completed?now:waiting?(start>=now?plus(start,cycle):''):idx>=0?plus(now,Math.max(1,Math.ceil(cycle*(route.length-1-idx)/Math.max(1,route.length-1)))):'';
 if(hold)finish='';
 const power=actual||(packed||done||!finish?'':later(finish,nextStart,plan.source==='lead'?plan.dates.plannedPowerDown:''));
 let ship=done?confirmedShipDate(t):hold||!power?'':later(now,plus(power,plan.days));
 if(done){
  messages.push(ship?'SHIPMENT COMPLETE':'SHIPMENT RECORDED · ACTUAL SHIP DATE NEEDED');
  if(!ship)push('Record actual ship date');
 }else{
  if(isCarryoverTool(t))messages.push('CARRIED OVER FROM '+toolHomeQuarter(t));
  else if(t.originalQuarter&&pushedFrom(t,t.originalQuarter))messages.push('RESCHEDULED TO '+toolHomeQuarter(t));
  if(status==='Engineering'){messages.push('ENGINEERING HOLD');push('Return to FI')}
  if(issue.length){
   messages.push(critical?'CRITICAL NC · FORECAST ON HOLD':issue.length+' OPEN NC'+(issue.length===1?'':'S'));
   issue.forEach(n=>push('Resolve '+toolNcLabel(n)))
  }
  if(!completed){
   if(waiting)push('FI handoff',start,'PLAN');
   if(!waiting&&idx<0)push('Confirm current FI checklist');
   if(next&&(waiting||idx>=0)){
    const from=waiting?0:idx+1;
    for(let i=from;i<route.length;i++){
     const date=nextStart&&finish?plus(nextStart,Math.round(Math.max(0,(Date.parse(later(finish,nextStart))-Date.parse(nextStart))/86400000)*(i-from)/Math.max(1,route.length-1-from))):'';
     push('Start '+checklistLabel(t,route[i][0]),date);
    }
   }
  }
  if(!actual)push(packed?'Record power down date':'Power down',power);
  for(const kit of [false,true]){
   const x=optSummary(t,kit),name=kit?'SHIP KIT':'OPTIONS';
   if(x.missing){messages.push(name+' MISSING')}
   if(!x.exempt&&(!x.n||x.v<x.n||x.missing))push((x.missing?'Resolve shortage · ':'Verify ')+name);
  }
  for(const [key,label] of pendingShippingHandoffs(t)){
   const manual=plan.source==='lead'&&shippingPlanDate(t.shipping?.[key]);
   if(manual&&ship)ship=later(ship,manual);
   push(key==='mat'?label:label+' handoff',plan.dates[key],'PLAN')
  }
  if(!pendingShippingHandoffs(t).length)push('Confirm shipment',ship);
  if(!hold){
   if(packed&&!actual)messages.push('CONFIRM POWER DOWN DATE');
   else if(waiting&&!power)messages.push('AWAITING FI HANDOFF');
   else if(!power)messages.push('CONFIRM FI CHECKLIST');
   else if(ship&&plan.ship){
    const delta=(Date.parse(ship)-Date.parse(plan.ship))/86400000;
    messages.push(delta===0?'ON TARGET':Math.abs(delta)+' DAY'+(Math.abs(delta)===1?'':'S')+(delta>0?' LATE':' AHEAD')+' VS SHIP PLAN')
   }else if(!plan.ship)messages.push('SHIP DATE NEEDED')
  }
  const verify=tasks.filter(([x])=>x.startsWith('Verify ')).map(([x])=>x.slice(7));
  if(verify.length)messages.push('VERIFY '+verify.join(' + '));
  if(!messages.length)messages.push('CHECK REMAINING ACTIVITIES')
 }
 return {shipDate14:ship,power:display(power),ship:display(ship),next:completed?'FI COMPLETE':next&&(waiting||idx>=0)?next[0]+' · '+display(nextStart):'TBD',
 powerTitle:actual?'POWERED DOWN':packed||done?'POWER DOWN RECORD':'ESTIMATED POWER DOWN',shipTitle:done?'ACTUAL SHIP DATE':'BEST ESTIMATED SHIP DATE',
 tasks,assessment:messages.join('  •  ')};
}
function liveOverallProgress(t,signal,wide=false){
 const o=outlook159(t),r=review11(t,o);
 const view='data-tasks159="'+esc(t.id)+'"',edit='data-intelligence-edit="'+esc(t.id)+'"';
 const tile=(label,value,attrs=edit,extra='')=>`<button type="button" class="fact159" ${attrs} title="${esc([label,value,extra].filter(Boolean).join(' · '))}"><span>${esc(label)}</span><strong>${esc(value)}${extra?extra.split('\n').map(line=>'<small>'+esc(line)+'</small>').join(''):''}</strong></button>`;
 const waiting=['OI','OPI'].includes(toolRecordStatus(t)),next=r.pending[0],count=r.tasks.length;
 const due=next?shippingPlan(t).dates[next[0]]:'';
 const messages=o.assessment.split('  •  ');
 const alert=messages.find(x=>/CRITICAL NC|ENGINEERING HOLD/.test(x));
 const late=r.plan&&r.plan<today()&&!r.done;

 const action26=alert?(toolRecordStatus(t)==='Engineering'?'RESOLVE ENGINEERING HOLD':'RESOLVE CRITICAL NC'):
  !t.driver||/^unassigned$/i.test(t.driver)?'DRIVER NOT ASSIGNED':
  !r.plan?'SET SHIP DATE':waiting?'CONFIRM FI HANDOFF':
  !r.start?'RECORD FI HANDOFF':r.packing&&!r.power?'RECORD POWER DOWN':
  r.packing?(next?'HAND OFF '+next[1]:'CONFIRM SHIPMENT'):
  openToolNcs(t).length?'REVIEW OPEN NCS':late?'REVIEW SHIP PLAN':'';
 const recovery=late&&!alert&&!waiting&&r.start&&!r.packing&&action26==="REVIEW SHIP PLAN";
 const danger44=risk44(t,t.quarter||state.quarter,o);const status=danger44.level?danger44.title:recovery?"SHIP PLAN RECOVERY REQUIRED":r.done?(count?'SHIPMENT RECORDED':'SHIPMENT COMPLETE'):action26||(signal||b1217Signal(t)).text;
 const detail=danger44.level?[danger44.action]:r.done?[r.issues[0]]:actions31(r,status);
 const assessment=tile('SYSTEM ASSESSMENT',status,view,[...detail,count?count+(count===1?' OPEN ITEM':' OPEN ITEMS')+' · VIEW →':'ALL COMPLETE'].filter(Boolean).join('\n'));
 const forecast=tile('COMPLETION FORECAST',r.power?'ACTUAL POWER DOWN':'EST. POWER DOWN',edit,[r.power?fmtDate(r.power):r.packing?'RECORD NEEDED':o.power,'EST. SHIP',o.ship].join('\n'));
 let milestone;
 if(r.packing||r.power){
  milestone=tile('NEXT MILESTONE',next?next[1]:'CONFIRM SHIPMENT',next?'data-handoffs="'+esc(t.id)+'"':edit,next?(due?'PLAN · '+fmtDate(due):'DATE TBD'):'EST. · '+o.ship);
 }else if(waiting)milestone=tile('NEXT MILESTONE','FI HANDOFF',edit,shippingPlanDate(t.microStart)?'PLAN · '+fmtDate(t.microStart):'DATE TBD');
 else if(alert)milestone=tile('NEXT MILESTONE',toolRecordStatus(t)==='Engineering'?'RETURN TO FI':'RESOLVE CRITICAL NC',view,'DATE TBD');
 else if(o.next==='FI COMPLETE')milestone=tile('NEXT MILESTONE','POWER DOWN',edit,'EST. · '+o.power);
 else{
  const [step,date]=o.next.split(' · ');
  const name=routeFor(t).find(row=>row[0]===step)?.[1];
  milestone=tile('NEXT MILESTONE',step==='TBD'?'CONFIRM FI CHECKLIST':step,edit,[name,date&&date!=='TBD'?'EST. START · '+date:'START DATE TBD'].filter(Boolean).join('\n'))
 }
 if(milestone)milestone=milestone.replace('data-intelligence-edit=', 'data-detail35="next" data-intelligence-edit=');
 const panels=r.done?[assessment,
  tile('ACTUAL DURATION','FI · '+r.cycle,edit,'PACKING · '+r.pack),
  tile('SHIPMENT PERFORMANCE',r.actual?'SHIPPED · '+fmtDate(r.actual):'SHIP DATE REQUIRED',edit,r.actual?r.result:'')
 ]:[assessment,milestone,forecast.replace('data-intelligence-edit=', 'data-detail35="forecast" data-intelligence-edit=')];
 if(wide)return `<div class="facts159 live-unified-intelligence panels23">${panels.join("")}</div>`;
 return `<section class="c11-progress-row b7-section-tone-neutral live-overall-detail live-unified-intelligence" aria-label="System Intelligence">
    <div class="c11-progress-head" ${edit13("intel",t.id,"SYSTEM INTELLIGENCE")}><b>SYSTEM INTELLIGENCE</b></div>
    <div class="cc54-meter-well live-overall-body">
      <div class="facts159">${panels.join('')}</div>
      ${wide?"":progress14(t)}
    </div>
  </section>`;
}
// Display-only estimate. IS is the final shipping handoff.
function shipReadiness(t){
 const status=toolRecordStatus(t),now=today(),plan=shippingPlan(t);
 const plus=(d,n)=>isoDate(addDays(dateOnly(d),n));
 if(fiSummaryStatus(t)==='Shipped'){
  const actual=confirmedShipDate(t);
  return actual?'SHIPPED · '+fmtDate(actual):'SHIPPED';
 }
 if(status==='Archived')return 'ARCHIVED';
 if(status==='Engineering')return 'ON HOLD · ENGINEERING';
 if(openToolNcs(t).some(isCriticalToolNc))return 'ON HOLD · CRITICAL NC';
 const kit=optSummary(t,true),options=optSummary(t);
 if(kit.missing)return 'BLOCKED · '+kit.missing+' KIT PART'+(kit.missing===1?'':'S')+' MISSING';
 if(options.missing)return 'BLOCKED · OPTIONS MISSING';
 const needsKit=!kit.exempt&&(!kit.n||kit.v!==kit.n);
 const needsOptions=!options.exempt&&(!options.n||options.v!==options.n);
 const pending=needsKit&&needsOptions?'KIT + OPTIONS':needsKit?'SHIP KIT':needsOptions?'OPTIONS':'';
 if(fiSummaryStatus(t)==='Waiting'){
  const start=shippingPlanDate(t.microStart);
  if(!start||start<now)return 'AWAITING FI HANDOFF';
  return 'IF FI STARTS '+fmtDate(start)+' · EST '+fmtDate(plus(start,(cycleAverageDays(t)||25)+plan.days));
 }
 const packing=status==='Packing'||status==='Powered Down';
 const outstanding=shippingKeys(t).filter(([k])=>k!=='is'&&!t.shipping?.completed?.[k]);
 if(status==='Packing'&&!outstanding.length){
  if(pending)return 'VERIFY '+pending+' BEFORE SHIP';
  return t.shipping?.completed?.is?'CONFIRM SHIPMENT':'READY FOR IS HANDOFF';
 }
 let estimate;
 if(packing){
  const start=shippingPlanDate(t.fiPoweredDownDate)||shippingPlanDate(t.poweredDownDate);
  if(!start||start>now)return 'CONFIRM POWER DOWN DATE';
  estimate=plus(start,plan.days);
  if(estimate<now)return 'PACKING OVERDUE · CHECK HANDOFFS';
 }else{
  const finish=fi200Started(t)?now:estimateFiCompletion(t).date;
  if(!finish)return 'FI FINISH DATE NEEDED';
  const planned=plan.source==='lead'?plan.dates.plannedPowerDown:'';
  estimate=plus(planned>finish?planned:finish,plan.days);
 }
 if(plan.source==='lead'){
  for(const [key] of outstanding){
   const d=shippingPlanDate(t.shipping?.[key]);
   if(d&&d>estimate)estimate=d;
  }
 }
 const late=plan.ship&&estimate>plan.ship;
 return (late?'EST LATE · ':'EST READY · ')+fmtDate(estimate)+(pending?' · '+pending+' PENDING':'');
}
function readinessRows(t,compact=false){
 const message=shipReadiness(t);
 const carry=fiSummaryStatus(t)!=='Shipped'&&isCarryoverTool(t)?'CARRIED OVER FROM '+toolHomeQuarter(t):'';
 return [['SHIP READINESS',message,'cc-ship-ready'],['QUARTER CARRYOVER',carry,'cc-carry-badge']].map(([label,value,cls])=>compact?
  `<div class="compact-tool-badge ${cls}" title="${esc(value)}"><span>${label}</span><strong>${esc(value)||'&nbsp;'}</strong></div>`:
  `<div class="c11-id-badge b761-uniform-badge ${cls}" title="${esc(value)}"><small>${label}</small><strong>${esc(value)||'&nbsp;'}</strong></div>`).join('');
}

function edit13(action,id,label){
 if(action==='photo32'||action==='history32')return `data-edit13="${action}" data-id13="${esc(id)}" role="button" tabindex="0" title="${action==='photo32'?'Open full-screen tool badge dashboard':'View saved status history'}"`;
 return `data-edit13="${action}" data-id13="${esc(id)}" role="button" tabindex="0" title="Edit ${label}"`
}
// Route live-card shortcuts without intercepting the daily draft editor.
function details35(t,kind){
 const id=t.id, o=outlook159(t), plan=shippingPlan(t), p=review11(t,o);
 const row=(label,value)=>`<p><b>${esc(label)}</b><strong>${esc(String(value||'TBD'))}</strong></p>`;
 const date=v=>v?fmtDate(v):'TBD';
 const shipping=kind==='ship';
 const details=shipping?shippingKeys(t).map(([key,label])=>row(label,t.shipping?.completed?.[key]?'Actual · '+date(t.shipping.completed[key]):'Plan · '+date(plan.dates[key]))).join(''):
 row('Current checklist',checklistLabel(t,t.currentChecklist))+row('Next milestone',o.next)+row('Micro schedule',checklistLabel(t,t.microSchedule));
 modal(`<h2>${esc(id)} · ${shipping?'Shipping schedule':kind==='next'?'Next milestone':'Completion forecast'}</h2>
 <div class="tasks159 report26">${row('Scheduled ship',date(t.shipDate))}${row(p.power?'Actual power down':'Estimated power down',p.power?date(p.power):o.power)}${row('Estimated ship',o.ship)}${details}</div>
 <div class="modal-actions"><button class="btn" id="primary35">${shipping?'Edit handoffs':'Update system intelligence'}</button><button class="btn" id="other35">${shipping?'Edit ship date':'FI checklist'}</button><button class="btn" data-modal-cancel>Close</button></div>`);
 document.getElementById('primary35').onclick=()=>{closeModal();shipping?handoffModal(id):openIntelligenceEditor(id)};
 document.getElementById('other35').onclick=()=>{closeModal();shipping?quickCardFieldModal(id,'shipDate'):fiChecklistModal(id)}
}
function shortcut35(e){
 const el=e.target.closest?.('.cc53-live :is(.lens154,.ship[data-quick-field],.live-fi-metric,.panels23 [data-detail35])');
 if(!el||el.closest('[data-visual-edit-section],.daily-list,#modal')||el.disabled)return;
 if(e.type==='keydown'&&(el.tagName==='BUTTON'||!['Enter',' '].includes(e.key)))return;
 const id=el.closest('[data-universal-tool-card]')?.dataset.universalToolCard;
 const t=state.tools.find(x=>String(x.id)===id);if(!t)return;
 const key=el.dataset.quickField;
 if(!key&&!el.dataset.detail35)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(el.dataset.detail35)return details35(t,el.dataset.detail35);
 if(key==='toolStatus')return openIntelligenceEditor(id);
 if(key==='shipDate')return details35(t,'ship');
 if(key==='targetCycle')return quickCardFieldModal(id,key);
 if(e.target.closest('.live-fi-metric-heading'))return quickCardFieldModal(id,key);
 if(key==='currentChecklist')return fiChecklistModal(id);
 if(key==='currentLeadTask')return leadTaskModal(id);
 return quickCardFieldModal(id,key)
}
document.addEventListener('click',shortcut35,true);
document.addEventListener('keydown',shortcut35,true);


// Full-screen instrument panel. Reuse the group editor's rules and conflict checks.
let dashboard37=false;window.badgeOpen43=()=>dashboard37;
function merge37(current,base,changes){
 return groups27.reduce((t,[,keys],i)=>{
  const entries=Object.entries(changes).filter(([k])=>keys.includes(k));
  return entries.length?patch27(t,base,i,Object.fromEntries(entries)):t
 },current)
}
function face37(x){
 const status={done:'Complete',active:'In progress',attention:'Attention',pending:'Outstanding',na:'Not applicable'}[x.stage];
 const control=(field,text,choices,caption)=>`<label><span>${esc(text)}</span><select data-key="${x.k}" data-field="${field}" aria-label="${esc(x.name+' '+caption)}">${badgeSelectOptions(x.k,[...new Set([...choices,x.v[field]])],x.v[field])}</select></label>`;
 const message=x.fixed?`<strong>${esc(x.fixed)}</strong>`:x.v.required?
  control('required','Required · '+x.v.required,['TBD','Yes','No'],'required')+control('status',x.v.status,x.k==='source'?CUSTOMER_SOURCE_STATUS_OPTIONS:STR_STATUS_OPTIONS,'status'):
  control('value',x.k==='ncClose'&&x.note?(x.stage==='attention'?'Open NCs':x.note):badgeRules[x.k][x.v.value],Object.keys(badgeRules[x.k]),'selection');
 return `<article data-badge="${x.k}" data-state="${x.stage}"><b>${esc(x.name)}</b><div>${message}</div><small><i></i>${status}${x.fixed?' · Auto':''}</small></article>`
}
function counts37(t){
 const parts=groups27.map(([,keys])=>keys.map(k=>item27(t,k)));
 return [...parts.map(summary27),summary27(parts.flat())].map(r=>r.total?r.done+' / '+r.total+' · '+r.pct+'%':'N/A')
}
// The dialog has its own style scope. Copy the live lens finishes and lettering,
// leaving dimensions relative to the available dashboard width and height.
function finishTower39(root,id){
 const card=[...document.querySelectorAll('#app [data-universal-tool-card]')].find(el=>el.dataset.universalToolCard===String(id));
 const live=card?.querySelector('.signal154'),target=root.querySelector('.signal154');
 if(!live||!target||live.dataset.tone!==target.dataset.tone)return;
 const paint=(from,to,props,pseudo)=>{
  const cs=getComputedStyle(from,pseudo);
  for(const prop of props.split(' ')){
   const value=cs.getPropertyValue(prop);
   if(value)to.style.setProperty(prop,value)
  }
 };
 for(const cls of ['.plate154','.lens154']){
  const from=live.querySelector(cls),to=target.querySelector(cls);
  if(!from||!to)continue;
  const surface='background-color background-image background-position background-repeat background-size background-blend-mode box-shadow border-radius';
  paint(from,to,surface+' border');
  for(const pseudo of ['::before','::after']){
   const cs=getComputedStyle(from,pseudo);
   if(cs.content==='none'||cs.content==='normal'||cs.display==='none')continue;
   const layer=document.createElement('span');
   layer.className='glass39';layer.setAttribute('aria-hidden','true');
   paint(from,layer,surface+' opacity filter mix-blend-mode z-index',pseudo);
   if(pseudo==='::before')to.prepend(layer);else to.append(layer)
  }
  paint(from.querySelector('svg'),to.querySelector('svg'),'filter z-index opacity');
  const labels=from.querySelectorAll('text');
  to.querySelectorAll('text').forEach((label,i)=>{
   if(labels[i])paint(labels[i],label,'fill -webkit-text-fill-color stroke stroke-width stroke-opacity paint-order filter font-family font-weight font-size letter-spacing')
  });
 }
}

function footer40(t){
 const list=carouselTools(),index=list.findIndex(x=>String(x.id)===String(t.id));
 const off=list.length<2||index<0?'disabled':'';
 const choices=list.map((x,i)=>option(String(x.id),(i+1)+' · '+x.id+(x.alias&&x.alias!==x.id?' — '+x.alias:''),String(t.id))).join('');
 return `<footer><button id="photo">Enlarge tool photo</button><button id="prev40" ${off}>◀ Previous</button>
 <label class="jump40"><span>Tool ${index+1} of ${list.length} ▾</span><select id="pick40" aria-label="Jump to tool by UTID or alias" ${off}>${choices}</select></label>
 <button id="next40" ${off}>Next ▶</button><button id="advance40" disabled>Save &amp; next ▶</button>
 <button id="close">Close</button><button id="save" disabled>Save &amp; close</button></footer>`
}
function neighbor40(id,step){
 const list=carouselTools(),i=list.findIndex(t=>String(t.id)===String(id));
 return list.length>1&&i>=0?String(list[(i+step+list.length)%list.length].id):null
}
async function store40(id,base,changes){
 const at=state.tools.findIndex(t=>String(t.id)===String(id)),current=state.tools[at];
 if(!current)throw Error('Tool no longer available');
 const next=finish27(merge37(current,base,changes));
 const shared=!FI_B5&&state.environment==='SCENARIO TEST'&&window.B7Shared?.isActive?.();
 state.tools[at]=next;
 try{
  if(!saveState('TOOL BADGES UPDATED · '+id))throw Error('Save failed. Changes remain open.')
 }catch(error){state.tools[at]=current;throw error}
}

function panel37(t){
 const pct=overallToolProgress(t).pct,counts=counts37(t);
 const tracker=(key,name,value)=>`<button data-go="${key}"><b>${name} ↗</b><span>${esc(value)}</span></button>`;
 const kit=flag=>{const x=optSummary(t,flag);return tracker(flag?'shipkit':'options',flag?'Ship kit':'Options',x.exempt?'Not required':x.missing?x.label:x.n&&x.v===x.n?'✓ Complete':x.n?x.r+' of '+x.n+' received':x.label)};
 const eq=kind=>{const x=equipmentStats(t,kind);return tracker(kind,kind==='computers'?'Computer tracking':'Component tracking',x.unique+' units · '+x.rows+' events · '+x.swaps+' swaps')};
 return `<header><span>Tool badge dashboard · ${esc(t.id)}</span><output aria-live="polite"></output><span id="total">${counts[3]} complete</span></header>
 ${horizontalSignal(t,{signal:b1217Signal(t)},"single")}
 <div class="progress" style="--pct:${pct}%">Overall progress · ${pct}%</div>
 <main>${groups27.map(([name,keys],i)=>`<section><h2>${esc(name)} <span id="count${i}">${counts[i]}</span></h2><div class="bank">${keys.map(k=>face37(item27(t,k))).join('')}</div></section>`).join('')}</main>
 <aside>${kit(false)}${kit(true)}${tracker('wafers','System wafers',indicatorStateForSlot(t,'systemWafers').state||'Kit status not set')}${eq('computers')}${eq('components')}</aside>
 ${footer40(t)}`
}
function open37(id){
 const get=()=>state.tools.findIndex(t=>String(t.id)===String(id));
 const tool=state.tools[get()];if(!tool||dashboard37)return;
 let base=clone(tool),changes={};const previous=document.activeElement;
 const host=document.createElement('div');host.id='badgeHost37';
 const root=host.attachShadow({mode:'open'}),find=s=>root.querySelector(s);
 root.innerHTML=`<style>:host{all:initial;color-scheme:dark}
*{box-sizing:border-box}
dialog{--silver:linear-gradient(110deg,#aaa,#ededed 48%,#aaa);--gap:clamp(4px,.65vmin,12px);position:fixed;inset:0;margin:0;padding:.8vmin;max-width:none;max-height:none;width:100%;height:100%;overflow:hidden;background:#030303;color:white;border:none;font:900 clamp(12px,min(1.1vw,2.1vh),30px)/1.08 "Arial Black",Arial,sans-serif;text-transform:uppercase;overscroll-behavior:contain}
dialog::backdrop{background:black}
@media(max-height:650px) and (min-width:951px){dialog{font-size:clamp(10px,2vh,13px);--gap:3px}}
.panel,section,.bank,main,.tower,aside,footer,article{display:grid;gap:var(--gap);min-width:0;min-height:0}
.panel{height:100%;min-height:0;grid-template-rows:minmax(0,5fr) minmax(0,10fr) minmax(0,5fr) minmax(0,62fr) minmax(0,11fr) minmax(0,6fr)}
header,h2,article b,aside b{background:var(--silver);color:#080808;text-shadow:0 1px #ffffff50}
header,h2,footer{display:flex;align-items:center;justify-content:space-between;gap:6px}
header{padding:0 1%;font-size:1.18em;border-radius:5px}
.signal154{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);grid-template-rows:minmax(0,1fr);gap:var(--gap);padding:0;border:0;border-radius:0;background:#030303;min-width:0;min-height:0}
.signal154>div{position:relative;isolation:isolate;overflow:hidden;min-height:0;min-width:0;border:1px solid #888;border-radius:5px;box-shadow:inset 0 3px 6px #000b,inset 0 -2px 3px #fff5;background:#060606}
.signal154 .lens154{background:linear-gradient(#0003,#fff2 27%,transparent 58%,#0002),var(--lamp154)}
.glass39{position:absolute;inset:0;pointer-events:none;border-radius:inherit}
.signal154 svg{display:block;position:absolute;inset:5% 2%;width:96%;height:90%;fill:#fff;filter:drop-shadow(0 0 3px #fff8)}
.lens154 svg{inset:9% 2%;height:82%;stroke:#111;stroke-width:1px;paint-order:stroke fill}
.signal154[data-white25] .lens154 svg{fill:#111;stroke:white}

.progress{display:grid;place-items:center;border:1px solid #888;border-radius:4px}
.progress{background:linear-gradient(#999,#fff,#aaa) left/var(--pct) 100% no-repeat,linear-gradient(#333,#000);font-size:1.17em;text-shadow:-1px -1px 1px black,1px 1px 1px black,0 0 4px black}
main{grid-template-columns:3fr 2fr 2fr}
section{grid-template-rows:auto 1fr;border:1px solid #aaa;border-radius:5px;padding:var(--gap);background:#090909}
h2{font:inherit;font-size:1.04em;padding:.47em;margin:0;border-radius:3px}
h2 span{font-size:.86em;white-space:nowrap}
.bank{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr))}
section:first-child .bank{grid-template-columns:repeat(3,minmax(0,1fr))}
article:last-child{grid-column:span 2}
article,button{background:linear-gradient(#222,#050505 46%,#101010);border:1px solid #878787;color:white;border-radius:5px;text-align:center;padding:0;overflow:hidden}
article{position:relative;grid-template-rows:27% 1fr 23%;gap:0;--led:#eee}
article[data-state=done]{--led:#4bff8b}
article[data-state=active]{--led:#ffcf45}
article[data-state=attention]{--led:#ff5555}
article[data-state=na]{--led:#707477}
article b,aside b,small,label,strong,article>div,aside span{display:flex;align-items:center;justify-content:center}
article b,aside b{font-size:.91em;padding:0 .2em}
article:has(select) b:after{content:'▾';font-size:.8em;margin-left:.45em}
article>div{flex-direction:column;padding:.1em .24em;font-size:1.05em;text-shadow:0 0 5px #ffffff42}
label,strong{width:100%;height:100%;overflow-wrap:anywhere}
label:has(+label),label+label{position:relative;height:50%;font-size:.86em}
label:has(+label){border-bottom:1px solid #555}
select{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font:700 16px Arial;color:white;background:#111;text-transform:uppercase}
label:focus-within,label:hover{color:#fff;text-decoration:underline;text-underline-offset:3px}
article:has(select):is(:hover,:focus-within){border-color:white;box-shadow:inset 0 0 14px #fff3,0 0 0 1px white}
small{font-size:.74em;letter-spacing:.045em;color:#ddd;gap:.65em;background:#0006}
i{width:.86em;height:.86em;background:var(--led);border-radius:50%;box-shadow:0 0 .6em var(--led),inset 0 1px 1px #fffa}
aside{grid-template-columns:repeat(5,minmax(0,1fr))}
button{cursor:pointer;font:inherit;text-transform:uppercase}
aside button{display:grid;grid-template-rows:35% 1fr}
aside span{font-size:.94em;padding:0 .3em}
button:not(:disabled):is(:hover,:focus-visible){background:var(--silver);color:black;outline:1px solid white}
button:disabled{opacity:.52;cursor:default}
footer button{height:100%;padding:0 1em}
output{flex:1;text-align:center;color:#ccc;font-size:.9em}
#save:enabled{background:var(--silver);color:black}
.preview{position:fixed;inset:0;background:black!important;color:white!important;width:100%;height:100%;z-index:2}
.preview img{display:block;width:100%;height:90%;object-fit:contain}
@media(max-width:950px),(max-height:495px),(max-aspect-ratio:1/1){
dialog{overflow-y:auto;overflow-x:hidden;scrollbar-width:thin}
.signal154{height:clamp(42px,8vw,85px)}
.panel{height:auto;grid-template-rows:auto}
header,.progress,footer{min-height:40px}
main{grid-template-columns:1fr}
.bank,section:first-child .bank{grid-auto-rows:95px;grid-template-rows:none;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr))}
article:last-child{grid-column:auto}
aside{grid-template-columns:repeat(2,1fr);grid-auto-rows:75px}
footer{position:sticky;bottom:0;background:black;flex-wrap:wrap;padding:5px}
footer button{height:36px;padding:0 8px}
output{flex-basis:100%;order:-1}
}


footer{display:grid;grid-template-columns:1.35fr 1fr 1.1fr .84fr 1.14fr .66fr 1.15fr;gap:var(--gap);font-size:clamp(10px,min(.99vw,1.9vh),26px)}
footer button,.jump40{min-width:0;height:100%;padding:0 .2em;font:inherit}
.jump40{position:relative;display:grid;place-items:center;border:1px solid #aaa;border-radius:5px;background:linear-gradient(#242424,#080808)}
footer .jump40:is(:hover,:focus-within),#advance40:enabled{background:var(--silver);color:#050505}
.jump40 select{width:100%;inset:0}
#advance40:enabled:hover{background:white;box-shadow:0 0 5px #fff}
header output{font-size:.73em;color:#111;line-height:1.04}
header output:empty{display:none}
header:has(output:not(:empty)){position:relative}
header output:not(:empty){position:absolute;left:50%;transform:translateX(-50%);background:#080808;color:white;z-index:5;border-radius:4px;padding:.45em .8em;width:max-content;max-width:48%;overflow-wrap:anywhere}
@media(max-width:950px),(max-height:495px),(max-aspect-ratio:1/1){
 footer{grid-template-columns:repeat(4,1fr);grid-auto-rows:40px;font-size:12px}
 #advance40{grid-column:span 2}
 header output:not(:empty){position:fixed;top:5%;max-width:95%}
}
</style><dialog aria-label="Tool badge dashboard"><div class="panel">${panel37(base)}</div><button class="preview" aria-label="Return to badges" hidden><img alt="Tool photo" src="${esc(individualToolPhoto(base)||familyImage(base))}"><span>Back to badges</span></button></dialog>`;
 (document.fullscreenElement||document.body).appendChild(host);
 const dialog=find('dialog'),preview=find('.preview'),panel=find('.panel');
 let out=find('output'),busy=false,queued=false;
 const changed=()=>Object.keys(changes).length>0;
 function buttons(){
  find('#save').disabled=!changed();
  find('#advance40').disabled=!changed()||find('#next40').disabled
 }
 function align(){
  const at=carouselTools().findIndex(x=>String(x.id)===String(id));
  if(at>=0)liveIndex=at;
  render()
 }
 function leave(){
  dialog.close();host.remove();dashboard37=false;
  align();schedule38();
  const focus=previous?.isConnected?previous:document.querySelector('.cc53-live [data-edit13="photo32"]');
  focus?.focus?.({preventScroll:true})
 }
 function discard(){
  return !changed()||confirm(queued?'Shared sync is pending. Locally saved changes remain queued. Leave this tool?':'Discard unsaved badge changes for '+id+'?')
 }
 function cancel(){
  if(busy)return;
  if(!preview.hidden){preview.hidden=true;find('#photo').focus();return}
  if(discard())leave()
 }
 function move(target,focus,saved=false){
  if(busy||!target||String(target)===String(id)||(!saved&&!discard()))return;
  const tool=carouselTools().find(x=>String(x.id)===String(target));
  if(!tool){out.textContent='Tool unavailable. Select another tool.';return}
  const old=id;id=String(tool.id);base=clone(tool);changes={};queued=false;
  align();panel.innerHTML=panel37(base);out=find('output');
  preview.querySelector('img').src=individualToolPhoto(base)||familyImage(base);
  finishTower39(root,id);dialog.scrollTop=0;
  if(saved){
   out.textContent=old+(window.B7Shared?.isActive?.()?' saved locally · upload queued':' saved locally');
   const message=out;setTimeout(()=>{if(message===out&&!busy&&!changed())message.textContent=''},2500)
  }
  find(focus).focus({preventScroll:true})
 }
 async function save(advance){
  if(busy||!changed())return;
  const target=advance?neighbor40(id,1):null;
  if(advance&&!target){out.textContent='No next tool. Use Save & Close.';return}
  busy=true;panel.inert=true;out.textContent='Saving '+id+'…';
  try{await store40(id,base,changes)}
  catch(error){queued=queued||!!error.queued40;out.textContent=error.message;return}
  finally{busy=false;panel.inert=false}
  changes={};queued=false;buttons();
  if(advance)move(target,'#next40',true);else leave()
 }
 dialog.addEventListener('change',e=>{
  if(busy)return;
  if(e.target.id==='pick40'){
   const target=e.target.value;e.target.value=id;move(target,'#pick40');return
  }
  const {key,field}=e.target.dataset;if(!key)return;
  const was=fields27(base,key),value={...(changes[key]||was),[field]:e.target.value};
  if(JSON.stringify(was)===JSON.stringify(value))delete changes[key];else changes[key]=value;
  const draft=merge37(base,base,changes),counts=counts37(draft);
  find('[data-badge="'+key+'"]').outerHTML=face37(item27(draft,key));
  find('[data-key="'+key+'"][data-field="'+field+'"]').focus({preventScroll:true});
  counts.slice(0,3).forEach((v,i)=>find('#count'+i).textContent=v);
  find('#total').textContent=counts[3]+' complete';
  buttons();out.textContent=changed()?Object.keys(changes).length+' unsaved':''
 });
 dialog.addEventListener('keydown',e=>{
  if(busy||!preview.hidden||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('select,input,textarea,[contenteditable]'))return;
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();if(e.repeat)return;
  const right=e.key==='ArrowRight';move(neighbor40(id,right?1:-1),right?'#next40':'#prev40')
 });
 dialog.oncancel=e=>{e.preventDefault();cancel()};
 dialog.onclick=e=>{
  if(busy)return;
  if(e.target===dialog||e.target.closest('.preview'))return cancel();
  const b=e.target.closest('button');if(!b)return;
  switch(b.id){
   case 'close':return cancel();
   case 'save':return save(false);
   case 'advance40':return save(true);
   case 'photo':preview.hidden=false;preview.focus();return;
   case 'prev40':return move(neighbor40(id,-1),'#prev40');
   case 'next40':return move(neighbor40(id,1),'#next40')
  }

  const key=e.target.closest('button[data-go]')?.dataset.go;if(!key)return;
  if(changed()){out.textContent='Save or discard badge changes before opening a tracker';return}
  if(['options','shipkit'].includes(key)&&presentationActive){out.textContent='Exit presentation to edit this tracker';return}
  leave();
  if(key==='wafers')return systemWaferModal(id);
  if(['options','shipkit'].includes(key))return optOpen(id,key);
  equipmentModal(id,key)
 };
 finishTower39(root,id);dialog.showModal();dashboard37=true;stop38();find('#close').focus({preventScroll:true})
}


function sectionEditor13(e){
 const el=e.target.closest?.('[data-edit13]');
 if(!el||e.target.closest('#modal')||e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
 e.preventDefault();e.stopImmediatePropagation();
 const id=el.dataset.id13;
 switch(el.dataset.edit13){
  case 'photo32':return open37(id);
  case 'history32':return openReadout32(id,false);
  case 'tool':return openTool(id);
  case 'badges':return leadTaskModal(id);
  case 'fi':return fiChecklistModal(id);
  case 'packing':return handoffModal(id);
  case 'intel':return openIntelligenceEditor(id);
  default:return quickCardFieldModal(id,el.dataset.edit13)
 }
}
document.addEventListener('click',sectionEditor13,true);
document.addEventListener('keydown',sectionEditor13,true);
function v11ToolCard(towerLayout=false,previewTool=null){
  let t=previewTool;
  if(!t){
    let a=carouselTools();if(!a.length)return `<section class="c11-tool-card"><div class="v9-empty">NO ACTIVE TOOLS</div></section>`;
    liveIndex=((liveIndex%a.length)+a.length)%a.length;t=a[liveIndex];
  }
  let count=shipCountdown(t),fi=fiProgress(t),mi=microProgress(t),cyc=actualCycleDays(t),target=cycleAverageDays(t)||25,cp=Math.round(cyc/target*100),tasks=nextSystemTasksRows(t),img=individualToolPhoto(t)||familyImage(t),carry=isCarryoverTool(t),p=priorityBadgeInfo(t),badges=evaluateTool(t).badgeList||[],forecast=v10ForecastProgress(t),lead=leadProgress(t),source=v111807WorkflowDisplay(t.sourceRequired,t.sourceStatus),str=v111807WorkflowDisplay(t.strRequired,t.strStatus),packing=shippingProgress(t);
  let alias=String(t.alias||t.id||t.codename||'TOOL').trim().toUpperCase();
  const badgeHtml=towerLayout?'':canonicalToolBadges(t,true,false);
  const packingRow=towerLayout?livePackingCard(t):c11ProgressRow(`${alias} PACKING / SHIPPING PROGRESS`,packing,packing>=100?'green':packing>0?'yellow':'cyan',t.toolStatus==='Shipped'?'SHIPPED · PACKING / SHIPPING COMPLETE':shippingStep(t),t,'shippingWorkflow');
  let statusLabel=t.toolStatus==='FI'?'FI TESTING':String(t.toolStatus||fiSummaryStatus(t)).toUpperCase();
  let currentStatus=performance(t)[0]==='BEHIND'?'BEHIND SCHEDULE':performance(t)[0]==='AHEAD'?'AHEAD OF SCHEDULE':'ON SCHEDULE';
  if(t.toolStatus!=='FI')currentStatus=String(t.toolStatus||'NOT IN FI').toUpperCase();if(t.fiStatusOverride&&t.toolStatus==='FI')currentStatus=t.fiStatusOverride;
  const priorityValue='#'+(p.rank||t.priority||'—');
  const aliasValue=String(t.alias||'NO ALIAS').toUpperCase();
  const photoBadges=`<div class="b133-priority-alias"><button type="button" class="b133-priority-badge" data-direct-priority="${esc(t.id)}" title="Update priority">${towerLayout?badgeFace({state:priorityValue},customBadgeLabel('priority','PRIORITY')):`${esc(priorityValue)} PRIORITY`}</button><button type="button" class="b133-alias-badge" data-tool="${esc(t.id)}" title="Open tool to edit alias">${towerLayout?badgeFace({state:aliasValue},customBadgeLabel('alias','ALIAS')):esc(aliasValue)}</button></div>`;
  const towerSignal=towerLayout?b1217Signal(t):null;
  const outlook=towerLayout?shipDisplay26(t,countdownOutlook(t)):countdownOutlook(t);
  const actualDown26=shippingPlanDate(t.fiPoweredDownDate)||shippingPlanDate(t.poweredDownDate);
  const plannedPowerOff=towerLayout&&outlook.level!=='shipped'?shippingPlan(t).dates.plannedPowerDown:'';
  const shipCountdownCard=towerLayout&&fiSummaryStatus(t)==="Shipped"?summary11(t):`<div class="c11-status-card ship ${outlook.level==='risk'?'critical':outlook.level==='unknown'?'warning':outlook.level==='shipped'?'complete':'normal'} clickable" data-quick-field="shipDate" data-quick-tool="${esc(t.id)}" role="button" tabindex="0"><span class="label">${towerLayout?'SHIP COUNTDOWN':esc(alias)+' TOOL SHIP COUNTDOWN'}</span>${towerLayout?'<div class="cc54-well cc54-countdown">':''}<strong class="c11-hero">${esc(outlook?.headline||count.big||'NO SHIP DATE')}</strong><span class="sub">${esc(outlook?.date??(count.small||'SET MANUFACTURING SHIP DATE'))}</span>${outlook.forecast31?`<span class="live-planned-power-off">${esc(outlook.forecast31)}</span>`:plannedPowerOff||actualDown26?`<span class="live-planned-power-off">${actualDown26?'ACTUAL POWER DOWN ·':plannedPowerOff<today()?'ORIGINAL POWER DOWN ·':fi200Started(t)?'POWER OFF PLAN':'POWER OFF BY'} ${esc(fmtDate(actualDown26||plannedPowerOff))}</span>`:''}${towerLayout?`<div class="live-ship-outlook" data-outlook="${outlook.level}" title="${esc(outlook.reason)}"><b>${esc(outlook.label)}</b>${outlook.reason?`<small>${esc(outlook.reason)}</small>`:""}</div></div>`:''}</div>`;
  const nextActionCard=`<div class="c11-status-card c11-bottom-card b7-section-tone-cyan"><span class="label">${towerLayout?'NEXT ACTION':esc(alias)+' NEXT SYSTEM TASKS'}</span>${towerLayout?'<div class="cc54-well cc54-action"><span class="cc54-icon" aria-hidden="true">→</span>':''}<div class="c11-tasks">${tasks.length?tasks.slice(0,5).map((x,i)=>`<div class="c11-task"><i>${i+1}</i><span>${esc(x.text)}</span></div>`).join(''):'<div class="c11-task"><i>✓</i><span>NO OPEN SYSTEM TASKS</span></div>'}</div>${towerLayout?'</div>':''}</div>`;
  const workflowBadges=towerLayout?[
    ['CA SOURCE','sourceWorkflow',source],['STR','strWorkflow',str]
  ].map(([label,key,workflow])=>{
    const status=workflow.sub.replace(/^YES · /,'').replace(/^SOURCE COMPLETE$/,'COMPLETE').replace(/^TESTING$/,'IN TESTING').replace(/^REQUIREMENT NOT DETERMINED$/,'UNDETERMINED');
    return `<button type="button" class="c11-badge v10-badge b761-uniform-badge half-tool-badge" data-quick-field="${key}" data-quick-tool="${esc(t.id)}"><span class="badge-face-label">${label}</span><small class="badge-face-state" title="${esc(workflow.sub)}">${esc(status)}</small></button>`;
  }).join(''):'';
  const badgesPanel=`<div class="c11-badge-region"><div class="c11-badges b761-badge-grid">${badgeHtml}${workflowBadges}</div></div>`;
  const toolId=esc(t.id);
  const quickField=key=>`data-quick-field="${key}" data-quick-tool="${toolId}"`;
  const latestStatusCard=towerLayout
    ? `<div class="c11-status-card cc44-daily-status cc78-editable-card">${heading12(t)}<div class="cc54-well cc77-daily-status" ${edit13("latestStatus",t.id,"latest system status")}>${cc44DailySystemStatus(t)}</div></div>`
    : `<div class="c11-status-card cc44-daily-status clickable" ${quickField('latestStatus')} role="button" tabindex="0" aria-label="Update latest daily system status for ${toolId}"><span class="label">${esc(alias)} LATEST SYSTEM STATUS</span>${cc44DailySystemStatus(t)}</div>`;
  const leadNotesCard=`<div class="c11-status-card c11-bottom-card b7-section-tone-cyan ${towerLayout?'cc78-editable-card':'clickable'}" ${edit13("leadNotes",t.id,"lead notes")}><span class="label">${towerLayout?'LEAD NOTES / REMINDERS':esc(alias)+' LEAD NOTES / REMINDERS'}</span><div class="${towerLayout?'cc54-well cc79-notes':'c11-lines'}">${esc(t.notes||'No lead notes entered.')}</div></div>`;
  const layout=towerLayout?bannerLayout(document.body.classList.contains('presentation-mode')):'classic';
  const modern=layout!=='classic',wide=layout==='single'||layout==='stacked';
  const rearranged=towerLayout;
  const statusColumn=`<section class="c11-column c11-status-column">
        ${towerLayout?`<div class="cc55-card cc59-badges cc78-editable-card view${badgeMode14()}">${badgeHeading14(t)}${board27(t)}</div>`:shipCountdownCard+nextActionCard}
        ${towerLayout?(rearranged?packingRow:leadNotesCard):latestStatusCard+leadNotesCard}
        ${towerLayout?'':c11OverallProgressCard(alias,t,fi,lead,packing)}
      </section>`;
  return `<section class="c11-tool-card cc41-live-card ${towerLayout?'cc53-live cc58-live cc74-live cc135-live-layout':''}" data-universal-tool-card="${esc(t.id)}">
    <div class="c11-card-grid b1224-universal-grid ${towerLayout?modern?'cc53-grid modern154'+(wide?' wide155'+(layout==='stacked'?' stack155':''):''):'cc53-grid':'b1226-three-column'}">
      ${wide?`<section class="instruments23" aria-label="System Intelligence"><div class="title23" ${edit13("intel",t.id,"SYSTEM INTELLIGENCE")}><b>SYSTEM INTELLIGENCE</b></div>${horizontalSignal(t,null,layout)}${progress14(t)}${banner44(risk44(t),true)}</section>`:''}
      ${towerLayout&&!modern?`<section class="cc75-signal-column live-signal-tower" aria-label="Signal Tower"><h3 class="cc74-tower-heading">SIGNAL TOWER</h3><div class="cc77-signal-inset"><div class="cc57-tower-media">${b1224Tower(t,false,true)}</div></div></section>`:''}
      <section class="c11-column c11-identity-column">
        ${modern&&!wide?horizontalSignal(t):''}
        ${towerLayout?`<div class="cc55-card cc58-information cc71-mini-look cc78-editable-card" role="group" aria-label="TOOL INFORMATION"><h3 class="cc55-title" ${edit13("tool",t.id,"tool information")}>TOOL INFORMATION</h3><div class="cc73-information-body"><div class="cc57-photo" ${edit13("photo32",t.id,"tool photo")}><img class="cc57-tool-image" src="${esc(img)}" alt="${esc(t.codename||'Tool')}"></div>`:`<div class="c11-photo b796-priority-photo b1226-photo b1313-unified-photo">${photoBadges}<div class="b1226-photo-top"><div class="b1226-photo-tower">${b1224Tower(t)}</div><div class="b1226-photo-main"><div class="v1210-photo-image"><img src="${esc(img)}" alt="${esc(t.codename||'Tool')}"></div></div></div></div>`}
        ${towerLayout?'<div class="cc55-well cc55-tool-details">':''}
        <div class="c11-identity-stack">
          ${c11IdentityButton(t,'utid','UTID',t.id,!t.id,towerLayout)}
          ${c11IdentityButton(t,'toolType','TOOL TYPE',t.codename,!t.codename,towerLayout)}
          ${c11IdentityButton(t,'model','MODEL',t.model,!t.model,towerLayout)}
          ${c11IdentityButton(t,'customer','CUSTOMER',t.customer||'NO CUSTOMER',!t.customer,towerLayout)}
          ${c11IdentityButton(t,'salesOrder','SALES ORDER',t.salesOrder||'NO SALES ORDER',!t.salesOrder,towerLayout)}
          <button type="button" class="c11-id-badge b761-uniform-badge ${!t.driver||/^unassigned$/i.test(t.driver)?'missing':''}" data-direct-indicator="driver" data-indicator-tool="${esc(t.id)}" ${towerLayout?'':'style="display:grid!important;grid-template-columns:minmax(0,44%) minmax(0,56%)!important;align-items:center!important;justify-items:stretch!important;gap:5px!important;text-align:left!important;flex-direction:row!important;"'}><small ${towerLayout?'':'style="display:block!important;grid-column:1!important;justify-self:start!important;text-align:left!important;width:auto!important;max-width:100%!important;margin:0!important;"'}>DRIVER</small><strong ${towerLayout?'':'style="display:block!important;grid-column:2!important;justify-self:end!important;text-align:right!important;width:auto!important;max-width:100%!important;margin:0!important;overflow-wrap:anywhere!important;"'}>${esc(t.driver||'UNASSIGNED')}</strong></button>
          <div class="c11-id-badge b761-uniform-badge" ${towerLayout?'':'style="display:grid!important;grid-template-columns:minmax(0,44%) minmax(0,56%)!important;align-items:center!important;justify-items:stretch!important;gap:5px!important;text-align:left!important;flex-direction:row!important;"'}><small ${towerLayout?'':'style="display:block!important;grid-column:1!important;justify-self:start!important;text-align:left!important;width:auto!important;max-width:100%!important;margin:0!important;"'}>QUARTER</small><strong ${towerLayout?'':'style="display:block!important;grid-column:2!important;justify-self:end!important;text-align:right!important;width:auto!important;max-width:100%!important;margin:0!important;overflow-wrap:anywhere!important;"'}>${esc(toolHomeQuarter(t))}</strong></div>
          <button type="button" class="c11-id-badge b761-uniform-badge ${!t.shipDate?'missing':''}" data-quick-field="shipDate" data-quick-tool="${esc(t.id)}" title="SHIP DATE — click to update" ${towerLayout?'':'style="display:grid!important;grid-template-columns:minmax(0,44%) minmax(0,56%)!important;align-items:center!important;justify-items:stretch!important;gap:5px!important;text-align:left!important;flex-direction:row!important;"'}><small ${towerLayout?'':'style="display:block!important;grid-column:1!important;justify-self:start!important;text-align:left!important;width:auto!important;max-width:100%!important;margin:0!important;"'}>SHIP DATE</small><strong ${towerLayout?'':'style="display:block!important;grid-column:2!important;justify-self:end!important;text-align:right!important;width:auto!important;max-width:100%!important;margin:0!important;overflow-wrap:anywhere!important;"'}>${esc(t.shipDate?fmtDate(t.shipDate):'NO SHIP DATE')}</strong></button>
        </div>
        ${towerLayout?'':fiDateBadgeRow(t,false)}
        ${processStatusRow(t)}
        ${towerLayout?'':carry?`<div class="c11-carry">⚠ QUARTER CARRYOVER — SHIP ASAP ⚠</div>`:`<div class="c11-carry c11-carry-placeholder" aria-hidden="true"></div>`}
        ${towerLayout?`</div></div></div>${leadNotesCard}`:`${badgesPanel}`}
      </section>
      ${towerLayout?'':statusColumn}
      <section class="c11-column c11-progress-column">
        ${towerLayout?`${shipCountdownCard}
        
          ${liveFiScheduleCard(t,fi,mi,lead,cycle154(t,cyc,target))}
          ${latestStatusCard}
        `:`
        <div class="cc41-tool-system clickable" data-quick-field="toolStatus" data-quick-tool="${esc(t.id)}" role="button" tabindex="0" aria-label="Update system status for ${esc(t.id)}"><div class="cc41-system-heading">${towerLayout?'CURRENT STATE':'⚙ TOOL SYSTEM STATUS'}</div>${towerLayout?'<div class="cc54-well cc54-status"><span class="cc54-icon" aria-hidden="true">✓</span><div>':''}<strong class="cc41-system-phase">${esc(statusLabel)}</strong><span class="cc41-system-schedule">${currentStatus!==statusLabel?esc(currentStatus):''}</span><p>${esc(t.latestStatus||'No live system status entered.')}</p><span class="cc41-system-next">NEXT: ${esc(tasks[0]?.text||nextStepLabel(t)||'Review remaining requirements')}</span>${towerLayout?'</div></div>':''}</div>
        ${c11ProgressRow((towerLayout?'FI PROGRESS':`${alias} FI PROGRESS`),fi,'cyan',checklistLabel(t,t.currentChecklist),t,'currentChecklist','',towerLayout)}
        ${c11ProgressRow((towerLayout?'MICRO SCHEDULE':`${alias} MICRO SCHEDULE`),mi,performance(t)[0]==='BEHIND'?'red':'green',checklistLabel(t,t.microSchedule),t,'microSchedule','',towerLayout)}
        ${c11ForecastRow(t,alias,towerLayout)}
        ${c11ProgressRow(`${alias} CYCLE TIME`,cp,cp>100?'red':cp>=85?'yellow':'green',`TARGET ${target} DAYS`,t,'targetCycle',`${cyc} / ${target} DAYS · ${cp}%`,towerLayout)}
        ${c11ProgressRow(`${alias} LEAD / ADMIN PROGRESS`,lead,lead>=85?'green':'cyan',`${Math.max(0,100-lead)}% REMAINING`,t,'currentLeadTask','',towerLayout)}
        ${c11ProgressRow(`${alias} CUSTOMER SOURCE PROGRESS`,source.pct,source.tone,source.sub,t,'sourceWorkflow',source.label,towerLayout)}
        ${c11ProgressRow(`${alias} STR PROGRESS`,str.pct,str.tone,str.sub,t,'strWorkflow',str.label,towerLayout)}
        ${packingRow}`}
      </section>
      ${towerLayout?statusColumn+liveOverallProgress(t,towerSignal,wide):''}
    </div>
  </section>`;
}
function v9Metric(label,p,tone,sub){return `<div class="v9-metric"><div><b>${esc(label)}</b><strong>${p}%</strong></div><div class="v9-track"><i class="${esc(tone)}" style="width:${Math.max(0,Math.min(100,p))}%"></i></div><span>${esc(sub||'')}</span></div>`}
function resilientLiveToolCard(towerLayout=false){
 const total=carouselTools().length;
 if(!total)return v11ToolCard(towerLayout);
 const initial=liveIndex;
 let firstError=null;
 for(let n=0;n<total;n++){
   try{liveIndex=(initial+n)%total;return v11ToolCard(towerLayout)}
   catch(err){if(!firstError)firstError=err;console.error('Tool Card skipped malformed tool at index',liveIndex,err)}
 }
 liveIndex=initial;
 return `<section class="v9-modern-error"><b>TOOL CARD UNAVAILABLE</b><span>${esc(firstError?.message||'Rendering failed')}. Other centers remain accessible; do not delete data.</span></section>`;
}
function modernSafeRender(fn,label){try{return fn()}catch(err){console.error('V9 '+label+' render failed',err);return `<section class="v9-modern-error"><b>${esc(label)}</b><span>Component rendering failed. Open browser developer tools (F12 → Console) to see the error; do not reset or delete data.</span></section>`}}
function modernLiveOperations(){
 if(FI_B5&&!nonArchivedTools().length)return `<div class="v92-live-page"><section class="fi-start"><h2>B5 LIVE OPERATIONS</h2><p>No active tools. Set up your tool types, models and FI checklists or add your first tool.</p><p>B5 saves to this browser only. Review the default B7 process rules before use.</p><div><button id="b5go">B5 SETUP</button> <button id="b5add">ADD TOOL</button></div></section></div>`;
  const card=modernSafeRender(()=>resilientLiveToolCard(true),'TOOL CARD');
  return `<div class="v92-live-page"><div class="v9-live-main">${card}</div></div>`;
}
function modernCycleGraphics(){
 const q=centerQuarter('cycle'), all=state.tools.filter(t=>(t.quarter||t.originalQuarter)===q), active=all.filter(t=>t.toolStatus!=='Archived');
 const values=all.map(t=>{let started=!!t.fiHandoffDate && !['OPI','OI'].includes(t.toolStatus)&&(!['Packing','Powered Down','Shipped'].includes(t.toolStatus)||/DAY/.test(lifecycle11(t).cycle));let target=Number(cycleAverageDays(t))||25;let days=started?Math.max(0,Number(actualCycleDays(t))||0):null;return{t,target,days,started}});
 const max=Math.max(45,...values.map(x=>x.days||0),...values.map(x=>x.target));
 const targetLines=[...new Set(values.map(x=>x.target))].sort((a,b)=>a-b);
 const completed=values.filter(x=>x.started&&['Shipped','Packing','Powered Down'].includes(x.t.toolStatus));
 const average=completed.length?(completed.reduce((sum,x)=>sum+x.days,0)/completed.length).toFixed(1):'—';
 const cells=values.map(x=>{let pct=x.days===null?0:Math.min(100,100*x.days/max);let tone=x.days===null?'not-started':x.days>x.target?'over':x.days>=x.target*.85?'approaching':'within';return `<div class="b752-cycle-item" data-tool="${esc(x.t.id)}" title="${esc(x.t.id)} · ${esc(x.t.codename||'')} · ${x.days===null?'Not Started':x.days+' days'} · Target ${x.target} days"><div class="b752-cycle-bar-area">${x.days!==null?`<div class="b752-cycle-bar ${tone}" style="height:${pct}%"></div>`:''}<span class="b752-cycle-value">${x.days===null?'—':x.days}</span><i class="b752-tool-target" style="bottom:${Math.min(100,100*x.target/max)}%"></i></div><b>${esc(x.t.id)}</b><small>${esc(x.t.codename||'')}</small></div>`}).join('');
 return `<section class="panel b752-dashboard"><div class="b752-dash-head"><h2>${esc(q)} · FI CYCLE TIME VS TARGET</h2><span>ALL QUARTER TOOLS · ${values.length}</span></div><div class="b752-kpis"><div><small>QUARTER TOOLS</small><strong>${values.length}</strong></div><div><small>FI NOT STARTED</small><strong>${values.filter(x=>!x.started).length}</strong></div><div><small>OVER TARGET</small><strong>${values.filter(x=>x.days!==null&&x.days>x.target).length}</strong></div><div><small>AVERAGE COMPLETED FI</small><strong>${average} <small>DAYS</small></strong></div></div><div class="b752-graph-scroll"><div class="b752-cycle-chart" style="--b752-max:${max}"><div class="b752-cycle-plot">${targetLines.map(d=>`<div class="b752-reference" style="bottom:${Math.min(100,100*d/max)}%"><span>Target ${d} days</span></div>`).join('')}${cells}</div></div></div><p class="b752-legend">SOLID SILVER · WITHIN TARGET &nbsp; LIGHT GRAY · APPROACHING &nbsp; STRIPED · OVER TARGET &nbsp; DASH · NOT STARTED. Short marker on each tool = its own target. Click a tool to edit.</p></section>`;
}
let b782ShippingScale='monthly', b782ShippingStage='all';
function b752ShippingGraphs(all=shippingCenterTools()){
  const q=centerQuarter('shipping'),bounds=quarterBounds(q);
  if(!bounds)return '';
  const plannedDate=t=>String(t.shipDate||'').slice(0,10);
  const shipped=all.filter(t=>fiSummaryStatus(t)==='Shipped');
  const known=shipped.filter(t=>confirmedShipDate(t));
  const buckets=Array.from({length:3},(_,index)=>{
    const date=new Date(bounds.start.getFullYear(),bounds.start.getMonth()+index,1,12);
    const key=isoDate(date).slice(0,7);
    return {date,name:date.toLocaleString('en-US',{month:'short'}).toUpperCase(),
      planned:all.filter(t=>plannedDate(t).startsWith(key)).length,
      actual:known.filter(t=>confirmedShipDate(t).startsWith(key)).length};
  });
  const largest=Math.max(1,...buckets.flatMap(m=>[m.planned,m.actual]));
  const step=Math.max(1,Math.ceil(largest/5)),max=Math.ceil(largest/step)*step;
  const ticks=Array.from({length:max/step+1},(_,index)=>max-index*step);
  const chart=`<div class="b782-chart shipping-monthly-chart" aria-label="Monthly planned and actual shipments">
    <div class="b782-y-axis" aria-label="Tools">${ticks.map(n=>`<span>${n}</span>`).join('')}</div>
    <div class="b782-months">${buckets.map(m=>`<div class="b782-month">
      <div class="b782-pair" style="--shipping-ticks:${ticks.length-1}">
        ${[['planned',m.planned],['actual',m.actual]].map(([series,count])=>`<div class="b782-column ${series}" style="height:${count/max*100}%" title="${m.name}: ${count} ${series}"><strong>${count}</strong></div>`).join('')}
      </div><b>${m.name}</b></div>`).join('')}</div>
  </div>`;
  const utcDistance=(from,to)=>(Date.parse(to)-Date.parse(from))/86400000;
  const dayCount=utcDistance(isoDate(bounds.start),isoDate(bounds.end));
  const position=value=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
    const date=dateOnly(value);
    return date&&date>=bounds.start&&date<=bounds.end?utcDistance(isoDate(bounds.start),value)/dayCount*100:null;
  };
  const markerDates=b782ShippingScale==='monthly'?buckets.map(m=>[isoDate(m.date),m.name]):
    Array.from({length:Math.floor(dayCount/(b782ShippingScale==='weekly'?7:10))+1},(_,index)=>{
      const offset=index*(b782ShippingScale==='weekly'?7:10);
      return [isoDate(addDays(bounds.start,offset)),b782ShippingScale==='weekly'?'WK '+(offset/7+1):fmtDate(isoDate(addDays(bounds.start,offset))).slice(0,5)];
    });
  const stageOf=t=>({Shipped:'shipped',Packing:'packing'})[fiSummaryStatus(t)]||'waiting';
  const stages=[['all','ALL'],['waiting','BEFORE PACKING'],['packing','PACKING'],['shipped','SHIPPED']];
  const shown=all.filter(t=>b782ShippingStage==='all'||stageOf(t)===b782ShippingStage)
    .sort((a,b)=>(plannedDate(a)||'9999').localeCompare(plannedDate(b)||'9999')||morningCompare(a,b));
  const timeline=`<div class="b782-timeline-head"><h3>INDIVIDUAL TOOL SHIPPING TIMELINE</h3><div class="b782-scales">${['daily','weekly','monthly'].map(v=>`<button type="button" class="btn ${b782ShippingScale===v?'primary':''}" aria-pressed="${b782ShippingScale===v}" data-b782-scale="${v}">${v.toUpperCase()}</button>`).join('')}</div></div>
    <div class="b782-time-axis"><span>TOOL / DATES</span><div>${markerDates.map(([date,label])=>`<b style="left:${position(date)}%">${label}</b>`).join('')}</div><span></span></div>
    <div class="b782-tool-list">${shown.map(t=>{
      const planned=plannedDate(t),actual=stageOf(t)==='shipped'?confirmedShipDate(t):'';
      const planAt=position(planned),actualAt=position(actual);
      const stateLabel=stageOf(t)==='shipped'?'SHIPPED':stageOf(t)==='packing'?'PACKING':planned&&planned<today()?'OVERDUE':planned?'SCHEDULED':'NO SHIP DATE';
      const action=t.toolStatus==='Archived'?'data-archived-tool':'data-tool';
      return `<button type="button" class="b782-tool-row" ${action}="${esc(t.id)}" title="Open ${esc(t.id)}">
        <span><b>${esc(t.id)}</b><small>Plan: ${esc(fmtDate(planned))} · Actual: ${esc(fmtDate(actual))}</small></span>
        <span class="b782-track">${markerDates.map(([date])=>`<i class="shipping-timeline-guide" style="left:${position(date)}%" aria-hidden="true"></i>`).join('')}
        ${planAt===null?'':`<i class="b782-marker" style="left:${planAt}%" title="Planned ${esc(fmtDate(planned))}"></i>`}
        ${actualAt===null?'':`<i class="b782-actual" style="left:${actualAt}%" title="Actual ${esc(fmtDate(actual))}"></i>`}</span><em>${stateLabel}</em></button>`;
    }).join('')||'<p>No tools in this status.</p>'}</div>`;
  return `<section class="panel b782-shipping">
    <div class="b752-dash-head"><h2>${esc(q)} · FI SHIPPING PERFORMANCE</h2><span>PLANNED VS ACTUAL · ${esc(fmtDate(today()))}</span></div>
    <div class="b752-kpis"><div><small>TOOLS IN VIEW</small><strong>${all.length}</strong></div><div><small>SHIPPED</small><strong>${shipped.length}</strong></div><div><small>REMAINING</small><strong>${all.length-shipped.length}</strong></div><div><small>ACTUAL DATES RECORDED</small><strong>${known.length} / ${shipped.length}</strong></div></div>
    <div class="b782-chart-card"><h3>MONTHLY PLANNED VS ACTUAL</h3><p>Number of tools shipped or scheduled for each month of ${esc(q)}.</p>${chart}
      <div class="b782-legend"><span><i class="planned"></i>PLANNED</span><span><i class="actual"></i>ACTUAL</span><span>${shipped.length-known.length} SHIPPED WITHOUT ACTUAL DATE</span></div>
    </div>
    <div class="b782-chart-card">${timeline}<div class="b782-legend"><span>● PLANNED SHIP DATE</span><span>◇ ACTUAL SHIP DATE</span><span>OUT-OF-QUARTER DATES APPEAR IN THE TEXT ONLY</span></div></div>
    <div class="b782-stage-buttons">${stages.map(([key,label])=>`<button type="button" data-b782-stage="${key}" aria-pressed="${b782ShippingStage===key}" class="${b782ShippingStage===key?'selected':''}"><strong>${key==='all'?all.length:all.filter(t=>stageOf(t)===key).length}</strong><span>${label}</span></button>`).join('')}</div>
  </section>`;
}

function reference35(kind){
 const labels={files:'Files',links:'Quick links',drivers:'Driver roster',types:'Tool types',templates:'Templates',guides:'Guides and references'};
 if(!Object.hasOwn(labels,kind))return;
 const records=state.references.filter(r=>{
   const path=String(r.url||'').trim();
   if(kind==='links')return /^https?:\/\//i.test(path);
   if(kind==='files')return path&&!/^https?:\/\//i.test(path);
   if(kind==='templates')return /template|checklist|form\b/i.test([r.category,r.title,r.tags].join(' '));
   return true
 });
 const list=kind==='drivers'?driverChoices().filter(x=>x!=='Unassigned').map(v=>`<p>${esc(v)}</p>`).join(''):
 kind==='types'?FAMILIES.map(v=>`<p><b>${esc(v)}</b> · ${esc(catalogModelsForType(v).join(', ')||'No models listed')}</p>`).join(''):
 records.map(r=>`<button class="btn" data-search-ref="${esc(r.id)}">${esc(r.title||r.url||r.category)}</button>`).join('');
 modal(`<h2>${labels[kind]}</h2><div class="list35">${list||'<p>No matching records.</p>'}</div><div class="modal-actions">${['drivers','types'].includes(kind)?'':'<button class="btn" data-act="createReference">Add reference</button>'}<button class="btn" data-modal-cancel>Close</button></div>`)
}
document.addEventListener('click',e=>{
 const tile=e.target.closest?.('[data-reference-launch]');if(!tile)return;
 e.preventDefault();e.stopImmediatePropagation();reference35(tile.dataset.referenceLaunch)
},true);


function modernReferenceView(){let count=state.references.length;return `${centerPageTitle('REFERENCE CENTER')}<div class="modern-reference-grid"><button class="reference-launch" data-reference-launch="files"><b>▰</b><strong>FILE MANAGER</strong><span>Network & local files</span></button><button class="reference-launch" data-reference-launch="links"><b>↗</b><strong>QUICK LINKS</strong><span>UTID lookup · SharePoint · Options</span></button><button class="reference-launch" data-reference-launch="drivers"><b>♟</b><strong>DRIVER ROSTER</strong><span>${driverChoices().filter(x=>x!=='Unassigned').length} drivers</span></button><button class="reference-launch" data-reference-launch="types"><b>▣</b><strong>TOOL TYPES</strong><span>${FAMILIES.length} families</span></button><button class="reference-launch" data-reference-launch="templates"><b>▤</b><strong>TEMPLATES</strong><span>Forms & checklists</span></button><button class="reference-launch" data-reference-launch="guides"><b>⌘</b><strong>GUIDES</strong><span>${count} reference records</span></button></div><section class="panel modern-reference-detail">${referenceView()}</section>`}

// V12.0.17: Compact photo identity and signal tower for the third presentation mode.
// One shared signal evaluator for every tool-card presentation. No manual signal state is stored.
function packingWindow(t){
  const plan=shippingPlan(t);
  if(!plan.ship)return null;
  const ship=dateOnly(plan.ship);
  const standard=addDays(ship,-plan.days);
  const planned=dateOnly(plan.dates.plannedPowerDown);
  return {days:plan.days,ship,start:planned<standard?planned:standard,today:dateOnly(today()),plan,standard};
}

function shipDisplay26(t,base,forecast=outlook159(t).shipDate14){
 const plan=shippingPlanDate(t.shipDate);
 if(fiSummaryStatus(t)==='Shipped')return {...base,level:'shipped',label:'SHIPMENT COMPLETE'};
 if(!plan)return base;
 if(plan<today()){
  const delay=forecast?dayDiff11(plan,forecast):null;
  return {...base,level:'risk',date:'SCHEDULED SHIP · '+fmtDate(plan),
    forecast31:forecast?'FORECAST SHIP · '+fmtDate(forecast):'FORECAST SHIP · TBD',
    label:delay==null?'REVIEW SHIP PLAN':'PROJECTED DELAY · '+delay+(delay===1?' DAY':' DAYS'),reason:''}
 }
 if(forecast&&forecast>plan)return {...base,level:'risk',label:'PROJECTED DELAY',reason:'Estimated ship · '+fmtDate(forecast)};
 if(base.level==='risk')return {...base,label:'SHIP PLAN AT RISK'};
 return base.level==='ready'?{...base,label:'ON TRACK'}:base;
}
function progressDetails26(t){
 const p=overallToolProgress(t),sum=100;
 const keys=shippingKeys(t),n=keys.filter(([key])=>t.shipping?.completed?.[key]).length;
 const shipped=fiSummaryStatus(t)==='Shipped';
 const line=(name,percent,weight)=>`<p><b>${name} · ${percent}%</b><strong>${percent}% × ${weight}/${sum} = ${(percent*weight/sum).toFixed(2)} points</strong></p>`;
 const m=milestones26(t,p);
 const group=(id,label)=>`<p><b>${label}</b><strong>${m.filter(x=>x.state===id).map(x=>x.name).join(' · ')||'None'}</strong></p>`;
 const delta31=fiProgress(t)-microProgress(t);
 const explanation=shipped?'Shipment sets both phases to 100%. Missing records remain available for review.':t.toolStatus==='Packing'?'Packing credit uses the percentage of checked handoffs.':n?'Early handoffs are recorded. Packing contributes zero until the tool enters Packing.':'Packing credit begins when the tool enters Packing.';
 return `<h2>${esc(t.id)} · Overall progress · ${p.pct}%</h2>
 <div class="tasks159 report26">${line('FI handoff',p.handoff?100:0,5)}${line('FI testing',p.fi,p.weights.fi)}${line('Power down',p.down?100:0,5)}${line('Packing',p.packing,p.weights.packing)}${line('Shipped',shipped?100:0,5)}
 <p><b>Weighted total</b><strong>${p.total.toFixed(2)} → ${p.pct}%</strong></p></div>
 <p>${explanation} The total is rounded once. Lead/Admin and reminder badges carry no weight.</p>
 ${!shipped&&checklistIndex(t,t.microSchedule)>=0?`<p>FI testing · ${fiProgress(t)}% · Micro schedule · ${microProgress(t)}% · ${delta31===0?'On plan':Math.abs(delta31)+' percentage points '+(delta31>0?'ahead':'behind')}. The micro schedule measures checklist pace separately from the ship deadline.</p>`:''}
 <h3>Milestones</h3><div class="tasks159 report26">${group('done','Completed')}${group('active','In progress')}${group('pending','Remaining')}</div>
 <h3>Recorded handoffs · ${n} of ${keys.length}</h3>
 <div class="tasks159 report26">${keys.map(([key,name])=>`<p><b>${esc(name)}</b><strong>${t.shipping?.completed?.[key]?'✓ Recorded':'Not recorded'}</strong></p>`).join('')}</div>
 <p>Milestones show the furthest stage reached. Earlier stages can be marked complete even when a date is missing.</p>`
}
document.addEventListener('click',e=>{
 const el=e.target.closest?.('[data-progress26]');if(!el)return;
 e.preventDefault();e.stopImmediatePropagation();
 const t=state.tools.find(x=>String(x.id)===el.dataset.progress26);
 if(t)modal(progressDetails26(t));
},true);


function milestones26(t,p){
 const r=lifecycle11(t);
 // Derive a continuous prefix for display only. Keep missing records visible in review11.
 const status=toolRecordStatus(t),keys=shippingKeys(t);
 const packed=keys.length>0&&keys.every(([key])=>!!t.shipping?.completed?.[key]);
 const completed=r.done?5:packed&&status==='Packing'?4:
  r.power||status==='Packing'||status==='Powered Down'?3:
  p.fi===100?2:r.start||status==='FI'||p.fi>0?1:0;
 const active=status==='Packing'?3:status==='FI'?(completed===2?2:1):-1;
 return ['FI HANDOFF','FI TESTING','POWER DOWN','PACKING','SHIPPED'].map((name,i)=>{
  const done=i<completed,current=!done&&i===active;
  return {name,state:done?'done':current?'active':'pending'}
 })
}
function progress14(t){
 const p=overallToolProgress(t),pct=p.pct;
 const markers=milestones26(t,p).map(({name,state})=>{
  const done=state==='done',current=state==='active';
  return `<span${current?' aria-current="step"':''} data-complete="${done}" title="${name} · ${done?'COMPLETE':current?'IN PROGRESS':'NOT CONFIRMED'}"><i class="stage42" aria-hidden="true">${done?'<svg viewBox="0 0 24 24" focusable="false"><path d="M3 12L9 18L21 5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>':''}</i>${name}</span>`
 }).join('');
 const early=t.toolStatus!=='Packing'&&fiSummaryStatus(t)!=='Shipped'&&shippingKeys(t).some(([k])=>t.shipping?.completed?.[k]);
 const summary='FI '+p.fi+'% · PACKING '+p.packing+'% · WEIGHTS 5 / '+p.weights.fi+' / 5 / '+p.weights.packing+' / 5'+(early?' · Early handoffs count when Packing begins':'');
 return `<div class="meter14" title="${esc(summary)}" style="--fill14:${pct}%${progressColor20(t)}"><div class="value14" role="progressbar" aria-label="Overall progress" aria-valuetext="${esc(pct+'% · '+summary)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">OVERALL PROGRESS · ${pct}%</div><div class="steps14">${markers}</div><button type="button" class="explain26" data-progress26="${esc(t.id)}" title="${esc(summary)} · View calculation and handoffs" aria-label="View progress calculation for ${esc(t.id)}"></button></div>`
}
function b1217Signal(t){
 const base=phaseSignal14(t);
 if(t.toolStatus==='FI'&&!['off','purple','red'].includes(base.tone)){const a=risk44(t);if(a.level)return {tone:a.level===3?'red':'yellow',text:level44(a.level),reason:a.title}}
 if(t.toolStatus!=='FI'||base.tone==='off'||base.tone==='purple')return base;
 if(base.tone==='red')return {...base,text:openToolNcs(t).some(n=>/^escalated$/i.test(n.state||n.status))?'ESCALATION':'CRITICAL'};
 const plan=shippingPlanDate(t.shipDate);
 if(plan&&plan<today())return {tone:'red',text:'BEHIND SCHEDULE',reason:'Scheduled ship date passed.'};
 if(base.tone==='yellow')return base;
 const check=toolShipOutlook(t),o=outlook159(t);
 if(!plan||!t.currentChecklist||check.level==='risk'||o.shipDate14&&o.shipDate14>plan||o.ship==='TBD'||actualCycleDays(t)>(cycleAverageDays(t)||25))
  return {tone:'yellow',text:'ATTENTION',reason:!plan?'Ship date missing':o.assessment};
 if(check.label==='AHEAD OF SHIP PLAN'&&o.shipDate14<plan)return {tone:'cyan',text:'AHEAD OF SCHEDULE',reason:o.assessment};
 return base
}
function phaseSignal14(t){
  const phase=String(t.toolStatus||'').toLowerCase();
  if(phase==='shipped'||(phase==='archived'&&fiSummaryStatus(t)==='Shipped'))return {tone:'purple',text:'SHIPPED',reason:'Shipment is recorded.'};
  if(phase==='archived')return {tone:'unknown',text:'ARCHIVED',reason:'The tool is archived.'};

  const ncs=openToolNcs(t);
  const critical=ncs.find(isCriticalToolNc);
  const selected=critical||ncs[0];
  const age=selected?ncActiveDays(selected):0;
  const escalationDays=selected&&selected.escalatedOn?ncActiveDays(selected,selected.escalatedOn):0;
  const condition=critical?(critical.blocking?'BLOCKING FI':'ESCALATED / CRITICAL'):'OPEN';
  const issue=selected?[`${toolNcLabel(selected)} · ${condition}`,age?`NC DAY ${age}`:'',escalationDays&&critical?`ESCALATION DAY ${escalationDays}`:'',selected.description].filter(Boolean).join(' · '):'';
  const ncAction=selected?(selected.poa||`Review the plan of action for ${toolNcLabel(selected)}.`):'';
  if(phase==='packing'){
    const complete=shippingProgress(t)===100;
    const handoff=complete?'All packing handoffs complete.':`Next handoff: ${shippingStep(t)}.`;
    return {tone:'blue',text:'PACKING',reason:[handoff,issue].filter(Boolean).join(' '),
      action:ncAction||(complete?'Confirm shipment.':'')};
  }
  const down=fi200Started(t);
  if(down)return {tone:'off',text:'POWERED OFF (PREPACK)',reason:['Powered down for prepack.',issue].filter(Boolean).join(' '),
    action:ncAction||'Confirm the first packing handoff.'};
  if(critical)return {tone:'red',text:'CRITICAL',reason:issue,action:ncAction};
  if(phase==='engineering')return {tone:'yellow',text:'ENGINEERING',reason:['Tool is in Engineering.',issue].filter(Boolean).join(' '),
    action:ncAction||'Confirm the next step with Engineering.'};
  if(ncs.length)return {tone:'yellow',text:'ATTENTION',reason:issue,action:ncAction};
  if(phase==='fi')return {tone:'green',text:'PROGRESSING',reason:t.currentChecklist?`FI TESTING · ${checklistLabel(t,t.currentChecklist)} · NO OPEN NCS`:'Current FI checklist is missing.'};
  return {tone:'unknown',text:'NOT IN FI',reason:'The tool is outside FI testing.'};
}

function countdownOutlook(t){
  const outlook=toolShipOutlook(t);
  if(fiSummaryStatus(t)!=='Waiting'||toolRecordStatus(t)==='Archived')return outlook;
  const plan=packingWindow(t);
  if(!plan)return {...outlook,label:'FI HANDOFF REQUIRED',reason:'Cannot ship until handed to FI. Set the ship date.'};
  const target=cycleAverageDays(t)||25;
  const due=addDays(plan.start,-target);
  const late=due<plan.today;
  return {...outlook,level:late?'risk':outlook.level,
    label:late?'FI HANDOFF OVERDUE':+due===+plan.today?'FI HANDOFF DUE TODAY':'FI HANDOFF REQUIRED',
    reason:(late?'FI handoff was due ':'Hand off to FI by ')+fmtDate(isoDate(due))+' · '+target+' days in FI'};
}
function toolShipOutlook(t){
  const window=packingWindow(t);
  const base=window?shipCountdown(t):{big:'NO SHIP DATE',small:''};
  const result=(level,label,reason)=>({level,label,reason,
    headline:base.big.replace('SHIPS TODAY','DUE TODAY').replace('SHIPS TOMORROW','DUE TOMORROW'),date:base.small});
  if(t.toolStatus==='Shipped'||(t.toolStatus==='Archived'&&fiSummaryStatus(t)==='Shipped')){
    const actual=confirmedShipDate(t);
    const timing=actual&&window?(actual<t.shipDate?'Shipped early.':actual===t.shipDate?'Shipped on the committed date.':'Shipped after the committed date.'):'';
    return {...result('shipped','SHIPMENT RECORDED',timing||(!actual?'Actual ship date not recorded.':'Committed ship date not recorded.')),
      headline:'SHIPPED',date:shipDayDate(actual)};
  }
  if(!window)return result('unknown','FORECAST UNCONFIRMED','Record the committed ship date.');
  const packing=t.toolStatus==='Packing';
  const remaining=packing?shippingKeys(t).filter(([key])=>!t.shipping?.completed?.[key]).length:0;
  if(window.today>window.ship)return result('risk','OVERDUE',packing&&!remaining?'Packing complete · confirm shipment.':'Shipment has not been recorded.');
  const critical=openToolNcs(t).find(isCriticalToolNc);
  if(critical){const remaining=Math.round((window.start-window.today)/86400000);return result('risk','AT RISK',`${toolNcLabel(critical)} needs resolution. ${packing?'Confirm next handoff.':remaining<0?'Power-off deadline missed.':remaining===0?'Power-off due today.':remaining+' days to power off.'}`);}
  const stage=Number(String(t.currentChecklist||'').trim().match(/^[a-z0-9]+_(\d{3})(?:_|$)/i)?.[1]||0);
  const missed190=!packing&&!fi200Started(t)&&window.today>=addDays(window.ship,-5)&&stage<190;
  const packingDue=!packing&&window.today>=window.start
    ? `Packing ${+window.today===+window.start?'needs to start today':'start deadline missed'} · ${window.days} days needed.`
    : '';
  if(missed190||packingDue){
    const milestone=missed190?(stage?'FI 190 milestone missed.':'FI 190 milestone not confirmed.'):'';
    return result('risk','AT RISK',[milestone,packingDue].filter(Boolean).join(' '));
  }
  const dates=window.plan.dates;
  const pending=pendingShippingHandoffs(t,dates);
  const lateHandoff=pending.find(([key])=>dates[key]&&dates[key]<today());
  const manualLate=dates.plannedPowerDown>isoDate(window.standard);
  const sequence=[dates.plannedPowerDown,dates.cables,dates.subsystems,...(requiresMST(t)?[dates.mat]:[]),dates.is];
  const badSequence=sequence.some((date,index)=>index>0&&date<sequence[index-1])||dates.accessories<dates.plannedPowerDown||dates.accessories>dates.subsystems;
  if(packing){
    if(!remaining)return result('ready','ON TRACK','Packing complete · confirm shipment.');
    if(badSequence)return result('risk','AT RISK','Shipping plan dates conflict · review handoff order.');
    if(lateHandoff)return result('risk','AT RISK',`${lateHandoff[1]} handoff overdue (${fmtDate(dates[lateHandoff[0]])}).`);
    if(+window.today===+window.ship)return result('risk','AT RISK',`${remaining} packing handoff${remaining===1?'':'s'} due today.`);
    const next=pending[0];
    return result('ready','ON TRACK',`Next handoff: ${next[1]} · ${fmtDate(dates[next[0]])}.`);
  }
  if(badSequence||manualLate)return result('risk','AT RISK',badSequence?'Shipping plan dates conflict · review handoff order.':`Power-off plan allows fewer than ${window.days} packing days.`);
  if(fi200Started(t))return result('unknown','FORECAST UNCONFIRMED',`Confirm packing start by ${fmtDate(isoDate(window.start))}.`);
  const forecast=estimateFiCompletion(t).date;
  if(!forecast)return result('unknown','FORECAST UNCONFIRMED','FI finish estimate unavailable.');
  if(dateOnly(forecast)>window.start)return result('risk','AT RISK',`Estimated FI finish ${fmtDate(forecast)} is after packing start ${fmtDate(isoDate(window.start))}.`);
  const buffer=Math.round((window.start-dateOnly(forecast))/86400000);
  return result('ready',buffer>=3?'AHEAD OF SHIP PLAN':'ON TRACK',`FI estimate ${fmtDate(forecast)} · ${buffer} day${buffer===1?'':'s'} buffer.`);
}
// V15.0.45 straight-sided master: precise optical-band bounds. Keep the
// status lettering in its own SVG layer so it is visible regardless of pulse mode.
function towerLabelGeometry(message,band){
 const label=String(message||'').replace(/\s+/g,' ').trim().toUpperCase();
 const maxWidth=band?548:590;
 return {label,x:512,y:band?band[0]+band[1]/2:1457,
   width:Math.max(1,Math.min(maxWidth,Array.from(label).length*61)),fontSize:band?106:88};
}
let cc146TowerInstance=0;
const cc146InitialColors=(()=>{try{return JSON.parse(localStorage.getItem('b7.signalLighting.v1338')||'{}')?.colors||{}}catch(e){return {}}})();
function b1224Tower(t,compact=false,fitHeight=false,preview=null){
 const sig=preview?.signal||b1217Signal(t),tone=['red','yellow','green','cyan','blue','purple','off'].includes(sig.tone)?sig.tone:'unknown';
 const bands={red:[137,150],yellow:[324,149],green:[508,148],cyan:[692,148],blue:[876,149],purple:[1061,149],unknown:[1246,147]};
 const color=preview?.color||(window.B7LightingSettings?window.B7LightingSettings.colorForTone(tone):(/^#[0-9a-f]{6}$/i.test(cc146InitialColors[tone]||'')?cc146InitialColors[tone]:null))||towerCustomColor(tone,'lampColor'),band=bands[tone],key='cc146-tower-'+(++cc146TowerInstance);
 const {label,y}=towerLabelGeometry(towerDisplayMessage(sig),band);
 const statusLensHeight=(band?.[1]||150)-14;
 const statusLensTop=74-statusLensHeight/2;
 const statusGlyphs=`x="512" y="74" text-anchor="middle" dominant-baseline="central"
   font-family="Arial Narrow,Arial,sans-serif" font-weight="900" font-size="106"
   textLength="${Math.min(548,Array.from(label).length*88)}" lengthAdjust="spacingAndGlyphs"`;
 const alias=String(t.alias||'').trim()||String(t.id||'').trim();
 const aliasText=alias.toUpperCase();
 const rank=priorityBadgeInfo(t).rank;
 const priority=Number.isSafeInteger(rank)&&rank>0?`#${rank}`:'';
 const priorityWidth=Math.max(138,Math.min(214,priority.length*54));
 const dividerX=273+priorityWidth+18;
 // The glass spans x=242..782. Fit the alias inside it independent of character count.
 const aliasLeft=priority?dividerX+22:264,aliasRight=760;
 const capPriority=`${priority?`<text class="tower-alias-lit-text" x="${273+priorityWidth/2}" y="74" text-anchor="middle" dominant-baseline="central"
   font-family="Arial Narrow,Arial,sans-serif" font-weight="900" font-size="80" fill="#fafafa"
   textLength="${priorityWidth}" lengthAdjust="spacingAndGlyphs">${priority}</text>
   <line x1="${dividerX}" x2="${dividerX}" y1="49" y2="99" stroke="#dadada" stroke-opacity=".6" stroke-width="2"/>`:''}`;
 const recessedDisplay=(text,slot,offset=0,lit=false)=>text?`<g class="tower-alias-display" data-slot="${slot}" transform="translate(0 ${offset})">
   <defs>
     <linearGradient id="${key}-${slot}-bevel" x2="0%" y2="100%">
       <stop offset="0" stop-color="${!lit?'#444444':'#383c42'}"/>
       <stop offset=".45" stop-color="${!lit?'#999999':'#777d81'}"/>
       <stop offset="1" stop-color="${!lit?'#eeeeee':'#d6d9db'}"/>
     </linearGradient>
     <linearGradient id="${key}-${slot}-glass" x2="0%" y2="100%">
       <stop offset="0" stop-color="${!lit?'#030303':'#070d14'}"/>
       <stop offset=".46" stop-color="${!lit?'#242424':'#182e3d'}"/>
       <stop offset=".52" stop-color="${!lit?'#171717':'#132836'}"/>
       <stop offset="1" stop-color="${!lit?'#020202':'#080f18'}"/>
     </linearGradient>
   </defs>
   <rect x="${lit?207:233}" y="${lit?statusLensTop-4:27}" width="${lit?610:558}" height="${lit?statusLensHeight+8:93}" rx="${lit?19:24}" fill="url(#${key}-${slot}-bevel)" stroke="${!lit?'#414141':'#3c3f42'}" stroke-width="2"/>
   <rect x="${lit?213:242}" y="${lit?statusLensTop:35}" width="${lit?598:540}" height="${lit?statusLensHeight:77}" rx="${lit?15:17}" fill="url(#${key}-${slot}-glass)" stroke="${!lit?'#080808':'#070b10'}" stroke-width="3"/>
   ${lit?`<g clip-path="url(#${key}-status-lens)">
     <g class="tower-status-illumination" data-lamp="${tone}">
       <rect x="213" y="${statusLensTop}" width="598" height="${statusLensHeight}" fill="url(#${key}-status-light)" />
     </g>
     <text class="tower-status-lettering" ${statusGlyphs} fill="#f3fbff">${esc(text)}</text>
   </g>`:`<text class="tower-alias-lit-text" x="${slot==='alias'?(aliasLeft+aliasRight)/2:512}" y="74" text-anchor="middle" dominant-baseline="central"
     font-family="Arial Narrow,Arial,sans-serif" font-weight="900" font-size="${70}" fill="#f0fcff"
     ${!lit?`textLength="${slot==='alias'?aliasRight-aliasLeft:476}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(text)}</text>${slot==='alias'?capPriority:''}`}
 </g>`:'';

 const capLabel=recessedDisplay(aliasText,'alias');
 const statusDisplay=band?recessedDisplay(label,'status',y-74,true):recessedDisplay(label,'power',y-74);
 return `<div class="b1224-tower b1229-tower ${compact?'b1224-tower-compact':''} b1224-tower-${tone}" role="img" aria-label="Tool ${esc(t.id)}${alias&&alias!==t.id?`, alias ${esc(alias)}`:''}${priority?', priority '+rank:''} status: ${esc(label)}" title="${alias?esc(alias)+' · ':''}${esc(label)} · ${esc(sig.reason)}"><svg class="cc-tower-art cc32-version-b" viewBox="181 0 662 1536" preserveAspectRatio="${compact||fitHeight?'none':'xMidYMid meet'}" aria-hidden="true" focusable="false"><defs>${band?`
   <clipPath id="${key}-status-lens" clipPathUnits="userSpaceOnUse"><rect x="213" y="${statusLensTop}" width="598" height="${statusLensHeight}" rx="15"/></clipPath>
   <radialGradient id="${key}-status-light" cx="50%" cy="50%" r="72%">
     <stop stop-color="${color}"/>
     <stop offset=".65" stop-color="${color}"/>
     <stop offset="1" stop-color="${color}" stop-opacity=".88"/>
   </radialGradient>
`:''}</defs>
   <image href="assets/signal-towers/straight-sided-v141.png?v=150045" width="1024" height="1536"/>${capLabel}${statusDisplay}</svg></div>`;
}

// Read-only lighting preview bridge: no tool-state writes or shared sync.
window.B7TowerPreview={
  definitions:()=>Object.fromEntries(Object.entries(TOWER_STYLES).map(([key,value])=>[key,[...value]])),
  signal:b1217Signal,
  defaultColor:tone=>towerCustomColor(tone,'lampColor'),
  currentTool(){const picker=document.querySelector('.daily-workspace-picker');const card=[...document.querySelectorAll('.daily-workspace-content>[data-daily]')].find(c=>c.dataset.daily===picker?.value);if(!card)return null;try{return dailyVisualDraft(card)}catch(e){return state.tools.find(t=>t.id===card.dataset.daily)||null}},
  render:preview155
};
function b1217CompactCard(t,{showUpdate=true,hybrid=false}={}){
  // V13.0.12: true compact Universal Tool mini-card: tower, image, badges and identity fields.
  const p=priorityBadgeInfo(t),signal=b1217Signal(t),img=individualToolPhoto(t)||familyImage(t);
  const fieldKeys=['utid','toolType','model','customer','salesOrder','driver','quarter','shipDate'];
  const fields=[['UTID',t.id],['TOOL TYPE',t.codename],['MODEL',t.model],['CUSTOMER',t.customer],['SALES ORDER',t.salesOrder||'—'],['DRIVER',t.driver||'—'],['QUARTER',t.quarter],['SHIP DATE',t.shipDate?fmtDate(t.shipDate):'NOT RECORDED']];
  return `<article class="b139-mini-card b1312-mini-card banner156 b1223-${signal.tone}" ${hybrid&&!showUpdate?'inert':''} data-photo-open-tool="${esc(t.id)}" title="${esc(t.id)} — ${esc(towerDisplayMessage(signal))}">
    <section class="instruments23 mini34" aria-label="System Intelligence">
     <div class="title23"><b>SYSTEM INTELLIGENCE</b></div>
     ${horizontalSignal(t,null,'single')}
     ${progress14(t)}
    </section>
    <div class="cc62-mini-content">
    <div class="b1312-mini-media" ${showUpdate?edit13("tool",t.id,"tool information"):""}><div class="b139-mini-photo"><img src="${esc(img)}" alt="${esc(t.codename||'Tool')}"></div></div>
    <div class="b139-mini-info">${fields.map(([label,value],index)=>`<div class="compact-tool-badge" title="${esc(label)} — ${esc(value||'—')}"><span>${esc(customBadgeLabel(fieldKeys[index],label))}</span><strong>${esc(String(value||'—'))}</strong></div>`).join('')}</div>
    ${processStatusRow(t,true,showUpdate)}
    </div>
  </article>`;
}
function hybridPresentationView(){
  const q=summaryViewQuarter(),a=summaryTools(q),sh=a.filter(t=>fiSummaryStatus(t)==='Shipped').length,left=a.length-sh,qt=quarterTimeProgress(q);
  const cards=carouselTools(),n=cards.length,idx=n?((liveIndex%n)+n)%n:0;
  const visibleCount=Math.min(5,n);
  const firstOffset=-Math.floor((visibleCount-1)/2);
  const positions=Array.from({length:visibleCount},(_,i)=>{
    const offset=firstOffset+i;
    return {tool:cards[(idx+offset+n)%n],offset};
  });
  return `<section class="b1217-hybrid cc81-hybrid cc84-presentation-overview">
    ${presentationQuarterOverview(q,a,sh,left,qt)}
    <div class="b1217-carousel">${positions.length?positions.map(({tool,offset})=>`<div class="b1217-carousel-slot ${offset===0?'active':'side'}" data-carousel-offset="${offset}" ${offset!==0?`tabindex="0" role="button" aria-label="Select ${esc(tool.id)}"`:''}>${b1217CompactCard(tool,{hybrid:true,showUpdate:offset===0})}</div>`).join(''):'<p>NO TOOLS AVAILABLE</p>'}</div>
    <nav class="b1217-hybrid-nav presentation-inline-nav quarter-summary-switchbar" aria-label="Hybrid presentation controls"><button class="presentation-nav-cell" data-carousel="prev">◀ PREVIOUS</button><button class="presentation-nav-cell" data-carousel="${livePaused?'play':'pause'}">${livePaused?'PLAY':'PAUSE'} ROTATION</button><button class="presentation-nav-cell" data-carousel="next">NEXT ▶</button><span class="presentation-nav-cell presentation-nav-count">${n?idx+1:0} / ${n}</span><button class="presentation-nav-cell" data-presentation-view="live">TOOL CARD</button><button class="presentation-nav-cell" data-presentation-view="summary">QUARTER SUMMARY</button><button class="presentation-nav-cell" data-presentation-view="hybrid" aria-current="page">HYBRID MODE</button><button class="presentation-nav-cell" type="button" data-presentation-exit="1">EXIT PRESENTATION</button></nav>
  </section>`;
}


/* Neighboring Hybrid cards select the carousel; center card retains tool editing. */
document.addEventListener('click',e=>{if(route.sub!=='hybrid')return;const slot=e.target.closest('.b1217-carousel-slot.side');if(!slot)return;e.preventDefault();e.stopImmediatePropagation();const n=carouselTools().length;if(n){liveIndex=(liveIndex+Number(slot.dataset.carouselOffset)+n)%n;render();}},true);
document.addEventListener('keydown',e=>{if(route.sub!=='hybrid'||!document.body.classList.contains('presentation-mode')||e.target.closest('input,textarea,select'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const n=carouselTools().length;if(n){liveIndex=(liveIndex+(e.key==='ArrowLeft'?-1:1)+n)%n;render();}}else if(e.key==='Enter'&&e.target.matches('.b1217-carousel-slot.side'))e.target.click();});

/* V14.0.14 — Read-only Intelligence Center prototype. Does not alter shared records. */
let brainMode='auto',brainUtid='',brainCandidate='',brainScenario='swap',brainAdvance=0;
function brainFleet(){return nonArchivedTools().filter(t=>t.id&&t.toolStatus!=='Shipped'&&t.toolStatus!=='Archived')}
function brainDateDays(a,b){if(!a||!b)return null;let x=dateOnly(a),y=dateOnly(b);return x&&y?Math.round((y-x)/86400000):null}
function brainEvidence(t){
 let target=forecastTargetCode(t),next=calculatedForecastDate(t,target),explicit=t.nextForecastDate||'',ship=t.shipDate||'',micro=t.microComplete||'',remaining=Math.max(0,routeFor(t).length-1-checklistIndex(t,t.currentChecklist));
 // Next checklist forecasts are not equivalent to completed FI or ship readiness.
 return {next,explicit,ship,micro,remaining,shipDays:engineDaysToShip(t),type:String(t.codename||t.family||'').trim().toLowerCase(),known:!!ship};
}
function brainToolLabel(t){return `${esc(t.id)} · ${esc(t.codename||'—')} ${esc(t.model||'')}`}
function brainOptions(){return nonArchivedTools().map(t=>`<option value="${esc(t.id)}" ${brainUtid===t.id?'selected':''}>${brainToolLabel(t)}</option>`).join('')}
function brainRisk(t){const outlook=toolShipOutlook(t);return outlook.label+' · '+outlook.reason}
function brainCandidates(t){let typ=brainEvidence(t).type;return brainFleet().filter(x=>x.id!==t.id&&brainEvidence(x).type===typ)}
function brainFindings(){return brainFleet().map(deriveToolState).sort(compareIntelligenceTools).map(x=>x.tool)}
function brainPanel(title,inner){return `<section class="panel brain-panel"><h2>${title}</h2>${inner}</section>`}
function intelligenceNotices(){
  const engine=commandCenterEngine(),close=quarterCloseBrain();
  const dates=quarterTimeProgress(state.quarter);
  const leads=(state.actions||[]).filter(a=>!/^complete[d]?$/i.test(a.status||''))
    .map(a=>({text:[a.tool,a.text,a.owner&&('Owner: '+a.owner)].filter(Boolean).join(' · '),critical:/critical/i.test(a.severity||'')}));
  const system=[...engine.critical,...engine.attention,...engine.onTrack].map(x=>({
    text:[x.tool.id,...x.reasons].filter(Boolean).join(' · '),
    critical:x.severity==='critical'}));
  const brain=[
    ...(close.msg?[{text:close.msg,critical:close.level==='critical'}]:[]),
    {text:`${state.quarter} · ${dates.text} · ${engine.workload.length} active tools`},
    {text:`${engine.critical.length} critical · ${engine.attention.length} need attention · ${engine.onTrack.length} on track`},
    ...(window.B7ActivityState?.message?[{text:window.B7ActivityState.message}]:[])
  ];
  const notices=[['LEADS ALERT STATUS',leads,'No open leads alerts.',8],
    ['SYSTEM STATUS',system,'No active systems to report.',11],
    ['COMMAND CENTER STATUS',brain,'No current Command Center notices.',14]];
  return `<section class="intelligence-notices" aria-label="Live Intelligence status bars">${notices.map(([title,entries,empty,seconds])=>{
    const pinned=entries.filter(entry=>entry.critical);
    const rotating=entries.filter(entry=>!entry.critical);
    return `<section class="intel-notice"><h2>${title}</h2>
      <div class="intel-notice-message"><strong ${rotating.length>1&&!pinned.length?`data-intel-rotation="${seconds}"`:''}>${esc(pinned[0]?.text||rotating[0]?.text||empty)}</strong></div>
      ${entries.length?`<details><summary>All notices (${entries.length})</summary><ul>${[...pinned,...rotating].map(entry=>`<li data-intel-message data-critical="${entry.critical?'true':'false'}">${entry.critical?'<b>CRITICAL · </b>':''}${esc(entry.text)}</li>`).join('')}</ul></details>`:''}
    </section>`;
  }).join('')}</section>`;
}
setInterval(()=>{
  if(route.center!=='intelligence'||route.sub!=='home')return;
  for(const bar of document.querySelectorAll('[data-intel-rotation]')){
    const entries=bar.closest('.intel-notice').querySelectorAll('[data-intel-message]');
    const index=Math.floor(Date.now()/1000/Number(bar.dataset.intelRotation))%entries.length;
    const text=entries[index]?.textContent;
    if(text&&text!==bar.textContent)bar.textContent=text;
  }
},1000);
function brainCenterView(){
 let fleet=brainFleet(),tool=nonArchivedTools().find(t=>t.id===brainUtid),cands=tool?brainCandidates(tool):[],candidate=cands.find(t=>t.id===brainCandidate),risk=brainFindings(),urgent=risk.filter(t=>(engineDaysToShip(t)??999)<=3),unverified=fleet.filter(t=>!t.shipDate||!t.fiHandoffDate).length;
 let header=`<div class="brain-heading"><div><h1>◈ COMMAND CENTER BRAIN</h1><p>INTELLIGENCE CENTER · OPERATIONAL FORECASTING & DECISION SUPPORT</p></div><span class="brain-readonly">V${VERSION} · LIVE ANALYSIS · NO AUTOMATIC RECORD CHANGES</span></div><div class="brain-mode"><b>INTELLIGENCE CONTROL</b><button type="button" data-brain-mode="auto" class="${brainMode==='auto'?'active':''}">COMMAND CENTER · FULL AUTO</button><button type="button" data-brain-mode="manual" class="${brainMode==='manual'?'active':''}">FI LEADS / MANAGERS</button></div>`;
 if(route.sub==='home'){
 let findings=risk.map(t=>{let analysis=connectedBrainAnalysis(t);return `<div class="brain-result"><div><b>${brainToolLabel(t)}</b><small>${analysis.progress.pct}% OVERALL · ${esc(analysis.messages.join(' · '))}</small><small>NEXT: ${esc(analysis.next)} · FI COMPLETION: ${analysis.forecast?esc(fmtDate(analysis.forecast)):'PENDING'}</small></div><button type="button" class="btn" data-brain-investigate="${esc(t.id)}">INVESTIGATE</button></div>`}).join('');
 return header+intelligenceNotices()+`<div class="brain-kpis"><div><small>ACTIVE TOOLS</small><strong>${fleet.length}</strong></div><div><small>SHIP DATE NEAR / PASSED</small><strong>${urgent.length}</strong></div><div><small>MISSING CORE DATA</small><strong>${unverified}</strong></div><div><small>TOOLS WITH SAME-TYPE OPTIONS</small><strong>${fleet.filter(t=>brainCandidates(t).length).length}</strong></div></div>`+modernFleetIntelligence()+brainPanel('ACTIVE FLEET',`<div class="intelligence-fleet">${operationalFleetTools().map(t=>toolPhotoIcon(t)).join('')||'<p>No tools in the active fleet.</p>'}</div>`)+operationalFocus()+brainPanel('AUTOMATIC MONITORING · LIVE TOOL RECORDS',`<p class="helper">These are review indicators based on existing dates and tool types—not validated shipping-delay predictions. Same-type matches are potential candidates, not approved swaps.</p>${findings||'<p>No active tools.</p>'}`)+brainPanel('INTELLIGENCE CAPABILITIES',`<div class="brain-tiles"><button data-brain-open="swap">⇄ TOOL SWAP ANALYZER</button><button data-brain-open="forecast">◷ FI MILESTONE FORECASTING</button><button data-brain-open="scenario">◇ WHAT-IF SIMULATIONS</button><button data-brain-open="history">▤ FORECAST HISTORY</button></div>`);
 }
 let chosen=tool||null;
 let selector=`<div class="brain-form"><label>SELECT TOOL / UTID</label><select id="brain-utid"><option value="">— SELECT UTID —</option>${brainOptions()}</select><p class="helper">Uses actual tools loaded in this Command Center. A same-type match does not guarantee a viable shipping swap.</p></div>`;
 if(route.sub==='swap'){
 let candidatesHtml=chosen?(cands.length?cands.map(c=>{let e=brainEvidence(c),selected=brainCandidate===c.id;return `<button type="button" class="brain-candidate ${selected?'selected':''}" data-brain-candidate="${esc(c.id)}"><b>${brainToolLabel(c)}</b><span>SHIP ${esc(fmtDate(c.shipDate))} · STATUS ${esc(c.toolStatus||'—')}</span><small>MODEL DIFFERENCE ALLOWED · READINESS UNVERIFIED</small></button>`}).join(''):`<div class="brain-empty">NO SAME-TYPE CANDIDATES FOUND. The search ends here; no swap is currently identified.</div>`):'<div class="brain-empty">Select the UTID of the tool at risk to search for same-type candidates.</div>';
 let compare=candidate?`<div class="brain-compare"><h3>PROS & CONS · ${esc(candidate.id)}</h3><div class="brain-dual"><div><b>TOOL AT RISK</b><p>${brainToolLabel(chosen)}</p><small>SHIP ${esc(fmtDate(chosen.shipDate))}</small><small>CUSTOMER ${esc(chosen.customer||'—')}</small><small>SALES ORDER ${esc(chosen.salesOrder||'—')}</small></div><div><b>CANDIDATE</b><p>${brainToolLabel(candidate)}</p><small>SHIP ${esc(fmtDate(candidate.shipDate))}</small><small>CUSTOMER ${esc(candidate.customer||'—')}</small><small>SALES ORDER ${esc(candidate.salesOrder||'—')}</small></div></div><div class="brain-pros"><div><b>✓ POTENTIAL ADVANTAGES</b><p>Same tool type · Different model permitted · Candidate available for evaluation</p></div><div><b>! OPEN RISKS</b><p>FI completion, power-down, packing, customer/order restrictions, both shipping commitments, and model assignment changes are not yet verified.</p></div></div><h3>BEFORE / AFTER · ASSIGNMENT SWAP PREVIEW</h3><table class="data-table"><thead><tr><th>FIELD</th><th>${esc(chosen.id)} CURRENT</th><th>${esc(chosen.id)} PROPOSED</th><th>${esc(candidate.id)} CURRENT</th><th>${esc(candidate.id)} PROPOSED</th></tr></thead><tbody>${[['MODEL','model'],['CUSTOMER','customer'],['SALES ORDER','salesOrder']].map(([label,k])=>`<tr><td>${label}</td><td>${esc(chosen[k]||'—')}</td><td>${esc(candidate[k]||'—')}</td><td>${esc(candidate[k]||'—')}</td><td>${esc(chosen[k]||'—')}</td></tr>`).join('')}<tr><td>SHIP DATE</td><td>${esc(fmtDate(chosen.shipDate))}</td><td>UNCHANGED / VERIFY</td><td>${esc(fmtDate(candidate.shipDate))}</td><td>UNCHANGED / VERIFY</td></tr></tbody></table><div class="brain-empty">PREVIEW ONLY. UTIDs and physical tool history stay attached to their tools. Production execution requires agreed field rules, validation, approvals, coordinated two-record updates and recovery. No Execute button is enabled in this build.</div></div>`:'';
 return header+brainPanel('STEP 1 · SELECT AT-RISK TOOL',selector+(chosen?`<div class="brain-selected"><b>${brainToolLabel(chosen)}</b><span>SHIP ${esc(fmtDate(chosen.shipDate))} · ${esc(brainRisk(chosen))} · CURRENT CHECKLIST ${esc(chosen.currentChecklist||'—')}</span></div>`:''))+brainPanel(`STEP 2 · SAME-TYPE CANDIDATES (${cands.length})`,candidatesHtml)+ (compare?brainPanel('STEP 3 · COMPARE AND REVIEW',compare):'');
 }
 if(route.sub==='forecast')return header+selector+(chosen?connectedBrainDetail(chosen):'')+brainPanel('FI MILESTONE & SHIPPING FORECASTING',(chosen?`<div class="brain-selected"><b>${brainToolLabel(chosen)}</b><p>CURRENT CHECKLIST: ${esc(checklistLabel(chosen,chosen.currentChecklist))}</p><p>NEXT FORECAST TARGET: ${esc(forecastTargetLabel(chosen))}</p><p>EXISTING TARGET ESTIMATE: ${esc(fmtDate(calculatedForecastDate(chosen)))}</p><p>FI LEAD FORECAST FIELD: ${esc(fmtDate(chosen.nextForecastDate))}</p><p>MICRO TARGET COMPLETE: ${esc(fmtDate(chosen.microComplete))}</p><p>COMMITTED SHIP: ${esc(fmtDate(chosen.shipDate))}</p></div><div class="brain-empty">The existing checklist estimate is NOT a verified FI completion, power-down or earliest ship date. These require dependency durations, remaining-work validation and shipping preparation rules. The Brain estimate above uses only its stated cycle-target assumptions.</div>`:'<div class="brain-empty">Select a tool to inspect its existing milestone forecasts.</div>'));
 if(route.sub==='scenario')return header+brainPanel('WHAT-IF SCENARIO · READ-ONLY',selector+`<div class="brain-form"><label>PROPOSED EARLIER SHIP SLOT · DAYS</label><input type="range" min="0" max="21" value="${brainAdvance}" id="brain-advance"><strong>${brainAdvance} DAY(S) EARLIER</strong></div>${chosen?`<div class="brain-selected"><b>${brainToolLabel(chosen)}</b><p>ORIGINAL COMMITTED SHIP: ${esc(fmtDate(chosen.shipDate))}</p><p>PROPOSED SHIP: ${chosen.shipDate?esc(fmtDate(isoDate(addDays(dateOnly(chosen.shipDate),-brainAdvance)))):'SHIP DATE REQUIRED'}</p></div>`:''}<div class="brain-empty">SIMULATION ONLY. This is a proposed date shift, not a readiness forecast. No tool record, priority, ship date or customer assignment is changed.</div>`);
 return header+brainPanel('FORECAST HISTORY & DIAGNOSTICS',`<div class="brain-empty">Future capability: snapshot forecasts, compare actual milestone dates, record reasons for changes, and track approvals. This preview does not invent historical predictions or modify audit data.</div>`);
}
// Delegate Brain-only interactions without changing the existing Command Center handlers.
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-brain-mode],[data-brain-open],[data-brain-investigate],[data-brain-candidate]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(b.dataset.brainMode){brainMode=b.dataset.brainMode;render();return}
 if(b.dataset.brainOpen){brainMode='manual';go('intelligence',b.dataset.brainOpen);return}
 if(b.dataset.brainInvestigate){brainUtid=b.dataset.brainInvestigate;brainCandidate='';brainMode='manual';go('intelligence','forecast');return}
 if(b.dataset.brainCandidate){brainCandidate=b.dataset.brainCandidate;render();return}
},{capture:true});
document.addEventListener('change',e=>{
 if(e.target?.id==='brain-utid'){brainUtid=e.target.value;brainCandidate='';render()}
 if(e.target?.id==='brain-advance'){brainAdvance=Number(e.target.value)||0;render()}
});

function rotateBrainMessages(){document.querySelectorAll('.connected-brain[data-brain-entry]').forEach(el=>{const t=state.tools.find(t=>t.id===el.dataset.brainEntry);if(!t)return;const a=connectedBrainAnalysis(t),message=el.querySelector('.brain-card-message');if(message)message.textContent=a.messages[a.level==='critical'?0:statusRotationIndex%a.messages.length]})}
document.addEventListener('click',e=>{if(!e.target.closest('[data-brain-system]'))return;e.preventDefault();e.stopImmediatePropagation();modal('<h2>SYSTEM STATUS</h2><p>'+esc(window.B7ActivityState?.message||'LOCAL DATA')+'</p><p>'+esc(document.querySelector('#footerConnectionVisual')?.textContent||'See header for connection status')+'</p>')},true);
// V14.0.18: one read-only analysis used by cards and detailed intelligence.
function openToolNcs(t){
 return (Array.isArray(t.ncs)?t.ncs:[]).filter(n=>!['closed','complete','completed','resolved'].includes(String(n.state||n.status||'').trim().toLowerCase()));
}
function toolNcLabel(n){
 const id=n.number||n.ncNumber||n.id;
 const label=displayNcId(id);
 return label==='NC #—'?'an open NC':label;
}
function isCriticalToolNc(n){
 return n.blocking===true||[n.state,n.status,n.severity].some(value=>/^(escalated|critical)$/i.test(String(value||'').trim()));
}
function estimateFiCompletion(t){
 const r=routeFor(t),idx=checklistIndex(t,t.currentChecklist),avg=cycleAverageDays(t);
 if(t.currentChecklist===FI200)return {date:'',basis:'Final FI checklist reached; confirm actual completion in the tool record.'};
 if(openToolNcs(t).some(isCriticalToolNc)||t.toolStatus==='Engineering')return {date:'',basis:'Forecast pending: resolve the blocking issue or Engineering hold and confirm remaining duration.'};
 if(t.toolStatus==='FI'&&idx>=0&&avg>0&&r.length>1){
  const remaining=Math.max(1,Math.ceil(avg*(r.length-1-idx)/(r.length-1)));
  return {date:isoDate(addDays(dateOnly(today()),remaining)),basis:'Estimated from configured '+avg+'-day FI cycle target and remaining checklist fraction; calendar days, equal step durations.'};
 }
 return {date:'',basis:'Remaining FI work requires a cycle target and current checklist.'};
}
function connectedBrainAnalysis(t){
 const progress=overallToolProgress(t),d=deriveToolState(t),open=openToolNcs(t);
 const blockers=open.filter(n=>n.blocking),messages=[...d.reasons];
 const {date:forecast,basis}=estimateFiCompletion(t);
 const level=d.severity;
 const signal=b1217Signal(t);
 if(d.workload&&(signal.tone==='red'||signal.tone==='yellow')&&!messages.includes(signal.reason))messages.unshift(signal.reason);
 if(!messages.length)messages.push(progress.complete?'FI and packing complete':d.outlook.label+' · '+d.outlook.reason);
 return {progress,level,forecast,basis,messages,blockers,open,next:signal.action||nextStepLabel(t)||'Review remaining requirements',micro:microProgress(t)};
}
function liveOverallProgressCard(t){const o=overallToolProgress(t);return `<div class="connected-brain cc53-overall"><span class="cc-brain-head"><b>OVERALL PROGRESS</b></span><span class="cc54-well cc54-overall-body"><span class="cc-brain-track" role="progressbar" aria-label="Overall tool progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${o.pct}"><i style="width:${o.pct}%"></i></span><strong>${o.pct}%</strong></span></div>`;}
function connectedBrainCard(t,compact=false){const a=connectedBrainAnalysis(t),o=a.progress;const overall=`<span class="cc41-brain-overall"><b>OVERALL TOOL PROGRESS</b><strong>${o.pct}%</strong></span><span class="cc-brain-track" role="progressbar" aria-label="Overall tool progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${o.pct}"><i style="width:${o.pct}%"></i></span>`;if(compact)return `<button type="button" class="connected-brain cc54-brain ${esc(a.level)}" data-brain-entry="${esc(t.id)}" aria-label="Open Intelligence Center for ${esc(t.id)}"><span class="cc-brain-head"><b>COMMAND CENTER BRAIN</b></span><span class="cc54-well cc54-brain-body"><span class="cc54-chip" aria-hidden="true">▣</span><span><strong>${esc(a.messages[0])}</strong><span>${a.blockers.length?esc(a.blockers.length+' open blocking issue(s)'):'No open blocking issues'}</span><span>Next action: ${esc(a.next)}</span><span>Forecast FI completion: ${a.forecast?esc(fmtDate(a.forecast)):t.currentChecklist===FI200?'Final checklist reached':'Pending'}</span></span></span></button>`;return `<button type="button" class="connected-brain ${esc(a.level)}" data-brain-entry="${esc(t.id)}" aria-label="Open Intelligence Center for ${esc(t.id)}"><span class="cc-brain-head"><b>COMMAND CENTER BRAIN</b></span>${overall}<span class="brain-forecast">FORECAST FI COMPLETION · ${a.forecast?esc(fmtDate(a.forecast))+' · ESTIMATE':t.currentChecklist===FI200?'FINAL CHECKLIST REACHED':'PENDING'}</span><span class="brain-card-message">${esc(a.messages[0])}</span><span class="cc41-brain-blocker">${a.blockers.length?'BLOCKERS · '+a.blockers.length+' open blocking issue(s)':'BLOCKERS · None recorded'}</span><span class="brain-card-next">NEXT ACTION · ${esc(a.next)}</span><span class="cc41-brain-open">OPEN INTELLIGENCE CENTER →</span></button>`}

function connectedBrainDetail(t){const a=connectedBrainAnalysis(t),o=a.progress;return brainPanel('TOOL INTELLIGENCE · '+esc(t.id),`${connectedBrainCard(t)}<h3>PROGRESS EVIDENCE</h3><p>FI ${o.fi}% × ${o.weights.fi} · Packing / Shipping ${o.packing}% × ${o.weights.packing}. Handoff, power down and shipment each add 5 points. Total: ${o.pct}%.</p><p>Micro Schedule: ${a.micro}%. Schedule and blockers affect messages and forecasts; completed work is preserved.</p><h3>FORECAST BASIS</h3><p>${esc(a.basis)}</p><p>These are configured cycle estimates, not learned historical predictions. Missing requirements and issue durations can move completion. Shipping preparation is separate.</p><h3>FINDINGS</h3><ul>${a.messages.map(m=>`<li>${esc(m)}</li>`).join('')}</ul><p><b>RECOMMENDED NEXT ACTION:</b> ${esc(a.next)}</p><button type="button" class="btn" data-forecast-checklist="${esc(t.id)}">EDIT FI FORECAST TARGET</button><p><b>OPEN ISSUES:</b> ${a.open.length} · <b>BLOCKERS:</b> ${a.blockers.length}</p>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-brain-entry]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(dirty&&!confirm('Discard unsaved changes?'))return;dirty=false;brainUtid=b.dataset.brainEntry;brainCandidate='';brainMode=brainUtid?'manual':'auto';if(document.body.classList.contains('presentation-mode'))exitPresentation();go('intelligence',brainUtid?'forecast':'home')},true);
// Options Center. Per-tool records travel with the existing tool JSON.
function kitMode(){return route.center==='shipkit'||(route.center==='operations'&&mode==='edit'&&dailyWorkspaceSection==='shipkit')}
function trackerKey(){return kitMode()?'shipKitTracker':'optionsTracker'}
function trackerTitle(){return kitMode()?'SHIP KIT':'OPTIONS'}
function trackerEditor(){return route.center==='operations'&&mode==='edit'?document.querySelector('.editor-tracker:not([hidden])'):null}
function trackerTool(){const panel=trackerEditor();return panel?dailyVisualDraft(panel.trackerCard):state.tools.find(x=>x.id===route.toolId)}
function optSummary(t,kit=false){
 const data=kit?t.shipKitTracker:t.optionsTracker,rows=(data?.rows||[]).filter(x=>!x.skip);
 const n=rows.length,r=rows.filter(x=>x.received).length,q=rows.filter(x=>x.requested).length,v=rows.filter(x=>x.verified).length;
 const exempt=data?.none||(!n&&data?.rows?.length>0);
 const title=kit?'SHIP KIT':'OPTIONS';
 const missing=rows.reduce((sum,x)=>sum+(x.missing||0),0);
 const ordered=rows.reduce((sum,x)=>sum+(x.replacement?x.missing||0:0),0);
 const legacy=kit?t.indicatorStates?.shipKit==='Requested Ship Kit':t.indicatorStates?.options==='Requested Options';
 const label=exempt?title+' NOT REQUIRED':missing?title+' INCOMPLETE · '+missing+(ordered===missing?' ON ORDER':' MISSING'):n&&v===n?title+' COMPLETE':n&&r===n?title+' RECEIVED':r?title+' PARTIALLY RECEIVED':(n?q===n:data?.request||((!data||data.legacyRequested)&&legacy))?title+' REQUESTED':'NEED TO REQUEST '+title;
 return {n,r,q,v,missing,label,open:!exempt&&(!n||r<n||missing>0),exempt};
}
function optBadge(t,wide=true,kit=false){
 const s=optSummary(t,kit);
 return `<button type="button" class="c11-badge v10-badge b761-uniform-badge ${wide?'opt-wide':'half-tool-badge'}" data-stage11="${mark11(t,kit?'shipKit':'options')}" data-${kit?'kit':'opt'}-open="${esc(t.id)}" title="View ${kit?'ship kit':'options'} for ${esc(t.id)}">${badgeFace({state:(fiSummaryStatus(t)==='Shipped'&&!s.exempt&&!s.n&&!s.missing&&s.label.startsWith('NEED TO REQUEST')?'NO FINAL RECORD':s.label)+(s.n&&!s.missing?' · '+s.r+' OF '+s.n:'')},kit?'SHIP KIT ↗':'OPTIONS ↗')}</button>`;
}
const filters179={options:{q:'',filter:'all',search:''},shipkit:{q:'',filter:'all',search:''}};let optUI={q:'',filter:'all',search:''};
function optBtn(action,text,i=''){return `<button type="button" data-opt="${action}" data-idx="${i}">${text}</button>`}
function optName(t){return [t.alias,t.id,t.codename,t.customer].filter((x,i,a)=>x&&a.indexOf(x)===i).map(esc).join(' · ')}
function optBar(s){return `<div class="opt-meter"><i style="width:${s.n?100*s.r/s.n:0}%"></i><strong>${s.label}${s.n?' · '+s.r+' OF '+s.n+' RECEIVED':''}</strong></div>`}
function optView(){
 optUI=filters179[route.center];
 const t=state.tools.find(x=>x.id===route.toolId);
 if(t)return '<div class="opt-root">'+optDetail(t)+'</div>';
 const quarters=[...new Set([state.quarter,...state.tools.map(x=>x.quarter).filter(Boolean)])];
 if(!quarters.includes(optUI.q)&&optUI.q!=='*')optUI.q=state.quarter;
 return `<div class="opt-root"><div class="opt-line"><select id="opt-q" aria-label="Quarter">${[...quarters,'*'].map(q=>`<option value="${esc(q)}" ${q===optUI.q?'selected':''}>${q==='*'?'ALL QUARTERS':esc(q)}</option>`).join('')}</select>
 <input type="search" id="opt-search" aria-label="Search tools or options" placeholder="SEARCH TOOL, PART NUMBER OR DESCRIPTION" value="${esc(optUI.search)}">
 ${['all','outstanding','missing','completed','archive'].map(f=>`<button data-opt="filter" aria-pressed="${optUI.filter===f}" data-filter="${f}">${f}</button>`).join('')}</div>
 <div id="opt-list">${optList()}</div></div>`;
}
function optList(){
 const ranks=(state.config?.priorityBadgeSource==='commandCenter'?commandCenterPriorityRanks():leadPriorityRanks());
 const rank=t=>ranks.get(String(t.id))||99999;
 const list=state.tools.filter(t=>{
 const archived=['Shipped','Archived'].includes(toolRecordStatus(t)),s=optSummary(t,kitMode());
 return archived===(optUI.filter==='archive')&&(optUI.q==='*'||(t.quarter||state.quarter)===optUI.q)&&
 (optUI.filter!=='missing'||s.missing>0)&&(optUI.filter!=='outstanding'||s.open)&&(optUI.filter!=='completed'||s.exempt||s.n&&s.v===s.n)&&
 [t.id,t.alias,t.customer,t.codename,...(t[trackerKey()]?.rows||[]).flatMap(x=>[x.partNumber,x.name])].join(' ').toUpperCase().includes(optUI.search.toUpperCase().trim())
 }).sort((a,b)=>rank(a)-rank(b)||String(a.id).localeCompare(String(b.id)));
 const totals=list.reduce((a,t)=>{const s=optSummary(t,kitMode());return [a[0]+s.n,a[1]+s.q,a[2]+s.r,a[3]+s.n-s.r,a[4]+s.v]},[0,0,0,0,0]);
 if(!list.length)return '<p>NO MATCHING TOOLS</p>';return `<div class="opt-stats">${['TOOLS',trackerTitle(),'REQUESTED','RECEIVED','OUTSTANDING','VERIFIED'].map((x,i)=>`<div><b>${x}</b><strong>${[list.length,...totals][i]}</strong></div>`).join('')}</div>
 <p>COUNTS BY ITEM LINE · SELECT A TOOL TO UPDATE ITS CHECKLIST</p>`+list.map(t=>{
 const s=optSummary(t,kitMode()),d=t[trackerKey()];
 return `<article><h2>${optName(t)} · ${esc(t.quarter)}</h2><div class="opt-line">${optBar(s)}<button data-${kitMode()?"kit":"opt"}-open="${esc(t.id)}">VIEW / UPDATE ${trackerTitle()} →</button></div>
 ${d?.messages?.length?'<p>'+esc(d.messages[0].text)+'</p>':''}
 <details><summary>CHECKLIST · ${s.n-s.r} OUTSTANDING</summary>${optTable(d?.rows||[],true)}</details></article>`
 }).join('');
}
const optStages=['requested','received','verified'];
function partID(x){
 const p=String(x.partNumber||'').trim();
 return (p?'P:'+p:'D:'+String(x.name||'').trim().replace(/\s+/g,' ')).toUpperCase()
}
function parseParts(text){
 const rows=new Map();
 text.split(/\r?\n/).forEach((line,i)=>{
  if(!line.trim())return;
  const fields=line.split('\t').map(x=>x.trim());
  let [partNumber,name,q,types]=fields;
  if(fields.length===1){name=partNumber;partNumber=''}
  if(!rows.size&&/^(part number|part #|p\/n|pn)$/i.test(partNumber)&&/^(description|item|item description)$/i.test(name))return;
  const qty=Number(q||1),x={partNumber,name,qty,...(types?{types}:{})};
  if(fields.length>4||!name||name.length>300||partNumber.length>100||!Number.isInteger(qty)||qty<1||qty>99999)throw Error('Check row '+(i+1)+'. Use part number, description and whole quantity (1–99999) and optional tool type.');
  if(rows.has(partID(x)))throw Error('Duplicate on row '+(i+1)+'. Keep one row per item.');
  rows.set(partID(x),x)
 });
 if(!rows.size)throw Error('Paste at least one item.');
 return [...rows.values()]
}
function partStorage(k=trackerKey()){return 'fi.parts.1.'+FI_SITE+'.'+state.environment+'.'+k}
function savedParts(k){return JSON.parse(localStorage.getItem(partStorage(k))||'[]')}
function partChoices(){
 const m=new Map();
 for(const t of state.tools)for(const x of t[trackerKey()]?.rows||[]){
  if(x.name&&!m.has(partID(x)))m.set(partID(x),{partNumber:x.partNumber||'',name:x.name,qty:1})
 }
 for(const x of savedParts())m.set(partID(x),x);
 return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name))
}
function addPicked(d,picks){
 const used=new Set(d.rows.map(partID)),first=!d.rows.length;
 for(const x of picks){
  if(used.has(partID(x)))continue;
  used.add(partID(x));d.none=false;
  d.rows.push({partNumber:x.partNumber,name:x.name,qty:x.qty,...(first&&d.request?{requested:d.request}:{})})
 }
}
function chooseParts(){
 const t=trackerTool(),key=partStorage(),id=t?.id;
 if(!t||['Shipped','Archived'].includes(toolRecordStatus(t)))return;
 const box=document.createElement('dialog'),picked=new Map(),existing=new Set((t[trackerKey()]?.rows||[]).map(partID));
 box.className='parts158';box.setAttribute('aria-label',trackerTitle()+' catalog');
 box.innerHTML=`<header><strong>${trackerTitle()} · ${esc(id)}</strong><button type="button" data-close>Cancel</button></header>
 <input type="search" autofocus aria-label="Search items" placeholder="Search by part number or description">
 <select aria-label="Filter catalog"><option value="match">For this tool + universal</option><option value="all">All tool types</option></select>
 <button type="button" data-pick11>Select visible master items</button>
 <details><summary>Load a list from Excel</summary>
 <p>Copy columns in order — part number, description, optional quantity and optional tool type. A single column imports descriptions. Saved in this browser for ${FI_SITE} only. Matching entries are updated. Tool records stay unchanged.</p>
 <textarea rows="4" aria-label="Paste catalog rows" placeholder="Paste Excel rows here"></textarea>
 <button type="button" data-import>Save to catalog</button></details>
 <div class="p158row"><span>Pick</span><span>Part number</span><span>Description</span><span>Qty</span></div>
 <section></section><footer><span role="status"></span><button type="button" data-add disabled>Add selected</button></footer>`;
 const el=s=>box.querySelector(s),list=el('section'),search=el('input'),add=el('[data-add]'),msg=el('[role=status]');
 let items=partChoices();
 function count(){add.disabled=!picked.size;add.textContent='Add selected ('+picked.size+')'}
 function draw(){
  const words=search.value.trim().toLowerCase().split(/\s+/);
  list.innerHTML=items.map((x,i)=>{
   if(el('select').value==='match'&&!matches11(t,x))return '';
   if(!words.every(w=>(x.partNumber+' '+x.name).toLowerCase().includes(w)))return '';
   const k=partID(x),on=picked.has(k),used=existing.has(k);
   return `<div class="p158row" data-i="${i}"><input id="p158-${i}" type="checkbox" ${on||used?'checked':''} ${used?'disabled':''}><label for="p158-${i}">${esc(x.partNumber||'—')}</label><label for="p158-${i}">${esc(x.name)}</label>${used?'<small>On tool</small>':'<input type="number" aria-label="Quantity for '+esc(x.name)+'" required min="1" max="99999" value="'+esc(on?picked.get(k).qty:x.qty)+'">'}</div>`
  }).join('')||'<p>'+(items.length?'No matches. Try a different search.':'Load a list above or add items manually on the tool. They will appear here for reuse.')+'</p>';
  count()
 }
 search.oninput=draw;el('select').onchange=draw;
 el('[data-pick11]').onclick=()=>{
  const ids=new Set(savedParts().map(partID));
  for(const row of list.querySelectorAll('[data-i]')){
   const x=items[row.dataset.i],k=partID(x);
   if(!existing.has(k)&&ids.has(k)&&!picked.has(k))picked.set(k,{...x})
  }
  draw();msg.textContent=picked.size?'Review quantities before adding':'No new master items in view'
 };
 list.oninput=e=>{
  const row=e.target.closest('[data-i]');if(!row)return;
  const x=items[row.dataset.i],check=row.querySelector('input'),qty=row.querySelector('[type=number]').value;
  if(e.target!==check)check.checked=true;
  if(check.checked)picked.set(partID(x),{...x,qty:Number(qty)});else picked.delete(partID(x));
  count()
 };
 el('[data-import]').onclick=()=>{
  if(key!==partStorage())return box.close();
  if(picked.size)return alert('Add or clear your selections before importing.');
  try{
   const incoming=parseParts(el('textarea').value),m=new Map(savedParts().map(x=>[partID(x),x]));
   for(const x of incoming)m.set(partID(x),x);
   localStorage.setItem(key,JSON.stringify([...m.values()]));
   items=partChoices();el('details').open=false;el('textarea').value='';search.value='';draw();msg.textContent=incoming.length+' saved to catalog';search.focus()
  }catch(err){alert(err.message)}
 };
 add.onclick=()=>{
  const current=trackerTool();
  if(key!==partStorage()||current?.id!==id||['Shipped','Archived'].includes(toolRecordStatus(current)))return box.close();
  for(const x of picked.values())if(!Number.isInteger(x.qty)||x.qty<1||x.qty>99999)return alert('Enter a whole quantity from 1 to 99999 for '+x.name);
  if(optCommit(d=>addPicked(d,[...picked.values()])))box.close()
 };
 el('[data-close]').onclick=()=>box.close();
 box.onclose=()=>box.remove();document.body.appendChild(box);draw();box.showModal()
}

function trackerFields(row={}){
 return `<label>PART NUMBER<input type="text" name="partNumber" maxlength="100" placeholder="PART NUMBER" value="${esc(row.partNumber||'')}"></label>
 <label>DESCRIPTION<input name="item" maxlength="300" required placeholder="ITEM DESCRIPTION" value="${esc(row.name||'')}"></label>
 <label>QUANTITY<input name="qty" type="number" min="1" max="99999" step="1" required value="${esc(row.qty||1)}"></label>`;
}
function trackerValues(fd){
 const partNumber=String(fd.get('partNumber')||'').trim(),name=String(fd.get('item')||'').trim(),qty=Number(fd.get('qty'));
 if(!name||!Number.isInteger(qty)||qty<1||qty>99999){alert('Enter a description and a whole quantity from 1 to 99999.');return null}
 return {partNumber,name,qty};
}
function trackerEditItem(i){
 const row=trackerTool()[trackerKey()].rows[i],box=document.createElement('dialog');
 box.className='tracker-edit';box.setAttribute('aria-label','Edit item');
 box.innerHTML=`<form><h2>EDIT ${trackerTitle()} ITEM</h2>${trackerFields(row)}<button type="button">CANCEL</button> <button type="submit">UPDATE ITEM</button></form>`;
 document.body.appendChild(box);
 box.addEventListener('close',()=>box.remove(),{once:true});
 box.querySelector('button').onclick=()=>box.close();
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const values=trackerValues(new FormData(e.target));if(!values)return;
  const reset=values.qty!==row.qty||(row.partNumber&&row.partNumber!==values.partNumber);
  if(reset&&(row.requested||row.missing||row.received||row.verified)&&!confirm('Changing a known part number or quantity resets this line’s checklist and shortages. Continue?'))return;
  box.close();
  optCommit(d=>{const x=d.rows[i];if(reset)optSet(x,'requested',false);Object.assign(x,values)});
 };
 box.showModal();
}
function optTable(rows,read){
 if(!rows.length)return '<p>NO ITEMS ENTERED</p>';
 return `<table class="tracker-lines"><thead><tr><th>PART NUMBER</th><th>DESCRIPTION</th><th>QTY</th>${optStages.map(k=>'<th>'+k+'</th>').join('')}<th>MISSING</th><th>NOT REQUIRED</th>${read?'':'<th class="opt-control">EDIT</th>'}</tr></thead><tbody>${rows.map((x,i)=>`<tr><td>${esc(x.partNumber||"—")}</td><td>${esc(x.name)}</td><td>${esc(x.qty)}</td>${[...optStages,'skip'].map(k=>{
 const m=x[k];return `${k==='skip'?`<td>${read||x.skip?esc(x.missing||'—'):optBtn('missing',esc(x.missing||'REPORT'),i)}${x.missing&&!read&&!x.skip?optBtn('replace',x.replacement?'ON ORDER':'REORDER',i):''}</td>`:''}<td>${read?(m?'✓':'—'):`<label class="tracker-check"><input aria-label="${esc(x.name+' '+(k==='skip'?'Not required':k))}" type="checkbox" data-stage="${k}" data-idx="${i}" ${m?'checked':''} ${x.skip&&k!=='skip'?'disabled':''}></label>`}${m&&m.at?`<small>${esc(new Date(m.at).toLocaleDateString())} · ${esc(m.by)}</small>`:''}</td>`}).join('')}${read?'':`<td class="opt-control">${optBtn('edit','EDIT',i)}</td>`}</tr>`).join('')}</tbody></table>`
}
function optDetail(t,embedded=false){
 const d=t[trackerKey()]||{rows:[],messages:[]},read=['Archived','Shipped'].includes(toolRecordStatus(t));
 return `<div class="opt-line opt-control">${embedded?'<b>'+trackerTitle()+' · SAVE UPDATES TO COMMIT</b>':optBtn('back','← '+trackerTitle()+' CENTER')}${embedded?'':optBtn('sheet','PRINT TRACKING SHEET')+optBtn('label','PRINT RACK LABEL')}</div>
 <article><div class="opt-rack"><h2>${optName(t)}</h2><div class="opt-line"><img alt="Tool photo" width="140" height="92" style="object-fit:contain" src="${esc(individualToolPhoto(t)||familyImage(t))}"><p>SALES ORDER · ${esc(t.salesOrder||'—')} &nbsp; DRIVER · ${esc(t.driver||'—')} &nbsp; SHIP DATE · ${esc(fmtDate(t.shipDate))}</p></div></div>
 ${optBar(optSummary(t,kitMode()))}${optTable(d.rows,read)}
 ${read?'<p>ARCHIVED · READ ONLY</p>':`<div class="opt-line opt-control">${d.rows.length?optStages.map(k=>optBtn(k,'MARK ALL '+k.toUpperCase())).join(''):optBtn('none',d.none?'REQUIRE '+trackerTitle():trackerTitle()+' NOT REQUIRED')+(d.none?'':optBtn('request',d.request?'UNDO REQUEST':'MARK REQUESTED'))}</div>
 <div class="opt-line opt-control">${optBtn('catalog','SELECT FROM CATALOG ▼')}</div>
 <form class="opt-line opt-control" id="opt-add">${trackerFields()}<button>+ ADD ${kitMode()?"COMPONENT":"OPTION"}</button></form>
 <p class="opt-control">${embedded?'DRAFT · USE THE SAVE BUTTON ABOVE':'CHECKLIST CHANGES SAVE AUTOMATICALLY'} · CHECK RECEIVED ONCE THE FULL QUANTITY ARRIVES</p>`}</article>
 <article><h2>STORAGE LOCATION</h2>${read?'<p>'+esc(d.location||'—')+'</p>':`<form class="opt-line" id="opt-location"><input name="location" aria-label="Storage location" maxlength="100" value="${esc(d.location||'')}"><button class="opt-control">SET LOCATION</button></form>`}</article>
 <article><h2>${trackerTitle()} MESSAGES</h2>${read?'':`<form class="opt-line opt-control" id="opt-note"><input name="note" required maxlength="500" placeholder="ADD A MESSAGE OR DELIVERY UPDATE" aria-label="Message"><button>ADD MESSAGE</button></form>`}
 ${d.messages.map(m=>`<p>${esc(m.text)}<small>${esc(m.by)} · ${esc(new Date(m.at).toLocaleString())}</small></p>`).join('')||'<p>NO MESSAGES YET</p>'}</article><details><summary>TRANSACTION HISTORY</summary>${(d.history||[]).map(m=>`<p>${esc(m.text)}<small>${esc(m.by)} · ${esc(new Date(m.at).toLocaleString())}</small></p>`).join('')}</details>`
}
function optSet(row,key,on,stamp){
 if(key==='skip'){row.skip=on;return}
 if((on&&(key==='received'||key==='verified'))||(!on&&key==='requested')){delete row.missing;delete row.replacement}
 const i=optStages.indexOf(key);
 optStages.forEach((k,j)=>{if(on&&j<=i&&!row[k])row[k]=stamp;if(!on&&j>=i)delete row[k]});
}
function optCommit(change,optSubmitted=null){
 const panel=trackerEditor(),t=trackerTool();
 if(!t||['Shipped','Archived'].includes(toolRecordStatus(t)))return;
 const inputs=[...document.querySelectorAll('.opt-root form input')].map(el=>[el,el.value]);
 const prev=t[trackerKey()],d=clone(prev||{rows:[],messages:[],legacyRequested:true});
 const stamp={at:nowISO(),by:window.B7Shared?.optionsUser?.()||'LOCAL USER'};
 if(change(d,stamp)===false){panel?panel.refresh():render();return}
 const before=prev?.rows||[];
 const events=[];
 d.rows.forEach((x,i)=>{
  const old=before[i]||{};
  const fields=['partNumber','name','qty','requested','received','verified','missing','replacement','skip'].filter(k=>JSON.stringify(x[k])!==JSON.stringify(old[k]));
  if(fields.length)events.push([x.partNumber,x.name].filter(Boolean).join(' · ')+' × '+x.qty+' · '+fields.map(k=>(k==='partNumber'?'PART NUMBER':k==='name'?'DESCRIPTION':k)+' '+(x[k]?(typeof x[k]==='object'?'YES':x[k]):'CLEARED')).join(', '));
 });
 if(!!prev?.request!==!!d.request)events.push(d.request?'REQUESTED':'REQUEST CLEARED');
 if(prev?.location!==d.location)events.push('STORAGE · '+(d.location||'CLEARED'));
 if(!!prev?.none!==!!d.none)events.push(d.none?'NOT REQUIRED':'REQUIRED');
 if(events.length)d.history=[{...stamp,text:events.join(' / ')},...(d.history||[])];

 t[trackerKey()]=d;
 let ok=true;
 if(panel){
   const card=panel.trackerCard;card.trackerDrafts=card.trackerDrafts||{};card.trackerDrafts[trackerKey()]=d;
   dirty=true;panel.refresh();
 }else{
   ok=saveState(trackerTitle()+' UPDATED · '+t.id);
   if(!ok)t[trackerKey()]=prev;
   render();
 }
 document.querySelectorAll('.opt-root form input').forEach((el,i)=>{if(inputs[i]&&(!ok||inputs[i][0].form!==optSubmitted))el.value=inputs[i][1]});
 return ok;
}
function optOpen(id,center=route.center){
 if(dirty&&!confirm('Discard unsaved changes and open the tracker?'))return;
 if(document.body.classList.contains('presentation-mode')){toast('EXIT PRESENTATION MODE TO EDIT TRACKING');return}
 dirty=false;mode='view';draft=null;selected=null;returnRoute=null;
 route={center,sub:'home',toolId:id||''};render();window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-action="optLive"],[data-act="optLive"]')){e.stopImmediatePropagation();go('operations','live');return}
 const b=e.target.closest('[data-kit-open],[data-opt-open],[data-opt],button[data-direct-indicator="options"],button[data-direct-indicator="shipKit"]');if(!b||b.closest('.cc144-visual-card'))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(b.dataset.kitOpen!==undefined||b.dataset.optOpen!==undefined||b.dataset.directIndicator){
 const kit=b.dataset.kitOpen!==undefined||b.dataset.directIndicator==='shipKit';
 const nav=b.closest('.daily-workspace')?.querySelector('[data-daily-section="'+(kit?'shipkit':'options')+'"]');
 if(nav){nav.click();return}
 return optOpen(b.dataset.kitOpen||b.dataset.optOpen||b.dataset.indicatorTool,kit?'shipkit':'options');
 }
 const a=b.dataset.opt,i=Number(b.dataset.idx);
 
 if(a==='catalog')return chooseParts();
 if(a==='back')return optOpen('');
 if(a==='filter'){optUI.filter=b.dataset.filter;render();return}
 if(a==='sheet'||a==='label'){document.body.classList.toggle('opt-print-label',a==='label');window.print();return}
 if(a==='missing'){
 const x=trackerTool()[trackerKey()].rows[i],input=prompt('Missing quantity (0 to clear)',x.missing||1);
 if(input===null)return;
 const count=Number(input);if(!Number.isInteger(count)||count<0||count>x.qty)return alert('Enter a quantity between 0 and '+x.qty);
 return optCommit(d=>{const row=d.rows[i];if(count){delete row.received;delete row.verified}if(row.missing!==count)delete row.replacement;row.missing=count})
 }
 if(a==='replace')return optCommit((d,m)=>{const row=d.rows[i];if(row.replacement)delete row.replacement;else row.replacement=m});
 if(a==='edit')return trackerEditItem(i);
 if(a==='request')return optCommit((d,m)=>{d.request=d.request?null:m;d.legacyRequested=false});
 if(a==='none')return optCommit(d=>{d.none=!d.none;d.request=null;d.legacyRequested=false});
 if(['received','verified'].includes(a)&&optSummary(trackerTool(),kitMode()).missing){alert('Resolve missing parts individually before completing all items.');return}
 if(optStages.includes(a)&&confirm('Mark all required items '+a+'?'))optCommit((d,m)=>d.rows.filter(x=>!x.skip).forEach(x=>optSet(x,a,true,m)));
},true);
document.addEventListener('submit',e=>{
 const f=e.target;if(!['opt-add','opt-note','opt-location'].includes(f.id))return;
 e.preventDefault();e.stopImmediatePropagation();
 const fd=new FormData(f);if(f.id==='opt-location')return optCommit(d=>{d.location=String(fd.get('location')||'').trim()},f);
 if(f.id==='opt-note'){
  const text=String(fd.get('note')||'').trim();
  if(text)optCommit((d,m)=>d.messages.unshift({...m,text}),f);
  return;
 }
 const values=trackerValues(fd);if(!values)return;
 optCommit(d=>{d.none=false;d.rows.push({...values,...(!d.rows.length&&d.request?{requested:d.request}:{})})},f)

},true);
document.addEventListener('input',e=>{
 if(e.target.id==='opt-search'){optUI.search=e.target.value;document.querySelector('#opt-list').innerHTML=optList()}
});
document.addEventListener('change',e=>{
 const b=e.target;if(b.id==='opt-q'){optUI.q=b.value;render();return}
 if(b.matches('.opt-root [data-stage]')&&b.checked&&['received','verified'].includes(b.dataset.stage)&&trackerTool()[trackerKey()].rows[Number(b.dataset.idx)].missing&&!confirm('Confirm all missing parts for this item have arrived?')){b.checked=false;return}
 if(b.matches('.opt-root [data-stage]'))optCommit((d,m)=>optSet(d.rows[Number(b.dataset.idx)],b.dataset.stage,b.checked,m));
},true);

window.openActivity45=()=>{if(route.center!=='activity'){window.back45={...route};go('activity')}else window.activity45?.('All')};
window.exitActivity45=()=>{const r=window.back45;go(r?.center==='operations'&&['tool','intelligenceEdit'].includes(r.sub)?'operations':r?.center||'operations',r?.center==='operations'&&['tool','intelligenceEdit'].includes(r.sub)?'live':r?.sub)};
const VIEWS={activity:()=>'<div id="activity45"></div>',shipkit:optView,options:optView,intelligence:()=>brainCenterView(),operations:()=>route.sub==='tools'?toolsDashboard():route.sub==='tool'?updateView():route.sub==='intelligenceEdit'?intelligenceEditorView():route.sub==='daily'?(mode==='edit'?dailyForm():`${centerPageTitle('UPDATE COMMAND CENTER')}<section class="panel">${statusEmail('Current')}</section>`):route.sub==='archive'?archiveView():route.sub==='hybrid'&&document.body.classList.contains('presentation-mode')?hybridPresentationView():route.sub==='summary'?(document.body.classList.contains('presentation-mode')?quarterSummaryView(true):quarterSummaryView(false)):(document.body.classList.contains('presentation-mode')?`<div class="presentation-tool-only cc80-tool-stage">${resilientLiveToolCard(true)}</div>${toolPresentationNav()}`:modernLiveOperations()),shipping:()=>mode==='edit'?shippingEdit():shippingView(false),priority:()=>mode==='edit'?priorityEdit(route.sub):priorityView(route.sub),status:()=>route.sub==='history'?`<section class="panel status-history-frame"><h2>MORNING MEETING HISTORY</h2>${state.meetings.filter(m=>/Morning Meeting/i.test(m.type||'')).map(m=>`<div class="ref-row clickrow" data-search-meeting="${esc(m.id)}"><b>${esc(m.type)} · ${esc(fmtDate(m.date))}</b><span>${(m.toolOrder?.length||m.toolSnapshots?.length||0)} tools · OPEN MEETING</span></div>`).join('')||'<p>No morning meeting history.</p>'}</section>`:`${centerPageTitle((route.sub==='weekend'?'WEEKEND':'WEEKDAY')+' MORNING STATUS')}<div class="status-center-stack"><section class="panel status-workspace"><h2>MORNING STATUS REPORT</h2>${statusEmail(route.sub==='weekend'?'Weekend':'Weekday')}</section><div class="meeting-workspace-wrap">${mode==='morningMeeting'&&meetingDraft?morningMeetingForm(meetingDraft):morningMeetingReady(route.sub==='weekend'?'Weekend':'Weekday')}</div></div>`,meeting:()=>mode==='meeting'?meetingForm(meetingDraft):route.sub==='history'?meetingHistory():meetingHistory({leads:'Leads Meeting',orb:'ORB Meeting',cell:'Cell Meeting',escalation:'Escalation Meeting'}[route.sub]||''),action:()=>actionView(),reference:()=>modernReferenceView(),cycle:()=>`${centerPageTitle(centerQuarter('cycle')+' FI CYCLE TIME STATUS')}${modernCycleGraphics()}${cycleTimeView()}`,search:()=>searchView(),archive:()=>route.sub==='search'?searchView():archiveView(),admin:()=>route.sub==='audit'?`${centerPageTitle('DATA INTEGRITY · VERIFY TOOLS')}<section class="panel"><h2>VERIFY TOOLS</h2><p class="helper">Checks Live Operations for duplicate UTIDs, required fields, dates and handoffs. On/Off badges are valid in either state and are not treated as missing.</p>${integrityHtml()}</section>`:adminView()};
function beginEdit(){if(route.center==='operations'){let origin=clone(route);if(route.sub==='daily'){returnRoute=origin;dailyContext='weekday';dailyWorkspaceSection='visual';mode='edit';draft=null;dirty=false;return render()}if(route.sub==='priorities'){returnRoute=origin;route={center:'priority',sub:'weekday'};mode='edit';dirty=false;return render()}if(route.sub==='schedule'){returnRoute=origin;route={center:'shipping',sub:'home'};mode='edit';dirty=false;return render()}}if(route.center==='operations'&&route.sub==='daily'){returnRoute=null;dailyContext='weekday';dailyWorkspaceSection='visual';mode='edit';draft=clone(state.tools)}else if(route.center==='shipping'){returnRoute=null;mode='edit'}else if(route.center==='priority'){returnRoute=null;mode='edit'}else if(route.center==='status'){returnRoute=clone(route);dailyContext=route.sub==='weekend'?'weekend':'weekday';route={center:'operations',sub:'daily'};dailyWorkspaceSection='visual';mode='edit';draft=clone(state.tools)}else if(route.center==='action'){mode='edit'}else if(route.center==='reference'){mode='edit'}dirty=false;render()}
function presentationToolEditActionBar(){
  if(!(presentationEditorActive||presentationActive||document.body.classList.contains('presentation-mode')))return '';
  return `<div class="presentation-tool-edit-actions" role="toolbar" aria-label="Presentation Tool Edit actions">
    <div class="presentation-tool-edit-actions__identity"><b>TOOL EDIT</b><span>${esc(String(selected||draft?.id||'NEW TOOL'))}</span></div>
    <div class="presentation-tool-edit-actions__buttons">
      <button type="button" class="btn presentation-tool-edit-cancel" onclick="event.preventDefault();event.stopImmediatePropagation();window.B7Core.cancelTool();return false">CANCEL</button>
      <button type="button" class="btn save presentation-tool-edit-save" onclick="event.preventDefault();event.stopImmediatePropagation();window.B7Core.saveTool();return false">SAVE UPDATES</button>
      <button type="button" class="presentation-tool-edit-close" aria-label="Close Tool Edit and return to Presentation Mode" title="Close and return to Presentation Mode" onclick="event.preventDefault();event.stopImmediatePropagation();window.B7Core.cancelTool();return false">×</button>
    </div>
  </div>`;
}
function enterPresentationToolEditor(){
  if(!(presentationActive||document.body.classList.contains('presentation-mode')))return false;
  // V6.5.87: detach Tool Edit completely from Presentation Mode CSS. Fullscreen stays
  // active, but the wallboard class/1920x1080 lock is removed so normal document
  // scrolling can own the editor from top to bottom.
  presentationActive=true;
  presentationEditorActive=true;
  clearPresentationLayout();
  document.documentElement.classList.add('presentation-editor-document');
  document.body.classList.add('presentation-editor-mode');
  document.documentElement.style.overflowX='hidden';
  document.documentElement.style.overflowY='auto';
  document.body.style.overflowX='hidden';
  document.body.style.overflowY='auto';
  return true;
}
function restorePresentationFromToolEditor(){
  if(!presentationEditorActive)return false;
  presentationEditorActive=false;
  document.body.classList.remove('presentation-editor-mode');
  document.documentElement.classList.remove('presentation-editor-document');
  document.documentElement.style.removeProperty('overflow-x');
  document.documentElement.style.removeProperty('overflow-y');
  document.body.style.removeProperty('overflow-x');
  document.body.style.removeProperty('overflow-y');
  document.body.classList.add('presentation-mode');
  window.scrollTo(0,0);
  return true;
}

/* V11.17.43: visual navigation layer over the EXISTING editor and save handlers. */
function enhanceVisualToolEditor(){
 const editor=document.querySelector('#app .tool-editor');if(!editor||editor.dataset.visualReady)return;
 editor.dataset.visualReady='1';
 const t=draft||{};const groups=[
  ['quick','⚡','Quick Update',/Next System Tasks|Latest|Lead Notes|Reminders/i],
  ['identity','▣','Tool Information',/Tool Information|Tool Photo/i],
  ['badges','◈','Badges & Wafers',/System Wafers|Key Process|Indicator|Computer Tracking|Component Tracking|Equipment/i],
  ['fi','◷','FI & Cycle Time',/FI Testing|Micro Schedule|Checklist|Cycle Time|Forecast/i],
  ['lead','☑','Lead \/ Admin',/Lead|Admin|Tasks/i],
  ['shipping','⇥','Shipping & Customer',/Shipping|Packing|Customer Source|STR/i],
  ['other','⚙','Other Fields',/.*/]
 ];
 const sections=[...editor.querySelectorAll(':scope > .subsection')];
 sections.forEach(section=>{let heading=section.querySelector('h3')?.textContent||'';let match=groups.find(g=>g[0]!=='quick'&&g[0]!=='other'&&g[3].test(heading));section.dataset.editorGroup=match?match[0]:'other'});
 const toolbar=document.createElement('div');toolbar.className='b7-visual-editor';
 const tools=state.tools.filter(x=>x.toolStatus!=='Archived').sort((a,b)=>String(a.codename).localeCompare(String(b.codename))||String(a.id).localeCompare(String(b.id)));
 toolbar.innerHTML=`<div class="b7-editor-title"><div><span>VISUAL TOOL EDITOR · ${esc(t.quarter||state.quarter||'')}</span><h2>${esc(t.codename||'NEW TOOL')} · ${esc(t.model||'MODEL TBD')}</h2><strong>UTID ${esc(t.id||'NEW')} · ${esc(t.customer||'NO CUSTOMER')} · ${esc(t.driver||'UNASSIGNED')}</strong></div><span class="b7-editor-status">${esc(t.toolStatus||'NEW')}</span></div><div class="b7-editor-tool-select"><label for="b7-edit-tool-select">SELECT TOOL TO UPDATE</label><select id="b7-edit-tool-select">${tools.map(x=>`<option value="${esc(x.id)}" ${x.id===t.id?'selected':''}>${esc(x.codename||'UNKNOWN')} · ${esc(x.id)} · ${esc(x.model||'')}</option>`).join('')}</select></div><div class="b7-editor-mode"><button type="button" data-b7-mode="quick">⚡ QUICK UPDATE</button><button type="button" data-b7-mode="full" class="selected">▦ FULL EDIT</button></div><div class="b7-editor-tabs">${groups.filter(g=>g[0]!=='quick').map(g=>`<button type="button" data-b7-section="${g[0]}" class="${g[0]==='badges'?'selected':''}"><span>${g[1]}</span>${g[2]}</button>`).join('')}</div><p class="b7-editor-help">One tool at a time. The original field controls and Save / Cancel actions are preserved.</p>`;
 const first=editor.querySelector('.panel-head');if(first)first.after(toolbar);else editor.prepend(toolbar);
 // Badge overview reuses the production card's canonical renderer and status logic.
 // The actual badge field controls remain in the existing editor sections below.
 const badgeOverview=document.createElement('section');
 badgeOverview.className='b7-editor-badge-overview';
 badgeOverview.innerHTML=`<div class="b7-editor-badge-head"><strong>TOOL BADGES · ${esc(t.id||'NEW TOOL')}</strong><span>Same saved badge states as the Universal Tool Card · edit controls below</span></div><div class="c11-badges b7-editor-badge-grid">${canonicalToolBadges(t)}</div><button type="button" class="b7-jump-badge-fields">EDIT BADGE FIELDS ↓</button>`;
 toolbar.after(badgeOverview);
 badgeOverview.querySelector('.b7-jump-badge-fields').addEventListener('click',()=>{
   mode='full';active='badges';apply();
   const target=sections.find(el=>el.dataset.editorGroup==='badges');
   if(target)target.scrollIntoView({block:'start',behavior:'smooth'});
 });

 let active='badges',mode='full';
 const apply=()=>{sections.forEach(el=>{let g=el.dataset.editorGroup;el.hidden=mode==='quick'?!(/Next System Tasks|Latest|Lead Notes|Reminders/i.test(el.querySelector('h3')?.textContent||'')):g!==active});badgeOverview.hidden=mode==='quick'||active!=='badges';toolbar.querySelector('.b7-editor-tabs').hidden=mode==='quick';toolbar.querySelectorAll('[data-b7-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.b7Mode===mode));toolbar.querySelectorAll('[data-b7-section]').forEach(b=>b.classList.toggle('selected',b.dataset.b7Section===active));};
 toolbar.querySelectorAll('[data-b7-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.b7Mode;apply()}));
 toolbar.querySelectorAll('[data-b7-section]').forEach(b=>b.addEventListener('click',()=>{active=b.dataset.b7Section;apply()}));
 toolbar.querySelector('#b7-edit-tool-select')?.addEventListener('change',e=>{let id=e.target.value;if(dirty&&!confirm('You have unsaved changes. Discard them and switch tools?')){e.target.value=t.id;return;}openTool(id)});
 apply();
}
function renderToolEditorPage(){
  if(isSingleToolVisualEditor())return render();
  allRules();
  shell();
  const app=document.querySelector('#app');
  if(route.center!=='operations'||route.sub!=='tool'){return render();}
  const isNew=route.toolId==='new';
  if(isNew){
    if(!draft){draft=normalizeTool(defaultTool());draft.id='';draft.quarter=state.quarter;draft.originalQuarter=state.quarter;}
    mode='create';toolEditorMode='create';selected=null;
    try{app.innerHTML=presentationToolEditActionBar()+toolForm(draft,true)}catch(err){console.error('Tool editor render failed',err);app.innerHTML=`<section class="panel tool-editor editor-error"><h2>TOOL EDITOR ERROR</h2><p>${esc(err.message||String(err))}</p></section>`;}
  }else{
    const id=String(route.toolId||selected||'');
    const t=state.tools.find(x=>x.id===id);
    if(!t){app.innerHTML=`<section class="panel tool-editor"><h2>TOOL NOT FOUND</h2><p>${esc(id)}</p></section>`;}
    else{
      if(!draft||selected!==id){draft=clone(t);selected=id;}
      mode='edit';toolEditorMode='edit';
      try{app.innerHTML=presentationToolEditActionBar()+toolForm(draft,false)}catch(err){console.error('Tool editor render failed',err);app.innerHTML=`<section class="panel tool-editor editor-error"><h2>TOOL EDITOR ERROR</h2><p>${esc(err.message||String(err))}</p></section>`;}
    }
  }
  bindInputs();
  bindCoreInteractions();
  enhanceSectionWorkspaces();
  // The shared left-side workspace owns the editor; do not add a competing full-width visual editor.
  // openTool() renders this page directly rather than through render(). Re-fit immediately
  // so Presentation Mode drops the wallboard transform and enables normal editor scrolling.
  if(document.body.classList.contains('presentation-mode'))requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));
}
function addTool(){
  toolEditorSectionKey='tool-info';
  const origin=clone(route);
  returnRoute=(origin.center==='operations'&&origin.sub==='tools')?{center:'operations',sub:'tools'}:origin;
  draft=normalizeTool(defaultTool());
  draft.id='';
  draft.quarter=state.quarter;
  draft.originalQuarter=state.quarter;
  selected=null;
  mode='create';
  toolEditorMode='create';
  dirty=false;
  route={center:'operations',sub:'tool',toolId:'new'};
  if(presentationActive||document.body.classList.contains('presentation-mode'))enterPresentationToolEditor();
  renderToolEditorPage();
  requestAnimationFrame(()=>{window.scrollTo(0,0);document.querySelector('.tool-editor')?.focus();});
}
function openPresentationToolOverlay(id){
  id=String(id||'');
  const t=state.tools.find(x=>x.id===id);
  if(!t){toast('TOOL NOT FOUND');return false;}
  // V6.5.88: Presentation editing is a true overlay. Do not change route, wallboard
  // scale, fullscreen state, or Presentation Mode CSS. The overlay owns its own scroll.
  presentationToolOverlayActive=true;stop38();
  presentationToolOverlayId=id;
  selected=id;
  draft=clone(t);
  mode='edit';
  toolEditorMode='edit';
  dirty=false;
  renderPresentationToolOverlay(0);
  return true;
}
function presentationToolOverlayMarkup(){
  if(!presentationToolOverlayActive||!draft)return '';
  return `<div id="presentationToolOverlay" class="presentation-tool-overlay" data-presentation-tool-overlay role="dialog" aria-modal="true" aria-label="Tool Edit ${esc(draft.id||presentationToolOverlayId)}">
    <div class="presentation-tool-overlay-shell">
      <div class="presentation-tool-overlay-actions">
        <div class="presentation-tool-overlay-identity"><b>TOOL EDIT</b><span>${esc(draft.id||presentationToolOverlayId)}</span></div>
        <div class="presentation-tool-overlay-buttons">
          <button type="button" class="btn presentation-tool-overlay-cancel" data-presentation-tool-cancel>CANCEL</button>
          <button type="button" class="btn save presentation-tool-overlay-save" data-presentation-tool-save>SAVE UPDATES</button>
          <button type="button" class="presentation-tool-overlay-close" data-presentation-tool-cancel aria-label="Close Tool Edit" title="Close and return to Presentation Mode">×</button>
        </div>
      </div>
      <div class="presentation-tool-overlay-scroll" data-presentation-tool-scroll>
        <div class="presentation-tool-overlay-content">${toolForm(draft,false)}</div>
      </div>
    </div>
  </div>`;
}
function renderPresentationToolOverlay(scrollTop=0){
  let root=document.querySelector('#presentationToolOverlay');
  if(!root){
    document.body.insertAdjacentHTML('beforeend',presentationToolOverlayMarkup());
    root=document.querySelector('#presentationToolOverlay');
  }else root.outerHTML=presentationToolOverlayMarkup();
  root=document.querySelector('#presentationToolOverlay');
  if(!root)return;
  bindPresentationToolOverlay();
  requestAnimationFrame(()=>{
    const scroller=document.querySelector('#presentationToolOverlay [data-presentation-tool-scroll]');
    if(scroller)scroller.scrollTop=Math.max(0,Number(scrollTop)||0);
    document.querySelector('#presentationToolOverlay .tool-editor')?.focus({preventScroll:true});
  });
}
function bindPresentationToolOverlay(){
  const root=document.querySelector('#presentationToolOverlay');
  if(!root)return;
  bindEditableComboControls();
  root.querySelectorAll('input,select,textarea').forEach(x=>{
    x.addEventListener('input',()=>{dirty=true});
    x.addEventListener('change',()=>{dirty=true});
  });
  root.querySelectorAll('[data-presentation-tool-save]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();savePresentationToolOverlay()});
  root.querySelectorAll('[data-presentation-tool-cancel]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();cancelPresentationToolOverlay()});
  bindToolIntelligenceInputs(root);
  const upload=root.querySelector('[data-tool-specific-photo-upload]');
  if(upload)upload.onchange=()=>{let file=upload.files&&upload.files[0];if(!file)return;if(file.size>1200000){alert('Please use a tool photo smaller than 1.2 MB.');upload.value='';return}let sc=root.querySelector('[data-presentation-tool-scroll]')?.scrollTop||0;collectToolForm(draft);let reader=new FileReader();reader.onload=()=>{draft.toolPhoto=String(reader.result||'');dirty=true;renderPresentationToolOverlay(sc)};reader.readAsDataURL(file)};
  const clear=root.querySelector('[data-tool-specific-photo-clear]');
  if(clear)clear.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();let sc=root.querySelector('[data-presentation-tool-scroll]')?.scrollTop||0;collectToolForm(draft);draft.toolPhoto='';dirty=true;renderPresentationToolOverlay(sc)};
}
function closePresentationToolOverlay(){
  document.querySelector('#presentationToolOverlay')?.remove();
  presentationToolOverlayActive=false;
  presentationToolOverlayId='';
  mode='view';toolEditorMode='view';draft=null;selected=null;dirty=false;schedule38();
}
function cancelPresentationToolOverlay(){
  if(!presentationToolOverlayActive)return;
  if(dirty&&!confirm('Discard unsaved changes?'))return;
  closePresentationToolOverlay();
}
function savePresentationToolOverlay(){
  if(!presentationToolOverlayActive||!draft)return;
  let t=draft;
  collectToolForm(t);
  if(!t.id)return alert('UTID / Serial is required.');
 if(FI_B5){const codes=routeFor(t).map(row=>row[0]);for(const key of ['currentChecklist','microSchedule'])if(!codes.includes(t[key]))t[key]=codes[0]}
  let allowedModels=catalogModelsForType(t.codename);
  if(hasStrictModelCatalog(t.codename)&&t.model&&!allowedModels.includes(String(t.model).trim()))return alert(`MODEL ${t.model} is not valid for ${t.codename}. Select one of: ${allowedModels.join(', ')||'no predefined models'}.`);
  let duplicate=state.tools.find(x=>x.id.toLowerCase()===t.id.toLowerCase()&&x.id!==presentationToolOverlayId);
  if(duplicate)return alert(`DUPLICATE TOOL — ${t.id} already exists. Open the existing tool instead.`);
  let i=state.tools.findIndex(x=>x.id===presentationToolOverlayId);
  if(i<0)return alert('The selected tool could not be found.');
  state.tools[i]=normalizeTool(t);
  saveState(`TOOL ${t.id} SAVED`);
  closePresentationToolOverlay();
  render();
}
function openTool(id){
  toolEditorSectionKey='system-intelligence';
  dailyWorkspaceSection='visual';
  id=String(id||'');
  const t=state.tools.find(x=>x.id===id);
  if(!t){toast('TOOL NOT FOUND');return;}
  const origin=clone(route);
  returnRoute=(origin.center==='operations'&&origin.sub==='tools')?{center:'operations',sub:'tools'}:origin;
  selected=id;
  draft=clone(t);
  mode='edit';
  toolEditorMode='edit';
  dirty=false;
  route={center:'operations',sub:'tool',toolId:id};
  if(presentationActive||document.body.classList.contains('presentation-mode'))enterPresentationToolEditor();
  renderToolEditorPage();
  requestAnimationFrame(()=>{window.scrollTo(0,0);document.querySelector('.daily-workspace-section-buttons [aria-current=page]')?.focus({preventScroll:true});});
}
function captureDailyEditor(){
  let ids=[];
  [...document.querySelectorAll('[data-daily]')].forEach(r=>{
    let t=state.tools.find(x=>x.id===r.dataset.daily);
    if(!t)return;
    ids.push(t.id);
    if(r.dataset.lazyIndex!==undefined)return;
    collectScopedToolForm(t,r,r.dataset.prefix);
    if(Object.prototype.hasOwnProperty.call(r,'visualPhotoDraft'))t.toolPhoto=r.visualPhotoDraft;
  });
  if(ids.length)state.config.dailyOrder=ids;
  return ids;
}
function collectIndividualToolDraft(t){
  if(!isSingleToolVisualEditor()){collectToolForm(t);return true}
  const card=[...document.querySelectorAll('#app .daily-list [data-daily]')].find(r=>r.dataset.daily===selected);
  if(!card){alert('TOOL EDITOR COULD NOT BE READ. Reopen the tool and try again.');return false}
  collectScopedToolForm(t,card,card.dataset.prefix);
  if(Object.prototype.hasOwnProperty.call(card,'visualPhotoDraft'))t.toolPhoto=card.visualPhotoDraft;
  return true;
}
function focusSavedLiveTool(id){
  if(route.center!=='operations'||route.sub!=='live'||!id)return;
  const i=carouselTools().findIndex(t=>String(t.id)===String(id));
  if(i>=0)liveIndex=i;
}
function saveCurrent(){if(route.center==='operations'&&route.sub==='intelligenceEdit')return saveIntelligenceEditor();if(route.center==='operations'&&route.sub==='tool'&&draft&&(mode==='create'||mode==='edit')){let t=draft;if(!collectIndividualToolDraft(t))return;if(!t.id)return alert('UTID / Serial is required.');
 if(FI_B5){const codes=routeFor(t).map(row=>row[0]);for(const key of ['currentChecklist','microSchedule'])if(!codes.includes(t[key]))t[key]=codes[0]}let allowedModels=catalogModelsForType(t.codename);if(hasStrictModelCatalog(t.codename)&&t.model&&!allowedModels.includes(String(t.model).trim()))return alert(`MODEL ${t.model} is not valid for ${t.codename}. Select one of: ${allowedModels.join(', ')||'no predefined models'}.`);let duplicate=state.tools.find(x=>x.id.toLowerCase()===t.id.toLowerCase()&&x.id!==selected);if(duplicate)return alert(`DUPLICATE TOOL — ${t.id} already exists. Open the existing tool instead.`);if(mode==='create')state.tools.push(normalizeTool(t));else{let i=state.tools.findIndex(x=>x.id===selected);if(i>=0)state.tools[i]=normalizeTool(t)}if(!saveState(mode==='create'?`TOOL ${t.id} ADDED`:`TOOL ${t.id} SAVED`))return;mode='view';toolEditorMode='view';draft=null;selected=null;let dest=returnRoute;returnRoute=null;route=dest||{center:'operations',sub:'tools'};focusSavedLiveTool(t.id);if(presentationEditorActive)restorePresentationFromToolEditor();render();return}
 if(mode==='edit'&&route.center==='operations'&&route.sub==='daily'){captureDailyEditor();let snap={id:`${dailyContext}-${today()}`,kind:dailyContext==='weekend'?'Weekend Morning Status':'Weekday Morning Status',date:today(),savedAt:nowISO(),tools:clone(updateCommandCenterTools())};let si=state.statusRecords.findIndex(x=>x.id===snap.id);if(si>=0)state.statusRecords[si]=snap;else state.statusRecords.unshift(snap);if(!saveState('COMMAND CENTER UPDATES SAVED'))return;mode='view';draft=null;dirty=false;let dest=returnRoute;returnRoute=null;route=dest||{center:'operations',sub:'live'};focusSavedLiveTool(dailyWorkspaceToolId);render();return}
 if(mode==='edit'&&route.center==='priority'){state.config=state.config||{};state.config.activePriorityKind=route.sub==='weekend'?'weekend':'weekday';let list=[];document.querySelectorAll('[data-priority]').forEach(r=>{let v=f=>r.querySelector(`[data-pf="${f}"]`)?.value||'',tool=state.tools.find(t=>t.id===r.dataset.priority),p=Number(v('priority'));if(tool){tool.salesOrder=v('salesOrder');tool.customer=v('customer');tool.shipDate=v('shipDate');tool.cleanroom=v('cleanroom');tool.driver=v('assignment')||tool.driver}if(p)list.push({tool:r.dataset.priority,priority:p,assignment:v('assignment'),notes:v('notes')})});state.priorities[route.sub]=list;state.priorityMeta[route.sub].anchor=document.querySelector('#priorityAnchor')?.value||state.priorityMeta[route.sub].anchor||today();if(route.sub==='weekend'){state.priorityMeta.weekend.manager=document.querySelector('#weekendManager')?.value||'';state.priorityMeta.weekend.lead=document.querySelector('#weekendLead')?.value||'';for(let day of ['saturday','sunday'])state.priorityMeta.weekend[day]=[...document.querySelectorAll(`[data-volunteer^="${day}-"]`)].map(r=>({name:r.querySelector('[data-vf="name"]')?.value||'',hours:r.querySelector('[data-vf="hours"]')?.value||'',notes:r.querySelector('[data-vf="notes"]')?.value||''}))}stampSharedLeadPriorities(route.sub);if(!saveState(`${route.sub.toUpperCase()} PRIORITIES SAVED`))return;priorityDraftBackup=null;mode='view';let dest=returnRoute;returnRoute=null;route=dest||route;render();return}
 if(mode==='edit'&&route.center==='shipping'){document.querySelectorAll('[data-shipping]').forEach(r=>{let t=state.tools.find(x=>x.id===r.dataset.shipping);if(!t)return;let v=f=>r.querySelector(`[data-sf="${f}"]`)?.value||'';t.shipping.scheduleStatus=v('scheduleStatus');t.shipping.scheduleSent=v('scheduleSent')==='Yes';t.shipping.notes=v('notes');t.shipping.actualShipDate=v('actualShipDate');if(t.shipping.actualShipDate)t.shippedAt=t.shipping.actualShipDate;t.shipping.completed=t.shipping.completed||{};r.querySelectorAll('[data-ms-plan]:not([readonly])').forEach(el=>t.shipping[el.dataset.msPlan]=el.value||'');r.querySelectorAll('[data-ms-actual]').forEach(el=>t.shipping.completed[el.dataset.msActual]=el.value||'');r.querySelectorAll('[data-ms-complete]').forEach(el=>{let k=el.dataset.msComplete;if(!el.checked)t.shipping.completed[k]='';else if(!t.shipping.completed[k])t.shipping.completed[k]=today()});applyRules(t)});if(!saveState('SHIPPING SCHEDULES SAVED'))return;mode='view';let dest=returnRoute;returnRoute=null;route=dest||{center:'shipping',sub:'home'};render();return}
 if(mode==='morningMeeting')return saveMorningMeeting(false);if(mode==='meeting')return saveMeeting(false);toast('NO EDITABLE CHANGES ON THIS PAGE')}
function saveMeeting(end){captureMeetingForm();let m=meetingDraft;if(m.type==='Escalation Meeting'&&m.tool){let t=state.tools.find(x=>x.id===m.tool);if(t){let n=t.ncs.find(x=>x.id===m.nc)||t.ncs[0];if(n&&m.poa){n.poa=m.poa;if(n.state==='Open'){n.state='Escalated';n.escalatedOn=today()}}note11(t,m.notes||t.latestStatus)}}if(end){let meetingId=m.id||uid('mtg'),saved={...clone(m),id:meetingId,status:'Complete',endedAt:nowISO()};state.meetings=state.meetings.filter(x=>x.id!==meetingId);state.meetings.unshift(saved);(m.tasks||[]).filter(x=>x.text).forEach(task=>state.actions.push({id:uid('act'),sourceMeetingId:meetingId,sourceTaskId:task.id,severity:m.type==='Escalation Meeting'?'Critical':'Attention',tool:m.tool||'',text:task.text,owner:task.owner,due:task.due,status:'Open',createdAt:nowISO()}));if(!saveState('MEETING ENDED — MINUTES AND TASKS SAVED'))return;mode='view';meetingDraft=null;route={center:'meeting',sub:'history'};render()}else{
  // Save must persist a draft, not merely update the in-memory editor.
  const id=m.id||`meeting-draft-${m.type.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}-${m.date||today()}`;
  m.id=id;
  const record={...clone(m),id,status:'Draft',savedAt:nowISO()};
  const index=state.meetings.findIndex(x=>x.id===id);
  if(index>=0)state.meetings[index]=record;else state.meetings.unshift(record);
  if(saveState('MEETING DRAFT SAVED'))toast('MEETING SAVED LOCALLY — SYNC STATUS IN HEADER');
}}

function cancelEdit(){if(dirty&&!confirm('Discard unsaved changes?'))return;if(priorityDraftBackup){Object.assign(state,priorityDraftBackup);priorityDraftBackup=null;}let dest=returnRoute;mode='view';toolEditorMode='view';draft=null;meetingDraft=null;dirty=false;selected=null;returnRoute=null;if(dest)route=dest;else if(route.center==='operations'&&route.sub==='intelligenceEdit')route={center:'operations',sub:'live'};else if(route.center==='operations'&&route.sub==='tool')route={center:'operations',sub:'tools'};if(presentationEditorActive)restorePresentationFromToolEditor();render()}
function archiveSelectedTool(){if(!selected)return;if(!confirm(`Archive tool ${selected}? It will leave the active Command Center and remain available under Operations Center → Quarter Archive.`))return;let t=state.tools.find(x=>x.id===selected);if(!t)return;t.toolStatus='Archived';t.archivedAt=nowISO();if(!saveState(`TOOL ${selected} ARCHIVED`))return;mode='view';toolEditorMode='view';draft=null;selected=null;let dest=returnRoute;returnRoute=null;route=dest||{center:'operations',sub:'tools'};render()}
async function deleteSelectedTool(){if(!selected)return;let t=state.tools.find(x=>x.id===selected);if(!t)return;let label=`${t.id} — ${String(t.codename||'').toUpperCase()} / ${t.model||'—'}`;if(!confirm(`DELETE TOOL ${label}?\n\nThis permanently removes the tool from active Command Center data and all derived current views. This cannot be undone unless you restore a backup.`))return;if(!confirm(`FINAL CONFIRMATION — permanently delete tool ${t.id}?`))return;if(window.B7Shared?.isActive?.()){try{await window.B7Shared.deleteSharedTool(t.id)}catch(err){alert('TOOL NOT DELETED. Microsoft List did not confirm removal.\n\n'+err.message);return}}state.tools=state.tools.filter(x=>x.id!==selected);state.config.dailyOrder=(state.config.dailyOrder||[]).filter(id=>id!==selected);for(let k of ['weekday','weekend'])state.priorities[k]=(state.priorities[k]||[]).filter(p=>p.tool!==selected);if(window.B7Shared?.isActive?.()){const saved=window.B7Shared.queueStateSync;window.B7Shared.queueStateSync=()=>Promise.resolve(true);try{saveState(`TOOL ${selected} DELETED`)}finally{window.B7Shared.queueStateSync=saved}}else if(!saveState(`TOOL ${selected} DELETED`))return;mode='view';toolEditorMode='view';draft=null;selected=null;returnRoute=null;route={center:'operations',sub:'tools'};render()}
function startMeeting(type){mode='meeting';meetingDraft=clone(state.meetings.find(m=>m.type===type&&m.date===today()&&m.status==='Draft')||{type,date:today(),tool:'',nc:'',owner:'',notes:'',poa:'',disposition:'TBD',tasks:[]});dirty=false;render()}
function createAction(){modal(`<div class="modal-form"><h2>ADD ACTION</h2><div class="form-grid">${selField('Type','ma-severity',selectOptions(['Critical','Attention','Reminder','Information'],'Attention'),'Attention')}${selField('Related Tool','ma-tool',`<option value="">None</option>${selectOptions(activeTools().map(t=>t.id),'')}`,'')}${field('Assigned To','ma-owner','')}${field('Due Date','ma-due','','date')}<div class="field span4"><label>Action / Reminder</label><textarea id="ma-text"></textarea></div></div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-modal-save-action>SAVE ACTION</button></div></div>`)}
function createReference(){modal(`<div class="modal-form"><h2>ADD REFERENCE</h2><div class="form-grid">${field('Title','mr-title','')}${selField('Category','mr-category',selectOptions(['Troubleshooting','Part Number','Procedure','Shortcut','Options','Checklist','Software','Shipping','Contact','General'],'General'),'General')}${field('Part Number','mr-part','')}${field('Tags','mr-tags','')}<div class="field span4"><label>Notes / Reference</label><textarea id="mr-notes"></textarea></div><div class="field span4"><label>URL / Network File</label><input id="mr-url"></div></div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-modal-save-reference>SAVE REFERENCE</button></div></div>`)}
function exportData(){let blob=new Blob([JSON.stringify(FI_B5?{...state,building:'B5',b5Catalog}:state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${FI_SITE}-FI-V3-${state.environment.replaceAll(' ','-')}-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function screenshotReportTitle(){let date=fmtDate(today());if(route.center==='status')return `${route.sub==='weekend'?'WEEKEND':'WEEKDAY'} MORNING STATUS · ${date}`;if(route.center==='shipping')return `${centerQuarter('shipping')} SHIPPING SCHEDULE · ${date}`;if(route.center==='cycle')return `${centerQuarter('cycle')} CYCLE TIME STATUS · ${date}`;if(route.center==='priority')return `${route.sub==='weekend'?'WEEKEND':'WEEKDAY'} PRIORITIES · ${date}`;if(route.center==='action')return `ACTION CENTER · ${date}`;if(route.center==='reference')return `REFERENCE LIBRARY · ${date}`;if(route.center==='archive')return `ARCHIVE · ${date}`;if(route.center==='search')return `SEARCH · ${date}`;if(route.center==='meeting')return `MEETINGS · ${date}`;if(route.center==='update')return `${route.sub==='daily'?'COMMAND CENTER DAILY UPDATE':'UPDATE'} · ${date}`;if(route.center==='operations'){if(route.sub==='tools'||route.sub==='tool')return `TOOLS · ${date}`;if(route.sub==='daily')return `UPDATE COMMAND CENTER · ${date}`;if(route.sub==='archive')return `TOOL ARCHIVE · ${date}`;return route.sub==='hybrid'?'':`LIVE OPERATIONS · ${date}`;}return `${String(route.center||'COMMAND CENTER').toUpperCase()} · ${date}`}
function screenshot(){
 if(document.body.classList.contains('screenshot-mode'))return;
 if(document.body.classList.contains('presentation-mode'))exitPresentation();
 screenshotRestore={livePaused,snapshotPaused,scrollX:window.scrollX,scrollY:window.scrollY};
 livePaused=true;snapshotPaused=true;
 document.body.classList.add('screenshot-mode');
 const x=document.querySelector('#exitScreenshot');x.classList.remove('hidden');x.setAttribute('aria-label','Exit screenshot mode (Escape)');
 const bar=document.createElement('div');bar.id='cc150-shot-controls';bar.innerHTML='<span>SCREENSHOT MODE · WINDOWS + SHIFT + S TO CAPTURE · ESC TO EXIT</span><button type="button" id="cc150-capture">SAVE PNG</button><button type="button" id="cc150-shot-exit">EXIT</button>';
 document.body.append(bar);bar.querySelector('#cc150-shot-exit').onclick=exitScreenshot;
 bar.querySelector('#cc150-capture').onclick=saveScreenshotPng;
 // Do not rebuild the page: unsaved inputs and draft previews must survive.
 syncLiveCardGeometry();syncStickyShellHeight();window.scrollTo(0,0);
}
async function saveScreenshotPng(){
 const bar=document.querySelector('#cc150-shot-controls');
 const button=bar?.querySelector('#cc150-capture');if(button?.disabled)return;
 if(!navigator.mediaDevices?.getDisplayMedia){alert('PNG capture is unavailable in this browser. Use Windows + Shift + S to capture the page.');return}
 let stream;if(button)button.disabled=true;
 try{
  stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false,preferCurrentTab:true,selfBrowserSurface:'include'});
  const track=stream.getVideoTracks()[0];
  if(track.getSettings().displaySurface!=='browser')throw Error('Select the Command Center browser tab, not a window or screen.');
  const video=document.createElement('video');video.srcObject=stream;video.muted=true;await video.play();
  bar?.classList.add('cc150-capturing');document.querySelector('#exitScreenshot')?.classList.add('cc150-capturing');
  await new Promise(resolve=>setTimeout(resolve,250));
  const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
  canvas.getContext('2d').drawImage(video,0,0);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Image capture failed.');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='FI-Command-Center-'+route.center+'-'+route.sub+'-'+today()+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(error){if(error.name!=='NotAllowedError')alert(error.message+' Use Windows + Shift + S if needed.')}
 finally{if(button)button.disabled=false;stream?.getTracks().forEach(t=>t.stop());bar?.classList.remove('cc150-capturing');document.querySelector('#exitScreenshot')?.classList.remove('cc150-capturing')}
}
function exitScreenshot(){
 document.body.classList.remove('screenshot-mode');document.querySelector('#cc150-shot-controls')?.remove();
 const saved=screenshotRestore;screenshotRestore=null;
 if(saved){livePaused=!!saved.livePaused;snapshotPaused=!!saved.snapshotPaused}
 document.querySelector('#exitScreenshot')?.classList.add('hidden');
 requestAnimationFrame(()=>{syncStickyShellHeight();enforceV115ShellGeometry();fitHeaderGeometry();balancePageNavigation();syncLiveCardGeometry();if(saved)window.scrollTo(saved.scrollX,saved.scrollY)});
}

function fitQuarterSummaryMasters(){/* V7: CSS owns Quarter Summary geometry. No viewport-derived inline sizing. */}

function fitPresentation(){
 if(!document.body.classList.contains('presentation-mode'))return;
 const frame=document.querySelector('.app-frame');if(!frame)return;
 frame.style.zoom='';frame.style.transform='none';frame.style.setProperty('width','100%','important');frame.style.setProperty('height','100dvh','important');frame.style.setProperty('min-width','0','important');frame.style.setProperty('min-height','0','important');
 const editor=route.center==='operations'&&route.sub==='tool';document.documentElement.classList.toggle('presentation-tool-edit',editor);frame.classList.toggle('presentation-tool-scroll',editor);
 document.documentElement.style.overflow=editor?'auto':'hidden';document.body.style.overflow=editor?'auto':'hidden';
 const nav=document.querySelector('#app .presentation-inline-nav');const navHeight=nav?Math.ceil(nav.getBoundingClientRect().height):52;
 const height=Math.max(300,window.innerHeight-navHeight-20);document.documentElement.style.setProperty('--cc-presentation-height',height+'px');
 const stage=document.querySelector('#app>.presentation-tool-only');
 const liveCard=stage?.querySelector(':scope>.cc74-live');
 if(liveCard&&stage.clientWidth&&stage.clientHeight){
   const scale=Math.min(1,stage.clientWidth/1400,stage.clientHeight/875);
   liveCard.style.setProperty('--cc80-presentation-scale',String(scale));
   liveCard.style.setProperty('--cc80-presentation-width',Math.floor(stage.clientWidth/scale)+'px');
   liveCard.style.setProperty('--cc80-presentation-height',Math.floor(stage.clientHeight/scale)+'px');
 }

}

function clearPresentationLayout(){document.documentElement.style.removeProperty('--cc-presentation-height');delete document.documentElement.dataset.presentationEditorScrollInitialized;document.body.classList.remove('presentation-mode','presentation-editor-mode');document.documentElement.classList.remove('presentation-tool-edit','presentation-editor-document');let frame=document.querySelector('.app-frame');if(frame){frame.classList.remove('presentation-tool-scroll');frame.style.removeProperty('zoom');frame.style.removeProperty('transform');frame.style.removeProperty('transform-origin');frame.style.removeProperty('width');frame.style.removeProperty('height');frame.style.removeProperty('min-width');frame.style.removeProperty('min-height');frame.style.removeProperty('max-width');frame.style.removeProperty('max-height');frame.style.removeProperty('left');frame.style.removeProperty('top');frame.style.removeProperty('position')}document.documentElement.style.removeProperty('zoom');document.body.style.removeProperty('zoom');document.documentElement.style.removeProperty('overflow');document.body.style.removeProperty('overflow');document.documentElement.style.removeProperty('overflow-x');document.documentElement.style.removeProperty('overflow-y');document.body.style.removeProperty('overflow-x');document.body.style.removeProperty('overflow-y');document.documentElement.style.removeProperty('width');document.documentElement.style.removeProperty('height');document.body.style.removeProperty('width');document.body.style.removeProperty('height')}
async function presentation(){
  if(route.center!=='operations'||presentationActive)return;
  presentationEditorActive=false;
  if(document.body.classList.contains('screenshot-mode'))exitScreenshot();
  presentationRestore={
    route:{...route},
    quarter:state.quarter,
    summaryQuarter:state.config?.summaryViewQuarter,
    toolQuarter:state.config?.toolViewQuarter,
    toolId:carouselTools()[liveIndex]?.id,
    livePaused,
    snapshotPaused
  };
  livePaused=false;
  snapshotPaused=false;
  if(route.sub==='live')state.config.toolViewQuarter=state.quarter;
  presentationActive=true;
  document.body.classList.add('presentation-mode');
  document.querySelector('#exitScreenshot')?.classList.add('hidden');
  try{
    if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
  }catch(e){}
  if(!presentationActive)return;
  window.scrollTo(0,0);
  render();
  requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));
}

function exitPresentation(){
  const restore=presentationRestore;
  presentationRestore=null;
  presentationActive=false;
  presentationEditorActive=false;
  clearPresentationLayout();

  if(restore){
    if(state.quarter===restore.quarter){
      state.config=state.config||{};
      state.config.summaryViewQuarter=restore.summaryQuarter;
      state.config.toolViewQuarter=restore.toolQuarter;
    }
    livePaused=restore.livePaused;
    snapshotPaused=restore.snapshotPaused;
    // A tool edit stays open in the regular workspace when fullscreen closes.
    if(mode==='view'){
      route={...restore.route};
      const index=carouselTools().findIndex(tool=>tool.id===restore.toolId);
      liveIndex=Math.max(0,index);
    }
  }
  normalizeConsolidatedRoute();
  document.querySelector('#exitScreenshot')?.classList.add('hidden');
  document.querySelector('#screenshotReportTitle')?.remove();
  if(document.fullscreenElement&&document.exitFullscreen){
    try{document.exitFullscreen()?.catch(()=>{})}catch(e){}
  }
  render();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    syncStickyShellHeight();
    window.dispatchEvent(new Event('resize'));
    window.scrollTo(0,0);
  }));
}
function exitDisplayMode(){if(document.body.classList.contains('presentation-mode'))return exitPresentation();return exitScreenshot()}
function closeModal(){modalBase45=null;document.querySelector('#modal').classList.add('hidden');schedule38();document.querySelector('#modalBody').innerHTML=''}
function handoffModal(id,step){let t=state.tools.find(x=>x.id===id);if(!t)return;const alias=t.alias||t.id;modal(`<div class="modal-form handoff-modal"><h2>PACKING / SHIPPING MILESTONES — ${esc(t.id)}</h2><p class="helper">Update the live Packing / Shipping milestones. MST Installation appears only for REGERA and CELESTIQ.</p><div class="field"><label>${esc(alias)} CURRENT SYSTEM STATUS</label><select id="handoff-tool-status">${selectOptions([...new Set([t.toolStatus,'FI','Powered Down','Packing','Shipped'].filter(Boolean))],t.toolStatus)}</select></div><div class="shipping-milestone-editor modal-milestones">${shippingPlanFields(t)}${shippingKeys(t).map(([k,l])=>milestoneEditor(t,k,l,true)).join('')}</div><label class="modal-notes-label">Shipping Notes<textarea id="handoff-notes">${esc(t.shipping.notes||'')}</textarea></label><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn save" data-save-handoffs="${esc(t.id)}">SAVE MILESTONES</button></div></div>`);if(shippingKeys(t).some(([key])=>key===step))requestAnimationFrame(()=>document.querySelector(`#modalBody [data-ms-complete="${step}"]`)?.focus({preventScroll:true}));}
function modal(html){modalBase45=mode==='view'?clone(state):null;stop38();const modalEl=document.querySelector('#modal');if(document.fullscreenElement&&!document.fullscreenElement.contains(modalEl)){document.fullscreenElement.appendChild(modalEl)}document.querySelector('#modalBody').innerHTML=html;applyCustomHeadings(document.querySelector('#modalBody'));let x=document.querySelector('#modalClose');if(x){x.textContent='×';x.title='Close';x.setAttribute('aria-label','Close popup')}document.querySelector('#modal').classList.remove('hidden');requestAnimationFrame(()=>{bindEditableComboControls();x?.focus({preventScroll:true})})}

function applyUniversalComboSelection(select){
  if(!select)return;
  const root=select.closest('[data-universal-combo-root]');
  const input=root?.querySelector('[data-universal-combo-input]');
  const value=String(select.value||'');
  if(!input||!value){select.value='';return;}
  input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
  if(input.dataset.toolField==='toolType')refreshModelChoicesForType(input,{clearInvalid:true});
  dirty=true;
  select.value='';
}
window.B7ComboPick=applyUniversalComboSelection;
function bindEditableComboControls(scope=document){
  scope.querySelectorAll('[data-universal-combo-root]').forEach(root=>{
    const input=root.querySelector('[data-universal-combo-input]');
    const select=root.querySelector('[data-universal-combo-select]');
    if(!input||!select)return;
    // Assign properties instead of stacking listeners across repeated renders/modals.
    select.onchange=()=>applyUniversalComboSelection(select);
    if(input.dataset.toolField==='toolType'){
      input.oninput=()=>refreshModelChoicesForType(input,{clearInvalid:false});
      input.onchange=()=>refreshModelChoicesForType(input,{clearInvalid:true});
    }
  });
}
function bindToolIntelligenceInputs(scope=document){
  scope.querySelectorAll('.tool-editor .tool-intelligence-inputs').forEach(section=>{
    if(section.dataset.intelligenceBound)return;
    section.dataset.intelligenceBound='1';
    const editor=section.closest('.tool-editor');
    const prefix=editor.dataset.toolPrefix||'tf';
    const get=key=>editor.querySelector('#'+prefix+'-'+key);
    const type=get('code'),status=get('status'),ship=get('ship');
    const packing=section.querySelector('.tool-milestones');
    const card=editor.closest('[data-daily]');
    const source=card?state.tools.find(t=>t.id===card.dataset.daily):draft;
    const shipping=clone(source?.shipping||{completed:{}});
    shipping.completed=shipping.completed||{};
    const readMilestones=()=>{
      packing.querySelectorAll('[data-ms-plan]:not([readonly])').forEach(el=>shipping[el.dataset.msPlan]=el.value||'');
      packing.querySelectorAll('[data-ms-complete]').forEach(el=>{
        const actual=packing.querySelector(`[data-ms-actual="${el.dataset.msComplete}"]`);
        shipping.completed[el.dataset.msComplete]=el.checked?(actual?.value||today()):'';
      });
    };
    const refreshPlan=()=>{
      readMilestones();
      const current={...source,codename:type.value,toolStatus:status.value,shipDate:ship.value,shipping};
      packing.innerHTML=shippingPlanFields(current)+shippingKeys(current).map(([key,label])=>milestoneEditor(current,key,label,true)).join('');
      const actual=get('actual-ship'),actualField=section.querySelector('[data-intelligence-shipped-field]');
      if(actualField){actualField.hidden=status.value!=='Shipped';}
    };
    const refreshChecklistOptions=()=>{
      const current={codename:type.value};
      for(const select of [get('check'),get('micro')]){
        const previous=select.value;
        const value=checklistIndex(current,previous)>=0?previous:'';
        select.innerHTML=option('','NOT SET',value)+routeOptions(current,value);
      }
      refreshPlan();
    };
    type?.addEventListener('change',refreshChecklistOptions);
    ship?.addEventListener('change',refreshPlan);
    status?.addEventListener('change',refreshPlan);
    packing?.addEventListener('change',event=>{
      const el=event.target;
      if(el.matches('[data-ms-complete]')){
        const actual=packing.querySelector(`[data-ms-actual="${el.dataset.msComplete}"]`);
        if(actual)actual.value=el.checked?(actual.value||today()):'';
      }
      if(el.matches('[data-ms-actual]')){
        const check=packing.querySelector(`[data-ms-complete="${el.dataset.msActual}"]`);
        if(check)check.checked=!!el.value;
      }
      dirty=true;
    });
    section.addEventListener('click',event=>{
      const add=event.target.closest('#addNc,[data-add-nc-tool]');
      const remove=event.target.closest('[data-remove-nc]');
      if(!add&&!remove)return;
      event.preventDefault();event.stopImmediatePropagation();
      const list=section.querySelector('.tool-intelligence-ncs');
      if(add){
        list.querySelector('.nc-empty')?.remove();
        list.insertAdjacentHTML('beforeend',ncFormRows({ncs:[{id:'',state:'Open',opened:today(),blocking:false}]}));
      }else if(confirm('Remove this NC?'))remove.closest('.nc-edit-row')?.remove();
      else return;
      list.querySelectorAll('.nc-edit-row').forEach((row,i)=>{row.dataset.nc=String(i);row.querySelector('.nc-edit-order').textContent=i+1});
      if(!list.querySelector('.nc-edit-row'))list.innerHTML=ncFormRows({ncs:[]});
      dirty=true;
    });
    section.addEventListener('input',()=>{dirty=true});
  });
}
function bindInputs(){bindEditableComboControls();bindIntelligenceEditor();bindToolIntelligenceInputs();document.querySelectorAll('input,select,textarea').forEach(x=>{if(!x.closest('#b7-lamp-menu'))x.addEventListener('input',()=>{if(mode!=='view')dirty=true})});let tsp=document.querySelector('[data-tool-specific-photo-upload]');if(tsp)tsp.onchange=()=>{let file=tsp.files&&tsp.files[0];if(!file)return;if(file.size>1200000){alert('Please use a tool photo smaller than 1.2 MB.');tsp.value='';return}let reader=new FileReader();reader.onload=()=>{if(!draft)return;draft.toolPhoto=String(reader.result||'');dirty=true;renderToolEditorPage()};reader.readAsDataURL(file)};let tsc=document.querySelector('[data-tool-specific-photo-clear]');if(tsc)tsc.onclick=()=>{if(!draft)return;draft.toolPhoto='';dirty=true;renderToolEditorPage()};let g=document.querySelector('#globalSearch');if(g){g.value=window.__b7Search||'';let toolSearchText=t=>{let add=t.waferTracking?.additional||{},parts=[JSON.stringify(t),t.reducedProcess||String(t.process||'').toLowerCase().includes('reduced')?'reduced process':'full process',Number(add.shiny)>0?'extra shiny wafers':'',Number(add.haze)>0?'extra haze wafers':'',Number(add.dsw65)>0?'extra dsw65 wafers':'',Number(add.dsw65f)>0?'extra dsw65f wafers':'',String(t.currentChecklist||'').replace(/_/g,' ')];return parts.join(' ').toLowerCase()};let matchesTool=(t,q)=>{let text=toolSearchText(t),terms=q.split(/\s+/).filter(Boolean);if((q.includes('150')&&q.includes('checklist'))&&!String(t.currentChecklist||'').includes('_150_'))return false;if(q.includes('reduced')&&!(t.reducedProcess||String(t.process||'').toLowerCase().includes('reduced')))return false;if(q.includes('extra')&&q.includes('shiny')&&!(Number(t.waferTracking?.additional?.shiny)>0))return false;if(q.includes('extra')&&q.includes('haze')&&!(Number(t.waferTracking?.additional?.haze)>0))return false;if(q.includes('extra')&&q.includes('dsw65f')&&!(Number(t.waferTracking?.additional?.dsw65f)>0))return false;if(q.includes('extra')&&q.includes('dsw65')&&!q.includes('dsw65f')&&!(Number(t.waferTracking?.additional?.dsw65)>0))return false;return terms.every(x=>text.includes(x))};let toolRow=(t,arch=false)=>{let add=t.waferTracking?.additional||{},extras=[['S',add.shiny],['H',add.haze],['D65',add.dsw65],['D65F',add.dsw65f]].filter(x=>Number(x[1])>0).map(x=>x[0]+':'+x[1]).join(' · ');return `<div class="search-result tool-search-result" role="button" tabindex="0" ${arch?`data-archived-tool="${esc(t.id)}"`:`data-search-tool="${esc(t.id)}" onclick="event.stopPropagation();window.B7Core.openTool(this.dataset.searchTool);return false"`}><b>TOOL ${esc(t.id)}</b><span>${esc(t.codename)} · ${esc(t.model)} · ${esc(t.customer||'NO CUSTOMER')}</span><small>${esc(t.currentChecklist||'NO CHECKLIST')} · ${esc(t.toolStatus)}${t.reducedProcess?' · REDUCED PROCESS':''}${extras?' · EXTRA WAFERS '+esc(extras):''}</small></div>`};let run=()=>{let q=g.value.toLowerCase().trim();window.__b7Search=g.value;let current=[],archived=[],other=[];if(q){state.tools.filter(t=>t.toolStatus!=='Archived').forEach(t=>{if(matchesTool(t,q))current.push(toolRow(t,false))});state.tools.filter(t=>t.toolStatus==='Archived').forEach(t=>{if(matchesTool(t,q))archived.push(toolRow(t,true))});Object.values(state.config?.quarterArchives||{}).forEach(a=>(a.tools||[]).forEach(t=>{if(matchesTool(t,q)&&!archived.some(x=>x.includes(`TOOL ${esc(t.id)}</b>`)))archived.push(toolRow(t,true))}));state.meetings.forEach(m=>{if(JSON.stringify(m).toLowerCase().includes(q))other.push(`<div class="search-result" data-search-meeting="${esc(m.id)}"><b>MEETING</b> · ${esc(m.type)} · ${esc(m.tool||fmtDate(m.date)||'')}</div>`)});state.actions.forEach(a=>{if(JSON.stringify(a).toLowerCase().includes(q))other.push(`<div class="search-result" data-search-action="${esc(a.id)}"><b>ACTION</b> · ${esc(a.text)}</div>`)})}let total=current.length+archived.length+other.length;document.querySelector('#searchResults').innerHTML=q?`<div class="search-count">${total} RESULT${total===1?'':'S'} FOR “${esc(g.value)}”</div><section class="search-result-group current-search-results"><h3>CURRENT TOOLS · ${current.length}</h3>${current.join('')||'<p class="muted">No current tools match.</p>'}</section><section class="search-result-group archive-search-results"><h3>ARCHIVE TOOLS · ${archived.length}</h3>${archived.join('')||'<p class="muted">No archived tools match.</p>'}</section>${other.length?`<section class="search-result-group"><h3>OTHER RECORDS · ${other.length}</h3>${other.join('')}</section>`:''}`:''};let sb=document.querySelector('#globalSearchButton');if(sb)sb.onclick=run;g.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();run()}};if(window.__b7Search)run()}let pa=document.querySelector('#priorityAnchor');if(pa)pa.onchange=()=>{state.priorityMeta[route.sub].anchor=pa.value;dirty=true;let t=document.querySelector('#priorityRangeTitle');if(t)t.textContent=priorityTitle(route.sub)};let rs=document.querySelector('#refSearch');if(rs)rs.oninput=()=>{let q=rs.value.toLowerCase();document.querySelectorAll('.ref-row').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(q)?'':'none')};let ah=document.querySelector('#actionHistorySearch');if(ah)ah.oninput=()=>{let q=ah.value.toLowerCase();document.querySelectorAll('.action-list .action-card').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(q)?'':'none')};let f=document.querySelector('#importFile');if(f)f.onchange=async()=>{try{const incoming=JSON.parse(await f.files[0].text());
 if(!Array.isArray(incoming?.tools)||(incoming.building==='B5')!==FI_B5)throw Error('Select a backup from '+FI_SITE);
 if(FI_B5){
   validateB5Catalog(incoming.b5Catalog);
   if(!confirm('Replace local B5 data and tool catalog with this backup?'))return;
   localStorage.setItem(PROD_KEY,JSON.stringify({...incoming,environment:'PRODUCTION'}));window.fiSetupDirty=false;location.reload();return;
 }
 state=normalize(incoming);if(!saveState('JSON DATA IMPORTED'))return;render()}catch(e){alert('Import failed: '+e.message)}};let sf=document.querySelector('#importSharedFile');if(sf)sf.onchange=async()=>{try{let data=JSON.parse(await sf.files[0].text());if(!confirm('RESTORE SHARED BACKUP will replace every current Microsoft List row with the selected backup. A pre-restore backup will download first. Continue?'))return;let out=await window.B7Shared?.restoreSharedBackup?.(data);if(out?.state&&Array.isArray(out.state.tools))window.B7ApplySharedScenario?.(out.state);toast('✓ SHARED BACKUP RESTORED · '+(out?.count||0)+' ROWS');render()}catch(e){alert('Shared restore failed: '+e.message)}finally{sf.value=''}}}

// V4.2 hard routing bridge. Inline card/button handlers call this object directly,
// then the editor functions re-assert their state on the next event-loop tick. This prevents
// any legacy delegated navigation handler from switching to Update Center and clearing the
// selected tool/create mode afterwards.
window.B7Core={
  openTool:(id)=>openTool(String(id||'')),
  addTool:()=>addTool(),
  saveTool:()=>saveCurrent(),
  cancelTool:()=>cancelEdit(),
  savePresentationTool:()=>savePresentationToolOverlay(),
  cancelPresentationTool:()=>cancelPresentationToolOverlay()
};

// V6.5.68 hard-routed page action API. These handlers are called directly by
// Operations pagebar buttons, bypassing legacy delegated click paths entirely.
// This makes the Tools and Live Operations action bars deterministic.


// V6.5.70 authoritative Operations page-action API.  Live Operations and Tools
// use direct controls so their actions do not depend on legacy delegated routing.
window.B7Nav70={
  action:(e,a)=>{e?.preventDefault?.();e?.stopImmediatePropagation?.();
    if(a==='verifyTools'){route={center:'admin',sub:'audit'};mode='view';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;returnRoute=null;render();return false}
    if(a==='updateAll'){returnRoute=clone(route);dailyContext='weekday';route={center:'operations',sub:'daily'};dailyWorkspaceSection='visual';mode='edit';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;render();return false}
    if(a==='addTool'){addTool();return false}
    if(a==='shot'){screenshot();return false}
    return false;
  },
  jumpToolType:(select)=>{let id=String(select?.value||'');if(!id)return false;let target=document.getElementById(id);if(target){let shellH=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-shell-height'))||0;let y=target.getBoundingClientRect().top+window.scrollY-shellH-8;window.scrollTo({top:Math.max(0,y),behavior:'smooth'})}select.value='';return false},
  jumpUTID:(select)=>{let id=String(select?.value||'').trim();if(!id)return false;let target=[...document.querySelectorAll('.daily-card[data-daily]')].find(x=>String(x.dataset.daily||'')===id);if(target){let shellH=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-shell-height'))||0;let y=target.getBoundingClientRect().top+window.scrollY-shellH-10;window.scrollTo({top:Math.max(0,y),behavior:'smooth'});document.querySelectorAll('.daily-card.utid-jump-highlight').forEach(x=>x.classList.remove('utid-jump-highlight'));target.classList.add('utid-jump-highlight');window.setTimeout(()=>target.classList.remove('utid-jump-highlight'),1800)}select.value='';return false}
};
window.B7PageActions={
  verifyTools:(e)=>{e?.preventDefault?.();e?.stopPropagation?.();route={center:'admin',sub:'audit'};mode='view';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;returnRoute=null;render();return false},
  updateAll:(e)=>{e?.preventDefault?.();e?.stopPropagation?.();returnRoute=clone(route);dailyContext='weekday';route={center:'operations',sub:'daily'};dailyWorkspaceSection='visual';mode='edit';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;render();return false},
  addTool:(e)=>{e?.preventDefault?.();e?.stopPropagation?.();addTool();return false},
  screenshot:(e)=>{e?.preventDefault?.();e?.stopPropagation?.();screenshot();return false},
  toggleToolType:(e,btn)=>{e?.preventDefault?.();e?.stopPropagation?.();let menu=btn?.closest?.('[data-tool-type-menu]');if(!menu)return false;let open=!menu.classList.contains('open');document.querySelectorAll('[data-tool-type-menu].open').forEach(x=>{x.classList.remove('open');x.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false')});if(open){positionToolTypeMenu(menu);menu.classList.add('open');btn.setAttribute('aria-expanded','true')}return false},
  jumpToolType:(e,btn)=>{e?.preventDefault?.();e?.stopPropagation?.();let target=document.getElementById(btn?.dataset?.toolTypeTarget||'');let menu=btn?.closest?.('[data-tool-type-menu]');menu?.classList.remove('open');menu?.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false');if(target){let shellH=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-shell-height'))||0;let y=target.getBoundingClientRect().top+window.scrollY-shellH-8;window.scrollTo({top:Math.max(0,y),behavior:'smooth'})}return false}
};

// V4.1 direct bindings for the two highest-priority workflows.
// These are intentionally attached after every render so Add Tool and Tool Edit do not
// depend on delegated navigation state.  They stop propagation before the document-level
// handlers can switch centers without preserving the selected tool/editor mode.
function bindCoreInteractions(){
  document.querySelectorAll('[data-packing-toggle][data-handoff-step]').forEach(el=>{
    el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();toggleLivePackingStep(el.dataset.packingToggle,el.dataset.handoffStep)},{capture:true});
  });
  document.querySelectorAll('[data-intelligence-edit]').forEach(el=>{el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();openIntelligenceEditor(el.dataset.intelligenceEdit)},{capture:true})});
  // Direct-edit controls are bound on the rendered Universal Tool Card itself so
  // Live Operations and full-screen Presentation Mode use the exact same interaction path.
  document.querySelectorAll('[data-direct-identity][data-identity-tool]').forEach(el=>{
    el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();identityEditModal(el.dataset.identityTool,el.dataset.directIdentity);},{capture:true});
    el.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();identityEditModal(el.dataset.identityTool,el.dataset.directIdentity);},{capture:true});
  });
  document.querySelectorAll('[data-direct-indicator][data-indicator-tool]').forEach(el=>{
    el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();indicatorControlModal(el.dataset.indicatorTool,el.dataset.directIndicator);},{capture:true});
    el.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();indicatorControlModal(el.dataset.indicatorTool,el.dataset.directIndicator);},{capture:true});
  });
  document.querySelectorAll('[data-direct-priority]').forEach(el=>{
    el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();directPriorityModal(el.dataset.directPriority);},{capture:true});
    el.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();directPriorityModal(el.dataset.directPriority);},{capture:true});
  });

  // Quick card fields (including Lamp Hours) use the same direct path in Live Operations and Presentation Mode.
  document.querySelectorAll('[data-quick-field][data-quick-tool]').forEach(el=>{
    el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();quickCardFieldModal(el.dataset.quickTool,el.dataset.quickField);},{capture:true});
    el.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();quickCardFieldModal(el.dataset.quickTool,el.dataset.quickField);},{capture:true});
  });

  document.querySelectorAll('[data-open-tool],[data-tool],[data-search-tool],[data-alert-tool]').forEach(el=>{
    if(el.matches('button,input,select,textarea,a'))return;
    el.addEventListener('click',e=>{
      // Embedded controls such as VIEW ALL must keep their own action.
      if(e.target.closest('button,input,select,textarea,a,[data-fi-checklists],[data-lead-tasks],[data-carousel]'))return;
      const id=el.dataset.openTool||el.dataset.tool||el.dataset.searchTool||el.dataset.alertTool;
      if(!id)return;
      e.preventDefault();e.stopImmediatePropagation();openTool(id);
    },{capture:true});
    el.addEventListener('keydown',e=>{
      if(!['Enter',' '].includes(e.key))return;
      const id=el.dataset.openTool||el.dataset.tool||el.dataset.searchTool||el.dataset.alertTool;
      if(!id)return;
      e.preventDefault();e.stopImmediatePropagation();openTool(id);
    },{capture:true});
  });
}

// V11.17.77: Route direct card edits at document capture phase before a
// parent Universal Tool Card can consume the event and open the full editor.
// Only direct-edit targets are intercepted; all other card navigation is retained.
document.addEventListener('click',function(e){
  const target=e.target.closest('[data-direct-identity][data-identity-tool], [data-direct-indicator][data-indicator-tool], [data-direct-priority], [data-quick-field][data-quick-tool]');
  if(!target || e.target.closest('#modal'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(target.hasAttribute('data-direct-identity'))return identityEditModal(target.dataset.identityTool,target.dataset.directIdentity);
  if(target.hasAttribute('data-direct-indicator'))return indicatorControlModal(target.dataset.indicatorTool,target.dataset.directIndicator);
  if(target.hasAttribute('data-direct-priority'))return directPriorityModal(target.dataset.directPriority);
  return quickCardFieldModal(target.dataset.quickTool,target.dataset.quickField);
},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-main-presentation]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(route.center!=='operations'||!['live','summary'].includes(route.sub)){route={center:'operations',sub:'live'};mode='view';render()}presentation();},{capture:true});
document.addEventListener('click',e=>{const b=e.target.closest('[data-presentation-view]');if(!b||!presentationActive)return;e.preventDefault();e.stopImmediatePropagation();route={center:'operations',sub:b.dataset.presentationView==='hybrid'?'hybrid':b.dataset.presentationView==='summary'?'summary':'live'};mode='view';render();requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));},{capture:true});
document.addEventListener('click',e=>{const btn=e.target.closest('#mainNav button[data-center]');if(!btn)return;e.preventDefault();e.stopImmediatePropagation();go(btn.dataset.center);},{capture:true});
// Stable core navigation: tool/status cards are first-class drill-down targets.
document.addEventListener('click',e=>{
  const interactive=e.target.closest('button,select,input,textarea,a');
  if(interactive)return;
  const toolTarget=e.target.closest('[data-open-tool],[data-tool],[data-search-tool],[data-alert-tool]');
  if(toolTarget){
    const id=toolTarget.dataset.openTool||toolTarget.dataset.tool||toolTarget.dataset.searchTool||toolTarget.dataset.alertTool;
    if(id){e.preventDefault();e.stopPropagation();openTool(id);return;}
  }
  const source=e.target.closest('[data-source-center]');
  if(source){e.preventDefault();e.stopPropagation();go(source.dataset.sourceCenter,source.dataset.sourceSub||undefined);}
},true);
document.addEventListener('keydown',e=>{
  if(!['Enter',' '].includes(e.key))return;
  const identity=e.target.closest('[data-direct-identity][data-identity-tool]');
  if(identity){e.preventDefault();identityEditModal(identity.dataset.identityTool,identity.dataset.directIdentity);return;}
  const direct=e.target.closest('[data-direct-indicator][data-indicator-tool]');
  if(direct){e.preventDefault();indicatorControlModal(direct.dataset.indicatorTool,direct.dataset.directIndicator);return;}
  const el=e.target.closest('[data-open-tool],[data-tool],[data-search-tool],[data-alert-tool],[data-source-center]');
  if(!el)return;
  e.preventDefault();
  const id=el.dataset.openTool||el.dataset.tool||el.dataset.searchTool||el.dataset.alertTool;
  if(id)return openTool(id);
  if(el.dataset.sourceCenter)return go(el.dataset.sourceCenter,el.dataset.sourceSub||undefined);
});
// Presentation Mode keeps the finalized Universal Tool Card interactive only where explicitly intended.
// Handle Tool Badge Control before the presentation click shield so the same control path works
// in Live Operations, Tools pages, and full-screen Presentation Mode.
document.addEventListener('click',e=>{
  if(!document.body.classList.contains('presentation-mode'))return;
  const identity=e.target.closest('[data-direct-identity][data-identity-tool]');
  if(identity){
    e.preventDefault();
    e.stopImmediatePropagation();
    identityEditModal(identity.dataset.identityTool,identity.dataset.directIdentity);
    return;
  }
  const direct=e.target.closest('[data-direct-indicator][data-indicator-tool]');
  if(direct){
    e.preventDefault();
    e.stopImmediatePropagation();
    indicatorControlModal(direct.dataset.indicatorTool,direct.dataset.directIndicator);
    return;
  }
  const priority=e.target.closest('[data-direct-priority]');
  if(priority){
    e.preventDefault();
    e.stopImmediatePropagation();
    directPriorityModal(priority.dataset.directPriority);
    return;
  }
  const quick=e.target.closest('[data-quick-field][data-quick-tool]');
  if(quick){
    e.preventDefault();
    e.stopImmediatePropagation();
    quickCardFieldModal(quick.dataset.quickTool,quick.dataset.quickField);
    return;
  }
  const control=e.target.closest('[data-indicator-control]');
  if(control){
    e.preventDefault();
    e.stopImmediatePropagation();
    const id=control.dataset.indicatorControl||'';
    const sel=document.querySelector(`[data-indicator-picker="${CSS.escape(id)}"]`);
    const key=sel?.value||'';
    if(!key){toast('SELECT A BADGE FIRST');return;}
    indicatorControlModal(id,key);
    return;
  }
},true);


/* V6.5.69 Operations Navigation Clean Rewrite
   One capture-phase router owns Operations page-action clicks.  The legacy
   document delegate remains for the rest of the application but never sees
   these nav69 actions. */
document.addEventListener('click',e=>{
  const shot=e.target.closest?.('#mainNav button');if(shot&&(shot.dataset.act==='shot'||shot.dataset.nav69Action==='shot'||shot.textContent.trim()==='SCREENSHOT')){e.preventDefault();e.stopImmediatePropagation();screenshot();return;}
  const action=e.target.closest?.('[data-nav69-action]');
  if(action){
    e.preventDefault();e.stopImmediatePropagation();
    const a=action.dataset.nav69Action;
    if(a==='verifyTools'){route={center:'admin',sub:'audit'};mode='view';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;returnRoute=null;render();return;}
    if(a==='updateAll'){returnRoute=clone(route);dailyContext='weekday';route={center:'operations',sub:'daily'};dailyWorkspaceSection='visual';mode='edit';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;render();return;}
    if(a==='addTool'){addTool();return;}
    if(a==='shot'){screenshot();return;}
  }
  const toggle=e.target.closest?.('#pageActions [data-tool-type-toggle]');
  if(toggle){
    e.preventDefault();e.stopImmediatePropagation();
    const menu=toggle.closest('[data-tool-type-menu]'); if(!menu)return;
    const open=!menu.classList.contains('open');
    document.querySelectorAll('[data-tool-type-menu].open').forEach(x=>{x.classList.remove('open');x.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false')});
    if(open){positionToolTypeMenu(menu);menu.classList.add('open');toggle.setAttribute('aria-expanded','true')}
    return;
  }
  const item=e.target.closest?.('#pageActions [data-tool-type-target]');
  if(item){
    e.preventDefault();e.stopImmediatePropagation();
    const target=document.getElementById(item.dataset.toolTypeTarget||'');
    const menu=item.closest('[data-tool-type-menu]');menu?.classList.remove('open');menu?.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false');
    if(target){const shellH=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-shell-height'))||0;const y=target.getBoundingClientRect().top+window.scrollY-shellH-8;window.scrollTo({top:Math.max(0,y),behavior:'smooth'})}
    return;
  }
},true);

// V6.5.74 Presentation editor action parity lock.
// Modal SAVE/CANCEL actions are handled in capture phase before the Presentation
// click shield. This guarantees that tool-information fields, Lamp Hours,
// Priority, and operational badges use the same underlying save functions as
// the regular Universal Tool Card, even while full-screen Presentation Mode is active.
document.addEventListener('click',e=>{
  if(!document.body.classList.contains('presentation-mode'))return;
  const cancel=e.target.closest('[data-modal-cancel]');
  if(cancel){e.preventDefault();e.stopImmediatePropagation();closeModal();return;}
  const identitySave=e.target.closest('[data-save-direct-identity]');
  if(identitySave){e.preventDefault();e.stopImmediatePropagation();saveDirectIdentity(identitySave.dataset.saveDirectIdentity,identitySave.dataset.identityKey);return;}
  const indicatorSave=e.target.closest('[data-save-indicator]');
  if(indicatorSave){e.preventDefault();e.stopImmediatePropagation();saveIndicatorUpdate(indicatorSave.dataset.saveIndicator,indicatorSave.dataset.indicatorKey);return;}
  const quickSave=e.target.closest('[data-save-quick-field]');
  if(quickSave){e.preventDefault();e.stopImmediatePropagation();saveQuickCardField(quickSave.dataset.saveQuickField,quickSave.dataset.quickKey);return;}
  const prioritySave=e.target.closest('[data-save-direct-priority]');
  if(prioritySave){e.preventDefault();e.stopImmediatePropagation();saveDirectPriority(prioritySave.dataset.saveDirectPriority);return;}
  const tasksSave=e.target.closest('[data-save-next-system-tasks]');
  if(tasksSave){e.preventDefault();e.stopImmediatePropagation();saveNextSystemTasks(tasksSave.dataset.saveNextSystemTasks);return;}
},true);

document.addEventListener('pointerdown',e=>{if(e.target.closest('#modal:not(.hidden)'))e.stopPropagation();},true);
const PRESENTATION_INTERACTIVE='#badgeHost37,[data-tool],[data-detail35],[data-group27],[data-equipment-open],[data-opt-open],[data-kit-open],#editor27,[data-progress26],[data-cycle14],[data-edit13],[data-intelligence-edit],[data-tasks159],[data-presentation-exit],[data-presentation-tool-quarter],[data-summary-quarter],[data-presentation-view],[data-carousel],[data-snapshot],[data-reveal],[data-status-drilldown],[data-carousel-jump],[data-next-system-tasks],[data-save-next-system-tasks],[data-lead-tasks],[data-save-lead-tasks],[data-indicator-picker],[data-indicator-control],[data-direct-indicator],[data-direct-identity],[data-direct-priority],[data-save-direct-priority],[data-save-direct-identity],[data-save-indicator],[data-quick-field],[data-save-quick-field],[data-open-tool],[data-handoffs],[data-packing-toggle],[data-forecast-checklist],[data-select-forecast-checklist],[data-modal-cancel],#modalClose,#indicator-state,#indicator-availability,#indicator-value,#indicator-driver,#mu-launch,#mu-panel,#mu-panel *,.live-status-drilldown,.status-drilldown-modal,.status-drilldown-list,.status-drilldown-row,.modal,.modal-card,.modal-card #modalBody,.modal-card select,.modal-card input,.modal-card button,[data-universal-combo-select],[data-universal-combo-input],[data-universal-combo-root],.forecast-picker-list,.forecast-picker-row';
document.addEventListener('click',e=>{if(e.target.closest?.('#presentationToolOverlay'))return;const presentationToolEdit=document.body.classList.contains('presentation-mode')&&route.center==='operations'&&route.sub==='tool';if(document.body.classList.contains('presentation-mode')&&!presentationToolEdit&&!e.target.closest(PRESENTATION_INTERACTIVE)){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('#presentationToolOverlay'))return;const presentationToolEdit=document.body.classList.contains('presentation-mode')&&route.center==='operations'&&route.sub==='tool';if(document.body.classList.contains('presentation-mode')&&!presentationToolEdit&&!e.target.closest(PRESENTATION_INTERACTIVE)){e.preventDefault();e.stopImmediatePropagation()}},true);
function handlePresentationExitClick(event){
  if(!event.target.closest('[data-presentation-exit]')||!document.body.classList.contains('presentation-mode'))return;
  event.preventDefault();
  exitPresentation();
}
document.addEventListener('click',handlePresentationExitClick);

document.addEventListener('click',e=>{
  const toggle=e.target.closest('[data-tool-type-toggle]');
  if(toggle){
    e.preventDefault();e.stopPropagation();
    const menu=toggle.closest('[data-tool-type-menu]');
    const open=!menu.classList.contains('open');
    document.querySelectorAll('[data-tool-type-menu].open').forEach(x=>{x.classList.remove('open');x.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false')});
    if(open){positionToolTypeMenu(menu);menu.classList.add('open');toggle.setAttribute('aria-expanded','true')}
    return;
  }
  const item=e.target.closest('[data-tool-type-target]');
  if(item){
    e.preventDefault();e.stopPropagation();
    const target=document.getElementById(item.dataset.toolTypeTarget);
    item.closest('[data-tool-type-menu]')?.classList.remove('open');
    item.closest('[data-tool-type-menu]')?.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false');
    if(target){let shellH=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-shell-height'))||0,y=target.getBoundingClientRect().top+window.scrollY-shellH-8;window.scrollTo({top:Math.max(0,y),behavior:'smooth'})};
    return;
  }
  if(!e.target.closest('[data-tool-type-menu]'))document.querySelectorAll('[data-tool-type-menu].open').forEach(x=>{x.classList.remove('open');x.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false')});
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&presentationToolOverlayActive){e.preventDefault();cancelPresentationToolOverlay();return}if(e.key==='Escape')document.querySelectorAll('[data-tool-type-menu].open').forEach(x=>{x.classList.remove('open');x.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false')})});
document.addEventListener('pointerover',e=>{let menu=e.target.closest?.('[data-tool-type-menu]');if(menu)positionToolTypeMenu(menu)});

window.B7PresentationToolQuarter=(q,e)=>{if(e){e.preventDefault();e.stopImmediatePropagation()}presentationActive=true;state.config=state.config||{};state.config.toolViewQuarter=String(q||state.quarter);state.config.summaryViewQuarter=String(q||state.quarter);liveIndex=0;route={center:'operations',sub:'live'};mode='view';render();requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));return false};
document.addEventListener('click',e=>{const b=e.target.closest('[data-presentation-tool-quarter]');if(!b||!document.body.classList.contains('presentation-mode'))return;window.B7PresentationToolQuarter(b.dataset.presentationToolQuarter,e);},{capture:true});
window.B7PresentationQuarterSwitch=(q,e)=>{if(e){e.preventDefault();e.stopImmediatePropagation()}if(!document.body.classList.contains('presentation-mode')&&!presentationActive)return false;presentationActive=true;state.config=state.config||{};state.config.summaryViewQuarter=String(q||state.quarter);state.config.toolViewQuarter=String(q||state.quarter);route={center:'operations',sub:'summary'};mode='view';render();requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));return false};
document.addEventListener('click',e=>{const b=e.target.closest('[data-summary-quarter]');if(!b||!document.body.classList.contains('presentation-mode'))return;window.B7PresentationQuarterSwitch(b.dataset.summaryQuarter,e);},{capture:true});
let b782ArchiveGroup=[],b782ArchiveIndex=0;
function b782ArchiveModal(){const t=b782ArchiveGroup[b782ArchiveIndex];if(!t)return;const row=(label,value)=>`<div class="b782-archive-field"><small>${esc(label)}</small><strong>${esc(String(value||'—'))}</strong></div>`;
 const track=t.equipmentTracking||t.computerTracking||{},components=t.componentTracking||{};
 modal(`<div class="b782-archive-modal"><h2>ARCHIVED TOOL CAROUSEL · READ ONLY</h2><div class="b782-archive-controls"><button class="btn" data-b782-archive-nav="prev">◀ PREVIOUS</button><strong>${b782ArchiveIndex+1} OF ${b782ArchiveGroup.length}</strong><button class="btn" data-b782-archive-nav="next">NEXT ▶</button></div><h2>${esc(t.id)} · ${esc(t.codename||'')} · ${esc(t.model||'')}</h2><div class="b782-archive-grid">${row('QUARTER',t.originalQuarter||t.quarter)}${row('CUSTOMER',t.customer)}${row('DRIVER',t.driver)}${row('SHIP DATE',fmtDate(t.shipDate))}${row('STATUS AT ARCHIVE',t.quarterCloseStatus||t.preArchiveStatus||t.finalStatus||'NOT VERIFIED')}${row('FINAL CHECKLIST',t.currentChecklist)}${row('FI HANDOFF',t.fiHandoffDate)}${row('ACTUAL SHIP DATE',t.shipping?.actualShipDate||t.actualShipDate||t.shippedDate)}${row('SYSTEM WAFERS',JSON.stringify(t.waferTracking?.additional||{}))}${row('COMPUTER TRACKING',JSON.stringify(track).slice(0,700))}${row('COMPONENT TRACKING',JSON.stringify(components).slice(0,700))}${row('NOTES',t.latestStatus||t.notes)}</div><p class="b752-legend">Historical data shown exactly as available in the archived record. Missing pre-archive values are not inferred. This viewer does not edit archived data.</p></div>`)
}
document.addEventListener('click',e=>{let nav=e.target.closest('[data-b782-archive-nav]'),item=e.target.closest('[data-archived-tool]');if(!nav&&!item)return;e.preventDefault();e.stopImmediatePropagation();if(item){let t=state.tools.find(x=>x.id===item.dataset.archivedTool&&x.toolStatus==='Archived');if(!t)return;let q=t.quarter||t.originalQuarter;b782ArchiveGroup=state.tools.filter(x=>x.toolStatus==='Archived'&&(x.quarter||x.originalQuarter)===q).sort((a,b)=>String(a.id).localeCompare(String(b.id)));b782ArchiveIndex=Math.max(0,b782ArchiveGroup.findIndex(x=>x.id===t.id));}else if(b782ArchiveGroup.length)b782ArchiveIndex=(b782ArchiveIndex+(nav.dataset.b782ArchiveNav==='next'?1:-1)+b782ArchiveGroup.length)%b782ArchiveGroup.length;b782ArchiveModal();},true);
document.addEventListener('click',e=>{const scale=e.target.closest('[data-b782-scale]'),stage=e.target.closest('[data-b782-stage]');if(!scale&&!stage)return;e.preventDefault();e.stopImmediatePropagation();if(scale)b782ShippingScale=scale.dataset.b782Scale;if(stage)b782ShippingStage=stage.dataset.b782Stage;render();},true);
document.addEventListener('click',e=>{let b=e.target.closest('button[data-center],button[data-sub],button,[data-tool],[data-reveal],[data-meeting],[data-dataset],[data-import-browser],[data-ship],[data-actiondone],[data-carousel],[data-snapshot],[data-order],[data-daily-ship],[data-ship-step],[data-search-tool],[data-search-meeting],[data-search-ref],[data-search-action],[data-alert-tool],[data-open-tool],[data-open-issues],[data-source-center],[data-start-embedded-morning],[data-add-volunteer],[data-remove-volunteer],[data-close-modal],[data-archived-tool],[data-handoffs],[data-save-handoffs],[data-modal-cancel],[data-modal-save-action],[data-modal-save-reference],[data-admin-mode],[data-master-reset],[data-save-mystery],[data-save-planned-count],[data-confirm-archive],[data-lead-tasks],[data-save-lead-tasks],[data-fi-checklists],[data-save-fi-checklists],[data-save-reference-edit],[data-restore-tool],[data-add-meeting-task],[data-remove-meeting-task],[data-mm-add-task],[data-mm-remove-task],[data-tool-quarter],[data-summary-quarter],[data-status-record],[data-edit-action],[data-save-action-edit],[data-reopen-action],[data-delete-action],[data-save-active-quarter],[data-save-cycle-averages],[data-forecast-checklist],[data-select-forecast-checklist],[data-indicator-control],[data-direct-indicator],[data-direct-identity],[data-direct-priority],[data-save-direct-priority],[data-save-direct-identity],[data-save-indicator],[data-quick-field],[data-save-quick-field],[data-priority-source],[data-photo-open-tool],[data-next-system-tasks],[data-save-next-system-tasks],[data-status-drilldown],[data-carousel-jump],[data-center-quarter],[data-shared-action]');if(!b)return;if(b.dataset.sharedAction){let a=b.dataset.sharedAction;
 if(a==='diagnostics'&&!document.querySelector('#mu-launch'))return alert('Multi-user diagnostics are unavailable. Restart with START-COMMAND-CENTER.bat and refresh.');
 if(a!=='diagnostics'&&!window.B7Shared)return alert('Shared controls have not loaded. Restart with START-COMMAND-CENTER.bat and open multi-user diagnostics.');
 if(a==='publish-production'){let raw=localStorage.getItem(PROD_KEY),prod=null;try{prod=raw?normalize(JSON.parse(raw)):null}catch(err){return alert('LOCAL PRODUCTION DATA COULD NOT BE READ — '+err.message)}let tools=prod?.tools||[],ids=tools.map(t=>String(t.id||'').trim()).filter(Boolean),unique=new Set(ids);if(!prod||!tools.length)return alert('NO LOCAL PRODUCTION DATA FOUND — Return to Local Production on the browser that contains the real fleet and verify the tools are present first.');if(ids.length!==tools.length)return alert('MIGRATION BLOCKED — One or more Local Production tools are missing a UTID.');if(unique.size!==ids.length)return alert('MIGRATION BLOCKED — Duplicate UTIDs were found in Local Production.');if(!confirm(`IMPORT LOCAL PRODUCTION TO MULTI-USER?\n\nLocal Production tools: ${tools.length}\nUnique UTIDs: ${unique.size}\n\nThis will BACK UP both datasets, then REPLACE the current Microsoft List tool rows with Local Production. Continue?`))return;if(!confirm('FINAL CONFIRMATION — Replace the current shared test dataset with the REAL Local Production fleet?'))return;window.B7Shared?.publishLocalProduction?.(prod).then(shared=>{if(shared&&Array.isArray(shared.tools))window.B7ApplySharedScenario?.(shared);toast('✓ MULTI-USER PRODUCTION IMPORTED · '+shared.tools.length+' TOOLS');render()}).catch(err=>alert('PRODUCTION MIGRATION FAILED — '+err.message));return}if(a==='scenario-full'||a==='scenario-empty'||a==='scenario-one'||a==='scenario-nine'){let make=()=>{if(a==='scenario-full'||a==='scenario-nine')return scenario();let x=blank();x.environment='SCENARIO TEST';if(a==='scenario-one'){let t=defaultTool();t.id='TEST001';t.customer='Test Customer';x.tools=[t]}return x};if(!confirm('Replace the shared Microsoft List test dataset with this scenario?'))return;window.B7Shared?.replaceSharedScenario?.(make()).then(shared=>{if(shared&&Array.isArray(shared.tools))window.B7ApplySharedScenario?.(shared);toast('✓ SHARED TEST DATASET LOADED');render()}).catch(err=>alert('SHARED TEST DATASET FAILED — '+err.message));return}if(a==='master-reset'){if(!confirm('DANGER — SHARED MASTER RESET will permanently delete EVERY ROW in the configured Microsoft List. The List and its columns/schema will remain. Continue?'))return;if(!confirm('FINAL CONFIRMATION — DELETE ALL MICROSOFT LIST ROWS?'))return;window.B7Shared?.clearEntireList?.().then(count=>{toast('✓ SHARED MASTER RESET · '+count+' ROWS DELETED');render()}).catch(err=>alert('SHARED MASTER RESET FAILED — '+err.message));return}if(a==='export-backup'){window.B7Shared?.exportSharedBackup?.().then(info=>toast('✓ SHARED BACKUP EXPORTED · '+info.count+' ROWS')).catch(err=>alert('SHARED BACKUP FAILED — '+err.message));return}if(a==='reset'){if(!confirm('RESET SHARED SCENARIO will delete ONLY rows tagged SCENARIO TEST or SCENARIO PRESENCE from the Microsoft List. Production/local data will not be changed. Continue?'))return;if(!confirm('FINAL CONFIRMATION — reset the shared Scenario Test dataset?'))return;window.B7Shared?.resetSharedScenario?.().then(()=>{toast('✓ SHARED SCENARIO RESET COMPLETE');render()}).catch(err=>alert('SHARED SCENARIO RESET FAILED — '+err.message));return}if(a==='clear-list'){if(!confirm('DANGER — CLEAR MICROSOFT LIST will permanently delete EVERY ROW in the configured “B7 FI Command Center” Microsoft List, including Scenario, diagnostic, temporary, and any other tool rows. It will NOT delete List columns/schema or the List itself. Continue?'))return;if(!confirm('FINAL CONFIRMATION — DELETE ALL MICROSOFT LIST ROWS? This cannot be undone.'))return;window.B7Shared?.clearEntireList?.().then(count=>{toast('✓ MICROSOFT LIST CLEARED · '+count+' ROWS DELETED');render()}).catch(err=>alert('CLEAR MICROSOFT LIST FAILED — '+err.message));return}if(a==='refresh'){window.B7Shared?.refreshScenario?.().then(shared=>{if(shared&&Array.isArray(shared.tools))window.B7ApplySharedScenario?.(shared);toast('✓ SHARED DATA REFRESHED')}).catch(err=>alert('SHARED REFRESH FAILED — '+err.message));return}if(a==='users'){window.B7Shared?.showActiveUsers?.();return}if(a==='diagnostics'){document.querySelector('#mu-launch')?.click();return}}if(b.dataset.centerQuarter!==undefined){let c=b.dataset.centerQuarter,q=b.dataset.quarter;if(c==='shipping')state.config.shippingViewQuarter=q;if(c==='cycle')state.config.cycleViewQuarter=q;route={center:c,sub:'home'};mode='view';return render()}if(b.dataset.statusDrilldown!==undefined)return quarterStatusDrilldown(b.dataset.statusDrilldown,b.dataset.statusQuarter||summaryViewQuarter());if(b.dataset.carouselJump!==undefined){let id=String(b.dataset.carouselJump||'');closeModal();let a=carouselTools(),i=a.findIndex(t=>String(t.id)===id);if(i>=0)liveIndex=i;render();return;}if(b.dataset.summaryQuarter){state.config.summaryViewQuarter=b.dataset.summaryQuarter;state.config.toolViewQuarter=b.dataset.summaryQuarter;route={center:'operations',sub:'summary'};mode='view';return render()}if(b.dataset.toolQuarter){state.config.toolViewQuarter=b.dataset.toolQuarter;route={center:'operations',sub:'tools'};mode='view';return render()}if(b.dataset.statusRecord)return openStatusRecord(b.dataset.statusRecord);if(b.dataset.editAction)return editAction(b.dataset.editAction);if(b.dataset.center)return go(b.dataset.center);if(b.dataset.sub){if(dirty&&!confirm('Discard unsaved changes?'))return;if(route.center==='priority'&&['weekday','weekend'].includes(b.dataset.sub)){state.config=state.config||{};state.config.activePriorityKind=b.dataset.sub;saveState(`ACTIVE LEAD PRIORITY SET — ${b.dataset.sub.toUpperCase()}`)}mode='view';toolEditorMode='view';draft=null;selected=null;meetingDraft=null;dirty=false;returnRoute=null;route={center:route.center,sub:b.dataset.sub};return render()}if(b.dataset.sourceCenter)return go(b.dataset.sourceCenter,b.dataset.sourceSub||undefined);if(b.dataset.alertTool)return openTool(b.dataset.alertTool);if(b.dataset.openTool)return openTool(b.dataset.openTool);if(b.dataset.openIssues!==undefined)return go('action','open');if(b.dataset.startEmbeddedMorning!==undefined)return startMorningMeeting();if(b.dataset.searchTool)return openTool(b.dataset.searchTool);if(b.dataset.act){let a=b.dataset.act;if(a==='edit'&&route.center==='status'){returnRoute=clone(route);dailyContext=route.sub==='weekend'?'weekend':'weekday';route={center:'operations',sub:'daily'};dailyWorkspaceSection='visual';mode='edit';draft=null;dirty=false;return render()}if(a==='edit')return beginEdit();if(a==='verifyTools'){route={center:'admin',sub:'audit'};mode='view';dirty=false;return render()}if(a==='updateAll'){returnRoute=clone(route);dailyContext='weekday';route={center:'operations',sub:'daily'};dailyWorkspaceSection='visual';mode='edit';draft=null;dirty=false;return render()}if(a==='addTool')return addTool();if(a==='save')return saveCurrent();if(a==='cancel')return cancelEdit();if(a==='shot')return screenshot();if(a==='presentation')return presentation();if(a==='export')return exportData();if(a==='endMeeting')return saveMeeting(true);if(a==='createAction')return createAction();if(a==='createReference')return createReference();if(a==='archiveTool')return archiveSelectedTool();if(a==='deleteTool')return deleteSelectedTool();if(a==='startMorning')return startMorningMeeting();if(a==='completeMorning')return saveMorningMeeting(true);if(a==='startMeeting'){let types={leads:'Leads Meeting',orb:'ORB Meeting',cell:'Cell Meeting',escalation:'Escalation Meeting'};return startMeeting(types[route.sub]||'Generic Meeting')}if(a==='archiveAdd'){return modal(`<div class="modal-form"><h2>ADD TOOL TO ARCHIVE</h2><div class="field"><label>Tool</label><select id="archive-tool-select"><option value="">Select tool...</option>${activeTools().map(t=>`<option value="${esc(t.id)}">${esc(t.id)} · ${esc(t.codename)} · ${esc(t.toolStatus)}</option>`).join('')}</select></div><div class="modal-actions"><button class="btn" data-modal-cancel>CANCEL</button><button class="btn danger" data-confirm-archive>ARCHIVE TOOL</button></div></div>`) }}if(b.dataset.confirmArchive!==undefined){let id=document.querySelector('#archive-tool-select')?.value,t=state.tools.find(x=>x.id===id);if(!t)return alert('Select a tool.');t.toolStatus='Archived';t.archivedAt=nowISO();if(!saveState('TOOL ARCHIVED'))return;closeModal();render();return}if(b.dataset.mmAddTask!==undefined){collectMorningMeeting();let scope=b.dataset.mmScope||'general';if(scope==='general'){meetingDraft.generalActions=meetingDraft.generalActions||[];meetingDraft.generalActions.push(normalizeMorningAction())}else{meetingDraft.toolActions=meetingDraft.toolActions||{};meetingDraft.toolActions[scope]=Array.isArray(meetingDraft.toolActions[scope])?meetingDraft.toolActions[scope]:[];meetingDraft.toolActions[scope].push(normalizeMorningAction())}dirty=true;render();return}if(b.dataset.mmRemoveTask!==undefined){collectMorningMeeting();let scope=b.dataset.mmScope||'general',i=Number(b.dataset.mmRemoveTask);if(scope==='general'){meetingDraft.generalActions=meetingDraft.generalActions||[];meetingDraft.generalActions.splice(i,1)}else if(Array.isArray(meetingDraft.toolActions?.[scope]))meetingDraft.toolActions[scope].splice(i,1);dirty=true;render();return}if(b.dataset.addMeetingTask!==undefined){captureMeetingForm();meetingDraft.tasks.push({id:uid('task'),text:'',owner:'',due:''});dirty=true;render();return}if(b.dataset.removeMeetingTask!==undefined){captureMeetingForm();meetingDraft.tasks.splice(Number(b.dataset.removeMeetingTask),1);dirty=true;render();return}if(b.dataset.photoOpenTool){if(presentationActive||document.body.classList.contains('presentation-mode')||document.body.classList.contains('screenshot-mode'))return;if(route.center==='operations'&&(route.sub==='live'||route.sub==='tools'))return openTool(b.dataset.photoOpenTool);return}if(b.dataset.shippingPlanSource){const previous=state.config.shippingPlanSource;state.config.shippingPlanSource=b.dataset.shippingPlanSource==='lead'?'lead':'commandCenter';if(!saveState('SHIPPING PLAN SOURCE UPDATED')){state.config.shippingPlanSource=previous;return}render();return}if(b.dataset.prioritySource){state.config.priorityBadgeSource=b.dataset.prioritySource==='commandCenter'?'commandCenter':'lead';if(!saveState(`PRIORITY BADGE SOURCE — ${state.config.priorityBadgeSource==='commandCenter'?'COMMAND CENTER':'LEADS / MANAGERS'}`))return;render();return}if(b.dataset.nextSystemTasks)return nextSystemTasksModal(b.dataset.nextSystemTasks);if(b.dataset.saveNextSystemTasks)return saveNextSystemTasks(b.dataset.saveNextSystemTasks);if(b.dataset.quickField){return quickCardFieldModal(b.dataset.quickTool,b.dataset.quickField)}if(b.dataset.saveQuickField){return saveQuickCardField(b.dataset.saveQuickField,b.dataset.quickKey)}if(b.dataset.directIdentity){return identityEditModal(b.dataset.identityTool,b.dataset.directIdentity)}if(b.dataset.saveDirectIdentity){return saveDirectIdentity(b.dataset.saveDirectIdentity,b.dataset.identityKey)}if(b.dataset.directPriority){return directPriorityModal(b.dataset.directPriority)}if(b.dataset.saveDirectPriority){return saveDirectPriority(b.dataset.saveDirectPriority)}if(b.dataset.directIndicator){return indicatorControlModal(b.dataset.indicatorTool,b.dataset.directIndicator)}if(b.dataset.indicatorControl){let sel=document.querySelector(`[data-indicator-picker="${CSS.escape(b.dataset.indicatorControl)}"]`),key=sel?.value;if(!key){toast('SELECT A BADGE FIRST');return}return indicatorControlModal(b.dataset.indicatorControl,key)}if(b.dataset.saveIndicator){saveIndicatorUpdate(b.dataset.saveIndicator,b.dataset.indicatorKey);return}if(b.dataset.forecastChecklist)return forecastChecklistModal(b.dataset.forecastChecklist);
if(b.dataset.selectForecastChecklist!==undefined){let t=state.tools.find(x=>x.id===b.dataset.forecastTool);if(!t)return;t.forecastChecklist=b.dataset.selectForecastChecklist;t.nextForecastDate='';if(!saveState('FI FORECAST TARGET UPDATED'))return;closeModal();render();toast(calculatedForecastDate(t)?'FORECAST: '+fmtDate(calculatedForecastDate(t)):'FORECAST DATE TBD — SET CYCLE TARGET OR SHIP DATE');if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));return}
if(b.dataset.fiChecklists)return fiChecklistModal(b.dataset.fiChecklists);if(b.dataset.leadTasks)return leadTaskModal(b.dataset.leadTasks);if(b.dataset.saveFiChecklists){let t=state.tools.find(x=>x.id===b.dataset.saveFiChecklists);if(!t)return;ensureFiChecklistStates(t);document.querySelectorAll('[data-fi-visual]').forEach(el=>{t.fiChecklistStates[el.dataset.fiVisual]=el.value});const official=document.getElementById('official45')?.value;if(official)t.currentChecklist=official;focusSavedLiveTool(t.id);applyRules(t);if(!saveState('FI CHECKLIST STATUS SAVED · '+t.id))return;closeModal();render();return}if(b.dataset.saveLeadTasks){
  let t=state.tools.find(x=>x.id===b.dataset.saveLeadTasks);if(!t)return;
  ensureFiChecklistStates(t);ensureLeadTasks(t);
  document.querySelectorAll('[data-fi-visual]').forEach(el=>{t.fiChecklistStates[el.dataset.fiVisual]=el.value});
  document.querySelectorAll('[data-lead-status]').forEach(el=>{let i=Number(el.dataset.leadStatus);if(t.leadTasks[i]&&el.dataset.leadEdited==='1')t.leadTasks[i].status=el.value});
  document.querySelectorAll('[data-lead-notes]').forEach(el=>{let i=Number(el.dataset.leadNotes);if(t.leadTasks[i])t.leadTasks[i].notes=el.value});
  document.querySelectorAll('[data-badge-status][data-badge-edited="1"]').forEach(el=>{let k=el.dataset.badgeStatus,v=el.value;if(k&&v){setIndicatorState(t,k,v);applyBadgeToLinkedLeadTasks(t,k,v)}});
  let sr=document.querySelector('[data-badge-source-required]'),ss=document.querySelector('[data-badge-source-status]');if(sr)t.sourceRequired=sr.value;if(ss)t.sourceStatus=ss.value;
  let rr=document.querySelector('[data-badge-str-required]'),rs=document.querySelector('[data-badge-str-status]');if(rr)t.strRequired=rr.value;if(rs)t.strStatus=rs.value;
  syncLeadAdminAutomation(t);t.leadProgress=leadProgress(t);
  if(!saveState('LEAD / ADMIN CHECKLIST + BADGE CONTROLS SAVED · '+t.id))return;focusSavedLiveTool(t.id);
  closeModal();render();return
}if(b.dataset.deleteReference!==undefined){let r=state.references.find(x=>x.id===b.dataset.deleteReference);if(!r)return;if(!confirm(`Delete reference \"${r.title}\"?`))return;state.references=state.references.filter(x=>x.id!==r.id);if(!saveState('REFERENCE DELETED'))return;closeModal();render();return}if(b.dataset.saveReferenceEdit!==undefined){let r=state.references.find(x=>x.id===b.dataset.saveReferenceEdit);if(!r)return;let title=document.querySelector('#er-title')?.value.trim();if(!title){toast('⚠ REQUIRED FIELD MISSING · REFERENCE TITLE');return}r.title=title;r.category=document.querySelector('#er-category')?.value||'General';r.partNumber=document.querySelector('#er-part')?.value||'';r.tags=document.querySelector('#er-tags')?.value||'';r.notes=document.querySelector('#er-notes')?.value||'';r.url=document.querySelector('#er-url')?.value||'';r.favorite=document.querySelector('#er-favorite')?.value==='Yes';r.updated=today();if(!saveState('REFERENCE UPDATED'))return;closeModal();render();return}if(b.dataset.restoreTool){let t=state.tools.find(x=>x.id===b.dataset.restoreTool);if(!t)return;t.toolStatus='OI';t.quarter=state.quarter;t.archivedAt='';if(!saveState('TOOL RESTORED TO CURRENT QUARTER'))return;closeModal();render();return}if(b.dataset.handoffs)return handoffModal(b.dataset.handoffs,b.dataset.handoffStep);if(b.dataset.saveHandoffs){let t=state.tools.find(x=>x.id===b.dataset.saveHandoffs);if(!t)return;let hs=document.querySelector('#handoff-tool-status');if(hs)setToolStatus(t,hs.value);t.shipping.completed=t.shipping.completed||{};document.querySelectorAll('.modal-milestones [data-ms-plan]:not([readonly])').forEach(el=>t.shipping[el.dataset.msPlan]=el.value||'');document.querySelectorAll('.modal-milestones [data-ms-actual]').forEach(el=>t.shipping.completed[el.dataset.msActual]=el.value||'');document.querySelectorAll('.modal-milestones [data-ms-complete]').forEach(el=>{let k=el.dataset.msComplete;if(!el.checked)t.shipping.completed[k]='';else if(!t.shipping.completed[k])t.shipping.completed[k]=today()});t.shipping.notes=document.querySelector('#handoff-notes')?.value||'';t.shipping.scheduleStatus=t.toolStatus==='Shipped'?'Complete':t.toolStatus==='Packing'?'Active':t.shipping.scheduleStatus;applyRules(t);if(!saveState('SHIPPING MILESTONES SAVED · '+t.id))return;focusSavedLiveTool(t.id);closeModal();render();return}if(b.dataset.saveActionEdit){let a=state.actions.find(x=>x.id===b.dataset.saveActionEdit);if(!a)return;a.severity=document.querySelector('#ea-severity')?.value||a.severity;a.tool=document.querySelector('#ea-tool')?.value||'';a.owner=document.querySelector('#ea-owner')?.value||'';a.due=document.querySelector('#ea-due')?.value||'';a.text=document.querySelector('#ea-text')?.value||'';a.resolution=document.querySelector('#ea-resolution')?.value||'';a.updatedAt=nowISO();if(!saveState('ACTION SAVED'))return;closeModal();render();return}if(b.dataset.reopenAction){let a=state.actions.find(x=>x.id===b.dataset.reopenAction);if(a){a.status='Open';a.reopenedAt=nowISO();if(!saveState('ACTION REOPENED'))return;closeModal();render()}return}if(b.dataset.deleteAction){if(!confirm('Permanently delete this historical action?'))return;state.actions=state.actions.filter(x=>x.id!==b.dataset.deleteAction);if(!saveState('ACTION DELETED'))return;closeModal();render();return}if(b.dataset.saveActiveQuarter!==undefined){let q=document.querySelector('#admin-active-quarter')?.value||state.quarter;if(q!==state.quarter&&!confirm(`Set ${q} as the CURRENT ACTIVE QUARTER? Live Operations totals, statuses and calculations will switch to ${q}.`))return;state.quarter=q;state.config.toolViewQuarter=q;if(!saveState(`ACTIVE QUARTER SET TO ${q}`))return;render();return}if(b.dataset.saveCycleAverages!==undefined){state.config.cycleAverages=state.config.cycleAverages||{};document.querySelectorAll('[data-cycle-average]').forEach(el=>state.config.cycleAverages[el.dataset.cycleAverage]=Math.max(0,Number(el.value)||0));if(saveState('CYCLE TIME TARGETS SAVED')){
  render();
  const panel=document.querySelector('#b7-admin-cycle .admin-actions');
  if(panel){let status=document.createElement('div');status.setAttribute('role','status');status.className='b788-save-confirm';status.textContent='CYCLE TIME TARGETS SAVED LOCALLY — reload to verify; shared sync status is shown in the header.';panel.appendChild(status)}
}return}if(b.dataset.modalCancel!==undefined){closeModal();return}if(b.dataset.modalSaveAction!==undefined){let text=document.querySelector('#ma-text')?.value.trim();if(!text)return alert('Action / Reminder is required.');state.actions.unshift({id:uid('act'),severity:document.querySelector('#ma-severity')?.value||'Attention',tool:document.querySelector('#ma-tool')?.value||'',text,owner:document.querySelector('#ma-owner')?.value||'',due:document.querySelector('#ma-due')?.value||'',status:'Open',createdAt:nowISO()});if(!saveState('ACTION ADDED'))return;closeModal();render();return}if(b.dataset.modalSaveReference!==undefined){let title=document.querySelector('#mr-title')?.value.trim();if(!title){toast('⚠ REQUIRED FIELD MISSING · REFERENCE TITLE');return}state.references.unshift({id:uid('ref'),title,category:document.querySelector('#mr-category')?.value||'General',partNumber:document.querySelector('#mr-part')?.value||'',tags:document.querySelector('#mr-tags')?.value||'',notes:document.querySelector('#mr-notes')?.value||'',url:document.querySelector('#mr-url')?.value||'',favorite:false,created:today(),updated:today()});if(!saveState('REFERENCE ADDED'))return;closeModal();render();return}if(b.dataset.adminMode){if(!confirm('Return to LOCAL PRODUCTION? Shared Scenario synchronization will disconnect. Your Scenario rows in Microsoft Lists will remain available for the next test.'))return;window.B7Shared?.leaveScenario?.();try{let raw=JSON.parse(localStorage.getItem(PROD_KEY)||'null');state=raw?normalize(raw):blank()}catch(e){state=blank()}state.environment='PRODUCTION';saveState('LOCAL PRODUCTION MODE STARTED');route={center:'operations',sub:'tools'};mode='view';render();return}if(b.dataset.masterReset!==undefined){if(!confirm('MASTER RESET will erase ALL Command Center data in this browser and create a blank Production database. Continue?'))return;if(!confirm('FINAL CONFIRMATION — erase tools, meetings, actions, priorities, references and archives?'))return;localStorage.removeItem(KEY);state=blank();state.environment='PRODUCTION';saveState('MASTER RESET COMPLETE');route={center:'operations',sub:'tools'};mode='view';render();return}if(b.dataset.savePlannedCount!==undefined){state.config.plannedCount=Math.max(0,Number(document.querySelector('#admin-planned-count')?.value)||0);if(!saveState('PLANNED TOOL COUNT SAVED'))return;render();return}if(b.dataset.saveBrainSettings!==undefined){state.config.brain=state.config.brain||{};let n=id=>Math.max(1,Number(document.querySelector(id)?.value)||1);state.config.brain.awarenessDays=n('#brain-awareness');state.config.brain.attentionDays=n('#brain-attention');state.config.brain.urgentDays=n('#brain-urgent');state.config.brain.criticalDays=n('#brain-critical');state.config.brain.listUtidsAt=Math.min(10,n('#brain-utids'));state.config.brain.carryoverEscalation=document.querySelector('#brain-carryover')?.value!=='Disabled';state.config.brain.carryoverBadge=true;state.config.brain.progress43=true;state.config.brain.overallFiWeight=Math.min(85,Math.max(0,Number(document.querySelector('#brain-overall-fi')?.value)||0));state.config.brain.overallPackingWeight=Math.max(0,Number(document.querySelector('#brain-overall-packing')?.value)||0);if((state.config.brain.overallFiWeight+state.config.brain.overallPackingWeight)<=0){state.config.brain.overallFiWeight=50;state.config.brain.overallPackingWeight=30}if(!saveState('COMMAND CENTER BRAIN SETTINGS SAVED'))return;render();return}if(b.dataset.saveMystery!==undefined){state.config.mystery=state.config.mystery||{};document.querySelectorAll('[data-mystery-family]').forEach(card=>{let f=card.dataset.mysteryFamily,c={};card.querySelectorAll('[data-mystery-field]').forEach(el=>c[el.dataset.mysteryField]=el.dataset.mysteryField==='showCount'?el.value==='Yes':el.value);state.config.mystery[f]=c});if(!saveState('MYSTERY BOX SETTINGS SAVED'))return;render();return}if(b.dataset.closeModal){closeModal();return}if(b.dataset.quarterArchive){let a=state.config?.quarterArchives?.[b.dataset.quarterArchive];if(a){let rows=(a.tools||[]).map(t=>`<tr><td>${esc(t.id)}</td><td>${esc(t.codename)}</td><td>${esc(t.customer||'')}</td><td>${esc(t.currentChecklist||'')}</td><td>${esc(t.toolStatus||'')}</td></tr>`).join('');return modal(`<div class="quarter-archive-modal"><h2>${esc(a.quarter)} QUARTER CLOSE TOOL LIST</h2><p><b>${a.shipped} OF ${a.total} SHIPPED</b> · ${a.left===0?'MISSION COMPLETE':'QUARTER ENDED WITH '+a.left+' NOT SHIPPED'}</p><table class="data-table"><thead><tr><th>UTID</th><th>TYPE</th><th>CUSTOMER</th><th>FINAL CHECKLIST</th><th>FINAL STATE</th></tr></thead><tbody>${rows}</tbody></table></div>`)}}if(b.dataset.archivedTool){let t=state.tools.find(x=>x.id===b.dataset.archivedTool);if(t)return modal(`<h2>ARCHIVED TOOL ${esc(t.id)}</h2><p><b>${esc(t.codename)} · ${esc(t.model)}</b> · ${esc(t.quarter||t.originalQuarter||'')}</p><p>Customer: ${esc(t.customer)} · Ship Date: ${esc(fmtDate(t.shipDate))}</p><p>Final Checklist: ${esc(t.currentChecklist)} · Driver: ${esc(t.driver)}</p><div class="modal-notes">${esc(t.latestStatus||t.notes||'No final notes.').replace(/\n/g,'<br>')}</div><div class="modal-actions"><button class="btn primary" data-restore-tool="${esc(t.id)}">RESTORE TO ${esc(state.quarter)}</button></div>`)}if(b.dataset.searchMeeting){let m=state.meetings.find(x=>x.id===b.dataset.searchMeeting);if(m){let snaps=Array.isArray(m.toolSnapshots)?m.toolSnapshots:[],order=Array.isArray(m.toolOrder)&&m.toolOrder.length?m.toolOrder:snaps.map(t=>t.id),by=new Map(snaps.map(t=>[t.id,t]));let toolHtml=order.map(id=>{let t=by.get(id)||state.tools.find(x=>x.id===id)||{id};let note=m.toolNotes?.[id]||'',acts=m.toolActions?.[id]||[];return `<div class="meeting-history-tool"><b>${esc(id)} · ${esc(t.codename||'')} · ${esc(t.model||'')}</b><small>${esc(t.currentChecklist||'')} · ${esc(t.toolStatus||'')} · ${esc(fmtDate(t.shipDate||''))}</small><div>${note?esc(note).replace(/\n/g,'<br>'):'<em>No tool notes.</em>'}</div>${acts.length?`<ul>${acts.map(a=>`<li>${esc(a.type||'Action')}: ${esc(a.text||'')} ${a.owner?'— '+esc(a.owner):''}${a.due?' · '+esc(fmtDate(a.due)):''}</li>`).join('')}</ul>`:''}</div>`}).join('');return modal(`<div class="meeting-history-detail"><h2>${esc(m.type)}</h2><p><b>Date:</b> ${esc(fmtDate(m.date))}</p><h3>GENERAL NOTES</h3><div class="modal-notes">${esc(m.generalNotes||m.notes||'No notes saved.').replace(/\n/g,'<br>')}</div>${(m.generalActions||m.tasks||[]).length?`<h3>GENERAL ACTIONS</h3><div class="modal-notes">${(m.generalActions||m.tasks||[]).map((x,i)=>`${i+1}. ${esc(x.text||'')} — ${esc(x.owner||'Unassigned')} ${x.due?'· '+esc(fmtDate(x.due)):''}`).join('<br>')}</div>`:''}<h3>TOOLS</h3>${toolHtml||'<p>No tool snapshots saved.</p>'}</div>`)}}if(b.dataset.searchRef){let r=state.references.find(x=>x.id===b.dataset.searchRef);if(r){r.updated=today();return referenceDetail(r)}}if(b.dataset.searchAction){let a=state.actions.find(x=>x.id===b.dataset.searchAction);if(a)return modal(`<h2>${esc(a.severity||'Action')}</h2><p>${esc(a.text)}</p><p>Owner: ${esc(a.owner||'—')} · Due: ${esc(fmtDate(a.due||''))}</p>`)}if(b.dataset.addVolunteer){capturePriorityDraft();for(const day of ['saturday','sunday']){const rows=[...document.querySelectorAll(`[data-volunteer^="${day}-"]`)];state.priorityMeta.weekend[day]=rows.map(r=>({name:r.querySelector('[data-vf="name"]')?.value||'',hours:r.querySelector('[data-vf="hours"]')?.value||'',notes:r.querySelector('[data-vf="notes"]')?.value||''}));}let k=b.dataset.addVolunteer;state.priorityMeta.weekend[k].push({name:'',hours:'',notes:''});dirty=true;return render()}if(b.dataset.removeVolunteer){capturePriorityDraft();for(const day of ['saturday','sunday']){state.priorityMeta.weekend[day]=[...document.querySelectorAll(`[data-volunteer^="${day}-"]`)].map(r=>({name:r.querySelector('[data-vf="name"]')?.value||'',hours:r.querySelector('[data-vf="hours"]')?.value||'',notes:r.querySelector('[data-vf="notes"]')?.value||''}));}let k=b.dataset.removeVolunteer,i=Number(b.dataset.volunteerIndex);state.priorityMeta.weekend[k].splice(i,1);dirty=true;return render()}if(b.dataset.carousel){let a=carouselTools();if(!a.length)return;if(b.dataset.carousel==='prev')liveIndex=(liveIndex-1+a.length)%a.length;if(b.dataset.carousel==='next')liveIndex=(liveIndex+1)%a.length;if(b.dataset.carousel==='pause')livePaused=true;if(b.dataset.carousel==='play')livePaused=false;return render()}if(b.dataset.snapshot){if(b.dataset.snapshot==='prev')snapshotIndex=(snapshotIndex+5)%6;if(b.dataset.snapshot==='next')snapshotIndex=(snapshotIndex+1)%6;if(b.dataset.snapshot==='pause')snapshotPaused=!snapshotPaused;return render()}if(b.dataset.order){captureDailyEditor();let order=(route.center==='operations'&&route.sub==='daily'?updateCommandCenterTools():dailyOrderedTools()).map(t=>t.id),id=b.dataset.toolId,i=order.indexOf(id),j=b.dataset.order==='up'?i-1:i+1;if(i>=0&&j>=0&&j<order.length){[order[i],order[j]]=[order[j],order[i]];state.config.dailyOrder=order;dirty=true;render()}return}if(b.dataset.tool)return openTool(b.dataset.tool);if(b.dataset.reveal){let f=b.dataset.reveal,a=(b.dataset.revealQuarter?summaryTools(b.dataset.revealQuarter):activeTools()).filter(t=>String(t.codename||'UNKNOWN').trim().toLowerCase()===f.toLowerCase()),ok=a.length&&a.every(t=>fiSummaryStatus(t)==='Shipped'),c=mysteryCfg(f);return modal(ok?`<div class="mystery-celebration"><h1>${esc(c.title)}</h1><img src="assets/${esc(c.media)}" alt="${esc(f)} celebration"><div class="raiders-call">${esc(c.headline)}</div><h2>${esc(c.line1)}</h2><p>${esc(c.line2)}${c.showCount?` · ${a.length} OF ${a.length} COMPLETE`:''}</p></div>`:`<div class="mystery-locked"><h2>🔒 ${esc(f)} REVEAL LOCKED</h2><p>Ship every ${esc(f)} tool to unlock the celebration.</p></div>`)}if(b.dataset.meeting)return startMeeting(b.dataset.meeting);if(b.dataset.dataset){if(!confirm('Switch test dataset? Export anything you need first.'))return;if(b.dataset.dataset==='empty'){state=blank();state.environment='EMPTY TEST'}if(b.dataset.dataset==='one'){state=blank();state.environment='SINGLE TOOL TEST';let t=defaultTool();t.id='TEST001';t.customer='Test Customer';state.tools=[t]}if(b.dataset.dataset==='nine'){state=scenario();state.environment='9 TOOL TEST'}if(b.dataset.dataset==='scenario'){state=scenario();if(!saveState('SCENARIO DATASET PREPARED'))return;render();if(window.B7Shared?.enterScenario){window.B7Shared.enterScenario(state).then(shared=>{if(shared&&Array.isArray(shared.tools)){state=normalize(shared);state.environment='SCENARIO TEST';localStorage.setItem(KEY,JSON.stringify(state));render()}}).catch(err=>alert('SHARED SCENARIO START FAILED — '+err.message))}return}saveState('TEST DATASET LOADED');return render()}if(b.dataset.importBrowser){if(!confirm(`Import ${b.dataset.importBrowser.toUpperCase()} browser data into V3?`))return;try{let raw=JSON.parse(localStorage.getItem(b.dataset.importBrowser==='v1'?V1KEY:V2KEY)||'null');state=b.dataset.importBrowser==='v1'?migrateV1(raw):normalize(raw);saveState(`${b.dataset.importBrowser.toUpperCase()} DATA IMPORTED`);render()}catch(err){alert('Import failed: '+err.message)}return}if(b.dataset.dailyShip){captureDailyEditor();let t=state.tools.find(x=>x.id===b.dataset.toolId);if(!t||t.toolStatus!=='Packing')return;let k=b.dataset.dailyShip;t.shipping.completed=t.shipping.completed||{};t.shipping.completed[k]=t.shipping.completed[k]?'':today();dirty=true;return render()}if(b.dataset.shipStep){let t=state.tools.find(x=>x.id===b.dataset.toolId);if(!t||t.toolStatus!=='Packing')return;let k=b.dataset.shipStep;t.shipping.completed=t.shipping.completed||{};t.shipping.completed[k]=t.shipping.completed[k]?'':today();applyRules(t);saveState(t.toolStatus==='Shipped'?'SHIPPING COMPLETE — TOOL MOVED TO SHIPPED':'SHIPPING HANDOFF UPDATED');return render()}if(b.dataset.ship){let t=state.tools.find(x=>x.id===b.dataset.ship);if(!t)return;if(b.dataset.state==='sent'){t.shipping.scheduleSent=true;t.shipping.scheduleStatus='Sent'}if(b.dataset.state==='packing'){t.toolStatus='Packing';t.shipping.scheduleStatus='Active'}if(b.dataset.state==='shipped'){t.shipping.scheduleStatus='Complete';setToolStatus(t,'Shipped')}saveState('SHIPPING STATUS SAVED');return render()}if(b.dataset.actiondone){let a=state.actions.find(x=>x.id===b.dataset.actiondone);if(a){if(a.status==='Complete'){a.status='Open';a.reopenedAt=nowISO()}else{a.status='Complete';a.completedAt=nowISO()}if(!saveState(a.status==='Complete'?'ACTION CLEARED TO HISTORY':'ACTION REOPENED'))return;closeModal();render()}}});

document.addEventListener('change',e=>{let sel=e.target.closest('.hybrid-choice[data-hybrid-target]');if(!sel)return;let target=document.getElementById(sel.dataset.hybridTarget);if(!target)return;if(sel.value==='__manual__'){target.focus();target.select();return}if(sel.value!=='')target.value=sel.value;dirty=true});
// V6.5.76: Presentation/regular card combo parity; Model choices are scoped to selected Tool Type. Zephyr models: C200/C205/C300/C305.
document.addEventListener('change',e=>{let sel=e.target.closest('[data-indicator-picker]');if(!sel)return;sel.dataset.selectedIndicator=sel.value||''});

document.addEventListener('change',e=>{let sel=e.target.closest('.priority-rank-select');if(!sel)return;let row=sel.closest('[data-priority]'),tbody=row?.parentElement;if(!row||!tbody)return;let rows=[...tbody.querySelectorAll('[data-priority]')],target=Math.max(1,Math.min(rows.length,Number(sel.value)||1));let ordered=[...rows].sort((a,b)=>(Number(a.querySelector('.priority-rank-select')?.value)||9999)-(Number(b.querySelector('.priority-rank-select')?.value)||9999));ordered=ordered.filter(r=>r!==row);ordered.splice(target-1,0,row);ordered.forEach((r,i)=>{let s=r.querySelector('.priority-rank-select');if(s)s.value=String(i+1)});ordered.forEach(r=>tbody.appendChild(r));dirty=true});

document.addEventListener('change',e=>{let input=e.target.closest('[data-tool-photo-upload]');if(!input||!input.files||!input.files[0])return;let f=input.dataset.toolPhotoUpload,file=input.files[0];if(file.size>2500000){alert('Please use an image smaller than 2.5 MB.');input.value='';return}let reader=new FileReader();reader.onload=()=>{state.config.toolPhotos=state.config.toolPhotos||{};state.config.toolPhotos[f]=String(reader.result||'');saveState('TOOL PHOTO UPDATED — '+String(f).toUpperCase());render()};reader.readAsDataURL(file)});
document.addEventListener('click',e=>{let b=e.target.closest('[data-tool-photo-reset]');if(!b)return;e.preventDefault();let f=b.dataset.toolPhotoReset;if(state.config?.toolPhotos)delete state.config.toolPhotos[f];saveState('DEFAULT TOOL PHOTO RESTORED — '+String(f).toUpperCase());render()});
document.addEventListener('fullscreenchange',()=>{
  if(!presentationActive)return;
  if(!document.fullscreenElement)exitPresentation();
  else requestAnimationFrame(()=>requestAnimationFrame(fitPresentation));
});document.querySelector('#adminButton').onclick=()=>go('admin','data');document.querySelector('#footerPresentationButton').onclick=()=>{if(route.center!=='operations'||!['live','summary'].includes(route.sub)){route={center:'operations',sub:'live'};mode='view';render()}presentation()};document.querySelector('#modalClose').onclick=closeModal;document.querySelector('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('screenshot-mode')){e.preventDefault();exitScreenshot();return}if(e.key!=='Escape')return;
  if(!document.querySelector('#modal').classList.contains('hidden'))return closeModal();
  if(presentationActive&&!document.fullscreenElement&&!e.defaultPrevented)exitPresentation()});document.querySelector('#exitScreenshot').onclick=exitDisplayMode;document.addEventListener('click',e=>{if(e.target.id==='importJson'){document.querySelector('#importFile')?.click()}if(e.target.id==='importSharedJson'){document.querySelector('#importSharedFile')?.click()}});window.addEventListener('storage',e=>{if(e.key!==FI_PREFIX+(FI_B5?PROD_KEY:KEY)||!e.newValue||FI_B5)return;try{let currentId=carouselTools()[liveIndex]?.id||'';state=normalize(JSON.parse(e.newValue));allRules();let list=carouselTools(),ni=list.findIndex(t=>t.id===currentId);if(ni>=0)liveIndex=ni;else if(liveIndex>=list.length)liveIndex=Math.max(0,list.length-1);render();if(presentationActive)requestAnimationFrame(()=>requestAnimationFrame(fitPresentation))}catch(err){console.warn('Cross-window Command Center refresh failed',err)}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});function enforceV115ShellGeometry(){
  if(document.body.classList.contains('presentation-mode')||document.body.classList.contains('screenshot-mode'))return;
  const shell=document.getElementById('stickyShell');if(!shell)return;
  const h=Math.ceil(shell.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--v115-shell-height',h+'px');
  document.documentElement.style.setProperty('--sticky-shell-height',h+'px');
}
if(window.ResizeObserver){const v115Shell=document.getElementById('stickyShell');if(v115Shell)new ResizeObserver(enforceV115ShellGeometry).observe(v115Shell)}
window.addEventListener('resize',enforceV115ShellGeometry);
window.addEventListener('resize',()=>{syncStickyShellHeight();fitQuarterSummaryMasters();syncLiveCardGeometry();if(presentationActive)fitPresentation();});setInterval(()=>{if(!snapshotPaused&&mode==='view'&&route.center==='operations'&&route.sub==='live'){snapshotIndex=(snapshotIndex+1)%6;render()}},12000);setInterval(()=>{if(mode!=='view'||document.body.classList.contains('screenshot-mode'))return;statusRotationIndex++;rotateBrainMessages();},8000);render();

install44();window.recheck44();window.B7CanonicalToolStatus=canonicalToolStatus;window.B7NormalizeToolForSync=normalizeTool;window.B7HasUnsavedChanges=()=>!!document.querySelector("dialog.parts158[open]")||dirty||(['options','shipkit'].includes(route.center)&&Array.from(document.querySelectorAll('.opt-root form input')).some(x=>x.value!==x.defaultValue))||mode==='edit'||mode==='create'||mode==='morningMeeting'||mode==='meeting';
window.B7ApplySharedScenario=function(shared){if(FI_B5)return;if(!shared||!Array.isArray(shared.tools))return;const keepId=carouselTools()[liveIndex]?.id;state=normalize({...state,...shared,config:{...state.config,...(shared.config||{})}});restoreSharedLeadPriorities();const nextIndex=carouselTools().findIndex(t=>t.id===keepId);if(nextIndex>=0)liveIndex=nextIndex;state.environment='SCENARIO TEST';window.sync43?.shown(state);try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){window.B7Log?.('LOCAL_SAVE_FAILED',{result:e.name})}render()};

/* V11.17.1: Equipment tracking now runs INSIDE the application closure, sharing the real state and helpers. */
/* V11.17: centralized computer/component tracking. Shared app state; no parallel localStorage key. */
document.addEventListener('click',function modernHybridControls(e){
  let idx=e.target.closest('[data-live-index]');if(idx){liveIndex=Number(idx.dataset.liveIndex)||0;render();return}
  let nav=e.target.closest('[data-live]');if(nav){let a=carouselTools();if(!a.length)return;if(nav.dataset.live==='prev')liveIndex=(liveIndex-1+a.length)%a.length;if(nav.dataset.live==='next')liveIndex=(liveIndex+1)%a.length;if(nav.dataset.live==='play'){livePaused=!livePaused}render();return}
  let goBtn=e.target.closest('[data-go-center]');if(goBtn){go(goBtn.dataset.goCenter);return}
  let filt=e.target.closest('[data-modern-filter]');if(filt){let kind=filt.dataset.modernFilter,a=carouselTools(),i=a.findIndex(t=>kind==='shipped'?t.toolStatus==='Shipped':kind==='packing'?t.toolStatus==='Packing':kind==='fi'?['FI','Engineering','Powered Down'].includes(t.toolStatus):!t.fiHandoffDate&&!['Shipped','Packing'].includes(t.toolStatus));if(i>=0){liveIndex=i;render()}return}
},true);



// FI milestone badges open the original Tool Editor; dates persist with the normal tool save workflow.
document.addEventListener('click',function(e){const b=e.target.closest('[data-fi-milestone]');if(!b)return;e.preventDefault();e.stopPropagation();const id=b.getAttribute('data-fi-milestone-tool');if(id&&typeof openTool==='function')openTool(id);},true);
document.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-fi-milestone]')){e.preventDefault();e.target.click();}},true);


/* Equipment catalogs initialized at startup, before the first render. */
function equipmentTypes(kind){
  if(kind==='computers')return EQUIPMENT_COMPUTERS;
  const x=state?.config?.componentTypes;
  return [...EQUIPMENT_COMPONENT_DEFAULT,...(Array.isArray(x)?x:[]).filter(v=>Array.isArray(v)&&v.length===2&&!EQUIPMENT_COMPONENT_DEFAULT.some(d=>d[0]===v[0]))];
}
function equipmentRows(t,kind){return Array.isArray(t?.equipmentTracking?.[kind])?t.equipmentTracking[kind]:[]}
function equipmentStats(t,kind){
  const rows=equipmentRows(t,kind),seen=new Set(),totals={};
  rows.forEach(r=>{if(!r||!r.type)return;let id=String(r.serial||r.unitId||r.id||'').trim();let unique=kind+'|'+r.type+'|'+id;if(!id||seen.has(unique))return;seen.add(unique);totals[r.type]=(totals[r.type]||0)+1});
  return {rows:rows.length,unique:seen.size,totals,swaps:rows.filter(r=>r.action==='Swap' || r.action==='Replacement').length};
}
function equipmentBadges(t,mode){return ['computers','components'].map(kind=>{
  const st=equipmentStats(t,kind),types=equipmentTypes(kind),label=kind==='computers'?'COMPUTER TRACKING':'COMPONENT TRACKING';
  const tally=types.map(([code])=>`${code} ${st.totals[code]||0}`).join(' · ');
  const rows=equipmentRows(t,kind),last=new Map();
  rows.forEach(r=>{const key=String(r?.type||'')+'|'+String(r?.serial||r?.unitId||'').trim();if(r?.serial||r?.unitId)last.set(key,String(r.action||''))});
  const states=[...last.values()];
  const urgent=states.some(x=>/Failed|Missing/i.test(x));
  const pending=states.some(x=>/Borrowed|Swap|Replacement/i.test(x));
  const tone=urgent?'equipment-critical':pending?'equipment-warning':st.rows?'equipment-complete':'equipment-neutral';
  return `<button type="button" class="equipment-badge b761-uniform-badge ${mode==='c11'?'c11-badge c11-wafer-badge':''} ${tone}" data-equipment-open="${esc(kind)}" data-equipment-tool="${esc(t.id)}" title="${esc(label)} — ${st.rows} recorded events. Click for swap history"><strong>${esc(customBadgeLabel(kind,label))}</strong><small>${esc(tally)}</small><em>${st.rows} events · ${st.unique} distinct units · ${st.swaps} swaps</em></button>`;
}).join('')}
function equipmentModal(id,kind,card=null,refresh=null){
 const t=card?dailyVisualDraft(card):state.tools.find(x=>String(x.id)===String(id));if(!t)return;
 const types=equipmentTypes(kind),rows=equipmentRows(t,kind);
 const opt=(v,label,sel)=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(label)}</option>`;
 const row=(r,i)=>`<div class="equipment-event" data-equipment-row="${i}"><div class="equipment-event-head"><b>ENTRY ${i+1}</b><button class="btn danger" type="button" data-equipment-remove="${i}">REMOVE</button></div><div class="equipment-fields"><label>Type<select data-eq="type">${types.map(([k,l])=>opt(k,k+' — '+l,r.type)).join('')}</select></label><label>Computer / Part ID or Serial<input data-eq="serial" value="${esc(r.serial||'')}" placeholder="Unit or serial number"></label><label>Action<select data-eq="action">${['Installed','Swap','Replacement','Borrowed','Removed','Returned','Failed','Other'].map(v=>opt(v,v,r.action)).join('')}</select></label><label>Date<input type="date" data-eq="date" value="${esc(r.date||'')}"></label><label>Source UTID<input data-eq="source" value="${esc(r.source||'')}" placeholder="From tool"></label><label>Destination UTID<input data-eq="destination" value="${esc(r.destination||id)}" placeholder="To tool"></label><label class="eq-wide">Reason / Notes<textarea data-eq="notes" rows="2">${esc(r.notes||'')}</textarea></label></div></div>`;
 modal(`<div class="modal-form equipment-modal"><h2>${kind==='computers'?'COMPUTER':'COMPONENT'} TRACKING — ${esc(id)}</h2><p class="helper">Track each installation, replacement, failure and transfer. Enter a serial or unit ID to count distinct units accurately. A record is an event, not necessarily an additional unit.</p><div class="equipment-summary">${rows.length} recorded events · ${equipmentStats(t,kind).unique} distinct units</div><div id="equipment-events">${rows.map(row).join('')}</div><div class="modal-actions"><button type="button" class="btn" data-equipment-add>+ ADD ENTRY</button><button type="button" class="btn" data-modal-cancel>CANCEL</button><button type="button" class="btn save" data-equipment-save="${esc(kind)}" data-equipment-tool="${esc(id)}">SAVE EQUIPMENT HISTORY</button></div></div>`);
 document.querySelector('#equipment-events')._rowTemplate=row;
 if(card){
  const save=document.querySelector('#modalBody [data-equipment-save]');
  save.textContent='Apply to draft';
  save.removeAttribute('data-equipment-save');
  save.onclick=e=>{
   e.preventDefault();e.stopPropagation();
   const entries=equipmentReadRows();
   if(entries.some(r=>!r.type||!r.action))return alert('Every entry needs a type and action.');
   card.equipment36??={};card.equipment36[kind]=entries;dirty=true;closeModal();refresh()
  }
 }
}
function equipmentReadRows(){return [...document.querySelectorAll('[data-equipment-row]')].map(el=>{
 let val=k=>el.querySelector(`[data-eq="${k}"]`)?.value?.trim()||'';
 return {type:val('type'),serial:val('serial'),action:val('action'),date:val('date'),source:val('source'),destination:val('destination'),notes:val('notes')};
});}
function equipmentSave(id,kind){
 const t=state.tools.find(x=>String(x.id)===String(id));if(!t)return;
 const rows=equipmentReadRows();if(rows.some(r=>!r.type||!r.action)){alert('Every entry needs a type and action.');return;}
 const old=clone(t.equipmentTracking||{});t.equipmentTracking=t.equipmentTracking||{};t.equipmentTracking[kind]=rows;
 if(!saveState(`${kind.toUpperCase()} TRACKING SAVED — ${id}`)){t.equipmentTracking=old;alert('SAVE FAILED. Your changes were not confirmed. Check storage space and backup before proceeding.');return;}
 closeModal();render();toast('EQUIPMENT HISTORY SAVED');
}
function equipmentCatalogModal(){const types=equipmentTypes('components');modal(`<div class="modal-form equipment-modal"><h2>COMPONENT TYPE CATALOG</h2><p class="helper">FWA and LCA are built-in. Add more common FI components here. New types will be available for every tool.</p><div id="eq-catalog-list">${types.map(([code,name],i)=>`<div class="eq-catalog-row"><input data-eq-code value="${esc(code)}" ${i<2?'readonly':''} aria-label="Code"><input data-eq-name value="${esc(name)}" ${i<2?'readonly':''} aria-label="Name"></div>`).join('')}</div><div class="modal-actions"><button class="btn" type="button" data-equipment-catalog-add>+ ADD TYPE</button><button class="btn" type="button" data-modal-cancel>CANCEL</button><button class="btn save" type="button" data-equipment-catalog-save>SAVE COMPONENT TYPES</button></div></div>`)}
function equipmentCatalogSave(){let all=[...document.querySelectorAll('.eq-catalog-row')].map(el=>[el.querySelector('[data-eq-code]').value.trim(),el.querySelector('[data-eq-name]').value.trim()]);if(all.some(([a,b])=>!a||!b)||new Set(all.map(x=>x[0].toLowerCase())).size!==all.length){alert('Each component needs a unique abbreviation and a name.');return}let old=clone(state.config.componentTypes||[]);state.config.componentTypes=all.slice(2);if(!saveState('COMPONENT TYPE CATALOG SAVED')){state.config.componentTypes=old;alert('CATALOG SAVE FAILED');return}closeModal();render()}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-equipment-open],[data-equipment-add],[data-equipment-remove],[data-equipment-save],[data-equipment-catalog],[data-equipment-catalog-add],[data-equipment-catalog-save]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(b.dataset.equipmentOpen)return equipmentModal(b.dataset.equipmentTool,b.dataset.equipmentOpen);
 if(b.hasAttribute('data-equipment-catalog'))return equipmentCatalogModal();
 if(b.hasAttribute('data-equipment-catalog-add')){let el=document.createElement('div');el.className='eq-catalog-row';el.innerHTML='<input data-eq-code placeholder="Abbreviation"><input data-eq-name placeholder="Component name">';document.querySelector('#eq-catalog-list').append(el);return}
 if(b.hasAttribute('data-equipment-catalog-save'))return equipmentCatalogSave();
 if(b.hasAttribute('data-equipment-add')){let holder=document.querySelector('#equipment-events');let idx=holder.querySelectorAll('[data-equipment-row]').length;let kind=document.querySelector('[data-equipment-save]').dataset.equipmentSave;let id=document.querySelector('[data-equipment-save]').dataset.equipmentTool;let types=equipmentTypes(kind);let r={type:types[0]?.[0]||'',serial:'',action:'Installed',date:today(),source:'',destination:id,notes:''};holder.insertAdjacentHTML('beforeend',holder._rowTemplate(r,idx));holder.lastElementChild.scrollIntoView({block:'nearest'});return}
 if(b.hasAttribute('data-equipment-remove')){b.closest('[data-equipment-row]')?.remove();return}
 if(b.hasAttribute('data-equipment-save'))return equipmentSave(b.dataset.equipmentTool,b.dataset.equipmentSave);
},true);

})();




/* V6.1.4 checklist collapse controls */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-collapse-target]');
  if(!b)return;
  const el=document.getElementById(b.dataset.collapseTarget);
  if(!el)return;
  const collapsed=el.classList.toggle('collapsed');
  b.textContent=collapsed?'EXPAND':'MINIMIZE';
});

// V6.5.83 RENDER RECOVERY + PRESENTATION SCROLL LOCK:
// fixes Next System Tasks FACTD scope error, Presentation Tool Edit browser scrolling, and adds persistent Save/Cancel/X actions.

// V6.5.88 PRESENTATION TOOL EDIT OVERLAY LOCK: Presentation remains on the live wallboard; Tool Edit is a dedicated fixed overlay with its own scroll owner and persistent actions.

/* V10.3.4 measured Live Operations geometry.
   Normal Live Operations has an auto-height page, so percentage heights on the
   middle/right columns cannot reliably consume the left column's intrinsic
   height. Measure the real left-column content plus the remaining viewport and
   give the three-column grid one explicit shared height. Presentation Mode has
   its own fixed viewport contract and is intentionally excluded. */
let badgeHeightObserver=null, measuredRightBadge=null;
function matchLiveBadgeHeights(){
  const card=document.querySelector('#app .cc74-live');
  const rightBadge=card?.querySelector('.cc59-badges .c11-badges>button.b761-uniform-badge');
  if(!rightBadge||rightBadge!==measuredRightBadge){
    badgeHeightObserver?.disconnect();
    badgeHeightObserver=null;
    measuredRightBadge=rightBadge;
  }
  if(!rightBadge)return;
  const apply=height=>{
    if(height>0)card.style.setProperty('--live-badge-height',height+'px');
  };
  if(!badgeHeightObserver){
    apply(rightBadge.offsetHeight);
    if(window.ResizeObserver){
      badgeHeightObserver=new ResizeObserver(([entry])=>{
        apply(entry?.borderBoxSize?.[0]?.blockSize||rightBadge.offsetHeight);
      });
      badgeHeightObserver.observe(rightBadge,{box:'border-box'});
    }
  }
}
// Every normal page shares one fixed desktop canvas. Browser zoom remains native;
// the unzoomed browser viewport selects a common baseline fit, never the current page height.
function liveBrowserZoom(inner,outer){
  if(!(inner>0&&outer>0))return 1;
  const ratio=outer/inner;
  const steps=[.25,.33,.5,.67,.75,.8,.9,1,1.1,1.25,1.5,1.75,2,2.5,3,4,5];
  return steps.reduce((a,b)=>Math.abs(Math.log(ratio/b))<Math.abs(Math.log(ratio/a))?b:a,1);
}
function syncLiveStyles(){
  const active=!document.body.classList.contains('presentation-mode')&&!document.body.classList.contains('screenshot-mode');
  document.documentElement.classList.toggle('cc143-desktop-fit',active);
  const normal=document.getElementById('cc142-responsive-style'),fixed=document.getElementById('cc143-desktop-style');
  if(!normal||!fixed)return;
  const ready=!!fixed.sheet;
  if(active&&ready){fixed.media='all';normal.media='not all'}
  else{normal.media='all';fixed.media='not all'}
}
function fitMessage(well){
  if(!well.clientWidth||!well.clientHeight)return;
  const lines=[...well.querySelectorAll(':scope > :not(.live-ship-outlook),:scope > .live-ship-outlook > *')].filter(el=>el.textContent.trim()&&el.getClientRects().length);
  if(!lines.length)return;
  const h=well.clientHeight;
  const title=well.querySelector(':scope > strong');
  const font=(el,n)=>el.style.setProperty('font-size',n+'px','important');
  const search=(limit,fits)=>{
    let a=1,b=Math.ceil(limit),best=1;
    while(a<=b){const n=(a+b)>>1;if(fits(n)){best=n;a=n+1}else b=n-1}
    return best;
  };
  // Determine width limits separately so a long reason cannot shrink the headline.
  const limits=lines.map(el=>{
    const maxLines=el.matches('small')&&el.textContent.length>26?2:1;
    return search(h,n=>{
      font(el,n);
      return el.scrollWidth<=el.clientWidth&&el.offsetHeight<=Math.ceil(1.08*n*maxLines)+1;
    });
  });
  const headlineLimit=limits[lines.indexOf(title)]||h;
  const paint=n=>lines.forEach((el,i)=>font(el,Math.min(limits[i],el===title?2*n:Math.min(n,Math.floor(headlineLimit*.86)))));
  const fits=()=>well.scrollHeight<=h&&well.scrollWidth<=well.clientWidth;
  const best=search(h,n=>{paint(n);return fits()});
  paint(best);
  // Spend remaining vertical room on the headline first.
  if(title&&lines.includes(title)){
    const size=search(limits[lines.indexOf(title)],n=>{font(title,n);return fits()});
    font(title,size);
  }
}
// One width limit per text role across the entire tool card.
function fitIdentity30(){
 const cards=document.querySelectorAll('#app .cc58-information .cc55-tool-details,#app .banner156 .cc62-mini-content');
 if(!cards.length)return;
 const ctx=document.createElement('canvas').getContext('2d');
 if(!ctx)return;
 ctx.font='900 100px "Arial Black",Arial,sans-serif';
 for(const card of cards){
  const cells=[...card.querySelectorAll('.c11-id-badge,.compact-tool-badge')];
  if(!cells.length||!cells[0].clientHeight)continue;
  const sizes=[Infinity,Infinity];
  for(const cell of cells){
   const parts=[cell.firstElementChild,cell.lastElementChild];
   for(let i=0;i<2;i++){
    const text=parts[i].textContent.trim().toUpperCase();
    const width=Math.max(ctx.measureText(text).width,1);
    sizes[i]=Math.min(sizes[i],cell.clientHeight*(i ? .39 : .30),cell.clientWidth*94/width);
    if(text)parts[i].title=text;
   }
  }
  sizes.forEach((size,i)=>card.style.setProperty(i?'--value30':'--label30',Math.max(1,Math.floor(size*10)/10)+'px'));
 }
}
function fitLiveReadouts(){
  fitIdentity30();
  document.querySelectorAll('#app .wide155 .cc77-daily-status .status19').forEach(el=>{
   const box=el.parentElement;
   if(!box.clientHeight||!box.clientWidth)return;
   const limit=Math.min(23,Math.max(12,box.clientWidth*.037));
   const set=n=>el.style.setProperty('--status32',n+'px');
   set(limit);
   for(let n=limit-1;n>=Math.max(11,limit*.7)&&box.scrollHeight>box.clientHeight+1;n--)set(n);
  });
  document.querySelectorAll('#app .cc53-grid .live-fi-metric:not(.cycle154)>small').forEach(el=>{
   const parent=el.parentElement;
   if(!parent.clientHeight||!el.clientWidth)return;
   const max=Math.min(22,parent.clientHeight*.28,el.clientWidth*.036);
   const draw=n=>el.style.setProperty('font-size',n+'px','important');
   draw(max);
   for(let n=max-1;n>=Math.max(7,max*.48)&&el.scrollHeight>parent.clientHeight*.34+1;n--)draw(n)
  });

  document.querySelectorAll('#app .cc135-live-layout :is(.cc54-countdown,.live-cycle-card>.live-metric-body)').forEach(fitMessage);
}
(function watchToolSizing(){
  let pending=false;
  const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;fitLiveReadouts()})}};
  document.fonts?.ready.then(schedule);
  const app=document.getElementById('app');
  if(!app||!window.ResizeObserver)return;
  const ro=new ResizeObserver(schedule);
  const selector='.banner156 .cc62-mini-content,.cc135-live-layout :is(.cc55-tool-details,.cc73-information-body,.cc54-countdown,.live-cycle-card>.live-metric-body)';
  function attach(){ro.disconnect();app.querySelectorAll(selector).forEach(el=>ro.observe(el))}
  attach();
  new MutationObserver(records=>{
    if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))))attach();
  }).observe(app,{childList:true,subtree:true});
})();
function syncStickyShellHeight(){if(document.body.classList.contains('screenshot-mode')||document.body.classList.contains('presentation-mode')){document.documentElement.style.setProperty('--sticky-shell-height','0px');return}let sh=document.querySelector('#stickyShell');if(sh)document.documentElement.style.setProperty('--sticky-shell-height',Math.ceil(sh.getBoundingClientRect().height)+'px')}
function syncLiveCardGeometry(){
  const normal=!document.body.classList.contains('presentation-mode')&&!document.body.classList.contains('screenshot-mode');
  const live=normal&&document.body.dataset.center==='operations'&&document.body.dataset.sub==='live'&&
    !!document.querySelector('#app .v9-live-main>.cc135-live-layout');
  syncLiveStyles();
  document.documentElement.classList.toggle('cc135-live-fit',live);
  const browserZoom=liveBrowserZoom(window.innerWidth,window.outerWidth);
  document.documentElement.classList.toggle('cc143-high-zoom',normal&&browserZoom>1);
  const frame=document.querySelector('.app-frame');
  if(normal&&browserZoom<1){
    // Keep the same desktop width in CSS pixels as browser zoom shrinks it visually.
    frame?.style.setProperty('--cc-normal-width',window.outerWidth+'px');
  }else{
    frame?.style.removeProperty('--cc-normal-width');
  }
  syncStickyShellHeight();
  matchLiveBadgeHeights();
  fitLiveReadouts();
}

/* V10.1.2 shell geometry contract: the whole upper shell is one fixed unit.
   ResizeObserver keeps content offset exact at every browser zoom/reflow. */
(function v1012GeometryContract(){
  function syncShell(){
    if(document.body.classList.contains('presentation-mode')||document.body.classList.contains('screenshot-mode')) return;
    const shell=document.getElementById('stickyShell');
    if(!shell)return;
    const h=Math.ceil(shell.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--v1012-shell-h',h+'px');
  }
  function install(){
    syncShell();
    const shell=document.getElementById('stickyShell');
    if(shell&&window.ResizeObserver){new ResizeObserver(syncShell).observe(shell)}
    window.addEventListener('resize',syncShell,{passive:true});
    window.addEventListener('load',syncShell,{once:true});
    setTimeout(syncShell,0);setTimeout(syncShell,250);setTimeout(syncShell,1000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
  window.v1012LayoutDiagnostics=function(){
    const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)], r=e=>e?e.getBoundingClientRect():null;
    const main=r(q('#stickyShell .main-nav')), page=r(q('#stickyShell .pagebar')), bars=qa('#stickyShell .status-stack>.status-bar').map(r), heads=qa('#stickyShell .prototype-header>section').map(r);
    const cols=qa('.v10-card-grid>.v10-column').map(r), utid=r(q('.v10-id-badge')), badges=qa('.v10-badge').map(r), heroes=qa('.v10-status-card>strong.hero');
    const near=(a,b)=>Math.abs(a-b)<1.1;
    return {
      shellRowsEqual:!!(main&&page&&bars.length===3&&bars.every(x=>near(x.height,main.height))&&near(page.height,main.height)),
      headerEqual:heads.length===3&&heads.every(x=>near(x.height,heads[0].height)),
      columnsEqual:cols.length===3&&cols.every(x=>near(x.bottom,cols[0].bottom)),
      badgesEqualUtId:!!(utid&&badges.length&&badges.every(x=>near(x.height,utid.height))),
      heroBordersRemoved:heroes.every(e=>getComputedStyle(e).borderTopWidth==='0px'&&getComputedStyle(e).boxShadow==='none'),
      measurements:{mainNav:main&&main.height,pageNav:page&&page.height,statusBars:bars.map(x=>x.height),headers:heads.map(x=>x.height),columnBottoms:cols.map(x=>x.bottom),utid:utid&&utid.height,badges:badges.slice(0,5).map(x=>x.height)}
    };
  };
})();

// V12.0.20: handle tool-type navigation once, before legacy bubbling handlers.
// This prevents a second toggle handler from reopening the menu after selection.
document.addEventListener('click',function(e){
  const item=e.target.closest?.('[data-tool-type-target]');
  if(!item)return;
  const menu=item.closest('[data-tool-type-menu]');
  if(!menu)return;
  e.preventDefault();e.stopImmediatePropagation();
  document.querySelectorAll('[data-tool-type-menu].open').forEach(m=>{
    m.classList.remove('open');m.querySelector('[data-tool-type-toggle]')?.setAttribute('aria-expanded','false');
  });
  const target=document.getElementById(item.dataset.toolTypeTarget||'');
  if(target){
    const sticky=document.getElementById('stickyShell');
    const offset=sticky?.getBoundingClientRect().height||0;
    window.scrollTo({top:Math.max(0,target.getBoundingClientRect().top+window.scrollY-offset-10),behavior:'smooth'});
  }
},true);

;
/* Bundled source: js/multiuser-test.js */
if(!FI_B5){
(()=>{'use strict';
const CFG={
  tenantId:'cf75356e-fe8e-498d-be4b-37ec8fbf04cf',
  clientId:'af82f005-0e21-4926-8d5d-8b6f872ab8f4',
  redirectUri:'http://localhost:5500/redirect.html',
  graph:'https://graph.microsoft.com/v1.0',
  siteHost:'kla-my.sharepoint.com',
  sitePath:'/personal/neptune_garcia_kla_com',
  listName:'B7 FI Command Center',
  listId:'',
  scopes:['User.Read','Sites.ReadWrite.All']
};
let msalApp=null,account=null,site=null,list=null,columns=[],items=[],createdTestId=null;
const checks={signin:false,connect:false,read:false,write:false,readback:false,create:false,delete:false};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=(msg,kind='info')=>{let e=document.querySelector('#mu-status');if(e){e.className='mu-status '+kind;e.textContent=msg}};
function inject(){
 const style=document.createElement('style');style.textContent=`
 #mu-launch{position:static;z-index:auto;border:1px solid #54d8ff;background:#0b3150;color:#fff;font-weight:900;padding:6px 10px;border-radius:4px;cursor:pointer;box-shadow:none;white-space:nowrap;margin-right:12px}
 #mu-panel{position:fixed;inset:4vh 4vw;z-index:2147483641;background:#08131f;color:#fff;border:2px solid #176fa8;border-radius:10px;box-shadow:0 20px 80px #000b;display:none;overflow:auto;padding:22px;font-family:Arial,sans-serif}
 body.presentation-mode #mu-launch,body.presentation-mode #mu-panel,body.presentation-mode #mu-panel *{pointer-events:auto!important}\n#mu-panel.open{display:block}.mu-head{display:flex;align-items:center;justify-content:space-between;gap:15px;border-bottom:2px solid #176fa8;padding-bottom:12px}.mu-head h2{margin:0}.mu-close{font-size:28px;background:none;border:0;color:#fff;cursor:pointer}.mu-status{margin:14px 0;padding:12px;border-radius:6px;background:#16283a}.mu-status.ok{background:#123d2b}.mu-status.err{background:#511c25}.mu-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.mu-btn{background:#176fa8;color:#fff;border:1px solid #54d8ff;padding:9px 12px;border-radius:5px;font-weight:800;cursor:pointer}.mu-btn:disabled{opacity:.4;cursor:not-allowed}.mu-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin:12px 0}.mu-meta div{background:#101f2e;padding:9px;border-radius:5px}.mu-table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}.mu-table th,.mu-table td{border:1px solid #2d4961;padding:7px;vertical-align:top}.mu-table th{background:#12314b;position:sticky;top:0}.mu-table input{width:100%;box-sizing:border-box;background:#0d1c29;color:#fff;border:1px solid #45647c;padding:6px}.mu-pass{color:#29e58c}.mu-warn{color:#ffd84a}.mu-note{font-size:12px;color:#b9ccda;line-height:1.4}.mu-user{font-weight:800;color:#54d8ff}.mu-checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:7px;margin:12px 0}.mu-check{background:#101f2e;border:1px solid #2d4961;border-radius:5px;padding:8px;font-weight:800}.mu-check.pass{border-color:#29e58c;color:#29e58c}`;document.head.appendChild(style);
 const b=document.createElement('button');b.id='mu-launch';b.textContent='MULTI-USER DIAGNOSTICS';b.className='btn';b.hidden=true;document.body.appendChild(b);
 // V6.6.46: keep the internal diagnostics launcher hidden. The single visible Administration Center button opens it through data-shared-action=diagnostics.
 b.hidden=true;
 const p=document.createElement('section');p.id='mu-panel';p.innerHTML=`<div class="mu-head"><div><h2>B7 FI COMMAND CENTER — MULTI-USER CONNECTION TEST</h2><div class="mu-note">V15.0.45 · ONE TOOL = ONE ROW + SHARED SETTINGS · Microsoft Entra delegated authentication · Microsoft Graph · Microsoft List</div></div><button class="mu-close" id="mu-close">×</button></div><div id="mu-status" class="mu-status">Ready. Start the Command Center at http://localhost:5500, then sign in.</div><div class="mu-meta"><div><b>USER</b><br><span id="mu-user">Not signed in</span></div><div><b>SITE</b><br>${esc(CFG.siteHost+CFG.sitePath)}</div><div><b>LIST</b><br>${esc(CFG.listName)}<br><small id="mu-list-id">ID: not resolved</small></div><div><b>MODE</b><br>Shared List Test</div></div><div class="mu-checks" id="mu-checks"></div><div class="mu-actions"><button class="mu-btn" id="mu-signin">1 · SIGN IN WITH KLA</button><button class="mu-btn" id="mu-connect" disabled>2 · CONNECT + READ</button><button class="mu-btn" id="mu-refresh" disabled>3 · REFRESH / FIND EXTERNAL ROW</button><button class="mu-btn" id="mu-create" disabled>4 · CREATE TEMP TEST ROW</button><button class="mu-btn" id="mu-delete" disabled>5 · DELETE TEMP TEST ROW</button><button class="mu-btn" id="mu-listid">SET LIST ID</button><button class="mu-btn" id="mu-copyid" disabled>COPY LIST ID</button><button class="mu-btn" id="mu-signout" disabled>SIGN OUT</button></div><p class="mu-note"><b>Purpose:</b> This build preserves the current Command Center production data model while the shared-list connection is being validated. The panel below tests real multi-user read/write against the shared Microsoft List. Edit a test-row value and save it, then refresh from a second computer/user to verify shared updates. Saves use a change check to avoid silently overwriting a row changed by another user.</p><div id="mu-grid"></div>`;document.body.appendChild(p);
 b.onclick=()=>p.classList.add('open');p.querySelector('#mu-close').onclick=()=>p.classList.remove('open');
 p.querySelector('#mu-listid').onclick=()=>{let v=prompt('Paste the B7 FI Command Center Microsoft List ID from a connected laptop:',localStorage.getItem(LIST_ID_KEY)||'');if(v&&v.trim()){localStorage.setItem(LIST_ID_KEY,v.trim());list=null;status('List ID saved. Click 2 · CONNECT + READ.','ok')}};p.querySelector('#mu-copyid').onclick=()=>{let v=list?.id||localStorage.getItem(LIST_ID_KEY)||'';if(v)prompt('Copy this List ID to the other laptop:',v)};p.querySelector('#mu-signin').onclick=signIn;p.querySelector('#mu-connect').onclick=async()=>{
  if(sessionConnect)return;
  try{await initMsal();await authenticateList(true);await connect();await loadItems()}
  catch(error){status('CONNECT + READ FAILED — '+friendly(error),'err')}
 };p.querySelector('#mu-refresh').onclick=loadItems;p.querySelector('#mu-create').onclick=createTempRow;p.querySelector('#mu-delete').onclick=deleteTempRow;p.querySelector('#mu-signout').onclick=signOut;renderChecks();
}
let authInit=null,authRequired=false,nextAuthCheck=0;
const AUTH_REDIRECT_KEY='b7fi-auth-redirect-pending-v142',AUTH_ATTEMPT_KEY='b7fi-auth-redirect-attempted-v150';
let manualConnectRequested=false;
function initMsal(){
  if(authInit)return authInit;
  authInit=(async()=>{
    if(!window.msal){
      await new Promise((resolve,reject)=>{
        const src=document.querySelector('script[src*="@azure/msal-browser@"]')?.src;
        if(!src)return reject(new Error('Microsoft authentication library unavailable'));
        const script=document.createElement('script');
        script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error('Microsoft authentication library unavailable'));document.head.appendChild(script)
      })
    }
    if(!window.msal)throw new Error('Microsoft authentication library did not load. Check network access to cdn.jsdelivr.net.');
    const app=new msal.PublicClientApplication({auth:{clientId:CFG.clientId,authority:`https://login.microsoftonline.com/${CFG.tenantId}`,redirectUri:CFG.redirectUri,navigateToLoginRequestUrl:false},cache:{cacheLocation:'localStorage',storeAuthStateInCookie:false}});
    await app.initialize();
    const reply=await app.handleRedirectPromise?.();
    msalApp=app;
    const accounts=app.getAllAccounts(),hint=localStorage.getItem('b7fi-last-login-hint')?.toLowerCase();
    const remembered=hint&&accounts.find(a=>a.username?.toLowerCase()===hint);
    account=reply?.account||remembered||(!hint&&(app.getActiveAccount?.()||(accounts.length===1?accounts[0]:null)))||null;
    if(account)useAccount(account);
    if(reply?.account){sessionStorage.removeItem(AUTH_REDIRECT_KEY);sessionStorage.removeItem(AUTH_ATTEMPT_KEY)}
    return app;
  })().catch(error=>{authInit=null;throw error});
  return authInit;
}
function useAccount(value){
  account=value;
  if(account?.username)localStorage.setItem('b7fi-last-login-hint',account.username);
  msalApp.setActiveAccount?.(account);
  authRequired=false;nextAuthCheck=0;
  setSignedIn();
  pass('signin');
}
function isInteractionRequired(error){
  return error?.name==='InteractionRequiredAuthError'||
    ['interaction_required','login_required','consent_required','no_account_error','no_tokens_found','refresh_token_expired','monitor_window_timeout','silent_sso_error','no_account_in_silent_request','block_iframe_reload','iframe_closed_prematurely'].includes(error?.errorCode||error?.code);
}
function requireSignIn(cause){
  if(!authRequired)window.B7Log?.('AUTH_REQUIRED',{result:cause?.errorCode||cause?.code||'Microsoft rejected credentials'});
  authRequired=true;nextAuthCheck=Date.now()+60000;
  const error=new Error('Microsoft requires sign-in. Click the KLA header.');
  error.code='AUTH_REQUIRED';
  return error;
}
function setSignedIn(){document.querySelector('#mu-user').textContent=account?`${account.name||account.username} (${account.username})`:'Not signed in';let lid=document.querySelector('#mu-list-id');if(lid)lid.textContent='ID: '+(list?.id||localStorage.getItem(LIST_ID_KEY)||'not resolved');let cb=document.querySelector('#mu-copyid');if(cb)cb.disabled=!(list?.id||localStorage.getItem(LIST_ID_KEY));document.querySelector('#mu-connect').disabled=!account;document.querySelector('#mu-refresh').disabled=!list;document.querySelector('#mu-create').disabled=!list;document.querySelector('#mu-delete').disabled=!createdTestId;document.querySelector('#mu-signout').disabled=!account}
function renderChecks(){let e=document.querySelector('#mu-checks');if(!e)return;let names={signin:'SIGN IN',connect:'LIST FOUND',read:'READ',write:'UPDATE',readback:'READ-BACK',create:'CREATE',delete:'CLEANUP'};e.innerHTML=Object.entries(names).map(([k,n])=>`<div class="mu-check ${checks[k]?'pass':''}">${checks[k]?'PASS':'WAIT'} · ${n}</div>`).join('')}
function pass(k){checks[k]=true;renderChecks()}
async function signIn(){
  try{await oneClickConnect(true)}
  catch(error){status('MICROSOFT LIST CONNECTION FAILED — '+friendly(error),'err')}
}
async function signOut(){
  try{
    if(msalApp&&account)await msalApp.logoutPopup({account,postLogoutRedirectUri:CFG.redirectUri});
    account=null;site=list=null;items=[];localStorage.removeItem('b7fi-last-login-hint');
    leaveScenario();setSignedIn();document.querySelector('#mu-grid').innerHTML='';
    window.B7Log?.('AUTH_SIGNED_OUT');
    status('Signed out.');
  }catch(error){status('SIGN-OUT FAILED — '+friendly(error),'err')}
}
async function token(forceRefresh=false){
  await initMsal();
  if(!account||(authRequired&&!forceRefresh))throw requireSignIn();
  try{return (await msalApp.acquireTokenSilent({account,scopes:CFG.scopes,forceRefresh})).accessToken}
  catch(error){if(isInteractionRequired(error))throw requireSignIn(error);error.transient=true;throw error}
}
// V11.17.62: honor Graph throttling; do not blindly replay non-idempotent POSTs.
let graphCooldownUntil=0;
const waitGraph=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function graph(path,opt={}){
  const method=String(opt.method||'GET').toUpperCase();
  const retryable=['GET','HEAD','PATCH','DELETE','PUT'].includes(method);
  let refreshToken=false;
  for(let attempt=0;;attempt++){
    let pause=graphCooldownUntil-Date.now();if(pause>0)await waitGraph(pause);
    let t=await token(refreshToken);let r;
    const started=Date.now();
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    let txt;
    try{
      r=await fetch(CFG.graph+path,{...opt,signal:controller.signal,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json',...(opt.headers||{})}});
      txt=await r.text();
    }catch(e){
      window.B7Log?.(controller.signal.aborted?'LIST_TIMEOUT':'LIST_TRANSPORT_ERROR',{method,elapsedMs:Date.now()-started,result:errorCode(e)});
      if(retryable&&attempt<1&&!controller.signal.aborted){await waitGraph(1500);continue}
      if(controller.signal.aborted)throw Object.assign(new Error('Microsoft List request timed out. Local changes remain queued.'),{code:'LIST_TIMEOUT',transient:true});
      e.transient=true;throw e;
    }finally{clearTimeout(timeout)}
    const requestId=r.headers.get('request-id')||'';
    if(r.status===401&&!refreshToken){
      window.B7Log?.('LIST_HTTP_ERROR',{method,status:401,requestId,result:'refreshing token'});
      refreshToken=true;
      continue;
    }
    if(r.status===401){window.B7Log?.('LIST_HTTP_ERROR',{method,status:401,requestId});throw requireSignIn()}
    if((r.status===429||r.status===503||r.status===504)){
      let retryAfter=r.headers.get('Retry-After');let seconds=Number(retryAfter);
      let dateDelay=retryAfter&&!Number.isFinite(seconds)?Date.parse(retryAfter)-Date.now():0;
      let delay=Math.max(2000,Math.min(120000,Number.isFinite(seconds)&&retryAfter?seconds*1000:dateDelay>0?dateDelay:3000*2**attempt));
      graphCooldownUntil=Math.max(graphCooldownUntil,Date.now()+delay);
      window.B7Log?.('LIST_HTTP_ERROR',{method,status:r.status,requestId,retryAfterMs:delay});
      if(retryable&&attempt<1&&delay<=5000){await waitGraph(delay);continue}
    }
    let data=null;try{data=txt?JSON.parse(txt):null}catch{}
    if(!r.ok){
      if(![429,503,504].includes(r.status))window.B7Log?.('LIST_HTTP_ERROR',{method,status:r.status,requestId,result:data?.error?.code||''});
      const error=new Error(`${r.status} — ${data?.error?.message||r.statusText}`);
      error.status=r.status;error.code=data?.error?.code;error.transient=[408,429,500,502,503,504].includes(r.status);throw error;
    }
    return data;
  }
}
let connectPending=null;
async function connect(){if(connectPending)return connectPending;connectPending=connectCore().finally(()=>{connectPending=null});return connectPending}
async function connectCore(){try{status('Connecting to Microsoft Graph…');site=await graph(`/sites/${CFG.siteHost}:${CFG.sitePath}`);let saved=String(localStorage.getItem(LIST_ID_KEY)||CFG.listId||'').trim();list=null;if(saved){try{list=await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(saved)}?$select=id,name,displayName`)}catch(e){if(e.status!==404)throw e;localStorage.removeItem(LIST_ID_KEY);list=null}}if(!list){let ls=await graph(`/sites/${encodeURIComponent(site.id)}/lists?$select=id,name,displayName&$top=999`);list=(ls.value||[]).find(x=>(x.displayName||x.name||'').trim().toLowerCase()===CFG.listName.trim().toLowerCase())}if(!list)throw new Error(`The shared list could not be enumerated for this account even though SharePoint access may be granted. On a laptop that connects successfully, open Multi-User Diagnostics and copy its LIST ID, then use SET LIST ID on this laptop.`);localStorage.setItem(LIST_ID_KEY,list.id);let cs=await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/columns?$select=id,name,displayName,readOnly,hidden`);columns=(cs.value||[]).filter(c=>!c.hidden);pass('connect');setSignedIn();status(`PASS — Connected to “${list.displayName||list.name}” · LIST ID ${list.id}. Reading shared tools…`,'ok');document.querySelector('#mu-refresh').disabled=false;}catch(e){site=list=null;columns=[];status('CONNECTION FAILED — '+friendly(e),'err');throw e}}
async function loadItems(){try{if(!list)return connect();status('Refreshing shared Microsoft List data…');let d=await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items?$expand=fields&$top=200`);items=d.value||[];renderGrid();pass('read');status(`PASS — Read ${items.length} shared list item${items.length===1?'':'s'}. If you add a third row directly in Microsoft Lists, press 3 · REFRESH and confirm it appears here.`, 'ok')}catch(e){status('READ FAILED — '+friendly(e),'err');throw e}}
function fieldMap(){let m={};columns.forEach(c=>m[(c.displayName||c.name).trim().toLowerCase()]=c);return m}
function val(it,label){let c=fieldMap()[label.toLowerCase()];return c?it.fields?.[c.name]??'':''}
function editableColumns(){let wanted=['Title','UTID','Code Name','FI Status','Model','Customer','Sales Order','MFG Ship Date','Quarter','Family'],m=fieldMap();return wanted.map(x=>m[x.toLowerCase()]).filter(c=>c&&!c.readOnly)}
function isShipDateCol(c){return String(c?.displayName||c?.name||'').trim().toLowerCase()==='mfg ship date'}
function cleanDate(v){let s=String(v??'').trim();if(!s)return '';let m=s.match(/^(\d{4}-\d{2}-\d{2})/);return m?m[1]:s}
function renderGrid(){let g=document.querySelector('#mu-grid'),cols=editableColumns();if(!items.length){g.innerHTML='<p class="mu-warn">The list connected successfully but contains no items.</p>';return}g.innerHTML=`<table class="mu-table"><thead><tr>${cols.map(c=>`<th>${esc(c.displayName)}</th>`).join('')}<th>LAST MODIFIED</th><th>ACTION</th></tr></thead><tbody>${items.map(it=>`<tr data-mu-row="${esc(it.id)}">${cols.map(c=>`<td><input data-field="${esc(c.name)}" value="${esc(isShipDateCol(c)?cleanDate(it.fields?.[c.name]):(it.fields?.[c.name]??''))}"></td>`).join('')}<td>${esc(it.lastModifiedDateTime||'')}</td><td><button class="mu-btn" data-mu-save="${esc(it.id)}">SAVE SHARED ROW</button></td></tr>`).join('')}</tbody></table><p class="mu-note">Tip: for the first multi-user test, change only a harmless test value such as Customer on one of the two test tools. Save, then refresh on the second user's computer.</p>`;g.querySelectorAll('[data-mu-save]').forEach(b=>b.onclick=()=>saveRow(b.dataset.muSave))}
async function saveRow(id){try{let original=items.find(x=>x.id===id),row=document.querySelector(`[data-mu-row="${CSS.escape(id)}"]`);if(!original||!row)return;status(`Checking item ${id} for another user's changes…`);let current=await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(id)}?$expand=fields`);if(original.lastModifiedDateTime&&current.lastModifiedDateTime&&original.lastModifiedDateTime!==current.lastModifiedDateTime){status(`CONFLICT — Item ${id} changed after you loaded it. Your edit was NOT saved. Refresh shared data and review the other user's changes first.`,'err');return}let body={},byName=new Map(editableColumns().map(c=>[c.name,c]));row.querySelectorAll('[data-field]').forEach(i=>{let c=byName.get(i.dataset.field),v=i.value;if(isShipDateCol(c)){v=cleanDate(v);if(!v)return}body[i.dataset.field]=v});await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(id)}/fields`,{method:'PATCH',body:JSON.stringify(body)});pass('write');status(`PASS — Shared item ${id} saved. Reading it back now…`,`ok`);await loadItems();let verify=items.find(x=>x.id===id);if(verify){pass('readback');status(`PASS — UPDATE + READ-BACK verified for shared item ${id}.`,`ok`)}}catch(e){status('WRITE FAILED — '+friendly(e),'err')}}

async function createTempRow(){try{if(!list)return;status('Creating a temporary Microsoft List test row…');let cols=editableColumns(),body={};let title=cols.find(c=>(c.displayName||'').toLowerCase()==='title');if(title)body[title.name]='MULTI-USER TEST '+new Date().toISOString();let utid=cols.find(c=>(c.displayName||'').toLowerCase()==='utid');if(utid)body[utid.name]='MU-'+Date.now().toString().slice(-6);let r=await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items`,{method:'POST',body:JSON.stringify({fields:body})});createdTestId=String(r.id);pass('create');setSignedIn();status(`PASS — Created temporary shared row ${createdTestId}. It should now be visible directly in Microsoft Lists. Refreshing…`,'ok');await loadItems()}catch(e){status('CREATE FAILED — '+friendly(e),'err')}}
async function deleteTempRow(){try{if(!createdTestId)return;let id=createdTestId;status(`Deleting temporary test row ${id}…`);await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(id)}`,{method:'DELETE'});createdTestId=null;pass('delete');setSignedIn();await loadItems();status(`PASS — Temporary row ${id} deleted. End-to-end CREATE/READ/UPDATE/DELETE test is complete.`,'ok')}catch(e){status('DELETE FAILED — '+friendly(e),'err')}}

function errorCode(error){
  if(error?.status)return 'HTTP '+error.status;
  if(error?.code||error?.errorCode)return String(error.code||error.errorCode);
  if(/timed out/i.test(error?.message))return 'timeout';
  if(/conflict/i.test(error?.message))return 'conflict';
  if(/read-back/i.test(error?.message))return 'read-back mismatch';
  return error?.name||'Error';
}
function friendly(e){let s=e?.message||String(e);if(/AADSTS50011/i.test(s))return s+' Redirect URI mismatch: confirm http://localhost:5500/redirect.html is registered as SPA.';if(/403|accessDenied|insufficient/i.test(s))return s+' The signed-in user or Entra app may not have the required Microsoft Graph/List permission.';return s}

// V6.6.45 — One Tool = One Microsoft List Row shared-data bridge.
// REQUIRED LIST SCHEMA: Title (default) + a Multiple lines of text column named "Tool Data".
// Optional friendly columns (UTID, Code Name, FI Status, Model, Customer, Sales Order, MFG Ship Date, Quarter, Family)
// are populated when present, but the complete UTC state lives in Tool Data so one physical tool stays one List item.
let sharedActive=false,presenceTimer=null,lastSharedState=null,sessionId=(crypto.randomUUID?crypto.randomUUID():('S-'+Date.now()+'-'+Math.random().toString(16).slice(2)));
const TOOL_PREFIX='B7TOOL:', TOOL_DATA_LABEL='Tool Data', SHARED_MODE_KEY='b7fi-shared-mode-active-v6643', SHARED_KIND_KEY='b7fi-shared-dataset-kind-v7625', LIST_ID_KEY='b7fi-list-id-v1170', PRESENCE_PREFIX='B7PRESENCE:', ACTIVITY_PREFIX='B7ACTIVITY:';
function col(label){return fieldMap()[label.toLowerCase()]}
function setField(body,label,value){let c=col(label);if(c&&!c.readOnly)body[c.name]=value}
function itemVal(it,label){let c=col(label);return c?it.fields?.[c.name]:undefined}
function titleOf(it){return String(itemVal(it,'Title')||'')}
// V11.16: Shared list contains tools, presence, and activity in the SAME column.
// Never infer that a row is a tool merely because it has an `id` property.
function validToolRecord(t){
 if(!t||typeof t!=='object'||Array.isArray(t)||t._recordType)return false;
 const id=String(t.id??'').trim();
 if(!id||!/^[A-Za-z0-9][A-Za-z0-9_-]{1,39}$/.test(id)||/^(?:A-|P-|B7ACTIVITY:|B7PRESENCE:)/i.test(id))return false;
 // A real tool has a recognizable tool payload, not just an identifier.
 return !!(String(t.codename||t.model||t.toolStatus||'').trim() ||
          (t.shipping&&typeof t.shipping==='object') ||
          (t.keyTests&&typeof t.keyTests==='object'));
}
function parseToolData(it){
 const raw=String(itemVal(it,TOOL_DATA_LABEL)||'').trim();if(!raw)return null;
 try{const t=JSON.parse(raw);return validToolRecord(t)?t:null}catch(e){return null}
}
// V7.6.8: Tool Data is the authoritative one-row marker. Older shared rows may have a blank Title,
// so do not hide a valid tool just because B7TOOL:<UTID> was not written to Title.
function isToolRow(it){const title=titleOf(it);return !title.startsWith(ACTIVITY_PREFIX)&&!title.startsWith(PRESENCE_PREFIX)&&!!parseToolData(it)}
function toolIdFromRow(it){const d=parseToolData(it);return d?String(d.id):''}
function requireToolDataColumn(){let c=col(TOOL_DATA_LABEL);if(!c||c.readOnly)throw new Error('ONE-ROW SCHEMA REQUIRED — Add a Microsoft List column named “Tool Data” with type Multiple lines of text, then reconnect. V7.6.8 will not create chunk rows.');return c}
let verifiedSettingsRead=null;
async function refreshAllItems(){
  const all=[];
  let path=`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items?$expand=fields&$top=200`;
  while(path){
    const data=await graph(path.replace(CFG.graph,''));
    all.push(...(data.value||[]));
    path=data['@odata.nextLink']||'';
  }
  items=all;
  const cached=verifiedSettingsRead;
  if(cached&&cached.listId===list.id&&cached.siteId===site.id&&cached.expires>Date.now()){
    const listed=sharedMetaRow();
    const payload=listed?metaData(listed)?.value:null;
    if(canonicalValue(payload)===cached.previous){
      items=[...all.filter(row=>String(row.id)!==String(cached.row.id)),cached.row];
      return items;
    }
  }
  verifiedSettingsRead=null;
  return items;
}
function toolRowFields(tool){if(!validToolRecord(tool))throw new Error('SAVE BLOCKED: not a valid physical tool record.');requireToolDataColumn();let b={},cleanTool=JSON.parse(JSON.stringify(tool));delete cleanTool._sharedRowId;setField(b,'Title',TOOL_PREFIX+String(cleanTool.id));setField(b,TOOL_DATA_LABEL,JSON.stringify(cleanTool));setField(b,'UTID',cleanTool.id);setField(b,'Code Name',cleanTool.codename||'');setField(b,'FI Status',cleanTool.toolStatus||'');setField(b,'Model',cleanTool.model||'');setField(b,'Customer',cleanTool.customer||'');setField(b,'Sales Order',cleanTool.salesOrder||'');setField(b,'MFG Ship Date',cleanTool.shipDate?cleanDate(cleanTool.shipDate):null);setField(b,'Quarter',cleanTool.quarter||'');setField(b,'Family',cleanTool.family||'');setField(b,'Last Updated By',account?.username||account?.name||'');setField(b,'Revision',String((Number(tool._sharedRevision)||0)+1));return b}
async function createRow(fields){return graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items`,{method:'POST',body:JSON.stringify({fields})})}
async function patchRow(id,fields,etag){return graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(id)}/fields`,{method:'PATCH',headers:etag?{'If-Match':etag}:{},body:JSON.stringify(fields)})}
async function deleteRow(id){try{return await graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(id)}`,{method:'DELETE'})}catch(e){if(String(e.message||'').startsWith('404'))return null;throw e}}
async function upsertTool(tool,refresh=true){if(!validToolRecord(tool))throw new Error('SAVE BLOCKED: non-tool record cannot be synchronized.');requireToolDataColumn();if(refresh)await refreshAllItems();let id=String(tool.id),matches=items.filter(it=>isToolRow(it)&&toolIdFromRow(it)===id),row=matches[0],f=toolRowFields(tool);if(row)await patchRow(row.id,f);else await createRow(f);if(matches.length>1)console.warn('Duplicate UTID in List; no automatic deletion:',id,matches.length)}
function decodeSharedTools(){requireToolDataColumn();let out=[],seen=new Set();for(const it of items){let t=parseToolData(it);if(!t)continue;let id=String(t.id);if(seen.has(id))continue;seen.add(id);t=JSON.parse(JSON.stringify(t));
  // Friendly List columns can be edited directly in Microsoft Lists. When present/nonblank they override
  // the matching Tool Data value on read, while Tool Data continues to hold the complete UTC state.
  let overlays=[['UTID','id'],['Code Name','codename'],['FI Status','toolStatus'],['Model','model'],['Customer','customer'],['Sales Order','salesOrder'],['MFG Ship Date','shipDate'],['Quarter','quarter'],['Family','family']];
  for(const [label,key] of overlays){let v=itemVal(it,label);if(v!==undefined&&(String(v??'').trim()!==''||key==='shipDate'||key==='customer'||key==='salesOrder')){if(key==='id'&&String(v)!==String(t.id)){console.warn('UTID column differs from Tool Data; keeping validated ID',t.id);continue}if(key==='toolStatus'){
    const phase=window.B7CanonicalToolStatus?.(v)||v;
    if(['OPI','OI','FI','Engineering','Powered Down','Packing','Shipped','Archived'].includes(phase))t[key]=phase;
    continue;
  }
  t[key]=label==='MFG Ship Date'?cleanDate(v):(v??'')}}
  t=window.B7NormalizeToolForSync?window.B7NormalizeToolForSync(t):t;t._sharedRowId=String(it.id);out.push(t)}return out}
async function loadSharedScenario(localState){requireToolDataColumn();await refreshAllItems();let sharedTools=decodeSharedTools(),have=new Set(sharedTools.map(t=>String(t.id)));
  // Repair legacy one-row records whose Tool Data is valid but Title was left blank.
  for(const it of items){let t=parseToolData(it);if(t&&!titleOf(it).startsWith(TOOL_PREFIX)){let b={};setField(b,'Title',TOOL_PREFIX+String(t.id));if(Object.keys(b).length)await patchRow(it.id,b)}}
  // Never seed a populated shared list with local/browser test tools automatically.
  if(!sharedTools.length && items.length===0)console.warn('Shared list empty: explicit import is required to publish local tools.');await refreshAllItems();sharedTools=decodeSharedTools();let out=JSON.parse(JSON.stringify(localState));Object.assign(out,sharedSnapshot(sharedTools));lastSharedState=JSON.parse(JSON.stringify(out));return out}
// V14.0.90: canonical comparison and guarded three-way saves.
function canonicalValue(value){if(value===undefined)return 'null';if(Array.isArray(value))return '['+value.map(canonicalValue).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).filter(k=>!['_sharedRowId','_sharedRevision','createdAt'].includes(k)).sort().map(k=>JSON.stringify(k)+':'+canonicalValue(value[k])).join(',')+'}';return JSON.stringify(value)}
function mergeSharedChanges(base,local,remote,path='record'){
 if(canonicalValue(local)===canonicalValue(base))return remote;
 if(canonicalValue(remote)===canonicalValue(base)||canonicalValue(local)===canonicalValue(remote))return local;
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
 if(plain(base)&&plain(local)&&plain(remote)){const out={...remote};for(const key of new Set([...Object.keys(base),...Object.keys(local)])){if(['_sharedRowId','_sharedRevision','createdAt'].includes(key))continue;const merged=mergeSharedChanges(base[key],local[key],remote[key],path+'.'+key);if(merged===undefined)delete out[key];else out[key]=merged}return out}
 throw new Error('SYNC CONFLICT: '+path+' changed on another laptop. Your local edit is retained. Review the remote value before retrying.');
}
const SHARED_STATE_TITLE='B7STATE:COMMAND';
function sharedMeta(st){const out={};for(const key of ['priorities','priorityMeta','actions','references','meetings','statusRecords','alerts'])if(st?.[key]!==undefined)out[key]=st[key];if(st?.config){out.config={...st.config};for(const k of ['toolViewQuarter','summaryViewQuarter','shippingViewQuarter','cycleViewQuarter'])delete out.config[k]}return out}
function sharedMetaRow(){
  const rows=items.filter(it=>titleOf(it)===SHARED_STATE_TITLE);
  return rows.sort((a,b)=>
    (Date.parse(b.lastModifiedDateTime)||0)-(Date.parse(a.lastModifiedDateTime)||0)
    || Number(b.id)-Number(a.id)
  )[0];
}
function decodedSharedMeta(){const row=sharedMetaRow(),data=row?metaData(row):null;return data?._recordType==='commandState'?data.value:null}
function sharedSnapshot(tools){return {...(decodedSharedMeta()||{}),environment:'SCENARIO TEST',tools}}
function verifiesSharedChanges(base,expected,actual){
  if(!actual)return false;
  if(!base)return canonicalValue(expected)===canonicalValue(actual);
  try{return canonicalValue(mergeSharedChanges(base,expected,actual))===canonicalValue(actual)}
  catch{return false}
}
async function syncChangedTools(nextState,baselineState){
 if(!sharedActive||!list)return;requireToolDataColumn();
 const previous=baselineState||lastSharedState||{tools:[]};
 const normal=t=>window.B7NormalizeToolForSync?window.B7NormalizeToolForSync(t):t;
 const before=new Map((previous.tools||[]).map(t=>[String(t.id),t]));
 const changed=(nextState.tools||[]).filter(t=>canonicalValue(t)!==canonicalValue(before.get(String(t.id))));
 if(changed.some(t=>!validToolRecord(t)))throw new Error('SYNC BLOCKED: malformed tool record');
 await refreshAllItems();const remoteTools=new Map(decodeSharedTools().map(t=>[String(t.id),t])),writes=[];
 for(const t of changed){const id=String(t.id),base=before.get(id),remote=remoteTools.get(id),row=items.find(it=>isToolRow(it)&&toolIdFromRow(it)===id);
 if(base&&!remote)throw new Error('SYNC CONFLICT: '+id+' was deleted remotely. It will not be recreated.');
 if(!base&&remote&&canonicalValue(remote)!==canonicalValue(t))throw new Error('SYNC CONFLICT: UTID '+id+' already exists remotely.');
 const merged=base?mergeSharedChanges(normal(base),t,remote,id):t;
 if(!row||canonicalValue(merged)!==canonicalValue(remote))writes.push({tool:merged,row,remote});}
 const localMeta=sharedMeta(nextState),baseMeta=sharedMeta(previous),remoteMeta=decodedSharedMeta();
 const metaChanged=canonicalValue(localMeta)!==canonicalValue(baseMeta);
 const mergedMeta=metaChanged?(remoteMeta?mergeSharedChanges(baseMeta,localMeta,remoteMeta,'Command Center'):localMeta):null;
 const writeMeta=mergedMeta&&canonicalValue(mergedMeta)!==canonicalValue(remoteMeta);
 // Preflight all conflicts before any write; ETags guard races after the read.
 for(const w of writes){if(w.row)await patchRow(w.row.id,toolRowFields(w.tool),w.row.eTag||w.row['@odata.etag']);else await createRow(toolRowFields(w.tool));}
 let settingsRowId;
 if(writeMeta){
   const row=sharedMetaRow(),fields={};
   setField(fields,'Title',SHARED_STATE_TITLE);
   setField(fields,TOOL_DATA_LABEL,JSON.stringify({_recordType:'commandState',value:mergedMeta}));
   if(row){
     await patchRow(row.id,fields,row.eTag||row['@odata.etag']);
     settingsRowId=row.id;
   }else{
     const created=await createRow(fields);
     settingsRowId=created?.id;
   }
 }
 let verified,mismatch='',verifiedSettingsRow;
 for(let attempt=0;attempt<3;attempt++){
   if(attempt===0&&(writes.length||settingsRowId))for(const x of activeSave?.saves||[])window.B7Log?.('LIST_SAVE_ACCEPTED',x);
   if(writes.length){
    if(writes.length<=3&&writes.every(w=>w.row?.id)){
     const rows=await Promise.all(writes.map(w=>graph(`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(w.row.id)}?$expand=fields`)));
     for(const row of rows)items=items.map(it=>String(it.id)===String(row.id)?row:it);
    }else await refreshAllItems()
   }
   if(settingsRowId&&!verifiedSettingsRow){
     // Read the exact item written. The collection can still contain an older copy.
     const path=`/sites/${encodeURIComponent(site.id)}/lists/${encodeURIComponent(list.id)}/items/${encodeURIComponent(settingsRowId)}?$expand=fields`;
     const row=await graph(path);
     const payload=metaData(row);
     const actual=payload?._recordType==='commandState'?payload.value:null;
     if(verifiesSharedChanges(remoteMeta,mergedMeta,actual)){
       verifiedSettingsRow=row;
       verifiedSettingsRead={
         listId:list.id,siteId:site.id,row,previous:canonicalValue(remoteMeta),expires:Date.now()+60000,
       };
     }
   }else if(writeMeta&&!settingsRowId&&!writes.length){
     await refreshAllItems();
   }
   if(verifiedSettingsRow){
     items=[...items.filter(item=>String(item.id)!==String(verifiedSettingsRow.id)),verifiedSettingsRow];
   }
   verified=decodeSharedTools();
   const byId=new Map(verified.map(t=>[String(t.id),t]));
   const unverified=writes.find(w=>!verifiesSharedChanges(w.remote,normal(w.tool),byId.get(String(w.tool.id))));
   const settingsMatch=settingsRowId?Boolean(verifiedSettingsRow):verifiesSharedChanges(remoteMeta,mergedMeta,decodedSharedMeta());
   mismatch=unverified?String(unverified.tool.id):mergedMeta&&!settingsMatch?'shared settings':'';
   if(!mismatch)break;
   if(attempt<2)await waitGraph(500*2**attempt);
 }
 if(mismatch){
   if(mismatch==='shared settings')window.B7Log?.('LIST_SETTINGS_READBACK_MISMATCH',{rowId:settingsRowId||'',result:'Saved settings unavailable from List'});
   throw Object.assign(new Error('LIST READ-BACK FAILED: '+mismatch+' differs from the saved record'),{transient:true});
 }
 const out=sharedSnapshot(verified);lastSharedState=JSON.parse(JSON.stringify(out));lastAutoSyncSignature=toolSignature(verified)+'|'+canonicalValue(decodedSharedMeta());updateFooter('SCENARIO TEST');return out;
}

let syncChain=Promise.resolve(true), syncTimer=null, activeSave=null, nextSave=null, failedSyncSnapshot=null;
let pendingWrites=0, saveRetryAt=0, saveFailureCount=0;
const OUTBOX_KEY='b7fi-shared-save-outbox-v1';

function sharedSaveScope(){
  return [site?.id,list?.id,sharedKind(),account?.username||''].join('|');
}
let elapsed43=null,error43='',shown43=null,manual43=false,attempt43=0;
const journal=window.journal43;
const queue43=()=>[...(activeSave?.saves||[]),...(nextSave?.saves||[])];
function info43(){
 const user=account?.name||account?.username,devices=sharedActive?activeUserDetails():[];
 const queue=queue43().map(x=>({...x,event:'LIST_SAVE_PENDING'}));
 const local=location.protocol==='file:'||localStorage.getItem(SHARED_MODE_KEY)==='0';
 const label=local?'Local mode':navigator.onLine===false?'Offline':authRequired?'Sign in required':sessionConnect?'Connecting':!sharedActive?'Disconnected':syncState==='ERROR'?'Sync paused':syncState==='RETRYING'?'Retry scheduled':pendingWrites?'Connected · syncing':queue.length?'Upload pending':autoSyncBusy?'Checking List':syncState==='SYNCED'?'List connected':'Checking connection';
 return {label,user,queue,devices,last:lastSyncSuccess,ms:elapsed43,error:error43||(!local&&(authRequired||syncState==='ERROR'||navigator.onLine===false)?label:''),recent:items.flatMap(it=>{
  if(!sharedActive||!titleOf(it).startsWith(PRESENCE_PREFIX))return [];
  const d=metaData(it);return (Array.isArray(d?.recent)?d.recent:[]).map(x=>({...x,user:d.user,device:d.device}))
 }).sort((a,b)=>b.at-a.at)}
}
function compact43(x){return {tools:x.tools||[],...sharedMeta(x),environment:'SCENARIO TEST'}}
window.sync43={scope:()=>sharedActive?sharedSaveScope():'local',info:info43,shown:s=>{shown43=JSON.parse(JSON.stringify(compact43(s)))},async run(action){
 if(action==='Diagnostics'){document.querySelector('#mu-panel')?.classList.add('open');return}
 if(location.protocol==='file:')throw Error('Run START-COMMAND-CENTER.bat for Microsoft List access');
 if(sessionConnect||pendingWrites||manual43)throw Error('Already connecting or uploading. Your queue is retained.');
 if(Date.now()<graphCooldownUntil)throw Error('Microsoft requested a pause. Retry after '+new Date(graphCooldownUntil).toLocaleTimeString());
 manual43=true;
 try{
  if(autoSyncBusy){for(let i=0;i<160&&autoSyncBusy;i++)await waitGraph(100);if(autoSyncBusy)throw Error('Refresh still running')}
  if(action==='Sign in again'){
   await initMsal();
   const login=await msalApp.loginPopup({scopes:CFG.scopes,redirectUri:CFG.redirectUri,prompt:'login',loginHint:account?.username});
   if(account?.username&&login.account?.username!==account.username)throw Error('Sign back into the same account to preserve your pending edits.');
   useAccount(login.account)
  }
  if(action==='Review conflict'){
   if(!activeSave||!error43||!sharedActive||activeSave.scope!==sharedSaveScope())throw Error('No paused upload for this account.');
   if(editingIsActive())throw Error('Finish editing before reviewing a conflict.');
   await refreshAllItems();
   const remote=sharedSnapshot(decodeSharedTools()),batch=activeSave;
   const base=JSON.parse(JSON.stringify(batch.baseline)),local=JSON.parse(JSON.stringify(batch.snapshot));
   const changes=[];
   function review(b,l,r,path){
    if(!b||!l||!r)return;
    for(const k of Object.keys(l)){
     if(['__proto__','constructor','prototype','_sharedRevision','_sharedRowId','createdAt'].includes(k))continue;
     const a=b[k],v=l[k],w=r[k];
     if(canonicalValue(a)===canonicalValue(v)||canonicalValue(a)===canonicalValue(w)||canonicalValue(v)===canonicalValue(w))continue;
     if([a,v,w].every(x=>x&&typeof x==='object'&&!Array.isArray(x))){review(a,v,w,path+'.'+k);continue}
     if([a,v,w].some(x=>typeof x==='object'||x===undefined||String(x).length>500))continue;
     const choice=prompt(path+'.'+k+'\nPrevious: '+a+'\nYour edit: '+v+'\nMicrosoft List: '+w+'\nType LOCAL to submit your edit or LIST to keep the List value. Cancel leaves your queue unchanged.');
     const pick=choice?.trim().toUpperCase();
     if(!['LOCAL','LIST'].includes(pick))throw Error('Review cancelled. No changes applied.');
     b[k]=w;if(pick==='LIST')l[k]=w;
     changes.push(path+'.'+k+' · '+pick)
    }
   }
   for(const t of local.tools)review(base.tools.find(x=>x.id===t.id),t,remote.tools.find(x=>x.id===t.id),t.id);
   if(!changes.length)throw Error('No simple field conflict found. Compare pending changes and review complex conflicts in Diagnostics.');
   if(!confirm(changes.join('\n')+'\nApply these decisions and retry?'))return 'Cancelled';
   activeSave={...batch,baseline:base,snapshot:local,saves:batch.saves.map(x=>({...x,combined:true}))};
   try{storeSharedOutbox()}catch(e){activeSave=batch;throw e}
   window.B7Log?.('LIST_REVIEW',{action:changes.join(' · ')});
   if(!await flushSharedSaves())throw Error(error43||'Retry paused');
   return 'Review applied and sync verified.'
  }
  
if(action==='Compare pending'){
   const batch=activeSave||nextSave;
   if(!batch)throw Error('No pending edits');
   if(!sharedActive||batch.scope!==sharedSaveScope())throw Error('Reconnect to the original account first.');
   await refreshAllItems();
   const remote=sharedSnapshot(decodeSharedTools()),base=batch.baseline,local=(nextSave||batch).snapshot;
   const edits=window.B7AuditChanges(base,local);
   return edits.map(x=>{const current=x.tool==='Command Center'?remote:remote.tools.find(t=>t.id===x.tool);return {...x,list:Object.fromEntries(x.fields.map(k=>[k,current?.[k]]))}})
  }
  nextAuthCheck=nextPollAt=startupRetryAt=0;
  if(action==='Force reconnect'||action==='Sign in again'||!sharedActive||authRequired){
    if(action==='Force reconnect'||action==='Sign in again')await initMsal();
    if(account&&action==='Force reconnect')try{await token(true)}catch{}
    const ok=await oneClickConnect(true);if(ok===false)throw Error(error43||'Retry paused')
  }else{
   if((activeSave||nextSave)&&!await flushSharedSaves())throw Error(error43||'Retry paused');
   if(editingIsActive())return 'Finish editing to receive incoming changes.';
   await autoSync(true)
  }
  return error43||info43().label+' · '+(editingIsActive()?'View refresh deferred until editing finishes':new Date().toLocaleTimeString())
 }finally{manual43=false}
}};
window.addEventListener('offline',()=>{if(sharedActive){syncState='ERROR';error43='Offline';updateFooter('SCENARIO TEST');window.B7Log?.('LIST_CONNECT_FAILED',{result:'Offline'})}});
window.addEventListener('focus',()=>{if(Date.now()-lastSyncSuccess>3000)wake12()});
function storeSharedOutbox(){
 const batch=activeSave||nextSave;
 if(batch){
  const data=JSON.stringify({owner:sessionId,scope:batch.scope,activeSave,nextSave});
  const other=JSON.parse(localStorage.getItem(OUTBOX_KEY)||'null');
  if(other?.owner&&other.owner!==sessionId&&!other.activeSave?.saves?.some(x=>x.save===activeSave?.saves?.[0]?.save)&&!other.nextSave?.saves?.some(x=>x.save===(activeSave||nextSave)?.saves?.[0]?.save))throw Error('Use one active tab for pending edits.');
  localStorage.setItem(OUTBOX_KEY,data);
  if(localStorage.getItem(OUTBOX_KEY)!==data)throw Error('Pending save storage check failed');
 }else{const other=JSON.parse(localStorage.getItem(OUTBOX_KEY)||'null');if(!other?.owner||other.owner===sessionId)localStorage.removeItem(OUTBOX_KEY)}
 sessionStorage.removeItem(OUTBOX_KEY)
}
function restoreSharedOutbox(){
 const cached=activeSave||nextSave?{scope:(activeSave||nextSave).scope,activeSave,nextSave}:JSON.parse(localStorage.getItem(OUTBOX_KEY)||sessionStorage.getItem(OUTBOX_KEY)||'null');
 if(!cached)return false;
 if(cached.scope!==sharedSaveScope())throw Error('Unsent changes belong to another List, dataset or account. Reconnect to the original account.');
 activeSave=cached.activeSave;nextSave=cached.nextSave;
 failedSyncSnapshot=nextSave?.snapshot||activeSave?.snapshot||null;
 storeSharedOutbox();
 return !!failedSyncSnapshot
}

function queueStateSync(serialized,msg,save='',source=''){
  if(!sharedActive||!list)throw Error('Reconnect to the List first');
  const scope=sharedSaveScope();
  if((activeSave||nextSave)&&(activeSave||nextSave).scope!==scope){
    throw Error('Another List has unsent changes');
  }
  const snapshot=compact43(JSON.parse(serialized)),prior=nextSave;
  const base43=shown43||lastSharedState||{tools:[]};
  const touched43=window.B7AuditChanges?.(base43,snapshot).flatMap(x=>x.fields.map(k=>x.tool+'|'+k))||[];
  const saves=[...(nextSave?.saves||[]).map(x=>x.touched?.some(k=>touched43.includes(k))?{...x,combined:true}:x),{save,action:msg,source,at:Date.now(),touched:touched43}];
  nextSave={scope,snapshot,msg,saves,baseline:nextSave?.baseline||activeSave?.snapshot||shown43||lastSharedState||{tools:[]}};
  try{storeSharedOutbox()}catch(e){nextSave=prior;throw Error('Pending queue could not be secured. Keep edits open. '+e.message)}
  shown43=snapshot;
  try{updateFooter('SCENARIO TEST')}catch(e){console.warn('Footer',e)}
  queueMicrotask(()=>window.B7Log?.('LIST_SAVE_PENDING',{save,action:msg,source}));
  if(failedSyncSnapshot){failedSyncSnapshot=snapshot;return}
  if(!pendingWrites){
    clearTimeout(syncTimer);
    syncTimer=setTimeout(flushSharedSaves,80);
  }
}
function flushSharedSaves(){
  if(pendingWrites)return syncChain;
  clearTimeout(syncTimer);
  syncTimer=null;
  if(!activeSave&&!nextSave)return Promise.resolve(true);
  pendingWrites=1;
  syncChain=drainSharedSaves().finally(()=>{pendingWrites=0});
  return syncChain;
}
async function drainSharedSaves(){
  let verified,msg;
  try{
    while(activeSave||nextSave){
      if(!activeSave){activeSave=nextSave;nextSave=null;storeSharedOutbox()}
      if(!sharedActive||!list||activeSave.scope!==sharedSaveScope())throw new Error('Reconnect to the original Microsoft List to retry these edits.');
      if(Date.now()<graphCooldownUntil)throw Object.assign(new Error('Microsoft List is limiting requests. Local changes remain queued.'),{code:'LIST_THROTTLED',transient:true});
      while(autoSyncBusy)await waitGraph(100);
      syncState='SYNCING';
      updateFooter('SCENARIO TEST');
      const started=Date.now();
      for(const entry of activeSave.saves||[])window.B7Log?.('LIST_SAVE_START',entry);
      verified=await syncChangedTools(activeSave.snapshot,activeSave.baseline);
      if(!verified)throw new Error('Microsoft List disconnected before the save was verified.');
      elapsed43=Date.now()-started;error43='';
      for(const entry of activeSave.saves||[])window.B7Log?.(entry.combined?'LIST_COMBINED':'LIST_SAVE_VERIFIED',{...entry,elapsedMs:elapsed43,result:'Final merged snapshot verified',batchSize:activeSave.saves.length});
      msg=activeSave.msg;
      activeSave=null;
      storeSharedOutbox();
    }
    failedSyncSnapshot=null;saveRetryAt=0;saveFailureCount=0;
    lastSyncSuccess=Date.now();lastSyncChange=Date.now();syncState='SYNCED';updateFooter('SCENARIO TEST');
    if(!editingIsActive())window.B7ApplySharedScenario?.(verified);
    else lastAutoSyncSignature='';
    activity('MICROSOFT LIST VERIFIED · '+(msg||'CHANGES SAVED'),'ok');
    status('MICROSOFT LIST SAVE VERIFIED — '+(msg||'CHANGES SAVED'),'ok');
    return true;
  }catch(error){
    failedSyncSnapshot=nextSave?.snapshot||activeSave?.snapshot||null;
    saveRetryAt=error.transient?Date.now()+Math.min(120000,5000*2**Math.min(++saveFailureCount,5)):0;
    try{storeSharedOutbox()}catch(e){console.warn(e)}
    error43=String(error.message||errorCode(error)).slice(0,260);
    for(const entry of activeSave?.saves||[])window.B7Log?.(/conflict|412/i.test(error43)?'LIST_CONFLICT':'LIST_SAVE_PAUSED',{...entry,result:error43});
    console.warn('Microsoft List save paused:',error);
    syncState=authRequired?'PAUSED':saveRetryAt?'RETRYING':'ERROR';updateFooter('SCENARIO TEST');
    status('MICROSOFT LIST SAVE PAUSED — '+friendly(error),'err');
    activity('LOCAL COPY SAVED · LIST SYNC PAUSED · '+friendly(error),'err');
    return false;
  }
}
// V11.17.53: Explicit, server-verified single-tool deletion. Never infer deletes from snapshots.
async function deleteSharedTool(toolId){
  if(!sharedActive||!list)throw new Error('Microsoft List is not connected. Deletion cancelled.');
  const id=String(toolId), pending=flushSharedSaves();
  syncState='SYNCING';updateFooter('SCENARIO TEST');
  try{
    if(!await pending)throw new Error('Retry pending Microsoft List saves before deleting a tool.');
    await refreshAllItems();
    const rows=items.filter(it=>toolIdFromRow(it)===id && isToolRow(it));
    for(const row of rows)await deleteRow(row.id);
    await refreshAllItems();
    if(items.some(it=>toolIdFromRow(it)===id && isToolRow(it)))throw new Error('Microsoft List still contains tool '+id);
    const verified=decodeSharedTools();
    lastSharedState=sharedSnapshot(verified);
    lastAutoSyncSignature=toolSignature(verified);
    lastSyncSuccess=Date.now();lastSyncChange=lastSyncSuccess;
    syncState='SYNCED';updateFooter('SCENARIO TEST');
    window.B7Log?.('LIST_DELETE_VERIFIED',{action:'Deleted '+id});status('DELETE VERIFIED IN MICROSOFT LIST — '+id,'ok');
    return true;
  }catch(e){window.B7Log?.('LIST_DELETE_FAILED',{action:'Delete '+id,result:errorCode(e)});syncState='ERROR';updateFooter('SCENARIO TEST');status('DELETE FAILED — '+friendly(e),'err');throw e}
}
function metaData(it){
  let raw=String(itemVal(it,TOOL_DATA_LABEL)||'').trim();
  if(raw.startsWith('<')||raw.startsWith('&')){
    raw=new DOMParser().parseFromString(raw,'text/html').body.textContent.trim();
  }
  if(!raw)return null;
  try{
    const value=JSON.parse(raw);
    return value?._recordType?value:null;
  }catch{return null}
}
function presenceRows(){let now=Date.now();return items.map(it=>({it,data:metaData(it)})).filter(x=>x.data?._recordType==='presence'&&now-Date.parse(x.data.lastSeen||0)<300000)}
function activityRows(){return items.map(it=>({it,data:metaData(it)})).filter(x=>x.data?._recordType==='activity').sort((a,b)=>Date.parse(b.data.at||0)-Date.parse(a.data.at||0))}
async function publishPresence(){
  if(!sharedActive||!list||!account||authRequired||Date.now()<graphCooldownUntil||autoSyncBusy||pendingWrites||activeSave||nextSave)return;
  const username=String(account.username||account.name||'').toLowerCase(),title=PRESENCE_PREFIX+username+':'+journal.id;
  const data={_recordType:'presence',device:journal.name(),recent:journal.recent(),sync:lastSyncSuccess,sessionId,user:account.name||account.username,username:account.username||'',lastSeen:new Date().toISOString()};
  const row=items.find(it=>titleOf(it)===title),fields={};
  setField(fields,'Title',title);setField(fields,TOOL_DATA_LABEL,JSON.stringify(data));
  if(row){
    await patchRow(row.id,fields);
    Object.assign(row.fields,fields);
  }else{
    const created=await createRow(fields);
    if(created?.id)items.push({...created,fields});
  }
  renderPresenceBadges();
}
function startPresence(){if(presenceTimer)clearInterval(presenceTimer);publishPresence().catch(e=>console.warn('Presence publish:',e));presenceTimer=setInterval(()=>{if(!autoSyncBusy&&syncState!=='SYNCING')publishPresence().catch(e=>console.warn('Presence publish:',e))},30000)}
async function publishActivityRecord(){/* Disabled: activity events are local UI messages, not Microsoft List rows. */}

function applyLatestSharedActivity(){let a=activityRows()[0]?.data;if(!a)return;let tm=new Date(a.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),full=`${a.type==='err'?'✕':'✓'} ${a.message} · ${String(a.user||a.username||'USER').toUpperCase()} · ${tm}`;let m=document.querySelector('#commandCenterActivityMessage'),st=document.querySelector('#commandCenterActivityState'),time=document.querySelector('#commandCenterActivityTime');if(m)m.textContent=full;if(st)st.textContent=a.type==='err'?'ACTIVITY · ERROR':'ACTIVITY · UPDATED';if(time)time.textContent='↻ SYNC: '+tm}
function activeUserDetails(){return presenceRows().map(x=>x.data)}
function activeUsers(){let n=activeUserDetails().map(x=>String(x.user||x.username||'').trim()).filter(Boolean);let me=account?String(account.name||account.username||'').trim():'';if(me&&!n.includes(me))n.unshift(me);return [...new Set(n)]}
function setFooterStatus(txt){let e=document.querySelector('#sharedStatus');if(e)e.textContent=txt}
function sharedKind(){return localStorage.getItem(SHARED_KIND_KEY)==='PRODUCTION'?'PRODUCTION':'TEST'}
function setModeIdentity(mode,connection){let shared=mode==='shared',connected=connection==='connected',connecting=connection==='connecting',syncing=connection==='syncing',error=connection==='error',paused=connection==='paused';let h=document.getElementById('headerModeCenter');if(h){h.classList.toggle('shared-connected',shared&&(connected||syncing));h.classList.toggle('shared-connecting',shared&&connecting);h.classList.toggle('shared-disconnected',shared&&connection==='offline');h.classList.toggle('shared-syncing',shared&&syncing);h.classList.toggle('shared-error',shared&&error);h.classList.toggle('shared-paused',shared&&paused);h.classList.toggle('local-mode',!shared)}let fl=document.getElementById('headerModeLabel'),fc=document.getElementById('headerConnectionLabel');let kind=sharedKind();if(fl)fl.textContent=shared?(kind==='PRODUCTION'?'MULTI-USER PRODUCTION':'MULTI-USER MODE'):'LOCAL MODE';let txt=shared?(authRequired?'CLICK KLA TO SIGN IN':connected?(activeSave||nextSave?'UPLOAD PENDING':'LIST CONNECTED'):connecting?'CONNECTING TO LIST':syncing?'CONNECTED · SYNCING':error?'LIST SYNC PAUSED':connection==='retrying'?'LIST RETRY SCHEDULED':paused?'SYNC PAUSED':'LIST DISCONNECTED'):'LOCAL DATA';if(fc)fc.textContent=txt;
if(h)h.dataset.connectionTone=!shared?'local':authRequired||connection==='offline'?'offline':connected||syncing?'connected':connecting||syncing||error||paused||connection==='retrying'?'pending':'offline';let core=document.getElementById('klaConnectionCore');if(core){core.classList.toggle('shared-connected',shared&&connected);core.classList.toggle('shared-connecting',shared&&connecting);core.classList.toggle('shared-disconnected',shared&&connection==='offline');core.classList.toggle('shared-syncing',shared&&syncing);core.classList.toggle('shared-error',shared&&error);core.classList.toggle('shared-paused',shared&&paused);core.classList.toggle('local-mode',!shared)}}
function displayUserName(n){return String(n||'').trim().replace(/\s+/g,' ')}
function renderPresenceBadges(){
 const names=activeUsers().filter(Boolean),me=account?(account.name||account.username||''):'',others=names.filter(n=>n.toLowerCase()!==me.toLowerCase());
 const initials=me?displayUserName(me).split(/\s+/).map(n=>n[0]).join('').slice(0,2).toUpperCase():'—';
 const badge=(text,title,slot)=>`<button type="button" class="kla-presence-badge v1402-shield ${sharedActive?'active':''}" data-presence-slot="${slot}" title="${esc(title)}" aria-label="${esc(title)}"><img class="v1402-shield-art" src="assets/raiders-mini-user-shield-transparent.png" alt=""><span class="v1402-shield-text">${esc(text)}</span></button>`;
 const left=document.querySelector('#klaUsersLeft'),right=document.querySelector('#klaUsersRight');
 if(left)left.innerHTML=badge(initials,me||'No signed-in user',0);
 if(right)right.innerHTML=badge('+'+others.length,others.length+' additional active users',1);
 const box=document.querySelector('#headerModeCenter .kla-presence-box');if(box)box.title=names.length?'Active users: '+names.join(', '):'No active shared users';
}

document.addEventListener('click',e=>{if(!e.target.closest('[data-presence-slot]'))return;e.preventDefault();e.stopImmediatePropagation();showActiveUsers()},true);

function activity(msg,type='ok'){
  // Activity is displayed locally, not written as an unbounded Microsoft List row.
  // Legacy A- rows remain untouched for backup/review.
  let e=document.querySelector('#footerActivity');
  let who=account?displayUserName(account.name||account.username||'').toUpperCase():'';
  let tm=new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  let localMode=(window.state?.environment||'PRODUCTION')==='PRODUCTION';
  let actor=who||'LOCAL';
  let full=`${type==='err'?'✕':'✓'} ${msg} · ${actor} · ${tm}`;
  let syncText=`↻ LAST SYNC: ${localMode?'LOCAL · ':''}${tm}`;
  let toolMatch=String(msg||'').match(/\bTOOL\s+([A-Z0-9_-]+)/i);
  let toolId=toolMatch?toolMatch[1]:'';
  let syncCompact=`↻ SYNC: ${tm}`;
  window.B7ActivityState={state:type==='err'?'ACTIVITY · ERROR':'ACTIVITY · UPDATED',message:full,sync:syncText,syncCompact:syncCompact,toolId:toolId,type:type,at:Date.now()};
  if(e){e.textContent='LAST ACTIVITY: '+full;e.classList.toggle('activity-error',type==='err')}
  let fs=document.querySelector('#footerLastSync');if(fs&&(!sharedActive||!lastSyncSuccess))fs.textContent=sharedActive?'LAST SYNC: NOT YET VERIFIED':`LAST LOCAL ACTIVITY: ${tm}`;
  let m=document.querySelector('#commandCenterActivityMessage'),st=document.querySelector('#commandCenterActivityState'),bar=document.querySelector('#commandCenterActivityBar'),time=document.querySelector('#commandCenterActivityTime');
  if(m){m.textContent=full;if(toolId){m.dataset.tool=toolId;m.setAttribute('role','button');m.tabIndex=0;m.title='Open last updated tool '+toolId}else{delete m.dataset.tool;m.removeAttribute('role');m.removeAttribute('tabindex');m.removeAttribute('title')}}if(st)st.textContent=window.B7ActivityState.state;if(time)time.textContent=syncCompact;
  if(bar){bar.classList.toggle('critical',type==='err');bar.classList.toggle('normal',type!=='err')}
}
function updateFooter(env){
  let au=document.querySelector('#activeUsers'),health=document.querySelector('#footerDataHealth'),sync=document.querySelector('#footerLastSync');
  let tm=lastSyncSuccess?new Date(lastSyncSuccess).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',second:'2-digit'}):'—';
  if(env==='PRODUCTION'&&!sharedActive&&localStorage.getItem(SHARED_MODE_KEY)!=='1'){
    setFooterStatus('LOCAL DATA');if(au)au.textContent='USERS: —/7';if(health)health.textContent=`DATA HEALTH: ${window.state?.tools?.length||0} LOCAL TOOLS`;if(sync)sync.textContent='LOCAL MODE · SYNC NOT REQUIRED';let topSync=document.querySelector('#commandCenterActivityTime');if(topSync&&!window.B7ActivityState)topSync.textContent='↻ LOCAL';setModeIdentity('local','offline');renderPresenceBadges();return;
  }
  setFooterStatus(!sharedActive?'LIST DISCONNECTED':syncState==='ERROR'?'LIST SYNC PAUSED · LOCAL COPY SAVED':syncState==='RETRYING'?'LIST RETRY SCHEDULED · LOCAL COPY SAVED':syncState==='SYNCING'?'LIST SYNCING':'LIST CONNECTED · 1 ROW/TOOL');
  if(au)au.textContent=sharedActive?`USERS: ${activeUsers().length}/8`:'USERS: 0/8';
  if(health)health.textContent=`DATA HEALTH: ${sharedActive?'SHARED READY':'WAITING'}`;
  let label=!sharedActive?'MULTI-USER · LIST DISCONNECTED':syncState==='SYNCING'?'MULTI-USER · LIST CONNECTED · SYNCING…':syncState==='ERROR'?`MULTI-USER · LIST CONNECTED · SYNC ERROR · LAST OK ${tm}`:syncState==='PAUSED'?`MULTI-USER · LIST CONNECTED · SYNC PAUSED WHILE EDITING · LAST OK ${tm}`:`MULTI-USER · LIST CONNECTED · SYNCED · ${tm}`;
  if(sync)sync.textContent=label;
  let topSync=document.querySelector('#commandCenterActivityTime');if(topSync)topSync.textContent=sharedActive?(syncState==='SYNCING'?'↻ SYNCING…':`↻ SYNC: ${tm}`):'↻ SYNC: —';
  setModeIdentity('shared',authRequired?'paused':sessionConnect&&!sharedActive&&syncState!=='ERROR'?'connecting':syncState==='ERROR'?'error':syncState==='RETRYING'?'retrying':!sharedActive?'offline':syncState==='SYNCING'?'syncing':syncState==='PAUSED'?'paused':'connected');renderPresenceBadges();
}
function showActiveUsers(){let a=activeUserDetails();alert(a.length?'ACTIVE USERS\n\n'+a.map(x=>`${x.user||x.username} · last seen ${new Date(x.lastSeen).toLocaleTimeString()}`).join('\n'):'No shared users are currently active.')}
function downloadJson(obj,name){let blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function ensureConnected(){await initMsal();if(!account){let r=await msalApp.loginPopup({scopes:CFG.scopes,redirectUri:CFG.redirectUri});account=r.account;msalApp.setActiveAccount?.(account);setSignedIn();pass('signin')}if(!list)await connect();await refreshAllItems()}
function writableFieldSet(){let set=new Set();for(const c of columns||[]){if(c&&c.name&&!c.readOnly&&!c.hidden)set.add(c.name)}return set}
function backupPayload(){return {format:'B7-FI-SHARED-LIST-BACKUP',version:'6.6.43',storageModel:'ONE-TOOL-ONE-ROW',createdAt:new Date().toISOString(),siteHost:CFG.siteHost,sitePath:CFG.sitePath,listName:CFG.listName,rowCount:items.length,rows:items.map(it=>({fields:{...(it.fields||{})}}))}}
async function exportSharedBackup(prefix='B7-FI-SHARED-LIST-BACKUP'){await ensureConnected();let data=backupPayload(),stamp=new Date().toISOString().replace(/[:.]/g,'-');downloadJson(data,`${prefix}-${stamp}.json`);status(`PASS — Shared backup exported with ${data.rowCount} List row(s).`,'ok');return {count:data.rowCount,data}}
async function restoreSharedBackup(data){if(!data||data.format!=='B7-FI-SHARED-LIST-BACKUP'||!Array.isArray(data.rows))throw new Error('Selected file is not a valid B7 FI shared List backup.');await ensureConnected();requireToolDataColumn();await exportSharedBackup('B7-FI-PRE-RESTORE-SHARED-BACKUP');for(const it of [...items])await deleteRow(it.id);await refreshAllItems();if(items.length)throw new Error(`${items.length} row(s) remain after pre-restore clear.`);let writable=writableFieldSet(),restored=0;for(const row of data.rows){let f={};for(const [k,v] of Object.entries(row.fields||{})){if(writable.has(k))f[k]=v}if(!Object.keys(f).length)continue;await createRow(f);restored++}await refreshAllItems();if(items.length!==restored)throw new Error(`Restore verification mismatch: restored ${restored}, read back ${items.length}.`);let tools=decodeSharedTools(),out={environment:'SCENARIO TEST',tools};lastSharedState=JSON.parse(JSON.stringify(out));sharedActive=true;updateFooter('SCENARIO TEST');status(`PASS — Shared backup restored and verified: ${restored} row(s), ${tools.length} tool(s).`,'ok');return {count:restored,state:out}}
async function replaceSharedScenario(localState){await ensureConnected();requireToolDataColumn();localStorage.setItem(SHARED_KIND_KEY,'TEST');for(const it of [...items])await deleteRow(it.id);await refreshAllItems();if(items.length)throw new Error(`${items.length} row(s) remain; shared test dataset was not started.`);sharedActive=true;localStorage.setItem(SHARED_MODE_KEY,'1');lastSharedState=null;let out=JSON.parse(JSON.stringify(localState||{environment:'SCENARIO TEST',tools:[]}));out.environment='SCENARIO TEST';for(const t of out.tools||[])await upsertTool(t);await refreshAllItems();let decoded=decodeSharedTools();if(items.filter(isToolRow).length!==decoded.length)throw new Error('ONE-ROW VERIFICATION FAILED — List row/tool count mismatch.');out.tools=decoded;lastSharedState=JSON.parse(JSON.stringify(out));updateFooter('SCENARIO TEST');status(`PASS — ONE TOOL = ONE ROW verified: ${decoded.length} tool(s), ${items.filter(isToolRow).length} tool row(s).`,'ok');return out}
async function publishLocalProduction(localState){
  await ensureConnected();requireToolDataColumn();
  let source=JSON.parse(JSON.stringify(localState||{})),tools=Array.isArray(source.tools)?source.tools:[];
  if(!tools.length)throw new Error('No Local Production tools were supplied.');
  let ids=tools.map(t=>String(t.id||'').trim());if(ids.some(x=>!x))throw new Error('A Local Production tool is missing its UTID.');if(new Set(ids).size!==ids.length)throw new Error('Duplicate UTIDs exist in Local Production.');
  await refreshAllItems();let before=backupPayload(),stamp=new Date().toISOString().replace(/[:.]/g,'-');downloadJson({format:'B7-FI-PRE-MULTIUSER-PRODUCTION-MIGRATION',version:'7.6.25',createdAt:new Date().toISOString(),localProduction:source,sharedListBackup:before},`B7-FI-PRE-MULTIUSER-PRODUCTION-MIGRATION-${stamp}.json`);
  status(`PRODUCTION MIGRATION — safety backup downloaded. Replacing ${items.length} shared row(s) with ${tools.length} Local Production tool(s)…`,'ok');
  for(const it of [...items])await deleteRow(it.id);await refreshAllItems();if(items.length)throw new Error(`${items.length} Microsoft List row(s) remain after pre-migration clear.`);
  sharedActive=true;localStorage.setItem(SHARED_MODE_KEY,'1');localStorage.setItem(SHARED_KIND_KEY,'PRODUCTION');lastSharedState=null;
  for(const t of tools)await upsertTool(t);await refreshAllItems();let decoded=decodeSharedTools(),readIds=new Set(decoded.map(t=>String(t.id))),missing=ids.filter(id=>!readIds.has(id));
  if(decoded.length!==tools.length||missing.length)throw new Error(`MIGRATION VERIFY FAILED — expected ${tools.length} tools, read back ${decoded.length}${missing.length?'; missing '+missing.join(', '):''}.`);
  let out=JSON.parse(JSON.stringify(source));out.environment='SCENARIO TEST';out.tools=decoded;out.sharedDataset='PRODUCTION';lastSharedState=JSON.parse(JSON.stringify(out));lastAutoSyncSignature=toolSignature(decoded);updateFooter('SCENARIO TEST');activity(`MULTI-USER PRODUCTION IMPORTED · ${decoded.length} TOOLS`,'ok');status(`PASS — MULTI-USER PRODUCTION MIGRATION VERIFIED: ${decoded.length}/${tools.length} tools · ONE TOOL = ONE ROW.`,'ok');return out;
}
async function clearEntireList(){await ensureConnected();let doomed=[...items],deleted=0,failed=[];status(`SHARED MASTER RESET — deleting ${doomed.length} Microsoft List row(s)…`);for(const it of doomed){try{await deleteRow(it.id);deleted++}catch(e){failed.push({id:it.id,error:friendly(e)})}}await refreshAllItems();let remaining=items.length;if(remaining||failed.length){setFooterStatus(`LIST CLEAR INCOMPLETE · ${remaining} ROWS REMAIN`);throw new Error(`MASTER RESET INCOMPLETE — deleted ${deleted}; ${remaining} remain; ${failed.length} failed.`)}lastSharedState=null;sharedActive=false;localStorage.setItem(SHARED_MODE_KEY,'0');localStorage.removeItem(SHARED_KIND_KEY);let empty={environment:'SCENARIO TEST',tools:[]};if(window.B7ApplySharedScenario)window.B7ApplySharedScenario(empty);updateFooter('SCENARIO TEST');setFooterStatus('SHARED SCENARIO TEST · LIST EMPTY');status(`PASS — SHARED MASTER RESET VERIFIED: ${deleted} row(s) deleted, 0 remain.`,'ok');return deleted}
async function resetSharedScenario(){return clearEntireList()}
async function refreshScenario(){if((activeSave||nextSave)&&!await flushSharedSaves())throw new Error('Refresh paused. Local changes are still waiting for Microsoft List verification.');if(!sharedActive)throw new Error('Start Shared Scenario first.');requireToolDataColumn();let seed=lastSharedState||{environment:'SCENARIO TEST',tools:[]};await refreshAllItems();let tools=decodeSharedTools();if(!tools.length&&(seed.tools||[]).length){setFooterStatus(`SCENARIO TEST · SYNC WARNING · ${(seed.tools||[]).length} TOOLS RETAINED`);status('SYNC WARNING — List returned no valid tools. Last-known-good cards were retained.','err');return JSON.parse(JSON.stringify(seed))}let out=JSON.parse(JSON.stringify(seed));Object.assign(out,sharedSnapshot(tools));failedSyncSnapshot=null;lastSharedState=JSON.parse(JSON.stringify(out));updateFooter('SCENARIO TEST');status(`PASS — Refreshed ${tools.length} tool(s) from ${items.filter(isToolRow).length} Microsoft List tool row(s).`,'ok');return out}
async function enterScenario(localState){await ensureConnected();requireToolDataColumn();localStorage.setItem(SHARED_KIND_KEY,'TEST');sharedActive=true;localStorage.setItem(SHARED_MODE_KEY,'1');let out=await loadSharedScenario(localState);updateFooter('SCENARIO TEST');status(`PASS — SHARED SCENARIO ACTIVE · ONE TOOL = ONE ROW · ${out.tools.length} tool(s).`,'ok');return out}
function leaveScenario(){sharedActive=false;localStorage.setItem(SHARED_MODE_KEY,'0');sessionStorage.removeItem(AUTH_REDIRECT_KEY);sessionStorage.removeItem(AUTH_ATTEMPT_KEY);localStorage.removeItem(SHARED_KIND_KEY);updateFooter('PRODUCTION')}
// V7.6.12 — production one-click connection + background synchronization.
let autoSyncBusy=false,lastAutoSyncSignature='',lastSyncCheck=0,lastSyncSuccess=0,lastSyncChange=0,syncState='IDLE',syncFailures=0,nextPollAt=0,startupRetryAt=0,sessionConnect=null;
function toolSignature(ts){return JSON.stringify((ts||[]).map(t=>{let x=JSON.parse(JSON.stringify(t));delete x._sharedRowId;return x}).sort((a,b)=>String(a.id).localeCompare(String(b.id))))}
function editingIsActive(){if(window.badgeOpen43?.())return true;if(document.body.classList.contains('screenshot-mode'))return true;if(document.querySelector('#cc-customization-form[data-custom-edited="1"]')||window.B7HasUnsavedChanges?.())return true;let m=document.querySelector('#modal');if(m&&!m.classList.contains('hidden'))return true;let a=document.activeElement;return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))}
function oneClickConnect(interactive=true){
  if(interactive)manualConnectRequested=true;
  if(sessionConnect){
    return interactive?sessionConnect.catch(()=>oneClickConnect(true)):sessionConnect;
  }
  sessionConnect=connectSession(interactive).finally(()=>{sessionConnect=null});
  return sessionConnect;
}
async function startStartupRedirect(manual=false){
  const prior=sessionStorage.getItem(AUTH_ATTEMPT_KEY);
  if(location.origin!==new URL(CFG.redirectUri).origin||(!manual&&((prior&&Date.now()-Number(prior)<300000)||manualConnectRequested||editingIsActive()||localStorage.getItem(SHARED_MODE_KEY)==='0')))return false;
  sessionStorage.setItem(AUTH_ATTEMPT_KEY,String(Date.now()));
  sessionStorage.setItem(AUTH_REDIRECT_KEY,'1');
  status('Microsoft requires sign-in. Opening Microsoft sign-in…');
  try{
    if(account)await msalApp.acquireTokenRedirect({scopes:CFG.scopes,redirectUri:CFG.redirectUri,account});
    else {const hint=localStorage.getItem('b7fi-last-login-hint');await msalApp.loginRedirect({scopes:CFG.scopes,redirectUri:CFG.redirectUri,...(hint?{loginHint:hint}:{})});}
    return true;
  }catch(error){
    sessionStorage.removeItem(AUTH_REDIRECT_KEY);
    status('AUTOMATIC SIGN-IN PAUSED — CLICK KLA HEADER TO SIGN IN.','err');
    console.warn('Microsoft redirect sign-in:',error);
    return false;
  }
}
let interactiveListAuth=null;
function authenticateList(interactive){
  if(interactiveListAuth)return interactiveListAuth;
  if(!interactive)return authenticateListCore(false);
  interactiveListAuth=authenticateListCore(true).finally(()=>{interactiveListAuth=null});
  return interactiveListAuth;
}
async function authenticateListCore(interactive){
  if(!account){
    if(interactive){
      const result=await msalApp.loginPopup({scopes:CFG.scopes,redirectUri:CFG.redirectUri});
      useAccount(result.account);
    }else{
      try{
        const hint=localStorage.getItem('b7fi-last-login-hint');
        const result=await msalApp.ssoSilent({scopes:CFG.scopes,redirectUri:CFG.redirectUri,...(hint?{loginHint:hint}:{})});
        useAccount(result.account);
      }catch(error){if(isInteractionRequired(error))throw requireSignIn(error);throw error}
    }
  }else{
    try{await token()}
    catch(error){
      if(!interactive||error.code!=='AUTH_REQUIRED')throw error;
      const result=await msalApp.acquireTokenPopup({scopes:CFG.scopes,redirectUri:CFG.redirectUri,account});
      useAccount(result.account||account);
    }
  }
}
async function connectSession(interactive){
  try{
    await initMsal();
    await authenticateList(interactive);
    sessionStorage.removeItem(AUTH_REDIRECT_KEY);sessionStorage.removeItem(AUTH_ATTEMPT_KEY);
    window.B7Log?.('AUTH_RESTORED',{result:interactive?'KLA header or diagnostics':'silent startup'});
    localStorage.setItem(SHARED_MODE_KEY,'1');
    if(!sharedActive)setModeIdentity('shared','connecting');
    if(!list||!columns.length)await connect();
    if(restoreSharedOutbox()){
      sharedActive=true;
      startPresence();
      const pending=(nextSave||activeSave).snapshot;
      if(!editingIsActive())window.B7ApplySharedScenario?.(pending);
      return await flushSharedSaves();
    }
    await refreshAllItems();
    const tools=decodeSharedTools();
    if(!tools.length&&items.some(isToolRow))throw new Error('Microsoft List returned tool rows without valid Tool Data.');
    const out=sharedSnapshot(tools);
    sharedActive=true;
    lastSharedState=JSON.parse(JSON.stringify(out));
    lastAutoSyncSignature=toolSignature(tools)+'|'+canonicalValue(decodedSharedMeta());
    error43='';lastSyncSuccess=Date.now();syncState='SYNCED';syncFailures=0;nextPollAt=0;
    updateFooter('SCENARIO TEST');startPresence();
    if(!editingIsActive()&&!pendingWrites&&!activeSave&&!nextSave)window.B7ApplySharedScenario?.(out);
    else lastAutoSyncSignature='';
    window.B7Log?.('LIST_CONNECTED',{result:interactive?'manual':'startup'});
    status(`PASS — Microsoft List connected · ${tools.length} shared tool(s) loaded.`,'ok');
    return out;
  }catch(error){
    syncState=authRequired?'PAUSED':'ERROR';
    startupRetryAt=Date.now()+30000;
    updateFooter('SCENARIO TEST');
    window.B7Log?.('LIST_CONNECT_FAILED',{result:errorCode(error)});
    status('MICROSOFT LIST CONNECTION PAUSED — '+friendly(error),'err');
    throw error;
  }
}
async function autoSync(force=false){
  if(manual43&&!force)return;
  if(navigator.onLine===false||sessionConnect||autoSyncBusy||pendingWrites||Date.now()<graphCooldownUntil)return;
  if(authRequired){
    if(localStorage.getItem(SHARED_MODE_KEY)!=='1'||Date.now()<nextAuthCheck)return;
    if(!account){
      nextAuthCheck=Date.now()+60000;
      if(!sharedActive&&!editingIsActive())await oneClickConnect(false).catch(()=>{});
      return
    }
    nextAuthCheck=Date.now()+60000;
    try{await token(true);authRequired=false;nextAuthCheck=0;nextPollAt=0;window.B7Log?.('AUTH_RESTORED',{result:'silent renewal'});}
    catch{return}
    if(activeSave||nextSave){await flushSharedSaves();return}
  }
  if(saveRetryAt&&Date.now()>=saveRetryAt){await flushSharedSaves();return}
  if(Date.now()<nextPollAt||nextSave||activeSave||failedSyncSnapshot)return;
  if(!sharedActive){
    if(localStorage.getItem(SHARED_MODE_KEY)==='1'&&Date.now()>=startupRetryAt)await startup12();
    return;
  }
  if(!account||!list||editingIsActive())return;
  lastSyncCheck=Date.now();autoSyncBusy=true;
  try{
    await refreshAllItems();
    if(pendingWrites||nextSave||activeSave||editingIsActive())return;
    applyLatestSharedActivity();
    const tools=decodeSharedTools(),sig=toolSignature(tools)+'|'+canonicalValue(decodedSharedMeta());
    if(!tools.length&&(lastSharedState?.tools||[]).length&&items.some(isToolRow))
      throw new Error('Microsoft List returned no valid tool records. Keeping local data.');
    elapsed43=Date.now()-lastSyncCheck;error43='';lastSyncSuccess=Date.now();
    if(sig!==lastAutoSyncSignature){
      lastSyncChange=Date.now();
      const previous=lastSharedState;
      const out=sharedSnapshot(tools);
      lastSharedState=JSON.parse(JSON.stringify(out));lastAutoSyncSignature=sig;
      window.B7ApplySharedScenario?.(out);
      window.B7Log?.('LIST_CHANGES_RECEIVED',{changes:window.B7AuditChanges?.(previous,out)});
      status(`AUTO SYNC — ${tools.length} shared tool(s) current.`,'ok');
    }
    if(force)window.B7Log?.('LIST_CHECKED',{elapsedMs:elapsed43,result:'Manual refresh'});
    if(syncFailures)window.B7Log?.('LIST_CONNECTED',{result:'background poll recovered'});
    syncFailures=0;syncState='SYNCED';updateFooter('SCENARIO TEST');
  }catch(error){
    error43=errorCode(error);syncFailures++;
    nextPollAt=Date.now()+Math.min(120000,10000*2**Math.min(syncFailures,4));
    syncState=authRequired?'PAUSED':'ERROR';
    if(syncFailures===1)window.B7Log?.('LIST_CONNECT_FAILED',{result:errorCode(error)});
    updateFooter('SCENARIO TEST');status('MICROSOFT LIST SYNC PAUSED — '+friendly(error),'err');
    console.warn('B7 auto sync:',error);
  }finally{autoSyncBusy=false}
}
function showConnectionPanel(){let who=account?`${account.name||''}${account.username?' · '+account.username:''}`:'Not signed in';let listText=list?(CFG.listName+' · CONNECTED'):(CFG.listName+' · DISCONNECTED');alert(`KLA MULTI-USER CONNECTION\n\nUSER: ${who}\nLIST: ${listText}\nMODE: ${sharedActive?'MULTI-USER MODE':'LOCAL PRODUCTION'}\n\nAutomatic shared synchronization: ${sharedActive?'ACTIVE (5 second check)':'OFF'}`)}
function bindHeaderLogin(){let h=document.getElementById('headerModeCenter');if(!h)return;h.setAttribute('role','button');h.setAttribute('tabindex','0');h.title='KLA MULTI-USER SIGN IN / CONNECTION';let go=()=>{if(sharedActive&&!authRequired&&!['ERROR','PAUSED','RETRYING'].includes(syncState)){showConnectionPanel();return}oneClickConnect().catch(async e=>{console.warn('Manual reconnect:',e);if(['popup_window_error','empty_window_error','monitor_window_timeout'].includes(e?.errorCode||e?.code)&&await startStartupRedirect(true))return;alert('MICROSOFT LIST CONNECTION FAILED — '+friendly(e))})};h.addEventListener('click',e=>{if(e.target.closest('.kla-presence-badge')&&sharedActive&&!authRequired)return;e.preventDefault();e.stopPropagation();go()},{capture:true});h.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}}
window.B7Shared={flushSharedSaves,optionsUser:()=>account?.name||account?.username,enterScenario,leaveScenario,oneClickConnect,autoSync,queueStateSync,deleteSharedTool,isActive:()=>sharedActive,updateFooter,activity,resetSharedScenario,clearEntireList,refreshScenario,showActiveUsers,activeUsers,exportSharedBackup,restoreSharedBackup,replaceSharedScenario,publishLocalProduction,datasetKind:sharedKind};
setInterval(()=>autoSync().catch(e=>console.warn('List retry:',errorCode(e))),5000);

async function startup12(){
  if(location.protocol==='file:'||localStorage.getItem(SHARED_MODE_KEY)==='0'||sessionConnect||sharedActive)return;
  if(navigator.onLine===false){startupRetryAt=Date.now()+30000;return}
  setModeIdentity('shared','connecting');
  try{
    await oneClickConnect(false);
  }catch(error){
    if(msalApp&&(authRequired||isInteractionRequired(error)||!account&&!error.transient)){
      authRequired=true;
      nextAuthCheck=Date.now()+60000;
      if(!editingIsActive()&&!manualConnectRequested&&localStorage.getItem(SHARED_MODE_KEY)==='1'){
        if(await startStartupRedirect())return
      }
    }
    updateFooter('SCENARIO TEST')
  }
}
function wake12(){
 if(localStorage.getItem(SHARED_MODE_KEY)!=='1'||location.protocol==='file:'||sessionConnect||autoSyncBusy)return;
 if(navigator.onLine===false||pendingWrites||Date.now()<graphCooldownUntil)return;
 if(!sharedActive&&!authRequired&&!editingIsActive()){startupRetryAt=0;startup12();return}
 autoSync().catch(e=>console.warn('Connection retry:',errorCode(e)))
}
document.addEventListener('DOMContentLoaded',async()=>{
  inject();renderPresenceBadges();bindHeaderLogin();
  document.querySelector('#activeUsers')?.addEventListener('click',showActiveUsers);
  if(localStorage.getItem(SHARED_MODE_KEY)==='0'||location.protocol==='file:'){updateFooter('PRODUCTION');return}
  localStorage.setItem(SHARED_MODE_KEY,'1');
  await startup12()
});
window.addEventListener('online',()=>{
 if(location.protocol==='file:'||localStorage.getItem(SHARED_MODE_KEY)!=='1')return;
 if(!editingIsActive()&&!pendingWrites&&Date.now()>=graphCooldownUntil){
  nextAuthCheck=0;nextPollAt=0;
 }
 wake12()
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()>=startupRetryAt)wake12()});
})();

;
}
/* Bundled source: js/v11.17.2-global-layout.js */
/* V11.17.2: Keep body content clear of the single fixed global header.
   ResizeObserver responds to page changes, dynamic status messages and browser zoom. */
(function(){
  const shell=document.getElementById('stickyShell');
  if(!shell)return;
  function syncShellHeight(){
    const h=Math.ceil(shell.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--b7-fixed-shell-height',h+'px');
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(syncShellHeight).observe(shell);
  window.addEventListener('resize',syncShellHeight,{passive:true});
  document.addEventListener('DOMContentLoaded',syncShellHeight);
  syncShellHeight();
})();

;
/* Bundled source: js/b7-build-diagnostics-v11.17.51.js */
/* Explicit, opt-in diagnostics: ?b7diagnostics=1; does not access or modify tool data. */
(function(){
  const params=new URLSearchParams(location.search);
  if(params.get('b7diagnostics')!=='1')return;
  const panel=document.createElement('aside');panel.id='b7-layout-diagnostics';
  panel.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483646;background:#081e2a;color:#fff;border:2px solid #20c4e9;border-radius:8px;padding:12px;font:12px/1.5 Consolas,monospace;max-width:420px;box-shadow:0 5px 20px #0009;';
  function refresh(){
    const sh=document.querySelector('#stickyShell');const card=document.querySelector('.c11-card-grid');const badge=document.querySelector('.c11-badge');
    const styles=[...document.styleSheets].filter(s=>s.href).map(s=>{try{return new URL(s.href).pathname.split('/').pop()}catch{return s.href}});
    const rect=el=>el?Math.round(el.getBoundingClientRect().top)+' / '+Math.round(el.getBoundingClientRect().height):'not visible';
    panel.innerHTML='<b>B7 LAYOUT DIAGNOSTICS · V14.0.90</b><hr style="border-color:#395566">'+
      'Viewport: '+innerWidth+' × '+innerHeight+'<br>Device pixel ratio: '+devicePixelRatio+'<br>'+ 
      'Header top / height: '+rect(sh)+'<br>Header position: '+(sh?getComputedStyle(sh).position:'none')+'<br>'+ 
      'Tool card top / height: '+rect(card)+'<br>Badge height: '+(badge?Math.round(badge.getBoundingClientRect().height)+'px':'not visible')+'<br>'+ 
      'Loaded styles: '+styles.length+'<br>Layout contract: '+(styles.includes('command-center.css')?'LOADED':'MISSING')+'<br>'+ 
      '<button type="button" id="b7-diag-copy" style="margin-top:7px;background:#12799d;color:white;border:1px solid #8bdbea;padding:5px">Copy diagnostics</button> <button type="button" id="b7-diag-close" style="background:#444;color:white;border:1px solid #aaa;padding:5px">Close</button>';
    panel.querySelector('#b7-diag-close').onclick=()=>panel.remove();
    panel.querySelector('#b7-diag-copy').onclick=()=>navigator.clipboard?.writeText(panel.innerText+'\nStyles:\n'+styles.join('\n'));
  }
  document.addEventListener('DOMContentLoaded',()=>{document.body.appendChild(panel);refresh();addEventListener('resize',refresh);});
})();

;
/* V12.0.64: detach modal from transformed or sticky ancestors. */
(function(){function relocate(){var modal=document.getElementById('modal');if(modal&&modal.parentElement!==document.body){document.body.appendChild(modal);}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',relocate);else relocate();})();

;
/* Bundled source: js/b7-responsive-navigation-v11.18.06.js */
/* Responsive navigation: all page tabs available in a compact native selector. */
(function(){'use strict';
 function setup(){
  const nav=document.getElementById('mainNav'),tabs=document.getElementById('subnav');
  if(!nav||!tabs)return;
  let picker=nav.querySelector('.b71806-page-picker');
  if(!picker){picker=document.createElement('select');picker.className='b71806-page-picker';picker.setAttribute('aria-label','Select page');nav.insertBefore(picker,tabs);
   picker.addEventListener('change',function(){const target=[...tabs.querySelectorAll(':scope > button')][Number(this.value)];if(target)target.click();});}
  function refresh(){const buttons=[...tabs.querySelectorAll(':scope > button')];const selected=buttons.findIndex(b=>b.classList.contains('active'));picker.replaceChildren(...buttons.map((b,i)=>{let o=document.createElement('option');o.value=String(i);o.textContent=b.textContent.trim().replace(/\s+/g,' ');return o;}));picker.value=String(Math.max(0,selected));picker.disabled=!buttons.length;}
  new MutationObserver(refresh).observe(tabs,{childList:true});refresh();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();

;

(function(){
  function update(){
    var shell=document.getElementById('stickyShell');
    var spacer=document.getElementById('b71808StickySpacer');
    if(!shell||!spacer)return;
    var hidden=document.body.classList.contains('presentation-mode')||document.body.classList.contains('screenshot-mode');
    var h=hidden?0:Math.ceil(shell.getBoundingClientRect().height);
    spacer.style.setProperty('height',h+'px','important');
    spacer.style.setProperty('min-height',h+'px','important');
    spacer.style.setProperty('flex','0 0 '+h+'px','important');
    document.documentElement.style.setProperty('--sticky-shell-height',h+'px');
  }
  function init(){
    update();
    var shell=document.getElementById('stickyShell');
    if(shell&&window.ResizeObserver)new ResizeObserver(update).observe(shell);
    if(document.body&&window.MutationObserver)new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});
    window.addEventListener('resize',update,{passive:true});
    window.addEventListener('orientationchange',update,{passive:true});
    window.addEventListener('load',update);
    requestAnimationFrame(update);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

;

(function(){
 var target=document.getElementById('pageTitle'); if(!target)return;
 var locked=false;
 function ensure(){
  if(locked)return;
  var title=target.querySelector('.b1241-quarter-title');
  var logo=target.querySelector('.b1241-right-logo');
  if(title&&logo)return;
  locked=true;
  var value=target.textContent.trim()||'OPERATIONS CENTER';
  target.replaceChildren();
  title=document.createElement('span');title.className='b1241-quarter-title';title.textContent=value;
  logo=document.createElement('img');logo.className='b1241-right-logo';logo.src=document.querySelector('.b1239-raiders-logo')?.src||'assets/raiders-header-logo.webp';logo.alt=document.querySelector('.b1239-raiders-logo')?.alt||'Raiders logo';
  target.append(title,logo);locked=false;
 }
 new MutationObserver(ensure).observe(target,{childList:true,subtree:false});ensure();
})();

;
/* Bundled source: js/b7-badge-source-v12.0.62.js */
/* V14.0.90: CSS owns badge/card geometry. This diagnostic never writes styles. */
(()=>{window.b762BadgeDiagnostics=()=>[...document.querySelectorAll('#app .c11-tool-card .c11-identity-stack>*,#app .c11-tool-card .b783-date-row>*,#app .c11-tool-card .c11-badges>*')].map(el=>({name:el.textContent.trim().replace(/\s+/g,' ').slice(0,40),height:+el.getBoundingClientRect().height.toFixed(2),cssHeight:getComputedStyle(el).height}));})();
;
/* Bundled source: js/b7-raiders-live-finish-v13.0.6.js */
(()=>{'use strict';
 const chrome='linear-gradient(180deg, rgb(77,77,77) 0%, rgb(21,21,21) 20%, rgb(2,2,2) 72%, rgb(54,54,54) 100%)';
 const set=(el,key,value)=>{if(el&&el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value,'important');};
 function apply(){
  // Footer button visuals now controlled by V14.0.12.
  document.querySelectorAll('#app .c11-tool-card .c11-identity-column > .c11-reduced,#app .c11-tool-card .c11-identity-column > .c11-carry').forEach(el=>{
   set(el,'background','#050505');set(el,'background-image','none');set(el,'background-color','#050505');
   set(el,'border','1px solid #9b9b9b');set(el,'color','#fff');
  });
  /* V13.0.7: tower geometry now owned by CSS; no forced image scaling. */
 }
 let pending=false;function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;apply();});}
 function start(){apply();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

;
/* Bundled source: js/signal-lamps-v13.0.38.js */
/* V14.0.90 — explicit lighting preview, save and close. */
(()=>{'use strict';
const KEY='b7.signalLighting.v1338';
const defaults={mode:'pulse',brightness:45,aliasBrightness:50,powerBrightness:50,duration:1.5,glow:80,messageGlow:100,pattern:'smooth',colors:{}};
function paintMessage156(el,color){
 const n=parseInt(color.slice(1),16);
 const light=((n>>16)*299+((n>>8)&255)*587+(n&255)*114)>128000;
 el.style.setProperty('--message156',color);
 el.style.setProperty('--edge156',light?'#050505':'#fff');
}
function cc31NormalizeLighting(value){const c={...defaults,...value};const clamp=(v,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(v))?Number(v):min));return {messageColor:/^#[0-9a-f]{6}$/i.test(c.messageColor||'')?c.messageColor:'#ffffff',mode:['pulse','steady','off'].includes(c.mode)?c.mode:'pulse',aliasBrightness:clamp(c.aliasBrightness,5,100),powerBrightness:clamp(c.powerBrightness,5,100),displayScale:100,brightness:clamp(c.brightness,5,100),brightnessScale:100,duration:clamp(c.duration,.5,3),glow:clamp(c.glow,0,100),messageGlow:clamp(c.messageGlow??100,0,100),messageGlowScale:100,pattern:c.pattern==='double'?'double':'smooth',colors:Object.fromEntries(Object.entries(c.colors||{}).filter(([tone,color])=>['red','yellow','green','cyan','blue','purple','unknown'].includes(tone)&&/^#[0-9a-f]{6}$/i.test(color)))};}
function cc35LoadLighting(value){const migrated={...value};if(value.displayScale!==100&&value.aliasBrightness!=null)migrated.aliasBrightness=Math.round(value.aliasBrightness/2);if(value.brightnessScale!==100&&Number.isFinite(Number(value.brightness)))migrated.brightness=Number(value.brightness)/2;if(value.messageGlowScale!==100&&value.messageGlow!=null&&Number.isFinite(Number(value.messageGlow)))migrated.messageGlow=Number(value.messageGlow)/2;return cc31NormalizeLighting(migrated);}
let saved=cc31NormalizeLighting(defaults);try{const value=JSON.parse(localStorage.getItem(KEY)||'null');if(value)saved=cc35LoadLighting(value);else{const mode=localStorage.getItem('b7.signalLampMode');if(['pulse','steady','off'].includes(mode))saved.mode=mode;}}catch(e){}
const towerPreview=window.B7TowerPreview, TOWER_STYLES=towerPreview.definitions();
let draft=cc31NormalizeLighting(saved),applied=cc31NormalizeLighting(saved),previewTone='actual';
function cc146PreviewSignal(t){return previewTone==='actual'?towerPreview.signal(t):{tone:previewTone,text:TOWER_STYLES[previewTone][0],reason:'Lighting preview only — tool status unchanged.'};}
function cc146CurrentTool(){return towerPreview.currentTool()||window.cc187AdminTool?.()}
function cc146Tone(){const t=cc146CurrentTool();return previewTone==='actual'?(t?towerPreview.signal(t).tone:'off'):previewTone}
function cc146Color(tone,settings){return settings.colors?.[tone]||towerPreview.defaultColor(tone)}
function cc146PreviewSpec(t){const signal=cc146PreviewSignal(t);return {signal,color:cc146Color(signal.tone,draft)}}
function cc146PreviewTower(){const box=document.querySelector('.cc144-lighting-workspace:not([hidden]) .cc144-lighting-tower');const t=cc146CurrentTool();if(box&&t){box.innerHTML=towerPreview.render(t,cc146PreviewSpec(t));cc31PaintLighting(applied)}}
function cc146ColorValues(){const picker=document.querySelector('#cc146-preview-status'),input=document.querySelector('#cc146-status-color'),reset=document.querySelector('#cc146-reset-color'),note=document.querySelector('#cc146-preview-note');if(!picker||!input)return;picker.value=previewTone;const tone=cc146Tone();input.disabled=tone==='off';input.value=cc146Color(tone,draft);if(reset)reset.disabled=tone==='off'||!draft.colors?.[tone];const text=tone==='off'?'POWERED OFF HAS NO ACTIVE COLOR.':'COLOR APPLIES TO '+TOWER_STYLES[tone][0]+' ON THIS BROWSER.';if(note&&note.textContent!==text)note.textContent=text;}

function cc31PaintLighting(value){const c=cc31NormalizeLighting(value),el=document.documentElement;applied={...c};paintMessage156(el,c.messageColor);el.dataset.b7Lamps=c.mode;el.dataset.b7Pattern=c.pattern;el.style.setProperty('--b7-light-brightness',String(c.brightness/50));el.style.setProperty('--b7-light-glow',String(c.glow/100));el.style.setProperty('--alias-gain',String(c.aliasBrightness/50));el.style.setProperty('--power-gain',String(c.powerBrightness/50));el.style.setProperty('--cc147-message-glow',String(c.messageGlow/50));el.style.setProperty('--b7-light-duration',c.duration+'s');const gain=String(.25+c.brightness/50*1.35);document.querySelectorAll('.cc34-lamp-gain').forEach(node=>{if(node.getAttribute('amplitude')!==gain)node.setAttribute('amplitude',gain);});const button=document.getElementById('b7-lamp-control'),text='LIGHTS: '+c.mode.toUpperCase()+' ▾';if(button&&button.textContent!==text)button.textContent=text;}
function cc31MenuValues(){const preview=document.querySelector('.cc144-lighting-workspace:not([hidden]) .cc144-lighting-tower');if(preview){cc146ColorValues();paintMessage156(preview,draft.messageColor);const picker=document.getElementById('message156');if(picker&&picker.value!==draft.messageColor)picker.value=draft.messageColor;preview.style.setProperty('--alias-gain',String(draft.aliasBrightness/50));preview.style.setProperty('--power-gain',String(draft.powerBrightness/50));preview.style.setProperty('--cc147-message-glow',String(draft.messageGlow/50));}document.querySelectorAll('#b7-lamp-menu [data-light-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lightMode===draft.mode)));document.querySelectorAll('#b7-lamp-menu [data-light-pattern]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lightPattern===draft.pattern)));for(const name of ['aliasBrightness','powerBrightness','brightness','duration','glow','messageGlow']){const input=document.querySelector('#b7-lamp-menu [data-light-range="'+name+'"]');if(input&&Number(input.value)!==draft[name])input.value=draft[name];const label=document.querySelector('#b7-lamp-menu [data-light-value="'+name+'"]'),text=name==='duration'?draft[name].toFixed(1)+'s':draft[name]+'%';if(label&&label.textContent!==text)label.textContent=text;}}
function cc31Feedback(text){const el=document.getElementById('cc31-light-feedback');if(el&&el.textContent!==text)el.textContent=text;}
function cc31CloseLighting(){draft=cc31NormalizeLighting(saved);cc31PaintLighting(saved);cc31MenuValues();document.getElementById('b7-lamp-menu')?.classList.remove('open');document.getElementById('b7-lamp-control')?.setAttribute('aria-expanded','false');}
function cc31LightingAction(action){if(action==='close'){cc31CloseLighting();cc31Feedback('Unsaved lighting preview discarded.');cc146PreviewTower();return;}draft=cc31NormalizeLighting(draft);cc31PaintLighting(draft);if(action==='save'){try{localStorage.setItem(KEY,JSON.stringify(draft));saved=cc31NormalizeLighting(draft);cc31Feedback('Saved on this browser.');}catch(e){cc31Feedback('Preview applied. Settings could not be saved; please try Save again.');}}else cc31Feedback('Preview applied. Choose Save to keep it.');cc146PreviewTower();}
function position(){const b=document.getElementById('b7-lamp-control'),m=document.getElementById('b7-lamp-menu');if(!b||!m||!m.classList.contains('open'))return;const r=b.getBoundingClientRect();m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.right-m.offsetWidth))+'px';m.style.top=Math.max(8,Math.min(innerHeight-m.offsetHeight-8,r.bottom+5))+'px';}
function build(){
document.getElementById('b7-lamp-control')?.remove();
if(!document.getElementById('b7-lamp-menu')){const m=document.createElement('section');m.id='b7-lamp-menu';m.setAttribute('aria-label','Signal tower lighting settings');m.innerHTML=`<div class="b7-lamp-title">SIGNAL TOWER LIGHTING</div><div class="cc146-preview-controls"><label>PREVIEW STATUS<select id="cc146-preview-status" aria-label="Preview status"><option value="actual">ACTUAL TOOL STATUS</option>${Object.entries(TOWER_STYLES).map(([tone,[label]])=>`<option value="${tone}">${label}</option>`).join('')}</select></label><label>STATUS COLOR<input type="color" id="cc146-status-color" aria-label="Status color"></label><button type="button" id="cc146-reset-color">RESET COLOR</button></div><div class="message-control156"><label for="message156">SIGNAL TOWER TEXT COLOR · ALL STATUSES</label><input id="message156" type="color" value="#ffffff"><button type="button" id="white156">RESET TO WHITE</button></div><p id="cc146-preview-note" class="cc146-preview-note"></p><div class="b7-lamp-modes"><button type="button" data-light-mode="pulse">PULSE</button><button type="button" data-light-mode="steady">STEADY</button><button type="button" data-light-mode="off">OFF</button></div>
 <label class="b7-lamp-label">Priority / Alias Brightness <output data-light-value="aliasBrightness"></output></label><input aria-label="Priority / Alias Brightness" type="range" min="5" max="100" step="1" data-light-range="aliasBrightness">
 <label class="b7-lamp-label">Powered Off Brightness <output data-light-value="powerBrightness"></output></label><input aria-label="Powered Off Brightness" type="range" min="5" max="100" step="1" data-light-range="powerBrightness">
 <label class="b7-lamp-label">Status lamp brightness <output data-light-value="brightness"></output></label><input aria-label="Lamp brightness" type="range" min="5" max="100" step="1" data-light-range="brightness">
 <label class="b7-lamp-label">Pulse duration <output data-light-value="duration"></output></label><input aria-label="Pulse duration" type="range" min="0.5" max="3" step="0.1" data-light-range="duration">
 <label class="b7-lamp-label">Lens intensity <output data-light-value="glow"></output></label><input aria-label="Lens intensity" type="range" min="0" max="100" step="5" data-light-range="glow">
 <label class="b7-lamp-label">Text outline strength <output data-light-value="messageGlow"></output></label><input aria-label="Text outline strength" type="range" min="0" max="100" step="5" data-light-range="messageGlow"><div class="cc147-glow-hint">0% = NO OUTLINE · 100% = BOLD DARK OUTLINE. PREVIEWS INSTANTLY.</div>
 <div class="b7-lamp-label">Pulse pattern</div><div class="b7-lamp-modes"><button type="button" data-light-pattern="smooth">SMOOTH</button><button type="button" data-light-pattern="double">DOUBLE FLASH</button></div>
 <div class="b7-lamp-hint">Apply previews your adjustments. Save keeps them on this browser. Discard Preview restores saved lighting.</div><div class="cc31-light-actions"><button type="button" data-light-action="apply">APPLY</button><button type="button" data-light-action="save">SAVE</button><button type="button" data-light-action="close">DISCARD PREVIEW</button></div><div id="cc31-light-feedback" role="status" aria-live="polite"></div>`;
m.addEventListener('click',e=>{e.stopPropagation();const t=e.target.closest('button');if(!t)return;if(t.id==='white156'){draft.messageColor='#ffffff';cc31MenuValues();cc31Feedback('White text preview. Save to keep.');return}if(t.id==='cc146-reset-color'){const tone=cc146Tone();if(tone!=='off'){delete draft.colors[tone];cc31MenuValues();cc146PreviewTower();cc31Feedback('Color reset in preview. Save to keep.');}return;}if(t.dataset.lightAction){cc31LightingAction(t.dataset.lightAction);return;}if(t.dataset.lightMode)draft.mode=t.dataset.lightMode;if(t.dataset.lightPattern)draft.pattern=t.dataset.lightPattern;cc31MenuValues();cc31Feedback('Unapplied adjustments.');});m.addEventListener('change',e=>{if(e.target.id==='cc146-preview-status'){previewTone=e.target.value;cc31MenuValues();cc146PreviewTower();}});m.addEventListener('input',e=>{if(e.target.id==='message156'){draft.messageColor=e.target.value;cc31MenuValues();cc31Feedback('Text color preview. Save to keep.');return}if(e.target.id==='cc146-status-color'){const tone=cc146Tone();if(tone!=='off'){draft.colors[tone]=e.target.value;cc31MenuValues();cc146PreviewTower();cc31Feedback('Color preview updated. Save to keep.');}return;}const name=e.target.dataset.lightRange;if(name){draft[name]=Number(e.target.value);cc31MenuValues();cc31Feedback(['aliasBrightness','powerBrightness'].includes(name)?'Silver glow preview updated. Save to keep.':name==='messageGlow'?'Message glow preview updated. Save to keep.':'Unapplied adjustments.');}});document.body.appendChild(m);}
 const m=document.getElementById('b7-lamp-menu'),host=document.getElementById('cc144-lighting-host');
 const visible=host&&!host.closest('[hidden]');
 if(visible){if(m.parentElement!==host){draft=cc31NormalizeLighting(saved);host.appendChild(m);if(host.closest('#cc187-admin-light')){previewTone='off';cc146PreviewTower()}m.classList.add('cc144-inline-lighting','open');cc31Feedback('Adjust lighting, then Apply or Save.');}}
 else if(m.parentElement!==document.body){cc31CloseLighting();m.classList.remove('cc144-inline-lighting');document.body.appendChild(m);}
 cc31MenuValues();cc31PaintLighting(applied);
}
window.B7LightingSettings={refresh(){build();cc146PreviewTower()},previewAdmin(){previewTone="off";cc31MenuValues();cc146PreviewTower()},previewSpec:cc146PreviewSpec,colorForTone(tone){return applied.colors?.[tone]},leavePreview(){if(document.getElementById('b7-lamp-menu')?.classList.contains('cc144-inline-lighting'))cc31CloseLighting()},beforeRender(){const m=document.getElementById('b7-lamp-menu');if(m?.classList.contains('cc144-inline-lighting')){cc31CloseLighting();m.classList.remove('cc144-inline-lighting');document.body.appendChild(m)}}};
function start(){build();cc31PaintLighting(saved);let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;build();});}).observe(document.body,{childList:true,subtree:true});document.addEventListener('click',e=>{if(!e.target.closest('#b7-lamp-menu,#b7-lamp-control')&&document.getElementById('b7-lamp-menu')?.classList.contains('open')&&!document.getElementById('b7-lamp-menu')?.classList.contains('cc144-inline-lighting'))cc31CloseLighting();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('b7-lamp-menu')?.classList.contains('open')){cc31CloseLighting();document.getElementById('b7-lamp-control')?.focus();}});window.addEventListener('resize',position);window.addEventListener('scroll',position,true);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
;
/* Bundled source: js/raiders-header-footer-v13.0.39.js */
(()=>{'use strict';function refresh(){const el=document.getElementById('footerConnectionVisual');if(!el)return;const core=document.getElementById('klaConnectionCore'),label=document.getElementById('headerConnectionLabel')?.textContent||'LOCAL DATA';const local=core?.classList.contains('local-mode')||label==='LOCAL DATA';el.textContent=local?'LOCAL MODE · V15.0.45':label+' · V15.0.45';el.classList.toggle('connected',!local&&/^(LIST CONNECTED|SYNCING LIST|SYNC PAUSED)$/.test(label));el.classList.toggle('connection-error',/FAILED|DISCONNECTED|SIGN-IN REQUIRED/.test(label))}function init(){refresh();const obs=new MutationObserver(refresh);for(const id of ['headerConnectionLabel','sharedStatus']){const el=document.getElementById(id);if(el)obs.observe(el,{childList:true,subtree:true,characterData:true})}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()})();
;
/* Bundled source: js/design-stabilization-v13.0.40.js */
/* V14.0.90: decorative lighting never substitutes a different operational tower asset. */
(()=>{function sync(){const hint=document.querySelector('#b7-lamp-menu .b7-lamp-hint');if(hint&&hint.textContent!=='Apply previews your adjustments. Save keeps them on this browser. Discard Preview restores saved lighting.')hint.textContent='Apply previews your adjustments. Save keeps them on this browser. Discard Preview restores saved lighting.'}function init(){sync();new MutationObserver(sync).observe(document.body,{childList:true,subtree:true})}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()})();
;
/* Bundled source: js/b7-header-fit-v14.0.8.js */
/* V14.0.8: measure actual rendered text, not estimated CSS widths. */
(function(){
'use strict';
let queued=false;
function measuredSize(measure,label,width,limit){
 let low=1,high=Math.max(1,limit);
 for(let index=0;index<16;index++){
  const size=(low+high)/2;
  measure.font='900 '+size+'px Arial, sans-serif';
  if(measure.measureText(label.toUpperCase()).width<=width)low=size;
  else high=size;
 }
 return Math.max(1,Math.floor(low));
}
function run(){
 queued=false;
 const header=document.querySelector('#stickyShell header.prototype-header');
 const measure=document.createElement('canvas').getContext('2d');
 if(!header||!measure)return;
 const values=[...header.querySelectorAll('.cc42-header-title>span')];
 const valueSize=Math.min(...values.map(el=>
  measuredSize(measure,el.textContent.trim(),el.clientWidth-6,Math.min(32,el.parentElement.clientHeight*.68))
 ));
 for(const el of values)el.style.setProperty('--v1408-title-size',valueSize+'px');

 const titles=[...header.querySelectorAll('.header-section-title')];
 const titleSize=Math.min(...titles.map(el=>{
  const status=el.matches('.header-connection-strip');
  const label=status?[...el.children].map(child=>child.textContent.trim()).join(' '):el.textContent.trim();
  // Reserve room for strip padding, the status dot and the gaps between status words.
  const spacing=status?54:16;
  return measuredSize(measure,label,el.clientWidth-spacing,Math.min(22,el.clientHeight*.72));
 }));
 header.style.setProperty('--header-shared-title-size',titleSize+'px');
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(run)}
function init(){schedule();window.addEventListener('resize',schedule,{passive:true});
 if(window.ResizeObserver){const r=new ResizeObserver(schedule);document.querySelectorAll('#stickyShell header.prototype-header > section').forEach(e=>r.observe(e));}
 if(window.MutationObserver){const m=new MutationObserver(schedule);document.querySelectorAll('#stickyShell .prototype-header-left .cc42-header-title > span,#stickyShell .prototype-header-right .b1241-quarter-title,#headerModeCenter .header-connection-strip,#stickyShell .prototype-header-left>.header-section-title,#headerQuarter').forEach(e=>m.observe(e,{childList:true,subtree:true,characterData:true}));}
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(schedule);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

;
/* Bundled source: js/shell-clock-v14.0.90.js */
/* V14.0.90: header date/time removed by request. */


document.getElementById('cc143-desktop-style')?.addEventListener('load',()=>requestAnimationFrame(syncLiveCardGeometry));

})(scope(store),scope(window.sessionStorage),site,b5,prefix);
})();
