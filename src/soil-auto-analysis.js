import {normalizeSoilProfile,soilProfileIsCurrent} from './soil.js?v=55.3';
const themes=new Set(['texture','limestone','drainage','reaction']);
const signature=context=>JSON.stringify([context.ownerId,context.projectId,context.fieldId,context.geometry]);
// A late result must never attach to a different owner, project or perimeter.
export function createSoilAutoAnalysis({getContext,getProfile,analyze,setLayer=()=>{},apply,onStatus=()=>{},onResult=()=>{}}){
 let epoch=0;
 function cancel(){epoch++;}
 async function request(theme='texture',{refresh=false}={}){
  if(!themes.has(theme))return null;
  const version=++epoch,context=structuredClone(getContext()),key=signature(context);
  setLayer(theme);
  if(!Array.isArray(context.geometry)||context.geometry.length<4){onResult(null,theme);onStatus('Seleziona o disegna un campo per analizzarne il suolo.');return null;}
  const current=getProfile();const cartographic=current?.cartographic??current;
  if(!refresh&&soilProfileIsCurrent(current,context.geometry)&&cartographic?.[theme]){onResult({...cartographic,layer:theme,description:cartographic[theme]},theme);onStatus('Dati cartografici del campo · indicativi');return current;}
  onResult(null,theme);onStatus('Consultazione dei dati del suolo…');
  let result;
  try{result=await analyze(context.geometry,{refresh});}catch(error){if(version===epoch&&signature(getContext())===key)onStatus('Dati del suolo temporaneamente non disponibili. Riapri Suolo per riprovare.');return null;}
  if(version!==epoch||signature(getContext())!==key)return null;
  if(!result){onStatus('Nessun dato disponibile per questo tema e campo. Riapri Suolo per riprovare.');return null;}
  const raw=result.cartographic??result,previous=getProfile();
  const old=soilProfileIsCurrent(previous,context.geometry)?(previous?.cartographic??previous):{};
  const populated=Object.fromEntries(Object.entries(raw).filter(([,value])=>value!==null&&value!==undefined));
  const merged=normalizeSoilProfile({cartographic:{...old,...populated,layer:theme},labAnalysis:previous?.labAnalysis??null});
  if(!merged)return null;
  apply(merged);onResult(raw,theme);onStatus(`${raw.samples||1} punti consultati · dato indicativo`);return merged;
 }
 return {request,cancel};
}
