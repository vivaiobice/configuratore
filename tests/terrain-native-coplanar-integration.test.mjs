import test from 'node:test';
import assert from 'node:assert/strict';
import {contourFixture} from './helpers/terrain-contour-fixtures.mjs';
import {buildContourTerrainProposal,createScopedTerrainCutEvaluator} from '../src/terrain-contour-design.js?v=1.3.15';
import {rebuildLegacyFiniteCandidate,rebuildCertifiedNativeCandidate} from '../src/terrain-contour-family.js?v=1.3.15';
import {createContourDomain,createCanonicalCutChildDomain} from '../src/terrain-contour-domain.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {fromUTM} from '../src/coordinate-system.js?v=1.3.15';
import {readTerrainEnvelope,createContourEnvelope,terrainGeometryInputHash,legacyTerrainDesignInputHash,hashTerrainEnvelope} from '../src/terrain-replay.js?v=1.3.15';
import {terrainInputHash,createTerrainModel} from '../src/terrain-model.js?v=1.3.15';

const method='native-coplanar-conservative-ribbon-1';
function fixture(){
 const input=contourFixture({height:(_x,y)=>y/5,headlandM:1,geometryXY:[[0,0],[12,0],[12,12],[0,12],[0,0]]});
 input.project.rowCurvePoints=[];
 const proposal=buildContourTerrainProposal(input);
 assert.equal(proposal.ok,true,proposal.message);
 return {...input.project,rowPortions:structuredClone(proposal.rowPortions),terrain:structuredClone(proposal.terrain)};
}
function finiteCutFixture(headlandWidthM=0){
 const geographic=points=>points.map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
 const model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width:3,height:3,origin:[499960,5000040],step:[40,-40],values:Array.from({length:9},(_,index)=>{const x=-40+(index%3)*40,y=40-Math.floor(index/3)*40;return .2*y+(x<0?.05:.4)*x;})}});
 const geometry=geographic([[-5,-5],[5,-5],[5,5],[-5,5],[-5,-5]]);
 const project={geometry,exclusions:[],rowSpacingM:3,plantSpacingM:1,postSpacingM:6,headlandWidthM,orientationDeg:0,rowPortions:[{id:'source',geometry:[geometry],mode:'inherited',orientationDeg:0}]};
 const budget=createTerrainBudget({kind:'cut'}),evaluator=createScopedTerrainCutEvaluator({project,model,portionId:'source',budget});
 const candidate=evaluator.evaluateCandidate({sourceAxis:geographic([[0,-10],[0,10]]),widthM:1.5,groupId:'road'});
 assert.equal(candidate.ok,true,JSON.stringify(candidate));
 return {project,model,budget,candidate,saved:{...project,...candidate.projectPatch}};
}
function rehash(project){
 const applied=project.terrain.applied;
 applied.inputHash=terrainGeometryInputHash(project,project.terrain.model);
 applied.resultHash=terrainInputHash(applied.result);
 applied.snapshotHash=hashTerrainEnvelope(applied);
}
function stripPolicy(value){
 if(!value||typeof value!=='object')return;
 for(const key of Object.keys(value)){
  if(['serviceMethod','serviceQualification','spacingCertificateMethod'].includes(key))delete value[key];
  else stripPolicy(value[key]);
 }
}

test('fresh source-domain plane families persist their actual native coplanar service policy and replay it',()=>{
 const project=fixture(),portion=project.terrain.applied.portionResults[0];
 assert.equal(portion.design.axisGeometryConvention,'source-domain-intersection-1');
 assert.equal(portion.design.serviceMethod,method);
 assert.equal(portion.coverage.serviceMethod,method);
 assert.equal(portion.coverage.serviceQualification,'certified-conservative-distance-to-row-subset');
 assert.ok(portion.coverage.servedAreaM2>0);
 assert.deepEqual(readTerrainEnvelope(project),project.terrain.applied.result);
});

