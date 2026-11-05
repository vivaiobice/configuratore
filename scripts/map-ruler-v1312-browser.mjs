// Audit the ephemeral ruler with the shipped app and real MapLibre/Draw.
// Run: node scripts/map-ruler-v1312-browser.mjs
// Full shipped app and real MapLibre/Draw; libraries, map tiles, auth and cloud storage are fixtures.
// Real IndexedDB and native inputs/downloads are exercised. No remote mutation is allowed.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';


const require=createRequire(import.meta.url);
const {chromium}=require((process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES??'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules')+'/playwright');
const root=resolve(process.env.MAP_RULER_V1312_BROWSER_ROOT??fileURLToPath(new URL('../',import.meta.url)));
const [{createInitialState},{ensureProjectFields}]=await Promise.all([
 import(pathToFileURL(resolve(root,'src/state.js')).href),
 import(pathToFileURL(resolve(root,'src/fields.js')).href)
]);
const output=resolve(process.env.MAP_RULER_V1312_BROWSER_OUTPUT??resolve(root,'../qa-runtime/browser-results'));
await mkdir(output,{recursive:true});
const assets=process.env.MAP_VISIBILITY_BROWSER_ASSETS??resolve(root,'../qa-runtime');
// Runtime cache sits outside the application; only pinned library assets may be fetched.
async function pinnedAsset(path,url){try{return await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;const response=await fetch(url);if(!response.ok)throw new Error('Pinned browser asset download failed: '+url);const data=await response.text();await mkdir(dirname(path),{recursive:true});await writeFile(path,data);return data;}}
const maplibre=await pinnedAsset(process.env.COUNTS_MAPLIBRE_PATH??resolve(assets,'maplibre-gl.js'),'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js');
const draw=await pinnedAsset(process.env.COUNTS_MAPBOX_DRAW_PATH??resolve(assets,'mapbox-gl-draw.js'),'https://unpkg.com/@mapbox/mapbox-gl-draw@1.5.0/dist/mapbox-gl-draw.js');
const maplibreCss=await pinnedAsset(process.env.COUNTS_MAPLIBRE_CSS_PATH??resolve(assets,'maplibre-gl.css'),'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css');
const drawCss=await pinnedAsset(process.env.COUNTS_MAPBOX_DRAW_CSS_PATH??resolve(assets,'mapbox-gl-draw.css'),'https://unpkg.com/@mapbox/mapbox-gl-draw@1.5.0/dist/mapbox-gl-draw.css');
const moduleHashes=new Map(),servedHashes=new Map(),servedVersions=new Map();
// Deterministic local raster fixtures keep MapLibre's load lifecycle independent
// of aborted internet tile requests. Satellite imagery itself is outside this UI audit.
const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGN48ubBfwAJGAOwBa2qBwAAAABJRU5ErkJggg==','base64');
const referenceTile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==','base64');
const cloudFiles=new Map();
const server=createServer(async(req,res)=>{try{
  let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname.startsWith('/__fixture_media/')){const value=cloudFiles.get(pathname.slice('/__fixture_media/'.length));if(!value){res.writeHead(404);return res.end('Missing fixture media');}res.setHeader('Content-Type',value.mime);res.setHeader('Content-Disposition','attachment; filename="'+value.name+'"');return res.end(Buffer.from(value.data,'base64'));}
  if(pathname.endsWith('/'))pathname+='index.html';
  const path=resolve(root,'.'+pathname);
  if(!path.startsWith(root+'/'))throw new Error('Forbidden');
  res.setHeader('Content-Type',({'.js':'application/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.ttf':'font/ttf'})[extname(path)]??'application/octet-stream');
  const bytes=await readFile(path),hash=createHash('sha256').update(bytes).digest('hex');servedHashes.set(pathname,hash);if(!servedVersions.has(pathname))servedVersions.set(pathname,new Set());servedVersions.get(pathname).add(hash);if(pathname.endsWith('.js'))moduleHashes.set(pathname,hash);res.end(bytes);
}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
const exposeMap=`;const OriginalMap=maplibregl.Map;maplibregl.Map=class extends OriginalMap{
  constructor(...args){super(...args);window.__map=this;this.on('load',()=>{this.__initialLoad=true;});}};`;
const sdk=`export function createClient(){
  const user=window.__fixture.user,session={user,access_token:'fixture'};window.__fixtureWrites??=[];
  const mediaKey='qa-field-media-records',blobKey='qa-field-media-blobs';
  const read=key=>JSON.parse(sessionStorage.getItem(key)||'{}'),write=(key,data)=>sessionStorage.setItem(key,JSON.stringify(data));
  const mediaChain=()=>{let op='select',input=null,one=false,filters=[],windowRange=null;
    const query=new Proxy({}, {get(_target,key){
      if(key==='then')return(done,fail)=>Promise.resolve().then(()=>{
        let db=read(mediaKey),rows=Object.values(db).filter(r=>filters.every(([k,v])=>r[k]===v));
        if(op==='insert'){const values=Array.isArray(input)?input:[input];for(const r of values)db[r.id]={...r,created_at:new Date().toISOString()};rows=values.map(r=>db[r.id]);write(mediaKey,db);}
        if(op==='update'){rows=rows.map(r=>db[r.id]={...r,...input});write(mediaKey,db);}
        if(op==='delete'){for(const r of rows)delete db[r.id];write(mediaKey,db);}
        rows.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));if(windowRange)rows=rows.slice(windowRange[0],windowRange[1]+1);
        return{data:one?(rows[0]??null):rows,error:null};
      }).then(done,fail);
      return(...args)=>{if(['insert','update','delete'].includes(key)){op=key;input=args[0];}if(key==='eq')filters.push(args);if(key==='range')windowRange=args;if(key==='single'||key==='maybeSingle')one=true;return query;};
    }});return query;};
  const storage={from(){return{async upload(path,file){const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);const db=read(blobKey);db[path]={mime:file.type,name:file.name,data:btoa(binary)};write(blobKey,db);await window.__fixtureSaveBlob(path,db[path]);return{data:{path},error:null};},async remove(paths){const db=read(blobKey);for(const path of paths)delete db[path];write(blobKey,db);return{data:[],error:null};},async createSignedUrl(path){return{data:{signedUrl:location.origin+'/__fixture_media/'+encodeURIComponent(path)},error:null};}};}};
  const chain=table=>{if(table==='field_media')return mediaChain();let row=null,single=false,filters=[];const query=new Proxy({}, {get(_target,key){
    if(key==='then')return (done,fail)=>Promise.resolve({data:single?(table==='profiles'?{
      user_id:user.id,owner_kind:'user',display_name:'Marco Obice',username:'marco_obice_profilo_aziendale',first_name:'Marco',last_name:'Obice',company_name:'Vivai Obice Società Semplice Agricola',address:'Via Fontanette 1',city:'Santo Stefano Belbo',province:'CN',postal_code:'12058',vat_number:'01234567890',
      phone:'123',email:'test@example.test',...row}:{id:table==='project_fields'?'fixture-cloud-field-'+(filters.find(([key])=>key==='client_field_id')?.[1]??'unknown'):table==='projects'?'fixture-project':'fixture',...Object.fromEntries(filters),...row}):[],error:null}).then(done,fail);
    return (...args)=>{if(key==='eq')filters.push(args);if(['upsert','insert','update','delete'].includes(key)){row=args[0];window.__fixtureWrites.push({table,operation:key});}if(key==='single'||key==='maybeSingle')single=true;return query;};
  }});return query;};
  return {auth:{async getSession(){if(!location.pathname.startsWith('/conteggi')&&!window.__map?.__initialLoad&&!window.__map?.loaded())await new Promise(done=>window.__map.once('load',done));return {data:{session},error:null};},
    onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}},from:chain,storage,
    functions:{async invoke(name,{body}){if(name!=='counts-api')throw new Error('Only non-delivery Counts fixture is enabled');return {data:body.action==='pull'?{lists:[],counts:[],submissions:[],nextCursor:null}:body.action==='mutate'?{value:{...body.input.value,revision:body.input.expectedRevision+1,syncState:'synced'}}:{accepted:true},error:null};}},
    rpc(name){window.__fixtureWrites.push({rpc:name});return Promise.resolve({data:{status:name==='create_project_revision'?'revision_created':'applied',projectId:'fixture-project',version:1,revisionNumber:1},error:null});}};
}`;
const fixture=JSON.parse(await readFile(resolve(root,'tests/fixtures/l-shaped-portions.json'),'utf8'));
const state=createInitialState();
state.project=ensureProjectFields({...state.project,localProjectId:'00000000-0000-4000-8000-000000001312',localProjectName:'Ruler audit',activeFieldId:'l-field',fields:[
 {...state.project.fields[0],...fixture,id:'l-field',geometry:fixture.polygon,orientationLocked:true,headlandWidthM:4,label:'Campo A',rowPortions:[]},
 {...state.project.fields[0],id:'plain-field',geometry:[[.001,45],[.0015,45],[.0015,45.0005],[.001,45.0005],[.001,45]],orientationDeg:45,orientationLocked:true,label:'Campo B',rowCurvePoints:[{id:'plain-curve',position:.5,offsetM:2}],rowPortions:[]}
]});
const owner='00000000-0000-4000-8000-000000000125',draftKey='vivai-obice:configuratore:draft:live:'+owner;
const views=[['desktop',{width:1440,height:900}],['phone',{width:369,height:800}],['small',{width:360,height:640}],['landscape',{width:844,height:390}]];
const reports=[];
let browser;
async function settle(page){await page.waitForFunction(()=>window.__map&&!__map.isMoving());await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));}
async function appSnapshot(page){return page.evaluate(key=>{
 const envelope=JSON.parse(localStorage.getItem(key));
 return {fixtureWrites:window.__fixtureWrites??[],project:envelope.state.project,workspace:envelope.workspace,storage:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),rows:__map.getSource('vineyard-rows')?._data,portions:__map.getSource('row-portions')?._data,draw:window.__draw?.getAll(),drawMode:window.__draw?.getMode(),manual:__map.getSource('manual-draw')?._data,metrics:[...document.querySelectorAll('.map-summary-grid strong,.map-summary-grid b')].map(n=>[n.id,n.textContent]),canvasClass:__map.getCanvas().className};
},draftKey);}
async function rulerSnapshot(page){return page.evaluate(()=>{
 const map=__map,style=map.getStyle(),sources=Object.fromEntries(Object.keys(style.sources).filter(id=>/ruler/i.test(id)).map(id=>[id,map.getSource(id)?._data])),features=Object.values(sources).flatMap(data=>data?.features??[]),button=document.querySelector('#map-ruler-button'),label=document.querySelector('.map-ruler-label'),r=button?.getBoundingClientRect();
 return {endpoints:[...document.querySelectorAll('.map-ruler-endpoint')].map(n=>n.textContent),overlayCount:document.querySelectorAll('.map-ruler-overlay').length,hintCount:document.querySelectorAll('.map-ruler-hint').length,active:button?.getAttribute('aria-pressed'),sources,features,lines:features.filter(f=>f.geometry?.type==='LineString'),points:features.filter(f=>f.geometry?.type==='Point'),label:label?.textContent??'',labels:[...document.querySelectorAll('.map-ruler-label')].map(n=>n.textContent),markers:[...document.querySelectorAll('[class*="ruler"]')].filter(n=>n.closest('.maplibregl-marker')).map(n=>({class:n.className,text:n.textContent})),button:r?{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,visible:button.checkVisibility({checkVisibilityCSS:true}),hit:button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),title:button.title,label:button.getAttribute('aria-label')}:null,documentWidth:document.documentElement.scrollWidth,viewport:{width:innerWidth,height:innerHeight}};
});}
async function safePoints(page){return page.evaluate(()=>{
 const canvas=__map.getCanvas(),r=canvas.getBoundingClientRect(),candidates=[];
 for(const yf of [.3,.45,.6,.75])for(const xf of [.25,.4,.6,.75]){
  const x=r.left+r.width*xf,y=r.top+r.height*yf;
  if(x>10&&x<innerWidth-10&&y>10&&y<innerHeight-10&&document.elementFromPoint(x,y)===canvas)candidates.push({x,y});
 }
 let pair=null,max=0;for(const a of candidates)for(const b of candidates){const distance=Math.hypot(a.x-b.x,a.y-b.y);if(distance>max){pair=[a,b];max=distance;}}
 if(!pair||max<40)throw new Error('Two free map tap targets unavailable: '+JSON.stringify({rect:{x:r.x,y:r.y,width:r.width,height:r.height},candidates}));return pair;
});}
function unchanged(before,after,stage,{storage=true}={}){
 for(const key of ['project','rows','portions','draw','drawMode','manual','metrics','canvasClass','fixtureWrites'])assert.ok(isDeepStrictEqual(after[key],before[key]),stage+': '+key+' untouched'+(key==='fixtureWrites'?' '+JSON.stringify({before:before[key],after:after[key]}):''));
 if(storage){assert.ok(isDeepStrictEqual(after.workspace,before.workspace),stage+': workspace untouched');assert.ok(isDeepStrictEqual(after.storage,before.storage),stage+': localStorage byte identical');}
}
function assertButton(value,stage){
 assert.ok(value.button?.visible&&value.button.hit,stage+': ruler visible and receives pointer');
 assert.ok(value.button.left>=0&&value.button.right<=value.viewport.width&&value.button.top>=0&&value.button.bottom<=value.viewport.height,stage+': ruler fits viewport');
 assert.ok(value.button.width<=52&&value.button.height<=52,stage+': ruler icon stays small');
 assert.ok(value.button.label,stage+': accessible ruler name');assert.equal(value.documentWidth,value.viewport.width,stage+': no page horizontal overflow');
}
function empty(value,stage){assert.equal(value.active,'false',stage+': button inactive');assert.equal(value.lines.length,0,stage+': no ruler line');assert.equal(value.points.length,0,stage+': no ruler points');assert.equal(value.label,'',stage+': no ruler label');assert.deepEqual(value.markers,[],stage+': no ruler markers');assert.deepEqual(value.endpoints,[],stage+': no endpoint labels');assert.equal(value.overlayCount,0,stage+': no ruler overlay');assert.equal(value.hintCount,0,stage+': no ruler instruction');}
async function rulerCycle(page,name,{nativeTouch=false,screenshot=false,reloadStyle=false}={}){
 await page.locator('#map-ruler-button').scrollIntoViewIfNeeded();
 const before=await appSnapshot(page),initial=await rulerSnapshot(page);assertButton(initial,name);empty(initial,name+' initial');
 const action=nativeTouch?(x,y)=>page.touchscreen.tap(x,y):(x,y)=>page.mouse.click(x,y);
 await page.locator('#map-ruler-button').click();assert.equal((await rulerSnapshot(page)).active,'true',name+': activated');
 const [a,b]=await safePoints(page);await action(a.x,a.y);
 let one=await rulerSnapshot(page);assert.equal(one.lines.length,0,name+': one point has no line');assert.deepEqual(one.endpoints,['A'],name+': one endpoint A');assert.equal(one.label,'',name+': one point has no distance');
 await page.locator('#map-ruler-button').click();empty(await rulerSnapshot(page),name+' one-point off');
 await page.locator('#map-ruler-button').click();await action(a.x,a.y);await action(b.x,b.y);
 await page.waitForFunction(()=>__map.getSource('map-ruler')?._data?.features?.some(feature=>feature.geometry.type==='LineString'),null,{timeout:2000}).catch(()=>{});
 const two=await rulerSnapshot(page);assert.deepEqual(two.endpoints,['A','B'],name+': endpoint labels A and B');assert.equal(two.hintCount,0,name+': completed ruler has no instruction');assert.equal(two.active,'true');assert.equal(two.lines.length,1,name+': exactly one A/B line');assert.equal(two.lines[0].geometry.coordinates.length,2,name+': exactly two endpoints');assert.equal(two.labels.length,1,name+': one distance label');assert.match(two.label,/^[\d\s.,]+\s*(?:m|km)$/,name+': label contains only distance');
 // Verify geodesic horizontal distance independently, allowing the display rounding.
 const [p,q]=two.lines[0].geometry.coordinates,toRad=x=>x*Math.PI/180,dLat=toRad(q[1]-p[1]),dLon=toRad(q[0]-p[0]),h=Math.sin(dLat/2)**2+Math.cos(toRad(p[1]))*Math.cos(toRad(q[1]))*Math.sin(dLon/2)**2,expected=6371008.8*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h)),display=Number(two.label.replace(/\s*(?:km|m)\s*$/,'').replace(/\s/g,'').replace(',','.'))*(/km\s*$/.test(two.label)?1000:1);
 assert.ok(Math.abs(display-expected)<=Math.max(1,expected*.01),name+': horizontal geodesic display matches endpoints');
 if(screenshot)await page.screenshot({path:resolve(output,name+'-complete.png')});
 // Base layer switches are presentation changes, keeping the ephemeral overlay.
 await page.evaluate(()=>{__map.setLayoutProperty('base-satellite','visibility','none');__map.setLayoutProperty('base-street','visibility','visible');});
 assert.deepEqual((await rulerSnapshot(page)).lines,two.lines,name+': base layer switch preserves ruler');
 if(reloadStyle){
  // Last acceptance group: genuine MapLibre source/layer loss plus style reload.
  await page.evaluate(()=>{const style=__map.getStyle();style.layers=style.layers.filter(layer=>!/ruler/i.test(layer.id));for(const id of Object.keys(style.sources))if(/ruler/i.test(id))delete style.sources[id];__map.setStyle(style,{diff:false});});
  await page.waitForFunction(()=>Object.keys(__map.getStyle()?.sources??{}).some(id=>/ruler/i.test(id)),null,{timeout:5000});
  assert.deepEqual((await rulerSnapshot(page)).lines,two.lines,name+': style reload restores active ruler');
 }
 await page.locator('#map-ruler-button').click();empty(await rulerSnapshot(page),name+' complete off');
 await settle(page);unchanged(before,await appSnapshot(page),name);
 return {name,distance:two.label,expectedMeters:expected,button:initial.button,points:[a,b],styleRestore:reloadStyle,localStorageUnchanged:true};
}
async function touchGestures(page,name){
 const [a,b]=await safePoints(page),session=await page.context().newCDPSession(page);await page.locator('#map-ruler-button').click();
 const touch=(id,x,y)=>({id,x,y,radiusX:1,radiusY:1,force:1});
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch(1,a.x,a.y)]});
 await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touch(1,a.x+35,a.y+20)]});
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 let current=await rulerSnapshot(page);assert.equal(current.lines.length,0,name+': drag creates no line');assert.equal(current.points.length,0,name+': drag creates no point');assert.deepEqual(current.markers,[],name+': drag creates no markers');
 const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch(1,mid.x-15,mid.y),touch(2,mid.x+15,mid.y)]});
 await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touch(1,mid.x-35,mid.y),touch(2,mid.x+35,mid.y)]});
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 current=await rulerSnapshot(page);assert.equal(current.lines.length,0,name+': pinch creates no line');assert.equal(current.points.length,0,name+': pinch creates no point');assert.deepEqual(current.markers,[],name+': pinch creates no markers');
 await page.locator('#map-ruler-button').click();empty(await rulerSnapshot(page),name+' gestures off');await settle(page);await session.detach();return {dragIgnored:true,pinchIgnored:true};
}
async function drawingGuard(page,name){
 await page.locator('#draw-button').click();const [a,b]=await safePoints(page),c={x:b.x,y:a.y};
 for(const point of [a,b,c])await page.mouse.click(point.x,point.y);const before=await appSnapshot(page);
 assert.equal(before.manual.features.filter(feature=>feature.geometry.type==='Point').length,3,name+': real three-vertex drawing draft exists');
 const disabled=await page.locator('#map-ruler-button').isDisabled();
 if(disabled){await page.locator('#map-ruler-button').evaluate(button=>button.click());unchanged(before,await appSnapshot(page),name+' disabled ruler preserves drawing');}
 else{
  await page.locator('#map-ruler-button').click();await page.mouse.dblclick(a.x,a.y);unchanged(before,await appSnapshot(page),name+' ruler double click preserves drawing');
  await page.locator('canvas.maplibregl-canvas').focus();await page.keyboard.press('Enter');unchanged(before,await appSnapshot(page),name+' ruler Enter preserves drawing');
  await page.keyboard.press('Escape');empty(await rulerSnapshot(page),name+' ruler Escape');unchanged(before,await appSnapshot(page),name+' Escape preserves drawing');
 }
 await page.mouse.click(b.x,b.y);const after=await appSnapshot(page);assert.equal(after.manual.features.filter(feature=>feature.geometry.type==='Point').length,before.manual.features.filter(feature=>feature.geometry.type==='Point').length+1,name+': normal drawing resumes');
 await page.keyboard.press('Escape');return {liveDrawingPreserved:true,normalDrawingResumes:true,disabledDuringDrawing:disabled};
}
async function finishCommandGuard(page,name){
 const camera=()=>page.evaluate(()=>({pan:__map.dragPan.isEnabled(),zoom:__map.doubleClickZoom.isEnabled(),cursor:__map.getCanvas().style.cursor}));
 const idle=await camera();await page.locator('#edit-vertices-button').click();assert.equal((await camera()).pan,false,name+': desktop vertex editing owns pan lock');
 await page.locator('#map-ruler-button').click();await page.locator('#edit-vertices-button').click();
 if((await rulerSnapshot(page)).active==='true')await page.locator('#map-ruler-button').click();
 assert.deepEqual(await camera(),idle,name+': finishing vertex edit releases camera after ruler');
 await page.locator('#draw-button').click();const [a,b]=await safePoints(page);for(const p of [a,b,{x:b.x,y:a.y}])await page.mouse.click(p.x,p.y);
 await page.locator('#map-ruler-button').click();await page.locator('#map-add-field-button').click();if((await rulerSnapshot(page)).active==='true')await page.locator('#map-ruler-button').click();
 assert.deepEqual(await camera(),idle,name+': finishing polygon releases camera after ruler');return {finishVertexCameraRestored:true,finishPolygonCameraRestored:true};
}
try{
 const executablePath=process.env.MAP_VISIBILITY_CHROMIUM_PATH??process.env.COUNTS_CHROMIUM_PATH??'/workspace/sites/dashboard-vivai-obice/.sites-runtime/browser/chromium';
 browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox','--disable-dev-shm-usage']});
 const selected=process.env.MAP_RULER_V1312_BROWSER_VIEW?.split(',');
 for(const [name,viewport]of views.filter(([name])=>!selected||selected.includes(name))){
  const desktop=name==='desktop',context=await browser.newContext({viewport,isMobile:!desktop,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage(),errors=[],checks=[];
  page.setDefaultTimeout(20000);page.on('pageerror',error=>errors.push(error.message));
  const workspace={version:1,ownerId:owner,projectId:state.project.localProjectId,fieldId:state.project.activeFieldId,map:{drawing:false,mode:'perimeter',vertices:[],previousPerimeter:null,editRing:null,camera:{center:[0,44.9998],zoom:17,bearing:0}},navigation:{mobile:{screen:'map',transaction:false},fullscreen:false,transactionSnapshot:null}};
  await context.addInitScript(({draftKey,state,workspace,owner})=>{window.__fixture={user:{id:owner,is_anonymous:true,email:'qa@example.test',app_metadata:{}}};if(!localStorage.getItem(draftKey))localStorage.setItem(draftKey,JSON.stringify({version:3,state,workspace,savedAt:new Date().toISOString()}));localStorage.setItem('vivai-obice:configuratore:consent','necessary');},{draftKey,state,workspace,owner});
  let blockedRequests=0,localTileRequests=0;
  await context.route('**/*',async route=>{const url=new URL(route.request().url());if(url.origin===base)return route.continue();
   if(url.href==='https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js')return route.fulfill({contentType:'application/javascript',body:maplibre+exposeMap});
   if(url.href==='https://unpkg.com/@mapbox/mapbox-gl-draw@1.5.0/dist/mapbox-gl-draw.js')return route.fulfill({contentType:'application/javascript',body:draw+';const OriginalDraw=MapboxDraw;window.MapboxDraw=class extends OriginalDraw{constructor(...args){super(...args);window.__draw=this;}};'});
   if(url.href==='https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css')return route.fulfill({contentType:'text/css',body:maplibreCss});
   if(url.href==='https://unpkg.com/@mapbox/mapbox-gl-draw@1.5.0/dist/mapbox-gl-draw.css')return route.fulfill({contentType:'text/css',body:drawCss});
   if(url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')return route.fulfill({contentType:'application/javascript',body:sdk});
   if(url.hostname==='server.arcgisonline.com'&&url.pathname.includes('/MapServer/tile/')||url.hostname==='tile.openstreetmap.org'){localTileRequests++;return route.fulfill({contentType:'image/png',body:url.pathname.includes('/Reference/')?referenceTile:tile});}
   blockedRequests++;return route.abort();});
  try{
   await page.goto(base+'/');await page.waitForFunction(key=>window.__map?.getSource('row-portions')&&JSON.parse(localStorage.getItem(key))?.workspace?.savedAt&&!document.querySelector('.workspace-restore-gate'),draftKey);
   await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.state?.cloud?.syncState==='synced',draftKey);await settle(page);
   const baseline=await appSnapshot(page);
   if(process.env.MAP_RULER_V1312_BROWSER_DRAWING_ONLY==='1'){checks.push({name:name+'-drawing',...await drawingGuard(page,name)});assert.deepEqual(errors,[]);reports.push({name,viewport,passed:true,checks,blockedRequests,localTileRequests,errors});console.log(name+': drawing guard passed');continue;}
   if(process.env.MAP_RULER_V1312_BROWSER_FINISH_ONLY==='1'){checks.push({name:name+'-finish-commands',...await finishCommandGuard(page,name)});assert.deepEqual(errors,[]);reports.push({name,viewport,passed:true,checks,blockedRequests,localTileRequests,errors});console.log(name+': finish command guards passed');continue;}
   checks.push(await rulerCycle(page,name+'-main',{nativeTouch:!desktop,screenshot:true}));
   if(desktop){
    await page.evaluate(()=>__map.jumpTo({zoom:12}));await settle(page);const kilometers=await rulerCycle(page,name+'-kilometers');assert.match(kilometers.distance,/km\s*$/,'long map span is displayed in kilometers');checks.push(kilometers);
    await page.evaluate(()=>__map.jumpTo({zoom:17}));await settle(page);checks.push({name:name+'-drawing',...await drawingGuard(page,name)});
    checks.push({name:name+'-finish-commands',...await finishCommandGuard(page,name)});
   }
   if(!desktop){checks.push({name:name+'-gestures',...await touchGestures(page,name)});const after=await appSnapshot(page);unchanged(baseline,after,name+' gestures',{storage:false});
    // Leaving an active ruler clears its ephemeral endpoints.
    await page.locator('#map-ruler-button').click();const [a]=await safePoints(page);await page.touchscreen.tap(a.x,a.y);await page.locator('#mobile-app [data-view="fields"]').click();empty(await rulerSnapshot(page),name+' navigation clears');
    await page.locator('.mobile-field-card[data-field-id="l-field"]').click();await settle(page);checks.push(await rulerCycle(page,name+'-detail',{nativeTouch:true,screenshot:name==='phone'}));
    await page.locator('#mobile-edit-parameters').click();await settle(page);checks.push(await rulerCycle(page,name+'-parameters',{nativeTouch:true,screenshot:name==='phone'}));
    await page.locator('#mobile-parameters-map').click();await settle(page);checks.push(await rulerCycle(page,name+'-editor',{nativeTouch:true,screenshot:name==='phone'}));
    await page.locator('#map-ruler-button').click();const [last]=await safePoints(page);await page.touchscreen.tap(last.x,last.y);await page.locator('#mobile-editor-next').click();empty(await rulerSnapshot(page),name+' editor close clears');
   }
   if(process.env.MAP_RULER_V1312_BROWSER_SKIP_STYLE!=='1'){await settle(page);checks.push(await rulerCycle(page,name+'-style-reload',{nativeTouch:!desktop,reloadStyle:true}));}
   assert.deepEqual(errors,[],name+': no browser runtime errors');reports.push({name,viewport,passed:true,checks,blockedRequests,localTileRequests,errors});console.log(name+': '+checks.length+' ruler acceptance groups passed');
  }catch(error){await page.screenshot({path:resolve(output,name+'-failure.png')});reports.push({name,viewport,passed:false,error:error.stack,ruler:await rulerSnapshot(page),styleLoaded:await page.evaluate(()=>__map.isStyleLoaded()),checks,errors});console.error(name+': '+error.stack);throw error;}
  finally{await context.close();}
 }
}finally{
 await browser?.close();server.close();await writeFile(resolve(output,'map-ruler-v1312-results.json'),JSON.stringify({testedAt:new Date().toISOString(),root,reports},null,2));
}
console.log('PASS: ruler acceptance in '+reports.length+' viewports; no real remote writes.');
