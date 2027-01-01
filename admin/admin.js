import { APP_CONFIG } from '../src/config.js?v=1.3.19';
import { COUNTS_CONFIG } from '../conteggi/config.js?v=1.3.19';
import {resolveIntegrationConfig,buildCountsUrl} from '../src/counts-routes.js?v=counts1';
import { connectSupabase } from '../src/backend.js?v=1.3.19';
import { resolveFieldLocation } from '../src/field-location.js?v=51';
import { buildAdminClients, buildAdminProjects, expandProjectFields, filterAdminRows, filterProjects, isAdminUser, patchAdminFieldLocation, projectsToFeatureCollection, summarizeAdministration } from './admin-model.js?v=1.3.19';
import { initAdminMap } from './admin-map.js?v=1.3.19';
import { mountAdminFieldMap } from './admin-field-map.js?v=1.3.19';
import { createAdminLocationManager } from './admin-location.js?v=51';
import { createAdminService } from './admin-service.js?v=1.3.19';
import { createAdminViews } from './admin-views.js?v=1.3.19';

const $=selector=>document.querySelector(selector);
let client=null,service=null,currentUser=null,projects=[],profiles=[],adminMap=null,locationManager=null;
let activeSection='fields',selectedProjectId=null,selectedRow=null;
const views=createAdminViews({document,onSelect:selectRow,onProjectAction:handleProjectAction,onFieldLocationSave:saveFieldLocation,onFieldManage:manageAdminField,onFieldPreviewOpen:(row,container)=>mountAdminFieldMap({container,row})});

function projectFilters(){
  return {
    environment:$('#filter-environment').value,status:$('#filter-status').value,company:$('#filter-company').value,
    zone:$('#filter-zone').value,grapeVariety:$('#filter-variety').value,rootstock:$('#filter-rootstock').value,
    contextType:$('#filter-context').value,campaignYear:$('#filter-campaign').value,origin:$('#filter-origin').value,
    ownerKind:$('#filter-owner').value,includeDeleted:$('#filter-deleted').checked,minPlants:$('#filter-plants').value,minArea:$('#filter-area').value
  };
}

function rowFilters(){
  const campaign=$('#filter-campaign').value;
  return {query:$('#filter-query').value,plantingStatus:$('#filter-planting-status').value,yearFrom:campaign,yearTo:campaign,minPlants:$('#filter-plants').value,minArea:$('#filter-area').value};
}

function filteredData(){
  const base=filterProjects(projects,projectFilters());
  const fieldRows=filterAdminRows(expandProjectFields(base,profiles),rowFilters());
  const allowedProjects=new Set(fieldRows.map(row=>row.projectId));
  const projectRows=filterAdminRows(buildAdminProjects(base).filter(row=>!$('#filter-planting-status').value||allowedProjects.has(row.projectId)),{query:$('#filter-query').value,minPlants:$('#filter-plants').value,minArea:$('#filter-area').value});
  const clientRows=filterAdminRows(buildAdminClients(base,profiles),{query:$('#filter-query').value,minPlants:$('#filter-plants').value,minArea:$('#filter-area').value});
  return {base,fieldRows,projectRows,clientRows};
}

function mapProjectsForFields(fieldRows){
  const byProject=new Map();
  for(const row of fieldRows){if(!row.geometryValid)continue;const item=byProject.get(row.projectId)??{...row.project,field_plans:[]};item.field_plans.push(row.field);byProject.set(row.projectId,item);}
  return [...byProject.values()];
}