test('source-domain replay rebuilds actual spacing and service after every policy marker is stripped and hashes replaced',()=>{
 const project=fixture(),applied=project.terrain.applied,portion=applied.portionResults[0];
 stripPolicy(project);
 portion.validation.minimumSpacingLowerM=3;
 portion.validation.maximumSpacingUpperM=3;
 portion.coverage.servedAreaM2=1;
 portion.coverage.areaBoundsM2=[1,1];
 portion.coverage.percent=1;
 rehash(project);
 assert.equal(readTerrainEnvelope(project).terrainStatus,'invalid');
});

test('a genuinely rebuilt historical source-domain normal-band policy remains readable without new service markers',()=>{
 const project=fixture(),applied=project.terrain.applied,portion=applied.portionResults[0],budget=createTerrainBudget({kind:'cut'});
 const domain=createContourDomain({model:project.terrain.model,geometry:portion.design.axisScopeGeometry,budget});
 const originalDomain=createContourDomain({model:project.terrain.model,geometry:portion.design.originalAxisScopeGeometry,budget});
 const legacy=rebuildLegacyFiniteCandidate({domain,originalDomain,axes:portion.design.axes,spacingM:project.rowSpacingM,headlandWidthM:project.headlandWidthM,budget});
 assert.equal(legacy.valid,true);
 stripPolicy(project);
 portion.coverage.servedAreaM2=legacy.coverage.servedAreaM2;
 portion.coverage.areaBoundsM2=legacy.coverage.areaBoundsM2;
 portion.coverage.percent=100*legacy.coverage.servedAreaM2/portion.coverage.referenceAreaM2;
 applied.result.coverage.servedAreaM2=legacy.coverage.servedAreaM2;
 applied.result.coverage.percent=portion.coverage.percent;
 rehash(project);
 assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'applied');
});

test('uniform finite native children reconstruct service even after all policy markers are removed',()=>{
 const {saved,budget}=finiteCutFixture();
 assert.ok(saved.terrain.applied.portionResults.every(portion=>portion.design.axisGeometryConvention==='finite-polyline-domain-intersection-1'));
 assert.equal(readTerrainEnvelope(saved,{budget}).terrainStatus,'applied');
 stripPolicy(saved);
 for(const portion of saved.terrain.applied.portionResults){
  portion.validation.method='native-levels/continuous-bidirectional-spacing/actual-service-union';
  portion.validation.minimumSpacingLowerM=3;
  portion.validation.maximumSpacingUpperM=3;
  portion.coverage.servedAreaM2=1;
  portion.coverage.areaBoundsM2=[1,1];
 }
 rehash(saved);
 assert.equal(readTerrainEnvelope(saved,{budget}).terrainStatus,'invalid');
});

test('uniform finite cut children preserve headland operations and generic spacing with coplanar service',()=>{
 const {saved,budget,candidate}=finiteCutFixture(.5);
 const portions=saved.terrain.applied.portionResults;
 for(const portion of portions){
  assert.equal(portion.design.axisGeometryConvention,'finite-polyline-domain-intersection-1');
  assert.equal(portion.validation.method,'native-levels/continuous-bidirectional-spacing/actual-service-union');
  assert.equal(Object.hasOwn(portion.design,'spacingCertificateMethod'),false);
  assert.equal(portion.design.serviceMethod,method);
  assert.equal(portion.coverage.serviceMethod,method);
  assert.ok(portion.design.axes.length>=2);
  assert.ok(portion.validation.minimumSpacingLowerM>=2.8&&portion.validation.maximumSpacingUpperM<=3.2);
  assert.ok(portion.validation.maxElevationDeviationM<=.001);
  assert.equal(portion.validation.headlandSubset.widthM,.5);
  assert.ok(portion.rows.every(row=>row.axisOperation.kind==='polyline-source-parameter-intervals-1'&&row.headlandTrim.length>0));
 }
 assert.equal(readTerrainEnvelope(saved,{budget}).terrainStatus,'applied');
 assert.deepEqual(readTerrainEnvelope(JSON.parse(JSON.stringify(saved)),{budget:createTerrainBudget({kind:'cut'})}).rows,candidate.result.rows);
 for(const marker of ['spacingCertificateMethod','serviceMethod']){
  const changed=structuredClone(saved),portion=changed.terrain.applied.portionResults[0];
  if(marker==='spacingCertificateMethod')portion.design[marker]='native-directional-shortest-spacing-1';
  else delete portion.design[marker];
  changed.rowPortions.find(saved=>saved.id===portion.id).terrainDesign=structuredClone(portion.design);
  rehash(changed);
  assert.equal(readTerrainEnvelope(changed,{budget:createTerrainBudget({kind:'cut'})}).terrainStatus,'invalid');
 }
});

