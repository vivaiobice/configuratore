const SOURCE='map-ruler',HALO='map-ruler-halo',LINE='map-ruler-line',POINTS='map-ruler-points';
const empty=()=>({type:'FeatureCollection',features:[]});
const coordinate=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&Math.abs(value[1])<=90?[((value[0]+180)%360+360)%360-180,value[1]]:null;
function distance(a,b){
 const rad=Math.PI/180,dLat=(b[1]-a[1])*rad,dLon=(b[0]-a[0])*rad;
 const h=Math.sin(dLat/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dLon/2)**2;
 return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
const format=value=>value>=1000?`${(value/1000).toLocaleString('it-IT',{maximumFractionDigits:2})} km`:`${value.toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1})} m`;

// Presentation only: no project callbacks, serializers, storage or terrain work.
export function createMapRuler({map,onActivate=()=>{}}){
 const container=map.getContainer?.(),host=container?.closest?.('.map-wrap')??container,document=host?.ownerDocument;
 let active=false,points=[],overlay=null,hint=null,previous=null,rendering=false,destroyed=false;
 const control=document?.createElement('div');let button=null;
 if(control){control.className='map-ruler-control';button=document.createElement('button');button.id='map-ruler-button';button.type='button';button.setAttribute('aria-label','Misura lineare');button.title='Misura lineare';button.setAttribute('aria-pressed','false');button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 16 13-13 5 5L8 21zM7 12l2 2m1-5 2 2m1-5 2 2"/></svg>';control.append(button);host.append(control);button.addEventListener('click',toggle);}
 function collection(){return {type:'FeatureCollection',features:[...points.map((p,i)=>({type:'Feature',properties:{label:i?'B':'A'},geometry:{type:'Point',coordinates:[...p]}})),...(points.length===2?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:points.map(p=>[...p])}}]:[])]};}
 function position(){
  if(!active||!overlay)return;
  const projected=points.map(p=>map.project(p));
  for(const [i,node] of [...overlay.querySelectorAll('.map-ruler-endpoint')].entries()){const p=projected[i];if(p)node.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-130%)`;}
  const label=overlay.querySelector('.map-ruler-label');if(label&&projected.length===2)label.style.transform=`translate(${(projected[0].x+projected[1].x)/2}px,${(projected[0].y+projected[1].y)/2}px) translate(-50%,12px)`;
 }
 function render(styleReady=false){
  if(!active||destroyed||rendering)return;rendering=true;
  try{
   // MapLibre getStyle() becomes available when the style structure is ready;
   // isStyleLoaded() also waits for base tiles and must not block activation.
   if(styleReady===true||map.getStyle?.()||map.isStyleLoaded?.()!==false){
    if(!map.getSource(SOURCE))map.addSource(SOURCE,{type:'geojson',data:empty()});
    for(const layer of [
     {id:HALO,type:'line',source:SOURCE,filter:['==','$type','LineString'],layout:{'line-cap':'round'},paint:{'line-color':'#fff','line-width':6}},
     {id:LINE,type:'line',source:SOURCE,filter:['==','$type','LineString'],layout:{'line-cap':'round'},paint:{'line-color':'#a97828','line-width':3,'line-dasharray':[3,2]}},
     {id:POINTS,type:'circle',source:SOURCE,filter:['==','$type','Point'],paint:{'circle-radius':5,'circle-color':'#a97828','circle-stroke-color':'#fff','circle-stroke-width':2}}
    ])if(!map.getLayer(layer.id))map.addLayer(layer);
   }
   // isStyleLoaded also turns false during ordinary tile/source work; a live
   // source must still receive the latest taps in that interval.
   map.getSource(SOURCE)?.setData(collection());
   if(overlay){overlay.replaceChildren();for(let i=0;i<points.length;i++){const node=document.createElement('span');node.className='map-ruler-endpoint';node.textContent=i?'B':'A';overlay.append(node);}if(points.length===2){const label=document.createElement('output');label.className='map-ruler-label';label.setAttribute('aria-label','Distanza A–B');label.setAttribute('aria-live','polite');label.textContent=format(distance(...points));overlay.append(label);}}
   if(hint){if(points.length===2){hint.remove();hint=null;}else hint.textContent=points.length?'Tocca il punto B':'Tocca il punto A';}
   position();
  }finally{rendering=false;}
 }
 function close({removed=false}={}){
  if(!active)return;active=false;points=[];overlay?.remove();overlay=null;hint?.remove();hint=null;host?.removeAttribute('data-map-ruler-active');button?.setAttribute('aria-pressed','false');
  if(!removed){map.getSource(SOURCE)?.setData(empty());const canvas=map.getCanvas?.();if(canvas&&previous)canvas.style.cursor=previous.cursor;if(previous?.pan===false)map.dragPan?.disable?.();else if(previous?.pan===true)map.dragPan?.enable?.();if(previous?.zoom===true)map.doubleClickZoom?.enable?.();else if(previous?.zoom===false)map.doubleClickZoom?.disable?.();}previous=null;
 }
 function toggle(event){
  event?.preventDefault?.();event?.stopPropagation?.();if(destroyed)return;if(active){close();return;}
  active=true;points=[];const canvas=map.getCanvas?.();previous={cursor:canvas?.style?.cursor??'',pan:map.dragPan?.isEnabled?.(),zoom:map.doubleClickZoom?.isEnabled?.()};if(canvas)canvas.style.cursor='crosshair';map.dragPan?.enable?.();map.doubleClickZoom?.disable?.();host?.setAttribute('data-map-ruler-active','true');button?.setAttribute('aria-pressed','true');
  if(document){overlay=document.createElement('div');overlay.className='map-ruler-overlay';container.append(overlay);hint=document.createElement('span');hint.className='map-ruler-hint';hint.setAttribute('role','status');control.append(hint);}onActivate();render();
 }
 function addPoint(value){if(!active||points.length===2)return false;const p=coordinate(value);if(!p)return false;points.push(p);render();return true;}
 function destroy(){if(destroyed)return;close({removed:true});destroyed=true;button?.removeEventListener('click',toggle);control?.remove();for(const [name,fn] of events)map.off?.(name,fn);}
 const events=[['load',render],['style.load',()=>render(true)],['styledata',render],['move',position],['resize',position],['remove',destroy]];for(const [name,fn] of events)map.on?.(name,fn);
 return {button,isActive:()=>active,getState:()=>({active,points:points.map(p=>[...p]),distanceM:points.length===2?distance(...points):null}),addPoint,close,destroy};
}
