import {createParkedCar} from './parked-cars.js?v=coast2';

// Right-hand lane through Golden, Melba and Regal. Segment endpoints are stop
// lines, so turns start only after the driver has yielded. Distances in metres.
function localTraffic(T,scene,heightAt,state){
 const model=createParkedCar(T,'#44878d',2);
 scene.add(model);
 const item={model,waiting:false,activity:'driveway'};
 const route=[
  ['reverse',2.1,.8,[[7.5,98.5],[3.5,98.5],[.5,99.5],[-.95,102],[-1.05,105]]],
  ['Golden',8,1.1,[[-1.05,105],[-.3,80],[1.87,7]]],
  ['Melba',9,1.3,[[1.87,7],[.5,.6],[-6,-2.1],[-30,-2.3],[-100,-2.9]]],
  ['Regal',9,1.2,[[-100,-2.9],[-107,-1.6],[-110.3,5],[-111.3,50],[-113.4,136],[-116.7,245],[-115.4,258],[-109.5,272],[-90,290],[-39,334]]],
  ['Golden return',7.5,0,[[-39,334],[-33,337],[-27,335],[-21.8,329.5],[-13.2,318],[-7,306],[-4,291],[-4,231],[-1.9,189],[-2.55,155],[-1.25,112]]],
  ['driveway',2.7,12,[[-1.25,112],[-1,105],[-.2,101],[2.9,98.6],[7.5,98.5]]]
 ].map(([name,limit,hold,points])=>{
   const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
   return {name,limit,hold,curve,length:curve.getLength()};
 });
 const lamps=new T.MeshBasicMaterial({color:0xff3015});
 for(const side of [-1,1]){
   const light=new T.Mesh(new T.BoxGeometry(.3,.08,.028),lamps);
   light.position.set(side*.64,.83,2.25);model.add(light);
 }
 let segment=0,meters=0,hold=1.8,speed=0;
 const p=new T.Vector3(),t=new T.Vector3();
 function update(dt){
   const leg=route[segment],u=meters/leg.length;
   leg.curve.getPointAt(u,p);leg.curve.getTangentAt(u,t);
   const dx=state.x-p.x,dz=state.z-p.z,along=dx*t.x+dz*t.z;
   const occupied=along>0 && along<6+speed*.6 && Math.abs(dx*t.z-dz*t.x)<(state.driving?2.45:1.65);
   const remaining=leg.length-meters;
   const limit=leg.hold?Math.sqrt(7*remaining):Math.sqrt(7*remaining+route[segment+1].limit**2);
   const target=hold>0||occupied?0:Math.min(leg.limit,limit,meters<12?4.5:Infinity);
   const braking=target<speed;
   speed=Math.max(speed-5*dt,Math.min(speed+2.7*dt,target));
   if(occupied&&along<5)speed=0;
   item.waiting=hold>0||occupied;
   item.activity=leg.name;
   lamps.color.setHex(braking||item.waiting?0xff3015:0x951619);
   model.position.set(p.x,heightAt(p.x,p.z)+.095,p.z);
   model.rotation.y=Math.atan2(-t.x,-t.z)+(segment===0?Math.PI:0);
   model.visible=Math.hypot(dx,dz)<225;
   if(hold>0){hold-=dt;return}
   meters+=speed*dt;
   if(meters>=leg.length-.001){
     meters=0;hold=leg.hold;if(hold)speed=0;
     segment=(segment+1)%route.length;
   }
 }
 update(0);
 return {item,update};
}

