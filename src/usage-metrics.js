// Measure only foreground active intervals, never keystrokes, positions or content.
export function createUsageMeter({send,enabled,now=()=>performance.now(),documentRef=globalThis.document,windowRef=globalThis,intervalMs=15000,idleMs=60000,flushMs=60000}={}){
 let last=now(),lastActivity=null,activeMs=0,visible=documentRef?.visibilityState!=='hidden',timer=null,disposed=false;
 function advance(t=now()){
  if(!enabled()){activeMs=0;lastActivity=null;last=t;return;}
  if(visible&&lastActivity!==null)activeMs+=Math.max(0,Math.min(t,lastActivity+idleMs)-last);
  last=t;
 }
 function flush(){
  if(!enabled()){activeMs=0;return;}
  const seconds=Math.floor(activeMs/1000);
  if(seconds<1)return;
  activeMs-=seconds*1000;
  Promise.resolve().then(()=>enabled()&&send('session_engagement',{activeSeconds:Math.min(seconds,120)})).catch(()=>{});
 }
 function activity(){if(disposed)return;const t=now();advance(t);if(enabled()&&visible)lastActivity=t;}
 function sample(){advance();if(activeMs>=flushMs)flush();}
 function visibility(){advance();if(!enabled())activeMs=0;else if(!visible||documentRef.visibilityState==='hidden')flush();visible=documentRef.visibilityState!=='hidden';lastActivity=null;}
 function reset(){activeMs=0;lastActivity=null;last=now();if(enabled()&&visible)lastActivity=last;}
 const events=['pointerdown','pointermove','keydown','touchstart','wheel'];
 function start(){
  if(timer!==null)return;disposed=false;reset();
  for(const event of events)documentRef?.addEventListener?.(event,activity,{passive:true,capture:true});
  documentRef?.addEventListener?.('visibilitychange',visibility);
  timer=windowRef.setInterval?.(sample,intervalMs)??null;
  timer?.unref?.();
 }
 function stop(){disposed=true;activeMs=0;lastActivity=null;if(timer!==null)windowRef.clearInterval?.(timer);timer=null;
  for(const event of events)documentRef?.removeEventListener?.(event,activity,true);
  documentRef?.removeEventListener?.('visibilitychange',visibility);}
 return {start,stop,reset,sample,activity,visibility};
}
export function navigationSpeedBucket(performanceRef=globalThis.performance){
 const nav=performanceRef?.getEntriesByType?.('navigation')?.[0];
 const ms=nav?.domInteractive;
 if(!Number.isFinite(ms)||ms<=0)return null;
 return ms<1000?'under_1s':ms<3000?'1_to_3s':ms<6000?'3_to_6s':'over_6s';
}
