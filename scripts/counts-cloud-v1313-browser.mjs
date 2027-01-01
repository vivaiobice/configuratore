// Counts cloud acceptance: genuine release boot/UI and native IndexedDB.
// The Supabase SDK is the sole browser fixture; all remote traffic is blocked.
// No real contacts, accounts or email services are used.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright');
const root=resolve(process.env.COUNTS_CLOUD_BROWSER_ROOT??fileURLToPath(new URL('../',import.meta.url)));
const output=resolve(process.env.COUNTS_CLOUD_BROWSER_OUTPUT??'/tmp/counts-cloud-v1313-browser');
const {APP_CONFIG}=await import(pathToFileURL(resolve(root,'src/config.js')));
const {COUNTS_CONFIG}=await import(pathToFileURL(resolve(root,'conteggi/config.js')));
await mkdir(output,{recursive:true});
assert.equal(APP_CONFIG.version,'1.3.17','acceptance requires the final cloud release');
assert.equal(COUNTS_CONFIG.syncEnabled,true);
assert.equal(COUNTS_CONFIG.submitEnabled,true);
assert.equal(COUNTS_CONFIG.adminEnabled,true,'release must enable the authenticated administrator consultation');
const cloud=new Map(),calls=[],moduleHashes=new Map(),failureHolds=new Set(),lostAcks=new Set(),lostSubmissionAcks=new Set();
const admins=new Set(),delivered=new Map(),reports=[];
const stateFor=owner=>{if(!cloud.has(owner))cloud.set(owner,{lists:{},counts:{},operations:{},submissions:{}});return cloud.get(owner);};
const reject=(code,error,details=null,status=400)=>({status,payload:{code,error,details}});
const json=(response,status,payload)=>{response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(payload));};
function fixtureCall(request){
 const {owner,name,body,headers}=request,{action,input}=body??{};
 calls.push(structuredClone(request));
 if(!owner||headers?.Authorization!=='Bearer fixture:'+owner)return reject('AUTH_REQUIRED','Identità non disponibile',null,401);
 const state=stateFor(owner);
 if(name==='counts-api'){
  if(body.environment!==APP_CONFIG.environment)return reject('VALIDATION_ERROR','Ambiente non valido');
  if(action==='pull')return {payload:{lists:Object.values(state.lists),counts:Object.values(state.counts),submissions:Object.values(state.submissions),nextCursor:null}};
  if(action==='notice')return {payload:{acknowledged:true}};
  if(action==='mutate'){
   if(failureHolds.has(owner))return reject('SYNC_UNAVAILABLE','Sincronizzazione da riprovare',null,503);
   const prior=state.operations[input.operationId];
   if(prior){assert.deepEqual(prior.input,input,'retry must preserve the complete operation');return {payload:prior.result};}
   const map=input.kind==='list'?state.lists:state.counts,current=map[input.entityId];
   if(input.expectedRevision!==(current?.revision??0))return reject('VERSION_CONFLICT','Dati modificati su un altro dispositivo',{current},409);
   if(input.kind==='count'&&!state.lists[input.value.listId])return reject('NOT_FOUND_OR_FORBIDDEN','Elenco non disponibile',null,403);
   const {revision,localRevision,syncState,updatedAt,...clean}=input.value;
   const value={...clean,revision:input.expectedRevision+1,updatedAt:new Date().toISOString()};
   map[input.entityId]=structuredClone(value);
   const result={value};state.operations[input.operationId]={input:structuredClone(input),result};
   if(input.kind==='count'&&lostAcks.delete(owner)){failureHolds.add(owner);return reject('SYNC_UNAVAILABLE','Risposta interrotta dopo il salvataggio',null,503);}
   return {payload:result};
  }
 }
 if(name==='submit-counts'){
  assert.equal(body.environment,APP_CONFIG.environment);
  const previous=state.submissions[input.submissionId];
  if(previous){assert.deepEqual(previous.request,input,'submission retry must retain its immutable request');return {payload:previous};}
  const list=state.lists[input.snapshot.listId];assert.ok(list&&!list.deleted);
  for(const entry of input.snapshot.entries){assert.equal(entry.revision,state.counts[entry.countId].revision);assert.equal(entry.quantity,state.counts[entry.countId].quantity);}
  const result={...structuredClone(input),request:structuredClone(input),acceptedAt:new Date().toISOString(),emailState:'provider_accepted'};
  state.submissions[input.submissionId]=result;delivered.set(input.submissionId,(delivered.get(input.submissionId)??0)+1);
  if(lostSubmissionAcks.delete(owner))return reject('SYNC_UNAVAILABLE','Esito da verificare: ritenta lo stesso riepilogo',null,503);
  return {payload:result};
 }
 if(name==='counts-admin'){
  if(!admins.has(owner))return reject('ADMIN_REQUIRED','Accesso amministrativo non autorizzato',null,403);
  const rows=[...cloud].flatMap(([technicalId,state])=>Object.values(state.lists).filter(list=>!list.deleted).map(list=>({list,counts:Object.values(state.counts).filter(count=>count.listId===list.listId&&!count.deleted),owner:{technicalId,kind:'user'},submissions:Object.values(state.submissions).filter(submission=>submission.snapshot.listId===list.listId)})));
  if(action==='listUserLists')return {payload:{items:rows.filter(row=>!input.ownerKind||input.ownerKind===row.owner.kind).filter(row=>!input.listStatus||input.listStatus===row.list.status).filter(row=>input.hasSubmission===undefined||Boolean(row.submissions.length)===input.hasSubmission).map(row=>({...row.list,owner:row.owner,hasSubmission:Boolean(row.submissions.length)})),nextCursor:null}};
  if(action==='getUserList'){const row=rows.find(row=>row.list.listId===input.listId);return row?{payload:{list:row.list,counts:row.counts,owner:row.owner}}:reject('NOT_FOUND_OR_FORBIDDEN','Elenco non disponibile',null,403);}
  const submissions=rows.flatMap(row=>row.submissions.map(submission=>({...submission,owner:row.owner,listTitle:submission.snapshot.listTitle})));
  if(action==='listSubmissions')return {payload:{items:submissions,nextCursor:null}};
  if(action==='getSubmission'){const result=submissions.find(submission=>submission.submissionId===input.submissionId);return result?{payload:result}:reject('NOT_FOUND_OR_FORBIDDEN','Richiesta non disponibile',null,403);}
 }
 throw new Error('Unexpected fixture operation '+name+'/'+action);
}
const server=createServer(async(request,response)=>{
 try{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
  if(pathname==='/__counts-cloud-fixture'){let body='';for await(const chunk of request)body+=chunk;const result=fixtureCall(JSON.parse(body));json(response,result.status??200,result.payload);return;}
  const relative=pathname.endsWith('/')?pathname+'index.html':pathname,path=resolve(root,'.'+relative);
  if(!path.startsWith(root+sep))throw new Error('Outside package');
  const bytes=await readFile(path);
  if(relative.endsWith('.js'))moduleHashes.set(relative,createHash('sha256').update(bytes).digest('hex'));
  response.writeHead(200,{'Content-Type':({'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.webmanifest':'application/manifest+json'})[extname(path)]??'application/octet-stream','Cache-Control':'no-store'});
  response.end(bytes);
 }catch(error){json(response,500,{error:error.message});}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;

function sdkFixture(owner,{admin=false}={}){
 return `
export function createClient(backendUrl){
 const key='sb-'+new URL(backendUrl).hostname.split('.')[0]+'-auth-token',initial=${JSON.stringify(owner)};
 const listeners=new Set();
 const makeSession=(id,anonymous=false)=>({user:{id,is_anonymous:anonymous,email:'qa-'+id.slice(-4)+'@example.test',app_metadata:{role:id===initial&&${admin}?'admin':'user'}},access_token:'fixture:'+id,refresh_token:'fixture:'+id});
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(makeSession(initial)));
 const session=()=>JSON.parse(localStorage.getItem(key)||'null');
 const emit=(event,value)=>{if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key);for(const fn of listeners)fn(event,value);};
 const from=table=>{let row=null,single=false;const query=new Proxy({}, {get(_,method){
  if(method==='then')return (done,fail)=>{const user=session()?.user;const profile={user_id:user?.id,owner_kind:user?.is_anonymous?'guest':'user',display_name:'Browser QA',username:user?.is_anonymous?null:'qa_'+user?.id.slice(-4),first_name:'Browser',last_name:'QA',phone:'000000000'};return Promise.resolve({data:single?(table==='profiles'?{...profile,...row}:null):[],error:null}).then(done,fail);};
  return (...args)=>{if(['upsert','insert','update'].includes(method))row=args[0];if(['single','maybeSingle'].includes(method))single=true;return query;};
 }});return query;};
 const client={auth:{
  async getSession(){return {data:{session:session()},error:null};},
  async signInAnonymously(){const guest=makeSession(initial.slice(0,-4)+'9999',true);emit('SIGNED_IN',guest);return {data:{session:guest},error:null};},
  async signOut(){emit('SIGNED_OUT',null);return {error:null};},
  async setSession(value){const signed=makeSession(value.access_token.replace('fixture:',''));emit('SIGNED_IN',signed);return {data:{session:signed},error:null};},
  onAuthStateChange(fn){listeners.add(fn);return {data:{subscription:{unsubscribe(){listeners.delete(fn);}}}};}
 },from,functions:{async invoke(name,{body,headers}){
  if(name==='login-by-identifier'){const alternate=initial.slice(0,-4)+String(Number(initial.slice(-4))+500).padStart(4,'0');const id=body.identifier==='qa-'+initial.slice(-4)+'@example.test'?initial:body.identifier==='qa-'+alternate.slice(-4)+'@example.test'?alternate:null;if(!id)throw new Error('Unexpected fixture login');const signed=makeSession(id);return {data:{session:signed},error:null};}
  const response=await fetch('/__counts-cloud-fixture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner:session()?.user.id,name,body,headers})});
  const data=await response.json();return response.ok?{data,error:null}:{data:null,error:{message:data.error,context:{json:async()=>data}}};
 }},rpc(){return Promise.resolve({data:null,error:null});}};
 globalThis.__acceptanceEmitTokenRefresh=role=>{const next=session();next.user.app_metadata={...next.user.app_metadata,role};emit('TOKEN_REFRESHED',next);};
 return client;
}`;
}
let browser;
const pages=[],errors=[],unexpectedResponses=[];
async function makePage(viewport,owner,options={}){
 const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:viewport.width<600,serviceWorkers:'block'});
 const sdk=sdkFixture(owner,options);
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===base)return route.continue();
  if(url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')return route.fulfill({contentType:'application/javascript',body:sdk});
  return route.abort();
 });
 const page=await context.newPage();pages.push(page);
 page.on('pageerror',error=>errors.push({owner,message:error.message}));
 page.on('response',response=>{if(response.status()>=400&&response.url()!==base+'/__counts-cloud-fixture')unexpectedResponses.push({owner,url:response.url(),status:response.status()});});
 return {page,context,owner};
}
async function ready(page,owner){
 await page.waitForFunction(()=>document.querySelector('#quantity-display')||document.querySelector('.archive-intro')||document.querySelector('#admin-filter')||document.querySelector('#counts-main .card'),null,{timeout:20000});
 await page.evaluate(async({owner,backend,environment})=>{
  const {createCountsStore}=await import('/conteggi/store.js');
  globalThis.__acceptanceStore=createCountsStore();
  globalThis.__acceptanceScope={owner,backend,environment};
  await document.fonts.ready;
 },{owner,backend:APP_CONFIG.supabaseUrl,environment:APP_CONFIG.environment});
}
const local=page=>page.evaluate(()=>__acceptanceStore.read(__acceptanceScope));
async function waitServer(predicate){const end=Date.now()+15000;while(!predicate()&&Date.now()<end)await new Promise(done=>setTimeout(done,50));assert.ok(predicate(),'fixture condition completed');}
const waitLocal=(page,predicate,args)=>page.waitForFunction(async({predicate,args})=>{const state=await __acceptanceStore.read(__acceptanceScope);return Function('state','args','return ('+predicate+')(state,args)')(state,args);},{predicate:predicate.toString(),args},{timeout:15000});
async function tap(page,locator){await locator[page.viewportSize().width<600?'tap':'click']();}
async function action(page,name,{countId}={}){
 let locator=page.locator('[data-action="'+name+'"]'+(countId?'[data-count-id="'+countId+'"]':'')).first();
 if(!await locator.isVisible()){
  const group=locator.locator('xpath=ancestor::details[1]');
  if(await group.count())await tap(page,group.locator('summary').first());
 }
 await tap(page,locator);
}
async function capture(page,name){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+': no horizontal overflow');
 if(await page.locator('#quantity-display').count())for(const control of ['increment','decrement','confirm-count']){
  const rect=await page.locator('[data-action="'+control+'"]').boundingBox();
  assert.ok(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=page.viewportSize().width&&rect.y+rect.height<=page.viewportSize().height,name+': '+control+' is visible inside the viewport');
 }
 await page.screenshot({path:resolve(output,name+'.png'),fullPage:true});
}
const route=query=>base+'/conteggi/?integrationVersion=1&'+new URLSearchParams(query);
async function editQuantity(page,countId,quantity){
 await action(page,'open-count',{countId});
 await page.locator('#reading-details [name="quantity"]').fill(String(quantity));
 await action(page,'save-details');
 await page.locator('#reading-details').waitFor({state:'detached'});
 await waitLocal(page,(state,{countId,quantity})=>state.counts[countId]?.quantity===quantity,{countId,quantity});
}
async function assertNoRequest(owner){assert.equal(calls.filter(call=>call.owner===owner&&call.name==='submit-counts').length,0,'sync must not transmit a request');assert.equal(Object.keys(stateFor(owner).submissions).length,0);}
const viewports=[['desktop',{width:1365,height:960}],['mobile',{width:390,height:844}]];
try{
 const executablePath=process.env.COUNTS_CHROMIUM_PATH;
 browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const [index,[view,viewport]]of viewports.entries()){
  if(process.env.COUNTS_CLOUD_BROWSER_VIEW&&process.env.COUNTS_CLOUD_BROWSER_VIEW!==view)continue;
  const owner='00000000-0000-4000-8000-'+String(13130+index).padStart(12,'0'),report={view,viewport,release:APP_CONFIG.version,status:'running',stages:[]};reports.push(report);
  const device=await makePage(viewport,owner),{page,context}=device;
  let stage='save-without-field';
  try{
   await page.goto(base+'/conteggi/',{waitUntil:'domcontentloaded'});await ready(page,owner);
   assert.equal(await page.locator('#quantity-display').textContent(),'0');
   await page.locator('.reading-title [name="title"]').fill('Rimesse senza campo '+view);
   for(let quantity=1;quantity<=7;quantity++){await action(page,'increment');await waitLocal(page,(state,quantity)=>state.reading.quantity===quantity,quantity);}
   assert.equal((await local(page)).reading.field,null);
   await capture(page,view+'-counter-without-field');
   await action(page,'confirm-count');
   await page.locator('.count-row').first().waitFor({state:'attached'});
   await waitLocal(page,state=>Object.keys(state.counts).length===1&&Object.values(state.counts)[0].syncState==='synced');
   const first=Object.values((await local(page)).counts)[0];
   assert.equal(first.field,null);assert.equal(stateFor(owner).counts[first.countId].quantity,7);
   assert.equal(calls.filter(call=>call.owner===owner&&call.body?.action==='notice').length,0,'registered profile requires no manual sync consent');
   await assertNoRequest(owner);await capture(page,view+'-saved-profile');
   report.stages.push(stage);

   stage='new-device-restores-cloud';
   const second=await makePage(viewport,owner);
   await second.page.goto(route({view:'lists'}));await ready(second.page,owner);
   await second.page.locator('[data-count-id="'+first.countId+'"]').waitFor({state:'attached'});
   await waitLocal(second.page,(state,countId)=>state.counts[countId]?.quantity===7,first.countId);
   assert.equal(Object.values((await local(second.page)).counts).length,1);
   await capture(second.page,view+'-restored-on-new-device');report.stages.push(stage);

   stage='offline-queue-reconnect-no-duplicates';
   await context.setOffline(true);await action(page,'add-count');
   await page.locator('#quantity-display').waitFor({state:'visible'});
   await page.locator('.reading-title [name="title"]').fill('Offline '+view);
   for(let quantity=1;quantity<=3;quantity++){await action(page,'increment');await waitLocal(page,(state,quantity)=>state.reading.quantity===quantity,quantity);}
   await action(page,'confirm-count');await page.locator('.count-row').nth(1).waitFor({state:'attached'});
   await waitLocal(page,state=>Object.keys(state.counts).length===2&&state.outbox.length>0);
   const offline=Object.values((await local(page)).counts).find(count=>count.countId!==first.countId);
   assert.equal(Object.keys(stateFor(owner).counts).length,1);
   await context.setOffline(false);await action(page,'sync');
   await waitLocal(page,state=>state.outbox.length===0&&Object.values(state.counts).every(count=>count.syncState==='synced'));
   await action(page,'sync');await action(page,'sync');
   assert.equal(Object.keys(stateFor(owner).counts).length,2);
   assert.equal(stateFor(owner).counts[offline.countId].quantity,3);
   await assertNoRequest(owner);report.stages.push(stage);

   stage='revision-conflict-retains-proposal';
   await context.setOffline(true);await editQuantity(page,first.countId,10);
   await editQuantity(second.page,first.countId,12);
   await waitLocal(second.page,(state,countId)=>state.counts[countId].quantity===12&&state.counts[countId].syncState==='synced',first.countId);
   await context.setOffline(false);await action(page,'sync');
   await waitLocal(page,(state,countId)=>Boolean(state.counts[countId].conflict),first.countId);
   const conflict=(await local(page)).counts[first.countId];
   assert.equal(conflict.quantity,10);assert.equal(conflict.conflict.remote.quantity,12);
   const panel=page.locator('.conflict-panel').first();if(!await panel.isVisible())await tap(page,panel.locator('xpath=ancestor::details[1]').locator('summary').first());
   assert.match(await panel.textContent(),/10/);assert.match(await panel.textContent(),/12/);
   await capture(page,view+'-retained-conflict');
   await action(page,'use-local');await action(page,'sync');
   await waitLocal(page,(state,countId)=>!state.counts[countId].conflict&&state.counts[countId].syncState==='synced',first.countId);
   assert.equal(stateFor(owner).counts[first.countId].quantity,10);report.stages.push(stage);

   stage='retry-lost-ack-is-idempotent';
   lostAcks.add(owner);await action(page,'open-count',{countId:first.countId});
   await page.locator('#reading-details [name="quantity"]').fill('15');
   await waitServer(()=>stateFor(owner).counts[first.countId].quantity===15);
   await waitLocal(page,(state,countId)=>state.counts[countId].quantity===15&&state.counts[countId].syncState==='error',first.countId);
   const pending=(await local(page)).outbox.find(operation=>operation.entityId===first.countId&&operation.value.quantity===15);assert.ok(pending);
   const operationCount=Object.keys(stateFor(owner).operations).length;
   assert.equal(stateFor(owner).counts[first.countId].quantity,15);
   await action(page,'close-modal');failureHolds.delete(owner);await action(page,'sync');
   await waitLocal(page,state=>state.outbox.length===0);
   await waitServer(()=>calls.filter(call=>call.owner===owner&&call.body?.input?.operationId===pending.operationId).length>=2);
   assert.equal(Object.keys(stateFor(owner).operations).length,operationCount,'retry does not apply an operation twice');
   assert.ok(calls.filter(call=>call.owner===owner&&call.body?.input?.operationId===pending.operationId).length>=2,'the same operation is retried: '+pending.operationId);
   await assertNoRequest(owner);report.stages.push(stage);
   await second.context.close();

   stage='voluntary-submit-review-confirm-and-retry';
   await action(page,'review');
   await page.locator('#submission-form').waitFor({state:'visible'});
   for(const [name,value]of Object.entries({firstName:'Browser',lastName:'QA',phone:'000000000',email:'no-delivery@example.test',message:'Acceptance fixture only'}))await page.locator('#submission-form [name="'+name+'"]').fill(value);
   await action(page,'freeze-review');await page.locator('[data-action="send"]').waitFor({state:'visible'});
   assert.match(await page.locator('.counts-modal').textContent(),/conferma/);
   await assertNoRequest(owner);
   const draft=(await local(page)).submissionDrafts[first.listId];
   assert.ok(draft.review);lostSubmissionAcks.add(owner);
   await action(page,'send');
   await waitLocal(page,(state,listId)=>state.submissionDrafts[listId]?.attemptState==='uncertain',first.listId);
   await page.waitForFunction(()=>/Esito da verificare/i.test(document.querySelector('#counts-status')?.textContent));
   await page.locator('[data-action="send"]').waitFor({state:'visible'});
   assert.equal(Object.keys(stateFor(owner).submissions).length,1);
   await capture(page,view+'-submission-uncertain-retry');
   await page.reload();await ready(page,owner);await action(page,'review');
   await page.locator('[data-action="send"]').waitFor({state:'visible'});
   await action(page,'send');
   await waitServer(()=>calls.filter(call=>call.owner===owner&&call.name==='submit-counts').length>=2);
   await page.locator('.counts-modal').waitFor({state:'detached'});
   await page.locator('.submission-record').waitFor({state:'attached'});
   await waitLocal(page,state=>Object.keys(state.submissions).length===1);
   assert.equal(Object.keys(stateFor(owner).submissions).length,1);
   assert.equal(delivered.get(draft.review.submissionId),1);
   const transmissions=calls.filter(call=>call.owner===owner&&call.name==='submit-counts');
   assert.equal(transmissions.length,2);assert.deepEqual(transmissions[0].body.input,transmissions[1].body.input);
   assert.equal(transmissions[0].body.input.snapshot.entries.length,2);
   assert.match(await page.locator('.submission-record').textContent(),/email accettata dal servizio di invio/);
   await capture(page,view+'-voluntary-submission');report.stages.push(stage);

   stage='identity-change-isolates-device-storage';
   await tap(page,page.locator('#profile-trigger'));await tap(page,page.locator('#profile-menu').getByRole('button',{name:'Esci',exact:true}));
   await page.waitForFunction(()=>document.querySelector('#profile-trigger')?.textContent==='Login');
   await page.locator('#quantity-display').waitFor({state:'visible'});
   assert.equal(await page.locator('#quantity-display').textContent(),'0');assert.equal(await page.locator('.count-row').count(),0);
   await tap(page,page.locator('#profile-trigger'));
   const alternate=owner.slice(0,-4)+String(Number(owner.slice(-4))+500).padStart(4,'0');
   await page.locator('.profile-login [name="identifier"]').fill('qa-'+alternate.slice(-4)+'@example.test');
   await page.locator('.profile-login [name="password"]').fill('fixture-password');
   await tap(page,page.locator('[data-auth-action="login"]'));
   await page.waitForFunction(alternate=>document.querySelector('#profile-trigger')?.textContent==='qa_'+alternate.slice(-4),alternate);
   await page.locator('#quantity-display').waitFor({state:'visible'});
   assert.equal(await page.locator('#quantity-display').textContent(),'0');assert.equal(await page.locator('.count-row').count(),0);
   await page.locator('.reading-title [name="title"]').fill('Appunti secondo account '+view);
   await action(page,'increment');await page.waitForFunction(()=>document.querySelector('#quantity-display')?.textContent==='1');
   await action(page,'confirm-count');
   await waitServer(()=>Object.keys(stateFor(alternate).counts).length===1);
   assert.equal(await page.locator('.count-row').count(),1);
   assert.equal(await page.locator('.count-row h4').textContent(),'Appunti secondo account '+view);
   assert.equal(Object.keys(stateFor(owner).counts).length,2,'another account does not receive these changes');
   await tap(page,page.locator('#profile-trigger'));await tap(page,page.locator('#profile-menu').getByRole('button',{name:'Esci',exact:true}));
   await page.waitForFunction(()=>document.querySelector('#profile-trigger')?.textContent==='Login');
   await tap(page,page.locator('#profile-trigger'));
   await page.locator('.profile-login [name="identifier"]').fill('qa-'+owner.slice(-4)+'@example.test');
   await page.locator('.profile-login [name="password"]').fill('fixture-password');
   await tap(page,page.locator('[data-auth-action="login"]'));
   await page.waitForFunction(owner=>document.querySelector('#profile-trigger')?.textContent==='qa_'+owner.slice(-4),owner);
   await page.locator('.count-row').nth(1).waitFor({state:'attached'});
   assert.equal(await page.locator('.count-row').count(),2);
   assert.equal(await page.locator('.count-row h4').filter({hasText:'Appunti secondo account'}).count(),0);
   await capture(page,view+'-restored-after-account-switch');report.stages.push(stage);

   stage='ordinary-account-cannot-consult-admin';
   await page.goto(route({view:'admin'}));await ready(page,owner);
   if(await page.locator('#admin-filter').count()){
    await action(page,'admin-notes');await page.waitForFunction(()=>/non autorizzato/i.test(document.querySelector('#counts-status')?.textContent));
    assert.equal(await page.locator('#admin-results .count-row').count(),0);
   }else {assert.match(await page.locator('#counts-main').textContent(),/non autorizzato|riservat/i);assert.equal(await page.locator('#admin-results .count-row').count(),0);}
   const direct=await page.evaluate(async({environment})=>{
    const {createCountsTransport}=await import('/src/counts-client.js');
    const sdk=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    const client=sdk.createClient('https://lnclwslcjufwdbmsxljf.supabase.co');
    const transport=createCountsTransport({client,environment});
    try{await transport.admin('listUserLists',{},__acceptanceScope);return 'ALLOWED';}catch(error){return error.code;}
   },{environment:APP_CONFIG.environment});
   assert.equal(direct,'ADMIN_REQUIRED');report.stages.push(stage);
   await context.close();

   stage='authorized-admin-consults-notes-and-requests';
   const adminOwner='00000000-0000-4000-8000-'+String(13900+index).padStart(12,'0');admins.add(adminOwner);
   const administrator=await makePage(viewport,adminOwner,{admin:true});
   await administrator.page.goto(base+'/conteggi/');await ready(administrator.page,adminOwner);
   await tap(administrator.page,administrator.page.locator('#profile-trigger'));
   const adminLink=administrator.page.locator('#profile-menu').getByRole('menuitem',{name:'Amministrazione'});
   assert.equal(await adminLink.isVisible(),true);await tap(administrator.page,adminLink);
   await administrator.page.locator('#admin-filter').waitFor({state:'visible'});
   await ready(administrator.page,adminOwner);
   await action(administrator.page,'admin-notes');
   await administrator.page.locator('#admin-results [data-action="admin-open-list"][data-id="'+first.listId+'"]').waitFor({state:'visible'});
   await tap(administrator.page,administrator.page.locator('#admin-results [data-action="admin-open-list"][data-id="'+first.listId+'"]'));
   assert.match(await administrator.page.locator('.counts-modal').textContent(),/Rimesse senza campo/);
   assert.match(await administrator.page.locator('.counts-modal').textContent(),/15/);
   await action(administrator.page,'close-modal');
   await administrator.page.locator('.counts-modal').waitFor({state:'detached'});
   await action(administrator.page,'admin-submissions');
   const submittedRequest=administrator.page.locator('#admin-results [data-action="admin-open-submission"][data-id="'+draft.review.submissionId+'"]');
   await submittedRequest.waitFor({state:'visible'});await tap(administrator.page,submittedRequest);
   assert.match(await administrator.page.locator('#dialog-title').textContent(),/volontariamente/);
   assert.match(await administrator.page.locator('.counts-modal').textContent(),/no-delivery@example.test/);
   assert.ok((await administrator.page.locator('.counts-modal').textContent()).includes('Rimesse senza campo '+view));
   assert.match(await administrator.page.locator('.counts-modal').textContent(),/email accettata dal servizio di invio/);
   await capture(administrator.page,view+'-authorized-admin-request');
   const retainedDraft=(await local(administrator.page)).reading;
   admins.delete(adminOwner);
   await administrator.page.evaluate(()=>__acceptanceEmitTokenRefresh('user'));
   await administrator.page.locator('.counts-modal').waitFor({state:'detached'});
   await administrator.page.locator('#admin-filter').waitFor({state:'detached'});
   assert.match(await administrator.page.locator('#counts-main').textContent(),/non autorizzato/i);
   assert.equal(await administrator.page.locator('#admin-results .count-row').count(),0);
   assert.equal(await administrator.page.locator('#profile-menu a[role="menuitem"]').count(),0);
   assert.deepEqual((await local(administrator.page)).reading,retainedDraft,'same-owner token role refresh preserves the unfinished draft');
   report.securityChecks=['same-owner TOKEN_REFRESHED removes revoked Admin data and controls while preserving the draft'];
   await capture(administrator.page,view+'-admin-role-revoked');
   await administrator.context.close();report.stages.push(stage);
   report.status='passed';console.log(view+': '+report.stages.join(', ')+' passed');
  }catch(error){report.status='failed';report.failedStage=stage;report.error=error.stack;await page.screenshot({path:resolve(output,view+'-failure.png'),fullPage:true}).catch(()=>{});throw error;}
 }
 assert.deepEqual(errors,[],'application has no uncaught browser errors');
 assert.deepEqual(unexpectedResponses,[],'application has no missing modules or assets');
 for(const [path,hash]of moduleHashes){const bytes=await readFile(resolve(root,'.'+path));assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,'served production module is unchanged: '+path);}
}finally{
 await writeFile(resolve(output,'report.json'),JSON.stringify({release:APP_CONFIG.version,testBoundary:{ui:'Production boot and modules',storage:'Native browser IndexedDB',cloud:'Local Supabase SDK fixture',liveBackendVerified:false,realEmailSent:false},reports,errors,unexpectedResponses,calls,fixtureDeliveries:Object.fromEntries(delivered),productionModuleHashes:Object.fromEntries(moduleHashes)},null,2));
 await browser?.close();await new Promise(done=>server.close(done));
}

