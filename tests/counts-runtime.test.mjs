import test from 'node:test';import assert from 'node:assert/strict';import {IDBFactory} from './counts-support.mjs';
import {createCountsRuntime} from '../conteggi/runtime.js';
import {parseHTML} from 'linkedom';
import {mountCountsUI} from '../conteggi/ui.js';
const turn=()=>new Promise(resolve=>setImmediate(resolve));
async function until(predicate){for(let i=0;i<50&&!predicate();i++)await turn();assert.equal(Boolean(predicate()),true);}
test('guest appunti require an explicit handoff before login; registering keeps the same owner',async t=>{
 const previousDB=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();let hook,checkpoints=0;
 const session={user:{id:'00000000-0000-4000-8000-000000000010',is_anonymous:true}};
 const client={auth:{getSession:async()=>({data:{session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
 const runtime=await createCountsRuntime({config:{environment:'TEST',backendUrl:'https://backend.example',syncEnabled:false,guestTransferEnabled:true},client,backendFactory:()=>({getProfile:async()=>null}),authFactory:options=>{hook=options.beforeIdentityChange;return {refresh:async()=>{}};},beforeIdentityChange:async()=>{checkpoints++;}});
 t.after(async()=>{await runtime.destroy();globalThis.indexedDB=previousDB;});
 await runtime.gateway.createList({title:'Appunti ospite'});
 await assert.rejects(hook({action:'login',transferCounts:false}),/trasferire/i);
 assert.equal(checkpoints,0);assert.equal((await runtime.gateway.listLists()).items.length,1);
 await hook({action:'register'});await hook({action:'login',transferCounts:true});assert.equal(checkpoints,2);
});
test('token refresh preserves the active tool; external account change isolates it even if old checkpoint fails',async t=>{
 globalThis.indexedDB=new IDBFactory();let current={user:{id:'00000000-0000-4000-8000-000000000010',is_anonymous:true}},callback,checkpoints=0,failCheckpoint=false;
 const client={auth:{getSession:async()=>({data:{session:current}}),onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){}}}};}}};const runtime=await createCountsRuntime({config:{environment:'TEST',backendUrl:'https://backend.example',syncEnabled:false},client,backendFactory:()=>({getProfile:async()=>null}),authFactory:()=>({refresh:async()=>{}}),beforeIdentityChange:async()=>{checkpoints++;if(failCheckpoint)throw new Error('Storage failure');}});
 t.after(()=>runtime.destroy());await runtime.gateway.createList({title:'Guest only'});callback('TOKEN_REFRESHED',current);await new Promise(r=>setTimeout(r,20));assert.equal(checkpoints,0);assert.equal((await runtime.gateway.listLists()).items.length,1);
 failCheckpoint=true;current={user:{id:'00000000-0000-4000-8000-000000000011',is_anonymous:false}};callback('SIGNED_IN',current);await new Promise(r=>setTimeout(r,20));assert.equal(runtime.gateway.getScope().owner,current.user.id);assert.equal((await runtime.gateway.listLists()).items.length,0);await runtime.destroy();delete globalThis.indexedDB;
});

