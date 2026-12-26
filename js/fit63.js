(()=>{
'use strict';
const selectors=[
 '.quarter-hero-metric>small','.summary-box>span:first-child','.cluster27>span:first-child','.c11-progress-head','.utc-kicker',
 '.presentation-inline-nav button','.quarter-summary-switchbar button','.page-nav button','.footer-nav button',
 '.header-section-title','.cc42-header-title>span','#managementShell60 header h2','#quarter','#managementShell60 header b',
 '#mainNav button','nav button','.subnav button','.page-actions button','#commandCenterFooter button',
 '#managementShell60 aside button','#page .flex button','.presentation-controls button','[role=tab]',
 'h1','h2','h3','h4','th','.section-title','.panel-title','.card-title','.center-page-title','.b7-center-heading',
 '.c11-status-card>.label','.c11-bottom-card>.label','.mfi-widget-title','.live-fi-metric-heading','.title23',
 '.heading12','.cc55-title','.cc41-system-heading','.lead-section-title','.utc-indicator-control-title','.snapshot-title',
 '.forecast-progress-title','.cc74-tower-heading','.mfi-title','.meeting-title','.section-heading'
].join(',');
const original=new WeakMap(),ctx=document.createElement('canvas').getContext('2d');
function label(el){
 if(el.id==='headerQuarter'||el.id==='site')return [...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).join('').trim();
 if(el.tagName==='SELECT')return el.selectedOptions[0]?.text||'';
 return el.innerText?.trim().replace(/\s+/g,' ')||''
}
function sizeFor(text,width,height,style){
 ctx.font=style.fontWeight+' 100px '+style.fontFamily;
 const t=style.textTransform==='uppercase'?text.toUpperCase():text;
 const w=ctx.measureText(t).width;
 const available=width-(parseFloat(style.letterSpacing)||0)*t.length;
 return Math.max(1,Math.floor(10*Math.min(height,100*available/Math.max(w,1)))/10)
}
function put(el,prop,value){
 let old=original.get(el);if(!old){old={};original.set(el,old)}
 if(!old[prop])old[prop]=[el.style.getPropertyValue(prop),el.style.getPropertyPriority(prop)];
 el.style.setProperty(prop,value,'important')
}
function reset(el){
 const old=original.get(el);if(!old)return;
 for(const [k,[v,p]] of Object.entries(old))el.style.setProperty(k,v,p);
 original.delete(el)
}
let queued=false;
function fit(){
 queued=false;
 const elements=[...document.querySelectorAll(selectors)].filter(el=>!el.matches('.fi-building,#logo46,.kla-presence-badge,.nav69-mini:not(.play64)')&&!el.querySelector('input,textarea,button,table,svg,img,select:not(#quarter55):not(#switch69)'));
 const targets=[...new Set(elements.flatMap(el=>[el,...el.querySelectorAll(':scope > span:not([aria-hidden]),:scope > small,:scope > b')]))];
 targets.forEach(reset);
 const jobs=[];
 for(const el of elements){
 const w=el.clientWidth,h=el.clientHeight;if(!w||!h)continue;
 const text=label(el);if(!text)continue;
 const cs=getComputedStyle(el),px=k=>parseFloat(cs[k])||0;
 const nav=el.matches('button,[role=tab]'),head=el.matches('.header-section-title,#managementShell60 header h2,#quarter');
 const status=el.matches('.header-connection-strip'),page=el.matches('.cc42-header-title>span,#managementShell60 header b');
 const lines=el.matches('.nav69-pause:not(.jump64)')?2:1;
 const reserve=el.matches('.cluster27>span')?35:status?48:el.matches('#quarter,#headerQuarter,#site,.b138-center-trigger')?32:el.closest('#commandCenterFooter')?30:6;
 const width=w-px('paddingLeft')-px('paddingRight')-reserve;
 if(width<=0)continue;
 const boxHeight=page?el.parentElement.clientHeight:h;
 const cap=page?Math.min(32,boxHeight*.55):head?h*.69:nav?h*.59/lines:Math.min(h*.72,px('fontSize')*1.32);
 const available=page?cap:Math.min(cap,(h-px('paddingTop')-px('paddingBottom'))*.91/lines);
 if(available<5||width<12)continue;
 const visible=lines===2?[...el.children].map(n=>n.innerText).sort((a,b)=>b.length-a.length)[0]||text:text;
 const size=sizeFor(visible,width,available,cs);
 const kids=[...el.querySelectorAll(':scope > span:not([aria-hidden]),:scope > small,:scope > b')].filter(k=>!k.querySelector('button,svg,img'));
 jobs.push({el,kids,size,lines})
 }
 for(const {el,kids,size,lines} of jobs){
 for(const node of [el,...kids]){
 put(node,'font-size',size+'px');put(node,'line-height','1.06');
 if(lines===1)put(node,'white-space','nowrap')
 }}
 const fixes=[];
 for(const job of jobs){
 const {el,size}=job;if(el.tagName==='SELECT')continue;
 const ratio=Math.min(el.clientWidth/Math.max(1,el.scrollWidth),el.clientHeight/Math.max(1,el.scrollHeight));
 if(ratio<.99)fixes.push([job,Math.max(1,Math.floor(size*ratio*9.8)/10)])
 }
 for(const [{el,kids},s] of fixes)for(const node of [el,...kids])put(node,'font-size',s+'px')
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(fit)}}
new MutationObserver(changes=>{
 if(changes.some(r=>r.target.parentElement?.closest(selectors)||r.target.matches?.(selectors)||[...r.addedNodes].some(n=>n.matches?.(selectors)||n.querySelector?.(selectors))))schedule()
}).observe(document.body,{subtree:true,childList:true,characterData:true});
const obs=new ResizeObserver(schedule);
for(const n of document.querySelectorAll('.app-frame,#stickyShell,#managementShell60,#mainNav,#app,#page,body'))obs.observe(n);
window.addEventListener('fit65',schedule);window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
document.addEventListener('change',schedule);document.addEventListener('toggle',schedule,true);
document.fonts?.ready.then(schedule);window.addEventListener('load',schedule);schedule()
})();
