// Small original ambient simulation. No real people, traffic schedules or identities.
export function createStreetLife({T,scene,car,person,mergeGeometries,heightAt,state,district}){
 const nodes=district.roads.filter(r=>r.name==='Santa Fe Drive').flatMap(r=>r.points).sort((a,b)=>a.x-b.x);
 function roadZ(x){for(let i=1;i<nodes.length;i++)if(x<=nodes[i].x){let a=nodes[i-1],b=nodes[i];return T.MathUtils.lerp(a.z,b.z,(x-a.x)/Math.max(.001,b.x-a.x))}return nodes.at(-1).z}
 function batch(model){model.updateMatrixWorld(true);const groups=new Map(),remove=[];model.traverse(o=>{if(!o.isMesh)return;let g=o.geometry.clone();if(g.index)g=g.toNonIndexed();if(!g.hasAttribute("uv"))g.setAttribute("uv",new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));g.applyMatrix4(o.matrixWorld);if(!groups.has(o.material.uuid))groups.set(o.material.uuid,{material:o.material,geos:[]});groups.get(o.material.uuid).geos.push(g);remove.push(o)});for(let mesh of remove)mesh.parent.remove(mesh);for(let group of groups.values()){let geo=mergeGeometries(group.geos,false),mesh=new T.Mesh(geo,group.material);mesh.castShadow=true;mesh.receiveShadow=true;model.add(mesh);for(let g of group.geos)g.dispose()}}
 const traffic=Array.from({length:5},(_,id)=>{let model=car(['#bbbcaf','#9b5a48','#7f9a9b','#455773','#d9cbae'][id]);batch(model);return {id,model,x:-260+id*200,direction:id%2?1:-1,speed:6+id*.45,waiting:false}});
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
  const joints=[model,...model.userData.limbs];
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
  return {...data,id,model,progress:data.start??.45,step:0,direction:id%2?1:-1,
   length:Math.hypot(dx,dz),heading:Math.atan2(-dx,-dz)};
 }
 const walkers=[
  {a:{x:66,z:390},b:{x:95,z:390},shirt:'#986c53',name:'Shop neighbor',line:'Look for the blue postcards along the roadside.'},
  {a:{x:474,z:388},b:{x:550,z:388},shirt:'#6b7970',name:'Campus neighbor',line:'Stop in the gold ring, then press E to finish a delivery.'},
  {a:{x:-263,z:429},b:{x:-205,z:429},shirt:'#88837d',name:'Plaza neighbor',line:'Open J to choose a job or upgrade your car.'},
  {a:{x:2.08,z:135},b:{x:1.74,z:181},start:.16,shirt:'#197671',board:true,name:'Local surfer',line:'Try the surf course in J. You can take your board out anytime.'},
  {a:{x:-10.4,z:152},b:{x:-10,z:184},speed:2.5,shirt:'#dc6449',hat:'#f6f1e1',name:'Runner',line:'Regal loops around to Melba. Try it against the clock with T in the car.'},
  {a:{x:.2,z:236},b:{x:.2,z:287},shirt:'#bd903f',hat:'#41697e',name:'Golden Road neighbor',line:'Follow the bend onto Regal for the shops on Santa Fe.'},
  {a:{x:61.2,z:340},b:{x:61.2,z:349},shirt:'#b84b36',hat:'#285c49',name:'El Nopalito crew',line:'Pick up dinner in the gold parking bay. Press E when you stop.'}
 ].map(neighbor);
 function update(dt){for(let item of traffic){const z=roadZ(item.x)+(item.direction>0?3.5:-3.5),dx=state.x-item.x,nearPlayer=Math.abs(state.z-z)<3.3&&dx*item.direction>0&&dx*item.direction<11;let nearCar=traffic.some(other=>other!==item&&other.direction===item.direction&&(other.x-item.x)*item.direction>0&&(other.x-item.x)*item.direction<12);item.waiting=nearPlayer||nearCar;if(!item.waiting)item.x+=item.direction*item.speed*dt;if(item.x>775)item.x=-330;if(item.x<-330)item.x=775;item.model.position.set(item.x,heightAt(item.x,z)+.08,z);item.model.rotation.y=item.direction>0?-Math.PI/2:Math.PI/2;item.model.visible=Math.hypot(state.x-item.x,state.z-z)<280}
  for(const walker of walkers){
    const stride=dt*(walker.speed||1.26);
    walker.progress+=walker.direction*stride/walker.length;
    walker.step+=stride*4.1;
    if(walker.progress>=1||walker.progress<=0){
      walker.progress=T.MathUtils.clamp(walker.progress,0,1);
      walker.direction*=-1;
    }
    const x=T.MathUtils.lerp(walker.a.x,walker.b.x,walker.progress);
    const z=T.MathUtils.lerp(walker.a.z,walker.b.z,walker.progress);
    const model=walker.model;
    model.visible=!state.photo&&Math.hypot(state.x-x,state.z-z)<95;
    model.position.set(x,0,z);
    if(!model.visible)continue;
    model.position.y=heightAt(x,z)+.03+.034*Math.abs(Math.sin(walker.step));
    model.rotation.y=walker.heading+(walker.direction<0?Math.PI:0);
    model.userData.limbs.forEach((limb,i)=>{
      const phase=walker.step+(i>=2?Math.PI:0);
      limb.rotation.x=Math.sin(phase)*(i%2?-.37:.43);
      if(limb.userData.knee)limb.userData.knee.rotation.x=-Math.max(0,Math.cos(phase))*.5;
    });
  }
 }
 function blocked(x,z,r){return traffic.some(item=>Math.hypot(x-item.model.position.x,z-item.model.position.z)<r+1.35)}
 function interact(){if(state.driving)return false;const person=walkers.find(w=>Math.hypot(state.x-w.model.position.x,state.z-w.model.position.z)<3);if(!person)return false;state.message=person.name+': '+person.line;return true}
 return {update,blocked,interact,snapshot:()=>({traffic:traffic.filter(t=>t.model.visible).map(t=>({x:t.model.position.x,z:t.model.position.z,waiting:t.waiting})),neighbors:walkers.filter(w=>w.model.visible).map(w=>({name:w.name,x:w.model.position.x,z:w.model.position.z}))})};
}
