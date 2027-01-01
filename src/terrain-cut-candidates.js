import {createTerrainBudget} from './terrain-budget.js?v=1.3.16';
import {validateTerrainModel} from './terrain-model.js?v=1.3.16';
import {readAcquiredNativeSupport} from './terrain-contour-domain.js?v=1.3.16';
import {fromUTM,toUTM} from './coordinate-system.js?v=1.3.16';
import {exactDomain,Q,ZERO,ONE,add,sub,mul,div,cmp,sign,pointKey,numberBounds,sqrtBounds,
 vsub,vadd,scale,dot,cross,mid,in01,inRegion,segmentIntersection,at,unique} from './terrain-exact.js?v=1.3.16';

const unsupported=reason=>Object.assign(new Error(reason),{status:'selection-unresolved',reason});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const nativePoint=p=>p.slice(0,2);
const orderedPoints=(a,b)=>cmp(a[0],b[0])||cmp(a[1],b[1]);
// Point strata can pass directly between native triangles at a common vertex.
// This is localization adjacency, never a reconstructed transport proof.
const nativeTouch=(a,b)=>a.id===b.id||a.vertexIds.some(id=>b.vertexIds.includes(id));

// A cheap UI hint over the actual preselector's recognized witness schemas.
// No grid is decoded, canonical domain constructed, or geometry certified.
// Actual native identity, adjacency and passage eligibility remain SEARCH work.
export function hasTerrainCutConvergence({diagnostics,portionId,model}={}){
 if(typeof portionId!=='string'||!portionId||!Array.isArray(diagnostics?.portions))return false;
 if(['budget-exceeded','timeout','cancelled','worker-error','worker-unavailable','invalid-transport','uncovered','invalid-input','unsupported-operation','unsupported-algorithm','stale-context','elevation'].includes(diagnostics.status))return false;
 let faceCount=null;
 if(model!==undefined){
  const width=model?.grid?.width,height=model?.grid?.height;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2)return false;
  faceCount=2*(width-1)*(height-1);
  if(!Number.isSafeInteger(faceCount)||faceCount<=0)return false;
 }
 const validId=id=>Number.isSafeInteger(id)&&id>=0&&(faceCount===null||id<faceCount);
 let eligible=false;
 for(const portion of diagnostics.portions){
  if(portion?.portionId!==portionId)continue;
  if(portion.candidates!==undefined&&!Array.isArray(portion.candidates))return false;
  for(const candidate of portion.candidates??[]){
   if(candidate?.valid!==false)continue;
   const records=candidate.validation?.critical;
   if(records!==undefined&&!Array.isArray(records))return false;
   for(const record of records??[]){
    if(!['too-close','too-far'].includes(record?.reason)||!['exact-affine-interior-witness','continuous-surface-path'].includes(record.proof))continue;
    const approach=record.proof==='continuous-surface-path';
    if(approach&&record.reason!=='too-close')continue;
    const ids=approach?[record.sourceFaceId,record.targetFaceId]:record.seedFaceIds,path=approach?[]:record.itinerary;
    // The numerical preselector rejects the entire heuristic when an eligible
    // witness is malformed, even if another recognized witness looks usable.
    if(!Array.isArray(ids)||!ids.length||!Array.isArray(path)||!approach&&!path.length||!ids.every(validId)||!path.every(validId))return false;
    eligible=true;
   }
  }
 }
 return eligible;
}

