import {actualTerrainContentKey} from './terrain-actual-content.js?v=1.3.16';
import {hydrateTerrainRows} from './terrain-row-mirror.js?v=1.3.16';
import {validTerrainRowPreview} from './terrain-row-preview.js?v=1.3.16';
import {DIRECTIONAL_SPACING_METHOD,DIRECTIONAL_SERVICE_METHOD} from './terrain-directional-certificate.js?v=1.3.16';
import {NATIVE_COPLANAR_SERVICE_METHOD,measureDomainSurfaceArea,sumMeasuredSurfaceAreas} from './terrain-surface-bands.js?v=1.3.16';
import {terrainInputHash,validateTerrainModel} from './terrain-model.js?v=1.3.16';
import {TERRAIN_CONTOUR_ALGORITHM_VERSION,TERRAIN_ENVELOPE_SCHEMA_VERSION,TERRAIN_PORTION_GEOMETRY_KEYS,TERRAIN_EXCLUSION_GEOMETRY_KEYS} from './terrain-contour-contracts.js?v=1.3.16';

import {SOURCE_DOMAIN_AXIS_CONVENTION,SOURCE_PARAMETER_OPERATION,validSourceAxisSchema,axisSourceHash} from './terrain-axis-geometry.js?v=1.3.16';
import {terrainSurfaceGroupsPresent,resolveTerrainExclusionGroups} from './terrain-exclusion-groups.js?v=1.3.16';
import {deriveCanonicalCutScopes,createCanonicalCutPhysicalDomain,canonicalCutDomainScope} from './terrain-canonical-domain.js?v=1.3.16';
import {createTerrainBudget} from './terrain-budget.js?v=1.3.16';
import {FINITE_POLYLINE_AXIS_CONVENTION,validFinitePolylineSourceAxisSchema} from './terrain-polyline-source.js?v=1.3.16';
import {createContourDomain} from './terrain-contour-domain.js?v=1.3.16';
import {measureContourAxes,rebuildLegacyFiniteCandidate,rebuildCertifiedNativeCandidate} from './terrain-contour-family.js?v=1.3.16';
import {resolveRowPortions} from './row-portions.js?v=1.3.16';
import {sourceManualRows,manualAxes,manualStraightIntent,preserveFlatManualQuantities} from './terrain-manual-axes.js?v=1.3.16';
import {groundSpaceManualAxes} from './terrain-ground-spacing.js?v=1.3.16';
import {calculateProject} from './project-calculator.js?v=1.3.16';
const clone=value=>JSON.parse(JSON.stringify(value));
// Successful validity belongs to one live operation allowance. Keys describe
// actual plain operands, including property descriptors; public digests and
// mutable returned results never enter the evidence store. Bound both entry
// count and retained key text, and leave each fresh budget with no evidence.
const successfulReplays=new WeakMap(),REPLAY_MEMO_MAX_ENTRIES=2,REPLAY_MEMO_MAX_KEY_CHARS=4*1024*1024;
const replayInputKeys=['polygon','geometry','exclusions','rowPortions','rowSpacingM','plantSpacingM','orientationDeg','rowCurvePoints','maintainRowEquidistance','postSpacingM','headlandWidthM'];
function replayContentKey(project,terrain,budget){
 if(!budget)return null;
 if(!['model','applied'].every(key=>{const descriptor=Object.getOwnPropertyDescriptor(terrain,key);return descriptor&&Object.hasOwn(descriptor,'value');}))return null;
 const projectOperands=Object.create(Object.getPrototypeOf(project));
 const effectiveOperands=Object.create(null);
 for(const key of replayInputKeys){
  budget.check();const descriptor=Object.getOwnPropertyDescriptor(project,key);
  if(!descriptor){if(key in project)return null;continue;}
  if(!Object.hasOwn(descriptor,'value'))return null;
  if(['rowSpacingM','plantSpacingM','orientationDeg','postSpacingM','headlandWidthM'].includes(key)&&descriptor.value!==null&&typeof descriptor.value==='object')return null;
  Object.defineProperty(projectOperands,key,descriptor);Object.defineProperty(effectiveOperands,key,descriptor);
 }
 const terrainOperands=Object.create(Object.getPrototypeOf(terrain));
 for(const key of ['model','applied','rowMirrorStorage']){budget.check();const descriptor=Object.getOwnPropertyDescriptor(terrain,key);if(descriptor)Object.defineProperty(terrainOperands,key,descriptor);}
 // Effective values retain the reader's historical defaults and inherited
 // operands; the raw projection separately retains signed zero, holes,
 // undefined values, extra array keys and descriptor/prototype distinctions.
 const key=actualTerrainContentKey({raw:projectOperands,effective:legacyTerrainInputs(effectiveOperands),terrain:terrainOperands},{budget});
 budget.check();return key;
}
function privateReplaySnapshot(project,terrain,budget,expectedKey){
 const raw=Object.create(Object.getPrototypeOf(project));
 for(const key of replayInputKeys){budget.check();const descriptor=Object.getOwnPropertyDescriptor(project,key);if(descriptor)Object.defineProperty(raw,key,descriptor);}
 const owner=Object.create(Object.getPrototypeOf(terrain));
 for(const key of ['model','applied'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(terrain,key));
 const copies=new WeakMap(),tuples=new Map();
 const copy=value=>{
  budget.check();if(!value||typeof value!=='object')return value;
  if(copies.has(value))return copies.get(value);
  const coordinate=Array.isArray(value)&&(value.length===2||value.length===3)&&Array.from({length:value.length},(_unused,index)=>Object.getOwnPropertyDescriptor(value,String(index))).every(descriptor=>descriptor&&Object.hasOwn(descriptor,'value')&&Number.isFinite(descriptor.value));
  // A frozen private snapshot can share exact ordinary numeric tuples across
  // duplicated row/source mirrors. Count only the nodes actually allocated;
  // raw descriptor distinctions and signed zero remain in the lossless key.
  const tupleKey=coordinate&&Reflect.ownKeys(value).length===value.length+1?actualTerrainContentKey(value,{budget}):null;
  if(tupleKey!==null&&tuples.has(tupleKey)){const tuple=tuples.get(tupleKey);copies.set(value,tuple);return tuple;}
  if(coordinate)budget.check(1);
  const result=Array.isArray(value)?[]:Object.create(Object.getPrototypeOf(value));copies.set(value,result);
  for(const key of Reflect.ownKeys(value)){
   budget.check();const descriptor=Object.getOwnPropertyDescriptor(value,key);
   if(!descriptor||!Object.hasOwn(descriptor,'value'))throw new TypeError('Unsupported mutable replay operand.');
   Object.defineProperty(result,key,{...descriptor,value:copy(descriptor.value)});
  }
  if(tupleKey!==null)tuples.set(tupleKey,result);
  return result;
 };
 const snapshot=copy(raw);
 Object.defineProperty(snapshot,'terrain',{value:copy(owner),enumerable:true,writable:true,configurable:true});
 if(replayContentKey(snapshot,snapshot.terrain,budget)!==expectedKey)throw new TypeError('Replay operands changed while taking the private snapshot.');
 const frozen=new WeakSet(),freeze=value=>{
  budget.check();if(!value||typeof value!=='object'||frozen.has(value))return;
  frozen.add(value);for(const key of Reflect.ownKeys(value))freeze(Object.getOwnPropertyDescriptor(value,key).value);
  Object.freeze(value);
 };
 freeze(snapshot);
 budget.check();return snapshot;
}
function rememberSuccessfulReplay(budget,key,resultKey){
 if(!budget||key===null||resultKey===null||key.length+resultKey.length>REPLAY_MEMO_MAX_KEY_CHARS)return;
 let entries=successfulReplays.get(budget);
 if(!entries){entries=[];successfulReplays.set(budget,entries);}
 const previous=entries.findIndex(entry=>entry.key===key);if(previous>=0)entries.splice(previous,1);
 entries.push({key,resultKey});
 while(entries.length>REPLAY_MEMO_MAX_ENTRIES||entries.reduce((sum,value)=>sum+value.key.length+value.resultKey.length,0)>REPLAY_MEMO_MAX_KEY_CHARS)entries.shift();
}
// Inspect the actual serialized payload without recursively walking the stack
// or first allocating a flattened coordinate list. Aliases are visited once per
// occurrence, as JSON copies them; only an active-path revisit is a cycle.
function* payloadValues(value){
 if(Array.isArray(value)){for(let index=0;index<value.length;index++)yield value[index];}
 else for(const key in value)if(Object.hasOwn(value,key))yield value[key];
}
function inspectPayload(value,budget,chargeCoordinates=false){
 if(!budget)return;
 const path=new WeakSet(),stack=[];
 let current=value;
 for(;;){
  budget.check();
  if(current&&typeof current==='object'){
   if(path.has(current))throw new RangeError('Ciclo nei dati del disegno terreno.');
   if(chargeCoordinates&&Array.isArray(current)&&current.length>=2&&current.length<=3&&current.every(Number.isFinite))budget.check(1);
   path.add(current);stack.push({value:current,values:payloadValues(current)});
  }
  let next;
  while(stack.length){
   budget.check();
   const frame=stack.at(-1);next=frame.values.next();
   if(!next.done)break;
   path.delete(frame.value);stack.pop();
  }
  if(!stack.length)return;
  current=next.value;
 }
}
function hasModernNativeMarkers(values,budget){
 const stack=[...values],seen=new WeakSet();
 while(stack.length){
  budget?.check();const value=stack.pop();
  if(!value||typeof value!=='object'||seen.has(value))continue;
  seen.add(value);
  for(const key of Object.keys(value)){
   budget?.check();
   if(['axisGeometryConvention','axisScopeRecipe','terrainScopeRecipe','groundSpacing','axisOperation','serviceMethod','spacingCertificateMethod'].includes(key)||key==='coordinateRole'&&value[key]==='render-export-preview')return true;
   stack.push(value[key]);
  }
 }
 return false;
}
function checkedHash(value,budget){
 inspectPayload(value,budget);
 budget?.check();const hash=terrainInputHash(value);budget?.check();return hash;
}
// Keep the historical projection byte-for-byte in meaning. In particular, raw
// portions/exclusions include every saved key and are never normalized here.
export function legacyTerrainInputs(p){return {polygon:p.polygon??p.geometry,exclusions:p.exclusions??[],rowSpacingM:Number(p.rowSpacingM),plantSpacingM:Number(p.plantSpacingM),orientationDeg:Number(p.orientationDeg)||0,rowCurvePoints:p.rowCurvePoints??[],rowPortions:p.rowPortions??[],maintainRowEquidistance:p.maintainRowEquidistance!==false,postSpacingM:p.postSpacingM==null?null:Number(p.postSpacingM),headlandWidthM:p.headlandWidthM==null?null:Number(p.headlandWidthM)};}
export function legacyTerrainDesignInputHash(project,model){return terrainInputHash({modelHash:model.contentHash,...legacyTerrainInputs(project)});}
const select=(value,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(value,key)).map(key=>[key,value[key]]));
function geometryInputs(project,budget){
 budget?.check();
 const input=legacyTerrainInputs(project);
 return {...input,rowPortions:input.rowPortions.map(portion=>{budget?.check();return select(portion,TERRAIN_PORTION_GEOMETRY_KEYS);}),exclusions:input.exclusions.map(exclusion=>{budget?.check();return Array.isArray(exclusion)?{geometry:exclusion}:select(exclusion,TERRAIN_EXCLUSION_GEOMETRY_KEYS);})};
}
export function terrainGeometryInputHash(project,model){return terrainInputHash({modelHash:model.contentHash,...geometryInputs(project)});}
function envelopeHash(applied,budget){
 const contents={inputs:applied.inputs,result:applied.result,portionResults:applied.portionResults,validation:applied.validation};
 // Schema-free archives deliberately do not bind algorithmVersion.
 return checkedHash(Object.hasOwn(applied,'schemaVersion')?{schemaVersion:applied.schemaVersion,algorithmVersion:applied.algorithmVersion,...contents}:contents,budget);
}
export function hashTerrainEnvelope(applied){return envelopeHash(applied);}
/** @returns {import('./terrain-contour-contracts.js?v=1.3.16').AppliedEnvelopeV2} */
export function createContourEnvelope({project,model,result,portionResults,validation,budget}){
 budget?.check();
 const inputs=geometryInputs(project,budget);
 // These are the only four deep copies made here. Precharge every coordinate
 // occurrence before the first copy; the encoded model/grid is not copied.
 for(const payload of [inputs,result,portionResults,validation])inspectPayload(payload,budget,true);
 const inputHash=checkedHash({modelHash:model.contentHash,...inputs},budget);
 const copy=value=>{budget?.check();const copied=clone(value);budget?.check();return copied;};
 const applied={schemaVersion:TERRAIN_ENVELOPE_SCHEMA_VERSION,algorithmVersion:TERRAIN_CONTOUR_ALGORITHM_VERSION,inputHash,inputs:copy(inputs),result:copy(result),portionResults:copy(portionResults),validation:copy(validation),resultHash:checkedHash(result,budget)};
 applied.snapshotHash=envelopeHash(applied,budget);
 budget?.check();
 return applied;
}
export function invalidTerrainResult(message){return {terrainStatus:'invalid',terrainMessage:message,quantityBasis:'invalid',surfaceRowLinearM:null,rows:[],portions:[],areaM2:null,netAreaM2:null,headlandAreaM2:null,excludedAreaM2:null,perimeterM:null,vertexCount:null,rowCount:null,rowLinearM:null,horizontalRowLinearM:null,surfaceAreaM2:null,surfaceNetAreaM2:null,simulatedPlants:null,theoreticalPlants:null,commercialPlants25:null,headPosts:null,intermediatePosts:null,totalPosts:null};}
const invalid=invalidTerrainResult;
function canonicalRecipeDomains(project,applied,model,suppliedBudget,actualGroups){
 const scopes=new Map(),groups=new Map(),claimed=new Map(),budget=suppliedBudget??createTerrainBudget({kind:'cut'});
 // Real marked groups exist independently of submitted child records. Derive
 // each once, including a group whose entire submitted child set is omitted.
 for(const group of actualGroups?.groups??[]){
  budget.check();
  // Literal shape-edited groups retain their established replay route. Only
  // native domain-intersection owners prescribe a complete canonical child set.
  if(group.owner.surfaceGeometryConvention!=='domain-intersection')continue;
  groups.set(group.groupId,deriveCanonicalCutScopes({project,model,groupId:group.groupId,budget}));
  claimed.set(group.groupId,new Set());
 }
 for(const portion of project.rowPortions??[]){
  suppliedBudget?.check();
  if(!Object.hasOwn(portion,'terrainScopeRecipe'))continue;
  budget.check();
  const recipe=portion.terrainScopeRecipe;
  if(recipe?.kind!=='canonical-cut-child-1'||typeof recipe.groupId!=='string'||!recipe.groupId||typeof recipe.componentKey!=='string'||!recipe.componentKey||Object.keys(recipe).some(key=>!['kind','groupId','componentKey'].includes(key))||scopes.has(portion.id))throw new RangeError('Unknown or duplicate canonical child recipe');
  if(!groups.has(recipe.groupId)){
   if(actualGroups)throw new RangeError('Canonical child refers to an absent actual group');
   groups.set(recipe.groupId,deriveCanonicalCutScopes({project,model,groupId:recipe.groupId,budget}));
   claimed.set(recipe.groupId,new Set());
  }
  const child=groups.get(recipe.groupId).children.find(child=>child.componentKey===recipe.componentKey),keys=claimed.get(recipe.groupId);
  if(!child||keys.has(recipe.componentKey))throw new RangeError('Missing or duplicate actual canonical child component');
  let rawCount=0,resultCount=0;
  for(const saved of project.rowPortions??[]){budget.check();if(saved.id===portion.id)rawCount++;}
  for(const saved of applied.portionResults??[]){budget.check();if(saved.id===portion.id)resultCount++;}
  if(rawCount!==1||resultCount!==1)throw new RangeError('Canonical child requires one unique supplied raw record and result');
  budget.check();keys.add(recipe.componentKey);scopes.set(portion.id,child.domain);
 }
 for(const [groupId,derived] of groups){
  budget.check();
  const keys=claimed.get(groupId);
  if(keys.size!==derived.children.length||derived.children.some(child=>!keys.has(child.componentKey)))throw new RangeError('Actual canonical group child set is incomplete');
 }
 for(const saved of applied.portionResults??[]){
  suppliedBudget?.check();
  const recipe=saved.design?.axisScopeRecipe;
  if(recipe&&groups.has(recipe.groupId)&&!scopes.has(saved.id))throw new RangeError('Canonical group result has no unique submitted child');
 }
 return {domains:scopes,groups};
}
function validAxisRecipeEnvelope(project,applied,model,canonicalDomains,budget,canonicalGroups){
 const hash=value=>checkedHash(value,budget);
 const portions=applied.portionResults??[];
 let finiteBudget,originalDomain,currentPortions;
 const rebuiltDomains=new Map();
 const validateNativeFamily=(portion,domain)=>{
  finiteBudget??=budget??createTerrainBudget({kind:'cut'});
  const b=finiteBudget,h=value=>checkedHash(value,b),design=portion.design;
  rebuiltDomains.set(portion.id,domain);
  const marked=design.serviceMethod!==undefined||design.spacingCertificateMethod!==undefined||portion.coverage?.serviceMethod!==undefined||portion.coverage?.serviceQualification!==undefined||portion.validation?.method===DIRECTIONAL_SPACING_METHOD;
  const rebuild=marked?rebuildCertifiedNativeCandidate:rebuildLegacyFiniteCandidate;
  const rebuilt=rebuild({domain,originalDomain,axes:design.axes,spacingM:Number(project.rowSpacingM),headlandWidthM:Math.max(0,Number(project.headlandWidthM)||0),rowPreview:design.rowPreview??null,budget:b});
  if(!rebuilt.valid)return false;
  const serviceMethod=rebuilt.coverage.serviceMethod;
  if(marked){
   if(![DIRECTIONAL_SERVICE_METHOD,NATIVE_COPLANAR_SERVICE_METHOD].includes(serviceMethod)||design.serviceMethod!==serviceMethod||portion.coverage?.serviceMethod!==serviceMethod||portion.coverage?.serviceQualification!=='certified-conservative-distance-to-row-subset')return false;
   if(design.spacingCertificateMethod!==(rebuilt.validation.method===DIRECTIONAL_SPACING_METHOD?DIRECTIONAL_SPACING_METHOD:undefined))return false;
  }else if(serviceMethod!==undefined)return false;
  const validation={valid:true,method:rebuilt.validation.method,automaticSpacing:true,maxElevationDeviationM:rebuilt.validation.maxElevationDeviationM,
   minimumSpacingLowerM:rebuilt.validation.lowerM,maximumSpacingUpperM:rebuilt.validation.upperM,errorBoundM:rebuilt.validation.errorBoundM,
   coverageComplete:rebuilt.validation.coverage.complete,headlandSubset:rebuilt.validation.headlandSubset};
  for(const [key,value] of Object.entries(validation))if(h(portion.validation?.[key])!==h(value))return false;
  if(h(rebuilt.rows)!==h(portion.rows??[])||h(rebuilt.coverage.servedAreaM2)!==h(portion.coverage?.servedAreaM2)||h(rebuilt.coverage.areaBoundsM2)!==h(portion.coverage?.areaBoundsM2))return false;
  const reference=portion.coverage?.referenceAreaM2;
  if(!(reference>0)||portion.coverage?.basis!=='surface-after-explicit-exclusions-before-headlands'||h(portion.coverage.percent)!==h(100*rebuilt.coverage.servedAreaM2/reference))return false;
  for(const row of rebuilt.rows){
   b.check();
   const matches=(applied.result.rows??[]).filter(saved=>saved.fragmentId===row.fragmentId&&saved.axisId===row.axisId&&saved.portionId===row.portionId);
   if(matches.length!==1||h(matches[0])!==h(row))return false;
  }
  return true;
 };
 const validateGround=portion=>{
  const design=portion.design,marker=design.groundSpacing;
  if(design.mode!=='measure'||marker?.algorithmVersion!=='native-manual-ground-spacing-1'||design.modelHash!==model.contentHash||design.crs!==model.crs||Object.hasOwn(design,'axisGeometryConvention'))return false;
  finiteBudget??=budget??createTerrainBudget({kind:'measure'});
  const b=finiteBudget,h=value=>checkedHash(value,b),input=legacyTerrainInputs(project);
  const raw=input.rowPortions.filter(saved=>saved.id===portion.id);
  if(raw.length!==1||h(raw[0].terrainDesign)!==h(design))return false;
  currentPortions??=resolveRowPortions({...input,budget:b});
  const actual=currentPortions.filter(saved=>saved.id===portion.id);if(actual.length!==1||canonicalDomains.has(portion.id))return false;
  const domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:actual[0].geometry},budget:b});
  if(h(design.axisScopeGeometry)!==h(domain.geometry))return false;
  const references=sourceManualRows(input,actual[0],b),axes=manualAxes(input,actual[0],references,Number(model.crs.split(':')[1]),b);
  const geometryXY={type:'MultiPolygon',coordinates:[...new Set(domain.boundaries.map(boundary=>boundary.polygonIndex))].map(id=>domain.boundaries.filter(boundary=>boundary.polygonIndex===id).map(boundary=>boundary.coordinatesXY))};
  const rebuilt=groundSpaceManualAxes({model,axes,manualStraight:manualStraightIntent(actual[0]),geometryXY,rowSpacingM:input.rowSpacingM,portionId:portion.id,budget:b});
  if(h(rebuilt.axes)!==h(design.axes)||h(rebuilt.validation)!==h(marker.validation))return false;
  originalDomain??=createContourDomain({model,geometry:{type:'Polygon',coordinates:[input.polygon]},budget:b});
  const measured=measureContourAxes({domain:originalDomain,physicalDomain:domain,axes:rebuilt.axes,headlandWidthM:Math.max(0,input.headlandWidthM??0),budget:b});
  // Certify the actual flat support before retaining legacy coordinates and
  // quantities; a submitted quantity label cannot bypass native replay.
  if(portion.quantityBasis==='certified-flat-legacy'){
   if(rebuilt.validation.method!=='native-flat-legacy-spacing'||input.headlandWidthM)return false;
   const legacy=calculateProject({...input,terrain:null});
   const expected=legacy.rows.filter(row=>row.portionId===portion.id||currentPortions.length===1);
   if(expected.length!==measured.rows.length)return false;
   measured.rows=preserveFlatManualQuantities(measured.rows,expected);
  }
  if(h(measured.rows)!==h(portion.rows??[]))return false;
  if(h((applied.result.rows??[]).filter(row=>row.portionId===portion.id))!==h(measured.rows))return false;
  for(const row of measured.rows){
   b.check();const saved=(applied.result.rows??[]).filter(candidate=>candidate.fragmentId===row.fragmentId&&candidate.axisId===row.axisId&&candidate.portionId===row.portionId);
   if(saved.length!==1||h(saved[0])!==h(row))return false;
  }
  return true;
 };
 const validateFinite=portion=>{
  const design=portion.design;
  if(Object.hasOwn(design,'rowPreview')&&!validTerrainRowPreview(design.rowPreview))return false;
  finiteBudget??=budget??createTerrainBudget({kind:'cut'});
  const b=finiteBudget,h=value=>checkedHash(value,b);
  if(design.modelHash!==model.contentHash||design.crs!==model.crs||!Array.isArray(design.axes)||!design.axes.length||design.axes.some(axis=>axis.axisGeometryConvention!==FINITE_POLYLINE_AXIS_CONVENTION||axis.axisOperation||!validFinitePolylineSourceAxisSchema(axis,b)||axis.portionId!==portion.id)||new Set(design.axes.map(axis=>axis.axisId)).size!==design.axes.length)return false;
  const raw=(project.rowPortions??[]).filter(saved=>saved.id===portion.id);
  if(raw.length!==1||!raw[0].terrainDesign||h(raw[0].terrainDesign)!==h(design))return false;
  originalDomain??=createContourDomain({model,geometry:{type:'Polygon',coordinates:[project.polygon??project.geometry]},budget:b});
  if(h(design.originalAxisScopeGeometry)!==h(originalDomain.geometry))return false;
  let domain=canonicalDomains.get(portion.id);
  if(domain){
   if(h(design.axisScopeRecipe)!==h(canonicalCutDomainScope(domain).recipe))return false;
  }else{
   if(Object.hasOwn(design,'axisScopeRecipe'))return false;
   currentPortions??=resolveRowPortions({...legacyTerrainInputs(project),budget:b});
   const actual=currentPortions.filter(saved=>saved.id===portion.id);
   if(actual.length!==1)return false;
   domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:actual[0].geometry},budget:b});
  }
  if(h(design.axisScopeGeometry)!==h(domain.geometry))return false;
  // Both modern and unmarked historical policies reconstruct their actual
  // complete native geometry. Removing labels cannot skip the legacy oracle.
  return validateNativeFamily(portion,domain);
 };
 for(const saved of project.rowPortions??[]){
  budget?.check();
  const design=saved.terrainDesign;
  if(!design)continue;
  if(Object.hasOwn(design,'groundSpacing')||Object.hasOwn(design,'axisGeometryConvention')||(design.axes??[]).some(axis=>Object.hasOwn(axis,'axisGeometryConvention'))){
   const matches=portions.filter(portion=>portion.id===saved.id);
   if(matches.length!==1||hash(design)!==hash(matches[0].design))return false;
  }
 }
 for(const portion of portions){
  budget?.check();
  const design=portion.design??{};
  if(Object.hasOwn(design,'rowPreview')&&design.axisGeometryConvention!==FINITE_POLYLINE_AXIS_CONVENTION)return false;
  if(Object.hasOwn(design,'groundSpacing')){if(!validateGround(portion))return false;continue;}
  const markers=(design.axes??[]).filter(axis=>Object.hasOwn(axis,'axisGeometryConvention'));
  if(design.axisGeometryConvention===FINITE_POLYLINE_AXIS_CONVENTION){if(!validateFinite(portion))return false;continue;}
  if(Object.hasOwn(design,'axisGeometryConvention')&&design.axisGeometryConvention!==SOURCE_DOMAIN_AXIS_CONVENTION)return false;
  if(!markers.length){
   if(Object.hasOwn(design,'axisGeometryConvention')||Object.hasOwn(design,'axisScopeRecipe')||(portion.rows??[]).some(row=>row.axisOperation||row.coordinateRole==='render-export-preview'))return false;
   continue;
  }
  if(design.axisGeometryConvention!==SOURCE_DOMAIN_AXIS_CONVENTION||markers.length!==design.axes.length||design.modelHash!==model.contentHash||design.crs!==model.crs||!design.axisScopeGeometry||!design.originalAxisScopeGeometry)return false;
  const canonical=canonicalDomains.get(portion.id);
  if(Object.hasOwn(design,'axisScopeRecipe')&&!canonical||canonical&&!Object.hasOwn(design,'axisScopeRecipe'))return false;
  if(canonical&&(hash(design.axisScopeRecipe)!==hash(canonicalCutDomainScope(canonical).recipe)||hash(design.axisScopeGeometry)!==hash(canonical.geometry)))return false;
  const scopeHash=canonical?canonicalCutDomainScope(canonical).scopeHash:hash(design.axisScopeGeometry),originalScopeHash=hash(design.originalAxisScopeGeometry);
  const saved=(project.rowPortions??[]).find(p=>p.id===portion.id)?.terrainDesign;
  if(!saved||hash(saved)!==hash(design))return false;
  const ids=new Set();
  for(const axis of markers){
   budget?.check();
   if(!validSourceAxisSchema(axis)||axis.axisOperation||ids.has(axis.axisId)||axis.portionId!==portion.id)return false;
   ids.add(axis.axisId);
   const binding=axis.axisGeometryBinding;
   if(binding.modelHash!==model.contentHash||binding.crs!==model.crs||binding.scopeHash!==scopeHash||binding.originalScopeHash!==originalScopeHash)return false;
  }
  for(const row of portion.rows??[]){
   budget?.check();
   const axis=markers.find(axis=>axis.axisId===row.axisId),operation=row.axisOperation;
   if(!axis||row.coordinateRole!=='render-export-preview'||!operation||operation.sourceHash!==axisSourceHash(axis))return false;
   if(![SOURCE_DOMAIN_AXIS_CONVENTION,SOURCE_PARAMETER_OPERATION].includes(operation.kind))return false;
   if(operation.kind===SOURCE_PARAMETER_OPERATION&&!validSourceAxisSchema({...axis,axisOperation:{kind:operation.kind,intervals:operation.intervals}}))return false;
   for(const key of ['modelHash','crs','scopeHash','originalScopeHash'])if(operation[key]!==axis.axisGeometryBinding[key])return false;
   const resultRow=applied.result.rows.find(r=>r.fragmentId===row.fragmentId&&r.axisId===row.axisId&&r.portionId===row.portionId);
   if(!resultRow||hash(resultRow)!==hash(row))return false;
  }
  finiteBudget??=budget??createTerrainBudget({kind:'cut'});
  const b=finiteBudget;
  originalDomain??=createContourDomain({model,geometry:{type:'Polygon',coordinates:[project.polygon??project.geometry]},budget:b});
  if(hash(design.originalAxisScopeGeometry)!==hash(originalDomain.geometry))return false;
  let domain=canonical;
  if(!domain){
   currentPortions??=resolveRowPortions({...legacyTerrainInputs(project),budget:b});
   const actual=currentPortions.filter(saved=>saved.id===portion.id);
   if(actual.length!==1)return false;
   domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:actual[0].geometry},budget:b});
  }
  if(hash(design.axisScopeGeometry)!==hash(domain.geometry)||!validateNativeFamily(portion,domain))return false;
 }
 if(portions.some(portion=>[SOURCE_DOMAIN_AXIS_CONVENTION,FINITE_POLYLINE_AXIS_CONVENTION].includes(portion.design?.axisGeometryConvention))){
  finiteBudget??=budget??createTerrainBudget({kind:'cut'});
  const b=finiteBudget;
  currentPortions??=resolveRowPortions({...legacyTerrainInputs(project),budget:b});
  const actualDomain=portion=>{
   const known=canonicalDomains.get(portion.id)??rebuiltDomains.get(portion.id);
   if(known)return known;
   const domain=createContourDomain({model,geometry:{type:'Polygon',coordinates:portion.geometry},budget:b});
   rebuiltDomains.set(portion.id,domain);return domain;
  };
  const area=domain=>measureDomainSurfaceArea({domain,budget:b,areaMode:canonicalCutDomainScope(domain)?'coplanar-patches':'per-face'});
  const currentReference=()=>currentPortions.map(actualDomain).map(area).reduce((sum,value)=>sum+value.areaM2,0);
  const cutReference=groupId=>{
   const selected=currentPortions.find(portion=>portion.terrainScopeRecipe?.groupId===groupId);
   if(!selected)return null;
   // Canonical child-set validation already derived this actual owner's
   // pre-road physical scope from the same frozen operands. Reuse that live
   // owner domain rather than construct the identical region a second time.
   const derived=canonicalGroups.get(groupId);
   if(derived){
    let originalSources=0;
    for(const portion of project.rowPortions??[]){b.check();if(portion.id===derived.owner.scopePortionId&&++originalSources>1)throw new RangeError('Ambiguous original owner source identity');}
   }
   const physical=derived?.physicalDomain??createCanonicalCutPhysicalDomain({project,model,scopePortionId:selected.id,groupId,budget:b});
   const referenceDomains=[physical,...currentPortions.filter(portion=>portion.terrainScopeRecipe?.groupId!==groupId).map(portion=>canonicalDomains.get(portion.id)??createCanonicalCutPhysicalDomain({project,model,scopePortionId:portion.id,budget:b}))];
   return sumMeasuredSurfaceAreas(referenceDomains.map(area),{budget:b}).areaM2;
  };
  let referenceAreaM2;
  if(applied.validation?.method==='canonical-cut-independent-contour-families'){
   // The latest cut's automatic children identify the actual pre-road owner.
   // Earlier untouched foreign results may keep their own historical reference.
   const automatic=applied.validation.automaticPortionIds;
   if(!Array.isArray(automatic)||!automatic.length)return false;
   const selected=automatic.map(id=>currentPortions.find(portion=>portion.id===id));
   const groupId=selected[0]?.terrainScopeRecipe?.groupId;
   if(!groupId||selected.some(portion=>portion?.terrainScopeRecipe?.groupId!==groupId))return false;
   referenceAreaM2=cutReference(groupId);
  }else if(applied.validation?.method==='contour-family-and-manual-native-measurement')referenceAreaM2=currentReference();
  else if(applied.validation?.method==='saved-baseline-and-retained-applied-portions'){
   // A restored historical baseline retains its original aggregation policy.
   // Reconstruct the available current/pre-road bases instead of trusting its
   // stored positive denominator or rewriting untouched foreign summaries.
   const groupIds=[...new Set(currentPortions.map(portion=>portion.terrainScopeRecipe?.groupId).filter(Boolean))];
   for(const groupId of groupIds){const value=cutReference(groupId);if(value===applied.result.coverage?.referenceAreaM2){referenceAreaM2=value;break;}}
   referenceAreaM2??=currentReference();
  }
  else return false;
  const coverage=applied.result.coverage,reference=coverage?.referenceAreaM2;
  const served=portions.every(portion=>Number.isFinite(portion.coverage?.servedAreaM2))?portions.reduce((sum,portion)=>sum+portion.coverage.servedAreaM2,0):null;
  if(!(reference>0)||hash(reference)!==hash(referenceAreaM2)||coverage.basis!=='surface-after-explicit-exclusions-before-headlands'||hash(coverage.servedAreaM2)!==hash(served)||hash(coverage.percent)!==hash(served===null?null:100*served/reference))return false;
  // A cut identifies its freshly evaluated children. Ordinary archives with
  // multiple native cut groups can retain earlier foreign references; a sole
  // portion or a field without native cut history has no such ambiguity.
  const currentReferenceIds=applied.validation?.method==='canonical-cut-independent-contour-families'?applied.validation.automaticPortionIds:
   !canonicalDomains.size||portions.length===1?portions.filter(portion=>portion.validation?.automaticSpacing).map(portion=>portion.id):[];
  if(portions.some(portion=>currentReferenceIds.includes(portion.id)&&portion.coverage?.referenceAreaM2!==reference))return false;
 }
 if(portions.some(portion=>Object.hasOwn(portion.design??{},'groundSpacing'))&&hash(applied.result.rows)!==hash(portions.flatMap(portion=>portion.rows??[])))return false;
 // An unknown marker cannot hide solely in the aggregate result.
 for(const row of applied.result.rows??[]){
  budget?.check();
  if(Object.hasOwn(row,'axisGeometryConvention')&&![SOURCE_DOMAIN_AXIS_CONVENTION,FINITE_POLYLINE_AXIS_CONVENTION].includes(row.axisGeometryConvention))return false;
  if(row.axisOperation||row.coordinateRole==='render-export-preview'){
   const saved=portions.flatMap(p=>p.rows??[]).find(r=>r.fragmentId===row.fragmentId&&r.axisId===row.axisId&&r.portionId===row.portionId);
   if(!saved||hash(saved)!==hash(row))return false;
  }
 }
 return true;
}
export function readTerrainEnvelope(project,{budget}={}){
 budget?.check();
 const requestedProject=project;
 try{project=hydrateTerrainRows(project,{budget});}catch(error){if(error?.status==='budget-exceeded')throw error;return invalid('Geometria terreno applicata non valida.');}
 let terrain=project?.terrain;if(!terrain)return null;
 let applied=terrain.applied;
 if(applied&&Object.hasOwn(applied,'schemaVersion')&&applied.schemaVersion!==TERRAIN_ENVELOPE_SCHEMA_VERSION)return invalid('Versione del disegno terreno non supportata.');
 try{
  const v2=applied&&Object.hasOwn(applied,'schemaVersion');
  if(!v2&&hasModernNativeMarkers([project.rowPortions,applied?.portionResults,applied?.result?.rows],budget))return invalid('Il disegno nativo richiede una versione verificata aggiornata.');
  const replayKey=replayContentKey(project,terrain,budget);
  if(budget&&replayKey===null)return invalid('Dati del disegno terreno non supportati per la verifica.');
  const callerProject=project;
  const requestedTerrain=Object.getOwnPropertyDescriptor(requestedProject,'terrain');
  const requestedKey=budget&&requestedProject!==project&&requestedTerrain&&Object.hasOwn(requestedTerrain,'value')?replayContentKey(requestedProject,requestedTerrain.value,budget):null;
  const currentKey=()=>{
   if(requestedKey!==null){const owner=Object.getOwnPropertyDescriptor(requestedProject,'terrain');if(!owner||!Object.hasOwn(owner,'value')||replayContentKey(requestedProject,owner.value,budget)!==requestedKey)return null;}
   const descriptor=Object.getOwnPropertyDescriptor(callerProject,'terrain');
   return descriptor&&Object.hasOwn(descriptor,'value')?replayContentKey(callerProject,descriptor.value,budget):null;
  };
  const copyResult=()=>{inspectPayload(applied.result,budget,true);budget?.check();const result=clone(applied.result);budget?.check();return result;};
  budget?.check();
  const prior=replayKey!==null?successfulReplays.get(budget)?.find(entry=>entry.key===replayKey):null;
  if(prior){
   const result=copyResult();
   if(currentKey()!==replayKey||actualTerrainContentKey(result,{budget})!==prior.resultKey)return invalid('Il disegno terreno è cambiato durante la verifica.');
   return result;
  }
  if(budget){project=privateReplaySnapshot(project,terrain,budget,replayKey);terrain=project.terrain;applied=terrain.applied;}
  const inputHash=(input,model)=>checkedHash({modelHash:model.contentHash,...(v2?geometryInputs(input,budget):legacyTerrainInputs(input))},budget);
  // Active validators and hashes can traverse nested archived data. Inspect
  // their actual operands with the caller deadline before invoking them.
  if(budget){
   inspectPayload(terrain.model,budget);
   inspectPayload(v2?geometryInputs(project,budget):legacyTerrainInputs(project),budget);
   inspectPayload(applied,budget);
  }
  budget?.check();
  let actualGroups=null;
  if(terrainSurfaceGroupsPresent(project.exclusions)){
   if(!v2)return invalid('I gruppi di passaggi richiedono un disegno terreno verificato aggiornato.');
   actualGroups=resolveTerrainExclusionGroups({exclusions:project.exclusions,field:project.polygon??project.geometry,...(budget?{budget}:{})});
  }
  budget?.check();
  if(!validateTerrainModel(terrain.model).valid||!applied?.validation?.valid||!applied.result||applied.inputHash!==inputHash(project,terrain.model))return invalid('Terreno da ricalcolare: dati o parametri modificati.');
  budget?.check();
  if(applied.snapshotHash!==envelopeHash(applied,budget)||applied.resultHash!==checkedHash(applied.result,budget)||!Array.isArray(applied.result.rows)||applied.result.terrainStatus!=='applied'||v2&&applied.inputHash!==inputHash(applied.inputs,terrain.model))return invalid('Geometria terreno applicata non valida.');
  if(!v2&&(project.rowPortions??[]).some(p=>Object.hasOwn(p,'terrainScopeRecipe')))return invalid('Versione della porzione terreno non supportata.');
  const canonical=v2?canonicalRecipeDomains(project,applied,terrain.model,budget,actualGroups):{domains:new Map(),groups:new Map()};
  if(v2&&!validAxisRecipeEnvelope(project,applied,terrain.model,canonical.domains,budget,canonical.groups))return invalid('Convenzione o provenienza degli assi terreno non valida.');
  const result=copyResult();
  if(budget&&currentKey()!==replayKey)return invalid('Il disegno terreno è cambiato durante la verifica.');
  rememberSuccessfulReplay(budget,replayKey,actualTerrainContentKey(result,{budget}));
  return result;
 }catch(error){if(budget&&error?.status==='budget-exceeded')throw error;return invalid('Geometria terreno applicata non valida.');}
}

