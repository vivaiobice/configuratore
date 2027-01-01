// Reparent the existing controls; their state, bindings and IDs remain intact.
export function createRefinementWindows({document=globalThis.document,isMobile=()=>false,onOpen=()=>{},onClose=()=>{}}={}){
 const cards=new Map([...document.querySelectorAll('[data-refinement]')].map(card=>[card.dataset.refinement,card]));
 const host=document.querySelector('.map-wrap'),menu=document.querySelector('.advanced-body');
 const window=document.createElement('section');window.className='refinement-window';window.id='refinement-window';window.hidden=true;
 window.setAttribute('role','dialog');window.setAttribute('aria-modal','false');window.setAttribute('aria-labelledby','refinement-window-title');
 window.innerHTML='<header class="refinement-window-header"><strong id="refinement-window-title"></strong><button type="button" aria-label="Chiudi pannello">×</button></header><div class="refinement-window-body"></div>';
 host.append(window);const body=window.querySelector('.refinement-window-body'),title=window.querySelector('strong'),closeButton=window.querySelector('button');
 let active=null,origin=null,trigger=null;
 function refreshTitle(){if(active)title.textContent=cards.get(active)?.querySelector('.refinement-title')?.textContent??'';}
 function close({focus=true}={}){
  if(!active)return;
  const key=active,card=cards.get(key),content=body.firstElementChild;
  if(content&&origin)origin.append(content);
  card?.querySelector('summary')?.setAttribute('aria-expanded','false');card?.classList.remove('refinement-selected');
  if(trigger)trigger.setAttribute('aria-pressed','false');
  window.hidden=true;window.removeAttribute('data-section');active=null;origin=null;
  onClose(key);if(focus)trigger?.focus?.({preventScroll:true});trigger=null;
 }
 function open(key,button=null){
  if(isMobile()||!cards.has(key))return false;
  if(active===key){close();return false;}
  close({focus:false});const card=cards.get(key),content=card.querySelector('.refinement-content');if(!content)return false;
  active=key;origin=card;trigger=button??card.querySelector('summary');body.append(content);
  window.dataset.section=key;window.hidden=false;refreshTitle();
  card.classList.add('refinement-selected');card.querySelector('summary')?.setAttribute('aria-expanded','true');trigger?.setAttribute('aria-pressed','true');
  closeButton.focus?.({preventScroll:true});onOpen(key);return true;
 }
 function click(event){
  const summary=event.target.closest?.('[data-refinement]>summary');if(!summary||isMobile())return;
  event.preventDefault();open(summary.parentElement.dataset.refinement,summary);
 }
 function keydown(event){if(event.key==='Escape'&&active){event.preventDefault();event.stopPropagation();close();}}
 function resize(){if(isMobile())close({focus:false});}
 menu.addEventListener('click',click);closeButton.addEventListener('click',()=>close());document.addEventListener('keydown',keydown,true);
 const exclusionButton=document.querySelector('#manage-exclusions-button');const exclusions=()=>open('exclusions',exclusionButton);
 exclusionButton?.addEventListener('click',exclusions);globalThis.addEventListener?.('resize',resize);
 return {open,close,refreshTitle,get active(){return active;},destroy(){close({focus:false});menu.removeEventListener('click',click);document.removeEventListener('keydown',keydown,true);globalThis.removeEventListener?.('resize',resize);exclusionButton?.removeEventListener('click',exclusions);window.remove();}};
}