test('canonical reference reuse retains unique original-owner identity even for inactive raw portions',()=>{
 const {saved,model,budget}=finiteCutFixture(),applied=saved.terrain.applied;
 const raw=saved.rowPortions.find(portion=>portion.id==='source'),portion=applied.portionResults.find(portion=>portion.id==='source');
 raw.id=portion.id='renamed-child';
 const axes=structuredClone(portion.design.axes).map(axis=>({...axis,portionId:raw.id,axisId:axis.axisId.replace('source:level:','renamed-child:level:')}));
 const domain=createCanonicalCutChildDomain({project:saved,model,recipe:raw.terrainScopeRecipe,budget});
 const originalDomain=createContourDomain({model,geometry:{type:'Polygon',coordinates:[saved.geometry]},budget});
 const rebuilt=rebuildCertifiedNativeCandidate({domain,originalDomain,axes,spacingM:3,headlandWidthM:0,budget});
 assert.equal(rebuilt.valid,true);
 portion.design.axes=axes;portion.rows=rebuilt.rows;portion.validation.headlandSubset=rebuilt.validation.headlandSubset;raw.terrainDesign=structuredClone(portion.design);
 applied.result.rows=applied.portionResults.flatMap(portion=>portion.rows);
 applied.result.portions=applied.result.portions.map(portion=>portion.id==='source'?{...portion,id:raw.id,terrainDesign:raw.terrainDesign}:portion);
 applied.validation.automaticPortionIds=applied.validation.automaticPortionIds.map(id=>id==='source'?raw.id:id);
 const envelope=()=>createContourEnvelope({project:saved,model,result:applied.result,portionResults:applied.portionResults,validation:applied.validation,budget});
 saved.terrain.applied=envelope();
 assert.equal(readTerrainEnvelope(saved,{budget}).terrainStatus,'applied','actual renamed child sources remain reconstructible');
 const outside=[[20,0],[22,0],[22,2],[20,2],[20,0]].map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
 saved.rowPortions.push(...[0,1].map(()=>({id:'source',mode:'inherited',orientationDeg:0,geometry:[outside]})));
 saved.terrain.applied=envelope();
 assert.equal(readTerrainEnvelope(saved,{budget}).terrainStatus,'invalid','duplicate original owner identities cannot bypass the factory guard through private scope reuse');
});

test('native coplanar replay rejects rehashed changes to every saved spacing and service summary',()=>{
 const original=fixture();
 for(const change of [
  p=>p.validation.maxElevationDeviationM=1,
  p=>p.validation.minimumSpacingLowerM=1,
  p=>p.validation.maximumSpacingUpperM=100,
  p=>p.validation.errorBoundM=1,
  p=>p.validation.coverageComplete=false,
  p=>p.validation.headlandSubset.widthM=2,
  p=>p.coverage.servedAreaM2+=1,
  p=>p.coverage.areaBoundsM2[0]-=1,
  p=>p.coverage.percent+=1,
  p=>p.coverage.serviceQualification='unproved'
 ]){
  const project=structuredClone(original),portion=project.terrain.applied.portionResults[0];
  change(portion);rehash(project);
  assert.equal(readTerrainEnvelope(project).terrainStatus,'invalid');
 }
});

