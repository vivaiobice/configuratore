import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainModel} from '../src/terrain-model.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {createContourDomain} from '../src/terrain-contour-domain.js?v=1.3.15';
import {traceFinitePolylineContourLevel} from '../src/terrain-polyline-source.js?v=1.3.15';
import {certifyContourSpacing} from '../src/terrain-contour-validation.js?v=1.3.15';
import {fromUTM} from '../src/coordinate-system.js?v=1.3.15';
import {measureContourAxes} from '../src/terrain-contour-family.js?v=1.3.15';
import {directionalRetainedAxes} from '../src/terrain-directional-certificate.js?v=1.3.15';
import {measureCertifiedNativePlaneService} from '../src/terrain-surface-bands.js?v=1.3.15';

function fixture(close=false,hole=false){
 const budget=createTerrainBudget({kind:'adapt'}),model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width:9,height:9,origin:[499980,5000020],step:[5,-5],values:Array.from({length:81},(_,index)=>.25*(20-Math.floor(index/9)*5))}});
 const ring=[[-8,-8],[8,-8],[8,8],[-8,8],[-8,-8]].map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
 const inner=[[-2,1],[-2,2],[2,2],[2,1],[-2,1]].map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
 const domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:hole?[ring,inner]:[ring]},budget}),gap=3*.25/Math.hypot(1,.25);
 const axes=[0,close?gap/2:gap,2*gap].map((levelM,ordinal)=>{
  const traced=traceFinitePolylineContourLevel(domain,levelM,{portionId:'source',ordinal,budget});
  assert.deepEqual(traced.diagnostics,[]);assert.equal(traced.axes.length,1);return traced.axes[0];
 });
 return {domain,axes,budget};
}
function certificate(compactSuccess,close=false,hole=false){
 const input=fixture(close,hole),start=input.budget.usage().nodeCount;
 const result=certifyContourSpacing(input.domain,input.axes,{spacingM:3,compactSuccess,budget:input.budget});
 return {result,nodes:input.budget.usage().nodeCount-start};
}
const summary=result=>Object.fromEntries(['valid','lowerM','upperM','errorBoundM','coverage','approach','elevation','critical','unresolved'].map(key=>[key,result[key]]));
const withoutHit=records=>records.map(({hitXY,...record})=>record);

test('compact successful spacing processes the same exact strata with fewer allocated display points',t=>{
 const full=certificate(false),compact=certificate(true);
 assert.equal(full.result.valid,true);
 assert.ok(compact.nodes<full.nodes,'unused successful hit geometry is never allocated');
 assert.deepEqual(summary(compact.result),summary(full.result));
 assert.deepEqual(compact.result.spans,withoutHit(full.result.spans));
 assert.deepEqual(compact.result.exceptions,withoutHit(full.result.exceptions));
 assert.ok(full.result.spans.some(span=>span.hitXY));
 assert.doesNotThrow(()=>structuredClone(compact.result),'no lazy callback escapes the numerical validator');
 t.diagnostic(JSON.stringify({fullNodes:full.nodes,compactNodes:compact.nodes,savedNodes:full.nodes-compact.nodes,spans:full.result.spans.length,exceptions:full.result.exceptions.length}));
});

test('compact real-hole exits preserve physical exceptions and unresolved witnesses',()=>{
 const full=certificate(false,false,true),compact=certificate(true,false,true);
 assert.ok(full.result.exceptions.some(exception=>exception.hole&&exception.firstExit));
 assert.deepEqual(summary(compact.result),summary(full.result));
 assert.deepEqual(compact.result.exceptions,withoutHit(full.result.exceptions));
 assert.ok(compact.nodes<full.nodes);
});

test('compact spacing preserves full strict-violation witnesses',()=>{
 const full=certificate(false,true),compact=certificate(true,true);
 assert.equal(full.result.valid,false);
 assert.ok(full.result.critical.length>0);
 assert.deepEqual(compact.result.critical,full.result.critical);
 assert.deepEqual(compact.result.unresolved,full.result.unresolved);
 assert.deepEqual(summary(compact.result),summary(full.result));
 assert.doesNotThrow(()=>structuredClone(compact.result));
});

test('compact spacing preserves the actual headland operations and measured native service',()=>{
 const results=[];
 for(const compactSuccess of [false,true]){
  const {domain,axes,budget}=fixture();
  const spacing=certifyContourSpacing(domain,axes,{spacingM:3,compactSuccess,budget});
  assert.equal(spacing.valid,true);
  const measured=measureContourAxes({domain,axes,headlandWidthM:1,budget});
  const retained=directionalRetainedAxes(axes,measured.rows,budget);
  const service=measureCertifiedNativePlaneService({domain,axes:retained,widthM:3,budget});
  results.push({rows:measured.rows,trim:measured.trimRecords,areaM2:service.areaM2,areaBoundsM2:service.areaBoundsM2,serviceMethod:service.serviceMethod});
 }
 assert.deepEqual(results[1],results[0]);
});

test('compact spacing retains source ownership and malformed-axis gates',()=>{
 const attempt=callback=>{try{return {valid:callback().valid};}catch(error){return {status:error.status,message:error.message};}};
 const outcomes=[];
 for(const compactSuccess of [false,true]){
  const {domain,axes,budget}=fixture();
  const owner=attempt(()=>certifyContourSpacing({...domain},axes,{spacingM:3,compactSuccess,budget}));
  const changed=structuredClone(axes);changed[0].components[0].coordinatesXY[0][0]+=1;
  const malformed=attempt(()=>certifyContourSpacing(domain,changed,{spacingM:3,compactSuccess,budget}));
  assert.notEqual(owner.valid,true);assert.notEqual(malformed.valid,true);outcomes.push({owner,malformed});
 }
 assert.deepEqual(outcomes[0],outcomes[1]);
});