function collectWitnesses(diagnostics,portionId,kernel,budget,unresolved){
 const witnesses=[];
 for(const portion of diagnostics?.portions??[]){
  budget.check();if(portion.portionId!==portionId)continue;
  for(const candidate of portion.candidates??[]){
   budget.check();if(candidate.valid!==false)continue;
   for(const record of candidate.validation?.critical??[]){
    budget.check();
    if(!['too-close','too-far'].includes(record.reason)||!['exact-affine-interior-witness','continuous-surface-path'].includes(record.proof))continue;
    const approach=record.proof==='continuous-surface-path';
    if(approach&&record.reason!=='too-close')continue;
    if(approach)budget.check(2);
    const ids=approach?[record.sourceFaceId,record.targetFaceId]:record.seedFaceIds,path=approach?[]:record.itinerary;
    if(Array.isArray(ids)&&Array.isArray(path))budget.check(ids.length+path.length);
    if(!Array.isArray(ids)||!ids.length||!Array.isArray(path)||!approach&&!path.length||[...ids,...path].some(id=>!Number.isInteger(id)||!kernel.byId.has(id))){
     budget.check(1);unresolved.push({candidateId:candidate.id,reason:'witness-native-identity'});continue;
    }
    let valid=true;
    for(let i=1;i<path.length;i++){
     budget.check();const before=kernel.byId.get(path[i-1]),after=kernel.byId.get(path[i]);
     if(!nativeTouch(before,after))valid=false;
    }
    if(!valid||!approach&&!ids.some(id=>nativeTouch(kernel.byId.get(id),kernel.byId.get(path[0])))){
     budget.check(1);unresolved.push({candidateId:candidate.id,reason:'witness-itinerary'});continue;
    }
    budget.check(ids.length+path.length+1);
    witnesses.push({candidateId:candidate.id,reason:record.reason,proofKind:record.proof,seedFaceIds:[...ids],itinerary:[...path]});
   }
  }
 }
 return witnesses;
}

function gradientRegimes(kernel,budget){
 const regimes=[],byFace=new Map(),visited=new Set();
 budget.check(kernel.faces.length);
 for(const start of [...kernel.faces].sort((a,b)=>a.id-b.id)){
  budget.check();if(visited.has(start.id))continue;
  if(start.clipped?.length>1)throw unsupported('disconnected-native-face-clips');
  const gradientKey=pointKey(start.g),faces=[],queue=[start];visited.add(start.id);budget.check(1);
  while(queue.length){
   budget.check();const face=queue.pop();faces.push(face.id);budget.check(1);
   for(const [edgeIndex,id] of face.neighbors.entries()){
    budget.check();const neighbor=kernel.byId.get(id);
    if(neighbor&&!visited.has(id)&&pointKey(neighbor.g)===gradientKey){
     budget.check(2);
     if(!physicalEdge(kernel,nativePoint(face.vertices[edgeIndex]),nativePoint(face.vertices[(edgeIndex+1)%3]),budget))continue;
     if(neighbor.clipped?.length>1)throw unsupported('disconnected-native-face-clips');
     visited.add(id);queue.push(neighbor);budget.check(1);
    }
   }
  }
  const regime={id:start.id,gradient:start.g,faces};regimes.push(regime);budget.check(1);
  for(const id of faces){budget.check(1);byFace.set(id,regime);}
 }
 return {regimes,byFace};
}

// Native edges are retained only if a positive interval lies in actual P.
// Numeric witness coordinates never enter this geometry construction.
function physicalEdge(kernel,a,b,budget){
 const roots=[ZERO,ONE];budget.check(2);
 for(const boundary of kernel.boundaries)for(let i=1;i<boundary.coordinates.length;i++){
  budget.check();const hits=segmentIntersection(a,b,boundary.coordinates[i-1],boundary.coordinates[i]);budget.check(hits.length);roots.push(...hits);
 }
 const sorted=unique(roots);budget.check(sorted.length);
 for(let i=1;i<sorted.length;i++){
  budget.check(1);if(inRegion(at(a,b,mid(sorted[i-1],sorted[i])),kernel)>0)return true;
 }
 return false;
}

