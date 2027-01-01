import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {toggleExclusion,createProjectHistory} from '../src/exclusion-variants.js';
import {createInitialState,mergeProjectState} from '../src/state.js';
import {calculateProject} from '../src/project-calculator.js';
import {resolveRowPortions,updateRowPortion} from '../src/row-portions.js';
import {fieldCalculationInputs} from '../src/field-calculation-inputs.js';
import {ensureProjectFields} from '../src/fields.js';
import {buildCloudSnapshot,snapshotToFieldRows} from '../src/cloud-project-model.js';
import {appliedTerrainField} from './fixtures/terrain-field.mjs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/l-shaped-portions.json',import.meta.url)));
function state(){return mergeProjectState(createInitialState(),{...fixture,geometry:fixture.polygon,rowPortions:resolveRowPortions(fixture)});}

test('cut toggle changes real topology and restores independent portion designs after save/reload',()=>{
 let current=state();const id=current.project.rowPortions[0].id;
 current=mergeProjectState(current,{rowPortions:updateRowPortion(current.project.rowPortions,id,{orientationDeg:38,rowCurvePoints:[{t:.5,offsetM:2}]})});
 const before=calculateProject(fieldCalculationInputs(current.project));assert.equal(before.portions.length,2);
 const saved=structuredClone(current.project.rowPortions),roadId=current.project.exclusions[0].id;
 current=mergeProjectState(current,toggleExclusion(current.project,roadId));
 assert.equal(current.project.exclusions.length,0);assert.equal(calculateProject(fieldCalculationInputs(current.project)).portions.length,1);
 current={...current,project:ensureProjectFields(JSON.parse(JSON.stringify(current.project)))};
 current=mergeProjectState(current,toggleExclusion(current.project,roadId));
 assert.deepEqual(current.project.rowPortions,saved);
 assert.deepEqual(calculateProject(fieldCalculationInputs(current.project)).rows,before.rows);
 assert.equal(current.project.disabledExclusions.length,0);
 const snapshot=buildCloudSnapshot(current,()=>before),rows=snapshotToFieldRows(snapshot,'project','owner');
 assert.ok(rows[0].design_data.exclusionVariants.length);
});

test('passage members toggle atomically, unaffected exclusions remain active',()=>{
 const p={...state().project,exclusions:[{id:'a',passageGroupId:'g'},{id:'b',passageGroupId:'g'},{id:'c'}]};
 const off={...p,...toggleExclusion(p,'a')};assert.deepEqual(off.exclusions.map(x=>x.id),['c']);assert.equal(off.disabledExclusions.length,2);
 const on={...off,...toggleExclusion(off,'b')};assert.deepEqual(on.exclusions,p.exclusions);
});

test('changed field geometry does not revive a stale terrain or portion snapshot',()=>{
 const p=state().project,id=p.exclusions[0].id;
 const off={...p,...toggleExclusion(p,id)};off.geometry=off.geometry.map(([x,y])=>[x+.001,y]);
 const on=toggleExclusion(off,id);assert.equal(on.terrain,null);assert.deepEqual(on.rowPortions,[]);
});

test('certified terrain is removed for changed exclusions and replays after exact restoration and cloud save',()=>{
 const {field:base}=appliedTerrainField();
 const g=base.geometry,x=g[0][0],y=g[0][1];
 const exclusion={id:'probe',type:'area',geometry:[[x,y],[x+.00002,y],[x+.00002,y+.00002],[x,y+.00002],[x,y]]};
 const {field:p}=appliedTerrainField(undefined,{exclusions:[exclusion]});
 const before=calculateProject(fieldCalculationInputs(p));assert.equal(before.terrainStatus,'applied');
 const off={...p,...toggleExclusion(p,'probe')};assert.equal(off.terrain,null);
 const on={...off,...toggleExclusion(off,'probe')};assert.deepEqual(on.terrain,p.terrain);
 const after=calculateProject(fieldCalculationInputs(on));assert.equal(after.terrainStatus,'applied');assert.deepEqual(after.rows,before.rows);
 const stored=buildCloudSnapshot(mergeProjectState(createInitialState(),off),()=>({}));assert.ok(stored.fields[0].exclusionVariants.length);
});

test('undo/redo stores immutable designs and cannot cross field or owner scopes',()=>{
 const history=createProjectHistory(),a={exclusions:[],rowCurvePoints:[]},b={...a,rowCurvePoints:[{t:.5,offsetM:2}]};
 history.record(a,b,'owner/project/field');a.exclusions.push({id:'later'});
 const undone=history.move('undo',b,'owner/project/field');assert.deepEqual(undone.exclusions,[]);
 assert.deepEqual(history.move('redo',undone,'owner/project/field'),b);
 assert.equal(history.move('undo',b,'other/project/field'),null);
 assert.equal(history.move('undo',b,'owner/project/field'),null);
});