// Attach accessories before vertex-colour batching. Only moving joints need
// their own draw calls. Coordinates are local to a person looking down -Z.
function companion(T,model,bike){
 const joints=[];
 function part(parent,color,geometry,x,y,z){
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color}));
  m.position.set(x,y,z);parent.add(m);return m;
 }
 function rod(parent,color,r,a,b){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5);
  const m=part(parent,color,new T.CylinderGeometry(r,r,start.distanceTo(end),7),...mid.toArray());
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
 }
 function oval(color,x,y,z,w,h,d){
  part(model,color,new T.SphereGeometry(1,10,7),x,y,z).scale.set(w,h,d);
 }
 function joint(x,y,z){
  const group=new T.Group();model.add(group);group.position.set(x,y,z);joints.push(group);return group;
 }
 const dark='#272b32',cream='#fff3df';
 if(bike){
  const paint='#edaf43',axle=[0,.15,.02],seat=[0,.47,.12],fork=[0,.39,-.34];
  for(const s of [-1,1]){
   const hub=[0,.13,s*.55];
   part(model,dark,new T.TorusGeometry(.33,.029,7,28),...hub).rotation.y=Math.PI/2;
   for(let i=0;i<6;i++){
    const y=.32*Math.cos(i*Math.PI/6),z=.32*Math.sin(i*Math.PI/6);
    rod(model,'#abb3bd',.004,[0,.13+y,hub[2]+z],[0,.13-y,hub[2]-z]);
   }
   rod(model,paint,.02,hub,s>0?seat:fork);
   rod(model,dark,.02,[0,.58,-.4],[s*.285,.72,-.395]);
  }
  for(const [a,b] of [[axle,seat],[axle,fork],[seat,fork],[axle,[0,.13,.55]],[seat,[0,.63,.15]],[fork,[0,.58,-.4]]])rod(model,paint,.025,a,b);
  oval(dark,0,.62,.11,.12,.045,.19);
 }else{
  const fur='#bb783b';
  oval(fur,.77,.39,-.28,.16,.16,.34);
  oval(cream,.77,.52,-.56,.145,.145,.14);
  oval(cream,.77,.47,-.69,.085,.072,.105);
  oval(dark,.77,.5,-.785,.044,.035,.04);
  for(const side of [-1,1]){
   oval(fur,.77+.132*side,.495,-.55,.055,.125,.069);
   oval(dark,.77+.056*side,.555,-.683,.016,.021,.016);
   for(const dz of [-.21,.21]){
    const leg=joint(.77+.089*side,.34,-.28+dz);
    rod(leg,dz>0?fur:cream,.047,[0,0,0],[0,-.31,0]);
   }
  }
  rod(joint(.77,.43,.01),fur,.038,[0,0,0],[0,.17,.22]);
  oval('#267b72',.77,.46,-.465,.142,.057,.109);
  rod(model,'#224959',.012,[.285,.85,0],[.77,.49,-.46]);
 }
 return joints;
}