function changeChains(kernel,byFace,budget){
 const pairs=new Map();
 for(const face of kernel.faces)for(let i=0;i<3;i++){
  budget.check();const neighbor=kernel.byId.get(face.neighbors[i]);
  if(!neighbor||neighbor.id<=face.id||byFace.get(face.id)===byFace.get(neighbor.id))continue;
  const edgeId=face.edgeIds[i];if(!neighbor.edgeIds.includes(edgeId))throw unsupported('native-edge-identity');
  budget.check(2);const a=nativePoint(face.vertices[i]),b=nativePoint(face.vertices[(i+1)%3]);
  if(!physicalEdge(kernel,a,b,budget))continue;
  const pair=[byFace.get(face.id).id,byFace.get(neighbor.id).id].sort((x,y)=>x-y),pairKey=pair.join(':');
  if(!pairs.has(pairKey)){budget.check(1);pairs.set(pairKey,[]);}
  budget.check(3);pairs.get(pairKey).push({id:edgeId,vertexIds:[face.vertexIds[i],face.vertexIds[(i+1)%3]],a,b,pair});
 }
 const chains=[];
 for(const edges of pairs.values()){
  const incident=new Map(),seen=new Set();
  for(const edge of edges)for(const id of edge.vertexIds){
   budget.check(1);if(!incident.has(id))incident.set(id,[]);incident.get(id).push(edge);
  }
  for(const first of edges){
   budget.check();if(seen.has(first.id))continue;
   const component=[],queue=[first];seen.add(first.id);budget.check(1);
   while(queue.length){
    const edge=queue.pop();component.push(edge);budget.check(1);
    for(const id of edge.vertexIds)for(const next of incident.get(id)){
     budget.check();if(!seen.has(next.id)){seen.add(next.id);queue.push(next);budget.check(1);}
    }
   }
   const degree=new Map(),points=new Map();
   for(const edge of component)for(const [i,id] of edge.vertexIds.entries()){
    budget.check(2);degree.set(id,(degree.get(id)??0)+1);points.set(id,i?edge.b:edge.a);
   }
   const ends=[...degree].filter(([,d])=>d===1).map(([id])=>points.get(id));budget.check(ends.length);
   if(ends.length!==2||[...degree.values()].some(d=>d>2))throw unsupported('branched-native-change-chain');
   ends.sort(orderedPoints);const tangent=vsub(ends[1],ends[0]);budget.check(1);
   for(const point of points.values()){budget.check();if(sign(cross(tangent,vsub(point,ends[0]))))throw unsupported('noncollinear-native-change-chain');}
   budget.check(component.length+3);chains.push({pair:first.pair,a:ends[0],b:ends[1],tangent,edgeIds:component.map(e=>e.id).sort()});
  }
 }
 return chains.sort((a,b)=>a.edgeIds[0].localeCompare(b.edgeIds[0]));
}

function physicalReach(kernel,anchor,tangent,budget){
 const hits=[];
 for(const boundary of kernel.boundaries)for(let i=1;i<boundary.coordinates.length;i++){
  budget.check();const a=boundary.coordinates[i-1],edge=vsub(boundary.coordinates[i],a),den=cross(tangent,edge),delta=vsub(a,anchor);
  if(!sign(den)){if(!sign(cross(delta,tangent)))throw unsupported('carrier-coincident-physical-boundary');continue;}
  const t=div(cross(delta,edge),den),s=div(cross(delta,tangent),den);
  if(in01(s)){if(boundary.hole)throw unsupported('carrier-hole-reach');budget.check(1);hits.push(t);}
 }
 const reach=unique(hits);budget.check(reach.length);
 if(reach.length!==2||inRegion(vadd(anchor,scale(tangent,mid(reach[0],reach[1]))),kernel)<=0)throw unsupported('carrier-physical-reach');
 return reach;
}

function stripWidth(chains,regimes,budget){
 const common=chains[0].pair.filter(id=>chains[1].pair.includes(id));
 if(common.length!==1)throw unsupported('parallel-strip-regime');
 const inner=regimes.find(r=>r.id===common[0]),t=chains[0].tangent,norm2=dot(t,t),delta=vsub(chains[1].a,chains[0].a);
 const d2=div(mul(cross(t,delta),cross(t,delta)),norm2),b2=div(mul(dot(inner.gradient,t),dot(inner.gradient,t)),norm2);
 const required2=mul(d2,div(add(ONE,dot(inner.gradient,inner.gradient)),add(ONE,b2)));
 budget.check(5);const bounds=sqrtBounds(required2),upper=numberBounds(bounds[1])[1];
 // The lower/upper thickness estimate applies only to the planar inner strip.
 // Actual full geodesic continuation, caps and saved width are later gates.
 if(!(upper>0)||upper>=5)throw unsupported('strip-width-above-limit');
 const wider=Math.floor(upper*2+1)/2;
 if(wider>5)throw unsupported('strip-width-above-limit');
 return {widths:wider>1.5?[1.5,wider,...(wider<5?[5]:[])]:[1.5],innerRegimeId:inner.id,requiredWidthUpperM:upper};
}

