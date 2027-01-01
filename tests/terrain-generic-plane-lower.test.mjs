import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainModel} from '../src/terrain-model.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {createContourDomain} from '../src/terrain-contour-domain.js?v=1.3.15';
import {traceFinitePolylineContourLevel} from '../src/terrain-polyline-source.js?v=1.3.15';
import {certifyContourSpacing} from '../src/terrain-contour-validation.js?v=1.3.15';
import {fromUTM} from '../src/coordinate-system.js?v=1.3.15';

const rectangle=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]].map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
function fixture({height=(_x,y)=>.25*y,geometry={type:'Polygon',coordinates:[rectangle(-8,-8,8,8)]}}={}){
 const budget=createTerrainBudget({kind:'adapt'});
 const model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width:9,height:9,origin:[499980,5000020],step:[5,-5],values:Array.from({length:81},(_,i)=>height(-20+(i%9)*5,20-Math.floor(i/9)*5))}});
 const domain=createContourDomain({model,geometry,budget}),gap=3*.25/Math.hypot(1,.25);
 const axes=[0,gap,2*gap].map((levelM,ordinal)=>{
  const traced=traceFinitePolylineContourLevel(domain,levelM,{originalDomain:domain,portionId:'source',ordinal,budget});
  assert.deepEqual(traced.diagnostics,[]);assert.equal(traced.axes.length,1);return traced.axes[0];
 });
 return {domain,axes,budget};
}

test('generic complete uniform plane has a compact exact all-row gap lower proof',()=>{
 const {domain,axes,budget}=fixture(),certificate=certifyContourSpacing(domain,axes,{spacingM:3,budget});
 assert.equal(certificate.valid,true);
 assert.equal(certificate.approach.proofs.length,1);
 assert.equal(certificate.approach.proofs[0].kind,'exact-uniform-native-plane-elevation-gap-lower');
 // These are the original normal-flow summaries, independent of the lower
 // implementation. Exact inclusive comparisons still govern every stratum.
 assert.deepEqual([certificate.lowerM,certificate.upperM,certificate.errorBoundM],[2.9999999981396375,3.000000001925003,8.881784197001252e-16]);
 assert.equal(certificate.coverage.proof,'exact-affine-event-partition-with-point-strata');
 assert.ok(certificate.spans.length>0);
});

test('a close uniform row gap retains the actual approach rejection',()=>{
 const {domain,axes,budget}=fixture();
 const close=traceFinitePolylineContourLevel(domain,axes[1].levelM/2,{originalDomain:domain,portionId:'source',ordinal:1,budget});
 assert.deepEqual(close.diagnostics,[]);assert.equal(close.axes.length,1);
 const certificate=certifyContourSpacing(domain,[axes[0],close.axes[0]],{spacingM:3,budget});
 assert.equal(certificate.valid,false);
 assert.ok(certificate.critical.some(record=>record.reason==='too-close'));
 assert.equal(certificate.approach.proofs.some(proof=>proof.kind==='exact-uniform-native-plane-elevation-gap-lower'),false);
});

test('equal gradients on different intercepts never receive the common-plane lower proof',()=>{
 const geometry={type:'MultiPolygon',coordinates:[[rectangle(-15,-8,-10,8)],[rectangle(10,-8,15,8)]]};
 const {domain,axes,budget}=fixture({geometry,height:(x,y)=>.25*y+Math.max(0,Math.min(1,(x+5)/10))});
 const certificate=certifyContourSpacing(domain,axes,{spacingM:3,budget});
 assert.equal(certificate.approach.valid,true);
 assert.equal(certificate.approach.proofs.some(proof=>proof.kind==='exact-uniform-native-plane-elevation-gap-lower'),false);
});

test('varied native slopes retain the original generic lower proof',()=>{
 const {domain,axes,budget}=fixture({height:(x,y)=>.25*y+.00001*x*y});
 const certificate=certifyContourSpacing(domain,axes,{spacingM:3,budget});
 assert.equal(certificate.approach.valid,true);
 assert.equal(certificate.approach.proofs.some(proof=>proof.kind==='exact-uniform-native-plane-elevation-gap-lower'),false);
});

test('a merged finite and literal row cannot enter the finite-only plane shortcut',()=>{
 const {domain,axes,budget}=fixture();
 axes.push({axisId:'literal-interior',portionId:'source',levelM:0,ordinal:0,components:[{coordinatesXY:[[499999,5000000],[500001,5000000]]}]});
 const certificate=certifyContourSpacing(domain,axes,{spacingM:3,budget});
 assert.equal(certificate.approach.proofs.some(proof=>proof.kind==='exact-uniform-native-plane-elevation-gap-lower'),false);
});