test('native source replay rejects aggregate-only service changes and schema-free downgrades after rehash',()=>{
 const original=fixture();
 const aggregate=structuredClone(original);
 aggregate.terrain.applied.result.coverage.servedAreaM2+=1000;
 rehash(aggregate);
 assert.equal(readTerrainEnvelope(aggregate).terrainStatus,'invalid');
 const downgrade=structuredClone(original),applied=downgrade.terrain.applied;
 delete applied.schemaVersion;
 applied.inputHash=legacyTerrainDesignInputHash(downgrade,downgrade.terrain.model);
 applied.resultHash=terrainInputHash(applied.result);
 applied.snapshotHash=hashTerrainEnvelope(applied);
 assert.equal(readTerrainEnvelope(downgrade).terrainStatus,'invalid');
});

test('native coverage reference is rebuilt from the actual restricted field when every saved denominator is rehashed',()=>{
 const project=fixture(),applied=project.terrain.applied;
 for(const portion of applied.portionResults){
  portion.coverage.referenceAreaM2=1;
  portion.coverage.percent=100*portion.coverage.servedAreaM2;
 }
 applied.result.coverage.referenceAreaM2=1;
 applied.result.coverage.percent=100*applied.result.coverage.servedAreaM2;
 rehash(project);
 assert.equal(readTerrainEnvelope(project).terrainStatus,'invalid');
});

test('a fresh native portion cannot forge its denominator while preserving authentic aggregate coverage',()=>{
 const project=fixture(),portion=project.terrain.applied.portionResults[0];
 portion.coverage.referenceAreaM2=1;
 portion.coverage.percent=100*portion.coverage.servedAreaM2;
 rehash(project);
 assert.equal(readTerrainEnvelope(project).terrainStatus,'invalid');
});

test('source-domain local Adapt charges saved spacing and service reconstruction to its carried allowance',()=>{
 const project=fixture(),audit=createTerrainBudget({kind:'adapt'});
 assert.equal(readTerrainEnvelope(project,{budget:audit}).terrainStatus,'applied');
 const phases=[],budget=createTerrainBudget({kind:'adapt',initialNodeCount:500000-Math.floor(audit.usage().nodeCount/2),onProgress:value=>phases.push(value.phase)});
 const proposal=buildContourTerrainProposal({project,model:project.terrain.model,portionId:project.rowPortions[0].id,budget});
 assert.equal(proposal.ok,false);
 assert.equal(proposal.status,'budget-exceeded');
 assert.equal(proposal.diagnostics.portions.length,0);
 assert.ok(phases.length>0,'actual saved reconstruction shares the observable caller budget');
 assert.ok(phases.every(phase=>!['finite-polyline-contours','contours','adaptive-levels'].includes(phase)),'the exhausted ledger never extracts a fresh level family');
 for(const key of ['result','terrain','rowPortions','projectPatch'])assert.equal(Object.hasOwn(proposal,key),false);
});

test('successful replay of an exact cloned operand reuses only same-operation validity within the carried work allowance',()=>{
 const project=fixture(),audit=createTerrainBudget({kind:'cut'});
 assert.equal(readTerrainEnvelope(project,{budget:audit}).terrainStatus,'applied');
 const budget=createTerrainBudget({kind:'cut',initialNodeCount:500000-Math.ceil(audit.usage().nodeCount*1.4)});
 const first=readTerrainEnvelope(project,{budget});
 assert.equal(first.terrainStatus,'applied');
 first.rows.length=0;
 const second=readTerrainEnvelope(structuredClone(project),{budget});
 assert.equal(second.terrainStatus,'applied');
 assert.deepEqual(second,project.terrain.applied.result,'a previously returned mutable result is never validity or quantity authority');
 assert.ok(budget.usage().nodeCount<=500000);
 const freshPhases=[],freshBudget=createTerrainBudget({kind:'cut',onProgress:value=>freshPhases.push(value.phase)});
 assert.equal(readTerrainEnvelope(project,{budget:freshBudget}).terrainStatus,'applied');
 assert.ok(freshPhases.includes('native-coplanar-service'),'a new operation reconstructs the real native service');
});