function originalSource({model,anchor,tangent,reach,widthM,budget}){
 // One native X raster step is chosen at each end BEFORE submission. It is
 // part of the original finite source, never a repair of an evaluated axis.
 const step=model.grid.step.map(Q),norm=dot(tangent,tangent),nativeLength2=mul(step[0],step[0]);
 const margin=sqrtBounds(div(nativeLength2,norm))[1];
 budget.check(2);
 const endpoints=[sub(reach[0],margin),add(reach[1],margin)].map(t=>vadd(anchor,scale(tangent,t)));
 const epsg=Number(model.crs.split(':')[1]),sourceAxis=endpoints.map(p=>{budget.check(1);return fromUTM(p.map(v=>numberBounds(v)[0]),epsg);});
 const projected=sourceAxis.map(p=>{budget.check(1);return toUTM(p,epsg);});
 const grid=model.grid,bounds=[grid.origin[0],grid.origin[1]+(grid.height-1)*grid.step[1],grid.origin[0]+(grid.width-1)*grid.step[0],grid.origin[1]],clearance=widthM/2+.1;
 if(projected.some(([x,y])=>x-bounds[0]<=clearance||bounds[2]-x<=clearance||y-bounds[1]<=clearance||bounds[3]-y<=clearance))throw unsupported('source-native-support-clearance');
 return {sourceAxis,projected};
}

