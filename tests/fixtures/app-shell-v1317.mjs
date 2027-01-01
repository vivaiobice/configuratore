import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
const mobile=process.argv.includes('--mobile');
const {document,window}=parseHTML(readFileSync(new URL('../../index.html',import.meta.url),'utf8'));
// Linkedom supplies only a getter for select.value; browsers supply both.
const prototype=Object.getPrototypeOf(document.querySelector('select')),descriptor=Object.getOwnPropertyDescriptor(prototype,'value');
Object.defineProperty(prototype,'value',{get:descriptor.get,set(value){for(const option of this.options){if(option.value===String(value))option.setAttribute('selected','');else option.removeAttribute('selected');}},configurable:true});
const values=new Map(),localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
Object.assign(globalThis,{document,window,localStorage,Event:window.Event,CustomEvent:window.CustomEvent,location:{href:'https://example.test/',origin:'https://example.test',pathname:'/'},history:{replaceState(){}},matchMedia:query=>({matches:query.includes('max-width')?mobile:false,addEventListener(){},removeEventListener(){}}),requestAnimationFrame:fn=>setTimeout(fn,0),cancelAnimationFrame:clearTimeout,innerWidth:mobile?390:1280,innerHeight:900,addEventListener(){},scrollTo(){}});
window.matchMedia=globalThis.matchMedia;window.scrollTo=()=>{};window.localStorage=localStorage;window.HTMLElement.prototype.scrollIntoView=()=>{};
const errors=[];console.warn=()=>{};console.error=(...args)=>errors.push(args.map(String).join(' '));
const curveScenario=process.argv.includes('--curve');
if(curveScenario){
 const {createInitialState,mergeProjectState}=await import('../../src/state.js');
 const {saveDraft}=await import('../../src/storage.js');
 const geometry=[[8.1000,44.7000],[8.1008,44.7000],[8.1008,44.7006],[8.1000,44.7006],[8.1000,44.7000]];
 saveDraft(localStorage,mergeProjectState(createInitialState(),{geometry,orientationLocked:true}));
}
await import('../../src/app.js');await new Promise(resolve=>setTimeout(resolve,30));
const $=s=>document.querySelector(s);
function type(selector,value){const input=$(selector);input.dispatchEvent(new Event('focusin',{bubbles:true}));input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
assert.equal(document.querySelectorAll('#refinement-window').length,1);assert.equal(document.querySelectorAll('#project-undo,#project-redo').length,2);
assert.ok(mobile?$('#mobile-app .project-history-actions'):$('.map-top-controls .project-history-actions'));
if(curveScenario){
 const {loadDraft}=await import('../../src/storage.js');
 $('[data-refinement=curve]>summary').click();
 assert.equal($('#curve-add-button').disabled,false);
 $('#curve-add-button').click();
 assert.equal($('#curve-edit-button').getAttribute('aria-pressed'),'true');
 assert.equal($('#curve-edit-button').textContent,'Fine modifica');
 const project=loadDraft(localStorage).project,pointsBefore=project.rowCurvePoints;
 assert.ok(pointsBefore.length>0);
 $('.refinement-window-header button').click();
 assert.equal($('#curve-edit-button').textContent,'Modifica sulla mappa');
 assert.equal($('#curve-edit-button').getAttribute('aria-pressed'),'false');
 assert.deepEqual(loadDraft(localStorage).project.rowCurvePoints,pointsBefore);
 $('[data-refinement=curve]>summary').click();
 assert.equal($('#curve-edit-button').getAttribute('aria-pressed'),'false');
 assert.equal($('#curve-points-list .curve-point-card')!==null,true);
 $('#curve-edit-button').click();assert.equal($('#curve-edit-button').getAttribute('aria-pressed'),'true');
 $('#curve-edit-button').click();assert.equal($('#curve-edit-button').getAttribute('aria-pressed'),'false');
 console.log(JSON.stringify({ok:true,curveClosePreservesPoints:true}));process.exit(0);
}

type('#row-spacing','2.9');assert.equal($('#project-undo').disabled,false);$('#project-undo').click();assert.equal(Number($('#row-spacing').value),2.5);$('#project-redo').click();assert.equal(Number($('#row-spacing').value),2.9);
$('#add-field-button').click();assert.equal(Number($('#row-spacing').value),2.5);$('#project-undo').click();assert.equal(Number($('#row-spacing').value),2.9);$('#project-redo').click();assert.equal(Number($('#row-spacing').value),2.5);
if(!mobile){$('[data-refinement=curve]>summary').click();assert.ok($('#refinement-window').contains($('#curve-add-button')));$('.refinement-window-header button').click();assert.ok($('[data-refinement=curve]').contains($('#curve-add-button')));$('[data-refinement=soil]>summary').click();assert.ok($('#refinement-window').contains($('.soil-fixed-footer')));assert.match($('#soil-status').textContent,/disegna/);$('.refinement-window-header button').click();}
if(mobile){$('#mobile-active-field').click();$('#mobile-edit-parameters').click();$('[data-refinement=soil]>summary').click();assert.equal($('.mobile-sheet').dataset.section,'soil');assert.ok($('.mobile-sheet').contains($('#soil-layer-select')));$('#mobile-close-sheet').click();assert.ok($('#mobile-parameters-body').contains($('#soil-layer-select')));$('#mobile-cancel-field').click();}
assert.equal(errors.filter(message=>!message.includes('MapLibre GL non disponibile')&&!message.includes('ERR_UNSUPPORTED_ESM_URL_SCHEME')).length,0,errors.join('\n'));
console.log(JSON.stringify({ok:true,mobile,historyAcrossFields:true,expectedUnavailableServices:['MapLibre renderer','Cloud ESM SDK']}));
