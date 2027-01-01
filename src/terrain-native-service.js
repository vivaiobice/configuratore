// Exact, conservative distance-to-row footprints. These raw integral terms do
// not carry public measurement authority: surface-bands binds that evidence
// only after acquiring the real owners and their complete native patch proof.
import {Q,ZERO,ONE,TWO,add,sub,mul,div,neg,cmp,sign,min,max,dot,vsub,key,mid,inRegion,sqrtBounds,numberBounds,nextDown,nextUp,exactDomain} from './terrain-exact.js?v=1.3.20';
import {axisPieces} from './terrain-surface-flow.js?v=1.3.20';
import {SOURCE_DOMAIN_AXIS_CONVENTION,resolveSourceAxis,intersectSourceIntervals} from './terrain-axis-geometry.js?v=1.3.20';
import {FINITE_POLYLINE_AXIS_CONVENTION} from './terrain-polyline-source.js?v=1.3.20';

export const NATIVE_COPLANAR_SERVICE_METHOD='native-coplanar-conservative-ribbon-1';
const fail=detail=>Object.assign(new Error(detail),{status:'numeric-unresolved',detail});
const checkedFilter=(values,predicate,budget)=>values.filter((value,i)=>{budget.check();return predicate(value,i);});
const checkedSort=(values,compare,budget)=>values.sort((a,b)=>{budget.check();return compare(a,b);});
const atU=(line,u)=>add(line.c,mul(line.m,u));
const covers=(line,u)=>cmp(line.lo,u)<=0&&cmp(line.hi,u)>=0;
const uOf=(p,frame)=>sub(mul(frame.n[1],p[0]),mul(frame.n[0],p[1]));
const wOf=(p,frame)=>dot(frame.n,p);
const point=(u,w,frame)=>[div(add(mul(frame.n[1],u),mul(frame.n[0],w)),frame.norm2),div(sub(mul(frame.n[1],w),mul(frame.n[0],u)),frame.norm2)];
function lineFor(a,b,frame,budget){
 const au=uOf(a,frame),bu=uOf(b,frame),aw=wOf(a,frame),bw=wOf(b,frame),du=sub(bu,au);
 if(!sign(du))return null;
 budget.check(1);const m=div(sub(bw,aw),du);
 return {lo:min(au,bu),hi:max(au,bu),m,c:sub(aw,mul(m,au))};
}
function boundaryLines(boundaries,frame,budget){
 const lines=[];
 for(const boundary of boundaries)for(let i=1;i<boundary.coordinates.length;i++){
  budget.check();
  const line=lineFor(boundary.coordinates[i-1],boundary.coordinates[i],frame,budget);
  if(line)lines.push(line);
 }
 return lines;
}
function regionFor(boundaries,budget){
 const regions=new Map();
 for(const boundary of boundaries){budget.check();if(!regions.has(boundary.polygonIndex))regions.set(boundary.polygonIndex,[]);regions.get(boundary.polygonIndex)[boundary.ringIndex]=boundary.coordinates;}
 return {boundaries,regions};
}
function sourcePieces(k,originalDomain,axes,budget){
 const result=[];
 for(const axis of axes){
  budget.check();let resolved;
  if(axis?.axisGeometryConvention===SOURCE_DOMAIN_AXIS_CONVENTION){
   // SOURCE_DOMAIN's general dispatcher does not intersect the original
   // owner. Rebuild that intersection explicitly, in source parameters.
   const current=resolveSourceAxis(k,axis,budget),original=resolveSourceAxis(exactDomain(originalDomain,budget),axis,budget,{original:true});
   if(current.uncovered.length||original.uncovered.length)throw fail('Uncovered native service source');
   resolved={pieces:intersectSourceIntervals(axis,current.pieces,original.pieces,budget),uncovered:[]};
  }else if(axis?.axisGeometryConvention===FINITE_POLYLINE_AXIS_CONVENTION)resolved=axisPieces(k,axis,budget,{originalDomain});
  else throw fail('Native service requires an actual bound source convention');
  if(resolved.uncovered.length||!resolved.pieces.length)throw fail('Unresolved native service source');
  result.push(...resolved.pieces);
 }
 return result;
}
function frameFor(gradient,pieces){
 let n=gradient;
 if(!sign(dot(n,n))){
  const tangent=vsub(pieces[0].b,pieces[0].a);
  n=[neg(tangent[1]),tangent[0]];
 }
 const norm2=dot(n,n);
 if(!sign(norm2))throw fail('Native service has no transverse source direction');
 const slope=dot(gradient,n),speedUpper=div(sqrtBounds(add(norm2,mul(slope,slope)))[1],norm2);
 return {n,norm2,speedUpper};
}
function bandsFor(pieces,frame,d,budget){
 const lines=[];
 for(const piece of pieces){
  const line=lineFor(piece.a,piece.b,frame,budget);
  if(!line)throw fail('Native service source is not a transverse graph');
  const previous=lines.at(-1);
  if(previous&&previous.axisId===piece.axisId&&previous.componentIndex===piece.componentIndex&&!cmp(previous.m,line.m)&&!cmp(previous.c,line.c)&&(!cmp(previous.hi,line.lo)||!cmp(line.hi,previous.lo))){previous.lo=min(previous.lo,line.lo);previous.hi=max(previous.hi,line.hi);}
  else lines.push({...line,axisId:piece.axisId,componentIndex:piece.componentIndex});
 }
 return lines.map(center=>{
  budget.check(2);
  return {center,lo:{...center,c:sub(center.c,d)},hi:{...center,c:add(center.c,d)},bounds:[numberBounds(center.lo)[0],numberBounds(center.hi)[1],nextDown(numberBounds(min(atU(center,center.lo),atU(center,center.hi)))[0]-numberBounds(d)[1]),nextUp(numberBounds(max(atU(center,center.lo),atU(center,center.hi)))[1]+numberBounds(d)[1])]};
 });
}
// Every line crossing and endpoint is an event. Hence each midpoint chooses
// one ordering, membership and connected-fiber component for the whole cell.
function arrangement(lines,lo,hi,budget){
 const events=new Map([[key(lo),lo],[key(hi),hi]]);
 for(const line of lines)for(const u of [line.lo,line.hi]){budget.check();if(cmp(u,lo)>0&&cmp(u,hi)<0)events.set(key(u),u);}
 for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++){
  budget.check();const a=lines[i],b=lines[j],dm=sub(a.m,b.m);
  if(!sign(dm))continue;
  const u=div(sub(b.c,a.c),dm);
  if(cmp(u,lo)>0&&cmp(u,hi)<0&&covers(a,u)&&covers(b,u))events.set(key(u),u);
 }
 budget.check(events.size);return checkedSort([...events.values()],cmp,budget);
}
function physicalFibers(lines,u,frame,inside,budget){
 const hits=[];
 for(const line of lines){budget.check();if(covers(line,u))hits.push({line,w:atU(line,u)});}
 checkedSort(hits,(a,b)=>cmp(a.w,b.w),budget);
 const distinct=checkedFilter(hits,(hit,i)=>!i||cmp(hit.w,hits[i-1].w),budget),result=[];
 for(let i=1;i<distinct.length;i++){
  budget.check();const low=distinct[i-1],high=distinct[i];
  if(!inside(point(u,mid(low.w,high.w),frame)))continue;
  const previous=result.at(-1);
  if(previous&&!cmp(atU(previous.hi,u),low.w))previous.hi=high.line;
  else result.push({lo:low.line,hi:high.line});
 }
 return result;
}
function serviceIntervals(lines,bands,u,frame,inside,budget){
 const fibers=physicalFibers(lines,u,frame,inside,budget),intervals=[];
 for(const band of bands){
  budget.check();
  if(!covers(band.center,u))continue;
  const w=atU(band.center,u);
  for(const fiber of fibers){
   budget.check();
   if(cmp(w,atU(fiber.lo,u))<0||cmp(w,atU(fiber.hi,u))>0)continue;
   const lo=cmp(atU(band.lo,u),atU(fiber.lo,u))>0?band.lo:fiber.lo,hi=cmp(atU(band.hi,u),atU(fiber.hi,u))<0?band.hi:fiber.hi;
   if(cmp(atU(lo,u),atU(hi,u))<0)intervals.push({lo,hi});
  }
 }
 checkedSort(intervals,(a,b)=>cmp(atU(a.lo,u),atU(b.lo,u)),budget);const union=[];
 for(const interval of intervals){budget.check();const previous=union.at(-1);if(previous&&cmp(atU(interval.lo,u),atU(previous.hi,u))<=0){if(cmp(atU(interval.hi,u),atU(previous.hi,u))>0)previous.hi=interval.hi;}else union.push({...interval});}
 return union;
}
function triangleInterval(lines,u,budget){
 const active=checkedSort(checkedFilter(lines,line=>covers(line,u),budget),(a,b)=>cmp(atU(a,u),atU(b,u)),budget);
 return active.length<2?null:{lo:active[0],hi:active.at(-1)};
}