function render(){
  const data=filteredData(),summary=summarizeAdministration(data.base,profiles);
  $('#kpi-projects').textContent=summary.totalProjects.toLocaleString('it-IT');
  $('#kpi-fields').textContent=data.fieldRows.length.toLocaleString('it-IT');
  $('#kpi-quotes').textContent=data.projectRows.filter(row=>row.quoteRequested).length.toLocaleString('it-IT');
  $('#kpi-clients').textContent=data.clientRows.length.toLocaleString('it-IT');
  const invalidQuantities=data.fieldRows.some(row=>row.terrainStatus==='invalid');
  $('#kpi-plants').textContent=invalidQuantities?'Da rivedere':data.fieldRows.filter(row=>row.plantingStatus==='planned').reduce((sum,row)=>sum+row.commercialPlants,0).toLocaleString('it-IT');
  $('#kpi-area').textContent=invalidQuantities?'Da rivedere':`${Math.round(data.fieldRows.reduce((sum,row)=>sum+row.areaM2,0)).toLocaleString('it-IT')} m²`;
  const rows=activeSection==='fields'?data.fieldRows:activeSection==='projects'?data.projectRows:data.clientRows;
  views.renderSection(activeSection,rows);
  adminMap?.setFields(data.fieldRows);
  if(activeSection==='fields'&&selectedRow)adminMap?.focusField(selectedRow.projectId,selectedRow.fieldId);
  void locationManager?.enrich(data.fieldRows);
  for(const button of document.querySelectorAll('[data-admin-section]'))button.classList.toggle('active',button.dataset.adminSection===activeSection);
  return data;
}

async function renderNotes(projectId){
  const list=$('#detail-notes');if(!list)return;list.replaceChildren();
  try{
    const notes=await service.loadNotes(projectId);
    if(!notes.length){const li=document.createElement('li');li.textContent='Nessuna nota interna.';list.append(li);return;}
    for(const note of notes){const li=document.createElement('li');li.textContent=`${new Date(note.created_at).toLocaleString('it-IT')} — ${note.body}`;list.append(li);}
  }catch(error){$('#detail-feedback').textContent=`Note non disponibili: ${error.message}`;}
}

async function handleProjectAction(action,row,payload={}){
  if(action==='load-notes')return {notes:await service.loadNotes(row.projectId)};
  if(action==='add-note'){
    await service.addNote(row.projectId,currentUser.id,payload.body);
    return {message:'Nota aggiunta.',notes:await service.loadNotes(row.projectId)};
  }
  if(action==='status'){
    const saved=await service.updateProjectStatus(row.projectId,payload.status);
    const project=projects.find(item=>String(item.id)===String(row.projectId));if(project)project.status=saved.status;
    row.status=saved.status;render();return {message:'Stato aggiornato.'};
  }
  if(action==='restore-project'){
    await service.restoreProject(crypto.randomUUID(),row.projectId);await loadProjects();return {message:'Progetto ripristinato.'};
  }
  if(action==='restore-revision'){
    if(!Number.isInteger(payload.revisionNumber)||payload.revisionNumber<1)throw new TypeError('Indica una revisione valida.');
    await service.restoreRevision(crypto.randomUUID(),row.projectId,payload.revisionNumber);await loadProjects();return {message:'Revisione ripristinata come nuovo stato corrente.'};
  }
  return null;
}

async function selectRow(kind,row){
  activeSection=kind;selectedRow=row;selectedProjectId=kind==='fields'?row.projectId:kind==='projects'?row.projectId:null;
  views.renderDetail(kind,row);
  if(kind==='fields')adminMap.focusField(row.projectId,row.fieldId);
  if(kind==='projects'){
    $('#detail-status').value=row.status;
    await renderNotes(row.projectId);
  }
}

async function selectMapField({projectId,fieldId}){
  if(activeSection!=='fields'){activeSection='fields';views.clearDetail();render();}
  const data=filteredData();const row=data.fieldRows.find(item=>item.projectId===String(projectId)&&item.fieldId===String(fieldId));
  if(row)await selectRow('fields',row);
}

async function saveFieldLocation(row,location){
  if(!locationManager)throw new Error('Servizio località non disponibile.');
  await locationManager.save(row,location);return {message:'Località del campo aggiornata.'};
}
async function manageAdminField(action,row,label){
  await service.manageField({projectId:row.projectId,fieldId:row.fieldId,version:row.project?.version,action,label});
  await loadProjects();
  if(action==='delete'){views.clearDetail();selectedRow=null;return {message:'Campo eliminato dal progetto.'};}
  const updated=expandProjectFields(projects,profiles).find(item=>item.rowId===row.rowId);
  if(updated)await selectRow('fields',updated);
  return {message:'Nome del campo aggiornato.'};
}

