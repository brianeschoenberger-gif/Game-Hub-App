import {createArroyo} from './arroyo.js?v=west2';
import {createMoonlight} from './moonlight.js?v=west2';
import {createDowntown} from './downtown.js?v=west2';
import {createCoastEvents} from './coast-events.js?v=west2';
import {createAfternoon} from './afternoon.js?v=alive1';
import {createHorizon} from './coastal-horizon.js?v=arena1';
import {createTouchDrive} from './touch-drive.js?v=arena1';
import {profiles} from './vehicle-profiles.js?v=arena1';
import {buildMonster} from './monster-truck.js?v=arena1';
import {buildTrophy} from './trophy-truck.js?v=arena1';
import {makeLots,blockElevation,districtGround} from './block-layout.js?v=west2';
import {buildBlockHouses} from './block-houses.js?v=duplex1';
import {createGlazing} from './block-glass.js?v=duplex1';
import {buildBlockRoad} from './block-road.js?v=duplex1';
import {plantVerges} from './block-verges.js?v=west1';
import {buildBlockGardens} from './block-gardens.js?v=west1';
import {createParkedCar} from './parked-cars.js?v=coast2';
import {buildDuplexYard} from './duplex-yard.js?v=duplex1';
import {buildBlockHome} from './block-home.js?v=duplex1';
import {buildFrontages} from './block-frontages.js?v=west1';
import {buildDirtTrack,trackRise} from './dirt-track.js?v=arena1';
import {buildDirtProps} from './dirt-props.js?v=arena1';
import {createDirtSession,onDirt,startLine} from './dirt-session.js?v=arena1';
import {createDriving} from './driving.js?v=alive1';
import {createInterface} from './interface.js?v=golden1';
import {buildStreetscape} from './streetscape.js?v=duplex1';
import {createRouteGuide} from './route-guide.js?v=west1';
import {createCoastalAudio} from './coastal-audio.js?v=alive1';
import {createPreferences} from './preferences.js?v=golden1';
import {createDreamHome} from './dream-home.js?v=golden1';
import {createNeighborhoodMap} from './neighborhood-map.js?v=west2';
import {createSurfPractice} from './surf-practice.js?v=golden1';
import {createStreetLife} from './street-life.js?v=alive1';
import {createGameplay} from './gameplay.js?v=arena1';
import * as T from './vendor/three.module.js';import {mergeGeometries} from './vendor/BufferGeometryUtils.js';import {street} from './street-data.js?v=golden1';import {terrain} from './terrain-data.js?v=golden1';import {district} from './district-data.js?v=golden1';import {createArchitecture} from './architecture.js?v=duplex1';import {HDRLoader} from './vendor/HDRLoader.js';import {GLTFLoader} from './vendor/GLTFLoader.js';
const $=s=>document.querySelector(s),canvas=$('#game');let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true});}catch(e){$('#error').style.display='block';$('#error').textContent='This browser needs WebGL 2 graphics support. Try Chrome or Edge with hardware acceleration enabled.';throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
const detailModels=[];const assetStatus={foliage:'loading',sky:'loading',dusk:'loading',tree:'deferred',bench:'loading'};const scene=new T.Scene();scene.background=new T.Color('#c2d7e4');const camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.1,1350);const hemisphere=new T.HemisphereLight('#d5e9ff','#b99c73',.65);scene.add(hemisphere);const sun=new T.DirectionalLight('#ffe3b6',3.5);sun.position.set(-75,105,-80);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:215});sun.shadow.bias=-.00016;sun.shadow.normalBias=.024;sun.target.position.set(0,0,130);scene.add(sun,sun.target);
const lightingProfiles={day:{},dusk:{}},headlightGroups=[];
let lightingMode='day',headlightsEnabled=false;
// A west-facing afternoon key, blue skylight and a little marine haze. Keep
// the color of the direct sun separate from the indirect light in the shade.
scene.fog=new T.FogExp2('#d4dfe6',.0035);
function applyLighting(){
  const p=lightingProfiles[lightingMode], dusk=lightingMode==='dusk';
  if(p.sky)scene.background=p.sky;
  if(p.environment)scene.environment=p.environment;
  scene.userData.lightingMode=lightingMode;
  scene.environmentIntensity=dusk?.18:.53;
  scene.backgroundIntensity=dusk?.39:1.12;
  scene.backgroundBlurriness=0;
  scene.fog.color.set(dusk?'#a89da5':'#d4dfe6');
  scene.fog.density=dusk?.0045:.0035;
  sun.color.set(dusk?'#ffb06d':'#ffe1b3');
  sun.intensity=dusk?.89:4.85;
  hemisphere.color.set(dusk?'#adbfff':'#b2d3ff');
  hemisphere.groundColor.set(dusk?'#c79686':'#dcc6aa');
  hemisphere.intensity=dusk?.53:.72;
  renderer.toneMappingExposure=dusk?.91:1.01;
  for(const lights of headlightGroups)lights.visible=headlightsEnabled;
  for(const light of sceneryLights)light.visible=dusk;
}
const skyCanvas=document.createElement('canvas');skyCanvas.width=512;skyCanvas.height=256;let sk=skyCanvas.getContext('2d'),grad=sk.createLinearGradient(0,0,0,256);grad.addColorStop(0,'#80b3d9');grad.addColorStop(.5,'#d8e2e4');grad.addColorStop(.65,'#b1af94');grad.addColorStop(1,'#736f5b');sk.fillStyle=grad;sk.fillRect(0,0,512,256);let skyTex=new T.CanvasTexture(skyCanvas);skyTex.mapping=T.EquirectangularReflectionMapping;skyTex.colorSpace=T.SRGBColorSpace;const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(skyTex).texture;scene.environmentIntensity=.35;new HDRLoader().load('./assets/daylight.hdr',texture=>{texture.mapping=T.EquirectangularReflectionMapping;scene.background=texture;scene.environment=pmrem.fromEquirectangular(texture).texture;scene.environmentIntensity=.7;scene.backgroundIntensity=.8;scene.backgroundBlurriness=.008;lightingProfiles.day={sky:texture,environment:scene.environment};assetStatus.sky='ready';applyLighting();});new HDRLoader().load('./assets/dusk.hdr',texture=>{texture.mapping=T.EquirectangularReflectionMapping;lightingProfiles.dusk={sky:texture,environment:pmrem.fromEquirectangular(texture).texture};assetStatus.dusk='ready';applyLighting();},undefined,error=>{assetStatus.dusk='failed';console.error('Twilight sky failed',error)});
function absoluteHeight(x,z){let b=terrain.bounds,fx=T.MathUtils.clamp((x-b.minX)/(b.maxX-b.minX)*(terrain.nx-1),0,terrain.nx-1),fz=T.MathUtils.clamp((z-b.minZ)/(b.maxZ-b.minZ)*(terrain.nz-1),0,terrain.nz-1),i=Math.min(terrain.nx-2,Math.floor(fx)),j=Math.min(terrain.nz-2,Math.floor(fz)),u=fx-i,v=fz-j;let at=(a,b)=>terrain.heights[b*terrain.nx+a];return blockElevation(x,z,T.MathUtils.lerp(T.MathUtils.lerp(at(i,j),at(i+1,j),u),T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),u),v))}
const terrainDatum=absoluteHeight(5.445,52),pads=[];function rawHeight(x,z){return absoluteHeight(x,z)-terrainDatum}
function paddedHeight(x,z) {
  let h=rawHeight(x,z),inside=null,best=null,bestWeight=0;
  for(const p of pads) {
    const blend=p.blend||3;
    const dz=Math.max(0,Math.abs(z-p.z)-p.rz);
    if(dz>=blend)continue;
    let dx=Math.max(0,Math.abs(x-p.x)-p.rx);
    // Follow long approaches across the front yard. Keep the rear and side
    // transitions short so a house never pulls the next driveway off grade.
    if(p.approach && (x-p.x)*p.side<0)dx*=blend/p.approach;
    if(dx>=blend)continue;
    const d=Math.sqrt(dx*dx+dz*dz);
    if(d===0&&(!inside||p.rx*p.rz<inside.rx*inside.rz))inside=p;
    if(d<blend){
      const weight=1-T.MathUtils.smoothstep(d,0,blend);
      if(weight>bestWeight){best=p;bestWeight=weight}
    }
  }
  return inside?inside.h:best?T.MathUtils.lerp(h,best.h,bestWeight):h;
}

// Blend the fuel station, shop forecourt and the street as one continuous grade.
// Independent height pads previously made a steep ridge in the driveway.
const stationLevel=rawHeight(20,353), shopLevel=rawHeight(52,345);
// The base mesh stays below the sculpted track. Tires and pedestrians sample both.
pads.push({x:360,z:126,rx:46,rz:98,h:rawHeight(360,126),blend:8});
function heightAt(x,z){return groundAt(x,z)+trackRise(x,z)}
function groundAt(x,z){
  if(x<=-810)return 0;
  if(x<-340)return paddedHeight(-340,z)*T.MathUtils.smoothstep(x,-810,-340);
  if(x<-11||x>101||z<287||z>414)return paddedHeight(x,z);
  const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
  const lane=mix(stationLevel,shopLevel,smooth(x,28,44));
  const flat=mix(lane,rawHeight(76,345),smooth(x,60,69));
  const grade=mix(flat,rawHeight(x,z),smooth(z,388,409));
  const bank=smooth(x,-11,2)*(1-smooth(x,84,101))*smooth(z,287,301)*(1-smooth(z,409,414));
  return bank===1?grade:mix(paddedHeight(x,z),grade,bank);
}

