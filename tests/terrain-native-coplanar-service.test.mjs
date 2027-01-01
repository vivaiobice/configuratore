import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainModel} from '../src/terrain-model.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {createContourDomain} from '../src/terrain-contour-domain.js?v=1.3.15';
import {fromUTM} from '../src/coordinate-system.js?v=1.3.15';
import {traceFinitePolylineContourLevel} from '../src/terrain-polyline-source.js?v=1.3.15';
import {axisBinding,SOURCE_DOMAIN_AXIS_CONVENTION} from '../src/terrain-axis-geometry.js?v=1.3.15';
import {measureContourAxes} from '../src/terrain-contour-family.js?v=1.3.15';
import * as serviceAPI from '../src/terrain-surface-bands.js?v=1.3.15';

const geographic=ring=>ring.map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
const polygon=rings=>({type:'Polygon',coordinates:rings.map(geographic)});
const rectangle=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
function fixture({rings=[rectangle(0,0,10,8)],height=(_x,y)=>.75*y,level=3}={}){
 const model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width:3,height:3,origin:[499980,5000020],step:[20,-20],values:Array.from({length:9},(_,i)=>height(-20+(i%3)*20,20-Math.floor(i/3)*20))}});
 const budget=createTerrainBudget({kind:'cut'}),domain=createContourDomain({model,geometry:polygon(rings),budget});
 const traced=traceFinitePolylineContourLevel(domain,level,{originalDomain:domain,portionId:'source',budget});
 assert.deepEqual(traced.diagnostics,[]);assert.equal(traced.axes.length,1);
 return {model,budget,domain,axes:traced.axes};
}
const measure=options=>{
 assert.equal(typeof serviceAPI.measureCertifiedNativePlaneService,'function','the live native service producer must exist');
 return serviceAPI.measureCertifiedNativePlaneService(options);
};
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-5,`${value} differs from independent analytic area ${expected}`);

test('native ribbon measures the independent 3-4-5 plane stripe area',()=>{
 const {domain,axes,budget}=fixture(),result=measure({domain,axes,widthM:2.5,budget});
 near(result.areaM2,25);
 assert.equal(result.serviceMethod,'native-coplanar-conservative-ribbon-1');
 assert.equal(serviceAPI.NATIVE_COPLANAR_SERVICE_METHOD,result.serviceMethod);
 assert.equal(result.actualGeometry.representation,'native-coplanar-rational-cell-union');
 assert.equal(result.actualGeometry.geometryConvention,'connected-physical-patch-fiber-intersection');
 assert.equal(result.actualGeometry.patchCount,1);
 assert.equal(serviceAPI.compareMeasuredSurfaceAreas(result,result,{budget}),0);
});

test('a real hole stops its connected source fiber before the far physical interval',()=>{
 const {domain,axes,budget}=fixture({rings:[rectangle(0,0,10,10),rectangle(3,4.5,7,5.5)]});
 const result=measure({domain,axes,widthM:5,budget});
 // XY stripe [0,10]×[2,6], except [3,7]×[4.5,6]. Merely subtracting
 // the hole would wrongly include the disconnected strip above its far edge.
 near(result.areaM2,42.5);
});

test('one contour across two native planes has the same conservative basis and analytic patch area',()=>{
 const {domain,axes,budget}=fixture({rings:[rectangle(-4,-9,4,9)],height:(x,y)=>(x<0?.25:.5)*x+.25*y,level:0});
 const result=measure({domain,axes,widthM:2,budget});
 // Each metric-normal parallelogram loses two physical x-cap triangles.
 // For patch gx=a, gy=b, x-span L and half-width h, its ground area is
 // 2hL*sqrt(a²+b²)/b - a*h²/(b*sqrt(1+a²+b²)).
 const expected=8*Math.SQRT2-1/Math.sqrt(1.125)+8*Math.sqrt(5)-2/Math.sqrt(1.3125);
 near(result.areaM2,expected);
 assert.equal(result.actualGeometry.patchCount,2);
 const plain=fixture(),plane=measure({domain:plain.domain,axes:plain.axes,widthM:2,budget:plain.budget});
 assert.equal(serviceAPI.measuredSurfaceAreasComparable(result,plane,{budget}),true);
});

test('live source ownership and original-scope clipping precede measurement',()=>{
 const {model,domain:originalDomain,budget}=fixture({rings:[rectangle(0,0,4,8)]});
 const domain=createContourDomain({model,geometry:polygon([rectangle(-2,0,6,8)]),budget});
 const source={axisId:'bound-source',portionId:'source',levelM:3,ordinal:0,axisGeometryConvention:SOURCE_DOMAIN_AXIS_CONVENTION,axisGeometryBinding:axisBinding(domain,originalDomain),components:[{coordinatesXY:[[499990,5000004],[500010,5000004]]}]};
 const result=measure({domain,originalDomain,axes:[source],widthM:2.5,budget});
 near(result.areaM2,10);
 assert.throws(()=>measure({domain:Object.freeze({...domain}),originalDomain,axes:[source],widthM:2.5,budget}),/support identity|support.*missing|Acquired native/);
 assert.throws(()=>measure({domain,originalDomain:Object.freeze({...originalDomain}),axes:[source],widthM:2.5,budget}),/support identity|support.*missing|Acquired native/);
 const forged={...source,axisGeometryBinding:{...source.axisGeometryBinding,originalScopeHash:'forged'}};
 assert.throws(()=>measure({domain,originalDomain,axes:[forged],widthM:2.5,budget}),/source|binding|scope/i);
});

