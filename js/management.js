(()=>{
'use strict';
const params=new URLSearchParams(location.search),FI_B5=params.get('building')==='B5',FI_SITE=FI_B5?'B5':'B7',source=FI_B5?'local':['test','local'].includes(params.get('source'))?params.get('source'):'list';
let state={config:{},tools:[]},q=params.get('q')||'',tab=0,index=0,id='',last='',busy=false,auth,root,ready=false;
const FI200='FI_200';
const FAMILIES=['Targa','Panamera','Vanquish','Zephyr','Macan','Boxster','Regera','Celestiq','Taycan'];
const ROUTES={
standard:[['FI_130_010','Calibrations Prep'],['FI_130_025','IR Screening and Imaging'],['FI_130_030','Reference Calibrations'],['FI_130_050','DBB/Global Storage Config & Verifications'],['FI_140_010','Noise Prep'],['FI_140_020','Noise Floor Testing'],['FI_140_030','Stage Accuracy Testing'],['FI_150_010','Reference Matching & Focus curve Check'],['FI_150_020','Focus Cals for Rest of BFBB'],['FI_150_030','Clipping check and Core IP calibrations'],['FI_150_040','200x BF Colors Matching'],['FI_150_050','200x BF Colors Polarized Matching'],['FI_160_010','BFBB Non-Polarized Matching'],['FI_160_020','BFBB Polarized Matching'],['FI_160_030','Non BFBB Matching'],['FI_160_040','Flex Aperture Matching'],['FI_160_045','Sensitivity & A/R-Full Conformance'],['FI_160_050','Pinpoint'],['FI_170_010','290x Superset Optics Fingerprint Data'],['FI_180_010','TDI Contour Metrics for Brightfield Broadband'],['FI_180_030','Fingerprint & MHC Prep'],['FI_180_040','Matching Health Check Data'],['FI_180_050','Fingerprint and Noise Data'],['FI_180_060','Conformance Data Collection'],['FI_190_010','System Verification'],['FI_190_020','Options'],['FI_190_030','Documentation Verification'],['FI_190_040','Final Preps and Checks'],['FI_190_045','Pre-source requirements'],['FI_190_050','Prepack prep and power down'],[FI200,'Final QA and PrePack']],
Regera:[['R9xx_130_10','Tool Config & Verifications'],['R9xx_130_20','IR Screening & Imaging'],['R9xx_130_30','System HC & Calibrations'],['R9xx_130_40','GS Configuration & Verifications'],['R9xx_140_10','Noise Prep'],['R9xx_140_20','Noise Floor Testing'],['R9xx_140_30','Stage Accuracy Test'],['R9xx_150_10','REF Matching'],['R9xx_150_20','Clipping check and Core IP calibrations'],['R9xx_150_30','BFBB Matching'],['R9xx_150_40','BFColors Matching'],['R9xx_150_50','Non-BF & DF Matching'],['R9xx_150_60','Flex Matching'],['R9xx_160_10','Sensitivity DEF Inspections'],['R9xx_160_20','Stage Conformance Inspections'],['R9xx_160_30','System CTD Inspections'],['R9xx_160_40','Design Based Inspections'],['R9xx_170_10','Stage HC'],['R9xx_170_20','AutoFocus & Image Acq'],['R9xx_170_30','Illuminator'],['R9xx_170_40','Image Path'],['R9xx_180_10','System Verifications'],['R9xx_180_20','Options Install & Testing'],['R9xx_180_30','Final Verifications'],['R9xx_180_40','PreSource'],['R9xx_190_10','Data Back up & Clean up'],['R9xx_190_20','Prepack Prep & Power down'],[FI200,'Final QA and PrePack']],
Celestiq:[['R91x_130_10','Tool Config & Verifications'],['R91x_130_20','IR Screening & Imaging'],['R91x_130_30','System HC & Calibrations'],['R91x_130_40','GS Configuration & Verifications'],['R91x_140_10','Noise Prep'],['R91x_140_20','Noise Floor Testing'],['R91x_140_30','Stage Accuracy Test'],['R91x_150_10','REF Matching'],['R91x_150_20','Clipping check and Core IP calibrations'],['R91x_150_30','BFBB Matching'],['R91x_150_40','BFColors Matching'],['R91x_150_50','Non-BF & DF Matching'],['R91x_150_60','Flex Matching'],['R91x_160_10','Sensitivity DEF Inspections'],['R91x_160_20','Stage Conformance Inspections'],['R91x_160_30','System CTD Inspections'],['R91x_160_40','Design Based Inspections'],['R91x_170_10','Stage HC'],['R91x_170_20','AutoFocus & Image Acq'],['R91x_170_30','Illuminator'],['R91x_170_40','Image Path'],['R91x_180_10','System Verifications'],['R91x_180_20','Options Install & Testing'],['R91x_180_30','Final Verifications'],['R91x_180_40','PreSource'],['R91x_190_10','Data Back up & Clean up'],['R91x_190_20','Prepack Prep & Power down'],[FI200,'Final QA and PrePack']]};
let b5Catalog=[];
const LEAD_TASKS=['Issued system wafers','Notified planning team to transact wafers','Updated wafer log sheet','Requested lamp','Create tool team chat','Request cal chips','Request DSW65F wafers','Create MFG options file','Does system require customer source','Request options','Does system have correct loader','Is CTD data complete','Notify CA team to review CTD data','Has CA team scheduled ship meeting','Is ship meeting completed','Request ship kit','Request POD','Create ship schedule','Notify shipping team about the ship schedule','Antivirus data complete','Ironman complete','System powered down','Options received','POD received','Ship kit received','Sent AV data to CA team','Customer source started','Customer source completed','System OK to power down','Pre-source checklist completed','Options testing completed','CCL completed','FACTD completed','CCL sent to CA team','Sent customer options files to CA team','Sent FACTD files to CA team','Sent system serial label to CA team','Created customer options files','Created IMPACT options files','Created RC options files','Created Install upgrade options files','Create options DVDs','Print out system serial labels','Print out QA checklist','Print out prepack labels'];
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
const FI_VISUAL_STATUSES=['Not Started','Open','In Progress','Complete','N/A'];
function ensureFiChecklistStates(t){let route=routeFor(t),old=t.fiChecklistStates||{};t.fiChecklistStates={};route.forEach(([code,name])=>{let v=old[code];t.fiChecklistStates[code]=FI_VISUAL_STATUSES.includes(v)?v:'Not Started'});return t.fiChecklistStates}
function defaultLeadTasks(){return LEAD_TASKS.map((name,i)=>({name,status:/customer source/i.test(name)?'Requirement TBD':'Not Started',order:i+1,notes:''}))}
function ensureLeadTasks(t){if(!Array.isArray(t.leadTasks)||!t.leadTasks.length){t.leadTasks=defaultLeadTasks()}else{let by=new Map(t.leadTasks.map(x=>[x.name,x]));t.leadTasks=LEAD_TASKS.map((name,i)=>Object.assign({name,status:/customer source/i.test(name)?'Requirement TBD':'Not Started',order:i+1,notes:''},by.get(name)||{}))}return t.leadTasks}
function leadProgress(t){let tasks=ensureLeadTasks(t),app=tasks.filter(x=>!skipLead20(t,x.name)&&leadTaskDisposition(x)!=='na'),done=app.filter(x=>leadTaskDisposition(x)==='complete');return app.length?Math.round(done.length/app.length*100):100}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nowISO=()=>new Date().toISOString();
const localDateISO=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>localDateISO();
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
function fi200Started(t){
  if(['Powered Down','Packing','Shipped'].includes(String(t.toolStatus||'')))return true;
  if(String(t.currentChecklist||'')===FI200)return true;
  let st=String(t.fiChecklistStates?.[FI200]||'Not Started');
  return ['Open','In Progress','Complete'].includes(st);
}
function calendarQuarter(d=new Date()){let y=String(d.getFullYear()).slice(-2),q=Math.floor(d.getMonth()/3)+1;return `CY${y}Q${q}`}
function quarterOrdinal(q){let m=String(q||'').match(/^CY(\d{2})Q([1-4])$/i);return m?((2000+Number(m[1]))*4+Number(m[2])):-1}
function toolHomeQuarter(t){return t.quarter||t.currentQuarter||t.originalQuarter||state.quarter}
function pushedFrom(t,q){return t.originalQuarter===q&&quarterOrdinal(toolHomeQuarter(t))>quarterOrdinal(q)}
function missedAtQuarterClose(t){let q=toolHomeQuarter(t),a=state.config?.quarterArchives?.[q];if(!a)return t.toolStatus!=='Shipped';let snap=(a.tools||[]).find(x=>String(x.id)===String(t.id));return snap?fiSummaryStatus(snap)!=='Shipped':t.toolStatus!=='Shipped'}
function isCarryoverTool(t){return !!t&&t.toolStatus!=='Archived'&&quarterOrdinal(toolHomeQuarter(t))<quarterOrdinal(state.quarter)&&missedAtQuarterClose(t)}
function summaryTools(q=state.quarter){
  const assigned=t=>String(t.quarter||t.currentQuarter||t.originalQuarter||state.quarter).trim().toUpperCase();
  return state.tools.filter(t=>assigned(t)===q&&(toolRecordStatus(t)!=='Archived'||fiSummaryStatus(t)==='Shipped'));
}
function checklistIndex(t,code){return routeFor(t).findIndex(x=>x[0]===code)}
function fiProgress(t){if(!t.currentChecklist)return 0;if(t.currentChecklist===FI200)return 100;let r=routeFor(t),i=checklistIndex(t,t.currentChecklist);return i<0||r.length<2?0:Math.round(i/(r.length-1)*100)}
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
function shippingKeys(t){return requiresMST(t)?[['subsystems','Subsystems'],['accessories','Accessories'],['cables','Cables'],['mat','MST Installation'],['is','IS']]:[['subsystems','Subsystems'],['accessories','Accessories'],['cables','Cables'],['is','IS']]}
function confirmedShipDate(t){
  const date=String(t.shipping?.actualShipDate??t.actualShipDate??t.shippedDate??'').slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))?date:'';
}
function shippingProgress(t){if(t.toolStatus==='Shipped')return 100;if(t.toolStatus!=='Packing')return 0;let c=t.shipping?.completed||{},steps=shippingKeys(t).map(x=>x[0]),done=steps.filter(k=>!!c[k]).length;return steps.length?Math.round(done/steps.length*100):0}
function pendingShippingHandoffs(t,dates=shippingPlan(t).dates){
  return Object.keys(dates).filter(key=>key!=='plannedPowerDown'&&!t.shipping?.completed?.[key])
    .map(key=>shippingKeys(t).find(([k])=>k===key))
    .filter(Boolean)
    .sort(([a],[b])=>(dates[a]||'9999').localeCompare(dates[b]||'9999'));
}
function displayNcId(id){let m=String(id||'').match(/(\d+)/);return m?`NC #${m[1]}`:'NC #—'}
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
function fmtDate(x){if(!x)return'—';let p=String(x).slice(0,10).split('-');return p.length===3?`${p[1]}/${p[2]}/${p[0]}`:x}
function checklistLabel(t,code){if(!code)return'NOT SET';let r=routeFor(t).find(x=>x[0]===code);return r?`${r[0]} — ${r[1]}`:String(code)}
function quarterBounds(q){let m=String(q||'').match(/^CY(\d{2})Q([1-4])$/i);if(!m)return null;let y=2000+Number(m[1]),qn=Number(m[2]),sm=(qn-1)*3;return{start:new Date(y,sm,1,12),end:new Date(y,sm+3,0,12)}}
function quarterTimeProgress(q=state.quarter){let b=quarterBounds(q);if(!b)return{pct:0,remainingPct:0,remaining:0,elapsed:0,total:0,text:'QUARTER DATES NOT SET',tone:'normal',ended:false,finalDay:false,notStarted:false};let now=dateOnly(today()),total=Math.max(1,Math.round((b.end-b.start)/86400000)+1),notStarted=now<b.start,ended=now>b.end,finalDay=+now===+b.end,elapsed=notStarted?0:(ended?total:Math.min(total,Math.max(0,Math.round((now-b.start)/86400000)+1))),remaining=notStarted?total:(ended?0:Math.max(0,Math.round((b.end-now)/86400000))),pct=ended?100:(notStarted?0:Math.max(0,Math.min(100,Math.round(elapsed/total*100)))),remainingPct=ended?0:(notStarted?100:Math.max(0,Math.min(100,100-pct))),text=ended?'QUARTER ENDED':notStarted?'QUARTER NOT STARTED':finalDay?'LAST DAY OF THE QUARTER':`${remaining} DAY${remaining===1?'':'S'} REMAINING`,cfg=state.config?.brain||{},tone=ended?'complete':finalDay?'critical':remaining<=Number(cfg.criticalDays||2)?'critical':remaining<=Number(cfg.urgentDays||5)?'urgent':remaining<=Number(cfg.attentionDays||10)?'attention':remaining<=Number(cfg.awarenessDays||15)?'awareness':'normal';return{pct,remainingPct,remaining,elapsed,total,text,tone,ended,finalDay,notStarted}}
function fiSummaryStatus(t){
  const status=toolRecordStatus(t);
  if(status==='Shipped'||(status==='Archived'&&
      ([t.preArchiveStatus,t.quarterCloseStatus,t.finalStatus].some(value=>canonicalToolStatus(value)==='Shipped')||!!t.shippedAt)))return 'Shipped';
  if(status==='Packing')return 'Packing';
  if(['FI','Powered Down'].includes(status))return 'In FI';
  return 'Waiting';
}
function cycleAverageDays(t){return Math.max(0,Number(state.config?.cycleAverages?.[t.codename])||0)}
function missingValue(v){let x=String(v||'').trim().toUpperCase();return !x||['N/A','NA','TBD','UNKNOWN','—','-'].includes(x)}
function dateOnly(d){let x=d?new Date(d+'T12:00:00'):new Date();return isNaN(x)?new Date():x}
function isoDate(d){let y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`}
function addDays(d,n){let x=new Date(d);x.setDate(x.getDate()+n);return x}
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
function packingWindow(t){
  const plan=shippingPlan(t);
  if(!plan.ship)return null;
  const ship=dateOnly(plan.ship);
  const standard=addDays(ship,-plan.days);
  const planned=dateOnly(plan.dates.plannedPowerDown);
  return {days:plan.days,ship,start:planned<standard?planned:standard,today:dateOnly(today()),plan,standard};
}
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
const CFG={
  tenantId:'cf75356e-fe8e-498d-be4b-37ec8fbf04cf',
  clientId:'af82f005-0e21-4926-8d5d-8b6f872ab8f4',
  redirectUri:'http://localhost:5500/redirect.html',
  graph:'https://graph.microsoft.com/v1.0',
  siteHost:'kla-my.sharepoint.com',
  sitePath:'/personal/neptune_garcia_kla_com',
  listName:'B7 FI Command Center',
  listId:'',
  scopes:['User.Read','Sites.Read.All']
};
let columns=[];
let items=[];
function fieldMap(){let m={};columns.forEach(c=>m[(c.displayName||c.name).trim().toLowerCase()]=c);return m}
function cleanDate(v){let s=String(v??'').trim();if(!s)return '';let m=s.match(/^(\d{4}-\d{2}-\d{2})/);return m?m[1]:s}
const TOOL_DATA_LABEL='Tool Data';
function col(label){return fieldMap()[label.toLowerCase()]}
function itemVal(it,label){let c=col(label);return c?it.fields?.[c.name]:undefined}
function titleOf(it){return String(itemVal(it,'Title')||'')}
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
function requireToolDataColumn(){let c=col(TOOL_DATA_LABEL);if(!c)throw new Error('ONE-ROW SCHEMA REQUIRED — Add a Microsoft List column named “Tool Data” with type Multiple lines of text, then reconnect. V7.6.8 will not create chunk rows.');return c}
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
const SHARED_STATE_TITLE='B7STATE:COMMAND';
function sharedMetaRow(){
  const rows=items.filter(it=>titleOf(it)===SHARED_STATE_TITLE);
  return rows.sort((a,b)=>
    (Date.parse(b.lastModifiedDateTime)||0)-(Date.parse(a.lastModifiedDateTime)||0)
    || Number(b.id)-Number(a.id)
  )[0];
}
function decodedSharedMeta(){const row=sharedMetaRow(),data=row?metaData(row):null;return data?._recordType==='commandState'?data.value:null}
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
window.B7NormalizeToolForSync=normalizeTool;window.B7CanonicalToolStatus=canonicalToolStatus;
const el=k=>document.getElementById(k),date=v=>v?fmtDate(v):'TBD',name=t=>esc(t.alias||t.id);
el('site').textContent=FI_SITE+' FI Command Center';
const box=(title,body)=>`<section><h2>${title}</h2>${body}</section>`,grid=(...b)=>'<div class="grid">'+b.join('')+'</div>',metric=(h,v,s)=>box(h,'<strong>'+v+'</strong><small>'+s+'</small>'),bar=v=>`<div class="bar"><div style="width:${v}%"></div></div>`,table=(h,r)=>'<div class="scroll"><table><thead><tr>'+h.split('|').map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+r.map(a=>'<tr>'+a.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function photo(t,large=false){let path=individualToolPhoto(t)||familyImage(t);return /^(assets\/|data:image\/)/i.test(path)?`<img class="${large?'large':''}" alt="" src="${esc(path)}">`:''}
function alertBox(a){return a.level?`<article class="r${a.level}">${a.level===4?'✓':'System alert · '+level44(a.level)+' · '}${esc(a.title)}<small>${esc(a.note||'')} ${esc(a.action)}</small></article>`:''}
function draw(){
 const g=group44(q),total=g.all.length,issues=g.open.filter(x=>x.level||x.fresh!=='CURRENT'||!x.forecast);
 el('tabs').innerHTML=['Overview','Open tool cards','Quarter summary','System alerts ('+issues.length+')','Shipping status'].map((v,i)=>`<button data-tab="${i}" class="${tab===i?'on':''}">${v}</button>`).join('');
 let h='',a=g.open;
 const left=metric('Tools left to ship',g.n,g.testing+' in FI · '+g.pack+' packing · '+(g.n-g.testing-g.pack)+' other'),days=metric(g.qt.ended?'Quarter ended':g.qt.notStarted?'Quarter not started':'Days remaining',g.qt.ended||g.qt.notStarted?'—':g.days,esc(g.qt.text)+bar(g.qt.pct));
 if(!total)h='<p>No tool records for this quarter.</p>';
 else if(tab===1&&a.length){
 index=a.findIndex(x=>x.t.id===id);if(index<0)index=0;
 const x=a[index],t=x.t,p=overallToolProgress(t);id=t.id;
 h=`<div class="flex"><button data-step="-1">◀ Previous</button><b>${name(t)} · ${esc(t.codename)} · ${index+1} / ${a.length}</b><button data-step="1">Next ▶</button></div>`+alertBox(x)+
 grid(box('Tool '+esc(t.id),photo(t,true)+'<p>'+esc(t.model)+' · '+esc(t.customer)+'</p>'),box('System assessment','<p>'+esc(x.title)+'</p><p>'+esc(x.action)+'</p><p>'+esc(t.currentChecklist||'Checklist TBD')+'</p><p>Next · '+esc(x.o.next)+'</p>'),box('Ship countdown','<p>Power down by '+date(x.cut)+'</p><p>Estimated power down · '+esc(x.o.power)+'</p><p>Scheduled ship · '+date(x.ship)+'</p><p>Forecast · '+date(x.forecast)+'</p>'))+
 grid(...[['Overall progress',p.pct],['FI testing',x.fi],['Packing',p.packing]].map(([k,v])=>metric(k,v+'%',bar(v))))+
 grid(box('Latest system status · '+x.fresh,'<p>'+esc(t.latestStatus||'No status recorded')+'</p><small>'+esc(t.statusStamp11?.at||'No timestamp')+'</small>'),box('Milestones','<p>'+esc(toolRecordStatus(t))+' · '+(x.down?'Powered down':'Power down pending')+'</p><p>'+esc(pendingShippingHandoffs(t).map(v=>v[1]).join(' · ')||'No pending handoffs')+'</p>'+x.risks.slice(1).map(r=>'<p>'+esc(r.title+' · '+r.action)+'</p>').join('')))
 }else if(tab===2){
 h=grid(left,days)+alertBox(g)+grid(...['Not in FI','In FI','Packing','Shipped'].map((k,i)=>metric(k,[g.n-g.testing-g.pack,g.testing,g.pack,g.sh][i],'')))+box('Quarter summary · '+q,table('System|Total|In FI|Packing|Shipped|Open tools',[...new Set(g.all.map(x=>x.t.codename))].map(k=>{const rows=g.all.filter(x=>x.t.codename===k);return [esc(k),rows.length,rows.filter(x=>fiSummaryStatus(x.t)==='In FI').length,rows.filter(x=>x.packing).length,rows.filter(x=>x.done).length,rows.filter(x=>!x.done).map(x=>link(x)).join(' ')||'Complete']})))
 }else{
 if(tab===0)h=grid(metric('Shipped',g.sh+' / '+total,Math.round(g.sh*100/total)+'% shipped'+bar(g.sh*100/total)),left,days,metric('Projected by close',g.projected+' / '+total,g.spill+' beyond quarter · '+g.unknown+' TBD'))+alertBox(g);
 if(tab===3){h=alertBox(g);a=issues}
 if(tab===4)a=g.all.slice().sort((x,y)=>(x.ship||'Z').localeCompare(y.ship||'Z'));
 h+=box(tab===3?'System alerts & data checks':tab===4?'Shipping status':'Open tools · Highest risk first',a.length?table('Tool|Phase|FI|Power down by|Ship date|Forecast|System assessment|Status update',a.map(x=>[link(x),esc(toolRecordStatus(x.t)),x.fi+'%'+bar(x.fi),x.down||x.done?'✓':date(x.cut),date(x.ship),x.done?'Shipped':date(x.forecast),`<span class="r${x.level}">${esc(x.title)}</span><small>${esc(x.action)}</small>`,x.done?'Closed':x.fresh])):'<p>'+(tab===3?'No outstanding alerts':'No open tools')+'</p>')
 }
 el('page').innerHTML=h;
 function link(x){return x.done?name(x.t):`<button data-id="${esc(x.t.id)}">${photo(x.t)}${name(x.t)} ›</button>`}
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!ready)return;const d=b.dataset;if(d.tab!=null)tab=+d.tab;else if(d.id){tab=1;id=d.id}else if(d.step){const a=group44(q).open;id=a[(index+Number(d.step)+a.length)%a.length]?.t.id}else return;draw()});
el('quarter').onchange=e=>{q=e.target.value;id='';draw()};
async function init(){
 if(!window.msal)await new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@azure/msal-browser@4.25.0/lib/msal-browser.min.js';s.onload=ok;s.onerror=()=>no(Error('Sign-in library unavailable'));document.head.append(s)});
 const app=new msal.PublicClientApplication({auth:{clientId:CFG.clientId,authority:'https://login.microsoftonline.com/'+CFG.tenantId,redirectUri:CFG.redirectUri},cache:{cacheLocation:'sessionStorage'}});await app.initialize();auth=app
}

function status46(ok){
 const list46=source==='list',title=el('link46');
 title.textContent=!list46?'Local · '+source:ok?'● List connected':last?'● Stale data':'● Sign in required';
 title.className=list46?(ok?'good':'r3'):'';
 el('who46').textContent=user?.name?.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'—';
 el('who46').className=ok&&list46?'good':'';
 el('others46').textContent=ok&&list46?'+'+new Set(items.filter(i=>titleOf(i).startsWith('B7PRESENCE:')).map(metaData).filter(d=>d?.username&&d.username.toLowerCase()!==user?.username?.toLowerCase()&&Date.now()-Date.parse(d.lastSeen)<300000).map(d=>d.username.toLowerCase())).size:'—';
 if(!ok&&!last)el('page').innerHTML=box('Management Center · Read only',list46?'<p>Tool status is unavailable. Select Sign in &amp; reconnect to access the B7 Microsoft List.</p>':'<p>No saved tools available. Open the Command Center in this browser and check the selected dataset.</p>');
}
el('building').textContent=FI_SITE;el('other46').textContent=FI_B5?'B7':'B5';
el('logo46').onclick=()=>refresh(!ready||el('sync').className==='r3');
let tried46=false;
let user,backoff=0;
async function read(manual){
 if(source!=='list'){const key=(FI_B5?'fi:B5:':'')+'b7fi-command-center-v3'+(source==='test'?'-scenario-test-v6617':'');return JSON.parse(localStorage.getItem(key)||'null')}
 if(!auth)await init();
 let token;
 if(manual){const r=await auth.loginPopup({scopes:CFG.scopes});user=r.account;root=null}
 const accounts=auth.getAllAccounts();user=user||auth.getActiveAccount()||(accounts.length===1?accounts[0]:null);
 if(!user&&!accounts.length&&!tried46&&auth.ssoSilent){tried46=true;try{user=(await auth.ssoSilent({scopes:CFG.scopes})).account}catch{}}
 if(!user)throw Error('Sign in to read the B7 list');
 token=(await auth.acquireTokenSilent({account:user,scopes:CFG.scopes})).accessToken;
 async function get(url){
 if(!url.startsWith(CFG.graph+'/'))throw Error('Unexpected list address');
 const res=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(14000),cache:'no-store',redirect:'error'});
 if(!res.ok){if(res.status===429||res.status===503)backoff=Date.now()+1000*(Number(res.headers.get('Retry-After'))||60);throw Error('List read failed · '+res.status)}
 return res.json()}
 async function rows(url){let all=[];while(url){let data=await get(url);all.push(...data.value);url=data['@odata.nextLink']}return all}
 if(!root){let site=await get(CFG.graph+'/sites/'+CFG.siteHost+':'+CFG.sitePath),lists=CFG.graph+'/sites/'+site.id+'/lists',match=(await rows(lists+'?$select=id,displayName')).find(v=>v.displayName===CFG.listName);if(!match)throw Error('B7 list unavailable');let url=lists+'/'+match.id;columns=await rows(url+'/columns');root=url}
 items=await rows(root+'/items?$expand=fields&$top=200');return {...decodedSharedMeta(),tools:decodeSharedTools()}
}
async function refresh(manual=false){
 if(busy||Date.now()<backoff)return;busy=true;
 const label=source==='list'?'B7 Microsoft List':source+' · browser snapshot';
 try{
 const data=await read(manual);if(!Array.isArray(data?.tools))throw Error('No saved data on this browser');
 state={quarter:calendarQuarter(),...data,tools:data.tools.map(normalizeTool)};const qs=[...new Set([state.quarter,...state.tools.map(t=>t.quarter)].filter(v=>/^CY\d\dQ[1-4]$/.test(v)))].sort();
 if(!qs.includes(q))q=qs.includes(calendarQuarter())?calendarQuarter():qs.at(-1)||calendarQuarter();
 if(document.activeElement!==el('quarter'))el('quarter').innerHTML=qs.map(v=>'<option '+(q===v?'selected':'')+'>'+v+'</option>').join('');
 el('quarter').disabled=false;draw();status46(true);ready=true;last=new Date().toLocaleString();el('sync').className=source==='list'?'good':'warn';el('sync').textContent=label+(state.tools.some(t=>/^TEST-/i.test(t.id))?' · Test records':'')+' · Last read '+last;el('retry').textContent=source==='list'?'Sign in again':'Refresh'
 }catch(e){status46(false);el('sync').className='r3';el('sync').textContent=label+' · '+(last?'Stale · last read '+last:'Unavailable')+' · '+String(e.errorCode||e.message).slice(0,100);el('retry').textContent=source==='list'?'Sign in & reconnect':'Retry';console.error(e)}
 finally{busy=false}
}
el('retry').onclick=()=>refresh(true);refresh();setInterval(()=>{if(!document.hidden)refresh()},10000);window.addEventListener('focus',()=>refresh())
})();