const obstacles=[];const materialCache=new Map();const mat=(color,more={})=>{if(Object.values(more).every(v=>['number','string','boolean'].includes(typeof v))){let key=color+JSON.stringify(more);if(!materialCache.has(key))materialCache.set(key,new T.MeshStandardMaterial({color,roughness:.85,...more}));return materialCache.get(key)}return new T.MeshStandardMaterial({color,roughness:.85,...more})};
let seed=12345;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function texture(base,grain,joints=false){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,256,256);for(let i=0;i<14000;i++){let v=Math.floor(rnd()*255);x.fillStyle=`rgba(${v},${v},${v},${grain})`;x.fillRect(rnd()*256,rnd()*256,1+rnd()*2,1+rnd()*2)}if(joints){x.strokeStyle='#756c602f';x.lineWidth=2;for(let y=0;y<256;y+=64){x.beginPath();x.moveTo(0,y);x.lineTo(256,y);x.stroke()}}let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4,4);t.anisotropy=4;return t}
const loader=new T.TextureLoader();
function scan(id,repeat=1){let options={};for(let [kind,key] of [['diff','map'],['nor_gl','normalMap'],['rough','roughnessMap']]){let t=loader.load('./assets/'+id+'_'+kind+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=renderer.capabilities.getMaxAnisotropy();if(kind==='diff')t.colorSpace=T.SRGBColorSpace;options[key]=t}return mat('#ffffff',{...options,normalScale:new T.Vector2(.28,.28)})}
const asphalt=scan('clean_asphalt'),concrete=scan('concrete_floor'),grass=scan('aerial_grass_rock'),plaster=scan('white_plaster_rough_01',2),stucco=plaster.map,roofMat=scan('grey_roof_tiles',3),glass=new T.MeshPhysicalMaterial({color:'#809497',metalness:.25,roughness:.075,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.25}),wood=mat('#71604d'),black=mat('#25292b');

asphalt.userData.ground=true;grass.userData.ground=true;asphalt.roughness=.96;asphalt.roughnessMap=null;asphalt.normalScale.set(.13,.13);
function box(w,h,d,m,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(new T.BoxGeometry(w,h,d,1,1,h<.3&&d>3?Math.ceil(d/3):1),m);o.position.set(x,y,z);if(m.normalMap===plaster.normalMap){let position=o.geometry.attributes.position,normal=o.geometry.attributes.normal,uv=o.geometry.attributes.uv;for(let i=0;i<position.count;i++){let nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i));uv.setXY(i,(nx>.9?position.getZ(i):position.getX(i))/2,(ny>.9?position.getZ(i):position.getY(i))/2)}}if(h<.3&&y<.3&&(w>3||d>3))o.userData.warpGround=true;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function cylinder(r1,r2,h,m,x,y,z,parent=scene,n=10){let o=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
for(let key of ['map','normalMap','roughnessMap'])grass[key].repeat.set(150,150);const land=new T.Mesh(districtGround(T),grass);land.rotation.x=-Math.PI/2;land.position.set(200,-.065,200);land.userData.warpGround=true;land.receiveShadow=true;scene.add(land);
function center(z){for(let i=1;i<street.length;i++){let a=street[i-1],b=street[i];if(z<=b.z){let f=T.MathUtils.clamp((z-a.z)/(b.z-a.z),0,1);return a.x+(b.x-a.x)*f}}return street.at(-1).x}
// Bake the repeats into the UVs so all road segments share textures and a draw call.
function strip(a,b,width,material,height=0){
  const len=Math.hypot(b.x-a.x,b.z-a.z);
  const nearShops=Math.max(a.z,b.z)>287 && Math.min(a.z,b.z)<415 && Math.max(a.x,b.x)>-40 && Math.min(a.x,b.x)<116;
  const nearBlock=Math.abs(a.x)<10 && Math.abs(b.x)<10 && a.z<240 && b.z>30;
  const spacing=nearBlock?1:nearShops?1.4:4;
  const geo=new T.BoxGeometry(width,.13,len+.08,Math.ceil(width/spacing),1,Math.ceil(len/spacing));
  const uv=geo.attributes.uv;
  if(material.map)for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/5,uv.getY(i)*len/5);
  const o=new T.Mesh(geo,material);
  o.position.set((a.x+b.x)/2,height,(a.z+b.z)/2);
  o.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
  o.userData.warpGround=true;
  o.receiveShadow=true;
  scene.add(o);
  return o;
}
for(let i=1;i<street.length;i++){let a=street[i-1],b=street[i];strip(a,b,10.36,asphalt,.04);for(let side of [-1,1]){strip({x:a.x+side*5.5,z:a.z},{x:b.x+side*5.5,z:b.z},.65,asphalt,.02)}}
// Original transparent leaf clusters: irregular silhouettes replace geometric balls.
// Keep the scanned wall surface; wall UVs below use a consistent approximate scale.
const leafCanvas=document.createElement('canvas');leafCanvas.width=leafCanvas.height=256;const lc=leafCanvas.getContext('2d');
for(let i=0;i<65;i++){let x=rnd()*240+8,y=rnd()*240+8;lc.save();lc.translate(x,y);lc.rotate(rnd()*6.28);let green=70+Math.floor(rnd()*65);lc.fillStyle=`rgb(${green*.68},${green},${green*.42})`;lc.beginPath();lc.ellipse(0,0,5+rnd()*6,13+rnd()*8,0,0,Math.PI*2);lc.fill();lc.strokeStyle='#bac19a55';lc.lineWidth=.6;lc.beginPath();lc.moveTo(0,-12);lc.lineTo(0,12);lc.stroke();lc.restore()}
const leafMap=new T.CanvasTexture(leafCanvas);leafMap.colorSpace=T.SRGBColorSpace;loader.load('./assets/leaf-cluster-v1.png',texture=>{leafMap.image=texture.image;leafMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());leafMap.needsUpdate=true;texture.dispose();assetStatus.foliage='ready'},undefined,error=>{assetStatus.foliage='failed';console.error('Foliage texture failed',error)});const leaves=mat('#ffffff',{map:leafMap,alphaTest:.4,side:T.DoubleSide,roughness:1});
function foliage(x,y,z,radius,count=90){const mesh=new T.InstancedMesh(new T.PlaneGeometry(1.4,1.4),leaves,count),dummy=new T.Object3D();for(let i=0;i<count;i++){let a=rnd()*6.28,b=Math.acos(2*rnd()-1),r=radius*Math.cbrt(rnd());dummy.position.set(x+Math.sin(b)*Math.cos(a)*r,y+Math.cos(b)*r*.8,z+Math.sin(b)*Math.sin(a)*r);dummy.rotation.set(rnd()*6.28,rnd()*6.28,rnd()*6.28);dummy.scale.setScalar(.45+rnd()*.4);dummy.position.y=Math.max(.3,dummy.position.y);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}mesh.castShadow=true;mesh.receiveShadow=true;mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leafMap,alphaTest:.4});scene.add(mesh)}
function branch(a,b,r){let d=new T.Vector3().subVectors(b,a),o=cylinder(r*.45,r,d.length(),wood,0,0,0);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())}
function tree(x,z,palm=false){let h=palm?9:5.5;branch(new T.Vector3(x,0,z),new T.Vector3(x+.45,h,z+.3),.25);for(let i=0;i<5;i++){let a=i*6.28/5,b=new T.Vector3(x+Math.cos(a)*2.4,h+.2+rnd()*1.5,z+Math.sin(a)*2.4);branch(new T.Vector3(x+.3,h*.65,z),b,.12);foliage(b.x,b.y,b.z,palm?1.7:2.1,palm?35:45)}}

const lots=makeLots(center);
const glazing=createGlazing(T,lots,glass);
const architecture=createArchitecture({T,scene,box,cylinder,mat,plaster,roofMat,concrete,glass,wood,black,pads,rawHeight,obstacles,foliage,tree,scan,car,asphalt});function house(x,z,index,side){return architecture.home(x,z,side*Math.PI/2,index)}
function reserved(x,z){return (x>295&&x<720&&z>0&&z<396)||(x>-10&&x<145&&z>285&&z<402)||(x>-335&&x<-135&&z>430&&z<650)}
const lightNeighbors=buildBlockHouses({T,scene,box,cylinder,mat,plaster,roofMat,concrete,glass,black,
  pads,rawHeight,center,obstacles,scan,glazing,lots:lots.filter(lot=>!lot.player)});
const duplexLot=lots.find(l=>l.player);
// Keep the authored planting plan in a local frame. Turning the entire lot
// around keeps the shared drive on the left when looking west from the curb.
const localHome={front:12,x:25.41,z:132.3,width:8.6,depth:26.82,garageZ:123.4};
const originX=duplexLot.front+localHome.front,originZ=duplexLot.z+localHome.z;
const siteX=u=>originX-u, siteZ=v=>originZ-v;
const baseZ=duplexLot.garageZ-3.5;
const base={x:center(baseZ)-2.5,z:baseZ,name:'Golden Road'};
const onFoot={x:base.x-1.94,z:base.z-3.3};
// One level slab for the two wings, court and passage. Blend to the street.
pads.push({x:siteX(26.6),z:siteZ(129.65),rx:15.1,rz:9.4,h:rawHeight(duplexLot.front,duplexLot.z),blend:4,approach:9.2,side:-1});
for(let i=0,z=22;z<310;z+=27,i++)for(const side of [-1,1]){
  if(z>55 && z<205)continue;
  const pz=z===49 && side<0?45:z;
  const x=center(pz)+side*(22+(i%3)*1.4);
  if(!reserved(x,pz))house(x,pz,i,side);
}
function label(t,x,y,z){let c=document.createElement('canvas');c.width=512;c.height=96;let a=c.getContext('2d');a.fillStyle='#284838';a.fillRect(0,0,512,96);a.fillStyle='#fff';a.font='bold 43px sans-serif';a.textAlign='center';a.fillText(t,256,63);let o=new T.Mesh(new T.PlaneGeometry(1.6,.3),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide}));o.position.set(x,y,z);scene.add(o);return o}
for(let z of [4,330]){cylinder(.07,.07,3.3,mat('#777b7a'),center(z)+7,1.65,z);label('GOLDEN RD',center(z)+7,3.1,z)}
function agave(x,z,size=1){let positions=[],normals=[];for(let i=0;i<18;i++){let angle=i*2.4,length=(1.1+rnd())*size;let points=[];for(let j=0;j<=5;j++){let t=j/5,rad=length*t*.9,y=.12+Math.sin(t*1.2)*length*.75,w=Math.sin(t*Math.PI)*.16*size;points.push([x+Math.sin(angle)*rad-Math.cos(angle)*w,y,z+Math.cos(angle)*rad+Math.sin(angle)*w],[x+Math.sin(angle)*rad+Math.cos(angle)*w,y,z+Math.cos(angle)*rad-Math.sin(angle)*w])}for(let j=0;j<5;j++){let a=points[j*2],b=points[j*2+1],c=points[j*2+2],d=points[j*2+3];positions.push(...a,...b,...c,...b,...d,...c)}}let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals();let plant=new T.Mesh(geo,mat('#829b8a',{side:T.DoubleSide,roughness:.75}));plant.castShadow=true;plant.receiveShadow=true;scene.add(plant)}
for(let z=18,i=0;z<315;z+=27,i++){if(z>55 && z<205)continue;for(let side of [-1,1]){let x=center(z)+side*9;
if(i%3!==1){for(let k=-10;k<=10;k+=3)foliage(x,.9,z+k,1.2,25);for(let k=-10;k<=10;k+=.32)box(.16,1.3+rnd()*.22,.28,wood,x+side*.6,.7,z+k)}
if(side===1&&i!==4){for(let k=0;k<3;k++)agave(x+1+k*.55,z-7+k*2.5,1.1);box(5,.025,12,mat('#b5a589'),x+3,.012,z-4);for(let k=0;k<20;k++){let rock=new T.Mesh(new T.IcosahedronGeometry(.15+rnd()*.22,1),mat('#aaa18c'));rock.position.set(x+side*rnd()*5,.15,z-10+rnd()*12);rock.scale.y=.6;rock.castShadow=true;scene.add(rock)}}}}