// Small original ambient simulation. No real people, traffic schedules or identities.
export function createStreetLife({T,scene,car,person,mergeGeometries,heightAt,state,district}){
 const nodes=district.roads.filter(r=>r.name==='Santa Fe Drive').flatMap(r=>r.points).sort((a,b)=>a.x-b.x);
 function roadZ(x){for(let i=1;i<nodes.length;i++)if(x<=nodes[i].x){let a=nodes[i-1],b=nodes[i];return T.MathUtils.lerp(a.z,b.z,(x-a.x)/Math.max(.001,b.x-a.x))}return nodes.at(-1).z}
 function batch(model){model.updateMatrixWorld(true);const groups=new Map(),remove=[];model.traverse(o=>{if(!o.isMesh)return;let g=o.geometry.clone();if(g.index)g=g.toNonIndexed();if(!g.hasAttribute("uv"))g.setAttribute("uv",new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));g.applyMatrix4(o.matrixWorld);if(!groups.has(o.material.uuid))groups.set(o.material.uuid,{material:o.material,geos:[]});groups.get(o.material.uuid).geos.push(g);remove.push(o)});for(let mesh of remove)mesh.parent.remove(mesh);for(let group of groups.values()){let geo=mergeGeometries(group.geos,false),mesh=new T.Mesh(geo,group.material);mesh.castShadow=true;mesh.receiveShadow=true;model.add(mesh);for(let g of group.geos)g.dispose()}}
 const traffic=Array.from({length:5},(_,id)=>{let model=car(['#bbbcaf','#9b5a48','#7f9a9b','#455773','#d9cbae'][id]);batch(model);return {id,model,x:-260+id*200,direction:id%2?1:-1,speed:6+id*.45,waiting:false}});
 const local=localTraffic(T,scene,heightAt,state);
 const cars=[...traffic,local.item];
 // Bake each rigid limb separately to keep moving pedestrians inexpensive.
 const clothes=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
 function neighbor(data,id){
  const model=person(data.shirt);
  const hat=new T.Mesh(new T.CylinderGeometry(.15,.19,.145,10),new T.MeshStandardMaterial({color:data.hat||'#ddbb81'}));
  hat.position.set(0,1.78,0);model.add(hat);
  const brim=new T.Mesh(new T.CylinderGeometry(.18,.18,.025,10),hat.material);
  brim.position.set(0,1.725,-.068);model.add(brim);
  if(data.board){
   const board=new T.Mesh(new T.SphereGeometry(1,16,8),new T.MeshStandardMaterial({color:'#e69d51'}));
   board.scale.set(.07,.31,1.08);board.rotation.x=.22;
   board.position.set(.34,.9,0);model.add(board);
   const fin=new T.Mesh(new T.ConeGeometry(.089,.19,5),hat.material);
   fin.position.set(.42,.69,.79);fin.rotation.z=-Math.PI*.5;model.add(fin);
  }
  const extras=(data.bike||data.dog)?companion(T,model,data.bike):[];
  const joints=[model,...model.userData.limbs,...extras];
  for(const limb of model.userData.limbs)if(limb.userData.knee)joints.push(limb.userData.knee);
  for(const joint of joints){
   const geometries=[];
   for(const child of [...joint.children]){
    if(!child.isMesh)continue;
    child.updateMatrix();
    const geometry=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();
    geometry.applyMatrix4(child.matrix);
    const rgb=child.material.color, colors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometries.push(geometry);
    joint.remove(child);
   }
   if(geometries.length){
    const mesh=new T.Mesh(mergeGeometries(geometries,false),clothes);
    mesh.castShadow=mesh.receiveShadow=true;
    joint.add(mesh);
    for(const geometry of geometries)geometry.dispose();
   }
  }
  const dx=data.b.x-data.a.x,dz=data.b.z-data.a.z;
  return {...data,id,model,extras,progress:data.start??.45,step:0,direction:id%2?1:-1,
   length:Math.hypot(dx,dz),heading:Math.atan2(-dx,-dz)};
 }
 const walkers=[
  {a:{x:66,z:390},b:{x:95,z:390},shirt:'#986c53',name:'Shop neighbor',line:'Look for the blue postcards along the roadside.'},
  {a:{x:474,z:388},b:{x:550,z:388},shirt:'#6b7970',name:'Campus neighbor',line:'Stop in the gold ring, then press E to finish a delivery.'},
  {a:{x:-263,z:429},b:{x:-205,z:429},shirt:'#88837d',name:'Plaza neighbor',line:'Open J to choose a job or upgrade your car.'},
  {a:{x:2.08,z:135},b:{x:1.74,z:181},start:.16,shirt:'#197671',board:true,name:'Local surfer',line:'Try the surf course in J. You can take your board out anytime.'},
  {a:{x:-10.4,z:152},b:{x:-10,z:184},speed:2.5,shirt:'#dc6449',hat:'#f6f1e1',name:'Runner',line:'Regal loops around to Melba. Try it against the clock with T in the car.'},
  {a:{x:.2,z:236},b:{x:.2,z:287},shirt:'#bd903f',hat:'#41697e',name:'Golden Road neighbor',line:'Follow the bend onto Regal for the shops on Santa Fe.'},
  {a:{x:61.2,z:340},b:{x:61.2,z:349},shirt:'#b84b36',hat:'#285c49',name:'El Nopalito crew',line:'Pick up dinner in the gold parking bay. Press E when you stop.'},
  {a:{x:-9.34,z:99},b:{x:-10.6,z:145},start:.29,dog:true,speed:1.12,shirt:'#794b64',hat:'#eed1b3',name:'Dog walker',line:'My pup loves the block. Try a neighborhood dog walk in J.'},
  {a:{x:2.55,z:67},b:{x:-.47,z:175},start:.59,bike:true,speed:4.8,shirt:'#2d6f9a',hat:'#f6cd49',name:'Cyclist',line:'The climb back from Regal is worth it.'},
  {a:{x:-17,z:130.4},b:{x:-12,z:130.4},yard:true,speed:.74,shirt:'#b47647',name:'Gardener',line:'Beautiful day to take a walk. Keep an eye out for postcards.'},
  {a:{x:4.4,z:85.5},b:{x:10.1,z:85.5},yard:true,speed:.68,shirt:'#588a75',name:'Neighbor',line:'Santa Fe is just past the bend on Regal.'}
 ].map(neighbor);
 function update(dt){
  local.update(dt);
  for(let item of traffic){const z=roadZ(item.x)+(item.direction>0?3.5:-3.5),dx=state.x-item.x,nearPlayer=Math.abs(state.z-z)<3.3&&dx*item.direction>0&&dx*item.direction<11;let nearCar=traffic.some(other=>other!==item&&other.direction===item.direction&&(other.x-item.x)*item.direction>0&&(other.x-item.x)*item.direction<12);item.waiting=nearPlayer||nearCar;if(!item.waiting)item.x+=item.direction*item.speed*dt;if(item.x>775)item.x=-330;if(item.x<-330)item.x=775;item.model.position.set(item.x,heightAt(item.x,z)+.08,z);item.model.rotation.y=item.direction>0?-Math.PI/2:Math.PI/2;item.model.visible=Math.hypot(state.x-item.x,state.z-z)<280}
  for(const walker of walkers){
    const greeting=walker.yard && Math.hypot(state.x-walker.model.position.x,state.z-walker.model.position.z)<13 && Math.sin(state.time+walker.id)>.2;
    // Yield at the driveway mouth until the wagon clears the shoulder.
    const approach=(98.5-walker.model.position.z)*walker.direction;
    const wagon=local.item.model.position;
    const yieldBike=walker.bike && approach>0 && approach<5 && wagon.z>=96 && wagon.z<=105 && wagon.x>-.65 && wagon.x<6;
    const stride=greeting||yieldBike?0:dt*(walker.speed||1.26);
    walker.progress+=walker.direction*stride/walker.length;
    walker.step+=stride*(walker.bike?1.87:4.1);
    if(walker.progress>=1||walker.progress<=0){
      walker.progress=T.MathUtils.clamp(walker.progress,0,1);
      walker.direction*=-1;
    }
    const x=T.MathUtils.lerp(walker.a.x,walker.b.x,walker.progress);
    const z=T.MathUtils.lerp(walker.a.z,walker.b.z,walker.progress);
    const model=walker.model;
    const distance=Math.hypot(state.x-x,state.z-z);
    model.visible=distance<95&&(!state.photo||distance>1.25);
    model.position.set(x,0,z);
    if(!model.visible)continue;
    model.position.y=heightAt(x,z)+(walker.bike ? .24 : .03+.034*Math.abs(Math.sin(walker.step)));
    model.rotation.y=walker.heading+(walker.direction<0?Math.PI:0);
    if(greeting)model.rotation.y=Math.atan2(x-state.x,z-state.z);
    if(walker.dog){
      walker.extras.forEach((limb,i)=>{
        if(i===4)limb.rotation.y=.6*Math.sin(3*walker.step);
        else limb.rotation.x=(i===0||i===3?1:-1)*.48*Math.sin(2*walker.step);
      });
    }
    model.userData.limbs.forEach((limb,i)=>{
      const phase=walker.step+(i>=2?Math.PI:0);
      if(walker.bike){
        // Pedal circle, solved for the two leg segments in the sagittal plane.
        if(i%2){limb.rotation.x=.84;return}
        const down=.78-.15-.085-.15*Math.cos(phase),forward=.15*Math.sin(phase);
        const bend=Math.acos(T.MathUtils.clamp((down*down+forward*forward-.33**2-.39**2)/(2*.33*.39),-1,1));
        limb.rotation.x=Math.atan2(forward,down)+Math.atan2(.39*Math.sin(bend),.33+.39*Math.cos(bend));
        limb.userData.knee.rotation.x=-bend;
        return;
      }
      if(greeting){
        limb.rotation.x=i===3?2.46+.32*Math.sin(7*state.time):0;
        if(limb.userData.knee)limb.userData.knee.rotation.x=0;
        return;
      }
      limb.rotation.x=walker.dog&&i===3 ? .06 : Math.sin(phase)*(i%2?-.37:.43)*(walker.speed>2?1.55:1);
      if(limb.userData.knee)limb.userData.knee.rotation.x=-Math.max(0,Math.cos(phase))*.5;
    });
  }
 }
 function blocked(x,z,r){return cars.some(item=>Math.hypot(x-item.model.position.x,z-item.model.position.z)<r+1.35)}
 function interact(){if(state.driving)return false;const person=walkers.find(w=>Math.hypot(state.x-w.model.position.x,state.z-w.model.position.z)<3);if(!person)return false;state.message=person.name+': '+person.line;return true}
 return {update,blocked,interact,snapshot:()=>({traffic:cars.filter(t=>t.model.visible).map(t=>({x:t.model.position.x,z:t.model.position.z,waiting:t.waiting,activity:t.activity??"Santa Fe"})),neighbors:walkers.filter(w=>w.model.visible).map(w=>({name:w.name,x:w.model.position.x,z:w.model.position.z}))})};
}
