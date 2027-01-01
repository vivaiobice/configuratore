// A centered field label gets its natural width first. On narrower screens,
// use the next row and constrain it to the free map area, not to the sidebar.
export function calculateFieldPickerLayout({viewportWidth,visualRight,searchLeft,historyRight,visualHeight,naturalWidth,railClearance=62,gap=10}){
 const center=viewportWidth/2;
 const width=Math.max(112,naturalWidth);
 const left=center-width/2;
 if(left>=visualRight+gap && left+width<=searchLeft-gap){return {left,top:0,width};}
 const lowerLeft=historyRight+gap;
 const lowerRight=viewportWidth-railClearance;
 const available=Math.max(1,lowerRight-lowerLeft);
 const fitted=Math.min(width,available);
 return {left:Math.max(lowerLeft,Math.min(center-fitted/2,lowerRight-fitted)),top:Math.ceil(visualHeight+8),width:fitted};
}

export function createMapToolbarLayout({document=globalThis.document}={}){
 const win=document?.defaultView;
 let frame=0,observer;
 const get=selector=>document?.querySelector?.(selector);
 const set=(el,key,value)=>{const formatted=`${Math.round(value)}px`;if(el.style.getPropertyValue(key)!==formatted)el.style.setProperty(key,formatted);};
 function refresh(){
  frame=0;
  const top=get('.desktop-map-tools .map-top-controls'),visual=get('.map-tools-visual'),history=get('.project-history-actions'),picker=get('.map-field-picker'),measure=get('.map-field-picker-measure'),search=get('.map-search-control');
  const map=top?.closest('.map-wrap');
  if(!map||!visual||!history||!picker||!measure||!search||document.body.classList.contains('mobile-app-active'))return;
  const origin=top.getBoundingClientRect(),mapRect=map.getBoundingClientRect(),vr=visual.getBoundingClientRect(),hr=history.getBoundingClientRect(),sr=search.getBoundingClientRect();
  if(!mapRect.width||!vr.width||!origin.width)return;
  const utilityTop=Math.ceil(vr.bottom-mapRect.top+8);
  set(map,'--compact-utility-top',utilityTop);
  const result=calculateFieldPickerLayout({viewportWidth:mapRect.width,visualRight:vr.right-mapRect.left,searchLeft:sr.left-mapRect.left,historyRight:hr.right-mapRect.left,visualHeight:vr.height,naturalWidth:Math.ceil(measure.getBoundingClientRect().width+48)});
  set(picker,'--picker-x',result.left+mapRect.left-origin.left);
  set(picker,'--picker-y',result.top);
  set(picker,'--picker-w',result.width);
  picker.dataset.positioned='true';
 }
 function schedule(){if(frame||!win?.requestAnimationFrame)return;frame=win.requestAnimationFrame(refresh);}
 function mount(){
  if(!win?.requestAnimationFrame)return;
  if(win.ResizeObserver){observer=new win.ResizeObserver(schedule);for(const selector of ['.map-wrap','.map-tools-visual','.map-field-picker-measure','.project-history-actions','.map-search-control']){const el=get(selector);if(el)observer.observe(el);}}
  win.addEventListener('resize',schedule);document.fonts?.ready?.then(schedule);schedule();
 }
 return {mount,schedule};
}
