import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoilAutoAnalysis} from '../src/soil-auto-analysis.js';
import {normalizeSoilProfile,soilGeometrySignature} from '../src/soil.js';
const geometry=[[8,44],[8.001,44],[8.001,44.001],[8,44.001],[8,44]];
const result=(theme,value)=>normalizeSoilProfile({layer:theme,[theme]:value,description:value,geometrySignature:soilGeometrySignature(geometry),samples:2});
function fixture(){let context={ownerId:'owner',projectId:'p',fieldId:'a',geometry},profile=null;const jobs=[],applied=[],shown=[],statuses=[],layers=[];const ui=createSoilAutoAnalysis({getContext:()=>context,getProfile:()=>profile,setLayer:x=>layers.push(x),analyze:()=>new Promise(resolve=>jobs.push(resolve)),apply:x=>{profile=x;applied.push(x);},onStatus:x=>statuses.push(x),onResult:(data,theme)=>shown.push([data,theme])});return {ui,jobs,applied,shown,statuses,layers,setContext:x=>context={...context,...x},setProfile:x=>profile=x,get profile(){return profile;}};}

test('opening texture starts immediately and selecting another theme supersedes the pending result',async()=>{
 const c=fixture(),first=c.ui.request('texture'),second=c.ui.request('limestone');assert.deepEqual(c.layers,['texture','limestone']);assert.equal(c.jobs.length,2);
 c.jobs[0](result('texture','Franca'));await first;assert.equal(c.applied.length,0);
 c.jobs[1](result('limestone','Calcareo'));await second;assert.equal(c.applied.length,1);assert.equal(c.profile.cartographic.limestone,'Calcareo');
});
test('owner, field and exact perimeter changes reject stale results',async()=>{
 for(const change of [{ownerId:'other'},{fieldId:'b'},{geometry:geometry.map(([x,y])=>[x+.001,y])}]){const c=fixture(),pending=c.ui.request();c.setContext(change);c.jobs[0](result('texture','Franca'));await pending;assert.equal(c.applied.length,0);}
});
test('known current theme renders immediately, laboratory data and previously read themes survive a new analysis',async()=>{
 const c=fixture();c.setProfile({...result('texture','Franca'),labAnalysis:{note:'Analisi campione'}});await c.ui.request('texture');assert.equal(c.jobs.length,0);assert.equal(c.shown.at(-1)[0].description,'Franca');
 const pending=c.ui.request('drainage');c.jobs[0](result('drainage','Buono'));await pending;assert.equal(c.profile.cartographic.texture,'Franca');assert.equal(c.profile.cartographic.drainage,'Buono');assert.equal(c.profile.labAnalysis.note,'Analisi campione');
});
test('missing geometry, no data and close do not save invented values',async()=>{
 const c=fixture();c.setContext({geometry:null});await c.ui.request();assert.equal(c.jobs.length,0);assert.match(c.statuses.at(-1),/disegna/);
 c.setContext({geometry});const empty=c.ui.request();c.jobs[0](null);await empty;assert.equal(c.applied.length,0);
 const pending=c.ui.request();c.ui.cancel();c.jobs[1](result('texture','Franca'));await pending;assert.equal(c.applied.length,0);
});