// Clip the permitted map geometry to the playable neighborhood.
const bounds={minX:-340,maxX:780,minZ:-140,maxZ:660};
function clipRoad(a,b){let lo=0,hi=1,dx=b.x-a.x,dz=b.z-a.z;for(let [p,q]of[[-dx,a.x-bounds.minX],[dx,bounds.maxX-a.x],[-dz,a.z-bounds.minZ],[dz,bounds.maxZ-a.z]]){if(Math.abs(p)<1e-8){if(q<0)return null}else{let t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t)}}return lo>hi?null:[{x:a.x+dx*lo,z:a.z+dz*lo},{x:a.x+dx*hi,z:a.z+dz*hi}]}
const districtSegments=[];for(let road of district.roads.filter(r=>r.name!=='Golden Road'))for(let i=1;i<road.points.length;i++){let seg=clipRoad(road.points[i-1],road.points[i]);if(seg){let width=road.name==='Santa Fe Drive'?19:10.2;districtSegments.push({name:road.name,a:seg[0],b:seg[1],width});strip(seg[0],seg[1],width,asphalt,.04);if(road.name==='Santa Fe Drive'){let dx=seg[1].x-seg[0].x,dz=seg[1].z-seg[0].z,len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;for(let offset of [-.13,.13]){let line=strip({x:seg[0].x+nx*offset,z:seg[0].z+nz*offset},{x:seg[1].x+nx*offset,z:seg[1].z+nz*offset},.085,mat('#c6b260'),.12);line.castShadow=false}for(let side of [-1,1])strip({x:seg[0].x+nx*side*11,z:seg[0].z+nz*side*11},{x:seg[1].x+nx*side*11,z:seg[1].z+nz*side*11},2,concrete,.025)}}}
for(let i=1;i<street.length;i++)districtSegments.push({name:'Golden Road',a:street[i-1],b:street[i]});
// A condensed approach to the coast. Meet the clipped Santa Fe segment exactly.
const junction=districtSegments.filter(r=>r.name==='Santa Fe Drive').flatMap(r=>[r.a,r.b]).sort((a,b)=>a.x-b.x)[0];
function road(name,a,b,width,level){
  districtSegments.push({name,a,b,width});
  strip(a,b,width,asphalt,level);
}
const stripe=mat('#ebc366'),chalk=mat('#e7e5ce');
const west={x:-930,z:395},turn={x:-930,z:30};
road('Santa Fe Drive',junction,west,19,.04);
road('Coast Highway 101',{x:-930,z:-140},turn,18,.055);
road('Coast Highway 101',turn,west,18,.055);
road('Coast Highway 101',west,{x:-930,z:660},18,.055);
road('B Street',turn,{x:-1098,z:30},12,.04);
for(const side of [-1,1]){
  strip({x:junction.x,z:junction.z+side*.15},{x:-920,z:395+side*.15},.1,stripe,.105);
  strip({x:-939,z:30+side*5.6},{x:-1098,z:30+side*5.6},.14,chalk,.08);
  for(const [a,b] of [[-140,20],[40,383],[407,660]]){
    for(const d of [side*.16,side*8.5])strip({x:-930+d,z:a},{x:-930+d,z:b},.12,Math.abs(d)<1?stripe:chalk,.085);
    for(let z=a;z<b-4;z+=10)strip({x:-930+side*4.4,z},{x:-930+side*4.4,z:z+4},.11,chalk,.085);
  }
}
for(const z of [19,41,383,407])for(let i=-8;i<=8;i+=1.4)strip({x:-930+i,z:z-1.5},{x:-930+i,z:z+1.5},.66,chalk,.09);
bounds.minX=-1178;
function pointDistance(x,z,a,b){let dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)}
function currentStreet(){
  if(state.x<-1099||(state.x<-1076&&Math.abs(state.z-30)<13))return 'Moonlight Beach';
  if(state.x<-800&&state.x>-1099&&Math.abs(state.z-30)>12&&Math.abs(state.z-395)>12&&Math.abs(state.x+930)>12)return 'Downtown Encinitas';
  if(onDirt(state.x,state.z))return startLine.name;
  if(state.x>=40&&state.x<=70&&state.z>300&&state.z<389)
    return Math.abs(state.z-343)<=14?'El Nopalito':'Santa Fe shops';
  let best=Infinity,name='Neighborhood yards';for(let seg of districtSegments){let d=pointDistance(state.x,state.z,seg.a,seg.b);if(d<best){best=d;name=seg.name}}return best<18?name:'Neighborhood yards'}
function neighborHouse(x,z,angle,index){return architecture.home(x,z,angle,index+20)}
// Place approximate lots along real adjacent street segments, preserving intersections.
let neighborIndex=0;const placed=[];for(let seg of districtSegments.filter(r=>['Melba Road','Regal Road'].includes(r.name))){let dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z,len=Math.hypot(dx,dz);if(len<25)continue;for(let dist=18;dist<len;dist+=39){let t=dist/len,px=seg.a.x+dx*t,pz=seg.a.z+dz*t;for(let side of [-1,1]){let nx=dz/len*side,nz=-dx/len*side,x=px+nx*24,z=pz+nz*24;if(reserved(x,z))continue;if(x<bounds.minX+12||x>bounds.maxX-12||z<bounds.minZ+12||z>bounds.maxZ-12)continue;if(districtSegments.some(r=>pointDistance(x,z,r.a,r.b)<16)||placed.some(p=>Math.hypot(x-p.x,z-p.z)<27)||obstacles.some(o=>x>o.minX-12&&x<o.maxX+12&&z>o.minZ-12&&z<o.maxZ+12))continue;placed.push({x,z});neighborHouse(x,z,Math.atan2(nx,nz),neighborIndex++);tree(x+nx*8,z+nz*8);foliage(px+nx*10,1,pz+nz*10,1.3,30);agave(px+nx*12,pz+nz*12,.9)}}}
for(let [name,x,z]of[['MELBA RD',7,-7],['REGAL RD',-101,-7],['REGAL RD',-25,343]]){cylinder(.05,.05,3.2,mat('#777b7a'),x,1.6,z);label(name,x,3,z)}
architecture.buildDistrict(district);
const landmarks=[{name:'Santa Fe Shell',x:20,z:374},{name:'Shops / 7-Eleven',x:52,z:378},{name:'San Dieguito Academy',x:520,z:395},{name:'Vons / Santa Fe Plaza',x:-225,z:452},startLine,{name:'Highway 101',x:-927,z:540},{name:'Downtown Encinitas',x:-927,z:205},{name:'Moonlight Beach',x:-1090,z:30}];
// Neighborhood map uses the same road vectors as the 3D scene.
const mapSvg=document.querySelector('#mini');mapSvg.innerHTML='<rect x="-1500" y="-140" width="320" height="800" fill="#205568"/><rect x="-1180" y="-140" width="80" height="800" fill="#987f57"/>'+districtSegments.map(r=>`<line x1="${r.a.x}" y1="${r.a.z}" x2="${r.b.x}" y2="${r.b.z}" stroke="#bcc1aa" stroke-width="9"/>`).join('')+'<rect x="328" y="40" width="64" height="172" rx="32" stroke="#df985b" stroke-width="15" fill="none"/>'+landmarks.map(p=>`<circle cx="${p.x}" cy="${p.z}" r="9" fill="#a8c1cf"/>`).join('')+'<circle id="map-goal" r="11" fill="none" stroke="#efcd81" stroke-width="5"/><circle id="map-player" r="9" fill="#f0c878"/><path id="map-heading" d="M0 -17 L-7 -4 L7 -4 Z" fill="#f0c878"/>';

// Batch static scenery by material to keep the larger district playable.
for(let root of scene.children){if(root.isGroup){let lift=heightAt(root.position.x,root.position.z);root.position.y+=lift;root.traverse(o=>{if(o.isMesh)o.userData.terrainBase=lift})}else if(root.isInstancedMesh){let matrix=new T.Matrix4();for(let i=0;i<root.count;i++){root.getMatrixAt(i,matrix);matrix.elements[13]+=heightAt(matrix.elements[12],matrix.elements[14]);root.setMatrixAt(i,matrix)}root.instanceMatrix.needsUpdate=true}else if(root.isMesh&&!root.userData.warpGround){root.position.y+=heightAt(root.position.x,root.position.z)}}scene.updateMatrixWorld(true);const mergeGroups=new Map(),staticMeshes=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!Array.isArray(o.material)){let geo=o.geometry.clone();if(geo.index)geo=geo.toNonIndexed();if(!geo.hasAttribute('uv'))geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));geo.applyMatrix4(o.matrixWorld);if(o.userData.warpGround){let pos=geo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+groundAt(pos.getX(i),pos.getZ(i))-(o.userData.terrainBase||0));geo.computeVertexNormals()}let key=o.material.uuid;if(!mergeGroups.has(key))mergeGroups.set(key,{material:o.material,geometries:[]});mergeGroups.get(key).geometries.push(geo);staticMeshes.push(o)}});for(let o of staticMeshes)o.parent.remove(o);for(let group of mergeGroups.values()){let geo=mergeGeometries(group.geometries,false);if(geo){let mesh=new T.Mesh(geo,group.material);mesh.castShadow=!group.material.userData.ground;mesh.receiveShadow=true;scene.add(mesh)}for(let geo of group.geometries)geo.dispose()}