/** Integrate the exact union of source-anchored conservative ribbons on the
 * supplied complete native patch partition. Only open cells contribute area;
 * all endpoint/vertical strata have zero area and are never used as a bridge. */
export function nativeCoplanarServiceTerms({k,originalDomain,axes,widthM,patches,budget}){
 budget.phase?.('native-coplanar-service');
 if(!Number.isFinite(widthM)||widthM<=0||!Array.isArray(axes)||!axes.length)throw fail('Invalid native service sources or width');
 const pieces=sourcePieces(k,originalDomain,axes,budget),terms=[],patchDetails=[];let cellCount=0;
 for(const patch of patches){
  budget.check();const faceIds=new Set(patch.nativeFaceIds),local=checkedFilter(pieces,piece=>piece.faces.some(face=>{budget.check();return faceIds.has(face.id);}),budget);
  if(!local.length)continue;
  const faces=patch.nativeFaceIds.map(id=>{budget.check();const face=k.byId.get(id);if(!face)throw fail('Missing actual native service patch face');return face;});
  const frame=frameFor(faces[0].g,local),d=div(Q(widthM),mul(TWO,frame.speedUpper)),bands=bandsFor(local,frame,d,budget);
  const patchRegion=regionFor(patch.boundaries,budget),single=patches.length===1;
  // A one-patch complete support proof already contains all of physical P.
  // Multiple patches also constrain the connector, before its distance bound.
  const boundaries=single?k.boundaries:[...k.boundaries,...patch.boundaries],lines=boundaryLines(boundaries,frame,budget);
  const inside=p=>inRegion(p,k)>=0&&(single||inRegion(p,patchRegion)>=0);
  let patchArea=ZERO;
  for(const face of faces){
   budget.check();const points=face.vertices;
   const us=points.map(p=>uOf(p,frame)),ws=points.map(p=>wOf(p,frame)),lo=us.reduce(min),hi=us.reduce(max),bottom=ws.reduce(min),top=ws.reduce(max);
   const box=[numberBounds(lo)[0],numberBounds(hi)[1],numberBounds(bottom)[0],numberBounds(top)[1]],near=checkedFilter(bands,b=>b.bounds[0]<=box[1]&&b.bounds[1]>=box[0]&&b.bounds[2]<=box[3]&&b.bounds[3]>=box[2],budget);
   if(!near.length)continue;
   const triangle=points.map((p,i)=>lineFor(p,points[(i+1)%3],frame,budget)).filter(Boolean),boundary=checkedFilter(lines,line=>cmp(line.lo,hi)<=0&&cmp(line.hi,lo)>=0,budget);
   const roots=arrangement([...triangle,...boundary,...near.flatMap(band=>[band.center,band.lo,band.hi])],lo,hi,budget);let area=ZERO;
   for(let i=1;i<roots.length;i++){
    const a=roots[i-1],b=roots[i],u=mid(a,b),native=triangleInterval(triangle,u,budget);
    if(!native)continue;
    for(const interval of serviceIntervals(boundary,near,u,frame,inside,budget)){
     const low=cmp(atU(interval.lo,u),atU(native.lo,u))>0?interval.lo:native.lo,high=cmp(atU(interval.hi,u),atU(native.hi,u))<0?interval.hi:native.hi;
     if(cmp(atU(low,u),atU(high,u))>=0)continue;
     // The cell is integrated immediately; no cell vertex object is retained.
     budget.check();cellCount++;
     area=add(area,div(mul(sub(b,a),add(sub(atU(high,a),atU(low,a)),sub(atU(high,b),atU(low,b)))),TWO));
    }
   }
   patchArea=add(patchArea,area);
  }
  // The patch support proves one exact plane, so its face integrals share
  // exactly the same surface factor and need only one retained radical term.
  if(sign(patchArea)>0){budget.check(1);terms.push([div(patchArea,frame.norm2),add(ONE,faces[0].q)]);}
  patchDetails.push({patchId:patch.patchId,directionVectorXY:frame.n.map(q=>numberBounds(q)[0]),halfDisplacementXYM:numberBounds(div(d,sqrtBounds(frame.norm2)[1]))[0]});
 }
 return {terms,patchCount:patches.length,servicedPatchCount:patchDetails.length,cellCount,patches:patchDetails};
}
