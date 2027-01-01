import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {IDBFactory,scope} from './counts-support.mjs';
import {createCountsStore} from '../conteggi/store.js';
import {createCountsGateway} from '../src/counts-client.js';
import {mountCountsUI} from '../conteggi/ui.js';

async function screen(t,{isAdmin=true}={}){
 const {document,window}=parseHTML('<html><body><main id="counts-main"></main><p id="counts-status"></p></body></html>');
 const store=createCountsStore({indexedDB:new IDBFactory()}),gateway=createCountsGateway({store,scope:scope(),channel:false,canSyncWithoutNotice:async()=>true,transport:{request:async()=>({lists:[],counts:[],submissions:[]})}});
 const listId=crypto.randomUUID(),submissionId=crypto.randomUUID(),calls=[],owner={kind:'user',technicalId:'owner-123'};
 const list={listId,title:'Appunti nel profilo',status:'open'},count={countId:crypto.randomUUID(),listId,category:'plants',title:'Barbera',quantity:7,notes:'Senza campo',field:null};
 const submission={submissionId,listTitle:'Richiesta volontaria',owner,emailState:'provider_accepted',snapshot:{listId,listTitle:'Richiesta volontaria',entries:[count]},contact:{firstName:'Mario',lastName:'Rossi',email:'mario@example.com'},message:'Richiedo informazioni'};
 const admin={
  async listUserLists(input){calls.push(['notes',input]);return {items:[{...list,owner,hasSubmission:false}],nextCursor:null};},
  async getUserList(id){calls.push(['list',id]);return {list,counts:[count],owner};},
  async listSubmissions(input){calls.push(['submissions',input]);return {items:[submission],nextCursor:null};},
  async getSubmission(id){calls.push(['submission',id]);return submission;}
 };
 let state={isAdmin};const ui=mountCountsUI({document,window,gateway,admin,authService:{getState:()=>state},route:{view:'admin'},config:{adminEnabled:true,syncEnabled:true}});
 await ui.ready;t.after(async()=>{await ui.destroy();await gateway.destroy();});
 const click=async action=>{const button=document.querySelector(`[data-action="${action}"]`);assert.ok(button,action);button.click();await ui.whenIdle();};
 return {document,gateway,ui,calls,click,setAdmin(value){state={isAdmin:value};}};
}

test('direct admin routes hide privileged controls from an unprivileged profile',async t=>{
 const f=await screen(t,{isAdmin:false});
 assert.equal(Boolean(f.document.querySelector('#admin-filter')),false);
 assert.match(f.document.querySelector('#counts-main').textContent,/non autorizzato/i);
 assert.deepEqual(f.calls,[]);
});

test('admin filters and results survive background synchronization and page refresh',async t=>{
 const f=await screen(t);f.document.querySelector('[name="from"]').value='2026-11-01';
 await f.click('admin-notes');assert.match(f.document.querySelector('#admin-results').textContent,/Appunti nel profilo/);
 await f.gateway.refresh();await f.ui.whenIdle();
 assert.equal(f.document.querySelector('[name="from"]').value,'2026-11-01');
 assert.match(f.document.querySelector('#admin-results').textContent,/Appunti nel profilo/);
 await f.ui.refresh();await f.ui.whenIdle();
 assert.match(f.document.querySelector('#admin-results').textContent,/Appunti nel profilo/);
 assert.deepEqual(f.calls,[['notes',{from:'2026-11-01'}]]);
});

test('authorized admin separates profile notes and voluntary requests with working details',async t=>{
 const f=await screen(t);await f.click('admin-notes');await f.click('admin-open-list');
 assert.match(f.document.querySelector('[role="dialog"]').textContent,/Appunti sincronizzati.*Barbera.*7.*Senza campo/s);
 await f.click('close-modal');await f.click('admin-submissions');
 assert.match(f.document.querySelector('#admin-results').textContent,/Richiesta volontaria/);
 await f.click('admin-open-submission');
 assert.match(f.document.querySelector('[role="dialog"]').textContent,/Richiesta trasmessa volontariamente.*Mario Rossi.*Richiedo informazioni/s);
 assert.deepEqual(f.calls.map(([action])=>action),['notes','list','submissions','submission']);
});

test('admin actions recheck the current profile before using a visible stale control',async t=>{
 const f=await screen(t);f.setAdmin(false);await f.click('admin-notes');
 assert.deepEqual(f.calls,[]);assert.match(f.document.querySelector('#counts-status').textContent,/non autorizzato/i);
 await f.ui.refresh();await f.ui.whenIdle();assert.equal(Boolean(f.document.querySelector('#admin-filter')),false);
});

test('revoking administration removes displayed notes even while a filter input is focused',async t=>{
 const f=await screen(t);await f.click('admin-notes');await f.click('admin-open-list');
 const input=f.document.querySelector('[name="from"]');Object.defineProperty(f.document,'activeElement',{get:()=>input,configurable:true});
 f.setAdmin(false);await f.ui.refresh();await f.ui.whenIdle();
 assert.equal(Boolean(f.document.querySelector('#admin-filter')),false);
 assert.equal(Boolean(f.document.querySelector('[role="dialog"]')),false);
 assert.doesNotMatch(f.document.querySelector('#counts-main').textContent,/Appunti nel profilo/);
 assert.match(f.document.querySelector('#counts-main').textContent,/non autorizzato/i);
});
