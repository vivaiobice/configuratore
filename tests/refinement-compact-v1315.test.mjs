import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {rowPortionEditorState,renderRowPortionPicker} from '../src/row-portion-editor.js';
const fixture=JSON.parse(await readFile(new URL('./fixtures/l-shaped-portions.json',import.meta.url),'utf8'));
const singleProject={...fixture,geometry:fixture.polygon,exclusions:[],rowPortions:[]};
const splitProject={...fixture,geometry:fixture.polygon,rowPortions:[]};
function surface(){return parseHTML('<details data-refinement="portions"><summary><span class="refinement-title">Porzioni</span></summary><section id="picker"></section></details><div id="mobile-app"><button data-refinement-section="portions" aria-pressed="true"><svg></svg></button><strong id="mobile-sheet-title">Porzioni</strong></div>').document;}
test('single and split field headings, selector and active mobile labels follow the actual portion count',()=>{
 const document=surface(),picker=document.querySelector('#picker'),title=document.querySelector('.refinement-title'),rail=document.querySelector('[data-refinement-section]');let chosen;
 const before=JSON.stringify([singleProject,splitProject]);
 for(const [project,label,hidden] of [[singleProject,'Orientamento filari',true],[splitProject,'Porzioni',false],[singleProject,'Orientamento filari',true]]){
  const state=rowPortionEditorState(project);
  renderRowPortionPicker(picker,state,id=>chosen=id);
  assert.equal(title.textContent,label);assert.equal(picker.hidden,hidden);
  assert.equal(rail.getAttribute('aria-label'),label);assert.equal(rail.title,label);
  assert.equal(document.querySelector('#mobile-sheet-title').textContent,label);
  assert.ok(rail.querySelector('svg'),'changing labels preserves the tool icon');
  if(!hidden){assert.equal(picker.querySelectorAll('button:not([data-portion-clear])').length,state.portions.length);picker.querySelector('button').click();assert.equal(chosen,state.portions[0].id);}
 }
 assert.equal(JSON.stringify([singleProject,splitProject]),before,'presentation never changes the saved field');
});
test('one explicitly stored portion keeps its local curve editable after a formerly neutral selection',()=>{
 const project={...singleProject,rowPortions:[{id:'single-local',geometry:[fixture.polygon],mode:'local',orientationDeg:35,rowCurvePoints:[{id:'curve-1',position:.5,offsetM:2}],maintainRowEquidistance:true}]};
 const state=rowPortionEditorState(project,'__none__');
 assert.equal(state.portions.length,1);assert.equal(state.selectionEmpty,false);assert.equal(state.active.id,'single-local');assert.equal(state.orientationDeg,35);assert.equal(state.points.length,1);
 const document=surface();renderRowPortionPicker(document.querySelector('#picker'),state,()=>{});assert.equal(document.querySelector('#picker').hidden,true);
});
test('no geometry and overview refreshes keep orientation heading without exposing a phantom portion picker',()=>{
 const document=surface();renderRowPortionPicker(document.querySelector('#picker'),{enabled:false},()=>{});
 assert.equal(document.querySelector('.refinement-title').textContent,'Orientamento filari');assert.equal(document.querySelector('#picker').hidden,true);
});