async function loadProjects(){
  const [projectRows,profileRows]=await Promise.all([service.loadProjects(),service.loadProfiles()]);
  projects=projectRows.map(project=>({...project,company_name:project.contacts?.company_name??null,quote_requested:(project.quote_requests??[]).some(quote=>quote.delivery_status==='sent')}));
  profiles=profileRows;render();
}

async function loadUsageSummary(){
 if(!currentUser||!isAdminUser(currentUser))return;
 const status=$('#usage-status'),metrics=$('#usage-kpis');if(!status||!metrics)return;
 status.textContent='Caricamento…';metrics.hidden=true;
 try{
  const {data,error}=await client.rpc('get_usage_summary_30d');if(error)throw error;
  const measured=Number(data?.measuredSessions)||0,seconds=Number(data?.averageActiveSeconds)||0,loads=Number(data?.measuredLoads)||0;
  $('#usage-sessions').textContent=String(Number(data?.sessions)||0);
  $('#usage-active').textContent=measured?Math.floor(seconds/60)+' min '+seconds%60+' s':'—';
  $('#usage-speed').textContent=loads?Math.round(100*(Number(data.fastLoads)||0)/loads)+'%':'—';
  status.textContent='Campione: '+measured+' sessioni misurate · '+loads+' aperture misurate. Solo utenti che hanno acconsentito; il tempo è una stima.';
  metrics.hidden=false;
 }catch{status.textContent='Statistiche non ancora disponibili. È necessario attivare il riepilogo sul database.';}
}
$('#usage-refresh')?.addEventListener('click',loadUsageSummary);
$('#admin-usage')?.addEventListener('toggle',event=>{if(event.target.open)loadUsageSummary();});

async function showDashboard(user){
  if(!isAdminUser(user)){ $('#admin-login-feedback').textContent='Questo account non è autorizzato all’area amministrativa.';await client.auth.signOut();return; }
  currentUser=user;$('#admin-login').hidden=true;$('#admin-dashboard').hidden=false;
  if(APP_CONFIG.countsEnabled&&COUNTS_CONFIG.adminEnabled){const link=$('#admin-counts-link');link.href=buildCountsUrl(resolveIntegrationConfig(globalThis.location.href,{enabled:true}), 'admin');link.hidden=false;}
  if(!adminMap)adminMap=initAdminMap({container:'admin-map',onProjectClick:selectMapField});
  try{await loadProjects();}catch(error){$('#admin-feedback').textContent=`Errore caricamento: ${error.message}`;}
}

async function init(){
  client=await connectSupabase({url:APP_CONFIG.supabaseUrl,publishableKey:APP_CONFIG.supabasePublishableKey});
  if(!client){$('#admin-login-feedback').textContent='Backend non ancora configurato.';return;}
  service=createAdminService(client);
  locationManager=createAdminLocationManager({
    resolve:field=>resolveFieldLocation(field),
    persist:(row,location,{operationId}={})=>service.setFieldLocation({operationId,projectId:row.projectId,fieldId:row.fieldId,...location}),
    onResolved:(row,location)=>{projects=patchAdminFieldLocation(projects,row,location);const data=render();if(activeSection==='fields'&&selectedRow?.rowId===row.rowId){selectedRow=data.fieldRows.find(item=>item.rowId===row.rowId)??selectedRow;views.renderDetail('fields',selectedRow);}},
    onError:error=>{$('#admin-feedback').textContent=`Località non aggiornata: ${error.message}`;}
  });
  const {data}=await client.auth.getSession();
  if(data.session?.user&&!data.session.user.is_anonymous)await showDashboard(data.session.user);
}