// Only an otherwise well-formed native chain with an unsupported shape may
// enter this numerical proposal heuristic. Identity, support and budget errors
// retain their existing fail-closed meaning.
const REGIME_FALLBACK_REASONS=new Set(['branched-native-change-chain','noncollinear-native-change-chain','ambiguous-native-change-chains','nonparallel-native-change-chains']);
const distance2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
function clippedHeuristicCentroid(face,budget){
 if(face.clipped?.length!==1)throw unsupported('disconnected-native-face-clips');
 let area=0,x=0,y=0;
 for(const [index,ring] of face.clipped[0].entries()){
  const origin=ring[0];let twice=0,mx=0,my=0;
  for(let i=1;i<ring.length;i++){
   budget.check();const a=[ring[i-1][0]-origin[0],ring[i-1][1]-origin[1]],b=[ring[i][0]-origin[0],ring[i][1]-origin[1]],c=a[0]*b[1]-b[0]*a[1];
   twice+=c;mx+=(a[0]+b[0])*c;my+=(a[1]+b[1])*c;
  }
  if(!twice)continue;
  const weight=(index?-1:1)*Math.abs(twice)/2;
  area+=weight;x+=weight*(origin[0]+mx/(3*twice));y+=weight*(origin[1]+my/(3*twice));
 }
 if(!(area>0)||![x/area,y/area].every(Number.isFinite))throw unsupported('gradient-regime-spatial-support');
 return [x/area,y/area];
}
function gradientRegimeFallback({kernel,model,portionId,witnesses,budget,summary,chainReason}){
 budget.phase('cut-regime-heuristic');
 // Borrow the actual factory's raw acquired mesh. A copied domain or a scalar
 // modelHash cannot supply this ownership, and no second model is constructed.
 const support=readAcquiredNativeSupport(kernel.domain,{budget}),samples=[],byId=new Map();
 for(const face of [...kernel.faces].sort((a,b)=>a.id-b.id)){
  budget.check();const ids=support.mesh.triangles[face.id];
  if(!ids||ids.some((id,i)=>id!==face.vertexIds[i]||support.mesh.vertices[id].some((v,j)=>cmp(Q(v),face.vertices[i][j]))))throw unsupported('native-face-identity');
  const g=face.g.map(v=>{const [lo,hi]=numberBounds(v);return lo+(hi-lo)/2;}),weight=face.areaM2;
  if(!(weight>0)||!Number.isFinite(weight)||!g.every(Number.isFinite))throw unsupported('gradient-regime-support');
  budget.check(4);byId.set(face.id,samples.length);samples.push({face,g,weight,xy:clippedHeuristicCentroid(face,budget)});
 }
 if(samples.length<16)throw unsupported('gradient-regime-support');
 const total=samples.reduce((sum,s)=>sum+s.weight,0),mean=[0,0];
 for(const s of samples){budget.check();for(let j=0;j<2;j++)mean[j]+=s.weight*s.g[j]/total;}
 const farthest=center=>{let best=samples[0],bestDistance=-1;for(const s of samples){budget.check();const d=distance2(s.g,center);if(d>bestDistance){best=s;bestDistance=d;}}return best.g;};
 let centers=[farthest(mean),null];centers[1]=farthest(centers[0]);
 const labels=new Array(samples.length).fill(-1);budget.check(labels.length);
 let groups,converged=false;
 for(let iteration=0;iteration<8;iteration++){
  groups=[{weight:0,count:0,g:[0,0],xy:[0,0],residual:0},{weight:0,count:0,g:[0,0],xy:[0,0],residual:0}];let changed=false;
  for(const [i,s] of samples.entries()){
   budget.check();const label=distance2(s.g,centers[1])<distance2(s.g,centers[0])?1:0,group=groups[label];
   if(labels[i]!==label)changed=true;labels[i]=label;group.weight+=s.weight;group.count++;
   for(let j=0;j<2;j++){group.g[j]+=s.weight*s.g[j];group.xy[j]+=s.weight*s.xy[j];}
  }
  if(groups.some(g=>!g.weight))throw unsupported('gradient-regime-contrast');
  centers=groups.map(g=>g.g.map(v=>v/g.weight));
  if(!changed){converged=true;break;}
 }
 if(!converged)throw unsupported('gradient-regime-clustering-unresolved');
 const gap2=distance2(...centers);let oneResidual=0,twoResidual=0;
 for(const [i,s] of samples.entries()){budget.check();const residual=s.weight*distance2(s.g,centers[labels[i]]);groups[labels[i]].residual+=residual;twoResidual+=residual;oneResidual+=s.weight*distance2(s.g,mean);}
 if(!(gap2>=.02**2)||!(oneResidual>0)||twoResidual>.2*oneResidual||groups.some(g=>g.weight<.15*total||g.count<8||g.residual/g.weight>gap2/16))throw unsupported('gradient-regime-contrast');
 const spatial=groups.map(g=>g.xy.map(v=>v/g.weight)),step=Math.abs(model.grid.step[0]),spatialGap=Math.sqrt(distance2(...spatial));
 if(!(spatialGap>=2*step))throw unsupported('gradient-regime-spatial-support');
 const adjacency=samples.map(()=>[]),frontier=[];budget.check(samples.length);
 for(const [index,s] of samples.entries())for(let edge=0;edge<3;edge++){
  budget.check();const next=byId.get(s.face.neighbors[edge]);if(next===undefined||next<=index)continue;
  const other=samples[next].face;if(!other.edgeIds.includes(s.face.edgeIds[edge]))throw unsupported('native-edge-identity');
  const a=nativePoint(s.face.vertices[edge]),b=nativePoint(s.face.vertices[(edge+1)%3]);
  if(!physicalEdge(kernel,a,b,budget))continue;
  if(labels[index]===labels[next]){budget.check(2);adjacency[index].push(next);adjacency[next].push(index);continue;}
  const av=a.map(v=>numberBounds(v)[0]),bv=b.map(v=>numberBounds(v)[0]),length=Math.sqrt(distance2(av,bv));
  budget.check(3);frontier.push({xy:av.map((v,i)=>(v+bv[i])/2),length});
 }
 const seen=new Set(),largest=[0,0];
 for(let i=0;i<samples.length;i++){
  budget.check();if(seen.has(i))continue;let weight=0;const queue=[i];seen.add(i);budget.check(1);
  while(queue.length){budget.check();const id=queue.pop();weight+=samples[id].weight;for(const next of adjacency[id])if(!seen.has(next)){budget.check(1);seen.add(next);queue.push(next);}}
  largest[labels[i]]=Math.max(largest[labels[i]],weight);
 }
 if(groups.some((g,i)=>largest[i]<.9*g.weight))throw unsupported('gradient-regime-disconnected-support');
 let length=0,anchorXY=[0,0];
 for(const f of frontier){budget.check();length+=f.length;for(let j=0;j<2;j++)anchorXY[j]+=f.xy[j]*f.length;}
 if(!(length>=2*step))throw unsupported('gradient-regime-frontier-support');
 anchorXY=anchorXY.map(v=>v/length);let xx=0,xy=0,yy=0;
 for(const f of frontier){budget.check();const x=f.xy[0]-anchorXY[0],y=f.xy[1]-anchorXY[1];xx+=f.length*x*x;xy+=f.length*x*y;yy+=f.length*y*y;}
 if(!(xx+yy>=length*step*step/4))throw unsupported('gradient-regime-frontier-support');
 const angle=.5*Math.atan2(2*xy,xx-yy),tangentXY=[Math.cos(angle),Math.sin(angle)],normal=[-tangentXY[1],tangentXY[0]],delta=spatial[1].map((v,i)=>v-spatial[0][i]);
 let alignment=(normal[0]*delta[0]+normal[1]*delta[1])/spatialGap;
 if(Math.abs(alignment)<.8)throw unsupported('gradient-regime-spatial-separation');
 if(alignment<0)for(let i=0;i<2;i++)normal[i]=-normal[i];
 let nearLength=0;const wrong=[0,0];
 for(const f of frontier){budget.check();if(Math.abs(normal[0]*(f.xy[0]-anchorXY[0])+normal[1]*(f.xy[1]-anchorXY[1]))<=step)nearLength+=f.length;}
 for(const [i,s] of samples.entries()){budget.check();const side=normal[0]*(s.xy[0]-anchorXY[0])+normal[1]*(s.xy[1]-anchorXY[1]);if(labels[i]===0?side>=0:side<=0)wrong[labels[i]]+=s.weight;}
 if(nearLength<.9*length||groups.some((g,i)=>wrong[i]>.1*g.weight))throw unsupported('gradient-regime-spatial-separation');
 const anchor=anchorXY.map(Q),tangent=tangentXY.map(Q),widths=[1.5,3,5],reach=physicalReach(kernel,anchor,tangent,budget),original=originalSource({model,anchor,tangent,reach,widthM:5,budget});
 const selection={kind:'native-gradient-regime-heuristic',certified:false,portionId,modelHash:model.contentHash,regimeCount:2,chainReason,witnesses,
  initialSourceXY:original.projected.map(p=>[...p]),sourceReach:'heuristic-regime-frontier-and-physical-boundaries',
  requires:['supported-whole-source','serialized-ground-width','paired-physical-split','all-child-families','exact-served-gain']};
 const candidates=widths.map(widthM=>{budget.check(3+witnesses.reduce((n,w)=>n+w.seedFaceIds.length+w.itinerary.length,0));return freeze({sourceAxis:original.sourceAxis.map(p=>[...p]),widthM,selection:structuredClone(selection)});});
 budget.check();return {candidates,diagnostics:{...summary,status:'preselected',selectedSourceCount:1,candidateCount:candidates.length,heuristicFallback:chainReason}};
}

