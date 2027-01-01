import {resolveRowPortions,updateRowPortion,portionAtCoordinate} from './row-portions.js?v=1.3.18';
import {normalizeRowCurvePoints,curvePointToLonLat,lonLatToCurvePoint,getRowCurveSegments} from './row-curves.js?v=1.3.18';
import {nextCurveControlPoint} from './row-curve-control-state.js';
export const NO_ROW_PORTION='__none__';

export function rowPortionEditorState(project={},activeId=null,resolved=null){
 const portions=resolved??resolveRowPortions({...project,polygon:project.geometry});
 const enabled=portions.length>1||(portions.length>0&&Boolean(project.rowPortions?.length));
 const selectionEmpty=enabled&&portions.length>1&&activeId===NO_ROW_PORTION;
 const active=enabled&&!selectionEmpty?(portions.find(p=>p.id===activeId)??portions[0]):null;
 const local=active?.mode==='local';
 return {enabled,portions,active,selectionEmpty,orientationDeg:active?.orientationDeg??project.orientationDeg,
  points:selectionEmpty?[]:active?(local?normalizeRowCurvePoints(active.rowCurvePoints):[]):normalizeRowCurvePoints(project.rowCurvePoints),
  maintainRowEquidistance:(active??project).maintainRowEquidistance!==false,
  context:{polygon:active?.geometry[0]??project.geometry,orientationDeg:active?.orientationDeg??project.orientationDeg,exclusions:active?[]:(project.exclusions??[])}};
}

export function rowPortionDesignPatch(project,activeId,patch){
 const state=rowPortionEditorState(project,activeId);
 if(state.selectionEmpty)return {};
 return state.active?{rowPortions:updateRowPortion(state.portions,state.active.id,patch)}:patch;
}

// The local guide's bounding-box centre may lie outside a concave component or
// in a hole. Start at its interior anchor; later additions prefer free positions.
export function nextPortionCurvePoint(portion,points=[],id){
 const polygon=portion.geometry[0],orientationDeg=portion.orientationDeg;
 const context={polygon,orientationDeg},target=nextCurveControlPoint(points,getRowCurveSegments(context),id);
 const valid=point=>portionAtCoordinate([portion],curvePointToLonLat({...context,point}))&&points.every(p=>Math.abs(p.position-point.position)>=.001);
 if(points.length&&valid(target))return target;
 const candidates=[portion.anchor];
 const xs=polygon.map(p=>p[0]),ys=polygon.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 for(let y=1;y<20;y++)for(let x=1;x<20;x++)candidates.push([minX+(maxX-minX)*x/20,minY+(maxY-minY)*y/20]);
 const controls=candidates.filter(c=>c&&portionAtCoordinate([portion],c)).map(coordinate=>normalizeRowCurvePoints([lonLatToCurvePoint({...context,coordinate,id})])[0]).filter(p=>p&&valid(p));
 if(points.length)controls.sort((a,b)=>Math.abs(a.position-target.position)-Math.abs(b.position-target.position));
 return controls[0]??null;
}

export function renderRowPortionPicker(container,state,onSelect){
 if(!container)return;
 const multiple=(state.portions?.length??0)>1;
 const label=multiple?'Porzioni':'Orientamento filari',document=container.ownerDocument;
 const title=container.closest('[data-refinement="portions"]')?.querySelector('.refinement-title')??document.querySelector('.advanced-body [data-refinement="portions"] .refinement-title');
 if(title)title.textContent=label;
 for(const tool of document.querySelectorAll('[data-refinement-section="portions"]')){
  tool.title=label;tool.setAttribute('aria-label',label);
  if(tool.getAttribute('aria-pressed')==='true'){const heading=document.querySelector('#mobile-sheet-title');if(heading)heading.textContent=label;}
 }
 container.replaceChildren();container.hidden=!state.enabled||!multiple&&!state.active?.conflict&&state.active?.mode!=='inherited';
 if(container.hidden)return;
 if(multiple){
 const heading=document.createElement('strong');heading.textContent='Porzione da progettare';container.append(heading);
 const group=document.createElement('div');group.className='row-portion-buttons';group.setAttribute('role','group');group.setAttribute('aria-label','Porzione da progettare');
 for(const portion of state.portions){const button=document.createElement('button');button.type='button';button.textContent=portion.label;button.dataset.portionId=portion.id;button.setAttribute('aria-pressed',String(portion.id===state.active?.id));button.addEventListener('click',()=>onSelect(portion.id));group.append(button);}
 const clear=document.createElement('button');clear.type='button';clear.className='row-portion-clear';clear.dataset.portionClear='';clear.dataset.portionId=NO_ROW_PORTION;clear.setAttribute('aria-label','Mostra tutte le porzioni');clear.title='Mostra tutte le porzioni';clear.setAttribute('aria-pressed',String(state.selectionEmpty===true));clear.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16v16H4zM8 12h8"/></svg>';clear.addEventListener('click',()=>onSelect(NO_ROW_PORTION));group.append(clear);
 container.append(group);
 }
 if(state.selectionEmpty){const note=document.createElement('p');note.className='row-portion-note';note.textContent='Campo completo. Scegli una porzione per modificarne direzione e curvatura.';container.append(note);}
 if(state.active?.mode==='inherited'){const copy=document.createElement('p');copy.className='row-portion-note';copy.textContent='Disegno precedente mantenuto. Modifica direzione o aggiungi un punto per progettare questa porzione.';container.append(copy);}
 if(state.active?.conflict){const copy=document.createElement('p');copy.className='row-portion-conflict';copy.setAttribute('role','status');copy.textContent=`Porzioni unite: mantenuto il disegno di ${state.active.label}. Le altre curve non sono state unite. Modifica direzione o curva per confermare questo disegno.`;container.append(copy);}
}