// Licensed CC0 high-detail assets are reserved for nearby focal points.
function loadDetailAsset(key,url,placements,height){new GLTFLoader().load(url,gltf=>{let bounds=new T.Box3().setFromObject(gltf.scene),scale=height/(bounds.max.y-bounds.min.y);for(let p of placements){let model=gltf.scene.clone(true);model.scale.multiplyScalar(scale);model.position.set(p.x,heightAt(p.x,p.z)-bounds.min.y*scale,p.z);model.rotation.y=p.angle||0;model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())}});model.userData.detailKey=key;model.visible=key!=='tree';detailModels.push(model);scene.add(model)}assetStatus[key]='ready'},undefined,error=>{assetStatus[key]='failed';console.error('Detailed asset failed:',key,error)})}
function loadPhotoTree(){assetStatus.tree='loading';loadDetailAsset('tree','./assets/models/island_tree_01/island_tree_01.gltf',[{x:14,z:43}],7.5);}
loadDetailAsset('bench','./assets/models/painted_wooden_bench/painted_wooden_bench.gltf',[{x:65,z:391,angle:Math.PI/2},{x:507,z:389,angle:0}],.85);

function person(shirtColor='#536f78'){let g=new T.Group();const skin=mat('#b98462'),shirt=mat(shirtColor),pants=mat('#34414b');const capsule=(r,len,m,x,y,z=0,parent=g)=>{let o=new T.Mesh(new T.CapsuleGeometry(r,len,5,12),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o};let body=capsule(.22,.35,shirt,0,1.12);body.scale.set(1,.98,.65);capsule(.085,.06,skin,0,1.46);let head=new T.Mesh(new T.SphereGeometry(.17,20,16),skin);head.scale.set(.86,1.13,.87);head.position.set(0,1.65,0);head.castShadow=true;g.add(head);let hair=new T.Mesh(new T.SphereGeometry(.174,18,12,0,Math.PI*2,0,Math.PI*.54),mat('#49392f'));hair.scale.z=.88;hair.position.set(0,1.69,0);g.add(hair);for(let side of [-1,1]){capsule(.03,.025,skin,side*.146,1.65);let eye=new T.Mesh(new T.SphereGeometry(.018,10,8),mat('#ded7c7'));eye.scale.z=.45;eye.position.set(side*.055,1.685,-.14);g.add(eye);let pupil=new T.Mesh(new T.SphereGeometry(.009,8,6),black);pupil.position.set(side*.055,1.685,-.15);g.add(pupil)}capsule(.025,.018,skin,0,1.65,-.159);box(.055,.01,.014,mat('#775345'),0,1.598,-.148,g);box(.39,.045,.26,black,0,.85,0,g);box(.05,.035,.012,mat('#a5a39a',{metalness:.7}),0,.85,-.141,g);
 const limbs=[];for(let side of [-1,1]){let leg=new T.Group();leg.position.set(side*.12,.78,0);g.add(leg);capsule(.093,.19,pants,0,-.17,0,leg);let knee=new T.Group();knee.position.y=-.33;leg.add(knee);capsule(.08,.19,pants,0,-.16,0,knee);let shoe=new T.Mesh(new T.SphereGeometry(.13,14,10),black);shoe.scale.set(.76,.48,1.55);shoe.position.set(0,-.39,-.075);shoe.castShadow=true;knee.add(shoe);box(.2,.035,.3,mat('#c3c4bb'),0,-.438,-.045,knee);leg.userData.knee=knee;
 let arm=new T.Group();arm.position.set(side*.285,1.34,0);g.add(arm);capsule(.076,.16,shirt,0,-.12,0,arm);capsule(.065,.13,skin,0,-.35,0,arm);capsule(.058,.045,skin,0,-.5,0,arm);limbs.push(leg,arm)}g.userData.limbs=limbs;scene.add(g);return g}

const avatar=person(),dog=new T.Group();const fur=mat('#9a704b'),darkFur=mat('#6d4932');function dogPart(radius,x,y,z,sx,sy,sz,m=fur){let mesh=new T.Mesh(new T.SphereGeometry(radius,12,10),m);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;dog.add(mesh);return mesh}dogPart(.25,0,.48,0,.85,.85,1.65);dogPart(.18,0,.67,-.39,.85,1,1);dogPart(.13,0,.6,-.56,.7,.65,1.1,darkFur);for(let x of [-.13,.13]){let ear=new T.Mesh(new T.ConeGeometry(.09,.23,8),darkFur);ear.position.set(x,.79,-.35);ear.rotation.z=x>0?-.2:.2;ear.castShadow=true;dog.add(ear)}for(let side of [-1,1]){dogPart(.029,side*.082,.71,-.51,1,1,.55,black)}dogPart(.045,0,.61,-.688,1,.65,.5,black);const dogLegs=[];for(let x of [-.14,.14])for(let z of [-.28,.28]){let leg=cylinder(.045,.035,.3,fur,x,.23,z,dog,8);dogLegs.push(leg);dogPart(.065,x,.075,z-.015,.75,.6,1.3)}const tail=cylinder(.035,.045,.38,fur,0,.65,.41,dog,8);tail.rotation.x=.7;scene.add(dog);

function roundedCarBox(w,h,d,m,x,y,z,parent,r=.065){r=Math.min(r,h/3);let shape=new T.Shape(),hw=w/2,hh=h/2;shape.moveTo(-hw+r,-hh);shape.lineTo(hw-r,-hh);shape.quadraticCurveTo(hw,-hh,hw,-hh+r);shape.lineTo(hw,hh-r);shape.quadraticCurveTo(hw,hh,hw-r,hh);shape.lineTo(-hw+r,hh);shape.quadraticCurveTo(-hw,hh,-hw,hh-r);shape.lineTo(-hw,-hh+r);shape.quadraticCurveTo(-hw,-hh,-hw+r,-hh);let geo=new T.ExtrudeGeometry(shape,{depth:d-.08,bevelEnabled:true,bevelSize:.025,bevelThickness:.04,bevelSegments:2,curveSegments:5});geo.translate(0,0,-d/2+.04);let mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
function car(color='#345666'){let g=new T.Group();const paint=mat(color,{metalness:.6,roughness:.25});roundedCarBox(1.9,.55,4.2,paint,0,.72,0,g);let cabin=roundedCarBox(1.45,.12,1.4,paint,0,1.57,.1,g);let front=box(1.46,.53,.055,glass,0,1.28,-.88,g);front.rotation.x=-.48;let rear=box(1.46,.48,.055,glass,0,1.28,1.05,g);rear.rotation.x=.48;for(let x of [-.77,.77]){let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([x,.99,-1.02,x,1.51,-.67,x,1.51,.77,x,.99,-1.02,x,1.51,.77,x,.99,1.22],3));geo.computeVertexNormals();let gm=glass;gm.side=T.DoubleSide;g.add(new T.Mesh(geo,gm));box(.08,.52,.08,paint,x,1.26,.12,g)}roundedCarBox(1.77,.12,.8,paint,0,1.02,-1.62,g);roundedCarBox(1.77,.12,.66,paint,0,1.02,1.76,g);box(1.7,.1,.12,mat('#abb3b6',{metalness:.8}),0,.53,-2.12,g);for(let x of [-.65,.65]){box(.42,.16,.05,mat('#fff0c2',{emissive:'#d4bc78',emissiveIntensity:.4}),x,.8,-2.13,g);box(.4,.14,.05,mat('#b63e31'),x,.8,2.13,g)}const wheels=[];for(let x of [-.98,.98])for(let z of [-1.3,1.3]){let w=cylinder(.38,.38,.22,black,x,.4,z,g,20);w.rotation.z=Math.PI/2;let rim=cylinder(.2,.2,.24,mat('#a7aaac',{metalness:.85,roughness:.25}),x,.4,z,g,12);rim.rotation.z=Math.PI/2;for(let i=0;i<3;i++){let spoke=new T.Mesh(new T.BoxGeometry(.32,.026,.045),rim.material);spoke.rotation.y=i*Math.PI/3;spoke.position.y=x>0?-.13:.13;rim.add(spoke)}wheels.push({tire:w,rim,z});}for(let x of [-1,1]){box(.16,.16,.28,paint,x,1.05,-.75,g);box(.18,.1,.2,metalMaterial(),x*1.05,1.05,-.73,g);for(let z of [-.45,.8])box(.025,.045,.18,mat('#a7aaac',{metalness:.8}),x*.96,.96,z,g)}for(let i=0;i<5;i++)box(.95,.025,.04,black,0,.62+i*.045,-2.155,g);g.userData.wheels=wheels;scene.add(g);return g}function metalMaterial(){return mat('#a7aaac',{metalness:.8,roughness:.3})}
const vehicle=car();
vehicle.position.set(base.x,heightAt(base.x,base.z)+.08,base.z);
vehicle.rotation.y=Math.PI;
for(const [variant,z] of [92,216,280].entries()){
  const parked=createParkedCar(T,['#943b32','#b8b9b7','#33454f'][variant],variant);
  const x=center(z)-3.4;
  parked.position.set(x,heightAt(x,z)+.105,z);
  const slope=(heightAt(x,z+1.4)-heightAt(x,z-1.4))/2.8;
  const camber=(heightAt(x+.8,z)-heightAt(x-.8,z))/1.6;
  parked.rotation.set(-Math.atan(slope),Math.atan2(center(z+1)-center(z-1),2),Math.atan(camber),'YXZ');
  scene.add(parked);
  obstacles.push({minX:x-1.3,maxX:x+1.3,minZ:z-2.5,maxZ:z+2.5});
}
const headlights=new T.Group();vehicle.add(headlights);for(let side of [-1,1]){let light=new T.SpotLight('#fff0c9',240,48,Math.PI/7,.5,1.5);light.position.set(side*.65,.82,-2.13);let aim=new T.Object3D();aim.position.set(side*.65,-.6,-28);vehicle.add(aim);light.target=aim;headlights.add(light)}headlights.visible=false;headlightGroups.push(headlights);const sceneryLights=[];for(let p of [{x:20,z:345,y:4.1},{x:70,z:378,y:3.2},{x:517,z:382,y:3}]){let light=new T.PointLight('#ffe6b9',18,23,2);light.position.set(p.x,heightAt(p.x,p.z)+p.y,p.z);light.visible=false;scene.add(light);sceneryLights.push(light)}
const contact=new T.Mesh(new T.CircleGeometry(.35,24),new T.MeshBasicMaterial({color:'#1c211b',transparent:true,opacity:.22,depthWrite:false}));contact.rotation.x=-Math.PI/2;contact.scale.y=.7;scene.add(contact);
const fetchBall=new T.Mesh(new T.SphereGeometry(.12,16,12),mat('#6faec7',{emissive:'#345667',emissiveIntensity:.15}));fetchBall.visible=false;scene.add(fetchBall);
const keyCanvas=document.createElement('canvas');keyCanvas.width=256;keyCanvas.height=128;let keyCtx=keyCanvas.getContext('2d');keyCtx.fillStyle='#193630';keyCtx.fillRect(10,10,236,108);keyCtx.strokeStyle='#e9ce91';keyCtx.lineWidth=6;keyCtx.strokeRect(10,10,236,108);keyCtx.fillStyle='#f5ead2';keyCtx.font='bold 76px Arial';keyCtx.textAlign='center';keyCtx.fillText('E',128,92);const keyTexture=new T.CanvasTexture(keyCanvas);keyTexture.colorSpace=T.SRGBColorSpace;const keyHint=new T.Mesh(new T.PlaneGeometry(.8,.4),new T.MeshBasicMaterial({map:keyTexture,transparent:true,depthWrite:false,toneMapped:false}));scene.add(keyHint);
const ring=new T.Mesh(new T.TorusGeometry(2,.055,8,64),new T.MeshBasicMaterial({color:'#efcd81'}));ring.rotation.x=Math.PI/2;scene.add(ring);
const state={waypoint:null,mode:'menu',photo:false,...onFoot,heading:0,driving:false,speed:0,slip:0,step:0,time:0,yaw:0,pitch:.28,message:'Your car is parked by the curb.'};const keys=new Set();let drag=false,previousX=0,previousY=0,mouseLocked=false;const tourRoute=[{x:street.at(-1).x,z:street.at(-1).z,name:'Golden / Regal bend'},{x:-109,z:260,name:'Regal Road'},{x:-108,z:0,name:'Regal / Melba'},{x:-62,z:0,name:'Melba Road'},{...base,name:'Finish - stop in the ring'}];let bestTour=null;try{bestTour=Number(localStorage.getItem('coastal-best-tour'))||null}catch{}state.tour=null;state.pet=0;state.air=0;state.vy=0;
const streetscape = buildStreetscape({T,scene,center,heightAt,mergeGeometries,obstacles});
buildBlockRoad({T,scene,center,heightAt,asphalt,concrete,lots});
buildFrontages({T,scene,center,heightAt,lots,concrete,obstacles});
buildBlockGardens({T,scene,center,heightAt,lots,leafMap,obstacles,grass});
plantVerges({T,scene,center,heightAt,lots});
const homeGroup=new T.Group(),localSolids=[];
homeGroup.position.set(originX,0,originZ);
homeGroup.rotation.y=Math.PI;
scene.add(homeGroup);
const homeSite={T,scene:homeGroup,center:v=>siteX(center(siteZ(v))),
  heightAt:(u,v)=>heightAt(siteX(u),siteZ(v)),concrete,grass,obstacles:localSolids,lot:localHome};
const blockHome=buildBlockHome({...homeSite,plaster,glazing,sceneryLights});
const yard=buildDuplexYard(homeSite);
for(const o of localSolids)obstacles.push({...o,
  minX:siteX(o.maxX),maxX:siteX(o.minX),minZ:siteZ(o.maxZ),maxZ:siteZ(o.minZ)});
homeGroup.updateMatrixWorld(true);
buildDirtTrack({T,scene,groundAt});
buildDirtProps({T,scene,heightAt});
const coastContext={T,scene,heightAt,obstacles,mergeGeometries,state};
const arroyo=createArroyo(coastContext);
const downtown=createDowntown(coastContext),beach=createMoonlight(coastContext);
const horizon=createHorizon({T,scene,heightAt,mergeGeometries});
const life = createStreetLife({T,scene,car,person,mergeGeometries,heightAt,state,district});
const audio = createCoastalAudio({state,keys});
const afternoon=createAfternoon({T,scene,sun,hemisphere,renderer,lightingProfiles,leafMap,state,onDusk:()=>changeLight('dusk',true)});
const gameplay = createGameplay({T,scene,state,vehicle,avatar,heightAt,keys,landmarks,center,requestMouse,hud,
  audio, base, driveZ:duplexLot.garageZ, exitAtHome, resetDinner, sunset
});
const driving = createDriving({T,vehicle,state,keys,gameplay,blocked,heightAt,mat,onDirt,profiles,
  builders:{monster:buildMonster,trophy:buildTrophy},onLanding:event=>dirt.land(event)});
const dirt=createDirtSession({T,scene,state,vehicle,heightAt,driving,gameplay,audio});
const {replay}=dirt;
function streetVehicle(){
  if(replay.active)replay.stop();
  if(state.vehicleId!=='suv')driving.setVehicle('suv');
  dirt.reset();
}
addEventListener('coastal-progress-reset',()=>{streetVehicle();driving.setPaint('stock')});
const preferences = createPreferences({renderer,scene});
const surf = createSurfPractice({T,world:scene,renderer,state,keys,avatar,returnToStreet:gameplay.returnToStreet,
  reward:gameplay.reward,recordCourse:gameplay.recordCourse,toggleSound:()=>gameplay.key('m')});
const dreamHome = createDreamHome({T,renderer,world:scene,state,keys,avatar,dog,scan,unlocked:()=>gameplay.fund()>=2500,
  returnToStreet:gameplay.returnToStreet,requestMouse,toggleSound:()=>gameplay.key('m'),lookRate:preferences.lookRate});
const coastEvents=createCoastEvents({T,scene,state,reward:gameplay.reward,keys,car});
const navigation = createNeighborhoodMap({state,keys,segments:districtSegments,landmarks,home:base,onPause:gameplay.syncAudio,
  target, setWaypoint, travel,startCoast,returnToStreet:requestMouse});
const ui = createInterface({state,gameplay,vehicle,preferences});
const touchDrive=createTouchDrive({state,canvas,preferences});
const guide = createRouteGuide({T,scene,heightAt,state,base});
const cameraObstacles = obstacles.map(o=>{
  const ground=heightAt((o.minX+o.maxX)/2,(o.minZ+o.maxZ)/2);
  return {mesh:o.mesh, bounds:new T.Box3(new T.Vector3(o.minX,ground,o.minZ),new T.Vector3(o.maxX,ground+(o.height||6),o.maxZ))};
});
let revealUntil=0;
let currentFund=-1, lastLight='', lastMode='', lastVehicle=null;
function syncHome(){
  if(currentFund===gameplay.fund() && lastLight===lightingMode) return;
  currentFund=gameplay.fund();
  lastLight=lightingMode;
  lightNeighbors(lightingMode==='dusk');
  blockHome.update(currentFund,lightingMode==='dusk');
  yard.update(currentFund,lightingMode==='dusk');
  streetscape.update(currentFund,lightingMode==='dusk');
}
window.addEventListener('coastal-progress-change',syncHome);
window.addEventListener('coastal-deposit',()=>{
  if(Math.hypot(state.x-base.x,state.z-base.z)<26) revealUntil=state.time+4.5;
});
function changeLight(mode,automatic=false){
  if(!automatic)afternoon.set(mode);
  lightingMode=mode;
  headlightsEnabled=mode==='dusk';
  applyLighting();
  driving.syncLights();
  syncHome();
}
function sunset(){
  audio.pickup();
  changeLight('dusk');
}
function exitAtHome(){
  state.speed=state.slip=0;
  state.driving=false;
  state.heading=state.yaw=Math.PI/2;
  state.pitch=.2;
  state.x=base.x-2;
  state.z=base.z-2;
  dog.position.set(state.x+1,heightAt(state.x+1,state.z+1.2),state.z+1.2);
  state.pet=4;
  state.greetingUntil=state.time+3.6;
  driving.reset();
  keys.clear();
  audio.finish();
}
function resetDinner(){
  reset();
  changeLight('day');
  state.yaw=state.heading=Math.atan2(state.x-vehicle.position.x,state.z-vehicle.position.z);
  state.message='Your SUV is ready. Press E to hop in.';
}
function target(){
  if(coastEvents.active())return coastEvents.target();
  if(state.tour)return tourRoute[state.tour.index];
  return gameplay.target() || state.waypoint || null;
}
function canNavigate(){
  if(!gameplay.active()&&!state.tour)return true;
  state.message='Finish the route or return to Golden Road with H first.';
  return false;
}
function setWaypoint(id){
  if(coastEvents.active())coastEvents.cancel();
  if(!canNavigate())return;
  state.waypoint=landmarks[id];
  state.message='Head to '+state.waypoint.name;
}
function startCoast(kind){
  if(!canNavigate())return;
  if(state.photo)togglePhoto();
  streetVehicle();
  keys.clear();revealUntil=0;
  Object.assign(state,{mode:'play',driving:true,heading:0,yaw:0,pitch:.21,x:-927,z:540,speed:0,slip:0,air:0,vy:0,waypoint:null,fetch:null,lastLook:-10,message:''});
  vehicle.position.set(state.x,.102,state.z);
  vehicle.rotation.set(0,0,0,'YXZ');
  driving.reset();dirt.reset();coastEvents.cancel();
  if(kind!=='drive')coastEvents.start(kind);
  update(0);hud();
}
function startDirt(id=gameplay.garage().selected){
  if(!canNavigate())return;
  if(state.photo)togglePhoto();
  keys.clear();
  revealUntil=0;
  Object.assign(state,{mode:'play',driving:true,heading:0,yaw:0,pitch:.267,
    x:startLine.x,z:startLine.z,speed:0,slip:0,air:0,vy:0,waypoint:null,
    fetch:null,lastLook:-10,message:''});
  vehicle.position.set(state.x,heightAt(state.x,state.z)+.102,state.z);
  vehicle.rotation.set(0,0,0,'YXZ');
  driving.setVehicle(id);
  driving.setPaint(gameplay.garage().paint);
  driving.reset();
  dirt.reset();
  update(0);
  hud();
}
function travel(id){
  coastEvents.cancel();
  if(!canNavigate())return;
  const p=landmarks[id];
  if(p===startLine){startDirt();return}
  streetVehicle();
  let x=p.x,z=p.z;
  for(let i=0;blocked(x,z,state.driving?1.05:.4)&&i<16;i++){
    let a=i*Math.PI/4;
    x=p.x+Math.cos(a)*(4+Math.floor(i/8)*4);
    z=p.z+Math.sin(a)*(4+Math.floor(i/8)*4);
  }
  if(blocked(x,z,state.driving?1.05:.4)){state.message='The destination is blocked. Try again shortly.';return}
  state.waypoint=null;
  Object.assign(state,{x,z,speed:0,slip:0,fetch:null});
  fetchBall.visible=false;
  dog.position.set(x+1.1,heightAt(x+1.1,z+1.8),z+1.8);
  if(state.driving){vehicle.position.set(x,heightAt(x,z)+.08,z);driving.reset()}
  state.message='Arrived at '+p.name;
}
function obstacleBlocks(o,x,z,r){if(o.mesh?.visible===false)return false;if(!(x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r))return false;if(!o.polygon)return true;let inside=false;for(let i=0,j=o.polygon.length-1;i<o.polygon.length;j=i++){let a=o.polygon[i],b=o.polygon[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;if(pointDistance(x,z,a,b)<r)return true}return inside}
function blocked(x,z,r=.4){return x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r||life.blocked(x,z,r)||obstacles.some(o=>obstacleBlocks(o,x,z,r))}
function fetchBlocked(x,z){let dx=x-vehicle.position.x,dz=z-vehicle.position.z,c=Math.cos(vehicle.rotation.y),s=Math.sin(vehicle.rotation.y),localX=dx*c-dz*s,localZ=dx*s+dz*c;return blocked(x,z,.22)||(Math.abs(localX)<1.2&&Math.abs(localZ)<2.35)}
function nearHome(){
  return Math.hypot(state.x-base.x,state.z-base.z)<12 ||
    [20.2,30.6].some(x=>Math.hypot(state.x-siteX(x),state.z-siteZ(127.5))<2.4);
}
function nearCar(){
  return Math.hypot(state.x-vehicle.position.x,state.z-vehicle.position.z)<4.5;
}
function interact(){
  if(state.mode!=='play')return;
  if(gameplay.interact()||(!nearCar()&&!nearHome()&&life.interact())){hud();return}
  if(state.driving){
    if(state.jump.airborne)return;
    if(Math.abs(state.speed)>1){state.message='Brake before stepping out.';return}
    let door;
    const side=driving.profile.collision+1.1;
    for(const offset of [side,-side]){
      const x=state.x+Math.cos(state.heading)*offset,z=state.z-Math.sin(state.heading)*offset;
      if(!blocked(x,z)){door={x,z};break}
    }
    if(!door){state.message='Leave room beside the car to step out.';return}
    Object.assign(state,{...door,driving:false,speed:0,slip:0,yaw:state.heading,message:'Back on foot. G to play fetch.'});
    driving.reset();
  }else if(nearCar()){
    Object.assign(state,{driving:true,air:0,vy:0,x:vehicle.position.x,z:vehicle.position.z,heading:vehicle.rotation.y,
      yaw:vehicle.rotation.y,pitch:.267,speed:0,slip:0,lastLook:-10,message:'W accelerates. A / D steer. Space brakes or slides in a turn.'});
    driving.reset();
  }else if(gameplay.fund()>=2500 && nearHome() && !gameplay.active()){
    $('#home-start').click();
  }else{
    state.message='Your dog gets a head scratch. Good crew!';
    state.pet=1.5;
  }
  hud();
}
const uiElements=new Map();
function showText(id,text){
  if(!uiElements.has(id))uiElements.set(id,document.getElementById(id));
  const element=uiElements.get(id);
  if(element && element.textContent!==text)element.textContent=text;
}
function objective(){
  if(state.tour)return (state.tour.index+1)+'/5  '+target().name;
  if(state.x<-805&&!gameplay.active()&&!state.waypoint)return state.x<-1076?'Explore the beach · H returns home':'Head north, then turn left on B Street for the beach. Tab opens events.';
  return gameplay.objective() || (state.waypoint?'Explore '+state.waypoint.name:'Explore the neighborhood or choose a job with J.');
}
function hud(){
  if(state.replaying!==replay.active){state.replaying=replay.active;audio.audioUpdate(true)}
  if(state.mode!=='play')touchDrive(null,dirt,gameplay.garage());
  $('#view-hint').hidden=!canChangeView();
  gameplay.syncAudio();
  if(lastMode!==state.mode){lastMode=state.mode;document.body.dataset.mode=state.mode}
  if(lastVehicle!==state.driving){lastVehicle=state.driving;document.body.dataset.driving=String(state.driving)}
  if(state.mode!=='play' && state.mode!=='pause')return;
  const trip=gameplay.dinner(), goal=target();
  const race=state.driving&&!trip&&!gameplay.active()&&!state.tour&&!state.waypoint&&
    onDirt(state.x,state.z)?dirt.readout():null;
  touchDrive(race,dirt,gameplay.garage());
  document.body.classList.toggle('at-track',!!race);
  document.body.classList.toggle('in-replay',replay.active);
  if(race){
    const {unlocks,paint}=gameplay.garage();
    const pit=dirt.atPit();
    showText('race-car',driving.profile.name);
    showText('race-split',race.split);
    $('#race-split').classList.toggle('behind',race.behind);
    $('#race-line').hidden=!race.running;
    $('#race-line').style.setProperty('--stage',race.gate);
    showText('race-popup',race.popup);
    showText('race-pts',race.score+' pts');
    showText('race-stats',race.clean+'/3 clean   ·   '+race.hits+'/2 targets');
    showText('race-tip',pit?(unlocks.includes('sunset')?
      (state.vehicleId==='suv'?'K  Choose a truck':'U  Paint  /  '+paint):
      'Score a lap to earn Sunset paint'):unlocks.includes('trophy')?'':unlocks.includes('sunset')?'3 clean + 2 targets unlocks Trophy':'');
  }
  const mins=16*60+Math.round(180*afternoon.progress());
  showText('coast-time',race||trip?'':Math.floor(mins/60)-12+':'+String(mins%60).padStart(2,'0')+' PM');
  showText('district',currentStreet());
  showText('chapter-title',coastEvents.active()?'California Dreaming':race?race.title:trip?'Dinner Before Sunset':gameplay.active()?'Neighborhood job':state.tour?'Neighborhood loop':state.waypoint?'Explore':'Free roam');
  showText('objective',coastEvents.active()?coastEvents.tip():race?race.tip:objective());
  showText('elevation','Elevation '+(heightAt(state.x,state.z)+terrainDatum).toFixed(1)+' m');
  const hasDrinks=trip?.quality!=null;
  showText('tour-time',race?race.stats:state.tour?state.tour.elapsed.toFixed(1)+' s':hasDrinks?'+$'+Math.round(trip.quality*1.5):gameplay.timer()||'');
  const quality=$('#trip-quality');
  quality.hidden=!hasDrinks;
  if(hasDrinks)showText('trip-quality','Drinks '+trip.quality+'%');
  showText('speed',state.driving?Math.round(Math.abs(state.speed)*2.236936)+' MPH':'On foot');
  showText('toast',$('#reward-banner').style.display==='block'?'':state.message||'');
  const atHome=gameplay.fund()>=2500 && nearHome();
  const prompt=race?(replay.ready&&!state.jump.airborne?'Y  Replay    /    ':'')+'X  Restart    /    H  Home':state.time<revealUntil?'':gameplay.prompt() || (gameplay.active()?'E · Job / car':state.driving?'E · Step out':nearCar()?'E · Enter SUV':atHome?'E · Enter home':'E · Interact');
  showText('interact',prompt);
  $('#interact').disabled=!prompt.startsWith('E');
  $('#map-player').setAttribute('cx',state.x);
  $('#map-player').setAttribute('cy',state.z);
  $('#map-heading').setAttribute('transform','translate('+state.x+' '+state.z+') rotate('+(-state.yaw*180/Math.PI)+')');
  const marker=$('#map-goal');
  marker.style.display=goal?'':'none';
  if(goal){marker.setAttribute('cx',goal.x);marker.setAttribute('cy',goal.z)}
  const directions=guide.update(trip,goal);
  showText('guidance',directions);
  showText('goal-distance',goal&&!directions?Math.round(Math.hypot(state.x-goal.x,state.z-goal.z))+' m':'');
  ring.visible=!!goal&&!state.photo;
  if(goal)ring.position.set(goal.x,heightAt(goal.x,goal.z)+.28,goal.z);
  ui.update();
}
function reset(){
  coastEvents.cancel();
  gameplay.cancel();
  streetVehicle();
  keys.clear();
  if(state.photo)togglePhoto();
  revealUntil=0;
  state.greetingUntil=0;
  Object.assign(state,{fetch:null,waypoint:null,tour:null,air:0,vy:0,...onFoot,heading:Math.PI,driving:false,
    speed:0,slip:0,step:4,yaw:Math.PI,pitch:.25,message:'Your SUV is parked by the curb.'});
  vehicle.position.set(base.x,heightAt(base.x,base.z)+.08,base.z);
  vehicle.rotation.set(0,Math.PI,0,'YXZ');
  driving.reset();
  dog.position.set(state.x+1,heightAt(state.x+1,state.z+2),state.z+2);
  fetchBall.visible=false;
  hud();
}
function update(dt){
  if(replay.active){replay.step(dt);return}
  if(state.vehicleId!=='suv'&&!state.jump.airborne&&(gameplay.active()||state.tour))streetVehicle();
  if(dreamHome.active()){gameplay.syncAudio();dreamHome.update(dt);return}if(surf.active()){gameplay.syncAudio();surf.update(dt);return}if(state.mode!=='play')return;state.time+=dt;afternoon.advance(dt);life.update(dt);if(keys.has('q')||keys.has('r'))state.lastLook=state.time;if(state.air>0||state.vy>0){state.vy-=9.8*dt;state.air=Math.max(0,state.air+state.vy*dt);if(state.air===0)state.vy=0;}let up=keys.has('w')||keys.has('ArrowUp'),down=keys.has('s')||keys.has('ArrowDown'),left=keys.has('a')||keys.has('ArrowLeft'),right=keys.has('d')||keys.has('ArrowRight');state.yaw+=((keys.has('q')?1:0)-(keys.has('r')?1:0))*dt*1.8;
if(state.driving){driving.update(dt)}
else{let dx=(right?1:0)-(left?1:0),dz=(down?1:0)-(up?1:0),len=Math.hypot(dx,dz);if(len){let speed=keys.has('Shift')?6:3,vx=(dx*Math.cos(state.yaw)+dz*Math.sin(state.yaw))/len,vz=(-dx*Math.sin(state.yaw)+dz*Math.cos(state.yaw))/len;let wanted=Math.atan2(-vx,-vz),delta=Math.atan2(Math.sin(wanted-state.heading),Math.cos(wanted-state.heading));state.heading+=delta*Math.min(1,dt*14);let nx=state.x+vx*speed*dt,nz=state.z+vz*speed*dt;if(!blocked(nx,state.z))state.x=nx;if(!blocked(state.x,nz))state.z=nz;avatar.userData.limbs.forEach((l,i)=>l.rotation.x=Math.sin(state.time*10)*(i%2?-.45:.45)*(i<2?1:-1))}else avatar.userData.limbs.forEach(l=>l.rotation.x=0);for(let limb of avatar.userData.limbs)if(limb.userData.knee)limb.userData.knee.rotation.x=Math.max(0,-limb.rotation.x)*.65}
contact.visible=!state.driving&&!state.photo;contact.position.set(state.x,heightAt(state.x,state.z)+.115,state.z);avatar.visible=!state.driving&&!state.photo;avatar.position.set(state.x,heightAt(state.x,state.z)+.112+(state.air||0),state.z);avatar.rotation.y=state.heading;let tx=state.driving?state.x+3:state.x+1.1,tz=state.z+1.8;if(state.driving){state.fetch=null;fetchBall.visible=false}if(state.fetch){let f=state.fetch;f.time+=dt;if(f.phase==='flight'){let t=Math.min(1,f.time/.85);fetchBall.position.set(T.MathUtils.lerp(f.fromX,f.x,t),heightAt(T.MathUtils.lerp(f.fromX,f.x,t),T.MathUtils.lerp(f.fromZ,f.z,t))+.15+(1-t)*1.2+Math.sin(t*Math.PI)*1.5,T.MathUtils.lerp(f.fromZ,f.z,t));if(t===1)f.phase='chase'}if(f.phase!=='return'){tx=f.x;tz=f.z;if(f.phase==='chase'&&Math.hypot(dog.position.x-tx,dog.position.z-tz)<.7)f.phase='return'}else{fetchBall.position.set(dog.position.x,heightAt(dog.position.x,dog.position.z)+.6,dog.position.z-.25);if(Math.hypot(dog.position.x-tx,dog.position.z-tz)<1.5){state.fetch=null;fetchBall.visible=false;state.pet=2;gameplay.recordFetch();state.message='Your dog brought the ball back! G to throw again.'}}}let dogDistance=Math.hypot(tx-dog.position.x,tz-dog.position.z),dogStep=state.fetch?Math.min(1,dt*4.5/Math.max(.01,dogDistance)):Math.min(1,dt*3);let dogX=dog.position.x+(tx-dog.position.x)*dogStep,dogZ=dog.position.z+(tz-dog.position.z)*dogStep;if(state.driving||!fetchBlocked(dogX,dogZ)){dog.position.x=dogX;dog.position.z=dogZ}else{let angle=Math.atan2(tx-dog.position.x,tz-dog.position.z),step=Math.min(.08,dogDistance);for(let turn of [Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2]){let x=dog.position.x+Math.sin(angle+turn)*step,z=dog.position.z+Math.cos(angle+turn)*step;if(!fetchBlocked(x,z)){dog.position.x=x;dog.position.z=z;break}}}if(state.fetch&&state.fetch.time>18){state.fetch=null;fetchBall.visible=false;state.message='Your dog is ready for another throw in an open spot.'}state.pet=Math.max(0,(state.pet||0)-dt);dogLegs.forEach((leg,i)=>leg.rotation.x=(up||down||left||right||state.fetch)?Math.sin(state.time*11+i*Math.PI)*.3:0);tail.rotation.z=Math.sin(state.time*(state.pet>0?15:5))*(state.pet>0?.7:.25);dog.position.y=heightAt(dog.position.x,dog.position.z)+.104;dog.rotation.y=state.fetch?Math.atan2(-(tx-dog.position.x),-(tz-dog.position.z)):state.heading;dog.visible=!state.driving&&!state.photo;
if(state.greetingUntil>state.time && !state.driving){
  dog.rotation.y=Math.atan2(dog.position.x-state.x,dog.position.z-state.z);
  dog.position.y+=.19*Math.max(0,Math.sin((state.greetingUntil-state.time)*8));
}
if(state.waypoint&&!state.tour&&Math.hypot(state.x-state.waypoint.x,state.z-state.waypoint.z)<12){state.message='Arrived at '+state.waypoint.name;state.waypoint=null;}if(state.tour){state.tour.elapsed+=dt;let t=target();if(Math.hypot(state.x-t.x,state.z-t.z)<11&&state.driving&&(state.tour.index<4||Math.abs(state.speed)<1)){state.tour.index++;if(state.tour.index===tourRoute.length){let elapsed=state.tour.elapsed;if(bestTour===null||elapsed<bestTour){bestTour=elapsed;try{localStorage.setItem('coastal-best-tour',String(bestTour))}catch{}}state.tour=null;gameplay.tourReward(elapsed);state.step=4;state.message='Loop complete in '+elapsed.toFixed(1)+' seconds! Press T to try again.'}else state.message='Checkpoint reached  -  next: '+target().name}}gameplay.update(dt);coastEvents.update(dt);navigation.update(dt);
  dirt.update(dt,!gameplay.active()&&!state.tour&&!state.waypoint);
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}addEventListener('resize',resize);resize();
addEventListener('keydown',e=>{
  if(['SELECT','INPUT','TEXTAREA'].includes(e.target?.tagName))return;
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(k==='f'&&!e.repeat){
    if(document.fullscreenElement)document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(()=>{});
    return;
  }
  if(replay.active){
    if(!e.repeat&&['y','Escape','p','x','h','Tab','o'].includes(k)){
      replay.stop();
      keys.clear();
      if(k==='y'||k==='Escape'){hud();return}
    }else return;
  }
  if(state.mode==='menu'||state.mode==='results')return;
  if(state.mode==='activities'){if(k==='j'&&!e.repeat)gameplay.key(k);return}
  if(state.mode==='pause'){if(k==='p'&&!e.repeat)pause(false);return}
  if(state.mode==='map'){
    if(k==='Tab'&&!e.repeat){e.preventDefault();navigation.key(k);hud()}
    return;
  }
  if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
  keys.add(k);
  if(e.repeat)return;
  if(dreamHome.active()){dreamHome.key(k);return}
  if(surf.active()){surf.key(k);return}
  if(k==='Tab')e.preventDefault();
  if(k==='p'){pause(true);return}
  if(['w','a','s','d','e','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))revealUntil=0;
  if(state.photo&&['j','Tab','t'].includes(k))togglePhoto();
  if(coastEvents.key(k)){hud();return}
  if(coastEvents.active()&&['j','t'].includes(k)){state.message='H returns home and ends your coast run.';hud();return}
  if(navigation.key(k)||gameplay.key(k)){hud();return}
  if(state.driving&&!state.photo&&!gameplay.active()&&!state.tour&&!state.waypoint){
    const {paint,unlocks}=gameplay.garage();
    if(k==='y'&&replay.ready&&!state.jump.airborne&&onDirt(state.x,state.z)){
      keys.clear();replay.play();hud();return;
    }
    if(dirt.atPit()&&k==='k'){
      const ids=['monster','suv',...(unlocks.includes('trophy')?['trophy']:[])];
      const id=ids[(ids.indexOf(state.vehicleId)+1)%ids.length];
      gameplay.selectDirt(id,paint);
      startDirt(id);return;
    }
    if(dirt.atPit()&&k==='u'&&unlocks.includes('sunset')&&state.vehicleId!=='suv'){
      const next=paint==='stock'?'sunset':'stock';
      gameplay.selectDirt(state.vehicleId,next);
      driving.setPaint(next);hud();return;
    }
  }
  if(k==='n'){
    changeLight(lightingMode==='day'?'dusk':'day');
    state.message=lightingMode==='dusk'?'Twilight drive. L toggles headlights.':'Daylight returns.';
  }
  if(k==='l'){
    headlightsEnabled=!headlightsEnabled;
    applyLighting();driving.syncLights();
    state.message='Headlights '+(headlightsEnabled?'on':'off');
  }
  if(k==='Escape'&&document.pointerLockElement)document.exitPointerLock();
  if(k==='g'&&state.mode==='play'&&!state.driving&&!state.fetch){let length=9;for(let d=.5;d<=9;d+=.5)if(fetchBlocked(state.x-Math.sin(state.heading)*d,state.z-Math.cos(state.heading)*d)){length=d-.5;break}if(length<2)state.message='Find a little open space for your dog to fetch.';else{let x=state.x-Math.sin(state.heading)*length,z=state.z-Math.cos(state.heading)*length;state.fetch={phase:'flight',time:0,fromX:state.x,fromZ:state.z,x,z};fetchBall.visible=true;state.message='Fetch!'}}if(k===' '&&state.mode==='play'&&!state.driving&&state.air===0)state.vy=5.2;
  if(k==='o')togglePhoto();
  if(k==='v'&&canChangeView())nextBlockView();
  if(k==='x'&&state.driving&&Math.hypot(state.x-360,state.z-126)<140)startDirt(state.vehicleId);
  if(k==='t')startTour();
  if(k==='e')interact();
  if(k==='h')reset();
});
addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
addEventListener('blur',()=>{keys.clear();drag=false});
function requestMouse(){if(document.body.classList.contains('touch-drive'))return;if(state.mode!=='play'&&state.mode!=='home')return;try{let result=canvas.requestPointerLock();if(result?.catch)result.catch(()=>{drag=false})}catch{drag=false}}
canvas.addEventListener('pointerdown',e=>{drag=true;previousX=e.clientX;previousY=e.clientY;requestMouse()});addEventListener('pointerup',()=>drag=false);document.addEventListener('pointerlockchange',()=>{mouseLocked=document.pointerLockElement===canvas;drag=false;$('#mouse-state').textContent=mouseLocked?'Mouse look active  -  Esc releases cursor':'Move mouse over the scene to look  -  no dragging'});document.addEventListener('mousemove',e=>{if(replay.active)return;if(dreamHome.active()){if(mouseLocked||e.target===canvas)dreamHome.look(e.movementX,e.movementY);return;}if(state.mode!=='play')return;if(mouseLocked||e.target===canvas){let dx=e.movementX,dy=e.movementY;state.lastLook=state.time;state.yaw-=dx*preferences.lookRate();state.pitch=T.MathUtils.clamp(state.pitch+dy*preferences.lookRate(),-.12,1.1);previousX=e.clientX;previousY=e.clientY}});
function startTour(){if(state.mode!=='play')return;if(!state.driving){state.message='Get into your car, then press T to start the neighborhood loop.';hud();return}if(gameplay.active()){state.message='Finish your job or cancel it in Jobs first.';return}state.waypoint=null;state.tour={index:0,elapsed:0};state.message='Five checkpoints. Follow the gold ring and park at the base checkpoint to finish.';hud()}$('#tour-btn').onclick=startTour;
const ray=new T.Ray(),hit=new T.Vector3(),delta=new T.Vector3(),caster=new T.Raycaster();
const footLook=new T.Vector3(),footBoom=new T.Vector3();
function clipCamera(look,desired){
  delta.subVectors(desired,look);
  const distance=delta.length();
  let nearest=distance;
  ray.set(look,delta.normalize());
  for(const {bounds,mesh} of cameraObstacles){
    if(mesh?.visible===false)continue;
    if(!ray.intersectBox(bounds,hit)||look.distanceTo(hit)>nearest)continue;
    if(mesh){
      caster.set(look,ray.direction);
      caster.far=nearest;
      const hits=[];
      mesh.raycast(caster,hits);
      for(const h of hits)nearest=Math.min(nearest,h.distance-.25);
    }else nearest=Math.min(nearest,look.distanceTo(hit)-.25);
  }
  if(nearest<distance)desired.copy(look).addScaledVector(ray.direction,Math.max(1,nearest));
  desired.y=Math.max(desired.y,heightAt(desired.x,desired.z)+.5);
}
function draw(){
  if(dreamHome.active()){dreamHome.draw();return}
  if(surf.active()){surf.draw();return}
  const ground=heightAt(state.x,state.z)+(state.air||0);
  const menu=state.mode==='menu', reveal=revealUntil>state.time && !state.photo && !state.driving;
  // Quantize the light rig's translation so fine shadows don't crawl across
  // the paving as the camera turns or the player walks.
  arroyo.update(state.time,lightingMode==='dusk');
  downtown.update(state.time,lightingMode==='dusk');
  beach.update(state.time,lightingMode==='dusk');
  horizon.update(replay.pose?.time??state.time,lightingMode==='dusk');
  const focus=replay.pose||state;
  const sx=Math.round(focus.x/8)*8, sz=Math.round(focus.z/8)*8;
  const sy=heightAt(sx,sz);
  sun.target.position.set(sx,sy,sz);
  sun.position.set(sx-91,sy+afternoon.draw(),sz-32);
  keyHint.visible=false;
  if(menu){
    const a=performance.now()*.00015;
    camera.fov=42;
    camera.setViewOffset(innerWidth,innerHeight,-innerWidth*(innerWidth>620?.185:.12),0,innerWidth,innerHeight);
    camera.position.set(base.x-5.45+Math.sin(a)*.68,ground+1.72+Math.cos(a)*.1,base.z+6.25+Math.sin(a)*.45);
    camera.lookAt(base.x,ground+1.24,base.z);
  }else if(reveal){
    const y=heightAt(duplexLot.front,duplexLot.z);
    const [x,z,tx,tz]=currentFund>=2500?[28.8,120.9,35.8,125]:
      currentFund>=2000?[20,121,25.4,130.5]:[-1,126,11.5,132];
    camera.position.set(siteX(x),y+3.25,siteZ(z));
    camera.fov=54;
    camera.lookAt(siteX(tx),y+1.52,siteZ(tz));
  }else if(state.photo){
    camera.fov=61;
    const a=state.driving&&keys.has('b')?state.heading+Math.PI:state.yaw;
    const eye=state.driving?vehicle.position.y+driving.profile.eye:ground+1.65;
    camera.position.set(state.x,eye,state.z);
    camera.lookAt(state.x-Math.sin(a)*10,eye-Math.sin(state.pitch)*10,state.z-Math.cos(a)*10);
    if(assetStatus.tree==='deferred'&&preferences.photoTree()&&Math.hypot(state.x-14,state.z-43)<45)loadPhotoTree();
  }else{
    const yaw=state.yaw,pitch=state.pitch,distance=5.5;
    const view=replay.active?replay.view():state.driving?driving.camera():{
      look:footLook.set(state.x,ground+1.35,state.z),
      position:footBoom.set(state.x+Math.sin(yaw)*distance*Math.cos(pitch),
        ground+1.35+Math.sin(pitch)*distance,state.z+Math.cos(yaw)*distance*Math.cos(pitch)),
      fov:58
    };
    clipCamera(view.look,view.position);
    camera.position.copy(view.position);
    camera.lookAt(view.look);
    camera.fov=view.fov;
    keyHint.visible=state.mode==='play'&&!state.driving&&nearCar();
    keyHint.position.set(vehicle.position.x,vehicle.position.y+2.48,vehicle.position.z);
    keyHint.quaternion.copy(camera.quaternion);
  }
  for(const model of detailModels)model.visible=model.userData.detailKey==='tree'?
    preferences.photoTree()&&state.photo&&camera.position.distanceTo(model.position)<45:camera.position.distanceTo(model.position)<130;
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
}
function pause(open){
  if(!['play','pause'].includes(state.mode))return;
  state.mode=open?'pause':'play';
  keys.clear();
  if(open&&document.pointerLockElement)document.exitPointerLock();
  ui.pause(open);
  if(!open)requestMouse();
  hud();
}
// Use the same walkable ground and eye height at every stop. The stops
// stay local to Golden Road and cannot skip a job or move the car.
const walkZ=132,walkX=center(walkZ)+.45;
const blockViews=[
  [-3.8,110.1,duplexLot.front,duplexLot.z,-.065],
  [siteX(6.3),siteZ(122.4),siteX(20),siteZ(128.5),-.045],
  [siteX(22.2),siteZ(121.3),siteX(25.4),siteZ(130.5),.01],
  [siteX(30.6),siteZ(121.2),siteX(35.4),siteZ(126.4),.025],
  [walkX,walkZ,walkX-2.2,walkZ-10,-.065]
];
let viewIndex=0;
function canChangeView(){
  return state.photo&&!state.driving&&state.mode==='play'&&!gameplay.active()&&!state.tour&&
    Math.hypot(state.x-base.x,state.z-base.z)<=48;
}
function nextBlockView(){
  for(let i=0;i<blockViews.length;i++){
    const [x,z,tx,tz,pitch]=blockViews[viewIndex];
    viewIndex=(viewIndex+1)%blockViews.length;
    if(fetchBlocked(x,z))continue;
    const yaw=Math.atan2(x-tx,z-tz);
    Object.assign(state,{x,z,yaw,heading:yaw,pitch,air:0,vy:0,fetch:null});
    fetchBall.visible=false;
    dog.position.set(x+1,heightAt(x+1,z+1.8)+.12,z+1.8);
    return;
  }
}
function togglePhoto(){
  state.photo=!state.photo;
  if(state.photo){state.lastPitch=state.pitch;state.pitch=.035}
  else state.pitch=state.lastPitch??.28;
  for(const id of ['hud','help','minimap','brand'])$('#'+id).style.display=state.photo?'none':'';
  $('#photo-note').style.display=state.photo?'block':'none';
}
function start(story){
  audio.ensureAudio();
  $('#welcome').close();
  camera.clearViewOffset();
  state.mode='play';
  avatar.visible=dog.visible=contact.visible=true;
  if(story)gameplay.startDinner();
  else resetDinner();
  update(1/60);
  hud();
  requestMouse();
}
$('#start-btn').onclick=()=>start(true);
$('#free-btn').onclick=()=>start(false);
$('#coast-btn').onclick=()=>{start(false);startCoast('drive')};
$('#dirt-btn').onclick=()=>{start(false);startDirt()};
$('#walk-btn').onclick=()=>{
  viewIndex=0;
  start(false);
  // Look north from the dip. Keep the street name out of the opening shot.
  const z=walkZ;
  Object.assign(state,{x:walkX,z,yaw:.21655,heading:.21655,message:''});
  togglePhoto();
  state.pitch=-.065;
  dog.position.set(state.x+1,heightAt(state.x+1,z+2)+.1,z+2);
  update(0);
  hud();
};
$('#resume-btn').onclick=()=>pause(false);
$('#waypoint-btn').onclick=()=>{setWaypoint(+$('#destination').value);hud()};
$('#interact').onclick=interact;
$('#restart').onclick=reset;
avatar.visible=dog.visible=contact.visible=ring.visible=fetchBall.visible=false;
state.step=4;
changeLight('dusk');
$('#welcome').showModal();
hud();
let last=performance.now(),lastDraw=-Infinity,drawnMode='';
function loop(now){
  let elapsed=Math.min(.1,(now-last)/1000);
  last=now;
  while(elapsed>0){
    const dt=Math.min(elapsed,1/60);
    update(dt);
    elapsed-=dt;
  }
  hud();
  // A covered, paused scene only needs a refresh after a menu action or resize.
  const interval=state.mode==='menu'?1000/30:['pause','activities','results','map'].includes(state.mode)?500:0;
  if(drawnMode!==state.mode||now-lastDraw>=interval){
    draw();
    lastDraw=now;
    drawnMode=state.mode;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.advanceTime=(ms,render=true)=>{for(let i=0;i<Math.ceil(ms/(1000/60));i++)update(1/60);hud();if(render)draw()};window.render_game_to_text=()=>JSON.stringify({coordinates:'metres: x east, z south, y up',drifting:!!state.drifting,lighting:{progress:afternoon.progress(),mode:lightingMode,headlights:headlightsEnabled},preferences:preferences.snapshot(),streets:[...new Set(districtSegments.map(r=>r.name))],landmarks,waypoint:state.waypoint,currentStreet:currentStreet(),bounds,assets:assetStatus,renderCalls:renderer.info.render.calls,mode:state.mode,photo:state.photo,blockHomes:lots.length,dirt:dirt.snapshot(),homeLocation:base,fetch:state.fetch?{...state.fetch,ball:{x:fetchBall.position.x,y:fetchBall.position.y,z:fetchBall.position.z}}:null,chapter:gameplay.snapshot(),surf:surf.snapshot(),home:dreamHome.snapshot(),coast:coastEvents.snapshot(),streetLife:life.snapshot(),navigation:navigation.snapshot(),camera:{rearView:state.driving&&keys.has('b'),walkingMode:"mouse look with camera-relative movement",yaw:state.yaw,pitch:state.pitch,mouseLocked,x:camera.position.x,y:camera.position.y,z:camera.position.z},player:{x:state.x,air:state.air,y:heightAt(state.x,state.z)+(state.air||0),elevation:heightAt(state.x,state.z)+terrainDatum,z:state.z,heading:state.heading},driving:state.driving,speed:state.speed,slip:state.slip||0,car:{x:vehicle.position.x,y:vehicle.position.y,z:vehicle.position.z,pitch:vehicle.rotation.x,roll:vehicle.rotation.z},tour:state.tour,bestTour,stage:state.step,objective:objective(),dinner:gameplay.dinner(),homeTier:Math.floor(gameplay.fund()/500),guidance:$('#guidance')?.textContent,accel:state.accel,steer:state.steer,braking:state.braking,lateral:state.lateral,impactSpeed:state.impactSpeed,target:target(),message:state.message});
