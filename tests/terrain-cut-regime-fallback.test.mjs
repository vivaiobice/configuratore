import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainModel} from '../src/terrain-model.js';
import {createContourDomain} from '../src/terrain-contour-domain.js?v=1.3.15';
import {fromUTM,toUTM} from '../src/coordinate-system.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {preselectTerrainPassageCandidates} from '../src/terrain-cut-candidates.js';

const geo=([x,y])=>fromUTM([500000+x,5000000+y],32632);
const noise=(x,y)=>.012*(Math.sin(x*1.31+y*.71)+Math.cos(x*.61-y*.81));
const quantized=z=>Math.fround(Math.round(z*100)/100);
function fixture(height,ring=[[-25,-25],[25,-25],[25,25],[-25,25],[-25,-25]]){
 const model=createTerrainModel({acquiredAt:'2026-11-06T00:00:00.000Z',grid:{width:19,height:19,origin:[499955,5000045],step:[5,-5],values:Array.from({length:361},(_,i)=>height(-45+i%19*5,45-Math.floor(i/19)*5))}});
 const domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:[ring.map(geo)]}});
 return {model,domain};
}
const noisyTwoRegimes=(x,y)=>quantized(220+y/4+(x<0?x/16:x/2)+noise(x,y));
// A recognized DTO localizes candidate generation only. It is not a spacing,
// passage, child-family, area or applicability certificate.
function diagnostics(domain){const id=domain.faces[0].id;return {portions:[{portionId:'p',candidates:[{id:'localization-only',valid:false,validation:{critical:[{reason:'too-close',proof:'exact-affine-interior-witness',seedFaceIds:[id],itinerary:[id]}]}}]}]};}
const select=({domain,model,...rest})=>preselectTerrainPassageCandidates({domain,model,portionId:'p',diagnostics:diagnostics(domain),budget:createTerrainBudget({kind:'cut'}),...rest});

test('Float32 quantized two-regime native terrain offers one bounded uncertified source with 1.5m first',()=>{
 const f=fixture(noisyTwoRegimes),before=JSON.stringify(f.model),result=select(f);
 assert.deepEqual(result.candidates.map(c=>c.widthM),[1.5,3,5],JSON.stringify(result.diagnostics));
 const first=result.candidates[0],xy=first.sourceAxis.map(p=>toUTM(p,32632));
 assert.equal(first.selection.kind,'native-gradient-regime-heuristic');
 assert.equal(first.selection.certified,false);
 assert.ok(xy.every(p=>Math.abs(p[0]-500000)<5),'source follows the actual transition');
 assert.ok(Math.min(...xy.map(p=>p[1]))<4999975&&Math.max(...xy.map(p=>p[1]))>5000025,'original finite source reaches both physical boundaries');
 for(const candidate of result.candidates){
  assert.deepEqual(candidate.sourceAxis,first.sourceAxis);
  for(const key of ['valid','areaM2','validation','proof','domain'])assert.equal(Object.hasOwn(candidate,key),false);
 }
 assert.equal(JSON.stringify(f.model),before);
 assert.deepEqual(select(f),result,'deterministic without random seeds or evidence coordinates');
 const changed=diagnostics(f.domain);changed.portions[0].candidates[0].validation.critical[0].seedXY=[[0,0],[999,999]];
 assert.deepEqual(select({...f,diagnostics:changed}),result,'foreign scalar coordinates do not construct the source');
});

test('weak quantization noise random heights smooth drift and a tiny regime do not invent cuts',()=>{
 const cases={
  uniform:(x,y)=>220+y/4,
  weakNoise:(x,y)=>quantized(220+y/4+noise(x,y)),
  random:(x,y)=>quantized(220+3*Math.sin(x*12.9898+y*78.233)),
  checkerboard:(x,y)=>220+y/4+((Math.round(x/5)+Math.round(y/5))%2?1:-1),
  smoothDrift:(x,y)=>quantized(220+y/4+x*x/500),
  tinyRegime:(x,y)=>quantized(220+y/4+(x<=20?x/16:20/16+(x-20)/2)+noise(x,y)),
 };
 for(const [name,height] of Object.entries(cases))assert.equal(select(fixture(height)).candidates.length,0,name);
});

test('no evidence malformed identities copied ownership and exhausted budget stay closed',()=>{
 const f=fixture(noisyTwoRegimes);
 for(const d of [{},{portions:[]},{portions:[{portionId:'foreign',candidates:diagnostics(f.domain).portions[0].candidates}]}])assert.equal(select({...f,diagnostics:d}).candidates.length,0);
 const malformed=diagnostics(f.domain);malformed.portions[0].candidates[0].validation.critical.push({reason:'too-close',proof:'exact-affine-interior-witness',seedFaceIds:[999999],itinerary:[999999]});
 assert.equal(select({...f,diagnostics:malformed}).candidates.length,0);
 const copied=select({...f,domain:{...f.domain}});assert.equal(copied.candidates.length,0,'a hash-matching copied domain has no native source ownership');
 const expired=select({...f,budget:createTerrainBudget({kind:'cut',deadlineMs:0})});assert.equal(expired.candidates.length,0);assert.equal(expired.diagnostics.status,'budget-exceeded');
 let inFallback=false,fallbackChecks=0;
 const bounded={phase(name){if(name==='cut-regime-heuristic')inFallback=true;},check(){if(inFallback&&++fallbackChecks>2200)throw Object.assign(new Error('test shared deadline during heuristic'),{status:'budget-exceeded'});}};
 const mid=select({...f,budget:bounded});assert.equal(inFallback,true,'the same budget reaches the heuristic');assert.equal(mid.candidates.length,0);assert.equal(mid.diagnostics.status,'budget-exceeded');assert.ok(fallbackChecks>2200);
});


test('noisy-regime carrier crossing a hole or lacking native endpoint clearance stays unsupported',()=>{
 const f=fixture(noisyTwoRegimes),hole=[[-3,-3],[-3,3],[3,3],[3,-3],[-3,-3]].map(geo);
 const holeDomain=createContourDomain({model:f.model,geometry:{type:'Polygon',coordinates:[f.domain.geometry.coordinates[0],hole]}});
 assert.equal(select({...f,domain:holeDomain}).candidates.length,0);
 const narrow=fixture(noisyTwoRegimes,[[-25,-40],[25,-40],[25,40],[-25,40],[-25,-40]]);
 assert.equal(select(narrow).candidates.length,0);
});
