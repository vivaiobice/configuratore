import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createRefinementWindows} from '../src/refinement-windows.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../refinement-windows.css',import.meta.url),'utf8');
const curveCss=readFileSync(new URL('../refinement-cards.css',import.meta.url),'utf8');
function fixture(){
 const {document,window}=parseHTML(html);const calls=[];let mobile=false;
 const ui=createRefinementWindows({document,isMobile:()=>mobile,onOpen:k=>calls.push(['open',k]),onClose:k=>calls.push(['close',k])});
 const $=s=>document.querySelector(s);
 const pointer=(selector,name,relatedTarget=null,pointerType='mouse')=>{
  const event=new window.Event(name);Object.defineProperties(event,{relatedTarget:{value:relatedTarget},pointerType:{value:pointerType}});$(selector).dispatchEvent(event);
 };
 return {$,ui,pointer,calls,setMobile:()=>mobile=true};
}
test('popup takes the same column; original fixed summary is not inside the retracting scroll area',()=>{
 const {$,ui}=fixture(),summary=$('#map-summary'),scroll=$('#config-panel-scroll'),shell=$('.app-shell');
 assert.equal(summary.parentElement,scroll.parentElement);assert.ok(!scroll.contains(summary));
 ui.open('curve');assert.ok(shell.classList.contains('refinement-open'));assert.equal(scroll.inert,true);
 assert.equal($('#refinement-sidebar-toggle').hidden,false);assert.equal($('#refinement-sidebar-edge').hidden,false);
 assert.equal($('#refinement-window').hidden,false);assert.equal($('#refinement-window').inert,false);
 ui.close();assert.ok(!shell.classList.contains('refinement-open'));assert.equal(scroll.inert,false);assert.equal($('#map-summary'),summary);assert.equal($('#refinement-sidebar-toggle').hidden,true);
});
test('mouse reveals by the left edge, keeps menu open across the tab, and retracts outside; popup remains live',()=>{
 const {$,ui,pointer}=fixture();ui.open('curve');const curve=$('#curve-add-button');
 pointer('#refinement-sidebar-edge','pointerenter');assert.equal(ui.sidebarRevealed,true);assert.ok($('.app-shell').classList.contains('refinement-sidebar-revealed'));assert.equal($('#config-panel-scroll').inert,false);assert.equal($('#refinement-window').inert,true);
 pointer('#refinement-sidebar-edge','pointerleave',$('#config-panel-scroll'));assert.equal(ui.sidebarRevealed,true);
 pointer('#config-panel-scroll','pointerleave',$('#map'));assert.equal(ui.sidebarRevealed,false);assert.equal($('#refinement-window').inert,false);assert.equal($('#curve-add-button'),curve);
});
test('touch/keyboard tab toggles the menu and switching directly from revealed menu restores the popup',()=>{
 const {$,ui,pointer,calls}=fixture();ui.open('curve');
 pointer('#refinement-sidebar-toggle','pointerenter',null,'touch');assert.equal(ui.sidebarRevealed,false);
 $('#refinement-sidebar-toggle').click();assert.equal(ui.sidebarRevealed,true);
 pointer('#config-panel-scroll','pointerleave',$('#map'));assert.equal(ui.sidebarRevealed,true);
 $('#refinement-sidebar-toggle').click();assert.equal(ui.sidebarRevealed,false);
 $('#refinement-sidebar-toggle').click();$('[data-refinement=material]>summary').click();assert.equal(ui.sidebarRevealed,false);assert.equal(ui.active,'material');
 assert.deepEqual(calls,[['open','curve'],['close','curve'],['open','material']]);
 $('.refinement-window-header button').click();assert.equal(ui.active,null);
});
test('top controls share a flex row and bottom notices share a dock; curve action rules align all five controls',()=>{
 const {$}=fixture();assert.ok($('.map-top-controls').contains($('#map-field-select')));assert.ok($('.map-top-controls').contains($('#project-undo')));assert.ok($('.map-top-controls').contains($('#map-search-button')));
 assert.ok($('.map-bottom-dock').contains($('#map-status')));assert.ok($('.map-bottom-dock').contains($('#soil-legend')));assert.ok($('.map-bottom-dock').contains($('#map-add-field-button')));
 assert.match(css,/\.desktop-map-tools \.map-top-controls\{[^}]*display:flex[^}]*flex-wrap:wrap/s);
 assert.match(css,/\.map-wrap>\.map-bottom-dock\{[^}]*right:82px[^}]*display:flex/s);
 assert.match(css,/\.refinement-window\{[^}]*max-height:calc\(100% - var\(--summary-height\)/s);
 assert.match(curveCss,/\.row-curve-heading\{[^}]*flex-direction:column/s);
 assert.match(curveCss,/\.row-curve-heading small\{white-space:nowrap/);
 assert.match(curveCss,/#curve-edit-button,#curve-reset-button,#terrain-curve-controls \.terrain-curve-modes>\.terrain-curve-action\)\{[^}]*height:44px;min-height:44px/s);
});
