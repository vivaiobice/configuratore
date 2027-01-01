// Reparent the existing controls; their state, bindings and IDs remain intact.
// The menu and the floating editor alternate in the same map-side column.
export function createRefinementWindows({document=globalThis.document,isMobile=()=>false,onOpen=()=>{},onClose=()=>{}}={}){
 const cards=new Map([...document.querySelectorAll('[data-refinement]')].map(card=>[card.dataset.refinement,card]));
 const host=document.querySelector('.map-wrap'),menu=document.querySelector('.advanced-body');
 const shell=document.querySelector('.app-shell'),sidebar=document.querySelector('#config-panel-scroll'),summary=document.querySelector('#map-summary'),toggle=document.querySelector('#refinement-sidebar-toggle'),edge=document.querySelector('#refinement-sidebar-edge');
 const window=document.createElement('section');window.className='refinement-window';window.id='refinement-window';window.hidden=true;
 window.setAttribute('role','dialog');window.setAttribute('aria-modal','false');window.setAttribute('aria-labelledby','refinement-window-title');
 window.innerHTML='<header class="refinement-window-header"><strong id="refinement-window-title"></strong><button type="button" aria-label="Chiudi pannello">×</button></header><div class="refinement-window-body"></div>';
 host.append(window);const body=window.querySelector('.refinement-window-body'),title=window.querySelector('strong'),closeButton=window.querySelector('button');
 let active=null,origin=null,trigger=null,revealed=false,pinned=false;
 function refreshTitle(){if(active)title.textContent=cards.get(active)?.querySelector('.refinement-title')?.textContent??'';}
 function measureSummary(){
  const height=summary?.getBoundingClientRect?.().height;
  if(Number.isFinite(height)&&height>0)shell?.style.setProperty('--summary-height',Math.ceil(height)+'px');
 }
 const observer=typeof globalThis.ResizeObserver==='function'&&summary?new globalThis.ResizeObserver(measureSummary):null;
 observer?.observe(summary);measureSummary();
 function setSidebarReveal(value,{pin=false}={}){
  revealed=Boolean(active&&value);pinned=revealed&&pin;
  shell?.classList.toggle('refinement-sidebar-revealed',revealed);
  toggle?.setAttribute('aria-expanded',String(revealed));
  toggle?.setAttribute('aria-label',pinned?'Torna al pannello aperto':revealed?'Mantieni aperto il pannello configurazione':'Mostra pannello configurazione');
  // Keep the summary independently accessible; only the scrolling menu is inert.
  if(sidebar)sidebar.inert=Boolean(active&&!revealed);
  window.inert=revealed;
 }
 function close({focus=true}={}){
  if(!active)return;
  const key=active,card=cards.get(key),content=body.firstElementChild,previousTrigger=trigger;
  if(content&&origin)origin.append(content);
  card?.querySelector('summary')?.setAttribute('aria-expanded','false');card?.classList.remove('refinement-selected');
  previousTrigger?.setAttribute('aria-pressed','false');
  window.hidden=true;window.removeAttribute('data-section');active=null;origin=null;trigger=null;
  shell?.classList.remove('refinement-open');setSidebarReveal(false);if(toggle)toggle.hidden=true;if(edge)edge.hidden=true;
  onClose(key);if(focus)previousTrigger?.focus?.({preventScroll:true});
 }
 function open(key,button=null){
  if(isMobile()||!cards.has(key))return false;
  if(active===key){close();return false;}
  close({focus:false});const card=cards.get(key),content=card.querySelector('.refinement-content');if(!content)return false;
  active=key;origin=card;trigger=button??card.querySelector('summary');body.append(content);
  window.dataset.section=key;window.hidden=false;refreshTitle();
  shell?.classList.add('refinement-open');if(toggle)toggle.hidden=false;if(edge)edge.hidden=false;setSidebarReveal(false);measureSummary();
  card.classList.add('refinement-selected');card.querySelector('summary')?.setAttribute('aria-expanded','true');trigger?.setAttribute('aria-pressed','true');
  closeButton.focus?.({preventScroll:true});onOpen(key);return true;
 }
 function click(event){
  const summary=event.target.closest?.('[data-refinement]>summary');if(!summary||isMobile())return;
  event.preventDefault();open(summary.parentElement.dataset.refinement,summary);
 }
 function keydown(event){if(event.key==='Escape'&&active){event.preventDefault();event.stopPropagation();close();}}
 function resize(){if(isMobile())close({focus:false});else measureSummary();}
 // Hover is temporary; the tab can also explicitly pin the menu open for touch
 // and keyboard navigation. Leave the tab and menu as one interaction region.
 function enter(event){if(active&&!isMobile()&&event.pointerType!=='touch'&&!pinned)setSidebarReveal(true);}
 function leave(event){if(!active||pinned||!revealed)return;const next=event.relatedTarget;if(next&&(sidebar?.contains(next)||toggle?.contains(next)||edge?.contains(next)))return;setSidebarReveal(false);}
 function toggleSidebar(){if(!active)return;if(pinned){setSidebarReveal(false);closeButton.focus?.({preventScroll:true});}else{setSidebarReveal(true,{pin:true});sidebar?.querySelector('input,button,summary')?.focus?.({preventScroll:true});}}
 menu.addEventListener('click',click);closeButton.addEventListener('click',()=>close());document.addEventListener('keydown',keydown,true);
 edge?.addEventListener('pointerenter',enter);edge?.addEventListener('pointerleave',leave);toggle?.addEventListener('pointerenter',enter);toggle?.addEventListener('pointerleave',leave);sidebar?.addEventListener('pointerleave',leave);toggle?.addEventListener('click',toggleSidebar);
 const exclusionButton=document.querySelector('#manage-exclusions-button');const exclusions=()=>open('exclusions',exclusionButton);
 exclusionButton?.addEventListener('click',exclusions);globalThis.addEventListener?.('resize',resize);
 return {open,close,refreshTitle,get active(){return active;},get sidebarRevealed(){return revealed;},destroy(){close({focus:false});observer?.disconnect();menu.removeEventListener('click',click);document.removeEventListener('keydown',keydown,true);globalThis.removeEventListener?.('resize',resize);exclusionButton?.removeEventListener('click',exclusions);edge?.removeEventListener('pointerenter',enter);edge?.removeEventListener('pointerleave',leave);toggle?.removeEventListener('pointerenter',enter);toggle?.removeEventListener('pointerleave',leave);sidebar?.removeEventListener('pointerleave',leave);toggle?.removeEventListener('click',toggleSidebar);window.remove();}};
}