test('measurement copies and edited summaries never acquire private area authority',()=>{
 const {domain,axes,budget}=fixture(),result=measure({domain,axes,widthM:2.5,budget});
 assert.throws(()=>serviceAPI.compareMeasuredSurfaceAreas(structuredClone(result),result,{budget}),/missing-measured-area-evidence/);
 result.areaM2+=1;
 assert.throws(()=>serviceAPI.compareMeasuredSurfaceAreas(result,result,{budget}),/changed-measured-area-evidence/);
});

test('overlapping actual row ribbons are measured as a union',()=>{
 const {domain,axes,budget}=fixture();
 const adjacent=traceFinitePolylineContourLevel(domain,3.375,{originalDomain:domain,portionId:'source',ordinal:1,budget});
 assert.deepEqual(adjacent.diagnostics,[]);
 const result=measure({domain,axes:[...axes,...adjacent.axes],widthM:2.5,budget});
 // Rows at native y=4 and y=4.5 serve one stripe y∈[3,5.5].
 near(result.areaM2,31.25);
});

test('disconnected physical components cannot borrow a same-plane row across their gap',()=>{
 const {model,budget}=fixture();
 const domain=createContourDomain({model,geometry:{type:'MultiPolygon',coordinates:[[geographic(rectangle(0,0,10,4))],[geographic(rectangle(0,6,10,10))]]},budget});
 const traced=traceFinitePolylineContourLevel(domain,1.5,{originalDomain:domain,portionId:'source',budget});
 assert.deepEqual(traced.diagnostics,[]);assert.equal(traced.axes.length,1);
 const result=measure({domain,axes:traced.axes,widthM:15,budget});
 near(result.areaM2,50);
});

test('disconnected equal-plane native patches retain independent source ownership',()=>{
 const model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width:9,height:9,origin:[499980,5000020],step:[5,-5],values:Array.from({length:81},(_,i)=>.75*(20-Math.floor(i/9)*5))}});
 const budget=createTerrainBudget({kind:'cut'}),domain=createContourDomain({model,geometry:{type:'MultiPolygon',coordinates:[[geographic(rectangle(0,0,10,4))],[geographic(rectangle(0,11,10,15))]]},budget});
 const traced=traceFinitePolylineContourLevel(domain,1.5,{originalDomain:domain,portionId:'source',budget});
 assert.deepEqual(traced.diagnostics,[]);assert.equal(traced.axes.length,1);
 const result=measure({domain,axes:traced.axes,widthM:40,budget});
 assert.equal(result.actualGeometry.patchCount,2);
 assert.equal(result.actualGeometry.servicedPatchCount,1);
 near(result.areaM2,50);
});

test('flat actual bound sources use a rational transverse direction',()=>{
 const model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width:3,height:3,origin:[499980,5000020],step:[20,-20],values:Array(9).fill(0)}});
 const budget=createTerrainBudget({kind:'cut'}),domain=createContourDomain({model,geometry:polygon([rectangle(0,0,10,8)]),budget});
 const axis={axisId:'flat-source',portionId:'source',levelM:0,ordinal:0,axisGeometryConvention:SOURCE_DOMAIN_AXIS_CONVENTION,axisGeometryBinding:axisBinding(domain),components:[{coordinatesXY:[[499990,5000004],[500020,5000004]]}]};
 const result=measure({domain,axes:[axis],widthM:2,budget});
 near(result.areaM2,20);
});

test('finite original clipping and original-ground retained headlands control the service source',()=>{
 const {model,domain:originalDomain,budget}=fixture({rings:[rectangle(0,0,4,8)]});
 const domain=createContourDomain({model,geometry:polygon([rectangle(-2,0,6,8)]),budget});
 const traced=traceFinitePolylineContourLevel(domain,3,{originalDomain,portionId:'source',budget});
 assert.deepEqual(traced.diagnostics,[]);assert.equal(traced.axes.length,1);
 near(measure({domain,originalDomain,axes:traced.axes,widthM:2.5,budget}).areaM2,10);
 const whole=fixture(),measured=measureContourAxes({domain:whole.domain,physicalDomain:whole.domain,axes:whole.axes,headlandWidthM:2.5,budget:whole.budget});
 assert.equal(measured.rows.length,1);
 const retained={...whole.axes[0],axisOperation:{kind:measured.rows[0].axisOperation.kind,intervals:measured.rows[0].axisOperation.intervals}};
 near(measure({domain:whole.domain,axes:[retained],widthM:2.5,budget:whole.budget}).areaM2,12.5);
});
