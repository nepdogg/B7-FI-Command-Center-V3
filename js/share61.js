// IT deployment setting. Leave empty for workstation use.
const managementBase61='';
function share61(building,q,tool,view='overview',filter='all',local=false,adjacent=false){
 const preview=location.hostname.endsWith('.github.io')&&building==='B7';
 const hosted=!local&&!preview&&building==='B7'&&managementBase61;
 const base=new URL(hosted|| (preview?'index.html':'management.html'),location.href);
 if(hosted&&base.protocol!=='https:')return alert('Management hosting requires HTTPS');
 const d=document.createElement('dialog');
 d.style.cssText='background:#101010;color:white;border:1px solid silver;width:min(90vw,650px);padding:20px;font:bold 16px Arial;text-align:center';
 d.innerHTML='<h2>SHARE MANAGEMENT CENTER</h2><p></p><select aria-label="Destination"></select><input readonly aria-label="Link"><button>Copy link</button> <button>Close</button>';
 const [copy,close]=d.querySelectorAll('button'),sel=d.querySelector('select'),input=d.querySelector('input');
 for(const e of [sel,input,copy,close])e.style.cssText='background:#222;color:white;border:1px solid silver;padding:10px;margin:6px 0;width:100%;font:inherit;text-transform:none;box-sizing:border-box';
 d.querySelector('p').textContent=preview?'Home preview · Sample data only':building==='B5'||local?'Local records only · Use this browser on this computer':hosted?'Internal link · Microsoft access required':'Workstation only · Each recipient needs a local server and List access. Configure internal hosting before distributing.';
 function add(label,page,f,quarter,id){
 const u=new URL(base);u.search='';u.hash=preview?'preview55':'';
 const p=u.searchParams;p.set('building',building);if(!preview)p.set('source',local|| (building==='B5'?'local':'list'));
 if(adjacent&&label==='Current view'&&page==='shipping')p.set('next','1');if(quarter)p.set('q',quarter);p.set('view',page);if(f&&f!=='all')p.set('filter',f);if(id)p.set('tool',id);
 sel.add(new Option(label,u.href))
 }
 add('Overview · Current quarter','overview');
 add('Current view',view,filter,q,view==='details'?tool:'');
 if(tool)add('Tool · '+tool,'details','all',q,tool);
 add('Quarter · '+q,'overview','all',q);add('Shipping schedule','shipping','all',q);add('Cycle time','cycle','all',q);
 add('Critical tools','overview','critical',q);add('Overdue updates','overview','overdue',q);
 sel.onchange=()=>{input.value=sel.value;copy.textContent='Copy link'};sel.onchange();
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);copy.textContent='Copied'}catch{input.select();copy.textContent='Press Ctrl+C to copy'}};
 close.onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal()
}

// One timer per tool viewer. Re-resolve the current tool after each step.
function rotation66(button,seconds,advance,blocked=()=>false){
 let timer=null;
 function label(){const b=button();if(b){b.textContent=timer===null?'PLAY':'PAUSE';b.setAttribute('aria-label',b.textContent+' tool rotation')}}
 function stop(){if(timer!==null)clearTimeout(timer);timer=null;label()}
 function start(){
 const b=button();if(!b||!b.isConnected||b.disabled||blocked())return stop();
 timer=setTimeout(()=>{
 timer=null;
 if(!button()?.isConnected||blocked())return stop();
 if(!document.hidden&&advance()===false)return stop();
 start()
 },1000*seconds());label()
 }
 return {stop,toggle(){if(timer===null)start();else stop()},label,playing:()=>timer!==null}
}