$('#admin-login-form').addEventListener('submit',async event=>{event.preventDefault();if(!client)return;const form=new FormData(event.currentTarget);const {data,error}=await client.auth.signInWithPassword({email:form.get('email'),password:form.get('password')});if(error){$('#admin-login-feedback').textContent=error.message;return;}await showDashboard(data.user);});
$('#admin-logout').addEventListener('click',async()=>{await client?.auth.signOut();location.reload();});
$('#detail-close').addEventListener('click',()=>{selectedProjectId=null;selectedRow=null;views.clearDetail();});
for(const button of document.querySelectorAll('[data-admin-section]'))button.addEventListener('click',()=>{activeSection=button.dataset.adminSection;views.clearDetail();render();$('#admin-list').scrollIntoView({behavior:'smooth',block:'start'});});
for(const card of document.querySelectorAll('[data-kpi]'))card.addEventListener('click',()=>{const kind=card.dataset.kpi;if(kind==='quotes'){$('#filter-status').value='quote_requested';activeSection='projects';}else activeSection=kind==='clients'?'clients':kind==='projects'?'projects':'fields';views.clearDetail();render();$('#admin-list').scrollIntoView({behavior:'smooth',block:'start'});});

$('#detail-save-status').addEventListener('click',async()=>{if(!selectedProjectId||!selectedRow)return;try{const saved=await service.updateProjectStatus(selectedProjectId,$('#detail-status').value);const project=projects.find(row=>String(row.id)===String(selectedProjectId));if(project)project.status=saved.status;selectedRow.status=saved.status;render();views.renderDetail('projects',selectedRow);$('#detail-feedback').textContent='Stato aggiornato.';}catch(error){$('#detail-feedback').textContent=`Aggiornamento non riuscito: ${error.message}`;}});
$('#detail-note-form').addEventListener('submit',async event=>{event.preventDefault();if(!selectedProjectId||!currentUser)return;const form=new FormData(event.currentTarget);try{await service.addNote(selectedProjectId,currentUser.id,form.get('body'));event.currentTarget.reset();await renderNotes(selectedProjectId);$('#detail-feedback').textContent='Nota aggiunta.';}catch(error){$('#detail-feedback').textContent=`Nota non salvata: ${error.message}`;}});
$('#field-location-form').addEventListener('submit',async event=>{event.preventDefault();if(!selectedRow||activeSection!=='fields')return;const form=new FormData(event.currentTarget);try{await saveFieldLocation(selectedRow,{locationLabel:form.get('locationLabel'),municipality:form.get('municipality'),province:form.get('province'),region:form.get('region')});$('#detail-feedback').textContent='Località del campo aggiornata.';}catch(error){$('#detail-feedback').textContent=`Località non salvata: ${error.message}`;}});
$('#detail-restore-project').addEventListener('click',async()=>{if(!selectedProjectId)return;try{await service.restoreProject(crypto.randomUUID(),selectedProjectId);await loadProjects();$('#detail-feedback').textContent='Progetto ripristinato.';}catch(error){$('#detail-feedback').textContent=`Ripristino non riuscito: ${error.message}`;}});
$('#detail-restore-revision').addEventListener('click',async()=>{if(!selectedProjectId)return;const revisionNumber=Number($('#detail-revision-number').value);if(!Number.isInteger(revisionNumber)||revisionNumber<1){$('#detail-feedback').textContent='Indica una revisione valida.';return;}try{await service.restoreRevision(crypto.randomUUID(),selectedProjectId,revisionNumber);await loadProjects();$('#detail-feedback').textContent='Revisione ripristinata come nuovo stato corrente.';}catch(error){$('#detail-feedback').textContent=`Ripristino revisione non riuscito: ${error.message}`;}});

for(const id of ['#filter-environment','#filter-status','#filter-zone','#filter-company','#filter-variety','#filter-rootstock','#filter-context','#filter-plants','#filter-area','#filter-campaign','#filter-origin','#filter-owner','#filter-deleted','#filter-query','#filter-planting-status'])document.querySelector(id).addEventListener('input',render);
init();
