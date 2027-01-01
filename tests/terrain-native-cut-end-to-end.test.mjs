import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createTerrainModel} from '../src/terrain-model.js?v=1.3.15';
import {fromUTM} from '../src/coordinate-system.js?v=1.3.15';
import {createInitialState} from '../src/state.js';
import {ensureProjectFields} from '../src/fields.js';
import {createTerrainController} from '../src/terrain-controller.js';
import {runTerrainProposal} from '../src/terrain-worker-client.js';
import {readTerrainEnvelope} from '../src/terrain-replay.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {loadDraft} from '../src/storage.js';
import {createNativeAppHarness} from './helpers/terrain-native-app-harness.mjs';

const clone=value=>structuredClone(value);
const geo=points=>points.map(([x,y])=>fromUTM([500000+x,5000000+y],32632));

test('native five-metre crease reaches actual worker preview, checkpoint and independent reload within bounded computation and independent verification allowances',async t=>{
 const model=createTerrainModel({acquiredAt:'2026-11-06T00:00:00.000Z',grid:{width:15,height:37,origin:[499965,5000115],step:[5,-5],values:Array.from({length:555},(_,i)=>{
  const x=-35+(i%15)*5,y=115-Math.floor(i/15)*5;return .2*y+.05*x+.35*Math.max(x,0);
 })}});
 const geometry=geo([[-30,7.5],[0,0],[30,-60],[30,40],[0,100],[-30,107.5],[-30,7.5]]);
 const seed=createInitialState(),field={...seed.project.fields[0],id:'native-crease',geometry,exclusions:[],terrain:null,rowSpacingM:3,plantSpacingM:1,postSpacingM:6,headlandWidthM:0,orientationDeg:0,orientationLocked:true,rowCurvePoints:[],rowPortions:[{id:'source',geometry:[geometry],mode:'inherited',orientationDeg:0}]};
 const state={...seed,project:ensureProjectFields({...seed.project,...field,localProjectId:'synthetic-native-crease',activeFieldId:field.id,fields:[field]})};
 const memory=new Map();let writes=0;const storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>{writes++;memory.set(key,value);}};
 const observations={messages:[],budgets:[],requests:[]};
 const previous=globalThis.self;globalThis.self={postMessage(){}};
 let handler;
 try{await import('../src/terrain-worker.js?five-metre-actual-end-to-end');handler=self.onmessage;}
 finally{if(previous===undefined)delete globalThis.self;else globalThis.self=previous;}
 class ActualWorker{
  constructor(){this.terminated=false;}
  postMessage(request){const owned=clone(request);observations.requests.push(owned);setImmediate(()=>{
   if(this.terminated)return;
   const prior=globalThis.self;globalThis.self={postMessage:value=>{const message=clone(value);observations.messages.push(message);this.onmessage?.({data:message});}};
   try{handler({data:owned});}catch(error){this.onerror?.(error);}
   finally{if(prior===undefined)delete globalThis.self;else globalThis.self=prior;}
  });}
  terminate(){this.terminated=true;}
 }
 const {document}=parseHTML('<section id="terrain-card"></section>');
 const app=createNativeAppHarness({state,storage,ownerId:'native-crease-owner',portionId:'source',reconcilePortionSelection:true});
 const controller=createTerrainController({document,getProject:()=>app.state.project,getContext:app.getContext,getPortionId:()=>app.portionId,getResult:()=>app.state.project.terrain?.applied?.result,
  loadTerrain:async()=>model,summarize:async()=>({valid:true}),covers:async()=>true,
  runProposal:(options,control)=>runTerrainProposal(options,{...control,WorkerImpl:ActualWorker}),
  onBudgetUsage:value=>observations.budgets.push(value),getCheckpointSnapshot:app.getCheckpointSnapshot,onProposalChange:app.onProposalChange,applyProposal:app.applyProposal});
 app.bindController(controller);
 try{
  const original=JSON.stringify(app.state);await controller.refresh();await controller.propose({kind:'adapt'});
  assert.equal(controller.getState().lastProposalOutcome?.status,'review-required');
  assert.equal(JSON.stringify(app.state),original,'rejected whole-field adaptation preserves exact saved drawing');
  assert.equal(writes,0);assert.equal(controller.getState().canSuggestCut,true,'real current convergence diagnostics enable the actual cut action');
  const target=controller.getState();await controller.suggestCut({portionId:target.portionId,contextKey:target.contextKey});
  const proposal=controller.getState().proposal;
  const reply=observations.messages.findLast(message=>message.type==='result'&&message.proposal?.kind==='cut');
  t.diagnostic(JSON.stringify({fixture:'synthetic native five-metre crease, not Cascina Elena',worker:reply?.usage,outcome:reply?.proposal?.status,budgets:observations.budgets}));
  assert.equal(proposal?.ok,true,JSON.stringify(controller.getState().lastProposalOutcome));
  assert.equal(JSON.stringify(app.state),original,'actual ready preview still does not change the saved drawing');assert.equal(writes,0);
  assert.ok(reply.usage.nodeCount<=500000&&reply.usage.elapsedMs<60000);
  const preview=observations.budgets.findLast(value=>value.phase==='parent-preview');
  assert.ok(preview.nodeCount>=reply.usage.nodeCount&&preview.nodeCount-reply.usage.nodeCount<=200000,'independent parent verification carries worker work and stays within its separate bounded allowance');
  assert.ok(reply.usage.elapsedMs+preview.elapsedMs<60000,'parent verification receives only the worker remaining time');
  assert.equal(proposal.cutOperation.afterPortionIds.length,2);
  assert.ok(proposal.result.coverage.servedAreaM2>5855);
  assert.ok(proposal.terrain.applied.portionResults.every(portion=>portion.design.axes.length>=2&&portion.validation.automaticSpacing&&portion.validation.minimumSpacingLowerM>=2.8&&portion.validation.maximumSpacingUpperM<=3.2&&portion.validation.maxElevationDeviationM<=.001),'both applied children contain complete certified multi-row families');
  assert.equal(await controller.apply(),true,'actual app checkpoint applies the verified complete cut');
  assert.equal(writes,1);assert.equal(controller.getState().proposal,null);
  assert.equal(app.state.project.terrain.history.entries.filter(entry=>entry.kind==='cut').length,1);
  // The actual app boot restores the active-field editor facade after the
  // transport intentionally stores terrain only in fields (app.js startup).
  const restored=loadDraft(storage),restoredProject=ensureProjectFields(restored.project),budget=createTerrainBudget({kind:'cut'}),fresh=readTerrainEnvelope(restoredProject,{budget});
  assert.equal(fresh.terrainStatus,'applied');assert.deepEqual(fresh.rows,proposal.result.rows);
  assert.equal(fresh.headPosts,2*fresh.rowFragmentCount);
  assert.ok(budget.usage().nodeCount<=500000&&budget.usage().elapsedMs<60000);
  for(const forbidden of ['terrainApplyBudget','terrainOperationId','"usage"'])assert.equal([...memory.values()].join('').includes(forbidden),false,forbidden);
  t.diagnostic(JSON.stringify({worker:reply.usage,afterApply:observations.budgets.findLast(value=>value.phase==='apply-validation'),reload:budget.usage(),rows:fresh.rowCount,headPosts:fresh.headPosts,writes}));
 }finally{app.dispose();controller.destroy();}
});