function chargeSavedInputCopy(value,budget){
 if(!budget)return;
 const seen=new WeakSet(),stack=[value];
 while(stack.length){
  budget.check();const item=stack.pop();if(!item||typeof item!=='object'||seen.has(item))continue;seen.add(item);
  if(Array.isArray(item)&&item.length>=2&&item.length<=3&&item.every(Number.isFinite))budget.check(1);
  for(const key of Reflect.ownKeys(item)){budget.check();const descriptor=Object.getOwnPropertyDescriptor(item,key);if(descriptor?.enumerable&&Object.hasOwn(descriptor,'value'))stack.push(descriptor.value);}
 }
}
export function readTerrainSavedAndLive(project,{budget,liveRequired=true}={}){
 const actualProject=project;
 project=hydrateTerrainRows(project,{budget});
 budget?.check();
 const operand=(object,key)=>{if(!budget)return object?.[key];const descriptor=object&&Object.getOwnPropertyDescriptor(object,key);if(descriptor&&!Object.hasOwn(descriptor,'value'))throw new TypeError('Unsupported saved terrain inputs for a bounded replay copy.');return descriptor?.value;};
 const actualOwner=operand(actualProject,'terrain'),actualProjectKey=actualTerrainContentKey(actualProject,{budget});
 const terrain=operand(project,'terrain'),applied=operand(terrain,'applied'),actualInputs=operand(applied,'inputs');
 if(!actualInputs)return {savedValid:false,liveResult:null};
 if(budget&&actualTerrainContentKey(actualInputs,{budget})===null)throw new TypeError('Unsupported saved terrain inputs for a bounded replay copy.');
 chargeSavedInputCopy(actualInputs,budget);
 const saved={...structuredClone(actualInputs),terrain};budget?.check();
 const needsLive=()=>(typeof liveRequired==='function'?liveRequired():liveRequired)===true;
 let equal=false;
 const projectKey=actualTerrainContentKey(project,{budget});
 if(projectKey!==null&&actualTerrainContentKey(saved,{budget})!==null&&saved.terrain===terrain){
  const v2=Object.hasOwn(applied,'schemaVersion'),projectInput=v2?geometryInputs(project,budget):legacyTerrainInputs(project),savedInput=v2?geometryInputs(saved,budget):legacyTerrainInputs(saved);
  const liveKey=actualTerrainContentKey(projectInput,{budget}),savedKey=actualTerrainContentKey(savedInput,{budget});
  equal=liveKey!==null&&savedKey!==null&&liveKey===savedKey;
  if(equal&&terrainSurfaceGroupsPresent(project.exclusions))equal=actualTerrainContentKey(project.exclusions,{budget})===actualTerrainContentKey(saved.exclusions,{budget});
 }
 if(equal){
  const sharedResult=readTerrainEnvelope(project,{budget}),savedValid=sharedResult?.terrainStatus==='applied';
  if(!savedValid)return {savedValid,liveResult:sharedResult};
  if(!needsLive())return {savedValid,liveResult:null};
  const liveResult=actualProjectKey!==null&&operand(actualProject,'terrain')===actualOwner&&actualTerrainContentKey(actualProject,{budget})===actualProjectKey&&project.terrain===terrain&&actualTerrainContentKey(project,{budget})===projectKey?sharedResult:readTerrainEnvelope(actualProject,{budget});
  return {savedValid,liveResult};
 }
 const savedResult=readTerrainEnvelope(saved,{budget}),savedValid=savedResult?.terrainStatus==='applied';
 return {savedValid,liveResult:savedValid&&needsLive()?readTerrainEnvelope(actualProject,{budget}):null};
}
