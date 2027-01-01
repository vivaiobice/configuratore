import {packTerrainRowMirror,hydrateTerrainRows} from './terrain-row-mirror.js?v=1.3.18';
// Inactive exclusions never enter calculation or terrain proof inputs.
const clone=value=>structuredClone(value);
const designKeys=['rowPortions','orientationDeg','orientationLocked','rowCurvePoints','maintainRowEquidistance','terrain'];
function key(project,exclusions){return JSON.stringify([project.geometry,project.rowSpacingM,project.plantSpacingM,project.headlandWidthM,project.postSpacingM,exclusions]);}
export function toggleExclusion(project,id){
 const active=project.exclusions??[],inactive=project.disabledExclusions??[];
 const target=[...active,...inactive].find(item=>item.id===id);
 if(!target)throw new RangeError('Area esclusa non disponibile.');
 const same=item=>item.id===id || Boolean(target.passageGroupId&&item.passageGroupId===target.passageGroupId);
 const disabling=active.some(same);
 const exclusions=disabling?active.filter(item=>!same(item)):[...active,...inactive.filter(same)];
 const disabledExclusions=disabling?[...inactive,...active.filter(same)]:inactive.filter(item=>!same(item));
 // Canonical ordering makes re-enabling a passage reproduce its exact input.
 const order=[...(project.exclusionOrder??[]),...[...active,...inactive].map(item=>item.id)].filter((id,index,list)=>list.indexOf(id)===index);
 exclusions.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
 const currentKey=key(project,active),nextKey=key(project,exclusions);
 const variants=(project.exclusionVariants??[]).filter(item=>item.key!==currentKey);
 const design=Object.fromEntries(designKeys.map(name=>[name,clone(project[name]??(name==='terrain'?null:name==='rowPortions'||name==='rowCurvePoints'?[]:project[name]))]));
 variants.push({key:currentKey,design:packTerrainRowMirror(design)});
 const saved=variants.find(item=>item.key===nextKey);
 return {exclusions,disabledExclusions,exclusionOrder:order,exclusionVariants:variants,...(saved?hydrateTerrainRows(clone(saved.design)):{terrain:null,rowPortions:[]})};
}

export function createProjectHistory({limit=50,encode=clone,decode=clone}={}){
 let undo=[],redo=[],scope=null,lastGroup=null;
 const ensure=value=>{if(value!==scope){scope=value;undo=[];redo=[];lastGroup=null;}};
 return {
  record(before,after,currentScope,{group=null}={}){ensure(currentScope);if(JSON.stringify(before)===JSON.stringify(after))return;if(!group||group!==lastGroup){undo.push(encode(before));if(undo.length>limit)undo.shift();}lastGroup=group;redo=[];},
  move(direction,current,currentScope){ensure(currentScope);lastGroup=null;const from=direction==='undo'?undo:redo,to=direction==='undo'?redo:undo;if(!from.length)return null;to.push(encode(current));return decode(from.pop());},
  status(currentScope){ensure(currentScope);return {undo:undo.length>0,redo:redo.length>0};},
  clear(){scope=null;undo=[];redo=[];lastGroup=null;}
 };
}