test('same-owner token refresh revokes real Auth administration and clears Admin results without resetting the owner or draft',async t=>{
 const previousDB=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();let callback,inAuthCallback=false,checkpoints=0,profileReads=0;
 const owner='00000000-0000-4000-8000-000000000010',listId=crypto.randomUUID();
 let current={access_token:'admin-token',user:{id:owner,is_anonymous:false,app_metadata:{role:'admin'}}};
 const client={auth:{getSession:async()=>{assert.equal(inAuthCallback,false,'Auth SDK reads must run after its callback returns');return {data:{session:current}};},onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){}}}};}},functions:{invoke:async(name,{body})=>({data:name==='counts-admin'?{items:[{listId,title:'Privileged profile notes',owner:{kind:'user',technicalId:owner},hasSubmission:false}],nextCursor:null}:{lists:[],counts:[],submissions:[]}})}};
 const config={environment:'TEST',backendUrl:'https://backend.example',syncEnabled:true,adminEnabled:true};
 const runtime=await createCountsRuntime({config,client,backendFactory:()=>({getProfile:async()=>{assert.equal(inAuthCallback,false);profileReads++;return {display_name:'Admin profile'};}}),beforeIdentityChange:async()=>{checkpoints++;}});
 let ui,refreshWork=Promise.resolve();const detach=runtime.auth.subscribe(()=>{if(ui)refreshWork=ui.refresh();});
 t.after(async()=>{detach();await refreshWork;await ui?.destroy();await runtime.destroy();globalThis.indexedDB=previousDB;});
 const reading=await runtime.gateway.startReading({title:'Unfinished local reading'});await runtime.gateway.changeReadingQuantity(reading.countId,'increment');
 const before=await runtime.gateway.getReading(),epoch=runtime.gateway.getEpoch();
 const {document,window}=parseHTML('<html><body><main id="counts-main"></main><p id="counts-status"></p></body></html>');
 ui=mountCountsUI({document,window,gateway:runtime.gateway,authService:runtime.auth,admin:runtime.admin,config,route:{view:'admin'}});await ui.ready;
 document.querySelector('[data-action="admin-notes"]').click();await ui.whenIdle();assert.match(document.querySelector('#admin-results').textContent,/Privileged profile notes/);
 current={...current,access_token:'user-token',user:{...current.user,app_metadata:{role:'user'}}};
 inAuthCallback=true;try{assert.equal(callback('TOKEN_REFRESHED',current),undefined);}finally{inAuthCallback=false;}
 await until(()=>runtime.auth.getState().isAdmin===false);await refreshWork;await ui.whenIdle();
 assert.equal(Boolean(document.querySelector('#admin-filter')),false);assert.doesNotMatch(document.querySelector('#counts-main').textContent,/Privileged profile notes/);
 assert.equal(runtime.gateway.getScope().owner,owner);assert.equal(runtime.gateway.getEpoch(),epoch);assert.deepEqual(await runtime.gateway.getReading(),before);assert.equal(checkpoints,0);assert.equal(profileReads,2);
});

test('a token refresh during an owner handoff uses the latest role and does not cancel the handoff',async t=>{
 const previousDB=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();let callback,release,checkpointStarted;const held=new Promise(resolve=>release=resolve),started=new Promise(resolve=>checkpointStarted=resolve);
 const ownerA='00000000-0000-4000-8000-000000000010',ownerB='00000000-0000-4000-8000-000000000011';
 let current={user:{id:ownerA,is_anonymous:false,app_metadata:{role:'user'}}},checkpoints=0;
 const client={auth:{getSession:async()=>({data:{session:current}}),onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){}}}};}}};
 const runtime=await createCountsRuntime({config:{environment:'TEST',backendUrl:'https://backend.example',syncEnabled:false},client,backendFactory:()=>({getProfile:async()=>null}),beforeIdentityChange:async()=>{checkpoints++;checkpointStarted();await held;}});
 t.after(async()=>{release();await runtime.destroy();globalThis.indexedDB=previousDB;});
 await runtime.gateway.createList({title:'Only A'});
 current={user:{id:ownerB,is_anonymous:false,app_metadata:{role:'admin'}}};callback('SIGNED_IN',current);await started;
 current={user:{id:ownerB,is_anonymous:false,app_metadata:{role:'user'}}};callback('TOKEN_REFRESHED',current);release();
 await until(()=>{try{return runtime.gateway.getScope().owner===ownerB&&runtime.auth.getState().user?.id===ownerB;}catch{return false;}});await turn();
 assert.equal(runtime.auth.getState().isAdmin,false);assert.equal(checkpoints,1);assert.equal((await runtime.gateway.listLists()).items.length,0);
});
