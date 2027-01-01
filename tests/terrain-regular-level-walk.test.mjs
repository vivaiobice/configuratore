import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createTerrainModel} from '../src/terrain-model.js?v=1.3.15';
import {createTerrainBudget} from '../src/terrain-budget.js?v=1.3.15';
import {createContourDomain} from '../src/terrain-contour-domain.js?v=1.3.15';
import {fromUTM} from '../src/coordinate-system.js?v=1.3.15';
import {buildTerrainPassage} from '../src/terrain-passage.js?v=1.3.15';
import {deriveCanonicalCutScopes} from '../src/terrain-canonical-domain.js?v=1.3.15';
import * as current from '../src/terrain-polyline-source.js?v=1.3.15';

// Run the actual previous graph producer in a separate module instance. The
// temporary module changes only the new optimization's applicability, keeping
// native owners, cap policy, clipping and all validation code identical.
const sourceURL=new URL('../src/terrain-polyline-source.js?v=1.3.15',import.meta.url);
const source=await readFile(sourceURL,'utf8');
const oldSource=source.replace('function regularLevelGraph(reader,levelM,budget){','function regularLevelGraph(reader,levelM,budget){return null;').replace(/from\s+(['"])(\.\/[^'"]+)\1/g,(_match,_quote,path)=>`from '${new URL(path,sourceURL).href}'`);
const previous=await import(`data:text/javascript;base64,${Buffer.from(oldSource).toString('base64')}`);
const geo=ring=>ring.map(([x,y])=>fromUTM([500000+x,5000000+y],32632));
const rectangle=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
function fixture({width=9,height=9,step=5,heightAt=(x,y)=>.125*x+.25*y,holes=false}={}){
 const x0=-(width-1)*step/2,y0=(height-1)*step/2;
 const model=createTerrainModel({acquiredAt:'2026-10-05T00:00:00.000Z',grid:{width,height,origin:[500000+x0,5000000+y0],step:[step,-step],values:Array.from({length:width*height},(_,i)=>Math.fround(heightAt(x0+(i%width)*step,y0-Math.floor(i/width)*step)))}});
 const rings=[rectangle(x0*.65,-y0*.65,-x0*.65,y0*.65),...(holes?[rectangle(-1,-1,1,1)]:[])];
 const domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:rings.map(geo)},budget:createTerrainBudget({kind:'cut'})});
 return {model,domain};
}
function compare(domain,levelM,{originalDomain=domain,ordinal=0}={}){
 const fastBudget=createTerrainBudget({kind:'cut'}),oldBudget=createTerrainBudget({kind:'cut'});
 const options={originalDomain,portionId:'source',ordinal};
 const actual=current.traceFinitePolylineContourLevel(domain,levelM,{...options,budget:fastBudget});
 const fast=fastBudget.usage();
 const oldStarted=oldBudget.usage().elapsedMs;
 const expected=previous.traceFinitePolylineContourLevel(domain,levelM,{...options,budget:oldBudget});
 assert.equal(JSON.stringify(actual),JSON.stringify(expected),'native knots, finite caps, source orientation and both coordinate arrays must be byte-identical');
 const old=oldBudget.usage();
 return {actual,fast,old:{...old,elapsedMs:old.elapsedMs-oldStarted}};
}

test('regular native face traversal avoids real graph allocations with identical saved source',t=>{
 const {domain}=fixture({width:25,height:25,heightAt:(x,y)=>2+.03125*x+.3125*y+.00005*x*y});
 const result=compare(domain,1.23456789);
 assert.equal(result.actual.axes.length,1);assert.deepEqual(result.actual.diagnostics,[]);
 assert.ok(result.old.nodeCount-result.fast.nodeCount>=250,JSON.stringify({fast:result.fast,old:result.old}));
 t.diagnostic(JSON.stringify({fast:result.fast,old:result.old,savedNodes:result.old.nodeCount-result.fast.nodeCount}));
});

test('regular plane crease and noisy contours retain original byte ordering over multiple grids',()=>{
 for(const [width,height,heightAt] of [[3,3,(x,y)=>.125*x+.25*y],[8,7,(x,y)=>.125*x+.25*y],[9,11,(x,y)=>(x<0?.0625:.375)*x+.25*y],[12,9,(x,y)=>.125*x+.25*y+.00013*x*y]]){
  const {domain}=fixture({width,height,heightAt,holes:true});
  for(const levelM of [-.87654321,.123456789,1.23456789])compare(domain,levelM,{ordinal:2});
 }
});

test('critical vertex levels and regular closed contours preserve original diagnostics',()=>{
 const plane=fixture();
 const critical=compare(plane.domain,0);
 assert.deepEqual(critical.fast.nodeCount,critical.old.nodeCount);
 const hill=fixture({width:9,height:9,heightAt:(x,y)=>x*x+y*y});
 const closed=compare(hill.domain,30.123456789);
 assert.ok(closed.actual.diagnostics.some(record=>record.reason==='closed-contour'));
});

test('current child scope does not change original finite source cap construction',()=>{
 const {model,domain:originalDomain}=fixture({width:11,height:11});
 const domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:[geo(rectangle(-3,-12,7,12))]},budget:createTerrainBudget({kind:'cut'})});
 const result=compare(domain,.123456789,{originalDomain});
 assert.equal(result.actual.axes.length,1);
});

test('actual canonical cut children retain the original byte-identical source',()=>{
 const {model,domain:originalDomain}=fixture({width:11,height:11,heightAt:(_x,y)=>.25*y});
 const ring=originalDomain.geometry.coordinates[0],project={geometry:ring,exclusions:[],rowSpacingM:3,plantSpacingM:1,postSpacingM:6,headlandWidthM:0,rowPortions:[{id:'source',geometry:[ring],mode:'inherited',orientationDeg:0}]},budget=createTerrainBudget({kind:'cut'});
 const passage=buildTerrainPassage({project,model,portionId:'source',sourceAxis:geo([[0,-22],[0,22]]),widthM:1.5,groupId:'source-walk-cut',budget});
 const scopes=deriveCanonicalCutScopes({project:{...project,exclusions:passage.exclusions},model,groupId:'source-walk-cut',budget});
 assert.equal(scopes.children.length,2);
 for(const child of scopes.children){const result=compare(child.domain,.123456789,{originalDomain});assert.equal(result.actual.axes.length,1);}
});
