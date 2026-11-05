import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
const implementation=await import('../src/map-ruler.js').catch(()=>({}));
function setup(){
 assert.equal(typeof implementation.createMapRuler,'function','temporary ruler is implemented');
 const {document}=parseHTML('<div class="map-wrap"><div id="map"><canvas></canvas></div></div>');
 const sources=new Map(),layers=new Map(),events=new Map();let pan=false,zoom=true;
 const map={getContainer:()=>document.querySelector('#map'),getCanvas:()=>document.querySelector('canvas'),isStyleLoaded:()=>true,
  getSource:id=>sources.get(id),addSource(id,source){sources.set(id,{...source,setData(data){this.data=data;}});},getLayer:id=>layers.get(id),addLayer:layer=>layers.set(layer.id,layer),
  on(name,fn){if(!events.has(name))events.set(name,new Set());events.get(name).add(fn);},off(name,fn){events.get(name)?.delete(fn);},project:([lng,lat])=>({x:120+lng*100,y:100+lat*100}),
  doubleClickZoom:{isEnabled:()=>zoom,enable(){zoom=true;},disable(){zoom=false;}},dragPan:{isEnabled:()=>pan,enable(){pan=true;},disable(){pan=false;}}};
 let activations=0;const ruler=implementation.createMapRuler({map,onActivate:()=>activations++});
 return {document,map,ruler,sources,layers,events,get pan(){return pan;},get zoom(){return zoom;},get activations(){return activations;},fire:name=>events.get(name)?.forEach(fn=>fn())};
}
test('two points show only the geodesic A–B distance; another click cannot change the completed measure',()=>{
 const c=setup();c.ruler.button.click();c.ruler.addPoint([0,0]);c.ruler.addPoint([0,.001]);
 assert.match(c.document.querySelector('.map-ruler-label').textContent,/111,2\s*m/);
 assert.deepEqual(c.ruler.getState().points,[[0,0],[0,.001]]);
 c.ruler.addPoint([8,44]);assert.deepEqual(c.ruler.getState().points,[[0,0],[0,.001]]);
 assert.equal(c.activations,1);assert.equal(c.ruler.button.getAttribute('aria-pressed'),'true');
});
for(const count of [0,1,2])test(`the same icon closes and removes all ruler visuals after ${count} points`,()=>{
 const c=setup();c.ruler.button.click();for(let i=0;i<count;i++)c.ruler.addPoint([0,i*.001]);c.ruler.button.click();
 assert.equal(c.ruler.isActive(),false);assert.deepEqual(c.ruler.getState().points,[]);
 assert.equal(c.document.querySelector('.map-ruler-overlay'),null);assert.equal(c.document.querySelector('.map-ruler-hint'),null);
 for(const source of c.sources.values())assert.equal(source.data.features.length,0);
 assert.equal(c.pan,false);assert.equal(c.zoom,true);
});
test('style rebuild redraws the temporary measurement without losing its points',()=>{
 const c=setup();c.ruler.button.click();c.ruler.addPoint([8,44]);c.ruler.addPoint([8.001,44]);c.sources.clear();c.layers.clear();c.fire('styledata');
 assert.ok([...c.sources.values()].some(source=>source.data.features.some(feature=>feature.geometry.type==='LineString')));
 assert.ok(c.document.querySelector('.map-ruler-label'));assert.equal(c.ruler.getState().points.length,2);
});
test('points update an existing source while imagery or source workers are still loading',()=>{
 for(const initiallyLoading of [false,true]){
  const c=setup();c.map.getStyle=()=>({version:8,sources:{},layers:[]});
  if(initiallyLoading)c.map.isStyleLoaded=()=>false;
  c.ruler.button.click();c.map.isStyleLoaded=()=>false;c.ruler.addPoint([8,44]);c.ruler.addPoint([8.001,44]);
  assert.ok([...c.sources.values()].some(source=>source.data.features.some(feature=>feature.geometry.type==='LineString'&&feature.geometry.coordinates.length===2)));
 }
});
test('a new style restores ruler layers before its base tiles have finished loading',()=>{
 const c=setup();c.ruler.button.click();c.ruler.addPoint([8,44]);c.ruler.addPoint([8.001,44]);c.sources.clear();c.layers.clear();c.map.isStyleLoaded=()=>false;c.fire('style.load');
 assert.ok([...c.sources.values()].some(source=>source.data.features.some(feature=>feature.geometry.type==='LineString')));
});
test('invalid coordinates are rejected and returned state cannot mutate an active measurement',()=>{
 const c=setup();c.ruler.button.click();for(const p of [[NaN,44],[8,91],null,[]])c.ruler.addPoint(p);
 assert.deepEqual(c.ruler.getState().points,[]);c.ruler.addPoint([8,44]);c.ruler.getState().points[0][0]=50;assert.deepEqual(c.ruler.getState().points,[[8,44]]);
});
test('map removal releases handlers and controls without restoring camera controls on a removed map',()=>{
 const c=setup();c.ruler.button.click();c.ruler.addPoint([8,44]);c.fire('remove');
 assert.equal(c.document.querySelector('#map-ruler-button'),null);assert.equal(c.document.querySelector('.map-ruler-overlay'),null);
 assert.equal(c.events.get('styledata').size,0);
});
