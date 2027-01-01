import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createRefinementWindows} from '../src/refinement-windows.js';
import {createProjectHistory} from '../src/exclusion-variants.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function fixture(){const {document}=parseHTML(html);globalThis.document=document;let mobile=false;const events=[];const ui=createRefinementWindows({document,isMobile:()=>mobile,onOpen:key=>events.push(['open',key]),onClose:key=>events.push(['close',key])});return {document,ui,events,mobile(){mobile=true;},$:s=>document.querySelector(s)};}

test('sidebar selection opens one map window, preserves live controls and restores them on close',()=>{
 const c=fixture(),{$}=c,orientation=$('#orientation'),curve=$('#curve-add-button');let changes=0;orientation.addEventListener('input',()=>changes++);
 $('[data-refinement=portions]>summary').click();assert.equal(c.ui.active,'portions');assert.ok($('.refinement-window').contains(orientation));assert.ok($('[data-refinement=portions]').classList.contains('refinement-selected'));
 orientation.value='25';orientation.dispatchEvent(new c.document.defaultView.Event('input',{bubbles:true}));assert.equal(changes,1);
 $('[data-refinement=curve]>summary').click();assert.equal(c.ui.active,'curve');assert.ok($('#refinement-portions-body').contains(orientation));assert.ok($('[data-refinement=portions]').contains(orientation));assert.ok($('.refinement-window').contains(curve));assert.equal(orientation.value,'25');
 assert.equal($('.refinement-window-body').children.length,1);
 $('.refinement-window-header button').click();assert.equal($('.refinement-window').hidden,true);assert.ok($('[data-refinement=curve]').contains(curve));assert.equal($('[data-refinement=curve]>summary').getAttribute('aria-expanded'),'false');
});
test('map exclusion entry opens its own window without reinserting exclusions in Affina',()=>{
 const c=fixture(),{$}=c;$('#manage-exclusions-button').click();assert.equal(c.ui.active,'exclusions');assert.ok($('.refinement-window').contains($('#exclusion-list')));assert.equal($('.advanced-body [data-refinement=exclusions]'),null);assert.equal($('#manage-exclusions-button').getAttribute('aria-pressed'),'true');c.ui.close();assert.ok($('#exclusion-management-home').contains($('#exclusion-list')));
});
test('soil disclosure title and fixed footer remain the original nodes across desktop openings',()=>{
 const c=fixture(),{$}=c,footer=$('.soil-fixed-footer'),selector=$('#soil-layer-select');c.ui.open('soil');assert.ok($('.refinement-window-body').contains(footer));assert.ok(!$('.soil-scroll').contains(footer));assert.equal($('#soil-analyze'),null);assert.equal($('#soil-button'),null);c.ui.close();c.ui.open('soil');assert.equal($('.soil-fixed-footer'),footer);assert.equal($('#soil-layer-select'),selector);
});
test('desktop window routing does not steal mobile menu actions',()=>{const c=fixture();c.mobile();c.$('[data-refinement=curve]>summary').click();assert.equal(c.ui.active,null);assert.equal(c.$('.refinement-window').hidden,true);});
test('history retains 50 edits and restores full project fields across add/remove operations',()=>{
 const h=createProjectHistory();let project={activeFieldId:'one',fields:[{id:'one',orientationDeg:0}]};
 for(let i=1;i<=55;i++){const next={...project,fields:[{id:'one',orientationDeg:i}]};h.record(project,next,'owner/project');project=next;}
 let steps=0,next;while((next=h.move('undo',project,'owner/project'))){project=next;steps++;}assert.equal(steps,50);assert.equal(project.fields[0].orientationDeg,5);
 const added={...project,activeFieldId:'two',fields:[...project.fields,{id:'two',orientationDeg:10}]};h.record(project,added,'owner/project');assert.equal(h.move('undo',added,'owner/project').fields.length,1);assert.deepEqual(h.move('redo',project,'owner/project'),added);
});
test('typing and range input group into one action, a new branch clears redo',()=>{
 const h=createProjectHistory();h.record({angle:0},{angle:1},'scope',{group:'drag'});h.record({angle:1},{angle:2},'scope',{group:'drag'});assert.deepEqual(h.move('undo',{angle:2},'scope'),{angle:0});assert.equal(h.status('scope').redo,true);h.record({angle:0},{angle:3},'scope');assert.equal(h.status('scope').redo,false);
});

test('compressed history snapshots hydrate certified terrain without changing any verified row',async()=>{
 const [{appliedTerrainField},{serializeTerrainSnapshot},{ensureProjectFields},{calculateProject},{fieldCalculationInputs}]=await Promise.all([import('./fixtures/terrain-field.mjs'),import('../src/terrain-serialization.js'),import('../src/fields.js'),import('../src/project-calculator.js'),import('../src/field-calculation-inputs.js')]);
 const {field}=appliedTerrainField(),before=ensureProjectFields({fields:[field],activeFieldId:field.id}),after=ensureProjectFields({fields:[{...field,postSpacingM:6}],activeFieldId:field.id});
 const h=createProjectHistory({encode:serializeTerrainSnapshot,decode:value=>ensureProjectFields(JSON.parse(value))});h.record(before,after,'owner/project');const restored=h.move('undo',after,'owner/project');
 const actual=calculateProject(fieldCalculationInputs(restored));assert.equal(actual.terrainStatus,'applied');assert.deepEqual(actual.rows,calculateProject(fieldCalculationInputs(before)).rows);
});

test('terrain source disclosure occupies the eighth summary slot and does not leave an extra source row',async()=>{
 const {createTerrainCoreMount}=await import('../src/terrain-core-presentation.js');const c=fixture(),{$}=c;
 const source={id:'fixture',label:'Regione Piemonte',license:'CC BY 4.0'};
 const mount=createTerrainCoreMount({document:c.document,getController:()=>null,getProject:()=>({}),getMetrics:()=>null,isEnabled:()=>true});
 mount.render({canAdapt:true,actualMode:'manual',model:{source}});assert.ok($('#summary-source-slot .terrain-source'));assert.equal($('#terrain-summary .terrain-source'),null);assert.ok($('#summary-source-slot').textContent.includes('CC BY 4.0'));
 mount.render({canAdapt:false,actualMode:'manual'});assert.equal($('#summary-source-slot').children.length,0);mount.destroy();
});