test('same-operation replay validity never authorizes a changed and rehashed summary or raw source operand',()=>{
 const project=fixture(),budget=createTerrainBudget({kind:'cut'});
 assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'applied');
 for(const change of [
  value=>value.terrain.applied.portionResults[0].coverage.servedAreaM2+=1,
  value=>value.terrain.applied.portionResults[0].coverage.areaBoundsM2[0]-=1,
  value=>value.terrain.applied.result.coverage.referenceAreaM2+=1,
  value=>{value.rowPortions[0].terrainDesign.axes[0].levelM+=1;value.terrain.applied.portionResults[0].design=structuredClone(value.rowPortions[0].terrainDesign);}
 ]){
  const changed=structuredClone(project);change(changed);rehash(changed);
  assert.equal(readTerrainEnvelope(changed,{budget}).terrainStatus,'invalid');
  assert.equal(readTerrainEnvelope(changed,{budget:createTerrainBudget({kind:'cut'})}).terrainStatus,'invalid');
 }
});

test('operation replay memo distinguishes raw signed zero undefined array keys and property descriptors',()=>{
 for(const change of [
  value=>value.rowCurvePoints.extra=-0,
  value=>value.rowCurvePoints.extra=undefined,
  value=>Object.defineProperty(value.rowCurvePoints,'extra',{value:1,enumerable:false}),
  value=>Object.defineProperty(value.rowCurvePoints,'length',{writable:false})
 ]){
  const project=fixture(),phases=[],budget=createTerrainBudget({kind:'cut',onProgress:value=>phases.push(value.phase)});
  assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'applied');
  phases.length=0;
  change(project);
  assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'applied');
  assert.ok(phases.includes('native-coplanar-service'),'lossy public hashes cannot substitute for exact replay operands');
 }
});

test('operation replay memo never skips unsupported raw accessors prototypes or a spent budget',()=>{
 for(const kind of ['accessor','prototype','hole']){
  const project=fixture(),budget=createTerrainBudget({kind:'cut'});
  assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'applied');
  let reads=0;
  if(kind==='accessor')Object.defineProperty(project.rowCurvePoints,'extra',{get(){reads++;return 1;},enumerable:true});
  else if(kind==='prototype')Object.setPrototypeOf(project.rowCurvePoints,{});
  else project.exclusions.length=1;
  assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'invalid');
  assert.equal(reads,0);
 }
 const project=fixture(),budget=createTerrainBudget({kind:'cut'});
 assert.equal(readTerrainEnvelope(project,{budget}).terrainStatus,'applied');
 budget.check(500000-budget.usage().nodeCount);
 assert.throws(()=>readTerrainEnvelope(project,{budget}),{status:'budget-exceeded'});
});

test('progress mutations cannot register a forged initial operand as successful replay validity',()=>{
 const genuine=fixture(),project=structuredClone(genuine);
 const changeArea=extra=>{
  project.terrain.applied.portionResults[0].coverage.servedAreaM2=genuine.terrain.applied.portionResults[0].coverage.servedAreaM2+extra;
  project.terrain.applied.result.coverage.servedAreaM2=genuine.terrain.applied.result.coverage.servedAreaM2+extra;
  rehash(project);
 };
 changeArea(1);
 let changed=false;
 const budget=createTerrainBudget({kind:'cut',onProgress:value=>{
  if(!changed&&value.phase==='native-coplanar-service'){changed=true;changeArea(0);}
 }});
 const first=readTerrainEnvelope(project,{budget});
 assert.equal(changed,true);
 changeArea(1);
 const poisoned=readTerrainEnvelope(project,{budget});
 assert.equal(first.terrainStatus,'invalid','an operand changed while its proof was being reconstructed');
 assert.equal(poisoned.terrainStatus,'invalid','the initial forged key never became private validity evidence');
 assert.equal(readTerrainEnvelope(project,{budget:createTerrainBudget({kind:'cut'})}).terrainStatus,'invalid');
});