/** Bounded heuristic preselection only. No returned tuple is a certified
 * passage, native region, split, width, family, area or benefit proof. */
export function preselectTerrainPassageCandidates({domain,model,portionId,diagnostics,budget=createTerrainBudget({kind:'cut'})}={}){
 const summary={status:'selection-unresolved',unresolved:[],preselectionOnly:true,completeCandidates:0};
 try{
  budget.check();
  if(!domain||domain.modelHash!==model?.contentHash||domain.crs!==model?.crs||typeof portionId!=='string'||!portionId||!validateTerrainModel(model).valid)throw unsupported('invalid-model-domain-binding');
  budget.phase('cut-preselection');
  budget.check();const kernel=exactDomain(domain,budget),witnesses=collectWitnesses(diagnostics,portionId,kernel,budget,summary.unresolved);
  if(!witnesses.length)return {candidates:[],diagnostics:summary};
  // A malformed eligible witness cannot be silently discarded in favor of a
  // better-looking one from the same failed family.
  if(summary.unresolved.length)return {candidates:[],diagnostics:summary};
  try{
  const {regimes,byFace}=gradientRegimes(kernel,budget),chains=changeChains(kernel,byFace,budget);
  if(!chains.length)throw unsupported('no-native-change-chain');
  const relevant=new Set(witnesses.flatMap(w=>[...w.seedFaceIds,...w.itinerary].map(id=>byFace.get(id).id)));budget.check(relevant.size);
  // Only the native change-connected neighborhood is considered. Identical
  // gradients in disconnected outer regimes remain different identities.
  let changed=true;
  while(changed){changed=false;for(const chain of chains){budget.check();if(chain.pair.some(id=>relevant.has(id)))for(const id of chain.pair)if(!relevant.has(id)){budget.check(1);relevant.add(id);changed=true;}}}
  const selected=chains.filter(c=>c.pair.every(id=>relevant.has(id)));budget.check(selected.length);
  if(!selected.length||selected.length>2)throw unsupported('ambiguous-native-change-chains');
  const tangent=vsub(selected[0].b,selected[0].a);budget.check(1);
  let anchor=selected[0].a,widths=[1.5],widthSelection={};
  if(selected.length===2){
   if(sign(cross(tangent,selected[1].tangent))||!sign(cross(tangent,vsub(selected[1].a,anchor))))throw unsupported('nonparallel-native-change-chains');
   anchor=anchor.map((v,i)=>mid(v,selected[1].a[i]));budget.check(1);
   widthSelection=stripWidth(selected,regimes,budget);widths=widthSelection.widths;
  }
  const reach=physicalReach(kernel,anchor,tangent,budget);
  const original=originalSource({model,anchor,tangent,reach,widthM:Math.max(...widths),budget});
  budget.check(2+selected.reduce((count,chain)=>count+chain.edgeIds.length,0));
  const selection={kind:'native-crease-preselection',certified:false,portionId,modelHash:model.contentHash,regimeCount:relevant.size,
   chainEdgeIds:selected.map(c=>[...c.edgeIds]),witnesses,initialSourceXY:original.projected.map(p=>[...p]),sourceReach:'native-chain-carrier-and-physical-boundaries',
   ...(selected.length===2?{widthSelection:'planar-inner-strip-thickness-only',requiredWidthUpperM:widthSelection.requiredWidthUpperM}:{}),
   requires:['supported-whole-source','serialized-ground-width','paired-physical-split','all-child-families','exact-served-gain']};
  const candidates=widths.map(widthM=>{budget.check(2+selection.chainEdgeIds.reduce((n,ids)=>n+ids.length,0)+witnesses.reduce((n,w)=>n+w.seedFaceIds.length+w.itinerary.length,0)+2);return freeze({sourceAxis:original.sourceAxis.map(p=>[...p]),widthM,selection:structuredClone(selection)});});
  budget.check();return {candidates,diagnostics:{...summary,status:'preselected',selectedSourceCount:1,candidateCount:candidates.length}};
  }catch(error){
   if(error.status!=='selection-unresolved'||!REGIME_FALLBACK_REASONS.has(error.reason))throw error;
   try{return gradientRegimeFallback({kernel,model,portionId,witnesses,budget,summary,chainReason:error.reason});}
   catch(fallbackError){if(fallbackError.status==='selection-unresolved')throw error;throw fallbackError;}
  }
 }catch(error){
  const status=error.status??'selection-unresolved';
  summary.status=status;summary.unresolved.push({reason:error.reason??error.message});return {candidates:[],diagnostics:summary};
 }
}
